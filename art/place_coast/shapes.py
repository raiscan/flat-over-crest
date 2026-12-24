"""A few more ways to build a mesh than art/props/mesh.py has: bent sheets, walls that may look in any of the four directions, turned copies."""
from math import cos, pi, sin, tau
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "props"))
from mesh import Mesh, cross, rgb, sub, unit
from materials import *


def lerp(a, b, f):
    return a + (b - a) * f


def ease(a, b, x):
    t = min(1., max(0., (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def tint(c, f):
    return tuple(min(1., q * f) for q in rgb(c))


def sheet(m, rows, mat, col, *, tile=1., flip=False, both=False, loop=False, uv=None):
    """A bent sheet through rows of points. It is seen from the side to which (along the rows) x (along the columns) points, or from the
    other with `flip`. col: one colour, or col(row, column). The picture is laid on in metres (tile = metres per repeat)."""
    n, k = len(rows), len(rows[0])
    points, normals, uvs, colours, faces = [], [], [], [], []
    down = [0.] * k
    for r in range(n):
        along = 0.
        for c in range(k):
            p = rows[r][c]
            if r:
                down[c] += sum((a - b) ** 2 for a, b in zip(p, rows[r - 1][c])) ** .5
            if c:
                along += sum((a - b) ** 2 for a, b in zip(p, rows[r][c - 1])) ** .5
            left, right = (rows[r][(c - 1) % (k - 1)], rows[r][(c + 1) % (k - 1)]) if loop else (rows[r][max(0, c - 1)], rows[r][min(k - 1, c + 1)])
            normal = unit(cross(sub(rows[min(n - 1, r + 1)][c], rows[max(0, r - 1)][c]), sub(right, left)))
            points.append(p)
            normals.append(tuple(-q for q in normal) if flip else normal)
            uvs.append(uv(r, c) if uv else (along / tile, down[c] / tile))
            colours.append(col(r, c) if callable(col) else rgb(col))
            if r and c:
                a = (r - 1) * k + c - 1
                quad = ((a, a + k, a + 1), (a + 1, a + k, a + k + 1))
                faces.extend(tuple(f[::-1]) for f in quad) if flip else faces.extend(quad)
    m.poly(points, mat, colours, uv=uvs, normals=normals, faces=faces)
    if both:
        sheet(m, rows, mat, col, tile=tile, flip=not flip, loop=loop, uv=uv)


class Face:
    """One wall of a building with its middle at (x, z), looking to -z, +z, +x or -x. u runs to the right as the model sees it, `out` away from the wall."""
    WAYS = {"-z": ((1, 0), (0, -1)), "+z": ((-1, 0), (0, 1)), "+x": ((0, 1), (1, 0)), "-x": ((0, -1), (-1, 0))}

    def __init__(self, m, way, x, z):
        self.m, self.x, self.z = m, x, z
        self.u, self.n = self.WAYS[way]

    def at(self, u, y, out):
        return self.x + self.u[0] * u + self.n[0] * out, y, self.z + self.u[1] * u + self.n[1] * out

    def box(self, u, y, out, w, h, d, mat, col, **more):
        x, y, z = self.at(u, y, out)
        self.m.box(x, y, z, *((w, h, d) if self.u[0] else (d, h, w)), mat, col, **more)

    def quad(self, u, y, out, w, h, mat, col, uv=((0, 1), (0, 0), (1, 0), (1, 1))):
        self.m.patch([self.at(u + a * w / 2, y + b * h / 2, out) for a, b in ((-1, -1), (-1, 1), (1, 1), (1, -1))], mat, col, uv)

    def shape(self, points, out, mat, col, tile):
        """a flat piece of wall, its corners (u, y) in the order left bottom, left top, right top, right bottom"""
        self.m.poly([self.at(u, y, out) for u, y in points], mat, col, uv=[(u / tile, -y / tile) for u, y in points])


def turned(m, part, *, at=(0, 0, 0), yaw=0., roll=0., pitch=0., size=1.):
    """puts a finished mesh into another one: first rolled about its long axis (z), then pitched (x), then turned (y), then moved"""
    cy, sy, cr, sr, cp, sp = cos(yaw), sin(yaw), cos(roll), sin(roll), cos(pitch), sin(pitch)

    def turn(x, y, z):
        x, y = x * cr - y * sr, x * sr + y * cr
        y, z = y * cp - z * sp, y * sp + z * cp
        return x * cy + z * sy, y, z * cy - x * sy
    for bone, (p, n, t, c, ix) in part.groups.items():
        P, N, T, C, I = m.groups[bone]
        first = len(P) // 3
        for i in range(0, len(p), 3):
            P.extend(a * size + b for a, b in zip(turn(*p[i:i + 3]), at))
            N.extend(turn(*n[i:i + 3]))
        T.extend(t)
        C.extend(c)
        I.extend(first + i for i in ix)


def stone(m, rng, rings, sides, col, *, rough=.10, tile=1., mat=STONE_FACE, lichen=0):
    """A standing stone or block: rings of (y, x, z, half width, half depth), each a little out of round, closed on top. Its corners stay where they are from ring to ring. lichen: how many round pale and yellow spots grow on it (its faces are then divided once more, so that they are round)."""
    corner = [1 + rng.uniform(-rough, rough) * 1.6 for _ in range(sides)]
    square = [1 / max(abs(cos(tau * k / sides)), abs(sin(tau * k / sides))) ** .62 for k in range(sides)]
    rows = []
    for y, x, z, w, d in rings:
        own = [1 + rng.uniform(-rough, rough) * .5 for _ in range(sides)]
        ring = [(x + w * cos(tau * k / sides) * corner[k] * square[k] * own[k], y + rng.uniform(-.02, .02), z + d * sin(tau * k / sides) * corner[k] * square[k] * own[k]) for k in range(sides)]
        rows.append(ring + ring[:1])
    y, x, z, w, d = rings[-1]
    rows.append([(x + (q[0] - x) * .45, y + w * .16, z + (q[2] - z) * .45) for q in rows[-1]])
    rows.append([(x, y + w * .19, z)] * (sides + 1))
    shade = [[rng.uniform(.86, 1.10) for _ in range(sides)] for _ in rows]
    if not lichen:
        sheet(m, rows, mat, lambda r, c: tint(col, shade[r][c % sides]), tile=tile, loop=True)
        return
    def finer(grid, mid):
        wide = [[q for a, b in zip(row, row[1:]) for q in (a, mid(a, b))] + [row[-1]] for row in grid]
        return [q for a, b in zip(wide, wide[1:]) for q in (a, [mid(u, v) for u, v in zip(a, b)])] + [wide[-1]]
    rows = finer(rows, lambda a, b: tuple((u + v) / 2 for u, v in zip(a, b)))
    shade = finer([row + row[:1] for row in shade], lambda a, b: (a + b) / 2)
    spots = [(rng.choice(rng.choice(rows[2:])), rng.uniform(.10, .26), rgb(rng.choice(('c4c3ac', 'b9bca6', 'c99f4a')))) for _ in range(lichen)]
    def grown(r, c):
        base = tint(col, shade[r][c])
        for at, size, own in spots:
            far = sum((a - b) ** 2 for a, b in zip(rows[r][c], at)) ** .5
            f = .85 * (1 - ease(size * .55, size, far))
            base = tuple(lerp(a, b, f) for a, b in zip(base, own))
        return base
    sheet(m, rows, mat, grown, tile=tile, loop=True)
