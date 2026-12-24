"""Granite outcrops and termite mounds, made from formulas and written as the rocks of the game (assets/rocks).
kopje_01  a long whaleback with a heap of round blocks at one end: room for lions on its back
kopje_02  one great block with two others lodged on its back, slabs leaning at the foot
kopje_03  a low flat slab beside the road, a block and crumbs
boulder_granite_01, _02  single blocks;  termite_01.._03  towers of red clay
Run from the root of the checkout: python art/place_savanna/rocks.py [--textures] [name ...]
It prints what is solid and the resting places (x, height, z in the game's axes): KOPJES in src/stage/place/safari.ts holds a copy of them."""
import importlib.util
import json
import sys
from math import hypot
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.dont_write_bytecode = True
sys.path.insert(0, str(ROOT / 'art/animals'))
from sculpt import fbm, noise, step

at = importlib.util.spec_from_file_location('plant_tools', ROOT / 'art/plants/build.py')
P = importlib.util.module_from_spec(at)
sys.modules['plant_tools'] = P
at.loader.exec_module(P)
OUT = ROOT / 'assets/rocks'
TILE = 3.0      # metres of granite per repeat of the picture


def unit(v):
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)


class Block:
    """a rounded granite block: middle (x, y, z up), half sizes, turned about the vertical and tilted; `square` 2 = ellipsoid, more = boxier"""

    def __init__(self, c, r, turn=0., tilt=0., square=2.5, seed=1, rough=.07, fine=1.):
        self.c, self.r, self.square, self.seed, self.rough, self.fine = np.array(c, float), np.array(r, float), square, seed, rough, fine
        a, b = np.radians(turn), np.radians(tilt)
        self.R = np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1]]) @ np.array([[np.cos(b), 0, np.sin(b)], [0, 1, 0], [-np.sin(b), 0, np.cos(b)]])

    def at(self, d):
        """point of the surface in direction d (n x 3, own axes)"""
        q = self.square
        k = (np.abs(d) ** q).sum(1) ** (-1 / q)
        p = d * k[:, None] * self.r
        size = self.r.mean()
        w = p / size
        out = (fbm(w * 1.15 + 9, self.seed, 3) - .5) * 2 * self.rough + (fbm(w * 3.6 + 5, self.seed + 40, 2) - .5) * .030
        # sheets have come off: here and there the surface steps back by a hand's breadth along a wandering edge
        shell = fbm(w * .85 + 31, self.seed + 80, 2) + .10 * noise(w * 5, self.seed + 90)
        out -= .030 * step(.50, .535, shell) + .022 * step(.62, .645, shell)
        return (p + unit(d / self.r) * (out * size)[:, None]) @ self.R.T + self.c

    def near(self, p):
        """rough distance of points to this block, metres"""
        q = (p - self.c) @ self.R / self.r
        k = np.linalg.norm(q, axis=1) + 1e-6
        return (k - 1) * self.r.min()


def cube(n):
    """directions on a cube blown up to a ball: six faces of n x n fields"""
    t = np.tan(np.linspace(-1, 1, n + 1) * np.pi / 4)
    u, v = np.meshgrid(t, t, indexing='ij')
    one = np.ones_like(u)
    for a, b, c in ((one, u, v), (-one, v, u), (v, one, u), (u, -one, v), (u, v, one), (v, u, -one)):
        yield unit(np.stack([a, b, c], -1))


def shade(p, n, others, foot):
    """how much sky a point sees: less near the ground and in the clefts between blocks"""
    ao = .50 + .50 * step(-.1, foot, p[:, 2])
    ao *= .70 + .30 * step(-.9, .3, n[:, 2])
    for o in others:
        ao *= .38 + .62 * step(-.05, .55, o.near(p + n * .10))
    return ao


def pile(blocks, lod, ground=-.45):
    mesh = P.Mesh()
    for i, b in enumerate(blocks):
        size = b.r.max()
        n = max(2, round((18, 9, 5)[lod] * min(1, (size / 3.6) ** .55) * b.fine))
        shift = np.array([.37 * i, .61 * i])
        for d in cube(n):
            flat = d.reshape(-1, 3)
            p = b.at(flat)
            e = .02
            ref = np.where(np.abs(flat[:, 2:3]) < .8, np.array([[0, 0, 1.]]), np.array([[1., 0, 0]]))
            s = unit(np.cross(ref, flat))
            t = np.cross(flat, s)
            nrm = unit(np.cross(b.at(unit(flat + s * e)) - b.at(unit(flat - s * e)), b.at(unit(flat + t * e)) - b.at(unit(flat - t * e))))
            ao = shade(p, nrm, [o for o in blocks if o is not b], 1.1)
            made = {}

            def corner(k, axis):
                if (k, axis) not in made:
                    q = p[k]
                    uv = (q[1], q[2]) if axis == 0 else (q[0], q[2]) if axis == 1 else (q[0], q[1])
                    made[k, axis] = mesh.vert(q, nrm[k], (uv[0] / TILE + shift[0], uv[1] / TILE + shift[1]), (ao[k], 0, 0, .3))
                return made[k, axis]
            for x in range(n):
                for y in range(n):
                    q = [x * (n + 1) + y, (x + 1) * (n + 1) + y, (x + 1) * (n + 1) + y + 1, x * (n + 1) + y + 1]
                    if p[q, 2].max() < ground:
                        continue
                    axis = int(np.argmax(np.abs(nrm[q].mean(0)) * [1, 1, 1.15]))
                    a, bb, c, dd = (corner(k, axis) for k in q)
                    face = np.cross(p[q[1]] - p[q[0]], p[q[2]] - p[q[0]])
                    if (face * nrm[q].mean(0)).sum() > 0:
                        mesh.faces.extend((a, bb, c, a, c, dd))
                    else:
                        mesh.faces.extend((a, c, bb, a, dd, c))
    return mesh


class Spire:
    """a tower of clay: foot (x, y), height, radius at the foot, lean (x, y), how far its flutes stand out"""

    def __init__(self, foot, height, radius, lean, seed, taper=.85):
        self.foot, self.h, self.r, self.lean, self.seed, self.taper = np.array(foot, float), height, radius, np.array(lean, float), seed, taper

    def at(self, t, a):
        k = np.clip(t, 0, 1)
        r = self.r * ((1 - k) ** self.taper * .90 + .10) * np.sqrt(np.clip(1 - np.clip((k - .90) / .10, 0, 1) ** 2, 0, 1)) + self.r * .55 * np.exp(-k * self.h / .22)
        w = np.stack([np.cos(a), np.sin(a), k * self.h * 1.3], -1)
        r = r * (1 + .34 * (fbm(w * [1.7, 1.7, .8] + 7, self.seed, 2) - .5) * 2 + .16 * (fbm(w * [4.5, 4.5, 2.6] + 3, self.seed + 9, 2) - .5) * 2)
        mid = self.foot + self.lean * (k ** 1.6)[:, None] + (np.stack([noise(np.stack([k * 3.1 * self.h * .5, k * 0 + s, k * 0], 1), self.seed + 20) for s in (1.5, 7.5)], 1) - .5) * .30 * k[:, None]
        return np.stack([mid[:, 0] + np.cos(a) * r, mid[:, 1] + np.sin(a) * r, t * self.h + (fbm(w * 2.2, self.seed + 33, 2) - .5) * .12 * self.r * (k < .98)], 1)


def mound(spires, lod):
    mesh = P.Mesh()
    for s in spires:
        sides, rows = (15, 9, 5)[lod], (15, 8, 4)[lod]
        t = np.concatenate([[-.10], np.linspace(0, 1, rows) ** .85])
        a = np.linspace(0, 2 * np.pi, sides + 1)
        T, A = np.meshgrid(t, a, indexing='ij')
        T, A = T.ravel(), A.ravel()
        A2 = A % (2 * np.pi)
        p = s.at(T, A2)
        e = .03
        nrm = unit(np.cross(s.at(T, A2 + e) - s.at(T, A2 - e), s.at(np.minimum(T + e, .995), A2) - s.at(np.minimum(T, .965) - e, A2)))
        nrm[T > .985] = [0, 0, 1]
        others = [o for o in spires if o is not s]
        ao = .45 + .55 * step(-.05, .7, p[:, 2])
        for o in others:
            q = np.clip(p[:, 2] / o.h, 0, 1)
            mid = o.foot + o.lean * (q ** 1.6)[:, None]
            ao = ao * (.55 + .45 * step(0, .30, np.hypot(*(p[:, :2] - mid).T) - o.r * (1 - q)))
        ids = [mesh.vert(p[i], nrm[i], (A[i] / (2 * np.pi) * max(1, round(s.r * 2 * np.pi / 1.1)), p[i, 2] / 1.1), (ao[i], 0, 0, .3)) for i in range(len(p))]
        w = sides + 1
        for i in range(len(t) - 1):
            for j in range(sides):
                q = i * w + j
                mesh.quad(ids[q], ids[q + 1], ids[q + w + 1], ids[q + w])
    return mesh


THINGS = {
    'kopje_01': [Block((-.6, 0, .55), (6.1, 3.7, 2.05), 4, -3, 2.3, 3, .05), Block((4.0, .9, 1.9), (2.35, 2.0, 1.95), 25, 6, 2.6, 11), Block((3.5, -1.8, 1.0), (1.75, 1.35, 1.35), -30, -8, 2.7, 19),
                 Block((4.2, .5, 4.35), (1.45, 1.25, .95), 60, 9, 2.6, 27), Block((6.5, -.7, .55), (1.25, 1.05, .95), 10, 12, 2.5, 35), Block((-5.9, 2.3, .30), (1.15, .85, .65), 50, 0, 2.6, 43), Block((1.2, 3.7, .30), (1.00, .80, .60), -15, 5, 2.5, 51)],
    'kopje_02': [Block((0, 0, 1.25), (3.1, 2.7, 2.15), 10, 3, 2.7, 61), Block((1.15, -.45, 4.05), (2.05, 1.70, 1.50), 48, -9, 2.8, 69), Block((-1.25, .55, 3.75), (1.35, 1.55, 1.05), -20, 13, 2.8, 77),
                 Block((3.3, 1.0, .85), (1.5, .75, 1.65), 35, 24, 2.8, 85), Block((-3.0, 1.7, .60), (1.6, 1.15, .95), -40, 6, 2.6, 93), Block((-2.2, -2.7, .35), (1.05, .85, .65), 15, 0, 2.5, 101), Block((2.4, -2.9, .25), (.75, .65, .50), 70, 0, 2.5, 109)],
    'kopje_03': [Block((0, 0, .15), (4.1, 2.7, 1.02), -6, 2, 2.6, 121, .045), Block((-3.3, 1.2, .85), (1.35, 1.10, 1.10), 30, 5, 2.6, 129), Block((3.7, -1.5, .30), (1.00, .80, .62), 12, 0, 2.5, 137), Block((3.2, 2.2, .20), (.65, .55, .42), 80, 0, 2.5, 145)],
    'boulder_granite_01': [Block((0, 0, .45), (1.15, .92, .82), 0, 4, 2.6, 151)],
    'boulder_granite_02': [Block((-.32, 0, .28), (.55, .62, .55), 5, -9, 2.8, 159), Block((.42, .05, .24), (.42, .58, .48), 5, 14, 2.8, 167)],
    'termite_01': [Spire((0, 0), 2.55, .62, (.12, .05), 201), Spire((.52, .22), 1.60, .42, (.18, .10), 209), Spire((-.46, .26), 1.25, .40, (-.14, .08), 217), Spire((.05, -.48), .85, .38, (.02, -.12), 225)],
    'termite_02': [Spire((0, 0), 1.45, .62, (.05, -.06), 233, 1.05), Spire((.46, -.18), .80, .38, (.10, -.05), 241)],
    'termite_03': [Spire((0, 0), 3.45, .66, (.42, .10), 249, .75), Spire((-.42, -.24), 1.70, .46, (-.12, -.10), 257), Spire((.40, -.36), 1.05, .36, (.14, -.10), 265)],
}
# where a lion may lie (x, y, heading in degrees: 0 looks along +y of the model)
REST = {'kopje_01': [(-1.6, -.5, 200), (-3.4, .7, 165), (.7, .9, 215)], 'kopje_03': [(.9, -.2, 190), (-1.0, .3, 160)]}


def textures():
    """granite from the same CC0 scan as the ground's, clay from the track's stones; as pictures of rocks: colour, bumps, roughness and shade"""
    sys.path.insert(0, str(ROOT / 'art/ground'))
    import cv2
    import build_maps as bm
    cv2.setNumThreads(1)
    for name, source, size, albedo, tint, mean in (('granite', 'rock_2', 1024, .150, (1.05, .99, .93), .80), ('termite', 'dry_ground_rocks', 512, .135, (1.13, .95, .84), .90)):
        folder = bm.ROOT / source
        col = bm.decode_srgb(bm.read_map(folder, 'col', size, True)).astype(np.float32)
        normal = bm.read_map(folder, 'normal', size, True).astype(np.float32)
        rough, ao = bm.read_map(folder, 'rough', size), bm.read_map(folder, 'ao', size)
        lum = (col @ bm.LUMA)[..., None]
        keep = .42 if name == 'granite' else .80
        col = (col * keep + lum * (1 - keep)) * np.array(tint, np.float32)
        for _ in range(3):
            col = np.minimum(1, col * (albedo / (col @ bm.LUMA).mean()))
        rough = np.full((size, size), mean, np.float32) if rough is None else np.clip((rough - rough.mean()) * .7 + mean, .05, .98)
        ao = np.ones((size, size), np.float32) if ao is None else ao
        half = lambda v: cv2.resize(v, (size // 2, size // 2), interpolation=cv2.INTER_AREA)
        bm.save(OUT / f'tex/{name}_col.webp', bm.bytes8(bm.encode_srgb(col)), quality=74, method=4)
        bm.save(OUT / f'tex/{name}_nrm.jpg', bm.bytes8(normal), quality=76, subsampling=0)
        bm.save(OUT / f'tex/{name}_mat.jpg', bm.bytes8(half(np.dstack([rough, ao, np.zeros_like(ao)]))), quality=72, subsampling=0, keep_rgb=True, optimize=True)


def circles(b):
    """what a car can run into, for the generator: middle (x, z of the game), reach, top. A long block is a row of circles as wide as it is, or there would be a wall of air beside it"""
    if b.c[2] - b.r[2] > 1.2:
        return []       # it lies on others, higher than a car
    k = int(b.r[1] > b.r[0])
    long, short = b.r[k], b.r[1 - k]
    along = b.R[:2, k] / np.linalg.norm(b.R[:2, k])
    n = 1 + int(np.ceil((long - short) * 2 / (short * .9)))
    return [[round(float(v), 2) for v in (b.c[0] + along[0] * q, -(b.c[1] + along[1] * q), short, b.c[2] + b.r[2] * (1 - .3 * abs(q) / long))] for q in (np.linspace(short - long, long - short, n) if n > 1 else [0])]


def build(name):
    parts, clay = THINGS[name], name.startswith('termite')
    glb = P.GLB()
    nodes, meshes, counts = [], [], []
    size = None
    for lod in range(3):
        m = mound(parts, lod) if clay else pile(parts, lod)
        xyz = np.array(m.pos)
        if lod == 0:
            size = xyz.max(0) - np.minimum(xyz.min(0), [1e9, 0, 1e9])
            size[1] = xyz[:, 1].max()
        meshes.append({'name': f'{name}_lod{lod}', 'primitives': [glb.primitive(m, 0)]})
        nodes.append({'name': f'lod{lod}', 'mesh': lod})
        counts.append(len(m.faces) // 3)
    glb.write(OUT / f'{name}.glb', nodes, meshes, [{'name': 'bark', 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': .8}}])
    tex = 'termite' if clay else 'granite'
    index = json.loads((OUT / 'rocks.json').read_text())
    index[name] = {'file': f'{name}.glb', 'places': ['savanna'], 'sizeMeters': [round(float(v), 4) for v in size], 'collisionRadius': round(hypot(size[0], size[2]) / 2, 4),
                   'textures': {k: f'tex/{tex}_{k}.{e}' for k, e in (('col', 'webp'), ('nrm', 'jpg'), ('mat', 'jpg'))}, 'triangles': counts, 'source': 'formula'}
    tmp = OUT / '.rocks.json'
    tmp.write_text(json.dumps(index, indent=2) + '\n')
    tmp.replace(OUT / 'rocks.json')
    print(name, counts, index[name]['sizeMeters'], (OUT / f'{name}.glb').stat().st_size // 1024, 'KB', flush=True)
    if not clay:
        for b in parts:
            for ring in circles(b):
                print('   block', ring)
    if name in REST:
        tops = np.concatenate([b.at(d.reshape(-1, 3)) for b in parts for d in cube(40)])
        for x, y, turn in REST[name]:
            under = tops[np.hypot(tops[:, 0] - x, tops[:, 1] - y) < .85]
            top = under[under[:, 2] > under[:, 2].max() - .5]
            fit = np.linalg.lstsq(np.c_[top[:, 0] - x, top[:, 1] - y, np.ones(len(top))], top[:, 2], rcond=None)[0]
            print('   rest', dict(x=x, y=round(float(fit[2]), 3), z=-y, slope=[round(float(fit[0]), 3), round(float(-fit[1]), 3)], turn=turn, rough=round(float(np.std(top[:, 2] - np.c_[top[:, 0] - x, top[:, 1] - y, np.ones(len(top))] @ fit)), 3)))


if __name__ == '__main__':
    args = sys.argv[1:]
    if '--textures' in args:
        args.remove('--textures')
        textures()
    for name in args or THINGS:
        build(name)
