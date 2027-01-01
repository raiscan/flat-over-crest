"""Paint every picture of the Cricket (plain python3): python3 pictures.py [name ...]. Tyres, metal, overalls and leather are those of other cars; the rest is painted here with the brushes of ../rx/rxpaint.py."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); os.environ['FOC_CAR'] = HERE; sys.path[:0] = [HERE] + [os.path.join(HERE, '..', p) for p in ('rx', 'shell', 'cockpit', 'car_p')]
from rxpaint import *
DOOR_AT, DOOR_WH = (-.080, .385), (.350, .238)
ROOF_AT, ROOF_WH = (0, -.120), (.420, .294)
GRASS, ORANGE_, LILAC = (58, 138, 44), (255, 122, 26), (201, 198, 208)
INKY = (24, 34, 24)


def livery_mask():
    """green, with a bright band that runs over the nose and on along the side plates"""
    im = Image.new('RGB', (N, N), ONE); T_.zone(im, ((-.12, .33), (.12, 1.34)), [([(-.105, .30), (.105, .30), (.045, 1.36), (-.045, 1.36)], THREE), ([(-.085, .30), (.085, .30), (.030, 1.36), (-.030, 1.36)], TWO)], ONE)
    for ch in (R_, L_): ch.zone(im, ((-.32, .18), (.58, .73)), [([(.140, .10), (.250, .10), (.420, .80), (.310, .80)], TWO), ([(.270, .10), (.300, .10), (.470, .80), (.440, .80)], THREE)], ONE)
    F_.zone(im, ((-.12, .20), (.12, .60)), [([(-.030, .36), (.030, .36), (.060, .60), (-.060, .60)], TWO)], ONE); B_.zone(im, ((-.22, .40), (.22, .51)), [([(-.3, .35), (.3, .35), (.3, .55), (-.3, .55)], TWO)], ONE)
    # Four cuts in the end of each ribbon echo the short slats on the nose.
    for ch in (L_, R_):
        d = ImageDraw.Draw(im)
        for i in range(4):
            z = .242 + .062*i
            x = .140 + .242*(z-.10)
            d.polygon([ch.pt(x+a, z+b) for a, b in ((0,0), (.066,.019), (.073,.042), (.005,.020))], fill=ONE)
    # The bright blade down the back of an insect runs onto the little roof.
    # Keep a clear box for the number sitting between the two outside edges.
    for s in (-1, 1):
        T_.zone(im, ((s*.220,-.435), (s*.317,.19)),
                [([(s*x,y) for x,y in ((.225,-.42), (.283,-.42), (.274,.171), (.251,.171))], TWO)], ONE)
    save_mask(im)


def hop(s):
    """round sticker: a cricket in mid-jump"""
    q = 3; S = s * q; u = S / 100; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); P = lambda p: [(x * u, y * u) for x, y in p]; o = lambda x, y, a, b, **k: d.ellipse([(x - a) * u, (y - b) * u, (x + a) * u, (y + b) * u], **k); g = (*GRASS, 255); k_ = (*INKY, 255)
    o(50, 50, 49, 49, fill=(250, 246, 226, 255)); o(50, 50, 46.5, 46.5, outline=(*ORANGE_, 255), width=int(2.6 * u)); body_ = Image.new('RGBA', (S, S), (0, 0, 0, 0)); e = ImageDraw.Draw(body_); e.ellipse([24 * u, 42 * u, 70 * u, 57 * u], fill=g); e.ellipse([62 * u, 40 * u, 78 * u, 57 * u], fill=g); e.ellipse([70 * u, 44 * u, 74 * u, 48 * u], fill=k_)
    e.line(P([(38, 50), (27, 27), (17, 62)]), fill=k_, width=int(4.6 * u), joint='curve'); e.line(P([(56, 54), (60, 66)]), fill=k_, width=int(2.6 * u)); e.line(P([(64, 54), (70, 64)]), fill=k_, width=int(2.6 * u)); e.line(P(TX.spline([(74, 42), (80, 30), (72, 22)])), fill=k_, width=int(1.6 * u)); im.alpha_composite(body_.rotate(18, center=(S / 2, S / 2), resample=Image.BICUBIC)); return im.resize((s, s), Image.LANCZOS)


def panelwork(im):
    for ch in (R_, L_):
        fasteners(im, ch, [(-.272, .224), (-.271, .548), (.054, .526),
                           (.480, .640), (.515, .255), (.082, .225)], .021)
    # The side of the buggy has room for just one big sticker. Put the
    # cooling slots either side of the nose stripe instead.
    for s in (-1, 1):
        louvres(im, T_, (s * .136, .777), .080, 3, .024)
    fasteners(im, T_, [(s*x, y) for s in (-1, 1) for x,y in ((.224, .123), (.228, -.366), (.170, .672), (.149, .584))], .020)


def livery_decals():
    im = Image.new('RGBA', (N, N))
    door = race_boards(im, DOOR_WH, 'HOP ALONG', (255, 200, 140), ROOF_AT, ROOF_WH)
    jump = hop(380)
    panelwork(im)
    for ch in (R_, L_):
        ch.paste(im, door, *DOOR_AT, w=DOOR_WH[0])
        ch.paste(im, jump, .472, .569, w=.110)
        ch.paste(im, text_img('TWIGG', 100, W, XBI, stroke=9, stroke_fill=(*INKY, 255), track=12),
                 -.091, .528, w=.151)
        ch.paste(im, sign('TARN', 70, W, RED, XBI, .22), .698, .480, w=.148)
    B_.paste(im, text_img('CRICKET', 150, W, XB, stroke=10, stroke_fill=K, track=20), 0, .455, w=.331)
    T_.paste(im, text_img('TWIGG', 90, W, XBI, stroke=9, stroke_fill=K, track=12), 0, .640, w=.302, rot=180)
    T_.paste(im, jump, 0, .818, w=.132, rot=180)
    save_decals(im)


def number(): numbers_of(DOOR_AT, .228, .143, ROOF_AT, .320, .202)
def paint_nrm(): save_presswork(panelwork)
def cabin(): interior(GRASS, ORANGE_, LILAC, cloth=((255, 122, 26), (46, 50, 46)), hide=(52, 50, 50))
def board_(): dash(dial(384, 15, 13, INKY, (248, 248, 240), 'TWIGG', range(0, 16)), speedometer(200, 40, INKY, (248, 248, 240)), (), ('A', 'B', 'C'), (('CRICKET', .38, .42), ('ONE SEAT, NO ROOF TO SPEAK OF', .76, .13)), hop(256))
def table(): materials_of(15000, 200, rim=dict(base=[.90, .42, .10], roughness=.36, metallic=.10, clearcoat=.5, note='painted orange'))


paint_all(json=table, shared=borrow, number=number, mask=livery_mask, decals=livery_decals, paint_nrm=paint_nrm, interior=cabin, dash=board_)
