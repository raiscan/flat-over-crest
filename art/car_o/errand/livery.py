"""Paint of the Wade Errand: a van that has been white. Hand-painted stripe and sentence, a corner that was mended, rust where water stands, and a drawing in the dirt."""
from tex import *

R1, G2, B3 = (255, 0, 0), (0, 255, 0), (0, 0, 255)
PLATE_AT, PLATE_WH = (0.545, 0.900), (0.480, 0.372)
ROOF_AT, ROOF_WH = (-0.360, -1.100), (0.560, 0.440)
FIELD = (-2.150, -0.120, 1.268, 1.770)                                       # pressed field in the long wall
DIRT = (-0.765, -0.012, 0.655, 1.215)                                        # left back door: x0, x1, z0, z1
Q = 2


def wob(y, s): return 0.0042 * math.sin(y * 5.1 + s) + 0.0026 * math.sin(y * 13.7 + 2 * s) + 0.0012 * math.sin(y * 41 + 3 * s)


def hand_line(d, ch, y0, y1, z, w, fill, s, q=1):
    """a stripe drawn with a brush and a steady enough hand; y0 is where the brush was put down"""
    n = 90; P = [(y0 + (y1 - y0) * i / n) for i in range(n + 1)]; hw = lambda i: w / 2 * (1 + 0.16 * math.sin(i * 0.31 + s) + 0.10 * math.sin(i * 0.83)) * min(1.0, 0.45 + i / 5) * min(1.0, 0.30 + (n - i) / 6)
    ch.poly(d, [(y, z + wob(y, s) + hw(i)) for i, y in enumerate(P)] + [(y, z + wob(y, s) - hw(i)) for i, y in list(enumerate(P))[::-1]], fill, q)


def sentence(wide, squeeze=0.80):
    """WADE & DAUGHTER, / WE'RE ON OUR WAY: signwriter's capitals; the second line ran out of van, so its last letters get narrower and climb. White on black, Q times the atlas"""
    k = PPM * Q; W_, H_ = int(wide * k), int(0.440 * k); im = Image.new('L', (W_, H_), 0); rn = random.Random(12)
    def row(txt, base, h, x, limit=None):
        f = font(XBI, h / 0.689); probe = ImageDraw.Draw(im); L = [probe.textlength(c, font=f) for c in txt]; full = sum(L)
        for i, c in enumerate(txt):
            s = 1.0; up = 0.0; hh = 1.0; x += h * 0.145 * (limit is not None and i < 10)
            if limit and x + sum(L[i:]) > limit - 2: s = max(0.34, (limit - x) / max(1.0, sum(L[i:]))); u = (i - 9) / 6.0; up = h * 0.10 * max(0, u) ** 2; s = min(s, 1.0); hh = 1.0 - 0.10 * max(0, u)
            if c != ' ':
                m = int(h * .3); t = Image.new('L', (int(L[i]) + 2 * m, int(h * 1.7)), 0); ImageDraw.Draw(t).text((m, h * 1.25), c, fill=255, font=f, anchor='ls', stroke_width=max(1, int(h * .012)), stroke_fill=255); t = t.resize((max(2, int(t.width * s)), max(2, int(t.height * hh))), Image.LANCZOS); t = t.rotate(rn.uniform(-1.3, 1.3), resample=Image.BICUBIC); im.paste(255, (int(x - m * s), int(base - h * 1.25 * hh - up + rn.uniform(-1, 1) * h * .018)), t)
            x += L[i] * s
        return x
    row('WADE & DAUGHTER,', 0.185 * k, 0.150 * k, 0.012 * k); row("WE'RE ON OUR WAY", 0.402 * k, 0.152 * k, 0.012 * k, limit=W_ - 0.010 * k); return soft(im, 0.0032 * k)


_S = []


def mask():
    q = 2; d = Areas(R1)
    for ch in (R_, L_):
        for yw in (-YW, YW): ch.poly(d, [(yw + (RA + 0.055) * math.cos(t), ZA + (RA + 0.055) * math.sin(t)) for t in [math.pi * 2 * j / 90 for j in range(90)]], G2, q)
        ch.poly(d, [(-0.905, 0.16), (-0.905, 0.268), (0.905, 0.268), (0.905, 0.16)], G2, q)
        hand_line(d, ch, 1.180, -2.300, 1.214, 0.020, B3, 0.7 if ch is R_ else 2.1, q)
        # Three brush marks make the delivery arrow on each side. They
        # follow the same custom colour as the writing above.
        for start, w in ((-1.888, .495), (-1.327, .148), (-1.118, .086)):
            ch.poly(d, [(start, .958), (start+.107, 1.021), (start, 1.086),
                        (start+w, 1.086), (start+w+.105, 1.021), (start+w, .958)], B3, q)
    for s in (-1, 1):
        T_.poly(d, [(s*.505, 1.506), (s*.591, 1.506), (s*.510, 2.015), (s*.424, 2.015)], B3, q)
        T_.poly(d, [(s*.611, 1.506), (s*.637, 1.506), (s*.556, 2.015), (s*.530, 2.015)], G2, q)
    im = d.picture(q); swatches(im_mask=im)
    t = sentence(FIELD[1] - FIELD[0] - 0.050); s = t.resize((t.width // Q, t.height // Q), Image.BOX); _S[:] = [s]
    for ch in (R_, L_): x, y = ch.pt((FIELD[0] + FIELD[1]) / 2, (FIELD[2] + FIELD[3]) / 2); im.paste(B3, (int(x - s.width / 2), int(y - s.height / 2)), s)
    x, y, w, h = rect_px(LY.STRIPE); ImageDraw.Draw(im).rectangle([x, y, x + w, y + h], fill=B3); im.save(OUT + 'livery_mask.png', compress_level=7)


# ------------------------------------------------------------------ dirt with a drawing in it
def dirt():
    """a coat of road dirt on the left back door; a finger has been through it"""
    q = 2; x0, x1, z0, z1 = DIRT; w, h = int((x1 - x0) * PPM * q), int((z1 - z0) * PPM * q); X = lambda x: (x - x0) * PPM * q; Y = lambda z: (z1 - z) * PPM * q; ln = Image.new('L', (w, h), 0); d = ImageDraw.Draw(ln); r = 0.0062 * PPM * q; rn = random.Random(4)
    def fing(P, k=1.0): stroke_line(d, [(X(a) + rn.uniform(-1, 1), Y(b) + rn.uniform(-1, 1)) for a, b in P], r * k, 255)
    arc = lambda cx, cz, rx, rz, a, b, n=16: [(cx + rx * math.cos(math.radians(a + (b - a) * i / n)), cz + rz * math.sin(math.radians(a + (b - a) * i / n))) for i in range(n + 1)]
    # the small van: box, bonnet, window, wheels, an eye and a smile
    ox, oz = -0.580, 0.955; V = lambda P: [(ox + a, oz + b) for a, b in P]
    fing(V([(0.005, 0.030), (0.000, 0.190), (0.012, 0.204), (0.240, 0.206), (0.282, 0.128), (0.366, 0.114), (0.376, 0.034), (0.340, 0.030)])); fing(V([(0.110, 0.028), (0.250, 0.029)])); fing(V([(0.218, 0.186), (0.216, 0.126), (0.262, 0.124)]), .8)
    for cx in (0.056, 0.296): fing(V(arc(cx, 0.022, 0.036, 0.036, 20, 385)))
    fing(V(arc(0.336, 0.092, 0.0060, 0.0060, 0, 360)), .7); fing(V(arc(0.330, 0.072, 0.040, 0.026, 200, 330)), .8)
    for k in range(3): fing(V([(-0.030, 0.070 + 0.045 * k), (-0.075 - 0.02 * (k == 1), 0.068 + 0.045 * k)]), .8)
    # letters by finger: the same strokes a child is taught
    G = {'A': [[(0, 0), (.5, 1), (1, 0)], [(.2, .38), (.8, .36)]], 'L': [[(0, 1), (0, 0), (.85, .02)]], 'S': [arc(.5, .75, .42, .25, 40, 270), arc(.5, .25, .44, .25, 90, -140)], 'O': [arc(.5, .5, .5, .5, 100, 465)], 'V': [[(0, 1), (.5, 0), (1, 1)]], 'I': [[(.5, 1), (.5, 0)]], 'B': [[(0, 0), (0, 1)] + arc(.35, .76, .40, .24, 90, -90) + arc(.38, .26, .48, .26, 90, -90) + [(0, 0)]], 'E': [[(.85, 1), (0, 1), (0, 0), (.9, 0)], [(0, .52), (.7, .52)]], 'N': [[(0, 0), (0, 1), (.9, 0), (.9, 1)]], 'W': [[(0, 1), (.27, 0), (.5, .7), (.75, 0), (1, 1)]], 'H': [[(0, 0), (0, 1)], [(.9, 0), (.9, 1)], [(0, .5), (.9, .52)]], 'T': [[(0, 1), (1, 1)], [(.5, 1), (.5, 0)]]}
    WD = dict(I=.42, W=1.25, L=.85)
    for i, (txt, xs, zb, h_, w_) in enumerate((('ALSO AVAILABLE', -0.735, 0.842, 0.062, 0.0400), ('IN WHITE', -0.600, 0.735, 0.074, 0.0480))):
        x = xs
        for j, c in enumerate(txt):
            if c == ' ': x += w_ * .62; continue
            wd = w_ * WD.get(c, 1.0); dz = rn.uniform(-.003, .003) - 0.0010 * j * (i == 0)
            for S in G[c]: fing([(x + a * wd, zb + dz + b * h_ * rn.uniform(.97, 1.03)) for a, b in S], .74)
            x += wd + w_ * .34
    ln = ln.filter(ImageFilter.GaussianBlur(1.6)); f = ln.resize((w // q, h // q), Image.BOX); w, h = f.size
    thick = cloud(w, h, (150, 60, 18, 5), 61); fall = band(w, h, lambda u, v: ss(0.0, 0.17, v) * (0.55 + 0.45 * ss(0.0, 0.10, u)) * (0.55 + 0.45 * ss(1.0, 0.90, u)) * ss(1.0, 0.975, v)); a = ImageChops.multiply(thick.point([clamp(168 + v * .30) for v in range(256)]), fall)
    # rain has run down through it
    runs = rnd_field(w, 8, 11, 62).resize((w, h), Image.BICUBIC); a = ImageChops.multiply(a, lev(runs, 18, 92).point([170 + v * 85 // 255 for v in range(256)])); a = ImageChops.multiply(a, f.point([255 - v * 236 // 255 for v in range(256)]))
    rim = ImageChops.subtract(f.filter(ImageFilter.GaussianBlur(2.2)), f).point([min(255, v * 2) for v in range(256)]); tone = cloud(w, h, (50, 9, 4), 63); im = ImageOps.colorize(tone, (92, 78, 60), (140, 122, 96), (116, 100, 78)); im = Image.composite(ImageChops.multiply(im, Image.new('RGB', im.size, (180, 176, 170))), im, rim); im.putalpha(a); return im


def board(w, h, seed):
    """white field for the number, painted inside masking tape: an even white, the edge a little uneven"""
    m = 14; im = Image.new('L', (w + 2 * m, h + 2 * m), 0); ImageDraw.Draw(im).rounded_rectangle([m, m, m + w, m + h], radius=int(h * 0.05), fill=255); n = cloud(im.width, im.height, (40, 13, 5), seed); a = ImageChops.add(im.filter(ImageFilter.GaussianBlur(3.0)), n.point([v * 60 // 255 for v in range(256)]), 1.0, -30); a = lev(a, 112, 144)
    t = cloud(im.width, im.height, (60, 20), seed + 1).point([244 + v * 11 // 255 for v in range(256)]); out = Image.merge('RGB', (t, t, t.point([v * 250 // 255 for v in range(256)]))); out.putalpha(a); return out


def film(im, ch, a0, a1, b0, b1, want, seed):
    """thin road dirt that nobody has washed off; want(a, b) in car metres -> 0..1"""
    w, h = int(abs(a1 - a0) * PPM), int(abs(b1 - b0) * PPM); left = ch.k == 'L'; k = band(w, h, lambda u, v: want(a1 + (a0 - a1) * u if left else a0 + (a1 - a0) * u, b1 + (b0 - b1) * v)); n = cloud(w, h, (120, 40, 12, 4), seed); t = cloud(w, h, (50, 9, 4), seed + 1)
    art = ImageOps.colorize(t, (104, 88, 68), (146, 128, 102), (124, 108, 86)); art.putalpha(ImageChops.multiply(k, n.point([90 + v * 165 // 255 for v in range(256)]))); put(im, art, ch, a0, a1, b0, b1)


def parcel():
    """The firm's old flying parcel. Brown paper, a bow, and two card wings."""
    art = Image.new('RGBA', (720, 360))
    d = ImageDraw.Draw(art)
    ink, kraft = (51, 46, 43), (205, 154, 90)
    def draw(pts, face):
        d.polygon(pts, face)
        d.line(pts + pts[:1], ink, 11, joint='curve')
    for s in (-1, 1):
        for i in range(3):
            z = 85 + i*53
            edge = [(81,z+4), (339-42*i,z-24), (292-42*i,z+27), (94,z+59)]
            draw([(360+s*x, y) for x,y in edge], (219, 77, 45) if i != 1 else (252, 238, 210))
        draw([(360,143), (360+s*117,86), (360+s*117,245), (360,314)],
             kraft if s < 0 else (179, 124, 76))
    draw([(360,47), (477,86), (360,143), (243,86)], (238, 203, 136))
    for s in (-1, 1):
        d.line([(360-61*s,70), (360+61*s,115), (360+61*s,275)], (253, 240, 187), 15)
        bow = [(360,88), (360+30*s,32), (360+58*s,26), (360+63*s,51), (360,88)]
        d.line(bow, ink, 16, joint='curve')
    d.ellipse((343, 68, 377, 102), (220, 73, 42), ink, 8)
    return faded(art, .26, 14, .107)


def deliveries(D):
    stamp = parcel()
    for ch in (R_, L_):
        ch.paste(D, stamp, -.470, .970, w=.712, rot=-3 if ch is R_ else 3)
        ch.paste(D, faded(sponsor('TORVANE'), .36, 7, .18), .567, .522, w=.336, rot=2)
        ch.paste(D, words('SAME DAY', .042, (66, 62, 55), XBI), -1.342, .896)
        ch.paste(D, words('USUALLY', .029, (96, 81, 66), CB), -1.342, .846)
        ch.paste(D, words('W & D', .051, (63, 52, 46), XBI), 1.390, .947)
        ch.paste(D, faded(sponsor('BRAEHEAD'), .27, 29, .13), -1.979, .688, w=.328, rot=-3)
    T_.paste(D, stamp, 0, 1.782, w=.629, rot=180)
    # The chevron tape on the replacement door was cut by hand.
    tape = Image.new('RGBA', (570, 92), (240, 223, 181, 255))
    d = ImageDraw.Draw(tape)
    for x in range(-106, 580, 114):
        d.polygon([(x,0), (x+62,0), (x+124,91), (x+62,91)], (199, 60, 35))
    tape = faded(tape, .19, 13, .20)
    for s in (-1, 1):
        B_.paste(D, tape if s < 0 else ImageOps.mirror(tape), .388*s, 1.810, w=.591, rot=.46*s)
    B_.paste(D, stamp, .410, 1.089, w=.359)
    shut_lines(D)


def decals():
    D = Image.new('RGBA', (N, N), (232, 230, 222, 0)); d = ImageDraw.Draw(D); rn = random.Random(83)
    # the mended corner: right, behind. New white, and the edge of the masking tape can be seen
    new = (250, 251, 250, 255); R_.poly(d, [(-2.600, 0.640), (-2.600, 1.158), (-2.075, 1.158), (-2.090, 0.905), (-2.070, 0.640)], new); B_.poly(d, [(0.800, 0.640), (0.800, 1.158), (1.02, 1.158), (1.02, 0.640)], new)
    deliveries(D)
    # dirt of the road, thrown up behind the wheels and on the back
    for ch, sd in ((R_, 210), (L_, 220)): film(D, ch, -2.395, 1.900, 0.275, 0.900, lambda y, z: 0.62 * ss(0.86, 0.30, z) * (0.25 + 0.75 * max(ss(0.95, 0.45, y) * ss(-0.9, 0.3, y), ss(-1.70, -2.05, y))), sd)
    film(D, B_, -0.96, 0.96, 0.300, 1.900, lambda x, z: 0.50 * ss(1.55, 0.55, z) * (1.0 if x > -0.004 or z < 0.64 or x < -0.77 else 0.25), 230)
    # boards for the number
    for ch, sd in ((R_, 5), (L_, 6)): ch.paste(D, board(int(PLATE_WH[0] * PPM), int(PLATE_WH[1] * PPM), sd), *PLATE_AT, rot=(-0.7 if ch is R_ else 0.6))
    T_.paste(D, board(int(ROOF_WH[0] * PPM), int(ROOF_WH[1] * PPM), 9), *ROOF_AT, rot=0.8)
    # rust: seams, arches, sills, the foot of the back doors
    for ch, sd in ((R_, 100), (L_, 140)):
        patch(D, ch, 0.020, 1.000, 0.272, 0.372, lambda y, z: 0.95 * ss(0.350, 0.285, z) * (0.12 + 0.88 * ss(0.30, 0.06, y) + 0.35 * ss(0.80, 0.98, y)), sd + 1, 0.44)
        patch(D, ch, -0.860, 0.010, 0.272, 0.350, lambda y, z: 0.90 * ss(0.342, 0.282, z) * (0.10 + 0.9 * ss(-0.45, -0.80, y) + 0.4 * ss(-0.12, -0.02, y)), sd + 2, 0.43)
        for yw, k in ((-YW, 0.94), (YW, 0.80)):
            def ring(y, z, yw=yw, k=k): r = math.hypot(y - yw, z - ZA) - RA - 0.055; a = math.degrees(math.atan2(z - ZA, y - yw)); return k * ss(0.044, 0.002, r) * (0.30 + 0.80 * ss(88, 128, a) * ss(186, 160, a) + 0.30 * ss(30, 6, a)) if r > -0.004 else 0.0
            patch(D, ch, yw - 0.520, yw + 0.520, 0.272, 0.880, ring, sd + (3 if yw < 0 else 4), 0.42)
        patch(D, ch, -2.200, -0.050, 1.845, 1.900, lambda y, z: 0.72 * ss(1.856, 1.894, z) * (0.25 + 0.75 * ss(-1.2, -2.0, y)), sd + 5, 0.36)          # under the gutter
        for k in range(9):                                                   # and what has run down from there
            y = rn.uniform(-2.15, -0.20); L = rn.uniform(0.05, 0.16); n = 16; w0 = rn.uniform(.003, .006); [ch.poly(d, [(y - w0 * (1 - i / n), 1.866 - L * i / n), (y + w0 * (1 - i / n), 1.866 - L * i / n), (y + w0 * (1 - (i + 1) / n), 1.866 - L * (i + 1) / n), (y - w0 * (1 - (i + 1) / n), 1.866 - L * (i + 1) / n)], (128, 74, 38, int(150 * (1 - i / n)))) for i in range(n)]
    w, h = int(1.54 * PPM), int(0.10 * PPM); B_.paste(D, rust(band(w, h, lambda u, v: 0.80 * ss(0.10, 0.95, v) * (0.30 + 0.70 * max(ss(0.36, 0.48, u) * ss(0.66, 0.53, u), ss(0.90, 1.0, u)))), 181, 0.42), 0.0, 0.700)
    # dents show a dark crease and bare metal; scratches where doors and gates have been
    def scratch(ch, P, w):
        q = [ch.pt(a, b) for a, b in P]; d.line([(x, y + w * 0.9) for x, y in q], fill=(86, 78, 70, 255), width=max(1, int(w * 0.8)), joint='curve'); d.line(q, fill=(160, 158, 152, 255), width=int(w), joint='curve')
    P = [(-0.150 - 1.62 * t, 1.102 - 0.050 * t + 0.0045 * math.sin(t * 7.0) + 0.0016 * math.sin(t * 31)) for t in [i / 60 for i in range(61)]]; scratch(L_, P, 3.2); scratch(L_, [(a + 0.03, b - 0.0100) for a, b in P[14:40]], 2.0); scratch(R_, [(-0.30 - 0.012 * i, 0.742 + 0.0006 * i) for i in range(26)], 2.2)
    def chip(ch, a, b, r):
        x, y = ch.pt(a, b); P = [(x + r * rn.uniform(.6, 1.2) * math.cos(t), y + r * rn.uniform(.6, 1.2) * math.sin(t)) for t in (0, 1.05, 2.1, 3.15, 4.2, 5.25)]; d.polygon(P, fill=(74, 48, 36, 255))
    for k in range(60): chip(T_, rn.uniform(-0.75, 0.75), 2.08 - abs(rn.gauss(0, 0.05)), rn.uniform(0.8, 2.0))
    for k in range(110): chip(F_, rn.uniform(-0.85, 0.85), rn.uniform(0.95, 1.10) if k % 3 else rn.uniform(0.42, 0.66), rn.uniform(0.8, 2.0))
    for k in range(50): chip(R_, rn.uniform(1.80, 2.02), rn.uniform(0.40, 0.95), rn.uniform(0.8, 1.9)); chip(L_, rn.uniform(1.80, 2.02), rn.uniform(0.40, 0.95), rn.uniform(0.8, 1.9))
    # the drawing
    im = dirt(); x, y = B_.pt(DIRT[0], DIRT[3]); D.alpha_composite(im, (int(x), int(y)))
    # small stickers of the people who help
    for ch, L in ((R_, (('TARN', 0.235, 0.520, 0.200), ('FERNWICK', -0.450, 0.560, 0.360))), (L_, (('TARN', 0.235, 0.520, 0.200), ('KESTREL', -0.430, 0.560, 0.300)))):
        for n, yy, z, w in L: ch.paste(D, faded(sponsor(n), 0.25, 5, 0.06), yy, z, w=w)
    B_.paste(D, words('HOW IS MY DRIVING?  DO NOT TELL ME', 0.026, (150, 40, 30)), 0.400, 0.745)
    swatches(im_dec=D); D.save(OUT + 'livery_decals.webp', quality=88, alpha_quality=88, method=6)


def words(txt, h, col, fnt=XB): t = text_img(txt, h * PPM * 3, col + (255,), fnt); return fit(t, h=max(1, int(h * PPM)))


def paint_nrm():
    # Keep the rough patches under the rust, even on a van without the signs.
    s = 2048
    k = s / N
    rn = random.Random(12)
    h = Image.new('L', (s, s), 128)
    worn = Image.new('L', h.size)
    d = ImageDraw.Draw(worn)
    def scab(ch, pts, width):
        path = [(x*k, y*k) for x,y in (ch.pt(a,b) for a,b in pts)]
        d.line(path, 94, max(1, round(width*PPM*k)), joint='curve')
    for ch in (R_, L_):
        scab(ch, [(-.850, .300), (.845, .300)], .057)
        scab(ch, [(-2.180, 1.872), (-.070, 1.872)], .022)
        for centre in (-YW, YW):
            r = RA+.061
            scab(ch, [(centre+r*math.cos(t), ZA+r*math.sin(t))
                      for t in (j*math.pi/48 for j in range(49))], .026)
    scab(B_, [(-.75, .674), (.75, .674)], .048)
    valleys = cloud(s, s, (3, 2), 6)
    h = Image.composite(ImageChops.add(h, valleys, 2.0, 6), h, worn.filter(ImageFilter.GaussianBlur(1.6)))
    blob = Image.new('L', h.size)
    db = ImageDraw.Draw(blob)
    def bub(ch, a_, b_, r): x, y = ch.pt(a_, b_); x *= k; y *= k; db.ellipse([x - r, y - r, x + r, y + r], fill=rn.randrange(120, 256))
    for ch in (R_, L_):
        for i in range(34): bub(ch, rn.uniform(0.04, 0.34), 0.300 + abs(rn.gauss(0, 0.030)), rn.uniform(0.9, 2.6))
        for yw in (-YW, YW):
            for i in range(26): t = math.radians(rn.gauss(142, 18)); r = RA + 0.070 + abs(rn.gauss(0, 0.017)); bub(ch, yw + r * math.cos(t), ZA + r * math.sin(t), rn.uniform(1.0, 2.8))
    for i in range(30): bub(B_, rn.uniform(-0.70, 0.70), 0.665 + abs(rn.gauss(0, 0.014)), rn.uniform(0.9, 2.4))
    blob = blob.filter(ImageFilter.GaussianBlur(1.0)); h = ImageChops.add(h, blob.point([v * 26 // 255 for v in range(256)]))
    shut_lines(h)
    save_nrm(normal_from_height(h.filter(ImageFilter.GaussianBlur(0.6)), 2.2), 'paint_nrm.jpg')


def digits(): digit_sheet(0.150, 40, (4, 7), 1.0); number_places(PLATE_AT, (0.418, 0.268), ROOF_AT, (0.480, 0.330), [0.012, 0.012, 0.014])


def plate(): plates('ERR 80W', 'ALDER & PIKE MOTORS', '', 'WADE & DAUGHTER', 'collected, delivered, now and then found')


# ------------------------------------------------------------------ the newspaper on the shelf
def big_picture():
    """front page of THE DAILY DETOUR"""
    s = 1728; im = Image.new('RGB', (s, s), (232, 226, 208)); d = ImageDraw.Draw(im); K_ = (34, 32, 32); rn = random.Random(24); f = lambda n, z: font(n, z)
    t = text_img('THE DAILY DETOUR', 190, K_ + (255,), HV); t = fit(t, w=s - 120); im.paste(t.convert('RGB'), (60, 60), t.getchannel('A')); y = 90 + t.height
    d.line([60, y, s - 60, y], fill=K_, width=8); d.text((60, y + 34), 'STILL ONLY 18p', fill=K_, font=f(CB, 44), anchor='lm'); d.text((s - 60, y + 34), 'WEATHER: ALSO', fill=K_, font=f(CB, 44), anchor='rm'); d.line([60, y + 68, s - 60, y + 68], fill=K_, width=5); y += 100
    for i, l in enumerate(('BRIDGE FOUND', 'ON WRONG SIDE', 'OF RIVER')): t = fit(text_img(l, 170, K_ + (255,), XB), h=150); t = t if t.width < 1010 else fit(t, w=1010); im.paste(t.convert('RGB'), (60, y + 180 * i), t.getchannel('A'))
    x0 = 1110; d.rectangle([x0, y, s - 60, y + 500], fill=(176, 172, 160)); d.polygon([(x0, y + 380), (x0 + 200, y + 300), (x0 + 558, y + 350), (s - 60, y + 500), (x0, y + 500)], fill=(120, 118, 110)); [d.arc([x0 + 40 + 160 * k, y + 170, x0 + 200 + 160 * k, y + 400], 180, 360, fill=K_, width=18) for k in range(3)]; d.line([x0 + 20, y + 168, x0 + 540, y + 168], fill=K_, width=26); y += 560
    cw = (s - 120 - 3 * 36) / 4
    for c in range(4):
        x = 60 + c * (cw + 36); yy = y
        if c == 2: t = fit(text_img('LOST: ONE CONE', 60, K_ + (255,), XB), w=cw); im.paste(t.convert('RGB'), (int(x), yy), t.getchannel('A')); yy += t.height + 24
        while yy < s - 60: d.line([x, yy, x + cw * (1 if rn.random() > .12 else rn.uniform(.3, .8)), yy], fill=(104, 100, 94), width=9); yy += 24
    n = cloud(s // 4, s // 4, (60, 18, 5), 3).resize((s, s), Image.BICUBIC).point([224 + v * 31 // 255 for v in range(256)]); return ImageChops.multiply(im, Image.merge('RGB', (n,) * 3))
