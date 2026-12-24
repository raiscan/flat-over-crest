"""Animals of the plains that the others do not have: a lion and a lioness at rest on warm granite, a hippo that stands in the water.
The lions are modelled lying down, forelegs stretched out (y = 0 is the rock they lie on); the hippo stands on the bottom, its back is 1.44 m up.
Run from the root of the checkout (needs Blender): python art/place_savanna/beasts.py [lion lioness hippo] [--bake]"""
import subprocess
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'animals'))
import make
from common import *
from sculpt import sheet


class OneCore:
    """the shared builder asks Blender for six threads; one is enough for a mesh this small"""
    run = staticmethod(lambda command, **more: subprocess.run(['1' if a == '6' else a for a in command], **more))


make.subprocess = OneCore


def round_ear(base, tip, wide, normal, cup, rows, cols, thick=.012):
    """a cat's ear: short, broad, with a round upper edge"""
    base, tip, nn = (np.asarray(v, float) for v in (base, tip, normal))
    d = tip - base
    L = np.linalg.norm(d)
    d /= L
    s = np.cross(d, nn)
    s /= np.linalg.norm(s)
    n = np.cross(s, d)
    fr, bk = np.zeros((rows, cols, 3)), np.zeros((rows, cols, 3))
    for i in range(rows):
        t = np.sin(i / (rows - 1) * np.pi / 2)
        w = wide * max(0, 1 - t ** 2.6) ** .5
        for j in range(cols):
            q = j / (cols - 1) * 2 - 1
            edge = np.sqrt(max(0, 1 - q * q)) * (1 - t ** 4)
            p = base + d * L * t + s * w * q + n * cup * (q * q - .5) * (1 - t * .5) * w / wide
            fr[i, j] = p - n * cup * .1 * edge
            bk[i, j] = p - n * (cup * .1 + thick) * edge - n * thick * .2
    return sheet(fr, bk)


class Lioness(Beast):
    name, h, tris, quality, nq = 'lioness', .0085, (4200, 1300, 300), 78, 76
    male, halfnormals = False, True
    groups = {'front': ('front',), 'hind': ('hind',), 'neck': ('neck', 'head', 'mane'), 'tail': ('tail',)}
    factor = (1.2, .8, .4)
    big = 1.20
    # the head is drawn in a frame of its own (eyes at y .948, f .898) and then set on the neck: larger, lower, with a short muzzle

    def on(self, x, y, f):
        f = f if f < .90 else .90 + (f - .90) * .80
        return x * self.big, .795 + (y - .93) * self.big, .655 + (f - .77) * self.big

    def off(self, x, y, f):
        f = .77 + (f - .655) / self.big
        return x / self.big, .93 + (y - .795) / self.big, np.where(f < .90, f, .90 + (f - .90) / .80)

    def __init__(self):
        super().__init__()
        b = 1.06 if self.male else 1.0
        self.torso([(-.88, .35, .20, .07), (-.81, .465, .10, .165 * b), (-.64, .545, .04, .225 * b), (-.38, .545, .03, .215 * b), (-.08, .560, .03, .230 * b),
                    (.18, .610, .04, .235 * b), (.38, .640, .07, .200 * b), (.53, .585, .14, .145 * b), (.61, .48, .22, .07)], .05, .10)
        thick = 1.10 if self.male else 1.
        self.limb('neck', [(0, .45, .30, .215, .165 * thick), (0, .56, .42, .200, .158 * thick), (0, .66, .515, .180, .148 * thick), (0, .755, .585, .155, .134 * thick)], .09)
        # skull, cheekbones, the straight flat bridge of the nose, a blunt square muzzle with a deep chin
        g = self.big
        self.limb('head', [(*self.on(*p), r * g, w * g) for p, r, w in (((0, .925, .690), .092, .096), ((0, .938, .770), .112, .116), ((0, .926, .860), .102, .104), ((0, .898, .940), .082, .080),
                                                                      ((0, .880, 1.000), .076, .074), ((0, .872, 1.035), .064, .066))], .035)
        for c, r, t in (((.070, .872, .800), (.050, .062, .070), .3), ((.036, .860, 1.022), (.036, .038, .036), .2), ((.054, .985, .855), (.030, .022, .042), .5), ((.014, .905, 1.075), (.022, .016, .018), 0)):
            self.lump('head', self.on(*c), tuple(v * g for v in r), t, .024)
        self.lump('head', self.on(0, .812, 1.000), (.040 * g, .034 * g, .044 * g), .1, .030)
        self.limb('front', [(.095, .47, .38, .150, .070), (.160, .35, .33, .160, .082), (.200, .20, .205, .100, .072), (.208, .098, .215, .064, .056), (.198, .085, .350, .058, .052),
                            (.184, .074, .510, .049, .046), (.175, .064, .630, .049, .051), (.172, .054, .725, .052, .061), (.172, .040, .795, .038, .052)], .055)
        self.limb('hind', [(.110, .33, -.64, .170, .095), (.190, .325, -.48, .190, .110), (.245, .270, -.31, .130, .085), (.272, .165, -.36, .080, .056), (.286, .090, -.55, .052, .046),
                           (.292, .066, -.635, .050, .044), (.300, .052, -.500, .044, .045), (.306, .048, -.340, .044, .052), (.306, .038, -.245, .036, .054)], .055)
        self.lump('torso', (.105, .52, .34), (.070, .13, .13), -.3, .06)      # shoulder blades stand up when a cat lies like this
        self.lump('torso', (.095, .47, -.68), (.080, .10, .13), 0, .06)
        if self.male:
            self.limb('mane', [(0, .22, .47, .130, .120), (0, .36, .49, .215, .190), (0, .53, .510, .272, .232), (0, .70, .520, .282, .250), (0, .82, .530, .235, .228), (0, .895, .535, .140, .150)], .030)
            self.noise = lambda x, y, f: self.shag(np.stack([x, y, f], 1))
        self.chains['neck'] = [(1, (0, .48, .33), 0), (2, (0, .61, .46), .12), (3, (0, .755, .585), .08), (None, self.on(0, .860, 1.050), 0)]
        self.soft['neck'] = .12
        self.legs(([(.14, .44, .34), (.205, .12, .19), (.176, .066, .62), (.172, .040, .80)], (.08, .05)), ([(.14, .36, -.58), (.255, .24, -.30), (.292, .068, -.63), (.306, .040, -.25)], (.09, .05)), .08)
        self.chains['tail'] = [(7, (.01, .30, -.84), 0), (8, (.20, .05, -1.14), .08), (None, (.64, .05, -.88), 0)]
        self.soft['tail'] = .02
        ear, eye = self.on(.084, .990, .745), self.on(.058, .948, .898)
        self.bones = {5: (-ear[0], ear[1], ear[2]), 6: ear}
        self.info = dict(middle=(0, .30, 0), height=1.02, legs=[.5, .5], eye=[eye[0], eye[1], -eye[2]], base=[.62, -.45, .18])
        self.stuff = {MANE: ((.125, .068, .032), .85, .004, .45), HORN: ((.200, .112, .052), .82, .004, .30), TUFT: ((.020, .012, .008), .8, .004)}

    def shag(self, P):
        m = self.part('mane', P)
        w = step(.03, -.01, m - np.minimum(self.part('head', P), self.part('front', P)))
        return (fbm(P * [15, 5, 13], 301) - .55) * .050 * w

    def fine(self, V):
        return np.clip(step(.58, .70, V[:, 2]) * step(.60, .68, V[:, 1]) + .30 * step(.14, .06, V[:, 1]), 0, 1)

    def extras(self, lod):
        g = self.big
        _, y, f = self.on(0, .948, .898)
        X = self.eyes(y, f, .0150 * g, lod, .30)
        for q in (-1, 1):
            x, y, f = self.on(.084, .985, .745)
            X.append((*round_ear((q * x, y, f), (q * (x + .040 * g), y + .076 * g, f - .012), .046 * g, (q * .42, .05, 1), .030 * g, *((7, 7), (5, 5), (3, 3))[lod]), EAR, 6 if q > 0 else 5))
        X.append((*tube([(.010, .33, -.80, .040), (.030, .20, -.93, .032), (.085, .080, -1.05, .026), (.20, .042, -1.135, .022), (.36, .036, -1.120, .020), (.50, .036, -1.03, .018)], (7, 5, 3)[lod]), SKIN, 'tail'))
        X.append((*tube([(.48, .036, -1.045, .017), (.555, .046, -.975, .036), (.625, .048, -.885, .034), (.660, .042, -.800, .006)], (7, 4, 3)[lod]), TUFT, 'tail'))
        if self.male:
            X += self.locks((112, 40, 0)[lod], 3)
        return X

    def locks(self, count, sides):
        """hanging tufts all over the mane, so that its outline is hair and not a ball"""
        axis = spline([p for p in self.prims if p.part == 'mane'][0].raw, 6)
        rng, out = np.random.default_rng(17), []
        tries = 0
        while len(out) < count and tries < 4000:
            tries += 1
            c = axis[rng.integers(2, len(axis) - 1)]
            a = rng.uniform(0, 2 * np.pi)
            d = np.array([np.sin(a), .10, np.cos(a)])
            r = np.linspace(.42, 0, 220)
            hit = np.argmax(self.vol.at(c[:3] + d * r[:, None]) < 0)
            p = c[:3] + d * max(0, r[hit] - .012)
            if (p[2] > .72 and p[1] > .60) or p[1] < .10 or p[2] < .40 or r[hit] < .08:   # none on the withers: when it lays its head down they would stand up like feathers
                continue
            # they lie along the mane and only their ends stand off
            v = d * .16 + np.array([0, -1., -.12 * (d[2] < .3)])
            v /= np.linalg.norm(v)
            L, w = rng.uniform(.10, .19), rng.uniform(.015, .025)
            sag = np.array([0, -.03, 0])
            lock = [(*(p - v * .03 - d * .012), w * .7), (*(p + v * L * .40), w), (*(p + v * L * .75 + sag * .5), w * .62), (*(p + v * L + sag), .003)]
            light = p[1] + (rng.random() - .5) * .30 > .66 and p[2] > .42
            out.append((*tube(lock, sides), HORN if light else MANE, 'neck'))
        return out

    def hide(self, P, n):
        x, y, f = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        along = self.flow(P)
        fur, big, mid = self.fur(P, along, 5, 430., 46.), fbm(P * 4.2, 31), fbm(P * 15, 37)
        c = mixc(lin('90795d'), lin('7d6851'), big)
        back = step(.30, .95, n[:, 1]) * step(.38, .56, y) * (f < .45)
        c = mixc(c, lin('6b5039'), back * .55)
        under = step(.05, -.75, n[:, 1])
        c = mixc(c, lin('c4a87e'), .70 * under)
        paw = step(.14, .05, y) * np.clip(step(.45, .60, f) + step(-.15, -.30, f) * (x > .24), 0, 1)
        c = mixc(c, lin('b08f63'), .55 * paw)
        toes = paw * step(.75, .95, np.sin(x * 190) * .5 + .5) * step(.735, .765, f)
        c *= (1 - .55 * toes)[:, None]
        body = x, y, f
        x, y, f = self.off(x, y, f)
        # the face: pale round the mouth, under the eyes and over them; dark rims, a line down from the inner corner; brown nose
        face = step(.70, .80, f) * (y > .74) * (body[2] > .60)
        c = mixc(c, lin('8b7255'), face * .5)
        pale = np.exp(-((x - .062) / .030) ** 2 - ((y - .985) / .018) ** 2) + np.exp(-((x - .066) / .028) ** 2 - ((y - .918) / .020) ** 2)
        c = mixc(c, lin('e3cfa8'), np.clip(pale, 0, 1) * face * .75)
        muzzle = step(.935, .985, f) * step(.900, .868, y + (x < .03) * .012)
        chin = step(.845, .815, y) * step(.86, .93, f)
        c = mixc(c, lin('d8c6a6'), np.clip(muzzle + chin, 0, 1) * face * .88)
        spots = muzzle * step(.70, .86, noise(P * [10, 80, 70], 53))
        c *= (1 - .55 * spots * face)[:, None]
        eye = np.exp(-((f - .898) / .026) ** 2 - ((y - .948) / .013) ** 2) * (x > .035)
        tear = np.exp(-((x - (.040 - (f - .915) * .20)) / .007) ** 2 - ((y - (.935 - (f - .915) * .45)) / .012) ** 2) * step(.89, .915, f) * step(.985, .955, f)
        mouth = np.exp(-((y - (.836 - np.abs(f - 1.0) * .16)) / .0055) ** 2) * (f > .92) + np.exp(-(x / .0045) ** 2) * (y < .882) * (y > .836) * (f > 1.03)
        c *= (1 - np.clip(.85 * eye + .60 * tear + .75 * mouth, 0, .9) * face)[:, None]
        nose = np.exp(-(x / .024) ** 4 - ((y - .893) / .014) ** 4) * step(1.050, 1.066, f)
        c = mixc(c, lin('5a352e'), nose)
        x, y, f = body
        rough = .74 - .10 * fur - .30 * nose
        height = fur * .0016 * (1 - nose)
        c *= (.84 + .32 * fur)[:, None] * (.94 + .12 * mid)[:, None]
        if self.male:
            m, head = self.part('mane', P), self.part('head', P)
            w = step(.014, -.012, m - np.minimum(head + .004, np.minimum(self.part('torso', P) + .030, self.part('front', P))))
            w = np.maximum(w, step(.030, -.010, m) * step(.76, .68, f) * step(.78, .86, y))
            strand = .55 * noise(P * [150, 26, 150], 61) + .45 * noise(P * [70, 12, 70], 63)
            deep = np.clip(step(.84, .34, y) * .9 + step(.56, .36, f) * .5 + (big - .5) * .8, 0, 1)
            mane = mixc(lin('9c7646'), lin('2f1d13'), deep) * (.45 + 1.0 * strand)[:, None]
            c = mixc(c, mane, w)
            height = height * (1 - w) + strand * .010 * w
            rough = rough * (1 - w) + .82 * w
        return c, height, rough

    def ear_coat(self, q, P, n, c, h, r):
        inside = step(.05, .45, n[q, 2])
        up = step(.40, .85, (P[q, 1] - self.on(0, .985, 0)[1]) / (.076 * self.big))
        outer = mixc(np.tile(lin('7c5d40'), (q.sum(), 1)), lin('1c1410'), up)
        c[q] = mixc(outer, lin('d8c09a'), inside) * (.75 + .5 * noise(P[q] * 70, 3))[:, None]
        h[q] = 0
        r[q] = .82


class Lion(Lioness):
    name, tris, male, big = 'lion', (6400, 2150, 420), True, 1.27


class Hippo(Beast):
    name, h, tris, tex, quality, nq = 'hippo', .020, (2600, 850, 220), 512, 82, 82
    factor = (1.2, .8, .4)

    def __init__(self):
        super().__init__()
        self.torso([(-1.58, 1.02, .74, .14), (-1.47, 1.28, .50, .42), (-1.12, 1.42, .34, .62), (-.52, 1.44, .25, .73), (.10, 1.42, .25, .73), (.60, 1.43, .32, .63), (.95, 1.36, .44, .48), (1.10, 1.18, .62, .30)], .10, .06)
        self.limb('neck', [(0, .98, .78, .45, .46), (0, 1.02, 1.08, .39, .41), (0, 1.07, 1.32, .33, .35)], .18)
        self.limb('head', [(0, 1.16, 1.36, .23, .26), (0, 1.15, 1.58, .24, .25), (0, 1.06, 1.82, .20, .20), (0, 1.01, 2.04, .19, .235), (0, .99, 2.22, .20, .30), (0, .97, 2.36, .15, .26)], .08)
        self.lump('head', (.165, 1.345, 1.60), (.070, .070, .095), 0, .045)      # eyes stand on two hills
        self.lump('head', (.135, 1.185, 2.300), (.070, .060, .085), 0, .050)     # so do the nostrils
        self.lump('head', (.135, 1.225, 2.335), (.022, .030, .034), .5, -.014)
        self.lump('head', (0, .86, 2.02), (.22, .10, .30), 0, .08)
        self.limb('front', [(.34, .84, .74, .28, .20), (.38, .46, .72, .19, .17), (.38, .13, .75, .16, .16), (.38, -.04, .79, .19, .19)], .16)
        self.limb('hind', [(.34, .86, -1.04, .32, .21), (.38, .48, -1.02, .21, .18), (.38, .13, -1.06, .16, .16), (.38, -.04, -1.02, .19, .19)], .16)
        self.chains['neck'] = [(1, (0, 1.02, .92), 0), (2, (0, 1.05, 1.14), .16), (3, (0, 1.10, 1.36), .14), (None, (0, .97, 2.40), 0)]
        self.soft['neck'] = .20
        self.legs(([(.36, .80, .74), (.38, .46, .72), (.38, .14, .75), (.38, 0, .78)], (.12, .08)), ([(.36, .82, -1.04), (.38, .48, -1.02), (.38, .14, -1.06), (.38, 0, -1.03)], (.12, .08)), .16)
        self.chains['tail'] = [(7, (0, 1.06, -1.55), 0), (8, (0, .84, -1.64), .06), (None, (0, .62, -1.66), 0)]
        self.soft['tail'] = .03
        self.bones = {5: (-.205, 1.355, 1.42), 6: (.205, 1.355, 1.42)}
        self.info = dict(middle=(0, .9, 0), height=1.5, legs=[.8, .8], eye=[.19, 1.37, -1.62], base=[.76, -1.03, .38])
        self.stuff = {SKIN: ((.075, .050, .046), .5, 0)}

    def fine(self, V):
        return .85 * step(1.30, 1.45, V[:, 2]) * step(1.0, 1.15, V[:, 1])

    def extras(self, lod):
        X = self.eyes(1.385, 1.625, .026, lod, .35)
        for q in (-1, 1):
            X.append((*leaf_ear((q * .200, 1.350, 1.420), (q * .262, 1.470, 1.395), .048, (q * .55, .1, 1), .030, *((6, 6), (4, 4), (3, 3))[lod], .010, .7), EAR, 6 if q > 0 else 5))
        X.append((*tube([(0, 1.10, -1.52, .060), (0, .88, -1.63, .038), (0, .62, -1.66, .020)], (5, 4, 3)[lod]), SKIN, 'tail'))
        return X

    def hide(self, P, n):
        x, y, f = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        big, mid = fbm(P * 2.4, 401), fbm(P * 9, 405)
        c = mixc(lin('5b4a48'), lin('43383a'), big) * (.86 + .28 * mid)[:, None]
        pink = np.clip(step(.98, .60, y) * .7 + np.exp(-((f - 1.62) / .10) ** 2 - ((y - 1.36) / .05) ** 2) + np.exp(-((f - 1.42) / .06) ** 2 - ((y - 1.36) / .06) ** 2) * (x > .12)
                       + step(1.95, 2.25, f) * .45 * step(.45, .60, fbm(P * 6, 409)), 0, 1)
        c = mixc(c, lin('9c6a5e'), pink * .62)
        folds = np.exp(-((np.sin((f + .10 * np.sin(y * 7)) * 21) - 1) / .16) ** 2) * step(.62, .80, f) * step(1.40, 1.26, f)
        a, b = cells(P / .055, 411)
        crack = 1 - step(0, .16, b - a)
        hole = np.exp(-((x - .135) / .026) ** 2 - ((f - 2.345) / .034) ** 2) * (y > 1.12)
        eye = np.exp(-((f - 1.625) / .045) ** 2 - ((y - 1.385) / .025) ** 2) * (x > .12)
        c *= (1 - np.clip(.28 * crack + .40 * folds + .85 * hole + .55 * eye, 0, .9))[:, None]
        dried = step(.55, .95, n[:, 1]) * step(1.36, 1.42, y) * step(.45, .62, big)      # mud that has dried where the back is out of the water
        c = mixc(c, lin('8a7666'), dried * .55)
        return c, -.004 * crack - .010 * folds, .34 + .34 * dried + .10 * mid

    def ear_coat(self, q, P, n, c, h, r):
        c[q] = mixc(np.tile(lin('54423f'), (q.sum(), 1)), lin('a87468'), step(.05, .5, n[q, 2]))
        h[q] = 0
        r[q] = .45


ALL = [Lioness, Lion, Hippo]

if __name__ == '__main__':
    want = [a for a in sys.argv[1:] if not a.startswith('--')]
    for kind in ALL:
        if not want or kind.name in want:
            kind().build('--bake' in sys.argv)
