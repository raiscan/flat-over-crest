"""Paint every picture of the Turnip (plain python3): python3 pictures.py [name ...]. Tyres, metal, overalls and leather are those of other cars; the rest is painted here with the brushes of ../rx/rxpaint.py."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); os.environ['FOC_CAR'] = HERE; sys.path[:0] = [HERE] + [os.path.join(HERE, '..', p) for p in ('rx', 'shell', 'cockpit', 'car_p')]
from rxpaint import *
DOOR_AT, DOOR_WH = (.560, .765), (.430, .262)
ROOF_AT, ROOF_WH = (0, .720), (.520, .364)
MILK, SKY, PLUM = (253, 253, 251), (90, 160, 200), (166, 75, 143)
GREEN_, INKY = (74, 128, 62), (34, 40, 48)


def livery_mask():
    """white as a farm truck, blue from the bumper to the lamps, a plum line over it, and the same two along the bed"""
    im = Image.new('RGB', (N, N), ONE); band = lambda z0, z1, c, a=-1.80, b=1.70: ([(a, z0), (b, z0), (b, z1), (a, z1)], c)
    for ch in (R_, L_): ch.zone(im, ((-1.75, .27), (1.63, .960)), [band(.10, .5325, TWO, .05), band(.5435, .5595, THREE, .05), band(.60, .735, TWO, b=.17), band(.750, .767, THREE, b=.17)], ONE)
    F_.zone(im, ((-.74, .27), (.74, .620)), [band(.10, .5325, TWO, -.8, .8), band(.5435, .5595, THREE, -.8, .8)], ONE); B_.zone(im, ((-.74, .60), (.74, .860)), [band(.55, .806, TWO, -.8, .8), band(.820, .836, THREE, -.8, .8)], ONE)
    # Small rising stripes at the ends of the cargo boards. The middle
    # stays flat for the grower's name, even on a truck in custom colours.
    for ch in (R_, L_):
        for a in (-1.628, -.118):
            ch.zone(im, ((a, .778), (a+.195, .951)),
                    [([(a+x,.779), (a+x+.048,.779), (a+x+.114,.951), (a+x+.066,.951)], c)
                     for x, c in ((0,TWO), (.066,THREE))], ONE)
    save_mask(im)


def root(s, words=None):
    """round sticker: a turnip that looks pleased with itself"""
    q = 3; S = s * q; u = S / 100; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); P = lambda p: [(x * u, y * u) for x, y in p]; o = lambda x, y, a, b, **k: d.ellipse([(x - a) * u, (y - b) * u, (x + a) * u, (y + b) * u], **k)
    o(50, 50, 49, 49, fill=(250, 246, 226, 255)); o(50, 50, 45.5, 45.5, fill=(*SKY, 255))
    for a in (-34, -12, 12, 34): t = math.radians(a); d.polygon(P([(50, 36), (50 + 9 * math.sin(t) - 5, 22), (50 + 24 * math.sin(t), 40 - 27 * math.cos(t)), (50 + 11 * math.sin(t) + 5, 24)]), fill=(*GREEN_, 255))
    o(50, 50, 22, 18, fill=(248, 244, 236, 255)); d.chord([28 * u, 32 * u, 72 * u, 68 * u], 188, 352, fill=(*PLUM, 255)); d.polygon(P([(42, 65), (58, 65), (51, 82), (53, 88), (49, 82)]), fill=(248, 244, 236, 255)); [o(x, 52, 2.4, 3.2, fill=(*INKY, 255)) for x in (43, 57)]; d.arc([43 * u, 50 * u, 57 * u, 62 * u], 20, 160, fill=(*INKY, 255), width=int(1.8 * u))
    if words: mid(im, fit(text_img(words, 120, (*INKY, 255), XB), w=34 * u), 28 * u, 78 * u)
    return im.resize((s, s), Image.LANCZOS)


def panelwork(im):
    for ch in (R_, L_):
        joint(im, ch, [(.290, 1.540), (.290, .534)])
        # A shallow fold in the cab, above the arch, catches the light
        # without adding another line of ink beneath the shark wrap.
        if im.mode == 'L':
            joint(im, ch, [(1.385, .730), (1.385, .980), (1.13, 1.59)], .004)
        escutcheon(im, ch, .385, .938)
        fasteners(im, ch, [(y, z) for y in (-1.615, -.110) for z in (.795, .915)], .019)
        louvres(im, ch, (1.099, .804), .250, 4)
    # Pressed panel between the lights and two groups of slots in the apron.
    for s in (-1, 1):
        louvres(im, F_, (s * .181, .758), .140, 3, .024)
        fasteners(im, F_, [(s * .612, .614), (s * .612, .815)], .013)
        fasteners(im, B_, [(s * x, z) for x in (.396, .610) for z in (.717, .878)], .022)


def market_print(im):
    ink = (*INKY, 255)
    # The farm grade sits beside the builder's plate, leaving the end
    # of the cargo board clear for a player's sticker.
    for ch in (R_, L_):
        ch.paste(im, enamel('A1', (*PLUM, 255), W, XB), .899, .920, w=.128)
        ch.paste(im, sign('KITAMI', 100, W, (33, 60, 91, 255), CBI, .19), 1.101, .909, w=.159)
    for s in (-1, 1):
        for k in range(3):
            x = (.403 + k*.079) * s
            coachline(im, B_, [(x-.020*s, .719), (x+.020*s, .788)], .043, (190, 43, 40, 255))
        F_.paste(im, sign('TARN', 90, W, (45, 65, 87, 255), CBI, .20), .443*s, .466, w=.167)
    F_.paste(im, root(380), 0, .761, w=.146)
    B_.paste(im, text_img('HONEST ROOTS', 100, ink, CBI, track=6), 0, .875, w=.376)


def livery_decals():
    im = Image.new('RGBA', (N, N))
    door = race_boards(im, DOOR_WH, 'MIND THE TURNIPS', (214, 160, 204), ROOF_AT, ROOF_WH)
    face = root(400)
    panelwork(im)
    market_print(im)
    for ch in (R_, L_):
        ch.paste(im, door, *DOOR_AT, w=DOOR_WH[0])
        ch.paste(im, face, -.466, .859, w=.164)
        ch.paste(im, text_img('HONEST ROOTS', 110, (*INKY, 255), XBI, track=6), -.934, .858, w=.660)
    B_.paste(im, text_img('TURNIP', 150, W, XB, track=24), 0, .742, h=.078)
    F_.paste(im, text_img('KITAMI', 110, (*INKY, 255), XB, track=36), 0, .645, w=.359)
    save_decals(im)


def number(): numbers_of(DOOR_AT, .270, .164, ROOF_AT, .400, .252)
def paint_nrm(): save_presswork(panelwork)
def cabin(): interior(MILK, SKY, PLUM, pillar=(222, 224, 222), cloth=((166, 75, 143), (58, 62, 70)), hide=(60, 58, 60), cream=(244, 238, 224), green=(66, 116, 48))


def scale(size=256):
    """how much is on the back"""
    q = 4; S = size * q; im = Image.new('RGB', (S, S), (250, 250, 246)); d = ImageDraw.Draw(im); c = S / 2; R = S / 2; at = lambda a, r: (c + math.cos(math.radians(a)) * r * R, c - math.sin(math.radians(a)) * r * R)
    for k in range(13): a = 215 - 250 * k / 12; d.line([*at(a, .92), *at(a, .70 if k % 3 == 0 else .82)], fill=INKY, width=int(R * .03))
    for k, t in enumerate('0 5 10 15 20'.split()): d.text(at(215 - 62.5 * k, .52), t, fill=INKY, font=font(XB, S * .085), anchor='mm')
    d.text((c, c + R * .62), 'TURNIPS', fill=PLUM, font=font(XB, S * .080), anchor='mm'); return im.resize((size, size), Image.LANCZOS)


def board_(): dash(dial(384, 10, 9, INKY, (250, 250, 246), 'KITAMI', range(0, 11), mark=PLUM), speedometer(160, 40, INKY, (250, 250, 246)), (scale(),), ('FAN', 'LIGHT', 'WIPE', 'BEEP', 'HOE'), (('TURNIP', .38, .44), ('GROWN BY KITAMI', .76, .17)), root(256))
def table(): materials_of(10000, 160, rim=dict(base=[.80, .81, .82], roughness=.36, metallic=.20, clearcoat=.4, note='painted silver'), cage=dict(base=[.36, .60, .74], roughness=.42, clearcoat=.3))


paint_all(json=table, shared=borrow, number=number, mask=livery_mask, decals=livery_decals, paint_nrm=paint_nrm, interior=cabin, dash=board_)
