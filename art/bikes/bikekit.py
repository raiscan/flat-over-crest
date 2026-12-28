"""What the motorbikes in clay share, on top of ../rx_clay/claykit.py: the steering geometry, wire and cast wheels, tyres, forks, shocks, chains, finned cylinders, pipes, tanks and seats, bars, lamps, and a rider of one size for all.
Metres; x right, y nose, z up, origin on the ground in the middle of the wheelbase. A part is called node/material: the node is what will move by itself (wheel_F, slider, steer, swing, wheel_R, chain ...)."""
import json, os, sys, time
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'rx_clay'))
from claykit import *

V = lambda *a: np.array(a, float)
FACTS = {}                                                                  # what figures.py wants to know about the machine that is being built
rad = np.radians


class Geo:
    """where the wheels and the steering axis are. rake: degrees from upright; off: how far the front axle lies ahead of the steering axis; lead: how far it lies ahead of the fork legs"""
    def __init__(s, wb, rf, rr, rake, off, lead=0.0):
        a = rad(rake); s.W = wb / 2; s.A = V(0, s.W, rf); s.B = V(0, -s.W, rr); s.d = V(0, -np.sin(a), np.cos(a)); s.n = V(0, np.cos(a), np.sin(a)); s.off, s.lead, s.rake = off, lead, a; s.trail = (rf * np.sin(a) - off) / np.cos(a); FACTS.update(wheelbase=wb, radius=rf, rear=rr, rake=float(a), trail=float(s.trail))
    def axis(s, l, fwd=0.0): return s.A - s.n * (s.off - fwd) + s.d * l     # a place on the steering axis, l up from the axle
    def leg(s, l, x=0.0, fwd=0.0): return s.A - s.n * (s.lead - fwd) + s.d * l + V(x, 0, 0)


class Bike:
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
        os.makedirs(HERE + '/work', exist_ok=True); save(HERE + '/work/%s.npz' % (name or s.name), s.P); A = np.concatenate([m[0] for k, v in s.P.items() if not k.startswith(('rider', 'pillion')) for m in v]); FACTS.update(size=[float(q) for q in np.ptp(A, 0)[:2]] + [float(A[:, 2].max())]); json.dump(FACTS, open(HERE + '/work/%s.facts.json' % (name or s.name), 'w'))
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
def bead(F, P, r, lift=0.0, n=None, segs=8): W = stick(F, P if n is None else flow(P, n), lift); return hose(W, r, segs)      # a seam or a rib laid on a skin
def welds(way, at, r, wire=.0016):
    """thin beads round a pipe, at parts 0..1 of its length"""
    way = even(way, 200); t = unit_rows(np.gradient(way, axis=0)); out = []
    for f, q in zip(at, r): i = int(round(f * 199)); out.append(turn_on([(q - .001, -wire), (q + wire * .7, -wire * .6), (q + wire * .7, wire * .6), (q - .001, wire)], way[i], t[i], 28))
    return out
def pipe(P, R, n=90, segs=22, bead=False, soft=True):
    """an exhaust through points; R: (part of its length, radius) pairs with straight cones between them"""
    way = even(flow(P, 240) if soft else np.array(P, float), n); f, q = np.array(R, float).T; m = hose(way, np.interp(np.linspace(0, 1, n), f, q), segs, caps=False); return [m, *(welds(way, f[1:-1], q[1:-1]) if bead else [])]
def mouth(at, look, r, deep=.05, wall=.002): return turn_on([(r - wall, -deep), (r - wall, .000), (r, .001), (r + .0005, -.002), (r + .0005, -deep)], at, look, 24), turn_on([(r - wall, -deep), (.0002, -deep)], at, look, 24)      # open end of a pipe: metal, dark


def hexes(places, axis, r=.006, h=.005):
    """heads of bolts"""
    return [turn_on([(r, 0), (r, h * .8), (r * .8, h), (.0002, h)], p, axis, 6) for p in places]
def round_of(c, axis, r, n, a0=0.0):
    z = unit(axis); x = unit(np.cross((0, 1, 0) if abs(z[1]) < .9 else (0, 0, 1), z)); y = np.cross(z, x); return [V(*c) + r * (np.cos(q) * x + np.sin(q) * y) for q in a0 + 2 * PI * np.arange(n) / n]


# ------------------------------------------------------------------ tyres
class Tread:
    """the section of a motorbike's tyre: round (sq 2) or squarer. at(t), t from -1 to 1: radius, x and the way out of the skin"""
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


TREADS = dict(                                                               # blocks per turn, height, rows; the wheel's radius is that of the blocks
    cross=(40, .013, [(0, .20, 0, .50, 0, 1), (.40, .13, .5, .50, .2, 1), (.72, .13, 0, .56, 0, .95), (.95, .08, .5, .60, 0, .7)]),
    trail=(56, .008, [(0, .11, 0, .66, 0, 1), (.27, .11, .5, .66, 0, 1), (.54, .11, 0, .66, 0, 1), (.80, .11, .5, .70, 0, .9)]),
    desert=(46, .011, [(0, .15, 0, .60, 0, 1), (.34, .13, .5, .62, .1, 1), (.65, .13, 0, .62, 0, 1), (.90, .09, .5, .66, 0, .8)]),
    road=(62, .004, [(.17, .145, 0, .88, 1.6, 1), (.52, .17, .5, .88, 1.2, 1), (.84, .11, 0, .86, .5, .9)]),
    balloon=(64, .006, [(0, .10, 0, .80, 0, 1), (.27, .13, .5, .80, 1.2, 1), (.58, .13, 0, .80, .8, 1), (.84, .09, .5, .74, 0, .9)]))
def bike_tyre(r, w, rr, rw, tread, sq=2.0, crown=None):
    if tread in TREADS: n, h, rows = TREADS[tread]; T = Tread(r - h, w, rr, rw, crown, sq); return [T.carcass(), knobs(T, rows, int(round(n * r / .34)), h)]
    g = dict(rib=lambda t: .0035 * (np.abs(np.abs((np.abs(t) * 4.0) % 1 - .5)) > .36) * (np.abs(t) < .80), slick=lambda t: 0 * t)[tread]; return [Tread(r, w, rr, rw, crown, sq).carcass(groove=g)]


# ------------------------------------------------------------------ wheels: all round (0, 0, 0), the axle along x
def rim_ring(rr, rw, deep=.016): h = rw / 2; return lathe([(rr + .010, -h * .96), (rr + .011, -h), (rr - .001, -h * 1.02), (rr - .005, -h * .92), (rr - .007, -h * .62), (rr - deep, -h * .42), (rr - deep - .002, 0), (rr - deep, h * .42), (rr - .007, h * .62), (rr - .005, h * .92), (rr - .001, h * 1.02), (rr + .011, h), (rr + .010, h * .96)], (0, 0, 0), 0, 96)
def wires(rr, hubs, n=36, lean=60, r=.0017, deep=.016):
    """crossed spokes. hubs: (radius, x) of the flange on the right and on the left; lean: how far round the hub each one starts, in degrees"""
    out = []
    for j in range(n):
        s = j % 2; rh, xh = hubs[s]; a = 2 * PI * j / n; b = a + rad(lean) * (1 if (j // 2) % 2 else -1); p, q = V(xh, rh * np.cos(b), rh * np.sin(b)), V((.004, -.004)[s], (rr - deep) * np.cos(a), (rr - deep) * np.sin(a)); out += [rod(p, q, r, 5), rod(q + (p - q) * .055, q, r * 1.9, 6)]
    return out
def hub_drum(r, w, fins=5):
    """a brake drum as wide as the hub, with cooling ribs"""
    h = w / 2; p = [(.012, -h - .008), (r * .55, -h - .006), (r * .72, -h), (r * .94, -h), (r, -h + .004)]
    for i in range(fins): x = -h + .010 + (w - .020) * (i + .5) / fins; p += [(r - .007, x - .0035), (r, x - .0018), (r, x + .0018), (r - .007, x + .0035)]
    return lathe(p + [(r, h - .004), (r * .94, h), (r * .72, h), (r * .55, h + .006), (.012, h + .008)], (0, 0, 0), 0, 56)
def hub_cone(r, w, side=1): h = w / 2; m = lathe([(.012, -h - .006), (r * .60, -h - .005), (r * .96, -h), (r, -h + .005), (r, -h + .020), (r * .93, -h + .024), (r * .80, -h * .1), (r * .42, h * .55), (r * .34, h * .80), (r * .42, h * .86), (r * .42, h), (r * .30, h + .003), (.012, h + .004)], (0, 0, 0), 0, 48); return m if side < 0 else flip(m)      # the brake on one side only; side: where it is
def hub_disc(w, r=.028, f=.040): h = w / 2; return lathe([(.012, -h - .012), (r * .8, -h - .012), (r * .8, -h), (f, -h + .002), (f, -h + .006), (r, -h + .010), (r * .82, 0), (r, h - .010), (f, h - .006), (f, h - .002), (r * .8, h), (r * .8, h + .012), (.012, h + .012)], (0, 0, 0), 0, 36)
def brake_disc(R, ri, x, thick=.0045, holes=18, arms=6):
    """returns [(material, mesh)]: the ring with dark dots for its holes, and the star that holds it"""
    t = thick / 2; m = [('disc', lathe([(ri, x - t), (R, x - t), (R + .0005, x), (R, x + t), (ri, x + t), (ri - .0005, x), (ri, x - t)], (0, 0, 0), 0, 72))]; w = R - ri
    for k, f in enumerate((.24, .52, .80)):
        for i in range(holes): a = 2 * PI * (i + k * .33) / holes; m += [('dark', moved(lathe([(.0038, 0), (.0002, 0)], (0, 0, 0), 0, 10), V(x + s * (t + .0004), (ri + w * f) * np.cos(a), (ri + w * f) * np.sin(a)))) for s in (-1, 1)]
    for i in range(arms): a = 2 * PI * (i + .5) / arms; m.append(('metal_dark', slab([(.028, -.016), (ri + .006, -.010), (ri + .006, .010), (.028, .016)], thick * .9, frame((x, 0, 0), (0, np.cos(a), np.sin(a)), (0, -np.sin(a), np.cos(a))), .001)))
    return m
def cast(rr, rw, arms=5, fork=.45, hub=.045, wide=.020, out=.35, sweep=0.0):
    """a cast wheel; each arm forks at `fork` of its length into two (0: it does not)"""
    h = rw / 2; far = rr - .012; M = [rim_ring(rr, rw, .012), lathe([(.012, -h * .75), (hub * .8, -h * .75), (hub, -h * .5), (hub, h * .5), (hub * .8, h * .75), (.012, h * .75)], (0, 0, 0), 0, 40)]
    for i in range(arms):
        a = 2 * PI * i / arms
        for s in ((-1, 1) if fork else (0,)):
            rows = []
            for f in np.linspace(0, 1, 9): q = hub * .8 + (far - hub * .8) * f; b = a + sweep * f + s * PI / arms * .62 * max(0, (f - fork) / (1 - fork)) ** 1.1 if fork else a + sweep * f; rows.append((q, b, h * out * (1 - .25 * f), wide * (1 - .35 * f) * (.62 if fork else 1), h * out * 1.7))
            M.append(spoke((0, 0, 0), rows, (1, .62)))
    return M


def place(add, node, at, parts):
    """puts (material, mesh) pairs of a wheel at its axle"""
    for mat, m in parts: add('%s/%s' % (node, mat), moved(m, at))
def gear(n, r, inner, thick, teeth=.007):
    """a chain wheel round (0, 0, 0) along x"""
    A = np.linspace(0, 2 * PI, n * 6, endpoint=False); k = np.tile([1, .55, -.55, -1, -.55, .55], n); O = [(r + teeth * .5 * q) * np.array([np.cos(a), np.sin(a)]) for a, q in zip(A, k)]; I = [inner * np.array([np.cos(a), np.sin(a)]) for a in A]; t = thick / 2; L = lambda E, x: [(x, *p) for p in E]; return rings([L(I, -t), L(O, -t), L(O, t), L(I, t), L(I, -t)])


def chain(add, c1, r1, c2, r2, x, pitch=.0159, wide=.0085, n1=15, n2=42, node='chain', inner=None):
    """chain wheels and chain. c1, r1: the small one on the gearbox; c2, r2: the one on the back wheel; both (y, z)"""
    c1, c2 = V(*c1), V(*c2); D = c2 - c1; L = np.linalg.norm(D); g = np.arctan2(D[1], D[0]); al = np.arccos((r1 - r2) / L); arc = lambda c, r, a, b, m: [c + r * V(np.cos(q), np.sin(q)) for q in np.linspace(a, b, m)]
    way = arc(c1, r1, g + 2 * PI - al, g + al, 60) + arc(c2, r2, g + al, g - al, 160); way = np.array(way + way[:1]); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(way, axis=0), axis=1))]; n = int(round(s[-1] / pitch / 2)) * 2; t = s[-1] * np.arange(n) / n; Q = np.stack([np.interp(t, s, way[:, i]) for i in (0, 1)], 1); N = np.roll(Q, -1, 0)
    e = [(-pitch / 2 + .0062 * np.cos(q), .0062 * np.sin(q)) for q in np.linspace(PI / 2, 1.5 * PI, 5)] + [(0, -.0042)] + [(pitch / 2 + .0062 * np.cos(q), .0062 * np.sin(q)) for q in np.linspace(-PI / 2, PI / 2, 5)] + [(0, .0042)]; M = []
    for i, (p, q) in enumerate(zip(Q, N)):
        d = (q - p) / np.linalg.norm(q - p); c = (p + q) / 2; o = wide if i % 2 else wide * .68
        for sd in (-1, 1): M.append(slab(e, .0016, frame((x + sd * o, *c), (0, *d), (0, -d[1], d[0])), .0003))
        M.append(moved(lathe([(.0002, -wide - .001), (.0032, -wide - .001), (.0050, -wide * .6), (.0050, wide * .6), (.0032, wide + .001), (.0002, wide + .001)], (0, 0, 0), 0, 7), (x, *p)))
    P = np.concatenate([m[0] for m in M]); k = np.cumsum([0] + [len(m[0]) for m in M[:-1]]); add(node + '/chain', (P, np.concatenate([m[1] + a for m, a in zip(M, k)]), None))
    add('wheel_R/metal_dark', moved(gear(n2, r2, inner or r2 * .72, .006), (x, *c2)), *[slab([(.030, -.014), (r2 * .76, -.010), (r2 * .76, .010), (.030, .014)], .0055, frame((x, *c2), (0, np.cos(a), np.sin(a)), (0, -np.sin(a), np.cos(a))), .001) for a in 2 * PI * np.arange(6) / 6]); add('engine/metal_dark', moved(gear(n1, r1, .010, .008), (x, *c1)))


# ------------------------------------------------------------------ what holds the wheels
def fork(add, g, half, top, clamps, stan=.0185, low=.0255, slide=.36, gaiter=0.0, boss=.02, brace=None, mat='alu', upside=False, bolt=True):
    """a telescopic fork on Geo g. half: legs from the middle; top: how far up from the axle they end; clamps: two heights of the triple clamps; slide: length of the lower legs; gaiter: length of the rubber bellows above them; upside: thick tubes on top"""
    for s in (1, -1):
        L = lambda l: g.leg(l, s * half); d = g.d
        if upside: add('steer/' + mat, turn_on([(low * .9, slide), (low, slide + .004), (low, slide + .05), (low * 1.06, slide + .06), (low * 1.06, top - .01), (low * .98, top), (.0002, top + .001)], L(0), d, 28)); add('slider/chrome', turn_on([(stan, .03), (stan, slide + .02)], L(0), d, 24)); add('slider/metal', turn_on([(.0002, -.028), (low * .9, -.026), (low, -.01), (low, .035), (stan * 1.15, .055), (stan, .056)], L(0), d, 24))
        else:
            add('steer/chrome', turn_on([(stan, slide - .02), (stan, top - .002), (stan * .85, top), (.0002, top)], L(0), d, 24)); add('slider/' + mat, turn_on([(.0002, -boss - .006), (low * .86, -boss - .004), (low * .95, -boss), (low * 1.02, .02), (low, .06), (low * .96, slide * .5), (low, slide - .03), (low * 1.10, slide - .024), (low * 1.10, slide - .004), (low * .9, slide)], L(0), d, 28))
            if gaiter:
                n = 11; P = []
                for i in range(n): a = slide - .006 + gaiter * i / n; b = gaiter / n; e = 1 - .22 * i / n; P += [(low * 1.12 * e, a), (low * 1.42 * e, a + b * .30), (low * 1.42 * e, a + b * .55), (low * 1.12 * e, a + b * .9)]
                add('slider/rubber', turn_on([(stan, slide - .006), *P, (stan * 1.15, slide + gaiter), (stan, slide + gaiter)], L(0), d, 24))
        add('slider/metal', moved(lathe([(.0002, -.014), (.012, -.014), (.012, .012), (.0085, .013), (.0085, .020), (.0002, .020)], (0, 0, 0), 0, 6 if bolt else 20), g.A * (0, 1, 1) + V(s * (half + low * .9), 0, 0)))
    add('slider/metal', rod(g.A - (half, 0, 0), g.A + (half, 0, 0), .0085)); f = g.off - g.lead; r = stan * 1.75
    for i, l in enumerate(clamps):
        e = [(half + r * np.cos(q), f + r * np.sin(q)) for q in np.linspace(-.9, 2.2, 9)] + [(0, f + r * .72)] + [(-half + r * np.cos(q), f + r * np.sin(q)) for q in np.linspace(PI - 2.2, PI + .9, 9)] + [(r * 1.05 * np.cos(q), r * 1.05 * np.sin(q)) for q in np.linspace(PI + .5, 2 * PI - .5, 7)]; add('steer/' + ('metal' if mat != 'black' else 'black'), slab(e, .030 if i == 0 else .024, frame(g.axis(l), (1, 0, 0), g.n), .003))
    add('steer/metal', turn_on([(.0002, .034), (.012, .033), (.015, .026), (.015, .012)], g.axis(clamps[1]), g.d, 6))
    if brace: t = np.linspace(0, PI, 13); add('slider/' + mat, hose([g.leg(brace + .035 * np.sin(q), half * np.cos(q), .002) for q in t], .008, 8))


def head_tube(add, g, clamps, r=.030, mat='frame/frame'): a, b = clamps; add(mat, turn_on([(.012, a + .017), (r * 1.12, a + .017), (r * 1.12, a + .034), (r, a + .036), (r, b - .032), (r * 1.12, b - .030), (r * 1.12, b - .013), (.012, b - .013)], g.axis(0), g.d, 28))


def shock(add, a, b, r=.026, wire=.0055, turns=9, both=True, can=None, node='shock', spring='chrome', cover=0.0):
    """a spring leg from a (top) to b; cover: how much of its top half is hidden under a chrome sleeve; can: a gas bottle, shifted by this"""
    a, b = V(*a), V(*b); d = b - a; put = (lambda k, *m: add(k, *map(twin, m))) if both else add; at = lambda f: a + d * f; L = np.linalg.norm(d); u = d / L
    put(node + '/black', turn_on([(.0002, .02), (r * .50, .02), (r * .62, .035), (r * .62, L * .55), (r * .5, L * .56)], a, u, 20)); put(node + '/chrome', rod(at(.5), at(.95), r * .24)); put(node + '/metal', turn_on([(.004, .03), (r * 1.12, .03), (r * 1.12, .038), (.004, .040)], a, u, 24), turn_on([(.004, L - .045), (r * 1.12, L - .043), (r * 1.12, L - .034), (r * .5, L - .025), (.004, L - .02)], a, u, 24)); q = lambda f: a + u * (.040 + (L - .085) * f); put(node + '/' + spring, coil(q(0), q(1), r - wire * .5, turns, wire))
    if cover: put(node + '/chrome', turn_on([(.004, .028), (r + .006, .028), (r + .008, .034), (r + .008, .030 + L * cover), (r + .005, .032 + L * cover)], a, u, 24))
    for p in (a, b): put(node + '/metal', lathe([(.0002, -.016), (.013, -.016), (.016, -.012), (.016, .012), (.013, .016), (.0002, .016)], p, 0, 16))
    if can: c = V(*can); put(node + '/metal', turn_on([(.0002, .02), (r * .60, .022), (r * .74, .034), (r * .74, .150), (r * .60, .160), (.0002, .162)], a + c, u, 20))


# ------------------------------------------------------------------ engines
def fins(base, up, a, b, r, rows, X=(1, 0, 0), core=.80, bevel=.0008):
    """cooling ribs: base: middle of the lowest; up: along the cylinder; rows: (height, factor for a, factor for b, thickness); a, b: half sides across X and along the bike. The core inside comes last"""
    up = unit(up); X = unit(X); Y = np.cross(up, X); base = V(*base); out = [slab(rrect(a * fa, b * fb, min(r, a * fa * .9, b * fb * .9), 5), t, frame(base + up * h, X, Y), bevel) for h, fa, fb, t in rows]; h0, h1 = rows[0][0], rows[-1][0]; return out, slab(rrect(a * core, b * core, r * core, 5), h1 - h0 + .036, frame(base + up * ((h0 + h1) / 2 - .017), X, Y), bevel)
def stack(n, pitch, thick=.0024, fa=lambda f: 1, fb=None): fb = fb or fa; return [(pitch * i, fa(i / (n - 1)), fb(i / (n - 1)), thick) for i in range(n)]
def sunburst(base, up, a, b, high, n=9, X=(1, 0, 0), thick=.0026, along=True):
    """the head of a two-stroke: upright ribs fanning over a dome"""
    up = unit(up); X = unit(X); Y = np.cross(up, X); base = V(*base); U, W = (Y, X) if along else (X, Y); A, B = (b, a) if along else (a, b); M = []
    for i in range(n): f = -1 + 2 * (i + .5) / n; c = np.sqrt(max(.02, 1 - (f * .72) ** 2)); e = [(-A * c, 0), (A * c, 0), (A * c * .98, high * .42 * c), (A * .62 * c, high * .92 * c), (A * .22, high * (1.0 * c)), (0, high * .72 * c), (-A * .22, high * 1.0 * c), (-A * .62 * c, high * .92 * c), (-A * c * .98, high * .42 * c)]; M.append(slab(e, thick, frame(base + W * B * f * .94, U, up), .0006))
    return M
def plug(add, at, look, wire_to=None, node='engine'):
    add(node + '/white', turn_on([(.0085, 0), (.0085, .010), (.006, .014), (.0055, .030)], at, look, 12)); add(node + '/black', turn_on([(.0095, .028), (.0095, .050), (.006, .058), (.0002, .058)], at, look, 12)); p = V(*at) + unit(look) * .050
    if wire_to is not None: q = V(*wire_to); add(node + '/black', hose(flow([p, p + unit(look) * .035, (p + q) / 2 + V(0, 0, .012), q], 24), .0033, 8))
def case(pts, half, k=.012, r=.018): H = half if callable(half) else (lambda y, z: half); return true(lambda x, y, z: meet(poly(y, z, pts, r), x - H(y, z), k))      # an engine housing: outline in (y, z), sides at half
def puck(y, z, r, half, k=.010): return lambda x, y_, z_: meet(np.hypot(y_ - y, z_ - z) - r, x - half, k)      # a round cover standing out to `half`
def together(fs, k=.010):
    def f(x, y, z):
        out = fs[0](x, y, z)
        for g in fs[1:]: out = join(out, g(x, y, z), k)
        return out
    return f
def vtwin(b, c, a=.080, n=9, pitch=.0125, reach=.140, lean=22.5, cover='chrome', tubes='chrome', cam=.100, half=.070, x=.012):
    """the big American V: two leaning cylinders with round ribs, upright rods in tubes on the right, a round case. c: the middle of the crank (y, z). Returns for each cylinder, front and rear: a function (h along it, y across, x) -> place"""
    add = b.add; C = V(0, *c); y0, z0 = c; out = []; h1 = reach + pitch * (n - 1)
    E = together([lambda x_, y, z: meet(np.hypot(y - y0, z - z0) - .140, x_ - half, .018), case([(y0 + .02, z0 + .135), (y0 + .15, z0 + .02), (y0 + .11, z0 - .110), (y0 - .19, z0 - .125), (y0 - .245, z0 - .03), (y0 - .215, z0 + .085), (y0 - .10, z0 + .11)], half * .92, .016, .03), puck(y0 + .005, z0 - .005, .088, half + .042, .02)], .014); b.skin('engine/alu', E, (y0 - .26, y0 + .18, half + .06, z0 - .15, z0 + .16), .0055)
    add('engine/chrome', turn_on([(cam, 0), (cam, .010), (cam * .93, .020), (cam * .60, .030), (cam * .34, .046), (cam * .12, .050), (.0002, .050)], (half + .034, y0 + .005, z0 - .005), (1, 0, 0), 40)); add('engine/metal', *hexes(round_of((half + .054, y0 + .005, z0 - .005), (1, 0, 0), cam * .82, 6, .3), (1, 0, 0), .0055, .005))
    for s in (1, -1):
        up = V(0, s * np.sin(rad(lean)), np.cos(rad(lean))); Y = np.cross(up, (1, 0, 0)); q = lambda h, y=0, x_=0, up=up, Y=Y, s=s: C + up * h + Y * y + V(x_ - s * x * .0, 0, 0); out.append(q)
        F, core = fins(q(reach), up, a, a, a * .80, stack(n, pitch, .0028), core=.82); add('engine/alu', *F); add('engine/metal_dark', core); H, core = fins(q(h1 + .016), up, a * 1.08, a * 1.04, a * .55, stack(5, .0125, .0030, lambda f: 1 - .06 * f), core=.86); add('engine/alu', *H); add('engine/metal_dark', core); h2 = h1 + .070
        add('engine/' + cover, rings([[q(h2 + h) + V(u * k, 0, 0) + Y * v * k for u, v in rrect(a * .98, a * .92, a * .55, 8)] for h, k in ((0, 1), (.010, 1), (.024, .97), (.038, .88), (.046, .70), (.049, .4), (.050, .02))])); add('engine/metal', *hexes([q(h2 + .012, v, u) for u in (-a * 1.0, a * 1.0) for v in (-.03, .03)], up, .006, .007))
        for k in (.012, .040): p0, p1 = V(half + .030, y0 + s * k, z0 + .070), q(h2 - .01, -s * .030 + s * k * .4, a * .86); add('engine/' + tubes, rod(p0, p1, .0075, 12), *[turn_on([(.0075, 0), (.0115, .002), (.0115, .016), (.0075, .018)], p0 + (p1 - p0) * f, p1 - p0, 14) for f in (.02, .45, .88)])
        plug(add, q(h2 - .035, 0, -a * 1.02), (-1, 0, .35), (-.02, y0, z0 + h2 + .06))
    return out
def carb(add, at, look, r=.022, bowl=.034, node='engine', bell=True):
    """a carburettor; look: where it breathes in"""
    at = V(*at); u = unit(look); add(node + '/alu', turn_on([(r * .9, -.045), (r * 1.05, -.043), (r * 1.05, -.030), (r * .92, -.028), (r * .92, .020), (r * 1.1, .022), (r * 1.1, .030), (r * .9, .032)], at, u, 24), slab(rrect(r * .92, r * .92, .006), .058, frame(at + V(0, 0, .012), (1, 0, 0), (0, 1, 0)), .003), turn_on([(r * .8, 0), (r * .86, .008), (r * .86, .022), (r * .5, .028), (.004, .030)], at + V(0, 0, .038), (0, 0, 1), 20), slab(rrect(r * 1.15, r * 1.10, .008), bowl, frame(at - V(0, 0, r * .8 + bowl * .4), (1, 0, 0), (0, 1, 0)), .004))
    if bell: add(node + '/black', turn_on([(r * .8, .028), (r * .95, .040), (r * 1.35, .062), (r * 1.40, .066), (r * 1.2, .064), (r * .7, .045)], at, u, 24))


# ------------------------------------------------------------------ sheet metal
def strip(way, wide, crown, thick=.0022, n=9, lip=0.0, power=2.0):
    """a bent sheet along a line in the middle plane, as a mudguard: wide: half width (one or per point), crown: how far its edges drop; lip: a rolled edge"""
    way = np.array(way, float); m = len(way); W, C = (np.broadcast_to(np.asarray(v, float), (m,)) for v in (wide, crown)); t = unit_rows(np.gradient(way, axis=0)); up = np.cross(t, (1, 0, 0)); up = up * np.sign((up[m // 2] @ (0, 0, 1)) or 1); u = np.linspace(-1, 1, n); R = []
    for p, w, c, a in zip(way, W, C, up): top = [p + V(w * q, 0, 0) - a * c * abs(q) ** power for q in u]; R.append(top + [q - a * thick for q in top[::-1]])
    return rings(R, caps=True)
def round_way(c, r, a0, a1, n=30): a = rad(np.linspace(a0, a1, n)); return np.stack([0 * a, c[1] + r * np.cos(a), c[2] + r * np.sin(a)], 1)      # degrees, 0 ahead, 90 above
def ends(n, f=.12, least=.35): s = np.linspace(0, 1, n); return least + (1 - least) * np.sqrt(np.clip(np.minimum(s, 1 - s) / f, 0, 1) * (2 - np.clip(np.minimum(s, 1 - s) / f, 0, 1)))      # both ends of a sheet round
def skid(add, way, wide, crown=0.0, key='frame/alu', thick=.004): add(key, strip([(0, *p) for p in bent([(0, *p) for p in way], .06, 6)[:, 1:]], wide, crown, thick))      # a plate under the engine, along (y, z)


def visor(rows, thick=.0035, n=25, power=2.2):
    """a bent screen: rows from its foot to its top: (y in the middle, z, half width, how far its edges lie back, how much higher (or lower) its edges are)"""
    rows = np.array(rows, float); k = np.linspace(0, 1, 24); s = np.linspace(0, 1, len(rows)); C = [Curve(*zip(s, rows[:, i])) for i in range(5)]; u = np.linspace(-1, 1, n); G = np.array([[(C[2](a) * q, C[0](a) - C[3](a) * abs(q) ** power, C[1](a) + C[4](a) * abs(q) ** power) for q in u] for a in k]); N = np.cross(np.gradient(G, axis=0), np.gradient(G, axis=1)); N /= np.linalg.norm(N, axis=2, keepdims=True); return rings([np.concatenate([a, (a - m * thick)[::-1]]) for a, m in zip(G, N)], caps=True)


# ------------------------------------------------------------------ what the hands and feet hold, and lamps
def grips(add, end, d, long=.120, r=.0165, lever=True, perch=.035, reach=.055, drop=-.012, cable=None, guard=None, lever_mat='alu'):
    """both ends of a handlebar. end: outer end on the right; d: from there inwards along the bar"""
    end, d = V(*end), unit(d); n = 9; P = [(.0002, -.004), (r * 1.18, -.003), (r * 1.18, .004), (r * .94, .006)]
    for i in range(n): a = .010 + (long - .020) * i / n; b = (long - .020) / n; P += [(r, a), (r, a + b * .6), (r * .90, a + b * .72), (r * .90, a + b * .95)]
    add('steer/rubber', twin(turn_on(P + [(r * 1.35, long - .006), (r * 1.35, long), (r * .7, long + .001)], end, d, 18)))
    if lever:
        p = end + d * (long + perch); f = unit(V(0, 1, 0) - d * d[1]); q = p + f * .030 + V(0, 0, drop * .3); add('steer/metal_dark', twin(turn_on([(.015, -.011), (.019, -.010), (.019, .010), (.015, .011)], p, d, 14)), twin(rod(p, q, .008, 8)))
        w = flow([q, q - d * .050 + f * reach * .35 + V(0, 0, drop * .5), q - d * .110 + f * reach * .42 + V(0, 0, drop), q - d * (long + perch - .010) + f * reach * .16 + V(0, 0, drop)], 20); add('steer/' + lever_mat, twin(hose(w, np.interp(np.linspace(0, 1, 20), [0, .2, .9, 1], [.0062, .0055, .0048, .0070]), 10, flat=((0, 0, 1), .75))))
        if cable is not None: add('steer/black', *[hose(flow([(s * q[0], q[1], q[2]), (s * (q[0] - .10), q[1] + .045, q[2] - .012), *[(s * c[0] if len(c) < 4 else c[0], c[1], c[2]) for c in cable]], 40), .0032, 7) for s in (1, -1)])
def headlamp(add, at, look, r, deep=.095, shell='black', node='steer', ring='chrome', flat=.22, segs=44):
    """a round lamp with its bowl behind it"""
    p = [(max(.0002, (r + .003) * np.sqrt(max(0, 1 - ((q - 0) / 1) ** 2.4))), -.012 - deep * q) for q in np.linspace(.0, 1, 12)]; add('%s/%s' % (node, shell), turn_on(p, at, look, segs)); add('%s/%s' % (node, ring), turn_on([(r + .003, -.014), (r + .007, -.010), (r + .007, .002), (r + .003, .006), (r - .003, .005), (r - .004, -.002)], at, look, segs)); add(node + '/lampbed', turn_on([(r - .003, -.001), (r * .7, -r * .28), (r * .25, -r * .42), (.0002, -r * .44)], at, look, segs)); add(node + '/eye', turn_on([(r * .965 * np.sin(q), r * flat * np.cos(q) - .001) for q in np.linspace(PI / 2, .001, 8)], at, look, segs)); add(node + '/white', turn_on([(.0002, -r * .10), (r * .10, -r * .13), (r * .13, -r * .22), (r * .10, -r * .42)], at, look, 14)); add(node + '/chrome', turn_on([(.0002, -r * .02), (r * .17, -r * .04), (r * .19, -r * .10), (r * .16, -r * .11)], at, look, 16))
def clock(add, at, look, r=.036, deep=.05, node='steer', shell='black'): add('%s/%s' % (node, shell), turn_on([(.0002, -deep), (r * .75, -deep), (r * .96, -deep * .7), (r, -.004)], at, look, 28)); add(node + '/chrome', turn_on([(r, -.006), (r + .003, -.002), (r + .002, .003), (r - .003, .003)], at, look, 28)); add(node + '/white', turn_on([(r - .002, .000), (r * .62, .0005)], at, look, 28)); add(node + '/dark', turn_on([(r * .62, .0004), (.0002, .0008)], at, look, 28))
def blinker(add, at, look=(0, 1, 0), foot=None, r=.022, node='steer', shell='black', lens='amber'):
    """one on each side"""
    add('%s/%s' % (node, shell), twin(turn_on([(.0002, -r * 1.5), (r * .55, -r * 1.35), (r * .92, -r * .7), (r, -.002), (r, .004)], at, look, 20))); add('%s/%s' % (node, lens), twin(turn_on([(r * .96, .003), (r * .85, r * .30), (r * .45, r * .48), (.0002, r * .52)], at, look, 20)))
    if foot is not None: add('%s/%s' % (node, shell), twin(rod(V(*at) - unit(look) * r * .6, foot, .006, 8)))
def tail_lamp(add, at, look=(0, -1, .1), a=.045, b=.028, deep=.035, node='body', shell='black'): u = unit(look); X = V(1, 0, 0); Y = np.cross(u, X); at = V(*at); add('%s/%s' % (node, shell), slab(rrect(a, b, .010), deep, frame(at - u * deep * .5, X, Y), .004)); add(node + '/taillamp', slab(rrect(a * .92, b * .88, .009), deep * .5, frame(at + u * deep * .12, X, Y), .005))
def mirrors(add, at, foot, r=.052, node='steer', wide=1.0): add(node + '/black', twin(moved(turned(egg((0, 0, 0), r * wide, .020, r * .82, 20, 12), .12), at)), twin(hose(flow([foot, V(*foot) + (V(*at) - V(*foot)) * .5 + V(.012, .012, 0), at], 14), .0048, 8))); add(node + '/mirror', twin(turn_on([(r * .74, 0), (.0002, .0004)], V(*at) - V(0, .021, 0), (0, -1, .02), 24)))
def peg(add, at, long=.085, node='frame', back=False): at = V(*at); add(node + '/rubber', twin(slab(rrect(long / 2, .017, .010), .020, frame(at + V(long / 2, 0, 0), (1, 0, 0), (0, 1, 0)), .005))); add(node + '/metal_dark', twin(rod(at - V(.03, 0, 0), at, .009, 10)))
def cleat(add, at, long=.075, node='frame'): at = V(*at); t = lambda x, y: block(at + V(x, y, .006), (.0022, .017, .009), .001); add(node + '/metal', twin(block(at + V(long / 2, .018, 0), (long / 2, .0025, .008), .001)), twin(block(at + V(long / 2, -.018, 0), (long / 2, .0025, .008), .001)), *[twin(block(at + V(long * f, 0, 0), (.0022, .018, .010), .001)) for f in (.02, .35, .68, 1)]); add(node + '/metal_dark', twin(rod(at - V(.035, 0, 0), at + V(.01, 0, 0), .010, 10)))
def pedal(add, way, r=.006, pad=.045, node='frame', side=1): m = [hose(flow(way, 20), r, 9, flat=((1, 0, 0), .75)), turn_on([(.0002, 0), (r * 1.6, 0), (r * 1.6, pad), (.0002, pad)], way[-1], (side, 0, 0), 12)]; add(node + '/metal', *m)
def numberplate(add, at, look, a, b, node='body', mat='white', frame_=None, thick=.004, r=None): u = unit(look); X = unit(np.cross((0, 0, 1), u)); add('%s/%s' % (node, mat), slab(rrect(a, b, r or min(a, b) * .45, 7), thick, frame(at, X, np.cross(u, X)), .0012))


def racer(b, g, rear_w=.185, arms=3, spar='alu', pivot=(-.210, .400), pegs=(-.330, .440)):
    """what the two road racers share: cast wheels, fork with the thick tubes on top, two spars round the engine, a strong back arm, stubs for bars, high pegs, chain. Returns the outer end of the right grip"""
    add, two, A, B = b.add, b.two, g.A, g.B; py, pz = pivot
    place(add, 'wheel_F', A, [('tyre', m) for m in bike_tyre(A[2], .120, .2159, .090, 'slick', 2.0, .062)] + [('metal_dark', m) for m in cast(.2159, .090, arms, 0, .036, .030, .38)] + brake_disc(.160, .114, .058, holes=24) + brake_disc(.160, .114, -.058, holes=24)); two('slider/metal', moved(turned(slab(rrect(.032, .062, .012), .056, frame((0, 0, 0), (0, 1, 0), (0, 0, 1)), .008), -.42), A + V(.062, -.134, .072)))
    place(add, 'wheel_R', B, [('tyre', m) for m in bike_tyre(B[2], rear_w, .2159, .145, 'slick', 2.0, .088)] + [('metal_dark', m) for m in cast(.2159, .145, arms, 0, .044, .032, .32)] + brake_disc(.105, .070, .090))
    fork(add, g, .106, .690, (.505, .655), stan=.0205, low=.0275, slide=.135, upside=True, mat='gold', boss=0); head_tube(add, g, (.505, .655), .034); two('frame/' + spar, box_bar(bent([(.040, g.axis(.58)[1] - .02, g.axis(.58)[2]), (.140, .270, .715), (.142, -.080, .560), (.128, py + .01, pz + .02)], .09, 7), np.interp(np.linspace(0, 1, 16), [0, .3, .8, 1], [.034, .044, .044, .050]), .015, .006), slab([(-.05, -.09), (.045, -.10), (.055, .07), (-.03, .10)], .024, frame((.126, py, pz + .01), (0, 1, 0), (0, 0, 1)), .005))
    two('swing/alu', box_bar(bent([(.112, py, pz), (.122, py - .20, pz + .005), (.124, B[1] + .03, B[2] + .008)], .12, 9), np.interp(np.linspace(0, 1, 11), [0, .4, 1], [.034, .046, .026]), .014, .005), box_bar([(.124, B[1] + .05, B[2]), (.124, B[1] - .045, B[2])], .024, .016, .004)); add('swing/metal', rod(B - (.146, 0, 0), B + (.146, 0, 0), .011)); two('swing/metal', *hexes([B + (.138, 0, 0)], (1, 0, 0), .016, .011)); two('frame/frame', *[bar(w, .010, .05) for w in ([(.110, py + .02, pz + .10), (.095, -.42, .74), (.080, -.74, .86)], [(.110, py + .02, pz + .06), (.085, -.50, .72), (.080, -.66, .82)])])
    end = V(.262, .275, .815); d = unit((-1, .34, .10)); grips(add, end, d, long=.110, r=.0165, perch=.010, reach=.044); two('steer/metal', rod(end + d * .02, end + d * .165, .0105)); py2, pz2 = pegs; peg(add, (.150, py2, pz2), .070); two('frame/alu', slab([(-.045, -.045), (.050, -.02), (.110, .055), (.075, .085), (-.02, .035)], .009, frame((.142, py2, pz2), (0, 1, 0), (0, 0, 1)), .002)); pedal(add, [(.158, py2 + .005, pz2 - .01), (.164, py2 + .09, pz2 - .02), (.166, py2 + .15, pz2 - .01)], .005, .032); pedal(add, [(-.158, py2 + .005, pz2 - .01), (-.164, py2 + .09, pz2 - .02), (-.166, py2 + .15, pz2 - .01)], .005, .032, side=-1)
    chain(add, (py + .100, pz - .010), .036, (B[1], B[2]), .098, -.108, n1=16, n2=40); return end


# ------------------------------------------------------------------ somebody to ride it: 1.78 m tall, everywhere the same
THIGH, SHIN, ARM, FORE, SPINE = .440, .435, .290, .285, .500
def joint(a, b, l1, l2, towards):
    """the knee or elbow between a and b"""
    a, b = V(*a), V(*b); d = b - a; L = min(np.linalg.norm(d), (l1 + l2) * .999); u = unit(d); k = (l1 * l1 - l2 * l2 + L * L) / (2 * L); h = np.sqrt(max(0, l1 * l1 - k * k)); t = V(*towards); t = t - (t @ u) * u; return a + u * k + unit(t) * h, a + u * L
def rider(add, hip, hand, foot, lean=20, chin=0, h=.013, knees=(.35, 1, .45), elbows=(.7, -.3, -.7), toe=-8, node='rider', apart=.085, wear='suit'):
    """hip: middle between the hip joints; hand, foot: right grip and right peg; lean: of the back, in degrees forwards; chin: how far the head is lifted against the back"""
    hip, hand, foot = V(*hip), V(*hand), V(*foot); q = rad(lean); up = V(0, np.sin(q), np.cos(q)); neck = hip + up * SPINE; sh = neck + V(.185, .005, -.005); hj = hip + V(apart, 0, 0); ank = foot + V(.005, -.035, .085); kn, ank = joint(hj, ank, THIGH, SHIN, knees); el, wr = joint(sh, hand, ARM, FORE, elbows); p = rad(toe); tip = ank + V(.012, .165 * np.cos(p) * 1.0, -.062 + .165 * np.sin(p)); heel = ank + V(0, -.045, -.055); c = rad(lean * .35 - chin); hu = V(0, np.sin(c), np.cos(c)); hf = V(0, np.cos(c), -np.sin(c)); head = neck + up * .070 + hu * .120 + hf * .025; node == 'rider' and FACTS.update(hip=hip.tolist(), hand=hand.tolist(), foot=foot.tolist(), eye=(head + hf * .10 + hu * .02).tolist())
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
def pillion(add, driver, lean, hip, foot, own=3, chin=-24, hold=None):
    """The co-driver on the back of the saddle, both hands round whoever is steering. driver: that one's hip, leaning by lean; own, chin: how the co-driver leans and looks; hold: the right hand, if not at the waist. The pacenotes are pinned to the back in front."""
    d = V(*driver); q = rad(lean); up = V(0, np.sin(q), np.cos(q)); out = V(0, -np.cos(q), np.sin(q)); c = d + up * .335 + out * .139
    rider(add, hip, hold or (.182, d[1] + .035, d[2] + .150), foot, own, chin=chin, knees=(.62, 1, .35), elbows=(1, -.35, -.5), node='pillion', wear='cloth')
    X = (1, 0, 0); add('pillion/white', slab(rrect(.105, .135, .006), .0025, frame(c, X, up), .0008))
    for i in range(7): w = .078 - .012 * ((i * 5) % 4); add('pillion/%s' % ('red' if i in (1, 4) else 'dark'), slab(rrect(w, .0042, .002), .0012, frame(c + out * .0022 + up * (.088 - .031 * i) + V(w - .082, 0, 0), X, up), .0003))
    for x in (-.088, .088): add('pillion/red', egg(c + up * .119 + V(x, 0, 0) + out * .006, .0085, .0085, .0085, 12, 8))
def standing(add, node='rider'): rider(add, (0, 0, .955), (.30, .06, .86), (.10, .02, .0), 0, 0, knees=(.1, 1, 0), elbows=(.6, -.8, 0), toe=0, node=node)


def seat_height(P, y, half=.09):
    """height of the saddle at y, to check a drawing against its figures"""
    p = np.concatenate([m[0] for k, v in P.items() if k.endswith('/seat') for m in v]); q = p[(np.abs(p[:, 1] - y) < .02) & (np.abs(p[:, 0]) < half)]; return q[:, 2].max()
