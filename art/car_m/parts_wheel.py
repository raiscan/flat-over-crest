"""Wheels of the Bogey: fifteen-inch alloy discs in dark silver with a ring of thirty-two small slots and a ring of sixteen, wide low tyres. And the badge in the round."""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix
import design as D
import body, badge, layout
from builder import *
from common import sstep

fl = float
XW, YW, ZW, RT = D.XW, D.YW, D.ZW, D.RT
WHEELS = {'FL': (-1, 1), 'FR': (1, 1), 'RL': (-1, -1), 'RR': (1, -1)}
NODE_ORIGIN = {}
ACC = layout.explicit(layout.SW[3])                                         # third colour


def emblem(b, M, R, line='metal_bright', lift=0.0012, segs=6, foot=0.0):
    """the badge as raised lines. Local Z faces the viewer, local Y is up. foot: so much wider (metres) is a black pair behind it, for paint of any colour"""
    if foot:
        for w, P in badge.figures()[0]: b.tube([M @ Vector((p[0] * R, p[1] * R, 0.0014)) for p in P], 1.0, 'trim', segs=segs, squash=(w * R + foot, 0.0016), caps=True)
        for x, y, r in badge.figures()[1]: b.sphere(1.0, M @ T(x * R, y * R, 0.0014), 'trim', u=12, v=6, scale=(r * R + foot, r * R + foot, 0.0018))
    L, H = badge.figures(); at = lambda p, r: M @ Vector((p[0] * R, p[1] * R, lift + r * 0.35))
    for w, P in L:
        b.tube([at(p, w * R) for p in P], 1.0, line, segs=segs, squash=(w * R, w * R), caps=P[0] != P[-1])
        if line == 'plate': b.pal((0.50, 0.25))
    for x, y, r in H:
        b.sphere(1.0, M @ T(x * R, y * R, lift + r * R * 0.25), line, u=10, v=6, scale=(r * R, r * R, r * R * 0.8))
        if line == 'plate': b.pal((0.50, 0.25))
    return b


def slotted_ring(b, M, z, r0, r1, rh, L, w, n, mat, depth, k=7, j=4, phase=0.0):
    """ring of metal between r0 and r1 with n radial slots (length L, width w, round ends) on the circle rh. The fields share the edges of their sectors exactly"""
    zf = z if callable(z) else (lambda r: z); half = math.pi / n; W = half * rh; h = w / 2; a = L / 2 - h
    P = lambda r, t, d=0.0: M @ Vector((r * math.cos(t), r * math.sin(t), zf(r) - d))
    lo, hi = r0 - rh, r1 - rh; edge = [(lo + (hi - lo) * i / k, W) for i in range(k)] + [(hi, W - 2 * W * i / j) for i in range(j)] + [(hi - (hi - lo) * i / k, -W) for i in range(k)] + [(lo, -W + 2 * W * i / j) for i in range(j)]
    def slot(u, v):
        q = math.hypot(u, v); c, s = u / q, v / q
        if abs(s) > 1e-9 and h / abs(s) * abs(c) <= a: t = h / abs(s)
        else: t = a * abs(c) + math.sqrt(max(0.0, h * h - (a * s) ** 2))
        return c * t, s * t
    hole = [slot(*e) for e in edge]; m = len(edge); ax = (M.to_3x3() @ Vector((0, 0, 1))).normalized()
    for i in range(n):
        c = 2 * math.pi * i / n + phase
        def fn():
            A = [b.bm.verts.new(P(rh + u, c + v / rh)) for u, v in hole]; B = [b.bm.verts.new(P(rh + u, c + v / rh)) for u, v in edge]; C = [b.bm.verts.new(P(rh + u, c + v / rh, depth)) for u, v in hole]
            for p in range(m): q = (p + 1) % m; b.bm.faces.new([A[p], A[q], B[q], B[p]]); b.bm.faces.new([A[q], A[p], C[p], C[q]])
        b._run(fn, mat); cc = P(rh, c); b.orient_last(lambda q, cc=cc: ax if abs((q - cc).dot(ax)) < depth * 0.3 else (cc - q) - ax * (cc - q).dot(ax))


def wheel(tag):
    sx, sy = WHEELS[tag]; c = Vector((sx * XW, sy * YW, ZW)); NODE_ORIGIN['wheel_' + tag] = c; NODE_ORIGIN['caliper_' + tag] = c
    M = T(c) @ (Z2X if sx > 0 else RZ(math.pi) @ Z2X) @ RZ({'FL': 0.3, 'FR': 1.1, 'RL': 0.0, 'RR': 2.0}[tag]); b = MB('wheel_' + tag); R0 = RT - 0.0060; H = D.TW / 2
    tyre = [(0.190, -0.066), (0.196, -0.080), (0.214, -0.0895), (0.238, -H), (0.262, -0.0905), (0.2800, -0.0835), (0.2895, -0.0745), (R0, -0.0640), (R0, -0.022), (R0, 0.022), (R0, 0.0640), (0.2895, 0.0745), (0.2800, 0.0835), (0.262, 0.0905), (0.238, H), (0.214, 0.0895), (0.196, 0.080), (0.190, 0.066)]
    b.lathe(tyre, M, 'tyre', segs=64, uvrect=(0, 0, 1, 1)); nb = 40
    for ri, z in enumerate((-0.0625, -0.0212, 0.0212, 0.0625)):
        mid = ri in (1, 2); skew = (0.24 if mid else -0.16) * (1 if ri % 2 else -1)
        for k in range(nb): b.box((0.0078, 0.0310, 0.0330 if mid else 0.0265), M @ RZ(2 * math.pi * (k + (0.5 if ri % 2 else 0.0)) / nb) @ T(RT - 0.00425 - (0.0 if mid else 0.0008), 0, z) @ RX(skew), 'tyre'); b.pal((0.5, 0.5))
    # rim: rolled lip and a deep barrel
    b.lathe([(0.1960, 0.0660), (0.2020, 0.0735), (0.2030, 0.0775), (0.2005, 0.0805), (0.1965, 0.0800), (0.1935, 0.0750), (0.1915, 0.0610), (0.1900, 0.0535)], M, 'rim', segs=64)
    b.lathe([(0.1911, 0.0595), (0.1899, 0.0545), (0.1860, 0.0512), (0.1825, 0.0503)], M, 'rim', segs=128)                                              # as many corners as the ring with the slots has, or the line between them is ragged
    b.lathe([(0.1880, 0.0480), (0.1800, 0.0200), (0.1780, -0.030), (0.1880, -0.062), (0.1960, -0.070)], M, 'rim', segs=40)
    # the disc: gently domed, two rings of slots, a turned groove between them, a dish round the hub
    # (the turned parts go on for 3 mm behind the rings with the slots: their corners do not meet, and there would be slits)
    face = lambda r: 0.0512 + 0.0125 * fl(sstep(0.186, 0.085, r))
    slotted_ring(b, M, face, 0.1300, 0.1860, 0.1585, 0.0370, 0.0112, 32, 'rim', 0.0090)
    b.lathe([(0.1330, face(0.1330) - 0.0010), (0.1300, face(0.1300)), (0.1285, face(0.1285) - 0.0022), (0.1240, face(0.1240) - 0.0022), (0.1225, face(0.1225)), (0.1195, face(0.1195) - 0.0010)], M, 'rim', segs=48)
    slotted_ring(b, M, face, 0.0850, 0.1225, 0.1035, 0.0215, 0.0092, 16, 'rim', 0.0090, k=6, j=6, phase=math.pi / 16)
    b.lathe([(0.0880, face(0.0880) - 0.0010), (0.0850, face(0.0850)), (0.0790, 0.0625), (0.0730, 0.0560), (0.0690, 0.0535), (0.0400, 0.0535), (0.0375, 0.0560)], M, 'rim', segs=48)
    b.lathe([(0.1840, 0.0050), (0.045, 0.0050)], M, 'underbody', segs=24)                     # dark behind the slots
    b.lathe([(0.0375, 0.0530), (0.0370, 0.0625), (0.0345, 0.0650), (0.0310, 0.0655), (0.0005, 0.0662)], M, 'trim', segs=28); emblem(b, M @ T(0, 0, 0.0656), 0.0330, 'rim', lift=0.0002, segs=5)
    for k in range(4):
        q = M @ RZ(2 * math.pi * k / 4 + 0.35) @ T(0.0545, 0, 0.0535); b.lathe([(0.0125, 0.0000), (0.0118, 0.0018), (0.0098, 0.0022)], q, 'metal_dark', segs=12); b.cyl(0.0090, 0.0082, 0.014, q @ T(0, 0, 0.0085), 'metal_bright', segs=6)
    b.cyl(0.0032, 0.0032, 0.026, M @ RZ(1.9) @ T(0.1830, 0, 0.0600) @ RY(-0.9), 'metal_dark', segs=6)
    b.lathe([(0.074, -0.052), (0.126, -0.052), (0.126, -0.032), (0.080, -0.032), (0.076, -0.010), (0.045, 0.000), (0.040, 0.002)], M, 'disc', segs=36); b.done(sharp=35)
    cn = MB('caliper_' + tag); ang = math.radians(150 if sy > 0 else 30); cc = c + Vector((-sx * 0.040, math.cos(ang) * 0.112, math.sin(ang) * 0.112)); Mc = T(cc) @ RX(ang - math.pi / 2)      # third colour: seen through the slots
    cn.box((0.066, 0.128, 0.056), Mc, 'paint', bevel=0.010); cn.pal(ACC); cn.box((0.070, 0.050, 0.030), Mc @ T(0, 0, 0.012), 'metal_dark', bevel=0.006)
    cn.box((0.040, 0.070, 0.22), T(c + Vector((-sx * 0.086, 0, 0.01))), 'metal_dark', bevel=0.010); cn.cyl(0.044, 0.044, 0.06, T(c + Vector((-sx * 0.058, 0, 0))) @ Z2X, 'metal_dark', segs=16); cn.done(sharp=35)
