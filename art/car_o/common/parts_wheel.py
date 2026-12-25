"""Wheels of the two vans: white steel wheels with eight round holes, tall gravel tyres; on the ice-cream van the middle is painted and wears a chrome cap."""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix
import design as D
import body, layout, van
from builder import *
from common import sstep

fl = float
XW, YW, ZW, RT = D.XW, D.YW, D.ZW, D.RT
WHEELS = {'FL': (-1, 1), 'FR': (1, 1), 'RL': (-1, -1), 'RR': (1, -1)}
NODE_ORIGIN = {}
NH = 8                                                                      # holes in the steel wheel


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
        hole, edge = [], []; ts = [2 * math.pi * i / m + math.pi / m for i in range(m)]
        for q in (math.atan2(w * rh, r1 - rh), math.atan2(w * rh, r0 - rh)):     # the four corners of the sector must be hit exactly
            for t in (q, 2 * math.pi - q): i = min(range(m), key=lambda i: abs(ts[i] - t)); ts[i] = t
        for t in ts:
            x, y = rh + h * math.cos(t), h * math.sin(t); hole.append((math.hypot(x, y), c + math.atan2(y, x)))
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
        b.orient_last(lambda q, ax=ax, cc=cc: ax if ((q - cc) - ax * (q - cc).dot(ax)).length > h * 1.03 else (cc - q) - ax * (cc - q).dot(ax))


def wheel(tag):
    sx, sy = WHEELS[tag]
    c = Vector((sx * XW, sy * YW, ZW))
    NODE_ORIGIN['wheel_' + tag] = c
    NODE_ORIGIN['caliper_' + tag] = c
    M = T(c) @ (Z2X if sx > 0 else RZ(math.pi) @ Z2X) @ RZ({'FL': 0.3, 'FR': 1.1, 'RL': 0.0, 'RR': 2.0}[tag])
    b = MB('wheel_' + tag); DR = van.DR; mid_mat = 'paint' if DR else 'rim'
    tone = (lambda: b.pal(layout.explicit(layout.SW[2]))) if DR else (lambda: b)
    R0 = RT - 0.0070; H = D.TW / 2
    tyre = [(0.190, -0.070), (0.197, -0.082), (0.225, -0.0945), (0.262, -H), (0.292, -0.0940), (0.3130, -0.0865),
            (R0 - 0.0018, -0.0755), (R0, -0.038), (R0, 0.0), (R0, 0.038), (R0 - 0.0018, 0.0755), (0.3130, 0.0865),
            (0.292, 0.0940), (0.262, H), (0.225, 0.0945), (0.197, 0.082), (0.190, 0.070)]
    b.lathe(tyre, M, 'tyre', segs=64, uvrect=(0, 0, 1, 1))
    nb = 42
    for ri, z in enumerate((-0.0630, -0.0220, 0.0220, 0.0630)):
        mid = ri in (1, 2)
        for k in range(nb):
            a = 2 * math.pi * (k + (0.5 if ri % 2 else 0.0)) / nb
            skew = 0.22 if mid else -0.18
            b.box((0.0095, 0.0320, 0.0320 if mid else 0.0290), M @ RZ(a) @ T(RT - 0.00485 - (0.0 if mid else 0.0006), 0, z) @ RX(skew * (1 if ri % 2 else -1)), 'tyre')
            b.pal((0.5, 0.5))
    # rim: rolled lip, drop centre
    rim = [(0.196, 0.066), (0.2020, 0.0790), (0.2020, 0.0850), (0.1980, 0.0885), (0.1930, 0.0870), (0.1900, 0.0790), (0.1880, 0.0640),
           (0.1830, 0.0560), (0.1790, 0.0300), (0.1700, 0.0080), (0.1680, -0.020), (0.1780, -0.050), (0.1880, -0.074), (0.1960, -0.074)]
    b.lathe(rim, M, 'rim', segs=56)
    # pressed centre: outer flange, a dished ring with eight round holes, a raised bowl round the hub
    face = lambda r: 0.0330 + 0.0110 * fl(sstep(0.168, 0.112, r))
    b.lathe([(0.1790, 0.0240), (0.1770, 0.0295), (0.1735, 0.0328), (0.1650, face(0.1650))], M, mid_mat, segs=48); tone()
    n0 = len(b.bm.faces); annulus_with_holes(b, M, face, 0.1050, 0.1650, 0.1360, 0.0190, NH, mid_mat, 0.0080, fine=7)
    if DR:
        for f in b.bm.faces:
            if f.material_index == b.mi(mid_mat):
                for lp in f.loops: lp[b.uv].uv = layout.explicit(layout.SW[2])
    b.lathe([(0.1050, face(0.1050)), (0.0980, 0.0475), (0.0920, 0.0545), (0.0840, 0.0580), (0.0500, 0.0580), (0.0465, 0.0595)], M, mid_mat, segs=48); tone()
    b.lathe([(0.1680, 0.006), (0.045, 0.006)], M, 'underbody', segs=24)                       # dark behind the holes
    if DR:                                                                                   # a shiny domed cap with a cherry of a button
        b.lathe([(0.0780, 0.0572), (0.0790, 0.0600), (0.0770, 0.0640), (0.0690, 0.0700), (0.0540, 0.0770), (0.0340, 0.0830), (0.0130, 0.0855)], M, 'metal_bright', segs=48)
        b.lathe([(0.0140, 0.0848), (0.0140, 0.0880), (0.0110, 0.0915), (0.0005, 0.0935)], M, 'paint', segs=20); b.pal(layout.explicit(layout.SW[3]))
    else:
        b.lathe([(0.0465, 0.0595), (0.0420, 0.0640), (0.0410, 0.0700)], M, 'rim', segs=36)
        if tag != 'FR':                                                                      # the cap over the hub, on the fourth wheel it went missing
            b.lathe([(0.0410, 0.0680), (0.0405, 0.0790), (0.0350, 0.0850), (0.0005, 0.0880)], M, 'metal_dark' if tag == 'RR' else 'metal_bright', segs=28)
        else: b.lathe([(0.0405, 0.0660), (0.0290, 0.0660), (0.0285, 0.0740), (0.0005, 0.0750)], M, 'metal_dark', segs=20)
    for k in range(5):
        q = M @ RZ(2 * math.pi * k / 5 + 0.35) @ T(0.0660 if not DR else 0.0890, 0, 0.0580 if not DR else 0.0540)
        if DR: continue
        b.lathe([(0.0135, 0.0000), (0.0128, 0.0020), (0.0100, 0.0026)], q, 'metal_dark', segs=12)
        b.cyl(0.0098, 0.0090, 0.016, q @ T(0, 0, 0.0095), 'metal_dark' if (k + sx) % 3 == 0 else 'metal_bright', segs=6)
    b.cyl(0.0034, 0.0034, 0.030, M @ RZ(1.9) @ T(0.1760, 0, 0.054) @ RY(-0.9), 'metal_dark', segs=6)
    disc = [(0.080, -0.052), (0.138, -0.052), (0.138, -0.040), (0.090, -0.040), (0.086, -0.012), (0.055, 0.000), (0.050, 0.002)]
    b.lathe(disc, M, 'disc', segs=36)
    b.done(sharp=35)
    cnode = MB('caliper_' + tag)
    ang = math.radians(150 if sy > 0 else 30)
    cc = c + Vector((-sx * 0.045, math.cos(ang) * 0.118, math.sin(ang) * 0.118))
    Mc = T(cc) @ RX(ang - math.pi / 2)
    cnode.box((0.066, 0.130, 0.058), Mc, 'metal_dark', bevel=0.008)
    cnode.box((0.046, 0.084, 0.25), T(c + Vector((-sx * 0.086, 0, 0.01))), 'metal_dark', bevel=0.012)
    cnode.cyl(0.050, 0.050, 0.07, T(c + Vector((-sx * 0.058, 0, 0))) @ Z2X, 'metal_dark', segs=18)
    cnode.done(sharp=35)
