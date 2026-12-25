"""Old spoked iron wheels with fat new tyres: deep chevron bars behind, three ribs in front."""
from builder import *
import design as D
from common import sstep
WHEELS = {'FL': (-1, 1), 'FR': (1, 1), 'RL': (-1, -1), 'RR': (1, -1)}
RED = 'paint:2'


def carcass(R, H, rim, side):
    """profile of a tyre from the inner bead over the tread to the outer one: (radius, z)"""
    P = [(rim - .004, -H * .70), (rim + .010, -H * .80), (rim + .034, -H * .90), (rim + (R - rim) * .45, -H * .985), (R - (R - rim) * .30, -H * .97), (R - .050 * R, -H * .915), (R - .012 * R, -H * .86), (R, -H * .74), (R + .004 * R, -H * .35), (R + .005 * R, 0)]
    return P + [(r, -z) for r, z in P[-2::-1]]


def spoke_wheel(b, M, rim, W, hub, n, w, t, zo, zi, flip):
    """rolled rim, flat steel spokes in two rows, each riveted to rim and hub"""
    e = W / 2
    b.at(0).lathe([(rim - .004, e), (rim + .012, e + .002), (rim + .015, e - .004), (rim + .004, e - .014), (rim - .014, e * .55), (rim - .014, -e * .55), (rim + .004, -e + .014), (rim + .015, -e + .004), (rim + .012, -e - .002), (rim - .004, -e), (rim - .013, -e + .018), (rim - .024, -e * .5), (rim - .024, e * .5), (rim - .013, e - .018)], M, RED, segs=48, closed=True)
    b.lathe([(rim - .024, .016), (rim - .046, .016), (rim - .050, .012), (rim - .050, -.012), (rim - .046, -.016), (rim - .024, -.016)], M, RED, segs=48)                       # band the spokes are riveted to
    for k in range(n):
        s = 1 if k % 2 else -1; a = TAU * k / n; Q = M @ RZ(a); z0 = zo if s > 0 else zi; z1 = s * .0165; r0, r1 = hub - .004, rim - .028; q = []
        for r, f in ((r0, 0), (r0 + (r1 - r0) * .14, .02), (r0 + (r1 - r0) * .80, .94), (r1, 1.0)): z = z0 + (z1 - z0) * f; ww = w * (1.12 - .12 * f); q.append([Q @ V(r, -ww, z - t), Q @ V(r, ww, z - t), Q @ V(r, ww, z + t), Q @ V(r, -ww, z + t)])
        b.at(0).loft(q, RED); b.at(1)
        for r, z in ((rim - .036, z1 + s * t), (hub + .016, z0 + s * t)): b.rivet(Q @ V(r, 0, z), M.to_3x3() @ V(0, 0, s), RED, r=w * .40, h=w * .26, segs=8)
    b.at(0)


def rear(tag):
    sx, sy = WHEELS[tag]; c = V(sx * D.XW, D.YR, D.RR); body.ORIGIN['wheel_' + tag] = c; M = T(c) @ (Z2X if sx > 0 else RZ(math.pi) @ Z2X); b = MB('wheel_' + tag)
    R0 = D.RR - .0315; H = D.WR / 2; rim = .395; b.lathe(carcass(R0, H, rim, sx), M, 'tyre', segs=64, uvrect=(0, 0, 1, 1))
    # bars: seen from the front the V points down, so the middle of the tyre meets the ground first and the shoulders follow
    n = 21; surf = lambda z: float(np.interp(abs(z), [0, H * .35, H * .74, H * .86, H * .915, H * .97], [R0 * 1.005, R0 * 1.004, R0, R0 * .988, R0 * .950, R0 - (R0 - rim) * .30]))
    for k in range(n):
        for s in (-1, 1):
            a0 = TAU * (k + (.5 if s > 0 else 0)) / n; rows = []
            for f in np.linspace(0, 1, 7):
                z = s * (-.012 + (H * .965 + .012) * f); fwd = .150 * f ** .92; top = min(D.RR - .0004 - .004 * f ** 3, 9) if f < .80 else D.RR - .0045 - .062 * ((f - .80) / .20) ** 1.6; low = surf(z) - .006; wt, wb = .0190 + .0040 * f, .0270 + .0050 * f
                P = lambda r, d: (lambda a: M @ V(r * math.cos(a), r * math.sin(a), z))(a0 + sx * (fwd + d) / D.RR); rows.append([P(low, -wb), P(top - .004, -wt - .001), P(top, -wt + .003), P(top, wt - .003), P(top - .004, wt + .001), P(low, wb)])
            b.loft(rows, 'tyre'); b.pal((.5, .5))
    spoke_wheel(b, M, rim, .300, .098, 20, .0190, .0042, .082, -.052, sx)
    b.lathe([(0, .128), (.034, .128), (.042, .122), (.046, .108), (.060, .102), (.108, .098), (.114, .092), (.114, .072), (.108, .066), (.080, .060), (.076, -.030), (.108, -.038), (.114, -.044), (.114, -.062), (.108, -.068), (.060, -.074), (.060, -.180), (0, -.180)], M, RED, segs=28)
    b.lathe([(0, .160), (.016, .160), (.026, .154), (.030, .142), (.030, .124)], M, 'metal_bright:brass', segs=20)                      # hub cap with a lamb on it is too small to see: plain brass
    b.at(1)
    for k in range(8): a = TAU * (k + .5) / 8; b.bolt(M @ V(.080 * math.cos(a), .080 * math.sin(a), .1005), M.to_3x3() @ V(0, 0, 1), r=.0105, h=.012, turn=a, stud=True)
    b.lathe([(0, -.120), (.205, -.120), (.215, -.126), (.215, -.180), (.205, -.186), (0, -.186)], M, 'metal_dark', segs=36)               # brake drum
    v = TAU * .13; b.cyl(.0042, .0042, .050, M @ RZ(v) @ T(rim - .030, 0, .120) @ RY(-.5), 'metal_bright:gold', segs=7); b.done(sharp=34)


def front(tag):
    sx, sy = WHEELS[tag]; c = V(sx * D.XW, D.YF, D.RF); body.ORIGIN['wheel_' + tag] = c; body.ORIGIN['caliper_' + tag] = c; M = T(c) @ (Z2X if sx > 0 else RZ(math.pi) @ Z2X); b = MB('wheel_' + tag)
    R0 = D.RF - .0225; H = D.WF / 2; rim = .268; b.lathe(carcass(R0, H, rim, sx), M, 'tyre', segs=54, uvrect=(0, 0, 1, 1))
    for z, w, h in ((-.047, .0110, .0165), (0, .0135, .0225), (.047, .0110, .0165)):                                                        # three ribs, the middle one highest
        r = R0 * (1.005 if z == 0 else .999); b.lathe([(r - .005, z - w - .006), (r + h - .004, z - w), (r + h, z - w + .003), (r + h, z + w - .003), (r + h - .004, z + w), (r - .005, z + w + .006)], M, 'tyre', segs=54); b.pal((.5, .5))
    for k in range(30):                                                       # short blocks on the shoulders, open to the outside
        for s in (-1, 1): a = TAU * (k + (.5 if s > 0 else 0)) / 30; b.at(1).box((.0140, .024, .024), M @ RZ(a) @ T(R0 - .0010, 0, s * (H * .84)) @ RY(-s * .50), 'tyre'); b.pal((.5, .5))
    spoke_wheel(b, M, rim, .118, .058, 12, .0150, .0036, .040, -.036, sx)
    b.lathe([(0, .078), (.024, .078), (.030, .073), (.034, .060), (.064, .056), (.069, .050), (.069, .034), (.064, .030), (.046, .026), (.046, -.022), (.064, -.027), (.069, -.032), (.069, -.048), (.064, -.052), (0, -.052)], M, RED, segs=30)
    b.lathe([(0, .102), (.010, .102), (.018, .097), (.021, .086), (.021, .074)], M, 'metal_bright:brass', segs=18); b.at(1)
    for k in range(6): a = TAU * (k + .5) / 6; b.bolt(M @ V(.048 * math.cos(a), .048 * math.sin(a), .0575), M.to_3x3() @ V(0, 0, 1), r=.0078, h=.0085, turn=a)
    b.lathe([(0, -.050), (.150, -.050), (.156, -.054), (.156, -.074), (0, -.074)], M, 'metal_dark', segs=32); b.done(sharp=34)
    k = MB('caliper_' + tag); y = c.y                                         # what steers but does not turn: back plate, stub, arms
    k.lathe([(0, .080), (.158, .080), (.160, .084), (.160, .088), (.150, .092), (.060, .100), (.050, .130), (0, .130)], T(c) @ (RZ(math.pi) @ Z2X if sx > 0 else Z2X), 'metal_dark', segs=28)
    k.box((.036, .070, .130), T(c + V(-sx * .130, 0, 0)), 'metal_dark', bevel=.010, seg=2); k.box((.050, .130, .020), T(c + V(-sx * .150, -.070, .012)), 'metal_dark', bevel=.005); k.done()


def build():
    for t in ('FL', 'FR'): front(t)
    for t in ('RL', 'RR'): rear(t)
