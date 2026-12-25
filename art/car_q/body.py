"""Twostep. Body: master surfaces -> labelled panels -> finished parts with shut lines. Parts are (mesh, node)."""
import bpy, bmesh, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from mathutils import Vector, Matrix
from mathutils.kdtree import KDTree
import design as D
from common import *

PARTS = {}      # node name -> list of mesh datablocks (each with materials + 'cn' vertex attribute)


def add_part(node, me):
    PARTS.setdefault(node, []).append(me)


def make_masters():
    v, q = build_shell(D.low_wall, D.T_low, D.low_wall(np.ones(len(D.C0))), D.N0, D.low_fillet_r(), D.LI1, D.LI2,
                       Nfil=4, Nband=3, d_in=D.WF * 0.036 + D.WR * 0.032 + D.WS * 0.052, wdist=D.low_rows)
    low = mesh_from('M_low', v, q, mirror=True)
    ensure_outward(low)
    sculpt(low)
    v, q = build_shell(D.gh_wall, D.T_roof, D.GR3, D.GRN, D.GH_R, D.GI1, D.GI2, Nw=12, Nfil=5, Nband=2, d_in=0.045)
    gh = mesh_from('M_gh', v, q, mirror=True)
    ensure_outward(gh)
    return low, gh


_chest = rpoly_final([(-0.442, 0.608), (0.442, 0.608), (0.425, 0.806), (-0.425, 0.806)], 0.022)


def sculpt(ob):
    """Raised middle of the bonnet: cut the mesh along its two edges first, then lift, so that the creases are clean."""
    bm = bmesh.new(); bm.from_mesh(ob.data)
    # raised middle of the bonnet: mesh lines along its two edges
    top = lambda c: 0.72 < c.y < 2.23 and abs(c.x) < 0.72 and c.z > 0.84
    for lev in (0.030, 0.021, 0.0125, 0.004, -0.005):
        cut_iso(bm, lambda c, lev=lev: abs(c.x) - fl(D.BUL_X(c.y)) - lev, [fa for fa in bm.faces if top(fa.calc_center_median())])
    for v in bm.verts:
        c = v.co
        if top(c) and abs(c.z - fl(D.T_low(c.x, c.y))) < 0.006:
            c.z = fl(D.T_low(c.x, c.y))
    # the chest: a proud square shield between the lamps, one step forward
    face = lambda c: c.y > 2.0 and abs(c.x) < 0.52 and 0.58 < c.z < 0.835
    for lev in (0.0, -0.004, -0.009):
        cut_iso(bm, lambda c, lev=lev: _chest(c.x, c.z) - lev, [fa for fa in bm.faces if face(fa.calc_center_median())])
    for v in bm.verts:
        if face(v.co): v.co.y += 0.012 * fl(sstep(0.0, -0.009, _chest(v.co.x, v.co.z)))
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges[:], dist=2e-5)
    bm.to_mesh(ob.data); bm.free()
    for p in ob.data.polygons:
        p.use_smooth = True
    ob.data.update()


def arch_f(co):
    yw = D.YW if co.y > 0 else -D.YW
    return math.hypot(co.y - yw, co.z - D.ZW) - D.RA


def cut_label(bm, lab, f, pred, label, over=None, snap=True):
    bm.normal_update()
    faces = [fa for fa in bm.faces if pred(fa.calc_center_median(), fa.normal)]
    cut_iso(bm, f, faces)
    bm.normal_update()
    n = 0
    for fa in bm.faces:
        c = fa.calc_center_median()
        if pred(c, fa.normal) and f(c) < 0 and (over is None or fa[lab] in over):
            fa[lab] = label if not callable(label) else label(c)
            n += 1
    return n


fl = float

# ---------------- labels ----------------
LN = ['body', 'bumper_F', 'bumper_R', 'bonnet', 'bootlid', 'door_FL', 'door_FR', 'door_RL', 'door_RR',
      'cowl', 'lampglass', 'tailglass', 'skirt', 'skirt_F', 'skirt_R', 'hole', 'flap', 'glass', 'seal_body', 'seal_FL', 'seal_FR', 'seal_RL', 'seal_RR',
      'up_FL', 'up_FR', 'up_RL', 'up_RR', 'up_boot', 'seal_boot', 'tailglass_lid', 'del']
L = {n: i for i, n in enumerate(LN)}

fl = float


def xb(y):
    return fl(D.side_x(y)) - 0.106


ZNOSE = 0.834


def f_bonnet(co):
    x = abs(co.x)
    a = x - (xb(co.y) if co.y < 1.75 else xb(1.75) - 0.20 * (co.y - 1.75))
    rear = (fl(D.gb_front(x)) + 0.050) - co.y
    front = (ZNOSE - 0.010 * (x / 0.6) ** 2 - co.z) if co.y > 1.80 else -1.0
    return rmax(a, max(rear, front), 0.02)


def f_cowl(co):
    x = abs(co.x)
    return max(x - xb(co.y), abs(co.y - (fl(D.gb_front(x)) + 0.012)) - 0.038)


XT = 0.655           # half width of the tailgate
ZTG = 0.704


def f_boot(co):
    x = abs(co.x)
    return rmax(x - (XT - 0.02 * fl(sstep(0.95, 1.06, co.z))), ZTG - co.z, 0.02)


FD = [(0.795, 0.354), (0.795, 1.3), (-0.2825, 1.3), (-0.2825, 0.354)]
RD = [(-0.2865, 0.354), (-0.2865, 1.3), (-1.330, 1.3), (-1.330, 1.03), (-1.150, 0.82), (-0.930, 0.70), (-0.895, 0.58), (-0.895, 0.354)]
_ffd = rpoly_final(FD, 0.022)
_frd = rpoly_final(RD, 0.010)
# the nose is closed; a dark window each side holds five upright blocks of light
HL = [(0.462, 0.648), (0.462, 0.784), (0.812, 0.794), (0.812, 0.648)]
_find = rpoly_final(HL, 0.014)
# the tail: one low dark window in which two ribbons of light cross
TL = [(-0.300, 0.846), (-0.300, 0.966), (0.700, 0.966), (0.806, 0.952), (0.806, 0.858), (0.700, 0.846)]
_ftl = rpoly_final(TL, 0.010)


def zk(y):
    """top of the black skirts; behind the rear wheels they climb to the heel"""
    return D.ZK + 0.0875 * fl(sstep(-1.80, -1.98, y))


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


def f_ind(co):
    return max(_find(abs(co.x), co.z), 1.80 - co.y)


def f_tail(co):
    return max(_ftl(abs(co.x), co.z), co.y + 1.90)


# greenhouse windows
RAILZ = lambda y: fl(D.T_roof(D.roof_side(y), y))
ZB = lambda y: fl(D.z_sh(y)) + 0.012
_yAb = fl(D.GB3[D.GA1][1]) - 0.030
_yAt = fl(D.GR3[D.GA1][1]) - 0.035
_zAb = fl(D.z_sh(_yAb)); _zAt = RAILZ(_yAt)


def _aline(z):
    return _yAb + (_yAt - _yAb) * (z - _zAb) / (_zAt - _zAb)


YBP = -0.2845
_zt = lambda y: RAILZ(y) - 0.046
_yCt = -1.085
_yCb = -1.290


def _cline(z):
    z0 = ZB(_yCb); z1 = _zt(_yCt)
    return _yCb + (_yCt - _yCb) * (z - z0) / (z1 - z0)


_ym = 0.5 * (YBP + _yCt)
FG = [(_aline(ZB(_yAb)), ZB(_yAb)), (_aline(_zt(_yAt)), _zt(_yAt)), (YBP + 0.036, _zt(YBP)), (YBP + 0.036, ZB(YBP))]
RG = [(YBP - 0.036, ZB(YBP)), (YBP - 0.036, _zt(YBP)), (_ym, _zt(_ym)), (_yCt, _zt(_yCt)), (_yCb, ZB(_yCb))]
FGX = [(_aline(0.5), 0.5), (_aline(_zt(_yAt)), _zt(_yAt)), (-0.6, _zt(-0.3)), (-0.6, 0.5)]
RGX = [(0.3, 0.5), (0.3, _zt(-0.2)), (_ym, _zt(_ym)), (_yCt, _zt(_yCt)), (_cline(0.5), 0.5)]
_ffg = rpoly_final(FG, 0.014); _frg = rpoly_final(RG, 0.016)
_ffgx = rpoly_final(FGX, 0.014); _frgx = rpoly_final(RGX, 0.016)
FRAME = 0.032


def f_up_front(co):
    return max(_ffgx(co.y, co.z) - FRAME, (YBP + 0.0015) - co.y)


def f_up_rear(co):
    return max(_frgx(co.y, co.z) - FRAME, co.y - (YBP - 0.0015))


def f_side_glass(co):
    return min(_ffg(co.y, co.z), _frg(co.y, co.z))


def _screen(co, i0, gb, gr, k, mb, mt, inset=0.012):
    x = abs(co.x)
    xa0, za0 = fl(D.GB3[i0][0]) - inset, fl(D.GB3[i0][2])
    xa1, za1 = fl(D.GR3[i0][0]) - inset, fl(D.GR3[i0][2])
    xp = xa0 + (xa1 - xa0) * (co.z - za0) / (za1 - za0)
    zb = fl(D.T_low(x, gb(x))) - 0.012
    zt = fl(D.T_roof(x, gr(x)))
    return rmax(x - xp, max(zb + mb - co.z, co.z - (zt - mt)) * k, 0.025)


def f_windscreen(co):
    return _screen(co, D.GA0, D.gb_front, D.gr_front, 1.62, 0.018, 0.026)


def f_backlight(co):
    return _screen(co, D.GC1, D.gb_rear, D.gr_rear, 2.6, 0.022, 0.022, 0.050)


def f_hatch(co):
    return _screen(co, D.GC1, D.gb_rear, D.gr_rear, 2.6, -0.10, 0.004, -0.012)


def shift(f, d):
    return lambda co: f(co) - d


def label_low(bm, lab):
    # arches
    P = lambda fn: [fa for fa in bm.faces if fn(fa.calc_center_median())]
    cut_iso(bm, arch_f, P(lambda c: abs(c.x) > 0.45 and abs(abs(c.y) - D.YW) < 0.6))
    bmesh.ops.delete(bm, geom=P(lambda c: abs(c.x) > 0.45 and arch_f(c) < 0), context='FACES')
    # hidden deck under the glasshouse
    foot = [(fl(p[0]), fl(p[1])) for p in D.GB] + [(-fl(p[0]), fl(p[1])) for p in D.GB[::-1]]
    memo = {}
    def under(v):
        if v not in memo: memo[v] = sd_poly(v.co.x, v.co.y, foot) < -0.02
        return memo[v]
    dele = [fa for fa in bm.faces if fa.normal.z > 0.3 and all(under(v) for v in fa.verts)]
    bmesh.ops.delete(bm, geom=dele, context='FACES')
    nose = lambda c: c.y > 1.85; tail = lambda c: c.y < -1.90
    prep(bm, HL, 0.014, 0, 2, nose); prep(bm, TL, 0.010, 0, 2, tail)
    cut_label(bm, lab, lambda co: co.z - D.ZF_CUT, lambda c, n: c.y > 1.25, L['bumper_F'])
    cut_label(bm, lab, lambda co: co.z - D.ZR_CUT, lambda c, n: c.y < -1.25, L['bumper_R'])
    cut_label(bm, lab, f_bonnet, lambda c, n: c.y > 0.5 and c.z > 0.78 and (n.z > 0.3 or c.y > 2.0), L['bonnet'], over={L['body']})
    cut_label(bm, lab, f_cowl, lambda c, n: 0.4 < c.y < 1.10 and n.z > 0.5, L['cowl'], over={L['body']})
    cut_label(bm, lab, lambda co: _ffd(co.y, co.z), lambda c, n: abs(c.x) > 0.55 and c.z > 0.25 and -0.45 < c.y < 0.95,
              lambda c: L['door_FR'] if c.x > 0 else L['door_FL'], over={L['body']})
    cut_label(bm, lab, lambda co: _frd(co.y, co.z), lambda c, n: abs(c.x) > 0.55 and c.z > 0.25 and -1.60 < c.y < 0.0,
              lambda c: L['door_RR'] if c.x > 0 else L['door_RL'], over={L['body']})
    cut_label(bm, lab, f_boot, lambda c, n: c.y < -1.80 and c.z > 0.696, L['bootlid'], over={L['body']})
    cut_label(bm, lab, f_ind, lambda c, n: c.y > 1.80 and 0.60 < c.z < 0.82, L['lampglass'], over={L['body'], L['bonnet']})
    cut_label(bm, lab, f_tail, lambda c, n: c.y < -1.86 and 0.80 < c.z < 1.0, lambda c: L['tailglass_lid'] if abs(c.x) < XT else L['tailglass'], over={L['body'], L['bootlid']})
    cut_label(bm, lab, lambda co: co.z - zk(co.y), lambda c, n: c.z < 0.50, lambda c: L['skirt_F'] if c.y > 1.37 else L['skirt_R'] if c.y < -1.37 else L['skirt'])
    bmesh.ops.delete(bm, geom=[fa for fa in bm.faces if fa[lab] == L['hole']], context='FACES')


def fine_corners(bm, pts, step=0.0075, n=4):
    """a few mesh lines round every corner of a side window, so that its rounding is cut cleanly"""
    for y, z in pts:
        F = lambda: [fa for fa in bm.faces for c in (fa.calc_center_median(),) if abs(c.x) > 0.45 and abs(c.y - y) < 0.042 and abs(c.z - z) < 0.042]
        for k in range(-n, n + 1):
            cut_iso(bm, lambda c, v=y + k * step: c.y - v, F()); cut_iso(bm, lambda c, v=z + k * step: c.z - v, F())


def label_gh(bm, lab):
    fine_corners(bm, FG + [RG[0], RG[1], RG[3], RG[4]])
    side = lambda c, n: abs(c.x) > 0.45 and c.z < 1.415 and -1.60 < c.y < 0.95 and abs(n.x) > 0.35
    cut_label(bm, lab, f_up_front, side, lambda c: L['up_FR'] if c.x > 0 else L['up_FL'])
    cut_label(bm, lab, f_up_rear, side, lambda c: L['up_RR'] if c.x > 0 else L['up_RL'], over={L['body']})
    SW = 0.012
    def seal_lab(c):
        if c.y > YBP:
            return L['seal_FR'] if c.x > 0 else L['seal_FL']
        return L['seal_RR'] if c.x > 0 else L['seal_RL']
    cut_label(bm, lab, shift(f_side_glass, SW), side, seal_lab)
    cut_label(bm, lab, f_side_glass, side, L['glass'])
    front = lambda c, n: c.y > -0.2 and c.z > 0.8 and n.y > 0.25
    cut_label(bm, lab, shift(f_windscreen, 0.014), front, L['seal_body'], over={L['body']})
    cut_label(bm, lab, f_windscreen, front, L['glass'], over={L['seal_body']})
    rear = lambda c, n: c.y < -1.12 and c.z > 0.9 and n.y < -0.03
    cut_label(bm, lab, f_hatch, rear, L['up_boot'], over={L['body']})
    cut_label(bm, lab, shift(f_backlight, 0.014), rear, L['seal_boot'], over={L['up_boot']})
    cut_label(bm, lab, f_backlight, rear, L['glass'], over={L['seal_boot']})


def inset(bm, inw, gap, reach=0.0085):
    """pull the edge of a panel back for the gap. The skin next to it is squeezed along, less and less up to `reach`, so no triangle folds over the row behind it (seen as dark chips)"""
    P = []
    for e in bm.edges:
        if e.is_boundary and all(v in inw for v in e.verts):
            a, b = e.verts; n = max(1, int(e.calc_length() / 0.002)); P += [(a.co.lerp(b.co, i / n), inw[a].lerp(inw[b], i / n)) for i in range(n + 1)]
    kd = KDTree(len(P))
    for i, (p, _) in enumerate(P): kd.insert(p, i)
    kd.balance(); mv = {v: d * gap for v, d in inw.items()}
    for v in bm.verts:
        if v in inw: continue
        _, i, s = kd.find(v.co)
        if i is not None and s < reach: mv[v] = P[i][1] * gap * (1 - s / reach)
    for v, d in mv.items(): v.co += d


def finish(bm, mb, mat, name, gap=0.0023, flange=True, depth=0.012, offset=0.0, style=None, altmat='trim'):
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
            inset(bm, inw, gap)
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


def thin_out(me, mb, share):
    """fewer triangles where the skin is smooth: every edge of a panel stays as it is, and the points left over take the master's normals again"""
    bm = bmesh.new(); bm.from_mesh(me); an = bm.verts.layers.float_vector.get('ancn'); keep = set()
    for v in bm.verts:
        if (an is not None and Vector(v[an]).length > 0.5) or any(e.is_boundary or len(e.link_faces) != 2 for e in v.link_edges) or any(an is not None and Vector(e.other_vert(v)[an]).length > 0.5 for e in v.link_edges): keep.add(v.index)
    free = [v.index for v in bm.verts if v.index not in keep]; bm.free()
    if len(free) < 40: return me
    ob = bpy.data.objects.new('tmp', me); bpy.context.scene.collection.objects.link(ob); g = ob.vertex_groups.new(name='free'); g.add(free, 1.0, 'REPLACE'); md = ob.modifiers.new('d', 'DECIMATE'); md.ratio = share; md.vertex_group = 'free'; md.use_collapse_triangulate = True
    out = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(ob); out.name = me.name
    bm = bmesh.new(); bm.from_mesh(out); cn = bm.verts.layers.float_vector['cn']; an = bm.verts.layers.float_vector.get('ancn')
    off = []
    for v in bm.verts:
        if an is not None and Vector(v[an]).length > 0.5: continue
        edge = any(e.is_boundary for e in v.link_edges); loc, _, _, d = mb[0].find_nearest(v.co, 0.03)
        if loc is not None and not edge: off.append(d); v.co = loc                    # the collapse moves points off the skin: back onto it
        n = master_normal(mb, v.co); v[cn] = n if n is not None else v[cn]
    mid = [mb[0].find_nearest(f.calc_center_median(), 0.03)[3] or 0 for f in bm.faces]; print('thinned %s: points were off by up to %.1f mm, middles of faces now %.1f mm' % (me.name, max(off or [0]) * 1000, max(mid or [0]) * 1000), flush=True)
    bm.to_mesh(out); bm.free(); return out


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
        altnode = kw.pop('altnode', None)
        me = finish(b2, mb, mat, nm, **kw)
        b2.free()
        if mat in ('paint', 'glass'): me = thin_out(me, mb, 0.40)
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
    if abs(co.x) > 0.5 and abs(arch_f(co)) < 0.012:
        return (0.05, Vector((-1.0 if co.x > 0 else 1.0, 0, 0)))
    return None


MASTER = {}
KEEP = {}


def lamp_style(co):
    return (0.055, Vector((0, -1 if co.y > 0 else 1, 0)))


PANEL = dict()
GLASS = dict(gap=0.0, flange=False, offset=-0.0035)
FLAT = dict(gap=0.0, flange=False)
LOW_TABLE = {
    'skirt': ('body', 'trim', dict(tunnel=True)), 'skirt_F': ('bumper_F', 'trim', dict(tunnel=True)), 'skirt_R': ('bumper_R', 'trim', dict(tunnel=True)),
    'body': ('body', 'paint', dict(tunnel=True)), 'bumper_F': ('bumper_F', 'paint', dict(tunnel=True)),
    'bumper_R': ('bumper_R', 'paint', dict(tunnel=True)), 'bonnet': ('bonnet', 'paint', dict(tunnel=True)), 'bootlid': ('bootlid', 'paint', PANEL),
    'door_FL': ('door_FL', 'paint', PANEL), 'door_FR': ('door_FR', 'paint', PANEL),
    'door_RL': ('door_RL', 'paint', dict(tunnel=True)), 'door_RR': ('door_RR', 'paint', dict(tunnel=True)),
    'cowl': ('body', 'trim', dict(gap=0.0, flange=False, offset=-0.002)),
    'lampglass': ('lamps_glass', 'lamp_glass', dict(gap=0.0012, flange=True, style=lamp_style, altmat='lamp_reflector', altnode='lamps')),
    'tailglass': ('lamps_glass', 'lamp_glass', dict(gap=0.0012, flange=True, style=lamp_style, altmat='trim', altnode='lamps')),
    'tailglass_lid': ('bootlid', 'lamp_glass', dict(gap=0.0012, flange=True, style=lamp_style, altmat='trim', altnode='bootlid')),
}
GH_TABLE = {
    'body': ('body', 'paint', PANEL), 'glass': ('glass', 'glass', GLASS),
    'seal_body': ('body', 'trim', FLAT),
    'seal_FL': ('door_FL', 'trim', FLAT), 'seal_FR': ('door_FR', 'trim', FLAT),
    'seal_RL': ('door_RL', 'trim', FLAT), 'seal_RR': ('door_RR', 'trim', FLAT),
    'up_FL': ('door_FL', 'paint', PANEL), 'up_FR': ('door_FR', 'paint', PANEL),
    'up_RL': ('door_RL', 'paint', PANEL), 'up_RR': ('door_RR', 'paint', PANEL),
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
