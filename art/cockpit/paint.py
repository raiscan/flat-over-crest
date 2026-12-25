"""Pictures for both cabins (PIL): leather, suede and walnut strips; engine-turned and plain metals; faces with real scales."""
import os, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops, ImageOps
HERE = os.path.dirname(os.path.abspath(__file__)); FD = '/usr/share/fonts/TTF/'
CREAM = (232, 218, 182); SS = 3


def font(name, size): return ImageFont.truetype(FD + name + '.ttf', max(4, int(size)))
CS, CB, CM = 'FiraSansCondensed-SemiBold', 'FiraSansCondensed-Bold', 'FiraSansCondensed-Medium'
def pat(name, w, h): return Image.frombytes('L', (w, h), open(HERE + '/pat/%s-%dx%d.raw' % (name, w, h), 'rb').read())
def mul(c, k): return tuple(max(0, min(255, int(round(v * k)))) for v in c)


def hide(c, h, y=0, lo=.74, hi=1.10):
    """leather in one colour: light on the grain, dark in the creases, worn unevenly"""
    g = pat('leather', 1024, 384).crop((0, y, 1024, y + h)); im = ImageOps.colorize(g, mul(c, lo), mul(c, hi), mul(c, .97), midpoint=150)
    p = pat('patina', 1024, 384).crop((0, 384 - h, 1024, 384)).point(lambda v: 205 + v * 50 // 255); return ImageChops.multiply(im, Image.merge('RGB', (p, p, p)))


def interior(save_nrm, normal, out, leather=(86, 55, 37), suede=(35, 34, 36), tan=(150, 108, 68), dark=(34, 28, 26), thread=(205, 184, 146), wood=((58, 29, 14), (142, 82, 42)), quilt=None):
    s = 1024; col = Image.new('RGB', (s, s), leather); hgt = Image.new('L', (s, s), 128); rgh = Image.new('L', (s, s), 150); quilt = quilt or leather
    col.paste(hide(leather, 320), (0, 0)); g = pat('leather', 1024, 384); hgt.paste(g.point(lambda v: 70 + v * 110 // 255), (0, 0)); rgh.paste(g.point(lambda v: 205 - v * 30 // 255), (0, 0))
    # diamond quilt with a thread in every seam (16 diamonds across, 3 high)
    q = hide(quilt, 192, 150); hq = Image.new('L', (s, 192), 128); X = 64; pix = hq.load()
    for yy in range(192):
        for xx in range(s):
            a = ((xx + yy) % X) / X; c = ((xx - yy) % X) / X; pix[xx, yy] = int(60 + 150 * (math.sin(math.pi * a) * math.sin(math.pi * c)) ** .45)
    q = ImageChops.multiply(q, Image.merge('RGB', [hq.point(lambda v: min(255, 150 + v // 2))] * 3)); d = ImageDraw.Draw(q)
    for yy in range(0, 192, 8):
        for xx in range(0, s, X):
            for sx in (-1, 1):
                x0 = (xx + sx * yy) % s; d.line([x0, yy, x0 + sx * 4, yy + 4], fill=mul(thread, .80), width=2)
    col.paste(q, (0, 320)); hgt.paste(Image.blend(hq, g.crop((0, 0, s, 192)), .25), (0, 320)); rgh.paste(195, (0, 320, s, 512))
    su = pat('suede', 1024, 224).crop((0, 0, 1024, 160)); col.paste(ImageOps.colorize(su, mul(suede, .72), mul(suede, 1.36), suede), (0, 512)); hgt.paste(su.point(lambda v: 100 + v * 50 // 255), (0, 512)); rgh.paste(244, (0, 512, s, 672))
    col.paste(hide(tan, 128, 60, .70, 1.12), (0, 672)); hgt.paste(g.crop((0, 60, s, 188)).point(lambda v: 82 + v * 80 // 255), (0, 672)); rgh.paste(178, (0, 672, s, 800))
    wd = pat('wood', 1024, 96); col.paste(ImageOps.colorize(wd, wood[0], wood[1]), (0, 800)); hgt.paste(wd.point(lambda v: 118 + v * 20 // 255), (0, 800)); rgh.paste(128, (0, 800, s, 896))
    d = ImageDraw.Draw(col); dr = ImageDraw.Draw(rgh)
    for i, (c, r) in enumerate((((16, 16, 17), 150), ((168, 20, 22), 140), (thread, 210), ((232, 228, 214), 220), (dark, 160), (tan, 170), ((226, 226, 222), 180), ((214, 132, 26), 150))): d.rectangle([i * 128, 896, i * 128 + 127, 1023], fill=c); dr.rectangle([i * 128, 896, i * 128 + 127, 1023], fill=r)
    ImageDraw.Draw(hgt).rectangle([0, 896, s, s], fill=128)
    col.save(out + 'interior_col.webp', quality=91, method=6); save_nrm(normal(hgt.filter(ImageFilter.GaussianBlur(.6)), 1.5), 'interior_nrm.jpg'); rgh.save(out + 'interior_rgh.webp', quality=88)


def metal(save_nrm, normal, out, tint=((116, 113, 108), (238, 234, 226)), turned=True):
    """for the material metal_bright; the four corners hold its old plain colour, which the outside of the car looks up"""
    s = 1024; plain = (231, 231, 233); col = Image.new('RGB', (s, s), plain); rgh = Image.new('L', (s, s), 64); hgt = Image.new('L', (s, s), 128)
    if turned: t = pat('turn_s', 1024, 512); col.paste(ImageOps.colorize(t, tint[0], tint[1]), (0, 0)); rgh.paste(t.point(lambda v: 118 - v * 46 // 255), (0, 0)); hgt.paste(pat('turn_h', 1024, 512).point(lambda v: 96 + v * 64 // 255), (0, 0))
    else:                                                                        # workshop sheet metal: dull, scratched by years of screwdrivers
        import random; rnd = random.Random(7); t = pat('patina', 1024, 384).resize((1024, 512)); col.paste(ImageOps.colorize(t, (126, 127, 128), (176, 176, 175)), (0, 0)); rgh.paste(t.point(lambda v: 150 - v * 40 // 255), (0, 0)); d = ImageDraw.Draw(col); dr = ImageDraw.Draw(rgh)
        for k in range(420): x, y, l, a = rnd.randrange(s), rnd.randrange(512), rnd.randrange(8, 120), rnd.gauss(0, .5); q = [x, y, x + l * math.cos(a), min(511, max(0, y + l * math.sin(a)))]; d.line(q, fill=(rnd.randrange(150, 214),) * 3, width=1); dr.line(q, fill=90, width=1)
    b = pat('brush', 1024, 256); col.paste(ImageOps.colorize(b, (150, 149, 147), (226, 225, 222)), (0, 512)); rgh.paste(b.point(lambda v: 96 + v * 30 // 255), (0, 512)); hgt.paste(b.point(lambda v: 118 + v * 20 // 255), (0, 512))
    d = ImageDraw.Draw(col); dr = ImageDraw.Draw(rgh)
    for i, (c, r) in enumerate(((plain, 64), ((172, 116, 70), 84), ((226, 180, 100), 74), ((214, 212, 206), 86), ((78, 78, 82), 100), ((190, 104, 66), 80), ((34, 34, 36), 110), (plain, 64))): d.rectangle([i * 128, 768, i * 128 + 127, 1023], fill=c); dr.rectangle([i * 128, 768, i * 128 + 127, 1023], fill=r)
    ImageDraw.Draw(hgt).rectangle([0, 768, s, s], fill=128)
    for x in (0, s - 10): d.rectangle([x, 0, x + 10, 10], fill=plain); dr.rectangle([x, 0, x + 10, 10], fill=64); ImageDraw.Draw(hgt).rectangle([x, 0, x + 10, 10], fill=128)
    col.save(out + 'metal_col.webp', quality=93, method=6); save_nrm(normal(hgt.filter(ImageFilter.GaussianBlur(.5)), .9), 'metal_nrm.jpg'); rgh.save(out + 'metal_rgh.webp', quality=90)


def face(size, top, step, small, labels=None, unit='', title='', red=None, zone=None, ink=CREAM, ground=(13, 13, 14), fnt=CS, numsize=.155, start=225.0, sweep=270.0, sub='', ring=True, mark=None, dots=False):
    """one instrument face: scale from 0 to top, a long mark every step, `small` short ones between"""
    S = size * SS; im = Image.new('RGB', (S, S), ground); d = ImageDraw.Draw(im); c = S / 2; R = S / 2
    for k in range(18): r = R * (1 - k * .028); g = ground[0] + (3 if k % 2 else 0) + k // 3; d.ellipse([c - r, c - r, c + r, c + r], fill=(g, g, g + 1))
    at = lambda f, r: (c + math.cos(math.radians(start - sweep * f)) * r * R, c - math.sin(math.radians(start - sweep * f)) * r * R)
    if ring: d.arc([c - R * .955, c - R * .955, c + R * .955, c + R * .955], -start, -start + sweep, fill=ink, width=max(1, int(R * .010)))
    if zone:
        for a, b2, col in zone: d.arc([c - R * .955, c - R * .955, c + R * .955, c + R * .955], -start + sweep * a / top, -start + sweep * b2 / top, fill=col, width=int(R * .070))
    n = int(round(top / step)); m = n * (small + 1)
    for k in range(m + 1):
        f = k / m; v = top * f; big = k % (small + 1) == 0; hot = red is not None and v >= red - 1e-6; col = (214, 44, 32) if hot else ink; a, b2 = at(f, .955), at(f, .80 if big else .885)
        if dots and big: q = at(f, .885); r = R * .032; d.ellipse([q[0] - r, q[1] - r, q[0] + r, q[1] + r], fill=col)
        else: d.line([*a, *b2], fill=col, width=max(2, int(R * (.026 if big else .012))))
        if big:
            t = labels[k // (small + 1)] if labels else str(int(v)); q = at(f, .635); d.text(q, t, fill=col, font=font(fnt, S * numsize * (.86 if len(t) > 2 else 1)), anchor='mm')
    if title: d.text((c, c - R * .30), title, fill=ink, font=font(CM, S * .068), anchor='mm')
    if unit: d.text((c, c + R * .36), unit, fill=ink, font=font(CM, S * .066), anchor='mm')
    if sub: d.text((c, c + R * .56), sub, fill=mul(ink, .72), font=font(CM, S * .046), anchor='mm')
    im = im.resize((size, size), Image.LANCZOS)
    if mark: m2, y = mark; im.paste(m2, ((size - m2.width) // 2, int(size * y - m2.height / 2)), m2 if m2.mode == 'RGBA' else None)
    return im


def drums(d, x, y, w, h, digits, last_red=True, fnt='DejaVuSans-Bold'):
    """a row of mechanical counter drums: light figures on black, the last one on red"""
    n = len(digits); g = w / n
    for i, ch in enumerate(digits):
        x0 = x + g * i; hot = last_red and i == n - 1
        for k in range(int(h)):
            f = 1 - abs(2 * k / h - 1) ** 2.4; c = mul((150, 26, 22) if hot else (40, 40, 42), .30 + .70 * f); d.line([x0 + 1, y + k, x0 + g - 2, y + k], fill=c)
        d.text((x0 + g / 2 - .5, y + h / 2), ch, fill=(238, 232, 214), font=font(fnt, h * .66), anchor='mm')


def engraved(size, lines, ground=(28, 28, 30), ink=CREAM, border=True, holes=True, radius=.12):
    """small plate with lettering: lines = [(text, centre x 0..1, centre y 0..1, height as a share of the plate, font)]"""
    w, h = size[0] * SS, size[1] * SS; im = Image.new('RGB', (w, h), ground); d = ImageDraw.Draw(im)
    if border: d.rounded_rectangle([w * .018, h * .06, w * .982, h * .94], radius=h * radius, outline=ink, width=max(2, int(h * .022)))
    for t, x, y, k, f in lines: d.text((w * x, h * y), t, fill=ink, font=font(f, h * k), anchor='mm')
    return im.resize(size, Image.LANCZOS)


# ---- the works car: flock, vinyl, pressed board, scuffed paint, tape, segment figures --------------------------------------------------
def works(save_nrm, normal, out, vinyl=(33, 33, 35), flock=(29, 29, 31), glove=(40, 38, 38), red=(118, 22, 20), board=(50, 50, 53), paint=(196, 197, 194)):
    """same places as interior(): vinyl 0-320, board 320-416, red leather 416-512, flock 512-672, glove leather 672-800, scuffed paint 800-896"""
    import random; rnd = random.Random(4); s = 1024; g = pat('leather', 1024, 384); gray = lambda im: Image.merge('RGB', (im, im, im))
    col = Image.new('RGB', (s, s), vinyl); hgt = Image.new('L', (s, s), 128); rgh = Image.new('L', (s, s), 150)
    col.paste(hide(vinyl, 320, 0, .80, 1.16), (0, 0)); hgt.paste(g.point(lambda v: 88 + v * 74 // 255), (0, 0)); rgh.paste(g.point(lambda v: 190 - v * 34 // 255), (0, 0))
    rib = Image.new('L', (s, 96)); rp = rib.load()                               # pressed ribs run along the door
    for y in range(96):
        v = .5 + .5 * math.cos(y / 96 * 2 * math.pi * 4); v = min(1, v * 1.7)
        for x in range(s): rp[x, y] = int(70 + 130 * v)
    b = ImageOps.colorize(pat('suede', 1024, 224).crop((0, 100, s, 196)), mul(board, .86), mul(board, 1.16)); b = ImageChops.multiply(b, gray(rib.point(lambda v: 170 + v * 85 // 255))); col.paste(b, (0, 320)); hgt.paste(rib, (0, 320)); rgh.paste(196, (0, 320, s, 416))
    col.paste(hide(red, 96, 40, .72, 1.12), (0, 416)); hgt.paste(g.crop((0, 40, s, 136)).point(lambda v: 82 + v * 80 // 255), (0, 416)); rgh.paste(190, (0, 416, s, 512))
    su = pat('suede', 1024, 224).crop((0, 0, 1024, 160)); col.paste(ImageOps.colorize(su, mul(flock, .74), mul(flock, 1.34), flock), (0, 512)); hgt.paste(su.point(lambda v: 98 + v * 56 // 255), (0, 512)); rgh.paste(250, (0, 512, s, 672))
    col.paste(hide(glove, 128, 60, .70, 1.14), (0, 672)); hgt.paste(g.crop((0, 60, s, 188)).point(lambda v: 82 + v * 80 // 255), (0, 672)); rgh.paste(184, (0, 672, s, 800))
    # painted tube that boots and helmets have rubbed for years: grey undercoat, bare steel, black rubber marks
    p = Image.new('RGB', (s, 96), paint); soil = pat('patina', 1024, 384).crop((0, 120, s, 216)); p = ImageChops.multiply(p, gray(soil.point(lambda v: 205 + v * 50 // 255))); r = Image.new('L', (s, 96), 120); h = Image.new('L', (s, 96), 140)
    spots = pat('patina', 1024, 384).crop((0, 250, s, 346)); fine = pat('suede', 1024, 224).crop((0, 60, s, 156)); mix = ImageChops.add(spots, fine, 2.0)
    lo = sorted(mix.getdata()); t1, t2 = lo[int(len(lo) * .955)], lo[int(len(lo) * .972)]
    p.paste((112, 114, 116), (0, 0), mix.point(lambda v: 255 if v >= t1 else 0)); p.paste((92, 88, 84), (0, 0), mix.point(lambda v: 255 if v >= t2 else 0)); h.paste(112, (0, 0), mix.point(lambda v: 255 if v >= t1 else 0)); d = ImageDraw.Draw(p)
    for k in range(120):
        x, y, l = rnd.randrange(s), rnd.randrange(96), rnd.randrange(12, 90); d.line([x, y, x + l, y + rnd.randrange(-9, 10)], fill=rnd.choice(((120, 120, 120), (70, 70, 72), (150, 150, 148))), width=1)
    col.paste(p, (0, 800)); hgt.paste(h, (0, 800)); rgh.paste(r, (0, 800))
    d = ImageDraw.Draw(col); dr = ImageDraw.Draw(rgh)
    for i, (c, q) in enumerate((((16, 16, 17), 160), ((176, 24, 22), 140), ((222, 218, 204), 210), ((232, 228, 214), 220), ((30, 30, 32), 190), ((118, 22, 20), 180), ((214, 214, 208), 190), ((226, 170, 26), 170))): d.rectangle([i * 128, 896, i * 128 + 127, 1023], fill=c); dr.rectangle([i * 128, 896, i * 128 + 127, 1023], fill=q)
    ImageDraw.Draw(hgt).rectangle([0, 896, s, s], fill=128)
    col.save(out + 'interior_col.webp', quality=91, method=6); save_nrm(normal(hgt.filter(ImageFilter.GaussianBlur(.6)), 1.5), 'interior_nrm.jpg'); rgh.save(out + 'interior_rgh.webp', quality=88)


SEG = {'0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgecd', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg'}


def segments(d, x, y, w, h, text, on, off):
    """seven-segment figures; a point sits behind its figure. In the game src/gfx/trip.ts draws the running ones over them: whoever moves or recolours these changes its table too"""
    n = sum(c != '.' for c in text); g = w / n; k = 0; t = h * .115; sl = h * .10
    for i, ch in enumerate(text):
        if ch == '.': q = (x + g * k - g * .08, y + h - t); d.ellipse([q[0] - t * .62, q[1] - t * .2, q[0] + t * .62, q[1] + t * 1.04], fill=on); continue
        x0 = x + g * k + g * .10; W = g * .66; k += 1
        def bar(ax, ay, bx, by):
            sh = lambda yy: sl * (1 - (yy - y) / h); dx, dy = bx - ax, by - ay; L = math.hypot(dx, dy); ux, uy = dx / L, dy / L; nx, ny = -uy, ux; m = t * .56; a = t * .62
            P = [(ax + ux * t * .1, ay + uy * t * .1), (ax + ux * a + nx * m, ay + uy * a + ny * m), (bx - ux * a + nx * m, by - uy * a + ny * m), (bx - ux * t * .1, by - uy * t * .1), (bx - ux * a - nx * m, by - uy * a - ny * m), (ax + ux * a - nx * m, ay + uy * a - ny * m)]; return [(px + sh(py), py) for px, py in P]
        X0, X1, Y0, Y1, Y2 = x0 + t / 2, x0 + W - t / 2, y + t / 2, y + h / 2, y + h - t / 2
        for s_, q in dict(a=(X0, Y0, X1, Y0), b=(X1, Y0, X1, Y1), c=(X1, Y1, X1, Y2), d=(X0, Y2, X1, Y2), e=(X0, Y1, X0, Y2), f=(X0, Y0, X0, Y1), g=(X0, Y1, X1, Y1)).items(): d.polygon(bar(*q), fill=on if s_ in SEG.get(ch, '') else off)


def tape_label(size, texts, colours, ground=(24, 24, 26), k=.60, gap=.03):
    """embossed label tape, one strip per text: raised letters gone white, slightly crooked as a mechanic sticks them"""
    w, h = size[0] * SS, size[1] * SS; im = Image.new('RGB', (w, h), ground); n = len(texts); g = w / n
    for i, t in enumerate(texts):
        c = colours[i % len(colours)]; room = g * (1 - gap) - h * .30; q = min(1, room / ImageDraw.Draw(im).textlength(t, font=font(CB, h * k))); f = font(CB, h * k * q); tw = ImageDraw.Draw(im).textlength(t, font=f) + h * .30; s = Image.new('RGBA', (int(tw), int(h * .86)), (*c, 255)); d = ImageDraw.Draw(s)
        d.line([0, s.height * .05, s.width, s.height * .05], fill=(*mul(c, 1.5), 255), width=max(1, SS)); d.line([0, s.height * .96, s.width, s.height * .96], fill=(*mul(c, .55), 255), width=SS * 2)
        d.text((s.width / 2, s.height * .52), t, fill=(238, 238, 234), font=f, anchor='mm'); s = s.rotate((.9, -.7, .4, -1.0, .8, -.3)[i % 6], expand=True, resample=Image.BICUBIC); im.paste(s, (int(g * (i + .5) - s.width / 2), int(h / 2 - s.height / 2)), s)
    return im.resize(size, Image.LANCZOS)
