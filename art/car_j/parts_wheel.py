"""Wheels of the Baram: ten thin forked spokes, gravel tyre, disc, caliper, suspension, floor."""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix
import design as D
import body
from builder import *
from common import sstep

fl = float
XW, YW, ZW, RT = D.XW, D.YW, D.ZW, D.RT
WHEELS = {'FL': (-1, 1), 'FR': (1, 1), 'RL': (-1, -1), 'RR': (1, -1)}
NODE_ORIGIN = {}


def spoke_bar(b, M, a, path, mat, bev=0.004):
    """flat bar with chamfered long edges. path: (radius, half width, z of the face, thickness)"""
    ca, sa = math.cos(a), math.sin(a)
    rings = []
    for r, w, z, t in path:
        prof = [(-w, z - t), (-w, z - bev), (-w + bev, z), (w - bev, z), (w, z - bev), (w, z - t)]
        rings.append([M @ Vector((r * ca - q * sa, r * sa + q * ca, zz)) for q, zz in prof])
    b.grid(rings, mat)
    axis = (M.to_3x3() @ Vector((0, 0, 1))).normalized()
    mid = M @ Vector((0.12 * ca, 0.12 * sa, 0.03))
    b.orient_last(lambda c: (c - mid) - (M.to_3x3() @ Vector((ca, sa, 0))) * (c - mid).dot(M.to_3x3() @ Vector((ca, sa, 0))))


def fork(b, M, a, path, mat, bev=0.0026):
    """bar like spoke_bar, but every station may lie beside the radius. path: (radius, sideways, half width, z of the face, thickness)"""
    ca, sa = math.cos(a), math.sin(a); rings = []
    for r, q0, w, z, t in path:
        prof = [(-w * 0.7, z - t), (-w, z - bev * 1.2), (-w + bev, z), (w - bev, z), (w, z - bev * 1.2), (w * 0.7, z - t)]
        rings.append([M @ Vector((r * ca - (q + q0) * sa, r * sa + (q + q0) * ca, zz)) for q, zz in prof])
    b.grid(rings, mat); R3 = M.to_3x3(); n = len(path); q1 = path[n // 2]
    mids = [M @ Vector((r * ca - q0 * sa, r * sa + q0 * ca, z - t * 0.6)) for r, q0, w, z, t in path]
    b.orient_last(lambda c: c - min(mids, key=lambda m: (m - c).length))


def wheel(tag):
    sx, sy = WHEELS[tag]
    c = Vector((sx * XW, sy * YW, ZW))
    NODE_ORIGIN['wheel_' + tag] = c
    NODE_ORIGIN['caliper_' + tag] = c
    M = T(c) @ (Z2X if sx > 0 else RZ(math.pi) @ Z2X)
    b = MB('wheel_' + tag)
    R0 = RT - 0.0052
    tyre = [(0.212, -0.088), (0.219, -0.101), (0.242, -0.1110), (0.270, -0.1150), (0.296, -0.1115), (0.3100, -0.1040),
            (R0 - 0.0015, -0.092), (R0, -0.046), (R0, 0.0), (R0, 0.046), (R0 - 0.0015, 0.092), (0.3100, 0.1040),
            (0.296, 0.1115), (0.270, 0.1150), (0.242, 0.1110), (0.219, 0.101), (0.212, 0.088)]
    b.lathe(tyre, M, 'tyre', segs=64, uvrect=(0, 0, 1, 1))
    nb = 42
    for ri, z in enumerate((-0.076, -0.0265, 0.0265, 0.076)):
        for k in range(nb):
            a = 2 * math.pi * (k + (0.5 if ri % 2 else 0.0)) / nb
            skew = 0.25 if ri in (1, 2) else -0.2
            b.box((0.0075, 0.031, 0.038 if ri in (1, 2) else 0.035),
                  M @ RZ(a) @ T(RT - 0.0042, 0, z) @ RX(skew * (1 if ri % 2 else -1)), 'tyre')
            b.pal((0.5, 0.5)); c0 = M @ RZ(a) @ Vector((RT - 0.0079, 0, z)); low = min(b.last, key=lambda f: (f.calc_center_median() - c0).length); b.last.remove(low); b.bm.faces.remove(low)      # nobody sees the foot of a block
    # rim: thin outer lip, deep dish
    rim = [(0.2165, 0.080), (0.2215, 0.097), (0.2210, 0.1035), (0.2175, 0.1060), (0.2130, 0.1045), (0.2095, 0.0980), (0.2070, 0.080),
           (0.2010, 0.070), (0.1960, 0.0), (0.194, -0.090), (0.208, -0.102), (0.216, -0.098)]
    b.lathe(rim, M, 'rim', segs=64)
    # small hub, ten thin spokes that fork half way out and run high up into the lip
    hub = [(0.066, 0.008), (0.066, 0.040), (0.0625, 0.0445), (0.0340, 0.0470), (0.0315, 0.0440), (0.0315, 0.026)]
    b.lathe(hub, M, 'rim', segs=48)
    b.lathe([(0.0310, 0.030), (0.0310, 0.0440), (0.0290, 0.0465), (0.0005, 0.0480)], M, 'metal_dark', segs=28)
    for k in range(10):
        a = 2 * math.pi * (k + 0.5) / 10
        fork(b, M, a, [(0.058, 0.0, 0.0098, 0.0440, 0.026), (0.090, 0.0, 0.0078, 0.0530, 0.022), (0.122, 0.0, 0.0074, 0.0640, 0.019)], 'rim')
        for s_ in (-1, 1):
            fork(b, M, a, [(0.112, s_ * 0.0022, 0.0052, 0.0606, 0.018), (0.128, s_ * 0.0058, 0.0050, 0.0668, 0.017), (0.160, s_ * 0.0185, 0.0048, 0.0805, 0.016), (0.190, s_ * 0.0285, 0.0052, 0.0925, 0.017), (0.2090, s_ * 0.0335, 0.0068, 0.0985, 0.020)], 'rim')
    for k in range(5):
        a = 2 * math.pi * k / 5
        b.cyl(0.0088, 0.0080, 0.016, M @ RZ(a) @ T(0.0485, 0, 0.051), 'metal_bright', segs=6)
    b.cyl(0.0033, 0.0033, 0.028, M @ RZ(0.0) @ T(0.198, 0, 0.082) @ RY(-0.9), 'metal_dark', segs=6)
    # kite on the hub cap
    kite = [(0.0, 0.020), (0.011, 0.007), (0.0, -0.016), (-0.011, 0.007)]
    for p_, q_ in zip(kite, kite[1:] + kite[:1]): b.tube([M @ Vector((*p_, 0.0482)), M @ Vector((*q_, 0.0482))], 0.0011, 'rim', segs=5)
    disc = [(0.090, -0.052), (0.172, -0.052), (0.172, -0.044), (0.161, -0.044), (0.161, -0.032), (0.172, -0.032),
            (0.172, -0.024), (0.094, -0.024), (0.090, -0.004), (0.060, 0.008), (0.05, 0.012)]
    b.lathe(disc, M, 'disc', segs=40)
    b.done(sharp=35)
    cnode = MB('caliper_' + tag)
    ang = math.radians(150 if sy > 0 else 30)
    cc = c + Vector((-sx * 0.038, math.cos(ang) * 0.138, math.sin(ang) * 0.138))
    Mc = T(cc) @ RX(ang - math.pi / 2)
    cnode.box((0.085, 0.150, 0.068), Mc, 'caliper', bevel=0.010)
    for dy in (-0.045, 0.045):
        cnode.cyl(0.008, 0.008, 0.09, Mc @ T(0, dy, 0.0) @ RY(math.pi / 2), 'metal_dark', segs=8)
    cnode.box((0.045, 0.085, 0.27), T(c + Vector((-sx * 0.085, 0, 0.01))), 'metal_dark', bevel=0.012)
    cnode.cyl(0.052, 0.052, 0.07, T(c + Vector((-sx * 0.055, 0, 0))) @ Z2X, 'metal_dark', segs=20)
    cnode.done(sharp=35)
