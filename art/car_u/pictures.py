"""Paint every picture of the Biscuit (plain python3): python3 pictures.py [name ...]. Tyres, metal, overalls and leather are those of other cars; the rest is painted here with the brushes of ../rx/rxpaint.py."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); os.environ['FOC_CAR'] = HERE; sys.path[:0] = [HERE] + [os.path.join(HERE, '..', p) for p in ('rx', 'shell', 'cockpit', 'car_p')]
from rxpaint import *
import design as D
DOOR_AT, DOOR_WH = (.000, .590), (.470, .320)                               # board on both doors, where the clay had it
ROOF_AT, ROOF_WH = (0, -.560), (.520, .364)
BROWN, CREAM_, DARK_ = (181, 84, 42), (255, 246, 230), (122, 74, 44)
GOLDEN, BAKED = (222, 172, 104), (176, 112, 52)


def lace(y0, y1, z, pitch=.070, high=.020, n=14):
    """the upper edge of the pale band along the sills: small bows side by side, like the paper lace in a tin of biscuits"""
    k = max(1, round((y1 - y0) / pitch)); p = (y1 - y0) / k; return [(y0 + p * (i + j / n), z + high * math.sin(math.pi * j / n)) for i in range(k) for j in range(n)] + [(y1, z)]


def livery_mask():
    """a tin of biscuits: brown, with a pale lid, a pale band with a lace edge along the foot, and a fine dark line over it"""
    im = Image.new('RGB', (N, N), ONE); top = lace(-1.56, 1.52, .296)
    for ch in (R_, L_): ch.zone(im, ((-1.58, .14), (1.54, .345)), [([(y, z + .011) for y, z in top] + [(1.52, .10), (-1.56, .10)], THREE), (top + [(1.52, .10), (-1.56, .10)], TWO)], ONE)
    for ch in (F_, B_): ch.zone(im, ((-.78, .14), (.78, .345)), [([(x, z + .011) for x, z in lace(-.77, .77, .296)] + [(.77, .10), (-.77, .10)], THREE), (lace(-.77, .77, .296) + [(.77, .10), (-.77, .10)], TWO)], ONE)
    rim = [(float(a), float(b)) for a, b in D.outline(D.C.RIM, (0, -.35), 200)]; T_.zone(im, ((-.66, -1.45), (.66, .52)), [([(a * 1.015, -.35 + (b + .35) * 1.01) for a, b in rim], TWO)], ONE)      # the lid, from above
    for ch in (R_, L_): ch.zone(im, ((-1.45, 1.200), (.52, 1.352)), [([(-1.5, 1.206), (.6, 1.206), (.6, 1.40), (-1.5, 1.40)], TWO)], ONE)
    for ch in (F_, B_): ch.zone(im, ((-.66, 1.200), (.66, 1.352)), [([(-.7, 1.206), (.7, 1.206), (.7, 1.40), (-.7, 1.40)], TWO)], ONE)
    # Twin cream flashes flank the leather straps. The baker's dark keyline
    # also returns just below the two side windows.
    bands = []
    for s in (-1, 1):
        for start, end, colour in ((.218, .283, THREE), (.225, .274, TWO)):
            bands.append(([(s*x, y) for x, y in ((start, .752), (end, .752), (end-.024, 1.37), (start-.024, 1.37))], colour))
    T_.zone(im, ((-.32, .72), (.32, 1.393)), bands, ONE)
    for ch in (L_, R_):
        ch.zone(im, ((-1.40,.732), (.586,.792)),
                [([(-1.34, .759), (.563, .759), (.56,.780), (-1.34,.780)], THREE),
                 ([(-1.34, .765), (.563, .765), (.56,.776), (-1.34,.776)], TWO)], ONE)
        # Paper lace is part of the tin's colour, leaving room to stick a
        # player's own designs over it. Punch the centre of each bow.
        d = ImageDraw.Draw(im)
        r = .006 * PPM
        for i in range(19):
            x, y = ch.pt(-.635 + .070*i, .284)
            d.ellipse((x-r, y-r, x+r, y+r), fill=THREE)
    save_mask(im)


def biscuit(s, words=None):
    """round, with a wavy edge, two rows of holes and one bite missing"""
    q = 3; S = s * q; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); u = S / 100; n = 26
    edge = lambda r: [((50 + (r + 2.2 * math.cos(n * t)) * math.cos(t)) * u, (50 + (r + 2.2 * math.cos(n * t)) * math.sin(t)) * u) for t in (k * math.tau / 720 for k in range(720))]
    d.polygon(edge(46), fill=(*BAKED, 255)); d.polygon(edge(43), fill=(*GOLDEN, 255)); [d.ellipse([(50 + 33 * math.cos(a) - 2) * u, (50 + 33 * math.sin(a) - 2) * u, (50 + 33 * math.cos(a) + 2) * u, (50 + 33 * math.sin(a) + 2) * u], fill=(*BAKED, 255)) for a in (k * math.tau / 14 for k in range(14))]
    if words: [mid(im, fit(text_img(t, 120, (92, 52, 22, 255), XB), w=w * u), 50 * u, y * u) for t, w, y in words]
    bite = Image.new('L', (S, S), 255); b = ImageDraw.Draw(bite); [b.ellipse([(x - r) * u, (y - r) * u, (x + r) * u, (y + r) * u], fill=0) for x, y, r in ((90, 12, 13), (78, 5, 10), (97, 27, 9))]; im.putalpha(ImageChops.multiply(im.getchannel('A'), bite)); return im.resize((s, s), Image.LANCZOS)


def panelwork(im):
    for ch in (R_, L_):
        joint(im, ch, [(-.338, 1.201), (-.338, .250)])
        joint(im, ch, [(.640, .250), (.690, .550), (.655, .800), (.518, .876)])
        escutcheon(im, ch, -.225, .800, .138)
        for y in (-1.015, 1.015):
            arch_screws(im, ch, y, .255, .316, (19, 161), 7)
        louvres(im, ch, (.476, .630), .175, 4, .024)
    joint(im, B_, [(-.403, .470), (-.423, .744), (-.404, .784), (-.368, .800),
                   (.368, .800), (.404, .784), (.423, .744), (.403, .470)])
    fasteners(im, F_, [(s * .322, z) for s in (-1, 1) for z in (.418, .583)])
    for s in (-1, 1):
        joint(im, T_, [(s * x, y) for x, y in ((.373, .662), (.364, .90), (.335, 1.240), (.325, 1.388))])


def tin_print(im):
    panelwork(im)
    cocoa = (88, 44, 25, 255)
    cream = (*CREAM_, 255)
    for ch in (R_, L_):
        ch.paste(im, text_img('TUPPENCE', 120, cream, XBI, stroke=7, stroke_fill=cocoa, track=10),
                 -.527, .458, w=.316)
        ch.paste(im, sign('TARN', 80, W, (168, 54, 33, 255), XBI, .23), 1.001, .683, w=.182)
    # A miniature of the tin lid between the two leather straps.
    T_.paste(im, biscuit(480, (('BEST', 37, 40), ('BISCUIT', 53, 57))), 0, 1.082, w=.248, rot=180)
    B_.paste(im, enamel('CRB  2D', (33, 26, 22, 255), cream), 0, .489, w=.319)
    B_.paste(im, sign('DUNK ME', 70, cocoa, cream), -.277, .476, w=.140)


def livery_decals():
    im = Image.new('RGBA', (N, N))
    door = race_boards(im, DOOR_WH, 'BEST BEFORE THE FINISH', (255, 206, 120), ROOF_AT, ROOF_WH)
    tin_print(im)
    snack = biscuit(420, (('CRUMB', 57, 41), ('& SONS', 49, 58)))
    for ch in (R_, L_):
        ch.paste(im, door, *DOOR_AT, w=DOOR_WH[0])
        ch.paste(im, snack, -.529, .641, w=.233, rot=-8 if ch is R_ else 8)
        ch.paste(im, text_img('DUNK ME', 90, (*CREAM_, 255), XBI), .440, .410, h=.034)
    B_.paste(im, text_img('BISCUIT', 150, (*CREAM_, 255), XB, stroke=8, stroke_fill=(*DARK_, 255), track=20), 0, .640, h=.082)
    B_.paste(im, sign('TUPPENCE', 60, W, (24, 24, 27, 255), CBI), .282, .476, w=.166)
    save_decals(im)


def number(): numbers_of(DOOR_AT, .316, .198, ROOF_AT, .400, .252)
def paint_nrm(): save_presswork(panelwork)
def cabin(): interior(BROWN, CREAM_, DARK_, pillar=(226, 216, 196), cloth=((230, 190, 120), (74, 50, 38)), hide=(150, 96, 56), card=(222, 172, 104))


def small_dial(words, colours=((64, 120, 190), (214, 40, 30)), size=256):
    """cold to hot"""
    q = 4; S = size * q; im = Image.new('RGB', (S, S), (250, 244, 228)); d = ImageDraw.Draw(im); c = S / 2; R = S / 2; at = lambda a, r: (c + math.cos(math.radians(a)) * r * R, c - math.sin(math.radians(a)) * r * R)
    for a0, a1, col in ((150, 215, colours[0]), (-35, 30, colours[1])): d.arc([c - R * .92, c - R * .92, c + R * .92, c + R * .92], -a1, -a0, fill=col, width=int(R * .14))
    for k in range(9): a = 215 - 250 * k / 8; d.line([*at(a, .92), *at(a, .74)], fill=(40, 30, 24), width=int(R * .03))
    d.text((c, c + R * .42), words, fill=(40, 30, 24), font=font(XB, S * .110), anchor='mm'); return im.resize((size, size), Image.LANCZOS)


def board_(): dash(dial(384, 9, 7.5, (48, 32, 24), (250, 244, 228), 'TUPPENCE'), speedometer(200, 40, (48, 32, 24), (250, 244, 228)), (small_dial('TEA'),), ('FAN', 'LIGHT', 'WIPE', 'HOOT', 'CRUMB'), (('BISCUIT', .38, .44), ('BAKED BY TUPPENCE', .76, .17)), biscuit(256))
def table(): materials_of(9000, 200, rim=dict(base=[.86, .80, .68], roughness=.38, metallic=.10, clearcoat=.5, note='painted cream'), cage=dict(base=[.90, .86, .76], roughness=.42, clearcoat=.3))


paint_all(json=table, shared=borrow, number=number, mask=livery_mask, decals=livery_decals, paint_nrm=paint_nrm, interior=cabin, dash=board_)
