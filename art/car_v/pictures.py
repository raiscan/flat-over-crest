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
    F_.zone(im, ((-.74, .27), (.74, .620)), [band(.10, .5325, TWO, -.8, .8), band(.5435, .5595, THREE, -.8, .8)], ONE); B_.zone(im, ((-.74, .60), (.74, .860)), [band(.55, .806, TWO, -.8, .8), band(.820, .836, THREE, -.8, .8)], ONE); save_mask(im)


def root(s, words=None):
    """round sticker: a turnip that looks pleased with itself"""
    q = 3; S = s * q; u = S / 100; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); P = lambda p: [(x * u, y * u) for x, y in p]; o = lambda x, y, a, b, **k: d.ellipse([(x - a) * u, (y - b) * u, (x + a) * u, (y + b) * u], **k)
    o(50, 50, 49, 49, fill=(250, 246, 226, 255)); o(50, 50, 45.5, 45.5, fill=(*SKY, 255))
    for a in (-34, -12, 12, 34): t = math.radians(a); d.polygon(P([(50, 36), (50 + 9 * math.sin(t) - 5, 22), (50 + 24 * math.sin(t), 40 - 27 * math.cos(t)), (50 + 11 * math.sin(t) + 5, 24)]), fill=(*GREEN_, 255))
    o(50, 50, 22, 18, fill=(248, 244, 236, 255)); d.chord([28 * u, 32 * u, 72 * u, 68 * u], 188, 352, fill=(*PLUM, 255)); d.polygon(P([(42, 65), (58, 65), (51, 82), (53, 88), (49, 82)]), fill=(248, 244, 236, 255)); [o(x, 52, 2.4, 3.2, fill=(*INKY, 255)) for x in (43, 57)]; d.arc([43 * u, 50 * u, 57 * u, 62 * u], 20, 160, fill=(*INKY, 255), width=int(1.8 * u))
    if words: mid(im, fit(text_img(words, 120, (*INKY, 255), XB), w=34 * u), 28 * u, 78 * u)
    return im.resize((s, s), Image.LANCZOS)


def livery_decals():
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0)); door = board(DOOR_WH, 'RALLYCROSS', 'MIND THE TURNIPS', (214, 160, 204)); w, h = int(ROOF_WH[0] * PPM), int(ROOF_WH[1] * PPM); top = Image.new('RGBA', (w, h), (0, 0, 0, 0)); ImageDraw.Draw(top).rounded_rectangle([0, 0, w - 1, h - 1], radius=16, fill=(248, 248, 245, 255), outline=K, width=5); T_.paste(im, top, *ROOF_AT); face = root(400)
    for ch in (R_, L_): ch.paste(im, door, *DOOR_AT, w=DOOR_WH[0]); ch.paste(im, face, -.500, .862, w=.150); ch.paste(im, text_img('HONEST ROOTS', 90, (*INKY, 255), XBI), -1.035, .855, h=.046)
    B_.paste(im, text_img('TURNIP', 150, W, XB, track=24), 0, .742, h=.078); F_.paste(im, text_img('KITAMI', 90, (*INKY, 255), XB, track=30), 0, .650, h=.036); save_decals(im)


def number(): numbers_of(DOOR_AT, .270, .164, ROOF_AT, .400, .252)
def paint_nrm(): save_nrm(raised(), 'paint_nrm.jpg')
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
