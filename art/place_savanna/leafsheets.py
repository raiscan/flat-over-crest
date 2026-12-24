"""Leaf sheets of the plains, painted with the tools of art/plants/leaves.py:
acacia  twig ends of an umbrella thorn: tufts of feathered leaves on short spurs, long pale thorns in pairs
oatgrass  stalks of tall dry grass with hanging spikelets
Run from the root of the checkout: python art/place_savanna/leafsheets.py [name ...] --look <folder>"""
import math
import sys
from pathlib import Path

source = (Path(__file__).resolve().parents[1] / 'plants/leaves.py').read_text()
tool = {'__name__': 'leaves'}
exec(compile(source.rsplit('\nmain()', 1)[0], 'leaves.py', 'exec'), tool)
lin, ovate, curve, along, inside, pick = (tool[k] for k in ('lin', 'ovate', 'curve', 'along', 'inside', 'pick'))
tool['cv2'].setNumThreads(1)

GREEN = [((112, 118, 58), 4), ((92, 104, 50), 4), ((132, 132, 70), 3), ((78, 90, 46), 3), ((158, 146, 84), 1.2)]
WOOD = (104, 86, 68)
FEATHER = ovate(.15, .45, 2.6)


def feather(s, x, y, ang, L, own, z):
    """one leaf: a midrib with four to seven pairs of little feathers"""
    r = s.r
    p, a = curve(x, y, ang, L, r.uniform(-.5, .5), n=5)
    if not inside(p):
        return
    s.twig(p, .0010, .0006, lin((150, 146, 86)), z - .01)
    pairs = int(r.integers(4, 8))
    seen = r.uniform(.45, 1)      # how flat the leaf is turned to us
    for i in range(pairs):
        t = (i + .8) / pairs
        px, py, b = along(p, a, t)
        l = L * .50 * (1 - .45 * abs(t - .5) * 2) * r.uniform(.85, 1.1)
        for k in (1, -1):
            c = (own * .7 + pick(r, GREEN) * .3) * r.uniform(.82, 1.16)
            s.leaf(px, py, b + k * math.radians(62 * seen + r.normal(0, 6)), l, FEATHER, c, z + r.normal(0, .04), fore=1.0,
                   tilt=(float(r.normal(0, .22)), float(r.normal(.1, .22))), fold=.05, bend=k * .3, teeth=(.65, 11), veins=1, rib=.18, through=.62, rough=.62)


def tufts(s, p, a, own, z, step=.030, t0=.05):
    r = s.r
    total = sum(math.dist(p[i], p[i + 1]) for i in range(len(p) - 1))
    n = max(2, int(total * (1 - t0) / step))
    for i in range(n + 1):
        x, y, b = along(p, a, t0 + (1 - t0) * i / n)
        up = float(min(1, max(0, z + r.normal(0, .18))))
        for _ in range(int(r.integers(2, 5))):
            feather(s, x, y, b + r.uniform(-1.9, 1.9), r.uniform(.034, .058), own, up)
        if r.random() < .55:
            for k in (1, -1):
                g = b + k * math.radians(r.uniform(50, 80))
                l = r.uniform(.018, .042)
                s.twig([(x, y), (x + math.cos(g) * l, y + math.sin(g) * l)], .0012, .0003, lin((226, 214, 190)), up + .02)


def acacia(s):
    r = s.r
    p, a = curve(.5, .015, math.pi / 2 + r.uniform(-.1, .1), .90, r.uniform(-.25, .25), wobble=.42, r=r)
    s.twig(p, .0052, .0016, lin(WOOD), .5)
    own = pick(r, GREEN)
    tufts(s, p, a, own, .6, t0=.30)
    side = 1
    m = int(r.integers(12, 16))
    for i in range(m):
        t = .06 + .88 * (i + r.random() * .6) / m
        x, y, b = along(p, a, t)
        l = .44 * (1.04 - .60 * t) * r.uniform(.75, 1.1)
        for _ in range(6):
            q, qa = curve(x, y, b + side * math.radians(r.uniform(38, 66)), l, -side * r.uniform(-.1, .5), wobble=.5, r=r)
            if inside(q):
                break
            l *= .82
        else:
            side = -side
            continue
        z = r.uniform(.25, .75)
        s.twig(q, .0027, .0010, lin(WOOD), z)
        own = pick(r, GREEN)
        tufts(s, q, qa, own, z, t0=.16)
        for _ in range(int(r.integers(1, 4))):
            x2, y2, b2 = along(q, qa, r.uniform(.2, .8))
            g, ga = curve(x2, y2, b2 + (1 if r.random() < .5 else -1) * math.radians(r.uniform(30, 65)), l * r.uniform(.25, .5), r.uniform(-.3, .3), wobble=.4, r=r)
            if inside(g):
                s.twig(g, .0015, .0007, lin(WOOD), z - .05)
                tufts(s, g, ga, own, z - .06)
        side = -side


STRAW = [((222, 190, 122), 4), ((206, 170, 98), 4), ((236, 212, 156), 2), ((184, 146, 82), 2)]
HEAD = [((196, 152, 82), 4), ((214, 174, 100), 3), ((168, 122, 60), 2), ((232, 200, 130), 2)]


def oatgrass(s):
    """a sheaf of stalks from one foot; blades below, spikelets that hang from the bent tips"""
    r = s.r
    for i in range(30):      # blades
        x = .5 + r.normal(0, .05)
        p, a = curve(x, .005, math.pi / 2 + r.normal(0, .30), r.uniform(.30, .72), r.normal(0, .9), n=9)
        if inside([(.5, .5)] + p[1:]):
            s.twig(p, r.uniform(.0035, .0060), .0012, pick(r, STRAW) * r.uniform(.70, .98), r.uniform(.1, .6))
    for i in range(15):      # stalks
        x = .5 + r.normal(0, .045)
        for _ in range(8):
            lean = r.normal(0, .20)
            p, a = curve(x, .005, math.pi / 2 + lean, r.uniform(.66, .95), (1 if lean < 0 else -1) * r.uniform(.05, .6) * -1, n=14)
            if inside(p):
                break
        else:
            continue
        z = r.uniform(.35, .95)
        c = pick(r, STRAW)
        s.twig(p, .0028, .0013, c, z)
        for j in range(int(r.integers(9, 16))):
            t = 1 - .30 * r.random() ** 1.2
            x1, y1, b = along(p, a, t)
            side = 1 if r.random() < .5 else -1
            g = -math.pi / 2 + side * r.uniform(.15, 1.0)
            k = r.uniform(.008, .022)
            x2, y2 = x1 + math.cos(g) * k, y1 + math.sin(g) * k
            s.twig([(x1, y1), (x2, y2)], .0009, .0007, c, z)
            s.leaf(x2, y2, -math.pi / 2 + side * r.uniform(.0, .5), r.uniform(.034, .056), ovate(.13, .35, 1.4), pick(r, HEAD) * r.uniform(.85, 1.15), z + .02,
                   tilt=(float(r.normal(0, .3)), float(r.normal(.1, .3))), fold=.3, veins=3, rib=.25, through=.7, rough=.6)


SIZE = {'acacia': 1024, 'oatgrass': 512}
tool['SHEETS'].clear()
tool['SHEETS'].update(acacia=acacia, oatgrass=oatgrass)
tool['GAIN'].update(acacia=1.0, oatgrass=1.0)

if __name__ == '__main__':
    args = sys.argv[1:]
    i = args.index('--look')
    look, names = args[i + 1], args[:i] + args[i + 2:]
    for name in names or SIZE:
        tool['CELL'], tool['N'] = SIZE[name], SIZE[name] * tool['OVER']
        sys.argv = ['leaves.py', name, '--look', look]
        tool['main']()
        if name == 'acacia':   # leaves this small need no finer bumps: half the size, a third of the bytes
            cv2, f = tool['cv2'], 'assets/plants/tex/acacia_nrm.jpg'
            im = cv2.imread(f)
            cv2.imwrite(f, cv2.resize(im, (1024, 1024), interpolation=cv2.INTER_AREA), [*tool['FULL'][:1], 78, *tool['FULL'][2:]])
