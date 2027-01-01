"""Everything that is printed on the four ordinary trucks, and on the same four in fancy dress: the livery in the player's three colours, the lettering, four dials, a number plate. `python3 prints.py leek`; called by the truck's own script. Where a side of the truck lies on the sheet, and how large, stands in sheets.json. (The Daft has print.py.)"""
import json, math, shutil, sys
from pathlib import Path
from PIL import Image, ImageDraw
sys.dont_write_bytecode = True
sys.path.insert(0, 'art/cockpit')
import paint as clocks
from fittings import fittings, race_card, speedometer

ID = sys.argv[1]; here, other = Path('assets/car/%s/tex' % ID), Path('assets/car/flatpack/tex'); here.mkdir(parents=True, exist_ok=True)
for file in other.iterdir():
    if file.name.startswith(('interior_', 'suit_', 'metal_', 'tyre_', 'dash_rgh', 'digits')): shutil.copyfile(file, here / file.name)
SHEET = json.load(open('art/trucks/sheets.json')); SHEET = SHEET[ID]
N = 4096; M = SHEET['K'] * N                                                 # dots to a metre
primary, secondary, accent = '#ff0000', '#00ff00', '#0000ff'
mask = Image.new('RGB', (N, N), primary); m = ImageDraw.Draw(mask)
film = Image.new('RGBA', (N, N)); d = ImageDraw.Draw(film)
line = (30, 32, 34, 200)
HEAVY, BLACK, BOLD = 'FiraSansCondensed-ExtraBoldItalic', 'FiraSansCondensed-ExtraBold', 'FiraSansCondensed-Bold'
places = []


def side(name):
    """dots on the sheet for a place on this side of the truck: along the sheet, down the sheet, both in metres of the truck"""
    u, v, _, a, a0, _, b, b0 = SHEET[name]; return lambda p, q: (u * N + a * (p - a0) * M, v * N + b * (q - b0) * M)
def patch(draw, at, a, b, c, e, colour):
    p, q = at(a, c), at(b, e); draw.rectangle((min(p[0], q[0]), min(p[1], q[1]), max(p[0], q[0]), max(p[1], q[1])), fill=colour)
def card(draw, at, a, b, c, e, r, **how):
    p, q = at(a, c), at(b, e); draw.rounded_rectangle((min(p[0], q[0]), min(p[1], q[1]), max(p[0], q[0]), max(p[1], q[1])), radius=r * M, **how)
def word(where, text, high, ink, name=HEAVY, wide=None, rim=0, outside=None, gap=0, turn=0):
    """lettering `high` metres tall (its capitals), never wider than `wide` metres"""
    size = high * M / .70; text = (' ' * gap).join(text) if gap else text
    if wide: size = min(size, size * wide * M / clocks.font(name, size).getlength(text))
    f = clocks.font(name, size)
    if not turn: return d.text(where, text, font=f, fill=ink, anchor='mm', stroke_width=round(rim * M), stroke_fill=outside)
    w, h = int(f.getlength(text)) + 40, int(size * 1.6); t = Image.new('RGBA', (w, h)); ImageDraw.Draw(t).text((w / 2, h / 2), text, font=f, fill=ink, anchor='mm'); t = t.rotate(turn, expand=True); film.alpha_composite(t, (round(where[0] - t.width / 2), round(where[1] - t.height / 2)))
def number(name, where, wide, high, ground, edge, angle=0, ink=(.008, .014, .022)):
    """the card the player's number is written on; angle: which way its text runs on the sheet, a quarter turn at a time"""
    X, Y = where; w, h = wide * M / 2, high * M / 2; w, h = (h, w) if angle else (w, h)
    if not angle and name != 'roof': race_card(d, X, Y, w, h, ground, edge)
    else: d.rounded_rectangle((X - w, Y - h, X + w, Y + h), radius=.05 * M, fill=ground, outline=edge, width=round(.018 * M))
    places.append(dict(name=name, u=X / N, v=Y / N, width=wide * M / N * .80, height=high * M / N * .74, angle=angle, color=list(ink)))
def save(maker, rev, plate, keys, boss, more=None):
    """rev: the last number of the rev counter in hundreds, where the green ends, where the red begins"""
    mask.save(here / 'livery_mask.png', optimize=True); film.save(here / 'livery_decals.webp', quality=88, method=6, alpha_quality=90); (here / 'number.json').write_text(json.dumps(places, indent=1) + '\n', newline='\n')
    panel = Image.new('RGB', (1024, 1024), '#17191c'); p = ImageDraw.Draw(panel); old = dict(ink=(236, 230, 206), ground=(16, 17, 17)); last, a, b, red = rev
    panel.paste(clocks.face(384, last, 5, 4, title=maker, unit='x 100', red=red, zone=[(a, b, (44, 150, 92)), (red, last, (210, 50, 22))], **old), (0, 0))
    panel.paste(speedometer(here, maker, old), (384, 0))
    for y, ground in ((394, '#ebece7'), (519, '#ffbd27')): p.rounded_rectangle((10, y, 466, y + 100), fill=ground, radius=5); p.text((238, y + 48), plate, font=clocks.font(clocks.CB, 90), fill='#181a1b', anchor='mm')
    p.text((245, 682), keys, font=clocks.font(clocks.CB, 29), fill='#f3eee5', anchor='mm')
    # Keep the long Norrbo name inside the horn ring, even at an angle.
    size = min(70, 70 * 225 / clocks.font(HEAVY, 70).getlength(boss))
    p.text((896, 888), boss, font=clocks.font(HEAVY, size), fill='#fcefe1', anchor='mm')
    if more: more(p)
    fittings(panel, ID)
    panel.save(here / 'dash_col.webp', quality=80)


def spots():
    """plain dots in the corner: the second and the third colour, for whatever has one colour all over"""
    m.rectangle((.97 * N, .97 * N, N, N), fill=secondary); m.rectangle((.93 * N, .97 * N, .96 * N, N), fill=accent)      # and the first is left where it was: (.905, .985)
def cloth(base, worn=.16):
    """canvas, 1024 dots: the weave, the weather"""
    from PIL import ImageChops, ImageOps
    a = clocks.pat('suede', 1024, 224).resize((1024, 1024)).point(lambda v: 225 + v * 30 // 255); b = clocks.pat('patina', 1024, 384).resize((1024, 1024), Image.BICUBIC).point(lambda v: round(255 * (1 - worn)) + round(v * worn)); w = Image.new('L', (4, 4), 255); w.putpixel((0, 0), 238); w.putpixel((2, 2), 238); t = Image.new('L', (1024, 1024))
    for x in range(0, 1024, 4):
        for y in range(0, 1024, 4): t.paste(w, (x, y))
    im = Image.new('RGB', (1024, 1024), base)
    for k in (a, b, t): im = ImageChops.multiply(im, Image.merge('RGB', (k, k, k)))
    return im


def field(draw, x, y, r, ink, sun):
    """Kitami's ploughed field and rising sun, stencilled on the canvas."""
    draw.pieslice((x - r, y - r, x + r, y + r), 180, 360, fill=sun)
    for a in (-.76, -.38, 0, .38, .76):
        draw.polygon([(x + r * (a - .11), y + r * .12), (x + r * (a + .12), y + r * .12),
                      (x + r * (1.20 * a + .16), y + r * .76), (x + r * (1.20 * a - .16), y + r * .76)], fill=ink)


def leek():
    white, pale, dark = (244, 243, 232, 255), (150, 188, 92, 255), (24, 52, 28, 255); spots()
    # white at the root, pale green, dark green at the top: that is all there is of a leek
    low = lambda y: 1.50 + .10 * max(0, min(1, (2.75 - y) / 5.3)) * 3                # the line rises towards the tail
    for s, name in ((1, 'R'), (-1, 'L')):
        at = side(name); ys = [.8 + i * .1 for i in range(21)]
        m.polygon([at(y, low(y)) for y in ys] + [at(2.8, 1.0), at(.8, 1.0)], fill=secondary)
        for a, b in ((.0, .055), (.095, .125), (.16, .175)): m.polygon([at(y, low(y) + a) for y in ys] + [at(y, low(y) + b) for y in reversed(ys)], fill=accent if a < .05 else secondary)
        number('door' + name, at(1.55, 1.885), .46, .30, white, dark)
        word(at(2.003, 1.92), 'LEEK', .068, white, wide=.285)
        patch(m, at, .93, 2.32, 2.785, 2.810, accent)
        at = side('bed' + name); ys = [-2.7 + i * .1 for i in range(33)]; m.polygon([at(y, low(y)) for y in ys] + [at(.5, 1.0), at(-2.7, 1.0)], fill=secondary)
        for a, b in ((.0, .055), (.095, .125), (.16, .175)): m.polygon([at(y, min(1.79, low(y) + a)) for y in ys] + [at(y, min(1.79, low(y) + b)) for y in reversed(ys)], fill=accent if a < .05 else secondary)
    at = side('F'); patch(m, at, -1.1, 1.1, 1.0, low(2.75), secondary); patch(m, at, -1.1, 1.1, low(2.75), low(2.75) + .055, accent); word(at(0, 1.855), 'KITAMI', .085, white, BLACK, gap=1)
    at = side('B'); patch(m, at, -1.08, 1.08, 1.0, 1.79, secondary); word(at(0, 1.475), 'KITAMI', .17, dark, HEAVY)
    for z, c in [(1.289, primary), (1.327, accent)]:
        patch(m, at, -1.065, 1.065, z, z + .021, c)
    for s in (-1, 1):
        for x in (.407, .477, .547): d.polygon([at(s * x, 1.425), at(s * (x + .039), 1.425),
                at(s * (x + .113), 1.53), at(s * (x + .074), 1.53)], fill=pale)
    number('roof', side('T')(1.62, 0), .60, .46, white, dark, -math.pi / 2)
    # the canvas, its own picture: 340 dots to a metre
    k = .332 * 1024; im = cloth((58, 82, 52), .22); p = ImageDraw.Draw(im); at = lambda y, z: (10 + (y + 2.58) * k, .86 * 1024 - (z - 1.62) * k)
    for y in (-2.36, -1.60, -.86, -.12): a, b = at(y, 1.6), at(y, 4.0); p.line([a, b], fill=(46, 66, 42), width=2)
    p.text(at(-1.36, 2.32), 'KITAMI', font=clocks.font(HEAVY, .30 * k / .70), fill=(222, 222, 206), anchor='mm'); p.text(at(-1.36, 2.00), 'FARM TRUCKS', font=clocks.font(BOLD, .088 * k / .70), fill=(150, 182, 98), anchor='mm')
    # Double-stitched hems along the sides. The end flap folds into the spare strip below them.
    for z in (1.666, 1.679, 2.72, 2.733): p.line([at(-2.56, z), at(.32, z)], fill=(88, 110, 75), width=2)
    field(p, *at(-.372, 2.27), 57, (212, 217, 192), (166, 186, 96))
    flap = im.crop((9, 893, 488, 1022)).resize((334, 212))
    q = ImageDraw.Draw(flap)
    for x in (9, 96, 238, 325): q.line((x, 0, x, 211), fill=(93, 112, 80), width=2)
    for y in (13, 20, 201, 206): q.line((0, y, 334, y), fill=(93, 112, 80), width=2)
    field(q, 167, 88, 39, (203, 209, 177), (165, 186, 99))
    q.text((167, 147), 'LEEK', font=clocks.font(HEAVY, 42), fill=(208, 214, 192), anchor='mm')
    im.paste(flap.resize((479, 129), Image.LANCZOS), (9, 893))
    im.save(here / 'cloth_col.webp', quality=86, method=6)
    save('KITAMI', (35, 14, 24, 28), 'L E E K  1', 'WIPER  FAN  LAMPS  HEAT  RADIO', 'KITAMI')


def coachlines(at, centre, belt, gold, ink):
    """Signwriter's rule and a small gilt lozenge under the number."""
    for z in (1.305, 1.342):
        d.line([at(-.03, z), at(.84, z)], fill=gold, width=round(.010 * M))
    for s in (-1, 1):
        d.line([at(centre + s * .112, 1.43), at(centre + s * .275, 1.43)], fill=gold, width=round(.012 * M))
        d.line([at(centre + s * .125, 1.406), at(centre + s * .206, 1.406)], fill=gold, width=round(.006 * M))
    d.polygon([at(centre - .092, 1.43), at(centre, 1.372), at(centre + .092, 1.43), at(centre, 1.488)], fill=gold)
    word(at(centre, 1.43), 'W', .044, ink, 'DejaVuSerif-Bold')
    for z, w in ((belt, .018), (belt - .05, .007)):
        d.line([at(-.4, z), at(1.14, z)], fill=gold, width=round(w * M))


def grandad():
    cream, gold, ink = (240, 230, 204, 255), (206, 168, 92, 255), (58, 20, 18, 255); spots()
    belt = 2.09                                                                  # two colours, as on a bus: the upper half and the roof in the second
    for s, name in ((1, 'R'), (-1, 'L')):
        at = side(name); patch(m, at, -.4, 1.16, belt, 3.05, secondary)
        number('door' + name, at(.40, 1.70), .46, .32, cream, ink)
        coachlines(at, .40, belt, gold, ink)
        way = [at(1.10 + i * .08, 1.86 - .035 * (.0 + i * .08) - .12 * max(0, (i - 13) / 8) ** 2) for i in range(21)]; d.line(way, fill=gold, width=round(.012 * M), joint='curve'); word(at(1.42, 1.755), 'WADE', .07, gold, BLACK, gap=1)
    for name in ('F', 'B'): at = side(name); patch(m, at, -1.1, 1.1, belt, 3.05, secondary); d.line([at(-1.1, belt), at(1.1, belt)], fill=gold, width=round(.018 * M))
    at = side('T'); patch(m, at, -.4, 1.06, -1.1, 1.1, secondary); number('roof', at(.24, 0), .66, .50, cream, ink, -math.pi / 2)
    im = cloth((132, 118, 84), .30); im.save(here / 'cloth_col.webp', quality=84, method=6)       # a tarpaulin
    save('WADE', (30, 12, 20, 24), 'W A D E  5 4', 'WIPER  LAMPS  HEAT  WIRELESS', 'WADE')


def millepiedi():
    white, ink = (246, 246, 238, 255), (26, 40, 18, 255); spots()
    lean = .34                                                                   # six stripes, all leaning into the wind
    for s, name in ((1, 'R'), (-1, 'L')):
        at = side(name)
        for i in range(6): a, w = -.30 - i * .53, .30 - i * .012; m.polygon([at(a + lean, 2.06), at(a - w + lean, 2.06), at(a - w - lean, 1.2), at(a - lean, 1.2)], fill=secondary)
        for col, z, h in ((accent, 1.86, .055), (secondary, 1.93, .021)):
            patch(m, at, -3.5, -.10, z, z + h, col)
        # The leading edge of the stripe runs up the cab and turns over the wheel.
        for i in range(3):
            y = 2.565 + i * .112
            m.polygon([at(y, 1.505), at(y + .064, 1.505), at(y + .265, 1.855), at(y + .201, 1.855)],
                      fill=accent if i == 0 else secondary)
        for y, long, text in ((-.772, .91, 'BRENTA'), (-2.624, .9, 'FERNWICK')):
            card(d, at, y - long / 2, y + long / 2, 1.637, 1.808, .023, fill=ink)
            word(at(y, 1.72), text, .111, white, HEAVY, wide=long * .88, gap=1 if text == 'BRENTA' else 0)
        for z in (2.596, 2.637): patch(m, at, 1.18, 2.77, z, z + .018, secondary)
        m.polygon([at(1.2, 1.40), at(2.35, 1.46), at(3.1, 1.46), at(3.1, 1.0), at(1.2, 1.0)], fill=secondary); m.polygon([at(1.2, 1.40), at(2.35, 1.46), at(3.1, 1.46), at(3.1, 1.505), at(2.35, 1.505), at(1.2, 1.445)], fill=accent)
        number('door' + name, at(1.95, 1.745), .52, .30, white, ink); number('side' + name, at(-1.795, 1.60), .42, .30, white, ink)
    at = side('F'); patch(m, at, -1.3, 1.3, 1.0, 1.46, secondary); patch(m, at, -1.3, 1.3, 1.46, 1.505, accent); word(at(0, 1.825), 'BRENTA', .085, ink, BLACK, gap=1, rim=.008, outside=white)
    for s in (-1, 1):
        for i in range(3):
            x = s * (.422 + i * .084)
            m.polygon([at(x, 1.79), at(x + s * .048, 1.79), at(x + s * .086, 1.866),
                       at(x + s * .038, 1.866)], fill=secondary if i else accent)
    patch(m, at, -1.24, 1.24, 2.568, 2.629, secondary)
    patch(m, at, -1.24, 1.24, 2.638, 2.661, accent)
    word(at(0, 2.597), 'BRAEHEAD FUELS', .041, white, BOLD, gap=1, rim=.005, outside=ink)
    at = side('B'); patch(m, at, -1.3, 1.3, 1.0, 1.32, secondary); word(at(0, 1.945), 'MILLEPIEDI', .062, ink, BLACK, gap=1, rim=.006, outside=white)
    for s in (-1, 1):
        for z in (1.857, 1.928): patch(m, at, s * .82, s * 1.19, z, z + .036, accent if z < 1.9 else secondary)
    number('roof', side('T')(1.95, 0), .64, .50, white, ink, -math.pi / 2)
    save('BRENTA', (30, 12, 20, 25), 'M I L L E  6', 'WIPER  FAN  LAMPS  HEAT  PUMP', 'BRENTA')


def kitchensink():
    cream, blue, gold = (250, 246, 234, 255), (30, 72, 98, 255), (230, 176, 32, 255); spots()
    for name in ('R', 'L', 'F', 'B'):
        at = side(name); a, b = (-3.12, 2.92) if name in 'RL' else (-1.27, 1.27); patch(m, at, a, b, 1.05, 1.42, secondary); patch(m, at, a, b, 1.42, 1.455, accent)
    for s, name in ((1, 'R'), (-1, 'L')):
        at = side(name); number('door' + name, at(2.10, 1.885), .50, .34, cream, blue)
        m.polygon([at(1.12, 1.455), at(.42, 1.455), at(1.12, 2.30)], fill=secondary); m.polygon([at(.42, 1.455), at(.36, 1.455), at(1.12, 2.375), at(1.12, 2.30)], fill=accent)
        for y in (-.88, -.28): card(d, at, y - .27, y + .27, 1.50, 1.96, .02, outline=line, width=round(.009 * M))
        card(d, at, .17, .83, 1.56, 3.14, .04, outline=line, width=round(.010 * M))                 # the door
        # Paint the slats as a set, so the rubber channels still break the service stripe.
        for i, y in enumerate((-2.28, -.80)):
            patch(m, at, y - .66, y + .66, 2.20, 2.723, secondary)
            patch(m, at, y - .66, y + .66, 2.664, 2.723, accent)
            word(at(y, 2.435), 'NORRBO' if (i == 0) == (s > 0) else 'SERVICE', .177, cream, HEAVY, 1.075, rim=.008, outside=blue)
        word(at(-1.54, 3.262), 'TYRES    •    TOOLS    •    TOWING', .082, blue, BOLD, 2.40, rim=.006, outside=cream)
        word(at(-2.62, 1.80), 'KITCHEN SINK', .075, blue, BOLD, .66)
        for t in range(3):
            y = 2.453 + t * .097
            m.polygon([at(y, 1.455), at(y + .059, 1.455), at(y + .233, 1.625), at(y + .174, 1.625)],
                      fill=accent if t == 0 else secondary)
        word(at(.492, 2.548), 'SERVICE', .058, blue, BLACK, wide=.481, gap=1, rim=.005, outside=cream)
    word(side('F')(0, 3.32), 'NORRBO', .15, blue, HEAVY); word(side('F')(0, 2.075), 'NORRBO', .06, blue, BLACK, gap=1)
    at = side('B')
    patch(m, at, -1.24, 1.24, 2.756, 2.911, secondary)
    patch(m, at, -1.24, 1.24, 2.911, 2.946, accent)
    word(at(-.72, 3.04), 'KITCHEN SINK', .055, blue, BOLD, .80)
    for s in (-1, 1):
        for x in (.45, .62, .79, .96):
            m.polygon([at(s * x, 2.769), at(s * (x + .086), 2.769), at(s * (x + .163), 2.883), at(s * (x + .077), 2.883)], fill=accent)
    word(at(-.72, 3.22), 'NORRBO', .13, blue, HEAVY, .80); word(at(.72, 3.22), 'SERVICE', .13, blue, HEAVY, .80); word(at(.72, 3.04), 'TYRES, TOOLS, TOWING', .045, blue, BOLD, .80)
    number('roof', side('T')(0, 1.96), .84, .56, cream, blue)
    save('NORRBO', (30, 12, 19, 23), 'S I N K  1', 'WIPER  LAMPS  HEAT  WINCH  AIR', 'NORRBO')


def marketday():
    cream, red, ink, pale = (250, 246, 232, 255), (200, 56, 34, 255), (28, 62, 34, 255), (120, 164, 74, 255)
    def drawn(o, k, tip):
        """a leek lying down, its leaves blown back; k dots long"""
        X, Y = o; s = tip
        for i, (dy, long) in enumerate(((-.17, .92), (.16, .88), (-.09, 1), (.09, .98), (0, 1.03))): d.polygon([(X + s * .42 * k, Y + dy * .15 * k), (X + s * .72 * k, Y + (dy * .9 - .04) * k), (X + s * long * k, Y + dy * 1.35 * k), (X + s * .70 * k, Y + (dy * .9 + .05) * k), (X + s * .42 * k, Y + (dy * .15 + .05) * k)], fill=((66, 122, 58, 255), (84, 142, 66, 255))[i % 2])
        a, b = sorted((X + s * .06 * k, X + s * .48 * k)); d.rounded_rectangle((a, Y - .055 * k, b, Y + .065 * k), radius=.05 * k, fill=cream, outline=pale, width=max(2, round(.008 * k)))
        for i in range(4): d.line([(X + s * .07 * k, Y + (i - 1.5) * .02 * k), (X - s * .03 * k, Y + (i - 1.5) * .045 * k)], fill=pale, width=max(2, round(.008 * k)))
    for s, name in ((1, 'R'), (-1, 'L')):
        at = side(name); patch(m, at, .8, 2.75, 1.0, 1.735, secondary); patch(m, at, .8, 2.75, 1.735, 1.77, accent)
        number('door' + name, at(1.76, 1.885), .44, .28, cream, ink)
        drawn(at(1.365, 1.639), .69 * M, s)
        patch(m, at, 1.02, 2.58, 1.688, 1.704, accent)
    for name in ('F', 'B'):
        at = side(name); patch(m, at, -1.1, 1.1, 1.0, 1.735, secondary); patch(m, at, -1.1, 1.1, 1.735, 1.77, accent)
    at = side('F'); word(at(0, 1.905), 'KITAMI', .075, cream, BLACK, gap=1); word(at(0, 2.80), 'LEEK', .075, cream, BLACK, gap=2)
    number('roof', side('T')(1.72, 0), .74, .56, cream, ink, -math.pi / 2)
    for name, a0 in (('awningR', -2.72), ('awningL', -2.72)):                    # stripes from the ridge to the lip, a scallop wide
        at = side(name)
        for i in range(13): patch(m, at, a0 + i * 3.56 / 13, a0 + (i + 1) * 3.56 / 13, -.02, 1.70, secondary if i % 2 else accent)
        for i in range(13):
            def hem(j):
                u = j / 32
                return at(a0 + (i + u) * 3.56 / 13, 1.495 + .1 * math.sqrt(max(0, 4 * u * (1 - u))))
            d.line([hem(j) for j in range(33)], fill=(94, 44, 25, 152), width=round(.010 * M))
            for j in range(1, 32, 3): d.line([hem(j), hem(j + 1)], fill=cream, width=round(.005 * M))
        for w in (1.395, 1.416): d.line([at(-2.72, w), at(.84, w)], fill=(94, 44, 25, 108), width=round(.007 * M))
    for name in ('gableF', 'gableB'):
        at = side(name)
        patch(m, at, -1.4, 1.4, 2.8, 3.46, secondary)
        patch(m, at, -1.4, 1.4, 2.90, 2.921, accent)
        d.line([at(-1.135, 2.95), at(0, 3.360), at(1.135, 2.95)], fill=red, width=round(.013 * M))
    at = side('gableF'); word(at(0, 3.13), 'FRESH LEEKS', .17, ink, wide=1.25); drawn(at(.62, 2.975), .42 * M, 1); drawn(at(-.62, 2.975), .42 * M, -1); word(at(0, 2.965), 'EVERY DAY', .06, red, BOLD)
    at = side('gableB'); word(at(0, 3.12), 'THANK YOU', .15, ink, wide=1.2); word(at(0, 2.96), 'MIND THE CARROTS', .065, red, BOLD)
    m.rectangle((.975 * N, .975 * N, N, N), fill=secondary)                       # the peak over the pane
    def prices(p):
        for i, (what, much) in enumerate((('LEEKS', '3'), ('CARROTS', '1'), ('CABBAGE', '2'), ('TOMATOES', '4'), ('TURNIPS', '2'), ('POTATOES', '1'))):
            x, y = 12 + i % 3 * 250, 724 + i // 3 * 142; p.rectangle((x, y, x + 238, y + 130), fill='#f4efdf'); p.text((x + 119, y + 34), what, font=clocks.font(BLACK, 46), fill='#23452a', anchor='mm'); p.text((x + 119, y + 90), much, font=clocks.font(HEAVY, 78), fill='#c2391f', anchor='mm')
    save('KITAMI', (35, 14, 24, 28), 'L E E K  1', 'WIPER  FAN  LAMPS  HEAT  RADIO', 'KITAMI', prices)


def greatgrandad():
    cream, gold, ink = (240, 230, 204, 255), (214, 178, 104, 255), (58, 24, 20, 255); spots()
    for s, name in ((1, 'R'), (-1, 'L')):
        at = side(name); patch(m, at, -.4, 1.14, 2.025, 2.095, secondary); number('door' + name, at(.42, 1.66), .46, .32, cream, ink)
        coachlines(at, .42, 2.096, gold, ink)
        way = [at(1.13 + i * .08, 1.725 - .02 * (1.13 + i * .08) - .10 * max(0, (i - 12) / 8) ** 2) for i in range(21)]; d.line(way, fill=gold, width=round(.012 * M), joint='curve'); word(at(2.42, 1.76), 'WADE', .06, gold, BLACK, gap=1)
    patch(m, side('F'), -1.1, 1.1, 2.025, 2.095, secondary)
    at = side('T'); d.line([at(1.14, 0), at(2.86, 0)], fill=(40, 16, 14, 170), width=round(.008 * M)); number('bonnet', at(2.04, 0), .56, .42, cream, ink, -math.pi / 2)
    # canvas and tweed: his own picture, for neither of them shines
    k = .266 * 1024; im = cloth((206, 194, 160)); p = ImageDraw.Draw(im); at = lambda y, z: (10 + (y + 3.20) * k, .655 * 1024 - (z - 1.58) * k)
    for y in (-3.02, -2.26, -1.10, -.58): a, b = at(y, 1.5), at(y, 4.03); p.line([a, b], fill=(172, 160, 126), width=2)                    # the seams
    for text, high, z, name in (('STILL GOING', .235, 2.43, HEAVY), ('SINCE 1954', .10, 2.16, BOLD)): p.text(at(-1.76, z), text, font=clocks.font(name, high * k / .70), fill=(122, 58, 46), anchor='mm')
    for z in (1.644, 1.674, 2.706, 2.728):
        p.line([at(-3.19, z), at(-.407, z)], fill=(156, 130, 90), width=2)
    for y in (-2.36, -1.15):
        for dy in (-.10, 0, .10):
            p.line([at(y + dy - .036, 2.16), at(y + dy, 2.16)], fill=(137, 88, 50), width=4)
    for y, z, w, h, col, turn in ((-2.86, 2.02, .32, .24, (138, 122, 92), 9), (-.70, 2.58, .26, .26, (120, 134, 128), -12), (-1.95, 3.45, .42, .30, (150, 96, 74), 6)):       # mended
        q = Image.new('RGBA', (120, 120)); e = ImageDraw.Draw(q); a, b = w * k / 2, h * k / 2; e.rectangle((60 - a, 60 - b, 60 + a, 60 + b), fill=(*col, 255)); e.rectangle((60 - a + 4, 60 - b + 4, 60 + a - 4, 60 + b - 4), outline=(240, 234, 214, 255), width=1)
        for i in range(-30, 31, 2): e.line([(60 + i * 3, 0), (60 + i * 3 + 2, 120)], fill=(0, 0, 0, 0) if abs(i * 3) > a else (*[c - 8 for c in col], 90))
        q = q.rotate(turn, Image.BICUBIC); X, Y = at(y, z); im.paste(q, (round(X - 60), round(Y - 60)), q)
    from PIL import ImageFilter
    p.rectangle((0, 676, 1024, 1024), fill=(104, 93, 70)); dots = p; import random; rnd = random.Random(1954)
    for y in range(676, 1024, 6):                                                # herringbone, then the check over it
        for x in range(0, 720, 3): v = rnd.randint(-10, 10) + (12 if ((x // 3 + (y // 6 if (x // 18) % 2 else -(y // 6))) % 4) < 2 else -10); dots.line([(x, y), (x + (3 if (x // 18) % 2 else -3), y + 5)], fill=(104 + v, 93 + v, 70 + v), width=2)
    for i in range(14): x = 10 + i * .20 * k; p.line([(x, 676), (x, 1024)], fill=(160, 148, 112), width=4); p.line([(x + 9, 676), (x + 9, 1024)], fill=(92, 58, 44), width=2)
    for i in range(7): y = 681 + i * .20 * k + .10 * k; p.line([(0, y), (720, y)], fill=(160, 148, 112), width=4); p.line([(0, y + 9), (720, y + 9)], fill=(92, 58, 44), width=2)
    # The two right-hand corners hold his clock face and the tartan throw on the rocking chair.
    p.ellipse((784, 6, 1012, 234), fill='#f3e5bb', outline='#694426', width=10)
    for i in range(60):
        a = math.pi * i / 30
        def polar(r): return (898 + r * math.sin(a), 120 - r * math.cos(a))
        p.line([polar(94), polar(101)], fill='#48361c', width=2)
        if i % 5 == 0:
            p.text(polar(70), str(i // 5 or 12), font=clocks.font('DejaVuSerif-Bold', 21), fill='#342218', anchor='mm')
    # Both colours show through where a thread crosses another.
    warp = Image.new('RGB', (240, 344), '#a3392e')
    weft = warp.copy()
    across, down = ImageDraw.Draw(weft), ImageDraw.Draw(warp)
    for i in range(11):
        for t, col, w in [(0, '#6b2722', 18), (17, '#34342d', 10), (24, '#ffebbd', 4), (34, '#e47751', 2)]:
            x, y = 4 + i * 43 + t, 10 + i * 33 + t * .77
            down.line([(x, 0), (x, 343)], fill=col, width=w)
            across.line([(0, y), (239, y)], fill=col, width=round(w * .77))
    im.paste(Image.blend(warp, weft, .5), (784, 680))
    im.save(here / 'cloth_col.webp', quality=86, method=6)
    save('WADE', (30, 12, 20, 24), 'O L D  5 4', 'WIPER  LAMPS  HEAT  WIRELESS  TEA', 'WADE')


def centopiedi():
    cream, ink = (246, 243, 226, 255), (32, 46, 18, 255); spots(); cut = [1.36 - .15 + i * (-3.42 - 1.36) / 6 for i in range(7)]; low = lambda y: 1.62 - .10 * max(0, y - 2.45)
    for s, name in ((1, 'R'), (-1, 'L')):
        at = side(name); m.polygon([at(1.26, 1.62), at(2.45, 1.62), at(3.1, low(3.1)), at(3.1, 1.0), at(1.26, 1.0)], fill=secondary); number('door' + name, at(1.98, 1.785), .42, .25, cream, ink)
        for i in range(6):
            y = (cut[i] + cut[i + 1]) / 2
            if i % 2: patch(m, at, cut[i + 1], cut[i], 1.0, 2.9, secondary)
            a, b = at(y, 2.12); r = .150 * M
            m.ellipse((a - r, b - r, a + r, b + r), fill=accent)
            d.ellipse((a - r, b - r, a + r, b + r), outline=(44, 61, 24, 173), width=round(.010 * M))
            d.arc((a - r * .80, b - r * .80, a + r * .80, b + r * .80), 213, 289, fill=cream, width=round(.012 * M))
            for u, size in ((.228, .036), (.31, .019)):
                x, z = at(y - u, 2.076 - u * .215)
                m.ellipse((x - M * size, z - M * size, x + M * size, z + M * size), fill=accent)
            patch(m, at, y - .25, y + .25, 1.805, 1.821, primary if i % 2 else secondary)
        word(at(cut[2] / 2 + cut[1] / 2, 1.72), 'BRENTA', .085, cream, BLACK, wide=.56); word(at(cut[3] / 2 + cut[2] / 2, 1.72), 'CENTOPIEDI', .085, ink, BLACK, wide=.56)
    at = side('T')
    for i in (1, 3, 5): patch(m, at, cut[i + 1], cut[i], -1.3, 1.3, secondary)
    for i in range(6):
        for x in (-.62, .62): a, b = at((cut[i] + cut[i + 1]) / 2, x); r = .13 * M; m.ellipse((a - r, b - r, a + r, b + r), fill=accent)
    number('roof', at(1.78, 0), .66, .50, cream, ink, -math.pi / 2)
    at = side('F'); patch(m, at, -1.3, 1.3, .9, 1.575, secondary); word(at(0, 1.80), 'BRENTA', .085, ink, BLACK, gap=1)
    # A little version of the whole lorry on its last segment, with six spots in the player's colours.
    at = side('B')
    patch(m, at, -1.20, 1.20, 1.195, 2.49, secondary)
    for z in (1.328, 2.232):
        patch(m, at, -1.18, 1.18, z, z + .026, primary)
    for i in range(6):
        x = -.59 + .23 * i
        bottom = 1.829 + .036 * math.sin(i * 1.34)
        card(m, at, x - .118, x + .119, bottom, bottom + .206, .085, fill=primary)
        card(d, at, x - .118, x + .119, bottom, bottom + .206, .085, outline=ink, width=5)
        card(m, at, x - .049, x + .049, bottom + .057, bottom + .155, .049, fill=accent)
        d.line([at(x, bottom - .009), at(x + .026, bottom - .043), at(x + .084, bottom - .043)], fill=cream, width=7)
    for x in (.48, .592):
        card(d, at, x - .047, x + .047, 2.029, 2.129, .047, fill=cream, outline=ink, width=3)
        card(d, at, x - .008, x + .028, 2.062, 2.11, .018, fill=ink)
    word(at(0, 1.561), 'CENTOPIEDI', .139, cream, HEAVY, wide=1.348, gap=1, rim=.011, outside=ink)
    save('BRENTA', (30, 12, 20, 25), 'C E N T O  6', 'WIPER  FAN  LAMPS  HEAT  FEEL', 'BRENTA')


def soup(at, y, z, wide):
    """One steaming bowl, as painted on the side of the van."""
    x, b = at(y, z)
    r = wide * M / 2
    d.chord((x - r, b - .6 * r, x + r, b + 1.09 * r), 0, 180, fill='#b83b2c', outline='#76251e', width=max(1, round(r * .038)))
    d.ellipse((x - r, b + .065 * r, x + r, b + .34 * r), fill='#fff4d7')
    d.ellipse((x - .85 * r, b + .158 * r, x + .85 * r, b + .31 * r), fill='#e99838')
    for i in (-1, 0, 1):
        d.line([(x + r * (i * .46 + .105 * math.sin(j / 3)), b - r * (.01 + j / 20))
                for j in range(18)], fill='#27536b', width=max(2, round(r * .081)))
    d.line((x - r * 1.05, b + r, x + r * 1.05, b + r), fill='#27536b', width=max(2, round(r * .073)))


def soupkitchen():
    cream, blue, gold = (250, 246, 234, 255), (30, 72, 98, 255), (230, 176, 32, 255); spots()
    for name in ('R', 'L', 'F', 'B'):
        at = side(name); a, b = (-3.12, 2.92) if name in 'RL' else (-1.27, 1.27); patch(m, at, a, b, 1.05, 1.42, secondary); patch(m, at, a, b, 1.42, 1.455, accent)
    for s, name in ((1, 'R'), (-1, 'L')):
        at = side(name); number('door' + name, at(2.10, 1.885), .50, .34, cream, blue)
        for y in ((-2.58, -.94, -.32, .30) if s > 0 else (-.94, -.32, .30)): card(d, at, y - .28, y + .28, 1.485, 1.955, .02, outline=line, width=round(.009 * M))
        word(at(-1.02, 3.375), 'THE KITCHEN SINK' if s > 0 else 'EVERYTHING BUT', .162, blue, HEAVY, 2.84, rim=.008, outside=cream)
        for y in (-2.72, .689): soup(at, y, 3.363, .207)
        soup(at, 2.524, 1.838, .243)
        patch(m, at, -3.089, 1.102, 1.993, 2.045, secondary)
        for i in range(35):
            y = -3.089 + .12 * i
            patch(m, at, y, y + .061, 1.993, 2.045, accent)
        if s > 0:
            card(d, at, -1.214, -.671, 1.543, 1.897, .027, fill=blue)
            word(at(-.946, 1.792), 'HOT', .072, gold, BLACK, gap=1)
            word(at(-.946, 1.653), 'SOUP', .104, cream, HEAVY, .440)
    word(side('F')(0, 3.34), 'NORRBO SERVICE', .20, blue, HEAVY, 2.0); word(side('F')(0, 2.075), 'NORRBO', .06, blue, BLACK, gap=1)
    at = side('B')
    for x, text in ((-.70, 'SOUP'), (.70, 'KITCHEN')):
        word(at(x, 3.167), text, .145, blue, HEAVY, .838, rim=.009, outside=cream)
        soup(at, x, 2.909, .260)
    for s in (-1, 1):
        for h in (2.846, 2.881):
            patch(m, at, s * .28, s * .521, h, h + .018, secondary)
            patch(m, at, s * .883, s * 1.14, h, h + .018, secondary)
    patch(m, at, -1.218, 1.218, 3.303, 3.351, accent)
    number('roof', side('T')(0, 2.0), .84, .64, cream, blue)
    # tiles as wide as the picture: thirteen to a row, eight rows; under them the board
    im = Image.new('RGB', (1024, 1024), (128, 126, 120)); p = ImageDraw.Draw(im); w = 1024 / 13; import random; rnd = random.Random(1985)
    for i in range(13):
        for j in range(8):
            v = rnd.randint(-9, 5); c = (43 + v, 106 + v, 140 + v) if (i * 5 + j * 3) % 11 == 0 else (236 + v, 234 + v, 224 + v); x, y = i * w, j * w; p.rounded_rectangle((x + 2, y + 2, x + w - 2, y + w - 2), radius=5, fill=c); p.line([(x + 8, y + 7), (x + w - 14, y + 7)], fill=tuple(min(255, q + 14) for q in c), width=2)
            if (i * 5 + j * 3) % 11 == 0: a, b = x + w / 2, y + w / 2; p.polygon([(a, b - 22), (a + 8, b - 8), (a + 22, b), (a + 8, b + 8), (a, b + 22), (a - 8, b + 8), (a - 22, b), (a - 8, b - 8)], outline=(236, 234, 224), width=3)
    p.rectangle((0, 650, 1024, 1024), fill=(36, 44, 42))
    for text, y, high, col in (('TODAY', 712, 34, (232, 200, 90)), ('SOUP', 775, 56, (240, 240, 232)), ('TOMORROW', 860, 34, (232, 200, 90)), ('SOUP', 925, 56, (240, 240, 232))): p.text((246, y), text, font=clocks.font('FiraSans-HeavyItalic', high), fill=col, anchor='mm')
    # A chalk rule down the edges. Leave his two-day menu just as it is.
    chalk = (239, 228, 196)
    p.rounded_rectangle((31, 684, 459, 983), radius=14, outline=chalk, width=4)
    for a, b in [(54, 209), (283, 438)]:
        p.line((a, 820, b, 820), fill=chalk, width=3)
    p.polygon([(246, 810), (265, 820), (246, 830), (227, 820)], fill=(231, 184, 70))
    im.save(here / 'kitchen_col.webp', quality=88, method=6)
    save('NORRBO', (30, 12, 19, 23), 'S O U P  2', 'WIPER  LAMPS  HEAT  OVEN  KETTLE', 'NORRBO')



globals()[ID]()
