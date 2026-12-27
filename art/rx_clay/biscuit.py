"""Tuppence Biscuit in clay: a tiny hatch of the 1960s whose roof is the lid of a biscuit tin; its grille is pressed from sheet metal, with rows of holes and a frame that is gently scalloped. python3 biscuit.py [cell]"""
from claykit import *

YW, XW, R, W = 1.015, .628, .255, .180                                      # wheels: place along the car, middle of the tyre, radius, width
NOSE, TAIL, BELT = 1.485, -1.500, .835
half = Curve((1.50, .600), (1.2, .640), (.6, .668), (0, .675), (-.8, .668), (-1.2, .645), (-1.55, .600))
bend = Curve((.13, -.050), (.30, -.012), (.52, 0), (.70, -.010), (.86, -.040), (1.0, -.09))      # the flank from its foot to the belt
lower = solid(lambda x, y: Curve((1.5, .690), (1.2, .770), (.8, .815), (.5, .850), (-1.0, .860), (-1.55, .830))(y) - .035 * (x / .6) ** 2, lambda y, z: half(y) + bend(z), lambda x, z: NOSE - .060 * (np.abs(x) / .62) ** 3 - .55 * np.maximum(0, z - .52) ** 2 - 1.1 * np.maximum(0, .36 - z) ** 2, lambda x, z: TAIL + .055 * (np.abs(x) / .62) ** 3 + .75 * np.maximum(0, z - .50) ** 2 + 1.1 * np.maximum(0, .38 - z) ** 2, lambda x, y: .150 + 0 * y, .10, .13)
wing = loft(.30, 1.492, .478, Curve((1.5, .118), (1.2, .150), (.7, .160), (.30, .14)), Curve((1.5, .735), (1.30, .792), (1.0, .832), (.6, .845), (.3, .82)), .58, .36, nt=2.5, nb=3, cap=(.5, .09))      # the front wings stand higher than the bonnet and carry the lamps

# ---- the cabin, and its roof: the lid
UP = lambda z: np.maximum(z, .80) - .82                                  # below the belt the cabin stands upright inside the body
cab_side = lambda y, z: .626 - .035 * (y / 1.2) ** 2 - .235 * UP(z) - .10 * np.maximum(0, z - 1.1) ** 2
screen = lambda x, z: .735 - .74 * UP(z) - .135 * (x / .55) ** 2
hatch = lambda x, z: -1.375 + .50 * UP(z) + .110 * (x / .55) ** 2
S_, N_, B_ = inside(cab_side), behind(screen), ahead(hatch)
def plan(x, y, z): return meet(meet(S_(x, y, z), N_(x, y, z), .11), B_(x, y, z), .13)
roof = below(lambda x, y: 1.318 - .030 * (y + .30) ** 2 - .040 * (x / .55) ** 2)
LID = 1.222
def cabin(x, y, z): return np.maximum(meet(plan(x, y, z), roof(x, y, z), .07), .40 - z)
RIM = lambda x, y: plan(np.abs(x), y, LID + 0 * x) - .024                   # seen from above, the lid stands out all round
def lid(x, y, z): f = meet(meet(np.maximum(plan(x, y, z), plan(x, y, LID + 0 * z)) - .024, roof(x, y, z) - .012, .040), LID - z, .008); return raised(f, np.maximum(plan(x, y, LID + 0 * z) + .085, 1.25 - z), .013, .030)

WHEEL = dict(dish=[(0, .62), (.30, .60), (.42, .50), (.72, .64), (.86, .52), (1, .30)], holes=(10, .67, .105, .17, 2.2, 0), nuts=4, cap=(.030, .016))
arch = [flare(s * YW, R, .300, .058, .742, .046, .150, inner=.45, k=.024) for s in (1, -1)]
WELL = wells(YW, R, .300, .400, .420, .500, skin=.03)
def PANEL(a, b, wx=.290, wz=.122): return poly(a, b, rrect(wx, wz, .04, 5))
def GRILLE(x, y, z): return np.maximum(PANEL(x, z - .505), 1.30 - y)
def MOUTH(x, y, z): return box(x, y - 1.46, z - .262, .30, .10, .038, .030)
def SCREEN(x, y, z): return np.maximum(poly(x, z, [(-.505, .872), (.505, .872), (.440, 1.192), (-.440, 1.192)], .05), .10 - y)
def REAR(x, y, z): return np.maximum(poly(x, z, [(-.445, .915), (.445, .915), (.405, 1.182), (-.405, 1.182)], .065), y + 1.0)
def PANE1(x, y, z): return np.maximum(poly(y, z, [(.490, .880), (-.300, .880), (-.300, 1.190), (.262, 1.190)], .035), .3 - x)
def PANE2(x, y, z): return np.maximum(poly(y, z, [(-.375, .880), (-1.085, .880), (-1.000, 1.190), (-.375, 1.190)], .045), .3 - x)
def GLASS(x, y, z): return np.minimum(np.minimum(SCREEN(x, y, z), REAR(x, y, z)), np.minimum(PANE1(x, y, z), PANE2(x, y, z)))
def REAL_DOOR(y, z): return poly(y, z, [(.640, .235), (.690, .55), (.655, .800), (.518, .876), (.290, 1.196), (.270, 1.40), (-.338, 1.40), (-.338, .235)], .012)      # one that opens: its frame stays beside the windscreen
def DOOR(y, z): return poly(y, z, [(.640, .235), (.690, .55), (.655, .84), (.350, 1.40), (-.338, 1.40), (-.338, .235)], .035)


def whole(x, y, z):
    f = join(lower(x, y, z), wing(x, y, z), .035); f = join(f, cabin(x, y, z), .030)
    for a in arch: f = join(f, a(x, y, z), .018)
    f = sunk(f, GLASS(x, y, z), .012, .012); f = sunk(f, GRILLE(x, y, z), .035, .008); f = carve(f, MOUTH(x, y, z), .015)
    return join(f, lid(x, y, z), .004)
def F(x, y, z): f = whole(x, y, z); return carve(f, WELL(x, y, z, f), .012)


def body(h, real=False):
    """real: for the car itself, with a lid over the engine that can come off, holes for the lamps, and no board, which is painted"""
    b = Body(F, (-1.60, 1.56, .78, .14, 1.36), h); up = lambda x, y, z: (z > .84) & (z < LID)
    b.mark('trim', lambda x, y, z: GLASS(x, y, z) - .009, up); b.mark('glass', lambda x, y, z: GLASS(x, y, z) + .014, up); b.mark('wing', lambda x, y, z: LID - .014 - z, lambda x, y, z: z > LID - .04)      # the lid has a colour of its own
    b.mark('dark', lambda x, y, z: np.minimum(GRILLE(x, y, z), MOUTH(x, y, z)) - .004, lambda x, y, z: (y > 1.25) & (x < .36) & (z < .68)); b.mark('dark', lambda x, y, z: np.maximum(WELL(x, y, z, whole(x, y, z)) - .004, x - .73)); b.mark('dark', lambda x, y, z: z - .170, lambda x, y, z: z < .22)
    if real: b.mark('hole', lambda x, y, z: np.hypot(x - .478, z - .636) - .078, lambda x, y, z: (y > 1.35) & (x > .38)); b.line(lambda x, y, z: z - .664, lambda x, y, z: (y > 1.35) & (x < .345) & near(z, .62, .72))
    else: b.mark('white', lambda x, y, z: poly(y, z, [(.250, .420), (-.250, .420), (-.250, .760), (.250, .760)], .025), lambda x, y, z: (x > .5) & near(y, -.35, .35) & near(z, .36, .80))
    L = b.line; L(lambda x, y, z: (REAL_DOOR if real else DOOR)(y, z), lambda x, y, z: (x > .45) & (z < LID - (.002 if real else .02)) & (y < .8) & (y > -.45)); L(lambda x, y, z: x - .325 - .05 * step(1.45, .6, y), lambda x, y, z: (z > .62) & near(y, .60 if real else .72, 1.50) & near(x, .28, .42)); L(lambda x, y, z: y - .742 + .10 * (x / .4) ** 2, lambda x, y, z: (z > .7) & near(y, .55, .80) & (x < .376))
    L(lambda x, y, z: poly(x, z, [(-.40, .40), (.40, .40), (.43, .800), (-.43, .800)], .05), lambda x, y, z: (y < -1.2) & (x < .5) & near(z, .3, .86)); return b.done()


def bits(add, real=False):
    wheels4(add, XW, YW, R, W, .142, WHEEL)
    flaps(add, XW + .01, YW, R, .092, high=.235, low=.050)
    # the grille: a sheet pressed full of holes in a frame whose edge is gently scalloped; the second look finds the biscuit
    y = lambda x: NOSE - .060 * (np.abs(x) / .62) ** 3; L = np.array(rrect(.292, .122, .034, 9)); d = np.linalg.norm(np.roll(L, -1, 0) - L, axis=1); s = np.concatenate([[0], np.cumsum(d)]); T = 34; u = np.linspace(0, s[-1], T * (6 if real else 10), endpoint=False); Q = np.concatenate([L, L[:1]]); at = np.stack([np.interp(u, s, Q[:, i]) for i in (0, 1)], 1); n = np.roll(at, -1, 0) - np.roll(at, 1, 0); n = np.stack([n[:, 1], -n[:, 0]], 1) / np.linalg.norm(n, axis=1, keepdims=True); wave = .5 - .5 * np.cos(2 * PI * T * u / s[-1])
    ring = lambda out, e, k=0: [(q[0], y(q[0]) + e, .505 + q[1]) for q in at + n * (out + k * wave)[:, None]]; add('bumper_F/chrome', rings([ring(o + 0 * u, e, k) for o, e, k in ((.002, -.012, .0095), (.002, .006, .0095), (-.001, .0105, .0085), (-.007, .0125, .0050), (-.014, .0115, 0), (-.019, .006, 0), (-.020, -.012, 0))]))
    add('bumper_F/rim', rings([[(q[0] * k, y(q[0] * k) + e, .505 + q[1] * k) for q in at + n * -.018] for k, e in ((1, -.010), (.965, -.006), (.93, .001), (.90, .003), (.5, .003), (.002, .003))]))
    for i, z in enumerate((-.066, -.022, .022, .066)):
        for x in (np.linspace(-.2310, .2310, 12) if i % 2 == 0 else np.linspace(-.2100, .2100, 11)): p = (x, y(x) + .0032, .505 + z); add('bumper_F/rim', moved(aim(lathe([(.0158, -.0004), (.0146, .0012), (.0128, .0008), (.0118, -.0020)], (0, 0, 0), 2, 10 if real else 20), (0, 1, 0), (0, 0, 0)), p)); add('bumper_F/dark', moved(aim(lathe([(.0120, .0004), (.0002, .0004)], (0, 0, 0), 2, 10 if real else 20), (0, 1, 0), (0, 0, 0)), p))
    add('body/chrome', ring_tube([(*p, LID) for p in outline(RIM, (0, -.35))], (.014, .012)))
    lamp_round(add, (.478, 1.476, .636), (.02, 1, .03), .080, real=real); lamp_round(add, (.478, 1.476, .468), (.04, 1, 0), .028, ring='metal', lens='amber', real=real)
    for z, k, r in ((.700, 'taillamp', .044), (.592, 'amber', .032)): p, n = seat(F, (.530, -1.48, z)); lamp_round(add, p, n, r, lens=k, real=real)
    add('lamps/' + ('lamp_brake' if real else 'taillamp'), slab(rrect(.09, .014, .006), .012, frame((0, -1.222, 1.155), (-1, 0, 0), (0, .45, 1))))
    # a strap over the bonnet with a buckle a child can see, as on any car of its time
    for x in (-.17, .17): add('bonnet/strap', ribbon(F, [(x, y, .9) for y in np.linspace(.70, 1.36, 14)] + [(x, 1.440, .745), (x, 1.472, .700)], (1, 0, 0), .042, .007)); q, n = seat(F, (x, 1.476, .694)); add('bonnet/chrome', block(q + n * .004, (.029, .0085, .0065), .002, (1, 0, 0), np.cross(n, (1, 0, 0)), r=.004))      # their feet are fixed above the grille
    for x in (-.17, .17):
        p = stick(F, [(x, 1.18, .8)], .009)[0]; n = slope(F, p); X = np.array((1., 0, 0)); Y = unit(np.cross(n, X)); fr = frame(p, X, Y); e = rrect(.034, .028, .010, 4); add('bonnet/chrome', tube([fr(*q, .002) for q in e + e[:1]], .0052, 8), tube([fr(0, -.028, .003), fr(0, .020, .004)], .004, 6))
    # a stubby pipe, tow loops, handles, mirrors, wipers
    add('bumper_R/metal', lathe([(.034, .14), (.034, -.01), (.030, -.012), (.029, .10), (.001, .10)], (-.16, -1.555, .205), 1, 28)); add('bumper_R/metal_dark', lathe([(.052, .28), (.058, .26), (.058, .10), (.034, .09)], (-.16, -1.555, .205), 1, 28)); tow(add, (.33, 1.440, .205), (0, 1, 0), .055); tow(add, (.30, -1.455, .225), (0, -1, 0), .055)
    add('door_F?/chrome', twin(edge(F, [(.68, y, .800) for y in np.linspace(-.275, -.175, 6)], .0075, .012))); mirror(add, (.755, .500, .930), (.635, .520, .850), (.066, .030, .066), True)
    for x in () if real else (.04, .34): add('wiper/trim', edge(F, [(x - .36 * k + .05, .72 - .06 * k, .872 + .055 * k) for k in np.linspace(0, 1, 9)], .0045, .009, 6))


def lift(node, p):
    """hard round a bend to the right: the body leans to its left, the front wheels steer, the inner back wheel hangs 12 cm in the air"""
    if node.startswith('wheel_F'): s = 1 if node.endswith('R') else -1; p = spin(p, -.40, (0, 0, 1), (s * XW, YW, R))
    if node in ('wheel_FR', 'wheel_FL', 'wheel_RL', 'flap_none'): return p + (0, 0, .0)
    lean = .068; pitch = -.028; pivot = (-XW, 0, R); q = spin(p, -lean, (0, 1, 0), pivot); q = spin(q, pitch, (1, 0, 0), (0, YW, R))
    return q + (0, 0, .0) if node != 'wheel_RR' else q + (0, 0, .120 - (spin(spin(np.array([[XW, -YW, 0.]]), -lean, (0, 1, 0), pivot), pitch, (1, 0, 0), (0, YW, R))[0, 2]))


if __name__ == '__main__': build('biscuit', body, bits, dict(lift=lift), F=F)
