"""What the six rallycross cars in clay share, on top of ../shell/skin.py: bodies of flat panels, windows, arches, wheels with blocks on their tyres, lamps, mirrors, flaps, tow loops, and poses.
Metres; x right, y nose, z up, origin on the ground in the middle of the wheelbase."""
import os, sys, time
import numpy as np
_HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(_HERE, '..', 'shell'))
from skin import *
import skin; skin.EXACT[0] = True

PI = np.pi
W4 = dict(FL=(-1, 1), FR=(1, 1), RL=(-1, -1), RR=(1, -1))
unit = lambda v: np.array(v, float) / np.linalg.norm(v)
near = lambda x, a, b: (x > a) & (x < b)


# ------------------------------------------------------------------ bodies
def solid(top, side, nose, tail, floor, k=.05, kt=None):
    """a body of panels: under top(x, y), within side(y, z), behind nose(x, z), ahead of tail(x, z), above floor(x, y); edges rounded over k, those of the top over kt"""
    T, S, N, B, U = below(top), inside(side), behind(nose), ahead(tail), above(floor); kt = kt or k
    return lambda x, y, z: meet(meet(meet(meet(S(x, y, z), N(x, y, z), k), B(x, y, z), k), T(x, y, z), kt), U(x, y, z), k)


def sunk(f, g, deep=.012, k=.006): return carve(f, np.maximum(g, -(f + deep)), k)      # the panel lies deeper by `deep` where g < 0
def raised(f, g, high=.012, k=.006): return join(f, np.maximum(g, f - high), k)          # and higher


def flare(y0, r, R, wide, xo, drop, low, inner=.30, k=.03, wave=None):
    """a lip round a wheel: from the opening R outwards by `wide`, standing out to xo, falling off by `drop` to its outer edge; wave(angle): how much it stands out more"""
    def f(x, y, z):
        q = np.hypot(y - y0, z - r); t = np.clip((q - R) / wide, 0, 1.4); o = xo - drop * t * t
        if wave: a = np.arctan2(z - r, y - y0); o = o + wave(a) * (1 - np.clip(t, 0, 1) ** 2)
        return meet(meet(x - o, q - R - wide, k), low - z, k)
    return lambda x, y, z: np.maximum(f(x, y, z), inner - x)



# ------------------------------------------------------------------ on the skin
def stick(F, P, lift=.003):
    """points laid onto the skin and lifted off it along its slope"""
    P = settle(F, np.array(P, float), 14); n = grad(F, P); return P + n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9) * lift
def slope(F, p): n = grad(F, np.array([p], float))[0]; return n / np.linalg.norm(n)
def ribbon(F, way, across, wide, thick=.006, lift=.001):
    """a flat strap on the skin along points; across: direction of its width"""
    way = np.array(way, float); a = np.array(across, float) * wide / 2; L = [stick(F, way + a * s, h) for s, h in ((-1, lift), (-1, thick * .8), (-.8, thick), (0, thick), (.8, thick), (1, thick * .8), (1, lift))]; return rings([[l[i] for l in L] for i in range(len(way))], caps=True)
def seat(F, p, lift=0.0): q = stick(F, [p], lift)[0]; return q, slope(F, q)            # a place on the skin near p, and where the skin looks there
def outline(f, c, n=160, far=3.0):
    """the closed line f(a, b) = 0 round c, as points"""
    t = 2 * PI * np.arange(n) / n; lo, hi = np.zeros(n), np.full(n, far)
    for _ in range(40): m = (lo + hi) / 2; k = f(c[0] + m * np.cos(t), c[1] + m * np.sin(t)) < 0; lo, hi = np.where(k, m, lo), np.where(k, hi, m)
    return np.stack([c[0] + lo * np.cos(t), c[1] + lo * np.sin(t)], 1)
def ring_tube(P, r, segs=10):
    """a round bar along a closed line of points; r: one radius or two half axes (outwards, upwards) for a flat line lying in x, y"""
    P = np.array(P, float); t = unit_rows(np.roll(P, -1, 0) - np.roll(P, 1, 0)); u = unit_rows(np.cross(t, np.where(np.abs(t[:, 2:]) > .9, [[1., 0, 0]], [[0, 0, 1.]]))); w = np.cross(t, u); a, b = r if isinstance(r, tuple) else (r, r); R = [[p + a * np.cos(q) * v + b * np.sin(q) * n for q in 2 * PI * np.arange(segs) / segs] for p, v, n in zip(P, u, w)]; return rings(R + R[:1])
def straight(f, P, y, look):
    """places (x, z) taken from a place y inside the car straight ahead (look 1) or back (-1) onto its skin"""
    P = np.array([(a, y, b) for a, b in P], float)
    for _ in range(120): P[:, 1] -= look * np.clip(f(np.abs(P[:, 0]), P[:, 1], P[:, 2]), -.02, .02)
    return P
def seal(f, P, y, look, r=.009): return ring_tube(straight(f, P, y, look), r, 8)      # a rubber round an opening whose outline is P (x, z)
def edge(F, way, r, lift=.0, segs=8): return tube(stick(F, way, lift), r, segs)      # a bead or a line on the skin


# ------------------------------------------------------------------ simple solids
def rrect(a, b, r, n=4): return [(sx * (a - r) + r * np.cos(t), sy * (b - r) + r * np.sin(t)) for sx, sy, t0 in ((1, 1, 0), (-1, 1, PI / 2), (-1, -1, PI), (1, -1, 1.5 * PI)) for t in t0 + np.linspace(0, PI / 2, n)]
def frame(at, X, Y):
    """places (a, b, t) as at + a X + b Y + t (X x Y)"""
    at, X, Y = np.array(at, float), unit(X), unit(Y); Z = np.cross(X, Y); return lambda a, b, t: at + X * a + Y * b + Z * t
def slab(edge2, thick, fr, bevel=.004):
    """a sheet or a block with bevelled edges; edge2: its outline, convex or star-shaped round its middle, fr: see frame()"""
    e = np.array(edge2, float); c = e.mean(0); s = np.maximum(np.abs(e - c).max(), 1e-6); g = lambda d: c + (e - c) * (1 - d / s); t = thick / 2; return rings([[fr(*p, h) for p in g(d)] for d, h in ((s * .98, -t), (bevel, -t), (0, -t + bevel), (0, t - bevel), (bevel, t), (s * .98, t))], caps=True)
def block(at, half, bevel=.006, X=(1, 0, 0), Y=(0, 1, 0), r=None):
    """a box round `at` with half sides along X, Y and their normal"""
    r = min(half[0], half[1]) * .25 if r is None else r; return slab(rrect(half[0], half[1], max(r, 1e-4), 4), half[2] * 2, frame(at, X, Y), bevel)
def turned(m, by, about=(0, 0, 1), pivot=(0, 0, 0)):
    P, T, n = m; a = unit(about); c, s = np.cos(by), np.sin(by); r = lambda V: V * c + np.cross(a, V) * s + np.outer(V @ a, a) * (1 - c); return r(P - pivot) + pivot, T, None if n is None else r(n)
def moved(m, at): return m[0] + np.array(at, float), m[1], m[2]
def flip(m): P, T, n = m; return P * (-1, 1, 1), T[:, ::-1], None if n is None else n * (-1, 1, 1)
def dome(r, high, base=0.0, segs=36, n=8): return lathe([(max(1e-4, r * np.sin(q)), base + high * np.cos(q)) for q in np.linspace(0, PI / 2, n)], (0, 0, 0), 2, segs)
def egg(at, a, b, c, segs=24, n=14): P, T, _ = lathe([(max(1e-4, np.sin(q)), np.cos(q)) for q in np.linspace(0, PI, n)], (0, 0, 0), 2, segs); return P * (a, b, c) + np.array(at, float), T, None
def sweep(way, sec, up=(0, 0, 1), closed=False):
    """a bar with the section sec (outwards, upwards) along points, as a bumper round a corner"""
    way = np.array(way, float); up = unit(up); t = unit_rows(np.roll(way, -1, 0) - np.roll(way, 1, 0) if closed else np.gradient(way, axis=0)); n = unit_rows(np.cross(t, up)); R = [[p + m * a + up * b for a, b in sec] for p, m in zip(way, n)]; return rings(R + R[:1] if closed else R, caps=not closed)
def bent(P, r, n=5):
    """a line with its corners rounded by r"""
    P = np.array(P, float); out = [P[0]]
    for a, b, c in zip(P, P[1:], P[2:]): u, v = a - b, c - b; k = min(r, np.linalg.norm(u) * .49, np.linalg.norm(v) * .49); p, q = b + unit(u) * k, b + unit(v) * k; out += [(1 - s) ** 2 * p + 2 * s * (1 - s) * b + s * s * q for s in np.linspace(0, 1, n)]
    return np.array(out + [P[-1]])
def coil(a, b, r, turns=6, wire=.007):
    """a spring from a to b"""
    a, b = np.array(a, float), np.array(b, float); d = unit(b - a); u = unit(np.cross(d, (0, 1, .3))); v = np.cross(d, u); t = np.linspace(0, 1, turns * 12); return tube([a + (b - a) * k + r * (np.cos(2 * PI * turns * k) * u + np.sin(2 * PI * turns * k) * v) for k in t], wire, 6)


# ------------------------------------------------------------------ wheels
def tyre(r, w, rim, n=30):
    """a rallycross tyre for the right side, round (0, 0, 0): carcass and blocks"""
    h = w / 2; lo = r - .010; t = [lathe([(rim, -h * .80), (rim + .010, -h * .93), ((rim + lo) / 2, -h), (lo - .012, -h * .94), (lo, -h * .80), (lo, h * .80), (lo - .012, h * .94), ((rim + lo) / 2, h), (rim + .010, h * .93), (rim, h * .80)], (0, 0, 0), 0, 72)]; P, T = [], []; k = 0
    for i in range(n):
        for x0, x1, off, long, lean in ((-h * .98, -h * .52, 0, .62, 0), (-h * .44, -h * .04, .5, .66, .10), (h * .04, h * .44, .0, .66, -.10), (h * .52, h * .98, .5, .62, 0)):
            a = 2 * PI * (i + off) / n; d = 2 * PI / n * long / 2; q = []
            for rr, s in ((lo - .004, 1.06), (r, .90)):
                for xx, aa in ((x0, -d * s - lean * d), (x1, -d * s + lean * d), (x1, d * s + lean * d), (x0, d * s - lean * d)): rx = rr - (.010 if abs(xx) > h * .9 else 0); q.append((xx, rx * np.cos(a + aa), rx * np.sin(a + aa)))
            P += q; T += [(k + a, k + b, k + c) for a, b, c in ((4, 5, 6), (4, 6, 7), (0, 1, 5), (0, 5, 4), (1, 2, 6), (1, 6, 5), (2, 3, 7), (2, 7, 6), (3, 0, 4), (3, 4, 7))]; k += 8
    return [*t, (np.array(P), np.array(T), None)]


def farm(r, w, rim, n=17, deep=.055):
    """a tractor's tyre: strong bars that run from the middle to the shoulders, their point ahead when it rolls forwards"""
    h = w / 2; lo = r - deep; t = lathe([(rim, -h * .74), (rim + .015, -h * .88), ((rim + lo) / 2, -h * .98), (lo - .05, -h * .96), (lo - .008, -h * .84), (lo, -h * .5), (lo + .004, 0), (lo, h * .5), (lo - .008, h * .84), (lo - .05, h * .96), ((rim + lo) / 2, h * .98), (rim + .015, h * .88), (rim, h * .74)], (0, 0, 0), 0, 96); out = [t]
    for i in range(n):
        for s in (-1, 1):
            a0 = 2 * PI * (i + (.5 if s > 0 else 0)) / n; R = []
            for u, top, foot, b in ((-.06, r - .004, lo - .02, .30), (.30, r, lo - .02, .32), (.70, r - .004, lo - .03, .35), (.93, r - .018, lo - .06, .37), (1.01, r - .060, lo - .12, .37), (1.0, r - .125, lo - .15, .30)):
                a = a0 + (.62 * np.clip(u, 0, 1) ** .9 - .31) * 2 * PI / n * 1.9; d = 2 * PI / n * b * .55; R.append([(s * h * u, q * np.cos(a + e), q * np.sin(a + e)) for q, e in ((foot, -d), (top, -d * .72), (top, d * .72), (foot, d))])
            m = rings(R, caps=True); out.append((m[0], m[1] if s > 0 else m[1][:, ::-1], None))
    return out


def rim(R, w, dish, holes=None, nuts=4, cap=None, bead=.012, fine=24):
    """a wheel for the right side. dish: (radius as a part of R, way outwards as a part of w/2) from the middle to the rim; holes: (how many, radius of their middles, half height, half width as an angle, how square, first angle), all as parts of R;
    cap: (radius, height) of the cap on the hub"""
    h = w / 2; q, o = np.array(dish, float).T; out = lambda x: np.interp(x, q, o) * h; M = []
    M.append(('rim', lathe([(R + .004, h * .86), (R - .002, h * .93), (R - bead, h * .90), (R - bead - .006, h * .70), (R - bead - .010, h * float(o[-1])), (R - bead - .010, -h * .75), (R + .004, -h * .86)], (0, 0, 0), 0, 72)))
    hn, rc, hh, ha, sq, a0 = holes or (1, .7, 0, 0, 2, 0); N = hn * fine if holes else 3 * fine; A = 2 * PI * np.arange(N) / N; far = 1 - (bead + .010) / R; IN, OUT = [], []
    for a in A:
        p = (a * hn / (2 * PI) + .5) % 1 - .5; p = p * 2 * PI / hn; s = hh * max(0, 1 - abs(p / ha) ** sq) ** (1 / sq) if holes and abs(p) < ha else 0; IN.append(rc - s); OUT.append(rc + s)
    def sheet(lo, hi, n=7):
        rows = [[(out(x) - d, x * R * np.cos(a + a0), x * R * np.sin(a + a0)) for a, x in zip(A, [l + (g - l) * k for l, g in zip(lo, hi)])] for k, d in [(0, .010), *[(k, 0) for k in np.linspace(0, 1, n)], (1, .010)]]; return rings(rows)
    M += [('rim', sheet([.002] * N, IN)), ('rim', sheet(OUT, [far] * N))] if holes else [('rim', sheet([.002] * N, [far] * N, 14))]
    M += [('disc', lathe([(.02, -h * .15), (R * .80, -h * .15), (R * .80, -h * .30)], (0, 0, 0), 0, 48)), ('dark', lathe([(.004, -h * .45), (R * .97, -h * .45)], (0, 0, 0), 0, 40))]
    for i in range(nuts): a = 2 * PI * (i + .5) / nuts + a0; b = .24 * R; M.append(('metal', moved(lathe([(.0095, 0), (.0095, .010), (.006, .013), (.0002, .013)], (0, 0, 0), 0, 6), (out(.24) - .002, b * np.cos(a), b * np.sin(a)))))
    if cap: M.append(('chrome', lathe([(cap[0], out(cap[0] / R) - .004), (cap[0], out(.05) + cap[1] * .35), (cap[0] * .82, out(.05) + cap[1] * .8), (cap[0] * .4, out(.05) + cap[1]), (.0002, out(.05) + cap[1])], (0, 0, 0), 0, 32)))
    return M


def wheels4(add, xw, yw, r, w, R, style, n=30, make=tyre):
    """all four; xw, yw, r, w, R: one value, or (front, rear); style: arguments of rim(), or (front, rear)"""
    two = lambda v: v if isinstance(v, (tuple, list)) else (v, v); st = style if isinstance(style, (tuple, list)) else (style, style); made = {}
    for name, (sx, sy) in W4.items():
        i = 0 if sy > 0 else 1; at = (two(xw)[i], two(yw)[i] * sy, two(r)[i])
        if i not in made: made[i] = [('tyre', m) for m in make(two(r)[i], two(w)[i], two(R)[i], n)] + rim(two(R)[i], two(w)[i], **st[i])
        for mat, m in made[i]: g = moved(m, at); add('wheel_%s/%s' % (name, mat), g if sx > 0 else flip(g))


# ------------------------------------------------------------------ what every car carries
def lamp_round(add, at, look, r, both=True, bezel=.012, high=.35, ring='chrome', lens='eye', deep=.05, key='lamps', real=False):
    """a round lamp in a ring; look: where it looks; real: with a bowl, a bulb and clear glass, and tail lamps in two parts"""
    tw = twin if both else (lambda m: m); z = np.array(look, float); put = lambda k, m: add(key + '/' + k, tw(aim(m, z, at)))
    put(ring, lathe([(r + bezel * .8, -deep), (r + bezel, -.002), (r + bezel * .8, .006), (r + bezel * .4, .009), (r, .006), (r - .002, -.004)], (0, 0, 0), 2, 32 if real else 48))
    if real and lens == 'eye':
        put('lampbed', lathe([(r * .99, .002), (r * .93, -.014), (r * .78, -.028), (r * .5, -.040), (.012, -.046)], (0, 0, 0), 2, 32)); put('lamp_head', moved(egg((0, 0, 0), r * .34, r * .34, r * .26, 16, 9), (0, 0, -.022))); return put('eye', dome(r * .985, r * .26, .001, 32, 6))
    if real and lens == 'taillamp': return put('taillamp', lathe([(r * .92 * np.sin(q), r * high * np.cos(q) - .004) for q in np.linspace(PI / 2, .72, 5)], (0, 0, 0), 2, 28)), put('lamp_brake', lathe([(max(1e-4, r * .92 * np.sin(q)), r * high * np.cos(q) - .004) for q in np.linspace(.72, 0, 5)], (0, 0, 0), 2, 28))
    if real: return put(lens, dome(r * .90, r * high, -.004, 24, 6))
    put('lampbed', lathe([(r, .000), (r * .84, -.003), (.001, -.003)], (0, 0, 0), 2, 40)); put(lens, dome(r * .86, r * high, -.004))


def mirror(add, at, foot, size=(.078, .034, .050), round_=False):
    """both door mirrors on their arms"""
    a, b, c = size; add('mirror_?/paint', twin(slab(rrect(a, c, min(a, c) * (.95 if round_ else .45), 9), b * 2, frame(at, (1, 0, 0), (0, 0, 1)), .010))); E = np.array(rrect(a * .86, c * .84, min(a, c) * .75 * (1 if round_ else .5), 9)); g = np.array([(at[0] + p, at[1] - b - .003, at[2] + q) for p, q in E]); add('mirror_?/mirror', twin((np.concatenate([g, [g.mean(0)]]), np.array([(i, (i + 1) % len(g), len(g)) for i in range(len(g))]), None))); add('mirror_?/trim', twin(tube([foot, (np.array(foot) + at) / 2 + (0, 0, .012), np.array(at) + (-a * .6, .006, -c * .3)], .008, 8)))


def flaps(add, xw, yw, r, wide, high=.27, low=.055, back=None, y=None):
    """a rubber flap behind every wheel; y: its place along the car, front and rear"""
    tall = high
    for i, s in enumerate((1, -1)):
        high = tall[i] if isinstance(tall, tuple) else tall; yy = y[i] if y else s * yw - r - .055; x = xw if not isinstance(xw, tuple) else xw[i]; w = wide if not isinstance(wide, tuple) else wide[i]; add('flap_%s?/flap' % 'FR'[i], twin(turned(slab(rrect(w, high / 2, .014, 3), .008, frame((x, yy, low + high / 2), (1, 0, 0), (0, 0, 1)), .002), -.10, (1, 0, 0), (x, yy, low + high))))


def tow(add, at, d, size=.045, side=(1, 0, 0), key=None):
    """a strap to pull it out of the gravel; d: where it points"""
    at, d, u = np.array(at, float), unit(d), unit(side); t = np.linspace(-.35, PI + .35, 15); m = [at + d * (size * .5 + size * np.sin(a)) + u * size * .62 * np.cos(a) for a in t]; n = np.cross(d, u)
    add((key or ('bumper_F' if d[1] > 0 else 'bumper_R')) + '/red', rings([[p + n * .014 * s + unit(p - at - d * size * .5) * .004 * k for s, k in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for p in m], caps=True))


def figure(hip, chest, head, hand, knee, foot, h=.014, shoulder=.185, lean=0.0):
    """a driver, sitting, as one soft shape: everything but the middle line is given for the right side. Returns {material: mesh}"""
    hip, chest, head, hand, knee, foot = (np.array(p, float) for p in (hip, chest, head, hand, knee, foot))
    def rod(a, b, ra, rb):
        d = b - a; L = d @ d
        def f(x, y, z): px, py, pz = x - a[0], y - a[1], z - a[2]; t = np.clip((px * d[0] + py * d[1] + pz * d[2]) / L, 0, 1); return np.sqrt((px - d[0] * t) ** 2 + (py - d[1] * t) ** 2 + (pz - d[2] * t) ** 2) - ra - (rb - ra) * t
        return f
    sh = chest + (shoulder, .0, .09); el = (sh + hand) / 2 + np.array([.075, -.03, -.085]); hx = hip + (.085, 0, 0); toe = foot + (0, .10, .055)
    limbs = [(rod(hip + (.0, 0, .02), chest, .150, .165), .06), (rod(chest + (0, 0, .06), sh, .11, .068), .06), (rod(sh, el, .062, .048), .03), (rod(el, hand, .046, .036), .03), (rod(hx, knee, .088, .062), .05), (rod(knee, foot, .062, .046), .03), (rod(foot, toe, .044, .036), .03), (rod(chest + (0, 0, .10), head - (0, 0, .06), .075, .06), .05), (rod(hand - (.0, 0, .02), hand + (0, .02, .03), .046, .042), .015)]
    def suit(x, y, z):
        f = None
        for g, k in limbs: v = g(x, y, z); f = v if f is None else join(f, v, k)
        return f
    c = head + (0, .015, .035); shell = ball(0, c[1], c[2], .132, .158, .150); chin = ball(0, c[1] + .075, c[2] - .085, .085, .095, .058); hel = lambda x, y, z: join(shell(x, y, z), chin(x, y, z), .05)
    lo = np.minimum.reduce([hip, foot, toe]) - .22; hi = np.maximum.reduce([head, knee, toe, hand]) + .26; out = {}
    b = Body(suit, (lo[1], hi[1], .46, max(lo[2], .02), hi[2]), h); b.mark('gloves', lambda x, y, z: np.hypot(np.hypot(x - hand[0], y - hand[1]), z - hand[2]) - .062); b.mark('boots', lambda x, y, z: (foot[2] + .05 - z) * -1 - (y - foot[1]) * .0, lambda x, y, z: y > foot[1] - .09); out.update({'crew/' + dict(paint='suit', gloves='trim', boots='trim')[k]: v for k, v in b.done().items()})
    b = Body(hel, (c[1] - .22, c[1] + .24, .18, c[2] - .22, c[2] + .20), h * .8); b.mark('v', lambda x, y, z: poly(y - c[1], z - c[2], [(-.02, .045), (.30, .058), (.30, -.045), (.035, -.038)], .015), lambda x, y, z: y > c[1] - .05); out.update({'crew/' + dict(paint='helmet', v='glass')[k]: v for k, v in b.done().items()}); return out


# ------------------------------------------------------------------ build and pose
def posed(P, move):
    """move(node, points) -> points: every node by itself; None: this node is not there"""
    out = {}
    for k, ms in P.items():
        node = k.split('/')[0]; out[k] = []
        for p, t, n in ms:
            q = move(node, p)
            if q is None: continue
            out[k].append((q, t, None if n is None else unit_rows(move(node, p + n * .01) - q)))
    return {k: v for k, v in out.items() if v}
def unit_rows(v): return v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-9)
def spin(p, by, about, pivot): return turned((p, None, None), by, about, np.array(pivot, float))[0]


def air(F, P, turns=(0, 33)):
    """how much air the tyres have to the body, in cm: front and rear, and the front ones steered"""
    out = []
    for node, sy in (('wheel_FR', 1), ('wheel_RR', -1)):
        p = P[node + '/tyre'][0][0]; c = (p.min(0) + p.max(0)) / 2
        for a in turns if sy > 0 else (0,): q = np.concatenate([spin(p, s * np.radians(a), (0, 0, 1), c) for s in ((1, -1) if a else (1,))]); out.append('%s %d deg %.1f' % ('front' if sy > 0 else 'rear', a, 100 * float(F(np.abs(q[:, 0]), q[:, 1], q[:, 2]).min())))
    return 'air round the tyres (cm): ' + ', '.join(out)


def outward(m):
    """a closed solid whose skin looks inwards is turned round; open sheets stay as they are"""
    P, T, n = m
    if n is not None: return m
    E = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1); q = P[T] - P.mean(0)
    return (P, T[:, ::-1], n) if (np.unique(E, axis=0, return_counts=True)[1] == 2).all() and (q[:, 0] * np.cross(q[:, 1], q[:, 2])).sum() < 0 else m


def build(name, body, bits, poses=None, cell=.010, F=None, turns=(0, 33)):
    """writes work/<name>.npz, and work/<name>_<pose>.npz for every pose"""
    t = time.time(); h = float(sys.argv[1]) if len(sys.argv) > 1 else cell; P = {('body/' + k): [v] for k, v in body(h).items()} if body else {}
    bits(lambda k, *m: P.setdefault(k, []).extend(map(outward, m))); os.makedirs(_HERE + '/work', exist_ok=True); save(_HERE + '/work/%s.npz' % name, P)
    for k, mv in (poses or {}).items(): save(_HERE + '/work/%s_%s.npz' % (name, k), posed(P, mv))
    if F: print(name + ':', air(F, P, turns))
    A = np.concatenate([m[0] for v in P.values() for m in v]); S = P.get('body/paint', [(A,)])[0][0]; n = lambda f: sum(len(m[1]) for k, v in P.items() if f(k) for m in v)
    print('%s: body %.2f long %.2f wide %.2f high; with everything %.2f x %.2f x %.2f, y %.2f to %.2f, lowest %.3f; %d triangles (body %d, wheels %d); %.0f s' % (name, *np.ptp(S, 0)[[1, 0]], S[:, 2].max(), *np.ptp(A, 0)[[1, 0]], A[:, 2].max(), A[:, 1].min(), A[:, 1].max(), A[:, 2].min(), n(lambda k: 1), n(lambda k: k.startswith('body')), n(lambda k: k.startswith('wheel')), time.time() - t))
