"""Paint every picture of the Citizen with PIL (plain python3). Usage: python3 textures.py [name ...]"""
import os, sys, math, json, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.insert(1, os.path.join(HERE, '..', 'cockpit'))
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops, ImageMath, ImageOps
import layout as LY
sys.path.insert(1, os.path.dirname(HERE))
import rally_fasteners as fasteners
import paint as CP

OUT = HERE + '/out/tex/'; os.makedirs(OUT, exist_ok=True)
FD = '/usr/share/fonts/TTF/'
XBI, XB, CB, CBI, MED = 'FiraSans-ExtraBoldItalic.ttf', 'FiraSans-ExtraBold.ttf', 'FiraSansCondensed-Bold.ttf', 'FiraSansCondensed-ExtraBoldItalic.ttf', 'FiraSans-Medium.ttf'
N = 4096
PPM = N * LY.S                                                             # pixels to the metre
W, K, RED = (247, 246, 241, 255), (20, 20, 23, 255), (190, 32, 28, 255)
ARCH = (1.31, 0.322, 0.366)                                                # the same numbers as in design.py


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
    F = dict(R=LY.uv_right, L=LY.uv_left, T=LY.uv_top, F=LY.uv_front, B=LY.uv_rear, W=LY.uv_wing); TURN = dict(R=0, L=0, F=-90, B=-90, T=-90, W=0)      # on the roof: to be read from behind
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


R_, L_, T_, F_, B_, W_ = (Chart(k) for k in 'RLTFBW')

# the sweep along the flank: its upper edge is the shoulder line of design.py, its lower edge starts from the same point behind the front wheel,
# leaves room for the number on the door, and dives to the sill in front of the rear wheel
SHOULDER = [(-2.4, 0.838), (-2.05, 0.832), (-1.6, 0.822), (-0.8, 0.803), (0.0, 0.782), (0.7, 0.762), (1.31, 0.737), (1.70, 0.700), (1.95, 0.664), (2.4, 0.58)]
LOWER = [(-1.00, 0.02), (-0.90, 0.150), (-0.78, 0.330), (-0.64, 0.480), (-0.48, 0.590), (-0.28, 0.663), (-0.02, 0.706), (0.30, 0.731), (0.62, 0.7475), (0.905, 0.7560)]
TIP = 0.905
top_of = lambda y: curve(SHOULDER, y) + (0.600 - curve(SHOULDER, y)) * ss(-1.40, -1.90, y)       # behind the wheel it dives into the bumper, so that the red lamps shine on white
low_of = lambda y: curve(LOWER, y)
PLATE_AT, PLATE_WH = (0.205, 0.488), (0.480, 0.348)                          # boards on both doors
ROOF_AT, ROOF_WH = (0.0, -0.735), (0.660, 0.560)
NOSE_BAND, TAIL_BAND, RAIL = 0.215, -1.335, 0.514                                         # the third colour on the roof: ahead of the scoop and under the wing


def edge_line(gap, thick, y0, y1, n=60):
    """a slim companion under the sweep"""
    P, Q = [], []
    for i in range(n + 1):
        y = y0 + (y1 - y0) * i / n; t = (low_of(y + .002) - low_of(y - .002)) / .004; k = math.hypot(1, t); a, b = t / k, -1 / k; z = low_of(y); w = thick * ss(y1, y1 - 0.30, y) if y1 > y0 else thick; P.append((y + a * gap, z + b * gap)); Q.append((y + a * (gap + w), z + b * (gap + w)))
    return P + Q[::-1]


# ------------------------------------------------------------------ whose colour is where
def livery_mask():
    A, G, B = (255, 0, 0), (0, 255, 0), (0, 0, 255); im = Image.new('RGB', (N, N), A)
    ys = [TIP - (TIP + 2.12) * (i / 150) for i in range(151)]; sweep = [(y, top_of(y)) for y in ys] + [(y, max(0.02, low_of(y)) if y > -1.0 else 0.02) for y in ys[::-1]]; line = edge_line(0.0150, 0.0085, -0.93, 0.74)
    # The red trails back from the vents, with a second thin fold along the sill and the rear valance.
    sill = [(-.89, .245), (.924, .245), (.835, .297), (.525, .279), (-.565, .279), (-.754, .313)]
    for ch in (R_, L_):
        ch.zone(im, ((-2.12, 0.155), (2.12, 0.98)), [(sweep, G), (line, B), (sill, G)], A)
    back_panel = [(-.88, .10), (-.88, .602), (.88, .602), (.88, .10)]
    darts = [([(s * .22, .39), (s * .77, .52), (s * .77, .476), (s * .39, .39)], B) for s in (-1, 1)]
    B_.zone(im, ((-.88, .155), (.88, .98)), [(back_panel, G)] + darts, A)
    # Taper into the two folds of the bonnet. The black blades are separate parts in the third colour.
    folds = []
    for s in (-1, 1):
        folds.append(([(s * .586, 1.105), (s * .425, 1.105), (s * .289, 1.880)], G))
        folds.append(([(s * .397, 1.105), (s * .360, 1.105), (s * .286, 1.720)], B))
    T_.zone(im, ((-.64, 1.070), (.64, 1.935)), folds, A)
    xs = [k / 24 * 0.80 for k in range(-24, 25)]; front = lambda x: 0.345 - 0.075 * abs(x / 0.6) ** 2.2 + 0.050; back = lambda x: -1.535 + 0.055 * abs(x / 0.6) ** 2.4 - 0.050          # the roof's own ends (design.py), so that the pillars stay in the first colour
    T_.zone(im, ((-0.85, -1.66), (0.85, 0.46)), [([(-0.80, NOSE_BAND)] + [(x, max(NOSE_BAND, front(x))) for x in xs] + [(0.80, NOSE_BAND)], B), ([(-RAIL, TAIL_BAND)] + [(x, min(TAIL_BAND, back(x))) for x in xs if abs(x) < RAIL] + [(RAIL, TAIL_BAND)], B)], A)
    d = ImageDraw.Draw(im)
    for k, c in ((1, A), (2, G), (3, B)): x, y = LY.SW[k][0] * N, (1 - LY.SW[k][1]) * N; d.rectangle([x - 70, y - 70, x + 70, y + 70], fill=c)
    im.quantize(256, method=Image.MEDIANCUT, dither=0).save(OUT + 'livery_mask.png', optimize=True)


# ------------------------------------------------------------------ signs and stickers, all of our own invention
def honcho(s, col, w=1.0):
    """bowler hat over a thin moustache, one stroke each"""
    q = 4; S = s * q; im = Image.new('RGBA', (S, S), tuple(col[:3]) + (0,)); d = ImageDraw.Draw(im); at = lambda p: (S / 2 + p[0] * S * .47, S / 2 - (p[1] - .15) * S * .47)
    for hw, pts in LY.HONCHO:
        n = len(pts); P = []
        for i in range(n - 1):
            a, b, c, e = pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(n - 1, i + 2)]
            for k in range(10): t = k / 10; P.append(tuple(.5 * (2 * q2 + (r - p) * t + (2 * p - 5 * q2 + 4 * r - u) * t * t + (3 * q2 - p - 3 * r + u) * t ** 3) for p, q2, r, u in zip(a, b, c, e)))
        P = [at(p) for p in P + [pts[-1]]]; r = hw * S * .47 * w; d.line(P, fill=col, width=int(2 * r), joint='curve')
        for x, y in P: d.ellipse([x - r, y - r, x + r, y + r], fill=col)
    return im.resize((s, s), Image.LANCZOS)


def sign(txt, h, fg, bg, fnt=CBI, pad=0.36, border=None):
    t = text_img(txt, h, fg, fnt); p = int(h * pad); im = Image.new('RGBA', (t.width + 2 * p, t.height + 2 * p), bg)
    if border: ImageDraw.Draw(im).rectangle([0, 0, im.width - 1, im.height - 1], outline=border, width=max(2, int(h * 0.07)))
    im.alpha_composite(t, (p, p)); return im


def mitten(s, col, cuff):
    q = 4; S = s * q; im = Image.new('RGBA', (S, S), tuple(col[:3]) + (0,)); d = ImageDraw.Draw(im); d.rounded_rectangle([S * .30, S * .10, S * .72, S * .72], radius=S * .20, fill=col)
    t = Image.new('RGBA', (S, S), (0, 0, 0, 0)); ImageDraw.Draw(t).rounded_rectangle([S * .10, S * .36, S * .32, S * .72], radius=S * .11, fill=col); im.alpha_composite(t.rotate(-24, center=(S * .30, S * .70), resample=Image.BICUBIC)); d = ImageDraw.Draw(im); d.rounded_rectangle([S * .26, S * .74, S * .76, S * .92], radius=S * .05, fill=cuff); return im.resize((s, s), Image.LANCZOS)


def cat(s):
    """a lucky cat waves from a round sticker"""
    q = 3; S = s * q; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); u = S / 100; o = lambda x, y, a, b, **k: d.ellipse([(x - a) * u, (y - b) * u, (x + a) * u, (y + b) * u], **k); ink = (32, 28, 30, 255); w = (250, 248, 240, 255); r = (200, 38, 32, 255)
    o(50, 50, 49, 49, fill=(246, 196, 44, 255)); o(50, 50, 46, 46, outline=(250, 240, 214, 255), width=int(1.6 * u))
    d.polygon([(69 * u, 62 * u), (69 * u, 26 * u), (82 * u, 26 * u), (82 * u, 62 * u)], fill=w, outline=ink); o(75.5, 25, 8.5, 8.5, fill=w, outline=ink, width=int(1.6 * u)); d.rectangle([70.5 * u, 26 * u, 80.6 * u, 60 * u], fill=w); d.rectangle([69 * u, 38 * u, 82 * u, 42 * u], fill=r)       # the paw that brings luck
    o(48, 82, 27, 22, fill=w, outline=ink, width=int(1.6 * u))
    for x0, x1, xt in ((25, 41, 27), (55, 71, 69)): d.polygon([(x0 * u, 40 * u), (xt * u, 18 * u), (x1 * u, 32 * u)], fill=w); d.line([(x0 * u, 40 * u), (xt * u, 18 * u), (x1 * u, 32 * u)], fill=ink, width=int(1.7 * u), joint='curve'); m = (x0 + x1) / 2; d.polygon([((m - 3.5) * u, 35 * u), ((xt * .7 + m * .3) * u, 25 * u), ((m + 3.5) * u, 32 * u)], fill=(236, 140, 140, 255))
    o(48, 49, 27, 22, fill=w, outline=ink, width=int(1.7 * u)); d.polygon([(32 * u, 36 * u), (41 * u, 31 * u), (55 * u, 31 * u), (64 * u, 36 * u), (58 * u, 40 * u), (38 * u, 40 * u)], fill=w)
    for x in (37, 59): d.arc([(x - 5.5) * u, 43 * u, (x + 5.5) * u, 54 * u], 180, 360, fill=ink, width=int(2.0 * u))
    d.polygon([(45.5 * u, 53 * u), (50.5 * u, 53 * u), (48 * u, 56 * u)], fill=(214, 90, 90, 255)); d.arc([41 * u, 53 * u, 48.4 * u, 61 * u], 10, 150, fill=ink, width=int(1.5 * u)); d.arc([47.6 * u, 53 * u, 55 * u, 61 * u], 30, 170, fill=ink, width=int(1.5 * u))
    for sx in (-1, 1):
        for dy in (-2, 3): d.line([(48 + sx * 15) * u, (56 + dy * .6) * u, (48 + sx * 25) * u, (55 + dy) * u], fill=ink, width=int(1.1 * u))
    d.arc([28 * u, 54 * u, 68 * u, 74 * u], 20, 160, fill=r, width=int(4 * u)); o(48, 74.5, 4.4, 4.4, fill=(236, 170, 30, 255), outline=ink, width=int(1.2 * u))
    ring = Image.new('L', (S, S), 0); ImageDraw.Draw(ring).ellipse([1 * u, 1 * u, 99 * u, 99 * u], fill=255); im.putalpha(ImageChops.multiply(im.getchannel('A'), ring)); return im.resize((s, s), Image.LANCZOS)


def door_board():
    """empty in the middle: the game prints the number"""
    w, h = int(PLATE_WH[0] * PPM * 2), int(PLATE_WH[1] * PPM * 2); im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im); b = int(h * .138); r = 22
    d.rounded_rectangle([0, 0, w - 1, h - 1], radius=r, fill=(248, 248, 245, 255), outline=K, width=6); d.rounded_rectangle([0, 0, w - 1, b], radius=r, fill=K); d.rectangle([0, b - r, w - 1, b], fill=K); d.rounded_rectangle([0, h - 1 - b, w - 1, h - 1], radius=r, fill=K); d.rectangle([0, h - 1 - b, w - 1, h - 1 - b + r], fill=K)
    mid(im, fit(text_img('THE GLENS CUP', 60, W, CB, track=8), h=b * .50), w / 2, b * .52); mid(im, fit(text_img('MITTENS TYRES', 60, (250, 204, 60, 255), XBI), h=b * .50), w / 2 + b * .4, h - b * .50); m = mitten(int(b * .92), (232, 60, 50, 255), W); mid(im, m, w / 2 - b * 3.9, h - b * .50); return im


def livery_decals():
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0)); d = ImageDraw.Draw(im); board = door_board(); kitty = cat(400)
    for ch in (R_, L_):
        ch.paste(im, board, *PLATE_AT, w=PLATE_WH[0]); ch.paste(im, text_img('8,600 AND NOT ONE LESS', 90, W, CBI), -0.985, 0.7520, h=0.0460, rot=(1.4 if ch is R_ else -1.4)); ch.paste(im, kitty, -0.742, 0.560, w=0.150, rot=(-6 if ch is R_ else 6))
        ch.paste(im, text_img('CITIZEN', 144, K, XBI, 10, W), -.224, .461, w=.302)
        ch.paste(im, sign('HONCHO', 110, W, RED, XBI, .25), .615, .595, w=.207)
        ch.paste(im, sign('VELTREX', 80, W, K), .615, .526, w=.168)
    fasteners.keepers(im, T_, .445, 1.800, .084, 10, RED)
    T_.paste(im, text_img('HONCHO', 168, K, XBI, 10, W, 4), 0, 1.672, w=.553, rot=180)
    T_.paste(im, honcho(260, RED), 0, 1.352, w=.185, rot=180)
    # roof: board for the number, the maker's name over the windscreen to be read from the front
    w, h = int(ROOF_WH[0] * PPM), int(ROOF_WH[1] * PPM); b = Image.new('RGBA', (w, h), (0, 0, 0, 0)); ImageDraw.Draw(b).rounded_rectangle([0, 0, w - 1, h - 1], radius=16, fill=(248, 248, 245, 255), outline=K, width=5); T_.paste(im, b, *ROOF_AT)
    T_.paste(im, text_img('HONCHO', 90, W, XBI, track=14), 0.0, 0.272, h=0.046, rot=180)
    # tail and nose
    B_.paste(im, text_img('PLEASE AND THANK YOU', 90, W, CBI), 0.0, 0.5250, h=0.0480)
    F_.paste(im, sign('VELTREX', 60, W, (24, 24, 27, 255), XBI), 0.375, 0.4980, h=0.0370); F_.paste(im, sign('KESTREL LAMPS', 60, K, (250, 205, 40, 255), CBI), -0.375, 0.4980, h=0.0370)
    # wing, upper side
    t = fit(text_img('MITTENS TYRES', 120, K, XBI), h=0.066 * PPM * 2); m = mitten(int(0.105 * PPM * 2), RED, K); g = Image.new('RGBA', (t.width + m.width + 30, max(t.height, m.height)), (0, 0, 0, 0)); mid(g, m, m.width / 2, g.height / 2); mid(g, t, m.width + 30 + t.width / 2, g.height / 2); W_.paste(im, g, 0.0, 0.112, h=0.080)
    x, y = LY.INK[0] * N, (1 - LY.INK[1]) * N
    for k in range(-1, 2): d.rectangle([x + k * 44 - 5, y - 34, x + k * 44 + 5, y + 34], fill=(20, 18, 17, 255))
    im.save(OUT + 'livery_decals.webp', quality=88, alpha_quality=82, method=4)


def digits():
    w, h = 2048, 256; im = Image.new('RGBA', (w, h), (255, 255, 255, 0)); cell = w / 10
    for i in range(10): t = fit(text_img(str(i), 220, (255, 255, 255, 255), XBI), h=212); t = fit(t, w=cell - 12) if t.width > cell - 12 else t; im.alpha_composite(t, (int(i * cell + (cell - t.width) / 2), (h - t.height) // 2))
    im.save(OUT + 'digits.png'); S = LY.S; ink = [0.012, 0.012, 0.014]; places = [dict(name=n, u=round(uv[0], 5), v=round(uv[1], 5), width=round(0.330 * S, 5), height=round(0.206 * S, 5), angle=0.0, color=ink) for n, uv in (('door_right', LY.uv_right(*PLATE_AT)), ('door_left', LY.uv_left(*PLATE_AT)))]
    uv = LY.uv_top(*ROOF_AT); places.append(dict(name='roof', u=round(uv[0], 5), v=round(uv[1], 5), width=round(0.600 * S, 5), height=round(0.450 * S, 5), angle=round(-math.pi / 2, 6), color=ink)); json.dump(places, open(OUT + 'number.json', 'w'), indent=1)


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
def tyre():
    w, h = 2048, 512; col = Image.new('RGB', (w, h), (27, 27, 28)); hgt = Image.new('L', (w, h), 128); dh = ImageDraw.Draw(hgt); rgh = Image.new('L', (w, h), 215); t0, t1 = int(h * .335), int(h * .665); ImageDraw.Draw(col).rectangle([0, t0, w, t1], fill=(31, 30, 29)); ImageDraw.Draw(rgh).rectangle([0, t0, w, t1], fill=232); dh.rectangle([0, t0, w, t1], fill=96)
    for v in (0.06, 0.10, 0.30, 0.70, 0.90, 0.94): dh.line([0, v * h, w, v * h], fill=165, width=3)
    for v in (0.325, 0.675):
        for k in range(88): x = k * w / 88; dh.rectangle([x, v * h - 9, x + 6, v * h + 9], fill=172)
    for half in (0, 1):
        strip = Image.new('L', (w, int(h * 0.2)), 0); x = 50
        for rep in range(2):
            for txt, fnt, hh in (('MITTENS', XBI, 66), ('GRIPS AND PURRS', XB, 36), ('195/50 R16', CB, 34)): t = fit(text_img(txt, hh, (255, 255, 255, 255), fnt), h=hh); strip.paste(255, (x, (strip.height - t.height) // 2), t.getchannel('A')); x += t.width + 70
        strip = strip.rotate(180) if half else strip; y0 = int(h * (0.745 if half == 0 else 0.055)); m = strip.filter(ImageFilter.GaussianBlur(0.8)); hgt.paste(ImageChops.lighter(hgt.crop((0, y0, w, y0 + strip.height)), ImageChops.add(Image.new('L', strip.size, 128), m.point(lambda v: int(v * .45)))), (0, y0)); col.paste((58, 58, 59), (0, y0), m.point(lambda v: int(v * .80))); rgh.paste(190, (0, y0), m)
    nz = cloud(w, h, (3, 2), 2).point([v // 22 for v in range(256)]); col = ImageChops.add(col, gray(nz)); dust = Image.new('RGB', (w, h), (88, 76, 62)); groove = hgt.point(lambda v: 255 if v < 110 else 0).filter(ImageFilter.GaussianBlur(2)); col = Image.composite(dust, col, groove.point(lambda v: int(v * .34)))
    col.save(OUT + 'tyre_col.webp', quality=86, method=6); save_nrm(normal_from_height(hgt.filter(ImageFilter.GaussianBlur(1.0)), 3.0), 'tyre_nrm.jpg'); rgh.resize((1024, 256)).save(OUT + 'tyre_rgh.webp', quality=80)


def plate():
    """front plate white, rear plate yellow; below them nothing yet"""
    im = Image.new('RGB', (1024, 1024), (236, 236, 232))
    for y0, bg in ((0, (240, 240, 235)), (215, (244, 194, 30))):
        p = Image.new('RGB', (1024, 215), bg); d = ImageDraw.Draw(p); d.rounded_rectangle([7, 7, 1016, 207], radius=18, outline=(16, 16, 16), width=7); t = fit(text_img('FOC 86H', 150, (14, 14, 14, 255), CB, track=14), h=136); t = fit(t, w=900) if t.width > 900 else t; p.paste(t, ((1024 - t.width) // 2, (215 - t.height) // 2 - 6), t); d.text((512, 194), 'ALDER & PIKE MOTORS', fill=(30, 30, 30), font=font(CB, 19), anchor='mm'); im.paste(p, (0, y0))
    im.save(OUT + 'plate_col.webp', quality=90, method=6)


def lplate():
    """white square of eighteen centimetres with a plain red L of our own; no lacquer (as on the Pip, but clean)"""
    s = 512; q = 3; n = int(s * .875); im = Image.new('RGB', (n * q, n * q), (243, 242, 237)); d = ImageDraw.Draw(im); u = n * q / 180.0; d.rounded_rectangle([45 * u, 27 * u, 78 * u, 153 * u], radius=2.0 * u, fill=(200, 26, 28)); d.rounded_rectangle([45 * u, 121 * u, 139 * u, 153 * u], radius=2.0 * u, fill=(200, 26, 28)); im = im.resize((n, n), Image.LANCZOS)
    f = cloud(n, n, (120, 34, 8), 6).point([236 + v * 19 // 255 for v in range(256)]); im = ImageChops.multiply(im, gray(f)); out = Image.new('RGB', (s, s), (214, 210, 198)); out.paste(im, (0, 0)); d = ImageDraw.Draw(out)
    for y0, y1, c in ((0, 180, (206, 204, 196)), (180, 350, (186, 158, 108)), (350, 512, (204, 206, 200))): d.rectangle([n, y0, s, y1], fill=c)
    out.save(OUT + 'lplate_col.webp', quality=92, method=6)


def mesh():
    s = 128; im = Image.new('RGBA', (s * 4, s * 4), (18, 18, 19, 0)); d = ImageDraw.Draw(im)
    for k in range(-8, 16): o = k * s * 4 / 8; d.line([o, 0, o + s * 4, s * 4], fill=(18, 18, 19, 255), width=18); d.line([o + s * 4, 0, o, s * 4], fill=(18, 18, 19, 255), width=18)
    im.resize((s, s), Image.LANCZOS).save(OUT + 'mesh_col.png')


# ------------------------------------------------------------------ cabin
EXTRA = dict(pillar=(98, 98, 101), cat=(244, 240, 228), blush=(236, 158, 150), ear=(222, 128, 126), scarlet=(196, 30, 28), ink=(22, 20, 22), pink=(226, 120, 130), tape=(176, 178, 180), knob=(156, 150, 146), note=(246, 226, 104), orange=(222, 104, 34), rubber=(26, 26, 27), chalk=(214, 210, 198), grey=(120, 122, 126), blue=(44, 86, 150), mint=(120, 190, 160))


def interior():
    """strips: black vinyl 0-320, red seat cloth 320-416, red suede 416-512, light headlining 512-672, glove leather 672-800, red carpet 800-896, sixteen plain colours, eight plain colours of the kit"""
    P = CP; s = 1024; vin = (36, 36, 39); col = Image.new('RGB', (s, s), vin); hgt = Image.new('L', (s, s), 128); rgh = Image.new('L', (s, s), 160); g = P.pat('leather', 1024, 384); tri = lambda a, p: abs((a + p / 2) % p - p / 2)
    col.paste(P.hide(vin, 320, 0, .82, 1.18), (0, 0)); hgt.paste(g.point(lambda v: 92 + v * 60 // 255), (0, 0)); rgh.paste(g.point(lambda v: 184 - v * 36 // 255), (0, 0))
    # seat cloth: red, woven in fine diagonals, with rows of small dark points
    def cloth(x, y):
        k = .92 + .16 * (((x + y) // 2) % 4 < 2); dot = (tri(x, 16) + tri(y + 8 * ((x + 8) // 16 % 2), 16)) < 3.2; c = (62, 14, 18) if dot else (176, 26, 28); return tuple(clamp(v * k) for v in c)
    w = Image.new('RGB', (s, 96)); w.putdata([cloth(x, y) for y in range(96) for x in range(s)]); col.paste(ImageChops.multiply(w, gray(rnd_field(s, 96, 2, 3).point([218 + v * 37 // 255 for v in range(256)]))), (0, 320)); wv = Image.new('L', (s, 96)); wv.putdata([148 if ((x + y) // 2) % 4 < 2 else 108 for y in range(96) for x in range(s)]); hgt.paste(wv, (0, 320)); rgh.paste(236, (0, 320, s, 416))
    su = P.pat('suede', 1024, 224); r = su.crop((0, 60, s, 156)); red = (156, 24, 26); col.paste(ImageOps.colorize(r, P.mul(red, .70), P.mul(red, 1.24), red), (0, 416)); hgt.paste(r.point(lambda v: 104 + v * 46 // 255), (0, 416)); rgh.paste(244, (0, 416, s, 512))
    lin = (186, 184, 178); l2 = su.crop((0, 0, 1024, 160)); pin = Image.new('L', (s, 160), 255); dp = ImageDraw.Draw(pin); [dp.point([x, y, x + 1, y], fill=178) for y in range(0, 160, 8) for x in range((y // 8 % 2) * 4, s, 8)]
    col.paste(ImageChops.multiply(ImageOps.colorize(l2, P.mul(lin, .88), P.mul(lin, 1.08), lin), gray(pin)), (0, 512)); hgt.paste(ImageChops.multiply(l2.point(lambda v: 130 + v * 20 // 255), pin), (0, 512)); rgh.paste(232, (0, 512, s, 672))
    col.paste(P.hide((196, 164, 122), 128, 60, .74, 1.10), (0, 672)); hgt.paste(g.crop((0, 60, s, 188)).point(lambda v: 82 + v * 80 // 255), (0, 672)); rgh.paste(186, (0, 672, s, 800))
    f = cloud(s, 96, (2.6, 1.8), 8); tone = cloud(s, 96, (70, 24), 9).point([222 + v * 33 // 255 for v in range(256)]); col.paste(ImageChops.multiply(ImageOps.colorize(f, (74, 8, 12), (196, 36, 36), (142, 20, 22)), gray(tone)), (0, 800)); hgt.paste(f.point([70 + v * 110 // 255 for v in range(256)]), (0, 800)); rgh.paste(250, (0, 800, s, 896))
    d = ImageDraw.Draw(col); dr = ImageDraw.Draw(rgh); ImageDraw.Draw(hgt).rectangle([0, 896, s, s], fill=128)
    for i, (k, c) in enumerate(EXTRA.items()): d.rectangle([i * 64, 896, i * 64 + 63, 929], fill=c); dr.rectangle([i * 64, 896, i * 64 + 63, 929], fill=dict(cat=70, blush=90, ear=90, scarlet=100, knob=80, pillar=190, note=235).get(k, 150))
    for i, (c, q) in enumerate((((17, 17, 18), 150), ((184, 28, 26), 140), ((222, 212, 190), 200), ((234, 230, 216), 220), ((34, 34, 37), 170), ((150, 104, 62), 170), ((232, 232, 228), 160), ((226, 150, 30), 150))): d.rectangle([i * 128, 930, i * 128 + 127, 1023], fill=c); dr.rectangle([i * 128, 930, i * 128 + 127, 1023], fill=q)
    col.save(OUT + 'interior_col.webp', quality=90, method=6); save_nrm(normal_from_height(hgt.filter(ImageFilter.GaussianBlur(.6)), 1.5), 'interior_nrm.jpg'); rgh.resize((512, 512), Image.BILINEAR).save(OUT + 'interior_rgh.webp', quality=82)


def metal(): CP.metal(save_nrm, normal_from_height, OUT, turned=False)


START, SWEEP = 225.0, 270.0                                                  # as the needles of the kit stand and turn


def rev_counter(size=384):
    """yellow face, black figures 0 to 9; inside it once more from 6 to 9 in red, because that is where this engine lives"""
    q = 4; S = size * q; im = Image.new('RGB', (S, S), (244, 190, 22)); d = ImageDraw.Draw(im); c = S / 2; R = S / 2; ink = (22, 20, 18); red = (204, 22, 20); at = lambda v, r: (c + math.cos(math.radians(START - SWEEP * v / 9)) * r * R, c - math.sin(math.radians(START - SWEEP * v / 9)) * r * R)
    for k in range(40): r = R * (1 - k / 40); t = k / 40; d.ellipse([c - r, c - r, c + r, c + r], fill=tuple(clamp(a + (b - a) * t ** .8) for a, b in zip((234, 172, 14), (250, 206, 46))))
    d.arc([c - R * .97, c - R * .97, c + R * .97, c + R * .97], -START + SWEEP * 8.6 / 9, -START + SWEEP, fill=red, width=int(R * .10))
    for k in range(91):
        v = k / 10; big, half = k % 10 == 0, k % 5 == 0; d.line([*at(v, .955), *at(v, .800 if big else .855 if half else .895)], fill=red if v > 8.6 else ink, width=int(R * (.030 if big else .016 if half else .010)))
    for v in range(10): d.text(at(v, .660), str(v), fill=red if v == 9 else ink, font=font(XB, S * .108), anchor='mm')
    d.arc([c - R * .515, c - R * .515, c + R * .515, c + R * .515], -START + SWEEP * 6 / 9, -START + SWEEP, fill=red, width=int(R * .014))
    for k in range(60, 91): v = k / 10; d.line([*at(v, .515), *at(v, .435 if k % 10 == 0 else .470 if k % 5 == 0 else .488)], fill=red, width=int(R * (.022 if k % 10 == 0 else .010)))
    for v in (6, 7, 8, 9): d.text(at(v, .345), str(v), fill=red, font=font(XB, S * .062), anchor='mm')
    h = honcho(int(S * .115), ink + (255,)); im.paste(h, (int(c - R * .36 - h.width / 2), int(c + R * .02 - h.height / 2)), h); d.text((c - R * .02, c + R * .60), 'x1000 rpm', fill=ink, font=font(CB, S * .046), anchor='mm'); d.text((c - R * .02, c + R * .75), 'HONCHO', fill=ink, font=font(XBI, S * .040), anchor='mm'); return im.resize((size, size), Image.LANCZOS)


def dash():
    """dials, warning lamps, heater, notes and labels: places in art/cockpit/kit.py and interior.py"""
    P = CP; s = 1024; col = Image.new('RGB', (s, s), (20, 20, 22)); ink = (240, 238, 228); amber = (250, 190, 60)
    def at(im, box): col.paste(im.resize((box[2] - box[0], box[3] - box[1]), Image.LANCZOS), box[:2])
    col.paste(rev_counter(), (0, 0)); col.paste(P.face(384, 240, 20, 1, labels=['0', '', '40', '', '80', '', '120', '', '160', '', '200', '', '240'], unit='km/h', numsize=.120, ink=ink, ground=(14, 14, 15), fnt=P.CB, ring=False), (384, 0))
    # water: C to H, with a small thermometer
    im = P.face(256, 4, 1, 3, labels=['C', '', '', '', 'H'], numsize=.165, ink=ink, ground=(14, 14, 15), fnt=P.CB, ring=False, zone=[(3.4, 4, (206, 40, 30))]); d = ImageDraw.Draw(im); d.rounded_rectangle([124, 168, 132, 196], radius=4, fill=ink); d.ellipse([119, 190, 137, 208], fill=(214, 60, 44)); [d.line([136, y, 142, y], fill=ink, width=2) for y in (172, 179, 186)]; col.paste(im, (768, 0))
    # knob: six gears and one back
    im = Image.new('RGB', (768, 768), (150, 146, 142)); d = ImageDraw.Draw(im); w = (24, 24, 26); [d.line([x, 250, x, 518], fill=w, width=24) for x in (170, 312, 454)]; d.line([170, 384, 598, 384], fill=w, width=24); d.line([598, 384, 598, 518], fill=w, width=24); [d.text((x, y), t, fill=(190, 24, 22) if t == 'R' else w, font=font(XB, 128), anchor='mm') for x, y, t in ((170, 168, '1'), (312, 168, '3'), (454, 168, '5'), (170, 606, '2'), (312, 606, '4'), (454, 606, '6'), (598, 606, 'R'))]; at(im, (768, 256, 1024, 512))
    # sticker of the club on the windscreen
    im = Image.new('RGB', (768, 768), (20, 20, 22)); d = ImageDraw.Draw(im); d.ellipse([6, 6, 761, 761], fill=(236, 232, 218)); d.ellipse([36, 36, 731, 731], outline=(176, 28, 26), width=18); d.text((384, 210), 'POLITE', fill=(176, 28, 26), font=font(XB, 138), anchor='mm'); d.text((384, 384), 'DRIVERS', fill=(30, 30, 34), font=font(XB, 138), anchor='mm'); d.text((384, 552), 'CLUB', fill=(176, 28, 26), font=font(XB, 138), anchor='mm'); at(im, (256, 384, 512, 640))
    im = Image.new('RGB', (768, 768), (232, 226, 206)); d = ImageDraw.Draw(im); h = honcho(560, K); im.paste(h, (104, 104), h); at(im, (0, 384, 256, 640))      # not looked at by anything yet
    # warning lamps, drawn twice as wide as the picture is: turn left, oil, battery, brake, full beam, turn right
    k = 4; im = Image.new('RGB', (512 * k, 64 * k), (15, 15, 16)); d = ImageDraw.Draw(im); L = k; o = lambda x, y, r, **q: d.ellipse([x - r * L, y - r * L, x + r * L, y + r * L], **q); wd = 3 * L
    for i, c in enumerate(((44, 168, 78), (206, 40, 30), (206, 40, 30), (206, 40, 30), (52, 104, 214), (44, 168, 78))):
        x = (42 + 85.6 * i) * L; y = 32 * L; d.rounded_rectangle([x - 34 * L, 8 * L, x + 34 * L, 56 * L], radius=7 * L, fill=P.mul(c, .22)); e = P.mul(c, .95)
        if i in (0, 5): m = -1 if i == 0 else 1; d.polygon([(x + m * 20 * L, y), (x + m * 2 * L, y - 15 * L), (x + m * 2 * L, y - 6 * L), (x - m * 18 * L, y - 6 * L), (x - m * 18 * L, y + 6 * L), (x + m * 2 * L, y + 6 * L), (x + m * 2 * L, y + 15 * L)], fill=e)
        elif i == 1: d.polygon([(x - 18 * L, y - 2 * L), (x + 8 * L, y - 2 * L), (x + 20 * L, y - 10 * L), (x + 12 * L, y + 11 * L), (x - 14 * L, y + 11 * L)], outline=e, width=wd); d.line([x - 8 * L, y - 2 * L, x - 8 * L, y - 9 * L], fill=e, width=wd)
        elif i == 2: d.rectangle([x - 18 * L, y - 8 * L, x + 18 * L, y + 12 * L], outline=e, width=wd); d.line([x - 12 * L, y + 2 * L, x - 4 * L, y + 2 * L], fill=e, width=wd); d.line([x + 4 * L, y + 2 * L, x + 12 * L, y + 2 * L], fill=e, width=wd); d.line([x + 8 * L, y - 2 * L, x + 8 * L, y + 6 * L], fill=e, width=wd)
        elif i == 3: o(x, y, 13, outline=e, width=wd); d.text((x, y), '!', fill=e, font=font(CB, 22 * L), anchor='mm'); d.arc([x - 20 * L, y - 20 * L, x + 20 * L, y + 20 * L], 140, 220, fill=e, width=wd); d.arc([x - 20 * L, y - 20 * L, x + 20 * L, y + 20 * L], -40, 40, fill=e, width=wd)
        else: d.chord([x - 6 * L, y - 13 * L, x + 22 * L, y + 13 * L], 90, 270, outline=e, width=wd); [d.line([x - 20 * L, y + j * 6 * L, x - 6 * L, y + j * 6 * L], fill=e, width=wd) for j in (-1, 0, 1)]
    at(im, (512, 384, 768, 448))
    im = Image.new('RGB', (1792, 256), (20, 20, 22)); d = ImageDraw.Draw(im); d.text((896, 128), 'C I T I Z E N', fill=(214, 40, 34), font=font(XBI, 190), anchor='mm'); at(im, (512, 448, 768, 512))
    # stage clock: distance above, time below, amber on black
    im = Image.new('RGB', (1536, 768), (12, 12, 13)); d = ImageDraw.Draw(im); off = (38, 28, 16); f = font(CB, 74); d.text((60, 118), 'STAGE', fill=(200, 198, 190), font=f, anchor='lm'); d.text((60, 218), 'km', fill=(200, 198, 190), font=f, anchor='lm'); P.segments(d, 420, 60, 1040, 290, '05.42', amber, off); d.line([50, 392, 1486, 392], fill=(50, 50, 54), width=6); d.text((60, 520), 'TIME', fill=(200, 198, 190), font=f, anchor='lm'); d.text((60, 620), 'min', fill=(200, 198, 190), font=f, anchor='lm'); P.segments(d, 420, 440, 1040, 270, '03.18', (250, 96, 44), off); at(im, (512, 512, 1024, 768))
    # heater: cold to warm, one slot, a fan
    im = Image.new('RGB', (1536, 276), (24, 24, 26)); d = ImageDraw.Draw(im)
    for x in range(330, 900): f_ = (x - 330) / 570; d.line([x, 138 - 14 - 26 * f_, x, 138 + 14 + 26 * f_], fill=(int(44 + 176 * f_), int(96 - 50 * f_), int(214 - 176 * f_)))
    d.text((165, 138), 'COLD', fill=(130, 176, 236), font=font(CB, 104), anchor='mm'); d.text((1052, 138), 'COSY', fill=(236, 124, 90), font=font(CB, 104), anchor='mm'); d.line([1210, 40, 1210, 236], fill=(70, 70, 74), width=6)
    for k in range(4): a = math.radians(45 + 90 * k); d.pieslice([1370 + 46 * math.cos(a) - 52, 138 + 46 * math.sin(a) - 52, 1370 + 46 * math.cos(a) + 52, 138 + 46 * math.sin(a) + 52], 45 + 90 * k - 20, 45 + 90 * k + 160, fill=ink)
    at(im, (0, 640, 512, 704))
    col.paste(P.engraved((384, 128), [('HONCHO CITIZEN', .5, .27, .20, P.CB), ('1.6      8,600 rpm', .5, .54, .17, P.CS), ('KIND TO ITS NEIGHBOURS', .5, .79, .115, P.CM)], ground=(172, 172, 172), ink=(20, 20, 22)), (384, 768)); at(P.tape_label((580, 128), ['THANK YOU FOR NOT SHOUTING'], [(168, 26, 26)], k=.56), (0, 832, 384, 960))
    im = Image.new('RGB', (512, 512), (186, 26, 24)); d = ImageDraw.Draw(im); d.ellipse([20, 20, 491, 491], outline=(240, 236, 226), width=16); d.text((256, 210), 'START', fill=(248, 246, 240), font=font(XB, 122), anchor='mm'); d.text((256, 330), 'please', fill=(248, 246, 240), font=font('FiraSans-MediumItalic.ttf', 92), anchor='mm'); at(im, (512, 896, 640, 1024))
    im = Image.new('RGB', (768, 768), (178, 24, 24)); h = honcho(520, (248, 246, 240, 255)); im.paste(h, (124, 124), h); ImageDraw.Draw(im).ellipse([18, 18, 749, 749], outline=(120, 14, 14), width=14); at(im, (768, 768, 1024, 1024)); d = ImageDraw.Draw(col)
    for i, c in enumerate(((13, 13, 14), P.CREAM, (210, 30, 24), (242, 112, 24), (238, 238, 232), (92, 92, 96), (28, 28, 30), (40, 150, 70))): d.rectangle([i * 64, 960, i * 64 + 63, 1023], fill=c)
    col.save(OUT + 'dash_col.webp', quality=92, method=6); Image.new('L', (64, 64), 140).save(OUT + 'dash_rgh.webp', quality=88)


def suit():
    """overalls in a clean light grey; the four plain fields are where interior.py looks"""
    s = 512; im = Image.new('RGB', (s, s), (204, 202, 196)); d = ImageDraw.Draw(im); d.rectangle([256, 384, 383, 511], fill=(32, 31, 33)); d.rectangle([384, 384, 511, 511], fill=(176, 28, 28)); d.rectangle([256, 256, 511, 383], fill=(232, 230, 222)); n = cloud(s, s, (60, 16, 3), 9).point([222 + v * 33 // 255 for v in range(256)]); im = ImageChops.multiply(im, gray(n)); im.save(OUT + 'suit_col.webp', quality=88, method=6)
    h = Image.new('L', (s, s), 128); dh = ImageDraw.Draw(h); [dh.line([0, k, s, k + 14], fill=108, width=3) for k in range(0, s, 46)]; h = ImageChops.add(h, cloud(s, s, (9, 3), 13).point([v // 8 for v in range(256)])); save_nrm(normal_from_height(h.filter(ImageFilter.GaussianBlur(1.0)), 1.4), 'suit_nrm.jpg'); Image.new('L', (64, 64), 226).save(OUT + 'suit_rgh.webp', quality=80)


def materials_json():
    t = lambda **k: k; plain = lambda base, rough, metallic=0.0, coat=0.0, **k: dict(base=list(base), roughness=rough, metallic=metallic, clearcoat=coat, **k)
    M = {
        'paint': plain((0.8, 0.8, 0.8), 0.32, 0.0, 1.0, raised=True, textures=t(mask='livery_mask.png', decals='livery_decals.webp', normal='paint_nrm.jpg'), note='base = mask.r*primary + mask.g*secondary + mask.b*accent, then decals over by alpha'),
        'trim': plain((0.014, 0.014, 0.016), 0.48, note='black plastic and rubber'), 'metal_bright': plain((0.80, 0.80, 0.82), 0.25, 1.0, textures=t(color='metal_col.webp', normal='metal_nrm.jpg', roughness='metal_rgh.webp')), 'metal_dark': plain((0.104, 0.106, 0.113), 0.40, 1.0),
        'rim': plain((0.73, 0.71, 0.67), 0.29, 0.0, 0.53, road=[.460, .471, .495, .307, .66], note='wheels in warm white, painted: no metal'), 'caliper': plain((0.51, 0.015, 0.012), 0.33, 0.0, 0.45, note='red calipers and hub caps'), 'tyre': plain((1, 1, 1), 0.85, textures=t(color='tyre_col.webp', normal='tyre_nrm.jpg', roughness='tyre_rgh.webp')), 'disc': plain((0.42, 0.40, 0.38), 0.35, 1.0),
        'glass': plain((0.74, 0.82, 0.80), 0.0, opacity=0.22, note='thin tinted glass, double sided'), 'lamp_glass': plain((0.96, 0.96, 0.96), 0.02, opacity=0.13, note='lamp lenses and the clear plastic of the mud flaps'), 'mirror': plain((0.9, 0.9, 0.9), 0.02, 1.0), 'lamp_reflector': plain((0.93, 0.93, 0.93), 0.06, 1.0), 'mesh': plain((1, 1, 1), 0.6, textures=t(color='mesh_col.png'), note='alpha tested, uv = metres x 40'),
        'lamp_head': plain((.963, .968, .925), .175, emissive=[1.0, 0.92, 0.78]), 'lamp_drive': plain((1.0, 0.95, 0.84), 0.2, emissive=[1.0, 0.92, 0.76]), 'lamp_tail': plain((0.21, 0.004, 0.010), 0.21, 0.0, 0.68, emissive=[1.0, 0.03, 0.02]), 'lamp_brake': plain((0.43, 0.009, 0.005), 0.18, 0.0, 0.7, emissive=[1.0, 0.04, 0.02]),
        'lamp_reverse': plain((0.60, 0.60, 0.59), 0.30, 0.0, 0.4, emissive=[1.0, 1.0, 0.95]), 'lamp_indicator': plain((0.80, 0.21, 0.008), 0.19, 0.0, 0.6, emissive=[1.0, 0.45, 0.02]),
        'interior': plain((1, 1, 1), 0.6, textures=t(color='interior_col.webp', normal='interior_nrm.jpg', roughness='interior_rgh.webp')), 'dash': plain((1, 1, 1), 0.7, textures=t(color='dash_col.webp', roughness='dash_rgh.webp')), 'harness': plain((0.020, 0.020, 0.024), 0.85), 'cage': plain((0.71, 0.69, 0.66), 0.36, 0.0, 0.35),
        'suit': plain((1, 1, 1), 0.88, textures=t(color='suit_col.webp', normal='suit_nrm.jpg', roughness='suit_rgh.webp')), 'helmet': plain((0.82, 0.81, 0.77), 0.25, 0.0, 0.8), 'visor': plain((0.01, 0.01, 0.012), 0.03, 0.0, 1.0, opacity=0.8), 'plate': plain((1, 1, 1), 0.42, textures=t(color='plate_col.webp')), 'lplate': plain((1, 1, 1), 0.55, textures=t(color='lplate_col.webp'), note='learner plates and their tape: no lacquer'),
        'flap': plain((0.022, 0.022, 0.023), 0.75), 'underbody': plain((0.026, 0.026, 0.027), 0.80)}
    turn = round(-1.5 * math.pi, 6); M['needles'] = {'needle_rpm': dict(zero_angle=0.0, full_angle=turn, zero_value=0, full_value=9000, unit='rpm', axis='local Z'), 'needle_speed': dict(zero_angle=0.0, full_angle=turn, zero_value=0, full_value=240, unit='km/h', axis='local Z')}; json.dump(M, open(OUT + 'materials.json', 'w'), indent=1)


def preview(colours=('#f1efe6', '#c3221f', '#23242a'), number='86'):
    """the finished paint with a number on it as plain bytes, for tools/shape_np.py --atlas"""
    q = 2048; c = [tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) for h in colours]; m = Image.open(OUT + 'livery_mask.png').convert('RGB').resize((q, q), Image.LANCZOS).split(); im = Image.new('RGB', (q, q), c[0]); [im.paste(c[k], (0, 0), m[k]) for k in (1, 2)]; d = Image.open(OUT + 'livery_decals.webp').convert('RGBA').resize((q, q), Image.LANCZOS); im.paste(d, (0, 0), d); g = Image.open(OUT + 'digits.png').getchannel('A'); w = g.width / 10
    for p in json.load(open(OUT + 'number.json')): t = Image.new('L', (int(2 * w), g.height)); [t.paste(g.crop((int(int(n) * w), 0, int(int(n) * w + w), g.height)), (int(i * w), 0)) for i, n in enumerate(number)]; t = t.resize((int(p['width'] * q), int(p['height'] * q)), Image.LANCZOS).rotate(math.degrees(p['angle']), expand=True); im.paste((12, 12, 14), (int(p['u'] * q - t.width / 2), int((1 - p['v']) * q - t.height / 2)), t)
    os.makedirs(HERE + '/work', exist_ok=True); open(HERE + '/work/atlas.rgb', 'wb').write(im.tobytes())


ALL = dict(json=materials_json, digits=digits, mask=livery_mask, decals=livery_decals, paint_nrm=paint_nrm, tyre=tyre, plate=plate, lplate=lplate, mesh=mesh, interior=interior, metal=metal, dash=dash, suit=suit, preview=preview)
if __name__ == '__main__':
    for k, fn in ALL.items():
        if not sys.argv[1:] or k in sys.argv[1:]: fn(); print('ok', k, flush=True)
