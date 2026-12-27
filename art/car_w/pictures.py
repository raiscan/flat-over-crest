"""Paint every picture of the Ladybird (plain python3): python3 pictures.py [name ...]. Its flanks, roof and bonnet stay empty, for the spots: they come into the paint later.
Tyres, metal, overalls and leather are those of other cars; the rest is painted here with the brushes of ../rx/rxpaint.py."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); os.environ['FOC_CAR'] = HERE; sys.path[:0] = [HERE] + [os.path.join(HERE, '..', p) for p in ('rx', 'shell', 'cockpit', 'car_p')]
from rxpaint import *
DOOR_AT, DOOR_WH = (.085, .590), (.450, .306)
RED__, BLACK, CREAM_ = (212, 42, 34), (28, 26, 32), (255, 243, 176)


def livery_mask():
    """red, black sills, and black where a ladybird has its head: below the bonnet, round the smile"""
    im = Image.new('RGB', (N, N), ONE)
    for ch in (R_, L_): ch.zone(im, ((-.75, .16), (.80, .345)), [([(-.8, .10), (.9, .10), (.9, .318), (-.8, .318)], TWO)], ONE)
    F_.zone(im, ((-.52, .20), (.52, .535)), [([(x, .500 - .02 * math.cos(x * 6)) for x in [k / 40 * .50 for k in range(-40, 41)]] + [(.50, .16), (-.50, .16)], TWO)], ONE); save_mask(im)


def bug(s, words=None):
    """round sticker: a ladybird from above, on its way"""
    q = 3; S = s * q; u = S / 100; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); o = lambda x, y, a, b, **k: d.ellipse([(x - a) * u, (y - b) * u, (x + a) * u, (y + b) * u], **k); k_ = (*BLACK, 255)
    o(50, 50, 49, 49, fill=(*CREAM_, 255)); o(50, 50, 46.5, 46.5, outline=k_, width=int(2.4 * u))
    for y in (42, 54, 66): d.line([20 * u, (y + 4) * u, 80 * u, (y - 2) * u], fill=k_, width=int(2.4 * u))
    o(50, 30, 13, 11, fill=k_); o(50, 53, 24, 26, fill=(*RED__, 255)); d.line([50 * u, 28 * u, 50 * u, 79 * u], fill=k_, width=int(2 * u)); [o(50 + sx * x, y, r, r, fill=k_) for sx in (-1, 1) for x, y, r in ((12, 44, 4.6), (14, 60, 4.4), (6, 70, 3.2))]; o(50, 36, 5, 5, fill=k_); [o(50 + sx * 6, 27, 2.6, 2.6, fill=(255, 255, 255, 255)) for sx in (-1, 1)]
    return im.resize((s, s), Image.LANCZOS)


def livery_decals():
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0)); door = board(DOOR_WH, 'RALLYCROSS', 'SMILE, IT IS SUNDAY', CREAM_)
    for ch in (R_, L_): ch.paste(im, door, *DOOR_AT, w=DOOR_WH[0]); ch.paste(im, text_img('LUCKY SEVEN GARAGE', 90, (*CREAM_, 255), CBI, track=6), .010, .305, h=.026)
    B_.paste(im, text_img('LADYBIRD', 150, (*CREAM_, 255), XB, stroke=8, stroke_fill=(*BLACK, 255), track=16), 0, .985, h=.058); save_decals(im)


def number(): put_numbers(DOOR_AT, .300, .188, (0, 0), .1, .1); J = json.load(open(OUT + 'number.json')); write_json([j for j in J if j['name'] != 'roof'], 'number.json')      # none on the roof, which belongs to the spots
def paint_nrm(): save_nrm(raised(), 'paint_nrm.jpg')
def cabin(): interior(RED__, BLACK, CREAM_, pillar=(238, 230, 204), cloth=((255, 243, 176), (44, 40, 44)), hide=(48, 44, 46), chalk=(250, 248, 240))
def board_(): dash(dial(384, 8, 7, BLACK, (255, 248, 214), 'FOLK', range(0, 9)), speedometer(200, 40, BLACK, (255, 248, 214)), (), ('FAN', 'LIGHT', 'WIPE', 'BEEP', 'FLY'), (('LADYBIRD', .38, .40), ('BUILT BY FOLK', .76, .17)), bug(256))
def table(): materials_of(8000, 200, rim=dict(base=[.90, .87, .74], roughness=.36, metallic=.10, clearcoat=.5, note='painted cream'), cage=dict(base=[.94, .90, .74], roughness=.42, clearcoat=.3))


paint_all(json=table, shared=borrow, number=number, mask=livery_mask, decals=livery_decals, paint_nrm=paint_nrm, interior=cabin, dash=board_)
