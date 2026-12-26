"""Norrbo Flatpack in clay: a big square estate of the 1980s with a wardrobe on its roof, still in its box, upside down. python3 flatpack.py [cell]"""
from kit import *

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

def SCREEN(x, y, z): return np.maximum(poly(x, z, [(-.668, .985), (.668, .985), (.580, 1.372), (-.580, 1.372)], .045), .3 - y)
def REAR(x, y, z): return np.maximum(poly(x, z, [(-.545, .995), (.545, .995), (.475, 1.345), (-.475, 1.345)], .045), y + 2.)
def PANES(x, y, z): f = poly(y, z, [(.800, .985), (.445, 1.350), (-2.270, 1.350), (-2.340, .985)], .035); return np.maximum(np.maximum(np.maximum(f, .034 - np.abs(y + .150)), .034 - np.abs(y + 1.035 + .10 * (z - .98))), .5 - x)
def GLASS(x, y, z): return np.minimum(np.minimum(SCREEN(x, y, z), REAR(x, y, z)), PANES(x, y, z))
def BOX(x, y, z): return np.maximum(poly(x, z, [(-.775, .590), (.775, .590), (.775, .765), (-.775, .765)], .020), 1.9 - y)      # grille and lamps lie in one long shelf
LEAN = lambda x, z: x + .155 * (z - .56)                                    # the tall lamps follow the tail gate inwards
def COLUMN(x, y, z): return np.maximum(poly(LEAN(x, z), z, [(.612, .545), (.748, .545), (.748, 1.345), (.612, 1.345)], .012), y + 2.2)
def DOOR1(y, z): return poly(y, z, [(.860, .270), (.885, .60), (.870, .955), (.480, 1.392), (-.150, 1.392), (-.150, .270)], .03)
def DOOR2(y, z): return np.maximum(poly(y, z, [(-.150, .270), (-.150, 1.392), (-.985, 1.392), (-1.045, .960), (-1.045, .270)], .03), .440 - np.hypot(y + YW, z - R))


def whole(x, y, z):
    f = join(lower(x, y, z), cabin(x, y, z), .022)
    for a in arch: f = join(f, a(x, y, z), .014)
    f = sunk(f, GLASS(x, y, z), .012, .012); f = sunk(f, BOX(x, y, z), .045, .008); return sunk(f, COLUMN(x, y, z), .005, .010)
def F(x, y, z): f = whole(x, y, z); return carve(f, WELL(x, y, z, f), .012)


def body(h):
    b = Body(F, (-2.56, 2.20, .91, .16, 1.48), h)
    b.mark('trim', lambda x, y, z: GLASS(x, y, z) - .009, lambda x, y, z: z > .95); b.mark('glass', lambda x, y, z: GLASS(x, y, z) + .013, lambda x, y, z: z > .95); b.mark('dark', lambda x, y, z: BOX(x, y, z) - .004, lambda x, y, z: (y > 1.95) & near(z, .55, .80))
    b.mark('trim', lambda x, y, z: COLUMN(x, y, z) - .004, lambda x, y, z: (y < -2.25) & (x > .40) & near(z, .50, 1.38))
    for i, k in enumerate(('taillamp', 'amber', 'white', 'taillamp', 'taillamp')): b.mark(k, lambda x, y, z, i=i: np.maximum(COLUMN(x, y, z) + .009, np.abs(z - .628 - .1575 * i) - .068), lambda x, y, z: (y < -2.25) & (x > .40) & near(z, .53, 1.36))      # a bookcase with five shelves
    b.mark('dark', lambda x, y, z: WELL(x, y, z, whole(x, y, z)) - .004); b.mark('trim', lambda x, y, z: z - .235, lambda x, y, z: z < .30)
    b.mark('white', lambda x, y, z: poly(y, z, rrect(.260, .190, .025) + np.array((.370, .600)), 0), lambda x, y, z: (x > .6) & near(y, 0, .75) & near(z, .36, .85))
    L = b.line; side = lambda x, y, z: (x > .5) & near(y, -1.2, .95) & (x > .742 - .235 * UP(z) - .060 * step(1.30, 1.38, z)); L(lambda x, y, z: DOOR1(y, z), side); L(lambda x, y, z: DOOR2(y, z), side); L(lambda x, y, z: np.maximum(x - .690 - .02 * step(2.2, 1., y), 1.075 - y - .08 * (x / .7) ** 2), lambda x, y, z: (z > .78) & (y > .95) & (y < 2.3))
    L(lambda x, y, z: poly(LEAN(x, z), z, [(-.9, .500), (.596, .500), (.596, 1.392), (-.9, 1.392)], .02), lambda x, y, z: (y < -2.3) & (x < .7) & near(z, .45, 1.41)); return b.done()


def bits(add):
    wheels4(add, XW, YW, R, W, .200, dict(dish=[(0, .50), (.24, .50), (.34, .30), (.80, .46), (.90, .34), (1, .15)], holes=(12, .655, .170, .125, 3.2, 0), nuts=5, cap=(.034, .020))); flaps(add, XW + .01, YW, R, .118, high=.30, low=.055)
    # the shelf in the nose: upright slats like those of a fence, a thin upright indicator, a big and a small lamp in a box
    y = lambda x, z=.678: NOSE - .055 * (abs(x) / .8) ** 4 - .06 * (z - .5)
    for i in range(9): x = -.248 + .062 * i; add('body/chrome', block((x, y(x) - .018, .678), (.0215, .078, .009), .004, (1, 0, 0), (0, 0, 1)))
    add('lamps/amber', twin(block((.318, y(.318) - .016, .678), (.021, .078, .010), .004, (1, 0, 0), (0, 0, 1))))
    for x, r in ((.445, .058), (.655, .076)): lamp_round(add, (x, y(x) - .022, .678), (0, 1, 0), r, bezel=.006)
    # bumpers of black rubber: honest square bars
    sec = [(a, b) for a, b in rrect(.036, .062, .014, 3)]
    for s, yy, k in ((1, NOSE + .040, 'F'), (-1, TAIL - .040, 'R')): way = bent([(-.868, yy - s * .33, .465), (-.862, yy - s * .02, .465), (0, yy + s * .010, .465), (.862, yy - s * .02, .465), (.868, yy - s * .33, .465)], .085, 7); add('bumper_%s/trim' % k, sweep(way, sec)); add('bumper_%s/metal' % k, sweep([p + (0, 0, .030) + unit(p * (1, 1, 0) - (0, yy - s * .33, 0)) * .034 for p in way[1:-1]], rrect(.004, .008, .003, 2)))
    for x in (-.52, .52): add('body/metal', *[moved(aim(lathe([(.020, 0), (.020, .004), (.006, .006), (.006, .022), (.0002, .023)], (0, 0, 0), 2, 20), slope(F, (x, 1.98, .9)), (0, 0, 0)), seat(F, (x, 1.98, .9))[0])])      # bonnet pins
    for yy in (-.075, -.970): add('body/trim', twin(edge(F, [(.85, yy + d, .845) for d in np.linspace(0, .13, 5)], .010, .012)))
    mirror(add, (.930, .640, 1.030), (.775, .690, .985), (.085, .036, .058)); tow(add, (.45, 2.150, .330), (0, 1, 0), .055); tow(add, (-.45, -2.50, .330), (0, -1, 0), .055); add('body/metal', lathe([(.030, .22), (.030, -.02), (.026, -.022), (.025, .1), (.001, .1)], (.50, -2.54, .285), 1, 24))
    for x in (.02, .62): add('body/trim', edge(F, [(x - .52 * k, 1.02 - .06 * k, .975 + .055 * k) for k in np.linspace(0, 1, 9)], .005, .010, 6))
    # ---- the rack, and what is on it
    Z = 1.545
    for yy in (.02, -.70, -1.42): add('rack/metal', tube([(-.675, yy, Z), (.675, yy, Z)], .0135, 12)); add('rack/trim', twin(tube([(.640, yy, Z), (.668, yy, 1.47), (.690, yy, 1.398)], .015, 10)))
    add('rack/metal', twin(tube([(.655, .16, Z + .012), (.655, -1.56, Z + .012)], .012, 12)))
    a, b, c = .300, 1.080, .150; foot = np.array((.0, -.700, Z + .0145)); turn_ = lambda m: moved(turned(m, .045), foot); put = lambda k, *ms: add(k, *[turn_(m) for m in ms])
    put('wobble_box/card', block((0, 0, c), (a, b, c), .006, r=.006)); put('wobble_box/wood', block((0, 0, 2 * c + .0008), (.030, b, .0012), .0005), block((a + .0008, 0, c * 1.0), (.0012, .001, .001), .0005))
    put('wobble_box/dark', slab([(.24, -.075), (.20, .05), (.235, .085), (.05, .105), (-.09, .085), (-.225, .10), (-.21, -.02), (-.235, -.10), (.05, -.085)], .002, frame((0, -b - .001, .145), (-1, 0, 0), (0, 0, 1)), .0005))      # torn open at the back
    arrow = np.array([(0, -.085), (.062, -.018), (.026, -.018), (.026, .080), (-.026, .080), (-.026, -.018), (-.062, -.018)])      # this side up, says the box; it lies upside down
    for s in (1, -1): put('wobble_box/trim', *[slab(arrow, .002, frame((s * (a + .001), yy, c), (0, s, 0), (0, 0, 1)), .0005) for yy in (-.80, -.62, .62, .80)])
    for yy in (-.36, .36): put('wobble_box/trim', sweep([(p, yy, q + c) for p, q in rrect(a + .004, c + .004, .012, 4)], rrect(.0028, .022, .002, 2), (0, 1, 0), True)); put('wobble_box/metal', block((a + .010, yy, c * 1.2), (.030, .035, .008), .003, (0, 1, 0), (0, 0, 1)))
    for i, (x, z, w, y0, y1) in enumerate(((-.150, .085, .110, -.30, .390), (.110, .150, .100, -.30, .560), (-.080, .215, .120, -.30, .270), (.120, .060, .085, -.30, .200))): put('plank_%d/wood' % (i + 1), turned(block((x, -b - (y0 + y1) / 2, z), (w, (y1 - y0) / 2, .012), .002, r=.003), (.03, -.045, .05, -.02)[i], (0, 0, 1), (x, -b, z)))
    put('plank_5/wood', turned(block((.02, b + .06, .10), (.095, .20, .012), .002, r=.003), .035, (0, 0, 1), (.02, b, .10)))
    k = np.linspace(0, 1, 9); put('plank_2/red', rings([[(.12 + .055 * s + .02 * t, -b - .545 - .015 * np.sin(5 * t + s), .150 - .005 - .230 * t) for s in (-1, -.4, .4, 1)] + [(.12 + .055 * s + .02 * t, -b - .550 - .015 * np.sin(5 * t + s), .150 - .005 - .230 * t) for s in (1, .4, -.4, -1)] for t in k], caps=True))      # and a red rag on the longest plank, as the law wants it


if __name__ == '__main__': build('flatpack', body, bits, F=F)
