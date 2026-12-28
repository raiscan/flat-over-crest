"""The cabin of a rallycross car, in Blender: bare painted metal, a cage, one seat, a plain board with two dials and a row of switches, a tall lever and a handbrake one can stand on.
A car's interior.py sets EYE, HUB and the few measures that differ, and adds what is its own. x right, y nose, z up; the seat stands at the eye's x."""
from fit import *
import claykit as CK
import design as D
from rxshape import window_loops
NODE_MATRIX = {}
SPAL = {'suit': (0.25, 0.75), 'black': (0.625, 0.125), 'white': (0.75, 0.375), 'red': (0.875, 0.125)}
VINYL, MID, SIDE, HIDE, CARPET = LEATHER, px(0, 320, 1024, 416, 2), px(0, 416, 1024, 512, 2), SUEDE, px(0, 800, 1024, 896, 2)      # HIDE: what the wheel is wrapped in; the gloves keep TAN
NAMES = ('pillar', 'cream', 'card', 'wood', 'scarlet', 'ink', 'one', 'two', 'three', 'lining', 'amber', 'rubber', 'chalk', 'note', 'blue', 'green')      # the sixteen plain colours of the picture `interior`, in the order of rxpaint.interior; `one` to `three` belong to the car, `lining` is the only matt one
EP = {n: ((i + .5) / 16, 1 - 913 / 1024) for i, n in enumerate(NAMES)}; IP.update({k: v for k, v in EP.items() if k not in IP})
inwards = lambda f, P, d: [Vector(p) for p in CK.stick(f, P, -d)]            # points near the skin, taken into the cabin by d
def within(rows, d=.014):
    """rows of points, drawn towards the middle wherever they would come nearer than d to the skin: no corner of the cabin looks out of the car"""
    P = np.array([[tuple(p) for p in r] for r in rows], float); f = lambda k: D.CAB(np.abs(P[..., 0] * k), P[..., 1], P[..., 2]) + d; lo, hi = np.zeros(P.shape[:2]), np.ones(P.shape[:2]); fine = f(hi) < 0; hope = f(lo) < 0
    for _ in range(12): m = (lo + hi) / 2; ok = f(m) < 0; lo, hi = np.where(ok, m, lo), np.where(ok, hi, m)
    P[..., 0] *= np.where(fine | ~hope, 1, lo); return P.tolist()


class Cabin:
    def __init__(s, eye, hub, tilt=22, rim=.165, thick=.0145, dash=None, speed=.112, foot=None, floor=.19, tach=.060, clock=.042):
        """dash: (y, z) of the middle of the rev counter; speed: how far beside it the speedometer sits; foot: (y, z) of the pedals"""
        s.eye, s.hub, s.tilt, s.rim, s.thick, s.x, s.floor = Vector(eye), Vector(hub), tilt, rim, thick, eye[0], floor; s.col = Vector((0, -math.cos(rad(tilt)), math.sin(rad(tilt)))); s.wheel = frame(Vector((1, 0, 0)), Vector((0, math.sin(rad(tilt)), math.cos(rad(tilt)))), s.col, s.hub)
        s.dy, s.dz = dash or (hub[1] + .190, hub[2] + .036); s.foot = foot or (eye[1] + .92, floor + .14); s.dials = {'needle_rpm': (s.x, s.dz, tach), 'needle_speed': (s.x - math.copysign(speed, s.x or 1), s.dz - .008, clock)}
    def pod(s, x, z): return facing((x, s.dy - (s.dz - z) * math.tan(rad(s.tilt)), z), s.tilt)

    # ---- the shell of it
    def lining(s, b, region, colour='lining', keep=.20, deep=.019):
        """the inner skin above the belt, in a dark matt cloth (a pale one shines green over grass); below it stand plain cards, for a thinned lining would show through the paint of the doors"""
        lining(b, region, D.GLASS, EP[colour], keep=keep, deep=0, F=lambda x, y, z: D.CAB(x, y, z) + deep)      # the skin of a slightly smaller car: a copy pushed inwards would fold at every edge
        W = [(1 / 3, 1 / 3, 1 / 3), (.5, .5, 0), (0, .5, .5), (.5, 0, .5), (.75, .25, 0), (.25, .75, 0), (0, .75, .25), (0, .25, .75), (.75, 0, .25), (.25, 0, .75)]; V = np.array([[[*v.co] for v in f.verts[:3]] for f in b.last]); out = np.max([(lambda P: D.CAB(np.abs(P[:, 0]), P[:, 1], P[:, 2]))(np.einsum('i,nij->nj', w, V)) for w in W], 0) > -.003
        bmesh.ops.delete(b.bm, geom=[f for f, o in zip(b.last, out) if o], context='FACES_ONLY'); b.last = []      # a thinned triangle may span a corner and come out through the paint
        for R in window_loops(D): q = Vector(R[0].mean(0)) * .75 + Vector((0, s.eye.y, s.eye.z)) * .25; [b.grid([[tuple(p) for p in (*r, r[0])] for r in S_], 'interior').orient_last(lambda c, q=q: q - c).pal(EP[k]) for S_, k in ((R[:3], 'ink'), (R[3:], colour))]      # a clean frame round every window, and a strip of lining round that
    def cards(s, b, x, y0, y1, belt, out=None, colour='pillar', edge='ink'):
        """flat doors: a card at x from the floor to the belt, a ledge from there out to the glass, and a strap to pull"""
        def wall(y, z, d=.016):                                               # how far out the skin lies there
            lo, hi = x, x + .30
            for _ in range(24): m = (lo + hi) / 2; lo, hi = (m, hi) if float(D.CAB(np.array([m]), np.array([y]), np.array([z]))[0]) < -d else (lo, m)
            return lo
        for sx in (1, -1):
            b.grid(within([[(sx * x, y, z) for y in np.linspace(y0, y1, 9)] for z in (s.floor, (s.floor + belt) / 2, belt - .012)]), 'interior').orient_last(lambda c, sx=sx: Vector((-sx, 0, 0))).pal(EP[colour])
            b.grid(within([[(sx * (q or wall(y, z)), y, z) for y in np.linspace(y0, y1, 9)] for q, z in ((x, belt - .012), (x + .004, belt - .002), (None, belt + .002))]), 'interior').orient_last(lambda c, sx=sx: Vector((-sx * .4, 0, 1))).pal(EP[edge]); y = s.hub.y - .10
            b.tube([(sx * x, y, belt - .13), (sx * (x - .022), y - .03, belt - .135), (sx * (x - .022), y - .17, belt - .135), (sx * x, y - .20, belt - .13)], 1.0, 'interior', segs=6, squash=(.004, .013)).pal(EP['scarlet'])
    def floor_(s, b, half, y0, y1, belt, shelf=None, colour='pillar', narrow=.78):
        """floor, the wall before the feet, the wall behind the seat, and the shelf behind that. half(y): half the width at the floor; shelf: (y, z) of its hind end"""
        ys = np.linspace(y1, y0, 9); b.grid(within([[(x * half(y), y, s.floor) for x in np.linspace(-1, 1, 5)] for y in ys]), 'interior').orient_last(lambda c: Vector((0, 0, 1))).pal(EP[colour]); w = half(y1)
        b.grid(within([[(x * k, y, z) for x in np.linspace(-w, w, 5)] for y, z, k in ((y1, s.floor, 1), (y1 + .05, s.floor + .20, 1), (y1 + .02, belt - .07, .88))]), 'interior').orient_last(lambda c: Vector((0, -1, .2))).pal(EP['ink']); w = half(y0) + .05
        b.grid(within([[(x, y0, z) for x in np.linspace(-w, w, 5)] for z in (s.floor, (s.floor + belt) / 2, belt)]), 'interior').orient_last(lambda c: Vector((0, 1, 0))).pal(EP[colour])
        if shelf: b.grid(within([[(x * k, y0 + (shelf[0] - y0) * t, belt + (shelf[1] - belt) * t) for x in np.linspace(-w, w, 5)] for t, k in ((0, 1), (.25, .96), (.5, .92), (.75, (.92 + narrow) / 2), (1, narrow))]), 'interior').orient_last(lambda c: Vector((0, 0, 1))).pal(EP['ink'])
        x = s.x; sheet(b, within([[(x + dx, y, s.floor + .006) for dx in (-.19, 0, .19)] for y in np.linspace(y1 - .02, s.eye.y + .22, 4)]), rect=CARPET, ulen=.5, want=lambda c: Vector((0, 0, 1)))      # a rubber mat
    def chest(s, b, x0, x1, y0, y1, z, colour='pillar', foot=None):
        """a box that stands on the floor: over a wheel, or under the seat; seen from above, from the front and from both sides"""
        z0 = foot or s.floor; f = lambda P, w: b.grid(P, 'interior').orient_last(lambda c: Vector(w)).pal(EP[colour]); f([[(x, y, z) for x in (x0, x1)] for y in (y0, y1)], (0, 0, 1)); f([[(x, y1, q) for x in (x0, x1)] for q in (z0, z)], (0, 1, 0)); f([[(x, y0, q) for x in (x0, x1)] for q in (z0, z)], (0, -1, 0))
        for x, w in ((x0, -1), (x1, 1)): f([[(x, y, q) for y in (y0, y1)] for q in (z0, z)], (w, 0, 0))
    def cage(s, b, hoop, legs, bars=(), r=.0190, inset=.050):
        """hoop: points of the right half of the bar behind the seat, from the foot to the middle of the roof; legs: ways from it forwards and down; bars: further tubes, all as points near the skin"""
        P = inwards(D.CAB, hoop, inset); b.tube([(p.x, p.y, p.z) for p in P] + [(-p.x, p.y, p.z) for p in P[::-1]], r, 'cage', segs=10)
        for way in legs:
            Q = inwards(D.CAB, way, inset)
            for sx in (1, -1): b.tube([(sx * p.x, p.y, p.z) for p in Q], r, 'cage', segs=10)
        for way in bars: b.tube([Vector(p) for p in way], r * .92, 'cage', segs=8)

    # ---- the seat, and what hands and feet need
    def seat(s, b, pipe='scarlet', shell=None, lean=1., x=None):
        """lean: less than 1 sets the back more upright, where the wall behind it is near; x: where, if not at the driver's place"""
        s.sort = dict(pipe=pipe, shell=shell, lean=lean); X = s.x if x is None else x; dy, dz = s.eye.y + .070, s.eye.z - .985; K_ = [(.300, .375, .180, .022), (.210, .360, .194, .050), (.050, .305, .200, .072), (-.120, .285, .198, .084), (-.225, .325, .196, .094), (-.300, .440, .198, .100), (-.365, .590, .208, .105), (-.425, .735, .214, .090), (-.465, .850, .188, .055), (-.490, .920, .146, .030), (-.505, .985, .120, .016), (-.512, 1.020, .098, .008)]
        bucket(b, X, MID, SIDE, EP[pipe], K=[((y if y > -.225 else (y + .225) * lean - .225) + dy, z + dz, w, h) for y, z, w, h in K_], shell=shell and EP[shell])
        for sx in (-1, 1): b.box((.030, .34, .030), T((X + sx * .125, s.eye.y - .02, s.floor + .02)), 'metal_dark')
    def pedals(s, b):
        y, z = s.foot
        for dx, w, h in ((-.105, .050, .062), (0, .050, .062), (.105, .042, .110)): M = T((s.x + dx, y, z)) @ RX(-.5); b.box((w, .007, h), M, 'metal_bright', bevel=.002, seg=1).pal(MP['silver']); b.tube([(s.x + dx, y + .006, z + .01), (s.x + dx, y + .07, z + .16)], .006, 'metal_dark', segs=6)
    def levers(s, b, x, y, top, knob='scarlet', brake=True):
        """a tall gear lever, and beside it the handbrake for sliding"""
        z0 = s.floor; b.box((.090, .150, .060), T((x, y, z0 + .03)), 'interior', bevel=.010, seg=1).pal(EP['ink']); b.tube([(x, y, z0 + .05), (x, y - .010, top - .03)], .0075, 'metal_bright', segs=8).pal(MP['silver']); b.sphere(1.0, T((x, y - .012, top)), 'interior', u=14, v=10, scale=(.026, .026, .024)).pal(EP[knob])
        if brake: u = x + math.copysign(.075, s.x); b.box((.030, .090, .100), T((u, y + .01, z0 + .05)), 'metal_dark'); b.tube([(u, y + .01, z0 + .09), (u, y - .03, top - .10), (u, y - .045, top + .02)], .0085, 'metal_bright', segs=8).pal(MP['silver']); b.tube([(u, y - .030, top - .10), (u, y - .046, top + .03)], .0145, 'interior', segs=10).pal(IP['black'])
    def bottle(s, b, at, long=.30, r=.045, colour='scarlet'):
        """a fire extinguisher in its two straps"""
        M = T(at) @ Z2Y; b.lathe([(.0005, -long / 2), (r * .75, -long / 2), (r, -long / 2 + .014), (r, long / 2 - .03), (r * .8, long / 2), (r * .35, long / 2 + .012), (r * .35, long / 2 + .03), (.0005, long / 2 + .03)], M, 'interior', segs=18).pal(EP[colour]); [b.lathe([(r + .0008, z - .012), (r + .003, z - .010), (r + .003, z + .010), (r + .0008, z + .012)], M, 'metal_bright', segs=18).pal(MP['silver']) for z in (-long * .28, long * .22)]

    # ---- the board
    def board(s, b, half, back, face='ink', top='ink', hood=.0, deep=.17, narrow={0: .80, .6: .92}):
        """one plain board from door to door. half(y): half its width; back: (y, z) where it meets the screen; hood: how far it rises over the dials"""
        w = half(s.dy); XS = np.linspace(-w, w, 25); up = s.dz + .070; near_ = lambda x: math.exp(-((x - s.x) / .175) ** 4); rise = lambda x: hood * near_(x); y0 = s.dy - .040; rows = [(back[0], back[1], 0, 0), ((back[0] + s.dy) / 2, (back[1] + up) / 2 + .012, .6, 0), (y0 + .035, up + .002, 1, 0), (y0 + .006, up, 1, 1), (y0, up - .008, 1, 1), (y0 + .004, up - .016, 1, 1)]
        P = [[(x * narrow.get(k, 1), y + (.030 * (1 - near_(x)) if q else 0), z + rise(x) * k) for x in XS] for y, z, k, q in rows]; b.grid(within(P), 'interior').orient_last(lambda c: Vector((0, -.5, 1))).pal(EP[top])
        F_ = [[(x, s.dy + .018 - (s.dz - z) * math.tan(rad(s.tilt * .5)) * .6, z + (rise(x) if i == 0 else 0)) for x in XS] for i, z in enumerate((up - .012, s.dz - .02, s.dz + .070 - deep))]; F_.append([(x, y + .10, z - .02) for x, y, z in F_[-1]]); b.grid(within(F_), 'interior').orient_last(lambda c: Vector((0, -1, .1))).pal(EP[face])
    def instruments(s, b, small=(), ring='chrome', back='black'):
        """rev counter and speedometer on a plate, small: further dials as (x, z, radius, face, angle of a needle that stands still or None)"""
        (x0, z0, r0), (x1, z1, r1) = s.dials['needle_rpm'], s.dials['needle_speed']; M = s.pod(s.x, s.dz); lo, hi = min(-r0 - .014, x1 - x0 - r1 - .012), max(r0 + .014, x1 - x0 + r1 + .012); h = r0 + .012; slab(b, M @ T((lo + hi) / 2, 0, 0), rounded(hi - lo, 2 * h, .030), -.040, -.0005, 'interior', IP[back], bevel=.003)
        for (x, z, r), face in ((s.dials['needle_rpm'], D_TACH), (s.dials['needle_speed'], D_SPEED)): dial(b, s.pod(x, z), r, face, ring=ring, segs=40, depth=.009, k=1.08)
        for x, z, r, face, a in small:
            M = s.pod(x, z); b.lathe([(r * 1.16, -.030), (r * 1.16, -.0005), (.0004, -.0005)], M, 'interior', segs=26).pal(IP[back]); dial(b, M, r, face, ring=ring, segs=30, depth=.008, k=1.08)
            if a is not None: needle(b, M, r, a, DP['red'], hub='black', wide=.0030, lift=.0036)
    def switches(s, b, at, n=5, label=D_LABELS, yaw=0, wide=.150, high=.076, down=(-1,), plate_='black'):
        M = facing(at, 14, yaw); slab(b, M, rounded(wide, high, .008), -.012, .002, 'interior', IP[plate_], bevel=.002); plate(b, M @ T(0, high * .27, .0024), wide * .94, wide * .94 * .125, label)
        for k in range(n): toggle(b, M @ T(wide * .8 * (k / (n - 1) - .5), -high * .20, .002), up=(k - n) not in down, metal='silver', s=.75)
        return M
    def button(s, b, M, r=.014, colour='scarlet'): b.lathe([(r * 1.5, 0), (r * 1.5, .004), (r * 1.2, .006), (r * 1.1, .004)], M, 'metal_bright', segs=20).pal(MP['silver']); b.lathe([(r, .002), (r, .012), (r * .8, .015), (.0004, .0155)], M, 'interior', segs=20).pal(EP[colour])

    # ---- nodes of their own
    def steering(s, spokes=(0, 180, 270), pad=D_EMBLEM, grip=HIDE, mark='scarlet', flat=None, holes=3):
        b = MB('steering_wheel'); M = s.wheel; NODE_MATRIX['steering_wheel'] = NODE_MATRIX['hands'] = M; R_, t = s.rim, s.thick; at = lambda a: Vector((R_ * math.cos(rad(a)), max(-(flat or 9), R_ * math.sin(rad(a))), 0)); tubeuv(b, [M @ at(a) for a in np.linspace(0, 360, 65)[:-1]], t, rect=grip, ulen=.36, segs=12, up=s.col, closed=True)
        tubeuv(b, [M @ at(a) for a in np.linspace(83, 97, 5)], t * 1.05, rect=grip, ulen=.36, segs=12, up=s.col).pal(EP[mark])                       # a band at the top shows where straight ahead is
        for a in spokes:
            Mi = M @ RZ(rad(a)); e = min(R_, (flat or 9) if a == 270 else 9) - .008; slab(b, Mi, [(.024, -.018), (e, -.012), (e, .012), (.024, .018)], -.0045, -.0015, 'metal_bright', MP['silver'], bevel=.0008)
            for r in np.linspace(.060, e - .040, holes): b.lathe([(.0072, -.0012), (.0002, -.0011)], Mi @ T(r, 0, 0), 'interior', segs=12).pal(IP['black'])
        b.lathe([(.040, -.030), (.043, -.012), (.041, .000), (.036, .003), (.0002, .0045)], M, 'interior', segs=32).pal(IP['black']); disc(b, M, .030, pad, .0052, 28); b.lathe([(.022, -.028), (.022, -.150), (.0002, -.152)], M, 'metal_dark', segs=14); b.done(sharp=40)
    def needles(s, colour='red'):
        for node, (x, z, r) in s.dials.items(): M = s.pod(x, z); NODE_MATRIX[node] = M; b = MB(node); needle(b, M, r, 225, DP[colour], hub='black', wide=.0040 if node == 'needle_rpm' else .0034, lift=.0044); b.done(sharp=40)
    def hands(s, thread='scarlet', strap='black', back=SIDE, palm=TAN):
        b = MB('hands'); look = dict(palm=('interior', palm), back=('interior', back), pad=('interior', palm), thread=EP[thread], strap=('interior', IP[strap] if strap in IP else EP[strap]), button='chrome', band=SPAL['red'], sleeve=SPAL['suit'])
        for sx in (1, -1): glove(b, s.wheel, s.rim, s.thick, sx, 14, s.hub + Vector((sx * .305, -.355, -.107)), look, tris=800)
        b.done(sharp=50)
    def driver(s):
        b = MB('crew_driver'); e, h = s.eye, s.hub; hip = Vector((s.x, e.y, e.z - .585)); NODE_MATRIX['crew_driver'] = T(hip); q = s.wheel @ Vector((s.rim * math.cos(rad(27)), s.rim * math.sin(rad(27)), .02)); fy, fz = s.foot; ky = (hip.y + fy) / 2 + .02
        figure(b, s.x, hip, Vector((s.x, e.y - .235, e.z - .210)), Vector((s.x, e.y - .155, e.z)), (.305, h.y - .330, h.z - .107), (q.x - s.x, q.y, q.z), (.110, ky, max(hip.z, fz) + math.sqrt(max(.01, .185 - ((fy - hip.y) / 2) ** 2)) * .55), (.090, fy - .05, fz + .02), (.065, e.y - .39, e.z - .125), SPAL); b.done(sharp=50)
    def codriver(s):
        """who calls the corners on a rally, beside the driver, and the seat for it: nodes of their own, for on a circuit the driver is alone. The seat is the driver's, on two plates where it stands high above the floor"""
        x, e, (fy, fz) = -s.x, s.eye, s.foot; b = MB('seat_codriver'); s.seat(b, **s.sort, x=x); foot, low = s.floor + .03, e.z - .985 + .270
        if low - foot > .15: [b.box((.008, .24, low - foot), T((x + sx * .125, e.y - .02, (low + foot) / 2)), 'metal_dark') for sx in (-1, 1)]
        NODE_MATRIX['seat_codriver'] = T((x, e.y, s.floor)); b.done(sharp=40)
        b = MB('crew_codriver'); hip = Vector((x, e.y, e.z - .585)); NODE_MATRIX['crew_codriver'] = T(hip); ky = (hip.y + fy) / 2 + .02
        figure(b, x, hip, Vector((x, e.y - .235, e.z - .210)), Vector((x, e.y - .155, e.z)), (.245, hip.y + .080, hip.z + .205), (.100, hip.y + .315, hip.z + .240), (.110, ky, max(hip.z, fz) + math.sqrt(max(.01, .185 - ((fy - hip.y) / 2) ** 2)) * .55), (.090, fy - .05, fz), (.065, e.y - .39, e.z - .125), SPAL, False)
        b.box((.215, .010, .165), T((x, hip.y + .335, hip.z + .247)) @ RX(-1.0), 'interior').pal(IP['paper']); b.done(sharp=50)      # the notes
    def rest(s, **k):
        s.steering(**k); s.needles(); s.hands(); s.driver()
        if s.x: s.codriver()                                                 # nobody fits beside a driver who sits in the middle
