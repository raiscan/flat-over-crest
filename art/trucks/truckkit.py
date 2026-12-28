"""What the five trucks share, on top of ../rx_clay/claykit.py: lines, bars and sheet metal; one desert tyre and one wheel in different sizes; axles, long springs, frame, engine, turbo, tanks, lamps, mirrors, a cab with panes in it, and a driver. The sketches of the Daft (daft_sketch.py) use it too.
Metres; x right, y nose, z up, origin on the ground in the middle of the wheelbase. A part is called node/material: the node is what will move by itself."""
import os, sys, time
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'rx_clay'))
from claykit import *

V = lambda *a: np.array(a, float)
rad = np.radians
class Truck:
    """collects the parts of one machine"""
    def __init__(s, name): s.name, s.P, s.t, s.paint = name, {}, time.time(), {}
    def add(s, key, *m): s.P.setdefault(key, []).extend(map(outward, m))
    def two(s, key, *m): s.add(key, *map(twin, m))                          # the same on the left
    def skin(s, key, F, box, h=.006, marks=(), lines=(), at=None, turn=None):
        """a smooth body from a formula. box: y0, y1, half width, z0, z1; marks: (material, function, where or None); lines: (function, where, half width); at: moved there"""
        node, mat = key.split('/'); b = Body(F, box, h)
        for m, g, w in marks: b.mark('paint_' if m == 'paint' else m, g, w)      # 'paint' is what the net calls the skin itself
        for l in lines: b.line(*l)
        for k, m in b.done().items():
            if turn: m = turned(m, *turn)
            if at is not None: m = moved(m, at)
            s.P.setdefault(node + '/' + (mat if k == 'paint' else k.rstrip('_')), []).append(m)
    def panel(s, key, F, box, holes, h=.006, thick=.005, inside='black', marks=(), lines=(), rim=None):
        """a thin skin: F without what lies in one of the holes, its edges cut clean; the same again a little further in, dark. rim: radius of a bead laid along the edges is not needed: the two skins stand close"""
        cuts = [('hole', c, None) for c in holes]; s.skin(key, F, box, h, [*marks, *cuts], lines)
        if inside:
            node = key.split('/')[0]; b = Body(lambda x, y, z: F(x, y, z) + thick, box, h); [b.mark('hole', c) for c in holes]; m = b.done().get('paint')
            if m: s.P.setdefault(node + '/' + inside, []).append((m[0], m[1][:, ::-1], -m[2]))
    def save(s, name=None):
        os.makedirs(HERE + '/work', exist_ok=True); save(HERE + '/work/%s.npz' % (name or s.name), s.P); A = np.concatenate([m[0] for k, v in s.P.items() if not k.startswith('rider') for m in v])
        print('%s: %.2f long, %.2f wide, %.2f high, y %.2f to %.2f, lowest %.3f; %d triangles; %.0f s' % (name or s.name, *np.ptp(A, 0)[[1, 0]], A[:, 2].max(), A[:, 1].min(), A[:, 1].max(), A[:, 2].min(), sum(len(m[1]) for k, v in s.P.items() if not k.startswith('rider') for m in v), time.time() - s.t))
# ------------------------------------------------------------------ lines and bars
def flow(P, n=60):
    """a soft line through points"""
    P = np.array(P, float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; c = [Curve(*zip(s, P[:, i])) for i in range(3)]; t = np.linspace(0, s[-1], n); return np.stack([f(t) for f in c], 1)
def even(way, n):
    way = np.array(way, float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(way, axis=0), axis=1))]; t = np.linspace(0, s[-1], n); return np.stack([np.interp(t, s, way[:, i]) for i in range(3)], 1)
def hose(way, r, segs=12, flat=None, caps=True):
    """a bar along points whose section does not twist; r: one radius or one per point; flat: (direction, factor): thinner in that direction"""
    way = np.array(way, float); r = np.broadcast_to(np.asarray(r, float), (len(way),)); t = unit_rows(np.gradient(way, axis=0)); u = np.cross(t[0], (0, 0, 1) if abs(t[0][2]) < .9 else (0, 1, 0)); R = []; a = np.linspace(0, 2 * PI, segs, endpoint=False)[:, None]
    for p, d, q in zip(way, t, r):
        u = u - (u @ d) * d; u = u / np.linalg.norm(u); w = np.cross(d, u); o = q * (np.cos(a) * u + np.sin(a) * w)
        if flat is not None: k = unit(flat[0]); o = o - np.outer(o @ k, k) * (1 - flat[1])
        R.append(p + o)
    return rings(R, caps=caps)
def rod(a, b, r, segs=12): return hose([a, (V(*a) + V(*b)) / 2, b], r, segs)
def bar(P, r, bend=.05, n=6, segs=12): return hose(bent(P, bend, n), r, segs)
def turn_on(prof, at, look, segs=32): return aim(lathe(prof, (0, 0, 0), 2, segs), look, at)      # a turned piece that looks along `look`
def box_bar(way, a, b, r=.005, up=(1, 0, 0)):
    """a square tube along points: a half across the line, b half along `up`; one value or one per point"""
    way = np.array(way, float); m = len(way); a, b = (np.broadcast_to(np.asarray(v, float), (m,)) for v in (a, b)); t = unit_rows(np.gradient(way, axis=0)); u = unit(up); R = []
    for p, d, q, w in zip(way, t, a, b): n = unit(np.cross(d, u)); k = unit(np.cross(n, d)); R.append([p + n * i + k * j for i, j in rrect(q, w, min(r, q * .9, w * .9), 4)])
    return rings(R, caps=True)
def mouth(at, look, r, deep=.05, wall=.002): return turn_on([(r - wall, -deep), (r - wall, .000), (r, .001), (r + .0005, -.002), (r + .0005, -deep)], at, look, 24), turn_on([(r - wall, -deep), (.0002, -deep)], at, look, 24)      # open end of a pipe: metal, dark
def hexes(places, axis, r=.006, h=.005):
    """heads of bolts"""
    return [turn_on([(r, 0), (r, h * .8), (r * .8, h), (.0002, h)], p, axis, 6) for p in places]
# ------------------------------------------------------------------ tyres
class Tread:
    """the section of a tyre: round (sq 2) or squarer. at(t), t from -1 to 1: radius, x and the way out of the skin"""
    def __init__(s, r, w, rr, rw, crown=None, sq=2.0): s.r, s.a, s.rr, s.rw, s.sq = r, w / 2, rr, rw, sq; s.c = crown or min(w * .46, (r - rr) * .62)
    def at(s, t):
        q = np.asarray(t, float) * PI / 2; e = 2 / s.sq; f = lambda q: (s.r - s.c + s.c * np.abs(np.cos(q)) ** e, s.a * np.sign(q) * np.abs(np.sin(q)) ** e); r, x = f(q); r1, x1 = f(q + 1e-3); r0, x0 = f(q - 1e-3); dr, dx = r1 - r0, x1 - x0; L = np.hypot(dr, dx) + 1e-12; return r, x, dx / L, -dr / L
    def carcass(s, segs=120, groove=None):
        t = np.linspace(-1, 1, 41 if groove else 23); r, x, nr, nx = s.at(t)
        if groove is not None: g = groove(t); r, x = r - nr * g, x - nx * g
        lo = [((s.r - s.c) - (s.r - s.c - s.rr) * np.sin(q), s.rw / 2 + (s.a - s.rw / 2) * np.cos(q)) for q in np.linspace(0, PI / 2, 8)[1:]]; return lathe([(a, -b) for a, b in lo[::-1]] + list(zip(r, x)) + lo, (0, 0, 0), 0, segs)
def knobs(T, rows, n, high):
    """blocks on a tyre. rows: (middle t, half its width in t, shift, part of the pitch it is long, lean, height factor); a row beside the middle is there on both sides"""
    P, F = [], []; k = 0; i = np.arange(n)
    for t0, half, off, long, lean, hf in rows:
        for s in ((1,) if t0 == 0 else (1, -1)):
            a, d = 2 * PI * (i + off) / n, PI / n * long; V8 = []
            for up, z in ((-.002, 1.0), (high * hf, .84)):
                for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1)): t = s * t0 + u * half * z; r, x, nr, nx = T.at(t); aa = a + v * d * z + lean * d * (t if t0 == 0 else t * s); R, X = r + nr * up, x + nx * up; V8.append(np.stack([np.full(n, X), R * np.cos(aa), R * np.sin(aa)], 1))
            q = np.stack(V8, 1).reshape(-1, 3); P.append(q); f = np.array([(4, 5, 6), (4, 6, 7), (0, 1, 5), (0, 5, 4), (1, 2, 6), (1, 6, 5), (2, 3, 7), (2, 7, 6), (3, 0, 4), (3, 4, 7)]); F.append((f[None] + 8 * i[:, None, None]).reshape(-1, 3) + k); k += len(q)
    return np.concatenate(P), np.concatenate(F), None
# ------------------------------------------------------------------ sheet metal
def strip(way, wide, crown, thick=.0022, n=9, lip=0.0, power=2.0):
    """a bent sheet along a line in the middle plane, as a mudguard: wide: half width (one or per point), crown: how far its edges drop; lip: a rolled edge"""
    way = np.array(way, float); m = len(way); W, C = (np.broadcast_to(np.asarray(v, float), (m,)) for v in (wide, crown)); t = unit_rows(np.gradient(way, axis=0)); up = np.cross(t, (1, 0, 0)); up = up * np.sign((up[m // 2] @ (0, 0, 1)) or 1); u = np.linspace(-1, 1, n); R = []
    for p, w, c, a in zip(way, W, C, up): top = [p + V(w * q, 0, 0) - a * c * abs(q) ** power for q in u]; R.append(top + [q - a * thick for q in top[::-1]])
    return rings(R, caps=True)
def round_way(c, r, a0, a1, n=30): a = rad(np.linspace(a0, a1, n)); return np.stack([0 * a, c[1] + r * np.cos(a), c[2] + r * np.sin(a)], 1)      # degrees, 0 ahead, 90 above
def ends(n, f=.12, least=.35): s = np.linspace(0, 1, n); return least + (1 - least) * np.sqrt(np.clip(np.minimum(s, 1 - s) / f, 0, 1) * (2 - np.clip(np.minimum(s, 1 - s) / f, 0, 1)))      # both ends of a sheet round
def skid(add, way, wide, crown=0.0, key='frame/alu', thick=.004): add(key, strip([(0, *p) for p in bent([(0, *p) for p in way], .06, 6)[:, 1:]], wide, crown, thick))      # a plate under the engine, along (y, z)
# ------------------------------------------------------------------ somebody to ride it: 1.78 m tall, everywhere the same
THIGH, SHIN, ARM, FORE, SPINE = .440, .435, .290, .285, .500
def joint(a, b, l1, l2, towards):
    """the knee or elbow between a and b"""
    a, b = V(*a), V(*b); d = b - a; L = min(np.linalg.norm(d), (l1 + l2) * .999); u = unit(d); k = (l1 * l1 - l2 * l2 + L * L) / (2 * L); h = np.sqrt(max(0, l1 * l1 - k * k)); t = V(*towards); t = t - (t @ u) * u; return a + u * k + unit(t) * h, a + u * L
def rider(add, hip, hand, foot, lean=20, chin=0, h=.013, knees=(.35, 1, .45), elbows=(.7, -.3, -.7), toe=-8, node='rider', apart=.085, wear='suit'):
    """hip: middle between the hip joints; hand, foot: right grip and right peg; lean: of the back, in degrees forwards; chin: how far the head is lifted against the back"""
    hip, hand, foot = V(*hip), V(*hand), V(*foot); q = rad(lean); up = V(0, np.sin(q), np.cos(q)); neck = hip + up * SPINE; sh = neck + V(.185, .005, -.005); hj = hip + V(apart, 0, 0); ank = foot + V(.005, -.035, .085); kn, ank = joint(hj, ank, THIGH, SHIN, knees); el, wr = joint(sh, hand, ARM, FORE, elbows); p = rad(toe); tip = ank + V(.012, .165 * np.cos(p) * 1.0, -.062 + .165 * np.sin(p)); heel = ank + V(0, -.045, -.055); c = rad(lean * .35 - chin); hu = V(0, np.sin(c), np.cos(c)); hf = V(0, np.cos(c), -np.sin(c)); head = neck + up * .070 + hu * .120 + hf * .025
    def limb(a, b, ra, rb):
        d = b - a; L = d @ d
        def f(x, y, z): px, py, pz = x - a[0], y - a[1], z - a[2]; t = np.clip((px * d[0] + py * d[1] + pz * d[2]) / L, 0, 1); return np.sqrt((px - d[0] * t) ** 2 + (py - d[1] * t) ** 2 + (pz - d[2] * t) ** 2) - ra - (rb - ra) * t
        return f
    back = V(0, -.012, 0); parts = [(limb(hip + V(.045, -.02, .01), hip + up * .24 + V(.040, 0, 0), .112, .108), .05), (limb(hip + up * .22 + V(.050, 0, 0), neck - up * .08 + V(.075, .0, 0), .112, .108), .06), (limb(neck - up * .06 + V(.05, 0, 0), sh, .082, .066), .05), (limb(neck - up * .05, neck + up * .07, .074, .062), .04), (limb(sh, el, .062, .047), .03), (limb(el, wr, .046, .036), .025), (limb(hj + V(.0, -.02, 0), kn, .092, .062), .05), (limb(kn, ank, .062, .048), .03)]
    def suit(x, y, z):
        f = None
        for g, k in parts: v = g(x, y, z); f = v if f is None else join(f, v, k)
        return f
    boot = lambda x, y, z: join(join(limb(ank + (kn - ank) * .48, ank, .058, .052)(x, y, z), limb(heel, tip, .040, .036)(x, y, z), .035), limb(ank, heel, .050, .042)(x, y, z), .02); glove = lambda x, y, z: join(limb(wr + (el - wr) * .20, wr, .044, .042)(x, y, z), limb(wr, wr + V(-.045, .010, .0), .043, .040)(x, y, z), .02)
    def cut3(f, c, s, name):
        p = [V(*q) for q in s]; lo, hi = np.min(p, 0) - c, np.max(p, 0) + c
        for k, m in Body(f, (lo[1], hi[1], hi[0], lo[2], hi[2]), h).done().items(): add('%s/%s' % (node, name), m)
    pts = [hip, neck, sh, el, wr, kn, ank]; cut3(suit, .16, pts, wear); cut3(boot, .10, [ank + (kn - ank) * .5, ank, tip, heel], 'boots'); cut3(glove, .09, [wr, wr + (el - wr) * .2], 'gloves')
    c0 = head; w = lambda x, y, z: (x, (y - c0[1]) * hf[1] + (z - c0[2]) * hf[2], (y - c0[1]) * hu[1] + (z - c0[2]) * hu[2]); sh_, ch_ = ball(0, 0, .01, .128, .152, .138), ball(0, .062, -.070, .092, .086, .062); hel = lambda x, y, z: (lambda a, b, c: join(sh_(a, b, c), ch_(a, b, c), .07))(*w(x, y, z))
    b = Body(hel, (c0[1] - .20, c0[1] + .22, .16, c0[2] - .20, c0[2] + .20), h * .7); b.mark('visor', lambda x, y, z: (lambda a, b, c: np.maximum(poly(b, c, [(-.02, .052), (.32, .060), (.32, -.040), (.030, -.036)], .015), -b - .03))(*w(x, y, z)))
    for k, m in b.done().items(): add('%s/%s' % (node, 'helmet' if k == 'paint' else 'glass'), m)
def standing(add, node='rider'): rider(add, (0, 0, .955), (.30, .06, .86), (.10, .02, .0), 0, 0, knees=(.1, 1, 0), elbows=(.6, -.8, 0), toe=0, node=node)

# ------------------------------------------------------------------ trucks
R, WT, RR = .63, .38, .285                                                 # wheel and tyre; a truck may set its own before it builds
def tyre_():
    k = R / .72; T = Tread(R - .030 * k, WT, RR, WT * .74, WT * .28, 3.4); rows = [(.13, .105, 0, .60, .5, 1), (.42, .13, .5, .62, .35, 1), (.76, .16, 0, .60, 0, 1), (.985, .05, 0, .50, 0, .75)]; return [T.carcass(140), knobs(T, rows, 30, .030 * k)]
def one_wheel(face='alu'):
    """for the right side, round (0, 0, 0)"""
    k = RR / .33; rm = rim(RR, WT * .74, [(0, .30), (.30, .28), (.42, -.10), (.80, -.15), (1, .10)], holes=(8, .62, .085, .16, 2.4, .2), nuts=10, cap=(.075 * k, .05 * k), bead=.022 * k, fine=12); return [('tyre', m) for m in tyre_()] + [(dict(metal='chrome', chrome='metal_dark', disc='metal_dark').get(n, n if n != 'rim' else face), m) for n, m in rm]
def wheels_(b, axles, xw, drop=None, face='alu'):
    """axles: {name: place along the truck}, or half the wheelbase; drop: how far each axle hangs down (metres) when the truck is in the air"""
    axles = axles if isinstance(axles, dict) else dict(F=axles, R=-axles); W = one_wheel(face)
    for i, (n, y) in enumerate(axles.items()):
        for side, sx in (('R', 1), ('L', -1)):
            for mat, m in W: g = moved(m, (xw, y, R - (drop or {}).get(n, 0))); b.add('wheel_%s%s/%s' % (n, side, mat), g if sx > 0 else flip(g))
def spare(b, at, look=(1, 0, 0), node='spare'):
    u = unit(look); v = unit(np.cross(u, (0, 1, 0) if abs(u[1]) < .9 else (0, 0, 1))); w = np.cross(u, v)
    for mat, m in one_wheel(): b.add('%s/%s' % (node, mat), (m[0] @ np.stack([u, v, w]) + V(*at), m[1], None))
def snail(b, at, look, r, node='engine'):
    """a turbo as big as a bucket"""
    at = V(*at); u = unit(look); x = unit(np.cross(u, (0, 0, 1))); y = np.cross(x, u); k = np.linspace(0, 2 * PI * .95, 40); way = [at + (x * np.cos(q) + y * np.sin(q)) * r * .78 for q in k] + [at + x * r * .78 - y * r * f for f in (-.1, -.7, -1.3)][1:]; b.add(node + '/alu', hose(way, [r * (.22 + .28 * q / (2 * PI)) for q in k] + [r * .52, r * .52], 16)); b.add(node + '/alu', turn_on([(r * .95, -r * .3), (r * .95, r * .2), (r * .55, r * .5), (r * .55, r * .95), (r * .62, r), (r * .52, r * 1.0), (r * .50, r * .5)], at, u, 32)); b.add(node + '/dark', turn_on([(r * .52, r * .6), (.0002, r * .6)], at, u, 24)); b.add(node + '/burnt', turn_on([(.0002, -r * .95), (r * .7, -r * .9), (r * .85, -r * .5), (r * .8, -r * .3)], at, u, 32))
def motor(b, y, z=1.02, x=.62, r=.15, k=1.0):
    """one of the two: six cylinders in a row, along the frame. k: how long it is"""
    b.two('engine/metal_dark', block((.21, y, z - .10), (.22, .62 * k, .30), .03)); b.add('engine/metal_dark', block((0, y, z - .42), (.30, .50 * k, .06), .03)); b.two('engine/alu', *[block((.33, y + (-.50 + .2 * i) * k, z + .24), (.13, .085 * k, .055), .02) for i in range(6)], *[hexes([(.33, y + (-.50 + .2 * i) * k, z + .295)], (0, 0, 1), .016, .014)[0] for i in range(6)]); b.two('engine/metal', *[block((.44, y + (-.50 + .2 * i) * k, z - .08), (.012, .060 * k, .11), .006) for i in range(6)]); b.two('engine/burnt', hose([(.46, y - .52 * k, z + .13), (.47, y, z + .12), (.46, y + .52 * k, z + .13)], .055, 14), *[rod((.36, y + (-.50 + .2 * i) * k, z + .14), (.47, y + (-.50 + .2 * i) * k, z + .125), .036, 12) for i in range(6)]); snail(b, (x, y + .10 * k, z + .02), (0, 1, 0), r); snail(b, (-x, y + .10 * k, z + .02), (0, 1, 0), r)
def under(b, axles, zf, drop=None, engines=True, ends=None, spring='accent', long=1.0):
    """frame, axles, springs. ends: rear and front end of the frame"""
    axles = axles if isinstance(axles, dict) else dict(F=axles, R=-axles); ya, yb = ends or (min(axles.values()) - 1.05, max(axles.values()) + 1.0); mid = (ya + yb) / 2
    b.two('frame/frame', box_bar([(.44, ya, zf - .10), (.44, yb, zf - .10)], .10, .035, .01)); b.add('frame/frame', *[box_bar([(-.44, y, zf - .10), (.44, y, zf - .10)], .06, .05, .01, (0, 1, 0)) for y in np.linspace(ya + .1, yb - .1, 6)])
    for n, y in axles.items():
        s = 1 if y > mid else -1; z = R - (drop or {}).get(n, 0); k = 'axle_' + n; b.add(k + '/metal_dark', hose([(-.80, y, z), (0, y, z), (.80, y, z)], .075, 16), egg((0, y, z), .21, .23, .23, 24, 16)); b.two(k + '/' + spring, coil((.52, y + s * .16, zf + .36 * long), (.52, y + s * .16, z + .06), .115, 7, .019)); b.two(k + '/black', rod((.60, y - s * .22, zf + .34 * long), (.62, y - s * .16, z + .02), .040, 16), rod((.42, y - s * .24, zf + .34 * long), (.44, y - s * .18, z + .02), .040, 16)); b.two(k + '/metal', rod((.42, y - s * 1.05, zf - .10), (.50, y, z - .08), .035, 14)); b.add(k + '/metal', rod((0, y - s * .18, z), (0, y - s * 1.3, zf - .18), .045, 16))
    if engines: motor(b, .28); motor(b, -1.05)


# ------------------------------------------------------------------ cabs
def cabin(b, F, box, front, side, h=.022, marks=(), lines=(), start=1.0, node='cab', x0=.7, seal_r=.014):
    """a cab with panes. front: outline of the windscreen in (x, z), or a list of them; side: outline of the side window in (y, z); start: a place inside, well behind the windscreen"""
    fr = front if isinstance(front[0], list) else [front]; W = [lambda x, y, z, f=f: np.maximum(poly(x, z, f), start - y) for f in fr] + [lambda x, y, z: np.maximum(poly(y, z, side), x0 - x)]; b.panel(node + '/paint', F, box, W, h, thick=.045, inside='black', marks=marks, lines=lines); g = Body(lambda x, y, z: F(x, y, z) + .012, box, h)
    for w in W: g.mark('pane', w)
    b.P.setdefault(node + '/screen', []).append(g.done()['pane'])
    for f in fr:
        q = ring_tube(straight(F, f, start, 1), seal_r, 8); b.add(node + '/rubber', q); (min(p[0] for p in f) > 0) and b.add(node + '/rubber', flip(q))
    P = np.array([(x0, p, q) for p, q in side], float)
    for _ in range(120): P[:, 0] -= np.clip(F(P[:, 0], P[:, 1], P[:, 2]), -.02, .02)
    b.two(node + '/rubber', ring_tube(P, seal_r, 8))
def pane(a, c, r, at=(0, 0)): return [(p + at[0], q + at[1]) for p, q in rrect(a, c, r, 7)]
def lamp(b, at, look, r, node='cab', ring='chrome', both=True):
    """a round lamp with its ring, glass and bulb"""
    put = b.two if both else b.add; put('%s/%s' % (node, ring), turn_on([(r + .006, -.06), (r + .018, -.004), (r + .014, .012), (r - .004, .004)], at, look, 40)); put(node + '/lampbed', turn_on([(r, 0), (r * .6, -r * .30), (.0002, -r * .38)], at, look, 36)); put(node + '/eye', turn_on([(r * .99 * np.sin(q), r * .24 * np.cos(q)) for q in np.linspace(PI / 2, .001, 8)], at, look, 36)); put(node + '/white', turn_on([(.0002, -r * .02), (r * .13, -r * .05), (r * .13, -r * .2)], at, look, 14))
def glasses(b, y, z, x=1.40, node='cab', foot=1.10, high=.26):
    """the two big mirrors on their frames"""
    b.two(node + '/black', bar([(foot, y - .10, z + high + .04), (x + .02, y + .02, z + high + .06), (x + .02, y + .02, z - high - .08), (foot, y - .08, z - high - .16)], .014, .05), slab(rrect(.12, high, .04), .05, frame((x, y, z), (1, 0, 0), (0, 0, 1)), .015)); b.two(node + '/mirror', slab(rrect(.105, high - .02, .035), .004, frame((x, y - .027, z), (1, 0, 0), (0, 0, 1)), .001))
def fuel(b, y0, y1, x=.86, z=.92, r=.25, mat='alu', both=True): (b.two if both else b.add)('frame/' + mat, moved(lathe([(.0002, y0), (r * .9, y0), (r, y0 + .03), (r, y1 - .03), (r * .9, y1), (.0002, y1)], (0, 0, 0), 1, 40), (x, 0, z))); (b.two if both else b.add)('frame/metal', *[moved(lathe([(r, q - .02), (r + .006, q - .018), (r + .006, q + .018), (r, q + .02)], (0, 0, 0), 1, 40), (x, 0, z)) for q in (y0 + (y1 - y0) * .25, y0 + (y1 - y0) * .75)])
def tail_(b, y, z, x=1.02, node='box', flap=None): b.two(node + '/taillamp', slab(rrect(.10, .050, .02), .03, frame((x, y - .015, z), (1, 0, 0), (0, 0, 1)), .008)); b.two(node + '/amber', slab(rrect(.045, .050, .02), .03, frame((x - .16, y - .015, z), (1, 0, 0), (0, 0, 1)), .008)); b.add(node + '/metal', block((0, y - .02, z - .16), (x + .08, .05, .06), .01)); flap is not None and b.two(node + '/black', slab(rrect(WT * .55, .26, .02), .015, frame((flap[0], flap[1], flap[2]), (1, 0, 0), (0, .08, 1)), .004))
def wipers(b, F, z, start, x=.42, lean=.35, long=.30):
    for s in (1, -1): q = V(s * x, 0, z); p = straight(lambda a, c, d: F(a, c, d), [(q[0], z), (q[0] - .34, z + lean)], start, 1); d = unit(p[1] - p[0]); b.add('cab/black', rod(p[0] + V(0, .012, 0), p[1] + V(0, .03, 0), .010, 8), rod(p[1] + V(0, .022, 0) - d * long, p[1] + V(0, .022, 0) + d * long, .012, 8))
def number(b, at, a=.24, c=.18, node='cab', out=.006): b.two(node + '/white', slab(rrect(a, c, .02), .006, frame(V(*at) + V(out, 0, 0), (0, 1, 0), (0, 0, 1)), .0015))


def faces(b, y, z): b.two('body/chrome', *[turn_on([(.155, -.05), (.165, 0), (.150, .015), (.140, .0)], (.88, y, z + dz), (0, 1, 0), 36) for dz in (0,)]); b.two('body/lampbed', turn_on([(.145, 0), (.08, -.04), (.0002, -.05)], (.88, y + .012, z), (0, 1, 0), 32)); b.two('body/eye', turn_on([(.145 * np.sin(q), .035 * np.cos(q)) for q in np.linspace(PI / 2, .001, 8)], (.88, y + .012, z), (0, 1, 0), 32)); b.add('body/black', slab(rrect(.55, .16, .03), .03, frame((0, y + .01, z), (1, 0, 0), (0, 0, 1)), .008)); b.add('body/metal', *[slab(rrect(.52, .010, .004), .02, frame((0, y + .03, z + d), (1, 0, 0), (0, 0, 1)), .003) for d in np.linspace(-.13, .13, 7)]); b.add('body/black', slab(rrect(1.20, .13, .05), .20, frame((0, y + .08, z - .36), (1, 0, 0), (0, 0, 1)), .03))
def stacks(b, y, z, x, r=.15):
    """two chimneys, one for each engine's turbos"""
    b.two('exhaust/chrome', hose(flow([(.70, y - .15, 1.05), (x - .02, y - .05, 1.20), (x + .02, y, 1.70), (x + .02, y, z), (x + .02, y - .10, z + .38), (x + .04, y - .34, z + .60)], 60), r, 28, caps=False)); d = unit((.02, -.24, .22)); [b.two('exhaust/' + k, m) for k, m in zip(('chrome', 'dark'), mouth(V(x + .04, y - .34, z + .60) + d * .01, d, r, .15, .006))]
def wing(b, y, z0, z1):
    """an ironing board"""
    e = [(-.62, -.14), (-.50, -.17), (.20, -.17), (.48, -.11), (.64, -.02), (.66, .0), (.64, .02), (.48, .11), (.20, .17), (-.50, .17), (-.62, .14)]; b.add('wing/seat_b', slab(e, .035, frame((0, y, z1), (1, 0, 0), unit((0, .97, -.16))), .012)); b.add('wing/metal', *[slab([(q[0] * 1.01, q[1] * 1.02) for q in e], .012, frame((0, y, z1 - .024), (1, 0, 0), unit((0, .97, -.16))), .003)]); b.add('wing/metal', *[rod((x, y + s * .12, z0 - .05), (x, y - s * .10, z1 - .03), .012, 8) for x in (-.34, .30) for s in (1, -1)], *[rod((x - .0, y - .10, z1 - .035), (x, y + .10, z1 - .06), .010, 8) for x in (-.34, .30)])
def driver(b, x, y, z):
    """somebody very small behind a very large window"""
    t = Truck('x'); rider(t.add, (0, y, z), (.16, y + .42, z + .36), (.16, y + .62, z - .26), 4, h=.020)
    for k, v in t.P.items(): b.P.setdefault(k.replace('rider/', 'crew/'), []).extend(moved(m, (x, 0, 0)) for m in v)      # he belongs to it: always there
    b.add('cab/black', ring_tube([V(x, y + .44, z + .40) + V(.21 * np.cos(q), .21 * np.sin(q) * .75, -.21 * np.sin(q) * .66) for q in np.linspace(0, 2 * PI, 30, endpoint=False)], .014, 8), block((x, y - .06, z - .14), (.25, .25, .05), .02), block((x, y - .28, z + .28), (.25, .05, .38), .03))


Y_CAB, Y_PEAK, Y_BACK = 2.92, 2.72, -3.45
def luton_body(b, sketch=False, h=.030):
    """cab with a flat face; behind and above it the box"""
    arch = lambda x, y, z: np.minimum(np.hypot(y - 2.05, z - .80) - .93, np.hypot(y + 2.05, z - .80) - .93); cab0 = lambda x, y, z: box(x, y - 2.12, z - 2.02, 1.16, .80, .98, .13); cab = lambda x, y, z: carve(cab0(x, y, z), np.maximum(arch(x, y, z), .50 - x), .05)
    bx = lambda x, y, z: np.minimum(box(x, y + 1.02, z - 2.72, 1.25, 2.42, 1.58, .045), box(x, y - 1.70, z - 3.66, 1.25, 1.12, .64, .045)); bx2 = lambda x, y, z: carve(bx(x, y, z), np.maximum(arch(x, y, z), .55 - x), .05)
    screen = lambda x, y, z: np.maximum(poly(x, z, [(p, q + 2.42) for p, q in rrect(1.00, .36, .10)]), 2.7 - y); side = lambda x, y, z: np.maximum(poly(y, z, [(p + 2.24, q + 2.42) for p, q in rrect(.46, .34, .09)]), .9 - x)
    b.skin('cab/paint', cab, (1.25, 3.0, 1.2, 1.0, 3.05), h * .8, marks=[('hole' if not sketch else 'glass', screen, None), ('hole' if not sketch else 'glass', side, None)], lines=[(lambda x, y, z: poly(y, z, [(p + 2.22, q + 2.05) for p, q in rrect(.56, .82, .10)]), lambda x, y, z: x > 1, .010)]); b.skin('box/paint', bx2, (-3.5, 2.9, 1.3, 1.1, 4.35), h, marks=[('paint2', lambda x, y, z: np.abs(z - 3.10) - .16, lambda x, y, z: x > 1.1)] if sketch else [], lines=[]); faces(b, Y_CAB, 1.50); return cab0
