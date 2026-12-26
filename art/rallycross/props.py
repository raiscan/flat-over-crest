"""What stands beside the circuits, in the format of the game's other props: assets/props/rallycross.glb
joker_R, joker_L  a violet board on two legs with JOKER on it and an arrow to the right or the left, for whoever comes along the road
tyres  two metres of wall, three tyres high and two deep, held together by a band: violet and white by turns
duck  swims on a pond
planks  two metres of a low bridge, ten metres wide: the top of the planks lies at 0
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


if __name__ == '__main__':
    make = {'joker_R': lambda l: joker(1, l), 'joker_L': lambda l: joker(-1, l), 'tyres': tyres, 'duck': duck, 'planks': planks}
    things = {f'{name}/{i}': fn(i) for name, fn in make.items() for i in range(3)}; out = ROOT / 'assets/props/rallycross.glb'
    save_glb(out, things); print(out.name, out.stat().st_size // 1024, 'KB', {k: m.count() for k, m in things.items()})
