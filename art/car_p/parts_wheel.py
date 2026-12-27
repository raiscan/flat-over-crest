"""Wheels of the Teatime: seventeen inches, nine flat blades that turn like a fan, silver; red calipers behind them; gravel tyres. And the badge of Hollbach, a goat."""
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
NS = 9
TURN = {'FL': 0.3, 'FR': 1.0, 'RL': 0.0, 'RR': 0.7}
rad = math.radians


def goat(b, M, size, mat='metal_bright', uv=None):
    """the maker's badge in relief: a billy goat in profile, looking along local +X. Local Z faces the viewer."""
    k = size
    for pts, w0, w1 in layout.GOAT_HORNS:
        n = len(pts); L, R_, U = [], [], []
        for i, (x, y) in enumerate(pts):
            a = pts[max(i - 1, 0)]; c = pts[min(i + 1, n - 1)]; tx, ty = c[0] - a[0], c[1] - a[1]; l = math.hypot(tx, ty) or 1; w = (w0 + (w1 - w0) * (i / (n - 1)) ** 1.3) / 2
            L.append(M @ Vector(((x - ty / l * w) * k, (y + tx / l * w) * k, 0.0010))); R_.append(M @ Vector(((x + ty / l * w) * k, (y - tx / l * w) * k, 0.0010))); U.append(M @ Vector((x * k, y * k, 0.0010 + 0.055 * k * (0.3 + 0.7 * w / (w0 / 2)))))
        up = (M.to_3x3() @ Vector((0, 0, 1))).normalized()
        b.grid([L, U, R_], mat).orient_last(lambda c: up)
        if uv: b.pal(uv)
    P = [M @ Vector((x * k, y * k, 0.0010)) for x, y in layout.GOAT_HEAD]; c = M @ Vector((0.20 * k, -0.14 * k, 0.06 * k)); up = (M.to_3x3() @ Vector((0, 0, 1))).normalized()
    def fn():
        vs = [b.bm.verts.new(p) for p in P]; m = b.bm.verts.new(c)
        for i in range(len(vs)): b.bm.faces.new([vs[i], vs[(i + 1) % len(vs)], m])
    b._run(fn, mat); b.orient_last(lambda q: up)
    if uv: b.pal(uv)


def align_goat(n):
    """local x to the car's left as seen from ahead (picture right), y up, z out of the panel"""
    z = Vector(n).normalized(); x = Vector((-1, 0, 0)); x = (x - z * x.dot(z)).normalized(); y = z.cross(x); return Matrix((x, y, z)).transposed().to_4x4()


def align_tail(n):
    z = Vector(n).normalized(); x = Vector((1, 0, 0)); x = (x - z * x.dot(z)).normalized(); y = z.cross(x); return Matrix((x, y, z)).transposed().to_4x4()


IN = getattr(D, 'TYRE_IN', 0.2210)                                          # where rim and tyre meet; smaller wheels say so in their design
WALL = round((RT - 0.0146 - IN) / 0.095, 3)                                  # the wall in the measures of a tyre of 0.2 to 0.295 m


def tyre(b, M, RT=RT, IN=IN):
    """gravel tyre: plain skin and blocks. M: local z outwards along the axle"""
    WALL = round((RT - 0.0146 - IN) / 0.095, 3); R0 = RT - 0.0085; H = D.TW / 2; q = lambda r: IN + (r - 0.200) * WALL; w = lambda z: z * H / 0.0975                  # the wall in the measures of a narrower tyre
    tyre = [(0.200, -0.072), (0.206, -0.084), (0.222, -0.0935), (0.246, -0.0975), (0.268, -0.0960), (0.2860, -0.0890), (0.2950, -0.0810)]
    tyre = [(q(r), w(z)) for r, z in tyre] + [(R0 - 0.0012, w(-0.0700)), (R0, w(-0.036)), (R0, 0.0), (R0, w(0.036)), (R0 - 0.0012, w(0.0700))] + [(q(r), w(-z)) for r, z in tyre[::-1]]
    b.lathe(tyre, M, 'tyre', segs=56, uvrect=(0, 0, 1, 1))
    nb = getattr(D, 'BLOCKS', 42); fat = min(1.0, D.TW / 0.195)                                                                   # tread blocks: outer rows square and heavy, the middle ones set at an angle
    for ri, z in enumerate((-0.0700, -0.0355, 0.0, 0.0355, 0.0700)):
        edge = ri in (0, 4)
        for k in range(nb):
            a = 2 * math.pi * (k + (0.5 if ri % 2 else 0.0)) / nb; low = 0.0010 if edge else 0.0
            b.box((0.0110, 0.0300 if edge else 0.0315, (0.0270 if edge else 0.0290) * fat), M @ RZ(a) @ T(RT - 0.0057 - low, 0, w(z)) @ RX((0.0 if edge else 0.30 if ri == 2 else 0.18) * (1 if ri != 3 else -1)), 'tyre')
            b.pal((0.5, 0.5)); b.bm.faces.ensure_lookup_table(); flat = sorted(b.last, key=lambda f: ((f.calc_center_median() - M.translation) * 1.0 - M.to_3x3() @ Vector((0, 0, 1)) * (f.calc_center_median() - M.translation).dot(M.to_3x3() @ Vector((0, 0, 1)))).length)[:1]; bmesh.ops.delete(b.bm, geom=flat, context='FACES_ONLY'); b.last = []      # nobody sees the foot of a block


def disc(b, M, rd):
    """drilled disc"""
    b.lathe([(0.072, -0.034), (rd, -0.034), (rd, -0.022), (0.076, -0.022), (0.072, -0.004), (0.045, 0.004), (0.040, 0.006)], M, 'disc', segs=34)
    for ring, n in ((rd - 0.016, 15), (rd - 0.034, 15)):
        for k in range(n): a = 2 * math.pi * (k + (0.5 if ring < rd - 0.02 else 0)) / n; b.lathe([(0.0036, 0.0), (0.0002, 0.0001)], M @ RZ(a) @ T(ring, 0, -0.0216), 'underbody', segs=6)


def caliper(tag, sx, sy, c, rd):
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


def wheel(tag):
    sx, sy = WHEELS[tag]
    c = Vector((sx * XW, sy * YW, ZW))
    NODE_ORIGIN['wheel_' + tag] = c
    NODE_ORIGIN['caliper_' + tag] = c
    M = T(c) @ (Z2X if sx > 0 else RZ(math.pi) @ Z2X) @ RZ(TURN[tag])
    b = MB('wheel_' + tag)
    tyre(b, M); H = D.TW / 2; w = lambda z: z * H / 0.0975; rd = 0.156 if sy > 0 else 0.142
    # rim: outer lip, barrel (dark inside, so that the blades stand out)
    rim = [(0.2030, 0.0780), (0.2120, 0.0835), (0.2135, 0.0880), (0.2115, 0.0912), (0.2070, 0.0915), (0.2035, 0.0885), (0.2010, 0.0800), (0.1965, 0.0720), (0.1940, 0.0600)]
    b.lathe([(r + 0.0210, w(z)) for r, z in rim], M, 'rim', segs=48)
    b.lathe([(0.2150, w(0.0600)), (0.2100, 0.0480), (0.2010, 0.020), (0.1990, -0.034), (0.2090, -0.073), (0.2250, -0.090), (0.2330, -0.0950)], M, 'metal_dark', segs=36)
    # nine flat blades, set at an angle and swept back like those of a fan
    ax = (M.to_3x3() @ Vector((0, 0, 1))).normalized(); rs = [0.050, 0.062, 0.080, 0.102, 0.126, 0.150, 0.174, 0.196, 0.2125, 0.2185]
    hw = lambda r: 0.0150 + 0.0225 * fl(sstep(0.045, 0.175, r)) + 0.0040 * fl(sstep(0.190, 0.2185, r)); lean = lambda r: rad(34) - rad(16) * fl(sstep(0.05, 0.20, r)); sweep = lambda r: 0.42 * ((r - 0.050) / 0.1685) ** 1.35
    for k in range(NS):
        rows = []
        for r in rs:
            a = 2 * math.pi * k / NS + sx * sweep(r); z = 0.0440 + 0.0205 * fl(sstep(0.050, 0.2100, r)); h, e, t = hw(r), 0.0035, 0.0075; ca, sa = math.cos(lean(r)), math.sin(lean(r))
            sec = [(-h, -t), (-h, -0.0022), (-h + e, 0.0), (h - e, 0.0), (h, -0.0022), (h, -t)]; row = []
            for y, zz in sec: y2 = y * ca - zz * sa; z2 = y * sa * 0.62 + zz * ca; aa = a + sx * y2 / max(r, 0.060); row.append(M @ Vector((r * math.cos(aa), r * math.sin(aa), z + z2)))
            rows.append(row)
        def fn(rows=rows):
            vs = [[b.bm.verts.new(p) for p in r_] for r_ in rows]
            for i in range(len(rs) - 1):
                for j in range(6): j2 = (j + 1) % 6; b.bm.faces.new([vs[i][j], vs[i][j2], vs[i + 1][j2], vs[i + 1][j]])
            b.bm.faces.new(vs[0][::-1]); b.bm.faces.new(vs[-1])
        b._run(fn, 'rim'); bmesh.ops.recalc_face_normals(b.bm, faces=b.last)
        for f in b.last: f[b.fixed] = 1
    # hub: a dish with five nuts, and the cap with the goat
    b.lathe([(0.0660, 0.0060), (0.0665, 0.0420), (0.0640, 0.0490), (0.0600, 0.0510), (0.0400, 0.0510), (0.0372, 0.0530), (0.0360, 0.0590), (0.0335, 0.0615), (0.0005, 0.0622)], M, 'rim', segs=36)
    for k in range(5):
        q_ = M @ RZ(2 * math.pi * k / 5 + 0.35) @ T(0.0500, 0, 0.0510)
        b.lathe([(0.0105, 0.0004), (0.0098, 0.0008)], q_, 'underbody', segs=12); b.cyl(0.0082, 0.0076, 0.012, q_ @ T(0, 0, 0.0050), 'metal_dark', segs=6)
    up = RZ(-TURN[tag])
    b.lathe([(0.0300, 0.0620), (0.0296, 0.0630), (0.0005, 0.0636)], M, 'trim', segs=32); goat(b, M @ up @ T(0.0015, 0.0010, 0.0634), 0.0240, 'rim')
    b.cyl(0.0032, 0.0032, 0.024, M @ RZ(0.63) @ T(0.2110, 0, 0.076) @ RY(-0.7), 'metal_dark', segs=6)
    disc(b, M, rd); b.done(sharp=35); caliper(tag, sx, sy, c, rd)
