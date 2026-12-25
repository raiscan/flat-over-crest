"""Wheels of the Twostep: five broad blades over ten thin ones, dark with a thin coloured edge; gravel tyre, disc, caliper."""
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


def swatch(b, k):
    """the last faces take a plain field of the atlas: first, second or third colour of the player"""
    import layout
    u, v = layout.SW[k]; return b.pal((-1.0 - u, v))


def blade(b, M, a):
    """one of five broad blades: narrow at the hub, wide at the lip, leaning a little like a hand in the wind, with a thin coloured edge"""
    ca, sa = math.cos(a), math.sin(a); W = lambda r, q, z: M @ Vector((r * ca - q * sa, r * sa + q * ca, z))
    st = [(0.056, -0.0150, 0.0150, 0.0420), (0.090, -0.0170, 0.0185, 0.0560), (0.130, -0.0205, 0.0270, 0.0730), (0.170, -0.0230, 0.0390, 0.0880), (0.198, -0.0235, 0.0500, 0.0975), (0.2125, -0.0220, 0.0560, 0.1015)]
    e = 0.0034; t = 0.012; g = 0.0022
    face = [[W(r, q0 + e, z), W(r, lerp_(q0, q1, 0.5), z + g), W(r, q1 - e, z)] for r, q0, q1, z in st]
    for side in (0, 1):                                                              # coloured edge, then the flank of the blade
        E = [[W(r, q0 + e, z), W(r, q0, z - e * 0.8)] if side == 0 else [W(r, q1, z - e * 0.8), W(r, q1 - e, z)] for r, q0, q1, z in st]
        F = [[W(r, q0, z - e * 0.8), W(r, q0 + 0.002, z - t)] if side == 0 else [W(r, q1 - 0.002, z - t), W(r, q1, z - e * 0.8)] for r, q0, q1, z in st]
        up = (M.to_3x3() @ Vector((0, 0, 1))); sd = (M.to_3x3() @ Vector((-sa, ca, 0))) * (-1 if side == 0 else 1)
        b.grid(E, 'paint').orient_last(lambda c, sd=sd: up + sd * 0.8); swatch(b, 3); b.grid(F, 'rim').orient_last(lambda c, sd=sd: sd)
    b.grid(face, 'rim').orient_last(lambda c: M.to_3x3() @ Vector((0, 0, 1)))
    b.grid([[W(r, q0 + 0.002, z - t), W(r, q1 - 0.002, z - t)] for r, q0, q1, z in st], 'rim').orient_last(lambda c: M.to_3x3() @ Vector((0, 0, -1)))


def lerp_(a, b, t): return a + (b - a) * t


def wheel(tag):
    sx, sy = WHEELS[tag]
    c = Vector((sx * XW, sy * YW, ZW))
    NODE_ORIGIN['wheel_' + tag] = c
    NODE_ORIGIN['caliper_' + tag] = c
    M = T(c) @ (Z2X if sx > 0 else RZ(math.pi) @ Z2X)
    b = MB('wheel_' + tag)
    R0 = RT - 0.0052
    tyre = [(0.2205, -0.090), (0.2280, -0.102), (0.2510, -0.1110), (0.2790, -0.1150), (0.3050, -0.1115), (0.3195, -0.1040),
            (R0 - 0.0015, -0.092), (R0, -0.046), (R0, 0.0), (R0, 0.046), (R0 - 0.0015, 0.092), (0.3195, 0.1040),
            (0.3050, 0.1115), (0.2790, 0.1150), (0.2510, 0.1110), (0.2280, 0.102), (0.2205, 0.090)]
    b.lathe(tyre, M, 'tyre', segs=64, uvrect=(0, 0, 1, 1))
    nb = 42
    for ri, z in enumerate((-0.076, -0.0265, 0.0265, 0.076)):
        for k in range(nb):
            a = 2 * math.pi * (k + (0.5 if ri % 2 else 0.0)) / nb
            skew = 0.25 if ri in (1, 2) else -0.2
            b.box((0.0075, 0.031, 0.038 if ri in (1, 2) else 0.035),
                  M @ RZ(a) @ T(RT - 0.0042, 0, z) @ RX(skew * (1 if ri % 2 else -1)), 'tyre')
            b.pal((0.5, 0.5)); c0 = M @ RZ(a) @ Vector((RT - 0.0079, 0, z)); low = min(b.last, key=lambda f: (f.calc_center_median() - c0).length); b.last.remove(low); b.bm.faces.remove(low)      # nobody sees the foot of a block
    # rim: thin outer lip with a painted edge, two layers: ten thin spokes far in, five broad blades over them
    rim = [(0.2200, 0.080), (0.2255, 0.097), (0.2250, 0.1040), (0.2215, 0.1070), (0.2180, 0.1062)]
    b.lathe(rim, M, 'rim', segs=64)
    b.lathe([(0.2180, 0.1062), (0.2135, 0.1040)], M, 'paint', segs=64); swatch(b, 3)                       # the thin coloured edge
    b.lathe([(0.2135, 0.1040), (0.2105, 0.0960), (0.2085, 0.078), (0.2030, 0.066), (0.1985, 0.0), (0.196, -0.090), (0.210, -0.102), (0.218, -0.098)], M, 'rim', segs=64)
    hub = [(0.074, 0.000), (0.074, 0.030), (0.070, 0.0345), (0.0360, 0.0480), (0.0335, 0.0455), (0.0335, 0.026)]
    b.lathe(hub, M, 'rim', segs=48)
    b.lathe([(0.0330, 0.030), (0.0330, 0.0455), (0.0310, 0.0490), (0.0005, 0.0505)], M, 'metal_dark', segs=28)
    for k in range(10):                                                                                   # the inner layer
        a = 2 * math.pi * (k + 0.5) / 10
        fork(b, M, a, [(0.066, 0.0, 0.0080, 0.0240, 0.020), (0.120, 0.0, 0.0062, 0.0330, 0.016), (0.170, 0.0, 0.0062, 0.0480, 0.016), (0.2045, 0.0, 0.0085, 0.0620, 0.020)], 'rim')
    for k in range(5): blade(b, M, 2 * math.pi * k / 5)                                                    # the outer one
    for k in range(5):
        a = 2 * math.pi * (k + 0.5) / 5
        b.cyl(0.0088, 0.0080, 0.016, M @ RZ(a) @ T(0.0535, 0, 0.043), 'metal_bright', segs=6)
    b.cyl(0.0033, 0.0033, 0.028, M @ RZ(2 * math.pi * 0.1) @ T(0.200, 0, 0.082) @ RY(-0.9), 'metal_dark', segs=6)
    # the maypole on the hub cap
    b.tube([M @ Vector((0, -0.021, 0.0508)), M @ Vector((0, 0.021, 0.0508))], 0.0013, 'metal_bright', segs=5)
    for s_ in (-1, 1): b.tube([M @ Vector((s_ * 0.0085 * math.sin(math.pi * (1 + 2 * t)) * (1 - 0.25 * t), 0.018 - 0.036 * t, 0.0512)) for t in np.linspace(0, 1, 13)], 0.0013, 'metal_bright', segs=5)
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
