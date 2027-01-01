"""Paint every texture with PIL (system python3). Usage: python3 textures.py"""
import os, sys, math, json, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops, ImageMath
import layout as LY
sys.path.insert(1, os.path.dirname(HERE))
import rally_fasteners as fasteners

OUT = HERE + '/out/tex/'
os.makedirs(OUT, exist_ok=True)
FD = '/usr/share/fonts/TTF/'


def font(name, size):
    for n in (name, 'FiraSans-ExtraBoldItalic.ttf', 'DejaVuSans-Bold.ttf'):
        p = FD + n
        if os.path.exists(p):
            return ImageFont.truetype(p, int(size))
    return ImageFont.load_default()


XBI = 'FiraSans-ExtraBoldItalic.ttf'; XB = 'FiraSans-ExtraBold.ttf'; CBI = 'FiraSansCondensed-ExtraBoldItalic.ttf'
CB = 'FiraSansCondensed-ExtraBold.ttf'; BK = 'FiraSans-BlackItalic.ttf'
HV = 'FiraSans-Heavy.ttf' if os.path.exists(FD + 'FiraSans-Heavy.ttf') else XB      # the plain, broad letters of KITAMI and FUBUKI
N = 4096
PPM = N * LY.S
SSAA = 1


def text_img(txt, h_px, fill, fnt=XBI, stroke=0, stroke_fill=(255, 255, 255, 255), track=0):
    f = font(fnt, h_px * 1.25)
    d0 = ImageDraw.Draw(Image.new('RGBA', (8, 8)))
    if track:
        w = sum(d0.textlength(c, font=f) + track for c in txt)
        bb = d0.textbbox((0, 0), txt, font=f, stroke_width=stroke)
        im = Image.new('RGBA', (int(w + 4 * stroke + 8), int(bb[3] - bb[1] + 4 * stroke + 8)), (0, 0, 0, 0))
        d = ImageDraw.Draw(im); x = stroke + 2
        for c in txt:
            d.text((x, stroke + 2 - bb[1]), c, font=f, fill=fill, stroke_width=stroke, stroke_fill=stroke_fill)
            x += d0.textlength(c, font=f) + track
        return im.crop(im.getbbox())
    bb = d0.textbbox((0, 0), txt, font=f, stroke_width=stroke)
    im = Image.new('RGBA', (bb[2] - bb[0] + 8, bb[3] - bb[1] + 8), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((4 - bb[0], 4 - bb[1]), txt, font=f, fill=fill, stroke_width=stroke, stroke_fill=stroke_fill)
    return im.crop(im.getbbox())


def fit_w(im, w_px):
    s = w_px / im.width
    return im.resize((max(1, int(im.width * s)), max(1, int(im.height * s))), Image.LANCZOS)


def fit_h(im, h_px):
    s = h_px / im.height
    return im.resize((max(1, int(im.width * s)), max(1, int(im.height * s))), Image.LANCZOS)


def px(uv):
    return (uv[0] * N * SSAA, (1 - uv[1]) * N * SSAA)


class Chart:
    """Maps car metres to atlas pixels for one view; paste() keeps art upright for that view."""
    def __init__(s, kind):
        s.kind = kind

    def pt(s, a, b):
        k = s.kind
        if k == 'R': return px(LY.uv_right(a, b))
        if k == 'L': return px(LY.uv_left(a, b))
        if k == 'T': return px(LY.uv_top(a, b))       # (x, y)
        if k == 'F': return px(LY.uv_front(a, b))     # (x, z)
        if k == 'B': return px(LY.uv_rear(a, b))
        if k == 'WT': return px((LY.WING_T[0] + (a + 0.8) * LY.S, LY.WING_T[1] + (b + 2.07) * LY.S))
        if k == 'WB': return px((LY.WING_B[0] + (a + 0.8) * LY.S, LY.WING_B[1] + (b + 2.07) * LY.S))

    def paste(s, canvas, art, a, b, w_m=None, h_m=None, rot=0):
        """Centre art at car coords (a, b). rot: extra rotation in the view (deg CCW)."""
        if w_m:
            art = fit_w(art, w_m * PPM)
        elif h_m:
            art = fit_h(art, h_m * PPM)
        base = {'R': 0, 'L': 0, 'F': -90, 'B': -90, 'WT': 0, 'WB': 0}.get(s.kind, 0)
        ang = base + rot
        if ang:
            art = art.rotate(ang, expand=True, resample=Image.BICUBIC)
        cx, cy = s.pt(a, b)
        canvas.alpha_composite(art, (int(cx - art.width / 2), int(cy - art.height / 2)))

    def poly(s, draw, pts, fill):
        draw.polygon([s.pt(a, b) for a, b in pts], fill=fill)


R_, L_, T_, F_, B_ = Chart('R'), Chart('L'), Chart('T'), Chart('F'), Chart('B')
PINS = (.460, 1.860, .091, 77)  # x, y, plate width, angle in the bonnet chart


def sstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------------ livery mask: driven snow
def flow(k, y):
    """height of the wind line number k (0..1) at y: a fan that is wide at the tail and narrow at the nose"""
    s = (2.14 - y) / 4.34
    return (0.470 + 0.235 * k) * (1 - s) + (0.225 + 0.730 * k) * s + 0.012 * math.sin(3.1 * y + 5 * k)


def streak(ch, d, line, a, b, w, fill, n=26, blunt=0.0):
    """a tapered stroke along line(t), from its thick end a to its point b"""
    up, lo = [], []
    for i in range(n + 1):
        f = i / n; t = a + (b - a) * f; h = w * (1 - f) ** 0.75 * min(1.0, (f + 0.004) / 0.03 if blunt else 1.0) / 2
        p = line(t); up.append((p[0], p[1] + h) if ch.kind not in 'T' else (p[0] + h, p[1])); lo.append((p[0], p[1] - h) if ch.kind not in 'T' else (p[0] - h, p[1]))
    ch.poly(d, up + lo[::-1], fill)


def disc(ch, d, a, b, r, fill):
    x, y = ch.pt(a, b); q = r * PPM * SSAA; d.ellipse([x - q, y - q, x + q, y + q], fill=fill)


def livery_mask():
    global SSAA
    SSAA = 2
    NN = N * SSAA
    im = Image.new('RGB', (NN, NN), (255, 0, 0)); d = ImageDraw.Draw(im)
    G = (0, 255, 0); Bc = (0, 0, 255); Rc = (255, 0, 0)
    rnd = random.Random(1997); lines = []
    n = 25
    for i in range(n):                                       # long strokes that grow together at the tail
        k = (i + 0.5) / n; r = rnd.random(); reach = (0.62, 1.55, 0.95, 2.45, 0.75, 1.90, 1.15, 3.10)[i % 8] + 0.35 * (r - 0.5)
        lines.append((k, -2.26 + reach, 0.0325 + 0.010 * rnd.random()))
    dashes = []
    for i in range(46):                                      # torn-off flurries ahead of them, fewer and finer towards the nose
        k = rnd.random(); y0 = -1.35 + 3.2 * rnd.random() ** 1.7; L = 0.10 + 0.34 * rnd.random(); w = (0.020 - 0.0042 * (y0 + 1.35)) * (0.55 + 0.7 * rnd.random()); dashes.append((k, y0, L, w, rnd.random() < 0.30))
    flakes = [(rnd.random(), -1.7 + 3.5 * rnd.random() ** 1.5, 0.0035 + 0.0065 * rnd.random(), rnd.random() < 0.35) for _ in range(64)]
    for ch in (R_, L_):
        for k, head, w in lines:
            streak(ch, d, lambda t, k=k: (t, flow(k, t)), -2.30, head, w * 1.12, G)
        for i, (k, head, w) in enumerate(lines):             # white cores in some of the gaps
            if i % 4 == 1: streak(ch, d, lambda t, k=k: (t, flow(k + 0.021, t)), -1.95 + 0.1 * (i % 3), head + 0.42, 0.0125, Bc, blunt=1.0)
        for k, y0, L, w, wh in dashes: streak(ch, d, lambda t, k=k: (t, flow(k, t)), y0, y0 + L, w, Bc if wh else G, blunt=1.0)
        for k, y0, r, wh in flakes: disc(ch, d, y0, flow(k, y0), r, Bc if wh else G)
        # The gust parts around the name, then trails out behind the big snow crystal.
        ch.poly(d, [(.065, .571), (.065, .749), (-.545, .754), (-.937, .790),
                    (-.819, .751), (-1.031, .730), (-.833, .705), (-1.164, .664),
                    (-.806, .629), (-.958, .594), (-.723, .590), (-.813, .549), (-.52, .572)], Rc)
    # tail: the same strokes come round the corner and run out towards the middle, which stays free for the name
    for sx in (-1, 1):
        B_.poly(d, [(sx * 0.70, flow(0, -2.2)), (sx * 0.99, flow(0, -2.2)), (sx * 0.99, flow(1, -2.2)), (sx * 0.70, flow(1, -2.2))], G)       # closed round the corner, so that no gap ends at the seam
        for i, (k, head, w) in enumerate(lines):
            z = flow(k, -2.2); end = (0.33, 0.60, 0.49, 0.62, 0.41, 0.56, 0.30)[(i + (sx > 0)) % 7] + 0.05 * (rnd.random() - 0.5)
            if 0.425 < z < 0.600: end = max(end, 0.45 + 0.10 * rnd.random())
            streak(B_, d, lambda t, z=z, sx=sx: (sx * t, z + 0.010 * math.sin(7 * (t - 0.70)) * math.cos(9 * z)), 0.70, end, w * 1.25, G)
            if i % 3 == 0: q = 0.40 + 0.10 * rnd.random(); streak(B_, d, lambda t, z=z, sx=sx: (sx * t, z - 0.014), q, q - 0.07 - 0.07 * rnd.random(), 0.008 + 0.005 * rnd.random(), G, blunt=1.0) if not 0.40 < z < 0.62 else None      # a few torn off
            if i % 5 == 2: streak(B_, d, lambda t, z=z, sx=sx: (sx * t, z + 0.017), 0.68, max(0.44, end - 0.12), 0.010, Bc, blunt=1.0)
    # deck and bonnet
    x = -0.86
    while x < 0.86:                                          # strokes of unequal width and length, as the wind leaves them
        w = 0.030 + 0.060 * rnd.random(); reach = 0.20 + 0.62 * rnd.random() ** 1.6 * (0.55 + 0.45 * w / 0.09)
        streak(T_, d, lambda t, x=x: (x + 0.010 * math.sin(6 * t + 11 * x), t), -2.34, -2.24 + reach, w * 1.45, G)
        if rnd.random() < 0.35: streak(T_, d, lambda t, x=x: (x + 0.02, t), -2.05, -2.0 + reach, 0.011, Bc, blunt=1.0)
        x += w * 0.92
    for i in range(16): disc(T_, d, 0.75 * (2 * rnd.random() - 1), -1.95 + 0.33 * rnd.random(), 0.004 + 0.007 * rnd.random(), Bc if i % 3 == 0 else G)
    for i in range(30):
        sx = -1 if i % 2 else 1; x = sx * (0.34 + 0.44 * rnd.random()); y0 = 0.62 + 0.95 * rnd.random() ** 1.5; L = 0.12 + 0.40 * rnd.random()
        streak(T_, d, lambda t, x=x: (x - 0.06 * sx * (t - 0.8), t), y0, y0 + L, 0.020 * (0.5 + 0.8 * rnd.random()) * (1.25 - 0.4 * y0), Bc if i % 4 == 3 else G, blunt=1.0)
    for i in range(26):
        sx = -1 if i % 2 else 1; disc(T_, d, sx * (0.30 + 0.46 * rnd.random()), 0.7 + 1.1 * rnd.random() ** 1.4, 0.004 + 0.006 * rnd.random(), Bc if i % 3 == 0 else G)
    # wing: the blade in the second colour, its feet in the first; mirrors in the second
    for ch in (Chart('WT'), Chart('WB')): ch.poly(d, [(-0.8, -2.28), (0.8, -2.28), (0.8, -1.80), (-0.8, -1.80)], G)
    u0, v0 = LY.MISC
    d.rectangle([u0 * NN, (1 - (v0 + 0.12)) * NN, (u0 + 0.095) * NN, (1 - v0) * NN + 40], fill=G)
    d.rectangle([(u0 + 0.095) * NN, (1 - (v0 + 0.12)) * NN, (u0 + 0.20) * NN, (1 - v0) * NN + 40], fill=Rc)
    u0, v0 = LY.MIRR; d.rectangle([u0 * NN - 8, (1 - (v0 + 0.12)) * NN, NN, NN], fill=G)
    SSAA = 1
    im = im.filter(ImageFilter.GaussianBlur(1.7)).resize((N, N), Image.LANCZOS)
    im.quantize(256, method=Image.MEDIANCUT, dither=0).save(OUT + 'livery_mask.png', optimize=True)
    return im


# ------------------------------------------------------------------ decals
def crystal(size, ink=(244, 246, 250, 255), edge=None, width=0.075):
    """Kitami emblem: a snow crystal with six arms, each with two pairs of twigs"""
    s = size * 4; im = Image.new('RGBA', (s, s), (0, 0, 0, 0)); c = s / 2; r = s * 0.465
    def draw(col, grow):
        d = ImageDraw.Draw(im)
        def bar(x0, y0, x1, y1, w):
            w = w + grow; d.line([x0, y0, x1, y1], fill=col, width=int(w))
            for x, y in ((x0, y0), (x1, y1)): d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=col)
        for k in range(6):
            a = math.pi / 6 + k * math.pi / 3; ux, uy = math.cos(a), math.sin(a); R = r - s * width * 0.5; bar(c, c, c + ux * R, c + uy * R, s * width)
            for f, l in ((0.42, 0.34), (0.70, 0.24)):
                for q in (-1, 1): t = a + q * math.pi / 3.2; x, y = c + ux * R * f, c + uy * R * f; bar(x, y, x + math.cos(t) * R * l, y + math.sin(t) * R * l, s * width * 0.82)
    if edge: draw(edge, s * 0.05)
    draw(ink, 0)
    return im.resize((size, size), Image.LANCZOS)


def roundel(size, ring=(244, 246, 250, 255), field=None): return crystal(size, ring, None)


def wordmark(txt, h, fill=(255, 255, 255, 255), stroke=0, sf=(0, 0, 0, 255), fnt=None):
    return text_img(txt, h, fill, fnt or HV, stroke=stroke, stroke_fill=sf, track=h * 0.05)


def sponsor(name, h, fg, bg=None, fnt=CBI, pad=0.35, border=None):
    t = text_img(name, h, fg, fnt)
    if bg is None:
        return t
    p = int(h * pad)
    im = Image.new('RGBA', (t.width + 2 * p, t.height + 2 * p), bg)
    if border:
        ImageDraw.Draw(im).rectangle([0, 0, im.width - 1, im.height - 1], outline=border, width=max(2, int(h * 0.08)))
    im.alpha_composite(t, (p, p))
    return im


def flag(w, h):
    """Invented crew flag: teal field, white diagonal, gold disc."""
    im = Image.new('RGBA', (w, h), (0, 110, 120, 255)); d = ImageDraw.Draw(im)
    d.polygon([(0, h), (w * 0.28, h), (w, 0), (w * 0.72, 0)], fill=(245, 245, 245, 255))
    d.ellipse([w * 0.08, h * 0.12, w * 0.08 + h * 0.34, h * 0.46], fill=(240, 190, 40, 255))
    d.rectangle([0, 0, w - 1, h - 1], outline=(20, 20, 20, 255), width=2)
    return im


def door_plate():
    W, H = 720, 600
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, W - 1, H - 1], radius=26, fill=(246, 246, 242, 255), outline=(15, 15, 15, 255), width=7)
    d.rounded_rectangle([14, 14, W - 15, 120], radius=14, fill=(196, 30, 36, 255))
    t = text_img('RALLY OF THE GLENS', 44, (255, 255, 255, 255), CB); im.alpha_composite(fit_h(t, 50), (int((W - fit_h(t, 50).width) / 2), 42))
    d.rectangle([14, H - 118, W - 15, H - 16], fill=(16, 42, 84, 255))
    t = fit_h(text_img('FERNWICK', 60, (255, 205, 40, 255), XBI), 56); im.alpha_composite(t, (int((W - t.width) / 2), H - 96))
    return im


def sticker_e(s):
    im = Image.new('RGBA', (s, s), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.ellipse([0, 0, s - 1, s - 1], fill=(205, 25, 30, 255), outline=(255, 255, 255, 255), width=max(2, s // 12))
    t = fit_h(text_img('E', s, (255, 255, 255, 255), XB), int(s * 0.5)); im.alpha_composite(t, ((s - t.width) // 2, (s - t.height) // 2))
    return im


def sticker_cut(s):
    im = Image.new('RGBA', (s, s), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.polygon([(s / 2, 0), (s, s - 1), (0, s - 1)], fill=(255, 255, 255, 255)); d.polygon([(s / 2, s * 0.21), (s * 0.87, s * 0.92), (s * 0.13, s * 0.92)], fill=(30, 80, 190, 255))
    d.polygon([(s * 0.52, s * 0.36), (s * 0.40, s * 0.66), (s * 0.50, s * 0.64), (s * 0.44, s * 0.90), (s * 0.62, s * 0.56), (s * 0.52, s * 0.58), (s * 0.60, s * 0.36)], fill=(230, 40, 30, 255))
    return im


def arrow(s, col=(215, 30, 30, 255)):
    im = Image.new('RGBA', (s, s), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.polygon([(s * 0.35, 0), (s * 0.65, 0), (s * 0.65, s * 0.5), (s * 0.9, s * 0.5), (s * 0.5, s), (s * 0.1, s * 0.5), (s * 0.35, s * 0.5)], fill=col, outline=(255, 255, 255, 255))
    return im


def jack(s):
    im = Image.new('RGBA', (s, s), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.polygon([(s / 2, s - 2), (s - 2, 2), (2, 2)], fill=(245, 200, 20, 255), outline=(10, 10, 10, 255))
    return im


def livery_decals():
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    W = (250, 251, 253, 255); K = (10, 12, 20, 255); Y = (255, 209, 26, 255); NV = (12, 30, 84, 255)
    plate = door_plate()
    for ch in (R_, L_):
        ch.paste(im, plate, 0.300, 0.605, w_m=0.450)
        ch.paste(im, wordmark('FUBUKI', 220, W, stroke=15, sf=NV, fnt=XB), -.258, .662, w_m=.573)
        ch.paste(im, crystal(340, Y, edge=NV), -.710, .672, h_m=.243)
        ch.paste(im, sponsor('TORVANE', 90, NV, W, CBI, pad=0.30, border=NV), -0.258, 0.545, h_m=0.062)
        nm = Image.new('RGBA', (450, 154), NV); ImageDraw.Draw(nm).rectangle([0, 0, 449, 153], outline=W, width=5)
        nm.alpha_composite(flag(90, 56), (14, 14)); nm.alpha_composite(fit_h(text_img('Y. HARUNO', 50, W, CB), 50), (124, 17)); nm.alpha_composite(flag(90, 56), (14, 84)); nm.alpha_composite(fit_h(text_img('M. SORA', 50, W, CB), 50), (124, 87))
        ch.paste(im, nm, -0.255, 0.800, h_m=0.080)
        ch.paste(im, sticker_e(90), 0.735, 0.690, h_m=0.050); ch.paste(im, sticker_cut(90), 0.735, 0.625, h_m=0.050)
        for yy, nm2, fg, bg in ((0.36, 'VELTREX', W, (18, 120, 130, 255)), (-0.05, 'ALDER & PIKE', K, W), (-0.45, 'BRAEHEAD FUELS', W, (20, 110, 60, 255))): ch.paste(im, sponsor(nm2, 50, fg, bg, CBI, border=W if bg != W else NV), yy, 0.272, h_m=0.050)
        ch.paste(im, crystal(260, W, edge=NV), -1.215, 1.075, h_m=.135)
        ch.paste(im, sponsor('4WD TURBO', 80, NV, Y, XBI, pad=.2), 1.009, .766, w_m=.248)
        ch.paste(im, sponsor('TARN', 90, W, (200, 30, 36, 255), XBI, pad=0.28, border=W), 1.722, 0.470, w_m=0.135)
    # roof plate, bonnet, boot
    rp = Image.new('RGBA', (760, 640), (0, 0, 0, 0)); ImageDraw.Draw(rp).rounded_rectangle([0, 0, 759, 639], radius=30, fill=(246, 246, 242, 255), outline=(15, 15, 15, 255), width=8)
    T_.paste(im, rp, 0.0, -0.700, w_m=0.660, rot=-90)
    T_.paste(im, crystal(420, Y, edge=NV), 0, 1.620, h_m=.245, rot=90)
    fasteners.keepers(im, T_, *PINS, Y)
    T_.paste(im, wordmark('KITAMI', 220, W, stroke=15, sf=NV, fnt=XB), 0.0, 1.830, w_m=0.560, rot=90)
    for sx in (-1, 1): T_.paste(im, sponsor('ARCVALE', 80, W, NV, CBI, pad=0.30, border=W), sx * 0.475, 1.66, w_m=0.200, rot=90)
    # nose
    for sx in (-1, 1): F_.paste(im, sponsor('KESTREL LAMPS', 60, K, Y, CBI, pad=0.28, border=K), sx * 0.455, 0.537, h_m=0.040)
    F_.paste(im, arrow(80), -0.352, 0.300, h_m=0.05)
    # tail: the name in letters a child can read from the car behind
    B_.paste(im, wordmark('FUBUKI', 260, W, stroke=18, sf=NV), 0.0, 0.502, w_m=0.715)
    B_.paste(im, sponsor('TARN', 80, W, (200, 30, 36, 255), XBI, pad=0.28, border=W), -0.33, 0.350, h_m=0.058); B_.paste(im, sponsor('FERNWICK', 70, (255, 205, 40, 255), (16, 42, 84, 255), XBI, pad=0.28, border=(255, 205, 40, 255)), 0.33, 0.350, h_m=0.058)
    B_.paste(im, wordmark('KITAMI', 120, W, stroke=10, sf=NV), -0.235, 0.880, h_m=0.037); B_.paste(im, text_img('4WD TURBO', 120, W, XBI, stroke=10, stroke_fill=NV), 0.235, 0.880, h_m=0.035)
    Chart('WT').paste(im, wordmark('KITAMI', 150, NV, stroke=9, sf=W), 0.0, -2.028, h_m=0.136)
    for sx in (-1, 1):
        Chart('WT').paste(im, crystal(240, NV), sx * .570, -2.038, h_m=.115)
        B_.paste(im, crystal(240, W, edge=NV), sx * .441, .503, h_m=.105)
    # mud flap print (opaque panel, 6 px of bleed all round)
    u0, v0, u1, v1 = LY.FLAPS; x0, y1 = px((u0, v0)); x1, y0 = px((u1, v1)); fw, fh = int(round(x1 - x0)) + 12, int(round(y1 - y0)) + 12
    fp = Image.new('RGBA', (fw, fh), (200, 30, 36, 255)); ImageDraw.Draw(fp).rectangle([5, 5, fw - 6, fh - 6], outline=(245, 245, 245, 255), width=2)
    tt = fit_h(text_img('TARN', 120, W, XBI), int(fh * 0.56)); fp.alpha_composite(tt, ((fw - tt.width) // 2, (fh - tt.height) // 2)); im.alpha_composite(fp, (int(round(x0)) - 6, int(round(y0)) - 6))
    im.save(OUT + 'livery_decals.webp', quality=90, method=6)
    return im


# ------------------------------------------------------------------ helpers for height -> normal
def normal_from_height(h, strength=2.0):
    """h: 'L' image. OpenGL normal map (green up)."""
    h = h.convert('L')
    dx = h.filter(ImageFilter.Kernel((3, 3), [-1, 0, 1, -2, 0, 2, -1, 0, 1], scale=2, offset=128))
    dy = h.filter(ImageFilter.Kernel((3, 3), [-1, -2, -1, 0, 0, 0, 1, 2, 1], scale=2, offset=128))
    k = strength / 255.0 * 2
    ev = ImageMath.lambda_eval
    fx = ev(lambda a: (a['float'](a['dx']) - 128) * k, dx=dx)
    fy = ev(lambda a: (a['float'](a['dy']) - 128) * k, dy=dy)
    ln = ev(lambda a: (a['fx'] ** 2 + a['fy'] ** 2 + 1) ** 0.5, fx=fx, fy=fy)
    r = ev(lambda a: a['convert']((-a['fx'] / a['ln'] * 0.5 + 0.5) * 255, 'L'), fx=fx, ln=ln)
    g = ev(lambda a: a['convert']((a['fy'] / a['ln'] * 0.5 + 0.5) * 255, 'L'), fy=fy, ln=ln)
    bl = ev(lambda a: a['convert']((1.0 / a['ln'] * 0.5 + 0.5) * 255, 'L'), ln=ln)
    return Image.merge('RGB', (r, g, bl))


def save_nrm(im, name):
    im.save(OUT + name, quality=90, subsampling=0)


def noise(w, h, amp, seed=1, blur=0.0):
    random.seed(seed)
    im = Image.effect_noise((w, h), amp)
    if blur:
        im = im.filter(ImageFilter.GaussianBlur(blur))
    return im


# ------------------------------------------------------------------ tyre
def tyre():
    W, H = 2048, 512
    col = Image.new('RGB', (W, H), (26, 26, 27)); d = ImageDraw.Draw(col)
    hgt = Image.new('L', (W, H), 128); dh = ImageDraw.Draw(hgt)
    rgh = Image.new('L', (W, H), 215); dr = ImageDraw.Draw(rgh)
    t0, t1 = int(H * 0.335), int(H * 0.665)          # tread band rows
    d.rectangle([0, t0, W, t1], fill=(30, 29, 28)); dr.rectangle([0, t0, W, t1], fill=232)
    dh.rectangle([0, t0, W, t1], fill=96)
    # tread blocks (match 44 geometric blocks per row, 4 rows) + sipes
    nb = 44; bw = W / nb
    rows = [(0.36, 0.43), (0.445, 0.495), (0.505, 0.555), (0.57, 0.64)]
    for ri, (a, b) in enumerate(rows):
        for k in range(nb + 1):
            x = (k + (0.5 if ri % 2 else 0.0)) * bw
            dh.rectangle([x - bw * 0.36, a * H, x + bw * 0.36, b * H], fill=190)
            dh.line([x, a * H + 3, x, b * H - 3], fill=120, width=2)
            d.rectangle([x - bw * 0.36, a * H, x + bw * 0.36, b * H], fill=(36, 35, 34))
    # sidewall ribs and lettering
    for v in (0.06, 0.10, 0.30, 0.70, 0.90, 0.94):
        dh.line([0, v * H, W, v * H], fill=165, width=3)
    for v in (0.325, 0.675):
        for k in range(nb * 2):
            x = k * W / (nb * 2)
            dh.rectangle([x, v * H - 9, x + bw * 0.22, v * H + 9], fill=175)
    def letters(txt, h_px, fnt=XBI):
        t = text_img(txt, h_px, (255, 255, 255, 255), fnt)
        return fit_h(t, h_px)
    for half, rot in ((0, 0), (1, 180)):
        strip = Image.new('L', (W, int(H * 0.2)), 0)
        x = 60
        for rep in range(2):
            for txt, fnt, hh in (('TARN', BK if os.path.exists(FD + BK) else XBI, 70), ('ALLSORTS', XBI, 52), ('205/65 R15  94Q', CB, 34), ('MADE IN THE GLENS', CB, 26)):
                t = letters(txt, hh, fnt)
                if txt == 'ALLSORTS':  # keep the size and the maker in their old places
                    mark = t.resize((265, 46)); t = Image.new('RGBA', (301, hh)); t.paste(mark, ((t.width - mark.width) // 2, 3))
                strip.paste(255, (x, (strip.height - t.height) // 2), t.split()[3])
                x += t.width + (150 if txt != 'MADE IN THE GLENS' else 190)
        if rot:
            strip = strip.rotate(180)
        y0 = int(H * (0.745 if half == 0 else 0.055))
        mask = strip.filter(ImageFilter.GaussianBlur(0.8))
        hgt.paste(ImageChops.lighter(hgt.crop((0, y0, W, y0 + strip.height)), ImageChops.add(Image.new('L', strip.size, 128), mask.point(lambda v: v * 0.45))), (0, y0))
        col.paste((46, 46, 47), (0, y0), mask.point(lambda v: int(v * 0.75)))
        rgh.paste(190, (0, y0), mask)
    # dust in the grooves / sidewall scuffing
    nz = noise(W, H, 26, 2, 0.7)
    col = ImageChops.add(col, Image.merge('RGB', (nz, nz, nz)).point(lambda v: max(0, v - 128) // 3))
    dust = Image.new('RGB', (W, H), (88, 76, 62))
    groove = hgt.point(lambda v: 255 if v < 110 else 0).filter(ImageFilter.GaussianBlur(2))
    col = Image.composite(dust, col, groove.point(lambda v: int(v * 0.42)))
    hgt = ImageChops.add(hgt, noise(W, H, 10, 5, 0.6).point(lambda v: max(0, v - 128)))
    col.save(OUT + 'tyre_col.webp', quality=90)
    save_nrm(normal_from_height(hgt.filter(ImageFilter.GaussianBlur(1.0)), 3.0), 'tyre_nrm.jpg')
    rgh.save(OUT + 'tyre_rgh.webp', quality=88)


# ------------------------------------------------------------------ plate, mesh, flap
def plate():
    W, H = 512, 256
    im = Image.new('RGB', (W, H), (240, 240, 236)); d = ImageDraw.Draw(im)
    d.rectangle([0, H // 2, W, H], fill=(245, 200, 20))
    for y0 in (0, H // 2):
        d.rounded_rectangle([5, y0 + 5, W - 6, y0 + H // 2 - 6], radius=10, outline=(15, 15, 15), width=4)
        t = fit_h(text_img('KF97 FOC', 80, (12, 12, 12, 255), 'FiraSansCondensed-Bold.ttf', track=6), 74)
        im.paste(t, ((W - t.width) // 2, y0 + (H // 2 - t.height) // 2), t)
    im.save(OUT + 'plate_col.webp', quality=92)


def mesh():
    s = 128
    im = Image.new('RGBA', (s * 4, s * 4), (18, 18, 19, 0)); d = ImageDraw.Draw(im)
    for k in range(-8, 16):
        o = k * s * 4 / 8
        d.line([o, 0, o + s * 4, s * 4], fill=(18, 18, 19, 255), width=18)
        d.line([o + s * 4, 0, o, s * 4], fill=(18, 18, 19, 255), width=18)
    im = im.resize((s, s), Image.LANCZOS)
    im.save(OUT + 'mesh_col.png')


def flap():
    s = 256
    im = Image.new('RGB', (s, s), (150, 18, 20)); d = ImageDraw.Draw(im)
    t = fit_w(wordmark('KITAMI', 60, (245, 245, 245, 255)), 200)
    im.paste(t, ((s - t.width) // 2, 70), t)
    r = roundel(64); im.paste(r, ((s - 64) // 2, 130), r)
    nz = noise(s, s, 14, 3, 0.5)
    im = ImageChops.subtract(im, Image.merge('RGB', (nz, nz, nz)).point(lambda v: max(0, v - 128) // 2))
    im.save(OUT + 'flap_col.webp', quality=90)


# ------------------------------------------------------------------ interior / dash / fabric / suit
def cabin():
    sys.path.insert(0, os.path.join(HERE, '..', 'cockpit'))
    import paint
    return paint


def interior():
    """vinyl, pressed board, red leather, flock, glove leather and scuffed paint in strips, plain colours below: places in art/cockpit/kit.py and interior.py"""
    cabin().works(save_nrm, normal_from_height, OUT, vinyl=(34, 37, 45), flock=(31, 35, 49), glove=(86, 94, 110), red=(18, 36, 82), board=(56, 62, 78))


def metal():
    cabin().metal(save_nrm, normal_from_height, OUT, turned=False)


def dash():
    """round instruments, the rally computer, tape labels, plates: places in art/cockpit/kit.py"""
    P = cabin(); s = 1024; col = Image.new('RGB', (s, s), (16, 16, 17)); W = (234, 234, 226); O = (232, 96, 20)
    em = lambda k: crystal(k, (24, 66, 160, 255)); F = dict(ink=(16, 26, 58), ground=(204, 208, 212), fnt=P.CB, ring=False)          # snow-white faces
    col.paste(P.face(384, 9, 1, 4, red=7.8, unit='RPM x1000', mark=(em(58), .335), zone=[(7.8, 9, (206, 40, 26))], numsize=.165, **F), (0, 0))
    col.paste(P.face(384, 240, 40, 3, unit='KM/H', mark=(em(58), .335), numsize=.140, **F), (384, 0))
    G = (46, 140, 70)
    col.paste(P.face(256, 4, 1, 1, labels=['50', '70', '90', '110', '130'], unit='WATER', sub='C', zone=[(1, 2.4, G), (3, 4, (206, 40, 26))], numsize=.150, **F), (768, 0))
    col.paste(P.face(256, 4, 1, 1, labels=['0', '2', '4', '6', '8'], unit='OIL', sub='BAR', zone=[(0, .75, (206, 40, 26)), (1.5, 3, G)], numsize=.165, **F), (768, 256))
    col.paste(P.face(256, 4, 1, 1, labels=['0', '.5', '1', '1.5', '2'], unit='BOOST', sub='BAR', zone=[(3.4, 4, (206, 40, 26))], numsize=.160, **F), (0, 384))
    col.paste(P.face(256, 2, 1, 1, labels=['E', '1/2', 'F'], unit='FUEL', zone=[(0, .3, (206, 40, 26))], numsize=.165, **F), (256, 384))
    # the co-driver's computer: two rows of red segment figures
    k = 3; im = Image.new('RGB', (512 * k, 256 * k), (34, 34, 37)); d = ImageDraw.Draw(im); on, off = (255, 66, 34), (44, 13, 11)
    for y, t, v in ((22, 'STAGE', '012.48'), (130, 'NEXT', '000.72')):
        d.rounded_rectangle([18 * k, y * k, 372 * k, (y + 94) * k], radius=6 * k, fill=(15, 6, 7), outline=(8, 8, 9), width=3 * k); P.segments(d, 26 * k, (y + 14) * k, 330 * k, 66 * k, v, on, off)
        d.text((444 * k, (y + 26) * k), t, fill=W, font=P.font(P.CB, 32 * k), anchor='mm'); d.text((444 * k, (y + 66) * k), 'KM', fill=(150, 150, 150), font=P.font(P.CS, 26 * k), anchor='mm')
    d.text((195 * k, 240 * k), 'KITAMI  RALLY  COMPUTER', fill=(168, 168, 166), font=P.font(P.CM, 17 * k), anchor='mm'); col.paste(im.resize((512, 256), Image.LANCZOS), (512, 512))
    blue, red, black = (24, 62, 142), (158, 24, 24), (14, 14, 15)
    col.paste(P.tape_label((512, 64), ['IGN', 'FUEL', 'FAN', 'LAMPS', 'WIPE', 'HORN'], [red, blue, blue, black, blue, red]), (0, 640))
    col.paste(P.tape_label((384, 64), ['MIND THE SNOW'], [red], k=.62), (0, 704)); col.paste(P.tape_label((384, 64), ['MAP LIGHT', 'FUSES'], [black, blue], k=.58), (0, 768))
    col.paste(P.engraved((384, 128), [('KITAMI WORKS TEAM', .5, .27, .20, P.CB), ('FUBUKI  -  CAR No 7', .5, .52, .17, P.CS), ('BUILT FOR SNOW, HAPPY ANYWHERE', .5, .77, .115, P.CM)], ground=(168, 168, 166), ink=(20, 20, 22)), (384, 768))
    col.paste(P.engraved((384, 128), [(q, (i + .5) / 6, .27, .24, P.CB) for i, q in enumerate(('5', '10', '10', '15', '15', '20'))] + [(q, (i + .5) / 6, .70, .150, P.CS) for i, q in enumerate(('RADIO', 'FAN', 'PUMP', 'WIPE', 'HORN', 'LAMPS'))], ground=(22, 22, 24), ink=W), (0, 832))
    im = Image.new('RGB', (256, 256), (17, 17, 18)); d = ImageDraw.Draw(im); d.ellipse([6, 6, 249, 249], outline=(196, 196, 192), width=5)
    r = crystal(132, (226, 226, 222, 255)); im.paste(r, (62, 30), r); w = fit_w(wordmark('KITAMI', 40, (226, 226, 222, 255)), 128); im.paste(w, (64, 172), w); col.paste(im, (768, 768))
    im = Image.new('RGB', (384, 384), (24, 120, 54)); d = ImageDraw.Draw(im); d.ellipse([20, 20, 364, 364], outline=(236, 236, 230), width=12); d.text((192, 196), 'START', fill=(240, 240, 234), font=P.font(P.CB, 108), anchor='mm'); col.paste(im.resize((128, 128), Image.LANCZOS), (512, 896))
    d = ImageDraw.Draw(col)
    for i, c in enumerate(((11, 11, 12), P.CREAM, (206, 30, 22), (240, 104, 20), (236, 236, 230), (92, 92, 96), (28, 28, 30), (40, 150, 70), None, None, (28, 74, 170), (232, 186, 30))):
        if c: d.rectangle([i * 64, 960, i * 64 + 63, 1023], fill=c)
    col.save(OUT + 'dash_col.webp', quality=93, method=6)
    Image.new('L', (256, 256), 150).save(OUT + 'dash_rgh.webp', quality=88)


def suit():
    s = 1024
    im = Image.new('RGB', (s, s), (14, 36, 100)); d = ImageDraw.Draw(im)
    d.rectangle([s // 2, s * 3 // 4, s, s], fill=(30, 30, 32))
    d.rectangle([s * 3 // 4, s * 3 // 4, s, s], fill=(214, 164, 20))      # glove red, dark: bright red burns out on film
    d.rectangle([s // 2, s // 2, s, s * 3 // 4], fill=(235, 235, 232))
    # chest zone top half
    d.rectangle([0, 0, s, s // 2], fill=(16, 44, 132))
    d.rectangle([0, 150, s, 190], fill=(235, 235, 232)); d.rectangle([0, 196, s, 206], fill=(240, 190, 30))
    t = fit_w(wordmark('KITAMI', 70, (255, 255, 255, 255)), 260); im.paste(t, (s // 2 - 130, 60), t)
    hgt = Image.new('L', (s, s), 128); dh = ImageDraw.Draw(hgt)
    for k in range(0, s, 64):
        dh.line([0, k, s, k + 20], fill=100, width=3)
    nz = noise(s, s, 30, 13, 1.5)
    hgt = ImageChops.add(hgt, nz.point(lambda v: max(0, v - 128) // 2))
    im.save(OUT + 'suit_col.webp', quality=90)
    save_nrm(normal_from_height(hgt.filter(ImageFilter.GaussianBlur(1.0)), 1.5), 'suit_nrm.jpg')
    Image.new('L', (256, 256), 220).save(OUT + 'suit_rgh.webp', quality=80)


def paint_nrm():
    """Press the bonnet pin plates into the panel."""
    s = 2048; k = s / N
    hgt = Image.new('L', (s, s), 128)
    fasteners.press(hgt, T_, k, *PINS)
    save_nrm(normal_from_height(hgt.filter(ImageFilter.GaussianBlur(0.9)), 3.0), 'paint_nrm.jpg')


def flute():
    """Fine prism ribs for the lamp lenses: 32 ribs per tile, tile = 1/6 m, so about 5 mm pitch."""
    s = 512
    h = Image.new('L', (s, s), 128)
    px_ = h.load()
    for x in range(s):
        ph = (x % 16) / 16.0
        tri = 1 - abs(2 * ph - 1)                      # 0..1..0 prism
        v = int(128 + 46 * (tri - 0.5) * 2)
        for y in range(s):
            px_[x, y] = v
    save_nrm(normal_from_height(h.filter(ImageFilter.GaussianBlur(0.7)), 0.8), 'lamp_flute_nrm.jpg')


def numbers():
    """digits.png + number.json: where the game draws the start number."""
    W, H = 2048, 256
    im = Image.new('RGBA', (W, H), (255, 255, 255, 0))
    cell = W / 10.0
    for i in range(10):
        t = fit_h(text_img(str(i), 220, (255, 255, 255, 255), XBI), 208)
        if t.width > cell - 14:
            t = fit_w(t, cell - 14)
        im.alpha_composite(t, (int(i * cell + (cell - t.width) / 2), (H - t.height) // 2))
    im.save(OUT + 'digits.png')
    S = LY.S
    places = []
    for name, uv in (('door_right', LY.uv_right(0.300, 0.600)), ('door_left', LY.uv_left(0.300, 0.600))):
        places.append(dict(name=name, u=round(uv[0], 5), v=round(uv[1], 5), width=round(0.275 * S, 5), height=round(0.190 * S, 5),
                           angle=0.0, color=[0.012, 0.012, 0.014]))
    uv = LY.uv_top(0.0, -0.700)
    places.append(dict(name='roof', u=round(uv[0], 5), v=round(uv[1], 5), width=round(0.54 * S, 5), height=round(0.415 * S, 5),
                       angle=round(-math.pi / 2, 6), color=[0.012, 0.012, 0.014]))
    json.dump(places, open(OUT + 'number.json', 'w'), indent=1)


def materials_json():
    sys.path.insert(0, HERE)
    M = {
        'paint': dict(base=[0.8, 0.8, 0.8], roughness=0.30, metallic=0.0, clearcoat=1.0, textures=dict(mask='livery_mask.png', decals='livery_decals.webp', normal='paint_nrm.jpg'),
                      note='base = mask.r*primary + mask.g*secondary + mask.b*accent, then decals over by alpha'),
        'trim': dict(base=[0.012, 0.012, 0.013], roughness=0.5, metallic=0.0, clearcoat=0.0),
        'metal_bright': dict(base=[0.80, 0.80, 0.82], roughness=0.25, metallic=1.0, clearcoat=0.0, textures=dict(color='metal_col.webp', normal='metal_nrm.jpg', roughness='metal_rgh.webp'),
                             note='sheet metal, brushed metal and plain metals for the cabin; the four corners of the picture hold the old plain colour, all outside parts look there'),
        'metal_dark': dict(base=[0.126, 0.132, 0.145], roughness=0.355, metallic=1.0, clearcoat=0.0),
        'rim': dict(base=[0.505, 0.291, 0.052], roughness=0.255, metallic=0.52, clearcoat=0.53, road=[.378, .333, .238, .32, .68]),
        'tyre': dict(base=[1, 1, 1], roughness=0.85, metallic=0.0, clearcoat=0.0, textures=dict(color='tyre_col.webp', normal='tyre_nrm.jpg', roughness='tyre_rgh.webp')),
        'disc': dict(base=[0.40, 0.38, 0.36], roughness=0.32, metallic=1.0, clearcoat=0.0),
        'caliper': dict(base=[0.50, 0.02, 0.015], roughness=0.35, metallic=0.0, clearcoat=0.5),
        'glass': dict(base=[0.70, 0.80, 0.76], roughness=0.0, metallic=0.0, clearcoat=0.0, opacity=0.25, note='thin tinted glass, double sided'),
        'lamp_glass': dict(base=[0.96, 0.96, 0.96], roughness=0.02, metallic=0.0, clearcoat=0.0, opacity=0.15, textures=dict(normal='lamp_flute_nrm.jpg'), note='uv = metres x 6 across the car; fine vertical prism ribs, about 5 mm pitch, keep the strength low (0.3)'),
        'mirror': dict(base=[0.9, 0.9, 0.9], roughness=0.02, metallic=1.0, clearcoat=0.0),
        'lamp_reflector': dict(base=[0.93, 0.93, 0.93], roughness=0.06, metallic=1.0, clearcoat=0.0),
        'lamp_head': dict(base=[1.0, 0.928, 0.796], roughness=0.17, metallic=0.0, clearcoat=0.0, emissive=[1.0, 0.93, 0.80]),
        'lamp_drive': dict(base=[1.0, 0.97, 0.90], roughness=0.2, metallic=0.0, clearcoat=0.0, emissive=[1.0, 0.96, 0.88]),
        'lamp_tail': dict(base=[0.209, 0.004, 0.009], roughness=0.18, metallic=0.0, clearcoat=0.6, emissive=[1.0, 0.03, 0.02]),
        'lamp_brake': dict(base=[0.535, 0.017, 0.015], roughness=0.175, metallic=0.0, clearcoat=0.6, emissive=[1.0, 0.04, 0.02]),
        'lamp_reverse': dict(base=[0.46, 0.46, 0.47], roughness=0.25, metallic=0.0, clearcoat=0.6, emissive=[1.0, 1.0, 0.95]),
        'lamp_indicator': dict(base=[0.956, 0.284, 0.019], roughness=0.18, metallic=0.0, clearcoat=0.6, emissive=[1.0, 0.45, 0.02]),
        'interior': dict(base=[1, 1, 1], roughness=0.55, metallic=0.0, clearcoat=0.0, textures=dict(color='interior_col.webp', normal='interior_nrm.jpg', roughness='interior_rgh.webp')),
        'dash': dict(base=[1, 1, 1], roughness=0.7, metallic=0.0, clearcoat=0.0, textures=dict(color='dash_col.webp', roughness='dash_rgh.webp')),
        'suede': dict(base=[0.020, 0.020, 0.022], roughness=0.97, metallic=0.0, clearcoat=0.0),
        'harness': dict(base=[0.80, 0.50, 0.02], roughness=0.8, metallic=0.0, clearcoat=0.0),
        'cage': dict(base=[0.53, 0.565, 0.60], roughness=0.31, metallic=0.0, clearcoat=0.3),
        'suit': dict(base=[1, 1, 1], roughness=0.85, metallic=0.0, clearcoat=0.0, textures=dict(color='suit_col.webp', normal='suit_nrm.jpg', roughness='suit_rgh.webp')),
        'helmet': dict(base=[0.85, 0.85, 0.83], roughness=0.2, metallic=0.0, clearcoat=0.8),
        'visor': dict(base=[0.01, 0.01, 0.012], roughness=0.03, metallic=0.0, clearcoat=1.0, opacity=0.8),
        'mesh': dict(base=[0.015, 0.015, 0.016], roughness=0.45, metallic=0.6, clearcoat=0.0, textures=dict(color='mesh_col.png'), note='alpha tested, repeats'),
        'plate': dict(base=[1, 1, 1], roughness=0.4, metallic=0.0, clearcoat=0.0, textures=dict(color='plate_col.webp')),
        'flap': dict(base=[0.035, 0.035, 0.038], roughness=0.62, metallic=0.0, clearcoat=0.0, note='plain dark rubber; the printed panel on each flap is a paint face using the decal sheet'),
        'underbody': dict(base=[0.03, 0.03, 0.032], roughness=0.75, metallic=0.0, clearcoat=0.0),
    }
    M['needles'] = {
        'needle_rpm': dict(zero_angle=0.0, full_angle=round(-1.5 * math.pi, 6), zero_value=0, full_value=9000, unit='rpm', axis='local Z'),
        'needle_speed': dict(zero_angle=0.0, full_angle=round(-1.5 * math.pi, 6), zero_value=0, full_value=240, unit='km/h', axis='local Z'),
    }
    json.dump(M, open(OUT + 'materials.json', 'w'), indent=1)


if __name__ == '__main__':
    only = sys.argv[1:]
    jobs = dict(flute=flute, numbers=numbers, mask=livery_mask, decals=livery_decals, tyre=tyre, plate=plate, mesh=mesh, flap=flap, interior=interior, metal=metal,
                dash=dash, suit=suit, paint_nrm=paint_nrm, json=materials_json)
    for k, fn in jobs.items():
        if only and k not in only:
            continue
        fn(); print('ok', k)
