"""Three rough ideas for the Peregrine, a falcon in a dive that somebody has built as a car: a (needle), b (dive), c (sunrise). One will stay. Metres; x right, y nose, z up.
python3 ideas.py cell a|b|c writes work/<idea>.npz"""
import os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'shell'))
from skin import *

YW, RT, TW, XW, FLOOR = 1.400, 0.345, 0.270, 0.800, 0.125
FAR = lambda x, y, z: np.full(np.shape(x), 9.0)
unit = lambda v: np.array(v, float) / np.linalg.norm(v)


def feather(root, tip, w, flat, bend=0.0, thick=.010):
    """a feather: narrow at its root, broad and round at its tip; flat: where its flat side looks, bend: how far its tip curls that way; [blade], [quill]"""
    root, tip = np.array(root, float), np.array(tip, float); d = unit(tip - root); n = np.array(flat, float); n = unit(n - d * (n @ d)); s = np.cross(d, n); R, way = [], []
    for t in np.concatenate([np.linspace(0, .80, 12), .80 + .20 * np.sin(np.linspace(.12, 1, 9) * np.pi / 2)]):
        b = w * (.34 + .66 * min(1, t / .75) ** .8) * (1 if t < .80 else max(.04, np.sqrt(max(0, 1 - ((t - .80) / .20) ** 2)))); c = root + (tip - root) * t + n * bend * t * t; way.append(c + n * thick)
        R.append([c + s * b * u + n * thick * v * (.25 + .75 * (1 - u * u)) for u, v in [(-1, 0), (-.6, 1), (0, 1), (.6, 1), (1, 0), (.6, -1), (0, -1), (-.6, -1)]])
    return rings(R, caps=True), tube(way[:-3], np.linspace(.011, .004, len(way) - 3), 8)


def turn(m, by, about, at): P, T, n = m; a = unit(about); c, s = np.cos(by), np.sin(by); P = P * c + np.cross(a, P) * s + np.outer(P @ a, a) * (1 - c); return P + np.array(at, float), T, None


def v10(add, y, z, long=.80, lean=.42):
    """the engine one sees: ten trumpets in two rows, their covers, and a turbo on either side"""
    bell = lambda: lathe([(.026, 0), (.026, .070), (.031, .110), (.044, .136), (.056, .142), (.050, .134), (.027, .100), (.020, .02)], (0, 0, 0), 2, 24)
    for k in range(5): add('key', twin(turn(bell(), lean, (0, 1, 0), (.105, y + long * (.40 - .20 * k), z + .055))))
    add('metal', twin(tube([(.105, y - long * .5, z), (.105, y + long * .5, z)], .070, 20))); add('dark', tube([(0, y - long * .55, z - .06), (0, y + long * .55, z - .06)], .130, 20)); a = np.linspace(-.6, 2 * np.pi * .92, 40)
    add('metal', twin(tube([(.335 + .001 * t, y - long * .62 + .078 * np.cos(t), z - .02 + .078 * np.sin(t)) for t in a], np.linspace(.026, .052, 40), 16))); add('key', twin(lathe([(.030, 0), (.034, .05), (.050, .085), (.046, .085), (.02, .02)], (.355, y - long * .62, z - .02), 0, 28)))


WH = wheels
def wheels(add):
    K = {}; WH(lambda k, *m: K.setdefault(k.split('/')[1], []).extend(m), XW, YW, RT, TW, swirl(7, .75)); [add(k, *m) for k, m in K.items()]


def turbine(add, x, y, z, r, blades, sweep=.5): ring, turning = fan(x, y, z, r, blades, sweep); add('metal', ring); add('fan', *turning)


def collect(f):
    def bits(): P = {}; f(lambda k, *m: P.setdefault(k, []).extend(m)); return P
    return bits


WELL = wells(YW, RT, RT + .060, .652, .652, .40)
def wheeled(whole): return lambda x, y, z: (lambda f: carve(f, WELL(x, y, z, f), .02))(whole(x, y, z))
def roomy(whole): return lambda x, y, z: WELL(x, y, z, whole(x, y, z)) - .006


# ================================================================== a: the needle
def idea_a():
    needle = loft(-2.05, 2.36, 0, Curve((2.36, .10), (2.0, .150), (1.4, .205), (.8, .275), (.2, .335), (-.4, .335), (-1.0, .270), (-1.6, .180), (-2.05, .130)), Curve((2.36, .475), (2.0, .545), (1.4, .650), (.9, .790), (.5, .930), (.1, 1.025), (-.3, 1.050), (-.8, .990), (-1.4, .860), (-2.05, .760)),
                  Curve((2.36, .42), (1.4, .48), (.4, .56), (-.6, .58), (-2, .60)), Curve((2.36, .370), (2.0, .365), (1.4, .300), (.8, .200), (.2, FLOOR), (-1.4, FLOOR), (-2.05, .40)), nt=2.2, nb=2.6, cap=(.10, .30))
    shell = loft(.62, 2.10, Curve((2.1, .775), (1.4, .800), (.62, .770)), Curve((2.1, .130), (1.7, .185), (1.4, .195), (1.0, .160), (.62, .050)), Curve((2.1, .34), (1.9, .58), (1.65, .752), (1.4, .815), (1.1, .770), (.62, .52)), Curve((2.1, .24), (1.4, .42), (.62, .36)), Curve((2.1, .15), (1.4, FLOOR), (.62, .20)), nt=2.6, nb=4, cap=(.30, .22))
    side = loft(-2.30, .42, Curve((.42, .52), (0, .640), (-.6, .730), (-1.4, .745), (-2.3, .745)), Curve((.42, .10), (0, .190), (-.6, .245), (-1.4, .245), (-2.0, .200), (-2.3, .165)), Curve((.42, .36), (0, .560), (-.5, .730), (-1.0, .820), (-1.4, .835), (-1.9, .770), (-2.3, .700)), Curve((.42, .26), (-.6, .42), (-2.3, .52)), Curve((.42, .15), (0, FLOOR), (-1.6, FLOOR), (-2.3, .25)), nt=2.7, nb=4, cap=(.05, .50))
    slab = loft(-1.80, .70, 0, Curve((.7, .30), (.2, .60), (-.4, .74), (-1.8, .74)), Curve((.7, .17), (-1.8, .20)), .15, FLOOR, nt=8, nb=8, cap=(.1, .3))
    whole = lambda x, y, z: join(join(join(needle(x, y, z), slab(x, y, z), .10), side(x, y, z), .09), shell(x, y, z), .001); F = wheeled(whole)
    def body(h):
        b = Body(F, (-2.36, 2.42, 1.03, .11, 1.08), h); b.mark('glass', lambda x, y, z: np.maximum(poly(y, z, [(1.30, .60), (.4, .72), (-.45, .82), (-.62, 1.0), (-.3, 1.2), (1.5, 1.2)], .04), x - .33), lambda x, y, z: (z > .56) & (x < .36) & (y < 1.45) & (y > -.7))
        b.mark('dark', roomy(whole)); b.mark('lamp', lambda x, y, z: poly(y, z, [(1.98, .42), (1.80, .60), (1.50, .74), (1.55, .64), (1.80, .46)], .02), lambda x, y, z: (x > .80) & (y > 1.4) & (y < 2.05) & (z > .38)); b.mark('taillamp', lambda x, y, z: np.abs(z - .56) - .012, lambda x, y, z: (y < -2.24) & (x > .5) & (z > .5)); return b.done()
    def bits(add):
        wheels(add); add('wing', foil(np.linspace(-.98, .98, 41), lambda x: .40 - .10 * (abs(x) / .98) ** 2, lambda x: (2.55 - .22 * (abs(x) / .98) ** 1.6, .165 + .02 * abs(x), .06), .09)); add('dark', twin(rings([[(.105 + a, 2.24 + b - .10 * k, .165 + .24 * k) for a, b in ((.010, 0), (0, .10), (-.010, 0), (0, -.10))] for k in np.linspace(0, 1, 5)])))
        for ya, za, yb, zb in ((1.55, .52, 1.42, .44), (1.05, .56, 1.38, .46), (1.45, .34, 1.42, .28)): add('dark', twin(tube([(.18, ya, za), (.66, yb, zb)], .016, 8)))
        v10(add, -1.25, .90, .66); turbine(add, 0, -2.10, .50, .235, 13)
        for k in range(-3, 4): a = .22 * k; add('paint' if k % 2 else 'wing', feather((.04 * k, -1.75, .86 - .004 * abs(k)), (.98 * np.sin(a), -1.75 - .98 * np.cos(a), .98 - .02 * abs(k)), .125, (0, 0, 1), .05)[0])
        add('paint', rings([[(t, y, .85), (t * .6, y, z), (-t * .6, y, z), (-t, y, .85)] for y, z, t in [(-.55, .98, .010), (-.8, 1.10, .014), (-1.3, 1.16, .014), (-1.85, 1.20, .012), (-1.95, 1.18, .006)]], caps=True)); add('metal', twin(lathe([(.040, -.12), (.055, -.12), (.055, .10)], (.42, -2.10, .60), 1, 28)))
    make(HERE, body, collect(bits), 'a')


# ================================================================== b: the dive
def idea_b():
    bird = loft(-2.05, 2.28, 0, Curve((2.28, .055), (2.12, .130), (1.85, .225), (1.4, .320), (.8, .395), (.2, .430), (-.4, .400), (-1.1, .300), (-2.05, .170)), Curve((2.28, .30), (2.12, .425), (1.85, .550), (1.4, .690), (.9, .855), (.45, 1.010), (0, 1.095), (-.45, 1.090), (-1.0, .985), (-1.6, .850), (-2.05, .770)),
                Curve((2.28, .24), (1.85, .36), (1.0, .46), (-.4, .55), (-2, .58)), Curve((2.28, .125), (2.12, .150), (1.85, .200), (1.4, .160), (.9, FLOOR), (-1.4, FLOOR), (-2.05, .36)), nt=2.25, nb=2.8, cap=(.10, .16))
    pinion = loft(-2.62, 2.05, Curve((2.05, .70), (1.7, .765), (1.4, .785), (.6, .770), (-.3, .775), (-1.0, .790), (-1.4, .785), (-2.0, .740), (-2.62, .660)), Curve((2.05, .10), (1.7, .195), (1.4, .215), (.8, .170), (.2, .140), (-.4, .165), (-1.0, .220), (-1.4, .230), (-2.0, .150), (-2.62, .020)), Curve((2.05, .42), (1.8, .655), (1.4, .845), (1.0, .830), (.4, .760), (-.3, .790), (-1.0, .905), (-1.4, .940), (-2.0, .915), (-2.62, .870)),
                  Curve((2.05, .30), (1.4, .46), (0, .46), (-1.4, .54), (-2.0, .72), (-2.62, .85)), Curve((2.05, .19), (1.6, .13), (-1.55, .13), (-1.9, .42), (-2.62, .83)), nt=2.4, nb=3, cap=(.02, .24))
    slab = loft(-1.70, 1.75, 0, .72, Curve((1.75, .20), (-1.7, .22)), .16, FLOOR, nt=8, nb=8, cap=(.1, .1)); bridge = loft(.15, 1.15, 0, .74, Curve((1.15, .50), (.65, .64), (.15, .60)), .50, Curve((1.15, .44), (.65, .42), (.15, .46)), nt=5, nb=3, cap=(.4, .4))
    whole = lambda x, y, z: join(join(join(bird(x, y, z), slab(x, y, z), .10), bridge(x, y, z), .16), pinion(x, y, z), .10); F = wheeled(whole); cheek = [(1.93, .47), (1.62, .56), (1.42, .54), (1.50, .40), (1.66, .24), (1.78, .20), (1.80, .34)]
    def body(h):
        b = Body(F, (-2.68, 2.34, 1.04, .11, 1.13), h); b.mark('glass', lambda x, y, z: poly(y, z, [(1.12, .72), (.4, .80), (-.55, .88), (-.80, .98), (-.42, 1.04), (-.05, 1.2), (1.2, 1.2)], .05), lambda x, y, z: (z > .68) & (x < .42) & (y < 1.2) & (y > -.9))
        b.mark('dark', roomy(whole)); b.mark('dark', lambda x, y, z: poly(y, z, cheek, .03), lambda x, y, z: (x < .40) & (y > 1.35) & (y < 2.0) & (z > .15) & (z < .62)); b.mark('eye', lambda x, y, z: np.hypot((y - 1.655) / 1.5, z - .475 + .10 * (y - 1.65)) - .040, lambda x, y, z: (x < .40) & (y > 1.5) & (y < 1.8) & (z > .40))
        b.mark('taillamp', lambda x, y, z: np.abs(z - .800 - .10 * (y + 2.3)) - .011, lambda x, y, z: (y < -1.98) & (x > .60) & (z > .60))
        for k in range(4): b.line(lambda x, y, z, k=k: z - .33 - .125 * k - .30 * step(-.1 - .1 * k, -2.5, y) * (1 - .22 * k), lambda x, y, z: (x > .70) & (y < .45) & (z > .25) & (y > -2.45), .004)
        return b.done()
    def bits(add):
        wheels(add); v10(add, -1.28, .93, .70); turbine(add, 0, -1.98, .500, .265, 13)
        for k in range(-3, 4): a = .235 * k; add('paint' if k % 2 else 'wing', feather((.045 * k, -1.62, .885 - .006 * abs(k)), (1.02 * np.sin(a), -1.62 - 1.02 * np.cos(a), 1.02 - .035 * abs(k)), .150, (0, 0, 1), .07)[0])
        add('metal', twin(lathe([(.044, -.14), (.060, -.14), (.060, .10)], (.34, -1.86, .72), 1, 28)))
    make(HERE, body, collect(bits), 'b')


# ================================================================== c: sunrise
def idea_c():
    head = loft(-.35, 2.26, 0, Curve((2.26, .045), (2.10, .150), (1.80, .310), (1.35, .420), (.85, .430), (.35, .350), (-.35, .200)), Curve((2.26, .25), (2.10, .440), (1.80, .720), (1.45, .940), (1.05, 1.055), (.65, 1.045), (.2, .920), (-.35, .700)), Curve((2.26, .20), (1.8, .40), (1.0, .52), (-.35, .46)), Curve((2.26, .11), (2.05, .15), (1.6, .15), (1.0, FLOOR), (-.35, FLOOR)), nt=2.2, nb=2.6, cap=(.30, .14))
    trunk = loft(-1.95, .60, 0, Curve((.6, .24), (0, .230), (-.8, .200), (-1.5, .230), (-1.95, .330)), Curve((.6, .60), (0, .640), (-.8, .600), (-1.5, .720), (-1.95, .960)), Curve((.6, .4), (-1.95, .60)), Curve((.6, FLOOR), (-1.2, FLOOR), (-1.95, .24)), nt=2.4, nb=2.6, cap=(.02, .3)); drum = lambda x, y, z: np.maximum(np.hypot(x, z - .640) - .470, np.abs(y + 1.88) - .13) - .015
    hole = lambda x, y, z: np.maximum(np.hypot(x, z - .640) - .425, y + 1.84); slab = loft(-1.70, .95, 0, Curve((.95, .40), (.3, .62), (-.6, .66), (-1.7, .60)), .175, .15, FLOOR, nt=8, nb=8, cap=(.1, .3))
    whole = lambda x, y, z: carve(join(join(join(head(x, y, z), trunk(x, y, z), .14), slab(x, y, z), .10), drum(x, y, z), .12), hole(x, y, z), .015); F = whole
    def body(h):
        b = Body(F, (-2.08, 2.32, .72, .10, 1.15), h); b.mark('glass', lambda x, y, z: poly(y, z, [(1.95, .56), (1.2, .52), (.55, .60), (.12, .80), (.30, 1.3), (1.95, 1.3)], .06), lambda x, y, z: (z > .48) & (y > .05) & (y < 2.0)); b.mark('dark', lambda x, y, z: hole(x, y, z) - .006)
        b.mark('eye', lambda x, y, z: np.hypot((y - 1.93) / 1.5, z - .405) - .034, lambda x, y, z: (y > 1.8) & (z < .48) & (z > .34)); return b.done()
    def bits(add):
        wheels(add); v10(add, -.98, .80, .80); turbine(add, 0, -1.90, .640, .405, 17, .6)
        for k in range(-6, 7): a = .262 * k; s, c = np.sin(a), np.cos(a); q = .47; L = .66 - .16 * (abs(k) / 6) ** 1.5; add('paint' if k % 2 else 'wing', feather((q * s, -1.90, .640 + q * c), ((q + L) * s, -2.08, .640 + (q + L) * c), .118, (0, 1, 0), -.10)[0])
        for sy in (1, -1):                                                 # a foot that grips each wheel: three toes over the tyre
            for o in (-.085, 0, .085): a = np.linspace(-.15, 2.05 if o == 0 else 1.75, 18); add('paint', twin(tube([(XW + o * (.8 + .3 * np.sin(t)), sy * YW - np.cos(t) * .40, RT + .40 * np.sin(t)) for t in a], np.linspace(.040, .010, 18), 12)))
            for za, zb in ((.50, .42), (.22, .26)): add('dark', twin(tube([(.22, sy * YW - .30 * (sy > 0) + .20 * (sy < 0), za), (XW - .10, sy * YW, zb)], .020, 8)))
            add('paint', twin(tube([(.24, sy * YW - .36, .46), (.50, sy * YW - .42, .50), (XW, sy * YW - .40, RT + .02)], [.055, .045, .046], 14)))
        for k in range(5): add('paint' if k % 2 else 'wing', twin(feather((.20 + .02 * k, .10 - .13 * k, .50 + .02 * k), (1.00 - .035 * k, -.30 - .26 * k, .62 + .07 * k), .110, (0, -.15, 1), .05)[0]))
        for x in (.10, .20): add('metal', twin(lathe([(.030, -.10), (.042, -.10), (.042, .30)], (x, -2.02, .165), 1, 24)))
    make(HERE, body, collect(bits), 'c')


if __name__ == '__main__': dict(a=idea_a, b=idea_b, c=idea_c)[sys.argv[2]]()
