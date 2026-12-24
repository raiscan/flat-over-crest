"""Feature-line lofts: crowned planes between feature lines with rolled edges."""
import numpy as np
from common import unit


def section(V, crown, rad, ns, nf, flip=1.0):
    """V: (K, N, 3) feature points per row. crown[k]: bulge of segment k (scalar or (N,)). rad[k]: fillet size at vertex k (interior; 0 = sharp).
    ns[k]: samples per segment, nf: samples per fillet. Returns (N, M, 3) and the list of M-indices of the feature vertices."""
    K, N, _ = V.shape
    segs = []
    for k in range(K - 1):
        a, b = V[k], V[k + 1]
        mid = 0.5 * (a + b)
        t = np.gradient(mid, axis=0)
        n = unit(np.cross(b - a, t)) * flip
        c = np.broadcast_to(np.asarray(crown[k], float), (N,))[:, None]
        L = np.linalg.norm(b - a, axis=1)[:, None]
        c = np.minimum(c, L * 0.06)
        segs.append((a, b, n, c, L[:, 0]))

    def ev(k, s):
        a, b, n, c, L = segs[k]
        s = np.asarray(s, float); s = s[:, None] if s.ndim else s
        return a + (b - a) * s + n * c * 4 * s * (1 - s)

    lo = [np.zeros(N) for _ in range(K - 1)]; hi = [np.ones(N) for _ in range(K - 1)]
    for k in range(1, K - 1):
        r = np.broadcast_to(np.asarray(rad[k], float), (N,))
        if np.max(r) <= 0:
            continue
        d = np.minimum(np.minimum(r, 0.42 * segs[k - 1][4]), 0.42 * segs[k][4])
        hi[k - 1] = 1 - d / np.maximum(segs[k - 1][4], 1e-9); lo[k] = d / np.maximum(segs[k][4], 1e-9)
    rows = []; feat = [0]
    for k in range(K - 1):
        m = ns[k]
        for i in range(m + 1):
            s = lo[k] + (hi[k] - lo[k]) * i / m
            if i == 0 and k > 0 and np.max(np.broadcast_to(rad[k], (N,))) <= 0:
                continue                      # shared sharp vertex already there
            rows.append(ev(k, s))
        if k < K - 2 and np.max(np.broadcast_to(rad[k + 1], (N,))) > 0:
            e = 1e-3
            A = ev(k, hi[k]); TA = unit(ev(k, hi[k]) - ev(k, hi[k] - e))
            B = ev(k + 1, lo[k + 1]); TB = unit(ev(k + 1, lo[k + 1] + e) - ev(k + 1, lo[k + 1]))
            h = (0.60 * np.linalg.norm(B - A, axis=1) * 0.58)[:, None]
            feat.append(len(rows) + nf // 2)
            for j in range(1, nf + 1):
                s = j / (nf + 1)
                rows.append((1 - s) ** 3 * A + 3 * (1 - s) ** 2 * s * (A + TA * h) + 3 * (1 - s) * s ** 2 * (B - TB * h) + s ** 3 * B)
        else:
            feat.append(len(rows) - 1)
    return np.stack(rows, 1), feat


def grid_faces(off, n, m, flip=False):
    out = []
    for i in range(n - 1):
        for j in range(m - 1):
            a = off + i * m + j
            q = (a, a + 1, a + m + 1, a + m)
            out.append(q[::-1] if flip else q)
    return out
