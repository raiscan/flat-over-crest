"""Paint every picture of the Bull with PIL (plain python3). Usage: python3 textures.py [name ...]"""
import os, sys, math, json, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.insert(1, os.path.join(HERE, '..', 'cockpit'))
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops, ImageOps
import layout as LY, design as D
import paint as CP
OUT = HERE + '/out/tex/'; os.makedirs(OUT, exist_ok=True); WORK = HERE + '/work/'
F_XB, F_CB, F_CS, F_SER, F_SERD = ['/usr/share/fonts/' + f for f in ('TTF/FiraSans-ExtraBold.ttf', 'TTF/FiraSansCondensed-ExtraBold.ttf', 'TTF/FiraSansCondensed-SemiBold.ttf', 'noto/NotoSerif-Black.ttf', 'noto/NotoSerif-Bold.ttf')]
N = 4096; PPM = N * LY.S
CREAM, INK, BRASSC = (240, 226, 190), (24, 20, 18), (206, 164, 84)


# ------------------------------------------------------------------ tools (from art/car_k)
def font(name, size): return ImageFont.truetype(name, max(4, int(size)))
def clamp(v): return max(0, min(255, int(round(v))))
def ss(a, b, x): t = max(0.0, min(1.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def lerp(a, b, t): return tuple(clamp(p + (q - p) * t) for p, q in zip(a, b))
def ramp(tab, x):
    if x <= tab[0][0]: return tab[0][1]
    for (a, c0), (b, c1) in zip(tab, tab[1:]):
        if x <= b: return lerp(c0, c1, (x - a) / (b - a))
    return tab[-1][1]
def grey(im): return Image.merge('RGB', (im, im, im))


def text(txt, h, fill, fnt=F_XB, track=0, wide=1.0):
    """lettering cropped to its ink, h pixels high, optionally stretched"""
    f = font(fnt, h * 1.6); d0 = ImageDraw.Draw(Image.new('L', (8, 8))); bb = d0.textbbox((0, 0), txt, font=f); w = sum(d0.textlength(c, font=f) + track for c in txt) if track else bb[2]; m = Image.new('L', (int(w) + 40, bb[3] + 40), 0); d = ImageDraw.Draw(m)
    if track:
        x = 10
        for c in txt: d.text((x, 10), c, font=f, fill=255); x += d0.textlength(c, font=f) + track
    else: d.text((10, 10), txt, font=f, fill=255)
    m = m.crop(m.getbbox()); m = m.resize((max(1, round(m.width * h / m.height * wide)), max(1, round(h))), Image.LANCZOS); im = Image.new('RGBA', m.size, tuple(fill[:3]) + (0,)); im.putalpha(m); return im


def rnd_field(w, h, cell, seed, cy=None):
    cy = cy or cell; a, b = max(2, math.ceil(w / cell) + 3), max(2, math.ceil(h / cy) + 3); im = Image.frombytes('L', (a, b), random.Random(seed).randbytes(a * b)); im = im.resize((int(a * cell), int(b * cy)), Image.BICUBIC); return im.crop((int(cell), int(cy), int(cell) + w, int(cy) + h))
def cloud(w, h, cells, seed, stretch=1.0):
    out = None
    for k, c in enumerate(cells): f = rnd_field(w, h, c * stretch, seed * 31 + k, c); out = f if out is None else Image.blend(out, f, 1.0 / (1.6 ** k + 1.0))
    return ImageOps.autocontrast(out, cutoff=0.5)
def lev(im, lo, hi): return im.point([clamp(255 * (v - lo) / max(1e-6, hi - lo)) for v in range(256)])
def gain(im, a, b): return im.point([clamp(a + (b - a) * v / 255) for v in range(256)])
def tile(im):
    """make a picture repeat: cross-fade with itself moved by half"""
    w, h = im.size; o = ImageChops.offset(im, w // 2, h // 2); m = Image.new('L', (64, 64)); m.putdata([clamp(255 * ss(.0, .26, min(x, 63 - x, y, 63 - y) / 63)) for y in range(64) for x in range(64)]); return Image.composite(im, o, m.resize((w, h), Image.BICUBIC))
def normal(h, strength=2.0, wrap=False):
    """height picture -> tangent normals (green up)"""
    f = lambda dx, dy: ImageChops.offset(h, dx, dy); gx = ImageChops.subtract(f(1, 0), f(-1, 0), 1.0 / strength, 128); gy = ImageChops.subtract(f(0, -1), f(0, 1), 1.0 / strength, 128); return Image.merge('RGB', (gx, gy, Image.new('L', h.size, 255)))
def save(im, name, q=88): im.save(OUT + name, quality=q, **(dict(method=6) if name.endswith('webp') else dict(subsampling=0, optimize=True)))
def PX(m): return m[0] * N, (1 - m[1]) * N                                     # atlas uv -> pixels


# ------------------------------------------------------------------ flames

def flames(tongues, lo, hi, front, deep=.050):
    """outline of flames that begin at `front` and lick towards smaller a: tongues = (where the root lies, where the tip, how far back, how much it swings), in order from lo to hi. Every tongue swells behind its root and curls into a sharp tip; the bays between them are round. Points (a, across)"""
    n = len(tongues); g = [lo] + [(tongues[i][0] + tongues[i + 1][0]) / 2 for i in range(n - 1)] + [hi]; P = [(front + .02, lo), (front - deep * .4, lo)]; sides = []
    for i, (c, tip, back, swing) in enumerate(tongues):
        w = g[i + 1] - g[i]; bay = [w * .21 if 0 < k < n else 0 for k in (i, i + 1)]; e0, e1 = g[i] + bay[0], g[i + 1] - bay[1]; a0 = front - deep - .5 * w; L = a0 - back; one = []
        for k in range(41):
            t = k / 40; mid = (e0 + e1) / 2 + (tip - (e0 + e1) / 2) * ss(.10, 1, t) + swing * math.sin(2 * math.pi * t ** .92) * ss(0, .16, t) * (1 - t) ** .35; half = (e1 - e0) / 2 * ((1 - t) ** .92 * (1 + .52 * math.sin(math.pi * min(1, t * 1.5)) ** 2)); one.append((a0 - L * t, mid - half, mid + half))
        sides.append(one)
    for i, one in enumerate(sides):
        P += [(a, x) for a, x, _ in one] + [(a, x) for a, _, x in one[::-1]]
        if i < n - 1:
            (a0, _, x0), (a1, x1, _) = one[0], sides[i + 1][0]; m, r = (x0 + x1) / 2, (x1 - x0) / 2; am = (a0 + a1) / 2
            for k in range(1, 16): f = math.pi * k / 16; P.append((a0 + (a1 - a0) * k / 16 + math.sin(f) * r * 1.25, m - r * math.cos(f)))
    return [(a, min(hi, max(lo, x))) for a, x in P] + [(front - deep * .4, hi), (front + .02, hi)]


def flame_sets():
    """outlines in atlas uv, with the place where the tongues begin and end (for the change of colour)"""
    out = []; f = D.BON_Y1; half = [(.058, .030, .700, .017), (.160, .176, .870, .019), (.242, .222, .500, .008), (.322, .326, 1.070, .006), (.388, .400, .640, .006)]
    P = flames([(-c, -t, a, -s) for c, t, a, s in half[::-1]] + half, -.415, .415, f); out.append(([LY.bonnet(a, c) for a, c in P], LY.bonnet(f - .06, 0), LY.bonnet(.60, 0)))
    T = [(.545, .528, .72, .020), (.660, .690, .96, .024), (.780, .758, .66, .022), (.893, .912, .90, .020)]
    for s in (1, -1): Q = flames([(c, t, -b, w) for c, t, b, w in T] if s > 0 else [(-c, -t, -b, -w) for c, t, b, w in T[::-1]], *((.490, .950) if s > 0 else (-.950, -.490)), 0); out.append(([LY.guard(s, -a, x) for a, x in Q], LY.guard(s, .06, s * .7), LY.guard(s, .86, s * .7)))
    return out


def livery_mask():
    q = 2; n = N * q; im = Image.new('RGB', (n, n), (255, 0, 0)); d = ImageDraw.Draw(im); M = lambda uv: (uv[0] * n, (1 - uv[1]) * n)
    for k, c in ((LY.W2, (0, 255, 0)), (LY.W3, (0, 0, 255))): x, y, w, h = [v * LY.S * n for v in k]; d.rectangle([x, n - y - h, x + w, n - y], fill=c)
    im = im.resize((N, N), Image.LANCZOS)
    for P, a, b in flame_sets():                                             # third colour at the root, second at the tips
        P = [M(p) for p in P]; x0, y0, x1, y1 = int(min(p[0] for p in P)) - 8, int(min(p[1] for p in P)) - 8, int(max(p[0] for p in P)) + 8, int(max(p[1] for p in P)) + 8; m = Image.new('L', (x1 - x0, y1 - y0), 0); ImageDraw.Draw(m).polygon([(x - x0, y - y0) for x, y in P], fill=255); m = m.resize((m.width // q, m.height // q), Image.LANCZOS); w, h = m.size; ua, ub = a[0] * N - x0 / q, b[0] * N - x0 / q
        g = Image.new('L', (w, 1)); g.putdata([clamp(255 * ss(.12, .72, (x - ua) / (ub - ua))) for x in range(w)]); g = g.resize((w, h)); im.paste(Image.merge('RGB', (Image.new('L', (w, h), 0), g, ImageChops.invert(g))), (x0 // q, y0 // q), m)
    im.save(OUT + 'livery_mask.png', compress_level=8)


# ------------------------------------------------------------------ lettering, ovals, lines, wear
def rust(shape, seed, grow=.5, ragged=5.0, tone=((50, 158), (27, 92), (17, 46))):
    """shape: how much it wants to rust there; light and dark lie close together"""
    w, h = shape.size; n = cloud(w, h, (26, 11, ragged), seed); a = lev(ImageChops.add(shape, n, 2.0), 255 * (1 - grow) - 3, 255 * (1 - grow) + 3); t = cloud(w, h, (6.5, 4.0), seed + 7); im = Image.merge('RGB', [gain(lev(t, 112, 146), p, r) for p, r in tone]); im = ImageChops.multiply(im, grey(gain(cloud(w, h, (3, 2), seed + 9), 210, 255))); im.putalpha(a); return im


def sign(txt, h, fnt=F_SER, wide=1.0, track=0):
    """sign painter's letters: cream, a dark line, a red drop shadow with a fine light edge"""
    t = text(txt, h, CREAM, fnt, track, wide); o = max(2, round(h * .035)); s = round(h * .10); pad = s + 4 * o; W, H = t.width + 2 * pad, t.height + 2 * pad; a = Image.new('L', (W, H), 0); a.paste(t.getchannel('A'), (pad, pad)); fat = lambda m, r: m.filter(ImageFilter.MaxFilter(2 * r + 1)); im = Image.new('RGBA', (W, H), CREAM + (0,)); sh = Image.new('L', (W, H), 0)
    for k in range(s + 1): sh = ImageChops.lighter(sh, ImageChops.offset(a, -k, k))
    for m, c in ((fat(sh, o), INK), (sh, (150, 34, 22)), (fat(a, o), INK), (a, CREAM)): lay = Image.new('RGBA', (W, H), c + (0,)); lay.putalpha(m); im.alpha_composite(lay)
    br = cloud(W, H, (40, 9), 77, 5); face = ImageChops.multiply(im.convert('RGB'), grey(gain(br, 222, 255))); face.putalpha(im.getchannel('A')); return face                                 # strokes of the brush


def paste(canvas, art, uv, turn=0):
    art = art.rotate(turn, expand=True, resample=Image.BICUBIC) if turn else art; x, y = PX(uv); canvas.alpha_composite(art, (int(x - art.width / 2), int(y - art.height / 2)))


GUARD_NO, TANK_NO = 1.205, ((D.TANK_Y0 + D.TANK_Y1) / 2, .252)                # middle of the ovals


def bull_mark(width):
    """Brush-painted longhorn, in the same cream and oxblood as the signwriting."""
    im = Image.new('RGBA', (600, 390))
    d = ImageDraw.Draw(im)
    for s in (-1, 1):
        def side(points, colour):
            d.polygon([(300 + s * x, y) for x, y in points], fill=colour)
        side([(0, 106), (108, 100), (177, 149), (113, 173), (74, 314), (0, 337)], CREAM)
        side([(0, 135), (93, 127), (118, 160), (61, 280), (0, 300)], (150, 39, 23))
        side([(81, 115), (176, 106), (238, 74), (298, 3), (272, 89),
              (218, 137), (130, 154)], CREAM)
        side([(30, 199), (91, 176), (70, 208)], INK)
    d.rounded_rectangle([219, 269, 381, 355], 41, fill=BRASSC, outline=CREAM, width=12)
    for x in (260, 340):
        d.ellipse([x - 15, 299, x + 15, 324], fill=INK)
    d.arc([269, 313, 331, 380], -30, 210, fill=CREAM, width=11)
    return im.resize((width, round(.65 * width)), Image.LANCZOS)


def livery_decals():
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0)); d = ImageDraw.Draw(im); q = 2
    # worn paint for everything without a place of its own: chips to grey undercoat and iron (scratches are relief only, see paint_nrm: the game turns thin lines over when their brightness is near the paint's)
    for k, (rect, tone, grow) in enumerate(((LY.W1, ((58, 150), (44, 112), (36, 84)), .185), (LY.W2, ((44, 128), (30, 84), (24, 58)), .235), (LY.W3, ((60, 140), (34, 90), (22, 52)), .20))):
        x, y, w, h = [round(v * PPM) for v in rect]; r = rust(Image.new('L', (w, h), 90), 20 + k, grow, 4.0, tone); im.paste(r, (x, N - y - h))
    x, y, w, h = [round(v * PPM) for v in LY.CREAM]; c = ImageChops.multiply(Image.new('RGB', (w, h), CREAM), grey(gain(cloud(w, h, (60, 14, 4), 5), 206, 255))).convert('RGBA'); c.alpha_composite(rust(Image.new('L', (w, h), 80), 31, .16, 4.0)); im.paste(c, (x, N - y - h))
    # fine line round the flames
    for P, _, _ in flame_sets():
        P = [(u * N * q, (1 - v) * N * q) for u, v in P]; x0, y0, x1, y1 = [int(v) for v in (min(p[0] for p in P) - 20, min(p[1] for p in P) - 20, max(p[0] for p in P) + 20, max(p[1] for p in P) + 20)]; m = Image.new('L', (x1 - x0, y1 - y0), 0); dm = ImageDraw.Draw(m); dm.line([(x - x0, y - y0) for x, y in P], fill=255, width=9, joint='curve'); m = m.resize((m.width // q, m.height // q), Image.LANCZOS); lay = Image.new('RGBA', m.size, CREAM + (0,)); lay.putalpha(m); im.alpha_composite(lay, (max(0, x0 // q), max(0, y0 // q)))
    d = ImageDraw.Draw(im); line = lambda pts, w, c=CREAM: d.line([PX(p) for p in pts], fill=c + (255,), width=w, joint='curve')
    # the name on both sides of the bonnet
    t = sign('THE BULL', .086 * PPM, wide=.86)
    for s, turn in ((1, 0), (-1, 180)): paste(im, t, LY.bonnet(.768, s * .3130), turn)
    # A little V8 engine plate just ahead of the name.
    v8 = sign('V8', .065 * PPM, wide=.92)
    for s, turn in ((1, 0), (-1, 180)):
        paste(im, v8, LY.bonnet(1.134, s * .313), turn)
    for y in (.107, .344):
        line([LY.tank(y, x * .370) for x in (-1, 1)], max(1, round(.008 * PPM)), BRASSC)
    # Coach lines trace the raised ribs. Keep the longhorn inboard of the oil lamp.
    mark = bull_mark(round(.170 * PPM))
    for s in (1, -1):
        paste(im, mark, LY.guard(s, 1.563, s * .661), 90)
        for x in (.543, .897):
            line([LY.guard(s, t, s * x) for t in (.035, 1.684)], max(1, round(.008 * PPM)), BRASSC)
        for x in (.500 + .440 * .145, .500 + .440 * .855): line([LY.guard(s, .980 + .02 * k, s * x) for k in range(35)], 5)
        for a in (.980, 1.660): line([LY.guard(s, a, s * (.500 + .440 * (.145 + .071 * k))) for k in range(11)], 5)
    # ovals for the numbers: enamel white with a double line, a little rubbed
    def oval(uv, w, h, turn):
        W, H = round(w * PPM * 2), round(h * PPM * 2); o = Image.new('RGBA', (W, H), (238, 234, 222, 0)); dd = ImageDraw.Draw(o); dd.ellipse([1, 1, W - 2, H - 2], fill=INK + (255,)); e = 13; dd.ellipse([e, e, W - e, H - e], fill=(238, 234, 222, 255)); e = 26; dd.ellipse([e, e, W - e, H - e], outline=INK + (255,), width=4); o = o.resize((W // 2, H // 2), Image.LANCZOS); a = o.getchannel('A'); c = ImageChops.multiply(o.convert('RGB'), grey(gain(cloud(W // 2, H // 2, (70, 15, 4), 8), 226, 255))); c.putalpha(a); r = rust(Image.new('L', c.size, 70), 41, .115, 4.0); r.putalpha(ImageChops.multiply(r.getchannel('A'), a)); c.alpha_composite(r); paste(im, c, uv, turn)
    for s in (1, -1): oval(LY.guard(s, GUARD_NO, s * .720), .300, .236, 90); oval(LY.tank(TANK_NO[0], s * TANK_NO[1]), .208, .148, 0 if s > 0 else 180)
    # what forty harvests do: chips on the crown and the rear lip of the mudguards, on the edge of the bonnet, petrol runs on the tank
    def area(uv0, uv1, want, seed, grow, tone=((58, 150), (44, 112), (36, 84))):
        (x0, y0), (x1, y1) = PX(uv0), PX(uv1); x0, x1, y0, y1 = int(min(x0, x1)), int(max(x0, x1)), int(min(y0, y1)), int(max(y0, y1)); w, h = x1 - x0, y1 - y0; a, b = max(2, w // 8), max(2, h // 8); m = Image.new('L', (a, b)); m.putdata([clamp(255 * want((i + .5) / a, (j + .5) / b)) for j in range(b) for i in range(a)]); im.alpha_composite(rust(m.resize((w, h), Image.BICUBIC), seed, grow, 4.0, tone), (x0, y0))
    e = lambda t, w: math.exp(-(t / w) ** 2)
    for s in (1, -1): area(LY.guard(s, 0, s * .5 if s > 0 else -.94), LY.guard(s, LY.ARC, .94 if s > 0 else -.5), lambda u, v: .52 * e(u, .018) + .55 * e(1 - u, .022) + .40 * e(min(v, 1 - v), .045) + (.42 * e(u - .13, .09) * e(v - .5, .4) if s < 0 else .10), 50 + s, .33)
    area(LY.bonnet(D.BON_Y0, .386), LY.bonnet(D.BON_Y1, -.386), lambda u, v: .50 * e(min(u, 1 - u), .022) + .52 * e(min(v, 1 - v), .018) + .30 * e(math.hypot((u - .36) * .8, v - .5), .19), 60, .315)
    area(LY.tank(D.TANK_Y0, .400), LY.tank(D.TANK_Y1, -.400), lambda u, v: .46 * e(min(u, 1 - u), .05) + .40 * e(math.hypot(u - .5, (v - .5) * 2.4), .20), 61, .33)
    save(im, 'livery_decals.webp', 90)


def digits():
    """plain sign painter's figures"""
    w, h = 2048, 256; cell = w / 10; m = Image.new('L', (w, h), 0)
    for i in range(10):
        t = text(str(i), h * .86, INK, F_SER); t = t.resize((min(t.width, int(cell * .88)), t.height), Image.LANCZOS); m.paste(t.getchannel('A'), (int(cell * (i + .5) - t.width / 2), int((h - t.height) / 2)))
    im = Image.new('RGBA', (w, h), (255, 255, 255, 0)); im.putalpha(m); im.save(OUT + 'digits.png', compress_level=9); P = []; S = LY.S; add = lambda name, uv, w_, h_, a: P.append(dict(name=name, u=round(uv[0], 5), v=round(uv[1], 5), width=round(w_ * S, 5), height=round(h_ * S, 5), angle=round(a, 6), color=[.012, .012, .014]))
    for s, k in ((1, 'right'), (-1, 'left')): add('guard_' + k, LY.guard(s, GUARD_NO, s * .720), .205, .152, math.pi / 2); add('tank_' + k, LY.tank(TANK_NO[0], s * TANK_NO[1]), .138, .094, 0 if s > 0 else math.pi)
    json.dump(P, open(OUT + 'number.json', 'w'), indent=1)


def paint_nrm():
    """old enamel laid on with a broad brush, and the steps where it has chipped"""
    s = 2048; h = gain(cloud(s, s, (5, 2.2), 4, 7), 119, 137); h = Image.blend(h, gain(cloud(s, s, (90, 40), 5), 100, 156), .35); dec = Image.open(OUT + 'livery_decals.webp').convert('RGBA').resize((s, s), Image.BILINEAR); a = dec.getchannel('A'); lum = dec.convert('L'); chip = ImageChops.multiply(lev(ImageChops.invert(lum), 104, 150), a); t = lev(lum, 200, 230); h = ImageChops.subtract(h, gain(chip.filter(ImageFilter.GaussianBlur(.8)), 0, 34)); h = ImageChops.add(h, gain(ImageChops.multiply(t, a).filter(ImageFilter.GaussianBlur(.8)), 0, 16)); h = h.filter(ImageFilter.GaussianBlur(.8)); d = ImageDraw.Draw(h); rn = random.Random(5)
    for rect in (LY.W1, LY.W2, LY.W3):                                       # scratches
        x, y, w, w2 = [v * s / LY.SIDE for v in rect]
        for i in range(90): a, b, l, q = x + rn.random() * w, s - y - rn.random() * w2, rn.uniform(8, 44), rn.gauss(0, .6); d.line([a, b, min(x + w, a + l * math.cos(q)), b + l * math.sin(q)], fill=rn.randrange(84, 108), width=1)
    save(normal(h.filter(ImageFilter.GaussianBlur(.5)), 1.0), 'paint_nrm.jpg', 72)


# ------------------------------------------------------------------ rubber, metals
def tyre():
    """v runs over the tread: walls at both ends with the maker's name, the tread between the bars full of dry earth"""
    w, h = 2048, 512; col = Image.new('RGB', (w, h), (30, 29, 29)); hgt = Image.new('L', (w, h), 128); rgh = Image.new('L', (w, h), 214); dh = ImageDraw.Draw(hgt)
    for v in (.050, .085, .205, .795, .915, .950): dh.line([0, v * h, w, v * h], fill=170, width=3)
    for half in (0, 1):
        st = Image.new('L', (w, int(h * .10)), 0); x = 40
        for r in range(2):
            for t, f, k in (('LAMBKIN', F_XB, .80), ('MUD & MEADOW', F_CB, .62), ('THIS WAY ROUND', F_CS, .46)): im = text(t, st.height * k, INK, f, wide=1.55); st.paste(255, (x, (st.height - im.height) // 2), im.getchannel('A')); x += im.width + 110
        st = st if half else st.rotate(180); y = int(h * (.815 if half else .095)); m = st.filter(ImageFilter.GaussianBlur(.7)); hgt.paste(ImageChops.add(Image.new('L', st.size, 128), gain(m, 0, 95)), (0, y)); col.paste((52, 51, 50), (0, y), gain(m, 0, 190))
    y0, y1 = int(h * .30), int(h * .70); band = Image.new('L', (w, h), 0); ImageDraw.Draw(band).rectangle([0, y0, w, y1], fill=255); band = band.filter(ImageFilter.GaussianBlur(26)); soil = tile(cloud(w, h, (44, 15, 5), 6)); dust = ImageChops.multiply(gain(soil, 60, 235), gain(band, 26, 205)); mid = Image.new('L', (w, h), 255); ImageDraw.Draw(mid).ellipse([w * .5 - 30, h * .5 - 16, w * .5 + 30, h * .5 + 16], fill=70); dust = ImageChops.multiply(dust, mid.filter(ImageFilter.GaussianBlur(8))); col = Image.composite(ImageChops.multiply(Image.new('RGB', (w, h), (122, 104, 82)), grey(gain(cloud(w, h, (9, 3), 8), 190, 255))), col, dust)
    col = ImageChops.multiply(col, grey(gain(cloud(w, h, (3, 2), 2), 214, 255))); hgt = ImageChops.add(hgt, gain(soil, 0, 26)); save(col, 'tyre_col.webp', 86); save(normal(hgt.filter(ImageFilter.GaussianBlur(.9)), 2.4), 'tyre_nrm.jpg', 76); save(Image.composite(Image.new('L', (w, h), 240), rgh, dust).resize((1024, 256)), 'tyre_rgh.webp', 80)


def metal_bright():
    s = 1024; col = Image.new('RGB', (s, s), (226, 226, 228)); rgh = Image.new('L', (s, s), 70); hgt = Image.new('L', (s, s), 128); br = CP.pat('brush', 1024, 256)
    # temper colours, from the hot foot (below) to bright steel (above)
    tab = [(0, (74, 66, 62)), (.06, (92, 84, 84)), (.14, (65, 70, 100)), (.24, (56, 86, 137)), (.33, (101, 89, 144)), (.41, (160, 94, 109)), (.50, (190, 123, 71)), (.62, (221, 179, 112)), (.75, (218, 206, 178)), (.86, (220, 219, 215)), (1, (228, 228, 230))]; g = Image.new('RGB', (1, 256)); g.putdata([ramp(tab, 1 - (y + .5) / 256) for y in range(256)]); heat = g.resize((s, 256)); w = cloud(s, 256, (150, 50), 3, 2); wob = Image.new('RGB', (s, 256)); up, dn = ImageChops.offset(heat, 0, -10), ImageChops.offset(heat, 0, 10); up.paste(heat.crop((0, 246, s, 256)), (0, 246)); dn.paste(heat.crop((0, 0, s, 10)), (0, 0)); heat = Image.composite(up, Image.composite(heat, dn, lev(w, 40, 130)), lev(w, 130, 220)); col.paste(ImageChops.multiply(heat, grey(gain(cloud(s, 256, (30, 8, 3), 4), 214, 255))), (0, 0)); rg = Image.new('L', (1, 256)); rg.putdata([clamp(66 + 96 * ss(.22, 0, 1 - y / 256) if 1 - y / 256 < .22 else 66) for y in range(256)]); rgh.paste(ImageChops.add(rg.resize((s, 256)), gain(cloud(s, 256, (30, 8), 5), 0, 26)), (0, 0))
    # brass: polished by hands, brown where nobody gets at it
    n = cloud(s, 192, (220, 60, 8), 7, 1.6); b = ImageOps.colorize(n, (138, 88, 40), (247, 216, 149), (223, 166, 78)); col.paste(ImageChops.multiply(b, grey(gain(br.crop((0, 0, s, 192)), 232, 255))), (0, 256)); rgh.paste(ImageChops.add(gain(ImageChops.invert(n), 34, 105), gain(br.crop((0, 0, s, 192)), 0, 18)), (0, 256)); hgt.paste(gain(cloud(s, 192, (60, 26), 8), 112, 144), (0, 256))
    n = cloud(s, 128, (60, 18, 5), 9); col.paste(ImageChops.multiply(ImageOps.colorize(n, (176, 174, 170), (232, 231, 228)), grey(gain(br.crop((0, 64, s, 192)), 220, 255))), (0, 448)); rgh.paste(ImageChops.add(gain(ImageChops.invert(n), 58, 110), gain(br.crop((0, 64, s, 192)), 0, 24)), (0, 448))                                       # aluminium
    sp = Image.new('RGB', (s, 96), (176, 180, 182)); d = ImageDraw.Draw(sp); rn = random.Random(4)          # galvanised: crystals
    for k in range(900): x, y, r = rn.randrange(s), rn.randrange(96), rn.uniform(5, 17); a0 = rn.uniform(0, 6.28); v = rn.randrange(150, 204); d.polygon([(x + r * math.cos(a0 + i * 1.05) * rn.uniform(.6, 1), y + r * math.sin(a0 + i * 1.05) * rn.uniform(.6, 1)) for i in range(6)], fill=(v, v + 3, v + 5))
    col.paste(ImageChops.multiply(sp, grey(gain(cloud(s, 96, (40, 9), 11), 190, 255))), (0, 576)); rgh.paste(gain(cloud(s, 96, (18, 6), 12), 104, 160), (0, 576)); st = br.crop((0, 100, s, 196)); n = cloud(s, 96, (50, 12, 4), 13); col.paste(ImageChops.multiply(ImageOps.colorize(n, (120, 112, 104), (206, 205, 202), (186, 184, 180)), grey(gain(st, 214, 255))), (0, 672)); rgh.paste(ImageChops.add(gain(ImageChops.invert(n), 78, 140), gain(st, 0, 24)), (0, 672)); hgt.paste(gain(st, 118, 138), (0, 672))
    d, dr = ImageDraw.Draw(col), ImageDraw.Draw(rgh)
    for i, (c, r) in enumerate((((232, 232, 235), 34), ((158, 104, 62), 100), ((240, 196, 110), 56), ((214, 212, 206), 76), ((96, 95, 97), 104), ((186, 100, 62), 88), ((34, 33, 34), 120), ((214, 216, 220), 60))): d.rectangle([i * 128, 768, i * 128 + 127, 1023], fill=c); dr.rectangle([i * 128, 768, i * 128 + 127, 1023], fill=r)
    save(col, 'metal_bright_col.webp', 92); save(rgh, 'metal_bright_rgh.webp', 88); save(normal(hgt.filter(ImageFilter.GaussianBlur(.6)), 1.0), 'metal_bright_nrm.jpg', 86)


def metal_dark():
    """sand-cast iron, black paint long gone, oil and grease in the corners, some rust; repeats"""
    s = 1024; a = tile(cloud(s, s, (180, 60, 18), 21)); f = tile(cloud(s, s, (7, 3), 22)); o = tile(cloud(s, s, (120, 34, 9), 23)); r = tile(cloud(s, s, (90, 26, 6), 24)); col = ImageOps.colorize(a, (66, 63, 62), (128, 124, 119)); col = ImageChops.multiply(col, grey(gain(f, 196, 255))); oil = lev(o, 146, 178); col = Image.composite(Image.new('RGB', (s, s), (46, 40, 35)), col, gain(oil, 0, 205)); ru = lev(ImageChops.add(r, f, 1.4, -60), 200, 226); col = Image.composite(ImageOps.colorize(f, (84, 44, 26), (150, 88, 50)), col, gain(ru, 0, 200)); rg = Image.composite(Image.new('L', (s, s), 84), gain(f, 140, 178), oil); rg = Image.composite(Image.new('L', (s, s), 214), rg, ru); h = ImageChops.add(gain(tile(cloud(s, s, (5, 2.5), 25)), 90, 166), gain(ru, 0, 26)); h = Image.composite(gain(a, 116, 140), h, gain(oil, 0, 190)); save(col, 'metal_dark_col.webp', 84); save(rg, 'metal_dark_rgh.webp', 80); save(normal(h.filter(ImageFilter.GaussianBlur(.7)), 1.5), 'metal_dark_nrm.jpg', 66)


# ------------------------------------------------------------------ cloth, leather, wood, rope
def interior():
    s = 1024; col = Image.new('RGB', (s, s), (120, 90, 60)); hgt = Image.new('L', (s, s), 128); rgh = Image.new('L', (s, s), 176); g = CP.pat('leather', 1024, 384); d = ImageDraw.Draw(col)
    g2 = g.resize((s // 2, 192), Image.LANCZOS); gg = Image.new('L', (s, 192)); [gg.paste(g2, (x, 0)) for x in (0, s // 2)]
    for y, h, c, cut in ((0, 160, (112, 66, 38), 0), (672, 128, (150, 104, 60), 60)): k = CP.hide(c, 384, 0, .70, 1.12).resize((s // 2, 192), Image.LANCZOS); [col.paste(k.crop((0, cut, s // 2, cut + h)), (x, y)) for x in (0, s // 2)]; hgt.paste(gain(gg.crop((0, cut, s, cut + h)), 90, 164), (0, y)); rgh.paste(gain(gg.crop((0, cut, s, cut + h)), 190, 150), (0, y))
    # tartan: a set of 256 that is the same read from either side, woven as twill
    red, gr, na, ye = (158, 30, 28), (32, 74, 50), (28, 34, 62), (222, 186, 84); sett = []
    for k in range(256): t = min(k, 256 - k); sett.append(ye if t < 3 else red if t < 30 else na if t < 46 else gr if t < 74 else na if t < 88 else red if t < 118 else (232, 226, 208) if t < 122 else red)
    ta = Image.new('RGB', (256, 128)); ta.putdata([mix(sett[x], sett[(y * 2) % 256], .5 + (.34 if (x + y) % 4 < 2 else -.34)) for y in range(128) for x in range(256)]); tw = Image.new('L', (256, 128)); tw.putdata([150 if (x + y) % 4 < 2 else 104 for y in range(128) for x in range(256)])
    for x in range(0, s, 256): col.paste(ta, (x, 160)); hgt.paste(tw, (x, 160))
    col.paste(ImageChops.multiply(col.crop((0, 160, s, 288)), grey(gain(cloud(s, 128, (90, 20, 3), 3), 196, 255))), (0, 160)); rgh.paste(232, (0, 160, s, 288))
    sp = Image.new('RGB', (s * 2, 192), (176, 24, 26)); ds = ImageDraw.Draw(sp)                                                                                                          # red with white spots
    for x in range(0, s * 2 + 1, 128):
        for y, o in ((48, 0), (144, 64)): ds.ellipse([x + o - 19, y - 19, x + o + 19, y + 19], fill=(240, 234, 222))
    col.paste(ImageChops.multiply(sp.resize((s, 96), Image.LANCZOS), grey(gain(cloud(s, 96, (70, 18, 3), 4), 206, 255))), (0, 288)); rgh.paste(226, (0, 288, s, 384)); wv = Image.new('L', (s, 96)); wv.putdata([140 if (x // 2 + y // 2) % 2 else 116 for y in range(96) for x in range(s)]); hgt.paste(wv, (0, 288))
    he = Image.new('RGB', (s, 96), (172, 142, 96)); dh = ImageDraw.Draw(he); hh = Image.new('L', (s, 96), 128); d2 = ImageDraw.Draw(hh); rn = random.Random(8)                                      # hemp: fibres on the slant
    for k in range(5200): x, y, l = rn.randrange(-60, s), rn.randrange(-10, 106), rn.uniform(18, 60); v = rn.uniform(.62, 1.24); q = [x, y, x + l, y - l * .55]; dh.line(q, fill=CP.mul((172, 142, 96), v), width=1); d2.line(q, fill=clamp(128 * v), width=1)
    col.paste(he, (0, 384)); hgt.paste(hh, (0, 384)); rgh.paste(238, (0, 384, s, 480))
    wr = Image.new('L', (s, 96)); wr.putdata([clamp(150 + 60 * math.sin(x * math.pi / 4) * (1 if (y // 4) % 2 else -1)) for y in range(96) for x in range(s)]); w2 = ImageChops.multiply(ImageOps.colorize(wr, (120, 104, 84), (198, 182, 152)), grey(gain(cloud(s, 96, (60, 16, 5), 14), 130, 255))); col.paste(w2, (0, 480)); hgt.paste(wr, (0, 480)); rgh.paste(236, (0, 480, s, 576))      # heat tape
    wd = CP.pat('wood', 1024, 96); p = ImageOps.colorize(wd, (92, 62, 38), (188, 146, 98)); dp = ImageDraw.Draw(p); [dp.line([0, y, s, y], fill=(34, 22, 14), width=2) for y in (0, 48, 95)]; col.paste(ImageChops.multiply(p, grey(gain(cloud(s, 96, (50, 12), 15), 190, 255))), (0, 576)); hgt.paste(gain(wd, 100, 150), (0, 576)); rgh.paste(196, (0, 576, s, 672))
    ho = Image.new('RGB', (s, 1)); ho.putdata([ramp([(0, (150, 128, 96)), (.06, (196, 174, 132)), (.22, (226, 208, 168)), (.52, (218, 194, 146)), (.70, (168, 132, 90)), (.82, (84, 62, 46)), (.92, (40, 31, 27)), (1, (30, 25, 23))], x / s) for x in range(s)]); st = cloud(s, 96, (9, 3), 16, 16); col.paste(ImageChops.multiply(ho.resize((s, 96)), grey(gain(st, 186, 255))), (0, 800)); hgt.paste(gain(st, 104, 152), (0, 800)); rgh.paste(gain(st, 150, 110), (0, 800))                              # horn, from the root to the tip
    d, dr, dhh = ImageDraw.Draw(col), ImageDraw.Draw(rgh), ImageDraw.Draw(hgt); dhh.rectangle([0, 896, s, s], fill=128)
    for i, c in enumerate(((58, 62, 58), (172, 142, 96), (206, 190, 158), (150, 152, 152), (196, 150, 120), (60, 44, 40), (120, 116, 104), (34, 33, 34), (90, 54, 32), (232, 226, 206), (206, 96, 30), (32, 31, 31), (226, 226, 222), (110, 68, 38), (42, 78, 132), (222, 206, 168))): d.rectangle([i * 64, 896, i * 64 + 63, 929], fill=c); dr.rectangle([i * 64, 896, i * 64 + 63, 929], fill=196)
    for i, (c, r) in enumerate((((20, 19, 19), 170), ((158, 26, 24), 160), ((232, 220, 188), 205), ((236, 231, 214), 220), ((36, 32, 30), 200), ((134, 90, 52), 176), ((228, 227, 222), 190), ((222, 142, 34), 160))): d.rectangle([i * 128, 930, i * 128 + 127, 1023], fill=c); dr.rectangle([i * 128, 930, i * 128 + 127, 1023], fill=r)
    save(col, 'interior_col.webp', 90); save(normal(hgt.filter(ImageFilter.GaussianBlur(.6)), 1.4), 'interior_nrm.jpg', 68); save(rgh, 'interior_rgh.webp', 84)


def mix(a, b, t): return tuple(clamp(p + (q - p) * t) for p, q in zip(a, b))


def suit():
    """Overalls. Left half: one limb, from the inside of the bend (left) to the outside, joint at the bottom; top right: the trunk, front to back, hip at the bottom; below that plain cells."""
    s = 512; rn = random.Random(12); big, fine, deep = [Image.new('L', (s, s), 0) for _ in range(3)]
    def fold(pts, w, im, v):
        """a fold that swells and runs out"""
        d = ImageDraw.Draw(im); n = 40
        for k in range(n + 1):
            q = k / n; a, b, c = pts; x, y = [(1 - q) ** 2 * a[i] + 2 * q * (1 - q) * b[i] + q * q * c[i] for i in (0, 1)]; r = w * math.sin(math.pi * min(1, q * 1.15 + .02) ** .8) if q * 1.15 < .98 else w * .12; r = max(.4, abs(r)); d.ellipse([x - r, y - r, x + r, y + r], fill=v)
    def crease(a, b, c, w, k=1.0):
        fold((a, b, c), w, big, round(215 * k)); o = w * 1.25; fold([(x, y + o) for x, y in (a, b, c)], w * .42, deep, round(235 * k))
    B = lambda t: 480 - 448 * t                                               # along a limb: 0 at the joint, 1 at the far end
    for k in range(7):                                                       # they start in the crook and fan out round the limb
        y = .015 + k * .043 + rn.uniform(-.008, .008); e = y + .02 + k * .030 + rn.uniform(-.02, .03); x1 = 215 - 14 * k + rn.uniform(-20, 20); crease((4, B(y)), (x1 * .5, B(y - .012)), (x1, B(e)), 7.2 - .45 * k, 1 - .07 * k)
    for k in range(6):                                                       # bunched above the cuff, tucked in at hip and shoulder
        y = .985 - k * .040 + rn.uniform(-.010, .010); x0 = rn.uniform(0, 90); crease((x0, B(y - .02)), (x0 + 70, B(y + .018)), (x0 + rn.uniform(110, 170), B(y - .01 + rn.uniform(-.03, .03))), rn.uniform(4.2, 6.4), rn.uniform(.62, .95))
    for k in range(9):                                                       # long pulls between them
        y = rn.uniform(.32, .80); x0 = rn.uniform(0, 130); l = rn.uniform(60, 130); q = rn.choice((-1, 1)) * rn.uniform(.05, .17); crease((x0, B(y)), (x0 + l * .5, B(y + q * .3)), (x0 + l, B(y + q)), rn.uniform(3.0, 5.6), rn.uniform(.32, .66))
    G = lambda t: 246 - 228 * t                                               # up the trunk
    for k in range(6): y = .05 + k * .062 + rn.uniform(-.012, .012); crease((250, G(y)), (320, G(y - .035)), (rn.uniform(350, 420), G(y + rn.uniform(-.02, .07))), 7.4 - .6 * k, 1 - .10 * k)       # sitting folds across the belly
    for k in range(5): y = .10 + k * .10; crease((510, G(y)), (455, G(y - .02)), (rn.uniform(395, 430), G(y + .05)), rn.uniform(3.6, 5.2), .60)
    for k in range(5): x = 372 + rn.uniform(-14, 14); crease((x, G(.86 - .05 * k)), (x - 26, G(.76 - .06 * k)), (x - rn.uniform(50, 100), G(.64 - .07 * k)), rn.uniform(3.6, 5.6), .70)                    # from the armpit down
    for k in range(4): x = 392 + rn.uniform(-10, 10); crease((x, G(.84 - .06 * k)), (x + 30, G(.80 - .07 * k)), (x + rn.uniform(55, 90), G(.72 - .08 * k)), rn.uniform(3.4, 5.0), .60)
    big = big.filter(ImageFilter.GaussianBlur(3.0)); deep = deep.filter(ImageFilter.GaussianBlur(1.8)); h = ImageChops.subtract(ImageChops.add(gain(cloud(s, s, (70, 26), 9), 74, 112), gain(big, 0, 100)), gain(deep, 0, 62)); keep = Image.new('L', (s, s), 0); dk = ImageDraw.Draw(keep); dk.rectangle([0, 0, 255, 511], fill=255); dk.rectangle([256, 0, 511, 255], fill=255); h = Image.composite(h, Image.new('L', (s, s), 92), keep)
    nr = normal(h, 2.6).filter(ImageFilter.GaussianBlur(.9)); ImageDraw.Draw(nr).rectangle([256, 257, 511, 511], fill=(128, 128, 255)); save(nr, 'suit_nrm.jpg', 82)
    im = Image.new('RGB', (s, s), (222, 214, 194)); soil = Image.new('L', (1, s)); soil.putdata([clamp(255 * (.22 * ss(.30, .10, abs((480 - y) / 448 - .10)))) for y in range(s)]); soil = ImageChops.multiply(soil.resize((s, s)), gain(cloud(s, s, (70, 18, 5), 21), 30, 255)); im.paste((132, 112, 86), (0, 0, 256, s), soil.crop((0, 0, 256, s)))
    im = ImageChops.multiply(im, grey(ImageChops.subtract(Image.new('L', (s, s), 255), gain(deep, 0, 66)))); im = ImageChops.multiply(im, grey(gain(cloud(s, s, (60, 16, 3), 9), 214, 255))); d = ImageDraw.Draw(im)
    d.rectangle([256, 256, 383, 383], fill=(208, 200, 181)); d.rectangle([384, 256, 511, 383], fill=(224, 220, 208)); d.rectangle([256, 384, 383, 511], fill=(36, 34, 34)); d.rectangle([384, 384, 511, 511], fill=(156, 32, 25)); save(im, 'suit_col.webp', 88)


# ------------------------------------------------------------------ signs, faces, badge
def enamel(w, h, ground, seed, chips=.10):
    im = ImageChops.multiply(Image.new('RGB', (w, h), ground), grey(gain(cloud(w, h, (h * .8, h * .2, 5), seed), 226, 255))).convert('RGBA'); a, b = 64, 64; m = Image.new('L', (a, b)); m.putdata([clamp(255 * (.62 * math.exp(-(min(x, 63 - x) / 1.6) ** 2) + .62 * math.exp(-(min(y, 63 - y) / 3.0) ** 2) + .10)) for y in range(b) for x in range(a)]); return im, rust(m.resize((w, h), Image.BICUBIC), seed + 3, .22 + chips, 4.0, ((36, 120), (26, 70), (22, 40)))


def plate():
    im = Image.new('RGB', (1024, 1024), (30, 28, 27))
    a, r = enamel(1024, 360, (240, 234, 214), 71); d = ImageDraw.Draw(a); d.rounded_rectangle([14, 14, 1009, 345], 26, outline=INK + (255,), width=11); t = text('THE BULL', 232, INK, F_XB); t = t.resize((900, 232), Image.LANCZOS); a.alpha_composite(t, (62, 64)); a.alpha_composite(r); mud = lev(ImageChops.add(cloud(1024, 360, (70, 18, 5), 72), Image.linear_gradient('L').resize((1024, 360)), 2.0), 176, 214); a.paste((116, 96, 74), (0, 0), gain(mud, 0, 150)); im.paste(a.convert('RGB'), (0, 0))
    a, r = enamel(1024, 200, (228, 176, 48), 81); d = ImageDraw.Draw(a); d.rounded_rectangle([10, 10, 1013, 189], 18, outline=INK + (255,), width=8); t = text('MIND THE HORSE', 104, INK, F_XB); t = t.resize((900, 104), Image.LANCZOS); a.alpha_composite(t, (62, 48)); a.alpha_composite(r); im.paste(a.convert('RGB'), (0, 360)); save(im, 'plate_col.webp', 90)


def face(size, top, step, small, labels, unit, title, zone=None):
    """cream enamel, black figures, large enough for somebody of six"""
    S = size * 3; im = Image.new('RGB', (S, S), (38, 30, 22)); d = ImageDraw.Draw(im); c = R = S / 2; d.ellipse([S * .004, S * .004, S * .996, S * .996], fill=(236, 226, 198)); k0 = cloud(S // 4, S // 4, (120, 30, 8), top).resize((S, S)); im = ImageChops.multiply(im, grey(gain(k0, 226, 255))); d = ImageDraw.Draw(im); at = lambda f, r: (c + math.cos(math.radians(225 - 270 * f)) * r * R, c - math.sin(math.radians(225 - 270 * f)) * r * R)
    if zone: d.arc([c - R * .93, c - R * .93, c + R * .93, c + R * .93], -225 + 270 * zone[0] / top, -225 + 270 * zone[1] / top, fill=(196, 34, 24), width=int(R * .115))
    d.arc([c - R * .94, c - R * .94, c + R * .94, c + R * .94], -225, 45, fill=INK, width=int(R * .014)); n = round(top / step); m = n * (small + 1)
    for k in range(m + 1): big = k % (small + 1) == 0; d.line([*at(k / m, .94), *at(k / m, .775 if big else .85)], fill=INK, width=int(R * (.034 if big else .013)))
    for k, l in enumerate(labels):
        if l: d.text(at(k / n, .585), l, fill=INK, font=font(F_CB, S * (.150 if len(l) < 2 else .118 if len(l) < 3 else .100)), anchor='mm')
    d.text((c, c - R * .285), title, fill=INK, font=font(F_SERD, S * .052), anchor='mm'); d.text((c, c + R * .70), unit, fill=INK, font=font(F_CS, S * .064), anchor='mm'); return im.resize((size, size), Image.LANCZOS)


def lamb(size, bg=(28, 26, 26), fg=(238, 228, 200)):
    """the badge: a small lamb lying down in a circle"""
    q = 4; S = size * q; im = Image.new('RGB', (S, S), BRASSC); d = ImageDraw.Draw(im); E = lambda x, y, rx, ry, c: d.ellipse([(x - rx) * S, (y - ry) * S, (x + rx) * S, (y + ry) * S], fill=c); E(.5, .5, .47, .47, bg); E(.5, .5, .435, .435, BRASSC); E(.5, .5, .420, .420, bg); d.line([.20 * S, .690 * S, .80 * S, .690 * S], fill=BRASSC, width=int(S * .014)); d.line([.27 * S, .735 * S, .73 * S, .735 * S], fill=BRASSC, width=int(S * .010))
    E(.40, .655, .090, .024, fg); E(.56, .660, .085, .022, fg)                 # folded legs
    for i in range(15): a = 2 * math.pi * i / 15; E(.475 + .150 * math.cos(a), .555 + .082 * math.sin(a), .042, .042, fg)
    E(.475, .555, .150, .085, fg); E(.315, .540, .022, .030, fg)
    for i in range(9): a = 2 * math.pi * i / 9; E(.655 + .038 * math.cos(a), .405 + .030 * math.sin(a), .024, .024, fg)
    E(.610, .505, .055, .070, fg); E(.665, .440, .052, .056, fg); E(.700, .468, .042, .034, fg); d.polygon([(x * S, y * S) for x, y in ((.625, .425), (.560, .445), (.545, .475), (.590, .478), (.632, .455))], fill=fg); E(.680, .435, .0095, .0095, bg); d.arc([.690 * S, .455 * S, .738 * S, .492 * S], 40, 150, fill=bg, width=int(S * .007)); E(.7380, .4580, .0070, .0050, bg)
    for i, (x, y) in enumerate(((.40, .53), (.47, .505), (.54, .535), (.43, .585), (.51, .590), (.58, .575))): d.arc([(x - .028) * S, (y - .022) * S, (x + .028) * S, (y + .022) * S], 180, 360, fill=mix(fg, bg, .55), width=int(S * .008))
    return im.resize((size, size), Image.LANCZOS)


def dash():
    im = Image.new('RGB', (1024, 1024), (22, 21, 21)); im.paste(face(384, 7000, 1000, 4, [str(k) for k in range(8)], 'REVS x 1000', 'LAMBKIN', (5800, 7000)), (0, 0)); im.paste(face(384, 200, 20, 3, [str(k) if (k // 20) % 2 == 0 else '' for k in range(0, 201, 20)], 'KM/H', 'LAMBKIN'), (384, 0))
    def brass(w, h, seed): return ImageChops.multiply(ImageOps.colorize(cloud(w, h, (90, 24, 5), seed), (166, 124, 60), (236, 198, 118)), grey(gain(CP.pat('brush', 1024, 256).crop((0, 0, w, min(h, 256))).resize((w, h)), 226, 255)))
    # the telegraph
    w, h = 512, 320; q = 3; T = brass(w, h, 5).resize((w * q, h * q)); d = ImageDraw.Draw(T); cx, cy = w * q / 2, h * q * .868; R0, R1 = h * q * .36, h * q * .80; cols = ((36, 96, 58), (222, 150, 34), (170, 30, 24)); d.rounded_rectangle([8 * q, 8 * q, w * q - 8 * q, h * q - 8 * q], 16 * q, outline=INK, width=3 * q)
    for i, (t, c) in enumerate(zip(('GO', 'SLOW', 'WHOA'), cols)):
        a0, a1 = 180 + 4 + 57.6 * i, 180 + 4 + 57.6 * (i + 1) - 2; P = [(cx + R1 * .93 * math.cos(math.radians(a)), cy + R1 * math.sin(math.radians(a))) for a in [a0 + (a1 - a0) * k / 20 for k in range(21)]] + [(cx + R0 * .95 * math.cos(math.radians(a)), cy + R0 * .72 * math.sin(math.radians(a))) for a in [a1 + (a0 - a1) * k / 20 for k in range(21)]]; d.polygon(P, fill=c); d.line(P + P[:1], fill=INK, width=2 * q, joint='curve')
        am = math.radians((a0 + a1) / 2); r = (R0 * .84 + R1) / 2; L = text(t, (50, 40, 36)[i] * q, (244, 236, 212), F_CB); L = L.rotate((32, 0, -32)[i], expand=True, resample=Image.BICUBIC); T.paste(L, (int(cx + r * .95 * math.cos(am) - L.width / 2), int(cy + r * 1.03 * math.sin(am) - L.height / 2)), L)
    d.text((cx, h * q * .945), 'AS REQUIRED', fill=INK, font=font(F_CS, 20 * q), anchor='mm'); im.paste(T.resize((w, h), Image.LANCZOS), (0, 384))
    a, r = enamel(512, 192, (238, 230, 206), 91, .02); d = ImageDraw.Draw(a); d.rounded_rectangle([8, 8, 503, 183], 14, outline=(150, 28, 22, 255), width=6); t = text('NOT TOO FAST', 84, (150, 28, 22), F_CB); t = t.resize((446, 92), Image.LANCZOS); a.alpha_composite(t, (33, 50)); a.alpha_composite(r); im.paste(a.convert('RGB'), (512, 384))
    B = brass(384, 192, 6).resize((1152, 576)); d = ImageDraw.Draw(B); d.rounded_rectangle([18, 18, 1133, 557], 30, outline=INK, width=8)
    for t, y, k, f in (('LAMBKIN', 128, 150, F_SER), ('SENSIBLE MACHINES FOR THE FARM', 252, 52, F_CB), ('THE BULL   No. 7', 350, 78, F_CB), ('8 CYLINDERS, 1 HORSE', 460, 72, F_CS)): d.text((576, y), t, fill=INK, font=font(f, k), anchor='mm')
    im.paste(B.resize((384, 192), Image.LANCZOS), (512, 576)); a, r = enamel(256, 128, (238, 230, 206), 95, .0); d = ImageDraw.Draw(a); t = text('PETROL', 56, (170, 30, 24), F_XB); t = t.resize((210, 56), Image.LANCZOS); a.alpha_composite(t, (23, 20)); d.text((128, 100), 'NOT MILK', fill=INK, font=font(F_CB, 28), anchor='mm'); im.paste(a.convert('RGB'), (768, 256)); im.paste(lamb(256), (768, 768)); d = ImageDraw.Draw(im)
    for i, c in enumerate(((24, 22, 22), CREAM, (196, 34, 24), (222, 110, 30), (238, 236, 228), (120, 118, 114), (34, 32, 32), (40, 92, 60))): d.rectangle([i * 64, 960, i * 64 + 63, 1023], fill=c)
    save(im, 'dash_col.webp', 93)


# ------------------------------------------------------------------ the horse
def horse():
    """the left part comes from horse.bake(); here the leather, the wool, the helmet and the rosette are added"""
    s = 1024; f = WORK + 'horse_rgba.1024'; im = Image.new('RGB', (s, s), (150, 146, 138)); rgh = Image.new('L', (s, s), 140); hgt = Image.new('L', (s, s), 128)
    if os.path.exists(f): a = Image.frombytes('RGBA', (s, s), open(f, 'rb').read()).transpose(Image.FLIP_TOP_BOTTOM); im = a.convert('RGB'); rgh = a.getchannel('A'); hgt = Image.frombytes('L', (s, s), open(WORK + 'horse_h.1024', 'rb').read()).transpose(Image.FLIP_TOP_BOTTOM)
    x0, w = 832, 192; st = cloud(w, 384, (3.2, 1.6), 3); st = rnd_field(w, 384, 2.6, 5, 46); st = Image.blend(st, rnd_field(w, 384, 6, 6, 90), .4); g = Image.new('RGB', (1, 384)); g.putdata([ramp([(0, (176, 160, 132)), (.10, (226, 216, 194)), (.55, (238, 230, 212)), (.86, (216, 200, 170)), (1, (176, 156, 124))], y / 384) for y in range(384)]); im.paste(ImageChops.multiply(g.resize((w, 384)), grey(gain(ImageOps.autocontrast(st), 150, 255))), (x0, 0)); hgt.paste(gain(ImageOps.autocontrast(st), 70, 186), (x0, 0)); rgh.paste(236, (x0, 0, s, 384))
    q = 4; r = Image.new('RGB', (w * q, w * q), (30, 66, 140)); d = ImageDraw.Draw(r); c = w * q / 2
    for k in range(72):
        a = 2 * math.pi * k / 72; d.polygon([(c, c), (c + c * 1.5 * math.cos(a), c + c * 1.5 * math.sin(a)), (c + c * 1.5 * math.cos(a + math.pi / 36), c + c * 1.5 * math.sin(a + math.pi / 36))], fill=(36, 84, 172) if k % 2 else (24, 58, 128))
    d.ellipse([c - c * .80, c - c * .80, c + c * .80, c + c * .80], outline=(74, 124, 206), width=2 * q); k = c * .555; d.ellipse([c - k, c - k, c + k, c + k], fill=(244, 238, 220)); d.ellipse([c - k * .90, c - k * .90, c + k * .90, c + k * .90], outline=(30, 66, 140), width=q); t = text('2ND', 47 * q, (24, 48, 110), F_XB); t = t.resize((int(k * 1.42), int(47 * q)), Image.LANCZOS); r.paste(t, (int(c - t.width / 2), int(c - t.height / 2)), t); im.paste(r.resize((w, w), Image.LANCZOS), (x0, 384)); rgh.paste(150, (x0, 384, s, 576))
    L = CP.hide((158, 30, 26), 384, 0, .66, 1.14).resize((s // 2, w), Image.LANCZOS).crop((0, 0, w, w)); L = Image.composite(L, ImageChops.multiply(L, Image.new('RGB', L.size, (150, 120, 104))), gain(cloud(w, 192, (60, 20), 9), 90, 255)); im.paste(L, (x0, 576)); g = CP.pat('leather', 1024, 384); g2 = g.resize((s // 2, w), Image.LANCZOS).crop((0, 0, w, w)); hgt.paste(gain(g2, 96, 160), (x0, 576)); rgh.paste(gain(g2, 150, 104), (x0, 576))
    h = Image.new('RGB', (w, 128), (236, 230, 212)); d = ImageDraw.Draw(h); d.rectangle([w // 2 - 15, 0, w // 2 + 15, 128], fill=(170, 34, 26)); h = ImageChops.multiply(h, grey(gain(cloud(w, 128, (40, 9), 12), 216, 255))).convert('RGBA'); h.alpha_composite(rust(Image.new('L', (w, 128), 70), 14, .15, 4.0, ((70, 170), (56, 140), (44, 110)))); im.paste(h.convert('RGB'), (x0, 768)); rgh.paste(104, (x0, 768, s, 896)); hgt.paste(128, (x0, 768, s, 896)); hgt.paste(128, (x0, 384, s, 576)); im.paste(CP.hide((118, 74, 42), 128, 90, .62, 1.14).crop((0, 0, w, 128)), (x0, 896)); hgt.paste(gain(g.crop((0, 90, w, 218)), 86, 170), (x0, 896)); rgh.paste(164, (x0, 896, s, 1024))
    save(im, 'horse_col.webp', 91); save(normal(hgt.filter(ImageFilter.GaussianBlur(.6)), 1.5), 'horse_nrm.jpg', 76); save(rgh, 'horse_rgh.webp', 84)


# ------------------------------------------------------------------ what the game needs to know
def materials():
    T = lambda c, n=True, r=True, k=None: dict(textures={**{'color': k + '_col.webp'}, **({'normal': k + '_nrm.jpg'} if n else {}), **({'roughness': k + '_rgh.webp'} if r else {})}); m = lambda base, r, metal=0.0, coat=0.0, **kw: dict(base=list(base), roughness=r, metallic=metal, clearcoat=coat, **kw)
    M = {'paint': m((.8, .8, .8), .40, 0, .75, textures=dict(mask='livery_mask.png', decals='livery_decals.webp', normal='paint_nrm.jpg'), note='old brushed enamel; base = mask.r*primary + mask.g*secondary + mask.b*accent, then decals over it'),
         'metal_bright': m((1, 1, 1), .30, 1.0, **T(0, k='metal_bright')), 'metal_dark': m((1, 1, 1), .60, 1.0, **T(0, k='metal_dark'), note='cast iron, uv repeats every 0.62 m'), 'tyre': m((1, 1, 1), .88, **T(0, k='tyre')), 'interior': m((1, 1, 1), .70, **T(0, k='interior'), note='leather, tartan, neckerchief, hemp, heat tape, planks, horn'), 'dash': m((1, 1, 1), .45, coat=.3, **T(0, n=False, r=False, k='dash')), 'suit': m((1, 1, 1), .88, **T(0, r=False, k='suit')), 'plate': m((1, 1, 1), .42, coat=.3, **T(0, n=False, r=False, k='plate')), 'horse': m((1, 1, 1), .55, **T(0, k='horse'), note='painted wood, leather, wool, rosette'),
         'trim': m((.029, .026, .021), .60), 'underbody': m((.030, .028, .026), .85), 'helmet': m((.804, .728, .564), .285, coat=.5), 'visor': m((.012, .012, .014), .04, coat=1.0, opacity=.8), 'mirror': m((.9, .9, .9), .02, 1.0), 'lamp_glass': m((.96, .96, .96), .03, opacity=.14), 'lamp_reflector': m((.93, .92, .90), .08, 1.0), 'lamp_head': m((1, .811, .52), .168, emissive=[1.0, .86, .62]), 'lamp_drive': m((1, .930, .771), .153, emissive=[1.0, .92, .76]), 'lamp_tail': m((.319, .008, .004), .165, coat=.71, emissive=[1.0, .03, .02]), 'lamp_brake': m((.606, .023, .008), .158, coat=.75, emissive=[1.0, .04, .02])}
    a = dict(zero_angle=0.0, full_angle=round(-1.5 * math.pi, 6), zero_value=0, axis='local Z'); M['needles'] = {'needle_rpm': dict(a, full_value=7000, unit='rpm'), 'needle_speed': dict(a, full_value=200, unit='km/h')}; json.dump(M, open(OUT + 'materials.json', 'w'), indent=1)


ALL = dict(materials=materials, digits=digits, mask=livery_mask, decals=livery_decals, paint_nrm=paint_nrm, tyre=tyre, bright=metal_bright, dark=metal_dark, interior=interior, suit=suit, plate=plate, dash=dash, horse=horse)
if __name__ == '__main__':
    for k in sys.argv[1:] or ALL: ALL[k](); print('ok', k, flush=True)
