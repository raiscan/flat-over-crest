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
BOX = (-2.28, 2.68, 1.09, .10, 1.07); CELL = .0095
RIMS = (racing(10), racing(cover=True))

# ---- the needle: a long nose that stands free, the drop of glass, and a spine that runs out into the tail
needle = loft(-2.06, NOSE, 0, Curve((2.46, .055), (2.2, .105), (1.8, .155), (1.3, .205), (.8, .262), (.3, .318), (-.15, .335), (-.6, .302), (-1.1, .268), (-1.6, .245), (-2.06, .215)),
              Curve((2.46, .470), (2.2, .520), (1.8, .575), (1.3, .650), (.9, .755), (.55, .885), (.2, .985), (-.15, 1.025), (-.5, 1.010), (-.9, .962), (-1.35, .892), (-1.75, .826), (-2.06, .790)),
              Curve((2.46, .43), (1.3, .47), (.4, .54), (-.6, .58), (-2.06, .60)), Curve((2.46, .385), (2.0, .365), (1.5, .315), (1.0, .225), (.5, .140), (.2, FLOOR + .018), (-0.33, FLOOR + .018), (-0.87, FLOOR + .018), (-1.4, FLOOR + .018), (-2.06, .30)),
              nt=Curve((2.4, 2.1), (0, 2.2), (-.7, 2.6), (-1.5, 3.0), (-2, 3.2)), nb=2.6, cap=(.03, .30))
# ---- the flanks: closed over the back wheels; each begins as the mouth of a turbo
side = loft(-2.420, .560, Curve((.56, .490), (.2, .600), (-.15, .700), (-.5, .757), (-1.42, .793), (-1.9, .800), (-2.2, .800), (-2.42, .800)), Curve((.56, .06), (.2, .150), (-.15, .205), (-.5, .224), (-1.05, .226), (-1.42, .224), (-1.75, .200), (-2.0, .165), (-2.2, .135), (-2.42, .105)),
            Curve((.56, .58), (.2, .650), (-.2, .728), (-.7, .802), (-1.2, .848), (-1.55, .848), (-1.93, .806), (-2.2, .735), (-2.42, .66)), Curve((.56, .46), (0, .43), (-.6, .45), (-2.42, .56)), Curve((.56, .32), (.2, .16), (0, FLOOR + .014), (-0.54, FLOOR + .014), (-1.08, FLOOR + .014), (-1.62, FLOOR + .014), (-1.9, .18), (-2.2, .30), (-2.42, .40)), nt=2.9, nb=Curve((.5, 3), (-1.4, 4.5), (-2.2, 3)), cap=(.05, .60))      # thinner and thinner towards the end
END = ahead(lambda x, z: -2.200 + .030 * ((x - .80) / .15) ** 2 + .10 * (z - .5))      # the back faces of the flanks: nearly flat, leaning a little
MOUTH_AT = (.450, .700, .548)                                                # middle of the mouth of a turbo: x, y, z
nacelle = loft(-1.00, MOUTH_AT[1], Curve((.70, .450), (.45, .458), (.1, .492), (-.3, .560), (-1.0, .690)), Curve((.70, .152), (.5, .170), (.1, .188), (-.4, .170), (-1.0, .080)), Curve((.70, .700), (.5, .720), (.1, .750), (-.4, .778), (-1.0, .790)),
               Curve((.70, .548), (0, .540), (-1.0, .62)), Curve((.70, .396), (.5, .376), (.1, .345), (-.4, .36), (-1.0, .50)), nt=2, nb=2, cap=(.50, .020))
slab = loft(-1.75, .90, 0, Curve((.9, .28), (.4, .56), (0, .72), (-.25, .66), (-.55, .33), (-.8, .262), (-1.75, .262)), .180, .158, FLOOR + .010, nt=8, nb=8, cap=(.1, .3))
deck = loft(-2.05, -1.600, 0, .735, Curve((-1.6, .806), (-1.8, .816), (-2.05, .800)), Curve((-1.6, .778), (-2.05, .768)), Curve((-1.6, .752), (-1.8, .735), (-2.05, .728)), nt=8, nb=8, cap=(.01, .22))      # a bridge from flank to flank carries the ducktail; ahead of it one looks down between spine and flank onto the road
FAN = (0, -2.060, .418, .225)                                               # x, y, z, radius of what turns
_pod = loft(-2.400, -1.25, 0, Curve((-1.25, .20), (-1.6, .262), (-2.09, .264), (-2.4, .264)), Curve((-1.25, .62), (-1.6, .680), (-2.09, .682), (-2.4, .682)), .418, .154, nt=2, nb=2, cap=(.012, .40))
def pod(x, y, z): return meet(_pod(x, y, z), -2.088 - y, .010)      # a round housing, cut off straight behind the fan
# ---- in front one line from the nose to the wheels: a low wing that sweeps up at its ends and becomes the cowl over each wheel. The cowls stand still and are open on both sides, so that the wheels can turn in them
_crest = Curve((2.46, .178), (2.34, .222), (2.18, .322), (2.0, .486), (1.82, .672), (1.64, .794), (1.42, .840), (1.17, .782), (1.0, .670), (.80, .492))
shell = loft(.790, 2.460, XW, Curve((2.46, .110), (2.3, .155), (2.0, .188), (1.42, .205), (1.05, .150), (.79, .035)), _crest, Curve((2.46, .172), (2.3, .185), (1.9, .320), (1.42, .420), (1.05, .470), (.79, .474)), Curve((2.46, .166), (2.3, .158), (2.0, .150), (1.42, .150), (1.15, .230), (1.0, .360), (.79, .456)),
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


# ---- the ducktail: it closes the back of the car across its whole width. HINGE: y, z; it falls gently to its edge and curls up there
HINGE, CHORD, FALL, OPEN = (-1.930, .8120), .400, .120, .80                 # how steeply it lies; how far it turns up (radians)
def edge(x): return CHORD - .085 * np.abs(x / .97) ** 2.2                    # its length at x
_seat = {}
def crown(x):
    """how much higher or lower than HINGE the body is at x where the ducktail begins: so its front edge lies flush, and it carries on the line of the body"""
    if not _seat:
        xs, zs = np.linspace(0, 1, 101), np.linspace(.55, .90, 701); top = []
        for a in xs: f = bare(np.full(701, a), np.full(701, HINGE[0]), zs); k = np.where(f < 0)[0]; top.append(zs[k[-1]] if len(k) else np.nan)
        top = np.array(top); ok = np.isfinite(top); top = np.interp(xs, xs[ok], top[ok]); g = np.exp(-(np.arange(-6, 7) / 3.0) ** 2); _seat['z'] = np.convolve(np.pad(top, 6, mode='edge'), g / g.sum(), 'valid') - HINGE[1]; _seat['x'] = xs
    return np.interp(np.abs(x), _seat['x'], _seat['z'])
def RECESS(x, y, z): return true(lambda x, y, z: np.maximum(y - HINGE[0] - .004, HINGE[1] + FALL * (y - HINGE[0]) + crown(x) - .031 - z))(x, y, z)      # what makes room for it


def bare(x, y, z):                                                            # the body before anything is taken out of it
    f = join(needle(x, y, z), slab(x, y, z), .10); f = join(f, join(meet(side(x, y, z), END(x, y, z), .030), nacelle(x, y, z), .16), .07); f = join(f, deck(x, y, z), .11); f = join(f, pod(x, y, z), .05)
    return f


def whole(x, y, z):
    f = bare(x, y, z)
    for room, k in ((BORE, .016), (ENGINE, .018), (RECESS, .008), (DRUM, .012)): f = carve(f, room(x, y, z), k)
    return f


def BORE(x, y, z): return np.maximum(np.hypot(x - MOUTH_AT[0], z - MOUTH_AT[2]) - .132, .330 - y)      # the ram air goes in here
def ENGINE(x, y, z): return box(x, y + 1.060, z - .860, .186, .430, .200, .045)      # one long window in the spine, over both rows of cylinders
def DRUM(x, y, z): return np.maximum(np.hypot(x, z - FAN[2]) - FAN[3] - .014, y + 1.80)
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
    b = Body(F, BOX, h); [b.mark('paint', g, lambda x, y, z: (y > .80) & (x > .84) & (z > .14)) for g in (lambda x, y, z: fold(y) - z, lambda x, y, z: blend(x, y, z) - FACE(x, y, z))]      # nothing but cuts, along the crease of the cowls and where their outer side begins: the grid alone would leave teeth there
    b.mark('glass', lambda x, y, z: poly(y, z, DROP), lambda x, y, z: (z > .66) & (x < .345) & (y < 1.14) & (y > -.76)); b.mark('lamp', eye, lambda x, y, z: (y > 1.60) & (x > .70) & (z > .32) & (z < .78))
    b.mark('dark', lambda x, y, z: np.minimum(np.minimum(np.minimum(BORE(x, y, z), ENGINE(x, y, z)), np.minimum(DRUM(x, y, z), REAR_WELL(x, y, z))), FRONT_WELL(x, y, z)) - .0045); b.mark('dark', lambda x, y, z: z - .172, lambda x, y, z: (z < .25) & (y < .9))
    b.mark('recess', lambda x, y, z: RECESS(x, y, z) - .0008, lambda x, y, z: (y < -1.90) & (z > .70)); [b.mark(n, lambda x, y, z, r=r: strip(x, z, r), lambda x, y, z: (y < -2.05) & (x > .62) & (z > .24) & (z < .76)) for n, r in (('lampbed', .0245), ('taillamp', .0155), ('brakelamp', .0090))]
    L = b.line; L(lambda x, y, z: poly(y, z, [(1.110, .679)] + [(y, float(_sill(y)) - .021) for y in np.linspace(1.06, -.56, 24)] + [(-.645, .874), (-.692, .912), (-.708, .965), (-.52, 1.12), (1.11, 1.12)]), lambda x, y, z: (z > .64) & (x < .36) & (y < 1.2) & (y > -.80) & (z < 1.0))      # the canopy
    L(lambda x, y, z: y - 1.36 + .22 * (x / .2) ** 2, lambda x, y, z: (x < .24) & (y > 1.0) & (y < 1.5) & (z > .30)); L(lambda x, y, z: y + .50 + .35 * (z - .5), lambda x, y, z: (x > .60) & (y < -.2) & (y > -.8) & (z > .18))
    return b.done()


# ------------------------------------------------------------------ what is bolted on
def turnback(U, k, i, up): j = int(k); p = np.array(U[j][i]); p = p + (np.array(U[j + 1][i]) - p) * (k - j); return p + .0022 * np.array([0, -np.sin(up), -np.cos(up)])      # a point just off the underside
def ducktail(up):
    """the blade, lying in its recess or turned up about its front edge; its underside has a colour of its own"""
    T, U = [], []
    for k in np.concatenate([np.linspace(0, .80, 11), np.linspace(.84, 1, 7)]):
        wide = .964 - .062 * k ** 2 - .070 * max(0, (k - .70) / .30) ** 2.6; t, u = [], []      # its outline runs in with that of the flanks and is round at the corners
        for x in np.linspace(-1, 1, 65) * wide:
            d = k * edge(x); h = .055 * max(0, (k - .50) / .50) ** 2; thick = .029 * (1 - .70 * k); c, w = np.cos(up), np.sin(up); turn = lambda a, b: (x, HINGE[0] - .003 + a * c + b * w, HINGE[1] + crown(x) - a * w + b * c); t.append(turn(-d, h - FALL * d)); u.append(turn(-d, h - FALL * d - thick))
        T.append(t); U.append(u)
    top, under = rings(T[::-1], closed=False), rings(U, closed=False); rim = lambda i: rings([[r[i] for r in T], [r[i] for r in U]], closed=False); back = rings([T[-1], U[-1]], closed=False); front = rings([T[0], U[0]], closed=False)
    lit = rings([[turnback(U, k, i, up) for i in range(6, 59)] for k in (9, 9.4)], closed=False)      # across it a narrow brake lamp: it is up whenever the car brakes. So far in that nobody sees it from the chase camera while the tail lies flat
    return [top, rim(0), rim(-1), back, front], [under], [lit]


def bits():
    P = {}; add = lambda k, *m: P.setdefault(k, []).extend(m); up = OPEN if os.environ.get('UP') else 0
    wheels(add, XW, YW, RT, TW, *RIMS)
    ring, turning = fan(*FAN, 13, .5); add('body/metal_dark', ring); add('fan/cage/gold', *turning); a, b, c = ducktail(up); add('spoiler/paint', *a); add('spoiler/accent', *b); add('spoiler/lamp_brake', *c)
    # turbos: a bright lip, and deep in the mouth the wheel that packs the air
    mx, my, mz = MOUTH_AT; lip = lathe([(.150 + .0135 * np.cos(t), .0135 * np.sin(t)) for t in np.linspace(0, 2 * np.pi, 15)], (mx, my - .006, mz), 1, 56); add('body/metal_bright/chrome', twin(lip)); _, w = fan(mx, my - .175, mz, .124, 11, .85); add('turbo_?/cage/gold', *map(twin, w)); add('turbo_?/metal_bright/chrome', twin(lathe([(.0004, .082), (.012, .076), (.026, .052), (.036, .020), (.040, -.02)], (mx, my - .175, mz), 1, 28)))
    # the engine: ten cylinders in two rows under red covers, sunk into the spine
    zt = lambda y: float(TOPLINE(.112, y)) - .048; sec = [(.058 * np.sign(np.cos(t)) * abs(np.cos(t)) ** .55, .046 * np.sign(np.sin(t)) * abs(np.sin(t)) ** .55) for t in np.linspace(0, 2 * np.pi, 25)[:-1]]
    add('body/caliper/red', twin(rings([[(.112 + p * k, y, zt(y) - .040 + q * k) for p, q in sec] for y, k in [(-.655, .90), (-.668, 1.0), (-1.452, 1.0), (-1.465, .90)]], caps=True)))
    for k in range(5): y = -.735 - .163 * k; add('body/trim', twin(lathe([(.0185, -.012), (.0185, .012), (.012, .017), (.0004, .018)], (.112, y, zt(y) + .006), 2, 20))); add('body/metal_bright/chrome', twin(tube([(.166, y, zt(y) - .045), (.182, y, zt(y) - .040), (.190, y, zt(y) - .062), (.190, y, .70)], .0125, 10)))
    add('body/metal_dark', tube([(0, -.68, zt(-.70) - .030), (0, -.72, zt(-.72) - .022), (0, -1.40, zt(-1.40) - .022), (0, -1.44, zt(-1.42) - .030)], (.018, .034, .034, .018), 20)); add('body/cage/gold', *[twin(tube([(.010, y, zt(y) - .012), (.050, y, zt(y) + .004), (.082, y, zt(y) - .020)], .0135, 10)) for y in [-.735 - .163 * k for k in range(5)]])
    # pipes under the ducktail
    add('body/metal_bright/chrome', twin(lathe([(.046, -.16), (.060, -.16), (.062, -.150), (.062, .16)], (.375, -2.060, .628), 1, 40)))
    # a second narrow blade above the first, with a slot between them: it bends up at its ends and runs out into the cowls
    xs = np.concatenate([np.linspace(-.715, -.50, 14), np.linspace(-.48, .48, 17), np.linspace(.50, .715, 14)]); rise = lambda x: max(0, (abs(x) - .50) / .215); add('bumper_F/accent', foil(xs, lambda x: .150 - .030 * rise(x), lambda x: (2.262 - .055 * (x / .7) ** 2 - .030 * rise(x), .268 + .125 * rise(x) ** 2.0, .20), .10, -.05))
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
    zs = np.linspace(.55, 1.05, 501); f = needle(np.full(501, float(x)), np.full(501, float(y)), zs); return zs[np.where(f < 0)[0][-1]]


PLAN = lambda part, x, y, z, n: n < .72 if part == 'bumper_F' else y > .62 and x < .42      # wing and cowls from above, but for their outer sides; the needle all round
HALF, BARE, HIDE = 'bumper_F', True, ('body',)
UNDER = lambda part, x, y, z: 2 if part == 'bumper_F' and y > 1.95 and z < .28 else 1      # the blade of the wing is pale below too
PLAIN = lambda part, x, y, z: part == 'body' and y < -1.90 and x < .66      # below the ducktail
SHADE = dict(spoiler=.92, bumper_F=.45)                                     # no darker than this is the shade baked into a part: the ducktail lies flat in the model and stands up in the game, and the thin tips of the wing got black points
LID, SWING = (0, -.700, .930), 1.0                                          # the canopy turns about its back edge, like that of a jet; how far in the garage (radians)
def PANELS(label, mid, lo, hi):
    """what becomes of a piece of the skin: node, material, options (../shell/body.py)"""
    if label == 'glass': return ('canopy', 'glass', dict(thin=.20, sink=.003, fold=0))
    if label == 'lamp': return ('bumper_F', 'trim', dict(thin=.3, sink=.005, fold=0))      # the head lamps sit on the cowls and hang with them when the wing has come loose
    if label == 'lampbed': return ('lamps', 'trim', dict(thin=.6, sink=.004, fold=0))
    if label == 'taillamp': return ('lamps', 'lamp_tail', dict(thin=.8, sink=.0015, fold=0))
    if label == 'brakelamp': return ('lamps', 'lamp_brake', dict(thin=.8, fold=0))
    if label == 'recess': return ('body', 'paint', dict(thin=.20, fold=0, plain=3))
    if label == 'dark' and lo[1] > .60: return ('bumper_F', 'underbody', dict(thin=.085, fold=0))      # the lining of the cowls comes loose with them
    if label == 'dark': return ('underbody', 'underbody', dict(thin=.09, fold=0))
    if lo[1] > .60: return ('bumper_F', 'paint', dict(thin=.12))                 # the wing with both cowls
    if lo[2] > .66 and abs(mid[0]) < .1 and hi[1] < 1.2: return ('canopy', 'paint', dict(thin=.5))
    return ('body', 'paint', dict(thin=.105))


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
