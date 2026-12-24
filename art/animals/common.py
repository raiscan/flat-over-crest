"""What the species share: how a torso, a neck and a leg are described, hair and hide."""
import numpy as np
from make import BODY, EAR, EYE, HOOF, HORN, MANE, SKIN, TUFT, TUSK, Animal, polyline_arc
from sculpt import Blob, Sweep, ball, cells, fbm, leaf_ear, noise, spline, step, tube


def lin(h):
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def mixc(a, b, t):
    t = np.asarray(t)[:, None] if np.ndim(t) == 1 else t
    return a * (1 - t) + b * t


def loft(R):
    """closed body from rings of points (rings x points x 3)"""
    from sculpt import fix
    n, m = R.shape[:2]; V = np.concatenate([R.reshape(-1, 3), R[0].mean(0)[None], R[-1].mean(0)[None]]); T = []
    for i in range(n - 1):
        for j in range(m):
            a, b, c, d = i * m + j, i * m + (j + 1) % m, (i + 1) * m + j, (i + 1) * m + (j + 1) % m
            T += [(a, b, c), (b, d, c)]
    for j in range(m):
        T += [(n * m, (j + 1) % m, j), (n * m + 1, (n - 1) * m + j, (n - 1) * m + (j + 1) % m)]
    return fix(V, np.array(T))


class Beast(Animal):
    def torso(self, rows, k=.05, egg=.12, sub=3):
        """f, top line, bottom line, half width"""
        r = np.asarray(rows, float); n = np.stack([r[:, 0] * 0, (r[:, 1] + r[:, 2]) / 2, r[:, 0], (r[:, 1] - r[:, 2]) / 2, r[:, 3]], 1)
        self.prims.append(Sweep('torso', n, k, sub, egg)); self.spine = r

    def limb(self, part, rows, k, sub=3, egg=0.):
        """x, y, f, half depth, half width"""
        self.prims.append(Sweep(part, rows, k, sub, egg))

    def lump(self, part, c, r, turn=0., k=.06): self.prims.append(Blob(part, c, r, turn, k))

    def legs(self, front, hind, soft):
        """each: joints [(x, y, f)] shoulder/hip, elbow/stifle, knee/hock, ground; blend radii of the two joints between"""
        for name, b, (J, r) in (('front', 9, front), ('hind', 15, hind)):
            self.chains[name] = [(b, J[0], 0), (b + 1, J[1], r[0]), (b + 2, J[2], r[1]), (None, J[3], 0)]
        self.soft.update(front=soft, hind=soft)

    def side(self, y, f, hi=1.):
        """how far out the skin is at this height and place"""
        x = np.linspace(hi, 0, 400); d = self.vol.at(np.stack([x, x * 0 + y, x * 0 + f], 1)); i = int(np.argmax(d < 0)); return x[i] if d[i] < 0 else .02

    def eyes(self, y, f, r, lod, out=.35):
        x = self.side(y, f, .6); n = ((8, 6), (6, 4), (4, 3))[lod]
        return [(*ball((s * (x - r * (1 - out)), y, f), r, *n), EYE, 3) for s in (-1, 1)]

    def crest(self, line, lod, width, bone='neck', seed=3, rough=.12, mat=MANE):
        """hair standing on a line of (y, f, height); leans nowhere"""
        L = spline(np.asarray(line, float), (4, 2, 1)[lod]); d = np.gradient(L[:, :2], axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); R = []
        rng = np.random.default_rng(seed)
        for i, (y, f, h) in enumerate(L):
            up = np.array([0, d[i][1], -d[i][0]]) * (1 if d[i][1] >= 0 else -1); c = np.array([0, y, f]); h = h * (1 + rng.uniform(-rough, rough)); side = np.array([1., 0, 0]); w = width * min(1, h / .02)
            R.append([c - side * w - up * .03, c - side * w * .72 + up * h * .6, c + up * h, c + side * w * .72 + up * h * .6, c + side * w - up * .03])
        return (*loft(np.array(R)), mat, bone)

    # ---- hair and hide
    def fur(self, P, along, seed=5, fine=260., long_=26.):
        """streaks that follow `along` (n x 3 unit vectors): 0..1"""
        a = (P * along).sum(1)[:, None]; Q = (P - along * a) * fine + along * a * long_; return .6 * noise(Q, seed) + .4 * noise(Q * .47 + 3.3, seed + 1)

    def flow(self, P):
        """which way the hair lies: down the limbs, back along the body"""
        legs = np.minimum(self.part('front', P), self.part('hind', P)); torso = self.part('torso', P); neck = self.part_all('neck', P); d = np.zeros_like(P); w = np.stack([step(.02, -.02, torso - np.minimum(neck, legs)), step(.02, -.02, neck - np.minimum(torso, legs)), step(.02, -.02, legs - np.minimum(torso, neck))], 1) + .02
        J = np.array([c[1] for c in self.chains['neck']]); n = J[0] - J[2]; n = n / np.linalg.norm(n); d = w[:, :1] * np.array([0, -.35, -.94]) + w[:, 1:2] * n + w[:, 2:] * np.array([0, -1., 0]); return d / (np.linalg.norm(d, axis=1, keepdims=True) + 1e-9)

    def arc(self, name, P):
        J = np.array([c[1] for c in self.chains[name]], float); Q = P.copy()
        if J[:, 0].any(): Q[:, 0] = np.abs(Q[:, 0])
        return polyline_arc(Q, J)

    def coat(self, P, n, mat):
        c, h, r = self.hide(P, n); c, h, r = c.copy(), h.copy(), r.copy()
        def put(m, color, rough, hair=0., vary=.15):
            q = mat == m
            if q.any():
                v = noise(P[q] * [30, 30, 30], 9); c[q] = np.asarray(color) * (1 - vary + 2 * vary * v)[:, None]; r[q] = rough; h[q] = 0
                if hair: s = noise(P[q] * [420, 90, 420], 21); h[q] = s * hair; c[q] *= (.62 + .76 * s)[:, None]
        for m, a in self.stuff.items(): put(m, *a)
        q = mat == EYE; c[q] = (.012, .008, .006); r[q] = .02; h[q] = 0
        q = mat == EAR
        if q.any(): self.ear_coat(q, P, n, c, h, r)
        return np.clip(c, .004, .86), h, r
    stuff = {}

    def ear_coat(self, q, P, n, c, h, r): pass
