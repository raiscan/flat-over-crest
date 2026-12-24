"""Mesh and picture helpers for the crowd: rasteriser, packing, decimation, ray checks. Runs inside Blender's Python."""
import math
import numpy as np
import bpy
import OpenImageIO as oiio
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def read_image(path):
    """float RGBA as stored in the file, row 0 at the top"""
    b = oiio.ImageBuf(path)
    a = b.get_pixels(oiio.FLOAT)
    if a.ndim == 2:
        a = a[:, :, None]
    if a.shape[2] == 1:
        a = np.repeat(a, 3, 2)
    if a.shape[2] == 2:
        a = np.concatenate([np.repeat(a[:, :, :1], 3, 2), a[:, :, 1:]], 2)
    if a.shape[2] == 3:
        a = np.concatenate([a, np.ones(a.shape[:2] + (1,), a.dtype)], 2)
    return a[:, :, :4].astype(np.float32)


def write_image(path, a):
    a = np.clip(a, 0, 1).astype(np.float32)
    b = oiio.ImageBuf(oiio.ImageSpec(a.shape[1], a.shape[0], a.shape[2], oiio.UINT8))
    b.set_pixels(oiio.ROI(0, a.shape[1], 0, a.shape[0], 0, 1, 0, a.shape[2]), a.copy(order='C'))
    b.write(path)


def resize(a, w, h):
    a = np.ascontiguousarray(a, dtype=np.float32)
    src = oiio.ImageBuf(oiio.ImageSpec(a.shape[1], a.shape[0], a.shape[2], oiio.FLOAT))
    src.set_pixels(oiio.ROI(0, a.shape[1], 0, a.shape[0], 0, 1, 0, a.shape[2]), a)
    out = oiio.ImageBufAlgo.resize(src, roi=oiio.ROI(0, w, 0, h, 0, 1, 0, a.shape[2]))
    return out.get_pixels(oiio.FLOAT).reshape(h, w, a.shape[2])


def raster(uv, attr, w, h):
    """uv (T,3,2) in pixels (y down), attr (T,3,K); gives (h,w,K) and the mask of what was covered"""
    out = np.zeros((h, w, attr.shape[2]), np.float32)
    hit = np.zeros((h, w), bool)
    for t in range(len(uv)):
        p = uv[t]
        x0, y0 = max(0, int(math.floor(p[:, 0].min() - .5))), max(0, int(math.floor(p[:, 1].min() - .5)))
        x1, y1 = min(w - 1, int(math.ceil(p[:, 0].max()))), min(h - 1, int(math.ceil(p[:, 1].max())))
        if x1 < x0 or y1 < y0:
            continue
        a, b, c = p
        d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-9:
            continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5)
        v = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / d
        u = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / d
        e = .75 / math.sqrt(abs(d)) if abs(d) > 1 else .75
        m = (v >= -e) & (u >= -e) & (u + v <= 1 + e)
        if not m.any():
            continue
        inside = (v >= -1e-4) & (u >= -1e-4) & (u + v <= 1.0001)
        sub = hit[y0:y1 + 1, x0:x1 + 1]
        m &= inside | ~sub
        q = attr[t]
        val = (1 - u - v)[m][:, None] * q[0] + v[m][:, None] * q[1] + u[m][:, None] * q[2]
        out[y0:y1 + 1, x0:x1 + 1][m] = val
        sub[m] = True
    return out, hit


def dilate(img, hit, n=10):
    """grow the covered area so that no background shines through at the seams"""
    img, hit = img.copy(), hit.copy()
    for _ in range(n):
        total = np.zeros_like(img); count = np.zeros(hit.shape, np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            s = np.roll(np.roll(img * hit[:, :, None], dy, 0), dx, 1); k = np.roll(np.roll(hit, dy, 0), dx, 1)
            total += s; count += k
        new = ~hit & (count > 0)
        img[new] = total[new] / count[new][:, None]
        hit |= new
    if not hit.all() and hit.any():
        img[~hit] = img[hit].mean(0)
    return img


def uv_islands(ft):
    """groups of triangles or polygons that share uv points"""
    par = {}

    def f(x):
        par.setdefault(x, x)
        while par[x] != x:
            par[x] = par[par[x]]; x = par[x]
        return x
    for q in ft:
        a = f(q[0])
        for k in q[1:]:
            par[f(k)] = a
    out = {}
    for i, q in enumerate(ft):
        out.setdefault(f(q[0]), []).append(i)
    return list(out.values())


def mesh_parts(f):
    return uv_islands(f)


def normals(V, T):
    n = np.zeros_like(V)
    a, b, c = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]
    fn = np.cross(b - a, c - a)
    for k in range(3):
        np.add.at(n, T[:, k], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


def weld(V, tol=1e-5):
    key = np.round(V / tol).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    return first, inv.reshape(-1)


def smooth_normals(V, T):
    """like normals(), but vertices at the same place share one"""
    first, inv = weld(V)
    n = np.zeros((len(first), 3))
    fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    for k in range(3):
        np.add.at(n, inv[T[:, k]], fn)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    return n[inv]


def neighbours(n, T):
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])
    e = np.unique(np.sort(e, 1), axis=0)
    return e


def laplace(V, T, rounds, k=.5, keep=None):
    e = neighbours(len(V), T)
    V = V.copy()
    for _ in range(rounds):
        s = np.zeros_like(V); c = np.zeros(len(V))
        np.add.at(s, e[:, 0], V[e[:, 1]]); np.add.at(s, e[:, 1], V[e[:, 0]])
        np.add.at(c, e[:, 0], 1); np.add.at(c, e[:, 1], 1)
        m = s / np.maximum(c, 1)[:, None]
        step = (m - V) * k
        if keep is not None:
            step *= (1 - keep)[:, None]
        step[c == 0] = 0
        V += step
    return V


def boundary_loops(T):
    """loops of edges that belong to one triangle only, in the direction of the triangles"""
    seen = {}
    for t in T:
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
            seen[(int(a), int(b))] = True
    follow = {a: b for a, b in seen if (b, a) not in seen}
    loops = []
    while follow:
        a = next(iter(follow)); loop = [a]
        b = follow.pop(a)
        while b != loop[0] and b in follow:
            loop.append(b); b = follow.pop(b)
        loops.append(loop)
    return sorted(loops, key=len, reverse=True)


def to_mesh(V, T, UV=None):
    m = bpy.data.meshes.new('m')
    m.from_pydata(V.tolist(), [], T.tolist())
    if UV is not None:
        l = m.uv_layers.new(name='uv')
        l.data.foreach_set('uv', UV.reshape(-1).astype(np.float32))
    return m


def modified(V, T, UV, setup):
    """runs modifiers on a mesh, gives triangles back"""
    m = to_mesh(V, T, UV)
    o = bpy.data.objects.new('o', m)
    bpy.context.scene.collection.objects.link(o)
    setup(o)
    dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    e = o.evaluated_get(dg); r = e.to_mesh()
    r.calc_loop_triangles()
    n = len(r.vertices)
    V2 = np.empty(n * 3); r.vertices.foreach_get('co', V2); V2 = V2.reshape(-1, 3)
    k = len(r.loop_triangles)
    T2 = np.empty(k * 3, np.int32); r.loop_triangles.foreach_get('vertices', T2); T2 = T2.reshape(-1, 3)
    UV2 = None
    if UV is not None and len(r.uv_layers):
        L = np.empty(k * 3, np.int32); r.loop_triangles.foreach_get('loops', L)
        q = np.empty(len(r.loops) * 2, np.float32); r.uv_layers[0].data.foreach_get('uv', q)
        UV2 = q.reshape(-1, 2)[L].reshape(-1, 3, 2)
    e.to_mesh_clear()
    bpy.data.objects.remove(o); bpy.data.meshes.remove(m)
    return V2, T2, UV2


def decimate(V, T, UV, count, important=None):
    if len(T) <= count:
        return V, T, UV

    def setup(o):
        d = o.modifiers.new('d', 'DECIMATE'); d.ratio = max(.002, count / len(T))
        d.use_collapse_triangulate = True
        if important is not None:
            g = o.vertex_groups.new(name='w')
            for lvl in np.unique(np.round(important, 2)):
                g.add(np.nonzero(np.round(important, 2) == lvl)[0].tolist(), float(lvl), 'REPLACE')
            d.vertex_group = 'w'; d.invert_vertex_group = True; d.vertex_group_factor = 1.0
    return modified(V, T, UV, setup)


def exact_uv(V, T, UV, V0, T0, UV0, tr, limit=.02):
    """simplifying lets the picture drift: every corner gets the uv that its place has on the full mesh, on its own side of a seam"""
    mid = V[T].mean(1); old = UV.reshape(-1, 2)
    _, first, inv = np.unique(np.column_stack([T.reshape(-1), np.round(old * 20000)]), axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
    new = old[first].copy()
    for j, at in enumerate(first):  # corners that share their place in the picture go on sharing it
        i, k = divmod(int(at), 3); p = V[T[i, k]]; loc, _, f, _ = tr.find_nearest((p + (mid[i] - p) * .06).tolist())
        if loc is None:
            continue
        w = bary(p, *V0[T0[f]]); u = w @ UV0[f]
        if np.abs(w).max() < 3 and np.abs(u - new[j]).max() < limit:
            new[j] = u
    return new[inv].reshape(-1, 3, 2)


def tree(V, T):
    return BVHTree.FromPolygons(V.tolist(), T.tolist(), all_triangles=True)


def bary(p, a, b, c):
    v0, v1, v2 = b - a, c - a, p - a
    d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1
    d = d00 * d11 - d01 * d01
    if abs(d) < 1e-15:
        return np.array([1., 0, 0])
    v = (d11 * d20 - d01 * d21) / d; w = (d00 * d21 - d01 * d20) / d
    q = np.clip(np.array([1 - v - w, v, w]), 0, 1)
    return q / q.sum()


def hemisphere(n):
    """n directions over the +Z half, denser towards the pole"""
    i = np.arange(n) + .5
    r = np.sqrt(i / n); a = math.pi * (1 + 5 ** .5) * i
    return np.stack([r * np.cos(a), r * np.sin(a), np.sqrt(1 - r * r)], 1)


DIRS = hemisphere(40)


def occlusion(P, N, trees, reach=3.2, start=.06):
    out = np.ones(len(P))
    for i, (p, n) in enumerate(zip(P, N)):
        if not n.any():
            continue
        t = np.cross(n, [0, 1, 0] if abs(n[1]) < .9 else [1, 0, 0]); t /= np.linalg.norm(t); b = np.cross(n, t)
        D = DIRS @ np.stack([t, b, n]); o = Vector(p + n * start); s = 0.
        for d in D:
            v = Vector(d)
            for tr in trees:
                hit = tr.ray_cast(o, v, reach)
                if hit[0] is not None:
                    s += 1 - hit[3] / reach * .8
                    break
        out[i] = 1 - s / len(D)
    return out


def tube(path, radius, sides, cap=True):
    """path (N,3), radius (N,) or (N,2) with an oval in the frame of the path; gives V, T, UV"""
    P = np.asarray(path, float); R = np.asarray(radius, float)
    if R.ndim == 1:
        R = np.stack([R, R], 1)
    V, T, UV = [], [], []
    up = None
    for i in range(len(P)):
        d = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; d /= np.linalg.norm(d)
        if up is None:
            up = np.array([0, 1., 0]) if abs(d[1]) < .9 else np.array([0, 0, 1.])
        s = np.cross(d, up); s /= np.linalg.norm(s); up = np.cross(s, d)
        for k in range(sides + 1):
            a = 2 * math.pi * (k % sides) / sides
            V.append(P[i] + s * math.cos(a) * R[i, 0] + up * math.sin(a) * R[i, 1]); UV.append((k / sides, i / (len(P) - 1)))
    n = sides + 1
    for i in range(len(P) - 1):
        for k in range(sides):
            a, b, c, e = i * n + k, i * n + k + 1, (i + 1) * n + k, (i + 1) * n + k + 1
            T += [(a, b, c), (b, e, c)]
    if cap:
        for i, flip in ((0, True), (len(P) - 1, False)):
            m = len(V); V.append(P[i]); UV.append((.5, i / (len(P) - 1)))
            for k in range(sides):
                a, b = i * n + k, i * n + k + 1
                T.append((m, b, a) if flip else (m, a, b))
    V, T, UV = np.array(V), np.array(T), np.array(UV)
    return V, T, UV[T]


def outward(V, T):
    """is this closed tube wound the right way? turn it if not"""
    vol = np.einsum('ij,ij->i', V[T[:, 0]] - V.mean(0), np.cross(V[T[:, 1]] - V.mean(0), V[T[:, 2]] - V.mean(0))).sum()
    return vol >= 0


def box(center, size, axes=np.eye(3)):
    V, T, UV = [], [], []
    for k in range(3):
        for s in (-1, 1):
            u, v = (k + 1) % 3, (k + 2) % 3
            m = len(V)
            for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                q = np.zeros(3); q[k] = s; q[u] = a; q[v] = b
                V.append(np.asarray(center) + (q * np.asarray(size) / 2) @ axes); UV.append((a * .5 + .5, b * .5 + .5))
            T += [(m, m + 1, m + 2), (m, m + 2, m + 3)] if s > 0 else [(m, m + 2, m + 1), (m, m + 3, m + 2)]
    V, T, UV = np.array(V), np.array(T), np.array(UV)
    return V, T, UV[T]
