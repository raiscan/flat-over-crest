"""Paint every texture with PIL (system python3). Usage: python3 textures.py"""
import os, sys, math, json, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops, ImageMath
import layout as LY

OUT = os.environ.get('FOC_TEX', HERE + '/out/tex').rstrip('/') + '/'      # FOC_TEX=dir paints beside the delivered textures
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
        if k == 'WT': return px((LY.WING_T[0] + (a + 0.9) * LY.S, LY.WING_T[1] + (b + 2.30) * LY.S))
        if k == 'WB': return px((LY.WING_B[0] + (a + 0.9) * LY.S, LY.WING_B[1] + (b + 2.30) * LY.S))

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


def sstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def curves():
    return json.load(open(HERE + '/work/curves.json'))


# ------------------------------------------------------------------ livery mask: three metals
def fair_curve(pts, ds=0.01, passes=60):
    """The traced crease wobbles a little where the canopy runs out flat into the tail. Mirror it over the centre line, resample
    evenly and smooth, with the start (where it meets the C line) held; returns the right half again, ending on x = 0."""
    full = [tuple(p) for p in pts] + [(-p[0], p[1], p[2]) for p in reversed(pts[:-1])]
    acc = [0.0]
    for a, b in zip(full, full[1:]):
        acc.append(acc[-1] + math.dist(a, b))
    n = int(acc[-1] / ds / 2) * 2                              # even: the middle sample sits on the centre line
    out = []; j = 0
    for i in range(n + 1):
        s = acc[-1] * i / n
        while j < len(acc) - 2 and acc[j + 1] < s:
            j += 1
        t = (s - acc[j]) / max(1e-9, acc[j + 1] - acc[j])
        out.append([full[j][c] + (full[j + 1][c] - full[j][c]) * t for c in range(3)])
    for _ in range(passes):
        out = [out[0]] + [[0.25 * out[i - 1][c] + 0.5 * out[i][c] + 0.25 * out[i + 1][c] for c in range(3)] for i in range(1, n)] + [out[-1]]
    half = out[:n // 2 + 1]
    half[-1][0] = 0.0
    return half


def livery_mask():
    """red = leading metal: the whole lower body (nose, front wings, doors inside the C, haunches, sills, tail, bumpers);
    green = second metal: the canopy only (screen pillars, roof, engine deck), a teardrop that ends just above the tail lamp;
    blue = third metal: under the C line and the spine, a painted line along the border between canopy and haunches,
    and (mostly via the swatches) grille surround, mirrors, wing plates."""
    global SSAA
    SSAA = 2
    NN = N * SSAA
    im = Image.new('RGB', (NN, NN), (255, 0, 0))
    d = ImageDraw.Draw(im)
    G = (0, 255, 0); Bc = (0, 0, 255); Rc = (255, 0, 0)
    C = curves()
    cl = C['cline']; nt = C['cline_top']; J = C['junction']
    side = [(p[1], p[2]) for p in cl]
    top = [(p[0], p[1]) for p in cl[:nt]]
    # the junction of canopy and lower body is a crease the body already has. Where the C line crosses it (behind the door)
    # the border of the second metal leaves the C line and follows the crease back round the tail of the canopy.
    _, km, jm = min((sum((cl[k][i] - J[j][i]) ** 2 for i in range(3)), k, j) for k in range(nt) for j in range(len(J)))
    Cu = cl[:km + 1]; Ju = fair_curve(J[jm:])
    Jr = [p for p in Ju if p[1] < -1.55] or Ju[-2:]            # the part that the tail chart sees
    for ch in (R_, L_):
        ch.poly(d, [(p[1], p[2]) for p in Cu] + [(p[1], p[2]) for p in Ju] + [(Ju[-1][1], 1.46), (side[0][0], 1.46)], G)
    for sx in (-1, 1):
        T_.poly(d, [(0.0, top[0][1])] + [(sx * p[0], p[1]) for p in Cu] + [(sx * p[0], p[1]) for p in Ju] + [(0.0, Ju[-1][1])], G)
    B_.poly(d, [(Jr[0][0], 1.40)] + [(p[0], p[2]) for p in Jr] + [(-p[0], p[2]) for p in reversed(Jr)] + [(-Jr[0][0], 1.40)], G)
    # the screen pillar ahead of the C line is second metal right down to its foot (it used to turn to the leading metal half way down)
    gbf = lambda x: 0.98 - 0.26 * abs(x / 0.8) ** 2.2          # design.gb_front: foot of the canopy in plan
    yf, zf = side[0]
    for ch in (R_, L_):
        ch.poly(d, [(yf, zf), (yf, zf - 0.04), (0.82, zf - 0.04), (0.82, 1.46), (yf, 1.46)], G)
    xf = top[0][0]
    cap = [(0.62, yf)] + [(x, gbf(x) - 0.015) for x in (0.62, 0.66, 0.70, 0.74)] + [(0.775, 0.715), (0.795, 0.675), (0.808, 0.62), (0.814, 0.55), (0.816, yf), (xf, yf)]
    for sx in (-1, 1):
        T_.poly(d, [(sx * x, y) for x, y in cap], G)
    # third metal under the raised strips, so a strip that sits a hair off still has its colour beneath it
    wpx = 0.030 * PPM * SSAA
    for ch in (R_, L_):
        d.line([ch.pt(a, b) for a, b in side], fill=Bc, width=int(wpx), joint='curve')
    for sx in (-1, 1):
        d.line([T_.pt(sx * x, y) for x, y in top], fill=Bc, width=int(wpx), joint='curve')
    d.line([T_.pt(0.0, 2.28), T_.pt(0.0, -2.2)], fill=Bc, width=int(0.024 * PPM * SSAA))
    # the border line itself, painted: the same curve in every chart, so it does not step where two charts meet
    bw = int(0.027 * PPM * SSAA)
    for ch in (R_, L_):
        d.line([ch.pt(p[1], p[2]) for p in Ju], fill=Bc, width=bw, joint='curve')
    for sx in (-1, 1):
        d.line([T_.pt(sx * p[0], p[1]) for p in Ju], fill=Bc, width=bw, joint='curve')
    d.line([B_.pt(p[0], p[2]) for p in Jr] + [B_.pt(-p[0], p[2]) for p in reversed(Jr)], fill=Bc, width=bw, joint='curve')
    # swatches, mirrors, wing end plates
    for key, c in (('m1', Rc), ('m2', G), ('m3', Bc)):
        u, v = LY.SW[key]; r = LY.SWR
        d.rectangle([(u - r) * NN, (1 - v - r) * NN, (u + r) * NN, (1 - v + r) * NN], fill=c)
    u0, v0 = LY.MISC
    d.rectangle([u0 * NN, (1 - (v0 + 0.108)) * NN, (u0 + 0.10) * NN, (1 - v0) * NN + 40], fill=Bc)
    u0, v0 = LY.MIRR
    d.rectangle([u0 * NN - 8, (1 - (v0 + 0.13)) * NN, NN, NN], fill=Bc)
    SSAA = 1
    im = im.resize((N, N), Image.LANCZOS)
    im.save(OUT + 'livery_mask.png', optimize=False, compress_level=6)
    return im


# ------------------------------------------------------------------ decals
def roundel(size, ring=(235, 235, 235, 255), field=(12, 14, 20, 255)):
    """Aurelle emblem: a little cast ingot seen from above (long bar, sloped sides, flat top). No ring, no field."""
    s = size * 4
    im = Image.new('RGBA', (s, s), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    w, h = s * 0.96, s * 0.27
    x0, y0 = (s - w) / 2, (s - h) / 2
    d.rectangle([x0, y0, x0 + w, y0 + h], fill=ring)
    k1, k2 = 0.80, 0.52
    ix0, iy0 = s / 2 - w * k1 / 2, s / 2 - h * k2 / 2
    ix1, iy1 = s / 2 + w * k1 / 2, s / 2 + h * k2 / 2
    t = max(2, int(s * 0.012))
    d.rectangle([ix0, iy0, ix1, iy1], outline=field, width=t)
    for a, b in (((x0, y0), (ix0, iy0)), ((x0 + w, y0), (ix1, iy0)), ((x0 + w, y0 + h), (ix1, iy1)), ((x0, y0 + h), (ix0, iy1))):
        d.line([a, b], fill=field, width=t)
    d.rectangle([x0, y0, x0 + w, y0 + h], outline=field, width=t)
    return im.resize((size, size), Image.LANCZOS)


def wordmark(h, fill=(255, 255, 255, 255), stroke=0, sf=(0, 0, 0, 255)):
    return text_img('AURELLE', h, fill, 'FiraSans-Medium.ttf', stroke=stroke, stroke_fill=sf, track=h * 0.34)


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
    d.rectangle([14, H - 118, W - 15, H - 16], fill=(28, 28, 30, 255))
    t = fit_h(text_img('MAISON VERREY', 60, (236, 222, 190, 255), 'FiraSans-Medium.ttf', track=8), 46); im.alpha_composite(t, (int((W - t.width) / 2), H - 90))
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
    """Restrained: door plates, small maker's lettering, hairline edges to the spine, a handful of stickers."""
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    W = (255, 255, 255, 255); K = (10, 10, 12, 255); INK = (16, 14, 12, 255)
    C = curves()
    cl = C['cline']; nt = C['cline_top']
    side = [(p[1], p[2]) for p in cl]; top = [(p[0], p[1]) for p in cl[:nt]]
    # dark hairlines either side of the raised strips (the strips themselves hide the middle)
    # (no hairlines beside the C line: where the atlas is stretched over the pillars they broke up into teeth; the strip casts its own edge)
    for y0, y1 in ((2.14, 1.02), (-0.255, -0.47), (-0.86, -1.98)):
        d.line([T_.pt(0.0, y0), T_.pt(0.0, y1)], fill=INK, width=int(0.040 * PPM))
    plate = door_plate()
    mk = wordmark(120, K)
    for ch in (R_, L_):
        ch.paste(im, plate, 0.13, 0.640, w_m=0.42)
        # crew names + flag on the door shoulder
        nm = Image.new('RGBA', (560, 150), (0, 0, 0, 0))
        nm.alpha_composite(flag(96, 62), (0, 6)); nm.alpha_composite(fit_h(text_img('A. BRISSAC', 50, K, CB), 50), (112, 8))
        nm.alpha_composite(flag(96, 62), (0, 80)); nm.alpha_composite(fit_h(text_img('T. ODELL', 50, K, CB), 50), (112, 82))
        ch.paste(im, nm.crop(nm.getbbox()), 0.52, 0.770, h_m=0.062)
        ch.paste(im, sticker_e(90), 0.775, 0.735, h_m=0.050)
        ch.paste(im, sticker_cut(90), 0.775, 0.670, h_m=0.050)
        for yy in (0.62, -0.60):
            ch.paste(im, jack(60), yy, 0.285, h_m=0.032)
        ch.paste(im, mk, -1.42, 0.862, w_m=0.30)
        ch.paste(im, sponsor('LUMIGNY', 56, K, (236, 222, 190, 255), CBI), 0.05, 0.335, h_m=0.042)
        ch.paste(im, sponsor('CAPELLE & FILS', 56, W, (96, 18, 28, 255), CBI), -0.40, 0.335, h_m=0.042)
    # top: small tyre-maker panels on the front wings, maker's name on the wing
    for sx in (-1, 1):
        T_.paste(im, sponsor('ORBEC', 70, W, (22, 22, 24, 255), XBI), sx * 0.72, 1.52, w_m=0.19, rot=90)
    Chart('WT').paste(im, mk, 0.0, -2.13, w_m=0.62)
    # front and rear
    F_.paste(im, arrow(80), 0.50, 0.355, h_m=0.05)
    B_.paste(im, wordmark(120, K), -0.42, 0.815, w_m=0.26)
    B_.paste(im, text_img('TROPH\u00c9E', 120, K, 'FiraSans-MediumItalic.ttf', track=14), 0.42, 0.815, w_m=0.22)
    B_.paste(im, arrow(80), -0.52, 0.405, h_m=0.05)
    # mud flap print (opaque panel, 6 px of bleed all round)
    u0, v0, u1, v1 = LY.FLAPS
    x0, y1 = px((u0, v0)); x1, y0 = px((u1, v1))
    fw, fh = int(round(x1 - x0)) + 12, int(round(y1 - y0)) + 12
    fp = Image.new('RGBA', (fw, fh), (20, 20, 22, 255))
    ImageDraw.Draw(fp).rectangle([5, 5, fw - 6, fh - 6], outline=(236, 222, 190, 255), width=2)
    tt = fit_w(wordmark(120, (236, 222, 190, 255)), int(fw * 0.80))
    fp.alpha_composite(tt, ((fw - tt.width) // 2, (fh - tt.height) // 2))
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
            for txt, fnt, hh in (('TARN', BK if os.path.exists(FD + BK) else XBI, 70), ('ALLSORTS', XBI, 52), ('275/45 R18  103Q', CB, 34), ('MADE IN THE GLENS', CB, 26)):
                t = letters(txt, hh, fnt)
                if txt == 'ALLSORTS':  # keep the size and the maker in their old places
                    mark = t.resize((264, 46)); t = Image.new('RGBA', (301, hh)); t.paste(mark, ((t.width - mark.width) // 2, 3))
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
        t = fit_h(text_img('AU79 FOC', 80, (12, 12, 12, 255), 'FiraSansCondensed-Bold.ttf', track=6), 74)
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
    """saddle leather, quilt, charcoal suede and walnut in strips, plain colours below: places in art/cockpit/kit.py"""
    cabin().interior(save_nrm, normal_from_height, OUT, leather=(86, 50, 29), suede=(33, 32, 34), tan=(46, 39, 36), quilt=(72, 45, 30))


def metal():
    cabin().metal(save_nrm, normal_from_height, OUT)


def dash():
    """round instruments, the counter, lettering and plaques: places in art/cockpit/kit.py"""
    P = cabin(); s = 1024; col = Image.new('RGB', (s, s), (16, 16, 17)); C = P.CREAM; gold = (214, 172, 98)
    em = lambda k: roundel(k, ring=(*gold, 255), field=(24, 18, 12, 255))
    small = dict(small=1, numsize=.175, start=225.0)
    col.paste(P.face(384, 9, 1, 4, red=7, unit='RPM x1000', mark=(em(64), .335), zone=[(7, 9, (190, 34, 26))]), (0, 0))
    col.paste(P.face(384, 300, 50, 4, title='', unit='KM/H', mark=(em(64), .335), sub='AURELLE'), (384, 0))
    col.paste(P.face(256, 4, 1, 3, labels=['50', '70', '90', '110', '130'], unit='WATER', sub='C', red=4, numsize=.135), (768, 0))
    col.paste(P.face(256, 4, 1, 3, labels=['0', '2', '4', '6', '8'], unit='OIL', sub='BAR'), (768, 256))
    col.paste(P.face(256, 2, 1, 3, labels=['E', '1/2', 'F'], unit='FUEL', numsize=.16), (0, 384))
    # clock: twelve hours, hands are part of the model
    K = 256 * 3; im = Image.new('RGB', (K, K), (13, 13, 14)); d = ImageDraw.Draw(im); c = K / 2
    for k in range(60):
        a = math.radians(90 - 6 * k); r0 = .82 if k % 5 == 0 else .90; d.line([c + math.cos(a) * c * r0, c - math.sin(a) * c * r0, c + math.cos(a) * c * .95, c - math.sin(a) * c * .95], fill=C, width=9 if k % 5 == 0 else 4)
    for k, t in ((12, '12'), (3, '3'), (6, '6'), (9, '9')): a = math.radians(90 - 30 * k); d.text((c + math.cos(a) * c * .62, c - math.sin(a) * c * .62), t, fill=C, font=P.font(P.CS, K * .17), anchor='mm')
    col.paste(im.resize((256, 256), Image.LANCZOS), (256, 384))
    # trip meter: two rows of drums behind glass
    k = 3; im = Image.new('RGB', (512 * k, 256 * k), (22, 22, 24)); d = ImageDraw.Draw(im); d.rounded_rectangle([5 * k, 5 * k, 507 * k, 251 * k], radius=14 * k, outline=(120, 100, 66), width=2 * k)
    for y, t, dg in ((26, 'TOTAL', '01248'), (142, 'STAGE', '00372')):
        d.text((24 * k, (y + 42) * k), t, fill=C, font=P.font(P.CS, 34 * k), anchor='lm'); d.rounded_rectangle([142 * k, (y - 6) * k, 440 * k, (y + 92) * k], radius=8 * k, fill=(5, 5, 6)); P.drums(d, 149 * k, y * k, 284 * k, 86 * k, dg); d.text((474 * k, (y + 42) * k), 'KM', fill=C, font=P.font(P.CS, 30 * k), anchor='mm')
    d.text((256 * k, 125 * k), 'M A I S O N   V E R R E Y', fill=(170, 142, 92), font=P.font(P.CM, 15 * k), anchor='mm'); col.paste(im.resize((512, 256), Image.LANCZOS), (512, 512))
    # the figures of its drums once more, white on black, in a corner nothing on the car uses: the game lets the drums roll (src/gfx/trip.ts knows these places)
    im = Image.new('RGB', (250 * k, 124 * k)); d = ImageDraw.Draw(im)
    for i in range(10): d.text(((25 + 50 * (i % 5)) * k - .5, (31 + 62 * (i // 5)) * k), str(i), fill=(255, 255, 255), font=P.font('DejaVuSans-Bold', 86 * k * .66), anchor='mm')
    col.paste(im.resize((250, 124), Image.LANCZOS), (515, 386))
    names = ('IGN', 'FUEL', 'FAN', 'LAMPS', 'WIPER', 'HORN'); col.paste(P.engraved((512, 64), [(t, (i + .5) / 6, .53, .43, P.CS) for i, t in enumerate(names)], border=False), (0, 640))
    im = P.engraved((384, 128), [('No 07  -  GRAVEL', .5, .77, .17, P.CM)], ground=(40, 28, 16), ink=gold); w = fit_w(wordmark(60, (*gold, 255)), 300); im.paste(w, ((384 - w.width) // 2, 34), w); col.paste(im, (0, 704))
    col.paste(P.engraved((384, 128), [('SPARE FUSES', .5, .28, .20, P.CS), ('5A   10A   20A', .5, .66, .24, P.CM)]), (0, 832))
    col.paste(P.engraved((384, 128), [('RALLY OF THE GLENS', .5, .30, .22, P.CS), ('SCRUTINEERED', .5, .66, .19, P.CM)], ground=(214, 206, 184), ink=(120, 24, 22)), (384, 768))
    im = Image.new('RGB', (256, 256), (20, 15, 12)); d = ImageDraw.Draw(im); d.ellipse([5, 5, 250, 250], outline=gold, width=5); d.ellipse([22, 22, 233, 233], outline=gold, width=2)
    r = em(176); im.paste(r, (40, 40), r); w = fit_w(wordmark(40, (*gold, 255)), 124); im.paste(w, (66, 176), w); t = text_img('VERREY', 17, (*gold, 255), 'FiraSans-Medium.ttf', track=8); t = fit_w(t, 84); im.paste(t, (86, 62), t); col.paste(im, (768, 768))
    im = Image.new('RGB', (384, 384), (176, 22, 20)); d = ImageDraw.Draw(im); d.ellipse([20, 20, 364, 364], outline=(240, 226, 200), width=12); d.text((192, 196), 'START', fill=(246, 236, 214), font=P.font(P.CB, 108), anchor='mm'); col.paste(im.resize((128, 128), Image.LANCZOS), (512, 896))
    d = ImageDraw.Draw(col)
    for i, c in enumerate(((11, 11, 12), C, (206, 30, 22), (240, 104, 20), (236, 236, 230), (92, 92, 96), (28, 28, 30), (40, 150, 70))): d.rectangle([i * 64, 960, i * 64 + 63, 1023], fill=c)
    col.save(OUT + 'dash_col.webp', quality=93, method=6)
    Image.new('L', (256, 256), 150).save(OUT + 'dash_rgh.webp', quality=88)


def suit():
    s = 1024
    im = Image.new('RGB', (s, s), (92, 18, 28)); d = ImageDraw.Draw(im)
    d.rectangle([s // 2, s * 3 // 4, s, s], fill=(30, 30, 32))
    d.rectangle([s * 3 // 4, s * 3 // 4, s, s], fill=(186, 146, 96))      # tan gloves
    d.rectangle([s // 2, s // 2, s, s * 3 // 4], fill=(235, 235, 232))
    # chest zone top half
    d.rectangle([0, 0, s, s // 2], fill=(92, 18, 28))
    d.rectangle([0, 150, s, 190], fill=(236, 222, 190)); d.rectangle([0, 196, s, 206], fill=(170, 120, 50))
    t = fit_w(wordmark(70, (236, 222, 190, 255)), 300); im.paste(t, (s // 2 - 150, 80), t)
    hgt = Image.new('L', (s, s), 128); dh = ImageDraw.Draw(hgt)
    for k in range(0, s, 64):
        dh.line([0, k, s, k + 20], fill=100, width=3)
    nz = noise(s, s, 30, 13, 1.5)
    hgt = ImageChops.add(hgt, nz.point(lambda v: max(0, v - 128) // 2))
    im.save(OUT + 'suit_col.webp', quality=90)
    save_nrm(normal_from_height(hgt.filter(ImageFilter.GaussianBlur(1.0)), 1.5), 'suit_nrm.jpg')
    Image.new('L', (256, 256), 220).save(OUT + 'suit_rgh.webp', quality=80)


def paint_nrm():
    """Fine unmodelled panel detail: rivets round the arch flares, bonnet-pin plates, tape edges on the roof vent."""
    s = 2048; k = s / N
    hgt = Image.new('L', (s, s), 128); d = ImageDraw.Draw(hgt)
    for ch in (R_, L_):
        for yw in (1.275, -1.275):
            for a in range(8, 173, 11):
                r = 0.392 + 0.025
                y = yw + r * math.cos(math.radians(a)); z = 0.325 + r * math.sin(math.radians(a))
                x0, y0 = ch.pt(y, z)
                d.ellipse([x0 * k - 3.2, y0 * k - 3.2, x0 * k + 3.2, y0 * k + 3.2], fill=190)
        for y in [0.9 - i * 0.12 for i in range(16)]:
            x0, y0 = ch.pt(y, 0.335)
            d.ellipse([x0 * k - 2.6, y0 * k - 2.6, x0 * k + 2.6, y0 * k + 2.6], fill=185)
    for sx in (-1, 1):
        x0, y0 = T_.pt(sx * 0.47, 1.83)
        d.rounded_rectangle([x0 * k - 22, y0 * k - 22, x0 * k + 22, y0 * k + 22], radius=5, fill=150)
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
    for name, uv in (('door_right', LY.uv_right(0.13, 0.640)), ('door_left', LY.uv_left(0.13, 0.640))):
        places.append(dict(name=name, u=round(uv[0], 5), v=round(uv[1], 5), width=round(0.25 * S, 5), height=round(0.172 * S, 5),
                           angle=0.0, color=[0.012, 0.012, 0.014]))
    json.dump(places, open(OUT + 'number.json', 'w'), indent=1)


def materials_json():
    sys.path.insert(0, HERE)
    M = {
        'paint': dict(base=[1.0, 0.77, 0.34], roughness=0.22, metallic=1.0, clearcoat=1.0, textures=dict(mask='livery_mask.png', decals='livery_decals.webp'),
                      note='solid polished metal under lacquer: base = mask.r*leading + mask.g*second + mask.b*third metal (see metals; default order gold, silver, bronze), then decals over by alpha; decals are paint, so metallic 0 where their alpha is 1'),
        'trim': dict(base=[0.012, 0.012, 0.013], roughness=0.5, metallic=0.0, clearcoat=0.0),
        'metal_bright': dict(base=[0.80, 0.80, 0.82], roughness=0.25, metallic=1.0, clearcoat=0.0, textures=dict(color='metal_col.webp', normal='metal_nrm.jpg', roughness='metal_rgh.webp'),
                             note='engine turning, brushed metal and plain metals for the cabin; the four corners of the picture hold the old plain colour, all outside parts look there'),
        'metal_dark': dict(base=[0.09, 0.09, 0.10], roughness=0.45, metallic=1.0, clearcoat=0.0),
        'rim': dict(base=[0.62, 0.60, 0.56], roughness=0.30, metallic=1.0, clearcoat=0.0),
        'tyre': dict(base=[1, 1, 1], roughness=0.85, metallic=0.0, clearcoat=0.0, textures=dict(color='tyre_col.webp', normal='tyre_nrm.jpg', roughness='tyre_rgh.webp')),
        'disc': dict(base=[0.40, 0.38, 0.36], roughness=0.32, metallic=1.0, clearcoat=0.0),
        'caliper': dict(base=[0.55, 0.015, 0.015], roughness=0.35, metallic=0.0, clearcoat=0.5),
        'glass': dict(base=[0.70, 0.80, 0.76], roughness=0.0, metallic=0.0, clearcoat=0.0, opacity=0.25, note='thin tinted glass, double sided'),
        'lamp_glass': dict(base=[0.96, 0.96, 0.96], roughness=0.02, metallic=0.0, clearcoat=0.0, opacity=0.15, textures=dict(normal='lamp_flute_nrm.jpg'), note='uv = metres x 6 across the car; fine vertical prism ribs, about 5 mm pitch, keep the strength low (0.3)'),
        'mirror': dict(base=[0.9, 0.9, 0.9], roughness=0.02, metallic=1.0, clearcoat=0.0),
        'lamp_reflector': dict(base=[0.93, 0.93, 0.93], roughness=0.06, metallic=1.0, clearcoat=0.0),
        'lamp_head': dict(base=[1.0, 0.95, 0.85], roughness=0.2, metallic=0.0, clearcoat=0.0, emissive=[1.0, 0.93, 0.80]),
        'lamp_drive': dict(base=[1.0, 0.97, 0.90], roughness=0.2, metallic=0.0, clearcoat=0.0, emissive=[1.0, 0.96, 0.88]),
        'lamp_tail': dict(base=[0.30, 0.008, 0.008], roughness=0.25, metallic=0.0, clearcoat=0.6, emissive=[1.0, 0.03, 0.02]),
        'lamp_brake': dict(base=[0.36, 0.010, 0.008], roughness=0.25, metallic=0.0, clearcoat=0.6, emissive=[1.0, 0.04, 0.02]),
        'lamp_reverse': dict(base=[0.46, 0.46, 0.47], roughness=0.25, metallic=0.0, clearcoat=0.6, emissive=[1.0, 1.0, 0.95]),
        'lamp_indicator': dict(base=[0.72, 0.26, 0.01], roughness=0.25, metallic=0.0, clearcoat=0.6, emissive=[1.0, 0.45, 0.02]),
        'interior': dict(base=[1, 1, 1], roughness=0.5, metallic=0.0, clearcoat=0.0, textures=dict(color='interior_col.webp', normal='interior_nrm.jpg', roughness='interior_rgh.webp')),
        'dash': dict(base=[1, 1, 1], roughness=0.7, metallic=0.0, clearcoat=0.0, textures=dict(color='dash_col.webp', roughness='dash_rgh.webp')),
        'suede': dict(base=[0.021, 0.020, 0.022], roughness=0.95, metallic=0.0, clearcoat=0.0),
        'harness': dict(base=[0.78, 0.045, 0.035], roughness=0.8, metallic=0.0, clearcoat=0.0),
        'cage': dict(base=[0.175, 0.118, 0.072], roughness=0.35, metallic=0.0, clearcoat=0.3),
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
        'needle_speed': dict(zero_angle=0.0, full_angle=round(-1.5 * math.pi, 6), zero_value=0, full_value=300, unit='km/h', axis='local Z'),
    }
    M['metals'] = {'gold': [1.0, 0.77, 0.34], 'silver': [0.95, 0.95, 0.93], 'bronze': [0.78, 0.47, 0.25]}
    json.dump(M, open(OUT + 'materials.json', 'w'), indent=1)


if __name__ == '__main__':
    only = sys.argv[1:]
    jobs = dict(flute=flute, numbers=numbers, mask=livery_mask, decals=livery_decals, tyre=tyre, plate=plate, mesh=mesh, interior=interior, metal=metal,
                dash=dash, suit=suit, json=materials_json)
    for k, fn in jobs.items():
        if only and k not in only:
            continue
        fn(); print('ok', k)
