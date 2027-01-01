"""Paint every picture of the Midge (plain python3): python3 pictures.py [name ...]. Tyres, metal, overalls and leather are those of other cars; the rest is painted here with the brushes of ../shell/brush.py."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); os.environ['FOC_CAR'] = HERE; sys.path[:0] = [HERE] + [os.path.join(HERE, '..', p) for p in ('shell', 'cockpit', 'car_p')]
from brush import *
DOOR_AT, DOOR_WH = (-.035, .455), (.400, .284)                              # board on both flanks
NOSE_AT, NOSE_WH = (0, 1.030), (.440, .312)                                 # and on the bonnet, read from ahead
LIME, AMBER, RED_L, ICE = (190, 240, 60), (250, 180, 40), (236, 60, 40), (90, 190, 240)


BANDS = [(-.500, -.550), (-.655, -.722), (-.822, -.908), (-1.005, -1.112), (-1.205, -1.335)]      # front and rear edge of every band where the flank bends over into the top
def bend(z): return .20 * (min(z, .72) - .60)                                # low down they lean back a little


def banded(im, bands, colour, base):
    """bands like those of an insect's body, broader and broader towards the tail: up the flanks, straight across the humps, and in arrows over the spine"""
    for ch in (R_, L_): ch.zone(im, ((-1.70, .11), (.10, 1.16)), [([(a + bend(z), z) for a, z in ((p, .10), (p, .72), (p, 1.2), (q, 1.2), (q, .72), (q, .10))], colour) for p, q in bands], base)
    xs = [-.82, -.37, 0, .37, .82]; at = lambda e, x: e + bend(1) - .40 * max(0, .37 - abs(x)); T_.zone(im, ((-.82, -1.50), (.82, -.30)), [([(x, at(p, x)) for x in xs] + [(x, at(q, x)) for x in xs[::-1]], colour) for p, q in bands], base)


def livery_mask():
    """the bands and the wing have the second colour; a pale line runs along the foot of the car and beside the bonnet"""
    im = Image.new('RGB', (N, N), ONE); banded(im, BANDS, TWO, ONE)
    for ch in (R_, L_): ch.zone(im, ((-.42, .11), (1.72, .19)), [([(1.72, .100), (1.72, .180), (-.38, .180), (-.40, .100)], THREE)], ONE)
    T_.zone(im, ((-.82, .55), (.82, 1.72)), [([(s * x, y) for x, y in ((.440, 1.70), (.462, 1.70), (.452, 1.05), (.442, .62), (.420, .62), (.430, 1.05))], THREE) for s in (-1, 1)], ONE); T_.zone(im, ((-.82, -1.79), (.82, -1.53)), [([(-.82, -1.530), (.82, -1.530), (.82, -1.80), (-.82, -1.80)], TWO)], ONE)
    F_.zone(im, ((-.81, .11), (.81, .175)), [([(-.81, .10), (.81, .10), (.81, .170), (-.81, .170)], THREE)], ONE)
    # A sliver of the band colour follows the two humps. The five glowing
    # bands on the spine have their own phase map and stay exactly as drawn.
    slashes = []
    for s in (-1, 1):
        for start, end, w, outer in ((.425, 1.511, .048, .555), (.638, 1.298, .017, .631)):
            slashes.append(([(s * x, y) for x, y in ((outer, start), (outer-.027, .91),
                                                       (.487 + outer-.555, end), (outer-.027+w, .91))], TWO))
    for shape, colour in slashes:
        ImageDraw.Draw(im).polygon([T_.pt(*p) for p in shape], fill=colour)
    save_mask(im)


def paint_nrm():
    """red and green: the rivets, shut lines and slots in the panels. Blue and alpha: the bands glow like a firefly, and the pulse runs through them to the tail (src/gfx/ribbons.ts): an arrow for every point, as long as the light is strong"""
    n = presswork(panelwork); s = n.width; on = []
    for b in BANDS: im = Image.new('RGB', (N, N)); banded(im, [b], (255, 255, 255), (0, 0, 0)); on.append(im.getchannel(0).resize((s, s), Image.LANCZOS))
    two = [Image.new('L', (s, s), 128) for _ in range(2)]
    for k, m in enumerate(on): [w.paste(round(128 + 127 * .62 * f(-k * 2 * math.pi / 5)), (0, 0), m) for w, f in zip(two, (math.cos, math.sin))]
    Image.merge('RGBA', (n.getchannel(0), n.getchannel(1), *two)).save(OUT + 'paint_nrm.webp', lossless=True, quality=60, method=6, exact=True)


def bottle(s):
    """round sticker: a green bottle, and a midge that thinks better of it"""
    q = 3; S = s * q; u = S / 100; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); ink = (28, 30, 34, 255); lime = (168, 214, 44, 255); pale = (250, 248, 238, 255); o = lambda x, y, a, b, **k: d.ellipse([(x - a) * u, (y - b) * u, (x + a) * u, (y + b) * u], **k)
    o(50, 50, 49, 49, fill=pale); o(50, 50, 46.5, 46.5, outline=ink, width=int(2.4 * u)); d.rounded_rectangle([24 * u, 34 * u, 44 * u, 72 * u], radius=5 * u, fill=lime); d.rectangle([30 * u, 25 * u, 38 * u, 35 * u], fill=lime); d.rounded_rectangle([28.5 * u, 19 * u, 39.5 * u, 26 * u], radius=2 * u, fill=ink); d.rectangle([24 * u, 45 * u, 44 * u, 62 * u], fill=pale); mid(im, fit(text_img('NO', 90, ink, XB), h=8 * u), 34 * u, 53.5 * u)
    for a, b, c, e in ((60, 32, 8, 5), (68, 29, 7, 4.5)): o(a, b, c, e, fill=(170, 196, 214, 255), outline=ink, width=int(1.1 * u))
    o(66, 44, 8.5, 5.5, fill=ink); o(76, 40, 4.6, 4.6, fill=ink); o(77.5, 38.5, 1.4, 1.4, fill=pale); d.line([79 * u, 42 * u, 86 * u, 47 * u], fill=ink, width=int(1.3 * u))
    for x in (60, 65, 70): d.line([x * u, 48 * u, (x - 2) * u, 55 * u, (x + 1) * u, 60 * u], fill=ink, width=int(1.1 * u), joint='curve')
    mid(im, fit(text_img('NO BITE', 120, ink, XB), w=52 * u), 50 * u, 80 * u); return im.resize((s, s), Image.LANCZOS)


def panelwork(im):
    # Quarter turns follow the removable wheel pods. Keep the vents by
    # the front outlets, clear of the player's stickers on the rear flanks.
    for s in (-1, 1):
        fasteners(im, T_, [(s * x, y) for x, y in ((.402, .78), (.407, 1.05), (.412, 1.31), (.416, 1.49))], .023)
    for ch in (R_, L_):
        fasteners(im, ch, [(a, .205) for a in (-.197, -.098, 0, .098, .197, .310, .445)])
        joint(im, ch, [(-.205, .277), (-.123, .281), (.232, .281), (.280, .380)], .004)
        louvres(im, ch, (.235, .426), .096, 4, .023, -.20)


def works_print(im):
    panelwork(im)
    # A live timing mark and a fan count beside the canopy.
    for ch in (R_, L_):
        ch.paste(im, text_img('THIMBLE', 120, (*LIME, 255), XBI, track=14), -.015, .622, w=.241)
        ch.paste(im, sign('2 FANS', 80, K, (*LIME, 255), CBI, .24), .236, .541, w=.115)
    T_.paste(im, text_img('MIDGE', 140, W, XBI, track=22), 0, 1.326, w=.395, rot=180)
    for s in (-1, 1):
        for k in range(4):
            coachline(im, T_, [(s * (.132 - .021*k), 1.396), (s * (.093 - .021*k), 1.451)],
                      .014, (*LIME, 255))
        B_.paste(im, sign('HIGH VOLTS', 90, K, (*AMBER, 255), CB, .20), s * .591, .687, w=.180)


def livery_decals():
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0)); d = ImageDraw.Draw(im); b = board(DOOR_WH, 'THE ISLAND LAP', 'WIND IT UP AND LET GO', LIME); f = board(NOSE_WH, 'THIMBLE', 'MIND THE MIDGE', LIME); pot = bottle(400)
    for ch in (R_, L_): ch.paste(im, b, *DOOR_AT, w=DOOR_WH[0]); ch.paste(im, pot, -.350, .585, w=.140, rot=-6 if ch is R_ else 6); ch.paste(im, sign('DECKCHAIR RADIO', 60, W, (24, 24, 27, 255), CBI), -.010, .2480, h=.034)
    T_.paste(im, f, *NOSE_AT, w=NOSE_WH[0], rot=180); B_.paste(im, text_img('MIDGE', 150, W, XBI, stroke=12, stroke_fill=K, track=90), 0, 1.1750, h=.074)      # the name stands on the flap of the wing, to be read from behind
    works_print(im)
    save_decals(im)


def number(): put_numbers(DOOR_AT, .270, .172, NOSE_AT, .300, .190)


ZERO, FULL = 190.0, -40.0                                                    # where the power needle stands with nothing and with everything; what flows back lies below it
def power(size=384):
    """a bar of blocks that grows round the dial: how much of the battery's strength is being used"""
    q = 4; S = size * q; im = Image.new('RGB', (S, S), (12, 13, 14)); d = ImageDraw.Draw(im); c = S / 2; R = S / 2; n = 20; at = lambda a, r: (c + math.cos(math.radians(a)) * r * R, c - math.sin(math.radians(a)) * r * R)
    def block(a0, a1, r0, r1, col): d.polygon([at(a0 + (a1 - a0) * k / 4, r1) for k in range(5)] + [at(a1 + (a0 - a1) * k / 4, r0) for k in range(5)], fill=col)
    for k in range(n): a = ZERO + (FULL - ZERO) * k / n; block(a - 1.2, a + (FULL - ZERO) / n + 1.2, .80 - .20 * k / n, .94, LIME if k < 14 else AMBER if k < 18 else RED_L)
    for k in range(4): a = ZERO + 4 + 12 * k; block(a + 1.2, a + 10.8, .80, .94, ICE)
    d.text((c - R * .40, c + R * .36), 'BACK', fill=ICE, font=font(CB, S * .058), anchor='mm'); d.text((c, c - R * .30), 'POWER', fill=(238, 240, 232), font=font(XBI, S * .092), anchor='mm'); d.polygon([(c + R * x, c + R * y) for x, y in ((.10, .22), (-.12, .50), (.0, .50), (-.08, .76), (.16, .42), (.03, .42))], fill=LIME); return im.resize((size, size), Image.LANCZOS)


def dash():
    P = CP; s = 1024; col = Image.new('RGB', (s, s), (20, 20, 22)); ink = (238, 240, 232); dark = (12, 13, 14); grey = (200, 200, 192); f = font(CB, 74)
    def at(im, box): col.paste(im.resize((box[2] - box[0], box[3] - box[1]), Image.LANCZOS), box[:2])
    col.paste(power(), (0, 0)); col.paste(P.face(384, 320, 20, 1, labels=['0', '', '40', '', '80', '', '120', '', '160', '', '200', '', '240', '', '280', '', '320'], unit='km/h', numsize=.105, ink=ink, ground=dark, fnt=P.CB, ring=False), (384, 0))
    im = Image.new('RGB', (1536, 768), dark); d = ImageDraw.Draw(im)       # stage clock
    for y, a, b, t in ((168, 'STAGE', 'km', '09.20'), (570, 'TIME', 'min', '1:44')): d.text((60, y - 50), a, fill=grey, font=f, anchor='lm'); d.text((60, y + 50), b, fill=grey, font=f, anchor='lm'); P.segments(d, 420, y - 108, 1040, 230, t, LIME, (30, 36, 18))
    d.line([50, 384, 1486, 384], fill=(50, 50, 54), width=6); at(im, (512, 512, 1024, 768)); im = Image.new('RGB', (1536, 192), dark); d = ImageDraw.Draw(im); [d.text((x, 96), t, fill=c, font=font(CB, 118), anchor='mm') for x, t, c in ((250, 'LEFT FAN', ICE), (768, 'BUZZ', LIME), (1286, 'RIGHT FAN', ICE))]; at(im, (0, 640, 512, 704))
    col.paste(P.engraved((384, 128), [('THIMBLE', .5, .40, .40, P.CB), ('MIDGE', .5, .76, .22, P.CS)], ground=(24, 25, 27), ink=LIME, holes=False), (0, 704))
    im = Image.new('RGB', (768, 256), (250, 248, 238)); d = ImageDraw.Draw(im); [d.rectangle([0, y, 767, y + 40], fill=(28, 30, 34)) for y in (0, 216)]; d.text((384, 128), 'NO BITE', fill=(28, 30, 34), font=font(XB, 150), anchor='mm'); at(im, (384, 768, 768, 896)); d = ImageDraw.Draw(col)
    for i, c in enumerate(((13, 13, 14), P.CREAM, (210, 30, 24), (250, 140, 40), (238, 238, 232), (92, 92, 96), (28, 28, 30), LIME)): d.rectangle([i * 64, 960, i * 64 + 63, 1023], fill=c)
    col.save(OUT + 'dash_col.webp', quality=90, method=6)


def interior(): TX.EXTRA['china'] = (168, 214, 44); TX.interior()              # the second plain colour is lime here


def materials_json():
    M = materials(); M['rim'].update(base=[.055, .058, .062], roughness=.34, note='dark blades'); M['caliper'].update(base=[.42, .72, .04], note='lime calipers'); M['cage'].update(base=[.86, .56, .14], roughness=.28, metallic=.30, clearcoat=.6, note='brass: the blades of the fans and the key'); M['paint']['textures']['normal'] = 'paint_nrm.webp'; M['membrane'] = dict(base=[.70, .86, .78], roughness=.16, metallic=.25, clearcoat=1.0, note='the wing of an insect at each end of the wing')
    turn = lambda deg: round(math.radians(deg), 6); M['needles'] = {'needle_rpm': dict(zero_angle=0.0, full_angle=turn(FULL - ZERO), zero_value=0, full_value=1, unit='power', axis='local Z'), 'needle_speed': dict(zero_angle=0.0, full_angle=turn(-270), zero_value=0, full_value=320, unit='km/h', axis='local Z')}; write_json(M, 'materials.json')


def shared(): borrow(('paint_nrm.jpg',))


paint_all(json=materials_json, shared=shared, number=number, mask=livery_mask, decals=livery_decals, paint_nrm=paint_nrm, plate=lambda: plate('1 B1T3'), interior=interior, dash=dash)
