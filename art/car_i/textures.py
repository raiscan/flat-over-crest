"""Paint every texture with PIL (system python3). Usage: python3 textures.py"""
import os, sys, math, json, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops, ImageMath
import layout as LY
import livery as LV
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
CB = 'FiraSansCondensed-ExtraBold.ttf'; BK = 'FiraSans-HeavyItalic.ttf'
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
        if k == 'WT': return px((LY.WING_T[0] + (a + 0.8) * LY.S, LY.WING_T[1] + (b - LY.WY) * LY.S))
        if k == 'WB': return px((LY.WING_B[0] + (a + 0.8) * LY.S, LY.WING_B[1] + (b - LY.WY) * LY.S))
        if k == 'W2T': return px((LY.WING2_T[0] + (a + 0.75) * LY.S, LY.WING2_T[1] + (b - LY.WY) * LY.S))
        if k == 'W2B': return px((LY.WING2_B[0] + (a + 0.75) * LY.S, LY.WING2_B[1] + (b - LY.WY) * LY.S))
        if k in ('PR', 'PL'): return px(LY.uv_plate(k == 'PR', a, b))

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
STUDS = fasteners.arches((1.255, .418), (-1.255, .418), .325, 8, 162, 15, .019)
PINS = (.500, 1.800, .092, 76)  # x, y, plate width, angle in the bonnet chart


# ------------------------------------------------------------------ livery mask
def livery_mask():
    im = LV.paint_mask(Chart, N)
    im.quantize(256, method=Image.MEDIANCUT, dither=0).save(OUT + 'livery_mask.png', optimize=True)
    return im


# ------------------------------------------------------------------ decals
def roundel(size, ring=(232, 233, 238, 255), field=(14, 15, 20, 255)):
    """Tanigawa emblem: the horned mask (old name kept: the cabin pictures ask for it)"""
    return LV.mask(size, ring, field)


def wordmark(h, fill=(255, 255, 255, 255), stroke=0, sf=(0, 0, 0, 255)):
    return text_img('TANIGAWA', h, fill, BK, stroke=stroke, stroke_fill=sf, track=h * 0.05)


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


def flag(w, h, kind=0):
    """Invented crew flags."""
    im = Image.new('RGBA', (w, h), (244, 244, 240, 255) if kind else (18, 78, 96, 255)); d = ImageDraw.Draw(im)
    if kind: d.rectangle([0, 0, w * 0.30, h], fill=(190, 40, 34, 255)); d.rectangle([w * 0.30, h * 0.40, w, h * 0.60], fill=(26, 60, 120, 255))
    else: d.polygon([(0, 0), (w * 0.45, h / 2), (0, h)], fill=(240, 190, 40, 255)); d.rectangle([0, h * 0.82, w, h], fill=(244, 244, 240, 255))
    d.rectangle([0, 0, w - 1, h - 1], outline=(20, 20, 20, 255), width=2)
    return im


def door_plate():
    W, H = 760, 640
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, W - 1, H - 1], radius=24, fill=(247, 246, 241, 255), outline=(12, 12, 14, 255), width=8)
    d.rounded_rectangle([14, 14, W - 15, 122], radius=14, fill=(16, 17, 20, 255))
    t = fit_h(text_img('RALLY OF THE GLENS', 44, (255, 255, 255, 255), CB), 52); im.alpha_composite(t, ((W - t.width) // 2, 42))
    d.rectangle([14, H - 122, W - 15, H - 16], fill=(20, 92, 64, 255))
    t = fit_h(text_img('ALDER & PIKE', 60, (255, 240, 205, 255), XB), 54); im.alpha_composite(t, ((W - t.width) // 2, H - 97))
    return im


def sticker_e(s):
    im = Image.new('RGBA', (s, s), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.ellipse([0, 0, s - 1, s - 1], fill=(205, 25, 30, 255), outline=(255, 255, 255, 255), width=max(2, s // 12))
    t = fit_h(text_img('E', s, (255, 255, 255, 255), XB), int(s * 0.5)); im.alpha_composite(t, ((s - t.width) // 2, (s - t.height) // 2))
    return im


def sticker_cut(s):
    im = Image.new('RGBA', (s, s), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.polygon([(s / 2, 2), (s - 2, s - 2), (2, s - 2)], fill=(30, 80, 190, 255), outline=(255, 255, 255, 255))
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
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0)); d = ImageDraw.Draw(im); W, K = LV.W, LV.K
    P1 = Chart('PR'); P2 = Chart('PL'); WT = Chart('WT'); WB = Chart('WB'); plate = door_plate(); big = LV.oni(330, W, K, e=0.100)
    TARN = lambda: sponsor('TARN', 90, W, (16, 17, 20, 255), XBI); VEL = lambda bg=(28, 66, 140, 255): sponsor('VELTREX', 70, W, bg, XBI); TOR = lambda: sponsor('TORVANE', 70, K, (246, 196, 34, 255), XBI)
    KES = lambda: sponsor('KESTREL LAMPS', 60, K, (247, 246, 241, 255), CBI); BRA = lambda: sponsor('BRAEHEAD FUELS', 60, W, (20, 104, 60, 255), CBI); FER = lambda: sponsor('FERNWICK', 70, (255, 214, 60, 255), (24, 38, 74, 255), XBI); ARC = lambda: sponsor('ARCVALE', 70, W, (120, 34, 92, 255), XB)
    for ch in (R_, L_):
        ch.poly(d, [(-0.178, 0.935), (-0.178, 1.380), (-0.262, 1.380), (-0.262, 0.935)], (9, 9, 10, 255))       # blacked-out middle pillar
        ch.paste(im, plate, 0.245, 0.612, w_m=0.50)
        ch.paste(im, big, -.520, .730, w_m=.533)
        ch.paste(im, LV.mask(340, K, W), 1.126, .826, h_m=.155)
        fasteners.studs(im, ch, STUDS)
        for yy, a in ((0.52, VEL()), (0.12, FER()), (-0.30, BRA())): ch.paste(im, a, yy, 0.268, h_m=0.062)
        ch.paste(im, TARN(), -1.965, 0.330, w_m=0.155)
        ch.paste(im, TOR(), 1.865, 0.470, w_m=0.150)
        nm = Image.new('RGBA', (560, 150), (0, 0, 0, 0))
        for q, (t, k) in enumerate((('R. KUROGI', 0), ('S. LINDHOLM', 1))):
            nm.alpha_composite(flag(96, 62, k), (0, 6 + 74 * q)); nm.alpha_composite(fit_h(text_img(t, 50, W, CB, stroke=3, stroke_fill=K), 56), (112, 4 + 74 * q))
        ch.paste(im, nm.crop(nm.getbbox()), 0.395, 0.856, h_m=0.072)
        ch.paste(im, sticker_e(90), 0.500 + 0.12, 0.600 + 0.10, h_m=0.050); ch.paste(im, sticker_cut(90), 0.62, 0.635, h_m=0.050)
        for yy in (0.66, -0.66): ch.paste(im, jack(60), yy, 0.232, h_m=0.030)
    # from above
    rp = Image.new('RGBA', (760, 640), (0, 0, 0, 0)); ImageDraw.Draw(rp).rounded_rectangle([0, 0, 759, 639], radius=26, fill=(247, 246, 241, 255), outline=(12, 12, 14, 255), width=9)
    T_.paste(im, rp, 0.0, -0.570, w_m=0.66, rot=-90)
    band = Image.new('RGBA', (1060, 92), (12, 12, 14, 255)); t = fit_h(wordmark(80, W), 60); band.alpha_composite(t, ((1060 - t.width) // 2, 16)); T_.paste(im, band, 0.0, 0.066, w_m=1.02, rot=90)
    fasteners.keepers(im, T_, *PINS, W)
    T_.paste(im, LV.mask(760, W, K), 0.0, 1.590, h_m=.235, rot=90); T_.paste(im, LV.oni(260, W, K, e=0.100), 0.0, 1.822, w_m=0.450, rot=90)
    T_.paste(im, sponsor('VELTREX', 70, K, (247, 246, 241, 255), XBI), 0.300, 1.585, w_m=0.205, rot=90)
    T_.paste(im, wordmark(110, K), 0.0, -1.700, w_m=0.66, rot=-90)
    # nose
    F_.paste(im, KES(), -0.640, 0.532, w_m=0.180); F_.paste(im, TARN(), 0.640, 0.532, w_m=0.120); F_.paste(im, arrow(80), 0.560, 0.284, h_m=0.036)
    # tail: the name, big enough for the car behind
    B_.paste(im, LV.oni(420, K, W, e=0.075), 0.0, 0.526, w_m=0.500)
    B_.paste(im, FER(), -0.535, 0.575, w_m=0.215); B_.paste(im, TOR(), 0.535, 0.575, w_m=0.215)
    B_.paste(im, arrow(80, W), -.500, .427, h_m=.065)
    B_.paste(im, arrow(80, K), -.500, .427, h_m=.049)
    B_.paste(im, wordmark(90, K), 0.0, 0.862, w_m=0.270)
    # wing: the maker's name on top and underneath, a mask on each end plate
    WT.paste(im, wordmark(170, W), 0.0, LY.WY + 0.018, w_m=0.90)
    WB.paste(im, wordmark(170, W).transpose(Image.FLIP_TOP_BOTTOM), 0.0, LY.WY, w_m=0.70)
    for q in (P1, P2): q.paste(im, LV.mask(300, W), -2.055, 1.270, h_m=0.170)
    # mud flap print (opaque panel, 6 px of bleed all round)
    u0, v0, u1, v1 = LY.FLAPS; x0, y1 = px((u0, v0)); x1, y0 = px((u1, v1)); fw, fh = int(round(x1 - x0)) + 12, int(round(y1 - y0)) + 12
    fp = Image.new('RGBA', (fw, fh), (196, 22, 28, 255)); tt = fit_h(LV.oni(120, W), int(fh * 0.62)); fp.alpha_composite(tt, ((fw - tt.width) // 2, (fh - tt.height) // 2)); im.alpha_composite(fp, (int(round(x0)) - 6, int(round(y0)) - 6))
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
            for txt, fnt, hh in (('TARN', BK if os.path.exists(FD + BK) else XBI, 70), ('ALLSORTS', XBI, 52), ('205/65 R15  94Q', CB, 34), ('MADE TO FIT', CB, 26)):
                t = letters(txt, hh, fnt)
                if txt == 'ALLSORTS':  # keep the size and the maker in their old places
                    mark = t.resize((210, 46)); t = Image.new('RGBA', (236, hh)); t.paste(mark, ((t.width - mark.width) // 2, 3))
                if txt == 'MADE TO FIT': t = t.resize((208, hh))
                strip.paste(255, (x, (strip.height - t.height) // 2), t.split()[3])
                x += t.width + (150 if txt != 'MADE TO FIT' else 190)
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
        t = fit_h(text_img('TNG 99 ON', 80, (12, 12, 12, 255), 'FiraSansCondensed-Bold.ttf', track=6), 74)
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
    """places as in art/cockpit/kit.py; this car's own: 320-512 carbon twill, 672-800 red leather"""
    P = cabin(); P.works(save_nrm, normal_from_height, OUT, vinyl=(30, 30, 33), flock=(26, 26, 29), paint=(226, 225, 219)); s = 1024; W_, H_, c = s, 192, 4
    col = Image.open(OUT + 'interior_col.webp').convert('RGB'); nr = Image.open(OUT + 'interior_nrm.jpg').convert('RGB'); rg = Image.open(OUT + 'interior_rgh.webp').convert('L')
    tile = Image.new('RGB', (16, 16)); th = Image.new('L', (16, 16)); prof = (.35, .95, 1.0, .55)
    for y in range(16):
        for x in range(16):
            warp = (x // c + y // c) % 4 < 2; f = prof[x % c] if warp else prof[y % c]; g = int((17 + 30 * f) if warp else (11 + 15 * f)); tile.putpixel((x, y), (g, g, g + 2)); th.putpixel((x, y), int((110 if warp else 90) + 50 * f))
    cw = Image.new('RGB', (W_, H_)); ch = Image.new('L', (W_, H_))
    for y in range(0, H_, 16):
        for x in range(0, W_, 16): cw.paste(tile, (x, y)); ch.paste(th, (x, y))
    red = P.hide((158, 17, 20), 128, 60, .70, 1.14)
    col.paste(cw, (0, 320)); col.paste(red, (0, 672)); nr.paste(normal_from_height(ch, .7), (0, 320)); soft = nr.crop((0, 672, s, 800)); nr.paste(Image.blend(soft, Image.new('RGB', soft.size, (128, 128, 255)), .62), (0, 672)); rg.paste(92, (0, 320, s, 512)); rg.paste(178, (0, 672, s, 800))
    col.save(OUT + 'interior_col.webp', quality=92, method=6); save_nrm(nr, 'interior_nrm.jpg'); rg.save(OUT + 'interior_rgh.webp', quality=88)


def metal():
    cabin().metal(save_nrm, normal_from_height, OUT, turned=False)


def dash():
    """round instruments, the rally computer, tape labels, plates: places in art/cockpit/kit.py"""
    P = cabin(); s = 1024; col = Image.new('RGB', (s, s), (16, 16, 17)); W = (234, 234, 226); O = (232, 96, 20)
    em = lambda k: roundel(k, ring=(226, 226, 222, 255), field=(10, 10, 11, 255)); F = dict(ink=W, ground=(10, 10, 11), fnt=P.CB, ring=False)
    col.paste(P.face(384, 9, 1, 4, red=7.6, unit='RPM x1000', mark=(LV.mask(74, (190, 20, 24, 255)), .335), zone=[(7.6, 9, (206, 24, 22))], numsize=.175, ink=(18, 18, 20), ground=(232, 231, 224), fnt=P.CB, ring=False), (0, 0))
    col.paste(P.face(384, 240, 40, 3, unit='KM/H', mark=(em(64), .335), numsize=.150, **F), (384, 0))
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
    d.text((195 * k, 240 * k), 'TANIGAWA  STAGE  COMPUTER', fill=(168, 168, 166), font=P.font(P.CM, 17 * k), anchor='mm'); col.paste(im.resize((512, 256), Image.LANCZOS), (512, 512))
    blue, red, black = (24, 62, 142), (158, 24, 24), (14, 14, 15)
    col.paste(P.tape_label((512, 64), ['IGN', 'FUEL', 'FAN', 'LAMPS', 'WIPE', 'HORN'], [red, blue, blue, black, blue, red]), (0, 640))
    col.paste(P.tape_label((384, 64), ['EYES ON THE ROAD'], [red], k=.62), (0, 704)); col.paste(P.tape_label((384, 64), ['MAP LIGHT', 'FUSES'], [black, blue], k=.58), (0, 768))
    col.paste(P.engraved((384, 128), [('TANIGAWA WORKS', .5, .27, .20, P.CB), ('ONI  -  CAR No 3', .5, .52, .17, P.CS), ('THE RED DEMON', .5, .77, .115, P.CM)], ground=(168, 168, 166), ink=(20, 20, 22)), (384, 768))
    col.paste(P.engraved((384, 128), [(q, (i + .5) / 6, .27, .24, P.CB) for i, q in enumerate(('5', '10', '10', '15', '15', '20'))] + [(q, .02 + .96 * (i + .5) / 6, .70, .135, P.CS) for i, q in enumerate(('RADIO', 'FAN', 'PUMP', 'WIPE', 'HORN', 'LAMPS'))], ground=(22, 22, 24), ink=W), (0, 832))
    im = Image.new('RGB', (256, 256), (17, 17, 18)); d = ImageDraw.Draw(im); d.ellipse([6, 6, 249, 249], outline=(196, 26, 28), width=9)
    r = em(124); im.paste(r, (66, 36), r); w = fit_w(wordmark(40, (226, 226, 222, 255)), 128); im.paste(w, (64, 176), w); col.paste(im, (768, 768))
    im = Image.new('RGB', (384, 384), (24, 120, 54)); d = ImageDraw.Draw(im); d.ellipse([20, 20, 364, 364], outline=(236, 236, 230), width=12); d.text((192, 196), 'START', fill=(240, 240, 234), font=P.font(P.CB, 108), anchor='mm'); col.paste(im.resize((128, 128), Image.LANCZOS), (512, 896))
    d = ImageDraw.Draw(col)
    for i, c in enumerate(((11, 11, 12), P.CREAM, (206, 30, 22), (240, 104, 20), (236, 236, 230), (92, 92, 96), (28, 28, 30), (40, 150, 70), None, None, (28, 74, 170), (232, 186, 30))):
        if c: d.rectangle([i * 64, 960, i * 64 + 63, 1023], fill=c)
    col.save(OUT + 'dash_col.webp', quality=93, method=6)
    Image.new('L', (256, 256), 150).save(OUT + 'dash_rgh.webp', quality=88)


def suit():
    """white overalls, red chest torn by claws; below: white, black, red"""
    s = 1024; WH, RD, BK_ = (222, 220, 212), (164, 18, 22), (26, 26, 28)
    im = Image.new('RGB', (s, s), WH); d = ImageDraw.Draw(im)
    d.rectangle([s // 2, s * 3 // 4, s, s], fill=BK_); d.rectangle([s * 3 // 4, s * 3 // 4, s, s], fill=RD); d.rectangle([s // 2, s // 2, s, s * 3 // 4], fill=(230, 229, 223))
    d.rectangle([0, 0, s, 230], fill=RD)
    for k in range(16): d.polygon(LV.torn((k * 64 + 20, 216), (k * 64 + 44, 330 + 34 * (k % 3)), 46, 0.0, 200 + k), fill=RD)
    t = fit_w(wordmark(70, (240, 240, 236, 255)), 260); im.paste(t, (s // 2 - 130, 60), t)
    hgt = Image.new('L', (s, s), 128); dh = ImageDraw.Draw(hgt)
    for k in range(0, s, 64): dh.line([0, k, s, k + 20], fill=100, width=3)
    nz = noise(s, s, 30, 13, 1.5); hgt = ImageChops.add(hgt, nz.point(lambda v: max(0, v - 128) // 2))
    im.save(OUT + 'suit_col.webp', quality=90); save_nrm(normal_from_height(hgt.filter(ImageFilter.GaussianBlur(1.0)), 1.5), 'suit_nrm.jpg'); Image.new('L', (256, 256), 220).save(OUT + 'suit_rgh.webp', quality=80)


def paint_nrm():
    """Rivets around the arch flares and sill, pressed plates under the bonnet pins."""
    s = 2048; k = s / N
    hgt = Image.new('L', (s, s), 128); d = ImageDraw.Draw(hgt)
    for ch in (R_, L_):
        fasteners.press_studs(d, ch, k, STUDS)
        for y in [0.9 - i * 0.12 for i in range(16)]:
            x0, y0 = ch.pt(y, 0.335)
            d.ellipse([x0 * k - 2.6, y0 * k - 2.6, x0 * k + 2.6, y0 * k + 2.6], fill=185)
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
    for name, uv in (('door_right', LY.uv_right(0.245, 0.612)), ('door_left', LY.uv_left(0.245, 0.612))):
        places.append(dict(name=name, u=round(uv[0], 5), v=round(uv[1], 5), width=round(0.30 * S, 5), height=round(0.205 * S, 5),
                           angle=0.0, color=[0.012, 0.012, 0.014]))
    uv = LY.uv_top(0.0, -0.570)
    places.append(dict(name='roof', u=round(uv[0], 5), v=round(uv[1], 5), width=round(0.54 * S, 5), height=round(0.41 * S, 5),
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
        'metal_dark': dict(base=[0.107, 0.113, 0.127], roughness=0.31, metallic=1.0, clearcoat=0.0),
        'rim': dict(base=[0.80, 0.796, 0.766], roughness=0.25, metallic=0.0, clearcoat=0.5, road=[.402, .419, .441, .314, .67]),
        'tyre': dict(base=[1, 1, 1], roughness=0.85, metallic=0.0, clearcoat=0.0, textures=dict(color='tyre_col.webp', normal='tyre_nrm.jpg', roughness='tyre_rgh.webp')),
        'disc': dict(base=[0.40, 0.38, 0.36], roughness=0.32, metallic=1.0, clearcoat=0.0),
        'caliper': dict(base=[0.55, 0.015, 0.015], roughness=0.35, metallic=0.0, clearcoat=0.5),
        'glass': dict(base=[0.70, 0.80, 0.76], roughness=0.0, metallic=0.0, clearcoat=0.0, opacity=0.25, note='thin tinted glass, double sided'),
        'lamp_glass': dict(base=[0.96, 0.96, 0.96], roughness=0.02, metallic=0.0, clearcoat=0.0, opacity=0.15, textures=dict(normal='lamp_flute_nrm.jpg'), note='uv = metres x 6 across the car; fine vertical prism ribs, about 5 mm pitch, keep the strength low (0.3)'),
        'mirror': dict(base=[0.9, 0.9, 0.9], roughness=0.02, metallic=1.0, clearcoat=0.0),
        'lamp_reflector': dict(base=[0.93, 0.93, 0.93], roughness=0.06, metallic=1.0, clearcoat=0.0),
        'lamp_head': dict(base=[0.934, 0.954, 0.994], roughness=0.165, metallic=0.0, clearcoat=0.0, emissive=[1.0, 0.93, 0.80]),
        'lamp_drive': dict(base=[1.0, 0.97, 0.90], roughness=0.2, metallic=0.0, clearcoat=0.0, emissive=[1.0, 0.96, 0.88]),
        'lamp_tail': dict(base=[0.231, 0.003, 0.012], roughness=0.17, metallic=0.0, clearcoat=0.6, emissive=[1.0, 0.03, 0.02]),
        'lamp_brake': dict(base=[0.577, 0.012, 0.007], roughness=0.16, metallic=0.0, clearcoat=0.6, emissive=[1.0, 0.04, 0.02]),
        'lamp_reverse': dict(base=[0.46, 0.46, 0.47], roughness=0.25, metallic=0.0, clearcoat=0.6, emissive=[1.0, 1.0, 0.95]),
        'lamp_indicator': dict(base=[0.911, 0.196, 0.009], roughness=0.18, metallic=0.0, clearcoat=0.6, emissive=[1.0, 0.45, 0.02]),
        'interior': dict(base=[1, 1, 1], roughness=0.55, metallic=0.0, clearcoat=0.0, textures=dict(color='interior_col.webp', normal='interior_nrm.jpg', roughness='interior_rgh.webp')),
        'dash': dict(base=[1, 1, 1], roughness=0.7, metallic=0.0, clearcoat=0.0, textures=dict(color='dash_col.webp', roughness='dash_rgh.webp')),
        'suede': dict(base=[0.020, 0.020, 0.022], roughness=0.97, metallic=0.0, clearcoat=0.0),
        'harness': dict(base=[0.78, 0.045, 0.035], roughness=0.8, metallic=0.0, clearcoat=0.0),
        'cage': dict(base=[0.635, 0.646, 0.674], roughness=0.295, metallic=0.0, clearcoat=0.3),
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
