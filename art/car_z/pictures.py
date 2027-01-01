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
    # A two-row taxi check sits under the handles, just above the door boards.
    # Use the second and third paints so it can be recoloured with the pinstripe.
    checks = [([(-1.309,.855), (.808,.855), (.808,.943), (-1.309,.943)], THREE)]
    for j in range(60):
        a, z = -1.306 + j*.035, .864 + (j%2)*.035
        checks.append(([(a,z), (a+.035,z), (a+.035,z+.035), (a,z+.035)], TWO))
    for ch in (L_, R_):
        ch.zone(im, ((-1.320,.846),(.824,.952)), checks, ONE)
    # Fine coachlines run the length of the high bonnet, inside the catches.
    flash = []
    for s in (-1, 1):
        line = [(s*(.295-.099*t-.018*t*t), 1.015+.918*t) for t in (j/36 for j in range(37))]
        flash.append((line + [(x+.014*s, y) for x, y in reversed(line)], THREE))
    T_.zone(im, ((-.338, .980), (.338, 1.967)), flash, ONE)
    save_mask(im)


def head(s, words=None):
    """round sticker: a cabbage, seen from above, leaf round leaf"""
    q = 3; S = s * q; u = S / 100; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); d.ellipse([u, u, 99 * u, 99 * u], fill=(*LAMP, 255)); d.ellipse([3.5 * u, 3.5 * u, 96.5 * u, 96.5 * u], outline=(*INKY, 255), width=int(2.2 * u))
    def leaf(a, r, w, c): return d.polygon([((50 + (r * .45 * math.cos(a) + w * (1 + .07 * math.sin(7 * t + a * 3)) * math.cos(t))) * u, (50 + (r * .45 * math.sin(a) + w * (1 + .07 * math.sin(7 * t + a * 3)) * math.sin(t))) * u) for t in (k * math.tau / 80 for k in range(80))], fill=(*c, 255), outline=(*INKY, 255))
    for ring, (n, r, w, c) in enumerate(((5, 42, 21, DEEP), (4, 28, 18, LEAF), (3, 15, 14, (122, 184, 98)), (1, 0, 11, PALE))): [leaf(math.tau * k / n + ring * .7, r, w, c) for k in range(n)]
    for a in (.3, 1.9, 3.4, 5.0): d.line([(50 * u, 50 * u), ((50 + 26 * math.cos(a)) * u, (50 + 26 * math.sin(a)) * u)], fill=(*PALE, 255), width=int(1.4 * u))
    return im.resize((s, s), Image.LANCZOS)


def panelwork(im):
    for ch in (R_, L_):
        joint(im, ch, [(-.220, 1.064), (-.220,.301)])
        joint(im, ch, [(-1.320, 1.052), (-1.320,.820), (-1.174,.764), (-1.037,.650),
                       (-.947,.486), (-.925,.304), (.800,.304), (.830,.990), (.729,1.063)])
        for a in (-.345, -.090):
            escutcheon(im, ch, a, .985, .161)
        fasteners(im, ch, [(a,.342) for a in (-.854,-.578,-.279,-.158,.138,.442,.739)], .018)
    joint(im, B_, [(-.427,.963), (-.403,.583), (-.383,.542), (-.335,.520),
                   (.335,.520),(.383,.542),(.403,.583),(.427,.963)])
    for s in (-1, 1):
        fasteners(im, T_, [(s*x, y) for x, y in ((.340, 1.204), (.238, 1.853))], .030)


def livery_decals():
    im = Image.new('RGBA', (N, N))
    door = race_boards(im, DOOR_WH, 'KEEP THE CHANGE', LAMP, ROOF_AT, ROOF_WH)
    veg = head(420)
    panelwork(im)
    cream, black = (*PALE, 255), (*INKY, 255)
    for ch in (R_, L_):
        ch.paste(im, door, *DOOR_AT, w=DOOR_WH[0])
        ch.paste(im, veg, -.420, .738, w=.181)
        ch.paste(im, text_img('WADE TAXIS', 120, cream, XB, stroke=8, stroke_fill=black), -.791, .740, w=.511)
        ch.paste(im, text_img('GREENS ON WHEELS', 90, cream, CBI, track=6), -.608, .415, w=.493)
        ch.paste(im, enamel('CAB 42', black, (*LAMP, 255), CB), .577, .407, w=.267)
    T_.paste(im, veg, 0, 1.768, w=.214, rot=180)
    B_.paste(im, text_img('CABBAGE', 150, cream, XB, stroke=8, stroke_fill=black, track=18), 0, .735, h=.088)
    B_.paste(im, enamel('CAB  42', K, (255, 225, 131, 255)), 0, .596, w=.357)
    save_decals(im)


def number(): numbers_of(DOOR_AT, .330, .206, ROOF_AT, .420, .264)
def paint_nrm(): save_presswork(panelwork)
def cabin(): interior(LEAF, DEEP, LAMP, pillar=(206, 208, 186), cloth=((255, 176, 31), (44, 58, 42)), hide=(92, 58, 36), wood=(126, 78, 42), green=(58, 112, 52))


def meter():
    im = Image.new('RGB', (1536, 768), (18, 20, 18)); d = ImageDraw.Draw(im); f = font(CB, 84); d.text((70, 110), 'FARE', fill=(210, 210, 196), font=f, anchor='lm'); CP.segments(d, 470, 40, 990, 270, '12.80', (255, 150, 40), (40, 28, 14)); d.line([50, 372, 1486, 372], fill=(60, 64, 56), width=6)
    for k, (t, on) in enumerate((('FOR HIRE', 0), ('IN A HURRY', 1), ('LOST', 0))): d.rounded_rectangle([60 + 486 * k, 450, 510 + 486 * k, 690], radius=26, fill=LAMP if on else (44, 46, 40)); t_ = fit(text_img(t, 100, (*INKY, 255) if on else (150, 150, 136, 255), XB), w=390, h=None); im.paste(t_, (int(285 + 486 * k - t_.width / 2), int(570 - t_.height / 2)), t_)
    return im


def board_(): dash(dial(384, 5, 4.2, INKY, (250, 248, 230), 'WADE', range(0, 6)), speedometer(160, 40, INKY, (250, 248, 230)), (), ('FAN', 'LIGHT', 'WIPE', 'BEEP', 'HAT'), (('CABBAGE', .38, .42), ('GROWN AT WADE', .76, .17)), head(256), trip=meter())
def table(): materials_of(5000, 160, rim=dict(base=[.82, .83, .80], roughness=.34, metallic=.30, clearcoat=.4, note='painted silver'), cage=dict(base=[.90, .88, .78], roughness=.42, clearcoat=.3), lamp_roof=dict(base=[1.0, .58, .06], roughness=.25, metallic=0.0, clearcoat=.6, emissive=[1.0, .62, .12], note='the lamp on the roof: shines while the cab leads'))


paint_all(json=table, shared=borrow, number=number, mask=livery_mask, decals=livery_decals, paint_nrm=paint_nrm, interior=cabin, dash=board_)
