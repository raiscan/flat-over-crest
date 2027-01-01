"""Paint every picture of the Teatime with PIL (plain python3). Tyres, metal, overalls, learner plate, mesh and numbers are the Citizen's own files, byte for byte. Usage: python3 textures.py [name ...]"""
import os, sys, math, json, random, shutil
HERE = os.environ.get('FOC_CAR') or os.path.dirname(os.path.abspath(__file__))       # the painter of another workshop may borrow what is here (../shell/pictures.py)
sys.path.insert(0, HERE); sys.path.insert(1, os.path.join(HERE, '..', 'cockpit'))
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops, ImageMath, ImageOps
import layout as LY
import paint as CP

OUT = HERE + '/out/tex/'; os.makedirs(OUT, exist_ok=True)
FD = '/usr/share/fonts/TTF/'
XBI, XB, CB, CBI, MED = 'FiraSans-ExtraBoldItalic.ttf', 'FiraSans-ExtraBold.ttf', 'FiraSansCondensed-Bold.ttf', 'FiraSansCondensed-ExtraBoldItalic.ttf', 'FiraSans-Medium.ttf'
N = 4096
PPM = N * LY.S                                                             # pixels to the metre
W, K, RED = (247, 246, 241, 255), (20, 20, 23, 255), (190, 32, 28, 255)
SHARED = HERE + '/../../assets/car/citizen/tex/'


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
    F = dict(R=LY.uv_right, L=LY.uv_left, T=LY.uv_top, F=LY.uv_front, B=LY.uv_rear, H=getattr(LY, 'uv_half', None)); TURN = dict(R=0, L=0, F=-90, B=-90, T=-90, H=-90)      # on the roof: to be read from behind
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


R_, L_, T_, F_, B_ = (Chart(k) for k in 'RLTFB')

# The livery: slabs of red, dark grey and black on white, all cut at one slant. They begin behind the front wheel as thin strokes and grow towards the tail.
LEAN = 0.62                                                                  # how far an edge runs forward for every metre it climbs
RED_, DARK, GREY = (0, 255, 0), (0, 0, 255), (26, 0, 229)                   # shares of the three colours of the car
SLABS = [(0.755, 0.700, RED_), (0.655, 0.560, GREY), (-0.130, -0.235, GREY), (-0.285, -0.485, RED_), (-0.535, -0.665, GREY), (-0.715, -0.985, RED_), (-1.030, -9.0, DARK)]      # front and rear edge at the height of the door handles' feet, z 0.60
PLATE_AT, PLATE_WH = (0.205, 0.574), (0.480, 0.340)                          # boards on both doors
ROOF_AT, ROOF_WH = (0.0, -0.500), (0.580, 0.410)


def shift(x):
    """on the top of the car: how far forward an edge has come where it crosses this distance from the middle. Shoulder, window sill and edge of the roof join on"""
    x = abs(x); return LEAN * (0.352 if x > 0.740 else 0.684 + (0.545 - x) if x < 0.545 else 0.352 + (0.684 - 0.352) * (0.740 - x) / 0.195)


def livery_mask():
    A, B = (255, 0, 0), DARK; im = Image.new('RGB', (N, N), A); e = lambda y0, z: y0 + LEAN * (z - 0.60)
    side = [([(e(a, 0.10), 0.10), (e(a, 1.40), 1.40), (e(b, 1.40), 1.40), (e(b, 0.10), 0.10)], c) for a, b, c in SLABS]
    for ch in (R_, L_): ch.zone(im, ((-2.12, 0.155), (2.12, 1.37)), side, A)
    B_.zone(im, ((-0.95, 0.155), (0.95, 1.30)), [([(-0.95, 0.10), (-0.95, 1.30), (0.95, 1.30), (0.95, 0.10)], B)], A)
    xs = [k / 40 * 0.97 for k in range(-40, 41)]                             # the two thin strokes in front end at the shoulder, the others run over the roof
    top = [([(x, a + shift(x)) for x in xs] + [(x, b + shift(x)) for x in xs[::-1]], c) for a, b, c in SLABS[2:]]
    T_.zone(im, ((-0.97, -2.12), (0.97, 1.60)), top, A)
    X, R = 0.560, 0.030; q = [k / 60 * X for k in range(-60, 61)]; cut = lambda x: R - math.sqrt(max(0.0, R * R - max(0.0, abs(x) - X + R) ** 2)); T_.zone(im, ((-0.60, -1.96), (0.60, -1.50)), [([(x, -1.738 + 0.130 * abs(x / 0.6) ** 2.3 - cut(x)) for x in q] + [(x, -1.928 + 0.140 * abs(x / 0.6) ** 2.3 + cut(x)) for x in q[::-1]], RED_)], B)          # the blade that pops up is red
    # The long, narrow piping on the bonnet follows its two raised folds.
    piping = []
    for s in (-1, 1):
        for off, width, colour in ((0, .055, RED_), (.071, .020, DARK)):
            piping.append(([(s * (x + off + d), y) for x, y, d in
                            ((.478, 1.118, 0), (.352, 1.867, 0), (.352, 1.867, width * .51), (.478, 1.118, width))], colour))
    T_.zone(im, ((-.61, 1.09), (.61, 1.899)), piping, A)
    d = ImageDraw.Draw(im)
    for k, c in ((1, A), (2, RED_), (3, B)): x, y = LY.SW[k][0] * N, (1 - LY.SW[k][1]) * N; d.rectangle([x - 70, y - 70, x + 70, y + 70], fill=c)
    ramp = [tuple(round(p + (q - p) * k / 12) for p, q in zip(a, b)) for i, a in enumerate((A, RED_, GREY, B)) for b in (A, RED_, GREY, B)[i + 1:] for k in range(13)]; pal = Image.new('P', (1, 1)); ramp = list(dict.fromkeys(ramp)); pal.putpalette(sum(ramp, ()) + ramp[0] * (256 - len(ramp)))
    im.quantize(palette=pal, dither=0).save(OUT + 'livery_mask.png', optimize=True)          # four colours and the steps between them: a third of the bytes


# ------------------------------------------------------------------ signs and stickers, all of our own invention
def spline(pts, m=10):
    n = len(pts); P = []
    for i in range(n - 1):
        a, b, c, e = pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(n - 1, i + 2)]
        for k in range(m): t = k / m; P.append(tuple(.5 * (2 * q2 + (r - p) * t + (2 * p - 5 * q2 + 4 * r - u) * t * t + (3 * q2 - p - 3 * r + u) * t ** 3) for p, q2, r, u in zip(a, b, c, e)))
    return P + [pts[-1]]


def goat(s, col):
    """the badge of Hollbach: a billy goat in profile (layout.py), looking right"""
    q = 4; S = s * q; im = Image.new('RGBA', (S, S), tuple(col[:3]) + (0,)); d = ImageDraw.Draw(im); at = lambda p: (S / 2 + (p[0] + .06) * S * .62, S / 2 - p[1] * S * .62)
    for pts, w0, w1 in LY.GOAT_HORNS:
        P = spline(pts); n = len(P)
        for i, p in enumerate(P): w = (w0 + (w1 - w0) * (i / (n - 1)) ** 1.3) / 2 * S * .62; x, y = at(p); d.ellipse([x - w, y - w, x + w, y + w], fill=col)
    d.polygon([at(p) for p in LY.GOAT_HEAD], fill=col); return im.resize((s, s), Image.LANCZOS)


def kettle(s):
    """round sticker: a red kettle with a curl of steam, and what it is about"""
    q = 3; S = s * q; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); u = S / 100; ink = (30, 30, 36, 255); red = (200, 38, 32, 255); o = lambda x, y, a, b, **k: d.ellipse([(x - a) * u, (y - b) * u, (x + a) * u, (y + b) * u], **k); P = lambda p: [(x * u, y * u) for x, y in p]
    o(50, 50, 49, 49, fill=(250, 246, 232, 255)); o(50, 50, 46.5, 46.5, outline=(52, 92, 160, 255), width=int(2.2 * u))
    d.polygon(P([(66, 43), (84, 27), (88, 31), (71, 55)]), fill=red); d.arc([32 * u, 12 * u, 66 * u, 50 * u], 190, 350, fill=ink, width=int(4.4 * u))          # spout, handle
    d.polygon(P([(30, 58), (33, 42), (41, 34), (57, 34), (65, 42), (68, 58)]), fill=red); o(49, 45, 17.5, 13, fill=red); d.rounded_rectangle([28 * u, 55 * u, 70 * u, 60 * u], radius=2 * u, fill=ink); d.rounded_rectangle([40 * u, 31 * u, 58 * u, 34.5 * u], radius=1.5 * u, fill=ink); o(49, 28.5, 3, 3, fill=ink); o(41, 43, 3.4, 5.5, fill=(240, 150, 140, 255))
    for x, y in ((86, 22), (80, 17)): d.line(P(spline([(x, y), (x + 2.5, y - 3.5), (x - 1, y - 7), (x + 1.5, y - 11)])), fill=(120, 130, 150, 255), width=int(1.8 * u), joint='curve')
    t = fit(text_img("KETTLE'S", 120, (30, 30, 36, 255), XB), w=56 * u); mid(im, t, 50 * u, 69.5 * u); t = fit(text_img('ON', 120, (200, 38, 32, 255), XB), h=t.height * 1.02); mid(im, t, 50 * u, 82 * u)
    m = Image.new('L', (S, S), 0); ImageDraw.Draw(m).ellipse([1 * u, 1 * u, 99 * u, 99 * u], fill=255); im.putalpha(ImageChops.multiply(im.getchannel('A'), m)); return im.resize((s, s), Image.LANCZOS)


def sign(txt, h, fg, bg, fnt=CBI, pad=0.36, border=None):
    t = text_img(txt, h, fg, fnt); p = int(h * pad); im = Image.new('RGBA', (t.width + 2 * p, t.height + 2 * p), bg)
    if border: ImageDraw.Draw(im).rectangle([0, 0, im.width - 1, im.height - 1], outline=border, width=max(2, int(h * 0.07)))
    im.alpha_composite(t, (p, p)); return im


# The same drawing goes on the print at 4096 and on the relief at 2048.
# All dimensions here are in metres on a panel, including the widths of lines.
def coachline(im, chart, points, width, colour):
    k = im.width / N
    p = [(x * k, y * k) for x, y in (chart.pt(*v) for v in points)]
    ImageDraw.Draw(im).line(p, fill=colour, width=max(1, round(width * PPM * k)), joint='curve')


def joint(im, chart, points, gap=.005):
    """The rolled edge catches a thread of light beside a dark shut line."""
    if im.mode == 'L':
        coachline(im, chart, points, gap + .005, 146)
        coachline(im, chart, points, gap, 76)
    else:
        coachline(im, chart, points, gap + .004, (246, 241, 225, 78))
        coachline(im, chart, points, gap, (23, 21, 19, 177))


def fasteners(im, chart, points, diameter=.021):
    """Flush slotted quarter turns, down to the dark recess around the washer."""
    k = im.width / N
    d = ImageDraw.Draw(im)
    for i, p in enumerate(points):
        x, y = [a * k for a in chart.pt(*p)]
        r = .5 * diameter * PPM * k
        def disc(q, colour):
            a = q * r
            d.ellipse((x-a, y-a, x+a, y+a), fill=colour)
        if im.mode == 'L':
            disc(1.17, 87)
            disc(.84, 163)
        else:
            disc(1.16, (28, 28, 30, 211))
            disc(.89, (148, 146, 143, 255))
            disc(.61, (232, 228, 213, 255))
            a = .5 + i * 1.3
            u, v = .47 * r * math.cos(a), .47 * r * math.sin(a)
            d.line((x-u, y-v, x+u, y+v), fill=K, width=max(1, round(.22 * r)))


def louvres(im, chart, at, width, count, pitch=.028, rake=0):
    """Pressed slots. The lip is part of the panel and keeps its colour."""
    a, b = at
    for i in range(count):
        z = (i - (count - 1) * .5) * pitch
        x = a + z * rake
        w = width / 2 - .012
        path = [(x-w-.012, b+z-.005), (x-w, b+z), (x+w, b+z), (x+w+.012, b+z-.005)]
        coachline(im, chart, [(p, q+.006) for p, q in path], .009, 161 if im.mode == 'L' else (249, 245, 227, 113))
        coachline(im, chart, path, .011, 65 if im.mode == 'L' else (17, 19, 22, 225))


def presswork(draw, s=2048):
    """Only the metal itself dents the paint. A plain car still has the
    shut lines and pressed slots, without the outline of a removed sticker."""
    h = Image.new('L', (s, s), 128)
    draw(h)
    return normal_from_height(h.filter(ImageFilter.GaussianBlur(.7)), 1.0)


def enamel(words, ground, ink, face=XB):
    """A screwed-on plate with a rolled rim, in the proportions of its lettering."""
    t = text_img(words, 100, ink, face, track=9)
    w, h = t.width + 178, t.height + 66
    p = Image.new('RGBA', (w, h))
    d = ImageDraw.Draw(p)
    d.rounded_rectangle((0, 0, w-1, h-1), 19, ground, ink, width=6)
    mid(p, t, w/2, h/2)
    for x in (38, w-38):
        d.ellipse((x-9, h/2-9, x+9, h/2+9), (210, 208, 202), ink, width=3)
        d.line((x-5, h/2+4, x+5, h/2-4), fill=K, width=3)
    return p


def save_presswork(draw):
    presswork(draw).save(OUT + 'paint_nrm.jpg', quality=88, subsampling=0, optimize=True)


def door_board():
    """empty in the middle: the game prints the number"""
    w, h = int(PLATE_WH[0] * PPM * 2), int(PLATE_WH[1] * PPM * 2); im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im); b = int(h * .138); r = 22
    d.rounded_rectangle([0, 0, w - 1, h - 1], radius=r, fill=(248, 248, 245, 255), outline=K, width=6); d.rounded_rectangle([0, 0, w - 1, b], radius=r, fill=K); d.rectangle([0, b - r, w - 1, b], fill=K); d.rounded_rectangle([0, h - 1 - b, w - 1, h - 1], radius=r, fill=K); d.rectangle([0, h - 1 - b, w - 1, h - 1 - b + r], fill=K)
    mid(im, fit(text_img('THE GLENS CUP', 60, W, CB, track=8), h=b * .50), w / 2, b * .52); mid(im, fit(text_img('BRISK & SONS TEA', 60, (250, 204, 60, 255), XBI), h=b * .50), w / 2, h - b * .50); return im


def panelwork(im):
    for ch in (R_, L_):
        joint(im, ch, [(.785, .901), (.785, .289), (.767, .262), (-.249, .262),
                        (-.273, .282), (-.385, .56), (-.430, .80), (-.430, .902)])
        # The front quarters are fastened round the lip of the arch.
        fasteners(im, ch, [(1.235 + .453 * math.cos(t), .325 + .453 * math.sin(t))
                           for t in (2.68, 2.37, 2.06, 1.75, 1.44, 1.13, .82)], .019)
        fasteners(im, ch, [(y, .252) for y in (-.695, -.39, .47, .695)], .022)
    fasteners(im, F_, [(s * x, .546) for s in (-1, 1) for x in (.370, .614)])
    for s in (-1, 1):
        fasteners(im, T_, [(s * x, y) for x, y in ((.404, 1.209), (.178, 1.209), (.157, 1.45), (.354, 1.45))], .016)


def works_print(im):
    panelwork(im)
    # Give the low nose a clear read even without the removable lamp pods.
    T_.paste(im, text_img('HOLLBACH', 150, K, XBI, track=7), 0, 1.657, w=.604, rot=180)
    T_.paste(im, text_img('COMPETITION', 100, RED, CB, track=35), 0, 1.530, w=.404, rot=180)
    T_.paste(im, goat(280, K), 0, 1.332, w=.153, rot=180)
    for ch in (R_, L_):
        for a, name, ink, ground in ((.237, 'BRAEHEAD', K, (249, 194, 52, 255)),
                                      (-.014, 'TARN', W, RED), (-.615, 'TORVANE', W, K)):
            ch.paste(im, sign(name, 90, ink, ground, XBI, .22), a, .339, h=.049)
        ch.paste(im, text_img('HOLLBACH', 130, W, XBI, stroke=6, stroke_fill=K),
                 -1.654, .690, w=.298)
        ch.paste(im, sign('V6', 90, W, RED, XB, .18), .664, .740, w=.085)
    B_.paste(im, enamel('BRISK & SONS', K, W, CBI), .440, .479, w=.244)
    T_.paste(im, text_img('TWO SUGARS', 100, W, XBI, track=12), 0, -1.827, w=.520)


def livery_decals():
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0)); d = ImageDraw.Draw(im); board = door_board(); pot = kettle(400)
    for ch in (R_, L_):
        ch.paste(im, board, *PLATE_AT, w=PLATE_WH[0]); ch.paste(im, text_img('MILK FIRST? NEVER.', 90, K, CBI), 0.205, 0.7990, h=0.0340); ch.paste(im, pot, -0.590, 0.600, w=0.168, rot=(-5 if ch is R_ else 5))
    works_print(im)
    # roof: board for the number
    w, h = int(ROOF_WH[0] * PPM), int(ROOF_WH[1] * PPM); b = Image.new('RGBA', (w, h), (0, 0, 0, 0)); ImageDraw.Draw(b).rounded_rectangle([0, 0, w - 1, h - 1], radius=16, fill=(248, 248, 245, 255), outline=K, width=5); T_.paste(im, b, *ROOF_AT)
    F_.paste(im, sign('TWO SUGARS', 60, W, (24, 24, 27, 255), XBI), 0.480, 0.5200, h=0.0350); F_.paste(im, sign('KESTREL LAMPS', 60, K, (250, 205, 40, 255), CBI), -0.480, 0.5200, h=0.0350)
    x, y = LY.INK[0] * N, (1 - LY.INK[1]) * N
    for k in range(-1, 2): d.rectangle([x + k * 44 - 5, y - 34, x + k * 44 + 5, y + 34], fill=(20, 18, 17, 255))
    im.save(OUT + 'livery_decals.webp', quality=88, alpha_quality=82, method=4)


def number():
    """where the game prints the number of the car"""
    S = LY.S; ink = [0.012, 0.012, 0.014]; places = [dict(name=n, u=round(uv[0], 5), v=round(uv[1], 5), width=round(0.330 * S, 5), height=round(0.206 * S, 5), angle=0.0, color=ink) for n, uv in (('door_right', LY.uv_right(*PLATE_AT)), ('door_left', LY.uv_left(*PLATE_AT)))]
    uv = LY.uv_top(*ROOF_AT); places.append(dict(name='roof', u=round(uv[0], 5), v=round(uv[1], 5), width=round(0.540 * S, 5), height=round(0.380 * S, 5), angle=round(-math.pi / 2, 6), color=ink)); json.dump(places, open(OUT + 'number.json', 'w', newline='\n'), indent=1)


# ------------------------------------------------------------------ height -> normal
def normal_from_height(h, strength=2.0):
    """h: 'L' picture. OpenGL normal map (green up)."""
    h = h.convert('L'); dx = h.filter(ImageFilter.Kernel((3, 3), [-1, 0, 1, -2, 0, 2, -1, 0, 1], scale=2, offset=128)); dy = h.filter(ImageFilter.Kernel((3, 3), [-1, -2, -1, 0, 0, 0, 1, 2, 1], scale=2, offset=128)); k = strength / 255.0 * 2; ev = ImageMath.lambda_eval
    fx = ev(lambda a: (a['float'](a['dx']) - 128) * k, dx=dx); fy = ev(lambda a: (a['float'](a['dy']) - 128) * k, dy=dy); ln = ev(lambda a: (a['fx'] ** 2 + a['fy'] ** 2 + 1) ** 0.5, fx=fx, fy=fy)
    r = ev(lambda a: a['convert']((-a['fx'] / a['ln'] * 0.5 + 0.5) * 255 + .5, 'L'), fx=fx, ln=ln); g = ev(lambda a: a['convert']((a['fy'] / a['ln'] * 0.5 + 0.5) * 255 + .5, 'L'), fy=fy, ln=ln); bl = ev(lambda a: a['convert']((1.0 / a['ln'] * 0.5 + 0.5) * 255 + .5, 'L'), ln=ln); return Image.merge('RGB', (r, g, bl))


def save_nrm(im, name): im.save(OUT + name, quality=dict(paint_nrm=80, interior_nrm=80, tyre_nrm=84).get(name[:-4], 88), subsampling=0 if name != 'interior_nrm.jpg' else 2, optimize=True)


def paint_nrm():
    save_presswork(panelwork)


def shared():
    """pictures that are the same as on the Citizen: copied, so that nobody has to fetch them twice"""
    for f in ('tyre_col.webp', 'tyre_nrm.jpg', 'tyre_rgh.webp', 'metal_col.webp', 'metal_nrm.jpg', 'metal_rgh.webp', 'suit_col.webp', 'suit_nrm.jpg', 'suit_rgh.webp', 'interior_nrm.jpg', 'interior_rgh.webp', 'dash_rgh.webp', 'lplate_col.webp', 'mesh_col.png', 'digits.png'): shutil.copyfile(SHARED + f, OUT + f)


# ------------------------------------------------------------------ plates, and the lid of the biscuit tin
def plate():
    """front plate white, rear plate yellow; below them the lid of the tin"""
    im = Image.new('RGB', (1024, 1024), (236, 236, 232))
    for y0, bg in ((0, (240, 240, 235)), (215, (244, 194, 30))):
        p = Image.new('RGB', (1024, 215), bg); d = ImageDraw.Draw(p); d.rounded_rectangle([7, 7, 1016, 207], radius=18, outline=(16, 16, 16), width=7); t = fit(text_img('FOC 4TEA', 150, (14, 14, 14, 255), CB, track=14), h=136); t = fit(t, w=900) if t.width > 900 else t; p.paste(t, ((1024 - t.width) // 2, (215 - t.height) // 2 - 6), t); d.text((512, 194), 'KETTLE & DAUGHTERS', fill=(30, 30, 30), font=font(CB, 19), anchor='mm'); im.paste(p, (0, y0))
    q = 3; w, h = 640 * q, 435 * q; t = Image.new('RGB', (w, h), (246, 236, 208)); d = ImageDraw.Draw(t); blue = (44, 82, 150); red = (196, 34, 30)
    d.rounded_rectangle([16 * q, 16 * q, w - 16 * q, h - 16 * q], radius=26 * q, outline=blue, width=7 * q); d.rounded_rectangle([30 * q, 30 * q, w - 30 * q, h - 30 * q], radius=18 * q, outline=blue, width=2 * q)
    b = fit(text_img('BISCUITS', 200, red + (255,), XB), w=530 * q); t.paste(b, ((w - b.width) // 2, 62 * q), b); rnd = random.Random(5)
    for k, x in enumerate((150, 320, 490)):
        cx, cy, R = x * q, 292 * q, 74 * q; d.ellipse([cx - R, cy - R + 6 * q, cx + R, cy + R + 6 * q], fill=(150, 98, 46))
        if k == 1: [d.ellipse([cx + math.cos(a * math.tau / 18) * R * .96 - 13 * q, cy + math.sin(a * math.tau / 18) * R * .96 - 13 * q, cx + math.cos(a * math.tau / 18) * R * .96 + 13 * q, cy + math.sin(a * math.tau / 18) * R * .96 + 13 * q], fill=(214, 156, 84)) for a in range(18)]
        d.ellipse([cx - R, cy - R, cx + R, cy + R], fill=(214, 156, 84))
        if k == 1: d.ellipse([cx - 34 * q, cy - 34 * q, cx + 34 * q, cy + 34 * q], fill=(196, 36, 48)); d.ellipse([cx - 22 * q, cy - 24 * q, cx - 6 * q, cy - 10 * q], fill=(236, 130, 130))
        else:
            for i in range(26): a, l = rnd.random() * math.tau, math.sqrt(rnd.random()) * R * .82; x_, y_ = cx + math.cos(a) * l, cy + math.sin(a) * l; k_ = (7 if k == 0 else 3) * q; d.ellipse([x_ - k_, y_ - k_ * .8, x_ + k_, y_ + k_ * .8], fill=(86, 46, 26) if k == 0 else (160, 104, 50))
    im.paste(t.resize((640, 435), Image.LANCZOS), (0, 440)); im.save(OUT + 'plate_col.webp', quality=90, method=6)


# ------------------------------------------------------------------ cabin
EXTRA = dict(pillar=(52, 52, 55), china=(246, 244, 238), biscuit=(214, 160, 92), tea=(120, 54, 14), scarlet=(196, 30, 28), ink=(22, 20, 22), jam=(170, 30, 40), tape=(176, 178, 180), sugar=(250, 249, 246), note=(246, 226, 104), amber=(206, 128, 44), rubber=(26, 26, 27), chalk=(214, 210, 198), grey=(120, 122, 126), blue=(40, 78, 156), gold=(200, 160, 80))


def interior():
    """strips: black vinyl 0-320, dark seat cloth 320-416, black suede 416-512, dark headlining 512-672, glove leather 672-800, dark carpet 800-896, sixteen plain colours, eight plain colours of the kit.
    The relief and the shine are the Citizen's pictures, so the weave lies in the same places"""
    P = CP; s = 1024; vin = (31, 31, 34); col = Image.new('RGB', (s, s), vin); tri = lambda a, p: abs((a + p / 2) % p - p / 2); col.paste(P.hide(vin, 320, 0, .82, 1.18), (0, 0))
    def cloth(x, y):                                                         # woven in fine diagonals, with rows of small points the colour of strong tea
        k = .92 + .16 * (((x + y) // 2) % 4 < 2); c = (196, 116, 40) if (tri(x, 16) + tri(y + 8 * ((x + 8) // 16 % 2), 16)) < 3.2 else (58, 57, 60); return tuple(clamp(v * k) for v in c)
    w = Image.new('RGB', (s, 96)); w.putdata([cloth(x, y) for y in range(96) for x in range(s)]); col.paste(ImageChops.multiply(w, gray(rnd_field(s, 96, 2, 3).point([218 + v * 37 // 255 for v in range(256)]))), (0, 320))
    su = P.pat('suede', 1024, 224); r = su.crop((0, 60, s, 156)); dk = (34, 34, 37); col.paste(ImageOps.colorize(r, P.mul(dk, .70), P.mul(dk, 1.30), dk), (0, 416))
    lin = (74, 74, 78); l2 = su.crop((0, 0, 1024, 160)); pin = Image.new('L', (s, 160), 255); dp = ImageDraw.Draw(pin); [dp.point([x, y, x + 1, y], fill=178) for y in range(0, 160, 8) for x in range((y // 8 % 2) * 4, s, 8)]
    col.paste(ImageChops.multiply(ImageOps.colorize(l2, P.mul(lin, .88), P.mul(lin, 1.08), lin), gray(pin)), (0, 512)); col.paste(P.hide((196, 164, 122), 128, 60, .74, 1.10), (0, 672))
    f = cloud(s, 96, (2.6, 1.8), 8); tone = cloud(s, 96, (70, 24), 9).point([222 + v * 33 // 255 for v in range(256)]); col.paste(ImageChops.multiply(ImageOps.colorize(f, (20, 20, 22), (74, 73, 76), (44, 43, 46)), gray(tone)), (0, 800))
    d = ImageDraw.Draw(col); [d.rectangle([i * 64, 896, i * 64 + 63, 929], fill=c) for i, c in enumerate(EXTRA.values())]
    for i, c in enumerate(((17, 17, 18), (184, 28, 26), (222, 212, 190), (234, 230, 216), (34, 34, 37), (150, 104, 62), (232, 232, 228), (226, 150, 30))): d.rectangle([i * 128, 930, i * 128 + 127, 1023], fill=c)
    col.save(OUT + 'interior_col.webp', quality=90, method=6)


START, SWEEP = 225.0, 270.0                                                  # as the needles of the kit stand and turn


CHINA, INK = (240, 234, 218), (30, 28, 30)


def rev_counter(size=384):
    """white as china, black figures 0 to 9, red from 7.8 on, and the goat"""
    q = 4; S = size * q; im = Image.new('RGB', (S, S), CHINA); d = ImageDraw.Draw(im); c = S / 2; R = S / 2; ink = INK; red = (204, 22, 20); at = lambda v, r: (c + math.cos(math.radians(START - SWEEP * v / 9)) * r * R, c - math.sin(math.radians(START - SWEEP * v / 9)) * r * R)
    for k in range(40): r = R * (1 - k / 40); t = k / 40; d.ellipse([c - r, c - r, c + r, c + r], fill=tuple(clamp(a + (b - a) * t ** .8) for a, b in zip((226, 218, 198), (246, 242, 230))))
    d.arc([c - R * .97, c - R * .97, c + R * .97, c + R * .97], -START + SWEEP * 7.8 / 9, -START + SWEEP, fill=red, width=int(R * .10))
    for k in range(91):
        v = k / 10; big, half = k % 10 == 0, k % 5 == 0; d.line([*at(v, .955), *at(v, .800 if big else .855 if half else .895)], fill=red if v > 7.8 else ink, width=int(R * (.030 if big else .016 if half else .010)))
    for v in range(10): d.text(at(v, .640), str(v), fill=red if v >= 8 else ink, font=font(XB, S * .118), anchor='mm')
    h = goat(int(S * .200), (40, 78, 156, 255)); im.paste(h, (int(c - h.width / 2), int(c - R * .32 - h.height / 2)), h); d.text((c, c + R * .34), 'x1000', fill=ink, font=font(CB, S * .050), anchor='mm'); d.text((c, c + R * .76), 'HOLLBACH', fill=ink, font=font(XBI, S * .042), anchor='mm'); return im.resize((size, size), Image.LANCZOS)


def dash():
    """dials, warning lamps, heater, notes and labels: places in art/cockpit/kit.py and interior.py"""
    P = CP; s = 1024; col = Image.new('RGB', (s, s), (20, 20, 22)); ink = (240, 238, 228); amber = (250, 190, 60)
    def at(im, box): col.paste(im.resize((box[2] - box[0], box[3] - box[1]), Image.LANCZOS), box[:2])
    col.paste(rev_counter(), (0, 0)); col.paste(P.face(384, 240, 20, 1, labels=['0', '', '40', '', '80', '', '120', '', '160', '', '200', '', '240'], unit='km/h', numsize=.120, ink=INK, ground=CHINA, fnt=P.CB, ring=False), (384, 0))
    # water: C to H, with a small thermometer
    im = P.face(256, 4, 1, 3, labels=['C', '', '', '', 'H'], numsize=.165, ink=INK, ground=CHINA, fnt=P.CB, ring=False, zone=[(3.4, 4, (206, 40, 30))]); d = ImageDraw.Draw(im); d.rounded_rectangle([124, 168, 132, 196], radius=4, fill=INK); d.ellipse([119, 190, 137, 208], fill=(214, 60, 44)); [d.line([136, y, 142, y], fill=INK, width=2) for y in (172, 179, 186)]; col.paste(im, (768, 0))
    # knob: six gears and one back
    im = Image.new('RGB', (768, 768), (150, 146, 142)); d = ImageDraw.Draw(im); w = (24, 24, 26); [d.line([x, 250, x, 518], fill=w, width=24) for x in (170, 312, 454)]; d.line([170, 384, 598, 384], fill=w, width=24); d.line([598, 384, 598, 518], fill=w, width=24); [d.text((x, y), t, fill=(190, 24, 22) if t == 'R' else w, font=font(XB, 128), anchor='mm') for x, y, t in ((170, 168, '1'), (312, 168, '3'), (454, 168, '5'), (170, 606, '2'), (312, 606, '4'), (454, 606, '6'), (598, 606, 'R'))]; at(im, (768, 256, 1024, 512))
    # sticker of the club on the windscreen
    im = Image.new('RGB', (768, 768), (20, 20, 22)); d = ImageDraw.Draw(im); d.ellipse([6, 6, 761, 761], fill=(236, 232, 218)); d.ellipse([36, 36, 731, 731], outline=(44, 82, 150), width=18); d.text((384, 210), 'ONE MORE', fill=(44, 82, 150), font=font(XB, 112), anchor='mm'); d.text((384, 390), 'CUP', fill=(176, 28, 26), font=font(XB, 210), anchor='mm'); d.text((384, 566), 'CLUB', fill=(44, 82, 150), font=font(XB, 124), anchor='mm'); at(im, (256, 384, 512, 640))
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
    im = Image.new('RGB', (1792, 256), (20, 20, 22)); d = ImageDraw.Draw(im); d.text((896, 128), 'T E A T I M E', fill=(238, 232, 214), font=font(XBI, 190), anchor='mm'); at(im, (512, 448, 768, 512))
    # stage clock: distance above, time below, amber on black
    im = Image.new('RGB', (1536, 768), (12, 12, 13)); d = ImageDraw.Draw(im); off = (38, 28, 16); f = font(CB, 74); d.text((60, 118), 'STAGE', fill=(200, 198, 190), font=f, anchor='lm'); d.text((60, 218), 'km', fill=(200, 198, 190), font=f, anchor='lm'); P.segments(d, 420, 60, 1040, 290, '05.42', amber, off); d.line([50, 392, 1486, 392], fill=(50, 50, 54), width=6); d.text((60, 520), 'TIME', fill=(200, 198, 190), font=f, anchor='lm'); d.text((60, 620), 'min', fill=(200, 198, 190), font=f, anchor='lm'); P.segments(d, 420, 440, 1040, 270, '03.18', (250, 96, 44), off); at(im, (512, 512, 1024, 768))
    # heater: cold to warm, one slot, a fan
    im = Image.new('RGB', (1536, 276), (24, 24, 26)); d = ImageDraw.Draw(im)
    for x in range(330, 900): f_ = (x - 330) / 570; d.line([x, 138 - 14 - 26 * f_, x, 138 + 14 + 26 * f_], fill=(int(44 + 176 * f_), int(96 - 50 * f_), int(214 - 176 * f_)))
    d.text((165, 138), 'COLD', fill=(130, 176, 236), font=font(CB, 104), anchor='mm'); d.text((1052, 138), 'COSY', fill=(236, 124, 90), font=font(CB, 104), anchor='mm'); d.line([1210, 40, 1210, 236], fill=(70, 70, 74), width=6)
    for k in range(4): a = math.radians(45 + 90 * k); d.pieslice([1370 + 46 * math.cos(a) - 52, 138 + 46 * math.sin(a) - 52, 1370 + 46 * math.cos(a) + 52, 138 + 46 * math.sin(a) + 52], 45 + 90 * k - 20, 45 + 90 * k + 160, fill=ink)
    at(im, (0, 640, 512, 704))
    col.paste(P.engraved((384, 128), [('HOLLBACH TEATIME', .5, .27, .185, P.CB), ('V6      7,800 rpm', .5, .54, .17, P.CS), ('NEVER SPILLS A DROP', .5, .79, .125, P.CM)], ground=(172, 172, 172), ink=(20, 20, 22)), (384, 768)); at(P.tape_label((580, 128), ['MIND THE CUP'], [(44, 82, 150)], k=.56), (0, 832, 384, 960))
    im = Image.new('RGB', (512, 512), (186, 26, 24)); d = ImageDraw.Draw(im); d.ellipse([20, 20, 491, 491], outline=(240, 236, 226), width=16); d.text((256, 210), 'START', fill=(248, 246, 240), font=font(XB, 122), anchor='mm'); d.text((256, 330), 'and stir', fill=(248, 246, 240), font=font('FiraSans-MediumItalic.ttf', 86), anchor='mm'); at(im, (512, 896, 640, 1024))
    d = ImageDraw.Draw(col)
    for i, c in enumerate(((13, 13, 14), P.CREAM, (210, 30, 24), (242, 112, 24), (238, 238, 232), (92, 92, 96), (28, 28, 30), (40, 150, 70))): d.rectangle([i * 64, 960, i * 64 + 63, 1023], fill=c)
    col.save(OUT + 'dash_col.webp', quality=92, method=6)


def materials_json():
    t = lambda **k: k; plain = lambda base, rough, metallic=0.0, coat=0.0, **k: dict(base=list(base), roughness=rough, metallic=metallic, clearcoat=coat, **k)
    M = {
        'paint': plain((0.8, 0.8, 0.8), 0.32, 0.0, 1.0, textures=t(mask='livery_mask.png', decals='livery_decals.webp', normal='paint_nrm.jpg'), note='base = mask.r*primary + mask.g*secondary + mask.b*accent, then decals over by alpha'),
        'trim': plain((0.020, 0.020, 0.021), 0.60, note='black plastic and rubber'), 'metal_bright': plain((0.80, 0.80, 0.82), 0.25, 1.0, textures=t(color='metal_col.webp', normal='metal_nrm.jpg', roughness='metal_rgh.webp')), 'metal_dark': plain((0.085, 0.085, 0.088), 0.52, 1.0),
        'rim': plain((0.62, 0.63, 0.65), 0.28, 0.85, 0.2, note='bright silver'), 'caliper': plain((0.52, 0.018, 0.014), 0.40, 0.0, 0.2, note='red calipers'), 'tyre': plain((1, 1, 1), 0.85, textures=t(color='tyre_col.webp', normal='tyre_nrm.jpg', roughness='tyre_rgh.webp')), 'disc': plain((0.42, 0.40, 0.38), 0.35, 1.0),
        'glass': plain((0.74, 0.82, 0.80), 0.0, opacity=0.22, note='thin tinted glass, double sided'), 'lamp_glass': plain((0.96, 0.96, 0.96), 0.02, opacity=0.13, note='lamp lenses and the clear plastic of the mud flaps'), 'mirror': plain((0.9, 0.9, 0.9), 0.02, 1.0), 'lamp_reflector': plain((0.93, 0.93, 0.93), 0.06, 1.0), 'mesh': plain((1, 1, 1), 0.6, textures=t(color='mesh_col.png'), note='alpha tested, uv = metres x 40'),
        'lamp_head': plain((1.0, 0.95, 0.86), 0.2, emissive=[1.0, 0.92, 0.78]), 'lamp_drive': plain((1.0, 0.95, 0.84), 0.2, emissive=[1.0, 0.92, 0.76]), 'lamp_tail': plain((0.30, 0.008, 0.008), 0.25, 0.0, 0.6, emissive=[1.0, 0.03, 0.02]), 'lamp_brake': plain((0.36, 0.010, 0.008), 0.25, 0.0, 0.6, emissive=[1.0, 0.04, 0.02]),
        'lamp_reverse': plain((0.60, 0.60, 0.59), 0.30, 0.0, 0.4, emissive=[1.0, 1.0, 0.95]), 'lamp_indicator': plain((0.72, 0.26, 0.01), 0.25, 0.0, 0.6, emissive=[1.0, 0.45, 0.02]),
        'interior': plain((1, 1, 1), 0.6, textures=t(color='interior_col.webp', normal='interior_nrm.jpg', roughness='interior_rgh.webp')), 'dash': plain((1, 1, 1), 0.7, textures=t(color='dash_col.webp', roughness='dash_rgh.webp')), 'harness': plain((0.020, 0.020, 0.024), 0.85), 'cage': plain((0.74, 0.73, 0.70), 0.40, 0.0, 0.2),
        'suit': plain((1, 1, 1), 0.88, textures=t(color='suit_col.webp', normal='suit_nrm.jpg', roughness='suit_rgh.webp')), 'helmet': plain((0.82, 0.81, 0.77), 0.25, 0.0, 0.8), 'visor': plain((0.01, 0.01, 0.012), 0.03, 0.0, 1.0, opacity=0.8), 'plate': plain((1, 1, 1), 0.42, textures=t(color='plate_col.webp')), 'lplate': plain((1, 1, 1), 0.55, textures=t(color='lplate_col.webp'), note='learner plates and their tape: no lacquer'),
        'ping': plain((1.0, 0.68, 0.035), 0.45, note='the word under the blade'),
        'flap': plain((0.022, 0.022, 0.023), 0.75), 'underbody': plain((0.026, 0.026, 0.027), 0.80)}
    turn = round(-1.5 * math.pi, 6); M['needles'] = {'needle_rpm': dict(zero_angle=0.0, full_angle=turn, zero_value=0, full_value=9000, unit='rpm', axis='local Z'), 'needle_speed': dict(zero_angle=0.0, full_angle=turn, zero_value=0, full_value=240, unit='km/h', axis='local Z')}; json.dump(M, open(OUT + 'materials.json', 'w', newline='\n'), indent=1)


def preview(colours=('#f1efe6', '#c3221f', '#23242a'), number='86'):
    """the finished paint with a number on it as plain bytes, for tools/shape_np.py --atlas"""
    q = 2048; c = [tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) for h in colours]; m = Image.open(OUT + 'livery_mask.png').convert('RGB').resize((q, q), Image.LANCZOS).split(); im = Image.new('RGB', (q, q), c[0]); [im.paste(c[k], (0, 0), m[k]) for k in (1, 2)]; d = Image.open(OUT + 'livery_decals.webp').convert('RGBA').resize((q, q), Image.LANCZOS); im.paste(d, (0, 0), d); g = Image.open(OUT + 'digits.png').getchannel('A'); w = g.width / 10
    for p in json.load(open(OUT + 'number.json')): t = Image.new('L', (int(2 * w), g.height)); [t.paste(g.crop((int(int(n) * w), 0, int(int(n) * w + w), g.height)), (int(i * w), 0)) for i, n in enumerate(number)]; t = t.resize((int(p['width'] * q), int(p['height'] * q)), Image.LANCZOS).rotate(math.degrees(p['angle']), expand=True); im.paste((12, 12, 14), (int(p['u'] * q - t.width / 2), int((1 - p['v']) * q - t.height / 2)), t)
    os.makedirs(HERE + '/work', exist_ok=True); open(HERE + '/work/atlas.rgb', 'wb').write(im.tobytes())


ALL = dict(json=materials_json, shared=shared, number=number, mask=livery_mask, decals=livery_decals, paint_nrm=paint_nrm, plate=plate, interior=interior, dash=dash, preview=preview)
if __name__ == '__main__':
    for k, fn in ALL.items():
        if not sys.argv[1:] or k in sys.argv[1:]: fn(); print('ok', k, flush=True)
