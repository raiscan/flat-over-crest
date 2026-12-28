"""Everything that stands, hangs and grows in the Mud City: python art/place_medina/things.py [name ...] -> assets/props/medina.glb  (JOBS=4: that many at once)

Three models of each thing, name/0 near to name/2 far. What sits in a wall has its zero at the foot of the hole, in the plane of the wall, and looks along -z, out into the street;
the hole itself is cut by src/gfx/desert/city.ts, as wide and as high as OPENINGS in src/stage/place/earth.ts says. Far away the same thing is a flat picture in front of the hole.
A corner's colour is how much light it gets; the paint of a door or a cloth and the earth of the wall round it are chosen piece by piece in the game."""
import os
import sys
from math import atan2, cos, hypot, pi, sin, sqrt, tau
from multiprocessing import Pool
from pathlib import Path
from random import Random

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'art/place_sakura'))
import kit  # noqa: E402
from kit import Thing, shade  # noqa: E402
from mesh import cross, save_glb, sub, unit  # noqa: E402

MUD, WOOD, PAINT, CARVED, LATTICE, METAL, CLAY, BASKET, CLOTH, STRIPES, RUG_A, RUG_B, RUG_C, FROND, BLOOM, GOODS = range(16)
kit.SIZE[:] = [2.0, 1.2, 1.0, 1.0, .9, .5, .8, .5, .8, 1.6, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0]
GLOW, EDGE, SOFT = 16, 32, 48  # lit from inside; the light wash of lime round an opening; thin: light comes through, and it may have holes
W, HALF, DARK, NIGHT = (1., 1., 1.), (.80, .80, .80), (.42, .42, .42), (.16, .14, .13)
IRON, BRASS, COPPER = (.22, .21, .20), (.95, .74, .38), (.95, .55, .34)
THINGS, OPEN_AIR, UNSHADED = {}, set(), set()


def thing(f=None, *, floor=True, plain=False):
    """floor=False: it hangs, no ground under it. plain: no shade is worked out for it"""
    def keep(f):
        THINGS[f.__name__] = f
        if not floor:
            OPEN_AIR.add(f.__name__)
        if plain:
            UNSHADED.add(f.__name__)
        return f
    return keep(f) if f else keep


# ---------------------------------------------------------------- openings
def contour(w, h, kind, q):
    """The edge of an opening from its left foot over the top to its right foot, seen from the street (x runs to the viewer's left, so it begins at +x)"""
    n = (14, 6, 0)[q]
    a = w / 2
    if kind == 'flat' or not n:
        r = min(.10, w * .1) if n else 0
        return [(a, 0), (a, h - r), (a - r, h), (-a + r, h), (-a, h - r), (-a, 0)] if r else [(a, 0), (a, h), (-a, h), (-a, 0)]
    if kind == 'round':
        s = h - a
        return [(a, 0)] + [(a * cos(pi * i / n), s + a * sin(pi * i / n)) for i in range(n + 1)] + [(-a, 0)]
    # two arcs that meet in a point; 'horse' closes a little again below its shoulders
    R = w * (.78 if kind == 'point' else .66)
    top = sqrt(R * R - (R - a) ** 2)
    s = h - top
    right = [(R * cos(t) - (R - a), s + R * sin(t)) for t in [atan2(top, R - a) * i / (n // 2) for i in range(n // 2 + 1)]]
    out = right + [(-x, y) for x, y in right[-2::-1]]
    if kind == 'horse':
        k = a * .90
        return [(k, 0), (k, s - .30), (a, s - .06)] + out + [(-a, s - .06), (-k, s - .30), (-k, 0)]
    return [(a, 0)] + out + [(-a, 0)]


def strip(t, one, two, layer, tint, *, size=None, smooth=True, up=0.):
    """A ribbon between two lines of as many points; its front is on the left of the way when `one` lies below"""
    size = kit.SIZE[layer % 16] if size is None else size
    run = [0.]
    for p, r in zip(one, one[1:]):
        run.append(run[-1] + sqrt(sum((a - b) ** 2 for a, b in zip(p, r))))
    ns = []
    for i in range(len(one)):
        a, b = max(0, i - 1), min(len(one) - 1, i + 1)
        ns.append(unit(cross(sub(one[b], one[a]), sub(two[i], one[i]))))
    pts, uv, nrm, faces = [], [], [], []
    if smooth:
        for i, (p, r) in enumerate(zip(one, two)):
            pts += [p, r]
            nrm += [ns[i], ns[i]]
            uv += [(run[i] / size, up), (run[i] / size, up - sqrt(sum((a - b) ** 2 for a, b in zip(p, r))) / size)]
        for i in range(len(one) - 1):
            faces += [(2 * i, 2 * i + 2, 2 * i + 3), (2 * i, 2 * i + 3, 2 * i + 1)]
        t.poly(pts, layer, tint, uv=uv, normals=nrm, faces=faces)
        return
    for i in range(len(one) - 1):
        ps = [one[i], one[i + 1], two[i + 1], two[i]]
        n = unit(cross(sub(ps[1], ps[0]), sub(ps[3], ps[0])))
        t.poly(ps, layer, tint, uv=[(run[i] / size, up), (run[i + 1] / size, up), (run[i + 1] / size, up - .2), (run[i] / size, up - .2)], normals=[n] * 4)


def flatplate(t, inner, outer, z, layer, tint, size=None):
    """the front of a wall between two lines, as a picture that keeps its size"""
    size = kit.SIZE[layer % 16] if size is None else size
    pts, uv, faces = [], [], []
    for a, b in zip(inner, outer):
        for p in (a, b):
            pts.append((p[0], p[1], z))
            uv.append((-p[0] / size, -p[1] / size))
    for i in range(len(inner) - 1):
        o = 2 * i
        for f in ((o, o + 1, o + 3), (o, o + 3, o + 2)):
            a, b, c = (pts[k] for k in f)
            if abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) > 1e-7:
                n = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
                faces.append(f if n < 0 else (f[0], f[2], f[1]))
    t.poly(pts, layer, tint, uv=uv, normals=[(0, 0, -1)] * len(pts), faces=faces)


def surround(t, w, h, iw, ih, kind, q, *, depth=.38, proud=.07, sill=0., wash=EDGE, lift=0.):
    """The hole's edge: a plate of plaster round it, its rim rolled into the wall, and the deep sides of the hole. `lift`: the opening begins so much above the foot of the hole"""
    line = [(x, y + lift) for x, y in contour(iw, ih, kind, q)]
    cy = lift + ih * .55
    out = []
    a, b, top = w / 2 + .05, 0. if lift == 0 else -.05, h + .05
    for i, (x, y) in enumerate(line):
        if i in (0, len(line) - 1):
            out.append((a if x > 0 else -a, b))
            continue
        k = min(a / abs(x) if abs(x) > 1e-6 else 1e9, (top - cy) / (y - cy) if y > cy + 1e-6 else 1e9) if y > cy else a / max(1e-6, abs(x))
        out.append((x * k, cy + (y - cy) * k if y > cy else y))
    # no corner of the plate may be cut off
    for sx in (1, -1):
        best = min((i for i in range(len(out)) if out[i][0] * sx > 0), key=lambda i: hypot(out[i][0] - sx * a, out[i][1] - top))
        out[best] = (sx * a, top)
    rim = [(x * (1 - .05 / a), min(y, top - .05)) for x, y in out]
    lay = MUD + wash
    flatplate(t, line, rim, -proud, lay, W)
    three = lambda ps, z: [(x, y, z) for x, y in ps]
    if q < 2:
        strip(t, three(rim, -proud), three(out, 0.03), lay, W, smooth=q == 0)
        # the edge of the opening is rounded by many hands
        r = .035 if q == 0 else 0
        if r:
            soft = [(x * (1 - r / (iw / 2)) if abs(x) > .02 else x, y - (r if y > lift + ih * .55 else 0)) for x, y in line]
            strip(t, three(soft, -proud + r), three(line, -proud), lay, W)
            line = soft
        strip(t, three(line, depth), three(line, -proud + r), MUD + (EDGE if wash else 0), HALF)
        if lift:
            t.panel((iw / 2, lift, -proud - .03), (-iw, 0, 0), (0, 0, depth + proud), lay, W, flip=False) if False else t.panel((iw / 2, lift, -proud), (-iw, 0, 0), (0, 0, depth + proud), lay, W)
            t.panel((w / 2 + .05, -.05, -proud), (-w - .1, 0, 0), (0, lift + .05, 0), lay, W)
        if sill:
            t.block(-iw / 2 - .12, iw / 2 + .12, lift - .09, lift + .01, -proud - sill, .02, MUD + EDGE, W, skip='C')
    else:
        t.panel((iw / 2, lift, depth * .5), (-iw, 0, 0), (0, ih, 0), MUD, NIGHT)
        if lift:
            t.panel((w / 2 + .05, -.05, -proud), (-w - .1, 0, 0), (0, lift + .05, 0), lay, W)


def night(t, w, h, z, y=0., tint=NIGHT):
    """nobody has lit a lamp in there"""
    t.panel((w / 2 + .1, y, z), (-w - .2, 0, 0), (0, h + .1, 0), MUD, tint)


def leaf(t, x0, x1, h, z, layer, *, y=0., thick=.05, turn=0., hinge=0, q=0, cut=None):
    """One leaf of a door or a shutter between x0 and x1, turned about its hinge (0: the edge at x0). Seen from the street x1 lies left of x0"""
    u = Thing()
    w = x1 - x0
    if layer == CARVED:
        f, b = [(w, 0, 0), (0, 0, 0), (0, h, 0), (w, h, 0)], [(0, 0, thick), (w, 0, thick), (w, h, thick), (0, h, thick)]
        half = .02 if x0 < 0 else .52
        u.poly(f, CARVED, W, uv=[(0, 1), (1, 1), (1, 0), (0, 0)], normals=[(0, 0, -1)] * 4)
        if q < 2:
            u.poly(b, PAINT, HALF, uv=[(0, h), (w, h), (w, 0), (0, 0)], normals=[(0, 0, 1)] * 4)
            u.block(0, w, 0, h, 0, thick, WOOD, HALF, skip='cC', along='y')
        del half
    else:
        u.block(0, w, 0, h, 0, thick, layer, W, along='y', skip='' if q == 0 else 'B')
        if q == 0 and layer == PAINT:
            for y1 in (h * .16, h * .80):
                u.block(.03, w - .03, y1, y1 + .10, -.028, 0, PAINT, W, along='x', skip='C')
    c, s = cos(turn), sin(turn)
    if hinge:
        u.bend(lambda x, y_, z_: (x - w, y_, z_))
    for p, n, *_ in u.groups.values():
        for i in range(0, len(p), 3):
            a, d = p[i], p[i + 2]
            p[i], p[i + 2] = a * c - d * s, a * s + d * c
            a, d = n[i], n[i + 2]
            n[i], n[i + 2] = a * c - d * s, a * s + d * c
    t.put(u, x1 if hinge else x0, y, z)


def lintel(t, w, y, q, *, out=.10, high=.17, z=.05):
    """a beam of palm wood over the opening, a little crooked"""
    if q == 2:
        t.panel((w / 2, y, -out), (-w, 0, 0), (0, high, 0), WOOD, HALF, size=1.2)
        return
    t.log((w / 2, y + high * .5, -out + high * .45), (-w / 2, y + high * .46, -out + high * .42), high * .52, high * .46, WOOD, HALF, sides=(9, 6)[q])
    t.log((w / 2 - .06, y + high * .55, -out + high * 1.4), (-w / 2 + .05, y + high * .5, -out + high * 1.4), high * .5, high * .5, WOOD, HALF, sides=(8, 5)[q])


def ring(t, x, y, z, r, q, tint=IRON):
    """a knocker"""
    if q:
        return
    n = 10
    for i in range(n):
        a, b = tau * i / n, tau * (i + 1) / n
        t.log((x + r * cos(a), y + r * sin(a), z), (x + r * cos(b), y + r * sin(b), z), .010, .010, METAL, tint, sides=5, closed=False)
    t.blob(x, y + r, z, .024, .024, .018, METAL, tint, sides=8, rows=5)


def lamp(t, x, y, z, q, s=1.):
    """A lantern of pierced brass with a flame in it; y is where it hangs from"""
    n = (8, 6, 4)[q]
    t.lathe([(.012 * s, y), (.03 * s, y - .03 * s), (.03 * s, y - .05 * s), (.115 * s, y - .14 * s)], METAL, BRASS, x=x, z=z, sides=n, flat=True)
    t.lathe([(.040 * s, y - .44 * s), (.095 * s, y - .38 * s), (.100 * s, y - .15 * s)], METAL + GLOW, (1., .60, .25), x=x, z=z, sides=n, flat=True)
    if q < 2:  # pierced brass: the light comes out between two bands and a net
        for y0, y1, r0, r1 in ((.33, .27, .100, .1025), (.21, .17, .1035, .1045)):
            t.lathe([(r0 * s, y - y0 * s), (r1 * s, y - y1 * s)], LATTICE, (1., .72, .36), x=x, z=z, sides=n, flat=True, size=.12 * s)
    if q == 0:
        for i in range(n):
            a = tau * i / n
            t.log((x + .100 * s * cos(a), y - .38 * s, z + .100 * s * sin(a)), (x + .108 * s * cos(a), y - .14 * s, z + .108 * s * sin(a)), .008 * s, .008 * s, METAL, BRASS, sides=4, closed=False)
        t.lathe([(.0, y - .53 * s), (.022 * s, y - .50 * s), (.012 * s, y - .47 * s), (.05 * s, y - .44 * s), (.105 * s, y - .385 * s), (.105 * s, y - .37 * s)], METAL, BRASS, x=x, z=z, sides=n)


@thing
def door_carved(q):
    """2.1 x 2.75: two carved leaves under a pointed arch, two steps"""
    t = Thing()
    surround(t, 2.1, 2.75, 1.44, 2.42, 'horse', q, depth=.42)
    z = .30
    if q == 2:
        for x0, x1 in ((-.70, 0), (0, .70)):
            leaf(t, x0, x1, 2.30, -.075, CARVED, q=q)
        return t
    for x0, x1 in ((-.74, -.008), (.008, .74)):
        leaf(t, x0, x1, 2.45, z, CARVED, y=.02, q=q)
    t.block(-.035, .035, .02, 2.4, z - .05, z, PAINT, W, along='y', skip='C')
    t.block(-.80, .80, -.3, .02, -.10, z + .1, MUD, W, skip='Cb')
    t.block(-1.02, 1.02, -.3, -.09, -.42, -.05, MUD, W, skip='Cb')
    for x in (-.14, .14):
        ring(t, x, 1.12, z - .035, .065, q, BRASS)
    if q == 0:
        for x in (-.60, .60):
            for y in (.35, 1.2, 2.05):
                t.block(min(x, x * .45), max(x, x * .45), y - .025, y + .025, z - .012, z, METAL, IRON, skip='C')
    return t


@thing
def door_plank(q):
    """1.45 x 2.25: one door of boards under a beam"""
    t = Thing()
    surround(t, 1.45, 2.25, 1.02, 1.98, 'flat', q, depth=.40, proud=.05)
    if q == 2:
        leaf(t, -.48, .48, 1.92, -.055, PAINT, q=q)
    else:
        leaf(t, -.54, .54, 2.02, .27, PAINT, y=.02, q=q)
        t.block(-.56, .56, -.3, .02, -.07, .36, MUD, W, skip='Cb')
        t.block(-.70, .70, -.3, -.08, -.34, -.03, MUD, W, skip='Cb')
        ring(t, -.40, 1.05, .235, .05, q)
        if q == 0:
            t.block(-.44, -.36, .92, 1.0, .235, .27, METAL, IRON, skip='C')
    lintel(t, 1.62, 1.99, q)
    return t


@thing
def door_open(q):
    """1.5 x 2.4: a dark room with a lamp somewhere behind, and a curtain against the flies, drawn half aside"""
    t = Thing()
    surround(t, 1.5, 2.4, 1.08, 2.12, 'round', q, depth=.44)
    if q == 2:
        t.panel((.5, .02, -.074), (-.48, 0, 0), (0, 1.9, 0), STRIPES, HALF)
        return t
    t.block(-.62, .62, -.3, .02, -.08, .5, MUD, W, skip='Cb')
    t.panel((.9, 0, 1.3), (-1.8, 0, 0), (0, 2.3, 0), GOODS + GLOW, (.34, .30, .26), size=2.1)
    t.panel((.62, 0, .44), (0, 0, .9), (0, 2.3, 0), MUD, NIGHT)
    t.panel((-.62, 0, .44), (0, 0, .9), (0, 2.3, 0), MUD, NIGHT, flip=True)
    t.panel((-.62, .021, .44), (0, 0, .9), (1.24, 0, 0), MUD, DARK)
    n = (14, 6)[q]
    low, high = [], []
    for i in range(n + 1):
        s = i / n
        x = .56 - s * .62
        z = .16 + .035 * sin(s * 31) * (1 - .3 * s)
        low.append((x + .10 * s, .16 + .04 * sin(s * 9), z + .02))
        high.append((x, 2.02, z))
    strip(t, low, high, STRIPES + SOFT, W, size=.9)
    strip(t, low[::-1], high[::-1], STRIPES + SOFT, HALF, size=.9)
    t.log((.6, 2.03, .16), (-.6, 2.03, .16), .018, .018, WOOD, HALF, sides=6)
    return t


@thing
def gate_big(q):
    """3.4 x 3.9: the door of a yard, studded with iron, with a small door in the large one"""
    t = Thing()
    surround(t, 3.4, 3.9, 2.6, 3.5, 'horse', q, depth=.55, proud=.12)
    if q == 2:
        for x0, x1 in ((-1.24, 0), (0, 1.24)):
            leaf(t, x0, x1, 3.1, -.125, PAINT, q=q)
        return t
    z = .40
    for x0, x1 in ((-1.32, -.01), (.01, 1.32)):
        leaf(t, x0, x1, 3.5, z, PAINT, y=.02, q=q, thick=.07)
    t.block(-.05, .05, .02, 3.45, z - .05, z, WOOD, HALF, along='y', skip='C')
    if q == 0:
        for y in (.55, 1.25, 1.95, 2.65):
            t.block(-1.25, 1.25, y - .04, y + .04, z - .042, z - .02, METAL, IRON, skip='C')
            for i in range(12):
                x = -1.16 + i * .21
                if abs(x) > .08:
                    t.blob(x, y, z - .045, .026, .026, .018, METAL, IRON, sides=6, rows=4)
    leaf(t, .30, .98, 1.78, z - .05, CARVED, y=.10, q=q, thick=.045)
    for x in (-.35, .40):
        ring(t, x, 1.5, z - .07, .09, q)
    t.block(-1.4, 1.4, -.3, .02, -.12, .5, MUD, W, skip='Cb')
    return t


def booth(q, sells):
    """3.2 x 2.5: a shop is a hole in the wall with shelves in it and a lamp. Fruit behind painted shutters, pots on steps down to the street, or carpets and cloth on the walls and over the sill"""
    t = Thing()
    if sells == 'pots':
        surround(t, 3.2, 2.5, 2.5, 2.28, 'flat', q, depth=.40, proud=.09)
    else:
        surround(t, 3.2, 2.5, 2.66, 2.2, 'flat' if sells == 'fruit' else 'point', q, depth=.40, proud=.05)
    wide = 1.25 if sells == 'pots' else 1.33
    if q == 2:
        t.panel((1.25, .62, -.095), (-2.5, 0, 0), (0, 1.4, 0), RUG_C if sells == 'cloth' else GOODS + GLOW, (.40, .37, .34), size=1.6)
        t.panel((wide, 0, -.096), (-2 * wide, 0, 0), (0, .62, 0), {'fruit': PAINT, 'pots': CLAY, 'cloth': STRIPES}[sells], HALF)
        return t
    if sells == 'cloth':
        t.panel((1.5, .05, 1.45), (-3.0, 0, 0), (0, 2.3, 0), RUG_C, (.62, .58, .55), size=1.5)
    else:
        t.panel((1.5, .05, 1.45), (-3.0, 0, 0), (0, 2.3, 0), GOODS + GLOW, (.62, .58, .55), size=1.5)
    for x, f in ((1.4, False), (-1.4, True)):
        t.panel((x, 0, .38), (0, 0, 1.08), (0, 2.35, 0), RUG_A if sells == 'cloth' else MUD, HALF if sells == 'cloth' else (.30, .27, .25), flip=f, size=1.2 if sells == 'cloth' else None)
    t.panel((-1.4, 2.3, 1.45), (0, 0, -1.1), (2.8, 0, 0), WOOD, DARK)
    r = Random({'fruit': 17, 'pots': 5, 'cloth': 9}[sells])
    for y in () if sells == 'cloth' else (1.18, 1.66):
        t.block(-1.38, 1.38, y, y + .035, .98, 1.32, WOOD, HALF, along='x', skip='C')
        x = -1.25
        while x < 1.2:
            kind, w = r.randrange(4) if sells == 'fruit' else 0, r.uniform(.11, .17)
            if kind < 2:
                c = [(1, 1, 1), (.30, .46, .80), (1., .85, .62), (.36, .62, .42)][r.randrange(4)]
                pot(t, x + w, 1.14, w * r.uniform(1.6, 2.3), w * .85, 2 if q else 1, c, y + .035)
            elif kind == 2:
                for k in range(r.randrange(2, 4)):
                    t.log((x + w, y + .085 + k * .095, 1.0), (x + w, y + .085 + k * .095, 1.28), .048, .048, CLOTH, [(.62, .10, .06), (.10, .18, .48), (.66, .40, .10), (.12, .32, .18), (.62, .55, .44)][r.randrange(5)], sides=(9, 5)[q])
            else:
                t.lathe([(w * .8, y + .035), (w, y + .15), (w * .9, y + .15)], BASKET, W, x=x + w, z=1.14, sides=(9, 6)[q])
                t.blob(x + w, y + .14, 1.14, w * .85, .06, w * .85, CLOTH, [(1, .55, .1), (.8, .15, .05), (.55, .65, .2)][r.randrange(3)], sides=(8, 5)[q], rows=4)
            x += 2 * w + r.uniform(.03, .10)
    if sells == 'fruit':
        t.block(-1.33, 1.33, -.3, .62, .10, .75, PAINT, W, along='y', skip='Cb')
        t.block(-1.36, 1.36, .62, .68, .04, .80, WOOD, W, along='x', skip='C')
        for i, x in enumerate((-1.0, -.5, .05, .55, 1.02)):
            w = .15 + .03 * (i % 2)
            t.lathe([(w * .55, .68), (w, .78), (w * 1.05, .80)], BASKET if i % 2 else CLAY, W, x=x, z=.36, sides=(10, 6)[q])
            c = [(.72, .17, .04), (.80, .46, .07), (.34, .10, .05), (.42, .50, .13), (.78, .30, .06)][i]
            t.blob(x, .78, .36, w * .92, .10, w * .92, CLOTH, tuple(k * .7 for k in c), sides=(10, 6)[q], rows=5)
            if q == 0:
                for k in range(13):
                    a, d = k * 2.4, w * .80 * sqrt((k + .5) / 13)
                    t.blob(x + d * cos(a), .885 - .06 * (d / w) ** 2, .36 + d * sin(a), .040, .038, .040, CLOTH, tuple(e * (.80 + .06 * (k * 7 % 5)) for e in c), sides=7, rows=5)
        leaf(t, 1.36, 2.08, 1.62, -.09, PAINT, y=.62, q=q, thick=.04, turn=-.22)
        leaf(t, -2.08, -1.36, 1.62, -.09, PAINT, y=.62, q=q, thick=.04, turn=.22, hinge=1)
    elif sells == 'pots':
        dyes = [W, (.30, .42, .72), (1., .86, .62), (.40, .58, .38), (.90, .66, .58)]
        for i, (y, z0, z1) in enumerate(((.30, -.62, -.12), (.62, -.12, .45), (.95, .45, .95))):
            t.block(-1.22, 1.22, -.3, y, z0, z1, MUD, W, skip='bC')
            for k in range(6 - i % 2):
                h = (.42, .30, .26)[i] * r.uniform(.8, 1.15)
                pot(t, -1.0 + k * .4 + .2 * (i % 2), (z0 + z1) / 2 + r.uniform(-.05, .05), h, h * .42, 1 if q == 0 else 2, dyes[r.randrange(5)], y)
    else:
        t.block(-1.33, 1.33, -.3, .50, .06, .95, WOOD, HALF, along='x', skip='Cb')
        for i, lay in enumerate((RUG_A, RUG_B, RUG_C, RUG_A, RUG_B)):  # carpets rolled up on end, and a pile of them
            x = -1.12 + i * .20
            t.log((x, .50, .40 + .05 * (i % 2)), (x + .04, 1.62 + .14 * (i % 3), .62), .095, .095, lay, W, sides=(10, 6)[q], size=.9)
        for i in range(5):
            t.block(.10, 1.20 - .03 * i, .50 + i * .055, .55 + i * .055, .14, .88, (RUG_C, RUG_A, RUG_B)[i % 3], W, skip='b', size=1.1)
        for x, y, w, h, lay, k in ((-.72, .62, 1.05, 1.0, RUG_B, 2), (1.95, 2.22, .95, 1.75, RUG_A, 3), (-1.95, 2.22, .95, 1.75, RUG_C, 3)):
            u = Thing()
            hung(u, w, h, lay, q, folds=k, deep=.025, over=0 if k == 2 else .16)
            t.put(u, x, y, -.03)
    lamp(t, -.55, 2.12, .28, q)
    lintel(t, 3.0, 2.22, q, out=.09)
    return t


@thing
def shop(q):
    return booth(q, 'fruit')


@thing
def shop_pots(q):
    return booth(q, 'pots')


@thing
def shop_cloth(q):
    return booth(q, 'cloth')


def window(q, w, h, iw, ih, kind, depth, fill, **o):
    t = Thing()
    lift = (h - ih) * .45
    surround(t, w, h, iw, ih, kind, q, depth=depth, lift=lift, **o)
    if q < 2:
        fill(t, lift)
    return t


@thing(floor=False)
def win_small(q):
    """.8 x .95: small, deep and dark; two bars of wood"""
    def fill(t, y):
        night(t, .5, .6, .44, y)
        t.block(-.022, .022, y, y + .62, .12, .165, WOOD, HALF, along='y', skip='bB')
        t.block(-.27, .27, y + .27, y + .312, .125, .16, WOOD, HALF, along='x', skip='aA')
    return window(q, .8, .95, .48, .60, 'flat', .44, fill, proud=.05)


@thing(floor=False)
def win_grille(q):
    """1.05 x 1.4: a round top and a screen of turned wood"""
    def fill(t, y):
        t.panel((.36, y, .17), (-.72, 0, 0), (0, 1.06, 0), LATTICE, W)
        t.block(-.36, .36, y, y + .06, .13, .17, WOOD, HALF, along='x', skip='aAC')
        t.block(-.03, .03, y, y + 1.05, .135, .17, WOOD, HALF, along='y', skip='bBC')
    t = window(q, 1.05, 1.4, .68, 1.04, 'round', .32, fill, sill=.06)
    if q == 2:
        t.panel((.32, .2, -.075), (-.64, 0, 0), (0, .85, 0), LATTICE, HALF)
    return t


@thing(floor=False)
def win_shutter(q):
    """1.05 x 1.4: two painted shutters stand open, inside it is dark"""
    def fill(t, y):
        night(t, .7, 1.05, .46, y)
        t.block(-.36, .36, y, y + .045, .05, .11, PAINT, W, along='x', skip='aA')
        for x in (-.36, .315):
            t.block(x, x + .045, y, y + 1.02, .05, .11, PAINT, W, along='y', skip='bB')
        t.block(-.018, .018, y, y + 1.02, .06, .10, PAINT, W, along='y', skip='bB')
        t.block(-.36, .36, y + .62, y + .65, .06, .10, PAINT, W, along='x', skip='aA')
        leaf(t, .345, .70, 1.0, -.075, PAINT, y=y + .01, q=q, thick=.032, turn=-.30)
        leaf(t, -.70, -.345, 1.0, -.075, PAINT, y=y + .01, q=q, thick=.032, turn=.42, hinge=1)
    t = window(q, 1.05, 1.4, .70, 1.02, 'flat', .46, fill, sill=.05, proud=.05)
    if q == 2:
        for x in (.36, -.70):
            t.panel((x + .34, .18, -.085), (-.34, 0, 0), (0, 1.0, 0), PAINT, W)
    return t


@thing(floor=False)
def win_closed(q):
    """1.05 x 1.4: the same with its shutters closed against the sun"""
    def fill(t, y):
        leaf(t, .004, .36, 1.03, .10, PAINT, y=y, q=q, thick=.035)
        leaf(t, -.36, -.004, 1.03, .10, PAINT, y=y, q=q, thick=.035)
    t = window(q, 1.05, 1.4, .70, 1.02, 'flat', .30, fill, sill=.05, proud=.05)
    if q == 2:
        t.panel((.33, .2, -.055), (-.66, 0, 0), (0, .96, 0), PAINT, HALF)
    return t


@thing(floor=False)
def win_twin(q):
    """2.0 x 1.7: two arches and a small column between them; behind them somebody is at home"""
    t = Thing()
    lift = .16
    if q == 2:
        surround(t, 2.0, 1.7, 1.62, 1.36, 'flat', q, depth=.3, lift=lift)
        for x in (.77, -.04):
            t.panel((x, lift + .05, -.075), (-.73, 0, 0), (0, 1.15, 0), METAL + GLOW, (.55, .32, .13))
        return t
    half = Thing()
    surround(half, .98, 1.7, .68, 1.32, 'horse', q, depth=.42, lift=lift)
    for x in (.49, -.49):
        t.put(half, x)
    t.block(-1.06, 1.06, lift - .10, lift + .005, -.15, .02, MUD + EDGE, W, skip='C')
    t.panel((1.0, lift, .55), (-2.0, 0, 0), (0, 1.4, 0), METAL + GLOW, (.50, .28, .11))
    for x in (.49, -.49):
        t.panel((x + .36, lift, .20), (-.72, 0, 0), (0, .56, 0), LATTICE, W)
        t.block(x - .36, x + .36, lift + .56, lift + .61, .15, .24, WOOD, HALF, along='x', skip='aA')
    t.lathe([(.075, lift), (.075, lift + .06), (.045, lift + .10), (.042, lift + .72), (.06, lift + .76), (.09, lift + .86)], CLAY, (1.5, 1.6, 1.6), z=-.10, sides=(10, 6)[q])
    return t


@thing(floor=False)
def vent(q):
    """1.3 x 1.0: bricks set on their corners let the air in and keep the sun out"""
    t = Thing()
    if q == 2:
        t.panel((.70, -.05, -.02), (-1.4, 0, 0), (0, 1.1, 0), MUD, W)
        for r in range(3):
            for i in range(4):
                x = .60 - i * .32
                t.poly([(x, .08 + r * .30, -.024), (x - .24, .08 + r * .30, -.024), (x - .12, .29 + r * .30, -.024)], MUD, NIGHT)
        return t
    night(t, 1.4, 1.1, .34, -.05)
    for r in range(4):
        t.block(-.70, .70, -.05 + r * .30, .02 + r * .30, -.02, .30, MUD, W, skip='aAC')
    for r in range(3):
        for i in range(5):
            x = .72 - i * .32 - .04
            y = .02 + r * .30
            for a, b in (((x - .02, y), (x - .14, y + .24)), ((x - .26, y), (x - .14, y + .24))):
                if -.70 < min(a[0], b[0]) and max(a[0], b[0]) < .70:
                    d = (.03, .0)
                    p = [(a[0] + d[0], a[1]), (a[0] - d[0], a[1]), (b[0] - d[0], b[1]), (b[0] + d[0], b[1])]
                    t.poly([(*c, -.01) for c in p], MUD, W, uv=[(c[0], c[1]) for c in p], normals=[(0, 0, -1)] * 4)
                    t.poly([(p[1][0], p[1][1], -.01), (p[1][0], p[1][1], .30), (p[2][0], p[2][1], .30), (p[2][0], p[2][1], -.01)], MUD, HALF)
                    t.poly([(p[0][0], p[0][1], .30), (p[0][0], p[0][1], -.01), (p[3][0], p[3][1], -.01), (p[3][0], p[3][1], .30)], MUD, HALF)
    return t


@thing(floor=False)
def bay(q):
    """2.2 wide, 2.5 high, .85 out from the wall: a room of turned wood that hangs over the street, on three brackets, under a small roof"""
    t = Thing()
    w, h, d = 1.05, 2.3, .80
    t.block(-w, w, 0, .10, -d, .05, WOOD, W, along='x', skip='C')
    t.block(-w - .03, w + .03, h - .10, h, -d - .03, .05, PAINT, W, along='x', skip='C')
    for x0, x1, z0, z1, side in ((-w, w, -d, -d, 0), (-w, -w, -d, .05, 1), (w, w, -d, .05, 2)):
        for y0, y1, lay in ((.10, .72, CARVED), (.80, 1.72, LATTICE), (1.80, 2.20, LATTICE)):
            long = x1 - x0 if side == 0 else z1 - z0
            uvs = None
            if side == 0:
                ps = [(x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)]
            elif side == 1:
                ps = [(x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)]
            else:
                ps = [(x0, y0, z1), (x0, y0, z0), (x0, y1, z0), (x0, y1, z1)]
            if lay == CARVED:
                k = max(1, round(long / .62))
                uvs = [(0, .49), (k, .49), (k, .02), (0, .02)]
            else:
                uvs = [(0, (y1 - y0) / .9), (long / .9, (y1 - y0) / .9), (long / .9, 0), (0, 0)]
            t.poly(ps, lay, W if lay == CARVED else HALF, uv=uvs)
    if q < 2:
        posts = [(-w, -d), (w, -d), (-w / 3, -d), (w / 3, -d)] + [(-w, .0), (w, .0)]
        for x, z in posts:
            t.block(x - .035, x + .035, .08, h - .08, z - .035, z + .035, PAINT, W, along='y', skip='bB')
        for y in (.76, 1.76):
            t.block(-w - .03, w + .03, y - .04, y + .04, -d - .035, -d + .03, PAINT, W, along='x')
            for x in (-w, w):
                t.block(x - .035, x + .035, y - .04, y + .04, -d, .05, PAINT, W, along='z', skip='cC')
    # a roof that slopes to the front, and a carved edge under it
    a, b, c, e = -w - .16, w + .16, -d - .22, .08
    t.poly([(b, h + .02, c), (a, h + .02, c), (a, h + .36, e), (b, h + .36, e)], PAINT, W, uv=[(0, 1), (2.4, 1), (2.4, 0), (0, 0)])
    t.poly([(b, h, c), (b, h, e), (a, h, e), (a, h, c)], WOOD, DARK, uv=[(0, 0), (1, 0), (1, 2), (0, 2)])
    t.poly([(a, h + .02, c), (a, h, e), (a, h + .36, e)], PAINT, W)
    t.poly([(b, h + .02, c), (b, h + .36, e), (b, h, e)], PAINT, W)
    if q == 0:
        n = 14
        for i in range(n):
            x = b - (b - a) * (i + .5) / n
            t.poly([(x + .08, h + .03, c - .004), (x - .08, h + .03, c - .004), (x - .055, h - .07, c - .004), (x, h - .11, c - .004), (x + .055, h - .07, c - .004)][::-1][::-1], PAINT, W, uv=[(.1, 0), (.26, 0), (.23, .1), (.18, .14), (.12, .1)])
    for x in (-w * .8, 0, w * .8) if q < 2 else ():
        s = .07
        prof = [(.05, -.62), (-.16, -.50), (-.40, -.22), (-d + .08, -.12), (-d + .08, 0), (.05, 0)]
        for sx, f in ((x - s, 1), (x + s, -1)):
            t.poly([(sx, y, z) for z, y in prof][::f], WOOD, W, uv=[(z, y) for z, y in prof][::f])
        for (z0, y0), (z1, y1) in zip(prof[:4], prof[1:5]):
            t.poly([(x + s, y0, z0), (x - s, y0, z0), (x - s, y1, z1), (x + s, y1, z1)], WOOD, W, uv=[(0, 0), (.14, 0), (.14, .3), (0, .3)])
    return t


@thing(floor=False)
def balcony(q):
    """2.8 wide, 1.05 out: boards on beams and a rail of turned posts. Its boards lie at zero"""
    t = Thing()
    w, d = 1.4, 1.05
    for x in (-1.15, -.4, .4, 1.15) if q < 2 else ():
        t.log((x, -.13, .15), (x, -.14, -d - .12), .075, .065, WOOD, W, sides=(8, 5)[q])
    t.block(-w, w, -.06, 0, -d, .03, WOOD, W, along='z', skip='C')
    t.block(-w, w, .86, .93, -d, -d + .07, PAINT, W, along='x')
    for x in (-w, w - .07):
        t.block(x, x + .07, .86, .93, -d + .07, .02, PAINT, W, along='z', skip='C')
        t.block(x, x + .07, 0, .86, -d, -d + .07, PAINT, W, along='y', skip='bB')
    if q == 2:
        t.panel((w, .04, -d + .03), (-2 * w, 0, 0), (0, .8, 0), LATTICE, W)
        t.panel((w, .04, -d + .03), (-2 * w, 0, 0), (0, .8, 0), LATTICE, W, flip=True)
        return t
    prof = [(.018, 0), (.018, .12), (.034, .20), (.018, .30), (.030, .43), (.018, .56), (.034, .66), (.018, .74), (.018, .86)] if q == 0 else [(.026, 0), (.026, .86)]
    n = 17
    for i in range(1, n):
        t.lathe(prof, WOOD if i % 2 else PAINT, W, x=-w + 2 * w * i / n, z=-d + .035, sides=(6, 4)[q])
    for x in (-w + .035, w - .035):
        for i in range(1, 6):
            t.lathe(prof, WOOD if i % 2 else PAINT, W, x=x, z=-d + d * i / 6, sides=(6, 4)[q])
    return t


@thing(floor=False)
def beams(q):
    """The ends of the beams that carry a floor look out of the wall, seven in 3.2 metres; none as long as the next"""
    t = Thing()
    r = Random(3)
    for i in range(7):
        x, y, long, thick = -1.38 + i * .46 + r.uniform(-.05, .05), r.uniform(-.03, .03), r.uniform(.42, .72), r.uniform(.062, .082)
        if q == 2:
            t.block(x - thick, x + thick, y - thick, y + thick, -long, 0, WOOD, HALF, along='z', skip='CB')
        else:
            t.log((x, y, .1), (x + r.uniform(-.03, .03), y - .03, -long), thick, thick * .88, WOOD, W, sides=(9, 5)[q])
    return t


@thing(floor=False)
def spout(q):
    """half a palm trunk, hollowed out, that throws the rain clear of the wall"""
    t = Thing()
    n = (7, 4, 2)[q]
    ring_ = lambda z, y, r: [(r * cos(pi + pi * i / n), y + r * sin(pi + pi * i / n), z) for i in range(n + 1)]
    a, b = ring_(.1, .02, .085), ring_(-.72, -.07, .070)
    strip(t, b, a, WOOD, W)
    a, b = ring_(.1, .02, .062), ring_(-.72, -.07, .050)
    strip(t, a, b, WOOD, DARK)
    return t


# ---------------------------------------------------------------- on the edge of the roof
@thing(floor=False)
def merlon_step(q):
    t = Thing()
    if q == 2:
        for w, y0, y1 in ((.46, -.1, .34), (.24, .34, .80)):
            t.block(-w * 1.04, w * 1.04, y0, y1, -.17, .17, MUD, W, skip='b')
        return t
    for w, y0, y1 in ((.46, -.1, .30), (.31, .30, .56), (.16, .56, .80)):
        c = .035 if q == 0 else 0
        t.lathe([(w, y0), (w - .01, y1 - c), (w - c - .01, y1)] if q == 0 else [(w, y0), (w - .01, y1)], MUD, W, square=True)
        t.panel((-w + c, y1, w - c), (2 * w - 2 * c, 0, 0), (0, 0, -2 * w + 2 * c), MUD, W)
    t.bend(lambda x, y, z: (x * 1.04, y, z * .40))
    return t


@thing(floor=False)
def merlon_round(q):
    """a round shoulder, thinner than the wall it stands on"""
    t = Thing()
    n = (9, 5, 3)[q]
    line = [(.42, -.1), (.41, .34)] + [(.41 * cos(pi * i / n), .34 + .38 * sin(pi * i / n)) for i in range(1, n)] + [(-.41, .34), (-.42, -.1)]
    for z, f in ((-.13, -1), (.13, 1)):
        t.poly([(x * .95, y * .97, z) for x, y in line][::f], MUD, W, uv=[(x / 2, -y / 2) for x, y in line][::f])
    strip(t, [(x, y, .10) for x, y in line], [(x, y, -.10) for x, y in line], MUD, W)
    for z, k, f in ((-.10, -.13, 1), (.10, .13, -1)):
        a, b = [(x, y, z) for x, y in line], [(x * .95, y * .97, k) for x, y in line]
        strip(t, a[::f], b[::f], MUD, W)
    return t


@thing(floor=False)
def horn(q):
    """A corner of the roof grows into a point, as if somebody had pulled it up between two hands"""
    t = Thing()
    t.lathe([(.32, -.15), (.29, .10), (.21, .42), (.155, .74), (.12, .95), (.07, 1.06), (0, 1.09)] if q == 0 else [(.32, -.15), (.21, .42), (.13, .92), (0, 1.09)] if q == 1 else [(.32, -.15), (.15, .8), (0, 1.09)], MUD, W, sides=(10, 6, 4)[q])
    return t


# ---------------------------------------------------------------- lamps and cloth
@thing(floor=False)
def lamp_wall(q):
    """an arm of iron and a lantern on it; zero is where the arm leaves the wall"""
    t = Thing()
    if q < 2:
        t.log((0, 0, .03), (0, .06, -.42), .014, .012, METAL, IRON, sides=(6, 4)[q])
        t.log((0, -.24, .03), (0, .035, -.30), .011, .011, METAL, IRON, sides=(6, 4)[q])
        t.log((0, .06, -.42), (0, -.02, -.42), .006, .006, METAL, IRON, sides=4)
    lamp(t, 0, -.02, -.42, q, 1.25)
    return t


@thing(floor=False)
def lamp_hang(q):
    """a large lantern on a chain, one metre below zero"""
    t = Thing()
    if q < 2:
        t.log((0, 0, 0), (0, -.72, 0), .008, .008, METAL, IRON, sides=4, closed=False)
    lamp(t, 0, -.70, 0, q, 1.9)
    return t


def hung(t, w, h, layer, q, *, folds=5, deep=.035, out=.03, over=.16, uv=None, tint=W):
    """a carpet over a pole: it falls in soft folds, and a hand's breadth of it looks over at the top"""
    n, m = (folds * 4, folds, 2)[q], (7, 3, 1)[q]
    pts, uvs, faces = [], [], []
    for j in range(m + 1):
        v = j / m
        for i in range(n + 1):
            u = i / n
            fold = sin(u * folds * tau + .6) * deep * (.25 + .75 * v) + .5 * deep * sin(u * 7.1 + v * 3)
            pts.append((w / 2 - u * w * (1 - .03 * v), -v * h, -out - fold - deep * v))
            uvs.append((u, v) if uv is None else (u * uv[0], v * uv[1]))
    for j in range(m):
        for i in range(n):
            o = j * (n + 1) + i
            faces += [(o, o + n + 1, o + n + 2), (o, o + n + 2, o + 1)]
    ns = []
    for j in range(m + 1):
        for i in range(n + 1):
            a, b = pts[j * (n + 1) + max(0, i - 1)], pts[j * (n + 1) + min(n, i + 1)]
            nx, nz = -(b[2] - a[2]), b[0] - a[0]
            l = hypot(nx, nz) or 1
            ns.append((nx / l, 0, nz / l) if nz < 0 else (-nx / l, 0, -nz / l))
    t.poly(pts, layer, tint, uv=uvs, normals=ns, faces=faces)
    if q < 2:
        t.poly([(p[0], p[1], p[2] + .012) for p in pts], layer, DARK, uv=uvs, normals=[tuple(-k for k in n_) for n_ in ns], faces=[f[::-1] for f in faces])
        t.log((w / 2 + .12, .012, -out + .02), (-w / 2 - .12, .012, -out + .02), .022, .022, WOOD, W, sides=6)
    if q == 0 and over:
        for i in range(24):
            x = w / 2 - w * (i + .5) / 24 * .97
            t.panel((x + .012, -h - .07, -out - deep - .02), (-.024, 0, 0), (0, .08, 0), CLOTH, (.85, .78, .62))


@thing(floor=False)
def rug_a(q):
    t = Thing()
    hung(t, 1.45, 2.15, RUG_A, q)
    return t


@thing(floor=False)
def rug_b(q):
    t = Thing()
    hung(t, 1.35, 1.9, RUG_B, q)
    return t


@thing(floor=False)
def rug_c(q):
    t = Thing()
    hung(t, 1.6, 2.3, RUG_C, q, folds=4)
    return t


@thing
def rug_pile(q):
    """carpets rolled up, and a few that lie on each other"""
    t = Thing()
    for i, lay in enumerate((RUG_A, RUG_C, RUG_B, RUG_A)):
        t.block(-.70 + .02 * i, .70 - .03 * i, i * .07, i * .07 + .06, -.50 + .02 * i, .45, lay, W, skip='b' if q else '', size=1.4)
    for i, (x, lay, r) in enumerate(((.92, RUG_B, .13), (1.20, RUG_A, .12), (1.05, RUG_C, .12))):
        y = r if i < 2 else .34
        t.log((x, y, -.62), (x, y, .60), r, r, lay, W, sides=(12, 7, 4)[q], size=1.0)
    return t


def cloth(t, corners, sag, q, layer, *, uv=(3, 2), wave=.0, valance=0.):
    """a cloth between four corners (a b front, c d back), seen from both sides"""
    n, m = (12, 6, 3)[q], (6, 3, 1)[q]
    a, b, c, d = corners
    pts, uvs, faces = [], [], []
    for j in range(m + 1):
        v = j / m
        for i in range(n + 1):
            u = i / n
            p = [(a[k] * (1 - u) + b[k] * u) * (1 - v) + (d[k] * (1 - u) + c[k] * u) * v for k in range(3)]
            p[1] -= sag * 4 * u * (1 - u) * (.55 + .45 * 4 * v * (1 - v)) + wave * sin(u * 19 + v * 4) * .5
            pts.append(tuple(p))
            uvs.append((u * uv[0], v * uv[1]))
    at = lambda i, j: pts[min(m, max(0, j)) * (n + 1) + min(n, max(0, i))]
    ns = [unit(cross(sub(at(i, j + 1), at(i, j - 1)), sub(at(i + 1, j), at(i - 1, j)))) for j in range(m + 1) for i in range(n + 1)]
    ns = [k if k[1] > 0 else tuple(-e for e in k) for k in ns]
    for j in range(m):
        for i in range(n):
            o = j * (n + 1) + i
            faces += [(o, o + 1, o + n + 2), (o, o + n + 2, o + n + 1)]
    p, r, s = (pts[i] for i in faces[0])
    if cross(sub(r, p), sub(s, p))[1] < 0:
        faces = [f[::-1] for f in faces]
    t.poly(pts, layer + SOFT, W, uv=uvs, normals=ns, faces=faces)
    t.poly([(p[0], p[1] - .008, p[2]) for p in pts], layer + SOFT, (.82, .82, .82), uv=uvs, normals=[tuple(-e for e in k) for k in ns], faces=[f[::-1] for f in faces])
    if valance and q < 2:
        k = n * 2
        for i in range(k):
            u0, u1 = i / k, (i + 1) / k
            f = lambda u: [a[e] * (1 - u) + b[e] * u for e in range(3)]
            p, r = f(u0), f(u1)
            y0, y1 = p[1] - sag * 4 * u0 * (1 - u0) * .55, r[1] - sag * 4 * u1 * (1 - u1) * .55
            mid = [(p[e] + r[e]) / 2 for e in range(3)]
            shape = [(p[0], y0, p[2]), (r[0], y1, r[2]), (r[0], y1 - valance * .6, r[2]), (mid[0], (y0 + y1) / 2 - valance, mid[2]), (p[0], y0 - valance * .6, p[2])]
            tex = [(u0 * uv[0], 0), (u1 * uv[0], 0), (u1 * uv[0], .15), ((u0 + u1) / 2 * uv[0], .22), (u0 * uv[0], .15)]
            for g in (shape, shape[::-1]):
                t.poly(g, layer + SOFT, W, uv=tex if g is shape else tex[::-1])


@thing(floor=False)
def awning(q):
    """3.2 wide, 1.75 out: from a pole on the wall down to two posts; the street is 2.95 below zero"""
    t = Thing()
    cloth(t, [(1.6, -.62, -1.75), (-1.6, -.62, -1.75), (-1.6, 0, -.03), (1.6, 0, -.03)], .06, q, STRIPES, uv=(2, 1.1), valance=.17)
    for x in (1.55, -1.55):
        t.log((x, -2.98, -1.74), (x, -.56, -1.74), .035, .030, WOOD, W, sides=(7, 5, 3)[q])
    if q < 2:
        t.log((1.65, -.63, -1.75), (-1.65, -.63, -1.75), .024, .024, WOOD, W, sides=6)
        t.log((1.65, -.005, -.04), (-1.65, -.005, -.04), .026, .026, WOOD, W, sides=6)
    return t


@thing(floor=False)
def awning_short(q):
    """2.4 wide, 1.1 out, no posts: two slanting poles hold it"""
    t = Thing()
    cloth(t, [(1.2, -.42, -1.1), (-1.2, -.42, -1.1), (-1.2, 0, -.03), (1.2, 0, -.03)], .05, q, STRIPES, uv=(1.5, .7), valance=.15)
    if q < 2:
        for x in (1.15, -1.15):
            t.log((x, -.85, .02), (x, -.43, -1.1), .020, .018, WOOD, W, sides=5)
        t.log((1.22, -.43, -1.1), (-1.22, -.43, -1.1), .018, .018, WOOD, W, sides=5)
    return t


@thing(floor=False, plain=True)
def sail(q):
    """a cloth over the street, one unit wide, one long and hanging one unit deep: drawn out to the size it needs"""
    t = Thing()
    cloth(t, [(.5, 0, -.5), (-.5, 0, -.5), (-.5, 0, .5), (.5, 0, .5)], 1., q, STRIPES, uv=(3, 1.5), wave=.05)
    return t


@thing(floor=False, plain=True)
def sail_plain(q):
    t = Thing()
    cloth(t, [(.5, 0, -.5), (-.5, .12, -.5), (-.5, 0, .5), (.5, -.1, .5)], 1., q, CLOTH, uv=(6, 3), wave=.05)
    return t


@thing(floor=False, plain=True)
def bunting(q):
    """small flags on a string, one unit long, hanging .1 of it; drawn out along x"""
    t = Thing()
    n = 14
    dyes = [(1.5, .16, .08), (1.4, .85, .12), (.10, .45, 1.2), (.16, .80, .30), (1.45, 1.35, 1.1)]
    y = lambda u: -4 * u * (1 - u)
    if q < 2:
        for i in range(8):
            a, b = i / 8, (i + 1) / 8
            t.log((.5 - a, y(a), 0), (.5 - b, y(b), 0), .0008, .0008, CLOTH, (.3, .25, .2), sides=3, closed=False)
    for i in range(n):
        a, b = (i + .16) / n, (i + .84) / n
        ps = [(.5 - a, y(a), 0), (.5 - b, y(b), 0), (.5 - (a + b) / 2, (y(a) + y(b)) / 2 - .42, 0)]
        for g in (ps, ps[::-1]):
            t.poly(g, CLOTH + SOFT, dyes[i % 5], uv=[(0, 0), (.4, 0), (.2, .5)])
    return t


@thing(floor=False)
def washing(q):
    """four metres of line between two poles, and everything a family wore yesterday"""
    t = Thing()
    r = Random(11)
    if q < 2:
        t.log((2, 1.9, 0), (0, 1.78, 0), .006, .006, CLOTH, (.5, .45, .4), sides=3, closed=False)
        t.log((0, 1.78, 0), (-2, 1.9, 0), .006, .006, CLOTH, (.5, .45, .4), sides=3, closed=False)
    for x in (2, -2):
        t.log((x, 0, 0), (x, 1.95, 0), .028, .022, WOOD, W, sides=(6, 4, 3)[q])
    x = 1.75
    for w, h, col, kind in ((.62, .95, (1.5, 1.4, 1.25), 0), (.40, .70, (.28, .50, .95), 1), (.55, .75, (1.35, .30, .14), 0), (.42, .72, (1.4, 1.35, 1.2), 1), (.70, 1.0, (1.3, .78, .20), 0), (.34, .5, (.26, .62, .42), 0)):
        n = (6, 3, 1)[q]
        top = 1.80 - .02
        low, high = [], []
        for i in range(n + 1):
            u = i / n
            z = .03 * sin(u * 9 + x * 5)
            low.append((x - u * w, top - h + .03 * sin(u * 5), z * 1.8 - .02))
            high.append((x - u * w, top, z * .3))
        for one, two, k in ((low, high, 1), (low[::-1], high[::-1], .8)):
            strip(t, one, two, CLOTH + SOFT, tuple(c * k for c in col))
        if kind and q == 0:  # sleeves
            for sx, e in ((x + .02, 1), (x - w - .02, -1)):
                ps = [(sx, top, 0), (sx + e * .24, top - .30, 0), (sx + e * .13, top - .36, 0), (sx - e * .05, top - .20, 0)]
                for g in (ps, ps[::-1]):
                    t.poly(g, CLOTH + SOFT, col)
        x -= w + r.uniform(.06, .14)
    return t


# ---------------------------------------------------------------- what stands about
def pot(t, x, z, h, r, q, tint=W, y=0., layer=CLAY, neck=.45):
    p = [(r * .42, y), (r * .82, y + h * .22), (r, y + h * .48), (r * .86, y + h * .70), (r * neck, y + h * .84), (r * neck * .95, y + h * .90), (r * (neck + .14), y + h)]
    n = (14, 8, 5)[q]
    (t.smooth if q == 0 else t.lathe)(p, layer, tint, x=x, z=z, sides=n)
    t.lathe([(r * (neck + .14), y + h), (r * neck, y + h * .93), (0, y + h * .92)], layer, NIGHT, x=x, z=z, sides=n)


@thing
def jar(q):
    """1.15 high, for oil or grain"""
    t = Thing()
    pot(t, 0, 0, 1.15, .40, q)
    if q == 0:
        for e in (1, -1):
            t.log((e * .19, 1.0, 0), (e * .33, .92, 0), .025, .025, CLAY, W, sides=6)
            t.log((e * .33, .92, 0), (e * .33, .76, 0), .025, .025, CLAY, W, sides=6)
    return t


@thing
def jars(q):
    """a family of them"""
    t = Thing()
    for x, z, h, r, c in ((.0, .05, .95, .32, W), (.62, -.05, .70, .27, (1.1, .95, .85)), (-.52, -.10, .52, .24, (.85, .8, .8)), (.22, -.48, .36, .19, (1.15, 1.05, .95)), (-.18, -.55, .28, .16, W)):
        pot(t, x, z, h, r, q, c)
    return t


@thing
def pots(q):
    """bowls and pans in stacks, red, blue and green glaze"""
    t = Thing()
    r = Random(5)
    for x, z, n, w, c in ((-.45, 0, 6, .22, (1.1, 1., .9)), (.0, .05, 8, .18, (.30, .55, 1.25)), (.42, -.02, 5, .24, (1.25, .95, .62)), (.16, -.42, 4, .17, (.42, .95, .55)), (-.28, -.42, 3, .20, W)):
        for i in range(n):
            y = i * .055
            if q == 2 and i % 2:
                continue
            t.lathe([(w * .5, y), (w, y + .09), (w * .93, y + .085)], CLAY, tuple(k * r.uniform(.85, 1.1) for k in c), x=x, z=z, sides=(12, 7, 4)[q])
        t.lathe([(w * .93, y + .085), (w * .4, y + .03), (0, y + .03)], CLAY, tuple(k * .5 for k in c), x=x, z=z, sides=(12, 7, 4)[q])
    return t


@thing
def sacks(q):
    """three open sacks: a heap of red, one of yellow, one of brown spice, as steep as they will lie"""
    t = Thing()
    for x, z, h, r, c in ((-.48, .0, .55, .26, (.95, .16, .04)), (.08, -.06, .60, .28, (1.25, .72, .08)), (.62, .04, .52, .25, (.50, .24, .10)), (.35, -.50, .38, .23, (.62, .70, .22))):
        n = (12, 7, 5)[q]
        t.smooth([(r * .85, 0), (r * 1.08, h * .35), (r * .98, h * .8), (r * 1.05, h * .93), (r * 1.12, h)], CLOTH, (.80, .64, .42), x=x, z=z, sides=n) if q == 0 else t.lathe([(r * .9, 0), (r * 1.05, h * .5), (r * 1.1, h)], CLOTH, (.80, .64, .42), x=x, z=z, sides=n)
        t.lathe([(r * 1.10, h), (r * .98, h * .96), (r * .42, h + r * .55), (.0, h + r * .86)], CLOTH, c, x=x, z=z, sides=n)
    return t


@thing
def baskets(q):
    """dates, oranges, flat bread"""
    t = Thing()
    r = Random(8)
    for x, z, w, h, what in ((-.46, .05, .30, .34, 0), (.24, .0, .33, .30, 1), (-.10, -.55, .28, .24, 2)):
        n = (12, 8, 5)[q]
        t.lathe([(w * .74, 0), (w, h), (w * .93, h), (w * .7, h * .5)], BASKET, W, x=x, z=z, sides=n)
        if what == 1:
            for i in range((22, 9, 0)[q]):
                a, d = i * 2.4, w * .88 * sqrt((i + .5) / (22 if q == 0 else 9))
                t.blob(x + d * cos(a), h + .10 * (1 - (d / w) ** 2) + .02, z + d * sin(a), .055, .055, .055, CLOTH, (1.5, .62, .08), sides=7, rows=4)
            t.blob(x, h - .02, z, w * .9, .10, w * .9, CLOTH, (1.3, .52, .07), sides=n, rows=4)
        elif what == 0:
            t.blob(x, h - .02, z, w * .92, .15, w * .92, CLAY, (.38, .28, .24), sides=n, rows=5)
        else:
            for i in range((4, 3, 1)[q]):
                t.lathe([(0, h + i * .035), (.17, h + i * .035 + .005), (.18, h + i * .035 + .02), (.10, h + i * .035 + .04), (0, h + i * .035 + .042)], CLOTH, (1.05, .68, .34), x=x + r.uniform(-.03, .03), z=z + r.uniform(-.03, .03), sides=n)
    return t


@thing
def crate(q):
    """a crate of boards with melons in it, and one more on its side"""
    t = Thing()
    for x, y in ((0, 0), (.1, .36)):
        for z in (-.24, .22):
            for i in range(3):
                t.block(x - .36, x + .36, y + .02 + i * .115, y + .11 + i * .115, z, z + .02, WOOD, W, along='x')
        for e in (-.36, .34):
            for i in range(3):
                t.block(x + e, x + e + .02, y + .02 + i * .115, y + .11 + i * .115, -.22, .22, WOOD, W, along='z')
    if q < 2:
        for i, (x, z) in enumerate(((-.12, -.09), (.14, -.10), (.34, .0), (.02, .10), (.24, .12))):
            t.blob(x, .70, z, .135, .125, .135, CLOTH, [(.42, .62, .16), (.70, .78, .22)][i % 2], sides=(10, 6)[q], rows=6)
    return t


@thing
def stall(q):
    """2.8 wide: a table under a striped roof on four poles, heaped with fruit"""
    t = Thing()
    for x in (-1.35, 1.35):
        for z, h in ((-.85, 2.25), (.85, 2.65)):
            t.log((x, 0, z), (x, h, z), .035, .030, WOOD, W, sides=(7, 5, 3)[q])
    cloth(t, [(1.6, 2.22, -1.05), (-1.6, 2.22, -1.05), (-1.6, 2.68, 1.0), (1.6, 2.68, 1.0)], .10, q, STRIPES, uv=(2, 1.3), valance=.18)
    t.block(-1.3, 1.3, .74, .80, -.62, .35, WOOD, W, along='x')
    if q < 2:
        hang = Thing()
        hung(hang, 2.56, .70, CLOTH, q, folds=9, deep=.02, over=0, uv=(3.2, .9), tint=(1.1, .55, .28))
        t.put(hang, 0, .75, -.60)
    else:
        t.panel((1.28, .04, -.62), (-2.56, 0, 0), (0, .7, 0), CLOTH, (1.1, .55, .28))
    dyes = [(1.5, .60, .08), (.95, .16, .06), (.62, .78, .20), (1.35, .95, .25), (.36, .20, .16)]
    for i in range(5):
        x = -1.04 + i * .52
        t.lathe([(.17, .80), (.23, .93), (.215, .93), (.16, .86)], BASKET, W, x=x, z=-.32, sides=(10, 6, 4)[q])
        t.blob(x, .90, -.32, .20, .15, .20, CLOTH, dyes[i], sides=(10, 6, 4)[q], rows=5)
        if q == 0:
            for k in range(11):
                a, d = k * 2.4, .17 * sqrt((k + .5) / 11)
                t.blob(x + d * cos(a), 1.04 - .10 * (d / .17) ** 2, -.32 + d * sin(a), .045, .045, .045, CLOTH, tuple(c * (.85 + .06 * (k % 5)) for c in dyes[i]), sides=6, rows=4)
        t.blob(x, .84, .08, .19, .13, .17, CLOTH, dyes[(i + 2) % 5], sides=(8, 6, 4)[q], rows=4)
    if q < 2:
        lamp(t, .5, 2.15, -.3, q, 1.2)
    return t


@thing
def stall_pots(q):
    """2.6 wide: pots on three steps, and more of them on the ground"""
    t = Thing()
    dyes = [W, (.30, .42, .72), (1., .86, .62), (.40, .58, .38), (.90, .66, .58), (.72, .62, .52)]
    for i, (y, z) in enumerate(((.30, -.30), (.66, .05), (1.02, .40))):
        t.block(-1.3, 1.3, y - .05, y, z - .18, z + .18, WOOD, W, along='x')
        for x in (-1.22, 1.16):
            t.block(x, x + .06, 0, y - .05, z - .16, z + .16, WOOD, HALF, along='y', skip='bB')
        for k in range(7):
            x = -1.08 + k * .36
            pot(t, x, z, .24 + .05 * ((k * 3 + i) % 3), .115 + .02 * ((k + i) % 2), max(q, 1), dyes[(k * 2 + i * 3) % 6], y)
    for k in range(4):
        pot(t, -.9 + k * .6, -.80 + .06 * (k % 2), .42 + .1 * (k % 2), .20, q, dyes[(k + 1) % 5])
    return t


def frame(t, w, q, *, front=2.25, back=2.65, layer=STRIPES):
    """four poles and a cloth: what every stall in the market has"""
    for x in (-w / 2, w / 2):
        for z, h in ((-.85, front), (.85, back)):
            t.log((x, 0, z), (x, h, z), .035, .030, WOOD, W, sides=(7, 5, 3)[q])
    a = w / 2 + .22
    cloth(t, [(a, front - .03, -1.05), (-a, front - .03, -1.05), (-a, back + .03, 1.0), (a, back + .03, 1.0)], .10, q, layer, uv=(2, 1.3), valance=.18)


@thing
def stall_spice(q):
    """2.8 wide: spices in cones as steep as they will lie, in two rows of brass and basket"""
    t = Thing()
    frame(t, 2.7, q)
    dyes = [(.78, .06, .02), (.93, .52, .03), (.62, .30, .07), (.90, .30, .03), (.42, .17, .08), (.55, .52, .10), (.80, .66, .30), (.30, .09, .05)]
    for row, (y, z) in enumerate(((.62, -.42), (.92, .14))):
        t.block(-1.3, 1.3, -.05 if row == 0 else .5, y, z - .27, z + .27, WOOD if row else STRIPES, W, along='x', skip='C')
        for i in range(5):
            x, r, c = -1.04 + i * .52, .215, dyes[(i * 3 + row * 4 + i // 3) % 8]
            n = (14, 8, 5)[q]
            t.lathe([(r * .86, y), (r, y + .11), (r * .93, y + .11)], METAL if (i + row) % 2 else BASKET, BRASS if (i + row) % 2 else W, x=x, z=z, sides=n)
            t.lathe([(r * .95, y + .10), (r * .52, y + .27), (r * .10, y + .43), (0, y + .44)], CLOTH, c, x=x, z=z, sides=n)
    if q < 2:
        lamp(t, -.6, 2.25, -.2, q, 1.1)
        lamp(t, .7, 2.28, -.1, q, 1.3)
    return t


@thing
def stall_lamps(q):
    """2.6 wide: lamps of brass and copper by the dozen, and most of them are lit"""
    t = Thing()
    for x in (-1.3, 0, 1.3):
        t.log((x, 0, .5), (x, 2.75, .5), .035, .030, WOOD, W, sides=(7, 5, 3)[q])
    for y, z in ((2.7, -.5), (2.7, .5), (1.95, .5)):
        t.log((-1.4, y, z), (1.4, y, z), .025, .025, WOOD, W, sides=(6, 4, 3)[q])
    for x in (-1.3, 1.3):
        t.log((x, 2.7, -.55), (x, 2.7, .55), .025, .025, WOOD, W, sides=(6, 4, 3)[q])
        t.log((x, 0, -.5), (x, 2.7, -.5), .030, .026, WOOD, W, sides=(6, 4, 3)[q])
    r = Random(12)
    for y, z, n in ((2.68, -.5, 6), (2.68, .5, 5), (1.93, .5, 6)):
        for i in range(n):
            x = -1.1 + 2.2 * i / (n - 1) + r.uniform(-.05, .05)
            s, d = r.uniform(.75, 1.55), r.uniform(.04, .30)
            if q < 2:
                t.log((x, y, z), (x, y - d, z), .005, .005, METAL, IRON, sides=3, closed=False)
            lamp(t, x, y - d, z, max(q, 1 if i % 2 else q), s)
    t.block(-1.25, 1.25, .40, .46, -.35, .40, WOOD, W, along='x')
    for i in range(5):  # trays and pots of copper below
        x = -1.0 + i * .5
        t.lathe([(.10, .46), (.17, .60), (.12, .72), (.06, .78), (.08, .84)], METAL, COPPER if i % 2 else BRASS, x=x, z=-.05, sides=(12, 7, 4)[q])
    return t


@thing
def stall_slippers(q):
    """2.8 wide: slippers of soft leather on a slanting board, toe to toe, and bags on hooks above them"""
    t = Thing()
    frame(t, 2.7, q, layer=CLOTH)
    r = Random(14)
    dyes = [(.93, .58, .06), (.80, .10, .04), (.90, .82, .66), (.12, .30, .62), (.62, .28, .10), (.16, .42, .26), (.88, .36, .08), (.34, .14, .08)]
    lift = lambda k: (.55 + k * .24, -.55 + k * .30)
    t.poly([(1.3, .45, -.72), (-1.3, .45, -.72), (-1.3, 1.62, .74), (1.3, 1.62, .74)], WOOD, W, uv=[(0, 0), (2.2, 0), (2.2, 1.5), (0, 1.5)])
    t.poly([(1.3, 0, -.70), (-1.3, 0, -.70), (-1.3, .46, -.70), (1.3, .46, -.70)], STRIPES, W, uv=[(0, 0), (1.6, 0), (1.6, .3), (0, .3)])
    for x, f in ((1.3, 1), (-1.3, -1)):
        t.poly([(x, 0, -.72), (x, .45, -.72), (x, 1.62, .74), (x, 0, .74)][::-f], WOOD, HALF)
    rows, many = (5, 13) if q == 0 else (5, 7) if q == 1 else (3, 4)
    for k in range(rows):
        y, z = lift(k * 4 / max(1, rows - 1))
        c = dyes[(k * 3) % 8]
        for i in range(many):
            x = -1.18 + 2.36 * (i + .5) / many
            c = dyes[(k * 3 + i // 3) % 8]
            w = 2.36 / many * .40
            t.blob(x, y + .045, z, w, .038, .125, CLOTH, c, sides=(7, 5, 4)[q], rows=4, pitch=-.67)
    if q < 2:
        for i in range(6):
            x, c = -1.1 + i * .44, dyes[(i * 5 + 4) % 8]
            t.log((x, 2.45, .5), (x, 2.1, .52), .008, .008, CLAY, (.3, .15, .08), sides=3, closed=False)
            t.blob(x, 1.95, .52, .15, .17, .06, CLAY, tuple(k * .9 for k in c), sides=(9, 6)[q], rows=5)
    return t


@thing
def stall_tea(q):
    """2.6 wide: a copper urn that steams, glasses in rows, mint, and a lamp"""
    t = Thing()
    frame(t, 2.5, q)
    t.block(-1.22, 1.22, 0, .88, -.55, .20, PAINT, W, along='y', skip='b')
    t.block(-1.27, 1.27, .88, .93, -.60, .25, WOOD, W, along='x')
    n = (16, 9, 5)[q]
    t.smooth([(.20, .93), (.26, 1.05), (.29, 1.30), (.25, 1.55), (.13, 1.66), (.14, 1.72), (.05, 1.82), (.05, 1.95)], METAL, COPPER, x=.62, z=-.10, sides=n) if q == 0 else t.lathe([(.20, .93), (.29, 1.30), (.13, 1.66), (.05, 1.95)], METAL, COPPER, x=.62, z=-.10, sides=n)
    if q < 2:
        t.log((.62, 1.12, -.36), (.62, 1.10, -.46), .02, .015, METAL, BRASS, sides=6)
        for i in range((21, 9)[q]):
            t.lathe([(.020, .93), (.028, 1.02)], METAL, [(.95, .42, .10), (.85, .85, .80), (.30, .62, .35)][i % 3], x=-1.0 + (i % 7) * .15, z=-.42 + (i // 7) * .13, sides=5)
        for x in (-.75, -.35):
            t.smooth([(.06, .93), (.10, 1.0), (.08, 1.09), (.035, 1.15), (.04, 1.17), (.0, 1.23)], METAL, (.9, .9, .95), x=x, z=.06, sides=8)
        t.lathe([(.12, .93), (.16, 1.08), (.14, 1.08)], BASKET, W, x=.12, z=.02, sides=8)
        t.blob(.12, 1.12, .02, .16, .10, .16, CLOTH, (.16, .36, .08), sides=8, rows=5)
        lamp(t, -.5, 2.25, -.15, q, 1.5)
    return t


@thing
def poufs(q):
    """round cushions of leather with a star stitched on top, in three piles"""
    t = Thing()
    dyes = [(.62, .24, .09), (.80, .12, .05), (.90, .55, .10), (.40, .16, .08), (.86, .78, .62), (.14, .30, .48)]
    k = 0
    for x, z, n in ((-.52, .0, 3), (.10, .10, 4), (.66, -.05, 2), (-.18, -.48, 1), (.42, -.52, 1)):
        for i in range(n):
            t.smooth([(.18, i * .27), (.28, i * .27 + .05), (.30, i * .27 + .13), (.27, i * .27 + .22), (.14, i * .27 + .27), (0, i * .27 + .265)], CLAY, dyes[k % 6], x=x, z=z, sides=(14, 8, 5)[q]) if q == 0 else t.lathe([(.22, i * .27), (.30, i * .27 + .13), (.22, i * .27 + .26), (0, i * .27 + .27)], CLAY, dyes[k % 6], x=x, z=z, sides=(14, 8, 5)[q])
            k += 1
    return t


def torus(t, x, y, z, R, r, layer, tint, n=20, m=5, axis='x'):
    """a wheel's rim"""
    pts, nrm, uv, faces = [], [], [], []
    for i in range(n + 1):
        a = tau * i / n
        for j in range(m + 1):
            b = tau * j / m
            d = R + r * cos(b)
            p, k = (r * sin(b), d * cos(a), d * sin(a)), (sin(b), cos(b) * cos(a), cos(b) * sin(a))
            if axis == 'z':
                p, k = (p[2], p[1], -p[0]), (k[2], k[1], -k[0])
            pts.append((x + p[0], y + p[1], z + p[2]))
            nrm.append(k)
            uv.append((i / 4, j / m * .3))
    for i in range(n):
        for j in range(m):
            o = i * (m + 1) + j
            faces += [(o, o + 1, o + m + 2), (o, o + m + 2, o + m + 1)]
    p, q, s = (pts[i] for i in faces[0])
    if sum(a * b for a, b in zip(cross(sub(q, p), sub(s, p)), nrm[faces[0][0]])) < 0:
        faces = [f[::-1] for f in faces]
    t.poly(pts, layer, tint, uv=uv, normals=nrm, faces=faces)


@thing
def cart(q):
    """Two wheels, a floor, two shafts that lean on the ground, a load of straw and sacks. Its shafts point along -z"""
    t = Thing()
    R = .58
    for x in (-.86, .86):
        torus(t, x, R, .35, R - .05, .048, WOOD, HALF, n=(24, 14, 8)[q], m=(6, 4, 3)[q])
        t.log((x - .08, R, .35), (x + .08, R, .35), .09, .08, WOOD, W, sides=(9, 6, 4)[q])
        for i in range(10 if q < 2 else 4):
            a = tau * i / (10 if q < 2 else 4)
            t.log((x, R, .35), (x, R + (R - .07) * cos(a), .35 + (R - .07) * sin(a)), .024, .020, WOOD, W, sides=(5, 4, 3)[q], closed=False)
    t.log((-.8, R, .35), (.8, R, .35), .04, .04, WOOD, HALF, sides=5)
    tip = lambda x, y, z: (x, y - .10 * (0.35 - z) , z)
    u = Thing()
    u.block(-.66, .66, .70, .76, -.75, 1.35, WOOD, W, along='z')
    for x in (-.66, .62):
        u.block(x, x + .04, .76, 1.10, -.75, 1.35, PAINT, W, along='z')
    u.block(-.62, .62, .76, 1.10, 1.31, 1.35, PAINT, W, along='x')
    for x in (-.58, .58):
        u.log((x, .68, .2), (x * .72, .66, -2.65), .045, .032, WOOD, W, sides=(7, 5, 3)[q])
    if q < 2:
        for x, z, s in ((-.25, .85, .34), (.28, .90, .30), (.05, .25, .36), (-.30, -.2, .30), (.32, -.30, .28)):
            u.blob(x, .92, z, s, .26, s * .95, CLOTH, (.82, .66, .42), sides=(10, 6)[q], rows=6)
        u.blob(.0, 1.22, .55, .34, .20, .42, BASKET, (1.1, 1., .7), sides=(9, 6)[q], rows=5)
    else:
        u.blob(0, .95, .3, .55, .34, .95, CLOTH, (.82, .66, .42), sides=6, rows=4)
    u.bend(tip)
    t.put(u)
    return t


@thing
def donkey(q):
    """Grey, with a pale nose, and in no hurry. 1.15 at the withers; it looks along -z"""
    t = Thing()
    fur, pale, dark = (.62, .52, .45), (1.15, 1.05, .92), (.24, .19, .17)
    s, r = (14, 8, 5)[q], (9, 6, 4)[q]
    lay = CLOTH
    t.blob(0, .86, .18, .245, .275, .60, lay, fur, sides=s, rows=r)
    t.blob(0, .90, .52, .235, .27, .30, lay, fur, sides=s, rows=r)
    t.blob(0, .90, -.22, .215, .27, .26, lay, fur, sides=s, rows=r)
    t.blob(0, .70, .15, .20, .17, .48, lay, pale, sides=s, rows=r)
    # neck and head
    for k in range(5):
        u = k / 4
        t.blob(0, 1.02 + .30 * u, -.36 - .26 * u, .125 - .035 * u, .165 - .035 * u, .17 - .03 * u, lay, fur, sides=s, rows=r, pitch=-.6)
    t.blob(0, 1.33, -.74, .105, .135, .19, lay, fur, sides=s, rows=r, pitch=.55)
    t.blob(0, 1.18, -.92, .078, .090, .165, lay, fur, sides=s, rows=r, pitch=.75)
    t.blob(0, 1.08, -1.00, .073, .070, .085, lay, pale, sides=s, rows=r, pitch=.75)
    for e in (1, -1):
        u = Thing()
        u.blob(0, .15, 0, .045, .165, .022, lay, dark if q == 2 else fur, sides=(8, 6, 4)[q], rows=(7, 5, 3)[q])
        u.blob(0, .15, -.010, .028, .13, .018, lay, dark, sides=(8, 6, 4)[q], rows=(7, 5, 3)[q])
        u.bend(lambda x, y, z: (x + e * .30 * y, y, z + .28 * y))
        t.put(u, e * .055, 1.44, -.66)
        if q == 0:
            t.blob(e * .083, 1.35, -.80, .018, .020, .022, METAL, (.03, .02, .02), sides=7, rows=5)
            t.blob(e * .034, 1.06, -1.075, .012, .010, .010, lay, dark, sides=6, rows=4)
        for z, k in ((-.24, 1), (.60, -1)):
            x = e * .125
            t.log((x, .80, z), (x, .42, z + .02 * k), .085, .048, lay, fur, sides=(8, 6, 4)[q])
            t.blob(x, .42, z + .02 * k, .052, .055, .055, lay, fur, sides=(8, 5, 4)[q], rows=4)
            t.log((x, .42, z + .02 * k), (x, .09, z - .01), .040, .034, lay, fur, sides=(8, 6, 4)[q])
            t.lathe([(.058, 0), (.044, .10)], lay, dark, x=x, z=z - .015, sides=(8, 6, 4)[q])
    for k in range((9, 5, 2)[q]):  # a mane like a brush
        u = k / ((9, 5, 2)[q] - .999)
        t.blob(0, 1.18 + .30 * u, -.26 - .30 * u, .022, .055, .055, lay, dark, sides=6, rows=4)
    t.log((0, .98, .80), (0, .52, .90), .030, .020, lay, fur, sides=6)
    t.blob(0, .46, .905, .035, .10, .035, lay, dark, sides=6, rows=5)
    if q < 2:  # a blanket with stripes on its back
        n = 10
        arc = [(.262 * cos(pi * i / n), .88 + .292 * sin(pi * i / n)) for i in range(n + 1)]
        strip(t, [(x, y, .46) for x, y in arc], [(x, y, -.08) for x, y in arc], STRIPES, W, size=.6)
    return t


def cat(q, lies):
    t = Thing()
    fur, light = (.62, .36, .19), (.90, .80, .66)
    s, r = (12, 7, 4)[q], (8, 5, 3)[q]
    if lies:
        t.blob(0, .085, 0, .105, .085, .20, CLOTH, fur, sides=s, rows=r)
        t.blob(.02, .10, .11, .100, .092, .11, CLOTH, fur, sides=s, rows=r)
        t.blob(0, .15, -.20, .062, .056, .062, CLOTH, fur, sides=s, rows=r)
        ey, ez = .195, -.19
        for e in (1, -1):
            t.log((e * .05, .025, -.10), (e * .045, .02, -.27), .022, .018, CLOTH, light, sides=(6, 5, 3)[q])
        t.log((.09, .03, .20), (.16, .02, .0), .020, .014, CLOTH, fur, sides=(6, 5, 3)[q])
        mz, my = -.255, .138
    else:
        t.blob(0, .13, .05, .085, .125, .105, CLOTH, fur, sides=s, rows=r)
        t.blob(0, .22, -.01, .062, .12, .070, CLOTH, fur, sides=s, rows=r, pitch=.25)
        t.blob(0, .20, -.055, .042, .095, .035, CLOTH, light, sides=s, rows=r)
        t.blob(0, .355, -.045, .062, .055, .060, CLOTH, fur, sides=s, rows=r)
        ey, ez = .40, -.035
        for e in (1, -1):
            t.log((e * .035, .20, -.07), (e * .035, .01, -.085), .022, .017, CLOTH, fur, sides=(6, 5, 3)[q])
            t.blob(e * .07, .05, .0, .035, .055, .08, CLOTH, fur, sides=(7, 5, 3)[q], rows=4)
        t.log((.06, .025, .13), (.15, .02, -.02), .018, .012, CLOTH, fur, sides=(6, 5, 3)[q])
        mz, my = -.10, .343
    for e in (1, -1):
        t.poly([(e * .012, ey - .005, ez), (e * .055, ey - .02, ez), (e * .042, ey + .045, ez + .005)][::-e], CLOTH, fur)
        t.poly([(e * .012, ey - .005, ez + .012), (e * .055, ey - .02, ez + .012), (e * .042, ey + .045, ez + .007)][::e], CLOTH, fur)
    if q == 0:
        t.blob(0, my, mz + .012, .026, .018, .020, CLOTH, light, sides=7, rows=4)
        for e in (1, -1):
            t.blob(e * .026, my + .026, mz + .022, .009, .010, .008, METAL, (.10, .22, .06), sides=6, rows=4)
    return t


@thing
def cat_sits(q):
    return cat(q, False)


@thing
def cat_lies(q):
    return cat(q, True)


@thing
def dove(q):
    """white, on the edge of a roof"""
    t = Thing()
    c = (.98, .95, .91)
    s = (8, 6, 4)[q]
    t.blob(0, .10, .0, .055, .058, .105, CLOTH, c, sides=s, rows=(6, 4, 3)[q], pitch=.35)
    t.blob(0, .175, -.075, .030, .034, .034, CLOTH, c, sides=s, rows=4)
    t.poly([(.030, .085, .07), (-.030, .085, .07), (-.042, .06, .20), (.042, .06, .20)], CLOTH, c)
    t.poly([(.030, .085, .07), (.042, .06, .20), (-.042, .06, .20), (-.030, .085, .07)], CLOTH, c)
    if q == 0:
        t.log((0, .172, -.10), (0, .165, -.125), .007, .002, CLOTH, (.5, .35, .25), sides=4)
        for e in (1, -1):
            t.log((e * .018, .05, .0), (e * .018, 0, -.008), .005, .005, CLOTH, (1.1, .3, .2), sides=4)
            t.blob(e * .046, .105, .035, .014, .042, .09, CLOTH, (.80, .79, .80), sides=6, rows=4, pitch=.25)
    return t


@thing
def bicycle(q):
    """an old one, leaning against the wall; its wheels stand along x"""
    t = Thing()
    tube = lambda a, b, r=.016, c=(.16, .42, .36): t.log(a, b, r, r, METAL, c, sides=(6, 4, 3)[q], closed=False)
    for x in (-.54, .54):
        torus(t, x, .34, 0, .325, .016, METAL, (.06, .055, .05), n=(22, 14, 8)[q], m=(5, 4, 3)[q], axis='z')
        if q < 2:
            for i in range(9):
                a = tau * i / 9
                t.log((x, .34, 0), (x + .31 * cos(a), .34 + .31 * sin(a), 0), .003, .003, METAL, (.6, .6, .6), sides=3, closed=False)
    head, seat, crank, rear = (.38, .80, 0), (-.20, .82, 0), (-.06, .30, 0), (-.54, .34, 0)
    for a, b in ((head, seat), (head, crank), (seat, crank), (crank, rear), (seat, rear), (head, (.54, .34, 0))):
        tube(a, b)
    tube(head, (.35, .96, 0))
    tube((.36, .96, -.27), (.36, .96, .27), .012, (.5, .5, .5))
    t.blob(-.24, .90, 0, .13, .035, .075, CLAY, (.35, .25, .2), sides=(8, 6, 4)[q], rows=4)
    torus(t, -.06, .30, .03, .09, .008, METAL, IRON, n=(12, 8, 6)[q], m=3, axis='z')
    if q < 2:
        t.lathe([(.13, .62), (.17, .82), (.155, .82), (.12, .66)], BASKET, W, x=.60, sides=(9, 6)[q])
    t.bend(lambda x, y, z: (x, y, z + .16 * y))
    return t


@thing
def tea(q):
    """a low round table with a pot and small glasses, and three stools round it"""
    t = Thing()
    n = (14, 8, 5)[q]
    t.lathe([(.36, .36), (.38, .38), (.38, .41), (0, .415)], METAL, BRASS, sides=n)
    t.lathe([(.20, 0), (.06, .18), (.20, .36)], WOOD, W, sides=(8, 6, 4)[q])
    if q < 2:
        t.smooth([(.05, .415), (.085, .47), (.07, .55), (.03, .60), (.035, .62), (.012, .66), (0, .67)], METAL, (1.1, 1.1, 1.15), sides=n)
        t.log((-.07, .48, 0), (-.16, .60, 0), .012, .007, METAL, (1.1, 1.1, 1.15), sides=5)
        for i in range(4):
            a = tau * i / 4 + .5
            t.lathe([(.018, .415), (.024, .48)], METAL, (.9, .45, .12), x=.24 * cos(a), z=.24 * sin(a), sides=6)
    for i in range(3):
        a = tau * i / 3 + .3
        x, z = .74 * cos(a), .74 * sin(a)
        t.lathe([(.17, .0), (.15, .20), (.18, .38), (.17, .40), (0, .41)], BASKET, W, x=x, z=z, sides=(9, 6, 4)[q])
        t.lathe([(.17, .40), (.175, .45), (.10, .48), (0, .485)], CLOTH, [(1.1, .16, .10), (.16, .34, .95), (1.2, .70, .15)][i], x=x, z=z, sides=(9, 6, 4)[q])
    return t


@thing
def well(q):
    """a ring of mud with a worn edge, two posts, a roller and a bucket"""
    t = Thing()
    n = (22, 12, 7)[q]
    t.lathe([(1.18, -.2), (1.12, .30), (1.08, .74), (.98, .84), (.86, .84), (.80, .74), (.80, -.1)], MUD, W, sides=n)
    t.lathe([(.80, -.08), (0, -.08)][::1], MUD, NIGHT, sides=n)
    for x in (-1.0, 1.0):
        t.log((x, .3, 0), (x * .96, 2.35, 0), .085, .070, WOOD, W, sides=(8, 6, 4)[q])
    t.log((-1.15, 2.25, 0), (1.15, 2.28, 0), .075, .07, WOOD, W, sides=(9, 6, 4)[q])
    if q < 2:
        t.log((-.25, 2.14, 0), (.25, 2.14, 0), .13, .13, WOOD, HALF, sides=(10, 6)[q])
        t.log((.05, 2.02, -.1), (.05, 1.12, -.1), .012, .012, CLOTH, (.9, .75, .5), sides=4, closed=False)
        t.lathe([(.12, .80), (.17, 1.10), (.155, 1.10), (.115, .84)], CLAY, HALF, x=.05, z=-.1, sides=(10, 6)[q])
    return t


@thing
def vat(q):
    """a dyer's basin: a thick ring of mud, stained, and in it the colour of the day. The paint of this piece is the dye"""
    t = Thing()
    n = (20, 11, 7)[q]
    t.lathe([(1.02, -.2), (.98, .40), (.92, .56), (.84, .60), (.76, .56), (.74, .44)], MUD, W, sides=n)
    pts = [(.75 * cos(tau * i / n), .47, .75 * sin(tau * i / n)) for i in range(n)]
    t.poly(pts[::-1], PAINT + EDGE, W, uv=[(.12 + .10 * p[0], .5 + .3 * p[2]) for p in pts][::-1], normals=[(0, 1, 0)] * n)
    if q < 2:
        t.log((-.5, .40, .3), (.75, .95, -.55), .028, .024, WOOD, W, sides=6)
    return t


@thing
def skeins(q):
    """wool of every colour hangs over poles to dry, 4 metres long"""
    t = Thing()
    dyes = [(1.35, .13, .05), (1.4, .70, .08), (.10, .24, 1.0), (.75, .08, .30), (.14, .62, .25), (1.35, .38, .05), (.36, .12, .62)]
    for x in (-2, 0, 2):
        for e in (1, -1):
            t.log((x, 0, e * .55), (x, 2.35, -e * .06), .04, .03, WOOD, W, sides=(6, 5, 3)[q])
    t.log((-2.2, 2.25, 0), (2.2, 2.25, 0), .035, .035, WOOD, W, sides=(6, 5, 3)[q])
    r = Random(4)
    n = (26, 26, 13)[q]
    for i in range(n):
        x = -1.9 + 3.8 * (i + .5) / n
        if abs(x) < .1:
            continue
        c = dyes[i * 7 // n]
        c = tuple(k * r.uniform(.8, 1.15) for k in c)
        long, w = r.uniform(1.15, 1.45), 3.8 / n * .54
        t.blob(x, 2.24 - long / 2, .03, w, long / 2, .055, CLOTH, c, sides=(7, 5, 4)[q], rows=(6, 4, 3)[q], size=.25)
    return t


@thing
def kiln(q):
    """a potter's oven, black where the smoke comes out; its mouth looks along -z"""
    t = Thing()
    n = (18, 11, 7)[q]
    t.smooth([(1.45, -.2), (1.40, .8), (1.22, 1.6), (.85, 2.25), (.46, 2.55), (.42, 2.85), (.34, 2.85)], MUD, W, sides=n) if q == 0 else t.lathe([(1.45, -.2), (1.40, .8), (1.22, 1.6), (.85, 2.25), (.42, 2.6), (.42, 2.85)], MUD, W, sides=n)
    t.lathe([(.34, 2.85), (.30, 2.5), (0, 2.5)], MUD, NIGHT, sides=n)
    u = Thing()
    surround(u, 1.1, 1.1, .7, .85, 'round', max(q, 0), depth=.5, proud=.1, wash=0)
    if q < 2:
        u.panel((.45, 0, .5), (-.9, 0, 0), (0, 1, 0), METAL + GLOW, (.9, .32, .06))
    t.put(u, 0, 0, -1.33)
    return t


@thing
def rack(q):
    """boards on trestles with a hundred bowls that dry in the sun, 3 metres"""
    t = Thing()
    for x in (-1.4, 1.36):
        for z in (-.3, .26):
            t.block(x, x + .05, 0, 1.75, z, z + .05, WOOD, W, along='y')
    for k, y in enumerate((.45, 1.05, 1.65)):
        t.block(-1.5, 1.5, y, y + .04, -.34, .34, WOOD, W, along='x')
        if q == 2:
            t.block(-1.4, 1.4, y + .04, y + .22, -.24, .24, CLAY, HALF, skip='b')
            continue
        for i in range(8):
            for z in (-.17, .17):
                h = (.20, .28, .16)[k]
                t.lathe([(.07, y + .04), (.13, y + .04 + h * .6), (.11 if k == 1 else .15, y + .04 + h)], CLAY, (1.2, 1.1, 1.0), x=-1.26 + i * .36, z=z, sides=(9, 5)[q])
    return t


@thing
def bench(q):
    """2.4 metres of low mud wall with a carpet over it: people sit on it, and behind it they stand. Drawn out along x"""
    t = Thing()
    prof = [(-.30, -.3), (-.285, .50), (-.25, .62), (-.16, .67), (.16, .67), (.25, .62), (.285, .50), (.30, -.3)]
    if q == 2:
        prof = [prof[0], prof[2], prof[5], prof[7]]
    strip(t, [(1.21, y, z) for z, y in prof], [(-1.21, y, z) for z, y in prof], MUD, W, smooth=True)
    for x, f in ((-1.21, 1), (1.21, -1)):
        t.poly([(x, y, z) for z, y in prof][::f], MUD, HALF, uv=[(z / 2, y / 2) for z, y in prof][::f])
    line = [(-.335, .02), (-.318, .50), (-.27, .655), (-.17, .705), (.17, .705), (.27, .655), (.318, .30)]
    if q == 2:
        line = [line[0], line[2], line[5]]
    run = [0]
    for (a, b), (c, d) in zip(line, line[1:]):
        run.append(run[-1] + hypot(c - a, d - b))
    pts, uv, ns, faces = [], [], [], []
    for i, (z, y) in enumerate(line):
        a, b = line[max(0, i - 1)], line[min(len(line) - 1, i + 1)]
        n = unit((0, b[0] - a[0], -(b[1] - a[1])))
        for x, u in ((.95, 0.), (-.95, 1.)):
            pts.append((x, y, z))
            uv.append((run[i] / run[-1], u))
            ns.append(n)
    for i in range(len(line) - 1):
        o = 2 * i
        faces += [(o, o + 1, o + 3), (o, o + 3, o + 2)]
    p, a, b = (pts[i] for i in faces[0])
    if sum(k * j for k, j in zip(cross(sub(a, p), sub(b, p)), ns[0])) < 0:
        faces = [f[::-1] for f in faces]
    t.poly(pts, RUG_A, W, uv=uv, normals=ns, faces=faces)
    return t


@thing
def rope(q):
    """two metres of rope between posts, drawn out along x: whoever watches stays behind it"""
    t = Thing()
    for x in (-1., 1.):
        t.log((x, -.3, 0), (x, 1.02, 0), .045, .035, WOOD, W, sides=(7, 5, 3)[q])
    n = (8, 4, 2)[q]
    for i in range(n):
        a, b = i / n, (i + 1) / n
        y = lambda u: .92 - .16 * 4 * u * (1 - u)
        t.log((-1 + 2 * a, y(a), 0), (-1 + 2 * b, y(b), 0), .020, .020, CLOTH, (1.25, .30, .12), sides=(6, 4, 3)[q], closed=False)
    return t


@thing
def tent(q):
    """5 by 4: dark cloth over poles, open to the front (-z), carpets on the ground"""
    t = Thing()
    a, c, e = 2.6, 2.1, 1.5
    up = {(-a, -c): 1.55, (0, -c): 2.0, (a, -c): 1.55, (-a, 0): 1.9, (0, 0): 2.55, (a, 0): 1.9, (-a, c): .9, (0, c): 1.2, (a, c): .9}
    n = (4, 2, 1)[q]
    for (x0, x1) in ((-a, 0), (0, a)):
        for (z0, z1) in ((-c, 0), (0, c)):
            cs = [(x1, up[(x1, z0)], z0), (x0, up[(x0, z0)], z0), (x0, up[(x0, z1)], z1), (x1, up[(x1, z1)], z1)]
            cloth(t, cs, .14, 2 if n == 1 else 1, STRIPES, uv=(1.4, 1.2))
    for (x, z), h in up.items():
        t.log((x, 0, z), (x, h, z), .035, .03, WOOD, W, sides=(6, 4, 3)[q])
    back = Thing()
    hung(back, 2 * a, 1.05, STRIPES, q, folds=8, over=0, uv=(4, .8))
    t.put(back, 0, 1.0, c)
    t.panel((a - .3, .02, -c + .2), (-2.2, 0, 0), (0, 0, 2.6), RUG_A, W, size=2.2)
    t.panel((-.1, .025, -c + .3), (-2.1, 0, 0), (0, 0, 2.4), RUG_B, W, size=2.1)
    if q < 2:
        for x, z, k in ((1.7, .9, 0), (.6, 1.1, 1), (-.8, 1.0, 2), (-1.8, .8, 0)):
            t.blob(x, .18, z, .34, .18, .24, CLOTH, [(1.2, .16, .08), (1.25, .75, .15), (.14, .30, .85)][k], sides=(10, 6)[q], rows=6)
    return t


@thing
def fire(q):
    """a bowl of iron on three legs, full of embers"""
    t = Thing()
    n = (14, 8, 5)[q]
    t.lathe([(.12, .55), (.34, .66), (.44, .84), (.41, .84), (.33, .74)], METAL, IRON, sides=n)
    t.lathe([(.36, .77), (.20, .86), (0, .90)], METAL + GLOW, (1., .36, .07), sides=n)
    for i in range(3):
        b = tau * i / 3
        t.log((.42 * cos(b), 0, .42 * sin(b)), (.26 * cos(b), .66, .26 * sin(b)), .022, .022, METAL, IRON, sides=(6, 4, 3)[q])
    return t


@thing(floor=False, plain=True)
def banner(q):
    """A long flag on a pole seven metres high. The paint of this piece is its colour"""
    t = Thing()
    t.log((0, 0, 0), (0, 7.2, 0), .055, .035, WOOD, W, sides=(7, 5, 3)[q])
    t.log((0, 6.95, 0), (-1.0, 6.98, 0), .025, .02, WOOD, W, sides=(5, 4, 3)[q])
    n = (10, 5, 2)[q]
    a, b = [], []
    for i in range(n + 1):
        v = i / n
        z = .16 * sin(v * 7) * v
        a.append((-.06, 6.9 - 4.6 * v, z))
        b.append((-.98 + .05 * sin(v * 9), 6.9 - 4.6 * v, z + .10 * v))
    strip(t, a, b, CLOTH + SOFT, W, size=2.0)
    strip(t, b, a, CLOTH + SOFT, W, size=2.0)
    t.blob(0, 7.25, 0, .08, .10, .08, METAL, BRASS, sides=(8, 6, 4)[q], rows=(6, 4, 3)[q])
    return t


@thing(floor=False)
def dyed(q):
    """1.7 by 4 metres of cloth, fresh out of the vat, hung down a wall to dry"""
    t = Thing()
    hung(t, 1.7, 4.0, CLOTH, q, folds=5, deep=.06, over=0, uv=(1.7, 4))
    return t


@thing(floor=False, plain=True)
def slats(q):
    """A roof of poles and reeds over a street, one unit wide and four metres long: the sun falls through it in stripes. Drawn out along x"""
    t = Thing()
    for z in (-1.6, 0, 1.6):
        t.log((.5, 0, z), (-.5, 0, z), .06, .06, WOOD, HALF, sides=(6, 4, 3)[q])
    r = Random(6)
    n = (78, 46, 22)[q]
    for i in range(n):
        if r.random() < .10:
            continue
        x, w, g = -.495 + .99 * i / (n - 1), .0040 * 78 / n, r.uniform(.55, .95)
        t.block(x - w, x + w, .06, .08, -2.05 + r.uniform(-.2, .2), 2.05 + r.uniform(-.2, .2), BASKET, (g, g * .92, g * .8), along='z', skip='' if q == 0 else 'cC')
    for x0, x1, z0, z1 in ((-.42, -.24, -1.9, .3), (.10, .23, -.6, 1.9)):
        t.block(x0, x1, .09, .11, z0, z1, BASKET, (.8, .74, .62), skip='aAcC')
    return t


@thing
def channel(q):
    """Two metres of a low wall that carries water to the garden, drawn out along x: a trough of mud, brim-full. The paint of this piece is the water"""
    t = Thing()
    prof = [(-.46, -.3), (-.43, .56), (-.38, .64), (-.30, .66), (-.27, .60)]
    for ps in (prof, [(-z, y) for z, y in prof][::-1]):
        strip(t, [(1.0, y, z) for z, y in ps], [(-1.0, y, z) for z, y in ps], MUD, W)
    water = [(1., .585, -.28), (-1., .585, -.28), (-1., .585, .28), (1., .585, .28)]
    if cross(sub(water[1], water[0]), sub(water[2], water[0]))[1] < 0:
        water.reverse()
    t.poly(water, PAINT + EDGE, W, uv=[(.12, .2), (.2, .2), (.2, .3), (.12, .3)], normals=[(0, 1, 0)] * 4)
    return t


@thing
def fountain(q):
    """A star of eight points with a rim to sit on, a bowl on a pillar, and water in both"""
    t = Thing()
    R = [3.4 if i % 2 else 2.75 for i in range(16)]
    P = lambda k, y: [(R[i % 16] * k * cos(tau * i / 16), y, R[i % 16] * k * sin(tau * i / 16)) for i in range(17)]
    for (k0, y0), (k1, y1), c in (((1.03, -.3), (1.0, .55), W), ((1.0, .55), (.88, .60), W), ((.88, .60), (.86, .2), HALF)):
        a, b = P(k0, y0), P(k1, y1)
        for i in range(16):
            t.poly([a[i + 1], a[i], b[i], b[i + 1]], MUD + EDGE, c, uv=[(0, 0), (.6, 0), (.6, .4), (0, .4)])
    disc = lambda ps, y: t.poly([(0, y, 0)] + ps, PAINT + EDGE, W, uv=[(.15, .25)] + [(.15 + .03 * cos(i), .25 + .03 * sin(i)) for i in range(len(ps))], normals=[(0, 1, 0)] * (len(ps) + 1), faces=[(0, i + 2, i + 1) for i in range(len(ps) - 1)])
    disc(P(.87, .47), .47)
    n = (18, 10, 6)[q]
    t.lathe([(.42, .2), (.36, .55), (.22, .75), (.20, 1.25), (.34, 1.40), (.95, 1.62), (1.08, 1.78), (1.0, 1.80), (.92, 1.72)], CLAY, (1., .92, .82), sides=n)
    disc([(.95 * cos(tau * i / n), 1.735, .95 * sin(tau * i / n)) for i in range(n + 1)], 1.735)
    t.lathe([(.12, 1.7), (.09, 2.1), (.20, 2.25), (0, 2.45)], CLAY, (1., .92, .82), sides=n)
    return t


@thing(floor=False, plain=True)
def beacon(q):
    """The lamp of the town: a lantern as high as a man, on top of the great tower"""
    t = Thing()
    lamp(t, 0, 3.0, 0, min(q, 1), 5.2)
    return t


@thing
def camel(q):
    """It kneels, chews and looks down on everybody. 2 metres to the top of its head; it looks along -z"""
    t = Thing()
    fur, dark, pale = (.80, .58, .36), (.42, .28, .17), (.92, .74, .52)
    s, r = (14, 9, 5)[q], (9, 6, 4)[q]
    for x, y, z, a, b, c in ((0, .62, .20, .46, .46, .98), (0, 1.10, .28, .30, .42, .46), (0, .58, -.55, .34, .40, .42)):
        t.blob(x, y, z, a, b, c, CLOTH, fur, sides=s, rows=r)
    for i, (y, z) in enumerate(((.62, -.80), (.60, -1.05), (.82, -1.24), (1.12, -1.30), (1.42, -1.30), (1.66, -1.36))):
        k = .21 - .022 * i
        t.blob(0, y, z, k, k * 1.15, k, CLOTH, fur, sides=s, rows=r)
    t.blob(0, 1.78, -1.50, .115, .125, .23, CLOTH, fur, sides=s, rows=r, pitch=.25)
    t.blob(0, 1.70, -1.72, .080, .085, .13, CLOTH, pale, sides=s, rows=r, pitch=.2)
    k = (8, 6, 4)[q]
    for e in (1, -1):
        t.blob(e * .10, 1.90, -1.38, .030, .055, .025, CLOTH, fur, sides=6, rows=4)
        if q == 0:
            t.blob(e * .098, 1.82, -1.58, .020, .022, .026, METAL, (.03, .02, .02), sides=7, rows=5)
        t.log((e * .30, .50, -.60), (e * .36, .13, -1.02), .13, .085, CLOTH, fur, sides=k)
        t.log((e * .36, .11, -1.05), (e * .32, .08, -.45), .085, .065, CLOTH, fur, sides=k)
        t.log((e * .36, .45, .72), (e * .46, .14, .28), .17, .09, CLOTH, fur, sides=k)
        t.log((e * .46, .12, .25), (e * .42, .08, .95), .085, .065, CLOTH, fur, sides=k)
    if q < 2:  # a blanket before the hump and one behind it
        for z0, z1, k in ((-.28, -.02, RUG_A), (.62, .92, RUG_B)):
            arc = [(.52 * cos(pi * i / 10), .52 + (.62 if z0 < 0 else .56) * sin(pi * i / 10)) for i in range(11)]
            strip(t, [(x, y, z1) for x, y in arc], [(x, y, z0) for x, y in arc], k, W, size=1.1)
        t.blob(0, 1.55, .28, .10, .14, .12, CLOTH, (.72, .10, .06), sides=8, rows=5)
    t.log((0, .72, 1.12), (.06, .22, 1.22), .035, .02, CLOTH, dark, sides=5)
    return t


# ---------------------------------------------------------------- what grows
def crown(t, x, y, z, q, seed, size=1., leaves=26):
    """The leaves of a palm: from upright in the middle to hanging outside; each folded a little along its rib"""
    r = Random(seed)
    n = (leaves, leaves * 2 // 3, leaves // 3)[q]
    for i in range(n):
        a = i * 2.39996 + r.uniform(-.2, .2)
        k = (i + .5) / n
        rise, long = 1.25 - 1.75 * k + r.uniform(-.1, .1), size * r.uniform(2.6, 3.4) * (.75 + .3 * k)
        half = size * r.uniform(.52, .66)
        m = (6, 4, 2)[q]
        c, s = cos(a), sin(a)
        mid, side = [], []
        px, py, ang = .06, 0., rise
        for j in range(m + 1):
            mid.append((px, py))
            ang -= (1.25 + .5 * k) / m
            px += cos(ang) * long / m
            py += sin(ang) * long / m
        pts, uv, ns, faces = [], [], [], []
        for j, (d, h) in enumerate(mid):
            v = j / m
            b0, b1 = mid[max(0, j - 1)], mid[min(m, j + 1)]
            tx, ty = b1[0] - b0[0], b1[1] - b0[1]
            l = hypot(tx, ty) or 1
            up = (-ty / l, tx / l)
            for e in (-1, 0, 1):
                drop = .30 * half * abs(e)
                ox, oy = d - up[0] * drop, h - up[1] * drop
                pts.append((x + c * ox - s * e * half, y + oy, z + s * ox + c * e * half))
                uv.append((.5 + .49 * e, 1 - v * .985))
                ns.append(unit((c * up[0] * .8 - s * e * .35, up[1] * .8 + .25, s * up[0] * .8 + c * e * .35)))
        for j in range(m):
            for e in (0, 1):
                o = j * 3 + e
                faces += [(o, o + 1, o + 4), (o, o + 4, o + 3)]
        g = .55 + .45 * (1 - k) + r.uniform(-.06, .06)
        tint = (g * (1.0 + .25 * k), g, g * (1 - .1 * k))
        t.poly(pts, FROND + SOFT, tint, uv=uv, normals=ns, faces=faces + [f[::-1] for f in faces])


def palm(q, high, seed, lean, size=1.):
    t = Thing()
    r = Random(seed)
    m = (14, 7, 3)[q]
    sides = (10, 7, 4)[q]
    at = lambda v: (lean * v * v, high * v, .3 * lean * sin(v * 3))
    rings, prev = [], None
    for j in range(m + 1):
        v = j / m
        x, y, z = at(v)
        rad = (.26 if v == 0 else .20 - .055 * v) * size
        rings.append((x, y, z, rad))
    for (x0, y0, z0, r0), (x1, y1, z1, r1) in zip(rings, rings[1:]):
        t.log((x0, y0, z0), (x1, y1, z1), r0 * .92, r1 * 1.12, WOOD, (.95, .88, .80), sides=sides, closed=False)  # every year's leaves have left a ring
    x, y, z = at(1)
    t.blob(x, y + .05, z, .30 * size, .34 * size, .30 * size, WOOD, (.8, .62, .42), sides=sides, rows=(6, 4, 3)[q])
    if q < 2:
        for i in range(5):  # dates
            a = i * 1.26 + r.random()
            t.blob(x + .42 * cos(a), y - .32, z + .42 * sin(a), .10, .24, .10, CLAY, (1.15, .55, .25), sides=6, rows=5)
    crown(t, x, y + .15, z, q, seed, size)
    return t


@thing(plain=True)
def palm_a(q):
    return palm(q, 8.6, 21, .9)


@thing(plain=True)
def palm_b(q):
    return palm(q, 6.2, 22, -.6)


@thing(plain=True)
def palm_c(q):
    """a young one: hardly any trunk yet"""
    return palm(q, 1.1, 23, .1, .85)


@thing(floor=False, plain=True)
def bougain(q):
    """Three metres of blossom hang over the edge of a wall; zero is the top of the wall. The paint of this piece is the colour of the flowers"""
    t = Thing()
    r = Random(31)
    n = (46, 26, 12)[q]
    for i in range(n):
        k = (i + .5) / n
        x = r.uniform(-1.5, 1.5)
        fall = 1.9 * (1 - (abs(x) / 1.75) ** 2) * r.random() ** .8
        y, z = .28 - fall, -.16 - .22 * sin(min(1, fall) * 1.6) - r.uniform(0, .14)
        s = r.uniform(.34, .52) * (1 if q < 2 else 1.5)
        a, b = r.uniform(0, tau), r.uniform(-.5, .5)
        nn = unit((.55 * x / 1.6 + r.uniform(-.3, .3), .45 + r.uniform(-.2, .3), -1))
        ux = unit(cross((0, 1, 0), nn))
        vy = cross(nn, ux)
        ca, sa = cos(a), sin(a)
        U = tuple(ux[j] * ca + vy[j] * sa for j in range(3))
        V = tuple(-ux[j] * sa + vy[j] * ca for j in range(3))
        ps = [tuple((x, y, z)[j] + (U[j] * e + V[j] * f) * s for j in range(3)) for e, f in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        g = .62 + .38 * (.4 + y / 1.6 + .4) + r.uniform(-.1, .1)
        w = sum(p * q_ for p, q_ in zip(cross(sub(ps[1], ps[0]), sub(ps[2], ps[0])), nn))
        f = [(0, 1, 2), (0, 2, 3)]
        t.poly(ps, BLOOM + SOFT, (g, g, g), uv=[(0, 1), (1, 1), (1, 0), (0, 0)], normals=[nn] * 4, faces=f + [k_[::-1] for k_ in f])
        del w, b, k
    return t


def tuft(t, r, n, c, spread, size):
    """twigs with leaves round a middle, each looking outwards"""
    for _ in range(n):
        a, k, el = r.uniform(0, tau), r.random() ** .5, r.uniform(-.2, 1.35)
        nn = unit((cos(a) * cos(el), sin(el) * .9 + .15, sin(a) * cos(el)))
        p = tuple(c[j] + nn[j] * spread[j] * (.72 + .28 * k) for j in range(3))
        ux = unit(cross((0, 1, 0), nn))
        vy = cross(nn, ux)
        w = r.uniform(0, tau)
        U = tuple(ux[j] * cos(w) + vy[j] * sin(w) for j in range(3))
        V = tuple(-ux[j] * sin(w) + vy[j] * cos(w) for j in range(3))
        s = size * r.uniform(.8, 1.2)
        ps = [tuple(p[j] + (U[j] * e + V[j] * f) * s for j in range(3)) for e, f in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        g = .55 + .45 * max(0, nn[1]) + r.uniform(-.08, .08)
        f = [(0, 1, 2), (0, 2, 3)]
        t.poly(ps, BLOOM + SOFT, (g, g, g), uv=[(0, 1), (1, 1), (1, 0), (0, 0)], normals=[nn] * 4, faces=f + [q[::-1] for q in f])


@thing(plain=True)
def orange_tree(q):
    """3.4 metres high, round, and full of oranges. (Paint: the colour of its blossom)"""
    t = Thing()
    r = Random(51)
    t.log((0, -.1, 0), (.05, 1.5, .03), .11, .075, WOOD, (.8, .75, .7), sides=(8, 6, 4)[q])
    for a in (0, 2.1, 4.2):
        t.log((.05, 1.35, .03), (.7 * cos(a), 2.2, .7 * sin(a)), .06, .03, WOOD, (.7, .65, .6), sides=(6, 5, 3)[q])
    tuft(t, r, (90, 46, 20)[q], (0, 2.45, 0), (1.15, .98, 1.15), (.34, .46, .66)[q])
    for i in range((30, 14, 0)[q]):
        a, el = r.uniform(0, tau), r.uniform(-.4, 1.1)
        t.blob(1.18 * cos(a) * cos(el), 2.45 + 1.0 * sin(el), 1.18 * sin(a) * cos(el), .055, .055, .055, CLOTH, (1., .42, .04), sides=(7, 5, 3)[q], rows=4)
    return t


@thing(plain=True)
def bush(q):
    """a round bush in flower, 1.3 metres high. The paint of this piece is the colour of the flowers"""
    t = Thing()
    tuft(t, Random(52), (44, 24, 10)[q], (0, .55, 0), (.72, .62, .72), (.30, .40, .60)[q])
    return t


@thing(plain=True)
def crop(q):
    """two metres of a bed with something green in it, knee-high; along x"""
    t = Thing()
    r = Random(53)
    for i in range((34, 18, 7)[q]):
        x, z, a = r.uniform(-1, 1), r.uniform(-.42, .42), r.uniform(0, tau)
        h, w, g = r.uniform(.30, .48), (.22, .30, .46)[q], r.uniform(.7, 1.05)
        c, s = cos(a) * w, sin(a) * w
        ps = [(x - c, -.03, z - s), (x + c, -.03, z + s), (x + c, h, z + s), (x - c, h, z - s)]
        f = [(0, 1, 2), (0, 2, 3)]
        t.poly(ps, FROND + SOFT, (g * .75, g, g * .55), uv=[(.02, .98), (.98, .98), (.98, .30), (.02, .30)], normals=[(0, 1, 0)] * 4, faces=f + [k[::-1] for k in f])
    return t


@thing
def plant(q):
    """a pot with something green in it that has been watered every evening"""
    t = Thing()
    r = Random(41)
    t.lathe([(.15, 0), (.22, .30), (.25, .34), (.24, .38), (.20, .37), (0, .34)], CLAY, W, sides=(12, 8, 5)[q])
    n = (16, 9, 4)[q]
    for i in range(n):
        a, d, y = r.uniform(0, tau), r.uniform(.02, .26), .42 + r.uniform(0, .45)
        s = r.uniform(.18, .28) * (1.4 if q == 2 else 1)
        nn = unit((cos(a) * .9, .5, sin(a) * .9))
        ux = unit(cross((0, 1, 0), nn))
        vy = cross(nn, ux)
        c = (d * cos(a), y, d * sin(a))
        ps = [tuple(c[j] + (ux[j] * e + vy[j] * f) * s for j in range(3)) for e, f in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        g = .6 + .5 * (y - .42) + r.uniform(-.1, .1)
        f = [(0, 1, 2), (0, 2, 3)]
        t.poly(ps, BLOOM + SOFT, (g, g, g), uv=[(0, 1), (1, 1), (1, 0), (0, 0)], normals=[nn] * 4, faces=f + [k[::-1] for k in f])
    return t


# ----------------------------------------------------------------
def wander(x, y, k):
    return k * (sin(x * 5.1 + y * 3.3) * .5 + sin(x * 11.7 - y * 8.9 + 2) * .3 + sin(y * 17.3 + x * 2.1) * .2)


def model(at):
    name, q = at
    t = THINGS[name](q)
    if name.startswith(('door', 'win', 'gate', 'shop')):  # smoothed by hand: no edge of the plaster is ruled
        for p, n, uv, c, ix in t.groups.values():
            for i in range(0, len(p), 3):
                if c[i // 3 * 4 + 3] == MUD + EDGE and p[i + 2] < 0:
                    x, y = p[i], p[i + 1]
                    p[i], p[i + 1] = x + wander(x, y, .030), y + wander(y, x + 4, .026)
    if name not in UNSHADED:
        shade(t, THINGS[name](1) if q == 0 else t, reach=2.0, floor=name not in OPEN_AIR, least=.30, rays=24)
    return dict(t.groups)


def build(names):
    keys = [(name, q) for name in names for q in range(3)]
    models = {f'{name}/{q}': Thing() for name, q in keys}
    with Pool(int(os.environ.get('JOBS', 1))) as pool:
        for t, groups in zip(models.values(), pool.imap(model, keys)):
            t.groups.update(groups)
    for name in names:
        print(f'{name:13}', *(models[f'{name}/{q}'].count() for q in range(3)), flush=True)
    return models


if __name__ == '__main__':
    names = sys.argv[1:] or list(THINGS)
    out = ROOT / ('assets/props/medina.glb' if not sys.argv[1:] else 'cache/medina-some.glb')
    out.parent.mkdir(parents=True, exist_ok=True)
    save_glb(out, build(names))
    print(out, out.stat().st_size // 1024, 'KB')
