"""Folk Ladybird in clay: round, with its flat four in the tail; the engine lid is split like the wing cases of a ladybird about to fly. python3 ladybird.py [cell]"""
from claykit import *

YW, XW, R, W = 1.200, (.650, .690), .322, (.195, .235)
NOSE, TAIL, BELT = 1.930, -2.060, .965
# ---- the body between the wings: bonnet, belly and tail
half = Curve((1.82, .370), (1.55, .480), (1.2, .550), (.7, .645), (.2, .695), (-.4, .700), (-.9, .665), (-1.35, .580), (-1.75, .450), (-2.08, .300))
deck = Curve((1.82, .640), (1.60, .800), (1.30, .900), (.95, .958), (.6, .975), (0, .980), (-.8, .985), (-1.3, .940), (-1.7, .800), (-2.08, .530))
hull = loft(-2.075, 1.835, 0, half, deck, Curve((1.8, .385), (1.2, .58), (0, .62), (-1.4, .62), (-2.0, .44)), Curve((1.8, .27), (1.4, .200), (.8, .185), (-.9, .185), (-1.6, .24), (-2.0, .31)), nt=Curve((1.8, 2.2), (.8, 2.6), (0, 4.0), (-1.0, 3.2), (-2, 2.2)), nb=3.0, cap=(.14, .20))
apron = loft(1.25, 1.845, 0, Curve((1.85, .50), (1.3, .62)), Curve((1.85, .480), (1.3, .56)), .40, Curve((1.85, .290), (1.3, .22)), nt=3.5, nb=3, cap=(.1, .10))      # between the wings, below the bonnet
# ---- the cabin: a half round loaf whose roof runs down to the tail in one arc
roof = Curve((.9, 1.12), (.55, 1.30), (.25, 1.392), (-.08, 1.420), (-.40, 1.412), (-.80, 1.350), (-1.20, 1.212), (-1.55, .995), (-1.85, .710), (-2.08, .430))
broad = Curve((.9, .610), (.4, .640), (0, .650), (-.4, .642), (-.8, .608), (-1.2, .530), (-1.6, .405), (-2.0, .25))
UP = lambda z: .5 * (z - .90 + np.sqrt((z - .90) ** 2 + .0036)) - .06      # below the belt the cabin stands upright, with no kink
screen = lambda x, z: .715 - .76 * UP(z) - .150 * (x / .55) ** 2
cabin = solid(lambda x, y: roof(y) - .075 * (x / .5) ** 2, lambda y, z: broad(y) - .270 * UP(z) - .38 * np.maximum(0, z - 1.12) ** 2, screen, lambda x, z: -2.0 + 0 * x, lambda x, y: .60 + 0 * y, .10, .20)
# ---- four wings of their own
front = loft(.44, NOSE, Curve((1.93, .575), (1.6, .600), (1.2, .628), (.8, .655), (.44, .680)), Curve((1.93, .125), (1.7, .185), (1.2, .215), (.8, .150), (.44, .030)), Curve((1.93, .600), (1.75, .770), (1.5, .855), (1.2, .862), (.95, .770), (.72, .570), (.44, .300)), Curve((1.93, .47), (1.2, .52), (.44, .26)), Curve((1.93, .40), (1.6, .300), (1.2, .24), (.44, .215)), nt=2.25, nb=2.3, cap=(.10, .24))
rear = loft(-2.045, -.40, Curve((-.40, .700), (-.8, .690), (-1.2, .668), (-1.6, .635), (-2.04, .57)), Curve((-.40, .030), (-.8, .160), (-1.2, .215), (-1.6, .190), (-2.04, .105)), Curve((-.40, .300), (-.68, .590), (-.95, .800), (-1.25, .880), (-1.55, .835), (-1.82, .670), (-2.04, .460)), Curve((-.4, .26), (-1.2, .52), (-2.04, .40)), Curve((-.4, .215), (-1.2, .22), (-2.04, .30)), nt=2.25, nb=3, cap=(.20, .10))
EYE = np.array((.590, 1.868, .705)); LOOK = np.array((.07, 1, .05))
def barrel(x, y, z): return meet(np.hypot(x - EYE[0] - .07 * (y - EYE[1]), z - EYE[2] - .05 * (y - EYE[1])) - .122 + .05 * np.maximum(0, EYE[1] - .02 - y), np.maximum(y - EYE[1], 1.35 - y), .022)
arch = [flare(YW, R, .372, .058, .845, .050, .290, inner=.50, k=.024), flare(-YW, R, .372, .075, .868, .055, .215, inner=.50, k=.026)]
WELL = wells(YW, R, .372, .330, .440, .400, skin=.03)

LID_TOP, LID_FOOT = .925, .420                                              # engine lid: from here to there, two halves
def lid_edge(z): v = np.clip((LID_TOP - z) / (LID_TOP - LID_FOOT), 0, 1); return .375 * np.sqrt(1 - v ** 3.2) * (.80 + .20 * np.sin(PI / 2 * np.minimum(1, v / .35)))
def BAY(x, y, z): return np.maximum(np.maximum(x - lid_edge(z), np.abs(z - (LID_TOP + LID_FOOT) / 2) - (LID_TOP - LID_FOOT) / 2), y + 1.45)
_a = np.linspace(-1, 1, 15); SMILE = [(.250 * a, .415 + .050 * a * a) for a in _a] + [(.250 * a, .352 + .100 * a * a) for a in _a[::-1]]
def MOUTH(x, y, z): return np.maximum(poly(x, z, SMILE, .008), 1.60 - y)
def SCREEN(x, y, z): return np.maximum(poly(x, z, [(-.480, 1.020), (.480, 1.020), (.405, 1.268), (0, 1.300), (-.405, 1.268)], .055), .15 - y)
_t = np.linspace(0, PI, 15); HALFMOON = [(.330 * np.cos(q), 1.040 + .185 * np.sin(q) ** .8) for q in _t]
def REAR(x, y, z): return np.maximum(poly(x, z, HALFMOON, .030), y + .70)
_s = np.linspace(0, 1, 15); DROP = [(.405, 1.020), (.310, 1.175), (.200, 1.258)] + [(.08 - 1.05 * q, 1.283 - .225 * q ** 3.2) for q in _s] + [(-.995, 1.012)]
def PANE(x, y, z): return np.maximum(np.maximum(poly(y, z, DROP, .015), .020 - np.abs(y + .300 + .10 * (z - 1.0))), .25 - x)
def GLASS(x, y, z): return np.minimum(np.minimum(SCREEN(x, y, z), REAR(x, y, z)), PANE(x, y, z))
def REAL_DOOR(y, z): return poly(y, z, [(.415, .285), (.420, .335), (.545, .480), (.545, .90), (.455, 1.050), (.345, 1.215), (.215, 1.312), (-.318, 1.330), (-.355, 1.0), (-.385, .285)], .02)      # it ends above the wing
def DOOR(y, z): return poly(y, z, [(.545, .285), (.545, .90), (.455, 1.050), (.345, 1.215), (.215, 1.312), (-.318, 1.330), (-.355, 1.0), (-.385, .285)], .05)


_g = [(.480, 1.050), (.380, 1.205), (.260, 1.318), (.100, 1.366), (-.2, 1.378), (-.5, 1.355), (-.8, 1.275), (-1.00, 1.165), (-1.09, 1.040)]; GY, GZ = Curve(*[(i, p[0]) for i, p in enumerate(_g)]), Curve(*[(i, p[1]) for i, p in enumerate(_g)])      # the gutter over door and window


def middle(x, y, z): return join(join(hull(x, y, z), apron(x, y, z), .045), cabin(x, y, z), .050)
def wings(x, y, z): return np.minimum(join(join(front(x, y, z), arch[0](x, y, z), .030), barrel(x, y, z), .060), join(rear(x, y, z), arch[1](x, y, z), .030))
def shut(x, y, z): f = join(middle(x, y, z), wings(x, y, z), .010); f = sunk(f, GLASS(x, y, z), .012, .012); return carve(f, MOUTH(x, y, z), .015)      # with its lid closed
def F(x, y, z): f = carve(shut(x, y, z), BAY(x, y, z), .014); return carve(f, WELL(x, y, z, f), .012)


def CHIN(x, y, z): return np.maximum(middle(x, y, z) - wings(x, y, z), np.minimum(z - .260, np.maximum(z - .500 + .020 * np.cos(6 * x), 1.50 - y)))      # black: what lies between the front wings below the bonnet, and the belly


def body(h, real=False):
    b = Body(F, (-2.12, 1.98, .90, .17, 1.45), h); up = lambda x, y, z: z > 1.0
    b.mark('trim', lambda x, y, z: GLASS(x, y, z) - .009, up); b.mark('glass', lambda x, y, z: GLASS(x, y, z) + .014, up)
    if real: b.mark('chin', CHIN, lambda x, y, z: (z < .30) | (y > 1.45) & (z < .56))      # a piece of its own: in the picture of the paint its edge would run over from one side of the car to another, and come out ragged
    b.mark('dark', lambda x, y, z: MOUTH(x, y, z) - .009, lambda x, y, z: (y > 1.55) & (x < .36) & (z < .56)); b.mark('dark', lambda x, y, z: BAY(x, y, z) - .006, lambda x, y, z: (y < -1.35) & (x < .42)); b.mark('dark', lambda x, y, z: WELL(x, y, z, shut(x, y, z)) - .004)
    if real: b.mark('hole', lambda x, y, z: np.hypot(x - EYE[0], z - EYE[2]) - .098, lambda x, y, z: (y > 1.82) & (x > .45))
    else: b.mark('white', lambda x, y, z: poly(y, z, rrect(.225, .165, .03) + np.array((.085, .590)), 0), lambda x, y, z: (x > .5) & near(y, -.35, .50) & near(z, .36, .80))
    L = b.line; L(lambda x, y, z: middle(x, y, z) - wings(x, y, z), lambda x, y, z: (x > .25) & (z > .24) & (z < .90) & (np.abs(y) > .3), .0035)      # the seam between wing and body
    L(lambda x, y, z: (REAL_DOOR if real else DOOR)(y, z), lambda x, y, z: (x > .28) & near(y, -.45, .62) & (SCREEN(x, y, z) > .02) & ((middle(x, y, z) < wings(x, y, z) - .002) | real)); L(lambda x, y, z: np.maximum(np.maximum(x - .150 - .245 * np.sqrt(np.clip((1.80 - y) / 1.05, 0, 1)), y - 1.735), .735 - y - .02 * (x / .4) ** 2), lambda x, y, z: (z > .5) & near(y, .60, 1.78) & (x < .46)); return b.done()


def case(open_=1.0):
    """the right half of the engine lid, a wing case: a piece of an egg as thick as a sheet, swung up and outwards"""
    c, q = np.array((0, -1.35, .55)), np.array((.54, .72, .46)); V = np.concatenate([[.002], np.linspace(.02, .98, 26), [.998]]); U = np.linspace(0, 1, 15); P = []
    for v in V: z = LID_TOP - (LID_TOP - LID_FOOT) * v; w = max(.012, float(lid_edge(np.array(z))) - .006); P.append([(x, c[1] - q[1] * np.sqrt(max(.02, 1 - (x / q[0]) ** 2 - ((z - c[2]) / q[2]) ** 2)), z) for x in .005 + (w - .005) * U])
    P = np.array(P); n = len(U); N = (P - c) / q ** 2; N /= np.linalg.norm(N, axis=2, keepdims=True); m = rings([np.concatenate([a, b[::-1]]) for a, b in zip(P, P - N * .014)])
    ends = [(a, a + 1, 2 * n - 1 - a) for a in range(n - 1)] + [(a + 1, 2 * n - 2 - a, 2 * n - 1 - a) for a in range(n - 1)]; k = (len(V) - 1) * 2 * n; m = (m[0], np.concatenate([m[1], np.array(ends)[:, ::-1], np.array(ends) + k])[:, ::-1], None)
    hinge = np.array([.050, -1.500, .935]); m = turned(m, -.80 * open_, (1, 0, 0), hinge); m = turned(m, .85 * open_, (0, .50, .87), hinge); return turned(m, -.12 * open_, (0, 1, 0), hinge)


def engine(add):
    y0 = -1.60; a = np.linspace(-.35, PI + .35, 40); shell = [(.165 * np.cos(q), .655 + .165 * np.sin(q)) for q in a] + [(-.225, .520), (-.225, .470), (.225, .470), (.225, .520)]
    add('engine/paint', slab(shell, .130, frame((0, y0, 0), (-1, 0, 0), (0, 0, 1)), .012)); add('engine/metal_dark', lathe([(.128, -.072), (.128, -.066), (.118, -.066)], (0, y0, .655), 1, 48)); ring, turning = fan(0, y0 - .070, .655, .115, 13, .5); add('engine/metal_dark', ring); add('engine/fan', *turning)
    add('engine/metal', lathe([(.001, -.190), (.040, -.190), (.052, -.178), (.052, -.02)], (0, y0 - .02, .655), 1, 32)); add('engine/metal_dark', *[lathe([(r0, -.020), (r0, -.012), (r0 * .82, 0), (r0, .012), (r0, .020), (.002, .020)], (0, y0 - .245, z), 1, 36) for r0, z in ((.052, .655), (.082, .440))], *[lathe([(.001, -.024), (r0, -.020)], (0, y0 - .245, z), 1, 36) for r0, z in ((.050, .655), (.080, .440))])
    t = np.linspace(0, 2 * PI, 60); add('engine/trim', ring_tube([((.048 if np.sin(q) > 0 else .076) * np.cos(q), y0 - .245, (.655 if np.sin(q) > 0 else .440) + (.048 if np.sin(q) > 0 else .076) * np.sin(q)) for q in t[:-1]], .008, 6))
    add('engine/metal', block((0, y0 - .09, .440), (.150, .150, .075), .012)); fin = [block((x, y0 - .08, .440), (.0035, .135, .068), .001) for x in np.linspace(.165, .275, 8)]; add('engine/metal_dark', *[twin(m) for m in fin]); add('engine/metal', twin(block((.305, y0 - .08, .440), (.024, .150, .060), .012)))
    for dy in (-.02, -.13): add('engine/chrome', twin(moved(lathe([(.030, 0), (.024, .035), (.026, .060), (.044, .092), (.040, .092), (.022, .05)], (0, 0, 0), 2, 24), (.275, y0 + dy, .545)))); add('engine/metal', twin(tube([(.275, y0 + dy, .55), (.262, y0 + dy, .50)], .022, 12)))
    for dy, z in ((-.02, .385), (-.15, .385)): add('engine/metal_dark', twin(tube([(.300, y0 + dy, z), (.300, y0 + dy - .03, .325), (.24, -1.86, .300), (.150, -1.93, .305), (.088, -1.99, .330)], .021, 12)))
    add('engine/metal', twin(tube([(.088, -1.95, .315), (.088, -2.06, .325), (.092, -2.250, .345)], (.030, .034, .043), 24))); add('engine/dark', twin(aim(lathe([(.036, 0), (.0002, .001)], (0, 0, 0), 2, 20), (.004, -.19, .020), (.092, -2.2515, .3452))))


WHEEL = dict(dish=[(0, .30), (.26, .30), (.36, .20), (.62, .36), (.88, .28), (1, .10)], holes=(7, .64, .130, .235, 2.0, 0), nuts=5, cap=(.040, .024))


def bits(add, real=False):
    wheels4(add, XW, YW, R, W, .200, WHEEL); flaps(add, (.655, .690), YW, R, (.10, .12), high=.27, low=.055)
    c = case(); add('bootlid/paint', twin(c)); engine(add)
    s_ = outline(lambda a, b: np.maximum(np.abs(a) - lid_edge(b), np.abs(b - (LID_TOP + LID_FOOT) / 2) - (LID_TOP - LID_FOOT) / 2), (0, .67), 200); add('body/trim', seal(shut, s_, -1.5, -1, .0125))      # rubbers round the engine bay and the screens
    for f, y, look in ((REAR, -.8, -1), (SCREEN, .25, 1)): add('body/trim', seal(middle, outline(lambda a, b: f(a, y, b) - .005, (0, 1.12), 160), y, look, .0125))
    # eyes with lids, a cooler behind the smile
    p, z = EYE + (0, .004, 0), unit(LOOK); lamp_round(add, p, z, .100, deep=.03, bezel=.014, real=real); a = np.linspace(.30, PI - .30, 25); X = unit(np.cross(z, (0, 0, 1))); Y = np.cross(X, z); w = .25 + .75 * np.maximum(0, np.sin((a - .30) / (PI - .60) * PI)) ** .6
    add('lamps/paint', twin(rings([[p + X * r * np.cos(b) + Y * r * np.sin(b) + z * (d * k) for b, k in zip(a, w)] for r, d in ((.114, -.03), (.117, .034), (.121, .038), (.125, .032), (.125, -.03))], closed=False)))      # a brow over each eye
    # three spots of light on every back wing, one in the middle of the back
    for x, zz, r, k in ((.590, .640, .036, 'taillamp'), (.650, .555, .030, 'amber'), (.545, .553, .028, 'taillamp')): f, n = seat(rear, (x, -1.95, zz)); lamp_round(add, f, n * (1, 1, .5), r, lens=k, bezel=.007, real=real)
    p, n = seat(front, (.575, 1.93, .475)); lamp_round(add, p, n, .030, lens='amber', bezel=.007, real=real); p, n = seat(rear, (.570, -2.04, .400)); lamp_round(add, p, n, .020, lens='white', bezel=.006, real=real)
    # gutter over the door, handle, mirrors, wipers, tow loops, a bar before the engine
    add('body/chrome', twin(edge(middle, [(.6, float(GY(t)), float(GZ(t))) for t in np.linspace(0, 8, 60)], .0065, .004)))
    add('door_F?/chrome', twin(edge(F, [(.7, y, .890) for y in np.linspace(-.300, -.190, 6)], .008, .013))); mirror(add, (.800, .500, 1.075), (.622, .500, .985), (.066, .028, .054), True)
    for x in () if real else (.02, .36): add('wiper/trim', edge(F, [(x - .34 * k + .02, .80 - .06 * k, 1.000 + .075 * k) for k in np.linspace(0, 1, 9)], .0045, .009, 6))
    tow(add, (0, 1.80, .295), (0, 1, 0), .055); tow(add, (.33, -1.93, .300), (0, -1, 0), .055); add('bumper_R/metal', tube([(-.50, -1.93, .43), (-.47, -2.05, .43), (-.40, -2.155, .43), (.40, -2.155, .43), (.47, -2.05, .43), (.50, -1.93, .43)], .019, 14), twin(tube([(.26, -2.150, .43), (.26, -1.98, .30)], .014, 10)))


if __name__ == '__main__': build('ladybird', body, bits, F=F)
