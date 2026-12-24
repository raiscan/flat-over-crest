"""What makes the Bock the Bock: the wing on its two fins, the splitter, the closed wheels."""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix
import design as D
import body
from builder import *
from common import sstep

fl = float
XW, YW, ZW = D.XW, D.YW, D.ZW
WING_ORG = Vector((0, -1.86, 1.00))


def loft(b, secs, mat, caps=True):
    """closed sections (lists of points, all of one length) joined in order"""
    def fn():
        vs = [[b.bm.verts.new(Vector(p)) for p in s] for s in secs]; n = len(secs[0])
        for i in range(len(secs) - 1):
            for j in range(n):
                k = (j + 1) % n; b.bm.faces.new([vs[i][j], vs[i][k], vs[i + 1][k], vs[i + 1][j]])
        if caps:
            b.bm.faces.new(vs[0][::-1]); b.bm.faces.new(vs[-1])
    b._run(fn, mat); bmesh.ops.recalc_face_normals(b.bm, faces=b.last)
    return b


def blade(xs, chord, yle, zle, aoa, th=0.10, camber=-0.045, N=12, tail=0.010):
    """wing section at x: a blunt nose, a flat top, a cut-off tail"""
    up, lo = [], []
    for i in range(N + 1):
        s = 0.5 * (1 - math.cos(math.pi * i / N))
        yt = 5 * th * (0.2969 * math.sqrt(s) - 0.126 * s - 0.3516 * s ** 2 + 0.2843 * s ** 3 - 0.1036 * s ** 4) + tail / chord * 0.5 * s ** 3
        c = camber * 4 * s * (1 - s); up.append((s, c + yt)); lo.append((s, c - yt))
    ca, sa = math.cos(aoa), math.sin(aoa)
    return [(xs, yle - (s * ca - t * sa) * chord, zle + (s * sa + t * ca) * chord) for s, t in up + lo[::-1][:-1]]


BLX, YLE, ZLE, CH, AOA = 0.836, -1.632, 1.212, 0.470, math.radians(7.5)


def fin_section(s, sx):
    """slice of a side fin at height share s: grows out of the rear wing like a shark's back and ends as the end plate of the blade"""
    e = s ** 1.15
    yf = -1.190 + (-1.606 + 1.190) * (1 - (1 - min(s, 1.0)) ** 1.30)
    yr = -1.900 + (-2.108 + 1.900) * e
    x = 0.768 + (0.838 - 0.768) * s ** 0.8
    t = (0.028 + 0.060 * (1 - s) ** 5) * (0.55 if s > 0.995 else 1.0)
    top = lambda y: ZLE + 0.052 + (YLE - y) * math.tan(AOA) * 1.02
    def pt(dx, y): return (sx * (x + dx), y, 0.893 + (top(y) - 0.893) * s)
    pts = []; L = yf - yr; n = 7
    if s > 0.97: yf -= 0.010; yr += 0.010                              # softly rounded top corners
    for k in range(n + 1):                                             # rounded nose
        a = math.pi * k / n - math.pi / 2; pts.append(pt(t / 2 * math.sin(a), yf - 1.6 * t * (1 - math.cos(a))))
    for q in (0.35, 0.65, 0.94): pts.append(pt(t / 2, yf - L * q))
    pts.append(pt(t * 0.30, yr)); pts.append(pt(-t * 0.30, yr))
    for q in (0.94, 0.65, 0.35): pts.append(pt(-t / 2, yf - L * q))
    return pts


def wing(NODE_ORIGIN):
    b = MB('wing'); NODE_ORIGIN['wing'] = WING_ORG
    xs = np.linspace(-BLX, BLX, 21)
    secs = []
    for x in xs:
        q = abs(x) / BLX; secs.append(blade(x, CH * (1 - 0.020 * q ** 2), YLE - 0.012 * q ** 2, ZLE, AOA, th=0.105))
    loft(b, secs, 'paint')
    for sx in (1, -1):
        loft(b, [fin_section(s, sx) for s in (0, 0.06, 0.13, 0.21, 0.30, 0.40, 0.51, 0.62, 0.73, 0.83, 0.92, 0.985, 1.0)], 'paint')
    # gurney strip along the tail edge, two thin stays in the middle
    yt, zt = YLE - CH * math.cos(AOA), ZLE + CH * math.sin(AOA)
    b.box((1.64, 0.006, 0.030), T((0, yt - 0.004, zt + 0.012)), 'trim', bevel=0.002)
    for sx in (1, -1):
        x = sx * 0.300; z0 = fl(D.T_low(x, -1.80))
        P = [(-1.735, z0 - 0.01), (-1.845, z0 - 0.01), (-1.945, ZLE + 0.018), (-1.865, ZLE + 0.010)]
        loft(b, [[(x + d, y, z) for y, z in P] for d in (-0.006, 0.006)], 'trim')
        b.box((0.050, 0.150, 0.007), T((x, -1.790, z0 + 0.003)) @ RX(0.02), 'trim', bevel=0.002)
        for y in (-1.735, -1.845): b.cyl(0.006, 0.006, 0.006, T((x + 0.017, y, z0 + 0.008)), 'metal_bright', segs=6); b.cyl(0.006, 0.006, 0.006, T((x - 0.017, y, z0 + 0.008)), 'metal_bright', segs=6)
    b.done(sharp=38)


def splitter():
    b = MB('bumper_F')
    zt, th = 0.196, 0.013
    xs = np.concatenate([np.linspace(-0.925, -0.86, 5), np.linspace(-0.80, 0.80, 25), np.linspace(0.86, 0.925, 5)])
    fy = lambda x: 2.166 - 0.060 * (abs(x) / 0.90) ** 2.6 - 0.10 * max(0.0, (abs(x) - 0.86) / 0.065) ** 2
    secs = []
    for x in xs:
        y1 = fy(x); y0 = 1.70; z = lambda y: zt + 0.010 * fl(sstep(2.02, 2.15, y))
        secs.append([(x, y0, zt - th), (x, y0, zt), (x, 1.96, zt), (x, y1 - 0.035, z(y1 - 0.035)), (x, y1 - 0.006, z(y1)), (x, y1, z(y1) - 0.004), (x, y1 - 0.004, z(y1) - th), (x, y1 - 0.05, z(y1 - 0.05) - th)])
    loft(b, secs, 'trim')
    # upright plates at both ends and two stays with turnbuckles
    for sx in (1, -1):
        x = sx * 0.921
        P = [(1.720, 0.192), (1.700, 0.236)] + [(1.700 + 0.23 * t, 0.236 + 0.050 * math.sin(t * math.pi / 2)) for t in (0.35, 0.7, 1.0)] + [(1.930 + 0.150 * math.sin(q), 0.200 + 0.086 * math.cos(q)) for q in (0.3, 0.6, 0.9, 1.2, 1.45)] + [(1.99, 0.192)]
        loft(b, [[(x + d, y, z) for y, z in P] for d in (-0.005, 0.005)], 'trim')
        a = Vector((sx * 0.531, 2.128, 0.206)); p, n = front_pt(sx * 0.531, 0.330)
        if p is not None:
            b.tube([a, p + Vector((0, 0.004, 0))], 0.0045, 'metal_bright', segs=8); m = a.lerp(p, 0.45); b.tube([m, m + (p - a).normalized() * 0.040], 0.0078, 'metal_dark', segs=6)
            b.box((0.024, 0.022, 0.006), T(a), 'metal_dark', bevel=0.001); b.cyl(0.013, 0.013, 0.006, T(p + Vector((0, 0.002, 0))) @ Z2Y, 'metal_dark', segs=12)
    b.done(sharp=35)


# ------------------------------------------------------------------------------------------------ wheels
TW = 0.115                                              # half the width of the tyre
RR = 0.214                                              # rim edge


def tyre(b, M):
    prof = [(0.206, -0.086), (0.213, -0.099), (0.238, -0.111), (0.270, TW * -1), (0.298, -0.1115), (0.3125, -0.103),
            (0.3185, -0.091), (0.3195, -0.045), (0.3195, 0.0), (0.3195, 0.045), (0.3185, 0.091), (0.3125, 0.103),
            (0.298, 0.1115), (0.270, TW), (0.238, 0.111), (0.213, 0.099), (0.206, 0.086)]
    b.lathe(prof, M, 'tyre', segs=64, uvrect=(0, 0, 1, 1))
    nb = 44
    for ri, z in enumerate((-0.076, -0.0265, 0.0265, 0.076)):
        for k in range(nb):
            a = 2 * math.pi * (k + (0.5 if ri % 2 else 0.0)) / nb; skew = 0.25 if ri in (1, 2) else -0.2
            b.box((0.0078, 0.031, 0.038 if ri in (1, 2) else 0.033), M @ RZ(a) @ T(0.3211, 0, z) @ RX(skew * (1 if ri % 2 else -1)), 'tyre'); b.pal((0.5, 0.5))


def rim(b, M):
    """A flat, nearly closed disc: sixteen short slots round the edge, a shallow step, a sunk centre with five nuts."""
    outer = [(0.206, 0.076), (0.2135, 0.093), (0.2140, 0.1005), (0.2105, 0.1040), (0.2055, 0.1030), (0.2020, 0.0985), (0.1990, 0.0955), (0.1965, 0.0948)]
    b.lathe(outer, M, 'rim', segs=64)
    b.lathe([(0.1965, 0.0948), (0.1950, 0.0915), (0.1945, 0.070), (0.1900, 0.0), (0.1880, -0.095), (0.200, -0.103), (0.206, -0.096)], M, 'rim', segs=48)
    face = [(0.1660, 0.0890), (0.1645, 0.0935), (0.1610, 0.0950), (0.1200, 0.0925), (0.1165, 0.0920), (0.1135, 0.0885), (0.0700, 0.0850), (0.0660, 0.0840), (0.0635, 0.0790), (0.0630, 0.0700), (0.0300, 0.0690)]
    b.lathe(face, M, 'rim', segs=64)
    b.lathe([(0.1660, 0.0890), (0.1655, 0.0780), (0.0600, 0.0600)], M, 'metal_dark', segs=48)
    ns = 16
    for k in range(ns):                                 # bridges between disc and edge
        a0 = 2 * math.pi * k / ns; w0, w1 = 0.0135, 0.0170; pts = []
        P = []
        for r, w, z in ((0.1625, 0.0165, 0.0944), (0.1700, w0, 0.0940), (0.1880, w0, 0.0943), (0.1975, w1, 0.0953)):
            P.append([M @ RZ(a0) @ Vector((math.sqrt(max(r * r - y * y, 0)), y, z + dz)) for y, dz in ((-w, -0.022), (-w, -0.0022), (-w + 0.0022, 0.0), (0, 0.0002), (w - 0.0022, 0.0), (w, -0.0022), (w, -0.022))])
        b.grid(P, 'rim').orient_last(lambda c, n=M.to_3x3() @ Vector((0, 0, 1)): n)
    for k in range(5):
        a = 2 * math.pi * (k + 0.5) / 5; b.cyl(0.0098, 0.0088, 0.020, M @ RZ(a) @ T(0.0475, 0, 0.0785), 'metal_bright', segs=6)
    b.lathe([(0.0300, 0.0690), (0.0300, 0.0800), (0.0275, 0.0840), (0.0150, 0.0862), (0.0004, 0.0866)], M, 'metal_dark', segs=24)
    b.cyl(0.0032, 0.0032, 0.024, M @ RZ(0.196) @ T(0.183, 0, 0.092) @ RY(-0.35), 'metal_dark', segs=6)


def wheel(tag, WHEELS, NODE_ORIGIN):
    sx, sy = WHEELS[tag]; c = Vector((sx * XW, sy * YW, ZW))
    NODE_ORIGIN['wheel_' + tag] = c; NODE_ORIGIN['caliper_' + tag] = c
    M = T(c) @ (Z2X if sx > 0 else RZ(math.pi) @ Z2X)
    b = MB('wheel_' + tag); tyre(b, M); rim(b, M)
    disc = [(0.086, -0.052), (0.158, -0.052), (0.158, -0.044), (0.147, -0.044), (0.147, -0.032), (0.158, -0.032),
            (0.158, -0.024), (0.090, -0.024), (0.086, -0.004), (0.060, 0.012), (0.05, 0.02)]
    b.lathe(disc, M, 'disc', segs=40)
    b.done(sharp=35)
    n = MB('caliper_' + tag); ang = math.radians(150 if sy > 0 else 30)
    cc = c + Vector((-sx * 0.038, math.cos(ang) * 0.128, math.sin(ang) * 0.128)); Mc = T(cc) @ RX(ang - math.pi / 2)
    n.box((0.085, 0.150, 0.068), Mc, 'caliper', bevel=0.010)
    for dy in (-0.045, 0.045): n.cyl(0.008, 0.008, 0.09, Mc @ T(0, dy, 0.0) @ RY(math.pi / 2), 'metal_dark', segs=8)
    n.box((0.045, 0.085, 0.27), T(c + Vector((-sx * 0.095, 0, 0.01))), 'metal_dark', bevel=0.012)
    n.cyl(0.052, 0.052, 0.07, T(c + Vector((-sx * 0.060, 0, 0))) @ Z2X, 'metal_dark', segs=20)
    n.done(sharp=35)
