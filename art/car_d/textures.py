"""Paint every texture of the Saetta Dorata with PIL (system python3). Usage: python3 textures.py [job ...]"""
import os, sys, math, json, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops, ImageMath
import layout as LY
sys.path.insert(1, os.path.dirname(HERE))
import rally_fasteners as fasteners

OUT = HERE + '/' + os.environ.get('FOC_TEX', 'out/tex') + '/'; os.makedirs(OUT, exist_ok=True)
FD = '/usr/share/fonts/TTF/'
N = 4096; PPM = N * LY.S; TAU = 2 * math.pi
XBI = 'FiraSans-ExtraBoldItalic.ttf'; CB = 'FiraSansCondensed-ExtraBold.ttf'; CBI = 'FiraSansCondensed-ExtraBoldItalic.ttf'; CSB = 'FiraSansCondensed-SemiBold.ttf'
W = (238, 232, 214, 255); K = (9, 9, 10, 255); GOLD = (226, 170, 72, 255); PALE = (246, 220, 160, 255); CARB = (13, 13, 14, 255)
SS = 1


def font(name, size):
    for n in (name, 'DejaVuSansCondensed-BoldOblique.ttf'):
        if os.path.exists(FD + n):
            return ImageFont.truetype(FD + n, max(6, int(size)))
    return ImageFont.load_default()


def text_img(txt, h, fill, fnt=CBI, track=0.0):
    f = font(fnt, h * 1.4); d0 = ImageDraw.Draw(Image.new('L', (8, 8))); tr = track * h
    w = sum(d0.textlength(c, font=f) + tr for c in txt)
    im = Image.new('RGBA', (int(w + h * 2), int(h * 3)), fill[:3] + (0,)); d = ImageDraw.Draw(im); x = h * .6
    for c in txt:
        d.text((x, h * .5), c, font=f, fill=fill); x += d0.textlength(c, font=f) + tr
    im = im.crop(im.getbbox() and im.getchannel('A').getbbox())
    return im.resize((max(1, int(im.width * h / im.height)), int(h)), Image.LANCZOS)


def fit_w(im, w): return im.resize((max(1, int(w)), max(1, int(im.height * w / im.width))), Image.LANCZOS)
def fit_h(im, h): return im.resize((max(1, int(im.width * h / im.height)), max(1, int(h))), Image.LANCZOS)


# the maker's own lettering, cut from straight strokes: x, y in units of the cap height (y down)
def wordmark(h, fill, txt='SAETTA', skew=.22, gap=.13):
    q = 4; H = h * q; t = .20
    G = {'S': (.62, [[(0, 0), (.62, 0), (.54, t), (.20, t), (.20, .40), (.62, .40), (.62, 1), (0, 1), (.08, 1 - t), (.42, 1 - t), (.42, .60), (0, .60)]]),
         'A': (.74, [[(0, 1), (.27, 0), (.47, 0), (.74, 1), (.53, 1), (.37, .36), (.30, .62), (.44, .62), (.49, .80), (.255, .80), (.21, 1)]]),
         'E': (.56, [[(0, 0), (.56, 0), (.50, t), (0, t)], [(0, .40), (.50, .40), (.45, .60), (0, .60)], [(0, 1 - t), (.56, 1 - t), (.50, 1), (0, 1)]]),
         'T': (.60, [[(0, 0), (.60, 0), (.54, t), (.40, t), (.40, 1), (.20, 1), (.20, t), (.06, t)]]),
         'D': (.64, [[(0, 0), (.42, 0), (.64, .24), (.64, .76), (.42, 1), (0, 1), (0, .40), (.20, .40), (.20, 1 - t), (.35, 1 - t), (.44, .68), (.44, .32), (.35, t), (0, t)]]),
         'O': (.66, [[(.20, 0), (.66, 0), (.66, .74), (.46, 1), (0, 1), (0, .26), (.20, 0), (.20, .34), (.20, 1 - t), (.38, 1 - t), (.46, .68), (.46, t), (.28, t), (.20, .34)]]),
         'R': (.64, [[(0, 0), (.64, 0), (.64, .50), (.44, .66), (.66, 1), (.43, 1), (.20, .62), (.20, 1), (0, 1), (0, .42), (.38, .42), (.44, .37), (.44, t), (0, t)]])}
    w = sum(G[c][0] + gap for c in txt) - gap + skew + .1
    im = Image.new('L', (int(w * H), int(H * 1.02)), 0); d = ImageDraw.Draw(im); x = .02
    for c in txt:
        cw, ps = G[c]
        for p in ps:
            d.polygon([((x + a + skew * (1 - b)) * H, b * H) for a, b in p], fill=255)
        x += cw + gap
    im = im.resize((im.width // q, im.height // q), Image.LANCZOS)
    o = Image.new('RGBA', im.size, fill[:3] + (0,)); o.putalpha(im); return o


def bolt(h, fill, w=None):
    """the flash of the badge"""
    q = 4; H = h * q; P = [(.58, 0), (.18, .5), (.44, .5), (.36, 1), (.82, .42), (.55, .42), (.74, 0)]
    im = Image.new('L', (int(H), int(H)), 0); ImageDraw.Draw(im).polygon([(a * H, b * H) for a, b in P], fill=255)
    im = im.resize((int(h), int(h)), Image.LANCZOS); o = Image.new('RGBA', im.size, fill[:3] + (0,)); o.putalpha(im); return o


def hexbadge(s, ring=GOLD, field=K):
    q = 3; S = s * q; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    hx = lambda r: [(S / 2 + r * S * math.sin(TAU * k / 6), S / 2 - r * S * math.cos(TAU * k / 6)) for k in range(6)]
    d.polygon(hx(.5), fill=ring); d.polygon(hx(.445), fill=field); b = bolt(int(S * .66), ring); im.alpha_composite(b, ((S - b.width) // 2, (S - b.height) // 2))
    return im.resize((s, s), Image.LANCZOS)


def px(uv): return (uv[0] * N * SS, (1 - uv[1]) * N * SS)


class Chart:
    def __init__(s, k): s.k = k

    def pt(s, a, b):
        k = s.k
        return px(LY.uv_right(a, b) if k == 'R' else LY.uv_left(a, b) if k == 'L' else LY.uv_top(a, b) if k == 'T' else LY.uv_front(a, b) if k == 'F' else LY.uv_rear(a, b) if k == 'B'
                  else LY.paint_uv('lamps', (a, b, 0), (0, 0, 1), 2) if k == 'POD' else LY.uv_wing(a, b, k == 'WT') if k in ('WT', 'WB') else LY.uv_plate(1 if k == 'PR' else -1, a, b))

    def paste(s, cv, art, a, b, w=None, h=None, rot=0):
        if w: art = fit_w(art, w * PPM)
        elif h: art = fit_h(art, h * PPM)
        ang = {'F': -90, 'B': -90}.get(s.k, 0) + rot
        if ang: art = art.rotate(ang, expand=True, resample=Image.BICUBIC)
        cx, cy = s.pt(a, b); cv.alpha_composite(art, (int(cx - art.width / 2), int(cy - art.height / 2)))

    def poly(s, d, pts, fill): d.polygon([s.pt(a, b) for a, b in pts], fill=fill)

    def line(s, d, pts, w, fill):
        """a line of constant width w metres as clean mitred polygons"""
        P = [s.pt(a, b) for a, b in pts]; h = w * PPM * SS / 2; L, R_ = [], []
        for i, p in enumerate(P):
            u = P[max(i - 1, 0)]; v = P[min(i + 1, len(P) - 1)]
            def nrm(q, r):
                x, y = r[0] - q[0], r[1] - q[1]; l = math.hypot(x, y) or 1; return -y / l, x / l
            n1 = nrm(u, p) if i else nrm(p, v); n2 = nrm(p, v) if i < len(P) - 1 else n1
            mx, my = n1[0] + n2[0], n1[1] + n2[1]; l2 = (mx * mx + my * my) or 1; f = min(2.0 * h * 2 / l2 / 2 * 2, 3 * h) if False else 2 * h / l2
            L.append((p[0] + mx * f, p[1] + my * f)); R_.append((p[0] - mx * f, p[1] - my * f))
        d.polygon(L + R_[::-1], fill=fill)


R_, L_, T_, F_, B_ = [Chart(k) for k in 'RLTFB']


# ------------------------------------------------------------------ livery: three golds
FLASH = [(.80, .285), (.80, .395), (-.10, .520), (-.02, .600), (-.62, .690), (-.62, .285)]          # satin lightning over the door (y, z)
RAIL = [(.50, -.940), (.61, -1.480), (.562, -1.442), (.620, -1.721), (.50, -1.358), (.555, -1.396)]
HAUNCH = [(-.98, .930), (-1.40, .930), (-1.90, .700), (-2.30, .740), (-2.30, .560), (-1.86, .600), (-1.30, .800)]


def livery_mask():
    global SS
    SS = 2; NN = N * SS
    im = Image.new('RGB', (NN, NN), (255, 0, 0)); d = ImageDraw.Draw(im); G, B = (0, 255, 0), (0, 0, 255)
    for ch in (R_, L_):
        ch.poly(d, FLASH, G); ch.line(d, FLASH[1:5], .0065, B)
        ch.poly(d, HAUNCH, G); ch.line(d, HAUNCH[1:4], .0065, B); ch.line(d, HAUNCH[4:] + [HAUNCH[0]], .0065, B)
        ch.poly(d, [(2.3, .17), (1.70, .17), (1.70, .285), (2.3, .325)], G); ch.line(d, [(1.70, .291), (2.3, .331)], .006, B)
        ch.poly(d, [(.9, .17), (-.95, .17), (-.95, .262), (.9, .240)], G)
    # bonnet: satin V inside the crease, roof and deck carry the same band to the tail
    V = [(.075, 2.30), (.440, 1.12), (.300, .86), (.300, .10), (.250, -.62), (.250, -.74)]
    T_.poly(d, V + [(-a, b) for a, b in V[::-1]], G)
    for s in (-1, 1):
        T_.line(d, [(s * a, b) for a, b in V], .0065, B); T_.line(d, [(s * (a + .022), b) for a, b in V], .0030, B)
        T_.poly(d, [(s * .46, -1.96), (s * .46, -2.30), (s * .10, -2.30), (s * .02, -2.12), (s * .10, -1.96)], G)
        T_.line(d, [(s * .468, -.80), (s * .468, -1.60), (s * .40, -1.93)], .005, B)
        T_.line(d, [(s * .80, -1.02), (s * .80, -2.12)], .005, B)
        # Satin gold on the road, black enamel for the rally. The bright edge shows on both.
        stripe = [(s * x, y) for x, y in RAIL]
        T_.poly(d, stripe, G)
        T_.line(d, stripe[:4], .010, B)
    F_.poly(d, [(-1, .17), (1, .17), (1, .262), (-1, .262)], G); F_.line(d, [(-1, .4535), (1, .4535)], .005, B)
    B_.poly(d, [(-1, .30), (1, .30), (1, .505), (-1, .505)], G); B_.line(d, [(-1, .512), (1, .512)], .006, B)
    for k in ('WT', 'WB'):
        c = Chart(k); c.poly(d, [(-.36, -2.29), (.36, -2.29), (.28, -1.9), (-.28, -1.9)], G)
        for s in (-1, 1): c.line(d, [(s * .372, -2.29), (s * .292, -1.9)], .006, B)
    for k in ('PR', 'PL'):
        c = Chart(k); c.poly(d, [(-1.90, 1.12), (-2.30, 1.12), (-2.30, 1.215), (-1.90, 1.180)], G); c.line(d, [(-1.90, 1.186), (-2.30, 1.221)], .005, B)
    # lamp pod: a satin chevron between two pale lines, seen by the driver all the way
    c = Chart('POD'); A_ = [(-.40, 1.98), (-.17, 1.98), (0, 1.86), (.17, 1.98), (.40, 1.98)]; Z_ = [(.40, 1.83), (.20, 1.83), (0, 1.70), (-.20, 1.83), (-.40, 1.83)]
    c.poly(d, A_ + Z_, G); c.line(d, A_, .006, B); c.line(d, Z_, .006, B)
    SS = 1
    im = im.resize((N, N), Image.LANCZOS)
    im.quantize(256, method=Image.MEDIANCUT, dither=0).save(OUT + 'livery_mask.png', optimize=True)


DOORPLATE = (.255, .605)
def hexplate(w, h, cut, title=None, foot=None):
    """black six-sided plate with a gold edge; w, h px"""
    q = 2; Wd, H, C = w * q, h * q, cut * q; im = Image.new('RGBA', (Wd, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    def hx(o): return [(C + o * .5, o), (Wd - C - o * .5, o), (Wd - o * 1.1, H / 2), (Wd - C - o * .5, H - o), (C + o * .5, H - o), (o * 1.1, H / 2)]
    d.polygon(hx(0), fill=GOLD); d.polygon(hx(5 * q), fill=K); d.polygon(hx(9 * q), fill=(120, 88, 36, 255)); d.polygon(hx(11 * q), fill=K)
    if title:
        t = fit_h(text_img(title, 60, PALE, CB, .10), H * .072); im.alpha_composite(t, ((Wd - t.width) // 2, int(H * .085)))
    if foot:
        t = fit_h(wordmark(80, GOLD), H * .080); im.alpha_composite(t, ((Wd - t.width) // 2, int(H * .845)))
    return im.resize((w, h), Image.LANCZOS)


def sticker(txt, h, fg, bg=None, fnt=CBI, track=.02, cut=.28):
    t = text_img(txt, h, fg, fnt, track)
    if not bg: return t
    p = int(h * .42); w, H = t.width + int(3.0 * p), t.height + 2 * p
    im = Image.new('RGBA', (w * 2, H * 2), bg[:3] + (0,)); c = int(H * 2 * cut)
    ImageDraw.Draw(im).polygon([(c, 0), (w * 2, 0), (w * 2 - c, H * 2), (0, H * 2)], fill=bg); im = im.resize((w, H), Image.LANCZOS); im.alpha_composite(t, ((w - t.width) // 2, p)); return im


def flag(w, h):
    im = Image.new('RGBA', (w, h), (18, 88, 92, 255)); d = ImageDraw.Draw(im); d.polygon([(0, h), (w * .3, h), (w, 0), (w * .7, 0)], fill=W); d.rectangle([0, 0, w - 1, h - 1], outline=K); return im


def mini(kind, s):
    """the small safety stickers every rally car carries"""
    q = 4; S = s * q; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    if kind == 'E':
        d.ellipse([0, 0, S - 1, S - 1], fill=W); d.ellipse([S * .07, S * .07, S * .93, S * .93], fill=(178, 22, 24, 255)); t = fit_h(text_img('E', 200, W, CB), S * .5); im.alpha_composite(t, ((S - t.width) // 2, int(S * .25)))
    elif kind == 'cut':
        d.polygon([(S / 2, 0), (S, S * .9), (0, S * .9)], fill=W); d.polygon([(S / 2, S * .12), (S * .90, S * .84), (S * .10, S * .84)], fill=(24, 60, 150, 255)); b = bolt(int(S * .52), (226, 40, 28, 255)); im.alpha_composite(b, (int(S * .24), int(S * .30)))
    elif kind == 'tow':
        d.polygon([(S * .34, 0), (S * .66, 0), (S * .66, S * .5), (S * .92, S * .5), (S * .5, S), (S * .08, S * .5), (S * .34, S * .5)], fill=(190, 24, 24, 255))
    return im.resize((s, s), Image.LANCZOS)


def livery_decals():
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for ch in (R_, L_):
        # Black enamel inside the pale edge of the gold flash. The name sits on the wide end.
        ch.poly(d, [(.755, .374), (-.137, .502), (-.056, .585), (-.590, .665),
                    (-.525, .364), (-.160, .364), (-.197, .399)], CARB)
        ch.line(d, [(.75, .344), (-.226, .356), (-.524, .343)], .007, CARB)
        ch.paste(im, hexplate(900, 640, 130, 'GOLDEN HILLS RALLY', True), *DOORPLATE, w=.520)
        ch.paste(im, wordmark(160, K), -1.905, .755, w=.29)
        ch.paste(im, wordmark(90, K, 'DORATA'), -1.865, .665, w=.155)
        nm = Image.new('RGBA', (560, 150), (0, 0, 0, 0))
        for i, t in enumerate(('L. HARROW', 'M. FINCH')):
            nm.alpha_composite(flag(74, 48), (0, 8 + 74 * i)); nm.alpha_composite(text_img(t, 44, K, CB, .04), (94, 10 + 74 * i))
        ch.paste(im, nm.crop(nm.getchannel('A').getbbox()), -.175, .768, h=.050)
        ch.paste(im, wordmark(128, PALE, 'DORATA', gap=.16), -.330, .524, w=.384)
        ch.paste(im, sticker('VELTREX', 60, K, GOLD), -.339, .430, h=.045)
        ch.paste(im, hexbadge(180, PALE), .679, .594, h=.128)
        for i, t in enumerate(('FERNWICK', 'ALDER & PIKE', 'TORVANE')):
            ch.paste(im, sticker(t, 60, PALE, CARB), .56 - .49 * i, .290, h=.046)
        ch.paste(im, mini('E', 90), .905, .735, h=.045); ch.paste(im, mini('cut', 90), .965, .738, h=.045)
        ch.paste(im, sticker('98 RON', 50, K, PALE, CB), -1.805, .893, h=.020)
    # bonnet, roof, deck (viewer in front for the bonnet, behind for the deck)
    T_.paste(im, hexplate(560, 380, 78), 0, 1.335, w=.300, rot=90)
    T_.paste(im, wordmark(120, K), 0, 1.130 + .055, w=.30, rot=90)
    fasteners.keepers(im, T_, .280, 1.520, .077, 76, GOLD)
    T_.paste(im, wordmark(180, K, 'DORATA', gap=.19), 0, -2.075, w=.663, rot=-90)
    # The flash of the badge runs along the two engine rails and the ends of the wing.
    for side in (-1, 1):
        T_.poly(d, [(side * x, y) for x, y in RAIL], CARB)
        for k in range(3):
            x = .563 + k * .093
            Chart('WT').poly(d, [(side * (x + dx), y) for dx, y in ((0, -1.988), (.068, -1.988),
                                 (.133, -2.206), (.070, -2.206))], CARB)
    for s in (-1, 1):
        T_.paste(im, sticker('VELTREX', 60, K, None), s * .47, 1.36, w=.13, rot=90 + s * -17)
        T_.paste(im, hexbadge(180), s * .645, -1.80, h=.075, rot=-90)
    F_.paste(im, mini('tow', 90), -.250, .290 - .06, h=.045)
    F_.paste(im, wordmark(60, K), 0, .2135, w=.24)
    B_.paste(im, mini('tow', 90), .46, .56, h=.050); B_.paste(im, sticker('TORVANE', 60, W, CARB), -.52, .575, w=.22); B_.paste(im, sticker('FERNWICK', 60, W, CARB), .68, .575, w=.22)
    Chart('WT').paste(im, wordmark(160, K, gap=.24), 0, -2.070, w=.702)
    Chart('WB').paste(im, wordmark(160, K, 'DORATA'), 0, -2.070, w=.639, rot=180)
    for k in ('PR', 'PL'):
        c = Chart(k); c.paste(im, hexplate(420, 290, 58), -2.115, 1.268, w=.180); c.paste(im, hexbadge(160), -1.985, 1.215, h=.050)
    im.save(OUT + 'livery_decals.webp', quality=90, method=6, exact=False)


def numbers():
    Wd, H = 2048, 256; im = Image.new('RGBA', (Wd, H), (255, 255, 255, 0)); cell = Wd / 10
    for i in range(10):
        t = fit_h(text_img(str(i), 300, (255, 255, 255, 255), CBI), 212)
        if t.width > cell - 12: t = t.resize((int(cell - 12), 212), Image.LANCZOS)
        im.alpha_composite(t, (int(i * cell + (cell - t.width) / 2), 22))
    im.save(OUT + 'digits.png'); S = LY.S; pl = []
    col = [.86, .76, .50]
    def add(name, uv, w, h, a): pl.append(dict(name=name, u=round(uv[0], 5), v=round(1 - uv[1], 5), width=round(w * S, 5), height=round(h * S, 5), angle=round(a, 6), color=col))
    add('door_right', LY.uv_right(*DOORPLATE), .290, .215, 0); add('door_left', LY.uv_left(*DOORPLATE), .290, .215, 0)
    add('bonnet', LY.uv_top(0, 1.335), .170, .125, -math.pi / 2)
    add('plate_right', LY.uv_plate(1, -2.115, 1.268), .100, .078, 0); add('plate_left', LY.uv_plate(-1, -2.115, 1.268), .100, .078, 0)
    json.dump(pl, open(OUT + 'number.json', 'w'), indent=1)


# ------------------------------------------------------------------ helpers for the small tiles
def normal_from_height(h, strength=2.0):
    h = h.convert('L')
    dx = h.filter(ImageFilter.Kernel((3, 3), [-1, 0, 1, -2, 0, 2, -1, 0, 1], scale=2, offset=128)); dy = h.filter(ImageFilter.Kernel((3, 3), [-1, -2, -1, 0, 0, 0, 1, 2, 1], scale=2, offset=128))
    k = strength / 255 * 2; ev = ImageMath.lambda_eval
    fx = ev(lambda a: (a['float'](a['q']) - 128) * k, q=dx); fy = ev(lambda a: (a['float'](a['q']) - 128) * k, q=dy)
    ln = ev(lambda a: (a['x'] ** 2 + a['y'] ** 2 + 1) ** .5, x=fx, y=fy)
    r = ev(lambda a: a['convert']((-a['x'] / a['l'] * .5 + .5) * 255, 'L'), x=fx, l=ln); g = ev(lambda a: a['convert']((a['y'] / a['l'] * .5 + .5) * 255, 'L'), y=fy, l=ln); b = ev(lambda a: a['convert']((1 / a['l'] * .5 + .5) * 255, 'L'), l=ln)
    return Image.merge('RGB', (r, g, b))


def nrm(im, name): im.save(OUT + name, quality=90, subsampling=0)


def noise(w, h, amp, blur=0.0):
    im = Image.effect_noise((w, h), amp); return im.filter(ImageFilter.GaussianBlur(blur)) if blur else im


def add_noise(im, amp, blur, k=3):
    n = noise(*im.size, amp, blur); return ImageChops.add(im, Image.merge('RGB', (n, n, n)).point(lambda v: max(0, v - 128) // k))


def tyre():
    Wd, H = 2048, 512; col = Image.new('RGB', (Wd, H), (25, 25, 26)); d = ImageDraw.Draw(col); hg = Image.new('L', (Wd, H), 128); dh = ImageDraw.Draw(hg); rg = Image.new('L', (Wd, H), 212)
    t0, t1 = int(H * .345), int(H * .655); d.rectangle([0, t0, Wd, t1], fill=(33, 31, 29)); ImageDraw.Draw(rg).rectangle([0, t0, Wd, t1], fill=230)
    for v in (.055, .095, .305, .695, .905, .945): dh.line([0, v * H, Wd, v * H], fill=168, width=3)
    for v in (.33, .67):
        for k in range(68):
            x = k * Wd / 68; dh.rectangle([x, v * H - 8, x + 11, v * H + 8], fill=178)
    for half in (0, 1):
        st = Image.new('L', (Wd, 100), 0)
        it = [fit_h(text_img('VELTREX', 100, W, CBI, .15), 50), fit_h(bolt(200, W), 52), fit_h(text_img('MASTER OF NONE', 100, W, CB, .04), 36).resize((348, 32)), fit_h(text_img('245/50 R19  106Y', 100, W, CSB, .02), 22)]
        gap = (Wd / 2 - sum(t.width for t in it)) / len(it)          # the ring closes: no word is cut at the seam
        for rep in range(2):
            x = rep * Wd / 2 + gap / 2
            for t in it: st.paste(255, (int(x), (100 - t.height) // 2 + 7), t.getchannel('A')); x += t.width + gap
        if half: st = st.rotate(180)
        y0 = int(H * (.735 if not half else .070)); col.paste((168, 124, 48), (0, y0), st.point(lambda v: int(v * .80))); soft = st.filter(ImageFilter.GaussianBlur(.9))
        hg.paste(ImageChops.lighter(hg.crop((0, y0, Wd, y0 + 100)), ImageChops.add(Image.new('L', st.size, 128), soft.point(lambda v: v * .45))), (0, y0))
    col = add_noise(col, 24, .7); dust = Image.new('RGB', (Wd, H), (84, 72, 58)); col = Image.blend(col, Image.composite(dust, col, noise(Wd, H, 90, 6).point(lambda v: max(0, v - 118) * 3)), .35)
    col.save(OUT + 'tyre_col.webp', quality=88); nrm(normal_from_height(hg.filter(ImageFilter.GaussianBlur(1)), 3), 'tyre_nrm.jpg'); rg.save(OUT + 'tyre_rgh.webp', quality=85)


def plate():
    im = Image.new('RGB', (1024, 512), (12, 12, 13)); d = ImageDraw.Draw(im)
    d.rectangle([0, 256, 1024, 512], fill=(236, 200, 96))
    for y0, fg in ((0, (226, 170, 72)), (256, (14, 13, 12))):
        d.rounded_rectangle([8, y0 + 8, 1015, y0 + 247], radius=26, outline=fg, width=7)
        t = fit_h(text_img('SD 24 ORO', 200, fg + (255,), 'FiraSansCondensed-Bold.ttf', .10), 142); im.paste(t, ((1024 - t.width) // 2, y0 + 57), t)
    im.save(OUT + 'plate_col.webp', quality=90)


def mesh():
    s = 256; q = 4; S = s * q; im = Image.new('L', (S, S), 0); d = ImageDraw.Draw(im); c, r = 4, 4; w = S / c; h = S / r
    for j in range(-1, r + 1):
        for i in range(-1, c + 1):
            cx, cy = (i + .5 + (.5 if j % 2 else 0)) * w, (j + .5) * h
            p = [(cx + dx * w, cy + dy * h) for dx, dy in ((0, -2 / 3), (.5, -1 / 3), (.5, 1 / 3), (0, 2 / 3), (-.5, 1 / 3), (-.5, -1 / 3))]; d.line(p + [p[0], p[1]], fill=255, width=int(w * .15), joint='curve')
    a = im.resize((s, s), Image.LANCZOS); o = Image.new('RGBA', (s, s), (22, 21, 20, 0)); o.putalpha(a); o.save(OUT + 'mesh_col.png')


def flap():
    s = 512; im = Image.new('RGB', (s, s), (17, 17, 18)); d = ImageDraw.Draw(im)
    t = fit_w(wordmark(120, GOLD), s * .78); im.paste(t, ((s - t.width) // 2, 236), t); b = hexbadge(150); im.paste(b, ((s - 150) // 2, 60), b)
    d.rectangle([40, 372, s - 40, 378], fill=(150, 112, 46)); t = text_img('VELTREX', 30, W, CBI, .1); im.paste(t, ((s - t.width) // 2, 402), t)
    add_noise(im, 14, .6, 2).save(OUT + 'flap_col.webp', quality=88)


def cabin():
    """interior, metal_bright and dash: art/car_d/cabin_tex.py"""
    import cabin_tex; cabin_tex.paint(OUT, nrm, normal_from_height, wordmark, bolt, GOLD)


def suit():
    s = 1024; im = Image.new('RGB', (s, s), (37, 37, 41)); d = ImageDraw.Draw(im); d.rectangle([s // 2, s * 3 // 4, s, s], fill=(16, 16, 17)); d.rectangle([s // 2, s // 2, s, s * 3 // 4], fill=(202, 146, 54))
    hg = add_noise(Image.new('RGB', (s, s), (128,) * 3), 30, 1.5, 2).convert('L'); im.save(OUT + 'suit_col.webp', quality=88); nrm(normal_from_height(hg, 1.5), 'suit_nrm.jpg'); Image.new('L', (256, 256), 215).save(OUT + 'suit_rgh.webp', quality=80)


GOLDS = {'gold': [.94, .61, .20], 'silver': [.80, .81, .83], 'bronze': [.62, .30, .13]}


def materials_json():
    T = lambda n, r=True, k=True: dict(color=f'{n}_col.webp', **({'normal': f'{n}_nrm.jpg'} if k else {}), **({'roughness': f'{n}_rgh.webp'} if r else {}))
    m = lambda b, r, me=0.0, c=0.0, **kw: dict(base=b, roughness=r, metallic=me, clearcoat=c, **kw)
    g = [.89, .601, .232]
    M = {'paint': dict(m(GOLDS['gold'], .15, 1.0, 1.0), metals=GOLDS, textures=dict(mask='livery_mask.png', decals='livery_decals.webp'), note='mask red = bright polished gold, green = deep satin gold, blue = pale gold lines; decals over by alpha'),
         'trim': m([.013, .013, .014], .38, 0, .3), 'metal_bright': m([1, 1, 1], .24, 1.0, textures=T('metal')), 'metal_dark': m([.14, .135, .128], .32, 1.0), 'rim': m(g, .225, 1.0, .47, road=[.747, .439, .156, .276, 1.0]), 'tyre': m([1, 1, 1], .85, textures=T('tyre')),
         'disc': m([.34, .32, .31], .34, 1.0), 'caliper': m([.290, .013, .007], .29, 0, .62), 'glass': m([.62, .66, .64], 0.0, opacity=.3), 'lamp_glass': m([.96, .96, .96], .02, opacity=.15), 'mirror': m([.9, .9, .9], .02, 1.0), 'lamp_reflector': m([.93, .93, .93], .06, 1.0),
         'lamp_head': m([.89, .94, 1], .16, emissive=[1, .93, .8]), 'lamp_drive': m([1, .97, .9], .2, emissive=[1, .96, .88]), 'lamp_tail': m([.23, .003, .009], .18, 0, .69, emissive=[1, .03, .02]), 'lamp_brake': m([.53, .009, .003], .16, 0, .69, emissive=[1, .04, .02]),
         'lamp_reverse': m([.85, .85, .85], .2, 0, .6, emissive=[1, 1, .95]), 'lamp_indicator': m([.95, .36, .01], .22, 0, .6, emissive=[1, .45, .02]),
         'interior': m([1, 1, 1], .55, textures=T('interior')), 'dash': m([1, 1, 1], .6, textures=T('dash', k=False)), 'fabric': m([.016, .0155, .016], .9), 'suede': m([.026, .0255, .027], .95), 'harness': m([.74, .455, .09], .78), 'cage': m([.51, .30, .079], .30, 0, .58),
         'suit': m([1, 1, 1], .85, textures=T('suit')), 'helmet': m([.72, .42, .11], .2, 0, .9), 'visor': m([.012, .011, .010], .03, 0, 1.0, opacity=.85), 'mesh': m([.02, .02, .02], .45, .6, textures=dict(color='mesh_col.png'), note='alpha tested, repeats'),
         'plate': m([1, 1, 1], .35, textures=dict(color='plate_col.webp')), 'flap': m([1, 1, 1], .6, textures=dict(color='flap_col.webp')), 'underbody': m([.022, .022, .024], .75)}
    f = round(-1.5 * math.pi, 6); M['needles'] = {'needle_rpm': dict(zero_angle=0.0, full_angle=f, zero_value=0, full_value=9000, unit='rpm', axis='local Z'), 'needle_speed': dict(zero_angle=0.0, full_angle=f, zero_value=0, full_value=320, unit='km/h', axis='local Z')}
    json.dump(M, open(OUT + 'materials.json', 'w'), indent=1)


if __name__ == '__main__':
    J = dict(json=materials_json, numbers=numbers, decals=livery_decals, tyre=tyre, plate=plate, mesh=mesh, flap=flap, cabin=cabin, suit=suit, mask=livery_mask)
    for k, fn in J.items():
        if not sys.argv[1:] or k in sys.argv[1:]: fn(); print('ok', k)
    # proof only: the game draws the digits itself
    if not sys.argv[1:] or 'numbers' in sys.argv[1:]:
        dg = Image.open(OUT + 'digits.png'); pr = Image.new('RGBA', (N, N), (0, 0, 0, 0)); c = 204.8
        lin = lambda v: int(255 * (1.055 * v ** (1 / 2.4) - .055))
        for p in json.load(open(OUT + 'number.json')):
            t = Image.new('L', (410, 256), 0)
            for i, k in enumerate((6, 3)): t.paste(dg.crop((int(k * c), 0, int(k * c) + 204, 256)).getchannel('A'), (i * 205, 0))
            t = t.resize((int(p['width'] * N), int(p['height'] * N)), Image.LANCZOS); im = Image.new('RGBA', t.size, tuple(map(lin, p['color'])) + (0,)); im.putalpha(t)
            if p['angle']: im = im.rotate(-math.degrees(p['angle']), expand=True, resample=Image.BICUBIC)
            pr.alpha_composite(im, (int(p['u'] * N - im.width / 2), int(p['v'] * N - im.height / 2)))
        pr.save(HERE + '/work/proof_numbers.png')
