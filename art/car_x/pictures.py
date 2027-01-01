"""Paint every picture of the Flatpack (plain python3): python3 pictures.py [name ...]. Tyres, metal, overalls and leather are those of other cars; the rest is painted here with the brushes of ../rx/rxpaint.py."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); os.environ['FOC_CAR'] = HERE; sys.path[:0] = [HERE] + [os.path.join(HERE, '..', p) for p in ('rx', 'shell', 'cockpit', 'car_p')]
from rxpaint import *
DOOR_AT, DOOR_WH = (.370, .600), (.500, .340)
ROOF_AT, ROOF_WH = (0, -2.060), (.480, .336)                                # behind the rack
BLUE_, YELLOW, PINE = (32, 84, 154), (255, 207, 36), (201, 154, 94)


def livery_mask():
    """a family car with panels of wood along its flanks and on its tail, framed in the second colour"""
    im = Image.new('RGB', (N, N), ONE); r = .030
    def panel(a, b, z0, z1, e): return [(x, z) for cx, cz, t0 in ((b - r, z1 - r, 0), (a + r, z1 - r, 90), (a + r, z0 + r, 180), (b - r, z0 + r, 270)) for x, z in [(cx + (r + e) * math.cos(math.radians(t)), cz + (r + e) * math.sin(math.radians(t))) for t in range(t0, t0 + 91, 15)]]
    for ch in (R_, L_): ch.zone(im, ((-2.53, .36), (2.17, .745)), [(panel(-2.45, 2.09, .420, .690, .016), TWO), (panel(-2.45, 2.09, .420, .690, 0), THREE)], ONE)
    B_.zone(im, ((-.62, .52), (.62, .92)), [(panel(-.520, .520, .590, .870, .016), TWO), (panel(-.520, .520, .590, .870, 0), THREE)], ONE)
    # The same yellow as the edging, in two offset straps across the bonnet.
    stripes = []
    for s in (-1, 1):
        for a, w in ((.358, .094), (.485, .021)):
            stripes.append(([(s*x,y) for x,y in ((a,1.122),(a+w,1.122),(a+w-.227,2.059),(a-.227,2.059))], TWO))
    T_.zone(im, ((-.55,1.090),(.55,2.100)), stripes, ONE)
    save_mask(im)


def key(s):
    """round sticker: the one tool one needs"""
    q = 3; S = s * q; u = S / 100; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); o = lambda x, y, a, **k: d.ellipse([(x - a) * u, (y - a) * u, (x + a) * u, (y + a) * u], **k); hexa = lambda x, y, a, c: d.polygon([((x + a * math.cos(k * math.tau / 6)) * u, (y + a * math.sin(k * math.tau / 6)) * u) for k in range(6)], fill=c); k_ = (30, 34, 42, 255)
    o(50, 50, 49, fill=(*YELLOW, 255)); o(50, 50, 46.5, outline=(*BLUE_, 255), width=int(2.6 * u)); d.line([(30 * u, 70 * u), (30 * u, 34 * u), (36 * u, 27 * u), (72 * u, 27 * u)], fill=k_, width=int(8 * u), joint='curve'); o(30, 70, 4, fill=k_); hexa(63, 60, 17, (*BLUE_, 255)); hexa(63, 60, 8, (*YELLOW, 255)); return im.resize((s, s), Image.LANCZOS)


def grain(w, h, seed):
    """Growth rings part round a handful of knots. Leave the pine tint to the
    third paint so the grain stays visible when the car changes colour."""
    im = Image.new('RGBA', (w, h))
    d = ImageDraw.Draw(im)
    r = random.Random(seed)
    dark = (70, 42, 16)
    knots = []
    for k in range(4 if w > h*8 else 1):
        x = w * (k + r.uniform(.24, .77)) / (4 if w > h*8 else 1)
        knots.append((x, h*r.uniform(.27, .73), h*r.uniform(.064, .102)))
    for k in range(12):
        y0 = h * (k + .5) / 12 + r.uniform(-.015, .015)*h
        a, p, f = r.uniform(.022, .052)*h, r.uniform(0, 6), r.uniform(1.5, 3.5)
        line = []
        for x in range(0, w, 6):
            y = y0 + a*math.sin(p + f*math.tau*x/w) + a*.31*math.sin(p + 3.1*f*math.tau*x/w)
            for cx, cy, rad in knots:
                if abs(x-cx) < 8*rad:
                    lift = math.exp(-((x-cx)/(3*rad))**2) * math.exp(-((y0-cy)/(2.8*rad))**2)
                    y += math.copysign(1.28*rad*lift, y0-cy)
            line.append((x, y))
        d.line(line, (*dark, r.randint(46, 97)), max(1, int(h*r.uniform(.009, .022))))
        if k%3 == 0:
            d.line([(x, y+3) for x,y in line], (255, 230, 184, 86), max(1, int(h*.011)))
    for x, y, rad in knots:
        for a, alpha in ((1.0, 89), (.77, 55), (.44, 122)):
            b = rad*a
            d.ellipse((x-1.9*b, y-b, x+1.9*b, y+b), outline=(*dark, alpha), width=max(1, int(.018*h)))
    return im


def panelwork(im):
    for ch in (R_, L_):
        joint(im, ch, [(-.150, .964), (-.150, .270)])
        joint(im, ch, [(-1.045, .965), (-1.045, .666), (-.964, .580), (-.899, .446),
                       (-.885, .274), (.860, .270), (.885, .600), (.875, .925)])
        for y in (-.905, -.010):
            escutcheon(im, ch, y, .845, .164)
        # The pine boards are screwed to each door, not across the shut line.
        fasteners(im, ch, [(y, z) for y in (-2.360, -1.866, -.805, -.213, -.091, .779, 1.842, 2.022)
                            for z in (.444, .661)], .023)
        louvres(im, ch, (-1.967, .830), .240, 4, .028)
    fasteners(im, B_, [(s * .477, z) for s in (-1, 1) for z in (.628, .837)], .026)
    for s in (-1, 1):
        louvres(im, T_, (s * .335, 1.217), .312, 4, .035)


def woodshop(im):
    hook = key(420)
    for i, ch in enumerate((R_, L_)):
        ch.paste(im, grain(int(4.50 * PPM), int(.25 * PPM), 5+i), -.180, .555)
        ch.paste(im, hook, -2.119, .554, w=.196)
        ch.paste(im, text_img('NORRBO', 140, (19, 43, 80, 255), XB, stroke=5, stroke_fill=(255, 225, 148, 255), track=5), -.507, .551, w=.537)
        ch.paste(im, text_img('FOUR SCREWS, ONE KEY', 100, (*YELLOW, 255), CBI, track=5), -.551, .785, w=.484)
        ch.paste(im, sign('TARN', 90, W, RED, XBI, .19), .455, .337, w=.178)
        ch.paste(im, sign('BRAEHEAD', 90, K, (*YELLOW, 255), CBI, .19), .178, .337, w=.286)
        # A cut list in the margin of the pine.
        for j in range(3):
            a = 1.89 + j*.039
            coachline(im, ch, [(a-.015, .520), (a+.015, .589)], .020, (26, 44, 67, 255))
    B_.paste(im, grain(int(1.00 * PPM), int(.26 * PPM), 9), 0, .730)
    T_.paste(im, hook, 0, 1.562, w=.336, rot=180)
    T_.paste(im, text_img('NORRBO', 120, (*YELLOW,255), XB, track=12), 0, 1.845, w=.286, rot=180)
    B_.paste(im, text_img('FLATPACK', 150, (19, 43, 80, 255), XB, track=20), 0, .735, h=.110)
    F_.paste(im, enamel('NRB  80', W, K, CB), 0, .549, w=.340)


def livery_decals():
    im = Image.new('RGBA', (N, N))
    door = race_boards(im, DOOR_WH, 'SOME PARTS MAY BE LEFT OVER', YELLOW, ROOF_AT, ROOF_WH)
    woodshop(im)
    panelwork(im)
    for ch in (R_, L_):
        ch.paste(im, door, *DOOR_AT, w=DOOR_WH[0])
    save_decals(im)


def number(): numbers_of(DOOR_AT, .336, .210, ROOF_AT, .370, .232)
def paint_nrm(): save_presswork(panelwork)
def cabin(): interior(BLUE_, YELLOW, PINE, pillar=(120, 146, 180), cloth=((255, 207, 36), (40, 60, 92)), hide=(150, 108, 66), card=(186, 140, 90), wood=(214, 172, 112))


def fuel(size=256):
    """how many parcels there may still be"""
    q = 4; S = size * q; im = Image.new('RGB', (S, S), (246, 246, 240)); d = ImageDraw.Draw(im); c = S / 2; R = S / 2; ink = (30, 36, 48); at = lambda a, r: (c + math.cos(math.radians(a)) * r * R, c - math.sin(math.radians(a)) * r * R)
    for k in range(9): a = 215 - 250 * k / 8; d.line([*at(a, .92), *at(a, .72 if k % 2 == 0 else .82)], fill=ink, width=int(R * .03))
    for k in range(5): d.text(at(215 - 62.5 * k, .54), str(k), fill=ink, font=font(XB, S * .10), anchor='mm')
    d.text((c, c + R * .60), 'PARCELS', fill=BLUE_, font=font(XB, S * .080), anchor='mm'); return im.resize((size, size), Image.LANCZOS)


def board_(): dash(dial(384, 8, 6.5, (30, 36, 48), (246, 246, 240), 'NORRBO', range(0, 9)), speedometer(240, 40, (30, 36, 48), (246, 246, 240)), (fuel(),), ('FAN', 'LIGHT', 'WIPE', 'BEEP', 'SCREW'), (('FLATPACK', .38, .40), ('PUT TOGETHER BY NORRBO', .76, .17)), key(256))
def table(): materials_of(8000, 240, rim=dict(base=[.80, .81, .82], roughness=.30, metallic=.60, clearcoat=.3, note='silver'), cage=dict(base=[.92, .74, .16], roughness=.42, clearcoat=.3))


paint_all(json=table, shared=borrow, number=number, mask=livery_mask, decals=livery_decals, paint_nrm=paint_nrm, interior=cabin, dash=board_)
