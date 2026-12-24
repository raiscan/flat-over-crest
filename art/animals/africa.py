"""Terra Rossa: giraffe, elephant, zebra."""
from common import *


class Giraffe(Beast):
    name, h, tris, quality, nq = 'giraffe', .017, (5200, 1500, 340), 82, 80

    def __init__(self):
        super().__init__()
        self.torso([(-.99, 2.36, 2.10, .07), (-.90, 2.50, 1.86, .22), (-.66, 2.60, 1.74, .31), (-.34, 2.64, 1.76, .335), (.02, 2.75, 1.72, .355), (.36, 2.92, 1.66, .345), (.62, 3.03, 1.70, .29), (.84, 2.96, 1.84, .22), (.99, 2.74, 2.08, .13)], .06)
        self.limb('neck', [(0, 2.42, .66, .40, .21), (0, 2.86, .94, .315, .165), (0, 3.38, 1.20, .225, .128), (0, 3.92, 1.42, .178, .106), (0, 4.36, 1.58, .150, .092), (0, 4.60, 1.66, .125, .086)], .16)
        self.limb('head', [(0, 4.67, 1.61, .10, .085), (0, 4.62, 1.74, .135, .112), (0, 4.53, 1.88, .122, .095), (0, 4.42, 2.02, .088, .066), (0, 4.32, 2.14, .074, .066), (0, 4.25, 2.215, .052, .055)], .05)
        self.lump('head', (.075, 4.64, 1.80), (.040, .040, .060), .5, .03)
        self.limb('front', [(.17, 2.46, .74, .21, .10), (.205, 2.20, .69, .20, .115), (.20, 1.94, .60, .140, .098), (.185, 1.60, .60, .098, .078), (.170, 1.22, .605, .070, .060), (.165, 1.08, .62, .078, .068), (.162, .96, .60, .062, .056), (.160, .62, .60, .047, .043), (.160, .33, .60, .056, .050), (.160, .20, .635, .050, .047), (.160, .10, .665, .072, .066), (.160, -.02, .675, .096, .082)], .16)
        self.limb('hind', [(.16, 2.34, -.66, .27, .12), (.20, 2.05, -.58, .25, .13), (.205, 1.76, -.50, .175, .105), (.185, 1.45, -.60, .112, .078), (.165, 1.14, -.735, .078, .058), (.160, .98, -.785, .084, .058), (.158, .84, -.765, .060, .050), (.158, .56, -.735, .050, .044), (.158, .32, -.715, .058, .050), (.158, .19, -.685, .050, .047), (.158, .10, -.655, .072, .066), (.158, -.02, -.645, .094, .080)], .15)
        self.lump('torso', (.13, 2.74, .62), (.10, .30, .15), -.35, .10); self.lump('torso', (.17, 2.46, -.60), (.10, .14, .13), 0, .10)
        self.chains['neck'] = [(1, (0, 2.62, .74), 0), (2, (0, 3.62, 1.30), .42), (3, (0, 4.55, 1.64), .11), (None, (0, 4.25, 2.215), 0)]; self.soft['neck'] = .20
        self.legs(([(.17, 2.42, .72), (.20, 1.92, .60), (.165, 1.08, .61), (.16, 0, .64)], (.13, .07)), ([(.16, 2.30, -.62), (.205, 1.72, -.47), (.16, .98, -.78), (.158, 0, -.66)], (.14, .07)), .13)
        self.chains['tail'] = [(7, (0, 2.42, -.96), 0), (8, (0, 1.90, -1.05), .16), (None, (0, 1.10, -1.07), 0)]; self.soft['tail'] = .02
        self.bones = {5: (-.085, 4.70, 1.60), 6: (.085, 4.70, 1.60)}
        self.info = dict(middle=(0, 2.25, 0), height=4.9, legs=[2.3, 2.2], eye=[.1, 4.62, -1.8], base=[.64, -.66, .16])
        self.stuff = {HORN: ((.10, .05, .022), .8, .002), TUFT: ((.012, .010, .009), .75, .006), MANE: ((.17, .062, .022), .8, .006)}

    def fine(self, V): return np.clip(step(4.1, 4.5, V[:, 1]) * .9 + .25 * step(1.4, 1.0, V[:, 1]), 0, 1)
    factor = (1.2, .8, .5)

    def extras(self, lod):
        s = (8, 5, 4)[lod]; X = self.eyes(4.625, 1.79, .030, lod)
        for q in (-1, 1):
            X.append((*tube([(q * .048, 4.70, 1.665, .036), (q * .060, 4.80, 1.640, .027), (q * .068, 4.89, 1.615, .024), (q * .071, 4.93, 1.607, .031), (q * .072, 4.965, 1.60, .022)][:: (1, 2, 4)[lod]], s), HORN, 3))
            X.append((*leaf_ear((q * .080, 4.70, 1.60), (q * .265, 4.775, 1.50), .056, (q * .25, -.1, 1), .045, *((7, 7), (5, 3), (3, 3))[lod]), EAR, 6 if q > 0 else 5))
        n = [r for r in self.prims if r.part == 'neck'][0].raw; ax = np.stack([n[:, 1], n[:, 2]], 1); d = np.gradient(ax, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True)
        line = [(y + dd[1] * a * .97, f - dd[0] * a * .97, hh) for (y, f), dd, a, hh in zip(ax, d, n[:, 3], (.015, .055, .075, .08, .075, .05))]
        X.append(self.crest(line, lod, .024))
        X.append((*tube([(0, 2.45, -.93, .045), (0, 2.28, -1.00, .036), (0, 2.02, -1.045, .026), (0, 1.72, -1.06, .019)], (6, 4, 3)[lod]), SKIN, 'tail'))
        X.append((*tube([(0, 1.76, -1.06, .018), (.01, 1.58, -1.065, .042), (0, 1.38, -1.075, .046), (-.01, 1.18, -1.07, .028), (0, 1.06, -1.065, .008)], (7, 4, 3)[lod]), TUFT, 'tail'))
        return X

    def seeds(self):
        if hasattr(self, '_seeds'): return self._seeds
        V, _ = self.vol.mesh(); V = V[np.random.default_rng(4).permutation(len(V))][:60000]; y, f = V[:, 1], V[:, 2]; neck = step(2.9, 3.4, y)
        r = np.where(f < .7, .062 + .150 * step(.75, 2.0, y), .20); r = r * (1 - neck) + neck * (.185 - .100 * step(3.5, 4.6, y)); r = np.where(y > 4.45, .058, r)
        keep, kr = np.zeros((0, 3)), np.zeros(0); K, R = [], []
        KA = np.zeros((2500, 3)); RA = np.zeros(2500); c = 0
        for v, q in zip(V, r):
            if c and (np.linalg.norm(KA[:c] - v, axis=1) < (RA[:c] + q) * .5).any(): continue
            KA[c], RA[c] = v, q; c += 1
        self._seeds = KA[:c], RA[:c]; print('patches', c); return self._seeds

    def hide(self, P, n):
        S, R = self.seeds(); wob = np.stack([noise(P * 9, 31 + i) for i in range(3)], 1) - .5; Q = P + wob * .05 + (np.stack([noise(P * 30, 41 + i) for i in range(3)], 1) - .5) * .014; y, f = P[:, 1], P[:, 2]
        near, who = np.zeros(len(P)), np.zeros(len(P), int); core = np.zeros(len(P))
        for i in range(0, len(P), 15000):
            q = Q[i:i + 15000]; d = ((q[:, None] - S[None]) ** 2).sum(2); o = np.argpartition(d, 1, axis=1)[:, :2]; a = np.arange(len(q)); d0, d1 = d[a, o[:, 0]], d[a, o[:, 1]]; sw = d1 < d0; i0, i1 = np.where(sw, o[:, 1], o[:, 0]), np.where(sw, o[:, 0], o[:, 1]); lo, hi = np.minimum(d0, d1), np.maximum(d0, d1)
            near[i:i + 15000] = (hi - lo) / (2 * np.linalg.norm(S[i1] - S[i0], axis=1) + 1e-6); who[i:i + 15000] = i0; core[i:i + 15000] = np.sqrt(lo) / R[i0]
        size = R[who]; line = .10 * size + .004; patch = step(line * .75, line * 1.25, near); tone = np.random.default_rng(8).uniform(.72, 1.25, len(S))[who]
        along = self.flow(P); fur = self.fur(P, along); big = fbm(P * 3.1, 61)
        brown = mixc(lin('80502f'), lin('5a311b'), np.clip(1.15 - core * 1.5 + (big - .5) * .6, 0, 1)) * tone[:, None]
        cream = lin('cdba97') * (.84 + .26 * big)[:, None]
        shin = step(1.05, .70, y); face = step(4.50, 4.62, y + (f - 1.7) * .55) * (f > 1.55); belly = step(-.55, -.93, n[:, 1]) * (y < 2.0) * step(1.5, 1.65, y)
        patch = patch * (1 - .93 * shin) * (1 - .55 * belly)
        c = mixc(cream, brown, patch); cheek = lin('b58a5c') * (.8 + .4 * big)[:, None]; c = mixc(c, mixc(cheek, brown, patch * .35), face * .85)
        muz = step(2.02, 2.16, f) * (y > 4); c = mixc(c, lin('8d7660'), muz * .9); mouth = np.exp(-((y - (4.215 + (2.215 - f) * .50)) / .008) ** 2) * (f > 2.03) * (y > 4); nose = np.exp(-(((np.abs(P[:, 0]) - .034) / .012) ** 2 + ((y - 4.325) / .016) ** 2 + ((f - 2.195) / .035) ** 2)); c *= (1 - .7 * np.clip(mouth + nose, 0, 1))[:, None]
        ring = np.exp(-(((f - 1.79) / .055) ** 2 + ((y - 4.625) / .042) ** 2)) * (np.abs(P[:, 0]) > .05); c *= (1 - .6 * ring)[:, None]
        hoof = step(.125, .105, y); c = mixc(c, lin('4a3b2e'), hoof); knee = np.exp(-((y - 1.08) / .09) ** 2) * (f > 0) * step(0, .5, n[:, 2]); c *= (1 - .25 * knee)[:, None]
        dust = step(1.3, .1, y) * .22 * big; c = mixc(c, lin('a8714c'), dust); c *= (.86 + .28 * fur)[:, None]
        return c, fur * .0022 * (1 - hoof) - .0015 * patch * 0, .72 - .12 * fur + 0 * y

    def ear_coat(self, q, P, n, c, h, r):
        inner = step(.1, .5, n[q, 2]); c[q] = mixc(lin('a87b4c'), lin('e2cfb0'), inner) * (.75 + .5 * noise(P[q] * 60, 3))[:, None]; h[q] = 0; r[q] = .8


class Elephant(Beast):
    """an old cow; the calf below is the same animal in other proportions"""
    name, h, tris, quality, nq = 'elephant', .026, (5400, 1700, 380), 82, 74
    calf = False

    def __init__(self):
        super().__init__()
        self.torso([(-1.40, 2.10, 1.72, .12), (-1.33, 2.34, 1.45, .33), (-1.12, 2.60, 1.24, .52), (-.80, 2.74, 1.13, .62), (-.36, 2.66, 1.07, .68), (.10, 2.60, 1.07, .68), (.52, 2.70, 1.13, .62), (.84, 2.74, 1.26, .52), (1.12, 2.54, 1.46, .36)], .10, .10)
        self.limb('neck', [(0, 2.05, .75, .60, .46), (0, 2.14, 1.12, .52, .37), (0, 2.22, 1.42, .44, .33)], .22)
        self.limb('head', [(0, 2.62, 1.38, .16, .24), (0, 2.50, 1.52, .27, .31), (0, 2.28, 1.63, .33, .325), (0, 2.06, 1.70, .28, .285), (0, 1.86, 1.76, .23, .225)], .12, egg=0)
        self.lump('head', (.24, 2.13, 1.62), (.10, .20, .14), .2, .10); self.lump('head', (0, 1.68, 1.50), (.13, .16, .20), -.5, .10); self.lump('head', (.12, 2.68, 1.42), (.15, .13, .20), 0, .10); self.lump('head', (.165, 1.86, 1.80), (.085, .17, .10), .35, .07)
        self.limb('trunk', [(0, 2.12, 1.80, .24, .20), (0, 1.88, 1.92, .205, .182), (0, 1.60, 1.99, .170, .155), (0, 1.28, 2.01, .137, .130), (0, .96, 2.00, .110, .106), (0, .66, 1.98, .088, .086), (0, .40, 1.975, .072, .071), (0, .22, 2.01, .062, .062), (0, .12, 2.09, .056, .056), (0, .10, 2.15, .046, .050)], .12)
        self.limb('front', [(.33, 2.10, .80, .36, .20), (.39, 1.72, .74, .335, .225), (.415, 1.38, .66, .255, .205), (.41, 1.05, .70, .205, .182), (.40, .72, .735, .188, .178), (.395, .40, .72, .166, .162), (.395, .16, .735, .186, .178), (.395, .05, .755, .212, .200), (.395, -.06, .755, .212, .200)], .26)
        self.limb('hind', [(.29, 2.16, -1.00, .33, .20), (.36, 1.80, -1.00, .335, .23), (.40, 1.42, -.92, .275, .205), (.395, 1.04, -.96, .212, .176), (.385, .66, -1.07, .174, .156), (.38, .36, -1.06, .156, .150), (.38, .16, -1.04, .174, .166), (.38, .05, -1.025, .196, .184), (.38, -.06, -1.025, .196, .184)], .26)
        self.chains['neck'] = [(1, (0, 2.10, .95), 0), (2, (0, 2.16, 1.18), .16), (3, (0, 2.20, 1.40), .16), (4, (0, 1.98, 1.84), .17), (21, (0, 1.48, 2.00), .15), (22, (0, .98, 2.00), .13), (23, (0, .52, 1.975), .10), (None, (0, .10, 2.12), 0)]; self.soft['neck'] = .22
        self.legs(([(.36, 2.00, .78), (.41, 1.40, .66), (.40, .72, .735), (.395, 0, .74)], (.20, .14)), ([(.33, 2.06, -1.0), (.40, 1.36, -.90), (.385, .64, -1.07), (.38, 0, -1.03)], (.22, .13)), .20)
        self.chains['tail'] = [(7, (0, 2.20, -1.36), 0), (8, (0, 1.66, -1.49), .14), (None, (0, .88, -1.52), 0)]; self.soft['tail'] = .03
        self.bones = {5: (-.33, 2.28, 1.36), 6: (.33, 2.28, 1.36)}
        self.info = dict(middle=(0, 1.80, 0), height=2.8, legs=[2.0, 2.0], eye=[.3, 2.2, -1.72], base=[.74, -1.03, .39])
        self.stuff = {TUSK: ((.62, .54, .40), .38, 0, .06), TUFT: ((.025, .02, .017), .8, .006)}

    def fine(self, V): return .75 * step(1.45, 1.7, V[:, 2])
    factor = (1., .7, .4)

    def extras(self, lod):
        X = self.eyes(2.20, 1.745, .030, lod, .25)
        # the ear seen from its side: rows from the hinge outwards (v: height along the hinge, u: how far back), Africa's outline
        rim = [(-.05, .56), (.20, .70), (.50, .72), (.80, .60), (.99, .34), (1.03, .02), (.93, -.30), (.73, -.60), (.50, -.86), (.27, -.82), (.08, -.46)]; rows, cols = ((7, 16), (4, 9), (2, 6))[lod]
        t = np.linspace(0, 1, cols); a = np.array(rim); at = np.linspace(0, 1, len(a)); out = np.stack([np.interp(t, at, a[:, i]) for i in (0, 1)], 1); hinge = np.stack([t * 0, .42 - .80 * t], 1)
        for q in (-1, 1):
            fr, bk = np.zeros((rows, cols, 3)), np.zeros((rows, cols, 3))
            for i in range(rows):
                s = i / (rows - 1)
                for j in range(cols):
                    u, v = hinge[j] * (1 - s) + out[j] * s; bend = .52 + .34 * s - .38 * s * s; wave = .030 * s * np.sin(v * 9 + 1.3) + .06 * s * s * np.sin(t[j] * 3.1 + .4)
                    p = np.array([.325 + max(u, -.05) * bend + wave + .04 * np.sin(np.pi * s), 2.30 + v - .05 * s, 1.38 - u * .84]); th = .020 * (1 - s) + .012 * (0 if s == 1 or j in (0, cols - 1) else 1)
                    fr[i, j] = p + [th, 0, th * .4]; bk[i, j] = p - [th, 0, th * .4]
            fr[..., 0] *= q; bk[..., 0] *= q; from sculpt import sheet
            X.append((*sheet(fr, bk), EAR, 6 if q > 0 else 5))
            if not self.calf: X.append((*tube([(q * .165, 1.92, 1.80, .062), (q * .185, 1.66, 1.92, .058), (q * .205, 1.47, 2.08, .050), (q * .212, 1.36, 2.27, .040), (q * .195, 1.34, 2.44, .026), (q * .175, 1.38, 2.56, .006)][:: (1, 1, 2)[lod]], (9, 6, 4)[lod]), TUSK, 3))
        X.append((*tube([(0, 2.32, -1.28, .10), (0, 2.08, -1.42, .066), (0, 1.70, -1.49, .042), (0, 1.32, -1.51, .029)], (7, 5, 3)[lod]), SKIN, 'tail'))
        X.append((*tube([(0, 1.36, -1.51, .024), (0, 1.18, -1.52, .046), (0, 1.00, -1.52, .036), (0, .86, -1.52, .008)], (6, 4, 3)[lod]), TUFT, 'tail'))
        return X

    def wrinkle(self, P):
        """folds: a net of cracks at three sizes, drawn out across the trunk and the joints"""
        y, f = P[:, 1], P[:, 2]; trunk = step(1.78, 1.92, f + (2.1 - y) * .25) * step(2.15, 1.85, y); s = np.stack([1 - .55 * trunk, 1 + 1.2 * trunk, 1 - .3 * trunk], 1); W = P + (np.stack([noise(P * 6, 71 + i) for i in range(3)], 1) - .5) * .10
        out = 0; cr = 0
        for k, (size, deep) in enumerate(((.15, .0055), (.062, .0060), (.026, .0036))):
            a, b = cells(W * s / size, 80 + k); e = 1 - step(0, .22 if k else .13, b - a); out = out - deep * e; cr = cr + e * (.13, .30, .28)[k]
        sag = np.sin((y * 1.0 + .22 * np.sin(f * 2.3) + (fbm(P * 2.2, 88) - .5) * .55) * 46) * .5 + .5; folds = step(.62, .95, sag) * step(.52, .72, fbm(P * [2, 1.2, 1.6], 90)); ring = step(.45, .95, np.sin(y * 62 + 2.6 * noise(P * 5, 95)) * .5 + .5) * trunk
        return out - .012 * folds - .008 * ring, np.clip(cr + .30 * folds + .35 * ring, 0, 1)

    base, dusty = lin('544d46'), lin('835a3d')

    def hide(self, P, n):
        w, cr = self.wrinkle(P); y, f = P[:, 1], P[:, 2]; big, mid = fbm(P * 1.7, 101), fbm(P * 7, 105); c = self.base * (.80 + .40 * big)[:, None] * (.88 + .24 * mid)[:, None]
        dust = np.clip(.20 + .65 * step(.2, .95, n[:, 1]) + .45 * step(.8, .05, y) + (big - .5) * 1.2, 0, 1) * .46; c = mixc(c, self.dusty * (.8 + .4 * mid)[:, None], dust)
        damp = step(.55, .75, fbm(P * [1.1, .7, 1.1], 109)) * step(1.6, .9, y); c *= (1 - .22 * damp)[:, None]; c *= (1 - .46 * cr)[:, None]
        nail = (y < .13) * (y > .015) * (f - np.where(f > 0, .755, -1.025) > .075); a = np.arctan2(np.abs(P[:, 0]) - .39, f - np.where(f > 0, .755, -1.025)); nail = nail * step(.35, .55, np.cos(a * 5) * .5 + .5) * step(.13, .11, y); c = mixc(c, lin('94826c'), nail * .75)
        eye = np.exp(-(((f - 1.745) / .07) ** 2 + ((y - 2.20) / .05) ** 2)) * (np.abs(P[:, 0]) > .15); c *= (1 - .5 * eye)[:, None]; return c, w * (1 - nail), .86 - .10 * cr - .25 * nail

    def ear_coat(self, q, P, n, c, h, r):
        p = P[q]; vein = 1 - step(0, .10, np.abs(fbm(p * [2, 5, 3.2], 120) - .5)); w, cr = self.wrinkle(p); big = fbm(p * 2.2, 121); c[q] = mixc(self.base, self.dusty, .10 + .26 * big) * (.98 + .2 * big - .10 * vein - .25 * cr)[:, None]; h[q] = w * .5 + vein * .004; r[q] = .85


class Calf(Elephant):
    """a baby: 1.1 m at the shoulder, big head, no tusks, soft hair"""
    name, calf, tris, h, quality, tex, nq = 'calf', True, (3600, 1100, 300), .012, 80, 512, 82

    def __init__(self):
        super().__init__(); s = .435
        def put(p):
            p = np.asarray(p, float).copy(); return p
        for p in self.prims:
            if hasattr(p, 'raw'):
                n = p.raw.copy()
                if p.part in ('neck', 'head', 'trunk'):
                    o = np.array([0, 2.12, 1.05]); n[:, :3] = (n[:, :3] - o) * 1.16 + o; n[:, 3:] *= 1.16
                    if p.part == 'trunk': low = np.minimum(0, n[:, 1] - 1.9); n[:, 1] -= low * .26 
                if p.part == 'torso': n[:, 2] *= .92; n[:, 4] *= .92; n[:, 3] *= .97
                if p.part in ('front', 'hind'): n[:, 2] *= .92; n[:, 3:] *= .98
                p.raw = n
            else:
                if p.part == 'head': o = np.array([0, 2.12, 1.05]); p.c = (p.c - o) * 1.16 + o; p.r = p.r * 1.16
        def move(q, part):
            q = np.array(q, float); o = np.array([0, 2.12, 1.05])
            if part in ('neck', 'ear'):
                q = (q - o) * 1.16 + o
                if part == 'neck' and q[1] < 1.9: q[1] -= (q[1] - 1.9) * .26
            else: q[2] *= .92
            return q
        self.s, self.move = s, move
        for p in self.prims:
            if hasattr(p, 'raw'): p.__init__(p.part, p.raw * s, p.k * s, 3, p.egg)
            else: p.c, p.r, p.k = p.c * s, p.r * s, p.k * s
        self.chains = {k: [(b, tuple(move(j, k) * s), r * s * (1.1 if k == 'neck' else 1)) for b, j, r in C] for k, C in self.chains.items()}; self.soft = {k: v * s for k, v in self.soft.items()}
        self.bones = {b: tuple(move(j, 'ear') * s) for b, j in self.bones.items()}
        self.info = dict(middle=(0, 1.80 * s, 0), height=2.8 * s, legs=[2 * s, 2 * s], eye=[.3 * s, 2.2 * s, -1.85 * s], base=[.68 * s, -.89 * s, .39 * s])
        self.stuff = {TUFT: ((.03, .02, .015), .8, .004)}
    def fine(self, V): return .6 * step(1.35 * self.s, 1.6 * self.s, V[:, 2])

    def extras(self, lod):
        big = self.vol; s = self.s
        class Fake:  # the grown animal's small parts, measured on its own skin
            pass
        at = self.move((0, 2.20, 1.745), 'ear') * s; X = self.eyes(at[1], at[2], .019, lod, .25); self.vol = big; side = self.side; self.side = lambda *a: .3; more = Elephant.extras(self, lod)[2:]; self.side = side
        for V, T, m, b in more:
            o = np.array([0, 2.12, 1.05]); V = ((V - o) * 1.16 + o) * s if m == EAR else V * [1, 1, .92] * s; X.append((V, T, m, b))
        return X

    def hide(self, P, n):
        c, w, r = Elephant.hide(self, P / self.s, n); hair = self.fur(P, np.tile([0, -.5, -.86], (len(P), 1)), 7, 330, 60); return c * (.82 + .30 * hair)[:, None], w * self.s * .8, r

    def ear_coat(self, q, P, n, c, h, r): Elephant.ear_coat(self, q, P / self.s, n, c, h, r); h[q] *= self.s


class Zebra(Beast):
    name, h, tris, quality, nq = 'zebra', .0095, (4800, 1400, 320), 80, 80

    def __init__(self):
        super().__init__()
        self.torso([(-.775, 1.17, 1.02, .05), (-.72, 1.26, .90, .175), (-.54, 1.335, .755, .262), (-.27, 1.300, .670, .287), (.03, 1.255, .610, .300), (.30, 1.290, .610, .275), (.50, 1.325, .680, .215), (.66, 1.24, .79, .150), (.74, 1.12, .90, .08)], .04)
        self.limb('neck', [(0, 1.03, .44, .285, .135), (0, 1.17, .63, .240, .108), (0, 1.36, .81, .180, .084), (0, 1.54, .95, .142, .072), (0, 1.64, 1.02, .115, .066)], .11)
        self.limb('head', [(0, 1.695, .985, .078, .066), (0, 1.662, 1.065, .115, .082), (0, 1.580, 1.165, .110, .075), (0, 1.470, 1.265, .080, .056), (0, 1.380, 1.340, .063, .049), (0, 1.312, 1.392, .057, .050), (0, 1.272, 1.418, .040, .040)], .035)
        self.lump('head', (.052, 1.665, 1.140), (.028, .022, .042), .8, .025); self.lump('head', (.046, 1.545, 1.095), (.034, .070, .062), .7, .03)
        self.limb('front', [(.115, 1.10, .53, .165, .070), (.135, .93, .52, .150, .080), (.140, .77, .43, .105, .068), (.125, .60, .435, .068, .050), (.115, .485, .445, .047, .041), (.112, .435, .452, .052, .044), (.110, .375, .445, .038, .034), (.108, .25, .445, .031, .027), (.108, .145, .447, .040, .034), (.108, .085, .470, .034, .031), (.108, .050, .490, .045, .042), (.108, -.02, .505, .062, .054)], .085)
        self.limb('hind', [(.105, 1.12, -.52, .195, .085), (.140, .95, -.46, .190, .095), (.150, .77, -.375, .128, .080), (.130, .62, -.47, .080, .055), (.115, .51, -.585, .056, .040), (.112, .465, -.610, .060, .040), (.110, .40, -.592, .042, .034), (.108, .26, -.565, .034, .029), (.108, .150, -.553, .042, .035), (.108, .085, -.525, .034, .031), (.108, .050, -.505, .044, .041), (.108, -.02, -.492, .060, .052)], .085)
        self.chains['neck'] = [(1, (0, 1.12, .52), 0), (2, (0, 1.37, .80), .15), (3, (0, 1.64, 1.02), .06), (None, (0, 1.272, 1.418), 0)]; self.soft['neck'] = .11
        self.legs(([(.12, 1.06, .53), (.14, .77, .42), (.112, .435, .452), (.108, 0, .48)], (.08, .045)), ([(.11, 1.08, -.50), (.15, .74, -.36), (.112, .465, -.608), (.108, 0, -.51)], (.09, .045)), .08)
        self.chains['tail'] = [(7, (0, 1.20, -.75), 0), (8, (0, .95, -.83), .09), (None, (0, .46, -.83), 0)]; self.soft['tail'] = .015
        self.bones = {5: (-.050, 1.76, 1.005), 6: (.050, 1.76, 1.005)}
        self.info = dict(middle=(0, .98, 0), height=1.75, legs=[1.06, 1.08], eye=[.08, 1.64, -1.17], base=[.48, -.51, .108])
        self.stuff = {TUFT: ((.022, .018, .016), .7, .004)}
    def fine(self, V): return np.clip(.85 * step(.98, 1.1, V[:, 2]) + .35 * step(.5, .4, V[:, 1]), 0, 1)
    factor = (1.3, .9, .5)

    def extras(self, lod):
        X = self.eyes(1.645, 1.142, .020, lod)
        for q in (-1, 1): X.append((*leaf_ear((q * .046, 1.745, 1.010), (q * .085, 1.915, .985), .036, (q * .45, 0, 1), .03, *((7, 7), (5, 3), (3, 3))[lod]), EAR, 6 if q > 0 else 5))
        X.append(self.crest([(1.775, 1.075, .035), (1.785, .985, .085), (1.695, .865, .105), (1.555, .745, .11), (1.425, .620, .095), (1.330, .480, .04)], lod, .017, rough=.10))
        X.append((*tube([(0, 1.23, -.70, .042), (0, 1.13, -.795, .028), (0, .95, -.832, .020), (0, .80, -.835, .017)], (6, 4, 3)[lod]), SKIN, 'tail'))
        X.append((*tube([(0, .84, -.835, .016), (0, .70, -.837, .036), (0, .54, -.835, .034), (0, .40, -.83, .006)], (7, 4, 3)[lod]), TUFT, 'tail'))
        return X

    def stripes(self, P):
        """phase of the stripes, one per unit: upright on the trunk, fanning over the haunch, level on the legs, square to the neck"""
        x, y, f = np.abs(P[:, 0]), P[:, 1], P[:, 2]; wob = (fbm(P * [5, 5, 5], 141) - .5) * .085 + (noise(P * 17, 145) - .5) * .018
        torso, front, hind, neck = self.part('torso', P), self.part('front', P), self.part('hind', P), self.part_all('neck', P)
        lam = .088; ph = (f + wob + .10 * (y - .95) * step(.5, -.3, f)) / lam
        # haunch: everything turns about a point at the flank
        pf, py = -.20, .585; r = np.hypot(f - pf, y - py) + 1e-6; back = np.arctan2(-(f - pf), y - py); R = .50; fan = (pf + wob * .8 - back * R * .92) / lam
        fan = np.where((y < py) & (f < pf), (pf - np.pi / 2 * R * .92 + wob * .5) / lam + (y - py) / .062, fan); hindq = (f < pf) | ((hind < torso) & (f < .05)); fan = np.where((y < py) & (f >= pf), (pf - np.pi / 2 * R * .92 + wob * .5) / lam + (y - py) / .062, fan); ph = np.where(hindq, fan, ph)
        # shoulder and front leg: chevrons that close into rings
        leg = (y + wob * .7 - np.abs(f - .47) * .55 * step(.50, .80, y)) / np.where(y < .5, .052, .060); isleg = (y < .84 - np.abs(f - .47) * .8) & (f > .1) & (f < .8) & (x > .05); ph = np.where(isleg, leg, ph)
        J = np.array([c[1] for c in self.chains['neck']]); a = J[0]; d = J[2] - J[0]; L = np.linalg.norm(d); d = d / L; s = (P - a) @ d; nk = (s + wob * .7) / .072 + .3; isneck = neck < torso - .012; ph = np.where(isneck, nk, ph)
        e = np.array([0, 1.66, 1.135]); q = P - e; ax = np.array([0, 1.272 - 1.662, 1.418 - 1.065]); ax /= np.linalg.norm(ax); along = q @ ax; high = q @ np.array([0, ax[2], -ax[1]]); face = (P[:, 2] > .93) & (P[:, 1] > 1.18) & (s > L * .93); hd = np.where(high > .015, (x * 1.0 + .22 * along + wob * .25) / .0235, (along * .55 - high * .85 + wob * .3) / .036); ph = np.where(face, hd, ph)
        return ph, face, isleg | (hindq & (y < py))

    def hide(self, P, n):
        ph, face, leg = self.stripes(P); y, f = P[:, 1], P[:, 2]; big = fbm(P * 4, 151); t = np.abs((ph % 1) - .5) * 2; width = .50 + .16 * (big - .5) - .10 * leg * step(.75, .3, y); belly = step(-.45, -.9, n[:, 1]) * (y < .85) * (y > .55)
        black = step(1 - width - .10, 1 - width + .10, t) * (1 - belly); shadow = np.exp(-(((ph % 1) - .0) / .10) ** 2) * step(.0, -.4, f) * (y > .75) * .0
        fur = self.fur(P, self.flow(P), 5, 380, 40); white = mixc(lin('d6cdbf'), lin('b8a286'), np.clip(.30 + (big - .5) * 1.3 + .3 * step(.4, .9, n[:, 1]), 0, 1)); dark = lin('2a211c') * (.8 + .6 * big)[:, None]; c = mixc(white, dark, black)
        muz = step(1.315, 1.365, f + (1.36 - y) * .3) * (y > 1.1); c = mixc(c, lin('231d1b'), muz * .95); hoof = step(.062, .048, y); c = mixc(c, lin('3d342c'), hoof); eye = np.exp(-(((f - 1.142) / .035) ** 2 + ((y - 1.645) / .026) ** 2)) * (np.abs(P[:, 0]) > .04); c *= (1 - .75 * eye)[:, None]
        c = mixc(c, lin('a8714c'), step(.6, .05, y) * .20 + .06); c *= (.86 + .28 * fur)[:, None]; return c, fur * .0014 * (1 - hoof), .62 - .10 * fur + .08 * hoof

    def ear_coat(self, q, P, n, c, h, r):
        p = P[q]; tip = step(1.865, 1.895, p[:, 1]); inner = step(.1, .5, n[q, 2]); band = step(1.80, 1.82, p[:, 1]) * step(1.86, 1.845, p[:, 1]) * (1 - inner); c[q] = mixc(mixc(np.tile(lin('ddd2c2'), (q.sum(), 1)), lin('5a4a3e'), inner * .6), lin('2a211c'), np.clip(tip + band, 0, 1)); h[q] = 0; r[q] = .8

    def coat(self, P, n, mat):
        c, h, r = super().coat(P, n, mat); q = mat == MANE
        if q.any():
            ph, _, _ = self.stripes(P[q] * [0, 1, 1] - [0, .05, -.03]); black = step(.42, .56, np.abs((ph % 1) - .5) * 2); s = noise(P[q] * [500, 120, 500], 22); c[q] = mixc(np.tile(lin('ded2c0'), (q.sum(), 1)), lin('2a211c'), black) * (.7 + .6 * s)[:, None]; h[q] = s * .004; r[q] = .8
        return c, h, r
