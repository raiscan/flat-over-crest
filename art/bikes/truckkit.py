"""What the five trucks share: one desert tyre and one wheel in different sizes, axles, long springs, frame, engine, turbo, tanks, lamps, mirrors, a cab with panes in it, and a driver. The sketches of the Daft (daft_sketch.py) use it too."""
from bikekit import *

R, WT, RR = .63, .38, .285                                                 # wheel and tyre; a truck may set its own before it builds
def tyre_():
    k = R / .72; T = Tread(R - .030 * k, WT, RR, WT * .74, WT * .28, 3.4); rows = [(.13, .105, 0, .60, .5, 1), (.42, .13, .5, .62, .35, 1), (.76, .16, 0, .60, 0, 1), (.985, .05, 0, .50, 0, .75)]; return [T.carcass(140), knobs(T, rows, 30, .030 * k)]
def one_wheel(face='alu'):
    """for the right side, round (0, 0, 0)"""
    k = RR / .33; rm = rim(RR, WT * .74, [(0, .30), (.30, .28), (.42, -.10), (.80, -.15), (1, .10)], holes=(8, .62, .085, .16, 2.4, .2), nuts=10, cap=(.075 * k, .05 * k), bead=.022 * k, fine=12); return [('tyre', m) for m in tyre_()] + [(dict(metal='chrome', chrome='metal_dark', disc='metal_dark').get(n, n if n != 'rim' else face), m) for n, m in rm]
def wheels_(b, axles, xw, drop=None, face='alu'):
    """axles: {name: place along the truck}, or half the wheelbase; drop: how far each axle hangs down (metres) when the truck is in the air"""
    axles = axles if isinstance(axles, dict) else dict(F=axles, R=-axles); W = one_wheel(face)
    for i, (n, y) in enumerate(axles.items()):
        for side, sx in (('R', 1), ('L', -1)):
            for mat, m in W: g = moved(m, (xw, y, R - (drop or {}).get(n, 0))); b.add('wheel_%s%s/%s' % (n, side, mat), g if sx > 0 else flip(g))
def spare(b, at, look=(1, 0, 0), node='spare'):
    u = unit(look); v = unit(np.cross(u, (0, 1, 0) if abs(u[1]) < .9 else (0, 0, 1))); w = np.cross(u, v)
    for mat, m in one_wheel(): b.add('%s/%s' % (node, mat), (m[0] @ np.stack([u, v, w]) + V(*at), m[1], None))
def snail(b, at, look, r, node='engine'):
    """a turbo as big as a bucket"""
    at = V(*at); u = unit(look); x = unit(np.cross(u, (0, 0, 1))); y = np.cross(x, u); k = np.linspace(0, 2 * PI * .95, 40); way = [at + (x * np.cos(q) + y * np.sin(q)) * r * .78 for q in k] + [at + x * r * .78 - y * r * f for f in (-.1, -.7, -1.3)][1:]; b.add(node + '/alu', hose(way, [r * (.22 + .28 * q / (2 * PI)) for q in k] + [r * .52, r * .52], 16)); b.add(node + '/alu', turn_on([(r * .95, -r * .3), (r * .95, r * .2), (r * .55, r * .5), (r * .55, r * .95), (r * .62, r), (r * .52, r * 1.0), (r * .50, r * .5)], at, u, 32)); b.add(node + '/dark', turn_on([(r * .52, r * .6), (.0002, r * .6)], at, u, 24)); b.add(node + '/burnt', turn_on([(.0002, -r * .95), (r * .7, -r * .9), (r * .85, -r * .5), (r * .8, -r * .3)], at, u, 32))
def motor(b, y, z=1.02, x=.62, r=.15, k=1.0):
    """one of the two: six cylinders in a row, along the frame. k: how long it is"""
    b.two('engine/metal_dark', block((.21, y, z - .10), (.22, .62 * k, .30), .03)); b.add('engine/metal_dark', block((0, y, z - .42), (.30, .50 * k, .06), .03)); b.two('engine/alu', *[block((.33, y + (-.50 + .2 * i) * k, z + .24), (.13, .085 * k, .055), .02) for i in range(6)], *[hexes([(.33, y + (-.50 + .2 * i) * k, z + .295)], (0, 0, 1), .016, .014)[0] for i in range(6)]); b.two('engine/metal', *[block((.44, y + (-.50 + .2 * i) * k, z - .08), (.012, .060 * k, .11), .006) for i in range(6)]); b.two('engine/burnt', hose([(.46, y - .52 * k, z + .13), (.47, y, z + .12), (.46, y + .52 * k, z + .13)], .055, 14), *[rod((.36, y + (-.50 + .2 * i) * k, z + .14), (.47, y + (-.50 + .2 * i) * k, z + .125), .036, 12) for i in range(6)]); snail(b, (x, y + .10 * k, z + .02), (0, 1, 0), r); snail(b, (-x, y + .10 * k, z + .02), (0, 1, 0), r)
def under(b, axles, zf, drop=None, engines=True, ends=None, spring='accent', long=1.0):
    """frame, axles, springs. ends: rear and front end of the frame"""
    axles = axles if isinstance(axles, dict) else dict(F=axles, R=-axles); ya, yb = ends or (min(axles.values()) - 1.05, max(axles.values()) + 1.0); mid = (ya + yb) / 2
    b.two('frame/frame', box_bar([(.44, ya, zf - .10), (.44, yb, zf - .10)], .10, .035, .01)); b.add('frame/frame', *[box_bar([(-.44, y, zf - .10), (.44, y, zf - .10)], .06, .05, .01, (0, 1, 0)) for y in np.linspace(ya + .1, yb - .1, 6)])
    for n, y in axles.items():
        s = 1 if y > mid else -1; z = R - (drop or {}).get(n, 0); k = 'axle_' + n; b.add(k + '/metal_dark', hose([(-.80, y, z), (0, y, z), (.80, y, z)], .075, 16), egg((0, y, z), .21, .23, .23, 24, 16)); b.two(k + '/' + spring, coil((.52, y + s * .16, zf + .36 * long), (.52, y + s * .16, z + .06), .115, 7, .019)); b.two(k + '/black', rod((.60, y - s * .22, zf + .34 * long), (.62, y - s * .16, z + .02), .040, 16), rod((.42, y - s * .24, zf + .34 * long), (.44, y - s * .18, z + .02), .040, 16)); b.two(k + '/metal', rod((.42, y - s * 1.05, zf - .10), (.50, y, z - .08), .035, 14)); b.add(k + '/metal', rod((0, y - s * .18, z), (0, y - s * 1.3, zf - .18), .045, 16))
    if engines: motor(b, .28); motor(b, -1.05)


# ------------------------------------------------------------------ cabs
def cabin(b, F, box, front, side, h=.022, marks=(), lines=(), start=1.0, node='cab', x0=.7, seal_r=.014):
    """a cab with panes. front: outline of the windscreen in (x, z), or a list of them; side: outline of the side window in (y, z); start: a place inside, well behind the windscreen"""
    fr = front if isinstance(front[0], list) else [front]; W = [lambda x, y, z, f=f: np.maximum(poly(x, z, f), start - y) for f in fr] + [lambda x, y, z: np.maximum(poly(y, z, side), x0 - x)]; b.panel(node + '/paint', F, box, W, h, thick=.045, inside='black', marks=marks, lines=lines); g = Body(lambda x, y, z: F(x, y, z) + .012, box, h)
    for w in W: g.mark('pane', w)
    b.P.setdefault(node + '/screen', []).append(g.done()['pane'])
    for f in fr:
        q = ring_tube(straight(F, f, start, 1), seal_r, 8); b.add(node + '/rubber', q); (min(p[0] for p in f) > 0) and b.add(node + '/rubber', flip(q))
    P = np.array([(x0, p, q) for p, q in side], float)
    for _ in range(120): P[:, 0] -= np.clip(F(P[:, 0], P[:, 1], P[:, 2]), -.02, .02)
    b.two(node + '/rubber', ring_tube(P, seal_r, 8))
def pane(a, c, r, at=(0, 0)): return [(p + at[0], q + at[1]) for p, q in rrect(a, c, r, 7)]
def lamp(b, at, look, r, node='cab', ring='chrome', both=True):
    """a round lamp with its ring, glass and bulb"""
    put = b.two if both else b.add; put('%s/%s' % (node, ring), turn_on([(r + .006, -.06), (r + .018, -.004), (r + .014, .012), (r - .004, .004)], at, look, 40)); put(node + '/lampbed', turn_on([(r, 0), (r * .6, -r * .30), (.0002, -r * .38)], at, look, 36)); put(node + '/eye', turn_on([(r * .99 * np.sin(q), r * .24 * np.cos(q)) for q in np.linspace(PI / 2, .001, 8)], at, look, 36)); put(node + '/white', turn_on([(.0002, -r * .02), (r * .13, -r * .05), (r * .13, -r * .2)], at, look, 14))
def glasses(b, y, z, x=1.40, node='cab', foot=1.10, high=.26):
    """the two big mirrors on their frames"""
    b.two(node + '/black', bar([(foot, y - .10, z + high + .04), (x + .02, y + .02, z + high + .06), (x + .02, y + .02, z - high - .08), (foot, y - .08, z - high - .16)], .014, .05), slab(rrect(.12, high, .04), .05, frame((x, y, z), (1, 0, 0), (0, 0, 1)), .015)); b.two(node + '/mirror', slab(rrect(.105, high - .02, .035), .004, frame((x, y - .027, z), (1, 0, 0), (0, 0, 1)), .001))
def fuel(b, y0, y1, x=.86, z=.92, r=.25, mat='alu', both=True): (b.two if both else b.add)('frame/' + mat, moved(lathe([(.0002, y0), (r * .9, y0), (r, y0 + .03), (r, y1 - .03), (r * .9, y1), (.0002, y1)], (0, 0, 0), 1, 40), (x, 0, z))); (b.two if both else b.add)('frame/metal', *[moved(lathe([(r, q - .02), (r + .006, q - .018), (r + .006, q + .018), (r, q + .02)], (0, 0, 0), 1, 40), (x, 0, z)) for q in (y0 + (y1 - y0) * .25, y0 + (y1 - y0) * .75)])
def tail_(b, y, z, x=1.02, node='box', flap=None): b.two(node + '/taillamp', slab(rrect(.10, .050, .02), .03, frame((x, y - .015, z), (1, 0, 0), (0, 0, 1)), .008)); b.two(node + '/amber', slab(rrect(.045, .050, .02), .03, frame((x - .16, y - .015, z), (1, 0, 0), (0, 0, 1)), .008)); b.add(node + '/metal', block((0, y - .02, z - .16), (x + .08, .05, .06), .01)); flap is not None and b.two(node + '/black', slab(rrect(WT * .55, .26, .02), .015, frame((flap[0], flap[1], flap[2]), (1, 0, 0), (0, .08, 1)), .004))
def wipers(b, F, z, start, x=.42, lean=.35, long=.30):
    for s in (1, -1): q = V(s * x, 0, z); p = straight(lambda a, c, d: F(a, c, d), [(q[0], z), (q[0] - .34, z + lean)], start, 1); d = unit(p[1] - p[0]); b.add('cab/black', rod(p[0] + V(0, .012, 0), p[1] + V(0, .03, 0), .010, 8), rod(p[1] + V(0, .022, 0) - d * long, p[1] + V(0, .022, 0) + d * long, .012, 8))
def number(b, at, a=.24, c=.18, node='cab', out=.006): b.two(node + '/white', slab(rrect(a, c, .02), .006, frame(V(*at) + V(out, 0, 0), (0, 1, 0), (0, 0, 1)), .0015))


def faces(b, y, z): b.two('body/chrome', *[turn_on([(.155, -.05), (.165, 0), (.150, .015), (.140, .0)], (.88, y, z + dz), (0, 1, 0), 36) for dz in (0,)]); b.two('body/lampbed', turn_on([(.145, 0), (.08, -.04), (.0002, -.05)], (.88, y + .012, z), (0, 1, 0), 32)); b.two('body/eye', turn_on([(.145 * np.sin(q), .035 * np.cos(q)) for q in np.linspace(PI / 2, .001, 8)], (.88, y + .012, z), (0, 1, 0), 32)); b.add('body/black', slab(rrect(.55, .16, .03), .03, frame((0, y + .01, z), (1, 0, 0), (0, 0, 1)), .008)); b.add('body/metal', *[slab(rrect(.52, .010, .004), .02, frame((0, y + .03, z + d), (1, 0, 0), (0, 0, 1)), .003) for d in np.linspace(-.13, .13, 7)]); b.add('body/black', slab(rrect(1.20, .13, .05), .20, frame((0, y + .08, z - .36), (1, 0, 0), (0, 0, 1)), .03))
def stacks(b, y, z, x, r=.15):
    """two chimneys, one for each engine's turbos"""
    b.two('exhaust/chrome', hose(flow([(.70, y - .15, 1.05), (x - .02, y - .05, 1.20), (x + .02, y, 1.70), (x + .02, y, z), (x + .02, y - .10, z + .38), (x + .04, y - .34, z + .60)], 60), r, 28, caps=False)); d = unit((.02, -.24, .22)); [b.two('exhaust/' + k, m) for k, m in zip(('chrome', 'dark'), mouth(V(x + .04, y - .34, z + .60) + d * .01, d, r, .15, .006))]
def wing(b, y, z0, z1):
    """an ironing board"""
    e = [(-.62, -.14), (-.50, -.17), (.20, -.17), (.48, -.11), (.64, -.02), (.66, .0), (.64, .02), (.48, .11), (.20, .17), (-.50, .17), (-.62, .14)]; b.add('wing/seat_b', slab(e, .035, frame((0, y, z1), (1, 0, 0), unit((0, .97, -.16))), .012)); b.add('wing/metal', *[slab([(q[0] * 1.01, q[1] * 1.02) for q in e], .012, frame((0, y, z1 - .024), (1, 0, 0), unit((0, .97, -.16))), .003)]); b.add('wing/metal', *[rod((x, y + s * .12, z0 - .05), (x, y - s * .10, z1 - .03), .012, 8) for x in (-.34, .30) for s in (1, -1)], *[rod((x - .0, y - .10, z1 - .035), (x, y + .10, z1 - .06), .010, 8) for x in (-.34, .30)])
def driver(b, x, y, z):
    """somebody very small behind a very large window"""
    t = Bike('x'); rider(t.add, (0, y, z), (.16, y + .42, z + .36), (.16, y + .62, z - .26), 4, h=.020)
    for k, v in t.P.items(): b.P.setdefault(k.replace('rider/', 'crew/'), []).extend(moved(m, (x, 0, 0)) for m in v)      # he belongs to it: always there
    b.add('cab/black', ring_tube([V(x, y + .44, z + .40) + V(.21 * np.cos(q), .21 * np.sin(q) * .75, -.21 * np.sin(q) * .66) for q in np.linspace(0, 2 * PI, 30, endpoint=False)], .014, 8), block((x, y - .06, z - .14), (.25, .25, .05), .02), block((x, y - .28, z + .28), (.25, .05, .38), .03))


Y_CAB, Y_PEAK, Y_BACK = 2.92, 2.72, -3.45
def luton_body(b, sketch=False, h=.030):
    """cab with a flat face; behind and above it the box"""
    arch = lambda x, y, z: np.minimum(np.hypot(y - 2.05, z - .80) - .93, np.hypot(y + 2.05, z - .80) - .93); cab0 = lambda x, y, z: box(x, y - 2.12, z - 2.02, 1.16, .80, .98, .13); cab = lambda x, y, z: carve(cab0(x, y, z), np.maximum(arch(x, y, z), .50 - x), .05)
    bx = lambda x, y, z: np.minimum(box(x, y + 1.02, z - 2.72, 1.25, 2.42, 1.58, .045), box(x, y - 1.70, z - 3.66, 1.25, 1.12, .64, .045)); bx2 = lambda x, y, z: carve(bx(x, y, z), np.maximum(arch(x, y, z), .55 - x), .05)
    screen = lambda x, y, z: np.maximum(poly(x, z, [(p, q + 2.42) for p, q in rrect(1.00, .36, .10)]), 2.7 - y); side = lambda x, y, z: np.maximum(poly(y, z, [(p + 2.24, q + 2.42) for p, q in rrect(.46, .34, .09)]), .9 - x)
    b.skin('cab/paint', cab, (1.25, 3.0, 1.2, 1.0, 3.05), h * .8, marks=[('hole' if not sketch else 'glass', screen, None), ('hole' if not sketch else 'glass', side, None)], lines=[(lambda x, y, z: poly(y, z, [(p + 2.22, q + 2.05) for p, q in rrect(.56, .82, .10)]), lambda x, y, z: x > 1, .010)]); b.skin('box/paint', bx2, (-3.5, 2.9, 1.3, 1.1, 4.35), h, marks=[('paint2', lambda x, y, z: np.abs(z - 3.10) - .16, lambda x, y, z: x > 1.1)] if sketch else [], lines=[]); faces(b, Y_CAB, 1.50); return cab0
