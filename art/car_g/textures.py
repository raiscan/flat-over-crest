"""Paint every texture with PIL (system python3). Usage: python3 textures.py"""
import os, sys, math, json, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops, ImageMath
import layout as LY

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
        if k == 'WT': return px((LY.WING_T[0] + (a + 0.87) * LY.S, LY.WING_T[1] + (b + 2.13) * LY.S))      # (x, y)
        if k == 'WB': return px((LY.WING_B[0] + (a + 0.87) * LY.S, LY.WING_B[1] + (b + 2.13) * LY.S))
        if k == 'NR': return px(LY.uv_fin_r(a, b))    # (y, z)
        if k == 'NL': return px(LY.uv_fin_l(a, b))

    def paste(s, canvas, art, a, b, w_m=None, h_m=None, rot=0):
        """Centre art at car coords (a, b). rot: extra rotation in the view (deg CCW)."""
        if w_m:
            art = fit_w(art, w_m * PPM)
        elif h_m:
            art = fit_h(art, h_m * PPM)
        base = {'R': 0, 'L': 0, 'F': -90, 'B': -90, 'WT': 0, 'WB': 0, 'NR': 0, 'NL': 90}.get(s.kind, 0)
        ang = base + rot
        if ang:
            art = art.rotate(ang, expand=True, resample=Image.BICUBIC)
        cx, cy = s.pt(a, b)
        canvas.alpha_composite(art, (int(cx - art.width / 2), int(cy - art.height / 2)))

    def poly(s, draw, pts, fill):
        draw.polygon([s.pt(a, b) for a, b in pts], fill=fill)


R_, L_, T_, F_, B_ = Chart('R'), Chart('L'), Chart('T'), Chart('F'), Chart('B')
WT_, WB_, NR_, NL_ = Chart('WT'), Chart('WB'), Chart('NR'), Chart('NL')


def sstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------------ livery mask
SL = 0.46                                            # slant of every block: metres forward per metre up
BLOCKS = [(-9.0, -1.420, 'B'), (-1.420, -1.115, 'G'), (-1.030, -0.905, 'B'), (-0.905, -0.835, 'G'), (-0.770, -0.725, 'B'),      # places at z = 0.6, from the tail
          (1.690, 1.760, 'B'), (1.760, 1.905, 'G')]
ZS_ = 0.88                                           # height of the shoulder, where the flank turns into the top


def livery_mask():
    """White, with blocks cut at a slant that crowd together towards the tail. Red channel = first colour, green = second, blue = third."""
    global SSAA
    SSAA = 2
    NN = N * SSAA
    im = Image.new('RGB', (NN, NN), (255, 0, 0)); d = ImageDraw.Draw(im); C = dict(R=(255, 0, 0), G=(0, 255, 0), B=(0, 0, 255))
    for ch in (R_, L_, NR_, NL_):
        if ch in (NR_, NL_): d.polygon([ch.pt(*q) for q in ((-2.13, 0.885), (-1.17, 0.885), (-1.17, 1.36), (-2.13, 1.36))], fill=C['R'])
        clip = 0.885 if ch in (NR_, NL_) else 0.10; top = 1.36 if ch in (NR_, NL_) else 1.42
        for y0, y1, c in BLOCKS:
            a = max(y0, -2.6); ch.poly(d, [(a + SL * (clip - 0.6), clip), (y1 + SL * (clip - 0.6), clip), (y1 + SL * (top - 0.6), top), (a + SL * (top - 0.6), top)], C[c])
        if ch in (R_, L_): ch.poly(d, [(0.80, 0.10), (0.80, 0.322), (-0.80, 0.322), (-0.80, 0.10)], C['B'])      # sill between the wheels
        if ch in (R_, L_): ch.poly(d, [(0.95, 0.727), (2.05, 0.727), (2.05, 0.90), (0.95, 0.90)], C['R'])      # the front blocks end at the top edge of the blister
    # seen from above the same blocks run on as arrows that point forward
    k = 0.42
    def arrow_band(y0, y1, c, xmax=0.95):
        o = SL * (ZS_ - 0.6); f = lambda x: k * (0.80 - abs(x))
        up = [(x, y1 + o + f(x)) for x in (-xmax, 0.0, xmax)]; lo = [(x, max(y0, -2.6) + o + f(x)) for x in (xmax, 0.0, -xmax)]; T_.poly(d, up + lo, c)
    for y0, y1, c in BLOCKS[:5]: arrow_band(y0, y1, C[c])
    T_.poly(d, [(-0.55, -1.30), (0.55, -1.30), (0.55, -0.93), (-0.55, -0.93)], C['G'])      # back edge of the roof
    T_.poly(d, [(-0.95, 0.165), (0.95, 0.165), (0.95, 0.60), (-0.95, 0.60)], C['R'])
    for y0, y1, c in BLOCKS[5:]:                          # the front pair runs straight across the bonnet, leaning like the ones on the flank
        o = SL * (0.80 - 0.6); T_.poly(d, [(-0.95, y0 + o - 0.10), (0.95, y0 + o - 0.10), (0.95, y1 + o - 0.10), (-0.95, y1 + o - 0.10)], C['R'])
    for sx in (-1, 1):                                    # bonnet: one slanted pair of blocks beside each louvre field
        T_.poly(d, [(sx * 0.62, 1.62), (sx * 0.95, 1.78), (sx * 0.95, 1.36), (sx * 0.62, 1.20)], C['G']); T_.poly(d, [(sx * 0.62, 1.15), (sx * 0.95, 1.31), (sx * 0.95, 1.20), (sx * 0.62, 1.04)], C['B'])
    # nose: dark chin, slanted yellow blocks at the ends
    F_.poly(d, [(-0.98, 0.10), (0.98, 0.10), (0.98, 0.222), (-0.98, 0.222)], C['B'])
    for sx in (-1, 1):
        F_.poly(d, [(sx * 0.780, 0.222), (sx * 0.98, 0.222), (sx * 0.98, 0.80), (sx * 0.900, 0.80)], C['B']); F_.poly(d, [(sx * 0.512, 0.222), (sx * 0.780, 0.222), (sx * 0.900, 0.80), (sx * 0.632, 0.80)], C['G'])
    F_.poly(d, [(-0.98, 0.582), (0.98, 0.582), (0.98, 0.98), (-0.98, 0.98)], C['R'])
    for sx in (-1, 1): F_.poly(d, [(sx * 0.70, 0.582), (sx * 0.98, 0.582), (sx * 0.98, 0.722), (sx * 0.70, 0.722)], C['B'])
    for sx in (-1, 1): T_.poly(d, [(sx * 0.606, 1.938), (sx * 0.722, 1.938), (sx * 0.722, 2.10), (sx * 0.586, 2.10)], C['G'])      # the yellow blocks run on over the lip
    # tail: dark, the lid in the second colour, two slanted bars on the bumper
    B_.poly(d, [(-0.98, 0.10), (0.98, 0.10), (0.98, 0.787), (-0.98, 0.787)], C['B'])
    B_.poly(d, [(-0.98, 0.787), (0.98, 0.787), (0.98, 1.10), (-0.98, 1.10)], C['B']); B_.poly(d, [(-0.67, 0.787), (0.67, 0.787), (0.67, 1.10), (-0.67, 1.10)], C['G'])
    T_.poly(d, [(-0.67, -1.70), (0.67, -1.70), (0.67, -1.889), (-0.67, -1.889)], C['G'])
    # wing: second colour above, dark below; mirrors dark; spot for the inner faces of the fins
    WT_.poly(d, [(-0.88, -2.14), (0.88, -2.14), (0.88, -1.58), (-0.88, -1.58)], C['G']); WB_.poly(d, [(-0.88, -2.14), (0.88, -2.14), (0.88, -1.58), (-0.88, -1.58)], C['B'])
    q = px((LY.FIN_I[0], LY.FIN_I[1])); d.rectangle([q[0] - 110, q[1] - 110, q[0] + 110, q[1] + 110], fill=C['B'])
    u0, v0 = LY.MIRR; d.rectangle([u0 * NN - 8, (1 - (v0 + 0.092)) * NN, NN, NN], fill=C['B'])
    SSAA = 1
    im = im.resize((N, N), Image.LANCZOS); im.save(OUT + 'livery_mask.png', optimize=False, compress_level=6)
    return im


# ------------------------------------------------------------------ decals
W = (255, 255, 255, 255); K = (12, 12, 14, 255); Y = (244, 188, 18, 255); RD = (196, 30, 34, 255); BL = (18, 60, 128, 255); GN = (18, 104, 58, 255)


def goat(size, col=W, edge=None):
    """the badge flat: a billy goat in profile looking right"""
    s = size * 4; m = Image.new('L', (s, s), 0); d = ImageDraw.Draw(m); k = s * 0.60; P = lambda x, y: (s * 0.515 + x * k, s * 0.485 - y * k)
    for pts, w0, w1 in LY.GOAT_HORNS:
        fine = []
        for i in range(len(pts) - 1):
            p = [pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]]
            for t in range(12):
                t /= 12.0; fine.append(tuple(0.5 * (2 * p[1][q] + (p[2][q] - p[0][q]) * t + (2 * p[0][q] - 5 * p[1][q] + 4 * p[2][q] - p[3][q]) * t * t + (3 * p[1][q] - p[0][q] - 3 * p[2][q] + p[3][q]) * t ** 3) for q in (0, 1)))
        n = len(fine)
        for i, (x, y) in enumerate(fine): r = k * (w0 + (w1 - w0) * (i / n) ** 1.3) / 2; c = P(x, y); d.ellipse([c[0] - r, c[1] - r, c[0] + r, c[1] + r], fill=255)
    d.polygon([P(*q) for q in LY.GOAT_HEAD], fill=255); im = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    e = P(0.20, -0.10); r = k * 0.032; d.ellipse([e[0] - r, e[1] - r, e[0] + r, e[1] + r], fill=0)
    if edge: im.paste(Image.new('RGBA', (s, s), edge), (0, 0), m.filter(ImageFilter.MaxFilter(2 * (s // 90) + 1)))
    im.paste(Image.new('RGBA', (s, s), col), (0, 0), m)
    return im.resize((size, size), Image.LANCZOS)


def flip(im): return im.transpose(Image.FLIP_LEFT_RIGHT)


roundel = lambda size, ring=(232, 233, 238, 255), field=None: goat(size, ring)


E1 = (236, 233, 223, 255); E3 = (35, 36, 42, 255)      # thin outlines in the works colours: unseen on them, but the name stays readable in any colours a player picks


def wordmark(h, fill=W, stroke=0, sf=K):
    return text_img('HOLLBACH', h, fill, XB, stroke=stroke, stroke_fill=sf, track=h * 0.07)


def bock(h, fill=K, stroke=0, sf=W):
    """the car's name in big plain letters"""
    return text_img('BOCK', h, fill, 'FiraSans-Heavy.ttf' if os.path.exists(FD + 'FiraSans-Heavy.ttf') else XB, stroke=stroke, stroke_fill=sf, track=h * 0.035)


def sponsor(name, h, fg, bg=None, fnt=CB, pad=0.38, border=None):
    t = text_img(name, h, fg, fnt)
    if bg is None: return t
    p = int(h * pad); im = Image.new('RGBA', (t.width + 2 * p, t.height + 2 * p), bg)
    if border: ImageDraw.Draw(im).rectangle([0, 0, im.width - 1, im.height - 1], outline=border, width=max(2, int(h * 0.08)))
    im.alpha_composite(t, (p, p))
    return im


def flag(w, h):
    """invented crew flag: dark green, a white peak, a yellow sun"""
    im = Image.new('RGBA', (w, h), GN); d = ImageDraw.Draw(im); d.polygon([(0, h), (w * .42, h * .30), (w * .62, h * .62), (w * .74, h * .46), (w, h)], fill=(245, 245, 245, 255)); d.ellipse([w * .72, h * .10, w * .72 + h * .30, h * .40], fill=Y); d.rectangle([0, 0, w - 1, h - 1], outline=(20, 20, 20, 255), width=2)
    return im


def door_plate():
    PW, PH = 720, 600; im = Image.new('RGBA', (PW, PH), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, PW - 1, PH - 1], radius=18, fill=(247, 247, 243, 255), outline=(12, 12, 14, 255), width=8)
    d.rectangle([12, 12, PW - 13, 116], fill=K); t = fit_h(text_img('SEVEN SUMMITS RALLY', 44, W, CB), 50); im.alpha_composite(t, ((PW - t.width) // 2, 40))
    d.rectangle([12, PH - 112, PW - 13, PH - 13], fill=Y); t = fit_h(text_img('BRAEHEAD FUELS', 60, K, CB), 54); im.alpha_composite(t, ((PW - t.width) // 2, PH - 90))
    return im


def sticker_e(s):
    im = Image.new('RGBA', (s, s), (0, 0, 0, 0)); d = ImageDraw.Draw(im); d.ellipse([0, 0, s - 1, s - 1], fill=(205, 25, 30, 255), outline=W, width=max(2, s // 12)); t = fit_h(text_img('E', s, W, XB), int(s * 0.5)); im.alpha_composite(t, ((s - t.width) // 2, (s - t.height) // 2))
    return im


def sticker_cut(s):
    im = Image.new('RGBA', (s, s), (0, 0, 0, 0)); d = ImageDraw.Draw(im); d.polygon([(s / 2, 2), (s - 2, s - 2), (2, s - 2)], fill=(30, 80, 190, 255), outline=W)
    d.polygon([(s * 0.52, s * 0.36), (s * 0.40, s * 0.66), (s * 0.50, s * 0.64), (s * 0.44, s * 0.90), (s * 0.62, s * 0.56), (s * 0.52, s * 0.58), (s * 0.60, s * 0.36)], fill=(230, 40, 30, 255))
    return im


def arrow(s, col=RD):
    im = Image.new('RGBA', (s, s), (0, 0, 0, 0)); ImageDraw.Draw(im).polygon([(s * 0.35, 0), (s * 0.65, 0), (s * 0.65, s * 0.5), (s * 0.9, s * 0.5), (s * 0.5, s), (s * 0.1, s * 0.5), (s * 0.35, s * 0.5)], fill=col, outline=W)
    return im


def jack(s):
    im = Image.new('RGBA', (s, s), (0, 0, 0, 0)); ImageDraw.Draw(im).polygon([(s / 2, s - 2), (s - 2, 2), (2, 2)], fill=(245, 200, 20, 255), outline=K)
    return im


def livery_decals():
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0)); d = ImageDraw.Draw(im); plate = door_plate()
    for ch, fin in ((R_, NR_), (L_, NL_)):
        look = (lambda q: q) if ch is R_ else flip                                          # the goat looks forward on both sides
        ch.poly(d, [(-0.538, 0.925), (-0.538, 1.318), (-0.592, 1.318), (-0.592, 0.925)], (8, 8, 9, 255))              # B pillar black
        ch.paste(im, plate, 0.280, 0.585, w_m=0.405); ch.paste(im, bock(260, K, 7, E1), -0.225, 0.600, w_m=0.500)
        ch.paste(im, sponsor('TORVANE', 90, W, RD), -0.225, 0.435, h_m=0.062)
        nm = Image.new('RGBA', (560, 150), (0, 0, 0, 0))                                     # crew on the shoulder of the door
        for i, q in enumerate(('A. STEIN', 'J. FALK')): nm.alpha_composite(flag(96, 62), (0, 6 + 74 * i)); nm.alpha_composite(fit_h(text_img(q, 50, K, CB, stroke=3, stroke_fill=E1), 56), (112, 10 + 74 * i))
        ch.paste(im, nm.crop(nm.getbbox()), 0.32, 0.848, h_m=0.074)
        ch.paste(im, sticker_e(90), 0.655, 0.835, h_m=0.050); ch.paste(im, sticker_cut(90), 0.735, 0.832, h_m=0.050)
        ch.paste(im, sponsor('TARN', 90, W, RD, XBI), 1.770, 0.485, w_m=0.220)
        ch.paste(im, sponsor('KESTREL LAMPS', 60, K, W), 1.770, 0.380, w_m=0.230)
        ch.paste(im, sponsor('FERNWICK', 70, Y, K, XBI, border=Y), -1.715, 0.500, w_m=0.330); ch.paste(im, sponsor('ARCVALE', 60, K, W), -1.715, 0.395, w_m=0.230)
        for yy, nm2, fg in ((0.33, 'ALDER & PIKE', W), (-0.28, 'VELTREX', Y)): ch.paste(im, sponsor(nm2, 50, fg), yy, 0.268, h_m=0.044)
        for yy in (0.60, -0.62): ch.paste(im, jack(60), yy, 0.290, h_m=0.032)
        fin.paste(im, look(goat(420, W)), -1.800, 1.115, h_m=0.215)
    # from above
    rp = Image.new('RGBA', (760, 640), (0, 0, 0, 0)); ImageDraw.Draw(rp).rounded_rectangle([0, 0, 759, 639], radius=22, fill=(247, 247, 243, 255), outline=K, width=9)
    T_.paste(im, rp, 0.0, -0.500, w_m=0.70, rot=-90)
    band = Image.new('RGBA', (1000, 92), (8, 8, 9, 255)); t = fit_h(text_img('HOLLBACH MOTORSPORT', 70, W, CB), 52); band.alpha_composite(t, ((1000 - t.width) // 2, 20)); T_.paste(im, band, 0.0, 0.075, w_m=0.98, rot=90)
    T_.paste(im, wordmark(130, K, 3, E1), 0.0, 1.580, w_m=0.82, rot=90)

    # nose and tail
    F_.paste(im, sponsor('TARN', 90, W, RD, XBI), -0.655, 0.498, w_m=0.150); F_.paste(im, sponsor('VELTREX', 60, W, K), 0.655, 0.498, w_m=0.180)
    F_.paste(im, arrow(80), 0.0, 0.425, h_m=0.045)
    B_.paste(im, bock(300, W, 7, E3), 0.0, 0.462, w_m=0.700)
    B_.paste(im, sponsor('TORVANE', 90, W, RD), -0.440, 0.852, w_m=0.290); B_.paste(im, sponsor('FERNWICK', 90, Y, K, XBI), 0.440, 0.852, w_m=0.290); B_.paste(im, arrow(80), -0.395, 0.430, h_m=0.050)
    WT_.paste(im, wordmark(200, K, 5, (244, 188, 29, 255)), 0.0, -1.880, w_m=1.10)
    # mud flap print (opaque panel, 6 px of bleed all round)
    u0, v0, u1, v1 = LY.FLAPS; x0, y1 = px((u0, v0)); x1, y0 = px((u1, v1)); fw, fh = int(round(x1 - x0)) + 12, int(round(y1 - y0)) + 12
    fp = Image.new('RGBA', (fw, fh), K); ImageDraw.Draw(fp).rectangle([0, int(fh * 0.36), fw, int(fh * 0.64)], fill=Y)      # a plain stripe: lettering here would be cut by the bumper
    im.alpha_composite(fp, (int(round(x0)) - 6, int(round(y0)) - 6))
    im.save(OUT + 'livery_decals.webp', quality=92, method=4)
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
        t = fit_h(text_img('HOL B 26', 80, (12, 12, 12, 255), 'FiraSansCondensed-Bold.ttf', track=6), 74)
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
    im = Image.new('RGB', (s, s), (20, 20, 22)); d = ImageDraw.Draw(im)
    t = fit_w(wordmark(60, (245, 245, 245, 255)), 200)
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
    cabin().works(save_nrm, normal_from_height, OUT, red=(168, 122, 18), vinyl=(31, 31, 33), board=(44, 44, 47))


def metal():
    cabin().metal(save_nrm, normal_from_height, OUT, turned=False)


def dash():
    """round instruments, the rally computer, tape labels, plates: places in art/cockpit/kit.py"""
    P = cabin(); s = 1024; col = Image.new('RGB', (s, s), (16, 16, 17)); W = (234, 234, 226); O = (232, 96, 20)
    em = lambda k: roundel(k, ring=(226, 226, 222, 255), field=(10, 10, 11, 255)); F = dict(ink=W, ground=(10, 10, 11), fnt=P.CB, ring=False)
    col.paste(P.face(384, 10, 1, 4, red=8.2, unit='RPM x1000', mark=(em(64), .335), zone=[(8.2, 10, (206, 40, 26))], numsize=.150, **F), (0, 0))
    col.paste(P.face(384, 240, 40, 3, unit='KM/H', mark=(em(64), .335), numsize=.140, **F), (384, 0))
    G = (46, 140, 70)
    col.paste(P.face(256, 4, 1, 1, labels=['50', '70', '90', '110', '130'], unit='WATER', sub='C', zone=[(1, 2.4, G), (3, 4, (206, 40, 26))], numsize=.150, **F), (768, 0))
    col.paste(P.face(256, 4, 1, 1, labels=['0', '2', '4', '6', '8'], unit='OIL', sub='BAR', zone=[(0, .75, (206, 40, 26)), (1.5, 3, G)], numsize=.165, **F), (768, 256))
    col.paste(P.face(256, 4, 1, 1, labels=['0', '.5', '1', '1.5', '2'], unit='BOOST', sub='BAR', zone=[(3.2, 4, (206, 40, 26))], numsize=.160, **F), (0, 384))
    col.paste(P.face(256, 2, 1, 1, labels=['E', '1/2', 'F'], unit='FUEL', zone=[(0, .3, (206, 40, 26))], numsize=.165, **F), (256, 384))
    # the co-driver's computer: two rows of red segment figures
    k = 3; im = Image.new('RGB', (512 * k, 256 * k), (34, 34, 37)); d = ImageDraw.Draw(im); on, off = (255, 66, 34), (44, 13, 11)
    for y, t, v in ((22, 'STAGE', '012.48'), (130, 'NEXT', '000.72')):
        d.rounded_rectangle([18 * k, y * k, 372 * k, (y + 94) * k], radius=6 * k, fill=(15, 6, 7), outline=(8, 8, 9), width=3 * k); P.segments(d, 26 * k, (y + 14) * k, 330 * k, 66 * k, v, on, off)
        d.text((444 * k, (y + 26) * k), t, fill=W, font=P.font(P.CB, 32 * k), anchor='mm'); d.text((444 * k, (y + 66) * k), 'KM', fill=(150, 150, 150), font=P.font(P.CS, 26 * k), anchor='mm')
    d.text((195 * k, 240 * k), 'HOLLBACH  RALLY  COMPUTER', fill=(168, 168, 166), font=P.font(P.CM, 17 * k), anchor='mm'); col.paste(im.resize((512, 256), Image.LANCZOS), (512, 512))
    blue, red, black = (24, 62, 142), (158, 24, 24), (14, 14, 15)
    col.paste(P.tape_label((512, 64), ['IGN', 'FUEL', 'FAN', 'LAMPS', 'WIPE', 'HORN'], [red, blue, blue, black, blue, red]), (0, 640))
    col.paste(P.tape_label((384, 64), ['EYES ON THE ROAD'], [red], k=.62), (0, 704)); col.paste(P.tape_label((384, 64), ['MAP LIGHT', 'FUSES'], [black, blue], k=.58), (0, 768))
    col.paste(P.engraved((384, 128), [('HOLLBACH WORKS TEAM', .5, .27, .19, P.CB), ('BOCK  -  CAR No 7', .5, .52, .17, P.CS), ('CLIMBS ANYTHING. EATS HEDGES.', .5, .77, .115, P.CM)], ground=(168, 168, 166), ink=(20, 20, 22)), (384, 768))
    col.paste(P.engraved((384, 128), [(q, (i + .5) / 6, .27, .24, P.CB) for i, q in enumerate(('5', '10', '10', '15', '15', '20'))] + [(q, (i + .5) / 6, .70, .150, P.CS) for i, q in enumerate(('RADIO', 'FAN', 'PUMP', 'WIPE', 'HORN', 'LAMPS'))], ground=(22, 22, 24), ink=W), (0, 832))
    im = Image.new('RGB', (256, 256), (17, 17, 18)); d = ImageDraw.Draw(im); d.ellipse([6, 6, 249, 249], outline=(196, 196, 192), width=5)
    r = em(146); im.paste(r, (55, 40), r); w = fit_w(wordmark(40, (226, 226, 222, 255)), 128); im.paste(w, (64, 172), w); col.paste(im, (768, 768))
    im = Image.new('RGB', (384, 384), (24, 120, 54)); d = ImageDraw.Draw(im); d.ellipse([20, 20, 364, 364], outline=(236, 236, 230), width=12); d.text((192, 196), 'START', fill=(240, 240, 234), font=P.font(P.CB, 108), anchor='mm'); col.paste(im.resize((128, 128), Image.LANCZOS), (512, 896))
    d = ImageDraw.Draw(col)
    for i, c in enumerate(((11, 11, 12), P.CREAM, (206, 30, 22), (240, 104, 20), (236, 236, 230), (92, 92, 96), (28, 28, 30), (40, 150, 70), None, None, (28, 74, 170), (232, 186, 30))):
        if c: d.rectangle([i * 64, 960, i * 64 + 63, 1023], fill=c)
    col.save(OUT + 'dash_col.webp', quality=93, method=6)
    Image.new('L', (256, 256), 150).save(OUT + 'dash_rgh.webp', quality=88)


def suit():
    s = 1024
    im = Image.new('RGB', (s, s), (206, 205, 198)); d = ImageDraw.Draw(im)
    d.rectangle([s // 2, s * 3 // 4, s, s], fill=(30, 30, 32)); d.rectangle([s * 3 // 4, s * 3 // 4, s, s], fill=(150, 108, 14)); d.rectangle([s // 2, s // 2, s, s * 3 // 4], fill=(20, 20, 22))
    hgt = Image.new('L', (s, s), 128); dh = ImageDraw.Draw(hgt)
    for k in range(0, s, 64):
        dh.line([0, k, s, k + 20], fill=100, width=3)
    nz = noise(s, s, 30, 13, 1.5)
    hgt = ImageChops.add(hgt, nz.point(lambda v: max(0, v - 128) // 2))
    im.save(OUT + 'suit_col.webp', quality=90)
    save_nrm(normal_from_height(hgt.filter(ImageFilter.GaussianBlur(1.0)), 1.5), 'suit_nrm.jpg')
    Image.new('L', (256, 256), 220).save(OUT + 'suit_rgh.webp', quality=80)


def paint_nrm():
    """Fine unmodelled panel detail: screws along the top edge of the blisters and round their ends, pin plates on the bonnet."""
    s = 2048; k = s / N; hgt = Image.new('L', (s, s), 128); d = ImageDraw.Draw(hgt)
    def dot(p, r=2.9, h=188): d.ellipse([p[0] * k - r, p[1] * k - r, p[0] * k + r, p[1] * k + r], fill=h)
    for ch in (R_, L_):
        for i in range(12): dot(ch.pt(0.645 + i * 0.118, 0.733 - 0.0022 * i)); 
        for i in range(11): dot(ch.pt(-0.665 - i * 0.118, 0.768))
        for i in range(9): dot(ch.pt(0.40 - i * 0.10, 0.342), 2.4, 180)
        for yy in (0.645, -0.665):
            for z in (0.62, 0.50, 0.38): dot(ch.pt(yy, z))
    for sx in (-1, 1):
        x0, y0 = T_.pt(sx * 0.555, 1.80); d.rounded_rectangle([x0 * k - 20, y0 * k - 20, x0 * k + 20, y0 * k + 20], radius=5, fill=150)
    for i in range(15): dot(F_.pt(-0.63 + 0.09 * i, 0.555), 2.2, 178); dot(B_.pt(-0.63 + 0.09 * i, 0.572), 2.2, 178)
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
    for name, uv in (('door_right', LY.uv_right(0.280, 0.588)), ('door_left', LY.uv_left(0.280, 0.588))):
        places.append(dict(name=name, u=round(uv[0], 5), v=round(uv[1], 5), width=round(0.262 * S, 5), height=round(0.180 * S, 5),
                           angle=0.0, color=[0.012, 0.012, 0.014]))
    uv = LY.uv_top(0.0, -0.500)
    places.append(dict(name='roof', u=round(uv[0], 5), v=round(uv[1], 5), width=round(0.56 * S, 5), height=round(0.43 * S, 5),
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
        'metal_dark': dict(base=[0.09, 0.09, 0.10], roughness=0.45, metallic=1.0, clearcoat=0.0),
        'rim': dict(base=[0.80, 0.80, 0.78], roughness=0.35, metallic=0.0, clearcoat=0.5),
        'tyre': dict(base=[1, 1, 1], roughness=0.85, metallic=0.0, clearcoat=0.0, textures=dict(color='tyre_col.webp', normal='tyre_nrm.jpg', roughness='tyre_rgh.webp')),
        'disc': dict(base=[0.40, 0.38, 0.36], roughness=0.32, metallic=1.0, clearcoat=0.0),
        'caliper': dict(base=[0.62, 0.30, 0.012], roughness=0.35, metallic=0.0, clearcoat=0.5),
        'glass': dict(base=[0.70, 0.80, 0.76], roughness=0.0, metallic=0.0, clearcoat=0.0, opacity=0.25, note='thin tinted glass, double sided'),
        'lamp_glass': dict(base=[0.96, 0.96, 0.96], roughness=0.02, metallic=0.0, clearcoat=0.0, opacity=0.15, note='smooth and clear'),
        'mirror': dict(base=[0.9, 0.9, 0.9], roughness=0.02, metallic=1.0, clearcoat=0.0),
        'lamp_reflector': dict(base=[0.93, 0.93, 0.93], roughness=0.06, metallic=1.0, clearcoat=0.0),
        'lamp_head': dict(base=[1.0, 0.95, 0.85], roughness=0.2, metallic=0.0, clearcoat=0.0, emissive=[1.0, 0.93, 0.80]),
        'lamp_drive': dict(base=[1.0, 0.97, 0.90], roughness=0.2, metallic=0.0, clearcoat=0.0, emissive=[1.0, 0.96, 0.88]),
        'lamp_tail': dict(base=[0.30, 0.008, 0.008], roughness=0.25, metallic=0.0, clearcoat=0.6, emissive=[1.0, 0.03, 0.02]),
        'lamp_brake': dict(base=[0.36, 0.010, 0.008], roughness=0.25, metallic=0.0, clearcoat=0.6, emissive=[1.0, 0.04, 0.02]),
        'lamp_reverse': dict(base=[0.46, 0.46, 0.47], roughness=0.25, metallic=0.0, clearcoat=0.6, emissive=[1.0, 1.0, 0.95]),
        'lamp_indicator': dict(base=[0.72, 0.26, 0.01], roughness=0.25, metallic=0.0, clearcoat=0.6, emissive=[1.0, 0.45, 0.02]),
        'interior': dict(base=[1, 1, 1], roughness=0.55, metallic=0.0, clearcoat=0.0, textures=dict(color='interior_col.webp', normal='interior_nrm.jpg', roughness='interior_rgh.webp')),
        'dash': dict(base=[1, 1, 1], roughness=0.7, metallic=0.0, clearcoat=0.0, textures=dict(color='dash_col.webp', roughness='dash_rgh.webp')),
        'suede': dict(base=[0.020, 0.020, 0.022], roughness=0.97, metallic=0.0, clearcoat=0.0),
        'harness': dict(base=[0.66, 0.36, 0.015], roughness=0.8, metallic=0.0, clearcoat=0.0),
        'cage': dict(base=[0.50, 0.505, 0.49], roughness=0.42, metallic=0.0, clearcoat=0.3),
        'suit': dict(base=[1, 1, 1], roughness=0.85, metallic=0.0, clearcoat=0.0, textures=dict(color='suit_col.webp', normal='suit_nrm.jpg', roughness='suit_rgh.webp')),
        'helmet': dict(base=[0.85, 0.85, 0.83], roughness=0.2, metallic=0.0, clearcoat=0.8),
        'visor': dict(base=[0.01, 0.01, 0.012], roughness=0.03, metallic=0.0, clearcoat=1.0, opacity=0.8),
        'mesh': dict(base=[0.015, 0.015, 0.016], roughness=0.45, metallic=0.6, clearcoat=0.0, textures=dict(color='mesh_col.png'), note='alpha tested, repeats'),
        'plate': dict(base=[1, 1, 1], roughness=0.4, metallic=0.0, clearcoat=0.0, textures=dict(color='plate_col.webp')),
        'flap': dict(base=[0.035, 0.035, 0.038], roughness=0.62, metallic=0.0, clearcoat=0.0, note='plain dark rubber; the printed panel on each flap is a paint face using the decal sheet'),
        'underbody': dict(base=[0.03, 0.03, 0.032], roughness=0.75, metallic=0.0, clearcoat=0.0),
    }
    M['needles'] = {
        'needle_rpm': dict(zero_angle=0.0, full_angle=round(-1.5 * math.pi, 6), zero_value=0, full_value=10000, unit='rpm', axis='local Z'),
        'needle_speed': dict(zero_angle=0.0, full_angle=round(-1.5 * math.pi, 6), zero_value=0, full_value=240, unit='km/h', axis='local Z'),
    }
    json.dump(M, open(OUT + 'materials.json', 'w'), indent=1)


if __name__ == '__main__':
    only = sys.argv[1:]
    jobs = dict(numbers=numbers, mask=livery_mask, decals=livery_decals, tyre=tyre, plate=plate, mesh=mesh, flap=flap, interior=interior, metal=metal,
                dash=dash, suit=suit, paint_nrm=paint_nrm, json=materials_json)
    for k, fn in jobs.items():
        if only and k not in only:
            continue
        fn(); print('ok', k)
