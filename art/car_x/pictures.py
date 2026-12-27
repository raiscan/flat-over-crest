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
    B_.zone(im, ((-.62, .52), (.62, .92)), [(panel(-.520, .520, .590, .870, .016), TWO), (panel(-.520, .520, .590, .870, 0), THREE)], ONE); save_mask(im)


def key(s):
    """round sticker: the one tool one needs"""
    q = 3; S = s * q; u = S / 100; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); o = lambda x, y, a, **k: d.ellipse([(x - a) * u, (y - a) * u, (x + a) * u, (y + a) * u], **k); hexa = lambda x, y, a, c: d.polygon([((x + a * math.cos(k * math.tau / 6)) * u, (y + a * math.sin(k * math.tau / 6)) * u) for k in range(6)], fill=c); k_ = (30, 34, 42, 255)
    o(50, 50, 49, fill=(*YELLOW, 255)); o(50, 50, 46.5, outline=(*BLUE_, 255), width=int(2.6 * u)); d.line([(30 * u, 70 * u), (30 * u, 34 * u), (36 * u, 27 * u), (72 * u, 27 * u)], fill=k_, width=int(8 * u), joint='curve'); o(30, 70, 4, fill=k_); hexa(63, 60, 17, (*BLUE_, 255)); hexa(63, 60, 8, (*YELLOW, 255)); return im.resize((s, s), Image.LANCZOS)


def grain(w, h, seed):
    """a few long lines, as in pine"""
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im); r = random.Random(seed)
    for k in range(9): y0 = h * (k + .5) / 9 + r.uniform(-4, 4); a, p, f = r.uniform(3, 9), r.uniform(0, 6), r.uniform(1.5, 3.5); d.line([(x, y0 + a * math.sin(p + f * math.tau * x / w) + .4 * a * math.sin(3 * p + 3.1 * f * math.tau * x / w)) for x in range(0, w, 8)], fill=(70, 42, 16, r.randint(40, 80)), width=r.choice((2, 3, 3, 4)))
    return im


def livery_decals():
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0)); door = board(DOOR_WH, 'RALLYCROSS', 'SOME PARTS MAY BE LEFT OVER', (*YELLOW,)); w, h = int(ROOF_WH[0] * PPM), int(ROOF_WH[1] * PPM); top = Image.new('RGBA', (w, h), (0, 0, 0, 0)); ImageDraw.Draw(top).rounded_rectangle([0, 0, w - 1, h - 1], radius=16, fill=(248, 248, 245, 255), outline=K, width=5); hook = key(420)
    for i, ch in enumerate((R_, L_)): ch.paste(im, grain(int(4.50 * PPM), int(.25 * PPM), 5 + i), -.180, .555); ch.paste(im, door, *DOOR_AT, w=DOOR_WH[0]); ch.paste(im, hook, -2.060, .820, w=.150); ch.paste(im, text_img('FOUR SCREWS, ONE KEY', 90, (*YELLOW, 255), CBI, track=4), -.560, .800, h=.036)
    B_.paste(im, grain(int(1.00 * PPM), int(.26 * PPM), 9), 0, .730); T_.paste(im, top, *ROOF_AT); B_.paste(im, text_img('FLATPACK', 150, (*BLUE_, 255), XB, track=20), 0, .735, h=.110); F_.paste(im, sign('NORRBO', 60, (*YELLOW, 255), (24, 24, 27, 255), CBI), .560, .330, h=.050); save_decals(im)


def number(): numbers_of(DOOR_AT, .336, .210, ROOF_AT, .370, .232)
def paint_nrm(): save_nrm(raised(), 'paint_nrm.jpg')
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
