"""The gum trees of the red land, built with the tools of art/plants/build.py: white trunks that lean and fork, and leaves only at the very ends, with sky between them.
gum_01  an old one beside the creek;  gum_02  a young, thin one
--sheets makes their pictures first: gum (long leaves like sickles that hang straight down) and gum_bark, from a CC0 scan (python art/place_savanna/fetch.py ground bark_bluegum 1024).
Run from the root of the checkout: python art/place_outback/plants.py [--sheets <folder to look at>] [name ...]"""
import importlib.util
import json
import math
import sys
from math import atan2, cos, pi, sin, sqrt, tau
from pathlib import Path
from random import Random

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[2]
at = importlib.util.spec_from_file_location('plant_tools', ROOT / 'art/plants/build.py'); P = importlib.util.module_from_spec(at); sys.modules['plant_tools'] = P; at.loader.exec_module(P)
Mesh, Plant, add, mix, radial = P.Mesh, P.Plant, P.add, P.mix, P.radial
LEAVES = (1500, 620, 230)      # cards of a whole tree


def limb(rng, a, b, n, sag, kink):
    out = []
    for i in range(n + 1):
        t = i / n; w = kink * sin(pi * t); p = mix(a, b, t); out.append((p[0] + rng.uniform(-w, w), p[1] + rng.uniform(-w, w), p[2] - sag * sin(pi * t) + rng.uniform(-w, w) * .5))
    return out


def gum(spec, lod):
    """A trunk that leans one way and comes back, three or four limbs that climb steeply and spread, each ending in a few loose heads of leaves"""
    rng = Random(spec.seed); wood, leaf = Mesh(), Mesh(); h, r, trunk = spec.height, spec.radius, spec.trunk; turn = rng.uniform(0, tau); sides = (10, 7, 4)[lod]; old = spec.name == 'gum_01'
    fork = add(radial(turn, h * .075), (0, 0, h * (.34 if old else .42))); belly = add(radial(turn + pi, h * .022), (0, 0, h * .17))
    wood.tube([(0, 0, -.4), (0, 0, .05), radial(turn + pi, h * .008, h * .07), belly, add(mix(belly, fork, .6), radial(turn, h * .012)), fork], [trunk * 1.7, trunk * 1.35, trunk * 1.08, trunk, trunk * .94, trunk * .92], (14, 9, 5)[lod], .2, bark_scale=.42, rotation=turn)
    heads = []; count = 4 if old else 3
    for i in range(count):
        a = turn + i * tau / count + rng.uniform(-.35, .35); out = r * rng.uniform(.42, .62); top = h * rng.uniform(.66, .80); start = add(fork, (0, 0, -h * .02 * i)); end = add((fork[0], fork[1], 0), radial(a, out, top)); w = trunk * rng.uniform(.50, .66); way = limb(rng, start, end, 4, -h * .02, h * .022)
        wood.tube(way, [w * (1 - .13 * k) for k in range(5)], sides, rng.random(), sway=.3, bark_scale=.5, rotation=a)
        for j in range((3 if old else 2) + (i % 2)):
            b = a + (j - 1) * rng.uniform(.55, .9); s = way[2 + min(2, j)]; reach = r * rng.uniform(.30, .52); tip = add(s, radial(b, reach, h * rng.uniform(.10, .22))); q = w * rng.uniform(.34, .46); rib = limb(rng, s, tip, 3, -h * .012, h * .014)
            wood.tube(rib, [q, q * .72, q * .46, q * .20], max(3, sides - 3), rng.random(), sway=.55, bark_scale=.5, rotation=b)
            for k in range(3):      # a head is flat above, open below, and leans outwards
                c = add(mix(rib[1 + min(2, k)], tip, .35 + .3 * k), radial(b + rng.uniform(-1.2, 1.2), r * rng.uniform(.04, .16), h * rng.uniform(-.01, .06)))
                if lod < 2: wood.tube([rib[2], mix(rib[2], c, .6), c], [q * .30, q * .18, .005], 3, rng.random(), sway=.7)
                heads.append((c, r * rng.uniform(.20, .31), rng.random()))
    total = sum(s ** 1.5 for _, s, _ in heads)
    for i, (c, size, phase) in enumerate(heads):
        d = Random(spec.seed + i * 911 + (0, 7, 13)[lod]); n = max(2, round(LEAVES[lod] * size ** 1.5 / total)); grow = size * (1.0, 1.32, 2.0)[lod]
        for k in range(n):      # twigs spring outwards and bend over: the leaves hang from them
            f = sqrt((k + .5) / n); a = k * 2.39996 + d.uniform(-.35, .35); start = add(c, radial(a, size * f * .50, size * (.42 * (1 - f * f) + d.uniform(-.12, .10)))); reach = grow * d.uniform(.55, .86); tip = add(start, radial(a + d.uniform(-.5, .5), reach * d.uniform(.45, .85), -reach * d.uniform(.10, .62)))
            leaf.card(start, tip, reach * d.uniform(.75, 1.0), d.uniform(-1.3, 1.3), d.randrange(4), -reach * .10, (2, 2, 1)[lod], .46 + .28 * f, .75, .45, phase, radial(a, .35 + .35 * f, .75))
    return wood, leaf


PLANTS = [Plant('gum_01', 'tree', 'umbrella', ('outback',), 11.2, 4.9, .36, 11., 9311, 'gum_bark', 'gum'), Plant('gum_02', 'tree', 'umbrella', ('outback',), 8.0, 2.7, .15, 7., 9437, 'gum_bark', 'gum')]
P.umbrella = gum


def sheets(look):
    """the picture of the leaves, painted one by one as in art/place_savanna/leafsheets.py, and the bark: pale, smooth, with a few grey scars"""
    tool = {'__name__': 'leaves'}; source = (ROOT / 'art/plants/leaves.py').read_text(encoding='utf-8'); exec(compile(source.rsplit('\nmain()', 1)[0], 'leaves.py', 'exec'), tool)
    lin, ovate, curve, along, inside, pick = (tool[k] for k in ('lin', 'ovate', 'curve', 'along', 'inside', 'pick')); tool['cv2'].setNumThreads(1); green = [((118, 132, 84), 4), ((98, 116, 72), 4), ((142, 148, 98), 2), ((150, 122, 74), 1), ((86, 102, 66), 3)]; sickle = ovate(.115, .36, 1.3)

    def twig(s):
        r = s.r; p, a = curve(.5, .015, math.pi / 2, .90, r.uniform(-.3, .3), wobble=.35, r=r); s.twig(p, .0050, .0016, lin((150, 112, 84)), .5); side = 1
        for i in range(int(r.integers(30, 38))):
            t = .10 + .88 * i / 36; x, y, b = along(p, a, min(.99, t)); g = b + side * math.radians(r.uniform(28, 85)); l = r.uniform(.12, .21) * (1.1 - .35 * t); s.leaf(x, y, g, l, sickle, pick(r, green) * r.uniform(.8, 1.2), float(r.uniform(.2, .8)), fore=1.0, tilt=(float(r.normal(0, .25)), float(r.normal(.1, .25))), fold=.10, bend=-side * r.uniform(.3, .9), veins=2, rib=.30, through=.45, rough=.42); side = -side
    tool['SHEETS'].clear(); tool['SHEETS'].update(gum=twig); tool['GAIN'].update(gum=1.0); tool['CELL'], tool['N'] = 1024, 1024 * tool['OVER']; sys.argv = ['leaves.py', 'gum', '--look', look]; tool['main']()
    import cv2
    import numpy as np
    raw, out, full = ROOT / 'cache/ground/raw/bark_bluegum', ROOT / 'assets/plants/tex', [cv2.IMWRITE_JPEG_QUALITY, 82, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444]
    read = lambda key: cv2.resize(cv2.imread(str(next(raw.glob(key + '.*')))), (512, 1024), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    c = read('col') ** 2.2; g = c @ np.array([.0722, .7152, .2126], np.float32); g = g / g.mean(); pale = np.array([.56, .63, .68], np.float32) * np.clip(.62 + .38 * g, .30, 1.15)[..., None]; c = pale * .82 + c / c.mean((0, 1)) * pale.mean() * .18
    cv2.imwrite(str(out / 'gum_bark_col.webp'), np.clip(c ** (1 / 2.2) * 255 + .5, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 78]); cv2.imwrite(str(out / 'gum_bark_nrm.jpg'), (read('normal') * 255).astype(np.uint8), full); rough = read('rough')[..., 1]; cv2.imwrite(str(out / 'gum_bark_mat.jpg'), np.clip(np.dstack([np.zeros_like(rough), read('ao')[..., 1], rough * .75 + .12]) * 255, 0, 255).astype(np.uint8), full)


if __name__ == '__main__':
    args = sys.argv[1:]
    if '--sheets' in args: i = args.index('--sheets'); look = args[i + 1]; del args[i:i + 2]; sheets(look)
    index = P.ASSETS / 'plants.json'; data = json.loads(index.read_text(encoding='utf-8')); variants = {v['name']: v for v in data['variants']}
    for spec in PLANTS:
        if args and spec.name not in args: continue
        variants[spec.name] = P.build(spec); print(spec.name, variants[spec.name]['triangles'], 'height', variants[spec.name]['height'], 'crown', variants[spec.name]['crownRadius'], flush=True)
    data['variants'] = list(variants.values()); index.write_text(json.dumps(data, indent=2) + '\n', encoding='utf-8', newline='\n')
