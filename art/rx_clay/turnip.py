"""Kitami Turnip in clay: a tiny truck with its cab over the front wheels, a surprised face and a heap of turnips far too big for it. python3 turnip.py [cell]"""
from claykit import *

YW, XW, R, W = .950, .612, .285, .178
NOSE, TAIL, BACK = 1.560, -1.715, .230                                      # the cab ends at BACK, the bed at TAIL
UP = lambda z: np.maximum(0, z - .960)
cab = solid(lambda x, y: 1.742 - .045 * (x / .55) ** 2 - .055 * np.maximum(0, y - .75) ** 2 / .16, lambda y, z: Curve((1.6, .672), (1.2, .692), (.7, .700), (.2, .700))(y) - .155 * UP(z) - .10 * UP(z - .45) ** 2 - .05 * np.maximum(0, .55 - z), lambda x, z: NOSE - .050 * (x / .6) ** 2 - .36 * UP(z) - .16 * UP(z) ** 2 - .10 * np.maximum(0, .52 - z), lambda x, z: BACK + .04 * UP(z), lambda x, y: .270 + 0 * y, .085, .100)
MID, LONG = (BACK - .045 + TAIL) / 2, (BACK - .045 - TAIL) / 2
def bed(x, y, z): return carve(box(x, y - MID, z - .785, .700, LONG, .155, .016), box(x, y - MID, z - .990, .666, LONG - .034, .315, .012), .006)
arch = flare(YW, R, .338, .046, .728, .026, .280, inner=.50, k=.018)
WELL = wells(YW, R, .338, .320, .390, .380, skin=.03)

def FACE(x, y, z): return np.maximum(poly(x, z, [(-.630, .575), (.630, .575), (.630, .845), (-.630, .845)], .125), 1.2 - y)      # a shallow dish that holds both eyes
def MOUTH(x, y, z): return np.maximum(poly(x, z, [(-.185, .435), (.185, .435), (.185, .520), (-.185, .520)], .0420), 1.2 - y)
def SCREEN(x, y, z): return np.maximum(poly(x, z, [(-.565, .995), (.565, .995), (.500, 1.555), (-.500, 1.555)], .065), 1.0 - y)
def REAR(x, y, z): return np.maximum(poly(x, z, [(-.400, 1.080), (.400, 1.080), (.380, 1.500), (-.380, 1.500)], .05), y - .4)
def PANE(x, y, z): return np.maximum(np.maximum(poly(y, z, [(1.330, 1.000), (1.105, 1.535), (.345, 1.535), (.345, 1.000)], .045), .024 - np.abs(y - 1.010)), .4 - x)
def GLASS(x, y, z): return np.minimum(np.minimum(SCREEN(x, y, z), REAR(x, y, z)), PANE(x, y, z))
def REAL_DOOR(y, z): return np.maximum(poly(y, z, [(1.250, .330), (1.385, .720), (1.385, .980), (1.130, 1.590), (.290, 1.590), (.290, .330)], .03), .396 - np.hypot(y - YW, z - R))
def DOOR(y, z): return np.maximum(poly(y, z, [(1.300, .330), (1.390, .70), (1.385, .980), (1.130, 1.590), (.290, 1.590), (.290, .330)], .04), .396 - np.hypot(y - YW, z - R))


def whole(x, y, z): f = join(cab(x, y, z), arch(x, y, z), .014); f = sunk(f, GLASS(x, y, z), .012, .012); f = sunk(f, FACE(x, y, z), .020, .034); f = carve(f, np.maximum(MOUTH(x, y, z), 1.42 - y), .014); return np.minimum(f, bed(x, y, z))
def F(x, y, z): f = whole(x, y, z); return carve(f, WELL(x, y, z, f), .010)


def ARCHES(x, y, z): return np.hypot(y - YW, z - R) - .396      # as far as the shut line of the door


def body(h, real=False):
    b = Body(F, (-1.74, 1.60, .75, .26, 1.77), h); up = lambda x, y, z: (z > .97) & (y > .15)
    b.mark('trim', lambda x, y, z: GLASS(x, y, z) - .009, up); b.mark('glass', lambda x, y, z: GLASS(x, y, z) + .013, up); b.mark('dark', lambda x, y, z: MOUTH(x, y, z) - .004, lambda x, y, z: (y > 1.35) & near(z, .4, .55) & (x < .25))
    if real: b.mark('arch', ARCHES, lambda x, y, z: (x > .50) & (z < .80) & (y > .30))      # each a piece of its own colour: in the picture of the paint its lip lies on the plan, its flank on the side view, and stripes would come out ragged
    b.mark('dark', lambda x, y, z: np.maximum(WELL(x, y, z, whole(x, y, z)) - .004, -.05 - y)); b.mark('trim', lambda x, y, z: z - .300, lambda x, y, z: (z < .34) & (y > .1)); b.mark('trim', lambda x, y, z: np.maximum(z - .690, np.maximum(x - .667, np.abs(y - MID) - LONG + .033)), lambda x, y, z: (y < .20) & near(z, .64, .72) & (x < .69))
    if real: b.mark('hole', lambda x, y, z: np.hypot(x - .490, z - .710) - .085, lambda x, y, z: (y > 1.35) & (x > .38))
    else: b.mark('white', lambda x, y, z: poly(y, z, rrect(.215, .122, .025) + np.array((.560, .765)), 0), lambda x, y, z: (x > .5) & near(y, .30, .82) & near(z, .62, .94))
    L = b.line; L(lambda x, y, z: (REAL_DOOR if real else DOOR)(y, z), lambda x, y, z: (x > .45) & (y > .25) & (SCREEN(x, y, z) > .02)); L(lambda x, y, z: np.abs(z - .668) + 9 * (np.abs(y - MID) > LONG - .03) * (x < .66), lambda x, y, z: (y < .15) & near(z, .63, .70) & ((x > .695) | (y < TAIL + .01)), .003); L(lambda x, y, z: y - TAIL - .040, lambda x, y, z: (y < TAIL + .08) & (x > .66) & (z > .66), .003); L(lambda x, y, z: y - BACK + .085, lambda x, y, z: near(y, .08, .19) & (x > .66) & (z > .66), .003); return b.done()


def leaf(L, w, curl, lobes=3.5, n_=18):
    """a leaf that grows along z and bends towards x"""
    P = [];
    for t in np.linspace(0, 1, n_):
        a = curl * t; c = np.array((np.sin(a) * L * t * .75, 0, np.cos(a * .6) * L * t)); b = .010 + w * np.sin(PI * min(1, max(0, (t - .22) / .78)) ** .75) * (1 + .22 * np.sin(2 * PI * lobes * t)) if t > .22 else .010
        n = np.array((np.cos(a), 0, -np.sin(a))); P.append([c + np.array((0, b * u, 0)) + n * (-.10 * w * (1 - abs(u)) * 2 + .16 * w * np.sin(9 * t + 2.4 * u) * abs(u) + d) for u, d in [(u, .003) for u in (-1, -.6, -.2, .2, .6, 1)] + [(u, -.003) for u in (1, .6, .2, -.2, -.6, -1)]])
    return rings(P, caps=True)


def turnip(r, seed, fine=1.0):
    """round and fat, white below and purple on top, a crooked little root and a tuft of leaves"""
    K = [(.004, -1.42), (.030, -1.22), (.065, -1.02), (.20, -.82), (.58, -.58), (.90, -.22), (1.0, .10), (.96, .36), (.76, .60), (.44, .72), (.18, .70), (.002, .67)]; t = np.arange(len(K)); a, b = Curve(*[(i, k[0]) for i, k in zip(t, K)]), Curve(*[(i, k[1]) for i, k in zip(t, K)]); out = {}
    for mat, lo, hi in (('root', 0, 6.35), ('crown', 6.35, 11)): u = np.linspace(lo, hi, int((26 if mat == 'root' else 18) * fine)); P, T, _ = lathe([(max(.001, float(a(v))) * r, float(b(v)) * r) for v in u], (0, 0, 0), 2, int(36 * fine)); k = np.maximum(0, -.72 * r - P[:, 2]); P = P + np.stack([k * k / r * 1.1 * np.cos(seed), k * k / r * 1.1 * np.sin(seed), 0 * k], 1); out[mat] = [(P, T, None)]
    out['leaf'] = [moved(turned(leaf(r * (1.15 + .30 * np.sin(3 * i + seed)), r * .36, .75 + .35 * np.sin(5 * i + 2 * seed), n_=int(18 * max(fine, .6))), 2 * PI * i / 5 + seed), (0, 0, .62 * r)) for i in range(5)]; return out


# the heap: place, size, where its leaves point; every one a part of its own
HEAP = [((-.420, -.200, .850), .215, (-.5, .3, 1)), ((.080, -.185, .845), .205, (.2, .6, 1)), ((.460, -.330, .830), .180, (.9, .1, .8)), ((-.180, -.640, .865), .225, (-.3, -.2, 1)), ((.330, -.760, .860), .215, (.6, -.3, 1)), ((-.450, -1.020, .845), .200, (-1, 0, .6)), ((.030, -1.130, .855), .210, (.1, -.8, 1)), ((.440, -1.240, .840), .195, (.9, -.4, .6)), ((-.330, -1.450, .830), .185, (-.3, -1, .5)), ((.110, -1.520, .815), .165, (.2, -1, .7)),
        ((-.170, -.360, 1.190), .200, (-.6, .2, 1)), ((.220, -.470, 1.200), .205, (.5, .3, 1)), ((-.140, -.890, 1.185), .205, (-.5, -.5, .9)), ((.250, -1.030, 1.180), .185, (.8, -.5, .6)), ((.040, -.660, 1.490), .195, (.15, -.25, 1))]


WHEEL = dict(dish=[(0, .46), (.28, .46), (.40, .30), (.82, .46), (.90, .30), (1, .10)], holes=(6, .66, .115, .24, 2.4, 0), nuts=4, cap=(.036, .022))


def bits(add, real=False):
    """real: ten turnips of their own, the uppermost first, which may bounce and fall; the others stay as one heap"""
    wheels4(add, XW, YW, R, W, .165, WHEEL)
    flaps(add, XW, YW, R, .095, high=(.30, .56), low=.05, y=(YW - R - .06, -YW - R - .10))
    for i, (at, r, z) in enumerate(HEAP):
        for k, ms in turnip(r, 1.7 * i, .56 if real else 1).items(): add(('turnip_%d/%s' % (len(HEAP) - i if real else i + 1, k)) if not real or i >= len(HEAP) - 10 else 'load/' + k, *[aim(turned(m, 2.1 * i), z, at) for m in ms])
    # the face: two round eyes in a dish, a small round mouth, a stout bar
    for x, z, r, k in ((.490, .710, .088, 'eye'), (.330, .710, .034, 'amber')): p, n = seat(F, (x, 1.5, z)); lamp_round(add, p, (n[0] * .4, 1, .02), r, lens=k, real=real)
    for x in np.linspace(-.13, .13, 5): add('bumper_F/metal_dark', tube([(x, 1.500, .43), (x, 1.500, .525)], .004, 6))
    add('bumper_F/metal', tube(bent([(-.690, 1.33, .345), (-.655, 1.585, .345), (0, 1.612, .345), (.655, 1.585, .345), (.690, 1.33, .345)], .08), .024, 16), twin(tube([(.30, 1.60, .345), (.30, 1.44, .36)], .014, 10))); tow(add, (.42, 1.600, .345), (0, 1, 0), .055)
    p, n = seat(F, (0, 1.5, .905)); add('body/chrome', aim(lathe([(.030, 0), (.030, .006), (.024, .010), (.0002, .010)], (0, 0, 0), 2, 32), n, p))      # room for a badge
    add('body/trim', seal(cab, outline(lambda a, b: SCREEN(a, 1.4, b) - .003, (0, 1.27), 200), 1.05, 1, .0115))
    for s in () if real else (1, -1): add('wiper/trim', edge(F, [(s * .06 + s * .42 * k, 1.53, .985 + .10 * k) for k in np.linspace(0, 1, 9)], .0055, .010, 6))
    add('door_F?/trim', twin(edge(F, [(.7, y, .938) for y in np.linspace(.330, .440, 5)], .009, .012))); add('mirror_?/trim', twin(tube([(.665, 1.330, .99), (.800, 1.420, 1.08), (.815, 1.420, 1.24)], .008, 8))); add('mirror_?/paint', twin(slab(rrect(.055, .085, .020, 5), .030, frame((.815, 1.418, 1.180), (1, 0, 0), (0, 0, 1)), .008))); add('mirror_?/mirror', twin(slab(rrect(.047, .076, .016, 5), .004, frame((.815, 1.401, 1.180), (1, 0, 0), (0, 0, 1)), .001)))
    # under it: rails, axle, springs, tank, the engine under the seat, a pipe that looks out at the side
    add('frame/metal_dark', twin(block((.330, -.150, .510), (.035, 1.520, .045), .006, r=.004)), *[block((0, y, .510), (.33, .030, .035), .005, r=.004) for y in (-1.62, -.45, .15)], tube([(-.505, -YW, R), (.505, -YW, R)], .034, 16), egg((0, -YW, R), .110, .105, .110), *[twin(block((x, y, .600), (w, .030, .035), .006, r=.004)) for x, y, w in ((.330, -1.50, .300), (.240, -.95, .190), (.330, -.30, .300))])
    add('frame/metal_dark', *[twin(tube([(.44, -YW + .52 * u, .455 - .105 * (1 - u * u) - .012 * k) for u in np.linspace(-1 + .15 * k, 1 - .15 * k, 11)], .009, 6)) for k in range(3)]); add('frame/metal', block((0, .420, .400), (.250, .330, .130), .02), *[block((0, .420 - .30 + .06 * i, .262), (.20, .008, .012), .002, r=.004) for i in range(10)])
    add('frame/metal', block((-.480, -.330, .440), (.130, .200, .105), .02), lathe([(.001, -.23), (.062, -.225), (.070, -.20), (.070, .20), (.062, .225), (.001, .23)], (.480, -.300, .430), 1, 28), tube(bent([(.480, -.500, .430), (.490, -.590, .425), (.720, -.600, .400)], .05), .026, 14)); add('frame/dark', aim(lathe([(.022, 0), (.0002, .001)], (0, 0, 0), 2, 16), (1, -.04, -.1), (.7205, -.600, .400)))
    # the bed: ribs, hinges, latches, a hoop to hide behind, lamps
    for y in (-1.30, -.765, -.23): add('bed/paint', twin(block((.700, y, .800), (.006, .020, .115), .003, r=.004)))
    for y in (-1.50, -.95, -.40): add('bed/metal_dark', twin(block((.703, y, .666), (.008, .045, .018), .003, r=.004)))
    for y, z in ((.120, .84), (TAIL + .070, .84)): add('bed/metal', twin(block((.708, y, z), (.009, .040, .014), .003, r=.004)), twin(tube([(.712, y - .03, z), (.712, y + .035, z + .055)], .006, 8)))
    add('bed/paint', *[block((x, TAIL, .800), (.020, .006, .115), .003, r=.004) for x in (-.33, 0, .33)]); add('hoop/metal', tube(bent([(-.610, .100, .660), (-.600, .100, 1.45), (-.500, .100, 1.715), (.500, .100, 1.715), (.600, .100, 1.45), (.610, .100, .660)], .16, 9), .022, 14))
    add('bed/trim', twin(block((.545, TAIL + .010, .545), (.120, .020, .052), .006))); [add('lamps/' + k, twin(block((x, TAIL - .012, .545), (w, .006, .040), .003))) for x, w, k in ((.605, .048, 'taillamp'), (.520, .030, 'amber'), (.460, .022, 'white'))[real:]]; [add('lamps/' + k, twin(block((x, TAIL - .012, .545), (.023, .006, .040), .003))) for x, k in ((.630, 'taillamp'), (.581, 'lamp_brake')) if real]; add('bed/trim', twin(block((.545, TAIL + .05, .610), (.02, .03, .03), .003))); tow(add, (0, -1.665, .500), (0, -1, 0), .055)


if __name__ == '__main__': build('turnip', body, bits, F=F)
