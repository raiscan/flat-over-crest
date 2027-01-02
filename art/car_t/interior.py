"""Cabin of the Peregrine: one lies in the needle and looks out between the two front wheels. A large rev counter in the middle, speed and boost beside it, and on the shelf a falcon chick, all down and eyes, that wobbles in every bend."""
from fit import *
EYE = Vector((0, -.220, .815))                                               # the game looks from 5 cm above this
HUB, TILT = Vector((0, .110, .660)), 20
COL = Vector((0, -math.cos(rad(TILT)), math.sin(rad(TILT)))); WU = Vector((0, math.sin(rad(TILT)), math.cos(rad(TILT)))); WHEEL = frame(Vector((1, 0, 0)), WU, COL, HUB)
RIM, RT, OPEN = .1450, .0150, 46                                            # radius, thickness; the rim ends this many degrees above the horizontal
NODE_MATRIX = {}
SPAL = {'suit': (0.25, 0.75), 'black': (0.625, 0.125), 'white': (0.75, 0.375), 'red': (0.875, 0.125)}
VINYL, MID, SIDE, LINING, HIDE, CARPET = LEATHER, px(0, 320, 1024, 416, 2), px(0, 416, 1024, 512, 2), SUEDE, TAN, px(0, 800, 1024, 896, 2)
EP = {n: ((i + .5) / 16, 1 - 913 / 1024) for i, n in enumerate(('pillar', 'down', 'biscuit', 'tea', 'scarlet', 'ink', 'jam', 'tape', 'sugar', 'note', 'amber', 'rubber', 'chalk', 'grey', 'blue', 'gold'))}
DY, DZ = .330, .7080                                                         # where the instruments stand
DIALS = {'needle_rpm': (0, DZ, .0560), 'needle_speed': (.1010, DZ - .012, .0370)}; BOOST = (-.1010, DZ - .012, .0370)
def pod(x, z): return facing((x, DY - (DZ - z) * math.tan(rad(16)), z), 16)


def tub(b):
    lining(b, lambda x, y, z: (x < .34) & (z > .60) & (y > -.98) & (y < 1.30), lambda x, y, z: K.poly(y, z, D.DROP), EP['pillar'])
    half = K.Curve((1.25, .140), (.80, .200), (.30, .268), (-.20, .295), (-.65, .262), (-.95, .200)); top = K.Curve((1.25, .580), (.80, .670), (.30, .735), (-.20, .775), (-.65, .830), (-.95, .860)); foot = K.Curve((1.25, .315), (.90, .255), (.50, .190), (.20, .172), (-.30, .172), (-.95, .172)); R = []
    for y in np.linspace(1.25, -.95, 26): w, t, f = float(half(y)), float(top(y)), float(foot(y)); s = [(w + .030, t), (w + .004, t - .012), (w, t - .05), (w, f + .13), (w - .012, f + .045), (w - .050, f + .006), (0, f)]; s = s[:2] + [(min(x, D.flank_of(y, z) - .009) if x else x, z) for x, z in s[2:]]; R.append([(x, y, z) for x, z in s] + [(-x, y, z) for x, z in s[-2::-1]])
    b.grid(R, 'interior').orient_last(lambda c: Vector((0, c.y, .60)) - c).pal(EP['ink']); b.grid([[(x, 1.245, z) for x in np.linspace(-.14, .14, 3)] for z in (.315, .45, .58)], 'interior').orient_last(lambda c: Vector((0, -1, 0))).pal(EP['ink'])
    for x in (-.055, .055): M = T((x, .930, .420)) @ RX(rad(66)); slab(b, M, rounded(.062, .110, .010), -.004, .004, 'metal_bright', MP['silver'], bevel=.002); b.tube([(x, .945, .39), (x, .985, .27)], .008, 'metal_dark', segs=8)


def seat(b): bucket(b, 0, MID, SIDE, EP['amber'], K=[(.190, .330, .160, .020), (.090, .312, .172, .045), (-.070, .262, .178, .065), (-.250, .238, .176, .075), (-.360, .272, .176, .085), (-.440, .375, .178, .090), (-.505, .505, .188, .095), (-.562, .625, .194, .080), (-.604, .728, .170, .050), (-.632, .795, .130, .030), (-.650, .852, .110, .016), (-.658, .886, .090, .008)])


def dashboard(b):
    xs = np.linspace(-1, 1, 21); w = lambda y: float(K.Curve((.80, .200), (.30, .258), (-.20, .272))(y)) + .012; bulge = lambda x: .050 * (1 - min(1, abs(x) / .165) ** 4)      # a low shelf that rises over the dials
    b.grid([[(u * w(y), y, z + bulge(u * w(y)) * k) for u in xs] for y, z, k in ((.86, .668, 0), (.60, .706, .55), (.40, .728, 1), (.335, .732, 1.05), (.318, .728, 1.05), (.316, .716, 1.0), (.345, .700, .9), (.36, .62, 0), (.37, .56, 0))], 'interior').orient_last(lambda c: Vector((0, -.4, 1)) if c.z > .725 else Vector((0, -1, .1))).pal(EP['ink'])
    M = pod(0, DZ); o = smooth([(-.146, -.026), (-.142, .018), (-.100, .034), (-.058, .050), (0, .0625), (.058, .050), (.100, .034), (.142, .018), (.146, -.026), (.100, -.052), (0, -.0650), (-.100, -.052), (-.146, -.026)], 52)[:-1]; slab(b, M, [tuple(p) for p in o], -.050, -.0005, 'interior', IP['black'], bevel=.003)
    for (x, z, r), face in ((DIALS['needle_rpm'], D_TACH), (DIALS['needle_speed'], D_SPEED), (BOOST, D_SM[0])): dial(b, pod(x, z), r, face, ring='gun', segs=40, depth=.008, k=1.08)
    needle(b, pod(BOOST[0], BOOST[1]), BOOST[2], 150, DP['orange'], hub='black', wide=.0030, lift=.0036); plate(b, facing((0, .352, .640), 8), .120, .040, D_PLAQUE)
    for s in (-1, 1):
        M = facing((s * .2620, .06, .600), 0, -s * 90); slab(b, M, rounded(.120, .062, .008), -.002, .009, 'interior', IP['black'], bevel=.002)
        if s < 0: plate(b, M @ T(0, 0, .0094), .110, .055, D_TRIP)
        else: plate(b, M @ T(0, .016, .0094), .108, .0135, D_LABELS); [toggle(b, M @ T(-.036 + .024 * k, -.012, .009), up=k % 2 == 0, metal='silver', s=.75) for k in range(4)]
    M = T((.232, .205, .7450)); b.lathe([(.030, -.030), (.031, -.006), (.028, .000), (.0002, .001)], M, 'interior', segs=20).pal(IP['black'])      # the perch of the chick


def chick():
    """a falcon chick: a ball of white down with large dark eyes and a small hooked beak; it stands on a spring"""
    b = MB('wobble_chick'); F_ = Vector((.232, .205, .7460)); NODE_MATRIX['wobble_chick'] = T(F_); M = T(F_) @ RZ(rad(38)); b.sphere(1.0, M @ T(0, 0, .026), 'interior', u=18, v=12, scale=(.027, .025, .029)).pal(EP['down']); b.sphere(1.0, M @ T(0, -.004, .061), 'interior', u=18, v=12, scale=(.0205, .0200, .0195)).pal(EP['down'])
    for s in (-1, 1): b.sphere(1.0, M @ T(s * .0088, -.0205, .0640), 'visor', u=10, v=8, scale=(.0046, .0034, .0050)); b.sphere(1.0, M @ T(s * .0225, .002, .030) @ RY(s * .25), 'interior', u=10, v=8, scale=(.0070, .0150, .0190)).pal(EP['chalk']); b.sphere(1.0, M @ T(s * .010, -.013, .001), 'interior', u=8, v=6, scale=(.0070, .0110, .0035)).pal(EP['amber'])
    b.tube([M @ Vector(p) for p in ((0, -.0225, .0590), (0, -.0290, .0575), (0, -.0310, .0520))], .0040, 'interior', segs=7, scale=[1.0, .75, .15]).pal(EP['grey']); b.done(sharp=60)


def steering_wheel():
    b = MB('steering_wheel'); M = WHEEL; NODE_MATRIX['steering_wheel'] = NODE_MATRIX['hands'] = M; at = lambda a: Vector((RIM * math.cos(rad(a)), max(-.104, RIM * math.sin(rad(a))), 0)); A = np.linspace(-180 - OPEN, OPEN, 46)
    tubeuv(b, [M @ at(a) for a in A], RT, rect=HIDE, ulen=.36, segs=14, up=COL); [b.sphere(RT, T(M @ at(a)), 'interior', u=12, v=8).pal(EP['amber']) for a in (A[0], A[-1])]
    for sx in (-1, 1): slab(b, M, [(sx * x, y) for x, y in ((.030, .026), (.030, -.030), (.136, -.020), (.136, .030))][::sx], -.006, .002, 'metal_dark', None, bevel=.002)
    slab(b, M, rounded(.128, .090, .020, 5), -.020, .008, 'interior', IP['black'], bevel=.004); disc(b, M @ T(0, .012, 0), .024, D_EMBLEM, .0086, 28)
    for x, c in ((-.046, 'red'), (.046, 'cream')):
        for y in (.018, -.018): b.lathe([(.0088, .007), (.0088, .0115), (.0072, .0130), (.0002, .0134)], M @ T(x, y, 0), 'interior', segs=14).pal(IP[c])
    b.lathe([(.022, -.018), (.022, -.085), (.0002, -.088)], M, 'metal_dark', segs=18); b.done(sharp=40)


def needles():
    for node, (x, z, r) in DIALS.items(): M = pod(x, z); NODE_MATRIX[node] = M; b = MB(node); needle(b, M, r, 225, DP['orange'], hub='black', wide=.0040 if node == 'needle_rpm' else .0030, lift=.0042); b.done(sharp=40)


GLOVES = dict(palm=('interior', HIDE), back=('interior', SIDE), pad=('interior', HIDE), thread=EP['amber'], strap=('interior', IP['black']), button='chrome', band=SPAL['red'], sleeve=SPAL['suit'])


def hands():
    b = MB('hands')
    for sx in (1, -1): glove(b, WHEEL, RIM, RT, sx, 16, Vector((sx * .252, -.190, .570)), GLOVES)
    b.done(sharp=50)


def driver():
    b = MB('crew_driver'); hip = Vector((0, -.225, .355)); NODE_MATRIX['crew_driver'] = T(hip); q = WHEEL @ Vector((RIM * math.cos(rad(27)), RIM * math.sin(rad(27)), .02))
    figure(b, 0, hip, Vector((0, -.445, .660)), Vector((0, -.345, .862)), (.252, -.170, .570), (q.x, q.y, q.z), (.085, .300, .480), (.065, .800, .400), (.060, -.60, .740), SPAL, thick=.92); b.done(sharp=50)


def build_all(): b = MB('interior'); tub(b); seat(b); dashboard(b); b.done(sharp=40); chick(); steering_wheel(); needles(); hands(); driver()
