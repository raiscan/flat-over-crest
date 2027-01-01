"""Paint every picture of the Pip with PIL (plain python3). Usage: python3 textures.py [name ...]"""
import os, sys, math, json, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, '..', 'cockpit'))
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops, ImageMath, ImageOps
import layout as LY
sys.path.insert(1, os.path.dirname(HERE))
import rally_fasteners as fasteners

OUT = HERE + '/out/tex/'
os.makedirs(OUT, exist_ok=True)
FD = '/usr/share/fonts/TTF/'
LN = json.load(open(HERE + '/lines.json'))
XBI, XB, CB, CBI = 'FiraSans-ExtraBoldItalic.ttf', 'FiraSans-ExtraBold.ttf', 'FiraSansCondensed-Bold.ttf', 'FiraSansCondensed-ExtraBoldItalic.ttf'
N = 4096
PPM = N * LY.S                                                             # pixels to the metre
W, K = (244, 243, 238, 255), (22, 20, 19, 255)
YW, ZA, RA = LN['arch']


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
    q = 2; im = Image.new('RGB', (N * q, N * q), (255, 0, 0)); d = ImageDraw.Draw(im); G, B = (0, 255, 0), (0, 0, 255)
    top = [(-0.4245 + 1.074 * i / 30, belt(-0.4245 + 1.074 * i / 30) + 0.0035) for i in range(31)]; R_.poly(d, [(-0.4245, 0.2625), (0.6495, 0.2625)] + top[::-1], G, q); R_.poly(d, [(min(y, 0.6495), max(z, belt(y) + 0.002)) for y, z in LN['frame']], G, q)                                       # the driver's door, window frame and all, comes from a blue car
    y0 = 0.6505; L_.poly(d, [(y0, 0.10), (y0, 0.905), (1.9, 0.905), (1.9, 0.10)], B, q)               # the left front wing is in primer
    T_.poly(d, [(-0.80, y0)] + [(-xb, y) for y, xb in LN['wing_top'] if y > y0] + [(-0.665, 1.80), (-0.80, 1.80)], B, q)
    F_.poly(d, [(-0.6385, 0.10), (-0.6385, 0.7650), (-0.80, 0.7650), (-0.80, 0.10)], B, q)
    for k, c in ((1, (255, 0, 0)), (2, G), (3, B)): x, y = px(LY.SW[k], q); d.rectangle([x - 70 * q, y - 70 * q, x + 70 * q, y + 70 * q], fill=c)
    im.resize((N, N), Image.LANCZOS).save(OUT + 'livery_mask.png', compress_level=7)


# ------------------------------------------------------------------ rust, chips, sun and stickers
def rust(shape, seed, grow=0.5, edge=70, ragged=5.0):
    """shape: 'L' picture, how much it wants to rust there. Crisp edges, dark and light patches close together: only so the game leaves the colour alone"""
    w, h = shape.size; n = cloud(w, h, (26, 11, ragged), seed); a = ImageChops.add(shape, n, 2.0); a = lev(a, 255 * (1 - grow) - 3, 255 * (1 - grow) + 3)
    t = cloud(w, h, (6.5, 4.0), seed + 7); im = Image.merge('RGB', [lev(t, 112, 146).point([clamp(p + (r - p) * v / 255) for v in range(256)]) for p, r in ((50, 158), (27, 92), (17, 46))])
    fine = cloud(w, h, (3, 2), seed + 9).point([210 + v * 45 // 255 for v in range(256)]); im = ImageChops.multiply(im, Image.merge('RGB', (fine,) * 3)); im.putalpha(a); return im


def band(w, h, fn):
    """soft picture from a function of the place (0..1, 0..1), drawn small and enlarged"""
    a, b = max(2, w // 8), max(2, h // 8); im = Image.new('L', (a, b)); im.putdata([clamp(255 * fn((x + .5) / a, (y + .5) / b)) for y in range(b) for x in range(a)]); return im.resize((w, h), Image.BICUBIC)


def ss(a, b, x): t = max(0.0, min(1.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)


def put(im, art, ch, a0, a1, b0, b1):
    """lay a picture over the rectangle a0..a1, b0..b1 of a side view"""
    x0, y0 = ch.pt(a0, b1); x1, y1 = ch.pt(a1, b0); im.alpha_composite(art, (int(min(x0, x1)), int(min(y0, y1))))


def patch(im, ch, a0, a1, b0, b1, want, seed, grow, **kw):
    """rust on a rectangle of a side view. want(a, b) in car metres -> 0..1"""
    w, h = int(abs(a1 - a0) * PPM), int(abs(b1 - b0) * PPM); left = ch.k == 'L'; f = lambda u, v: want(a1 + (a0 - a1) * u if left else a0 + (a1 - a0) * u, b1 + (b0 - b1) * v); put(im, rust(band(w, h, f), seed, grow, **kw), ch, a0, a1, b0, b1)


def faded(im, k=0.25, seed=1, wear=0.10):
    """a sticker that has seen some summers: paler, with bits missing at its edge"""
    rgb = im.convert('RGB'); g = rgb.convert('L').convert('RGB'); rgb = Image.blend(Image.blend(rgb, g, k * 0.6), Image.new('RGB', im.size, (238, 232, 216)), k * 0.5); a = im.getchannel('A'); inner = a.filter(ImageFilter.GaussianBlur(im.width * 0.012)); n = cloud(im.width, im.height, (im.width * 0.07, im.width * 0.03, 5), seed)
    bad = ImageChops.multiply(lev(n, 255 * (1 - wear * 2.4), 255 * (1 - wear * 2.4) + 8), lev(ImageChops.invert(inner), 2, 60)); rgb.putalpha(ImageChops.multiply(a, ImageChops.invert(bad))); return rgb


def st_go():
    s = 520; im = Image.new('RGBA', (s, s), (0, 0, 0, 0)); d = ImageDraw.Draw(im); P = []
    for k in range(28): r = s * (0.49 if k % 2 == 0 else 0.385); a = 2 * math.pi * k / 28 + 0.1; P.append((s / 2 + r * math.cos(a), s / 2 + r * math.sin(a) * 0.86))
    d.polygon(P, fill=(238, 190, 36, 255)); d.line(P + P[:2], fill=(24, 20, 18, 255), width=9, joint='curve'); t = fit(text_img('GO!', 200, (206, 44, 30, 255), XBI, 9, K), w=int(s * 0.60)); t = t.rotate(8, expand=True, resample=Image.BICUBIC); im.alpha_composite(t, ((s - t.width) // 2, (s - t.height) // 2)); return faded(im, 0.30, 3)


def st_beep():
    w, h = 560, 330; im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im); d.rounded_rectangle([5, 5, w - 6, 236], radius=70, fill=W, outline=K, width=12); d.polygon([(110, 226), (200, 226), (92, 322)], fill=W); d.line([(110, 230), (92, 320), (200, 230)], fill=K, width=12, joint='curve'); t = fit(text_img('BEEP', 150, (24, 92, 130, 255), XB), w=400); im.alpha_composite(t, ((w - t.width) // 2, 121 - t.height // 2)); return faded(im, 0.22, 5, 0.07)


def st_palm():
    q = 3; s = 380 * q; im = Image.new('RGBA', (s, s), (0, 0, 0, 0)); d = ImageDraw.Draw(im); c = s / 2; d.ellipse([2, 2, s - 3, s - 3], fill=(246, 240, 220, 255)); d.ellipse([s * .03, s * .03, s * .97, s * .97], outline=(22, 84, 104, 255), width=int(s * .012)); r = s * .345
    for k in range(int(2 * r)):                                              # an evening sky over the sea
        y = c - r + k; f = k / (2 * r); half = math.sqrt(max(0, r * r - (y - c) ** 2)); col = (clamp(246 - 26 * f), clamp(196 - 118 * f), clamp(80 - 30 * f)) if f < .66 else (28, 110, 132); d.line([c - half, y, c + half, y], fill=col + (255,))
    d.pieslice([c - r * .42, c + r * .32 - r * .42, c + r * .42, c + r * .32 + r * .42], 180, 360, fill=(252, 226, 120, 255))
    for k in range(3): y = c + r * (.44 + .16 * k); d.line([c - r * (.36 - .1 * k), y, c + r * (.36 - .1 * k), y], fill=(236, 204, 120, 255), width=int(s * .011))
    trunk = [(c - r * .30 + r * .30 * (t / 12) ** 1.7, c + r * .80 - r * 1.05 * t / 12) for t in range(13)]
    for i in range(12): d.line([trunk[i], trunk[i + 1]], fill=(36, 26, 22, 255), width=int(s * (.030 - .0012 * i)))
    top = trunk[-1]; d.chord([c - r * .86, c + r * .66, c + r * .30, c + r * 1.10], 180, 360, fill=(36, 26, 22, 255))
    for a in (-168, -140, -98, -62, -30, 2, 24, 158):
        P, Q = [], []
        for t in range(13): u = t / 12; x = top[0] + math.cos(math.radians(a)) * r * .62 * u; y = top[1] + math.sin(math.radians(a)) * r * .48 * u + r * .42 * u * u; w = r * .060 * math.sin(math.pi * min(1, u * .92 + .06)); P.append((x, y - w)); Q.append((x, y + w))
        d.polygon(P + Q[::-1], fill=(26, 52, 40, 255))
    def ring(txt, r0, start, step, flip=False):
        f = font(XB, s * .084)
        for i, ch in enumerate(txt): a = start + i * step; g = Image.new('RGBA', (int(s * .14),) * 2, (0, 0, 0, 0)); ImageDraw.Draw(g).text((g.width / 2, g.height / 2), ch, font=f, fill=(22, 84, 104, 255), anchor='mm'); g = g.rotate(-a - 90 if not flip else -a + 90, resample=Image.BICUBIC); im.alpha_composite(g, (int(c + r0 * math.cos(math.radians(a)) - g.width / 2), int(c + r0 * math.sin(math.radians(a)) - g.height / 2)))
    ring('SUNNY SANDMOUTH', s * .412, -90 - 7 * 11.2, 11.2); ring('1983', s * .412, 90 + 1.5 * 11, -11, True); return faded(im.resize((380, 380), Image.LANCZOS), 0.34, 8, 0.09)


def brushed(w, h, seed, strokes, col=(240, 238, 228)):
    """a white patch laid on with a wide brush and household paint: thick in the middle, bristles running dry at both ends"""
    rn = random.Random(seed); a = Image.new('L', (w, h), 0); d = ImageDraw.Draw(a); m = int(h * 0.050)
    for k in range(strokes):
        y = m + (h - 2 * m) * (k + .5) / strokes; hw = (h - 2 * m) / strokes * .86; e0, e1 = m + rn.randrange(0, int(m * .8)), w - m - rn.randrange(0, int(m * .8)); lean = rn.uniform(-1, 1) * m * .10
        for j in range(int(-hw), int(hw) + 1): q = 1 - (abs(j) / hw) ** 6; x0 = e0 + (rn.random() ** 4) * m * .9 + (1 - q) * m * .8; x1 = e1 - (rn.random() ** 4) * m * 1.3 - (1 - q) * m * .8; d.line([x0, y + j - lean, x1, y + j + lean], fill=255, width=2)
    a = a.filter(ImageFilter.GaussianBlur(0.7)); tone = cloud(w, h, (110, 40), seed + 3).point([238 + v * 17 // 255 for v in range(256)]); lines = rnd_field(w // 40 + 2, h, 2, seed + 4).resize((w, h), Image.BICUBIC); t = ImageChops.multiply(tone, lines.point([244 + v * 11 // 255 for v in range(256)])); im = Image.merge('RGB', [t.point([v * c // 255 for v in range(256)]) for c in col])
    dry = ImageChops.multiply(lev(lines, 200, 235), ImageChops.invert(band(w, h, lambda u, v: ss(0.02, 0.14, u) * ss(0.98, 0.84, u)))).point([v * 3 // 4 for v in range(256)]); im.putalpha(ImageChops.multiply(a, ImageChops.invert(dry))); return im


PLATE_AT, PLATE_WH = (0.105, 0.500), (0.480, 0.372)                          # white patch on both doors, below the crease
ROOF_AT, ROOF_WH = (0.0, -0.700), (0.760, 0.600)


def bleach(im):
    """what thirty summers do to paint: pale clouds on everything that faces the sky"""
    for a0, a1, b0, b1, seed in ((-1.70, 0.28, -0.62, 0.62, 21), (0.62, 1.72, -0.74, 0.74, 22)):
        x0, y0 = T_.pt(-(b1), a0); x1, y1 = T_.pt(-(b0), a1); w, h = int(abs(x1 - x0)), int(abs(y1 - y0)); n = cloud(w // 4, h // 4, (70, 30, 9, 4), seed).resize((w, h), Image.BICUBIC); a = n.point([int(clamp(5 + 51 * ss(90, 225, v)) / 6) * 6 for v in range(256)]); edge = band(w, h, lambda u, v: ss(0, .05, u) * ss(1, .95, u) * ss(0, .06, v) * ss(1, .94, v)); art = Image.new('RGBA', (w, h), (252, 250, 243, 0)); art.putalpha(ImageChops.multiply(a, edge)); im.alpha_composite(art, (int(min(x0, x1)), int(min(y0, y1))))


def bonnet_name():
    """Leftover paint from the door and a sign brush. The second P leans a bit, like the one on the boot."""
    im = brushed(730, 324, 244, 5)
    d = ImageDraw.Draw(im)
    strokes = [[(125, 245), (116, 88), (208, 79), (243, 99), (239, 148), (207, 171), (122, 176)],
               [(344, 93), (335, 238)],
               [(443, 249), (474, 77), (578, 85), (602, 115), (583, 170), (545, 181), (465, 169)]]
    for line in strokes:
        d.line(line, fill=(35, 81, 119), width=45, joint='curve')
        for x, y in (line[0], line[-1]):
            d.line((x - 24, y, x + 22, y - 5), fill=(35, 81, 119), width=12)
    d.line([(115, 235), (112, 264)], fill=(35, 81, 119), width=5)
    return faded(im, .08, 245, .095)


def sill_repair():
    """An offcut folded over the rusty lower wing, held on by four odd screws."""
    im = Image.new('RGBA', (362, 163))
    d = ImageDraw.Draw(im)
    d.polygon([(6, 6), (336, 0), (360, 63), (353, 160), (11, 160)], fill=(67, 46, 35))
    d.polygon([(9, 12), (332, 4), (354, 65), (346, 153), (16, 154)], fill=(146, 139, 119))
    d.line([(11, 14), (332, 6), (350, 63)], fill=(199, 188, 160), width=6)
    d.line([(16, 139), (348, 138)], fill=(91, 84, 75), width=11)
    stud = fasteners.screw().resize((34, 34), Image.LANCZOS)
    for x, y in ((19, 24), (285, 16), (302, 90), (25, 95)):
        im.alpha_composite(stud, (x, y))
    return faded(im, .07, 246, .051)


def livery_decals():
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0)); d = ImageDraw.Draw(im); rn = random.Random(77); bleach(im)
    # a coach line in two brown stripes; it stops where doors and wings have been changed
    def line(ch, y0, y1):
        n = 40
        for za, zb in ((0.6955, 0.7035), (0.6845, 0.6880)): ch.poly(d, [(y0 + (y1 - y0) * i / n, za) for i in range(n + 1)] + [(y1 - (y1 - y0) * i / n, zb) for i in range(n + 1)], (66, 34, 22, 255))
    line(L_, -1.555, 0.6495); line(R_, -1.555, -0.4255); line(R_, 0.6505, 1.640)
    # boards for the number
    for ch, sd in ((R_, 5), (L_, 6)): ch.paste(im, brushed(int(PLATE_WH[0] * PPM), int(PLATE_WH[1] * PPM), sd, 7), *PLATE_AT, rot=(-0.8 if ch is R_ else 0.7))
    T_.paste(im, brushed(int(ROOF_WH[0] * PPM), int(ROOF_WH[1] * PPM), 9, 9), *ROOF_AT, rot=-89.0)
    # rust: only where water stands
    for ch, sd in ((R_, 100), (L_, 140)):
        patch(im, ch, -0.440, 0.660, 0.258, 0.352, lambda y, z: 1.00 * ss(0.312, 0.262, z) * (0.20 + 0.80 * ss(-0.10, -0.38, y) + 0.55 * ss(0.52, 0.63, y)), sd + 1, 0.46)            # foot of the door
        patch(im, ch, -0.780, 0.780, 0.200, 0.262, lambda y, z: 0.85 * ss(0.262, 0.212, z) * (0.22 + 0.78 * ss(-0.45, -0.74, y)), sd + 2, 0.42)                                       # sill
        for yw, k in ((-YW, 0.98), (YW, 0.55 if ch is R_ else 0.0)):
            if not k: continue
            def arch(y, z, yw=yw, k=k): r = math.hypot(y - yw, z - ZA) - RA; a = math.degrees(math.atan2(z - ZA, y - yw)); return k * ss(0.056, 0.004, r) * (0.40 + 0.80 * ss(85, 128, a) * ss(196, 165, a) + 0.42 * ss(28, 4, a)) if r > -0.03 else 0.0
            patch(im, ch, yw - 0.450, yw + 0.450, 0.200, 0.730, arch, sd + (3 if yw < 0 else 4), 0.45)
    y0 = -1.470; patch(im, R_, y0 - 0.055, y0 + 0.055, 0.712, 0.748, lambda y, z: 0.9 * ss(0.050, 0.010, abs(y - y0)) * ss(0.705, 0.745, z), 171, 0.56)                          # below the fuel cap, and the tear it has wept
    for off, z1, w0 in ((0.0, 0.560, 0.0125), (-0.021, 0.640, 0.0070), (0.017, 0.615, 0.0055)):
        n = 26; P = [(y0 + off + 0.002 * math.sin(i * 0.9), 0.735 - (0.735 - z1) * i / n) for i in range(n + 1)]
        for i in range(n): w = w0 * (1 - i / n) ** 0.7; R_.poly(d, [(P[i][0] - w, P[i][1]), (P[i][0] + w, P[i][1]), (P[i + 1][0] + w * .95, P[i + 1][1]), (P[i + 1][0] - w * .95, P[i + 1][1])], (112, 58, 26, clamp(225 * (1 - i / n) ** 0.55)))
    def boot(x, z): return max(0.80 * ss(0.552, 0.516, z) * (0.35 + 0.65 * max(ss(0.30, 0.48, abs(x)), ss(0.10, 0.0, abs(x + 0.08)))), 0.72 * ss(0.030, 0.004, math.hypot(x + 0.300, z - 0.655)), 0.66 * ss(0.026, 0.004, math.hypot(x - 0.292, z - 0.548)))
    w, h = int(1.16 * PPM), int(0.17 * PPM); art = rust(band(w, h, lambda u, v: boot(-0.58 + 1.16 * u, 0.675 - 0.17 * v)), 181, 0.47); B_.paste(im, art, 0.0, 0.590)
    # stone chips on the nose
    def chip(ch, a, b, r):
        x, y = ch.pt(a, b); P = [(x + r * rn.uniform(.6, 1.2) * math.cos(t), y + r * rn.uniform(.6, 1.2) * math.sin(t)) for t in (0, 1.05, 2.1, 3.15, 4.2, 5.25)]; Q = [(x + 1.55 * (p - x) - 1, y + 1.55 * (q - y) - 1) for p, q in P]; d.polygon(Q, fill=(232, 228, 214, 255)); d.polygon(P, fill=(62, 30, 18, 255))
    for k in range(120): chip(T_, rn.uniform(-0.62, 0.66), 1.695 - abs(rn.gauss(0, 0.16)), rn.uniform(1.6, 4.2))
    for k in range(60): chip(F_, rn.uniform(-0.62, 0.70), rn.uniform(0.24, 0.365) if k % 3 else rn.uniform(0.502, 0.528), rn.uniform(1.4, 3.6))
    for k in range(34): chip(R_, rn.uniform(0.655, 0.775), rn.uniform(0.26, 0.60), rn.uniform(1.0, 2.0)); chip(L_, rn.uniform(-0.76, -0.46), rn.uniform(0.27, 0.50), rn.uniform(1.0, 2.0))
    # one long scratch over the left door and the wing behind it (a gatepost, again), some short ones
    def scratch(ch, P, w):
        q = [ch.pt(a, b) for a, b in P]; d.line([(x, y + w * 0.9) for x, y in q], fill=(56, 32, 22, 255), width=max(1, int(w * 0.8)), joint='curve'); d.line(q, fill=(238, 234, 222, 255), width=int(w), joint='curve')
    P = [(0.335 - 1.08 * t, 0.7520 - 0.026 * t + 0.0045 * math.sin(t * 7.0) + 0.0016 * math.sin(t * 31)) for t in [i / 60 for i in range(61)]]; scratch(L_, [p for p in P if p[0] > -0.4245], 3.4); scratch(L_, [p for p in P if p[0] < -0.4255], 3.0); scratch(L_, [(a + 0.03, b - 0.0085) for a, b in P[14:38]], 2.0)
    scratch(R_, [(-1.02 - 0.012 * i, 0.742 + 0.0006 * i) for i in range(16)], 2.2); scratch(B_, [(0.02 + 0.010 * i, 0.722 + 0.0009 * i * i / 6) for i in range(14)], 2.0); scratch(L_, [(-1.488 - 0.010 * i, 0.624 - 0.0035 * i) for i in range(12)], 2.4)
    L_.paste(im, sill_repair(), -.577, .304, w=.252, rot=2)
    T_.paste(im, bonnet_name(), 0, 1.321, w=.610, rot=94)
    # The two old club strips are now different lengths. One was on the wing that got replaced.
    for ch, y, z, w, turn in ((R_, 1.095, .749, .334, 0), (L_, .901, .737, .223, -4)):
        club = Image.new('RGBA', (392, 118), (240, 226, 180))
        check = ImageDraw.Draw(club)
        for row in range(2):
            for i in range(7):
                if (row + i) % 2:
                    x = 7 + i * 54
                    check.rectangle((x, 6 + row * 53, x + 53, 58 + row * 53), fill=(65, 56, 44))
        ch.paste(im, faded(club, .325, 91, .145), y, z, w=w, rot=turn)
    L_.paste(im, st_go(), -.596, .569, w=.240, rot=4)
    R_.paste(im, st_beep(), -.590, .587, w=.231, rot=-5)
    L_.paste(im, st_palm(), -1.500, .800, w=.112, rot=-7)
    B_.paste(im, st_go(), .409, .751, w=.200, rot=-7)
    # name of the works, small; where the last letter of the name used to sit straight, a line of old glue
    B_.paste(im, text_img('WADE', 90, K, 'FiraSans-Medium.ttf', track=26), -0.3700, 0.6865, w=0.104)
    # comb of ink bars for the letters on the tailgate, clean white for nothing in particular
    x, y = px(LY.INK)
    for k in range(-1, 2): d.rectangle([x + k * 44 - 5, y - 34, x + k * 44 + 5, y + 34], fill=(20, 18, 17, 255))
    im.save(OUT + 'livery_decals.webp', quality=88, alpha_quality=80, method=6)


# ------------------------------------------------------------------ numbers painted by hand
STROKES = {
    '0': [[(.50, .05), (.24, .12), (.13, .35), (.12, .62), (.23, .88), (.50, .95), (.77, .88), (.88, .62), (.87, .35), (.76, .12), (.48, .05)]],
    '1': [[(.26, .24), (.44, .14), (.56, .05)], [(.55, .05), (.54, .50), (.55, .95)]],
    '2': [[(.15, .28), (.22, .11), (.48, .05), (.76, .13), (.82, .31), (.68, .52), (.40, .74), (.17, .92)], [(.14, .92), (.50, .925), (.89, .90)]],
    '3': [[(.17, .17), (.38, .06), (.66, .07), (.80, .22), (.72, .39), (.44, .465)], [(.44, .465), (.76, .53), (.87, .71), (.74, .89), (.44, .95), (.15, .84)]],
    '4': [[(.66, .05), (.42, .36), (.12, .655)], [(.10, .66), (.50, .655), (.92, .63)], [(.67, .30), (.66, .62), (.67, .95)]],
    '5': [[(.25, .07), (.22, .28), (.19, .46)], [(.23, .075), (.50, .075), (.82, .06)], [(.19, .46), (.46, .37), (.75, .44), (.87, .66), (.74, .88), (.44, .95), (.14, .85)]],
    '6': [[(.74, .07), (.46, .15), (.23, .39), (.14, .66), (.25, .89), (.50, .95), (.76, .87), (.85, .68), (.72, .50), (.48, .46), (.22, .59)]],
    '7': [[(.13, .09), (.50, .085), (.88, .07)], [(.87, .075), (.66, .38), (.47, .68), (.40, .95)]],
    '8': [[(.74, .20), (.52, .055), (.26, .15), (.26, .33), (.50, .47), (.76, .61), (.83, .78), (.68, .92), (.45, .95), (.21, .85), (.18, .68), (.36, .51), (.62, .38), (.77, .24)]],
    '9': [[(.80, .36), (.62, .51), (.36, .52), (.17, .38), (.17, .18), (.38, .055), (.64, .07), (.81, .24), (.83, .48), (.74, .74), (.54, .95)]]}


def crm(P, n):
    p = [tuple(2 * a - b for a, b in zip(P[0], P[1]))] + list(P) + [tuple(2 * a - b for a, b in zip(P[-1], P[-2]))]; out = []
    for i in range(1, len(p) - 2):
        for k in range(n): t = k / n; out.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - e) * t * t + (3 * b - a - 3 * c + e) * t ** 3) for a, b, c, e in zip(p[i - 1], p[i], p[i + 1], p[i + 2])))
    return out + [tuple(P[-1])]


def digits():
    """a two-inch brush and black gloss: bristles at both ends of every stroke, one drip on the 4 and the 7"""
    q = 3; w, h = 2048, 256; cell = w / 10; sheet = Image.new('L', (w * q, h * q), 0); d = ImageDraw.Draw(sheet); bw = 0.150 * h * q
    for i in range(10):
        rn = random.Random(40 + i); x0 = i * cell * q; mx, my = 25 * q, 22 * q; at = lambda p: (x0 + mx + p[0] * (cell * q - 2 * mx), my + p[1] * (h * q - 2 * my))
        for st in STROKES[str(i)]:
            c = [at(p) for p in crm(st, 14)]; n = len(c); nb = 26
            for b in range(nb):
                o = (b / (nb - 1) - .5) * bw; s0 = rn.random() ** 2.2 * bw * .30; s1 = rn.random() ** 1.6 * bw * .62; L = [0]
                for u, v in zip(c, c[1:]): L.append(L[-1] + math.hypot(v[0] - u[0], v[1] - u[1]))
                P = []
                for k in range(n):
                    if L[k] < s0 - bw * .16 or L[k] > L[-1] - s1 + bw * .30: continue
                    a, e = c[max(0, k - 1)], c[min(n - 1, k + 1)]; dx, dy = e[0] - a[0], e[1] - a[1]; l = math.hypot(dx, dy) or 1; f = 1 + .06 * math.sin(k * .5 + i); P.append((c[k][0] - dy / l * o * f, c[k][1] + dx / l * o * f))
                if len(P) > 1:
                    d.line(P, fill=255, width=int(bw / nb * 1.7), joint='curve')
                    for e in (P[0], P[-1]): r = bw / nb * .85; d.ellipse([e[0] - r, e[1] - r, e[0] + r, e[1] + r], fill=255)
        if i in (4, 7):
            p = at((.67, .93) if i == 4 else (.42, .93)); d.line([p, (p[0] + 1, p[1] + 13 * q)], fill=255, width=3 * q); d.ellipse([p[0] - 2.4 * q, p[1] + 11 * q, p[0] + 2.8 * q, p[1] + 17 * q], fill=255)
    a = sheet.resize((w, h), Image.LANCZOS); im = Image.new('RGBA', (w, h), (255, 255, 255, 0)); im.putalpha(a); im.save(OUT + 'digits.png'); S = LY.S; places = []
    for name, uv in (('door_right', LY.uv_right(*PLATE_AT)), ('door_left', LY.uv_left(*PLATE_AT))): places.append(dict(name=name, u=round(uv[0], 5), v=round(uv[1], 5), width=round(0.418 * S, 5), height=round(0.268 * S, 5), angle=0.0, color=[0.012, 0.012, 0.014]))
    uv = LY.uv_top(*ROOF_AT); places.append(dict(name='roof', u=round(uv[0], 5), v=round(uv[1], 5), width=round(0.660 * S, 5), height=round(0.440 * S, 5), angle=round(-math.pi / 2, 6), color=[0.012, 0.012, 0.014]))
    for p in places: p['v'] = round(1 - p['v'], 5); p['angle'] = -p['angle'] or 0.0              # the game counts v from the top of the picture
    json.dump(places, open(OUT + 'number.json', 'w'), indent=1)


# ------------------------------------------------------------------ height -> normal
def normal_from_height(h, strength=2.0):
    """h: 'L' picture. OpenGL normal map (green up)."""
    h = h.convert('L'); dx = h.filter(ImageFilter.Kernel((3, 3), [-1, 0, 1, -2, 0, 2, -1, 0, 1], scale=2, offset=128)); dy = h.filter(ImageFilter.Kernel((3, 3), [-1, -2, -1, 0, 0, 0, 1, 2, 1], scale=2, offset=128)); k = strength / 255.0 * 2; ev = ImageMath.lambda_eval
    fx = ev(lambda a: (a['float'](a['dx']) - 128) * k, dx=dx); fy = ev(lambda a: (a['float'](a['dy']) - 128) * k, dy=dy); ln = ev(lambda a: (a['fx'] ** 2 + a['fy'] ** 2 + 1) ** 0.5, fx=fx, fy=fy)
    r = ev(lambda a: a['convert']((-a['fx'] / a['ln'] * 0.5 + 0.5) * 255 + .5, 'L'), fx=fx, ln=ln); g = ev(lambda a: a['convert']((a['fy'] / a['ln'] * 0.5 + 0.5) * 255 + .5, 'L'), fy=fy, ln=ln); bl = ev(lambda a: a['convert']((1.0 / a['ln'] * 0.5 + 0.5) * 255 + .5, 'L'), ln=ln); return Image.merge('RGB', (r, g, bl))


def save_nrm(im, name): im.save(OUT + name, quality=dict(paint_nrm=80, interior_nrm=80, tyre_nrm=84).get(name[:-4], 88), subsampling=0 if name != 'interior_nrm.jpg' else 2, optimize=True)


def paint_nrm():
    """what is too small to model: bubbles under the paint at the rust, brush marks of the boards"""
    s = 2048; k = s / N; hgt = Image.new('L', (s, s), 128); d = ImageDraw.Draw(hgt); rn = random.Random(12)
    dec = Image.open(OUT + 'livery_decals.webp').convert('RGBA').resize((s, s), Image.BILINEAR); a = dec.getchannel('A'); lum = dec.convert('L')
    dark = ImageChops.multiply(lev(ImageChops.invert(lum), 110, 200), lev(a, 200, 250)); rough = cloud(s, s, (3, 2), 6); hgt = Image.composite(ImageChops.add(hgt, rough, 2.0, 6), hgt, dark.point([v * 90 // 255 for v in range(256)])); d = ImageDraw.Draw(hgt); blob = Image.new('L', (s, s), 0); db = ImageDraw.Draw(blob)
    def bub(ch, a_, b_, r): x, y = ch.pt(a_, b_); x *= k; y *= k; db.ellipse([x - r, y - r, x + r, y + r], fill=rn.randrange(120, 256))
    for i in range(40): bub(B_, rn.choice((-1, 1)) * (0.555 - abs(rn.gauss(0, 0.09))), 0.514 + abs(rn.gauss(0, 0.011)), rn.uniform(0.9, 2.6))
    for i in range(14): bub(B_, -0.300 + rn.gauss(0, 0.016), 0.655 + rn.gauss(0, 0.009), rn.uniform(0.9, 2.2))
    for ch in (R_, L_):
        for i in range(24): t = math.radians(rn.gauss(140, 20)); r = RA + 0.012 + abs(rn.gauss(0, 0.017)); bub(ch, -YW + r * math.cos(t), ZA + r * math.sin(t), rn.uniform(1.2, 3.2))
        for i in range(12): bub(ch, rn.uniform(-0.41, -0.20), 0.272 + abs(rn.gauss(0, 0.020)), rn.uniform(1.2, 3.0))
    blob = blob.filter(ImageFilter.GaussianBlur(1.0)); hgt = ImageChops.add(hgt, blob.point([v * 26 // 255 for v in range(256)])); save_nrm(normal_from_height(hgt.filter(ImageFilter.GaussianBlur(0.6)), 2.2), 'paint_nrm.jpg')


# ------------------------------------------------------------------ tyre, plates
def tyre():
    w, h = 2048, 512; col = Image.new('RGB', (w, h), (27, 27, 28)); d = ImageDraw.Draw(col); hgt = Image.new('L', (w, h), 128); dh = ImageDraw.Draw(hgt); rgh = Image.new('L', (w, h), 215); dr = ImageDraw.Draw(rgh); t0, t1 = int(h * .335), int(h * .665); d.rectangle([0, t0, w, t1], fill=(31, 30, 29)); dr.rectangle([0, t0, w, t1], fill=232); dh.rectangle([0, t0, w, t1], fill=96)
    for v in (0.06, 0.10, 0.30, 0.70, 0.90, 0.94): dh.line([0, v * h, w, v * h], fill=165, width=3)
    for v in (0.325, 0.675):
        for k in range(76): x = k * w / 76; dh.rectangle([x, v * h - 9, x + 6, v * h + 9], fill=175)
    for half in (0, 1):
        strip = Image.new('L', (w, int(h * 0.2)), 0); words = [fit(text_img(txt, hh, (255, 255, 255, 255), fnt), h=hh) for txt, fnt, hh in (('TARN', XBI, 62), ('MUDLARK', XB, 46), ('145/80 R13', CB, 34), ('TARN', XBI, 62), ('MUDLARK', XB, 46), ('ALL WEATHERS, MOSTLY', CB, 26))]
        gap = (w - sum(q.width for q in words)) / len(words); x = gap / 2; assert gap > 60, gap                                              # once round, and no word over the seam
        for q in words: strip.paste(255, (int(x), (strip.height - q.height) // 2), q.getchannel('A')); x += q.width + gap
        strip = strip.rotate(180) if half else strip; y0 = int(h * (0.745 if half == 0 else 0.055)); m = strip.filter(ImageFilter.GaussianBlur(0.8)); hgt.paste(ImageChops.lighter(hgt.crop((0, y0, w, y0 + strip.height)), ImageChops.add(Image.new('L', strip.size, 128), m.point(lambda v: int(v * .45)))), (0, y0)); col.paste((48, 48, 49), (0, y0), m.point(lambda v: int(v * .75))); rgh.paste(190, (0, y0), m)
    nz = cloud(w, h, (3, 2), 2).point([v // 22 for v in range(256)]); col = ImageChops.add(col, Image.merge('RGB', (nz,) * 3)); dust = Image.new('RGB', (w, h), (88, 76, 62)); groove = hgt.point(lambda v: 255 if v < 110 else 0).filter(ImageFilter.GaussianBlur(2)); col = Image.composite(dust, col, groove.point(lambda v: int(v * .40)))
    col.save(OUT + 'tyre_col.webp', quality=86, method=6); save_nrm(normal_from_height(hgt.filter(ImageFilter.GaussianBlur(1.0)), 3.0), 'tyre_nrm.jpg'); rgh.resize((1024, 256)).save(OUT + 'tyre_rgh.webp', quality=80)


def pip_badge(s, col, w=0.085):
    """a round apple pip and its small stalk, in two strokes"""
    q = 4; S = s * q; im = Image.new('RGBA', (S, S), tuple(col[:3]) + (0,)); d = ImageDraw.Draw(im); R = S * .40; cx, cy = S * .47, S * .60; t = [0.18 + (2 * math.pi - 0.16) * k / 40 for k in range(41)]
    for P in ([(cx + .80 * R * math.sin(a) * (1 - .24 * math.cos(a)), cy + .20 * R * 0 - .80 * R * math.cos(a)) for a in t], [(cx - .02 * R, cy - .50 * R), (cx + .04 * R, cy - .82 * R), (cx + .20 * R, cy - 1.12 * R), (cx + .46 * R, cy - 1.30 * R)]):
        d.line(P, fill=col, width=int(S * w), joint='curve')
        for e in (P[0], P[-1]): r = S * w / 2; d.ellipse([e[0] - r, e[1] - r, e[0] + r, e[1] + r], fill=col)
    return im.resize((s, s), Image.LANCZOS)


def grime(im, seed, k=0.20):
    n = cloud(im.width, im.height, (im.width / 9, im.width / 30, 5), seed); e = Image.new('L', im.size, 0); ImageDraw.Draw(e).rectangle([im.width * .02, im.height * .05, im.width * .98, im.height * .95], fill=255); e = ImageChops.invert(e.filter(ImageFilter.GaussianBlur(im.height * .06))); m = ImageChops.add(lev(n, 120, 255), e, 1.6); return Image.composite(Image.new('RGB', im.size, (92, 78, 60)), im, m.point([clamp(v * k) for v in range(256)]))


def plate():
    im = Image.new('RGB', (1024, 1024), (236, 236, 232)); reg = 'FOC 82Y'
    for y0, bg, sd in ((0, (238, 238, 232), 1), (215, (242, 190, 28), 2)):
        p = Image.new('RGB', (1024, 215), bg); d = ImageDraw.Draw(p); d.rounded_rectangle([7, 7, 1016, 207], radius=18, outline=(16, 16, 16), width=7); t = fit(text_img(reg, 150, (14, 14, 14, 255), CB, track=14), h=136); t = t if t.width < 900 else fit(t, w=900); p.paste(t, ((1024 - t.width) // 2, (215 - t.height) // 2 - 6), t); f = font(CB, 19); d.text((512, 194), 'ALDER & PIKE MOTORS', fill=(30, 30, 30), font=f, anchor='mm'); p = grime(p, sd, 0.30); im.paste(p, (0, y0))
    s = Image.new('RGB', (1024, 184), (28, 92, 66)); d = ImageDraw.Draw(s); d.rounded_rectangle([8, 8, 1015, 175], radius=20, outline=(240, 236, 220), width=5); d.text((512, 68), 'ALDER & PIKE MOTORS', fill=(244, 240, 224), font=font(XB, 74), anchor='mm'); d.text((512, 134), 'good used cars, and some others', fill=(238, 200, 96), font=font('FiraSans-Medium.ttf', 41), anchor='mm'); im.paste(grime(s, 3, 0.10), (0, 430))
    s = Image.new('RGB', (1024, 184), (240, 234, 214)); d = ImageDraw.Draw(s); d.text((512, 62), 'HONK IF PARTS', fill=(176, 36, 26), font=font(XB, 84), anchor='mm'); d.text((512, 132), 'FALL OFF', fill=(28, 28, 30), font=font(XB, 66), anchor='mm'); im.paste(grime(s, 4, 0.22), (0, 614)); im.save(OUT + 'plate_col.webp', quality=90, method=6)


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
EXTRA = dict(felt=(46, 118, 62), dot=(236, 234, 222), dog=(126, 78, 42), snout=(222, 196, 154), collar=(178, 34, 30), nose=(18, 15, 14), foam=(196, 156, 84), tape=(168, 170, 172), knob=(40, 36, 34), note=(246, 226, 104), orange=(206, 104, 36), rubber=(26, 26, 27), chalk=(206, 198, 178), wood=(134, 90, 52), blue=(44, 86, 134), putty=(150, 142, 126))


def interior():
    """strips: vinyl 0-320, checked cloth 320-416, tartan 416-512, headliner 512-672, glove leather 672-800, string knit 800-848, towelling 848-896, sixteen plain colours, eight plain colours of the kit"""
    import paint as P
    s = 1024; vin = (47, 37, 31); col = Image.new('RGB', (s, s), vin); hgt = Image.new('L', (s, s), 128); rgh = Image.new('L', (s, s), 160); g = P.pat('leather', 1024, 384); gray = lambda im: Image.merge('RGB', (im,) * 3)
    col.paste(P.hide(vin, 320, 0, .82, 1.18), (0, 0)); hgt.paste(g.point(lambda v: 92 + v * 66 // 255), (0, 0)); rgh.paste(g.point(lambda v: 180 - v * 40 // 255), (0, 0))
    def woven(h, pick, seed):
        w = Image.new('RGB', (s, h)); w.putdata([pick(x, y) for y in range(h) for x in range(s)]); n = rnd_field(s, h, 2, seed).point([214 + v * 41 // 255 for v in range(256)]); return ImageChops.multiply(w, gray(n))
    tri = lambda a, p: abs((a + p / 2) % p - p / 2)                                       # distance from the nearest multiple of p: the same on both sides of every fold
    def check(x, y):
        a, b = tri(x, 64) < 15, tri(y, 48) < 11; th = (x // 2 + y // 2) % 2; c = (92, 50, 26) if a and b else ((196, 104, 40) if th else (106, 58, 30)) if a else ((196, 104, 40) if not th else (106, 58, 30)) if b else (206, 168, 112); fine = tri(x, 64) > 29 or tri(y, 48) > 22; return (112, 60, 34) if fine and th else c
    def tartan(x, y):
        def one(a, p): t = tri(a, p); return (150, 30, 30) if t > p * .30 else (24, 62, 46) if t > p * .10 else (22, 30, 60)
        A, B = one(x, 128), one(y, 96); th = (x // 2 + y // 2) % 2; c = A if th else B; t1, t2 = tri(x, 128), tri(y, 96); return (226, 204, 120) if (abs(t1 - 50) < 1.6 and th) or (abs(t2 - 38) < 1.6 and not th) else (222, 218, 204) if (t1 < 1.6 and th) or (t2 < 1.6 and not th) else c
    weave = Image.new('L', (s, 192)); weave.putdata([150 if (x // 2 + y // 2) % 2 else 108 for y in range(192) for x in range(s)])
    col.paste(woven(96, check, 3), (0, 320)); col.paste(woven(96, tartan, 4), (0, 416)); hgt.paste(weave, (0, 320)); rgh.paste(236, (0, 320, s, 512))
    lin = (176, 162, 138); su = P.pat('suede', 1024, 224).crop((0, 0, 1024, 160)); hl = ImageOps.colorize(su, P.mul(lin, .86), P.mul(lin, 1.10), lin); pin = Image.new('L', (s, 160), 255); dp = ImageDraw.Draw(pin)
    for y in range(0, 160, 8):
        for x in range((y // 8 % 2) * 4, s, 8): dp.point([x, y, x + 1, y], fill=170)
    col.paste(ImageChops.multiply(hl, gray(pin)), (0, 512)); hgt.paste(ImageChops.multiply(su.point(lambda v: 130 + v * 20 // 255), pin), (0, 512)); rgh.paste(230, (0, 512, s, 672))
    col.paste(P.hide((146, 98, 58), 128, 60, .70, 1.12), (0, 672)); hgt.paste(g.crop((0, 60, s, 188)).point(lambda v: 82 + v * 80 // 255), (0, 672)); rgh.paste(178, (0, 672, s, 800))
    def knit(x, y): u, v = (x % 12) / 12, ((y + (6 if (x // 12) % 2 else 0)) % 12) / 12; return .55 + .45 * math.sin(math.pi * u) * math.sin(math.pi * v) ** .6
    kn = Image.new('L', (s, 48)); kn.putdata([int(255 * knit(x, y)) for y in range(48) for x in range(s)]); col.paste(ImageOps.colorize(kn, (120, 104, 76), (232, 216, 178)), (0, 800)); hgt.paste(kn.point(lambda v: 70 + v * 110 // 255), (0, 800)); rgh.paste(236, (0, 800, s, 848))
    tw = cloud(s, 48, (4, 2), 8); st = Image.new('RGB', (s, 48)); st.putdata([((74, 116, 146) if tri(x, 64) < 14 else (214, 206, 186)) for y in range(48) for x in range(s)]); col.paste(ImageChops.multiply(st, gray(tw.point([176 + v * 79 // 255 for v in range(256)]))), (0, 848)); hgt.paste(tw.point([90 + v * 80 // 255 for v in range(256)]), (0, 848)); rgh.paste(248, (0, 848, s, 896)); d = ImageDraw.Draw(col); dr = ImageDraw.Draw(rgh); dh = ImageDraw.Draw(hgt); dh.rectangle([0, 896, s, s], fill=128)
    for i, (k, c) in enumerate(EXTRA.items()): d.rectangle([i * 64, 896, i * 64 + 63, 929], fill=c); dr.rectangle([i * 64, 896, i * 64 + 63, 929], fill=235 if k in ('felt', 'dog', 'snout', 'foam', 'note') else 150)
    for i, (c, r) in enumerate((((17, 16, 16), 150), ((168, 26, 22), 140), ((214, 198, 164), 210), ((234, 230, 216), 220), ((33, 28, 25), 170), ((150, 104, 62), 170), ((226, 226, 220), 180), ((214, 136, 30), 150))): d.rectangle([i * 128, 930, i * 128 + 127, 1023], fill=c); dr.rectangle([i * 128, 930, i * 128 + 127, 1023], fill=r)
    col.save(OUT + 'interior_col.webp', quality=90, method=6); save_nrm(normal_from_height(hgt.filter(ImageFilter.GaussianBlur(.6)), 1.5), 'interior_nrm.jpg'); rgh.resize((512, 512), Image.BILINEAR).save(OUT + 'interior_rgh.webp', quality=82)


def metal():
    import paint as P
    P.metal(save_nrm, normal_from_height, OUT, turned=False)


def dash():
    """dials, warning lamps, heater, notes and labels: places in art/cockpit/kit.py and interior.py"""
    import paint as P
    s = 1024; col = Image.new('RGB', (s, s), (20, 18, 17)); ink = (238, 234, 216); F = dict(ink=ink, ground=(13, 12, 12), fnt=P.CB, ring=False); bad = pip_badge(54, (206, 196, 164, 255), 0.095)
    col.paste(P.face(384, 8, 1, 1, red=6.4, unit='x1000', numsize=.185, zone=[(6.4, 8, (200, 44, 28))], mark=(bad, .335), **F), (0, 0)); col.paste(P.face(384, 160, 20, 1, unit='km/h', numsize=.142, mark=(bad, .335), **F), (384, 0))
    # strip of warning lamps: oil, battery, brake, choke, full beam, turn. One of them has been on since they bought it
    k = 4; im = Image.new('RGB', (512 * k, 64 * k), (15, 14, 14)); d = ImageDraw.Draw(im); L = k
    for i, (c, lit) in enumerate((((196, 36, 26), 0), ((196, 36, 26), 0), ((196, 36, 26), 0), ((226, 148, 26), 1), ((44, 96, 200), 0), ((40, 160, 72), 0))):
        x = (42 + 85.6 * i) * L; y = 32 * L; q = 1.0 if lit else .30; d.rounded_rectangle([x - 34 * L, 8 * L, x + 34 * L, 56 * L], radius=7 * L, fill=P.mul(c, q)); o = (250, 240, 214) if lit else P.mul(c, .95); w = 3 * L
        if i == 0: d.polygon([(x - 18 * L, y - 2 * L), (x + 8 * L, y - 2 * L), (x + 20 * L, y - 10 * L), (x + 12 * L, y + 11 * L), (x - 14 * L, y + 11 * L)], outline=o, width=w); d.line([x - 8 * L, y - 2 * L, x - 8 * L, y - 9 * L], fill=o, width=w)
        elif i == 1: d.rectangle([x - 18 * L, y - 8 * L, x + 18 * L, y + 12 * L], outline=o, width=w); d.line([x - 12 * L, y + 2 * L, x - 4 * L, y + 2 * L], fill=o, width=w); d.line([x + 4 * L, y + 2 * L, x + 12 * L, y + 2 * L], fill=o, width=w); d.line([x + 8 * L, y - 2 * L, x + 8 * L, y + 6 * L], fill=o, width=w)
        elif i == 2: d.ellipse([x - 13 * L, y - 13 * L, x + 13 * L, y + 13 * L], outline=o, width=w); d.text((x, y), '!', fill=o, font=P.font(P.CB, 22 * L), anchor='mm'); d.arc([x - 20 * L, y - 20 * L, x + 20 * L, y + 20 * L], 140, 220, fill=o, width=w); d.arc([x - 20 * L, y - 20 * L, x + 20 * L, y + 20 * L], -40, 40, fill=o, width=w)
        elif i == 3: d.ellipse([x - 15 * L, y - 12 * L, x + 15 * L, y + 12 * L], outline=o, width=w); d.line([x, y - 17 * L, x, y + 17 * L], fill=o, width=w)
        elif i == 4: d.chord([x - 6 * L, y - 13 * L, x + 22 * L, y + 13 * L], 90, 270, outline=o, width=w); [d.line([x - 20 * L, y + j * 6 * L, x - 6 * L, y + j * 6 * L], fill=o, width=w) for j in (-1, 0, 1)]
        else: d.polygon([(x - 22 * L, y), (x - 9 * L, y - 12 * L), (x - 9 * L, y + 12 * L)], fill=o); d.polygon([(x + 22 * L, y), (x + 9 * L, y - 12 * L), (x + 9 * L, y + 12 * L)], fill=o)
    col.paste(im.resize((512, 64), Image.LANCZOS), (0, 640))
    # heater: three slots, blue to red, a fan, a windscreen
    im = Image.new('RGB', (512 * 3, 256 * 3), (24, 22, 21)); d = ImageDraw.Draw(im); q = 3
    for j, y in enumerate((52, 128, 204)):
        for x in range(96, 440):
            f = (x - 96) / 344; h = 5 + 9 * f if j else 7; c = (int(40 + 170 * f), int(84 - 40 * f), int(190 - 160 * f)) if j == 0 else (206, 200, 182); d.line([x * q, (y + 26 - h / 2) * q, x * q, (y + 26 + h / 2) * q], fill=c, width=q)
        if j == 0: d.text((48 * q, y * q), 'COLD', fill=(120, 160, 220), font=P.font(P.CB, 24 * q), anchor='mm'); d.text((478 * q, y * q), 'LESS', fill=(222, 120, 90), font=P.font(P.CB, 24 * q), anchor='mm')
        if j == 1: d.text((48 * q, y * q), 'FEET', fill=ink, font=P.font(P.CB, 24 * q), anchor='mm'); d.text((478 * q, y * q), 'FACE', fill=ink, font=P.font(P.CB, 24 * q), anchor='mm')
        if j == 2: d.text((48 * q, y * q), 'OFF', fill=ink, font=P.font(P.CB, 24 * q), anchor='mm'); d.text((478 * q, y * q), 'GALE', fill=ink, font=P.font(P.CB, 24 * q), anchor='mm')
    col.paste(im.resize((512, 256), Image.LANCZOS), (512, 512))
    col.paste(P.tape_label((384, 64), ['SECOND GEAR: ASK NICELY'], [(24, 62, 142)], k=.56), (0, 704)); col.paste(P.tape_label((384, 64), ['PUSH', 'PULL', 'PRAY'], [(158, 24, 24), (14, 14, 15), (24, 62, 142)], k=.60), (0, 768))
    # sticky note for learners
    im = Image.new('RGB', (256 * 3, 256 * 3), EXTRA['note']); d = ImageDraw.Draw(im); f = P.font('FiraSans-MediumItalic', 118); d.rectangle([0, 0, 768, 150], fill=(236, 212, 88))
    for i, t in enumerate(('MIRROR', 'SIGNAL', 'GO!')): d.text((384 + (8, -14, 6)[i], 235 + 185 * i), t, fill=(34, 48, 110), font=f if i < 2 else P.font('FiraSans-ExtraBoldItalic', 150), anchor='mm')
    d.line([150, 690, 380, 716, 640, 686], fill=(190, 40, 34), width=14, joint='curve'); col.paste(im.rotate(0).resize((256, 256), Image.LANCZOS), (768, 0))
    # certificate disc in the corner of the windscreen, horn button, gear pattern
    im = Image.new('RGB', (768, 768), (20, 18, 17)); d = ImageDraw.Draw(im); d.ellipse([10, 10, 757, 757], fill=(222, 214, 190)); d.ellipse([40, 40, 727, 727], outline=(52, 104, 84), width=16); d.text((384, 250), 'PASSED', fill=(52, 104, 84), font=P.font(P.CB, 150), anchor='mm'); d.text((384, 410), '12  82', fill=(40, 40, 44), font=P.font(P.CB, 190), anchor='mm'); d.text((384, 570), 'only just', fill=(150, 50, 40), font=P.font('FiraSans-MediumItalic', 110), anchor='mm'); col.paste(im.resize((256, 256), Image.LANCZOS), (768, 256))
    im = Image.new('RGB', (768, 768), (24, 21, 20)); b = pip_badge(520, (214, 204, 172, 255), 0.075); im.paste(b, (124, 124), b); ImageDraw.Draw(im).ellipse([24, 24, 743, 743], outline=(120, 112, 96), width=12); col.paste(im.resize((256, 256), Image.LANCZOS), (768, 768))
    im = Image.new('RGB', (768, 768), (30, 27, 25)); d = ImageDraw.Draw(im); w = (232, 228, 212); [d.line([x, 240, x, 528], fill=w, width=26) for x in (214, 384, 554)]; d.line([214, 384, 554, 384], fill=w, width=26); [d.text((x, y), t, fill=w, font=P.font(P.CB, 150), anchor='mm') for x, y, t in ((214, 150, '1'), (384, 150, '3'), (554, 150, '5'), (214, 622, '2'), (384, 622, '4'), (554, 622, 'R'))]; col.paste(im.resize((256, 256), Image.LANCZOS), (0, 384))
    col.paste(P.engraved((384, 128), [('WADE MOTOR WORKS', .5, .27, .19, P.CB), ('MODEL PIP     No 10082', .5, .52, .17, P.CS), ('KEEP AWAY FROM WATER', .5, .77, .115, P.CM)], ground=(168, 168, 166), ink=(20, 20, 22)), (384, 768)); d = ImageDraw.Draw(col)
    for i, c in enumerate(((12, 11, 11), P.CREAM, (206, 30, 22), (240, 104, 20), (236, 236, 230), (92, 92, 96), (28, 26, 25), (40, 150, 70))): d.rectangle([i * 64, 960, i * 64 + 63, 1023], fill=c)
    col.save(OUT + 'dash_col.webp', quality=92, method=6); Image.new('L', (64, 64), 150).save(OUT + 'dash_rgh.webp', quality=88)


def suit():
    """overalls in faded workshop blue, plain; the four plain fields are where interior.py looks"""
    s = 512; im = Image.new('RGB', (s, s), (62, 86, 116)); d = ImageDraw.Draw(im); d.rectangle([256, 384, 383, 511], fill=(32, 31, 32)); d.rectangle([384, 384, 511, 511], fill=(176, 60, 34)); d.rectangle([256, 256, 511, 383], fill=(228, 224, 210)); n = cloud(s, s, (60, 16, 3), 9).point([214 + v * 41 // 255 for v in range(256)]); im = ImageChops.multiply(im, Image.merge('RGB', (n,) * 3)); im.save(OUT + 'suit_col.webp', quality=88, method=6)
    h = Image.new('L', (s, s), 128); dh = ImageDraw.Draw(h); [dh.line([0, k, s, k + 14], fill=104, width=3) for k in range(0, s, 46)]; h = ImageChops.add(h, cloud(s, s, (9, 3), 13).point([v // 7 for v in range(256)])); save_nrm(normal_from_height(h.filter(ImageFilter.GaussianBlur(1.0)), 1.5), 'suit_nrm.jpg'); Image.new('L', (64, 64), 226).save(OUT + 'suit_rgh.webp', quality=80)


def materials_json():
    t = lambda **k: k
    M = {
        'paint': dict(base=[0.8, 0.8, 0.8], roughness=0.42, metallic=0.0, clearcoat=1.0, textures=t(mask='livery_mask.png', decals='livery_decals.webp', normal='paint_nrm.jpg'), note='base = mask.r*primary + mask.g*secondary + mask.b*accent, then decals over by alpha'),
        'trim': dict(base=[0.030, 0.027, 0.026], roughness=0.656, metallic=0.0, clearcoat=0.0, note='black plastic gone grey'),
        'metal_bright': dict(base=[0.80, 0.80, 0.82], roughness=0.25, metallic=1.0, clearcoat=0.0, textures=t(color='metal_col.webp', normal='metal_nrm.jpg', roughness='metal_rgh.webp')),
        'metal_dark': dict(base=[0.134, 0.104, 0.084], roughness=0.485, metallic=1.0, clearcoat=0.0),
        'rim': dict(base=[0.433, 0.421, 0.382], roughness=0.458, metallic=0.25, clearcoat=0.19, road=[.338, .331, .306, .529, .31], note='silver steel wheels, sticky silver tape'),
        'tyre': dict(base=[1, 1, 1], roughness=0.85, metallic=0.0, clearcoat=0.0, textures=t(color='tyre_col.webp', normal='tyre_nrm.jpg', roughness='tyre_rgh.webp')),
        'disc': dict(base=[0.36, 0.33, 0.31], roughness=0.38, metallic=1.0, clearcoat=0.0),
        'caliper': dict(base=[0.101, 0.106, 0.113], roughness=0.608, metallic=0.0, clearcoat=0.0, note='dull grey plastic and paint: bumper ends, lamp bar, plumbing'),
        'glass': dict(base=[0.72, 0.80, 0.76], roughness=0.0, metallic=0.0, clearcoat=0.0, opacity=0.25, note='thin tinted glass, double sided'),
        'lamp_glass': dict(base=[0.96, 0.96, 0.96], roughness=0.02, metallic=0.0, clearcoat=0.0, opacity=0.15, textures=t(normal='lamp_flute_nrm.jpg'), note='uv = metres x 6 across the car'),
        'mirror': dict(base=[0.9, 0.9, 0.9], roughness=0.02, metallic=1.0, clearcoat=0.0), 'lamp_reflector': dict(base=[0.93, 0.93, 0.93], roughness=0.06, metallic=1.0, clearcoat=0.0),
        'lamp_head': dict(base=[1.0, 0.858, 0.600], roughness=0.245, metallic=0.0, clearcoat=0.0, emissive=[1.0, 0.90, 0.72]), 'lamp_drive': dict(base=[1.0, 0.95, 0.84], roughness=0.2, metallic=0.0, clearcoat=0.0, emissive=[1.0, 0.92, 0.76]),
        'lamp_tail': dict(base=[0.280, 0.011, 0.006], roughness=0.29, metallic=0.0, clearcoat=0.6, emissive=[1.0, 0.03, 0.02]), 'lamp_brake': dict(base=[0.459, 0.022, 0.010], roughness=0.22, metallic=0.0, clearcoat=0.6, emissive=[1.0, 0.04, 0.02]),
        'lamp_reverse': dict(base=[0.50, 0.50, 0.49], roughness=0.35, metallic=0.0, clearcoat=0.4, emissive=[1.0, 1.0, 0.95]), 'lamp_indicator': dict(base=[0.789, 0.222, 0.028], roughness=0.24, metallic=0.0, clearcoat=0.6, emissive=[1.0, 0.45, 0.02]),
        'interior': dict(base=[1, 1, 1], roughness=0.6, metallic=0.0, clearcoat=0.0, textures=t(color='interior_col.webp', normal='interior_nrm.jpg', roughness='interior_rgh.webp')), 'dash': dict(base=[1, 1, 1], roughness=0.7, metallic=0.0, clearcoat=0.0, textures=t(color='dash_col.webp', roughness='dash_rgh.webp')),
        'harness': dict(base=[0.055, 0.075, 0.130], roughness=0.85, metallic=0.0, clearcoat=0.0), 'cage': dict(base=[0.255, 0.285, 0.293], roughness=0.446, metallic=0.0, clearcoat=0.2),
        'suit': dict(base=[1, 1, 1], roughness=0.88, metallic=0.0, clearcoat=0.0, textures=t(color='suit_col.webp', normal='suit_nrm.jpg', roughness='suit_rgh.webp')), 'helmet': dict(base=[0.80, 0.78, 0.70], roughness=0.30, metallic=0.0, clearcoat=0.7), 'visor': dict(base=[0.01, 0.01, 0.012], roughness=0.03, metallic=0.0, clearcoat=1.0, opacity=0.8),
        'plate': dict(base=[1, 1, 1], roughness=0.5, metallic=0.0, clearcoat=0.0, textures=t(color='plate_col.webp')), 'lplate': dict(base=[1, 1, 1], roughness=0.55, metallic=0.0, clearcoat=0.0, textures=t(color='lplate_col.webp'), note='learner plates, their string and tape: no lacquer'),
        'flap': dict(base=[0.022, 0.022, 0.023], roughness=0.75, metallic=0.0, clearcoat=0.0), 'underbody': dict(base=[0.026, 0.025, 0.025], roughness=0.85, metallic=0.0, clearcoat=0.0)}
    M['needles'] = {'needle_rpm': dict(zero_angle=0.0, full_angle=round(-1.5 * math.pi, 6), zero_value=0, full_value=8000, unit='rpm', axis='local Z'), 'needle_speed': dict(zero_angle=0.0, full_angle=round(-1.5 * math.pi, 6), zero_value=0, full_value=160, unit='km/h', axis='local Z')}; json.dump(M, open(OUT + 'materials.json', 'w'), indent=1)


if __name__ == '__main__':
    only = sys.argv[1:]
    for k, fn in dict(json=materials_json, flute=flute, digits=digits, mask=livery_mask, decals=livery_decals, paint_nrm=paint_nrm, tyre=tyre, plate=plate, lplate=lplate, interior=interior, metal=metal, dash=dash, suit=suit).items():
        if not only or k in only: fn(); print('ok', k, flush=True)
