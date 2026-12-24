"""Body: master surfaces -> labelled panels -> finished parts with shut lines. Parts are (mesh, node)."""
import bpy, bmesh, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from mathutils import Vector, Matrix
import design as D
from common import *

PARTS = {}      # node name -> list of mesh datablocks (each with materials + 'cn' vertex attribute)


def add_part(node, me):
    PARTS.setdefault(node, []).append(me)


def make_masters():
    v, q = build_shell(D.low_wall, D.T_low, D.low_wall(np.ones(len(D.CU))), D.MU, D.low_fillet_r(), D.LI1, D.LI2,
                       Nw=7, Nfil=5, Nband=2, d_in=0.13, pre=D.LEDGE)
    low = mesh_from('M_low', v, q, mirror=True, weld=2e-5)
    ensure_outward(low)
    v, q = build_shell(D.gh_wall, D.T_roof, D.GR3, D.GRN, D.GH_R, D.GI1, D.GI2, Nw=13, Nfil=5, Nband=2, d_in=0.10)
    gh = mesh_from('M_gh', v, q, mirror=True)
    ensure_outward(gh)
    return low, gh


def arch_f(co):
    yw = D.YW if co.y > 0 else -D.YW
    return math.hypot(co.y - yw, co.z - D.ZW) - D.RA


GAP = 0.0021                                          # half a shut line


def cut_label(bm, lab, f, pred, label, over=None, gap=0.0, tol=0.0005):
    """Cut along f = 0 and label the inside. gap: take a strip of that half width out on both sides, so that the panel edge lies
    exactly on the line (moving the edge afterwards folds the mesh over). Faces are halved first where the outline bends."""
    bm.normal_update()
    adapt(bm, f, [fa for fa in bm.faces if pred(fa.calc_center_median(), fa.normal) and (over is None or fa[lab] in over)], tol)
    bm.normal_update()
    for lev in ((gap, -gap) if gap else (0.0,)):
        cut_iso(bm, (lambda co, l=lev: f(co) - l), [fa for fa in bm.faces if pred(fa.calc_center_median(), fa.normal) and (over is None or fa[lab] in over)])
        bm.normal_update()
    n = 0
    for fa in bm.faces:
        c = fa.calc_center_median()
        if pred(c, fa.normal) and (over is None or fa[lab] in over):
            q = f(c)
            if q < -gap:
                fa[lab] = label if not callable(label) else label(c)
                n += 1
            elif gap and q < gap:
                fa[lab] = L['del']
    return n


# ---------------- labels ----------------
LN = ['body', 'bumper_F', 'bumper_R', 'bonnet', 'bootlid', 'door_FL', 'door_FR',
      'cowl', 'band', 'lampglass', 'hole', 'flap', 'glass', 'seal_body', 'seal_FL', 'seal_FR', 'up_FL', 'up_FR', 'del']
L = {n: i for i, n in enumerate(LN)}

fl = float


def xb(y):
    return fl(D.side_x(y)) - 0.104


ZNOSE = 0.741                                       # front edge of the bonnet, just above the lamp band


def f_bonnet(co):
    x = abs(co.x)
    a = x - xb(co.y)
    rear = (fl(D.gb_front(x)) + 0.055) - co.y
    front = (ZNOSE - 0.004 * (x / 0.7) ** 2 - co.z) if co.y > 1.75 else -1.0
    return rmax(a, max(rear, front), 0.022)


def f_cowl(co):
    x = abs(co.x)
    return max(x - xb(co.y), abs(co.y - (fl(D.gb_front(x)) + 0.015)) - 0.040)


def f_boot(co):
    x = abs(co.x)
    a = x - 0.665
    front = co.y - (fl(D.gb_rear(x)) - 0.050)
    low = (0.795 - co.z) if co.y < -1.80 else -1.0
    return rmax(a, max(front, low), 0.055)


YD0, YD1 = 0.522, -0.542                             # the door
FD = [(YD0, 0.352), (YD0, 1.2), (YD1, 1.2), (YD1, 0.352)]
_ffd = rpoly_final(FD, 0.028)
BAND = [(-0.716, 0.590), (-0.716, 0.7275), (0.716, 0.7275), (0.716, 0.590)]      # black band across the nose
_fband = rpoly_final(BAND, 0.016)
LX = ((0.217, 0.372), (0.386, 0.541), (0.556, 0.702)); LZ0, LZ1 = 0.603, 0.7165   # two lamps and the indicator on each side
_fl = [rpoly_final([(a, LZ0), (a, LZ1), (b, LZ1), (b, LZ0)], 0.020) for a, b in LX]
GRX = 0.196
_fgr = rpoly_final([(-GRX, LZ0 + 0.002), (-GRX, LZ1 - 0.002), (GRX, LZ1 - 0.002), (GRX, LZ0 + 0.002)], 0.010)
MOUTH = [(0.062, 0.232), (0.062, 0.462), (0.500, 0.462), (0.500, 0.232)]         # two big mouths ...
_fint = rpoly_final(MOUTH, 0.022)
DUCT = [(0.562, 0.262), (0.562, 0.462), (0.758, 0.462), (0.758, 0.262)]          # ... and a brake duct beside each
_fduct = rpoly_final(DUCT, 0.022)
TBAND = [(-0.606, 0.640), (-0.606, 0.768), (0.606, 0.768), (0.606, 0.640)]       # tail panel
_ftband = rpoly_final(TBAND, 0.014)
TX = ((0.196, 0.592),); TZ0, TZ1 = 0.654, 0.754
_ftl = [rpoly_final([(a, TZ0), (a, TZ1), (b, TZ1), (b, TZ0)], 0.012) for a, b in TX]
TGR = [(0.688, 0.345), (0.688, 0.752), (0.872, 0.752), (0.872, 0.345)]           # the big upright grille in each rear corner
_ftgr = rpoly_final(TGR, 0.020)
SCP = [(0.856, 0.405), (0.856, 0.752), (0.9175, 0.752), (0.9175, 0.405)]         # mouth in front of the rear wheel, outlet behind the front one
_fscp = rpoly_final(SCP, 0.008)
FLAP = [(-1.72, 0.836), (-1.72, 0.896), (-1.61, 0.896), (-1.61, 0.836)]
_fflap = rpoly_final(FLAP, 0.016)


def f_lamps(co):
    x = abs(co.x); return min(f(x, co.z) for f in _fl)


def f_grille(co):
    return _fgr(co.x, co.z)


def f_holes(co):
    x = abs(co.x); return min(_fint(x, co.z), _fduct(x, co.z))


def f_tail(co):
    x = abs(co.x); return min(f(x, co.z) for f in _ftl)


def f_tgr(co):
    return _ftgr(abs(co.x), co.z)


def f_scoop(co):
    return _fscp(abs(co.x), co.z)


def f_front_open(co):
    """any opening in the nose that needs a dark tunnel behind it"""
    if co.y < 1.6:
        return 1.0
    return min(f_holes(co), f_grille(co))


# greenhouse windows
RAILZ = lambda y: fl(D.T_roof(D.roof_side(y), y))
ZB = lambda y: fl(D.z_sh(y)) + 0.016
_yAb = fl(D.GB3[D.GA1][1]) - 0.032
_yAt = fl(D.GR3[D.GA1][1]) - 0.036
_zAb = fl(D.z_sh(_yAb)); _zAt = RAILZ(_yAt)


def _aline(z):
    return _yAb + (_yAt - _yAb) * (z - _zAb) / (_zAt - _zAb)


YBP = -0.565
_zt = lambda y: RAILZ(y) - 0.062
_yCt, _yCb = -0.845, -1.040


def _cline(z):
    z0 = ZB(_yCb); z1 = _zt(_yCt)
    return _yCb + (_yCt - _yCb) * (z - z0) / (z1 - z0)


FG = [(_aline(ZB(_yAb)), ZB(_yAb)), (_aline(_zt(_yAt)), _zt(_yAt)), (-0.25, _zt(-0.25)), (YBP + 0.038, _zt(YBP)), (YBP + 0.038, ZB(YBP))]
RG = [(YBP - 0.038, ZB(YBP)), (YBP - 0.038, _zt(YBP)), (_yCt, _zt(_yCt)), (_yCb, ZB(_yCb))]
FGX = [(_aline(0.5), 0.5), (_aline(_zt(_yAt)), _zt(_yAt)), (-0.25, _zt(-0.25)), (-0.95, _zt(-0.60)), (-0.95, 0.5)]
_ffg = rpoly_final(FG, 0.024); _frg = rpoly_final(RG, 0.026)
_ffgx = rpoly_final(FGX, 0.024)
FRAME = 0.028


def f_up_front(co):
    return max(_ffgx(co.y, co.z) - FRAME, (YBP + 0.0015) - co.y)


def f_side_glass(co):
    return min(_ffg(co.y, co.z), _frg(co.y, co.z))


def _screen(co, i0, gb, gr, k, mb, mt):
    x = abs(co.x)
    xa0, za0 = fl(D.GB3[i0][0]) - 0.012, fl(D.GB3[i0][2])
    xa1, za1 = fl(D.GR3[i0][0]) - 0.012, fl(D.GR3[i0][2])
    xp = xa0 + (xa1 - xa0) * (co.z - za0) / (za1 - za0)
    zb = fl(D.T_low(x, gb(x))) - 0.012
    zt = fl(D.T_roof(x, gr(x)))
    return rmax(x - xp, max(zb + mb - co.z, co.z - (zt - mt)) * k, 0.035)


def f_windscreen(co):
    return _screen(co, D.GA0, D.gb_front, D.gr_front, 1.7, 0.020, 0.026)


def f_backlight(co):
    return _screen(co, D.GC1, D.gb_rear, D.gr_rear, 1.55, 0.024, 0.030)


def shift(f, d):
    return lambda co: f(co) - d


def label_low(bm, lab):
    # arches
    P = lambda fn: [fa for fa in bm.faces if fn(fa.calc_center_median())]
    cut_iso(bm, arch_f, P(lambda c: abs(c.x) > 0.45 and abs(abs(c.y) - D.YW) < 0.6))
    bmesh.ops.delete(bm, geom=P(lambda c: abs(c.x) > 0.45 and arch_f(c) < 0), context='FACES')
    # hidden deck under the glasshouse
    foot = [(fl(p[0]), fl(p[1])) for p in D.GB] + [(-fl(p[0]), fl(p[1])) for p in D.GB[::-1]]
    bm.normal_update()
    cut_iso(bm, lambda co: sd_poly(co.x, co.y, foot) + 0.010, P(lambda c: c.z > 0.8 and -1.6 < c.y < 0.8))
    bm.normal_update()
    dele = [fa for fa in bm.faces if fa.normal.z > 0.3 and fa.calc_center_median().z > 0.8 and sd_poly(*fa.calc_center_median()[:2], foot) < -0.010]
    bmesh.ops.delete(bm, geom=dele, context='FACES')
    cut_iso(bm, D.corner_f, P(lambda c: abs(c.x) > 0.795 and abs(c.y) > 1.75 and c.z < 0.79))      # paint seam
    cut_label(bm, lab, lambda co: co.z - (D.ZBF + 0.0075), lambda c, n: c.y > 1.30, L['bumper_F'], gap=GAP)
    cut_label(bm, lab, lambda co: co.z - (D.ZBR + 0.0065), lambda c, n: c.y < -1.30, L['bumper_R'], gap=GAP)
    cut_label(bm, lab, f_bonnet, lambda c, n: c.y > 0.4 and c.z > 0.70 and abs(c.x) < 0.76 and (n.z > 0.3 or c.y > 1.80), L['bonnet'], over={L['body']}, gap=GAP)
    cut_label(bm, lab, f_cowl, lambda c, n: 0.3 < c.y < 0.95 and n.z > 0.5, L['cowl'], over={L['body']})
    cut_label(bm, lab, lambda co: _ffd(co.y, co.z), lambda c, n: abs(c.x) > 0.55 and c.z > 0.3 and -0.60 < c.y < 0.56,
              lambda c: L['door_FR'] if c.x > 0 else L['door_FL'], over={L['body']}, gap=GAP)
    cut_label(bm, lab, f_boot, lambda c, n: c.y < -1.2 and c.z > 0.7 and abs(c.x) < 0.72 and (n.z > 0.3 or c.y < -1.80), L['bootlid'], over={L['body']}, gap=GAP)
    nose = lambda c, n: c.y > 1.75 and 0.57 < c.z < 0.745 and abs(c.x) < 0.73
    cut_label(bm, lab, lambda co: _fband(co.x, co.z), nose, L['band'], over={L['body']}, gap=0.001)
    cut_label(bm, lab, f_lamps, nose, L['lampglass'], over={L['band']}, gap=0.0008)
    cut_label(bm, lab, f_grille, nose, L['hole'], over={L['band']})
    cut_label(bm, lab, f_holes, lambda c, n: c.y > 1.6 and c.z < 0.56, L['hole'], over={L['bumper_F']})
    tail = lambda c, n: c.y < -1.75 and 0.60 < c.z < 0.79 and abs(c.x) < 0.63 and n.z < 0.6
    cut_label(bm, lab, lambda co: _ftband(co.x, co.z), tail, L['band'], over={L['body']}, gap=0.001)
    cut_label(bm, lab, f_tail, tail, L['lampglass'], over={L['band']}, gap=0.0008)
    cut_label(bm, lab, f_tgr, lambda c, n: c.y < -1.78 and abs(c.x) > 0.60 and 0.3 < c.z < 0.79, L['hole'], over={L['body'], L['bumper_R']})
    cut_label(bm, lab, f_scoop, lambda c, n: abs(c.x) > 0.84 and 0.36 < c.z < 0.77 and (0.54 < c.y < 0.612 and n.y < -0.25 or -0.63 < c.y < -0.56 and n.y > 0.25), L['hole'], over={L['body']})
    cut_label(bm, lab, lambda co: _fflap(co.y, co.z), lambda c, n: c.x > 0.6 and -1.8 < c.y < -1.5 and c.z > 0.815, L['flap'], over={L['body']}, gap=0.0015)
    bmesh.ops.delete(bm, geom=[fa for fa in bm.faces if fa[lab] in (L['hole'], L['del'])], context='FACES')


def label_gh(bm, lab):
    side = lambda c, n: abs(c.x) > 0.40 and c.z < 1.34 and -1.25 < c.y < 0.60
    cut_label(bm, lab, f_up_front, side, lambda c: L['up_FR'] if c.x > 0 else L['up_FL'], gap=GAP)
    SW = 0.012
    def seal_lab(c):
        if c.y > YBP:
            return L['seal_FR'] if c.x > 0 else L['seal_FL']
        return L['seal_body']
    cut_label(bm, lab, shift(f_side_glass, SW), side, seal_lab)
    cut_label(bm, lab, f_side_glass, side, L['glass'])
    front = lambda c, n: c.y > -0.3 and c.z > 0.8
    cut_label(bm, lab, shift(f_windscreen, 0.016), front, L['seal_body'], over={L['body']})
    cut_label(bm, lab, f_windscreen, front, L['glass'], over={L['seal_body']})
    rear = lambda c, n: c.y < -0.75 and c.z > 0.8
    cut_label(bm, lab, shift(f_backlight, 0.016), rear, L['seal_body'], over={L['body']})
    cut_label(bm, lab, f_backlight, rear, L['glass'], over={L['seal_body']})
    bmesh.ops.delete(bm, geom=[fa for fa in bm.faces if fa[lab] == L['del']], context='FACES')


def finish(bm, mb, mat, name, gap=0.0, flange=True, depth=0.012, offset=0.0, style=None, altmat='trim'):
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
        for _ in range(2):                              # calm directions along the edge
            nb = {}
            for e in bm.edges:
                if e.is_boundary:
                    p, q = e.verts; nb.setdefault(p, []).append(q); nb.setdefault(q, []).append(p)
            inw = {v: ((d * 2 + sum((inw[w] for w in nb.get(v, ()) if w in inw and inw[w].dot(d) > 0.5), Vector((0, 0, 0)))).normalized() * d.length) for v, d in inw.items()}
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
                p1 = v.co - n * 0.003 - dn * 0.002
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
        for v in orig:
            v.co += Vector(v[cn]) * offset
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    me.materials.append(get_mat(mat)); me.materials.append(get_mat(altmat))
    return me


def drop_crumbs(bm, least=6e-4):
    """splinters left between two cuts grow spikes when their edges are folded in"""
    seen = set(); kill = []
    for f0 in bm.faces:
        if f0 in seen: continue
        isl = [f0]; seen.add(f0); st = [f0]
        while st:
            for e in st.pop().edges:
                for g in e.link_faces:
                    if g not in seen: seen.add(g); isl.append(g); st.append(g)
        if sum(f.calc_area() for f in isl) < least: kill += isl
    if kill: bmesh.ops.delete(bm, geom=kill, context='FACES')
    loose = [v for v in bm.verts if not v.link_faces]
    if loose: bmesh.ops.delete(bm, geom=loose, context='VERTS')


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
        drop_crumbs(b2)
        kw = dict(kw)
        if kw.pop('tunnel', False):
            kw['style'] = style
        altnode = kw.pop('altnode', None)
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
    if f_front_open(co) < 0.006:
        return (0.075, Vector((0, -1, 0)))
    if co.y < -1.7 and f_tgr(co) < 0.006:
        return (0.075, Vector((0, 1, 0)))
    if abs(co.x) > 0.84 and f_scoop(co) < 0.012:
        if 0.53 < co.y < 0.62: return (0.05, Vector((0, 1, 0)))
        if -0.64 < co.y < -0.55: return (0.07, Vector((0, -1, 0)))
    if abs(co.x) > 0.5 and abs(arch_f(co)) < 0.012:
        return (0.055, Vector((-1.0 if co.x > 0 else 1.0, 0, 0)))
    return None


MASTER = {}
KEEP = {}


def lamp_style(co):
    return (0.075 if co.y > 0 else 0.040, Vector((0, -1 if co.y > 0 else 1, 0)))


PANEL = dict()
GLASS = dict(gap=0.0, flange=False, offset=-0.0035)
FLAT = dict(gap=0.0, flange=False)
LOW_TABLE = {
    'body': ('body', 'paint', dict(tunnel=True)), 'bumper_F': ('bumper_F', 'paint', dict(tunnel=True)),
    'bumper_R': ('bumper_R', 'paint', dict(tunnel=True)), 'bonnet': ('bonnet', 'paint', PANEL), 'bootlid': ('bootlid', 'paint', PANEL),
    'door_FL': ('door_FL', 'paint', PANEL), 'door_FR': ('door_FR', 'paint', PANEL),
    'cowl': ('body', 'trim', dict(gap=0.0, flange=False, offset=-0.002)),
    'band': ('body', 'trim', dict(tunnel=True, offset=-0.004)),
    'lampglass': ('lamps_glass', 'lamp_glass', dict(flange=True, offset=-0.005, style=lamp_style, altmat='trim', altnode='lamps')),
    'flap': ('body', 'paint', PANEL),
}
GH_TABLE = {
    'body': ('body', 'paint', PANEL), 'glass': ('glass', 'glass', GLASS),
    'seal_body': ('body', 'trim', FLAT),
    'seal_FL': ('door_FL', 'trim', FLAT), 'seal_FR': ('door_FR', 'trim', FLAT),
    'up_FL': ('door_FL', 'paint', PANEL), 'up_FR': ('door_FR', 'paint', PANEL),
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
