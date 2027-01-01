"""Paint every picture of the Twostep with PIL (plain python3). Usage: python3 textures.py [name ...]"""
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
W, K, NIGHT, TEAL, ORANGE = (250, 250, 248, 255), (18, 20, 28, 255), (27, 30, 39, 255), (41, 199, 184, 255), (255, 138, 60, 255)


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
    F = dict(R=LY.uv_right, L=LY.uv_left, T=LY.uv_top, F=LY.uv_front, B=LY.uv_rear); TURN = dict(R=0, L=0, F=-90, B=-90, T=-90)      # on the roof: to be read from behind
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

# ------------------------------------------------------------------ the ribbons (laid by ribbons.py) and the plain fields
PLATE_AT, PLATE_WH = (0.105, 0.640), (0.390, 0.262)                          # boards on both front doors
ROOF_AT, ROOF_WH = (0.0, -0.930), (0.500, 0.360)


def ribbon(k, n=N): return Image.frombytes('L', (n, n), open(HERE + '/work/ribbon_%s.raw' % k, 'rb').read())


def braid(im, box, turns, base, c1, c2, amp=.34, wide=.17, q=3, start=0.0):
    """two ribbons wound round one another along a field; box in pixels (x0, y0, x1, y1)"""
    x0, y0, x1, y1 = (int(round(v)) for v in box); w, h = (x1 - x0) * q, (y1 - y0) * q; t = Image.new('RGB', (w, h), base); d = ImageDraw.Draw(t); n = int(turns * 2) * 24
    P = lambda k, i: (w * i / n, h * (.5 + amp * math.sin(math.pi * i / 24 + (math.pi if k else 0) + start))); r = h * wide
    def piece(k, i0, i1, col, rr):
        pts = [P(k, i) for i in range(max(0, i0), min(n, i1) + 1)]
        if len(pts) > 1: d.line(pts, fill=col, width=int(rr * 2), joint='curve')
    for k, col in ((0, c1), (1, c2)): piece(k, 0, n, col, r)
    for j in range(int(turns * 2) + 1): k = j % 2; m = j * 24 - int(start / math.pi * 24); piece(k, m - 8, m + 8, base, r * 1.45); piece(k, m - 11, m + 11, (c1, c2)[k], r)
    im.paste(t.resize((x1 - x0, y1 - y0), Image.LANCZOS), (x0, y0))


def livery_mask():
    A, G, B = (255, 0, 0), (0, 255, 0), (0, 0, 255); g, b = ribbon('two'), ribbon('three'); im = Image.merge('RGB', (ImageChops.invert(ImageChops.add(g, b)), g, b)); dr = ImageDraw.Draw(im); px = lambda u, v: (u * N, (1 - v) * N)
    # Repeat the five uprights of each headlight at the ends of the bumpers and below the name.
    # Keep these in the two ribbon colours so that they follow a repaint.
    def bars(ch, x, z, step, height, turn):
        shapes = []
        for i, k in enumerate((.43, .69, 1, .85, .56)):
            a = x + (i - 2) * step
            w = abs(step) * .33
            pts = [(a + side * w + turn * t * step * .5, z + t * k * height)
                   for side, t in ((-1, 0), (-1, 1), (1, 1), (1, 0))]
            shapes.append((pts, G if i < 3 else B))
        ch.zone(im, ((x - abs(step) * 3, z - .005), (x + abs(step) * 3, z + height + .005)), shapes, A)
    for sx, ch in ((-1, L_), (1, R_)):
        bars(ch, -.500, .653, .061, .044, sx)
        bars(F_, sx * .659, .347, sx * .049, .064, 1)
        bars(B_, sx * .697, .469, sx * .036, .065, 1)
    def box(q): (x0, y0), (x1, y1) = px(q[0], q[3]), px(q[2], q[1]); return x0, y0, x1, y1
    x0, y0, x1, y1 = box(LY.SUN); w = x1 - x0; dr.rectangle([x0 - 16, y0 - 12, x1 + 16, y1 + 12], fill=A); braid(im, (x0, y0 + 30, x0 + w * .25, y1 - 30), 2, A, G, B); braid(im, (x1 - w * .25, y0 + 30, x1, y1 - 30), 2, A, G, B)
    x0, y0, x1, y1 = box(LY.FLAPS); dr.rectangle([x0 - 8, y0, x1 + 8, y1 + 12], fill=A); braid(im, (x0 - 8, y1 - 88, x1 + 8, y1 - 8), 2, A, G, B)
    x0, y0, x1, y1 = box((LY.SCOOP[0] - .01, LY.SCOOP[1] - .006, LY.SCOOP[0] + .16, LY.SCOOP[1] + .045)); dr.rectangle([x0, y0, x1, y1], fill=A)
    for k_, c in ((1, A), (2, G), (3, B)): x, y = px(*LY.SW[k_]); dr.rectangle([x - 62, y - 62, x + 62, y + 62], fill=c)
    im.quantize(128, method=Image.MEDIANCUT, dither=0).save(OUT + 'livery_mask.png', optimize=True)       # three plain colours and their soft edges: a table of 128 is plenty


# ------------------------------------------------------------------ signs and stickers, all of our own invention
def maypole(s, col, w=1.0, c1=None, c2=None):
    """our badge: a pole and two ribbons wound round it, one over, one under; s = height in pixels"""
    q = 4; H = s * q; W_ = int(H * .62); im = Image.new('RGBA', (W_, int(H)), tuple(col[:3]) + (0,)); d = ImageDraw.Draw(im); lw = H * .085 * w; n = 96; clear = tuple(col[:3]) + (0,)
    A_ = lambda i: W_ * (.17 + .21 * i / n); P = lambda k, i: (W_ / 2 + (1 if k else -1) * A_(i) * math.cos(i / n * math.pi * 3), H * (.10 + .80 * i / n)); d.line([(W_ / 2, H * .02), (W_ / 2, H * .98)], fill=col, width=int(lw * .8))
    def go(k, i0, i1, c, wd): pts = [P(k, i) for i in range(max(0, i0), min(n, i1) + 1)]; d.line(pts, fill=c, width=int(wd), joint='curve'); [d.ellipse([x - wd / 2, y - wd / 2, x + wd / 2, y + wd / 2], fill=c) for x, y in (pts[0], pts[-1])] if c[3] else None
    col1, col2 = c1 or col, c2 or col
    for j in range(3): m = 16 + 32 * j; u = (j + 1) % 2; go(u, m - 16, m + 16, (col1, col2)[u], lw); o = 1 - u; go(o, m - 9, m + 9, clear, lw * 2.0); go(o, m - 16, m + 16, (col1, col2)[o], lw)
    return im.resize((max(1, W_ // q), max(1, int(H) // q)), Image.LANCZOS)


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
    T3 = [at(.57, .11), at(1.03, .90), at(.11, .90)]; d.polygon(T3, fill=NIGHT); d.line(T3 + T3[:2], fill=NIGHT, width=2 * r, joint='curve'); [d.ellipse([x - r, y - r, x + r, y + r], fill=NIGHT) for x, y in T3]
    d.polygon([at(.57, .17), at(.955, .855), at(.185, .855)], fill=(250, 205, 40, 255)); d.polygon([at(.62, .32), at(.44, .625), at(.565, .625), at(.50, .83), at(.72, .535), at(.59, .535)], fill=NIGHT); return im.resize((im.width // q, im.height // q), Image.LANCZOS)


def board(wh, head, foot):
    """empty in the middle: the game prints the number"""
    w, h = int(wh[0] * PPM * 2), int(wh[1] * PPM * 2); im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im); b = int(h * .150); r = 16
    d.rounded_rectangle([0, 0, w - 1, h - 1], radius=r, fill=(248, 248, 246, 255)); d.rounded_rectangle([0, 0, w - 1, b], radius=r, fill=NIGHT); d.rectangle([0, b - r, w - 1, b], fill=NIGHT); d.rounded_rectangle([0, h - 1 - b, w - 1, h - 1], radius=r, fill=TEAL); d.rectangle([0, h - 1 - b, w - 1, h - 1 - b + r], fill=TEAL); d.rounded_rectangle([0, 0, w - 1, h - 1], radius=r, outline=NIGHT, width=6)
    mid(im, fit(text_img(head, 60, W, CB, track=6), h=b * .52), w / 2, b * .52); mid(im, fit(text_img(foot, 60, NIGHT, XBI), h=b * .52), w / 2, h - b * .50); return im


def livery_decals():
    im = Image.new('RGBA', (N, N), (255, 255, 255, 0)); im.putalpha(ribbon('edge').point([v * 150 // 255 for v in range(256)])); d = ImageDraw.Draw(im); door = board(PLATE_WH, 'THE CUP OF CUPS', 'TARN TYRES')
    for ch, s in ((R_, 1), (L_, -1)):
        ch.paste(im, door, *PLATE_AT, w=PLATE_WH[0]); ch.paste(im, rimmed(text_img('TWOSTEP', 200, W, XBI, track=8), NIGHT), -.536, .781, w=.538)
        ch.paste(im, text_img('MAYPOLE', 90, W, XBI, track=10), 0.915, 0.735, w=0.150); ch.paste(im, sign('KESTREL LAMPS', 60, K, (250, 205, 40, 255), CBI), 0.915, 0.672, w=0.150); ch.paste(im, sign('SOCKET & SONS', 60, W, (30, 110, 190, 255), CB), 0.925, 0.612, w=0.150); ch.paste(im, spark(150), 0.925, 0.553, h=0.046)
        ch.paste(im, text_img('COMES WITH A PLUG', 90, W, CBI, track=3), -1.925, .568, w=.230)
        ch.paste(im, rimmed(maypole(200, W, 1.15), NIGHT), -.196, .745, h=.177)
    # roof: board for the number; bonnet: the name, to be read from the front
    w, h = int(ROOF_WH[0] * PPM), int(ROOF_WH[1] * PPM); b = Image.new('RGBA', (w, h), (0, 0, 0, 0)); ImageDraw.Draw(b).rounded_rectangle([0, 0, w - 1, h - 1], radius=16, fill=(248, 248, 246, 255), outline=NIGHT, width=6); T_.paste(im, b, *ROOF_AT)
    T_.paste(im, rimmed(text_img('TWOSTEP', 160, W, XBI, track=14), NIGHT, .06), 0, 1.630, w=.639, rot=180)
    T_.paste(im, rimmed(maypole(260, W, 1.12, TEAL, ORANGE), NIGHT), 0, 1.398, h=.225, rot=180)
    fasteners.keepers(im, T_, .520, 1.930, .092, 14, W)
    # tail and nose
    B_.paste(im, rimmed(text_img('TWO', 200, W, XBI, track=10), NIGHT), -0.470, 0.545, h=0.084); B_.paste(im, rimmed(text_img('STEP', 200, W, XBI, track=10), NIGHT), 0.470, 0.545, h=0.084)
    F_.paste(im, sign('ARCVALE', 60, W, (30, 110, 190, 255), XBI), 0.420, 0.452, h=0.040); F_.paste(im, sign('TORVANE', 60, NIGHT, W, XBI), -0.420, 0.452, h=0.040)
    u0, v0, u1, v1 = LY.SUN; t = fit(rimmed(text_img('MAYPOLE', 160, W, XBI, track=30), NIGHT, .07), h=(v1 - v0) * N * .50); mid(im, t, (u0 + u1) / 2 * N, (1 - (v0 + v1) / 2) * N)
    u0, v0, u1, v1 = LY.FLAPS; t = fit(text_img('TWOSTEP', 160, W, XBI, track=6), w=(u1 - u0) * N * .84); mid(im, t, (u0 + u1) / 2 * N, (1 - (v0 + v1 * 2) / 3) * N)
    for side in (0, 1): t = fit(text_img('FRESH AIR', 90, W, CBI, track=3), w=.115 * PPM); mid(im, t, (LY.SCOOP[0] + .10 * LY.S * 1.6) * N, (1 - LY.SCOOP[1] - .060 * LY.S) * N) if not side else None
    im.save(OUT + 'livery_decals.webp', quality=88, alpha_quality=82, method=6)


def shared():
    """pictures that several cars use: byte for byte those of the Kitami Fubuki, so that the page stores them once"""
    import shutil
    src = os.path.join(HERE, '..', '..', 'assets', 'car', 'fubuki', 'tex')
    for n in ('interior_nrm.jpg', 'interior_rgh.webp', 'tyre_col.webp', 'tyre_nrm.jpg', 'tyre_rgh.webp', 'metal_col.webp', 'metal_nrm.jpg', 'metal_rgh.webp', 'suit_nrm.jpg', 'suit_rgh.webp', 'digits.png', 'mesh_col.png', 'dash_rgh.webp'): shutil.copyfile(os.path.join(src, n), OUT + n)


def numbers():
    S = LY.S; ink = [0.012, 0.012, 0.014]; places = [dict(name=n, u=round(uv[0], 5), v=round(uv[1], 5), width=round(0.236 * S, 5), height=round(0.163 * S, 5), angle=0.0, color=ink) for n, uv in (('door_right', LY.uv_right(*PLATE_AT)), ('door_left', LY.uv_left(*PLATE_AT)))]
    uv = LY.uv_top(*ROOF_AT); places.append(dict(name='roof', u=round(uv[0], 5), v=round(uv[1], 5), width=round(0.415 * S, 5), height=round(0.287 * S, 5), angle=round(-math.pi / 2, 6), color=ink)); json.dump(places, open(OUT + 'number.json', 'w'), indent=1)


# ------------------------------------------------------------------ height -> normal
def normal_from_height(h, strength=2.0):
    """h: 'L' picture. OpenGL normal map (green up)."""
    h = h.convert('L'); dx = h.filter(ImageFilter.Kernel((3, 3), [-1, 0, 1, -2, 0, 2, -1, 0, 1], scale=2, offset=128)); dy = h.filter(ImageFilter.Kernel((3, 3), [-1, -2, -1, 0, 0, 0, 1, 2, 1], scale=2, offset=128)); k = strength / 255.0 * 2; ev = ImageMath.lambda_eval
    fx = ev(lambda a: (a['float'](a['dx']) - 128) * k, dx=dx); fy = ev(lambda a: (a['float'](a['dy']) - 128) * k, dy=dy); ln = ev(lambda a: (a['fx'] ** 2 + a['fy'] ** 2 + 1) ** 0.5, fx=fx, fy=fy)
    r = ev(lambda a: a['convert']((-a['fx'] / a['ln'] * 0.5 + 0.5) * 255 + .5, 'L'), fx=fx, ln=ln); g = ev(lambda a: a['convert']((a['fy'] / a['ln'] * 0.5 + 0.5) * 255 + .5, 'L'), fy=fy, ln=ln); bl = ev(lambda a: a['convert']((1.0 / a['ln'] * 0.5 + 0.5) * 255 + .5, 'L'), ln=ln); return Image.merge('RGB', (r, g, bl))


def save_nrm(im, name): im.save(OUT + name, quality=dict(interior_nrm=80, tyre_nrm=84).get(name[:-4], 88), subsampling=0 if name != 'interior_nrm.jpg' else 2, optimize=True)


def paint_nrm():
    """red, green: the edges of the boards and stickers stand a hair above the paint; everything else is smooth.
    blue, alpha: the light in the ribbons as an arrow (128 = none): its length says how strongly it glows, its direction how far along the ribbon this place lies, once round per pulse. The car shader turns it."""
    s = 2048; a = Image.open(OUT + 'livery_decals.webp').getchannel('A').resize((s, s), Image.BILINEAR); boards = ImageChops.subtract(a, ribbon('edge').resize((s, s), Image.BILINEAR)); hgt = boards.point([128 + v * 22 // 255 for v in range(256)]); d = ImageDraw.Draw(hgt); d.rectangle([0, int(s * .955), s, s], fill=128); n = normal_from_height(hgt.filter(ImageFilter.GaussianBlur(0.7)), 1.0)
    free = boards.point([255 if v < 40 else 0 for v in range(256)]).filter(ImageFilter.MinFilter(3)); none = Image.new('L', (s, s), 128); wave = [Image.composite(ribbon(k, s), none, free) for k in ('wc', 'ws')]
    Image.merge('RGBA', (n.getchannel(0), n.getchannel(1), *wave)).save(OUT + 'paint_nrm.webp', lossless=True, quality=60, method=6, exact=True)


# ------------------------------------------------------------------ tyre, plates, mesh
def plate():
    """front plate white, rear plate yellow below it"""
    w, h = 512, 256; im = Image.new('RGB', (w, h), (240, 240, 236)); d = ImageDraw.Draw(im); d.rectangle([0, h // 2, w, h], fill=(244, 196, 26))
    for y0 in (0, h // 2): d.rounded_rectangle([5, y0 + 5, w - 6, y0 + h // 2 - 6], radius=10, outline=(15, 15, 15), width=4); t = fit(text_img('MT24 FOC', 90, (12, 12, 12, 255), CB, track=8), h=74); im.paste(t, ((w - t.width) // 2, y0 + (h // 2 - t.height) // 2), t)
    im.save(OUT + 'plate_col.webp', quality=92, method=6)


# ------------------------------------------------------------------ cabin
def ropes(w, h, cx, cy, seed=11):
    """seat cloth woven from old climbing ropes: greys, and here and there a rope that was orange or turquoise once"""
    q = 4; im = Image.new('RGB', (w * q, h * q), (16, 17, 20)); d = ImageDraw.Draw(im); R = random.Random(seed); nx, ny = w // cx, h // cy
    tone = lambda k: [(86, 90, 98), (104, 108, 114), (70, 74, 84), (122, 124, 126), (78, 82, 90), (96, 99, 106)][k % 6]; warp = [R.randrange(6) for _ in range(nx)]; weft = [R.randrange(6) for _ in range(ny)]; gay = {R.randrange(nx): TEAL[:3] if k % 2 else ORANGE[:3] for k in range(9)}
    def strand(x0, y0, x1, y1, c, along, fleck):
        r = min(x1 - x0, y1 - y0) * .46; d.rounded_rectangle([x0, y0, x1, y1], radius=r, fill=tuple(int(v * .62) for v in c)); m = .10; dx, dy = (x1 - x0), (y1 - y0); d.rounded_rectangle([x0 + dx * m * .5, y0 + dy * m, x1 - dx * m * .5, y1 - dy * m * 1.6], radius=r * .9, fill=c); L = dx if along else dy; B = dy if along else dx
        for k in range(1, 6):
            t = k / 6; a = (x0 + L * (t - .07), y0 + B * .14, x0 + L * (t + .07), y1 - B * .14) if along else (x0 + B * .14, y0 + L * (t + .07), x1 - B * .14, y0 + L * (t - .07)); d.line(a, fill=fleck if fleck and k % 2 else tuple(int(v * .70) for v in c), width=int(q * (1.7 if fleck and k % 2 else 1.0)))
    for i in range(-1, nx + 1):
        for j in range(-1, ny + 1):
            x, y = i * cx * q, j * cy * q; X, Y = cx * q, cy * q
            if (i + j) % 2: strand(x - X * .30, y + Y * .06, x + X * 1.30, y + Y * .94, tone(weft[j % ny]), True, None)
    for i in range(-1, nx + 1):
        for j in range(-1, ny + 1):
            x, y = i * cx * q, j * cy * q; X, Y = cx * q, cy * q
            if not (i + j) % 2: strand(x + X * .08, y - Y * .30, x + X * .92, y + Y * 1.30, tone(warp[i % nx]), False, gay.get(i % nx))
    return im.resize((w, h), Image.LANCZOS)


def interior():
    """strips: black rubber 0-320, woven ropes 320-416, turquoise leather 416-512, black flock 512-672, brown glove leather 672-800, painted steel 800-896, eight plain colours.
    The grain comes from the Fubuki's picture, because its normal map (interior_nrm.jpg) is shared and both must fit together"""
    s = 1024; src = Image.open(os.path.join(HERE, '..', '..', 'assets', 'car', 'fubuki', 'tex', 'interior_col.webp')).convert('L'); col = Image.new('RGB', (s, s), (20, 20, 22))
    for y0, y1, lo, hi, m in ((0, 320, (17, 18, 21), (38, 40, 45), (27, 28, 32)), (416, 512, (16, 92, 86), (70, 206, 192), (38, 160, 148)), (512, 672, (13, 14, 17), (36, 38, 45), (23, 24, 29)), (672, 800, (74, 48, 30), (146, 100, 64), (110, 73, 45)), (800, 896, (52, 57, 70), (104, 111, 128), (76, 82, 98))):
        g = ImageOps.autocontrast(src.crop((0, y0, s, y1)), cutoff=1); col.paste(ImageOps.colorize(g, lo, hi, m), (0, y0))
    col.paste(ropes(1024, 96, 16, 12), (0, 320)); d = ImageDraw.Draw(col)
    for i, c in enumerate(((15, 15, 17), (196, 30, 26), (214, 214, 208), (234, 232, 222), (30, 32, 38), (110, 73, 45), (226, 228, 230), (244, 122, 44))): d.rectangle([i * 128, 896, i * 128 + 127, 1023], fill=c)
    col.save(OUT + 'interior_col.webp', quality=88, method=6)


ARCS = {'needle_rpm': (0.500, 2.200, 2.000, 90.0, 33.0), 'needle_speed': (0.500, 0.930, 0.560, 180.0, 180.0)}          # the same numbers as in interior.py
MAXI = {'needle_rpm': 1, 'needle_speed': 240}                                # the first one shows what the motors do: 1 all they have, -1 all they can charge
GLASS, PALE, GLOW = (8, 11, 18), (236, 242, 242), (96, 222, 128)


def battery(d, x, y, w, h, n, full, col, gap=.22, rows=1):
    """so many blocks, the full ones bright"""
    k = n // rows; bw = w / (k + (k - 1) * gap); bh = h / (rows + (rows - 1) * gap)
    for i in range(n): x0 = x + (i % k) * bw * (1 + gap); y0 = y + (i // k) * bh * (1 + gap); d.rounded_rectangle([x0, y0, x0 + bw, y0 + bh], radius=min(bw, bh) * .22, fill=col if i < full else (30, 42, 50))


def screen():
    """the slim display before the driver: over the whole width a bar with nothing in its middle, to the right the motors push, to the left they charge; below it the speed in big figures, ten blocks of battery and a D. The pointers are parts of the car"""
    q = 2; w, h = 768 * q, 296 * q; im = Image.new('RGB', (w, h), GLASS); d = ImageDraw.Draw(im); teal, orange = TEAL[:3], ORANGE[:3]
    u, v, r, a0, way = ARCS['needle_rpm']; cx, cy, R = u * w, v * h, r * h; at = lambda a, k: (cx + math.cos(math.radians(a)) * R * k, cy - math.sin(math.radians(a)) * R * k)
    for k in range(20):                                                      # ten strokes each way, longer and brighter towards the ends
        side = 1 if k >= 10 else -1; i = k - 10 if side > 0 else 9 - k; a1 = 90 - side * way * (i + .10) / 10; a2 = 90 - side * way * (i + .90) / 10; t = .40 + .60 * (i + 1) / 10; c = teal if side > 0 and i < 7 else orange if side > 0 else GLOW; n = 6
        ed = [at(a1 + (a2 - a1) * j / n, 1.0) for j in range(n + 1)] + [at(a2 + (a1 - a2) * j / n, .985 - .034 * t) for j in range(n + 1)]; d.polygon(ed, fill=tuple(int(x * (.30 + .70 * t)) for x in c))
    d.line([*at(90, 1.004), *at(90, .915)], fill=PALE, width=4 * q)
    d.text((132 * q, 84 * q), 'CHARGE', fill=GLOW, font=font(CB, 25 * q), anchor='mm'); d.text((640 * q, 84 * q), 'PUSH', fill=orange, font=font(CB, 25 * q), anchor='mm')
    u, v, r, a0, way = ARCS['needle_speed']; cx, cy, R = u * w, v * h, r * h; at = lambda x, k: (cx + math.cos(math.radians(a0 - way * x / 240)) * R * k, cy - math.sin(math.radians(a0 - way * x / 240)) * R * k)
    d.arc([cx - R, cy - R, cx + R, cy + R], 180, 360, fill=(44, 60, 72), width=int(R * .035))
    for k in range(25):
        x = k * 10; big = k % 4 == 0; d.line([*at(x, 1.0), *at(x, .885 if big else .94)], fill=PALE if big else (120, 160, 164), width=int(R * (.026 if big else .012)))
        if big: d.text(at(x, .715), str(x), fill=PALE, font=font(XB, 27 * q), anchor='mm')
    d.text((cx, cy - R * .20), 'km/h', fill=(140, 180, 184), font=font(CB, 22 * q), anchor='mm')
    battery(d, 26 * q, 214 * q, 158 * q, 56 * q, 10, 9, GLOW, rows=2); d.text((26 * q, 194 * q), 'BATTERY', fill=(140, 180, 184), font=font(CB, 24 * q), anchor='lm')
    d.rounded_rectangle([600 * q, 186 * q, 690 * q, 274 * q], radius=12 * q, outline=PALE, width=4 * q); d.text((645 * q, 231 * q), 'D', fill=PALE, font=font(XB, 74 * q), anchor='mm'); d.text((722 * q, 248 * q), 'R', fill=(70, 88, 96), font=font(XB, 38 * q), anchor='mm')
    return im.resize((768, 296), Image.LANCZOS)


def tall():
    """the big screen: a map, the car from above with its ribbons, and what one has to know"""
    q = 2; w, h = 460 * q, 636 * q; im = Image.new('RGB', (w, h), GLASS); d = ImageDraw.Draw(im); teal, orange, dim = TEAL[:3], ORANGE[:3], (140, 180, 184); f = lambda n, k: font(n, k * q); R = random.Random(4)
    b = maypole(int(42 * q), PALE + (255,), 1.3, TEAL, ORANGE); im.paste(b, (16 * q, 8 * q), b); d.text((54 * q, 30 * q), 'MAYPOLE', fill=PALE, font=f(XB, 31), anchor='lm'); d.text((444 * q, 30 * q), '-3°', fill=dim, font=f(CB, 30), anchor='rm')
    # map: height lines, a lake, the road with its corners, where we are, where the cake is
    x0, y0, x1, y1 = 0, 58 * q, w, 330 * q; m = Image.new('RGB', (x1 - x0, y1 - y0), (18, 38, 40)); e = ImageDraw.Draw(m); W2, H2 = m.size
    for k in range(9): r = (26 + 23 * k) * q; e.line([(W2 * .30 + math.cos(a) * r * (1.25 + .16 * math.sin(3 * a + k * .3)), H2 * .42 + math.sin(a) * r * (.80 + .12 * math.cos(2 * a - k * .2))) for a in [math.tau * i / 90 for i in range(91)]], fill=(34, 66, 66), width=int(1.6 * q))
    e.ellipse([W2 * .66, H2 * .54, W2 * .96, H2 * .88], fill=(26, 74, 104)); tab = [(.04, .90), (.16, .78), (.13, .56), (.27, .44), (.40, .55), (.52, .46), (.47, .24), (.60, .13), (.72, .27), (.82, .38), (.93, .20)]; P = []
    for i in range(len(tab) - 1):
        a, b_, c, g = (tab[max(0, min(len(tab) - 1, i + k))] for k in (-1, 0, 1, 2))
        for t in range(12): t /= 12; P.append(tuple(.5 * (2 * b_[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b_[n] + 4 * c[n] - g[n]) * t * t + (3 * b_[n] - a[n] - 3 * c[n] + g[n]) * t ** 3) * (W2, H2)[n] for n in (0, 1)))
    P.append((tab[-1][0] * W2, tab[-1][1] * H2)); e.line(P, fill=(12, 22, 26), width=15 * q, joint='curve'); e.line(P, fill=PALE, width=9 * q, joint='curve'); n = 46; e.line(P[:n], fill=teal, width=9 * q, joint='curve'); cx, cy = P[n - 1]; e.ellipse([cx - 15 * q, cy - 15 * q, cx + 15 * q, cy + 15 * q], fill=PALE); e.ellipse([cx - 10 * q, cy - 10 * q, cx + 10 * q, cy + 10 * q], fill=orange)
    fx, fy = P[-1]; e.line([fx, fy, fx, fy - 40 * q], fill=PALE, width=3 * q)
    for i in range(4):
        for j in range(3): e.rectangle([fx - (i + 1) * 9 * q, fy - 40 * q + j * 9 * q, fx - i * 9 * q, fy - 31 * q + j * 9 * q], fill=PALE if (i + j) % 2 else (16, 18, 22))
    e.rounded_rectangle([W2 * .035, H2 * .045, W2 * .035 + 168 * q, H2 * .045 + 40 * q], radius=8 * q, fill=(12, 22, 26)); e.text((W2 * .035 + 84 * q, H2 * .045 + 20 * q), 'NEXT: A HILL', fill=PALE, font=f(CB, 26), anchor='mm'); im.paste(m, (x0, y0))
    # the car from above, nose up, with its two ribbons
    cx, cy, L, B = 104 * q, 452 * q, 212 * q, 88 * q; body = [(cx + sx * B / 2 * (1 - .20 * abs(t) ** 5), cy + t * L / 2) for sx, ts in ((1, range(-20, 21)), (-1, range(20, -21, -1))) for t in [v / 20 for v in ts]]; d.polygon(body, fill=(38, 44, 58)); d.line(body + body[:1], fill=(96, 112, 128), width=2 * q)
    d.rounded_rectangle([cx - B * .40, cy - L * .16, cx + B * .40, cy + L * .40], radius=16 * q, fill=(16, 20, 30)); d.rounded_rectangle([cx - B * .34, cy - L * .02, cx + B * .34, cy + L * .22], radius=10 * q, fill=(38, 44, 58)); Q = lambda k, i: (cx + (1 if k else -1) * B * .33 * math.sin(i / 60 * math.pi * 4 + .3), cy - L * .46 + L * .92 * i / 60)
    for k, c in ((0, teal), (1, orange)): d.line([Q(k, i) for i in range(61)], fill=c, width=6 * q, joint='curve')
    for i0 in (13, 42): d.line([Q(0, i) for i in range(i0 - 4, i0 + 5)], fill=(38, 44, 58), width=11 * q); d.line([Q(0, i) for i in range(i0 - 5, i0 + 6)], fill=teal, width=6 * q, joint='curve')
    for sx in (-1, 1):
        for sy in (-1, 1): d.rounded_rectangle([cx + sx * B * .52 - 5 * q, cy + sy * L * .30 - 19 * q, cx + sx * B * .52 + 5 * q, cy + sy * L * .30 + 19 * q], radius=4 * q, fill=PALE)
    for i, (t, a, c) in enumerate((('NOISE', 'NONE', teal), ('SMOKE', 'NONE', teal), ('PETROL', 'YUCK', orange), ('CAKE', 'YES', GLOW))): y = (366 + 57 * i) * q; d.text((214 * q, y), t, fill=dim, font=f(CB, 32), anchor='lm'); d.text((444 * q, y), a, fill=c, font=f(XB, 34), anchor='rm'); d.line([214 * q, y + 27 * q, 444 * q, y + 27 * q], fill=(28, 40, 50), width=2 * q) if i < 3 else None
    battery(d, 16 * q, 578 * q, 408 * q, 44 * q, 10, 9, GLOW, .16); d.rounded_rectangle([430 * q, 590 * q, 442 * q, 610 * q], radius=3 * q, fill=GLOW)
    return im.resize((460, 636), Image.LANCZOS)


KEYS = {0: ('LAMPS', (222, 160, 30)), 1: ('WIPER', (40, 96, 176)), 2: ('HORN', (196, 34, 28)), 3: ('RAIN', (40, 96, 176)), 4: ('RADIO', (96, 104, 116)), 5: ('SLEEP', (22, 128, 118))}
STICKERS = ((('SHHH!',), NIGHT, TEAL), (('PLEASE DO NOT', 'FEED THE MOTORS'), (250, 205, 40, 255), NIGHT), (('NO PETROL.', "DON'T EVEN ASK."), (196, 34, 28, 255), W))


def dash():
    """display, tall screen, keys, stickers, clock, plate, badge, start button, plain colours: places in interior.py (S_..., KEY, STICKER, DOT)"""
    P = CP; s = 1024; col = Image.new('RGB', (s, s), (14, 14, 16)); ink = (240, 242, 240)
    def at(im, box): col.paste(im.resize((box[2] - box[0], box[3] - box[1]), Image.LANCZOS), box[:2])
    col.paste(screen(), (0, 0)); col.paste(tall(), (0, 300)); cell = lambda i: (468 + 100 * (i % 3), 300 + 76 * (i // 3), 568 + 100 * (i % 3), 376 + 76 * (i // 3))
    for i, (t, c) in KEYS.items(): im = Image.new('RGB', (400, 304), c); ImageDraw.Draw(im).text((200, 156), t, fill=ink if t != 'LAMPS' else (24, 22, 18), font=font(CB, 132 if len(t) < 5 else 112), anchor='mm'); at(im, cell(i))
    im = Image.new('RGB', (400, 400), (18, 19, 22)); d = ImageDraw.Draw(im); d.text((200, 190), 'D', fill=TEAL[:3], font=font(XB, 210), anchor='mm'); d.text((200, 338), 'R', fill=(130, 136, 140), font=font(CB, 72), anchor='mm'); d.ellipse([190, 28, 210, 48], fill=ORANGE[:3]); at(im, cell(11))
    for i, (lines, bg, fg) in enumerate(STICKERS):
        im = Image.new('RGBA', (1200, 320), bg); d = ImageDraw.Draw(im); d.rounded_rectangle([14, 14, 1185, 305], radius=44, outline=fg, width=9); n = len(lines)
        for k, t in enumerate(lines): f = font(XBI if n == 1 else CB, 200 if n == 1 else 122); f = font(XBI if n == 1 else CB, f.size * min(1, 1090 / d.textlength(t, font=f))); d.text((600, 160 if n == 1 else 96 + 128 * k), t, fill=fg, font=f, anchor='mm')
        at(im.convert('RGB'), (468, 610 + 84 * i, 768, 690 + 84 * i))
    # the co-driver's clock: way above, time below
    im = Image.new('RGB', (1024, 640), GLASS); d = ImageDraw.Draw(im); lab = TEAL[:3]; f = font(CB, 76); off = (18, 26, 32)
    d.text((44, 160), 'WAY', fill=lab, font=f, anchor='lm'); P.segments(d, 300, 60, 670, 210, '05.42', lab, off); d.line([40, 316, 984, 316], fill=(34, 52, 60), width=6); d.text((44, 470), 'TIME', fill=lab, font=f, anchor='lm'); P.segments(d, 300, 370, 670, 210, '03.18', ORANGE[:3], off); at(im, (768, 0, 1024, 160))
    col.paste(P.engraved((256, 128), [('MAYPOLE TWOSTEP', .5, .25, .20, P.CB), ('NO ENGINE INSIDE', .5, .52, .16, P.CS), ('WE LOOKED TWICE', .5, .77, .15, P.CS)], ground=(150, 154, 160), ink=(18, 20, 26)), (768, 160)); at(P.tape_label((512, 128), ['DANCE, THEN DRIVE'], [(22, 128, 118)], k=.56), (768, 288, 1024, 352))
    im = Image.new('RGB', (768, 768), NIGHT[:3]); k = maypole(500, ink + (255,), 1.15, TEAL, ORANGE); im.paste(k, (384 - k.width // 2, 384 - k.height // 2), k); at(im, (768, 352, 1024, 608))
    im = Image.new('RGB', (512, 512), (22, 128, 118)); d = ImageDraw.Draw(im); d.ellipse([20, 20, 491, 491], outline=(240, 242, 240), width=16); d.text((256, 200), 'WAKE', fill=ink, font=font(XB, 122), anchor='mm'); d.text((256, 322), 'UP', fill=ink, font=font(XB, 122), anchor='mm'); at(im, (768, 608, 896, 736)); d = ImageDraw.Draw(col)
    for i, c in enumerate(((13, 13, 14), (232, 226, 206), (214, 34, 28), (255, 128, 44), (238, 240, 240), (96, 98, 104), (28, 30, 34), (46, 168, 84), TEAL[:3], (36, 90, 190), (244, 196, 40), NIGHT[:3])): d.rectangle([i * 64, 960, i * 64 + 63, 1023], fill=c)
    col.save(OUT + 'dash_col.webp', quality=92, method=6)


def suit():
    """light grey overalls with midnight, turquoise and orange parts; the four plain fields are where interior.py looks"""
    s = 256; im = Image.new('RGB', (s, s), (176, 184, 188)); d = ImageDraw.Draw(im); d.rectangle([128, 192, 191, 255], fill=(27, 30, 39)); d.rectangle([192, 192, 255, 255], fill=(240, 118, 44)); d.rectangle([128, 128, 255, 191], fill=(41, 170, 158)); n = cloud(s, s, (30, 8, 2), 9).point([222 + v * 33 // 255 for v in range(256)]); ImageChops.multiply(im, gray(n)).save(OUT + 'suit_col.webp', quality=88, method=6)


def materials_json():
    t = lambda **k: k; plain = lambda base, rough, metallic=0.0, coat=0.0, **k: dict(base=list(base), roughness=rough, metallic=metallic, clearcoat=coat, **k)
    M = {
        'paint': plain((0.8, 0.8, 0.8), 0.32, 0.0, 1.0, raised=True, textures=t(mask='livery_mask.png', decals='livery_decals.webp', normal='paint_nrm.webp'), note='base = mask.r*primary + mask.g*secondary + mask.b*accent, then decals over by alpha'),
        'trim': plain((.014, .015, .018), .482, note='black plastic and rubber'), 'metal_bright': plain((0.80, 0.80, 0.82), 0.25, 1.0, textures=t(color='metal_col.webp', normal='metal_nrm.jpg', roughness='metal_rgh.webp')), 'metal_dark': plain((.122, .137, .159), .330, 1.0),
        'rim': plain((.034, .039, .050), .261, 0., .53, road=[.098, .113, .139, .31, .57], note='wheels almost black, painted: no metal; the edges of the blades are paint in the third colour'), 'caliper': plain((0.76, 0.085, 0.022), 0.38, 0.0, 0.3, note='orange-red: calipers, springs, towing eyes'), 'tyre': plain((1, 1, 1), 0.85, textures=t(color='tyre_col.webp', normal='tyre_nrm.jpg', roughness='tyre_rgh.webp')), 'disc': plain((0.42, 0.40, 0.38), 0.35, 1.0),
        'glass': plain((0.74, 0.82, 0.80), 0.0, opacity=0.22, note='thin tinted glass, double sided'), 'lamp_glass': plain((0.96, 0.96, 0.96), 0.02, opacity=0.13, note='flush covers of the lamps'), 'mirror': plain((0.9, 0.9, 0.9), 0.02, 1.0), 'lamp_reflector': plain((0.93, 0.93, 0.93), 0.06, 1.0), 'mesh': plain((1, 1, 1), 0.6, textures=t(color='mesh_col.png'), note='alpha tested, uv = metres x 40'),
        'lamp_head': plain((.751, .930, 1), .122, emissive=[1.0, 0.92, 0.78]), 'lamp_drive': plain((.920, .967, 1), .128, emissive=[1.0, 0.92, 0.76]), 'lamp_tail': plain((.454, .006, .023), .133, 0., .735, emissive=[1.0, 0.03, 0.02]), 'lamp_brake': plain((.721, .020, .012), .151, 0., .785, emissive=[1.0, 0.04, 0.02]),
        'lamp_reverse': plain((0.60, 0.60, 0.59), 0.30, 0.0, 0.4, emissive=[1.0, 1.0, 0.95]), 'lamp_indicator': plain((0.72, 0.26, 0.01), 0.25, 0.0, 0.6, emissive=[1.0, 0.45, 0.02]),
        'interior': plain((1, 1, 1), 0.6, textures=t(color='interior_col.webp', normal='interior_nrm.jpg', roughness='interior_rgh.webp')), 'dash': plain((1, 1, 1), 0.7, textures=t(color='dash_col.webp', roughness='dash_rgh.webp')), 'harness': plain((0.80, 0.21, 0.035), 0.85), 'cage': plain((.022, .388, .329), .285, 0., .355),
        'suit': plain((1, 1, 1), 0.88, textures=t(color='suit_col.webp', normal='suit_nrm.jpg', roughness='suit_rgh.webp')), 'helmet': plain((0.82, 0.81, 0.77), 0.25, 0.0, 0.8), 'visor': plain((0.01, 0.01, 0.012), 0.03, 0.0, 1.0, opacity=0.8), 'plate': plain((1, 1, 1), 0.42, textures=t(color='plate_col.webp')),
        'flap': plain((0.022, 0.022, 0.023), 0.75), 'underbody': plain((0.026, 0.026, 0.027), 0.80)}
    M['needles'] = {n: dict(zero_angle=0.0, full_angle=round(-math.radians(ARCS[n][4]), 6), zero_value=0, full_value=MAXI[n], unit='power, -1 to 1' if n == 'needle_rpm' else 'km/h', axis='local Z') for n in ARCS}; json.dump(M, open(OUT + 'materials.json', 'w'), indent=1)


ALL = dict(shared=shared, json=materials_json, number=numbers, mask=livery_mask, decals=livery_decals, paint_nrm=paint_nrm, plate=plate, interior=interior, dash=dash, suit=suit)
if __name__ == '__main__':
    for k, fn in ALL.items():
        if not sys.argv[1:] or k in sys.argv[1:]: fn(); print('ok', k, flush=True)
