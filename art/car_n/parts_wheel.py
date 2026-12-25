"""Wheels of the Citizen: sixteen inches, five plain spokes, white; red calipers behind them; gravel tyres. And the badge of Honcho in two strokes."""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix
import design as D
import layout
from builder import *
from common import sstep

fl = float
XW, YW, ZW, RT = D.XW, D.YW, D.ZW, D.RT
WHEELS = {'FL': (-1, 1), 'FR': (1, 1), 'RL': (-1, -1), 'RR': (1, -1)}
NODE_ORIGIN = {}
NS = 5


def honcho_strokes(R):
    """a bowler hat over a thin moustache, one stroke each: (half width of the line, points)"""
    def soft(P, n):
        p = np.array(P, float); p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); out = []
        for i in range(1, len(p) - 2):
            a, b, c, d = p[i - 1:i + 3]
            for t in np.linspace(0, 1, n + 1)[:-1]: out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
        return [(fl(q[0]), fl(q[1])) for q in out] + [(fl(p[-2][0]), fl(p[-2][1]))]
    return [(w * R, soft([(x * R, y * R) for x, y in P], 3)) for w, P in HONCHO]


# the badge, in units of its half width: used by the modeller and by the painter (textures.py has the same numbers through layout.HONCHO)
HONCHO = layout.HONCHO


def badge(b, M, R, lift=0.0, depth=0.004):
    """local Z faces the viewer, local Y is up: a red plate with soft corners, hat and moustache in white. The red follows the second colour"""
    w, h, r = R * 2.36, R * 2.10, R * 0.62; o = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(7): a = math.radians(a0 + 15 * k); o.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    cy = R * 0.10; z = lambda f: lift + depth * (0.55 + 0.45 * (1 - f ** 4)); nz = (M.to_3x3() @ Vector((0, 0, 1))).normalized(); c0 = M @ Vector((0, 0, 0))
    ring = lambda f, zz: [M @ Vector((x * f, y * f, zz)) for x, y in o + o[:1]]
    b.grid([ring(1.0, lift - depth), ring(1.0, lift + depth * 0.40), ring(0.975, z(1.0))], 'metal_bright').orient_last(lambda c: (c - c0) + nz * 0.004); b.pal((0.0625, 0.125))
    b.grid([ring(f, z(f)) for f in (0.975, 0.80, 0.55, 0.28, 0.002)], 'caliper').orient_last(lambda c: nz)          # always red: a white hat on a white badge would be no badge
    for q, pts in honcho_strokes(R): b.tube([M @ Vector((x, y - cy, z(max(abs(x) / (w / 2), abs(y - cy) / (h / 2))) + q * 0.25)) for x, y in pts], 1.0, 'rim', segs=4, squash=(q * 0.55, q))
    return b


def wheel(tag):
    sx, sy = WHEELS[tag]
    c = Vector((sx * XW, sy * YW, ZW))
    NODE_ORIGIN['wheel_' + tag] = c
    NODE_ORIGIN['caliper_' + tag] = c
    M = T(c) @ (Z2X if sx > 0 else RZ(math.pi) @ Z2X) @ RZ({'FL': 0.3, 'FR': 1.0, 'RL': 0.0, 'RR': 0.7}[tag])
    b = MB('wheel_' + tag)
    R0 = RT - 0.0085; H = D.TW / 2
    tyre = [(0.200, -0.072), (0.206, -0.084), (0.222, -0.0935), (0.246, -H), (0.268, -0.0960), (0.2860, -0.0890),
            (0.2975, -0.0810), (R0 - 0.0012, -0.0700), (R0, -0.036), (R0, 0.0), (R0, 0.036), (R0 - 0.0012, 0.0700), (0.2975, 0.0810),
            (0.2860, 0.0890), (0.268, 0.0960), (0.246, H), (0.222, 0.0935), (0.206, 0.084), (0.200, 0.072)]
    b.lathe(tyre, M, 'tyre', segs=56, uvrect=(0, 0, 1, 1))
    nb = 44                                                                   # tread blocks: outer rows square and heavy, the middle ones set at an angle
    for ri, z in enumerate((-0.0700, -0.0355, 0.0, 0.0355, 0.0700)):
        edge = ri in (0, 4)
        for k in range(nb):
            a = 2 * math.pi * (k + (0.5 if ri % 2 else 0.0)) / nb; low = 0.0010 if edge else 0.0
            b.box((0.0110, 0.0300 if edge else 0.0315, 0.0240 if edge else 0.0260), M @ RZ(a) @ T(RT - 0.0057 - low, 0, z) @ RX((0.0 if edge else 0.30 if ri == 2 else 0.18) * (1 if ri != 3 else -1)), 'tyre')
            b.pal((0.5, 0.5)); b.bm.faces.ensure_lookup_table(); flat = sorted(b.last, key=lambda f: ((f.calc_center_median() - M.translation) * 1.0 - M.to_3x3() @ Vector((0, 0, 1)) * (f.calc_center_median() - M.translation).dot(M.to_3x3() @ Vector((0, 0, 1)))).length)[:1]; bmesh.ops.delete(b.bm, geom=flat, context='FACES_ONLY'); b.last = []      # nobody sees the foot of a block
    # rim: outer lip, barrel
    rim = [(0.2030, 0.0780), (0.2120, 0.0835), (0.2135, 0.0880), (0.2115, 0.0912), (0.2070, 0.0915), (0.2035, 0.0885), (0.2010, 0.0800), (0.1965, 0.0720), (0.1940, 0.0600)]
    b.lathe(rim, M, 'rim', segs=52)
    b.lathe([(0.1940, 0.0600), (0.1880, 0.0450), (0.1800, 0.020), (0.1780, -0.030), (0.1880, -0.065), (0.2040, -0.080), (0.2120, -0.084)], M, 'rim', segs=44)
    # five spokes: they start broad at the hub, get slim, and open into the rim; a shallow channel runs down each one
    zf = lambda r: 0.0480 + 0.0230 * fl(sstep(0.050, 0.205, r)) - 0.0050 * math.sin(math.pi * min(1, max(0, (r - 0.055) / 0.14)))
    hw = lambda r: 0.0262 - 0.0052 * fl(sstep(0.060, 0.115, r)) + 0.0165 * max(0.0, (r - 0.150) / 0.046) ** 2.2 + 0.0120 * max(0.0, (0.074 - r) / 0.020) ** 1.6
    rs = [0.056, 0.064, 0.074, 0.088, 0.105, 0.124, 0.143, 0.160, 0.174, 0.184, 0.191, 0.1965]
    ax = (M.to_3x3() @ Vector((0, 0, 1))).normalized()
    for k in range(NS):
        Mk = M @ RZ(2 * math.pi * k / NS); rows = []
        for r in rs:
            w = hw(r); z = zf(r); g = 0.0042 * fl(sstep(0.070, 0.095, r)) * fl(sstep(0.192, 0.172, r)); e = 0.0055
            sec = [(-w - 0.0030, z - 0.034), (-w - 0.0006, z - 0.0085), (-w + 0.0012, z - 0.0028), (-w + e, z), (-w * 0.42, z), (-w * 0.30, z - g), (0.0, z - g * 1.12), (w * 0.30, z - g), (w * 0.42, z), (w - e, z), (w - 0.0012, z - 0.0028), (w + 0.0006, z - 0.0085), (w + 0.0030, z - 0.034)]
            rows.append([Mk @ Vector((math.sqrt(max(r * r - y * y, 1e-9)), y, zz)) for y, zz in sec])
        cen = lambda c, Mk=Mk: ax + (c - Mk @ Vector(((Mk.inverted() @ c).x, 0, 0.0))) * 12
        b.grid(rows, 'rim'); b.orient_last(cen)
        b.grid([[p[0], p[-1]] for p in rows], 'rim').orient_last(lambda c: -ax)
    # hub: a dish with four nuts, and the cap with hat and moustache
    b.lathe([(0.0660, 0.0140), (0.0665, 0.0420), (0.0640, 0.0478), (0.0605, 0.0492), (0.0400, 0.0492), (0.0372, 0.0510), (0.0360, 0.0560), (0.0335, 0.0585), (0.0005, 0.0592)], M, 'rim', segs=30)
    for k in range(4):
        q = M @ RZ(2 * math.pi * k / 4 + 0.35) @ T(0.0500, 0, 0.0492)
        b.lathe([(0.0105, 0.0004), (0.0098, 0.0008)], q, 'underbody', segs=12); b.cyl(0.0082, 0.0076, 0.012, q @ T(0, 0, 0.0050), 'metal_dark', segs=6)
    up = RZ(-{'FL': 0.3, 'FR': 1.0, 'RL': 0.0, 'RR': 0.7}[tag])
    b.lathe([(0.0300, 0.0590), (0.0296, 0.0600), (0.0005, 0.0606)], M, 'caliper', segs=32)
    for q, pts in honcho_strokes(0.0195): b.tube([M @ up @ Vector((x, y - 0.0015, 0.0608)) for x, y in pts], 1.0, 'rim', segs=4, squash=(q * 0.6, q))
    b.cyl(0.0032, 0.0032, 0.024, M @ RZ(0.63) @ T(0.1900, 0, 0.066) @ RY(-0.7), 'metal_dark', segs=6)
    # drilled disc
    rd = 0.140 if sy > 0 else 0.126
    b.lathe([(0.072, -0.034), (rd, -0.034), (rd, -0.022), (0.076, -0.022), (0.072, -0.004), (0.045, 0.004), (0.040, 0.006)], M, 'disc', segs=34)
    for ring, n in ((rd - 0.016, 15), (rd - 0.034, 15)):
        for k in range(n): a = 2 * math.pi * (k + (0.5 if ring < rd - 0.02 else 0)) / n; b.lathe([(0.0036, 0.0), (0.0002, 0.0001)], M @ RZ(a) @ T(ring, 0, -0.0216), 'underbody', segs=6)
    b.done(sharp=35)
    cnode = MB('caliper_' + tag)
    ang = math.radians(152 if sy > 0 else 28); ac = rd - 0.022
    Mc = T(c + Vector((-sx * 0.028, math.cos(ang) * ac, math.sin(ang) * ac))) @ RX(ang - math.pi / 2)
    n = 7; rows = []
    for i in range(n):                                                        # red caliper that follows the disc
        a = math.radians(-26 + 52 * i / (n - 1)); e = 1.0 if 0 < i < n - 1 else 0.86; ro, ri = rd + 0.016 * e, rd - 0.052 * e
        P = lambda r, x: c + Vector((sx * x, r * math.cos(ang + a), r * math.sin(ang + a)))
        x0, x1 = -0.028 - 0.036 * e, -0.028 + 0.034 * e; rows.append([P(ri, x0), P(ri, x1), P(ro - 0.012, x1), P(ro, x1 - 0.012), P(ro, x0 + 0.012), P(ro - 0.012, x0)])
    def fn():
        vs = [[cnode.bm.verts.new(p) for p in r] for r in rows]
        for i in range(n - 1):
            for j in range(6): k = (j + 1) % 6; cnode.bm.faces.new([vs[i][j], vs[i][k], vs[i + 1][k], vs[i + 1][j]])
        cnode.bm.faces.new(vs[0][::-1]); cnode.bm.faces.new(vs[-1])
    cnode._run(fn, 'caliper'); bmesh.ops.recalc_face_normals(cnode.bm, faces=cnode.last)
    for f in cnode.last: f[cnode.fixed] = 1
    cnode.box((0.040, 0.070, 0.21), T(c + Vector((-sx * 0.085, 0, 0.01))), 'metal_dark', bevel=0.010)
    cnode.cyl(0.044, 0.044, 0.06, T(c + Vector((-sx * 0.055, 0, 0))) @ Z2X, 'metal_dark', segs=16)
    cnode.done(sharp=35)
