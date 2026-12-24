"""Everything a spectator can wear. An Item knows its triangles, where they lie on a body and what they look like."""
import math
import numpy as np
import hm
import tools as t

SKIN, HAIR, CLOTH, TINT, COAT, LEATHER, EYE, KNIT, PANTS, HIVIS, GEAR, TINT2 = range(64, 76)


def tris(f, ft):
    T, F = [], []
    for q, p in zip(f, ft):
        for k in range(1, len(q) - 1):
            T.append((q[0], q[k], q[k + 1])); F.append((p[0], p[k], p[k + 1]))
    return np.array(T, int).reshape(-1, 3), np.array(F, int).reshape(-1, 3)


def noise3(P, f, seed=0):
    """smooth value noise in 3d, -1..1"""
    q = P * f + 100.3 + seed * 17.13
    i = np.floor(q).astype(np.int64); u = q - i; u = u * u * (3 - 2 * u)

    def h(a):
        n = (a[..., 0] * 73856093) ^ (a[..., 1] * 19349663) ^ (a[..., 2] * 83492791) ^ (seed * 7919)
        n = (n ^ (n >> 13)) * 1274126177
        return ((n & 0xffff) / 32767.5) - 1
    s = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = (u[..., 0] if a else 1 - u[..., 0]) * (u[..., 1] if b else 1 - u[..., 1]) * (u[..., 2] if c else 1 - u[..., 2])
                s = s + w * h(i + np.array([a, b, c]))
    return s


def grey(rgb):
    return (rgb[..., :3] * np.array([.3, .59, .11], np.float32)).sum(-1, keepdims=True)


class Item:
    def __init__(self, name, kind, size, T, uv, place, image=None, paint=None, uvid=None, prep=None, fine=1., cards=False):
        self.name, self.kind, self.size, self.T, self.uv, self.place = name, kind, size, T, uv, place
        self.image, self.paint, self.prep, self.fine, self.cards = image, paint, prep, fine, cards
        self.uvid = uvid if uvid is not None else np.unique(np.round(uv.reshape(-1, 2) / 1e-6).astype(np.int64), axis=0, return_inverse=True)[1].reshape(-1, 3)
        self.atlas = None  # uv in the big picture, filled in by the packer
        self.swatch = None


def cloth_item(name, kind, source, size, part=None, prep=None, ao=False, image=None, paint=None, uvbox=None, keep=None, fine=1.):
    """part: which connected pieces, largest first; prep(rgba) changes the picture"""
    c = hm.find_cloth(source)
    order = sorted(t.mesh_parts(c.f), key=len, reverse=True)
    ids = [i for k in (part if part is not None else range(len(order))) for i in order[k]]
    if keep is not None:
        ids = [i for i in ids if keep(c, i)]
    T, F = tris([c.f[i] for i in ids], [c.ft[i] for i in ids])
    used = np.unique(T); T = np.searchsorted(used, T)

    def place(ctx):
        return c.fit(ctx.v)[used], c.weights(ctx.W)[used]
    path = image or (c.texture if paint is None else None)

    def load():
        a = t.read_image(path)
        if ao:
            b = t.read_image(path.replace('_diffuse', '_ao'))
            if b.shape == a.shape:
                k = .75 if ao is True else ao; a[:, :, :3] *= 1 - k + k * b[:, :, :3]
        return prep(a) if prep else a
    it = Item(name, kind, size, T, c.t[F], place, load if path else None, paint, F, fine=fine)
    it.cloth = c
    return it


# ---------------------------------------------------------------- pictures

def pale(mean=.74, contrast=1., color=(1, 1, 1), blank=None):
    """grey version of a cloth picture, so that the game can dye it; blank = boxes (x0,y0,x1,y1) of lettering to weave over"""
    def f(a):
        a = a.copy()
        if blank:
            h, w = a.shape[:2]
            for x0, y0, x1, y1, sx, sy in blank:
                X0, Y0, X1, Y1 = int(x0 * w), int(y0 * h), int(x1 * w), int(y1 * h); dx, dy = int(sx * w), int(sy * h)
                a[Y0:Y1, X0:X1] = a[Y0 + dy:Y1 + dy, X0 + dx:X1 + dx]
        g = grey(a)
        m = np.median(g[g > .03])
        g = np.clip(mean * (g / m) ** contrast, 0, 1)
        a[:, :, :3] = g * np.array(color, np.float32)
        return a
    return f


def dye(color, mean=.4, contrast=1., mix=1.):
    def f(a):
        g = grey(a); m = np.median(g[g > .03])
        c = np.clip(mean * (g / m) ** contrast, 0, 1) * np.array(color, np.float32)
        a = a.copy(); a[:, :, :3] = a[:, :, :3] * (1 - mix) + c * mix
        return a
    return f


def flat_logo(a, badge):
    """T-shirt of the system assets as plain cloth: the badge on the chest is cut out and new cloth woven in, the orange seams dyed"""
    h, wd = a.shape[:2]; out = a.copy(); c = out[:, :, :3]
    Y, X = np.mgrid[0:h, 0:wd]
    blue = (c[..., 2] > c[..., 0] * 1.35) & (c[..., 2] > .2)
    d = np.hypot(X / wd - badge[0], Y / h - badge[1]) / badge[2]
    ring = (d > 1.05) & (d < 1.5) & blue
    base = c[ring].mean(0); rng = np.random.default_rng(7)
    weave = 1 + .035 * rng.standard_normal((h, wd, 1)) + .02 * np.sin(Y * 2.1)[..., None]
    orange = c[..., 0] > c[..., 2] * 1.1
    c[orange] = (base * weave)[orange]
    m = np.clip((1.16 - d) / .14, 0, 1)[..., None]
    out[:, :, :3] = c * (1 - m) + base * weave * m
    return out


def tee(mean, badge):
    p = pale(mean, .9)
    return lambda a: p(flat_logo(a, badge))


def solid(color, grain=.05, scale=9., extra=None):
    def f(P, N, uv):
        c = np.ones((len(P), 3)) * np.array(color)
        c *= (1 + grain * noise3(P, scale, 3) + grain * .7 * noise3(P, scale * 3.1, 4))[:, None]
        if extra:
            c = extra(c, P, N, uv)
        return np.clip(c, 0, 1)
    return f


# ---------------------------------------------------------------- home-made shells

def ring_radius(P, axis_xz, bins=48):
    a = np.arctan2(P[:, 2] - axis_xz[1], P[:, 0] - axis_xz[0]); r = np.hypot(P[:, 0] - axis_xz[0], P[:, 2] - axis_xz[1])
    k = ((a / (2 * math.pi) + .5) * bins).astype(int) % bins
    out = np.zeros(bins); np.maximum.at(out, k, r)
    for _ in range(3):
        out = np.maximum(out, (np.roll(out, 1) + np.roll(out, -1) + out) / 3)
    for _ in range(2):
        out = (np.roll(out, 1) + np.roll(out, -1) + 2 * out) / 4
    return a, r, k, out


def round_about(table, a):
    """the radius at an angle, without steps between the bins"""
    n = len(table); f = (a / (2 * math.pi) + .5) * n - .5; k = np.floor(f).astype(int); f = f - k
    return table[k % n] * (1 - f) + table[(k + 1) % n] * f


def folds(P, along, seed=0):
    """height of the folds of a stiff jacket, about -1..1; along = 0..1 down the sleeve, below 0 on the trunk"""
    q = P.copy(); q[:, 1] *= 2.1; q[:, 0] += .35 * P[:, 1]
    big = 1 - 2 * np.abs(noise3(q, .55, seed + 1)); mid = 1 - 2 * np.abs(noise3(q, 1.15, seed + 2))
    h = .6 * big + .4 * mid
    s = along >= 0
    if s.any():
        rings = np.sin(along[s] * 46 + 2.2 * noise3(P[s], .9, seed + 5)) * (.35 + .65 * np.exp(-((along[s] - .52) / .16) ** 2) + .5 * np.exp(-((along[s] - .95) / .08) ** 2))
        h[s] = .45 * h[s] + .75 * rings
    return h


def sleeve(ctx, P, w12):
    """0 at the shoulder, about .5 at the elbow, 1 at the wrist; -1 on the trunk"""
    out = -np.ones(len(P))
    for side, a, b in (('l', 2, 3), ('r', 4, 5)):
        S, E, H = (ctx.base.joint(ctx.v, f'{side}-{n}') for n in ('shoulder', 'elbow', 'hand'))
        on = (w12[:, a] + w12[:, b]) > .5
        u = np.clip(((P - S) @ (E - S)) / ((E - S) @ (E - S)), 0, 1); l = np.clip(((P - E) @ (H - E)) / ((H - E) @ (H - E)), 0, 1.1)
        out[on] = (u * .5 + l * .5)[on]
    return out


def slim(ctx, V, al, side, k):
    """narrower sleeves: every point moves towards the line of the arm, less at the cuff, not at all on the shoulder"""
    s = lambda x: (lambda q: q * q * (3 - 2 * q))(np.clip(x, 0, 1))
    V = V.copy()
    for n, sg in (('l', 1), ('r', -1)):
        S, E, H = (ctx.base.joint(ctx.v, f'{n}-{q}') for q in ('shoulder', 'elbow', 'hand')); m = (al >= 0) & (side == sg); a = al[m][:, None]
        axis = np.where(a < .5, S + (E - S) * (a * 2), E + (H - E) * (a * 2 - 1)); f = 1 - k * s(a / .12) * (1 - .65 * s((a - .72) / .2)); V[m] = axis + (V[m] - axis) * f
    return V


def slim_sleeves(place, k):
    def f(ctx):
        V, W = place(ctx); return slim(ctx, V, sleeve(ctx, V, W), np.where(W[:, 2] + W[:, 3] > W[:, 4] + W[:, 5], 1, -1), k), W
    return f


class Shell:
    """A jacket pulled over the knitted sweater of the pack: hangs from the chest and shoulders instead of following the waist,
    with a longer hem, collar, folds or quilting, and a hood lying on the back."""
    def __init__(self, thick=.2, length=1.35, quilt=False, hood=True, collar=.55, seed=0, fold=.055, open_=False):
        c = self.c = hm.find_cloth('toigo_fisherman_sweater')
        self.T0, self.F0 = tris(c.f, c.ft)
        self.thick, self.length, self.quilt, self.hood, self.collar, self.seed, self.fold = thick, length, quilt, hood, collar, seed, fold
        first, inv = t.weld(c.v0, 1e-4)
        self.first, self.inv = first, inv
        T = inv[self.T0]; self.good = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])
        self.T = T[self.good]
        self.uv0 = c.t[self.F0[self.good]]
        loops = t.boundary_loops(self.T)
        v = c.v0[first]
        # front and back get a pattern of their own, unrolled round the body, so that zips and stripes come out straight
        key = np.unique(np.round(self.uv0.reshape(-1, 2), 5), axis=0, return_inverse=True)[1].reshape(-1, 3); self.uv0 = self.uv0.copy()
        for l in t.uv_islands(key.tolist()):
            q = v[self.T[l]]
            if len(l) < 500 or np.abs(q[..., 0].mean()) > .8:
                continue
            s = np.sign(q[..., 2].mean() - v[:, 2].mean()); a = np.arctan2(q[..., 0] * s, (q[..., 2] - v[:, 2].mean()) * s); r = np.hypot(q[..., 0], q[..., 2] - v[:, 2].mean()).mean()
            u = np.stack([a * r, -q[..., 1]], 2); o = self.uv0[l]
            area = lambda w: np.abs((w[:, 1, 0] - w[:, 0, 0]) * (w[:, 2, 1] - w[:, 0, 1]) - (w[:, 1, 1] - w[:, 0, 1]) * (w[:, 2, 0] - w[:, 0, 0])).sum()
            u *= np.sqrt(area(o) / area(u)); lo, hi = u.reshape(-1, 2).min(0), u.reshape(-1, 2).max(0); u = (u - (lo + hi) / 2) * min(1, .96 / (hi - lo).max()) + .5
            self.uv0[l] = u + 1e-4 * s
        self.neck = max((l for l in loops if len(l) > 8), key=lambda l: v[l][:, 1].mean())
        self.hem = min((l for l in loops if len(l) > 8), key=lambda l: v[l][:, 1].mean())
        # the pattern has a tiny opening at the chest: closed, in the colour of its edge
        have = {(int(a), int(b)) for q in self.T for a, b in ((q[0], q[1]), (q[1], q[2]), (q[2], q[0]))}; more, muv = [], []
        for l in loops:
            if len(l) <= 8:
                q = list(l) if (int(l[1]), int(l[0])) in have else list(l)[::-1]; i, k = np.argwhere(self.T == q[0])[0]
                for j in range(1, len(q) - 1):
                    more.append((q[0], q[j], q[j + 1])); muv.append([self.uv0[i, k]] * 3)
        if more:
            self.T = np.concatenate([self.T, np.array(more)]); self.uv0 = np.concatenate([self.uv0, np.array(muv)])

    def shape(self, ctx):
        """surface without collar: V, weights, how far down the sleeve"""
        V = self.c.fit(ctx.v)[self.first]; W = self.c.weights(ctx.W)[self.first]; T = self.T
        al = sleeve(ctx, V, W)
        trunk = np.clip(1 - 1.6 * (W[:, 2:6].sum(1)), 0, 1)
        neck = ctx.base.joint(ctx.v, 'neck'); pel = ctx.base.joint(ctx.v, 'pelvis')
        N = t.normals(V, T)
        V = slim(ctx, V + N * self.thick, al, np.where(W[:, 2] + W[:, 3] > W[:, 4] + W[:, 5], 1, -1), .17)
        # hang from the widest place above
        ax = (0., neck[2] * .3 + pel[2] * .7)
        chest = neck[1] - (neck[1] - pel[1]) * .36
        band = (np.abs(V[:, 1] - chest) < .55) & (trunk > .6)
        _, _, _, top = ring_radius(V[band], ax)
        hipv = ctx.v[:13380]; hw = ctx.W[:13380]
        hb = (hipv[:, 1] < pel[1] + .9) & (hipv[:, 1] > pel[1] - 1.6) & (hw[:, [0, 6, 9]].sum(1) > .8)
        _, _, _, hip = ring_radius(hipv[hb], ax)
        a, r, k, _ = ring_radius(V, ax)
        down = np.clip((chest - V[:, 1]) / max(.2, chest - pel[1]), 0, 1.4)
        want = np.maximum(round_about(top, a) * (1 - .05 * np.minimum(down, 1)), (round_about(hip, a) + self.thick * 1.15) * np.clip(down * 1.25, 0, 1))
        grow = np.where(down > 0, np.maximum(r, want), r)
        g = trunk * np.clip(down * 3, 0, 1)
        rr = r + (grow - r) * g
        V[:, 0] = ax[0] + np.cos(a) * rr; V[:, 2] = ax[1] + np.sin(a) * rr
        waist = pel[1] + .85
        low = V[:, 1] < waist
        V[low, 1] = waist + (V[low, 1] - waist) * (1 + (self.length - 1) * trunk[low])
        V = t.laplace(V, T, 5, .5, keep=np.where(al > .93, 1., .0))
        return V, W, al

    def place(self, ctx, bare=False):
        V, W, al = self.shape(ctx)
        N = t.normals(V, self.T)
        if self.quilt:
            pel = ctx.base.joint(ctx.v, 'pelvis')
            q = np.where(al >= 0, al * 7.2, (V[:, 1] - pel[1]) / .62)
            f = q - np.floor(q); h = np.sqrt(np.clip(4 * f * (1 - f), 0, 1))
            V = V + N * ((.16 * h - .02) * np.clip(1.4 - np.maximum(al, 0) * .6, 0, 1))[:, None]
        else:
            V = V + N * (self.fold * folds(ctx.rest(V), al, self.seed))[:, None]
        return self.finish(ctx, V, W)

    def finish(self, ctx, V, W):
        neck = ctx.base.joint(ctx.v, 'neck'); head = ctx.base.joint(ctx.v, 'head')
        parts_v, parts_w = [V], [W]
        L = np.array(self.neck); R0 = V[L]; c = R0.mean(0)
        k = (head[1] - neck[1])
        nv = ctx.v[:13380]; nb = np.abs(nv[:, 1] - (neck[1] + .35 * k)) < .25 * k; nb &= ctx.W[:13380, 1] > .3
        nc = nv[nb].mean(0); nr = np.percentile(np.hypot(nv[nb][:, 0] - nc[0], nv[nb][:, 2] - nc[2]), 85)
        d = R0 - c; d[:, 1] = 0; d /= np.linalg.norm(d, axis=1, keepdims=True)
        up = max(.2, self.collar)
        front = np.clip(d[:, 2], 0, 1)
        # stand-up collar: outside up, over the edge, inside down again
        for h, rad in ((.35, .30), (.75, .27), (1.0, .23), (1.0, .13), (.55, .10)):
            q = nc + d * (nr + rad); q[:, 1] = R0[:, 1] * (1 - h) + (neck[1] + up + .08 - .22 * front) * h
            parts_v.append(q); w = W[L].copy(); w[:, 1] += .25 * h; parts_w.append(w / w.sum(1, keepdims=True))
        if self.hood:
            H, HT, HU = self.hood_mesh(nc, nr, neck, k)
            parts_v.append(H); w = np.zeros((len(H), 12)); w[:, 0] = 1; parts_w.append(w)
        return np.concatenate(parts_v), np.concatenate(parts_w)

    def hood_mesh(self, nc, nr, neck, k):
        n = 15; path, rad = [], []
        for i in range(n):
            a = -math.pi / 2 + (i / (n - 1) - .5) * math.radians(292)
            back = max(0, -math.sin(a)); s = math.sin(math.pi * i / (n - 1))
            path.append((math.cos(a) * (nr + .34 + .12 * back), neck[1] + .02 + .06 * s - .16 * back + .1 * (1 - s) * 0, nc[2] + math.sin(a) * (nr + .34 + .42 * back)))
            rad.append((.10 + .30 * s ** .7, .12 + .40 * s ** .8))
        V, T, UV = t.tube(path, rad, 10)
        if not t.outward(V, T):
            T = T[:, ::-1]; UV = UV[:, ::-1]
        # the empty bag of the hood falls down the back
        z = V[:, 2] < nc[2] - nr * .5; V[z, 1] -= (nc[2] - nr * .5 - V[z, 2]) * .28
        return V, T, UV

    def topology(self, ctx):
        """triangles and pattern (uv) including collar and hood"""
        T, uv = [self.T], [self.uv0]
        L = np.array(self.neck); n = len(L); at = len(self.first)
        rows = [L] + [np.arange(at + j * n, at + (j + 1) * n) for j in range(5)]
        for j in range(5):
            for i in range(n):
                i2 = (i + 1) % n
                a, b, c, d = rows[j][i], rows[j][i2], rows[j + 1][i], rows[j + 1][i2]
                u0, u1, v0, v1 = i / n, (i + 1) / n, 1.02 + j * .024, 1.02 + (j + 1) * .024
                T.append(np.array([(b, a, c), (b, c, d)])); uv.append(np.array([[(u1, v0), (u0, v0), (u0, v1)], [(u1, v0), (u0, v1), (u1, v1)]]))
        at += 5 * n
        if self.hood:
            H, HT, HU = self.hood_mesh(np.zeros(3), .6, np.zeros(3), 1.)
            T.append(HT + at); HU = HU.copy(); HU = np.stack([HU[:, :, 1], 1.18 + HU[:, :, 0] * .2], 2); uv.append(HU)
        return np.concatenate(T), np.concatenate(uv)


class Hat:
    """Knitted hat, or the hood when it is up: the skin of the head above a slanting line, pushed out and smoothed."""
    def __init__(self, base, thick=.13, front=.46, back=-.42, cuff=.0, puff=0., smooth=14, keep=None):
        v = base.v; self.base = base
        eye = base.joint(v, 'l-eye'); body = [i for i, g in enumerate(base.grp) if g == 'body']
        self.eye_y = eye[1]
        hd = base.weights[:, base.bones.index('head')] > .5
        z0, z1 = -.75, 1.35

        def line(p):
            u = np.clip((p[:, 2] - z0) / (z1 - z0), 0, 1)
            return p[:, 1] - (eye[1] + back + (front - back) * u ** 1.2)
        h = line(v)
        ids = [i for i in body if all(hd[k] and h[k] > 0 for k in base.f[i])] if keep is None else [i for i in body if all(hd[k] and keep(v[k], h[k]) for k in base.f[i])]
        # only the outer skin: the biggest connected piece
        parts = sorted(t.mesh_parts([base.f[i] for i in ids]), key=len, reverse=True); ids = [ids[k] for k in parts[0]]
        T, _ = tris([base.f[i] for i in ids], [base.ft[i] for i in ids])
        self.used = np.unique(T); self.T = np.searchsorted(self.used, T); self.h = h[self.used]
        self.thick, self.cuff, self.puff, self.smooth = thick, cuff, puff, smooth
        P = v[self.used]; c = np.array([0, 0, .25])
        ang = np.arctan2(P[:, 0], P[:, 2] - c[2]) / (2 * math.pi) + .5
        uv = np.stack([ang, self.h / 2.6], 1)[self.T]
        for q in uv:  # seam at the back
            if np.ptp(q[:, 0]) > .5:
                q[q[:, 0] < .5, 0] += 1
        self.uv = uv; self.T1 = self.T
        L = np.array(t.boundary_loops(self.T)[0]); n = len(L); m = len(self.used); self.loop = L
        a = {int(k): u for tri, q in zip(self.T, uv) for k, u in zip(tri, q)}
        lip, lu = [], []
        for i in range(n):
            j = (i + 1) % n; p, q = a[int(L[i])], a[int(L[j])]
            if abs(p[0] - q[0]) > .5:
                q = (q[0] + (1 if q[0] < p[0] else -1), q[1])
            lip += [(L[j], L[i], m + i), (L[j], m + i, m + j)]; lu += [(q, p, (p[0], -.10)), (q, (p[0], -.10), (q[0], -.10))]
        self.T = np.concatenate([self.T, np.array(lip)]); self.uv = np.concatenate([uv, np.array(lu)])

    def place(self, ctx):
        V = ctx.v[self.used].copy(); T = self.T1; skin = V.copy()
        edge = np.zeros(len(V)); loop = t.boundary_loops(T)[0]; edge[loop] = 1
        V = t.laplace(V, T, self.smooth, .5, keep=edge * .6)
        N = t.normals(V, T); V = V + N * self.thick
        c = V.mean(0)
        top = np.clip((V[:, 1] - c[1]) / np.maximum(V[:, 1].max() - c[1], .1), 0, 1)
        V[:, 1] += self.puff * top ** 2
        if self.cuff:
            b = self.h < self.cuff
            V[b] += N[b] * .10
        e = V[self.loop]; e = laplace_loop(e, 4); V[self.loop] = e
        V = np.concatenate([V, skin[self.loop] * .8 + e * .2 + np.array([0, .12, 0])])
        W = np.zeros((len(V), 12)); W[:, 1] = 1
        return V, W


def hood_up(ref, kind, size, across=14, deep=8, lining=8):
    """The hood of a waterproof when it is up: straight sides out of the collar, an arch over the head, closed behind along a seam."""
    def surface(ctx, inside=0.):
        v = ctx.v[:13380]; e = ctx.base.joint(ctx.v, 'l-eye'); neck = ctx.base.joint(ctx.v, 'neck'); h = v[(ctx.W[:13380, 1] > .5) & (v[:, 1] > e[1] - .5)]
        wide, top, back = np.abs(h[:, 0]).max() + .30 - inside, h[:, 1].max() + .27 - inside, h[:, 2].min() - .30 + inside
        brow = h[(np.abs(h[:, 1] - e[1] - .6) < .2) & (np.abs(h[:, 0]) < .3)][:, 2].max() + .20; low, yc = neck[1] + .16, e[1] + .12; mid = brow * .42 + back * .58; g = []
        for j in range(deep + 1):
            q = j / deep
            for i in range(across + 1):
                s = i / across * 2 - 1; side = np.clip((abs(s) - .58) / .42, 0, 1); a = np.clip(abs(s) / .58, 0, 1) * math.pi / 2  # 0 over the crown, 1 at the collar
                rim = brow - .16 * math.sin(a) ** 2 - .50 * side
                if q < .42:
                    k, z = 1 - .05 * (1 - q / .42) ** 2, rim + (mid - rim) * q / .42
                else:
                    b = (q - .42) / .58 * math.pi / 2; k, z = max(.03, max(0., math.cos(b)) ** .72), mid + (back - mid) * math.sin(b) + .28 * side * math.sin(b)
                x = wide * math.sin(a) ** .82 * k * (1 - .08 * side); y = yc + (top - yc) * max(0., math.cos(a)) ** .8 * (.35 + .65 * k) if not side else yc + (low - yc) * side
                g.append((np.sign(s) * x, y, z))
        g = np.array(g); n = np.stack([noise3(g, 1.5, 61), noise3(g, 1.5, 62) * .5, noise3(g, 1.5, 63)], 1); return g + n * .045
    m = across + 1

    def place(ctx):
        V = np.concatenate([surface(ctx), surface(ctx, .07)[:m * (lining + 1)]]); W = np.zeros((len(V), 12)); W[:, 1] = 1; return V, W
    T, uv = [], []; c = lambda j, i, at=0.: (i / across + at, j / deep)
    for j in range(deep):
        for i in range(across):
            q = [(j, i), (j, i + 1), (j + 1, i + 1), (j + 1, i)]; p = [a * m + b for a, b in q]
            for f in ((0, 1, 2), (0, 2, 3)):
                T.append([p[z] for z in f]); uv.append([c(*q[z]) for z in f])
                if j < lining:
                    T.append([p[z] + (deep + 1) * m for z in f[::-1]]); uv.append([c(*q[z], 1.1) for z in f[::-1]])
    k = (deep + 1) * m
    for i in range(across):  # the hem between outside and lining
        T += [(i, k + i, i + 1), (i + 1, k + i, k + i + 1)]; uv += [[(i / across, 0), (i / across, -.03), ((i + 1) / across, 0)], [((i + 1) / across, 0), (i / across, -.03), ((i + 1) / across, -.03)]]
    T, uv = np.array(T), np.array(uv, float); V, _ = place(ref); f = V[T[0]]; n = np.cross(f[1] - f[0], f[2] - f[0]); mid = V[:k].mean(0)
    if n @ (f.mean(0) - mid) < 0:
        T, uv = T[:, ::-1], uv[:, ::-1]

    def paint(P, N, q):
        c = .80 * (.92 + .10 * folds(P, -np.ones(len(P)), 21) + .03 * noise3(P, 7, 52))[:, None] * np.ones((len(P), 3))
        c[np.abs(np.abs(q[:, 0] - .5) - .15) < .008] *= .62; c[(np.abs(q[:, 1] - .07) < .006) & (q[:, 0] < 1.05)] *= .70; c[q[:, 0] > 1.05] *= .45; return c
    return Item('hoodup', kind, size, T, uv, place, None, paint)


def laplace_loop(P, n):
    for _ in range(n):
        P = P * .5 + (np.roll(P, 1, 0) + np.roll(P, -1, 0)) * .25
    return P


def knit_paint(color=(.8, .8, .8), stripe=None, cuff=.23, ribs=70):
    def f(P, N, uv):
        c = np.ones((len(P), 3)) * np.array(color)
        rib = .5 + .5 * np.cos(uv[:, 0] * 2 * math.pi * ribs)
        row = .5 + .5 * np.cos(uv[:, 1] * 2 * math.pi * 34 + rib * 1.4)
        c *= (.72 + .28 * rib * (.6 + .4 * row))[:, None]
        if stripe is not None:
            s = np.abs(((uv[:, 1] * 6.5) % 1) - .5) < .17
            c[s & (uv[:, 1] > cuff)] *= np.array(stripe)
        e = np.exp(-((uv[:, 1] - cuff) / .018) ** 2)
        c *= (1 - .5 * e)[:, None]
        return c
    return f


def coat_paint(shell, base_ctx, tone=.8, yoke=None, zip_=True, pockets=True, quilt=False, cuffs=True):
    """drawn from where each point lies on the reference body"""
    ctx = base_ctx; pel = ctx.base.joint(ctx.v, 'pelvis'); neck = ctx.base.joint(ctx.v, 'neck')
    bottom = shell.place(ctx)[0][:, 1].min()

    def f(P, N, uv):
        body = uv[:, 1] <= 1.0
        w = np.zeros((len(P), 12))
        S = {s: ctx.base.joint(ctx.v, s + '-shoulder') for s in 'lr'}
        arm = (P[:, 0] > S['l'][0] - .05 + .25 * (S['l'][1] - P[:, 1]).clip(0, 9) * 0) & body, (P[:, 0] < S['r'][0] + .05) & body
        # the arms leave the trunk at an angle: a point belongs to the sleeve if it is nearer to the arm's line than to the trunk's
        for m, s, j in ((arm[0], 'l', 2), (arm[1], 'r', 4)):
            H = ctx.base.joint(ctx.v, s + '-hand'); d = (H - S[s]) / np.linalg.norm(H - S[s]); q = P - S[s]
            away = np.linalg.norm(q - (q @ d)[:, None] * d, axis=1)
            w[(away < .95) & (q @ d > .1) & body, j] = 1
        w[w[:, 2] + w[:, 4] == 0, 0] = 1
        al = sleeve(ctx, P, w)
        c = np.ones((len(P), 3)) * tone
        front = (N[:, 2] > .15) & (al < 0) & body
        if quilt:
            q = np.where(al >= 0, al * 7.2, (P[:, 1] - pel[1]) / .62); r = q - np.floor(q); e = np.minimum(r, 1 - r)
            c *= (.55 + .45 * np.clip(e / .13, 0, 1) ** .6)[:, None]
            c *= (1 + .10 * noise3(P * np.array([2.6, .7, 2.6]), 1.6, 8) + .05 * noise3(P, 5, 9))[:, None]
        else:
            c *= (.90 + .17 * folds(ctx.rest(P), al, shell.seed) + .03 * noise3(P, 7, 9))[:, None]
        on = al >= 0  # creases where the sleeve bends and under the arm
        ring = (.5 + .5 * np.sin(al[on] * 88 + 3.4 * noise3(P[on], 1.3, 41))) ** 1.7
        bend = .46 * np.exp(-((al[on] - .50) / .085) ** 2) + .30 * np.exp(-((al[on] - .10) / .07) ** 2) + .16 * np.exp(-((al[on] - .86) / .06) ** 2) + .05
        c[on] *= (1 - bend * ring * (.6 if quilt else 1))[:, None] * (1 - .30 * np.exp(-(al[on] / .10) ** 2) * np.clip(-N[on, 1] * 2, 0, 1))[:, None]
        if yoke is not None:
            y = (P[:, 1] > neck[1] - 1.35 + .1 * np.abs(P[:, 0])) & (al < .16) & body
            c[y] *= np.array(yoke)
            e = np.abs(P[:, 1] - (neck[1] - 1.35 + .1 * np.abs(P[:, 0]))) < .035
            c[e & (al < .16) & body] *= .72
        if zip_:
            c[front & (np.abs(P[:, 0]) < .30) & (np.abs(P[:, 0]) > .265)] *= .74
            z = front & (np.abs(P[:, 0]) < .042); c[z] = np.array([.27, .27, .28]) * (1 + .18 * np.sign(np.sin(P[z, 1] * 60)))[:, None]
        if pockets:
            for s in (-1, 1):
                x, y = P[:, 0] * s, P[:, 1] - pel[1]
                e = np.abs(y - (.15 + .55 * (x - .55))) < .035
                c[front & e & (x > .55) & (x < 1.35)] *= .5
                e = (np.abs(y - (.10 + .55 * (x - .55))) < .02) & (x > .5) & (x < 1.4)
                c[front & e] *= .8
        c[body & (al < 0) & (P[:, 1] < bottom + .16)] *= .9
        if cuffs:
            c[(al > .90)] *= .62
        c[(uv[:, 1] > 1.02 + .024 * 3) & (uv[:, 1] < 1.17)] *= .6   # inside of the collar
        return np.clip(c, 0, 1)
    return f
