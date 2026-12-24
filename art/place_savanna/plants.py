"""The trees and grasses of the plains, built with the tools of art/plants/build.py.
acacia_01  umbrella thorn, wide and flat; acacia_02  an old one with a second storey; acacia_03  a young one, layered like shelves
oatgrass_01, _02  tall dry grass with hanging heads
Run from the root of the checkout: python art/place_savanna/plants.py [name ...]"""
import importlib.util
import json
import sys
from math import atan2, cos, pi, sin, sqrt, tau
from pathlib import Path
from random import Random

at = Path(__file__).resolve().parents[1] / 'plants/build.py'
spec_ = importlib.util.spec_from_file_location('plant_tools', at)
P = importlib.util.module_from_spec(spec_)
sys.modules['plant_tools'] = P      # the dataclass in there looks its own module up
spec_.loader.exec_module(P)
Mesh, Plant, add, sub, mul, mix, radial, unit = P.Mesh, P.Plant, P.add, P.sub, P.mul, P.mix, P.radial, P.unit


def crooked(rng, a, b, n, sag, kink):
    """A limb from a to b that starts steeply and levels out, with a bend at every old fork."""
    out = []
    for i in range(n + 1):
        t = i / n
        p = mix(a, b, t)
        rise = sin(pi * t) * sag
        w = kink * sin(pi * t)
        out.append((p[0] + rng.uniform(-w, w), p[1] + rng.uniform(-w, w), p[2] + rise + rng.uniform(-w, w) * .5))
    return out


def roof(rng, centre, radius, height, count, dome, thick, turn):
    """Where the cushions of one storey lie: an even spiral, denser at the rim, a little uneven, with bites taken out of it."""
    bites = [(turn + rng.uniform(0, tau), rng.uniform(.10, .22)) for _ in range(3)]
    out = []
    for i in range(count):
        f = sqrt((i + .4) / count) ** .9
        phi = turn + i * 2.39996 + rng.uniform(-.2, .2)
        edge = 1 + .10 * sin(phi * 3 + turn) + .07 * sin(phi * 5 + 2 * turn)
        for a, depth in bites:
            d = abs((phi - a + pi) % tau - pi)
            edge -= depth * max(0, 1 - d / .32)
        reach = radius * f * edge * rng.uniform(.93, 1.04)
        z = height - dome * f * f + rng.uniform(-.5, .5) * thick
        out.append((centre[0] + cos(phi) * reach, centre[1] + sin(phi) * reach, z, phi, f))
    return out


SHAPES = {
    # storeys: (offset out, direction, radius, height, cushions, dome, thickness); fork = height of the first fork; limbs per storey
    'acacia_01': dict(fork=.30, lean=.10, limbs=(5,), storeys=[(0, 0, 1.0, .945, 74, .075, .055)], cushion=1.06),
    'acacia_02': dict(fork=.24, lean=.07, limbs=(5, 2), storeys=[(.08, .4, .92, .950, 66, .070, .050), (.56, 3.3, .46, .665, 21, .040, .040)], cushion=1.10),
    'acacia_03': dict(fork=.34, lean=.05, limbs=(3, 3, 2), storeys=[(.05, 1.1, .74, .955, 26, .055, .040), (.30, 4.0, .78, .745, 27, .045, .035), (.34, .9, .62, .560, 17, .040, .030)], cushion=.80),
}


def acacia(spec, lod):
    shape = SHAPES[spec.name]
    rng = Random(spec.seed)
    wood, leaf = Mesh(), Mesh()
    h, r, trunk = spec.height, spec.radius, spec.trunk
    turn = rng.uniform(0, tau)
    sides = (8, 6, 4)[lod]
    fork = radial(turn, h * shape['lean'], h * shape['fork'])
    bend = radial(turn + 1.9, h * .022, h * shape['fork'] * .52)
    stem = [(0, 0, -.30), (0, 0, .02), radial(turn + 2.4, h * .006, h * .055), add(mix((0, 0, 0), fork, .42), (bend[0], bend[1], 0)), fork]
    wood.tube(stem, [trunk * 1.75, trunk * 1.45, trunk * 1.10, trunk * .94, trunk * .90], (12, 8, 6)[lod], .2, bark_scale=.55, rotation=turn)
    for i in range((5, 4, 0)[lod]):      # the foot spreads over the ground
        phi = turn + i * tau / (5, 4, 1)[lod] + .3
        wood.tube([radial(phi, trunk * .55, trunk * 1.9), radial(phi, trunk * 1.45, trunk * .45), radial(phi, trunk * 2.7, -.10)], [trunk * .50, trunk * .36, .02], (5, 4, 3)[lod], .23, bark_scale=.7)
    cushions = []
    for (off, side, wide, high, count, dome, thick), limbs in zip(shape['storeys'], shape['limbs']):
        centre = radial(turn + side, r * off)
        plates = roof(rng, centre, r * wide, h * high, count, h * dome, h * thick, turn + side)
        groups = [[] for _ in range(limbs)]
        for p in plates:
            k = int(((p[3] - turn) % tau) / tau * limbs + rng.uniform(-.16, .16)) % limbs
            groups[k].append(p)
        for g in groups:
            if not g:
                continue
            phase = rng.random()
            m = tuple(sum(q[i] for q in g) / len(g) for i in range(3))
            # a limb goes up steeply and out, dividing on its way: first to the middle of its share, then to three or four ribs
            low = add(fork, (0, 0, -h * .03 * rng.random()))
            knee = (fork[0] + (m[0] - fork[0]) * .56, fork[1] + (m[1] - fork[1]) * .56, fork[2] + (m[2] - fork[2]) * rng.uniform(.60, .70))
            width = trunk * rng.uniform(.52, .66) * (1 if limbs > 2 else 1.12)
            path = crooked(rng, low, knee, 4, h * .012, h * .020)
            wood.tube(path, [width * (1 - .11 * i) for i in range(5)], sides, phase, sway=.25, bark_scale=.6, rotation=phase * 6)
            ribs = max(2, round(len(g) / 4.2))
            mid = atan2(m[1] - centre[1], m[0] - centre[0])
            g.sort(key=lambda q: (q[3] - mid + pi) % tau)
            for k in range(ribs):
                share = g[k * len(g) // ribs:(k + 1) * len(g) // ribs]
                e = tuple(sum(q[i] for q in share) / len(share) for i in range(3))
                start = path[3] if k % 2 else path[4]
                tip = (e[0], e[1], e[2] - h * thick * 1.0)
                rib = crooked(rng, start, tip, 3, h * .018, h * .014)
                w = width * rng.uniform(.42, .54)
                wood.tube(rib, [w, w * .80, w * .60, w * .36], max(3, sides - 2), phase, sway=.45, bark_scale=.6, rotation=k)
                for n, q in enumerate(share):
                    base = rib[2] if n % 2 else rib[3]
                    end = (q[0], q[1], q[2] - h * thick * .35)
                    if lod < 2 or n % 2 == 0:
                        middle = add(mix(base, end, .55), (0, 0, -h * .008))
                        wood.tube([base, middle, end], [w * .34, w * .20, .006], (4, 3, 3)[lod], phase, sway=.6, rotation=q[3])
                    cushions.append(((q[0], q[1], q[2]), q[3], shape['cushion'] * rng.uniform(.82, 1.20) * (1.06 - .16 * q[4]), phase))
    foliage(leaf, spec, lod, cushions)
    return wood, leaf


def foliage(leaf, spec, lod, cushions):
    """Thin cushions: most twigs lie nearly level and close the roof seen from above; every third stands up or hangs, so that the edge has a
    body when it is seen from the road, against the light."""
    budget = LEAVES[lod]
    total = sum(c[2] ** 1.5 for c in cushions)
    for i, (centre, phi, size, phase) in enumerate(cushions):
        d = Random(spec.seed + i * 1657 + (0, 7, 13)[lod])
        n = max(1, round(budget * size ** 1.5 / total))
        grow = size * (.92, 1.22, 1.95)[lod]
        for k in range(n):
            f = sqrt((k + .5) / n)
            a = phi + k * 2.39996 + d.uniform(-.35, .35)
            standing = k % 3 == 2
            reach = grow * d.uniform(.70, 1.02)
            start = add(centre, radial(a, size * f * .55, size * d.uniform(-.10, .07)))
            if standing:
                tip = add(start, radial(a + d.uniform(-.6, .6), reach * .72, reach * d.uniform(.10, .46)))
                roll = d.choice((-1, 1)) * d.uniform(1.0, 1.5)
            else:
                tip = add(start, radial(a + d.uniform(-.5, .5), reach, reach * d.uniform(-.08, .15)))
                roll = d.uniform(-.50, .50)
            deep = .40 if standing else .52
            leaf.card(start, tip, reach * d.uniform(.88, 1.10), roll, d.randrange(4), -reach * .07, (2, 2, 1)[lod],
                      deep + .24 * f, .62, .30, phase, radial(a, .30 + .38 * f, .78))


LEAVES = (1900, 780, 280)      # cards of a whole tree


def sheaf(spec, lod):
    """A bunch of tall grass: crossed and leaning pictures of whole sheaves; every one stands on the ground."""
    rng = Random(spec.seed)
    wood, leaf = Mesh(), Mesh()
    r, h = spec.radius, spec.height
    count = (13, 8, 4)[lod]
    for i in range(13):
        phi = i * 2.39996 + rng.uniform(-.4, .4)
        foot = radial(phi, r * .75 * sqrt(i / 13), -.05)
        lean, tall, roll, tile, phase = rng.uniform(.05, .34), rng.uniform(.70, 1.0), rng.uniform(0, pi), rng.randrange(4), rng.random()
        if i >= count:
            continue
        end = add(foot, radial(phi, h * lean, h * tall))
        first = len(leaf.pos)
        leaf.card(foot, end, h * tall * .92 * (1 + .12 * lod), roll, tile, h * .03, (3, 2, 1)[lod], .46, .95, .34, phase, radial(phi, .25, .95))
        for j in range(first, len(leaf.color)):      # the foot of the sheaf stands in the shade of its neighbours
            q = min(1, max(0, leaf.pos[j][1] / h))
            leaf.color[j] = (round(255 * (.34 + .66 * q ** .7)), *leaf.color[j][1:])
    return wood, leaf


PLANTS = [
    Plant('acacia_01', 'tree', 'umbrella', ('savanna',), 8.6, 6.6, .27, 13., 7411, 'pine_bark', 'acacia'),
    Plant('acacia_02', 'tree', 'umbrella', ('savanna',), 11.2, 7.6, .38, 15., 7737, 'pine_bark', 'acacia'),
    Plant('acacia_03', 'tree', 'umbrella', ('savanna',), 6.3, 3.3, .15, 7., 8069, 'pine_bark', 'acacia'),
    Plant('oatgrass_01', 'grass', 'grass', ('savanna',), .98, .42, 0., .9, 8719, '', 'oatgrass'),
    Plant('oatgrass_02', 'grass', 'grass', ('savanna',), 1.30, .55, 0., 1.1, 9049, '', 'oatgrass'),
]
P.umbrella = acacia
P.ground_plant = sheaf

if __name__ == '__main__':
    index = P.ASSETS / 'plants.json'
    data = json.loads(index.read_text())
    variants = {v['name']: v for v in data['variants']}
    for spec in PLANTS:
        if len(sys.argv) > 1 and spec.name not in sys.argv[1:]:
            continue
        variants[spec.name] = P.build(spec)
        print(spec.name, variants[spec.name]['triangles'], 'height', variants[spec.name]['height'], 'crown', variants[spec.name]['crownRadius'], flush=True)
    data['variants'] = list(variants.values())
    tmp = index.with_suffix('.json.new')
    tmp.write_text(json.dumps(data, indent=2) + '\n')
    tmp.replace(index)
