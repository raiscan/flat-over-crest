"""Mesh builder for all parts (from art/car_a, grown for this car). A material is written 'name' or 'name:look':
  'paint:1' worn paint in the first colour (2, 3 = the others, 4 = cream), 'metal_bright:gold' a plain field or 'metal_bright:brass' a strip of that picture,
  'interior:felt' the same there. Every face carries a tier: 0 = on all levels of detail, 1 = not on the coarsest, 2 = only on the finest."""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix
from common import get_mat
import body, layout

TAU = 2 * math.pi; rad = math.radians
RX = lambda a: Matrix.Rotation(a, 4, 'X')
RY = lambda a: Matrix.Rotation(a, 4, 'Y')
RZ = lambda a: Matrix.Rotation(a, 4, 'Z')
T = lambda *v: Matrix.Translation(Vector(v[0]) if len(v) == 1 else Vector(v))
Z2Y, Z2X = RX(-math.pi / 2), RY(math.pi / 2)                                 # local Z -> world +Y, +X
V = lambda *a: Vector(a)


def align_z(d): return Vector(d).normalized().to_track_quat('Z', 'Y').to_matrix().to_4x4()
def basis(x, y, z, o): M = Matrix((x, y, z)).transposed().to_4x4(); M.translation = Vector(o); return M
def px(x0, y0, x1, y1, e=2): return ((x0 + e) / 1024, 1 - (y1 - e) / 1024, (x1 - e) / 1024, 1 - (y0 + e) / 1024)


# ---- places in the pictures ----------------------------------------------------------------------------------------------------------
FIELD = {'metal_bright': {n: ((i + .5) / 8, .125) for i, n in enumerate(('chrome', 'bronze', 'gold', 'silver', 'gun', 'copper', 'black', 'chrome2'))},
         'interior': {n: ((i + .5) / 8, .0625) for i, n in enumerate(('black', 'red', 'cream', 'paper', 'dark', 'tan', 'white', 'amber'))},
         'dash': {n: ((i + .5) / 16, .03125) for i, n in enumerate(('black', 'cream', 'red', 'orange', 'white', 'grey', 'dark', 'green'))},
         'suit': {'suit': (.625, .375), 'black': (.625, .125), 'white': (.875, .375), 'red': (.875, .125)}}
FIELD['interior'].update({n: ((i + .5) / 16, 1 - 913 / 1024) for i, n in enumerate(('felt', 'rope', 'twine', 'zinc', 'skin', 'nose', 'foam', 'tape', 'knob', 'note', 'orange', 'rubber', 'chalk', 'wood', 'blue', 'bone'))})
STRIP = {'metal_bright': dict(heat=(px(0, 0, 1024, 256, 1), .27), brass=(px(0, 256, 1024, 448), .50), alu=(px(0, 448, 1024, 576), .45), galv=(px(0, 576, 1024, 672), .40), steel=(px(0, 672, 1024, 768), .40)),
         'interior': dict(leather=(px(0, 0, 1024, 160, 3), .40), tartan=(px(0, 160, 1024, 288, 1), .36), spots=(px(0, 288, 1024, 384, 1), .32), hemp=(px(0, 384, 1024, 480, 1), .30), wrap=(px(0, 480, 1024, 576, 1), .30), planks=(px(0, 576, 1024, 672, 1), .60), glove=(px(0, 672, 1024, 800, 3), .30), horn=(px(0, 800, 1024, 896, 2), .30))}
IRON = .62                                                                   # one turn of the picture metal_dark, metres
PLAIN_FACE = {'metal_dark'}


def strip_uv(rect, ulen, a, b):
    """a runs along the strip, b across it and back again"""
    h = (rect[3] - rect[1]); return (a / ulen, rect[1] + layout.fold(b / ulen, h))


class MB:
    def __init__(s, node, tier=0):
        s.bm = bmesh.new(); s.node = node; s.mats = []; s.tier = tier; s.uv = s.bm.loops.layers.uv.new('UVMap'); L = s.bm.faces.layers.int
        [L.new(k) for k in ('born', 'fixed', 'tier', 'auto', 'sg')]; s.last = []; s.nsg = 0; s.looks = [None]
        s.born, s.fixed, s.tl, s.auto, s.sg = (L.get(n) for n in ('born', 'fixed', 'tier', 'auto', 'sg')); s.uv = s.bm.loops.layers.uv.get('UVMap')

    def at(s, tier): s.tier = tier; return s

    def mi(s, name):
        if name not in s.mats: s.mats.append(name)
        return s.mats.index(name)

    def adopt(s, look=None, keep_uv=False):
        """faces made since the last call: note their tier and how they find their place in the picture"""
        born = s.born; s.last = [f for f in s.bm.faces if f[born] == 0]
        if look not in s.looks: s.looks.append(look)
        k = 0 if keep_uv else s.looks.index(look)
        for f in s.last: f[born] = 1; f[s.tl] = s.tier; f[s.auto] = k
        return s.last

    def soft(s, faces):
        """these faces belong to one round thing: no hard edge between them, however few sides it has"""
        s.nsg += 1
        for f in faces: f[s.sg] = s.nsg

    def _run(s, fn, mat, keep_uv=False, sg=False):
        fn(); name, _, look = mat.partition(':'); s.adopt((name, look) if look or name in ('paint', 'metal_dark') else None, keep_uv); i = s.mi(name)
        for f in s.last: f.material_index = i; f.smooth = True
        if sg: s.soft(s.last)
        return s

    # ---- shapes
    def box(s, size, M, mat, bevel=0.0, seg=1):
        def fn():
            r = bmesh.ops.create_cube(s.bm, size=1.0, matrix=M @ Matrix.Diagonal((size[0], size[1], size[2], 1)))
            if bevel: bmesh.ops.bevel(s.bm, geom=list({e for v in r['verts'] for e in v.link_edges}), offset=bevel, segments=seg, profile=0.5, affect='EDGES')
        return s._run(fn, mat)

    def cyl(s, r1, r2, depth, M, mat, segs=24, caps=True): s._run(lambda: bmesh.ops.create_cone(s.bm, cap_ends=caps, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=depth, matrix=M), mat); s.soft([f for f in s.last if len(f.verts) == 4 or segs == 4]); return s
    def sphere(s, r, M, mat, u=16, v=10, scale=(1, 1, 1)): return s._run(lambda: bmesh.ops.create_uvsphere(s.bm, u_segments=u, v_segments=v, radius=r, matrix=M @ Matrix.Diagonal((*scale, 1))), mat, sg=True)

    def lathe(s, prof, M, mat, segs=32, uvrect=None, arc=None, closed=False):
        """prof: (r, z) turned about local Z; points with r < 0.0006 become one point, so that a profile that begins and ends on the axis gives a closed body.
        uvrect: once round the picture and along the profile. arc: only a part of the turn (from, to, in radians). closed: the profile is a ring"""
        a0, a1 = arc or (0, TAU); n = segs + (1 if arc else 0)
        def fn():
            rings = []
            for r, z in prof:
                if r < 0.0006: v = s.bm.verts.new(M @ Vector((0, 0, z))); rings.append([v] * n)
                else: rings.append([s.bm.verts.new(M @ Vector((r * math.cos(a), r * math.sin(a), z))) for a in (a0 + (a1 - a0) * k / segs for k in range(n))])
            pr = list(prof)
            if closed: rings.append(rings[0]); pr.append(prof[0])
            L = [0.0]
            for p, q in zip(pr, pr[1:]): L.append(L[-1] + math.hypot(q[0] - p[0], q[1] - p[1]))
            for i in range(len(rings) - 1):
                A, B = rings[i], rings[i + 1]; s.nsg += 1
                for k in range(segs):
                    k2 = k + 1 if arc else (k + 1) % segs; c = [(A[k], k, i), (A[k2], k + 1, i), (B[k2], k + 1, i + 1), (B[k], k, i + 1)]; c = [q for j, q in enumerate(c) if q[0] is not c[j - 1][0]]
                    if len({q[0] for q in c}) < 3: continue
                    f = s.bm.faces.new([q[0] for q in c]); f[s.sg] = s.nsg if segs > 6 else 0
                    if uvrect:
                        for lp, (_, kk, ii) in zip(f.loops, c): lp[s.uv].uv = (uvrect[0] + (uvrect[2] - uvrect[0]) * kk / segs, uvrect[1] + (uvrect[3] - uvrect[1]) * L[ii] / L[-1])
        return s._run(fn, mat, keep_uv=bool(uvrect))

    def tube(s, pts, r, mat, segs=8, caps=True, scale=None, squash=None, closed=False, up=None):
        """a round (or squashed: across, along `up`) bar along points; a strip look runs along it"""
        pts = [Vector(p) for p in pts]; n = len(pts); name, _, look = mat.partition(':'); strip = STRIP.get(name, {}).get(look)
        def fn():
            rings = []; u = None
            for i, p in enumerate(pts):
                t = ((pts[(i + 1) % n] - pts[i - 1]) if closed else (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)])).normalized(); a = Vector(up) if up else u or (Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0)))
                u = (a - t * a.dot(t)).normalized(); w = t.cross(u); rr = r * (scale[i] if scale is not None else 1.0); ra, rb = (rr, rr) if not squash else (rr * squash[1], rr * squash[0])
                rings.append([s.bm.verts.new(p + u * ra * math.cos(TAU * k / segs) + w * rb * math.sin(TAU * k / segs)) for k in range(segs)])
            if closed:                                                       # meet the first ring where it fits best
                q = min(range(segs), key=lambda q: (rings[0][q].co - rings[-1][0].co + pts[-1] - pts[0]).length); rings.append(rings[0][q:] + rings[0][:q])
            L = [0.0]
            for i in range(1, len(rings)): L.append(L[-1] + (pts[i % n] - pts[i - 1]).length)
            fs = []; s.nsg += 1
            for i in range(len(rings) - 1):
                for k in range(segs):
                    k2 = (k + 1) % segs; f = s.bm.faces.new([rings[i][k], rings[i][k2], rings[i + 1][k2], rings[i + 1][k]]); fs.append(f); f[s.sg] = s.nsg if not squash else 0
                    if strip:
                        for lp, (a, c) in zip(f.loops, ((i, k), (i, k + 1), (i + 1, k + 1), (i + 1, k))): lp[s.uv].uv = strip_uv(strip[0], strip[1], L[a], r * TAU * c / segs)
            if caps and not closed:
                for ring in (rings[0][::-1], rings[-1]):
                    f = s.bm.faces.new(ring); fs.append(f)
                    if strip:
                        for lp in f.loops: lp[s.uv].uv = ((strip[0][0] + strip[0][2]) / 2, (strip[0][1] + strip[0][3]) / 2)
            bmesh.ops.recalc_face_normals(s.bm, faces=fs)
        s._run(fn, mat, keep_uv=bool(strip))
        if not caps:
            for f in s.last: f.normal_update()
            f = s.last[0]
            if f.normal.dot(f.calc_center_median() - (pts[0] + pts[1]) / 2) < 0:
                for g in s.last: g.normal_flip()
            for g in s.last: g[s.fixed] = 1
        return s

    def quad(s, pts, mat, uvs=None):
        def fn():
            f = s.bm.faces.new([s.bm.verts.new(Vector(p)) for p in pts])
            if uvs:
                for lp, q in zip(f.loops, uvs): lp[s.uv].uv = q
        return s._run(fn, mat, keep_uv=bool(uvs))

    def grid(s, P, mat, uvfn=None, uvs=None, skip=None):
        """P: rows of points. uvfn(co) or uvs[row][col]; skip(i, j) leaves faces out"""
        def fn():
            vs = [[s.bm.verts.new(Vector(p)) for p in row] for row in P]
            for i in range(len(P) - 1):
                for j in range(len(P[0]) - 1):
                    if skip and skip(i, j): continue
                    f = s.bm.faces.new([vs[i][j], vs[i][j + 1], vs[i + 1][j + 1], vs[i + 1][j]])
                    if uvs:
                        for lp, (a, c) in zip(f.loops, ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))): lp[s.uv].uv = uvs[a][c]
                    elif uvfn:
                        for lp in f.loops: lp[s.uv].uv = uvfn(lp.vert.co)
            for row in vs:
                for v in row:
                    if not v.link_faces: s.bm.verts.remove(v)
        return s._run(fn, mat, keep_uv=bool(uvfn or uvs))

    def loft(s, rings, mat, caps=True, uvs=None):
        """skin over closed rings with the same number of points"""
        def fn():
            vs = [[s.bm.verts.new(Vector(p)) for p in r] for r in rings]; n = len(rings[0]); fs = []
            for i in range(len(rings) - 1):
                for j in range(n):
                    k = (j + 1) % n; f = s.bm.faces.new([vs[i][j], vs[i][k], vs[i + 1][k], vs[i + 1][j]]); fs.append(f)
                    if uvs:
                        for lp, (a, c) in zip(f.loops, ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))): lp[s.uv].uv = uvs(a, c)
            if caps: fs += [s.bm.faces.new(vs[0][::-1]), s.bm.faces.new(vs[-1])]
            bmesh.ops.recalc_face_normals(s.bm, faces=fs)
        s._run(fn, mat, keep_uv=bool(uvs))
        if not caps:
            c = sum((Vector(p) for r in rings for p in r), Vector()) / (len(rings) * len(rings[0]))
            f = s.last[0]; f.normal_update()
            mid = sum((v.co for v in f.verts), Vector()) / len(f.verts); ax = sum((Vector(p) for p in rings[0]), Vector()) / len(rings[0])
            if f.normal.dot(mid - ax) < 0:
                for g in s.last: g.normal_flip()
            for g in s.last: g[s.fixed] = 1
        return s

    def prism(s, outline, M, z0, z1, mat, bevel=0.0):
        """closed outline (x, y) in the plane of M, pulled from z0 to z1"""
        rings = [[M @ Vector((x, y, z0)) for x, y in outline], [M @ Vector((x, y, z1)) for x, y in outline]]; s.loft(rings, mat)
        if bevel:
            es = [e for e in {e for f in s.last for e in f.edges} if len(e.link_faces) == 2 and e.calc_face_angle(0) > 0.6]; keep = (s.last[0].material_index, s.last[0][s.auto])
            r = bmesh.ops.bevel(s.bm, geom=es, offset=bevel, segments=1, profile=0.5, affect='EDGES')
            for f in r['faces']: f[s.born] = 1; f[s.tl] = s.tier; f.material_index = keep[0]; f[s.auto] = keep[1]; f.smooth = True
            s.last = [f for f in s.last if f.is_valid] + [f for f in r['faces'] if f.is_valid]
        return s

    # ---- small iron
    def rivet(s, p, n, mat='metal_dark', r=.0062, h=.0040, segs=7): M = T(p) @ align_z(n); s.lathe([(r, -.0006), (r * .86, h * .62), (.0, h)], M, mat, segs=segs); s.soft(s.last); return s
    def rivets(s, a, b, n, count, mat='metal_dark', r=.0062, h=.0040):
        a, b = Vector(a), Vector(b)
        for k in range(count): s.rivet(a.lerp(b, k / max(1, count - 1)), n, mat, r, h)
        return s

    def bolt(s, p, n, r=.0085, h=.0065, mat='metal_dark', washer=True, turn=.3, stud=False):
        M = T(p) @ align_z(n) @ RZ(turn)
        if washer: s.lathe([(r * 1.32, -.0005), (r * 1.32, .0014), (.0, .0014)], M, mat, segs=12)
        s.lathe([(r, .001), (r, h * .84), (r * .86, h), (.0, h)], M, mat, segs=6)
        if stud: s.lathe([(r * .52, h * .9), (r * .52, h * 1.45), (.0, h * 1.6)], M, mat, segs=8)
        return s

    # ---- after a shape
    def orient_last(s, fn):
        fn = fn if callable(fn) else (lambda c, w=Vector(fn): w)
        for f in s.last:
            f.normal_update()
            if f.normal.dot(fn(f.calc_center_median())) < 0: f.normal_flip()
            f[s.fixed] = 1
        return s

    def flip_last(s):
        for f in s.last: f.normal_flip()
        return s

    def pal(s, uv):
        for f in s.last:
            f[s.auto] = 0
            for lp in f.loops: lp[s.uv].uv = uv
        return s

    def uvmap(s, fn):
        for f in s.last:
            f[s.auto] = 0
            for lp in f.loops: lp[s.uv].uv = fn(lp.vert.co)
        return s

    def move_last(s, M):
        for v in {v for f in s.last for v in f.verts}: v.co = M @ v.co
        return s

    # ---- the end
    def _islands(s):
        """closed bodies face outward; open sheets keep what orient_last said, or face away from their own middle"""
        bm = s.bm; seen = set()
        for f0 in list(bm.faces):
            if f0 in seen: continue
            isl = [f0]; seen.add(f0); stack = [f0]
            while stack:
                f = stack.pop()
                for e in f.edges:
                    for g in e.link_faces:
                        if g not in seen: seen.add(g); isl.append(g); stack.append(g)
            if any(f[s.fixed] for f in isl): continue
            if all(len(e.link_faces) == 2 for f in isl for e in f.edges): bmesh.ops.recalc_face_normals(bm, faces=isl); continue
            c = sum((f.calc_center_median() for f in isl), Vector()) / len(isl); bmesh.ops.recalc_face_normals(bm, faces=isl); tot = 0.0
            for f in isl: f.normal_update(); tot += f.normal.dot((f.calc_center_median() - c).normalized() if (f.calc_center_median() - c).length > 1e-9 else Vector()) * f.calc_area()
            if tot < 0:
                for f in isl: f.normal_flip()

    def _places(s):
        """box projection for the looks that have no place of their own"""
        for f in s.bm.faces:
            look = s.looks[f[s.auto]]
            if not look: continue
            name, key = look
            if name != 'paint' and key in FIELD.get(name, {}):
                q = FIELD[name][key]
                for lp in f.loops: lp[s.uv].uv = q
                continue
            n = f.normal; k = max(range(3), key=lambda i: abs(n[i])); a, c = ((1, 2), (0, 2), (0, 1))[k]; off = (k + (1 if n[k] > 0 else 0) * 3) * .137
            for lp in f.loops:
                p = lp.vert.co; x, y = p[a] + off, p[c] + off * .7
                if name == 'paint': lp[s.uv].uv = layout.patch(int(key or 1), x, y)
                elif name == 'metal_dark': lp[s.uv].uv = (x / IRON, y / IRON)
                else:
                    rect, ulen = STRIP[name][key]; d = f.verts[0].co; ext = [max(v.co[i] for v in f.verts) - min(v.co[i] for v in f.verts) for i in (a, c)]
                    lp[s.uv].uv = strip_uv(rect, ulen, x, y) if ext[0] >= ext[1] * .8 else strip_uv(rect, ulen, y, x)

    def done(s, sharp=38.0, node=None):
        bm = s.bm; s._islands(); bm.normal_update(); s._places(); ca = rad(sharp)
        es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > ca and not (e.link_faces[0][s.sg] and e.link_faces[0][s.sg] == e.link_faces[1][s.sg])]
        if es: bmesh.ops.split_edges(bm, edges=es)
        bm.normal_update(); cn = bm.verts.layers.float_vector.new('cn')
        for v in bm.verts:                                                   # large faces decide where the skin points, small bevels follow
            m = Vector((0, 0, 0))
            for f in v.link_faces: m += f.normal * f.calc_area()
            v[cn] = m.normalized() if m.length > 1e-12 else v.normal
        me = bpy.data.meshes.new(node or s.node); bm.to_mesh(me); bm.free()
        for m in s.mats: me.materials.append(get_mat(m))
        body.add_part(node or s.node, me); return me


# ---- curves --------------------------------------------------------------------------------------------------------------------------
def smooth(pts, n):
    """n points evenly along a Catmull-Rom curve"""
    p = np.array([list(q) for q in pts], float); p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); out = []
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1], p[i], p[i + 1], p[i + 2]
        for t in np.linspace(0, 1, 13)[:-1]: out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(p[-2]); q = np.array(out); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]); s = np.linspace(0, L[-1], n)
    return np.stack([np.interp(s, L, q[:, k]) for k in range(q.shape[1])], 1)


def bent(pts, r, seg=5):
    """straight runs joined by arcs of radius r, as a pipe bender leaves them"""
    P = [Vector(p) for p in pts]; out = [P[0]]
    for a, b, c in zip(P, P[1:], P[2:]):
        u, w = (a - b).normalized(), (c - b).normalized(); ang = math.acos(max(-1, min(1, u.dot(w)))); t = min(r / math.tan(ang / 2), (a - b).length * .49, (c - b).length * .49); rr = t * math.tan(ang / 2); mid = b + (u + w).normalized() * (rr / math.sin(ang / 2)); s, e = b + u * t - mid, b + w * t - mid; full = s.angle(e)
        for k in range(seg + 1): f = k / seg; out.append(mid + (s * math.sin((1 - f) * full) + e * math.sin(f * full)) / math.sin(full) if full > 1e-4 else mid + s)
    return out + [P[-1]]


def rounded(w, h, r, n=4):
    out = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(n + 1): a = rad(a0 + 90 * k / n); out.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return out


def ring(R, n, z=0.0, a0=0.0): return [(R * math.cos(a0 + TAU * k / n), R * math.sin(a0 + TAU * k / n), z) for k in range(n)]


def letters(text, size, depth, bevel=.0015, font='FiraSans-ExtraBold.ttf', res=3):
    """a flat mesh of raised letters: x along the line, y up, middle in the origin, z from 0 to depth"""
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = text; cu.font = bpy.data.fonts.load('/usr/share/fonts/TTF/' + font, check_existing=True); cu.size = size; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.extrude = depth / 2; cu.bevel_depth = bevel; cu.bevel_resolution = 0; cu.resolution_u = res
    ob = bpy.data.objects.new('t', cu); bpy.context.scene.collection.objects.link(ob); me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(ob)
    xs = [v.co.x for v in me.vertices]; ys = [v.co.y for v in me.vertices]; me.transform(T(-(min(xs) + max(xs)) / 2, -(min(ys) + max(ys)) / 2, depth / 2)); return me


def add_mesh(b, me, M, mat):
    me = me.copy(); me.transform(M); me.materials.clear()
    def fn(): b.bm.from_mesh(me)
    b._run(fn, mat); bpy.data.meshes.remove(me); return b
