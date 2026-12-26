"""What stands beside the lap of the island and nowhere else, in the format of the game's other props: assets/props/island.glb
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
from props import CREAM, RUST, SLATES, TAR, WHITE, chimney, door, pots, slates, walls, window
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
def terrace(kind, lod):
    """Three front doors in a row. Every house has painted its own part of the wall; roof and chimneys belong to all of them."""
    m = Mesh(); each, d, e, h = 4.7, 6.6, 5.35, 7.75; w = each * 3
    colour = (('d9836a', 'efe7d2', '8fb0bd'), ('e3c877', 'a9bf9c', 'e8e2d4'))[kind]; paint = (('24476b', 'a4302a', 'e9e4d6'), ('7a2f3a', '2f5d46', '2b3f66'))[kind]; trim = 'f4f0e6'
    walls(m, w, d, e, h, 'd8d2c2', lod); slates(m, w, d, e, h, lod)
    f, b = Face(m, '-z', 0, -d / 2), Face(m, '+z', 0, d / 2)
    for x in (-w / 2 + .34, -each / 2, each / 2, w / 2 - .34): chimney(m, x, 0, h - .8, h + .95, lod, 'a8654c')
    for i in range(3):
        u = (i - 1) * each; f.quad(u, (e + .1) / 2 + .02, .006, each - .02, e - .12, PLASTER if False else PLAIN, colour[i])
        side = 1 if i != 1 else -1; door(f, u + side * 1.35, paint[i], trim, lod, half=False, w=.92, h=2.06)
        if lod < 2: f.box(u + side * 1.35, 2.42, .16, 1.3, .09, .42, SLATE, '4c5056'); f.quad(u + side * 1.35, 2.30, .05, .8, .2, PANE, '39434a')
        if (i + kind) % 2 == 0: # a bay: three panes that stand out into the street, with a small roof
            at = u - side * .75; f.box(at, .55, .30, 1.72, 1.1, .60, PLAIN, colour[i]); f.box(at, 1.72, .30, 1.72, 1.26, .58, WOOD, trim); f.box(at, 2.44, .32, 1.92, .16, .74, SLATE, SLATES)
            for q in (-.52, 0, .52): f.quad(at + q, 1.72, .602, .42, 1.04, PANE, '343b40')
        else: window(f, u - side * .75, 1.55, 1.25, 1.35, trim, lod)
        for q in (-1.12, 1.12): window(f, u + q, 4.05, .82, 1.28, trim, lod)
        window(b, u - 1, 4.0, .8, 1.1, trim, lod); window(b, u + 1, 1.5, .8, 1.1, trim, lod)
        if i and lod < 2: f.box(u - each / 2, e / 2, .03, .10, e, .07, ZINC, '4a4e50') # the pipe between two neighbours
    if lod < 2: f.box(0, e - .12, .05, w, .20, .12, PLAIN, 'efeadd')
    if lod == 0: pots(m, -each - 1.9, -d / 2 - .3, ('d6457a', 'e4c33a', 'e2752f'))
    return m


DUCK = [(-.62, .02), (-.50, .20), (-.20, .16), (.10, .18), (.20, .34), (.16, .52), (.26, .66), (.44, .66), (.54, .54), (.76, .50), (.72, .42), (.54, .40), (.46, .24), (.50, .02), (.34, -.20), (.02, -.28), (-.34, -.22), (-.54, -.08)]
def flat(m, ps, z, col, size, at, way):
    """an outline on a board; `way` -1: it looks along -z. Cut into triangles by its ears"""
    left, out = list(range(len(ps))), []; side = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    if sum(ps[i - 1][0] * ps[i][1] - ps[i][0] * ps[i - 1][1] for i in range(len(ps))) < 0: left.reverse()
    while len(left) > 3:
        for i in range(len(left)):
            a, b, c = left[i - 1], left[i], left[(i + 1) % len(left)]
            if side(ps[a], ps[b], ps[c]) <= 1e-12 or any(min(side(ps[a], ps[b], ps[p]), side(ps[b], ps[c], ps[p]), side(ps[c], ps[a], ps[p])) >= 0 for p in left if p not in (a, b, c)): continue
            out.append((a, b, c)); left.pop(i); break
        else: raise ValueError('this outline crosses itself')
    out.append(tuple(left)); pts = [(z, at[1] + y * size, at[0] + x * size * way) for x, y in ps]
    m.poly(pts, PLAIN, col, normals=[(way, 0, 0)] * len(ps), faces=[f[::-1] for f in out])


def pub(lod):
    """The Lucky Duck. White between black beams, a long window on each side of the door, and a sign one can see from far off"""
    m = Mesh(); w, d, e, h = 12.4, 7.4, 5.3, 8.1; walls(m, w, d, e, h, 'f3efe3', lod); slates(m, w, d, e, h, lod, .3)
    for x in (-w / 2 + .4, w / 2 - 3): chimney(m, x, 0, h - 1.1, h + 1.1, lod, 'a8654c')
    f, b = Face(m, '-z', 0, -d / 2), Face(m, '+z', 0, d / 2); beam = '2e2824'
    if lod < 2:
        for y in (2.86, 5.12): f.box(0, y, .03, w, .20, .10, WOOD, beam)
        for u in (-6.05, -4.1, -2.1, 0, 2.1, 4.1, 6.05): f.box(u, 4.0, .03, .17, 2.1, .09, WOOD, beam)
        for s in (-1, 1): # a slanting beam in the last field of each end
            p = [f.at(s * 5.9, 3.0, .06), f.at(s * 4.25, 5.0, .06)]; m.beam(p[0], p[1], .07, .07, WOOD, beam, sides=4)
    door(f, 0, '2f5d46', 'efe9da', lod, half=False, w=1.25, h=2.2)
    for s in (-1, 1):
        f.box(s * 3.35, 1.55, .06, 3.5, 1.72, .16, WOOD, '2f5d46')
        for q in (-1.25, -.42, .42, 1.25): f.quad(s * 3.35 + q, 1.60, .145, .72, 1.36, PANE, '4b4231')
        for u in (1.05, 3.1, 5.1): window(f, s * u, 3.98, .84, 1.12, 'efe9da', lod)
        window(b, s * 3, 1.6, .9, 1.1, 'efe9da', lod); window(b, s * 3, 4.0, .9, 1.1, 'efe9da', lod)
    f.box(0, 2.62, .16, 9.6, .34, .14, WOOD, '2f5d46') # the board over the windows
    # the sign hangs across the footpath, a duck on it that looks at whoever comes
    z = -d / 2; m.beam((-5.1, 4.35, z), (-5.1, 4.35, z - 1.5), .035, .035, ZINC, '26282a', sides=5); m.box(-5.1, 3.62, z - .92, .07, 1.22, 1.04, WOOD, '2f5d46'); m.box(-5.1, 3.62, z - .92, .085, 1.06, .88, PLAIN, '2b4a6b')
    if lod < 2:
        for way in (-1, 1): flat(m, DUCK, -5.1 + way * .058, 'f3c330', .56, (z - .92, 3.56), way); flat(m, [(.46, .50), (.54, .54), (.80, .50), (.72, .42), (.54, .40)], -5.1 + way * .066, 'e2611c', .56, (z - .92, 3.56), way)
    if lod == 0:
        for x in (-1.75, 1.75): # barrels with flowers on them
            m.surface([(x, .02, z - .55, .24, .24), (x, .42, z - .55, .31, .31), (x, .80, z - .55, .25, .25)], 12, WOOD, '7a5230'); pots(m, x - .1, z - .55, ()); [m.ellipsoid(x + .15 * cos(q * 1.3), .92 + .05 * (q % 2), z - .55 + .15 * sin(q * 1.3), .11, .09, .11, KNIT, ('d6457a', '55703a', 'e4c33a')[q % 3], sides=6, rows=4) for q in range(5)]
        for x in (-4.0, 4.0): m.box(x, .44, z - .55, 1.9, .06, .36, WOOD, '8a6a44'); [m.box(x + q, .21, z - .55, .08, .42, .32, WOOD, '6f5436') for q in (-.8, .8)]
    return m


def church(lod):
    m = Mesh(); stonework, lead = 'b9b2a2', '6f7478'; w, d, e, h = 15.0, 7.6, 5.2, 9.6 # the nave lies along x, the tower stands at its end
    walls(m, w, d, e, h, stonework, lod, STONE, 3.0, None); slates(m, w, d, e, h, lod, .25)
    def arch(f, u, y, ww, hh, glass='4a5a6e'):
        """a pointed window: a pale frame and dark coloured glass"""
        for grow, out, mat, col in ((.16, .03, PLAIN, 'd9d3c4'), (0, .05, PANE, glass)):
            a = ww / 2 + grow; f.shape([(u - a, y - hh / 2 - grow), (u - a, y + hh * .18), (u - a * .55, y + hh * .40), (u, y + hh / 2 + grow), (u + a * .55, y + hh * .40), (u + a, y + hh * .18), (u + a, y - hh / 2 - grow)], out, mat, col, 2.0)
    for way, z in (('-z', -d / 2), ('+z', d / 2)):
        f = Face(m, way, 0, z)
        for u in (-5.0, -1.8, 1.4, 4.6):
            arch(f, u, 2.9, 1.05, 2.9, ('6a4a55', '46607a', '6d6238', '3f6655')[int(u + 5.1) % 4])
            if lod < 2: f.box(u + 1.6, 2.1, .32, .5, 4.4, .66, STONE, 'a9a293')
    tx, t, top = -w / 2 - 2.2, 5.0, 13.6; m.masonry(tx, top / 2 - .6, 0, t, top + 1.2, t, STONE, stonework, tile=3.0); m.box(tx, 9.2, 0, t + .24, .22, t + .24, CONCRETE, 'cfc9ba')
    for way, x, z in (('-z', tx, -t / 2), ('+z', tx, t / 2), ('-x', tx - t / 2, 0), ('+x', tx + t / 2, 0)):
        f = Face(m, way, x, z); arch(f, 0, 11.4, 1.3, 2.4, '23282c')
        if way != '+x':
            n = (20, 12, 8)[lod]; ring = lambda r: [(r * sin(tau * i / n), 7.8 + r * cos(tau * i / n)) for i in range(n)] # clockwise as one looks at it
            f.shape(ring(.98), .04, PLAIN, '1f2a3a', 2); f.shape(ring(.84), .06, PLAIN, 'f2ecd8', 2)
            if lod < 2: f.shape([(-.05, 7.72), (-.04, 8.44), (.04, 8.44), (.05, 7.72)], .08, PLAIN, '1f2a3a', 2); f.shape([(-.06, 7.86), (.44, 8.10), (.48, 8.02), (.0, 7.74)], .08, PLAIN, '1f2a3a', 2)
        if way == '-z': arch(f, 0, 1.7, 1.7, 3.2, '5b3d28')
    for i in range(4): # battlements
        for q in (-1.9, -.65, .65, 1.9): c = [(q, -t / 2 + .15), (q, t / 2 - .15), (-t / 2 + .15, q), (t / 2 - .15, q)][i]; m.box(tx + c[0], top + .30, c[1], .72 if i < 2 else .3, .62, .3 if i < 2 else .72, STONE, stonework)
    tip = (tx, top + 5.0, 0); base = [(tx - 2.0, top - .02, -2.0), (tx + 2.0, top - .02, -2.0), (tx + 2.0, top - .02, 2.0), (tx - 2.0, top - .02, 2.0)]
    for i in range(4): a, b2 = base[i], base[(i + 1) % 4]; m.poly([b2, a, tip], SLATE, lead, uv=[(1.9, 2.4), (0, 2.4), (.95, 0)])
    if lod < 2: m.beam(tip, (tx, top + 6.1, 0), .03, .02, ZINC, '3a3c3e', sides=5); m.box(tx, top + 5.85, 0, .9, .05, .03, ZINC, 'c9a23a'); m.poly([(tx - .42, top + 5.95, 0), (tx - .3, top + 6.35, 0), (tx + .1, top + 6.12, 0), (tx + .36, top + 6.4, 0), (tx + .4, top + 6.0, 0)], PLAIN, 'd9ae3c', faces=[(0, 1, 2), (0, 2, 4), (2, 3, 4), (2, 1, 0), (4, 2, 0), (4, 3, 2)])
    return m


ROWS, STEP, RISE = 5, .82, .46         # of the grandstand; src/stage/place/island-dress.ts puts people on them
def stand(lod):
    """its front looks along -z; the first row stands on the ground"""
    m = Mesh(); long = 16.0; front = -2.2
    for i in range(ROWS):
        y, z = .30 + i * RISE, front + i * STEP; m.box(0, y, z, long, .07, STEP - .06, WOOD, tint('a98a5e', (.95, 1.05, .9, 1.0, 1.08)[i]))
        if lod < 2: m.box(0, y - .22, z - STEP / 2 + .05, long, .30, .03, PLAIN, ('d8d6cc', '2f5f9e')[i % 2])
    n = (6, 5, 3)[lod]; back = front + ROWS * STEP
    for i in range(n):
        x = lerp(-long / 2, long / 2, i / (n - 1)); m.beam((x, -.3, back), (x, 4.9, back), .05, .05, ALLOY, GREY, sides=(6, 4, 3)[lod], closed=False); m.beam((x, 4.9, back), (x, 4.35, front - .7), .045, .045, ALLOY, GREY, sides=(6, 4, 3)[lod], closed=False)
        if lod < 2: m.beam((x, .1, front), (x, 2.1, back), .04, .04, ALLOY, GREY, sides=4, closed=False); m.beam((x, -.3, front + 2 * STEP), (x, 1.1, front + 2 * STEP), .04, .04, ALLOY, GREY, sides=4, closed=False)
    q = 16 if lod < 2 else 8
    for i in range(q): # the roof: cloth in broad stripes, seen from above and from below
        a, b = lerp(-long / 2 - .3, long / 2 + .3, i / q), lerp(-long / 2 - .3, long / 2 + .3, (i + 1) / q); ps = [(a, 4.38, front - .9), (a, 4.98, back + .2), (b, 4.98, back + .2), (b, 4.38, front - .9)]; col = ('f2efe4', 'c23a2e')[i % 2]; m.poly(ps, CANVAS, col); m.poly(ps[::-1], CANVAS, tint(col, .72)); fr = [(a, 4.02, front - .9), (a, 4.38, front - .9), (b, 4.38, front - .9), (b, 4.02, front - .9)]; m.poly(fr, CANVAS, col); m.poly(fr[::-1], CANVAS, col)
    m.box(0, 3.0, back + .06, long, .9, .03, PLAIN, '2f5f9e'); return m


SPAN = 13.0                            # metres between the poles of the bunting, before it is drawn out or in
def bunting(lod):
    m = Mesh(); n = (26, 26, 13)[lod]; at = lambda t: (lerp(-SPAN / 2, SPAN / 2, t), 6.3 - 1.05 * (1 - (2 * t - 1) ** 2)); tone = ('d3372c', 'f3efe2', '2f66b0', 'f0bb2c', '3f9a56')
    for s in (-1, 1): m.beam((s * SPAN / 2, -.5, 0), (s * SPAN / 2, 6.4, 0), .06, .045, ALLOY, 'd9d9d2', sides=(8, 5, 3)[lod], closed=lod == 0); m.ellipsoid(s * SPAN / 2, 6.46, 0, .1, .1, .1, PLAIN, 'd9ae3c', sides=6, rows=4) if lod < 2 else None
    for i in range(n):
        a, b = at((i + .08) / n), at((i + .92) / n); m.beam((*at(i / n), 0), (*at((i + 1) / n), 0), .012, .012, PLAIN, 'e8e6dc', sides=3, closed=False); ps = [(a[0], a[1], 0), (b[0], b[1], 0), ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - (.52 if lod < 2 else .62), .03 if i % 2 else -.03)]; m.poly(ps, CANVAS, tone[i % 5], faces=[(0, 1, 2), (2, 1, 0)])
    return m


def phone(lod):
    m = Mesh(); m.box(0, .06, 0, .98, .14, .98, CONCRETE, '8f8c84'); m.box(0, 1.25, 0, .90, 2.26, .90, PAINT, RED); m.box(0, 2.44, 0, .98, .16, .98, PAINT, RED); m.box(0, 2.58, 0, .78, .14, .78, PAINT, tint(RED, .92))
    for way, x, z in (('-z', 0, -.45), ('+x', .45, 0), ('-x', -.45, 0), ('+z', 0, .45)):
        f = Face(m, way, x, z); f.quad(0, 1.28, .006, .66, 1.74, PANE, '3b464c'); f.quad(0, 2.44, .046, .62, .10, PLAIN, 'f4f1e6')
        if lod == 0:
            for i in range(1, 8): f.box(0, .41 + i * .2175, .012, .66, .022, .02, PAINT, RED)
            for u in (-.2, .2): f.box(u, 1.28, .012, .025, 1.74, .02, PAINT, RED)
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
