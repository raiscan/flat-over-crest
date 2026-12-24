"""Exterior parts of the Brenta Lama."""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix
import design as D
import body, masters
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


def Mrear(o): return frame(Vector((1, 0, 0)), Vector((0, 0, 1)), Vector((0, -1, 0)), o)
def Mfront(o): return frame(Vector((-1, 0, 0)), Vector((0, 0, 1)), Vector((0, 1, 0)), o)
def Mside(sx, o): return frame(Vector((0, sx, 0)), Vector((0, 0, 1)), Vector((sx, 0, 0)), o)
def out_x(sx): return Z2X if sx > 0 else RY(-math.pi / 2)


def top(x, y, off=0.0, mk='low'):
    p, n = top_pt(x, y, mk)
    if p is None:
        return Vector((x, y, 0.8)), Vector((0, 0, 1))
    if n.z < 0:
        n = -n
    return p + n * off, n


def side_x(sx, y, z):
    p, _ = side_pt(sx, y, z)
    return abs(p.x) if p is not None and abs(p.x) > .60 else None


def rrect(w, h, r, n=5):
    """rounded rectangle, counter-clockwise, always the same number of points"""
    r = min(r, w / 2 - 1e-5, h / 2 - 1e-5); out = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(n + 1):
            a = math.radians(a0 + 90 * k / n); out.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return out


def rings(b, M, R, mat, cap=True):
    """lofts closed rings of (x, y, z) points; the last one is closed with a face. Faces look away from the axis / up."""
    def fn():
        V = [[b.bm.verts.new(M @ Vector(p)) for p in r] for r in R]; m = len(R[0]); fs = []
        for a, c in zip(V, V[1:]):
            for k in range(m): fs.append(b.bm.faces.new([a[k], a[(k + 1) % m], c[(k + 1) % m], c[k]]))
        if cap: fs.append(b.bm.faces.new(V[-1]))
    return b._run(fn, mat)


def face_to(b, d):
    """turn the last primitive so that it looks along d on the whole"""
    b.bm.normal_update(); d = Vector(d)
    if sum(f.normal.dot(d) * f.calc_area() for f in b.last) < 0: b.flip_last()
    return b


# ------------------------------------------------------------------ wheels
def wheel(tag):
    sx, sy = WHEELS[tag]
    c = Vector((sx * XW, sy * YW, ZW))
    NODE_ORIGIN['wheel_' + tag] = c; NODE_ORIGIN['caliper_' + tag] = c
    M = T(c) @ (Z2X if sx > 0 else RZ(math.pi) @ Z2X)
    if sy < 0: M = M @ Matrix.Diagonal((1, 1, D.TWR / D.TWF, 1))            # the rear tyres and rims are wider
    b = MB('wheel_' + tag)
    prof = [(.196, -.080), (.204, -.094), (.224, -.102), (.250, -.1045), (.276, -.101), (.291, -.092), (.2975, -.080), (.3000, -.04), (.3000, .04),
            (.2975, .080), (.291, .092), (.276, .101), (.250, .1045), (.224, .102), (.204, .094), (.196, .080)]
    b.lathe(prof, M, 'tyre', segs=72, uvrect=(0, 0, 1, 1))
    nb = 32; R1 = D.RT
    def block(a, z, pts, r0=.297, lean=0.0):
        """tread block: outline in (along, across), standing on the carcass"""
        n = len(pts)
        def fn():
            lo = []; hi = []
            for u, w in pts:
                for lst, r, k in ((lo, r0, 1.10), (hi, R1, 1.0)):
                    rr = r - lean * max(0.0, abs(z + w) - .072) ** 2 * 30
                    an = a + u * k / R1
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
            block(a + off, s2 * .025, [(-.020, -.016 * s2), (-.024, .005 * s2), (-.011, .020 * s2), (.020, .016 * s2), (.024, -.005 * s2), (.011, -.020 * s2)])
            block(a + off + .25 * TAU / nb, s2 * .076, [(-.021, -.022 * s2), (-.017, .023 * s2), (.017, .023 * s2), (.021, -.022 * s2), (.0, -.027 * s2)], lean=1.0)
    for k in range(nb):
        a = TAU * (k + .25) / nb
        for s2 in (-1, 1):
            b.box((.018, .022, .005), M @ RZ(a + (0 if s2 > 0 else .5 * TAU / nb)) @ T(.279, 0, s2 * .1005) @ RY(s2 * .26), 'tyre').pal((0.5, 0.5))
    # rim: a stepped lip, a deep barrel, five broad flat spokes with a long dent
    rim = [(.196, .078), (.2035, .088), (.2035, .0965), (.199, .1000), (.1925, .0985), (.1890, .0935), (.1860, .080), (.1835, .062), (.1800, .056), (.1765, .040), (.1750, -.01), (.1735, -.074), (.188, -.090), (.198, -.090), (.196, -.080)]
    b.lathe(rim, M, 'rim', segs=60)
    for k in range(5):
        S = M @ RZ(TAU * k / 5 + math.pi / 2) @ T(.114, 0, 0)
        L, w0, w1 = .134, .066, .088
        def P(o, z, S_=S):
            """spoke plan: broader towards the lip, face rising outwards, crowned across"""
            out = []
            for x, y in o:
                t = x / L + .5; out.append((x, y * (w0 + (w1 - w0) * t) / w1, z + .050 + .026 * t - .9 * y * y))
            return out
        o = rrect(L, w1, .012); o2 = rrect(L, w1 - .007, .011); d0 = rrect(.092, .046, .0225); d1 = rrect(.084, .036, .0175); d2 = rrect(.076, .028, .0135)
        rings(b, S, [P(o, -.026), P(o, -.004), P(o2, 0), P(d0, .0002), P(d1, -.0050), P(d2, -.0068)], 'rim')
    b.lathe([(.056, .012), (.056, .046), (.053, .0510), (.046, .0525), (.030, .0530)], M, 'rim', segs=40)
    b.lathe([(.031, .046), (.031, .061), (.027, .067), (.019, .0685), (.0175, .0660), (.0004, .0660)], M, 'metal_dark', segs=28)
    b.lathe([(.0125, .066), (.0115, .0705), (.0004, .0712)], M, 'metal_bright', segs=6)
    for k in range(5):
        b.hexnut(.0085, .014, M @ RZ(TAU * (k + .5) / 5 + math.pi / 2) @ T(.0445, 0, .050), 'metal_bright')
    b.cyl(.003, .003, .030, M @ RZ(TAU * .1 + math.pi / 2) @ T(.170, 0, .070) @ RY(-.9), 'metal_dark', segs=8)
    disc = [(.070, -.034), (.141, -.034), (.141, -.026), (.130, -.026), (.130, -.014), (.141, -.014), (.141, -.006), (.074, -.006), (.070, .006), (.050, .022)]
    b.lathe(disc, M, 'disc', segs=56)
    for k in range(30):
        a = TAU * k / 30
        b.box((.014, .004, .012), M @ RZ(a) @ T(.135, 0, -.020) @ RZ(.5), 'disc')
        for j, r in enumerate((.088, .105, .122)):
            b.quad([M @ RZ(a + j * .06) @ Vector((r + dx * .0025, dy * .0025, -.0054)) for dx, dy in ((-1, 0), (0, -1), (1, 0), (0, 1))], 'metal_dark')
    b.done(sharp=32)
    q = MB('caliper_' + tag)
    ang = math.radians(158 if sy > 0 else 22)
    cc = c + Vector((-sx * .020, math.cos(ang) * .112, math.sin(ang) * .112))
    Mc = T(cc) @ RX(ang - math.pi / 2)
    outl = [(-.078, -.024), (-.058, .030), (.058, .030), (.078, -.024), (.062, -.030), (-.062, -.030)]
    q.prism(outl, Mc @ frame(Vector((0, 1, 0)), Vector((0, 0, 1)), Vector((1, 0, 0)), (-.038, 0, 0)), .072, 'caliper', bevel=.006)
    for dy in (-.044, 0, .044):
        q.cyl(.009, .009, .076, Mc @ T(-.002, dy, .002) @ RY(math.pi / 2), 'metal_dark', segs=10)
    q.box((.040, .075, .24), T(c + Vector((-sx * .080, 0, .01))), 'metal_dark', bevel=.012)
    q.cyl(.045, .045, .07, T(c + Vector((-sx * .052, 0, 0))) @ Z2X, 'metal_dark', segs=20)
    q.done(sharp=35)


# ------------------------------------------------------------------ arch lips, sills, underbody
def arches():
    b = MB('body')
    for tag, (sx, sy) in WHEELS.items():
        yc = sy * YW
        A0, A1 = (-19, 199) if sy > 0 else (-11, 199)
        rows = []; last = .84
        for a in np.linspace(math.radians(A0), math.radians(A1), 56):
            ca, sa = math.cos(a), math.sin(a); pr = []
            xb = side_x(sx, yc + (D.RA + .010) * ca, ZW + (D.RA + .010) * sa); xb = xb or last; last = xb
            for r, dx in ((D.RA + .0115, -.002), (D.RA + .0110, .0035), (D.RA + .0070, .0075), (D.RA + .0005, .0080), (D.RA - .0035, .0050), (D.RA - .0040, -.030)):
                pr.append((sx * (xb + dx), yc + r * ca, ZW + r * sa))
            rows.append(pr)
        b.grid(rows, 'trim'); b.bm.normal_update()
        f = max(b.last, key=lambda q: abs(q.calc_center_median().x))
        if f.normal.x * sx < 0: b.flip_last()
    for sx in (-1, 1):                       # sill: a black rubbing strip with a rolled lower edge, jacking tube
        rows = []
        for y in np.linspace(.700, -.690, 24):
            z = fl(D.W0Z(y)); x = side_x(sx, y, z + .012) or .74
            rows.append([(sx * (x - .20), y, z - .010), (sx * (x + .002), y, z - .014), (sx * (x + .014), y, z - .008), (sx * (x + .017), y, z + .004), (sx * (x + .012), y, z + .015), (sx * (x - .001), y, z + .020)])
        b.grid(rows, 'trim'); b.bm.normal_update()
        f = max(b.last, key=lambda q: abs(q.calc_center_median().x))
        if f.normal.x * sx < 0: b.flip_last()
        b.lathe([(.020, -.02), (.020, .006), (.016, .009), (.0145, -.01), (.0004, -.01)], T(sx * .735, -.40, .176) @ out_x(sx), 'metal_dark', segs=16)
    b.done(sharp=30)


def underbody():
    b = MB('underbody')
    for tag, (sx, sy) in WHEELS.items():
        c = Vector((sx * XW, sy * YW, ZW))
        t = Vector((sx * .455, sy * YW + .03, .635 if sy > 0 else .74)); bot = c + Vector((-sx * .115, 0, .045)); ax = (t - bot).normalized()
        b.tube([bot, bot + ax * .16], .026, 'metal_bright', segs=14); b.tube([bot + ax * .16, t], .010, 'metal_dark', segs=8)
        Ma = T(bot + ax * .10) @ align_z(ax); Ls = min(.19, (t - bot).length - .110)
        b.tube([Ma @ Vector((.046 * math.cos(q), .046 * math.sin(q), Ls * q / (TAU * 6))) for q in np.linspace(0, TAU * 6, 60)], .0062, 'caliper', segs=6)
        hub = c + Vector((-sx * .09, 0, -.10))
        for dy in (-.16, .14):
            b.tube([hub, Vector((sx * .28, sy * YW + dy, .225))], .014, 'metal_dark', segs=8)
            b.tube([c + Vector((-sx * .09, 0, .11)), Vector((sx * .36, sy * YW + dy * .8, .43))], .011, 'metal_dark', segs=8)
        b.tube([c + Vector((-sx * .05, 0, 0)), Vector((sx * .16, sy * YW, ZW + .01))], .017, 'metal_dark', segs=10)
        R = D.RA + .026
        skin = lambda x_, y_, z_: (sx * x_, y_, min([z_] + [top(sx * (x_ + dx), y_ + dy)[0].z - .012 for dx in (-.03, 0, .03) for dy in (-.03, 0, .03)]) if z_ > .50 and x_ < .79 else z_)
        xo = lambda y_, z_: min((side_x(sx, y_, max(z_, .20)) or .82) - .010, .86)
        P = []
        for a in np.linspace(math.radians(-22), math.radians(202), 34):
            y_, z_ = sy * YW + R * math.cos(a), ZW + R * math.sin(a); e = xo(y_, z_); P.append([skin(xx, y_, z_) for xx in (.425, .50, .57, .64, .71, .76)] + [(sx * e, y_, z_)])
        b.grid(P, 'underbody'); b.bm.normal_update()
        f = b.last[len(b.last) // 2]
        if f.normal.dot(c - f.calc_center_median()) < 0: b.flip_last()
        P = [[skin(.425, sy * YW + yy, zz) for yy in (-R, -R / 2, 0, R / 2, R)] for zz in (.16, .45, ZW + R)]
        b.grid(P, 'underbody'); face_to(b, (sx, 0, 0))
    b.grid([[(xx, yy, .186) for xx in (-.76, -.4, 0, .4, .76)] for yy in (-.70, -.2, .3, .72)], 'underbody'); face_to(b, (0, 0, -1))
    b.grid([[(xx, yy, .186) for xx in (-.42, 0, .42)] for yy in (.72, 1.2, 1.75)], 'underbody'); face_to(b, (0, 0, -1))
    b.grid([[(xx, yy, zz) for xx in (-.42, 0, .42)] for yy, zz in ((-1.70, .33), (-1.35, .215), (-.70, .186))], 'underbody'); face_to(b, (0, 0, -1))
    def plate(y0, y1, z0, z1, hw):
        P = [[(xx, y, z) for xx in (-hw, -hw * .55, 0, hw * .55, hw)] for y, z in zip(np.linspace(y0, y1, 9), [z0 + (z1 - z0) * max(0, (k / 8 - .45) / .55) for k in range(9)])]
        b.grid(P, 'metal_bright'); face_to(b, (0, 0, -1))
        for xx in (-hw * .8, -hw * .4, 0, hw * .4, hw * .8):
            b.bar([(xx, y0 + (y1 - y0) * .04, z0 - .003), (xx, y0 + (y1 - y0) * .45, z0 - .003), (xx, y0 + (y1 - y0) * .97, z1 - .003 - (z1 - z0) * .05)], .020, .007, 'metal_bright')
    plate(.80, 1.800, .164, .186, .42)
    plate(-1.00, -1.660, .172, .315, .36)
    b.done(sharp=35)


# ------------------------------------------------------------------ badge: a llama's head and neck out of three blades
def badge(b, p, n, s=1.0, up=(0, 1, 0)):
    z = Vector(n).normalized(); y = Vector(up) if abs(z.dot(Vector(up))) < .8 else Vector((0, 0, 1)); y = (y - z * y.dot(z)).normalized(); x = y.cross(z)
    M = frame(x, y, z, p) @ Matrix.Diagonal((s, s, s, 1))
    oval = [(.024 * math.cos(TAU * k / 28), .034 * math.sin(TAU * k / 28)) for k in range(28)]
    b.prism(oval, M, .0030, 'metal_bright', bevel=.0008, seg=1)
    b.prism([(x_ * .86, y_ * .90) for x_, y_ in oval], M @ T(0, 0, .0022), .0014, 'caliper', bevel=.0003, seg=1)
    for q in LLAMA:
        b.prism([((x_ - .5) * .040, (.5 - y_) * .052) for x_, y_ in q], M @ T(0, 0, .0030), .0016, 'metal_bright', bevel=.0003, seg=1)


# in a unit square, y down: neck as a blade, head as a wedge, two ears as points
LLAMA = [[(.30, 1.0), (.40, .36), (.60, .30), (.60, .52), (.52, 1.0)], [(.38, .34), (.56, .20), (.88, .30), (.90, .40), (.62, .47), (.42, .47)], [(.38, .20), (.36, .02), (.47, .17)], [(.49, .17), (.52, .0), (.58, .19)]]


def letters(b, txt, M, h, depth, mat, uv, track=1.06, bevel=.0012):
    """raised letters from the same plain typeface as the stickers (Fira Sans, open licence); M: centre, x to the reader's right, y up, z towards the reader"""
    f = bpy.data.fonts.load('/usr/share/fonts/TTF/FiraSans-ExtraBold.ttf', check_existing=True); c = bpy.data.curves.new('t', 'FONT'); c.body = txt; c.font = f; c.size = 1; c.space_character = track; c.resolution_u = 3
    ob = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.update(); w = [v.co for v in bpy.data.meshes.new_from_object(ob).vertices]; k = h / (max(p.y for p in w) - min(p.y for p in w)); c.extrude = depth / 2 / k; c.bevel_depth = bevel / k; c.bevel_resolution = 1
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); xs = [v.co.x for v in me.vertices]; ys = [v.co.y for v in me.vertices]; me.transform(M @ Matrix.Scale(k, 4) @ T(-(min(xs) + max(xs)) / 2, -(min(ys) + max(ys)) / 2, depth / 2 / k)); bpy.data.objects.remove(ob)
    me.materials.clear(); n = len(b.bm.faces); b.bm.from_mesh(me); b.adopt()
    for q in b.last: q.material_index = b.mi(mat); q.smooth = False
    b.pal(uv); return (max(xs) - min(xs)) * k


# ------------------------------------------------------------------ nose
def pane(node, fn, xs, zs, mat, uvs=22.0, want=(0, 1, 0)):
    node.grid([[fn(x, z) for x in xs] for z in zs], mat, uvfn=lambda co: ((co.x if abs(want[0]) < .5 else co.y) * uvs, co.z * uvs)); return face_to(node, want)


def louvre(b, o, wide, long, n, ax, mk='low', slat='trim', lift=.010):
    """a framed opening lying in the skin with raked slats. o: centre (x, y), ax: direction of 'long' in plan"""
    u = Vector((ax[0], ax[1])).normalized(); v = Vector((-u.y, u.x)); q = lambda a, c, h: top(o[0] + u.x * a + v.x * c, o[1] + u.y * a + v.y * c, h, mk)[0]
    pts = [q(x, y, .0018) for x, y in rrect(long, wide, .014, 3)]
    def fv():
        b.bm.faces.new([b.bm.verts.new(p) for p in pts])
    b._run(fv, 'underbody'); face_to(b, (0, 0, 1))
    b.bar(pts + pts[:2], .010, .007, 'trim')
    for k in range(n):
        a = long * ((k + .5) / n - .5) * .90; e = wide * .47
        b.bar([q(a, c, lift * (1 - .4 * abs(c / e) ** 3)) for c in (-e, -e * .5, 0, e * .5, e)], long / n * .74, .0036, slat, up=tuple(Vector((u.x * .55, u.y * .55, 1))))


def nose():
    b = MB('bumper_F'); bn = MB('bonnet'); bb = MB('body'); lm = MB('lamps'); lg = MB('lamps_glass')
    fy = lambda x, k: fl(D.F_Y[k](min(abs(x), .735)))
    fz = lambda x, z: fy(x, 2) + (fy(x, 3) - fy(x, 2)) * (z - .250) / .170            # the leaning face round the mouth
    # mouth: mesh, radiator with fins and tanks behind it, black tunnel, two uprights
    pane(b, lambda x, z: (x, fz(x, z) - .030, z), np.linspace(-.645, .645, 15), (.270, .34, .410), 'mesh', 24)
    for x0, x1, dy in ((-.40, .40, .085), (-.64, -.43, .10), (.43, .64, .10)):
        yy = min(fz(x0, .27), fz(x1, .27)) - dy + .03; b.quad([(x0, yy, .268), (x1, yy, .268), (x1, yy, .412), (x0, yy, .412)], 'metal_dark'); face_to(b, (0, 1, 0))
        for k in range(int((x1 - x0) / .016)): b.box((.0022, .012, .140), T(x0 + .008 + .016 * k, yy + .005, .340), 'metal_bright')
        for z in (.290, .322, .354, .386): b.box((x1 - x0, .008, .004), T((x0 + x1) / 2, yy + .008, z), 'metal_dark')
    pane(b, lambda x, z: (x, fz(x, .27) - .110, z), np.linspace(-.66, .66, 9), (.258, .418), 'underbody')
    for sx in (-1, 1):
        q = lambda z: Vector((sx * .415, fz(.415, z) - .012, z)); b.bar([q(.276), q(.402)], .020, .030, 'paint', up=(0, 1, 0))
    # chin: black tray under the lower lip, brake scoops in the corners, tow eye
    P0 = []
    for xx in np.linspace(-.70, .70, 31):
        y = fy(xx, 1); z = fl(D.F_Z[0](min(abs(xx), .735)))
        P0.append([(xx, y - .20, z - .012), (xx, y + .012, z - .018), (xx, y + .022, z - .012), (xx, y + .018, z - .004), (xx, y - .03, z + .002)])
    b.grid(P0, 'trim'); face_to(b, (0, .3, -1))
    b.lathe([(.022, -.007), (.029, -.003), (.029, .003), (.022, .007), (.0165, .003), (.0165, -.003), (.022, -.007)], T(.300, fy(.3, 1) + .018, .224) @ RY(math.pi / 2), 'caliper', segs=24)
    for sx in (-1, 1):                              # indicators: slim lenses in the corners of the bumper
        pts = []
        for y in (1.640, 1.585, 1.530):
            x = side_x(sx, y, .350) or .78; pts.append((sx * (x + .001), y, .350))
        b.bar(pts, .034, .010, 'trim', up=(sx, 0, 0)); b.bar([Vector(p) + Vector((sx * .004, 0, 0)) for p in pts], .024, .008, 'lamp_indicator', up=(sx, 0, 0))
    # ---- the pod on the nose: one fairing, four big round lamps
    hood = lambda x, y: top(x, y)[0].z
    YL = lambda x: 1.752 - .16 * x * x; R = .0775; XL = (-.264, -.088, .088, .264); zc = lambda x: hood(x, YL(x)) + R + .012
    hw = .264 + R + .018; rows = []
    prof = [(-1, 0), (-.992, .55), (-.955, .90), (-.88, 1.0), (-.6, 1.02), (-.3, 1.03), (0, 1.035), (.3, 1.03), (.6, 1.02), (.88, 1.0), (.955, .90), (.992, .55), (1, 0)]
    for v in np.linspace(0, 1, 15):
        row = []
        for u, k in prof:
            x = u * hw * (1 - .30 * v ** 1.6); y = YL(x) - .008 - .430 * v; h0 = hood(x, y) - .004; lift = 2 * R + .026; q = max(0, v - .10) / .90; h = lift * (1 - q * q * (3 - 2 * q))
            row.append((x, y, h0 + max(h * k, 0)))
        rows.append(row)
    lm.cur = 2; lm.grid(rows, 'paint'); face_to(lm, (0, 0, 1)); lm.cur = 1
    r0 = rows[0]
    lm.grid([[(x * .975, y - .014, hood(x, y) - .010) for x, y, z in r0], [(x * .975, y - .014, max(z - .010, hood(x, y) - .009)) for x, y, z in r0]], 'trim'); face_to(lm, (0, 1, 0))
    lm.bar([(x, y + .001, z + .0005) for x, y, z in r0[1:-1]], .012, .006, 'trim', up=(0, 0, 1))
    for i, x in enumerate(XL):
        head = i in (1, 2); c = Vector((x, YL(x) + .006, zc(x))); INFO['head' if head else 'drive'].append(tuple(c))
        M = T(c) @ align_z((x * .12, 1, -.02))
        lm.lathe([(R * .80, -.055), (R + .002, -.026), (R + .004, .012), (R + .001, .020), (R - .006, .0195), (R - .0075, .010)], M, 'metal_dark' if head else 'metal_bright', segs=44)
        lm.lathe([(R - .0065, .010), (R * .90, -.010), (R * .72, -.028), (R * .45, -.041), (.008, -.046)], M, 'lamp_reflector', segs=44)
        lm.lathe([(.0004, .004), (.0085, .003), (.0105, -.004), (.0105, -.040)], M, 'lamp_head' if head else 'lamp_drive', segs=16); face_to(lm, (0, 1, 0))
        lm.lathe([(.0165, -.006), (.0165, .006), (.0135, .0085), (.0004, .0090)], M, 'metal_bright', segs=20)
        if head:                                    # a cross of thin bars holds the cap
            for a in (0, 90, 180, 270): p, q = polar(.015, a), polar(R - .008, a); lm.bar([M @ Vector((p[0], p[1], .004)), M @ Vector((q[0], q[1], .011))], .0045, .0025, 'metal_dark', up=(0, 1, 0))
        else:                                       # one upright bar
            for a in (90, 270): p, q = polar(.015, a), polar(R - .008, a); lm.bar([M @ Vector((p[0], p[1], .004)), M @ Vector((q[0], q[1], .011))], .0085, .0025, 'metal_dark', up=(0, 1, 0))
        lg.lathe([(R - .0070, .0150), (R * .8, .0195), (R * .5, .0232), (R * .2, .0248), (.0004, .0252)], M, 'lamp_glass', segs=44)
        b2 = Vector((x, YL(x) - .020, hood(x, YL(x)) + .004)); lm.cyl(.007, .007, .03, T(b2), 'metal_dark', segs=8)
    # badge on the knife edge, lid pins, radiator outlets, cooling slots over the wheels
    p, n = top(0, 1.862, .0005); badge(bn, p, n, .95)
    for sx in (-1, 1):
        p, n = top(sx * .520, 1.705, .001); Mb = T(p) @ align_z(n)
        bn.lathe([(.019, 0), (.019, .002), (.015, .004), (.0004, .004)], Mb, 'metal_bright', segs=20); bn.cyl(.0038, .0038, .018, Mb @ T(0, 0, .009), 'metal_bright', segs=8)
        bn.tube([Mb @ Vector((-.020, 0, .013)), Mb @ Vector((.024, .004, .013))], .0016, 'metal_dark', segs=5)
        louvre(bn, (sx * .205, .965), .270, .200, 6, (-sx * .10, 1), slat='paint', lift=.016)
        for k in range(3):                          # three short slots per wing, slanted like knife cuts
            yk = 1.135 - .070 * k; q = [top(sx * (.668 + .086 * t), yk - .030 * t, .0030)[0] for t in (0, .33, .66, 1)]
            bb.bar(q, .030, .0040, 'underbody'); bb.cur = 0; bb.bar([a + Vector((0, .013, .0045)) for a in q], .012, .0042, 'paint', up=(0, .7, 1)); bb.cur = 1
    b.done(sharp=30); bb.done(sharp=35); lm.done(sharp=32); lg.done(sharp=60); bn.done(sharp=35)


# ------------------------------------------------------------------ intakes ahead of the rear wheels
def intakes():
    b = MB('body')
    for sx in (-1, 1):
        def ip(y, z, back):
            x = side_x(sx, y, z) or .83; return (sx * (x - back), y, z)
        ys = np.linspace(-.575, -.712, 5); zs = np.linspace(.540, .760, 6)
        pane(b, lambda y, z: ip(y, z, .030), ys, zs, 'mesh', 26, (sx, 0, 0)); pane(b, lambda y, z: ip(y, z, .075), ys, zs, 'underbody', 26, (sx, 0, 0))
        b.cur = 0
        for z in (.605, .672):
            b.bar([ip(-.594 - .20 * (z - .55), z + .006, .010), ip(-.690, z - .010, .006)], .022, .0065, 'paint', up=(0, 0, 1))
        b.cur = 1
        # filler cap low on the right fin, a vent slot on the left one
        if sx > 0:
            q, n = side_pt(sx, -.850, .915, 'gh'); n = n if n.x > 0 else -n; M = T(q) @ align_z(n)
            b.lathe([(.043, -.004), (.043, .004), (.040, .0070), (.036, .0070), (.034, .0040)], M, 'metal_bright', segs=36); b.lathe([(.034, .0040), (.034, .0100), (.031, .0125), (.0004, .0135)], M, 'metal_bright', segs=36)
            b.box((.010, .058, .007), M @ T(0, 0, .015), 'metal_dark', bevel=.002)
            for k in range(6): p = polar(.0385, 60 * k + 20); b.hexnut(.0028, .0022, M @ T(p[0], p[1], .0068), 'metal_dark')
    b.done(sharp=35)


# ------------------------------------------------------------------ engine bay, slats
def engine():
    b = MB('body'); zr = lambda x, y: fl(D.roof_z(x, y))
    for sx in (-1, 1):
        b.grid([[(sx * .425, y, z) for y in (-.66, -1.0, -1.35, -1.66)] for z in (.22, .5, .730)], 'metal_dark'); face_to(b, (-sx, 0, 0))
        b.grid([[(sx * .425, y, .730), (sx * .455, y, zr(.44, y) - .030)] for y in np.linspace(-.60, -1.62, 9)], 'trim'); face_to(b, (-sx, 0, 0))
    b.grid([[(x, -.655, z) for x in (-.46, 0, .46)] for z in (.22, .6, .84)], 'metal_bright'); face_to(b, (0, -1, 0))
    b.grid([[(x, -1.62, z) for x in (-.46, 0, .46)] for z in (.30, .6, .772)], 'metal_dark'); face_to(b, (0, 1, 0))
    b.quad([(-.45, -1.62, .24), (.45, -1.62, .24), (.45, -.655, .24), (-.45, -.655, .24)], 'underbody'); face_to(b, (0, 0, 1))
    # block across the car, two banks of three, red cam covers, six trumpets
    yc = -1.02; b.box((.50, .30, .36), T(0, yc, .50), 'metal_dark', bevel=.02)
    for s2 in (-1, 1):
        Mh = T(0, yc + s2 * .150, .735) @ RX(-s2 * math.radians(32))
        b.box((.44, .150, .12), Mh @ T(0, 0, -.06), 'metal_bright', bevel=.012)
        b.prism(rrect(.46, .125, .03, 4), Mh, .044, 'caliper', bevel=.010)
        for k in range(5): b.box((.40, .0045, .006), Mh @ T(0, -.040 + .020 * k, .046), 'metal_bright', bevel=.001, seg=1)
        for k in range(3):
            x = -.145 + .145 * k; b.cyl(.016, .014, .014, Mh @ T(x, 0, .050), 'trim', segs=16)
            b.tube([Mh @ Vector((x, 0, .056)), Mh @ Vector((x + .01, -s2 * .02, .085)), Mh @ Vector((x + .05, -s2 * .09, .060))], .0052, 'trim', segs=6)
            for dx in (-.052, .052): b.hexnut(.0055, .006, Mh @ T(x + dx, s2 * .050, .042), 'metal_bright')
        for k in range(3):                          # headers
            x = -.145 + .145 * k; b.tube([(x, yc + s2 * .245, .66), (x, yc + s2 * .300, .63), (x * .9, yc + s2 * .305, .52), (x * .6, yc + s2 * .26 - .05, .42)], .019, 'metal_bright', segs=10)
    b.box((.42, .130, .050), T(0, yc, .775), 'metal_dark', bevel=.012)
    for s2 in (-1, 1):
        for k in range(3):
            x = -.145 + .145 * k; M = T(x, yc + s2 * .040, .800) @ RX(-s2 * .10)
            b.lathe([(.030, -.01), (.028, .030), (.030, .052), (.037, .064), (.0405, .066), (.0405, .068), (.036, .068), (.027, .054), (.024, .02), (.0004, .012)], M, 'metal_bright', segs=22)
    b.tube([(-.30, yc - .02, .80), (.30, yc - .02, .80)], .006, 'metal_dark', segs=8)
    # cross brace, water pipe, catch tank, gearbox, silencer
    for sx in (-1, 1):
        b.tube([(sx * .415, -.70, .845), (sx * .05, -1.42, .762)], .012, 'caliper', segs=10); b.tube([(sx * .415, -1.56, .725), (sx * .05, -1.42, .762)], .012, 'caliper', segs=10)
    b.cyl(.036, .036, .02, T(0, -1.42, .762), 'caliper', segs=20)
    b.tube([(.36, -.70, .70), (.37, -1.0, .74), (.35, -1.40, .67)], .016, 'metal_bright', segs=10); b.cyl(.050, .050, .17, T(-.355, -1.33, .69), 'metal_bright', segs=22); b.cyl(.020, .020, .02, T(-.355, -1.33, .785), 'trim', segs=16)
    b.box((.34, .26, .26), T(0, -1.33, .46), 'metal_dark', bevel=.03); b.cyl(.085, .085, .56, T(0, -1.52, .60) @ Z2X, 'metal_bright', segs=28)
    # rear window: a sheet of black behind the hoop, louvred top edge
    b.grid([[(x, -.630 - .02 * (1 - (x / .43) ** 2), min(z, zr(x, -.64) - .022)) for x in np.linspace(-.445, .445, 7)] for z in (.80, .95, 1.055)], 'trim'); face_to(b, (0, -1, 0))
    b.done(sharp=33)
    # the slats: level blades like stairs between the fins, on two rails
    q = MB('bootlid'); ys = np.linspace(-.685, -1.505, 9)
    for i, y in enumerate(ys):
        pts = [Vector((x, y + .020 * (abs(x) / .42) ** 2, zr(x, y - .045) - .004 + .0022)) for x in np.linspace(-.422, .422, 9)]
        q.bar(pts, .092, .0075, 'trim', up=(0, .055, 1), ch=.3)
        q.bar([p + Vector((0, -.043, -.007)) for p in pts], .007, .018, 'trim', up=(0, 0, 1))
    for x in (-.300, 0, .300):
        q.bar([(x, y, zr(x, y) - .024) for y in np.linspace(-.640, -1.552, 9)], .014, .012, 'metal_dark')
    for sx in (-1, 1):                               # rubber catches on the fins
        for y in (-.70, -1.50):
            p, n = top(sx * .485, y, .001, 'gh'); q.lathe([(.013, 0), (.013, .003), (.009, .005), (.0004, .005)], T(p) @ align_z(n), 'metal_bright', segs=18)
    q.done(sharp=32)


# ------------------------------------------------------------------ tail
def lamp_round(lm, lg, M, R, mats, cover=True):
    """a round lamp with a chromed cup: rings of cut lens, mats from the outside in"""
    lm.lathe([(R + .006, -.030), (R + .008, .006), (R + .0045, .0125), (R - .001, .0125), (R - .003, .004)], M, 'metal_bright', segs=48)
    lm.lathe([(R - .002, .003), (R * .6, -.016), (.0004, -.018)], M, 'lamp_reflector', segs=36)
    n = len(mats); r0 = R - .003
    for i, m in enumerate(mats):
        r1 = r0 - (R - .003) / n * (1 if i < n - 1 else 99); r1 = max(r1, .0004); seg = max(2, int((r0 - r1) / .0062)); P = []
        for k in range(seg + 1):
            r = r0 + (r1 - r0) * k / seg; h = .0085 + .0035 * (1 - (r / R) ** 2) + (.0022 if k % 2 else 0); P.append((r, h))
        lm.lathe([(r0, .001)] + P, M, m, segs=48)
        if i: lm.lathe([(r0 + .0018, .0075), (r0 + .0015, .0145), (r0 - .0015, .0145), (r0 - .0018, .0075)], M, 'metal_dark', segs=40)
        r0 = r1
    if cover: lg.lathe([(R - .0015, .0135), (R * .8, .0165), (R * .4, .0190), (.0004, .0198)], M, 'lamp_glass', segs=40)


def tail():
    b = MB('body'); lm = MB('lamps'); lg = MB('lamps_glass'); br = MB('bumper_R')
    yb = lambda x, z=.67: (rear_pt(x, z)[0] or Vector((x, -1.75, z))).y
    pane(b, lambda x, z: (x, yb(x, z) - .008, z), np.linspace(-.365, .365, 9), (.574, .67, .766), 'mesh', 15, (0, -1, 0))
    fr = [(x, z) for x, z in ((-.372, .570), (.372, .570), (.372, .770), (-.372, .770), (-.372, .570))]; b.bar([(x, yb(x, z) - .009, z) for x, z in fr], .010, .008, 'trim', up=(0, -1, 0))
    for sx in (-1, 1):
        at = lambda x, z: T(sx * x, yb(sx * x, z) - .006, z) @ align_z((0, -1, .02))
        lamp_round(lm, lg, at(.640, .664), .0860, ('lamp_tail', 'lamp_brake', 'lamp_tail')); p = at(.640, .664).translation; INFO['brake'].append((p.x, p.y - .01, p.z))
        lamp_round(lm, lg, at(.470, .7105), .0390, ('lamp_indicator',)); lamp_round(lm, lg, at(.470, .6175), .0390, ('lamp_reverse',))
    # the name in big raised letters where the plate would be, the plate itself low on the left with its little lamp
    y0 = yb(0) - .006; letters(b, 'LAMA', Mrear((0, y0, .662)), .118, .014, 'plate', (.5, .97))
    xp, zp = -.555, .448; c0 = [rear_pt(xp + dx, zp)[0] for dx in (-.12, .12)]; ax = (c0[1] - c0[0]).normalized(); M = frame(ax, Vector((0, 0, 1)), ax.cross(Vector((0, 0, 1))), (c0[0] + c0[1]) / 2 + Vector((0, -.016, 0)))
    br.prism(rrect(.330, .088, .010, 3), M, .007, 'trim', bevel=.002); br.quad([M @ Vector(p) for p in ((-.157, -.0385, .0078), (.157, -.0385, .0078), (.157, .0385, .0078), (-.157, .0385, .0078))], 'plate', uvs=[(0, 0), (1, 0), (1, .5), (0, .5)])
    for sx in (-1, 1): br.bar([M @ Vector((sx * .11, 0, -.016)), M @ Vector((sx * .11, 0, .002))], .026, .018, 'trim')
    br.prism(rrect(.090, .014, .005, 3), M @ T(0, .054, -.010), .020, 'metal_bright', bevel=.003)
    # centre brake light under the ducktail
    lm.bar([(x, yb(x, .770) - .010, .766) for x in (-.13, -.06, 0, .06, .13)], .014, .010, 'lamp_brake', up=(0, -1, 0))
    # exhausts: two round pipes in the cut-out, black box behind
    br.grid([[(x, -1.690, z) for x in (-.27, 0, .27)] for z in (.30, .40, .51)], 'underbody'); face_to(br, (0, -1, 0))
    for sx in (-1, 1):
        c = Vector((sx * .072, -1.835, .404)); INFO['exhaust'].append((c.x, c.y - .02, c.z)); R = .044; M = T(c) @ align_z((0, -1, .03))
        br.lathe([(R * .93, -.150), (R, -.140), (R, .012), (R * .99, .016), (R * .92, .016), (R * .89, .010), (R * .88, -.02)], M, 'metal_bright', segs=32); br.lathe([(R * .88, -.02), (R * .84, -.12), (.0004, -.12)], M, 'underbody', segs=24)
        br.bar([(sx * .190, -1.700, .430), (sx * .190, -1.790, .400)], .040, .006, 'metal_dark', up=(1, 0, 0))
    # black valance with four fins, tow eye, rain lamp
    P = [[(x, y, z) for x in np.linspace(-.44, .44, 9)] for y, z in ((-1.52, .262), (-1.62, .300), (-1.695, .334), (-1.700, .352))]
    br.grid(P, 'trim'); face_to(br, (0, -.4, -1))
    for x in (-.42, -.29, .29, .42):
        br.prism([(-1.52, .262), (-1.690, .280), (-1.716, .312), (-1.704, .345), (-1.62, .312), (-1.52, .275)], frame(Vector((0, 1, 0)), Vector((0, 0, 1)), Vector((1, 0, 0)), (x - .004, 0, 0)), .008, 'trim', bevel=.002, seg=1)
    br.lathe([(.022, -.007), (.029, -.003), (.029, .003), (.022, .007), (.0165, .003), (.0165, -.003), (.022, -.007)], T(-.312, -1.806, .392) @ RY(math.pi / 2), 'caliper', segs=24)
    br.prism(rrect(.085, .046, .010, 3), Mrear((.330, -1.775, .392)), .030, 'trim', bevel=.003); br.prism(rrect(.073, .034, .007, 3), Mrear((.330, -1.8045, .392)), .003, 'lamp_tail', bevel=.001)
    b.done(sharp=33); lm.done(sharp=30); lg.done(sharp=50); br.done(sharp=30)


# ------------------------------------------------------------------ hoop, aerials, mirrors, wiper, small parts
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
    """the hoop on the rear edge of the roof: a thin blade whose ends bend down to the roof in one curve"""
    b = MB('wing'); y0 = -.455; HW = .468; H = .050; NODE_ORIGIN['wing'] = Vector((0, y0, fl(D.roof_z(0, y0))))
    path = []                                        # x, height above the roof, lean of the section
    for k in range(25):
        a = math.pi * k / 24; ca, sa = math.cos(a), math.sin(a); e = .22; path.append((HW * math.copysign(abs(ca) ** e, ca), H * abs(sa) ** .55, 0))
    P = []
    for i, (x, h, _) in enumerate(path):
        P.append(Vector((x, y0 - .030 - .040 * (1 - (x / HW) ** 2) * 0 , fl(D.roof_z(x, y0 - .03)) - .003 + h)))
    b.cur = 4; secs = []
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]); d.y = 0; d.normalize(); n = Vector((-d.z, 0, d.x)); n = n if n.dot(p - Vector((0, p.y, .6))) > 0 else -n
        s = foil(0, .118, 0, 0, math.radians(5), th=.115, camb=.02); secs.append([p + Vector((0, y + .050, 0)) + n * z for _, y, z in s])
    loft_closed(b, secs, 'paint'); b.cur = 1
    for sx in (-1, 1):
        for dy in (.030, -.045):
            q, n = top(sx * (HW - .028), y0 - .03 + dy, .0005, 'gh'); b.hexnut(.0052, .0045, T(q) @ align_z(n), 'metal_bright')
    b.done(sharp=40)


def roof_bits():
    b = MB('body'); G = lambda x, y, o=0.0: top(x, y, o, 'gh')[0]
    for x, ln, y in ((-.24, .34, -.20), (.24, .22, -.26)):
        p = G(x, y); b.lathe([(.017, 0), (.015, .009), (.008, .017), (.0035, .024)], T(p), 'trim', segs=16)
        b.tube([p + Vector((0, 0, .02)), p + Vector((0, -.10 * ln, ln * .5)), p + Vector((0, -.32 * ln, ln))], .0021, 'metal_dark', segs=5, scale=[1.3, 1.0, .6])
    # a small flap that lets air into the cabin
    yv = .02; pts = [G(x, yv + y, .0015) for x, y in rrect(.150, .100, .014, 3)]; b.bar(pts + pts[:2], .0045, .003, 'trim')
    b.bar([G(x, yv + .044, .010) for x in (-.060, 0, .060)], .020, .004, 'trim', up=(0, .5, 1))
    b.done(sharp=28)


def mirrors():
    for tag, sx in (('L', -1), ('R', 1)):
        b = MB('mirror_' + tag)
        y0 = .330; z0 = .752; x0 = side_x(sx, y0, .74) or .77; r = Vector((sx * (x0 - .020), y0, z0)); p, n = top(sx * .742, y0, 0); root = p; NODE_ORIGIN['mirror_' + tag] = root
        head = Vector((sx * .846, .300, .846))
        b.tube([root - n * .006, root.lerp(head, .5) + Vector((sx * .006, .004, .006)), head + Vector((-sx * .012, .012, -.030))], .0150, 'trim', segs=12, scale=[1.45, .95, 1.05], squash=(.62, 1.45))
        b.lathe([(.026, -.004), (.026, .002), (.020, .006), (.012, .008)], T(root) @ align_z(n), 'trim', segs=22)
        # a bullet: rounded box section in front, drawn out to the nose
        secs = []; S = lambda k, dz=0: [(a * k, z * k + dz) for a, z in rrect(.150, .092, .034, 4)]
        for y, k in ((-.034, .985), (-.030, 1.0), (-.010, 1.0), (.018, .93), (.044, .76), (.062, .52), (.070, .26)):
            secs.append([(head.x + a, head.y + y - abs(a) * .10 * max(0, min(1, (y + .030) / .040)), head.z + z) for a, z in S(k)])
        b.cur = 6; loft_closed(b, secs, 'paint'); b.cur = 1
        M = frame(Vector((1, 0, 0)), Vector((0, 0, 1)), Vector((0, -1, 0)), head + Vector((0, -.0360, 0)))
        lip = [M @ Vector((a, z, 0)) for a, z in rrect(.147, .089, .033, 4)]; b.tube(lip + lip[:1], .0035, 'trim', segs=6, caps=False)
        b.prism(rrect(.142, .084, .031, 4), M @ T(0, 0, -.0010), .0016, 'mirror', bevel=.0004, seg=1)
        b.done(sharp=30)


def wiper():
    """one big blade, parked along the foot of the screen towards the passenger"""
    b = MB('wiper_L'); G = lambda x, y, o: top(x, y, o, 'gh')
    fy = body.foot_y; piv, n = G(-.050, fy(.05) - .045, .003); NODE_ORIGIN['wiper_L'] = piv
    b.lathe([(.017, -.006), (.016, .010), (.010, .016), (.0004, .017)], T(piv) @ align_z(n), 'trim', segs=18)
    e0 = G(-.505, fy(.505) - .040, .006)[0]; e1 = G(.030, fy(.03) - .085, .006)[0]; c = e0.lerp(e1, .42); nn = G(c.x, c.y, 0)[1]
    lift = 0.0
    for t in np.linspace(0, 1, 21):                   # the blade is straight, the glass is not: it stands off by what the glass needs
        p = e0.lerp(e1, t); g = G(p.x, p.y, 0)[0]; lift = max(lift, (g - p).dot(nn) + .004)
    pts = [e0.lerp(e1, t) + nn * lift for t in (0, .25, .5, .75, 1)]; c = c + nn * lift
    b.bar(pts, .0050, .011, 'trim', up=tuple(nn)); b.bar([p + nn * .0075 for p in pts], .0095, .003, 'trim', up=tuple(nn))
    b.bar([piv + n * .013, (piv + n * .024).lerp(c + nn * .018, .45) + nn * .006, c + nn * .012], .015, .006, 'trim', up=tuple(n), scale=[1.15, 1, .6])
    b.done(sharp=40)


def footrubber():
    """rubber strip along the foot of the glass: where the visor meets the lid and, on the doors, the shoulder"""
    F = [p for p in masters.FOOT if p[0] >= 0 and p[1] > -.62]; F.sort(key=lambda p: -p[1]); k = next(i for i, p in enumerate(F) if body.visor(Vector((p[0], p[1], fl(D.topz(p[0], p[1])))))[0] > body.ap())
    def strip(node, pts, mirror):
        b = MB(node)
        for sx in mirror:
            P = [Vector((sx * x, y, max(fl(D.topz(x, y)), top(sx * x, y, 0, 'low')[0].z) + .0005)) for x, y in pts]; b.tube(P, .0068, 'trim', segs=8)
        b.done(sharp=60)
    strip('body', F[:k + 1], (-1, 1)); G = F[k + 1:]
    if len(G) > 2: strip('door_FL', G, (-1,)); strip('door_FR', G, (1,))


def small():
    for tag, sx in (('FL', -1), ('FR', 1)):
        b = MB('door_' + tag); y, z = -.400, .668; x = side_x(sx, y, z); q, n = side_pt(sx, y, z); n = n if n.x * sx > 0 else -n
        M = frame(Vector((0, 1, 0)), n.cross(Vector((0, 1, 0))).normalized() * (1 if sx > 0 else 1), n, q)          # handle: a thumb-sized slot with a flap
        b.prism(rrect(.105, .032, .0155, 5), M @ T(0, 0, -.003), .0042, 'trim', bevel=.001); b.prism(rrect(.062, .018, .0085, 5), M @ T(.012, 0, .0005), .0040, 'metal_bright', bevel=.0012)
        b.cyl(.0065, .0065, .003, M @ T(-.038, 0, .0015), 'metal_bright', segs=14)
        b.done(sharp=40)
    for tag, (sx, sy) in WHEELS.items():
        b = MB('flap_' + tag); y = sy * YW - (.400 if sy > 0 else .405); w = .215; xx = (.715 if sy > 0 else .735)
        tp = Vector((sx * xx, y, .325 if sy > 0 else .318)); NODE_ORIGIN['flap_' + tag] = tp
        h = .200 if sy > 0 else .128; b.box((w, .006, h), T(tp + Vector((0, -.010, -h / 2))) @ RX(-.08), 'flap', bevel=.0018); b.planar((0, 0, 1, 1), 'y', flip=False)
        b.box((w, .011, .020), T(tp), 'metal_dark')
        for dx in (-.085, 0, .085): b.hexnut(.0055, .005, T(tp + Vector((dx, -.0055, 0))) @ RX(math.pi / 2), 'metal_bright')
        b.done(sharp=45)


def build_all():
    for tag in WHEELS:
        wheel(tag)
    arches(); underbody(); nose(); intakes(); engine(); tail(); wing(); roof_bits(); mirrors(); wiper(); footrubber(); small()
