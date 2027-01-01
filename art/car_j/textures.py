"""Paint every picture of the Baram with PIL (plain python3). Usage: python3 textures.py [name ...]"""
import os, sys, math, json, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.insert(1, os.path.join(HERE, '..', 'cockpit'))
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops, ImageMath, ImageOps
import layout as LY
import paint as CP
sys.path.insert(1, os.path.dirname(HERE))
import rally_fasteners as fasteners

OUT = HERE + '/out/tex/'; os.makedirs(OUT, exist_ok=True)
FD = '/usr/share/fonts/TTF/'
XBI, XB, CB, CBI, MED = 'FiraSans-ExtraBoldItalic.ttf', 'FiraSans-ExtraBold.ttf', 'FiraSansCondensed-Bold.ttf', 'FiraSansCondensed-ExtraBoldItalic.ttf', 'FiraSans-Medium.ttf'
N = 4096
PPM = N * LY.S                                                             # pixels to the metre
W, K, SKY, NAVY, ORANGE = (250, 250, 248, 255), (18, 20, 28, 255), (156, 203, 230, 255), (23, 32, 58, 255), (240, 78, 35, 255)


def font(name, size): return ImageFont.truetype(FD + name, max(4, int(size)))
def clamp(v): return max(0, min(255, int(round(v))))
def ss(a, b, x): t = max(0.0, min(1.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def lev(im, lo, hi): return im.point([clamp(255 * (v - lo) / max(1e-6, hi - lo)) for v in range(256)])
def gray(im): return Image.merge('RGB', (im, im, im))


def curve(tab, x):
    """smooth curve through points (Catmull with the points' own spacing), straight on at both ends"""
    n = len(tab); m = [(tab[min(i + 1, n - 1)][1] - tab[max(i - 1, 0)][1]) / (tab[min(i + 1, n - 1)][0] - tab[max(i - 1, 0)][0]) for i in range(n)]
    if x <= tab[0][0]: return tab[0][1] + m[0] * (x - tab[0][0])
    for i in range(n - 1):
        (a, p), (b, q) = tab[i], tab[i + 1]
        if x <= b: h = b - a; t = (x - a) / h; return p * (1 + 2 * t) * (1 - t) ** 2 + h * m[i] * t * (1 - t) ** 2 + q * t * t * (3 - 2 * t) + h * m[i + 1] * t * t * (t - 1)
    return tab[-1][1] + m[-1] * (x - tab[-1][0])


def text_img(txt, h_px, fill, fnt=XBI, stroke=0, stroke_fill=W, track=0):
    f = font(fnt, h_px * 1.35); d0 = ImageDraw.Draw(Image.new('RGBA', (8, 8))); bb = d0.textbbox((0, 0), txt, font=f, stroke_width=stroke); w = bb[2] - bb[0] + track * len(txt)
    im = Image.new('RGBA', (int(w) + 12, bb[3] - bb[1] + 12), tuple(fill[:3]) + (0,)); d = ImageDraw.Draw(im); x = 6 - bb[0]
    if not track: d.text((x, 6 - bb[1]), txt, font=f, fill=fill, stroke_width=stroke, stroke_fill=stroke_fill)
    else:
        for c in txt: d.text((x, 6 - bb[1]), c, font=f, fill=fill, stroke_width=stroke, stroke_fill=stroke_fill); x += d0.textlength(c, font=f) + track
    return im.crop(im.getbbox())


def fit(im, w=None, h=None): s = w / im.width if w else h / im.height; return im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
def mid(im, art, x, y): im.alpha_composite(art, (int(x - art.width / 2), int(y - art.height / 2)))


# ------------------------------------------------------------------ noise that is the same on every machine
def rnd_field(w, h, cell, seed):
    a, b = max(2, math.ceil(w / cell) + 3), max(2, math.ceil(h / cell) + 3); im = Image.frombytes('L', (a, b), random.Random(seed).randbytes(a * b)); im = im.resize((int(a * cell), int(b * cell)), Image.BICUBIC); return im.crop((int(cell), int(cell), int(cell) + w, int(cell) + h))


def cloud(w, h, cells, seed):
    """several sizes of noise laid over one another, stretched to the full range"""
    out = None
    for k, c in enumerate(cells): f = rnd_field(w, h, c, seed * 31 + k); out = f if out is None else Image.blend(out, f, 1.0 / (1.6 ** k + 1.0))
    return ImageOps.autocontrast(out, cutoff=0.5)


# ------------------------------------------------------------------ the charts of the body
class Chart:
    """car metres to atlas pixels for one view; paste() keeps the art upright in that view"""
    F = dict(R=LY.uv_right, L=LY.uv_left, T=LY.uv_top, F=LY.uv_front, B=LY.uv_rear, U=lambda x, s: LY.uv_deck(1, x, s), P=LY.uv_plate_r, Q=LY.uv_plate_l); TURN = dict(R=0, L=0, F=-90, B=-90, T=-90, U=0, P=0, Q=0)      # on the roof: to be read from behind
    def __init__(s, k): s.k = k
    def pt(s, a, b): u, v = s.F[s.k](a, b); return u * N, (1 - v) * N
    def paste(s, canvas, art, a, b, w=None, h=None, rot=0):
        if w or h: art = fit(art, w and w * PPM, h and h * PPM)
        ang = s.TURN[s.k] + rot; art = art.rotate(ang, expand=True, resample=Image.BICUBIC) if ang else art; cx, cy = s.pt(a, b); canvas.alpha_composite(art, (max(0, int(cx - art.width / 2)), max(0, int(cy - art.height / 2))))
    def zone(s, canvas, box, shapes, base, q=3):
        """soft-edged areas: draw only the rectangle that changes, three times as large. box and shapes in car metres"""
        P = [s.pt(*box[0]), s.pt(*box[1])]; x0, x1 = (int(f(p[0] for p in P)) for f in (min, max)); y0, y1 = (int(f(p[1] for p in P)) for f in (min, max)); im = Image.new('RGB', ((x1 - x0) * q, (y1 - y0) * q), base); d = ImageDraw.Draw(im)
        for pts, col in shapes: d.polygon([((x - x0) * q, (y - y0) * q) for x, y in (s.pt(*p) for p in pts)], fill=col)
        canvas.paste(im.resize((x1 - x0, y1 - y0), Image.LANCZOS), (x0, y0))


R_, L_, T_, F_, B_, U_, P_, Q_ = (Chart(k) for k in 'RLTFBUPQ')

# ------------------------------------------------------------------ the torn edge: the wind takes the sky blue off the car from front to back
PLATE_AT, PLATE_WH = (0.235, 0.735), (0.440, 0.290)                          # boards on both front doors
ROOF_AT, ROOF_WH = (0.0, -0.860), (0.620, 0.500)
RISE = 0.17                                                                  # the wind climbs a little towards the tail
# (height, way of the root, length of the tongue) from the sill to the roof edge
FLANK = [(0.05, -0.300, 0.30), (0.215, -0.330, 0.62), (0.315, -0.285, 0.34), (0.400, -0.345, 1.02), (0.520, -0.300, 0.46), (0.610, -0.350, 0.76), (0.715, -0.290, 0.30), (0.790, -0.340, 1.20), (0.905, -0.300, 0.55), (0.985, -0.380, 0.34), (1.075, -0.420, 0.66), (1.190, -0.450, 0.36), (1.300, -0.540, 0.50), (1.480, -0.600, 0.10)]
ROOF = [(-0.90, -0.560, 0.30), (-0.560, -0.560, 0.62), (-0.430, -0.500, 0.36), (-0.330, -0.520, 0.94), (-0.170, -0.430, 0.30), (-0.050, -0.470, 0.40), (0.090, -0.420, 0.26), (0.205, -0.480, 0.40), (0.335, -0.510, 0.86), (0.440, -0.490, 0.30), (0.580, -0.560, 0.52), (0.900, -0.560, 0.1)]


def torn(rows, d, far, flat=False):
    """the second colour: everything behind a line of roots (across, along, length of the tongue that starts there)"""
    P = []
    for (a, y, l), (a2, y2, _) in zip(rows, rows[1:]): q = 0.62; P += [(y, a), (y + (y2 - y) * q - l * d[0], a + (a2 - a) * q + l * d[1])]
    P.append((rows[-1][1], rows[-1][0])); P += [(far, rows[-1][0]), (far, rows[0][0])]
    return [(b, a) for a, b in P] if flat else P


def shard(y, a, l, w, d, flat=False):
    """a loose scrap in the wind: sharp in front, long behind"""
    n = (d[1], d[0]); P = [(y, a), (y - l * .30 * d[0] + w * .5 * n[0], a + l * .30 * d[1] + w * .5 * n[1]), (y - l * d[0], a + l * d[1]), (y - l * .42 * d[0] - w * .5 * n[0], a + l * .42 * d[1] - w * .5 * n[1])]
    return [(b, a) for a, b in P] if flat else P


def livery_mask():
    A, G, B = (255, 0, 0), (0, 255, 0), (0, 0, 255); im = Image.new('RGB', (N, N), A); k = math.hypot(1, RISE); d = (1 / k, RISE / k)
    side = [(torn(FLANK, d, -2.4), G)]
    side += [(shard(*q, d), A) for q in ((-1.02, 0.452, 0.62, 0.030), (-0.86, 0.690, 0.46, 0.026), (-1.30, 0.905, 0.52, 0.030), (-0.98, 0.985, 0.34, 0.022), (-1.12, 1.150, 0.30, 0.022))]
    side += [(shard(*q, d), G) for q in ((0.60, 0.905, 0.62, 0.016), (-0.16, 1.290, 0.34, 0.018))]
    side += [(shard(*q, d), B) for q in ((-0.36, 0.292, 0.95, 0.034), (-0.42, 0.590, 0.70, 0.026), (-0.44, 0.690, 0.52, 0.030), (-0.62, 0.895, 0.80, 0.024), (-0.50, 1.045, 0.60, 0.024), (-0.66, 0.440, 0.42, 0.018))]
    # Low flashes on the canards and the sill repeat the angle of the torn flank.
    side += [(shard(2.095, .413, .610, .070, d), G), (shard(2.09, .431, .487, .027, d), B),
             (shard(.613, .332, .949, .034, (1, .042)), G), (shard(.45, .351, .96, .021, (1, .042)), B)]
    for ch in (R_, L_): ch.zone(im, ((-2.24, 0.155), (2.16, 1.44)), side, A)
    e = (1.0, 0.0); fly = lambda *q: shard(*q, e, flat=True); roof = [(torn(ROOF, e, -2.4, flat=True), G)]
    roof += [(fly(-0.92, x, l, w), A) for x, l, w in ((-0.505, 0.46, 0.028), (0.455, 0.40, 0.026))] + [(fly(-0.62, x, l, w), B) for x, l, w in ((-0.470, 0.80, 0.030), (0.520, 0.86, 0.030), (-0.375, 0.34, 0.018), (0.390, 0.52, 0.020))] + [(fly(-0.24, x, l, w), G) for x, l, w in ((-0.255, 0.30, 0.018), (0.290, 0.24, 0.016))]
    # bonnet: two long scraps of the night beside the raised middle, one of orange in each
    for sx in (-1, 1): roof += [(fly(1.90, sx * 0.555, 0.92, 0.060), G), (fly(1.74, sx * 0.600, 0.62, 0.024), B), (fly(1.60, sx * 0.505, 0.40, 0.020), G)]
    T_.zone(im, ((-0.93, -2.24), (0.93, 2.16)), roof, A)
    # tail all night with a few scraps; nose: the corners below go dark
    scraps = []
    for sx in (-1, 1):
        scraps += [(shard(sx * .357, .753, .617, .034, (-sx, .054)), A),
                   (shard(sx * .409, .733, .585, .048, (-sx, .035)), B),
                   (shard(sx * .526, .701, .388, .021, (-sx, .030)), A)]
    B_.zone(im, ((-.94, .155), (.94, 1.05)), scraps, G)
    F_.zone(im, ((-0.94, 0.155), (0.94, 1.0)), [([(s * 0.94, 0.10), (s * 0.94, 0.300), (s * 0.60, 0.215), (s * 0.40, 0.10)], G) for s in (-1, 1)] + [([(s * 0.94, 0.330), (s * 0.94, 0.352), (s * 0.55, 0.236)], B) for s in (-1, 1)], A)
    px = lambda u, v: (u * N, (1 - v) * N); dr = ImageDraw.Draw(im)
    def field(a, b, c): (x0, y0), (x1, y1) = px(*a), px(*b); dr.rectangle([min(x0, x1), min(y0, y1), max(x0, x1), max(y0, y1)], fill=c)
    field((0.004, 0.002), (0.572, 0.121), G); field(LY.uv_plate_r(-2.03, 1.06), LY.uv_plate_r(-1.38, 1.46), B); field(LY.uv_plate_l(-2.03, 1.06), LY.uv_plate_l(-1.38, 1.46), B); field(LY.uv_plate_i(-2.03, 1.06), LY.uv_plate_i(-1.38, 1.46), G)
    field((LY.SUN[0] - .004, LY.SUN[1] - .003), (LY.SUN[2] + .004, LY.SUN[3] + .003), B); field((LY.FLAPS[0] - .002, LY.FLAPS[1] - .003), (LY.FLAPS[2] + .003, LY.FLAPS[3]), G)
    for i in (0, 1):                                                         # upper sides of the wing: the two ends of each deck orange
        for sx in (-1, 1): field(LY.uv_deck(i, sx * 0.75, -0.02), LY.uv_deck(i, sx * 0.600, 0.30), B)
    for k_, c in ((1, A), (2, G), (3, B)): x, y = px(*LY.SW[k_]); dr.rectangle([x - 62, y - 62, x + 62, y + 62], fill=c)
    im.quantize(128, method=Image.MEDIANCUT, dither=0).save(OUT + 'livery_mask.png', optimize=True)       # three plain colours and their soft edges: a table of 128 is plenty


# ------------------------------------------------------------------ signs and stickers, all of our own invention
def kite(s, col, w=1.0, tail=True):
    """our badge: four lines and a tail in the wind; s = height of the kite alone in pixels"""
    q = 3; S = s * q; W_, H_ = int(S * 1.75), int(S * 1.62); im = Image.new('RGBA', (W_, H_), tuple(col[:3]) + (0,)); d = ImageDraw.Draw(im); at = lambda x, y: (S * .42 + x * S * .60, S * .62 - y * S * .60 + S * .02)
    K4 = [(0.0, 1.0), (0.62, 0.30), (0.0, -0.62), (-0.62, 0.30)]; P = [at(*p) for p in K4]; lw = int(S * .072 * w); d.line(P + P[:2], fill=col, width=lw, joint='curve')
    if tail:
        t = [(0.0, -0.62), (0.14, -0.84), (0.40, -0.94), (0.70, -0.80), (0.98, -0.72), (1.28, -0.84), (1.52, -1.06)]; C = []
        for i in range(len(t) - 1):
            a, b, c, e = t[max(0, i - 1)], t[i], t[i + 1], t[min(len(t) - 1, i + 2)]
            C += [tuple(.5 * (2 * g + (r - p) * u + (2 * p - 5 * g + 4 * r - z) * u * u + (3 * g - p - 3 * r + z) * u ** 3) for p, g, r, z in zip(a, b, c, e)) for u in [k / 10 for k in range(10)]]
        d.line([at(*p) for p in C], fill=col, width=max(2, int(lw * .62)), joint='curve')
        for (x, y), a in (((0.44, -0.93), 0.1), ((1.00, -0.73), -0.1)):
            for k in (-1, 1): d.polygon([at(x, y), at(x + k * .24 * math.cos(a) - .15 * math.sin(a), y + k * .24 * math.sin(a) + .15 * math.cos(a)), at(x + k * .24 * math.cos(a) + .15 * math.sin(a), y + k * .24 * math.sin(a) - .15 * math.cos(a))], fill=col)
    im = im.crop(im.getbbox()); return im.resize((max(1, im.width // q), max(1, im.height // q)), Image.LANCZOS)


def rimmed(im, col, k=0.05):
    """big letters carry a thin line of the opposite colour: readable on every paint a player may choose, and the game leaves them as they are"""
    r = max(2, int(im.height * k)); p = r + 2; a = Image.new('L', (im.width + 2 * p, im.height + 2 * p), 0); a.paste(im.getchannel('A'), (p, p)); f = a
    for _ in range(3): f = f.filter(ImageFilter.GaussianBlur(r / 3))
    f = f.point(lambda v: min(255, int(max(0, v - 18) * 14))); f = ImageChops.lighter(f, a); out = Image.new('RGBA', a.size, tuple(col[:3]) + (0,)); out.putalpha(f); out.alpha_composite(im, (p, p)); return out


def sign(txt, h, fg, bg, fnt=CBI, pad=0.36, border=None):
    t = text_img(txt, h, fg, fnt); p = int(h * pad); im = Image.new('RGBA', (t.width + 2 * p, t.height + 2 * p), bg)
    if border: ImageDraw.Draw(im).rectangle([0, 0, im.width - 1, im.height - 1], outline=border, width=max(2, int(h * 0.07)))
    im.alpha_composite(t, (p, p)); return im


def spark(s):
    """the little warning that says: this one has an electric push"""
    q = 3; S = s * q; im = Image.new('RGBA', (int(S * 1.14), S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); at = lambda x, y: (x * S, y * S); r = int(S * .09)
    T3 = [at(.57, .11), at(1.03, .90), at(.11, .90)]; d.polygon(T3, fill=NAVY); d.line(T3 + T3[:2], fill=NAVY, width=2 * r, joint='curve'); [d.ellipse([x - r, y - r, x + r, y + r], fill=NAVY) for x, y in T3]
    d.polygon([at(.57, .17), at(.955, .855), at(.185, .855)], fill=(250, 205, 40, 255)); d.polygon([at(.62, .32), at(.44, .625), at(.565, .625), at(.50, .83), at(.72, .535), at(.59, .535)], fill=NAVY); return im.resize((im.width // q, im.height // q), Image.LANCZOS)


def board(wh, head, foot):
    """empty in the middle: the game prints the number"""
    w, h = int(wh[0] * PPM * 2), int(wh[1] * PPM * 2); im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im); b = int(h * .150); r = 16
    d.rounded_rectangle([0, 0, w - 1, h - 1], radius=r, fill=(248, 248, 246, 255)); d.rounded_rectangle([0, 0, w - 1, b], radius=r, fill=NAVY); d.rectangle([0, b - r, w - 1, b], fill=NAVY); d.rounded_rectangle([0, h - 1 - b, w - 1, h - 1], radius=r, fill=ORANGE); d.rectangle([0, h - 1 - b, w - 1, h - 1 - b + r], fill=ORANGE); d.rounded_rectangle([0, 0, w - 1, h - 1], radius=r, outline=NAVY, width=6)
    mid(im, fit(text_img(head, 60, W, CB, track=6), h=b * .52), w / 2, b * .52); mid(im, fit(text_img(foot, 60, W, XBI), h=b * .52), w / 2, h - b * .50); return im


def livery_decals():
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0)); d = ImageDraw.Draw(im); door = board(PLATE_WH, 'THE CUP OF CUPS', 'TARN TYRES')
    for ch, s in ((R_, 1), (L_, -1)):
        ch.paste(im, door, *PLATE_AT, w=PLATE_WH[0]); ch.paste(im, rimmed(text_img('BARAM', 200, NAVY, XBI, track=8), W), 0.200, 0.470, h=0.138)
        ch.paste(im, text_img('SORAK', 90, NAVY, XBI, track=6), 1.312, .776, h=.055)
        ch.paste(im, rimmed(kite(200, NAVY, 1.55), W, .025), -.198, .680, h=.180)
        ch.paste(im, sign('TARN', 90, W, NAVY, XBI, pad=.22), .794, .538, w=.135)
        ch.paste(im, text_img('HOLD ON TO YOUR HAT', 90, W, CBI, track=3), -1.300, 0.765, h=0.040); ch.paste(im, rimmed(text_img('VELTREX', 120, W, XBI, track=4), NAVY, .07), -1.120, 0.905, h=0.070, rot=-s * 13)
        ch.paste(im, text_img('ALDER & PIKE', 60, NAVY, CB), 0.562, 0.790, w=0.148); ch.paste(im, sign('KESTREL LAMPS', 60, K, (250, 205, 40, 255), CBI), 0.562, 0.735, w=0.160); ch.paste(im, spark(150), 0.562, 0.668, h=0.050)
    # roof: board for the number; bonnet: the maker's name, to be read from the front
    w, h = int(ROOF_WH[0] * PPM), int(ROOF_WH[1] * PPM); b = Image.new('RGBA', (w, h), (0, 0, 0, 0)); ImageDraw.Draw(b).rounded_rectangle([0, 0, w - 1, h - 1], radius=16, fill=(248, 248, 246, 255), outline=NAVY, width=6); T_.paste(im, b, *ROOF_AT)
    T_.paste(im, rimmed(text_img('SORAK', 160, NAVY, XBI, track=14), W, .06), 0, 1.801, h=.111, rot=180)
    fasteners.keepers(im, T_, .470, 1.700, .094, 12, ORANGE)
    for sx in (-1, 1):
        T_.paste(im, rimmed(kite(200, NAVY, 1.55), W, .026), sx * .360, 1.787, h=.105, rot=180)
    # tail and nose
    B_.paste(im, rimmed(text_img('BARAM', 200, W, XBI, track=10), NAVY), 0.0, 0.715, h=0.122); B_.paste(im, text_img('TORVANE', 90, W, XBI), -0.336, 0.527, w=0.165); B_.paste(im, text_img('BRAEHEAD', 90, W, XBI), 0.336, 0.527, w=0.165)
    F_.paste(im, sign('ARCVALE', 60, W, NAVY, XBI), 0.305, 0.590, h=0.040); F_.paste(im, sign('FERNWICK', 60, W, NAVY, XBI), -0.305, 0.590, h=0.040)
    for sx in (-1, 1):
        F_.paste(im, sign('VELTREX', 60, W, NAVY, XBI), sx * .564, .647, w=.161)
    # wing: the name on the upper deck, a kite on the outside of each end plate; band over the windscreen
    U_.paste(im, rimmed(text_img('BARAM', 200, W, XBI, track=20), NAVY), 0.0, 0.140, h=0.162)
    for ch, y in ((P_, -1.770), (Q_, -1.770)): ch.paste(im, kite(260, W, 1.25), y, 1.300, h=0.150)
    u0, v0, u1, v1 = LY.SUN; t = fit(rimmed(text_img('SORAK', 160, W, XBI, track=44), NAVY, .07), h=(v1 - v0) * N * .70); mid(im, t, (u0 + u1) / 2 * N, (1 - (v0 + v1) / 2) * N)
    u0, v0, u1, v1 = LY.FLAPS; t = fit(text_img('BARAM', 160, W, XBI, track=6), w=(u1 - u0) * N * .84); mid(im, t, (u0 + u1) / 2 * N, (1 - (v0 + v1) / 2) * N); x0, x1, y1 = u0 * N, u1 * N, (1 - v0) * N; d.rectangle([x0, y1 - 26, x1, y1], fill=ORANGE)
    im.save(OUT + 'livery_decals.webp', quality=88, alpha_quality=82, method=6)


def shared():
    """pictures that several cars use: byte for byte those of the Kitami Fubuki, so that the page stores them once"""
    import shutil
    src = os.path.join(HERE, '..', '..', 'assets', 'car', 'fubuki', 'tex')
    for n in ('interior_nrm.jpg', 'interior_rgh.webp', 'tyre_col.webp', 'tyre_nrm.jpg', 'tyre_rgh.webp', 'metal_col.webp', 'metal_nrm.jpg', 'metal_rgh.webp', 'suit_nrm.jpg', 'suit_rgh.webp', 'digits.png', 'mesh_col.png', 'dash_rgh.webp'): shutil.copyfile(os.path.join(src, n), OUT + n)


def numbers():
    S = LY.S; ink = [0.012, 0.012, 0.014]; places = [dict(name=n, u=round(uv[0], 5), v=round(uv[1], 5), width=round(0.262 * S, 5), height=round(0.181 * S, 5), angle=0.0, color=ink) for n, uv in (('door_right', LY.uv_right(*PLATE_AT)), ('door_left', LY.uv_left(*PLATE_AT)))]
    uv = LY.uv_top(*ROOF_AT); places.append(dict(name='roof', u=round(uv[0], 5), v=round(uv[1], 5), width=round(0.560 * S, 5), height=round(0.387 * S, 5), angle=round(-math.pi / 2, 6), color=ink)); json.dump(places, open(OUT + 'number.json', 'w'), indent=1)


# ------------------------------------------------------------------ height -> normal
def normal_from_height(h, strength=2.0):
    """h: 'L' picture. OpenGL normal map (green up)."""
    h = h.convert('L'); dx = h.filter(ImageFilter.Kernel((3, 3), [-1, 0, 1, -2, 0, 2, -1, 0, 1], scale=2, offset=128)); dy = h.filter(ImageFilter.Kernel((3, 3), [-1, -2, -1, 0, 0, 0, 1, 2, 1], scale=2, offset=128)); k = strength / 255.0 * 2; ev = ImageMath.lambda_eval
    fx = ev(lambda a: (a['float'](a['dx']) - 128) * k, dx=dx); fy = ev(lambda a: (a['float'](a['dy']) - 128) * k, dy=dy); ln = ev(lambda a: (a['fx'] ** 2 + a['fy'] ** 2 + 1) ** 0.5, fx=fx, fy=fy)
    r = ev(lambda a: a['convert']((-a['fx'] / a['ln'] * 0.5 + 0.5) * 255 + .5, 'L'), fx=fx, ln=ln); g = ev(lambda a: a['convert']((a['fy'] / a['ln'] * 0.5 + 0.5) * 255 + .5, 'L'), fy=fy, ln=ln); bl = ev(lambda a: a['convert']((1.0 / a['ln'] * 0.5 + 0.5) * 255 + .5, 'L'), ln=ln); return Image.merge('RGB', (r, g, bl))


def save_nrm(im, name): im.save(OUT + name, quality=dict(paint_nrm=80, interior_nrm=80, tyre_nrm=84).get(name[:-4], 88), subsampling=0 if name != 'interior_nrm.jpg' else 2, optimize=True)


def paint_nrm():
    """the edges of the boards and stickers stand a hair above the paint; everything else is smooth"""
    s = 2048; a = Image.open(OUT + 'livery_decals.webp').getchannel('A').resize((s, s), Image.BILINEAR); hgt = a.point([128 + v * 22 // 255 for v in range(256)]); d = ImageDraw.Draw(hgt); d.rectangle([0, int(s * .955), s, s], fill=128); save_nrm(normal_from_height(hgt.filter(ImageFilter.GaussianBlur(0.7)), 1.0), 'paint_nrm.jpg')


# ------------------------------------------------------------------ tyre, plates, mesh
def plate():
    """front plate white, rear plate yellow below it"""
    w, h = 512, 256; im = Image.new('RGB', (w, h), (240, 240, 236)); d = ImageDraw.Draw(im); d.rectangle([0, h // 2, w, h], fill=(244, 196, 26))
    for y0 in (0, h // 2): d.rounded_rectangle([5, y0 + 5, w - 6, y0 + h // 2 - 6], radius=10, outline=(15, 15, 15), width=4); t = fit(text_img('SB24 FOC', 90, (12, 12, 12, 255), CB, track=8), h=74); im.paste(t, ((w - t.width) // 2, y0 + (h // 2 - t.height) // 2), t)
    im.save(OUT + 'plate_col.webp', quality=92, method=6)


# ------------------------------------------------------------------ cabin
def interior():
    """strips: black rubber 0-320, ribbed seat cloth 320-416, sky-blue leather 416-512, black flock 512-672, glove leather 672-800, painted steel with chips 800-896, eight plain colours.
    The grain comes from the Fubuki's picture, because its normal map (interior_nrm.jpg) is shared and both must fit together"""
    P = CP; s = 1024; src = Image.open(os.path.join(HERE, '..', '..', 'assets', 'car', 'fubuki', 'tex', 'interior_col.webp')).convert('L'); col = Image.new('RGB', (s, s), (20, 20, 22))
    for y0, y1, lo, hi, m in ((0, 320, (17, 18, 21), (38, 40, 45), (27, 28, 32)), (320, 416, (20, 22, 28), (58, 62, 74), (38, 41, 50)), (416, 512, (78, 124, 152), (168, 212, 236), (134, 184, 212)), (512, 672, (12, 13, 15), (33, 34, 39), (21, 22, 26)), (672, 800, (30, 34, 48), (66, 72, 92), (46, 51, 68)), (800, 896, (128, 132, 138), (70, 76, 88), (62, 67, 78))):
        g = ImageOps.autocontrast(src.crop((0, y0, s, y1)), cutoff=1); col.paste(ImageOps.colorize(g, lo, hi, m), (0, y0))
    d = ImageDraw.Draw(col)
    for i, c in enumerate(((15, 15, 17), (196, 30, 26), (214, 214, 208), (234, 232, 222), (30, 32, 38), (46, 51, 68), (226, 228, 230), (238, 84, 36))): d.rectangle([i * 128, 896, i * 128 + 127, 1023], fill=c)
    col.save(OUT + 'interior_col.webp', quality=88, method=6)


ARCS = {'needle_rpm': (0.330, 0.715, 0.520, 200.0, 220.0), 'needle_speed': (0.812, 0.690, 0.300, 210.0, 240.0)}          # the same numbers as in interior.py
MAXI = {'needle_rpm': 9000, 'needle_speed': 240}


def screen():
    """the flat display: a wide arc for the revs with a row of lights over it, a smaller one for the speed; the pointers are parts of the car"""
    q = 2; w, h = 768 * q, 434 * q; bg = (9, 13, 24); sky = (150, 208, 238); dim = (44, 66, 88); hot = (250, 84, 36); wh = (238, 243, 246); im = Image.new('RGB', (w, h), bg); d = ImageDraw.Draw(im)
    for i in range(12): c = (52, 190, 96) if i < 5 else (246, 190, 44) if i < 9 else (244, 52, 34); x = w * (0.085 + i * 0.0755); d.rounded_rectangle([x - 20 * q, 24 * q, x + 20 * q, 44 * q], radius=7 * q, fill=c)
    d.line([0, 56 * q, w, 56 * q], fill=(26, 36, 56), width=2 * q)
    for n, step, small, red, size in (('needle_rpm', 1000, 5, 8000, 44), ('needle_speed', 40, 4, None, 25)):
        u, v, r, a0, way = ARCS[n]; cx, cy, R = u * w, v * h, r * h; top = MAXI[n]; ang = lambda x: a0 - way * x / top; at = lambda x, k: (cx + math.cos(math.radians(ang(x))) * R * k, cy - math.sin(math.radians(ang(x))) * R * k)
        d.arc([cx - R, cy - R, cx + R, cy + R], -a0, -a0 + way, fill=dim, width=int(R * .060))
        if red: d.arc([cx - R, cy - R, cx + R, cy + R], -ang(red), -ang(top), fill=hot, width=int(R * .110))
        m = int(top / step) * small
        for k in range(m + 1):
            x = k * step / small; big = k % small == 0; d.line([*at(x, 1.0), *at(x, .86 if big else .92)], fill=hot if red and x >= red else wh if big else sky, width=int(R * (.022 if big else .010)))
            if big: d.text(at(x, .715), str(int(x // 1000 if n == 'needle_rpm' else x)), fill=hot if red and x >= red else wh, font=font(XB if n == 'needle_rpm' else CB, size * q * 1.12), anchor='mm')
        d.text((cx, cy + R * (.300 if n == 'needle_rpm' else .60)), 'x1000 rpm' if n == 'needle_rpm' else 'km/h', fill=sky, font=font(CB, (21 if n == 'needle_rpm' else 21) * q), anchor='mm')
    # small print at the foot: water, oil, charge of the electric push, each a bar
    for i, (t, f, c) in enumerate((('WATER', .55, sky), ('OIL', .62, sky), ('PUSH', .90, (90, 214, 120)))):
        x0 = (330 + 148 * i) * q; y = 402 * q; d.text((x0, y - 14 * q), t, fill=(160, 176, 190), font=font(CB, 16 * q), anchor='lm'); d.rounded_rectangle([x0, y, x0 + 122 * q, y + 11 * q], radius=5 * q, fill=(28, 40, 58)); d.rounded_rectangle([x0, y, x0 + int(122 * f) * q, y + 11 * q], radius=5 * q, fill=c)
    k = kite(int(50 * q), sky + (255,), 1.2); im.paste(k, (int(w * .330 - k.width * .36), int(h * .715 - h * .225)), k); return im.resize((768, 434), Image.LANCZOS)


KEYS = (('START', (36, 140, 70)), ('LAMPS', (222, 160, 30)), ('WIPER', (40, 96, 176)), ('FAN', (40, 96, 176)), ('HORN', (196, 34, 28)), ('RAIN', (40, 96, 176)), ('PUSH', (36, 140, 70)), ('STAGE', (240, 84, 36)), ('ROAD', (108, 114, 124)), ('RADIO', (108, 114, 124)), ('', (20, 20, 22)), ('KITE', (240, 84, 36)))


def dash():
    """screen, keys, clock, plate, kite, start button, plain colours: places in interior.py (S_..., KEY, DOT)"""
    P = CP; s = 1024; col = Image.new('RGB', (s, s), (14, 14, 16)); ink = (240, 242, 240)
    def at(im, box): col.paste(im.resize((box[2] - box[0], box[3] - box[1]), Image.LANCZOS), box[:2])
    col.paste(screen(), (0, 0))
    for i, (t, c) in enumerate(KEYS):
        im = Image.new('RGB', (512, 384), c); d = ImageDraw.Draw(im)
        if t == '':                                                          # top of the shift lever: pull back for up, push for down
            im = Image.new('RGB', (512, 384), (20, 20, 22)); d = ImageDraw.Draw(im)
            for y, m, z in ((128, -1, '-'), (256, 1, '+')): d.text((256, y), z, fill=(250, 84, 36), font=font(XB, 170), anchor='mm')
            im = im.resize((384, 384)); b = Image.new('RGB', (512, 384), (20, 20, 22)); b.paste(im, (64, 0)); im = b
        elif t == 'KITE': k = kite(190, ink + (255,), 1.35); im.paste(k, (256 - k.width // 2, 192 - k.height // 2), k)
        else: f = 150 if len(t) < 5 else 128; d.text((256, 200), t, fill=ink if t != 'LAMPS' else (24, 22, 18), font=font(CB, f), anchor='mm')
        at(im, (128 * (i % 6), 440 + 96 * (i // 6), 128 * (i % 6) + 128, 536 + 96 * (i // 6)))
    # the co-driver's clock: way above, time below
    im = Image.new('RGB', (1024, 640), (9, 12, 20)); d = ImageDraw.Draw(im); lab = (150, 208, 238); f = font(CB, 76); off = (18, 26, 36)
    d.text((44, 160), 'WAY', fill=lab, font=f, anchor='lm'); P.segments(d, 300, 60, 670, 210, '05.42', (150, 208, 238), off); d.line([40, 316, 984, 316], fill=(34, 48, 70), width=6); d.text((44, 470), 'TIME', fill=lab, font=f, anchor='lm'); P.segments(d, 300, 370, 670, 210, '03.18', (250, 96, 44), off); at(im, (768, 0, 1024, 160))
    col.paste(P.engraved((256, 128), [('SORAK BARAM', .5, .25, .21, P.CB), ('BUILT FOR WIND', .5, .52, .15, P.CS), ('WON, NOT BOUGHT', .5, .77, .15, P.CS)], ground=(150, 154, 160), ink=(18, 20, 26)), (768, 160)); at(P.tape_label((512, 128), ['KITES STAY OUTSIDE'], [(34, 92, 150)], k=.56), (768, 288, 1024, 352))
    im = Image.new('RGB', (768, 768), (23, 32, 58)); k = kite(400, ink + (255,), 1.15); im.paste(k, (384 - int(k.width * .40), 384 - k.height // 2), k); at(im, (768, 352, 1024, 608))
    im = Image.new('RGB', (512, 512), (30, 124, 62)); d = ImageDraw.Draw(im); d.ellipse([20, 20, 491, 491], outline=(240, 242, 240), width=18); d.text((256, 256), 'START', fill=ink, font=font(XB, 128), anchor='mm'); at(im, (768, 608, 896, 736)); d = ImageDraw.Draw(col)
    for i, c in enumerate(((13, 13, 14), (232, 226, 206), (214, 34, 28), (246, 98, 34), (238, 240, 240), (96, 98, 104), (28, 30, 34), (46, 168, 84), (150, 208, 238), (36, 90, 190), (244, 196, 40), (23, 32, 58))): d.rectangle([i * 64, 960, i * 64 + 63, 1023], fill=c)
    col.save(OUT + 'dash_col.webp', quality=92, method=6)


def suit():
    """overalls in a light blue-grey with dark, white and orange parts; the four plain fields are where interior.py looks"""
    s = 256; im = Image.new('RGB', (s, s), (150, 176, 194)); d = ImageDraw.Draw(im); d.rectangle([128, 192, 191, 255], fill=(24, 30, 46)); d.rectangle([192, 192, 255, 255], fill=(226, 82, 36)); d.rectangle([128, 128, 255, 191], fill=(228, 231, 232)); n = cloud(s, s, (30, 8, 2), 9).point([222 + v * 33 // 255 for v in range(256)]); ImageChops.multiply(im, gray(n)).save(OUT + 'suit_col.webp', quality=88, method=6)


def materials_json():
    t = lambda **k: k; plain = lambda base, rough, metallic=0.0, coat=0.0, **k: dict(base=list(base), roughness=rough, metallic=metallic, clearcoat=coat, **k)
    M = {
        'paint': plain((0.8, 0.8, 0.8), 0.32, 0.0, 1.0, raised=True, textures=t(mask='livery_mask.png', decals='livery_decals.webp', normal='paint_nrm.jpg'), note='base = mask.r*primary + mask.g*secondary + mask.b*accent, then decals over by alpha'),
        'trim': plain((.017, .019, .026), .456, note='black plastic and rubber'), 'metal_bright': plain((0.80, 0.80, 0.82), 0.25, 1.0, textures=t(color='metal_col.webp', normal='metal_nrm.jpg', roughness='metal_rgh.webp')), 'metal_dark': plain((.098, .106, .128), .385, 1.0),
        'rim': plain((.222, .117, .062), .283, 0.0, .53, road=[.218, .237, .265, .295, .75], note='wheels in dark bronze, painted: no metal'), 'caliper': plain((0.76, 0.085, 0.022), 0.38, 0.0, 0.3, note='orange-red: calipers, springs, towing eyes'), 'tyre': plain((1, 1, 1), 0.85, textures=t(color='tyre_col.webp', normal='tyre_nrm.jpg', roughness='tyre_rgh.webp')), 'disc': plain((0.42, 0.40, 0.38), 0.35, 1.0),
        'glass': plain((0.74, 0.82, 0.80), 0.0, opacity=0.22, note='thin tinted glass, double sided'), 'lamp_glass': plain((0.96, 0.96, 0.96), 0.02, opacity=0.13, note='flush covers of the lamps'), 'mirror': plain((0.9, 0.9, 0.9), 0.02, 1.0), 'lamp_reflector': plain((0.93, 0.93, 0.93), 0.06, 1.0), 'mesh': plain((1, 1, 1), 0.6, textures=t(color='mesh_col.png'), note='alpha tested, uv = metres x 40'),
        'lamp_head': plain((.847, .912, 1), .132, emissive=[1.0, 0.92, 0.78]), 'lamp_drive': plain((.963, .975, 1), .152, emissive=[1.0, 0.92, 0.76]), 'lamp_tail': plain((.414, .004, .011), .16, 0., .72, emissive=[1.0, 0.03, 0.02]), 'lamp_brake': plain((.698, .012, .009), .133, 0., .78, emissive=[1.0, 0.04, 0.02]),
        'lamp_reverse': plain((0.60, 0.60, 0.59), 0.30, 0.0, 0.4, emissive=[1.0, 1.0, 0.95]), 'lamp_indicator': plain((0.72, 0.26, 0.01), 0.25, 0.0, 0.6, emissive=[1.0, 0.45, 0.02]),
        'interior': plain((1, 1, 1), 0.6, textures=t(color='interior_col.webp', normal='interior_nrm.jpg', roughness='interior_rgh.webp')), 'dash': plain((1, 1, 1), 0.7, textures=t(color='dash_col.webp', roughness='dash_rgh.webp')), 'harness': plain((0.72, 0.075, 0.022), 0.85), 'cage': plain((.244, .434, .578), .307, 0., .38),
        'suit': plain((1, 1, 1), 0.88, textures=t(color='suit_col.webp', normal='suit_nrm.jpg', roughness='suit_rgh.webp')), 'helmet': plain((0.82, 0.81, 0.77), 0.25, 0.0, 0.8), 'visor': plain((0.01, 0.01, 0.012), 0.03, 0.0, 1.0, opacity=0.8), 'plate': plain((1, 1, 1), 0.42, textures=t(color='plate_col.webp')),
        'flap': plain((0.022, 0.022, 0.023), 0.75), 'underbody': plain((0.026, 0.026, 0.027), 0.80)}
    M['needles'] = {n: dict(zero_angle=0.0, full_angle=round(-math.radians(ARCS[n][4]), 6), zero_value=0, full_value=MAXI[n], unit='rpm' if n == 'needle_rpm' else 'km/h', axis='local Z') for n in ARCS}; json.dump(M, open(OUT + 'materials.json', 'w'), indent=1)


ALL = dict(shared=shared, json=materials_json, number=numbers, mask=livery_mask, decals=livery_decals, paint_nrm=paint_nrm, plate=plate, interior=interior, dash=dash, suit=suit)
if __name__ == '__main__':
    for k, fn in ALL.items():
        if not sys.argv[1:] or k in sys.argv[1:]: fn(); print('ok', k, flush=True)
