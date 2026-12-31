"""Builds the spectators: blender -b --factory-startup -P make.py -- OUT [--look wet,warm,snow] [--only 0,1,4] [--atlas]
OUT gets people.png (the shared picture), library.npz-like cache and crowd-<look>.glb. Nothing undressed is ever written."""
import json, math, multiprocessing, os, pickle, struct, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import hm
HOODUP = 79
import tools as t
import wardrobe as w
from wardrobe import SKIN, HAIR, CLOTH, TINT, COAT, LEATHER, EYE, KNIT, PANTS, HIVIS, GEAR, TINT2, Item, cloth_item, pale, dye, tee, solid, Shell, Hat, coat_paint, knit_paint
from cast import CAST, CHEER, outfit

ATLAS = (4096, 2048)
SYS = os.path.join(hm.PACKS, 'makehuman_system_assets')


def measure(ctx, spec):
    y = ctx.v[:13380][:, 1]; ground = y.min() - .11
    return spec['tall'] / (y.max() - ground), ground


class Ctx:
    """one body, dressed later"""
    def __init__(self, base, spec):
        self.base, self.spec = base, spec
        v = base.body(**{k: spec[k] for k in ('gender', 'age', 'muscle', 'weight', 'height', 'race', 'extra') if k in spec})
        self.plain = v.copy()
        face = spec.get('face')
        if face:
            race = ('caucasian', 'african', 'asian')[int(np.argmax(spec.get('race', (1, 0, 0))))]
            for k, a in face.items():
                i, d = base.target(f'expression/units/{race}/{k}'); v[i] += d * a
        self.v = hm.shape_hands(base, v, spec['curl'], spec.get('fist'), spec.get('left'))
        self.shout = np.zeros_like(self.v)  # where the face goes when the mouth opens for a cheer
        for k, a in (CHEER if face else {}).items():
            i, d = base.target(f'expression/units/{race}/{k}'); self.shout[i] += d * a
        self.W = base.weights @ M12
        p, n = base.joint(self.v, 'pelvis'), base.joint(self.v, 'neck')
        self.k = 5.65 / (n[1] - p[1]); self.o = p
        self.scale, self.ground = measure(self, spec)

    def rest(self, P):
        return (P - self.o) * self.k + np.array([0, 1.21, .07])


base = hm.Base()
M12 = hm.joint12(base.bones)
REF = Ctx(base, dict(gender=1, tall=1.78, curl=.12))
LIB = {}


def base_faces(test, skip_islands=True):
    ids = [i for i, (f, g) in enumerate(zip(base.f, base.grp)) if g == 'body' and test(f)]
    if skip_islands:
        c = {i: base.t[base.ft[i]].mean(0) for i in ids}
        ids = [i for i in ids if not (c[i][0] < .16 and .54 < c[i][1] < .64) and not (.75 < c[i][0] < .93 and c[i][1] < .14)]
    return ids


def skin_items():
    W = base.weights @ M12; B = base.bones; v = base.v
    ny = base.joint(v, 'neck')[1]
    head = base.weights[:, B.index('head')] + base.weights[:, B.index('neck_01')]
    arm = W[:, 2:6].sum(1); fore = W[:, 3] + W[:, 5]
    hand = sum(base.weights[:, B.index(b)] for b in B if b.split('_')[0] in ('hand', 'thumb', 'index', 'middle', 'ring', 'pinky'))
    shin = W[:, [7, 10]].sum(1)
    H = base_faces(lambda f: min(head[f]) > .5 or (min(v[f][:, 1]) > ny - (.6 if max(abs(v[f][:, 0])) > .45 else 1.1) and max(arm[f]) < .3 and max(abs(v[f][:, 0])) < 1.0))
    A = base_faces(lambda f: min(arm[f]) > .45)
    S = base_faces(lambda f: min(shin[f]) > .5)
    G = base_faces(lambda f: min(hand[f]) > .35)
    M = [i for i, (f, g) in enumerate(zip(base.f, base.grp)) if g == 'body' and min(head[f]) > .5 and .75 < base.t[base.ft[i]].mean(0)[0] < .93 and base.t[base.ft[i]].mean(0)[1] < .14]

    def make(name, kind, size, ids, image=None, paint=None, push=0., prep=None):
        T, F = w.tris([base.f[i] for i in ids], [base.ft[i] for i in ids])
        used = np.unique(T); T2 = np.searchsorted(used, T)

        def place(ctx):
            V = ctx.v[used]
            if push:
                V = V + t.normals(V, T2) * push
            return V, ctx.W[used]
        place.used = used
        load = (lambda: prep(t.read_image(image)) if prep else t.read_image(image)) if image else None
        return Item(name, kind, size, T2, base.t[F], place, load, paint, F)
    return H, A, S, G, M, make


def build_library():
    H, A, S, G, M, make = skin_items()
    for name, (skin, tone, lift) in SKINS.items():
        d = os.path.join(SYS, 'skins', skin); path = os.path.join(d, [f for f in os.listdir(d) if f.endswith('.png')][0])

        def prep(a, lift=lift, calm=.62 if name[0] == 'm' else .38):
            a = a.copy(); c = np.clip(a[:, :, :3], 0, 1); red = c[..., 0] - .5 * (c[..., 1] + c[..., 2]); mid = np.median(red[int(.45 * len(red)):int(.55 * len(red)), int(.75 * len(red)):int(.95 * len(red))])
            over = np.clip(red - mid * 1.25, 0, 1) * calm; c[..., 0] -= over * .55; c[..., 1] += over * .30; c[..., 2] += over * .16
            a[:, :, :3] = np.clip(c, 0, 1) ** lift[0] * np.array(lift[1], np.float32); return a
        LIB['face:' + name] = make('face:' + name, SKIN, 900, H, path, prep=prep)
        if tone == name:
            LIB['arm:' + name] = make('arm:' + name, SKIN, 420, A, path, prep=prep)
            LIB['shin:' + name] = make('shin:' + name, SKIN, 200, S, path, prep=prep)
    LIB['mouth'] = make('mouth', SKIN, 200, M, paint=solid((.45, .16, .15), .1))
    LIB['glove:dark'] = make('glove:dark', CLOTH, 200, G, paint=solid((.17, .17, .19), .22, 6.), push=.045)
    LIB['glove:wool'] = make('glove:wool', KNIT, 200, G, paint=solid((.72, .72, .72), .25, 14.), push=.055)
    for c in ('brown', 'blue', 'green', 'grey'):
        LIB['eye:' + c] = cloth_item('eye:' + c, EYE, 'low-poly', 190, image=os.path.join(SYS, 'eyes', 'materials', c + '_eye.png'), prep=quiet_eyes, keep=lambda c, i: c.v0[c.f[i]].mean(0)[2] > 1.12)
    LIB['teeth'] = cloth_item('teeth', EYE, 'teeth_base', 60, part=range(1, 30), paint=solid((.86, .83, .76), .02), keep=lambda c, i: abs(c.v0[c.f[i]].mean(0)[0]) < .30 and c.v0[c.f[i]].mean(0)[1] > 6.18)

    teeth_strip()

    # hair: strands and the ragged edge stay in the picture as transparency, only cards that are nearly empty go
    def hair(name, source, parts, color, mean, size=440, contrast=1.35):
        def prep(a):
            m = a[:, :, 3] > .5; g = grey_of(a); mid = np.median(g[m]); c = np.clip(mean * (g / mid) ** contrast, mean * .25, min(1, mean * 2.1)) * np.array(color, np.float32)
            c[~m] = mean * np.array(color, np.float32) * .8; a = a.copy(); a[:, :, :3] = c; return a
        it = cloth_item(name, HAIR, source, size, part=parts, prep=prep)
        alpha = t.read_image(it.cloth.texture)[:, :, 3]; hh, ww = alpha.shape
        uv = it.uv.mean(1); q = np.stack([it.uv[:, 0], it.uv[:, 1], it.uv[:, 2], uv], 1)
        a = alpha[np.clip(((1 - q[..., 1] % 1) * hh).astype(int), 0, hh - 1), np.clip((q[..., 0] % 1 * ww).astype(int), 0, ww - 1)].mean(1)
        ok = a > .16
        it.T, it.uv, it.uvid = it.T[ok], it.uv[ok], it.uvid[ok]
        LIB[name] = it
    BR, DK, FA, GR, AU = (1, .78, .58), (1, .90, .84), (1, .84, .60), (1, .99, .97), (1, .66, .42)
    hair('hair:short1', 'short02', [0], BR, .30); hair('hair:short2', 'short03', [0], FA, .52); hair('hair:short3', 'short02', [0], DK, .14)
    hair('hair:short4', 'short01', [0], GR, .50, contrast=.7); hair('hair:short5', 'short03', [0], DK, .17); hair('hair:short6', 'short01', [0], AU, .36)
    hair('hair:bob1', 'bob02', range(0, 5), BR, .34); hair('hair:bob2', 'bob01', [0], GR, .60); hair('hair:bob3', 'bob01', [0], DK, .15)
    hair('hair:tail1', 'ponytail01', [0, 1, 2], FA, .56); hair('hair:tail2', 'ponytail01', [0, 1, 2], BR, .27); hair('hair:long1', 'long01', [0], AU, .36, 420)

    # trousers
    c4, c5, f1 = 'male_casualsuit04', 'male_casualsuit05', 'female_casualsuit01'
    LIB['jeansM'] = cloth_item('jeansM', PANTS, c4, 800, [0], ao=True, prep=dye((.84, .91, 1.), .33, .85, .8))
    LIB['jeansF'] = cloth_item('jeansF', PANTS, f1, 800, [1], ao=True, prep=dye((.80, .88, 1.), .27, .95))
    LIB['jeansD'] = cloth_item('jeansD', PANTS, c4, 640, [0], ao=True, prep=dye((.84, .90, 1.), .19, 1.1))
    LIB['cords'] = cloth_item('cords', PANTS, c4, 640, [0], ao=True, prep=dye((1, .84, .62), .42, .55))
    calf = .46 * base.joint(base.v, 'l-knee')[1] + .54 * base.joint(base.v, 'l-ankle')[1]; short = lambda c, i: c.v0[c.f[i]].mean(0)[1] > calf
    LIB['jeansC'] = cloth_item('jeansC', PANTS, c4, 640, [0], ao=True, prep=dye((.86, .92, 1.), .36, .85, .7), keep=short)
    LIB['cordsC'] = cloth_item('cordsC', PANTS, c4, 560, [0], ao=True, prep=dye((1, .90, .74), .46, .5), keep=short)
    LIB['outdoor'] = cloth_item('outdoor', PANTS, 'cortu_cargo_pants', 420, prep=dye((.92, 1., .82), .30, 1.1))
    LIB['wool'] = cloth_item('wool', PANTS, 'toigo_wool_pants', 420, prep=dye((.90, .95, 1.), .24, 1.))

    # tops from the packs
    LIB['field'] = cloth_item('field', COAT, c5, 1150, [0], ao=.30, prep=plain_lapels)
    LIB['field'].place = w.slim_sleeves(LIB['field'].place, .10)
    LIB['fieldshirt'] = cloth_item('fieldshirt', CLOTH, c5, 560, [2, 3], ao=True, prep=dye((1, .95, .88), .62, .35))
    LIB['sweater'] = cloth_item('sweater', TINT, 'toigo_fisherman_sweater', 640, prep=pale(.74, 1.3))
    LIB['shirt'] = cloth_item('shirt', TINT2, 'male_casualsuit03', 760, [0], ao=True, prep=pale(.80, .45), keep=shirt_only)
    LIB['blouse'] = cloth_item('blouse', TINT2, 'female_elegantsuit01', 760, [0], ao=True, prep=pale(.82, .38))
    LIB['teeM'] = cloth_item('teeM', TINT2, c4, 700, [1], ao=True, prep=tee(.80, (.554, .157, .078)))
    LIB['teeF'] = cloth_item('teeF', TINT2, f1, 700, [0], ao=True, prep=tee(.80, (.79, .232, .083)))
    LIB['polo'] = cloth_item('polo', TINT2, 'namuhekam_male_polo_shirt', 560, [0, 1, 2], prep=pale(.78, .8))

    # shoes
    LIB['brogue'] = cloth_item('brogue', LEATHER, 'shoes01', 330, prep=lambda a: dye((1, .74, .5), .30, 1., .7)(a))
    LIB['hiker'] = cloth_item('hiker', LEATHER, 'shoes02', 330, prep=lambda a: dye((1, .86, .7), .34, .9, .6)(a))
    LIB['blackshoe'] = cloth_item('blackshoe', LEATHER, 'shoes04', 300)
    LIB['trainer'] = cloth_item('trainer', LEATHER, 'shoes05', 330)
    LIB['ankle'] = cloth_item('ankle', LEATHER, 'toigo_ankle_boots_male', 260)
    for n, c in (('green', (.13, .165, .10)), ('navy', (.055, .075, .12)), ('red', (.36, .09, .08))):
        LIB['welly:' + n] = boots_item('welly:' + n, c, 230)

    # home-made: waterproof, quilted coat
    def shell(name, kind, size, sh, **paint):
        T, uv = sh.topology(REF)
        LIB[name] = Item(name, kind, size, T, uv, sh.place, None, coat_paint(sh, REF, **paint)); LIB[name].shell = sh
    shell('rain', COAT, 640, Shell(.17, 1.45, seed=1), tone=.80)
    shell('rain2', COAT, 640, Shell(.20, 1.75, seed=5, fold=.07), tone=.80, yoke=(.46, .46, .48))
    shell('puffer', COAT, 640, Shell(.24, 1.35, quilt=True, seed=2, collar=.62), tone=.80, quilt=True, pockets=True)
    shell('parka', COAT, 640, Shell(.30, 2.1, seed=7, fold=.06, collar=.6), tone=.76)

    # hats
    def hat(name, kind, size, h, paint):
        LIB[name] = Item(name, kind, size, h.T, h.uv, h.place, None, paint)
    hat('beanie', KNIT, 300, Hat(base, .16, cuff=.62, puff=.14), knit_paint((.80, .80, .80), None, .24))
    hat('beanie2', KNIT, 300, Hat(base, .16, cuff=.62, puff=.22), knit_paint((.80, .80, .80), (.42, .42, .45), .24))
    LIB['hoodup'] = w.hood_up(REF, HOODUP, 330); LIB['hoodup'].budget = dict(near=420, mid=150)
    LIB['cap'] = cloth_item('cap', KNIT, 'toigo_maga_hat', 260, paint=cap_paint)
    LIB['newsboy'] = cloth_item('newsboy', CLOTH, 'jujube_newsboy_cap', 260, paint=solid((.36, .33, .28), .30, 11.))
    LIB['sunhat'] = cloth_item('sunhat', CLOTH, 'fedora01', 340, prep=dye((1, .90, .70), .74, .45))
    import extras
    extras.add(LIB, base, REF, Item)


def plain_lapels(a):
    """the turned-back edges of this jacket borrow the striped shirt of the picture: they get the jacket's own cloth"""
    a = a.copy(); h, wd = a.shape[:2]; g = grey_of(a); m = float(np.median(g[g > .03])); grain = np.random.default_rng(5).normal(1, .05, (h, wd, 1))
    for x0, y0, x1, y1 in ((0, .10, .205, .225), (.57, 0, .70, .31), (.83, .245, .965, .56), (.60, .55, .81, .64)):
        q = np.s_[int(y0 * h):int(y1 * h), int(x0 * wd):int(x1 * wd)]; a[q][:, :, :3] = m * .80 * grain[q]
    return pale(.72, 1.15)(a)


def quiet_eyes(a):
    """the irises of the pack shine like glass marbles"""
    a = a.copy(); g = grey_of(a); a[:, :, :3] = (g + (a[:, :, :3] - g) * .5) * .88; return a


def teeth_strip():
    """one bent band for the upper teeth instead of three thousand triangles"""
    c = LIB['teeth'].cloth; order = sorted(t.mesh_parts(c.f), key=len, reverse=True)[1:]
    ref = c.fit(base.v); pick = [np.unique(sum((list(c.f[i]) for i in q), [])) for q in order if len(q) > 30]
    up = [q for q in pick if ref[q][:, 1].mean() > np.mean([ref[p_][:, 1].mean() for p_ in pick]) and abs(ref[q][:, 0].mean()) < .32]
    up.sort(key=lambda q: ref[q][:, 0].mean()); n = len(up)

    def place(ctx):
        V = c.fit(ctx.v); rows = [[], []]
        for q in up:
            P = V[q]; z = np.percentile(P[:, 2], 92); rows[0].append((P[:, 0].mean(), P[:, 1].min(), z)); rows[1].append((P[:, 0].mean(), P[:, 1].max(), z - .01))
        P = np.array(rows[0] + rows[1]); e = (P[:, 0] / np.abs(P[:, 0]).max()) ** 2; P[:, 1] -= .060; P[:, 2] -= .055; P[:n, 1] += .11 * e[:n]; P[n:, 1] += .08 * e[n:]; P[:, 2] -= .05 * e; W = np.zeros((2 * n, 12)); W[:, 1] = 1; return P, W
    T, uv = [], []
    for i in range(n - 1):
        a, b, d, e = i, i + 1, n + i, n + i + 1; u, v = i / (n - 1), (i + 1) / (n - 1)
        T += [(a, b, d), (b, e, d)]; uv += [((u, 0), (v, 0), (u, .3)), ((v, 0), (v, .3), (u, .3))]
    LIB['teeth'] = Item('teeth', EYE, 60, np.array(T), np.array(uv), place, None, lambda P, N, uv: np.ones((len(P), 3)) * (.88, .85, .78) * (1 - .25 * (np.abs(((uv[:, 0] * (n - 1)) % 1) - .5) < .06))[:, None])


def grey_of(a):
    return (a[..., :3] * np.array([.3, .59, .11], np.float32)).sum(-1, keepdims=True)


def shirt_only(c, i):
    return c.t[c.ft[i]].mean(0)[1] < .8 and not (c.t[c.ft[i]].mean(0)[1] > .42 and .05 < c.t[c.ft[i]].mean(0)[0] < .78)


def boots_item(name, color, size):
    """Wellingtons: the skin of foot and shin pushed outward until toes and ankle have gone, with a flat sole and a turned-in rim"""
    W = base.weights @ M12; leg = W[:, [7, 8, 10, 11]].sum(1); v = base.v; ank, kne = base.joint(v, 'l-ankle')[1], base.joint(v, 'l-knee')[1]
    top = kne - .95
    ids = base_faces(lambda f: min(leg[f]) > .5 and max(v[f][:, 1]) < top, False)
    T, F = w.tris([base.f[i] for i in ids], [base.ft[i] for i in ids]); used = np.unique(T); T = np.searchsorted(used, T)
    P = v[used]; side = P[:, 0] > 0
    uv = np.zeros((len(T), 3, 2))
    for s in (0, 1):
        m = side[T[:, 0]] == bool(s); c = np.array([(1 if s else -1) * 1.85, 0, .35])
        q = P[T[m]]; a = np.arctan2((q[..., 0] - c[0]) * (1 if s else -1), q[..., 2] - c[2]) / (2 * math.pi) + .5; h = (q[..., 1] - P[:, 1].min()) / 4.6
        far_ = np.ptp(a, axis=1) > .5; a[far_] = np.where(a[far_] < .5, a[far_] + 1, a[far_]); uv[m] = np.stack([a * .8 + s * 1.4, h], 2)
    loops = t.boundary_loops(T); rims = [l for l in loops if P[l][:, 1].mean() > ank + 1]

    def place(ctx):
        V = ctx.v[used].copy(); body = V.copy(); floor = V[:, 1].min(); a = ctx.base.joint(ctx.v, 'l-ankle')[1]; k = np.clip((V[:, 1] - a) / 1.2, 0, 1)
        rim = np.zeros(len(V)); rim[sum(rims, [])] = 1
        V = t.laplace(V, T, 26, .5, keep=rim)
        N = t.normals(V, T); V = V + N * (.20 + .14 * k + .10 * (1 - k))[:, None]
        for sd in (-1, 1):  # straight shaft: no calf, no thin ankle
            m = np.sign(V[:, 0]) == sd; c = np.array([np.mean(V[m & (k > .9)][:, 0]), np.mean(V[m & (k > .9)][:, 2])])
            r = np.hypot(V[:, 0] - c[0], V[:, 2] - c[1]); want = np.percentile(r[m & (k > .9)], 70); g = m & (k > .25)
            f = 1 + (want / np.maximum(r, .1) - 1) * .7 * k; V[g, 0] = c[0] + (V[g, 0] - c[0]) * f[g]; V[g, 2] = c[1] + (V[g, 2] - c[1]) * f[g]
        V[:, 1] = np.maximum(V[:, 1], floor - .10)
        low = V[:, 1] < floor + .12; V[low, 1] = floor - .10
        for l in rims:
            V[l, 1] = V[l, 1].mean() + .12 * np.clip((V[l, 2] - V[l, 2].mean()), -1, 1)
        W2 = ctx.W[used]; return V, W2
    return Item(name, LEATHER, size, T, uv, place, None, welly(color))


def welly(color):
    def f(P, N, uv):
        c = np.ones((len(P), 3)) * np.array(color); y = P[:, 1]
        c *= (1 + .10 * w.noise3(P, 3, 2))[:, None]
        c[y < -8.0] *= .5
        c[(y > -4.55)] *= 1.45
        c *= (1 - .3 * np.clip((-7.2 - y) / .9, 0, 1) * (.5 + .5 * w.noise3(P, 5, 6)))[:, None]
        return c
    return f


def cap_paint(P, N, uv):
    c = np.ones((len(P), 3)) * .80
    m = P.mean(0); a = np.arctan2(P[:, 0], P[:, 2] - .3)
    seam = np.abs(((a / (2 * math.pi) * 6) % 1) - .5) > .485
    c[seam] *= .7
    c *= (1 + .05 * w.noise3(P, 12, 3))[:, None]
    return c


SKINS = {  # name: (picture, whose hands, (gamma, tint))
    'm1': ('young_caucasian_male', 'm1', (1.12, (.97, .95, .94))),
    'm2': ('young_caucasian_male2', 'm1', (1.05, (1, .98, .97))),
    'm3': ('middleage_caucasian_male', 'm1', (1.12, (.98, .95, .93))),
    'm4': ('old_caucasian_male', 'm1', (1.10, (.95, .90, .88))),
    'm5': ('young_african_male', 'm5', (.92, (1.02, 1, 1))),
    'm6': ('young_asian_male', 'm1', (1.10, (1, .97, .93))),
    'f1': ('young_caucasian_female', 'm1', (1.05, (.98, .96, .95))),
    'f2': ('young_caucasian_female2', 'm1', (1.10, (1, .97, .95))),
    'f3': ('middleage_caucasian_female', 'm1', (1.10, (.98, .95, .93))),
    'f4': ('old_caucasian_female', 'm1', (1.10, (.98, .94, .91))),
    'f5': ('middleage_african_female', 'm5', (.90, (1, 1, 1))),
    'f6': ('young_asian_female', 'm1', (1.08, (1, .97, .93))),
}


PAD = 5


def corners(it, ids, lo, hi, s):
    px = np.empty((len(ids), 3, 2)); px[:, :, 0] = (it.uv[ids][:, :, 0] - lo[0]) * s + PAD; px[:, :, 1] = (hi[1] - it.uv[ids][:, :, 1]) * s + PAD
    return px


def bake(n):
    jobs, k = BAKE; it = LIB[n]; V, _ = it.place(REF); N = t.smooth_normals(V, it.T); out = []; total, count = np.zeros(3), 0
    a = None
    if it.image:
        a = it.image(); f = it.size * k / a.shape[1]
        a = t.resize(a, max(8, int(a.shape[1] * f)), max(8, int(a.shape[0] * f)))if f < 1 else a
        a = a if it.kind == HAIR else a[:, :, :3]
    for box, ids, lo, hi in jobs[n]:
        x, y, wd, h = box; px = corners(it, ids, lo, hi, it.size * k)
        got, hit = t.raster(px, np.concatenate([V[it.T[ids]], N[it.T[ids]], it.uv[ids]], 2), wd, h)
        tile = np.zeros((h, wd, 4 if it.kind == HAIR else 3), np.float32)
        if a is not None:
            H2, W2 = a.shape[:2]; u, v = got[..., 6][hit] % 1 * W2 - .5, (1 - got[..., 7][hit] % 1) * H2 - .5
            u0, v0 = np.floor(u).astype(int), np.floor(v).astype(int); fu, fv = (u - u0)[:, None], (v - v0)[:, None]
            c = lambda a_, b_: a[np.clip(b_, 0, H2 - 1), np.clip(a_, 0, W2 - 1)]
            tile[hit] = (c(u0, v0) * (1 - fu) + c(u0 + 1, v0) * fu) * (1 - fv) + (c(u0, v0 + 1) * (1 - fu) + c(u0 + 1, v0 + 1) * fu) * fv
        else:
            n_ = got[..., 3:6][hit]; n_ /= np.maximum(np.linalg.norm(n_, axis=1, keepdims=True), 1e-9)
            tile[hit] = it.paint(got[..., :3][hit], n_, got[..., 6:8][hit])
        total += tile[hit][:, :3].sum(0); count += hit.sum(); out.append((box, t.dilate(tile, hit, 7)))
    return n, out, total / max(1, count)


def pack_atlas(names):
    """every island of every garment gets its place in the shared picture"""
    AW, AH = ATLAS; pad = PAD
    isl = []
    for n in names:
        it = LIB[n]
        for ids in t.uv_islands(it.uvid):
            uv = it.uv[ids].reshape(-1, 2); lo, hi = uv.min(0), uv.max(0)
            isl.append([n, np.array(ids), lo, hi])
    swatch = 12; SW = AW // swatch
    order = [n for n in names]
    top = swatch * (1 + (len(order) - 1) // SW)

    def attempt(k):
        boxes = sorted(((max(3, int(math.ceil((hi[1] - lo[1]) * LIB[n].size * k))) + 2 * pad, max(3, int(math.ceil((hi[0] - lo[0]) * LIB[n].size * k))) + 2 * pad, i) for i, (n, _, lo, hi) in enumerate(isl)), reverse=True)
        # skyline: columns of 8 px
        g = 8; sky = np.full(AW // g, top, int); out = {}
        for h, wd, i in boxes:
            turn = False
            c = -(-wd // g)
            if c > len(sky):
                return None
            win = np.lib.stride_tricks.sliding_window_view(sky, c).max(1); j = int(win.argmin()); y = int(win[j])
            if y + h > AH:
                return None
            out[i] = (j * g, y, wd, h); sky[j:j + c] = y + h
        return out, sky.max()
    lo_k, hi_k, best = .4, 1.8, None
    for _ in range(12):
        k = (lo_k + hi_k) / 2; r = attempt(k)
        if r:
            best, lo_k = (k, r), k
        else:
            hi_k = k
    k, (boxes, high) = best
    print('atlas scale', round(k, 3), 'islands', len(isl), 'filled to', high)
    img = np.full((AH, AW, 4), .4, np.float32); img[:, :, 3] = 1
    jobs = {}
    for i, (n, ids, lo, hi) in enumerate(isl):
        jobs.setdefault(n, []).append((boxes[i], ids, lo, hi))
        it = LIB[n]; x, y, wd, h = boxes[i]
        if it.atlas is None:
            it.atlas = np.zeros(it.uv.shape)
        it.atlas[ids] = (corners(it, ids, lo, hi, it.size * k) + (x, y)) / (AW, AH)
    # the work is plain numpy: a few forked helpers share it, the big ones first
    global BAKE; BAKE = (jobs, k)
    names_ = sorted(jobs, key=lambda n: -sum(q[0][2] * q[0][3] for q in jobs[n]))
    with multiprocessing.get_context('fork').Pool(int(os.environ.get('BAKERS', '6'))) as pool:
        for n, tiles, c in pool.imap_unordered(bake, names_):
            for (x, y, wd, h), tile in tiles:
                img[y:y + h, x:x + wd, :tile.shape[2]] = tile
            LIB[n].mean = c
    for j, n in enumerate(order):
        it = LIB[n]; c = it.mean; X, Y = j % SW * swatch, j // SW * swatch
        img[Y:Y + swatch, X:X + swatch, :3] = c; it.swatch = ((X + swatch / 2) / AW, (Y + swatch / 2) / AH)
    return img


def one_face(n):
    global ONLY; ONLY = [n]; it = LIB.get('face:' + n)
    if it is None or it.atlas is None:
        return None
    q = it.atlas.reshape(-1, 2) * ATLAS; x0, y0 = np.floor(q.min(0)).astype(int) - 8; x1, y1 = np.ceil(q.max(0)).astype(int) + 9; x0, y0 = max(0, x0), max(0, y0)
    paint_faces(PICTURE); paint_brows(PICTURE); paint_beards(PICTURE); m = t.raster(it.atlas * ATLAS - (x0, y0), np.zeros(it.atlas.shape[:2] + (1,)), x1 - x0, y1 - y0)[1]
    at = np.nonzero(m); at = at[0] + y0, at[1] + x0; return at, PICTURE[at]


def paint_all(img):
    """every face by itself, several at a time"""
    global PICTURE; PICTURE = img[:, :, :3]
    with multiprocessing.get_context('fork').Pool(int(os.environ.get('BAKERS', '6'))) as pool:
        for r in pool.imap(one_face, SKINS, 1):
            if r:  # only the part that the face covers: other things lie right beside it
                PICTURE[r[0]] = r[1]


def paint_faces(img):
    """blood in cheeks, nose and ears, shade round the eyes and the dark line of the lashes: what tells skin from wax"""
    AW, AH = ATLAS; soft = lambda d, r: np.exp(-(d / r) ** 2)
    for n in ONLY:
        it = LIB.get('face:' + n)
        if it is None or it.atlas is None:
            continue
        V, _ = it.place(REFPLAIN); m = LIB['mouth'].place(REFPLAIN)[0]; eyes = [base.joint(REFPLAIN.v, s + '-eye') for s in 'lr']; e = eyes[0]; my = (m[:, 1].max() + m[:, 1].min()) / 2; u = e[1] - my
        px = it.atlas * (AW, AH); lo = np.floor(px.reshape(-1, 2).min(0)).astype(int); hi = np.ceil(px.reshape(-1, 2).max(0)).astype(int) + 1; wd, h = hi - lo
        got, hit = t.raster(px - lo, V[it.T], wd, h); P = got[hit][:, :3].astype(float); box = img[lo[1]:hi[1], lo[0]:hi[0]]
        x, y, z = np.abs(P[..., 0]) / u, (P[..., 1] - my) / u, P[..., 2]
        nose = V[np.argmax(V[:, 2] * (np.abs(V[:, 0]) < .12))]; ear = np.abs(V[:, 0]).max(); dark = n in ('m5', 'f5')
        cheek = soft(np.hypot(x - .82, (y - .42) * 1.2), .34); tip = soft(np.linalg.norm(P - nose, axis=1) / u, .24); ears = np.clip((np.abs(P[..., 0]) / ear - .84) / .10, 0, 1) * (y > .1) * (y < 1.6)
        chin = soft(np.hypot(x, y + .52), .22)
        rng = w.noise3(P, 3.1, 31); fine = w.noise3(P, 11., 32)
        red = np.clip((.62 * cheek + .60 * tip + .60 * ears + .20 * chin) * (1 + .5 * rng) + .10 * rng, -.15, .9) * (.45 if dark else .8 if n in ('f1', 'f6', 'f2') else 1.)
        c = box[hit] * (1 + red[..., None] * np.array((.03, -.22, -.20), np.float32)) * (1 + .035 * fine + .03 * rng)[..., None]
        shade, lash, crease = np.zeros((3, len(P)))
        loops = [np.array(l) for l in t.boundary_loops(it.T)]
        for q in eyes:
            d = np.hypot((P[..., 0] - q[0]) / 1.25, P[..., 1] - q[1] + .02) / u; front = z > q[2] - .35
            shade = np.maximum(shade, soft(d - .20, .20) * front * (1 - .45 * (P[..., 1] < q[1])))
            near = [l for l in loops if np.linalg.norm(V[l].mean(0)[:2] - q[:2]) < .30 and len(l) > 8]
            if not near:
                print('no lid', n); continue
            l = V[max(near, key=len)]; l = np.concatenate([l + (np.roll(l, -1, 0) - l) * k for k in np.linspace(0, 1, 8, False)]); ii = np.nonzero((d < .75) & front)[0]; A = P[ii]
            dd = np.sqrt(((A[:, None] - l[None]) ** 2).sum(2)); k = dd.argmin(1); dd = dd[np.arange(len(k)), k]; up = l[k][:, 1] > l[:, 1].mean() - .01
            lash[ii] = np.maximum(lash[ii], np.where(up, np.clip(1.6 - dd / .032, 0, 1), .45 * np.clip(1.5 - dd / .020, 0, 1)))
            crease[ii] = np.maximum(crease[ii], up * soft(dd - .085, .022))
        c = c * (1 - (.30 * shade)[..., None] * np.array((.75, 1., .95), np.float32)) * (1 - .30 * crease)[..., None]
        k = ((.90 if n[0] == 'f' else .78) * lash)[..., None]; c = c * (1 - k) + np.array((.10, .07, .06), np.float32) * k
        box[hit] = np.clip(c, 0, 1)


def paint_brows(img):
    """the skins have no eyebrows: the hair cards of the packs are pressed onto the faces"""
    AW, AH = ATLAS
    for n, (which, color, strength) in ((k, BROWS[k]) for k in ONLY if k in BROWS):
        it = LIB.get('face:' + n)
        if it is None or it.atlas is None:
            continue
        d = os.path.join(SYS, 'eyebrows', which); c = hm.Cloth(os.path.join(d, which + '.mhclo')); a = t.read_image(os.path.join(d, which + '.png'))
        V, _ = it.place(REFPLAIN); tr = t.tree(V, it.T); B = c.fit(REFPLAIN.v); T, F = w.tris(c.f, c.ft)
        pos = np.zeros((len(B), 2))
        for i, p in enumerate(B):
            loc, _, f, _ = tr.find_nearest(p); b = t.bary(np.array(loc), *V[it.T[f]]); pos[i] = b @ it.atlas[f] * (AW, AH)
        px = pos[T]
        good = np.abs(np.ptp(px, axis=1)).max(1) < 60
        lo = np.floor(px[good].reshape(-1, 2).min(0)).astype(int) - 2; hi = np.ceil(px[good].reshape(-1, 2).max(0)).astype(int) + 2; wd, h = hi - lo
        got, hit = t.raster(px[good] - lo, np.concatenate([c.t[F][good]], 2), wd, h)
        H2, W2 = a.shape[:2]; u = np.clip((got[..., 0] * W2).astype(int), 0, W2 - 1); v = np.clip(((1 - got[..., 1]) * H2).astype(int), 0, H2 - 1)
        al = np.zeros((h, wd), np.float32)
        for dy in range(-3, 4):
            for dx in range(-3, 4):
                al += a[np.clip(v + dy * 2, 0, H2 - 1), np.clip(u + dx * 2, 0, W2 - 1), 3] / 49
        al = (al * hit * strength)[..., None].clip(0, .95); box = img[lo[1]:hi[1], lo[0]:hi[0]]
        box[:] = box * (1 - al) + np.array(color, np.float32) * al


def paint_beards(img):
    """beards and stubble, drawn where the jaw of the reference face lies"""
    AW, AH = ATLAS
    for n, (color, strength, full) in ((k, BEARDS[k]) for k in ONLY if k in BEARDS):
        it = LIB.get('face:' + n)
        if it is None or it.atlas is None:
            continue
        V, _ = it.place(REFPLAIN); m = LIB['mouth'].place(REFPLAIN)[0]; e = base.joint(REFPLAIN.v, 'l-eye'); front = V[np.abs(V[:, 0]) < .1]
        lip = front[np.argmin(np.abs(front[:, 1] - (m[:, 1].max() + m[:, 1].min()) / 2) + 9 * (front[:, 2] < m[:, 2].max() - .1))]; u = e[1] - lip[1]
        px = it.atlas * (AW, AH); lo = np.floor(px.reshape(-1, 2).min(0)).astype(int); hi = np.ceil(px.reshape(-1, 2).max(0)).astype(int) + 1; wd, h = hi - lo
        got, hit = t.raster(px - lo, V[it.T], wd, h); P = got[hit][:, :3]; x, y, z = np.abs(P[..., 0]) / u, (P[..., 1] - lip[1]) / u, (P[..., 2] - e[2]) / u
        soft = lambda a, w_: np.clip(a / w_ + .5, 0, 1)
        cheek = soft(-.12 + .75 * np.clip(x - .45, 0, 1) + .30 * np.clip(.45 - x, 0, 1) * 0 - y, .22); under = soft(y + 1.15 + .25 * x, .35); side = soft(.95 * full + .35 * (1 - full) - x * .55 + .2, .3); back = soft(z + 1.25, .3)
        lipc = soft(np.hypot(x / .50, (y + .04) / .20) - 1, .28); tache = soft(.50 - x, .22) * soft(y - .10 + .10 * x, .07) * soft(.36 - .20 * x - y, .12)
        rng = np.random.default_rng(3); q = rng.random((h // 2 + 1, wd // 2 + 1)).repeat(2, 0).repeat(2, 1)[:h, :wd][hit]
        a = (np.maximum(cheek * under * side * back * lipc, tache) * strength * (.72 + .5 * q)).clip(0, .94)[..., None]; box = img[lo[1]:hi[1], lo[0]:hi[0]]
        box[hit] = box[hit] * (1 - a) + np.array(color, np.float32) * (.75 + .5 * q[..., None]) * a


BEARDS = {'m2': ((.20, .145, .105), .84, 1), 'm4': ((.62, .60, .57), .85, 1), 'm1': ((.36, .24, .15), .46, 1), 'm3': ((.22, .16, .12), .34, 1), 'm6': ((.10, .085, .08), .38, 0), 'm5': ((.05, .04, .04), .45, 0)}
DARK, BROWN, FAIR, GREY = (.10, .075, .06), (.17, .11, .075), (.30, .20, .12), (.40, .37, .34)
BROWS = {'m1': ('eyebrow009', FAIR, 1.7), 'm2': ('eyebrow004', DARK, 1.6), 'm3': ('eyebrow009', BROWN, 1.8), 'm4': ('eyebrow004', GREY, 1.6), 'm5': ('eyebrow004', (.04, .03, .03), 1.6),
         'm6': ('eyebrow009', DARK, 1.7), 'f1': ('eyebrow001', (.26, .15, .09), 1.6), 'f2': ('eyebrow001', BROWN, 1.6), 'f3': ('eyebrow001', BROWN, 1.6), 'f4': ('eyebrow007', GREY, 1.5), 'f5': ('eyebrow001', (.04, .03, .03), 1.6), 'f6': ('eyebrow001', DARK, 1.6)}
REFPLAIN = REF

NEAR = {'face': 1300, 'arm': 640, 'shin': 200, 'glove': 420, 'mouth': 40, 'teeth': 40, 'eye': 72, 'hair': 520, 'pants': 640, 'top': 1250, 'under': 200, 'shoe': 420, 'hat': 300, 'extra': 260, 'gear': 400, 'bag': 240, 'hoodup': 260}
MID = {'face': 430, 'arm': 190, 'shin': 60, 'glove': 130, 'mouth': 14, 'teeth': 12, 'eye': 24, 'hair': 150, 'pants': 200, 'top': 400, 'under': 50, 'shoe': 120, 'hat': 110, 'extra': 90, 'gear': 90, 'bag': 80, 'hoodup': 90}


def role(it):
    n = it.name.split(':')[0]
    if n in ('gear', 'bag', 'hoodup'):
        return n
    if n in ('face', 'arm', 'shin', 'glove', 'mouth', 'teeth', 'eye', 'hair'):
        return n
    if it.kind == PANTS:
        return 'pants'
    return ROLE.get(n, 'top')


ROLE = {'fieldshirt': 'under', 'brogue': 'shoe', 'hiker': 'shoe', 'blackshoe': 'shoe', 'trainer': 'shoe', 'ankle': 'shoe', 'welly': 'shoe', 'beanie': 'hat', 'beanie2': 'hat', 'cap': 'hat', 'newsboy': 'hat', 'sunhat': 'hat', 'hood': 'hat', 'scarf': 'extra', 'pompom': 'extra', 'vest': 'top'}
LAYER = {'mouth': 0, 'eye': 0, 'teeth': 0, 'face': 0, 'arm': 0, 'shin': 0, 'pants': 1, 'under': 2, 'glove': 1, 'hair': 1, 'shoe': 2, 'top': 3, 'hat': 4, 'extra': 5, 'gear': 6, 'bag': 5, 'hoodup': 6}


class Piece:
    def __init__(self, it, ctx):
        self.it, self.role = it, role(it)
        self.layer = getattr(it, 'layer', LAYER[self.role])
        self.V, self.W = it.place(ctx); self.T = it.T.copy(); self.UV = it.atlas.copy()
        if self.role == 'shoe' and not (it.name.startswith('welly') or it.name == 'ankle'):
            self.layer = .5  # socks go under the trousers
        if self.role == 'hair':  # no fringe over the eyes
            e = ctx.base.joint(ctx.v, 'l-eye'); c = self.V[self.T].mean(1)
            ok = ~((np.abs(c[:, 0]) < e[0] + .42) & (c[:, 1] < e[1] + .34) & (c[:, 2] > e[2] - .25)); self.T, self.UV = self.T[ok], self.UV[ok]
        self.N = t.smooth_normals(self.V, self.T)
        self.hidden = np.zeros(len(self.V), bool)
        self.dark = np.zeros(len(self.V)); self.D = ctx.shout[it.place.used] if self.role in ('face', 'mouth') else np.zeros_like(self.V)


def tuck(a, b, reach=.42, poke=.26, scalp=False, open_=1e9):
    """what lies under b is taken away; what pokes through a little is pushed back under it"""
    if not len(a.T):
        return
    tr = b.tree; lo, hi = b.V.min(0) - .3, b.V.max(0) + .3
    for i in np.nonzero(((a.V > lo) & (a.V < hi)).all(1) & ~a.hidden)[0]:
        p, n = a.V[i], a.N[i]
        hit = tr.ray_cast(p.tolist(), n.tolist(), reach)
        if hit[0] is not None and np.dot(hit[1], n) > 0:
            if scalp:  # seen between the strands: stays, a little deeper and in the dark of the hair
                a.V[i] = p - n * max(0., .07 - hit[3]); a.dark[i] = 1
            elif p[1] < open_:  # but one can look into a collar
                a.hidden[i] = True
            continue
        hit = tr.ray_cast(p.tolist(), (-n).tolist(), poke)
        if hit[0] is not None and np.dot(hit[1], n) > .35:
            a.V[i] = np.array(hit[0]) - n * (.08 if scalp else .05)
            if scalp:
                a.dark[i] = 1
            elif p[1] < open_:
                a.hidden[i] = True


def under_hat(hair, hat):
    """at the height of the hat there is no hair outside it: seen from the middle of the head, whatever crosses the hat goes"""
    c = hat.V.mean(0); lo, hi = hat.V[:, 1].min(), hat.V[:, 1].max()
    for i, p in enumerate(hair.V):
        if p[1] < lo or p[1] > hi + 1:
            continue
        at = np.array([c[0], min(p[1], hi - .25), c[2]]); d = p - at; r = np.linalg.norm(d)
        if r < 1e-6:
            continue
        d /= r; hit = hat.tree.ray_cast(at.tolist(), d.tolist(), 4.)
        if hit[0] is not None:
            hair.hidden[i] = True
            if r > hit[3] - .04:
                hair.V[i] = np.array(hit[0]) - d * .06


def bare_head(face, ctx, spec):
    """the game takes this one face for every weather: only skin which each of this person's hats hides may go, and only five centimetres
    above the rim, for people in cars look up at it; the rest lies deep enough under the hats not to come through their coarser copies"""
    gone = np.ones(len(face.V), bool)
    for look in ('wet', 'warm', 'snow'):
        under = np.zeros(len(face.V), bool)
        for hat in [Piece(LIB[n], ctx) for n in outfit(spec, look) if role(LIB[n]) == 'hat']:
            tree = t.tree(hat.V, hat.T)
            for i in np.nonzero(face.V[:, 1] > hat.V[:, 1].min())[0]:
                p, n = face.V[i].copy(), face.N[i]
                hits = [tree.ray_cast((p - n * .6 - (0, low, 0)).tolist(), n.tolist(), 1.4) for low in (0, .1, .2, .3, .4, .5)]
                if hits[0][0] is None or np.dot(hits[0][1], n) <= 0:
                    continue
                high = sum(h[0] is not None for h in hits[1:]) / 5
                face.V[i] = p - n * max(0., .65 + .11 * high - hits[0][3]); under[i] = high == 1
        gone &= under
    face.hidden |= gone


def assemble(ctx, spec, look):
    pieces = [Piece(LIB[n], ctx) for n in outfit(spec, look)]
    boots = [p for p in pieces if p.it.name.startswith('welly') or p.it.name == 'ankle']
    for p in pieces:
        p.tree = t.tree(p.V, p.T)
    for a in pieces:
        for b in pieces:
            if a.role == 'face' and b.role == 'hat':
                continue  # see bare_head
            if b.layer > a.layer and not (a.role in ('eye', 'teeth', 'mouth') and b.role != 'hat') and not (b.role == 'hair' and a.role != 'face') and b.role not in ('extra', 'gear', 'bag', 'hoodup') and a.role not in ('extra', 'gear', 'bag', 'hoodup'):
                tuck(a, b, .16 if b.role == 'hair' else .5 if b.role in ('top', 'hat') else .42, .8 if a.role == 'hair' and b.role == 'hat' else .26, b.role == 'hair', ctx.base.joint(ctx.v, 'neck')[1] - .75 if a.role == 'face' and b.role in ('top', 'under') else 1e9)
        if a.role == 'face':
            bare_head(a, ctx, spec)
        if a.role == 'hair':
            for b in pieces:
                if b.role == 'hat':
                    under_hat(a, b)
        if a.role == 'pants' and boots:
            top = boots[0].V[:, 1].max() - .55
            a.hidden |= a.V[:, 1] < top
        a.T, a.UV = a.T[~a.hidden[a.T].all(1)], a.UV[~a.hidden[a.T].all(1)]
    pieces = [p for p in pieces if len(p.T)]
    for p in pieces:
        used = np.unique(p.T); p.T = np.searchsorted(used, p.T); p.V, p.W, p.N, p.D, p.dark = p.V[used], p.W[used], p.N[used], p.D[used], p.dark[used]
        p.N = t.smooth_normals(p.V, p.T); p.tree = t.tree(p.V, p.T)
    if '--talk' in sys.argv:
        print({p.it.name: len(p.T) for p in pieces})
    return pieces


def two(W):
    """strongest two joints and the share of the second"""
    o = np.argsort(-W, 1)[:, :2]; a = np.take_along_axis(W, o, 1); s = a[:, 1] / np.maximum(a.sum(1), 1e-9)
    return o[:, 0], o[:, 1], s


def level(pieces, budget, trees, scale=1.):
    out = []
    for p in pieces:
        n = getattr(p.it, 'budget', {}).get('near' if budget is NEAR else 'mid', budget[p.role]) * scale
        if n < 4:
            continue
        imp = None
        if p.role == 'face':
            imp = np.where((p.V[:, 2] > p.V[:, 2].max() - 1.0) & (p.V[:, 1] > p.V[:, 1].min() + .8), .75, .12)
        if p.role == 'top':  # the hem stays a clean line
            imp = np.full(len(p.V), .08); rim = [q for q in t.boundary_loops(p.T) if len(q) > 12]
            for q in rim:
                imp[np.array(q)] = .7
        moves = p.D.any(); open_ = p.V + p.D; tree = t.tree(open_, p.T) if moves else p.tree  # a face is simplified with the mouth open, or the lips would grow together
        V, T, UV = t.decimate(open_, p.T, p.UV, int(n), imp)
        if len(T) == 0:
            continue
        if len(T) < len(p.T) and p.role not in ('gear', 'eye', 'teeth', 'mouth'):
            UV = t.exact_uv(V, T, UV, open_, p.T, p.UV, tree)
        D = dark = None
        if p.role in ('face', 'mouth'):
            D, dark = np.zeros_like(V), np.zeros(len(V))
            for i, q in enumerate(V):
                loc, _, f, _ = tree.find_nearest(q.tolist()); b = t.bary(np.array(loc), *open_[p.T[f]]); D[i] = b @ p.D[p.T[f]]; dark[i] = b @ p.dark[p.T[f]]
            V = V - D
        out.append(shade(p, V, T, UV, trees, D, dark))
    return out


def shade(p, V, T, UV, trees, D=None, dark=None):
    gn = t.smooth_normals(V, T); N = np.zeros_like(V); W = np.zeros((len(V), 12))
    if len(V) == len(p.V) and np.allclose(V, p.V, atol=1e-4):
        N, W = p.N, p.W
    else:
        for i, q in enumerate(V):
            loc, _, f, _ = p.tree.find_nearest(q.tolist()); b = t.bary(np.array(loc), *p.V[p.T[f]])
            m = b @ p.N[p.T[f]]; N[i] = m if m @ gn[i] > .3 else gn[i]; W[i] = b @ p.W[p.T[f]]
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    ao = t.occlusion(V, N, trees)
    if p.role in ('mouth', 'teeth', 'eye'):
        ao = np.maximum(ao, dict(mouth=.55, teeth=.80, eye=.72)[p.role])
    if dark is not None:
        ao = ao * (1 - .52 * dark)
    return dict(V=V, T=T, UV=UV, N=N, W=W, ao=ao, kind=p.it.kind, item=p.it, D=D)


def far(pieces, trees, count=420):
    """one skin round everything, painted in the mean colours of what lies below it"""
    big = [p for p in pieces if p.role not in ('eye', 'teeth', 'mouth', 'gear', 'hoodup')]
    at, V, T = 0, [], []
    for p in big:
        V.append(p.V); T.append(p.T + at); at += len(p.V)
    V, T = np.concatenate(V), np.concatenate(T)

    def wrap(voxel):
        def setup(o):
            s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .12; s.offset = -1
            r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel
            d = o.modifiers.new('sm', 'SMOOTH'); d.iterations = 3; d.factor = .4
        V2, T2, _ = t.modified(V, T, None, setup)
        parts = sorted(t.mesh_parts(T2.tolist()), key=len, reverse=True)
        T2 = T2[np.array(sum([q for q in parts if len(q) > 60], []))]; used = np.unique(T2); V2, T2 = V2[used], np.searchsorted(used, T2)
        V3, T3, _ = t.decimate(V2, T2, None, count, np.where(V2[:, 1] > REFNECK(pieces), .5, .1))
        return (V3, T3) if len(T3) <= count * 1.1 else t.decimate(V3, T3, None, count)[:2]  # too choosy: once more, treating everything alike
    for voxel in (.22, .28, .35, .42):  # thin layers can leave little tunnels that cannot be simplified; a coarser wrap closes them
        V3, T3 = wrap(voxel)
        if len(T3) <= count * 1.1:
            break
    N = t.smooth_normals(V3, T3); fc = V3[T3].mean(1); n = len(T3)
    who = np.zeros(n, int); W = np.zeros((len(V3), 12))
    for i, q in enumerate(fc):
        who[i] = int(np.argmin([(lambda h: h[3] if h[0] is not None else 99)(p.tree.find_nearest(q.tolist())) * (1 if p.role != 'arm' else .9) for p in big]))
    for i, q in enumerate(V3):
        d = [(lambda h: h if h[0] is not None else (None, None, 0, 99))(p.tree.find_nearest(q.tolist())) for p in big]; k = int(np.argmin([h[3] for h in d])); p = big[k]
        W[i] = t.bary(np.array(d[k][0]), *p.V[p.T[d[k][2]]]) @ p.W[p.T[d[k][2]]]
    ao = t.occlusion(V3, N, trees, start=.35)
    out = []
    for k in np.unique(who):
        T4 = T3[who == k]; used = np.unique(T4); T5 = np.searchsorted(used, T4); UV = np.zeros((len(T5), 3, 2)) + np.array(big[k].it.swatch)
        out.append(dict(V=V3[used], T=T5, UV=UV, N=N[used], W=W[used], ao=ao[used], kind=big[k].it.kind, item=big[k].it))
    return out


def REFNECK(pieces):
    f = [p for p in pieces if p.role == 'face'][0]
    return f.V[:, 1].min() + .8


def flatten(parts, ctx, scale, ground):
    """to the game's axes and one block of vertices"""
    P, N, U, C, I = [], [], [], [], []; at = 0
    for q in parts:
        corner = np.repeat(np.arange(len(q['T'])), 3); vi = q['T'].reshape(-1); uv = np.round(q['UV'].reshape(-1, 2) * 65535).clip(0, 65535).astype(np.int64)
        key, first, inv = np.unique(np.column_stack([vi, uv]), axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
        v = key[:, 0]; j1, j2, s = two(q['W'][v]); s = np.round(255 * s)
        if q.get('D') is not None:  # head with head: how far this point goes down (1..127) or up (129..255) when the mouth opens
            y = q['D'][v][:, 1] * scale; m = (np.abs(y) > .0004) & (j1 == 1)
            j2[m] = 1; s[m] = np.where(y[m] < 0, np.clip(-y[m] / .036, 0, 1) * 127, 128 + np.clip(y[m] / .012, 0, 1) * 127)
        p = (q['V'][v] - (0, ground, 0)) * scale; n = q['N'][v]
        P.append(p * (-1, 1, -1)); N.append(n * (-1, 1, -1)); U.append(key[:, 1:])
        ao = np.clip(.10 + .98 * q['ao'][v], 0, 1) * getattr(q['item'], 'tone', 1.)
        C.append(np.column_stack([np.round(255 * ao), j1 * 16 + j2, np.round(s), np.full(len(v), q['kind'])]).astype(np.uint8))
        I.append(inv.reshape(-1, 3) + at); at += len(v)
    return np.concatenate(P), np.concatenate(N), np.concatenate(U), np.concatenate(C), np.concatenate(I)


def save_glb(path, models):
    data = bytearray(); doc = dict(asset=dict(version='2.0', generator='Flat Over Crest / people'), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], materials=[dict(name='person')], buffers=[], bufferViews=[], accessors=[],
                                   extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'])

    def add(a, comp, kind, target, stride=0, **o):
        data.extend(bytes(-len(data) % 4)); raw = a.tobytes(); doc['bufferViews'].append(dict(buffer=0, byteOffset=len(data), byteLength=len(raw), target=target, **({'byteStride': stride} if stride else {}))); data.extend(raw)
        doc['accessors'].append(dict(bufferView=len(doc['bufferViews']) - 1, componentType=comp, count=len(a) if kind != 'SCALAR' else a.size, type=kind, **o)); return len(doc['accessors']) - 1
    for name, (P, N, U, C, I) in models.items():
        P = P.astype('<f4'); n4 = np.zeros((len(N), 4), np.int8); n4[:, :3] = np.round(N * 127).clip(-127, 127)
        attr = dict(POSITION=add(P, 5126, 'VEC3', 34962, min=P.min(0).tolist(), max=P.max(0).tolist()), NORMAL=add(n4, 5120, 'VEC3', 34962, 4, normalized=True),
                    TEXCOORD_0=add(U.astype('<u2'), 5123, 'VEC2', 34962, normalized=True), COLOR_0=add(C, 5121, 'VEC4', 34962, normalized=True))
        doc['scenes'][0]['nodes'].append(len(doc['nodes'])); doc['nodes'].append(dict(name=name, mesh=len(doc['meshes'])))
        doc['meshes'].append(dict(primitives=[dict(attributes=attr, indices=add(I.astype('<u2').reshape(-1), 5123, 'SCALAR', 34963), material=0)]))
    data.extend(bytes(-len(data) % 4)); doc['buffers'].append(dict(byteLength=len(data))); j = json.dumps(doc, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    with open(path + '.pending', 'wb') as f:
        f.write(struct.pack('<IIIII', 0x46546c67, 2, 28 + len(j) + len(data), len(j), 0x4e4f534a) + j + struct.pack('<II', len(data), 0x004e4942) + data)
    os.replace(path + '.pending', path)


def joints(ctx, scale, ground):
    J = lambda n: (ctx.base.joint(ctx.v, n) - (0, ground, 0)) * scale * (-1, 1, -1)
    pel = (J('l-upper-leg') + J('r-upper-leg')) / 2; pel[1] += .03
    return [pel, J('neck') * .6 + J('head') * .4, J('l-shoulder'), J('l-elbow'), J('r-shoulder'), J('r-elbow'), J('l-upper-leg'), J('l-knee'), J('l-ankle'), J('r-upper-leg'), J('r-knee'), J('r-ankle'), J('l-hand'), J('r-hand')]


def hands():
    """One right hand for everybody (hand.json, thinned by thin.ts), in each skin and glove somebody wears. The game bends its fingers, mirrors it
    and gives it to all of them (src/gfx/props/handmesh.ts). Colour: share of the forearm, the two joints of the hand, share of the second one, material"""
    h = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'hand.json'))); c = np.array(h['corners']); out = {}
    for name, it in (('m1', LIB['arm:m1']), ('m5', LIB['arm:m5']), ('dark', LIB['glove:dark']), ('wool', LIB['glove:wool'])):
        uv, best = np.zeros((len(c), 2)), np.full(len(c), 9.)
        for ids in t.uv_islands(it.uvid):  # every corner goes where the island nearest to it went
            a, b = it.uv[ids].reshape(-1, 2), it.atlas[ids].reshape(-1, 2); way = np.linalg.lstsq(np.column_stack([a, np.ones(len(a))]), b, rcond=None)[0]
            d = np.sqrt(((c[:, None, 10:] - a) ** 2).sum(2)).min(1); to = (np.column_stack([c[:, 10:], np.ones(len(c))]) @ way).clip(b.min(0), b.max(0)); near = d < best; uv[near], best[near] = to[near], d[near]
        for lod, faces in enumerate((h['near'], h['middle'])):
            used, index = np.unique(faces, return_inverse=True); q = c[used]
            out[f'hand.{name}/{lod}'] = (q[:, :3], q[:, 3:6], np.round(uv[used] * 65535).astype(np.int64), np.column_stack([q[:, 9], q[:, 6] * 16 + q[:, 7], q[:, 8], np.full(len(q), it.kind)]).astype(np.uint8), index.reshape(-1, 3))
    return out


def person(k, look):
    spec = CAST[k]; ctx = Ctx(base, spec); pieces = assemble(ctx, spec, look); trees = [p.tree for p in pieces if p.role not in ('mouth', 'gear', 'hoodup')]
    scale, ground = ctx.scale, ctx.ground
    res = {}
    counts = []; close = [p for p in pieces if p.role not in ('arm', 'glove')]  # near by they have the hands that can hold something
    for lod, parts in ((0, level(close, NEAR, trees)), (1, level(close, MID, trees)), (2, far(pieces, trees, 370))):
        m = flatten(parts, ctx, scale, ground); res[f'person{k}/{lod}'] = m; counts.append(len(m[4]))
    print('person', k, look, 'triangles', counts, 'vertices', [len(res[f'person{k}/{l}'][0]) for l in range(3)], flush=True)
    return res, [np.round(q, 4).tolist() for q in joints(ctx, scale, ground)]


def main():
    args = sys.argv[sys.argv.index('--') + 1:]; out = args[0]; os.makedirs(out, exist_ok=True)
    opt = lambda n, d: args[args.index('--' + n) + 1] if '--' + n in args else d
    if '--joints' in args:
        rows = {}
        for k in CAST:
            c = Ctx(base, CAST[k]); rows[k] = [round(float(x), 4) for q in joints(c, *measure(c, CAST[k])) for x in q]
        json.dump(rows, open(os.path.join(out, 'joints.json'), 'w')); return
    looks = opt('look', 'wet,warm,snow').split(','); only = [int(x) for x in opt('only', ','.join(map(str, range(20)))).split(',')]
    t0 = time.time(); build_library(); print('library', len(LIB), round(time.time() - t0, 1), flush=True)
    plan = os.path.join(out, 'atlas.pickle')
    if '--atlas' in args:
        names = sorted({n for look in ('wet', 'warm', 'snow') for s in CAST.values() for n in outfit(s, look)})
        img = pack_atlas(names); paint_all(img); t.write_image(os.path.join(out, 'people.png'), img)
        pickle.dump({n: (LIB[n].atlas, LIB[n].swatch) for n in names}, open(plan, 'wb')); print('atlas', round(time.time() - t0, 1), flush=True)
    for n, (a, s) in pickle.load(open(plan, 'rb')).items():
        if n in LIB:
            LIB[n].atlas, LIB[n].swatch = a, s
    for look in looks:
        if not look:
            continue
        models, J = {}, {}
        for k in only:
            m, j = person(k, look); models.update(m); J[k] = j
        if look == 'wet':
            models.update(hands())
        save_glb(os.path.join(out, f'crowd-{look}.glb'), models); json.dump(J, open(os.path.join(out, f'joints-{look}.json'), 'w'))
        print(look, 'done', round(time.time() - t0, 1), os.path.getsize(os.path.join(out, f'crowd-{look}.glb')), flush=True)


main()
