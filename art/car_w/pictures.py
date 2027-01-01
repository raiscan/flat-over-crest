"""Paint every picture of the Ladybird (plain python3): python3 pictures.py [name ...]. Leave room for twelve spots on the roof, bonnet, wings and tail. The game adds them after a win.
Tyres, metal, overalls and leather are those of other cars; the rest is painted here with the brushes of ../rx/rxpaint.py."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); os.environ['FOC_CAR'] = HERE; sys.path[:0] = [HERE] + [os.path.join(HERE, '..', p) for p in ('rx', 'shell', 'cockpit', 'car_p')]
from rxpaint import *
DOOR_AT, DOOR_WH = (.085, .590), (.450, .306)
RED__, BLACK, CREAM_ = (212, 42, 34), (28, 26, 32), (255, 243, 176)


def livery_mask():
    """red, and black sills. The black round the smile is a piece of the skin (CHIN in ../rx_clay/ladybird.py)"""
    im = Image.new('RGB', (N, N), ONE)
    for ch in (R_, L_): ch.zone(im, ((-.75, .16), (.80, .345)), [([(-.8, .10), (.9, .10), (.9, .318), (-.8, .318)], TWO)], ONE)
    # The central split follows the chrome rib. Keep the rest of the bonnet,
    # the whole roof and both broad wings free for the race winner's spots.
    stripes = []
    for width, colour in ((.061, THREE), (.046, TWO), (.012, ONE)):
        stripes.append(([(-width, .798), (width, .798), (width*.65, 1.627), (-width*.65, 1.627)], colour))
    T_.zone(im, ((-.075,.77), (.075,1.67)), stripes, ONE)
    for ch in (L_, R_):
        ch.zone(im, ((-.791,.339), (.697,.448)),
                [([(-.775,.354), (.663,.354), (.668,.422), (-.744,.423)], TWO),
                 ([(-.737,.417), (.674,.417), (.678,.426), (-.732,.426)], THREE)], ONE)
    save_mask(im)


def bug(s, words=None):
    """round sticker: a ladybird from above, on its way"""
    q = 3; S = s * q; u = S / 100; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); o = lambda x, y, a, b, **k: d.ellipse([(x - a) * u, (y - b) * u, (x + a) * u, (y + b) * u], **k); k_ = (*BLACK, 255)
    o(50, 50, 49, 49, fill=(*CREAM_, 255)); o(50, 50, 46.5, 46.5, outline=k_, width=int(2.4 * u))
    for y in (42, 54, 66): d.line([20 * u, (y + 4) * u, 80 * u, (y - 2) * u], fill=k_, width=int(2.4 * u))
    o(50, 30, 13, 11, fill=k_); o(50, 53, 24, 26, fill=(*RED__, 255)); d.line([50 * u, 28 * u, 50 * u, 79 * u], fill=k_, width=int(2 * u)); [o(50 + sx * x, y, r, r, fill=k_) for sx in (-1, 1) for x, y, r in ((12, 44, 4.6), (14, 60, 4.4), (6, 70, 3.2))]; o(50, 36, 5, 5, fill=k_); [o(50 + sx * 6, 27, 2.6, 2.6, fill=(255, 255, 255, 255)) for sx in (-1, 1)]
    return im.resize((s, s), Image.LANCZOS)


def panelwork(im):
    for ch in (R_, L_):
        joint(im, ch, [(-.353, 1.00), (-.385, .310), (-.365, .285), (.395, .285),
                       (.420, .335), (.545, .480), (.545, .900), (.49, .990)])
        escutcheon(im, ch, -.245, .890, .155)
        # Air slots behind the side glass and a pair of bonnet catches.
        louvres(im, ch, (-.673, .840), .208, 5, .025, -.33)
        fasteners(im, ch, [(-.182, .327), (.210, .327)], .018)
    fasteners(im, T_, [(s*.183, 1.521) for s in (-1, 1)], .033)


def livery_decals():
    im = Image.new('RGBA', (N, N))
    door = race_boards(im, DOOR_WH, 'SMILE, IT IS SUNDAY', CREAM_)
    panelwork(im)
    signet = bug(360)
    for ch in (R_, L_):
        ch.paste(im, door, *DOOR_AT, w=DOOR_WH[0])
        ch.paste(im, text_img('LUCKY SEVEN GARAGE', 90, (*CREAM_, 255), CBI, track=6), .010, .385, h=.037)
        ch.paste(im, signet, -.541, .644, w=.191)
        ch.paste(im, text_img('FOLK', 90, (*CREAM_, 255), XBI, stroke=7, stroke_fill=K), .419, .640, w=.157)
    T_.paste(im, text_img('LADYBIRD', 150, (*CREAM_, 255), XB, stroke=8, stroke_fill=(*BLACK, 255), track=16), 0, -1.574, h=.057)
    save_decals(im)


def number(): put_numbers(DOOR_AT, .300, .188, (0, 0), .1, .1); J = json.load(open(OUT + 'number.json')); write_json([j for j in J if j['name'] != 'roof'], 'number.json')      # none on the roof, which belongs to the spots
def paint_nrm(): save_presswork(panelwork)
def cabin(): interior(RED__, BLACK, CREAM_, pillar=(238, 230, 204), cloth=((255, 243, 176), (44, 40, 44)), hide=(48, 44, 46), chalk=(250, 248, 240))
def board_(): dash(dial(384, 8, 7, BLACK, (255, 248, 214), 'FOLK', range(0, 9)), speedometer(200, 40, BLACK, (255, 248, 214)), (), ('FAN', 'LIGHT', 'WIPE', 'BEEP', 'FLY'), (('LADYBIRD', .38, .40), ('BUILT BY FOLK', .76, .17)), bug(256))
def table(): materials_of(8000, 200, rim=dict(base=[.90, .87, .74], roughness=.36, metallic=.10, clearcoat=.5, note='painted cream'), cage=dict(base=[.94, .90, .74], roughness=.42, clearcoat=.3))


paint_all(json=table, shared=borrow, number=number, mask=livery_mask, decals=livery_decals, paint_nrm=paint_nrm, interior=cabin, dash=board_)
