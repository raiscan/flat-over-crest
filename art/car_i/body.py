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
    v, q = build_shell(D.low_wall, D.T_low, D.low_wall(np.ones(len(D.C0))), D.N0, D.low_fillet_r(), D.LI1, D.LI2,
                       Nw=46, Nfil=5, Nband=2, d_in=0.075)
    low = mesh_from('M_low', v, q, mirror=True)
    ensure_outward(low)
    v, q = build_shell(D.gh_wall, D.T_roof, D.GR3, D.GRN, D.GH_R, D.GI1, D.GI2, Nw=18, Nfil=6, Nband=2, d_in=0.10)
    gh = mesh_from('M_gh', v, q, mirror=True)
    ensure_outward(gh)
    return low, gh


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


# ---------------- labels ----------------
LN = ['body', 'bumper_F', 'bumper_R', 'bonnet', 'bootlid', 'door_FL', 'door_FR', 'door_RL', 'door_RR',
      'cowl', 'lampglass', 'hole', 'flap', 'glass', 'seal_body', 'seal_FL', 'seal_FR', 'seal_RL', 'seal_RR',
      'up_FL', 'up_FR', 'up_RL', 'up_RR', 'del']
L = {n: i for i, n in enumerate(LN)}

fl = float


def xb(y):
    return fl(D.side_x(y)) - 0.03 - 0.078


def zcut_f(x):                                   # the bonnet's front edge rides over the lamps like an angry brow
    return 0.653 + 0.196 * fl(softramp(abs(x) - 0.275, 0.03))


def f_bonnet(co):
    x = abs(co.x)
    a = x - xb(co.y)
    rear = (fl(D.gb_front(x)) + 0.065) - co.y
    front = (zcut_f(x) - co.z) if co.y > 1.7 else -1.0
    return rmax(a, max(rear, front), 0.022)


def f_cowl(co):
    x = abs(co.x)
    return max(x - xb(co.y), abs(co.y - (fl(D.gb_front(x)) + 0.02)) - 0.045)


TL = [(0.372, 0.944), (0.86, 0.944), (0.86, 0.768), (0.470, 0.768)]          # tail lamp: slanted inner edge
_ftl = rpoly_final(TL, 0.012)
BOOT = [(-1.0, 1.4), (0.672, 1.4), (0.672, 0.9585), (0.352, 0.9585), (0.470, 0.690), (-1.0, 0.690)]
_fboot = rpoly_final(BOOT, 0.018)


def f_boot(co):
    x = abs(co.x)
    front = co.y - (fl(D.gb_rear(x)) - 0.05)
    a = _fboot(x, co.z) if co.y < -1.9 else x - 0.672
    return rmax(a, front, 0.03)


FD = [(0.70, 0.352), (0.70, 1.2), (-0.218, 1.2), (-0.218, 0.352)]
_R = 0.462
RD = ([(-0.222, 0.352), (-0.222, 1.2), (-1.19, 1.2), (-1.19, 0.775)]
      + [(-D.YW + _R * math.cos(math.radians(t)), D.ZW + _R * math.sin(math.radians(t))) for t in (70, 55, 40, 25, 12)]
      + [(-0.823, 0.352)])
_ffd = rpoly_final(FD, 0.03)
_frd = rpoly_final(RD, 0.012)
HL = [(0.262, 0.5930), (0.262, 0.6260), (0.86, 0.7430), (0.86, 0.6130), (0.560, 0.5860)]     # a wedge: thin at the nose, deep at the wing
_fhl = rpoly_final(HL, 0.012)
GRL = [(0.056, 0.5890), (0.056, 0.6190), (0.236, 0.6360), (0.236, 0.5950)]                 # two slanted nostrils
_fgr = rpoly_final(GRL, 0.009)
INT = [(-0.528, 0.240), (-0.482, 0.503), (0.482, 0.503), (0.528, 0.240)]                   # the mouth
_fint = rpoly_final(INT, 0.030)
DL = [(0.646, 0.386)]
DLR = 0.092
FLAP = [(-1.87, 0.775), (-1.87, 0.885), (-1.735, 0.885), (-1.735, 0.775)]
_fflap = rpoly_final(FLAP, 0.022)


def f_headlamp(co):
    return max(_fhl(abs(co.x), co.z), 1.800 - co.y)


def f_grille(co):
    return _fgr(abs(co.x), co.z)


def f_holes(co):
    x = abs(co.x)
    d = _fint(co.x, co.z)
    for cx, cz in DL:
        d = min(d, math.hypot(x - cx, co.z - cz) - DLR)
    return d


def f_tail(co):
    x = abs(co.x)
    return max(_ftl(x, co.z), co.y + 1.985)


# hot air leaves through one big grille beside the middle and a small slot on the other side
VG = [(-0.375, 1.085), (-0.330, 1.420), (0.020, 1.420), (0.055, 1.085)]
VS = [(0.185, 1.090), (0.165, 1.205), (0.395, 1.270), (0.425, 1.150)]
_fvg = rpoly_final(VG, 0.022); _fvs = rpoly_final(VS, 0.018)


def f_vents(co):
    return min(_fvg(co.x, co.y), _fvs(co.x, co.y))


def f_front_open(co):
    """any opening in the nose that needs a dark tunnel behind it"""
    if co.y < 1.6:
        return 1.0
    return min(f_holes(co), f_grille(co))


# greenhouse windows
RAILZ = lambda y: fl(D.T_roof(D.roof_side(y), y))
ZB = lambda y: fl(D.z_sh(y)) + 0.016
_yAb = fl(D.GB3[D.GA1][1]) - 0.035
_yAt = fl(D.GR3[D.GA1][1]) - 0.04
_zAb = fl(D.z_sh(_yAb)); _zAt = RAILZ(_yAt)


def _aline(z):
    return _yAb + (_yAt - _yAb) * (z - _zAb) / (_zAt - _zAb)


YBP = -0.22
_zt = lambda y: RAILZ(y) - 0.052
_yCt = fl(D.GR3[D.GC0][1]) + 0.06
_yCb = -1.14


def _cline(z):
    z0 = ZB(_yCb); z1 = _zt(_yCt)
    return _yCb + (_yCt - _yCb) * (z - z0) / (z1 - z0)


FG = [(_aline(ZB(_yAb)), ZB(_yAb)), (_aline(_zt(_yAt)), _zt(_yAt)), (YBP + 0.035, _zt(YBP)), (YBP + 0.035, ZB(YBP))]
RG = [(YBP - 0.035, ZB(YBP)), (YBP - 0.035, _zt(YBP)), (_yCt, _zt(_yCt)), (_yCb, ZB(_yCb))]
FGX = [(_aline(0.5), 0.5), (_aline(_zt(_yAt)), _zt(_yAt)), (-0.6, _zt(-0.3)), (-0.6, 0.5)]
RGX = [(0.3, 0.5), (0.3, _zt(-0.2)), (_yCt, _zt(_yCt)), (_cline(0.5), 0.5)]
_ffg = rpoly_final(FG, 0.024); _frg = rpoly_final(RG, 0.03)
_ffgx = rpoly_final(FGX, 0.024); _frgx = rpoly_final(RGX, 0.03)
FRAME = 0.034


def f_up_front(co):
    return max(_ffgx(co.y, co.z) - FRAME, (YBP + 0.0015) - co.y)


def f_up_rear(co):
    return max(_frgx(co.y, co.z) - FRAME, co.y - (YBP - 0.0015))


def f_side_glass(co):
    return min(_ffg(co.y, co.z), _frg(co.y, co.z))


def _screen(co, i0, gb, gr, k, mb, mt):
    x = abs(co.x)
    xa0, za0 = fl(D.GB3[i0][0]) - 0.014, fl(D.GB3[i0][2])
    xa1, za1 = fl(D.GR3[i0][0]) - 0.014, fl(D.GR3[i0][2])
    xp = xa0 + (xa1 - xa0) * (co.z - za0) / (za1 - za0)
    zb = fl(D.T_low(x, gb(x))) - 0.012
    zt = fl(D.T_roof(x, gr(x)))
    return rmax(x - xp, max(zb + mb - co.z, co.z - (zt - mt)) * k, 0.04)


def f_windscreen(co):
    return _screen(co, D.GA0, D.gb_front, D.gr_front, 1.94, 0.020, 0.028)


def f_backlight(co):
    return _screen(co, D.GC1, D.gb_rear, D.gr_rear, 1.62, 0.022, 0.030)


def shift(f, d):
    return lambda co: f(co) - d


def refine(bm, corners, r=0.024):
    """finer faces round the corners of a panel, so that the cut there is round and not a chamfer"""
    es = set()
    for fa in bm.faces:
        c = fa.calc_center_median()
        if any(ok(c) and math.hypot(p(c)[0] - a, p(c)[1] - b) < r for ok, p, a, b in corners): es.update(fa.edges)
    bmesh.ops.subdivide_edges(bm, edges=list(es), cuts=1, use_grid_fill=True)


def label_low(bm, lab):
    # arches
    P = lambda fn: [fa for fa in bm.faces if fn(fa.calc_center_median())]
    cut_iso(bm, arch_f, P(lambda c: abs(c.x) > 0.45 and abs(abs(c.y) - D.YW) < 0.6))
    bmesh.ops.delete(bm, geom=P(lambda c: abs(c.x) > 0.45 and arch_f(c) < 0), context='FACES')
    # hidden deck under the glasshouse
    foot = [(fl(p[0]), fl(p[1])) for p in D.GB] + [(-fl(p[0]), fl(p[1])) for p in D.GB[::-1]]
    dele = [fa for fa in bm.faces if all(sd_poly(v.co.x, v.co.y, foot) < -0.02 for v in fa.verts) and fa.normal.z > 0.3]
    bmesh.ops.delete(bm, geom=dele, context='FACES')
    back = lambda c: c.y < -1.9; nose = lambda c: c.y > 1.75; xz = lambda c: (abs(c.x), c.z)
    refine(bm, [(back, xz, a, b) for a, b in TL[:1] + TL[3:] + [(0.672, 0.9585), (0.470, 0.690)]] + [(nose, xz, a, b) for a, b in HL[:2]] + [(lambda c: c.x > 0.6 and c.y < -1.5, lambda c: (c.y, c.z), a, b) for a, b in FLAP])
    cut_label(bm, lab, lambda co: co.z - 0.570, lambda c, n: c.y > 1.30, L['bumper_F'])
    cut_label(bm, lab, lambda co: co.z - 0.658, lambda c, n: c.y < -1.30, L['bumper_R'])
    cut_label(bm, lab, f_bonnet, lambda c, n: c.y > 0.5 and c.z > 0.6 and (n.z > 0.3 or c.y > 1.85), L['bonnet'], over={L['body']})
    cut_label(bm, lab, f_cowl, lambda c, n: 0.4 < c.y < 1.1 and n.z > 0.5, L['cowl'], over={L['body']})
    cut_label(bm, lab, lambda co: _ffd(co.y, co.z), lambda c, n: abs(c.x) > 0.55 and c.z > 0.3 and -0.4 < c.y < 0.9,
              lambda c: L['door_FR'] if c.x > 0 else L['door_FL'], over={L['body']})
    cut_label(bm, lab, lambda co: _frd(co.y, co.z), lambda c, n: abs(c.x) > 0.55 and c.z > 0.3 and -1.4 < c.y < 0.0,
              lambda c: L['door_RR'] if c.x > 0 else L['door_RL'], over={L['body']})
    cut_label(bm, lab, f_boot, lambda c, n: c.y < -1.3 and c.z > 0.6 and (n.z > 0.3 or c.y < -1.95), L['bootlid'], over={L['body']})
    cut_label(bm, lab, f_headlamp, lambda c, n: c.y > 1.5 and 0.565 < c.z < 0.77, L['lampglass'], over={L['body']})
    es = {e for fa in P(lambda c: c.y > 1.9 and 0.040 < abs(c.x) < 0.255 and 0.575 < c.z < 0.650) for e in fa.edges}
    bmesh.ops.subdivide_edges(bm, edges=list(es), cuts=1, use_grid_fill=True)                 # finer there: crisp corners for the nostrils
    cut_label(bm, lab, f_grille, lambda c, n: c.y > 1.8 and 0.5 < c.z < 0.72, L['hole'], over={L['body']})
    cut_label(bm, lab, f_holes, lambda c, n: c.y > 1.6 and c.z < 0.562, L['hole'], over={L['bumper_F']})
    cut_label(bm, lab, f_tail, lambda c, n: c.y < -1.6 and 0.6 < c.z < 0.97 and n.z < 0.6, L['lampglass'], over={L['body'], L['bootlid']})
    cut_label(bm, lab, lambda co: _fflap(co.y, co.z), lambda c, n: c.x > 0.6 and c.y < -1.5, L['flap'], over={L['body']})
    cut_label(bm, lab, f_vents, lambda c, n: 0.9 < c.y < 1.6 and n.z > 0.5 and abs(c.x) < 0.5, L['hole'], over={L['bonnet']})
    bmesh.ops.delete(bm, geom=[fa for fa in bm.faces if fa[lab] == L['hole']], context='FACES')


def label_gh(bm, lab):
    side = lambda c, n: abs(c.x) > 0.40 and c.z < 1.375 and -1.45 < c.y < 0.75
    cut_label(bm, lab, f_up_front, side, lambda c: L['up_FR'] if c.x > 0 else L['up_FL'])
    cut_label(bm, lab, f_up_rear, side, lambda c: L['up_RR'] if c.x > 0 else L['up_RL'], over={L['body']})
    SW = 0.013
    def seal_lab(c):
        if c.y > YBP:
            return L['seal_FR'] if c.x > 0 else L['seal_FL']
        return L['seal_RR'] if c.x > 0 else L['seal_RL']
    cut_label(bm, lab, shift(f_side_glass, SW), side, seal_lab)
    cut_label(bm, lab, f_side_glass, side, L['glass'])
    front = lambda c, n: c.y > -0.3 and c.z > 0.8
    cut_label(bm, lab, shift(f_windscreen, 0.016), front, L['seal_body'], over={L['body']})
    cut_label(bm, lab, f_windscreen, front, L['glass'], over={L['seal_body']})
    rear = lambda c, n: c.y < -0.6 and c.z > 0.8
    cut_label(bm, lab, shift(f_backlight, 0.016), rear, L['seal_body'], over={L['body']})
    cut_label(bm, lab, f_backlight, rear, L['glass'], over={L['seal_body']})


def finish(bm, mb, mat, name, gap=0.0042, flange=True, depth=0.012, offset=0.0, style=None, altmat='trim'):
    """Give a labelled panel its shut-line inset, rolled flange and master normals. Returns a mesh."""
    cn = bm.verts.layers.float_vector.get('cn') or bm.verts.layers.float_vector.new('cn')
    # paint anchors: hidden returns take the livery colour of the visible edge they hang from
    anc = bm.verts.layers.float_vector.get('anc') or bm.verts.layers.float_vector.new('anc')
    ancn = bm.verts.layers.float_vector.get('ancn') or bm.verts.layers.float_vector.new('ancn')
    if gap > 0: bmesh.ops.remove_doubles(bm, verts=[v for v in bm.verts if v.is_boundary], dist=0.0015)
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
            push = {}                                   # points close behind the edge make way first, or the edge would run over them and fold
            for v, d in inw.items():
                dn = d.normalized()
                for w in {w for fa in v.link_faces for w in fa.verts if w not in inw}:
                    q = w.co - v.co; r = q.dot(dn)
                    if abs((q - dn * r).length) > 0.030 or r > 4 * gap: continue
                    s = gap * (1 - max(r, 0.0) / (4 * gap)) + max(0.0, 0.0006 - r)
                    if w not in push or s > push[w].length: push[w] = dn * s
            for w, d in push.items(): w.co += d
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
                elif mat == 'paint' and not (abs(a.co.x) > 0.6 and arch_f(a.co) < 0.012):      # the depth of a shut line is dark: it reads as a gap from far away
                    f2.material_index = 1
    if offset:
        for v in orig:
            v.co += Vector(v[cn]) * offset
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
    if co.z > 0.8 and co.y > 0.9 and abs(co.x) < 0.5 and f_vents(co) < 0.006:
        return (0.030, Vector((0, 0, -1)))
    if f_front_open(co) < 0.006:
        return (0.07, Vector((0, -1, 0)))
    if abs(co.x) > 0.5 and abs(arch_f(co)) < 0.012:
        return (0.045, Vector((-1.0 if co.x > 0 else 1.0, 0, 0)))
    return None


MASTER = {}
KEEP = {}


def lamp_style(co):
    return (0.055, Vector((0, -1 if co.y > 0 else 1, 0)))


PANEL = dict()
GLASS = dict(gap=0.0, flange=False, offset=-0.0035)
FLAT = dict(gap=0.0, flange=False)
LOW_TABLE = {
    'body': ('body', 'paint', dict(tunnel=True)), 'bumper_F': ('bumper_F', 'paint', dict(tunnel=True)),
    'bumper_R': ('bumper_R', 'paint', dict(tunnel=True)), 'bonnet': ('bonnet', 'paint', dict(tunnel=True)), 'bootlid': ('bootlid', 'paint', PANEL),
    'door_FL': ('door_FL', 'paint', PANEL), 'door_FR': ('door_FR', 'paint', PANEL),
    'door_RL': ('door_RL', 'paint', dict(tunnel=True)), 'door_RR': ('door_RR', 'paint', dict(tunnel=True)),
    'cowl': ('body', 'trim', dict(gap=0.0, flange=False, offset=-0.002)),
    'lampglass': ('lamps_glass', 'lamp_glass', dict(gap=0.0012, flange=True, style=lamp_style, altmat='lamp_reflector', altnode='lamps')),
    'flap': ('body', 'paint', PANEL),
}
GH_TABLE = {
    'body': ('body', 'paint', PANEL), 'glass': ('glass', 'glass', GLASS),
    'seal_body': ('body', 'trim', FLAT),
    'seal_FL': ('door_FL', 'trim', FLAT), 'seal_FR': ('door_FR', 'trim', FLAT),
    'seal_RL': ('door_RL', 'trim', FLAT), 'seal_RR': ('door_RR', 'trim', FLAT),
    'up_FL': ('door_FL', 'paint', PANEL), 'up_FR': ('door_FR', 'paint', PANEL),
    'up_RL': ('door_RL', 'paint', PANEL), 'up_RR': ('door_RR', 'paint', PANEL),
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
