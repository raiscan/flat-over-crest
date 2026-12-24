"""A tiny software renderer (numpy, one core): looks at meshes in about a second a view, without the graphics card.
sheet(list of (V, T, N, C[, U]), views, path, mode)  mode: clay | zebra | colour"""
import math, zlib, struct
import numpy as np

VIEWS = {'side': ((14, 0, .56), (0, 0, .56), ('o', 3.95)), 'left': ((-14, 0, .56), (0, 0, .56), ('o', 3.95)), 'front': ((0, 14, .56), (0, 0, .56), ('o', 2.6)), 'rear': ((0, -14, .56), (0, 0, .56), ('o', 2.6)),
         'top': ((0, 0, 14), (0, 0, 0), ('o', 3.95)), 'f34': ((3.6, 5.6, 1.45), (0, .05, .50), 33), 'r34': ((3.4, -5.4, 1.75), (0, -.05, .52), 34), 'chase': ((0, -5.2, 1.7), (0, 0, .62), 40),
         'low': ((2.6, 5.0, .55), (0, .25, .48), 30), 'nose': ((1.5, 3.7, 1.2), (.15, 1.3, .5), 30), 'tail': ((1.5, -3.8, 1.3), (.1, -1.2, .65), 30), 'visor': ((2.6, 2.3, 1.45), (.25, .15, .9), 28),
         'flank': ((3.6, -1.4, .95), (.6, -.6, .55), 30), 'cockpit': ((.32, -.02, .95), (.32, 1.0, .897), 91.5), 'high': ((2.8, 3.6, 4.2), (0, 0, .45), 32), 'cockpit_r': ((.32, -.02, .95), (1.02, .68, .80), 42), 'deck': ((0, -3.4, 2.0), (0, -1.5, .85), 26), 'base': ((1.55, 1.35, 1.25), (.60, .36, .77), 20), 'gchase': ((0, -5.94, 2.32), (0, 0, .72), 24), 'pillar': ((1.9, 1.5, 1.25), (.55, .25, .92), 26)}


def unit(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def png(path, a):
    h, w, _ = a.shape; raw = np.concatenate([np.zeros((h, 1), np.uint8), a.reshape(h, -1)], 1).tobytes()
    ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw, 3)) + ch(b'IEND', b''))


def cam(view, W, H):
    eye, tgt, lens = view; eye, tgt = np.array(eye, float), np.array(tgt, float); f = unit(tgt - eye); up = np.array((0, 0, 1.)) if abs(f[2]) < .98 else np.array((1., 0, 0))
    r = unit(np.cross(f, up)); u = np.cross(r, f); R = np.stack([r, u, f])
    def proj(P):
        q = (P - eye) @ R.T
        if isinstance(lens, tuple): s = W / lens[1]; return np.stack([W / 2 + q[:, 0] * s, H / 2 - q[:, 1] * s, q[:, 2]], 1), None
        s = W / 2 / math.tan(math.radians(lens / 2)); z = np.maximum(q[:, 2], 1e-3); return np.stack([W / 2 + q[:, 0] / z * s, H / 2 - q[:, 1] / z * s, q[:, 2]], 1), z
    return proj, eye, f


def raster(S, T, W, H, near=.04):
    zb = np.full(W * H, 1e9, np.float32); ib = np.full(W * H, -1, np.int32); ba = np.zeros((W * H, 2), np.float32)
    A, B, C = S[T[:, 0]], S[T[:, 1]], S[T[:, 2]]; ok = (np.minimum(np.minimum(A[:, 2], B[:, 2]), C[:, 2]) > near)
    lo = np.floor(np.minimum(np.minimum(A, B), C)[:, :2]).astype(int); hi = np.ceil(np.maximum(np.maximum(A, B), C)[:, :2]).astype(int)
    ok &= (hi[:, 0] >= 0) & (hi[:, 1] >= 0) & (lo[:, 0] < W) & (lo[:, 1] < H); lo = np.maximum(lo, 0); hi = np.minimum(hi, [W - 1, H - 1])
    size = np.maximum(hi - lo + 1, 1).max(1); area = (B[:, 0] - A[:, 0]) * (C[:, 1] - A[:, 1]) - (B[:, 1] - A[:, 1]) * (C[:, 0] - A[:, 0]); ok &= np.abs(area) > 1e-9
    prev = 0
    for s in (2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048):
        ids = np.nonzero(ok & (size > prev) & (size <= s))[0]; prev = s
        if not len(ids): continue
        oy, ox = np.mgrid[0:s, 0:s]; ox = ox.ravel(); oy = oy.ravel(); step = max(1, int(5e5 // (s * s)))
        for k in range(0, len(ids), step):
            t = ids[k:k + step]; x = lo[t, 0][:, None] + ox; y = lo[t, 1][:, None] + oy; px, py = x + .5, y + .5
            a, b, c, d = A[t], B[t], C[t], area[t][:, None]
            w1 = ((px - a[:, :1]) * (c[:, 1:2] - a[:, 1:2]) - (py - a[:, 1:2]) * (c[:, :1] - a[:, :1])) / d; w2 = ((b[:, :1] - a[:, :1]) * (py - a[:, 1:2]) - (b[:, 1:2] - a[:, 1:2]) * (px - a[:, :1])) / d
            m = (w1 >= -1e-6) & (w2 >= -1e-6) & (w1 + w2 <= 1 + 1e-6) & (x < W) & (y < H)
            i, j = np.nonzero(m)
            if not len(i): continue
            w1, w2 = w1[i, j], w2[i, j]; z = (a[i, 2] + (b[i, 2] - a[i, 2]) * w1 + (c[i, 2] - a[i, 2]) * w2).astype(np.float32); q = y[i, j] * W + x[i, j]
            keep = z < zb[q]; q, z, w1, w2, i = q[keep], z[keep], w1[keep], w2[keep], i[keep]; o = np.argsort(-z, kind='stable'); q = q[o]; zb[q] = z[o]; ib[q] = t[i[o]]; ba[q, 0] = w1[o]; ba[q, 1] = w2[o]
    return zb, ib, ba


def env(d):
    """a studio: pale floor, dark walls, one long softbox above, one at each side"""
    x, y, z = d[..., 0], d[..., 1], d[..., 2]; e = np.where(z > 0, .10 + .16 * z, .10 + .05 * -z)
    box = lambda v, c, w, s: 1 / (1 + np.exp(np.clip(-(w - np.abs(v - c)) / s, -40, 40))); k = np.maximum(z, .02)
    e = e + 2.2 * box(x / k, 0, .55, .05) * box(y / k, .3, 1.8, .10) * (z > .1) + 1.0 * box(np.arctan2(y, np.abs(x)), .25, .55, .05) * box(z, .34, .13, .02); return e


TEX = {}


def look(parts, view, W, H, mode='clay', ss=2):
    w, h = W * ss, H * ss; UVS = [p[4] if len(p) > 4 else np.full((len(p[0]), 2), -1.) for p in parts] + [np.full((4, 2), -1.)]; vs, ts, ns, cs = [], [], [], []; o = 0
    for p in parts: vs.append(p[0]); ts.append(p[1] + o); ns.append(p[2]); cs.append(p[3] if np.ndim(p[3]) == 2 else np.repeat(np.array(p[3], float)[None], len(p[1]), 0)); o += len(p[0])
    if mode != 'inside': g = 30.; vs.append(np.array([(-g, -g, 0), (g, -g, 0), (g, g, 0), (-g, g, 0)], float)); ts.append(np.array([(0, 1, 2), (0, 2, 3)]) + o); ns.append(np.repeat(np.array([[0, 0, 1.]]), 4, 0)); cs.append(np.array([[.17, .17, .18, 9]] * 2, float))
    kind_ = np.concatenate([p[5] if len(p) > 5 else np.zeros(len(p[1]), int) for p in parts] + [np.zeros(2, int)]); V = np.concatenate(vs); T = np.concatenate(ts).astype(int); N = np.concatenate(ns); C = np.concatenate([c if c.shape[1] == 4 else np.concatenate([c, np.zeros((len(c), 1))], 1) for c in cs])
    proj, eye, fwd = cam(VIEWS[view] if isinstance(view, str) else view, w, h); S, pz = proj(V)
    if pz is not None: S = np.stack([S[:, 0], S[:, 1], S[:, 2]], 1)
    zb, ib, ba = raster(S, T, w, h); hit = ib >= 0; img = np.full((w * h, 3), (.42, .44, .47)); t = T[ib[hit]]; w1, w2 = ba[hit, 0], ba[hit, 1]; w0 = 1 - w1 - w2
    if pz is not None: iz = 1 / pz[t]; a, b, c = w0 * iz[:, 0], w1 * iz[:, 1], w2 * iz[:, 2]; s = a + b + c; w0, w1, w2 = a / s, b / s, c / s
    mixv = lambda A: A[t[:, 0]] * w0[:, None] + A[t[:, 1]] * w1[:, None] + A[t[:, 2]] * w2[:, None]
    P = mixv(V); n = unit(mixv(N)); vd = unit(P - eye) if pz is not None else np.repeat(fwd[None], len(P), 0); back = np.sum(n * vd, 1) > 0; n[back] *= -1
    r = vd - 2 * np.sum(n * vd, 1, keepdims=True) * n; col = C[ib[hit]].copy(); f = .04 + .96 * (1 - np.clip(-np.sum(n * vd, 1), 0, 1)) ** 5; kind = col[:, 3]
    if TEX and mode != 'zebra':
        uv = mixv(np.concatenate(UVS)[:len(V)])
        def tex(name, g): t = TEX[name]; h_, w_ = t.shape[:2]; return t[np.clip(((1 - uv[g, 1] % 1.0) * h_).astype(int), 0, h_ - 1), np.clip((uv[g, 0] % 1.0 * w_).astype(int), 0, w_ - 1)] / 255.
        for k, name in enumerate(('interior', 'dash', 'metal', 'paint'), 1):
            g = kind_[ib[hit]] == k
            if not g.any(): continue
            if name == 'paint': m = tex('mask', g); d = tex('dec', g); a = d[:, 3:]; col[g, :3] = m @ np.array(((.84, .815, .74), (.013, .148, .058), (.685, .040, .028))) * (1 - a) + np.power(d[:, :3], 2.2) * a
            else: col[g, :3] = np.power(tex(name, g), 2.2) * (.75 if name == 'metal' else 1)
    if mode == 'zebra': c = np.where(np.sin(np.arctan2(r[:, 2], r[:, 0]) * 40) > 0, .95, .03)[:, None] * np.ones(3); g = kind > 5; c[g] = col[g, :3]; black = col[:, :3].max(1) < .06; c[black] = .02
    else:
        key = np.clip(n @ unit(np.array((.45, .35, .82))), 0, 1); amb = .42 + .38 * n[:, 2] + .05 * n[:, 1]; c = col[:, :3] * (amb + .75 * key)[:, None]; sp = (kind < 5); c += (sp * f * env(r) * np.where(mode == 'clay', .5, 1.0))[:, None]
        g = kind > 5; d = np.maximum(np.abs(P[g, 0]) / .95, np.abs(P[g, 1]) / 1.9); c[g] *= (1 - .62 * np.clip(1.25 - d, 0, 1))[:, None]
    img[hit] = c; img = np.clip(img, 0, 4); img = img.reshape(h, w, 3).reshape(H, ss, W, ss, 3).mean((1, 3)); img = img * 1.05 / (1 + img * .28) if mode != 'zebra' else img
    return (np.clip(img, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)


def sheet(parts, views, path, mode='clay', cols=2, size=(800, 450)):
    ims = [look(parts, v, *size, mode=mode) for v in views]
    while len(ims) % cols: ims.append(np.zeros_like(ims[0]))
    png(path, np.concatenate([np.concatenate(ims[i:i + cols], 1) for i in range(0, len(ims), cols)], 0))


def of(ob, colour, flat=False):
    """a Blender mesh object (evaluated as it is) as a part; colour: rgb or function(material name) -> rgb"""
    me = ob.data; M = np.array(ob.matrix_world); n = len(me.vertices); co = np.zeros(n * 3); me.vertices.foreach_get('co', co); V = co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
    me.calc_loop_triangles(); L = np.zeros(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get('loops', L); mi = np.zeros(len(me.loop_triangles), int); me.loop_triangles.foreach_get('material_index', mi)
    vi = np.zeros(len(me.loops), int); me.loops.foreach_get('vertex_index', vi); nn = np.zeros(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', nn)
    col = np.array([colour(m.name) if callable(colour) else colour for m in me.materials] or [colour if not callable(colour) else (.5, .5, .5)], float)
    return V[vi], L.reshape(-1, 3), nn.reshape(-1, 3) @ M[:3, :3].T, col[np.minimum(mi, len(col) - 1)]
