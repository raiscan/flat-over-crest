"""What every rallycross car wears, in Blender: the things its clay bolts on, wheels with gravel tyres, flaps and wipers with their pivots."""
from fit import *
import claykit as CK
from rxshape import edge_of_screen
two = lambda v: v if isinstance(v, (tuple, list)) else (v, v)


def wheels():
    """tyre, disc and caliper as on the other cars, the rim from the clay; axle outwards"""
    for tag, (sx, sy) in PW.WHEELS.items():
        i = 0 if sy > 0 else 1; D.TW = D.WIDTHS[i] if hasattr(D, 'WIDTHS') else D.TW; rt, at = getattr(D, 'RADII', (D.RT, D.RT))[i], getattr(D, 'TYRE_INS', (PW.IN, PW.IN))[i]; c = Vector((sx * two(D.TRACK)[i], sy * D.YW, rt)); NODE_ORIGIN['wheel_' + tag] = NODE_ORIGIN['caliper_' + tag] = c; M = T(c) @ (Z2X if sx > 0 else RZ(math.pi) @ Z2X) @ RZ(PW.TURN[tag]); b = MB('wheel_' + tag); (farm_tyre if hasattr(D, 'LUGS') else PW.tyre)(b, M, rt, at); rd = D.DISC[i]
        for m, g in CK.rim(two(D.RIM_R)[i], D.TW, fine=14, **two(D.RIM)[i]):
            if m == 'disc': continue
            P, Q, _ = CK.moved(g, (0, 0, 0)); raw(b, (P * (sx, 1, 1) + tuple(c), Q if sx > 0 else Q[:, ::-1]), *dict(rim=('rim',), dark=('metal_dark',), metal=('metal_dark',), chrome=('metal_bright', 'chrome')).get(m, (m,)))
        PW.disc(b, M, rd); b.done(sharp=35); PW.caliper(tag, sx, sy, c, rd)


def farm_tyre(b, M, rt, at):
    """a tractor's tyre: the plain skin has its picture as the others have, the bars stand on it"""
    c, sx = M.translation, 1 if M.translation.x > 0 else -1; deep = D.LUGS; blocks, PW.D.BLOCKS = getattr(D, 'BLOCKS', 42), 0; PW.tyre(b, M, rt - deep, at); PW.D.BLOCKS = blocks
    for P, Q, _ in CK.farm(rt, D.TW, at, 17, deep)[1:]: raw(b, (P * (sx, 1, 1) + tuple(c), Q if sx > 0 else Q[:, ::-1]), 'tyre').pal((.5, .5))


def wiper(tag, foot, tip, reach, blade=.30):
    """an arm with its blade, lying at the foot of the screen, clear of the curved glass wherever it stands. foot, tip: x and z near the lower edge of the glass: it is laid on the rubber there, out of the driver's view"""
    tree = body.MASTER['low'][0]; low = foot[1]; on = lambda x, z: Vector(edge_of_screen(D, x, .003 if z == low else -.016)); p0 = on(*foot); acc = Vector((0, 0, 0))
    for x in np.linspace(-.3, .3, 7):
        for z in np.linspace(foot[1] + .05, foot[1] + .28, 5): acc += Vector(CK.seat(D.F, (x, D.SCREEN_Y, z))[1])
    ax = acc.normalized(); piv = p0 + ax * .004; NODE_ORIGIN['wiper_' + tag] = piv; e = on(*tip) - piv; e = (e - ax * e.dot(ax)).normalized(); side = ax.cross(e); side = side if side.z > 0 else -side
    def rise(r):
        best = -1.0
        for k in range(0, 95, 6):
            a = rad(k); d = e * math.cos(a) + side * math.sin(a); q, n, _, _ = tree.ray_cast(piv + d * r + ax * .25, -ax)
            if q is not None and D.SCREEN(abs(q.x), q.y, q.z) < .004: best = max(best, .25 - (piv + d * r + ax * .25 - q).length)
        return best
    rs = np.linspace(.045, reach, 10); good = [(r, h) for r, h in ((r, rise(r)) for r in rs) if h > -.5]; q = np.polyfit([g[0] for g in good], [g[1] for g in good], 2) if len(good) > 3 else np.zeros(3); f = lambda r: float(np.polyval(q, r)); lift = max((h - f(r) for r, h in good), default=0) + .0035
    P = lambda r, up: piv + e * r + ax * (f(r) + lift + up); b = MB('wiper_' + tag); b.lathe([(.0165, -.016), (.0160, .005), (.0125, .013), (.0095, .017), (.0004, .018)], T(piv) @ align_z(ax), 'trim', segs=14); rb = np.linspace(reach - blade, reach, 6); mid = reach - blade / 2
    b.tube([P(r, .0035) for r in rb], 1.0, 'trim', segs=6, squash=(.0045, .0022)); b.tube([P(r, .0100) for r in rb], 1.0, 'trim', segs=6, squash=(.0030, .0070)); b.tube([piv + ax * .013, P(.06, .022), P(mid * .6, .025), P(mid, .0165)], 1.0, 'metal_bright', segs=8, squash=(.0045, .0075), scale=[1.2, 1.1, .9, .7]).pal(MP['gun']); b.done(sharp=45)


def flap_pivots():
    """a flap swings about its upper edge"""
    for (n, y, z) in (('F', *D.FLAP[0]), ('R', *D.FLAP[1])):
        for s, t in ((1, 'R'), (-1, 'L')): NODE_ORIGIN['flap_' + n + t] = (s * two(D.TRACK)[0 if n == 'F' else 1], y, z)
