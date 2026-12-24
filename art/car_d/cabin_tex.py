"""Pictures of the Dorata's cabin (PIL): open carbon, black leather, Alcantara, glove leather; brushed metals; hexagon instruments.
The places are shared with interior.py. The plain colours at (.25,.25) (.625,.125) (.875,.125) (.625,.375) (.875,.375) are where car_lod1 and car_lod2 look: keep them there."""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'cockpit'))


def px(x0, y0, x1, y1, e=2): return ((x0 + e) / 1024, 1 - (y1 - e) / 1024, (x1 - e) / 1024, 1 - (y0 + e) / 1024)
def at(x, y): return (x / 1024, 1 - y / 1024)
# ---- `interior`: strips that repeat sideways, two rows of plain colours
CARB = px(0, 16, 1024, 272, 0); HIDE = px(0, 288, 1024, 608, 5); ALC = px(0, 672, 1024, 864, 5); GLOVE = px(0, 928, 1024, 1024, 4)
IP = {'dark': at(64, 640), 'charcoal': at(192, 640), 'pale': at(320, 640), 'amber': at(448, 640), 'alu': at(640, 640), 'white': at(640, 640), 'paper': at(896, 640),
      'black': at(128, 896), 'cream': at(384, 896), 'thread': at(384, 896), 'gold': at(640, 896), 'red': at(896, 896)}
# ---- `metal_bright`: dark, gold and bright brushed; plain colours below; the corners keep the old plain colour for everything outside
GUN = px(0, 0, 1024, 256, 14); GOLDB = px(0, 256, 1024, 512, 5); BRUSH = px(0, 512, 1024, 768, 5)
MP = {n: ((i + .5) / 8, .125) for i, n in enumerate(('chrome', 'bronze', 'gold', 'silver', 'gun', 'copper', 'black', 'chrome2'))}      # bronze: bright gold here
# ---- `dash`: whatever is bright here lights up at night
F_TACH = px(0, 0, 512, 512, 0); F_SPEED = px(512, 0, 1024, 512, 0); F_INFO = px(0, 512, 256, 768, 0); F_TRIP = px(256, 512, 768, 768, 2); F_START = px(768, 512, 896, 640, 1); F_LABELS = px(0, 768, 640, 832, 1); F_PLAQUE = px(640, 768, 1024, 880, 1)
DP = {n: at(64 + 128 * i, 960) for i, n in enumerate(('black', 'dark', 'grey', 'dim', 'cream', 'orange', 'red', 'gold'))}
FACE = .86                                                # the round scale takes this share of the hexagon's outer radius


def paint(OUT, nrm, normal, wordmark, bolt, GOLD):
    from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageOps
    import paint as K
    s = 1024; blur = lambda im, r: im.filter(ImageFilter.GaussianBlur(r)); g3 = lambda im: Image.merge('RGB', (im,) * 3)
    # ------------------------------------------------ interior
    col = Image.new('RGB', (s, s), (30, 30, 31)); hgt = Image.new('L', (s, s), 128); rgh = Image.new('L', (s, s), 170); t = 16
    tw = Image.new('RGB', (64, 64)); th = Image.new('L', (64, 64)); tr = Image.new('L', (64, 64)); a = tw.load(); c = th.load(); e = tr.load()
    for y in range(64):                                     # two over, two under: each tow is a small rounded ribbon with fine fibres along it
        for x in range(64):
            i, j = x // t, y // t; warp = (i + j) % 4 < 2; u = ((x if warp else y) % t + .5) / t; run = ((y if warp else x) % t + .5) / t; first = (i + j) % 2 == 0
            crown = 1 - (2 * u - 1) ** 2; end = run if first else 1 - run; bend = min(1, end * 2.6 + .25); fib = ((x if warp else y) * 7 % 5) / 4
            v = (50 if warp else 27) * (.62 + .38 * crown) * (.72 + .28 * bend) + 3 * fib; a[x, y] = (int(v), int(v), int(v * 1.05)); c[x, y] = int(70 + 105 * crown ** .7 * (.55 + .45 * bend)); e[x, y] = 118 if warp else 136
    for yy in range(0, 288, 64):
        for xx in range(0, s, 64): col.paste(tw, (xx, yy)); hgt.paste(th, (xx, yy)); rgh.paste(tr, (xx, yy))
    soil = K.pat('patina', 1024, 384); col.paste(ImageChops.multiply(col.crop((0, 0, s, 288)), g3(soil.crop((0, 0, s, 288)).point(lambda v: 218 + v * 37 // 255))), (0, 0))
    g = K.pat('leather', 1024, 384); col.paste(K.hide((47, 45, 46), 320, 0, .70, 1.16), (0, 288)); hgt.paste(g.crop((0, 0, s, 320)).point(lambda v: 66 + v * 118 // 255), (0, 288)); rgh.paste(g.crop((0, 0, s, 320)).point(lambda v: 196 - v * 44 // 255), (0, 288))
    su = K.pat('suede', 1024, 224).crop((0, 0, s, 192)); fine = Image.effect_noise((s, 192), 46); nap = Image.blend(su, fine, .30); col.paste(ImageOps.colorize(nap, (30, 29, 32), (72, 70, 74), (48, 47, 50)), (0, 672)); hgt.paste(nap.point(lambda v: 86 + v * 84 // 255), (0, 672)); rgh.paste(246, (0, 672, s, 864))
    col.paste(K.hide((96, 91, 86), 96, 60, .66, 1.16), (0, 928)); hgt.paste(g.crop((0, 60, s, 156)).point(lambda v: 82 + v * 80 // 255), (0, 928)); rgh.paste(186, (0, 928, s, 1024))
    d = ImageDraw.Draw(col); dr = ImageDraw.Draw(rgh); dh = ImageDraw.Draw(hgt)
    for x0, y0, x1, y1, q, r in ((0, 608, 128, 672, (31, 30, 32), 180), (128, 608, 256, 672, (58, 57, 60), 180), (256, 608, 384, 672, (226, 206, 160), 200), (384, 608, 512, 672, (214, 132, 26), 150), (512, 608, 768, 672, (150, 152, 155), 95), (768, 608, s, 672, (238, 233, 218), 200),
                                 (0, 864, 256, 928, (17, 17, 18), 165), (256, 864, 512, 928, (192, 146, 72), 210), (512, 864, 768, 928, (205, 146, 52), 110), (768, 864, s, 928, (178, 22, 20), 120)):
        b = [x0, y0, x1 - 1, y1 - 1]; d.rectangle(b, fill=q); dr.rectangle(b, fill=r); dh.rectangle(b, fill=128)
    col.save(OUT + 'interior_col.webp', quality=92, method=6); nrm(normal(blur(hgt, .6), 1.6), 'interior_nrm.jpg'); rgh.save(OUT + 'interior_rgh.webp', quality=88)
    # ------------------------------------------------ metal
    plain = (231, 230, 227); col = Image.new('RGB', (s, s), plain); rgh = Image.new('L', (s, s), 61); hgt = Image.new('L', (s, s), 128); b = K.pat('brush', 1024, 256); rnd = random.Random(3)
    for y, lo, hi, r0 in ((0, (52, 52, 56), (98, 98, 103), 98), (256, (182, 128, 58), (240, 192, 112), 80), (512, (146, 146, 145), (222, 221, 219), 92)):
        col.paste(ImageOps.colorize(b, lo, hi), (0, y)); rgh.paste(b.point(lambda v, r0=r0: r0 + v * 34 // 255), (0, y)); hgt.paste(b.point(lambda v: 116 + v * 24 // 255), (0, y))
    d = ImageDraw.Draw(col); dr = ImageDraw.Draw(rgh); dh = ImageDraw.Draw(hgt)
    for k in range(90):
        x, y, l = rnd.randrange(s), rnd.randrange(20, 748), rnd.randrange(8, 60); d.line([x, y, x + l, y + rnd.randrange(-5, 6)], fill=tuple(min(255, v + 26) for v in col.getpixel((x, y))), width=1)
    for i, (q, r) in enumerate(((plain, 61), ((228, 176, 98), 72), ((172, 122, 56), 104), ((214, 212, 206), 86), ((72, 72, 76), 100), ((48, 47, 50), 90), ((30, 30, 32), 120), (plain, 61))): d.rectangle([i * 128, 768, i * 128 + 127, 1023], fill=q); dr.rectangle([i * 128, 768, i * 128 + 127, 1023], fill=r)
    dh.rectangle([0, 768, s, s], fill=128)
    for x in (0, s - 10): d.rectangle([x, 0, x + 10, 10], fill=plain); dr.rectangle([x, 0, x + 10, 10], fill=61); dh.rectangle([x, 0, x + 10, 10], fill=128)
    col.save(OUT + 'metal_col.webp', quality=93, method=6); nrm(normal(blur(hgt, .5), .9), 'metal_nrm.jpg'); rgh.save(OUT + 'metal_rgh.webp', quality=90)
    # ------------------------------------------------ dash
    G = (12, 12, 13); col = Image.new('RGB', (s, s), (13, 13, 14)); cream = (247, 238, 216); amber = (255, 182, 70); dim = (150, 126, 82); CBI = 'FiraSansCondensed-ExtraBoldItalic'; CB = 'FiraSansCondensed-ExtraBold'; q = 3
    def hexface(size, **kw):
        im = Image.new('RGB', (size, size), G); f = K.face(int(size * FACE), ground=G, ink=cream, fnt=CBI, **kw); o = (size - f.width) // 2; im.paste(f, (o, o)); return im
    tach = hexface(512, top=9, step=1, small=4, red=8.5, zone=((8.5, 9, (200, 36, 26)),), numsize=.190, ring=False); w = wordmark(26, GOLD); w = w.resize((112, int(w.height * 112 / w.width)), Image.LANCZOS); tach.paste(w, (256 - 56, 166), w)
    d = ImageDraw.Draw(tach); d.text((256, 345), 'x1000 RPM', font=K.font(CB, 21), fill=dim, anchor='mm'); col.paste(tach, (0, 0))
    spd = hexface(512, top=320, step=40, small=3, numsize=.154, ring=False, labels=['0', '', '80', '', '160', '', '240', '', '320']); d = ImageDraw.Draw(spd); d.text((256, 345), 'KM/H', font=K.font(CB, 27), fill=dim, anchor='mm'); col.paste(spd, (512, 0))
    im = Image.new('RGB', (256 * q, 256 * q), G); d = ImageDraw.Draw(im)
    for i, (n, v, f) in enumerate((('OIL', '98', .66), ('H2O', '86', .56), ('FUEL', '61', .61))):
        y = (66 + i * 62) * q; x0, x1 = (52 if i != 1 else 40) * q, (204 if i != 1 else 216) * q; d.text((x0, y), n, font=K.font(CB, 25 * q), fill=dim, anchor='lm'); d.text((x1, y - 1 * q), v, font=K.font(CBI, 44 * q), fill=amber, anchor='rm')
        for k in range(12): xx = x0 + (x1 - x0) * k / 12; d.rectangle([xx, y + 21 * q, xx + (x1 - x0) / 12 - 3 * q, y + 27 * q], fill=amber if k / 12 < f else (44, 36, 24))
    col.paste(im.resize((256, 256), Image.LANCZOS), (0, 512))
    im = Image.new('RGB', (512 * q, 256 * q), (15, 15, 16)); d = ImageDraw.Draw(im); d.rounded_rectangle([12 * q, 12 * q, 500 * q, 218 * q], radius=10 * q, fill=(27, 20, 9))
    for r_, (n, v) in enumerate((('TOTAL', '012.48'), ('STAGE', '003.20'))):
        y = (24 + r_ * 98) * q; d.text((30 * q, y + 42 * q), n, font=K.font(CB, 30 * q), fill=(190, 134, 54), anchor='lm'); K.segments(d, 142 * q, y, 340 * q, 80 * q, v, (255, 176, 58), (43, 32, 14))
    d.text((256 * q, 237 * q), 'SAETTA RALLYCOMP', font=K.font(CB, 20 * q), fill=dim, anchor='mm'); col.paste(im.resize((512, 256), Image.LANCZOS), (256, 512))
    im = Image.new('RGB', (128 * q, 128 * q), (150, 18, 14)); d = ImageDraw.Draw(im); d.text((64 * q, 66 * q), 'START', font=K.font(CB, 36 * q), fill=cream, anchor='mm'); d.arc([10 * q, 10 * q, 118 * q, 118 * q], 0, 360, fill=(196, 40, 30), width=3 * q); col.paste(im.resize((128, 128), Image.LANCZOS), (768, 512))
    im = Image.new('RGB', (640 * q, 64 * q), (15, 15, 16)); d = ImageDraw.Draw(im)
    for i, n in enumerate(('IGN', 'FUEL', 'FAN', 'LAMPS', 'WIPE', 'DEMIST')): d.text((640 * q * (i + .5) / 6, 32 * q), n, font=K.font(CB, 33 * q), fill=(246, 222, 166), anchor='mm')
    col.paste(im.resize((640, 64), Image.LANCZOS), (0, 768))
    im = Image.new('RGB', (384 * q, 112 * q), (24, 23, 22)); d = ImageDraw.Draw(im); d.rectangle([7 * q, 7 * q, 377 * q, 105 * q], outline=(146, 104, 46), width=2 * q); w = wordmark(40 * q, GOLD, 'DORATA'); im.paste(w, ((384 * q - w.width) // 2, (112 * q - w.height) // 2), w); col.paste(im.resize((384, 112), Image.LANCZOS), (640, 768))
    d = ImageDraw.Draw(col)
    for i, c in enumerate(((13, 13, 14), (24, 24, 26), (15, 15, 16), (101, 72, 32), cream, amber, (255, 58, 34), (210, 152, 56))): d.rectangle([i * 128, 896, i * 128 + 127, 1023], fill=c)
    col.save(OUT + 'dash_col.webp', quality=94, method=6); Image.new('L', (256, 256), 150).save(OUT + 'dash_rgh.webp', quality=85)
