"""Cabin of the Gale: light, dry and bright. One seat in the middle, one big rev counter, one small speedometer, and a barometer that has made up its mind. An umbrella is strapped to the wall: one never knows."""
from fit import *
EYE = Vector((0, -.070, .985))
HUB, TILT = Vector((0, .280, .772)), 22
COL = Vector((0, -math.cos(rad(TILT)), math.sin(rad(TILT)))); WU = Vector((0, math.sin(rad(TILT)), math.cos(rad(TILT)))); WHEEL = frame(Vector((1, 0, 0)), WU, COL, HUB)
RIM, RT = .1680, .0145
NODE_MATRIX = {}
SPAL = {'suit': (0.25, 0.75), 'black': (0.625, 0.125), 'white': (0.75, 0.375), 'red': (0.875, 0.125)}
VINYL, MID, SIDE, LINING, HIDE, CARPET = LEATHER, px(0, 320, 1024, 416, 2), px(0, 416, 1024, 512, 2), SUEDE, TAN, px(0, 800, 1024, 896, 2)
EP = {n: ((i + .5) / 16, 1 - 913 / 1024) for i, n in enumerate(('pillar', 'cream', 'biscuit', 'tea', 'scarlet', 'ink', 'jam', 'tape', 'sugar', 'note', 'amber', 'rubber', 'chalk', 'grey', 'blue', 'gold'))}
DY, DZ = .470, .8080                                                         # where the instruments stand
DIALS = {'needle_rpm': (0, DZ, .0640), 'needle_speed': (.1220, DZ - .010, .0440)}; BARO = (-.1220, DZ - .010, .0440)
def pod(x, z): return facing((x, DY - (DZ - z) * math.tan(rad(20)), z), 20)


def tub(b):
    head = lambda x, y, z: (x < .62) & (z > .76) & (y > -.98) & (y < 1.16); pane = lambda x, y, z: np.minimum(D.SCREEN(x, y, z), np.where(x > .28, D.PANE(x, y, z), 9)); shell = lambda x, y, z: K.join(D.hull(x, y, z), D.dome(x, y, z), .120)
    lining(b, head, lambda x, y, z: np.minimum(pane(x, y, z), .005 + D.DOOR(x, y, z)), EP['pillar'], keep=.12, F=shell)
    for s, n in ((1, 'door_FR'), (-1, 'door_FL')): c = MB(n); lining(c, head, lambda x, y, z: np.minimum(pane(x, y, z), .023 - D.DOOR(x, y, z)), EP['pillar'], deep=.0125, keep=.12, F=shell, side=s); c.done(sharp=60)      # what is over a door goes up with it, 18 mm past the shut line
    half = K.Curve((1.45, .30), (1.0, .38), (.50, .47), (0, .510), (-.50, .490), (-.95, .400)); top = K.Curve((1.45, .60), (1.0, .70), (.50, .775), (0, .800), (-.50, .815), (-.95, .850)); R = []
    for y in np.linspace(1.45, -.95, 26): w, t = float(half(y)), float(top(y)); s = [(w + .10, t), (w + .02, t - .015), (w, t - .06), (w - .01, .32), (w - .03, .225), (w - .08, .176), (.12, .168), (0, .168)]; R.append([(x, y, z) for x, z in s] + [(-x, y, z) for x, z in s[-2::-1]])
    b.grid(R, 'interior').orient_last(lambda c: Vector((0, c.y, .60)) - c).pal(EP['pillar']); b.grid([[(x, 1.445, z) for x in np.linspace(-.32, .32, 5)] for z in (.165, .38, .60)], 'interior').orient_last(lambda c: Vector((0, -1, 0))).pal(EP['ink'])
    b.grid([[(x, -.945, z) for x in np.linspace(-.45, .45, 7)] for z in (.165, .50, .86)], 'interior').orient_last(lambda c: Vector((0, 1, 0))).pal(EP['pillar'])
    for x in (-.105, 0, .105): M = T((x, 1.090, .355)) @ RX(rad(64)); slab(b, M, rounded(.062, .110, .010), -.004, .004, 'metal_bright', MP['silver'], bevel=.002); b.tube([(x, 1.105, .33), (x, 1.15, .176)], .008, 'metal_dark', segs=8)
    for s in (-1, 1):                                                        # padded doors with a pull of leather
        P = [[(s * (.480 + .030 * math.sin(math.pi * v) - .035 * (abs(y - .10) / .5) ** 3), y, .52 + .20 * v) for y in np.linspace(.60, -.40, 15)] for v in np.linspace(0, 1, 6)]; sheet(b, P, rect=VINYL, ulen=.45, want=lambda c, s=s: Vector((-s, 0, .2))); tubeuv(b, [(s * .462, .22, .66), (s * .440, .16, .655), (s * .440, -.02, .655), (s * .462, -.08, .66)], .0095, rect=HIDE, ulen=.3, segs=8)


def seat(b): bucket(b, 0, MID, SIDE, EP['blue'], K=[(.300, .375, .180, .022), (.210, .360, .194, .050), (.050, .305, .200, .072), (-.120, .285, .198, .084), (-.225, .325, .196, .094), (-.300, .440, .198, .100), (-.365, .590, .208, .105), (-.425, .735, .214, .090), (-.465, .850, .188, .055), (-.490, .920, .146, .030), (-.505, .985, .120, .016), (-.512, 1.020, .098, .008)])


def dashboard(b):
    XS = np.linspace(-.520, .520, 27); yf = lambda x: .500 - .10 * (abs(x) / .52) ** 2.2; hood = lambda x: .050 * (1 - (abs(x) / .235) ** 4) if abs(x) < .235 else 0     # one calm shelf from door to door, that rises over the instruments like a wave
    P = [[(x, yf(x) + dy, .795 + dz + hood(x) * k) for x in XS] for dy, dz, k in ((.52, -.060, 0), (.25, .010, .5), (.08, .032, 1), (.0, .034, 1.05), (-.018, .028, 1.05), (-.020, .016, 1.0), (.012, .004, .9), (.030, -.10, 0), (.035, -.20, 0))]; b.grid(P, 'interior').orient_last(lambda c: Vector((0, -.4, 1)) if c.z > .80 and c.y > .46 else Vector((0, -1, .1))).pal(EP['ink'])
    M = pod(0, DZ); o = smooth([(-.176, -.030), (-.170, .022), (-.120, .040), (-.070, .058), (0, .0715), (.070, .058), (.120, .040), (.170, .022), (.176, -.030), (.120, -.060), (0, -.0740), (-.120, -.060), (-.176, -.030)], 56)[:-1]; slab(b, M, [tuple(p) for p in o], -.050, -.0005, 'interior', IP['black'], bevel=.003)
    for (x, z, r), face in ((DIALS['needle_rpm'], D_TACH), (DIALS['needle_speed'], D_SPEED), (BARO, D_SM[0])): dial(b, pod(x, z), r, face, ring='chrome', segs=44, depth=.009, k=1.08)
    needle(b, pod(BARO[0], BARO[1]), BARO[2], -28, DP['black'], hub='black', wide=.0034, lift=.0040)                              # it points at GALE and stays there
    M = facing((.300, .440, .735), 24, -14); slab(b, M, rounded(.150, .078, .010), -.010, .002, 'interior', IP['black'], bevel=.002); plate(b, M @ T(0, .006, .0024), .140, .0175, D_LABELS)
    for k in range(5): toggle(b, M @ T(-.056 + .028 * k, -.020, .002), up=k != 4, metal='silver', s=.75)
    M = facing((-.300, .440, .735), 24, 14); slab(b, M, rounded(.150, .080, .010), -.010, .002, 'interior', IP['black'], bevel=.002); plate(b, M @ T(0, 0, .0026), .138, .069, D_TRIP); plate(b, facing((0, yf(0) - .012, .716), 10), .110, .0366, D_PLAQUE)
    U = [Vector((-.452, .30, .335)), Vector((-.452, -.30, .300))]; d = (U[1] - U[0]).normalized(); b.tube([U[0], U[0] + d * .03, U[0] + d * .20, U[1]], 1.0, 'interior', segs=10, squash=(.021, .021), scale=[.25, .75, 1.0, .85]).pal(EP['blue']); b.tube([U[1], U[1] + d * .05, U[1] + d * .085 + Vector((0, 0, .012)), U[1] + d * .095 + Vector((0, 0, .040)), U[1] + d * .075 + Vector((0, 0, .062)), U[1] + d * .045 + Vector((0, 0, .060))], .0075, 'interior', segs=8).pal(IP['tan']); b.tube([U[0], U[0] - d * .035], .0035, 'metal_bright', segs=8).pal(MP['silver'])      # umbrella
    for f in (.28, .78): c = U[0].lerp(U[1], f); b.tube([c + Vector((-.030, 0, .02)), c + Vector((.0, 0, .024)), c + Vector((.024, 0, 0)), c + Vector((0, 0, -.024)), c + Vector((-.030, 0, -.02))], 1.0, 'interior', segs=6, squash=(.010, .0025)).pal(EP['scarlet'])


def steering_wheel():
    b = MB('steering_wheel'); M = WHEEL; NODE_MATRIX['steering_wheel'] = NODE_MATRIX['hands'] = M; at = lambda a: Vector((RIM * math.cos(rad(a)), max(-.128, RIM * math.sin(rad(a))), 0))
    tubeuv(b, [M @ at(a) for a in np.linspace(0, 360, 73)[:-1]], RT, rect=HIDE, ulen=.36, segs=14, up=COL, closed=True); stitch(b, [M @ (at(a) * (1 - RT / RIM) + Vector((0, 0, .004))) for a in np.linspace(0, 360, 90)], lambda c: (HUB - c).normalized() + COL * .3, step=.0110, l=.0085, w=.0020, h=.0012, slant=.75, uv=EP['blue'])
    for a in (0, 180, 270):
        Mi = M @ RZ(rad(a)); e = (.128 if a == 270 else RIM) - .008; slab(b, Mi, [(.026, -.017), (e, -.012), (e, .012), (.026, .017)], -.0045, -.0015, 'metal_bright', MP['silver'], bevel=.0008)
        for r in (.062, .090, .116): b.lathe([(.0072, -.0012), (.0002, -.0011)], Mi @ T(r, 0, 0), 'interior', segs=14).pal(IP['black'])
    b.lathe([(.040, -.030), (.043, -.012), (.041, .000), (.036, .003), (.0002, .0045)], M, 'interior', segs=36).pal(IP['black']); disc(b, M, .030, D_EMBLEM, .0052, 32); b.lathe([(.024, -.028), (.024, -.085), (.0002, -.088)], M, 'metal_dark', segs=18); b.done(sharp=40)


def needles():
    for node, (x, z, r) in DIALS.items(): M = pod(x, z); NODE_MATRIX[node] = M; b = MB(node); needle(b, M, r, 225, DP['red'], hub='black', wide=.0040 if node == 'needle_rpm' else .0034, lift=.0044); b.done(sharp=40)


GLOVES = dict(palm=('interior', HIDE), back=('interior', SIDE), pad=('interior', HIDE), thread=EP['blue'], strap=('interior', IP['black']), button='chrome', band=SPAL['red'], sleeve=SPAL['suit'])


def hands():
    b = MB('hands')
    for sx in (1, -1): glove(b, WHEEL, RIM, RT, sx, 14, Vector((sx * .305, -.075, .665)), GLOVES)
    b.done(sharp=50)


def driver():
    b = MB('crew_driver'); hip = Vector((0, -.070, .400)); NODE_MATRIX['crew_driver'] = T(hip); q = WHEEL @ Vector((RIM * math.cos(rad(27)), RIM * math.sin(rad(27)), .02))
    figure(b, 0, hip, Vector((0, -.305, .775)), Vector((0, -.225, .985)), (.305, -.050, .665), (q.x, q.y, q.z), (.110, .430, .510), (.090, .930, .330), (.065, -.46, .860), SPAL); b.done(sharp=50)


def codriver():
    """beside the driver and set back, shoulders behind the shoulders, as cars with the wheel in the middle have it; on the right, for the umbrella is on the left; low and leaning back, for the roof comes down there.
    Behind the driver's seat both seat and person bend towards the middle, for there the cabin grows narrow, and with the doors up one sees its wall from outside"""
    x = .340
    def bend(b):
        for v in b.bm.verts: t = min(1, max(0, (-.40 - v.co.y) / .45)); v.co.x -= .050 * t * t * (3 - 2 * t)
        b.done(sharp=40 if b.node[0] == 's' else 50)
    b = MB('seat_codriver'); bucket(b, x, MID, SIDE, EP['blue'], K=[(-.050, .300, .128, .020), (-.140, .285, .124, .036), (-.290, .235, .112, .050), (-.420, .218, .095, .056), (-.520, .242, .102, .066), (-.600, .335, .122, .072), (-.700, .465, .130, .070), (-.785, .585, .122, .058), (-.840, .680, .112, .038), (-.872, .750, .098, .022), (-.890, .805, .086, .014), (-.898, .840, .074, .008)])
    for sx in (-1, 1): b.box((.026, .30, .040), T((x + sx * .080, -.350, .185)), 'metal_dark')
    NODE_MATRIX['seat_codriver'] = T((x, -.420, .168)); bend(b)
    b = MB('crew_codriver'); hip = Vector((x, -.420, .325)); NODE_MATRIX['crew_codriver'] = T(hip)
    figure(b, x, hip, Vector((x, -.690, .660)), Vector((x - .002, -.640, .852)), ((.085, -.470, .465), (.155, -.470, .465)), (.080, -.250, .550), (.070, 0, .470), (.070, .420, .270), (.055, -.830, .700), SPAL, False, .85)
    b.box((.200, .010, .150), T((x, -.232, .562)) @ RX(-1.05), 'interior').pal(IP['paper']); bend(b)      # the notes


def build_all(): b = MB('interior'); tub(b); seat(b); dashboard(b); b.done(sharp=40); steering_wheel(); needles(); hands(); driver(); codriver()
