"""What the things by the road in Hanamori are put together from. Game axes: metres, Y up, the front looks along -Z."""
import sys
from math import atan2, cos, hypot, pi, sin, sqrt, tau
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'props'))
from mesh import Mesh, cross, sub, unit  # noqa: E402

# layers of the sheet (sheet.py paints them in this order) and the metres one repeat covers
TILE, PLASTER, BOARD, WOOD, RED, GRANITE, STONES, PAPER, BAMBOO, STEEL, SHOJI, CLOTH, SCALES, ROPE, BARK, VENDOR = range(16)
SIZE = [1.6, 2.0, 1.6, 1.0, 1.2, 1.0, 2.0, 1.0, 2.0, 1.0, 1.8, .6, 1.0, .5, 1.6, 1.0]
# what else a surface does, added to the layer
GLOW, MIRROR, SOFT = 16, 32, 48   # lit in the evening; a looking glass; thin cloth, light comes through


class Thing(Mesh):
    """Mesh with pieces that carry their own size in the picture."""

    def panel(self, a, u, v, layer, tint, *, nu=1, nv=1, at=(0., 0.), size=None, flip=False):
        """A flat piece from corner a along u and v (vectors), cut into nu x nv so that shade can lie on it. u x v points outwards."""
        size = SIZE[layer % 16] if size is None else size
        lu, lv = sqrt(sum(x * x for x in u)), sqrt(sum(x * x for x in v))
        pts, uvs, faces = [], [], []
        for j in range(nv + 1):
            for i in range(nu + 1):
                s, t = i / nu, j / nv
                pts.append(tuple(a[k] + u[k] * s + v[k] * t for k in range(3)))
                uvs.append((at[0] + s * lu / size, at[1] - t * lv / size))
        for j in range(nv):
            for i in range(nu):
                o = j * (nu + 1) + i
                faces += [(o, o + 1, o + nu + 2), (o, o + nu + 2, o + nu + 1)] if not flip else [(o, o + nu + 2, o + 1), (o, o + nu + 1, o + nu + 2)]
        n = unit(cross(u, v))
        if flip:
            n = tuple(-q for q in n)
        self.poly(pts, layer, tint, uv=uvs, normals=[n] * len(pts), faces=faces)

    def block(self, x0, x1, y0, y1, z0, z1, layer, tint, *, cut=0., skip='', along=None, size=None):
        """A box between limits. cut = longest side of a piece; skip = sides nobody sees (of -x +x -y +y -z +z as aAbBcC); along = axis the grain runs ('x','y','z')."""
        w, h, d = x1 - x0, y1 - y0, z1 - z0
        n = lambda q: max(1, int(round(q / cut))) if cut else 1
        sides = {'a': ((x0, y0, z0), (0, 0, d), (0, h, 0)), 'A': ((x1, y0, z1), (0, 0, -d), (0, h, 0)),
                 'b': ((x0, y0, z0), (w, 0, 0), (0, 0, d)), 'B': ((x0, y1, z1), (w, 0, 0), (0, 0, -d)),
                 'c': ((x1, y0, z0), (-w, 0, 0), (0, h, 0)), 'C': ((x0, y0, z1), (w, 0, 0), (0, h, 0))}
        for key, (a, u, v) in sides.items():
            if key in skip:
                continue
            lu, lv = max(map(abs, u)), max(map(abs, v))
            # the picture's grain runs upwards: turn it where the piece is longer the other way
            axis = 'xyz'[max(range(3), key=lambda k: abs(v[k]))]
            turned = along is not None and axis != along and 'xyz'[max(range(3), key=lambda k: abs(u[k]))] == along
            here = ((a[0] + a[2]) * .37 % 1, a[1] * .53 % 1)
            if turned:
                o = tuple(a[k] + u[k] for k in range(3))
                self.panel(o, v, tuple(-q for q in u), layer, tint, nu=n(lv), nv=n(lu), at=here, size=size)
            else:
                self.panel(a, u, v, layer, tint, nu=n(lu), nv=n(lv), at=here, size=size)

    def log(self, a, b, r1, r2, layer, tint, *, sides=8, closed=True, size=None):
        """A round pole from a to b, with the picture in its own size."""
        size = SIZE[layer % 16] if size is None else size
        length = sqrt(sum((q - p) ** 2 for p, q in zip(a, b)))
        axis = unit(sub(b, a))
        side = unit(cross(axis, (0, 0, 1) if abs(axis[2]) < .8 else (0, 1, 0)))
        up = cross(axis, side)
        around = max(1, round(tau * max(r1, r2) / size))
        pts, nrm, uvs, faces = [], [], [], []
        slope = (r1 - r2) / max(length, 1e-6)
        for q, (p, r) in enumerate(((a, r1), (b, r2))):
            for j in range(sides + 1):
                th = tau * j / sides
                rad = tuple(side[i] * cos(th) + up[i] * sin(th) for i in range(3))
                pts.append(tuple(p[i] + r * rad[i] for i in range(3)))
                nrm.append(unit(tuple(rad[i] + axis[i] * slope for i in range(3))))
                uvs.append((j / sides * around, -q * length / size))
        for j in range(sides):
            faces += [(j, j + 1, j + sides + 1), (j + 1, j + sides + 2, j + sides + 1)]
        self.poly(pts, layer, tint, uv=uvs, normals=nrm, faces=faces)
        if closed:
            for ring, n, turn in ((pts[:sides], tuple(-q for q in axis), -1), (pts[sides + 1:2 * sides + 1], axis, 1)):
                uv = [(.5 + cos(tau * j / sides) * r1 / size, .5 + sin(tau * j / sides) * r1 / size) for j in range(sides)]
                self.poly(ring[::turn], layer, tint, uv=uv[::turn], normals=[n] * sides)

    def lathe(self, profile, layer, tint, *, x=0., z=0., sides=12, size=None, flat=False, square=False, turn=0.):
        """Turned on a wheel: profile = (radius, height) from bottom to top. flat = facets instead of a round; square = four sides with straight edges."""
        size = SIZE[layer % 16] if size is None else size
        n = 4 if square else sides
        off = tau / 8 if square else turn
        k = sqrt(2) if square else 1
        run = [0.]
        for (r0, y0), (r1, y1) in zip(profile, profile[1:]):
            run.append(run[-1] + hypot(r1 - r0, y1 - y0))
        big = max(r for r, _ in profile)
        around = max(1, round(tau * big / size))
        point = lambda r, y, j: (x + r * k * cos(off + tau * j / n), y, z + r * k * sin(off + tau * j / n))
        for i, ((r0, y0), (r1, y1)) in enumerate(zip(profile, profile[1:])):
            if abs(r0) < 1e-6 and abs(r1) < 1e-6:
                continue
            for j in range(n):
                ps = [point(r0, y0, j), point(r1, y1, j), point(r1, y1, j + 1), point(r0, y0, j + 1)]
                uv = [(j / n * around, -run[i] / size), (j / n * around, -run[i + 1] / size), ((j + 1) / n * around, -run[i + 1] / size), ((j + 1) / n * around, -run[i] / size)]
                if flat or square:
                    if abs(r0) < 1e-6:
                        ps, uv = ps[:3], uv[:3]
                    elif abs(r1) < 1e-6:
                        ps, uv = [ps[0], ps[1], ps[3]], [uv[0], uv[1], uv[3]]
                    self.poly(ps, layer, tint, uv=uv)
                else:
                    dr, dy = r1 - r0, y1 - y0
                    l = hypot(dr, dy) or 1
                    nr, ny = dy / l, -dr / l
                    ns = [(nr * cos(off + tau * q / n), ny, nr * sin(off + tau * q / n)) for q in (j, j, j + 1, j + 1)]
                    self.poly(ps, layer, tint, uv=uv, normals=ns)

    def smooth(self, profile, layer, tint, **o):
        """lathe with round corners: every edge of the profile is cut into three by a spline"""
        p = [profile[0]] + list(profile) + [profile[-1]]
        out = []
        for i in range(1, len(p) - 2):
            for t in (0, 1 / 3, 2 / 3):
                out.append(tuple(.5 * (2 * p[i][k] + (p[i + 1][k] - p[i - 1][k]) * t + (2 * p[i - 1][k] - 5 * p[i][k] + 4 * p[i + 1][k] - p[i + 2][k]) * t * t + (3 * p[i][k] - p[i - 1][k] - 3 * p[i + 1][k] + p[i + 2][k]) * t ** 3) for k in range(2)))
        out.append(profile[-1])
        self.lathe([(max(0., r), y) for r, y in out], layer, tint, **o)

    def blob(self, x, y, z, rx, ry, rz, layer, tint, *, sides=10, rows=7, pitch=0., size=None):
        """an egg, leaning forward by pitch"""
        size = SIZE[layer % 16] if size is None else size
        pts, nrm, uvs, faces = [], [], [], []
        c, s = cos(pitch), sin(pitch)
        for j in range(rows + 1):
            v = pi * (j / rows - .5)
            for i in range(sides + 1):
                u = tau * i / sides
                q = (cos(v) * cos(u), sin(v), cos(v) * sin(u))
                p = (q[0] * rx, q[1] * ry, q[2] * rz)
                n = unit((q[0] / rx, q[1] / ry, q[2] / rz))
                turn = lambda w: (w[0], w[1] * c + w[2] * s, w[2] * c - w[1] * s)
                p, n = turn(p), turn(n)
                pts.append((x + p[0], y + p[1], z + p[2]))
                nrm.append(n)
                uvs.append((i / sides * max(1, round(tau * max(rx, rz) / size)), -j / rows * pi * ry / size))
        for j in range(rows):
            for i in range(sides):
                o = j * (sides + 1) + i
                faces += [(o, o + sides + 1, o + 1), (o + 1, o + sides + 1, o + sides + 2)]
        self.poly(pts, layer, tint, uv=uvs, normals=nrm, faces=faces)

    def put(self, other, x=0., y=0., z=0., yaw=0., s=1., flip=False):
        """another thing set down inside this one; flip = its mirror image"""
        c, q = cos(yaw), sin(yaw)
        for bone, (p, n, t, col, ix) in other.groups.items():
            P, N, U, C, I = self.groups[bone]
            at = len(P) // 3
            f = -1 if flip else 1
            for i in range(0, len(p), 3):
                a, b, d = p[i] * f * s, p[i + 1] * s, p[i + 2] * s
                P.extend((x + a * c + d * q, y + b, z + d * c - a * q))
                a, b, d = n[i] * f, n[i + 1], n[i + 2]
                N.extend((a * c + d * q, b, d * c - a * q))
            U.extend(t)
            C.extend(col)
            for i in range(0, len(ix), 3):
                a, b, d = ix[i:i + 3]
                I.extend((at + a, at + d, at + b) if flip else (at + a, at + b, at + d))

    def bend(self, f):
        """moves every point: f(x, y, z) -> (x, y, z). For small bends; normals stay"""
        for p, *_ in self.groups.values():
            for i in range(0, len(p), 3):
                p[i:i + 3] = f(*p[i:i + 3])


def shade(thing, by, *, rays=28, reach=3.2, floor=True, least=.34):
    """How much sky every corner sees, laid into its colour. `by` = a plainer model of the same thing that stands in the way."""
    tri = []
    for p, n, t, c, ix in by.groups.values():
        v = np.asarray(p, np.float32).reshape(-1, 3)
        tri.append(v[np.asarray(ix).reshape(-1, 3)])
    tri = np.concatenate(tri)
    a, e1, e2 = tri[:, 0], tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]
    k = np.arange(rays) + .5
    z = np.sqrt(1 - k / rays)
    ph = k * 2.39996
    hemi = np.stack([np.sqrt(k / rays) * np.cos(ph), np.sqrt(k / rays) * np.sin(ph), z], 1).astype(np.float32)
    for p, n, t, c, ix in thing.groups.values():
        P, N = np.asarray(p, np.float32).reshape(-1, 3), np.asarray(n, np.float32).reshape(-1, 3)
        key, back = np.unique(np.round(np.concatenate([P * 200, N * 8], 1)).astype(np.int32), axis=0, return_inverse=True)
        first = np.zeros(len(key), int)
        first[back.ravel()] = np.arange(len(P))
        seen = np.zeros(len(key), np.float32)
        for lo in range(0, len(key), 48):
            i = first[lo:lo + 48]
            nn = N[i] / np.maximum(1e-6, np.linalg.norm(N[i], axis=1, keepdims=True))
            h = np.where(np.abs(nn[:, 1:2]) < .9, np.float32([[0, 1, 0]]), np.float32([[1, 0, 0]]))
            tx = np.cross(h, nn)
            tx /= np.linalg.norm(tx, axis=1, keepdims=True)
            ty = np.cross(nn, tx)
            d = (hemi[None, :, 0:1] * tx[:, None] + hemi[None, :, 1:2] * ty[:, None] + hemi[None, :, 2:3] * nn[:, None]).reshape(-1, 3)
            o = np.repeat(P[i] + nn * .025, rays, 0)
            far = np.full(len(d), np.float32(1e9))
            pv = np.cross(d[:, None], e2[None])
            det = (pv * e1[None]).sum(2)
            with np.errstate(divide='ignore', invalid='ignore'):
                inv = np.where(np.abs(det) > 1e-9, 1 / det, 0)
                tv = o[:, None] - a[None]
                u = (tv * pv).sum(2) * inv
                qv = np.cross(tv, e1[None])
                v = (d[:, None] * qv).sum(2) * inv
                w = (e2[None] * qv).sum(2) * inv
            ok = (u >= 0) & (v >= 0) & (u + v <= 1) & (w > 1e-3) & (inv != 0)
            far = np.where(ok, w, 1e9).min(1)
            if floor:
                far = np.minimum(far, np.where(d[:, 1] < -.02, np.maximum(.4, o[:, 1]) / np.maximum(-d[:, 1], .02), 1e9))
            seen[lo:lo + 48] = np.clip(far / reach, 0, 1).reshape(-1, rays).mean(1)
        light = least + (1 - least) * np.clip(seen[back.ravel()] * 1.12, 0, 1)
        for i, q in enumerate(light):
            if c[i * 4 + 3] // 16 != 1:   # paper with a lamp behind it is lit from inside
                for j in range(3):
                    c[i * 4 + j] = int(round(c[i * 4 + j] * q))
