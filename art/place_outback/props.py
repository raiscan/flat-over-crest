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
from mesh import Mesh, save_glb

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
FONT = {'N': '10001 11001 10101 10011 10001', 'O': '01110 10001 10001 10001 01110', 'T': '11111 00100 00100 00100 00100', 'H': '10001 10001 11111 10001 10001', 'I': '1 1 1 1 1', 'G': '01111 10000 10111 10001 01111', '3': '11110 00001 01110 00001 11110', '0': '01110 10001 10001 10001 01110', 'K': '10010 10100 11000 10100 10010', 'M': '10001 11011 10101 10001 10001', ' ': '00 00 00 00 00'}


def words(m, text, y, z, dot, col):
    rows = [FONT[c].split() for c in text]; wide = sum(len(r[0]) + 1 for r in rows) - 1; x = -wide / 2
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
def waves(m, x0, x1, z0, y0, z1, y1, n, col, lod, *, deep=.018):
    """a sheet of corrugated tin that falls from (z0, y0) to (z1, y1); far off it is flat"""
    k = n * 2 if lod == 0 else 1
    for i in range(k):
        a, b = x0 + (x1 - x0) * i / k, x0 + (x1 - x0) * (i + 1) / k; u, v = (deep, -deep)[i % 2] if lod == 0 else 0, (-deep, deep)[i % 2] if lod == 0 else 0
        m.patch([(a, y0 + u, z0), (a, y1 + u, z1), (b, y1 + v, z1), (b, y0 + v, z0)], ZINC, col if i % 11 else RUST); m.patch([(b, y0 + v - .012, z0), (b, y1 + v - .012, z1), (a, y1 + u - .012, z1), (a, y0 + u - .012, z0)], ZINC, '5c5a55')


def roadhouse(lod):
    m, rng = Mesh(), Random(5); w, d, h = 12.6, 6.2, 2.9; s = (6, 4, 3)[lod]
    m.box(0, -.35, -.9, w + .5, .94, d + 3.0, CONCRETE, '9c9284')                                   # floor and veranda
    m.box(0, h / 2 + .1, .6, w, h, d, WOOD, CREAM); m.box(0, .34, .6, w + .03, .5, d + .03, WOOD, '7c3b26')
    # the roof: a low gable, and the veranda under a flatter piece of its own
    waves(m, -w / 2 - .35, w / 2 + .35, .6, h + 1.35, -d / 2 + .35, h + .22, 40, TIN, lod); waves(m, w / 2 + .35, -w / 2 - .35, .6, h + 1.35, d / 2 + 1.0, h + .10, 40, TIN, lod); waves(m, -w / 2 - .35, w / 2 + .35, -d / 2 + .42, h + .08, -d / 2 - 2.2, h - .42, 40, 'a5a49d', lod)
    for q in (-1, 1): m.poly([(q * w / 2, h + .08, -d / 2 + .6), (q * w / 2, h + .08, d / 2 + .6), (q * w / 2, h + 1.30, .6)][::q], WOOD, CREAM, uv=[(0, 0), (4, 0), (2, 1)])
    for i in range(6): x = -w / 2 + .1 + i * (w - .2) / 5; m.beam((x, .1, -d / 2 - 2.0), (x, h - .40, -d / 2 - 2.0), .06, .055, WOOD, 'e6dcc0', sides=s, closed=False)
    m.box(0, h - .50, -d / 2 - 2.0, w + .1, .16, .07, WOOD, 'e6dcc0'); z = -d / 2 + .585
    m.box(-.2, 1.12, z, 1.05, 2.06, .05, WOOD, '7c3b26'); m.box(-.2, 1.24, z - .02, .80, 1.62, .04, PANE, 'ffffff')
    for x in (-4.6, -2.4, 2.3, 4.7):
        m.box(x, 1.62, z, 1.36, 1.16, .05, WOOD, '7c3b26'); m.box(x, 1.62, z - .02, 1.16, .96, .04, PANE, 'ffffff')
    if lod < 2:
        m.box(3.4, .52, -d / 2 - .15, 1.9, .07, .42, WOOD, '7f6a50'); [m.box(3.4 + q * .8, .30, -d / 2 - .15, .07, .42, .36, WOOD, '6b5842') for q in (-1, 1)]          # a bench
        for x in (-5.4, -5.0): m.beam((x, .1, z - .42), (x, 1.25, z - .42), .185, .185, ZINC, 'b9b9b2', sides=(12, 7)[lod]); m.beam((x, 1.25, z - .42), (x, 1.40, z - .42), .07, .06, ZINC, '8a8a84', sides=6)
        m.box(-1.6, .55, -d / 2 - .1, .9, .9, .62, PLAIN, 'b63a28'); m.box(-1.6, 1.02, -d / 2 - .1, .94, .06, .66, PLAIN, 'e8e2d4')                                    # a chest full of ice
        m.box(4.9, 3.9, .6, .8, 1.5, .8, CONCRETE, 'a08c78'); m.beam((-3.6, 3.9, 1.2), (-3.6, 6.8, 1.2), .025, .018, ZINC, TIN, sides=4); [m.box(-3.6, 5.6 + .35 * i, 1.2, 1.3 - .3 * i, .02, .02, ZINC, TIN) for i in range(4)]
    for i in range(5 if lod == 0 else 0): m.box(-6.0 + rng.uniform(-.1, .1), .20 + .24 * i, -d / 2 - 1.2, .62, .23, .62, RUBBER, '201f1e')       # old tyres
    return m


def bowser(lod):
    m = Mesh(); m.box(0, .08, 0, .75, .30, .62, CONCRETE, '9c9284'); m.box(0, .90, 0, .52, 1.36, .40, PAINT, 'c23a26'); m.box(0, 1.20, -.02, .40, .42, .40, PLAIN, 'ece6d6'); m.box(0, 1.62, 0, .56, .10, .44, PAINT, 'e8e2d4')
    if lod < 2:
        words(m, '300', 1.29, -.224, .026, INK); m.ellipsoid(0, 1.86, 0, .19, .19, .19, PLAIN, 'efe8d2', sides=(12, 8)[lod], rows=(8, 5)[lod]); last = (.27, 1.30, 0)
        for i in range(1, 9): t = i / 8; p = (.27 + .16 * sin(pi * t), 1.30 - 1.05 * sin(pi * t) + .05 * t, -.10 * sin(tau * t)); m.beam(last, p, .018, .018, RUBBER, '1b1b1b', sides=(6, 4)[lod], closed=False); last = p
    return m


def tank(lod):
    m = Mesh(); s = (24, 14, 8)[lod]; r = 1.55
    for x in (-1.1, 1.1):
        for z in (-1.1, 1.1): m.beam((x, -.5, z), (x * .96, 2.0, z * .96), .10, .09, BARK, POST, sides=(7, 5, 3)[lod], closed=False)
    for z in (-1.15, 0, 1.15): m.box(0, 2.05, z, 2.9, .16, .16, WOOD, '7f6a50')
    m.box(0, 2.17, 0, 3.0, .07, 3.0, WOOD, '8c7659'); rings = [(0, 2.21 + 2.05 * i / ((12, 4, 1)[lod]), 0, r + (.02 if i % 2 else 0), r + (.02 if i % 2 else 0)) for i in range((12, 4, 1)[lod] + 1)]
    m.surface(rings, s, ZINC, '93958f', caps=False, uv_scale=(6, 2)); m.surface([(0, 4.26, 0, r + .04, r + .04), (0, 4.62, 0, .12, .12)], s, ZINC, '8a7a68', caps=True, uv_scale=(4, 1))
    if lod < 2: m.beam((r + .03, 2.35, .2), (r + .03, -.1, .2), .035, .035, ZINC, RUST, sides=5); m.beam((-.6, 2.22, -r - .02), (-.6, 3.3, -r - .02), .10, .02, PLAIN, '6d4630', sides=4, closed=False)      # it has leaked for years
    return m


def windmill(lod):
    """four legs that lean together, ladder and struts; the gearbox sits at 9.3 metres (HUB in src/gfx/outback/shapes.ts)"""
    m = Mesh(); s = (6, 4, 3)[lod]; at = lambda x, z, y: (x * (1.15 - .105 * y), y, z * (1.15 - .105 * y)); legs = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    for x, z in legs: m.beam(at(x, z, -.4), at(x, z, 9.0), .045, .032, ZINC, TIN, sides=s, closed=False)
    levels = (0.6, 2.6, 4.5, 6.2, 7.7, 8.9)[:: (1, 1, 2)[lod]]
    for i, y in enumerate(levels):
        for k in range(4):
            a, b = legs[k], legs[(k + 1) % 4]; m.beam(at(*a, y), at(*b, y), .020, .020, ZINC, TIN, sides=3, closed=False)
            if i and lod < 2: m.beam(at(*a, levels[i - 1]), at(*b, y), .013, .013, ZINC, RUST if (i + k) % 3 == 0 else TIN, sides=3, closed=False)
    m.beam((0, -.4, 0), (0, 9.0, 0), .022, .022, ZINC, RUST, sides=s, closed=False); m.box(0, 8.95, 0, .52, .05, .52, WOOD, '7f6a50')
    if lod == 0:
        for i in range(24): y = .5 + i * .35; k = 1.15 - .105 * y; m.beam((-.17, y, -k - .02), (.17, y, -k - .02), .011, .011, ZINC, TIN, sides=4, closed=False)
    m.surface([(1.9, -.25, .4, .95, .95), (1.9, .42, .4, .95, .95)], (18, 12, 8)[lod], ZINC, '8d8f8a', caps=False, uv_scale=(5, 1)); m.poly([(1.9 + cos(-tau * i / 12) * .92, .34, .4 + sin(-tau * i / 12) * .92) for i in range(12)][::-1], GLASS, '3f4a3c')      # a trough with water in it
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
