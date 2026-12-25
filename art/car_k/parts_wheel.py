"""Wheels of the Pip: thirteen-inch steel wheels with a ring of small round holes, one plastic hubcap that never got lost, narrow gravel tyres."""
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
HUBCAP = 'RL'
NH = 14                                                                     # holes in the steel wheel


def pip_strokes(R):
    """the badge of Wade in two strokes: a round apple pip and its small stalk (half width of the line, points)"""
    t = np.linspace(0.18, 2 * math.pi + 0.02, 26)
    return [(R * 0.125, [(0.80 * R * math.sin(a) * (1 - 0.24 * math.cos(a)), -0.20 * R + 0.80 * R * math.cos(a)) for a in t]),
            (R * 0.105, [(-0.02 * R, 0.30 * R), (0.04 * R, 0.62 * R), (0.20 * R, 0.92 * R), (0.46 * R, 1.10 * R)])]


def annulus_with_holes(b, M, z, r0, r1, rh, h, n, mat, depth, fine=10):
    """ring of sheet metal between r0 and r1 with n round holes of radius h on the circle rh, each with a drawn-in edge"""
    zf = z if callable(z) else (lambda r: z)
    P = lambda r, a, d=0.0: M @ Vector((r * math.cos(a), r * math.sin(a), zf(r) - d)); w = math.pi / n
    for k in range(n):
        c = 2 * math.pi * k / n; m = 4 * fine
        hole, edge = [], []
        for i in range(m):
            t = 2 * math.pi * i / m + math.pi / m; x, y = rh + h * math.cos(t), h * math.sin(t); hole.append((math.hypot(x, y), c + math.atan2(y, x)))
            ct, st = math.cos(t), math.sin(t)                                # outer partner on the border of the sector
            lim = []
            if ct > 1e-6: lim.append((r1 - rh) / ct)
            if ct < -1e-6: lim.append((r0 - rh) / ct)
            if abs(st) > 1e-6: lim.append(w * rh / abs(st))
            q = min(lim); u, v = q * ct, q * st; edge.append((rh + u, c + v / rh))
        def fn():
            A = [b.bm.verts.new(P(*p)) for p in hole]; B = [b.bm.verts.new(P(*p)) for p in edge]; C = [b.bm.verts.new(P(p[0], p[1], depth)) for p in hole]
            for i in range(m):
                j = (i + 1) % m; b.bm.faces.new([A[i], A[j], B[j], B[i]]); b.bm.faces.new([A[j], A[i], C[i], C[j]])
        b._run(fn, mat); ax = (M.to_3x3() @ Vector((0, 0, 1))).normalized(); cc = P(rh, c)
        b.orient_last(lambda q, ax=ax, cc=cc: ax if abs((q - cc).dot(ax)) < depth * 0.3 else (cc - q) - ax * (cc - q).dot(ax))


def wheel(tag):
    sx, sy = WHEELS[tag]
    c = Vector((sx * XW, sy * YW, ZW))
    NODE_ORIGIN['wheel_' + tag] = c
    NODE_ORIGIN['caliper_' + tag] = c
    M = T(c) @ (Z2X if sx > 0 else RZ(math.pi) @ Z2X) @ RZ({'FL': 0.3, 'FR': 1.1, 'RL': 0.0, 'RR': 2.0}[tag])
    b = MB('wheel_' + tag)
    R0 = RT - 0.0062; H = D.TW / 2
    tyre = [(0.166, -0.058), (0.172, -0.070), (0.196, -0.0795), (0.226, -H), (0.250, -0.0800), (0.2660, -0.0730),
            (R0 - 0.0020, -0.0625), (R0, -0.032), (R0, 0.0), (R0, 0.032), (R0 - 0.0020, 0.0625), (0.2660, 0.0730),
            (0.250, 0.0800), (0.226, H), (0.196, 0.0795), (0.172, 0.070), (0.166, 0.058)]
    b.lathe(tyre, M, 'tyre', segs=60, uvrect=(0, 0, 1, 1))
    nb = 38
    for ri, z in enumerate((-0.0535, -0.0185, 0.0185, 0.0535)):
        mid = ri in (1, 2)
        for k in range(nb):
            a = 2 * math.pi * (k + (0.5 if ri % 2 else 0.0)) / nb
            skew = 0.22 if mid else -0.18
            b.box((0.0085, 0.0290, 0.0275 if mid else 0.0245), M @ RZ(a) @ T(RT - 0.00435 - (0.0 if mid else 0.0006), 0, z) @ RX(skew * (1 if ri % 2 else -1)), 'tyre')
            b.pal((0.5, 0.5))
    # rim: narrow rolled lip, drop centre
    rim = [(0.1715, 0.0560), (0.1765, 0.0650), (0.1765, 0.0700), (0.1735, 0.0728), (0.1695, 0.0715), (0.1670, 0.0650), (0.1650, 0.0520),
           (0.1600, 0.0440), (0.1570, 0.0200), (0.1500, 0.0050), (0.1480, -0.020), (0.1580, -0.045), (0.1660, -0.062), (0.1725, -0.060)]
    b.lathe(rim, M, 'rim', segs=48)
    # pressed centre: outer flange, a dished ring with small round holes, a raised bowl round the hub
    face = lambda r: 0.0300 + 0.0060 * fl(sstep(0.140, 0.106, r))
    b.lathe([(0.1570, 0.0180), (0.1550, 0.0262), (0.1505, 0.0296), (0.1420, face(0.1420)), (0.1380, face(0.1380) - 0.0010)], M, 'rim', segs=48)        # its edge goes on behind the ring with the holes, or the corners would leave slits
    annulus_with_holes(b, M, face, 0.1000, 0.1420, 0.1205, 0.0105, NH, 'rim', 0.0060, fine=4)
    b.lathe([(0.1040, face(0.1040) - 0.0010), (0.1000, face(0.1000)), (0.0930, 0.0385), (0.0860, 0.0440), (0.0780, 0.0465), (0.0420, 0.0465), (0.0390, 0.0480), (0.0365, 0.0520), (0.0360, 0.0560)], M, 'rim', segs=42)
    b.lathe([(0.1480, 0.004), (0.045, 0.004)], M, 'underbody', segs=24)                       # dark behind the holes
    if tag == HUBCAP:
        hub_cap(b, M)
    else:
        b.lathe([(0.0360, 0.0540), (0.0350, 0.0640), (0.0290, 0.0690), (0.0005, 0.0705)], M, 'metal_dark', segs=24)          # grease cap
        for k in range(4):
            q = M @ RZ(2 * math.pi * k / 4 + 0.35) @ T(0.0600, 0, 0.0465)
            b.lathe([(0.0125, 0.0000), (0.0118, 0.0020), (0.0095, 0.0026)], q, 'metal_dark', segs=12)
            if not (tag == 'FR' and k == 2):                                                    # chrome nut or rusty nut
                b.cyl(0.0092, 0.0084, 0.016, q @ T(0, 0, 0.0095), 'metal_bright', segs=6)
            else:
                b.cyl(0.0092, 0.0084, 0.016, q @ T(0, 0, 0.0095), 'metal_dark', segs=6)
    b.cyl(0.0032, 0.0032, 0.026, M @ RZ(1.9) @ T(0.1540, 0, 0.044) @ RY(-0.9), 'metal_dark', segs=6)
    disc = [(0.070, -0.050), (0.118, -0.050), (0.118, -0.040), (0.078, -0.040), (0.074, -0.012), (0.045, 0.000), (0.040, 0.002)]
    b.lathe(disc, M, 'disc', segs=32)
    b.done(sharp=35)
    cnode = MB('caliper_' + tag)
    ang = math.radians(150 if sy > 0 else 30)
    cc = c + Vector((-sx * 0.045, math.cos(ang) * 0.100, math.sin(ang) * 0.100))
    Mc = T(cc) @ RX(ang - math.pi / 2)
    cnode.box((0.058, 0.110, 0.050), Mc, 'metal_dark', bevel=0.008)
    cnode.box((0.040, 0.070, 0.21), T(c + Vector((-sx * 0.080, 0, 0.01))), 'metal_dark', bevel=0.010)
    cnode.cyl(0.042, 0.042, 0.06, T(c + Vector((-sx * 0.055, 0, 0))) @ Z2X, 'metal_dark', segs=16)
    cnode.done(sharp=35)


def hub_cap(b, M):
    """silver-grey plastic disc with twelve little windows, a scuffed relic of better days"""
    z = lambda r: 0.0590 + 0.0070 * (1 - (r / 0.166) ** 2)
    b.lathe([(0.1650, 0.0560), (0.1660, 0.0625), (0.1635, 0.0660), (0.1580, 0.0650), (0.1520, z(0.1520))], M, 'rim', segs=48)
    n = 12; r0, r1 = 0.1130, 0.1390; P = lambda r, a, d=0.0: M @ Vector((r * math.cos(a), r * math.sin(a), z(r) - d)); ax = (M.to_3x3() @ Vector((0, 0, 1))).normalized()
    b.lathe([(0.1520, z(0.1520)), (0.1460, z(0.1460)), (r1, z(r1))], M, 'rim', segs=n * 4)
    for k in range(n):
        a0 = 2 * math.pi * k / n; s = 2 * math.pi / n; A = [a0 + s * t for t in (0.0, 0.16, 0.5, 0.84, 1.0)]
        for i, j in ((0, 1), (3, 4)): b.grid([[P(r, A[i]), P(r, A[j])] for r in (r1, (r0 + r1) / 2, r0)], 'rim').orient_last(lambda c: ax)
        w = [(r1, A[1]), (r1, A[2]), (r1, A[3]), (r0, A[3]), (r0, A[2]), (r0, A[1])]; cen = P((r0 + r1) / 2, A[2])
        b.grid([[P(*q) for q in w + w[:1]], [P(*q, 0.010) for q in w + w[:1]]], 'rim').orient_last(lambda c, cen=cen: (cen - c) - ax * (cen - c).dot(ax))
        b.grid([[P(r1, a, 0.010) for a in A[1:4]], [P(r0, a, 0.010) for a in A[1:4]]], 'trim').orient_last(lambda c: ax)
    b.lathe([(r0, z(r0)), (0.090, z(0.090)), (0.052, z(0.052)), (0.049, z(0.049) + 0.0035), (0.0440, z(0.044) + 0.0045), (0.0005, z(0.0) + 0.0055)], M, 'rim', segs=n * 4)
    for r, line in pip_strokes(0.0160): b.tube([M @ Vector((x, y, z(0.0) + 0.0062)) for x, y in line], r, 'metal_dark', segs=5)
