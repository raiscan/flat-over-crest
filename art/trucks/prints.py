"""Everything that is printed on the Leek, the Grandad, the Millepiedi and the Kitchen Sink: the livery in the player's three colours, the lettering, two dials, a number plate. `python3 prints.py leek`; called by the truck's own script. Where a side of the truck lies on the sheet, and how large, stands in sheets.json. (The Daft has print.py.)"""
import json, math, shutil, sys
from pathlib import Path
from PIL import Image, ImageDraw
sys.dont_write_bytecode = True
sys.path.insert(0, 'art/cockpit')
import paint as clocks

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
    X, Y = where; w, h = wide * M / 2, high * M / 2; w, h = (h, w) if angle else (w, h); d.rounded_rectangle((X - w, Y - h, X + w, Y + h), radius=.05 * M, fill=ground, outline=edge, width=round(.018 * M))
    places.append(dict(name=name, u=X / N, v=Y / N, width=wide * M / N * .80, height=high * M / N * .74, angle=angle, color=list(ink)))
def save(maker, rev, plate, keys, boss, more=None):
    """rev: the last number of the rev counter in hundreds, where the green ends, where the red begins"""
    mask.save(here / 'livery_mask.png', optimize=True); film.save(here / 'livery_decals.webp', quality=88, method=6, alpha_quality=90); (here / 'number.json').write_text(json.dumps(places, indent=1) + '\n', newline='\n')
    panel = Image.new('RGB', (1024, 1024), '#17191c'); p = ImageDraw.Draw(panel); old = dict(ink=(236, 230, 206), ground=(16, 17, 17)); last, a, b, red = rev
    panel.paste(clocks.face(384, last, 5, 4, title=maker, unit='x 100', red=red, zone=[(a, b, (44, 150, 92)), (red, last, (210, 50, 22))], **old), (0, 0)); panel.paste(clocks.face(384, 180, 20, 3, title=maker, unit='km/h', numsize=.12, **old), (384, 0))
    for y, ground in ((394, '#ebece7'), (519, '#ffbd27')): p.rounded_rectangle((10, y, 466, y + 100), fill=ground, radius=5); p.text((238, y + 48), plate, font=clocks.font(clocks.CB, 90), fill='#181a1b', anchor='mm')
    p.text((245, 682), keys, font=clocks.font(clocks.CB, 29), fill='#f3eee5', anchor='mm'); p.text((896, 888), boss, font=clocks.font(HEAVY, 70), fill='#fcefe1', anchor='mm')
    if more: more(p)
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


def leek():
    white, pale, dark = (244, 243, 232, 255), (150, 188, 92, 255), (24, 52, 28, 255); spots()
    # white at the root, pale green, dark green at the top: that is all there is of a leek
    low = lambda y: 1.50 + .10 * max(0, min(1, (2.75 - y) / 5.3)) * 3                # the line rises towards the tail
    for s, name in ((1, 'R'), (-1, 'L')):
        at = side(name); ys = [.8 + i * .1 for i in range(21)]
        m.polygon([at(y, low(y)) for y in ys] + [at(2.8, 1.0), at(.8, 1.0)], fill=secondary)
        for a, b in ((.0, .055), (.095, .125), (.16, .175)): m.polygon([at(y, low(y) + a) for y in ys] + [at(y, low(y) + b) for y in reversed(ys)], fill=accent if a < .05 else secondary)
        number('door' + name, at(1.55, 1.885), .46, .30, white, dark)
        at = side('bed' + name); ys = [-2.7 + i * .1 for i in range(33)]; m.polygon([at(y, low(y)) for y in ys] + [at(.5, 1.0), at(-2.7, 1.0)], fill=secondary)
        for a, b in ((.0, .055), (.095, .125), (.16, .175)): m.polygon([at(y, min(1.79, low(y) + a)) for y in ys] + [at(y, min(1.79, low(y) + b)) for y in reversed(ys)], fill=accent if a < .05 else secondary)
    at = side('F'); patch(m, at, -1.1, 1.1, 1.0, low(2.75), secondary); patch(m, at, -1.1, 1.1, low(2.75), low(2.75) + .055, accent); word(at(0, 1.855), 'KITAMI', .085, white, BLACK, gap=1)
    at = side('B'); patch(m, at, -1.08, 1.08, 1.0, 1.79, secondary); word(at(0, 1.475), 'KITAMI', .17, dark, HEAVY)
    number('roof', side('T')(1.62, 0), .60, .46, white, dark, -math.pi / 2)
    # the canvas, its own picture: 340 dots to a metre
    k = .332 * 1024; im = cloth((58, 82, 52), .22); p = ImageDraw.Draw(im); at = lambda y, z: (10 + (y + 2.58) * k, .86 * 1024 - (z - 1.62) * k)
    for y in (-2.36, -1.60, -.86, -.12): a, b = at(y, 1.6), at(y, 4.0); p.line([a, b], fill=(46, 66, 42), width=2)
    p.text(at(-1.36, 2.32), 'KITAMI', font=clocks.font(HEAVY, .30 * k / .70), fill=(222, 222, 206), anchor='mm'); p.text(at(-1.36, 2.00), 'FARM TRUCKS', font=clocks.font(BOLD, .088 * k / .70), fill=(150, 182, 98), anchor='mm')
    im.save(here / 'cloth_col.webp', quality=86, method=6)
    save('KITAMI', (35, 14, 24, 28), 'L E E K  1', 'WIPER  FAN  LAMPS  HEAT  RADIO', 'KITAMI')


def grandad():
    cream, gold, ink = (240, 230, 204, 255), (206, 168, 92, 255), (58, 20, 18, 255); spots()
    belt = 2.09                                                                  # two colours, as on a bus: the upper half and the roof in the second
    for s, name in ((1, 'R'), (-1, 'L')):
        at = side(name); patch(m, at, -.4, 1.16, belt, 3.05, secondary); d.line([at(-.4, belt), at(1.16, belt)], fill=gold, width=round(.018 * M)); d.line([at(-.4, belt - .05), at(1.16, belt - .05)], fill=gold, width=round(.007 * M)); number('door' + name, at(.40, 1.70), .46, .32, cream, ink)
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
        for col, z, h in ((accent, 1.86, .055),): m.polygon([at(-.1, z), at(-3.5, z), at(-3.5, z + h), at(-.1, z + h)], fill=col)
        m.polygon([at(1.2, 1.40), at(2.35, 1.46), at(3.1, 1.46), at(3.1, 1.0), at(1.2, 1.0)], fill=secondary); m.polygon([at(1.2, 1.40), at(2.35, 1.46), at(3.1, 1.46), at(3.1, 1.505), at(2.35, 1.505), at(1.2, 1.445)], fill=accent)
        number('door' + name, at(1.95, 1.745), .52, .30, white, ink); number('side' + name, at(-1.795, 1.60), .42, .30, white, ink)
    at = side('F'); patch(m, at, -1.3, 1.3, 1.0, 1.46, secondary); patch(m, at, -1.3, 1.3, 1.46, 1.505, accent); word(at(0, 1.825), 'BRENTA', .085, ink, BLACK, gap=1)
    at = side('B'); patch(m, at, -1.3, 1.3, 1.0, 1.32, secondary); word(at(0, 1.945), 'MILLEPIEDI', .055, ink, BLACK, gap=1)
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
        word(at(-1.54, 3.262), 'NORRBO SERVICE', .130, blue, HEAVY, 2.9); word(at(-2.62, 1.80), 'KITCHEN SINK', .055, blue, BOLD, .60)
    word(side('F')(0, 3.32), 'NORRBO', .15, blue, HEAVY); word(side('F')(0, 2.075), 'NORRBO', .06, blue, BLACK, gap=1)
    at = side('B'); word(at(-.72, 3.22), 'NORRBO', .13, blue, HEAVY, .80); word(at(.72, 3.22), 'SERVICE', .13, blue, HEAVY, .80); word(at(.72, 3.04), 'TYRES, TOOLS, TOWING', .045, blue, BOLD, .80)
    number('roof', side('T')(0, 1.96), .84, .56, cream, blue)
    save('NORRBO', (30, 12, 19, 23), 'S I N K  1', 'WIPER  LAMPS  HEAT  WINCH  AIR', 'NORRBO')


globals()[ID]()
