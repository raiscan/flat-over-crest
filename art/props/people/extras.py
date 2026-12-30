"""Small home-made things: scarf, bobble, tabard, later the gear in the hands."""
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
# The game bends the arms (pose.ts); what is held is modelled in that pose and carried back to the pose of the model.

def game(ctx, p):
    return (np.asarray(p) - (0, ctx.ground, 0)) * ctx.scale * (-1, 1, -1)


def model(ctx, p):
    return np.asarray(p) * (-1, 1, -1) / ctx.scale + (0, ctx.ground, 0)


def unit(v):
    return v / np.linalg.norm(v)


def forearm(ctx, side, x, y, z, pole, roll):
    """the same two-bone arm as in pose.ts; gives a function from the posed place back to the place in the model"""
    n = 'rl'[side == 0]; S, E, H = (game(ctx, ctx.base.joint(ctx.v, f'{n}-{q}')) for q in ('shoulder', 'elbow', 'hand')); s = 1 if side else -1
    a, b = np.linalg.norm(E - S), np.linalg.norm(H - E); full = a + b
    if callable(x):
        x = x(S[0] * s / full)
    h = np.array([x * s, y, z]) * full; d = np.linalg.norm(h); h /= d; d = min(full * .992, max(full * .34, d))
    p = np.array([pole[0] * s, pole[1], pole[2]], float); p = unit(p - (p @ h) * h); u = (d * d + a * a - b * b) / (2 * d); q = math.sqrt(max(0, a * a - u * u))
    e = h * u + p * q; hinge = np.cross(p, h); f = unit(h * d - e); r = roll * s; hinge = hinge * math.cos(r) + np.cross(f, hinge) * math.sin(r)
    f0 = unit(H - E); n0 = unit(np.cross(E - S, H - E))
    A = np.stack([f0, n0, np.cross(f0, n0)], 1); B = np.stack([f, hinge, np.cross(f, hinge)], 1); R = B @ A.T; at = S + e
    return (lambda P: (np.asarray(P) - at) @ R + E), (lambda P: (np.asarray(P) - E) @ R.T + at)


def palm(ctx, side):
    """middle of the closed hand, across it (towards the thumb) and out of the palm; in the game's axes"""
    n = 'rl'[side == 0]; J = lambda q: game(ctx, ctx.base.joint(ctx.v, f'{n}-{q}'))
    w_, k = J('hand'), J('finger-3-1'); across = unit(J('finger-2-1') - J('finger-5-1')); out = unit(np.cross(k - w_, across)) * (-1 if side else 1)
    tip = J('finger-3-3'); out = out if (tip - k) @ out > 0 else -out
    return k * .8 + w_ * .2 + out * .032, across, out


def ring(ctx, side):
    """middle of the ring that closed fingers make with the palm, for something thin"""
    J = lambda q: game(ctx, ctx.base.joint(ctx.v, f"{'rl'[side == 0]}-{q}")); k = J('finger-3-1')
    return (k * 1.8 + J('hand') * .2 + J('finger-3-2') + J('finger-3-3') + J('finger-3-4')) / 5


def parts(list_):
    """(V, T, colour) each; the colours become little squares in the picture"""
    V, T, UV, C, at = [], [], [], [], 0
    for i, (v, tr, c) in enumerate(list_):
        V.append(np.asarray(v)); T.append(np.asarray(tr) + at); at += len(v); C.append(c)
        q = np.zeros((len(tr), 3, 2)); q[:, 0] = (i + .2, .2); q[:, 1] = (i + .8, .2); q[:, 2] = (i + .2, .8); UV.append(q)
    C = np.array(C)
    return np.concatenate(V), np.concatenate(T), np.concatenate(UV), lambda P, N, uv: C[np.clip(np.floor(uv[:, 0]).astype(int), 0, len(C) - 1)]


def rod(a, b, r1, r2, sides, color):
    V, T, _ = t.tube([a, (np.asarray(a) * .5 + np.asarray(b) * .5), b], [r1, (r1 + r2) / 2, r2], sides)
    if not t.outward(V, T):
        T = T[:, ::-1]
    return V, T, color


def block(c, size, color, axes=np.eye(3)):
    V, T, _ = t.box(c, size, axes); return V, T, color


def gear(LIB, base, REF, Item):
    def held(name, kind, size, build, joint=5):
        """build(ctx) -> list of parts in the game's axes, already back in the pose of the model"""
        V, T, UV, paint = parts(build(REF))

        def place(ctx):
            P = np.concatenate([np.asarray(q[0]) for q in build(ctx)]); return model(ctx, P), fixed(joint, len(P))
        LIB[name] = Item(name, kind, size, T, UV, place, None, paint)

    GEAR, PHONE, POLE, CAMERA, FLAG, CUP = 74, 76, 77, 78, 20, 80
    wave = (1, .30, .65, -.42, (1, -.6, .1), .2)

    def pole(ctx):
        back, there = forearm(ctx, *wave); c = there(ring(ctx, 1)); up = unit(np.array([.16, 1, -.10]))
        return [(back(v), tr, col) for v, tr, col in [rod(c - up * .16, c + up * .92, .010, .008, 6, (.62, .50, .36))]]
    held('gear:pole', POLE, 14, pole)

    def flag(name, n, m):
        def cloth(ctx):
            back, there = forearm(ctx, *wave); c = there(ring(ctx, 1)); up = unit(np.array([.16, 1, -.10])); top = c + up * .90
            side = unit(np.array([1, -.10, .35])); g = []
            for i in range(n + 1):
                for j in range(m + 1):
                    u, v = i / n, j / m; g.append(top + side * (u * .56) - up * (v * .38 + .05 * u) + np.array([0, 0, .025 * math.sin(u * 7) * u]))
            g = np.array(g); return back(np.concatenate([g, g + (0, 0, .002)]))
        T, uv = [], []; k = (n + 1) * (m + 1)
        for i in range(n):
            for j in range(m):
                q = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]; ids = [a * (m + 1) + b for a, b in q]; co = [(1 - a / n, b / m) for a, b in q]
                for f in ((0, 1, 2), (0, 2, 3)):
                    T.append([ids[z] for z in f]); uv.append([co[z] for z in f]); T.append([ids[z] + k for z in f[::-1]]); uv.append([co[z] for z in f[::-1]])
        it = LIB[name] = Item(name, FLAG, 10, np.array(T), np.array(uv, float), lambda ctx: (model(ctx, cloth(ctx)), fixed(5, 2 * k))); it.fixed = True
    flag('gear:flag', 8, 3); flag('gear:flag:far', 3, 1)

    def horn(ctx):
        c, a, o = palm(ctx, 1); return [rod(c - a * .075, c + a * .055, .027, .027, 9, (.62, .09, .07)), rod(c + a * .055, c + a * .075, .020, .010, 8, (.80, .80, .78)), rod(c + a * .085 + o * -.03, c + a * .085 + o * .11, .012, .040, 9, (.86, .30, .10))]
    held('gear:horn', GEAR, 14, horn)

    def board(ctx):
        c, a, o = palm(ctx, 1); c = ring(ctx, 1); d = -a; ax = np.stack([unit(np.cross(d, o)), d, unit(np.cross(np.cross(d, o), d))])
        return [rod(c + a * .06, c + d * .22, .012, .012, 6, (.60, .48, .34)), block(c + d * .33, (.21, .24, .012), (.70, .13, .08), ax), block(c + d * .33, (.17, .20, .018), (.82, .80, .74), ax)]
    held('gear:board', GEAR, 14, board)

    def phone(ctx):
        back, there = forearm(ctx, 1, lambda half: -half + .22, .10, -.72, (.7, -1, 0), .7); c = there(palm(ctx, 1)[0]); q = c + np.array([-.075, .030, .006])
        return [(back(v), tr, col) for v, tr, col in [block(q, (.152, .074, .010), (.07, .07, .08)), block(q + (0, 0, .0055), (.142, .066, .002), (.30, .42, .52))]]
    held('gear:phone', PHONE, 14, phone)

    def cup(ctx):  # something warm to hold on to
        back, there = forearm(ctx, 1, lambda half: -half + .17, -.40, -.56, (.6, -.8, .3), .75); c, a, o = palm(ctx, 1); c = there(c + np.cross(o, a) * .015 + o * .010) - (0, .002, 0)  # the thumb over its lid
        return [(back(v), tr, col) for v, tr, col in [rod(c - (0, .052, 0), c + (0, .046, 0), .028, .037, 10, (.80, .77, .70)), rod(c - (0, .020, 0), c + (0, .022, 0), .0335, .0365, 10, (.42, .27, .17)), rod(c + (0, .046, 0), c + (0, .054, 0), .040, .037, 10, (.16, .13, .12))]]
    held('gear:cup', CUP, 14, cup)

    def camera(ctx):
        back, there = forearm(ctx, 1, lambda half: -half + .16, .20, -.36, (.8, -1, 0), .5)
        eye = (game(ctx, ctx.base.joint(ctx.v, 'l-eye')) + game(ctx, ctx.base.joint(ctx.v, 'r-eye'))) / 2; c = eye + np.array([.012, -.008, -.085]); D, L = (.09, .09, .10), (.72, .71, .67)
        q = [block(c, (.150, .100, .070), D), block(c + (0, .062, 0), (.062, .040, .060), D), block(c + (.058, -.012, -.030), (.034, .100, .050), (.12, .12, .13)), rod(c + (0, 0, -.03), c + (0, 0, -.12), .040, .042, 12, D),
             rod(c + (0, 0, -.12), c + (0, 0, -.26), .046, .058, 12, L), rod(c + (0, 0, -.26), c + (0, 0, -.36), .064, .068, 12, D), rod(c + (0, 0, -.360), c + (0, 0, -.362), .058, .058, 12, (.07, .09, .13))]
        return [(back(v), tr, col) for v, tr, col in q]
    held('gear:camera', CAMERA, 14, camera)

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
        V, T, UV, paint = parts(specs(REF, dark)); it = LIB[name] = Item(name, GEAR, 14, T, UV, (lambda ctx, d=dark, n=len(V): (np.concatenate([q[0] for q in specs(ctx, d)]), fixed(1, n))), None, paint); it.budget = dict(near=190, mid=44)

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
