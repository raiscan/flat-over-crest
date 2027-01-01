"""Everything that is printed on the Daft: the livery in the player's three colours, the lettering, four dials, a number plate. Called by daft.ts; the same scale as there: .105 of the sheet is a metre. With --dressed: as a removal van."""
import json, math, shutil, sys
from pathlib import Path
from PIL import Image, ImageDraw
sys.dont_write_bytecode = True
sys.path.insert(0, 'art/cockpit')
import paint as clocks
from fittings import fittings, race_card, speedometer

here, other = Path('assets/car/%s/tex' % ('dafter' if '--dressed' in sys.argv else 'daft')), Path('assets/car/flatpack/tex')
here.mkdir(parents=True, exist_ok=True)
for file in other.iterdir():
    if file.name.startswith(('interior_', 'suit_', 'metal_', 'tyre_', 'dash_rgh', 'digits')): shutil.copyfile(file, here / file.name)
N, K = 4096, .105
M = K * N                                                                   # dots to a metre
primary, secondary, accent = '#ff0000', '#00ff00', '#0000ff'
mask = Image.new('RGB', (N, N), primary); m = ImageDraw.Draw(mask)
film = Image.new('RGBA', (N, N)); d = ImageDraw.Draw(film)
green, cream, gold, line = (28, 92, 68, 255), (250, 243, 224, 255), (226, 167, 46, 255), (30, 32, 34, 210)
HEAVY, BOLD = 'FiraSansCondensed-ExtraBoldItalic', 'FiraSansCondensed-Bold'
# places on the truck, in metres: s = 1 the right side; forwards, up
flank = lambda s: lambda y, z: ((.365 + s * y * K) * N, ((.505 if s > 0 else .895) - z * K) * N)
brow = lambda x, z: ((.867 - x * K) * N, (.505 - z * K) * N)
stern = lambda x, z: ((.867 + x * K) * N, (.17 + (4.77 - z) * K) * N)
face = lambda x, z: ((.867 - x * K) * N, (.525 + (3.27 - z) * K) * N)
roof = lambda y, x: ((.34 - y * K) * N, (.89 - x * .082) * N)
def patch(draw, place, a, b, c, e, colour):
    p, q = place(a, c), place(b, e); draw.rectangle((min(p[0], q[0]), min(p[1], q[1]), max(p[0], q[0]), max(p[1], q[1])), fill=colour)
def word(at, text, high, ink, name=HEAVY, wide=None, rim=0, outside=cream, gap=0):
    """lettering `high` metres tall (its capitals), never wider than `wide` metres"""
    size = high * M / .70; text = (' ' * gap).join(text) if gap else text
    if wide: size = min(size, size * wide * M / clocks.font(name, size).getlength(text))
    d.text(at, text, font=clocks.font(name, size), fill=ink, anchor='mm', stroke_width=round(rim * M), stroke_fill=outside)
def couch(o, k, ink, dark):
    """a sofa in a hurry, `k` dots to a metre of it; it is 1.9 wide, and its middle on the ground is o"""
    X, Y = o; r = lambda a, b, c, e, q, col=ink: d.rounded_rectangle((X + a * k, Y - e * k, X + b * k, Y - c * k), radius=q * k, fill=col)
    r(-.80, .80, .30, .82, .12); r(-.95, -.66, .10, .60, .12); r(.66, .95, .10, .60, .12); r(-.80, .80, .10, .34, .05)
    for a in (-.63, .02): r(a, a + .61, .36, .74, .08, dark); r(a, a + .61, .25, .37, .05, dark)
    for a in (-.78, .70): r(a, a + .08, 0, .12, .02)
places = []
def number(name, at, wide, high):
    X, Y = at; race_card(d, X, Y, wide * M / 2, high * M / 2, cream, green)
    places.append(dict(name=name, u=X / N, v=Y / N, width=wide * K * .80, height=high * K * .74, angle=0, color=[.008, .014, .022]))

def handling(at, x, z, k):
    """Two up arrows on a packing case. A small stencil for the side of a van."""
    a, b = at(x, z)
    d.rounded_rectangle((a - k * .55, b - k * .5, a + k * .55, b + k * .5), radius=k * .08,
                        fill=cream, outline=green, width=round(k * .045))
    for t in (-.21, .21):
        d.polygon([(a + k * (t + u), b + k * v) for u, v in
                   ((0, -.38), (.18, -.10), (.064, -.10), (.064, .22), (-.064, .22), (-.064, -.10), (-.18, -.10))], fill=green)
    d.line((a - k * .40, b + k * .32, a + k * .40, b + k * .32), fill=green, width=round(k * .07))


def plain():
    """for the race: bands that rise to the back, boards for the number, the name"""
    for s in (1, -1):
        at = flank(s)
        m.polygon([at(3.0, 2.56), at(1.34, 2.56), at(-3.5, 3.02), at(-3.5, 2.34), at(1.34, 1.92), at(3.0, 1.92)], fill=secondary); m.polygon([at(3.0, 2.68), at(1.34, 2.68), at(-3.5, 3.18), at(-3.5, 3.08), at(1.34, 2.61), at(3.0, 2.61)], fill=accent)
        m.polygon([at(3.0, 1.86), at(1.34, 1.86), at(-3.5, 2.27), at(-3.5, 2.20), at(1.34, 1.81), at(3.0, 1.81)], fill=accent); patch(m, at, 1.30, 3.0, 1.2, 1.50, secondary)
        m.polygon([at(2.92, 4.74), at(2.30, 4.74), at(1.72, 3.3), at(2.52, 3.3), at(2.92, 3.8)], fill=secondary); m.polygon([at(2.21, 4.74), at(2.08, 4.74), at(1.50, 3.3), at(1.63, 3.3)], fill=accent)
        word(at(-2.12, 2.66), 'PLINTH', .27, cream, wide=1.9, gap=1)
        if s > 0:
            word(at(-1.865, 3.793), 'DAFT', .61, gold, wide=2.45)
            word(at(-1.82, 3.843), 'DAFT', .61, green, wide=2.45, rim=.013)
            for i in range(3):
                y = -3.20 + i * .102
                d.polygon([at(y, 3.45), at(y + .054, 3.45), at(y + .205, 4.145), at(y + .151, 4.145)], fill=gold)
        else: word(at(-1.78, 4.31), 'DAFT', .16, green, rim=.010)
        # The works pair wears a service strip and the depot's little contract badge on either door.
        word(at(2.235, 2.081), 'PLINTH', .092, cream, wide=.53, rim=.006, outside=green)
        word(at(2.235, 1.982), 'LONG HAUL', .046, gold, BOLD, wide=.53)
        word(at(-2.89, 2.056), 'ARCVALE', .088, green, wide=.65, rim=.007)
        word(at(-2.077, 1.986), 'TARN TYRES', .083, green, BOLD, .77, rim=.007)
        word(at(-1.346, 1.931), 'KESTREL', .076, green, wide=.52, rim=.007)
        for a, b in ((-.62, .05), (.09, .76)): d.rounded_rectangle((*[min(p, q) for p, q in zip(at(a, 3.40), at(b, 2.93))], *[max(p, q) for p, q in zip(at(a, 3.40), at(b, 2.93))]), radius=.05 * M, outline=line, width=round(.012 * M))
        for y in (-.84, 1.20): d.line([at(y, 2.19), at(y, 4.7)], fill=(30, 32, 34, 120), width=round(.008 * M))
        for y in (-3.38, -.87, -.81, 1.17, 1.23):
            for i in range(22): X, Y = at(y, 1.62 + i * .143); d.ellipse((X - 5, Y - 5, X + 5, Y + 5), fill=(60, 62, 64, 130))
        number('box', at(.86, 3.86), 1.02, .74)
    word(brow(0, 4.26), 'PLINTH', .40, green, wide=1.9, rim=.013)
    for s in (-1, 1):
        for x in (.69, .80, .91):
            m.polygon([stern(s * x, 4.17), stern(s * (x + .056), 4.17),
                       stern(s * (x + .17), 4.51), stern(s * (x + .114), 4.51)], fill=accent)
    word(stern(0, 4.001), 'PLINTH   •   LONG HAUL', .073, green, BOLD, rim=.008); patch(m, brow, -1.3, 1.3, 3.2, 3.80, secondary); patch(m, brow, -1.3, 1.3, 3.86, 3.92, accent)
    patch(m, stern, -1.3, 1.3, 2.34, 3.02, secondary); patch(m, stern, -1.3, 1.3, 3.08, 3.18, accent); word(stern(0, 4.33), 'DAFT', .40, green, wide=1.25, rim=.013)
    patch(m, face, -1.2, 1.2, 1.92, 2.56, secondary); patch(m, face, -1.2, 1.2, 2.61, 2.68, accent); patch(m, face, -1.2, 1.2, 1.81, 1.86, accent); patch(m, face, -1.2, 1.2, 1.2, 1.50, secondary)
    X, Y = roof(-.4, 0); w, h = 1.25 * M / 2, 1.05 * .082 * N / 2; d.rounded_rectangle((X - w, Y - h, X + w, Y + h), radius=30, fill=cream, outline=green, width=12)
    places.append(dict(name='roof', u=X / N, v=Y / N, width=.80 * .082, height=.80 * K, angle=math.pi / 2, color=[.008, .014, .022]))
    for x in (-.98, .98): m.rectangle((0, (.89 + (x - .07) * .082) * N, .72 * N, (.89 + (x + .07) * .082) * N), fill=secondary)

def dressed():
    for s in (1, -1):
        at = flank(s)
        patch(m, at, -3.5, 1.34, 2.705, 3.175, accent); patch(m, at, -3.5, 1.34, 2.75, 3.13, secondary)              # the band round the box
        patch(m, at, 1.30, 3.0, 1.2, 1.72, secondary); patch(m, at, 1.30, 3.0, 1.72, 1.765, accent)                  # the lower half of the cab
        word(at(-2.28, 2.94), 'REMOVALS', .235, cream, BOLD, 2.0, rim=.010, outside=green, gap=1)
        word(at(-2.27, 2.085), 'BY LAND, SAND AND AIR', .115, green, BOLD, 2.0, rim=.007)
        word(at(1.98, 4.02), 'PLINTH', .34, green, wide=1.36, rim=.012)
        number('box', at(.06, 3.984), 1.16, .612)
        handling(at, -3.18, 2.525, .218 * M)
        word(at(-2.20, 2.532), 'THIS WAY UP', .077, green, BOLD, 1.45, gap=1, rim=.005)
        couch(at(2.291, 1.941), .273 * M, green, (66, 133, 104, 255))
        patch(m, at, 1.36, 2.985, 1.79, 1.805, secondary)
        # two hatches over the engines, sheets of the box, rivets
        for a, b in ((-.62, .05), (.09, .76)): d.rounded_rectangle((*[min(p, q) for p, q in zip(at(a, 3.50), at(b, 2.40))], *[max(p, q) for p, q in zip(at(a, 3.50), at(b, 2.40))]), radius=.05 * M, outline=line, width=round(.012 * M))
        for y in (-1.06, 1.20): d.line([at(y, 1.55), at(y, 4.7)], fill=(30, 32, 34, 120), width=round(.008 * M))
        for y in (-3.38, -1.09, -1.03, 1.17, 1.23):
            for i in range(22): X, Y = at(y, 1.62 + i * .143); d.ellipse((X - 5, Y - 5, X + 5, Y + 5), fill=(60, 62, 64, 130))
    X, Y = flank(1)(-2.28, 3.72); couch((X, Y), .66 * M, green, (62, 134, 102, 255))
    for i, (z, long) in enumerate(((3.78, .46), (3.93, .62), (4.08, .52), (4.23, .34))):                             # speed: behind it, whichever way that is
        a, b = flank(1)(-2.95 - long * .2, z), flank(1)(-2.95 + .0, z); d.rounded_rectangle((a[0], a[1] - .022 * M, b[0], b[1] + .022 * M), radius=.02 * M, fill=gold)
    # its forehead, its back
    patch(m, brow, -1.3, 1.3, 3.2, 3.82, secondary); patch(m, brow, -1.3, 1.3, 3.82, 3.865, accent)
    word(brow(-.02, 4.30), 'PLINTH', .46, green, wide=2.0, rim=.013)
    word(brow(0, 3.979), 'REMOVALS', .078, green, BOLD, 1.3, gap=1, rim=.006)
    for s in (-1, 1): handling(stern, s * .982, 4.314, .222 * M)
    patch(m, stern, -1.3, 1.3, 2.75, 3.13, secondary)
    word(stern(0, 4.36), 'DAFTER', .40, green, wide=1.568, rim=.012); word(stern(0, 4.02), 'NO TEA IS LEFT IN THIS VAN OVERNIGHT', .062, green, BOLD, 2.05, rim=.004)
    patch(m, face, -1.2, 1.2, 1.2, 1.72, secondary); patch(m, face, -1.2, 1.2, 1.72, 1.765, accent)
    # the roof, for those who fly: a stripe to either side, a number between the scoops and the ironing
    for x in (-.98, .98): m.rectangle((0, (.89 + (x - .07) * .082) * N, .72 * N, (.89 + (x + .07) * .082) * N), fill=secondary)
    X, Y = roof(-.4, 0); w, h = 1.25 * M / 2, 1.05 * .082 * N / 2; d.rounded_rectangle((X - w, Y - h, X + w, Y + h), radius=30, fill=cream, outline=green, width=12)
    places.append(dict(name='roof', u=X / N, v=Y / N, width=.80 * .082, height=.80 * K, angle=math.pi / 2, color=[.008, .014, .022]))
    m.rectangle((.73 * N, .755 * N, N, N), fill=secondary)                                                          # the scoops

dressed() if '--dressed' in sys.argv else plain()
mask.save(here / 'livery_mask.png', optimize=True); film.save(here / 'livery_decals.webp', quality=88, method=6, alpha_quality=90)
(here / 'number.json').write_text(json.dumps(places, indent=1) + '\n', newline='\n')

panel = Image.new('RGB', (1024, 1024), '#17191c'); d = ImageDraw.Draw(panel); old = dict(ink=(236, 230, 206), ground=(16, 17, 17))
panel.paste(clocks.face(384, 30, 5, 4, title='PLINTH', unit='x 100', red=22.5, zone=[(12, 20, (44, 150, 92)), (22.5, 30, (210, 50, 22))], **old), (0, 0))
panel.paste(speedometer(here, 'PLINTH', old), (384, 0))
for y, ground in ((394, '#ebece7'), (519, '#ffbd27')): d.rounded_rectangle((10, y, 466, y + 100), fill=ground, radius=5); d.text((238, y + 48), 'S O F A   2' if '--dressed' in sys.argv else 'D A F T   2', font=clocks.font(clocks.CB, 90), fill='#181a1b', anchor='mm')
d.text((245, 682), 'KETTLE   FAN   LAMPS   HEAT   WASH' if '--dressed' in sys.argv else 'WIPER   FAN   LAMPS   HEAT   PUMP', font=clocks.font(clocks.CB, 29), fill='#f3eee5', anchor='mm')
d.text((896, 888), 'PLINTH', font=clocks.font(HEAVY, 70), fill='#fcefe1', anchor='mm')
fittings(panel, 'dafter' if '--dressed' in sys.argv else 'daft')
panel.save(here / 'dash_col.webp', quality=80)
