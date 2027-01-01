"""
Builds everything people made on the coast: cottages, harbour, boats, lighthouse, creels, stones, the old wreck.

    PYTHONDONTWRITEBYTECODE=1 python3 art/place_coast/props.py

Writes assets/props/homes-coast.glb (cabin and barn, which every place has), sea.glb (what swims far out, drawn by src/gfx/sea/afloat.ts) and coast.glb (the rest), three levels of each. Game axes (Y up, the front looks to -Z), metres, colours and pictures of art/props.
"""
from pathlib import Path
from random import Random
import sys
sys.dont_write_bytecode = True
from shapes import *
from mesh import save_glb

WHITE, CREAM, TAR = 'f1eee4', 'e9dfc6', '3a3936'
SLATES, THATCH, IRON, RUST, ROPE = '5c626b', '94805a', '3b3f42', '8a4028', 'a08d66'


# ---------------------------------------------------------------- houses
class House(Mesh):
    """Windows and doors mark their holes as they go in. Fill the plaster between them last."""
    def __init__(self, lod):
        super().__init__()
        self.lod, self.walls = lod, []

    def finish(self):
        for f in self.walls:
            f.fill()
        return self


class Wall(Face):
    def __init__(self, m, way, x, z, width, eave, colour, *, peak=None, bottom=.1, mat=PLASTER, tile=2.65):
        super().__init__(m, way, x, z)
        self.width, self.eave, self.peak, self.bottom = width, eave, peak, bottom
        self.colour, self.mat, self.tile = colour, mat, tile
        self.holes = []
        m.walls.append(self)

    def cut(self, u, y, w, h):
        if self.m.lod < 2:
            self.holes.append((u - w / 2, u + w / 2, y - h / 2, y + h / 2))

    def fill(self):
        """One continuous set of courses across the face, even where neighbours paint different colours."""
        a, e, top = self.width / 2, self.eave, self.peak or self.eave
        tones = self.colour if isinstance(self.colour, list) else [self.colour]
        levels = {self.bottom, e, top}
        weathering = min(.55, a * .38)
        for l, r, low, high in self.holes:
            assert self.bottom <= low < high <= top and -a <= l < r <= a
            levels.update((low, high))
            weathering = min(weathering, l + a, a - r)
        if self.m.lod < 2:
            levels.update((.62, e - .42))
        levels = sorted(y for y in levels if self.bottom <= y <= top)
        for i, col in enumerate(tones):
            left, right = (lerp(-a, a, j / len(tones)) for j in (i, i + 1))
            points, colours, uv, faces, used = [], [], [], [], {}

            def corner(u, y):
                key = u, y
                if key not in used:
                    used[key] = len(points)
                    points.append(self.at(u, y, 0))
                    uv.append(((u + self.z * .37) / self.tile, -y / self.tile))
                    # Splash at the foot, rain at the corners, shade under the gutter.
                    shade = 1 - .22 * ease(.7, .08, y)
                    if not self.peak:
                        shade -= .15 * ease(e - .40, e, y)
                    if self.m.lod == 0 and abs(u) == a:
                        shade -= .14 * (.65 + .35 * sin(u + y)) * ease(e, e - .42, y)
                    colours.append(tint(col, shade if self.m.lod < 2 else .93))
                return used[key]

            for low, high in zip(levels, levels[1:]):
                if high - low < 1e-6:
                    continue
                holes = [(l, r) for l, r, y0, y1 in self.holes if y0 < high and y1 > low]
                # Stop the damp at the corners bleeding across courses without a window in them.
                if self.m.lod == 0 and high <= e:
                    edge = a - weathering
                    holes.extend([(-edge, -edge), (edge, edge)])
                # The two sloping sides of a gable meet at one vertex.
                b, t = (a if y <= e else a * (top - y) / (top - e) for y in (low, high))
                start = left
                for l, r in sorted(holes) + [(right, right)]:
                    end = min(right, l)
                    if end > start + 1e-6:
                        p = corner(max(-b, start), low), corner(max(-t, start), high)
                        q = corner(min(t, end), high), corner(min(b, end), low)
                        if p[1] != q[0]:
                            faces.append((*p, q[0]))
                        faces.append((p[0], *q))
                    start = max(start, r)
            self.m.poly(points, self.mat, colours, uv=uv, normals=[(self.n[0], 0, self.n[1])] * len(points), faces=faces)


def walls(m, w, d, e, h, col, *, mat=PLASTER, tile=2.65, base=TAR, front=None, footing=1.3):
    """The foundations go down into the slope. Tar keeps the spray out of the limewash."""
    m.masonry(0, (.14 - footing) / 2, 0, w + .07, footing + .14, d + .07, PLASTER if base else STONE, base or '8b8474', tile=1.8)
    return (Wall(m, '-z', 0, -d / 2, w, e, front or col, mat=mat, tile=tile),
            Wall(m, '+z', 0, d / 2, w, e, col, mat=mat, tile=tile),
            Wall(m, '-x', -w / 2, 0, d, e, col, peak=h, mat=mat, tile=tile),
            Wall(m, '+x', w / 2, 0, d, e, col, peak=h, mat=mat, tile=tile))


def rim(f, u, y, w, h, out, step, back, mat, col, light=1.):
    """Four strips from the outside edge to the inside. Darker at the back of a reveal."""
    pts = [(-1, -1), (-1, 1), (1, 1), (1, -1)]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]):
        ps = [f.at(u + x * (w / 2 - inset), y + v * (h / 2 - inset), z)
              for x, v, inset, z in ((x0, y0, 0, out), (x1, y1, 0, out), (x1, y1, step, back), (x0, y0, step, back))]
        length = h if x0 == x1 else w
        span = max(step, abs(out - back))
        f.m.poly(ps, mat, [col, col, tint(col, light), tint(col, light)], uv=[(0, 0), (length, 0), (length, span), (0, span)])


def recess(f, u, y, w, h, lod, *, depth=.15, casing=WHITE, edge=.10):
    """The outward splay admits a little more daylight. At a distance keep just the light border."""
    if lod == 2:
        f.quad(u, y, .012, w + edge * 2, h + edge * 2, PLASTER, casing)
        return .028
    f.cut(u, y, w + .06, h + .06)
    rim(f, u, y, w + edge * 2, h + edge * 2, .002, edge - .03, .032, PLASTER, casing)
    rim(f, u, y, w + .06, h + .06, .032, .03, -depth, CONCRETE, casing, .50)
    return -depth


def window(f, u, y, w, h, trim, lod, *, bars=2, casing=WHITE, depth=.15):
    z = recess(f, u, y, w, h, lod, depth=depth, casing=casing)
    if lod == 2:
        f.quad(u, y, z, w - .08, h - .08, PANE, '343b40')
        return
    if lod == 0:
        rim(f, u, y, w, h, z, .064, z - .025, WOOD, trim, .76)
    else:
        f.quad(u, y, z, w, h, WOOD, trim)
        z += .04
    f.quad(u, y, z - .025, w - .128, h - .128, PANE, '343b40')
    f.quad(u, y, z, .038, h - .11, WOOD, trim)
    for i in range(1, bars):
        at = y - h / 2 + h * i / bars
        if lod == 0:
            f.box(u, at, z, w - .105, .046, .05, WOOD, trim)
        else:
            f.quad(u, at, z + .004, w - .11, .046, WOOD, trim)
    if lod == 0:
        # The gables often face a neighbour across a gap of only a few inches.
        reach = .165 if f.u[0] else .048
        f.box(u, y - h / 2 - .065, (reach - depth) / 2, w + .28, .10, reach + depth, STONE_FACE, 'd6d1c4')
    else:
        f.quad(u, y - h / 2 - .065, .048, w + .28, .10, STONE_FACE, 'd6d1c4')


def panel(f, u, y, z, w, h, col, mat=WOOD_RED):
    rim(f, u, y, w, h, z, .052, z + .023, mat, tint(col, .64), 1.42)
    f.quad(u, y, z + .023, w - .104, h - .104, mat, col, ((0, .3), (h, .3), (h, w), (0, w)))


def door(f, u, col, trim, lod, *, half=True, w=.94, h=1.98, foot=.17, slope=False):
    y = foot + h / 2
    z = recess(f, u, y, w, h, lod, depth=.205, casing=trim, edge=.13)
    f.quad(u, y, z, w, h, WOOD_RED, col, ((0, 0), (1.6, 0), (1.6, .9), (0, .9)))
    if lod == 2:
        return
    if slope:
        # On the hillside a second tread emerges below the sill. Its foot is buried.
        f.box(u, foot - .095, -.005, w + .42, .19, .49, STONE_FACE, 'b9b4a8')
        f.box(u, foot - .64, .20, w + .42, .90, .56, STONE_FACE, 'a09a8f')
    else:
        f.box(u, foot - .14, .115, w + .42, .28, .73, STONE_FACE, 'b9b4a8')
    if half: # half-door: the upper leaf stands on the lower one
        f.box(u, foot + h * .53, z + .026, w, .075, .063, WOOD, tint(col, .84))
        if lod == 0:
            for i in range(1, 6):
                f.quad(u - w / 2 + w * i / 6, y, z + .005, .011, h, WOOD_RED, tint(col, .50))
            for v in (.10, .46, .60, .93):
                f.quad(u - w * .37, foot + h * v, z + .012, .22, .04, ZINC, IRON)
    elif lod == 0:
        for s in (-1, 1):
            for offset, size in ((.264, .38), (.733, .42)):
                panel(f, u + s * w * .219, foot + offset * h, z + .005, .354 * w, h * size, col)
        f.box(u, y, z + .025, .29, .081, .043, ALLOY, 'c7a357')
        f.quad(u, y, z + .05, .235, .022, WOOD, '2a2524')
    if lod == 0:
        f.box(u + w * .387, y - .064, z + .04, .051, .155, .075, ALLOY, 'd3b576')


def hood(f, u, y, w, lod, trim=WHITE):
    """A slate drip roof carried on two wooden brackets."""
    f.box(u, y, .10, w, .082, .38, SLATE, SLATES)
    if lod == 0:
        f.box(u, y - .057, .245, w - .06, .065, .075, WOOD, trim)
        for s in (-1, 1):
            at = u + s * (w / 2 - .15)
            f.m.beam(f.at(at, y - .30, .02), f.at(at, y - .084, .26), .048, .044, WOOD, trim, sides=4, closed=False)


def shutters(f, u, y, w, h, col, lod):
    for s in (-1, 1):
        at = u + s * (.73 * w + .13)
        if lod:
            f.quad(at, y, .05, w * .43, h, WOOD_RED, col)
        else:
            f.box(at, y, .043, w * .43, h, .08, WOOD_RED, col)
            for v in (-.235, .235):
                panel(f, at, y + v * h, .09, w * .36, .424 * h, col)
            for v in (-.32, .32):
                f.quad(at - s * w * .16, y + v * h, .119, .105, .028, ZINC, IRON)


def pot(m, x, top, z, lod):
    """The mouth of the pot is where the game's smoke starts."""
    m.beam((x, top - .36, z), (x, top, z), .115, .095, TILE, 'a5613f', sides=(8, 6, 3)[lod], cap=RUBBER, closed=lod == 1)
    if lod == 0:
        m.beam((x, top - .07, z), (x, top - .006, z), .121, .121, TILE, 'ae704d', sides=8)
        m.poly([(x + .086 * cos(tau * j / 8), top, z - .086 * sin(tau * j / 8)) for j in range(8)], RUBBER, '201c19')


def chimney(m, x, z, foot, top, lod, col=WHITE):
    m.masonry(x, (foot + top) / 2, z, .62, top - foot, .92, PLASTER, col, tile=1.7)
    m.box(x, top + .05, z, .74, .11, 1.04, CONCRETE, 'bdb8ab')
    if lod == 0:
        m.box(x, top - .097, z, .69, .10, .99, STONE_FACE, tint(col, .83))
        m.box(x, foot + .58, z, .68, .22, .98, ZINC, '676b70')
    for s in (-.22, .22):
        pot(m, x, top + .44, z + s, lod)


def drain(f, u, e, over, lod):
    """Gutter shoe, iron collars and the bend under the eave."""
    if lod == 0:
        path = [(e, over + .055), (e - .30, .095), (.30, .095), (.17, .175)]
        for (a, b), (c, d) in zip(path, path[1:]):
            f.m.beam(f.at(u, a, b), f.at(u, c, d), .045, .045, ZINC, IRON, sides=7, closed=False)
        for at in (e - .36, e * .48, .35):
            f.box(u, at, .075, .13, .065, .15, ZINC, '56585a')
    elif lod == 1:
        f.quad(u, e * .5, .076, .092, e - .35, ZINC, IRON)


def slates(m, w, d, e, h, lod, over=.16, col=SLATES, mat=SLATE, *, verge=(PLASTER, 'dedacd')):
    """Two straight slopes, with darker courses by the eaves and a raised verge at each gable."""
    x, z = w / 2 + .03, d / 2 + over
    low = e - over * (h - e) / (d / 2)
    long = ((h + .10 - low) ** 2 + z * z) ** .5
    for s in (-1, 1):
        n = 8 if lod == 0 else 2 if lod == 1 else 1
        steps = (0, .19, 1.) if lod < 2 else (0, 1.)
        rows = [[(lerp(-x, x, c / n), lerp(low, h + .10, q), s * z * (1 - q)) for c in range(n + 1)] for q in steps]
        sheet(m, rows, mat, lambda r, c: tint(col, (.80 if not r else 1.) + .07 * sin(c * 3.72 + s)),
              flip=s > 0, uv=lambda r, c: (c * w / n / 2.1, (1 - steps[r]) * long / 2.1))
        ps = [(-x, low - .11, s * z), (-x, low, s * z), (x, low, s * z), (x, low - .11, s * z)]
        m.patch(ps if s < 0 else ps[::-1], WOOD, '8f8a7d')
        ps = [(-x, low - .11, s * z), (x, low - .11, s * z), (x, e - .11, s * d / 2), (-x, e - .11, s * d / 2)]
        m.patch(ps if s < 0 else ps[::-1], WOOD, '7c776c')
        if lod < 2:
            r = .055 if lod == 0 else .053
            m.beam((-x, low - .06, s * (z + .055)), (x, low - .06, s * (z + .055)), r, r, ZINC, IRON, sides=(7, 4)[lod])
            drain(Face(m, '-z' if s < 0 else '+z', 0, s * d / 2), -s * (x - .39), low - .07, over, lod)
    cap = (ZINC, '925142') if mat == ZINC else (TILE, '80584a')
    m.beam((-x, h + .11, 0), (x, h + .11, 0), .085, .085, *cap, sides=(8, 6, 4)[lod], repeat=w / 2.1)
    for side in (-1, 1):
        gable = Face(m, '+x' if side > 0 else '-x', side * x, 0)
        for s in (-1, 1):
            edge = [(s * z, low - .13), (s * z, low), (0, h + .10), (0, h - .03)]
            surface = (WOOD, '817c72') if lod < 2 else verge
            gable.shape(edge if s < 0 else edge[::-1], 0, *surface, 1.7)
            if lod < 2:
                a, b = (side * (w / 2 - .06), low + .10, s * (z - .02)), (side * (w / 2 - .06), h + .20, 0)
                m.beam(a, b, .11, .11, *verge, sides=4, repeat=long / 2.1)


def thatch(m, w, d, e, h, lod):
    """a thick rounded cover of straw, tied down with ropes against the wind"""
    x, n, k = w / 2 + .16, (13, 9, 5)[lod], (9, 5, 3)[lod]
    rng = Random(77)
    def curve(t): # t from one eave over the ridge to the other
        a = abs(t)
        return lerp(h + .30, e - .12, a ** 1.22), t * (d / 2 + .34)
    rows = []
    for i in range(n):
        t = 1 - 2 * i / (n - 1)
        y, z = curve(t)
        rows.append([(lerp(-x, x, c / (k - 1)), y + (rng.uniform(-.025, .025) if 0 < c < k - 1 and 0 < i < n - 1 else 0), z) for c in range(k)])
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
        steps = n - 1
        for i in range(12): # ropes over the ridge, each tied to a stone under the eaves
            at = lerp(-x + .35, x - .35, i / 11)
            path = [(at, y + .032, z) for y, z in (curve(1 - 2 * j / steps) for j in range(n))]
            for a, b in zip(path, path[1:]):
                m.beam(a, b, .014, .014, BARK, ROPE, sides=3, closed=False)
            for y, z in (path[0][1:], path[-1][1:]):
                m.beam((at, y - .02, z * 1.005), (at, y - .42, z * 1.005), .012, .012, BARK, ROPE, sides=3, closed=False)
                m.ellipsoid(at, y - .46, z * 1.005, .085, .065, .06, STONE_FACE, '9a968c', sides=5, rows=3)
        for t in (-5/6, -.5, 0, .5, 5/6):
            y, z = curve(t)
            m.beam((-x, y + .042, z), (x, y + .042, z), .013, .013, KNIT, ROPE, sides=3, closed=False)


def flowers(f, u, y, out, w, lod, colour):
    """Geraniums break over the rim. Keep the mound of leaves and a wash of colour from across the street."""
    if lod == 2:
        return
    if lod:
        f.quad(u, y + .05, out + .104, w * 1.02, .19, KNIT, '45632c')
        f.quad(u, y + .115, out + .12, w * .84, .095, KNIT, colour)
        return
    x, _, z = f.at(u, y, out)
    f.m.ellipsoid(x, y + .05, z, w * .54, .125, .14, KNIT, '45632c', sides=8, rows=3)
    rng = Random(round((u + 17 * y) * 211))
    for i in range(round(20 * w)):
        t = rng.uniform(-.52, .52)
        at = u + w * t
        v = y + rng.uniform(-.045, .18) - .14 * abs(t)
        r = rng.uniform(.05, .115)
        base = f.at(at, v, out + .055)
        tip = f.at(at + r * t, v - 1.35 * r, out + .172)
        for s in (1, -1):
            edge = f.at(at + s * r, v - .3 * r, out + .14)
            f.m.poly([base, edge, tip][::s], KNIT, tint('648039', rng.uniform(.66, 1.12)))
    for i in range(round(11 * w)):
        t = rng.uniform(-.47, .47)
        size = rng.uniform(.032, .067)
        at, v = u + w * t, y + rng.uniform(.12, .26) - .14 * abs(t)
        points = [f.at(at + size * cos(q * tau / 6), v - size * sin(q * tau / 6), out + .146 + .021 * (q % 2)) for q in range(6)]
        f.m.poly(points, KNIT, [tint(colour, rng.uniform(.78, 1.14)) for q in points])


def windowbox(f, u, y, w, lod, colour, wood='826144'):
    if lod < 2:
        f.box(u, y - .12, .17, w, .20, .26, WOOD_RED, wood)
        if lod == 0:
            f.box(u, y - .045, .17, w + .035, .055, .30, WOOD, tint(wood, 1.24))
            for s in (-1, 1):
                f.box(u + w * .34 * s, y - .24, .117, .06, .065, .26, ZINC, IRON)
        flowers(f, u, y, .22, w, lod, colour)


def life_ring(f, u, y, lod):
    if lod == 2:
        return
    n = 16 if lod == 0 else 12
    line = [f.at(u + .336 * cos(tau * i / n), y + .336 * sin(tau * i / n), .107) for i in range(n)]
    for i, (a, b) in enumerate(zip(line, line[1:] + line[:1])):
        f.m.beam(a, b, .085, .085, PAINT, WHITE if i % (n // 4) == 0 else 'df5222', sides=(6, 3)[lod], closed=False)
    f.box(u, y + .37, .076, .10, .16, .18, ZINC, IRON)


def washing(f, u, y, w, lod):
    """Pegged to a short sagging line in the lee of the house."""
    if lod == 2:
        return
    def line(t):
        return f.at(u + w * (t - .5), y - .22 * sin(pi * t), .192)
    for s in (-1, 1):
        f.box(u + w * s / 2, y, .108, .05, .05, .246, ZINC, IRON)
    for j in range(6):
        f.m.beam(line(j / 6), line((j + 1) / 6), .011, .011, KNIT, ROPE, sides=3, closed=False)
    for j, (col, h) in enumerate(((WHITE, .65), ('578a9e', .56), ('b55943', .45), (CREAM, .67), ('3a5578', .57))):
        n = (7, 1)[lod]
        def cloth(t, drop):
            x, v, z = line((j + .07 + t * .86) / 5)
            return x + .05 * drop, v + .04 - h * drop, z + (.04 + .023 * drop) * sin(14 * t + j + .25 * drop)
        rows = [[cloth(i / n, k) for i in range(n + 1)] for k in ((0., 1.) if lod else (0., .5, 1.))]
        sheet(f.m, rows, CLOTH, col, flip=True, both=True, tile=.8)
        if lod == 0:
            for t in (.12, .88):
                f.m.box(*cloth(t, .025), .026, .114, .065, WOOD, 'd3b577')


def floats(f, u, lod):
    """Bright marker buoys and a coil left drying on the cleat."""
    if lod == 2:
        return
    f.box(u, 1.67, .06, 1.05, .105, .13, WOOD_RED, '80553b')
    for j, col in enumerate(('d75324', 'e7b334', WHITE)):
        at, y = u - .37 + .23 * j, (.94, .68, 1.13)[j]
        f.m.beam(f.at(at, 1.7, .14), f.at(at, y, .195), .017, .017, BARK, ROPE, sides=4, closed=False)
        x, _, z = f.at(at, y, .195)
        f.m.surface([(x, y + k, z, r, r) for k, r in ((-.17, .057), (-.085, .12), (.10, .12), (.23, .046))],
                    (8, 5)[lod], PAINT, col)
        if lod == 0:
            f.m.beam((x, y - .045, z), (x, y + .005, z), .124, .124, PAINT, IRON, sides=8, closed=False)
    if lod == 0:
        for i in range(3):
            loop = [f.at(u + .32 + (.16 + .012 * i) * cos(tau * j / 11), 1.32 + .4 * sin(tau * j / 11), .14 + .036 * i) for j in range(11)]
            for a, b in zip(loop, loop[1:] + loop[:1]):
                f.m.beam(a, b, .023, .023, KNIT, ROPE, sides=4, closed=False)


def planks(f, u, y, w, h, col, lod, *, left=False):
    """A boarded leaf with a diagonal brace running down to the bottom hinge."""
    z = recess(f, u, y, w, h, lod, depth=.13, casing='9d9483', edge=.074)
    f.quad(u, y, z, w, h, WOOD_RED, col, ((0, 0), (1.8, 0), (1.8, 1), (0, 1)))
    if lod == 2:
        return
    sign = -1 if left else 1
    for s in (-1, 1):
        f.box(u, y + s * h * .334, z + .025, w - .05, .12, .06, WOOD, tint(col, 1.10))
        if lod == 0:
            f.quad(u + sign * w * .30, y + s * h * .334, z + .06, .37 * w, .052, ZINC, IRON)
    if lod == 0:
        for j in range(1, 8):
            f.quad(u + w * (j / 8 - .5), y, z + .005, .014, h, WOOD, tint(col, .55))
        f.m.beam(f.at(u + sign * w * .43, y - h * .32, z + .031), f.at(u - sign * w * .43, y + h * .32, z + .031),
                 .077, .077, WOOD, tint(col, 1.12), sides=4, closed=False)
        f.box(u - sign * w * .37, y, z + .04, .047, .22, .08, ZINC, IRON)


def vent(f, u, y, w, h, lod):
    z = recess(f, u, y, w, h, lod, casing='b2ab9e', edge=.086)
    f.quad(u, y, z, w, h, WOOD, '302b26')
    if lod < 2:
        for j in range(5):
            f.quad(u, y + (j - 2) * .18 * h, z + .09, w + .02, .105 * h, WOOD_RED, '93816a')


def cottage(kind, lod):
    """0: slates and turf for the fire. 1: thatch and blue shutters. 2: a porch and a red-roofed shed."""
    m = House(lod)
    w, d, e, h = ((10.6, 5.2, 2.45, 4.75), (12.2, 5.4, 2.30, 4.85), (9.6, 5.3, 2.55, 4.95))[kind]
    paint = ('b3322a', '2f62a0', '2f7a4e')[kind]
    trim = ('b3322a', '3d70aa', 'e8e4d8')[kind]
    # The rounded thatch rises away from a straight gable halfway up the slope.
    peak = h + .20 if kind == 1 else h
    f, b, left, right = walls(m, w, d, e, peak, (WHITE, 'f4f1e8', CREAM)[kind])
    (thatch if kind == 1 else slates)(m, w, d, e, h, lod)
    for x in ((-w / 2 + .34, w / 2 - .34) if kind != 1 else (-w / 2 + 2.9, w / 2 - .6)):
        chimney(m, x, 0, h - .9, h + (.95 if kind != 1 else 1.12), lod)
    if kind != 2:
        door(f, (-.4, .9)[kind], paint, 'f2efe6' if kind == 0 else trim, lod, slope=kind == 1)
    for u in ((-3.55, 2.35, 4.1) if kind == 0 else (-4.3, -1.7, 3.8) if kind == 1 else (-3.0, 3.0)):
        window(f, u, 1.46, .78, .92, trim, lod)
    for u in (-w * .27, w * .22):
        window(b, u, 1.50, .66, .78, trim, lod)
    if kind == 1:
        window(right, .32, 1.4, .61, .74, trim, lod)
    else:
        window(right, 0, 3.15, .52, .66, trim, lod)
    window(left, -.63, 1.45, .63, .82, trim, lod)
    if kind == 0:
        floats(f, -1.96, lod)
        windowbox(f, 2.35, .89, .98, lod, 'e8525c')
        if lod == 0: # a stack of turf against the gable
            rng = Random(5)
            for r in range(5):
                for i in range(9 - r):
                    m.box(w / 2 + .32, .12 + r * .20, -1.3 + r * .14 + i * .29, .50, .17, .24, BARK, tint('4c3a2a', rng.uniform(.75, 1.2)))
        elif lod == 1:
            m.box(w / 2 + .32, .5, -.1, .5, 1., 2.2, BARK, '46362a')
    elif kind == 1:
        for u in (-4.3, 3.8):
            shutters(f, u, 1.46, .78, .92, paint, lod)
        windowbox(f, -1.7, .89, 1.1, lod, 'e64055', paint)
        if lod < 2:
            for u in (1.86, 2.90):
                f.box(u, .13, .22, .14, .52, .33, STONE_FACE, '98938b')
            f.box(2.38, .43, .22, 1.37, .09, .38, WOOD, '9f8364')
    else:
        z, pw, pd = -d / 2 - .75, 1.9, 1.5
        ridge, eave, span = 2.96, 2.10, pw / 2 + .12
        top = lerp(ridge, eave, pw / 2 / span)
        g = Wall(m, '-z', 0, z - pd / 2, pw, top, CREAM, peak=ridge, bottom=-1.)
        door(g, 0, paint, trim, lod, half=False, h=1.95, slope=True)
        for s in (-1, 1):
            side = Wall(m, '+x' if s > 0 else '-x', s * pw / 2, z, pd, top, CREAM, bottom=-1.)
            window(side, 0, 1.45, .5, .8, trim, lod, depth=.095)
            # Run the ridge into the main roof above the gutter.
            ps = [(s * span, eave, z - pd / 2 - .12), (0, ridge, z - pd / 2 - .12),
                  (0, ridge, -d / 2 + .50), (s * span, eave, -d / 2)]
            m.patch(ps[::s], SLATE, SLATES)
            m.patch(ps[::-s], WOOD, '817c72')
            m.beam(ps[0], ps[1], .086, .086, WOOD, trim, sides=4)
            m.beam(ps[0], ps[-1], .065, .065, ZINC, IRON, sides=4)
        windowbox(f, -3, .89, 1.02, lod, 'dd792e', paint)
        # The lean-to has its own boarded door, and seams rolled over the joints in the iron.
        x, sw, sd = w / 2 + 1.7, 3.4, 4.2
        for way, zz in (('-z', -sd / 2), ('+z', sd / 2)):
            g = Wall(m, way, x, zz, sw, 1.75, 'cfcabd', bottom=-.6, mat=STONE, tile=2.2)
            rise = -sw / 2 if way == '-z' else sw / 2
            g.shape([(-sw / 2, 1.75), (rise, 2.49), (sw / 2, 1.75)], 0, STONE, 'cfcabd', 2.2)
            if way == '-z':
                planks(g, -.25, .86, 1.16, 1.68, '809fa4', lod)
        end = Wall(m, '+x', x + sw / 2, 0, sd, 1.75, 'cfcabd', bottom=-.6, mat=STONE, tile=2.2)
        vent(end, .92, 1.16, .66, .48, lod)
        # Fold the iron over the three exposed edges. From the road we see under the eaves.
        high, low, edge = x - sw / 2, x + sw / 2 + .18, sd / 2 + .15
        roof = [(high, 2.53, edge), (low, 1.78, edge), (low, 1.78, -edge), (high, 2.53, -edge)]
        under = [(u, y - .10, z) for u, y, z in roof]
        m.patch(roof, ZINC, 'a2452f', ((0, 0), (0, 2), (2.4, 2), (2.4, 0)))
        m.patch(under[::-1], ZINC, '673428')
        for i in range(3):
            m.patch([under[i], under[i + 1], roof[i + 1], roof[i]], ZINC, '853a2b', ((0, .05), (2, .05), (2, 0), (0, 0)))
        if lod == 0:
            for i in range(22):
                zz = lerp(-sd / 2 - .1, sd / 2 + .1, i / 21)
                m.beam((high, 2.545, zz), (low, 1.795, zz), .028, .028, ZINC, 'a2452f', sides=4, closed=False)
    return m.finish()


def quoins(f, w, e, lod, colour):
    """Dressed corner stones bonded with alternate long and short ends."""
    for s in (-1, 1):
        if lod:
            f.quad(s * (w / 2 - .128), e / 2, .016, .256, e, CONCRETE, colour)
        else:
            n = round(e / .35)
            for i in range(n):
                width = (.325, .206)[(i + int(not f.u[0])) % 2]
                f.quad(s * (w - width) / 2, (i + .5) * e / n, .022, width, e / n - .011, STONE_FACE, tint(colour, .96 + .045 * sin(i + s)))


def awning(f, u, y, w, lod, colour):
    """A short striped blind with a scalloped edge, folded in close against the wind."""
    count = 9
    for i in range(count):
        a, b = (u + w * (j / count - .5) for j in (i, i + 1))
        col = colour if i % 2 == 0 else 'f5ebd4'
        if lod == 2:
            f.quad((a + b) / 2, y + .03, .35, b - a, .37, CANVAS, col)
            continue
        cloth = [f.at(a, y, .48), f.at(a, y + .26, .07), f.at(b, y + .26, .07), f.at(b, y, .48)]
        f.m.poly(cloth, CANVAS, col)
        f.m.poly(cloth[::-1], CANVAS, tint(col, .7))
        f.shape([(a, y - .115), (a, y), (b, y), (b, y - .115), ((a + b) / 2, y - .166)], .48, CANVAS, col, .8)
    if lod == 0:
        for s in (-1, 1):
            x = u + s * w * .48
            f.m.beam(f.at(x, y - .18, .08), f.at(x, y, .47), .021, .021, ZINC, IRON, sides=4, closed=False)


def fish(f, u, y, out, size, colour, mat):
    """The fishmonger's mark. Gilt on the shop fascia, painted into the limewash on the end wall."""
    def shape(points, offset, col):
        f.shape([(u + x * size, y + v * size) for x, v in points], out + offset, mat, col, 2.1)
    shape([(-.48, 0), (-.26, .114), (.043, .127), (.32, 0), (.04, -.12), (-.25, -.10)], 0, colour)
    shape([(.26, 0), (.49, .13), (.49, -.13)], .001, colour)
    shape([(-.36, .02), (-.33, .05), (-.30, .02), (-.33, -.01)], .006, IRON)
    shape([(-.21, .11), (-.17, .10), (-.13, 0), (-.18, 0)], .005, '915542')
    shape([(-.18, 0), (-.13, 0), (-.18, -.086), (-.22, -.089)], .005, '915542')


def quayhouse(kind, lod):
    """Two storeys and an attic along the quay. A fisherman's house, a tall lodging house and a fish shop."""
    m = House(lod)
    w, d, e, h = ((7.4, 6.4, 5.1, 7.5), (6.2, 6.4, 5.5, 7.8), (8.6, 6.6, 4.9, 7.4))[kind]
    wall, paint, trim = (('e6c35c', '2a4f7a', 'f2eee2'), ('c9665a', 'f0ece0', 'f2eee2'), ('86b1c4', 'a63a2c', 'f4f1e8'))[kind]
    f, b, left, right = walls(m, w, d, e, h, wall)
    slates(m, w, d, e, h, lod)
    for x in (-w / 2 + .34, w / 2 - .34):
        chimney(m, x, 0, h - .8, h + .9, lod, wall)
    us = ((-2.4, 0, 2.4), (-1.75, 1.75), (-3.0, 0, 3.0))[kind]
    for u in us:
        window(f, u, 4.2 if kind == 1 else 3.95, .86, 1.25, trim, lod, bars=3 if kind == 1 else 2)
        if u:
            window(f, u, 1.55, 1.7 if kind == 2 else 1., 1.30, paint if kind == 0 else trim, lod)
    door(f, 0, paint, trim, lod, half=kind == 0, w=1.02, h=2.12)
    for u in (-w * .26, w * .26):
        window(b, u, 3.9, .8, 1.05, trim, lod)
        window(b, u, 1.5, .8, 1.05, trim, lod)
    for g in (left, right):
        window(g, 0, e + .64, .64, .84, trim, lod)
    if kind != 0:
        for g in (f, left, right):
            quoins(g, w if g is f else d, e - .1, lod, trim)
    f.quad(0, e - .24, .03, w, .16, PLASTER, trim)
    if kind == 0:
        window(right, -1.32, 3.64, .76, 1.14, trim, lod)
        hood(f, 0, 2.48, 1.59, lod, paint)
        shutters(f, 0, 3.95, .86, 1.25, paint, lod)
        floats(f, -1.26, lod)
        windowbox(f, 2.4, .79, 1.16, lod, 'ea4b37', paint)
        life_ring(b, .32, 2.22, lod)
    elif kind == 1:
        # Two small lights follow the turn of a stair in the narrow house.
        for u, y in ((-.8, 2.42), (.43, 3.76)):
            window(left, u, y, .55, .78, trim, lod)
        m.masonry(*f.at(0, 2.88, .036), w, .145, .115, CONCRETE, trim)
        hood(f, 0, 2.52, 1.7, lod)
        for u in us:
            shutters(f, u, 4.2, .86, 1.25, '415e67', lod)
        windowbox(f, -1.75, .79, 1.19, lod, 'f4b23e', '385b59')
        washing(b, 0, 3.14, w * .76, lod)
    else:
        for u in (-3., 3.):
            awning(f, u, 2.45, 1.96, lod, paint)
            if lod == 2:
                f.quad(u, .46, .076, 1.89, .59, WOOD, paint)
            else:
                f.box(u, .46, .053, 1.89, .59, .14, WOOD, paint)
                if lod == 0:
                    for s in (-1, 1):
                        panel(f, u + .435 * s, .46, .131, .77, .44, paint)
        m.masonry(*f.at(0, 2.71, .08), w - .44, .395, .19, WOOD_RED, paint)
        if lod < 2:
            for v in (2.52, 2.91):
                m.masonry(*f.at(0, v, .123), w - .39, .063, .18, WOOD, trim)
            fish(f, 0, 2.71, .183, 1., 'efc466', PAINT)
            for s in (-1, 1):
                f.quad(s * 1.31, 2.71, .185, 1.36, .021, PAINT, 'e1b15d')
            m.masonry(*f.at(0, 2.98, .123), w - .33, .09, .26, SLATE, SLATES)
        fish(right, .09, 2.82, .012, 3.06, 'eee6ce', PLASTER)
        n = (26, 17, 10)[lod]
        for i in range(2 if lod < 2 else 1):
            wave = [(lerp(-1.79, 1.79, j / n), 2.16 - i * .207 + .087 * sin(j * tau * 4 / n + i)) for j in range(n + 1)]
            sheet(m, [[right.at(x, v + h, .015) for x, v in wave] for h in (0, .066)], PLASTER, ('e6dbbe', '577f9a')[i])
    return m.finish()


def barn(lod):
    """Granite with a patched, red iron roof and split doors in faded boat paint."""
    m = House(lod)
    w, d, e, h = 9.4, 6.0, 2.9, 4.9
    f, b, left, right = walls(m, w, d, e, h, 'c9c3b3', mat=STONE, tile=2.6, base=None, footing=1.2)
    slates(m, w, d, e, h, lod, .2, 'a2452f', ZINC, verge=(ZINC, '9c6652'))
    if lod == 0:
        for s in (-1, 1):
            for i in range(48):
                x = lerp(-w / 2, w / 2, i / 47)
                m.beam((x, e - .13, s * (d / 2 + .2)), (x, h + .11, 0), .034, .034, ZINC, 'a2452f', sides=4, closed=False)
    for s in (-1, 1):
        planks(f, -1.4 + s * .733, 1.34, 1.39, 2.35, '49809a', lod, left=s < 0)
        vent(b, s * 2.8, 2.0, .52, .75, lod)
    for g in (left, right):
        vent(g, 0, 3.43, .82, .95, lod)
    f.box(-1.4, 2.62, .05, 3.16, .20, .18, STONE_FACE, 'b9b3a5')
    window(f, 2.6, 1.55, .69, .74, 'd9d5c8', lod, bars=1)
    if lod < 2:
        for s in (-1, 1):
            f.box(-1.4 + s * 1.585, 1.28, .04, .18, 2.5, .15, STONE_FACE, 'a9a295')
    return m.finish()


# ---------------------------------------------------------------- the lighthouse
LANTERN = 21.0 # metres from its foot to the lamp; src/stage/coastprops.ts knows it too
def tower_steps(m, lod):
    """Stone flights hug the round base and run down into the hillside on either side."""
    count = 5 if lod == 2 else 11
    for s in (-1, 1):
        def at(a, y, r=5.26):
            return s * r * sin(a), y, -r * cos(a)

        a = 0.
        previous = at(0, 1.67, 5.18)
        for i in range(count + 1):
            b = .19 + .66 * i / count
            y = .83 - 2.2 * i / count
            low = y - 2.2 / count if i < count else -1.5
            # Outer wall, tread and riser. The inner edge is inside the tower.
            edge = [at(a, -1.5), at(a, y), at(b, y), at(b, -1.5)]
            uv = [(s * t * 5.26 / 2.15, -h / 2.15) for t, h in ((a, -1.5), (a, y), (b, y), (b, -1.5))]
            m.patch(edge[::s], STONE, 'cfcabf', uv[::s])
            m.patch([at(a, y), at(a, y, 4.2), at(b, y, 4.2), at(b, y)][::s], CONCRETE, 'c9c4b8')
            m.patch([at(b, low), at(b, y), at(b, y, 4.2), at(b, low, 4.2)][::s], CONCRETE, 'aaa79e')
            if lod < 2 and (i % 3 == 0 or i == count):
                angle = b - .03
                rail = at(angle, y + .84, 5.18)
                m.beam(at(angle, y - .025, 5.18), rail, .035, .035, ZINC, IRON, sides=5 - lod, closed=False)
                m.beam(previous, rail, .038, .038, ZINC, IRON, sides=5 - lod, closed=i == count)
                previous = rail
            a = b


def tower(lod):
    m = House(lod)
    k = (40, 22, 12)[lod]
    m.surface([(0, -1.5, 0, 4.5, 4.5), (0, .85, 0, 4.4, 4.4)], k, STONE, 'cfcabf', uv_scale=(13, 1.1))
    foot = [(.85, 3.55), (1.6, 3.28), (3.2, 3.06), (5.4, 2.86), (7.6, 2.70)]
    band = [(7.6, 2.70), (9.8, 2.56), (12.0, 2.45)]
    top = [(12.0, 2.45), (14.4, 2.36), (16.6, 2.30), (17.6, 2.32), (18.1, 2.52), (18.45, 2.86), (18.6, 3.02)]
    for rings, col in ((foot, 'f4f1e9'), (band, 'c23227'), (top, 'f4f1e9')):
        wash = [tint(col, 1 - .24 * ease(3.2, .8, y) - .14 * ease(17., 18.6, y) + .044 * sin(7 * tau * i / k))
                for y, _ in rings for i in range(k + 1)]
        # Painted concrete keeps the weathering without projecting flat brick courses around a curve.
        m.surface([(0, y, 0, r, r) for y, r in rings], k, CONCRETE, wash, caps=False, uv_scale=(7, (rings[-1][0] - rings[0][0]) / 2.6))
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
    # The door has a square stone porch built out from the curved foot.
    g = Wall(m, '-z', 0, -3.80, 1.48, 3.26, WHITE, bottom=.84)
    door(g, 0, 'bd372a', WHITE, lod, half=False, w=1.02, h=2.06, foot=.90)
    for s in (-1, 1):
        m.box(.656 * s, 2.0, -3.33, .16, 2.4, .92, PLASTER, WHITE)
    m.box(0, 3.22, -3.41, 1.62, .18, 1.03, STONE_FACE, 'd0c8b7')
    tower_steps(m, lod)
    if lod < 2:
        for i in range(12):
            dx, dz = cos(i * tau / 12), sin(i * tau / 12)
            m.beam((2.25 * dx, 17.31, 2.25 * dz), (2.99 * dx, 18.65, 2.99 * dz), .115, .16, CONCRETE, 'd8d3c9', sides=4, closed=False)
    for y, way, r in ((5.6, '-z', 2.84), (9.8, '+x', 2.56), (13.6, '-z', 2.39), (16.4, '-x', 2.31), (7.2, '+z', 2.72), (12.8, '+z', 2.42)):
        _, (nx, nz) = Face.WAYS[way]
        g = Face(m, way, r * nx, r * nz)
        g.box(0, y, -.095, .94, 1.30, .26, PLASTER, 'e6e2d6')
        if lod < 2:
            rim(g, 0, y, .94, 1.30, .034, .07, .182, STONE_FACE, WHITE)
            rim(g, 0, y, .80, 1.16, .182, .105, .062, CONCRETE, WHITE, .58)
            g.quad(0, y, .065, .59, .95, PANE, '343b40')
            g.quad(0, y, .089, .6, .054, WOOD, WHITE)
            g.box(0, y - .61, .12, 1., .098, .23, STONE_FACE, 'bfb9ac')
        else:
            g.quad(0, y, .061, .59, .95, PANE, '343b40')
    return m.finish()


def keeper(lod):
    """A long low house with the light station's ochre coping, cornerstones and lintels."""
    m = House(lod)
    w, d, e = 13.6, 6.4, 3.5
    ochre = 'd8a43c'
    f, b, left, right = walls(m, w, d, e + .4, None, 'f4f1e9', base=None, footing=1.6)
    m.box(0, e + .42, 0, w + .22, .16, d + .22, CONCRETE, ochre)
    m.box(0, e + .53, 0, w - .5, .10, d - .5, SLATE, '666a70')
    if lod < 2:
        m.box(0, e + .284, 0, w + .14, .114, d + .14, STONE_FACE, WHITE)
    for x in (-4.1, 4.1):
        m.masonry(x, e + 1.05, 0, 1.7, 1.2, .8, PLASTER, 'f4f1e9', tile=1.7)
        m.box(x, e + 1.60, 0, 1.84, .14, .94, CONCRETE, 'bfa46b')
        for q in (-.5, 0, .5):
            pot(m, x + q, e + 2., 0, lod)
    for face in (f, b, left, right):
        end = face in (left, right)
        quoins(face, d if end else w, e + .24, lod, ochre)
        for u in ((0,) if end else (-5.2, -2.2, 2.2, 5.2)):
            window(face, u, 1.95, .95, 1.45, 'e9e6da', lod, bars=3)
            if lod == 0 and not end:
                face.box(u, 2.83, .03, 1.35, .21, .11, CONCRETE, ochre)
            else:
                face.quad(u, 2.83, .044, 1.35, .21, CONCRETE, ochre)
    door(f, 0, 'b3322a', 'e9e6da', lod, half=False, w=1.05, h=2.1, slope=True)
    hood(f, 0, 2.47, 1.64, lod, ochre)
    life_ring(f, -3.7, 1.62, lod)
    if lod < 2:
        for s in (-1, 1):
            drain(f, s * 6.27, e + .27, .07, lod)
    return m.finish()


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
