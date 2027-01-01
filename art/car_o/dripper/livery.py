"""Paint of the Wade Big Dripper: vanilla above, strawberry below, mint scallops; the name in melting letters, seven dripping stars, the menu."""
from tex import *

R1, G2, B3 = (255, 0, 0), (0, 255, 0), (0, 0, 255)                           # first, second, third colour in the mask
CHOC, WHITE = (62, 34, 22), (255, 253, 246)
BELT = 1.161
SCALLOP = (2.170, 2.250, 0.110, 0.036)                                       # low edge of the straight part, top, width of one scallop, its depth
PLATE_AT, PLATE_WH = (0.545, 0.900), (0.500, 0.400)
ROOF_AT, ROOF_WH = (0.0, -1.550), (0.860, 0.620)
PANEL_BACK, FEET, CATCH = (-0.400, 1.020), (-0.400, 0.765), (0.395, 0.745)     # rear: middle of the yellow panel, of the footprints, of the sentence


# ------------------------------------------------------------------ letters that melt
SPACE = 0.065                                                                # air between two letters, for the brown line round each (in letter heights)
def grow(m, r, n=20):
    out = m
    for rr in (r, r * 0.55):
        for k in range(n): a = 2 * math.pi * k / n; out = ImageChops.lighter(out, ImageChops.offset(m, round(rr * math.cos(a)), round(rr * math.sin(a))))
    return out


def shrink(m, r): return ImageChops.invert(grow(ImageChops.invert(m), r))


def letters(rows, q, seed, drips, tilt=2.2, bounce=0.030):
    """rows: [(text, height in m, left edge in m, baseline in m below the first), …]; drips: [(row, letter, place across, length / height), …]. Gives a black and white picture and its margin"""
    k = PPM * q; hm = max(r[1] for r in rows); pad = int(hm * k * 0.62); rn = random.Random(seed); boxes = {}; probe = ImageDraw.Draw(Image.new('L', (8, 8)))
    fonts = [font(HV, r[1] * k / 0.689) for r in rows]; wide = max(int(r[2] * k + probe.textlength(r[0], font=f) + SPACE * r[1] * k * len(r[0])) for r, f in zip(rows, fonts)) + 2 * pad; base0 = pad + rows[0][1] * k; high = int(base0 + rows[-1][3] * k + pad); im = Image.new('L', (wide, high), 0)
    for i, ((txt, h, left, down), f) in enumerate(zip(rows, fonts)):
        x = pad + left * k; hp = h * k
        for j, c in enumerate(txt):
            if c == ' ': x += 0.34 * hp; continue
            adv = probe.textlength(c, font=f); m = int(hp * 0.25); t = Image.new('L', (int(adv) + 2 * m, high), 0); y = base0 + down * k + rn.uniform(-1, 1) * bounce * hp
            ImageDraw.Draw(t).text((m, y), c, fill=255, font=f, anchor='ls', stroke_width=max(1, int(0.030 * hp)), stroke_fill=255); t = soft(t, 0.020 * hp); t = t.rotate(rn.uniform(-1, 1) * tilt, center=(m + adv / 2, y - hp / 2), resample=Image.BICUBIC); im.paste(255, (int(x) - m, 0), t); boxes[i, j] = (x, x + adv); x += adv + SPACE * hp
    d = ImageDraw.Draw(im); prev = im.copy()
    for i, j, u, l in drips:
        h = rows[i][1] * k; x0, x1 = boxes[i, j]; x = x0 + (x1 - x0) * u; top, bot = int(base0 + rows[i][3] * k - h * 0.55), int(base0 + rows[i][3] * k + h * 0.12); bb = prev.crop((int(x) - 1, top, int(x) + 2, bot)).getbbox(); y = top + (bb[3] if bb else int(h * 0.5)); r = h * (0.048 + 0.012 * (l > 0.2))
        n = 40
        for s in range(n + 1): t = s / n; rr = r * (1.75 * (1 - t) ** 4 + 0.62 + 0.62 * ss(0.45, 0.95, t)); yy = y - h * 0.07 + (l * h + h * 0.07) * t; d.ellipse([x - rr, yy - rr, x + rr, yy + rr], fill=255)
    return soft(im, hm * k * 0.007), pad


DIPPER = [(0.000, 0.260), (0.185, 0.000), (0.355, 0.120), (0.535, 0.200), (0.625, 0.880), (0.905, 1.000), (1.000, 0.230)]     # handle, then the bowl


def stars(w, h, r, q, seed):
    """seven stars joined by a line, and every star drips. Gives stars, line, margin"""
    k = PPM * q; pad = int(r * k * 2.6); W_, H_ = int(w * k) + 2 * pad, int(h * k) + 2 * pad; im = Image.new('L', (W_, H_), 0); ln = Image.new('L', (W_, H_), 0); d, dl = ImageDraw.Draw(im), ImageDraw.Draw(ln); rn = random.Random(seed); P = [(pad + x * w * k, pad + y * h * k) for x, y in DIPPER]; R = r * k
    for a, b in list(zip(P, P[1:])) + [(P[6], P[3])]:
        n = max(3, int(math.dist(a, b) / (R * 0.42))); [cap(dl, (a[0] + (b[0] - a[0]) * (i + 0.25) / n, a[1] + (b[1] - a[1]) * (i + 0.25) / n), (a[0] + (b[0] - a[0]) * (i + 0.72) / n, a[1] + (b[1] - a[1]) * (i + 0.72) / n), R * 0.055, 255) for i in range(n)]
    for i, (x, y) in enumerate(P):
        s = R * (1.0, 0.86, 0.92, 0.80, 0.95, 1.0, 1.08)[i]; t = rn.uniform(-0.16, 0.16); d.polygon([(x + s * (1.08 if j % 2 == 0 else 0.54) * math.sin(math.pi * j / 5 + t), y - s * (1.08 if j % 2 == 0 else 0.54) * math.cos(math.pi * j / 5 + t)) for j in range(10)], fill=255)
        l = s * (1.75, 1.45, 1.95, 1.30, 1.70, 1.90, 1.55)[i]; dx = s * rn.uniform(-0.10, 0.10); n = 30
        for j in range(n + 1): u = j / n; rr = s * (0.40 * (1 - u) ** 2 + 0.115 + 0.125 * ss(0.5, 0.95, u)); d.ellipse([x + dx - rr, y + l * u - rr, x + dx + rr, y + l * u + rr], fill=255)
    im = soft(im, R * 0.040); return im, ImageChops.subtract(ln, grow(im, R * 0.20)), pad


def lay(M, D, ch, a, b, art, q, fill, shadow=None, light=True, rot=0.0, line=None, sh=(0.070, 0.085), o1=0.045, o2=0.020, size=0.2):
    """letters into mask and decals: colour of the van inside, painted outline round it. a, b: middle in car metres; size: height of the letters"""
    u = size * PPM * q; m = art.rotate(rot, resample=Image.BICUBIC) if rot else art; body = m
    if shadow:
        n = max(2, int(max(sh) * u / 1.5))
        for i in range(1, n + 1): body = ImageChops.lighter(body, ImageChops.offset(m, round(sh[0] * u * i / n), round(sh[1] * u * i / n)))
    ink = ImageChops.lighter(ImageChops.subtract(grow(body, o1 * u), body), ImageChops.subtract(grow(m, o2 * u), m) if shadow else Image.new('L', m.size, 0))
    if line is not None: ink = ImageChops.lighter(ink, line.rotate(rot, resample=Image.BICUBIC) if rot else line)
    w, h = m.width // q, m.height // q; sm = lambda i: i.crop((0, 0, w * q, h * q)).resize((w, h), Image.BOX); cx, cy = ch.pt(a, b); x, y = int(round(cx - w / 2)), int(round(cy - h / 2))
    if shadow: M.paste(shadow, (x, y), sm(body))
    M.paste(fill, (x, y), sm(m)); D.paste(CHOC + (0,), (x, y), sm(body)); lay_ = Image.new('RGBA', (w, h), CHOC + (0,)); lay_.putalpha(sm(ink)); D.alpha_composite(lay_, (x, y))
    if light:                                                                # a wet gleam on the upper left edge of every letter
        e = shrink(m, 0.060 * u); g = ImageChops.subtract(e, ImageChops.offset(e, round(0.030 * u), round(0.042 * u))); g = soft(g, 0.010 * u, 0.55); f = Image.new('RGBA', (w, h), WHITE + (0,)); f.putalpha(sm(g)); D.alpha_composite(f, (x, y))


# ------------------------------------------------------------------ whose colour is where
def grounds():
    q = 2; d = Areas(R1); z0, z1, w, dep = SCALLOP
    for ch, a0, a1 in ((R_, LY.YMIN, LY.YMAX), (L_, LY.YMIN, LY.YMAX), (F_, -1.02, 1.02), (B_, -1.02, 1.02)):
        ch.poly(d, [(a0, 0.16), (a0, BELT), (a1, BELT), (a1, 0.16)], G2, q); ch.poly(d, [(a0, z0), (a0, z1), (a1, z1), (a1, z0)], B3, q); n0, n1 = math.ceil(a0 / w - 0.5), math.floor(a1 / w - 0.5)
        for i in range(n0, n1 + 1):
            c = (i + 0.5) * w
            if c - w / 2 < a0 or c + w / 2 > a1: continue
            ch.poly(d, [(c + (w / 2 - 0.002) * math.cos(t), z0 + 0.0015 - dep * abs(math.sin(t)) ** 0.75) for t in [math.pi * j / 24 for j in range(25)]], B3, q)
    T_.poly(d, [(-1.03, 1.285), (1.03, 1.285), (1.03, 2.158), (-1.03, 2.158)], G2, q)
    # A ribbon of mint and vanilla along the waist, carried round the
    # van just under the serving counter. The same colours edge the bonnet.
    for ch, a0, a1 in ((R_, LY.YMIN, 1.173), (L_, LY.YMIN, 1.173), (B_, -1.018, 1.018)):
        ch.poly(d, [(a0,1.114), (a0,1.158), (a1,1.158), (a1,1.114)], B3, q)
        ch.poly(d, [(a0,1.100), (a0,1.113), (a1,1.113), (a1,1.100)], R1, q)
        for i in range(math.ceil(a0/.089), math.floor(a1/.089)):
            a = i*.089
            ch.poly(d, [(a,1.118), (a+.041,1.118), (a+.063,1.151), (a+.022,1.151)], R1, q)
    for s in (-1, 1):
        for i, colour in ((0, R1), (.014, B3), (.073, R1)):
            w = .086-i
            T_.poly(d, [(s*x, y) for x, y in ((.512, 1.495), (.512+w, 1.495), (.443+w, 2.010), (.443, 2.010))], colour, q)
    im = d.picture(q); d = ImageDraw.Draw(im); swatches(im_mask=im)
    x, y, w_, h_ = rect_px(LY.STRIPE); e = 0.0069; n = 13                   # the awning: thirteen stripes, one to every scallop
    for i in range(n): c = B3 if i % 2 == 0 else R1; a = 0 if i == 0 else e + (1 - 2 * e) * i / n; b = 1 if i == n - 1 else e + (1 - 2 * e) * (i + 1) / n; d.rectangle([x + a * w_, y - 6, x + b * w_, y + h_ + 6], fill=c)
    return im


# ------------------------------------------------------------------ small painted things
def panel(D, ch, a, b, w, h, r=0.050, fill=(250, 246, 236), edge=CHOC, e=0.010):
    q = 3; W_, H_ = int(w * PPM), int(h * PPM); t = Image.new('RGBA', (W_ * q, H_ * q), edge + (0,)); d = ImageDraw.Draw(t); d.rounded_rectangle([0, 0, W_ * q - 1, H_ * q - 1], radius=r * PPM * q, fill=edge + (255,)); k = int(e * PPM * q); d.rounded_rectangle([k, k, W_ * q - 1 - k, H_ * q - 1 - k], radius=(r - e) * PPM * q, fill=fill + (255,)); ch.paste(D, t.resize((W_, H_), Image.LANCZOS), a, b)


def words(txt, h, col, fnt=XB, track=0): t = text_img(txt, h * PPM * 3, col + (255,), fnt, track=track); return fit(t, h=max(1, int(h * PPM)))


def footprint(right):
    q = 4; w, h = 74 * q, 176 * q; im = Image.new('L', (w, h), 0); d = ImageDraw.Draw(im); d.ellipse([w * .20, h * .70, w * .72, h * .985], fill=255); d.polygon([(w * .24, h * .84), (w * .34, h * .52), (w * .16, h * .40), (w * .84, h * .30), (w * .80, h * .52), (w * .70, h * .84)], fill=255); d.ellipse([w * .12, h * .22, w * .88, h * .52], fill=255); im = soft(im, 5 * q); d = ImageDraw.Draw(im)
    for x, y, r in ((.20, .115, .135), (.42, .080, .095), (.60, .095, .084), (.76, .130, .074), (.885, .185, .064)): d.ellipse([w * x - w * r, h * y - w * r * 1.25, w * x + w * r, h * y + w * r * 1.25], fill=255)
    out = Image.new('RGBA', (w + 40, h + 40), WHITE + (0,)); a = Image.new('L', out.size, 0); a.paste(im, (20, 20)); out.putalpha(a); return out if right else ImageOps.mirror(out)


def sprinkles(D, ch, a0, a1, z0, z1, n, rn, skip):
    d = ImageDraw.Draw(D); C = ((255, 253, 246), (62, 34, 22), (150, 18, 48), (0, 84, 84)); done = []
    for _ in range(n * 4):
        a = rn.uniform(a0, a1); z = z0 + (z1 - z0) * rn.random() ** 2.0
        if any(p <= a <= r and s <= z <= t for p, r, s, t in skip) or any(math.dist((a, z), o) < 0.050 for o in done): continue
        done.append((a, z)); x, y = ch.pt(a, z); t = rn.uniform(0, math.pi); L, r = 10.0, 3.6; cap(d, (x - L * math.cos(t), y - L * math.sin(t)), (x + L * math.cos(t), y + L * math.sin(t)), r, rn.choice(C) + (255,))
        if len(done) >= n: break


def wafer(w, h):
    """pattern of the cone: slanting ribs, brown in the corners of the pockets; a ribbed collar on top. Gives colour and height"""
    col, hgt = Image.new('RGB', (w, h)), Image.new('L', (w, h)); C, H = [], []; n = 11; tri = lambda a: abs((a + .5) % 1 - .5)
    for y in range(h):
        v = 1 - y / h
        for x in range(w):
            u = (x / w - 0.02) / 0.96
            if v < 0.775:
                a, b = tri(u * n + v * 4.6), tri(u * n - v * 4.6); f = max(max(0.0, 1 - 6.0 * a), max(0.0, 1 - 6.0 * b)); dk = min(1.0, 2.6 * min(a, b)) * (1 - f)
            else: f = 0.5 + 0.5 * math.cos(2 * math.pi * u * 34); dk = 1 - f; f *= 0.8
            C.append((clamp(204 + 30 * f - 22 * dk), clamp(142 + 40 * f - 30 * dk), clamp(76 + 34 * f - 26 * dk))); H.append(clamp(96 + 110 * min(1.0, f * 1.25)))
    col.putdata(C); hgt.putdata(H); return col, hgt


def mask(): art()[0].save(OUT + 'livery_mask.png', compress_level=7)
def decals():
    D = art()[1]; _ART[0] = None; D.save(OUT + 'livery_decals.webp', quality=90, alpha_quality=92, method=6)


_ART = []


def sundaes(D):
    """Bring the menu's cheery purple cone out onto the bonnet. The
    little starbursts echo the lights above the awning."""
    sundae = Image.new('RGBA', (480, 480))
    d = ImageDraw.Draw(sundae)
    ell(d, 240, 240, 236, 236, fill=CHOC)
    ell(d, 240, 240, 225, 225, fill=WHITE)
    ell(d, 240, 240, 199, 199, fill=(141, 210, 195), outline=CHOC, width=6)
    # Draw the mascot over a solid field, as the recipe for the menu expects.
    inset = sundae.crop((50, 0, 430, 480)).convert('RGB')
    p_blob(inset)
    sundae.paste(inset, (50, 0), sundae.crop((50, 0, 430, 480)).getchannel('A'))

    draw = ImageDraw.Draw(D)
    def dazzle(ch, x, y, wide):
        for s in (-1, 1):
            for i, r in enumerate((.039, .021, .030)):
                a = x+s*wide*(.55+.091*i)
                b = y+wide*(.135-.139*i)
                ch.poly(draw, [(a+r*math.cos(k*math.pi/4)*(.33 if k%2 else 1),
                                              b+1.3*r*math.sin(k*math.pi/4)*(.33 if k%2 else 1))
                                             for k in range(8)], (*WHITE, 255))
    T_.paste(D, sundae, 0, 1.786, w=.451, rot=180)
    dazzle(T_, 0, 1.786, .492)
    R_.paste(D, sundae, -.598, .820, w=.380, rot=-8)
    dazzle(R_, -.598, .820, .43)
    for ch in (R_, L_):
        ch.paste(D, words('WHIPPED', .044, CHOC, HV, track=6), 1.397, .966)
        ch.paste(D, words('FRESH', .031, CHOC, HV, track=12), 1.393, .914)
        dazzle(ch, 1.397, .949, .337)
    # A row of sugar diamonds above the front grille and across the back doors.
    for ch, z in ((F_, 1.008), (B_, 1.832)):
        for i in range(-8, 9):
            if ch is B_ and i == 0:
                continue
            x = i*.085
            r = .027 if i%2 == 0 else .017
            ch.poly(draw, [(x-r,z), (x,z+r), (x+r,z), (x,z-r)],
                    (139, 212, 194, 255) if i%2 == 0 else (*WHITE, 255))
    shut_lines(D)


def art():
    if _ART: return _ART
    M = grounds(); D = Image.new('RGBA', (N, N), CHOC + (0,)); q = 2; rn = random.Random(1961)
    # sprinkles first: everything else goes over them
    arch = [(-1.345 - 0.52, -1.345 + 0.52, 0.0, 0.90), (1.345 - 0.52, 1.345 + 0.52, 0.0, 0.90)]; door = [(PLATE_AT[0] - 0.29, PLATE_AT[0] + 0.29, 0.66, 1.2)]
    sprinkles(D, R_, -2.50, 1.96, 0.285, 0.62, 230, rn, arch + door); sprinkles(D, L_, -2.50, 1.96, 0.285, 0.46, 190, rn, arch + door + [(-0.93, -0.04, 0.40, 1.1)]); sprinkles(D, B_, -0.78, 0.78, 0.50, 0.66, 60, rn, [])
    # Put the sprinkles on the narrow strips left clear of the bumper,
    # lamps and plate so the shark wrap can hide them as a few groups.
    sprinkles(D, F_, -.84, .84, .615, .654, 11, rn, [])
    for a, b in ((-.84, -.67), (.67, .84)):
        sprinkles(D, F_, a, b, .399, .470, 5, rn, [])
    # right side: the name as large as the wall allows, the stars beside it
    h = 0.292; a, pad = letters([('BIG', h, 0.02, 0.0), ('DRIPPER', h, 0.0, h + 0.098)], q, 5, [(0, 0, .34, .11), (0, 2, .62, .09), (1, 0, .26, .26), (1, 1, .22, .16), (1, 2, .5, .36), (1, 3, .20, .20), (1, 4, .20, .32), (1, 5, .60, .17), (1, 6, .82, .27)]); lay(M, D, R_, -1.235, 1.690, a, q, G2, B3, size=h)
    s, ln, pad = stars(1.06, 0.165, 0.066, q, 7); lay(M, D, R_, -0.700, 1.905, s, q, B3, None, False, 0.0, ln, o1=0.11, size=0.066)
    # left side: under the window; the stars run along above it
    h = 0.123; a, pad = letters([('BIG', 0.168, 0.135, 0.0), ('DRIPPER', h, 0.0, h + 0.052)], q, 8, [(0, 0, .34, .10), (0, 2, .62, .08), (1, 0, .26, .26), (1, 2, .5, .34), (1, 4, .20, .30), (1, 6, .82, .24)]); lay(M, D, L_, -0.480, 0.770, a, q, R1, B3, False, size=0.14)
    s, ln, pad = stars(1.40, 0.062, 0.036, q, 9); lay(M, D, L_, -0.900, 2.046, s, q, B3, None, False, 0.0, ln, o1=0.12, size=0.036)
    # brow and back: one line
    h = 0.126; a, pad = letters([('BIG DRIPPER', h, 0.0, 0.0)], q, 11, [(0, 0, .30, .20), (0, 2, .62, .15), (0, 4, .26, .26), (0, 6, .5, .32), (0, 8, .20, .28), (0, 10, .82, .22)]); lay(M, D, F_, 0.0, 2.026, a, q, G2, B3, size=h); lay(M, D, B_, 0.0, 2.030, a, q, G2, B3, size=h)
    # boards for the number
    for ch in (R_, L_): panel(D, ch, *PLATE_AT, *PLATE_WH)
    panel(D, T_, *ROOF_AT, *ROOF_WH)
    # back doors: every such van says it
    w, h = 0.600, 0.215; panel(D, B_, *PANEL_BACK, w, h, 0.022, (246, 198, 36), (24, 20, 18), 0.009); t = words('MIND THAT', 0.062, (24, 20, 18), HV); B_.paste(D, t, PANEL_BACK[0], PANEL_BACK[1] + 0.044); t = words('CHILD!', 0.078, (24, 20, 18), HV); B_.paste(D, t, PANEL_BACK[0], PANEL_BACK[1] - 0.048)
    for sx in (-1, 1): B_.paste(D, footprint(sx > 0), FEET[0] + sx * 0.070, FEET[1] + 0.006 * sx, h=0.205, rot=-9 * sx)
    for i, line in enumerate(('STOP ME IF YOU', 'CAN CATCH ME')): t = words(line, 0.046, CHOC, HV); B_.paste(D, t, CATCH[0], CATCH[1] + 0.036 - 0.072 * i)
    # names of the people who paid for the tyres
    for ch, L in ((R_, (('TARN', -2.150, 0.965, 0.340), ('KESTREL', -2.150, 0.790, 0.340))), (L_, (('BRAEHEAD', -2.150, 0.965, 0.340), ('VELTREX', -2.150, 0.790, 0.340)))):
        for n, y, z, w in L: ch.paste(D, sponsor(n), y, z, w=w)
    sundaes(D)
    # stone chips on the nose, a few scratches where hands and gates go
    d = ImageDraw.Draw(D)
    def chip(ch, a, b, r): x, y = ch.pt(a, b); d.polygon([(x + r * rn.uniform(.6, 1.2) * math.cos(t), y + r * rn.uniform(.6, 1.2) * math.sin(t)) for t in (0, 1.05, 2.1, 3.15, 4.2, 5.25)], fill=(138, 92, 88, 255))
    for _ in range(46): chip(T_, rn.uniform(-0.75, 0.75), 2.08 - abs(rn.gauss(0, 0.045)), rn.uniform(0.7, 1.5))
    for _ in range(70): chip(F_, rn.uniform(-0.85, 0.85), rn.uniform(0.95, 1.10) if _ % 3 else rn.uniform(0.42, 0.66), rn.uniform(0.7, 1.6))
    for ch in (R_, L_):
        for _ in range(44): chip(ch, rn.uniform(1.80, 2.02), rn.uniform(0.40, 0.95), rn.uniform(0.8, 1.7)); chip(ch, rn.uniform(-0.90, -0.62), rn.uniform(0.29, 0.52), rn.uniform(0.8, 1.7))
    # wafer, ice cream, plain fields
    x, y, w, h = rect_px(LY.WAFFLE); c, _h = wafer(w, h); n = cloud(w, h, (90, 30, 8), 5).point([212 + v * 43 // 255 for v in range(256)]); c = ImageChops.multiply(c, Image.merge('RGB', (n,) * 3)); D.paste(c.convert('RGBA'), (x, y)); D.paste(c.crop((0, 0, w, 8)).convert('RGBA'), (x, y - 8)); D.paste(c.crop((0, h - 8, w, h)).convert('RGBA'), (x, y + h))
    x, y, w, h = rect_px(LY.SWIRL); st = rnd_field(w, h // 24 + 3, 7, 21).resize((w, h), Image.BICUBIC); fi = cloud(w, h, (60, 24), 22); t = Image.blend(st, fi, .45); t = lev(t, 40, 215); im = ImageOps.colorize(t, (243, 226, 188), (255, 250, 234), (252, 241, 214)); D.paste(im.resize((w + 16, h + 16)).convert('RGBA'), (x - 8, y - 8))
    swatches(im_dec=D); _ART[:] = [M, D]; return _ART


def paint_nrm():
    s = 2048; k = s / N; h = Image.new('L', (N, N), 128); x, y, w, hh = rect_px(LY.WAFFLE); h.paste(wafer(w, hh)[1], (x, y)); x, y, w, hh = rect_px(LY.SWIRL); st = rnd_field(w, hh // 24 + 3, 9, 21).resize((w, hh), Image.BICUBIC); h.paste(st.point([112 + v * 32 // 255 for v in range(256)]), (x, y)); x, y, w, hh = rect_px(LY.STRIPE)
    cl = Image.new('L', (8, 8)); cl.putdata([134 if (i % 8 // 4 + i // 32) % 2 else 122 for i in range(64)]); [h.paste(cl, (x + i, y + j)) for j in range(0, hh, 8) for i in range(0, w, 8)]
    h = h.resize((s, s), Image.LANCZOS); wav = cloud(512, 512, (18, 9), 31).resize((s, s), Image.BICUBIC).point([124 + v * 8 // 255 for v in range(256)]); h = ImageChops.add(h, wav, 1.0, -128)
    shut_lines(h)
    save_nrm(normal_from_height(h.filter(ImageFilter.GaussianBlur(0.7)), 2.4), 'paint_nrm.jpg')


def digits():
    digit_sheet(0.190, 40, (), 0); ink = [0.040, 0.014, 0.008]; number_places(PLATE_AT, (0.420, 0.300), ROOF_AT, (0.700, 0.470), ink)


def plate(): plates('BRR 32Y', 'ALDER & PIKE MOTORS', '', 'PLEASE QUEUE NICELY', 'the van is colder than you are')


# ------------------------------------------------------------------ the menu: six inventions
def ell(d, x, y, rx, ry, **k): d.ellipse([x - rx, y - ry, x + rx, y + ry], **k)


def small_cone(d, x, y, w, h, up=1):
    """wafer with ribs; x, y: middle of the rim"""
    P = [(x - w / 2, y), (x + w / 2, y), (x, y + up * h)]; d.polygon(P, fill=(222, 160, 84)); n = 5
    for i in range(1, n):
        t = i / n; d.line([(x - w / 2 + w * t, y), (x + (w / 2) * t, y + up * h * (1 - t))], fill=(176, 112, 48), width=5); d.line([(x + w / 2 - w * t, y), (x - (w / 2) * t, y + up * h * (1 - t))], fill=(176, 112, 48), width=5)
    d.line(P + P[:2], fill=CHOC, width=9, joint='curve'); d.rounded_rectangle([x - w * .56, y - 16, x + w * .56, y + 20], radius=16, fill=(236, 180, 104), outline=CHOC, width=8)


def eyes(d, x, y, r, gap, look=(0, 0)):
    for s in (-1, 1): ell(d, x + s * gap, y, r, r * 1.12, fill=(255, 255, 255), outline=CHOC, width=6); ell(d, x + s * gap + look[0], y + look[1], r * .48, r * .52, fill=(30, 20, 16))


def blobby(im, fn, col, lw=9, blur=9):
    """a soft shape with a brown outline: fn draws it into a black and white picture"""
    m = Image.new('L', im.size, 0); fn(ImageDraw.Draw(m)); m = soft(m, blur); g = grow(m, lw); im.paste(CHOC, (0, 0), g); im.paste(col, (0, 0), m); e = shrink(m, 16); li = ImageChops.subtract(e, ImageChops.offset(e, 10, 13)); im.paste(tuple(min(255, c + 70) for c in col), (0, 0), soft(li, 4, .55))


def p_blob(im):
    d = ImageDraw.Draw(im); small_cone(d, 190, 262, 150, 148)
    def f(m): ell(m, 190, 170, 130, 104, fill=255); ell(m, 100, 214, 62, 60, fill=255); ell(m, 284, 206, 66, 66, fill=255); [m.rounded_rectangle([x - 17, 220, x + 17, y], radius=17, fill=255) for x, y in ((96, 330), (150, 296), (272, 350), (312, 284))]
    blobby(im, f, (148, 92, 178)); d = ImageDraw.Draw(im); eyes(d, 190, 150, 30, 46, (6, 8)); d.arc([140, 160, 240, 236], 20, 160, fill=CHOC, width=9)


def p_moon(im):
    d = ImageDraw.Draw(im); ell(d, 190, 210, 184, 190, fill=(38, 52, 104)); [ell(d, x, y, r, r, fill=(255, 238, 170)) for x, y, r in ((60, 130, 6), (320, 96, 7), (330, 300, 5), (70, 300, 6), (108, 72, 4), (290, 350, 5))]
    d.rounded_rectangle([174, 280, 206, 404], radius=14, fill=(226, 184, 120), outline=CHOC, width=8)
    blobby(im, lambda m: ell(m, 190, 188, 122, 122, fill=255), (190, 220, 236), blur=4); d = ImageDraw.Draw(im); [ell(d, x, y, r, r * .92, fill=(148, 184, 208), outline=(112, 150, 178), width=5) for x, y, r in ((150, 150, 26), (236, 206, 32), (166, 246, 18), (232, 130, 13), (112, 212, 12))]


def p_pink(im):
    d = ImageDraw.Draw(im); small_cone(d, 190, 316, 82, 92)
    for y, rx, ry in ((272, 150, 50), (212, 126, 48), (156, 98, 44), (104, 68, 38), (62, 36, 28)): blobby(im, lambda m, y=y, rx=rx, ry=ry: ell(m, 190, y, rx, ry, fill=255), (240, 112, 160), blur=4)
    d = ImageDraw.Draw(im); ell(d, 206, 34, 20, 20, fill=(206, 30, 40), outline=CHOC, width=7); d.arc([206, -10, 250, 40], 170, 260, fill=(60, 110, 60), width=7)


def p_rocket(im):
    d = ImageDraw.Draw(im); d.rounded_rectangle([174, 312, 206, 408], radius=14, fill=(226, 184, 120), outline=CHOC, width=8); [d.polygon([(190 + s * 60, 222), (190 + s * 128, 306), (190 + s * 122, 330), (190 + s * 56, 300)], fill=(66, 120, 44), outline=CHOC, width=8) for s in (-1, 1)]
    def f(m): m.polygon([(190, 22), (238, 92), (254, 160), (254, 318), (126, 318), (126, 160), (142, 92)], fill=255); [m.rounded_rectangle([x - 13, 290, x + 13, y], radius=13, fill=255) for x, y in ((144, 372), (232, 350))]
    blobby(im, f, (150, 200, 62), blur=5); d = ImageDraw.Draw(im); d.line([(132, 158), (248, 158)], fill=(96, 146, 40), width=10); d.line([(128, 250), (252, 250)], fill=(96, 146, 40), width=10); ell(d, 190, 204, 32, 32, fill=(214, 240, 246), outline=CHOC, width=8)


def p_cats(im):
    d = ImageDraw.Draw(im); small_cone(d, 190, 262, 170, 150)
    for x, col, dark, look in ((112, (240, 156, 66), (196, 104, 30), (5, 2)), (268, (112, 116, 128), (70, 72, 84), (-5, 2))):
        blobby(im, lambda m, x=x: (ell(m, x, 176, 82, 78, fill=255), m.polygon([(x - 74, 150), (x - 66, 56), (x - 12, 106)], fill=255), m.polygon([(x + 74, 150), (x + 66, 56), (x + 12, 106)], fill=255)), col, blur=4); d = ImageDraw.Draw(im)
        [d.line([(x + k * 20, 104), (x + k * 16, 128)], fill=dark, width=9) for k in (-1, 0, 1)]; eyes(d, x, 164, 19, 31, look); d.polygon([(x - 9, 190), (x + 9, 190), (x, 201)], fill=(226, 90, 110)); d.arc([x - 24, 190, x, 214], 10, 170, fill=CHOC, width=6); d.arc([x, 190, x + 24, 214], 10, 170, fill=CHOC, width=6); [d.line([(x + s * 34, 194 + 8 * k), (x + s * 74, 188 + 15 * k)], fill=CHOC, width=4) for s in (-1, 1) for k in (0, 1)]


def p_oops(im):
    d = ImageDraw.Draw(im); ell(d, 190, 356, 176, 34, fill=(196, 186, 164))
    def f(m): ell(m, 190, 338, 150, 34, fill=255); ell(m, 190, 300, 92, 62, fill=255); ell(m, 58, 356, 22, 12, fill=255); ell(m, 334, 330, 20, 12, fill=255)
    blobby(im, f, (250, 226, 170), blur=6); t = Image.new('RGBA', (380, 420), CHOC + (0,)); dt = ImageDraw.Draw(t); small_cone(dt, 190, 250, 130, 186, -1); t = t.rotate(-11, center=(190, 250), resample=Image.BICUBIC); im.paste(t.convert('RGB'), (0, 0), t.getchannel('A')); d = ImageDraw.Draw(im); [d.line([(190 + 96 * math.cos(a), 150 + 86 * math.sin(a)), (190 + 128 * math.cos(a), 150 + 116 * math.sin(a))], fill=(206, 60, 50), width=9) for a in (-2.7, -2.2, -0.9, -0.4)]


def big_picture():
    s = 1728; bg = (255, 246, 224); im = Image.new('RGB', (s, s), bg); d = ImageDraw.Draw(im); d.rectangle([0, 0, s, 214], fill=(222, 92, 134)); n = 18
    for i in range(n): d.pieslice([i * s / n, 176, (i + 1) * s / n, 252], 0, 180, fill=(222, 92, 134))
    t = text_img('PICK ONE', 130, (255, 250, 236, 255), UL, track=10); im.paste(t.convert('RGB'), ((s - t.width) // 2, 40), t.getchannel('A'))
    I = ((p_blob, 'THE', 'BLOB', '30p'), (p_moon, 'MOON', 'ICE', '25p'), (p_pink, 'BIG', 'PINK', '40p'), (p_rocket, 'SNOT', 'ROCKET', '20p'), (p_cats, 'TWO', 'CATS', '45p'), (p_oops, 'THE', 'OOPS', '5p'))
    for i, (fn, a, b, price) in enumerate(I):
        x, y = 24 + (i % 2) * 856, 268 + (i // 2) * 486; tile = Image.new('RGB', (380, 420), bg); fn(tile); im.paste(tile, (x + 10, y + 20))
        for k, w in enumerate((a, b)): t = text_img(w, 100, CHOC + (255,), UL); t = t if t.width <= 424 else fit(t, w=424); im.paste(t.convert('RGB'), (x + 398, y + 60 + 124 * k), t.getchannel('A'))
        c = text_img(price, 96, (200, 36, 60, 255), HV); im.paste(c.convert('RGB'), (x + 398, y + 318), c.getchannel('A'))
    for k in (1, 2): d.line([60, 262 + 486 * k, s - 60, 262 + 486 * k], fill=(236, 170, 188), width=8)
    d.line([s // 2 - 4, 290, s // 2 - 4, s - 40], fill=(236, 170, 188), width=8); return im
