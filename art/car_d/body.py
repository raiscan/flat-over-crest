"""Body: master surfaces -> labelled panels -> finished parts with shut lines. Parts are (mesh, node)."""
import bpy, bmesh, sys, os, math
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
import design as D
import masters
from common import *

PARTS = {}      # node name -> list of mesh datablocks (each with materials + 'cn' vertex attribute)
MASTER = {}
KEEP = {}
fl = float


def add_part(node, me):
    PARTS.setdefault(node, []).append(me)


def flat_bvh(ob):
    """BVH + vertex normals weighted by face area, so that the planes stay plane right up to their rolled edges."""
    me = ob.data
    vs = [v.co.copy() for v in me.vertices]
    ns = [Vector((0, 0, 0)) for _ in vs]
    polys = [tuple(p.vertices) for p in me.polygons]
    for p in me.polygons:
        for i in p.vertices:
            ns[i] += p.normal * p.area
    ns = [n.normalized() if n.length > 1e-12 else Vector((0, 0, 1)) for n in ns]
    return BVHTree.FromPolygons(vs, polys, all_triangles=False), vs, ns, polys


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
        if pred(c, fa.normal) and inside(f, fa) and (over is None or fa[lab] in over):
            fa[lab] = label if not callable(label) else label(c)
            n += 1
    return n



# ---------------- labels ----------------
LN = ['body', 'bumper_F', 'bumper_R', 'bonnet', 'bootlid', 'door_FL', 'door_FR', 'cowl', 'lampglass', 'hole', 'flap', 'glass', 'seal_body', 'seal_FL', 'seal_FR',
      'up_FL', 'up_FR', 'band', 'del', 'glass_FL', 'glass_FR']
L = {n: i for i, n in enumerate(LN)}
REG = 'reg'
Y1 = np.linspace(-2.2, 2.2, 441)


def tabf(T):
    """fast scalar lookup of a feature line"""
    v = np.asarray(T(Y1), float)
    v0, dy = Y1[0], Y1[1] - Y1[0]; n = len(Y1) - 2
    def f(y):
        t = (y - v0) / dy; i = min(max(int(t), 0), n); t -= i
        return v[i] + (v[i + 1] - v[i]) * t
    return f


c1x, c2x, c3x, c4x = [tabf(D.C_X[k]) for k in (1, 2, 3, 4)]
c3z, c4z = tabf(D.C_Z[3]), tabf(D.C_Z[4])
w4z, w1z = tabf(D.W4Z), tabf(D.W1Z)
g2x, g2z = tabf(D.G_X[2]), tabf(D.G_Z[2])
_nx = [fl(D.C_X[k](D.C_YF[k])) for k in range(5)]
nose_y = lambda x: fl(np.interp(abs(x), _nx, D.C_YF))
SCREEN = [None, None]        # x, y of the windscreen foot, filled in from the canopy


def foot_y(x):
    return fl(np.interp(abs(x), SCREEN[0], SCREEN[1]))


def f_bonnet(co):
    x = abs(co.x)
    return rmax(x - c1x(co.y) - 0.030, max(co.y - nose_y(x) + 0.050, foot_y(x) + 0.070 - co.y), 0.012)


def f_cowl(co):
    x = abs(co.x)
    return max(co.y - foot_y(x) - 0.066, foot_y(x) - 0.10 - co.y, x - 0.775)


HEAD = [(.470, 2.074), (.650, 1.982), (.775, 1.888), (.832, 1.790), (.726, 1.588), (.606, 1.800)]      # plan view (x, y)
_fhead = rpoly_final(HEAD, 0.010)
MID = [(-.335, .268), (-.385, .350), (-.330, .432), (.330, .432), (.385, .350), (.335, .268)]              # (x, z)
OUT = [(.470, .278), (.435, .352), (.480, .430), (.690, .428), (.795, .392), (.765, .322), (.700, .290)]
_fmid = rpoly_final(MID, 0.012); _fout = rpoly_final(OUT, 0.012)
DOOR = [(.795, .245), (.835, .560), (.800, .800), (.60, 1.40), (-.70, 1.40), (-.635, .860), (-.520, .245)]     # (y, z)
_fdoor = rpoly_final(DOOR, 0.022)
SG = [(.675, .868), (.075, 1.082), (-.520, 1.122), (-.665, 1.000), (-.575, .893)]                           # side glass (y, z)
_fsg = rpoly_final(SG, 0.012)
GILL = [(-.765, .945), (-.790, 1.030), (-1.000, 1.045), (-1.330, 1.000), (-1.215, .962)]                      # upper intake behind the window
_fgill = rpoly_final(GILL, 0.010)
LID = [(-.445, -.80), (-.445, -1.60), (-.38, -1.905), (.38, -1.905), (.445, -1.60), (.445, -.80), (.33, -.735), (-.33, -.735)]
_flid = rpoly_final(LID, 0.014)
BAY = [(-.385, -.860), (-.385, -1.560), (-.32, -1.80), (.32, -1.80), (.385, -1.560), (.385, -.860), (.290, -.800), (-.290, -.800)]
_fbay = rpoly_final(BAY, 0.012)
DIFF = [(-.60, .30), (-.66, .43), (-.52, .500), (-.285, .618), (.285, .618), (.52, .500), (.66, .43), (.60, .30)]
_fdiff = rpoly_final(DIFF, 0.012)
FUEL = [(-1.700 + .040 * math.cos(math.radians(a)), .890 + .036 * math.sin(math.radians(a))) for a in range(0, 360, 60)]
_ffuel = rpoly_final(FUEL, 0.004)


def f_nose_holes(co):
    return min(_fmid(co.x, co.z), _fout(abs(co.x), co.z))


def f_side_intake(co):
    ye = fl(D.intake_y(co.z))
    return rmax(abs(co.y - ye - 0.012) - 0.068, max(co.z - w4z(co.y) + 0.012, w1z(co.y) + 0.012 - co.z), 0.010)


def f_screen(co):
    x = abs(co.x)
    return rmax(x - g2x(co.y) + 0.040, max(co.y - foot_y(x) + 0.030, 0.150 - co.y), 0.030)


def shift(f, d):
    return lambda co: f(co) - d


def inside(f, fa):
    """Which side of the line a face lies on, judged by all its corners: the centre alone goes wrong at the corners of an outline."""
    return sum(max(-.02, min(.02, f(v.co))) for v in fa.verts) < 0


def label_low(bm, lab):
    P = lambda fn: [fa for fa in bm.faces if fn(fa.calc_center_median())]
    rg = bm.faces.layers.int.get(REG)
    cut_iso(bm, arch_f, P(lambda c: abs(c.x) > 0.80 and abs(abs(c.y) - D.YW) < 0.6 and c.z < 0.85))
    bmesh.ops.delete(bm, geom=P(lambda c: abs(c.x) > 0.80 and arch_f(c) < 0), context='FACES')
    # nothing under the canopy: cabin and engine bay are open
    foot = [(x, y - 0.02) for x, y in zip(SCREEN[0], SCREEN[1])] + [(fl(D.G_X[3](y)) - 0.01, y) for y in np.linspace(.76, -1.90, 24)] + [(0, -1.90)]
    foot = foot + [(-a, b) for a, b in foot[::-1]]
    ff = lambda co: sd_poly(co.x, co.y, foot) + 0.016
    cut_iso(bm, ff, [fa for fa in bm.faces if fa[rg] == 1 and abs(ff(fa.calc_center_median())) < 0.10])
    bm.normal_update()
    bmesh.ops.delete(bm, geom=[fa for fa in bm.faces if fa[rg] == 1 and ff(fa.calc_center_median()) < 0], context='FACES')
    R = {}
    def reg(*k):
        return lambda c, n: True
    def cl(f, faces_pred, label, over=None):
        bm.normal_update()
        fs = [fa for fa in bm.faces if faces_pred(fa, fa.calc_center_median())]
        cut_iso(bm, f, fs)
        bm.normal_update()
        for fa in bm.faces:
            c = fa.calc_center_median()
            if faces_pred(fa, c) and inside(f, fa) and (over is None or fa[lab] in over):
                fa[lab] = label(c) if callable(label) else label
    body = {L['body']}
    # front bumper: the whole blade, nose edge included
    cl(lambda co: nose_y(co.x) - 0.045 - co.y, lambda f, c: c.y > 1.5 and (f[rg] == 1 or f[rg] == 3 and c.z > .4), L['bumper_F'], body)
    for fa in bm.faces:
        if fa[rg] == 3:
            fa[lab] = L['bumper_F']
    cl(lambda co: co.z - 0.470 + (1.90 - co.y) * 0.02, lambda f, c: f[rg] == 2 and c.y > 1.4, L['bumper_F'], body)
    cl(f_bonnet, lambda f, c: f[rg] == 1 and c.y > 0.7 and abs(c.x) < 0.8, L['bonnet'], body)
    cl(f_cowl, lambda f, c: f[rg] == 1 and 0.6 < c.y < 1.4 and abs(c.x) < 0.9, L['cowl'], body)
    cl(lambda co: _fhead(abs(co.x), co.y), lambda f, c: f[rg] == 1 and c.y > 1.45 and abs(c.x) > 0.4, L['lampglass'], body)
    cl(f_nose_holes, lambda f, c: f[rg] == 3, L['hole'], None)
    cl(lambda co: _fdoor(co.y, co.z), lambda f, c: (f[rg] == 2 or f[rg] == 1 and abs(c.x) > 0.68) and -0.85 < c.y < 0.95, lambda c: L['door_FR'] if c.x > 0 else L['door_FL'], body)
    cl(f_side_intake, lambda f, c: f[rg] == 2 and -1.15 < c.y < -0.6, L['hole'], None)
    # tail
    cl(lambda co: co.z - w1z(max(co.y, -2.07)) - 0.004, lambda f, c: f[rg] == 2 and c.y < -1.4, L['bumper_R'], body)
    cl(lambda co: co.z - 0.650, lambda f, c: f[rg] == 4, L['bumper_R'], body)
    cl(lambda co: max(co.z - 0.893 + 0.19 * max(0.0, abs(co.x) - 0.62), 0.664 - co.z, abs(co.x) - 0.835), lambda f, c: f[rg] == 4, L['band'], body)
    cl(lambda co: _fdiff(co.x, co.z), lambda f, c: f[rg] == 4 and c.z < 0.62, L['hole'], None)
    cl(lambda co: _ffuel(co.y, co.z), lambda f, c: f[rg] == 2 and c.x > 0 and -1.9 < c.y < -1.5 and c.z > .8, L['flap'], body)
    bmesh.ops.delete(bm, geom=[fa for fa in bm.faces if fa[lab] == L['hole']], context='FACES')


def label_gh(bm, lab):
    rg = bm.faces.layers.int.get(REG)
    side = lambda c, n: abs(c.x) > 0.5
    def cl(f, faces_pred, label, over=None):
        bm.normal_update()
        cut_iso(bm, f, [fa for fa in bm.faces if faces_pred(fa, fa.calc_center_median())])
        bm.normal_update()
        for fa in bm.faces:
            c = fa.calc_center_median()
            if faces_pred(fa, c) and inside(f, fa) and (over is None or fa[lab] in over):
                fa[lab] = label(c) if callable(label) else label
    body = {L['body']}
    sd = lambda f, c: f[rg] == 2
    tp = lambda f, c: f[rg] == 1
    cl(lambda co: max(_fdoor(co.y, co.z), co.z - g2z(co.y) + 0.014), lambda f, c: sd(f, c) and -0.9 < c.y < 0.95, lambda c: L['up_FR'] if c.x > 0 else L['up_FL'], body)
    fs = lambda co: _fsg(co.y, co.z)
    cl(shift(fs, 0.012), lambda f, c: sd(f, c) and -0.8 < c.y < 0.8, lambda c: L['seal_FR'] if c.x > 0 else L['seal_FL'])
    cl(fs, lambda f, c: sd(f, c) and -0.8 < c.y < 0.8, lambda c: L['glass_FR'] if c.x > 0 else L['glass_FL'])        # the side windows go up with the doors
    cl(lambda co: _fgill(co.y, co.z), lambda f, c: sd(f, c) and -1.45 < c.y < -0.65, L['hole'], body)
    cl(shift(f_screen, 0.022), lambda f, c: tp(f, c) and c.y > 0.0, L['seal_body'], body)
    cl(f_screen, lambda f, c: tp(f, c) and c.y > 0.0, L['glass'], {L['seal_body']})
    cl(lambda co: _flid(co.x, co.y), lambda f, c: tp(f, c) and c.y < -0.6, L['bootlid'], body)
    cl(lambda co: _fbay(co.x, co.y), lambda f, c: tp(f, c) and c.y < -0.6, L['hole'], {L['bootlid']})
    bmesh.ops.delete(bm, geom=[fa for fa in bm.faces if fa[lab] == L['hole']], context='FACES')


def finish(bm, mb, mat, name, gap=0.0035, flange=True, depth=0.012, offset=0.0, style=None, altmat='trim'):
    """Give a labelled panel its shut-line inset, rolled flange and master normals. Returns a mesh."""
    cn = bm.verts.layers.float_vector.get('cn') or bm.verts.layers.float_vector.new('cn')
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



def low_style(co):
    ax = abs(co.x)
    if co.y > 1.85 and f_nose_holes(co) < 0.006:
        return (0.060, Vector((0, -1, 0)))
    if co.y < -2.0 and _fdiff(co.x, co.z) < 0.006:
        return (0.050, Vector((0, 1, 0)))
    if ax > 0.80 and abs(arch_f(co)) < 0.012:
        return (0.050, Vector((-1.0 if co.x > 0 else 1.0, 0, 0)))
    if ax > 0.6 and -1.2 < co.y < -0.6 and f_side_intake(co) < 0.006:
        return (0.055, Vector((-0.8 if co.x > 0 else 0.8, -0.6, 0)))
    return None


def gh_style(co):
    if -1.4 < co.y < -0.7 and abs(co.x) > 0.5 and _fgill(co.y, co.z) < 0.006:
        return (0.040, Vector((-1.0 if co.x > 0 else 1.0, 0, 0)))
    return None


def lamp_style(co):
    return (0.050, Vector((0, -0.25, -0.97)))


PANEL = dict()
GLASS = dict(gap=0.0, flange=False, offset=-0.0030)
FLAT = dict(gap=0.0, flange=False)
LOW_TABLE = {
    'body': ('body', 'paint', dict(tunnel=True)), 'bumper_F': ('bumper_F', 'paint', dict(tunnel=True)), 'bumper_R': ('bumper_R', 'paint', dict(tunnel=True)),
    'bonnet': ('bonnet', 'paint', PANEL), 'door_FL': ('door_FL', 'paint', PANEL), 'door_FR': ('door_FR', 'paint', PANEL),
    'cowl': ('body', 'trim', dict(gap=0.0, flange=False, offset=-0.003)),
    'band': ('body', 'trim', dict(gap=0.0, flange=False)),
    'lampglass': ('lamps_glass', 'lamp_glass', dict(gap=0.0015, flange=True, style=lamp_style, altmat='trim', altnode='lamps')),
    'flap': ('body', 'paint', PANEL),
}
GH_TABLE = {
    'body': ('body', 'paint', dict(tunnel=True)), 'glass': ('glass', 'glass', GLASS), 'glass_FL': ('door_FL', 'glass', GLASS), 'glass_FR': ('door_FR', 'glass', GLASS), 'seal_body': ('body', 'trim', FLAT),
    'seal_FL': ('door_FL', 'trim', FLAT), 'seal_FR': ('door_FR', 'trim', FLAT),
    'up_FL': ('door_FL', 'paint', PANEL), 'up_FR': ('door_FR', 'paint', PANEL), 'bootlid': ('bootlid', 'paint', dict(depth=0.030)),
}


def build_body():
    low, gh = masters.make_low(), masters.make_gh()
    SCREEN[0] = [fl(p[0]) for p in masters.FOOT]; SCREEN[1] = [fl(p[1]) for p in masters.FOOT]
    MASTER['low'] = flat_bvh(low); MASTER['gh'] = flat_bvh(gh)
    MASTER['low_ob'] = low; MASTER['gh_ob'] = gh
    split_and_finish(low, label_low, MASTER['low'], LOW_TABLE, low_style)
    split_and_finish(gh, label_gh, MASTER['gh'], GH_TABLE, gh_style)
    for o in (low, gh):
        o.hide_render = True; o.hide_viewport = True


def assemble(node, origin=(0, 0, 0)):
    """Join a node's parts into one object with custom normals from 'cn'. origin: point or 4x4 matrix."""
    parts = PARTS.get(node, [])
    bm = bmesh.new()
    bm.verts.layers.float_vector.new('cn')
    bm.loops.layers.uv.new('UVMap'); bm.faces.layers.int.new('chart'); bm.faces.layers.int.new('reg')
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
    for v in bm.verts:
        v.co = Mi @ v.co
        v[cnl] = R3 @ Vector(v[cnl])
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
