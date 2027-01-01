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
        if k == 'WT': return px((LY.WING_T[0] + (a + 0.8) * LY.S, LY.WING_T[1] + (b + 1.62) * LY.S))
        if k == 'WB': return px((LY.WING_B[0] + (a + 0.8) * LY.S, LY.WING_B[1] + (b + 1.62) * LY.S))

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
STUDS = fasteners.arches((1.24, .406), (-1.24, .406), .315, 7, 173, 10)
PINS = (.545, 1.765, .09, 78)  # x, y, plate width, angle in the bonnet chart


def sstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


W = (255, 255, 255, 255); K = (10, 10, 12, 255); BLUE = (28, 47, 102, 255); RED = (216, 53, 43, 255); YEL = (250, 205, 30, 255)


# ------------------------------------------------------------------ letters and badge of our own
def block(txt, h, fill=W, t=0.235, c=0.20, w=0.80, gap=0.13):
    """square letters with clipped corners, like the faces of a die: upright, heavy, readable from far away"""
    q = 4; H = h * q; T, C, Wd = t * H, c * H, w * H; P = []; x = 0.0
    for ch in txt:
        if ch == ' ': x += 0.45 * H; continue
        i = C * 0.30
        def o(*p): P.append(([(x + a, b) for a, b in p], 255))
        def n(*p): P.append(([(x + a, b) for a, b in p], 0))
        if ch == 'D':
            o((0, 0), (Wd - C, 0), (Wd, C), (Wd, H - C), (Wd - C, H), (0, H)); n((T, T), (Wd - T - i, T), (Wd - T, T + i), (Wd - T, H - T - i), (Wd - T - i, H - T), (T, H - T))
        elif ch == 'O':
            o((C, 0), (Wd - C, 0), (Wd, C), (Wd, H - C), (Wd - C, H), (C, H), (0, H - C), (0, C)); n((T + i, T), (Wd - T - i, T), (Wd - T, T + i), (Wd - T, H - T - i), (Wd - T - i, H - T), (T + i, H - T), (T, H - T - i), (T, T + i))
        elif ch == 'A':
            o((0, H), (0, C), (C, 0), (Wd - C, 0), (Wd, C), (Wd, H)); n((T + i, T), (Wd - T - i, T), (Wd - T, T + i), (Wd - T, H * 0.52), (T, H * 0.52), (T, T + i)); n((T, H * 0.73), (Wd - T, H * 0.73), (Wd - T, H), (T, H))
        elif ch == 'B':
            m = H * 0.5; o((0, 0), (Wd - C, 0), (Wd - C * 0.25, C * 0.75), (Wd - C * 0.25, m - C * 0.55), (Wd - C * 0.75, m), (Wd, m + C * 0.6), (Wd, H - C), (Wd - C, H), (0, H))
            n((T, T * 0.92), (Wd - T - C * 0.25, T * 0.92), (Wd - T - C * 0.25, m - T * 0.42), (T, m - T * 0.42)); n((T, m + T * 0.42), (Wd - T, m + T * 0.42), (Wd - T, H - T * 0.92), (T, H - T * 0.92))
        elif ch == 'R':
            m = H * 0.60; o((0, 0), (Wd - C, 0), (Wd, C), (Wd, m - C * 0.7), (Wd - C * 0.7, m), (Wd, H), (Wd - T * 1.12, H), (Wd - T * 1.12 - (H - m) * 0.55, m), (T, m), (T, H), (0, H)); n((T, T), (Wd - T - i, T), (Wd - T, T + i), (Wd - T, m - T * 0.95), (T, m - T * 0.95))
        elif ch == 'E':
            v = Wd * 0.90; o((0, 0), (v, 0), (v, T * 0.95), (T, T * 0.95), (T, H * 0.5 - T * 0.44), (v * 0.90, H * 0.5 - T * 0.44), (v * 0.90, H * 0.5 + T * 0.44), (T, H * 0.5 + T * 0.44), (T, H - T * 0.95), (v, H - T * 0.95), (v, H), (0, H)); x += v + gap * H; continue
        elif ch == 'N':
            o((0, 0), (T * 1.05, 0), (Wd - T, H * 0.62), (Wd - T, 0), (Wd, 0), (Wd, H), (Wd - T * 1.05, H), (T, H * 0.38), (T, H), (0, H))
        elif ch == 'T':
            o((0, 0), (Wd, 0), (Wd, T), (Wd / 2 + T / 2, T), (Wd / 2 + T / 2, H), (Wd / 2 - T / 2, H), (Wd / 2 - T / 2, T), (0, T))
        else: raise ValueError(ch)
        x += Wd + gap * H
    m = Image.new('L', (int(x - gap * H) + 2, int(H) + 1), 0); d = ImageDraw.Draw(m)
    for p, v in P: d.polygon(p, fill=v)
    m = m.resize((max(1, m.width // q), max(1, m.height // q)), Image.LANCZOS)
    m = m.point(lambda v: v * 240 // 255)                                      # a little see-through: the game takes wide solid areas for stickers and would not turn the letters light on dark paint
    im = Image.new('RGBA', m.size, tuple(fill[:3]) + (0,)); im.putalpha(m); return im


def wordmark(h, fill=W, stroke=0, sf=K, txt='BRENTA'):
    t = block(txt, h, fill)
    if not stroke: return t
    s = int(stroke); im = Image.new('RGBA', (t.width + 4 * s, t.height + 4 * s), tuple(sf[:3]) + (0,)); m = Image.new('L', im.size, 0); m.paste(t.getchannel('A'), (2 * s, 2 * s))
    e = m.filter(ImageFilter.MaxFilter(2 * s + 1)).filter(ImageFilter.GaussianBlur(0.8)); im.putalpha(e); im.alpha_composite(t, (2 * s, 2 * s)); return im


def die(size, line=W, field=BLUE, rim=None):
    """badge of Brenta: a die seen on its corner, one, two and three pips"""
    q = 4; s = size * q; im = Image.new('RGBA', (s, s), (field[0], field[1], field[2], 0)); d = ImageDraw.Draw(im); c = s / 2
    hx = lambda r: [(c + r * math.cos(math.radians(-90 + 60 * k)), c + r * math.sin(math.radians(-90 + 60 * k))) for k in range(6)]
    d.polygon(hx(s * 0.495), fill=rim or line); d.polygon(hx(s * 0.455), fill=field); v = hx(s * 0.40)
    lw = max(2, int(s * 0.034))
    for k in range(6): d.line([v[k], v[(k + 1) % 6]], fill=line, width=lw)
    for k in (1, 3, 5): d.line([(c, c), v[k]], fill=line, width=lw)
    ax = {k: (v[k][0] - c, v[k][1] - c) for k in (1, 3, 5)}; r = s * 0.040
    def pip(a, b, m, n): x = c + ax[a][0] * m + ax[b][0] * n; y = c + ax[a][1] * m + ax[b][1] * n; d.ellipse([x - r, y - r, x + r, y + r], fill=line)
    pip(1, 5, .5, .5)
    for m in (.28, .72): pip(1, 3, m, 1 - m)
    for m in (.22, .5, .78): pip(3, 5, m, m)
    return im.resize((size, size), Image.LANCZOS)


# ------------------------------------------------------------------ livery mask
G_, B__, R__ = (0, 255, 0), (0, 0, 255), (255, 0, 0)                       # second colour, accent, first colour
SETS = ((0.0, 0.088, G_), (0.104, 0.148, B__), (0.164, 0.183, G_))         # the three widths: from, to, colour; 183 mm in all


def ribbon(ch, d, path, sets=SETS, side=1):
    """the three stripes beside a line with mitred corners; `side` says to which hand they lie"""
    n = len(path); dirs = []
    for (a, b), (c, e) in zip(path, path[1:]): L = math.hypot(c - a, e - b); dirs.append(((c - a) / L, (e - b) / L))
    nor = [(-dy * side, dx * side) for dx, dy in dirs]
    def off(i, t):
        p = path[i]
        if i == 0: m = nor[0]
        elif i == n - 1: m = nor[-1]
        else:
            a, b = nor[i - 1], nor[i]; k = 1 + a[0] * b[0] + a[1] * b[1]; m = ((a[0] + b[0]) / k, (a[1] + b[1]) / k)
        return (p[0] + m[0] * t, p[1] + m[1] * t)
    for t0, t1, c in sets: ch.poly(d, [off(i, t0) for i in range(n)] + [off(i, t1) for i in reversed(range(n))], c)


ZL0, ZH0 = 0.232, 0.700                                                    # lower edge of the ribbon along the sill and over the rear wheel


def livery_mask():
    global SSAA
    SSAA = 2; NN = N * SSAA
    im = Image.new('RGB', (NN, NN), R__); d = ImageDraw.Draw(im)
    dy = (ZH0 - ZL0) / math.tan(math.radians(52))
    for ch in (R_, L_): ribbon(ch, d, [(2.17, ZL0), (-0.700, ZL0), (-0.700 - dy, ZH0), (-2.25, ZH0)], side=-1)
    for sx in (-1, 1):
        ribbon(B_, d, [(sx * 0.95, ZH0), (sx * 0.558, ZH0), (sx * 0.558, 0.10)], side=-sx)       # round the corner above the lamps and down the tailgate
        for t0, t1, c in SETS: F_.poly(d, [(sx * 0.95, ZL0 + t0), (sx * (0.735 - t0 * 0.35), ZL0 + t0), (sx * (0.735 - t1 * 0.35), ZL0 + t1), (sx * 0.95, ZL0 + t1)], c)
    # Carry the bottom stripe below the cooling slots. Leave the space behind the plate white.
    B_.poly(d, [(-.95, .05), (.95, .05), (.95, .562), (-.95, .562)], R__)
    for sx in (-1, 1):
        for ch, z in ((F_, .208), (B_, .225)):
            ch.poly(d, [(sx * x, y) for x, y in ((.75, .319), (.68, .319), (.610, z + .053),
                     (.244, z + .053), (.186, z), (.842, z), (.842, .319))], G_)
            ch.poly(d, [(sx * x, y) for x, y in ((.245, z + .068), (.515, z + .068),
                     (.490, z + .086), (.263, z + .086))], B__)
    ribbon(T_, d, [(0.468, 1.900), (0.468, 0.60)], side=1); ribbon(T_, d, [(0.325, 0.40), (0.325, -1.70)], side=1)     # one set over bonnet and roof, off the middle
    for ch in (Chart('WT'), Chart('WB')): ch.poly(d, [(-0.8, -1.82), (0.8, -1.82), (0.8, -1.40), (-0.8, -1.40)], G_)
    u0, v0 = LY.MISC; d.rectangle([u0 * NN, (1 - (v0 + 0.12)) * NN, (u0 + 0.20) * NN, (1 - v0) * NN + 40], fill=B__)
    u0, v0 = LY.MIRR; d.rectangle([u0 * NN - 8, (1 - (v0 + 0.12)) * NN, NN, NN], fill=B__)
    SSAA = 1; im = im.resize((N, N), Image.LANCZOS)
    im.quantize(256, method=Image.MEDIANCUT, dither=0).save(OUT + 'livery_mask.png', optimize=True)
    return im


# ------------------------------------------------------------------ decals
def sponsor(name, h, fg, bg=None, fnt=CBI, pad=0.35, border=None):
    t = text_img(name, h, fg, fnt)
    if bg is None: return t
    p = int(h * pad); im = Image.new('RGBA', (t.width + 2 * p, t.height + 2 * p), bg)
    if border: ImageDraw.Draw(im).rectangle([0, 0, im.width - 1, im.height - 1], outline=border, width=max(2, int(h * 0.08)))
    im.alpha_composite(t, (p, p)); return im


def fernwick(h): return sponsor('FERNWICK', h, (255, 205, 40, 255), (16, 42, 84, 255), XBI)
def tarn(h): return sponsor('TARN', h, W, (200, 30, 36, 255), XBI)
def kestrel(h): return sponsor('KESTREL LAMPS', h, K, YEL, CBI)
def braehead(h): return sponsor('BRAEHEAD FUELS', h, W, (20, 110, 60, 255), CBI)
def veltrex(h): return sponsor('VELTREX', h, W, (24, 24, 27, 255), XBI)
def torvane(h): return sponsor('Torvane', h, (212, 70, 20, 255), (246, 246, 242, 255), XB)
def arcvale(h): return sponsor('ARCVALE', h, W, (90, 34, 110, 255), CB)
def alder(h): return sponsor('ALDER & PIKE', h, K, (245, 245, 240, 255), CBI)


def flag(w, h):
    """Invented crew flag: white field, blue upright, red disc."""
    im = Image.new('RGBA', (w, h), (244, 244, 242, 255)); d = ImageDraw.Draw(im); d.rectangle([0, 0, w * 0.34, h], fill=(22, 60, 150, 255)); d.ellipse([w * 0.52, h * 0.22, w * 0.52 + h * 0.56, h * 0.78], fill=(210, 30, 34, 255)); d.rectangle([0, 0, w - 1, h - 1], outline=(20, 20, 20, 255), width=2); return im


def door_plate():
    """blank in the middle: the game prints the number"""
    PW, PH = 720, 590; im = Image.new('RGBA', (PW, PH), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, PW - 1, PH - 1], radius=18, fill=(246, 246, 242, 255), outline=(15, 15, 15, 255), width=7)
    d.rectangle([14, 14, PW - 15, 112], fill=(16, 92, 88, 255)); t = fit_w(text_img('CONTINENTAL RALLY CUP', 44, W, CB), 610); im.alpha_composite(t, ((PW - t.width) // 2, 38))
    d.rectangle([14, PH - 112, PW - 15, PH - 16], fill=(24, 24, 27, 255)); t = fit_h(text_img('VELTREX', 60, W, XBI), 56); im.alpha_composite(t, ((PW - t.width) // 2, PH - 92)); return im


def sticker_e(s):
    im = Image.new('RGBA', (s, s), (0, 0, 0, 0)); d = ImageDraw.Draw(im); d.ellipse([0, 0, s - 1, s - 1], fill=(205, 25, 30, 255), outline=W, width=max(2, s // 12)); t = fit_h(text_img('E', s, W, XB), int(s * 0.5)); im.alpha_composite(t, ((s - t.width) // 2, (s - t.height) // 2)); return im


def sticker_cut(s):
    im = Image.new('RGBA', (s, s), (0, 0, 0, 0)); d = ImageDraw.Draw(im); d.polygon([(s / 2, 2), (s - 2, s - 2), (2, s - 2)], fill=(30, 80, 190, 255), outline=W); d.polygon([(s * 0.52, s * 0.36), (s * 0.40, s * 0.66), (s * 0.50, s * 0.64), (s * 0.44, s * 0.90), (s * 0.62, s * 0.56), (s * 0.52, s * 0.58), (s * 0.60, s * 0.36)], fill=(230, 40, 30, 255)); return im


def arrow(s, col=(215, 30, 30, 255)):
    im = Image.new('RGBA', (s, s), (0, 0, 0, 0)); ImageDraw.Draw(im).polygon([(s * 0.35, 0), (s * 0.65, 0), (s * 0.65, s * 0.5), (s * 0.9, s * 0.5), (s * 0.5, s), (s * 0.1, s * 0.5), (s * 0.35, s * 0.5)], fill=col, outline=W); return im


def jack(s):
    im = Image.new('RGBA', (s, s), (0, 0, 0, 0)); ImageDraw.Draw(im).polygon([(s / 2, s - 2), (s - 2, 2), (2, 2)], fill=(245, 200, 20, 255), outline=K); return im


PLATE_AT = (0.145, 0.635)                                                  # middle of the number plate on the front door
ROOF_AT = (-0.10, -0.62)


def livery_decals():
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0)); d = ImageDraw.Draw(im); plate = door_plate()
    names = Image.new('RGBA', (1500, 70), (0, 0, 0, 0)); x = 0
    for nm in ('L. HARROW', 'M. FINCH'): names.alpha_composite(flag(88, 56), (x, 4)); t = fit_h(text_img(nm, 50, BLUE, CB), 50); names.alpha_composite(t, (x + 104, 7)); x += 104 + t.width + 70
    names = names.crop(names.getbbox())
    for ch in (R_, L_):
        ch.paste(im, plate, *PLATE_AT, w_m=0.47)
        # The die from the grille on the front blister, then a short works stripe above the rear door name.
        ch.paste(im, die(240, W, BLUE), 1.227, .801, h_m=.142)
        ch.paste(im, wordmark(200, BLUE, txt='DADO'), -.485, .653, w_m=.394)
        ch.paste(im, sponsor('4WD', 100, W, BLUE, XB), -.386, .757, h_m=.062)
        for j, col in enumerate((RED, BLUE, BLUE)):
            y = -.525 - .055 * j
            ch.poly(d, [(y, .787), (y - .042, .787), (y, .727), (y + .042, .727)], col)
        fasteners.studs(im, ch, STUDS)
        ch.paste(im, names, 0.165, 0.853, w_m=0.415)
        ch.paste(im, kestrel(60), 1.607, .652, w_m=.237)
        ch.paste(im, braehead(50), -.485, .528, w_m=.326)
        ch.paste(im, torvane(70), 0.680, 0.775, w_m=0.150); ch.paste(im, alder(50), 0.664, 0.640, w_m=0.130)
        ch.paste(im, sticker_e(90), 0.635, 0.835, h_m=0.050); ch.paste(im, sticker_cut(90), 0.720, 0.835, h_m=0.050)
        for yy in (0.62, -0.62): ch.paste(im, jack(60), yy, 0.262, h_m=0.034)
        ch.paste(im, die(260, W, BLUE), -1.560, 0.985, h_m=0.115)
        ch.paste(im, arcvale(60), -1.568, 0.628, w_m=0.135)
    # from above
    rp = Image.new('RGBA', (760, 620), (0, 0, 0, 0)); ImageDraw.Draw(rp).rounded_rectangle([0, 0, 759, 619], radius=22, fill=(246, 246, 242, 255), outline=(15, 15, 15, 255), width=8)
    T_.paste(im, rp, *ROOF_AT, w_m=0.70, rot=-90)
    T_.paste(im, wordmark(240, BLUE, txt='DADO'), 0, 1.295, w_m=.56, rot=90)
    T_.paste(im, wordmark(120, RED), 0, 1.755, w_m=.410, rot=90)
    fasteners.keepers(im, T_, *PINS, W)
    T_.paste(im, fernwick(70), -0.545, 1.560, w_m=0.17, rot=90)
    # front and rear
    F_.paste(im, arrow(80), -0.10, 0.262, h_m=0.045)
    B_.paste(im, wordmark(300, BLUE, txt='DADO'), 0.0, 0.715, w_m=0.62)
    B_.paste(im, wordmark(150, RED), -0.215, 0.845, w_m=0.24); B_.paste(im, sponsor('4WD', 100, W, BLUE, XB), .247, .845, h_m=.054)
    B_.paste(im, fernwick(70), 0.0, 0.340, w_m=0.26); B_.paste(im, tarn(80), -0.49, 0.525, w_m=0.13); B_.paste(im, braehead(50), 0.49, 0.525, w_m=0.21); B_.paste(im, arrow(80), 0.300, 0.300, h_m=0.050)
    Chart('WT').paste(im, wordmark(200, W), 0.0, -1.605, w_m=0.72)
    Chart('WB').paste(im, wordmark(200, W).transpose(Image.FLIP_TOP_BOTTOM), 0.0, -1.605, w_m=0.72)        # turned over: from behind and below it reads the right way
    u0, v0, u1, v1 = LY.FLAPS; x0, y1 = px((u0, v0)); x1, y0 = px((u1, v1)); fw, fh = int(round(x1 - x0)) + 12, int(round(y1 - y0)) + 12
    fp = Image.new('RGBA', (fw, fh), BLUE); ImageDraw.Draw(fp).rectangle([5, 5, fw - 6, fh - 6], outline=(245, 245, 245, 255), width=2); tt = fit_w(wordmark(120, W), int(fw * 0.80)); fp.alpha_composite(tt, ((fw - tt.width) // 2, (fh - tt.height) // 2)); im.alpha_composite(fp, (int(round(x0)) - 6, int(round(y0)) - 6))
    im.save(OUT + 'livery_decals.webp', quality=90, method=6); return im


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
        t = fit_h(text_img('BD90 FOC', 80, (12, 12, 12, 255), 'FiraSansCondensed-Bold.ttf', track=6), 74)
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
    im = Image.new('RGB', (s, s), (18, 34, 92)); d = ImageDraw.Draw(im)
    t = fit_w(wordmark(60, (245, 245, 245, 255)), 200)
    im.paste(t, ((s - t.width) // 2, 70), t)
    r = die(64); im.paste(r, ((s - 64) // 2, 130), r)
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
    cabin().works(save_nrm, normal_from_height, OUT, vinyl=(35, 33, 33), flock=(34, 38, 52), glove=(44, 38, 34), red=(24, 48, 118), board=(108, 98, 84), paint=(34, 54, 112))


def metal():
    cabin().metal(save_nrm, normal_from_height, OUT, turned=False)


def dash():
    """round instruments, the rally computer, tape labels, plates: places in art/cockpit/kit.py"""
    P = cabin(); s = 1024; col = Image.new('RGB', (s, s), (16, 16, 17)); W = (234, 234, 226); A_ = (250, 186, 74)
    em = lambda k: die(k, (250, 186, 74, 255), (10, 10, 11, 255)); F = dict(ink=A_, ground=(10, 10, 11), fnt=P.CB, ring=False)
    col.paste(P.face(384, 9, 1, 4, red=7.4, unit='RPM x1000', mark=(em(58), .335), zone=[(7.4, 9, (206, 40, 26))], numsize=.165, **F), (0, 0))
    col.paste(P.face(384, 240, 40, 3, unit='KM/H', mark=(em(58), .335), numsize=.140, **F), (384, 0))
    G = (46, 140, 70)
    col.paste(P.face(256, 4, 1, 1, labels=['50', '70', '90', '110', '130'], unit='WATER', sub='C', zone=[(1, 2.4, G), (3, 4, (206, 40, 26))], numsize=.150, **F), (768, 0))
    col.paste(P.face(256, 4, 1, 1, labels=['0', '2', '4', '6', '8'], unit='OIL', sub='BAR', zone=[(0, .75, (206, 40, 26)), (1.5, 3, G)], numsize=.165, **F), (768, 256))
    col.paste(P.face(256, 4, 1, 1, labels=['0', '.5', '1', '1.5', '2'], unit='BOOST', sub='BAR', zone=[(3.4, 4, (206, 40, 26))], numsize=.160, **F), (0, 384))
    col.paste(P.face(256, 2, 1, 1, labels=['E', '1/2', 'F'], unit='FUEL', zone=[(0, .3, (206, 40, 26))], numsize=.165, **F), (256, 384))
    # the co-driver's computer: two rows of red segment figures
    k = 3; im = Image.new('RGB', (512 * k, 256 * k), (34, 34, 37)); d = ImageDraw.Draw(im); on, off = (255, 66, 34), (44, 13, 11)
    for y, t, v in ((22, 'STAGE', '006.31'), (130, 'NEXT', '001.24')):
        d.rounded_rectangle([18 * k, y * k, 372 * k, (y + 94) * k], radius=6 * k, fill=(15, 6, 7), outline=(8, 8, 9), width=3 * k); P.segments(d, 26 * k, (y + 14) * k, 330 * k, 66 * k, v, on, off)
        d.text((444 * k, (y + 26) * k), t, fill=W, font=P.font(P.CB, 32 * k), anchor='mm'); d.text((444 * k, (y + 66) * k), 'KM', fill=(150, 150, 150), font=P.font(P.CS, 26 * k), anchor='mm')
    d.text((195 * k, 240 * k), 'BRENTA  RALLY  COMPUTER', fill=(168, 168, 166), font=P.font(P.CM, 17 * k), anchor='mm'); col.paste(im.resize((512, 256), Image.LANCZOS), (512, 512))
    blue, red, black = (24, 62, 142), (158, 24, 24), (14, 14, 15)
    col.paste(P.tape_label((512, 64), ['IGN', 'FUEL', 'FAN', 'LAMPS', 'WIPE', 'HORN'], [red, blue, blue, black, blue, red]), (0, 640))
    col.paste(P.tape_label((384, 64), ['NO DICE, ONLY NOTES'], [red], k=.62), (0, 704)); col.paste(P.tape_label((384, 64), ['MAP LIGHT', 'FUSES'], [black, blue], k=.58), (0, 768))
    col.paste(P.engraved((384, 128), [('BRENTA WORKS TEAM', .5, .27, .20, P.CB), ('DADO  -  CAR No 6', .5, .52, .17, P.CS), ('THE DIE IS CAST', .5, .77, .115, P.CM)], ground=(168, 168, 166), ink=(20, 20, 22)), (384, 768))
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
    im = Image.new('RGB', (s, s), (168, 30, 30)); d = ImageDraw.Draw(im)
    d.rectangle([s // 2, s * 3 // 4, s, s], fill=(30, 30, 32))
    d.rectangle([s * 3 // 4, s * 3 // 4, s, s], fill=(24, 44, 104))      # blue of the gloves
    d.rectangle([s // 2, s // 2, s, s * 3 // 4], fill=(235, 235, 232))
    # chest zone top half
    d.rectangle([0, 0, s, s // 2], fill=(168, 30, 30))
    d.rectangle([0, 150, s, 190], fill=(235, 235, 232)); d.rectangle([0, 196, s, 206], fill=(24, 44, 104))
    t = fit_w(wordmark(70, (255, 255, 255, 255)), 260); im.paste(t, (s // 2 - 130, 60), t)
    hgt = Image.new('L', (s, s), 128); dh = ImageDraw.Draw(hgt)
    for k in range(0, s, 64):
        dh.line([0, k, s, k + 20], fill=100, width=3)
    nz = noise(s, s, 30, 13, 1.5)
    hgt = ImageChops.add(hgt, nz.point(lambda v: max(0, v - 128) // 2))
    im.save(OUT + 'suit_col.webp', quality=90)
    save_nrm(normal_from_height(hgt.filter(ImageFilter.GaussianBlur(1.0)), 1.5), 'suit_nrm.jpg')
    Image.new('L', (256, 256), 220).save(OUT + 'suit_rgh.webp', quality=80)


def paint_nrm():
    """Bolts around the arch flares, pressed bonnet pin plates and the folded edge of the sill."""
    s = 2048; k = s / N
    hgt = Image.new('L', (s, s), 128); d = ImageDraw.Draw(hgt)
    for ch in (R_, L_):
        fasteners.press_studs(d, ch, k, STUDS)
        x0, y0 = ch.pt(0.80, 0.222); x1, y1 = ch.pt(-0.78, 0.222); d.line([x0 * k, y0 * k, x1 * k, y1 * k], fill=96, width=2)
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
    for name, uv in (('door_right', LY.uv_right(*PLATE_AT)), ('door_left', LY.uv_left(*PLATE_AT))):
        places.append(dict(name=name, u=round(uv[0], 5), v=round(uv[1], 5), width=round(0.29 * S, 5), height=round(0.205 * S, 5),
                           angle=0.0, color=[0.012, 0.012, 0.014]))
    uv = LY.uv_top(*ROOF_AT)
    places.append(dict(name='roof', u=round(uv[0], 5), v=round(uv[1], 5), width=round(0.58 * S, 5), height=round(0.45 * S, 5),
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
        'metal_dark': dict(base=[0.128, 0.124, 0.118], roughness=0.36, metallic=1.0, clearcoat=0.0),
        'rim': dict(base=[0.779, 0.769, 0.717], roughness=0.26, metallic=0.0, clearcoat=0.5, road=[.358, .361, .347, .357, .44]),
        'tyre': dict(base=[1, 1, 1], roughness=0.85, metallic=0.0, clearcoat=0.0, textures=dict(color='tyre_col.webp', normal='tyre_nrm.jpg', roughness='tyre_rgh.webp')),
        'disc': dict(base=[0.40, 0.38, 0.36], roughness=0.32, metallic=1.0, clearcoat=0.0),
        'caliper': dict(base=[0.60, 0.030, 0.015], roughness=0.35, metallic=0.0, clearcoat=0.5),
        'glass': dict(base=[0.70, 0.80, 0.76], roughness=0.0, metallic=0.0, clearcoat=0.0, opacity=0.25, note='thin tinted glass, double sided'),
        'lamp_glass': dict(base=[0.96, 0.96, 0.96], roughness=0.02, metallic=0.0, clearcoat=0.0, opacity=0.15, textures=dict(normal='lamp_flute_nrm.jpg'), note='uv = metres x 6 across the car; fine vertical prism ribs, about 5 mm pitch, keep the strength low (0.3)'),
        'mirror': dict(base=[0.9, 0.9, 0.9], roughness=0.02, metallic=1.0, clearcoat=0.0),
        'lamp_reflector': dict(base=[0.93, 0.93, 0.93], roughness=0.06, metallic=1.0, clearcoat=0.0),
        'lamp_head': dict(base=[1.0, 0.913, 0.719], roughness=0.175, metallic=0.0, clearcoat=0.0, emissive=[1.0, 0.93, 0.80]),
        'lamp_drive': dict(base=[1.0, 0.97, 0.90], roughness=0.2, metallic=0.0, clearcoat=0.0, emissive=[1.0, 0.96, 0.88]),
        'lamp_tail': dict(base=[0.277, 0.006, 0.012], roughness=0.20, metallic=0.0, clearcoat=0.6, emissive=[1.0, 0.03, 0.02]),
        'lamp_brake': dict(base=[0.591, 0.013, 0.006], roughness=0.18, metallic=0.0, clearcoat=0.6, emissive=[1.0, 0.04, 0.02]),
        'lamp_reverse': dict(base=[0.46, 0.46, 0.47], roughness=0.25, metallic=0.0, clearcoat=0.6, emissive=[1.0, 1.0, 0.95]),
        'lamp_indicator': dict(base=[0.868, 0.239, 0.017], roughness=0.19, metallic=0.0, clearcoat=0.6, emissive=[1.0, 0.45, 0.02]),
        'interior': dict(base=[1, 1, 1], roughness=0.55, metallic=0.0, clearcoat=0.0, textures=dict(color='interior_col.webp', normal='interior_nrm.jpg', roughness='interior_rgh.webp')),
        'dash': dict(base=[1, 1, 1], roughness=0.7, metallic=0.0, clearcoat=0.0, textures=dict(color='dash_col.webp', roughness='dash_rgh.webp')),
        'suede': dict(base=[0.020, 0.020, 0.022], roughness=0.97, metallic=0.0, clearcoat=0.0),
        'harness': dict(base=[0.78, 0.045, 0.035], roughness=0.8, metallic=0.0, clearcoat=0.0),
        'cage': dict(base=[0.035, 0.068, 0.249], roughness=0.31, metallic=0.0, clearcoat=0.3),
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
