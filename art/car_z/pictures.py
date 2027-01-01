"""Paint every picture of the Cabbage (plain python3): python3 pictures.py [name ...]. Tyres, metal, overalls and leather are those of other cars; the rest is painted here with the brushes of ../rx/rxpaint.py."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); os.environ['FOC_CAR'] = HERE; sys.path[:0] = [HERE] + [os.path.join(HERE, '..', p) for p in ('rx', 'shell', 'cockpit', 'car_p')]
from rxpaint import *
DOOR_AT, DOOR_WH = (.255, .665), (.490, .333)
ROOF_AT, ROOF_WH = (0, -.720), (.540, .378)
LEAF, DEEP, LAMP = (63, 143, 70), (47, 114, 54), (255, 176, 31)
PALE, INKY = (226, 240, 200), (22, 38, 24)


def livery_mask():
    """two greens like the inside and the outside of a leaf, with a thin line of lamplight between them that swings up over the wings"""
    im = Image.new('RGB', (N, N), ONE); ys = [-2.42 + k * 4.62 / 90 for k in range(91)]; line = lambda y: .560 + .055 * math.sin((y + .30) * 1.9)
    for ch in (R_, L_): ch.zone(im, ((-2.40, .20), (2.18, .700)), [([(y, line(y) + .026) for y in ys] + [(ys[-1], .1), (ys[0], .1)], THREE), ([(y, line(y) + .012) for y in ys] + [(ys[-1], .1), (ys[0], .1)], TWO)], ONE)
    for ch, y in ((F_, 2.1), (B_, -2.3)): ch.zone(im, ((-.86, .20), (.86, .640)), [([(-.9, line(y) + .026), (.9, line(y) + .026), (.9, .1), (-.9, .1)], THREE), ([(-.9, line(y) + .012), (.9, line(y) + .012), (.9, .1), (-.9, .1)], TWO)], ONE)
    save_mask(im)


def head(s, words=None):
    """round sticker: a cabbage, seen from above, leaf round leaf"""
    q = 3; S = s * q; u = S / 100; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); d.ellipse([u, u, 99 * u, 99 * u], fill=(*LAMP, 255)); d.ellipse([3.5 * u, 3.5 * u, 96.5 * u, 96.5 * u], outline=(*INKY, 255), width=int(2.2 * u))
    def leaf(a, r, w, c): return d.polygon([((50 + (r * .45 * math.cos(a) + w * (1 + .07 * math.sin(7 * t + a * 3)) * math.cos(t))) * u, (50 + (r * .45 * math.sin(a) + w * (1 + .07 * math.sin(7 * t + a * 3)) * math.sin(t))) * u) for t in (k * math.tau / 80 for k in range(80))], fill=(*c, 255), outline=(*INKY, 255))
    for ring, (n, r, w, c) in enumerate(((5, 42, 21, DEEP), (4, 28, 18, LEAF), (3, 15, 14, (122, 184, 98)), (1, 0, 11, PALE))): [leaf(math.tau * k / n + ring * .7, r, w, c) for k in range(n)]
    for a in (.3, 1.9, 3.4, 5.0): d.line([(50 * u, 50 * u), ((50 + 26 * math.cos(a)) * u, (50 + 26 * math.sin(a)) * u)], fill=(*PALE, 255), width=int(1.4 * u))
    return im.resize((s, s), Image.LANCZOS)


def livery_decals():
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0)); door = board(DOOR_WH, 'RALLYCROSS', 'KEEP THE CHANGE', LAMP); w, h = int(ROOF_WH[0] * PPM), int(ROOF_WH[1] * PPM); top = Image.new('RGBA', (w, h), (0, 0, 0, 0)); ImageDraw.Draw(top).rounded_rectangle([0, 0, w - 1, h - 1], radius=16, fill=(248, 248, 245, 255), outline=K, width=5); T_.paste(im, top, *ROOF_AT); veg = head(420)
    for ch in (R_, L_): ch.paste(im, door, *DOOR_AT, w=DOOR_WH[0]); ch.paste(im, veg, -.690, .780, w=.215); ch.paste(im, text_img('GREENS ON WHEELS', 90, (*PALE, 255), CBI, track=6), -.700, .420, h=.040)
    B_.paste(im, text_img('CABBAGE', 150, (*PALE, 255), XB, stroke=8, stroke_fill=(*INKY, 255), track=18), 0, .735, h=.088); save_decals(im)


def number(): numbers_of(DOOR_AT, .330, .206, ROOF_AT, .420, .264)
def paint_nrm(): save_nrm(raised(), 'paint_nrm.jpg')
def cabin(): interior(LEAF, DEEP, LAMP, pillar=(206, 208, 186), cloth=((255, 176, 31), (44, 58, 42)), hide=(92, 58, 36), wood=(126, 78, 42), green=(58, 112, 52))


def meter():
    im = Image.new('RGB', (1536, 768), (18, 20, 18)); d = ImageDraw.Draw(im); f = font(CB, 84); d.text((70, 110), 'FARE', fill=(210, 210, 196), font=f, anchor='lm'); CP.segments(d, 470, 40, 990, 270, '12.80', (255, 150, 40), (40, 28, 14)); d.line([50, 372, 1486, 372], fill=(60, 64, 56), width=6)
    for k, (t, on) in enumerate((('FOR HIRE', 0), ('IN A HURRY', 1), ('LOST', 0))): d.rounded_rectangle([60 + 486 * k, 450, 510 + 486 * k, 690], radius=26, fill=LAMP if on else (44, 46, 40)); t_ = fit(text_img(t, 100, (*INKY, 255) if on else (150, 150, 136, 255), XB), w=390, h=None); im.paste(t_, (int(285 + 486 * k - t_.width / 2), int(570 - t_.height / 2)), t_)
    return im


def board_(): dash(dial(384, 5, 4.2, INKY, (250, 248, 230), 'WADE', range(0, 6)), speedometer(160, 40, INKY, (250, 248, 230)), (), ('FAN', 'LIGHT', 'WIPE', 'BEEP', 'HAT'), (('CABBAGE', .38, .42), ('GROWN AT WADE', .76, .17)), head(256), trip=meter())
def table(): materials_of(5000, 160, rim=dict(base=[.82, .83, .80], roughness=.34, metallic=.30, clearcoat=.4, note='painted silver'), cage=dict(base=[.90, .88, .78], roughness=.42, clearcoat=.3), lamp_roof=dict(base=[1.0, .58, .06], roughness=.25, metallic=0.0, clearcoat=.6, emissive=[1.0, .62, .12], note='the lamp on the roof: shines while the cab leads'))


paint_all(json=table, shared=borrow, number=number, mask=livery_mask, decals=livery_decals, paint_nrm=paint_nrm, interior=cabin, dash=board_)
