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
    # rows of the wall: closer together where the profile bends (sill step, bumper shelf)
    t = np.linspace(0, 1, 600); w = 1 + 1.5 * np.exp(-((t - 0.20) / 0.06) ** 2) + 1.1 * np.exp(-((t - 0.80) / 0.10) ** 2) + 0.7 * np.exp(-((t - 0.52) / 0.05) ** 2)
    c = np.concatenate([[0], np.cumsum((w[1:] + w[:-1]) / 2)]); c /= c[-1]
    wd = np.interp(np.linspace(0, 1, 41)[:-1], c, t)
    v, q = build_shell(D.low_wall, D.T_low, D.low_wall(np.ones(len(D.C0))), D.N0, D.low_fillet_r(), D.LI1, D.LI2,
                       Nw=40, Nfil=8, Nband=3, d_in=0.16, wdist=wd)
    low = mesh_from('M_low', v, q, mirror=True)
    ensure_outward(low)
    v, q = build_shell(D.gh_wall, D.T_roof, D.GR3, D.GRN, D.GH_R, D.GI1, D.GI2, Nw=18, Nfil=6, Nband=2, d_in=0.13)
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
LN = ['body', 'bumper_F', 'bumper_R', 'bonnet', 'bootlid', 'door_FL', 'door_FR',
      'cowl', 'lampglass', 'hole', 'flap', 'glass', 'seal_body', 'del']
L = {n: i for i, n in enumerate(LN)}

fl = float


def xb(y):
    return fl(D.side_x(y)) - 0.138


def zcut_f(x):
    return 0.679 - 0.006 * (x / 0.75) ** 2


def f_bonnet(co):
    x = abs(co.x)
    a = x - xb(co.y)
    rear = (fl(D.gb_front(x)) + 0.065) - co.y
    front = (zcut_f(x) - co.z) if co.y > 1.7 else -1.0
    return rmax(a, max(rear, front), 0.045)


def f_cowl(co):
    x = abs(co.x)
    return max(x - xb(co.y), abs(co.y - (fl(D.gb_front(x)) + 0.02)) - 0.045)


def f_boot(co):
    x = abs(co.x)
    wide = rmax(x - 0.655, 0.8745 - co.z, 0.030); slim = rmax(x - 0.372, 0.662 - co.z, 0.030)      # the whole deck, and the piece between the lamps
    return rmax(-rmax(-wide, -slim, 0.018), co.y - (fl(D.gb_rear(x)) - 0.05), 0.030)


def cone2(px, pz, A, B):
    """distance to a capsule whose radius runs from A[2] to B[2]"""
    ex, ez = B[0] - A[0], B[1] - A[1]
    t = max(0.0, min(1.0, ((px - A[0]) * ex + (pz - A[1]) * ez) / (ex * ex + ez * ez)))
    return math.hypot(px - A[0] - ex * t, pz - A[1] - ez * t) - (A[2] + (B[2] - A[2]) * t)


YDF, YDR = 0.655, -0.590       # door, front and rear edge
FD = [(YDF - 0.01, 0.345), (YDF + 0.018, 0.62), (YDF, 1.2), (YDR, 1.2), (YDR, 0.74), (YDR + 0.035, 0.345)]
_ffd = rpoly_final(FD, 0.045)
HLA, HLB = (0.372, 0.6335, 0.0465), (0.800, 0.6500, 0.0350)     # headlamp: round inner end, slim outer end
GRA, GRB = (-0.245, 0.6335, 0.0285), (0.245, 0.6335, 0.0285)    # grille: a slot with round ends
INT = [(-0.315, 0.236), (-0.255, 0.418), (0.255, 0.418), (0.315, 0.236)]
_fint = rpoly_final(INT, 0.040)
DL = [(0.498, 0.392)]
DLR = 0.117
SLA, SLB = (0.700, 0.335, 0.019), (0.700, 0.450, 0.019)         # slim air slot outboard of the big lamps
TLA, TLB = (0.448, 0.8020, 0.0570), (0.830, 0.8160, 0.0450)     # tail lamp, the same shape again
FLAPC = (-1.800, 0.835, 0.060)
RSA, RSB = (0.520, 0.405, 0.021), (0.715, 0.412, 0.021)         # the same slot lying down in the corners of the rear bumper


def f_headlamp(co):
    return rmax(cone2(abs(co.x), co.z, HLA, HLB), 1.795 - co.y, 0.02)


def f_grille(co):
    return cone2(co.x, co.z, GRA, GRB)


def f_holes(co):
    x = abs(co.x)
    d = _fint(co.x, co.z)
    for cx, cz in DL:
        d = min(d, math.hypot(x - cx, co.z - cz) - DLR)
    return min(d, cone2(x, co.z, SLA, SLB))


def f_tail(co):
    x = abs(co.x)
    return rmax(cone2(x, co.z, TLA, TLB), co.y + 1.905, 0.02)


def f_rear_slot(co):
    return cone2(abs(co.x), co.z, RSA, RSB)


def f_front_open(co):
    """any opening in the nose that needs a dark tunnel behind it"""
    if co.y < -1.6:
        return f_rear_slot(co)
    if co.y < 1.6:
        return 1.0
    return min(f_holes(co), f_grille(co))


# greenhouse windows
RAILZ = lambda y: fl(D.T_roof(D.roof_side(y), y))
ZB = lambda y: fl(D.z_sh(y)) + 0.016
AM = 0.016                      # from the end of the pillar's curve to the side glass
_yAb = fl(D.GB3[D.GA1][1]) - AM
_yAt = fl(D.GR3[D.GA1][1]) - AM - 0.005
_zAb = fl(D.z_sh(_yAb)); _zAt = RAILZ(_yAt)


def _aline(z):
    return _yAb + (_yAt - _yAb) * (z - _zAb) / (_zAt - _zAb)


YBP = -0.548
_zt = lambda y: RAILZ(y) - 0.056
_yCt = -0.955
_yCb = -1.190


def _cline(z):
    z0 = ZB(_yCb); z1 = _zt(_yCt)
    return _yCb + (_yCt - _yCb) * (z - z0) / (z1 - z0)


FG = [(_aline(ZB(_yAb)), ZB(_yAb)), (_aline(_zt(_yAt)), _zt(_yAt)), (-0.20, _zt(-0.20)), (YBP + 0.030, _zt(YBP)), (YBP + 0.030, ZB(YBP))]
RG = [(YBP - 0.030, ZB(YBP)), (YBP - 0.030, _zt(YBP)), (-0.75, _zt(-0.75)), (_yCt, _zt(_yCt)), (_yCb, ZB(_yCb))]
BP = [(YBP + 0.045, ZB(YBP)), (YBP + 0.045, _zt(YBP)), (YBP - 0.045, _zt(YBP)), (YBP - 0.045, ZB(YBP))]
_ffg = rpoly_final(FG, 0.030); _frg = rpoly_final(RG, 0.045); _fbp = rpoly_final(BP, 0.003)


def f_side_glass(co):
    return min(_ffg(co.y, co.z), _frg(co.y, co.z))


def f_side_black(co):
    """glass, its rubber and the black pillar behind the doors: one dark band"""
    return min(f_side_glass(co) - 0.013, _fbp(co.y, co.z) - 0.013)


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


def label_low(bm, lab):
    # arches
    P = lambda fn: [fa for fa in bm.faces if fn(fa.calc_center_median())]
    cut_iso(bm, arch_f, P(lambda c: abs(c.x) > 0.45 and abs(abs(c.y) - D.YW) < 0.6))
    bmesh.ops.delete(bm, geom=P(lambda c: abs(c.x) > 0.45 and arch_f(c) < 0), context='FACES')
    # hidden deck under the glasshouse
    foot = [(fl(p[0]), fl(p[1])) for p in D.GB] + [(-fl(p[0]), fl(p[1])) for p in D.GB[::-1]]
    dele = [fa for fa in bm.faces if all(sd_poly(v.co.x, v.co.y, foot) < -0.02 for v in fa.verts) and fa.normal.z > 0.3]
    bmesh.ops.delete(bm, geom=dele, context='FACES')
    cut_label(bm, lab, lambda co: co.z - 0.582, lambda c, n: c.y > 1.30, L['bumper_F'])
    cut_label(bm, lab, lambda co: co.z - 0.625, lambda c, n: c.y < -1.30, L['bumper_R'])
    cut_label(bm, lab, f_bonnet, lambda c, n: c.y > 0.5 and c.z > 0.6 and (n.z > 0.3 or c.y > 1.85), L['bonnet'], over={L['body']})
    cut_label(bm, lab, f_cowl, lambda c, n: 0.4 < c.y < 1.1 and n.z > 0.5, L['cowl'], over={L['body']})
    cut_label(bm, lab, lambda co: _ffd(co.y, co.z), lambda c, n: abs(c.x) > 0.55 and c.z > 0.3 and -0.85 < c.y < 0.9,
              lambda c: L['door_FR'] if c.x > 0 else L['door_FL'], over={L['body']})
    cut_label(bm, lab, f_boot, lambda c, n: c.y < -1.3 and c.z > 0.6 and (n.z > 0.3 or c.y < -1.95), L['bootlid'], over={L['body']})
    cut_label(bm, lab, f_headlamp, lambda c, n: c.y > 1.5 and 0.5 < c.z < 0.72, L['lampglass'], over={L['body'], L['bonnet']})
    cut_label(bm, lab, f_grille, lambda c, n: c.y > 1.8 and 0.5 < c.z < 0.72, L['hole'], over={L['body']})
    cut_label(bm, lab, f_holes, lambda c, n: c.y > 1.6 and c.z < 0.582, L['hole'], over={L['bumper_F']})
    cut_label(bm, lab, f_rear_slot, lambda c, n: c.y < -1.6 and c.z < 0.56, L['hole'], over={L['bumper_R']})
    cut_label(bm, lab, f_tail, lambda c, n: c.y < -1.6 and 0.6 < c.z < 0.95 and n.z < 0.6, L['lampglass'], over={L['body'], L['bootlid']})
    cut_label(bm, lab, lambda co: math.hypot(co.y - FLAPC[0], co.z - FLAPC[1]) - FLAPC[2], lambda c, n: c.x > 0.6 and c.y < -1.5, L['flap'], over={L['body']})
    bmesh.ops.delete(bm, geom=[fa for fa in bm.faces if fa[lab] == L['hole']], context='FACES')


def label_gh(bm, lab):
    side = lambda c, n: abs(c.x) > 0.40 and c.z < 1.36 and -1.45 < c.y < 0.75
    cut_label(bm, lab, f_side_black, side, L['seal_body'])
    cut_label(bm, lab, f_side_glass, side, L['glass'])
    front = lambda c, n: c.y > -0.3 and c.z > 0.8
    cut_label(bm, lab, shift(f_windscreen, 0.016), front, L['seal_body'], over={L['body']})
    cut_label(bm, lab, f_windscreen, front, L['glass'], over={L['seal_body']})
    rear = lambda c, n: c.y < -0.6 and c.z > 0.8
    cut_label(bm, lab, shift(f_backlight, 0.016), rear, L['seal_body'], over={L['body']})
    cut_label(bm, lab, f_backlight, rear, L['glass'], over={L['seal_body']})


def finish(bm, mb, mat, name, gap=0.0035, flange=True, depth=0.012, offset=0.0, style=None, altmat='trim'):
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
    if f_front_open(co) < 0.006:
        return (0.07, Vector((0, -1 if co.y > 0 else 1, 0)))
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
    'bumper_R': ('bumper_R', 'paint', dict(tunnel=True)), 'bonnet': ('bonnet', 'paint', PANEL), 'bootlid': ('bootlid', 'paint', PANEL),
    'door_FL': ('door_FL', 'paint', PANEL), 'door_FR': ('door_FR', 'paint', PANEL),
    'cowl': ('body', 'trim', dict(gap=0.0, flange=False, offset=-0.002)),
    'lampglass': ('lamps_glass', 'lamp_glass', dict(gap=0.0012, flange=True, style=lamp_style, altmat='lamp_reflector', altnode='lamps')),
    'flap': ('body', 'paint', PANEL),
}
GH_TABLE = {
    'body': ('body', 'paint', PANEL), 'glass': ('glass', 'glass', GLASS),
    'seal_body': ('body', 'trim', FLAT),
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
