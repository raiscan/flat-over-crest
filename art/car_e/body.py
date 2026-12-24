"""Brenta Lama, body: master surfaces -> labelled panels -> finished parts with shut lines. Parts are (mesh, node)."""
import bpy, bmesh, sys, os, math
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from mathutils.interpolate import poly_3d_calc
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
LN = ['body', 'bumper_F', 'bumper_R', 'bonnet', 'bootlid', 'door_FL', 'door_FR', 'cowl', 'cover', 'hole', 'flap', 'glass', 'seal_body', 'seal_FL', 'seal_FR',
      'up_FL', 'up_FR', 'band', 'del', 'glass_FL', 'glass_FR']
L = {n: i for i, n in enumerate(LN)}
REG = 'reg'
Y1 = np.linspace(-2.0, 2.0, 401)


def tabf(T):
    """fast scalar lookup of a feature line"""
    v = np.asarray(T(Y1), float)
    v0, dy = Y1[0], Y1[1] - Y1[0]; n = len(Y1) - 2
    def f(y):
        t = (y - v0) / dy; i = min(max(int(t), 0), n); t -= i
        return v[i] + (v[i + 1] - v[i]) * t
    return f


x3, x4, wx, beltz, xc = tabf(D.X3), tabf(D.X4), tabf(D.W), tabf(D.BELT), tabf(D.XC)
c4z = lambda y: fl(D.topz(D.X4(y), y))
nose_y = lambda x: fl(D.YNOSE(min(abs(x), .735)))
SCREEN = [None, None]        # x, y of the windscreen foot, filled in from the visor


def foot_y(x):
    return fl(np.interp(abs(x), SCREEN[0], SCREEN[1]))


# ---- unrolled coordinates of the visor: a = way round from the middle of the screen, b = way down from the roof edge
_UV = {}


def visor(co):
    k = (round(co.x, 5), round(co.y, 5), round(co.z, 5)); r = _UV.get(k)
    if r is None:
        bvh, vs, ns, polys = MASTER['gh']; loc, nor, idx, dist = bvh.find_nearest(co); p = polys[idx]; w = poly_3d_calc([vs[i] for i in p], loc)
        r = _UV[k] = (sum(wi * MASTER['ua'][i] for wi, i in zip(w, p)), sum(wi * MASTER['ub'][i] for wi, i in zip(w, p)))
    return r


def ap(): return masters.GEN['pillar'][3]


def low_edge(a):
    return fl(np.interp(a, masters.GEN['ua'], masters.GEN['low']))          # b of the lowest clear glass


PIL = .0145                   # half the width of the black front pillar


def f_screen(co):
    a, b = visor(co); return rmax(a - ap() + PIL, max(.034 - b, b - low_edge(a)), .022)


def f_side(co):
    a, b = visor(co); return rmax(rmax(ap() + PIL + .004 - a, .030 - b, .012), beltz(co.y) - co.z, .010)


def f_bonnet(co):
    x = abs(co.x)
    return rmax(x - xc(co.y) - .004, max(co.y - nose_y(x) + .055, max(foot_y(x) + .055, .600) - co.y), .020)


def f_cowl(co):
    x = abs(co.x)          # runs out to nothing towards the pillars
    return max(co.y - foot_y(x) - .050 * (1 - fl(sstep(.34, .625, x))) - .002, foot_y(x) - .10 - co.y, .36 - co.y)


COVER = [(.392, 1.560), (.546, 1.515), (.528, 1.335), (.400, 1.352)]                            # closed lamp covers on the lid (x, y)
_fcover = rpoly_final(COVER, 0.022)
MOUTH = [(-.575, .282), (-.632, .336), (-.604, .396), (.604, .396), (.632, .336), (.575, .282)]   # (x, z)
_fmouth = rpoly_final(MOUTH, 0.016)
DOOR = [(.505, .238), (.530, .480), (.520, .74), (.62, 1.40), (-.66, 1.40), (-.600, .86), (-.500, .56), (-.452, .238)]     # (y, z)
_fdoor = rpoly_final(DOOR, 0.030)
INTAKE = [(-.585, .548), (-.628, .735), (-.700, .752), (-.690, .652), (-.660, .566)]             # slanted intake in the front of the rear haunch (y, z)
_fintake = rpoly_final(INTAKE, 0.012)
BAY = [(-.432, -.632), (-.432, -1.560), (.432, -1.560), (.432, -.632)]                          # opening under the slats (x, y)
_fbay = rpoly_final(BAY, 0.026)
DIFF = [(-.250, .30), (-.250, .455), (-.215, .490), (.215, .490), (.250, .455), (.250, .30)]     # cut-out for the exhausts
_fdiff = rpoly_final(DIFF, 0.016)
YLID = -.592                 # front edge of the rear cover


def f_rear(co):
    x = abs(co.x); return rmax(x - x4(co.y) + .034, max(co.y - YLID, -1.752 - co.y), .018)


def shift(f, d):
    return lambda co: f(co) - d


def inside(f, fa):
    """Which side of the line a face lies on, judged by all its corners: the centre alone goes wrong at the corners of an outline."""
    return sum(max(-.02, min(.02, f(v.co))) for v in fa.verts) < 0


def label_low(bm, lab):
    P = lambda fn: [fa for fa in bm.faces if fn(fa.calc_center_median())]
    rg = bm.faces.layers.int.get(REG)
    cut_iso(bm, arch_f, P(lambda c: abs(c.x) > 0.66 and abs(abs(c.y) - D.YW) < 0.6 and c.z < 0.74))
    bmesh.ops.delete(bm, geom=P(lambda c: abs(c.x) > 0.66 and c.z < .74 and arch_f(c) < 0), context='FACES')
    # nothing under the visor and the fins: cabin and engine bay are open
    foot = [p for p in masters.FOOT]; foot = foot + [(-a, b) for a, b in foot[::-1][1:-1]]
    ff = lambda co: sd_poly(co.x, co.y, foot) + (0.034 if co.y < -.62 or co.y > .60 else 0.007)
    cut_iso(bm, ff, [fa for fa in bm.faces if fa[rg] == 1 and abs(ff(fa.calc_center_median())) < 0.10])
    bm.normal_update()
    bmesh.ops.delete(bm, geom=[fa for fa in bm.faces if fa[rg] == 1 and ff(fa.calc_center_median()) < 0], context='FACES')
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
    # front bumper: the whole blade under the knife edge, round to the arch
    for fa in bm.faces:
        if fa[rg] == 3:
            fa[lab] = L['bumper_F']
    cl(lambda co: nose_y(co.x) - 0.024 - co.y, lambda f, c: c.y > 1.5 and f[rg] == 1, L['bumper_F'], body)
    cl(lambda co: co.z - 0.436, lambda f, c: f[rg] == 2 and c.y > 1.35, L['bumper_F'], body)
    cl(f_bonnet, lambda f, c: f[rg] == 1 and c.y > 0.45, L['bonnet'], body)
    cl(f_cowl, lambda f, c: f[rg] == 1 and 0.32 < c.y < .95 and abs(c.x) < 0.74, L['cowl'], body)
    cl(lambda co: _fcover(abs(co.x), co.y), lambda f, c: f[rg] == 1 and 1.2 < c.y < 1.65 and .36 < abs(c.x) < .60, L['cover'], {L['bonnet']})
    cl(lambda co: _fmouth(co.x, co.z), lambda f, c: f[rg] == 3, L['hole'], None)
    cl(lambda co: _fdoor(co.y, co.z), lambda f, c: (f[rg] == 2 or f[rg] == 1 and abs(c.x) > 0.68) and -0.70 < c.y < 0.62, lambda c: L['door_FR'] if c.x > 0 else L['door_FL'], body)
    cl(lambda co: _fintake(co.y, co.z), lambda f, c: f[rg] == 2 and -.80 < c.y < -0.5 and c.z > .5, L['hole'], None)
    # tail
    cl(f_rear, lambda f, c: f[rg] == 1 and c.y < -.5, L['bootlid'], body)
    cl(lambda co: co.z - 0.553, lambda f, c: f[rg] == 2 and c.y < -1.35, L['bumper_R'], body)
    cl(lambda co: co.z - 0.553, lambda f, c: f[rg] == 4, L['bumper_R'], body)
    cl(lambda co: max(co.z - 0.780 + .144 * max(0, abs(co.x) - .58), 0.557 - co.z, abs(co.x) - 0.812), lambda f, c: f[rg] == 4, L['band'], body)
    cl(lambda co: _fdiff(co.x, co.z), lambda f, c: f[rg] == 4 and c.z < 0.55, L['hole'], None)
    bmesh.ops.delete(bm, geom=[fa for fa in bm.faces if fa[lab] == L['hole']], context='FACES')


def label_gh(bm, lab):
    rg = bm.faces.layers.int.get(REG)
    def cl(f, faces_pred, label, over=None):
        bm.normal_update()
        cut_iso(bm, f, [fa for fa in bm.faces if faces_pred(fa, fa.calc_center_median())])
        bm.normal_update()
        for fa in bm.faces:
            c = fa.calc_center_median()
            if faces_pred(fa, c) and inside(f, fa) and (over is None or fa[lab] in over):
                fa[lab] = label(c) if callable(label) else label
    body = {L['body']}
    wall = lambda f, c: f[rg] == 2
    tp = lambda f, c: f[rg] == 1
    front = lambda f, c: wall(f, c) and visor(c)[0] < ap() + .06
    side = lambda f, c: wall(f, c) and c.y > -.75 and visor(c)[0] > ap() - .05
    cl(lambda co: max(visor(co)[0] - ap() - PIL * .5 - .006, .0045 - visor(co)[1]), front, L['seal_body'], body)
    cl(f_screen, front, L['glass'], {L['seal_body']})
    cl(lambda co: max(_fdoor(co.y, co.z), ap() + PIL * .5 + .0005 - visor(co)[0], .015 - visor(co)[1]), side, lambda c: L['up_FR'] if c.x > 0 else L['up_FL'], {L['body'], L['seal_body']})
    cl(lambda co: visor(co)[0] - ap() - PIL - .007, side, lambda c: L['seal_FR'] if c.x > 0 else L['seal_FL'], {L['up_FL'], L['up_FR']})          # no paint between pillar and glass
    cl(shift(f_side, 0.012), side, lambda c: L['seal_FR'] if c.x > 0 else L['seal_FL'], {L['up_FL'], L['up_FR']})
    cl(f_side, side, lambda c: L['glass_FR'] if c.x > 0 else L['glass_FL'], {L['seal_FL'], L['seal_FR']})        # the side windows go with the doors
    cl(lambda co: co.y - YLID, lambda f, c: c.y < -.4, L['bootlid'], body)
    cl(lambda co: _fbay(co.x, co.y), lambda f, c: tp(f, c) and c.y < -0.5 and abs(c.x) < .55, L['hole'], None)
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
            n1 = {}; n2 = {}; alt = {}; rl = bm.faces.layers.int.get(REG) or bm.faces.layers.int.new(REG); par = {(l.vert, l.link_loop_next.vert): l.face[rl] for e in bm.edges if e.is_boundary for l in e.link_loops}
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
                f1.smooth = f2.smooth = True; f2.material_index = 1           # the depth of a gap is dark, its rolled lip has the colour of the panel
                f1[rl] = par.get((a, b), 0)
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
    if co.y > 1.6 and _fmouth(co.x, co.z) < 0.008:
        return (0.060, Vector((0, -1, 0)))
    if co.y < -1.55 and _fdiff(co.x, co.z) < 0.008:
        return (0.050, Vector((0, 1, 0)))
    if ax > 0.66 and abs(arch_f(co)) < 0.012:
        return (0.045, Vector((-1.0 if co.x > 0 else 1.0, 0, 0)))
    if ax > 0.6 and -.8 < co.y < -.5 and _fintake(co.y, co.z) < 0.008:
        return (0.060, Vector((-0.8 if co.x > 0 else 0.8, -0.6, 0)))
    return None


def gh_style(co):
    if co.y < -.6 and _fbay(co.x, co.y) < .008:
        return (0.034, Vector((0, 0, -1)))
    return None


PANEL = dict()
GLASS = dict(gap=0.0, flange=False, offset=-0.0030)
FLAT = dict(gap=0.0, flange=False)
LOW_TABLE = {
    'body': ('body', 'paint', dict(tunnel=True)), 'bumper_F': ('bumper_F', 'paint', dict(tunnel=True)), 'bumper_R': ('bumper_R', 'paint', dict(tunnel=True)),
    'bonnet': ('bonnet', 'paint', PANEL), 'cover': ('bonnet', 'paint', PANEL), 'door_FL': ('door_FL', 'paint', PANEL), 'door_FR': ('door_FR', 'paint', PANEL),
    'cowl': ('body', 'trim', dict(gap=0.0, flange=False, offset=-0.004)),
    'band': ('body', 'trim', dict(gap=0.0, flange=False)), 'bootlid': ('bootlid', 'paint', PANEL),
}
GH_TABLE = {
    'body': ('body', 'paint', dict(tunnel=True)), 'glass': ('glass', 'glass', GLASS), 'glass_FL': ('door_FL', 'glass', GLASS), 'glass_FR': ('door_FR', 'glass', GLASS), 'seal_body': ('body', 'trim', FLAT),
    'seal_FL': ('door_FL', 'trim', FLAT), 'seal_FR': ('door_FR', 'trim', FLAT),
    'up_FL': ('door_FL', 'paint', PANEL), 'up_FR': ('door_FR', 'paint', PANEL), 'bootlid': ('bootlid', 'paint', dict(tunnel=True)),
}


def outward(ob, glasshouse=False):
    """every face of a surface looks out of the car, also the few that lie upside down where the grid folds over a crease"""
    bm = bmesh.new(); bm.from_mesh(ob.data); rg = bm.faces.layers.int.get(REG); k = 0; bm.normal_update()
    for f in bm.faces:
        c = f.calc_center_median(); r = f[rg]
        out = (0, 0, 1) if r == 1 else (0, 1, 0) if r == 3 else (0, -1, 0) if r == 4 else (c.x, max(0, c.y), .8) if glasshouse else (c.x, 0, 0)
        if f.normal.dot(Vector(out)) < 0: f.normal_flip(); k += 1
    bm.normal_update(); bm.to_mesh(ob.data); bm.free(); ob.data.update(); print('turned outwards:', k, 'of', len(ob.data.polygons))


def ready(low, gh):
    """what the parts need to know of the master surfaces"""
    F = [p for p in masters.FOOT if p[1] > -.10]; SCREEN[0] = [fl(p[0]) for p in F]; SCREEN[1] = [fl(p[1]) for p in F]
    for k in ('ua', 'ub'):
        q = np.zeros(len(gh.data.vertices), np.float32); gh.data.attributes[k].data.foreach_get('value', q); MASTER[k] = [fl(v) for v in q]
    MASTER['low'] = flat_bvh(low); MASTER['gh'] = flat_bvh(gh)
    MASTER['low_ob'] = low; MASTER['gh_ob'] = gh


def build_body():
    """cuts the body, or takes the last cut from cache/car_e when none of the shape scripts has changed since"""
    import hashlib, pickle
    here = os.path.dirname(os.path.abspath(__file__)); tag = hashlib.md5(b''.join(open(os.path.join(here, f), 'rb').read() for f in ('design.py', 'masters.py', 'loft.py', 'common.py', 'body.py'))).hexdigest()[:12]
    store = os.path.join(here, '..', '..', 'cache', 'car_e', 'body'); blend, info = store + '.blend', store + '.pickle'
    if os.path.exists(info) and (I := pickle.load(open(info, 'rb')))['tag'] == tag and os.path.exists(blend):
        with bpy.data.libraries.load(blend) as (src, dst):
            dst.meshes = src.meshes
        me = {m.name: m for m in dst.meshes}; masters.FOOT[:] = I['foot']; masters.GEN.update(I['gen']); g = masters.GEN; g['pillar'] = tuple(Vector(p) if isinstance(p, tuple) else p for p in g['pillar'])
        obs = []
        for n in ('M_low', 'M_gh'):
            o = bpy.data.objects.new(n, me[n]); bpy.context.scene.collection.objects.link(o); obs.append(o)
        ready(*obs)
        for node, l in I['parts'].items():
            PARTS.setdefault(node, []).extend(me[n] for n in l)
        for m in me.values():                                    # the library brings its own copies of the materials
            for i, q in enumerate(m.materials):
                if q and q.name[-4:-3] == '.': m.materials[i] = get_mat(q.name[:-4])
    else:
        low = masters.make_low(); gh = masters.make_gh(low); outward(low); outward(gh, True); ready(low, gh)
        split_and_finish(low, label_low, MASTER['low'], LOW_TABLE, low_style)
        split_and_finish(gh, label_gh, MASTER['gh'], GH_TABLE, gh_style)
        names = {}
        for node, l in PARTS.items():
            for k, m in enumerate(l): m.name = f'P_{node}_{k}'
            names[node] = [m.name for m in l]
        os.makedirs(os.path.dirname(store), exist_ok=True); tmp = f'{store}.{os.getpid()}'
        bpy.data.libraries.write(tmp, {m for l in PARTS.values() for m in l} | {low.data, gh.data}, fake_user=True); os.replace(tmp, blend); obs = [low, gh]
        g = dict(masters.GEN); g['pillar'] = tuple(tuple(p) if isinstance(p, Vector) else p for p in g['pillar'])
        pickle.dump(dict(tag=tag, foot=list(masters.FOOT), gen=g, parts=names), open(tmp, 'wb')); os.replace(tmp, info)
    for o in obs:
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
    bm.normal_update()                                          # where the grid of a surface folds over a crease, a few faces look inwards: they would show as rows of dark dots
    for fa in bm.faces:
        if all(Vector(v[cnl]).dot(fa.normal) < 0 for v in fa.verts): fa.normal_flip()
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
