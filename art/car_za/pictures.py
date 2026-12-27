"""Paint every picture of the Moonster (plain python3): python3 pictures.py [name ...]. Tyres, metal, overalls and leather are those of other cars; the rest is painted here with the brushes of ../rx/rxpaint.py."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); os.environ['FOC_CAR'] = HERE; sys.path[:0] = [HERE] + [os.path.join(HERE, '..', p) for p in ('rx', 'shell', 'cockpit', 'car_p')]
from rxpaint import *
DOOR_AT, DOOR_WH = (-.030, 1.690), (.430, .292)
ROOF_AT, ROOF_WH = (0, -.190), (.480, .336)
MILK, INKY, STRAW = (251, 248, 240), (28, 26, 32), (242, 181, 29)


def patch(cx, cy, r, seed, long=1.0, n=60):
    """a cow's spot: round, but not very"""
    q = random.Random(seed); w = [(k, q.uniform(-.16, .16) / k ** .6, q.uniform(0, 6.28)) for k in (1, 2, 3, 4)]; return [(cx + long * r * (1 + sum(a * math.sin(k * t + p) for k, a, p in w)) * math.cos(t), cy + r * (1 + sum(a * math.sin(k * t + p) for k, a, p in w)) * math.sin(t)) for t in (i * math.tau / n for i in range(n))]


def livery_mask():
    """a cow: white, with large black spots that keep clear of the boards and the name"""
    im = Image.new('RGB', (N, N), ONE); side = [(1.52, 1.72, .165, 3, 1.5), (.72, 1.82, .150, 5, 1.2), (.38, 1.52, .085, 8, 1.3), (-.40, 2.36, .150, 12, 1.4), (-.46, 1.55, .080, 14, 1.0), (-1.02, 1.80, .110, 17, 1.7), (-1.62, 1.72, .150, 21, 1.4)]
    for i, ch in enumerate((R_, L_)): ch.zone(im, ((-2.05, 1.36), (2.05, 2.58)), [(patch(y + .06 * i, z, r, s + 40 * i, l), TWO) for y, z, r, s, l in side], ONE)
    T_.zone(im, ((-.86, -2.05), (.86, 2.05)), [(patch(x, y, r, s, 1.0), TWO) for x, y, r, s in ((.60, 1.52, .200, 31), (-.62, 1.20, .190, 33), (.40, .42, .120, 35), (-.36, .02, .150, 37), (.36, -.36, .130, 39), (-.60, -1.35, .170, 41), (.62, -1.60, .180, 43), (.05, 1.86, .080, 45))], ONE)
    B_.zone(im, ((-.60, 1.38), (.60, 1.90)), [(patch(-.42, 1.50, .110, 51), TWO), (patch(.46, 1.82, .100, 53), TWO)], ONE); save_mask(im)


def cow(s):
    """round sticker: her face"""
    q = 3; S = s * q; u = S / 100; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); o = lambda x, y, a, b, **k: d.ellipse([(x - a) * u, (y - b) * u, (x + a) * u, (y + b) * u], **k); k_ = (*INKY, 255)
    o(50, 50, 49, 49, fill=(*STRAW, 255)); o(50, 50, 46.5, 46.5, outline=k_, width=int(2.4 * u)); [d.arc([(50 + s_ * 20 - 13) * u, 10 * u, (50 + s_ * 20 + 13) * u, 38 * u], *((20, 150) if s_ > 0 else (30, 160)), fill=(250, 244, 226, 255), width=int(5 * u)) for s_ in (-1, 1)]; [o(50 + s_ * 28, 41, 10, 5.5, fill=k_) for s_ in (-1, 1)]
    o(50, 49, 20, 24, fill=(*MILK, 255)); d.chord([48 * u, 26 * u, 72 * u, 56 * u], 230, 60, fill=k_); [o(x, 45, 3.6, 4.4, fill=c) for x, c in ((42, k_), (58, (*MILK, 255)))]; o(58, 45.5, 2.0, 2.6, fill=k_); o(50, 67, 18, 11, fill=(232, 138, 140, 255)); [o(x, 66, 2.8, 3.6, fill=(120, 50, 56, 255)) for x in (43, 57)]; return im.resize((s, s), Image.LANCZOS)


def livery_decals():
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0)); door = board(DOOR_WH, 'RALLYCROSS', 'OVER THE MOON', STRAW); w, h = int(ROOF_WH[0] * PPM), int(ROOF_WH[1] * PPM); top = Image.new('RGBA', (w, h), (0, 0, 0, 0)); ImageDraw.Draw(top).rounded_rectangle([0, 0, w - 1, h - 1], radius=16, fill=(248, 248, 245, 255), outline=K, width=5); T_.paste(im, top, *ROOF_AT); face = cow(420)
    for ch in (R_, L_): ch.paste(im, door, *DOOR_AT, w=DOOR_WH[0]); ch.paste(im, face, -.760, 1.660, w=.170)
    B_.paste(im, text_img('MOON', 150, (*INKY, 255), XB, track=16), -.250, 1.660, h=.105); B_.paste(im, text_img('STER', 150, (*INKY, 255), XB, track=16), .270, 1.660, h=.105); save_decals(im)      # her tail hangs between the halves


def number(): numbers_of(DOOR_AT, .280, .176, ROOF_AT, .370, .232)
def paint_nrm(): save_nrm(raised(), 'paint_nrm.jpg')
def cabin(): interior(MILK, INKY, STRAW, pillar=(196, 44, 36), cloth=((250, 246, 236), (36, 34, 38)), hide=(60, 44, 36), cream=(244, 234, 208), amber=(232, 138, 140))      # amber: the pink of her nose
def board_(): dash(dial(384, 7, 6, INKY, (252, 248, 236), 'LAMBKIN', range(0, 8)), speedometer(160, 40, INKY, (252, 248, 236)), (), ('FAN', 'LIGHT', 'WIPE', 'MOO', 'FIRE'), (('MOONSTER', .38, .40), ('RAISED BY LAMBKIN', .76, .17)), cow(256))
def table(): materials_of(7000, 160, rim=dict(base=[.62, .05, .035], roughness=.34, metallic=.10, clearcoat=.6, note='painted red, like those of the tractor'), cage=dict(base=[.90, .88, .82], roughness=.42, clearcoat=.3))


paint_all(json=table, shared=borrow, number=number, mask=livery_mask, decals=livery_decals, paint_nrm=paint_nrm, interior=cabin, dash=board_)
