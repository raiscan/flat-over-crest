"""The driver's place, out in the open: iron pan seat, wheel on a bare column, two clocks, a ship's telegraph nobody needs, levers and pedals."""
from builder import *
import design as D
from sheet import picture, BACK, disc, IRON_, FR, SH, BRASS, STEEL, GOLD, FW, BW, UP
import kit
HUB, RIM, RT, TILT = V(0, -.220, 1.428), .205, .0098, rad(40)
COL = V(0, -math.cos(TILT), math.sin(TILT)); WHEEL = basis(V(1, 0, 0), V(0, math.sin(TILT), math.cos(TILT)), COL, HUB)
YB = .0630                                                                   # rear face of the bulkhead
D_TACH, D_SPEED, D_WHOA, D_FAST = px(0, 0, 384, 384, 0), px(384, 0, 768, 384, 0), px(0, 384, 512, 704, 2), px(512, 384, 1024, 576, 2)
DIALS = {'needle_rpm': (-.166, 1.428, .0690), 'needle_speed': (0, 1.428, .0690)}
PEG = {-1: V(-.640, .050, .860)}                                             # where the co-driver puts one foot


def tilted(x, y, z, a): return basis(V(1, 0, 0), V(0, math.sin(a), math.cos(a)), V(0, -math.cos(a), math.sin(a)), (x, y, z))
def pod(node): x, z, r = DIALS[node]; return tilted(x, YB - .030, z, rad(22))


def dash():
    b = MB('interior'); b.at(0)
    for node, rect in (('needle_rpm', D_TACH), ('needle_speed', D_SPEED)):
        x, z, r = DIALS[node]; M = pod(node); b.lathe([(r * 1.10, -.006), (r * 1.06, -.016), (r * .90, -.024), (r * .4, -.026), (0, -.026)], M, BRASS, segs=36); b.tube([M @ V(0, 0, -.022), V(x, YB + .002, z - .008)], .022, IRON_, segs=10)
        kit.dial(b, M, r, rect, ring='gold', segs=36, depth=.012, k=1.17); fan_ = b.last; bmesh.ops.delete(b.bm, geom=fan_, context='FACES_ONLY'); b.last = []; disc(b, M, r, rect, z=.0004, segs=36); b.at(1)
        for a in (.5, 2.1, 3.7, 5.3): b.lathe([(.0042, .009), (.0036, .0135), (0, .0142)], M @ T(r * 1.10 * math.cos(a), r * 1.10 * math.sin(a), 0), STEEL, segs=8)
        b.at(0)
    # the telegraph: a brass plate with its lever on GO, more or less
    W, Hh = .152, .0950; M = tilted(.166, YB - .026, 1.428, rad(22)); b.prism(rounded(W + .010, Hh + .010, .012, 4), M, -.006, .0000, BRASS); b.quad([M @ V(x * W / 2, y * Hh / 2, .0006) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 'dash', uvs=[(D_WHOA[0], D_WHOA[1]), (D_WHOA[2], D_WHOA[1]), (D_WHOA[2], D_WHOA[3]), (D_WHOA[0], D_WHOA[3])]).orient_last(M.to_3x3() @ V(0, 0, 1))
    for y in (-.03, .03): b.box((.030, .012, .022), M @ T(y * 1.6, 0, -.014), IRON_)
    P = M @ T(0, -.0350, 0); a = rad(52); d = lambda q, z=.0: P @ V(-q * math.sin(a), q * math.cos(a), z); b.lathe([(.0120, 0), (.0120, .007), (.008, .010), (0, .0105)], P, GOLD, segs=20); b.loft([[d(q) + (P.to_3x3() @ V(math.cos(a) * w * s, math.sin(a) * w * s, z)) for s, z in ((-1, .0050), (1, .0050), (1, .0085), (-1, .0085))] for q, w in ((.004, .0050), (.060, .0034), (.086, .0026))], GOLD); b.sphere(.0098, T(d(.092, .010)), GOLD, u=14, v=10); b.at(1); [b.lathe([(.0042, 0), (.0036, .0018), (0, .0024)], M @ T(x * W * .47, y * Hh * .44, .0006), GOLD, segs=8) for x in (-1, 1) for y in (-1, 1)]; b.at(0)
    # NOT TOO FAST, on two straps to the left, where one cannot help seeing it
    S = tilted(-.352, YB - .014, 1.345, rad(20)); w, h = .158, .0592; b.prism(rounded(w + .008, h + .008, .006, 3), S, -.0045, 0, IRON_); b.quad([S @ V(x * w / 2, y * h / 2, .0006) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 'dash', uvs=[(D_FAST[0], D_FAST[1]), (D_FAST[2], D_FAST[1]), (D_FAST[2], D_FAST[3]), (D_FAST[0], D_FAST[3])]).orient_last(S.to_3x3() @ V(0, 0, 1))
    for y in (-.018, .018): b.loft([[p + V(0, 0, s) + V(0, t, 0) for s, t in ((-.006, 0), (.006, 0), (.006, .003), (-.006, .003))] for p in (V(-.225, YB - .003, 1.345 + y), V(-.262, YB - .003, 1.345 + y), V(-.285, YB - .006, 1.345 + y))], IRON_)
    b.at(1); [b.lathe([(.0040, 0), (.0032, .0018), (0, .0024)], S @ T(x * .072, 0, .0006), GOLD, segs=8) for x in (-1, 1)]; b.at(0)
    # copper pipes and a cable to the clocks, a grease gun hanging on its hook
    for x, e in ((-.166, -.020), (0, .028)): b.at(1).tube(smooth([(x, YB - .026, 1.372), (x + e * .4, YB - .024, 1.28), (x + e, YB - .012, 1.20), (x + e * .5, YB - .010, 1.02), (x + e * .5 + .02, YB - .02, .90)], 14), .0042, 'metal_bright:copper' if e < 0 else 'trim', segs=6)
    b.at(0)
    # the column, bare, with its bracket and the box at its foot
    F = HUB - COL * .640; b.tube([HUB - COL * .012, F], .0150, STEEL, segs=14); q = HUB - COL * ((YB - HUB.y) / math.cos(TILT) - .010); b.lathe([(.040, -.006), (.040, .004), (.030, .010), (.024, .026), (.0155, .030)], T(q) @ align_z(COL), IRON_, segs=22); b.at(1); [b.bolt(T(q) @ align_z(COL) @ V(.032 * math.cos(t), .032 * math.sin(t), .004), COL, r=.0050, h=.005) for t in (.6, 2.2, 3.7, 5.3)]; b.at(0); b.lathe([(.0155, -.02), (.0200, -.016), (.0200, .016), (.0155, .02)], T(HUB - COL * .105) @ align_z(COL), GOLD, segs=18)
    # hand throttle on its quadrant under the wheel
    Q = WHEEL @ T(0, 0, -.034); b.loft([[Q @ V(r * math.cos(t), r * math.sin(t), z) for r, z in ((.100, -.0016), (.112, -.0016), (.112, .0016), (.100, .0016))] for t in np.linspace(rad(-28), rad(38), 9)], GOLD); [b.tube([Q @ V(.016 * math.cos(t), .016 * math.sin(t), 0), Q @ V(.104 * math.cos(t), .104 * math.sin(t), 0)], .0030, GOLD, segs=6) for t in (rad(-26), rad(36))]; b.tube([Q @ V(.014, 0, .005), Q @ V(.100, .022, .006), Q @ V(.138, .030, .012)], .0038, STEEL, segs=7); b.sphere(.0095, T(Q @ V(.142, .031, .013)), 'interior:wood', u=12, v=8)
    b.done(sharp=36)
    # levers and pedals
    b = MB('interior')
    for x0, x, y, zt in ((.120, .262, -.330, 1.190), (.120, .325, -.270, 1.225)):
        P = smooth([(x0, -.250 + (x - .26) * .8, .880), (x0 + .055, -.260 + (x - .26) * .6, .945), (x - .022, y + .015, 1.060), (x, y, zt)], 14); b.tube(P, 1.0, STEEL, segs=8, squash=(.0075, .0115), scale=list(np.linspace(1.15, .80, 14)), up=(0, 1, 0)); K = T(P[-1]) @ align_z(Vector(P[-1]) - Vector(P[-3])); b.lathe([(.0085, -.012), (.0110, -.006), (.0110, 0), (.0090, .004), (.0165, .012), (.0225, .026), (.0225, .036), (.0165, .049), (.0070, .0555), (0, .0560)], K, GOLD, segs=22)
        b.tube([V(*P[8]) + V(0, .012, 0), V(*P[11]) + V(0, .024, .004), V(*P[12]) + V(0, .026, .020)], .0035, GOLD, segs=6)
    b.box((.100, .150, .030), T(.120, -.235, .880), IRON_, bevel=.006); b.box((.012, .170, .080), T(.182, -.250, .915), IRON_, bevel=.004)
    for x, w, h, lift in ((-.200, .078, .080, 0), (.110, .078, .080, 0), (.215, .060, .098, .01)):
        c = V(x, .030, .815 + lift); n = V(0, -.80, .60).normalized(); u = V(1, 0, 0).cross(n) * -1; M = basis(V(1, 0, 0), n.cross(V(1, 0, 0)), n, c); b.tube(smooth([c - n * .012, c + V(0, .040, -.045), V(x * .82, .050, .690), V(x * .70, -.020, .640)], 9), .0105, IRON_, segs=8); b.prism(rounded(w, h, .012, 3), M, -.010, 0, IRON_); b.at(2)
        for i in range(5): b.box((w * .82, .0040, .0036), M @ T(0, (i - 2) * h * .17, .0012), STEEL)
        b.at(0)
    b.done(sharp=36)


def seat():
    """an iron pan with holes, as it came from the smith, and a cushion because of somebody's aunt"""
    b = MB('body'); z0, yc, w, d = 1.012, -.800, .215, .200; b.at(0)
    def pan(u, v):                                                           # u across -1..1, v from the front (-1) to the back (1)
        r = math.hypot(u, v); return V(u * w * (1 - .10 * max(0, -v)), yc - v * d, z0 + .030 * abs(u) ** 2.6 * (1 - .4 * max(0, -v)) + .115 * max(0, v - .30) ** 1.7 + .010 * max(0, -v) ** 2 - .016 * math.exp(-((abs(u) - .42) ** 2 + (v + .1) ** 2) / .12))
    N, Rr = 32, (0.02, .25, .5, .7, .85, .95, 1.0); sq = lambda a: 1 / (abs(math.cos(a)) ** 3.2 + abs(math.sin(a)) ** 3.2) ** (1 / 3.2); P = [[pan(q * sq(TAU * k / N) * math.cos(TAU * k / N), q * sq(TAU * k / N) * math.sin(TAU * k / N)) for k in range(N + 1)] for q in Rr]
    b.grid(P, FR).orient_last(UP); b.grid([[p + V(0, 0, -.0045) for p in r] for r in P], FR).orient_last(V(0, 0, -1)); b.tube([p + V(0, 0, -.002) for p in P[-1][:-1]], .0062, FR, segs=7, closed=True)
    b.at(1)
    for u, v in [(x, .62) for x in (-.55, -.28, 0, .28, .55)] + [(x, .84) for x in (-.40, -.13, .13, .40)] + [(s * .80, y) for s in (-1, 1) for y in (-.45, -.12, .21)]:
        p = pan(u, v); e = (pan(u + .02, v) - p).cross(pan(u, v + .02) - p).normalized(); e = e if e.z > 0 else -e; M = T(p) @ align_z(e); b.lathe([(.0150, .0000), (.0135, .0018), (.0120, .0010)], M, FR, segs=14); b.lathe([(.0120, .0012), (0, .0012)], M, 'interior:black', segs=14).orient_last(e); b.lathe([(.0125, -.0052), (0, -.0052)], M, 'interior:black', segs=14).orient_last(-e)
    b.at(0); b.done(sharp=50); cushion(T(0, yc + .010, z0 + .010) @ RX(-.05), .385, .330, .052)
    b = MB('body'); b.box((.110, .110, .012), T(0, -.800, .998), IRON_, bevel=.003); b.tube([(-.110, -.62, 1.012), (-.110, -.97, 1.030)], .009, IRON_, segs=7); b.tube([(.110, -.62, 1.012), (.110, -.97, 1.030)], .009, IRON_, segs=7); b.done()


def cushion(M, w, d, h):
    """a stuffed tartan cushion with piping and four buttons"""
    b = MB('interior'); N = 32; sq = lambda a, n=4.2: 1 / (abs(math.cos(a)) ** n + abs(math.sin(a)) ** n) ** (1 / n); o = [(w / 2 * sq(TAU * k / N) * math.cos(TAU * k / N), d / 2 * sq(TAU * k / N) * math.sin(TAU * k / N)) for k in range(N)]
    btn = [(x * w * .21, y * d * .21) for x in (-1, 1) for y in (-1, 1)]; dip = lambda x, y: .0105 * sum(math.exp(-((x - a) ** 2 + (y - c) ** 2) / .0011) for a, c in btn); f = STRIP['interior']['tartan']
    for s in (1, -1):
        R = [[M @ V(x * q, y * q, h / 2 + s * (h / 2 * (1 - q ** 5) ** .45 - (dip(x * q, y * q) if s > 0 else 0))) for x, y in o + o[:1]] for q in (1, .98, .92, .80, .62, .42, .22, .02)]; Mi = M.inverted(); b.at(0).grid(R, 'interior', uvfn=lambda c: strip_uv(f[0], f[1], (Mi @ c).x + .05, (Mi @ c).y + .03)).orient_last(M.to_3x3() @ V(0, 0, s))
    b.tube([M @ V(x * 1.006, y * 1.006, h / 2) for x, y in o], .0046, 'interior:leather', segs=6, closed=True); b.at(1); [b.lathe([(.0085, 0), (.0070, .0028), (0, .0036)], M @ T(x, y, h - .0105), 'interior:tan', segs=10) for x, y in btn]; b.done(sharp=70)


def passenger_place():
    """a second cushion on a wedge of planks bolted to the left mudguard, a belt, a peg for the foot"""
    b = MB('body'); b.at(0); x0, x1 = -.885, -.535; z = 1.205; yf = -.235; f = lambda y: math.sqrt(max(0, D.GUARD_R ** 2 - (y - D.YR) ** 2)) + D.RR
    b.box((x1 - x0, .234, .020), T((x0 + x1) / 2, -.349, z), 'interior:planks', bevel=.003)
    for x in (x0 + .040, x1 - .040): b.prism([(yf + .015, z - .010), (yf + .015, z - .045), (-.300, 1.090 - .060), (-.330, f(-.330) + .004), (-.420, f(-.420) + .004), (-.458, z - .010)], basis(V(0, 1, 0), V(0, 0, 1), V(1, 0, 0), (x, 0, 0)), -.005, .005, FR)
    b.tube([(x0 + .02, yf + .020, z - .030), (x1 - .02, yf + .020, z - .030)], .010, IRON_, segs=8); b.tube([(x1 - .03, yf + .030, z - .030), (x1 + .02, -.280, 1.000), (-.420, -.300, .690)], .0120, FR, segs=9)
    p = PEG[-1]; b.tube(smooth([(-.345, .010, .668), (-.440, .040, .690), (-.560, p.y, .800), (p.x + .06, p.y, p.z - .012), (p.x - .060, p.y, p.z - .012)], 14), .0125, FR, segs=9); b.box((.130, .095, .008), T(p.x, p.y, p.z), FR, bevel=.002); b.at(2)
    for i in range(4):
        for j in range(3): b.box((.0030, .0150, .0022), T(p) @ T((i - 1.5) * .030, (j - 1) * .030, .0048) @ RZ(.75 if (i + j) % 2 else -.75), 'metal_bright:gun')
    b.at(0); b.done(sharp=36); cushion(T((x0 + x1) / 2, -.357, z + .010) @ RX(.03), .340, .262, .060)


def steering_wheel():
    b = MB('steering_wheel'); M = WHEEL; body.ORIGIN['steering_wheel'] = M; body.ORIGIN['hands'] = M; b.at(0); b.tube([M @ V(RIM * math.cos(TAU * k / 56), RIM * math.sin(TAU * k / 56), 0) for k in range(56)], RT, 'metal_bright:gun', segs=10, closed=True, up=tuple(COL))
    for a in (45, 135, 225, 315): Q = M @ RZ(rad(a)); b.loft([[Q @ V(r, y, z) for y, z in ((-w, zz - .0024), (-w * .5, zz - .0036), (w * .5, zz - .0036), (w, zz - .0024), (w, zz + .0020), (w * .5, zz + .0034), (-w * .5, zz + .0034), (-w, zz + .0020))] for r, w, zz in ((.018, .0125, -.012), (.070, .0098, -.013), (.150, .0076, -.007), (RIM, .0092, 0))], IRON_)
    b.lathe([(.0165, -.030), (.0240, -.026), (.0270, -.016), (.0270, -.004), (.0220, .0010), (.0190, .0020)], M, IRON_, segs=26); b.lathe([(.0190, .0012), (.0195, .0050), (.0165, .0080), (.0060, .0098), (0, .0100)], M, GOLD, segs=22); b.at(1); [b.lathe([(.0052, 0), (.0040, .0030), (0, .0036)], M @ RZ(rad(a)) @ T(RIM, 0, .0090), STEEL, segs=8) for a in (45, 135, 225, 315)]; b.done(sharp=40)


GL = STRIP['interior']['glove'][0]
GLOVES = dict(palm=('interior', GL), back=('interior', GL), pad=('interior', FIELD['interior']['tan']), thread=FIELD['interior']['cream'], strap=('interior', FIELD['interior']['tan']), button='gold', band=FIELD['suit']['red'], sleeve=FIELD['suit']['suit'])


def hands():
    b = MB('hands')
    for s in (1, -1): kit.glove(b, WHEEL, RIM, RT, s, 24, V(s * .270, -.560, 1.235), GLOVES, tris=1100)
    b.done(sharp=50)


def needles():
    for node in DIALS: M = pod(node); body.ORIGIN[node] = M; b = MB(node); kit.needle(b, M, DIALS[node][2], 225, FIELD['dash']['red'], hub='black', wide=.0046, lift=.0046); b.done(sharp=40)


def build(): dash(); seat(); passenger_place(); steering_wheel(); hands(); needles()
