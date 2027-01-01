"""The Oni's own graphics: mask emblem, big letters, claw-torn border, decals. Used by textures.py."""
import math, random
from PIL import Image, ImageDraw, ImageFilter
import layout as LY

MASK = [[(-0.34, 0.30), (-0.62, 0.42), (-0.80, 0.66), (-0.74, 1.00), (-0.98, 0.74), (-0.96, 0.36), (-0.74, 0.08), (-0.46, 0.02)],
        [(-0.70, -0.04), (-0.40, -0.02), (-0.10, -0.26), (0.10, -0.26), (0.40, -0.02), (0.70, -0.04), (0.62, -0.34), (0.30, -0.40), (0.12, -0.62), (-0.12, -0.62), (-0.30, -0.40), (-0.62, -0.34)],
        [(-0.52, -0.52), (-0.30, -0.58), (-0.24, -0.74), (-0.36, -1.02), (-0.50, -0.80)]]
MASK = MASK + [[(-x, y) for x, y in MASK[0]], [(-x, y) for x, y in MASK[2]]]
W = (247, 246, 241, 255); K = (13, 13, 16, 255); RED = (196, 22, 28, 255)


def mask(size, ink=W, edge=None):
    """the horned mask as a picture `size` pixels square, edge = colour of a thin outline"""
    s = size * 4; c = s / 2; k = s * 0.44
    def lay(grow):
        m = Image.new('L', (s, s), 0); d = ImageDraw.Draw(m)
        for poly in MASK:
            P = [(c + x * k, c - (y + 0.01) * k) for x, y in poly]; d.polygon(P, fill=255)
            if grow: d.line(P + P[:2], fill=255, width=int(grow * 2), joint='curve')
        return m
    im = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    if edge: im.paste(Image.new('RGBA', (s, s), edge), (0, 0), lay(s * 0.020))
    im.paste(Image.new('RGBA', (s, s), ink), (0, 0), lay(0)); return im.resize((size, size), Image.LANCZOS)


def oni(h, ink=W, edge=None, slant=0.14, e=0.055):
    """three plain letters, drawn: O N I. Slanted a little, cut corners, thick enough to read from far"""
    S = 4; H = h * S; st = 0.255 * H; w = 0.88 * H; gap = 0.17 * H; pad = int(0.16 * H); cut = 0.17 * H
    Wd = int(w * 2 + st + gap * 2 + slant * H + 2 * pad); Hh = int(H + 2 * pad)
    def poly(d, P, f): d.polygon([(pad + x + slant * (H - y), pad + y) for x, y in P], fill=f)
    m = Image.new('L', (Wd, Hh), 0); d = ImageDraw.Draw(m); x = 0
    o = lambda a, b, c_, x: [(x + a + c_, b), (x + w - a - c_, b), (x + w - a, b + c_), (x + w - a, H - b - c_), (x + w - a - c_, H - b), (x + a + c_, H - b), (x + a, H - b - c_), (x + a, b + c_)]
    poly(d, o(0, 0, cut, 0), 255); poly(d, o(st, st * 0.86, cut * 0.42, 0), 0); x = w + gap
    poly(d, [(x, 0), (x + st * 1.10, 0), (x + w - st, H * 0.62), (x + w - st, 0), (x + w, 0), (x + w, H), (x + w - st * 1.10, H), (x + st, H * 0.38), (x + st, H), (x, H)], 255); x += w + gap
    poly(d, [(x, 0), (x + st, 0), (x + st, H), (x, H)], 255)
    im = Image.new('RGBA', (Wd, Hh), (0, 0, 0, 0))
    if edge:
        g = m.filter(ImageFilter.GaussianBlur(e * H * 0.55)).point(lambda v: 255 if v > 26 else 0).filter(ImageFilter.GaussianBlur(1.5)); im.paste(Image.new('RGBA', im.size, edge), (0, 0), g)
    im.paste(Image.new('RGBA', im.size, ink), (0, 0), m); im = im.resize((Wd // S, Hh // S), Image.LANCZOS); return im.crop(im.getbbox())


def torn(p0, p1, w0, bend=0.0, seed=1, rough=0.10, n=46, both=False):
    """outline of one claw mark from p0 (wide) to p1 (a point): slightly bent, edges torn"""
    r = random.Random(seed); (x0, y0), (x1, y1) = p0, p1; dx, dy = x1 - x0, y1 - y0; L = math.hypot(dx, dy); nx, ny = -dy / L, dx / L; A, B = [], []
    ja = jb = 0.0
    for i in range(n + 1):
        t = i / n; w = w0 * (1 - t) ** 0.80 * (1 + 0.25 * math.sin(math.pi * t)) * (min(1, t / 0.30) ** 0.62 if both else 1); c = bend * L * 4 * t * (1 - t)
        if i % 2 == 0: ja = r.uniform(-1, 1) * rough * w0 * min(1, (1 - t) * 3) * (0.35 + 0.65 * min(1, t * 4))
        if i % 3 == 0: jb = r.uniform(-1, 1) * rough * w0 * min(1, (1 - t) * 3) * (0.35 + 0.65 * min(1, t * 4))
        cx, cy = x0 + dx * t + nx * c, y0 + dy * t + ny * c; A.append((cx + nx * (w / 2 + ja), cy + ny * (w / 2 + ja))); B.append((cx - nx * (w / 2 + jb), cy - ny * (w / 2 + jb)))
    return A + B[::-1]


# claw marks on the flanks: red ones reach back into the white, white ones forward into the red. (y, z)
SIDE_RED = [((-0.98, 0.998), (-1.93, 0.955), 0.088, 0.02), ((-1.00, 0.945), (-2.215, 0.835), 0.108, 0.03), ((-1.02, 0.810), (-2.130, 0.690), 0.095, 0.03), ((-1.30, 0.700), (-2.060, 0.560), 0.105, 0.02), ((-1.50, 0.520), (-2.000, 0.420), 0.100, 0.02)]
SIDE_WHITE = [((-1.95, 0.905), (-1.120, 0.888), 0.036, 0.02), ((-1.90, 0.752), (-0.960, 0.760), 0.034, 0.02)]


def border(z):
    if z > 0.99: return -1.215 + (z - 0.996) * 0.915                                 # up the roof pillar: a clean edge along the door frame
    return -1.10 - 0.10 * math.sin((z - 0.2) * 2.6)


def paint_mask(Chart, N, S2=2):
    """red = first colour, green = second, blue = third. S2: drawn that much larger"""
    NN = N * S2; im = Image.new('RGB', (NN, NN), (255, 0, 0)); d = ImageDraw.Draw(im); R, G, B = (255, 0, 0), (0, 255, 0), (0, 0, 255)
    ch = {k: Chart(k) for k in ('R', 'L', 'T', 'F', 'B', 'WT', 'WB', 'W2T', 'W2B', 'PR', 'PL')}; k_ = NN / N
    def poly(c, pts, f): d.polygon([tuple(q * k_ for q in ch[c].pt(a, b)) for a, b in pts], fill=f)
    zs = [0.0 + i * 0.05 for i in range(31)]
    for c in ('R', 'L'):
        poly(c, [(border(z), z) for z in zs] + [(-2.45, 1.5), (-2.45, 0.0)], G)
        for i, (a, b, w, bend) in enumerate(SIDE_RED):                               # a thin dark claw runs along under each red one
            sh = lambda p, dy=0.0, dz=0.0: (p[0] + dy, p[1] + dz)
            poly(c, torn(sh(a, -0.10, -w * 0.36), sh(b, 0.10, -w * 0.36), w * 0.80, bend, 50 + i, 0.12, both=True), B)
            poly(c, torn(a, b, w, bend, 10 + i), R)
        for i, (a, b, w, bend) in enumerate(SIDE_WHITE): poly(c, torn(a, b, w, bend, 30 + i, both=True), G)
        for p in MASK: poly(c, [(-1.190 + a * 0.072 + b * 0.040, 1.142 + b * 0.071) for a, b in p], R)      # the mask on the pillar
        # dark sill, its upper edge a long shallow wedge
        poly(c, [(0.90, 0.0), (0.90, 0.318), (0.10, 0.330), (-0.90, 0.352), (-0.90, 0.0)], B)
        poly(c, [(0.90, 0.330), (0.90, 0.338), (-0.90, 0.374), (-0.90, 0.364)], G)
        # Three cuts under the rear door lettering. Their tips run up the folded flare.
        for i, (z, y) in enumerate(((.518, -.848), (.463, -.790), (.406, -.703))):
            poly(c, torn((-.124, z), (y, z + .090), .036, .042, 110 + i, both=True), B)
            poly(c, torn((-.125, z + .009), (y + .021, z + .097), .027, .041, 114 + i, both=True), G)
        # black chin round the front corner
        poly(c, [(2.3, 0.0), (2.3, 0.232), (1.60, 0.232), (1.60, 0.0)], B)
        poly(c, [(-1.60, 0.0), (-1.60, 0.262), (-2.45, 0.262), (-2.45, 0.0)], B)
    # nose: red; fangs and inside of the mouth white; dark chin
    poly('F', [(-0.95, 0.10), (0.95, 0.10), (0.95, 1.00), (-0.95, 1.00)], R)
    poly('F', [(-0.95, 0.10), (0.95, 0.10), (0.95, 0.232), (-0.95, 0.232)], B)
    poly('F', [(-0.44, 0.255), (0.44, 0.255), (0.44, 0.480), (-0.44, 0.480)], G)
    # tail white, dark at the foot
    poly('B', [(-0.95, 0.10), (0.95, 0.10), (0.95, 1.10), (-0.95, 1.10)], G); poly('B', [(-0.95, 0.10), (0.95, 0.10), (0.95, 0.262), (-0.95, 0.262)], B)
    # The white rear bumper shows a flash of first colour beside each reflector.
    for sx in (-1, 1):
        for i, (z, x) in enumerate(((.511, .245), (.436, .305), (.373, .386))):
            poly('B', torn((sx * .848, z), (sx * x, z - .038), .032, .010 * sx, 117 + i), B)
            poly('B', torn((sx * .848, z + .012), (sx * x, z - .034), .029, .010 * sx, 120 + i), R)
    # from above: the boot is white, the roof tears open towards the back, claws over the bonnet's left side
    poly('T', [(-0.95, -0.86), (0.95, -0.86), (0.95, -2.45), (-0.95, -2.45)], G)
    for i, (x, y1, w) in enumerate(((-0.50, -1.02, 0.17), (-0.27, -1.09, 0.15), (-0.02, -1.05, 0.17), (0.24, -1.10, 0.16), (0.49, -1.02, 0.17))):
        poly('T', torn((x - 0.015, -0.82), (x + 0.030, y1 - 0.05), w * 0.9, 0.0, 70 + i), B); poly('T', torn((x, -0.80), (x + 0.035, y1), w, 0.0, 60 + i), R)
    for i, (x, y1, w) in enumerate(((-0.385, -0.72, 0.050), (-0.145, -0.66, 0.050), (0.110, -0.70, 0.050), (0.365, -0.64, 0.050))): poly('T', torn((x, -0.92), (x + 0.02, y1), w, 0.0, 80 + i), G)
    for i, (x0, y0, x1, y1, w) in enumerate(((0.660, 1.050, 0.400, 1.930, 0.070), (0.560, 0.980, 0.300, 1.760, 0.062), (0.740, 1.260, 0.530, 1.960, 0.056))):
        poly('T', torn((-x0 - 0.012, y0), (-x1 - 0.012, y1), w * 1.14, 0.03, 90 + i, both=True), B); poly('T', torn((-x0, y0), (-x1, y1), w, 0.03, 90 + i, both=True), G)
    # wing: red blades, dark plates and legs; mirrors white
    for c in ('WT', 'WB', 'W2T', 'W2B'): poly(c, [(-0.80, LY.WY - 0.19), (0.80, LY.WY - 0.19), (0.80, LY.WY + 0.19), (-0.80, LY.WY + 0.19)] if c[1] != '2' else [(-0.75, LY.WY - 0.11), (0.75, LY.WY - 0.11), (0.75, LY.WY + 0.11), (-0.75, LY.WY + 0.11)], R)
    poly('WT', [(-0.80, LY.WY - 0.19), (0.80, LY.WY - 0.19), (0.80, -2.152), (-0.80, -2.152)], G)      # the lip on the trailing edge
    for sx in (-1, 1):
        for i in range(3):
            x = sx * (.735 - .063 * i)
            poly('WT', torn((x, LY.WY - .110), (x - sx * .085, LY.WY + .112 - i * .015), .053, .023 * sx, 123 + i), G)
    for c in ('PR', 'PL'): poly(c, [(-2.25, 0.98), (-1.83, 0.98), (-1.83, 1.46), (-2.25, 1.46)], B)
    u0, v0 = LY.LEGS; d.rectangle([(u0 - 0.002) * NN, (1 - (v0 + 0.09)) * NN, (u0 + 0.077) * NN, NN], fill=B)
    u0, v0 = LY.MIRR; d.rectangle([(u0 - 0.004) * NN, (1 - (v0 + 0.12)) * NN, NN, NN], fill=G)
    return im.resize((N, N), Image.LANCZOS)
