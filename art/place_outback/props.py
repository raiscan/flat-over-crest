"""What people have put into the red land, in the format of the game's other props: assets/props/outback.glb
roadhouse  the only house for a day's drive: tin roof, a deep veranda, a bench, two gas bottles; its front looks along -z
bowser     an old fuel pump;  tank  rain water on a stand of beams;  windmill  the tower only: what turns on it is made in src/gfx/outback/shapes.ts
mailbox0..3  letter boxes for people who live far off: an oil drum, a milk can, an old suitcase, a microwave oven
sign_roo, sign_croc, sign_boomerang  yellow boards that warn of things;  sign_nothing  says what comes next
All pictures on the boards are drawn here, corner by corner. Run from the root of the checkout: python art/place_outback/props.py"""
import sys
from math import cos, pi, sin, tau
from pathlib import Path
from random import Random

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'art/props'))
from materials import *
from mesh import Mesh, rgb, save_glb

TIN, RUST, POST, YELLOW, INK, CREAM = '9a9c98', '8a5638', '8c7a66', 'f0b41c', '14130f', 'dccfae'


# ------------------------------------------------------------------------------------------------ flat pictures
def ears(ps):
    """triangles of any outline that does not cross itself (counter-clockwise)"""
    left, out = list(range(len(ps))), []
    side = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    if sum(ps[i - 1][0] * ps[i][1] - ps[i][0] * ps[i - 1][1] for i in range(len(ps))) < 0: left.reverse()
    while len(left) > 3:
        for i in range(len(left)):
            a, b, c = left[i - 1], left[i], left[(i + 1) % len(left)]
            if side(ps[a], ps[b], ps[c]) <= 1e-12 or any(min(side(ps[a], ps[b], ps[p]), side(ps[b], ps[c], ps[p]), side(ps[c], ps[a], ps[p])) >= 0 for p in left if p not in (a, b, c)): continue
            out.append((a, b, c)); left.pop(i); break
        else: raise ValueError('this outline crosses itself')
    return out + [tuple(left)]


def drawn(m, ps, z, col, size=1., at=(0., 0.)):
    """an outline on a board that looks along -z: x runs to the right for whoever reads it"""
    pts = [(-(x * size + at[0]), y * size + at[1], z) for x, y in ps]
    m.poly(pts, PLAIN, col, normals=[(0, 0, -1)] * len(ps), faces=[(a, c, b) if (ps[b][0] - ps[a][0]) * (ps[c][1] - ps[a][1]) - (ps[b][1] - ps[a][1]) * (ps[c][0] - ps[a][0]) < 0 else (a, b, c) for a, b, c in ears(ps)])


# in the middle of a leap, to the right
ROO = [(.92, .50), (.86, .57), (.76, .60), (.74, .74), (.69, .75), (.67, .62), (.58, .55), (.46, .44), (.28, .38), (.06, .34), (-.16, .22), (-.34, .04), (-.58, -.04), (-.92, .02), (-.95, -.03), (-.60, -.14), (-.34, -.10), (-.22, -.12), (-.34, -.30),
       (-.52, -.46), (-.46, -.52), (-.22, -.38), (-.06, -.16), (.10, -.06), (.24, .02), (.34, .06), (.42, -.10), (.52, -.12), (.50, -.05), (.46, .10), (.54, .26), (.68, .42), (.84, .44)]
CROC = [(.98, .02), (.94, .10), (.62, .16), (.92, .34), (.88, .40), (.50, .30), (.40, .38), (.30, .30), (.05, .26), (-.10, .32), (-.20, .24), (-.36, .24), (-.44, .16), (-.62, .12), (-.92, -.06), (-.98, -.16), (-.66, -.06), (-.40, -.06), (-.42, -.22), (-.28, -.22), (-.22, -.08), (.10, -.08), (.10, -.22), (.24, -.22), (.28, -.05), (.52, .00)]
STICK = [(-.62, -.42), (-.50, -.50), (-.34, -.10), (-.10, .12), (.22, .22), (.62, .20), (.70, .32), (.60, .40), (.18, .44), (-.24, .32), (-.50, .06)]
FONT = {'N': '10001 11001 10101 10011 10001', 'O': '01110 10001 10001 10001 01110', 'T': '11111 00100 00100 00100 00100', 'H': '10001 10001 11111 10001 10001', 'I': '1 1 1 1 1', 'G': '01111 10000 10111 10001 01111', '3': '11110 00001 01110 00001 11110', '0': '01110 10001 10001 10001 01110', 'K': '10010 10100 11000 10100 10010', 'M': '10001 11011 10101 10001 10001', ' ': '00 00 00 00 00',
        'C': '01111 10000 10000 10000 01111', 'E': '11111 10000 11110 10000 11111'}


def words(m, text, y, z, dot, col, center=0):
    rows = [FONT[c].split() for c in text]; wide = sum(len(r[0]) + 1 for r in rows) - 1; x = center / dot - wide / 2
    for r in rows:
        for j, line in enumerate(r):
            k = 0
            while k < len(line):      # dots side by side become one bar
                if line[k] == '0': k += 1; continue
                e = k
                while e < len(line) and line[e] == '1': e += 1
                a, b, t = (x + k) * dot, (x + e) * dot, y - j * dot; drawn(m, [(a, t - dot), (b, t - dot), (b, t), (a, t)], z, col); k = e
        x += len(r[0]) + 1


def warning(picture, size, lod):
    """a square standing on its corner, on one bent post"""
    m = Mesh(); r, cy = .46, 1.72; m.beam((0, -.5, .03), (.03, cy + .30, .02), .034, .034, ZINC, TIN, sides=(7, 5, 3)[lod], closed=False)
    square = lambda q: [(0, -q), (q, 0), (0, q), (-q, 0)]
    drawn(m, square(r), -.012, INK, at=(0, cy)); drawn(m, square(r - .03), -.015, YELLOW, at=(0, cy)); m.poly([(0, cy - r, .004), (r, cy, .004), (0, cy + r, .004), (-r, cy, .004)], ZINC, TIN, normals=[(0, 0, 1)] * 4)
    if lod < 2: drawn(m, picture, -.018, INK, size, (0, cy - .01))
    else: drawn(m, [(-.2, cy - .06), (.2, cy - .06), (.2, cy + .10), (-.2, cy + .10)], -.018, INK)
    if lod == 0:
        for x, y in ((.16, .20), (-.06, -.31), (.27, -.06)): m.beam((x, cy + y, -.012), (x, cy + y, -.022), .013, .011, PLAIN, '3a2a1c', sides=5)      # somebody has shot at it, long ago
    return m


def nothing(lod):
    m = Mesh(); w, h, cy = 1.75, .92, 1.45
    for x in (-.62, .62): m.beam((x, -.5, .05), (x, cy + h / 2, .05), .05, .045, BARK, POST, sides=(6, 4, 3)[lod])
    m.box(0, cy, 0, w, h, .03, PLAIN, '1c4a34'); m.box(0, cy, -.004, w - .06, h - .06, .03, PLAIN, 'e8e2cf'); m.box(0, cy, -.007, w - .10, h - .10, .03, PLAIN, '1f5239')
    if lod < 2: words(m, 'NOTHING', cy + .30, -.026, .040, 'efe9d8'); words(m, '300 KM', cy - .06, -.026, .044, 'efe9d8')
    else: m.box(0, cy + .20, -.012, 1.35, .16, .03, PLAIN, 'b9c0ae'); m.box(0, cy - .17, -.012, 1.05, .18, .03, PLAIN, 'b9c0ae')
    return m


# ------------------------------------------------------------------------------------------------ things
def waves(m, z0, y0, z1, y1, col, lod):
    """Galvanised sheets, some replaced, with rust starting at the low edge. Only the top needs fluting."""
    n = (64, 3, 1)[lod]
    rng = Random(round(z1 * 50))
    order = 1 if z1 < z0 else -1
    for i in range(n):
        a, b = -6.65 + 13.3 * i / n, -6.65 + 13.3 * (i + 1) / n
        u = .017 * (-1 if i % 2 else 1) if lod == 0 else 0
        if i % (8 if lod == 0 else 1) == 0:
            shade = rng.uniform(.87, 1.09)
            sheet = tuple(v * shade for v in rgb(col))
        rust = rng.uniform(.35, .84) if i % 8 in (0, 1) and lod == 0 else .09
        lip = tuple(v + (q - v) * rust for v, q in zip(sheet, rgb(RUST)))
        # From the low edge to the ridge. The two halves of the gable face opposite ways.
        ps = [(a, y1 + u, z1), (a, y0 + u, z0), (b, y0 - u, z0), (b, y1 - u, z1)]
        m.poly(ps[::order], ZINC, [lip, sheet, sheet, lip][::order], uv=[(x / 1.7, z / 1.7) for x, _, z in ps[::order]])
    under = [(-6.65, y1 - .025, z1), (-6.65, y0 - .025, z0), (6.65, y0 - .025, z0), (6.65, y1 - .025, z1)]
    m.poly(under[::-order], ZINC, '807971', uv=[(x / 2, z / 2) for x, _, z in under[::-order]])


TEAL, OXIDE, BONE, SUN = '39736b', 'b63623', 'f5e6c5', 'ffb630'


def petrol_sign(m, lod):
    """The old enamel board stands clear of the veranda on two angle irons."""
    z = -4.94
    for x in (-1.87, 1.87):
        m.beam((x, 2.48, z + .04), (x, 2.68, z + .04), .048, .048, ZINC, '725444', sides=3, closed=False)
    m.box(0, 3.21, z, 5.16, 1.12, .12, PAINT, BONE)
    m.patch([(-2.53, 2.70, z - .065), (-2.53, 3.72, z - .065), (2.53, 3.72, z - .065), (2.53, 2.70, z - .065)], PAINT, OXIDE)
    # Wide, square-ended brush letters. Keep them legible on the approach, too.
    letters = [
        [(0, 0), (2, 0), (2, 3), (5, 3), (5, 4.7), (2, 4.7), (2, 6.2), (5.6, 6.2), (5.6, 8), (0, 8)],
        [(0, 8), (0, 1.4), (1.4, 0), (4.6, 0), (6, 1.4), (6, 8), (4, 8), (4, 2.2), (3.6, 1.8), (2.4, 1.8), (2, 2.2), (2, 8)],
        [(0, 0), (5.6, 0), (5.6, 1.8), (2, 1.8), (2, 3.2), (5, 3.2), (5, 4.8), (2, 4.8), (2, 6.2), (5.6, 6.2), (5.6, 8), (0, 8)],
        [(0, 8), (2, 8), (2, 1.8), (5.4, 1.8), (5.4, 0), (0, 0)]]
    for i, letter in enumerate(letters):
        drawn(m, letter, z - .074, 'fff6db', .097, (-1.28 + .68 * i, 2.825))
    for e in (-1, 1):
        for i in range(3 if lod < 2 else 1):
            x, y = 2.38 - .16 * i, 3.40 - .19 * i
            drawn(m, [(1.47 * e, y), ((x - .1) * e, y), (x * e, y + .12), (1.47 * e, y + .12)], z - .075, SUN)


def siding(m, lod, side, back=False):
    """A long or a gable wall. u follows the boarding round the corners, v stands proud of it."""
    front = not (side or back)
    half = 3.10 if side else 6.30

    def at(u, y, v):
        if side:
            return side * (6.30 + v), y, .6 + side * u
        return (-u, y, 3.7 + v) if back else (u, y, -2.5 - v)

    def face(x, y, w, h, out, mat, col):
        ps = [(x - w/2, y - h/2), (x - w/2, y + h/2), (x + w/2, y + h/2), (x + w/2, y - h/2)]
        uv = ((1, 1), (1, 0), (0, 0), (0, 1)) if mat == PANE else [(u / 1.7, -a / 1.7) for u, a in ps]
        m.poly([at(u, a, out) for u, a in ps], mat, col, uv=uv)

    # Broad skirt of teal paint. On the gables a faded sun and a leaping roo survive.
    face(0, .47, 2 * half, .70, 0, WOOD_RED, ['3d5146', TEAL, TEAL, '3d5146'])
    face(0, 1.96, 2 * half, 2.28, 0, WOOD, ['ffe7bc', 'cfb58c', 'cfb58c', 'ffe7bc'])
    if side:
        m.poly([at(-half, 3.1, 0), at(0, 4.25, 0), at(half, 3.1, 0)], WOOD, CREAM, uv=[(-2, 0), (0, -.75), (2, 0)])
        if lod < 2:
            face(0, 3.29, 1.28, .34, .014, WOOD, TEAL)
            for y in (3.20, 3.29, 3.38):
                face(0, y, 1.13, .047, .027, WOOD, '392f28')
            n = 16 if lod == 0 else 8
            sun = [(.84*sin(tau*i/n), 1.94 + .84*cos(tau*i/n)) for i in range(n)]
            m.poly([at(u, y, .012) for u, y in sun], WOOD_RED, 'ef9938', uv=[(u/1.7, -y/1.7) for u, y in sun])
            if lod == 0:
                roo = [(-u*.98, 1.86+y) for u, y in ROO]
                m.poly([at(u, y, .022) for u, y in roo], WOOD_RED, '71362a', uv=[(u/1.7, -y/1.7) for u, y in roo],
                       normals=[(side, 0, 0)] * len(ROO), faces=ears(ROO))
    if lod < 2:
        face(0, .86, 2 * half, .075, .012, WOOD_RED, OXIDE)
        face(0, .74, 2 * half, .03, .012, WOOD_RED, BONE)
        if lod == 0:
            for i in range(11):
                y = .99 + .19 * i
                face(0, y, 2 * half, .017, .005, WOOD, '957459')
        for e in (-1, 1):
            face(e * (half - .067), 1.60, .13, 2.96, .025, WOOD, BONE)
    windows = (-4.60, -2.40, -.20, 2.30, 4.70) if front else (-1.96, 1.96) if side else (-3.65, .4, 3.65)
    for x in windows:
        door = front and x == -.20
        y, w, h = (1.19, 1.12, 2.14) if door else (1.69, 1.33, 1.27)
        face(x, y, w + .13, h + .12, .027, WOOD, '654633' if door else TEAL)
        if door:
            face(x, y, w - .04, h, .036, WOOD_RED, OXIDE)
            y, w, h = 1.54, .90, 1.18
        if lod < 2:
            face(x, y, w, h, .042, WOOD, BONE)
        face(x, y, w - .105, h - .105, .05, PANE, '474e4b')
        if lod < 2 and (front or lod == 0):
            face(x, y + .18, w - .08, .052, .065, WOOD, BONE)
            face(x, y, .047, h - .08, .068, WOOD, BONE)
            if lod == 0:
                low, e = y - h/2 - .035, w/2 + .09
                for end in (x - e, x + e):
                    m.poly([at(end, low, 0), at(end, low, .16), at(end, low - .07, .16)][::-1 if end > x else 1], WOOD, 'c6a776')
                face(x, low - .035, 2*e, .07, .16, WOOD, 'dcbf90')
                m.poly([at(x-e, low, .16), at(x-e, low, 0), at(x+e, low, 0), at(x+e, low, .16)], WOOD, 'edce9f')
                face(x, y + h/2 + .06, w + .23, .08, .08, WOOD, TEAL)
    if front and lod == 0:
        m.box(*at(-.61, 1.05, .0675), .05, .21, .135, ZINC, 'dac381')


def roadhouse(lod):
    m = Mesh()
    m.masonry(0, -.35, -.9, 13.1, .94, 9.2, CONCRETE, 'bda993', tile=2.1)
    for side in (-1, 1):
        siding(m, lod, side)
    siding(m, lod, 0)
    siding(m, lod, 0, back=True)
    for end, low in ((-2.75, 3.04), (4.10, 2.978)):
        waves(m, .6, 4.25, end, low, TIN, lod)
    waves(m, -2.4, 3.03, -5.30, 2.48, 'b7b1a3', lod)
    for i in range(6):
        x = -6.2 + i * 2.48
        m.beam((x, .84 if lod == 0 else .10, -5.10), (x, 2.50, -5.10), .083, .071, WOOD, BONE, sides=(4, 3, 3)[lod], closed=False)
        if lod == 0:
            m.beam((x, .10, -5.10), (x, .84, -5.10), .09, .083, WOOD_RED, TEAL, sides=4, closed=False)
            for e in (-1, 1):
                if abs(x + e * .44) < 6.25:
                    m.beam((x, 1.91, -5.1), (x + e * .44, 2.37, -5.10), .045, .052, WOOD, BONE, sides=3, closed=False)
    m.box(0, 2.40, -5.22, 13.30, .215, .18, WOOD_RED, TEAL)
    m.patch([(-6.65, 2.43, -5.317), (-6.65, 2.48, -5.317), (6.65, 2.48, -5.317), (6.65, 2.43, -5.317)], PAINT, BONE)
    petrol_sign(m, lod)
    if lod == 2:
        return m
    m.box(0, 4.25, .60, 13.30, .09, .21, ZINC, '905435')
    for side in (-1, 1):
        for z, h in ((-2.75, 3.04), (4.1, 2.978), (-5.3, 2.48)):
            a, b = (.6, 4.25) if z != -5.3 else (-2.4, 3.03)
            ps = [(side*6.64, h-.15, z), (side*6.64, h, z), (side*6.64, b, a), (side*6.64, b-.15, a)]
            m.poly(ps[::side if z < a else -side], WOOD_RED, '93503a')
    # The brick flue, television aerial and the last seat in the shade.
    m.masonry(4.9, 3.91, .6, .76, 1.48, .78, STONE, 'ba8263')
    m.beam((-3.6, 3.9, 1.2), (-3.6, 6.8, 1.2), .025, .018, ZINC, TIN, sides=3, closed=False)
    if lod == 0:
        m.box(4.9, 4.62, .6, .86, .10, .88, CONCRETE, '755949')
        for x in (-6.40, 6.40):
            m.beam((x, .10, 3.74), (x, 2.99, 3.74), .07, .06, ZINC, '97806b', sides=5, closed=False)
        for i in range(4):
            m.beam((-4.25 + .15 * i, 5.62 + .35 * i, 1.2), (-2.95 - .15 * i, 5.62 + .35 * i, 1.2), .014, .014, ZINC, TIN, sides=3, closed=False)
    m.box(3.4, .52, -3.25, 1.9, .07, .42, WOOD, 'ae8964')
    for q in (-1, 1):
        m.beam((3.4 + q * .8, .10, -3.25), (3.4 + q * .8, .50, -3.25), .102, .088, WOOD, '876141', sides=3, closed=False)
    for x in (-5.4, -5.0):
        rings = [(x, .12, -2.94, .18, .18), (x, 1.09, -2.94, .18, .18), (x, 1.22, -2.94, .08, .08)]
        if lod == 0:
            rings.append((x, 1.35, -2.94, .07, .07))
        n = (7, 4)[lod]
        colors = ['b6ab92', 'ede9df', 'e7ddcc', '726255']
        m.surface(rings, n, ZINC, [c for c in colors[:len(rings)] for _ in range(n+1)], caps=False)
        if lod == 0:
            m.poly([(x+.07*cos(tau*i/n), 1.35, -2.94-.07*sin(tau*i/n)) for i in range(n)], ZINC, '726255')
    m.box(-1.6, .55, -3.2, .9, .9, .62, PAINT, OXIDE)
    m.box(-1.6, 1.02, -3.2, .94, .06, .66, PAINT, BONE)
    if lod == 0:
        # Sun-bleached ice chest, and round, worn tyres piled at one end of the porch.
        words(m, 'ICE', .74, -3.516, .052, 'fff3cb', center=1.6)
        rings = [(-5.95, .12 + .22*i + dy, -4.22, r, r) for i in range(3) for dy, r in ((0, .28), (.105, .345))]
        m.surface(rings + [(-5.95, .78, -4.22, .28, .28), (-5.95, .78, -4.22, .16, .16)], 8, RUBBER, '433831', caps=False)
        m.poly([(-5.95 + .19*sin(i*pi/4), .75, -4.22 + .19*cos(i*pi/4)) for i in range(8)], PLAIN, INK)
    return m


def bowser(lod):
    """An enamel pump in the same colours as the store, with a glass globe and a loop of hose."""
    m = Mesh()
    m.box(0, .08, 0, .75, .30, .62, CONCRETE, 'a59988')
    m.box(0, .90, 0, .52, 1.36, .40, PAINT, OXIDE)
    m.box(0, 1.62, 0, .56, .10, .44, PAINT, BONE)

    def plate(y, z, w, h, col):
        m.patch([(-w, y-h, z), (-w, y+h, z), (w, y+h, z), (w, y-h, z)], PAINT, col)
    plate(1.2, -.205, .217, .268, BONE)
    plate(1.22, -.211, .188, .117, '251e19')
    plate(.38, -.205, .26, .043, SUN)
    if lod == 2:
        return m
    # The mechanical display still reads 300, like the warning down the road.
    drawn(m, [(0, 0), (4, 0), (5, 1), (5, 6), (4, 7), (0, 7), (0, 5.7), (3.6, 5.7),
              (3.6, 4.2), (1, 4.2), (1, 2.8), (3.6, 2.8), (3.6, 1.3), (0, 1.3)], -.218, BONE, .017, (-.149, 1.16))
    for x in (-.043, .063):
        drawn(m, [(0, 0), (5, 0), (5, 7), (0, 7)], -.218, BONE, .017, (x, 1.16))
        drawn(m, [(1.5, 1.4), (3.5, 1.4), (3.5, 5.6), (1.5, 5.6)], -.221, '251e19', .017, (x, 1.16))
    plate(1.03, -.214, .119, .023, TEAL)
    plate(.48, -.205, .26, .017, BONE)
    m.box(0, .279, 0, .55, .096, .43, ZINC, '765f4e')
    drop = [(0, .89), (-.11, .70), (-.085, .595), (0, .56), (.085, .595), (.11, .70)]
    drawn(m, drop, -.208, BONE)
    drawn(m, drop, -.213, SUN, .75, (0, .17))
    n = (10, 7)[lod]
    m.surface([(0, 1.67, 0, .07, .07), (0, 1.77, 0, .17, .17), (0, 1.92, 0, .18, .18),
               (0, 2.03, 0, .09, .09), (0, 2.05, 0, .03, .03)], n, LAMP, 'fff6da')
    if lod == 0:
        m.surface([(0, 1.805, 0, .18, .18), (0, 1.875, 0, .184, .184)], n, PAINT, OXIDE, caps=False)
        m.box(0, 1.50, -.217, .45, .026, .057, ZINC, 'c0b098')
    hose = [(.242, 1.38, .08), (.38, 1.22, .09), (.424, .58, .085), (.4, .32, 0),
            (.34, .28, -.085), (.30, .49, -.147), (.36, .96, -.15)]
    for a, b in zip(hose, hose[1:]):
        m.beam(a, b, .020, .020, RUBBER, '292524', sides=(5, 3)[lod], closed=False)
    m.beam(hose[-1], (.32, 1.18, -.15), .036, .048, PAINT, TEAL, sides=4, closed=False)
    m.beam((.32, 1.18, -.15), (.25, 1.28, -.15), .014, .02, ZINC, TIN, sides=4, closed=False)
    return m


def tank(lod):
    """Rain barrel. The tide of rust follows the corrugations down from a bad seam."""
    m = Mesh()
    n, rows = (18, 10, 8)[lod], (12, 4, 1)[lod]
    corners = [(-1.1, -1.1), (1.1, -1.1), (1.1, 1.1), (-1.1, 1.1)]
    for i, (x, z) in enumerate(corners):
        m.beam((x, -.5, z), (x * .96, 2.0, z * .96), .10, .09, BARK, 'be926b', sides=(6, 4, 3)[lod], closed=False)
        if lod < 2:
            a, b = corners[i-1]
            m.beam((x, .24, z), (a*.96, 1.94, b*.96), .046, .05, WOOD, '997456', sides=4, closed=False)
    if lod == 0:
        for z in (-1.15, 0, 1.15):
            m.box(0, 2.05, z, 2.9, .16, .16, WOOD, '7f6a50')
    m.box(0, 2.10, 0, 3., .22, 3., WOOD, '967151')
    points, uv, colors = [], [], []
    for j in range(rows + 1):
        t = j / rows
        r = 1.55 + (.021 if j % 2 and lod < 2 else 0)
        for i in range(n+1):
            a = tau * (i % n) / n
            x, z = r*cos(a), r*sin(a)
            points.append((x, 2.21 + 2.05*t, z))
            uv.append((i / n * 6, -2*t))
            # Sun-bleached zinc above, red earth at the foot, dark iron hoops.
            seam = (i % n) == round(.69*n)
            rust = (.55 if seam else 0) + .25 * (1-t)**4
            shade = .67 if j in (0, rows) and lod < 2 else .87 if j % 2 else 1.
            colors.append(tuple((p + (q-p)*rust)*shade for p, q in zip(rgb('c3c5b9'), rgb('92472b'))))
    m.grid(points, uv, rows + 1, n, ZINC, colors)
    m.surface([(0, 4.26, 0, 1.59, 1.59), (0, 4.62, 0, .12, .12)], n, ZINC, '9c8370', uv_scale=(5, 1))
    if lod < 2:
        m.beam((1.57, 2.35, .2), (1.57, -.1, .2), .035, .035, ZINC, RUST, sides=5)
        m.beam((1.45, 2.35, .2), (1.57, 2.35, .2), .043, .043, ZINC, '79563c', sides=4, closed=False)
    if lod == 0:
        m.surface([(0, 3.21, 0, 1.58, 1.58), (0, 3.27, 0, 1.58, 1.58)], n, ZINC, '5b5245', caps=False)
    return m


def windmill(lod):
    """The rotor and gearbox are animated separately. HUB is at 9.3 metres."""
    m = Mesh()
    def at(x, z, y):
        return (x * (1.15 - .105 * y), y, z * (1.15 - .105 * y))
    legs = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    for x, z in legs:
        m.beam(at(x, z, -.4), at(x, z, 9.0), .045, .032, ZINC, TIN, sides=(5, 4, 3)[lod], closed=False)
    levels = (0.6, 2.6, 4.5, 6.2, 7.7, 8.9)[::(1, 1, 2)[lod]]
    for i, y in enumerate(levels):
        for k, a in enumerate(legs):
            b = legs[(k + 1) % 4]
            m.beam(at(*a, y), at(*b, y), .022, .022, ZINC, TIN, sides=3, closed=False)
            if i and lod < 2:
                m.beam(at(*a, levels[i - 1]), at(*b, y), .015, .015, ZINC, RUST if (i + k) % 3 == 0 else TIN, sides=3, closed=False)
    m.beam((0, -.4, 0), (0, 9.0, 0), .022, .022, ZINC, RUST, sides=3, closed=False)
    m.box(0, 8.95, 0, .52, .05, .52, WOOD, '7f6a50')
    if lod == 0:
        for x in (-.17, .17):
            m.beam((x, .27, -1.14), (x, 8.94, -.23), .018, .018, ZINC, '867466', sides=3, closed=False)
        for i in range(24):
            y = .50 + i * .35
            z = .105 * y - 1.17
            m.beam((-.17, y, z), (.17, y, z), .011, .011, ZINC, TIN, sides=3, closed=False)
    # A low stock trough. Fold the rim back onto itself and leave still water visible from above.
    n = (14, 8, 6)[lod]
    rings = [(1.9, -.25, .4, .95, .95), (1.9, .42, .4, .95, .95)]
    if lod == 0:
        rings.extend([(1.9, .42, .4, .91, .91), (1.9, .32, .4, .91, .91)])
    m.surface(rings, n, ZINC, 'aaa496', caps=False, uv_scale=(5, 1))
    m.poly([(1.9 + cos(tau * i/n) * .935, .34, .4 - sin(tau * i/n) * .935) for i in range(n)], GLASS, '59645a')
    return m


def mailbox(kind, lod):
    m = Mesh(); s = (12, 8, 5)[lod]; m.beam((0, -.5, 0), (.02, .98, 0), .05, .045, BARK, POST, sides=(6, 4, 3)[lod])
    if kind == 0: m.beam((0, 1.24, -.42), (0, 1.24, .40), .26, .26, ZINC, '3f6f8a', sides=s, closed=False); m.beam((0, 1.24, .30), (0, 1.24, .31), .255, .255, PLAIN, '15120f', sides=s); [m.beam((0, 1.24, z - .015), (0, 1.24, z + .015), .272, .272, ZINC, RUST, sides=s) for z in (-.38, 0, .38)]
    elif kind == 1: m.surface([(0, .98, 0, .19, .19), (0, 1.38, 0, .19, .19), (0, 1.48, 0, .11, .11), (0, 1.58, 0, .13, .13)], s, ZINC, TIN); m.box(0, 1.26, -.186, .22, .05, .02, PLAIN, '0f0d0b')
    elif kind == 2: m.box(0, 1.20, 0, .20, .42, .64, WOOD, '7a4a2c'); [m.box(0, 1.20, z, .215, .44, .04, PLAIN, '3b2517') for z in (-.22, .22)]; m.box(0, 1.44, 0, .04, .05, .16, PLAIN, '2a1a10'); m.box(0, 1.22, -.325, .13, .04, .01, PLAIN, '0f0d0b')
    else: m.box(0, 1.17, 0, .52, .31, .38, PLAIN, 'd9d5c9'); m.box(-.07, 1.17, -.192, .32, .22, .01, GLASS, '20262a'); m.box(.19, 1.17, -.192, .09, .24, .01, PLAIN, '4a4a48')
    return m


if __name__ == '__main__':
    make = dict(roadhouse=roadhouse, bowser=bowser, tank=tank, windmill=windmill, sign_roo=lambda l: warning(ROO, .33, l), sign_croc=lambda l: warning(CROC, .33, l), sign_boomerang=lambda l: warning(STICK, .40, l), sign_nothing=nothing, **{f'mailbox{k}': (lambda l, k=k: mailbox(k, l)) for k in range(4)})
    things = {f'{name}/{i}': fn(i) for name, fn in make.items() for i in range(3)}; out = ROOT / 'assets/props/outback.glb'
    save_glb(out, things); print(out.name, out.stat().st_size // 1024, 'KB', {k: m.count() for k, m in things.items()})
