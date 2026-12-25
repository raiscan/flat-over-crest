"""Paints every picture of a van: python3 common/textures.py --van dripper [name …]. The livery itself is in <van>/livery.py."""
from tex import *
import livery as LV

EXTRA = dict(felt=(46, 118, 62), dot=(236, 234, 222), cream=(248, 232, 198), choc=(72, 42, 26), pink=(236, 138, 168), mint=(122, 200, 184), foam=(196, 156, 84), tape=(168, 170, 172), knob=(238, 236, 226) if DR else (40, 36, 34), yellow=(242, 196, 52), orange=(222, 98, 34),
             rubber=(26, 26, 27), chalk=(206, 198, 178), wood=(156, 112, 66), blue=(44, 86, 134), steel=(150, 154, 156))


def interior():
    """strips: vinyl 0-320, cloth 320-416, floor 416-512, headliner 512-672, glove leather 672-736, wafer 736-800, string knit 800-848, towelling 848-896, sixteen plain colours, eight plain colours of the kit"""
    import paint as P
    s = 1024; vin = (84, 46, 38) if DR else (44, 42, 41); col = Image.new('RGB', (s, s), vin); hgt = Image.new('L', (s, s), 128); rgh = Image.new('L', (s, s), 160); g = P.pat('leather', 1024, 384); gray = lambda im: Image.merge('RGB', (im,) * 3)
    col.paste(P.hide(vin, 320, 0, .84, 1.16), (0, 0)); hgt.paste(g.point(lambda v: 92 + v * 66 // 255), (0, 0)); rgh.paste(g.point(lambda v: 180 - v * 40 // 255), (0, 0))
    def woven(h, pick, seed):
        w = Image.new('RGB', (s, h)); w.putdata([pick(x, y) for y in range(h) for x in range(s)]); n = rnd_field(s, h, 2, seed).point([214 + v * 41 // 255 for v in range(256)]); return ImageChops.multiply(w, gray(n))
    tri = lambda a, p: abs((a + p / 2) % p - p / 2)                                       # distance from the nearest multiple of p: the same on both sides of every fold
    def gingham(x, y):                                                       # pink and cream, like a tablecloth
        a, b = tri(x, 64) < 16, tri(y, 48) < 12; return (214, 92, 124) if a and b else (238, 170, 186) if a or b else (250, 238, 214)
    def workcloth(x, y):                                                     # grey checks with a rust-red line
        a, b = tri(x, 64) < 15, tri(y, 48) < 11; th = (x // 2 + y // 2) % 2; c = (48, 50, 54) if a and b else (74, 78, 82) if (a and th) or (b and not th) else (116, 118, 116) if a or b else (146, 146, 138); return (164, 62, 38) if tri(x, 64) > 30.5 or tri(y, 48) > 22.6 else c
    col.paste(woven(96, gingham if DR else workcloth, 3), (0, 320)); weave = Image.new('L', (s, 96)); weave.putdata([150 if (x // 2 + y // 2) % 2 else 108 for y in range(96) for x in range(s)]); hgt.paste(weave, (0, 320)); rgh.paste(236, (0, 320, s, 416))
    if DR:                                                                   # floor: lino in squares, cream and mint
        lino = Image.new('RGB', (s, 96)); lino.putdata([((226, 216, 190) if (x // 48 + (y + 24) // 48) % 2 else (96, 168, 156)) if min(x % 48, (y + 24) % 48) > 0 else (70, 74, 70) for y in range(96) for x in range(s)]); n = cloud(s, 96, (40, 9, 3), 5).point([206 + v * 49 // 255 for v in range(256)]); col.paste(ImageChops.multiply(lino, gray(n)), (0, 416)); hgt.paste(128, (0, 416, s, 512)); rgh.paste(120, (0, 416, s, 512))
    else:                                                                    # floor: plywood that has carried everything
        gr = rnd_field(s // 28 + 3, 96, 2, 9).resize((s, 96), Image.BICUBIC); fi = rnd_field(s // 6 + 3, 96, 1.4, 10).resize((s, 96), Image.BICUBIC); w = ImageOps.colorize(Image.blend(gr, fi, .4), (112, 82, 50), (182, 146, 98)); n = cloud(s, 96, (70, 20, 5), 11).point([170 + v * 85 // 255 for v in range(256)]); w = ImageChops.multiply(w, gray(n)); d = ImageDraw.Draw(w); rn = random.Random(3)
        for k in range(60): x, y, l = rn.randrange(s), rn.randrange(96), rn.randrange(20, 150); d.line([x, y, x + l, y + rn.randrange(-6, 7)], fill=rn.choice(((88, 66, 44), (206, 178, 134))), width=1)
        for x in (0, 512): d.line([x, 0, x, 96], fill=(50, 38, 28), width=3)
        col.paste(w, (0, 416)); hgt.paste(gr.point(lambda v: 112 + v * 32 // 255), (0, 416)); rgh.paste(206, (0, 416, s, 512))
    lin = (232, 218, 190) if DR else (152, 148, 138); su = P.pat('suede', 1024, 224).crop((0, 0, 1024, 160)); hl = ImageOps.colorize(su, P.mul(lin, .88), P.mul(lin, 1.08), lin); pin = Image.new("L", (s, 160), 255); dp = ImageDraw.Draw(pin)
    for y in range(0, 160, 8):
        for x in range((y // 8 % 2) * 4, s, 8): dp.point([x, y, x + 1, y], fill=226)
    col.paste(ImageChops.multiply(hl, gray(pin)), (0, 512)); hgt.paste(ImageChops.multiply(su.point(lambda v: 130 + v * 20 // 255), pin), (0, 512)); rgh.paste(230, (0, 512, s, 672))
    col.paste(P.hide((146, 98, 58), 64, 60, .72, 1.12), (0, 672)); hgt.paste(g.crop((0, 60, s, 124)).point(lambda v: 82 + v * 80 // 255), (0, 672)); rgh.paste(178, (0, 672, s, 736))
    # wafer: two sets of slanting ribs, brown in the corners of every pocket
    def waf(x, y): a, b = tri(x + 2 * y, 32) / 16, tri(x - 2 * y, 32) / 16; return max(0.0, 1 - 3.2 * a), max(0.0, 1 - 3.2 * b), (a * b)
    im = Image.new('RGB', (s, 64)); hh = Image.new('L', (s, 64)); q = [waf(x, y) for y in range(64) for x in range(s)]; im.putdata([tuple(clamp(c0 + (c1 - c0) * max(a, b) - 26 * m) for c0, c1 in ((206, 236), (142, 184), (74, 112))) for a, b, m in q]); hh.putdata([clamp(80 + 110 * max(a, b)) for a, b, m in q]); n = cloud(s, 64, (30, 8), 12).point([214 + v * 41 // 255 for v in range(256)]); col.paste(ImageChops.multiply(im, gray(n)), (0, 736)); hgt.paste(hh, (0, 736)); rgh.paste(206, (0, 736, s, 800))
    def knit(x, y): u, v = (x % 12) / 12, ((y + (6 if (x // 12) % 2 else 0)) % 12) / 12; return .55 + .45 * math.sin(math.pi * u) * math.sin(math.pi * v) ** .6
    kn = Image.new('L', (s, 48)); kn.putdata([int(255 * knit(x, y)) for y in range(48) for x in range(s)]); col.paste(ImageOps.colorize(kn, (120, 104, 76), (232, 216, 178)), (0, 800)); hgt.paste(kn.point(lambda v: 70 + v * 110 // 255), (0, 800)); rgh.paste(236, (0, 800, s, 848))
    tw = cloud(s, 48, (4, 2), 8); a_, b_ = ((226, 118, 150), (250, 240, 220)) if DR else ((74, 116, 146), (214, 206, 186)); st = Image.new('RGB', (s, 48)); st.putdata([(a_ if tri(x, 64) < 14 else b_) for y in range(48) for x in range(s)]); col.paste(ImageChops.multiply(st, gray(tw.point([176 + v * 79 // 255 for v in range(256)]))), (0, 848)); hgt.paste(tw.point([90 + v * 80 // 255 for v in range(256)]), (0, 848)); rgh.paste(248, (0, 848, s, 896)); d = ImageDraw.Draw(col); dr = ImageDraw.Draw(rgh); dh = ImageDraw.Draw(hgt); dh.rectangle([0, 896, s, s], fill=128)
    for i, (k, c) in enumerate(EXTRA.items()): d.rectangle([i * 64, 896, i * 64 + 63, 929], fill=c); dr.rectangle([i * 64, 896, i * 64 + 63, 929], fill=235 if k in ('felt', 'foam', 'wood') else 118 if k in ('cream', 'choc', 'pink', 'mint') else 150)
    white = (238, 232, 216) if DR else (226, 226, 220)
    for i, (c, r) in enumerate((((17, 16, 16), 150), ((178, 28, 26), 120), ((214, 198, 164), 210), ((234, 230, 216), 220), ((33, 28, 25), 170), ((150, 104, 62), 170), (white, 120), ((214, 136, 30), 150))): d.rectangle([i * 128, 930, i * 128 + 127, 1023], fill=c); dr.rectangle([i * 128, 930, i * 128 + 127, 1023], fill=r)
    col.save(OUT + 'interior_col.webp', quality=90, method=6); save_nrm(normal_from_height(hgt.filter(ImageFilter.GaussianBlur(.6)), 1.5), 'interior_nrm.jpg'); rgh.resize((512, 512), Image.BILINEAR).save(OUT + 'interior_rgh.webp', quality=82)


def metal():
    import paint as P
    P.metal(save_nrm, normal_from_height, OUT, turned=False)


# ------------------------------------------------------------------ dials, lamps, labels
def dash():
    """places: interior.py (D_…), kit.py, and special.py of the Big Dripper"""
    import paint as P
    s = 1024; col = Image.new('RGB', (s, s), (20, 18, 17)); ink = (238, 234, 216); F = dict(ink=ink, ground=(13, 12, 12), fnt=P.CB, ring=False); bad = pip_badge(54, (206, 196, 164, 255), 0.095); w_ = (236, 232, 216)
    col.paste(P.face(384, 8, 1, 1, red=6.0, unit='x1000', numsize=.185, zone=[(6.0, 8, (200, 44, 28))], mark=(bad, .335), **F), (0, 0)); col.paste(P.face(384, 180, 20, 1, unit='km/h', numsize=.135, mark=(bad, .335), **F), (384, 0))
    # strip of warning lamps: oil, battery, brake, choke, full beam, turn; one has been on since they bought it
    k = 4; im = Image.new('RGB', (512 * k, 64 * k), (15, 14, 14)); d = ImageDraw.Draw(im); L = k
    for i, (c, lit) in enumerate((((196, 36, 26), 0), ((196, 36, 26), 0), ((196, 36, 26), 0), ((226, 148, 26), 1), ((44, 96, 200), 0), ((40, 160, 72), 0))):
        x = (42 + 85.6 * i) * L; y = 32 * L; q = 1.0 if lit else .30; d.rounded_rectangle([x - 34 * L, 8 * L, x + 34 * L, 56 * L], radius=7 * L, fill=P.mul(c, q)); o = (250, 240, 214) if lit else P.mul(c, .95); w = 3 * L
        if i == 0: d.polygon([(x - 18 * L, y - 2 * L), (x + 8 * L, y - 2 * L), (x + 20 * L, y - 10 * L), (x + 12 * L, y + 11 * L), (x - 14 * L, y + 11 * L)], outline=o, width=w); d.line([x - 8 * L, y - 2 * L, x - 8 * L, y - 9 * L], fill=o, width=w)
        elif i == 1: d.rectangle([x - 18 * L, y - 8 * L, x + 18 * L, y + 12 * L], outline=o, width=w); d.line([x - 12 * L, y + 2 * L, x - 4 * L, y + 2 * L], fill=o, width=w); d.line([x + 4 * L, y + 2 * L, x + 12 * L, y + 2 * L], fill=o, width=w); d.line([x + 8 * L, y - 2 * L, x + 8 * L, y + 6 * L], fill=o, width=w)
        elif i == 2: d.ellipse([x - 13 * L, y - 13 * L, x + 13 * L, y + 13 * L], outline=o, width=w); d.text((x, y), '!', fill=o, font=P.font(P.CB, 22 * L), anchor='mm'); d.arc([x - 20 * L, y - 20 * L, x + 20 * L, y + 20 * L], 140, 220, fill=o, width=w); d.arc([x - 20 * L, y - 20 * L, x + 20 * L, y + 20 * L], -40, 40, fill=o, width=w)
        elif i == 3: d.ellipse([x - 15 * L, y - 12 * L, x + 15 * L, y + 12 * L], outline=o, width=w); d.line([x, y - 17 * L, x, y + 17 * L], fill=o, width=w)
        elif i == 4: d.chord([x - 6 * L, y - 13 * L, x + 22 * L, y + 13 * L], 90, 270, outline=o, width=w); [d.line([x - 20 * L, y + j * 6 * L, x - 6 * L, y + j * 6 * L], fill=o, width=w) for j in (-1, 0, 1)]
        else: d.polygon([(x - 22 * L, y), (x - 9 * L, y - 12 * L), (x - 9 * L, y + 12 * L)], fill=o); d.polygon([(x + 22 * L, y), (x + 9 * L, y - 12 * L), (x + 9 * L, y + 12 * L)], fill=o)
    col.paste(im.resize((448, 64), Image.LANCZOS), (576, 512))
    # heater: three slots, blue to red, a fan, a windscreen
    im = Image.new('RGB', (512 * 2, 256 * 2), (24, 22, 21)); d = ImageDraw.Draw(im); q = 2; lab = (('COLD', 'LESS'), ('FEET', 'FACE'), ('OFF', 'GALE')) if not DR else (('ICE', 'MELT'), ('FEET', 'FACE'), ('OFF', 'GALE'))
    for j, y in enumerate((46, 128, 210)):
        for x in range(104, 408):
            f = (x - 104) / 304; h = 6 + 12 * f if j else 9; c = (int(40 + 170 * f), int(84 - 40 * f), int(190 - 160 * f)) if j == 0 else (206, 200, 182); d.line([x * q, (y + 26 - h / 2) * q, x * q, (y + 26 + h / 2) * q], fill=c, width=q)
        a, b = ((120, 160, 220), (222, 120, 90)) if j == 0 else (ink, ink); d.text((52 * q, y * q), lab[j][0], fill=a, font=P.font(P.CB, 34 * q), anchor='mm'); d.text((460 * q, y * q), lab[j][1], fill=b, font=P.font(P.CB, 34 * q), anchor='mm')
    col.paste(im.resize((256, 128), Image.LANCZOS), (576, 576))
    im = Image.new('RGB', (768, 768), (30, 27, 25)); d = ImageDraw.Draw(im); XG = (162, 310, 458, 606); d.line([XG[0], 250, XG[0], 384], fill=w_, width=24); [d.line([x, 250, x, 518], fill=w_, width=24) for x in XG[1:]]; d.line([XG[0], 384, XG[3], 384], fill=w_, width=24)
    for x, y, t in ((XG[0], 165, 'R'), (XG[1], 165, '1'), (XG[2], 165, '3'), (XG[3], 165, '5'), (XG[1], 604, '2'), (XG[2], 604, '4'), (XG[3], 604, '6')): d.text((x, y), t, fill=w_, font=P.font(P.CB, 138), anchor='mm')
    col.paste(im.resize((128, 128), Image.LANCZOS), (832, 576))
    # horn button: badge; the ice-cream van has a note on it
    if DR:
        im = Image.new('RGB', (576, 576), (236, 138, 168)); d = ImageDraw.Draw(im); d.ellipse([30, 30, 545, 545], outline=(255, 246, 226), width=16); d.ellipse([150, 352, 262, 442], fill=(72, 42, 26)); d.ellipse([322, 312, 434, 402], fill=(72, 42, 26)); d.line([246, 396, 246, 170], fill=(72, 42, 26), width=24); d.line([418, 356, 418, 130], fill=(72, 42, 26), width=24); d.polygon([(234, 150), (430, 110), (430, 176), (234, 216)], fill=(72, 42, 26))
    else: im = Image.new('RGB', (576, 576), (24, 21, 20)); b = pip_badge(390, (214, 204, 172, 255), 0.075); im.paste(b, (93, 93), b); ImageDraw.Draw(im).ellipse([18, 18, 557, 557], outline=(120, 112, 96), width=10)
    col.paste(im.resize((192, 192), Image.LANCZOS), (832, 704))
    T3 = ((['PLAY TUNE', 'STOP TUNE'], [(196, 60, 100), (24, 62, 142)]), (['WAFERS ONLY'], [(24, 110, 96)]), (['FREEZER: DO NOT SIT'], [(158, 24, 24)])) if DR else ((['SECOND: ASK NICELY'], [(24, 62, 142)]), (['BILLS, UNPAID'], [(158, 24, 24)]), (['BACK BY FIVE*'], [(14, 14, 15)]))
    for i, (t, c) in enumerate(T3): col.paste(P.tape_label((256, 64), t, c, k=.50), (576, 704 + 64 * i))
    # yellow note, stuck to the shelf
    im = Image.new('RGB', (768, 768), (246, 226, 104)); d = ImageDraw.Draw(im); f = P.font('FiraSans-MediumItalic', 118); d.rectangle([0, 0, 768, 150], fill=(236, 212, 88))
    for i, t in enumerate(('BUY MORE', 'SPRINKLES', 'NOT PEAS') if DR else ('DROP OFF', 'DAUGHTER', 'THEN SHELF')): d.text((384 + (8, -14, 6)[i], 235 + 175 * i), t, fill=(34, 48, 110), font=f, anchor='mm')
    d.line([150, 690, 380, 716, 640, 686], fill=(190, 40, 34), width=14, joint='curve'); col.paste(im.resize((256, 256), Image.LANCZOS), (768, 0))
    # paper disc in the corner of the windscreen
    im = Image.new('RGB', (768, 768), (20, 18, 17)); d = ImageDraw.Draw(im); d.ellipse([10, 10, 757, 757], fill=(222, 214, 190)); d.ellipse([40, 40, 727, 727], outline=(52, 104, 84), width=16); d.text((384, 250), 'PASSED', fill=(52, 104, 84), font=P.font(P.CB, 150), anchor='mm'); d.text((384, 410), '12  82', fill=(40, 40, 44), font=P.font(P.CB, 190), anchor='mm'); d.text((384, 570), 'again', fill=(150, 50, 40), font=P.font('FiraSans-MediumItalic', 120), anchor='mm'); col.paste(im.resize((256, 256), Image.LANCZOS), (768, 256))
    big = LV.big_picture(); col.paste(big.resize((576, 576), Image.LANCZOS), (0, 384)); d = ImageDraw.Draw(col)
    for i, c in enumerate(((206, 40, 36), (240, 186, 40), (255, 244, 214), (60, 160, 96), (58, 112, 200))): d.rectangle([640 + i * 64, 896, 640 + i * 64 + 63, 959], fill=c)      # five coloured lamps; the middle one is the warm white under the shelf
    for i, c in enumerate(((12, 11, 11), P.CREAM, (206, 30, 22), (240, 104, 20), (236, 236, 230), (92, 92, 96), (28, 26, 25), (40, 150, 70))): d.rectangle([i * 64, 960, i * 64 + 63, 1023], fill=c)
    col.save(OUT + 'dash_col.webp', quality=92, method=6); Image.new('L', (64, 64), 140).save(OUT + 'dash_rgh.webp', quality=88)


def suit():
    """normal racing overalls, plain; the four plain fields are where interior.py looks"""
    s = 512; im = Image.new('RGB', (s, s), (46, 70, 112) if DR else (70, 74, 78)); d = ImageDraw.Draw(im); d.rectangle([256, 384, 383, 511], fill=(32, 31, 32)); d.rectangle([384, 384, 511, 511], fill=(190, 62, 40)); d.rectangle([256, 256, 511, 383], fill=(228, 224, 210)); n = cloud(s, s, (60, 16, 3), 9).point([214 + v * 41 // 255 for v in range(256)]); im = ImageChops.multiply(im, Image.merge('RGB', (n,) * 3)); im.save(OUT + 'suit_col.webp', quality=88, method=6)
    h = Image.new('L', (s, s), 128); dh = ImageDraw.Draw(h); [dh.line([0, k, s, k + 14], fill=104, width=3) for k in range(0, s, 46)]; h = ImageChops.add(h, cloud(s, s, (9, 3), 13).point([v // 7 for v in range(256)])); save_nrm(normal_from_height(h.filter(ImageFilter.GaussianBlur(1.0)), 1.5), 'suit_nrm.jpg'); Image.new('L', (64, 64), 226).save(OUT + 'suit_rgh.webp', quality=80)


def materials_json():
    t = lambda **k: k
    M = {
        'paint': dict(base=[0.8, 0.8, 0.8], roughness=0.34 if DR else 0.44, metallic=0.0, clearcoat=1.0, textures=t(mask='livery_mask.png', decals='livery_decals.webp', normal='paint_nrm.jpg'), note='base = mask.r*primary + mask.g*secondary + mask.b*accent, then decals over by alpha'),
        'trim': dict(base=[0.020, 0.019, 0.019], roughness=0.62, metallic=0.0, clearcoat=0.0, note='black rubber and plastic'),
        'metal_bright': dict(base=[0.80, 0.80, 0.82], roughness=0.22 if DR else 0.30, metallic=1.0, clearcoat=0.0, textures=t(color='metal_col.webp', normal='metal_nrm.jpg', roughness='metal_rgh.webp')),
        'metal_dark': dict(base=[0.085, 0.080, 0.078], roughness=0.55, metallic=1.0, clearcoat=0.0),
        'rim': dict(base=[0.76, 0.765, 0.75], roughness=0.42, metallic=0.0, clearcoat=0.25, note='white steel wheels'),
        'enamel': dict(base=[0.86, 0.85, 0.80], roughness=0.22, metallic=0.0, clearcoat=0.0, note='white enamel: counter, inside of the horns'),
        'wood': dict(base=[0.42, 0.27, 0.13], roughness=0.75, metallic=0.0, clearcoat=0.0), 'rope': dict(base=[0.46, 0.38, 0.24], roughness=0.90, metallic=0.0, clearcoat=0.0),
        'bumper': dict(base=[0.028, 0.031, 0.035], roughness=0.62, metallic=0.0, clearcoat=0.0, note='deep dull grey'),
        'tyre': dict(base=[1, 1, 1], roughness=0.85, metallic=0.0, clearcoat=0.0, textures=t(color='tyre_col.webp', normal='tyre_nrm.jpg', roughness='tyre_rgh.webp')),
        'disc': dict(base=[0.36, 0.33, 0.31], roughness=0.38, metallic=1.0, clearcoat=0.0),
        'caliper': dict(base=[0.150, 0.152, 0.152], roughness=0.60, metallic=0.0, clearcoat=0.0, note='dull grey plastic and paint: plumbing'),
        'glass': dict(base=[0.72, 0.80, 0.76], roughness=0.0, metallic=0.0, clearcoat=0.0, opacity=0.25, note='thin tinted glass, double sided'),
        'lamp_glass': dict(base=[0.96, 0.96, 0.96], roughness=0.02, metallic=0.0, clearcoat=0.0, opacity=0.15, textures=t(normal='lamp_flute_nrm.jpg'), note='uv = metres x 6 across the car'),
        'mirror': dict(base=[0.9, 0.9, 0.9], roughness=0.02, metallic=1.0, clearcoat=0.0), 'lamp_reflector': dict(base=[0.93, 0.93, 0.93], roughness=0.06, metallic=1.0, clearcoat=0.0),
        'lamp_head': dict(base=[1.0, 0.93, 0.80], roughness=0.2, metallic=0.0, clearcoat=0.0, emissive=[1.0, 0.90, 0.72]), 'lamp_drive': dict(base=[1.0, 0.95, 0.84], roughness=0.2, metallic=0.0, clearcoat=0.0, emissive=[1.0, 0.92, 0.76]),
        'lamp_tail': dict(base=[0.30, 0.008, 0.008], roughness=0.25, metallic=0.0, clearcoat=0.6, emissive=[1.0, 0.03, 0.02]), 'lamp_brake': dict(base=[0.36, 0.010, 0.008], roughness=0.25, metallic=0.0, clearcoat=0.6, emissive=[1.0, 0.04, 0.02]),
        'lamp_reverse': dict(base=[0.50, 0.50, 0.49], roughness=0.35, metallic=0.0, clearcoat=0.4, emissive=[1.0, 1.0, 0.95]), 'lamp_indicator': dict(base=[0.72, 0.26, 0.01], roughness=0.25, metallic=0.0, clearcoat=0.6, emissive=[1.0, 0.45, 0.02]),
        'interior': dict(base=[1, 1, 1], roughness=0.6, metallic=0.0, clearcoat=0.0, textures=t(color='interior_col.webp', normal='interior_nrm.jpg', roughness='interior_rgh.webp')), 'dash': dict(base=[1, 1, 1], roughness=0.7, metallic=0.0, clearcoat=0.0, textures=t(color='dash_col.webp', roughness='dash_rgh.webp')),
        'harness': dict(base=[0.055, 0.075, 0.130] if not DR else [0.10, 0.30, 0.27], roughness=0.85, metallic=0.0, clearcoat=0.0), 'cage': dict(base=[0.62, 0.62, 0.60] if DR else [0.30, 0.31, 0.31], roughness=0.5, metallic=0.0, clearcoat=0.2),
        'suit': dict(base=[1, 1, 1], roughness=0.88, metallic=0.0, clearcoat=0.0, textures=t(color='suit_col.webp', normal='suit_nrm.jpg', roughness='suit_rgh.webp')), 'helmet': dict(base=[0.80, 0.78, 0.70], roughness=0.30, metallic=0.0, clearcoat=0.7), 'visor': dict(base=[0.01, 0.01, 0.012], roughness=0.03, metallic=0.0, clearcoat=1.0, opacity=0.8),
        'plate': dict(base=[1, 1, 1], roughness=0.5, metallic=0.0, clearcoat=0.0, textures=t(color='plate_col.webp')), 'lplate': dict(base=[1, 1, 1], roughness=0.55, metallic=0.0, clearcoat=0.0, textures=t(color='lplate_col.webp'), note='learner plates, their string and tape: no lacquer'),
        'flap': dict(base=[0.022, 0.022, 0.023], roughness=0.75, metallic=0.0, clearcoat=0.0), 'underbody': dict(base=[0.026, 0.025, 0.025], roughness=0.85, metallic=0.0, clearcoat=0.0)}
    M['needles'] = {'needle_rpm': dict(zero_angle=0.0, full_angle=round(-1.5 * math.pi, 6), zero_value=0, full_value=8000, unit='rpm', axis='local Z'), 'needle_speed': dict(zero_angle=0.0, full_angle=round(-1.5 * math.pi, 6), zero_value=0, full_value=180, unit='km/h', axis='local Z')}; json.dump(M, open(OUT + 'materials.json', 'w'), indent=1)


if __name__ == '__main__':
    only = sys.argv[1:]
    for k, fn in dict(json=materials_json, flute=flute, digits=LV.digits, mask=LV.mask, decals=LV.decals, paint_nrm=LV.paint_nrm, tyre=tyre, plate=LV.plate, lplate=lplate, interior=interior, metal=metal, dash=dash, suit=suit).items():
        if not only or k in only: fn(); print('ok', k, flush=True)
