"""Wheels of the Dado: eight plain flat spokes, gravel tyre, disc, caliper, suspension, floor."""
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


def wheel(tag):
    sx, sy = WHEELS[tag]
    c = Vector((sx * XW, sy * YW, ZW))
    NODE_ORIGIN['wheel_' + tag] = c
    NODE_ORIGIN['caliper_' + tag] = c
    M = T(c) @ (Z2X if sx > 0 else RZ(math.pi) @ Z2X)
    b = MB('wheel_' + tag)
    R0 = RT - 0.0052
    tyre = [(0.190, -0.074), (0.197, -0.087), (0.222, -0.098), (0.257, -0.1025), (0.287, -0.0985), (0.3015, -0.091),
            (R0 - 0.0015, -0.079), (R0, -0.04), (R0, 0.0), (R0, 0.04), (R0 - 0.0015, 0.079), (0.3015, 0.091),
            (0.287, 0.0985), (0.257, 0.1025), (0.222, 0.098), (0.197, 0.087), (0.190, 0.074)]
    b.lathe(tyre, M, 'tyre', segs=64, uvrect=(0, 0, 1, 1))
    nb = 42
    for ri, z in enumerate((-0.066, -0.023, 0.023, 0.066)):
        for k in range(nb):
            a = 2 * math.pi * (k + (0.5 if ri % 2 else 0.0)) / nb
            skew = 0.25 if ri in (1, 2) else -0.2
            b.box((0.0075, 0.031, 0.033 if ri in (1, 2) else 0.030),
                  M @ RZ(a) @ T(RT - 0.0042, 0, z) @ RX(skew * (1 if ri % 2 else -1)), 'tyre')
            b.pal((0.5, 0.5))
    # rim: broad stepped lip, deep well
    rim = [(0.196, 0.068), (0.2015, 0.084), (0.2010, 0.092), (0.196, 0.0955), (0.1905, 0.0935), (0.1865, 0.086), (0.1845, 0.070),
           (0.1800, 0.062), (0.1770, 0.0), (0.175, -0.086), (0.188, -0.092), (0.196, -0.086)]
    b.lathe(rim, M, 'rim', segs=56)
    # flat hub with eight straight, even spokes running flat into the lip
    hub = [(0.080, 0.010), (0.080, 0.050), (0.077, 0.0535), (0.036, 0.0535), (0.0335, 0.050), (0.0335, 0.030)]
    b.lathe(hub, M, 'rim', segs=48)
    b.lathe([(0.0330, 0.034), (0.0330, 0.0490), (0.0310, 0.0510), (0.0005, 0.0510)], M, 'metal_dark', segs=28)
    for k in range(8):
        a = 2 * math.pi * (k + 0.5) / 8
        spoke_bar(b, M, a, [(0.070, 0.0185, 0.0525, 0.026), (0.100, 0.0180, 0.0560, 0.024), (0.140, 0.0178, 0.0640, 0.022),
                            (0.170, 0.0190, 0.0715, 0.022), (0.1855, 0.0215, 0.0755, 0.022)], 'rim')
    for k in range(4):
        a = 2 * math.pi * k / 4
        b.lathe([(0.0125, 0.0530), (0.0120, 0.0475), (0.0005, 0.0475)], M @ RZ(a) @ T(0.054, 0, 0), 'metal_dark', segs=12)
        b.cyl(0.0088, 0.0080, 0.016, M @ RZ(a) @ T(0.054, 0, 0.054), 'metal_bright', segs=6)
    b.cyl(0.0033, 0.0033, 0.028, M @ RZ(0.0) @ T(0.172, 0, 0.066) @ RY(-0.9), 'metal_dark', segs=6)
    # die on the hub cap: three pips on the slant
    for k in (-1, 0, 1):
        b.lathe([(0.0043, 0.0512), (0.0040, 0.0520), (0.0004, 0.0520)], M @ T(k * 0.0125, k * 0.0125, 0), 'rim', segs=10)
    disc = [(0.086, -0.052), (0.152, -0.052), (0.152, -0.044), (0.141, -0.044), (0.141, -0.032), (0.152, -0.032),
            (0.152, -0.024), (0.090, -0.024), (0.086, -0.004), (0.060, 0.008), (0.05, 0.012)]
    b.lathe(disc, M, 'disc', segs=48)
    for k in range(30):
        a = 2 * math.pi * k / 30
        b.box((0.016, 0.004, 0.012), M @ RZ(a) @ T(0.146, 0, -0.038) @ RZ(0.5), 'disc')
    b.done(sharp=35)
    cnode = MB('caliper_' + tag)
    ang = math.radians(150 if sy > 0 else 30)
    cc = c + Vector((-sx * 0.038, math.cos(ang) * 0.128, math.sin(ang) * 0.128))
    Mc = T(cc) @ RX(ang - math.pi / 2)
    cnode.box((0.085, 0.150, 0.068), Mc, 'caliper', bevel=0.010)
    for dy in (-0.045, 0.045):
        cnode.cyl(0.008, 0.008, 0.09, Mc @ T(0, dy, 0.0) @ RY(math.pi / 2), 'metal_dark', segs=8)
    cnode.box((0.045, 0.085, 0.27), T(c + Vector((-sx * 0.085, 0, 0.01))), 'metal_dark', bevel=0.012)
    cnode.cyl(0.052, 0.052, 0.07, T(c + Vector((-sx * 0.055, 0, 0))) @ Z2X, 'metal_dark', segs=20)
    cnode.done(sharp=35)
