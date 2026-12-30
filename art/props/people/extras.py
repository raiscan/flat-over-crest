"""Small home-made things: scarf, bobble, tabard, glasses, rucksack. What they hold is made in the game (src/gfx/props/things.ts)."""
import math
import numpy as np
import tools as t
import wardrobe as w


def fixed(joint, n):
    W = np.zeros((n, 12)); W[:, joint] = 1; return W


def add(LIB, base, REF, Item):
    J = lambda ctx, n: base.joint(ctx.v, n)

    # ---- scarf: a soft ring round the neck with one end hanging down the front
    def scarf(ctx):
        neck, head = J(ctx, 'neck'), J(ctx, 'head'); v = ctx.v[:13380]; band = (np.abs(v[:, 1] - (neck[1] + .3)) < .3) & (ctx.W[:13380, 1] > .3)
        c = v[band].mean(0); r = np.percentile(np.hypot(v[band][:, 0] - c[0], v[band][:, 2] - c[2]), 85) + .30; n = 25
        path = [(c[0] + math.sin(2 * math.pi * i / (n - 1)) * r * 1.02, neck[1] + .30 - .16 * math.cos(2 * math.pi * i / (n - 1)) + .03 * math.sin(i * 2.1), c[2] + math.cos(2 * math.pi * i / (n - 1)) * r + .05) for i in range(n)]
        V, T, UV = t.tube(path, [(.23 + .03 * math.sin(i * 1.7), .33 + .03 * math.sin(i * 2.3)) for i in range(n)], 9)
        end = [(.18, neck[1] + .1, c[2] + r + .22), (.26, neck[1] - .5, c[2] + r + .62), (.32, neck[1] - 1.05, c[2] + r + .72), (.36, neck[1] - 1.55, c[2] + r + .70)]
        V2, T2, UV2 = t.tube(end, [(.38, .13), (.50, .12), (.54, .11), (.56, .10)], 9)
        return V, T, UV, V2, T2, UV2

    def topo(ctx):
        V, T, UV, V2, T2, UV2 = scarf(ctx)
        if not t.outward(V2, T2):
            T2 = T2[:, ::-1]; UV2 = UV2[:, ::-1]
        a = np.stack([UV[..., 1] * 3, UV[..., 0] * .4], 2); b = np.stack([UV2[..., 1] * 1. + 3.1, UV2[..., 0] * .4], 2)
        return np.concatenate([T, T2 + len(V)]), np.concatenate([a, b])

    def place(ctx):
        V, _, _, V2, _, _ = scarf(ctx); W = fixed(0, len(V) + len(V2)); W[:len(V), 1] = .35; W[:len(V), 0] = .65
        return np.concatenate([V, V2]), W
    T, uv = topo(REF)
    LIB['scarf'] = Item('scarf', w.TINT2, 110, T, uv, place, None, lambda P, N, uv: knit_scarf(uv))

    # ---- bobble on the hat
    def bobble(ctx):
        v = ctx.v[:13380]; top = v[v[:, 1].argmax()]; c = np.array([0, v[:, 1].max() + .52, top[2] - .10]); V, T, UV = ball(c, .30, 12, 8)
        return V, T, UV
    V, T, UV = bobble(REF)
    LIB['pompom'] = Item('pompom', w.KNIT, 60, T, UV, lambda ctx: (bobble(ctx)[0], fixed(1, len(V))), None, w.solid((.86, .86, .84), .5, 16.)); LIB['pompom'].budget = dict(near=110, mid=30)

    # ---- marshal's tabard: the trunk of the jacket shell once more, without sleeves, a little wider
    sh = w.Shell(.36, 1.55, hood=False, collar=.1, fold=.035, seed=11); T0, U0 = sh.topology(REF)
    V0, W0, al = sh.shape(REF); n = len(sh.first)
    pel, neck = J(REF, 'pelvis'), J(REF, 'neck')
    S = J(REF, 'l-shoulder')[0]
    ok = (T0 < n).all(1); keepv = (np.abs(V0[:, 0]) < S - .02) & (W0[:, 2:6].sum(1) < .62)
    ok[ok] &= keepv[T0[ok]].all(1)
    used = np.unique(T0[ok]); T1 = np.searchsorted(used, T0[ok])

    rims = [np.array(l) for l in t.boundary_loops(T1) if len(l) > 6]

    def vest(ctx):
        V, W, a = sh.shape(ctx); V = V + t.normals(V, sh.T) * (.05 * w.folds(ctx.rest(V), a * 0 - 1, 11))[:, None]
        V = V[used].copy()
        for l in rims:  # cut along the triangles of the jacket the edge is ragged: drawn smooth
            for _ in range(14):
                q = V[l]; V[l] = .5 * q + .25 * (np.roll(q, 1, 0) + np.roll(q, -1, 0))
        return V, W[used]

    def vest_paint(P, N, uv):
        c = np.ones((len(P), 3)) * np.array((.86, .30, .08))
        c *= (.93 + .12 * w.folds(P, -np.ones(len(P)), 11))[:, None]
        # the reflective bands are drawn by the game (material.ts), straight across whatever triangles lie there
        return np.clip(c, 0, 1)
    LIB['vest'] = Item('vest', w.HIVIS, 520, T1, U0[ok], vest, None, vest_paint); LIB['vest'].layer = 4; gear(LIB, base, REF, Item); LIB['vest'].budget = dict(near=480, mid=160)


def ball(c, r, sides, rows):
    V, T, UV = [], [], []
    for j in range(rows + 1):
        a = math.pi * (j / rows - .5)
        for k in range(sides + 1):
            b = 2 * math.pi * (k % sides) / sides; V.append((c[0] + r * math.cos(a) * math.sin(b), c[1] + r * math.sin(a), c[2] + r * math.cos(a) * math.cos(b))); UV.append((k / sides, j / rows))
    n = sides + 1
    for j in range(rows):
        for k in range(sides):
            a, b, d, e = j * n + k, j * n + k + 1, (j + 1) * n + k, (j + 1) * n + k + 1
            if j > 0:
                T.append((a, b, d))
            if j < rows - 1:
                T.append((b, e, d))
    return np.array(V), np.array(T), np.array(UV)[np.array(T)]


def knit_scarf(uv):
    c = np.ones((len(uv), 3)) * .78; r = .5 + .5 * np.cos(uv[:, 1] * 2 * math.pi * 40); c *= (.75 + .25 * r)[:, None]
    c[(uv[:, 0] * 5 % 1) < .33] *= np.array((.45, .45, .48)); return c


# ---------------------------------------------------------------- things in the hands
def game(ctx, p):
    return (np.asarray(p) - (0, ctx.ground, 0)) * ctx.scale * (-1, 1, -1)


def model(ctx, p):
    return np.asarray(p) * (-1, 1, -1) / ctx.scale + (0, ctx.ground, 0)


def parts(list_):
    """(V, T, colour) each; the colours become little squares in the picture"""
    V, T, UV, C, at = [], [], [], [], 0
    for i, (v, tr, c) in enumerate(list_):
        V.append(np.asarray(v)); T.append(np.asarray(tr) + at); at += len(v); C.append(c)
        q = np.zeros((len(tr), 3, 2)); q[:, 0] = (i + .2, .2); q[:, 1] = (i + .8, .2); q[:, 2] = (i + .2, .8); UV.append(q)
    C = np.array(C)
    return np.concatenate(V), np.concatenate(T), np.concatenate(UV), lambda P, N, uv: C[np.clip(np.floor(uv[:, 0]).astype(int), 0, len(C) - 1)]


def gear(LIB, base, REF, Item):
    # glasses, and dark ones for bright days
    def specs(ctx, dark):
        v = ctx.v[:13380]; e = [ctx.base.joint(ctx.v, s + '-eye') for s in 'lr']; ex, ey = abs(e[0][0] - e[1][0]) / 2, (e[0][1] + e[1][1]) / 2 - .02
        near = (np.abs(np.abs(v[:, 0]) - ex) < .22) & (np.abs(v[:, 1] - ey) < .20) & (v[:, 2] > e[0][2]); z = v[near][:, 2].max() + .035; C = (.05, .045, .05) if dark else (.15, .10, .08); out = []
        temple = v[(np.abs(v[:, 1] - ey) < .12) & (np.abs(v[:, 2] - (e[0][2] - .55)) < .12)]; tx = np.abs(temple[:, 0]).max() + .03
        for s in (-1, 1):
            if dark:
                V, T, _ = t.tube([(s * ex, ey - .02, z + .03), (s * ex, ey - .02, z - .01)], [(.27, .20), (.26, .19)], 10)
            else:
                V, T, _ = t.tube([(s * ex + math.cos(a) * .245, ey - .02 + math.sin(a) * .185, z) for a in np.linspace(0, 2 * math.pi, 11)], [.020] * 11, 3, cap=False)
            out.append((V, T if t.outward(V, T) else T[:, ::-1], C))
            V, T, _ = t.tube([(s * (ex + .24), ey + .04, z), (s * tx, ey + .05, z - .34), (s * tx, ey + .03, e[0][2] - .75)], [.020] * 3, 3); out.append((V, T if t.outward(V, T) else T[:, ::-1], C))
        V, T, _ = t.tube([(-(ex - .24), ey, z), (0, ey + .03, z + .02), (ex - .24, ey, z)], [.018] * 3, 3); out.append((V, T if t.outward(V, T) else T[:, ::-1], C)); return out
    for name, dark in (('gear:glasses', False), ('gear:shades', True)):
        V, T, UV, paint = parts(specs(REF, dark)); it = LIB[name] = Item(name, w.GEAR, 14, T, UV, (lambda ctx, d=dark, n=len(V): (np.concatenate([q[0] for q in specs(ctx, d)]), fixed(1, n))), None, paint); it.budget = dict(near=190, mid=44)

    # rucksack: a soft box on the back, straps over the shoulders
    def bag_shape(ctx):
        pel, neck = game(ctx, ctx.base.joint(ctx.v, 'pelvis')), game(ctx, ctx.base.joint(ctx.v, 'neck')); v = ctx.v[:13380]; b = (np.abs(v[:, 0]) < .8) & (v[:, 1] < ctx.base.joint(ctx.v, 'neck')[1] - .8) & (v[:, 1] > ctx.base.joint(ctx.v, 'pelvis')[1] + 1.4)
        z = -v[b][:, 2].min() * ctx.scale; H = neck[1] - pel[1]; c = np.array([0, pel[1] + H * .56, z + .125]); V, T, UV = ball((0, 0, 0), 1, 20, 14)
        p = np.sign(V) * np.abs(V) ** .42; p /= np.abs(p).max(0); p[:, 0] *= 1 - .12 * np.clip(p[:, 1], 0, 1); P = p * (.155, .225, .085) + c
        W2 = [(P, T, UV)]
        for s in (-1, 1):
            front = -v[b][:, 2].max() * ctx.scale - .055; path = [(s * .10, c[1] + .17, c[2] - .06), (s * .115, neck[1] - .005, .035 + (z - .02) * .3), (s * .12, neck[1] - .02, front * .45), (s * .125, neck[1] - .11, front - .012), (s * .135, neck[1] - .24, front - .02), (s * .165, neck[1] - .36, front * .6), (s * .16, c[1] - .13, c[2] - .07)]
            A, B, U = t.tube(path, [(.024, .009)] * 7, 6); W2.append((A, B if t.outward(A, B) else B[:, ::-1], U))
        return W2

    def bag(name, color, size):
        w_ = bag_shape(REF); T, UV, at = [], [], 0
        for i, (V, tr, u) in enumerate(w_):
            T.append(tr + at); at += len(V); UV.append(u if i == 0 else u * (.05, .6) + (1.1 + i * .1, 0))
        paint = w.solid(color, .10, 6., lambda c, P, N, uv: bag_lines(c, uv))
        LIB[name] = Item(name, w.CLOTH, size, np.concatenate(T), np.concatenate(UV), lambda ctx: (model(ctx, np.concatenate([q[0] for q in bag_shape(ctx)])), fixed(0, at)), None, paint)
    bag('bag', (.36, .33, .22), 210); bag('bag:dark', (.13, .14, .16), 150)


def bag_lines(c, uv):
    m = uv[:, 0] < 1.05; c = c.copy()
    for y in (.42, .70):
        c[m & (np.abs(uv[:, 1] - y) < .012)] *= .45
    c[m & (np.abs(uv[:, 1] - .56) < .13) & (np.abs(((uv[:, 0] * 2) % 1) - .5) > .47)] *= .6
    return c
