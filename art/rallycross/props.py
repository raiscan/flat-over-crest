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


def root(m, x, y, z, r, lod, leaves=5, turn=0., lean=(0., 0.)):
    """a turnip: cream below, violet above, a tuft of leaves; r = half as thick as it is"""
    s, rows = ((22, 14), (12, 8), (7, 5))[lod]; rings, cols = [], []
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


def stall(kind, lod):
    m = Mesh(); rng = Random(11 + kind); w, d = 3.0, 1.5; cloth = (('f4efe2', '2f5f9e'), ('f4efe2', 'c23a2e'))[kind]
    for x in (-1, 1):
        for z, h in ((-d / 2, 2.15), (d / 2, 2.55)): m.beam((x * w / 2, -.4, z), (x * w / 2, h, z), .045, .04, WOOD, '8a6d4c', sides=(7, 5, 3)[lod], closed=False)
    m.box(0, .78, -.35, w, .06, .95, WOOD, 'b08f66'); m.box(0, .40, -.79, w, .72, .04, WOOD, '9a7a54'); n = (10, 10, 4)[lod]
    for i in range(n): # the cloth hangs down in front with a wavy hem
        a, b = -w / 2 - .25 + (w + .5) * i / n, -w / 2 - .25 + (w + .5) * (i + 1) / n; c = cloth[i % 2]; ps = [(a, 2.66, d / 2 + .15), (b, 2.66, d / 2 + .15), (b, 2.18, -d / 2 - .55), (a, 2.18, -d / 2 - .55)]; m.poly(ps, CANVAS, c); m.poly(ps[::-1], CANVAS, tuple(v * .7 for v in rgb(c))); mid = (a + b) / 2; fr = [(a, 2.18, -d / 2 - .55), (b, 2.18, -d / 2 - .55), (b, 1.98, -d / 2 - .57), (mid, 1.90, -d / 2 - .57), (a, 1.98, -d / 2 - .57)]; m.poly(fr, CANVAS, c); m.poly(fr[::-1], CANVAS, c)
    if lod == 2: m.box(0, .92, -.4, w - .3, .2, .7, PLAIN, 'b58bb0'); return m
    for i in range(3): # crates that lean towards whoever comes to buy
        x = (i - 1) * .97; m.box(x, .87, -.42, .88, .13, .74, WOOD, ('c9a878', 'b99665', 'd0b184')[i])
        for a in range(3):
            for b in range((2, 1)[lod]): r = rng.uniform(.12, .15); root(m, x - .29 + a * .29 + rng.uniform(-.02, .02), .97 + rng.uniform(0, .03), -.60 + b * .30, r, 2, 3, rng.uniform(0, 6), (rng.uniform(-.3, .3), rng.uniform(-.5, 0)))
    for x, z in ((1.75, -.3), (1.86, .35)): r = .30; m.box(x, .20, z, .56, .40, .5, WOOD, 'a98660'); [root(m, x + a, .45, z + b, .15, 2, 4, a * 9) for a, b in ((-.13, -.1), (.13, .08), (.02, .16))]
    return m


def turnip(lod):
    m = Mesh(); s = (28, 16, 8)[lod]; m.surface([(0, -.6, 0, 2.35, 2.35), (0, .30, 0, 2.3, 2.3), (0, .38, 0, 2.2, 2.2)], s, STONE, 'a39c8c'); m.surface([(0, .38, 0, 1.6, 1.6), (0, .95, 0, 1.5, 1.5)], s, STONE, 'b4ad9b'); root(m, 0, 3.15, 0, 2.05, lod, 9, .3); return m


def workshop(lod):
    m = Mesh(); rng = Random(24); L, W, E, R, D, T = 8., 5.3, 4.3, 8.3, 4.62, 3.95 # half its length, half its width, eaves, ridge, half the door, its height
    red, trim, dark = 'a8382c', 'f1ece0', '6b4a35'
    def both(ps, mat, col, uv=None, inner=None): m.poly(ps, mat, col, uv=uv); m.poly(ps[::-1], mat, inner or col, uv=uv[::-1] if uv else None)
    # boards of the floor and the four walls; the gables stand open as wide as the road
    n = (16, 8, 2)[lod]
    for i in range(n): z = -L + (i + .5) * 2 * L / n; k = rng.uniform(.86, 1.1); m.box(0, -.04, z, 2 * W - .1, .08, 2 * L / n - (.02 if lod == 0 else 0), WOOD, tuple(min(1, c * k) for c in rgb('a58a68')))
    for s in (-1, 1):
        x = s * W; tiles = [((z + L) / 1.6, y / 1.6) for z, y in ((-L, -.5), (-L, E), (L, E), (L, -.5))]; ps = [(x, -.5, -L), (x, E, -L), (x, E, L), (x, -.5, L)]; both(ps if s < 0 else ps, WOOD_RED, red, tiles, 'c9a878')
        for z in ((-5.2, -1.75, 1.75, 5.2) if lod < 2 else (-3.5, 3.5)):
            for f, mat, col, g, out in ((.16, PLAIN, trim, 0, .03), (0, PANE, 'ffffff', 0, .05)):
                w, a, b = (.62 + f, 1.35 - f, 2.75 + f) if lod < 2 else (1.6 + f, 1.35 - f, 2.75 + f); o = x + s * out; q = [(o, a, z - w), (o, b, z - w), (o, b, z + w), (o, a, z + w)]; m.poly(q if s > 0 else q[::-1], mat, col, uv=((0, 1), (0, 0), (1, 0), (1, 1)))
            if lod < 2: m.box(x + s * .06, 2.05, z, .05, 1.4, .06, PLAIN, trim); m.box(x + s * .06, 2.05, z, .05, .06, 1.24, PLAIN, trim)
    for e in (-1, 1):
        z = e * L; up = [(-W, E), (-D, E), (-D, T), (D, T), (D, E), (W, E), (0, R)]
        for ps in ([(-W, -.5), (-W, E), (-D, E), (-D, -.5)], [(D, -.5), (D, E), (W, E), (W, -.5)], [(-D, T), (-D, E), (D, E), (D, T)], [(-W, E), (0, R), (W, E)]):
            both([(x, y, z) for x, y in ps], WOOD_RED, red, [((x + W) / 1.6, y / 1.6) for x, y in ps], 'c9a878')
        # the frame of the door is striped like a sugar cane
        q = (13, 13, 5)[lod]
        for i in range(q):
            col = ('f4f1ea', 'c8261f')[i % 2]; h = T / q; [m.box(s * D, (i + .5) * h, z, .26, h, .34, PLAIN, col) for s in (-1, 1)]; w = (2 * D + .26) / q; m.box(-D - .13 + (i + .5) * w, T + .13, z, w, .26, .34, PLAIN, ('f4f1ea', 'c8261f')[(i + 1) % 2])
        r = [(cos(pi / 2 + tau * k / 10) * (.78 if k % 2 == 0 else .33), 6.05 + sin(pi / 2 + tau * k / 10) * (.78 if k % 2 == 0 else .33)) for k in range(10)] # a golden star under the ridge
        for k in range(10): a, b = r[k], r[(k + 1) % 10]; f = [(0, 6.05, z + e * .24), (a[0], a[1], z + e * .06), (b[0], b[1], z + e * .06)]; m.poly(f if e > 0 else f[::-1], PLAIN, 'ffc83a')
        if lod < 2:
            for s in (-1, 1): m.beam((0, R + .02, z + e * .5), (s * (W + .75), E - .55, z + e * .5), .11, .11, WOOD, trim, sides=4)
    # rafters, and the roof: boards below, a fat blanket of snow above that hangs over the eaves
    if lod < 2:
        for i in range(5): z = -L + .1 + i * (2 * L - .2) / 4; m.box(0, E - .02, z, 2 * W, .2, .2, WOOD, dark); m.box(0, (E + R) / 2, z, .18, R - E, .18, WOOD, dark)
    slope = (R - E) / W; over = .85; q = (12, 7, 3)[lod]; e = L + .62
    for s in (-1, 1):
        under = [(0, R + .03, -e), (0, R + .03, e), (s * (W + over), E - over * slope + .03, e), (s * (W + over), E - over * slope + .03, -e)]; m.poly(under if s < 0 else under[::-1], WOOD, '8a6a4c')
        rows = []
        for j in range(5):
            t = j / 4; x = s * (W + over + .16) * t; row = []
            for i in range(q + 1): z = -e - .12 + (2 * e + .24) * i / q; fat = .44 + .10 * sin(z * .9 + j) + .06 * sin(z * 2.3 + s); edge = min(1, .35 + 4 * min(i, q - i) / q); row.append((x, R + .10 - abs(x) * slope + fat * edge * (1.12 if j < 4 else .12), z))
            rows.append(row)
        for j in range(4):
            for i in range(q): f = [rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]]; m.poly(f if s > 0 else f[::-1], SNOW, 'eef2f8')
        for i in range(q): a, b = rows[4][i], rows[4][i + 1]; f = [a, b, (b[0] - s * .10, b[1] - .34, b[2]), (a[0] - s * .10, a[1] - .34, a[2])]; m.poly(f if s > 0 else f[::-1], SNOW, 'e2e8f2')
        for z in (0, q): col = [rows[j][z] for j in range(5)] + [(rows[j][z][0], R - abs(rows[j][z][0]) * slope, rows[j][z][2]) for j in (4, 0)]; m.poly(col if (s > 0) == (z == 0) else col[::-1], SNOW, 'e2e8f2')
    m.masonry(2.6, 7.6, 3.4, .95, 2.6, .95, STONE, 'a8a296'); m.box(2.6, 9.0, 3.4, 1.05, .26, 1.05, SNOW, 'eef2f8')
    if lod == 2: return m
    # inside: a bench along each wall, parcels and toys on it and on the shelf above, lamps from the rafters
    paper = ('c8261f', '2c7a3f', '2f5f9e', 'e8b23a', '7a35d8', 'f4f1ea', 'd8702a')
    for s in (-1, 1):
        x = s * (W - .36); m.box(x, .86, 0, .62, .08, 2 * L - 1.4, WOOD, 'b08f66'); m.box(x + s * .1, .43, 0, .1, .8, 2 * L - 1.6, WOOD, '8a6a4c'); m.box(x + s * .10, 3.05, 0, .42, .06, 2 * L - 1.6, WOOD, 'b08f66'); z = -L + 1.1; k = 0
        while z < L - 1:
            w, h, d = rng.uniform(.24, .5) * (1 + lod), rng.uniform(.2, .48), rng.uniform(.26, .46); y = .90; c = paper[rng.randrange(7)]; r = paper[(rng.randrange(6) + 1 + paper.index(c)) % 7]; m.box(x, y + h / 2, z, d, h, w, PLAIN, c)
            if lod == 0: m.box(x, y + h / 2, z, d + .012, h + .012, .055, PLAIN, r); m.box(x, y + h / 2, z, .055, h + .012, w + .012, PLAIN, r)
            if k % 2 == 0 and lod == 0: h2, w2 = rng.uniform(.18, .34), rng.uniform(.2, .4); m.box(x + s * .1, 3.08 + h2 / 2, z, .3, h2, w2, PLAIN, paper[(k * 3 + 1) % 7])
            z += w + rng.uniform(.12, .5); k += 1
        ball = rng.uniform(-2, 2); m.ellipsoid(x - s * .02, 1.10, ball, .2, .2, .2, PLAIN, 'e8451f', (12, 7)[lod], (8, 5)[lod])
    for z in (-4.0, 0., 4.0): m.beam((0, E - .1, z), (0, 3.86, z), .015, .015, PLAIN, '2a2a2c', sides=4, closed=False); m.surface([(0, 3.58, z, .34, .34), (0, 3.80, z, .10, .10), (0, 3.88, z, .05, .05)], (12, 7)[lod], PLAIN, '2c7a3f'); m.ellipsoid(0, 3.58, z, .11, .10, .11, LAMP, 'fff0d0', (8, 5)[lod], (6, 4)[lod])
    return m


if __name__ == '__main__':
    make = {'joker_R': lambda l: joker(1, l), 'joker_L': lambda l: joker(-1, l), 'crossing': crossing, 'stripes0': lambda l: stripes(5.9, .055, l), 'stripes1': lambda l: stripes(4.3, .05, l), 'shut': shut, 'block0': lambda l: block(RED, l), 'block1': lambda l: block(WHITE, l), 'tyres': tyres, 'duck': duck, 'planks': planks, 'stall0': lambda l: stall(0, l), 'stall1': lambda l: stall(1, l), 'turnip': turnip, 'workshop': workshop}
    things = {f'{name}/{i}': fn(i) for name, fn in make.items() for i in range(3)}; out = ROOT / 'assets/props/rallycross.glb'
    save_glb(out, things); print(out.name, out.stat().st_size // 1024, 'KB', {k: m.count() for k, m in things.items()})
