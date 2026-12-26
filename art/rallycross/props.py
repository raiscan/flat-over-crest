"""What stands beside the circuits, in the format of the game's other props: assets/props/rallycross.glb
joker_R, joker_L  a violet board on two legs with JOKER on it and an arrow to the right or the left, for whoever comes along the road
tyres  two metres of wall, three tyres high and two deep, held together by a band: violet and white by turns
duck  swims on a pond
planks  two metres of a low bridge, ten metres wide: the top of the planks lies at 0
stall0, stall1  a market stall under a striped cloth, full of turnips; its front looks along -z
turnip  the largest one ever, on a stone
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

VIOLET, DEEP, WHITE, BLACK, STEEL = '7a35d8', '35146b', 'f4f1ea', '1b1a1c', 'a4a6a2'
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


if __name__ == '__main__':
    make = {'joker_R': lambda l: joker(1, l), 'joker_L': lambda l: joker(-1, l), 'tyres': tyres, 'duck': duck, 'planks': planks, 'stall0': lambda l: stall(0, l), 'stall1': lambda l: stall(1, l), 'turnip': turnip}
    things = {f'{name}/{i}': fn(i) for name, fn in make.items() for i in range(3)}; out = ROOT / 'assets/props/rallycross.glb'
    save_glb(out, things); print(out.name, out.stat().st_size // 1024, 'KB', {k: m.count() for k, m in things.items()})
