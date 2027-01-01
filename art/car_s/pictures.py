"""Paint every picture of the Gale (plain python3): python3 pictures.py [name ...]. Tyres, metal, overalls and leather are those of other cars; the rest is painted here with the brushes of ../shell/brush.py."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); os.environ['FOC_CAR'] = HERE; sys.path[:0] = [HERE] + [os.path.join(HERE, '..', p) for p in ('shell', 'cockpit', 'car_p')]
from brush import *
DOOR_AT, DOOR_WH = (.270, .470), (.460, .322)                               # board on both doors
NOSE_AT, NOSE_WH = (0, 1.500), (.410, .287)                                 # and on the bonnet, read from ahead
SKY, SEA, INKY, CHINA = (120, 190, 236), (31, 79, 163), (28, 32, 40), (240, 238, 228)


def gusts(f, n=60):
    """three lines of wind along the flank: each begins as nothing behind the front wheel, lifts over the back one and is widest at the tail. f(line, points)"""
    ys = [1.02 - k * 3.14 / n for k in range(n + 1)]; mid = lambda y, o: .652 + o + .062 * math.sin((y + 2.1) * 1.35) - .105 * ss(-.9, .2, y)
    for k, (o, w, y0) in enumerate(((.062, .056, .95), (.000, .032, .70), (-.045, .016, .45))): t = lambda y: w * ss(y0, -1.7, y) ; Y = [y for y in ys if y <= y0]; f(k, [(y, mid(y, o) + t(y) / 2) for y in Y] + [(y, mid(y, o) - t(y) / 2) for y in Y[::-1]])


def livery_mask():
    """calm: one colour all over, three lines of wind along the flanks, and the wing in the second colour"""
    im = Image.new('RGB', (N, N), ONE); lines = []; gusts(lambda k, p: lines.append((p, (TWO, THREE, TWO)[k])))
    for ch in (R_, L_): ch.zone(im, ((-2.16, .16), (1.05, 1.26)), lines, ONE)
    T_.zone(im, ((-1.0, -2.49), (1.0, -2.115)), [([(-1.0, -2.115), (1.0, -2.115), (1.0, -2.60), (-1.0, -2.60)], TWO)], ONE)      # the wing, which lies behind the car in this picture
    # The fine yellow thread from the flanks continues inside the two lamps.
    streaks = []
    for s in (-1, 1):
        for x, y, d, w, colour in ((.275, 1.886, .298, .043, TWO), (.330, 1.880, .307, .024, THREE)):
            f = lambda t: (s * (x + d*t + .040*math.sin(math.pi*t)), y - .880*t)
            strip = [f(k / 40) for k in range(41)]
            streaks.append((strip + [(a + s*w*math.sin(k*math.pi/40), b) for k, (a, b) in reversed(list(enumerate(strip)))], colour))
    T_.zone(im, ((-.72, .94), (.72, 1.944)), streaks, ONE)
    save_mask(im)


def barb(s):
    """round sticker: the feather with which weather maps draw a gale, on a pale sky"""
    q = 3; S = s * q; u = S / 100; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); ink = (*INKY, 255); red = (214, 62, 40, 255); o = lambda x, y, r, **k: d.ellipse([(x - r) * u, (y - r) * u, (x + r) * u, (y + r) * u], **k); line = lambda p, w, c=ink: d.line([(x * u, y * u) for x, y in p], fill=c, width=int(w * u), joint='curve')
    o(50, 50, 49, fill=(236, 243, 248, 255)); o(50, 50, 46.5, outline=(*SEA, 255), width=int(2.4 * u)); line([(24, 62), (76, 36)], 3.4); o(24, 62, 5.4, fill=ink)
    for k in range(4): x, y = 74 - 9 * k, 37 + 4.5 * k; line([(x, y), (x - 5, y - 17)], 3.2, red if k == 0 else ink)
    mid(im, fit(text_img('FORCE 8', 120, ink, XB), w=46 * u), 50 * u, 79 * u); return im.resize((s, s), Image.LANCZOS)


def panelwork(im):
    for ch in (R_, L_):
        joint(im, ch, [(.801, .788), (.858, .524), (.721, .198), (.666, .168),
                       (-.254, .168), (-.312, .190), (-.470, .450), (-.497, .828)])
        fasteners(im, ch, [(.644, .219), (.15, .219), (-.225, .219), (-.585, .253)], .021)
    for s in (-1, 1):
        fasteners(im, T_, [(s * x, y) for x, y in ((.545, 1.69), (.590, 1.466), (.696, 1.245))])
        louvres(im, T_, (s * .682, 1.068), .173, 5, .037, .15 * s)


def works_print(im):
    panelwork(im)
    navy = (24, 43, 56, 255)
    for ch in (R_, L_):
        ch.paste(im, text_img('FAIRWEATHER', 110, W, CBI, track=8), DOOR_AT[0], .653, w=.243)
        ch.paste(im, text_img('TWELVE', 100, W, CBI, track=12), -.203, .294, w=.195)
        ch.paste(im, sign('BROLLY & CO.', 80, W, navy, CBI, .23), .230, .252, w=.259)
    # A windsock at the centre of the wing separates the two ends of the sign.
    for s in (-1, 1):
        T_.paste(im, text_img('FORCE 8', 120, navy, XBI, track=8), s * .393, -2.321, w=.456)
    T_.paste(im, text_img('GALE', 120, W, XBI, track=18), 0, 1.787, w=.357, rot=180)


def livery_decals():
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0)); b = board(DOOR_WH, 'RALLY WORLD CUP', 'SAILS WITH THE WIND', SKY); f = board(NOSE_WH, 'FAIRWEATHER', 'HOLD ON TO YOUR HAT', SKY); w = barb(420)
    for ch in (R_, L_): ch.paste(im, b, *DOOR_AT, w=DOOR_WH[0]); ch.paste(im, w, -.206, .432, w=.170)
    T_.paste(im, f, *NOSE_AT, w=NOSE_WH[0], rot=180); B_.paste(im, text_img('GALE', 150, W, XBI, stroke=12, stroke_fill=K, track=24), -.500, .5020, h=.092)      # the name beside the fan is read from behind
    works_print(im)
    save_decals(im)


def number(): put_numbers(DOOR_AT, .310, .196, NOSE_AT, .280, .176)
def paint_nrm(): save_presswork(panelwork)


def rev_counter(size=384):
    """white, large and plain, to fourteen; red begins where this engine stops"""
    q = 4; S = size * q; im = Image.new('RGB', (S, S), CHINA); d = ImageDraw.Draw(im); c = S / 2; R = S / 2; top = 14; red = (214, 40, 30); at = lambda v, r: (c + math.cos(math.radians(225 - 270 * v / top)) * r * R, c - math.sin(math.radians(225 - 270 * v / top)) * r * R)
    d.arc([c - R * .97, c - R * .97, c + R * .97, c + R * .97], -225 + 270 * 12.1 / top, 45, fill=red, width=int(R * .11))
    for k in range(top * 5 + 1): v = k / 5; big = k % 5 == 0; d.line([*at(v, .955), *at(v, .79 if big else .88)], fill=red if v > 12.1 else INKY, width=int(R * (.030 if big else .012)))
    for v in range(top + 1): d.text(at(v, .655), str(v), fill=red if v > 12 else INKY, font=font(XB, S * (.096 if v < 10 else .080)), anchor='mm')
    d.text((c, c + R * .34), 'x1000', fill=INKY, font=font(CB, S * .046), anchor='mm'); d.text((c, c + R * .74), 'FAIRWEATHER', fill=SEA, font=font(XBI, S * .040), anchor='mm'); return im.resize((size, size), Image.LANCZOS)


def barometer(size=256):
    q = 4; S = size * q; im = Image.new('RGB', (S, S), CHINA); d = ImageDraw.Draw(im); c = S / 2; R = S / 2; at = lambda a, r: (c + math.cos(math.radians(a)) * r * R, c - math.sin(math.radians(a)) * r * R)
    for k in range(37): a = 220 - 260 * k / 36; d.line([*at(a, .94), *at(a, .84 if k % 4 else .78)], fill=INKY, width=int(R * (.012 if k % 4 else .026)))
    for a, t, col in ((180, 'FAIR', SEA), (90, 'CHANGE', INKY), (0, 'RAIN', SEA)): d.text(at(a, .54 if a != 90 else .60), t, fill=col, font=font(XB, S * .070), anchor='mm')
    d.rounded_rectangle([c + R * .20, c + R * .46, c + R * .86, c + R * .72], radius=R * .06, fill=(214, 40, 30)); d.text((c + R * .53, c + R * .59), 'GALE', fill=(255, 255, 255), font=font(XB, S * .095), anchor='mm'); d.text((c - R * .34, c + R * .62), 'mbar', fill=INKY, font=font(CB, S * .045), anchor='mm'); return im.resize((size, size), Image.LANCZOS)


def dash():
    P = CP; s = 1024; col = Image.new('RGB', (s, s), (20, 20, 22)); dark = (14, 17, 22); grey = (200, 204, 208); f = font(CB, 74)
    def at(im, box): col.paste(im.resize((box[2] - box[0], box[3] - box[1]), Image.LANCZOS), box[:2])
    col.paste(rev_counter(), (0, 0)); col.paste(P.face(384, 400, 25, 1, labels=['0', '', '', '', '100', '', '', '', '200', '', '', '', '300', '', '', '', '400'], unit='km/h', numsize=.125, ink=INKY, ground=CHINA, fnt=P.CB, ring=False), (384, 0)); col.paste(barometer(), (768, 0))
    im = Image.new('RGB', (1536, 768), dark); d = ImageDraw.Draw(im)
    for y, a, b, t in ((168, 'STAGE', 'km', '12.80'), (570, 'TIME', 'min', '3:21')): d.text((60, y - 50), a, fill=grey, font=f, anchor='lm'); d.text((60, y + 50), b, fill=grey, font=f, anchor='lm'); P.segments(d, 420, y - 108, 1040, 230, t, SKY, (24, 34, 44))
    d.line([50, 384, 1486, 384], fill=(50, 54, 60), width=6); at(im, (512, 512, 1024, 768)); im = Image.new('RGB', (1536, 192), dark); d = ImageDraw.Draw(im); [d.text((150 + 309 * k, 96), t, fill=SKY if k < 4 else (240, 110, 80), font=font(CB, 104), anchor='mm') for k, t in enumerate(('BREEZE', 'WIND', 'STORM', 'GALE', 'CALM'))]; at(im, (0, 640, 512, 704))
    col.paste(P.engraved((384, 128), [('GALE', .5, .40, .42, P.CB), ('MADE BY FAIRWEATHER', .5, .77, .15, P.CS)], ground=(214, 218, 222), ink=INKY, holes=False), (0, 704)); im = barb(256); e = Image.new('RGB', (256, 256), (24, 24, 26)); e.paste(im, (0, 0), im); col.paste(e, (768, 768)); d = ImageDraw.Draw(col)
    for i, c in enumerate(((13, 13, 14), P.CREAM, (214, 40, 30), (242, 112, 24), (238, 238, 232), (92, 92, 96), (28, 28, 30), (40, 150, 70))): d.rectangle([i * 64, 960, i * 64 + 63, 1023], fill=c)
    col.save(OUT + 'dash_col.webp', quality=90, method=6)


def interior(): TX.EXTRA['china'] = (232, 226, 208); TX.interior()


def materials_json():
    M = materials(); M['rim'].update(base=[.052, .054, .058], roughness=.42, note='dark satin; a bright edge runs round them'); M['cage'].update(base=[.86, .56, .14], roughness=.28, metallic=.30, clearcoat=.6, note='brass: the blades of the fan')
    turn = lambda deg: round(math.radians(deg), 6); M['needles'] = {'needle_rpm': dict(zero_angle=0.0, full_angle=turn(-270), zero_value=0, full_value=14000, unit='rpm', axis='local Z'), 'needle_speed': dict(zero_angle=0.0, full_angle=turn(-270), zero_value=0, full_value=400, unit='km/h', axis='local Z')}; write_json(M, 'materials.json')


paint_all(json=materials_json, shared=borrow, number=number, mask=livery_mask, decals=livery_decals, paint_nrm=paint_nrm, plate=lambda: plate('BRR 8'), interior=interior, dash=dash)
