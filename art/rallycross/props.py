"""What stands beside the circuits, in the format of the game's other props: assets/props/rallycross.glb
joker_R, joker_L  a violet board on two legs with JOKER on it and an arrow to the right or the left, for whoever comes along the road
crossing  the same board without a word: two ways that go over each other, for whoever is about to come to that place
stripes0, stripes1  a chequered band painted across the road before it, and across the longer way
shut  a big red cross with a white edge, as wide as the board with JOKER on it, in front of which it stands: nobody goes there today
block0, block1  a hollow barrier of plastic, 1.2 metres long, red or white; a row of them across the longer way
tyres  two metres of wall, three tyres high and two deep, held together by a band: violet and white by turns
duck  swims on a pond
planks  two metres of a low bridge, ten metres wide: the top of the planks lies at 0
stall0, stall1  a market stall under a striped cloth, full of turnips; its front looks along -z
turnip  the largest one ever, on a stone
workshop  sixteen metres long, along z, with an open door at each end that a car fits through: benches full of toys and parcels on both sides, windows, a thick roof of snow. Its floor lies at 0
Letters and arrows are drawn here, corner by corner. Run from the root of the checkout: python art/rallycross/props.py"""
import importlib.util
import sys
from math import cos, pi, sin, tau
from pathlib import Path
from random import Random

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'art/props'))
from materials import *
from mesh import Mesh, rgb, save_glb
spec = importlib.util.spec_from_file_location('outback', ROOT / 'art/place_outback/props.py'); outback = importlib.util.module_from_spec(spec); spec.loader.exec_module(outback)
drawn = outback.drawn

VIOLET, DEEP, WHITE, BLACK, STEEL, RED = '7a35d8', '35146b', 'f4f1ea', '1b1a1c', 'a4a6a2', 'bf1510'
# broad letters in a field of 5 by 7, drawn as outlines; a hole is painted over in the colour of the board
LETTER = {'J': ([[(2.9, 7), (5, 7), (5, 2), (3.9, 0), (1.1, 0), (0, 1.5), (0, 2.7), (2, 2.7), (2, 1.9), (2.9, 1.9)]], []), 'O': ([[(1.1, 0), (3.9, 0), (5, 1.3), (5, 5.7), (3.9, 7), (1.1, 7), (0, 5.7), (0, 1.3)]], [[(2, 1.8), (3, 1.8), (3, 5.2), (2, 5.2)]]),
          'K': ([[(0, 0), (2, 0), (2, 7), (0, 7)], [(2, 2.6), (3.1, 0), (5.3, 0), (3.3, 3.9), (5.2, 7), (3.1, 7), (2, 5)]], []), 'E': ([[(0, 0), (4.8, 0), (4.8, 1.8), (2, 1.8), (2, 2.7), (4.3, 2.7), (4.3, 4.4), (2, 4.4), (2, 5.2), (4.8, 5.2), (4.8, 7), (0, 7)]], []),
          'R': ([[(0, 0), (2, 0), (2, 2.4), (2.5, 2.4), (3.1, 0), (5.2, 0), (4.3, 2.8), (5, 3.6), (5, 5.8), (3.9, 7), (0, 7)]], [[(2, 4), (3, 4), (3, 5.4), (2, 5.4)]])}


def joker(way, lod):
    m = Mesh(); wide, low, high = 3.6, 1.25, 3.05; mid = (low + high) / 2
    for x in (-1.45, 1.45): m.beam((x, -.5, .07), (x, high + .05, .07), .05, .05, ALLOY, STEEL, sides=(8, 5, 3)[lod], closed=lod == 0); m.beam((x, .05, .95), (x, 2.2, .1), .035, .035, ALLOY, STEEL, sides=(6, 4, 3)[lod], closed=False)
    m.box(0, mid, 0, wide, high - low, .06, PLAIN, DEEP); f = -.032; half = wide / 2
    drawn(m, [(-half + .05, low + .05), (half - .05, low + .05), (half - .05, high - .05), (-half + .05, high - .05)], f, WHITE); drawn(m, [(-half + .10, low + .10), (half - .10, low + .10), (half - .10, high - .10), (-half + .10, high - .10)], f - .003, VIOLET)
    if lod < 2:
        k = .098; x = -(5 * 5 + 4 * .9) / 2 * k
        for c in 'JOKER':
            solid, holes = LETTER[c]
            for o in solid: drawn(m, o, f - .006, WHITE, k, (x, low + .98))
            for o in holes: drawn(m, o, f - .009, VIOLET, k, (x, low + .98))
            x += 5.9 * k
    else: drawn(m, [(-1.3, low + 1.05), (1.3, low + 1.05), (1.3, low + 1.55), (-1.3, low + 1.55)], f - .006, WHITE)
    arrow = [(-1.25, -.13), (.45, -.13), (.45, -.34), (1.25, 0), (.45, .34), (.45, .13), (-1.25, .13)]
    drawn(m, [(x * way, y) for x, y in arrow][::way], f - .006, 'ffc21a', 1, (0, low + .52)); return m


def crossing(lod):
    m = Mesh(); low, high, half = 1.15, 3.15, 1.0; mid = (low + high) / 2
    for x in (-.8, .8): m.beam((x, -.5, .07), (x, high + .05, .07), .05, .05, ALLOY, STEEL, sides=(8, 5, 3)[lod], closed=lod == 0); m.beam((x, .05, .95), (x, 2.2, .1), .035, .035, ALLOY, STEEL, sides=(6, 4, 3)[lod], closed=False)
    m.box(0, mid, 0, 2 * half, 2 * half, .06, PLAIN, DEEP); f = -.032
    drawn(m, [(-half + .05, low + .05), (half - .05, low + .05), (half - .05, high - .05), (-half + .05, high - .05)], f, WHITE); drawn(m, [(-half + .10, low + .10), (half - .10, low + .10), (half - .10, high - .10), (-half + .10, high - .10)], f - .003, VIOLET)
    for turn, col, z, w in ((1, WHITE, .006, .15), (-1, VIOLET, .008, .24), (-1, 'ffc21a', .010, .15)): # an arrow from below on one side to above on the other, and one over it
        c, s = cos(pi / 4) * turn, sin(pi / 4); at = lambda a, b: (a * c - b * s, a * s + b * c); long = .92 if w < .2 else .66
        drawn(m, [at(-.92 if w < .2 else -.66, -w), at(.42 if w < .2 else long, -w), at(.42 if w < .2 else long, w), at(-.92 if w < .2 else -.66, w)][::turn], f - z, col, 1, (0, mid))
        if w < .2: drawn(m, [at(.40, -.36), at(.95, 0), at(.40, .36)][::turn], f - z, col, 1, (0, mid))
    return m


def stripes(wide, crown, lod):
    m = Mesh(); n = round(wide * 2 / .8); n += n % 2; y = lambda x: .034 - crown * (x / wide) ** 2
    for i in range(n):
        a, b = -wide + 2 * wide * i / n, -wide + 2 * wide * (i + 1) / n
        for j in range(2): z0, z1 = -.7 + j * .7, j * .7; m.poly([(a, y(a), z1), (b, y(b), z1), (b, y(b), z0), (a, y(a), z0)], PLAIN, 'ffc21a' if (i + j) % 2 else VIOLET)
    return m


def shut(lod):
    m = Mesh(); half, high, mid = 1.86, 1.02, 2.15; long = (half * half + high * high) ** .5; wide, thick = .215, .045
    for turn, z in ((1, -.095), (-1, -.150)): # two beams nailed to the board, one over the other: white, with a red one painted on.
        c, s = half / long, high / long * turn; at = lambda a, b: (a * c - b * s, a * s + b * c); corner = [at(-long, -wide), at(long, -wide), at(long, wide), at(-long, wide)]
        drawn(m, corner, z, WHITE, 1, (0, mid)); drawn(m, [at(-long, -.145), at(long, -.145), at(long, .145), at(-long, .145)], z - .008, RED, 1, (0, mid)); ring = [(-x, y + mid) for x, y in corner]
        m.poly([(x, y, z + thick) for x, y in (ring[0], ring[3], ring[2], ring[1])], PLAIN, WHITE)
        if lod < 2:
            for (x0, y0), (x1, y1) in zip(ring, ring[1:] + ring[:1]): m.poly([(x0, y0, z), (x0, y0, z + thick), (x1, y1, z + thick), (x1, y1, z)], PLAIN, WHITE)
    return m


def block(col, lod):
    m = Mesh(); half = .59; side = [(.22, 0), (.22, .13), (.125, .40), (.095, .80), (.07, .85)] if lod < 2 else [(.22, 0), (.20, .16), (.07, .85)]
    ring = [(-z, y) for z, y in side] + [(z, y) for z, y in side[::-1]]
    for (z0, y0), (z1, y1) in zip(ring, ring[1:]): m.poly([(-half, y0, z0), (-half, y1, z1), (half, y1, z1), (half, y0, z0)], PLAIN, col)
    for e in (-1, 1):
        for (z0, y0), (z1, y1) in zip(side, side[1:]): ps = [(e * half, y0, -z0), (e * half, y1, -z1), (e * half, y1, z1), (e * half, y0, z0)]; m.poly(ps if e > 0 else ps[::-1], PLAIN, col)
    if lod < 2: # where the fork of a lorry goes in, and a dent along each side, darker because less light falls into it
        for e in (-1, 1):
            for x in (-.27, .27): f = [(x - .10, .015, e * .222), (x - .10, .085, e * .222), (x + .10, .085, e * .222), (x + .10, .015, e * .222)]; m.poly(f if e < 0 else f[::-1], PLAIN, BLACK)
            f = [(-.44, .45, e * .1235), (-.44, .74, e * .1018), (.44, .74, e * .1018), (.44, .45, e * .1235)]; m.poly(f if e < 0 else f[::-1], PLAIN, tuple(v * .72 for v in rgb(col)))
    if lod == 0: m.surface([(0, .85, 0, .045, .045), (0, .875, 0, .04, .04)], 8, PLAIN, BLACK) # the cap through which the water goes in
    return m


def tyres(lod):
    m = Mesh(); r, t = .32, .24; n = (14, 8, 5)[lod]
    for level in range(3):
        for i in range(3):
            for deep in ((-.33, .33) if lod < 2 else (0,)):
                x = (i - 1) * .667; y = t / 2 + level * t; col = VIOLET if (i + level) % 2 else WHITE
                m.surface([(x, y - t / 2, deep, r * .86, r * .86), (x, y - t * .3, deep, r, r), (x, y + t * .3, deep, r, r), (x, y + t / 2, deep, r * .86, r * .86)], n, RUBBER, col)
                if lod == 0 and level == 2: m.surface([(x, y + t / 2 + .001, deep, r * .52, r * .52), (x, y + t / 2 + .004, deep, r * .52, r * .52)], n, RUBBER, BLACK)
    m.box(0, .40, -.335 - .31, 1.98, .10, .02, RUBBER, '2a2a2c'); return m


def duck(lod):
    m = Mesh(); s = (12, 8, 5)[lod]; q = (8, 6, 4)[lod]
    m.ellipsoid(0, .07, .02, .11, .085, .19, PLAIN, 'f6f3ea', s, q); m.ellipsoid(0, .13, .17, .05, .05, .07, PLAIN, 'f6f3ea', s, q); m.beam((0, .10, -.12), (0, .27, -.16), .045, .035, PLAIN, 'f6f3ea', sides=s); m.ellipsoid(0, .29, -.17, .048, .045, .058, PLAIN, 'f6f3ea', s, q); m.box(0, .278, -.245, .042, .016, .07, PLAIN, 'e8871e')
    if lod == 0: [m.ellipsoid(e * .040, .305, -.19, .008, .009, .009, PLAIN, BLACK, 5, 4) for e in (-1, 1)]
    return m


def planks(lod):
    m = Mesh(); rng = Random(7); wide = 10.2; n = (10, 5, 1)[lod]; step = 2 / n
    for i in range(n):
        z = -1 + (i + .5) * step; k = rng.uniform(.82, 1.12); col = tuple(min(1, c * k) for c in rgb('9c8468')); shift = rng.uniform(-.05, .05) if lod == 0 else 0
        for part in range(3 if lod == 0 else 1): # three lengths of board, their ends not in a line
            a = -wide / 2 + part * wide / 3; w = wide / (3 if lod == 0 else 1); m.box(a + w / 2 + shift, -.045 + rng.uniform(-.006, .006), z, w - .012, .09, step - (.016 if lod == 0 else 0), WOOD, col)
    for x in (-1, 1):
        m.box(x * 4.98, .09, 0, .18, .18, 2, WOOD, 'f0b41c' if lod < 2 else 'c8a040'); m.box(x * 4.7, -.22, 0, .24, .26, 2, WOOD, '6e5a46')
        if lod < 2: m.beam((x * 4.85, -1.5, .5), (x * 4.85, .30, .5), .13, .12, WOOD, '7a654e', sides=(8, 5)[lod])
    return m


def market_root(m, x, y, z, r, turn, lean=(0., 0.)):
    # Four rings are enough for a handful of roots in a basket. Save the broad folded leaves for the monument.
    rings, cols = [], []
    for height, radius, color in ((-.96, .04, 'f1e2bd'), (-.15, .98, 'f6f0da'), (.58, .85, '9b4593'), (.85, .04, '873d74')):
        rings.append((x + lean[0]*height*r, y + height*r, z + lean[1]*height*r, radius*r, radius*r))
        cols.extend([color]*6)
    m.surface(rings, 5, PLAIN, cols, caps=False)
    tx, ty, tz = x+lean[0]*.8*r, y+.8*r, z+lean[1]*.8*r
    for i, color in enumerate(('628a34', '83b446', '548039')):
        a = turn + tau*i/3
        ps = [(tx + (q*cos(a)-w*sin(a))*r, ty+h*r, tz + (q*sin(a)+w*cos(a))*r)
              for q, w, h in ((0, 0, 0), (.52, -.32, .93), (1.18, 0, 1.15), (.52, .32, .93))]
        m.patch(ps, PLAIN, color)
        m.patch(ps[::-1], PLAIN, color)


def root(m, x, y, z, r, lod, leaves=5, turn=0., lean=(0., 0.)):
    """a turnip: cream below, violet above, a tuft of leaves; r = half as thick as it is"""
    s, rows = ((22, 14), (12, 8), (7, 5))[lod]
    rings, cols = [], []
    for j in range(rows + 1):
        t = j / rows; a = pi * (t - .5); w = max(.001, cos(a) ** .8) * (1 if t > .5 else 1 - .28 * (1 - 2 * t) ** 1.5); h = sin(a) * (.86 if t > .5 else 1.12); k = min(1, max(0, (t - .52) / .16)); c = mixed('f3ecd9', '8d3a86', k)
        rings.append((x + lean[0] * h * r, y + h * r, z + lean[1] * h * r, r * w, r * w)); cols += [c] * (s + 1)
    m.surface(rings, s, PLAIN, cols, caps=False)
    n = (leaves, max(3, leaves - 1), 3)[lod]; top = (x + lean[0] * r * .8, y + r * .8, z + lean[1] * r * .8)
    for i in range(n):
        a = turn + tau * i / n; out = (cos(a), sin(a)); side = (-out[1], out[0]); path = [(0, 0), (.16, .5), (.42, .98), (.86, 1.22), (1.22, 1.08)]; wide = [.05, .09, .30, .27, .03]; q = 5 if lod < 2 else 3; pick = range(5) if lod < 2 else (0, 2, 4)
        pts = [((top[0] + out[0] * path[p][0] * r + side[0] * wide[p] * r * e, top[1] + path[p][1] * r + (.05 * r if e else 0), top[2] + out[1] * path[p][0] * r + side[1] * wide[p] * r * e)) for p in pick for e in (-1, 1)]; k = len(pts) // 2
        for j in range(k - 1):
            f = [pts[2 * j], pts[2 * j + 1], pts[2 * j + 3], pts[2 * j + 2]]; c = ('5f8f34', '6fa33c', '4f7d2c')[(i + j) % 3]; m.poly(f, PLAIN, c); m.poly(f[::-1], PLAIN, c)


def mixed(a, b, k): a, b = rgb(a), rgb(b); return tuple(p + (q - p) * k for p, q in zip(a, b))


def crest(m, x, y, z, size, side, color, pitch=0):
    """A brush-painted turnip. The same mark on the shop curtains and the stone in the square."""
    root = [(0, -.95), (-.46, -.57), (-.65, -.20), (-.56, .10), (-.26, .24), (.26, .24), (.56, .10), (.65, -.20), (.46, -.57)]
    leaves = [[(-.06, .31), (-.60, .51), (-.77, .83), (-.36, .76)],
              [(-.04, .36), (-.20, .80), (.02, 1.), (.22, .82), (.10, .44)],
              [(.20, .36), (.49, .83), (.86, .81), (.66, .56)]]
    for ps in [root, *leaves]:
        m.poly([(x + a*size, y + b*size, z + b*size*pitch) for a, b in ps[::-side]], PAINT, color)


def awning(m, kind, lod, dye):
    """The cloth pulls tight over the end poles and sags between them. A scalloped hem shields the front."""
    stripes, rows = (11, 11, 5)[lod], (4, 2, 1)[lod]
    def at(u, v):
        sag = 4*u*(1-u) * (.095 + .03*sin(23*u)) + .07*sin(pi*v)
        return (u*3.50 - 1.75, 2.18 + .48*v - sag, -1.30 + 2.20*v)

    def cloth(ps, col):
        m.poly(ps, CANVAS, col)
        m.poly(ps[::-1], CANVAS, tuple(v*.77 for v in rgb(col)))

    for i in range(stripes):
        a, b = i/stripes, (i+1)/stripes
        col = dye if i % 2 == 0 else 'f6eaca'
        for j in range(rows):
            low, high = j/rows, (j+1)/rows
            cloth([at(a, low), at(a, high), at(b, high), at(b, low)], col)
        p, q = at(a, 0), at(b, 0)
        drop = .27 if kind else .22
        hem = [p, q, (q[0], q[1]-.17, -1.32), ((p[0]+q[0])/2, (p[1]+q[1])/2-drop, -1.32), (p[0], p[1]-.17, -1.32)]
        if lod == 2:
            m.poly(hem, CANVAS, col)
        else:
            cloth(hem, col)


def stock(m, x, z, y, w, h, d, lod, basket):
    """Turned straw baskets or vented packing crates, scuffed darker along the edges."""
    if basket:
        n = (10, 6)[lod]
        rings = [(x, y+h*t, z, w*r, d*r) for t, r in ((0, .40), (.73, .5), (1., .47), (1., .42), (.68, .40))]
        m.surface(rings, n, STRAW, 'f3cc86', caps=False, uv_scale=(3, 1))
        m.poly([(x+.4*w*cos(tau*i/n), y+.68*h, z-.4*d*sin(tau*i/n)) for i in range(n)], STRAW, '8f673f')
    else:
        m.box(x, y+h/2, z, w, h, d, WOOD, 'dbaa71')
        if lod == 0:
            for e in (-1, 1):
                face = [(x-w/2, y+h*.40, z+e*(d/2+.004)), (x-w/2, y+h*.52, z+e*(d/2+.004)),
                        (x+w/2, y+h*.52, z+e*(d/2+.004)), (x+w/2, y+h*.40, z+e*(d/2+.004))]
                m.patch(face[::-e], WOOD, '745236')
                for side in (-1, 1):
                    a, b = x+side*(w/2-.063), z+e*(d/2+.011)
                    m.patch([(a-.026, y, b), (a-.026, y+h, b), (a+.026, y+h, b), (a+.026, y, b)][::-e], WOOD, 'b38a5a')


def stall(kind, lod):
    m, rng = Mesh(), Random(11 + kind)
    dye, deep = (('355f97', '233f62'), ('c53f2c', '922c20'))[kind]
    awning(m, kind, lod, dye)
    for x in (-1.5, 1.5):
        for z, h in ((-.75, 2.17), (.75, 2.54)):
            m.beam((x, -.4, z), (x, h, z), .046, .04, WOOD, 'af8962', sides=(6, 4, 3)[lod], closed=False)
        if lod < 2:
            for a, b in (((x, 2.10, -1.30), (x, 2.255, -.20)), ((x, 2.255, -.20), (x, 2.56, .89))):
                m.beam(a, b, .042, .039, WOOD, 'c2935e', sides=4, closed=False)
    if lod == 2:
        m.box(0, .42, -.35, 3., .76, .94, CANVAS, dye)
        # At this range the produce is just the light and dark bands below a row of leaves.
        m.box(0, .94, -.4, 2.7, .28, .7, PLAIN, ['fbecd2', '9e448c', '9e448c', 'fbecd2'])
        for i in range(4):
            x = i*.68 - 1.02
            leaf = [(x-.31, 1.27, -.43), (x, 1.05, -.36), (x+.30, 1.27, -.43)]
            m.poly(leaf, PLAIN, '6d963e')
            m.poly(leaf[::-1], PLAIN, '6d963e')
        m.patch([(-1.44, 1.89, .66), (1.44, 1.89, .66), (1.44, 2.44, .74), (-1.44, 2.44, .74)], CANVAS, deep)
        return m
    m.box(0, .78, -.35, 3., .06, .95, WOOD, 'bc966b')
    for z, h in ((-.75, 2.075), (.75, 2.44)):
        m.beam((-1.58, h, z), (1.58, h, z), .04, .04, WOOD, 'a67d57', sides=4, cap=END)
    for x in (-1.37, 1.37):
        m.box(x, .35, -.36, .082, .82, .82, WOOD, 'a17b56')

    # The split shop curtain is readable from the road behind the stall, too.
    for i in (-1, 0, 1):
        x, y = .96*i, 1.815 + .03*i
        ps = [(x-.46, y, .65), (x-.46, 2.45, .74), (x+.46, 2.43, .74), (x+.46, y-.03, .65)]
        for e in (-1, 1):
            m.patch(ps[::-e], CANVAS, deep if i else dye)
            crest(m, x, 2.12, .695 + e*.013, .232, e, 'fae5ba', .144)
    # Loose apron below the trays, with a woven border and scooped folds.
    def edge(x, h):
        fold = .054*sin(15*x) if abs(x) > .26 else 0
        return (x, .045 + h*.72 + .024*cos(6*x)*(1-h), -.811 + fold*(1-h))
    for i in range(12):
        a, b = i*.25-1.5, (i+1)*.25-1.5
        for low, high, c in ((0, .12, deep), (.12, .17, 'f3cd88'), (.17, 1., dye)):
            m.patch([edge(a, low), edge(a, high), edge(b, high), edge(b, low)], CANVAS, c)
    crest(m, 0, .45, -.82, .26, -1, 'fff1d0')
    m.patch([(-1.45, .05, -.75), (1.45, .05, -.75), (1.45, .76, -.75), (-1.45, .76, -.75)], CANVAS, deep)

    m.patch([(-1.45, .135, -.74), (1.45, .135, -.74), (1.45, .17, -.74), (-1.45, .17, -.74)], CANVAS, 'e9bf72')
    crest(m, 0, .45, -.733, .26, 1, 'ffebc3')

    # A pair of paper lanterns on dark bamboo sticks.
    for x in (-1.27, 1.27):
        col = 'f9c665' if kind else 'f56735'
        n = (8, 5)[lod]
        m.beam((x, 1.95, -.75), (x, 2.08, -.75), .016, .016, WOOD, '593a2a', sides=3, closed=False)
        ribs = [(1.56, .09), (1.65, .145), (1.76, .162), (1.87, .145), (1.96, .09)]
        tint = [mixed(col, '5b291a', abs(i-2)*.17) for i in range(5) for _ in range(n+1)]
        m.surface([(x, y, -.75, r, r) for y, r in ribs], n, CANVAS, tint)
        if lod == 0:
            for y in (1.555, 1.965):
                m.surface([(x, y-.022, -.75, .092, .092), (x, y+.022, -.75, .092, .092)], n, WOOD, '432821', caps=False)

    for i in (-1, 0, 1):
        x = i * .97
        stock(m, x, -.39, .81, .88, .18, .76, lod, kind)
        for row in range(2 if lod == 0 else 1):
            for a in (-1, 0, 1):
                r = rng.uniform(.128, .153)
                market_root(m, x + .26*a, 1.055 + rng.uniform(-.02, .02), -.53 + row*.28, r, rng.uniform(0, 6),
                            (rng.uniform(-.28, .28), rng.uniform(-.42, .03)))
    for x, z in ((1.75, -.3), (1.86, .35)):
        stock(m, x, z, 0, .56, .40, .5, lod, False)
        for a, b in ((-.126, -.106), (.125, -.052), (.0, .136)):
            market_root(m, x + a, .47, z + b, .138, a*9)
    return m


def turnip(lod):
    m = Mesh()
    # Two courses of stone, with level joints at a brick's scale all the way round.
    n = (20, 11, 8)[lod]
    m.surface([(0, -.6, 0, 2.35, 2.35), (0, .30, 0, 2.3, 2.3), (0, .38, 0, 2.2, 2.2),
               (0, .38, 0, 1.6, 1.6), (0, .95, 0, 1.5, 1.5)], n, STONE, 'c8bdaa', caps=False, uv_scale=(8, 1.15))
    cap = [(1.5*cos(tau*i/n), .95, -1.5*sin(tau*i/n)) for i in range(n)]
    m.poly(cap, STONE, 'c8bdaa', uv=[(x/1.6, z/1.6) for x, y, z in cap])
    if lod < 2:
        m.surface([(0, .76, 0, 1.55, 1.55), (0, .85, 0, 1.54, 1.54)], n, ALLOY, 'cf9142', caps=False)
        m.box(0, .67, -1.53, .78, .50, .16, ALLOY, '755839')
        crest(m, 0, .67, -1.617, .225, -1, 'ffd479')
        if lod == 0:
            for x in (-.335, .335):
                for y in (.48, .86):
                    m.poly([(x+.026*cos(tau*i/6), y-.026*sin(tau*i/6), -1.619) for i in range(6)], ALLOY, 'f7c97e')
    root(m, 0, 3.15, 0, 2.05, lod, 9, .3)
    return m


# The open workshop spans the joker. The collision walls, light pools and smoke outlet
# have matching positions in globe-dress.ts and gfx/noel/index.ts.
LENGTH, WIDTH, EAVES, RIDGE, DOOR, HEAD = 8., 5.3, 4.3, 8.3, 4.62, 3.95
CRANBERRY, IVORY, FIR, HONEY, PINE = 'c13e31', 'fff1d5', '236253', 'f5b545', '95613f'


def gable(m, end, lod):
    """Looking at either door from outside, x runs to the right. A glazed star over a painted sign."""
    def panel(ps, out, mat, col, uv=None):
        if uv is None:
            uv = [(x/1.55, -y/1.55) for x, y in ps]
        m.poly([(end*x, y, end*(LENGTH+out)) for x, y in ps], mat, col, uv=uv)

    def wall(ps):
        panel(ps, 0, WOOD_RED, CRANBERRY)
        panel(ps[::-1], 0, WOOD, 'daae7c')

    def strip(x, y, w, h, col, depth=.19):
        panel([(x-w/2, y-h/2), (x+w/2, y-h/2), (x+w/2, y+h/2), (x-w/2, y+h/2)], depth, WOOD_RED, col)

    wall([(-WIDTH, EAVES), (WIDTH, EAVES), (0, RIDGE)])
    wall([(-DOOR, HEAD), (DOOR, HEAD), (DOOR, EAVES), (-DOOR, EAVES)])
    z = end*LENGTH
    # Continuous posts and lintel, with diagonal candy stripes painted on each face.
    m.box(0, HEAD+.13, z, 2*DOOR+.26, .26, .34, WOOD, IVORY)
    for side in (-1, 1):
        wall([(side*DOOR, -.50), (side*WIDTH, -.50), (side*WIDTH, EAVES), (side*DOOR, EAVES)][::side])
        m.box(side*DOOR, HEAD/2, z, .26, HEAD, .34, WOOD, IVORY)
        for i in range(7 if lod < 2 else 4):
            y = .09 + i*(.555 if lod < 2 else .97)
            h = .27 if lod < 2 else .47
            x = side*DOOR
            ps = [(x-.13, y), (x+.13, y+.18), (x+.13, y+.18+h), (x-.13, y+h)]
            panel(ps, .177, PAINT, 'da3123')
            if lod < 2:
                panel(ps[::-1], -.177, PAINT, 'da3123')
        if lod < 2:
            m.box(side*(WIDTH-.095), 2.08, z, .19, 4.48, .18, WOOD, IVORY)
            m.beam((0, RIDGE+.02, z+end*.5), (side*(WIDTH+.75), EAVES-.55, z+end*.5),
                   .14, .14, WOOD, IVORY, sides=4)
            # The ends of the trusses under the eaves.
            m.beam((side*3.45, 4.21, z+end*.08), (side*1.11, 6.94, z+end*.08), .10, .10, WOOD, IVORY, sides=4, closed=False)
    for i in range(11 if lod < 2 else 7):
        x = -4.35 + i*(.82 if lod < 2 else 1.30)
        w = .39 if lod < 2 else .63
        ps = [(x, HEAD), (x+w, HEAD), (x+w+.2, HEAD+.26), (x+.2, HEAD+.26)]
        panel(ps, .177, PAINT, 'da3123')
        if lod < 2:
            panel(ps[::-1], -.177, PAINT, 'da3123')

    # Two strips of carved trim and a dark green lozenge with gold cut ends.
    if lod < 2:
        strip(0, 4.33, 9.94, .10, FIR, .07)
        strip(0, 4.43, 9.72, .05, HONEY, .075)
        m.box(0, 4.94, z+end*.135, 3.62, .95, .24, WOOD, PINE)
    for w, h, depth, color in ((2.16, .54, .266, HONEY), (2.04, .47, .277, FIR)):
        panel([(-w, 4.94), (-w+.29, 4.94-h), (w-.29, 4.94-h), (w, 4.94), (w-.29, 4.94+h), (-w+.29, 4.94+h)], depth, WOOD_RED, color)
    letters = {
        'T': ([[(0, 7), (5.8, 7), (5.8, 5.3), (3.9, 5.3), (3.9, 0), (1.9, 0), (1.9, 5.3), (0, 5.3)]], []),
        'O': LETTER['O'],
        'Y': ([[(0, 7), (1.95, 7), (2.8, 4.5), (3.65, 7), (5.6, 7), (3.75, 2.8), (3.75, 0), (1.85, 0), (1.85, 2.8)]], []),
        'S': ([[(.8, 0), (4.35, 0), (5.3, 1), (5.3, 3.25), (4.45, 4.2), (1.85, 4.2), (1.85, 5.4),
                (5.1, 5.4), (5.1, 7), (1, 7), (0, 6), (0, 3.8), (1.0, 2.7), (3.5, 2.7), (3.5, 1.6), (.1, 1.6), (.1, .8)]], []),
    }
    for j, letter in enumerate('TOYS'):
        for layer, parts in enumerate(letters[letter]):
            for shape in parts:
                ps = [(end*((x - 2.7)*.11 + (j-1.5)*.72), 4.60 + y*.098, z+end*(.29+.008*layer)) for x, y in shape]
                m.poly(ps, PAINT, FIR if layer else IVORY, faces=outback.ears(shape), normals=[(0, 0, end)]*len(ps))

    # The fanlight stays lit on the far model. Each folded point of the star catches light differently.
    n = (20, 12, 8)[lod]
    if lod < 2:
        m.beam((0, 6.45, z), (0, 6.45, z+end*.095), 1., 1., WOOD, PINE, sides=n, closed=False)
    for r, depth, mat, color in ((1., .095, WOOD, IVORY), (.90, .112, WOOD, FIR), (.78, .122, PANE, WHITE)):
        circle = [(r*cos(tau*i/n), 6.45+r*sin(tau*i/n)) for i in range(n)]
        panel(circle, depth, mat, color, [(.5+x*.55, .5-(y-6.45)*.55) for x, y in circle])
    rim = []
    for i in range(10):
        a, r = pi/2 + tau*i/10, .746 if i%2 == 0 else .31
        rim.append((end*r*cos(a), 6.45+r*sin(a), z+end*.156))
    for i in range(10):
        m.poly([(0, 6.45, z+end*.38), rim[i], rim[(i+1)%10]], PAINT, ('ffd368', 'eb8d21')[i%2])
    if lod == 0:
        for side in (-1, 1):
            for i in range(7):
                x = side*(1.01 + i*.64)
                y = RIDGE - abs(x)*(RIDGE-EAVES)/WIDTH - .48
                drop = (.19, .28, .17)[i%3]
                panel([(x-.098, y), (x, y-drop), (x+.098, y), (x, y+drop)], .076, WOOD, IVORY)


def workshop_side(m, side, lod):
    """Boarding, shutters, glazed casements outside and inside. The upper shelf sits above the glass."""
    def face(z, y, w, h, mat, col, depth, outside=True):
        a, b = z-w/2, z+w/2
        ps = [(a, y-h/2), (a, y+h/2), (b, y+h/2), (b, y-h/2)]
        turn = side if outside else -side
        uv = [(0, 1), (0, 0), (1, 0), (1, 1)] if mat == PANE else [(u/1.6, -v/1.6) for u, v in ps]
        m.poly([(side*(WIDTH+depth), v, u) for u, v in ps[::turn]], mat, col, uv=uv[::turn])

    face(0, 1.90, 2*LENGTH, 4.80, WOOD_RED, CRANBERRY, 0)
    face(0, 1.90, 2*LENGTH, 4.80, WOOD, 'efbf8f', 0, False)
    face(0, .17, 2*LENGTH, .64, STONE, 'c7bfac', .02)
    if lod < 2:
        m.box(side*(WIDTH+.07), .54, 0, .15, .11, 2*LENGTH, WOOD, IVORY)
        m.box(side*(WIDTH+.07), 3.72, 0, .18, .19, 2*LENGTH, WOOD, FIR)
        if lod == 0:
            for i in range(13):
                face(0, .72 + .24*i, 2*LENGTH, .024, WOOD, '7f3126', .012)
    for z in (-5.25, -1.75, 1.75, 5.25):
        for outside in (True, False):
            if not outside and lod == 2:
                continue
            sign = 1 if outside else -1
            face(z, 2.11, 1.71, 1.75, WOOD, IVORY if outside else PINE, .049*sign, outside)
            face(z, 2.11, 1.39, 1.43, PANE, WHITE, .068*sign, outside)
            if lod < 2:
                face(z, 2.11, .079, 1.51, WOOD, IVORY, .083*sign, outside)
                face(z, 2.24, 1.47, .079, WOOD, IVORY, .086*sign, outside)
        if lod < 2:
            m.box(side*(WIDTH+.115), 1.23, z, .28, .126, 1.97, SNOW, 'e9eff9')
            for e in (-1, 1):
                u = z + e*1.12
                face(u, 2.11, .44, 1.65, WOOD_RED, FIR, .056)
                if lod == 0:
                    face(u, 1.51, .45, .092, WOOD, '468071', .069)
                    face(u, 2.71, .45, .092, WOOD, '468071', .069)
                    m.poly([(side*(WIDTH+.075), y, q) for y, q in [(2.11, u-.115), (2.29, u), (2.11, u+.115), (1.93, u)][::side]], PAINT, IVORY)
    if lod < 2:
        for i in (-1, 0, 1):
            m.box(side*(WIDTH-.045), 2., 3.5*i, .19, 4., .15, WOOD, PINE)


def snow_roof(m, lod):
    """Boards underneath, snow hanging past them. The two slopes share a ridge, right down to each dip."""
    slope, span, lip = (RIDGE-EAVES)/WIDTH, LENGTH+.74, WIDTH+1.01
    n = (12, 7, 3)[lod]
    for side in (-1, 1):
        under = [(0, RIDGE, -span), (0, RIDGE, span), (side*lip, RIDGE-lip*slope, span), (side*lip, RIDGE-lip*slope, -span)]
        m.poly(under[::-side], WOOD, 'b9885e', uv=[(z/1.8, x/1.45) for x, y, z in under[::-side]])
        rows = []
        for j in range(5):
            x = side * lip * j/4
            row = []
            for i in range(n+1):
                z = span*(2*i/n - 1)
                fat = .44 + .10*sin(z*.9 + j) + .06*sin(z*2.3 + side*j)
                edge = min(1., .40 + 4*min(i, n-i)/n)
                row.append((x, RIDGE - abs(x)*slope + .10 + fat*edge*(1.12 if j < 4 else .28), z))
            rows.append(row)
        for j in range(4):
            for i in range(n):
                ps = [rows[j][i], rows[j][i+1], rows[j+1][i+1], rows[j+1][i]][::side]
                m.poly(ps, SNOW, 'eef2f8', uv=[(x/2, z/2) for x, y, z in ps])
            for e in (-1, 1):
                i = 0 if e < 0 else n
                a, b = rows[j][i], rows[j+1][i]
                ps = [a, b, (b[0], RIDGE-abs(b[0])*slope, b[2]), (a[0], RIDGE-abs(a[0])*slope, a[2])]
                m.poly(ps[::-side*e], SNOW, 'e7eef9')
        for i in range(n):
            a, b = rows[4][i], rows[4][i+1]
            y = RIDGE - lip*slope
            m.poly([a, b, (b[0], y-.095, b[2]), (a[0], y-.095, a[2])][::side], SNOW, 'e2e8f2')
        if lod == 0:
            # Short icicles tucked under the rolled edge, in groups where it drips.
            for i in range(19):
                z = 8.12*sin(2.4*i + side)
                x = side*(lip-.046)
                y = RIDGE - lip*slope
                m.beam((x, y+.05, z), (x, y-.20-.19*sin(i*1.8)**4, z), .042, .005, GLASS, 'c6e8ee', sides=3, closed=False)
    m.masonry(2.6, 7.6, 3.4, .95, 2.6, .95, STONE, 'c58e73')
    m.box(2.6, 9., 3.4, 1.05, .26, 1.05, SNOW, 'eef2f8')
    if lod < 2:
        m.box(2.6, 8.84, 3.4, 1.11, .15, 1.11, STONE, 'aa785a')


def present(m, side, z, y, w, h, color, ribbon, lod):
    """Paper parcels tied with contrasting ribbon. The back of each is up against the wall."""
    x = side*4.995
    d = .35 if y < 2 else .30
    m.box(x, y+h/2, z, d, h, w, CANVAS, color)
    if lod > 0:
        return
    a = x - side*(d/2+.006)
    for low, high, half in ((y, y+h, .036), (y+h*.52, y+h*.52+.053, w/2)):
        m.patch([(a, low, z-half), (a, high, z-half), (a, high, z+half), (a, low, z+half)][::-side], PAINT, ribbon)
    for e in (-1, 1):
        v = z + e*(w/2+.004)
        m.patch([(x-.034, y, v), (x-.034, y+h, v), (x+.034, y+h, v), (x+.034, y, v)][::-e], PAINT, ribbon)
    for dx, dz, top in ((d/2, .036, y+h+.005), (.034, w/2, y+h+.008)):
        m.patch([(x-dx, top, z-dz), (x-dx, top, z+dz), (x+dx, top, z+dz), (x+dx, top, z-dz)], PAINT, ribbon)


def engine(m, side, z):
    """A wooden engine on the bench. Four red wheels, a little cab and a brass funnel."""
    x = side*4.965
    m.box(x, 1.09, z, .39, .12, 1.06, WOOD_RED, 'cc3332')
    m.box(x, 1.40, z+.29, .38, .52, .36, PAINT, '337e72')
    m.box(x, 1.69, z+.29, .47, .074, .45, WOOD_RED, 'd1382a')
    m.box(x, 1.48, z+.29, .395, .21, .21, PLAIN, '302737')
    m.beam((x, 1.32, z-.48), (x, 1.32, z+.15), .16, .16, PAINT, '29618c', sides=8)
    m.beam((x, 1.455, z-.36), (x, 1.65, z-.36), .058, .092, ALLOY, HONEY, sides=6)
    for offset in (-.35, .30):
        m.beam((x-.236, 1.034, z+offset), (x+.236, 1.034, z+offset), .134, .134, PAINT, 'd84e33', sides=8)
        m.beam((x-side*.23, 1.034, z+offset), (x-side*.255, 1.034, z+offset), .05, .05, PAINT, HONEY, sides=5)


def workshop(lod):
    m, rng = Mesh(), Random(24)
    # Each board catches the headlights a little differently. The surface remains at road height.
    n = (38, 14, 2)[lod]
    for i in range(n):
        a, b = LENGTH*(2*i/n-1), LENGTH*(2*(i+1)/n-1)
        tone = rng.uniform(.84, 1.12)
        ps = [(-WIDTH, 0, a), (-WIDTH, 0, b), (WIDTH, 0, b), (WIDTH, 0, a)]
        m.poly(ps, WOOD, tuple(tone*p for p in rgb('b78c65')), uv=[(x/2, z/1.55) for x, y, z in ps])
    for side in (-1, 1):
        workshop_side(m, side, lod)
        gable(m, side, lod)
    snow_roof(m, lod)
    if lod == 2:
        return m
    # Tied rafters and enamel lamps centred on the pools of light in the lane.
    for z in (-7.8, -4., 0., 4., 7.8):
        m.box(0, EAVES-.02, z, 2*WIDTH, .20, .20, WOOD, PINE)
        m.box(0, (EAVES+RIDGE)/2, z, .18, RIDGE-EAVES, .18, WOOD, PINE)
        if abs(z) < 5:
            for side in (-1, 1):
                m.beam((side*2.84, EAVES, z), (0, EAVES+2.42, z), .092, .092, WOOD, 'b08052', sides=4, closed=False)
            m.beam((0, EAVES-.1, z), (0, 3.86, z), .018, .018, PLAIN, '30241b', sides=4, closed=False)
            n = (9, 6)[lod]
            m.surface([(0, 3.58, z, .34, .34), (0, 3.80, z, .10, .10), (0, 3.88, z, .05, .05)], n, PAINT, FIR, caps=False)
            m.surface([(0, 3.48, z, .075, .075), (0, 3.54, z, .13, .13), (0, 3.60, z, .33, .33)], n, PANE, IVORY)
    paper = ('cd3024', '398453', '4c84b1', 'dea330', '966190', 'ead1ac', 'de6931')
    for side in (-1, 1):
        x = side*(WIDTH-.36)
        m.box(x, .86, 0, .62, .08, 2*LENGTH-1.4, WOOD, 'e0b582')
        m.box(x+side*.10, .43, 0, .10, .80, 2*LENGTH-1.6, WOOD, PINE)
        m.box(x+side*.10, 3.05, 0, .42, .06, 2*LENGTH-1.6, WOOD, 'c49163')
        for i in range(17 if lod == 0 else 11):
            z = -6.84 + i*(.855 if lod == 0 else 1.368)
            if abs(z) > .65:
                w, h = rng.uniform(.37, .64), rng.uniform(.21, .60)
                j = (3*i+side)%7
                present(m, side, z, .90, w, h, paper[j], paper[(j+4)%7], lod)
                if lod == 0 and (i+side)%5 == 1:
                    present(m, side, z+.033, .90+h, w*.76, .24, paper[(j+3)%7], IVORY, lod)
            if lod == 0 and i%2 == 0:
                present(m, side, z+rng.uniform(-.15, .15), 3.08, rng.uniform(.33, .52), rng.uniform(.22, .45), paper[(i+3)%7], IVORY, lod)
        if lod == 0:
            engine(m, side, 0)
            for z in (-6.75, -3.35, .0, 3.35, 6.75):
                m.box(x-side*.21, .44, z, .11, .82, .12, WOOD, 'ae794c')
    return m


if __name__ == '__main__':
    make = {'joker_R': lambda l: joker(1, l), 'joker_L': lambda l: joker(-1, l), 'crossing': crossing, 'stripes0': lambda l: stripes(5.9, .055, l), 'stripes1': lambda l: stripes(4.3, .05, l), 'shut': shut, 'block0': lambda l: block(RED, l), 'block1': lambda l: block(WHITE, l), 'tyres': tyres, 'duck': duck, 'planks': planks, 'stall0': lambda l: stall(0, l), 'stall1': lambda l: stall(1, l), 'turnip': turnip, 'workshop': workshop}
    things = {f'{name}/{i}': fn(i) for name, fn in make.items() for i in range(3)}; out = ROOT / 'assets/props/rallycross.glb'
    save_glb(out, things); print(out.name, out.stat().st_size // 1024, 'KB', {k: m.count() for k, m in things.items()})
