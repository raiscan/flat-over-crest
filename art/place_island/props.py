"""What stands beside the lap of the island, including the grandstand shared with the circuits. Written to assets/props/island.glb.
telegraph  a pole of tarred wood with two cross-arms and white cups;  wire  one metre of the four wires between two poles, drawn out as long as it has to be
pillar  one of the two stones a field gate hangs between;  fieldgate  five bars and a brace, painted white, 3.6 metres
terrace0, terrace1  three narrow houses under one roof, each with its own colour, door and bay
pub  the Lucky Duck: white, with black beams, big windows, barrels and a sign;  church  a nave, a square tower with a clock and a weathercock
stand  five rows of planks on a steel frame under a striped roof;  bunting  thirteen metres of small flags across the road, between two poles
phone, letters  the red box one can telephone in and the red box for letters;  streetlamp
Windows, doors and roofs are those of the coast's houses (art/place_coast/props.py). Run from the root of the checkout: python art/place_island/props.py"""
import sys
from math import cos, pi, sin, tau
from pathlib import Path
from random import Random

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / 'art/place_coast'), str(ROOT / 'art/props')]
from props import (House, Wall, IRON, SLATES, chimney, door, drain, flowers, hood, panel, recess,
                   rim, slates, walls, washing, window, windowbox)
from shapes import *
from materials import *
from mesh import Mesh, save_glb

TARRED, ARM, CUP, PAINTED, GREY, RED = '4a3d31', '6b5a48', 'd9ddd8', 'e6e4da', '9a9b93', 'b3271f'
ARMS = ((7.1, .95), (6.55, .72))      # height of each cross-arm, and how far to the side its cups sit


# ---------------------------------------------------------------- along the walls
def telegraph(lod):
    m = Mesh(); n = (8, 6, 4)[lod]; m.beam((0, -.8, 0), (0, 7.6, 0), .135, .095, WOOD, TARRED, sides=n, closed=lod == 0)
    for y, w in ARMS:
        m.box(0, y, .10, 2 * w + .24, .10, .08, WOOD, ARM)
        if lod < 2:
            for q in (-1, 1): m.box(q * w, y + .12, .10, .07, .15, .07, PLAIN, CUP)
    if lod == 0:
        for i in range(9): m.beam((-.17 if i % 2 else .05, 2.6 + i * .42, 0), (-.05 if i % 2 else .17, 2.6 + i * .42, 0), .012, .012, ALLOY, GREY, sides=3, closed=False)
    return m


def wire(lod):
    m = Mesh()
    for y, w in ARMS:
        for q in (-1, 1): m.box(0, y + .20, .10 + q * w, 1, .022, .022, PLAIN, '2b2b2a')
    return m


def pillar(lod):
    m = Mesh(); rng = Random(77); y = -.4
    for i in range((5, 4, 2)[lod]):
        h = ((.40, .38, .42, .36, .34), (.50, .48, .50, .42), (.95, .95))[lod][i]; w = .54 + rng.uniform(-.04, .04); m.box(rng.uniform(-.015, .015), y + h / 2, rng.uniform(-.015, .015), w, h - .012, w + rng.uniform(-.03, .03), STONE_FACE, ('a39f92', '918f86', 'aaa596', '9b988c', 'a09c90')[i]); y += h
    m.box(0, y + .06, 0, .68, .13, .68, STONE_FACE, 'b0ab9d'); return m


def fieldgate(lod):
    m = Mesh(); d = .045
    for i, y in enumerate((.18, .40, .62, .84, 1.10)): m.box(0, y, 0, 3.5, (.075, .11)[i == 4], d, PAINT, PAINTED)
    for x in (-1.74, 1.74, *((0,) if lod < 2 else ())): m.box(x, .62, 0, .09, 1.12, d * 1.6, PAINT, PAINTED)
    if lod < 2: m.beam((-1.7, .2, .03), (0, 1.06, .03), .034, .034, PAINT, PAINTED, sides=4, closed=False); m.beam((1.7, .2, .03), (0, 1.06, .03), .034, .034, PAINT, PAINTED, sides=4, closed=False)
    return m


# ---------------------------------------------------------------- in the towns
def bay(f, u, colour, trim, lod):
    """Canted bays catch light from down the street as well as from the road."""
    profile = [(-.94, -.01), (-.56, .6), (.56, .6), (.94, -.01)]
    def ring(y, size):
        return [f.at(u + x * size, y, z * size) for x, z in profile]
    def band(y, top, size, wide, mat, col):
        a, b = ring(y, size), ring(top, wide)
        for i in range(3):
            f.m.patch([a[i], b[i], b[i + 1], a[i + 1]], mat, col)

    band(-.42, .23, 1, 1, STONE, '9f9485')
    band(.23, .88, 1, 1, PLASTER, colour)
    band(.88, 1.00, 1.08, 1.08, STONE_FACE, 'd8cebd')
    band(1., 2.32, .94, .94, PANE, '33414b')
    band(2.32, 2.45, 1.08, 1.08, WOOD, trim)
    band(2.45, 2.72, 1.11, .58, SLATE, SLATES)
    # Close the flared sill and hood and run each of their corners back to the wall.
    for y, outer, inner in ((.88, 1., 1.08), (1., 1.08, .94), (2.32, .94, 1.08), (2.45, 1.08, 1.11)):
        band(y, y, outer, inner, WOOD, trim)
    f.m.poly(ring(2.72, .58)[::-1], ZINC, '6f7477')
    if lod < 2:
        for point, end in zip(ring(.97, .96), ring(2.36, .96)):
            f.m.beam(point, end, .064, .064, WOOD, trim, sides=4, closed=False)
        band(1.94, 2., .958, .958, WOOD, trim)
        f.quad(u, 1.66, .582, .063, 1.32, WOOD, trim)
        if lod == 0:
            for y in (1.03, 2.29):
                band(y - .04, y + .04, .965, .965, WOOD, trim)
            for p, q in zip(ring(2.46, 1.11)[1:3], ring(2.73, .58)[1:3]):
                f.m.beam(p, q, .024, .024, ZINC, '808488', sides=4, closed=False)
    else:
        for x in (-.54, .54):
            f.quad(u + x, 1.66, .58, .10, 1.32, WOOD, trim)


def terrace(kind, lod):
    """Three front doors in a row. Each neighbour has painted their own part of the wall."""
    m = House(lod)
    each, d, e, h = 4.7, 6.6, 5.35, 7.75
    w = each * 3
    colour = (['d9836a', 'efe7d2', '8fb0bd'], ['e3c877', 'a9bf9c', 'e8e2d4'])[kind]
    paint = (('24476b', 'a4302a', 'e9e4d6'), ('7a2f3a', '2f5d46', '2b3f66'))[kind]
    trim = 'f4f0e6'
    f, b, left, right = walls(m, w, d, e, h, 'd8d2c2', front=colour)
    slates(m, w, d, e, h, lod)
    for x in (-w / 2 + .34, -each / 2, each / 2, w / 2 - .34):
        chimney(m, x, 0, h - .8, h + .95, lod, 'a8654c')
    for i in range(3):
        u, side = (i - 1) * each, -1 if i == 1 else 1
        entrance, at = u + side * 1.35, u - side * .75
        door(f, entrance, paint[i], trim, lod, half=False, w=.92, h=2.06)
        if lod < 2:
            z = recess(f, entrance, 2.48, .88, .18, lod, depth=.115, edge=.067)
            f.quad(entrance, 2.48, z, .88, .18, GLASS, '475357')
            if lod == 0:
                for q in (-.22, .22):
                    f.quad(entrance + q, 2.48, z + .025, .04, .18, WOOD, trim)
            hood(f, entrance, 2.68, 1.38, lod, trim if i else paint[i])
        if (i + kind) % 2 == 0:
            bay(f, at, colour[i], trim, lod)
        else:
            window(f, at, 1.55, 1.25, 1.35, trim, lod, bars=3)
            if i != 2:
                windowbox(f, at, .76, 1.46, lod, 'd93855' if kind else 'e87734', paint[i])
        for q in (-1.12, 1.12):
            window(f, u + q, 4.05, .82, 1.28, trim, lod, bars=3 if i == kind else 2)
        if i == 2 - kind:
            windowbox(f, u - 1.12, 3.30, 1.01, lod, 'e03659', '516353')
        window(b, u - 1, 4.0, .8, 1.1, trim, lod)
        window(b, u + 1, 1.5, .8, 1.1, trim, lod)
        if i:
            drain(f, u - each / 2, e - .18, .16, lod)
        if lod < 2:
            f.box(u, e - .29, .044, each - .01, .17, .10, CONCRETE, trim)
            if lod == 0:
                for j in range(7):
                    f.quad(u + .58 * (j - 3), e - .418, .061, .17, .126, STONE_FACE, 'dfd9cc')
    for g in (left, right):
        window(g, 0, 5.99, .66, .87, trim, lod)
        window(g, 1.55 if kind else -1.55, 3.62, .82, 1.16, trim, lod)
    washing(b, each if kind else -each, 3.22, 3.56, lod)
    return m.finish()


DUCK = [(-.62, .02), (-.50, .20), (-.20, .16), (.10, .18), (.20, .34), (.16, .52), (.26, .66), (.44, .66), (.54, .54), (.76, .50), (.72, .42), (.54, .40), (.46, .24), (.50, .02), (.34, -.20), (.02, -.28), (-.34, -.22), (-.54, -.08)]
def flat(f, ps, u, y, depth, size, col):
    """Paint an outline on a board. Cut it into triangles by its ears."""
    left, out = list(range(len(ps))), []; side = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    if sum(ps[i - 1][0] * ps[i][1] - ps[i][0] * ps[i - 1][1] for i in range(len(ps))) < 0: left.reverse()
    while len(left) > 3:
        for i in range(len(left)):
            a, b, c = left[i - 1], left[i], left[(i + 1) % len(left)]
            if side(ps[a], ps[b], ps[c]) <= 1e-12 or any(min(side(ps[a], ps[b], ps[p]), side(ps[b], ps[c], ps[p]), side(ps[c], ps[a], ps[p])) >= 0 for p in left if p not in (a, b, c)): continue
            out.append((a, b, c)); left.pop(i); break
        else: raise ValueError('this outline crosses itself')
    out.append(tuple(left))
    pts = [f.at(u + dx * size, y + dy * size, depth) for dx, dy in ps]
    f.m.poly(pts, PAINT, col, normals=[(f.n[0], 0, f.n[1])] * len(ps), faces=[tri[::-1] for tri in out])


def snug(f, u, lod, green):
    """A recessed run of four sash windows with amber lights above the meeting rail."""
    z = recess(f, u, 1.53, 3.48, 1.68, lod, depth=.21, casing=green)
    if lod == 2:
        f.quad(u, 1.53, z, 3.48, 1.68, PANE, '504337')
        f.quad(u, .39, .03, 3.69, .61, WOOD_RED, green)
        return
    f.box(u, .397, .031, 3.70, .56, .13, WOOD_RED, green)
    f.box(u, .687, .019, 3.78, .113, .5, WOOD, green)
    for i in range(4):
        x = u + .87 * (i - 1.5)
        f.quad(x, 1.385, z, .87, 1.39, PANE, '514837')
        f.quad(x, 2.225, z, .87, .29, GLASS, 'ac8646')
        if lod == 0:
            panel(f, x, .396, .104, .772, .419, green)
            f.shape([(x - .21, 2.225), (x, 2.354), (x + .21, 2.225), (x, 2.096)], z + .008, GLASS, '316759', .38)
            f.quad(x, 1.39, z + .039, .029, 1.38, WOOD, green)
    for i in range(5):
        x = u + (i - 2) * .865
        if lod == 0:
            f.box(x, 1.53, z + .052, .083, 1.68, .098, WOOD, green)
        else:
            f.quad(x, 1.53, z + .064, .083, 1.68, WOOD, green)
    f.box(u, 2.08, z + .082, 3.52, .074, .13, WOOD, green)
    for s in (-1, 1):
        x = u + s * 1.91
        f.box(x, 1.27, .079, .233, 2.38, .178, WOOD_RED, green)
        for y in (.35, 2.31):
            f.box(x, y, .099, .31, .095, .206, WOOD, 'ddba70')


def pub(lod):
    """The Lucky Duck. Lime between oak beams, a hanging sign and flowers in old barrels."""
    m = House(lod)
    w, d, e, h = 12.4, 7.4, 5.3, 8.1
    f, b, left, right = walls(m, w, d, e, h, 'f3efe3')
    beam, green, gold = '382f29', '2b614f', 'd9b261'
    slates(m, w, d, e, h, lod, .3, verge=(WOOD, beam))
    for x in (-w / 2 + .4, w / 2 - 3):
        chimney(m, x, 0, h - 1.1, h + 1.1, lod, 'a8654c')
    for y in (2.91, 4.94):
        m.masonry(*f.at(0, y, .03), w, .19, .125, WOOD, beam)
    for u in (-6.05, -4.1, -2.1, 0, 2.1, 4.1, 6.05):
        if lod:
            f.quad(u, 3.925, .05, .17, 1.84, WOOD, beam)
        else:
            f.box(u, 3.925, .027, .17, 1.84, .106, WOOD, beam)
    door(f, 0, green, 'efe9da', lod, half=False, w=1.25, h=2.2)
    for s, g in ((-1, left), (1, right)):
        snug(f, s * 3.35, lod, green)
        for u in (1.05, 3.1, 5.1):
            window(f, s * u, 3.98, .84, 1.12, 'efe9da', lod)
        for y in (1.57, 4.):
            window(b, s * 3, y, .9, 1.1, 'efe9da', lod)
            window(g, 0, y, 1.1, 1.16, 'efe9da', lod)
        for y in (2.91, 5.15):
            g.quad(0, y, .036, d, .19, WOOD, beam)
        if lod < 2:
            for x in (-1.16, 1.16):
                g.quad(x, 4.02, .032, .17, 2.07, WOOD, beam)
                g.shape([(2.77*x - .105, 2.99), (x - .105, 5.03), (x + .105, 5.03), (2.77*x + .105, 2.99)], .033, WOOD, beam, 1.4)
        for x in (-2.64, -1.24, 0, 1.24, 2.64):
            high = h - (h - e) * abs(x) / (d / 2)
            g.quad(x, (5.24 + high) / 2, .030, .16, high - 5.24, WOOD, beam)
    m.masonry(*f.at(0, 2.62, .133), 11.34, .386, .198, WOOD_RED, green)
    for y in (2.42, 2.82):
        m.masonry(*f.at(0, y, .154), 11.49, .074, .244, WOOD, green)
        if lod < 2:
            f.quad(0, y, .284, 11.34, .023, PAINT, gold)
    if lod < 2:
        flat(f, DUCK, 0, 2.566, .249, .305, gold)
        for s in (-1, 1):
            f.quad(s * 2.781, 2.62, .248, 4.678, .026, PAINT, gold)
            for at in (s * .423, s * 5.14):
                f.shape([(at - .087, 2.62), (at, 2.692), (at + .087, 2.62), (at, 2.548)], .254, PAINT, gold, 1)
    # The sign hangs from an oak upright, clear of the glass.
    x, z = -4.1, -d / 2
    m.beam((x, 4.35, z), (x, 4.35, z - 1.5), .041, .041, ZINC, IRON, sides=5)
    m.box(x, 3.62, z - .92, .07, 1.22, 1.04, WOOD, green)
    m.box(x, 3.62, z - .92, .082, 1.11, .93, PAINT, gold)
    m.box(x, 3.62, z - .92, .093, 1.034, .858, WOOD_RED, '2b4a6b')
    if lod == 2:
        for way in (-1, 1):
            sign = Face(m, '+x' if way > 0 else '-x', x, z - .92)
            flat(sign, DUCK[::2], 0, 3.56, .058, .56, 'f3c330')
    else:
        m.beam((x, 4.86, z), (x, 4.35, z - 1.23), .025, .025, ZINC, IRON, sides=4)
        for way in (-1, 1):
            m.beam((x, 4.34, z - .92 + way * .37), (x, 4.21, z - .92 + way * .37), .021, .021, ZINC, IRON, sides=4)
            sign = Face(m, '+x' if way > 0 else '-x', x, z - .92)
            flat(sign, DUCK, 0, 3.56, .058, .56, 'f3c330')
            flat(sign, [(.46, .50), (.54, .54), (.80, .50), (.72, .42), (.54, .40)], 0, 3.56, .066, .56, 'e2611c')
            if lod == 0:
                sign.quad(.223, 3.852, .069, .034, .032, PAINT, '2b3039')
                flat(sign, [(-.45, .10), (.06, .085), (.11, -.03), (-.08, -.124), (-.34, -.05)], 0, 3.56, .067, .56, 'e78e26')
        for s in (-1, 1):
            at = s * 1.75
            m.surface([(at, -.15, z - .55, .22, .22), (at, .42, z - .55, .31, .31), (at, .80, z - .55, .25, .25)], (12, 7)[lod], WOOD, '91643d')
            if lod == 0:
                for y, r in ((.18, .289), (.64, .288), (.774, .265)):
                    m.beam((at, y - .029, z - .55), (at, y + .029, z - .55), r, r, ZINC, IRON, sides=12, closed=False)
            flowers(f, at, .80, .55, .54, lod, 'e74955' if s < 0 else 'e7b137')
            for q in (-.104, .104):
                m.box(s * 4, .44, z - .55 + q, 1.9, .06, .191, WOOD, '9c7a55')
            for q in (-.8, .8):
                m.box(s * 4 + q, .14, z - .55, .11, .54, .33, WOOD, '705237')
    return m.finish()


def lancet(f, u, y, w, h, lod, *, glass='48657a', kind='window'):
    """A pointed opening through stone. The tower has oak leaves below, louvres above."""
    n = (5, 3, 2)[lod]
    foot, peak = y - h / 2, y + h / 2
    spring = peak - .77 * w
    def arch(extra):
        a = w / 2 + extra
        side = [(u - a * (1 - t*t), spring + (peak + extra - spring) * t * (1.31 - .31 * t)) for t in (i / n for i in range(n + 1))]
        return [(u - a, foot - extra)] + side + [(2 * u - x, v) for x, v in side[-2::-1]] + [(u + a, foot - extra)]

    edge, stone = .175, 'd9d1bf'
    outer, inside = arch(edge), arch(0)
    if kind == 'door':
        mat, col = WOOD_RED, '724831'
    elif kind == 'bell':
        mat, col = WOOD, '202329'
    else:
        mat, col = GLASS, glass
    if lod == 2:
        f.shape(outer, .023, STONE_FACE, stone, 1.5)
        f.shape(inside, .045, mat, col, 1.25)
        return
    f.cut(u, y, w + edge * 2, h + edge * 2)
    # The cut in the wall is rectangular. Continue its courses into the spandrels.
    for i in range(1, 2 * n + 1):
        corner = (outer[0 if i <= n else -1][0], peak + edge)
        pts = [outer[i], corner, outer[i + 1]]
        f.m.poly([f.at(x, v, 0) for x, v in pts], STONE, f.colour, uv=[((x + f.z * .37) / f.tile, -v / f.tile) for x, v in pts])

    z = -.26
    proud = .124 if f.u[0] else .046
    profiles = [(outer, 0), (arch(.131), .69 * proud), (arch(.044), proud), (inside, z)]
    if lod:
        profiles.pop(1)
    for (a, out), (b, back) in zip(profiles, profiles[1:]):
        for j in range(len(a)):
            points = [f.at(*a[j - 1], out), f.at(*a[j], out), f.at(*b[j], back), f.at(*b[j - 1], back)]
            shade = .945 + .052 * cos(15.4 * j + u)
            one, two = tint(stone, shade), tint(stone, shade * (.53 if back < 0 else 1.))
            f.m.poly(points, STONE_FACE, [one, one, two, two])
    f.shape(inside, z, mat, col, 1.25)

    if kind == 'bell':
        for j in range(8):
            v = foot + .12 + .232 * j
            width = w if v < spring else w * (1 - ((v - spring) / (peak - spring)) ** 2)
            f.quad(u, v, z + .123, width * .98, .136, WOOD, '635749')
    elif kind == 'door':
        f.box(u, foot - .15, .083, w + .42, .295, .72, STONE_FACE, 'aaa293')
        f.quad(u, y, z + .018, .043, h - .03, WOOD, '2d2721')
        for s in (-1, 1):
            if lod == 0:
                for j in (1, 2, 3):
                    f.quad(u + s * j * w / 8, (spring + foot) / 2, z + .019, .017, spring - foot, WOOD, '483220')
            for v in (foot + .39, spring - .22):
                f.quad(u + s * w * .325, v, z + .065, .36 * w, .068, ZINC, IRON)
            f.box(u + s * .107, foot + 1., z + .062, .069, .165, .079, ALLOY, 'c59c4c')
    else:
        # Two lights and a coloured roundel under the arch. Even in the rain the
        # leaded glass has no curtains or lamps like those in the houses.
        f.box(u, (spring + foot) / 2, z + .087, .082, spring - foot, .157, STONE_FACE, stone)
        for s in (-1, 1):
            f.m.beam(f.at(u, spring, z + .087), f.at(u + s * w * .34, spring + .44 * w, z + .087),
                     .052, .06, STONE_FACE, stone, sides=4, closed=False)
        if lod == 0:
            for j in range(1, 5):
                f.quad(u, lerp(foot, spring, j / 5), z + .038, w, .029, ZINC, '26262a')
            v = spring + w * .36
            for r, offset, surface, colour in ((.147, .09, STONE_FACE, stone), (.106, .1, GLASS, 'c99949')):
                f.shape([(u + r * w * sin(i * pi / 5), v + r * w * cos(i * pi / 5)) for i in range(10)], z + offset, surface, colour, .45)
            for s in (-1, 1):
                x, v = u + s * .245 * w, lerp(foot, spring, .50)
                f.shape([(x - .116, v), (x, v + .225), (x + .116, v), (x, v - .225)], z + .021, GLASS, 'bc8140', .54)


def clock(f, lod):
    n = (24, 16, 10)[lod]
    def disk(r, out, mat, col):
        f.shape([(r * sin(tau * i / n), 7.8 + r * cos(tau * i / n)) for i in range(n)], out, mat, col, 2)
    disk(1.065, .025, STONE_FACE, 'ccc5b6')
    disk(.98, .051, PAINT, '1f2a3a')
    disk(.84, .067, PAINT, 'f2ecd8')
    f.shape([(-.05, 7.72), (-.04, 8.44), (.04, 8.44), (.05, 7.72)], .082, ZINC, '1f2a3a', 2)
    f.shape([(-.06, 7.86), (.44, 8.10), (.48, 8.02), (.0, 7.74)], .09, ZINC, '1f2a3a', 2)
    if lod < 2:
        disk(.082, .10, ALLOY, 'b38e47')
        if lod == 0:
            for i in range(12):
                a = i * tau / 12
                f.shape([(r * sin(a + t), 7.8 + r * cos(a + t)) for r, t in ((.653, -.039), (.804, -.039), (.804, .039), (.653, .039))], .08, PAINT, '29343d', 1.)


def church(lod):
    m = House(lod)
    stonework, lead = 'b9b2a2', '6f7478'
    w, d, e, h = 15., 7.6, 5.2, 9.6
    f, b, _, east = walls(m, w, d, e, h, stonework, mat=STONE, tile=2.65, base=None, footing=1.2)
    slates(m, w, d, e, h, lod, .25, verge=(STONE_FACE, 'c6c0af'))
    for face in (f, b):
        for i, u in enumerate((-5., -1.8, 1.4, 4.6)):
            lancet(face, u, 2.9, 1.13, 2.9, lod, glass=('814955', '46607a', '927340', '3f6655')[i])
            if lod < 2:
                at = u + 1.6
                steps = ((-.18, 1.48, .65, .66), (1.48, 3.14, .51, .565), (3.14, 4.4, .35, .49))
                for low, high, depth, width in (steps if lod == 0 else ((-.18, 4.4, .59, .575),)):
                    m.masonry(*face.at(at, (low + high) / 2, depth / 2 - .015), width, high - low, depth, STONE, 'bcb5a6', tile=2.65)
                    if lod == 0:
                        face.box(at, high, depth / 2 - .025, width + .05, .105, depth + .05, STONE_FACE, 'b4b1a5')
    lancet(east, 0, 4.38, 2.28, 4.62, lod, glass='42597a')
    # The belfry has a clock on every side except the one where the nave joins it.
    tx, t, top = -w / 2 - 2.2, 5., 13.6
    for way, x, z in (('-z', tx, -t / 2), ('+z', tx, t / 2), ('-x', tx - t / 2, 0), ('+x', tx + t / 2, 0)):
        g = Wall(m, way, x, z, t, top, stonework, bottom=-1.2, mat=STONE, tile=2.65)
        lancet(g, 0, 11.4, 1.3, 2.4, lod, kind='bell')
        if way != '+x':
            clock(g, lod)
        if way == '-z':
            lancet(g, 0, 1.83, 1.7, 3., lod, kind='door')
        if lod == 0:
            for s in (-1, 1):
                for j in range(22):
                    width = (.32, .49)[(j + int(not g.u[0])) % 2]
                    g.quad(s * (t - width) / 2, .298 + .595 * j, .018, width, .573, STONE_FACE, tint('bdb6a6', .94 + .054 * sin(j * 3.8)))
    m.box(tx, 9.2, 0, t + .24, .22, t + .24, CONCRETE, 'cfc9ba')
    m.box(tx, top - .09, 0, t + .19, .185, t + .19, STONE_FACE, 'b4b0a5')
    for i in range(4):
        for q in (-1.9, -.65, .65, 1.9):
            x, z = ((q, -t / 2 + .15), (q, t / 2 - .15), (-t / 2 + .15, q), (t / 2 - .15, q))[i]
            wide, deep = (.72, .3) if i < 2 else (.3, .72)
            m.masonry(tx + x, top + .30, z, wide, .62, deep, STONE, stonework, tile=2.65)
            if lod == 0:
                m.box(tx + x, top + .60, z, wide + .048, .073, deep + .048, STONE_FACE, 'c2baac')
    tip = (tx, top + 5., 0)
    base = [(tx + x, top - .02, z) for x, z in ((-2, -2), (2, -2), (2, 2), (-2, 2))]
    for i in range(4):
        a, b = base[i], base[(i + 1) % 4]
        m.poly([b, a, tip], SLATE, lead, uv=[(1.9, 2.4), (0, 2.4), (.95, 0)])
        if lod == 0:
            m.beam(a, tip, .046, .027, ZINC, '6b716e', sides=4, closed=False)
    if lod < 2:
        m.beam(tip, (tx, top + 6.1, 0), .03, .02, ZINC, '3a3c3e', sides=5)
        m.box(tx, top + 5.85, 0, .9, .05, .03, ZINC, 'c9a23a')
        vane = [(-.40, .21), (-.32, .41), (-.14, .28), (.09, .29), (.19, .47), (.27, .42), (.38, .36),
                (.29, .32), (.31, .16), (.15, .045), (.01, .03), (-.13, .13), (-.24, .27), (-.36, .12)]
        for way in ('-z', '+z'):
            f = Face(m, way, tx, 0)
            flat(f, vane if way == '-z' else [(-x, y) for x, y in vane], 0, top + 5.93, 0, 1., 'd9ae3c')
    return m.finish()


ROWS, STEP, RISE = 5, .82, .46  # island-dress.ts and circuit-dress.ts put the crowd on these boards
def stand(lod):
    """A temporary stand. All the braces are underneath the rows or outside the last pair of shoulders."""
    m = Mesh()
    half, front = 8., -2.2
    back = front + ROWS * STEP
    blue, cream, red = '325782', 'f2efe4', 'ba392f'
    def tube(a, b, r, col=GREY):
        m.beam(a, b, r, r, ZINC, col, sides=(6, 4, 3)[lod], closed=False)

    for i in range(ROWS):
        y, z = .30 + i * RISE, front + i * STEP
        m.masonry(0, y, z, 2 * half, .07, STEP - .06, WOOD, tint('a98a5e', (.95, 1.05, .9, 1., 1.08)[i]), tile=1.52)
        if lod == 2:
            Face(m, '-z', 0, z - STEP / 2 + .031).quad(0, y - .235, 0, 2 * half, .407, WOOD_RED, (cream, blue)[i % 2])
        else:
            m.masonry(0, y - .235, z - STEP / 2 + .046, 2 * half, .407, .03, WOOD_RED, (cream, blue)[i % 2])
        if lod == 0:
            m.box(0, y, z - STEP / 2 + .035, 2 * half, .072, .043, ZINC, 'babbb4')

    n = (6, 6, 3)[lod]
    uprights = [lerp(-half, half, i / (n - 1)) for i in range(n)]
    # The sloping bearer meets the underside at the back edge of each board.
    height = lambda z: .18 + (z - front - .38) * RISE / STEP
    for x in uprights:
        tube((x, -.3, back), (x, 4.85, back), .065)
        tube((x, 4.85, back), (x, 4.268, front - .84), .067)
        tube((x, height(front - .35), front - .35), (x, height(back), back), .076)
        if lod < 2:
            for i in (1, 3, 4):
                z = front + (i + .29) * STEP
                tube((x, -.27, z), (x, .271 + i * RISE, z), .054)
    m.masonry(0, .30 + (ROWS - 1) * RISE, back - .2, 2 * half, .069, .48, ZINC, 'a3a199')
    m.masonry(0, 2.83, back + .06, 2 * half, 1.32, .048, WOOD_RED, blue)
    if lod < 2:
        for y in (2.19, 3.47):
            m.masonry(0, y, back + .074, 2 * half, .114, .10, WOOD, cream)
        for a, b in zip(uprights, uprights[1:]):
            tube((a, .11, back), (b, 2.12, back), .039)
            tube((b, .11, back), (a, 2.12, back), .039)
        for z in (front - .78, front + 1.82, back):
            y = 4.38 + .6 * (z - front + .9) / 5.2
            tube((-half, y - .096, z), (half, y - .096, z), .054)
    for x in (-half, half):
        tube((x, -.27, front - .34), (x, 4.32, front - .34), .056)
        if lod < 2:
            tube((x, 3.38, front - .34), (x, 4.52, front + 1.36), .055)
            tube((x, 3.75, back), (x, 4.64, back - 1.78), .055)
            for i in (0, 2, 4):
                z = front - .34 + i * STEP
                tube((x, .3 + i * RISE, z), (x, 1.36 + i * RISE, z), .036, cream)
            z = front - .34 + (ROWS - 1) * STEP
            for y in (.88, 1.36):
                last = y + (ROWS - 1) * RISE
                tube((x, y, front - .34), (x, last, z), .04, cream)
                tube((x, last, z), (x, last, back), .04, cream)

    # The stripes and the two rolled edges line up even when the folds disappear.
    stripes = 16
    for i in range(stripes):
        col = (cream, red)[i % 2]
        steps = (0, .25, .5, .75, 1) if lod == 0 else (0, .5, 1) if lod == 1 else (0, 1)
        roof, tail, skirt = [], [], []
        for t in steps:
            x = lerp(-half - .3, half + .3, (i + t) / stripes)
            sag = sin(pi * t)
            roof.append((x, 4.38 - .043 * sag, front - .9))
            tail.append((x, 4.98 - .042 * sag, back + .2))
            skirt.append((x, 4.066 - .104 * sag, front - .9 + .023 * sag))
        for rows in ([roof, tail], [skirt, roof]):
            sheet(m, rows, CANVAS, col, tile=1.4)
            sheet(m, rows, CANVAS, tint(col, .71), tile=1.4, flip=True)
        if lod == 0:
            welt = [(x, y + .029, max(front - .9, z - .009)) for x, y, z in skirt]
            sheet(m, [skirt, welt], CANVAS, tint(col, .74))
    if lod < 2:
        for s in (-1, 1):
            end = Face(m, '+x' if s > 0 else '-x', s * (half + .3), 0)
            edge = [(s * (front - .9), 4.17), (s * (front - .9), 4.38), (s * (back + .2), 4.98), (s * (back + .2), 4.77)]
            end.shape(edge[::s], 0, CANVAS, blue, 1.4)
    return m


SPAN = 13.0                            # metres between the poles of the bunting, before it is drawn out or in
def bunting(lod):
    m = Mesh(); n = (26, 26, 13)[lod]; at = lambda t: (lerp(-SPAN / 2, SPAN / 2, t), 6.3 - 1.05 * (1 - (2 * t - 1) ** 2)); tone = ('d3372c', 'f3efe2', '2f66b0', 'f0bb2c', '3f9a56')
    for s in (-1, 1): m.beam((s * SPAN / 2, -.5, 0), (s * SPAN / 2, 6.4, 0), .06, .045, ALLOY, 'd9d9d2', sides=(8, 5, 3)[lod], closed=lod == 0); m.ellipsoid(s * SPAN / 2, 6.46, 0, .1, .1, .1, PLAIN, 'd9ae3c', sides=6, rows=4) if lod < 2 else None
    for i in range(n):
        a, b = at((i + .08) / n), at((i + .92) / n); m.beam((*at(i / n), 0), (*at((i + 1) / n), 0), .012, .012, PLAIN, 'e8e6dc', sides=3, closed=False); ps = [(a[0], a[1], 0), (b[0], b[1], 0), ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - (.52 if lod < 2 else .62), .03 if i % 2 else -.03)]; m.poly(ps, CANVAS, tone[i % 5], faces=[(0, 1, 2), (2, 1, 0)])
    return m


def phone(lod):
    """A cast-iron phone box. Its small panes have no curtains behind them."""
    m = Mesh()
    m.box(0, .06, 0, .98, .14, .98, CONCRETE, '8f8c84')
    m.box(0, 1.25, 0, .90, 2.26, .90, PAINT, RED)
    m.box(0, 2.42, 0, .964, .208, .964, PAINT, RED)
    if lod < 2:
        m.box(0, 2.54, 0, .992, .054, .992, PAINT, '9f241f')
        m.box(0, .206, 0, .94, .15, .94, PAINT, '90251f')
    for way, x, z in (('-z', 0, -.45), ('+x', .45, 0), ('-x', -.45, 0), ('+z', 0, .45)):
        f = Face(m, way, x, z)
        m.patch([f.at(-.45, 2.523, .0), f.at(-.29, 2.65, -.16), f.at(.29, 2.65, -.16), f.at(.45, 2.523, .0)], PAINT, RED)
        f.quad(0, 1.28, .006, .66, 1.74, GLASS, '3b464c')
        f.quad(0, 2.42, .038, .72, .127, PAINT, 'f4f1e6')
        if lod == 0:
            # A little receiver on the enamel plate over each side.
            f.quad(0, 2.446, .043, .128, .024, PAINT, '392827')
            for s in (-1, 1):
                f.quad(.086 * s, 2.423, .044, .054, .064, PAINT, '392827')
        if lod < 2:
            rim(f, 0, 1.28, .78, 1.86, .046, .06, .008, PAINT, RED, .62)
            for i in range(1, 8):
                f.quad(0, .41 + i * .2175, .018, .66, .029, PAINT, RED)
            for u in (-.2, .2):
                f.quad(u, 1.28, .023, .031, 1.74, PAINT, RED)
        if way == '-z' and lod == 0:
            f.box(.382, 1.13, .032, .036, .21, .026, ALLOY, 'c1a262')
    m.box(0, 2.617, 0, .58, .066, .58, PAINT, RED)
    return m


def letters(lod):
    m = Mesh(); n = (16, 10, 6)[lod]; m.surface([(0, 0, 0, .26, .26), (0, .12, 0, .26, .26), (0, .13, 0, .22, .22), (0, 1.28, 0, .22, .22), (0, 1.29, 0, .25, .25), (0, 1.40, 0, .25, .25), (0, 1.50, 0, .10, .10)], n, PAINT, RED); m.box(0, .06, 0, .4, .12, .4, PLAIN, '1c1c1b'); m.box(0, 1.14, -.205, .22, .05, .05, PLAIN, '111111'); m.box(0, .86, -.21, .17, .22, .03, PLAIN, 'f2efe6'); return m


def streetlamp(lod):
    m = Mesh(); n = (8, 6, 4)[lod]; m.beam((0, -.4, 0), (0, .9, 0), .10, .075, ZINC, '24382f', sides=n); m.beam((0, .9, 0), (0, 3.7, 0), .05, .04, ZINC, '24382f', sides=n, closed=False); m.box(0, 3.74, 0, .30, .06, .30, ZINC, '24382f'); m.box(0, 3.98, 0, .27, .42, .27, PANE, 'd9d2b0'); m.box(0, 4.22, 0, .38, .07, .38, ZINC, '24382f'); m.box(0, 4.31, 0, .2, .12, .2, ZINC, '24382f'); return m


def moved(m, x):
    for p, *_ in m.groups.values(): p[0::3] = [v + x for v in p[0::3]]
    return m


KINDS = {'telegraph': telegraph, 'wire': wire, 'pillar': pillar, 'fieldgate': fieldgate, 'terrace0': lambda q: terrace(0, q), 'terrace1': lambda q: terrace(1, q), 'pub': pub, 'church': lambda q: moved(church(q), 2.35), 'stand': stand, 'bunting': bunting, 'phone': phone, 'letters': letters, 'streetlamp': streetlamp}

if __name__ == '__main__':
    things = {f'{name}/{lod}': build(lod) for name, build in KINDS.items() for lod in range(3)}; out = ROOT / 'assets/props/island.glb'
    save_glb(out, things); print(out.name, out.stat().st_size // 1024, 'KB', {k: m.count() for k, m in things.items()})
