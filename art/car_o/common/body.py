"""Body: master surfaces -> labelled panels -> finished parts with shut lines (method of art/car_k). Parts are (mesh, node)."""
import bpy, bmesh, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import van
import numpy as np
from mathutils import Vector, Matrix
import design as D
from common import *

DR = van.DR
PARTS = {}      # node name -> list of mesh datablocks (each with materials + 'cn' vertex attribute)
fl = float


def add_part(node, me):
    PARTS.setdefault(node, []).append(me)


def make_masters():
    v, q = build_shell(D.low_wall, D.T_low, D.low_wall(np.ones(len(D.C0))), D.N0, D.low_fillet_r(), D.LI1, D.LI2, Nfil=5, Nband=3,
                       d_in=D.WF * 0.085 + D.WR * 0.028 + D.WS * (0.078 * (1 - D.CAB) + 0.030 * D.CAB), wdist=D.low_rows)
    low = mesh_from('M_low', v, q, mirror=True)
    ensure_outward(low)
    sculpt(low)
    v, q = build_shell(D.gh_wall, D.T_roof, D.GR3, D.GRN, D.GH_R, D.GI1, D.GI2, Nfil=7 if DR else 5, Nband=2, d_in=np.maximum(0.045, D.GH_R * 1.25), wdist=D.gh_rows)
    gh = mesh_from('M_gh', v, q, mirror=True)
    ensure_outward(gh)
    press(gh)
    return low, gh


def _settle(ob, bm):
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges[:], dist=2e-5)
    bm.to_mesh(ob.data); bm.free()
    for p in ob.data.polygons:
        p.use_smooth = True
    ob.data.update()


def sculpt(ob):
    """Swage of the bonnet, rolled edges of the arches, the old dents: cut the mesh along every fold first, then move it."""
    bm = bmesh.new(); bm.from_mesh(ob.data)
    top = lambda c: 1.25 < c.y < 2.06 and abs(c.x) < 0.60 and c.z > 0.99
    for lev in (0.0155, 0.0075, 0.0, -0.0075, -0.0155):
        cut_iso(bm, lambda c, lev=lev: abs(c.x) - fl(D.SW_X(c.y)) - lev, [fa for fa in bm.faces if top(fa.calc_center_median())])
    for v in bm.verts:
        c = v.co
        if top(c) and abs(c.z - fl(D.T_low(c.x, c.y))) < 0.014 and v.normal.z > 0.6:
            c.z = fl(D.T_low(c.x, c.y))
    for yw in (D.YW, -D.YW):
        zone = lambda c: abs(c.x) > 0.70 and abs(c.y - yw) < 0.52 and c.z < 0.86
        for r in (0.004, 0.015, 0.026, 0.037, 0.047):
            cut_iso(bm, lambda c, r=r: math.hypot(c.y - yw, c.z - D.ZA) - D.RA - r, [fa for fa in bm.faces if zone(fa.calc_center_median())])
    for sx, yc, zc, a, b, _ in D.DENTS:                            # finer mesh where a dent is
        near = lambda c: c.x * sx > 0.6 and abs(c.y - yc) < a * 1.1 and abs(c.z - zc) < b * 1.1
        for k in (-0.8, -0.55, -0.3, 0.0, 0.3, 0.55, 0.8):
            cut_iso(bm, lambda c, k=k: c.y - yc - k * a, [fa for fa in bm.faces if near(fa.calc_center_median())])
            cut_iso(bm, lambda c, k=k: c.z - zc - k * b, [fa for fa in bm.faces if near(fa.calc_center_median())])
    for v in bm.verts:
        c = v.co
        if abs(c.x) > 0.70 and c.z < 0.86:
            sg = 1.0 if c.x > 0 else -1.0
            c.x += sg * (D.flare(c.y, c.z) - D.dent(c.x, c.y, c.z))
    _settle(ob, bm)


def press(ob):
    """the long pressed field in the side of the plain box"""
    if not D.FIELD: return
    y0, y1, z0, z1, r, dep = D.FIELD
    f = rpoly_final([(y0, z0), (y0, z1), (y1, z1), (y1, z0)], r)
    bm = bmesh.new(); bm.from_mesh(ob.data)
    zone = lambda c: abs(c.x) > 0.80 and y0 - 0.06 < c.y < y1 + 0.06 and z0 - 0.06 < c.z < z1 + 0.06
    for y, sy in ((y0, 1), (y1, -1)):
        for z, sz in ((z0, 1), (z1, -1)):
            F = lambda: [fa for fa in bm.faces for c in (fa.calc_center_median(),) if zone(c) and abs(c.y - y) < 0.08 and abs(c.z - z) < 0.08]
            for k in range(5):
                cut_iso(bm, lambda c, v=y + sy * k * 0.015: c.y - v, F()); cut_iso(bm, lambda c, v=z + sz * k * 0.015: c.z - v, F())
    for lev in (0.010, 0.005, 0.0, -0.005, -0.010):
        cut_iso(bm, lambda c, lev=lev: f(c.y, c.z) - lev, [fa for fa in bm.faces if zone(fa.calc_center_median())])
    for v in bm.verts:
        c = v.co
        if zone(c):
            c.x -= (1.0 if c.x > 0 else -1.0) * dep * fl(sstep(0.009, -0.009, f(c.y, c.z)))
    _settle(ob, bm)


def arch_f(co):
    yw = D.YW if co.y > 0 else -D.YW
    return math.hypot(co.y - yw, co.z - D.ZA) - D.RA


def facing_(fa):
    """a face's normal; the thin leftovers of a cut have none worth the name, so they take that of their corners"""
    if fa.calc_area() > 0.02 * max(e.calc_length() for e in fa.edges) ** 2: return fa.normal
    big = [k for v in fa.verts for k in v.link_faces if k.calc_area() > 0.02 * max(e.calc_length() for e in k.edges) ** 2]
    n = sum((k.normal * k.calc_area() for k in big), Vector()); return n.normalized() if n.length > 1e-12 else fa.normal


def cut_label(bm, lab, f, pred, label, over=None):
    bm.normal_update()
    cut_iso(bm, f, [fa for fa in bm.faces if pred(fa.calc_center_median(), facing_(fa))])
    bm.normal_update()
    n = 0
    for fa in bm.faces:
        c = fa.calc_center_median()
        if pred(c, facing_(fa)) and f(c) < 0 and (over is None or fa[lab] in over):
            fa[lab] = label if not callable(label) else label(c)
            n += 1
    return n


# ---------------- labels ----------------
LN = ['body', 'bonnet', 'door_FL', 'door_FR', 'cowl', 'lampglass', 'hole', 'glass', 'pane_L', 'pane_R', 'seal_body', 'seal_FL', 'seal_FR', 'up_FL', 'up_FR',
      'back_L', 'back_R', 'upb_L', 'upb_R', 'sealb_L', 'sealb_R']
L = {n: i for i, n in enumerate(LN)}


def table_of(fn, a, b, n=240):
    """fast stand-in for a slow curve"""
    ys = [fl(fn(a + (b - a) * i / n)) for i in range(n + 1)]

    def g(x):
        t = min(max((x - a) / (b - a) * n, 0.0), n - 1e-6); i = int(t); f = t - i
        return ys[i] * (1 - f) + ys[i + 1] * f
    return g


xb = table_of(lambda y: fl(D.side_x(y)) - 0.082, 1.0, 2.2)
ZNOSE = 0.974


def scr_front(x):
    """foot of the windscreen in plan"""
    return 1.425 - 0.105 * (abs(x) / 0.85) ** 2.2


def f_bonnet(co):
    x = abs(co.x)
    rear = (scr_front(x) + 0.067) - co.y
    front = (ZNOSE - co.z) if co.y > 1.88 else -1.0
    return rmax(x - xb(co.y), max(rear, front), 0.022)


def f_cowl(co):
    x = abs(co.x)
    return max(x - xb(co.y), abs(co.y - (scr_front(x) + 0.020)) - 0.040)


# --- side: the front door follows the wheel arch ---
FRAME = 0.030
ZG0, ZG1 = 1.222, 1.800                                    # lower and upper edge of the door glass
_ya0, _ya1 = D.screen_edge(D.GA1, 1.20)[1] - 0.050, D.screen_edge(D.GA1, 1.80)[1] - 0.046


def aline(z):
    """front edge of the door glass, parallel to the windscreen pillar"""
    return _ya0 + (_ya1 - _ya0) * (z - 1.20) / 0.60


YD1 = 0.018                                                # shut line behind the door
YD0 = aline(D.ZBELT) + FRAME * math.hypot(1, (_ya1 - _ya0) / 0.60)      # and in front, below the belt line
YDL = 0.862                                                # front edge down by the sill, behind the wheel
RDA = 0.548
_arc = lambda y: D.ZA + math.sqrt(RDA ** 2 - (D.YW - y) ** 2)
FD = [(YD1, 0.300), (YD1, 2.4), (YD0, 2.4), (YD0, _arc(YD0))] + [(y, _arc(y)) for y in (1.110, 1.045, 0.985, 0.935, 0.895)] + [(YDL, _arc(YDL)), (YDL, 0.300)]
_ffd = rpoly_final(FD, 0.016)
FG = [(aline(ZG0), ZG0), (aline(ZG1), ZG1), (YD1 + 0.040, ZG1), (YD1 + 0.040, ZG0)]
FGX = [(aline(0.4), 0.4), (aline(ZG1), ZG1), (YD1 - 0.4, ZG1), (YD1 - 0.4, 0.4)]
_ffg = rpoly_final(FG, 0.030)
_ffgx = rpoly_final(FGX, 0.030)
ZDT = ZG1 + FRAME                                          # top of the door


def f_up_front(co):
    return max(_ffgx(co.y, co.z) - FRAME, YD1 - co.y)


def f_side_glass(co):
    return _ffg(co.y, co.z)


# --- front: one black panel with two round lamps, indicators round the corners ---
GRL = [(-0.782, 0.688), (-0.782, 0.940), (0.782, 0.940), (0.782, 0.688)]; R_GRL = 0.040
_fgr = rpoly_final(GRL, R_GRL)
IND = [(0.808, 0.715), (0.808, 0.908), (1.10, 0.908), (1.10, 0.715)]; R_IND = 0.014; Y_IND = 1.945
_find = rpoly_final(IND, R_IND)
# --- back: two doors that meet in the middle, small panes, slim lamps at the corners ---
XBD, ZBD0, ZBD1 = 0.770, 0.642, 1.905
BD = [(-0.4, ZBD0), (-0.4, ZBD1), (XBD, ZBD1), (XBD, ZBD0)]
_fbd = rpoly_final(BD, 0.030)
BW = [(0.135, 1.305), (0.135, 1.715), (0.640, 1.715), (0.640, 1.305)]; R_BW = 0.050
_fbw = rpoly_final(BW, R_BW)
TL = [(0.794, 0.715), (0.794, 1.050), (0.874, 1.050), (0.874, 0.715)]; R_TL = 0.014
_ftl = rpoly_final(TL, R_TL)
# --- the serving window in the left flank of the ice-cream van ---
SV = (-1.575, -0.215, 1.232, 1.822); R_SV = 0.055
SVP = [(SV[0], SV[2]), (SV[0], SV[3]), (SV[1], SV[3]), (SV[1], SV[2])]
_fsv = rpoly_final(SVP, R_SV)


def f_serve(co):
    return max(_fsv(co.y, co.z), co.x + 0.70)


def f_wall_lines(pts, r):
    """coordinates where the mesh wants an edge so that a small rounded opening is cut cleanly"""
    a = sorted(p[0] for p in pts); b = sorted(p[1] for p in pts)
    ln = lambda lo, hi: [lo - 0.004, lo, lo + r * 0.32, lo + r, hi - r, hi - r * 0.32, hi, hi + 0.004]
    return (a[0], a[-1], b[0], b[-1]), ln(a[0], a[-1]), ln(b[0], b[-1])


def prep(bm, pts, r, ia, ib, pred, mirror=True):
    """lay mesh lines along the edges of a small opening (coordinates ia, ib of the vertex)"""
    (a0, a1, b0, b1), la, lb = f_wall_lines(pts, r); m = 0.045
    near = lambda c: a0 - m < (abs(c[ia]) if mirror else c[ia]) < a1 + m and b0 - m < c[ib] < b1 + m
    F = lambda: [fa for fa in bm.faces if pred(fa.calc_center_median()) and near(fa.calc_center_median())]
    for v in la:
        cut_iso(bm, (lambda c, v=v: abs(c[ia]) - v) if mirror else (lambda c, v=v: c[ia] - v), F())
    for v in lb:
        cut_iso(bm, lambda c, v=v: c[ib] - v, F())


def f_grille(co):
    return _fgr(co.x, co.z)


def f_ind(co):
    return max(_find(abs(co.x), co.z), Y_IND - co.y)


def f_tail(co):
    return max(_ftl(abs(co.x), co.z), co.y - D.YT - 0.10)


_scr_x = table_of(lambda z: D.screen_edge(D.GA0, z)[0], 1.10, 1.95)
ZST = 1.846                                                # upper edge of the windscreen in the middle


def f_windscreen(co):
    x = abs(co.x)
    zb = fl(D.T_low(x, min(co.y, scr_front(x)))) + 0.026
    zt = ZST - 0.016 * (x / 0.85) ** 2
    return rmax(x - (_scr_x(co.z) - 0.012), max(zb - co.z, co.z - zt) * 1.10, 0.034)


def shift(f, d):
    return lambda co: f(co) - d


def fine(bm, ia, ib, pts, pred, step=0.0075, n=4):
    """a few mesh lines round a corner point (coordinates ia, ib; both sides of the van), so that its rounding is cut cleanly"""
    m = step * n + 0.010
    A = (lambda c: abs(c[0])) if ia == 0 else (lambda c: c[ia])
    for a, b in pts:
        F = lambda: [fa for fa in bm.faces for c in (fa.calc_center_median(),) if pred(c) and abs(A(c) - a) < m and abs(c[ib] - b) < m]
        for k in range(-n, n + 1):
            cut_iso(bm, lambda c, v=a + k * step: A(c) - v, F()); cut_iso(bm, lambda c, v=b + k * step: c[ib] - v, F())


def label_low(bm, lab):
    P = lambda fn: [fa for fa in bm.faces if fn(fa.calc_center_median())]
    cut_iso(bm, arch_f, P(lambda c: abs(c.x) > 0.50 and abs(abs(c.y) - D.YW) < 0.7 and c.z < 0.86))
    bmesh.ops.delete(bm, geom=P(lambda c: abs(c.x) > 0.50 and arch_f(c) < 0), context='FACES')
    # hidden deck under the upper shell
    foot = [(fl(p[0]), fl(p[1])) for p in D.GB] + [(-fl(p[0]), fl(p[1])) for p in D.GB[::-1]]
    memo = {}

    def under(v):
        if v not in memo: memo[v] = sd_poly(v.co.x, v.co.y, foot) < -0.016
        return memo[v]
    dele = [fa for fa in bm.faces if fa.normal.z > 0.3 and all(under(v) for v in fa.verts)]
    bmesh.ops.delete(bm, geom=dele, context='FACES')
    nose = lambda c: c.y > 1.80; tail = lambda c: c.y < D.YT + 0.12
    prep(bm, GRL, R_GRL, 0, 2, nose); prep(bm, IND, R_IND, 0, 2, nose); prep(bm, TL, R_TL, 0, 2, tail)
    fine(bm, 0, 2, GRL[2:], nose, 0.009, 4)
    fine(bm, 1, 2, [(YD1, 0.300), (YDL, 0.300)], lambda c: abs(c.x) > 0.7, 0.007, 3)
    fine(bm, 0, 2, [(XBD, ZBD0)], tail, 0.009, 4)
    x0 = 0.75
    for _ in range(20): x0 = xb(fl(D.front_y(x0)) - 0.012)
    print('bonnet corner', round(x0, 4), round(fl(D.front_y(x0)), 4)); fine(bm, 0, 2, [(x0 - 0.010, ZNOSE + 0.010)], lambda c: c.y > 1.85, 0.007, 4)
    cut_label(bm, lab, f_bonnet, lambda c, n: c.y > 1.2 and c.z > 0.93 and (n.z > 0.3 or c.y > 1.88), L['bonnet'], over={L['body']})
    cut_label(bm, lab, f_cowl, lambda c, n: 1.1 < c.y < 1.6 and n.z > 0.5, L['cowl'], over={L['body']})
    cut_label(bm, lab, lambda co: _ffd(co.y, co.z), lambda c, n: abs(c.x) > 0.62 and c.z > 0.255 and -0.10 < c.y < 1.30,
              lambda c: L['door_FR'] if c.x > 0 else L['door_FL'], over={L['body']})
    cut_iso(bm, lambda c: c.x, P(lambda c: c.y < D.YT + 0.12 and abs(c.x) < 0.1))
    cut_label(bm, lab, lambda co: _fbd(abs(co.x), co.z), lambda c, n: c.y < D.YT + 0.09 and c.z > 0.60, lambda c: L['back_R'] if c.x > 0 else L['back_L'], over={L['body']})
    cut_label(bm, lab, f_grille, lambda c, n: c.y > 1.80 and 0.64 < c.z < 0.97, L['hole'], over={L['body'], L['bonnet']})
    cut_label(bm, lab, f_ind, lambda c, n: c.y > 1.80 and 0.68 < c.z < 0.95 and abs(c.x) > 0.78, L['lampglass'], over={L['body'], L['bonnet']})
    cut_label(bm, lab, f_tail, lambda c, n: c.y < D.YT + 0.12 and 0.68 < c.z < 1.09 and abs(c.x) > 0.75, L['lampglass'], over={L['body'], L['back_L'], L['back_R']})
    bmesh.ops.delete(bm, geom=[fa for fa in bm.faces if fa[lab] == L['hole']], context='FACES')


def label_gh(bm, lab):
    flank = lambda c: abs(c.x) > 0.62; back = lambda c: c.y < D.YT + 0.12; ahead = lambda c: c.y > 0.75
    fine(bm, 1, 2, FG, flank, 0.0085, 4)
    fine(bm, 1, 2, [(FGX[1][0] + FRAME * 0.9, ZDT - 0.012)], flank, 0.0085, 4)
    fine(bm, 0, 2, BW, back, 0.012, 4); fine(bm, 0, 2, [(XBD, ZBD1)], back, 0.009, 4)
    xc = _scr_x(ZST) - 0.012
    fine(bm, 0, 2, [(xc - 0.012, ZST - 0.026), (_scr_x(1.21) - 0.028, 1.205)], ahead, 0.009, 5)
    side = lambda c, n: abs(c.x) > 0.62 and c.z < 1.90 and -0.05 < c.y < 1.30 and abs(n.x) > 0.35
    cut_label(bm, lab, f_up_front, side, lambda c: L['up_FR'] if c.x > 0 else L['up_FL'])
    cut_label(bm, lab, shift(f_side_glass, 0.0095), side, lambda c: L['seal_FR'] if c.x > 0 else L['seal_FL'])
    cut_label(bm, lab, f_side_glass, side, L['glass'])
    front = lambda c, n: c.y > 0.70 and c.z < 1.90 and n.y > 0.25
    cut_label(bm, lab, shift(f_windscreen, 0.015), front, L['seal_body'], over={L['body']})
    cut_label(bm, lab, f_windscreen, front, L['glass'], over={L['seal_body']})
    rear = lambda c, n: c.y < D.YT + 0.10 and c.z < 1.96 and n.y < -0.3
    cut_iso(bm, lambda c: c.x, [fa for fa in bm.faces for c in (fa.calc_center_median(),) if c.y < D.YT + 0.12 and abs(c.x) < 0.1 and c.z < 2.0])
    cut_label(bm, lab, lambda co: _fbd(abs(co.x), co.z), rear, lambda c: L['upb_R'] if c.x > 0 else L['upb_L'], over={L['body']})
    cut_label(bm, lab, lambda co: _fbw(abs(co.x), co.z) - 0.011, rear, lambda c: L['sealb_R'] if c.x > 0 else L['sealb_L'], over={L['upb_R'], L['upb_L']})
    cut_label(bm, lab, lambda co: _fbw(abs(co.x), co.z), rear, lambda c: L['pane_R'] if c.x > 0 else L['pane_L'], over={L['sealb_R'], L['sealb_L']})
    if DR:
        fine(bm, 1, 2, SVP, lambda c: c.x < -0.7, 0.012, 5)
        cut_label(bm, lab, f_serve, lambda c, n: c.x < -0.70 and c.z < 1.90 and -1.66 < c.y < -0.14, L['hole'], over={L['body']})
        bmesh.ops.delete(bm, geom=[fa for fa in bm.faces if fa[lab] == L['hole']], context='FACES')


def at_rubber(c, t=0.0018):
    if abs(f_cowl(c)) < t and c.y > 1.2: return True
    if c.z < D.ZBELT + 0.006: return False
    if abs(c.x) > 0.62 and c.z < 1.90 and -0.05 < c.y < 1.30 and abs(f_side_glass(c) - 0.0095) < t: return True
    if c.y < D.YT + 0.12 and abs(_fbw(abs(c.x), c.z) - 0.011) < t: return True
    return c.y > 0.70 and c.z < 1.90 and abs(f_windscreen(c) - 0.015) < t


def weld_short(bm, least=0.0030):
    """very short edges at the rim of a panel make its corners ragged: put their ends together (the sharper corner stays)"""
    for _ in range(3):
        used = set(); tm = {}
        def bend(v): q = [(e.other_vert(v).co - v.co).normalized() for e in v.link_edges if e.is_boundary]; return q[0].dot(q[1]) if len(q) == 2 else 1.0
        for e in sorted((e for e in bm.edges if e.is_boundary and e.calc_length() < least), key=lambda e: (round(e.calc_length(), 5), round(e.verts[0].co.z, 4))):
            a, b = e.verts
            if a in used or b in used: continue
            if bend(a) > bend(b): a, b = b, a
            tm[a] = b; used |= {a, b}
        if not tm: break
        bmesh.ops.weld_verts(bm, targetmap=tm)
    bmesh.ops.dissolve_degenerate(bm, dist=1e-6, edges=bm.edges[:])


def rim_inward(bm, cn):
    """for the points at the rim: which way into the panel, along the skin, long enough that a corner keeps its gap"""
    res = {}
    for e in bm.edges:
        if not e.is_boundary or e.calc_length() < 1e-7: continue
        l = e.link_loops[0]; a, b = l.vert, l.link_loop_next.vert; ed = (b.co - a.co).normalized()
        n = facing_(e.link_faces[0])
        for v in (a, b):
            d = n.cross(ed)
            if d.length > 1e-6: res.setdefault(v, []).append(d.normalized())
    out = {}
    for v, ds in res.items():
        s = sum(ds, Vector())
        if s.length < 1e-6: s = ds[0].copy()
        s.normalize(); out[v] = s / max(0.5, s.dot(ds[0]))
    return out


def unfold(bm, inw, cn, gap):
    """where the rim was pushed over the next points of the mesh, push those along too"""
    back = lambda f: f.normal.dot(sum((Vector(v[cn]) for v in f.verts), Vector())) < 0
    for k in range(6):
        bm.normal_update(); bad = [f for f in bm.faces if back(f)]; mv = {}
        if not bad: return
        for f in bad:
            rim = [v for v in f.verts if v in inw]; free = [v for v in f.verts if v not in inw]
            if rim:
                for v in free: mv[v] = sum((inw[r].normalized() for r in rim), Vector()) / len(rim) * gap * 0.6
        for v, d in mv.items(): v.co += d


def finish(bm, mb, mat, name, gap=0.0032, flange=True, depth=0.014, offset=0.0, style=None, altmat='trim', rebate=None):
    """Give a labelled panel its shut-line inset, rolled flange and master normals. Returns a mesh."""
    cn = bm.verts.layers.float_vector.get('cn') or bm.verts.layers.float_vector.new('cn')
    # paint anchors: hidden returns take the livery colour of the visible edge they hang from
    anc = bm.verts.layers.float_vector.get('anc') or bm.verts.layers.float_vector.new('anc')
    ancn = bm.verts.layers.float_vector.get('ancn') or bm.verts.layers.float_vector.new('ancn')
    bm.normal_update()
    orig = bm.verts[:]
    for v in orig:
        n = master_normal(mb, v.co)
        v[cn] = n if n is not None else v.normal
    if gap > 0 or flange:
        inw = rim_inward(bm, cn); dark = mat == 'paint'               # a cheap van has wide gaps, and it is dark in them
        belt = {v for v, d in inw.items() if abs(v.co.z - D.ZBELT) < 0.004 and abs(d.normalized().z) > 0.9}
        rubber = {v for v in inw if at_rubber(v.co)}; belt |= rubber      # no gap where a window's rubber lies against the panel
        bloops = []
        for e in bm.edges:
            if e.is_boundary:
                l = e.link_loops[0]
                bloops.append((l.vert, l.link_loop_next.vert))
        if gap > 0:
            for v, d in inw.items():
                v.co += d * (0.0 if v in rubber else min(gap, 0.0021) if v in belt else gap)
            unfold(bm, inw, cn, gap)
        if flange:
            n1 = {}; n2 = {}; n3 = {}; alt = {}
            for v, d in inw.items():
                n = Vector(v[cn]); dn = d.normalized()
                st = style(v.co) if style else None
                p1 = v.co - n * 0.0022 - dn * 0.0015                          # a tight folded edge
                v1 = bm.verts.new(p1); v1[cn] = (n * 0.5 - dn * 0.85).normalized()
                if st:
                    dep, dv = st
                    p2 = p1 + dv * dep
                    nn = (-dn) - dv * (-dn).dot(dv)
                    alt[v] = True
                else:
                    p2 = p1 - n * depth
                    nn = -dn; alt[v] = dark and v not in belt
                v2 = bm.verts.new(p2); v2[cn] = nn.normalized() if nn.length > 1e-6 else -dn
                ap = v.co + dn * 0.005
                v1[anc] = ap; v1[ancn] = n; v2[anc] = ap; v2[ancn] = n
                n1[v] = v1; n2[v] = v2
                if rebate and not st and alt[v] and rebate(v.co):       # a step behind the gap, so that nobody looks through it into the van
                    v3 = bm.verts.new(p2 - n * 0.003 - d * (2 * gap + 0.005)); v3[cn] = n; v3[anc] = ap; v3[ancn] = n; n3[v] = v3
            for a, b in bloops:
                if a not in n1 or b not in n1:
                    continue
                f1 = bm.faces.new([b, a, n1[a], n1[b]])
                f2 = bm.faces.new([n1[b], n1[a], n2[a], n2[b]])
                f1.smooth = f2.smooth = True
                if a in n3 and b in n3:
                    f3 = bm.faces.new([n2[b], n2[a], n3[a], n3[b]]); f3.smooth = True; f3.material_index = 1
                if alt.get(a) and alt.get(b):
                    f2.material_index = 1
    if offset:
        for v in bm.verts:
            n = Vector(v[ancn]); v.co += (n if n.length > 0.5 else Vector(v[cn])) * offset
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    me.materials.append(get_mat(mat)); me.materials.append(get_mat(altmat))
    return me


THIN = dict(body=0.36 if DR else 0.46, door_FL=0.62, door_FR=0.62, back_L=0.60, back_R=0.60, up_FL=0.80, up_FR=0.80, upb_L=0.62, upb_R=0.62, bonnet=0.60, glass=0.75)      # share of the faces that is left


def thin(bm, ratio):
    """fewer faces where the skin is nearly flat. Edges of the panel stay as they are, and so do the lines where the paint changes from one view of the atlas to the next"""
    bm.normal_update(); me = bpy.data.meshes.new('thin'); bm.to_mesh(me); keep = []
    for v in bm.verts:
        x, y, z = (abs(k) for k in v.normal); turn = abs(max(x, y) - z) < 0.10 or (abs(x - y) < 0.10 and z < 0.75); rim = v.is_boundary or any(e.other_vert(v).is_boundary for e in v.link_edges); keep.append(rim or turn)
    ob = bpy.data.objects.new('thin', me); bpy.context.scene.collection.objects.link(ob); g = ob.vertex_groups.new(name='free'); g.add([i for i, k in enumerate(keep) if not k], 1.0, 'REPLACE')
    md = ob.modifiers.new('d', 'DECIMATE'); md.ratio = ratio; md.vertex_group = 'free'; md.vertex_group_factor = 1000.0; md.use_collapse_triangulate = False; dg = bpy.context.evaluated_depsgraph_get(); m2 = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); out = bmesh.new(); out.from_mesh(m2)
    for l in list(out.verts.layers.deform.values()): out.verts.layers.deform.remove(l)
    bpy.data.objects.remove(ob); bpy.data.meshes.remove(me); bpy.data.meshes.remove(m2); return out


def split_and_finish(ob, lab_fn, mb, table, style=None):
    """table: label name -> (node, material, kwargs)"""
    bm = bmesh.new(); bm.from_mesh(ob.data)
    lab = bm.faces.layers.int.new('lab')
    lab_fn(bm, lab)
    labels = set(fa[lab] for fa in bm.faces)
    for li in sorted(labels):
        nm = LN[li]
        if nm not in table:
            print('unhandled label', nm); continue
        node, mat, kw = table[nm]
        b2 = bm.copy()
        l2 = b2.faces.layers.int.get('lab')
        bmesh.ops.delete(b2, geom=[fa for fa in b2.faces if fa[l2] != li], context='FACES')
        kw = dict(kw)
        if kw.pop('tunnel', False):
            kw['style'] = style
        altnode = kw.pop('altnode', None); after = kw.pop('after', None)
        if after: after(b2)
        weld_short(b2)
        if nm in THIN: b3 = thin(b2, THIN[nm]); b2.free(); b2 = b3
        me = finish(b2, mb, mat, nm, **kw)
        b2.free()
        if altnode:
            for keep, nd in ((0, node), (1, altnode)):
                b3 = bmesh.new(); b3.from_mesh(me)
                bmesh.ops.delete(b3, geom=[fa for fa in b3.faces if fa.material_index != keep], context='FACES')
                m3 = bpy.data.meshes.new(nm + str(keep)); b3.to_mesh(m3); b3.free()
                for m in me.materials:
                    m3.materials.append(m)
                add_part(nd, m3)
                if keep == 0:
                    KEEP[nm] = m3
        else:
            add_part(node, me)
    bm.free()


def nose_style(co):
    if co.y > 1.80 and f_grille(co) < 0.006:
        return (0.050, Vector((0, -1, 0)))
    if abs(co.x) > 0.62 and abs(arch_f(co)) < 0.014 and co.z < 0.85:
        return (0.034, Vector((-1.0 if co.x > 0 else 1.0, 0, 0)))
    return None


def serve_style(co):
    if DR and co.x < -0.70 and abs(_fsv(co.y, co.z)) < 0.012:
        return (0.034, Vector((1.0, 0, 0)))
    return None


MASTER = {}
KEEP = {}


def lamp_style(co):
    return (0.045, Vector((0, -1 if co.y > 0 else 1, 0)))


PANEL = dict()
TUN = dict(tunnel=True, rebate=lambda co: True)
MID = dict(rebate=lambda co: abs(co.x) < 0.02)              # the left back door closes behind the right one
GLASS = dict(gap=0.0, flange=False, offset=-0.0030)
FLAT = dict(gap=0.0, flange=False)
ODD = {} if DR else dict(offset=0.0030)                     # one door of the old van never quite fitted
LOW_TABLE = {
    'body': ('body', 'paint', TUN), 'bonnet': ('bonnet', 'paint', TUN),
    'door_FL': ('door_FL', 'paint', PANEL), 'door_FR': ('door_FR', 'paint', ODD),
    'back_L': ('door_RL', 'paint', MID), 'back_R': ('door_RR', 'paint', PANEL),
    'cowl': ('body', 'trim', dict(gap=0.0, flange=False, offset=-0.002)),
    'lampglass': ('lamps_glass', 'lamp_glass', dict(gap=0.0012, flange=True, style=lamp_style, altmat='lamp_reflector', altnode='lamps')),
}
GH_TABLE = {
    'body': ('body', 'paint', TUN), 'glass': ('glass', 'glass', GLASS), 'pane_L': ('door_RL', 'glass', GLASS), 'pane_R': ('door_RR', 'glass', GLASS),       # the panes at the back swing with their doors
    'seal_body': ('body', 'trim', FLAT),
    'seal_FL': ('door_FL', 'trim', FLAT), 'seal_FR': ('door_FR', 'trim', dict(gap=0.0, flange=False, **ODD)),
    'up_FL': ('door_FL', 'paint', PANEL), 'up_FR': ('door_FR', 'paint', ODD),
    'upb_L': ('door_RL', 'paint', MID), 'upb_R': ('door_RR', 'paint', PANEL),
    'sealb_L': ('door_RL', 'trim', FLAT), 'sealb_R': ('door_RR', 'trim', FLAT),
}


def build_body():
    low, gh = make_masters()
    MASTER['low'] = master_bvh(low); MASTER['gh'] = master_bvh(gh)
    MASTER['low_ob'] = low; MASTER['gh_ob'] = gh
    split_and_finish(low, label_low, MASTER['low'], LOW_TABLE, nose_style)
    split_and_finish(gh, label_gh, MASTER['gh'], GH_TABLE, serve_style)
    low.hide_render = True; gh.hide_render = True
    low.hide_viewport = True; gh.hide_viewport = True


def assemble(node, origin=(0, 0, 0)):
    """Join a node's parts into one object with custom normals from 'cn'. origin: point or 4x4 matrix."""
    parts = PARTS.get(node, [])
    bm = bmesh.new()
    bm.verts.layers.float_vector.new('cn')
    bm.verts.layers.float_vector.new('anc'); bm.verts.layers.float_vector.new('ancn')
    bm.loops.layers.uv.new('UVMap')
    mats = []
    for me in parts:
        nf0 = len(bm.faces)
        bm.from_mesh(me)
        bm.faces.ensure_lookup_table()
        remap = {}
        used = set(fa.material_index for fa in bm.faces[nf0:])
        for i, m in enumerate(me.materials):
            if i not in used:
                continue
            if m.name not in mats:
                mats.append(m.name)
            remap[i] = mats.index(m.name)
        for fa in bm.faces[nf0:]:
            fa.material_index = remap.get(fa.material_index, 0)
            fa.smooth = True
    M = origin if isinstance(origin, Matrix) else Matrix.Translation(Vector(origin))
    Mi = M.inverted(); R3 = Mi.to_3x3()
    cnl = bm.verts.layers.float_vector.get('cn')
    al = bm.verts.layers.float_vector.get('anc'); anl = bm.verts.layers.float_vector.get('ancn')
    for v in bm.verts:
        v.co = Mi @ v.co
        v[cnl] = R3 @ Vector(v[cnl])
        if Vector(v[anl]).length > 0.5:
            v[al] = Mi @ Vector(v[al]); v[anl] = R3 @ Vector(v[anl])
    me = bpy.data.meshes.new(node)
    bm.to_mesh(me)
    bm.verts.ensure_lookup_table()
    ns = []
    for v in bm.verts:
        n = Vector(v[cnl])
        ns.append(tuple(n.normalized()) if n.length > 1e-6 else tuple(v.normal))
    bm.free()
    for m in mats:
        me.materials.append(get_mat(m))
    me.normals_split_custom_set_from_vertices(ns)
    ob = bpy.data.objects.new(node, me)
    ob.matrix_world = M
    bpy.context.scene.collection.objects.link(ob)
    return ob
