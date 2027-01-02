"""The shape of the Peregrine: a needle with the driver in it, a wheel in a shell of its own at each corner in front, and long flanks behind that carry two forward-looking turbos, a ten-cylinder engine
sunk into the spine, a round fan low in the tail and a ducktail across the whole width. Chosen from three ideas (ideas.py). Metres; x right, y nose, z up, origin on the ground in the middle of the
wheelbase. python3 design.py [cell size] writes work/shape.npz, with UP=1 in the environment the ducktail stands up and it is work/up.npz."""
import os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'shell'))
from skin import *

NAME = 'peregrine'
YW, RT, TW, XW = 1.420, 0.350, 0.300, 0.820                                 # wheels: +- place along the car, radius, width of the tyre, middle of the tyre
RA, RF = RT + 0.060, RT + 0.066                                             # opening round them, behind and in front
FLOOR = 0.120
ZW, WIDE, LOW, HIGH, BACK = RT, 1.040, .110, 1.050, -2.345                   # height of the axles; half the width, foot, top and hindmost end of what is painted
NOSE, TAIL, FRONT = 2.460, -2.330, 2.600                                     # ends of the needle and the ducktail; the wing reaches further
BOX = (-2.28, 2.68, 1.09, .10, 1.07); CELL = .0065
RIMS = (racing(10), racing(cover=True))

# ---- the needle: a long nose that stands free, the drop of glass, and a spine that runs out into the tail
needle = loft(-2.06, NOSE, 0, Curve((2.46, .055), (2.2, .105), (1.8, .155), (1.3, .205), (.8, .262), (.3, .318), (-.15, .335), (-.6, .302), (-1.1, .268), (-1.6, .245), (-2.06, .215)),
              Curve((2.46, .470), (2.2, .520), (1.8, .575), (1.3, .650), (.9, .755), (.55, .885), (.2, .985), (-.15, 1.025), (-.5, 1.010), (-.9, .962), (-1.35, .892), (-1.75, .826), (-2.06, .790)),
              Curve((2.46, .43), (1.3, .47), (.4, .54), (-.6, .58), (-2.06, .60)), Curve((2.46, .385), (2.0, .365), (1.5, .315), (1.0, .225), (.5, .140), (.2, FLOOR + .018), (-0.33, FLOOR + .018), (-0.87, FLOOR + .018), (-1.4, FLOOR + .018), (-2.06, .30)),
              nt=Curve((2.4, 2.1), (0, 2.2), (-.7, 2.6), (-1.5, 3.0), (-2, 3.2)), nb=2.6, cap=(.07, .30))
# ---- the flanks: closed over the back wheels; each begins as the mouth of a turbo
side = loft(-2.420, .560, Curve((.56, .490), (.2, .600), (-.15, .700), (-.5, .757), (-1.42, .793), (-1.9, .800), (-2.2, .800), (-2.42, .800)), Curve((.56, .06), (.2, .150), (-.15, .205), (-.5, .224), (-1.05, .226), (-1.42, .224), (-1.75, .200), (-2.0, .165), (-2.2, .135), (-2.42, .105)),
            Curve((.56, .58), (.2, .650), (-.2, .728), (-.7, .802), (-1.2, .848), (-1.55, .848), (-1.93, .806), (-2.2, .735), (-2.42, .66)), Curve((.56, .46), (0, .43), (-.6, .45), (-2.42, .56)), Curve((.56, .32), (.2, .16), (0, FLOOR + .014), (-0.54, FLOOR + .014), (-1.08, FLOOR + .014), (-1.62, FLOOR + .014), (-1.9, .18), (-2.2, .30), (-2.42, .40)), nt=2.9, nb=Curve((.5, 3), (-1.4, 4.5), (-2.2, 3)), cap=(.05, .60))      # thinner and thinner towards the end
END = ahead(lambda x, z: -2.200 + .030 * ((x - .80) / .15) ** 2 + .10 * (z - .5))      # the back faces of the flanks: nearly flat, leaning a little
MOUTH_AT = (.450, .700, .548)                                                # middle of the mouth of a turbo: x, y, z
nacelle = loft(-1.30, MOUTH_AT[1], Curve((.70, .450), (.45, .458), (.1, .492), (-.3, .560), (-1.0, .690), (-1.3, .730)), Curve((.70, .152), (.5, .170), (.1, .188), (-.4, .170), (-1.0, .080), (-1.3, .040)), Curve((.70, .700), (.5, .720), (.1, .750), (-.4, .778), (-1.0, .770), (-1.3, .700)),
               Curve((.70, .548), (0, .540), (-1.0, .62), (-1.3, .63)), Curve((.70, .396), (.5, .376), (.1, .345), (-.4, .36), (-1.0, .50), (-1.3, .58)), nt=2, nb=2, cap=(.80, .020))
slab = loft(-1.75, .90, 0, Curve((.9, .28), (.4, .56), (0, .72), (-.25, .66), (-.55, .33), (-.8, .262), (-1.75, .262)), .180, .158, FLOOR + .010, nt=8, nb=8, cap=(.1, .3))
_bridge = Curve((-1.6, .806), (-1.8, .816), (-2.05, .800))
def _deck(x, y, z): return box(x, y + 1.825, z - _bridge(y) + .036 + .22 * step(.66, .92, x), .93, .225, .036, .034)
deck = true(_deck)      # a bridge from flank to flank carries the ducktail; ahead of it one looks down between spine and flank onto the road. In the flanks it sinks away from under their skin, so that its ends show nowhere
FAN = (0, -2.060, .418, .225)                                               # x, y, z, radius of what turns
_pod = loft(-2.400, -1.25, 0, Curve((-1.25, .20), (-1.6, .262), (-2.09, .264), (-2.4, .264)), Curve((-1.25, .62), (-1.6, .680), (-2.09, .682), (-2.4, .682)), .418, .154, nt=2, nb=2, cap=(.012, .40))
def pod(x, y, z): return meet(_pod(x, y, z), -2.088 - y, .010)      # a round housing, cut off straight behind the fan
# ---- in front one line from the nose to the wheels: a low wing that sweeps up at its ends and becomes the cowl over each wheel. The cowls stand still and are open on both sides, so that the wheels can turn in them
_crest = Curve((2.46, .178), (2.34, .222), (2.18, .322), (2.0, .486), (1.82, .672), (1.64, .794), (1.42, .840), (1.17, .782), (1.0, .670), (.80, .492))
shell = loft(.790, 2.400, XW, Curve((2.40, .095), (2.3, .135), (2.0, .188), (1.42, .205), (1.05, .150), (.79, .035)), _crest, Curve((2.46, .172), (2.3, .185), (1.9, .320), (1.42, .420), (1.05, .470), (.79, .474)), Curve((2.46, .166), (2.3, .158), (2.0, .150), (1.42, .150), (1.15, .230), (1.0, .360), (.79, .456)),
             nt=Curve((2.46, 2.4), (2.0, 2.8), (1.75, 3.1), (1.42, 3.8), (1.1, 2.8), (.79, 2.2)), nb=Curve((2.4, 4), (1.42, 4), (1.0, 2.4)), cap=(.05, .10))      # its tip lies inside the wing; behind the wheel it ends in a point
def fold(y): return _crest(y) - .050 - .030 * step(1.6, 2.2, y)              # the height of the crease along a cowl
def FACE(x, y, z):
    """the outer side of a cowl: slightly hollow below a crease that climbs from the tip of the wing, past the lamp and over the wheel"""
    d = fold(y) - z; return x - (.992 - .045 * step(2.05, 2.46, y) - .110 * step(1.15, .80, y)) - np.where(d < 0, -.55 * d, -.040 * np.sin(np.pi * np.clip(d / .34, 0, 1)) ** .8 + .5 * np.maximum(0, d - .34)) - .3 * step(2.34, 2.50, y)
def wing(x, y, z):
    """a blade: round in front, thin behind, swept back towards its ends"""
    u = (2.385 - .060 * (x / .7) ** 2 - .110 * step(.74, 1.02, x) - y) / .200; t = .0205 - .0125 * step(-.35, 1.0, u); return np.sqrt(np.maximum(np.abs(u) * .200 - .200 + t, 0) ** 2 + np.maximum(x - .965, 0) ** 2 + (z - .194 - .020 * u) ** 2) - t
def blend(x, y, z): return join(shell(x, y, z), wing(x, y, z), 1e-4 + .24 * step(2.47, 2.15, y))      # softly joined: the end plate is where one becomes the other
def front(x, y, z): return meet(meet(blend(x, y, z), FACE(x, y, z), .012), .154 - z, .010 + .016 * step(2.24, 2.40, y))


# ---- the ducktail: it closes the back of the car across its whole width. Its two corners stand still and are one skin with the flanks; the blade between them turns up. HINGE: y, z; it falls gently to its edge and curls up there
HINGE, CHORD, FALL, OPEN = (-1.930, .8120), .400, .120, .80                 # how steeply it lies; how far it turns up (radians)
ENDS, GAP, DEEP = .745, .003, .031                                          # half the width of the blade, the slit round it, how deep its bed lies below its upper side
def edge(x): return CHORD - .085 * np.abs(x / .97) ** 2.2                    # its length at x
def curl(k): return .055 * np.maximum(0, (k - .50) / .50) ** 2
def thick(k): return .030 * (1 - .36 * k)                                    # never thinner than two and a half steps of the net: a knife's edge would come out torn
_seam = {}
def seam():
    """the section of the body where the ducktail begins: its height at x, and how far down the shoulder the fixed corners reach at k (0 their front, 1 their end), as an angle round the middle of the flank"""
    if not _seam:
        f = lambda x, z: bare(x, np.full_like(x, HINGE[0]), z); xs = np.linspace(0, .80, 321); a = np.radians(np.linspace(90, -12, 400))
        def last(at, lo, hi):                                                # where a ray from inside leaves the body
            for _ in range(36): m = (lo + hi) / 2; out = f(*at(m)) > 0; hi = np.where(out, m, hi); lo = np.where(out, lo, m)
            return at(lo)
        x, z = last(lambda r: (.80 + r * np.cos(a), .60 + r * np.sin(a)), np.full(400, .02), np.full(400, .30)); n = int(x.argmax()); k = np.linspace(0, 1, 101)
        _seam.update(x=xs, z=last(lambda t: (xs, t), np.full(321, .775), np.full(321, .90))[1], k=k, a=np.interp(.964 - .062 * k ** 2 - .070 * np.maximum(0, (k - .70) / .30) ** 2.6, x[:n], a[:n]))
    return _seam
def sheet(x, y, z):
    """how far a place lies above the upper side of the ducktail: that section, drawn out towards the back. Beside the blade it goes on narrowing as the body does where the tail begins: the flank runs into the corner without a kink"""
    d = np.maximum(HINGE[0] - y, 0); h = z + FALL * d - curl(np.minimum(d / edge(x), 1)); at = lambda a, c: bare(x, np.full_like(d, HINGE[0] + a), h + c); f = at(0, 0)
    return f - d * step(ENDS + .005, ENDS + .10, x) * ((at(.010, 0) - f) + FALL * (at(0, .010) - f)) / .010
def level(x, y, z):
    """how far a place lies above the upper side of the blade, straight up"""
    d = np.maximum(HINGE[0] - y, 0); t = seam(); return z + FALL * d - curl(np.minimum(d / edge(x), 1)) - np.interp(x, t['x'], t['z'])
def below(x, y, z):
    """how far a place lies past the outer edge of a fixed corner, down the shoulder"""
    d = HINGE[0] - y; k = np.clip(d / edge(x), 0, 1); t = seam(); a = np.interp(k, t['k'], t['a']); return (x - .80) * np.sin(a) - (z + FALL * np.maximum(d, 0) - curl(k) - .60) * np.cos(a)
def tail(x, y, z):
    """the body with the ducktail's corners on it and the bed of the blade between them. The corners flare out of the flanks with a hollow under them, and nothing of that stands out over their upper side"""
    x, y, z = np.broadcast_arrays(x, y, z); f = np.array(bare(x, y, z)); q = (y < HINGE[0] + .04) & (z > .52) & (f < .30)
    if not q.any(): return f
    b, x, y, z = f[q], x[q], y[q], z[q]; d, e = HINGE[0] - y, edge(x); k = np.clip(d / e, 0, 1); T = np.full(x.shape, 9.0); u = x > ENDS - .05; T[u] = sheet(x[u], y[u], z[u]); past = below(x, y, z)
    lip = meet(meet(np.maximum(T, -T - thick(k)), np.maximum(past, -d - .02), .018), d - e, .018); w = step(ENDS, ENDS + .07, x); fixed = join(b, lip, 1e-4 + .08 * step(0, .12, d) * w * step(.50, .62, z)); fixed = np.where(u & (d > 0), meet(fixed, T - .2 * step(0, .25, past), 1e-4 + .030 * step(0, .12, d) * w), fixed)
    f[q] = np.minimum(meet(fixed, np.minimum(ENDS + GAP - x, HINGE[0] + .0015 - y), .006), meet(b, level(x, y, z) + DEEP, .004 + .030 * step(.10, .22, d))); return f


def bare(x, y, z):                                                            # the body before anything is taken out of it
    f = join(needle(x, y, z), slab(x, y, z), .10); f = join(f, join(meet(side(x, y, z), END(x, y, z), .030), nacelle(x, y, z), .16), .07); f = join(f, deck(x, y, z), .11 - .06 * step(.55, .66, x)); f = join(f, pod(x, y, z), .05)
    return f


def whole(x, y, z):
    f = tail(x, y, z)
    for room, k in ((BORE, .016), (ENGINE, .018), (DRUM, .012)): f = carve(f, room(x, y, z), k)
    return f


def BORE(x, y, z): return np.maximum(np.hypot(x - MOUTH_AT[0], z - MOUTH_AT[2]) - .132, .330 - y)      # the ram air goes in here
WINDOW = (.186, .430, .045, -1.060)                                          # half its width and length, how round its corners are, where its middle is
def ENGINE(x, y, z): a, b, r, m = WINDOW; return box(x, y - m, z - .860, a, b, .200, r)      # one long window in the spine, over both rows of cylinders
def DRUM(x, y, z): return np.maximum(np.hypot(x, z - FAN[2]) - FAN[3] - .018, y + 1.80)
def REAR_WELL(x, y, z): return np.maximum(np.hypot(y + YW, z - RT) - RA, .636 - x)
def FRONT_WELL(x, y, z): return np.maximum(np.minimum(np.hypot(y - YW, z - RT - .012) - RF, np.maximum(np.abs(y - YW) - RF + .003, z - RT)), .30 - x)      # below the middle of the wheel its walls stand upright
def cover(x, y, z): return carve(front(x, y, z), FRONT_WELL(x, y, z), .014)
def F(x, y, z): return np.minimum(carve(whole(x, y, z), REAR_WELL(x, y, z), .018), cover(x, y, z))


# ------------------------------------------------------------------ what is cut into the skin
_sill = Curve((1.08, .700), (.70, .736), (.20, .775), (-.32, .826), (-.56, .868))
DROP = [(y, float(_sill(y))) for y in np.linspace(1.080, -.560, 30)] + [(-.625, .892), (-.668, .925), (-.680, .965), (-.52, 1.10), (1.1, 1.10)]
SLIT = (.880, .552, .172, .0445, 12)                                          # front lamp: x, z of its middle, half its height, half its width, degrees off the vertical, the upper end outwards
def along(x, z): a = np.radians(SLIT[4]); return (x - SLIT[0]) * np.sin(a) + (z - SLIT[1]) * np.cos(a), (x - SLIT[0]) * np.cos(a) - (z - SLIT[1]) * np.sin(a)      # up along the slit, and across it
def slit(t, w): return w * np.maximum(0, 1 - (np.asarray(t) / SLIT[2]) ** 2) ** 1.15      # half its width at t: widest in the middle, pointed at both ends, like the pupil of a cat
def eye(x, y, z): t, u = along(x, z); return np.maximum(np.abs(u) - slit(t, SLIT[3]), np.abs(t) - SLIT[2] + .004)
TAILLAMP = (.800, .497, .1805)                                               # rear lamp: x and z of its middle, half its height. Upright, in the middle of the end of each flank: a dark bed, the strip, and down its middle the brighter brake lamp
def strip(x, z, r): return np.hypot(x - TAILLAMP[0], np.maximum(0, np.abs(z - TAILLAMP[1]) - TAILLAMP[2] + .0155)) - r


def body(h):
    b = Body(F, BOX, h); b.mark('paint', lambda x, y, z: fold(y) - z, lambda x, y, z: (y > .80) & (x > .84) & (z > .14)); b.mark('outer', lambda x, y, z: blend(x, y, z) - FACE(x, y, z), lambda x, y, z: (y > .70) & (x > .76))      # the first is nothing but a cut, along the crease of the cowls: the grid alone would leave teeth there; the second is their outer side
    b.mark('glass', lambda x, y, z: poly(y, z, DROP), lambda x, y, z: (z > .66) & (x < .345) & (y < 1.14) & (y > -.76)); b.mark('lamp', eye, lambda x, y, z: (y > 1.60) & (x > .70) & (z > .32) & (z < .78))
    b.mark('dark', lambda x, y, z: np.minimum(np.minimum(np.minimum(BORE(x, y, z), ENGINE(x, y, z)), np.minimum(DRUM(x, y, z), REAR_WELL(x, y, z))), FRONT_WELL(x, y, z)) - .0045); b.mark('dark', lambda x, y, z: z - .172, lambda x, y, z: (z < .25) & (y < .9))
    b.mark('brow', lambda x, y, z: np.hypot(np.maximum(0, x - ENDS - GAP), np.maximum(0, y - HINGE[0] - .0015)) - .011, lambda x, y, z: (y < HINGE[0] + .05) & (x < ENDS + .05) & (z > .60) & (level(x, y, z) > .003 - DEEP))      # round the blade a narrow strip of its own: the light on the edge stays at the edge
    b.mark('brow', lambda x, y, z: np.maximum(np.maximum(y - HINGE[0] + .035, ENDS + .020 - x), np.maximum(below(x, y, z) - .060, -.085 - sheet(x, y, z))), lambda x, y, z: (y < HINGE[0]) & (x > ENDS) & (z > .55))      # and the fixed corners: their edge needs more triangles than the calm skin round it
    b.mark('recess', lambda x, y, z: np.maximum(np.maximum(y - HINGE[0] + .012, x - ENDS + .006), -2.035 - y), lambda x, y, z: (y < HINGE[0]) & (x < ENDS + .002) & (z > .60) & (np.abs(level(x, y, z) + DEEP) < .004)); [b.mark(n, lambda x, y, z, r=r: strip(x, z, r), lambda x, y, z: (y < -2.05) & (x > .62) & (z > .24) & (z < .76)) for n, r in (('lampbed', .0245), ('taillamp', .0155), ('brakelamp', .0090))]
    L = b.line; L(lambda x, y, z: poly(y, z, [(1.110, .679)] + [(y, float(_sill(y)) - .021) for y in np.linspace(1.06, -.56, 24)] + [(-.645, .874), (-.692, .912), (-.708, .965), (-.52, 1.12), (1.11, 1.12)]), lambda x, y, z: (z > .64) & (x < .36) & (y < 1.2) & (y > -.80) & (z < 1.0))      # the canopy
    L(lambda x, y, z: y - 1.36 + .22 * (x / .2) ** 2, lambda x, y, z: (x < .24) & (y > 1.0) & (y < 1.5) & (z > .30)); L(lambda x, y, z: y + .50 + .35 * (z - .5), lambda x, y, z: (x > .60) & (y < -.2) & (y > -.8) & (z > .18))
    return b.done()


# ------------------------------------------------------------------ what is bolted on
def ducktail(up):
    """the blade, lying in its bed or turned up about its front edge; its underside has a colour of its own"""
    t = seam(); half = np.concatenate([np.linspace(0, .44, 9), np.linspace(.47, ENDS, 20)]); xs = np.r_[-half[:0:-1], half]; zs = np.interp(np.abs(xs), t['x'], t['z']); c, w = np.cos(up), np.sin(up)
    def row(k, off=0.0): a, b = -k * edge(xs), curl(k) - FALL * k * edge(xs) - off; return np.stack([xs, HINGE[0] - .003 + a * c + b * w, zs - a * w + b * c], 1)
    ks = np.r_[0, .012, np.linspace(.06, .50, 7), np.linspace(.55, 1, 12)]; T, U = [row(k, .0025 * (k == 0)) for k in ks], [row(k, thick(k)) for k in ks]
    top, under = rings(T[::-1], closed=False), rings(U, closed=False); rim = lambda i: rings([[r[i] for r in T], [r[i] for r in U]], closed=False); back = rings([T[-1], U[-1]], closed=False); front = rings([T[0], U[0]], closed=False)
    lit = rings([row(k, thick(k) + .0022) for k in (.72, .752)], closed=False)      # across it a narrow brake lamp: it is up whenever the car brakes. So far in that nobody sees it from the chase camera while the tail lies flat
    return [top, rim(0), rim(-1), back, front], [under], [lit]


def pane(by=0.0):
    """points round the window over the engine, by metres inside its edge"""
    a, b, r, m = WINDOW; a, b, r = a - by, b - by, r - by; t = np.linspace(0, np.pi / 2, 7); c = [(a - r + r * np.cos(w), b - r + r * np.sin(w)) for w in t] + [(x, b) for x in np.linspace(a - r, r - a, 9)[1:-1]]; c += [(-x, y) for x, y in c[:7]][::-1] + [(-a, y) for y in np.linspace(b - r, r - b, 17)[1:-1]]; c += [(-x, -y) for x, y in c]
    return [(x, y + m) for x, y in c]
def bead(way, r, segs=8):
    """a round seal along a closed line"""
    p = np.array(way); t = np.roll(p, -1, 0) - np.roll(p, 1, 0); t /= np.linalg.norm(t, axis=1, keepdims=True); R = []
    for q, d in zip(p, t): u = np.cross((0, 0, 1), d); u /= np.linalg.norm(u); w = np.cross(d, u); a = np.linspace(0, 2 * np.pi, segs, endpoint=False)[:, None]; R.append(q + r * (np.cos(a) * u + np.sin(a) * w))
    return rings([*R, R[0]])
def route(points, n):
    """n points on a soft line through these"""
    p = np.array(points, float); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; return np.stack([Curve(*zip(t, c))(np.linspace(0, t[-1], n)) for c in p.T], 1)
def boot(way, r, core, out=.024, into=.005, n=26):
    """a rubber collar where a pipe goes into the skin. It follows the skin: everywhere as much of it shows"""
    p = np.array(way); t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); u = np.cross((0, 0, 1), t); u /= np.linalg.norm(u, axis=1, keepdims=True); w = np.cross(t, u); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; R = [[] for _ in range(5)]
    for a in np.linspace(0, 2 * np.pi, n, endpoint=False):
        g = np.cos(a) * u + np.sin(a) * w; q = p + r * g; f = bare(np.abs(q[:, 0]), q[:, 1], q[:, 2]); i = int(np.flatnonzero((f[:-1] > 0) & (f[1:] <= 0))[-1]); at = s[i] + (s[i + 1] - s[i]) * f[i] / (f[i] - f[i + 1])
        for k, (h, lift) in enumerate(((-out, core - r), (-out, -.0015), (-out + .0015, 0), (into * .4, 0), (into, -.001))): R[k].append([np.interp(at + h, s, c) for c in (p + (r + lift) * g).T])
    return rings(R)
def flank_of(y, z):
    """half the width of the spine"""
    xs = np.linspace(.15, .40, 251); f = needle(xs, np.full(251, y), np.full(251, z)); return float(np.interp(0, f, xs))


def bits():
    P = {}; add = lambda k, *m: P.setdefault(k, []).extend(m); up = OPEN if os.environ.get('UP') else 0
    wheels(add, XW, YW, RT, TW, *RIMS)
    ring, turning = fan(*FAN, 13, .5); add('body/metal_dark', ring, lathe([(.020, .015), (.020, .265)], FAN[:3], 1, 16)); add('underbody/underbody', lathe([(.2395, -.020), (.2395, .2460), (.2330, .2555), (.0004, .2575)], FAN[:3], 1, 72)); add('fan/cage/gold', *turning); add('body/paint', lathe([(.2372, .030), (.2372, .004), (.2392, -.0065), (.2446, -.0135), (.2520, -.0160), (.2594, -.0135), (.2648, -.0065), (.2668, .004), (.2668, .034)], (0, -2.088, FAN[2]), 1, 72)); a, b, c = ducktail(up); add('spoiler/paint', *a); add('spoiler/accent', *b); add('spoiler/lamp_brake', *c)
    # turbos: a bright lip, and deep in the mouth the wheel that packs the air
    mx, my, mz = MOUTH_AT; lip = lathe([(.150 + .0135 * np.cos(t), .0135 * np.sin(t)) for t in np.linspace(0, 2 * np.pi, 15)], (mx, my - .006, mz), 1, 56); add('body/metal_bright/chrome', twin(lip)); _, w = fan(mx, my - .175, mz, .124, 11, .85); add('turbo_?/cage/gold', *map(twin, w)); add('body/metal_dark', twin(lathe([(.018, -.210), (.018, -.045)], (mx, my - .175, mz), 1, 14))); add('turbo_?/metal_bright/chrome', twin(lathe([(.0004, .082), (.012, .076), (.026, .052), (.036, .020), (.040, -.02)], (mx, my - .175, mz), 1, 28)))
    # the engine: ten cylinders in two rows under red covers, sunk into the spine
    zt = lambda y: float(TOPLINE(.112, y)) - .048; sec = [(.058 * np.sign(np.cos(t)) * abs(np.cos(t)) ** .55, .046 * np.sign(np.sin(t)) * abs(np.sin(t)) ** .55) for t in np.linspace(0, 2 * np.pi, 25)[:-1]]
    add('body/caliper/red', twin(rings([[(.112 + p * k, y, zt(y) - .040 + q * k) for p, q in sec] for y, k in [(-.655, .90), (-.668, 1.0), (-1.452, 1.0), (-1.465, .90)]], caps=True)))
    for k in range(5): y = -.735 - .163 * k; add('body/trim', twin(lathe([(.0185, -.012), (.0185, .012), (.012, .017), (.0004, .018)], (.112, y, zt(y) + .006), 2, 20))); add('body/metal_bright/chrome', twin(tube([(.166, y, zt(y) - .045), (.182, y, zt(y) - .040), (.190, y, zt(y) - .062), (.190, y, .70)], .0125, 10)))
    add('body/metal_dark', tube([(0, -.68, zt(-.70) - .030), (0, -.72, zt(-.72) - .022), (0, -1.40, zt(-1.40) - .022), (0, -1.44, zt(-1.42) - .030)], (.018, .034, .034, .018), 20)); add('body/cage/gold', *[twin(tube([(.010, y, zt(y) - .012), (.050, y, zt(y) + .004), (.082, y, zt(y) - .020)], .0135, 10)) for y in [-.735 - .163 * k for k in range(5)]])
    # the window over it lies in a rubber seal
    add('body/trim', bead([(x, y, TOPLINE(abs(x), y) - .004) for x, y in pane()], .0065))
    # what the turbos pack goes over the gap into the spine; where the pipe meets a skin it wears a rubber boot, and halfway a hose with two clamps
    air = route([(.590, -.340, .612), (.520, -.440, .640), (.405, -.566, .704), (.315, -.650, .752), (.215, -.715, .782)], 81); d = bare(*air.T); k = [int(i) for i in np.flatnonzero((d[1:] > 0) != (d[:-1] > 0))]; mid = (k[0] + k[-1]) // 2
    add('body/metal_bright/chrome', twin(tube(air[:77:4], .0440, 22))); add('body/trim', *[twin(tube(air[a:b], r, 22)) for a, b, r in ((k[0] - 5, k[0] + 7, .0520), (mid - 7, mid + 8, .0485))], twin(boot(air, .0510, .0438))); add('body/cage/gold', *[twin(tube(air[a:a + 2], .0508, 18)) for a in (mid - 5, mid + 4)])
    # every cylinder breathes out through the side of the spine; five pipes become one, and that runs under the bridge to the tail
    main = route([(.362, -.790, .512), (.352, -1.00, .508), (.338, -1.30, .510), (.336, -1.48, .522), (.346, -1.66, .558), (.364, -1.82, .606), (.375, -1.93, .628), (.375, -2.00, .628)], 27); q = np.linspace(0, 1, 27)
    add('body/metal_bright/chrome', twin(tube(main, .030 + .028 * q ** .8, 16)))
    for y in (-.735 - .163 * k for k in range(5)):
        x = flank_of(y, .626); add('body/metal_bright/chrome', twin(tube(route([(x - .060, y, .628), (x + .006, y, .626), (x + .046, y - .016, .604), (x + .068, y - .062, .552), (.350 + .016 * (y + 1), y - .130, .511)], 11), .0210, 12))); add('body/metal_dark', twin(lathe([(.020, .013), (.033, .013), (.035, .010), (.035, -.020)], (x, y, .626), 0, 20)))
    add('body/metal_bright/chrome', twin(lathe([(.046, -.16), (.060, -.16), (.062, -.150), (.062, .150), (.056, .170)], (.375, -2.060, .628), 1, 40))); add('body/trim', twin(lathe([(.0455, -.157), (.0440, -.05), (.0440, .05), (.0004, .05)], (.375, -2.060, .628), 1, 24)), twin(tube([(.375, -1.985, .680), (.375, -1.985, .760)], .0110, 8)))      # dark inside, and hung from the bridge
    # a second narrow blade above the first, with a slot between them: it bends up at its ends and runs out into the cowls
    xs = np.concatenate([np.linspace(-.715, -.50, 14), np.linspace(-.48, .48, 17), np.linspace(.50, .715, 14)]); rise = lambda x: max(0, (abs(x) - .50) / .215); add('bumper_F/accent', foil(xs, lambda x: .150 - .030 * rise(x), lambda x: (2.262 - .055 * (x / .7) ** 2 - .030 * rise(x), .268 + .050 * rise(x) ** 2.0, .20), .10, -.05))
    # two pillars hold the wing under the nose; arms go to the wheels
    add('body/trim', twin(rings([[(.075 + .010 * k + a, 2.36 + b - .10 * k, .185 + .225 * k) for a, b in ((.009, 0), (.004, .10), (-.004, .10), (-.009, 0), (-.004, -.10), (.004, -.10))] for k in np.linspace(0, 1, 6)])))
    for ya, za, yb, zb in ((1.62, .50, 1.47, .47), (1.12, .54, 1.37, .47), (1.62, .39, 1.45, .28), (1.10, .33, 1.38, .28)): add('body/trim', twin(rings([[(x, y + a, z + b) for a, b in ((.026, 0), (0, .006), (-.026, 0), (0, -.006))] for x, y, z in ((.12, ya, za), (.38, (ya + yb) / 2, (za + zb) / 2), (.64, yb, zb))])))
    # lamps: a blade of light in every slit, its middle the long beam, and a thin edge of amber
    def at(P, lift=0.0):
        a = np.radians(SLIT[4]); p = np.array([[SLIT[0] + t * np.sin(a) + u * np.cos(a), 2.50, SLIT[1] + t * np.cos(a) - u * np.sin(a)] for t, u in P])
        for _ in range(110): p[:, 1] -= np.clip(cover(p[:, 0], p[:, 1], p[:, 2]) - lift, -.02, .02)
        return p
    ts = lambda a, b, n: SLIT[2] * np.linspace(a, b, n)
    for key, a, b in (('lamp_head', -.90, -.34), ('lamp_drive', -.34, .34), ('lamp_head', .34, .90)): add('bumper_F/' + key, twin(rings([at([(t, k * float(slit(t, .0200))) for t in ts(a, b, 15)], h) for k, h in ((-1, -.001), (-.6, .0045), (0, .0065), (.6, .0045), (1, -.001))], closed=False)))
    for k in (-1, 1): add('bumper_F/lamp_indicator/amber', twin(tube(at([(t, k * float(slit(t, SLIT[3] - .003))) for t in ts(-.96, .96, 49)], .001), .0030, 6)))
    return P


def TOPLINE(x, y):
    """height of the spine at x"""
    zs = np.linspace(.55, 1.05, 501); f = needle(np.full(501, float(x)), np.full(501, float(y)), zs); i = np.where(f < 0)[0][-1]; return zs[i] + .001 * f[i] / (f[i] - f[i + 1])


PLAN = lambda part, x, y, z, n: (blend(x, y, z) > FACE(x, y, z) if x > .84 and y > .78 else n < .72) if part == 'bumper_F' else y > .62 and x < .42      # wing and cowls from above, but for their outer sides; the needle all round
SEWN = (('outer', 'paint'), ('brow', 'paint'))                                                # pieces that only the paint parts: no shut line between them
HALF, BARE, HIDE = 'bumper_F', True, ('body',)
UNDER = lambda part, x, y, z: 2 if part == 'bumper_F' and y > 1.95 and z < .28 else 1      # the blade of the wing is pale below too
PLAIN = lambda part, x, y, z: part == 'body' and y < -1.90 and x < .66      # below the ducktail
SHADE = dict(spoiler=.92, bumper_F=.45)                                     # no darker than this is the shade baked into a part: the ducktail lies flat in the model and stands up in the game, and the thin tips of the wing got black points
LID, SWING = (0, -.700, .930), 1.0                                          # the canopy turns about its back edge, like that of a jet; how far in the garage (radians)
FEWER = (CELL / .0095) ** 2                                                 # the net is fine enough for the edges of the wing; the panels keep as many triangles as with a coarser one
def PANELS(label, mid, lo, hi):
    """what becomes of a piece of the skin: node, material, options (../shell/body.py)"""
    if label == 'glass': return ('canopy', 'glass', dict(thin=.20 * FEWER, sink=.003, fold=0))
    if label == 'lamp': return ('bumper_F', 'trim', dict(thin=.3 * FEWER, sink=.005, fold=0))      # the head lamps sit on the cowls and hang with them when the wing has come loose
    if label == 'lampbed': return ('lamps', 'trim', dict(thin=.6 * FEWER, sink=.004, fold=0))
    if label == 'taillamp': return ('lamps', 'lamp_tail', dict(thin=.8 * FEWER, sink=.0015, fold=0))
    if label == 'brakelamp': return ('lamps', 'lamp_brake', dict(thin=.8 * FEWER, fold=0))
    if label == 'recess': return ('body', 'paint', dict(thin=.20 * FEWER, fold=0, plain=3))
    if label == 'brow': return ('body', 'paint', dict(thin=.45 * FEWER, fold=0))
    if label == 'dark' and lo[1] > .60: return ('bumper_F', 'underbody', dict(thin=.085 * FEWER, fold=0))      # the lining of the cowls comes loose with them
    if label == 'dark': return ('underbody', 'underbody', dict(thin=.09 * FEWER, fold=0))
    if lo[1] > .60: return ('bumper_F', 'paint', dict(thin=(.16 if label == 'outer' else .12) * FEWER))                 # the wing with both cowls
    if lo[2] > .66 and abs(mid[0]) < .1 and hi[1] < 1.2: return ('canopy', 'paint', dict(thin=.5 * FEWER))
    return ('body', 'paint', dict(thin=.105 * FEWER))


def PROXY(x, y, z):
    """for shadow and mirror image only: everything thin is thicker, nothing is hollow"""
    slim = lambda f, by: f(x, y, z) - by; f = join(join(needle(x, y, z), side(x, y, z), .06), nacelle(x, y, z), .06); return np.minimum(np.minimum(f, np.maximum(slim(deck, .045), y + 1.50)), np.minimum(slim(shell, .012), slim(wing, .040)))
W4 = ('FL', 'FR', 'RL', 'RR')
NODES = ['body', 'bumper_F', 'canopy', 'spoiler', 'fan', 'turbo_L', 'turbo_R', 'lamps', 'interior', 'wobble_chick', 'steering_wheel', 'hands', 'needle_rpm', 'needle_speed', *['wheel_' + t for t in W4], *['caliper_' + t for t in W4], 'underbody', 'crew_driver']
EXTRAS, SKIN = ('none',), ('body', 'canopy', 'spoiler', 'bumper_F')
def _four(**k): return {'%s_%s' % (n, t): v for n, v in k.items() for t in W4}
SHARE = {'_lod1': {**_four(wheel=5.7, caliper=.4), **dict(body=26, bumper_F=13, canopy=3, spoiler=1.6, fan=2.2, turbo_L=1.2, turbo_R=1.2, lamps=1.1, interior=8, wobble_chick=.8, steering_wheel=1.4, hands=.6, needle_rpm=.05, needle_speed=.05, underbody=6, crew_driver=4)},
         '_lod2': {**_four(wheel=4.4, caliper=.15), **dict(body=30, bumper_F=14, canopy=3, spoiler=1.4, fan=1.8, turbo_L=.8, turbo_R=.8, lamps=1.2, interior=4, wobble_chick=.4, steering_wheel=.8, hands=.15, needle_rpm=.05, needle_speed=.05, underbody=5, crew_driver=3.6)}}


if __name__ == '__main__': make(HERE, body, bits, 'up' if os.environ.get('UP') else 'shape')
