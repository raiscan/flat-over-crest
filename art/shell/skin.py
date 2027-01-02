"""Bodies shaped by air, for the cars with fans. Pure numpy.
A body is one function F(x, y, z): below zero inside, metres outside, near the skin close to the true distance. Parts are lofts along the car, joined with
soft seams; the skin is taken from F with an even net, laid exactly onto it, and its normals are the slope of F: light runs over it without facets.
Shut lines, windows and openings are cut into the finished net along functions of their own. x right, y nose, z up; every body is symmetric, F gets |x|."""
import numpy as np


class Curve:
    """natural cubic spline through (place, value) pairs, straight on at both ends"""
    def __init__(s, *P):
        x, y = np.array(sorted(P), float).T; n = len(x); h = np.diff(x); A = np.eye(n); b = np.zeros(n)
        for i in range(1, n - 1): A[i, i - 1:i + 2] = h[i - 1], 2 * (h[i - 1] + h[i]), h[i]; b[i] = 3 * ((y[i + 1] - y[i]) / h[i] - (y[i] - y[i - 1]) / h[i - 1])
        c = np.linalg.solve(A, b); s.x, s.y, s.c, s.h = x, y, c, h; s.b = (y[1:] - y[:-1]) / h - h * (2 * c[:-1] + c[1:]) / 3; s.d = (c[1:] - c[:-1]) / (3 * h)
    def __call__(s, v):
        v = np.asarray(v, float); w = np.clip(v, s.x[0], s.x[-1]); i = np.clip(np.searchsorted(s.x, w) - 1, 0, len(s.h) - 1); d = w - s.x[i]; end = np.where(v < s.x[0], s.b[0], s.b[-1] + 2 * s.c[-2] * s.h[-1] + 3 * s.d[-1] * s.h[-1] ** 2)
        return s.y[i] + s.b[i] * d + s.c[i] * d ** 2 + s.d[i] * d ** 3 + end * (v - w)


def const(v): return lambda y: np.full_like(np.asarray(y, float), v)
def step(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * t * (t * (6 * t - 15) + 10)


# ------------------------------------------------------------------ joining
def join(a, b, k):
    """both together; where they meet the seam is filled softly over about k metres"""
    h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * h * k / 6
def meet(a, b, k): return -join(-a, -b, k)                                  # only what lies in both, the edge rounded over about k
def carve(a, b, k): return meet(a, -b, k)                                  # a without b


# ------------------------------------------------------------------ parts
def _slope(f, x, y, z, e=2e-3): return np.sqrt(sum(((f(x + a, y + b, z + c) - f(x - a, y - b, z - c)) / (2 * e)) ** 2 for a, b, c in ((e, 0, 0), (0, e, 0), (0, 0, e))))
def true(f, least=0.3):
    """divides a function by its own slope, so that it tells metres"""
    return lambda x, y, z: f(x, y, z) / np.maximum(_slope(f, x, y, z), least)


def loft(y0, y1, x, w, top, mid, bot, nt=2.6, nb=2.6, cap=(0.12, 0.12)):
    """sections along the car between y0 (tail end) and y1 (nose end). x: middle, w: half width, top, mid, bot: heights of roof, widest line and floor, all curves over y; nt, nb: how square the
    upper and lower half are (2 an ellipse); cap: how long the round ends are"""
    cv = lambda v: v if callable(v) else const(v); x, w, top, mid, bot, nt, nb = map(cv, (x, w, top, mid, bot, nt, nb))
    def f(X, Y, Z):
        q = np.clip(Y, y0 + 1e-4, y1 - 1e-4); m = mid(q); t0 = np.clip((q - y0) / cap[0], 0, 1); t1 = np.clip((y1 - q) / cap[1], 0, 1); e = np.sqrt(1 - (1 - t0) ** 2) * np.sqrt(1 - (1 - t1) ** 2)
        W = np.maximum(w(q) * e, 1e-3); A = np.maximum((top(q) - m) * e, 1e-3); B = np.maximum((m - bot(q)) * e, 1e-3); up = Z > m; H = np.where(up, A, B); n = np.where(up, nt(q), nb(q))
        u = np.abs(X - x(q)) / W; v = np.abs(Z - m) / H; r = (u ** n + v ** n + 1e-12) ** (1 / n); out = np.maximum(np.maximum(Y - y1, y0 - Y), 0); return (r - 1) * np.minimum(W, np.maximum(A, B)) + out
    def g(X, Y, Z, e=2e-3):                                                 # at a round end the value changes so steeply along the car that a point far beside it would seem near: that share of the slope counts no more than the others, as it does beyond the end
        d = lambda a, b, c: (f(X + a, Y + b, Z + c) - f(X - a, Y - b, Z - c)) / (2 * e); q = np.hypot(d(e, 0, 0), d(0, 0, e)); return f(X, Y, Z) / np.maximum(np.hypot(q, np.minimum(np.abs(d(0, e, 0)), q)), .3)
    return g


def below(T): return true(lambda x, y, z: z - T(x, y))                      # everything under the height T(x, y)
def above(T): return true(lambda x, y, z: T(x, y) - z)
def inside(S): return true(lambda x, y, z: x - S(y, z))                     # everything nearer to the middle than S(y, z)
def behind(P): return true(lambda x, y, z: y - P(x, z))                     # everything towards the tail of P(x, z)
def ahead(P): return true(lambda x, y, z: P(x, z) - y)
def ball(cx, cy, cz, a, b, c): return true(lambda x, y, z: (np.sqrt(((x - cx) / a) ** 2 + ((y - cy) / b) ** 2 + ((z - cz) / c) ** 2) - 1) * min(a, b, c))

def box(x, y, z, a, b, c, r):
    """a box round 0 with half sides a, b, c and rounded edges; x, y, z may be bent before"""
    p, q, s = np.abs(x) - a + r, np.abs(y) - b + r, np.abs(z) - c + r; return np.sqrt(np.maximum(p, 0) ** 2 + np.maximum(q, 0) ** 2 + np.maximum(s, 0) ** 2) + np.minimum(np.maximum(np.maximum(p, q), s), 0) - r

def wells(y, r, room, front, rear, wing=.50, skin=.020, deep=.055):
    """room for the wheels: rounds of radius room, r above the road, inwards to front and rear. f: the body without them; nearer to the middle than wing they stay below its skin, so that a wheel can steer under the bonnet; there, out of sight, the room is higher by deep, for a wheel that comes up while it is turned"""
    arch = lambda X, Y, Z, q: np.minimum(np.maximum(np.hypot(Y - y, Z - r) - q, front - X), np.maximum(np.hypot(Y + y, Z - r) - q, rear - X))
    return lambda X, Y, Z, f: np.minimum(np.maximum(arch(X, Y, Z, room), f + skin - 2 * step(wing, wing + .12, X) - 2 * step(.30, .22, Z)), np.maximum(np.maximum(arch(X, Y, Z, room + deep), f + skin), r - Z))


# ------------------------------------------------------------------ the net
def grad(F, P, e=1e-4):
    x, y, z = P.T; f = lambda a, b, c: F(np.abs(x + a), y + b, z + c); return np.stack([f(e, 0, 0) - f(-e, 0, 0), f(0, e, 0) - f(0, -e, 0), f(0, 0, e) - f(0, 0, -e)], 1) / (2 * e)


def settle(F, P, n=4, hold=None):
    """moves points onto the skin; hold: those that stay in the middle of the car"""
    P = P.copy()
    for _ in range(n):
        g = grad(F, P); f = F(np.abs(P[:, 0]), P[:, 1], P[:, 2]); d = g * (f / np.maximum((g * g).sum(1), 1e-3))[:, None]; L = np.linalg.norm(d, axis=1); P -= d * np.minimum(1, 0.01 / np.maximum(L, 1e-9))[:, None]
        if hold is not None: P[hold, 0] = 0
    return P


def net(F, y0, y1, half, z0, z1, h=0.012):
    """the right half of the skin F = 0 as triangles; its edge lies exactly in the middle of the car"""
    X = np.arange(-h / 2, half + 2 * h, h); Y = np.arange(y0 - 2 * h, y1 + 3 * h, h); Z = np.arange(z0 - 2 * h, z1 + 3 * h, h); f = np.empty((len(X), len(Y), len(Z)), np.float32)
    for i in range(0, len(Y), 64): f[:, i:i + 64] = np.broadcast_to(F(np.abs(X)[:, None, None], Y[None, i:i + 64, None], Z[None, None]), f[:, i:i + 64].shape)
    s = f < 0; C = [s[a:len(X) - 1 + a, b:len(Y) - 1 + b, c:len(Z) - 1 + c] for a in (0, 1) for b in (0, 1) for c in (0, 1)]; n = sum(c.astype(np.int8) for c in C); on = (n > 0) & (n < 8); idx = np.full(on.shape, -1, np.int64); I = np.argwhere(on); idx[on] = np.arange(len(I))
    acc = np.zeros((len(I), 3)); cnt = np.zeros(len(I)); corner = np.array([(a, b, c) for a in (0, 1) for b in (0, 1) for c in (0, 1)]); v = np.stack([f[tuple((I + c).T)] for c in corner], 1)
    for a in range(8):
        for b in range(a + 1, 8):
            if np.abs(corner[a] - corner[b]).sum() != 1: continue
            k = (v[:, a] < 0) != (v[:, b] < 0); t = v[k, a] / (v[k, a] - v[k, b]); acc[k] += corner[a] + (corner[b] - corner[a]) * t[:, None]; cnt[k] += 1
    P = (I + acc / cnt[:, None]) * h + [X[0], Y[0], Z[0]]; Q = []
    for ax in range(3):                                                     # every grid line that pierces the skin joins the four cells round it
        lo = [slice(1, -1)] * 3; lo[ax] = slice(0, -1); hi = list(lo); hi[ax] = slice(1, None); A, B = s[tuple(lo)], s[tuple(hi)]; J = np.argwhere(A != B); J += [0 if i == ax else 1 for i in range(3)]; u, w = (ax + 1) % 3, (ax + 2) % 3; eu, ew = np.eye(3, dtype=int)[u], np.eye(3, dtype=int)[w]
        q = np.stack([idx[tuple((J - d).T)] for d in (eu * 0, eu, eu + ew, ew)], 1); Q.append(np.where(s[tuple(J.T)][:, None], q, q[:, ::-1]))
    Q = np.concatenate(Q); Q = Q[(Q >= 0).all(1)]; mid = I[:, 0] == 0; P[mid, 0] = 0; P = settle(F, P, hold=mid)
    a, b, c, d = (P[Q[:, i]] for i in range(4)); short = np.linalg.norm(a - c, axis=1) <= np.linalg.norm(b - d, axis=1); T = np.concatenate([np.where(short[:, None], Q[:, [0, 1, 2]], Q[:, [0, 1, 3]]), np.where(short[:, None], Q[:, [0, 2, 3]], Q[:, [1, 2, 3]])]); return P, T


EXACT = [False]                                                             # find the place of a cut by halving instead of by a straight line: closes shut lines with sharp corners (the rallycross cars; the others were made without)
def cut(P, T, L, g, F=None, eps=2e-4):
    """splits every triangle along g(points) = 0. L: one label per triangle, handed on. Returns P, T, L and for every triangle whether it lies where g < 0"""
    v = g(P); v = np.where(np.abs(v) < eps, 0.0, v); s = np.sign(v).astype(int); S = s[T]; hit = (S.min(1) < 0) & (S.max(1) > 0); out, lab = [T[~hit]], [L[~hit]]; t, l = T[hit], L[hit]
    if len(t):
        E = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); x = s[E[:, 0]] * s[E[:, 1]] < 0; key, inv = np.unique(E[x], axis=0, return_inverse=True); a, b = key.T; k = v[a] / (v[a] - v[b])
        if EXACT[0]:
            lo, hi, sa = np.zeros(len(a)), np.ones(len(a)), np.sign(v[a])
            for _ in range(12): w = np.sign(g(P[a] + (P[b] - P[a]) * k[:, None])) == sa; lo, hi = np.where(w, k, lo), np.where(w, hi, k); k = (lo + hi) / 2
        k = k[:, None]; new = P[a] + (P[b] - P[a]) * k; hold = (P[a, 0] == 0) & (P[b, 0] == 0)
        if F is not None: new = settle(F, new, 2, hold)
        at = np.full(len(E), -1); at[x] = len(P) + inv.ravel(); at = at.reshape(3, -1).T; P = np.concatenate([P, new]); many = (at >= 0).sum(1)
        for r in range(3):                                                  # turned so that the odd corner (or the corner on the line) comes first
            q = np.roll(np.arange(3), -r); A, B, C = t[:, q].T; ab, bc, ca = at[:, q].T; two = (many == 2) & (ab >= 0) & (ca >= 0); one = (many == 1) & (bc >= 0)
            for m, tri in ((two, (A, ab, ca)), (two, (ab, B, C)), (two, (ab, C, ca)), (one, (A, B, bc)), (one, (A, bc, C))): out.append(np.stack([c[m] for c in tri], 1)); lab.append(l[m])
    T, L = np.concatenate(out), np.concatenate(lab); v = np.concatenate([v, np.zeros(len(P) - len(v))]); return P, T, L, v[T].sum(1) < 0


class Body:
    """the skin of a car with its labels. Everything is worked on the right half and mirrored at the end"""
    def __init__(s, F, box, h=0.012): s.F = F; s.P, s.T = net(F, *box, h); s.L = np.zeros(len(s.T), int); s.names = ['paint']
    def mark(s, name, g, where=None):
        """names the part of the skin where g(x, y, z) < 0; where: a rough test that keeps cuts out of other parts of the car"""
        f = lambda P: g(P[:, 0], P[:, 1], P[:, 2]); s._cut(f, where, name)
    def _cut(s, f, where, name):
        if name not in s.names: s.names.append(name)
        c = s.P[s.T].mean(1); k = np.ones(len(c), bool) if where is None else where(c[:, 0], c[:, 1], c[:, 2]); P, T, L, neg = cut(s.P, s.T[k], s.L[k], f, s.F); L = np.where(neg, s.names.index(name), L); s.P = P; s.T = np.concatenate([s.T[~k], T]); s.L = np.concatenate([s.L[~k], L])
    def line(s, g, where=None, wide=0.0022):
        """a shut line along g = 0"""
        c = s.P[s.T].mean(1); k = np.ones(len(c), bool) if where is None else where(c[:, 0], c[:, 1], c[:, 2]); P, T, L, _ = cut(s.P, s.T[k], s.L[k], lambda P: g(P[:, 0], P[:, 1], P[:, 2]), s.F); s.P = P; s.T = np.concatenate([s.T[~k], T]); s.L = np.concatenate([s.L[~k], L])      # first points on the line itself, else a narrow gap slips through between two corners
        s._cut(lambda P: np.abs(g(P[:, 0], P[:, 1], P[:, 2])) - wide, where, 'gap')
    def done(s):
        """{name: (points, triangles, normals)} of the whole car; what is named 'hole' or 'gap' is left out"""
        n = grad(s.F, s.P); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); n[s.P[:, 0] == 0, 0] = 0; out = {}
        for i, name in enumerate(s.names):
            t = s.T[s.L == i]
            if name in ('hole', 'gap') or not len(t): continue
            u, inv = np.unique(t, return_inverse=True); p, m, t = s.P[u], n[u], inv.reshape(-1, 3); out[name] = np.concatenate([p, p * (-1, 1, 1)]), np.concatenate([t, t[:, ::-1] + len(p)]), np.concatenate([m, m * (-1, 1, 1)])
        return out


# ------------------------------------------------------------------ simple solids, for what is bolted on
def rings(R, closed=True, caps=False):
    """skin over a list of equal rings of points"""
    n = len(R[0]); P = np.concatenate([np.asarray(r, float) for r in R]); T = []
    for i in range(len(R) - 1):
        for j in range(n if closed else n - 1): k = (j + 1) % n; a, b, c, d = i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j; T += [(a, b, c), (a, c, d)]
    if caps: T += [(0, k + 1, k) for k in range(1, n - 1)] + [((len(R) - 1) * n, (len(R) - 1) * n + k, (len(R) - 1) * n + k + 1) for k in range(1, n - 1)]
    return P, np.array(T), None
def lathe(prof, at, axis=0, segs=64):
    """prof: (radius, way along the axis) pairs, turned about an axis (0 x, 1 y, 2 z) through `at`"""
    a = np.linspace(0, 2 * np.pi, segs, endpoint=False); u, w = [(1, 2), (2, 0), (0, 1)][axis]; R = []
    for r, d in prof: q = np.zeros((segs, 3)); q[:, axis] = d; q[:, u] = r * np.cos(a); q[:, w] = r * np.sin(a); R.append(q + at)
    return rings(R)
def twin(m): P, T, n = m; return np.concatenate([P, P * (-1, 1, 1)]), np.concatenate([T, T[:, ::-1] + len(P)]), None if n is None else np.concatenate([n, n * (-1, 1, 1)])
def poly(px, py, pts, r=0.0):
    """signed distance to a polygon whose corners are rounded with r"""
    p = np.array(pts, float); a = 0.5 * np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1]); p = p if a > 0 else p[::-1]
    if r:
        q = np.roll(p, 1, 0); n = np.roll(p, -1, 0); d1 = p - q; d2 = n - p; d1 /= np.linalg.norm(d1, axis=1, keepdims=True); d2 /= np.linalg.norm(d2, axis=1, keepdims=True); n1 = np.stack([-d1[:, 1], d1[:, 0]], 1); n2 = np.stack([-d2[:, 1], d2[:, 0]], 1); p = p + (n1 + n2) * (r / (1 + (n1 * n2).sum(1)))[:, None]
    px, py = np.broadcast_arrays(np.asarray(px, float), np.asarray(py, float)); d = np.full(px.shape, 1e9); ins = np.zeros(px.shape, bool)
    for a, b in zip(p, np.roll(p, -1, 0)):
        e = b - a; wx, wy = px - a[0], py - a[1]; t = np.clip((wx * e[0] + wy * e[1]) / (e @ e), 0, 1); d = np.minimum(d, np.hypot(wx - e[0] * t, wy - e[1] * t)); ins ^= ((a[1] > py) != (b[1] > py)) & (px < (b[0] - a[0]) * (py - a[1]) / (b[1] - a[1] + 1e-18) + a[0])
    return np.where(ins, -d, d) - r
def save(path, parts):
    """parts: {name of the material: list of (points, triangles, normals or None)}"""
    out = {}
    for name, ms in parts.items():
        for i, (P, T, n) in enumerate(ms if isinstance(ms, list) else [ms]): k = '%s.%d' % (name, i); out[k + '.P'] = P.astype(np.float32); out[k + '.T'] = T.astype(np.int32); out[k + '.N'] = np.zeros((0, 3), np.float32) if n is None else n.astype(np.float32)
    np.savez_compressed(path, **out)


def aim(m, z, at):
    """turns a solid made round the z axis so that it looks along z, and puts it at its place"""
    z = np.array(z, float) / np.linalg.norm(z); x = np.cross((0, 1, 0) if abs(z[1]) < .9 else (0, 0, 1), z); x /= np.linalg.norm(x); return m[0] @ np.stack([x, np.cross(z, x), z]) + np.array(at, float), m[1], None


def tube(way, r, segs=12):
    """a round bar along points; r: one radius or one for each point"""
    way = np.array(way, float); r = np.broadcast_to(r, len(way)); R = []; t = np.gradient(way, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); up = np.eye(3)[min((2, 1, 0), key=lambda k: np.abs(t[:, k]).max() > .93)]      # a direction in which it never runs
    for p, d, q in zip(way, t, r): u = np.cross(up, d); u /= np.linalg.norm(u); w = np.cross(d, u); a = np.linspace(0, 2 * np.pi, segs, endpoint=False)[:, None]; R.append(p + q * (np.cos(a) * u + np.sin(a) * w))
    return rings(R, caps=True)


def plate(edge, thick, frame):
    """a flat sheet with a round rim: edge: points (a, b) of its outline, frame(a, b, t): place in the car, t across the sheet"""
    e = np.array(edge, float); c = e.mean(0); R = [[frame(*(c + (p - c) * k), t) for p in e] for k, t in ((.02, -thick), (.985, -thick), (1.0, -thick * .4), (1.0, thick * .4), (.985, thick), (.02, thick))]; return rings(R)


def foil(span, chord, at, thick=.10, camber=-.06):
    """a wing upside down: span: x places, chord(x), at(x): place (y, z) of its leading edge and its angle"""
    t = np.linspace(0, np.pi, 15); s = (1 - np.cos(t)) / 2; h = thick * 2.6 * (.2969 * np.sqrt(s) - .126 * s - .3516 * s ** 2 + .2843 * s ** 3 - .1036 * s ** 4); m = camber * 4 * s * (1 - s); sec = np.concatenate([np.stack([s, m + h], 1), np.stack([s, m - h], 1)[-2:0:-1]]); R = []
    for x in span: c = chord(x); y, z, a = at(x); R.append([(x, y - c * (np.cos(a) * u - np.sin(a) * v), z + c * (np.sin(a) * u + np.cos(a) * v)) for u, v in sec])
    return rings(R, caps=True)


def spoke(at, rows, end=(1, .72)):
    """one arm of a rim. at: middle of the wheel; rows: (radius, angle, how far out along the axle, half width, thickness); a ridge runs along its face. end: how wide and how high its shoulders are"""
    R = []
    for q, a, o, h, t in rows: c = np.array(at) + (o, 0, 0); d = np.array([0, np.cos(a), np.sin(a)]); e = np.array([0, -np.sin(a), np.cos(a)]); R.append([c + d * q + e * h * u + np.array([t * (v - 1), 0, 0]) for u, v in ((-end[0], 0), (-end[0], end[1]), (-.16, 1), (.16, 1), (end[0], end[1]), (end[0], 0))])
    return rings(R, caps=True)


def swirl(n=9, sweep=.55):
    """blades swept back like those of a fan"""
    def make(at, r, w, k):
        S = []
        for i in range(n):
            a = 2 * np.pi * i / n; R = []
            for q in np.linspace(.040, .214 * k, 9): f = (q - .04) / (.214 * k - .04); b = a + sweep * f ** 1.3; d = np.array([0, np.cos(b), np.sin(b)]); e = np.array([0, -np.sin(b), np.cos(b)]); c = np.array(at) + (w * (.62 + .20 * f), 0, 0) + d * q; o = .013 + .022 * f; R.append([c - e * o + (.004, 0, 0), c + e * o + (.004, 0, 0), c + e * o * .8 - (.02, 0, 0), c - e * o * .8 - (.02, 0, 0)])
            S.append(rings(R, caps=True))
        return [('rim', m) for m in (lathe([(.228 * k, w * .80), (.222 * k, w * .86), (.205 * k, w * .60), (.196 * k, -w * .2), (.20 * k, -w * .8)], at), lathe([(.001, w * .74), (.040, w * .72), (.058, w * .55), (.060, 0)], at, segs=32), *S)]
    return make


def split(n=5):
    """forged: strong straight arms in pairs, sharp along the middle, one solid piece at the root and parted further out, deep towards the hub; one large nut; a bright edge"""
    def make(at, r, w, k):
        S = []; far = .2135 * k; out = lambda q: w * (.06 + .78 * ((q - .038) / (far - .038)) ** .60); a0, a1 = .16, .285      # the face dives inwards towards the nut; half the angle between a pair, at the root and at the rim
        for i in range(n):
            a = 2 * np.pi * i / n + .3; way = [np.array([.040 * np.cos(a0), .040 * np.sin(a0)]) * (1 - f) + np.array([far * np.cos(a1), far * np.sin(a1)]) * f for f in np.linspace(0, 1, 9)]; F_ = np.linspace(0, 1, 9)
            for s in (-1, 1): S.append(spoke(at, [(np.hypot(*p), a + s * np.arctan2(p[1], p[0]), out(np.hypot(*p)), .0200 - .0048 * f, .054 - .022 * f) for p, f in zip(way, F_)], (1, .52)))
            S.append(spoke(at, [(np.hypot(*p), a, out(np.hypot(*p)) - .010, abs(p[1]) * (1 if f < .3 else .75), .040) for p, f in list(zip(way, F_))[:5]], (1, .9)))      # solid between the two as far as the middle
        nut = [(.0330, w * .02), (.0330, w * .02 + .024), (.0270, w * .02 + .031), (.0150, w * .02 + .031), (.0125, w * .02 + .015), (.0005, w * .02 + .015)]
        return [('rim', m) for m in (lathe([(.2245 * k, w * .79), (.2215 * k, w * .87), (.2140 * k, w * .87), (.2075 * k, w * .70), (.2010 * k, w * .30), (.1990 * k, -w * .3), (.2060 * k, -w * .8)], at), lathe([(.056, -w * .2), (.056, w * .06), (.049, w * .12), (.030, w * .12)], at, segs=40), *S)] + [('metal_bright/chrome', lathe([(.2262 * k, w * .800), (.2262 * k, w * .872), (.2205 * k, w * .884), (.2195 * k, w * .860)], at)), ('metal_dark', lathe(nut, at, segs=6))]
    return make


def racing(n=10, cover=False):
    """a racing wheel: a wide flat rim, many thin arms that fork just before it, one coloured nut (material `nut`: another colour on either side). cover: a flat disc over it, as at the back of fast cars"""
    def make(at, r, w, k):
        S = []; far = .2020 * k; out = lambda f: w * (.44 + .34 * f)
        if cover:
            holes = 14; S = [lathe([(.060, w * .74), (.150 * k, w * .800), (.2040 * k, w * .815)], at, segs=112)]; low = [lathe([(.012, 0), (.0002, .0005)], (0, 0, 0), 2, 14) for _ in range(holes)]; S2 = [aim(m, (1, -.042 * np.cos(a), -.042 * np.sin(a)), np.array(at) + (w * .806 + .0008, .172 * k * np.cos(a), .172 * k * np.sin(a))) for m, a in zip(low, 2 * np.pi * np.arange(holes) / holes)]
        else:
            S2 = []
            for i in range(n):
                a = 2 * np.pi * i / n; S.append(spoke(at, [(q, a, out(f), .0072 - .0012 * f, .024 - .006 * f) for f in np.linspace(0, .70, 6) for q in (.044 + (far - .044) * f,)], (1, .55)))
                for s in (-1, 1): S.append(spoke(at, [(q, a + s * np.pi / n * .50 * ((f - .66) / .34) ** 1.2, out(f), .0056, .0195 - .004 * f) for f in np.linspace(.66, 1, 6) for q in (.044 + (far - .044) * f,)], (1, .55)))
        return [('rim', m) for m in (lathe([(.2250 * k, w * .80), (.2235 * k, w * .90), (.2160 * k, w * .905), (.2035 * k, w * .85), (.2000 * k, w * .55), (.1990 * k, -w * .3), (.2060 * k, -w * .8)], at, segs=80), lathe([(.056, 0), (.056, w * .44), (.048, w * .50), (.030, w * .50)], at, segs=40), *S)] + [('trim', m) for m in S2] + [('nut', lathe([(.0330, w * .48), (.0330, w * .48 + .012), (.0270, w * .48 + .030), (.0200, w * .48 + .032), (.0180, w * .48 + .018), (.0005, w * .48 + .018)], at, segs=16))]
    return make


def wheel(x, y, r, wide, style):
    """tyre, [(material, mesh) of the rim], brake disc of a wheel on the right side"""
    w = wide / 2; k = r / .330; at = (x, y, r); tyre = lathe([(.225 * k, -w * .80), (.262 * k, -w * .97), (.300 * k, -w), (r - .008, -w * .90), (r, -w * .74), (r, w * .74), (r - .008, w * .90), (.300 * k, w), (.262 * k, w * .97), (.225 * k, w * .80)], at)
    return tyre, style(at, r, w, k), lathe([(.05, w * .10), (.165, w * .10), (.165, -w * .1), (.05, -w * .1)], at)


def wheels(add, x, y, r, wide, front, rear=None):
    """all four, for the clay; the full model has gravel tyres and brakes of its own (fit.py)"""
    for sy, style in ((1, front), (-1, rear or front)):
        t, R, d = wheel(x, sy * y, r, wide, style); add('wheel/tyre', twin(t)); add('wheel/disc', twin(d))
        for m, g in R: add('wheel/' + m, twin(g)) if m != 'nut' else [add('wheel/' + c, (g[0] * (s, 1, 1), g[1][:, ::s], None)) for s, c in ((1, 'caliper/red'), (-1, 'cage/gold'))]


def fan(x, y, z, r, blades=11, sweep=.45):
    """the ring it runs in, and [hub, blades]: the part that turns, about an axis along the car"""
    ring = lathe([(r + .004, .035), (r + .014, -.040), (r + .020, -.046), (r + .026, -.036), (r + .026, .035)], (x, y, z), 1); hub = lathe([(.001, -.052), (.022, -.046), (.034, -.030), (.036, .02)], (x, y, z), 1, 32); B = []
    for k in range(blades):
        a = 2 * np.pi * k / blades; R = []
        for q in np.linspace(.030, r, 8): f = (q - .03) / (r - .03); b = a - sweep * f; tw = .95 - .55 * f; c = np.array([x, y, z]) + q * np.array([np.cos(b), 0, np.sin(b)]); e = np.array([-np.sin(b), 0, np.cos(b)]); w = .020 + .014 * f; d = e * w * np.cos(tw) + np.array([0, w * np.sin(tw), 0]); n = np.array([0, .0016, 0]); R.append([c - d - n, c + d - n, c + d + n, c - d + n])
        B.append(rings(R, caps=True))
    return ring, [hub, *B]


def make(here, body, bits, name='shape'):
    """builds a car: the skin with its labels, and what is bolted on; writes work/<name>.npz"""
    import os, sys, time; t = time.time(); P = {k: [v] for k, v in body(float(sys.argv[1]) if len(sys.argv) > 1 else .012).items()}
    for k, v in bits().items(): P.setdefault(k, []).extend(v)
    os.makedirs(here + '/work', exist_ok=True); save(here + '/work/%s.npz' % name, P); A = np.concatenate([m[0] for v in P.values() for m in v]); S = P['paint'][0][0]
    print('body %.2f x %.2f x %.2f m; with everything on it %.2f x %.2f x %.2f; %d triangles; %.1f s' % (*np.ptp(S, 0)[[1, 0]], S[:, 2].max(), *np.ptp(A, 0)[[1, 0]], A[:, 2].max(), sum(len(m[1]) for v in P.values() for m in v), time.time() - t))
