"""The shape of the Midge: a tiny car for one, a drop of a cockpit between two long pontoons with air running through the channels between them, and an open tail with two fans.
Metres; x right, y nose, z up, origin on the ground in the middle of the wheelbase. python3 design.py [cell size] writes work/shape.npz, which ../shell/clay.py shows."""
import os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'shell'))
from skin import *

NAME = 'midge'
YW, RT, TW, XW = 1.000, 0.330, 0.250, 0.640                                 # wheels: +- place along the car, radius, width of the tyre, middle of the tyre
RA = RT + 0.060                                                             # opening round them
FLOOR = 0.115                                                               # hard floor, a hand above the road; the brushes hang down to BRUSH
BRUSH = 0.050
NOSE, TAIL = 1.690, -1.500                                                  # the body; sting in front and wing behind reach farther
ZW, WIDE, LOW, HIGH, BACK = RT, .800, .100, 1.235, -1.800                    # height of the axles; half the width, foot, top and hindmost end of what is painted

# ---- the pontoon: wing over the front wheel, a waist, wing over the back wheel
out = Curve((1.75, .700), (1.55, .762), (1.25, .790), (1.0, .792), (.70, .782), (.35, .762), (0, .752), (-.35, .758), (-.70, .782), (-1.0, .795), (-1.3, .792), (-1.6, .770))
wide = Curve((1.75, .100), (1.55, .160), (1.25, .188), (1.0, .192), (.70, .176), (.35, .146), (0, .132), (-.35, .142), (-.70, .182), (-1.0, .208), (-1.3, .208), (-1.6, .190))
crest = Curve((1.75, .300), (1.62, .440), (1.45, .598), (1.25, .730), (1.05, .793), (.88, .797), (.65, .756), (.40, .714), (.10, .694), (-.20, .692), (-.45, .716), (-.70, .778), (-.95, .824), (-1.15, .826), (-1.40, .784), (-1.65, .715))
pontoon = loft(-1.70, NOSE + .035, lambda y: out(y) - wide(y), wide, crest, Curve((1.7, .30), (1.4, .42), (1.0, .50), (0, .42), (-1, .52), (-1.6, .52)), Curve((1.7, .20), (1.45, .13), (1.2, FLOOR + .012), (0.72, FLOOR + .012), (0.24, FLOOR + .012), (-0.24, FLOOR + .012), (-0.72, FLOOR + .012), (-1.2, FLOOR + .012), (-1.6, .13)), nt=Curve((1.7, 2.3), (1.3, 2.9), (1, 3.3), (.4, 3.0), (0, 2.9), (-1, 3.3), (-1.6, 3.2)), nb=4.0, cap=(.05, .16))
# ---- the middle: a flat nose between the wings that turns into a slim keel
deck = Curve((1.7, .325), (1.50, .425), (1.25, .560), (1.0, .634), (.75, .658), (.45, .670), (.20, .680), (-.5, .690), (-1.0, .715), (-1.6, .705))
keel = loft(-1.62, NOSE, 0, Curve((1.7, .400), (1.5, .480), (1.3, .500), (1.1, .480), (.80, .450), (.50, .415), (.20, .375), (-.2, .345), (-.6, .320), (-1.0, .270), (-1.6, .180)), deck,
            Curve((1.7, .24), (1.2, .30), (0, .34), (-1.6, .42)), Curve((1.7, .190), (1.45, .135), (1.2, FLOOR), (0.73, FLOOR), (0.27, FLOOR), (-0.2, FLOOR), (-0.67, FLOOR), (-1.13, FLOOR), (-1.6, FLOOR)), nt=Curve((1.7, 4.5), (1.0, 4.2), (.4, 3.4), (-1.6, 2.6)), nb=5, cap=(.05, .16))
slab = loft(-1.15, 1.20, 0, .735, Curve((1.2, .240), (.6, .245), (-.4, .250), (-1.15, .300)), .175, FLOOR, nt=9, nb=9, cap=(.10, .10))
# ---- the cockpit: a small helmet, its highest point far back, running out in a spine
roof = Curve((.40, .640), (.26, .735), (.10, .855), (-.08, .970), (-.26, 1.050), (-.45, 1.080), (-.66, 1.050), (-.90, .978), (-1.15, .902), (-1.60, .810))
bubble = loft(-1.70, .400, 0, Curve((.40, .150), (.24, .220), (.04, .274), (-.22, .302), (-.50, .300), (-.78, .256), (-1.05, .182), (-1.35, .105), (-1.7, .055)), roof, Curve((.40, .56), (-.3, .60), (-1.7, .64)), .30, nt=Curve((.40, 2.2), (0, 2.4), (-.5, 2.35), (-1.7, 1.9)), nb=3, cap=(.05, .20))
hollow = ball(.990, -.130, .325, .290, .640, .230)                          # below its shoulder the flank is scooped out


def ZD(x, y): return FLOOR + .195 * step(-.62, -1.56, y) ** .9                # the underside climbs towards the tail between the wheels: the diffuser


def whole(x, y, z):                                                           # the car before its wheels get their room
    f = join(join(pontoon(x, y, z), keel(x, y, z), .150), slab(x, y, z), .070); f = join(f, bubble(x, y, z), .085)
    f = carve(f, hollow(x, y, z), .090); f = meet(f, TAIL_CUT(x, y, z), .016)
    for room, k in ((MOUTH, .030), (DUCT, .060), (BAY, .030), (UNDER, .030), (SLOT, .024)): f = carve(f, room(x, y, z), k)
    return f


def F(x, y, z): f = whole(x, y, z); return carve(f, WELL(x, y, z, f), .020)


TAIL_CUT = ahead(lambda x, z: TAIL + .10 * (z - .5) + .05 * (x / .79) ** 2)  # the tail leans forward a little and bends round at its ends
_zd = below(ZD); UNDER = lambda x, y, z: np.maximum(_zd(x, y, z), x - .585)
def MOUTH(x, y, z):                                                           # one low mouth from wing to wing; its corners curl up
    b = (x / .56) ** 2; return box(x, y - 1.60, (z - .255 - .082 * b) * .060 / (.056 + .016 * b), .572, .190, .060, .050)


def BAY(x, y, z): return box(x - .345, y + 1.52, z - .420, .262, .330, .158, .060)      # the tail is open: two rooms with a fan each, one on either side of the spine
def DUCT(x, y, z): return box(x - .378 + .055 * (y + 1.1), y + 1.10, z - .885, .072, .700, .300, .066)      # the channels beside the cockpit run on between spine and wings, open to the sky, and out over the fans


def SLOT(x, y, z):                                                            # behind the front wheel the air leaves through three gills
    q = y - .520 - .20 * (z - .42); return np.maximum(np.minimum(np.minimum(box(x - .80, q, z - .430, .100, .020, .200, .018), box(x - .80, q + .078, z - .445, .092, .017, .165, .016)), box(x - .80, q + .148, z - .460, .084, .014, .125, .014)), .69 - x)


WELL = wells(YW, RT, RA, .340, .485)


# ------------------------------------------------------------------ what is cut into the skin
VISOR = [(.42, .735), (.20, .752), (-.10, .772), (-.45, .788), (-.74, .812), (-.86, .850), (-.74, .905), (-.48, .945), (-.24, .960), (-.115, 1.15), (.45, 1.15)]
EYE, REAR = (.600, .512, .104, .078, .55), (.688, .520, .102, .056, 1.45)    # compound eyes in front and behind: x, z, half axes, tilt
def eye(E): c, s = np.cos(E[4]), np.sin(E[4]); return lambda x, y, z: (np.sqrt(((c * (x - E[0]) + s * (z - E[1])) / E[2]) ** 2 + ((-s * (x - E[0]) + c * (z - E[1])) / E[3]) ** 2) - 1) * E[3]
def vent(yc, l, w): return lambda x, y, z: poly(x - (out(y) - wide(y)) + .10 * (y - yc), y - yc, [(-w, -l), (w * .80, -l * .72), (w, l * .55), (-w * .30, l), (-w, l * .7)], .030)
LID = lambda x, y, z: np.maximum(np.maximum(.742 - z, y + .115 + .55 * (z - .96)), -.93 - y - .3 * (z - .85))      # the back of the helmet opens in one piece, over the head


PLAN = lambda x, y, z: x < .37 and z > .58 and -1.69 < y < .5                      # helmet, spine and fin are painted from above
BOX = (-1.62, 1.76, .80, .10, 1.09); CELL = .0095


def body(h):
    b = Body(F, BOX, h); top = lambda x, y, z: z > .60
    b.mark('glass', lambda x, y, z: poly(y, z, VISOR, .035), lambda x, y, z: (z > .60) & (x < .36) & (y < .47) & (y > -1.0))
    b.mark('lamp', eye(EYE), lambda x, y, z: (y > 1.25) & (x > .42) & (z > .33)); b.mark('lamp', eye(REAR), lambda x, y, z: (y < -1.44) & (x > .59))
    for yc, l, w in ((1.02, .135, .078), (-1.02, .140, .086)): b.mark('hole', vent(yc, l, w), lambda x, y, z, yc=yc: (z > .66) & (np.abs(y - yc) < .24) & (x > .40))
    dark = lambda x, y, z: np.minimum(np.minimum(MOUTH(x, y, z), BAY(x, y, z)), np.minimum(np.minimum(UNDER(x, y, z), WELL(x, y, z, whole(x, y, z))), np.minimum(SLOT(x, y, z), DUCT(x, y, z)))) - .0045
    b.mark('dark', dark)
    b.mark('dark', lambda x, y, z: z - .165, lambda x, y, z: (z < .22) & (y < 1.25))                      # floor and sills are bare carbon
    L = b.line
    L(LID, lambda x, y, z: (z > .70) & (x < .36) & (y < .1) & (y > -1.1))
    L(lambda x, y, z: y - .52 + .30 * (x / .42) ** 2, lambda x, y, z: (z > .50) & (x < .42) & (y > .1) & (z < .72))                  # nose
    L(lambda x, y, z: x - .415 - .05 * (y - .8), lambda x, y, z: (z > .40) & (y > .50) & (y < 1.6) & (np.abs(x - .43) < .10))
    L(lambda x, y, z: y + .52 + .25 * (z - .5), lambda x, y, z: (x > .44) & (y < -.3) & (y > -.9) & (z > .17))                       # tail
    L(lambda x, y, z: y - .615 - .20 * (z - .42), lambda x, y, z: (x > .44) & (z > .60) & (np.abs(y - .65) < .15))
    return b.done()


# ------------------------------------------------------------------ what is bolted on
FAN = (.345, -1.315, .420, .146)                                              # x, y, z, radius of the turning part


def lenses(E, y0):
    """an eye is made of many small round lenses, in rows like a honeycomb; y0: where to look for the skin"""
    c, s = np.cos(E[4]), np.sin(E[4]); P = []
    for j in range(-6, 7):
        for i in range(-8, 9):
            u, v = (i + .5 * (j % 2)) * .0215, j * .0186
            if (u / (E[2] - .013)) ** 2 + (v / (E[3] - .013)) ** 2 < 1: P.append((E[0] + c * u - s * v, y0, E[1] + s * u + c * v))
    P = np.array(P)
    for _ in range(60): f = F(P[:, 0], P[:, 1], P[:, 2]); P[:, 1] -= np.sign(y0) * np.clip(f, -.02, .02)
    n = grad(F, P); n /= np.linalg.norm(n, axis=1, keepdims=True); M = []
    for p, d in zip(P, n):
        t = np.cross(d, (0, 0, 1)); t /= np.linalg.norm(t); q = np.cross(d, t); a = np.linspace(0, 2 * np.pi, 12, endpoint=False)[:, None]; M.append(rings([p + d * h + r * (np.cos(a) * t + np.sin(a) * q) for r, h in ((.0098, -.002), (.0094, .0022), (.0070, .0052), (.0036, .0068), (.0002, .0072))]))
    return M


def bits():
    P = {}; add = lambda k, *m: P.setdefault(k, []).extend(m)
    for sy in (1, -1): t, r, d = wheel(XW, sy * YW, RT, TW, 9, .55); add('wheel/tyre', twin(t)); add('wheel/rim', *map(twin, r)); add('wheel/disc', twin(d))
    ring, turning = fan(*FAN); add('body/metal_dark', twin(ring)); add('fan_?/cage', *map(twin, turning)); add('body/trim', twin(plate([(-1.49, .27), (-1.49, .575), (-1.17, .575), (-1.17, .25)], .003, lambda p, q, t: (.509 + t, p, q))))      # brass blades, and a wall that hides the tyres beside them
    a = lenses(EYE, 1.62); add('lamps/lamp_head', *map(twin, a[::2])); add('lamps/lamp_drive', *map(twin, a[1::2])); a = lenses(REAR, -1.60); add('lamps/lamp_tail', *map(twin, a[::2])); add('lamps/lamp_brake', *map(twin, a[1::2]))
    # the spine between the fans, and the fin that carries the wing
    top = Curve((-.58, 1.058), (-.80, 1.078), (-1.05, 1.100), (-1.35, 1.128), (-1.62, 1.140)); foot = lambda y: float(roof(y)) - .05 if y > -1.50 else .72 + (y + 1.50) / -.16 * .30; R = []
    for y in np.linspace(-.60, -1.655, 30): a, b, t = foot(y), float(top(y)), .0085 * min(1, (-.56 - y) / .10, (1.672 + y) / .05); R.append([(t, y, a), (t, y, b - .006), (0, y, b), (-t, y, b - .006), (-t, y, a)])
    add('body/paint', rings(R, caps=True))
    # the wing: two necks bend over from the spine and hold it from above
    zw = lambda x: 1.085 - .030 * (abs(x) / .74) ** 3; add('wing/paint', foil(np.linspace(-.742, .742, 33), lambda x: .245 - .030 * (abs(x) / .74) ** 2, lambda x: (-1.475 - .030 * (abs(x) / .74) ** 2, zw(x), .17))); add('wing/paint', foil(np.linspace(-.742, .742, 33), lambda x: .112, lambda x: (-1.700 - .010 * (abs(x) / .74) ** 2, zw(x) + .046, .95), .09, -.03))      # the flap stands steeply and carries the name, to be read from behind
    # its end plates are the wings of an insect: round at the back, with veins
    a = np.linspace(0, 2 * np.pi, 44, endpoint=False); w = [(-1.600 - .205 * np.cos(t) * (1 + .10 * np.cos(t)) + .03 * np.sin(t), 1.060 + .150 * np.sin(t) * (1 - .30 * np.cos(t)) - .010 * np.cos(t)) for t in a]; add('wing/metal_bright/silver', twin(plate(w, .0045, lambda p, q, t: (.748 + t + .05 * (q - 1.06), p, q))))
    for q0, q1 in (((-1.415, 1.050), (-1.795, 1.150)), ((-1.415, 1.050), (-1.815, 1.060)), ((-1.415, 1.050), (-1.760, .965)), ((-1.52, 1.075), (-1.640, 1.205)), ((-1.53, 1.045), (-1.620, .925))): s = np.linspace(0, 1, 7)[:, None]; way = np.array(q0) + (np.array(q1) - np.array(q0)) * s; add('wing/trim', twin(tube([(.7545 + .05 * (z - 1.06), y, z) for y, z in way], np.linspace(.0042, .0022, 7), 6)))
    # tail: a frame round the opening, lamps like red eyes in a row, strakes under the diffuser
    for x in (.18, .44): add('bumper_R/trim', twin(plate([(-.98, .17), (-1.30, .235), (-1.560, .305), (-1.600, .200), (-1.56, .140), (-1.0, .122)], .004, lambda p, q, t, x=x: (x + t, p, q))))
    lip = [[(x, -1.505 - s * .075, .312 - .012 * s - .13 * (abs(x) / .585) ** 7 + h) for x in np.linspace(-.585, .585, 61)] for s, h in ((0, .005), (1, .003), (1, -.003), (0, -.005), (0, .005))]; add('bumper_R/trim', rings(lip, closed=False))
    # brushes all round the floor: they may scrape
    a = np.linspace(-np.pi / 2, np.pi / 2, 90); e = lambda v, n: np.sign(v) * np.abs(v) ** (2 / n); edge = [(.712 * e(np.cos(t), 9), -.02 + .600 * e(np.sin(t), 9)) for t in a]; w = .003 * np.sin(np.arange(90) * 2.4); add('underbody/flap', twin(rings([[(x, y, FLOOR + .01) for x, y in edge], [(x + q, y, BRUSH) for (x, y), q in zip(edge, w)]], closed=False)))
    # a chin that stands out under the grin
    add('bumper_F/trim', rings([[(x, 1.735 - .10 * (abs(x) / .60) ** 3 - d, .150 + .030 * (abs(x) / .60) ** 4 + h) for x in np.linspace(-.62, .62, 45)] for d, h in ((0, 0), (.004, .005), (.20, .008), (.20, -.008), (.004, -.005), (0, 0))], closed=False))
    # it is electric, but looks as if one had to wind it up: the key in the tail, a node of its own that turns
    add('body/metal_dark', lathe([(.030, -.030), (.034, -.026), (.034, .05)], (0, -1.480, .470), 1, 32)); add('key/cage', lathe([(.001, -.150), (.011, -.148), (.013, -.140), (.013, .02)], (0, -1.480, .470), 1, 20))
    for sx in (-1, 1): a = np.linspace(0, 2 * np.pi, 29); add('key/cage', tube([(sx * (.050 + .044 * np.cos(t)), -1.600 - .004 * np.sin(2 * t), .470 + .036 * np.sin(t)) for t in a], .0085, 10))
    # the sting, two feelers, and the little clubs that flies steer with: here they carry mirrors
    add('body/metal_dark', tube([(0, 1.640, .345), (0, 1.720, .338), (0, 1.800, .325), (0, 1.840, .318)], (.012, .009, .0045, .0025)))
    add('body/trim', twin(tube([(.05, .50, .665), (.075, .55, .74), (.115, .57, .83), (.165, .56, .91), (.215, .53, .975)], (.0045, .0035, .003, .0025, .002), 8)))
    c = np.array([.700, .230, .875]); add('mirror_?/trim', twin(tube([(.620, .275, .690), (.640, .272, .780), (.680, .245, .860)], (.011, .009, .008)))); a = np.linspace(np.pi * .30, np.pi, 11); add('mirror_?/paint', twin(lathe([(max(.001, .048 * np.sin(t)), -.058 * np.cos(t)) for t in a], c, 1, 28))); add('mirror_?/mirror', twin(lathe([(.0005, -.0345), (.0388, -.0341)], c, 1, 28)))      # cut off flat at the back: there is the glass
    # vanes in the mouth
    for x in (.10, .22, .34, .46): add('bumper_F/trim', twin(plate([(1.46, .205 + .05 * (x / .56) ** 2), (1.610 - .05 * x, .215 + .06 * (x / .56) ** 2), (1.610 - .05 * x, .305 + .08 * (x / .56) ** 2), (1.46, .315 + .08 * (x / .56) ** 2)], .003, lambda p, q, t, x=x: (x + t, p, q))))
    return P


LOCK, OPEN, SPOKES = 27.5, 1.05, (9, .55)                                              # how far the front wheels turn (degrees); how far the back of the helmet swings up in the garage (radians); blades of a wheel and how far they are swept
def PANELS(label, mid, lo, hi):
    """what becomes of a piece of the skin: node, material, options (../shell/body.py)"""
    if label == 'glass': return ('canopy' if mid[1] < -.2 else 'glass', 'glass', dict(thin=.35, sink=.003, fold=0))
    if label == 'lamp': return ('lamps', 'trim', dict(thin=.2, sink=.004, fold=0))
    if label == 'dark': return ('underbody', 'underbody', dict(thin=.12, fold=0))
    if lo[2] > .70 and lo[0] > -.36 and hi[0] < .36: return ('canopy', 'paint', dict(thin=.22))
    return ('body', 'paint', dict(thin=.17))


def PROXY(x, y, z): return join(join(pontoon(x, y, z), keel(x, y, z), .15), bubble(x, y, z), .085)
W4 = ('FL', 'FR', 'RL', 'RR')
NODES = ['body', 'bonnet', 'bumper_F', 'bumper_R', 'canopy', 'mirror_L', 'mirror_R', 'wing', 'fan_L', 'fan_R', 'key', 'glass', 'lamps', 'interior', 'steering_wheel', 'hands', 'needle_rpm', 'needle_speed', *['wheel_' + t for t in W4], *['caliper_' + t for t in W4], 'underbody', 'crew_driver']
EXTRAS, SKIN = ('none',), ('body', 'bonnet', 'canopy', 'glass')
def _four(**k): return {'%s_%s' % (n, t): v for n, v in k.items() for t in W4}
SHARE = {'_lod1': dict(body=26, bonnet=.3, bumper_F=1.5, bumper_R=1.5, canopy=4, mirror_L=.6, mirror_R=.6, wing=4, fan_L=2, fan_R=2, key=.7, glass=1.2, lamps=8, interior=8, steering_wheel=1.4, hands=.6, needle_rpm=.05, needle_speed=.05, underbody=6, crew_driver=4, **_four(wheel=5.7, caliper=.4)),
         '_lod2': dict(body=30, bonnet=.2, bumper_F=1.2, bumper_R=1.2, canopy=4, mirror_L=.5, mirror_R=.5, wing=3, fan_L=1.6, fan_R=1.6, key=.5, glass=1.2, lamps=6, interior=4, steering_wheel=.8, hands=.15, needle_rpm=.05, needle_speed=.05, underbody=5, crew_driver=3.6, **_four(wheel=4.4, caliper=.15))}


if __name__ == '__main__': make(HERE, body, bits)
