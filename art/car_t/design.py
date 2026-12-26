"""The shape of the Peregrine: a needle with the driver in it, a wheel in a shell of its own at each corner in front, and long flanks behind that carry two forward-looking turbos, a ten-cylinder engine
sunk into the spine, a round fan low in the tail and a ducktail across the whole width. Chosen from three ideas (ideas.py). Metres; x right, y nose, z up, origin on the ground in the middle of the
wheelbase. python3 design.py [cell size] writes work/shape.npz, with UP=1 in the environment the ducktail stands up and it is work/up.npz."""
import os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'shell'))
from skin import *

NAME = 'peregrine'
YW, RT, TW, XW = 1.420, 0.350, 0.300, 0.820                                 # wheels: +- place along the car, radius, width of the tyre, middle of the tyre
RA, RF = RT + 0.060, RT + 0.036                                             # opening round them; in front the shell turns and jumps with its wheel and may sit closer
FLOOR = 0.120
NOSE, TAIL = 2.460, -2.330
BOX = (-2.28, 2.52, 1.06, .10, 1.07); CELL = .0095
SPOKES = (7, .75)

# ---- the needle: a long nose that stands free, the drop of glass, and a spine that runs out into the tail
needle = loft(-2.06, NOSE, 0, Curve((2.46, .055), (2.2, .105), (1.8, .155), (1.3, .205), (.8, .262), (.3, .318), (-.15, .335), (-.6, .302), (-1.1, .268), (-1.6, .245), (-2.06, .215)),
              Curve((2.46, .470), (2.2, .520), (1.8, .575), (1.3, .650), (.9, .755), (.55, .885), (.2, .985), (-.15, 1.025), (-.5, 1.010), (-.9, .962), (-1.35, .892), (-1.75, .826), (-2.06, .790)),
              Curve((2.46, .43), (1.3, .47), (.4, .54), (-.6, .58), (-2.06, .60)), Curve((2.46, .385), (2.0, .365), (1.5, .315), (1.0, .225), (.5, .140), (.2, FLOOR), (-1.4, FLOOR), (-2.06, .30)),
              nt=Curve((2.4, 2.1), (0, 2.2), (-.7, 2.6), (-1.5, 3.0), (-2, 3.2)), nb=2.6, cap=(.03, .30))
# ---- the flanks: closed over the back wheels; each begins as the mouth of a turbo
side = loft(-2.200, .500, Curve((.5, .60), (.2, .680), (-.4, .755), (-1.42, .775), (-2.2, .765)), Curve((.5, .07), (.2, .160), (-.4, .225), (-1.42, .245), (-1.9, .228), (-2.2, .195)),
            Curve((.5, .47), (.2, .600), (-.2, .710), (-.7, .800), (-1.2, .850), (-1.55, .852), (-1.95, .812), (-2.2, .775)), Curve((.5, .36), (-.6, .45), (-2.2, .55)), Curve((.5, .20), (.1, FLOOR), (-1.7, FLOOR), (-2.2, .20)), nt=2.9, nb=4, cap=(.05, .50))
MOUTH_AT = (.475, .720, .500)                                                # middle of the mouth of a turbo: x, y, z
nacelle = loft(-1.10, MOUTH_AT[1], Curve((.72, .475), (.2, .492), (-.4, .530), (-1.1, .580)), Curve((.72, .152), (.55, .172), (.1, .192), (-.5, .180), (-1.1, .090)), Curve((.72, .652), (.55, .674), (.1, .706), (-.5, .745), (-1.1, .760)),
               Curve((.72, .500), (0, .505), (-1.1, .60)), Curve((.72, .348), (.55, .328), (.1, .305), (-.5, .33), (-1.1, .50)), nt=2, nb=2, cap=(.50, .020))
slab = loft(-1.75, .90, 0, Curve((.9, .28), (.4, .56), (0, .72), (-1.75, .74)), .170, .145, FLOOR, nt=8, nb=8, cap=(.1, .3))
deck = loft(-2.05, -.90, 0, Curve((-.9, .40), (-1.3, .70), (-2.05, .80)), Curve((-.9, .73), (-1.3, .800), (-1.6, .822), (-2.05, .800)), Curve((-.9, .70), (-1.5, .745), (-2.05, .735)), Curve((-.9, .67), (-1.5, .700), (-2.05, .690)), nt=6, nb=6, cap=(.01, .30))      # joins the flanks over the open tail
FAN = (0, -2.060, .418, .225)                                               # x, y, z, radius of what turns
pod = loft(-2.090, -1.25, 0, Curve((-1.25, .20), (-1.6, .262), (-2.09, .264)), Curve((-1.25, .62), (-1.6, .680), (-2.09, .682)), .418, .154, nt=2, nb=2, cap=(.012, .40))
# ---- in front every wheel wears a shell that steers with it
shell = loft(.885, 2.045, XW, Curve((2.045, .10), (1.85, .172), (1.42, .200), (1.05, .172), (.885, .09)), Curve((2.045, .40), (1.87, .630), (1.66, .756), (1.42, .794), (1.17, .758), (1.0, .67), (.885, .54)), Curve((2.045, .28), (1.42, .42), (.885, .42)), Curve((2.045, .17), (1.42, .15), (.885, .30)), nt=2.7, nb=4, cap=(.22, .20))

# ---- the ducktail: it closes the back of the car across its whole width. HINGE: y, z; it falls gently to its edge and curls up there
HINGE, CHORD, FALL, OPEN = (-1.950, .8080), .380, .115, .80                 # how steeply it lies; how far it turns up (radians)
def edge(x): return CHORD - .075 * (np.abs(x) / .98) ** 2.4                 # its length at x
def crown(x): return -.030 * (np.abs(x) / .98) ** 3                         # it bends down a little to the sides
def RECESS(x, y, z): return true(lambda x, y, z: np.maximum(y - HINGE[0] - .004, HINGE[1] + FALL * (y - HINGE[0]) + crown(x) - .034 - z))(x, y, z)      # what makes room for it


def whole(x, y, z):
    f = join(needle(x, y, z), slab(x, y, z), .10); f = join(f, join(side(x, y, z), nacelle(x, y, z), .11), .07); f = join(f, deck(x, y, z), .07); f = join(f, pod(x, y, z), .05)
    for room, k in ((BORE, .016), (ENGINE, .018), (RECESS, .008), (DRUM, .012)): f = carve(f, room(x, y, z), k)
    return f


def BORE(x, y, z): return np.maximum(np.hypot(x - MOUTH_AT[0], z - MOUTH_AT[2]) - .132, .330 - y)      # the ram air goes in here
def ENGINE(x, y, z): return box(x - .112, y + 1.060, z - .860, .080, .430, .200, .030)      # two long openings in the spine, one over each row of cylinders
def DRUM(x, y, z): return np.maximum(np.hypot(x, z - FAN[2]) - FAN[3] - .014, y + 1.80)
def REAR_WELL(x, y, z): return np.maximum(np.hypot(y + YW, z - RT) - RA, .636 - x)
def FRONT_WELL(x, y, z): return np.maximum(np.hypot(y - YW, z - RT) - RF, .645 - x)
def cover(x, y, z): return carve(shell(x, y, z), FRONT_WELL(x, y, z), .014)
def F(x, y, z): return np.minimum(carve(whole(x, y, z), REAR_WELL(x, y, z), .018), cover(x, y, z))


# ------------------------------------------------------------------ what is cut into the skin
DROP = [(1.080, .700), (.70, .735), (.20, .772), (-.32, .822), (-.60, .872), (-.70, .930), (-.52, 1.10), (1.1, 1.10)]
EYE = (.858, .520, .098, .038, .62)                                          # front lamp: x, z, half axes, tilt
def eye(x, y, z): c, s = np.cos(EYE[4]), np.sin(EYE[4]); return (np.sqrt(((c * (x - EYE[0]) - s * (z - EYE[1])) / EYE[2]) ** 2 + ((s * (x - EYE[0]) + c * (z - EYE[1])) / EYE[3]) ** 2) - 1) * EYE[3]


def body(h):
    b = Body(F, BOX, h); b.mark('glass', lambda x, y, z: poly(y, z, DROP, .045), lambda x, y, z: (z > .66) & (x < .345) & (y < 1.14) & (y > -.76)); b.mark('lamp', eye, lambda x, y, z: (y > 1.70) & (x > .70) & (z > .38))
    b.mark('dark', lambda x, y, z: np.minimum(np.minimum(np.minimum(BORE(x, y, z), ENGINE(x, y, z)), np.minimum(DRUM(x, y, z), REAR_WELL(x, y, z))), FRONT_WELL(x, y, z)) - .0045); b.mark('dark', lambda x, y, z: z - .172, lambda x, y, z: (z < .25) & (y < .9))
    b.mark('recess', lambda x, y, z: RECESS(x, y, z) - .004, lambda x, y, z: (y < -1.90) & (z > .70)); b.mark('taillamp', lambda x, y, z: np.abs(x - .800 - .10 * (z - .30)) - .0125, lambda x, y, z: (y < -2.10) & (x > .70) & (z > .26) & (z < .66))
    L = b.line; L(lambda x, y, z: poly(y, z, [(p + .030 * (p > 0) - .030 * (p < 0), q - .020) for p, q in DROP], .06), lambda x, y, z: (z > .64) & (x < .36) & (y < 1.2) & (y > -.80) & (z < 1.0))      # the canopy
    L(lambda x, y, z: y - 1.36 + .22 * (x / .2) ** 2, lambda x, y, z: (x < .24) & (y > 1.0) & (y < 1.5) & (z > .30)); L(lambda x, y, z: y + .50 + .35 * (z - .5), lambda x, y, z: (x > .60) & (y < -.2) & (y > -.8) & (z > .18))
    return b.done()


# ------------------------------------------------------------------ what is bolted on
def ducktail(up):
    """the blade, lying in its recess or turned up about its front edge; its underside has a colour of its own"""
    xs = np.linspace(-.985, .985, 61); T, U = [], []
    for s in np.concatenate([np.linspace(0, .80, 9), np.linspace(.86, 1, 5)]):
        t, u = [], []
        for x in xs:
            corner = 1 - .16 * max(0, (abs(x) - .90) / .085) ** 2.5; d = s * edge(x) * corner; h = .022 * max(0, (s - .72) / .28) ** 2; thick = .028 * (1 - .72 * s); q = (-d, -FALL * d + h); c, w = np.cos(up), np.sin(up); turn = lambda a, b: (x, HINGE[0] - .004 + a * c + b * w, HINGE[1] + crown(x) - a * w + b * c); t.append(turn(*q)); u.append(turn(q[0], q[1] - thick))
        T.append(t); U.append(u)
    top, under = rings(T, closed=False), rings(U, closed=False); rim = lambda i: rings([[r[i] for r in T], [r[i] for r in U]], closed=False); back = rings([T[-1], U[-1]], closed=False); front = rings([T[0], U[0]], closed=False)
    return [top, rim(0), rim(-1), back, front], [under]


def bits():
    P = {}; add = lambda k, *m: P.setdefault(k, []).extend(m); up = OPEN if os.environ.get('UP') else 0
    for sy in (1, -1): t, r, d = wheel(XW, sy * YW, RT, TW, *SPOKES); add('wheel/tyre', twin(t)); add('wheel/rim', *map(twin, r)); add('wheel/disc', twin(d))
    ring, turning = fan(*FAN, 13, .5); add('body/metal_dark', ring); add('fan/cage/gold', *turning); a, b = ducktail(up); add('spoiler/paint', *a); add('spoiler/accent', *b)
    # turbos: a bright lip, and deep in the mouth the wheel that packs the air
    mx, my, mz = MOUTH_AT; lip = lathe([(.150 + .0135 * np.cos(t), .0135 * np.sin(t)) for t in np.linspace(0, 2 * np.pi, 15)], (mx, my - .006, mz), 1, 56); add('body/metal_bright/chrome', twin(lip)); _, w = fan(mx, my - .175, mz, .124, 11, .85); add('turbo_?/cage/gold', *map(twin, w)); add('turbo_?/metal_bright/chrome', twin(lathe([(.0004, .082), (.012, .076), (.026, .052), (.036, .020), (.040, -.02)], (mx, my - .175, mz), 1, 28)))
    # the engine: ten cylinders in two rows under red covers, sunk into the spine
    zt = lambda y: .806 - .10 * (-y - .65) * .55; sec = [(.058 * np.sign(np.cos(t)) * abs(np.cos(t)) ** .55, .046 * np.sign(np.sin(t)) * abs(np.sin(t)) ** .55) for t in np.linspace(0, 2 * np.pi, 25)[:-1]]
    add('body/caliper/red', twin(rings([[(.112 + p * k, y, zt(y) - .040 + q * k) for p, q in sec] for y, k in [(-.655, .90), (-.668, 1.0), (-1.452, 1.0), (-1.465, .90)]], caps=True)))
    for k in range(5): y = -.735 - .163 * k; add('body/trim', twin(lathe([(.0185, -.012), (.0185, .012), (.012, .017), (.0004, .018)], (.112, y, zt(y) + .006), 2, 20))); add('body/metal_bright/chrome', twin(tube([(.166, y, zt(y) - .045), (.182, y, zt(y) - .040), (.190, y, zt(y) - .062), (.190, y, .70)], .0125, 10)))
    for y in (-.655 - .163 * .5 - .163 * 1, -.655 - .163 * 2.5 - .02, -.655 - .163 * 4): add('body/paint', twin(rings([[(x, y - .10 * (x - .03) + d, float(TOPLINE(x, y)) + h) for d, h in ((.014, -.002), (.011, .003), (-.011, .003), (-.014, -.002), (-.011, -.014), (.011, -.014))] for x in np.linspace(.020, .200, 9)])))      # ribs across the openings
    # pipes under the ducktail
    add('body/metal_bright/chrome', twin(lathe([(.046, -.16), (.060, -.16), (.062, -.150), (.062, .16)], (.375, -2.060, .628), 1, 40)))
    # the front wing hangs under the nose on two pillars; arms hold the shells
    add('wing_front/trim', foil(np.linspace(-1.00, 1.00, 49), lambda x: .40 - .12 * (abs(x) / 1.0) ** 2, lambda x: (2.600 - .26 * (abs(x) / 1.0) ** 1.7, .168 + .030 * (abs(x) / 1.0) ** 3, .05), .09)); add('wing_front/trim', twin(rings([[(.075 + .012 * k + a, 2.36 + b - .12 * k, .165 + .245 * k) for a, b in ((.009, 0), (.004, .10), (-.004, .10), (-.009, 0), (-.004, -.10), (.004, -.10))] for k in np.linspace(0, 1, 6)])))
    for ya, za, yb, zb in ((1.62, .50, 1.47, .47), (1.12, .54, 1.37, .47), (1.62, .39, 1.45, .28), (1.10, .33, 1.38, .28)): add('body/trim', twin(rings([[(x, y + a, z + b) for a, b in ((.026, 0), (0, .006), (-.026, 0), (0, -.006))] for x, y, z in ((.12, ya, za), (.40, (ya + yb) / 2, (za + zb) / 2), (.68, yb, zb))])))
    # lamps: two lenses in each eye
    c, s = np.cos(EYE[4]), np.sin(EYE[4])
    for u, r in ((-.036, .0265), (.026, .0235)):
        p = np.array([[EYE[0] + c * u, 2.0, EYE[1] - s * u]])
        for _ in range(90): p[:, 1] -= np.clip(F(p[:, 0], p[:, 1], p[:, 2]), -.02, .02)
        n = grad(F, p)[0]; add('lamps/' + ('lamp_head' if u < 0 else 'lamp_drive'), twin(aim(lathe([(max(1e-4, r * np.sin(q)), -.003 + .013 * np.cos(q)) for q in np.linspace(0, np.pi / 2, 9)], (0, 0, 0), 2, 32), n, p[0])))
    return P


def TOPLINE(x, y):
    """height of the spine at x"""
    zs = np.linspace(.55, 1.05, 501); f = needle(np.full(501, float(x)), np.full(501, float(y)), zs); return zs[np.where(f < 0)[0][-1]]


if __name__ == '__main__': make(HERE, body, bits, 'up' if os.environ.get('UP') else 'shape')
