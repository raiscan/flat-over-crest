"""Lambkin Moonster in clay, the big sister of the tractor: a cow of a truck on wheels as high as a child, with horns, a nose ring, a bell, a tail, and eight pipes that will spit fire. python3 moonster.py [cell]"""
from claykit import *

YW, XW, R, W = 1.500, 1.140, .725, .600
FLOOR, BELT = 1.370, 1.960
# ---- bonnet, cab and a short bed; four round wings
half = Curve((2.0, .330), (1.6, .400), (1.0, .455), (.4, .560))
bonnet = loft(.10, 1.930, 0, half, Curve((1.95, 1.880), (1.6, 1.985), (1.0, 2.050), (.4, 2.075)), 1.700, FLOOR, nt=2.5, nb=4.5, cap=(.02, .20))
muzzle = lambda x, y, z: join(ball(0, 1.880, 1.560, .400, .205, .120)(x, y, z), ball(.215, 1.905, 1.560, .175, .190, .118)(x, y, z), .06)      # she has a cow's nose: broad and low, a rubber bumper with two air ducts
UP = lambda z: .5 * (z - 1.90 + np.sqrt((z - 1.90) ** 2 + .0036)) - .06
screen = lambda x, z: .560 - .52 * UP(z) - .13 * (x / .6) ** 2
back = lambda x, z: -.610 + .22 * UP(z) + .30 * UP(z) ** 2 + .07 * (x / .6) ** 2
cab = solid(lambda x, y: 2.570 - .085 * (x / .55) ** 2 - .10 * (y + .08) ** 2, lambda y, z: .705 - .02 * (y / .6) ** 2 - .175 * UP(z) - .16 * UP(z) ** 2, screen, back, lambda x, y: FLOOR + 0 * y, .12, .22)
def bed(x, y, z): return carve(box(x, y + 1.270, z - 1.625, .560, .690, .255, .050), box(x, y + 1.270, z - 1.950, .505, .635, .430, .030), .018)
front = loft(.30, 1.985, Curve((2.0, .560), (1.5, .600), (.9, .640), (.3, .680)), Curve((2.0, .150), (1.5, .205), (.9, .170), (.3, .05)), Curve((2.0, 1.720), (1.75, 1.840), (1.45, 1.875), (1.0, 1.800), (.6, 1.620), (.3, 1.46)), Curve((2.0, 1.60), (1.3, 1.60), (.3, 1.42)), Curve((2.0, 1.45), (1.3, 1.38), (.3, 1.375)), nt=2.3, nb=2.6, cap=(.30, .22))
rear = loft(-1.990, -.62, Curve((-.62, .640), (-1.1, .625), (-1.5, .610), (-1.99, .570)), Curve((-.62, .05), (-1.0, .150), (-1.5, .200), (-1.99, .130)), Curve((-.62, 1.50), (-.95, 1.740), (-1.3, 1.850), (-1.6, 1.845), (-1.85, 1.740), (-1.99, 1.62)), Curve((-.62, 1.42), (-1.4, 1.60), (-1.99, 1.52)), Curve((-.62, 1.375), (-1.99, 1.42)), nt=2.3, nb=2.6, cap=(.26, .20))
WELL = wells(YW, R, .860, .470, .590, .440, skin=.03, deep=.0)
def NOSTRIL(x, y, z): u, v = x - .250, z - 1.588; c, s = np.cos(.55), np.sin(.55); return ball(0, 2.075, 0, .068, .125, .033)(c * u + s * v, y, -s * u + c * v + 4.0 * np.maximum(0, -(c * u + s * v)) ** 2)
def SLATS(x, y, z): return np.maximum(poly(x, z, [(-.240, 1.738), (.240, 1.738), (.205, 1.868), (-.205, 1.868)], .040), 1.55 - y)
def SCREEN(x, y, z): return np.maximum(poly(x, z, [(-.545, 2.030), (.545, 2.030), (.465, 2.405), (-.465, 2.405)], .090), -y)
def REAR(x, y, z): return np.maximum(poly(x, z, [(-.330, 2.080), (.330, 2.080), (.300, 2.330), (-.300, 2.330)], .080), y + .2)
def PANE(x, y, z): return np.maximum(poly(y, z, [(.365, 2.020), (.190, 2.360), (-.345, 2.360), (-.400, 2.020)], .070), .3 - x)
def GLASS(x, y, z): return np.minimum(np.minimum(SCREEN(x, y, z), REAR(x, y, z)), PANE(x, y, z))
def DOOR(y, z): return poly(y, z, [(.475, 1.420), (.490, 1.960), (.250, 2.445), (-.480, 2.445), (-.530, 1.960), (-.530, 1.420)], .06)
def REAL_DOOR(y, z): return poly(y, z, [(.330, 1.420), (.430, 1.620), (.480, 1.930), (.412, 1.985), (.232, 2.350), (.170, 2.400), (-.375, 2.400), (-.440, 2.340), (-.500, 1.960), (-.500, 1.420)], .012)
DROP, LEAN = .165, .190                                                     # how deep the engine sits in the bonnet, and how far its pipes lean out: the driver has to see past them
ENGINE = lambda x, y, z: box(x, y - .985, z - 2.05, .315, .500, .30, .04)    # the hole in the bonnet


def skin_(x, y, z):
    f = join(join(bonnet(x, y, z), cab(x, y, z), .060), muzzle(x, y, z), .050); f = np.minimum(f, bed(x, y, z)); f = join(f, front(x, y, z), .035); f = join(f, rear(x, y, z), .030)
    f = sunk(f, GLASS(x, y, z), .014, .012); f = sunk(f, SLATS(x, y, z), .040, .010); return carve(f, NOSTRIL(x, y, z), .016)
def F(x, y, z): f = carve(skin_(x, y, z), ENGINE(x, y, z), .020); return carve(f, WELL(x, y, z, f), .014)


def body(h, real=False):
    b = Body(F, (-2.03, 2.14, .86, 1.33, 2.62), h); up = lambda x, y, z: z > 1.98
    b.mark('trim', lambda x, y, z: GLASS(x, y, z) - .009, up); b.mark('glass', lambda x, y, z: GLASS(x, y, z) + .014, up); b.mark('dark', lambda x, y, z: SLATS(x, y, z) - .004, lambda x, y, z: (y > 1.6) & near(z, 1.70, 1.92) & (x < .30))
    b.mark('pink', lambda x, y, z: muzzle(x, y, z) - .010 - .6 * np.maximum(0, 1.80 - y), lambda x, y, z: (y > 1.66) & (x < .46) & (z < 1.72)); b.mark('dark', lambda x, y, z: NOSTRIL(x, y, z) - .006, lambda x, y, z: (y > 1.8) & (z < 1.72))
    b.mark('dark', lambda x, y, z: WELL(x, y, z, skin_(x, y, z)) - .004); b.mark('dark', lambda x, y, z: ENGINE(x, y, z) - .005, lambda x, y, z: (y > .4) & (y < 1.6) & (x < .37)); b.mark('trim', lambda x, y, z: z - FLOOR - .030, lambda x, y, z: z < FLOOR + .07)
    if real: b.mark('hole', lambda x, y, z: np.hypot(x - .560, z - 1.690) - .112, lambda x, y, z: (y > 1.86) & (x > .42))
    else: b.mark('white', lambda x, y, z: poly(y, z, rrect(.225, .165, .03) + np.array((-.030, 1.690)), 0), lambda x, y, z: (x > .5) & near(y, -.30, .30) & near(z, 1.50, 1.88))
    if real: b.line(lambda x, y, z: REAL_DOOR(y, z), lambda x, y, z: (x > .44) & near(y, -.62, .60) & (SCREEN(x, y, z) > .02))
    else: b.line(lambda x, y, z: DOOR(y, z), lambda x, y, z: (x > .690 - .175 * UP(z) - .16 * UP(z) ** 2 - .05 - .10 * step(2.30, 2.42, z)) & near(y, -.60, .55) & (cab(x, y, z) < front(x, y, z) - .004))
    b.line(lambda x, y, z: np.minimum(cab(x, y, z), bonnet(x, y, z)) - front(x, y, z), lambda x, y, z: (y > .62) & (z > 1.45) & near(x, .30, .66), .003); return b.done()


WHEEL = dict(dish=[(0, .40), (.24, .40), (.36, .10), (.62, .30), (.86, .34), (1, .20)], holes=(8, .62, .200, .30, 2.6, 0), nuts=8, cap=(.075, .050), bead=.020)


def bits(add, real=False):
    wheels4(add, XW, YW, R, W, .315, WHEEL, 17, farm)
    # ---- the frame of tubes, high above the axles
    T = lambda k, r, *ways: add(k, *[tube(bent(w, .10, 6), r, 12) for w in ways]); both = lambda k, r, *ways: add(k, *[twin(tube(bent(w, .10, 6), r, 12)) for w in ways]); m = 'frame/red'
    both(m, .034, [(.370, 1.960, 1.300), (.390, 1.200, 1.310), (.390, -1.200, 1.310), (.370, -1.960, 1.300)], [(.330, 1.080, 1.300), (.340, .620, .960), (.340, -.620, .960), (.330, -1.080, 1.300)]); both(m, .024, *[[(.340, a, .965), (.388, b, 1.305)] for a, b in ((.60, .32), (0, .32), (0, -.32), (-.60, -.32))]); T(m, .028, *[[(-.385, y, 1.305), (.385, y, 1.305)] for y in (1.86, 1.08, -1.08, -1.86)], *[[(-.340, y, .960), (.340, y, .960)] for y in (.60, 0, -.60)])
    add('frame/metal_dark', egg((0, 0, 1.080), .200, .270, .150), tube([(0, 1.50, .760), (0, .24, 1.050)], .038, 14), tube([(0, -1.50, .760), (0, -.24, 1.050)], .038, 14))
    # ---- axles, four links each, long springs, the rod that steers
    for i, s in enumerate((1, -1)):
        k = 'axle_%s/' % 'FR'[i]; add(k + 'metal_dark', tube([(-.90, s * YW, R), (.90, s * YW, R)], .072, 20), egg((0, s * YW, R), .205, .190, .205), moved(lathe([(.001, -.02), (.135, -.02), (.135, .02), (.001, .02)], (0, 0, 0), 1, 28), (0, s * (YW + .150), R)))
        both('links/metal', .027, [(.560, s * (YW - .06), .640), (.350, s * .400, .950)], [(.180, s * (YW - .02), .930), (.360, s * .560, 1.120)]); add('links/metal_dark', *[twin(egg(p, .042, .042, .042, 14, 9)) for p in ((.560, s * (YW - .06), .640), (.350, s * .400, .950), (.180, s * (YW - .02), .930), (.360, s * .560, 1.120))], *[twin(block((x, s * YW, z), (.030, .060, .085), .006)) for x, z in ((.560, .690), (.180, .860))])
        for d in (-1, 1):
            a, b = np.array((.545, s * YW + d * .090, .760)), np.array((.440, s * YW + d * .390, 1.420)); add('spring_%s/gold' % 'FR'[i], twin(coil(a * .72 + b * .28, a * .10 + b * .90, .060, 8, .0095))); add('spring_%s/metal' % 'FR'[i], twin(tube([a, b], .017, 10)), twin(tube([a * .98 + b * .02, a * .52 + b * .48], .036, 14))); add('spring_%s/metal_dark' % 'FR'[i], *[twin(aim(lathe([(.001, -.012), (.068, -.012), (.068, .012), (.001, .012)], (0, 0, 0), 2, 24), b - a, a + (b - a) * q)) for q in (.27, .91)])
        both('frame/red', .024, [(.385, s * (YW - .40), 1.310), (.440, s * (YW - .40), 1.440)], [(.375, s * (YW + .38), 1.302), (.440, s * (YW + .40), 1.440)])
    T('axle_F/metal', .022, [(-.800, YW + .250, R + .02), (.800, YW + .250, R + .02)]); add('axle_F/metal', twin(block((.800, YW + .140, R + .02), (.030, .130, .022), .006)), tube([(-.420, YW + .205, R + .110), (.120, YW + .205, R + .110)], .040, 16), tube([(.12, YW + .205, R + .110), (.52, YW + .215, R + .07)], .018, 10))
    # ---- the V8: covers, a chest, an open mouth, eight pipes that stand up free
    y0 = .985; add('engine/metal_dark', block((0, y0, 1.960 - DROP), (.240, .440, .110), .02)); lean = .50
    for s in (1, -1): add('engine/gold', turned(block((s * .205, y0, 2.105 - DROP), (.090, .420, .050), .028), s * lean, (0, 1, 0), (s * .205, y0, 2.105 - DROP))); add('engine/metal', *[turned(block((s * (.205 + .030 * j), y0, 2.158 - DROP - .016 * j), (.006, .360, .006), .002), s * lean, (0, 1, 0), (s * (.205 + .030 * j), y0, 2.158 - DROP - .016 * j)) for j in (-1, 0, 1)])
    add('engine/metal', block((0, y0, 2.140 - DROP), (.120, .400, .070), .02), block((0, y0, 2.245 - DROP), (.095, .330, .050), .02)); add('engine/metal_dark', *[block((0, y0 + .30 - .06 * j, 2.300 - DROP), (.088, .010, .012), .002) for j in range(11)])
    scoop = [[(a * w_, y, 2.306 - DROP + (b + .5) * hh) for a, b in [(p / .5, q / 1.0) for p, q in rrect(.5, .5, .28, 6)]] for y, w_, hh in ((y0 - .26, .085, .10), (y0 - .16, .110, .150), (y0 + .05, .135, .175), (y0 + .24, .150, .190), (y0 + .27, .158, .200))]; add('engine/chrome', rings(scoop)); add('engine/chrome', ring_tube(np.array(scoop[-1]), .012, 8)); add('engine/dark', rings([[(p[0] * .97, y0 + .19, 2.40 - DROP + (p[2] - 2.40 + DROP) * .97) for p in scoop[-1]], [(p[0] * .02, y0 + .19, 2.40 - DROP + (p[2] - 2.40 + DROP) * .02) for p in scoop[-1]]]), rings([[(p[0] * .02, y0 - .259, 2.356 - DROP + (p[2] - 2.356 + DROP) * .02) for p in scoop[0]], list(scoop[0])]))
    add('engine/red', *[tube([(-.150, y0 + .225, z), (.150, y0 + .225, z)], .0085, 8) for z in (2.356 - DROP, 2.401 - DROP, 2.446 - DROP)])
    for j in range(4):
        y = y0 + .345 - .230 * j; way = bent([(.255, y, 2.070 - DROP), (.385, y, 1.985), (.590, y - .010, 2.060), (.470 + LEAN, y - .075, 2.560)], .085, 8); add('pipe_%d/chrome' % (j + 1), tube(way, .031, 18), flip(tube(way, .031, 18))); d = way[-1] - way[-2]
        ring = aim(lathe([(.031, -.05), (.037, -.045), (.037, 0), (.030, 0), (.027, -.06)], (0, 0, 0), 2, 24), d, way[-1] + unit(d) * .004); hole = aim(lathe([(.030, 0), (.0002, 0)], (0, 0, 0), 2, 20), d, way[-1] + unit(d) * .0015); add('pipe_%d/chrome' % (j + 1), ring, flip(ring)); add('pipe_%d/dark' % (j + 1), hole, flip(hole))
    # ---- the cow: horns, eyes, ears for mirrors, a ring in the nose, a bell, a tail
    t = np.linspace(0, 1, 26); hw = np.array([(.115 + .560 * np.sin(PI / 2 * k) ** .95, 1.660 + .10 * np.sin(PI * k), 1.950 - .015 * np.sin(PI * k) + .480 * k ** 3.4) for k in t]); hr = .068 * (1 - t) ** .62 + .006; c = 19
    add('horns/horn', twin(tube(hw[:c + 1], hr[:c + 1], 20))); add('horns/trim', twin(tube(hw[c:], hr[c:], 20))); add('horns/trim', tube([(-.150, 1.660, 1.950), (.150, 1.660, 1.950)], .080, 24))
    p, n = seat(F, (.560, 1.96, 1.690)); lamp_round(add, p + (0, .012, 0), (.10, 1, .02), .118, deep=.12, bezel=.018, ring='gold', real=real)
    E = [(.000, 0), (.060, .055), (.150, .078), (.235, .052), (.290, .000), (.235, -.046), (.150, -.066), (.060, -.045)]; q = np.array((.700, .520, 2.080)); fr = frame(q, (1, 0, -.30), (.16, 0, 1)); E = bent(E + E[:1], .05, 4)[:-1]; add('mirror_?/paint', twin(slab(E, .034, fr, .012))); add('mirror_?/mirror', twin(slab([(.150 + (a - .150) * .74, .004 + (b - .004) * .74) for a, b in E], .004, frame(q - (0, .0185, 0), (1, 0, -.30), (.16, 0, 1)), .001))); add('mirror_?/trim', twin(tube([(.600, .440, 2.035), (.730, .515, 2.075)], .013, 10)))
    a = np.linspace(-.38 * PI, 1.38 * PI, 40); add('tow/gold', tube([(.080 * np.cos(v), 2.088 + .022 * np.sin(v), 1.500 - .080 + .080 * np.sin(v)) for v in a], .0135, 12))
    GR = [(-.240, 1.738), (.240, 1.738), (.205, 1.868), (-.205, 1.868)]; add('body/chrome', *[tube(straight(bonnet, [(-.171 + .057 * i, z) for z in np.linspace(1.742, 1.864, 8)], 1.2, 1) - (0, .016, 0), .0105, 10) for i in range(7)], seal(bonnet, outline(lambda a, b: poly(a, b, GR, .040), (0, 1.80), 140), 1.2, 1, .0125))
    T('bumper_F/metal', .040, [(-.640, 1.900, 1.300), (-.600, 2.120, 1.300), (.600, 2.120, 1.300), (.640, 1.900, 1.300)]); both('bumper_F/metal', .026, [(.370, 1.930, 1.300), (.370, 2.110, 1.300)])
    B = lathe([(.012, .0), (.060, -.004), (.078, -.030), (.092, -.110), (.118, -.200), (.135, -.232), (.128, -.236), (.105, -.200), (.080, -.110), (.050, -.03)], (0, 0, 0), 2, 40); add('wobble_bell/gold', (B[0] * (1.12, .82, 1) + (0, 2.120, 1.180), B[1], None), tube([(-.045, 2.120, 1.170), (-.040, 2.120, 1.215), (.040, 2.120, 1.215), (.045, 2.120, 1.170)], .010, 10)); add('wobble_bell/metal_dark', egg((0, 2.120, .945), .030, .030, .034)); add('wobble_bell/strap', sweep([(0, 2.120 + .052 * np.cos(v), 1.262 + .072 * np.sin(v)) for v in np.linspace(0, 2 * PI, 25)[:-1]], rrect(.004, .030, .003, 2), (1, 0, 0), True))
    k = np.linspace(0, 1, 30); G = [(0, -1.930, 1.770), (.020, -2.050, 1.790), (.085, -2.170, 1.660), (.200, -2.215, 1.430), (.245, -2.220, 1.180), (.180, -2.235, .990)]; gx, gy, gz = (Curve(*[(i, v[j]) for i, v in enumerate(G)]) for j in range(3)); way = np.array([(float(gx(5 * v)), float(gy(5 * v)), float(gz(5 * v))) for v in k]); add('wobble_tail/paint', tube(way, np.linspace(.034, .017, 30), 14)); add('body/trim', aim(lathe([(.075, 0), (.072, .018), (.050, .030), (.044, .060), (.036, .070)], (0, 0, 0), 2, 28), (0, -1, .10), (0, -1.955, 1.775))); e = way[-1]
    for j in range(9): v = 2 * PI * j / 9; o = np.array((np.cos(v), np.sin(v), 0)) * (.0 if j == 8 else 1); add('wobble_tail/trim', tube(bent([e + (0, 0, .030), e + o * .045 + (-.010, 0, -.070), e + o * .062 + (-.045, 0, -.180), e + o * .018 + (-.085, 0, -.330 - .025 * (j % 3))], .06, 4), np.array((.016, .026, .034, .040, .043, .043, .038, .028, .015, .003))[:10], 10))
    # ---- behind: a soft pad, lamps; two milk churns in the bed are its tanks, held by a clamp, with a hose to the engine
    add('bumper_R/pink', slab(rrect(.330, .085, .080, 8), .110, frame((0, -2.085, 1.330), (-1, 0, 0), (0, 0, 1)), .040)); T('bumper_R/metal', .036, [(-.620, -1.900, 1.300), (-.580, -2.030, 1.300), (.580, -2.030, 1.300), (.620, -1.900, 1.300)])
    for x, z, r, l in ((.560, 1.640, .055, 'taillamp'), (.600, 1.515, .035, 'amber')): p, n = seat(rear, (x, -1.99, z)); lamp_round(add, p, n * (1, 1, .4), r, lens=l, real=real)
    churn = [(.001, .0), (.150, .0), (.155, .015), (.155, .330), (.140, .375), (.095, .430), (.088, .470), (.110, .485), (.110, .510), (.060, .530), (.001, .535)]
    for x in (-.240, .240): add('churn_%s/metal' % 'LR'[x > 0], lathe(churn, (x, -1.010, 1.525), 2, 40)); add('churn_%s/metal_dark' % 'LR'[x > 0], *[lathe([(.1555, q), (.160, q + .006), (.160, q + .024), (.1555, q + .030)], (x, -1.010, 1.525), 2, 40) for q in (.06, .28)], *[tube(bent([(x + s * .150, -1.010, 1.850), (x + s * .195, -1.010, 1.860), (x + s * .190, -1.010, 1.950), (x + s * .105, -1.010, 1.965)], .03), .009, 8) for s in (-1, 1)])
    add('body/metal', *[tube([(-.500, y, 1.700), (.500, y, 1.700)], .014, 10) for y in (-1.180, -.840)], *[tube([(x, -1.180, 1.700), (x, -.840, 1.700)], .012, 8) for x in (-.470, 0, .470)]); add('body/red', *[tube(bent([(x, -1.010, 2.055), (x, -1.010, 2.120), (x * .6, -.760, 2.110), (x * .5, -.690, 1.900), (x * .5, -.660, 1.60)], .07), .012, 10) for x in (-.240, .240)])
    add('door_F?/chrome', twin(edge(F, [(.7, y, 1.925) for y in np.linspace(-.440, -.310, 6)], .010, .016))); tow(add, (.42, 2.150, 1.300), (0, 1, 0), .060); tow(add, (-.45, -2.060, 1.300), (0, -1, 0), .060)
    for x in () if real else (-.02, .42): add('wiper/trim', edge(F, [(x - .36 * k_, .56 - .06 * k_, 2.020 + .070 * k_) for k_ in np.linspace(0, 1, 9)], .0055, .010, 6))
    add('body/metal', twin(block((.700, -.03, 1.330), (.045, .330, .016), .006)), twin(tube([(.68, .22, 1.33), (.40, .18, 1.31)], .016, 10)), twin(tube([(.68, -.28, 1.33), (.40, -.24, 1.31)], .016, 10)))      # a step to climb in


if __name__ == '__main__': build('moonster', body, bits, F=F)
