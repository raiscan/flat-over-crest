"""
Builds the plants that only the coast has, with the mesh and the file writer of art/plants/build.py, and enters them in plants.json.

    cache/ground/venv/bin/python art/place_coast/plants.py [name ...]

The thorn trees are combed by the wind: they lean along +X of the model, and the game turns that way inland (see `bent` in the species).
"""
from math import cos, hypot, pi, sin, sqrt, tau
from pathlib import Path
from random import Random
import json, sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "plants"))
import build as B
from build import Mesh, Plant, add, mix, mul, radial, unit


def ease(a, b, x):
    t = min(1., max(0., (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def thorn(spec, lod):
    """Short twisted trunk, limbs all streaming the same way, and a dense roof that rises from the windward side like a wedge."""
    rng = Random(spec.seed)
    wood, leaf = Mesh(), Mesh()
    h, r, trunk = spec.height, spec.radius, spec.trunk
    low = spec.name.endswith("_03") # the smallest one lies almost on the ground
    sides = (8, 5, 3)[lod]
    fork = (r * (.26 if not low else .36), rng.uniform(-.07, .07) * r, h * (.24 if not low else .22))
    stems = [(0., 0.)] if not spec.name.endswith("_02") else [(-.12, .13), (.14, -.12)]
    forks = []
    for k, (sx, sy) in enumerate(stems):
        top = add(fork, (sx * .9, sy * 2.2, (k - .5) * .12 * len(stems) if len(stems) > 1 else 0.))
        twist = rng.uniform(-.10, .10)
        path = [(sx - .05, sy, -.16), (sx, sy, .08), (sx + top[0] * .18, sy + twist, top[2] * .42), (sx + top[0] * .62, sy - twist * .6, top[2] * .80), top]
        w = trunk * (1. if len(stems) == 1 else .74)
        wood.tube(path, [w * 1.75, w * 1.25, w * 1.02, w * .92, w * .84], (10, 7, 5)[lod], .2, bark_scale=.7, rotation=spec.seed % 7 + k)
        forks.append((top, w))

    def roof(x): # height of the roof over the ground at x (in radii along the wind)
        return h * (.24 + .74 * ease(-.34, .66, x) ** .85 - .16 * ease(.72, 1.10, x))

    def floor(x): # and of its underside: it sweeps the grass on the side of the wind and lifts a little beyond the trunk
        return h * (.07 + .27 * ease(-.10, .75, x))

    def half(x): # half its width there
        return r * .60 * max(.05, sin(pi * min(1., max(0., (x + .20) / 1.32)))) ** .62

    # limbs: up out of the fork, then level, all of them away from the sea
    limbs = []
    for i in range(7):
        top, w = forks[i % len(forks)]
        f = (i + .5) / 7
        side = (1 if i % 2 else -1) * rng.uniform(.15, .95)
        x = -.10 + .98 * f + rng.uniform(-.06, .06)
        end = (x * r, side * half(x) * .72, roof(x) - h * rng.uniform(.12, .20))
        knee = add(mix(top, end, .46), (-r * .05 * (1 - f), 0, h * rng.uniform(.05, .13) * (1.2 - f)))
        width = w * rng.uniform(.46, .66)
        phase = rng.random()
        wood.tube([top, add(mix(top, knee, .5), (0, rng.uniform(-.08, .08), h * .02)), knee, mix(knee, end, .55), end],
                  [width, width * .84, width * .66, width * .44, width * .24], sides, phase, sway=.30, rotation=i * 1.3)
        limbs.append((knee, end, width, phase))

    # dead wood on the windward side: bare grey spikes that the salt has killed
    for i in range((7, 4, 2)[lod]):
        top, w = forks[i % len(forks)]
        x = -.30 + .05 * i
        at = mix(top, (r * .05, 0, h * .5), rng.uniform(.1, .7))
        tip = (x * r + rng.uniform(0, .2), rng.uniform(-.34, .34) * r, h * rng.uniform(.32, .58))
        wood.tube([at, add(mix(at, tip, .55), (0, 0, h * .03)), tip], [w * .20, w * .13, .004], 3, rng.random(), sway=.35, rotation=i)

    # cushions of twigs under the roof, denser on top
    count = 38
    for i in range(count):
        u = (i + .5) / count
        v = ((i * .61803) % 1.) * 2 - 1
        x = -.12 + 1.15 * u ** .88 + rng.uniform(-.03, .03)
        y = v * half(x) * .92
        dome = (y / half(x)) ** 2
        deep = ((i * .75488) % 1.) ** 1.25 # evenly from its top to its underside
        top_, bottom = roof(x) * (1 - .30 * dome) - h * .03, floor(x) + h * .05
        z = top_ - (top_ - bottom) * deep
        at = (x * r, y, z)
        knee, end, width, phase = min(limbs, key=lambda q: hypot(q[1][0] - at[0], q[1][1] - at[1]))
        base = mix(knee, end, rng.uniform(.35, .95))
        if lod < 2 or i % 2 == 0:
            wood.tube([base, add(mix(base, at, .55), (-.03, 0, -h * .02)), at], [width * .30, width * .18, .006], (4, 3, 3)[lod], phase, sway=.5, rotation=i)
        detail = Random(spec.seed + i * 1657 + (0, 7, 13)[lod])
        size = r * .30 * rng.uniform(.80, 1.2) * (.72 + .28 * sin(pi * min(1., u + .15)))
        cards = ((38, 15, 6) if not low else (28, 12, 5))[lod]
        for k in range(cards):
            f = sqrt((k + .5) / cards)
            a = k * 2.39996 + detail.uniform(-.3, .3)
            start = add(at, (cos(a) * size * f * .95, sin(a) * size * f * .80, size * detail.uniform(-.34, .30) * (1.1 - f)))
            long = h * detail.uniform(.115, .185) * (1., 1.32, 1.95)[lod]
            way = unit((.86, sin(a) * .42 * f + detail.uniform(-.30, .30), detail.uniform(-.10, .46) - .16 * f)) # combed: every twig points away from the sea
            tip = add(start, mul(way, long))
            roll = detail.uniform(-.5, .5) if k % 3 else detail.choice((-1, 1)) * detail.uniform(.8, 1.35)
            out = unit((.10 + cos(a) * f * .30, y / half(x) * .62 + sin(a) * f * .30, .84))
            leaf.card(start, tip, long * detail.uniform(.84, 1.08), roll, detail.randrange(4), -long * .10, (3, 2, 1)[lod],
                      .40 + .34 * min(1., max(0., (start[2] - z) / size + .6)), .62, .30, phase, out)
    return wood, leaf


def ground(spec, lod):
    rng = Random(spec.seed)
    wood, leaf = Mesh(), Mesh()
    r, h, p = spec.radius, spec.height, spec.profile
    if p == "gorse": # a dense dark cushion, yellow on the outside
        n = (74, 30, 13)[lod]
        for i in range(n):
            f = sqrt((i + .5) / n)
            phi = i * 2.39996 + rng.uniform(-.2, .2)
            up = sqrt(max(0., 1 - f * f * .92))
            foot = radial(phi, r * f * .60, h * .52 * up * rng.uniform(.25, 1.) - .02)
            long = (.52, .66, .92)[lod] * h * rng.uniform(.62, 1.05)
            way = unit(add(radial(phi + rng.uniform(-.4, .4), .25 + .85 * f), (.12, 0, .30 + 1.0 * up)))
            tip = add(foot, mul(way, long))
            leaf.card(foot, tip, long * rng.uniform(.80, 1.05), rng.uniform(-1.2, 1.2), i % 4, -long * .08, (3, 2, 1)[lod],
                      .42 + .40 * up * rng.random(), .34, .16, rng.random(), unit(add(radial(phi, .15 + .75 * f), (0, 0, .25 + .7 * up))))
            if lod == 0 and i % 4 == 0:
                wood.tube([radial(phi, r * .08, -.03), foot, mix(foot, tip, .6)], [h * .016, h * .010, h * .003], 3, rng.random(), sway=.3)
        return wood, leaf
    if p == "thrift": # a green cushion, and above it the pink heads
        n = (30, 13, 5)[lod]
        for i in range(n):
            phi = i * 2.39996 + rng.uniform(-.2, .2)
            f = sqrt((i + .4) / n)
            foot = radial(phi, r * f * .74, -.012)
            tip = add(foot, add(radial(phi, r * .34 * f), (0, 0, h * rng.uniform(.36, .52) * (1.1 - .55 * f))))
            leaf.card(foot, tip, r * rng.uniform(.60, .84) * (1 + .30 * lod), rng.uniform(-.5, .5), 1, r * .10, (2, 2, 1)[lod], .56, .30, .18, rng.random(), radial(phi, .5 * f, .85))
        n = (19, 9, 4)[lod]
        for i in range(n):
            phi = i * 2.39996 + 1.1
            f = sqrt((i + .5) / n)
            foot = radial(phi, r * f * .62, h * .06)
            tip = add(foot, add(radial(phi + rng.uniform(-.5, .5), r * .30 * f), (.03, 0, h * rng.uniform(.70, .98))))
            leaf.card(foot, tip, h * rng.uniform(.86, 1.05) * (1 + .22 * lod), rng.uniform(-1.4, 1.4), 0, h * .06, (2, 2, 1)[lod], .80, .80, .30, rng.random(), radial(phi, .30, .92))
        return wood, leaf
    if p in ("foxglove", "daisies"):
        tile = 2 if p == "foxglove" else 3
        n = ((9, 5, 3) if p == "foxglove" else (26, 12, 5))[lod]
        for i in range(n):
            phi = i * 2.39996 + rng.uniform(-.3, .3)
            f = sqrt((i + .4) / n)
            foot = radial(phi, r * f * .8, -.015)
            tall = h * rng.uniform(.62, 1.)
            tip = add(foot, add(radial(phi, r * .18 * f), (.05 * h, 0, tall)))
            for k in range(2 if p == "foxglove" else 1): # a tall one is seen from all sides: two cards crossed
                leaf.card(foot, tip, tall * (.62 if p == "foxglove" else .95) * (1 + .2 * lod * (p != "foxglove")), k * pi / 2 + rng.uniform(-.3, .3), tile, h * .03, (3, 2, 1)[lod], .72, .78, .26, rng.random(), radial(phi, .45, .78))
        return wood, leaf
    return original(spec, lod)


original = B.ground_plant
B.ground_plant = ground
grown = B.tree
B.tree = lambda spec, lod: thorn(spec, lod) if spec.profile == "thorn" else grown(spec, lod)
HOME = ("coast",)
PLANTS = [
    Plant("sea_thorn_01", "tree", "thorn", HOME, 3.9, 3.5, .17, 6.5, 71993, "pine_bark", "thorn"),
    Plant("sea_thorn_02", "tree", "thorn", HOME, 4.9, 4.3, .22, 8.0, 72019, "pine_bark", "thorn"),
    Plant("sea_thorn_03", "tree", "thorn", HOME, 2.3, 2.9, .13, 5.0, 72101, "pine_bark", "thorn"),
    Plant("gorse_01", "bush", "gorse", HOME, .95, .82, 0., 1.6, 72211, "pine_bark", "gorse"),
    Plant("gorse_02", "bush", "gorse", HOME, 1.45, 1.20, 0., 2.2, 72313, "pine_bark", "gorse"),
    Plant("thrift_01", "cover", "thrift", HOME, .19, .23, 0., .5, 72421, "", "shore"),
    Plant("thrift_02", "cover", "thrift", HOME, .15, .34, 0., .7, 72533, "", "shore"),
    Plant("foxglove_01", "cover", "foxglove", HOME, 1.12, .26, 0., .9, 72643, "", "shore"),
    Plant("sea_daisy_01", "cover", "daisies", HOME, .30, .36, 0., .8, 72727, "", "shore"),
    Plant("marram_01", "grass", "grass", HOME, .78, .42, 0., .7, 72823, "", "grass_dry"),
    Plant("sea_grass_01", "grass", "grass", HOME, .24, .30, 0., .6, 72931, "", "grass"),
    Plant("bracken_green_01", "fern", "bracken", HOME, .86, .88, 0., 1.3, 73039, "spruce_bark", "fern_green"),
]

if __name__ == "__main__":
    chosen = [q for q in PLANTS if q.name in sys.argv[1:]] if len(sys.argv) > 1 else PLANTS
    index = B.ASSETS / "plants.json"
    book = json.loads(index.read_text())
    kept = {v["name"]: v for v in book["variants"]}
    for spec in chosen:
        kept[spec.name] = made = B.build(spec)
        print(spec.name, made["triangles"], "height", made["height"], "crown", made["crownRadius"], flush=True)
    book["variants"] = list(kept.values())
    fresh = index.with_suffix(".json.new")
    fresh.write_text(json.dumps(book, indent=2) + "\n")
    fresh.replace(index)
