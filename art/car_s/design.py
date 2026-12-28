"""The shape of the Gale: a small light coupe with its engine behind the driver, who sits in the middle; calm round surfaces, a dome of glass far forward, one spine from the scoop on the
roof to the fin, and a large open fan in the tail. Metres; x right, y nose, z up, origin on the ground in the middle of the wheelbase. python3 design.py [cell size] writes work/shape.npz."""
import os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'shell'))
from skin import *

NAME = 'gale'
YW, RT, TW, XW = 1.350, 0.345, 0.260, 0.780                                 # wheels: +- place along the car, radius, width of the tyre, middle of the tyre
RA = RT + 0.060                                                             # opening round them
FLOOR = 0.125
NOSE, TAIL = 2.110, -2.075
APART = .260
ZW, WIDE, LOW, HIGH, BACK = RT, .980, .110, 1.260, -2.500                    # height of the axles; half the width, foot, top and hindmost end of what is painted
BOX = (-2.16, 2.14, .97, .11, 1.30); CELL = .0095
RIMS = (split(5),)

# ---- one long body, and over the wheels two swells that hardly part from it
half = Curve((2.15, .600), (1.95, .800), (1.65, .918), (1.35, .954), (.90, .933), (.35, .900), (-.25, .896), (-.85, .927), (-1.35, .956), (-1.75, .941), (-2.15, .870))
deck = Curve((2.15, .365), (1.95, .458), (1.65, .560), (1.35, .650), (1.05, .712), (.60, .752), (0, .772), (-.60, .800), (-1.20, .826), (-1.70, .806), (-2.15, .735))
NOSE_CUT = behind(lambda x, z: NOSE - .003 - .190 * (np.abs(x) / .80) ** 2.6 - .9 * np.maximum(0, z - .26) ** 2)      # the front is cut nearly flat and rounded over
_hull = loft(-2.12, 2.420, 0, half, deck, Curve((2.1, .34), (1.5, .44), (0, .47), (-1.4, .52), (-2.1, .52)), Curve((2.1, .150), (1.85, .130), (1.5, FLOOR), (1, FLOOR), (0.5, FLOOR), (0, FLOOR), (-0.5, FLOOR), (-1, FLOOR), (-1.5, FLOOR), (-2.1, .20)), nt=Curve((2.1, 2.7), (1.4, 3.0), (0, 3.4), (-1.4, 3.2), (-2.1, 3.0)), nb=Curve((2.1, 3.2), (1.4, 4.5), (-2.1, 4.5)), cap=(.06, .10))
def hull(x, y, z): return meet(_hull(x, y, z), NOSE_CUT(x, y, z), .085)
_front = loft(-.05, 2.070, lambda y: half(y) - .262 - .10 * step(1.0, .1, y), .244, Curve((2.07, .310), (1.93, .505), (1.70, .722), (1.45, .836), (1.20, .852), (.85, .806), (.45, .705), (-.05, .560)), Curve((2.07, .27), (1.3, .48), (.6, .46), (-.05, .42)), .25, nt=3.8, nb=3, cap=(.60, .22))      # the hull alone draws the outline seen from above; the swells only lift its shoulders
def front(x, y, z): return meet(_front(x, y, z), NOSE_CUT(x, y, z) + .022, .085)      # the same cut as the hull and a little behind it, or its edge would stick out of the nose beside the mouth
rear = loft(-2.110, .10, lambda y: half(y) - .262 - .10 * step(-.9, 0, y), .232, Curve((.10, .560), (-.35, .705), (-.65, .800), (-1.0, .868), (-1.35, .894), (-1.68, .876), (-2.11, .792)), .52, .30, nt=3.2, nb=3, cap=(.08, .60))
# ---- the dome: its highest point over the driver, and one arc down to the tail
roof = Curve((1.18, .690), (.98, .806), (.70, .952), (.38, 1.072), (.05, 1.140), (-.25, 1.153), (-.60, 1.127), (-1.00, 1.056), (-1.45, .954), (-2.0, .825))
broad = Curve((1.18, .330), (.95, .480), (.60, .580), (.20, .612), (-.25, .602), (-.70, .530), (-1.15, .425), (-1.60, .310), (-2.0, .210))
dome = loft(-2.05, 1.180, 0, broad, roof, Curve((1.1, .60), (0, .68), (-2, .70)), .30, nt=Curve((1.18, 2.2), (.4, 2.4), (-.3, 2.4), (-1.4, 2.15), (-2, 2.0)), nb=3, cap=(.10, .42))
# ---- the scoop on the roof and the spine that carries on from it
scoop = loft(-1.95, .250, 0, Curve((.25, .080), (.12, .122), (-.05, .128), (-.35, .104), (-.80, .072), (-1.95, .050)), Curve((.25, 1.182), (.08, 1.240), (-.20, 1.250), (-.80, 1.222), (-1.95, 1.140)), Curve((.25, 1.150), (-.3, 1.13), (-1.95, .97)), Curve((.25, 1.105), (-.3, 1.0), (-1.95, .70)), nt=2.4, nb=2.4, cap=(.10, .07))
waist = ball(1.120, .100, .330, .300, .720, .235)                           # low on the door the flank is scooped out


def whole(x, y, z):                                                           # the car before its wheels get their room; the swells run out below the skin
    f = join(join(hull(x, y, z), front(x, y, z), 1e-4 + .110 * step(.05, .95, y) * step(2.10, 1.76, y)), rear(x, y, z), 1e-4 + .110 * step(0, -.95, y)); f = join(f, dome(x, y, z), .120); f = join(f, scoop(x, y, z), .055); f = carve(f, waist(x, y, z), .130); f = meet(f, TAIL_CUT(x, y, z), .030)
    for room, k in ((MOUTH, .035), (BREATH, .012), (GILL, .045), (DRUM, .020), (TUNNEL, .035)): f = carve(f, room(x, y, z), k)
    return f


def F(x, y, z): f = whole(x, y, z); return carve(f, WELL(x, y, z, f), .020)


TAIL_CUT = ahead(lambda x, z: TAIL + .16 * (np.abs(x) / .95) ** 2.6 + .10 * (z - .55))
def MOUTH(x, y, z): return box(x, y - 2.02, z - .254 - .030 * (x / .6) ** 2, .520, .300, .052, .048)      # one low opening, a little up at the corners
def BREATH(x, y, z): return box(x, y - .24, z - 1.187, .082, .30, .029, .027)      # the mouth of the scoop
def GILL(x, y, z): q = y + .705 + .34 * (z - .47); return box(x - .985, q, z - .470, .150, .062, .150, .060)      # the air for the engine goes in before the back wheel
FAN = (0, -1.985, .640, .200)                                               # x, y, z, radius of what turns: 40 cm across
def DRUM(x, y, z): return np.maximum(np.hypot(x, z - FAN[2]) - FAN[3] - .016, y + 1.86)
def TUNNEL(x, y, z): return box(x - .455, y + 1.95, z - .150 - .16 * step(-1.0, -2.1, y), .235, .950, .130, .070)      # two square tunnels under the tail
WELL = wells(YW, RT, RA, .450, .610, .625)


# ------------------------------------------------------------------ what is cut into the skin
def SCREEN(x, y, z): return np.maximum(np.maximum(x - .800 * broad(y) - .012, .040 - y - .10 * (x / .6) ** 2), .052 - (z - deck(y)))
def PANE(x, y, z): return np.maximum(poly(y, z, [(.90, .836), (.35, .838), (-.30, .848), (-.92, .886), (-.62, 1.020), (-.20, 1.086), (.20, 1.076), (.50, .990), (.80, .876)], .035), .800 * broad(y) + .036 - x)
_t = np.linspace(0, np.pi, 24); _a = (1 - np.cos(_t)) / 2; _w = .074 * np.sin(_t) ** .9; _x, _y = .580 + .205 * _a ** .8, 1.930 - .580 * _a      # an almond, from its tip in the nose up over the wing
DROP = [(a + .94 * w, b + .34 * w) for a, b, w in zip(_x, _y, _w)] + [(a - .94 * w, b - .34 * w) for a, b, w in list(zip(_x, _y, _w))[-2:0:-1]]
def lamp(x, y, z): return poly(x, y, DROP)
GUST = (.640, .690, .098)                                                   # tail lamp: x, z, radius


def DOOR(x, y, z): return np.maximum(poly(y, z, [(.70, .150), (.86, .52), (.80, .790), (.30, 1.40), (-.35, 1.40), (-.50, .860), (-.47, .45), (-.30, .150)], .07), .16 - x)


def body(h):
    # the windscreen reaches back over the driver; the scoop stands on it
    b = Body(F, BOX, h); b.mark('glass', lambda x, y, z: np.maximum(SCREEN(x, y, z), dome(x, y, z) - .010), lambda x, y, z: (z > .72) & (y > -.20) & (y < 1.22) & (x < .62)); b.mark('glass', PANE, lambda x, y, z: (z > .75) & (y > -1.0) & (y < 1.05) & (x > .28))
    b.mark('lamp', lamp, lambda x, y, z: (z > .28) & (y > 1.28) & (y < 1.98) & (x > .48)); b.mark('lamp', lambda x, y, z: np.hypot(x - GUST[0], z - GUST[1]) - GUST[2], lambda x, y, z: (y < -1.88) & (x > .50) & (z > .55))
    b.mark('dark', lambda x, y, z: np.minimum(np.minimum(np.minimum(MOUTH(x, y, z), BREATH(x, y, z)), np.minimum(GILL(x, y, z), DRUM(x, y, z))), np.minimum(TUNNEL(x, y, z), WELL(x, y, z, whole(x, y, z)))) - .0045)
    b.mark('dark', lambda x, y, z: z - .178 - .215 * step(-1.62, -2.02, y), lambda x, y, z: (z < .46) & (y < 1.75)); b.mark('dark', lambda x, y, z: poly(x, z, [(-.2, .585), (-.2, .765), (.505, .770), (.520, .640), (.440, .585)], .03), lambda x, y, z: (y < -1.90) & (x < .56) & (z > .54) & (z < .80))
    for k in range(4): b.mark('hole', lambda x, y, z, k=k: poly(x - .345 + .06 * k, y + 1.02 + .115 * k, [(-.115, -.022), (.105, -.050), (.115, -.022), (-.105, .014)], .012), lambda x, y, z: (z > .85) & (y < -.85) & (y > -1.6) & (x > .06))      # gills over the engine
    L = b.line; L(DOOR, lambda x, y, z: (z > .165) & (y < .95) & (y > -.62) & (x > .13) & (SCREEN(x, y, z) > -.006))      # the door, up into the roof
    L(lambda x, y, z: x - .515 * (1 + .05 * y) + .10 * step(1.6, 2.0, y), lambda x, y, z: (z > .36) & (y > 1.0) & (y < 2.06) & (x > .3) & (x < .62)); L(lambda x, y, z: y + .66 - .30 * (x / .9) ** 2, lambda x, y, z: (z > .55) & (y < -.30) & (y > -.85) & (x > .13))
    return b.done()


# ------------------------------------------------------------------ what is bolted on
def on_skin(P, axis, sign, lift=.004):
    P = np.array(P, float)
    for _ in range(80): f = F(np.abs(P[:, 0]), P[:, 1], P[:, 2]); P[:, axis] -= sign * np.clip(f - lift, -.02, .02)
    return P


def bits():
    P = {}; add = lambda k, *m: P.setdefault(k, []).extend(m)
    wheels(add, XW, YW, RT, TW, *RIMS)
    ring, turning = fan(*FAN, 12, .60); add('body/metal_dark', ring); add('fan/cage/gold', *turning); a = np.linspace(0, 2 * np.pi, 7)[:-1] + .3
    add('body/metal_dark', *[tube([(np.cos(b) * .02, -2.045, FAN[2] + np.sin(b) * .02), (np.cos(b) * (FAN[3] + .01), -2.035, FAN[2] + np.sin(b) * (FAN[3] + .01))], .0042, 6) for b in a[::2]])
    # lamps: a curl of light in each
    s = np.linspace(0, 1, 60); ang = 2 * np.pi * 1.9 * s + .4; q = GUST[2] * .86 * (.14 + .86 * s); S = on_skin([(GUST[0] + c * np.cos(b), -2.0, GUST[1] + c * np.sin(b)) for c, b in zip(q, ang)], 1, -1); add('lamps/lamp_brake', twin(tube(S[:36], .0085, 8))); add('lamps/lamp_tail', twin(tube(S[35:], .0085, 8)))      # its inner turns are the brake lamp
    k = slice(1, -2); S = on_skin(np.stack([_x + .94 * (_w - .011), _y + .34 * (_w - .011), 0 * _x + .84], 1)[k], 2, 1, .002); add('lamps/lamp_head', twin(tube(S, .0048, 8)))      # in front: a thin line of light along the outer edge of the glass
    for a, r in ((.40, .037), (.665, .031)):                                 # and two plain round lenses behind one another
        c = on_skin([(np.interp(a, _a, _x) - .004, np.interp(a, _a, _y), .84)], 2, 1, 0); n = grad(F, np.abs(c))[0]; add('lamps/metal_dark', twin(aim(lathe([(r + .009, -.010), (r + .009, .004), (r + .004, .007), (r, .003), (r, -.010)], (0, 0, 0), 2, 40), n, c[0]))); add('lamps/' + ('lamp_head' if a < .5 else 'lamp_drive'), twin(aim(lathe([(max(1e-4, r * np.sin(q)), -.004 + .014 * np.cos(q)) for q in np.linspace(0, np.pi / 2, 9)], (0, 0, 0), 2, 40), n, c[0])))
    # the lip under the nose and the edge of the tunnels
    add('bumper_F/trim', rings([[(x, 2.160 - .20 * (abs(x) / .90) ** 2.6 - d, .150 + h) for x in np.linspace(-.90, .90, 61)] for d, h in ((0, 0), (.005, .006), (.24, .010), (.24, -.008), (.005, -.006), (0, 0))], closed=False))
    # fin: the spine carries on, level, and holds the wing with two more legs
    R = []
    for y in np.linspace(-.95, -2.060, 28): a, b, t = float(roof(y)) - .05 + .45 * max(0, -1.93 - y), 1.216 + .012 * (y + 1.5), .010 * min(1, (-.90 - y) / .25, (2.085 + y) / .06); R.append([(t, y, a), (t, y, b - .008), (0, y, b), (-t, y, b - .008), (-t, y, a)])
    add('body/paint', rings(R, caps=True)); zw = lambda x: 1.178 - .170 * (abs(x) / .86) ** 9; add('wing/paint', foil(np.concatenate([-np.linspace(.86, 0, 40)[:-1] , np.linspace(0, .86, 40)]), lambda x: .300 - .06 * (abs(x) / .86) ** 6, lambda x: (-1.890 - .070 * (abs(x) / .86) ** 2, zw(x), .13), .10, -.05))
    add('wing/trim', twin(rings([[(.400 + a, -1.955 - .055 * k - b, .830 + .340 * k) for a, b in ((.006, 0), (.002, .05), (-.002, .05), (-.006, 0), (-.002, -.04), (.002, -.04))] for k in np.linspace(0, 1, 8)])))
    # pipes, mirrors, and a windsock on the fin: it swings, a node of its own
    add('bumper_R/metal_bright/chrome', twin(lathe([(.030, -.10), (.040, -.10), (.041, -.092), (.041, .10)], (.055, -2.03, .345), 1, 32)))
    a = np.linspace(0, np.pi * .72, 11); m = lathe([(max(.001, np.sin(t)), np.cos(t)) for t in a], (0, 0, 0), 1, 28); g = lathe([(.0005, -.60), (.74, -.60)], (0, 0, 0), 1, 28); add('mirror_?/mirror', twin((g[0] * (.082, .036, .046) + (.930, .610, .985), g[1], None))); add('mirror_?/paint', twin((m[0] * (.082, .036, .046) + (.930, .610, .985), m[1], None))); add('mirror_?/trim', twin(tube([(.545, .660, .870), (.690, .640, .925), (.870, .618, .972)], (.010, .008, .008), 10)))
    add('wing/metal_dark', tube([(0, -2.030, 1.205), (0, -2.040, 1.315)], .0035, 8))
    for k in range(5): f0, f1 = k / 5, (k + 1) / 5; w = lambda f: .036 - .019 * f; c = lambda f: (0, -2.045 - .250 * f, 1.303 - .055 * f * f); r0 = []; b = np.linspace(0, 2 * np.pi, 20, endpoint=False); add('wobble_sock/interior/' + ('red' if k % 2 == 0 else 'white'), rings([[(w(f) * np.cos(t), c(f)[1], c(f)[2] + w(f) * np.sin(t)) for t in b] for f in np.linspace(f0, f1, 4)]))
    return P


LEAN = 1.7                                                                  # the lines of wind run up over the shoulders
OPEN = 1.15                                                                 # how far the doors swing up in the garage (radians)
def PANELS(label, mid, lo, hi):
    """what becomes of a piece of the skin: node, material, options (../shell/body.py)"""
    side = 'R' if mid[0] > 0 else 'L'
    if label == 'glass' and abs(mid[0]) > .4 and hi[1] - lo[1] > .6: return ('door_F' + side, 'glass', dict(thin=.18, sink=.003, fold=0))      # a door that swings up takes its window along
    if label == 'glass': return ('glass', 'glass', dict(thin=.18, sink=.003, fold=0))
    if label == 'lamp': return ('lamps', 'trim', dict(thin=.2, sink=.004, fold=0))
    if label == 'dark': return ('underbody', 'underbody', dict(thin=.085, fold=0))
    if (lo[0] > .10 or hi[0] < -.10) and lo[1] > -.75 and hi[1] < 1.0 and hi[2] > .9 and lo[2] < .4: return ('door_F' + side, 'paint', dict(thin=.14))
    return ('body', 'paint', dict(thin=.115))


def PROXY(x, y, z): return join(join(join(hull(x, y, z), front(x, y, z), .10), rear(x, y, z), .10), dome(x, y, z), .12)
W4 = ('FL', 'FR', 'RL', 'RR')
NODES = ['body', 'bumper_F', 'bumper_R', 'door_FL', 'door_FR', 'mirror_L', 'mirror_R', 'wing', 'fan', 'wobble_sock', 'glass', 'lamps', 'interior', 'steering_wheel', 'hands', 'needle_rpm', 'needle_speed', *['wheel_' + t for t in W4], *['caliper_' + t for t in W4], 'underbody', 'crew_driver', 'seat_codriver', 'crew_codriver']
OWN = {'_lod1': dict(seat_codriver=520, crew_codriver=1400), '_lod2': dict(seat_codriver=150, crew_codriver=420)}      # as in ../rx/rxshape.py
EXTRAS, SKIN = ('none',), ('body', 'door_FL', 'door_FR', 'glass')
def _four(**k): return {'%s_%s' % (n, t): v for n, v in k.items() for t in W4}
SHARE = {'_lod1': dict(body=26, bumper_F=1.2, bumper_R=1.2, door_FL=4.2, door_FR=4.2, mirror_L=.6, mirror_R=.6, wing=4, fan=2.4, wobble_sock=.6, glass=2.0, lamps=5, interior=8, steering_wheel=1.4, hands=.6, needle_rpm=.05, needle_speed=.05, underbody=6, crew_driver=4, **_four(wheel=5.7, caliper=.4)),
         '_lod2': dict(body=30, bumper_F=1.0, bumper_R=1.0, door_FL=4.2, door_FR=4.2, mirror_L=.5, mirror_R=.5, wing=3, fan=1.8, wobble_sock=.4, glass=1.8, lamps=4, interior=4, steering_wheel=.8, hands=.15, needle_rpm=.05, needle_speed=.05, underbody=5, crew_driver=3.6, **_four(wheel=4.4, caliper=.15))}


if __name__ == '__main__': make(HERE, body, bits)
