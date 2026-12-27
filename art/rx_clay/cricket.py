"""Twigg Cricket in clay: an open buggy of tubes for one. Only its stance is an insect's: long arms at the back whose knees stand up beside the driver. python3 cricket.py [cell]"""
from claykit import *

YW, XW, R, W = .975, (.695, .665), (.262, .302), (.170, .260)
# ---- the only smooth piece: a short nose
half = Curve((1.29, .110), (1.10, .165), (.85, .215), (.60, .265), (.40, .290))
def shell(y0): return loft(y0, 1.300, 0, half, Curve((1.30, .430), (1.15, .560), (.95, .655), (.70, .725), (.36, .760)), Curve((1.3, .33), (.9, .42), (.4, .46)), Curve((1.3, .235), (1.0, .185), (.4, .165)), nt=2.4, nb=2.8, cap=(.02, .16))
nose, room = shell(.36), shell(.05)                                         # the room inside runs out at the back
def SLOT(x, y, z): return np.maximum(poly(x, z, np.array(rrect(.088, .020, .019, 5)) + (0, .325)), 1.12 - y)
def whole(x, y, z): f = carve(nose(x, y, z), np.maximum(room(x, y, z) + .018, y - 1.02), .008); return carve(f, SLOT(x, y, z), .012)
F = whole


def body(h, real=False):
    b = Body(F, (.32, 1.34, .36, .14, .80), min(h, .008)); b.mark('dark', lambda x, y, z: np.maximum(room(x, y, z) + .009, y - 1.06)); b.mark('dark', lambda x, y, z: SLOT(x, y, z) + .001, lambda x, y, z: (y > 1.12) & (z < .40)); b.line(lambda x, y, z: y - .86 - .12 * (z - .5), lambda x, y, z: near(y, .7, 1.0), .003); return b.done()


WHEELS = (dict(dish=[(0, .55), (.30, .52), (.55, .30), (.86, .46), (1, .10)], holes=(4, .60, .200, .48, 2.8, .3), nuts=4, cap=(.024, .018)), dict(dish=[(0, .50), (.30, .46), (.55, .20), (.86, .40), (1, .10)], holes=(4, .60, .205, .50, 2.8, .3), nuts=4, cap=(.026, .018)))


def bits(add, real=False):
    """real: without the driver, the seat and the wheel in his hands, which the car itself has much better"""
    wheels4(add, XW, YW, R, W, (.128, .150), WHEELS, 26)
    T = lambda k, r, *ways: add(k, *[tube(bent(w, .09, 6), r, 12) for w in ways]); both = lambda k, r, *ways: add(k, *[twin(tube(bent(w, .09, 6), r, 12)) for w in ways]); m = 'cage/paint'
    # ---- the cage: a hoop behind the head, two bars down to the nose, stays to the tail
    T(m, .021, [(-.375, -.330, .170), (-.420, -.340, .70), (-.350, -.355, 1.310), (-.255, -.360, 1.415), (.255, -.360, 1.415), (.350, -.355, 1.310), (.420, -.340, .70), (.375, -.330, .170)], [(-.295, .115, 1.385), (.295, .115, 1.385)], [(-.330, .470, .800), (.330, .470, .800)], [(-.300, -.90, .660), (.300, -.90, .660)], [(-.36, -.330, .190), (.36, -.330, .190)], [(-.405, -.345, .92), (.405, -.345, .92)])
    both(m, .021, [(.290, -.350, 1.400), (.292, .120, 1.385), (.335, .480, .800), (.270, .800, .500), (.225, 1.060, .260)], [(.225, 1.080, .240), (.350, .620, .170), (.375, -.330, .170), (.290, -.800, .215), (.280, -1.090, .330)], [(.345, -.360, 1.290), (.300, -.900, .660), (.280, -1.090, .330)]); both(m, .017, [(.415, -.340, .640), (.430, .100, .590), (.338, .470, .780)], [(.395, -.330, .420), (.425, .150, .390), (.345, .560, .440), (.250, .900, .400)], [(.425, .100, .590), (.420, .150, .390), (.375, .200, .175)], [(.395, -.345, .92), (.300, -.900, .660)], [(.385, -.330, .420), (.300, -.900, .660)])
    both('bumper_F/metal', .015, [(.225, 1.040, .245), (.215, 1.270, .250), (.120, 1.345, .270), (.0, 1.350, .270)]); both('bumper_R/metal', .017, [(.280, -1.080, .330), (.310, -1.250, .360), (.200, -1.330, .370), (.0, -1.330, .370)]); both('nerf/metal', .017, [(.385, -.240, .200), (.640, -.200, .255), (.660, .200, .255), (.600, .420, .250), (.360, .520, .190)])
    add('roof/paint', rings([[(x, y, 1.440 - .16 * x * x - .10 * max(0, y) ** 2 / .1 * .16 + d) for x, d in [(x, .005) for x in np.linspace(-.300, .300, 13)] + [(x, -.005) for x in np.linspace(.300, -.300, 13)]] for y in np.linspace(-.415, .175, 9)], caps=True)); add('underbody/dark', block((0, .10, .152), (.330, .820, .005), .002, r=.05))
    # ---- side plates with the number, and the floor of the cockpit
    side = [(.420, .200), (.560, .230), (.530, .640), (.440, .720), (.060, .555), (-.300, .580), (-.300, .200)]; add('door_F?/paint', twin(slab(side, .006, frame((.440, 0, 0), (0, 1, 0), (0, 0, 1)), .002)))
    if not real: add('door/white', twin(slab(rrect(.175, .130, .02), .004, frame((.446, -.080, .385), (0, 1, 0), (0, 0, 1)), .001)))
    # ---- front legs: two wishbones, an upright, a long spring
    A, B = (.605, YW, .395), (.625, YW, .185); both('arms_F/metal', .0125, [(.130, 1.110, .420), A], [(.190, .800, .430), A]); both('arms_F/metal', .015, [(.100, 1.120, .235), B], [(.140, .760, .215), B]); both('arms_F/metal_dark', .009, [(.230, .870, .330), (.600, .860, .290)]); add('arms_F/metal', twin(tube([A, (.625, YW, .29), B], (.020, .030, .022), 12)), twin(lathe([(.034, -.075), (.034, .02)], (.665, YW, R[0]), 0, 24)))
    spring = lambda k, a, b, r, n: (add(k + '/gold', twin(coil(np.array(a) * .90 + np.array(b) * .10, np.array(a) * .25 + np.array(b) * .75, r, n, .0072))), add(k + '/metal', twin(tube([a, b], .012, 10)), twin(tube([np.array(a) * .92 + np.array(b) * .08, np.array(a) * .52 + np.array(b) * .48], r * .62, 14)))); spring('arms_F', (.300, .760, .660), (.500, .940, .225), .040, 8)
    # ---- hind legs: thigh, knee, shin; the knee stands above the tyre, the spring pushes it back
    P, K, H = np.array((.430, -.290, .300)), np.array((.480, -.735, .930)), np.array((.470, -YW, .302)); t = np.linspace(0, 1, 15); thigh = np.interp(t, [0, .12, .35, .70, .93, 1], [.030, .050, .066, .040, .026, .030])
    add('arms_R/paint', twin(tube([P + (K - P) * k + np.array((0, -.045, -.02)) * np.sin(PI * k) for k in t], thigh, 18)), twin(tube([K + (H - K) * k + np.array((0, -.045, 0)) * np.sin(PI * k) for k in t], np.linspace(.027, .019, 15), 14))); add('arms_R/metal', twin(tube([P, H], .017, 12)), twin(tube([(.300, -.700, .250), H], .014, 12)), *[twin(moved(lathe([(.001, -r * .9), (r * .9, -r * .9), (r, -r * .7), (r, r * .7), (r * .9, r * .9), (.001, r * .9)], (0, 0, 0), 0, 24), p)) for p, r in ((P, .040), (K, .038), (H, .048))])
    spring('arms_R', (.352, -.375, 1.180), tuple(K), .046, 7)
    # ---- the engine of a motorcycle, its chain, its pipe
    y = -.640; add('engine/metal', block((0, y, .360), (.215, .175, .120), .025), block((0, y + .010, .660), (.185, .085, .035), .015)); add('engine/metal_dark', *[block((0, y + .010 * k / 6, .490 + .0205 * k), (.200, .108, .0050), .002, r=.015) for k in range(7)], block((0, y, .555), (.170, .080, .085), .004)); add('engine/metal', moved(lathe([(.001, .022), (.070, .022), (.086, .008), (.088, 0)], (0, 0, 0), 0, 32), (.214, y + .02, .355)))
    for x in (-.135, -.045, .045, .135): add('engine/chrome', aim(lathe([(.022, 0), (.020, .055), (.030, .085), (.027, .085), (.016, .05)], (0, 0, 0), 2, 20), (0, .72, .70), (x, y + .085, .600))); T('engine/metal', .0155, [(x, y - .080, .590), (x, y - .185, .550), (x * .7 + .03, y - .225, .400), (x * .25 + .07, y - .270, .300), (.130, y - .345, .290)])
    pipe = bent([(.130, y - .320, .290), (.200, y - .470, .300), (.225, y - .400, .520), (.235, y - .440, .640)], .08, 9); add('engine/metal', tube(pipe, .026, 16)); d = unit((.03, -.60, .52)); q = np.array((.235, y - .420, .620)); add('engine/metal_dark', aim(lathe([(.024, 0), (.060, .040), (.062, .050)], (0, 0, 0), 2, 28), d, q)); add('engine/metal', aim(lathe([(.062, .050), (.064, .060), (.064, .330), (.060, .345)], (0, 0, 0), 2, 28), d, q)); add('engine/metal_dark', aim(lathe([(.060, .345), (.030, .385), (.030, .410), (.025, .410), (.025, .36), (.0002, .36)], (0, 0, 0), 2, 28), d, q))
    a, b = np.array((y, .365)), np.array((-YW, .302)); ra, rb = .072, .128; e = b - a; L = np.linalg.norm(e); g = np.arctan2(e[1], e[0]); al = np.arccos((ra - rb) / L); st = [(*(a + ra * np.array((np.cos(g + v), np.sin(g + v)))),) for v in np.linspace(al, 2 * PI - al, 16)] + [(*(b + rb * np.array((np.cos(g + v), np.sin(g + v)))),) for v in np.linspace(-al, al, 24)]; add('chain/paint', slab(st, .040, frame((-.262, 0, 0), (0, 1, 0), (0, 0, 1)), .010)); add('chain/metal', moved(lathe([(.030, -.05), (.040, -.045), (.040, -.024), (.0002, -.024)], (0, 0, 0), 0, 20), (-.262, -YW, .302)))
    add('axle/metal_dark', tube([(-.62, -YW, .302), (.62, -YW, .302)], .015, 12), *[twin(lathe([(.018, -.055), (.030, -.04), (.026, -.03), (.038, -.018), (.034, -.008), (.046, .004), (.046, .03)], (x, -YW, .302), 0, 20)) for x in (.42,)], lathe([(.05, -.05), (.05, .05)], (-.18, -YW, .302), 0, 24))
    # ---- somebody at the wheel
    for k, v in {}.items() if real else figure((0, -.085, .325), (0, -.185, .625), (0, -.130, .945), (.140, .235, .655), (.165, .345, .545), (.105, .800, .330)).items(): add(k, v)
    tilt = .42; c = np.array((0, .262, .655)); put = (lambda *a: None) if real else add; put('steering_wheel/trim', ring_tube([c + (.140 * np.cos(q), .140 * np.sin(q) * np.sin(tilt), .140 * np.sin(q) * np.cos(tilt)) for q in 2 * PI * np.arange(40) / 40], .0125, 10)); put('steering_wheel/metal_dark', *[tube([c, c + (.135 * np.cos(q), .135 * np.sin(q) * np.sin(tilt), .135 * np.sin(q) * np.cos(tilt))], .008, 8) for q in (0, PI, -PI / 2)], tube([c, c + (0, .25, -.11)], .012, 10))
    s = lambda at, h, r=.03: turned(block(at, h, .012, r=r), .30, (1, 0, 0), (0, -.20, .24)); put('seat/trim', s((0, -.285, .56), (.205, .022, .335), .10), twin(s((.200, -.225, .52), (.022, .070, .230))), block((0, -.02, .205), (.205, .200, .030), .012), twin(block((.205, -.02, .240), (.020, .190, .055), .010)), s((0, -.27, .930), (.120, .030, .075)))
    # ---- lamps, aerial, flaps, loops
    lamp_round(add, (.185, .178, 1.352), (.03, 1, -.05), .050, deep=.05, bezel=.010, real=real); add('lamps/trim', twin(aim(lathe([(.060, -.045), (.050, -.070), (.020, -.085), (.0002, -.085)], (0, 0, 0), 2, 32), (.03, 1, -.05), (.185, .178, 1.352))), twin(block((.185, .125, 1.352), (.010, .030, .020), .003)))      # two lamps under the bar of the roof
    add('body/trim', ring_tube([(a, .366, b) for a, b in outline(lambda a, b: nose(np.abs(a), .390 + 0 * a, b) + .009, (0, .46), 120)], .0135, 10))
    k = np.linspace(0, 1, 16); f = np.array((.300, -.375, 1.385)); add('wobble_aerial/trim', tube([f + (0, -.10 * t * t, .46 * t) for t in k], np.linspace(.0055, .0022, 16), 8), moved(lathe([(.016, -.02), (.016, .012), (.009, .040), (.006, .05)], (0, 0, 0), 2, 16), f))      # one whip aerial
    flaps(add, XW, YW, 0, (.080, .125), high=.27, low=.055, y=(YW - R[0] - .055, -YW - R[1] - .030)); both('flap/metal', .009, [(.345, .560, .440), (.66, YW - R[0] - .055, .325), (.76, YW - R[0] - .055, .325)], [(.300, -1.250, .360), (.55, -YW - R[1] - .03, .330), (.78, -YW - R[1] - .03, .325)])
    tow(add, (0, 1.350, .270), (0, 1, 0), .045); tow(add, (0, -1.335, .370), (0, -1, 0), .045)


if __name__ == '__main__': build('cricket', body, bits)
