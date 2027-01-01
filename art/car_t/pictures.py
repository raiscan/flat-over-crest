"""Paint every picture of the Peregrine (plain python3): python3 pictures.py [name ...]. Tyres, metal, overalls and leather are those of other cars; the rest is painted here with the brushes of ../shell/brush.py."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); os.environ['FOC_CAR'] = HERE; sys.path[:0] = [HERE] + [os.path.join(HERE, '..', p) for p in ('shell', 'cockpit', 'car_p')]
from brush import *
import design as D
DOOR_AT, DOOR_WH = (-.470, .450), (.420, .294)                              # board on both flanks
NOSE_AT, NOSE_WH = (0, 1.270), (.300, .212)                                 # and on the nose, read from ahead
AMBER, DARK, CREAM = (240, 150, 50), (17, 19, 22), (239, 229, 207)


def breast(y): return .400 + .085 * ss(-.2, .7, y) - .112 * ss(-1.2, -2.2, y)      # up to this height the flanks are pale; at the back it stays below the lamps


def livery_mask():
    """a falcon: slate above, pale below with short dark bars, and long feathers laid over the flanks"""
    im = Image.new('RGB', (N, N), ONE); ys = [.62 - .05 * k for k in range(58)]; body = [([(y, breast(y)) for y in ys] + [(ys[-1], .08), (.62, .08)], TWO)]; rnd = random.Random(7); bars = []
    for row in range(7):                                                     # bars: larger towards the tail, every other row between those above
        y = .50 - .06 * (row % 2)
        while y > -2.18:
            g = .55 + .45 * ss(.4, -1.6, y); l, t = .068 * g, .0105 * g; z = breast(y) - .034 - .044 * row + rnd.uniform(-.004, .004)
            if z > .14: bars.append(([(y + l / 2, z), (y + l * .2, z + t), (y - l * .25, z + t), (y - l / 2, z + t * .3), (y - l * .25, z - t), (y + l * .2, z - t)], ONE))
            y -= .118 * g + .012
    lines = []
    for k in range(4):                                                       # feathers: each a pale line that starts at the shoulder and runs out over the wheel
        a = [(-.30 - .16 * k - (1.72 - .13 * k) * u, .640 + .034 * k + (.085 - .012 * k) * math.sin(u * 2.5) - .135 * u ** 1.6) for u in (i / 24 for i in range(25))]; w = lambda i: .0052 * min(1, i / 5) * (1 - .55 * i / 24); lines.append(([(y, z + w(i)) for i, (y, z) in enumerate(a)] + [(y, z - w(i)) for i, (y, z) in reversed(list(enumerate(a)))], TWO))
    # Two shorter feathers point forward across the shoulder. Leave the
    # number board and the whole flank free for the player's own graphics.
    for y, z, length, width, colour in ((-.235, .542, .778, .030, THREE), (-.207, .499, .581, .013, TWO)):
        shaft = [(y + length*t, z + (.099 - .023*t)*t) for t in (i / 20 for i in range(21))]
        edge = [(a, b - width*math.sin(i*math.pi/20)) for i, (a, b) in enumerate(shaft)]
        lines.append((shaft + edge[::-1], colour))
    crease = lambda y: float(D.fold(y)); fy = [2.62 - .02 * k for k in range(39)]; cowl = [([(y, max(.10, crease(min(y, 2.44)) - .030)) for y in fy] + [(fy[-1], .08), (2.62, .08)], TWO)]; spots = []      # ahead of the front wheel it is pale below the crease
    for row in range(5):
        y = 2.26 - .046 * (row % 2)
        while y > 1.90:
            z = crease(y) - .080 - .044 * row
            if z > .175: spots.append(([(y + .024, z), (y + .008, z + .0075), (y - .010, z + .0075), (y - .024, z + .002), (y - .010, z - .0075), (y + .008, z - .0075)], ONE))
            y -= .092
    for ch in (R_, L_): ch.zone(im, ((-2.24, .115), (.62, .90)), body + bars + lines, ONE); ch.zone(im, ((.70, .115), (2.62, .86)), cowl + spots, ONE)
    xs = [max(1e-6, k / 40 * 1.05) for k in range(41)]; [H_.zone(im, ((s * 1e-6, 1.95), (s * 1.05, 2.62)), [([(s * x, 2.205 - .055 * (x / .7) ** 2 + .16 * ss(.55, .80, x)) for x in xs] + [(s * 1.05, 2.66), (s * 1e-6, 2.66)], TWO)], ONE) for s in (1, -1)]      # the blade of the wing is pale like the breast
    B_.zone(im, ((-1.03, .115), (1.03, .60)), [([(-1.03, .08), (-1.03, breast(-2.2)), (1.03, breast(-2.2)), (1.03, .08)], TWO)], ONE)
    # Three narrow primaries sweep over each front cowl. Its halves live in
    # separate strips of the atlas with an unpainted slot between them.
    for s in (-1, 1):
        shapes = []
        for x, y, length, w, colour in ((.745, 2.105, 1.04, .054, THREE), (.811, 1.996, .932, .025, TWO),
                                         (.854, 1.904, .695, .019, THREE)):
            spine = [(s * (x + .074 * t - .036 * t*t), y - length*t) for t in (i / 30 for i in range(31))]
            shapes.append((spine + [(a + s*w*math.sin(i*math.pi/30), b) for i, (a, b) in reversed(list(enumerate(spine)))], colour))
        H_.zone(im, ((s * .705, 1.03), (s * .965, 2.122)), shapes, ONE)
    # A fine orange line on the edge of the breast, just above the flecks.
    for ch in (R_, L_):
        for i in range(len(ys)-1):
            a, b = ys[i], ys[i+1]
            ImageDraw.Draw(im).polygon([ch.pt(y, breast(y)+z) for y, z in ((a,.0), (a,.015), (b,.015), (b,.0))], fill=THREE)
    save_mask(im)


def falcon(s, col=(*CREAM, 255)):
    """the sign of the maker: a falcon in a dive, seen from above: wings folded, tail closed"""
    q = 4; S = s * q; im = Image.new('RGBA', (S, S), tuple(col[:3]) + (0,)); d = ImageDraw.Draw(im); half = [(0, .06), (.05, .12), (.075, .22), (.20, .27), (.30, .38), (.31, .54), (.22, .74), (.13, .90), (.115, .70), (.075, .66), (.06, .95), (0, .97)]
    d.polygon([((.5 + x) * S, y * S) for x, y in spline(half, 6)] + [((.5 - x) * S, y * S) for x, y in spline(half, 6)[::-1]], fill=col); return im.resize((s, s), Image.LANCZOS)


def panelwork(im):
    for s in (-1, 1):
        fasteners(im, H_, [(s * .840, y) for y in (1.225, 1.440, 1.655, 1.870)], .022)
        fasteners(im, T_, [(s * .653, y) for y in (-.740, -.925, -1.110, -1.295, -1.470)], .020)
    for ch in (R_, L_):
        louvres(im, ch, (-.888, .543), .249, 5, .027, -.45)
        fasteners(im, ch, [(y, .183) for y in (.255, .120, -.015, -.150, -.285, -.42, -.555, -.69, -.825)], .020)


def works_print(im):
    panelwork(im)
    for ch in (R_, L_):
        ch.paste(im, text_img('UPDRAUGHT', 110, (*CREAM, 255), XBI, stroke=8, stroke_fill=K, track=8), -.470, .645, w=.377)
        ch.paste(im, sign('V10', 90, K, (*AMBER, 255), CBI, .24), -.867, .417, w=.132)
    for s in (-1, 1):
        T_.paste(im, falcon(240), s * .700, -1.574, w=.154)
        badge = enamel('KESTREL', K, W, CBI)
        H_.paste(im, badge if s > 0 else ImageOps.mirror(badge), s * .582, 2.311, w=.204, rot=180)
    T_.paste(im, text_img('UPDRAUGHT', 110, (*AMBER, 255), CB, track=22), 0, 1.549, w=.274, rot=180)


def livery_decals():
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0)); b = board(DOOR_WH, 'RALLY WORLD CUP', '242 MPH IN A DIVE', AMBER); f = board(NOSE_WH, 'UPDRAUGHT', 'NO SEEDS, THANKS', AMBER); bird = falcon(400)
    for ch in (R_, L_): ch.paste(im, b, *DOOR_AT, w=DOOR_WH[0]); ch.paste(im, sign('MOUSE & VOLE', 60, W, (24, 24, 27, 255), CBI), .130, .2500, h=.034)
    T_.paste(im, f, *NOSE_AT, w=NOSE_WH[0], rot=180); T_.paste(im, bird, 0, 1.830, h=.180, rot=180); T_.paste(im, text_img('PEREGRINE', 150, W, XBI, stroke=12, stroke_fill=K, track=70), 0, -2.0850, h=.122)      # the name lies on the ducktail and is read from behind
    works_print(im)
    save_decals(im)


def number(): put_numbers(DOOR_AT, .285, .180, NOSE_AT, .205, .130)
def paint_nrm(): save_presswork(panelwork)


def scale(size, top, step, small, red, unit, foot, ground=DARK, ink=CREAM, per=1):
    """a round face: figures every `step`, red from `red`"""
    q = 4; S = size * q; im = Image.new('RGB', (S, S), ground); d = ImageDraw.Draw(im); c = S / 2; R = S / 2; hot = (232, 84, 36); at = lambda v, r: (c + math.cos(math.radians(225 - 270 * v / top)) * r * R, c - math.sin(math.radians(225 - 270 * v / top)) * r * R)
    if red < top: d.arc([c - R * .97, c - R * .97, c + R * .97, c + R * .97], -225 + 270 * red / top, 45, fill=hot, width=int(R * .12))
    n = round(top / small)
    for k in range(n + 1): v = k * small; big = abs(v / step - round(v / step)) < 1e-6; d.line([*at(v, .955), *at(v, .78 if big else .88)], fill=hot if v > red else ink, width=int(R * (.032 if big else .012)))
    for k in range(round(top / step) + 1): v = k * step; d.text(at(v, .600), str(round(v * per)), fill=hot if v >= red else ink, font=font(XB, S * .105), anchor='mm')
    d.text((c, c + R * .36), unit, fill=ink, font=font(CB, S * .052), anchor='mm'); d.text((c, c + R * .74), foot, fill=AMBER, font=font(XBI, S * .046), anchor='mm'); return im.resize((size, size), Image.LANCZOS)


def dash():
    P = CP; s = 1024; col = Image.new('RGB', (s, s), (20, 20, 22)); grey = (200, 200, 192); f = font(CB, 74)
    def at(im, box): col.paste(im.resize((box[2] - box[0], box[3] - box[1]), Image.LANCZOS), box[:2])
    col.paste(scale(384, 20, 2, .5, 18, 'x1000', 'UPDRAUGHT'), (0, 0)); col.paste(scale(384, 500, 100, 25, 999, 'km/h', ''), (384, 0)); col.paste(scale(256, 4, 1, .25, 3.5, 'bar', 'BOOST'), (768, 0)); im = Image.new('RGB', (1536, 768), DARK); d = ImageDraw.Draw(im)
    for y, a, b, t in ((168, 'STAGE', 'km', '24.20'), (570, 'TIME', 'min', '2:42')): d.text((60, y - 50), a, fill=grey, font=f, anchor='lm'); d.text((60, y + 50), b, fill=grey, font=f, anchor='lm'); P.segments(d, 420, y - 108, 1040, 230, t, AMBER, (42, 30, 18))
    d.line([50, 384, 1486, 384], fill=(50, 50, 54), width=6); at(im, (512, 512, 1024, 768)); im = Image.new('RGB', (1536, 192), DARK); d = ImageDraw.Draw(im); [d.text((192 + 384 * k, 96), t, fill=c, font=font(CB, 118), anchor='mm') for k, (t, c) in enumerate((('PERCH', CREAM), ('CIRCLE', CREAM), ('DIVE', AMBER), ('NAP', CREAM)))]; at(im, (0, 640, 512, 704))
    col.paste(P.engraved((384, 128), [('PEREGRINE', .5, .40, .33, P.CB), ('V10  TWIN TURBO', .5, .76, .17, P.CS)], ground=(24, 25, 27), ink=CREAM, holes=False), (0, 704)); e = Image.new('RGB', (256, 256), (28, 31, 35)); b = falcon(210); e.paste(b, (23, 23), b); col.paste(e, (768, 768)); d = ImageDraw.Draw(col)
    for i, c in enumerate(((13, 13, 14), P.CREAM, (210, 30, 24), AMBER, (238, 238, 232), (92, 92, 96), (28, 28, 30), (40, 150, 70))): d.rectangle([i * 64, 960, i * 64 + 63, 1023], fill=c)
    col.save(OUT + 'dash_col.webp', quality=90, method=6)


def interior(): TX.EXTRA['china'] = (244, 242, 234); TX.interior()


def materials_json():
    M = materials(); M['rim'].update(base=[.060, .062, .066], roughness=.34, note='black racing wheels'); M['caliper'].update(base=[.62, .035, .020], note='red: calipers, covers of the engine, the nuts on the right'); M['cage'].update(base=[.86, .52, .12], roughness=.28, metallic=.30, clearcoat=.6, note='brass: blades of the fan and the turbos, the nuts on the left')
    turn = lambda deg: round(math.radians(deg), 6); M['needles'] = {'needle_rpm': dict(zero_angle=0.0, full_angle=turn(-270), zero_value=0, full_value=20000, unit='rpm', axis='local Z'), 'needle_speed': dict(zero_angle=0.0, full_angle=turn(-270), zero_value=0, full_value=500, unit='km/h', axis='local Z')}; write_json(M, 'materials.json')


paint_all(json=materials_json, shared=borrow, number=number, mask=livery_mask, decals=livery_decals, paint_nrm=paint_nrm, plate=lambda: plate('5W00P'), interior=interior, dash=dash)
