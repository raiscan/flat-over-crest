"""Everything people built in Hanamori: python art/place_sakura/things.py [name ...] -> assets/props/sakura.glb

Three models of each thing, name/0 near to name/2 far. Pieces that repeat along a line (rail, wall, fence, rope) lie along x from -.5 to .5 and are
drawn out to the length they need. Shrines and foxes stand on firm ground, well back from the road; nothing here falls over."""
import os
import sys
from math import cos, pi, sin, sqrt, tau
from multiprocessing import Pool
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from kit import (BAMBOO, BARK, BOARD, CLOTH, GLOW, GRANITE, MIRROR, PAPER, PLASTER, RED, ROPE, SCALES, SHOJI, SOFT, STEEL, STONES, TILE, VENDOR,  # noqa: E402
                 WOOD, Thing, shade)
from mesh import save_glb  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
WHITE, IVORY, GREY, BLACK = (1., 1., 1.), (.97, .95, .90), (.62, .62, .62), (.10, .10, .11)
LACQUER, ORANGE, OLD = (1., 1., 1.), (.93, .36, .08), (.80, .74, .66)
THINGS = {}


def thing(f):
    THINGS[f.__name__] = f
    return f


# ---------------------------------------------------------------- roofs
def slope(t, x0, x1, ridge, eave, q, *, layer=TILE, sori=.10, tint=WHITE, thick=.09, rows=None, lift=.0):
    """One side of a tiled roof. ridge and eave = (y, z); hollow like all old roofs, the corners of the eave a little higher."""
    n = rows or (7, 4, 2)[q]
    m = max(1, int((x1 - x0) / (.9, 2.2, 9)[q]))
    size = 1.6
    mid, wide = (x0 + x1) / 2, (x1 - x0) / 2
    out = 1 if eave[1] > ridge[1] else -1
    length = sqrt((ridge[0] - eave[0]) ** 2 + (ridge[1] - eave[1]) ** 2)

    def at(s, r):  # r: 0 ridge, 1 eave
        x = x0 + (x1 - x0) * s
        y = ridge[0] + (eave[0] - ridge[0]) * r - sori * length * .25 * 4 * r * (1 - r) + lift * r * r * abs((x - mid) / wide) ** 3
        return x, y, ridge[1] + (eave[1] - ridge[1]) * r
    pts, uvs, nrm, faces = [], [], [], []
    for j in range(n + 1):
        for i in range(m + 1):
            s, r = i / m, j / n
            p = at(s, r)
            a, b = at(s, min(1, r + .02)), at(s, max(0, r - .02))
            dy, dz = a[1] - b[1], a[2] - b[2]
            l = sqrt(dy * dy + dz * dz)
            nrm.append((0, abs(dz) / l, -dy / l * out))
            pts.append(p)
            uvs.append((p[0] / size, r * length / size))
    for j in range(n):
        for i in range(m):
            o = j * (m + 1) + i
            quad = (o, o + m + 1, o + m + 2), (o, o + m + 2, o + 1)
            faces += quad if out > 0 else [f[::-1] for f in quad]
    t.poly(pts, layer, tint, uv=uvs, normals=nrm, faces=faces)
    # underneath: boards; and the edge one sees from the road
    for j in range(max(1, n // 2)):
        r0, r1 = j / max(1, n // 2), (j + 1) / max(1, n // 2)
        a, b = at(0, r0), at(0, r1)
        lo = [(x0, a[1] - thick, a[2]), (x1, a[1] - thick, a[2]), (x1, b[1] - thick, b[2]), (x0, b[1] - thick, b[2])]
        t.poly(lo if out > 0 else lo[::-1], WOOD, (.42, .36, .30), uv=[(p[0] / 1.2, p[2] / 1.2) for p in (lo if out > 0 else lo[::-1])])
    e = [at(i / m, 1) for i in range(m + 1)]
    for p, r in zip(e, e[1:]):
        face = [(p[0], p[1] - thick, p[2]), (r[0], r[1] - thick, r[2]), r, p]
        t.poly(face if out > 0 else face[::-1], layer, (.55, .55, .56), uv=[(0, .9), (.5, .9), (.5, 1), (0, 1)])
    for s, x in ((0, x0), (1, x1)):
        side = [at(s, j / n) for j in range(n + 1)]
        for a, b in zip(side, side[1:]):
            quad = [(x, a[1] - thick, a[2]), a, b, (x, b[1] - thick, b[2])]
            t.poly(quad if (s == 1) == (out > 0) else quad[::-1], layer, (.55, .55, .56), uv=[(0, .9), (0, 1), (.4, 1), (.4, .9)])
    if q == 0 and layer == TILE:  # the round tiles that close the eave, one per row
        k = int((x1 - x0) / .2667)
        for i in range(k):
            s = (i + .5) / k
            p, r = at(s, 1), at(s, .93)
            t.log((p[0], p[1] - .015, p[2] + out * .02), (r[0], r[1] + .005, r[2]), .072, .066, TILE, (.92, .92, .94), sides=6)
    return at


def ridge(t, x0, x1, y, z, q, *, tint=WHITE, h=.30, w=.15):
    """courses of flat tiles, a round one on top, and a face at each end that keeps bad luck away"""
    t.block(x0, x1, y - .10, y + h * .72, z - w * .62, z + w * .62, TILE, (.70, .70, .72), cut=0 if q else 1.6, size=.8)
    if q == 0:
        for k in (.18, .44, .68):
            t.block(x0 - .02, x1 + .02, y + h * k - .02, y + h * k + .012, z - w * .80, z + w * .80, TILE, (.92, .92, .94), size=.8)
    if q < 2:
        t.log((x0 - .05, y + h * .84, z), (x1 + .05, y + h * .84, z), w * .60, w * .60, TILE, tint, sides=(8, 5)[q], size=.8)
        for x, d in ((x0, -1), (x1, 1)):
            t.blob(x + d * .05, y + h * .52, z, .07, h * .80, w * 1.5, TILE, (.80, .80, .83), sides=(8, 6)[q], rows=(5, 3)[q])
            t.log((x + d * .10, y + h * 1.0, z - w * .7), (x + d * .16, y + h * 1.55, z - w * 1.0), .035, .012, TILE, (.80, .80, .83), sides=4, closed=False)
            t.log((x + d * .10, y + h * 1.0, z + w * .7), (x + d * .16, y + h * 1.55, z + w * 1.0), .035, .012, TILE, (.80, .80, .83), sides=4, closed=False)


def gable(t, x, z0, z1, y0, y1, out, layer, tint, q, sori=.0):
    """the triangle under the end of a roof, looking along x"""
    mid = (z0 + z1) / 2
    ps = [(x, y0, z0), (x, y0, z1), (x, y1, mid)]
    if out > 0:
        ps = [ps[1], ps[0], ps[2]]
    s = 2.0
    t.poly(ps, layer, tint, uv=[(p[2] / s, -p[1] / s) for p in ps])
    if q < 2:  # beams that show in the plaster
        d = .05 * out
        t.block(min(x, x + d), max(x, x + d), y0 - .02, y0 + .14, z0, z1, WOOD, (.34, .27, .21), along='z')
        t.block(min(x, x + d), max(x, x + d), y0, y1 - .12, mid - .07, mid + .07, WOOD, (.34, .27, .21))
        if q == 0:
            h = (y1 - y0) * .45
            half = (z1 - z0) / 2 * (1 - .45)
            t.block(min(x, x + d), max(x, x + d), y0 + h, y0 + h + .12, mid - half, mid + half, WOOD, (.34, .27, .21), along='z')


def rafters(t, x0, x1, y, z, out, q, *, drop=.35, deep=.7, step=.45):
    if q:
        return
    n = int((x1 - x0) / step)
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        a, b = (x, y - .02, z), (x, y + drop, z - out * deep)
        t.log(a, b, .035, .035, WOOD, (.40, .32, .25), sides=4, closed=False)


def wall(t, x0, x1, y0, y1, z, out, q, layer, tint, *, along='x', cut=.9):
    """a piece of wall looking along out: along x at depth z, or along z at x = z"""
    c = (cut, cut * 2, 0)[q]
    w, h = x1 - x0, y1 - y0
    n = lambda v: max(1, int(round(v / c))) if c else 1
    if along == 'x':
        a, u = ((x1, y0, z), (-w, 0, 0)) if out < 0 else ((x0, y0, z), (w, 0, 0))
    else:
        a, u = ((z, y0, x0), (0, 0, w)) if out < 0 else ((z, y0, x1), (0, 0, -w))
    t.panel(a, u, (0, h, 0), layer, tint, nu=n(w), nv=n(h), at=(a[0] * .31 + a[2] * .17, -y0 / 2))


def beam(t, x0, x1, y0, y1, z, out, q, tint=(.36, .285, .22), *, along='x', deep=.05):
    if q == 2:
        return
    z0, z1 = (z - deep, z) if out < 0 else (z, z + deep)
    if along == 'x':
        t.block(x0, x1, y0, y1, z0, z1, WOOD, tint, cut=0 if q else 1.2, skip='C' if out < 0 else 'c', along='x' if x1 - x0 > y1 - y0 else 'y')
    else:
        t.block(z0, z1, y0, y1, x0, x1, WOOD, tint, cut=0 if q else 1.2, skip='A' if out < 0 else 'a', along='z' if x1 - x0 > y1 - y0 else 'y')


def window(t, x0, x1, y0, y1, z, out, q, *, along='x', lattice=False):
    """paper behind wood; somebody has the light on in the evening"""
    w, h = x1 - x0, y1 - y0
    d = -.02 * out
    k = max(1, round(w / .9))
    if along == 'x':
        a, u = ((x1, y0, z - d), (-w, 0, 0)) if out < 0 else ((x0, y0, z - d), (w, 0, 0))
    else:
        a, u = ((z - d, y0, x0), (0, 0, w)) if out < 0 else ((z - d, y0, x1), (0, 0, -w))
    size = w / k * 2  # one repeat of the picture holds two sliding panes
    t.panel(a, u, (0, h, 0), SHOJI + GLOW, WHITE, at=(0, 0), size=size)
    if q == 2:
        return
    for a0, a1, b0, b1 in ((x0 - .06, x1 + .06, y1, y1 + .07), (x0 - .06, x1 + .06, y0 - .07, y0), (x0 - .06, x0, y0, y1), (x1, x1 + .06, y0, y1)):
        beam(t, a0, a1, b0, b1, z, out, q, (.30, .235, .18), along=along, deep=.06)
    if lattice and q == 0:
        n = int(w / .11)
        for i in range(1, n):
            s = x0 + w * i / n
            z0 = z + out * .035
            p = ((s, y0, z0), (s, y1, z0)) if along == 'x' else ((z0, y0, s), (z0, y1, s))
            t.log(*p, .014, .014, WOOD, (.34, .26, .19), sides=4, closed=False)


def noren(t, x0, x1, y1, z, tint, drop=.62):
    """the short curtain over the door of a shop"""
    n = 4
    w = (x1 - x0) / n
    t.log((x0 - .1, y1 + .02, z), (x1 + .1, y1 + .02, z), .015, .015, BAMBOO, (.9, .8, .5), sides=5, size=1.)
    for i in range(n):
        a = x0 + i * w + .012
        for side in (1, -1):
            t.panel((a + (w - .024 if side < 0 else 0), y1 - drop, z), ((w - .024) * side, 0, 0), (0, drop, 0), CLOTH, tint, nv=2)


@thing
def house_a(q):
    """A farmhouse: long, low, dark boards below and white plaster above, a veranda to the road."""
    t = Thing()
    W, D, H = 4.6, 3.1, 2.75
    base = (.86, .84, .80)
    t.block(-W - .15, W + .15, -.9, .34, -D - .15, D + .15, STONES, base, cut=(1.5, 4, 0)[q], skip='b')
    for z, out in ((-D, -1), (D, 1)):
        wall(t, -W, W, .34, 1.35, z, out, q, BOARD, WHITE)
        wall(t, -W, W, 1.35, H, z, out, q, PLASTER, IVORY)
        beam(t, -W, W, 1.30, 1.42, z, out, q)
        beam(t, -W, W, H - .16, H, z, out, q)
        for i in range(6):
            x = -W + .07 + i * (2 * W - .14) / 5
            beam(t, x - .07, x + .07, .34, H, z, out, q)
    for x, out in ((-W, -1), (W, 1)):
        wall(t, -D, D, .34, 1.6, x, out, q, BOARD, WHITE, along='z')
        wall(t, -D, D, 1.6, H, x, out, q, PLASTER, IVORY, along='z')
        beam(t, -D, D, 1.55, 1.68, x, out, q, along='z')
        for z in (-D + .07, 0, D - .07):
            beam(t, z - .07, z + .07, .34, H, x, out, q, along='z')
        window(t, -1.9, -.9, 1.75, 2.45, x, out, q, along='z', lattice=True)
    # the open side: paper doors behind a veranda
    window(t, -W + .5, .9, .52, 2.35, -D - .03, -1, q)
    window(t, 1.75, 2.85, .40, 2.35, -D - .03, -1, q)
    window(t, 3.3, 4.2, 1.45, 2.25, -D - .03, -1, q, lattice=True)
    window(t, -3., -1.6, 1.45, 2.25, D + .03, 1, q, lattice=True)
    window(t, 1.2, 2.6, 1.45, 2.25, D + .03, 1, q, lattice=True)
    t.block(-W + .2, 1.2, .44, .52, -D - 1.05, -D, WOOD, (.62, .50, .38), cut=(1.2, 0, 0)[q], along='x')
    if q < 2:
        for i in range(5):
            x = -W + .35 + i * (W + .7) / 4
            t.block(x - .05, x + .05, -.3, .44, -D - .98, -D - .88, WOOD, (.40, .32, .25))
            t.block(x - .06, x + .06, .52, 2.42, -D - 1.0, -D - .88, WOOD, (.42, .33, .25))
        t.block(1.85, 2.75, -.2, .18, -D - .75, -D - .2, GRANITE, (.8, .8, .78))
        t.block(-W + .1, 1.4, 2.40, 2.52, -D - 1.02, -D - .88, WOOD, (.38, .30, .23), along='x')
        rafters(t, -W - .4, W + .4, H - .12, -D - 1.05, -1, q)
        rafters(t, -W - .4, W + .4, H + .02, D + .85, 1, q)
    top, ey = 5.05, H - .06
    slope(t, -W - .75, W + .75, (top, 0), (ey, -D - 1.3), q, sori=.09, lift=.07)
    slope(t, -W - .75, W + .75, (top, 0), (ey + .05, D + 1.1), q, sori=.09, lift=.07)
    for x, out in ((-W, -1), (W, 1)):
        gable(t, x, -D - .4, D + .3, H, top - .25, out, PLASTER, IVORY, q)
    ridge(t, -W - .72, W + .72, top - .02, 0, q)
    if q == 0:
        for x in (-W - .73, W + .73):  # boards that close the gable against the rain
            for z, e in ((-D - 1.2, ey + .02), (D + 1.0, ey + .08)):
                t.log((x, top - .16, 0), (x, e - .02, z), .075, .075, WOOD, (.38, .30, .23), sides=4, closed=False)
    return t


@thing
def house_b(q):
    """A shop with two floors: lattice below, a skirt roof with the sign board nobody can read, plaster above."""
    t = Thing()
    W, D, H, F = 3.3, 3.0, 4.75, 2.55
    t.block(-W - .1, W + .1, -.9, .22, -D - .1, D + .1, STONES, (.86, .84, .80), cut=(1.5, 4, 0)[q], skip='b')
    for z, out in ((-D, -1), (D, 1)):
        wall(t, -W, W, .22, F, z, out, q, BOARD, WHITE)
        wall(t, -W, W, F, H, z, out, q, PLASTER, (.98, .93, .80))
        beam(t, -W, W, F - .02, F + .16, z, out, q)
        beam(t, -W, W, H - .16, H, z, out, q)
        for i in range(5):
            x = -W + .07 + i * (2 * W - .14) / 4
            beam(t, x - .07, x + .07, .22, H, z, out, q)
    for x, out in ((-W, -1), (W, 1)):
        wall(t, -D, D, .22, F, x, out, q, BOARD, WHITE, along='z')
        wall(t, -D, D, F, H, x, out, q, PLASTER, (.98, .93, .80), along='z')
        beam(t, -D, D, F, F + .15, x, out, q, along='z')
        for z in (-D + .07, 0, D - .07):
            beam(t, z - .07, z + .07, .22, H, x, out, q, along='z')
        window(t, .6, 1.8, F + .75, F + 1.65, x, out, q, along='z', lattice=True)
    window(t, -W + .3, -.55, .75, 2.2, -D - .03, -1, q, lattice=True)
    window(t, -.25, 1.55, .24, 2.2, -D - .03, -1, q)
    window(t, 1.95, W - .3, .75, 2.2, -D - .03, -1, q, lattice=True)
    window(t, -2.6, -.4, F + .7, F + 1.75, -D - .03, -1, q, lattice=True)
    window(t, .4, 2.6, F + .7, F + 1.75, -D - .03, -1, q, lattice=True)
    window(t, -1., 1., F + .8, F + 1.6, D + .03, 1, q)
    if q < 2:
        noren(t, -.30, 1.60, 2.18, -D - .16, (.085, .105, .19))
        # a bench, tubs with flowers
        t.block(-W + .4, -.7, .42, .48, -D - .95, -D - .55, WOOD, (.60, .48, .36), along='x')
        for x in (-W + .5, -.8):
            t.block(x - .04, x + .04, -.1, .42, -D - .9, -D - .6, WOOD, (.45, .36, .27))
        for x, c in ((2.2, (.80, .20, .36)), (2.75, (.84, .80, .76))):
            t.lathe([(.15, -.1), (.21, .28), (.19, .28), (.19, .22), (0, .22)], GRANITE, (.55, .42, .36), x=x, z=-D - .62, sides=(10, 6)[q])
            t.blob(x, .30, -D - .62, .20, .16, .20, CLOTH, (.10, .17, .05), sides=(8, 5)[q], rows=(4, 3)[q])
            for k in range((26, 9)[q]):  # azaleas: small heads, crowded, green showing between them
                a, up = k * 2.39996, 1 - (k + .5) / (26, 9)[q]
                s = sqrt(1 - up * up)
                t.blob(x + .22 * s * cos(a), .30 + .20 * up, -D - .62 + .22 * s * sin(a), *((.052,) * 3 if q == 0 else (.09, .08, .09)), CLOTH, tuple(v * (.70 + .5 * ((k * 7) % 5) / 5) for v in c), sides=(5, 4)[q], rows=(3, 2)[q])
    slope(t, -W - .35, W + .35, (F + .72, -D + .02), (F + .02, -D - 1.35), q, sori=.05, rows=(4, 2, 1)[q])
    top = 6.75
    slope(t, -W - .6, W + .6, (top, 0), (H - .1, -D - .95), q, sori=.09, lift=.06)
    slope(t, -W - .6, W + .6, (top, 0), (H - .1, D + .95), q, sori=.09, lift=.06)
    rafters(t, -W - .3, W + .3, H - .16, -D - .85, -1, q)
    rafters(t, -W - .2, W + .2, F - .06, -D - 1.25, -1, q, drop=.28)
    for x, out in ((-W, -1), (W, 1)):
        gable(t, x, -D - .1, D + .1, H, top - .22, out, PLASTER, (.98, .93, .80), q)
    ridge(t, -W - .57, W + .57, top - .02, 0, q)
    return t


@thing
def kura(q):
    """A storehouse: thick white walls, a dark skirt of tiles, one small window with heavy shutters."""
    t = Thing()
    W, D, H = 2.5, 2.1, 4.1
    t.block(-W - .12, W + .12, -.9, .40, -D - .12, D + .12, STONES, (.86, .84, .80), cut=(1.5, 4, 0)[q], skip='b')
    for along, half, off in (('x', W, D), ('z', D, W)):
        for s in (-1, 1):
            wall(t, -half, half, .40, 1.55, off * s, s, q, BOARD, (.72, .74, .80), along=along)
            wall(t, -half, half, 1.55, H, off * s, s, q, PLASTER, WHITE, along=along)
            beam(t, -half - .03, half + .03, 1.52, 1.64, off * s, s, q, (.80, .80, .80), along=along, deep=.07)
    for s in (-1, 1):  # the plaster steps out under the roof
        if q < 2:
            t.block(-W - .10, W + .10, H - .22, H, min(D * s, (D + .10) * s), max(D * s, (D + .10) * s), PLASTER, WHITE, skip='')
    window(t, -.42, .42, 2.45, 3.25, -D - .03, -1, q, lattice=True)
    window(t, -.62, .62, .42, 2.1, -D - .03, -1, q)
    if q < 2:
        for s in (-1, 1):  # shutters as thick as a wall, folded open
            t.block(min(.50 * s, 1.0 * s), max(.50 * s, 1.0 * s), 2.36, 3.34, -D - .20, -D - .02, PLASTER, (.94, .94, .92))
        t.block(-.8, .8, -.2, .2, -D - .7, -D - .1, GRANITE, (.80, .80, .78))
    top = 5.75
    slope(t, -W - .55, W + .55, (top, 0), (H - .05, -D - .85), q, sori=.06, lift=.05)
    slope(t, -W - .55, W + .55, (top, 0), (H - .05, D + .85), q, sori=.06, lift=.05)
    for x, out in ((-W, -1), (W, 1)):
        gable(t, x, -D, D, H - .02, top - .20, out, PLASTER, WHITE, 2)
    ridge(t, -W - .52, W + .52, top - .02, 0, q)
    return t


# ---------------------------------------------------------------- the shrine
def torii(t, q, *, half, high, r, kasagi, base=True, rope=True, plaque=True, sides=14):
    n = (sides, 9, 5)[q]
    lean = high * .028
    for s in (-1, 1):
        t.log((s * (half + lean), -.8, 0), (s * half, high, 0), r * 1.10, r * .92, RED, LACQUER, sides=n, closed=False)
        if base:
            t.lathe([(r * 1.42, -.6), (r * 1.42, .62), (r * 1.22, .72), (r * 1.1, .72)], STEEL, (.13, .13, .14), x=s * (half + lean * .95), sides=n)
            t.lathe([(r * 1.75, -.7), (r * 1.72, .10), (r * 1.45, .20)], GRANITE, (.84, .84, .80), x=s * (half + lean), sides=n)
        if q < 2:
            t.lathe([(r * .95, high - .10), (r * 1.34, high - .08), (r * 1.34, high), (r * .5, high)], RED, (.90, .90, .90), x=s * half, sides=n)
    y = high * .735
    nuki = r * .95
    t.block(-half - r * 3.4, half + r * 3.4, y - nuki, y + nuki, -r * .42, r * .42, RED, LACQUER, cut=(1.5, 0, 0)[q], along='x')
    if q == 0:  # wedges that hold the lower beam
        for s in (-1, 1):
            for e in (-1, 1):
                x = s * half + e * r * 1.35
                t.block(x - r * .32, x + r * .32, y + nuki, y + nuki + r * .30, -r * .36, r * .36, RED, (.86, .86, .86))
    over = half + r * 5.2
    m = (14, 8, 4)[q]
    rise = kasagi * .42

    def sweep(x):
        return rise * abs(x / over) ** 2.4
    for i in range(m):  # two beams on top of each other, sweeping up at the ends, black tiles of copper over them
        a, b = -over + 2 * over * i / m, -over + 2 * over * (i + 1) / m
        ends = ('' if i == 0 else 'a') + ('' if i == m - 1 else 'A')
        for y0, y1, deep, layer, tint, inset in ((high, high + kasagi * .46, r * .80, RED, LACQUER, .965), (high + kasagi * .46, high + kasagi, r * 1.02, RED, (.94, .94, .94), 1.), (high + kasagi, high + kasagi * 1.24, r * 1.32, STEEL, (.16, .17, .18), 1.012)):
            part = Thing()
            part.block(a * inset, b * inset, y0, y1, -deep, deep, layer, tint, along='x', skip=ends)
            part.bend(lambda x, yy, z: (x, yy + sweep(x), z))
            t.put(part)
    if plaque:
        t.block(-r * 1.2, r * 1.2, y + nuki, high, -r * .5, r * .5, RED, (.92, .92, .92))
        if q < 2:
            t.block(-r * 1.5, r * 1.5, y + nuki + .06, high - .02, -r * 1.1, -r * .5, WOOD, (.20, .16, .13))
            t.block(-r * 1.15, r * 1.15, y + nuki + .16, high - .12, -r * 1.16, -r * 1.05, STEEL, (.86, .68, .26))
    if rope:
        shimenawa(t, -half + r, half - r, y - nuki - .12, .0, q, thick=max(.05, r * .42), sag=high * .045)


def shimenawa(t, x0, x1, y, z, q, *, thick, sag):
    """the straw rope that marks a quiet place, with folded white paper"""
    n = (16, 8, 4)[q]
    at = lambda s: (x0 + (x1 - x0) * s, y - sag * 4 * s * (1 - s), z)
    fat = lambda s: thick * (.45 + .55 * sin(pi * s))
    for i in range(n):
        a, b = i / n, (i + 1) / n
        t.log(at(a), at(b), fat(a), fat(b), ROPE, (.93, .82, .55), sides=(9, 6, 4)[q], closed=False)
    if q == 2:
        return
    for k in range(4):
        s = (k + .7) / 4.4
        x, yy, zz = at(s)
        w = thick * 1.05
        yy -= fat(s)
        for i in range(3):  # shide: three folds, each a little to the side
            for side in (1, -1):
                a = x + (i - 1) * w * .62
                t.panel((a - w * .5 * side, yy - (i + 1) * w * 1.35, zz), (w * side, 0, 0), (0, w * 1.5, 0), PAPER + SOFT, WHITE, size=2.)
    for k in range(3):
        s = (k + 1) / 4
        x, yy, zz = at(s)
        t.log((x, yy - fat(s) * .8, zz), (x, yy - fat(s) - thick * 3.2, zz), thick * .35, thick * .62, ROPE, (.90, .78, .50), sides=(7, 5)[q])


@thing
def gate(q):
    """The red gate over the road: room for a car and the tree on its roof."""
    t = Thing()
    torii(t, q, half=4.75, high=5.7, r=.27, kasagi=.62)
    return t


@thing
def gate_small(q):
    """One of the many that stand behind each other up to the shrine."""
    t = Thing()
    torii(t, q, half=.95, high=2.25, r=.085, kasagi=.24, rope=False, plaque=False, sides=9)
    return t


@thing
def shrine(q):
    """A small shrine on a stone base: a roof of bark that sweeps up, red posts, a rope with a bell, a box for coins."""
    t = Thing()
    t.block(-2.5, 2.5, -1.2, .45, -2.3, 2.3, STONES, (.92, .90, .86), cut=(1.2, 2.5, 0)[q], skip='b')
    t.block(-2.58, 2.58, .45, .55, -2.38, 2.38, GRANITE, (.95, .95, .92), cut=(1.2, 0, 0)[q], skip='b')
    if q < 2:
        for i in range(3):
            t.block(-1.1, 1.1, -.3, .15 + i * .15, -3.35 + i * .33, -2.35, GRANITE, (.90, .90, .87), skip='bC')
    else:
        t.block(-1.1, 1.1, -.3, .4, -3.0, -2.35, GRANITE, (.90, .90, .87))
    # floor on short posts, with a rail
    t.block(-1.85, 1.85, .95, 1.07, -1.75, 1.75, WOOD, (.70, .55, .42), cut=(1., 0, 0)[q], along='x')
    for x in (-1.6, 1.6):
        for z in (-1.5, 1.5):
            t.log((x, .5, z), (x, 3.15, z), .10, .10, RED, LACQUER, sides=(10, 6, 4)[q], closed=False)
    a, b = 1.12, 1.05
    for along, half, off in (('x', a, b), ('z', b, a)):
        for s in (-1, 1):
            wall(t, -half, half, 1.07, 2.95, off * s, s, q, PLASTER, WHITE, along=along, cut=.6)
            beam(t, -half - .05, half + .05, 2.80, 2.95, off * s, s, q, (.78, .20, .11), along=along)
            for e in (-1, 1):
                beam(t, half * e - .08, half * e + .08, 1.07, 2.95, off * s, s, q, (.78, .20, .11), along=along)
    window(t, -.72, .72, 1.12, 2.62, -b - .03, -1, q, lattice=True)
    for z in (-1.5, 1.5):
        t.block(-2.0, 2.0, 3.0, 3.18, z - .07, z + .07, RED, LACQUER, along='x')
    for x in (-1.6, 1.6):
        t.block(x - .07, x + .07, 3.02, 3.20, -1.9, 1.9, RED, LACQUER, along='z')
    if q < 2:
        for s in (-1, 1):
            for y in (1.35, 1.62):
                t.log((s * 1.75, y, -1.7), (s * 1.75, y, 1.7), .03, .03, RED, LACQUER, sides=5, closed=False)
            for z in (-1.65, -.55, .55, 1.65):
                t.log((s * 1.75, 1.07, z), (s * 1.75, 1.72, z), .04, .035, RED, LACQUER, sides=5)
        # coin box, bell and its rope of red and white
        t.block(-.62, .62, .55, .98, -2.12, -1.72, WOOD, (.55, .42, .31), along='x')
        if q == 0:
            for i in range(7):
                x = -.54 + i * .18
                t.block(x - .03, x + .03, .98, 1.02, -2.10, -1.74, WOOD, (.62, .48, .36), along='z')
        t.blob(0, 2.80, -1.62, .13, .13, .13, STEEL, (.86, .62, .22), sides=(10, 6)[q], rows=(6, 4)[q])
        t.log((0, 2.68, -1.62), (0, 1.25, -1.66), .035, .05, ROPE, (.86, .20, .16), sides=6)
        shimenawa(t, -1.5, 1.5, 2.98, -1.62, q, thick=.10, sag=.14)
        rafters(t, -2.3, 2.3, 3.02, -2.55, -1, q, drop=.42, deep=1.0, step=.30)
        rafters(t, -2.3, 2.3, 3.02, 2.35, 1, q, drop=.42, deep=1.0, step=.30)
    top = 4.95
    slope(t, -2.55, 2.55, (top, 0), (3.12, -2.95), q, layer=BARK, sori=.26, thick=.20, lift=.22, rows=(9, 5, 3)[q], tint=(.92, .88, .82))
    slope(t, -2.55, 2.55, (top, 0), (3.12, 2.65), q, layer=BARK, sori=.26, thick=.20, lift=.22, rows=(9, 5, 3)[q], tint=(.92, .88, .82))
    for x, out in ((-1.6, -1), (1.6, 1)):
        gable(t, x, -1.55, 1.55, 3.1, top - .35, out, PLASTER, WHITE, q)
    t.block(-2.6, 2.6, top - .10, top + .20, -.14, .14, BARK, (.60, .55, .50), along='x')
    if q < 2:
        for s in (-1, 1):  # crossed finials and the short logs across the ridge
            for d in (-1, 1):
                t.log((s * 2.45, top - .30, -d * .22), (s * 2.45, top + .85, d * .42), .05, .045, RED, LACQUER, sides=5)
        for x in (-1.2, 0, 1.2):
            t.log((x, top + .30, -.36), (x, top + .30, .36), .085, .085, RED, LACQUER, sides=(8, 6)[q])
    return t


def fox_body(q, open_mouth):
    """A messenger of the shrine, cut in granite, sitting upright on its plinth with a red bib. Looks along -Z."""
    t = Thing()
    n = (12, 8, 5)[q]
    g, dark = (.90, .90, .87), (.74, .74, .71)
    t.block(-.36, .36, -.5, .22, -.48, .48, GRANITE, dark, skip='b', cut=(.3, 0, 0)[q])
    t.block(-.28, .28, .22, .62, -.40, .40, GRANITE, g, cut=(.3, 0, 0)[q])
    t.block(-.33, .33, .62, .72, -.45, .45, GRANITE, g)
    e = lambda *a, **k: t.blob(*a, sides=n, rows=(8, 5, 3)[q], **k)
    e(0, .98, .14, .175, .29, .235, GRANITE, g, pitch=-.30)            # haunches and back
    e(0, 1.17, -.02, .135, .30, .150, GRANITE, g, pitch=-.22)          # chest
    for s in (-1, 1):
        e(s * .125, .86, .10, .085, .17, .17, GRANITE, g)              # thighs
        e(s * .105, .755, -.12, .05, .035, .12, GRANITE, g)            # hind feet
        t.log((s * .068, .74, -.19), (s * .075, 1.12, -.10), .038, .055, GRANITE, g, sides=max(5, n // 2))
        e(s * .068, .75, -.225, .042, .032, .068, GRANITE, g)
    e(0, 1.40, -.07, .095, .14, .105, GRANITE, g, pitch=.25)           # neck
    e(0, 1.545, -.115, .108, .098, .125, GRANITE, g)                   # head
    t.log((0, 1.53, -.17), (0, 1.505, -.345), .070, .026, GRANITE, g, sides=max(5, n - 4))
    if open_mouth and q == 0:
        t.log((0, 1.475, -.17), (0, 1.435, -.295), .042, .018, GRANITE, dark, sides=6)
    for s in (-1, 1):
        # ears stand up like leaves
        a = (s * .062, 1.60, -.10)
        for m in (1, -1):
            ps = [(a[0] - .042, a[1], a[2] + .012), (a[0] + .042, a[1], a[2] + .012), (a[0] + s * .022, a[1] + .165, a[2] + .02)]
            ps = [(p[0], p[1], p[2] - .016 * m) for p in ps]
            t.poly(ps[::-1] if m > 0 else ps, GRANITE, g if m < 0 else (.80, .62, .58), uv=[(0, 0), (.08, 0), (.04, .16)])
        if q == 0:
            e(s * .052, 1.565, -.213, .018, .009, .010, GRANITE, (.30, .28, .27))
    # the tail stands straight up behind it like a flame
    prev = None
    for k in range((9, 5, 3)[q] + 1):
        s = k / (9, 5, 3)[q]
        p = (0, .78 + 1.02 * s, .34 + .12 * sin(s * 3.1) - .10 * s)
        r = .045 + .105 * sin(pi * min(1, s * .92 + .06)) ** .8
        if prev:
            t.log(prev[0], p, prev[1], r, GRANITE, g, sides=max(5, n - 3), closed=False)
        prev = (p, r)
    # the bib somebody ties on fresh every spring
    if q < 2:
        m = 6
        for i in range(m):
            a0, a1 = -1.15 + 2.3 * i / m, -1.15 + 2.3 * (i + 1) / m
            edge = lambda a, k: (sin(a) * (.115 + .055 * k), 1.36 - .235 * k * cos(a * .8), -.075 - cos(a) * (.115 + .055 * k))
            ps = [edge(a0, 1), edge(a1, 1), edge(a1, 0), edge(a0, 0)]
            t.poly(ps[::-1], CLOTH, (.80, .10, .09), uv=[(i / m, 0), ((i + 1) / m, 0), ((i + 1) / m, .5), (i / m, .5)])
            t.poly(ps, CLOTH, (.60, .08, .07), uv=[(i / m, 0), ((i + 1) / m, 0), ((i + 1) / m, .5), (i / m, .5)])
        t.log((-.11, 1.37, -.06), (.11, 1.37, -.06), .02, .02, CLOTH, (.80, .10, .09), sides=5)
    return t


@thing
def fox_l(q):
    return fox_body(q, True)


@thing
def fox_r(q):
    t = Thing()
    t.put(fox_body(q, False), flip=True)
    return t


# ---------------------------------------------------------------- stone and paper light
@thing
def toro(q):
    """A tall stone lantern with moss on its roof."""
    t = Thing()
    n = (16, 9, 6)[q]
    g, m = (.90, .90, .86), (.62, .72, .48)
    t.lathe([(.44, -.5), (.44, .10), (.40, .14), (.34, .14)], GRANITE, (.70, .72, .62), sides=6, flat=True)
    (t.smooth if q == 0 else t.lathe)([(.34, .14), (.28, .22), (.17, .30), (.145, .42)], GRANITE, g, sides=n)
    t.lathe([(.145, .42), (.140, .78), (.175, .80), (.175, .87), (.140, .89), (.145, 1.24)], GRANITE, g, sides=n)
    (t.smooth if q == 0 else t.lathe)([(.145, 1.24), (.22, 1.30), (.33, 1.40), (.35, 1.45)], GRANITE, g, sides=n)
    t.lathe([(.36, 1.45), (.36, 1.53), (.27, 1.55)], GRANITE, g, sides=6, flat=True)
    # the lamp room: six posts, paper between them
    for j in range(6):
        a = tau * j / 6
        b = tau * (j + 1) / 6
        p, r = (.215 * cos(a), .215 * sin(a)), (.215 * cos(b), .215 * sin(b))
        t.panel((r[0] * .93, 1.55, r[1] * .93), ((p[0] - r[0]) * .93, 0, (p[1] - r[1]) * .93), (0, .36, 0), PAPER + GLOW, WHITE, size=.5)
        if q < 2:
            t.log((p[0], 1.55, p[1]), (p[0], 1.91, p[1]), .036, .036, GRANITE, g, sides=5, closed=False)
    t.lathe([(.20, 1.90), (.50, 1.93), (.53, 1.99), (.40, 2.09), (.22, 2.20), (.13, 2.27)], GRANITE, m, sides=6, flat=True)
    if q == 0:
        for j in range(6):  # the corners curl up
            a = tau * j / 6
            t.log((.47 * cos(a), 1.985, .47 * sin(a)), (.575 * cos(a), 2.085, .575 * sin(a)), .045, .022, GRANITE, m, sides=5)
    (t.smooth if q == 0 else t.lathe)([(.13, 2.27), (.16, 2.31), (.09, 2.34), (.115, 2.42), (.09, 2.50), (0, 2.60)], GRANITE, g, sides=n)
    return t


@thing
def yukimi(q):
    """The low one with the wide hat, on three legs; stands by water and under small trees."""
    t = Thing()
    n = (16, 9, 6)[q]
    g, m = (.88, .88, .84), (.58, .70, .44)
    for j in range(4):
        a = tau * (j + .5) / 4
        t.log((.40 * cos(a), -.35, .40 * sin(a)), (.34 * cos(a), .20, .34 * sin(a)), .065, .06, GRANITE, g, sides=5, closed=False)
        t.log((.34 * cos(a), .20, .34 * sin(a)), (.20 * cos(a), .40, .20 * sin(a)), .06, .08, GRANITE, g, sides=5, closed=False)
    t.lathe([(.05, .34), (.32, .36), (.34, .42), (.26, .45)], GRANITE, g, sides=6, flat=True)
    for j in range(6):
        a, b = tau * j / 6, tau * (j + 1) / 6
        p, r = (.20 * cos(a), .20 * sin(a)), (.20 * cos(b), .20 * sin(b))
        t.panel((r[0] * .92, .45, r[1] * .92), ((p[0] - r[0]) * .92, 0, (p[1] - r[1]) * .92), (0, .26, 0), PAPER + GLOW, WHITE, size=.5)
        if q < 2:
            t.log((p[0], .45, p[1]), (p[0], .71, p[1]), .034, .034, GRANITE, g, sides=5, closed=False)
    (t.smooth if q == 0 else t.lathe)([(.18, .69), (.60, .70), (.63, .755), (.48, .85), (.24, .93), (.07, .97)], GRANITE, m, sides=n if q else 18)
    t.lathe([(.07, .96), (.09, 1.0), (.06, 1.07), (0, 1.12)], GRANITE, g, sides=max(5, n - 4))
    return t


def chochin(t, x, y, z, q, *, r=.19, h=.46, tint=(1., .96, .88), band=(.10, .09, .09)):
    """a paper lantern, y = its top"""
    n = (14, 8, 5)[q]
    prof = [(r * .52, y - h), (r * .84, y - h * .90), (r, y - h * .70), (r * 1.04, y - h * .5), (r, y - h * .30), (r * .84, y - h * .10), (r * .52, y)]
    (t.smooth if q == 0 else t.lathe)(prof if q < 2 else [prof[0], prof[3], prof[6]], PAPER + GLOW, tint, x=x, z=z, sides=n, size=h)
    for a, b in ((y - h - .03, y - h + .012), (y - .012, y + .03)):
        t.lathe([(0, a), (r * .56, a), (r * .56, b), (0, b)], WOOD, band, x=x, z=z, sides=n)


@thing
def bonbori(q):
    """The lamp they put up for the weeks of the blossom: paper with a red frame on a post."""
    t = Thing()
    t.block(-.045, .045, -.5, 1.72, -.045, .045, WOOD, (.16, .12, .10))
    t.block(-.13, .13, -.05, .10, -.13, .13, GRANITE, (.78, .78, .74))
    n = 6
    red = (.74, .13, .08)
    t.lathe([(.05, 1.66), (.19, 1.72), (.19, 1.76), (.17, 1.76)], RED, LACQUER, sides=n, flat=True)
    lo, hi, y0, y1 = .165, .235, 1.76, 2.20
    for j in range(n):
        a, b = tau * j / n, tau * (j + 1) / n
        p = [(lo * cos(b), y0, lo * sin(b)), (lo * cos(a), y0, lo * sin(a)), (hi * cos(a), y1, hi * sin(a)), (hi * cos(b), y1, hi * sin(b))]
        t.poly(p, PAPER + GLOW, (1., .90, .90) if j % 2 else (1., .97, .92), uv=[(0, .96), (.36, .96), (.44, .04), (-.08, .04)])
        if q < 2:
            t.log((lo * 1.03 * cos(a), y0, lo * 1.03 * sin(a)), (hi * 1.03 * cos(a), y1, hi * 1.03 * sin(a)), .012, .012, WOOD, red, sides=4, closed=False)
    t.lathe([(.255, 2.19), (.265, 2.225), (.10, 2.33), (.03, 2.34), (.035, 2.40), (0, 2.42)], RED, LACQUER, sides=n, flat=True)
    return t


@thing
def lamp_post(q):
    """A pole of cedar with an arm, and a paper lantern hanging from it."""
    t = Thing()
    t.log((0, -.8, 0), (0, 3.25, 0), .065, .055, WOOD, (.46, .36, .28), sides=(8, 6, 4)[q])
    t.block(-.05, .92, 2.98, 3.05, -.03, .03, WOOD, (.42, .33, .25), along='x')
    if q < 2:
        t.log((.04, 2.62, 0), (.42, 2.99, 0), .02, .02, WOOD, (.42, .33, .25), sides=4, closed=False)
        t.lathe([(.12, 3.25), (.10, 3.28), (0, 3.36)], STEEL, (.25, .27, .27), sides=(8, 5)[q])
        t.log((.72, 2.99, 0), (.72, 2.86, 0), .006, .006, STEEL, BLACK, sides=3, closed=False)
    chochin(t, .72, 2.86, 0, q, tint=(1., .30, .20))
    return t


@thing
def lamp_line(q):
    """A rope between two trees with paper lanterns, eight metres of it; drawn out along x."""
    t = Thing()
    L = 8.
    n = (12, 8, 6)[q]
    at = lambda s: (-L / 2 + L * s, -.62 * 4 * s * (1 - s), 0)
    for i in range(n):
        t.log(at(i / n), at((i + 1) / n), .009, .009, ROPE, (.30, .26, .22), sides=3, closed=False)
    for k in range(6):
        x, y, z = at((k + .5) / 6)
        if q < 2:
            t.log((x, y, 0), (x, y - .09, 0), .005, .005, ROPE, BLACK, sides=3, closed=False)
        chochin(t, x, y - .09, 0, q, r=.155, h=.38, tint=(1., .34, .24) if k % 2 else (1., .95, .86))
    for b, (p, *_) in t.groups.items():
        for i in range(0, len(p), 3):
            p[i] /= L
    return t


# ---------------------------------------------------------------- along the road
@thing
def step(q):
    """One slab of the stairs to the shrine, worn hollow in the middle; the path lies on +x, so it is as deep as x and as wide as z."""
    t = Thing()
    t.block(-.27, .25, -.42, .05, -.86, .86, GRANITE, (.82, .84, .78), cut=(1.2, 0, 0)[q], skip='b')
    return t


@thing
def pole(q):
    """What the lanterns across the village street hang from: a straight cedar, still with its bark, tied to a stone."""
    t = Thing()
    t.log((0, -.9, 0), (0, 5.75, 0), .062, .042, WOOD, (.52, .41, .32), sides=(9, 6, 4)[q])
    t.block(-.11, .11, -.4, .55, .05, .24, GRANITE, (.80, .80, .76), skip='b')
    if q < 2:
        for y in (.16, .42):
            t.lathe([(.082, y), (.088, y + .035), (.082, y + .07)], ROPE, (.86, .74, .50), sides=9 if q == 0 else 6)
        t.lathe([(.05, 5.70), (.058, 5.75), (0, 5.84)], STEEL, (.86, .68, .26), sides=(8, 5)[q])
    return t


@thing
def mirror(q):
    """The round looking glass in a blind bend, on its orange post. The glass bulges, so half the valley fits in."""
    t = Thing()
    n = (24, 14, 8)[q]
    t.log((0, -.6, 0), (0, 2.95, 0), .045, .045, STEEL, ORANGE, sides=(12, 7, 5)[q])
    face = Thing()
    R = .41
    face.lathe([(0, 0), (R * .55, .005), (R * .93, .03), (R + .03, .075), (R + .03, .12), (R - .012, .125), (R - .012, .10)], STEEL, ORANGE, sides=n)
    rings = (5, 3, 2)[q]
    dome = [((R - .012) * cos(k / rings * pi / 2) if k < rings else 0., .10 + .085 * (1 - cos(k / rings * pi / 2) ** 2)) for k in range(rings + 1)]
    pts = []
    for (r0, y0), (r1, y1) in zip(dome, dome[1:]):
        for j in range(n):
            a, b = tau * j / n, tau * (j + 1) / n
            ps = [(r0 * cos(a), y0, r0 * sin(a)), (r1 * cos(a), y1, r1 * sin(a)), (r1 * cos(b), y1, r1 * sin(b)), (r0 * cos(b), y0, r0 * sin(b))]
            ns = []
            for r, w in ((r0, a), (r1, a), (r1, b), (r0, b)):
                k = .95 * r / R
                ns.append((k * .43 * cos(w), sqrt(1 - (k * .43) ** 2), k * .43 * sin(w)))
            face.poly(ps, STEEL + MIRROR, WHITE, uv=[(0, 0)] * 4, normals=ns)
    # turned from lying on its back to looking down the road, bowing a little
    lean = pi / 2 + .10
    c, s = cos(lean), sin(lean)
    turned = Thing()
    for bone, (p, nn, uv, col, ix) in face.groups.items():
        P, N, U, C, I = turned.groups[bone]
        for i in range(0, len(p), 3):
            for src, dst in ((p, P), (nn, N)):
                x, y, z = src[i:i + 3]
                dst.extend((x, y * c + z * s, -y * s + z * c))
        U.extend(uv), C.extend(col), I.extend(ix)
    t.put(turned, 0, 2.62, -.06)
    if q < 2:  # the peak that keeps snow and sun off the glass
        for i in range(8):
            a, b = pi * (.14 + .72 * i / 8), pi * (.14 + .72 * (i + 1) / 8)
            r = R + .035
            y = 2.62
            ps = [(r * cos(a), y + r * sin(a), -.08), (r * cos(b), y + r * sin(b), -.08), (r * cos(b) * .98, y + r * sin(b) + .02, -.30), (r * cos(a) * .98, y + r * sin(a) + .02, -.30)]
            t.poly(ps, STEEL, ORANGE)
            t.poly(ps[::-1], STEEL, (.55, .20, .05))
        t.block(-.05, .05, 2.52, 2.72, -.06, .0, STEEL, ORANGE)
    return t


@thing
def rail(q):
    """Two metres of the old white guard rail: a beam with two waves in front of round posts, rust round the bolts."""
    t = Thing()
    y, white = .70, (.92, .92, .89)
    wave = [(-.175, .015), (-.150, -.028), (-.095, -.050), (-.045, -.020), (0, .012), (.045, -.020), (.095, -.050), (.150, -.028), (.175, .015)]
    if q == 2:
        wave = wave[::2]
    pts, nrm, uvs, faces = [], [], [], []
    m = len(wave)
    for side in (0, 1):
        for i, (h, z) in enumerate(wave):
            a, b = wave[max(0, i - 1)], wave[min(m - 1, i + 1)]
            dy, dz = b[0] - a[0], b[1] - a[1]
            l = sqrt(dy * dy + dz * dz)
            n = (0, dz / l, -dy / l) if side == 0 else (0, -dz / l, dy / l)
            for x in (-.5, .5):
                pts.append((x, y + h, z - .07 + side * .006))
                nrm.append(n)
                uvs.append((x * 2, -h * 1.6))
        o = side * m * 2
        for i in range(m - 1):
            k = o + i * 2
            quad = [(k, k + 2, k + 3), (k, k + 3, k + 1)]
            faces += quad if side == 0 else [f[::-1] for f in quad]
    t.poly(pts, STEEL, white, uv=uvs, normals=nrm, faces=faces)
    return t


@thing
def rail_post(q):
    t = Thing()
    n = (10, 7, 4)[q]
    t.lathe([(.057, -.5), (.057, .90), (.045, .93), (0, .94)], STEEL, (.92, .92, .89), sides=n)
    if q == 0:
        t.block(-.05, .05, .60, .80, -.075, -.045, STEEL, (.80, .78, .74))
        t.log((0, .70, -.135), (0, .70, -.07), .014, .014, STEEL, (.60, .42, .30), sides=6)
    return t


@thing
def bank_wall(q):
    """Two metres of retaining wall: fitted stones, leaning into the hill, green from the damp behind them. One unit high."""
    t = Thing()
    lean = .22
    nx, ny = ((5, 5), (2, 2), (1, 1))[q]
    pts, nrm, uvs, faces = [], [], [], []
    bump = lambda i, j: 0. if q or i in (0, nx) else .018 * sin(i * 7.3 + j * 4.1)
    for j in range(ny + 1):
        for i in range(nx + 1):
            s, h = i / nx, -.35 + 1.35 * j / ny
            pts.append((.5 - s, h, h * lean + bump(i, j)))
            nrm.append((0, lean / sqrt(1 + lean * lean), -1 / sqrt(1 + lean * lean)))
            uvs.append((s, -h * 1.0))
    for j in range(ny):
        for i in range(nx):
            o = j * (nx + 1) + i
            faces += [(o, o + 1, o + nx + 2), (o, o + nx + 2, o + nx + 1)]
    t.poly(pts, STONES, WHITE, uv=uvs, normals=nrm, faces=faces)
    # a coping stone, then level back into the hill
    a = lean
    for x, s in ((-.5, -1), (.5, 1)):  # where a lower piece follows one sees its end
        t.poly([(x, -.35, -.35 * lean), (x, 1.02, a), (x, .84, a + 1.5), (x, -.35, a + 1.5)][::-s], STONES, WHITE, uv=[(0, .35), (0, -1.02), (.75, -.84), (.75, .35)][::-s])
    t.block(-.5, .5, 1., 1.10, a - .05, a + .42, GRANITE, (.70, .76, .58), skip='bC' + ('aA' if q else ''))
    t.poly([(-.5, 1.04, a + .40), (-.5, .86, a + 1.5), (.5, .86, a + 1.5), (.5, 1.04, a + .40)], GRANITE, (.42, .54, .26), uv=[(0, 0), (0, 1), (1, 1), (1, 0)])
    return t


@thing
def fence(q):
    """Two metres of bamboo fence round a garden."""
    t = Thing()
    for side in (-1, 1):
        x = -side * .5
        t.poly([(x, -.2, side * .022), (-x, -.2, side * .022), (-x, 1.22, side * .022), (x, 1.22, side * .022)], BAMBOO, (.96, .92, .82), uv=[(0, .72), (1, .72), (1, .01), (0, .01)])
    for y in ((.25, .72, 1.12) if q < 2 else (.72,)):
        for side in (-1, 1):
            t.log((-.5, y, side * .045), (.5, y, side * .045), .026, .026, BAMBOO, (.82, .74, .52), sides=(7, 5, 3)[q], closed=False, size=2.)
    t.log((-.5, 1.23, 0), (.5, 1.23, 0), .034, .034, BAMBOO, (.86, .78, .55), sides=(8, 5, 4)[q], closed=False, size=2.)
    return t


@thing
def fence_post(q):
    t = Thing()
    t.log((0, -.5, 0), (0, 1.36, 0), .055, .05, WOOD, (.36, .28, .22), sides=(8, 6, 4)[q])
    return t


@thing
def bridge_rail(q):
    """Two metres of red railing for the bridges."""
    t = Thing()
    for y, h, d in ((.98, .055, .055), (.62, .04, .035), (.22, .05, .045)):
        t.block(-.5, .5, y - h, y + h, -d, d, RED, LACQUER, along='x', skip='aA')
    if q < 2:
        t.block(-.025, .025, .22, .98, -.03, .03, RED, LACQUER)
    return t


@thing
def bridge_post(q):
    """…its posts, with the onion of bronze on top"""
    t = Thing()
    n = (12, 8, 5)[q]
    t.log((0, -1.1, 0), (0, 1.16, 0), .10, .10, RED, LACQUER, sides=n)
    (t.smooth if q == 0 else t.lathe)([(.115, 1.10), (.115, 1.24), (.07, 1.27), (.105, 1.35), (.095, 1.42), (.03, 1.50), (0, 1.56)], STEEL, (.34, .42, .36), sides=n)
    return t


@thing
def jizo(q):
    """A small stone figure with a red bib and a red cap; whoever walks this road greets it."""
    t = Thing()
    n = (12, 8, 5)[q]
    g = (.88, .88, .83)
    e = lambda *a, **k: t.blob(*a, sides=n, rows=(8, 5, 3)[q], **k)
    t.lathe([(.23, -.4), (.23, .10), (.20, .13)], GRANITE, (.70, .74, .60), sides=8, flat=True)
    (t.smooth if q == 0 else t.lathe)([(.19, .13), (.175, .22), (.165, .40), (.150, .54), (.085, .60), (0, .61)], GRANITE, g, sides=n)
    e(0, .71, 0, .118, .132, .120, GRANITE, g)
    if q < 2:
        e(0, .775, .012, .126, .088, .126, CLOTH, (.78, .12, .10))
        for s in (-1, 1):
            e(s * .118, .70, .005, .018, .045, .028, GRANITE, g)
            t.log((s * .135, .50, -.02), (s * .03, .40, -.155), .042, .032, GRANITE, g, sides=6)
        m = 6
        for i in range(m):
            a0, a1 = -1.1 + 2.2 * i / m, -1.1 + 2.2 * (i + 1) / m
            edge = lambda a, k: (sin(a) * (.135 + .062 * k), .605 - .20 * k * cos(a * .8), -cos(a) * (.135 + .062 * k))
            ps = [edge(a0, 1), edge(a1, 1), edge(a1, 0), edge(a0, 0)]
            t.poly(ps[::-1], CLOTH, (.80, .10, .09), uv=[(i / m, 0), ((i + 1) / m, 0), ((i + 1) / m, .5), (i / m, .5)])
            t.poly(ps, CLOTH, (.60, .08, .07), uv=[(i / m, 0), ((i + 1) / m, 0), ((i + 1) / m, .5), (i / m, .5)])
    if q == 0:  # eyes closed, content
        for s in (-1, 1):
            t.log((s * .066, .722, -.099), (s * .026, .718, -.116), .0045, .0045, GRANITE, (.30, .28, .26), sides=4)
        t.log((-.022, .668, -.112), (.022, .668, -.112), .004, .004, GRANITE, (.34, .30, .28), sides=4)
        e(0, .695, -.120, .014, .020, .012, GRANITE, g)
    return t


@thing
def bus_stop(q):
    """A hut to wait in, twice a day: boards on three sides, a bench, a tiled roof, a round sign without a word on it."""
    t = Thing()
    W, D, H = 1.7, .85, 2.15
    t.block(-W - .15, W + .15, -.6, .10, -D - .3, D + .1, GRANITE, (.82, .82, .78), skip='b', cut=(1.2, 0, 0)[q])
    for z, out in ((D, 1), (D - .06, -1)):
        wall(t, -W, W, .10, H, z, out, q, BOARD, WHITE if out > 0 else (.86, .74, .62))
    for x in (-W, W):
        for o in (0, 1):
            out = 1 if (x > 0) != (o == 1) else -1
            wall(t, -D * .55, D, .10, H, x - (.06 * (1 if x > 0 else -1) if o else 0), out, q, BOARD, (.95, .90, .86), along='z')
    for x in (-W, W):
        for z in (-D, D):
            t.block(x - .06, x + .06, -.1, H + .1, z - .06, z + .06, WOOD, (.44, .35, .27))
    t.block(-W + .1, W - .1, .50, .55, D - .50, D - .08, WOOD, (.66, .53, .40), along='x')
    if q < 2:
        for x in (-1.3, 0, 1.3):
            t.block(x - .04, x + .04, .1, .5, D - .42, D - .16, WOOD, (.50, .40, .30))
        t.block(-W, W, H, H + .12, -D - .06, -D + .06, WOOD, (.40, .32, .24), along='x')
    slope(t, -W - .4, W + .4, (H + .95, .1), (H + .12, -D - .55), q, sori=.04, rows=(4, 2, 1)[q])
    slope(t, -W - .4, W + .4, (H + .95, .1), (H + .12, D + .55), q, sori=.04, rows=(4, 2, 1)[q])
    ridge(t, -W - .38, W + .38, H + .93, .1, q, h=.18, w=.11)
    for x, out in ((-W, -1), (W, 1)):
        gable(t, x, -D, D, H, H + .82, out, BOARD, WHITE, 2)
    # the sign on its own foot
    x = W + .75
    t.lathe([(.22, -.3), (.22, .12), (.18, .16)], GRANITE, (.80, .80, .77), x=x, z=-D, sides=(12, 8, 6)[q])
    t.log((x, .1, -D), (x, 2.05, -D), .022, .022, STEEL, (.86, .86, .84), sides=(8, 5, 4)[q])
    disc = Thing()
    disc.lathe([(0, -.012), (.26, -.012), (.26, .012), (0, .012)], STEEL, (.90, .90, .86), sides=(24, 14, 8)[q])
    disc.lathe([(0, .0135), (.255, .0135)][::-1], STEEL, (.78, .16, .10), sides=(24, 14, 8)[q])
    disc.lathe([(0, .015), (.17, .015)][::-1], STEEL, (.95, .95, .92), sides=(24, 14, 8)[q])
    up = Thing()
    for bone, (p, nn, uv, col, ix) in disc.groups.items():
        P, N, U, C, I = up.groups[bone]
        for i in range(0, len(p), 3):
            for src, dst in ((p, P), (nn, N)):
                a, y, z = src[i:i + 3]
                dst.extend((a, z, -y))
        U.extend(uv), C.extend(col), I.extend(ix)
    t.put(up, x, 2.28, -D)
    return t


@thing
def vending(q):
    """A machine that sells warm tea in the middle of nowhere and lights up half the bend at night."""
    t = Thing()
    W, D, H = .52, .38, 1.84
    t.block(-W - .06, W + .06, -.5, .06, -D - .06, D + .06, GRANITE, (.80, .80, .77), skip='b')
    t.block(-W, W, .06, H, -D, D, STEEL, (.86, .88, .90), skip='bc')
    t.poly([(W, .06, -D), (-W, .06, -D), (-W, H, -D), (W, H, -D)], VENDOR + GLOW, WHITE, uv=[(0, 1), (1, 1), (1, 0), (0, 0)])
    if q < 2:
        t.block(-W, W, H - .02, H + .03, -D - .05, D, STEEL, (.80, .12, .10))
    return t


# ---------------------------------------------------------------- fish that swim in the wind
@thing
def carp(q):
    """A paper carp, one unit long, mouth at x = 0, tail at x = 1. The shader lets it swim; its colour comes from its place."""
    t = Thing()
    n, m = ((12, 14), (8, 8), (6, 5))[q]
    girth = lambda s: .135 * (1.0 - .10 * s - .52 * max(0, s - .12) ** 1.15) if s < .82 else .135 * .42 * (1 + (s - .82) * 5.2)
    for inner in ((0, 1) if q < 2 else (0,)):
        pts, nrm, uvs, faces = [], [], [], []
        for j in range(m + 1):
            s = j / m
            r = girth(s)
            flat = 1 - .55 * max(0, (s - .55) / .45)
            for i in range(n + 1):
                a = tau * i / n
                notch = (.10 * abs(sin(a)) if s > .99 else 0)
                pts.append((s + notch - (.05 if s > .99 else 0), r * sin(a) * (1 + .5 * (1 - flat)), r * cos(a) * flat))
                nrm.append((0, sin(a), cos(a)) if not inner else (0, -sin(a), -cos(a)))
                uvs.append((s, .5 - .5 * sin(a)))  # the picture runs from the back to the belly, both flanks alike
        for j in range(m):
            for i in range(n):
                o = j * (n + 1) + i
                quad = [(o, o + n + 1, o + 1), (o + 1, o + n + 1, o + n + 2)]
                faces += [f[::-1] for f in quad] if inner else quad
        t.poly(pts, SCALES + SOFT, WHITE if not inner else (.70, .70, .70), uv=uvs, normals=nrm, faces=faces)
    # fins
    if q < 2:
        for s0, s1, y, h in ((.30, .55, 1, .10), (.34, .46, -1, .09)):
            r = girth(s0) * .92
            ps = [(s0, y * r, 0), (s1, y * girth(s1) * .9, 0), (s1 + .07, y * (r + h), 0)]
            for turn in (1, -1):
                t.poly(ps[::turn], SCALES + SOFT, (.86, .86, .86), uv=[(.90, .1), (.97, .1), (.98, .3)][::turn])
    return t


@thing
def cable(q):
    """The line they hang from, over the valley; one unit long, sags by its own length / 14."""
    t = Thing()
    n = (16, 10, 6)[q]
    at = lambda s: (s - .5, -4 * s * (1 - s), 0)
    for i in range(n):
        t.log(at(i / n), at((i + 1) / n), .012, .012, STEEL, (.20, .20, .21), sides=3, closed=False)
    return t


@thing
def mast(q):
    """A pole for a family of carp: cedar, ten metres, a gold ball and a wheel that spins."""
    t = Thing()
    t.log((0, -1., 0), (0, 10., 0), .085, .05, WOOD, (.82, .70, .54), sides=(9, 6, 4)[q])
    t.blob(0, 10.15, 0, .15, .15, .15, STEEL, (.95, .72, .22), sides=(12, 8, 5)[q], rows=(8, 5, 3)[q])
    t.block(-.12, .12, -.3, 1.1, -.12, .12, WOOD, (.40, .32, .25))
    return t


@thing
def tea_hut(q):
    """Where the pickers rest: four posts, a roof, tea chests."""
    t = Thing()
    W, D, H = 1.8, 1.3, 2.15
    for x in (-W, W):
        for z in (-D, D):
            t.log((x, -.6, z), (x, H + .1, z), .07, .065, WOOD, (.48, .38, .29), sides=(8, 6, 4)[q])
    t.block(-W - .1, W + .1, H, H + .12, -D - .05, -D + .05, WOOD, (.42, .33, .25), along='x')
    t.block(-W - .1, W + .1, H, H + .12, D - .05, D + .05, WOOD, (.42, .33, .25), along='x')
    t.block(-W + .2, W - .2, .38, .44, -.2, .9, WOOD, (.64, .52, .39), along='x')
    if q < 2:
        for x, z, y in ((-1.1, .4, .44), (-.45, .5, .44), (-.8, .45, .84), (.9, .3, .44)):
            t.block(x - .28, x + .28, y, y + .38, z - .22, z + .22, WOOD, (.78, .64, .46), along='x')
        rafters(t, -W - .3, W + .3, H - .02, -D - .6, -1, q, drop=.36, deep=.7, step=.6)
    slope(t, -W - .55, W + .55, (H + 1.1, 0), (H + .02, -D - .75), q, layer=BARK, sori=.08, thick=.14, rows=(4, 2, 1)[q])
    slope(t, -W - .55, W + .55, (H + 1.1, 0), (H + .02, D + .75), q, layer=BARK, sori=.08, thick=.14, rows=(4, 2, 1)[q])
    t.block(-W - .5, W + .5, H + 1.04, H + 1.18, -.10, .10, BARK, (.70, .64, .56), along='x')
    return t


@thing
def fan(q):
    """A slow propeller on a pole that keeps the frost off the tea."""
    t = Thing()
    t.lathe([(.10, -.6), (.10, .05), (.075, .10), (.06, 6.4), (0, 6.42)], STEEL, (.86, .88, .86), sides=(9, 6, 4)[q])
    t.block(-.10, .10, 6.30, 6.58, -.32, .22, STEEL, (.80, .84, .82))
    t.blob(0, 6.44, -.38, .10, .10, .10, STEEL, (.90, .90, .88), sides=(8, 6, 4)[q], rows=4)
    for k in range(3):
        a = tau * k / 3 + .4
        c, s = cos(a), sin(a)
        ps = [(c * .08 - s * .05, 6.44 + s * .08 + c * .05, -.40), (c * .08 + s * .05, 6.44 + s * .08 - c * .05, -.36), (c * .62 + s * .07, 6.44 + s * .62 - c * .07, -.35), (c * .62 - s * .07, 6.44 + s * .62 + c * .07, -.42)]
        t.poly(ps, STEEL, (.92, .92, .90))
        t.poly(ps[::-1], STEEL, (.92, .92, .90))
    return t


def model(at):
    name, q = at
    t = THINGS[name](q)
    if name not in ('rail', 'carp', 'cable', 'lamp_line', 'bank_wall', 'fence', 'bridge_rail'):
        shade(t, THINGS[name](1) if q == 0 else t, reach=2.4 if t.count() < 900 else 3.2)
    return dict(t.groups)


def build(names):
    """JOBS=4 in the environment: that many at once"""
    keys = [(name, q) for name in names for q in range(3)]
    models = {f'{name}/{q}': Thing() for name, q in keys}
    for t, groups in zip(models.values(), Pool(int(os.environ.get('JOBS', 1))).imap(model, keys)):
        t.groups.update(groups)
    for name in names:
        print(f'{name:12}', *(models[f'{name}/{q}'].count() for q in range(3)), flush=True)
    return models


if __name__ == '__main__':
    names = sys.argv[1:] or list(THINGS)
    out = ROOT / ('assets/props/sakura.glb' if not sys.argv[1:] else 'cache/things.glb')
    out.parent.mkdir(parents=True, exist_ok=True)
    save_glb(out, build(names))
    print(out, out.stat().st_size // 1024, 'KB')
