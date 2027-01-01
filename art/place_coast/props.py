"""
Builds everything people made on the coast: cottages, harbour, boats, lighthouse, creels, stones, the old wreck.

    PYTHONDONTWRITEBYTECODE=1 python3 art/place_coast/props.py

Writes assets/props/homes-coast.glb (cabin and barn, which every place has), sea.glb (what swims far out, drawn by src/gfx/sea/afloat.ts) and coast.glb (the rest), three levels of each. Game axes (Y up, the front looks to -Z), metres, colours and pictures of art/props.
"""
from random import Random
import sys
from shapes import *
from mesh import save_glb

PLASTER = PLAIN # lime wash; the common plaster has stains that look like army cloth on a coloured wall
WHITE, CREAM, TAR = 'f1eee4', 'e9dfc6', '3a3936'
SLATES, THATCH, IRON, RUST, ROPE = '5c626b', '94805a', '3b3f42', '8a4028', 'a08d66'


# ---------------------------------------------------------------- houses
def window(f, u, y, w, h, trim, lod, *, bars=2):
    """deep in a thick wall: a painted frame, the pane, a white reveal and a sill"""
    if lod == 2:
        f.quad(u, y, .012, w * .9, h * .9, PANE, '2c3338')
        return
    f.box(u, y, .010, w, h, .05, WOOD, trim)
    f.quad(u, y, .040, w - .13, h - .13, PANE, '343b40')
    f.box(u, y, .045, .035, h - .1, .03, WOOD, trim)
    for i in range(1, bars):
        f.box(u, y - h / 2 + h * i / bars, .045, w - .1, .034, .03, WOOD, trim)
    f.box(u, y - h / 2 - .05, .07, w + .16, .085, .19, CONCRETE, 'cfcbc0')
    if lod == 0:
        for s in (-1, 1):
            f.box(u + s * (w / 2 + .06), y, .025, .12, h + .16, .07, PLASTER, 'f6f3ea')
        f.box(u, y + h / 2 + .07, .025, w + .24, .13, .07, PLASTER, 'f6f3ea')


def door(f, u, col, trim, lod, *, half=True, w=.94, h=1.98):
    y = .16 + h / 2
    f.box(u, y, .02, w + .22, h + .12, .06, WOOD, trim)
    f.box(u, y, .045, w, h, .05, WOOD, col)
    f.box(u, .07, .22, w + .42, .17, .52, CONCRETE, 'b9b4a8')
    if lod:
        return
    if half: # a half-door: the upper leaf stands on the lower one
        f.box(u, .16 + h * .53, .075, w, .06, .05, WOOD, tint(col, .8))
    for i in range(1, 6):
        f.box(u - w / 2 + w * i / 6, y, .071, .012, h - .1, .008, WOOD, tint(col, .55))
    f.box(u + w * .36, .16 + h * .47, .10, .045, .13, .05, ZINC, '8d8a80')


def chimney(m, x, z, foot, top, lod, col=WHITE):
    m.masonry(x, (foot + top) / 2, z, .62, top - foot, .92, PLASTER, col, tile=1.7)
    m.box(x, top + .05, z, .74, .11, 1.04, CONCRETE, 'bdb8ab')
    if lod < 2:
        for s in (-.22, .22):
            m.beam((x, top + .08, z + s), (x, top + .44, z + s), .115, .095, TILE, 'a5613f', sides=(10, 6)[lod], cap=RUBBER)


def slates(m, w, d, e, h, lod, over=.16, col=SLATES, mat=SLATE):
    """two straight slopes with a stone edge at each gable"""
    x, z = w / 2 + .03, d / 2 + over
    low = e - over * (h - e) / (d / 2)
    long = ((h - low) ** 2 + z * z) ** .5
    for s in (-1, 1):
        ps = [(-x, low, s * z), (-x, h + .10, 0), (x, h + .10, 0), (x, low, s * z)]
        m.patch(ps if s < 0 else ps[::-1], mat, col, ((0, long / 2.1), (0, 0), (w / 2.1, 0), (w / 2.1, long / 2.1)) if s < 0 else ((w / 2.1, long / 2.1), (w / 2.1, 0), (0, 0), (0, long / 2.1)))
        ps = [(-x, low - .11, s * z), (-x, low, s * z), (x, low, s * z), (x, low - .11, s * z)]
        m.patch(ps if s < 0 else ps[::-1], WOOD, '8f8a7d')
        ps = [(-x, low - .11, s * z), (x, low - .11, s * z), (x, e - .11, s * d / 2), (-x, e - .11, s * d / 2)]
        m.patch(ps if s < 0 else ps[::-1], WOOD, '7c776c')
        if lod == 0:
            m.beam((-x, low - .06, s * (z + .055)), (x, low - .06, s * (z + .055)), .055, .055, ZINC, '4a4e50', sides=7)
            m.beam((x - .25, low - .08, s * (z + .05)), (x - .25, .1, s * (d / 2 + .06)), .036, .036, ZINC, '4a4e50', sides=6)
    m.beam((-x, h + .11, 0), (x, h + .11, 0), .085, .085, TILE, '80584a', sides=(8, 6, 4)[lod])
    if lod < 2: # gable ends: a raised edge, whitewashed like the wall
        for side in (-1, 1):
            for s in (-1, 1):
                a, b = (side * (w / 2 - .06), low + .10, s * (z - .02)), (side * (w / 2 - .06), h + .20, 0)
                m.beam(a, b, .11, .11, PLASTER, 'dedacd', sides=4)


def thatch(m, w, d, e, h, lod):
    """a thick rounded cover of straw, tied down with ropes against the wind"""
    x, n, k = w / 2 + .16, (13, 9, 5)[lod], (9, 5, 3)[lod]
    rng = Random(77)
    def curve(t, puff=0.): # t from one eave over the ridge to the other
        a = abs(t)
        return lerp(h + .30, e - .12, a ** 1.22) + puff, t * (d / 2 + .34)
    rows = []
    for i in range(n):
        t = 1 - 2 * i / (n - 1)
        y, z = curve(t)
        rows.append([(lerp(-x, x, c / (k - 1)), y + (rng.uniform(-.035, .035) if 0 < c < k - 1 else 0), z) for c in range(k)])
    sheet(m, rows, STRAW, lambda r, c: tint(THATCH, .90 + .16 * ((r * 7 + c * 5) % 6) / 6), tile=1.1, flip=True, uv=lambda r, c: (r * 2.6 / n * 2, lerp(-x, x, c / (k - 1)) / 1.1))
    for side in (-1, 1): # the cut ends at the gables
        edge = [(side * x, *curve(1 - 2 * i / (n - 1))) for i in range(n)]
        low = [(side * x, y - .34, z * .97) for _, y, z in edge]
        sheet(m, [edge, low], STRAW, tint(THATCH, .72), tile=.8, flip=side < 0)
        sheet(m, [low, [(side * (w / 2 - .02), y - .02, z * .985) for _, y, z in low]], STRAW, tint(THATCH, .5), tile=.8, flip=side < 0)
    for s in (-1, 1):
        y, z = curve(s)
        ps = [(-x, y - .30, z * .96), (-x, y, z), (x, y, z), (x, y - .30, z * .96)]
        m.patch(ps if s < 0 else ps[::-1], STRAW, tint(THATCH, .66), ((0, .3), (0, 0), (w, 0), (w, .3)))
        ps = [(-x, y - .30, z * .96), (x, y - .30, z * .96), (x, y - .16, s * d / 2), (-x, y - .16, s * d / 2)]
        m.patch(ps if s < 0 else ps[::-1], STRAW, tint(THATCH, .42))
    if lod == 0:
        steps = 8
        for i in range(12): # ropes over the ridge, each tied to a stone under the eaves
            at = lerp(-x + .35, x - .35, i / 11)
            path = [(at, *(lambda q: (q[0] + .022, q[1]))(curve(1 - 2 * j / steps))) for j in range(steps + 1)]
            for a, b in zip(path, path[1:]):
                m.beam(a, b, .014, .014, BARK, ROPE, sides=3, closed=False)
            for y, z in (path[0][1:], path[-1][1:]):
                m.beam((at, y - .02, z * 1.005), (at, y - .42, z * 1.005), .012, .012, BARK, ROPE, sides=3, closed=False)
                m.ellipsoid(at, y - .46, z * 1.005, .085, .065, .06, STONE_FACE, '9a968c', sides=6, rows=4)
        for t in (-.86, -.45, 0, .45, .86):
            y, z = curve(t)
            m.beam((-x, y + .03, z), (x, y + .03, z), .013, .013, BARK, ROPE, sides=3, closed=False)


def walls(m, w, d, e, h, col, lod, mat=PLAIN, tile=2.6, base=TAR):
    m.masonry(0, -.55, 0, w + .07, 1.5 if base else 1.3, d + .07, PLASTER if base else STONE, base or '8b8474', tile=1.8) # down into the slope, a tarred foot against the spray
    for way, z in (('-z', -d / 2), ('+z', d / 2)):
        Face(m, way, 0, z).shape([(-w / 2, .1), (-w / 2, e), (w / 2, e), (w / 2, .1)], 0, mat, col, tile)
    for way, x in (('+x', w / 2), ('-x', -w / 2)):
        Face(m, way, x, 0).shape([(-d / 2, .1), (-d / 2, e), (0, h), (d / 2, e), (d / 2, .1)], 0, mat, col, tile)


def pots(m, x, z, cols):
    for i, c in enumerate(cols):
        at = x + i * .34
        m.beam((at, .02, z), (at, .26, z), .10, .13, TILE, 'a5613f', sides=8)
        for q in range(5):
            m.ellipsoid(at + .06 * cos(q * 2.4), .34 + .045 * (q % 3), z + .06 * sin(q * 2.4), .075, .055, .075, KNIT, c if q % 2 else '55703a', sides=6, rows=4)


def cottage(kind, lod):
    """0: slate roof, red door. 1: thatched, blue door. 2: a porch and a red-roofed shed at its end, green door."""
    m = Mesh()
    w, d, e, h = ((10.6, 5.2, 2.45, 4.75), (12.2, 5.4, 2.30, 4.85), (9.6, 5.3, 2.55, 4.95))[kind]
    paint = ('b3322a', '2f62a0', '2f7a4e')[kind]
    trim = ('b3322a', '3d70aa', 'e8e4d8')[kind]
    walls(m, w, d, e, h, (WHITE, 'f4f1e8', CREAM)[kind], lod)
    (thatch if kind == 1 else slates)(m, w, d, e, h, lod)
    for x in ((-w / 2 + .34, w / 2 - .34) if kind != 1 else (-w / 2 + 2.9, w / 2 - .6)):
        chimney(m, x, 0, h - .9, h + (.95 if kind != 1 else 1.12), lod)
    f, b = Face(m, '-z', 0, -d / 2), Face(m, '+z', 0, d / 2)
    off = (-.4, .9, 0)[kind]
    if kind != 2:
        door(f, off, paint, 'f2efe6' if kind == 0 else trim, lod)
    for u in ((-3.55, 2.35, 4.1) if kind == 0 else (-4.3, -1.7, 3.8) if kind == 1 else (-3.0, 3.0)):
        window(f, u, 1.46, .78, .92, trim, lod)
    for u in (-w * .27, w * .22):
        window(b, u, 1.50, .66, .78, trim, lod)
    if kind != 1:
        window(Face(m, '+x', w / 2, 0), 0, 3.15, .52, .66, trim, lod)
    if kind == 2:
        # the porch, a small house of its own
        z, pw, pd = -d / 2 - .75, 1.9, 1.5
        for way, x, zz, s in (('-z', 0, z - pd / 2, pw), ('+x', pw / 2, z, pd), ('-x', -pw / 2, z, pd)):
            g = Face(m, way, x, zz)
            g.shape([(-s / 2, -.4), (-s / 2, 2.15), (0, 2.85), (s / 2, 2.15), (s / 2, -.4)] if way == '-z' else [(-s / 2, -.4), (-s / 2, 2.15), (s / 2, 2.15), (s / 2, -.4)], 0, PLASTER, CREAM, 2.6)
            if way == '-z':
                door(g, 0, paint, trim, lod, half=False)
            else:
                window(g, 0, 1.45, .5, .8, trim, lod)
        for s in (-1, 1):
            ps = [(s * (pw / 2 + .12), 2.10, z - pd / 2 - .12), (0, 2.96, z - pd / 2 - .12), (0, 2.96, -d / 2), (s * (pw / 2 + .12), 2.10, -d / 2)]
            m.patch(ps[::-1] if s < 0 else ps, SLATE, SLATES)
        # the shed, stone and rusty iron
        x, sw, sd = w / 2 + 1.7, 3.4, 4.2
        for way, xx, zz, s in (('-z', x, -sd / 2, sw), ('+z', x, sd / 2, sw)):
            hi, lo = 2.45, 1.75
            left, right = (hi, lo) if way == '-z' else (lo, hi)
            Face(m, way, xx, zz).shape([(-s / 2, -.6), (-s / 2, left), (s / 2, right), (s / 2, -.6)], 0, STONE, 'cfcabd', 2.2)
        Face(m, '+x', x + sw / 2, 0).shape([(-sd / 2, -.6), (-sd / 2, 1.75), (sd / 2, 1.75), (sd / 2, -.6)], 0, STONE, 'cfcabd', 2.2)
        m.patch([(x - sw / 2, 2.53, sd / 2 + .15), (x + sw / 2 + .18, 1.78, sd / 2 + .15), (x + sw / 2 + .18, 1.78, -sd / 2 - .15), (x - sw / 2, 2.53, -sd / 2 - .15)], ZINC, 'a2452f', ((0, 0), (0, 2), (2.4, 2), (2.4, 0)))
        if lod == 0:
            for i in range(22):
                zz = lerp(-sd / 2 - .1, sd / 2 + .1, i / 21)
                m.beam((x - sw / 2, 2.545, zz), (x + sw / 2 + .18, 1.795, zz), .028, .028, ZINC, 'a2452f', sides=4, closed=False)
        g = Face(m, '-z', x, -sd / 2)
        g.box(-.2, .95, .03, 1.15, 1.9, .06, WOOD, '7b8f98')
    if lod == 0:
        pots(m, off + .95 if kind != 2 else 1.2, -d / 2 - (.28 if kind != 2 else 1.75), ('d6457a', 'e2752f', 'e4c33a'))
        if kind == 0: # turf for the fire, stacked against the gable
            rng = Random(5)
            for r in range(5):
                for i in range(9 - r):
                    m.box(w / 2 + .32, .12 + r * .20, -1.3 + r * .14 + i * .29, .50, .17, .24, BARK, tint('4c3a2a', rng.uniform(.75, 1.2)))
    elif lod == 1 and kind == 0:
        m.box(w / 2 + .32, .5, -.1, .5, 1., 2.2, BARK, '46362a')
    return m


def quayhouse(kind, lod):
    """Two storeys and an attic, close together along a harbour, each in its own colour."""
    m = Mesh()
    w, d, e, h = ((7.4, 6.4, 5.1, 7.5), (6.2, 6.4, 5.5, 7.8), (8.6, 6.6, 4.9, 7.4))[kind]
    wall, paint, trim = (('e6c35c', '2a4f7a', 'f2eee2'), ('c9665a', 'f0ece0', 'f2eee2'), ('86b1c4', 'a63a2c', 'f4f1e8'))[kind]
    walls(m, w, d, e, h, wall, lod)
    slates(m, w, d, e, h, lod)
    for x in (-w / 2 + .34, w / 2 - .34):
        chimney(m, x, 0, h - .8, h + .9, lod, wall)
    f, b = Face(m, '-z', 0, -d / 2), Face(m, '+z', 0, d / 2)
    us = ((-2.4, 0, 2.4), (-1.75, 1.75), (-3.0, 0, 3.0))[kind]
    for u in us:
        window(f, u, 3.95 if kind != 1 else 4.2, .86, 1.25, trim, lod, bars=2)
        if u:
            window(f, u, 1.55, 1.0 if kind != 2 else 1.7, 1.30, trim, lod, bars=2)
    door(f, 0, paint, trim, lod, half=False, w=1.02, h=2.12)
    for u in (-w * .26, w * .26):
        window(b, u, 3.9, .8, 1.05, trim, lod)
        window(b, u, 1.5, .8, 1.05, trim, lod)
    if lod < 2:
        for s in (-1, 1): # corner stones in white, a white line over the ground floor
            for face in (f, b):
                face.box(s * (w / 2 - .13), e / 2, .012, .30, e - .1, .045, PLASTER, 'f2eee2')
        f.box(0, 2.72, .02, w - .5, .13, .07, PLASTER, 'f2eee2')
    if lod == 0:
        pots(m, -w / 2 + .5, -d / 2 - .25, ('d6457a', 'd6457a', 'e4c33a'))
        f.box(0, 2.42, .22, 1.5, .07, .55, SLATE, '4c5056')
    return m


def barn(lod):
    """Stone, with an old iron roof painted red."""
    m = Mesh()
    w, d, e, h = 9.4, 6.0, 2.9, 4.9
    walls(m, w, d, e, h, 'c9c3b3', lod, STONE, 3.0, None)
    slates(m, w, d, e, h, lod, .2, 'a2452f', ZINC)
    if lod == 0:
        slope = ((h - e) ** 2 + (d / 2) ** 2) ** .5
        for s in (-1, 1):
            for i in range(48):
                x = lerp(-w / 2, w / 2, i / 47)
                m.beam((x, e - .13, s * (d / 2 + .2)), (x, h + .11, 0), .034, .034, ZINC, 'a2452f', sides=4, closed=False)
    f = Face(m, '-z', 0, -d / 2)
    for s in (-1, 1):
        f.box(-1.4 + s * .72, 1.28, .05, 1.40, 2.45, .08, WOOD, '3f6d86')
    f.box(-1.4, 2.62, .05, 3.1, .22, .14, CONCRETE, 'b9b3a5')
    if lod < 2:
        for s in (-1, 1):
            for y in (.5, 1.28, 2.1):
                f.box(-1.4 + s * .72, y, .10, 1.32, .12, .035, WOOD, '386279')
    window(f, 2.6, 1.55, .6, .6, 'd9d5c8', lod, bars=1)
    return m


# ---------------------------------------------------------------- the lighthouse
LANTERN = 21.0 # metres from its foot to the lamp; src/stage/coastprops.ts knows it too
def tower(lod):
    m = Mesh()
    k = (40, 22, 12)[lod]
    m.surface([(0, -1.5, 0, 4.5, 4.5), (0, .85, 0, 4.4, 4.4)], k, STONE, 'cfcabf', uv_scale=(13, 1.1))
    foot = [(.85, 3.55), (1.6, 3.28), (3.2, 3.06), (5.4, 2.86), (7.6, 2.70)]
    band = [(7.6, 2.70), (9.8, 2.56), (12.0, 2.45)]
    top = [(12.0, 2.45), (14.4, 2.36), (16.6, 2.30), (17.6, 2.32), (18.1, 2.52), (18.45, 2.86), (18.6, 3.02)]
    for rings, col in ((foot, 'f4f1e9'), (band, 'c23227'), (top, 'f4f1e9')):
        m.surface([(0, y, 0, r, r) for y, r in rings], k, PLASTER, col, caps=False, uv_scale=(7, (rings[-1][0] - rings[0][0]) / 2.6))
    m.surface([(0, 18.6, 0, 3.14, 3.14), (0, 18.84, 0, 3.14, 3.14)], k, CONCRETE, 'e4e0d5', uv_scale=(12, .2))
    m.surface([(0, 18.84, 0, 1.86, 1.86), (0, 19.95, 0, 1.86, 1.86)], k, PLASTER, 'c23227', uv_scale=(5, .4)) # wall below the glass, its top is the floor of the lamp room
    # the rail of the gallery
    posts = (24, 12, 0)[lod]
    ring = lambda y, r, n, t, col, sides: [m.beam((r * cos(tau * i / n), y, r * sin(tau * i / n)), (r * cos(tau * (i + 1) / n), y, r * sin(tau * (i + 1) / n)), t, t, ZINC, col, sides=sides, closed=False) for i in range(n)]
    for i in range(posts):
        a = tau * i / posts
        m.beam((3.0 * cos(a), 18.8, 3.0 * sin(a)), (3.0 * cos(a), 19.95, 3.0 * sin(a)), .028, .028, ZINC, 'dcdcd6', sides=(5, 3)[lod])
    if posts:
        for y in ((19.2, 19.58, 19.95) if lod == 0 else (19.58, 19.95)):
            ring(y, 3.0, posts, .022 if y < 19.9 else .034, 'dcdcd6', 4)
    # the glass house: slanting bars, no panes, so that one sees the great lens from every side
    n = (12, 8, 6)[lod]
    for i in range(n):
        for s in ((-1, 1) if lod < 2 else (0,)):
            a, b = tau * i / n, tau * (i + s * .5) / n
            for y0, y1, p, q in ((19.95, 21.05, a, b), (21.05, 22.15, b, a)):
                m.beam((1.72 * cos(p), y0, 1.72 * sin(p)), (1.72 * cos(q), y1, 1.72 * sin(q)), .034, .034, ZINC, 'e2e2dc', sides=4, closed=False)
    ring(22.15, 1.74, (24, 14, 8)[lod], .06, 'e2e2dc', 5)
    ring(21.05, 1.72, (24, 14, 8)[lod], .03, 'e2e2dc', 4)
    m.beam((0, 19.95, 0), (0, 20.35, 0), .55, .42, ZINC, '4a5a50', sides=(14, 8, 6)[lod])
    m.surface([(0, LANTERN + y, 0, r, r) for y, r in ((-.72, .42), (-.62, .62), (-.30, .80), (0, .86), (.30, .80), (.62, .62), (.74, .40))], (20, 12, 8)[lod], LAMP, 'dfe9dc', uv_scale=(4, 1))
    if lod == 0:
        for y in (-.5, -.25, 0, .25, .5):
            ring(LANTERN + y, .88 * (1 - y * y * .55), 20, .022, 'b79a4e', 4)
    m.surface([(0, y, 0, r, r) for y, r in ((22.12, 2.06), (22.30, 2.04), (22.75, 1.72), (23.20, 1.16), (23.50, .56), (23.62, .22), (23.95, .20), (24.05, .30), (24.22, .30), (24.36, .12))], (28, 16, 10)[lod], ZINC, 'b52f25', uv_scale=(6, 1.5))
    m.beam((0, 24.3, 0), (0, 25.7, 0), .025, .010, ZINC, '4c4c4a', sides=4)
    if lod == 0: # the wind vane, a fish
        m.box(.10, 25.05, 0, .62, .13, .015, ZINC, '4c4c4a')
        m.box(-.30, 25.05, 0, .18, .26, .015, ZINC, '4c4c4a')
    # door and windows: they sit on a round wall, so each stands out of it a little
    f = Face(m, '-z', 0, -3.42)
    f.box(0, 1.98, .02, 1.45, 2.5, .5, PLASTER, 'f4f1e9')
    f.box(0, 1.90, .29, 1.02, 2.1, .06, WOOD, 'b3322a')
    for i in range(3):
        f.box(0, .72 - i * .22, .75 + i * .32, 1.9, .22, .9, CONCRETE, 'c9c4b8')
    for y, way, r in ((5.6, '-z', 2.84), (9.8, '+x', 2.56), (13.6, '-z', 2.39), (16.4, '-x', 2.31), (7.2, '+z', 2.72), (12.8, '+z', 2.42)):
        g = Face(m, way, *(dict(zip(('-z', '+z', '+x', '-x'), ((0, -r), (0, r), (r, 0), (-r, 0))))[way]))
        g.box(0, y, -.03, .84, 1.22, .22, PLASTER, 'e6e2d6')
        g.quad(0, y, .09, .54, .90, PANE, '343b40')
    return m


def keeper(lod):
    """Where the keepers lived: long, low, white with a parapet, yellow corners."""
    m = Mesh()
    w, d, e = 13.6, 6.4, 3.5
    ochre = 'd8a43c'
    m.masonry(0, -.7, 0, w + .1, 1.8, d + .1, STONE, 'cfcabf', tile=2.)
    m.masonry(0, e / 2 + .1, 0, w, e + .6, d, PLASTER, 'f4f1e9', tile=2.6)
    m.box(0, e + .42, 0, w + .22, .16, d + .22, PLASTER, ochre)
    m.box(0, e + .53, 0, w - .5, .10, d - .5, SLATE, '666a70')
    for x in (-4.1, 4.1):
        m.masonry(x, e + 1.05, 0, 1.7, 1.2, .8, PLASTER, 'f4f1e9', tile=1.7)
        if lod < 2:
            for q in (-.5, 0, .5):
                m.beam((x + q, e + 1.6, 0), (x + q, e + 2.0, 0), .12, .10, TILE, 'a5613f', sides=(9, 6)[lod], cap=RUBBER)
    f, b = Face(m, '-z', 0, -d / 2), Face(m, '+z', 0, d / 2)
    for u in (-5.2, -2.2, 2.2, 5.2):
        window(f, u, 1.95, .95, 1.45, 'e9e6da', lod, bars=2)
        window(b, u, 1.95, .95, 1.45, 'e9e6da', lod, bars=2)
        if lod < 2:
            for face in (f, b):
                face.box(u, 2.83, .03, 1.35, .24, .09, PLASTER, ochre)
    door(f, 0, 'b3322a', 'e9e6da', lod, half=False, w=1.05, h=2.1)
    for s in (-1, 1):
        for face in (f, b):
            face.box(s * (w / 2 - .16), e / 2 + .1, .02, .36, e + .4, .06, PLASTER, ochre)
        Face(m, '+x' if s > 0 else '-x', s * w / 2, 0).box(0, 2.0, .02, .9, 1.4, .05, WOOD, 'e9e6da')
    return m


def whitewall(lod):
    """One metre of a low whitewashed wall; the game draws it out to its length."""
    m = Mesh()
    m.masonry(0, .32, 0, 1, 1.35, .36, PLASTER, 'efece2', tile=2.6, length=3)
    if lod < 2:
        rows = [[(x, 1.0 + .13 * sin(pi * i / 4), .19 * cos(pi * i / 4)) for x in (-.5, .5)] for i in range(5)]
        sheet(m, rows, PLASTER, 'f3f0e7', flip=True, uv=lambda r, c: (c * 3 / 2.6, r / 8))
    else:
        m.box(0, 1.05, 0, 1, .10, .34, PLASTER, 'f3f0e7')
    return m


# ---------------------------------------------------------------- the harbour
DECK = 2.35 # metres of the pier over still water
def pier(lod):
    """Old granite, 44 m out into the bay (to -Z), a high wall on its left side against the sea, steps, ladders, iron bollards, a small light at its head."""
    m = Mesh()
    long, wide, deep = 44., 6.2, 7.
    granite, wet = 'bdb8ac', '6f7468'
    n = (12, 6, 3)[lod]
    for s in (-1, 1): # leaning walls; dark and green below the tide mark
        rows = [[(s * (wide / 2 + (DECK - y) * .10), y, lerp(3., -long, c / n)) for c in range(n + 1)] for y in (DECK, 1.0, .15, -deep)]
        sheet(m, rows, STONE, lambda r, c: rgb((granite, granite, wet, '3f463c')[r]), tile=2.8, flip=s < 0)
    head = [(cos(pi * i / 8), -sin(pi * i / 8)) for i in range(9)]
    rows = [[(hx * (wide / 2 + (DECK - y) * .10), y, -long + hz * (wide / 2 + (DECK - y) * .10)) for hx, hz in head] for y in (DECK, 1.0, .15, -deep)]
    sheet(m, rows, STONE, lambda r, c: rgb((granite, granite, wet, '3f463c')[r]), tile=2.8, flip=False)
    # the deck
    m.poly([(-wide / 2, DECK, -long), (-wide / 2, DECK, 3.), (wide / 2, DECK, 3.), (wide / 2, DECK, -long)], STONE_FACE, 'a8a396', uv=[(-wide / 5, -long / 2.5), (-wide / 5, .6), (wide / 5, .6), (wide / 5, -long / 2.5)])
    m.poly([(hx * wide / 2, DECK, -long + hz * wide / 2) for hx, hz in head[::1]], STONE_FACE, 'a8a396', uv=[(hx, hz) for hx, hz in head])
    # wall towards the open sea
    m.masonry(-wide / 2 + .45, DECK + .75, -long / 2 + 1.5, .9, 1.5, long + 3, STONE, granite, tile=2.4)
    m.box(-wide / 2 + .45, DECK + 1.56, -long / 2 + 1.5, 1.06, .16, long + 3, STONE_FACE, 'c4bfb2')
    if lod < 2:
        rng = Random(9)
        for i in range(29): # edge stones on the harbour side
            z = 2.2 - i * 1.62
            m.box(wide / 2 - .30, DECK + .035, z, .64, .13, 1.56, STONE_FACE, tint('b4afa2', rng.uniform(.86, 1.1)))
        for z in (-6, -15, -24, -33, -42): # iron bollards
            m.surface([(wide / 2 - .95, y, z, r, r) for y, r in ((DECK, .19), (DECK + .32, .15), (DECK + .44, .16), (DECK + .52, .25), (DECK + .60, .23), (DECK + .65, .12))], (10, 7)[lod], ZINC, IRON)
        for z in (-11, -29): # ladders down to the water
            for s in (-.2, .2):
                m.beam((wide / 2 + .10, DECK + .55, z + s), (wide / 2 + .36, -1.2, z + s), .022, .022, ZINC, '6b4a38', sides=4)
            for i in range(11):
                y = DECK - .1 - i * .32
                m.beam((wide / 2 + .10 + (DECK - y) * .08, y, z - .2), (wide / 2 + .10 + (DECK - y) * .08, y, z + .2), .014, .014, ZINC, '6b4a38', sides=3)
    for i in range((9, 5, 0)[lod]): # steps in the wall
        k = 9 / (9, 5, 1)[lod]
        m.box(wide / 2 + .45, DECK - .2 - i * k * .27, -19.5 - i * k * .34, 1.0, .30 * k, .40 * k, STONE_FACE, tint('a8a396', 1 - i * k * .05))
    # the light at the head
    z = -long - .4
    m.surface([(-1.2, y, z, r, r) for y, r in ((DECK, .62), (DECK + .5, .55), (DECK + 3.0, .42), (DECK + 3.05, .58), (DECK + 3.15, .58))], (14, 9, 6)[lod], PLASTER, 'e8e4d8', uv_scale=(2, 1.5))
    m.surface([(-1.2, y, z, r, r) for y, r in ((DECK + 3.15, .27), (DECK + 3.62, .27))], (12, 8, 5)[lod], RED_LAMP, 'd8402c')
    m.surface([(-1.2, y, z, r, r) for y, r in ((DECK + 3.62, .36), (DECK + 3.85, .10))], (12, 8, 5)[lod], ZINC, 'b52f25')
    if lod == 0:
        rng = Random(4)
        for i in range(26): # a coil of rope and what fishermen leave lying
            a, b = tau * i / 13, tau * (i + 1) / 13
            r, y = .36 - .010 * (i // 13), DECK + .05 + .06 * (i // 13)
            m.beam((1.0 + r * cos(a), y, -9.2 + r * sin(a)), (1.0 + r * cos(b), y, -9.2 + r * sin(b)), .034, .034, KNIT, '8a9a6a', sides=5, closed=False)
        for i in range(5):
            m.box(-1.3 + .04 * (i % 2), DECK + .15 + (i % 3) * .24, -20 - .86 * (i // 3), .52, .22, .78, PAINT, ('d8d4c8', '4f86b0', 'd97b3a')[i % 3])
    return m


def hull(m, long, beam, sheer, draft, cols, lod, *, stern=.72, rake=.10, full=1.0, open_=False, mat=PAINT):
    """A hull from its stern (+Z) to its bow (-Z). cols: rail, side, bottom. Returns half the breadth (at the rail, or at the height y), the height of the rail and where along the boat it is, all at t (0 stern, 1 bow)."""
    n, k = (17, 10, 6)[lod], (8, 6, 4)[lod]
    half = lambda t: beam / 2 * (stern + (1 - stern) * ease(0, .42, t)) * (1 - ease(.50, 1.02, t) ** 1.35) * full + .02
    rail = lambda t: sheer * (1 + .22 * (1 - ease(0, .4, t)) + .62 * ease(.45, 1., t))
    keel = lambda t: -draft * (1 - .55 * ease(.80, 1., t)) * (1 - .22 * (1 - ease(0, .3, t)))
    z = lambda t, v: long / 2 - long * ((1 - rake) * t + rake * ease(.6, 1, t) * (1 - v)) # the stem leans forward
    def point(t, v, s, inset=0.): # v from the rail (0) to the keel (1)
        b, y = max(.012, half(t) - inset), lerp(rail(t), keel(t) + inset, v)
        wide = b * (1 - v ** (2.6 - 1.2 * ease(.55, 1, t))) ** .62
        return s * wide, y, z(t, v)
    levels = [0, .10, .22, .42, .62, .78, .92, 1.][: k] if k == 8 else [0, .12, .34, .60, .84, 1.] if k == 6 else [0, .15, .62, 1.]
    def colour(r, c):
        v = levels[r]
        y = lerp(rail(c / (n - 1)), keel(c / (n - 1)), v)
        return rgb(cols[0] if v < .08 else cols[2] if y < .10 else cols[1])
    for s in (-1, 1):
        rows = [[point(c / (n - 1), v, s) for c in range(n)] for v in levels]
        sheet(m, rows, mat, colour, tile=1.6, flip=s < 0)
        if open_:
            rows = [[point(c / (n - 1) * .985, v, s, .05) for c in range(n)] for v in levels]
            sheet(m, rows, WOOD, '9a7f5c', tile=1.2, flip=s > 0)
        # the rail on top
        if lod < 2:
            pts = [point(c / (n - 1), 0, s) for c in range(n)]
            for a, b in zip(pts, pts[1:]):
                m.beam(a, b, .045, .045, WOOD, cols[0], sides=4, closed=False)
    # the flat stern
    edge = [point(0, v, 1) for v in levels] + [point(0, v, -1) for v in levels[::-1][1:]]
    m.poly(edge[::-1], mat, cols[1], uv=[(q[0], q[1]) for q in edge[::-1]], normals=[(0, 0, 1)] * len(edge))
    if lod < 2: # and its inner side
        m.poly([(q[0], q[1], q[2] - .03) for q in edge], WOOD if open_ else mat, '9a7f5c' if open_ else 'dcd8cc', uv=[(q[0], q[1]) for q in edge], normals=[(0, 0, -1)] * len(edge))
    def down(t, y): # how far the height y lies below the rail, as a share of the whole side
        return min(1., max(0., (rail(t) - y) / (rail(t) - keel(t))))
    return lambda t, y=None: point(t, 0 if y is None else down(t, y), 1)[0], rail, lambda t, y=None: z(t, .15 if y is None else down(t, y))


def deck(m, zof, half, y, t0, t1, col, lod, mat=WOOD):
    n = (12, 7, 4)[lod]
    rows = [[(s * max(.01, half(t, y) - .03), y, zof(t, y)) for s in (-1, 1)] for t in (lerp(t0, t1, i / (n - 1)) for i in range(n))]
    sheet(m, rows, mat, col, tile=1.3, flip=True)


def buoy(m, x, y, z, r, col, lod):
    m.ellipsoid(x, y, z, r, r * 1.12, r, PAINT, col, sides=(10, 7, 5)[lod], rows=(7, 5, 4)[lod])


def fisher(kind, lod):
    """A small wooden fishing boat with a wheelhouse aft, afloat: y = 0 is the water."""
    m = Mesh()
    side, roof, house_ = (('2f6ea8', 'c23227', 'f2efe6'), ('b5322a', '2b4c78', 'f2efe6'), ('2f7d5a', 'e9b53a', 'f4f1e8'))[kind]
    long = (8.8, 9.6, 7.6)[kind]
    beam = long * .335
    half, rail, zof = hull(m, long, beam, .86, .85, ('f2efe6', side, '7a2c22'), lod)
    deck(m, zof, half, .52, .02, .93, '8b8372', lod)
    if lod < 2: # inner side of the bulwark
        for s in (-1, 1):
            n = (12, 7)[lod]
            rows = [[(s * max(.01, half(t, y(t)) - .05), y(t), zof(t, y(t))) for t in (i / (n - 1) * .97 for i in range(n))] for y in (rail, lambda t: .50)]
            sheet(m, rows, PAINT, 'dcd8cc', tile=1.4, flip=s > 0)
    zh = long * .17
    w, d, h = beam * .56, 1.75, 1.85
    m.box(0, .52 + h / 2, zh, w, h, d, PAINT, house_)
    m.box(0, .52 + h + .05, zh - .08, w + .26, .10, d + .36, PAINT, roof)
    for way, x, z, s in (('-z', 0, zh - d / 2, w), ('+x', w / 2, zh, d), ('-x', -w / 2, zh, d), ('+z', 0, zh + d / 2, w)):
        f = Face(m, way, x, z)
        panes = 3 if way == '-z' else 2
        for i in range(panes):
            f.quad((i - (panes - 1) / 2) * s / panes * .92, .52 + h * .70, .012, s / panes * .74, h * .32, GLASS, '39464e')
        if lod == 0:
            f.box(0, .52 + h * .47, .012, s, .06, .03, PAINT, roof)
    # mast, boom, stays
    foot = zh - d / 2 - .25
    m.beam((0, .5, foot), (0, 4.5, foot - .1), .055, .035, WOOD, 'c9a56a', sides=(7, 5, 3)[lod])
    m.beam((0, 1.75, foot - .05), (0, 3.0, -long * .30), .04, .03, WOOD, 'c9a56a', sides=(6, 4, 3)[lod])
    if lod < 2:
        for x, y, z in ((0, rail(.99) + .02, -long * .485), (beam * .42, .95, foot + .3), (-beam * .42, .95, foot + .3), (0, 2.5, zh + d / 2 + .1)):
            m.beam((0, 4.4, foot - .1), (x, y, z), .011, .011, ZINC, '55554f', sides=3, closed=False)
        m.box(0, .72, -long * .16, .62, .42, .50, PAINT, '4d6a5a') # the winch
        m.beam((-.42, .82, -long * .16), (.42, .82, -long * .16), .13, .13, ZINC, '6f6a60', sides=(9, 6)[lod])
        for i, c in enumerate(('e2702c', 'e2702c', 'e8c63a', 'd8402c')):
            buoy(m, beam * (.20 - .13 * i), .72, long * .40 - .1 * (i % 2), .17, c, lod)
        for s in (-1, 1): # old tyres along the side
            for t in (.28, .52):
                x, z = s * (half(t) + .06), zof(t)
                m.beam((x - s * .05, .42, z), (x + s * .07, .42, z), .25, .25, RUBBER, '2b2b2a', sides=(12, 8)[lod])
    if lod == 0:
        for i in range(3): # pots before the winch, the third on top of the two
            turned(m, creel(0), at=((-.24, .24, .03)[i], .53 + (.37 if i == 2 else 0), -long * .235), yaw=(.06, -.05, .30)[i])
        m.beam((.5, .8, foot + 1.0), (.5, .8, foot + 1.12), .27, .27, PAINT, 'e2702c', sides=14) # life ring at the wheelhouse
    return m


def trawler(lod):
    """The boat that is out at sea: like those in the harbour, a third larger, with its net hauled up at the stern and a light at the mast."""
    m = Mesh()
    turned(m, fisher(1, lod), size=1.36)
    m.beam((-1.15, .8, 5.0), (-1.05, 3.5, 5.15), .07, .06, PAINT, 'e9e4d4', sides=(7, 5, 3)[lod])
    m.beam((1.15, .8, 5.0), (1.05, 3.5, 5.15), .07, .06, PAINT, 'e9e4d4', sides=(7, 5, 3)[lod])
    m.beam((-1.15, 3.5, 5.15), (1.15, 3.5, 5.15), .07, .07, PAINT, 'e9e4d4', sides=(7, 5, 3)[lod])
    net = [[(x * (.10 + .55 * sin(pi * v) ** .6) , 3.4 - 2.3 * v, 5.25 + .35 * sin(pi * v)) for x in (-1, -.5, 0, .5, 1)] for v in (0, .15, .35, .6, .85, 1)]
    sheet(m, net, GRILLE, '2f7a78', tile=.6, both=True)
    if lod < 2:
        for i in range(9):
            buoy(m, -1.0 + .25 * i, 1.32 + .05 * sin(i * 2.), 4.95, .12, ('e2702c', 'f0ece0')[i % 2], lod)
    return m


def rowboat(lod, *, up=False):
    """An open boat with two pairs of thwarts; `up`: turned over on trestles for the winter paint."""
    m = Mesh()
    part = Mesh()
    side = 'f0ece0' if not up else '39404a'
    half, rail, zof = hull(part, 4.3, 1.62, .46, .24, ('2f6ea8' if not up else 'c9a56a', side, '8c2f26' if not up else '39404a'), lod, stern=.66, open_=not up)
    if not up:
        for t in (.22, .46, .67):
            part.box(0, .30, zof(t, .28), half(t, .28) * 1.78, .04, .24, WOOD, 'a98d64')
        if lod < 2:
            for s in (-1, 1):
                part.beam((s * .16, .345, -1.15), (s * .27, .345, 1.05), .024, .020, WOOD, 'c9ab78', sides=5)
                part.box(s * .285, .345, 1.32, .15, .02, .56, WOOD, 'c9ab78')
        turned(m, part)
    else:
        turned(m, part, roll=pi, at=(0, .98, 0))
        for z in (-1.1, 1.2):
            m.box(0, .22, z, 1.5, .10, .12, WOOD, '7d6d56')
            for s in (-1, 1):
                m.box(s * .6, .06, z, .10, .55, .10, WOOD, '7d6d56')
    return m


def sailer(lod):
    """An old working boat of this coast: black hull, three sails as red as rust."""
    m = Mesh()
    long, beam = 11.5, 3.5
    half, rail, zof = hull(m, long, beam, 1.05, 1.0, ('6a5a44', '1d1d1e', '1d1d1e'), lod, stern=.60)
    deck(m, zof, half, .72, .03, .95, '9a8a6c', lod)
    wood = 'b08d58'
    sides = (8, 5, 3)[lod]
    m.beam((0, .5, -1.0), (0, 10.6, -.6), .12, .07, WOOD, wood, sides=sides)
    m.beam((0, 1.75, -.85), (0, 2.05, 6.9), .075, .05, WOOD, wood, sides=sides)
    m.beam((0, 7.0, -.75), (0, 10.6, 3.9), .065, .04, WOOD, wood, sides=sides)
    m.beam((0, 1.45, -4.2), (0, 2.0, -8.9), .085, .05, WOOD, wood, sides=sides)
    n = (9, 6, 4)[lod]
    red = '8e3f2a'
    def sail(a, b, c, d, belly): # a, b: the upper corners (front, back), c, d: the lower ones
        rows = []
        for i in range(n):
            v = i / (n - 1)
            row = []
            for j in range(n):
                u = j / (n - 1)
                p = [lerp(lerp(a[q], b[q], u), lerp(c[q], d[q], u), v) for q in range(3)]
                p[0] += belly * sin(pi * min(1, u * 1.15 if u < .87 else 1)) ** .8 * sin(pi * lerp(.12, .92, v))
                row.append(tuple(p))
            rows.append(row)
        sheet(m, rows, CANVAS, lambda r, c: tint(red, .90 + .13 * ((r * 3 + c * 2) % 4) / 3), tile=1.4, both=True)
    sail((0, 7.0, -.62), (0, 10.4, 3.7), (0, 1.95, -.72), (0, 2.2, 6.6), .85)
    sail((0, 9.0, -.75), (0, 8.9, -.70), (0, 1.75, -5.2), (0, 1.9, -1.4), .55)
    sail((0, 9.6, -.80), (0, 9.5, -.78), (0, 2.1, -8.6), (0, 2.0, -5.0), .45)
    if lod < 2:
        for x, y, z in ((0, 2.0, -8.8), (beam * .46, 1.1, .2), (-beam * .46, 1.1, .2)):
            m.beam((0, 10.2, -.6), (x, y, z), .014, .014, BARK, '4a4238', sides=3, closed=False)
    return m


def creel(lod):
    """A pot for lobsters: a flat bottom of slats, hoops, a dark net."""
    m = Mesh()
    w, h, l = .42, .36, .70
    m.box(0, .025, 0, w + .04, .05, l, WOOD, '8a7656')
    if lod == 2:
        m.box(0, h / 2, 0, w * .86, h * .9, l * .94, GRILLE, '3f5a4e')
        return m
    k = (7, 5)[lod]
    rows = [[(-cos(pi * i / (k - 1)) * w / 2, .05 + (h - .05) * sin(pi * i / (k - 1)) ** .7, z) for i in range(k)] for z in (-l / 2, l / 2)]
    sheet(m, rows, GRILLE, '46665a', tile=.42)
    for z, order in ((-l / 2, 1), (l / 2, -1)):
        m.poly([(-cos(pi * i / (k - 1)) * w / 2, .05 + (h - .05) * sin(pi * i / (k - 1)) ** .7, z) for i in range(k)][::order], GRILLE, '38544a')
    if lod == 0:
        for z in (-l / 2, 0, l / 2):
            pts = [(-cos(pi * i / 8) * (w / 2 + .012), .05 + (h - .03) * sin(pi * i / 8) ** .7, z) for i in range(9)]
            for a, b in zip(pts, pts[1:]):
                m.beam(a, b, .013, .013, RUBBER, '22282a', sides=3, closed=False)
    return m


def creels(kind, lod):
    """A stack of them beside the road, with ropes and floats."""
    m = Mesh()
    rng = Random(31 + kind)
    rows = ((5, 4, 3), (4, 4, 2, 1))[kind]
    for r, n in enumerate(rows):
        for i in range(n):
            for deep in ((0, 1) if kind == 0 and r < 2 else (0,)):
                turned(m, creel(max(lod, 1) if lod or (r + i) % 2 else 0), at=((i - (n - 1) / 2) * .50 + rng.uniform(-.04, .04), r * .37, deep * .76 + rng.uniform(-.05, .05)), yaw=rng.uniform(-.10, .10))
    if lod < 2:
        for i, c in enumerate(('e2702c', 'e8c63a', 'e2702c', 'd8402c', 'f0ece0')):
            buoy(m, -1.5 + .27 * i + rng.uniform(-.05, .05), .16 + (.24 if i == 2 else 0), -.55 + rng.uniform(-.12, .12), .16, c, lod)
    if lod == 0:
        for i in range(39):
            a, b = tau * i / 13, tau * (i + 1) / 13
            r, y = .30 - .012 * (i // 13), .04 + .05 * (i // 13)
            m.beam((1.55 + r * cos(a), y, -.4 + r * sin(a)), (1.55 + r * cos(b), y, -.4 + r * sin(b)), .030, .030, KNIT, '5f8fb0', sides=5, closed=False)
    return m


# ---------------------------------------------------------------- old things
def standing(kind, lod):
    """A stone that somebody put up four thousand years ago."""
    m = Mesh()
    rng = Random(501 + kind * 17)
    h, w, d = ((2.9, .62, .36), (2.2, .74, .34), (3.5, .56, .42), (1.5, .80, .46))[kind]
    n = (9, 6, 4)[lod]
    lean = rng.uniform(-.07, .07)
    rings = [(lerp(-.7, h, i / (n - 1)), lean * i / (n - 1) * h, .02 * i, w * lerp(1.0, .62, (i / (n - 1)) ** 1.8) * rng.uniform(.95, 1.05), d * lerp(1.0, .72, i / (n - 1))) for i in range(n)]
    stone(m, rng, rings, (13, 9, 6)[lod], '9d9c94', rough=.11, tile=1.2, lichen=18 if lod == 0 else 0)
    return m


def wreck(lod):
    """A trawler that ran aground in some winter long ago; everybody walked home. Only rust and birds have lived in it since."""
    m, part = Mesh(), Mesh()
    rng = Random(88)
    long, beam = 27., 6.8
    spots = [[rng.random() for _ in range(40)] for _ in range(12)]
    half, rail, zof = hull(part, long, beam, 2.7, 2.2, ('7d4a30', '7c452c', '5d3524'), lod, stern=.66, mat=ZINC)
    p, n_, t, c, ix = part.groups[0]
    for i in range(0, len(c), 4): # rust runs in patches, a little of its old blue is left
        x, y, z = p[i // 4 * 3: i // 4 * 3 + 3]
        s = spots[int(y * 1.7 + 6) % 12][int(z * 1.3 + 20) % 40]
        f = .62 + .62 * s
        blue = s > .72 and .8 < y < 2.6
        own = (.045, .10, .16) if blue else (c[i] / 255, c[i + 1] / 255, c[i + 2] / 255)
        for q in range(3):
            c[i + q] = max(0, min(255, round(255 * own[q] * f)))
    deck(part, zof, half, 1.7, .03, .93, '6a4734', lod, ZINC)
    zh = long * .20
    for y, w, h, d in ((1.7, 4.2, 2.5, 5.6), (4.2, 3.4, 2.2, 3.6)):
        part.box(0, y + h / 2, zh, w, h, d, ZINC, 'a89a86')
        for way, x, z, s in (('-z', 0, zh - d / 2, w), ('+x', w / 2, zh, d), ('-x', -w / 2, zh, d), ('+z', 0, zh + d / 2, w)):
            f = Face(part, way, x, z)
            for i in range(3):
                f.quad((i - 1) * s * .29, y + h * .62, .02, s * .17, h * .30, RUBBER, '1b1a19') # no glass left
            if lod < 2:
                for i in range(5):
                    f.quad(rng.uniform(-.45, .45) * s, y + h * rng.uniform(.10, .35), .015, .16 + .3 * rng.random(), h * rng.uniform(.3, .7), ZINC, '7d4a30')
        part.box(0, y + h + .06, zh, w + .4, .12, d + .4, ZINC, '7d4a30')
    part.beam((0, 6.4, zh + .6), (0, 11.2, zh + .9), .13, .08, ZINC, '7d4a30', sides=(8, 5, 4)[lod])
    part.beam((0, 1.7, -long * .22), (.3, 8.8, -long * .20), .15, .09, ZINC, '7d4a30', sides=(8, 5, 4)[lod])
    part.beam((.05, 3.2, -long * .215), (2.4, 6.2, -long * .02), .09, .06, ZINC, '6b3d28', sides=(7, 5, 3)[lod])
    part.surface([(0, y, zh + 2.3, r, r) for y, r in ((4.2, .62), (6.6, .55), (6.75, .66), (7.0, .66))], (14, 9, 6)[lod], ZINC, '7d4a30')
    if lod < 2:
        for a, b in (((.3, 8.7, -long * .20), (0, 3.6, -long * .475)), ((.3, 8.7, -long * .20), (0, 6.4, zh - 1.6)), ((0, 11., zh + .9), (0, 3.0, long * .47))):
            part.beam(a, b, .025, .025, ZINC, '4c3a2e', sides=3, closed=False)
        k = 16
        for s in (-1, 1): # what is left of the railing
            for i in range(k):
                q = .06 + .86 * i / k
                if rng.random() < .3:
                    continue
                x, y, z = s * half(q) * .97, rail(q), zof(q)
                part.beam((x, y, z), (x + rng.uniform(-.12, .12), y + .95, z), .03, .03, ZINC, '6b3d28', sides=4)
    turned(m, part, roll=.30, pitch=-.055, at=(0, 1.1, 0))
    return m


def bench(lod):
    """Two planks on two stones, looking out to sea."""
    m = Mesh()
    for x in (-.72, .72):
        m.box(x, .12, 0, .24, .60, .42, STONE_FACE, 'a8a49a')
    for z in (-.12, .12):
        m.box(0, .45, z, 1.95, .065, .21, WOOD, 'a08a66')
    for x in (-.72, .72):
        m.box(x, .72, .26, .09, .60, .08, WOOD, '927c5a')
    m.box(0, .84, .22, 1.95, .20, .045, WOOD, 'a08a66')
    return m


def whale(lod):
    """A humpback, thirteen metres, lying straight along z with its head at -z; the game bends it. Dark above, pale and pleated below."""
    m = Mesh()
    k = (26, 16, 10)[lod]
    # z, middle, half width, height above and below the middle
    line = [(6.35, .02, .10, .17, .17), (5.6, .02, .20, .34, .32), (4.6, .0, .42, .55, .50), (3.4, -.04, .74, .80, .76), (2.0, -.08, 1.08, 1.02, 1.02), (.6, -.10, 1.34, 1.18, 1.26), (-.8, -.10, 1.47, 1.22, 1.42), (-2.0, -.12, 1.46, 1.16, 1.48),
            (-3.1, -.16, 1.34, 1.02, 1.36), (-4.1, -.22, 1.12, .86, 1.10), (-5.0, -.30, .86, .60, .80), (-5.7, -.36, .58, .36, .50), (-6.15, -.40, .30, .18, .24), (-6.35, -.42, .02, .02, .02)]
    if lod:
        line = [q for i, q in enumerate(line) if i in (0, 2, 3, 4, 6, 8, 10, 12, 13)]
    if lod == 0: # rounder: one ring more between any two
        line = [q for a, b in zip(line, line[1:]) for q in (a, tuple((u + v) / 2 for u, v in zip(a, b)))] + [line[-1]]
    rows, back, belly, pleat = [], rgb('15191d'), rgb('a9aaa2'), rgb('5a5f62')
    for z, y, w, up, down in line:
        rows.append([(w * cos(tau * i / k), y + (up if sin(tau * i / k) > 0 else down) * sin(tau * i / k), z) for i in range(k + 1)])
    def skin(r, c):
        a, z = sin(tau * (c % k) / k), line[r][0]
        pale = ease(-.52, -.80, a) * ease(3.2, .6, z)
        low = pleat if lod == 0 and c % 2 and z < .4 else belly
        freckle = 1 + .10 * sin(z * 5.1 + c * 2.3)
        return tuple(min(1., lerp(u, v, pale) * freckle) for u, v in zip(back, low))
    sheet(m, rows, PAINT, skin, tile=3., loop=True)
    m.ellipsoid(0, .57, -4.2, .22, .12, .36, PAINT, '191e22', sides=(8, 6, 4)[lod], rows=(5, 4, 3)[lod]) # the two blowholes on their ridge
    # the small fin on its hump
    fin = [[(0, .92, 2.9), (0, 1.02, 2.5), (0, 1.00, 1.7)], [(0, 1.20, 2.95), (0, 1.28, 2.75), (0, 1.12, 2.0)], [(0, 1.40, 3.12), (0, 1.41, 3.05), (0, 1.38, 2.9)]]
    sheet(m, fin, PAINT, '15191d', both=True)
    # flippers, a third as long as the whale, knobbly along the front, white underneath
    n = (9, 6, 4)[lod]
    for s in (-1, 1):
        top = []
        for i in range(n):
            f = i / (n - 1)
            x, z, y, chord = s * (1.15 + 3.0 * f), -2.7 + 2.1 * f ** 1.5, -.62 - .95 * f, .92 * (1 - .72 * f ** 1.6) + (.05 * (i % 2) if lod == 0 else 0)
            top.append([(x, y, z - chord * .5), (x, y + .10 * (1 - f), z), (x, y, z + chord * .5)])
        sheet(m, top, PAINT, '15191d', flip=s > 0)
        sheet(m, [[(a, b - .07, c) for a, b, c in row] for row in top], PAINT, 'c6c7be', flip=s < 0)
        # one half of the tail: broad, with a scalloped hind edge and a notch in the middle
        tail = []
        for i in range(n):
            f = i / (n - 1)
            fore, hind = 5.75 + 1.25 * f ** 1.25, 7.02 + .34 * sin(pi * min(1, f * 1.25)) - .10 * f + (.05 * (i % 2) if lod == 0 else 0)
            hind = max(hind - .32 * (1 - ease(0, .16, f)), fore + .03)
            tail.append([(s * 2.25 * f, .02 + .10 * f * f, fore), (s * 2.25 * f, .10 * (1 - f) + .03 + .10 * f * f, lerp(fore, hind, .4)), (s * 2.25 * f, .02 + .10 * f * f, hind)])
        sheet(m, tail, PAINT, '272d33', flip=s > 0)
        sheet(m, [[(a, b - .05 - .06 * (c_ == 1), c) for c_, (a, b, c) in enumerate(row)] for row in tail], PAINT, lambda r, c: rgb('d2d3ca') if 0 < r < n - 1 and c < 2 else rgb('4a4f53'), flip=s < 0)
        if lod == 0:
            m.ellipsoid(s * .97, -.42, -4.35, .05, .07, .09, PAINT, '0c0d0f', sides=6, rows=4)
    return m


def models():
    kinds = {
        'cabin': lambda q: cottage(0, q), 'barn': barn, 'cottage1': lambda q: cottage(1, q), 'cottage2': lambda q: cottage(2, q),
        'quayhouse0': lambda q: quayhouse(0, q), 'quayhouse1': lambda q: quayhouse(1, q), 'quayhouse2': lambda q: quayhouse(2, q),
        'lighthouse': tower, 'keeper': keeper, 'whitewall': whitewall, 'pier': pier,
        'fisher0': lambda q: fisher(0, q), 'fisher1': lambda q: fisher(1, q), 'fisher2': lambda q: fisher(2, q),
        'rowboat': rowboat, 'upturned': lambda q: rowboat(q, up=True), 'sailer': sailer, 'creels0': lambda q: creels(0, q), 'creels1': lambda q: creels(1, q),
        'standing0': lambda q: standing(0, q), 'standing1': lambda q: standing(1, q), 'standing2': lambda q: standing(2, q), 'standing3': lambda q: standing(3, q),
        'wreck': wreck, 'bench': bench, 'whale': whale, 'trawler': lambda q: trawler(q),
    }
    made = {}
    for name, build in kinds.items():
        for lod in range(3):
            made[f'{name}/{lod}'] = build(lod)
        print(f'{name:12s}', *(made[f'{name}/{lod}'].count() for lod in range(3)))
    return made


if __name__ == '__main__':
    made, out = models(), Path(__file__).resolve().parents[2] / 'assets' / 'props'
    common, afloat = ('cabin', 'barn'), ('sailer', 'trawler', 'whale')
    for file, wanted in (('homes-coast', lambda q: q in common), ('sea', lambda q: q in afloat), ('coast', lambda q: q not in common + afloat)):
        save_glb(out / f'{file}.glb', {name: m for name, m in made.items() if wanted(name.split('/')[0])})
