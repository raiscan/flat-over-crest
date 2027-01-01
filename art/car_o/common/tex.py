"""What the painters of both vans share (PIL, plain python3): letters, noise, rust, views of the atlas, tyre, plates, cabin."""
import os, sys, math, json, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import van
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops, ImageMath, ImageOps
import layout as LY

DR = van.DR
OUT = van.OUT + 'tex/'
os.makedirs(OUT, exist_ok=True)
FD = '/usr/share/fonts/TTF/'
XBI, XB, CB, CBI, UL, HV = 'FiraSans-ExtraBoldItalic.ttf', 'FiraSans-ExtraBold.ttf', 'FiraSansCondensed-Bold.ttf', 'FiraSansCondensed-ExtraBoldItalic.ttf', 'FiraSans-Ultra.ttf', 'FiraSans-Heavy.ttf'
N = 4096
PPM = N * LY.S                                                             # pixels to the metre
W, K = (244, 243, 238, 255), (22, 20, 19, 255)
YW, ZA, RA, ZBELT, YT = 1.345, 0.346, 0.412, 1.160, (-2.545 if DR else -2.345)      # the same numbers as in design.py


def font(name, size): return ImageFont.truetype(FD + name, max(4, int(size)))
def clamp(v): return max(0, min(255, int(round(v))))
def rgb(h): n = int(h.strip('#'), 16); return (n >> 16 & 255, n >> 8 & 255, n & 255)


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
    F = dict(R=LY.uv_right, L=LY.uv_left, T=LY.uv_top, F=LY.uv_front, B=LY.uv_rear); TURN = dict(R=0, L=0, F=0, B=0, T=0)
    def __init__(s, k): s.k = k
    def pt(s, a, b, q=1): return px(s.F[s.k](a, b), q)
    def poly(s, d, pts, fill, q=1): d.polygon([s.pt(a, b, q) for a, b in pts], fill=fill)
    def paste(s, canvas, art, a, b, w=None, h=None, rot=0):
        if w or h: art = fit(art, w and w * PPM, h and h * PPM)
        ang = s.TURN[s.k] + rot; art = art.rotate(ang, expand=True, resample=Image.BICUBIC) if ang else art; cx, cy = s.pt(a, b); canvas.alpha_composite(art, (max(0, int(cx - art.width / 2)), max(0, int(cy - art.height / 2))))


R_, L_, T_, F_, B_ = (Chart(k) for k in 'RLTFB')


def shut_lines(im):
    """Pick out the six panel edges in the colour and height maps alike.
    Door coordinates follow FD and BD in body.py. The front door wraps
    round the wheel, cutting across the lower swage."""
    height = im.mode == 'L'
    scale = im.width / N
    d = ImageDraw.Draw(im)

    def seam(ch, points, size=.006):
        pts = [(x * scale, y * scale) for x, y in (ch.pt(*p) for p in points)]
        gap = max(1, round(size * PPM * scale))
        d.line([(x+gap*.63, y+gap*.58) for x, y in pts], 137 if height else (255, 247, 224, 163),
               width=gap, joint='curve')
        d.line(pts, 111 if height else (51, 39, 33, 193), width=gap, joint='curve')

    front = 1.204 if DR else 1.201
    door = [(.018, 1.826), (.018, .322), (.024, .306), (.040, .300), (.842, .300), (.862, .319)]
    for y in (.862, .895, .935, .985, 1.045, 1.110, front):
        door.append((y, ZA + math.sqrt(.548**2 - (y-YW)**2)))
    for ch in (R_, L_):
        seam(ch, door + [(front, 1.156)])
        if not DR:
            # A riveted rubber strip round each arch.
            for y in (-YW, YW):
                for j in range(8):
                    t = math.radians(8 + j*23.4)
                    r = RA+.028
                    x, z = [a * scale for a in ch.pt(y + r*math.cos(t), ZA + r*math.sin(t))]
                    a = .008 * PPM * scale
                    d.ellipse((x-a, z-a, x+a, z+a), 151 if height else (154, 150, 139, 255))
                    d.ellipse((x-a*.75, z-a*.75, x+a*.35, z+a*.35), 139 if height else (219, 215, 204, 255))
    seam(B_, [(0, .644), (0, 1.905)], .008)
    for s in (-1, 1):
        seam(B_, [(0, .642), (.740*s, .642), (.760*s, .652), (.770*s, .672), (.770*s, 1.875),
                  (.760*s, 1.895), (.740*s, 1.905), (0, 1.905)])
        seam(T_, [(x*s, 1.492-.105*(x/.85)**2.2) for x in (0, .18, .36, .52, .66, .77, .830)]
             + [(s*.852, 1.432), (s*.843, 1.700), (s*.818, 1.958)])
    seam(F_, [(-.790, .984), (-.754, .974), (.754, .974), (.790, .984)], .005)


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


def brushed(w, h, seed, strokes, col=(240, 238, 228)):
    """a white patch laid on with a wide brush and household paint: thick in the middle, bristles running dry at both ends"""
    rn = random.Random(seed); a = Image.new('L', (w, h), 0); d = ImageDraw.Draw(a); m = int(h * 0.050)
    for k in range(strokes):
        y = m + (h - 2 * m) * (k + .5) / strokes; hw = (h - 2 * m) / strokes * .86; e0, e1 = m + rn.randrange(0, int(m * .8)), w - m - rn.randrange(0, int(m * .8)); lean = rn.uniform(-1, 1) * m * .10
        for j in range(int(-hw), int(hw) + 1): q = 1 - (abs(j) / hw) ** 6; x0 = e0 + (rn.random() ** 4) * m * .9 + (1 - q) * m * .8; x1 = e1 - (rn.random() ** 4) * m * 1.3 - (1 - q) * m * .8; d.line([x0, y + j - lean, x1, y + j + lean], fill=255, width=2)
    a = a.filter(ImageFilter.GaussianBlur(0.7)); tone = cloud(w, h, (110, 40), seed + 3).point([238 + v * 17 // 255 for v in range(256)]); lines = rnd_field(w // 40 + 2, h, 2, seed + 4).resize((w, h), Image.BICUBIC); t = ImageChops.multiply(tone, lines.point([244 + v * 11 // 255 for v in range(256)])); im = Image.merge('RGB', [t.point([v * c // 255 for v in range(256)]) for c in col])
    dry = ImageChops.multiply(lev(lines, 200, 235), ImageChops.invert(band(w, h, lambda u, v: ss(0.02, 0.14, u) * ss(0.98, 0.84, u)))).point([v * 3 // 4 for v in range(256)]); im.putalpha(ImageChops.multiply(a, ImageChops.invert(dry))); return im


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


# ------------------------------------------------------------------ height -> normal
def normal_from_height(h, strength=2.0):
    """h: 'L' picture. OpenGL normal map (green up)."""
    h = h.convert('L'); dx = h.filter(ImageFilter.Kernel((3, 3), [-1, 0, 1, -2, 0, 2, -1, 0, 1], scale=2, offset=128)); dy = h.filter(ImageFilter.Kernel((3, 3), [-1, -2, -1, 0, 0, 0, 1, 2, 1], scale=2, offset=128)); k = strength / 255.0 * 2; ev = ImageMath.lambda_eval
    fx = ev(lambda a: (a['float'](a['dx']) - 128) * k, dx=dx); fy = ev(lambda a: (a['float'](a['dy']) - 128) * k, dy=dy); ln = ev(lambda a: (a['fx'] ** 2 + a['fy'] ** 2 + 1) ** 0.5, fx=fx, fy=fy)
    r = ev(lambda a: a['convert']((-a['fx'] / a['ln'] * 0.5 + 0.5) * 255 + .5, 'L'), fx=fx, ln=ln); g = ev(lambda a: a['convert']((a['fy'] / a['ln'] * 0.5 + 0.5) * 255 + .5, 'L'), fy=fy, ln=ln); bl = ev(lambda a: a['convert']((1.0 / a['ln'] * 0.5 + 0.5) * 255 + .5, 'L'), ln=ln); return Image.merge('RGB', (r, g, bl))


def save_nrm(im, name): im.save(OUT + name, quality=dict(paint_nrm=80, interior_nrm=80, tyre_nrm=84).get(name[:-4], 88), subsampling=0 if name != 'interior_nrm.jpg' else 2, optimize=True)


# ------------------------------------------------------------------ tyre, plates
def tyre():
    w, h = 2048, 512; col = Image.new('RGB', (w, h), (27, 27, 28)); d = ImageDraw.Draw(col); hgt = Image.new('L', (w, h), 128); dh = ImageDraw.Draw(hgt); rgh = Image.new('L', (w, h), 215); dr = ImageDraw.Draw(rgh); t0, t1 = int(h * .335), int(h * .665); d.rectangle([0, t0, w, t1], fill=(31, 30, 29)); dr.rectangle([0, t0, w, t1], fill=232); dh.rectangle([0, t0, w, t1], fill=96)
    for v in (0.06, 0.10, 0.30, 0.70, 0.90, 0.94): dh.line([0, v * h, w, v * h], fill=165, width=3)
    for v in (0.325, 0.675):
        for k in range(76): x = k * w / 76; dh.rectangle([x, v * h - 9, x + 6, v * h + 9], fill=175)
    for half in (0, 1):
        strip = Image.new('L', (w, int(h * 0.2)), 0); x = 60
        for rep in range(2):
            for txt, fnt, hh in (('TARN', XBI, 62), ('MUDLARK', XB, 46), ('185 R14 C', CB, 34), ('ALL WEATHERS, MOSTLY', CB, 26)): t = fit(text_img(txt, hh, (255, 255, 255, 255), fnt), h=hh); strip.paste(255, (x, (strip.height - t.height) // 2), t.getchannel('A')); x += t.width + 128
        strip = strip.rotate(180) if half else strip; y0 = int(h * (0.745 if half == 0 else 0.055)); m = strip.filter(ImageFilter.GaussianBlur(0.8)); hgt.paste(ImageChops.lighter(hgt.crop((0, y0, w, y0 + strip.height)), ImageChops.add(Image.new('L', strip.size, 128), m.point(lambda v: int(v * .45)))), (0, y0)); col.paste((48, 48, 49), (0, y0), m.point(lambda v: int(v * .75))); rgh.paste(190, (0, y0), m)
    nz = cloud(w, h, (3, 2), 2).point([v // 22 for v in range(256)]); col = ImageChops.add(col, Image.merge('RGB', (nz,) * 3)); dust = Image.new('RGB', (w, h), (88, 76, 62)); groove = hgt.point(lambda v: 255 if v < 110 else 0).filter(ImageFilter.GaussianBlur(2)); col = Image.composite(dust, col, groove.point(lambda v: int(v * .40)))
    col.save(OUT + 'tyre_col.webp', quality=86, method=6); save_nrm(normal_from_height(hgt.filter(ImageFilter.GaussianBlur(1.0)), 3.0), 'tyre_nrm.jpg'); rgh.resize((1024, 256)).save(OUT + 'tyre_rgh.webp', quality=80)


def pip_badge(s, col, w=0.085):
    """a round apple pip and its small stalk, in two strokes"""
    q = 4; S = s * q; im = Image.new('RGBA', (S, S), tuple(col[:3]) + (0,)); d = ImageDraw.Draw(im); R = S * .40; cx, cy = S * .47, S * .60; t = [0.18 + (2 * math.pi - 0.16) * k / 40 for k in range(41)]
    for P in ([(cx + .80 * R * math.sin(a) * (1 - .24 * math.cos(a)), cy - .80 * R * math.cos(a)) for a in t], [(cx - .02 * R, cy - .50 * R), (cx + .04 * R, cy - .82 * R), (cx + .20 * R, cy - 1.12 * R), (cx + .46 * R, cy - 1.30 * R)]):
        d.line(P, fill=col, width=int(S * w), joint='curve')
        for e in (P[0], P[-1]): r = S * w / 2; d.ellipse([e[0] - r, e[1] - r, e[0] + r, e[1] + r], fill=col)
    return im.resize((s, s), Image.LANCZOS)


def grime(im, seed, k=0.20):
    n = cloud(im.width, im.height, (im.width / 9, im.width / 30, 5), seed); e = Image.new('L', im.size, 0); ImageDraw.Draw(e).rectangle([im.width * .02, im.height * .05, im.width * .98, im.height * .95], fill=255); e = ImageChops.invert(e.filter(ImageFilter.GaussianBlur(im.height * .06))); m = ImageChops.add(lev(n, 120, 255), e, 1.6); return Image.composite(Image.new('RGB', im.size, (92, 78, 60)), im, m.point([clamp(v * k) for v in range(256)]))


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


def cap(d, p, q, r, fill):
    """thick line with round ends"""
    d.line([p, q], fill=fill, width=max(1, int(2 * r)));
    for e in (p, q): d.ellipse([e[0] - r, e[1] - r, e[0] + r, e[1] + r], fill=fill)


def stroke_line(d, P, r, fill):
    d.line(P, fill=fill, width=max(1, int(2 * r)), joint='curve')
    for e in (P[0], P[-1]): d.ellipse([e[0] - r, e[1] - r, e[0] + r, e[1] + r], fill=fill)


def soft(mask, blur, at=0.5, hard=6.0):
    """round every corner of a black and white picture: blur it, then cut it again"""
    return lev(mask.filter(ImageFilter.GaussianBlur(blur)), 255 * at - 255 / hard / 2 / max(1, blur) * 2, 255 * at + 255 / hard / 2 / max(1, blur) * 2)


def digit_sheet(bw_, seed, drips=(4, 7), rough=1.0, weight=26):
    """numbers painted by hand: bristles at both ends of every stroke"""
    q = 3; w, h = 2048, 256; cell = w / 10; sheet = Image.new('L', (w * q, h * q), 0); d = ImageDraw.Draw(sheet); bw = bw_ * h * q
    for i in range(10):
        rn = random.Random(seed + i); x0 = i * cell * q; mx, my = 27 * q, 24 * q; at = lambda p: (x0 + mx + p[0] * (cell * q - 2 * mx), my + p[1] * (h * q - 2 * my))
        for st in STROKES[str(i)]:
            c = [at(p) for p in crm(st, 14)]; n = len(c); nb = weight
            if not rough: stroke_line(d, c, bw / 2, 255); continue
            for b in range(nb):
                o = (b / (nb - 1) - .5) * bw; s0 = rn.random() ** 2.2 * bw * .30 * rough; s1 = rn.random() ** 1.6 * bw * .62 * rough; L = [0]
                for u, v in zip(c, c[1:]): L.append(L[-1] + math.hypot(v[0] - u[0], v[1] - u[1]))
                P = []
                for k in range(n):
                    if L[k] < s0 - bw * .16 or L[k] > L[-1] - s1 + bw * .30: continue
                    a, e = c[max(0, k - 1)], c[min(n - 1, k + 1)]; dx, dy = e[0] - a[0], e[1] - a[1]; l = math.hypot(dx, dy) or 1; f = 1 + .06 * math.sin(k * .5 + i); P.append((c[k][0] - dy / l * o * f, c[k][1] + dx / l * o * f))
                if len(P) > 1: stroke_line(d, P, bw / nb * .85, 255)
        if i in drips:
            p = at((.67, .93) if i == 4 else (.42, .93)); d.line([p, (p[0] + 1, p[1] + 13 * q)], fill=255, width=3 * q); d.ellipse([p[0] - 2.4 * q, p[1] + 11 * q, p[0] + 2.8 * q, p[1] + 17 * q], fill=255)
    if not rough: sheet = soft(sheet, 5 * q)
    a = sheet.resize((w, h), Image.LANCZOS); im = Image.new('RGBA', (w, h), (255, 255, 255, 0)); im.putalpha(a); im.save(OUT + 'digits.png')


def number_places(door, door_wh, roof, roof_wh, color, roof_angle=0.0):
    """door: (y, z), roof: (x, y): middle of the number, sizes in metres"""
    S = LY.S; P = []
    for name, uv in (('door_right', LY.uv_right(*door)), ('door_left', LY.uv_left(*door))): P.append(dict(name=name, u=round(uv[0], 5), v=round(1 - uv[1], 5), width=round(door_wh[0] * S, 5), height=round(door_wh[1] * S, 5), angle=0.0, color=color))
    uv = LY.uv_top(*roof); P.append(dict(name='roof', u=round(uv[0], 5), v=round(1 - uv[1], 5), width=round(roof_wh[0] * S, 5), height=round(roof_wh[1] * S, 5), angle=roof_angle, color=color)); json.dump(P, open(OUT + 'number.json', 'w'), indent=1)


def swatches(im_mask=None, im_dec=None):
    """the plain patches of the atlas"""
    F = {1: (255, 0, 0), 2: (0, 255, 0), 3: (0, 0, 255)}; G = dict(cream=(252, 240, 212), choc=(70, 40, 24), sauce=(196, 28, 40), white=(244, 242, 236), black=(24, 23, 24), steel=(140, 145, 148))
    for k, uv in LY.SW.items():
        x, y = px(uv); b = [x - 62, y - 62, x + 62, y + 62]
        if im_mask is not None and k in F: ImageDraw.Draw(im_mask).rectangle(b, fill=F[k])
        if im_dec is not None and k in G: ImageDraw.Draw(im_dec).rectangle(b, fill=G[k] + (255,))
    if im_dec is not None:
        x, y = px(LY.INK); d = ImageDraw.Draw(im_dec)
        for k in range(-1, 2): d.rectangle([x + k * 44 - 5, y - 34, x + k * 44 + 5, y + 34], fill=(20, 18, 17, 255))


def rect_px(r):
    """patch of the atlas in pixels: left, top, width, height"""
    x0, y0 = px((r[0], r[3])); x1, y1 = px((r[2], r[1])); return int(round(x0)), int(round(y0)), int(round(x1 - x0)), int(round(y1 - y0))


SPONSORS = dict(TORVANE=(XBI, (24, 60, 120)), VELTREX=(HV, (190, 30, 36)), KESTREL=(XBI, (176, 84, 12)), TARN=(XBI, (24, 24, 26)), FERNWICK=(XB, (26, 92, 58)), ARCVALE=(HV, (88, 40, 110)), BRAEHEAD=(XB, (30, 30, 34)))
SUB = dict(KESTREL='LAMPS', TARN='TYRES', BRAEHEAD='FUELS', TORVANE='SHOCK ABSORBERS', VELTREX='SPARK PLUGS', FERNWICK='BAKERY', ARCVALE='INSURANCE, PERHAPS')


def sponsor(name, h=120, ground=(248, 246, 240)):
    """printed sticker with its own white ground"""
    fnt, col = SPONSORS[name]; t = text_img(name, h, col + (255,), fnt); s = fit(text_img(SUB[name], h // 3, col + (255,), CB, track=6), h=int(h * .24)); w = max(t.width, s.width) + int(h * .5); H = t.height + s.height + int(h * .52); im = Image.new('RGBA', (w, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im); d.rounded_rectangle([0, 0, w - 1, H - 1], radius=int(h * .16), fill=ground + (255,)); d.rounded_rectangle([int(h * .05)] * 2 + [w - 1 - int(h * .05), H - 1 - int(h * .05)], radius=int(h * .13), outline=col + (255,), width=max(2, int(h * .035)))
    im.alpha_composite(t, ((w - t.width) // 2, int(h * .18))); im.alpha_composite(s, ((w - s.width) // 2, int(h * .28) + t.height)); return im


def plates(reg, dealer, sub, sticker, sub2, col=(28, 92, 66)):
    im = Image.new('RGB', (1024, 1024), (236, 236, 232))
    for y0, bg, sd in ((0, (238, 238, 232), 1), (215, (242, 190, 28), 2)):
        p = Image.new('RGB', (1024, 215), bg); d = ImageDraw.Draw(p); d.rounded_rectangle([7, 7, 1016, 207], radius=18, outline=(16, 16, 16), width=7); t = fit(text_img(reg, 150, (14, 14, 14, 255), CB, track=14), h=136); t = t if t.width < 900 else fit(t, w=900); p.paste(t, ((1024 - t.width) // 2, (215 - t.height) // 2 - 6), t); d.text((512, 194), dealer, fill=(30, 30, 30), font=font(CB, 19), anchor='mm'); im.paste(grime(p, sd, 0.12 if DR else 0.34), (0, y0))
    s = Image.new('RGB', (1024, 184), col); d = ImageDraw.Draw(s); d.rounded_rectangle([8, 8, 1015, 175], radius=20, outline=(240, 236, 220), width=5); d.text((512, 68), sticker, fill=(244, 240, 224), font=font(XB, 74), anchor='mm'); d.text((512, 134), sub2, fill=(238, 200, 96), font=font('FiraSans-Medium.ttf', 41), anchor='mm'); im.paste(grime(s, 3, 0.10), (0, 430)); im.save(OUT + 'plate_col.webp', quality=90, method=6)


class Areas:
    """collects coloured outlines and paints them twice as large, one colour channel after the other (a third of the memory)"""
    def __init__(s, ground): s.g = ground; s.L = []
    def polygon(s, pts, fill): s.L.append((pts, fill))
    def rectangle(s, b, fill): s.L.append(([(b[0], b[1]), (b[2], b[1]), (b[2], b[3]), (b[0], b[3])], fill))
    def picture(s, q=2):
        out = []
        for c in range(3):
            im = Image.new('L', (N * q, N * q), s.g[c]); d = ImageDraw.Draw(im); [d.polygon(p, fill=f[c]) for p, f in s.L]; out.append(im.reduce(q)); del im, d
        return Image.merge('RGB', out)
