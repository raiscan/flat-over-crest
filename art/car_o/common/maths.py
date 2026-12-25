"""Shared maths of the two vans, numpy only, so that the shape can be looked at without Blender (from art/car_k, art/car_a)."""
import math
import numpy as np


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


def outline(front_y, side_x, rear_y, rf, rr, counts, hf=0.62, ys=None):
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
    ys = (np.linspace(yb, yc, Ns + 1) if ys is None else ys(yb, yc, Ns))[:-1]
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
    tl = r / np.tan(ang / 2)
    tauA = np.clip(1 - tl / L1, 0.3, 1)
    A = P_wall(tauA)
    TA = unit(P_wall(tauA + e) - P_wall(tauA - e))
    hc = np.sqrt(d2[:, 0] ** 2 + d2[:, 1] ** 2)
    dB = tl * hc
    B = top(dB)
    TB = unit(top(dB - e) - top(dB + e))
    d_in = np.maximum(d_in, dB + 0.030)                  # the top band starts behind the rounding, never inside it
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
    ring = top(d_in)[:, :2].copy()
    if fill:                                             # the inner ring must run round its corners without doubling back
        w = np.zeros(Nu)
        for c in (i1, i2): w[max(1, c - 9):min(Nu - 1, c + 10)] = 0.5
        for _ in range(12): ring[1:-1] += w[1:-1, None] * ((ring[:-2] + ring[2:]) / 2 - ring[1:-1])
        sg = np.sign(ring[i2, 1] - ring[i1, 1]); step = 0.0015
        for i in range(i1 + 1, i2 + 1): ring[i, 1] = sg * max(sg * ring[i, 1], sg * ring[i - 1, 1] + step)
    Bxy = B[:, :2]
    for j in range(1, Nband + 1):
        xy = Bxy + (ring - Bxy) * j / Nband
        rows.append(np.concatenate([xy, Tfun(xy[:, 0], xy[:, 1])[:, None]], 1))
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
        Z = Tfun(Pc[..., 0].ravel(), Pc[..., 1].ravel()).reshape(J + 1, K + 1)
        Gi = np.concatenate([Pc, Z[..., None]], 2)
        off = Nu * Nrib
        verts.append(Gi.reshape(-1, 3))
        for j in range(J):
            for kk in range(K):
                a = off + j * (K + 1) + kk
                quads.append((a, a + 1, a + K + 2, a + K + 1))
    return np.concatenate(verts, 0), quads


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


