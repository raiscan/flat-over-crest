"""The other four places: blackface sheep, red deer, reindeer, moose, whooper swan, alpine cow, ibex."""
from common import *
from sculpt import sheet

# a cloven-hoofed leg from the shoulder or hip down: x, y, f from the place where it stands, half depth, half width, 1 = flesh, 0 = bone
FRONT = [(1.00, 1.05, .07, .150, .065, 1), (1.20, .90, .05, .130, .070, 1), (1.24, .76, -.03, .085, .055, 1), (1.12, .60, -.02, .055, .042, .5), (1.04, .475, -.010, .038, .034, 0), (1.02, .425, -.002, .043, .037, 0), (1.0, .37, -.010, .030, .027, 0), (.99, .24, -.010, .024, .021, 0), (.99, .14, -.008, .030, .027, 0), (.99, .085, .010, .027, .025, 0), (.99, .045, .028, .034, .032, 0), (.99, -.02, .042, .044, .040, 0)]
HIND = [(.95, 1.06, -.005, .180, .085, 1), (1.22, .90, .025, .195, .100, 1), (1.34, .75, .070, .150, .086, 1), (1.20, .61, .010, .090, .055, .8), (1.04, .495, -.05, .046, .033, 0), (1.02, .45, -.075, .048, .033, 0), (1.0, .385, -.055, .034, .028, 0), (.99, .25, -.03, .027, .023, 0), (.99, .145, -.018, .032, .028, 0), (.99, .085, .005, .027, .025, 0), (.99, .045, .022, .034, .031, 0), (.99, -.02, .035, .044, .040, 0)]
HEAD = [(0, 0, .170, .150), (.18, .02, .225, .190), (.42, 0, .195, .150), (.66, -.02, .140, .105), (.84, -.025, .110, .095), (.96, -.02, .095, .095), (1.03, -.035, .065, .070)]


class Hoofed(Beast):
    halfnormals, factor = True, (1.3, .9, .5)

    def torso(self, rows, k=.05, egg=.12, sub=3):
        """the rump: short and tucked up, so that the thighs carry it"""
        rows = [list(q) for q in rows]; p, s = rows[2][0], rows[2][1] / 1.245
        for i, lift in enumerate((.02, .06, .05)): rows[i][0] = p + (rows[i][0] - p) * .80; rows[i][2] += lift * s
        super().torso(rows, k, egg, sub)

    def under(self, f, top=False):
        """height of the skin on the middle line, seen from below or from above"""
        y = np.linspace(0, 3, 900); y = y[::-1] if top else y; d = self.vol.at(np.stack([y * 0, y, y * 0 + f], 1)); return y[int(np.argmax(d < 0))]

    def stand(self, l, ff, fh, x, bone, meat, soft=.08):
        """l: leg length against a red deer's; ff, fh: where the feet are; x: half the track"""
        for name, T, at in (('front', FRONT, ff), ('hind', HIND, fh)):
            self.limb(name, [(x * a, y * l, at + f * l, d * (meat * g + bone * (1 - g)), w * (meat * g + bone * (1 - g))) for a, y, f, d, w, g in T], soft * l)
        J = lambda T, at, i, y=None: (x * T[i][0], T[i][1] * l if y is None else y, at + T[i][2] * l)
        self.legs(([J(FRONT, ff, 0), J(FRONT, ff, 2), J(FRONT, ff, 5), (x, 0, ff + .02 * l)], (.075 * l, .040 * l)), ([J(HIND, fh, 0), (x * 1.34, .74 * l, fh + .13 * l), J(HIND, fh, 5), (x, 0, fh + .02 * l)], (.085 * l, .040 * l)), soft * l)
        self.l, self.feet = l, dict(legs=[1.02 * l, 1.04 * l], base=[ff + .02 * l, fh + .015 * l, x])

    def face(self, poll, down, length, rows=HEAD, wide=1., k=.03):
        """the head as a line from the poll to the lips, `down` radians below level"""
        self.poll, self.hl, self.dir, self.top = np.array(poll), length, np.array([-np.sin(down), np.cos(down)]), np.array([np.cos(down), np.sin(down)])
        self.limb('head', [(0, *self.hp(a, u), d * length, w * length * wide) for a, u, d, w in rows], k)

    def hp(self, a, u):
        """a place on the head, in head lengths: along, above -> y, f"""
        return tuple(self.poll + (self.dir * a + self.top * u) * self.hl)

    def h3(self, x, a, u): return (x * self.hl, *self.hp(a, u))

    def necks(self, rows, k, soft):
        self.limb('neck', [(0, *r) for r in rows], k); n = len(rows); m = rows[n // 2]; a = rows[0]
        self.chains['neck'] = [(1, (0, a[0] + .02, a[1] + .06), 0), (2, (0, m[0], m[1]), .95 * m[2]), (3, (0, *self.hp(.02, -.02)), .28 * self.hl * .5), (None, (0, *self.hp(1.02, -.05)), 0)]; self.soft['neck'] = soft

    def tail(self, pts, soft=.015):
        """two bones: root, middle, end"""
        a, b, c = pts; self.chains['tail'] = [(7, (0, *a), 0), (8, (0, *b), .3 * abs(a[0] - b[0]) + .01), (None, (0, *c), 0)]; self.soft['tail'] = soft

    def ears(self, lod, a, u, x, tip, wide, normal=(.5, 0, 1), cup=.03):
        X = []
        for q in (-1, 1):
            b = self.h3(q * x, a, u); X.append((*leaf_ear(b, (b[0] + q * tip[0], b[1] + tip[1], b[2] + tip[2]), wide, (q * normal[0], normal[1], normal[2]), cup, *((7, 7), (5, 3), (3, 3))[lod]), EAR, 6 if q > 0 else 5))
        self.bones = {5: self.h3(-x, a, u), 6: self.h3(x, a, u)}; return X

    def horns(self, lod, base, branches, scale=1., sides=(6, 4, 3), keep=(99, 5, 2), mat=HORN):
        """branches: lists of (out, up, forward, radius) from the base, right side"""
        X = []
        for q in (-1, 1):
            for i, B in enumerate(branches[:keep[lod]]):
                B = B if lod < 2 or len(B) < 4 else [B[0], *B[2:-1:2], B[-1]]; X.append((*tube([(q * (base[0] + x * scale), base[1] + y * scale, base[2] + f * scale, r * scale * (1, 1.1, 1.6)[lod]) for x, y, f, r in B], sides[lod]), mat, 3))
        return X

    def fringe(self, line, lod, width, bone='neck', seed=4, rough=.25, mat=MANE):
        """long hair hanging from the throat: (f, length)"""
        line = [(self.under(f) + .035, f, h + .035) for f, h in line]; L = spline(np.asarray(line, float), (4, 2, 1)[lod]); R = []; rng = np.random.default_rng(seed)
        for y, f, h in L:
            h *= 1 + rng.uniform(-rough, rough); c = np.array([0, y, f]); s = np.array([1., 0, 0]); dn = np.array([0, -1., -.12]); w = width * min(1, h / .03)
            R.append([c - s * w - dn * .03, c - s * w * .8 + dn * h * .5, c + dn * h, c + s * w * .8 + dn * h * .5, c + s * w - dn * .03])
        return (*loft(np.array(R)), mat, bone)

    # ---- the coat
    def places(self, P, n):
        """soft masks the coats are painted with"""
        y, f, x = P[:, 1], P[:, 2], np.abs(P[:, 0]); torso, neck, front, hind = self.part('torso', P), self.part_all('neck', P), self.part('front', P), self.part('hind', P); s = .03 * self.l + .01
        q = P[:, 1:] - self.poll; a, u = q @ self.dir / self.hl, q @ self.top / self.hl; head = self.part('head', P); nk = self.part('neck', P)
        return dict(y=y, f=f, x=x, a=a, u=u, neck=step(s, -s, neck - np.minimum(torso, np.minimum(front, hind))), head=step(.02, -.02, head - nk) * step(-.05, .12, a) * step(.03, -.01, neck - torso), up=n[:, 1], belly=step(-.25, -.85, n[:, 1]) * step(.55, .75, y / self.l) * (torso < np.minimum(neck, np.minimum(front, hind)) + .03), leg=step(.72, .50, y / self.l), low=y / self.l, big=fbm(P * 3 / self.l, 161), mid=fbm(P * 9 / self.l, 163), rump=f)

    hair = (.0052, 105., 10.)  # how deep, how fine, how long
    hoof = '2c2520'

    def paint(self, m, P, n): raise NotImplementedError

    def hide(self, P, n):
        m = self.places(P, n); c = self.paint(m, P, n); deep, fine, long_ = self.hair; along = self.flow(P); w = P + (np.stack([noise(P * 14, 171 + i) for i in range(3)], 1) - .5) * .012; fur = self.fur(w, along, 5, fine, long_); tufts = fbm(w * [1, 1, 1] * 40, 175)
        # features of every face: nostrils, lips, a dark rim round the eye
        X = m['x'] / self.hl; nose = np.exp(-(((X - self.nostril[0]) / .030) ** 2 + ((m['a'] - self.nostril[1]) / .035) ** 2 + ((m['u'] - self.nostril[2]) / .022) ** 2)); lips = np.exp(-((m['u'] - self.lip) / .010) ** 2) * step(.70, .80, m['a']); ring = np.exp(-(((m['a'] - self.eye[0]) / .085) ** 2 + ((m['u'] - self.eye[1]) / .060) ** 2)) * (X > .05)
        h = m['head']; c = c * (1 - .80 * np.clip(nose + .8 * lips, 0, 1) * h - .50 * ring * h)[:, None]; hoof = step(.062, .050, m['low']); c = mixc(c, lin(self.hoof) * (.8 + .4 * m['mid'])[:, None], hoof)
        c = c * (.66 + .68 * fur)[:, None] * (.78 + .44 * tufts)[:, None] * (.86 + .28 * m['mid'])[:, None]; bare = np.clip(hoof + h * step(.88, .95, m['a']), 0, 1); return c, (fur * deep + tufts * deep * .8) * (1 - .8 * bare), .80 - .10 * fur - .35 * h * step(.90, .97, m['a']) - .2 * hoof

    nostril, lip, eye = (.052, .965, .025), -.062, (.34, .075)
    ear_in, ear_out = 'b9a58c', '5e4a38'

    def ear_coat(self, q, P, n, c, h, r):
        inner = step(.1, .5, n[q, 2]); s = noise(P[q] * [160, 60, 160], 3); c[q] = mixc(lin(self.ear_out), lin(self.ear_in), inner) * (.65 + .7 * s)[:, None]; h[q] = s * .001; r[q] = .85

    def look(self, lod, r, out=.35): return self.eyes(*self.hp(*self.eye), r, lod, out)

    def fine(self, V):
        a = (V[:, 1:] - self.poll) @ self.dir / self.hl; return np.clip(.85 * step(-.15, .1, a) * (V[:, 1] > self.poll[0] - 1.3 * self.hl) * (V[:, 2] > self.poll[1] - .2 * self.hl) + .40 * step(.50, .42, V[:, 1] / self.l), 0, 1)

    def told(self, middle, height): self.info = dict(middle=(0, middle, 0), height=height, eye=[round(.17 * self.hl, 3), round(self.hp(*self.eye)[0], 3), -round(self.hp(*self.eye)[1], 3)], **self.feet)


STAG = [  # beam, brow, bez, trez, crown
    [(0, 0, 0, .026), (.05, .10, -.06, .022), (.16, .26, -.15, .019), (.27, .45, -.18, .017), (.32, .62, -.12, .015), (.31, .76, -.03, .010), (.28, .86, .02, .003)],
    [(.01, .03, 0, .015), (.05, .06, .11, .013), (.08, .15, .20, .003)], [(.22, .35, -.17, .013), (.29, .41, -.07, .011), (.31, .53, .0, .003)], [(.31, .62, -.12, .012), (.38, .74, -.17, .009), (.40, .84, -.17, .003)],
    [(.05, .10, -.06, .014), (.11, .15, .03, .011), (.13, .24, .10, .003)], [(.31, .73, -.05, .010), (.25, .83, -.04, .008), (.22, .91, .0, .003)]]


class Stag(Hoofed):
    name, h, tris, quality = 'stag', .0088, (4800, 1500, 340), 80

    def __init__(self):
        super().__init__()
        self.torso([(-.74, 1.12, .99, .05), (-.68, 1.205, .87, .150), (-.50, 1.245, .75, .220), (-.24, 1.205, .68, .240), (.05, 1.185, .63, .248), (.32, 1.235, .61, .228), (.50, 1.255, .66, .180), (.64, 1.17, .76, .130), (.72, 1.05, .86, .065)], .04)
        self.face((1.655, .905), .62, .43); self.necks([(.96, .44, .27, .135), (1.12, .62, .255, .130), (1.30, .755, .215, .115), (1.48, .85, .160, .092), (1.60, .90, .110, .070)], .10, .10)
        self.stand(1., .42, -.50, .096, 1.08, 1.04); self.tail([(1.14, -.70), (1.06, -.76), (.95, -.775)]); self.ears(2, .02, .06, .11, (.17, .06, -.02), .05); self.told(.95, 1.66)
        self.stuff = {HORN: ((.16, .095, .052), .62, .003), MANE: ((.050, .027, .015), .85, .006)}

    def extras(self, lod):
        X = self.look(lod, .019) + self.ears(lod, .02, .06, .11, (.17, .06, -.02), .050); X.append((*tube([(0, 1.17, -.66, .045), (0, 1.09, -.745, .040), (0, 1.0, -.775, .026), (0, .94, -.775, .006)], (6, 4, 3)[lod]), SKIN, 'tail')); X.append(self.fringe([(.60, .02), (.70, .06), (.78, .08), (.86, .07), (.93, .02)], lod, .060))
        b = self.h3(.10, .10, .17); return X + self.horns(lod, b, STAG, 1.02)

    def paint(self, m, P, n):
        red, grey, dark = lin('573a28'), lin('4b3d31'), lin('2b2019'); c = mixc(red, grey, np.clip(.25 + (m['big'] - .5) * 1.4 + .3 * m['leg'], 0, 1)); c = mixc(c, lin('7a583c'), .35 * step(.1, -.5, m['up'])); c = mixc(c, dark, .62 * m['neck'] * (1 - m['head']) * step(1.7, .9, m['y']))
        back = step(.75, .98, m['up']) * (m['y'] > .9) * (1 - m['neck']); c = mixc(c, dark, .45 * back * step(.05, .0, m['x'])); c = mixc(c, lin('4a382b'), .55 * m['belly']); rump = np.exp(-(((m['y'] - 1.06) / .15) ** 2 + (m['x'] / .13) ** 2)) * step(-.60, -.70, m['f']); c = mixc(c, lin('b59b74'), rump * .9)
        c = mixc(c, lin('5a4839'), .7 * m['head']); c = mixc(c, lin('3b2f27'), .55 * m['leg']); c = mixc(c, lin('201a17'), m['head'] * step(.90, .955, m['a']) * step(-.055, -.03, m['u'])); return mixc(c, lin('b5a48e'), .75 * m['head'] * step(-.07, -.10, m['u']) * step(.6, .8, m['a']))


class Hind(Stag):
    name, tris = 'hind', (4300, 1300, 300)

    def __init__(self):
        Beast.__init__(self)
        self.torso([(-.70, 1.03, .92, .05), (-.64, 1.115, .81, .140), (-.47, 1.150, .70, .200), (-.22, 1.115, .64, .220), (.05, 1.095, .60, .225), (.30, 1.130, .60, .195), (.46, 1.135, .65, .145), (.58, 1.06, .73, .100), (.65, .97, .81, .05)], .04)
        self.face((1.585, .81), .56, .40, wide=.92); self.necks([(.90, .42, .205, .105), (1.05, .57, .170, .085), (1.24, .68, .125, .068), (1.42, .76, .095, .058), (1.54, .80, .080, .052)], .08, .08)
        self.stand(.94, .39, -.47, .088, .94, .92); self.tail([(1.05, -.66), (.98, -.71), (.88, -.725)]); self.ears(2, .02, .06, .11, (.17, .08, -.02), .052); self.told(.88, 1.6); self.stuff = {}

    def extras(self, lod):
        X = self.look(lod, .018) + self.ears(lod, .02, .06, .11, (.165, .085, -.02), .050); X.append((*tube([(0, 1.08, -.62, .042), (0, 1.0, -.70, .036), (0, .92, -.725, .022), (0, .87, -.725, .006)], (6, 4, 3)[lod]), SKIN, 'tail')); return X

    def paint(self, m, P, n):
        c = Stag.paint(self, dict(m, neck=m['neck'] * .35), P, n); return c * 1.12


REIN = [[(0, 0, 0, .020), (.04, .08, -.08, .019), (.12, .20, -.24, .017), (.22, .38, -.36, .016), (.28, .60, -.36, .014), (.27, .80, -.26, .012), (.22, .93, -.12, .009), (.19, 1.0, -.02, .003)],
    [(0, .04, .0, .014), (-.02, .07, .12, .014), (-.035, .11, .24, .018), (-.035, .18, .31, .004)], [(.02, .07, -.05, .013), (.10, .16, .07, .012), (.15, .26, .16, .012), (.16, .37, .20, .003)], [(.27, .74, -.30, .011), (.32, .88, -.34, .008), (.33, .98, -.35, .002)], [(.20, .33, -.33, .012), (.24, .43, -.46, .008), (.25, .52, -.52, .002)],
    [(.25, .88, -.19, .009), (.26, 1.0, -.20, .007), (.25, 1.09, -.19, .002)], [(.15, .26, .16, .010), (.19, .32, .25, .008), (.20, .40, .29, .002)]]


class Reindeer(Hoofed):
    name, h, tris, quality = 'reindeer', .0085, (4800, 1500, 340), 80

    def __init__(self):
        super().__init__()
        self.torso([(-.72, .99, .87, .05), (-.66, 1.07, .76, .160), (-.48, 1.105, .62, .235), (-.22, 1.085, .55, .260), (.06, 1.085, .52, .265), (.30, 1.115, .52, .240), (.47, 1.10, .57, .190), (.60, 1.01, .64, .135), (.67, .90, .73, .06)], .045)
        self.face((1.165, .955), .50, .40, [(0, 0, .165, .150), (.18, .02, .215, .190), (.42, 0, .190, .150), (.66, -.012, .150, .115), (.84, -.012, .132, .118), (.97, -.02, .110, .112), (1.04, -.035, .070, .075)]); self.necks([(.86, .43, .245, .140), (.93, .60, .230, .135), (1.01, .75, .195, .115), (1.09, .87, .150, .092), (1.13, .94, .112, .074)], .10, .09)
        self.stand(.86, .41, -.48, .100, 1.12, .98); self.tail([(1.01, -.68), (.95, -.73), (.86, -.745)]); self.ears(2, .04, .08, .12, (.13, .035, -.02), .045); self.told(.82, 1.12)
        self.stuff = {HORN: ((.20, .135, .085), .62, .003), MANE: ((.52, .47, .40), .9, .006)}

    def extras(self, lod):
        X = self.look(lod, .018) + self.ears(lod, .04, .08, .12, (.13, .035, -.02), .042); X.append((*tube([(0, 1.03, -.64, .045), (0, .97, -.715, .042), (0, .89, -.745, .028), (0, .84, -.745, .006)], (6, 4, 3)[lod]), SKIN, 'tail')); X.append(self.fringe([(.56, .03), (.64, .11), (.74, .15), (.84, .14), (.92, .10), (.98, .03)], lod, .070, rough=.16))
        b = self.h3(.10, .12, .16); return X + self.horns(lod, b, REIN, .84, keep=(99, 5, 3))

    hoof, hair = '221d1a', (.0065, 90., 8.); ear_in, ear_out = 'c9bda9', '7a695a'

    def paint(self, m, P, n):
        c = mixc(lin('6b5848'), lin('8a7867'), np.clip(m['big'] * 1.5 - .3, 0, 1)); c = mixc(c, lin('4c3d32'), .55 * step(.0, -.5, m['up']) * step(.62, .72, m['low']) * (1 - m['neck'])); light = lin('d3cabd') * (.85 + .3 * m['mid'])[:, None]
        c = mixc(c, light, m['neck'] * (1 - m['head']) * step(.10, .30, m['f'] + (m['mid'] - .5) * .2) * .92); c = mixc(c, light, .9 * m['belly']); shoulder = np.exp(-(((m['f'] - .26) / .16) ** 2 + ((m['y'] - .90) / .20) ** 2)); c = mixc(c, light, .42 * shoulder)
        rump = np.exp(-(((m['y'] - .93) / .17) ** 2 + (m['x'] / .15) ** 2)) * step(-.56, -.66, m['f']); c = mixc(c, light, rump); c = mixc(c, lin('463a31'), .75 * m['leg'] * (1 - .8 * step(.16, .11, m['low'])) * (1 - m['neck'])); c = mixc(c, light, .55 * step(.13, .10, m['low']) * step(.06, .075, m['low']))
        c = mixc(c, lin('54453a'), .88 * m['head'] * step(1.0, .85, m['a'])); return mixc(c, lin('c5baaa'), m['head'] * step(.80, .93, m['a']) * .85)


class Moose(Hoofed):
    name, h, tris, quality = 'moose', .0135, (5000, 1500, 340), 80
    BULL = [(0, 0, .150, .125), (.15, .02, .190, .160), (.36, 0, .160, .120), (.58, -.005, .130, .098), (.78, .0, .145, .118), (.92, -.02, .142, .122), (1.03, -.06, .095, .092)]

    def __init__(self):
        super().__init__()
        self.torso([(-.98, 1.60, 1.42, .07), (-.90, 1.72, 1.26, .20), (-.66, 1.81, 1.15, .285), (-.30, 1.80, 1.09, .320), (.06, 1.89, 1.04, .335), (.38, 2.03, 1.02, .305), (.60, 2.03, 1.08, .235), (.78, 1.87, 1.18, .170), (.88, 1.70, 1.32, .08)], .06)
        self.face((1.845, 1.26), .50, .74, self.BULL, k=.05); self.necks([(1.52, .60, .385, .185), (1.62, .84, .330, .165), (1.71, 1.04, .260, .135), (1.79, 1.18, .195, .108)], .14, .13)
        self.stand(1.52, .56, -.66, .150, 1.38, 1.44); self.tail([(1.62, -.96), (1.55, -1.02), (1.44, -1.03)]); self.ears(2, .02, .08, .12, (.19, .15, -.04), .075); self.told(1.4, 1.95)
        self.stuff = {HORN: ((.25, .165, .095), .6, .004), MANE: ((.022, .015, .011), .85, .010)}

    def extras(self, lod):
        X = self.look(lod, .024) + self.ears(lod, .02, .08, .12, (.17, .17, -.05), .070); X.append((*tube([(0, 1.65, -.92, .06), (0, 1.56, -1.01, .05), (0, 1.46, -1.035, .035), (0, 1.40, -1.035, .008)], (6, 4, 3)[lod]), SKIN, 'tail'))
        y, f = self.hp(.22, -.17); X.append((*tube([(0, y + .06, f, .060), (0, y - .06, f - .01, .055), (0, y - .15, f - .02, .040), (0, y - .24, f - .02, .008)], (6, 4, 3)[lod]), MANE, 3))
        b = self.h3(.10, .10, .13); X += self.horns(lod, b, [[(0, 0, 0, .034), (.10, .02, .0, .030), (.22, .05, .01, .034)], [(.20, .05, .02, .024), (.30, .06, .16, .018), (.32, .14, .28, .005)], [(.20, .05, .0, .024), (.38, .06, .12, .018), (.44, .15, .22, .005)]], keep=(99, 3, 1))
        # the shovel: a hollow plate that fans out from the end of the beam, its rim cut into points
        rows, cols = ((6, 17), (4, 9), (2, 5))[lod]
        for q in (-1, 1):
            fr, bk = np.zeros((rows, cols, 3)), np.zeros((rows, cols, 3))
            for j in range(cols):
                t = j / (cols - 1); w = -.55 + 2.05 * t; reach = .36 + .17 * np.sin(np.pi * min(1, t * .9 + .12)); tooth = (.085 if j % 2 == 0 else -.01) if lod < 2 else .03
                d = np.array([.74 + .12 * np.cos(w), .34 + .24 * t, 0]) * np.cos(w * .72) + np.array([.05, .10, -1.]) * np.sin(w * .85); d /= np.linalg.norm(d)
                for i in range(rows):
                    s = i / (rows - 1); r = .03 + reach * s + tooth * (i == rows - 1); p = np.array([b[0] + .20, b[1] + .055, b[2] + .0]) + d * r + np.array([0, .16 * s * s, 0]); th = .012 * (1 - s) + (.008 if 0 < j < cols - 1 and s < 1 else 0); nn = np.array([-.55, .80, .1]); fr[i, j], bk[i, j] = (p + nn * th) * [q, 1, 1], (p - nn * th) * [q, 1, 1]
            X.append((*sheet(fr, bk), HORN, 3))
        return X

    hair, hoof = (.0085, 70., 6.), '1d1815'; ear_in, ear_out = '9c8b78', '3b2d23'; nostril, eye = (.075, .955, .005), (.30, .085)

    def paint(self, m, P, n):
        c = mixc(lin('35271e'), lin('58422f'), np.clip(m['big'] * 1.4 - .35 + .35 * step(.2, .9, m['up']), 0, 1)); c = mixc(c, lin('241a14'), .5 * m['belly']); shin = step(.74, .54, m['low'] + (m['mid'] - .5) * .12) * (1 - m['neck']); c = mixc(c, lin('a0968a') * (.8 + .4 * m['mid'])[:, None], .82 * shin); return mixc(c, lin('77675a'), .55 * m['head'] * step(.55, .95, m['a']))


class Cow(Hoofed):
    name, h, tris, quality = 'cow', .0115, (5000, 1500, 340), 80
    BOX = [(0, 0, .170, .205), (.16, .02, .220, .220), (.40, 0, .190, .165), (.64, -.01, .158, .130), (.84, -.01, .150, .145), (.97, -.01, .125, .142), (1.04, -.03, .080, .095)]

    def __init__(self):
        super().__init__()
        self.torso([(-.94, 1.24, 1.08, .07), (-.88, 1.345, .90, .235), (-.64, 1.385, .74, .320), (-.26, 1.335, .655, .362), (.14, 1.335, .625, .368), (.46, 1.375, .615, .312), (.68, 1.345, .65, .235), (.82, 1.22, .70, .155), (.90, 1.06, .82, .07)], .05)
        self.face((1.365, 1.13), .80, .53, self.BOX, k=.04); self.necks([(1.00, .62, .335, .160), (1.09, .82, .285, .135), (1.20, .98, .225, .115), (1.30, 1.09, .172, .100)], .12, .11)
        self.stand(.86, .53, -.64, .175, 1.42, 1.42); self.lump('torso', (.19, 1.30, -.52), (.08, .06, .12), 0, .10); self.lump('torso', (.065, .64, -.42), (.110, .120, .18), 0, .07); self.lump('torso', (.07, .52, -.36), (.018, .045, .018), 0, .03); self.lump('torso', (.07, .52, -.48), (.018, .045, .018), 0, .03)
        self.tail([(1.28, -.93), (.98, -.985), (.46, -.985)]); self.ears(2, .07, .06, .19, (.19, .0, -.03), .06); self.told(1.0, 1.42)
        self.stuff = {HORN: ((.52, .46, .36), .45, .0005), TUFT: ((.16, .10, .06), .85, .006), MANE: ((.10, .045, .02), .6, 0), TUSK: ((.62, .40, .12), .34, 0, .10)}

    def extras(self, lod):
        X = self.look(lod, .025) + self.ears(lod, .07, .06, .19, (.19, .0, -.03), .058); X += self.horns(lod, self.h3(.17, -.02, .11), [[(-.02, 0, 0, .032), (.07, .015, .015, .029), (.14, .055, .045, .023), (.175, .12, .07, .014), (.175, .175, .075, .003)]], keep=(1, 1, 1))
        X.append((*tube([(0, 1.30, -.88, .05), (0, 1.20, -.965, .034), (0, .92, -.99, .024), (0, .62, -.985, .020)], (6, 4, 3)[lod]), SKIN, 'tail')); X.append((*tube([(0, .68, -.985, .020), (.005, .54, -.985, .042), (0, .40, -.985, .036), (0, .28, -.98, .006)], (7, 4, 3)[lod]), TUFT, 'tail'))
        # the bell on its strap: a ring round the neck where it is thin, hanging a little
        a, b = np.array([1.205, .985]), np.array([.55, .835]) / np.hypot(.55, .835); down = np.array([-b[1], b[0]]); N = (16, 10, 6)[lod]; ring = []
        for i in range(N + 1):
            w = 2 * np.pi * i / N; o, d = np.sin(w), np.cos(w); r = .02; x = 0
            p = lambda r: (r * .62 * o, *(a + down * r * d))
            while r < .5 and self.vol.at(np.array([p(r)]))[0] < .004: r += .004
            r += .006 + .03 * max(0, d); ring.append((*p(r), .024 if lod else .010, .030))
        X.append((*tube(ring, (6, 4, 3)[lod], caps=False), MANE, 'neck')); low = max(ring, key=lambda p: (p[1] - a[0]) * down[0] + (p[2] - a[1]) * down[1]); y, f = low[1] - .01, low[2]
        X.append((*tube([(0, y, f, .030), (0, y - .03, f, .055), (0, y - .10, f, .066), (0, y - .165, f, .084), (0, y - .17, f, .070)][:: (1, 1, 2)[lod]], (12, 7, 4)[lod]), TUSK, 2)); return X

    hair, hoof = (.0030, 120., 12.), '4d443c'; ear_in, ear_out = 'b3a28c', '4e3a2d'; nostril, eye = (.085, .975, .025), (.33, .070)

    def paint(self, m, P, n):
        c = mixc(lin('5e4433'), lin('7f6450'), np.clip(m['big'] * 1.6 - .5 + .2 * step(.2, .9, m['up']), 0, 1)); c = mixc(c, lin('3f2d22'), np.clip(.55 * m['neck'] * step(1.3, .8, m['y']) + .35 * m['leg'] * step(.2, .5, m['low']), 0, 1)); c = mixc(c, lin('a08a70'), .65 * m['belly'])
        ud = np.exp(-(((m['f'] + .42) / .20) ** 2 + ((m['y'] - .55) / .12) ** 2 + (m['x'] / .16) ** 2)); c = mixc(c, lin('cf9f86'), np.clip(ud * 1.4, 0, 1)); h = m['head']; c = mixc(c, lin('412d22'), .5 * h * step(.05, .3, m['a'])); c = mixc(c, lin('b3a48e'), .85 * h * step(.68, .86, m['a'])); c = mixc(c, lin('a89078'), .5 * h * np.exp(-(((m['a'] - .33) / .13) ** 2 + ((m['u'] - .07) / .09) ** 2)))
        return mixc(c, lin('2a2422'), h * step(.90, .94, m['a']) * step(-.075, -.05, m['u']))


def arc_horn(n, r, a0, a1, out, thick, ridges):
    """a curved horn: turns back in an arc of radius r"""
    B = []
    for i in range(n):
        t = i / (n - 1); a = a0 + (a1 - a0) * t; B.append((out * t ** 1.4, r * (np.sin(a) - np.sin(a0)), r * (np.cos(a) - np.cos(a0)), thick * (1 - t * .85) * (1 + ridges * (.5 if i % 2 else -.5)) if t < 1 else .004))
    return B


class Ibex(Hoofed):
    name, h, tris, quality = 'ibex', .0068, (4600, 1400, 320), 78

    def __init__(self):
        super().__init__()
        self.torso([(-.60, .80, .70, .045), (-.55, .875, .60, .140), (-.38, .905, .48, .200), (-.10, .875, .42, .225), (.16, .875, .40, .215), (.34, .905, .43, .175), (.46, .85, .50, .120), (.53, .76, .58, .055)], .035)
        self.face((1.085, .645), .60, .30); self.necks([(.70, .33, .200, .110), (.80, .46, .180, .098), (.92, .555, .150, .082), (1.03, .615, .108, .064)], .075, .07)
        self.stand(.665, .33, -.40, .098, 1.06, .84); self.tail([(.83, -.565), (.80, -.62), (.74, -.64)]); self.ears(2, .02, .04, .14, (.09, .02, -.02), .028); self.told(.62, 1.0)
        self.stuff = {HORN: ((.060, .048, .038), .55, .002), MANE: ((.09, .06, .04), .85, .005)}

    def extras(self, lod):
        X = self.look(lod, .0135) + self.ears(lod, .02, .04, .14, (.09, .02, -.02), .028); X.append((*tube([(0, .84, -.55, .032), (0, .81, -.61, .026), (0, .74, -.64, .008)], (6, 4, 3)[lod]), TUFT, 'tail')); y, f = self.hp(.74, -.15); X.append((*tube([(0, y + .035, f, .020), (0, y - .02, f - .005, .018), (0, y - .065, f - .01, .003)], (5, 4, 3)[lod]), MANE, 3))
        n = (23, 9, 5)[lod]; return X + self.horns(lod, self.h3(.08, .10, .14), [arc_horn(n, .41, .50, 2.75, .20, .037, .30 if lod == 0 else 0)], keep=(1, 1, 1), sides=(7, 4, 3))

    hair, hoof = (.0040, 125., 12.), '2a231e'; ear_in, ear_out = 'b3a48e', '64503e'; stuff_tail = None

    def paint(self, m, P, n):
        c = mixc(lin('4a3d31'), lin('625444'), np.clip(m['big'] * 1.6 - .4, 0, 1)); flank = np.exp(-((m['y'] - .52) / .06) ** 2) * (1 - m['neck']) * step(.36, .20, np.abs(m['f'] + .02)); c = mixc(c, lin('3e3128'), .7 * flank); c = mixc(c, lin('d2c6b2'), .9 * m['belly']); c = mixc(c, lin('3a2d24'), .78 * m['leg'] * (1 - m['neck'])); c = mixc(c, lin('4a3a2e'), .5 * step(.8, .98, m['up']) * step(.05, .02, m['x']) * (m['y'] > .7) * (1 - m['neck'])); return mixc(c, lin('8b7863'), .6 * m['head'])


class Sheep(Hoofed):
    name, h, tris, quality = 'sheep', .0062, (4600, 1300, 300), 78

    def __init__(self):
        super().__init__()
        self.torso([(-.49, .64, .46, .10), (-.44, .745, .32, .20), (-.31, .800, .250, .262), (-.10, .795, .235, .292), (.09, .775, .235, .280), (.26, .775, .265, .228), (.37, .74, .34, .160), (.43, .65, .44, .08)], .05)
        self.face((.865, .525), .66, .285, wide=1.08); self.necks([(.62, .29, .195, .145), (.70, .385, .165, .122), (.78, .46, .125, .092), (.84, .505, .084, .064)], .06, .06)
        self.stand(.55, .235, -.30, .105, .86, .60, .06); self.tail([(.68, -.47), (.56, -.505), (.42, -.505)]); self.ears(2, .02, .02, .16, (.085, -.015, -.015), .026); self.told(.50, .84)
        self.stuff = {HORN: ((.40, .33, .23), .6, .001), MANE: ((.45, .40, .32), .9, .004)}
        self.noise = lambda x, y, f: self.wool_lump(np.stack([x, y, f], 1))

    def woolly(self, P):
        """1 where the fleece is: not on the face, not on the legs"""
        a = (P[:, 1:] - self.poll) @ self.dir / self.hl; return step(.215, .25, P[:, 1]) * (1 - step(-.02, .10, a) * step(.034, .016, self.part('head', P)) * (P[:, 2] > .42))

    def wool_lump(self, P):
        a, b = cells(P / [.075, .105, .075], 191); return -(.5 - np.clip(a, 0, .9)) * .030 * self.woolly(P) + (fbm(P * 7, 193) - .5) * .040 * self.woolly(P)

    def extras(self, lod):
        X = self.look(lod, .0125) + self.ears(lod, .02, .02, .16, (.085, -.015, -.015), .026); X.append((*tube([(0, .70, -.42, .055), (0, .61, -.495, .050), (0, .48, -.51, .042), (0, .37, -.505, .010)], (6, 4, 3)[lod]), MANE, 'tail')); n = (13, 7, 4)[lod]; B = []
        for i in range(n):
            t = i / (n - 1); a = 1.2 + 4.9 * t; r = .066 * (1 + .25 * t); B.append((.012 + .095 * t ** .7, .0 + r * (np.sin(a) - np.sin(1.2)) - .01 * t, r * (np.cos(a) - np.cos(1.2)) - .005, .022 * (1 - t * .8)))
        return X + self.horns(lod, self.h3(.11, .06, .14), [B], keep=(1, 1, 1), sides=(7, 4, 3))

    hair, hoof = (.0020, 150., 14.), '1f1a17'; ear_in, ear_out = '3a302b', '1d1917'

    def paint(self, m, P, n):
        w = self.woolly(P); a, b = cells((P + (np.stack([noise(P * 25, 205 + i) for i in range(3)], 1) - .5) * .03) / [.040, .075, .040], 195); lock = np.clip(a * 1.3, 0, 1); wool = mixc(lin('b5ad9e'), lin('877c69'), np.clip(lock * 1.05 + (m['big'] - .5) * 1.1 - .05, 0, 1)); wool = mixc(wool, lin('62564a'), .55 * step(.36, .22, m['y']) + .2 * m['belly'])
        spots = step(.50, .60, fbm(P * [13, 13, 13], 197)); dark = lin('1b1715') * (.8 + .5 * m['mid'])[:, None]; pale = lin('c9beb0'); c = mixc(dark, pale, spots * np.where(m['neck'] > .5, .75 * step(.55, .8, m['a']), .65)); c = mixc(c, pale, .75 * m['head'] * step(.86, .96, m['a'])); return mixc(c, wool, w)

    def hide(self, P, n):
        c, h, r = Hoofed.hide(self, P, n); w = self.woolly(P); a, b = cells(P / [.018, .028, .018], 199); curl = fbm(P * 90, 201); return c * (1 - .25 * w * np.clip(a, 0, 1))[:, None], h * (1 - w) + w * (.010 * curl - .006 * a), r * (1 - w) + .92 * w

    def fine(self, V): return np.clip(Hoofed.fine(self, V) + .30 * step(.24, .20, V[:, 1]), 0, .95)


class Swan(Beast):
    """floats: the water stands at height 0. Whooper: straight neck, yellow and black bill"""
    name, h, tris, quality, tex, floor = 'swan', .0062, (3000, 900, 260), 84, 512, False

    def __init__(self):
        super().__init__()
        self.torso([(-.66, .235, .175, .02), (-.56, .270, .06, .095), (-.34, .345, -.06, .195), (-.04, .370, -.11, .235), (.20, .330, -.10, .205), (.35, .245, -.05, .130), (.42, .165, .01, .06)], .06)
        self.limb('neck', [(0, .13, .29, .110, .100), (0, .24, .385, .078, .068), (0, .37, .425, .056, .050), (0, .54, .430, .046, .042), (0, .70, .432, .041, .038), (0, .80, .450, .041, .037)], .07)
        self.limb('head', [(0, .835, .462, .042, .036), (0, .845, .500, .050, .040), (0, .832, .545, .044, .035), (0, .812, .590, .030, .025), (0, .794, .635, .020, .021), (0, .782, .675, .012, .019), (0, .777, .692, .007, .012)], .02)
        self.lump('torso', (.135, .285, -.16), (.090, .105, .37), .10, .05); self.lump('torso', (.045, .285, -.52), (.055, .028, .20), .10, .04)
        self.chains['neck'] = [(1, (0, .20, .33), 0), (2, (0, .44, .428), .06), (3, (0, .80, .445), .03), (None, (0, .78, .69), 0)]; self.soft['neck'] = .06; self.info = dict(middle=(0, .15, 0), height=.88, legs=[.3, .3], eye=[.035, .848, -.515], base=[.1, -.1, .05]); self.stuff = {}

    def extras(self, lod): return self.eyes(.850, .520, .0075, lod, .4)
    def fine(self, V): return .9 * step(.55, .75, V[:, 1])
    factor = (1.6, 1.0, .5)

    def hide(self, P, n):
        x, y, f = np.abs(P[:, 0]), P[:, 1], P[:, 2]; back = step(.16, .24, y) * step(.30, .22, f) * (y < .5); w = P + (np.stack([noise(P * 9, 211 + i) for i in range(3)], 1) - .5) * .03; a, b = cells(w / [.05, .05, .11], 213); feather = back * step(0, .16, b - a); down = fbm(P * [60, 60, 30], 215)
        c = np.tile(lin('e9e9e4'), (len(P), 1)) * (.86 + .16 * down)[:, None]; c = c * (1 - .16 * back * (1 - feather) - .10 * back * a)[:, None]; c = mixc(c, lin('d9c9a4'), .35 * step(.45, .8, y)); c = mixc(c, lin('b9b7ae'), .35 * step(.06, .0, y))
        bill = step(.545, .560, f + (.832 - y) * .25) * (y > .7); black = step(.612, .628, f + (y - .80) * .9 + x * .2); c = mixc(c, mixc(lin('dba516'), lin('171615'), black), bill); lore = np.exp(-(((f - .545) / .022) ** 2 + ((y - .835) / .014) ** 2)); c = mixc(c, lin('dba516'), np.clip(lore * 1.2, 0, 1) * (1 - bill)); return c, (.0025 * feather * (1 - a) + .0012 * down) * (1 - bill), .74 - .40 * bill


ALL = [Sheep, Stag, Hind, Reindeer, Moose, Swan, Cow, Ibex]
