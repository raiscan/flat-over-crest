"""Paint every picture of the Bogey with PIL (plain python3). Usage: python3 textures.py [name ...]"""
import os, sys, math, json, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, '..', 'cockpit'))
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops, ImageMath, ImageOps
import layout as LY, badge

OUT = HERE + '/out/tex/'
os.makedirs(OUT, exist_ok=True)
FD = '/usr/share/fonts/TTF/'
LN = json.load(open(HERE + '/lines.json'))
XBI, XB, CB, CBI = 'FiraSans-ExtraBoldItalic.ttf', 'FiraSans-ExtraBold.ttf', 'FiraSansCondensed-Bold.ttf', 'FiraSansCondensed-ExtraBoldItalic.ttf'
N = 4096
PPM = N * LY.S                                                             # pixels to the metre
W, K = (244, 243, 238, 255), (22, 20, 19, 255)


def font(name, size): return ImageFont.truetype(FD + name, max(4, int(size)))
def clamp(v): return max(0, min(255, int(round(v))))
def interp(tab, x):
    if x <= tab[0][0]: return tab[0][1]
    for (a, b), (c, d) in zip(tab, tab[1:]):
        if x <= c: return b + (d - b) * (x - a) / (c - a)
    return tab[-1][1]
side_x = lambda y: interp(LN['side'], y)
belt = lambda y: interp(LN['belt'], y)


def text_img(txt, h_px, fill, fnt=XBI, stroke=0, stroke_fill=W, track=0):
    f = font(fnt, h_px * 1.35); d0 = ImageDraw.Draw(Image.new('RGBA', (8, 8))); bb = d0.textbbox((0, 0), txt, font=f, stroke_width=stroke); w = bb[2] - bb[0] + track * len(txt)
    im = Image.new('RGBA', (int(w) + 12, bb[3] - bb[1] + 12), tuple(fill[:3]) + (0,)); d = ImageDraw.Draw(im); x = 6 - bb[0]
    if not track: d.text((x, 6 - bb[1]), txt, font=f, fill=fill, stroke_width=stroke, stroke_fill=stroke_fill)
    else:
        for c in txt: d.text((x, 6 - bb[1]), c, font=f, fill=fill, stroke_width=stroke, stroke_fill=stroke_fill); x += d0.textlength(c, font=f) + track
    return im.crop(im.getbbox())


def fit(im, w=None, h=None): s = w / im.width if w else h / im.height; return im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)


# ------------------------------------------------------------------ noise that is the same on every machine
def rnd_field(w, h, cell, seed):
    a, b = max(2, math.ceil(w / cell) + 3), max(2, math.ceil(h / cell) + 3); im = Image.frombytes('L', (a, b), random.Random(seed).randbytes(a * b)); im = im.resize((int(a * cell), int(b * cell)), Image.BICUBIC); return im.crop((int(cell), int(cell), int(cell) + w, int(cell) + h))


def cloud(w, h, cells, seed):
    """several sizes of noise laid over one another, stretched to the full range"""
    out = None
    for k, c in enumerate(cells): f = rnd_field(w, h, c, seed * 31 + k); out = f if out is None else Image.blend(out, f, 1.0 / (1.6 ** k + 1.0))
    return ImageOps.autocontrast(out, cutoff=0.5)


def lev(im, lo, hi): return im.point([clamp(255 * (v - lo) / max(1e-6, hi - lo)) for v in range(256)])


def px(uv, q=1): return (uv[0] * N * q, (1 - uv[1]) * N * q)


class Chart:
    """car metres to atlas pixels for one view; paste() keeps the art upright in that view"""
    F = dict(R=LY.uv_right, L=LY.uv_left, T=LY.uv_top, F=LY.uv_front, B=LY.uv_rear); TURN = dict(R=0, L=0, F=-90, B=-90, T=0)
    def __init__(s, k): s.k = k
    def pt(s, a, b, q=1): return px(s.F[s.k](a, b), q)
    def poly(s, d, pts, fill, q=1): d.polygon([s.pt(a, b, q) for a, b in pts], fill=fill)
    def paste(s, canvas, art, a, b, w=None, h=None, rot=0):
        if w or h: art = fit(art, w and w * PPM, h and h * PPM)
        ang = s.TURN[s.k] + rot; art = art.rotate(ang, expand=True, resample=Image.BICUBIC) if ang else art; cx, cy = s.pt(a, b); canvas.alpha_composite(art, (max(0, int(cx - art.width / 2)), max(0, int(cy - art.height / 2))))


R_, L_, T_, F_, B_ = (Chart(k) for k in 'RLTFB')


# ------------------------------------------------------------------ whose colour is where
def livery_mask():
    """The checks of the seat cloth, tipped forward and picked out with the red of the rubbing strip."""
    q = 2; A, G, B = (255, 0, 0), (0, 255, 0), (0, 0, 255)
    im = Image.new('RGB', (N * q, N * q), A); d = ImageDraw.Draw(im)
    for ch in (R_, L_):
        ch.poly(d, [(-0.98, 0.16), (-0.98, 0.3360), (0.98, 0.3360), (0.98, 0.16)], G, q)
        # A field from the rear arch to the number board. Open it into checks at the leading edge.
        ch.poly(d, [(-1.285, .449), (-1.285, .732), (-.463, .732), (-.348, .449)], G, q)
        def check(u, v):
            return -.348 + .055 * u - .02875 * v, .449 + .07075 * v
        for j in range(4):
            for i in range(j % 2, 5, 2):
                ch.poly(d, [check(i, j), check(i + 1, j), check(i + 1, j + 1), check(i, j + 1)], G, q)
        ch.poly(d, [(-1.285, .732), (-.463, .732), (-.506, .710), (-1.285, .710)], B, q)
    # Offset stripe inside the bonnet crease. Carry the same little squares up to the screen.
    for x, w, col in ((.290, .140, G), (.454, .025, B)):
        T_.poly(d, [(x, .928), (x + w, .928), (x + w - .085, 1.904), (x - .085, 1.904)], col, q)
    for j in range(6):
        x = .290 + .070 * (j % 2)
        T_.poly(d, [(x + .070 * u - .0061 * (j + v), .928 + .070 * (j + v))
                    for u, v in ((0, 0), (1, 0), (1, 1), (0, 1))], A, q)
    # A black backing for the raised white letters between the rear lamps.
    for lo, hi, col in ((.738, .896, G), (.738, .751, B)):
        B_.poly(d, [(-.577, lo), (.577, lo), (.577, hi), (-.577, hi)], col, q)
    for k, c in ((1, (255, 0, 0)), (2, G), (3, B)): x, y = px(LY.SW[k], q); d.rectangle([x - 60 * q, y - 60 * q, x + 60 * q, y + 60 * q], fill=c)
    im = im.resize((N, N), Image.LANCZOS)
    im.quantize(256, method=Image.MEDIANCUT, dither=0).save(OUT + 'livery_mask.png', optimize=True)


# ------------------------------------------------------------------ stickers, all our own inventions
def pill(w, h, bg, edge, texts, r=0.30, bw=0.05):
    """a plain sticker with rounded corners: texts = [(text, font, height share, colour, middle x, middle y)]"""
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im); d.rounded_rectangle([1, 1, w - 2, h - 2], radius=int(h * r), fill=bg + (255,)); b = int(h * bw)
    if edge: d.rounded_rectangle([b, b, w - 1 - b, h - 1 - b], radius=int(h * (r - bw)), outline=edge + (255,), width=max(2, int(h * 0.035)))
    for t, f, k, c, x, y in texts:
        g = text_img(t, 200, c + (255,), f); g = fit(g, h=h * k); g = g if g.width < w * 0.90 else fit(g, w=w * 0.90); im.alpha_composite(g, (int(w * x - g.width / 2), int(h * y - g.height / 2)))
    return im


GRN, INK_, WHT, YEL = (32, 104, 52), (20, 22, 22), (242, 242, 236), (244, 200, 44)
def st_proud(): return pill(900, 190, WHT, GRN, [('GREEN AND PROUD', XB, 0.44, GRN, .5, .5)])
def st_alder(): return pill(900, 210, (18, 62, 44), (232, 224, 196), [('ALDER & PIKE', XB, 0.34, (244, 240, 224), .5, .36), ('MOTORS', XB, 0.22, YEL, .5, .72)], r=.16)
def st_tarn(): return pill(560, 170, YEL, None, [('TARN', XBI, 0.56, INK_, .41, .5), ('TYRES', CB, 0.24, INK_, .83, .5)], r=.12)
def st_kestrel(): return pill(760, 170, INK_, None, [('KESTREL', XB, 0.42, WHT, .37, .5), ('LAMPS', XB, 0.26, YEL, .82, .5)], r=.12)


def st_boing():
    """something small and round has just left the ground"""
    s = 640; q = 2; S = s * q; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); c = S / 2; d.ellipse([4, 4, S - 5, S - 5], fill=YEL + (255,)); d.ellipse([S * .035, S * .035, S * .965, S * .965], outline=INK_ + (255,), width=int(S * .018))
    hop = lambda t: S * (.60 - (.17 * math.sin(math.pi * t / .40) if t < .40 else .34 * math.sin(math.pi * (t - .40) / 1.10))); path = [(S * (.12 + .56 * k / 60), hop(k / 60)) for k in range(61)]      # one small hop, one large
    for i in range(0, 60, 4): d.line([path[i], path[i + 2]], fill=INK_ + (255,), width=int(S * .014))
    x, y = path[-1]; r = S * .088; d.ellipse([x - r, y - r, x + r, y + r], fill=(250, 250, 246, 255), outline=INK_ + (255,), width=int(S * .014))                     # a golf ball, of course
    for a, b in ((-.35, -.3), (.1, -.42), (.42, -.08), (-.08, .02), (-.45, .16), (.3, .36), (-.12, .46)): e = r * .11; d.ellipse([x + a * r - e, y + b * r - e, x + a * r + e, y + b * r + e], fill=(176, 178, 176, 255))
    t = fit(text_img('BOING', 260, GRN + (255,), XBI, 14, WHT + (255,)), w=S * .70); t = t.rotate(6, expand=True, resample=Image.BICUBIC); im.alpha_composite(t, (int(c - t.width / 2), int(S * .74 - t.height / 2))); return im.resize((s, s), Image.LANCZOS)


PLATE_AT, PLATE_WH = (0.140, 0.5935), (0.410, 0.268)                         # board on both doors, between rubbing strip and crease
ROOF_AT, ROOF_WH = (0.0, -0.760), (0.760, 0.600)


def board(wh, r=0.030):
    """white board for the number, thin black edge"""
    w, h = int(wh[0] * PPM), int(wh[1] * PPM); q = 3; im = Image.new('RGBA', (w * q, h * q), (0, 0, 0, 0)); d = ImageDraw.Draw(im); k = PPM * q; d.rounded_rectangle([0, 0, w * q - 1, h * q - 1], radius=r * k, fill=INK_ + (255,)); e = 0.0042 * k; d.rounded_rectangle([e, e, w * q - 1 - e, h * q - 1 - e], radius=(r - 0.004) * k, fill=(240, 240, 236, 255)); return im.resize((w, h), Image.LANCZOS)


def livery_decals():
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for ch in (R_, L_):
        ch.paste(im, board(PLATE_WH), *PLATE_AT); ch.paste(im, st_tarn(), 0.930, 0.8080, w=0.150); ch.paste(im, st_kestrel(), 1.145, 0.8020, w=0.205)
        ch.paste(im, text_img('BOGEY', 128, W, XBI, 9, K), -.699, .590, w=.372)
        ch.paste(im, badge.picture(180, WHT, INK_), .535, .610, w=.098)
        ch.paste(im, text_img('FOLK', 90, W, XB, 8, K, 5), .535, .523, w=.170)
    T_.paste(im, board(ROOF_WH, 0.045), *ROOF_AT, rot=-90.0)
    T_.paste(im, badge.picture(218, WHT, INK_), .309, 1.515, w=.123, rot=90)
    T_.paste(im, text_img('FOLK', 180, W, XB, 14, K, 9), -.134, 1.515, w=.625, rot=90)
    L_.paste(im, st_boing(), -1.560, 0.8300, w=0.150, rot=5); R_.paste(im, st_boing(), -1.330, 0.8300, w=0.150, rot=-5); L_.paste(im, st_proud(), -1.300, 0.8380, w=0.270); R_.paste(im, st_alder(), -0.690, 0.8180, w=0.230); L_.paste(im, st_alder(), -0.690, 0.8180, w=0.230)
    B_.paste(im, text_img('16 VALVES', 120, WHT + (255,), 'FiraSans-ExtraBold.ttf', track=10), -0.4050, 0.6950, w=0.150)
    im.save(OUT + 'livery_decals.webp', quality=90, alpha_quality=90, method=6)


def digits():
    """plain heavy figures"""
    q = 3; w, h = 2048, 256; cell = w / 10; a = Image.new('L', (w * q, h * q), 0); f = font(XB, 300 * q)
    for i in range(10):
        g = Image.new('L', (400 * q, 400 * q), 0); ImageDraw.Draw(g).text((200 * q, 200 * q), str(i), font=f, fill=255, anchor='mm'); g = g.crop(g.getbbox()); k = min((h - 28) * q / g.height, (cell - 34) * q / g.width); g = g.resize((int(min(g.width * k, (cell - 34) * q)), int((h - 28) * q)), Image.LANCZOS); a.paste(g, (int((i + .5) * cell * q - g.width / 2), 14 * q))
    a = a.resize((w, h), Image.LANCZOS); im = Image.new('RGBA', (w, h), (255, 255, 255, 0)); im.putalpha(a); im.save(OUT + 'digits.png'); S = LY.S; places = []
    for name, uv in (('door_right', LY.uv_right(*PLATE_AT)), ('door_left', LY.uv_left(*PLATE_AT))): places.append(dict(name=name, u=round(uv[0], 5), v=round(uv[1], 5), width=round(0.350 * S, 5), height=round(0.206 * S, 5), angle=0.0, color=[0.012, 0.012, 0.014]))
    uv = LY.uv_top(*ROOF_AT); places.append(dict(name='roof', u=round(uv[0], 5), v=round(uv[1], 5), width=round(0.660 * S, 5), height=round(0.440 * S, 5), angle=round(-math.pi / 2, 6), color=[0.012, 0.012, 0.014]))
    for p in places: p['v'] = round(1 - p['v'], 5); p['angle'] = -p['angle'] or 0.0              # the game counts v from the top of the picture
    json.dump(places, open(OUT + 'number.json', 'w'), indent=1)


# ------------------------------------------------------------------ height -> normal
def normal_from_height(h, strength=2.0):
    """h: 'L' picture. OpenGL normal map (green up)."""
    h = h.convert('L'); dx = h.filter(ImageFilter.Kernel((3, 3), [-1, 0, 1, -2, 0, 2, -1, 0, 1], scale=2, offset=128)); dy = h.filter(ImageFilter.Kernel((3, 3), [-1, -2, -1, 0, 0, 0, 1, 2, 1], scale=2, offset=128)); k = strength / 255.0 * 2; ev = ImageMath.lambda_eval
    fx = ev(lambda a: (a['float'](a['dx']) - 128) * k, dx=dx); fy = ev(lambda a: (a['float'](a['dy']) - 128) * k, dy=dy); ln = ev(lambda a: (a['fx'] ** 2 + a['fy'] ** 2 + 1) ** 0.5, fx=fx, fy=fy)
    r = ev(lambda a: a['convert']((-a['fx'] / a['ln'] * 0.5 + 0.5) * 255 + .5, 'L'), fx=fx, ln=ln); g = ev(lambda a: a['convert']((a['fy'] / a['ln'] * 0.5 + 0.5) * 255 + .5, 'L'), fy=fy, ln=ln); bl = ev(lambda a: a['convert']((1.0 / a['ln'] * 0.5 + 0.5) * 255 + .5, 'L'), ln=ln); return Image.merge('RGB', (r, g, bl))


def save_nrm(im, name): im.save(OUT + name, quality=dict(interior_nrm=80, tyre_nrm=84).get(name[:-4], 88), subsampling=0 if name != 'interior_nrm.jpg' else 2, optimize=True)


# ------------------------------------------------------------------ tyre, plates
def tyre():
    w, h = 2048, 512; col = Image.new('RGB', (w, h), (27, 27, 28)); d = ImageDraw.Draw(col); hgt = Image.new('L', (w, h), 128); dh = ImageDraw.Draw(hgt); rgh = Image.new('L', (w, h), 215); dr = ImageDraw.Draw(rgh); t0, t1 = int(h * .335), int(h * .665); d.rectangle([0, t0, w, t1], fill=(31, 30, 29)); dr.rectangle([0, t0, w, t1], fill=232); dh.rectangle([0, t0, w, t1], fill=96)
    for v in (0.06, 0.10, 0.30, 0.70, 0.90, 0.94): dh.line([0, v * h, w, v * h], fill=165, width=3)
    for v in (0.325, 0.675):
        for k in range(76): x = k * w / 76; dh.rectangle([x, v * h - 9, x + 6, v * h + 9], fill=175)
    for half in (0, 1):
        strip = Image.new('L', (w, int(h * 0.2)), 0); words = [fit(text_img(txt, hh, (255, 255, 255, 255), fnt), h=hh) for txt, fnt, hh in (('TARN', XBI, 62), ('HOPSCOTCH', XB, 46), ('185/55 R15', CB, 34), ('TARN', XBI, 62), ('HOPSCOTCH', XB, 46), ('RALLY', CB, 26))]
        words[-1] = words[-1].resize((109, 23))  # keep the gaps round the wheel
        gap = (w - sum(q.width for q in words)) / len(words); x = gap / 2; assert gap > 60, gap                                              # once round, and no word over the seam
        for q in words: strip.paste(255, (int(x), (strip.height - q.height) // 2), q.getchannel('A')); x += q.width + gap
        strip = strip.rotate(180) if half else strip; y0 = int(h * (0.745 if half == 0 else 0.055)); m = strip.filter(ImageFilter.GaussianBlur(0.8)); hgt.paste(ImageChops.lighter(hgt.crop((0, y0, w, y0 + strip.height)), ImageChops.add(Image.new('L', strip.size, 128), m.point(lambda v: int(v * .45)))), (0, y0)); col.paste((48, 48, 49), (0, y0), m.point(lambda v: int(v * .75))); rgh.paste(190, (0, y0), m)
    nz = cloud(w, h, (3, 2), 2).point([v // 22 for v in range(256)]); col = ImageChops.add(col, Image.merge('RGB', (nz,) * 3)); dust = Image.new('RGB', (w, h), (88, 76, 62)); groove = hgt.point(lambda v: 255 if v < 110 else 0).filter(ImageFilter.GaussianBlur(2)); col = Image.composite(dust, col, groove.point(lambda v: int(v * .40)))
    col.save(OUT + 'tyre_col.webp', quality=86, method=6); save_nrm(normal_from_height(hgt.filter(ImageFilter.GaussianBlur(1.0)), 3.0), 'tyre_nrm.jpg'); rgh.resize((1024, 256)).save(OUT + 'tyre_rgh.webp', quality=80)


def band(w, h, fn):
    """soft picture from a function of the place (0..1, 0..1), drawn small and enlarged"""
    a, b = max(2, w // 8), max(2, h // 8); im = Image.new('L', (a, b)); im.putdata([clamp(255 * fn((x + .5) / a, (y + .5) / b)) for y in range(b) for x in range(a)]); return im.resize((w, h), Image.BICUBIC)


def grime(im, seed, k=0.20):
    n = cloud(im.width, im.height, (im.width / 9, im.width / 30, 5), seed); e = Image.new('L', im.size, 0); ImageDraw.Draw(e).rectangle([im.width * .02, im.height * .05, im.width * .98, im.height * .95], fill=255); e = ImageChops.invert(e.filter(ImageFilter.GaussianBlur(im.height * .06))); m = ImageChops.add(lev(n, 120, 255), e, 1.6); return Image.composite(Image.new('RGB', im.size, (92, 78, 60)), im, m.point([clamp(v * k) for v in range(256)]))


def plate():
    im = Image.new('RGB', (1024, 1024), (236, 236, 232)); reg = 'B063 Y'
    for y0, bg, sd in ((0, (238, 238, 232), 1), (215, (242, 190, 28), 2)):
        p = Image.new('RGB', (1024, 215), bg); d = ImageDraw.Draw(p); d.rounded_rectangle([7, 7, 1016, 207], radius=18, outline=(16, 16, 16), width=7); t = fit(text_img(reg, 150, (14, 14, 14, 255), CB, track=18), h=140); t = t if t.width < 900 else fit(t, w=900); p.paste(t, ((1024 - t.width) // 2, (215 - t.height) // 2 - 6), t); f = font(CB, 19); d.text((512, 194), 'ALDER & PIKE MOTORS', fill=(30, 30, 30), font=f, anchor='mm'); p = grime(p, sd, 0.10); im.paste(p, (0, y0))
    im.save(OUT + 'plate_col.webp', quality=90, method=6)


def lplate():
    """white square of eighteen centimetres with a plain red L of our own; no lacquer"""
    s = 512; q = 3; n = int(s * .875); im = Image.new('RGB', (n * q, n * q), (240, 239, 233)); d = ImageDraw.Draw(im); u = n * q / 180.0; d.rounded_rectangle([45 * u, 27 * u, 78 * u, 153 * u], radius=2.0 * u, fill=(200, 26, 28)); d.rounded_rectangle([45 * u, 121 * u, 139 * u, 153 * u], radius=2.0 * u, fill=(200, 26, 28)); im = im.resize((n, n), Image.LANCZOS)
    f = cloud(n, n, (120, 34, 8), 6).point([228 + v * 27 // 255 for v in range(256)]); im = ImageChops.multiply(im, Image.merge('RGB', (f, f, f.point([clamp(v * .985) for v in range(256)])))); d = ImageDraw.Draw(im); rn = random.Random(3)
    for k in range(26): x, y, l, a = rn.randrange(n), rn.randrange(n), rn.randrange(6, 50), rn.gauss(.3, .5); c = im.getpixel((x, y)); d.line([x, y, x + l * math.cos(a), y + l * math.sin(a)], fill=tuple(clamp(v * .88 + 8) for v in c), width=1)
    im = grime(im, 7, 0.16); d = ImageDraw.Draw(im)
    for x in (.10, .90): d.ellipse([x * n - 5, .080 * n - 5, x * n + 5, .080 * n + 5], fill=(60, 54, 46))
    out = Image.new('RGB', (s, s), (214, 210, 198)); out.paste(im, (0, 0)); d = ImageDraw.Draw(out)
    for y0, y1, c in ((0, 180, (206, 204, 196)), (180, 350, (186, 158, 108)), (350, 512, (204, 206, 200))): d.rectangle([n, y0, s, y1], fill=c)
    out.save(OUT + 'lplate_col.webp', quality=92, method=6)


def flute():
    """ribs of the lamp glass: 32 to the tile, a tile is a sixth of a metre"""
    s = 512; row = Image.new('L', (s, 1)); row.putdata([int(128 + 46 * (1 - abs(2 * ((x % 16) / 16.0) - 1) - .5) * 2) for x in range(s)]); save_nrm(normal_from_height(row.resize((s, s)).filter(ImageFilter.GaussianBlur(0.7)), 0.8), 'lamp_flute_nrm.jpg')


# ------------------------------------------------------------------ cabin
EXTRA = dict(felt=(38, 122, 60), dot=(240, 240, 232), frog=(64, 164, 58), belly=(206, 220, 128), spot=(30, 104, 44), eye=(14, 14, 13), seam=(222, 222, 214), tape=(168, 170, 172), ball=(238, 238, 232), note=(246, 226, 104), gold=(214, 172, 60), rubber=(24, 24, 25), chalk=(206, 204, 196), grey=(120, 122, 124), red=(176, 34, 26), sill=(50, 51, 53))


def interior():
    """strips: vinyl 0-320, the check 320-416, black cord 416-512, headliner 512-672, glove leather 672-800, string knit 800-848, pierced leather 848-896, sixteen plain colours, eight plain colours of the kit"""
    import paint as P
    s = 1024; vin = (29, 29, 31); col = Image.new('RGB', (s, s), vin); hgt = Image.new('L', (s, s), 128); rgh = Image.new('L', (s, s), 160); g = P.pat('leather', 1024, 384); gray = lambda im: Image.merge('RGB', (im,) * 3)
    col.paste(P.hide(vin, 320, 0, .80, 1.22), (0, 0)); hgt.paste(g.point(lambda v: 92 + v * 66 // 255), (0, 0)); rgh.paste(g.point(lambda v: 178 - v * 36 // 255), (0, 0)); tri = lambda a, p: abs((a + p / 2) % p - p / 2)                       # distance from the nearest multiple of p: the same on both sides of every fold
    def woven(h, pick, seed):
        w = Image.new('RGB', (s, h)); w.putdata([pick(x, y) for y in range(h) for x in range(s)]); n = rnd_field(s, h, 2, seed).point([218 + v * 37 // 255 for v in range(256)]); return ImageChops.multiply(w, gray(n))
    gr, bk, wh = (34, 126, 58), (17, 18, 18), (232, 232, 222); px_ = 1024 / 11
    def one(a, p): t = tri(a, p) / p; return bk if t < .125 else wh if .215 < t < .262 else bk if t > .440 else gr
    XX, YY = [one(x, px_) for x in range(s)], [one(y, 96) for y in range(96)]
    col.paste(woven(96, lambda x, y: XX[x] if (x // 2 + y // 2) % 2 else YY[y], 3), (0, 320)); weave = Image.new('L', (s, 96)); weave.putdata([150 if (x // 2 + y // 2) % 2 else 108 for y in range(96) for x in range(s)]); hgt.paste(weave, (0, 320)); rgh.paste(236, (0, 320, s, 512))
    cord = Image.new('L', (s, 1)); cord.putdata([int(128 + 70 * math.cos(2 * math.pi * x / 8)) for x in range(s)]); cord = cord.resize((s, 96)); col.paste(ImageOps.colorize(cord, (12, 12, 13), (40, 41, 43)), (0, 416)); hgt.paste(cord, (0, 416))
    lin = (150, 151, 148); su = P.pat('suede', 1024, 224).crop((0, 0, 1024, 160)); hl = ImageOps.colorize(su, P.mul(lin, .95), P.mul(lin, 1.04), lin); col.paste(hl, (0, 512)); hgt.paste(su.point(lambda v: 130 + v * 20 // 255), (0, 512)); rgh.paste(230, (0, 512, s, 672))
    col.paste(P.hide((58, 50, 44), 128, 60, .70, 1.16), (0, 672)); hgt.paste(g.crop((0, 60, s, 188)).point(lambda v: 82 + v * 80 // 255), (0, 672)); rgh.paste(178, (0, 672, s, 800))
    def knit(x, y): u, v = (x % 12) / 12, ((y + (6 if (x // 12) % 2 else 0)) % 12) / 12; return .55 + .45 * math.sin(math.pi * u) * math.sin(math.pi * v) ** .6
    kn = Image.new('L', (s, 48)); kn.putdata([int(255 * knit(x, y)) for y in range(48) for x in range(s)]); col.paste(ImageOps.colorize(kn, (120, 104, 76), (232, 216, 178)), (0, 800)); hgt.paste(kn.point(lambda v: 70 + v * 110 // 255), (0, 800)); rgh.paste(236, (0, 800, s, 848))
    gl = P.hide((25, 25, 27), 48, 100, .80, 1.20); hg = g.crop((0, 100, s, 148)).point(lambda v: 100 + v * 50 // 255); d1, d2 = ImageDraw.Draw(gl), ImageDraw.Draw(hg)
    for y in range(3, 48, 6):
        for x in range(3 + (y // 6 % 2) * 4, s, 8): d1.rectangle([x, y, x + 1, y + 1], fill=(8, 8, 9)); d2.rectangle([x, y, x + 1, y + 1], fill=60)
    col.paste(gl, (0, 848)); hgt.paste(hg, (0, 848)); rgh.paste(150, (0, 848, s, 896)); d = ImageDraw.Draw(col); dr = ImageDraw.Draw(rgh); dh = ImageDraw.Draw(hgt); dh.rectangle([0, 896, s, s], fill=128)
    for i, (k, c) in enumerate(EXTRA.items()): d.rectangle([i * 64, 896, i * 64 + 63, 929], fill=c); dr.rectangle([i * 64, 896, i * 64 + 63, 929], fill=dict(felt=235, note=235, ball=62, frog=96, belly=110, spot=96, eye=40).get(k, 150))
    for i, (c, r) in enumerate((((16, 16, 17), 150), ((172, 28, 22), 140), ((214, 198, 164), 210), ((234, 230, 216), 220), ((25, 25, 27), 170), ((58, 50, 44), 170), ((226, 226, 220), 180), ((214, 136, 30), 150))): d.rectangle([i * 128, 930, i * 128 + 127, 1023], fill=c); dr.rectangle([i * 128, 930, i * 128 + 127, 1023], fill=r)
    col.save(OUT + 'interior_col.webp', quality=91, method=6); save_nrm(normal_from_height(hgt.filter(ImageFilter.GaussianBlur(.6)), 1.5), 'interior_nrm.jpg'); rgh.resize((512, 512), Image.BILINEAR).save(OUT + 'interior_rgh.webp', quality=82)


def metal():
    import paint as P
    P.metal(save_nrm, normal_from_height, OUT, turned=False)


def dash():
    """dials, warning lamps, wireless, switches, labels: places in art/cockpit/kit.py and interior.py"""
    import paint as P
    s = 1024; col = Image.new('RGB', (s, s), (17, 17, 18)); ink = (240, 240, 234); F = dict(ink=ink, ground=(12, 12, 13), fnt=P.CB, ring=False); bad = badge.picture(58, (214, 214, 208))
    col.paste(P.face(384, 8, 1, 3, red=7.4, unit='x1000', numsize=.175, zone=[(7.4, 8, (210, 44, 30))], mark=(bad, .335), **F), (0, 0)); col.paste(P.face(384, 220, 20, 1, labels=['%d' % v if v % 40 == 0 else '' for v in range(0, 221, 20)], unit='km/h', numsize=.150, mark=(bad, .335), **F), (384, 0))
    k = 4; im = Image.new('RGB', (512 * k, 64 * k), (13, 13, 14)); d = ImageDraw.Draw(im); L = k                                          # oil, battery, brake, indicators, full beam, fuel; all of them out
    for i, c in enumerate(((196, 36, 26), (196, 36, 26), (196, 36, 26), (40, 160, 72), (44, 96, 200), (226, 148, 26))):
        x = (42 + 85.6 * i) * L; y = 32 * L; d.rounded_rectangle([x - 34 * L, 8 * L, x + 34 * L, 56 * L], radius=5 * L, fill=P.mul(c, .22)); o = P.mul(c, .85); w = 3 * L
        if i == 0: d.polygon([(x - 18 * L, y - 2 * L), (x + 8 * L, y - 2 * L), (x + 20 * L, y - 10 * L), (x + 12 * L, y + 11 * L), (x - 14 * L, y + 11 * L)], outline=o, width=w); d.line([x - 8 * L, y - 2 * L, x - 8 * L, y - 9 * L], fill=o, width=w)
        elif i == 1: d.rectangle([x - 18 * L, y - 8 * L, x + 18 * L, y + 12 * L], outline=o, width=w); d.line([x - 12 * L, y + 2 * L, x - 4 * L, y + 2 * L], fill=o, width=w); d.line([x + 4 * L, y + 2 * L, x + 12 * L, y + 2 * L], fill=o, width=w); d.line([x + 8 * L, y - 2 * L, x + 8 * L, y + 6 * L], fill=o, width=w)
        elif i == 2: d.ellipse([x - 13 * L, y - 13 * L, x + 13 * L, y + 13 * L], outline=o, width=w); d.text((x, y), '!', fill=o, font=P.font(P.CB, 22 * L), anchor='mm'); d.arc([x - 20 * L, y - 20 * L, x + 20 * L, y + 20 * L], 140, 220, fill=o, width=w); d.arc([x - 20 * L, y - 20 * L, x + 20 * L, y + 20 * L], -40, 40, fill=o, width=w)
        elif i == 3: d.polygon([(x - 22 * L, y), (x - 9 * L, y - 12 * L), (x - 9 * L, y + 12 * L)], fill=o); d.polygon([(x + 22 * L, y), (x + 9 * L, y - 12 * L), (x + 9 * L, y + 12 * L)], fill=o)
        elif i == 4: d.chord([x - 6 * L, y - 13 * L, x + 22 * L, y + 13 * L], 90, 270, outline=o, width=w); [d.line([x - 20 * L, y + j * 6 * L, x - 6 * L, y + j * 6 * L], fill=o, width=w) for j in (-1, 0, 1)]
        else: d.rectangle([x - 11 * L, y - 14 * L, x + 5 * L, y + 14 * L], outline=o, width=w); d.line([x + 5 * L, y - 8 * L, x + 13 * L, y - 3 * L, x + 13 * L, y + 9 * L], fill=o, width=w)
    col.paste(im.resize((512, 64), Image.LANCZOS), (0, 640))
    # three round heater controls: warmth, where to, how much
    q = 3; im = Image.new('RGB', (512 * q, 256 * q), (22, 22, 23)); d = ImageDraw.Draw(im)
    for j in range(3):
        cx, cy = (85.3 + 170.7 * j) * q, 128 * q; R = 72 * q
        for t in range(-130, 131, 2):
            a = math.radians(t - 90); f = (t + 130) / 260; c = (int(40 + 180 * f), int(96 - 50 * f), int(206 - 170 * f)) if j == 0 else (210, 210, 204); w = (4 if j != 2 else 1.5 + 8 * f) * q; p = (cx + R * math.cos(a), cy + R * math.sin(a))
            if j != 1: d.ellipse([p[0] - w / 2, p[1] - w / 2, p[0] + w / 2, p[1] + w / 2], fill=c)
        for t, txt in ((-128, ('COLD', 'FEET', 'OFF')[j]), (128, ('HOT', 'FACE', 'GALE')[j])): a = math.radians(t - 90); d.text((cx + 1.02 * R * math.cos(a) * (1 if j == 1 else .92), cy + R * math.sin(a) + 34 * q), txt, fill=(214, 214, 208), font=P.font(P.CB, 23 * q), anchor='mm')
        if j == 1: [d.line([cx + R * .92 * math.cos(math.radians(t - 90)), cy + R * .92 * math.sin(math.radians(t - 90)), cx + R * 1.10 * math.cos(math.radians(t - 90)), cy + R * 1.10 * math.sin(math.radians(t - 90))], fill=(210, 210, 204), width=4 * q) for t in (-120, -60, 0, 60, 120)]
    col.paste(im.resize((512, 256), Image.LANCZOS), (512, 512))
    # wireless with a cassette in it
    q = 4; im = Image.new('RGB', (256 * q, 128 * q), (20, 20, 21)); d = ImageDraw.Draw(im); d.rectangle([4 * q, 4 * q, 252 * q, 124 * q], outline=(120, 122, 124), width=q); d.rectangle([14 * q, 12 * q, 242 * q, 44 * q], fill=(16, 44, 26)); f = P.font(P.CB, 15 * q)
    for i, t in enumerate(('88', '92', '96', '100', '104', '108')): d.text(((30 + 39 * i) * q, 22 * q), t, fill=(128, 214, 132), font=f, anchor='mm')
    for i in range(41): x = (30 + 195 * i / 40) * q; d.line([x, 33 * q, x, (41 if i % 8 == 0 else 38) * q], fill=(128, 214, 132), width=q)
    d.line([147 * q, 13 * q, 147 * q, 43 * q], fill=(230, 60, 36), width=2 * q); d.rectangle([34 * q, 56 * q, 222 * q, 92 * q], fill=(6, 6, 6)); d.rectangle([40 * q, 60 * q, 216 * q, 90 * q], fill=(226, 220, 200)); d.text((128 * q, 75 * q), 'SONGS ABOUT FROGS', fill=(30, 70, 44), font=P.font(P.CB, 17 * q), anchor='mm')
    for i in range(5): d.rounded_rectangle([(20 + 45 * i) * q, 101 * q, (56 + 45 * i) * q, 117 * q], radius=2 * q, fill=(52, 53, 55), outline=(96, 98, 100), width=q); d.text(((38 + 45 * i) * q, 109 * q), str(i + 1), fill=(224, 224, 218), font=P.font(P.CB, 11 * q), anchor='mm')
    col.paste(im.resize((256, 128), Image.LANCZOS), (256, 384))
    # four switches: lamps, spot lamps, rear window, rear fog lamp
    q = 6; im = Image.new('RGB', (256 * q, 64 * q), (18, 18, 19)); d = ImageDraw.Draw(im); w = 3 * q
    for i in range(4):
        x, y = (32 + 64 * i) * q, 32 * q; o = (96, 214, 112) if i == 1 else (214, 214, 208)
        if i in (0, 1, 3): r = 13 * q; d.chord([x - 6 * q, y - r, x + 20 * q, y + r], 90, 270, outline=o, width=w); [d.line([x - 22 * q, y + j * 6 * q + (4 * q if i == 0 else 0), x - 7 * q, y + j * 6 * q], fill=o, width=w) for j in (-1, 0, 1)]
        else: d.rounded_rectangle([x - 20 * q, y - 13 * q, x + 20 * q, y + 13 * q], radius=4 * q, outline=o, width=w); [d.arc([x + (j * 10 - 4) * q, y - 9 * q, x + (j * 10 + 4) * q, y + 9 * q], 90, 270, fill=o, width=w) for j in (-1, 0, 1)]
        if i == 3: d.line([x - 14 * q, y - 14 * q, x - 14 * q, y + 14 * q], fill=o, width=w)
    col.paste(im.resize((256, 64), Image.LANCZOS), (256, 512))
    col.paste(P.tape_label((384, 64), ['GREEN MEANS GO'], [(28, 104, 52)], k=.60), (0, 704)); col.paste(P.tape_label((384, 64), ['NOD IF YOU AGREE'], [(158, 24, 24)], k=.60), (0, 768))
    im = Image.new('RGB', (768, 768), (17, 17, 18)); d = ImageDraw.Draw(im); d.ellipse([10, 10, 757, 757], fill=(222, 226, 214)); d.ellipse([40, 40, 727, 727], outline=GRN, width=18); d.text((384, 250), 'PASSED', fill=GRN, font=P.font(P.CB, 150), anchor='mm'); d.text((384, 410), '06  85', fill=(40, 40, 44), font=P.font(P.CB, 190), anchor='mm'); d.text((384, 570), 'with a grin', fill=(150, 50, 40), font=P.font('FiraSans-MediumItalic', 84), anchor='mm'); col.paste(im.resize((256, 256), Image.LANCZOS), (768, 256))
    b = badge.picture(248, (226, 226, 220), (18, 18, 19)); im = Image.new('RGB', (256, 256), (18, 18, 19)); im.paste(b, (4, 4), b); col.paste(im, (768, 768))
    im = Image.new('RGB', (768, 768), (26, 26, 27)); d = ImageDraw.Draw(im); w = (226, 226, 220); d.rounded_rectangle([20, 20, 747, 747], radius=60, outline=(120, 122, 124), width=12); [d.line([x, 240, x, 528], fill=w, width=26) for x in (214, 384, 554)]; d.line([214, 384, 554, 384], fill=w, width=26); [d.text((x, y), t, fill=w, font=P.font(P.CB, 150), anchor='mm') for x, y, t in ((214, 150, '1'), (384, 150, '3'), (554, 150, '5'), (214, 622, '2'), (384, 622, '4'), (554, 622, 'R'))]; col.paste(im.resize((256, 256), Image.LANCZOS), (0, 384))
    col.paste(P.engraved((384, 128), [('FOLK MOTOR WORKS', .5, .27, .19, P.CB), ('MODEL BOGEY     No 08416', .5, .52, .17, P.CS), ('COLOUR: GREEN, OBVIOUSLY', .5, .77, .115, P.CM)], ground=(168, 168, 166), ink=(20, 20, 22)), (384, 768)); d = ImageDraw.Draw(col)
    for i, c in enumerate(((12, 12, 13), P.CREAM, (206, 30, 22), (240, 84, 24), (236, 236, 230), (92, 92, 96), (24, 24, 25), (44, 122, 63))): d.rectangle([i * 64, 960, i * 64 + 63, 1023], fill=c)
    col.save(OUT + 'dash_col.webp', quality=92, method=6); Image.new('L', (64, 64), 150).save(OUT + 'dash_rgh.webp', quality=88)


def suit():
    """overalls in charcoal, plain; the four plain fields are where interior.py looks: black, green for the stripes, white"""
    s = 512; im = Image.new('RGB', (s, s), (46, 49, 52)); d = ImageDraw.Draw(im); d.rectangle([256, 384, 383, 511], fill=(24, 24, 25)); d.rectangle([384, 384, 511, 511], fill=(44, 122, 63)); d.rectangle([256, 256, 511, 383], fill=(228, 226, 216)); n = cloud(s, s, (60, 16, 3), 9).point([214 + v * 41 // 255 for v in range(256)]); im = ImageChops.multiply(im, Image.merge('RGB', (n,) * 3)); im.save(OUT + 'suit_col.webp', quality=88, method=6)
    h = Image.new('L', (s, s), 128); dh = ImageDraw.Draw(h); [dh.line([0, k, s, k + 14], fill=104, width=3) for k in range(0, s, 46)]; h = ImageChops.add(h, cloud(s, s, (9, 3), 13).point([v // 7 for v in range(256)])); save_nrm(normal_from_height(h.filter(ImageFilter.GaussianBlur(1.0)), 1.5), 'suit_nrm.jpg'); Image.new('L', (64, 64), 226).save(OUT + 'suit_rgh.webp', quality=80)


def materials_json():
    t = lambda **k: k
    M = {
        'paint': dict(base=[0.8, 0.8, 0.8], roughness=0.32, metallic=0.0, clearcoat=1.0, textures=t(mask='livery_mask.png', decals='livery_decals.webp'), note='base = mask.r*primary + mask.g*secondary + mask.b*accent, then decals over by alpha'),
        'trim': dict(base=[0.018, 0.019, 0.021], roughness=0.49, metallic=0.0, clearcoat=0.0, note='deep black plastic'),
        'metal_bright': dict(base=[0.80, 0.80, 0.82], roughness=0.25, metallic=1.0, clearcoat=0.0, textures=t(color='metal_col.webp', normal='metal_nrm.jpg', roughness='metal_rgh.webp')),
        'metal_dark': dict(base=[0.115, 0.112, 0.109], roughness=0.42, metallic=1.0, clearcoat=0.0),
        'rim': dict(base=[0.260, 0.270, 0.285], roughness=0.29, metallic=0.0, clearcoat=0.56, road=[.411, .422, .415, .347, .48], note='dark silver wheels'),
        'tyre': dict(base=[1, 1, 1], roughness=0.85, metallic=0.0, clearcoat=0.0, textures=t(color='tyre_col.webp', normal='tyre_nrm.jpg', roughness='tyre_rgh.webp')),
        'disc': dict(base=[0.36, 0.33, 0.31], roughness=0.38, metallic=1.0, clearcoat=0.0),
        'glass': dict(base=[0.72, 0.80, 0.76], roughness=0.0, metallic=0.0, clearcoat=0.0, opacity=0.25, note='thin tinted glass, double sided'),
        'lamp_glass': dict(base=[0.96, 0.96, 0.96], roughness=0.02, metallic=0.0, clearcoat=0.0, opacity=0.15, textures=t(normal='lamp_flute_nrm.jpg'), note='uv = metres x 6 across the car'),
        'mirror': dict(base=[0.9, 0.9, 0.9], roughness=0.02, metallic=1.0, clearcoat=0.0), 'lamp_reflector': dict(base=[0.93, 0.93, 0.93], roughness=0.06, metallic=1.0, clearcoat=0.0),
        'lamp_head': dict(base=[1.0, 0.91, 0.735], roughness=0.185, metallic=0.0, clearcoat=0.0, emissive=[1.0, 0.90, 0.72]), 'lamp_drive': dict(base=[1.0, 0.95, 0.84], roughness=0.2, metallic=0.0, clearcoat=0.0, emissive=[1.0, 0.92, 0.76]),
        'lamp_tail': dict(base=[0.215, 0.005, 0.008], roughness=0.22, metallic=0.0, clearcoat=0.65, emissive=[1.0, 0.03, 0.02]), 'lamp_brake': dict(base=[0.43, 0.014, 0.008], roughness=0.19, metallic=0.0, clearcoat=0.70, emissive=[1.0, 0.04, 0.02]),
        'lamp_reverse': dict(base=[0.50, 0.50, 0.49], roughness=0.35, metallic=0.0, clearcoat=0.4, emissive=[1.0, 1.0, 0.95]), 'lamp_indicator': dict(base=[0.74, 0.19, 0.008], roughness=0.21, metallic=0.0, clearcoat=0.6, emissive=[1.0, 0.45, 0.02]),
        'interior': dict(base=[1, 1, 1], roughness=0.6, metallic=0.0, clearcoat=0.0, textures=t(color='interior_col.webp', normal='interior_nrm.jpg', roughness='interior_rgh.webp')), 'dash': dict(base=[1, 1, 1], roughness=0.7, metallic=0.0, clearcoat=0.0, textures=t(color='dash_col.webp', roughness='dash_rgh.webp')),
        'harness': dict(base=[0.480, 0.030, 0.020], roughness=0.85, metallic=0.0, clearcoat=0.0), 'cage': dict(base=[0.495, 0.523, 0.518], roughness=0.345, metallic=0.0, clearcoat=0.3),
        'suit': dict(base=[1, 1, 1], roughness=0.88, metallic=0.0, clearcoat=0.0, textures=t(color='suit_col.webp', normal='suit_nrm.jpg', roughness='suit_rgh.webp')), 'helmet': dict(base=[0.82, 0.82, 0.79], roughness=0.30, metallic=0.0, clearcoat=0.7), 'visor': dict(base=[0.01, 0.01, 0.012], roughness=0.03, metallic=0.0, clearcoat=1.0, opacity=0.8),
        'plate': dict(base=[1, 1, 1], roughness=0.5, metallic=0.0, clearcoat=0.0, textures=t(color='plate_col.webp')), 'lplate': dict(base=[1, 1, 1], roughness=0.55, metallic=0.0, clearcoat=0.0, textures=t(color='lplate_col.webp'), note='learner plates, their string and tape: no lacquer'),
        'underbody': dict(base=[0.026, 0.025, 0.025], roughness=0.85, metallic=0.0, clearcoat=0.0)}
    M['needles'] = {'needle_rpm': dict(zero_angle=0.0, full_angle=round(-1.5 * math.pi, 6), zero_value=0, full_value=8000, unit='rpm', axis='local Z'), 'needle_speed': dict(zero_angle=0.0, full_angle=round(-1.5 * math.pi, 6), zero_value=0, full_value=220, unit='km/h', axis='local Z')}; json.dump(M, open(OUT + 'materials.json', 'w'), indent=1)


if __name__ == '__main__':
    only = sys.argv[1:]
    for k, fn in dict(json=materials_json, flute=flute, digits=digits, mask=livery_mask, decals=livery_decals, tyre=tyre, plate=plate, lplate=lplate, interior=interior, metal=metal, dash=dash, suit=suit).items():
        if not only or k in only: fn(); print('ok', k, flush=True)
