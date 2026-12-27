"""Wade Cabbage in clay: a tall round cab with wings of their own, veins like a leaf's pressed lightly into its bonnet, and front wheels that turn almost sideways. python3 cabbage.py [cell]"""
from claykit import *

YW, XW, R, W = 1.425, .725, .330, .205
NOSE, TAIL, BELT = 2.100, -2.330, 1.060
UP = lambda z: .5 * (z - 1.00 + np.sqrt((z - 1.00) ** 2 + .0064)) - .076     # below the belt the cabin stands upright, with no kink
half = Curve((1.1, .765), (.7, .792), (0, .805), (-.9, .800), (-1.5, .765), (-2.0, .680), (-2.36, .560))
lower = solid(lambda x, y: Curve((1.1, 1.060), (.6, 1.085), (-1.5, 1.085), (-1.85, 1.045), (-2.15, .945), (-2.36, .770))(y) - .05 * (x / .75) ** 2, lambda y, z: half(y) - .060 * np.maximum(0, (z - .75) / .3) ** 2 - .08 * np.maximum(0, .45 - z), lambda x, z: 1.080 - .42 * (x / .75) ** 2, lambda x, z: TAIL + .16 * (x / .6) ** 2 + .10 * np.maximum(0, .55 - z) + .28 * np.maximum(0, z - .62) ** 2, lambda x, y: .205 + 0 * y, .13, .16)
screen = lambda x, z: .985 - .66 * UP(z) - .16 * UP(z) ** 2 - .185 * (x / .65) ** 2
back = lambda x, z: -1.900 + .30 * UP(z) + .62 * UP(z) ** 2 + .20 * (x / .6) ** 2
cabin = solid(lambda x, y: Curve((.8, 1.600), (.4, 1.668), (0, 1.700), (-.6, 1.708), (-1.2, 1.680), (-1.7, 1.600))(y) - .080 * (x / .6) ** 2, lambda y, z: .738 - .030 * ((y + .3) / 1.2) ** 2 - .130 * UP(z) - .16 * UP(z) ** 2, screen, back, lambda x, y: .60 + 0 * y, .16, .21)
_bonnet = loft(.60, 2.300, 0, Curve((2.3, .330), (2.0, .372), (1.5, .432), (1.0, .500), (.6, .56)), Curve((2.3, .925), (2.0, .985), (1.5, 1.045), (1.0, 1.078), (.6, 1.09)), .76, .26, nt=2.7, nb=5, cap=(.02, .02)); _flat = behind(lambda x, z: NOSE - .16 * (x / .4) ** 2 - .10 * (z - .7))
bonnet = lambda x, y, z: meet(_bonnet(x, y, z), _flat(x, y, z), .060)
front = loft(.10, 2.115, Curve((2.1, .612), (1.8, .628), (1.4, .640), (.8, .655), (.1, .690)), Curve((2.1, .172), (1.8, .195), (1.425, .200), (.8, .165), (.1, .10)), Curve((2.1, .800), (1.85, .900), (1.5, .945), (1.1, .915), (.7, .800), (.35, .620), (.1, .44)), Curve((2.1, .62), (1.4, .62), (.1, .40)), Curve((2.1, .30), (1.4, .24), (.1, .235)), nt=2.4, nb=3.4, cap=(.30, .20))
rear = loft(-2.260, -.70, Curve((-.7, .690), (-1.1, .655), (-1.45, .640), (-1.9, .580), (-2.26, .490)), Curve((-.7, .110), (-1.1, .168), (-1.45, .195), (-1.9, .175), (-2.26, .110)), Curve((-.7, .500), (-1.0, .775), (-1.3, .900), (-1.6, .915), (-1.95, .800), (-2.26, .560)), Curve((-.7, .4), (-1.4, .60), (-2.26, .44)), Curve((-.7, .235), (-1.4, .24), (-2.26, .32)), nt=2.4, nb=3.2, cap=(.34, .16))
arch = [flare(s * YW, R, .398, .066, .862, .036, .240, inner=.50, k=.020) for s in (1, -1)]
WELL = wells(YW, R, .398, .240, .430, .280, skin=.03)

GRILL = [(-.165, .430), (.165, .430), (.232, .900), (.150, .945), (0, .958), (-.150, .945), (-.232, .900)]                 # upright, narrower at its foot
def GRILLE(x, y, z): return np.maximum(poly(x, z, GRILL, .030), 1.9 - y)
def SCREEN(x, y, z): return np.maximum(poly(x, z, [(-.590, 1.135), (.590, 1.135), (.500, 1.560), (-.500, 1.560)], .095), .35 - y)
def REAR(x, y, z): return np.maximum(poly(x, z, [(-.390, 1.175), (.390, 1.175), (.345, 1.485), (-.345, 1.485)], .090), y + 1.4)
def PANES(x, y, z): return np.maximum(np.minimum(poly(y, z, [(.665, 1.115), (.500, 1.520), (-.150, 1.520), (-.150, 1.115)], .060), poly(y, z, [(-.290, 1.115), (-.290, 1.520), (-1.075, 1.520), (-1.230, 1.330), (-1.230, 1.115)], .060)), .4 - x)
def GLASS(x, y, z): return np.minimum(np.minimum(SCREEN(x, y, z), REAR(x, y, z)), PANES(x, y, z))
def DOOR1(y, z): return poly(y, z, [(.800, .300), (.830, 1.08), (.590, 1.590), (-.220, 1.590), (-.220, .300)], .05)
def REAL_DOOR1(y, z): return poly(y, z, [(.800, .300), (.830, .990), (.704, 1.078), (.545, 1.470), (.505, 1.525), (.440, 1.556), (-.220, 1.556), (-.220, .300)], .012)
def DOOR2(y, z): return np.maximum(poly(y, z, [(-.220, .300), (-.220, 1.590), (-1.140, 1.590), (-1.320, 1.350), (-1.320, .300)], .05), .500 - np.hypot(y + YW, z - R))


def VEINS(x, y, z):
    """how far the bonnet is pressed up: a rib along the middle and three pairs that leave it, as in a leaf"""
    h = .0065 * np.exp(-(x / .013) ** 2)
    for y0 in (1.22, 1.46, 1.70): h = np.maximum(h, .0050 * np.exp(-((y - y0 - .62 * x - .5 * x * x) / .015) ** 2) * step(.0, .05, x) * step(.36, .26, x))
    return h * step(1.10, 1.18, y) * step(2.04, 1.94, y) * step(.84, .90, z)
def middle(x, y, z): return join(join(lower(x, y, z), bonnet(x, y, z) - VEINS(x, y, z), .030), cabin(x, y, z), .035)
def wings(x, y, z): return np.minimum(front(x, y, z), rear(x, y, z))
def whole(x, y, z):
    f = join(middle(x, y, z), front(x, y, z), .014 + .10 * step(1.15, .7, y)); f = join(f, rear(x, y, z), .050)
    for a in arch: f = join(f, a(x, y, z), .020)
    f = sunk(f, GLASS(x, y, z), .012, .012); return sunk(f, GRILLE(x, y, z), .045, .008)
def F(x, y, z): f = whole(x, y, z); return carve(f, WELL(x, y, z, f), .010)


def body(h, real=False):
    b = Body(F, (-2.38, 2.16, .91, .19, 1.74), h); up = lambda x, y, z: z > 1.09
    b.mark('trim', lambda x, y, z: GLASS(x, y, z) - .009, up); b.mark('glass', lambda x, y, z: GLASS(x, y, z) + .013, up); b.mark('dark', lambda x, y, z: GRILLE(x, y, z) - .004, lambda x, y, z: (y > 1.95) & (x < .30) & near(z, .36, .98))
    b.mark('dark', lambda x, y, z: WELL(x, y, z, whole(x, y, z)) - .004); b.mark('trim', lambda x, y, z: z - .262, lambda x, y, z: z < .30)
    if real:
        b.mark('hole', lambda x, y, z: np.hypot(x - .622, z - .690) - .094, lambda x, y, z: (y > 1.95) & (x > .50)); b.line(lambda x, y, z: np.maximum(np.maximum(x - .25 - .15 * step(2.02, 1.15, y), y - 2.005), 1.075 - .10 * (x / .4) ** 2 - y), lambda x, y, z: (z > .90) & near(y, .95, 2.04) & (x < .44))
    else: b.mark('white', lambda x, y, z: poly(y, z, rrect(.255, .185, .03) + np.array((.255, .665)), 0), lambda x, y, z: (x > .6) & near(y, -.05, .55) & near(z, .40, .90))
    L = b.line; side = lambda x, y, z: (x > .4) & near(y, -1.4, .9) & (x > .738 - .030 * ((y + .3) / 1.2) ** 2 - .130 * UP(z) - .16 * UP(z) ** 2 - .035 - .10 * step(1.46, 1.58, z)); side = (lambda x, y, z: (x > .47) & near(y, -1.4, .9) & (SCREEN(x, y, z) > .018)) if real else side; L(lambda x, y, z: (REAL_DOOR1 if real else DOOR1)(y, z), side); L(lambda x, y, z: DOOR2(y, z), side); L(lambda x, y, z: middle(x, y, z) - front(x, y, z), lambda x, y, z: (y > 1.05) & near(z, .4, 1.05) & near(x, .28, .62), .003)
    L(lambda x, y, z: y - 1.075 + .10 * (x / .4) ** 2, lambda x, y, z: (not real) & (z > .92) & near(y, .9, 1.12) & (x < .50)); L(lambda x, y, z: poly(x, z, [(-.40, .520), (.40, .520), (.43, 1.045), (-.43, 1.045)], .08), lambda x, y, z: (y < -1.75) & (x < .55) & near(z, .45, 1.06)); return b.done()


WHEEL = dict(dish=[(0, .34), (.36, .34), (.46, .16), (.70, .34), (.90, .26), (1, .08)], holes=(8, .72, .060, .22, 2.0, 0), nuts=5, cap=(.066, .040))


def bits(add, real=False):
    wheels4(add, XW, YW, R, W, .200, WHEEL); flaps(add, XW, YW, R, .115, high=.30, low=.055)
    # the grille: a bright shell round nine upright bars
    y = lambda x, z: NOSE - .16 * (x / .4) ** 2 - .10 * (z - .7); E = outline(lambda a, b: poly(a, b, GRILL, .030), (0, .69), 160); add('bumper_F/chrome', ring_tube([(a, y(a, b) + .002, b) for a, b in E], .0165, 12))
    for x in np.linspace(-.176, .176, 9):
        z = np.linspace(.40, .97, 200); z = z[poly(x + 0 * z, z, GRILL, .030) < 0]; add('bumper_F/chrome', tube([(x, y(x, v) - .014, v) for v in np.linspace(z[0], z[-1], 5)], .0075, 10))
    lamp_round(add, (.622, 2.092, .690), (.10, 1, .03), .098, deep=.10, real=real); p, n = seat(front, (.615, 2.10, .520)); lamp_round(add, p, n, .032, ring='metal', lens='white', real=real)
    p, n = seat(front, (.640, 1.86, .95)); add('lamps/amber', twin(egg(p + (0, 0, .018), .024, .040, .026))); add('lamps/chrome', twin(moved(lathe([(.030, -.01), (.030, .006), (.022, .012)], (0, 0, 0), 2, 24), p)))      # its indicators sit on the wings
    for f, y_, look, z_ in ((SCREEN, .45, 1, 1.35), (REAR, -1.45, -1, 1.33)): add('body/trim', seal(cabin, outline(lambda a, b: f(a, y_, b) - .003, (0, z_), 200), y_, look, .0115))
    # the roof lamp: it lights up when the cab leads
    f = np.array((0, .335, 1.672)); add('rooflamp/trim', slab(rrect(.185, .060, .055, 7), .030, frame(f, (1, 0, 0), (0, 1, 0)), .006)); S = [[(a * k, .335 + b * k, 1.686 + h) for a, b in rrect(.170, .050, .048, 7)] for k, h in ((1.0, 0), (1.0, .055), (.985, .080), (.94, .098), (.84, .110), (.5, .116), (.01, .117))]; add('rooflamp/amber', rings(S))
    # bumpers, tow loops, handles side by side, hinges at the back of the back doors, mirrors, wipers, pipe
    sec = rrect(.016, .044, .014, 4)
    for s, yy, k, a, b in ((1, 2.165, 'F', .770, .800), (-1, -2.385, 'R', .640, .765)): add('bumper_%s/chrome' % k, sweep(bent([(-b, yy - s * .34, .405), (-a, yy - s * .10, .405), (0, yy + s * .025, .405), (a, yy - s * .10, .405), (b, yy - s * .34, .405)], .16, 9), sec)); add('bumper_%s/metal_dark' % k, twin(block((.36, yy - s * .06, .405), (.025, .07, .025), .004)))
    tow(add, (.30, 2.100, .300), (0, 1, 0), .055); tow(add, (-.30, -2.31, .300), (0, -1, 0), .055)
    for yy, k in ((-.090, 'F'), (-.345, 'R')): add('door_%s?/chrome' % k, twin(edge(F, [(.8, yy - .060 + d, .985) for d in np.linspace(0, .12, 6)], .009, .014)))
    for z in (.880, 1.030): add('door_R?/chrome', twin(moved(lathe([(.001, -.030), (.0095, -.030), (.0095, .030), (.001, .030)], (0, 0, 0), 2, 12), seat(F, (.8, -1.322, z), .003)[0])))
    mirror(add, (.880, .640, 1.175), (.745, .690, 1.095), (.062, .028, .078), False)
    for x in () if real else (-.03, .46): add('wiper/trim', edge(F, [(x - .40 * k, .99 - .10 * k, 1.110 + .085 * k) for k in np.linspace(0, 1, 9)], .005, .010, 6))
    for x, z, r, k in ((.600, .640, .042, 'taillamp'), (.600, .535, .030, 'amber')): p, n = seat(F, (x, -2.15, z)); lamp_round(add, p, n * (1, 1, .3), r, lens=k, real=real)
    add('bumper_R/metal', lathe([(.030, .30), (.030, -.02), (.026, -.022), (.025, .1), (.001, .1)], (.42, -2.33, .270), 1, 24)); add('bootlid/chrome', edge(F, [(-.055, -2.3, .90), (0, -2.32, .895), (.055, -2.3, .90)], .010, .014))


def steer(a, b):
    """front wheels turned: the left one by a, the right one by b"""
    def mv(node, p): s = dict(wheel_FL=(-1, a), wheel_FR=(1, b)).get(node); return p if s is None else spin(p, s[1], (0, 0, 1), (s[0] * (XW - .05), YW, R))
    return mv


if __name__ == '__main__': build('cabbage', body, bits, dict(steer=steer(-np.radians(46), -np.radians(60)), left=steer(np.radians(60), np.radians(46))), F=F, turns=(0, 33, 60))
