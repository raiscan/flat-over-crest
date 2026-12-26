"""Shared maths and mesh helpers of the Teatime workshop (Blender 5.2, Z up, nose +Y, right +X)."""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from mathutils.interpolate import poly_3d_calc


def softramp(x, w):
    """Smooth max(x, 0): zero slope far below 0, unit slope far above, corner radius ~w."""
    x = np.asarray(x, float)
    return 0.5 * (x + np.sqrt(x * x + w * w)) - 0.5 * w


def sstep(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0.0, 1.0)
    return t * t * t * (t * (6 * t - 15) + 10)


class Spline:
    """Natural cubic spline (C2), vectorised."""

    def __init__(s, xs, ys):
        xs = np.asarray(xs, float); ys = np.asarray(ys, float)
        o = np.argsort(xs); xs = xs[o]; ys = ys[o]
        n = len(xs); h = np.diff(xs)
        A = np.zeros((n, n)); b = np.zeros(n)
        A[0, 0] = 1; A[-1, -1] = 1
        for i in range(1, n - 1):
            A[i, i - 1] = h[i - 1]; A[i, i] = 2 * (h[i - 1] + h[i]); A[i, i + 1] = h[i]
            b[i] = 3 * ((ys[i + 1] - ys[i]) / h[i] - (ys[i] - ys[i - 1]) / h[i - 1])
        c = np.linalg.solve(A, b)
        s.xs = xs; s.ys = ys; s.c = c
        s.b = (ys[1:] - ys[:-1]) / h - h * (2 * c[:-1] + c[1:]) / 3
        s.d = (c[1:] - c[:-1]) / (3 * h)

    def __call__(s, x):
        x = np.asarray(x, float)
        i = np.clip(np.searchsorted(s.xs, x) - 1, 0, len(s.xs) - 2)
        dx = x - s.xs[i]
        return s.ys[i] + s.b[i] * dx + s.c[i] * dx ** 2 + s.d[i] * dx ** 3


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def outline(front_y, side_x, rear_y, rf, rr, counts, hf=0.62):
    """Half plan outline: nose centre -> right front corner -> side -> rear corner -> tail centre.
    Returns pts (N,2), normals (N,2), (i1, i2) = mid-corner indices."""
    Nf, Ncf, Ns, Ncr, Nr = counts
    e = 1e-4
    xq = 0.8
    for _ in range(30):
        yq = front_y(xq); xq = float(side_x(yq))
    yq = float(front_y(xq))
    xr = 0.8
    for _ in range(30):
        yr = rear_y(xr); xr = float(side_x(yr))
    yr = float(rear_y(xr))

    def bez(P0, T0, P3, T3, r, n):
        P1 = P0 + T0 * hf * r; P2 = P3 - T3 * hf * r
        t = np.linspace(0, 1, n + 1)[:-1][:, None]
        return (1 - t) ** 3 * P0 + 3 * (1 - t) ** 2 * t * P1 + 3 * (1 - t) * t ** 2 * P2 + t ** 3 * P3

    xa = xq - rf
    A = np.array([xa, float(front_y(xa))]); TA = unit(np.array([e, float(front_y(xa + e) - front_y(xa))]))
    yb = yq - rf
    B = np.array([float(side_x(yb)), yb]); TB = unit(np.array([float(side_x(yb - e) - side_x(yb)), -e]))
    yc = yr + rr
    C = np.array([float(side_x(yc)), yc]); TC = unit(np.array([float(side_x(yc - e) - side_x(yc)), -e]))
    xd = xr - rr
    D = np.array([xd, float(rear_y(xd))]); TD = unit(np.array([-e, float(rear_y(xd - e) - rear_y(xd))]))
    xs = np.linspace(0, xa, Nf + 1)[:-1]
    seg_f = np.stack([xs, front_y(xs)], 1)
    seg_cf = bez(A, TA, B, TB, rf, Ncf)
    ys = np.linspace(yb, yc, Ns + 1)[:-1]
    seg_s = np.stack([side_x(ys), ys], 1)
    seg_cr = bez(C, TC, D, TD, rr, Ncr)
    xs = np.linspace(xd, 0, Nr + 1)
    seg_r = np.stack([xs, rear_y(xs)], 1)
    P = np.concatenate([seg_f, seg_cf, seg_s, seg_cr, seg_r], 0)
    T = np.zeros_like(P)
    T[1:-1] = P[2:] - P[:-2]; T[0] = (1, 0); T[-1] = (-1, 0)
    T = unit(T)
    N = np.stack([-T[:, 1], T[:, 0]], 1)
    return P, N, (Nf + Ncf // 2, Nf + Ncf + Ns + Ncr // 2)


def build_shell(P_wall, Tfun, Q, n, r, i1, i2, Nw=28, Nfil=6, Nband=3, d_in=0.12, k=0.6, wdist=None,
                fill=True):
    """Band (wall + shoulder fillet + top band) and interior top grid.
    P_wall(tau[Nu]) -> (Nu,3). Q = P_wall(1). n = outward plan normals (Nu,2). r = fillet radius (Nu,).
    Returns verts (M,3), quads list."""
    Nu = len(Q); e = 1e-3
    one = np.ones(Nu)

    def top(d):
        xy = Q[:, :2] - n * d[:, None]
        return np.concatenate([xy, Tfun(xy[:, 0], xy[:, 1])[:, None]], 1)

    d1 = P_wall(one * (1 - e)) - Q
    L1 = np.linalg.norm(d1, axis=1) / e
    d1 = unit(d1)
    d2 = unit(top(one * e) - Q)
    ang = np.arccos(np.clip(np.sum(d1 * d2, 1), -1, 1))
    hc = np.sqrt(d2[:, 0] ** 2 + d2[:, 1] ** 2)
    tl = np.minimum(r / np.tan(ang / 2), 0.85 * d_in / np.maximum(hc, 1e-3))      # the rounding never reaches past the band that carries it
    tauA = np.clip(1 - tl / L1, 0.3, 1)
    A = P_wall(tauA)
    TA = unit(P_wall(tauA + e) - P_wall(tauA - e))
    dB = tl * hc
    B = top(dB)
    TB = unit(top(dB - e) - top(dB + e))
    rows = []
    if callable(wdist):
        wdist = wdist(tauA)
    if wdist is None:
        wdist = np.linspace(0, 1, Nw + 1)[:-1]
    for w in wdist:
        rows.append(P_wall(tauA * w))
    h = (k * tl)[:, None]
    for s in np.linspace(0, 1, Nfil + 1):
        rows.append((1 - s) ** 3 * A + 3 * (1 - s) ** 2 * s * (A + TA * h) + 3 * (1 - s) * s ** 2 * (B + TB * h) + s ** 3 * B)
    for j in range(1, Nband + 1):
        rows.append(top(dB + (d_in - dB) * j / Nband))
    G = np.stack(rows, 1)  # (Nu, Nrib, 3)
    Nrib = G.shape[1]
    verts = [G.reshape(-1, 3)]
    quads = []
    for i in range(Nu - 1):
        for j in range(Nrib - 1):
            a = i * Nrib + j
            quads.append((a, a + 1, a + Nrib + 1, a + Nrib))
    if fill:
        I = G[:, -1, :2]
        K = i1; J = i2 - i1
        assert Nu - 1 - i2 == K, (Nu, i1, i2)
        F = I[0:K + 1]; Re = I[::-1][0:K + 1]; Ri = I[i1:i2 + 1]
        sj = (Ri[:, 1] - Ri[0, 1]) / (Ri[-1, 1] - Ri[0, 1])
        Le = np.stack([np.zeros(J + 1), F[0, 1] + sj * (Re[0, 1] - F[0, 1])], 1)
        b = (np.arange(K + 1) / K)[None, :, None]
        s = sj[:, None, None]
        Pc = ((1 - b) * Le[:, None, :] + b * Ri[:, None, :] + (1 - s) * F[None, :, :] + s * Re[None, :, :]
              - ((1 - b) * (1 - s) * F[0] + b * (1 - s) * F[K] + (1 - b) * s * Re[0] + b * s * Re[K]))
        for _ in range(400):                                 # even the net out, so that it never folds over itself at a tight corner
            Pc[1:-1, 1:-1] = 0.25 * (Pc[:-2, 1:-1] + Pc[2:, 1:-1] + Pc[1:-1, :-2] + Pc[1:-1, 2:])
        Z = Tfun(Pc[..., 0].ravel(), Pc[..., 1].ravel()).reshape(J + 1, K + 1)
        Gi = np.concatenate([Pc, Z[..., None]], 2)
        off = Nu * Nrib
        verts.append(Gi.reshape(-1, 3))
        for j in range(J):
            for kk in range(K):
                a = off + j * (K + 1) + kk
                quads.append((a, a + 1, a + K + 2, a + K + 1))
    return np.concatenate(verts, 0), quads


def mesh_from(name, verts, faces, mirror=False, weld=1e-5):
    bm = bmesh.new()
    vs = [bm.verts.new(v) for v in verts]
    for f in faces:
        try:
            bm.faces.new([vs[i] for i in f])
        except ValueError:
            pass
    if mirror:
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.mirror(bm, geom=geom, axis='X', merge_dist=-1)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=weld)
    # remove degenerate
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    for p in me.polygons:
        p.use_smooth = True
    return ob


def ensure_outward(ob, probe_dir=(1, 0, 0)):
    """Flip all faces if the face whose centre is furthest along probe_dir points the wrong way."""
    me = ob.data
    d = Vector(probe_dir)
    best = max(me.polygons, key=lambda p: p.center.dot(d))
    if best.normal.dot(d) < 0:
        me.flip_normals()
    me.update()


def get_mat(name, color=(0.8, 0.8, 0.8, 1), rough=0.5, metal=0.0, **kw):
    m = bpy.data.materials.get(name)
    if m is None:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        b = m.node_tree.nodes.get('Principled BSDF')
        b.inputs['Base Color'].default_value = color
        b.inputs['Roughness'].default_value = rough
        b.inputs['Metallic'].default_value = metal
        for k2, v in kw.items():
            if k2 in b.inputs:
                b.inputs[k2].default_value = v
    return m


def set_mat(ob, name):
    m = get_mat(name)
    ob.data.materials.clear()
    ob.data.materials.append(m)


def master_bvh(ob):
    """BVH + per-vertex normals of a smooth master surface, for normal transfer."""
    me = ob.data
    vs = [v.co.copy() for v in me.vertices]
    acc = [Vector((0, 0, 0)) for _ in vs]
    for p in me.polygons:
        w = p.normal * p.area
        for i in p.vertices:
            acc[i] += w
    ns = [a.normalized() if a.length > 1e-12 else v.normal.copy() for a, v in zip(acc, me.vertices)]
    polys = [tuple(p.vertices) for p in me.polygons]
    return BVHTree.FromPolygons(vs, polys, all_triangles=False), vs, ns, polys


def master_normal(mb, co, maxd=0.05):
    bvh, vs, ns, polys = mb
    loc, nor, idx, dist = bvh.find_nearest(co, maxd)
    if loc is None:
        return None
    p = polys[idx]
    w = poly_3d_calc([vs[i] for i in p], loc)
    nn = Vector((0, 0, 0))
    for wi, i in zip(w, p):
        nn += ns[i] * wi
    if nn.length < 1e-6:
        return nor
    return nn.normalized()


# ---------- isoline cutting ----------

def cut_iso(bm, f, faces=None, eps=1e-5):
    """Cut the mesh along f(co)=0 (f: Vector -> float, roughly a signed distance in metres).
    Only faces in `faces` (default all) are cut."""
    if faces is None:
        faces = bm.faces[:]
    fset = set(faces)
    edges = set()
    for fa in faces:
        for e in fa.edges:
            edges.add(e)
    val = {}
    def fv(v):
        x = val.get(v)
        if x is None:
            x = f(v.co)
            if abs(x) < eps:
                x = 0.0
            val[v] = x
        return x
    newv = set()
    for e in list(edges):
        a, b = e.verts
        fa_, fb_ = fv(a), fv(b)
        if fa_ * fb_ < 0:
            t = fa_ / (fa_ - fb_)
            if t < 0.02:
                val[a] = 0.0; newv.add(a); continue
            if t > 0.98:
                val[b] = 0.0; newv.add(b); continue
            ne, nv = bmesh.utils.edge_split(e, a, t)
            val[nv] = 0.0
            newv.add(nv)
    for v, x in list(val.items()):
        if x == 0.0:
            newv.add(v)
    # connect across faces
    todo = set()
    for v in newv:
        if not v.is_valid:
            continue
        for fa in v.link_faces:
            todo.add(fa)
    for fa in list(todo):
        if not fa.is_valid:
            continue
        vs = [v for v in fa.verts if v in newv]
        if len(vs) == 2:
            a, b = vs
            # skip if already adjacent
            if any(b in e.verts for e in a.link_edges):
                continue
            try:
                bmesh.utils.face_split(fa, a, b)
            except Exception:
                pass
    # faces with three or more points on the line (the line runs close to a mesh row): split until no face has both signs
    stack = [fa for fa in todo if fa.is_valid]; left = 0
    seen = set(stack)
    for v in newv:
        if v.is_valid:
            for fa in v.link_faces:
                if fa not in seen:
                    seen.add(fa); stack.append(fa)
    guard = 0
    while stack and guard < 200000:
        guard += 1
        fa = stack.pop()
        if not fa.is_valid:
            continue
        ring = list(fa.verts); n = len(ring); sv = [0.0 if v in newv else fv(v) for v in ring]
        if not (min(sv) < -1e-4 and max(sv) > 1e-4):
            continue
        zero = [i for i in range(n) if sv[i] == 0.0]; best = None
        for p, i in enumerate(zero):
            for j in zero[p + 1:]:
                if j - i == 1 or (i == 0 and j == n - 1):
                    continue
                A = [sv[k] for k in range(i, j + 1)]; B = [sv[k % n] for k in range(j, n + i + 1)]
                bad = sum(min(max(0.0, max(c)), max(0.0, -min(c))) for c in (A, B))
                if best is None or bad < best[0]:
                    best = (bad, i, j)
        if best is None:
            left += 1; continue
        try:
            nf, _ = bmesh.utils.face_split(fa, ring[best[1]], ring[best[2]])
            stack += [fa, nf]
        except Exception:
            left += 1
    return newv


def sd_poly(px, py, pts):
    """Signed distance to a 2D polygon (negative inside)."""
    n = len(pts)
    d = 1e18; inside = False
    j = n - 1
    for i in range(n):
        ax, ay = pts[j]; bx, by = pts[i]
        ex, ey = bx - ax, by - ay
        wx, wy = px - ax, py - ay
        t = max(0.0, min(1.0, (wx * ex + wy * ey) / (ex * ex + ey * ey + 1e-18)))
        dx, dy = wx - ex * t, wy - ey * t
        d = min(d, dx * dx + dy * dy)
        if ((ay > py) != (by > py)) and (px < (bx - ax) * (py - ay) / (by - ay + 1e-18) + ax):
            inside = not inside
        j = i
    d = math.sqrt(d)
    return -d if inside else d


def rpoly(pts, r):
    """Rounded polygon sdf: pts is the sharp core, r the rounding (shape grows by r)."""
    return lambda px, py: sd_poly(px, py, pts) - r


def boundary_inward(bm, verts=None):
    """For boundary verts: unit in-surface direction pointing into the panel."""
    res = {}
    for e in bm.edges:
        if not e.is_boundary:
            continue
        fa = e.link_faces[0]
        a, b = e.verts
        ed = (b.co - a.co)
        if ed.length < 1e-9:
            continue
        ed.normalize()
        mid = (a.co + b.co) * 0.5
        d = fa.calc_center_median() - mid
        d = d - ed * d.dot(ed)
        if d.length < 1e-9:
            continue
        d.normalize()
        for v in (a, b):
            res.setdefault(v, []).append(d)
    out = {}
    for v, ds in res.items():
        s = Vector((0, 0, 0))
        for d in ds:
            s += d
        if s.length < 1e-6:
            s = ds[0].copy()
        s.normalize()
        # miter
        c = max(0.35, s.dot(ds[0]))
        out[v] = s / c
    return out


def apply_custom_normals(ob, normals_by_vert):
    me = ob.data
    ns = []
    for v in me.vertices:
        n = normals_by_vert.get(v.index)
        ns.append(n if n is not None else v.normal)
    me.normals_split_custom_set_from_vertices([tuple(n) for n in ns])


def tri_count(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)


def offset_poly(pts, d):
    """Offset a simple polygon by d (positive grows it for CCW polygons, also for CW via area sign)."""
    n = len(pts)
    area = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n))
    sgn = 1.0 if area > 0 else -1.0
    lines = []
    for i in range(n):
        ax, ay = pts[i]; bx, by = pts[(i + 1) % n]
        ex, ey = bx - ax, by - ay
        L = math.hypot(ex, ey) or 1e-9
        nx, ny = ey / L * sgn, -ex / L * sgn      # outward normal
        lines.append((ax + nx * d, ay + ny * d, ex, ey))
    out = []
    for i in range(n):
        x1, y1, e1x, e1y = lines[i - 1]; x2, y2, e2x, e2y = lines[i]
        den = e1x * e2y - e1y * e2x
        if abs(den) < 1e-9:
            out.append((x2, y2)); continue
        t = ((x2 - x1) * e2y - (y2 - y1) * e2x) / den
        out.append((x1 + e1x * t, y1 + e1y * t))
    return out


def rpoly_final(pts, r):
    """Rounded polygon whose straight edges lie on pts' edges, corner radius r. Returns f(px,py)."""
    core = offset_poly(pts, -r)
    return lambda px, py: sd_poly(px, py, core) - r


def rmax(a, b, r):
    """Rounded intersection of two sdf-ish values."""
    ax, bx = a + r, b + r
    return math.hypot(max(ax, 0.0), max(bx, 0.0)) + min(max(ax, bx), 0.0) - r


def decimated(me, ratio):
    ob = bpy.data.objects.new('tmpdec', me)
    bpy.context.scene.collection.objects.link(ob)
    m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = ratio
    dg = bpy.context.evaluated_depsgraph_get()
    me2 = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    bpy.data.objects.remove(ob)
    return me2


def join_parts(PARTS, node, origin=(0, 0, 0)):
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
