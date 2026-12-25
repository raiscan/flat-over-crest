"""Those who live in the red land: a kangaroo, a mother with a joey in her pouch, and a crocodile.
The kangaroos stand upright, tail on the ground, both long feet flat (src/gfx/animals/hop.ts turns their bones from there). The crocodile lies on its belly with its mouth
a finger open, so that the jaws are two things and can go apart; y = 0 is the ground it lies on, and 0.33 m above it the water when it floats (src/stage/place/bush.ts).
Run from the root of the checkout (needs Blender): python art/place_outback/beasts.py [kangaroo roo_mum croc] [--bake]"""
import shutil
import subprocess
import sys
import types
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'animals'))
try:
    import fcntl
except ImportError:      # Windows: only one of these runs at a time, so nobody has to wait for the list of animals
    sys.modules['fcntl'] = types.SimpleNamespace(flock=lambda *_: None, LOCK_EX=0)
import make
from common import *


class OneCore:
    """the shared builder asks Blender for six threads; one is enough for a mesh this small. On Windows `blender` may be a .cmd, which has to be called by its whole name"""
    run = staticmethod(lambda command, **more: subprocess.run([shutil.which(command[0]) or command[0], *('1' if a == '6' else a for a in command[1:])], **more))


make.subprocess = OneCore


class Kangaroo(Beast):
    name, h, tris, tex, quality, nq = 'kangaroo', .0085, (3600, 1150, 280), 512, 82, 80
    factor, halfnormals = (1.2, .8, .4), False
    big, strong = 1.0, 1.0      # a mother is smaller, with thinner arms and a narrow chest
    dark, tan, pale = lin('8d4a2a'), lin('a8633c'), lin('d9c3a2')

    def __init__(self):
        super().__init__()
        s, w = self.big, self.strong
        at = lambda rows, k=1.: [(x * s, y * s, f * s, a * s * k, b * s * k) for x, y, f, a, b in rows]
        self.limb('torso', at([(0, .56, -.23, .150, .130), (0, .65, -.12, .225, .195), (0, .77, .005, .215, .185), (0, .91, .10, .175 * w, .155 * w), (0, 1.03, .175, .145 * w, .132 * w), (0, 1.12, .225, .105 * w, .098 * w)]), .07)
        self.limb('neck', at([(0, 1.07, .20, .105, .090), (0, 1.18, .255, .080, .067), (0, 1.28, .295, .069, .058)]), .07)
        self.limb('head', at([(0, 1.340, .285, .060, .054), (0, 1.362, .345, .070, .059), (0, 1.343, .420, .058, .046), (0, 1.314, .490, .043, .036), (0, 1.294, .540, .035, .031), (0, 1.284, .567, .023, .023)]), .03)
        self.lump('head', (.034 * s, 1.385 * s, .372 * s), (.020 * s, .017 * s, .032 * s), .5, .02)
        self.limb('front', at([(.100, 1.04, .235, .060 * w, .050 * w), (.128, .96, .225, .048 * w, .042 * w), (.145, .885, .232, .034 * w, .031 * w), (.130, .835, .300, .025, .024), (.115, .800, .362, .019, .019), (.105, .775, .410, .022, .026), (.098, .748, .452, .010, .018)]), .03)
        self.limb('hind', at([(.095, .660, -.110, .185, .085), (.140, .595, -.010, .165, .090), (.165, .520, .110, .110, .075), (.170, .468, .168, .078, .062), (.165, .400, .090, .062, .050), (.152, .280, -.020, .042, .036), (.138, .160, -.115, .030, .027),
                              (.132, .085, -.165, .034, .030), (.130, .048, -.120, .031, .031), (.130, .036, .060, .026, .034), (.130, .029, .210, .021, .029), (.130, .020, .302, .011, .017)]), .05)
        self.limb('tail', at([(0, .555, -.250, .135, .110), (0, .400, -.420, .098, .086), (0, .240, -.585, .075, .068), (0, .132, -.770, .058, .054), (0, .076, -.980, .044, .042), (0, .050, -1.200, .032, .032), (0, .034, -1.385, .016, .018)]), .09)
        p = lambda x, y, f: (x * s, y * s, f * s)
        self.chains['neck'] = [(1, p(0, 1.09, .21), 0), (2, p(0, 1.205, .262), .07 * s), (3, p(0, 1.320, .298), .045 * s), (None, p(0, 1.284, .567), 0)]; self.soft['neck'] = .07 * s
        self.legs(([p(.105, 1.03, .235), p(.145, .885, .232), p(.115, .800, .362), p(.098, .745, .455)], (.045 * s, .025 * s)), ([p(.115, .660, -.100), p(.170, .470, .165), p(.135, .110, -.160), p(.130, 0, .260)], (.075 * s, .035 * s)), .07 * s)
        self.chains['tail'] = [(7, p(0, .540, -.270), 0), (8, p(0, .135, -.765), .13 * s), (None, p(0, .034, -1.385), 0)]; self.soft['tail'] = .07 * s
        self.bones = {5: p(-.040, 1.398, .300), 6: p(.040, 1.398, .300)}
        self.info = dict(middle=p(0, .66, -.10), height=1.6 * s, legs=[.35 * s, .66 * s], eye=[.05 * s, 1.378 * s, -.385 * s], base=[.42 * s, .30 * s, .13 * s])
        self.stuff = {HOOF: ((.030, .022, .018), .55, 0), TUFT: (tuple(self.tan * .9), .8, .003, .4)}

    def fine(self, V): return np.clip(step(1.22, 1.30, V[:, 1] / self.big) * .9 + .4 * step(.12, .05, V[:, 1] / self.big), 0, 1)

    def extras(self, lod):
        s = self.big; X = self.eyes(1.378 * s, .385 * s, .0135 * s, lod, .35)
        for q in (-1, 1):
            X.append((*leaf_ear((q * .038 * s, 1.392 * s, .302 * s), (q * .088 * s, 1.590 * s, .278 * s), .038 * s, (q * .5, 0, 1), .030 * s, *((7, 7), (5, 5), (3, 3))[lod], .006, .55), EAR, 6 if q > 0 else 5))
            if lod == 0:      # the long middle claw
                X.append((*tube([(q * .130 * s, .026 * s, .285 * s, .010 * s), (q * .130 * s, .020 * s, .322 * s, .007 * s), (q * .130 * s, .008 * s, .350 * s, .002)], 5), HOOF, 20 if q > 0 else 17))
        return X

    def hide(self, P, n):
        s = self.big; x, y, f = np.abs(P[:, 0]) / s, P[:, 1] / s, P[:, 2] / s
        fur, big = self.fur(P, self.flow(P), 5, 380., 40.), fbm(P * 5, 31)
        # pale in front, dark behind: the front is where the body looks forwards or down
        front = step(-.05, .75, n[:, 2] * .8 - n[:, 1] * .55) * step(.30, .42, y) * (f < .30) * (self.part('hind', P) > -.01) * step(.17, .08, x)
        c = mixc(self.tan, self.dark, np.clip(step(.1, -.7, n[:, 2]) * .8 + (big - .5) * .8, 0, 1)); c = mixc(c, self.pale, front * .92)
        limbs = step(.50, .16, y) * (f > -.30); c = mixc(c, self.pale * .82, limbs * .45); toes = step(.10, .24, f) * step(.09, .05, y); c = mixc(c, lin('3a2a22'), toes * .75)
        hands = step(.375, .42, f) * step(.84, .80, y) * (x > .06); c = mixc(c, lin('2a1f1a'), hands * .85)
        tail = step(-.45, -1.2, f); c = mixc(c, self.pale * .72, tail * .45)
        # the face: a white line from the lip back under the eye, dark sides to the muzzle, black nose
        head = (y > 1.24) * (f > .28); line = np.exp(-((y - (1.322 - (f - .45) * .33)) / .012) ** 2) * step(.36, .42, f) * step(.55, .52, f); c = mixc(c, lin('eadfc8'), line * head * .85)
        dark = np.exp(-((y - (1.350 - (f - .45) * .42)) / .014) ** 2) * step(.43, .47, f); c = mixc(c, lin('3f2c22'), dark * head * .6); nose = step(.548, .560, f) * (y > 1.272); c = mixc(c, lin('15100e'), nose)
        eye = np.exp(-(((f - .385) / .024) ** 2 + ((y - 1.378) / .016) ** 2)) * (x > .025); mouth = np.exp(-((y - (1.276 + (.56 - f) * .10)) / .0045) ** 2) * (f > .47); c *= (1 - np.clip(.7 * eye + .65 * mouth * head, 0, .9))[:, None]
        c = mixc(c, lin('a4532e'), step(.35, .02, y) * .28); c *= (.82 + .36 * fur)[:, None]; return c, fur * .0020 * (1 - nose), .78 - .12 * fur - .35 * nose

    def ear_coat(self, q, P, n, c, h, r):
        inner = step(.05, .5, n[q, 2]); rim = step(1.56, 1.585, P[q, 1] / self.big); c[q] = mixc(mixc(np.tile(self.tan * .85, (q.sum(), 1)), lin('d8b9a0'), inner * .8), lin('33241d'), rim) * (.75 + .5 * noise(P[q] * 70, 3))[:, None]; h[q] = 0; r[q] = .8


class RooMum(Kangaroo):
    """blue-grey, as the mothers are; somebody looks out of her pouch"""
    name, big, strong = 'roo_mum', .84, .84
    dark, tan, pale = lin('6f6a66'), lin('8d857c'), lin('ded5c4')

    def extras(self, lod):
        X, s = super().extras(lod), self.big; n = ((10, 8), (6, 5), (4, 3))[lod]
        X.append((*ball((0, .735 * s, .232 * s), .056 * s, *n), TUFT, 0)); X.append((*tube([(0, .738 * s, .255 * s, .044 * s), (0, .722 * s, .300 * s, .031 * s), (0, .712 * s, .328 * s, .017 * s)], (8, 6, 4)[lod]), TUFT, 0))
        if lod < 2: X.append((*ball((0, .714 * s, .335 * s), .0115 * s, 6, 4), HOOF, 0))
        for q in (-1, 1):
            X.append((*leaf_ear((q * .028 * s, .775 * s, .222 * s), (q * .066 * s, .885 * s, .214 * s), .024 * s, (q * .5, 0, 1), .018 * s, *((5, 5), (4, 3), (3, 3))[lod], .005, .55), TUFT, 0))
            if lod < 2: X.append((*ball((q * .036 * s, .752 * s, .272 * s), .0095 * s, 6, 4), HOOF, 0))
        return X


class Round(Sweep):
    """round whichever way it goes: a crocodile's legs stand out to the side, where depth and width of a Sweep mean nothing"""
    def dist(self, x, y, f, want_arc=False):
        best = arc = None; P = (x, y, f)
        for i in range(len(self.n) - 1):
            p, q = self.n[i], self.n[i + 1]; d = q[:3] - p[:3]; L = np.linalg.norm(d) or 1e-6; v = [P[k] - p[k] for k in range(3)]
            t = np.clip((v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / L ** 2, 0, 1); e = np.sqrt(sum((v[k] - d[k] * t) ** 2 for k in range(3))) - (p[3] + (q[3] - p[3]) * t)
            if best is None: best, arc = e, self.arc[i] + t * L
            else: arc = np.where(e < best, self.arc[i] + t * L, arc) if want_arc else arc; best = np.minimum(best, e)
        return (best, arc) if want_arc else best


class Croc(Beast):
    name, h, tris, tex, quality, nq = 'croc', .0125, (4200, 1300, 320), 1024, 76, 72
    factor, halfnormals = (1.0, .7, .3), True
    groups = {'front': ('front',), 'hind': ('hind',), 'neck': ('neck', 'head'), 'tail': ('tail',), 'jaw': ('jaw',)}

    def __init__(self):
        super().__init__()
        self.torso([(-1.18, .300, .100, .130), (-.88, .395, .045, .250), (-.38, .465, .012, .345), (.14, .455, .012, .350), (.54, .405, .030, .275), (.80, .365, .060, .205)], .08, .10)
        self.limb('neck', [(0, .215, .68, .150, .195), (0, .228, .92, .132, .172)], .10)
        self.limb('head', [(0, .262, .98, .100, .165), (0, .288, 1.12, .092, .172), (0, .272, 1.28, .062, .128), (0, .254, 1.48, .042, .092), (0, .250, 1.66, .038, .083), (0, .254, 1.79, .037, .080), (0, .246, 1.86, .022, .060)], .035)
        self.lump('head', (.078, .366, 1.130), (.034, .032, .062), 0, .03); self.lump('head', (.030, .292, 1.800), (.030, .018, .032), 0, .02)
        self.limb('jaw', [(0, .150, 1.00, .062, .140), (0, .122, 1.18, .044, .132), (0, .112, 1.45, .033, .088), (0, .106, 1.66, .029, .072), (0, .108, 1.80, .020, .054)], .012)
        for part, rows, k in (('front', [(.200, .215, .50, .085), (.420, .180, .430, .056), (.462, .070, .540, .040), (.500, .030, .650, .030)], .05), ('hind', [(.180, .210, -.74, .112), (.440, .190, -.620, .070), (.520, .074, -.800, .046), (.555, .032, -.680, .032)], .06)):
            self.prims.append(Round(part, [(*r, r[3]) for r in rows], k, 3)); x, _, f, _ = rows[-1]
            for t in (-1, 0, 1): self.lump(part, (x + .034 * t, .014, f + .055 - .012 * abs(t)), (.014, .013, .055), 0, .012) # toes
        self.limb('tail', [(0, .215, -1.05, .180, .180), (0, .200, -1.50, .152, .125), (0, .172, -1.95, .130, .082), (0, .135, -2.40, .104, .046), (0, .095, -2.85, .066, .022), (0, .062, -3.18, .026, .012)], .10)
        self.chains['neck'] = [(1, (0, .225, .74), 0), (2, (0, .235, .91), .09), (3, (0, .235, 1.02), .06), (None, (0, .246, 1.86), 0)]; self.soft['neck'] = .10
        self.chains['jaw'] = [(4, (0, .175, 1.02), 0), (None, (0, .108, 1.80), 0)]; self.soft['jaw'] = .02
        self.legs(([(.250, .235, .50), (.420, .195, .430), (.462, .065, .540), (.500, .018, .700)], (.06, .04)), ([(.235, .225, -.74), (.440, .215, -.620), (.520, .072, -.800), (.560, .020, -.600)], (.07, .04)), .07)
        self.chains['tail'] = [(7, (0, .21, -1.10), 0), (8, (0, .17, -2.00), .32), (None, (0, .062, -3.18), 0)]; self.soft['tail'] = .09
        self.bones = {5: (-.078, .366, 1.13), 6: (.078, .366, 1.13)}
        self.info = dict(middle=(0, .22, 0), height=.55, legs=[.3, .3], eye=[.09, .385, -1.14], base=[.64, -.64, .5]); self.stuff = {TUSK: ((.62, .56, .42), .35, 0, .10), HORN: ((.052, .050, .036), .7, .002)}
        self.noise = lambda x, y, f: self.plates(np.stack([x, y, f], 1), 1.) * -.010

    def plates(self, P, soft):
        """bony plates in rows over the back and the tail: 0 between them .. 1 on top"""
        x, y, f = np.abs(P[:, 0]), P[:, 1], P[:, 2]; size = np.where(f < -1.2, .092, .080); u, v = f / size, x / (size * .92); a = np.abs(np.sin(np.pi * u)) * np.abs(np.sin(np.pi * (v + .5))); top = step(.17, .30, y - np.maximum(0, -f - 1.4) * -.05); return a ** .6 * top * step(1.0, .86, f) * soft

    def fine(self, V): return np.clip(step(.92, 1.05, V[:, 2]) * .9, 0, 1)

    def extras(self, lod):
        X = self.eyes(.384, 1.145, .0165, lod, .45)
        if lod < 2:      # teeth: they stand outside the lips even when the mouth is shut
            for k in range((13, 7)[lod]):
                t = k / (12, 6)[lod]; f = 1.27 + .54 * t; w = np.interp(f, (1.18, 1.45, 1.66, 1.80), (.128, .088, .076, .060)); long = (.030 + .022 * (k % 4 == 1)) * (1.2 if lod else 1)
                for q in (-1, 1):
                    X.append((*tube([(q * w, .222, f, .0085), (q * (w + .006), .222 - long, f + .004, .0015)], 4), TUSK, 3)); X.append((*tube([(q * (w - .006), .124, f + .020, .0080), (q * (w - .002), .124 + long, f + .022, .0015)], 4), TUSK, 4))
        rows = np.linspace(-1.35, -3.0, (17, 9, 4)[lod])      # the saw on the tail: two rows that run together into one
        for f in rows:
            t = (-f - 1.35) / 1.65; y = np.interp(-f, (1.35, 1.95, 2.4, 2.85, 3.1), (.352, .295, .235, .158, .095)); apart = .075 * max(0, 1 - t * 1.7)
            for q in ((-1, 1) if apart > .012 else (0,)): X.append((*tube([(q * apart, y - .03, f, .030, .010), (q * apart, y + .050 * (1 - .4 * t), f - .030, .004, .003)], (5, 4, 3)[lod]), HORN, 7 if f > -2.0 else 8))
        return X

    def hide(self, P, n):
        x, y, f = np.abs(P[:, 0]), P[:, 1], P[:, 2]; big, mid = fbm(P * 2.2, 501), fbm(P * 9, 505)
        c = mixc(lin('57523c'), lin('3d3a2b'), big) * (.8 + .4 * mid)[:, None]; bands = step(.55, .72, np.sin(f * 7.5 + 2 * noise(P * 3, 509)) * .5 + .5) * step(.10, .25, y); c *= (1 - .38 * bands)[:, None]
        under = step(.20, -.55, n[:, 1]) * .9 + step(.13, .05, y) * .4; c = mixc(c, lin('b3a57e'), np.clip(under, 0, 1) * .8); a, b = cells(P / np.where(f > .95, .030, .042)[:, None], 511); net = 1 - step(0, .20, b - a); plate = self.plates(P, 1.); c *= (1 - .42 * net)[:, None]; c = mixc(c, c * 1.35, plate * .6)
        head, jaw = self.part_all('neck', P), self.part('jaw', P); mouth = (f > 1.0) * np.where(head < jaw, step(-.35, -.75, n[:, 1]) * step(.075, .03, jaw), step(.35, .75, n[:, 1]) * step(.075, .03, head)); c = mixc(c, lin('d9a58a'), mouth * .85)
        eye = np.exp(-(((f - 1.14) / .05) ** 2 + ((y - .38) / .025) ** 2)) * (x > .05); hole = np.exp(-(((f - 1.80) / .012) ** 2 + ((x - .030) / .009) ** 2)) * (y > .28); c *= (1 - np.clip(.35 * eye + .8 * hole, 0, .9))[:, None]
        mud = step(.10, .02, y) * .5 + step(.6, .8, big) * .25; c = mixc(c, lin('8a5a3c'), np.clip(mud, 0, 1) * (1 - mouth) * .6); return c, -.0045 * net * (1 - mouth) + .004 * plate, .52 + .16 * mid - .18 * mouth


ALL = [Kangaroo, RooMum, Croc]

if __name__ == '__main__':
    want = [a for a in sys.argv[1:] if not a.startswith('--')]
    for kind in ALL:
        if not want or kind.name in want: kind().build('--bake' in sys.argv)
