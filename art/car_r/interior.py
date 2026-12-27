"""Cabin of the Midge: a tub of carbon just wide enough for one. The wheel is open at the top, so that one sees the two dials under the low roof; beside the seat hangs a bottle against its own kind."""
from fit import *
EYE = Vector((0, -.260, .845))                                               # the driver sits in the middle and lies back; the game looks from 5 cm above this
HUB, TILT = Vector((0, .060, .690)), 24
COL = Vector((0, -math.cos(rad(TILT)), math.sin(rad(TILT)))); WU = Vector((0, math.sin(rad(TILT)), math.cos(rad(TILT)))); WHEEL = frame(Vector((1, 0, 0)), WU, COL, HUB)
RIM, RT, OPEN = .1450, .0150, 52                                            # radius, thickness; the rim ends this many degrees above the horizontal
NODE_MATRIX = {}
SPAL = {'suit': (0.25, 0.75), 'black': (0.625, 0.125), 'white': (0.75, 0.375), 'red': (0.875, 0.125)}
VINYL, MID, SIDE, LINING, HIDE, CARPET = LEATHER, px(0, 320, 1024, 416, 2), px(0, 416, 1024, 512, 2), SUEDE, TAN, px(0, 800, 1024, 896, 2)
EP = {n: ((i + .5) / 16, 1 - 913 / 1024) for i, n in enumerate(('pillar', 'lime', 'biscuit', 'tea', 'scarlet', 'ink', 'jam', 'tape', 'sugar', 'note', 'amber', 'rubber', 'chalk', 'grey', 'blue', 'gold'))}
DIALS = {'needle_rpm': (-.054, .7000, .0420), 'needle_speed': (.054, .7000, .0420)}      # power, speed: x, z, radius
def pod(x, z): return facing((x, .2150 - (.70 - z) * math.tan(rad(28)), z), 28)


def tub(b):
    head = lambda x, y, z: (x < .335) & (z > .60) & (y > -.98) & (y < .46); pane = lambda x, y, z: K.poly(y, z, D.VISOR, .035)
    c = MB('canopy'); lining(c, head, lambda x, y, z: np.minimum(pane(x, y, z), .013 - D.LID(x, y, z)), EP['pillar'], deep=.0125); c.done(sharp=60)      # over the head it goes up with the canopy, 8 mm past the shut line, so that no light comes in
    lining(b, head, lambda x, y, z: np.minimum(pane(x, y, z), .005 + D.LID(x, y, z)), EP['pillar'])
    half = K.Curve((1.20, .165), (.80, .215), (.30, .275), (-.20, .297), (-.60, .266), (-.95, .200)); top = K.Curve((1.20, .47), (.80, .57), (.45, .655), (.20, .700), (-.20, .715), (-.60, .735), (-.95, .800)); R = []
    for y in np.linspace(1.20, -.95, 24):                                     # walls and floor in one sheet, rounded at the foot
        w, t = float(half(y)), float(top(y)); s = [(w + .045, t), (w + .004, t - .012), (w, t - .05), (w, .30), (w - .012, .215), (w - .055, .172), (0, .165)]; R.append([(x, y, z) for x, z in s] + [(-x, y, z) for x, z in s[-2::-1]])
    b.grid(R, 'interior').orient_last(lambda c: Vector((0, c.y, .60)) - c).pal(EP['ink'])
    b.grid([[(x, 1.195, z) for x in np.linspace(-.165, .165, 3)] for z in (.165, .32, .47)], 'interior').orient_last(lambda c: Vector((0, -1, 0))).pal(EP['ink'])
    for x in (-.060, .060): M = T((x, .815, .330)) @ RX(rad(62)); slab(b, M, rounded(.066, .120, .010), -.004, .004, 'metal_bright', MP['silver'], bevel=.002); b.tube([(x, .83, .30), (x, .87, .175)], .008, 'metal_dark', segs=8)      # one pedal to go, one to stop


def seat(b): bucket(b, 0, MID, SIDE, EP['lime'], K=[(.130, .300, .160, .020), (.030, .285, .172, .045), (-.120, .240, .178, .065), (-.290, .226, .176, .075), (-.390, .268, .176, .085), (-.462, .380, .178, .090), (-.522, .520, .188, .095), (-.578, .650, .194, .080), (-.618, .760, .170, .050), (-.645, .830, .130, .030), (-.662, .890, .110, .016), (-.670, .925, .090, .008)])


def dashboard(b):
    o = smooth([(-.118, .012), (-.112, .044), (-.054, .0530), (0, .0480), (.054, .0530), (.112, .044), (.118, .012), (.100, -.052), (0, -.060), (-.100, -.052), (-.118, .012)], 40)[:-1]; M = pod(0, .700); slab(b, M, [tuple(p) for p in o], -.060, -.0005, 'interior', None, bevel=.004, rect=VINYL, ulen=.42)
    for n, (x, z, r) in DIALS.items(): dial(b, pod(x, z), r, D_TACH if n == 'needle_rpm' else D_SPEED, ring='gun', segs=36, depth=.008, k=1.10)
    plate(b, M @ T(0, -.0445, .0010), .150, .0125, D_LABELS)
    for x, m in ((-.219, 'bronze'), (-.194, 'silver'), (.194, 'silver'), (.219, 'silver')): toggle(b, facing((x, .175, .655), 40, -18 if x > 0 else 18), up=x > 0, metal=m, s=.8)
    b.tube([(-.24, .19, .640), (-.11, .225, .655), (.11, .225, .655), (.24, .19, .640)], .016, 'metal_dark', segs=12)      # the bar that carries all this
    M = facing((-.2480, .02, .560), 0, 90); slab(b, M, rounded(.105, .064, .008), -.002, .010, 'interior', IP['black'], bevel=.002); plate(b, M @ T(0, 0, .0104), .098, .049, D_TRIP)      # the clock of the stage
    M = T((.222, .135, .380)) @ RX(rad(-6)); b.lathe([(.0002, -.075), (.022, -.074), (.024, -.066), (.024, .040), (.018, .058), (.010, .064), (.010, .074)], M, 'interior', segs=20).pal(EP['lime']); b.lathe([(.0125, .070), (.0125, .092), (.0002, .094)], M, 'interior', segs=14).pal(EP['sugar'])      # a bottle that says NO BITE
    b.grid([[M @ Vector((-.0246 * math.cos(a), .0246 * math.sin(a), z)) for a in np.linspace(-1.1, 1.1, 9)] for z in (-.045, .030)], 'dash'); label_round(b, M, D_PLATE2)


def label_round(b, M, rect):
    """the label goes round the bottle"""
    Mi = M.inverted(); u0, v0, u1, v1 = rect
    for f in b.last:
        for lp in f.loops: q = Mi @ lp.vert.co; lp[b.uv].uv = (u0 + (u1 - u0) * (.5 - math.atan2(q.y, -q.x) / 2.2), v0 + (v1 - v0) * (q.z + .045) / .075)
    b.orient_last(lambda c: c - M @ Vector((0, 0, (Mi @ c).z)))


def steering_wheel():
    b = MB('steering_wheel'); M = WHEEL; NODE_MATRIX['steering_wheel'] = NODE_MATRIX['hands'] = M; at = lambda a: Vector((RIM * math.cos(rad(a)), max(-.108, RIM * math.sin(rad(a))), 0)); A = np.linspace(-180 - OPEN, OPEN, 46)
    tubeuv(b, [M @ at(a) for a in A], RT, rect=VINYL, ulen=.36, segs=14, up=COL); [b.sphere(RT, T(M @ at(a)), 'interior', u=12, v=8).pal(EP['lime']) for a in (A[0], A[-1])]
    for sx in (-1, 1): slab(b, M, [(sx * x, y) for x, y in ((.030, .026), (.030, -.030), (.136, -.020), (.136, .030))][::sx], -.006, .002, 'metal_dark', None, bevel=.002)
    slab(b, M, rounded(.128, .094, .020, 5), -.020, .008, 'interior', IP['black'], bevel=.004); plate(b, M @ T(0, .018, .0084), .078, .026, D_PLAQUE)
    for x, c in ((-.042, 'red'), (-.014, 'cream'), (.014, 'cream'), (.042, 'red')): b.lathe([(.0092, .007), (.0092, .0115), (.0076, .0130), (.0002, .0134)], M @ T(x, -.022, 0), 'interior', segs=16).pal(IP[c])
    b.lathe([(.022, -.018), (.022, -.075), (.0002, -.078)], M, 'metal_dark', segs=18); b.done(sharp=40)


def needles():
    for node, (x, z, r) in DIALS.items(): M = pod(x, z); NODE_MATRIX[node] = M; b = MB(node); needle(b, M, r, 190 if node == 'needle_rpm' else 225, DP['white' if node == 'needle_rpm' else 'orange'], hub='black', wide=.0036, lift=.0040); b.done(sharp=40)


GLOVES = dict(palm=('interior', HIDE), back=('interior', SIDE), pad=('interior', HIDE), thread=EP['lime'], strap=('interior', IP['black']), button='chrome', band=SPAL['red'], sleeve=SPAL['suit'])


def hands():
    b = MB('hands')
    for sx in (1, -1): glove(b, WHEEL, RIM, RT, sx, 16, Vector((sx * .250, -.215, .575)), GLOVES)
    b.done(sharp=50)


def driver():
    b = MB('crew_driver'); hip = Vector((0, -.250, .345)); NODE_MATRIX['crew_driver'] = T(hip); q = WHEEL @ Vector((RIM * math.cos(rad(27)), RIM * math.sin(rad(27)), .02))
    figure(b, 0, hip, Vector((0, -.465, .690)), Vector((0, -.375, .905)), (.250, -.190, .575), (q.x, q.y, q.z), (.085, .230, .455), (.070, .690, .300), (.060, -.62, .770), SPAL, thick=.92); b.done(sharp=50)


def build_all(): b = MB('interior'); tub(b); seat(b); dashboard(b); b.done(sharp=40); steering_wheel(); needles(); hands(); driver()
