"""Norrbo Flatpack in clay: a big square estate of the 1980s with flat parcels on its roof, which it loses one by one. python3 flatpack.py [cell]"""
from claykit import *

YW, XW, R, W = 1.325, .742, .325, .220
NOSE, TAIL, BELT = 2.150, -2.500, .930
half = Curve((2.2, .795), (1.8, .828), (1.0, .842), (0, .846), (-1.5, .842), (-2.5, .815))
lower = solid(lambda x, y: Curve((2.2, .800), (1.6, .868), (.95, .925), (.5, .938), (-2.5, .938))(y) - .020 * (x / .8) ** 2 + .012 * step(.52, .46, x) * step(.80, 1.0, y), lambda y, z: half(y) - .16 * np.maximum(0, z - .735) - .10 * np.maximum(0, .40 - z), lambda x, z: NOSE - .055 * (np.abs(x) / .8) ** 4 - .06 * (z - .5), lambda x, z: TAIL + .030 * (np.abs(x) / .8) ** 4 + .10 * np.maximum(0, .5 - z), lambda x, y: .175 + 0 * y, .045, .045)
UP = lambda z: np.maximum(z, .90) - .93
screen = lambda x, z: .985 - 1.02 * UP(z) - .100 * (x / .7) ** 2
gate = lambda x, z: -2.492 + .20 * UP(z) + .025 * (np.abs(x) / .7) ** 3
cabin = solid(lambda x, y: Curve((.6, 1.425), (.2, 1.445), (-.6, 1.450), (-1.6, 1.440), (-2.5, 1.415))(y) - .028 * (x / .65) ** 2, lambda y, z: .772 - .020 * (y / 2.) ** 2 - .235 * UP(z), screen, gate, lambda x, y: .50 + 0 * y, .055, .060)
arch = [flare(s * YW, R, .385, .050, .885, .024, .175, inner=.60, k=.018) for s in (1, -1)]
WELL = wells(YW, R, .385, .440, .480, .610, skin=.03)

RACK = 1.495
# place of the middle of the foot, (wide, long, high), turned by; they come off in this order: the second lies on the fourth
_z = RACK + .0125; PARCELS = [((.315, -1.420, _z), (.400, .420, .095), -.05), ((-.265, -.900, _z + .0815), (.400, .900, .052), .045), ((.310, -.560, _z), (.460, 1.120, .115), .012), ((-.290, -.790, _z), (.560, 1.560, .080), -.010)]

def SCREEN(x, y, z): return np.maximum(poly(x, z, [(-.668, .985), (.668, .985), (.580, 1.372), (-.580, 1.372)], .045), .3 - y)
def REAR(x, y, z): return np.maximum(poly(x, z, [(-.545, .995), (.545, .995), (.475, 1.345), (-.475, 1.345)], .045), y + 2.)
def PANES(x, y, z): f = poly(y, z, [(.800, .985), (.445, 1.350), (-2.270, 1.350), (-2.340, .985)], .035); return np.maximum(np.maximum(np.maximum(f, .034 - np.abs(y + .150)), .034 - np.abs(y + 1.035 + .10 * (z - .98))), .5 - x)
def GLASS(x, y, z): return np.minimum(np.minimum(SCREEN(x, y, z), REAR(x, y, z)), PANES(x, y, z))
def BOX(x, y, z): return np.maximum(poly(x, z, [(-.775, .590), (.775, .590), (.775, .765), (-.775, .765)], .020), 1.9 - y)      # grille and lamps lie in one long shelf
LEAN = lambda x, z: x + .155 * (z - .56)                                    # the tall lamps follow the tail gate inwards
def COLUMN(x, y, z): return np.maximum(poly(LEAN(x, z), z, [(.612, .545), (.748, .545), (.748, 1.345), (.612, 1.345)], .012), y + 2.2)
def DOOR1(y, z): return poly(y, z, [(.860, .270), (.885, .60), (.870, .955), (.480, 1.392), (-.150, 1.392), (-.150, .270)], .03)
def REAL_DOOR1(y, z): return poly(y, z, [(.860, .270), (.885, .60), (.875, .925), (.826, .975), (.450, 1.372), (-.150, 1.372), (-.150, .270)], .012)      # its frame stays beside the windscreen
def DOOR2(y, z): return np.maximum(poly(y, z, [(-.150, .270), (-.150, 1.392), (-.985, 1.392), (-1.045, .960), (-1.045, .270)], .03), .440 - np.hypot(y + YW, z - R))


def whole(x, y, z):
    f = join(lower(x, y, z), cabin(x, y, z), .022)
    for a in arch: f = join(f, a(x, y, z), .014)
    f = sunk(f, GLASS(x, y, z), .012, .012); f = sunk(f, BOX(x, y, z), .045, .008); return sunk(f, COLUMN(x, y, z), .005, .010)
def F(x, y, z): f = whole(x, y, z); return carve(f, WELL(x, y, z, f), .012)


def ARCHES(x, y, z): return np.minimum(np.hypot(y - YW, z - R), np.hypot(y + YW, z - R)) - .440      # as far as the shut line of the back door


def body(h, real=False):
    b = Body(F, (-2.56, 2.20, .91, .16, 1.48), h)
    b.mark('trim', lambda x, y, z: GLASS(x, y, z) - .009, lambda x, y, z: z > .95); b.mark('glass', lambda x, y, z: GLASS(x, y, z) + .013, lambda x, y, z: z > .95); b.mark('dark', lambda x, y, z: BOX(x, y, z) - .004, lambda x, y, z: (y > 1.95) & near(z, .55, .80))
    b.mark('trim', lambda x, y, z: COLUMN(x, y, z) - .004, lambda x, y, z: (y < -2.25) & (x > .40) & near(z, .50, 1.38))
    for i, k in enumerate(('taillamp', 'amber', 'white', 'brakelamp' if real else 'taillamp', 'taillamp')): b.mark(k, lambda x, y, z, i=i: np.maximum(COLUMN(x, y, z) + .009, np.abs(z - .628 - .1575 * i) - .068), lambda x, y, z: (y < -2.25) & (x > .40) & near(z, .53, 1.36))      # a bookcase with five shelves
    if real: b.mark('arch', ARCHES, lambda x, y, z: (x > .60) & (z < .85))      # each a piece of its own colour: in the picture of the paint its lip lies on the plan, its flank on the side view, and stripes would come out ragged
    b.mark('dark', lambda x, y, z: WELL(x, y, z, whole(x, y, z)) - .004); b.mark('trim', lambda x, y, z: z - .235, lambda x, y, z: z < .30)
    if real: [b.mark('hole', lambda x, y, z, x0=x0, r=r: np.hypot(x - x0, z - .678) - r, lambda x, y, z: (y > 1.90) & (z > .55) & (z < .80)) for x0, r in ((.445, .056), (.655, .074))]
    else: b.mark('white', lambda x, y, z: poly(y, z, rrect(.260, .190, .025) + np.array((.370, .600)), 0), lambda x, y, z: (x > .6) & near(y, 0, .75) & near(z, .36, .85))
    L = b.line; side = lambda x, y, z: (x > .5) & near(y, -1.2, .95) & (x > .742 - .235 * UP(z) - .060 * step(1.30, 1.38, z)); side = (lambda x, y, z: (x > .50) & near(y, -1.2, .95) & (SCREEN(x, y, z) > .020)) if real else side; L(lambda x, y, z: (REAL_DOOR1 if real else DOOR1)(y, z), side); L(lambda x, y, z: np.maximum(DOOR2(y, z), (.455 if real else .440) - np.hypot(y + YW, z - R)), side); L(lambda x, y, z: np.maximum(x - .690 - .02 * step(2.2, 1., y), 1.075 - y - .08 * (x / .7) ** 2), lambda x, y, z: (z > (.74 if real else .78)) & (y > .95) & (y < 2.3))
    L(lambda x, y, z: poly(LEAN(x, z), z, [(-.9, .500), (.596, .500), (.596, 1.392), (-.9, 1.392)], .02), lambda x, y, z: (y < -2.3) & (x < .7) & near(z, .45, 1.41)); return b.done()


WHEEL = dict(dish=[(0, .50), (.24, .50), (.34, .30), (.80, .46), (.90, .34), (1, .15)], holes=(12, .655, .170, .125, 3.2, 0), nuts=5, cap=(.034, .020))


def bits(add, real=False):
    wheels4(add, XW, YW, R, W, .200, WHEEL); flaps(add, XW + .01, YW, R, .118, high=.30, low=.055)
    # the shelf in the nose: upright slats like those of a fence, a thin upright indicator, a big and a small lamp in a box
    y = lambda x, z=.678: NOSE - .055 * (abs(x) / .8) ** 4 - .06 * (z - .5)
    for i in range(9): x = -.248 + .062 * i; add('bumper_F/chrome', block((x, y(x) - .018, .678), (.0215, .078, .009), .004, (1, 0, 0), (0, 0, 1)))
    add('lamps/amber', twin(block((.318, y(.318) - .016, .678), (.021, .078, .010), .004, (1, 0, 0), (0, 0, 1))))
    for x, r in ((.445, .058), (.655, .076)): lamp_round(add, (x, y(x) - .022, .678), (0, 1, 0), r, bezel=.006, real=real)
    # bumpers of black rubber: honest square bars
    sec = [(a, b) for a, b in rrect(.036, .062, .014, 3)]
    for s, yy, k in ((1, NOSE + .040, 'F'), (-1, TAIL - .040, 'R')): way = bent([(-.868, yy - s * .33, .465), (-.862, yy - s * .02, .465), (0, yy + s * .010, .465), (.862, yy - s * .02, .465), (.868, yy - s * .33, .465)], .085, 7); add('bumper_%s/trim' % k, sweep(way, sec)); add('bumper_%s/metal' % k, sweep([p + (0, 0, .030) + unit(p * (1, 1, 0) - (0, yy - s * .33, 0)) * .034 for p in way[1:-1]], rrect(.004, .008, .003, 2)))
    for x in (-.52, .52): add('bonnet/metal', *[moved(aim(lathe([(.020, 0), (.020, .004), (.006, .006), (.006, .022), (.0002, .023)], (0, 0, 0), 2, 20), slope(F, (x, 1.98, .9)), (0, 0, 0)), seat(F, (x, 1.98, .9))[0])])      # bonnet pins
    for yy, k in ((-.075, 'F'), (-.970, 'R')): add('door_%s?/trim' % k, twin(edge(F, [(.85, yy + d, .845) for d in np.linspace(0, .13, 5)], .010, .012)))
    mirror(add, (.930, .640, 1.030), (.775, .690, .985), (.085, .036, .058)); tow(add, (.45, 2.150, .330), (0, 1, 0), .055); tow(add, (-.45, -2.50, .330), (0, -1, 0), .055); add('bumper_R/metal', lathe([(.030, .22), (.030, -.02), (.026, -.022), (.025, .1), (.001, .1)], (.50, -2.54, .285), 1, 24))
    for x in () if real else (.02, .62): add('wiper/trim', edge(F, [(x - .52 * k, 1.02 - .06 * k, .975 + .055 * k) for k in np.linspace(0, 1, 9)], .005, .010, 6))
    # ---- a low rack that looks right when it is empty, too
    for yy in (.080, -.350, -.780, -1.210, -1.640): add('rack/metal', tube([(-.640, yy, RACK), (.640, yy, RACK)], .0125, 12))
    for yy in (.080, -.780, -1.640): add('rack/trim', twin(tube(bent([(.600, yy, RACK), (.655, yy, RACK - .010), (.690, yy, 1.392)], .03), .014, 10)))
    loop = np.array([(.640, .110, RACK + .050), (.640, -1.670, RACK + .050), (-.640, -1.670, RACK + .050), (-.640, .110, RACK + .050)]); way = np.concatenate([bent([(p + q) / 2, q, (q + r) / 2], .09, 7)[1:] for p, q, r in zip(np.roll(loop, 1, 0), loop, np.roll(loop, -1, 0))]); add('rack/metal', ring_tube(way, .0125, 12)); add('rack/metal', *[tube([(x, yy, RACK), (x, yy + d, RACK + .050)], .008, 8) for yy, d in ((.080, .030), (-1.640, -.030)) for x in (-.38, 0, .38)], *[twin(tube([(.636, yy, RACK), (.640, yy, RACK + .050)], .009, 8)) for yy in (-.350, -.780, -1.210)])
    # ---- flat parcels of plain board, each with a strap of its own
    for i, (at, (a, b, c), yaw) in enumerate(PARCELS):
        k = 'parcel_%d/' % (i + 1); put = lambda m, *ms: add(k + m, *[moved(turned(g, yaw), at) for g in ms]); put('card', block((0, 0, c / 2), (a / 2, b / 2, c / 2), .005, r=.005)); put('wood', block((0, 0, c + .0006), (.024, b / 2 - .001, .0009), .0004, r=.001), *[block((0, s * (b / 2 + .0006), c * .72), (.024, c * .27, .0009), .0004, (1, 0, 0), (0, 0, 1), r=.001) for s in (-1, 1)])
        for yy in ((-.27 * b, .27 * b) if b > .8 else (.04,)): put('trim', sweep([(p, yy, q + c / 2) for p, q in rrect(a / 2 + .003, c / 2 + .003, .008, 4)], rrect(.0022, .017, .0018, 2), (0, 1, 0), True)); put('metal', block((a / 2 - .07, yy, c + .008), (.026, .021, .005), .002, r=.004))
        if i == 2:                                                          # one small label, upside down
            fr = frame((a / 2 + .001, -.05 * b, c / 2), (0, 1, 0), (0, 0, 1)); put('white', slab(rrect(.075, .036, .004, 3), .0014, fr, .0004)); arrow = [(0, -.024), (.017, -.004), (.007, -.004), (.007, .024), (-.007, .024), (-.007, -.004), (-.017, -.004)]; up_ = frame((a / 2 + .0024, -.05 * b, c / 2), (0, 1, 0), (0, 0, 1)); put('trim', *[slab([(p + x, q) for p, q in arrow], .0010, up_, .0003) for x in (-.050, -.012)], *[slab([(p + .038, q + z) for p, q in rrect(.026, .0035, .001, 2)], .0010, up_, .0003) for z in (-.018, 0, .018)])


def empty(node, p): return None if node.startswith('parcel') else p

if __name__ == '__main__': build('flatpack', body, bits, dict(empty=empty), F=F)
