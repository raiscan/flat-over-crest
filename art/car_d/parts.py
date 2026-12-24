"""Exterior parts of the Saetta Dorata."""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix
import design as D
import body
from builder import *
from common import sstep

fl = float
XW, YW, ZW = D.XW, D.YW, D.ZW
WHEELS = {'FL': (-1, 1), 'FR': (1, 1), 'RL': (-1, -1), 'RR': (1, -1)}
NODE_ORIGIN = {}
INFO = {'head': [], 'drive': [], 'brake': [], 'exhaust': []}
TAU = 2 * math.pi


def polar(r, a):
    a = math.radians(a)
    return (r * math.cos(a), r * math.sin(a))


def hexa(r, rot=0.0, sx=1.0, sy=1.0):
    return [(sx * r * math.cos(math.radians(60 * k + rot)), sy * r * math.sin(math.radians(60 * k + rot))) for k in range(6)]


def frame(x, y, z, o):
    """4x4 from three axis vectors and an origin"""
    M = Matrix((x, y, z)).transposed().to_4x4(); M.translation = Vector(o); return M


# rear view frame: local x = car's left -> right as seen from behind (= +X), y = up, z = towards the rear
def Mrear(o): return frame(Vector((1, 0, 0)), Vector((0, 0, 1)), Vector((0, -1, 0)), o)
def Mfront(o): return frame(Vector((-1, 0, 0)), Vector((0, 0, 1)), Vector((0, 1, 0)), o)
def Mside(sx, o): return frame(Vector((0, sx, 0)), Vector((0, 0, 1)), Vector((sx, 0, 0)), o)     # x = forward on the right side


def top(x, y, off=0.0, mk='low'):
    p, n = top_pt(x, y, mk)
    if p is None:
        return Vector((x, y, 0.8)), Vector((0, 0, 1))
    if n.z < 0:
        n = -n
    return p + n * off, n


# ------------------------------------------------------------------ wheels
def wheel(tag):
    sx, sy = WHEELS[tag]
    c = Vector((sx * XW, sy * YW, ZW))
    NODE_ORIGIN['wheel_' + tag] = c; NODE_ORIGIN['caliper_' + tag] = c
    M = T(c) @ (Z2X if sx > 0 else RZ(math.pi) @ Z2X)
    b = MB('wheel_' + tag)
    prof = [(.234, -.100), (.243, -.119), (.266, -.131), (.296, -.1345), (.318, -.130), (.329, -.119), (.3335, -.102), (.3350, -.05), (.3350, .05),
            (.3335, .102), (.329, .119), (.318, .130), (.296, .1345), (.266, .131), (.243, .119), (.234, .100)]
    b.lathe(prof, M, 'tyre', segs=72, uvrect=(0, 0, 1, 1))
    nb = 34
    def block(a, z, pts, r0=.332, r1=.3455, lean=0.0):
        """tread block: outline in (along, across), standing on the carcass"""
        n = len(pts)
        def fn():
            lo = []; hi = []
            for u, w in pts:
                for lst, r, k in ((lo, r0, 1.10), (hi, r1, 1.0)):
                    rr = r - lean * max(0.0, abs(z + w) - .092) ** 2 * 30
                    an = a + u * k / .345
                    lst.append(b.bm.verts.new(M @ Vector((rr * math.cos(an), rr * math.sin(an), z + w * (1 + (k - 1) * .5)))))
            fs = [b.bm.faces.new(hi)]
            for i in range(n):
                j = (i + 1) % n
                fs.append(b.bm.faces.new([lo[i], lo[j], hi[j], hi[i]]))
            bmesh.ops.recalc_face_normals(b.bm, faces=fs)
            if (fs[0].calc_center_median() - c).dot(fs[0].normal) < 0:
                for f in fs:
                    f.normal_flip()
        b._run(fn, 'tyre'); b.pal((0.5, 0.52))
    for k in range(nb):
        a = TAU * k / nb
        for s2 in (-1, 1):
            off = 0.0 if s2 > 0 else 0.5 * TAU / nb
            block(a + off, s2 * .032, [(-.021, -.020 * s2), (-.026, .006 * s2), (-.012, .025 * s2), (.021, .020 * s2), (.026, -.006 * s2), (.012, -.025 * s2)])
            block(a + off + .25 * TAU / nb, s2 * .098, [(-.022, -.028 * s2), (-.018, .030 * s2), (.018, .030 * s2), (.022, -.028 * s2), (.0, -.034 * s2)], lean=1.0)
    for k in range(nb):                      # shoulder lugs down the sidewall
        a = TAU * (k + .25) / nb
        for s2 in (-1, 1):
            b.box((.022, .024, .006), M @ RZ(a + (0 if s2 > 0 else .5 * TAU / nb)) @ T(.316, 0, s2 * .1305) @ RY(s2 * .22), 'tyre').pal((0.5, 0.5))
    rim = [(.234, .098), (.2415, .110), (.2415, .121), (.236, .1255), (.229, .1235), (.2255, .117), (.222, .104), (.218, .05), (.214, -.02), (.211, -.095), (.225, -.112), (.236, -.112), (.234, -.100)]
    b.lathe(rim, M, 'rim', segs=60)
    # six Y spokes, planes leaning outwards to the lip
    r_s, r_f = .118, .226
    t = 16.5
    y = [(.040, -.021), (r_s - .012, -.0135)]
    A = lambda r, a: polar(r, a)
    ylow = [(.036, -.024), (.112, -.0165), A(r_f, -t - 3.0), A(r_f, -t + 2.6), (.139, 0.0), A(r_f, t - 2.6), A(r_f, t + 3.0), (.112, .0165), (.036, .024)]
    for k in range(6):
        b.prism(ylow, M @ RZ(TAU * k / 6), .026, 'rim', bevel=.0042, seg=2, zfn=lambda x, yy: .054 + .235 * max(x, 0) ** 1.0 - .008)
    b.lathe([(.064, .020), (.064, .066), (.060, .071), (.044, .073)], M, 'rim', segs=48)
    b.lathe([(.047, .060), (.047, .082), (.043, .088), (.030, .089), (.028, .085), (.0004, .085)], M, 'metal_dark', segs=6)
    b.lathe([(.024, .085), (.022, .0885), (.0004, .089)], M, 'metal_bright', segs=6)
    for k in range(6):
        b.hexnut(.0095, .016, M @ RZ(TAU * (k + .5) / 6) @ T(.0545, 0, .064), 'metal_bright')
    b.cyl(.0035, .003, .032, M @ RZ(.3) @ T(.205, 0, .108) @ RY(-.9), 'metal_dark', segs=8)
    disc = [(.092, -.036), (.186, -.036), (.186, -.026), (.172, -.026), (.172, -.012), (.186, -.012), (.186, -.002), (.096, -.002), (.092, .010), (.062, .030)]
    b.lathe(disc, M, 'disc', segs=60)
    for k in range(36):
        a = TAU * k / 36
        b.box((.018, .004, .014), M @ RZ(a) @ T(.178, 0, -.019) @ RZ(.5), 'disc')
        for j, r in enumerate((.112, .134, .158)):
            b.quad([M @ RZ(a + j * .05) @ Vector((r + dx * .003, dy * .003, -.0014)) for dx, dy in ((-1, 0), (0, -1), (1, 0), (0, 1))], 'metal_dark')
    b.done(sharp=32)
    q = MB('caliper_' + tag)
    ang = math.radians(158 if sy > 0 else 22)
    cc = c + Vector((-sx * .018, math.cos(ang) * .146, math.sin(ang) * .146))
    Mc = T(cc) @ RX(ang - math.pi / 2)
    outl = [(-.108, -.030), (-.080, .036), (.080, .036), (.108, -.030), (.085, -.038), (-.085, -.038)]
    q.prism(outl, Mc @ frame(Vector((0, 1, 0)), Vector((0, 0, 1)), Vector((1, 0, 0)), (-.052, 0, 0)), .104, 'caliper', bevel=.007)
    for dy in (-.062, 0, .062):
        q.cyl(.011, .011, .108, Mc @ T(0, dy, .002) @ RY(math.pi / 2), 'metal_dark', segs=10)
    q.box((.046, .090, .30), T(c + Vector((-sx * .095, 0, .01))), 'metal_dark', bevel=.012)
    q.cyl(.056, .056, .08, T(c + Vector((-sx * .062, 0, 0))) @ Z2X, 'metal_dark', segs=20)
    q.done(sharp=35)


# ------------------------------------------------------------------ arch extensions, skirts, underbody
def side_x(sx, y, z):
    p, _ = side_pt(sx, y, z)
    return abs(p.x) if p is not None and abs(p.x) > .78 else None


def arches():
    b = MB('body')
    for tag, (sx, sy) in WHEELS.items():
        yc = sy * YW
        # angular outline: corners of a flattened hexagon around the wheel, walked with even steps
        def rout(a):
            """six-sided outline with a flat top; never above the shoulder crease"""
            r = .4260 / max(.880, math.cos(((a + 0) % 60 - 30) * math.pi / 180.0)) + .010
            for _ in range(3):
                y = yc + r * math.cos(math.radians(a)); z = ZW + r * math.sin(math.radians(a))
                top_ = body.c4z(y) - .016
                if z > top_ and math.sin(math.radians(a)) > .3:
                    r = max(D.RA + .022, (top_ - ZW) / math.sin(math.radians(a)))
            return r
        # start and end where the body ends
        A0, A1 = (-14, 206)
        angs = []
        for k in range(-1, 5):
            for d in (-29.99, -24, -15, -7.5, 0, 7.5, 15, 24, 29.99):
                a = 30 + 60 * k + d
                if A0 - .1 <= a <= A1 + .1:
                    angs.append(a)
        angs = sorted(set([A0] + [round(a, 2) for a in angs] + [A1]))
        rows = []
        last = .93
        for a in angs:
            ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))
            ro = rout(a); ri = D.RA - .006; rm = ri + .55 * (ro - ri)
            y = lambda r: yc + r * ca
            z = lambda r: ZW + r * sa
            xb = side_x(sx, y(ro), z(ro)); xb = xb if xb else last; last = xb
            xr = max(xb + .014, min(.986, xb + .052))
            rows.append([(sx * (xb - .012), y(ro + .001), z(ro + .001)), (sx * (xb + .0075), y(ro), z(ro)), (sx * (xr - .003), y(rm + .012), z(rm + .012)), (sx * xr, y(rm), z(rm)),
                         (sx * (xr + .003), y(ri + .006), z(ri + .006)), (sx * (xr + .0005), y(ri), z(ri)), (sx * (xr - .050), y(ri + .002), z(ri + .002))])
        b.grid(rows, 'trim')
        f = max(b.last, key=lambda q: abs(q.calc_center_median().x))
        if f.normal.x * sx < 0:
            b.flip_last()
        for a in range(-2, 200, 16):
            ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))
            r = rout(a) - .0145
            yb, zb = yc + r * ca, ZW + r * sa
            if zb < .27:
                continue
            xb = side_x(sx, yc + rout(a) * ca, ZW + rout(a) * sa) or .95
            b.cyl(.0105, .0105, .003, T(sx * (xb + .0135), yb, zb) @ (Z2X if sx > 0 else RY(-math.pi / 2)), 'metal_dark', segs=14)
            b.hexnut(.0072, .0065, T(sx * (xb + .0145), yb, zb) @ (Z2X if sx > 0 else RY(-math.pi / 2)), 'metal_bright')
    # skirts: a carbon blade under each sill with a raised rear fin
    for sx in (-1, 1):
        ys = np.linspace(.885, -.86, 16)
        rows = []
        for y in ys:
            x = fl(D.W0X(y)); z = fl(D.W0Z(y)); w = .060 + .012 * fl(sstep(.6, -.7, y))
            rows.append([(sx * (x - .20), y, z - .022), (sx * (x + w - .016), y, z - .030), (sx * (x + w), y, z - .022), (sx * (x + w + .002), y, z - .010), (sx * (x + w - .010), y, z - .004), (sx * (x - .01), y, z + .004)])
        b.grid(rows, 'trim')
        if sx < 0:
            b.flip_last()
        b.prism([(-.66, .200), (-.835, .200), (-.835, .300), (-.800, .300)], frame(Vector((0, 1, 0)), Vector((0, 0, 1)), Vector((1, 0, 0)), (sx * .955 - .004, 0, 0)), .008, 'trim', bevel=.0015)
        for y in (.7, .35, 0, -.35):
            b.hexnut(.006, .005, T(sx * (fl(D.W0X(y)) + .035), y, fl(D.W0Z(y)) - .008) @ RY(sx * .3), 'metal_bright')
    b.done(sharp=28)


def underbody():
    b = MB('underbody')
    for tag, (sx, sy) in WHEELS.items():
        c = Vector((sx * XW, sy * YW, ZW))
        t = Vector((sx * .565, sy * YW + .04, .655 if sy > 0 else .80)); bot = c + Vector((-sx * .13, 0, .06)); ax = (t - bot).normalized()
        b.tube([bot, bot + ax * .20], .030, 'metal_bright', segs=14)
        b.tube([bot + ax * .20, t], .012, 'metal_dark', segs=8)
        Ma = T(bot + ax * .14) @ align_z(ax)
        Ls = min(.22, (t - bot).length - .150)
        b.tube([Ma @ Vector((.058 * math.cos(q), .058 * math.sin(q), Ls * q / (TAU * 6))) for q in np.linspace(0, TAU * 6, 72)], .0072, 'rim', segs=6)
        hub = c + Vector((-sx * .10, 0, -.12))
        for dy in (-.19, .17):
            b.tube([hub, Vector((sx * .30, sy * YW + dy, .235))], .017, 'metal_dark', segs=8)
            b.tube([c + Vector((-sx * .10, 0, .13)), Vector((sx * .42, sy * YW + dy * .8, .50))], .013, 'metal_dark', segs=8)
        b.tube([c + Vector((-sx * .06, 0, 0)), Vector((sx * .16, sy * YW, ZW + .01))], .020, 'metal_dark', segs=10)
        R = D.RA + .030
        # under the lowest skin nearby, so that no edge of the liner can cut through a hollow of the wing
        skin = lambda x_, y_, z_: (sx * x_, y_, min([z_] + [top(sx * (x_ + dx), y_ + dy)[0].z - .016 for dx in (-.045, -.02, 0, .02, .045) for dy in (-.03, 0, .03)]) if z_ > .55 and x_ < .90 else min(z_, top(sx * x_, y_)[0].z - .014))
        P = [[skin(xx, sy * YW + R * math.cos(a), ZW + R * math.sin(a)) for xx in (.50, .58, .66, .73, .80, .87, .925)] for a in np.linspace(math.radians(-26), math.radians(206), 34)]
        b.grid(P, 'underbody')
        if sx > 0:
            b.flip_last()
        P = [[skin(.50, sy * YW + yy, zz) for yy in (-R, -R / 2, 0, R / 2, R)] for zz in (.18, .5, ZW + R)]
        b.grid(P, 'underbody')
        if sx < 0:
            b.flip_last()
    P = [[(xx, yy, .200) for xx in (-.86, -.5, 0, .5, .86)] for yy in (-.90, -.3, .3, .90)]
    b.grid(P, 'underbody').flip_last()
    P = [[(xx, yy, .200) for xx in (-.52, 0, .52)] for yy in (-1.95, -1.4, -.90)]
    b.grid(P, 'underbody').flip_last()
    # front and rear skid plates: folded alloy, ribs, countersunk bolts
    def plate(y0, y1, z0, z1, hw):
        P = [[(xx, y, z) for xx in (-hw, -hw * .55, 0, hw * .55, hw)] for y, z in zip(np.linspace(y0, y1, 9), [z0 + (z1 - z0) * max(0, (k / 8 - .45) / .55) ** 1.0 for k in range(9)])]
        b.grid(P, 'metal_bright')
        if y1 > y0:
            b.flip_last()
        for xx in (-hw * .82, -hw * .55, -hw * .27, 0, hw * .27, hw * .55, hw * .82):
            b.bar([(xx, y0 + (y1 - y0) * .04, z0 - .003), (xx, y0 + (y1 - y0) * .45, z0 - .003), (xx, y0 + (y1 - y0) * .97, z1 - .003 - (z1 - z0) * .05)], .022, .008, 'metal_bright')
    plate(.92, 2.150, .172, .206, .56)
    plate(-1.20, -2.140, .180, .330, .52)
    b.done(sharp=35)


# ------------------------------------------------------------------ nose
def nose():
    b = MB('bumper_F'); bb = MB('body'); lm = MB('lamps'); lg = MB('lamps_glass')
    def pane(node, x0, x1, z0, z1, back, mat, nx=12, uvs=22.0, flip=False):
        P = []
        for zz in np.linspace(z0, z1, 3):
            row = []
            for xx in np.linspace(x0, x1, nx + 1):
                p, _ = front_pt(xx, .35)
                row.append((xx, (p.y if p else 1.95) - back, zz))
            P.append(row)
        node.grid(P, mat, uvfn=lambda co: (co.x * uvs, co.z * uvs))
        if node.last[0].normal.y < 0 if len(node.last) else False:
            node.flip_last()
        node.bm.normal_update()
        if node.last[0].normal.y < 0:
            node.flip_last()
    pane(b, -.42, .42, .255, .445, .045, 'mesh')
    pane(b, -.42, .42, .240, .455, .120, 'underbody')
    for sx in (-1, 1):
        x0, x1 = sorted((sx * .41, sx * .82))
        pane(b, x0, x1, .262, .442, .050, 'mesh')
        pane(b, x0, x1, .250, .455, .125, 'underbody')
        # radiator fins behind the outer intakes
        for k in range(9):
            xx = sx * (.47 + .036 * k); p, _ = front_pt(xx, .35)
            b.box((.004, .03, .150), T(xx, (p.y if p else 1.9) - .085, .352), 'metal_bright')
        # Y blades in front of the outer intakes: stem from the nose, two legs to the lower lip
        def P(x, z, off=.0):
            q0, _ = front_pt(sx * x, .445); q1, _ = front_pt(sx * x, .262)      # between the upper and the lower edge of the opening
            t = (z - .262) / (.445 - .262)
            return Vector((sx * x, q1.y + (q0.y - q1.y) * t + off - .024, z))
        # one long raked blade with a short branch: the same slant as the lamps above
        for q, w in (([P(.722, .440), P(.600, .357), P(.474, .272)], .032), ([P(.612, .362, -.002), P(.690, .280, -.002)], .028)):
            b.bar(q, w, .040, 'paint', up=(0, 1, 0), ch=.22)
        # small black fins on the corner
        for k in range(2):
            z = .315 + .075 * k
            pts = []
            for y in (1.885, 1.80, 1.74):
                x = side_x(sx, y, z) or .9
                pts.append((sx * (x + .012), y, z + (1.885 - y) * .32))
            b.bar(pts, .040, .007, 'trim', up=(0, 0, 1))
    # splitter: carbon tray below the lower lip
    P0 = []
    for xx in np.linspace(-.87, .87, 35):
        y = fl(D.F_Y[1](min(abs(xx), .855))); z = fl(D.F_Z[0](min(abs(xx), .855)))
        P0.append([(xx, y - .30, z - .024), (xx, y + .030, z - .032), (xx, y + .042, z - .025), (xx, y + .036, z - .017), (xx, y - .06, z - .013)])
    b.grid(P0, 'trim').flip_last()
    for sx in (-1, 1):
        b.tube([(sx * .30, 2.13, .183), (sx * .30, 1.98, .30)], .006, 'metal_bright', segs=6)
    # tow eye
    Mt = T(-.250, 2.215, .236)
    b.lathe([(.034, -.006), (.040, 0), (.034, .006), (.026, .004), (.026, -.004), (.034, -.006)], Mt @ RY(math.pi / 2), 'lamp_brake' if False else 'rim', segs=6)
    # badge on the nose tip and tow arrow left to the decals
    p, n = top(0, 2.150, .001)
    badge(MB_nose := MB('bonnet'), p, n)
    MB_nose.done(sharp=35)
    # ---- headlamps
    me = body.KEEP['lampglass']
    bm = bmesh.new(); bm.from_mesh(me); cn = bm.verts.layers.float_vector.get('cn')
    def fn():
        for f in bm.faces:
            lm.bm.faces.new([lm.bm.verts.new(v.co + Vector((0, -.008, -.047)) - Vector(v[cn]) * .004) for v in f.verts])
        bmesh.ops.remove_doubles(lm.bm, verts=lm.bm.verts, dist=1e-5)
    lm._run(fn, 'trim'); bm.free()
    for sx in (-1, 1):
        S = lambda x, y, o: top(sx * x, y, o)[0]
        # light signature: a Y lying on its side, pointing forwards
        for path, w in (([(.505, 2.022), (.578, 1.957), (.650, 1.893)], .019), ([(.645, 1.897), (.722, 1.850), (.806, 1.798)], .017), ([(.648, 1.895), (.688, 1.770), (.722, 1.648)], .017)):
            pts = [S(x, y, -.017) for x, y in path]
            lm.bar([p - Vector((0, 0, .008)) for p in pts], w + .012, .010, 'lamp_reflector', up=(0, .25, 1))
            for side in (-1, 1):                                # gold rails left and right of the blade
                off = [S(x + side * (w * .5 + .0075) * (path[-1][1] - path[0][1]) / math.dist(path[0], path[-1]) * -1, y + side * (w * .5 + .0075) * (path[-1][0] - path[0][0]) / math.dist(path[0], path[-1]), -.015) for x, y in path]
                lm.bar(off, .003, .012, 'rim', up=(0, .25, 1))
            L = sum((q - p).length for p, q in zip(pts, pts[1:])); n = int(L / .0150); s0 = 0.0      # cut crystals, one after the other
            for k in range(n):
                def at(s):
                    for p, q in zip(pts, pts[1:]):
                        d = (q - p).length
                        if s <= d or q is pts[-1]:
                            return p.lerp(q, s / d)
                        s -= d
                a, c = at(L * (k + .07) / n), at(L * (k + .93) / n)
                lm.bar([a, a.lerp(c, .5) + Vector((0, 0, .0018)), c], w, .012, 'lamp_head', up=(0, .25, 1), scale=[.86, 1, .86])
        for k, (x, y, r) in enumerate(((.598, 1.862, .037), (.716, 1.902, .030), (.748, 1.765, .030))):
            c = S(x, y, -.036); ax = Vector((sx * .06, 1, .10)).normalized(); M = T(c) @ align_z(ax)
            lm.lathe([(r * 1.10, .006), (r, .004), (r * .86, -.012), (r * .5, -.024), (.004, -.026)], M, 'lamp_reflector', segs=6)
            lm.lathe([(r * 1.10, .006), (r * 1.18, .003), (r * 1.18, -.024)], M, 'metal_dark', segs=6)
            lm.lathe([(r * .60, -.014), (r * .56, .000), (r * .40, .009), (r * .2, .013), (.0004, .0145)], M, 'lamp_head' if k < 2 else 'lamp_indicator', segs=6)
            if k < 2:
                INFO['head'].append(tuple(c))
        # indicator in the front corner of the body
        pts = []
        for y in (1.800, 1.715):
            x = side_x(sx, y, .470) or .9
            pts.append((sx * (x + .002), y, .470 + (1.8 - y) * .3))
        bb.bar(pts, .018, .008, 'lamp_indicator', up=(sx, 0, 0))
    # ---- pod with four driving lamps on the nose
    hood = lambda x, y: top(x, y)[0].z
    yf, yb, hw = 2.015, 1.640, .378
    zt = hood(0, yf) + .142
    rows = []
    for v in (0, .25, .5, .75, 1.0):
        y = yf + (yb - yf) * v; row = []
        for x, k in ((-hw, 0), (-hw * .955, .93), (-hw * .90, 1), (-hw * .45, 1), (0, 1), (hw * .45, 1), (hw * .90, 1), (hw * .955, .93), (hw, 0)):
            xx = x * (1 - .20 * v); h0 = hood(xx, y) - .003
            zl = zt + (hood(0, yb) + .004 - zt) * v                # one plane from the lamps down to the bonnet
            row.append((xx, y, h0 + max(zl - h0, 0) * k))
        rows.append(row)
    lm.cur = 2
    lm.grid(rows, 'paint'); lm.bm.normal_update()
    if max(lm.last, key=lambda f: f.calc_center_median().z).normal.z < 0:
        lm.flip_last()
    lm.cur = 1
    r0 = rows[0]
    face = [(x, y - .012, z - .004) for x, y, z in r0]
    lm.grid([[(x, y - .012, hood(x, y) - .02) for x, y, z in r0], face], 'trim'); lm.bm.normal_update()
    if lm.last[0].normal.y < 0:
        lm.flip_last()
    lm.bar([(x, y, z + .001) for x, y, z in r0], .020, .008, 'trim', up=(0, 0, 1))
    zc = hood(0, yf) + .066
    for x in (-.272, -.091, .091, .272):
        c = Vector((x, yf + .012 - .10 * abs(x) ** 2, zc - .004 * (abs(x) > .2))); R = .073; INFO['drive'].append(tuple(c))
        M = T(c) @ align_z((x * .10, 1, -.015))
        lm.lathe([(R * .9, -.050), (R + .008, -.030), (R + .010, .010), (R + .006, .018), (R - .002, .017), (R - .004, .006)], M, 'metal_dark', segs=40)
        lm.lathe([(R - .003, .008), (R * .92, -.008), (R * .74, -.026), (R * .45, -.039), (.008, -.044)], M, 'lamp_reflector', segs=40)
        lm.cyl(.010, .008, .036, M @ T(0, 0, -.022), 'lamp_drive', segs=12)
        lm.lathe([(.020, -.010), (.020, .001), (.017, .004), (.0004, .005)], M, 'metal_bright', segs=6)
        for sg in (-1, 1):                     # one level bar holds the bulb cap
            lm.bar([M @ Vector((sg * .017, 0, .000)), M @ Vector((sg * (R - .004), 0, .007))], .009, .003, 'metal_dark', up=(0, 1, 0))
        lg.lathe([(R - .003, .012), (R * .8, .0165), (R * .5, .0200), (R * .2, .0215), (.0004, .0218)], M, 'lamp_glass', segs=40)
    # splitter tray sensors, bonnet pins, washer
    bn = MB('bonnet')
    for sx in (-1, 1):
        p, n = top(sx * .28, 1.52, .001); Mb = T(p) @ align_z(n)
        bn.lathe([(.020, 0), (.020, .003), (.016, .005), (.0004, .005)], Mb, 'metal_bright', segs=6)
        bn.cyl(.004, .004, .020, Mb @ T(0, 0, .010), 'metal_bright', segs=8)
        bn.tube([Mb @ Vector((-.022, 0, .015)), Mb @ Vector((.026, .004, .015))], .0018, 'metal_dark', segs=5)
        # hexagonal vents in the bonnet: extractor for the front radiators
        cx, cy = sx * .235, 1.300
        out = [(cx + sx * dx, cy + dy) for dx, dy in ((-.075, -.080), (-.090, .000), (-.060, .070), (.050, .085), (.095, .010), (.060, -.085))]
        pz = [top(x, y, .002)[0] for x, y in out]
        def fv():
            bn.bm.faces.new([bn.bm.verts.new(q) for q in (pz if sx < 0 else pz[::-1])])
        bn._run(fv, 'underbody'); bn.bm.normal_update()
        if bn.last[0].normal.z < 0:
            bn.flip_last()
        bn.bar(pz + [pz[0], pz[1]], .010, .008, 'trim')
        for k in range(4):
            yy = cy - .055 + k * .038
            a, _ = top(cx - .075, yy, .010); c, _ = top(cx + .080, yy, .010)
            bn.bar([a, c], .024, .004, 'trim', up=(0, .75, 1))
    b.done(sharp=30); bb.done(sharp=35); lm.done(sharp=32); lg.done(sharp=60); bn.done(sharp=35)


def badge(b, p, n, s=1.0):
    """Saetta: a hexagon with a lightning flash."""
    z = Vector(n).normalized(); y = Vector((0, 1, 0)) if abs(z.y) < .8 else Vector((0, 0, 1)); y = (y - z * y.dot(z)).normalized(); x = y.cross(z)
    M = frame(x, y, z, p) @ Matrix.Diagonal((s, s, s, 1))
    b.prism(hexa(.034, 90, 1, 1.10), M, .003, 'metal_bright', bevel=.0008, seg=1)
    b.prism(hexa(.030, 90, 1, 1.10), M @ T(0, 0, .0022), .0014, 'trim', bevel=.0003, seg=1)
    fl_ = [(.004, .026), (-.014, .000), (-.002, .000), (-.006, -.026), (.014, .004), (.002, .004), (.010, .026)]
    b.prism(fl_, M @ T(0, 0, .003), .0018, 'metal_bright', bevel=.0004, seg=1)


# ------------------------------------------------------------------ side intakes
def intakes():
    b = MB('body')
    for sx in (-1, 1):
        def ip(z, dy, x):
            return (sx * x, fl(D.intake_y(z)) + dy, z)
        # floor of the scoop runs on inwards into a duct; mesh across it
        zs = np.linspace(.372, .800, 6)
        m = [[ip(z, .058, .795), ip(z, -.030, .930)] for z in zs]
        b.grid(m, 'mesh', uvfn=lambda co: (co.y * 22, co.z * 22)); b.bm.normal_update()
        if b.last[0].normal.x * sx < 0:
            b.flip_last()
        m = [[ip(z, .075, .77), ip(z, -.045, .77), ip(z, -.075, .925)] for z in zs]
        b.grid(m, 'underbody'); b.bm.normal_update()
        if b.last[0].normal.x * sx < 0:
            b.flip_last()
        for z in (.372, .800):
            b.quad([ip(z, .075, .77), ip(z, -.075, .77), ip(z, -.075, .945), ip(z, .060, .82)], 'underbody')
        # carbon plate between the foot of the intake and the arch extension
        xs_ = (side_x(sx, -.905, .430) or .95)
        b.prism([(-.806, .345), (-.848, .505), (-.900, .505), (-.932, .430), (-.932, .345)], frame(Vector((0, 1, 0)), Vector((0, 0, 1)), Vector((1, 0, 0)), (sx * (xs_ + .006) - .008, 0, 0)), .016, 'trim', bevel=.003)
        # two slanted vanes
        for z in (.510, .650):
            b.bar([ip(z, .070, .805), ip(z + .012, -.045, .940)], .030, .007, 'trim', up=(0, 0, 1))
        # upper intake behind the window
        P = []
        G = [(-.765, .945), (-.790, 1.030), (-1.000, 1.045), (-1.330, 1.000), (-1.215, .962)]
        def gp(y, z, off):
            q, n = side_pt(sx, y, z, 'gh')
            if q is None:
                q = Vector((sx * .70, y, z))
            return q + Vector((-sx * off, 0, 0))
        cy_, cz_ = -1.02, .995
        ring = [(cy_ + (y - cy_) * 1.035, cz_ + (z - cz_) * 1.10) for y, z in G]
        dense = []
        for (ya, za), (yb_, zb_) in zip(ring, ring[1:] + ring[:1]):
            dense += [(ya + (yb_ - ya) * t, za + (zb_ - za) * t) for t in (0, .25, .5, .75)]
        for off, mat in ((.026, 'mesh'), (.055, 'underbody')):
            rows = [[gp(cy_ + (y - cy_) * f, cz_ + (z - cz_) * f, off) for y, z in dense + dense[:1]] for f in (1.0, .66, .33, .02)]
            b.grid(rows, mat, uvfn=lambda co: (co.y * 24, co.z * 24)); b.bm.normal_update()
            if sum(f.normal.x for f in b.last) * sx < 0:
                b.flip_last()
        for y0, y1 in ((-.90, -.955), (-1.045, -1.10)):
            b.bar([gp(y0, 1.042, -.001), gp(y1, .950, -.001)], .016, .014, 'paint', up=(sx, 0, .5))
    b.done(sharp=35)


# ------------------------------------------------------------------ engine bay
def engine():
    b = MB('body')
    # bay: walls, bulkhead, floor
    for sx in (-1, 1):
        P = [[(sx * .50, y, z) for y in (-.74, -1.2, -1.95)] for z in (.22, .6, .900)]
        b.grid(P, 'rim')                                       # gold heat foil on the walls; b.bm.normal_update()
        if b.last[0].normal.x * sx > 0:
            b.flip_last()
        P = [[(sx * .50, y, .900), (sx * .47, y, fl(D.G_Z[1](y)) - .020)] for y in np.linspace(-.76, -1.95, 9)]
        b.grid(P, 'trim'); b.bm.normal_update()
        if b.last[0].normal.x * sx > 0:
            b.flip_last()
    for y, zt in ((-.745, 1.13), (-1.95, .915)):
        P = [[(x, y, z) for x in (-.50, 0, .50)] for z in (.22, .6, zt)]
        b.grid(P, 'rim'); b.bm.normal_update()
        if (b.last[0].normal.y < 0) != (y > -1):
            b.flip_last()
    b.quad([(-.5, -1.95, .24), (.5, -1.95, .24), (.5, -.745, .24), (-.5, -.745, .24)], 'underbody')
    # block, heads, cam covers in gold with ribs, plenum and ten trumpets
    b.box((.34, .74, .40), T(0, -1.18, .56), 'metal_dark', bevel=.02)
    V = math.radians(38)
    for sx in (-1, 1):
        Mh = T(sx * .225, -1.18, .872) @ RY(sx * V)
        b.box((.170, .70, .12), Mh @ T(0, 0, -.07), 'metal_bright', bevel=.012)
        b.prism([(-.080, -.350), (-.092, -.300), (-.092, .300), (-.080, .350), (.080, .350), (.092, .300), (.092, -.300), (.080, -.350)], Mh, .048, 'rim', bevel=.010)
        for k in range(5):
            y = -.255 + .1275 * k
            b.prism(hexa(.027, 0), Mh @ T(0, y, .046), .010, 'trim', bevel=.003)
            b.hexnut(.008, .008, Mh @ T(0, y, .056), 'metal_bright')
            b.tube([Mh @ Vector((0, y, .058)), Mh @ Vector((-sx * .035, y, .080)), Mh @ Vector((-sx * .085, y + .01, .060))], .0055, 'trim', segs=6)
        for k in range(8):
            y = -.31 + .62 * k / 7
            for dx in (-.078, .078):
                b.hexnut(.006, .006, Mh @ T(dx, y, .046), 'metal_bright')
        # headers
        for k in range(5):
            y = -1.435 + .1275 * k
            pts = [(sx * .300, y, .72), (sx * .375, y - .02, .70), (sx * .415, y - .07, .60), (sx * .400, -1.55, .47), (sx * .30, -1.70, .50)]
            b.tube(pts, .021, 'metal_bright', segs=10)
    # plenums: two long carbon boxes in the V with trumpets between
    ztop = lambda y: fl(D.G_Z[0](y))
    b.prism([(-.070, -.34), (-.100, -.28), (-.100, .28), (-.070, .34), (.070, .34), (.100, .28), (.100, -.28), (.070, -.34)],
            T(0, -1.180, .905) @ RX(math.radians(9.5)), .085, 'rim', bevel=.012)
    Mp = T(0, -1.180, .905) @ RX(math.radians(9.5)) @ T(0, 0, .085)
    for sx in (-1, 1):
        for k in range(5):
            y = -.250 + .125 * k
            b.lathe([(.030, -.01), (.029, .012), (.031, .022), (.038, .030), (.041, .031), (.040, .033), (.034, .031), (.026, .020), (.025, -.004), (.0004, -.005)], Mp @ T(sx * .048, y, 0), 'metal_bright', segs=20)
    b.prism([(-.020, -.29), (-.024, -.25), (-.024, .25), (-.020, .29), (.020, .29), (.024, .25), (.024, -.25), (.020, -.29)], Mp @ T(0, 0, -.004), .016, 'trim', bevel=.004)
    for sx in (-1, 1):
        # big intake hoses to the shoulder scoops, water pipes, wiring
        pts = [(sx * .10, -.86, .965), (sx * .22, -.83, .975), (sx * .36, -.86, .960), (sx * .47, -.93, .950)]
        b.tube(pts, .052, 'trim', segs=16)
        for k in range(7):
            t = k / 6; i = min(int(t * 3), 2); f = t * 3 - i
            p = Vector(pts[i]).lerp(Vector(pts[i + 1]), f); d = (Vector(pts[i + 1]) - Vector(pts[i])).normalized()
            b.lathe([(.052, -.006), (.0565, 0), (.052, .006)], T(p) @ align_z(d), 'metal_dark', segs=16)
        b.tube([(sx * .40, -.80, .80), (sx * .42, -1.2, .84), (sx * .39, -1.62, .82), (sx * .20, -1.72, .80)], .017, 'metal_bright', segs=10)
        # gold brace over the engine
        b.tube([(sx * .455, -.80, 1.055), (sx * .06, -1.625, .925)], .013, 'rim', segs=10)
        b.tube([(sx * .455, -1.70, .935), (sx * .06, -1.625, .925)], .013, 'rim', segs=10)
    b.prism(hexa(.055, 0), T(0, -1.625, .905), .030, 'rim', bevel=.005)
    b.hexnut(.018, .012, T(0, -1.625, .935), 'metal_bright')
    # gearbox, silencer
    b.box((.30, .42, .30), T(0, -1.70, .52), 'metal_dark', bevel=.03)
    b.prism([(-.32, -.055), (-.345, 0), (-.32, .055), (.32, .055), (.345, 0), (.32, -.055)], Mrear((0, -1.76, .700)), .150, 'metal_bright', bevel=.016)
    b.done(sharp=33)
    # slats over the opening
    q = MB('bootlid')
    G = lambda x, y, o=.0: top(x, y, o, 'gh')[0]
    q.cur = 3
    for k, y0 in enumerate((-.955, -1.150, -1.345, -1.540)):
        hw = .395
        pts = []
        for x in (-hw, -hw * .55, 0, hw * .55, hw):
            pts.append(G(x, y0 + .055 * (abs(x) / hw), .003))
        q.bar(pts, .070, .013, 'paint', up=(0, -.10, 1), ch=.3)
        q.bar([p + Vector((0, -.036, -.007)) for p in pts], .010, .020, 'trim', up=(0, -.1, 1))
    q.cur = 1
    for sx in (-1, 1):
        for y in (-.80, -1.86):
            p, n = top(sx * .400 if y > -1 else sx * .34, y - .015 if y < -1 else -.775, .001, 'gh')
            q.hexnut(.009, .008, T(p) @ align_z(n), 'metal_bright')
    q.done(sharp=32)


# ------------------------------------------------------------------ tail
def tail():
    b = MB('body'); lm = MB('lamps'); lg = MB('lamps_glass'); br = MB('bumper_R')
    yb = lambda x, z=.78: (rear_pt(x, z)[0] or Vector((x, -2.15, z))).y
    # honeycomb between the lamps
    P = [[(x, yb(x) - .010, z) for x in np.linspace(-.255, .255, 9)] for z in (.672, .78, .888)]
    b.grid(P, 'mesh', uvfn=lambda co: (co.x * 15, co.z * 15)); b.bm.normal_update()
    if b.last[0].normal.y > 0:
        b.flip_last()
    for sx in (-1, 1):
        def q(x, z, o=.0):
            return Vector((sx * x, yb(sx * x) - o, z))
        node = (.520, .780)
        arms = [([(.300, .780), node], .030), ([node, (.640, .848), (.800, .834)], .026), ([node, (.640, .708), (.800, .706)], .026)]
        for path, w in arms:
            pts = [q(x, z, .034) for x, z in path]
            lm.bar([p + Vector((0, .010, 0)) for p in pts], w + .012, .016, 'lamp_reflector', up=(0, -1, 0))
            lm.bar(pts, w, .014, 'lamp_tail', up=(0, -1, 0))
            lm.bar([p + Vector((0, -.008, 0)) for p in pts], w * .35, .006, 'lamp_tail', up=(0, -1, 0))
        # six-sided brake cells inside the fork, reversing and turning cells inside the elbow
        for x, z, r, mat in ((.632, .778, .031, 'lamp_brake'), (.702, .778, .031, 'lamp_brake'), (.772, .776, .028, 'lamp_brake'), (.400, .845, .025, 'lamp_indicator'), (.460, .845, .025, 'lamp_indicator'), (.400, .714, .025, 'lamp_reverse'), (.460, .714, .025, 'lamp_reverse')):
            p = q(x, z, .018); M = T(p) @ align_z((0, -1, 0)) @ RZ(math.radians(0))
            lm.lathe([(r * 1.12, -.004), (r * 1.12, .010), (r * 1.0, .012), (r * .97, .004)], M, 'metal_dark', segs=6)
            lm.lathe([(r * .97, .004), (r * .82, .012), (r * .66, .005), (r * .5, .012), (r * .34, .006), (r * .18, .012), (.0004, .010)], M, mat, segs=6)
            if mat == 'lamp_brake':
                INFO['brake'].append(tuple(p))
        # smooth clear cover
        out = [(.262, .780), (.318, .676), (.822, .668), (.838, .770), (.822, .872), (.600, .886), (.318, .886)]
        n = len(out)
        P = []
        for v in np.linspace(0, 1, 5):
            z0 = .674 + (.880 - .674) * v
            xi = .262 + (.055 * abs(2 * v - 1))
            P.append([q(xi + (.830 - xi) * u, z0 - .022 * u * u * max(0, 2 * v - 1), .050) for u in np.linspace(0, 1, 13)])
        lg.grid(P, 'lamp_glass'); lg.bm.normal_update()
        if lg.last[0].normal.y > 0:
            lg.flip_last()
        edge = P[0] + [r[-1] for r in P[1:]] + P[-1][::-1][1:] + [r[0] for r in P[1:-1]][::-1] + [P[0][0]]
        lm.bar(edge, .012, .020, 'trim', up=(0, -1, 0))
    # number plate between the lamps, badge above it
    y0 = yb(0) - .040
    b.prism([(-.215, -.058), (-.225, -.045), (-.225, .045), (-.215, .058), (.215, .058), (.225, .045), (.225, -.045), (.215, -.058)], Mrear((0, y0 + .010, .775)), .010, 'trim', bevel=.002)
    M = Mrear((0, y0 + .010, .775)) @ T(0, 0, .0108)
    b.quad([M @ Vector(p) for p in ((-.21, -.048, 0), (.21, -.048, 0), (.21, .048, 0), (-.21, .048, 0))], 'plate', uvs=[(0, 0), (1, 0), (1, .5), (0, .5)])
    for sx in (-1, 1):
        b.bar([(sx * .15, yb(0) - .012, .775), (sx * .15, y0 + .010, .775)], .03, .02, 'trim')
    # high brake light: thin line in the tail lip
    pts = [Vector((x, fl(D.B_Y[4](abs(x))) - .0035, .938)) for x in (-.22, -.11, 0, .11, .22)]
    lm.bar(pts, .010, .006, 'lamp_brake', up=(0, -1, 0))
    # exhausts: two big six-sided pipes in a dark heat shield
    P = [[(x, -2.140, z) for x in (-.36, 0, .36)] for z in (.44, .54, .64)]
    br.grid(P, 'underbody'); br.bm.normal_update()
    if br.last[0].normal.y > 0:
        br.flip_last()
    for sx in (-1, 1):
        c = Vector((sx * .128, -2.262, .545)); INFO['exhaust'].append((c.x, c.y - .02, c.z)); R = .077
        M = T(c) @ align_z((0, -1, .02)) @ RZ(math.radians(30) if False else 0)
        br.lathe([(R * .93, -.115), (R, -.105), (R, .020), (R * .985, .026), (R * .86, .026), (R * .835, .018), (R * .82, -.010)], M, 'rim', segs=6)
        br.lathe([(R * .82, -.010), (R * .79, -.100), (R * .55, -.102), (R * .52, -.09), (.0004, -.09)], M, 'metal_dark', segs=6)
        br.lathe([(R * .50, -.09), (R * .50, -.050), (R * .44, -.050), (R * .44, -.09)], M, 'metal_bright', segs=6)
    # diffuser: carbon tray with five fins
    hw = .635
    def dy(v): return -1.72 - .425 * v
    def dz(v): return .205 + .235 * v ** 1.35
    P = [[(x * (1 + .06 * v), dy(v), dz(v)) for x in np.linspace(-hw, hw, 9)] for v in np.linspace(0, 1, 8)]
    br.grid(P, 'trim'); br.bm.normal_update()
    if br.last[0].normal.z > 0:
        br.flip_last()
    P = [[(x, dy(1) + .004 - (z - dz(1)) * .55, z) for x in np.linspace(-hw * 1.06, hw * 1.06, 9)] for z in (dz(1), .525)]
    br.grid(P, 'trim'); br.bm.normal_update()
    if br.last[0].normal.y > 0:
        br.flip_last()
    br.bar([(x, dy(1) - .006, dz(1) + .004) for x in (-hw * 1.06, 0, hw * 1.06)], .024, .010, 'rim')
    for x in (-.56, -.36, -.16, .16, .36, .56):
        prof = [(1.76, .200), (2.165, .225), (2.205, .315), (2.168, .452), (2.02, .340), (1.90, .262), (1.76, .222)]
        br.prism([(-y, z) for y, z in prof], frame(Vector((0, 1, 0)), Vector((0, 0, 1)), Vector((1, 0, 0)), (x - .005, 0, 0)), .010, 'trim', bevel=.0025, seg=1)
    # rain light and tow eye
    br.prism(hexa(.030, 0, 1.5, 1), Mrear((0, -2.140, .470)), .040, 'trim', bevel=.003)
    br.prism(hexa(.024, 0, 1.5, 1), Mrear((0, -2.179, .470)), .004, 'lamp_tail', bevel=.001)
    br.lathe([(.034, -.006), (.040, 0), (.034, .006), (.026, .004), (.026, -.004), (.034, -.006)], T(.46, -2.262, .455) @ RY(math.pi / 2), 'rim', segs=6)
    # corner outlets for the hot brake air: three slanted slots each side
    for sx in (-1, 1):
        for k in range(3):
            y = -1.840 - .060 * k
            pts = []
            for zz in (.560 + .012 * k, .452 + .016 * k):
                x = side_x(sx, y - (zz - .5) * .25, zz) or .9
                pts.append((sx * (x + .0015), y - (zz - .5) * .25, zz))
            br.bar(pts, .026, .006, 'underbody', up=(sx, 0, 0))
    b.done(sharp=33); lm.done(sharp=30); lg.done(sharp=50); br.done(sharp=30)


# ------------------------------------------------------------------ wing, scoop, mirrors, small parts
def foil(xs, chord, zc, yle, aoa, th=.10, camb=-.045, N=10):
    up, lo = [], []
    for i in range(N + 1):
        t = i / N; s2 = .5 * (1 - math.cos(math.pi * t))
        yt = 5 * th * (.2969 * math.sqrt(s2) - .126 * s2 - .3516 * s2 ** 2 + .2843 * s2 ** 3 - .1015 * s2 ** 4)
        cam = camb * 4 * s2 * (1 - s2); up.append((s2, cam + yt)); lo.append((s2, cam - yt))
    prof = up + lo[::-1][1:-1]; ca, sa = math.cos(aoa), math.sin(aoa)
    return [(xs, yle - (s2 * ca - t2 * sa) * chord, zc + (s2 * sa + t2 * ca) * chord) for s2, t2 in prof]


def loft_closed(b, secs, mat):
    def fn():
        vs = [[b.bm.verts.new(p) for p in s] for s in secs]; n = len(secs[0]); fs = []
        for i in range(len(secs) - 1):
            for j in range(n):
                j2 = (j + 1) % n
                fs.append(b.bm.faces.new([vs[i][j], vs[i + 1][j], vs[i + 1][j2], vs[i][j2]]))
        fs.append(b.bm.faces.new(vs[0][::-1])); fs.append(b.bm.faces.new(vs[-1]))
        bmesh.ops.recalc_face_normals(b.bm, faces=fs)
    b._run(fn, mat)


def wing():
    b = MB('wing')
    NODE_ORIGIN['wing'] = Vector((0, -1.86, .965))
    HW, Z = .850, 1.262
    st = [(-HW, .9), (-.62, .97), (-.40, 1.0), (-.18, 1.0), (0, 1.0), (.18, 1.0), (.40, 1.0), (.62, .97), (HW, .9)]
    drop = lambda x: .022 * fl(sstep(.30, .62, abs(x)))
    yle = lambda x: -1.965 - .050 * abs(x) / HW
    b.cur = 4
    loft_closed(b, [foil(x, .205 * k, Z - .022 + drop(x), yle(x), math.radians(7)) for x, k in st], 'paint')
    loft_closed(b, [foil(x, .088, Z + .022 + drop(x), yle(x) - .196 * k, math.radians(24), th=.12) for x, k in st], 'trim')
    for sx in (-1, 1):
        x = sx * HW
        out = [(-1.935, Z - .075), (-1.950, Z + .045), (-2.110, Z + .098), (-2.262, Z + .098), (-2.275, Z + .030), (-2.215, Z - .085), (-2.080, Z - .118)]
        b.prism(out, frame(Vector((0, 1, 0)), Vector((0, 0, 1)), Vector((1, 0, 0)), (x - .005, 0, 0)), .010, 'paint', bevel=.0025)
        for y, z in ((-2.03, Z - .012), (-2.13, Z + .012), (-2.21, Z + .060)):
            b.hexnut(.007, .005, T(x + sx * .005, y, z) @ (Z2X if sx > 0 else RY(-math.pi / 2)), 'metal_bright')
        # uprights with an adjuster row
        xu = sx * .400
        z0 = top(xu, -1.90, 0, 'low')[0].z
        z1 = top(xu, -1.70, 0, 'gh')[0].z
        prof = [(-1.735, z1 - .010), (-1.980, z0 - .004), (-2.165, Z - .010), (-2.150, Z + .008), (-2.000, Z - .012), (-1.930, Z - .100)]
        b.prism(prof, frame(Vector((0, 1, 0)), Vector((0, 0, 1)), Vector((1, 0, 0)), (xu - .008, 0, 0)), .016, 'trim', bevel=.003)
        for k in range(4):
            b.lathe([(.0075, -.0095), (.0075, .0095)], T(xu, -2.055 - .020 * k, Z - .055 + .009 * k) @ Z2X, 'underbody', segs=6)
        for s2 in (-1, 1):
            b.hexnut(.010, .008, T(xu + s2 * .008, -2.075, Z - .046) @ (Z2X if s2 > 0 else RY(-math.pi / 2)), 'rim')
        zz = (z0 + z1) / 2; ta = math.atan2(z1 - z0, .20)
        p, n = top(xu, -1.86, .004, 'gh')
        b.box((.060, .235, .008), T(xu, -1.862, top(xu, -1.862, .004, 'gh')[0].z) @ RX(ta if False else math.atan2(top(xu, -1.76, 0, 'gh')[0].z - top(xu, -1.95, 0, 'gh')[0].z, .19)), 'trim', bevel=.002)
        for dy in (-.085, .0, .085):
            q = top(xu + sx * .022, -1.862 + dy, .008, 'gh')[0]
            b.hexnut(.0075, .006, T(q), 'metal_bright')
    b.done(sharp=30)


def scoop_top():
    """Roof scoop, faceted, black mouth; two aerials; a strip of six-sided vents behind the windscreen."""
    b = MB('body')
    G = lambda x, y, o=0.0: top(x, y, o, 'gh')[0]
    y0, y1, hw, h = -.075, -.700, .185, .068
    rows = []; vs = (0, .06) + tuple(np.linspace(.14, 1.0, 16))        # close rows, so that it follows the crown of the roof
    for v in vs:
        y = y0 + (y1 - y0) * v; k = (1 - v ** 1.7); w = hw * (1 - .30 * v); row = []
        for u, e in ((-1.10, 0), (-1.0, .16), (-.74, 1), (-.30, 1.06), (0, 1.09), (.30, 1.06), (.74, 1), (1.0, .16), (1.10, 0)):
            p = G(u * w, y); row.append((p.x, y + (.045 * (1 - abs(u) ** 1.5) if v == 0 else .045 * (1 - abs(u) ** 1.5) * (1 - v)), p.z + h * e * max(k, 0) - (.008 if e == 0 else .0035)))
        rows.append(row)
    b.cur = 5
    b.grid(rows, 'paint'); b.bm.normal_update()
    if max(b.last, key=lambda f: f.calc_center_median().z).normal.z < 0:
        b.flip_last()
    b.cur = 1
    lip = rows[0]
    b.bar([Vector(p) + Vector((0, 0, -.002)) for p in lip[1:-1]], .012, .007, 'trim')
    b.grid([[(x, y - .035, G(x, y).z - .004) for x, y, z in lip], [(x * .97, y - .030, z - .006) for x, y, z in lip]], 'underbody'); b.bm.normal_update()
    if b.last[0].normal.y < 0:
        b.flip_last()
    for x in (-.062, .062):
        p = G(x, .0)
        b.bar([(x, y0 + .020, p.z - .002), (x, y0 + .020, p.z + h * 1.0)], .030, .005, 'trim', up=(1, 0, 0))
    for x, ln, y in ((-.33, .36, -.52), (.33, .24, -.46)):
        p = G(x, y)
        b.lathe([(.019, 0), (.017, .010), (.009, .018), (.004, .024)], T(p), 'trim', segs=6)
        b.tube([p + Vector((0, 0, .02)), p + Vector((0, -.10 * ln, ln * .5)), p + Vector((0, -.32 * ln, ln))], .0022, 'metal_dark', segs=5, scale=[1.3, 1.0, .6])
    # carbon strip along the foot of the engine cover
    b.done(sharp=28)


def mirrors():
    for tag, sx in (('L', -1), ('R', 1)):
        b = MB('mirror_' + tag)
        root = Vector((sx * .815, .640, .862)); NODE_ORIGIN['mirror_' + tag] = root
        head = Vector((sx * .952, .610, .958))
        b.bar([root + Vector((-sx * .02, 0, -.02)), root + Vector((sx * .050, -.004, .040)), head + Vector((-sx * .035, .006, -.026))], .052, .014, 'trim', up=(sx * .7, 0, -.7) if False else (0, 0, 1), scale=[1.25, .85, .75])
        # angular housing: six-sided section lofted forwards to a small nose
        secs = []
        for y, k, dx in ((-.036, 1.0, 0), (-.020, 1.02, 0), (.020, .92, .002), (.062, .62, .012), (.080, .40, .018)):
            secs.append([(head.x + sx * (a * k - dx), head.y + y, head.z + z * k) for a, z in ((-.098, -.006), (-.070, .044), (.066, .050), (.092, .012), (.070, -.046), (-.060, -.046))])
        b.cur = 6
        loft_closed(b, secs, 'paint')
        b.cur = 1
        back = [(a * .93, z * .90) for a, z in ((-.098, -.006), (-.070, .044), (.066, .050), (.092, .012), (.070, -.046), (-.060, -.046))]
        M = frame(Vector((sx, 0, 0)), Vector((0, 0, 1)), Vector((0, -1, 0)) if sx > 0 else Vector((0, -1, 0)), head + Vector((0, -.036, 0)))
        b.prism(back, M, .003, 'trim', bevel=.001, seg=1)
        b.prism([(a * .92, z * .90) for a, z in back], M @ T(0, 0, .0022), .0014, 'mirror', bevel=.0004, seg=1)
        b.bar([head + Vector((sx * .050, .066, .002)), head + Vector((sx * .088, .010, .004))], .012, .006, 'lamp_indicator', up=(sx, .6, 0))
        b.done(sharp=26)


def wiper():
    b = MB('wiper_L')
    SG = lambda x, y, o: top(x, y, o, 'gh')
    piv, n = SG(-.05, body.foot_y(.05) - .010, .004); NODE_ORIGIN['wiper_L'] = piv
    b.lathe([(.020, -.004), (.018, .012), (.010, .018), (.0004, .018)], T(piv) @ align_z(n), 'trim', segs=16)
    end, _ = SG(-.30, .797, .020)
    b.bar([piv + n * .016, (piv + n * .030).lerp(end, .3) + Vector((0, 0, .006)), end], .018, .008, 'trim', scale=[1.2, 1, .6])
    e0, e1 = SG(-.655, .690, .004)[0], SG(.05, .905, .004)[0]           # a straight blade, just clear of the glass
    lift = max(SG(p.x, p.y, 0)[0].z - p.z for p in (e0.lerp(e1, t) for t in np.linspace(0, 1, 15))) + .005
    pts = [e0.lerp(e1, t) + Vector((0, 0, lift)) for t in (0, .25, .5, .75, 1)]
    b.bar(pts, .008, .012, 'trim'); b.bar([p + Vector((0, 0, .008)) for p in pts], .014, .003, 'trim')
    b.done(sharp=40)


def small():
    for tag, sx in (('FL', -1), ('FR', 1)):
        b = MB('door_' + tag)
        # flush handle in the shoulder crease, belt seal
        pts = []
        for y in (-.455, -.330):
            z = fl(D.W4Z(y)) + .040; x = side_x(sx, y, z)
            pts.append((sx * (x + .0025), y, z))
        b.bar(pts, .024, .005, 'trim', up=(sx, 0, 0)); b.bar([Vector(p) + Vector((sx * .003, 0, .004)) for p in pts], .010, .005, 'rim', up=(sx, 0, 0))
        ys = np.linspace(.650, -.585, 16); pts = []
        for y in ys:
            q, n = side_pt(sx, y, .868 + (.893 - .868) * (.675 - y) / 1.25 - .012, 'gh')
            pts.append(q + Vector((sx * .003, 0, 0)))
        b.bar(pts, .016, .008, 'trim', up=(sx, 0, .5))
        b.done(sharp=40)
    b = MB('body')
    # hex bolts round the fuel flap, bonnet stay
    for k in range(6):
        y, z = -1.700 + .029 * math.cos(TAU * k / 6), .890 + .026 * math.sin(TAU * k / 6)
        x = side_x(1, y, z)
        if x:
            b.hexnut(.004, .003, T(x + .0005, y, z) @ Z2X, 'metal_bright')
    # black foot strip where the canopy meets the tail
    b.done(sharp=40)
    for tag, (sx, sy) in WHEELS.items():
        b = MB('flap_' + tag)
        y = sy * YW - .455
        tp = Vector((sx * .835, y, .335)); NODE_ORIGIN['flap_' + tag] = tp
        b.box((.285, .007, .215), T(tp + Vector((0, -.012, -.108))) @ RX(-.08), 'flap', bevel=.002)
        b.planar((0, 0, 1, 1), 'y')
        b.box((.285, .012, .024), T(tp), 'metal_dark')
        for dx in (-.11, 0, .11):
            b.hexnut(.006, .005, T(tp + Vector((dx, -.006, 0))) @ RX(math.pi / 2), 'metal_bright')
        b.done(sharp=45)


def build_all():
    for tag in WHEELS:
        wheel(tag)
    arches(); underbody(); nose(); intakes(); engine(); tail(); wing(); scoop_top(); mirrors(); wiper(); small()
