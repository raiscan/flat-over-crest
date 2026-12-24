"""Bodies as distance fields: sweeps with an oval section along a curved axis, melted together. Coordinates here: x to the right, y up, f forward (game z = -f), metres."""
import numpy as np

F = np.float32


def smin(a, b, k):
    if k <= 0:
        return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * .25


def spline(nodes, sub):
    """Catmull-Rom through the nodes; every column is interpolated the same way."""
    P = np.asarray(nodes, float)
    if sub <= 1 or len(P) < 3:
        return P
    E = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    for i in range(1, len(E) - 2):
        a, b, c, d = E[i - 1:i + 3]
        for t in np.arange(sub) / sub:
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(P[-1])
    return np.array(out)


class Sweep:
    """nodes: x, y, f, half depth (in the plane of the body), half width. egg > 0: fuller on the far side of the axis' upper edge"""

    def __init__(self, part, nodes, k=.05, sub=4, egg=0.):
        self.part, self.k, self.egg = part, k, egg
        self.raw = np.asarray(nodes, float)
        n = spline(nodes, sub)
        n[:, 3:] = np.maximum(n[:, 3:], .004)
        self.n = n
        self.arc = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(n[:, :3], axis=0), axis=1))])

    def bounds(self, m):
        r = np.maximum(self.n[:, 3], self.n[:, 4])[:, None] + m
        return (self.n[:, :3] - r).min(0), (self.n[:, :3] + r).max(0)

    def dist(self, x, y, f, want_arc=False):
        best = arc = None
        for i in range(len(self.n) - 1):
            p, q = self.n[i], self.n[i + 1]
            d = q[:3] - p[:3]
            L = np.linalg.norm(d) or 1e-6
            u = d / L
            vx, vy, vf = x - p[0], y - p[1], f - p[2]
            t = np.clip((vx * u[0] + vy * u[1] + vf * u[2]) / L, 0, 1)
            a, b = p[3] + (q[3] - p[3]) * t, p[4] + (q[4] - p[4]) * t
            vx, vy, vf = vx - d[0] * t, vy - d[1] * t, vf - d[2] * t
            # in the plane of the body, across the axis: (0, uf, -uy) points up for an axis that runs forwards
            s = np.hypot(u[1], u[2]) or 1e-6
            vd = (vy * u[2] - vf * u[1]) / s
            va = vx * u[0] + vy * u[1] + vf * u[2]
            if self.egg:
                b = b * (1 - self.egg * np.clip(vd / a, -1, 1))
            m = np.minimum(a, b)
            k0 = np.sqrt((vd / a) ** 2 + (vx / b) ** 2 + (va / m) ** 2) + 1e-6
            k1 = np.sqrt((vd / a ** 2) ** 2 + (vx / b ** 2) ** 2 + (va / m ** 2) ** 2) + 1e-6
            e = k0 * (k0 - 1) / k1
            if best is None:
                best, arc = e, self.arc[i] + t * L
            else:
                if want_arc:
                    arc = np.where(e < best, self.arc[i] + t * L, arc)
                best = np.minimum(best, e)
        return (best, arc) if want_arc else best


class Blob:
    """an ellipsoid turned by `turn` radians in the plane of the body; its first radius is x, then along the turned up and forward axes. k < 0 carves"""

    def __init__(self, part, c, r, turn=0., k=.05):
        self.part, self.c, self.r, self.k = part, np.asarray(c, float), np.asarray(r, float), k
        self.cs, self.sn = np.cos(turn), np.sin(turn)

    def bounds(self, m):
        r = self.r.max() + m
        return self.c - r, self.c + r

    def dist(self, x, y, f, want_arc=False):
        X, Y, Z = x - self.c[0], y - self.c[1], f - self.c[2]
        U, V = Y * self.cs - Z * self.sn, Y * self.sn + Z * self.cs
        a, b, c = self.r
        k0 = np.sqrt((X / a) ** 2 + (U / b) ** 2 + (V / c) ** 2) + 1e-6
        k1 = np.sqrt((X / a ** 2) ** 2 + (U / b ** 2) ** 2 + (V / c ** 2) ** 2) + 1e-6
        return k0 * (k0 - 1) / k1


class Volume:
    """one half is worked out, the other is its mirror image"""

    def __init__(self, prims, h, noise=None, floor=True):
        lo = np.min([p.bounds(.03)[0] for p in prims], 0)
        hi = np.max([p.bounds(.03)[1] for p in prims], 0)
        lo[1] = min(lo[1], -.03)
        w = max(-lo[0], hi[0])
        nx = int(np.ceil(w / h)) + 2
        self.h, self.lo = h, np.array([-(nx - .5) * h, lo[1] - 2 * h, lo[2] - 2 * h])
        self.shape = (2 * nx, int((hi[1] - lo[1]) / h) + 5, int((hi[2] - lo[2]) / h) + 5)
        ax = [self.lo[i] + np.arange(self.shape[i], dtype=F) * h for i in range(3)]
        half = np.full((nx,) + self.shape[1:], 2., F)
        hx = ax[0][nx:]
        for p in prims:
            m = max(abs(p.k), .04) + 3 * h
            a, b = p.bounds(m)
            s = []
            for i, c in enumerate((hx, ax[1], ax[2])):
                s.append(slice(max(0, int(np.searchsorted(c, a[i]))), max(0, int(np.searchsorted(c, b[i])))))
            if any(q.stop <= q.start for q in s):
                continue
            d = p.dist(hx[s[0]][:, None, None], ax[1][s[1]][None, :, None], ax[2][s[2]][None, None, :]).astype(F)
            s = tuple(s)
            half[s] = smin(half[s], d, p.k) if p.k >= 0 else -smin(-half[s], d, -p.k)
        if noise is not None:
            near = np.nonzero(np.abs(half) < .08)
            half[near] += noise(hx[near[0]], ax[1][near[1]], ax[2][near[2]]).astype(F)
        if floor:
            half = np.maximum(half, -ax[1][None, :, None])
        self.D = np.concatenate([half[::-1], half])

    def at(self, P):
        g = (np.asarray(P) - self.lo) / self.h
        i = np.clip(np.floor(g).astype(int), 0, np.array(self.shape) - 2)
        t = np.clip(g - i, 0, 1)
        out = 0
        for a in (0, 1):
            for b in (0, 1):
                for c in (0, 1):
                    w = (t[:, 0] if a else 1 - t[:, 0]) * (t[:, 1] if b else 1 - t[:, 1]) * (t[:, 2] if c else 1 - t[:, 2])
                    out = out + w * self.D[i[:, 0] + a, i[:, 1] + b, i[:, 2] + c]
        return out

    def normal(self, P, e=None):
        e = e or self.h * 1.2
        g = np.stack([self.at(P + d) - self.at(P - d) for d in np.eye(3) * e], 1)
        return g / (np.linalg.norm(g, axis=1, keepdims=True) + 1e-9)

    def mesh(self):
        D = self.D
        S = D < 0
        n = S[:-1].astype(np.int8) + S[1:]
        n = n[:, :-1] + n[:, 1:]
        n = n[:, :, :-1] + n[:, :, 1:]
        cells = np.argwhere((n > 0) & (n < 8))
        index = np.full(n.shape, -1, np.int64)
        index[tuple(cells.T)] = np.arange(len(cells))
        corner = np.array([[a, b, c] for a in (0, 1) for b in (0, 1) for c in (0, 1)])
        val = np.stack([D[tuple((cells + c).T)] for c in corner], 1)
        pos, cnt = np.zeros((len(cells), 3)), np.zeros(len(cells))
        for i in range(8):
            for j in range(i + 1, 8):
                if np.abs(corner[i] - corner[j]).sum() != 1:
                    continue
                a, b = val[:, i], val[:, j]
                hit = (a < 0) != (b < 0)
                t = (a / np.where(hit, a - b, 1))[:, None]
                pos += np.where(hit[:, None], corner[i] + (corner[j] - corner[i]) * t, 0)
                cnt += hit
        V = self.lo + (cells + pos / cnt[:, None]) * self.h
        T = []
        for ax in range(3):
            o = [i for i in range(3) if i != ax]
            A = np.take(S, range(S.shape[ax] - 1), ax)
            B = np.take(S, range(1, S.shape[ax]), ax)
            e = np.argwhere(A != B)
            e = e[(e[:, o[0]] > 0) & (e[:, o[1]] > 0) & (e[:, o[0]] < n.shape[o[0]]) & (e[:, o[1]] < n.shape[o[1]])]
            q = []
            for da, db in ((-1, -1), (0, -1), (0, 0), (-1, 0)):
                c = e.copy()
                c[:, o[0]] += da
                c[:, o[1]] += db
                q.append(index[tuple(c.T)])
            q = np.stack(q, 1)
            T += [q[:, [0, 1, 2]], q[:, [0, 2, 3]]]
        T = np.concatenate(T)
        T = T[(T >= 0).all(1)]
        N = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
        out = (N * self.normal(V[T].mean(1))).sum(1) < 0
        T[out] = T[out][:, ::-1]
        return V, T


# ------------------------------------------------------------------------------------------------ noise
def _hash(i, j, k, seed):
    h = (i.astype(np.uint32) * np.uint32(374761393) + j.astype(np.uint32) * np.uint32(668265263) + k.astype(np.uint32) * np.uint32(2147483647) + np.uint32(seed * 144665 + 1274126177))
    h = (h ^ (h >> np.uint32(13))) * np.uint32(1274126177)
    h = (h ^ (h >> np.uint32(16))) * np.uint32(2654435761)
    return ((h ^ (h >> np.uint32(15))) & np.uint32(0xffffff)).astype(F) / F(0xffffff)


def noise(P, seed=0):
    """smooth value noise 0..1, P: n x 3"""
    i = np.floor(P).astype(np.int64)
    t = (P - i).astype(F)
    t = t * t * (3 - 2 * t)
    out = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = (t[:, 0] if a else 1 - t[:, 0]) * (t[:, 1] if b else 1 - t[:, 1]) * (t[:, 2] if c else 1 - t[:, 2])
                out = out + w * _hash(i[:, 0] + a, i[:, 1] + b, i[:, 2] + c, seed)
    return out


def fbm(P, seed=0, octaves=3):
    s, a, tot = 0, 1., 0.
    for o in range(octaves):
        s = s + a * noise(P * 2.03 ** o + o * 7.7, seed + o)
        tot += a
        a *= .5
    return s / tot


def cells(P, seed=0):
    """distance to the nearest and the second nearest of scattered points, one per unit cube"""
    i = np.floor(P).astype(np.int64)
    a = np.full(len(P), 9., F)
    b = a.copy()
    for x in (-1, 0, 1):
        for y in (-1, 0, 1):
            for z in (-1, 0, 1):
                c = i + (x, y, z)
                o = np.stack([_hash(c[:, 0], c[:, 1], c[:, 2], seed + s) for s in (11, 12, 13)], 1)
                d = ((c + .1 + .8 * o - P) ** 2).sum(1).astype(F)
                b = np.where(d < a, a, np.minimum(b, d))
                a = np.minimum(a, d)
    return np.sqrt(a), np.sqrt(b)


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------------------------------------------ small parts made directly as triangles
def tube(path, sides, twist=0., caps=True):
    """path: x, y, f, radius [, second radius]"""
    P = np.asarray(path, float)
    V, T = [], []
    d = np.gradient(P[:, :3], axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
    ref = np.array([1., 0, 0]) if abs(d[0][0]) < .8 else np.array([0, 1., 0])
    for i, p in enumerate(P):
        a = np.cross(d[i], ref)
        a /= np.linalg.norm(a) + 1e-9
        b = np.cross(a, d[i])
        ref = b
        r2 = p[4] if P.shape[1] > 4 else p[3]
        for j in range(sides):
            w = 2 * np.pi * j / sides + twist * i
            V.append(p[:3] + a * np.cos(w) * p[3] + b * np.sin(w) * r2)
    n = len(P)
    for i in range(n - 1):
        for j in range(sides):
            a, b, c, e = i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + j, (i + 1) * sides + (j + 1) % sides
            T += [(a, b, c), (b, e, c)]
    if caps:
        for i, flip in ((0, True), (n - 1, False)):
            V.append(P[i, :3])
            for j in range(sides):
                t = (len(V) - 1, i * sides + j, i * sides + (j + 1) % sides)
                T.append(t[::-1] if flip else t)
    return fix(np.array(V), np.array(T))


def fix(V, T):
    """outward triangles for a closed body"""
    a, b, c = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]
    if (a * np.cross(b, c)).sum() < 0:
        T = T[:, ::-1]
    return V, T


def sheet(front, back):
    """a closed leaf from two grids of points (rows x columns x 3) that share their rim"""
    r, c = front.shape[:2]
    V = np.concatenate([front.reshape(-1, 3), back.reshape(-1, 3)])
    T = []
    for i in range(r - 1):
        for j in range(c - 1):
            a, b, d, e = i * c + j, i * c + j + 1, (i + 1) * c + j, (i + 1) * c + j + 1
            T += [(a, b, d), (b, e, d)]
            a, b, d, e = a + r * c, b + r * c, d + r * c, e + r * c
            T += [(a, d, b), (b, d, e)]
    T = np.array(T)
    # drop slivers where both grids meet
    ar = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1)
    return fix(V, T[ar > 1e-9])


def ball(c, r, n=8, m=6):
    path = [(c[0], c[1] + r * np.sin(a), c[2], max(1e-4, r * np.cos(a))) for a in np.linspace(-np.pi / 2, np.pi / 2, m)]
    return tube(path, n, caps=False)


def leaf_ear(base, tip, wide, normal, cup, rows, cols, thick=.008, round_=.42):
    """an ear: from base to tip, `wide` = half width, opening towards `normal`, hollow by `cup`"""
    base, tip, nn = (np.asarray(v, float) for v in (base, tip, normal))
    d = tip - base
    L = np.linalg.norm(d)
    d /= L
    s = np.cross(d, nn)
    s /= np.linalg.norm(s)
    n = np.cross(s, d)
    fr, bk = np.zeros((rows, cols, 3)), np.zeros((rows, cols, 3))
    for i in range(rows):
        t = i / (rows - 1)
        w = wide * (np.sin(np.pi * min(1, t ** round_ * .93 + .07)) ** .8 * .92 + .08 * (1 - t)) if t < 1 else 0
        w = max(w, wide * .5 * (1 - t) ** 2)
        for j in range(cols):
            q = j / (cols - 1) * 2 - 1
            edge = np.sqrt(max(0, 1 - q * q)) * (1 - t ** 4)
            p = base + d * L * t + s * w * q * (1 - .12 * q * q) + n * cup * (q * q - .5) * (1 - t * .6) * w / wide
            fr[i, j] = p - n * cup * .1 * edge
            bk[i, j] = p - n * (cup * .1 + thick) * (edge + .0) - n * thick * .2
    return sheet(fr, bk)
