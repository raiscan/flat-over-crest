"""Body: master surfaces -> labelled panels -> finished parts with shut lines. Parts are (mesh, node)."""
import bpy, bmesh, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from mathutils import Vector, Matrix
import design as D
from common import *

PARTS = {}      # node name -> list of mesh datablocks (each with materials + 'cn' vertex attribute)
fl = float


def add_part(node, me):
    PARTS.setdefault(node, []).append(me)


def make_masters():
    v, q = build_shell(D.low_wall, D.T_low, D.low_wall(np.ones(len(D.C0))), D.N0, D.low_fillet_r(), D.LI1, D.LI2,
                       Nfil=4, Nband=3, d_in=D.WF * 0.030 + D.WR * 0.028 + D.WS * 0.044, wdist=D.low_rows)
    low = mesh_from('M_low', v, q, mirror=True)
    ensure_outward(low)
    sculpt(low)
    v, q = build_shell(D.gh_wall, D.T_roof, D.GR3, D.GRN, D.GH_R, D.GI1, D.GI2, Nw=10, Nfil=4, Nband=2, d_in=0.040)
    gh = mesh_from('M_gh', v, q, mirror=True)
    ensure_outward(gh)
    return low, gh


def sculpt(ob):
    """Swage of the bonnet, rolled edges of the arches, the old dents: cut the mesh along every fold first, then move it."""
    bm = bmesh.new(); bm.from_mesh(ob.data)
    top = lambda c: 0.66 < c.y < 1.70 and abs(c.x) < 0.52 and c.z > 0.68
    for lev in (0.0125, 0.0065, 0.0, -0.0065, -0.0125):
        cut_iso(bm, lambda c, lev=lev: abs(c.x) - fl(D.SW_X(c.y)) - lev, [fa for fa in bm.faces if top(fa.calc_center_median())])
    for v in bm.verts:
        c = v.co
        if top(c) and abs(c.z - fl(D.T_low(c.x, c.y))) < 0.012 and v.normal.z > 0.6:
            c.z = fl(D.T_low(c.x, c.y))
    for yw in (D.YW, -D.YW):
        zone = lambda c: abs(c.x) > 0.58 and abs(c.y - yw) < 0.43 and c.z < 0.71
        for r in (0.004, 0.012, 0.020, 0.028, 0.035):
            cut_iso(bm, lambda c, r=r: math.hypot(c.y - yw, c.z - D.ZA) - D.RA - r, [fa for fa in bm.faces if zone(fa.calc_center_median())])
    sx, yc, zc, a, b, _ = D.DENT                                   # finer mesh where the dent is
    near = lambda c: c.x * sx > 0.5 and abs(c.y - yc) < a * 1.1 and abs(c.z - zc) < b * 1.1
    for k in (-0.8, -0.55, -0.3, 0.0, 0.3, 0.55, 0.8):
        cut_iso(bm, lambda c, k=k: c.y - yc - k * a, [fa for fa in bm.faces if near(fa.calc_center_median())])
        cut_iso(bm, lambda c, k=k: c.z - zc - k * b, [fa for fa in bm.faces if near(fa.calc_center_median())])
    for v in bm.verts:
        c = v.co
        if abs(c.x) > 0.58 and c.z < 0.78:
            sg = 1.0 if c.x > 0 else -1.0
            c.x += sg * (D.flare(c.y, c.z) - D.dent(c.x, c.y, c.z))
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges[:], dist=2e-5)
    bm.to_mesh(ob.data); bm.free()
    for p in ob.data.polygons:
        p.use_smooth = True
    ob.data.update()


def arch_f(co):
    yw = D.YW if co.y > 0 else -D.YW
    return math.hypot(co.y - yw, co.z - D.ZA) - D.RA


def cut_label(bm, lab, f, pred, label, over=None):
    bm.normal_update()
    cut_iso(bm, f, [fa for fa in bm.faces if pred(fa.calc_center_median(), fa.normal)])
    bm.normal_update()
    n = 0
    for fa in bm.faces:
        c = fa.calc_center_median()
        if pred(c, fa.normal) and f(c) < 0 and (over is None or fa[lab] in over):
            fa[lab] = label if not callable(label) else label(c)
            n += 1
    return n


# ---------------- labels ----------------
LN = ['body', 'bonnet', 'bootlid', 'door_FL', 'door_FR', 'wing_L', 'wing_R', 'cowl', 'lampglass', 'hole', 'glass', 'pane',
      'seal_body', 'seal_FL', 'seal_FR', 'up_FL', 'up_FR', 'up_boot', 'seal_boot']
L = {n: i for i, n in enumerate(LN)}


def xb(y):
    return fl(D.side_x(y)) - 0.062


ZNOSE = 0.7015


def f_bonnet(co):
    x = abs(co.x)
    rear = (fl(D.gb_front(x)) + 0.046) - co.y
    front = (ZNOSE - co.z) if co.y > 1.60 else -1.0
    return rmax(x - xb(co.y), max(rear, front), 0.016)


def f_cowl(co):
    x = abs(co.x)
    return max(x - xb(co.y), abs(co.y - (fl(D.gb_front(x)) + 0.012)) - 0.034)


XT, ZTG = 0.570, 0.512           # half width of the tailgate between the lamps, its lower edge


def f_boot(co):
    x = abs(co.x)
    return rmax(x - (XT + 0.030 * fl(sstep(0.785, 0.850, co.z))), ZTG - co.z, 0.018)


YD0, YD1 = 0.650, -0.425         # shut lines of the door
FD = [(YD0, 0.262), (YD0, 1.2), (YD1, 1.2), (YD1, 0.262)]
_ffd = rpoly_final(FD, 0.026)


def f_wing(co):
    """front wing: from the door to the lamps, screwed on like the real ones"""
    return max(YD0 + 0.0005 - co.y, (0.6385 - abs(co.x)) if co.y > 1.58 else -1.0)


# nose: one long black panel with two square lamps, slim indicators round the corner
GRL = [(-0.6330, 0.5320), (-0.6330, 0.6890), (0.6330, 0.6890), (0.6330, 0.5320)]
_fgr = rpoly_final(GRL, 0.014)
IND = [(0.6480, 0.5400), (0.6480, 0.6810), (0.86, 0.6810), (0.86, 0.5400)]
_find = rpoly_final(IND, 0.010)
TL = [(0.5900, 0.5600), (0.5900, 0.7720), (0.6920, 0.7720), (0.6920, 0.5600)]
_ftl = rpoly_final(TL, 0.011)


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
    return max(_find(abs(co.x), co.z), 1.585 - co.y)


def f_tail(co):
    return max(_ftl(abs(co.x), co.z), co.y + 1.56)


# greenhouse windows
RAILZ = lambda y: fl(D.T_roof(D.roof_side(y), y))
ZB = lambda y: fl(D.z_sh(y)) + 0.011
_yAb = fl(D.GB3[D.GA1][1]) - 0.022
_yAt = fl(D.GR3[D.GA1][1]) - 0.028
_zAb = fl(D.z_sh(_yAb)); _zAt = RAILZ(_yAt)


def _aline(z):
    return _yAb + (_yAt - _yAb) * (z - _zAb) / (_zAt - _zAb)


YBP = YD1
HB = 0.025                                                 # half the visible width of the pillar behind the door
_zt = lambda y: RAILZ(y) - 0.040
_yCt, _yCb = -1.368, -1.462                                # the pillar behind the quarter window is slim and upright


def _cline(z):
    z0 = ZB(_yCb); z1 = _zt(_yCt)
    return _yCb + (_yCt - _yCb) * (z - z0) / (z1 - z0)


FG = [(_aline(ZB(_yAb)), ZB(_yAb)), (_aline(_zt(_yAt)), _zt(_yAt)), (YBP + HB, _zt(YBP)), (YBP + HB, ZB(YBP))]
RG = [(YBP - HB, ZB(YBP)), (YBP - HB, _zt(YBP)), (_yCt, _zt(_yCt)), (_yCb, ZB(_yCb))]
FGX = [(_aline(0.5), 0.5), (_aline(_zt(_yAt)), _zt(_yAt)), (-0.8, _zt(-0.5)), (-0.8, 0.5)]
_ffg = rpoly_final(FG, 0.016); _frg = rpoly_final(RG, 0.024)
_ffgx = rpoly_final(FGX, 0.016)
FRAME = 0.022


def f_up_front(co):
    return max(_ffgx(co.y, co.z) - FRAME, (YBP + 0.0015) - co.y)


def f_side_glass(co):
    return min(_ffg(co.y, co.z), _frg(co.y, co.z))


def _screen(co, i0, gb, gr, k, mb, mt, inset=0.010):
    x = abs(co.x)
    xa0, za0 = fl(D.GB3[i0][0]) - inset, fl(D.GB3[i0][2])
    xa1, za1 = fl(D.GR3[i0][0]) - inset, fl(D.GR3[i0][2])
    xp = xa0 + (xa1 - xa0) * (co.z - za0) / (za1 - za0)
    zb = fl(D.T_low(x, gb(x))) - 0.012
    zt = fl(D.T_roof(x, gr(x)))
    return rmax(x - xp, max(zb + mb - co.z, co.z - (zt - mt)) * k, 0.024)


def f_windscreen(co):
    return _screen(co, D.GA0, D.gb_front, D.gr_front, 1.55, 0.018, 0.022)


def f_backlight(co):
    return _screen(co, D.GC1, D.gb_rear, D.gr_rear, 1.06, 0.036, 0.042, 0.034)


def f_hatch(co):
    return _screen(co, D.GC1, D.gb_rear, D.gr_rear, 1.06, -0.10, 0.010, -0.010)


def shift(f, d):
    return lambda co: f(co) - d


def label_low(bm, lab):
    P = lambda fn: [fa for fa in bm.faces if fn(fa.calc_center_median())]
    cut_iso(bm, arch_f, P(lambda c: abs(c.x) > 0.42 and abs(abs(c.y) - D.YW) < 0.6 and c.z < 0.72))
    bmesh.ops.delete(bm, geom=P(lambda c: abs(c.x) > 0.42 and arch_f(c) < 0), context='FACES')
    # hidden deck under the glasshouse
    foot = [(fl(p[0]), fl(p[1])) for p in D.GB] + [(-fl(p[0]), fl(p[1])) for p in D.GB[::-1]]
    memo = {}
    def under(v):
        if v not in memo: memo[v] = sd_poly(v.co.x, v.co.y, foot) < -0.018
        return memo[v]
    dele = [fa for fa in bm.faces if fa.normal.z > 0.3 and all(under(v) for v in fa.verts)]
    bmesh.ops.delete(bm, geom=dele, context='FACES')
    nose = lambda c: c.y > 1.50; tail = lambda c: c.y < -1.50
    prep(bm, GRL, 0.014, 0, 2, nose); prep(bm, IND, 0.010, 0, 2, nose); prep(bm, TL, 0.011, 0, 2, tail)
    cut_label(bm, lab, f_bonnet, lambda c, n: c.y > 0.5 and c.z > 0.66 and (n.z > 0.3 or c.y > 1.62), L['bonnet'], over={L['body']})
    cut_label(bm, lab, f_cowl, lambda c, n: 0.45 < c.y < 0.95 and n.z > 0.5, L['cowl'], over={L['body']})
    cut_label(bm, lab, lambda co: _ffd(co.y, co.z), lambda c, n: abs(c.x) > 0.52 and c.z > 0.22 and -0.55 < c.y < 0.76,
              lambda c: L['door_FR'] if c.x > 0 else L['door_FL'], over={L['body']})
    cut_label(bm, lab, f_wing, lambda c, n: abs(c.x) > 0.52 and c.y > 0.56, lambda c: L['wing_R'] if c.x > 0 else L['wing_L'], over={L['body']})
    cut_label(bm, lab, f_boot, lambda c, n: c.y < -1.56 and c.z > 0.48, L['bootlid'], over={L['body']})
    cut_label(bm, lab, f_grille, lambda c, n: c.y > 1.55 and 0.51 < c.z < 0.72, L['hole'], over={L['body'], L['bonnet'], L['wing_L'], L['wing_R']})
    cut_label(bm, lab, f_ind, lambda c, n: c.y > 1.50 and 0.50 < c.z < 0.72 and abs(c.x) > 0.6, L['lampglass'], over={L['body'], L['wing_L'], L['wing_R'], L['bonnet']})
    cut_label(bm, lab, f_tail, lambda c, n: c.y < -1.50 and 0.52 < c.z < 0.82 and abs(c.x) > 0.55, L['lampglass'], over={L['body'], L['bootlid']})
    bmesh.ops.delete(bm, geom=[fa for fa in bm.faces if fa[lab] == L['hole']], context='FACES')


def fine_corners(bm, pts, step=0.0065, n=4):
    """a few mesh lines round every corner of a side window, so that its rounding is cut cleanly"""
    for y, z in pts:
        F = lambda: [fa for fa in bm.faces for c in (fa.calc_center_median(),) if abs(c.x) > 0.45 and abs(c.y - y) < 0.036 and abs(c.z - z) < 0.036]
        for k in range(-n, n + 1):
            cut_iso(bm, lambda c, v=y + k * step: c.y - v, F()); cut_iso(bm, lambda c, v=z + k * step: c.z - v, F())


def fine_screen(bm, i0, gr, mt, inset, front, step=0.009, n=4):
    """the same for the upper corners of the windscreen and the rear window: without it a whole mesh field there is taken for rubber"""
    zc = fl(D.T_roof(0.5, gr(0.5))) - mt; xa0, za0, xa1, za1 = fl(D.GB3[i0][0]), fl(D.GB3[i0][2]), fl(D.GR3[i0][0]), fl(D.GR3[i0][2])
    xc = xa0 + (xa1 - xa0) * (zc - za0) / (za1 - za0) - inset; zc = fl(D.T_roof(xc, gr(xc))) - mt
    F = lambda: [fa for fa in bm.faces for c in (fa.calc_center_median(),) if (c.y > 0.02 if front else c.y < -1.30) and abs(abs(c.x) - xc) < 0.048 and abs(c.z - zc) < 0.040]
    for k in range(-n, n + 1):
        cut_iso(bm, lambda c, v=xc + k * step: abs(c.x) - v, F()); cut_iso(bm, lambda c, v=zc + k * step: c.z - v, F())


def label_gh(bm, lab):
    fine_corners(bm, FG + RG); fine_screen(bm, D.GA0, D.gr_front, 0.022, 0.010, True); fine_screen(bm, D.GC1, D.gr_rear, 0.042, 0.034, False)
    side = lambda c, n: abs(c.x) > 0.45 and c.z < 1.356 and -1.56 < c.y < 0.72 and abs(n.x) > 0.35
    cut_label(bm, lab, f_up_front, side, lambda c: L['up_FR'] if c.x > 0 else L['up_FL'])
    SW = 0.0085
    def seal_lab(c):
        if c.y > YBP:
            return L['seal_FR'] if c.x > 0 else L['seal_FL']
        return L['seal_body']
    cut_label(bm, lab, shift(f_side_glass, SW), side, seal_lab)
    cut_label(bm, lab, f_side_glass, side, lambda c: L['glass'] if c.y > YBP else L['pane'])
    front = lambda c, n: c.y > -0.2 and c.z > 0.8 and n.y > 0.25
    cut_label(bm, lab, shift(f_windscreen, 0.013), front, L['seal_body'], over={L['body']})
    cut_label(bm, lab, f_windscreen, front, L['glass'], over={L['seal_body']})
    rear = lambda c, n: c.y < -1.25 and c.z > 0.8 and n.y < -0.25
    cut_label(bm, lab, f_hatch, rear, L['up_boot'], over={L['body']})
    cut_label(bm, lab, shift(f_backlight, 0.013), rear, L['seal_boot'], over={L['up_boot']})
    cut_label(bm, lab, f_backlight, rear, L['glass'], over={L['seal_boot']})


def finish(bm, mb, mat, name, gap=0.0021, flange=True, depth=0.012, offset=0.0, style=None, altmat='trim'):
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
        inw = boundary_inward(bm)
        bloops = []
        for e in bm.edges:
            if e.is_boundary:
                l = e.link_loops[0]
                bloops.append((l.vert, l.link_loop_next.vert))
        if gap > 0:
            for v, d in inw.items():
                v.co += d * gap
        if flange:
            n1 = {}; n2 = {}; alt = {}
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
                    nn = -dn
                v2 = bm.verts.new(p2); v2[cn] = nn.normalized() if nn.length > 1e-6 else -dn
                ap = v.co + dn * 0.005
                v1[anc] = ap; v1[ancn] = n; v2[anc] = ap; v2[ancn] = n
                n1[v] = v1; n2[v] = v2
            for a, b in bloops:
                if a not in n1 or b not in n1:
                    continue
                f1 = bm.faces.new([b, a, n1[a], n1[b]])
                f2 = bm.faces.new([n1[b], n1[a], n2[a], n2[b]])
                f1.smooth = f2.smooth = True
                if a in alt and b in alt:
                    f2.material_index = 1
    if offset:
        for v in bm.verts:
            n = Vector(v[ancn]); v.co += (n if n.length > 0.5 else Vector(v[cn])) * offset
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    me.materials.append(get_mat(mat)); me.materials.append(get_mat(altmat))
    return me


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
    if co.y > 1.5 and f_grille(co) < 0.006:
        return (0.040, Vector((0, -1, 0)))
    if abs(co.x) > 0.5 and abs(arch_f(co)) < 0.012 and co.z < 0.70:
        return (0.030, Vector((-1.0 if co.x > 0 else 1.0, 0, 0)))
    return None


MASTER = {}
KEEP = {}
OPEN = math.tan(math.radians(2.9))                          # the left quarter window stands open on its hinges, as they always did


def swing(b2):
    for v in b2.verts:
        if v.co.x < 0:
            v.co.x -= (YBP - HB - v.co.y) * OPEN + 0.0015


def lamp_style(co):
    return (0.045, Vector((0, -1 if co.y > 0 else 1, 0)))


PANEL = dict()
TUN = dict(tunnel=True)
GLASS = dict(gap=0.0, flange=False, offset=-0.0030)
FLAT = dict(gap=0.0, flange=False)
ODD = dict(offset=0.0030)                                   # the door from another car never quite fitted
LOW_TABLE = {
    'body': ('body', 'paint', TUN), 'bonnet': ('bonnet', 'paint', TUN), 'bootlid': ('bootlid', 'paint', PANEL),
    'wing_L': ('body', 'paint', TUN), 'wing_R': ('body', 'paint', TUN),
    'door_FL': ('door_FL', 'paint', PANEL), 'door_FR': ('door_FR', 'paint', ODD),
    'cowl': ('body', 'trim', dict(gap=0.0, flange=False, offset=-0.002)),
    'lampglass': ('lamps_glass', 'lamp_glass', dict(gap=0.0012, flange=True, style=lamp_style, altmat='lamp_reflector', altnode='lamps')),
}
GH_TABLE = {
    'body': ('body', 'paint', PANEL), 'glass': ('glass', 'glass', GLASS), 'pane': ('glass', 'glass', dict(gap=0.004, flange=False, offset=0.0005, after=swing)),
    'seal_body': ('body', 'trim', FLAT),
    'seal_FL': ('door_FL', 'trim', FLAT), 'seal_FR': ('door_FR', 'trim', dict(gap=0.0, flange=False, offset=0.0030)),
    'up_FL': ('door_FL', 'paint', PANEL), 'up_FR': ('door_FR', 'paint', ODD),
    'up_boot': ('bootlid', 'paint', PANEL), 'seal_boot': ('bootlid', 'trim', FLAT),
}


def build_body():
    low, gh = make_masters()
    MASTER['low'] = master_bvh(low); MASTER['gh'] = master_bvh(gh)
    MASTER['low_ob'] = low; MASTER['gh_ob'] = gh
    split_and_finish(low, label_low, MASTER['low'], LOW_TABLE, nose_style)
    split_and_finish(gh, label_gh, MASTER['gh'], GH_TABLE)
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
