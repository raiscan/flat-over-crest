"""
Grows the trees of Hanamori: cherries (spreading, weeping, wild), cedar, bamboo, and what stands below them.

    python3 art/place_sakura/trees.py [name ...]

Uses the mesh and file tools of art/plants/build.py. A tree is grown once as a skeleton; the three detail levels are drawn from the same one,
so no limb is lost on the way. Writes assets/plants/<name>.glb and the entries in plants.json.
"""
import json, sys
from dataclasses import dataclass, field
from math import atan2, cos, hypot, pi, sin, sqrt, tau
from pathlib import Path
from random import Random
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'plants'))
from build import ASSETS, GLB, LIMIT, UP, Mesh, add, cross, dot, mix, mul, radial, sub, texture_maps, unit

@dataclass
class Limb: pts: list; radii: list; level: int; phase: float; sway: float = .5
@dataclass
class Puff: at: tuple; out: tuple; size: float; phase: float; rank: float # rank: 0 stays at every distance, 1 goes first
@dataclass
class Skeleton: limbs: list = field(default_factory=list); puffs: list = field(default_factory=list); strands: list = field(default_factory=list)

def grow(rng, at, phi, rise, length, steps, bend_up=0., curl=0., rough=.10, droop=0.):
    """a line that wanders: rise = angle above the horizon, bend_up = how much it turns up on its way, curl = sideways"""
    pts = [at]; d = length / steps
    for i in range(steps):
        t = (i + 1) / steps; a = phi + curl * t + rng.uniform(-rough, rough) * 1.6; e = rise + bend_up * t - droop * t * t + rng.uniform(-rough, rough); at = add(at, (cos(a) * cos(e) * d, sin(a) * cos(e) * d, sin(e) * d)); pts.append(at)
    return pts
def taper(r0, r1, n): return [r0 + (r1 - r0) * (i / (n - 1)) ** .85 for i in range(n)]
def on(pts, t): f = min(.9999, max(0., t)) * (len(pts) - 1); i = int(f); return mix(pts[i], pts[i + 1], f - i)
def heading(pts, t): i = min(len(pts) - 2, int(max(0., t) * (len(pts) - 1))); return unit(sub(pts[i + 1], pts[i]))
def flare(r, h=.5): return lambda z: r * (1 + .75 * max(0., 1 - z / h) ** 2)

def trunk_of(rng, height, r, lean, turn, steps=6, twist=.05):
    pts = [(0., 0., -.25)]; f = flare(r)
    for i in range(steps + 1): t = i / steps; z = height * t; q = add(radial(turn, lean * t ** 1.4), radial(turn + 1.7, twist * height * sin(t * pi * 1.4) * .5)); pts.append((q[0], q[1], z))
    return pts, [f(0) * 1.05] + [f(height * i / steps) * (1 - .20 * i / steps) for i in range(steps + 1)]

def clothe(sk, rng, pts, start, gap, size, lift=.35, low=.0, above=.26):
    """blossom along a branch, all round it but more on top: whoever stands below sees the wood run on into the flowers, and they begin small"""
    total = sum(sqrt(dot(sub(a, b), sub(a, b))) for a, b in zip(pts, pts[1:])); n = max(1, round(total * (1 - start) / gap))
    for i in range(n):
        t = start + (1 - start) * (i + rng.uniform(.2, .8)) / n; p = on(pts, t); a = rng.uniform(0, tau); q = rng.random(); out = unit((cos(a), sin(a), lift + low * -1 + rng.uniform(-.5, .9)))
        big = size * rng.uniform(.82, 1.18) * min(1., .55 + 1.3 * (i + .5) / n); sk.puffs.append(Puff(add(add(p, mul(out, size * .18)), (0, 0, big * above)), out, big, rng.random(), q))
    sk.puffs.append(Puff(pts[-1], heading(pts, 1), size * .95, rng.random(), 0.))

def spreading(seed, h, r, trunk, fork, limbs=6, low=.0):
    """An old street cherry: short stout trunk, limbs like the fingers of an open hand, flat wide crown whose edge hangs a little."""
    rng = Random(seed); sk = Skeleton(); turn = rng.uniform(0, tau); base, radii = trunk_of(rng, fork, trunk, fork * .16, turn); sk.limbs.append(Limb(base, radii, 0, .2, 0.)); top = base[-1]
    for i in range(limbs + 3):
        middle = i >= limbs; phi = turn + i * tau / limbs + rng.uniform(-.28, .28) if not middle else turn + 1.1 + (i - limbs) * tau / 3 + rng.uniform(-.4, .4)
        L = (r * rng.uniform(.98, 1.16) if not middle else (h - fork) * rng.uniform(.92, 1.04)); rise = rng.uniform(.62, .86) if not middle else (1.30, 1.02, 1.02)[i - limbs] + rng.uniform(-.06, .06)
        start = base[-1 - (i % 2)] if not middle else top; w = trunk * rng.uniform(.46, .60) * (1 if not middle else .8)
        pts = grow(rng, start, phi, rise, L, 9, 0., rng.uniform(-.55, .55), .11 if not middle else .07, (.98 + low) if not middle else .10); rad = taper(w, w * .10, len(pts)); sk.limbs.append(Limb(pts, rad, 0, rng.random(), .30)); clothe(sk, rng, pts, .50 if not middle else .30, .46, .80)
        side = rng.choice((-1, 1)); m = 8 if not middle else 5
        for j in range(m):
            t = .26 + .68 * (j + rng.uniform(.1, .9)) / m; p = on(pts, t); d = heading(pts, t); a = atan2(d[1], d[0]) + side * (rng.uniform(.55, 1.15) if not middle else rng.uniform(.9, 2.6)); side = -side; l = L * rng.uniform(.30, .44) * (1.12 - .55 * t)
            q = grow(rng, p, a, rng.uniform(.10, .50) - .25 * t, l, 5, .12, rng.uniform(-.4, .4), .14, .45); rw = w * (1 - .8 * t) * .55; sk.limbs.append(Limb(q, taper(rw, .008, len(q)), 1, rng.random(), .55)); clothe(sk, rng, q, .22, .38, .78)
            for k in range(3 if not middle else 2):
                tt = .25 + .60 * (k + rng.uniform(.1, .9)) / 3; b = heading(q, tt); c = atan2(b[1], b[0]) + rng.choice((-1, 1)) * rng.uniform(.5, 1.1); g = grow(rng, on(q, tt), c, rng.uniform(-.25, .75), l * rng.uniform(.30, .52), 3, .1, 0., .16, .3)
                sk.limbs.append(Limb(g, taper(rw * .42, .005, len(g)), 2, rng.random(), .75)); clothe(sk, rng, g, .15, .42, .74)
    return sk

def wild(seed, h, r, trunk):
    """A mountain cherry in the wood: one stem to the top, limbs that climb, an egg-shaped cloud."""
    rng = Random(seed); sk = Skeleton(); turn = rng.uniform(0, tau); base, radii = trunk_of(rng, h * .90, trunk, h * .07, turn, 9, .035); radii = [q * (1 - .86 * max(0, i - 1) / 9) for i, q in enumerate(radii)]; sk.limbs.append(Limb(base, radii, 0, .2, .10)); clothe(sk, rng, base, .74, .42, .84)
    n = 19
    for i in range(n):
        t = .27 + .66 * (i + rng.uniform(.1, .9)) / n; phi = turn + i * 2.39996 + rng.uniform(-.35, .35); envelope = sin(pi * min(1, (t - .16) / .92)) ** .7; L = r * envelope * rng.uniform(.95, 1.3); p = on(base, t); w = trunk * (1 - t) * rng.uniform(.42, .60)
        pts = grow(rng, p, phi, rng.uniform(.55, .85), L, 6, .20, rng.uniform(-.4, .4), .10, .45); sk.limbs.append(Limb(pts, taper(w, .010, len(pts)), 0 if L > r * .7 else 1, rng.random(), .45)); clothe(sk, rng, pts, .34, .40, .84)
        side = rng.choice((-1, 1))
        for j in range(5):
            tt = .28 + .64 * (j + rng.uniform(.1, .9)) / 5; d = heading(pts, tt); a = atan2(d[1], d[0]) + side * rng.uniform(.5, 1.1); side = -side; l = L * rng.uniform(.26, .44); q = grow(rng, on(pts, tt), a, rng.uniform(.1, .8), l, 4, .1, 0., .15, .3)
            sk.limbs.append(Limb(q, taper(w * .35, .006, len(q)), 1 if j % 2 else 2, rng.random(), .65)); clothe(sk, rng, q, .18, .40, .80)
    return sk

def weeping(seed, h, r, trunk, foot=1.0):
    """The one everybody stops for: limbs that rise like a fountain and long strands that fall from them almost to the ground."""
    rng = Random(seed); sk = Skeleton(); turn = rng.uniform(0, tau); base, radii = trunk_of(rng, h * .46, trunk, h * .05, turn, 7, .05); sk.limbs.append(Limb(base, radii, 0, .2, .05)); n = 14
    for i in range(n):
        t = .50 + .50 * i / (n - 1); phi = turn + i * 2.39996 + rng.uniform(-.25, .25); reach = r * (1.05 - .50 * (t - .5) * 2 * rng.uniform(.5, 1.1)); p = on(base, t); w = trunk * rng.uniform(.30, .44)
        pts = grow(rng, p, phi, .92 + .42 * (2 * t - 1) + rng.uniform(-.1, .1) if i < n - 2 else 1.5, reach * (1.45 + .35 * (2 * t - 1)) if i < n - 2 else h * .42, 8, 0., rng.uniform(-.3, .3), .07, rng.uniform(1.75, 2.10) if i < n - 2 else 1.3); sk.limbs.append(Limb(pts, taper(w, .012, len(pts)), 0, rng.random(), .35)); clothe(sk, rng, pts, .42, .44, .62)
        side = 1
        for j in range(6):
            tt = .30 + .62 * (j + rng.uniform(.1, .9)) / 6; d = heading(pts, tt); a = atan2(d[1], d[0]) + side * rng.uniform(.45, 1.15); side = -side; l = reach * rng.uniform(.22, .42); q = grow(rng, on(pts, tt), a, rng.uniform(.25, .65), l, 4, 0., 0., .12, 1.4); sk.limbs.append(Limb(q, taper(w * .35, .006, len(q)), 1, rng.random(), .55)); clothe(sk, rng, q, .3, .55, .60)
            for k in range(3): sk.strands.append((on(q, .35 + .32 * k), rng.random(), rng.random()))
        for k in range(9): sk.strands.append((on(pts, .34 + .66 * (k + rng.random()) / 9), rng.random(), rng.random()))
    sk.foot = foot; return sk

def wood_of(sk, lod, scale=.62):
    m = Mesh()
    for l in sk.limbs:
        if l.level > (2, 1, 0)[lod]: continue
        cut = (1, .90, .80)[lod] if l.level == 0 and l is not sk.limbs[0] else 1. # from further off the outer half of a limb is only strokes between the flowers
        big = l.radii[0] > .16; sides = ((13, 8, 6) if big else (7, 5, 3) if l.level == 0 else (4, 3, 3) if l.level == 1 else (3, 3, 3))[lod]; pts, rad = l.pts[:max(3, round(len(l.pts) * cut))], l.radii[:max(3, round(len(l.pts) * cut))]
        if lod and len(pts) > 4 or l.level == 2: keep = [0, len(pts) // 3, 2 * len(pts) // 3, len(pts) - 1] if len(pts) > 6 and lod < 2 else [0, len(pts) // 2, len(pts) - 1]; pts, rad = [pts[k] for k in keep], [rad[k] for k in keep]
        m.tube(pts, rad, sides, l.phase, sway=l.sway, bark_scale=scale, rotation=l.phase * 6)
    return m

def blossom(m, sk, lod, seed, per=(4.6, 2.6, 1.3), grow_=(.76, 1.0, 1.38), centre=(0, 0, 4.), tight=1.):
    """many small fans of twigs that stand up and out from the branches, so that from below one sees the dark wood run through the flowers; the surface of the cloud is lit like a cloud, so each looks away from the middle"""
    for i, p in enumerate(sk.puffs):
        d = Random(seed * 7919 + i * 31 + lod); n = int(per[lod]) + (p.rank < per[lod] % 1)
        for k in range(n):
            away = unit(sub(p.at, centre)); v = unit(add(add(mul(p.out, .75), mul(away, .55)), (d.uniform(-.75, .75), d.uniform(-.75, .75), d.uniform(-.12, .85)))); s = p.size * grow_[lod] * d.uniform(.85, 1.15); a = add(p.at, mul(v, -s * .16)); depth = min(1., hypot(*sub(p.at, centre)[:2]) / 4.5)
            m.card(a, add(p.at, mul(v, s * .84)), s * d.uniform(.94, 1.14), d.uniform(-1.6, 1.6), d.randrange(4), -s * .16, (2, 1, 1)[lod], .70 + .24 * depth * (.5 + .5 * max(0., v[2])), .70, .55, p.phase, unit(add(mul(away, .95), mul(v, .30))))

def curtain(m, sk, lod, seed, foot):
    for i, (p, a, b) in enumerate(sk.strands):
        d = Random(seed * 104729 + i * 17); down = p[2] - foot - 2.4 * a * a - .3
        if down < .5: continue
        L = min(down, 1.4 + 4.2 * b); out = unit((p[0], p[1], 0.)); piece = (1.15, 1.7, 2.6)[lod]; n = max(1, round(L / piece)); piece = L / n; at = p; turn = d.uniform(0, tau); wide = (.50, .74, 1.0)[lod]
        if lod == 1 and i % 5 > 2 or lod == 2 and i % 5 > 1: continue
        for k in range(n):
            f = (k + 1) / n; end = add(add(p, (0, 0, -L * f)), mul(out, .10 * L * (1 - (1 - f) ** 2))); end = add(end, (d.uniform(-.05, .05), d.uniform(-.05, .05), 0.)); over = mix(at, end, 1.10)
            for q in range(2 if lod == 0 else 1): m.card(at, over, wide * d.uniform(.85, 1.2) * (1. if k < n - 1 or n < 2 else .72), turn + q * 1.5 + k * .35, d.randrange(4), piece * .03, (2, 2, 1)[lod], .62 + .25 * f, .55 + .40 * f, .75, a, unit(add(out, (d.uniform(-.4, .4), d.uniform(-.4, .4), .25))))
            at = end

# ---- cedar, bamboo and the small things
def cedar(seed, h, r, trunk, lod, bare=.42):
    """Sugi, planted for timber: a mast without a branch for the first ten metres, then a dark, narrow, tufted cone."""
    rng = Random(seed); wood, leaf = Mesh(), Mesh(); turn = rng.uniform(0, tau); stem = lambda t: add(radial(turn, h * .012 * t ** 2, h * t), radial(turn + 1.6, h * .006 * sin(t * 7)))
    ts = [-.012, 0., .012, .03, .06] + [.06 + .94 * i / (13, 8, 4)[lod] for i in range(1, (14, 9, 5)[lod])]; f = flare(trunk, 1.3); wood.tube([stem(t) for t in ts], [f(max(0., t) * h) * max(.03, 1 - max(0, t)) ** .80 for t in ts], (14, 9, 6)[lod], .1, bark_scale=.5, rotation=turn)
    n = 66
    for i in range(n):
        q = (i + rng.uniform(.1, .9)) / n; t = bare + (1 - bare) * q; phi = turn + i * 2.39996 + rng.uniform(-.4, .4); L = r * ((1 - q) ** .62 * (.80 + .25 * sin(i * 1.3)) + .10) * rng.uniform(.75, 1.15) * (1. if q > .10 else .45 + 5.5 * q); p = stem(t); phase = rng.random(); tip = add(p, radial(phi, L, L * rng.uniform(-.28, .10))); up = add(tip, (0, 0, L * .16)); mid = add(mix(p, tip, .55), (0, 0, -L * .06))
        if lod < 2: wood.tube([p, mid, up], [trunk * .20 * (1 - q * .7), trunk * .11 * (1 - q * .7), .006], (4, 3)[lod], phase, sway=.4, rotation=phi)
        d = Random(seed + i * 977)
        for k in range((15, 7, 3)[lod]): # tufts: thick upturned tails
            g = (.36 + .64 * (k + d.random()) / (15, 7, 3)[lod]); a = phi + d.uniform(-1.0, 1.0) * (1.1 - .5 * g); s = (.62 + L * .30) * (1.08 - .42 * q ** 2) * (1., 1.30, 1.75)[lod] * d.uniform(.8, 1.15); at = add(on([p, mid, up], g), (0, 0, d.uniform(-.10, .06) * L)); v = unit((cos(a), sin(a), d.uniform(.02, .62)))
            leaf.card(add(at, mul(v, -s * .25)), add(at, mul(v, s * .75)), s * d.uniform(.62, .86), d.uniform(-1.5, 1.5), d.randrange(4), s * .14, (3, 2, 1)[lod], .40 + .42 * g, .45, .22, phase, unit(add(radial(phi, .8), (0, 0, .5))))
    for j in range(3): leaf.card(stem(.94), add(stem(1.), (0, 0, h * .012)), r * .34, j * pi / 3, j, 0., (2, 1, 1)[lod], .7, .5, .25, .5, UP)
    for i in range((12, 7, 0)[lod]): # dead stubs
        t = .10 + (bare - .10) * (i + .5) / (12, 7, 1)[lod]; a = i * 2.4 + turn; p = stem(t); l = trunk * rng.uniform(1.4, 4.); wood.tube([p, add(p, radial(a, l, -l * .2))], [trunk * .12, .006], 3, .3, rotation=a)
    return wood, leaf

def bamboo(seed, h, spread, count, lod, arch=.20):
    """A stand of moso bamboo: smooth green poles close together, bare below, feathery and bowed above."""
    rng = Random(seed); wood, leaf = Mesh(), Mesh()
    for i in range(count):
        a = i * 2.39996 + rng.uniform(-.4, .4); d = spread * sqrt((i + .3) / count); foot = (cos(a) * d, sin(a) * d, 0.); H = h * rng.uniform(.78, 1.04); lean = rng.uniform(0, tau); bow = H * arch * rng.uniform(.6, 1.35); r = rng.uniform(.045, .062); phase = rng.random()
        def pole(t, foot=foot, lean=lean, H=H, bow=bow): return add(foot, (cos(lean) * bow * max(0., t) ** 2.7, sin(lean) * bow * max(0., t) ** 2.7, H * (t - .10 * t ** 4)))
        steps = (15, 8, 4)[lod]; ts = [-.02] + [k / steps for k in range(steps + 1)]; joints = H / .36
        wood.tube([pole(t) for t in ts], [r * (1 - .86 * max(0., t) ** 1.3) for t in ts], (8, 5, 3)[lod], phase, sway=.75, rotation=phase * 6, vertical_uv=[t * joints / 4 for t in ts])
        n = (24, 14, 8)[lod]
        for k in range(n):
            t = .40 + .60 * (k + rng.random()) / n; p = pole(t); b = k * 2.39996 + phase * 6 + rng.uniform(-.5, .5); L = (.55 + 1.35 * sin(pi * min(1, (t - .30) / .78))) * rng.uniform(.75, 1.2); e = add(p, radial(b, L * .80, L * rng.uniform(.10, .55)))
            if lod == 0: wood.tube([p, e], [r * .16, .003], 3, phase, sway=.85, rotation=b)
            for q in range((3, 2, 1)[lod]):
                at = mix(p, e, (.30, .62, .95)[q] if lod < 2 else .5); s = L * (.92, 1.12, 1.65)[lod] * rng.uniform(.75, 1.1); v = unit((cos(b + (q - 1) * .7), sin(b + (q - 1) * .7), rng.uniform(-.75, .10)))
                leaf.card(at, add(at, mul(v, s)), s * rng.uniform(.70, .95), rng.uniform(-1.1, 1.1), rng.randrange(4), s * .16, (2, 1, 1)[lod], .55 + .35 * (t - .4), .85, .75, phase, unit(add(radial(b, .7), (0, 0, .7))))
    return wood, leaf

def low(seed, h, r, stems, lod, card=1., rise=(.4, 1.), blade=False, dome=False):
    """a clump of cards on the ground: dwarf bamboo, rape in flower, azalea"""
    rng = Random(seed); wood, leaf = Mesh(), Mesh(); n = max(4, round(stems * (1, .55, .28)[lod]))
    for i in range(n):
        a = i * 2.39996 + rng.uniform(-.3, .3); f = sqrt((i + .4) / n); p = radial(a, r * f * .72, -.02); H = h * (rng.uniform(*rise) if not dome else sqrt(max(.10, 1 - .85 * f * f)) * rng.uniform(.9, 1.05)); out = radial(a, 1.); s = H * card * (1, 1.12, 1.3)[lod]; tip = add(p, add(mul(out, r * .38 * rng.uniform(.4, 1.1)), (rng.uniform(-.1, .1) * r, rng.uniform(-.1, .1) * r, H)))
        leaf.card(p, tip, s, rng.uniform(-1.4, 1.4), rng.randrange(4), -s * .10, (2, 1, 1)[lod], .45 + .35 * f, .75, .45, rng.random(), unit(add(mul(out, .55), (0, 0, .8))), blade)
    return wood, leaf

def hedge(seed, long, wide, h, lod):
    """A piece of a clipped row of tea along local x: smooth as a loaf from afar, single leaves on top from close by. Below, bare stems in the shade."""
    rng = Random(seed); wood, leaf = Mesh(), Mesh(); n, m = ((10, 8), (6, 5), (5, 4))[lod]; half = wide / 2
    for i in range(n):
        for j in range(m):
            x = long * ((i + .5) / n - .5) + rng.uniform(-.3, .3) * long / n; a = pi * (j + .5 + rng.uniform(-.25, .25)) / m; up = sin(a) ** .55; out = (0., cos(a), sin(a)); foot = (x, half * .55 * cos(a), h * .30 * up); s = (.60, .78, 1.05)[lod] * rng.uniform(.88, 1.12); tip = (x + rng.uniform(-.05, .05), half * cos(a) * .98, h * (.26 + .72 * up) * rng.uniform(.97, 1.03)); tilt = rng.uniform(-1.3, 1.3)
            leaf.card(foot, tip, s, tilt, rng.randrange(4), -s * .16, (2, 1, 1)[lod], .30 + .65 * up, .30, .12, rng.random(), unit(add(out, (0, 0, .35))))
            if lod < 2 and abs(j - (m - 1) / 2) < 1.6: b = add(tip, (rng.uniform(-.12, .12), rng.uniform(-.10, .10), -.07)); leaf.card(add(b, (-s * .5, 0, -.05)), add(b, (s * .5, 0, .02)), s * .9, pi / 2 + rng.uniform(-.3, .3), rng.randrange(4), s * .05, 1, 1., .30, .12, rng.random(), (0, 0, 1)) # the clipped top
    for i in range((9, 5, 0)[lod]): x = long * rng.uniform(-.46, .46); y = half * rng.uniform(-.5, .5); wood.tube([(x, y, -.12), (x + rng.uniform(-.1, .1), y * 1.3, h * .45)], [.016, .010], 3, rng.random(), sway=0., rotation=0.)
    return wood, leaf

SPECS = {
    # name: (kind, bark, leaf, spacing, scale, hue, brightness, make(lod))
    'sakura_spread_01': ('tree', 'sakura_bark', 'sakura', 9., (.86, 1.14), (-5, 5), (.92, 1.08), lambda s: s('spreading', 4127, 9.2, 5.9, .33, 2.65, low=-.24)),
    'sakura_spread_02': ('tree', 'sakura_bark', 'sakura', 8., (.84, 1.12), (-7, 4), (.92, 1.08), lambda s: s('spreading', 911, 8.0, 4.9, .25, 2.35, limbs=5, low=-.22)),
    'sakura_weep_01': ('tree', 'sakura_bark', 'sakura_weep', 9., (.90, 1.12), (-4, 4), (.94, 1.08), lambda s: s('weeping', 2203, 9.0, 4.9, .34)),
    'sakura_wild_01': ('tree', 'sakura_bark', 'sakura', 6., (.80, 1.15), (-9, 6), (.88, 1.10), lambda s: s('wild', 605, 12.5, 4.3, .24)),
    'cedar_01': ('tree', 'cedar_bark', 'spruce', 4., (.84, 1.14), (-9, 3), (.62, .86), lambda s: s('cedar', 71, 23.5, 2.5, .34)),
    'cedar_02': ('tree', 'cedar_bark', 'spruce', 4., (.84, 1.14), (-9, 3), (.62, .86), lambda s: s('cedar', 402, 18.5, 2.2, .26, bare=.30)),
    'bamboo_01': ('tree', 'bamboo_culm', 'bamboo', 2.2, (.84, 1.12), (4, 17), (.70, .92), lambda s: s('bamboo', 33, 12.5, .95, 7)),
    'bamboo_02': ('tree', 'bamboo_culm', 'bamboo', 2.0, (.84, 1.12), (4, 17), (.70, .92), lambda s: s('bamboo', 58, 10.5, .75, 5, arch=.42)),
    'sasa': ('bush', '', 'sasa', .9, (.75, 1.25), (-5, 6), (.82, 1.12), lambda s: s('low', 5, .62, .62, 34, card=.95)),
    'nanohana': ('cover', '', 'nanohana', .6, (.80, 1.25), (-4, 4), (.92, 1.10), lambda s: s('low', 9, .82, .42, 24, card=.72, rise=(.62, 1.))),
    'azalea': ('bush', '', 'azalea', 1.3, (.75, 1.30), (-14, 6), (.90, 1.10), lambda s: s('low', 13, .72, .78, 46, card=.62, dome=True)),
    # a tree for the game, although it reaches to the knee: only trees are still drawn when they are far away
    'tea': ('tree', 'sakura_bark', 'azalea', 1.9, (.94, 1.06), (-6, 10), (.96, 1.12), lambda s: s('hedge', 21, 1.95, 1.25, .82)),
}
def draw(what, lod, seed, *a, **k):
    if what in ('cedar', 'bamboo', 'low', 'hedge'):
        return {'cedar': cedar, 'bamboo': bamboo, 'low': low, 'hedge': hedge}[what](seed, *a, lod, **k)
    sk = {'spreading': spreading, 'wild': wild, 'weeping': weeping}[what](seed, *a, **k); h = a[0]; leaf = Mesh()
    if what == 'weeping': blossom(leaf, sk, lod, seed, (2.0, 1., .5), (1., 1.25, 1.7), (0, 0, h * .55)); curtain(leaf, sk, lod, seed, sk.foot)
    else: blossom(leaf, sk, lod, seed, *(((2.7, 2.4, .74), (.98, .98, 1.60)) if what == 'spreading' else ((5.5, 3.8, 1.15), (.88, .95, 1.48))), centre=(0, 0, h * .50))
    return wood_of(sk, lod), leaf

def build(name):
    kind, bark, leaf, spacing, scale, hue, bright, make = SPECS[name]; glb = GLB(); nodes, meshes, tex, materials, counts = [], [], {}, [], []
    if bark: tex['bark'] = texture_maps(bark); materials.append({'name': 'bark', 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': .8}})
    tex['leaf'] = texture_maps(leaf); materials.append({'name': 'leaf', 'alphaMode': 'MASK', 'alphaCutoff': .5, 'doubleSided': True, 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': .78}})
    for lod in range(3):
        parts = make(lambda what, *a, **k: draw(what, lod, *a, **k)); tris = [len(m.faces) // 3 for m in parts]; counts.append(sum(tris)); most = max(len(m.pos) for m in parts)
        if sum(tris) > LIMIT[kind][lod] or most > 65535: raise SystemExit(f'{name} lod{lod}: {tris} triangles, limit {LIMIT[kind][lod]}, {most} points')
        if lod == 0:
            ys = [p[1] for m in parts for p in m.pos]; height = max(ys); crown = sorted(hypot(p[0], p[2]) for m in parts for p in m.pos)[-max(1, len(ys) // 200)]; print(f'  wood {tris[0]} leaf {tris[1]}', end='')
        names = [m['name'] for m in materials]; meshes.append({'name': f'{name}_lod{lod}', 'primitives': [glb.primitive(m, names.index(k)) for k, m in zip(('bark', 'leaf'), parts) if m.faces]}); nodes.append({'name': f'lod{lod}', 'mesh': lod})
    glb.write(ASSETS / f'{name}.glb', nodes, meshes, materials); trunk = {'sakura_spread_01': .33, 'sakura_spread_02': .25, 'sakura_weep_01': .34, 'sakura_wild_01': .24, 'cedar_01': .34, 'cedar_02': .26, 'bamboo_01': .8, 'bamboo_02': .65}.get(name, 0)
    print(f'  {name} {counts} height {height:.1f} crown {crown:.1f} {(ASSETS / f"{name}.glb").stat().st_size // 1024} KB', flush=True)
    return {'name': name, 'file': f'{name}.glb', 'kind': kind, 'places': ['sakura'], 'materials': tex, 'height': round(height, 3), 'crownRadius': round(crown, 3), 'trunkRadiusAt1m': trunk, 'triangles': dict(zip(('lod0', 'lod1', 'lod2'), counts)), 'spacing': spacing, 'scaleRange': list(scale), 'colorVariation': {'hueDegrees': list(hue), 'brightness': list(bright)}, **({'bloom': 1} if name.startswith('sakura') else {})}

if __name__ == '__main__':
    index = ASSETS / 'plants.json'; made = [build(n) for n in sys.argv[1:] or SPECS]; data = json.loads(index.read_text()); variants = {v['name']: v for v in data['variants']}; variants.update({m['name']: m for m in made}); new = index.with_suffix('.json.new'); new.write_text(json.dumps({'version': 1, 'variants': list(variants.values())}, indent=2) + '\n'); new.replace(index)
