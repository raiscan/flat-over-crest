"""Pictures for the driver's place of the Tarn: python3 art/car_b/cabin_tex.py [folder]
Written (under the names the car always had, and metal_sheet_* besides): interior_* (strips: crackle paint, grey body paint, orange leather, flock, glove leather, scuffed white tube; a row of plain colours),
metal_sheet_* (workshop aluminium, brushed, plain metals) and dash_* (instrument faces, trip meter, labels). Places: art/cockpit/kit.py and cabin.py.
The strip painter is art/cockpit/paint.py, the crescent comes from the Vesper's art/car_a/textures.py."""
import math, os, sys, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True
OUT = os.path.join(sys.argv[1] if len(sys.argv) > 1 else HERE + '/out/tex', '')
os.makedirs(OUT, exist_ok=True)
sys.path[:0] = [os.path.join(HERE, '..', 'cockpit'), os.path.join(HERE, '..', 'car_a')]
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps
import paint as P
import textures as V
V.OUT = OUT
ORANGE, TEAL = (204, 82, 20), (20, 92, 102)
PALETTE = (((16, 16, 17), 170), (ORANGE, 170), ((214, 206, 184), 210), ((228, 224, 212), 220), ((34, 34, 36), 200), (TEAL, 180), ((218, 218, 212), 190), ((226, 160, 26), 170))      # black, orange, cream, paper, dark, teal, white, amber
WHITE = (234, 234, 226)


def save(im, name): im.save(OUT + name + '.jpg', quality=93, subsampling=0)
def take(name): im = Image.open(OUT + name); im.load(); os.remove(OUT + name); return im


def coat(col, hgt, rgh, y0, c, seed, lines, chips, dark=.62):
    """a strip of worn paint, drawn four times as large so that its scratches stay fine"""
    k = 4; rnd = random.Random(seed); w, h = 1024, 96; im = Image.new('RGB', (w * k, h * k), c); d = ImageDraw.Draw(im); low = Image.new('L', im.size, 140); dl = ImageDraw.Draw(low); shade = lambda q: tuple(int(v * q) for v in c)
    for _ in range(lines):
        x, y, l, dy = rnd.randrange(w * k), rnd.randrange(h * k), rnd.randrange(30, 420), rnd.uniform(-.16, .16); q = rnd.uniform(dark, .92)
        for e in (-w * k, 0): d.line([x + e, y, x + e + l, y + l * dy], fill=shade(q), width=rnd.choice((2, 2, 3)))
    for _ in range(chips):
        x, y, r = rnd.randrange(w * k), rnd.choice((rnd.randrange(0, h * k // 5), rnd.randrange(h * k * 4 // 5, h * k), rnd.randrange(h * k))), rnd.randrange(4, 15); n = 9; pts = [(x + r * rnd.uniform(.5, 1.6) * math.cos(6.283 * i / n), y + r * rnd.uniform(.35, .9) * math.sin(6.283 * i / n)) for i in range(n)]
        d.polygon(pts, fill=(118, 118, 118)); dl.polygon(pts, fill=112)
    im = im.resize((w, h), Image.LANCZOS); g = P.pat('patina', 1024, 384).crop((0, 120, w, 216)).point(lambda v: 222 + v * 33 // 255); im = ImageChops.multiply(im, Image.merge('RGB', (g, g, g))); col.paste(im, (0, y0)); hgt.paste(low.resize((w, h), Image.LANCZOS), (0, y0)); rgh.paste(150, (0, y0, w, y0 + h))


def interior():
    keep = {}
    def normal(h, k): keep['h'] = h; return h
    P.works(lambda im, name: None, normal, OUT, vinyl=(31, 31, 33), flock=(18, 18, 20), glove=(38, 37, 38), red=(186, 72, 20))
    col, hgt, rgh = take('interior_col.webp').convert('RGB'), keep['h'], take('interior_rgh.webp').convert('L')
    # crackle paint: small hard wrinkles instead of a hide
    g = P.pat('leather', 1024, 384).resize((512, 192)); w = Image.new('L', (1024, 320))
    for x in (0, 512):
        for y in (0, 192): w.paste(g, (x, y))
    w = ImageOps.autocontrast(w); col.paste(ImageOps.colorize(w, (15, 15, 16), (46, 46, 48), (27, 27, 29)), (0, 0)); hgt.paste(w.point(lambda v: 70 + v * 110 // 255), (0, 0)); rgh.paste(w.point(lambda v: 214 - v * 40 // 255), (0, 0))
    f = hgt.crop((0, 512, 1024, 672)); hgt.paste(f.point(lambda v: 128 + (v - 126) * 2 // 5), (0, 512))                # flock lies flatter here
    # painted tube and the shell from inside: one thin coat each, rubbed and scratched a little
    coat(col, hgt, rgh, 800, (204, 205, 201), 11, 70, 26); coat(col, hgt, rgh, 320, (112, 116, 117), 12, 14, 9, .84)
    d, r = ImageDraw.Draw(col), ImageDraw.Draw(rgh)
    for i, (c, q) in enumerate(PALETTE): d.rectangle([i * 128, 896, i * 128 + 127, 1023], fill=c); r.rectangle([i * 128, 896, i * 128 + 127, 1023], fill=q)
    save(col, 'interior_col'); save(rgh, 'interior_rough'); V.save_nrm(V.normal_from_height(hgt, 1.5), 'interior_nrm.jpg')


def metal():
    P.metal(V.save_nrm, V.normal_from_height, OUT, turned=False)
    save(take('metal_col.webp'), 'metal_sheet_col'); save(take('metal_rgh.webp'), 'metal_sheet_rough'); os.replace(OUT + 'metal_nrm.jpg', OUT + 'metal_sheet_nrm.jpg')


def dash():
    s = 1024; col = Image.new('RGB', (s, s), (16, 16, 17)); black, teal = (14, 14, 15), (17, 72, 82); hot, G, A = (222, 84, 22), (46, 140, 70), (222, 84, 22)
    em = lambda k: V.roundel(k, ring=(226, 226, 222, 255), field=(10, 10, 11, 255)); F = dict(ink=WHITE, ground=(10, 10, 11), fnt=P.CB, ring=False)
    col.paste(P.face(384, 9, 1, 4, red=7.5, unit='RPM x1000', mark=(em(56), .335), zone=[(7.5, 9, (214, 44, 26))], numsize=.172, **F), (0, 0))
    col.paste(P.face(384, 240, 40, 3, unit='KM/H', numsize=.150, title='TARN', **F), (384, 0))
    col.paste(P.face(256, 4, 1, 1, labels=['50', '', '90', '', '130'], unit='WATER', zone=[(1, 2.4, G), (3, 4, hot)], numsize=.190, **F), (768, 0))
    col.paste(P.face(256, 4, 1, 1, labels=['0', '', '4', '', '8'], unit='OIL', zone=[(0, .75, hot), (1.5, 3, G)], numsize=.215, **F), (768, 256))
    col.paste(P.face(256, 4, 1, 1, labels=['0', '', '1', '', '2'], unit='BOOST', zone=[(3.4, 4, hot)], numsize=.215, **F), (0, 384))
    col.paste(P.face(256, 2, 1, 1, labels=['E', '', 'F'], unit='FUEL', zone=[(0, .3, hot)], numsize=.215, **F), (256, 384))
    # trip meter: two lines of black figures on a green, lit panel
    k = 3; im = Image.new('RGB', (512 * k, 256 * k), (24, 24, 26)); d = ImageDraw.Draw(im); on, off = (22, 30, 20), (118, 136, 92)
    d.rounded_rectangle([20 * k, 18 * k, 492 * k, 190 * k], radius=8 * k, fill=(126, 145, 98), outline=(8, 8, 9), width=4 * k)
    for y, t, v, h in ((30, 'STAGE', '012.64', 78), (122, 'NEXT', '003.18', 54)):
        P.segments(d, (150 if h > 60 else 214) * k, y * k, (270 if h > 60 else 206) * k, h * k, v, on, off); d.text((36 * k, (y + h * .52) * k), t, fill=on, font=P.font(P.CB, 34 * k), anchor='lm'); d.text((478 * k, (y + h - 12) * k), 'KM', fill=on, font=P.font(P.CS, 24 * k), anchor='rm')
    d.text((256 * k, 222 * k), 'TORVANE  TRIP', fill=(170, 170, 166), font=P.font(P.CS, 24 * k), anchor='mm'); col.paste(im.resize((512, 256), Image.LANCZOS), (512, 512))
    col.paste(P.tape_label((512, 64), ['IGN', 'FUEL', 'FAN', 'WIPE', 'FOG', 'LAMPS'], [black, teal, black, teal, black, teal]), (0, 640))
    col.paste(P.tape_label((384, 64), ['MUD IS FINE'], [teal], k=.66), (0, 704)); col.paste(P.tape_label((384, 64), ['SPARE', 'FUSES'], [black, teal], k=.58), (0, 768))
    col.paste(P.engraved((384, 128), [('CORRAN WORKS', .5, .27, .21, P.CB), ('TARN  -  SHELL No 11', .5, .53, .17, P.CS), ('ARCVALE PLANT', .5, .77, .125, P.CM)], ground=(24, 24, 26), ink=(196, 196, 190)), (384, 768))
    col.paste(P.engraved((384, 128), [(q, (i + .5) / 6, .27, .24, P.CB) for i, q in enumerate(('5', '10', '10', '15', '15', '20'))] + [(q, (i + .5) / 6, .70, .135, P.CS) for i, q in enumerate(('RAD', 'FAN', 'PUMP', 'WIPE', 'FOG', 'LAMP'))], ground=(22, 22, 24), ink=WHITE), (0, 832))
    im = Image.new('RGB', (256, 256), (17, 17, 18)); d = ImageDraw.Draw(im); d.ellipse([6, 6, 249, 249], outline=ORANGE, width=7); r = em(146); im.paste(r, (55, 40), r); w = V.fit_w(V.wordmark(40, (226, 226, 222, 255)), 128); im.paste(w, (64, 172), w); col.paste(im, (768, 768))
    im = Image.new('RGB', (384, 384), (30, 30, 32)); d = ImageDraw.Draw(im); d.ellipse([20, 20, 364, 364], outline=WHITE, width=12); d.text((192, 196), 'START', fill=(240, 240, 234), font=P.font(P.CB, 108), anchor='mm'); col.paste(im.resize((128, 128), Image.LANCZOS), (512, 896))
    d = ImageDraw.Draw(col)
    for i, c in enumerate(((11, 11, 12), P.CREAM, (206, 30, 22), (240, 104, 20), (236, 236, 230), (92, 92, 96), (28, 28, 30), (40, 150, 70), None, None, (28, 74, 170), (232, 186, 30))):
        if c: d.rectangle([i * 64, 960, i * 64 + 63, 1023], fill=c)
    save(col, 'dash_col'); save(Image.new('L', (64, 64), 160), 'dash_rough'); save(Image.new('RGB', (64, 64), (128, 128, 255)), 'dash_nrm')


if __name__ == '__main__': interior(); metal(); dash()
