"""Exterior detail parts: running gear, lamps, grilles, vents, mirrors, wipers, flaps."""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix
import design as D
import body, aero, layout
from builder import *
from common import sstep

fl = float
XW, YW, ZW = D.XW, D.YW, D.ZW
WHEELS = {'FL': (-1, 1), 'FR': (1, 1), 'RL': (-1, -1), 'RR': (1, -1)}
NODE_ORIGIN = {}
LAMP_POS = {'head': [], 'drive': [], 'brake': [], 'exhaust': []}          # Blender axes, for car.json


def suspension():
    b = MB('underbody')
    for tag, (sx, sy) in WHEELS.items():
        c = Vector((sx * XW, sy * YW, ZW))
        top = Vector((sx * 0.505, sy * YW - 0.02 * sy, 0.70 if sy > 0 else 0.76))
        bot = c + Vector((-sx * 0.165, 0, 0.09))
        ax = (top - bot).normalized()
        b.tube([bot, bot + ax * 0.22], 0.028, 'metal_bright', segs=14)
        b.tube([bot + ax * 0.22, top], 0.012, 'metal_dark', segs=8)
        # coil spring
        Ma = T(bot + ax * 0.19) @ align_z(ax)
        pts = [Ma @ Vector((0.050 * math.cos(t), 0.050 * math.sin(t), 0.20 * t / (2 * math.pi * 6)))
               for t in np.linspace(0, 2 * math.pi * 6, 72)]
        b.tube(pts, 0.0068, 'caliper', segs=6)
        b.cyl(0.057, 0.057, 0.012, T(bot + ax * 0.185) @ align_z(ax), 'metal_dark', segs=20)
        # arms, driveshaft, track rod
        hub = c + Vector((-sx * 0.09, 0, -0.105))
        for dy in (-0.16, 0.14):
            b.tube([hub, Vector((sx * 0.27, sy * YW + dy, 0.235))], 0.016, 'metal_dark', segs=8)
        b.tube([c + Vector((-sx * 0.06, 0, 0)), Vector((sx * 0.16, sy * YW, ZW + 0.01))], 0.017, 'metal_dark', segs=10)
        b.tube([c + Vector((-sx * 0.09, -0.11 * sy, 0.0)), Vector((sx * 0.22, sy * YW - 0.13 * sy, ZW + 0.0))], 0.009, 'metal_bright', segs=6)
        b.sphere(0.075, T(Vector((sx * 0.02 * 0, sy * YW, ZW + 0.02))), 'metal_dark', u=14, v=8, scale=(1.6, 1.0, 1.0))
        # wheel well liner
        R = D.RA + 0.02
        P = []
        xo = 0.90
        for a in np.linspace(math.radians(-25), math.radians(205), 26):
            yy = sy * YW + R * math.cos(a); zz = ZW + R * math.sin(a)
            sp, _ = side_pt(sx, yy, zz)
            if sp is not None:
                xo = abs(sp.x) - 0.012          # the liner stops just inside the body skin
            P.append([(sx * xx, yy, zz) for xx in (0.46, 0.66, min(0.82, xo - 0.04), xo)])
        b.grid(P, 'underbody').orient_last(lambda q, c=c: Vector((0, c.y - q.y, c.z - q.z)))
        P = [[(sx * 0.46, sy * YW + yy, zz) for yy in (-R, 0, R)] for zz in (0.18, 0.5, ZW + R)]
        b.grid(P, 'underbody').orient_last(lambda q, sx=sx: Vector((sx, 0, 0)))
    # floor, sump guard, exhaust
    for ys, w in (((-1.84, -1.53), 0.74), ((-1.53, -1.11, -0.69), 0.455), ((-0.69, 0.0, 0.69), 0.74), ((0.69, 0.80), 0.455)):      # narrow between the wheels
        P = [[(xx, yy, 0.205) for xx in (-w, 0, w)] for yy in ys]; b.grid(P, 'underbody').orient_last(lambda q: Vector((0, 0, -1)))
    P = [[(xx, yy, 0.176 + 0.022 * fl(sstep(1.70, 1.90, yy))) for xx in (-0.44, -0.22, 0, 0.22, 0.44)]
         for yy in np.linspace(0.76, 1.90, 9)]
    b.grid(P, 'metal_bright').orient_last(lambda q: Vector((0, 0, -1)))
    for xx in (-0.41, -0.2, 0, 0.2, 0.41):
        for yy in (0.86, 1.68):
            b.cyl(0.011, 0.011, 0.006, T((xx, yy, 0.174)), 'metal_dark', segs=6)
    b.tube([(0.20, 0.6, 0.20), (0.22, -0.5, 0.19), (0.36, -1.10, 0.23), (0.500, -1.50, 0.232), (0.500, -1.80, 0.243)], 0.034, 'metal_dark', segs=10)
    b.tube([(0.445, -1.34, 0.226), (0.495, -1.72, 0.234)], 0.075, 'metal_dark', segs=14, squash=(0.8, 1.3))
    Mt = T((0.500, -2.030, 0.243)) @ RX(math.pi / 2 - 0.05)                          # one fat pipe
    b.lathe([(0.044, -0.24), (0.0485, -0.22), (0.0485, 0.0), (0.0460, 0.003), (0.0430, 0.0)], Mt, 'metal_bright', segs=28)
    b.lathe([(0.0430, 0.0), (0.0430, -0.14), (0.001, -0.14)], Mt, 'underbody', segs=24)
    LAMP_POS['exhaust'].append((0.500, -2.03, 0.243))
    b.done(sharp=40)


# ------------------------------------------------------------------ lamps
def lamps():
    """Four square lamps in a row, each a round bowl in a dark square, an amber block at each end; a wide low panel behind."""
    b = MB('lamps'); g = MB('lamps_glass')
    zc = (body.LZ0 + body.LZ1) / 2; H = body.LZ1 - body.LZ0
    for sx in (1, -1):
        for k, (x0, x1) in enumerate(body.LX):
            x0i, x1i = x0 + 0.003, x1 - 0.003; xc = sx * (x0 + x1) / 2; p, n = front_pt(xc, zc)
            if k == 2:                                        # indicator: ribbed amber, close behind the glass
                P = []; m = 26
                for z in np.linspace(body.LZ0 + 0.003, body.LZ1 - 0.003, 5):
                    row = []
                    for i in range(m + 1):
                        x = sx * (x0i + (x1i - x0i) * i / m); q, _ = front_pt(x, z); row.append((x, q.y - 0.017 - (0.0035 if i % 2 else 0.0), z))
                    P.append(row)
                b.grid(P, 'lamp_indicator').orient_last(lambda c: Vector((0, 1, 0)))
                continue
            kind = 'lamp_drive' if k == 0 else 'lamp_head'; y0 = p.y - 0.020
            LAMP_POS['drive' if k == 0 else 'head'].append((xc, y0, zc))
            R = 0.0535; M = T((xc, y0, zc)) @ Z2Y
            # dark square face with a round hole
            nseg = 48; outer = []
            hw, hh, cr = (x1i - x0i) / 2, H / 2 - 0.003, 0.018
            for i in range(nseg):
                a = 2 * math.pi * i / nseg; c, s = math.cos(a), math.sin(a); t = min(hw / max(abs(c), 1e-6), hh / max(abs(s), 1e-6)); outer.append((c * t, s * t))
            ring = lambda f: [(xc + x, y0 + f, zc + z) for x, z in outer]
            b.grid([ring(-0.004) + ring(-0.004)[:1], [(xc + (R + 0.0085) * math.cos(2 * math.pi * i / nseg), y0 - 0.001, zc + (R + 0.0085) * math.sin(2 * math.pi * i / nseg)) for i in range(nseg + 1)]], 'trim').orient_last(lambda c: Vector((0, 1, 0)))
            b.lathe([(R + 0.0095, -0.004), (R + 0.0095, 0.0035), (R + 0.0070, 0.0060), (R + 0.0025, 0.0050), (R, 0.0)], M, 'metal_bright', segs=48)
            b.lathe([(R, 0.0), (R * 0.95, -0.014), (R * 0.80, -0.030), (R * 0.55, -0.043), (R * 0.25, -0.050), (0.004, -0.052)], M, 'lamp_reflector', segs=48).flip_last()
            b.cyl(0.0085, 0.0070, 0.030, M @ T(0, 0, -0.034), kind, segs=14)
            b.lathe([(0.0150, -0.018), (0.0150, -0.010), (0.0120, -0.006), (0.0004, -0.005)], M, 'metal_bright' if k == 0 else kind, segs=20)
            for q in range(3): b.box((R - 0.013, 0.0022, 0.0040), M @ RZ(math.pi / 2 + 2 * math.pi * q / 3) @ T((R + 0.013) / 2, 0, -0.010), 'metal_dark')
            b.box((x1 - x0 + 0.004, 0.004, H + 0.004), T((xc, y0 - 0.058, zc)), 'trim')
        # tail: ribbed colours in a dark tray, clear smooth lens in front
        for x0, x1, mat, vert in ((0.2035, 0.258, 'lamp_reverse', False), (0.266, 0.372, 'lamp_brake', True), (0.380, 0.508, 'lamp_tail', True), (0.516, 0.585, 'lamp_indicator', False)):
            chamber(b, sx, x0, x1, 0.661, 0.747, mat, vert)
        p, _ = rear_pt(sx * 0.319, 0.704); LAMP_POS['brake'].append((sx * 0.319, p.y, 0.704))
        P = [[(sx * x, rear_pt(sx * x, z)[0].y + 0.026, z) for x in np.linspace(0.194, 0.594, 9)] for z in (0.652, 0.756)]
        b.grid(P, 'trim').orient_last(lambda c: Vector((0, -1, 0)))
    b.done(sharp=40); g.bm.free()
    for me in body.PARTS.get('lamps', []):                    # the returns round the lenses are seen from inside the lamp
        if me.name.startswith('lampglass'):
            bm = bmesh.new(); bm.from_mesh(me); cnl = bm.verts.layers.float_vector.get('cn')
            for f in bm.faces: f.normal_flip()
            if cnl:
                for v in bm.verts: v[cnl] = -Vector(v[cnl])
            bm.to_mesh(me); bm.free()


def chamber(b, sx, x0, x1, z0, z1, mat, vertical, depth=0.012, pitch=0.012, amp=0.002):
    """One lamp chamber: a softly ribbed panel following the tail surface, set back behind the lens."""
    if vertical: cols = max(2, int(round((x1 - x0) / (pitch / 2)))); rows = 4
    else: cols = max(3, int(round((x1 - x0) / 0.012))); rows = max(2, int(round((z1 - z0) / (pitch / 2))))
    P = []
    for j in range(rows + 1):
        z = z0 + (z1 - z0) * j / rows; row = []
        for i in range(cols + 1):
            p, n = rear_pt(sx * (x0 + (x1 - x0) * i / cols), z); n = -n if n.y > 0 else n; k = i if vertical else j; row.append(p - n * (depth + (amp if k % 2 else -amp)))
        P.append(row)
    b.grid(P, mat).orient_last(lambda c: Vector((sx * 0.4, -1.0, 0.0)))


# ------------------------------------------------------------------ grilles, mouths, vents
def goat(b, M, size, mat='metal_bright'):
    """the maker's badge in relief: a billy goat in profile, looking along local +X. Local Z faces the viewer."""
    k = size
    for pts, w0, w1 in layout.GOAT_HORNS:
        n = len(pts); L, R_, U = [], [], []
        for i, (x, y) in enumerate(pts):
            a = pts[max(i - 1, 0)]; c = pts[min(i + 1, n - 1)]; tx, ty = c[0] - a[0], c[1] - a[1]; l = math.hypot(tx, ty) or 1; w = (w0 + (w1 - w0) * (i / (n - 1)) ** 1.3) / 2
            L.append(M @ Vector(((x - ty / l * w) * k, (y + tx / l * w) * k, 0.0010))); R_.append(M @ Vector(((x + ty / l * w) * k, (y - tx / l * w) * k, 0.0010))); U.append(M @ Vector((x * k, y * k, 0.0010 + 0.055 * k * (0.3 + 0.7 * w / (w0 / 2)))))
        up = (M.to_3x3() @ Vector((0, 0, 1))).normalized()
        b.grid([L, U, R_], mat).orient_last(lambda c: up)
    P = [M @ Vector((x * k, y * k, 0.0010)) for x, y in layout.GOAT_HEAD]; c = M @ Vector((0.20 * k, -0.14 * k, 0.06 * k)); up = (M.to_3x3() @ Vector((0, 0, 1))).normalized()
    def fn():
        vs = [b.bm.verts.new(p) for p in P]; m = b.bm.verts.new(c)
        for i in range(len(vs)): b.bm.faces.new([vs[i], vs[(i + 1) % len(vs)], m])
    b._run(fn, mat); b.orient_last(lambda q: up)


def nose():
    b = MB('bumper_F'); bb = MB('body')
    def strip(node, x0, x1, z0, z1, back, mat, nx=8, nz=2, uvs=40.0, sx=1):
        P = [[(sx * x, front_pt(sx * x, min(max(z, 0.215), 0.725))[0].y - back, z) for x in np.linspace(x0, x1, nx + 1)] for z in np.linspace(z0, z1, nz + 1)]
        node.grid(P, mat, uvfn=lambda co: (co.x * uvs, co.z * uvs)).orient_last(lambda c: Vector((0, 1, 0)))
    # upright slats between the lamps
    z0, z1 = body.LZ0 + 0.001, body.LZ1 - 0.001; X = body.GRX
    strip(bb, -X - 0.01, X + 0.01, z0 - 0.006, z1 + 0.006, 0.062, 'underbody')
    for k in range(-6, 7):
        x = k * 0.0285; p, n = front_pt(x, (z0 + z1) / 2); a = front_pt(x, z0)[0]; c = front_pt(x, z1)[0]; t = math.atan2(a.y - c.y, z1 - z0)
        bb.box((0.0085, 0.034, z1 - z0 + 0.006), T((x, p.y - 0.026, (z0 + z1) / 2)) @ RX(t), 'trim', bevel=0.0022, seg=2)
    p, n = front_pt(0.112, 0.661); Mb = T(p + Vector((0, -0.0065, 0))) @ align_goat(n)
    bb.box((0.092, 0.080, 0.004), Mb @ T(0, 0, -0.002), 'trim', bevel=0.0015); goat(bb, Mb @ T(0.004, 0.004, 0), 0.052)
    for sx in (1, -1):
        strip(b, 0.052, 0.510, 0.222, 0.472, 0.034, 'mesh', sx=sx, uvs=26.0); strip(b, 0.552, 0.768, 0.252, 0.472, 0.034, 'mesh', sx=sx, uvs=26.0); strip(b, 0.552, 0.768, 0.252, 0.472, 0.080, 'underbody', sx=sx)
        y0 = front_pt(sx * 0.28, 0.35)[0].y - 0.100                # one cooler behind each mouth
        for k in range(17): b.box((0.42, 0.028, 0.0065), T((sx * 0.281, y0, 0.238 + k * 0.0138)), 'metal_bright')
        b.box((0.43, 0.012, 0.25), T((sx * 0.281, y0 - 0.012, 0.347)), 'metal_dark'); b.box((0.52, 0.010, 0.28), T((sx * 0.281, y0 - 0.026, 0.347)), 'underbody')
        for x in (0.062, 0.500): b.box((0.030, 0.045, 0.25), T((sx * x, y0 - 0.004, 0.347)), 'metal_bright', bevel=0.008)
        # small quick-release screws round the mouths
        for x, z in ((0.036, 0.482), (0.300, 0.486), (0.531, 0.482), (0.531, 0.222)):
            p, n = front_pt(sx * x, z); b.cyl(0.0085, 0.0080, 0.0035, T(p) @ align_z(n), 'metal_dark', segs=12); b.box((0.0115, 0.0018, 0.0046), T(p) @ align_z(n) @ RZ(x * 9), 'metal_bright')
    # number plate on the lip above the mouths, tow strap on the middle post
    w, h = 0.40, 0.082; Mp, yo, tb = plate_frame(front_pt, 0.5200, w + 0.008, h + 0.006, 1.0)
    b.box((w + 0.008, tb, h + 0.006), Mp @ T(0, yo - tb / 2, 0), 'trim'); yq = yo + 0.0008
    b.quad([Mp @ Vector((w / 2, yq, -h / 2)), Mp @ Vector((-w / 2, yq, -h / 2)), Mp @ Vector((-w / 2, yq, h / 2)), Mp @ Vector((w / 2, yq, h / 2))], 'plate', uvs=[(0, 0.5), (1, 0.5), (1, 1), (0, 1)])
    p, _ = front_pt(0, 0.33); b.box((0.040, 0.020, 0.040), T(p + Vector((0, 0.004, 0))), 'metal_dark', bevel=0.003)
    b.tube([p + Vector(q) for q in ((0, 0.010, 0.012), (0, 0.040, 0.004), (0, 0.054, -0.030), (0, 0.044, -0.066), (0, 0.022, -0.080))], 1.0, 'caliper', segs=8, squash=(0.0035, 0.0165))
    b.done(sharp=40)
    # bonnet: two big louvre fields, one in the middle, a slot across the front, scoops at the screen, pins
    bn = MB('bonnet'); Tf = D.T_low
    def louvres(cx, cy, w, n, pitch, skew=0.0):
        L = n * pitch; y0, y1 = cy + L / 2, cy - L / 2; x_ = lambda dx, y: cx + dx + skew * (y - cy)
        P = [[(x_(dx, y), y, fl(Tf(x_(dx, y), y)) + 0.0016) for dx in (-w / 2, 0, w / 2)] for y in np.linspace(y0 + 0.008, y1 - 0.008, 5)]; bn.grid(P, 'underbody').orient_last(lambda c: Vector((0, 0, 1)))
        for k in range(n):                                       # curved blades, open towards the back
            yf = y0 - k * pitch; prof = [(0.000, 0.0012), (-0.010, 0.0080), (-0.024, 0.0145), (-0.040, 0.0182), (-0.0415, 0.0168), (-0.0415, 0.0150)]
            P = [[(x_(dx, yf + a), yf + a, fl(Tf(x_(dx, yf + a), yf + a)) + z * (0.55 if abs(dx) > w / 2 - 0.004 else 1.0)) for dx in (-w / 2 + 0.001, -w / 2 + 0.008, 0, w / 2 - 0.008, w / 2 - 0.001)] for a, z in prof]
            bn.grid(P, 'paint').orient_last(lambda c: Vector((0, 0.2, 1))).anchor_last(lambda co: (Vector(co), Vector((0, 0, 1))))
        r = [(x_(sx * (w / 2 + 0.004), y), y) for sx, y in ((-1, y0 + 0.010), (1, y0 + 0.010), (1, y1 - 0.010), (-1, y1 - 0.010), (-1, y0 + 0.010))]; q = []
        for (xa, ya), (xb_, yb_) in zip(r, r[1:]):
            for t in np.linspace(0, 1, 7)[:-1]: q.append((xa + (xb_ - xa) * t, ya + (yb_ - ya) * t))
        q.append(q[0]); bn.tube([(x, y, fl(Tf(x, y)) + 0.0014) for x, y in q], 1.0, 'trim', segs=6, caps=False, squash=(0.0030, 0.0050))
    for sx in (1, -1): louvres(sx * 0.395, 1.235, 0.330, 9, 0.0500, skew=-0.055 * sx)
    louvres(0.0, 1.300, 0.270, 6, 0.0500)
    P = [[(x, y, fl(Tf(x, y)) + 0.0016) for x in np.linspace(-0.40, 0.40, 9)] for y in (1.790, 1.745, 1.700)]; bn.grid(P, 'underbody').orient_last(lambda c: Vector((0, 0, 1)))
    lip = [(1.792, 0.001), (1.770, 0.0085), (1.742, 0.0155), (1.735, 0.0150), (1.735, 0.0125)]
    bn.grid([[(x, y, fl(Tf(x, y)) + z * (0.35 if abs(x) > 0.40 else 1)) for x in np.concatenate([[-0.408], np.linspace(-0.398, 0.398, 9), [0.408]])] for y, z in lip], 'paint').orient_last(lambda c: Vector((0, 0.2, 1))).anchor_last(lambda co: (Vector(co), Vector((0, 0, 1))))
    for x in (-0.27, 0, 0.27): bn.box((0.006, 0.050, 0.012), T((x, 1.720, fl(Tf(x, 1.72)) + 0.006)), 'trim')
    for sx in (-1, 1):
        x, y = sx * 0.555, 1.80; z = fl(Tf(x, y)); bn.cyl(0.021, 0.021, 0.004, T((x, y, z + 0.002)), 'metal_bright', segs=20); bn.cyl(0.004, 0.004, 0.022, T((x, y, z + 0.012)), 'metal_bright', segs=8); bn.tube([(x - 0.02, y, z + 0.016), (x + 0.024, y, z + 0.016)], 0.0018, 'metal_dark', segs=5)
        x, y = sx * 0.25, 0.85; bn.box((0.03, 0.018, 0.008), T((x, y, fl(Tf(x, y)) + 0.003)), 'trim', bevel=0.003)
        scoop(bn, Tf, sx * 0.155, 0.955, 0.820, 0.080, 0.032, 'paint')
    bn.done(sharp=40)
    scoop(bb, D.T_roof, 0.0, -0.02, -0.26, 0.135, 0.034, 'paint')                       # roof
    for x, ln in ((-0.30, 0.40), (0.30, 0.25)):
        y = -0.80; z = fl(D.T_roof(x, y)); bb.cyl(0.018, 0.012, 0.014, T((x, y, z + 0.006)), 'trim', segs=12); bb.tube([(x, y, z + 0.01), (x, y - ln * 0.26, z + ln)], 0.0022, 'metal_dark', segs=5)
    # closures behind the openings: no daylight through the car
    bb.box((1.42, 0.012, 0.22), T((0, 1.846, 0.645)), 'underbody'); bb.box((1.54, 0.012, 0.34), T((0, 1.835, 0.38)), 'underbody'); bb.box((1.70, 0.012, 0.46), T((0, -1.800, 0.55)), 'underbody')
    bb.done(sharp=40)


def align_goat(n):
    """local x to the car's left as seen from ahead (picture right), y up, z out of the panel"""
    z = Vector(n).normalized(); x = Vector((-1, 0, 0)); x = (x - z * x.dot(z)).normalized(); y = z.cross(x); return Matrix((x, y, z)).transposed().to_4x4()


def align_tail(n):
    z = Vector(n).normalized(); x = Vector((1, 0, 0)); x = (x - z * x.dot(z)).normalized(); y = z.cross(x); return Matrix((x, y, z)).transposed().to_4x4()


def flank_vents():
    """outlet behind the front wheel, mouth ahead of the rear wheel"""
    b = MB('body')
    for sx in (1, -1):
        for y0, dy, m in ((0.585, 1, 6), (-0.606, -1, 0)):
            P = [[(sx * x, y0 + dy * (0.018 + (0.020 if x < 0.88 else 0)), z) for x in (0.846, 0.884, 0.922)] for z in (0.396, 0.58, 0.760)]
            b.grid(P, 'mesh', uvfn=lambda co: (co.x * 40, co.z * 40)).orient_last(lambda c, d=dy: Vector((0, -d, 0)))
            P = [[(sx * x, y0 + dy * 0.060, z) for x in (0.838, 0.924)] for z in (0.390, 0.765)]; b.grid(P, 'underbody').orient_last(lambda c, d=dy: Vector((0, -d, 0)))
            for k in range(m): b.box((0.074, 0.030, 0.0040), T((sx * 0.884, y0 - 0.004, 0.440 + k * 0.0555)) @ RZ(sx * -0.85) @ RX(-0.35), 'trim', bevel=0.0010, seg=1)
    b.done(sharp=40)


def tail():
    b = MB('bumper_R'); bt = MB('bootlid'); bb = MB('body')
    # the two upright corner grilles: dark box, mesh, five upright bars
    for sx in (1, -1):
        y = lambda x, z: rear_pt(sx * x, min(max(z, 0.33), 0.765))[0].y
        P = [[(sx * x, y(x, z) + 0.040, z) for x in np.linspace(0.680, 0.880, 5)] for z in (0.337, 0.55, 0.760)]; bb.grid(P, 'mesh', uvfn=lambda co: (co.x * 40, co.z * 40)).orient_last(lambda c: Vector((0, -1, 0)))
        P = [[(sx * x, y(x, z) + 0.082, z) for x in (0.675, 0.885)] for z in (0.330, 0.765)]; bb.grid(P, 'underbody').orient_last(lambda c: Vector((0, -1, 0)))
        for k in range(6):
            x = 0.7015 + k * 0.0314; pts = [(sx * x, y(x, z) + 0.017, z) for z in np.linspace(0.342, 0.755, 7)]; secs = []
            for p in pts: secs.append([(p[0] - 0.0042, p[1] - 0.012, p[2]), (p[0] + 0.0042, p[1] - 0.012, p[2]), (p[0] + 0.0052, p[1] + 0.016, p[2]), (p[0] - 0.0052, p[1] + 0.016, p[2])])
            aero.loft(bb, secs, 'trim')
    # plate between the lamps, badge above it on the lid
    w, h = 0.352, 0.0905; Mp, yo, tb = plate_frame(rear_pt, 0.7045, w + 0.008, h + 0.006, -1.0)
    bb.box((w + 0.008, tb, h + 0.006), Mp @ T(0, yo + tb / 2, 0), 'trim'); yq = yo - 0.0008
    bb.quad([Mp @ Vector((-w / 2, yq, -h / 2)), Mp @ Vector((w / 2, yq, -h / 2)), Mp @ Vector((w / 2, yq, h / 2)), Mp @ Vector((-w / 2, yq, h / 2))], 'plate', uvs=[(0, 0), (1, 0), (1, 0.5), (0, 0.5)])
    p, n = rear_pt(0.0, 0.858); goat(bt, T(p + n * 0.0015) @ align_tail(n) @ T(0, 0.002, 0), 0.050)
    for sx in (1, -1):
        p, n = rear_pt(sx * 0.10, 0.779); bb.box((0.050, 0.014, 0.010), T(p + Vector((0, -0.004, 0))), 'trim', bevel=0.003)
        for x in (0.30, 0.56):                                                          # lid catches
            y = -1.862; z = fl(D.T_low(x, y)); bt.cyl(0.016, 0.016, 0.004, T((sx * x, y + 0.02, fl(D.T_low(x, y + 0.02)) + 0.002)), 'metal_bright', segs=16)
    # brake light in the rear window, fog lamp, low lamps, tow eye, lip
    lp = MB('lamps'); yb = fl(D.gr_rear(0.0)) - 0.038; zb = fl(D.T_roof(0.0, yb)) - 0.080
    lp.box((0.30, 0.03, 0.028), T((0, yb, zb)), 'trim', bevel=0.004); lp.box((0.27, 0.004, 0.018), T((0, yb - 0.016, zb)), 'lamp_brake'); lp.done(sharp=40)
    for sx in (1, -1):
        p, n = rear_pt(sx * 0.52, 0.375); b.box((0.120, 0.018, 0.048), T(p + Vector((0, 0.002, 0))) @ RZ(sx * 0.05), 'trim', bevel=0.004); b.box((0.106, 0.006, 0.036), T(p + Vector((0, -0.0085, 0))) @ RZ(sx * 0.05), 'lamp_tail' if sx > 0 else 'lamp_reverse', bevel=0.002)
    p, _ = rear_pt(-0.395, 0.345); loop = [p + Vector((0.026 * math.cos(t), -0.016, 0.0 + 0.036 * math.sin(t))) for t in np.linspace(0, 2 * math.pi, 16)]; b.tube(loop, 0.0065, 'caliper', segs=7, caps=False)
    lip = [(x, rear_pt(x, 0.300)[0].y + 0.012, 0.272) for x in np.linspace(-0.82, 0.82, 25)]; b.tube(lip, 1.0, 'trim', segs=8, squash=(0.014, 0.022))
    for x in (-0.24, -0.08, 0.08, 0.24):                                               # small upright vanes under the tail
        aero.loft(b, [[(x + d, y, z) for y, z in ((-1.56, 0.245), (-1.56, 0.205), (-1.915, 0.215), (-1.915, 0.300))] for d in (-0.004, 0.004)], 'trim')
    b.done(sharp=40); bt.done(sharp=40)
    # gutters, side repeaters
    for sx in (1, -1):
        pts = [(sx * (fl(D.roof_side(y)) - 0.040), y, fl(D.T_roof(D.roof_side(y) - 0.040, y)) + 0.002) for y in np.linspace(0.08, -0.93, 16)]; bb.tube(pts, 1.0, 'trim', segs=6, squash=(0.0045, 0.010))
        p, n = side_pt(sx, 0.70, 0.835)
        if p is not None: bb.box((0.012, 0.050, 0.020), T(p), 'trim', bevel=0.003); bb.box((0.010, 0.040, 0.012), T(p + Vector((sx * 0.004, 0, 0))), 'lamp_indicator', bevel=0.003)
    bb.done(sharp=40)


def mirrors():
    """square works mirrors on a stub"""
    for tag, sx in (('L', -1), ('R', 1)):
        b = MB('mirror_' + tag); y0 = 0.405; x0 = fl(D.gb_side(y0)) + 0.012; root = Vector((sx * x0, y0, 0.945)); NODE_ORIGIN['mirror_' + tag] = root
        head = Vector((sx * (x0 + 0.135), y0 + 0.018, 0.992)); Rm = RZ(sx * -0.10)
        b.box((0.040, 0.095, 0.075), T(root + Vector((-sx * 0.006, 0.0, 0.004))), 'trim', bevel=0.010)
        b.tube([root + Vector((0, 0.004, 0.004)), root + Vector((sx * 0.045, 0.012, 0.016)), head + Vector((-sx * 0.045, 0.010, -0.020))], 1.0, 'trim', segs=10, squash=(0.0135, 0.024))
        b.box((0.168, 0.070, 0.104), T(head) @ Rm, 'paint', bevel=0.017, seg=3)
        for f in b.last:                                                                # taper towards the front
            pass
        for v in set(v for f in b.last for v in f.verts):
            q = (T(head) @ Rm).inverted() @ v.co
            if q.y > 0: k = 1 - 0.20 * (q.y / 0.035) ** 2; v.co = T(head) @ Rm @ Vector((q.x * k, q.y, q.z * k))
        M = T(head) @ Rm @ RX(math.pi / 2)
        b.box((0.150, 0.088, 0.003), M @ T(0, 0, 0.0352), 'trim', bevel=0.001); o = [(-0.070, -0.039), (0.070, -0.039), (0.070, 0.039), (-0.070, 0.039)]
        b.grid([[M @ Vector((-0.070 + 0.140 * i / 6, -0.039 + 0.078 * j / 4, 0.0374)) for i in range(7)] for j in range(5)], 'mirror').orient_last(lambda c: Vector((0, -1, 0)))
        b.done(sharp=50)


def plate_frame(ptfn, zc, w, h, out):
    """Frame of a flat plate lying on the nose (out=+1) or tail (out=-1): x right, z up the panel, y forward.
    Returns (matrix, local y of the plate's outer face, backing thickness): the outer face clears the panel
    by 5 mm at its closest point and the backing reaches the panel at its furthest."""
    pt = ptfn(0, zc + h / 2)[0]; pb = ptfn(0, zc - h / 2)[0]
    up = (pt - pb).normalized()
    X = Vector((1, 0, 0)); Y = up.cross(X).normalized()
    c = (pt + pb) * 0.5
    M = Matrix(((X.x, Y.x, up.x, c.x), (X.y, Y.y, up.y, c.y), (X.z, Y.z, up.z, c.z), (0, 0, 0, 1)))
    Mi = M.inverted()
    ds = []
    for i in range(7):
        for j in range(5):
            x = (-0.5 + i / 6) * w; z = zc + (-0.5 + j / 4) * h
            p = ptfn(x, z)[0]
            if p is not None:
                ds.append((Mi @ p).y * out)
    dmax, dmin = max(ds), min(ds)
    return M, out * (dmax + 0.005), (dmax - dmin) + 0.009


def scoop(b, Tf, cx, y_front, y_rear, hw, h, mat):
    """Forward-facing scoop on a top surface: closed arch shell, lip, dark throat. Paint comes from the panel below."""
    L = y_front - y_rear
    nt = 18
    VS = [0.0, 0.04, 0.09, 0.15, 0.22, 0.30, 0.39, 0.48, 0.57, 0.66, 0.75, 0.83, 0.90, 0.95, 0.985]
    surf = lambda x, y: fl(Tf(x, y))

    def wid(v): return hw * (1 - v ** 3.2) ** 0.5
    def hgt(v):
        if v < 0.22:
            return h * (0.80 + 0.20 * math.sin(math.pi / 2 * v / 0.22))
        return h * (1 - ((v - 0.22) / 0.78) ** 2.2)

    def arch(y, w, hz, lift=0.0008):
        row = []
        for k in range(nt + 1):
            a = math.pi * k / nt
            c, sn = math.cos(a), math.sin(a)
            x = cx + w * (1 if c >= 0 else -1) * abs(c) ** 0.85
            row.append((x, y, surf(x, y) + lift + hz * sn ** 0.9))
        return row

    out = lambda c: Vector((c.x - cx, 0.0, c.z - surf(cx, c.y) + 0.004))
    top = lambda co: (Vector(co), Vector((0, 0, 1)))
    P = [arch(y_front - L * v, wid(v), hgt(v)) for v in VS]
    yt = y_rear
    P.append([(cx + (x - cx) * 0.55, yt, surf(cx + (x - cx) * 0.55, yt) + 0.0008) for x, _, _ in P[-1]])
    b.grid(P, mat).orient_last(out).anchor_last(top)
    # skirt under the base so the shell never floats over the panel facets
    for side in (0, -1):
        edge = [r[side] for r in P]
        b.grid([edge, [(x, y, z - 0.006) for x, y, z in edge]], mat).orient_last(out).anchor_last(top)
    # mouth: lip, throat, back wall, floor
    t = 0.007
    lip_o = P[0]
    lip_i = arch(y_front, wid(0) - t, hgt(0) - t)
    b.grid([lip_o, lip_i], mat).orient_last(lambda c: Vector((0, 1, 0))).anchor_last(top)
    dth = min(0.10, 0.34 * L); vd = dth / L
    back = arch(y_front - dth, wid(vd) - t - 0.006, hgt(vd) - t - 0.004)
    b.grid([lip_i, back], 'underbody').orient_last(lambda c: -out(c))
    b.grid([back, [(x, y, surf(x, y) + 0.0012) for x, y, _ in back]], 'underbody').orient_last(lambda c: Vector((0, 1, 0)))
    fa = [(x, y_front + 0.004, surf(x, y_front + 0.004) + 0.0012) for x, _, _ in lip_i]
    fb = [(x, y, surf(x, y) + 0.0012) for x, y, _ in back]
    b.grid([fa, fb], 'underbody').orient_last(lambda c: Vector((0, 0, 1)))


def wipers():
    def glass_pt(x, up):
        y = fl(D.gb_front(abs(x))) - up
        p, n = top_pt(x, y, 'gh')
        if p is None:
            return Vector((x, y, 0.95)), Vector((0, 0.5, 0.86))
        return p, n
    for tag, piv_x, x0, x1 in (('R', 0.44, 0.39, -0.08), ('L', -0.06, -0.11, -0.585)):
        b = MB('wiper_' + tag)
        py = fl(D.gb_front(abs(piv_x))) + 0.024
        piv = Vector((piv_x, py, fl(D.T_low(piv_x, py)) + 0.004))
        NODE_ORIGIN['wiper_' + tag] = piv
        b.cyl(0.016, 0.013, 0.02, T(piv + Vector((0, 0, 0.008))), 'trim', segs=12)
        pts = []
        for xx in np.linspace(x0, x1, 9):
            up = 0.060 + 0.05 * (xx - x0) / (x1 - x0) * -1 * 0 + 0.012
            p, n = glass_pt(xx, 0.07)
            pts.append(p + n * 0.012)
        b.tube(pts, 1.0, 'trim', segs=6, squash=(0.008, 0.005))
        mid = pts[4]
        b.tube([piv + Vector((0, 0, 0.018)), piv + Vector((-0.06, -0.035, 0.03)), mid + Vector((0, 0, 0.012))], 1.0, 'trim', segs=6, squash=(0.006, 0.009))
        b.tube([pts[2] + Vector((0, 0, 0.008)), mid + Vector((0, 0, 0.013)), pts[6] + Vector((0, 0, 0.008))], 0.004, 'trim', segs=5)
        b.done(sharp=45)


def handles_trim():
    for tag, sx, ys in (('FL', -1, (-0.430, 0.43, -0.540)), ('FR', 1, (-0.430, 0.43, -0.540))):
        b = MB('door_' + tag)
        yh, ya, yb2 = ys
        zh = fl(D.z_sh(yh)) - 0.085
        p, n = side_pt(sx, yh, zh)
        if p is not None:
            zx = Vector(n).normalized(); yx = Vector((0, 1, 0)); yx = (yx - zx * yx.dot(zx)).normalized(); xx = yx.cross(zx)
            M = T(p) @ Matrix((xx, yx, zx)).transposed().to_4x4()
            b.box((0.034, 0.125, 0.006), M @ T(0, 0, 0.001), 'trim', bevel=0.002)
            b.box((0.022, 0.10, 0.012), M @ T(0.0, 0, 0.005) @ RY(0.0), 'trim', bevel=0.004)
            b.cyl(0.007, 0.007, 0.003, M @ T(-0.0, -0.085, 0.002), 'metal_bright', segs=10)
        # belt weatherstrip
        pts = []
        for yy in np.linspace(ya, yb2, 14):
            xg = fl(D.gb_side(yy)) + 0.006
            pts.append((sx * xg, yy, fl(D.T_low(xg, yy)) + 0.004))
        b.tube(pts, 1.0, 'trim', segs=6, squash=(0.007, 0.011))
        b.done(sharp=45)


def flaps():
    import layout
    W, H, t = 0.25, 0.285, 0.007
    nk, ni = 6, 4
    u0, v0, u1, v1 = layout.FLAPS
    e = 3.0 / 4096
    for tag, (sx, sy) in WHEELS.items():
        b = MB('flap_' + tag)
        y = sy * YW - 0.405
        top = Vector((sx * 0.790, y, 0.362))
        NODE_ORIGIN['flap_' + tag] = top

        def pt(u, s_, off):
            yy = y - 0.026 * s_ - 0.034 * s_ * s_ + 0.007 * (1 - u * u) * s_ + off      # hangs back with a kick and a slight bow
            return (top.x + u * W / 2, yy, top.z - H * s_)

        def sheet(off, us=None, ss=None):
            us = us or [-1 + 2 * i / ni for i in range(ni + 1)]
            ss = ss or [k / nk for k in range(nk + 1)]
            return [[pt(u, s_, off) for u in us] for s_ in ss]

        fr = sheet(t / 2); bk = sheet(-t / 2)
        b.grid(fr, 'flap').orient_last(lambda c: Vector((0, 1, 0)))
        b.grid(bk, 'flap').orient_last(lambda c: Vector((0, -1, 0)))
        b.grid([fr[-1], bk[-1]], 'flap').orient_last(lambda c: Vector((0, 0, -1)))
        for side in (0, -1):
            b.grid([[r[side] for r in fr], [r[side] for r in bk]], 'flap').orient_last(lambda c: Vector((c.x - top.x, 0, 0)))
        # printed panel on the face that looks back at the following camera (livery decal sheet, see layout.FLAPS)
        us = [-0.76, -0.38, 0.0, 0.38, 0.76]; ss = [0.58, 0.73, 0.88]
        pr = sheet(-t / 2 - 0.0009, us, ss)
        b.grid(pr, 'paint').orient_last(lambda c: Vector((0, -1, 0)))
        for f in b.last:
            for lp in f.loops:
                c = lp.vert.co
                uu = (c.x - top.x) / (W / 2); vv = (top.z - c.z) / H
                fu = (uu - us[0]) / (us[-1] - us[0]); fv = 1.0 - (vv - ss[0]) / (ss[-1] - ss[0])
                lp[b.uv].uv = (-1.0 - (u0 + e + (u1 - u0 - 2 * e) * fu), v0 + e + (v1 - v0 - 2 * e) * fv)
        b.box((0.25, 0.012, 0.025), T(top + Vector((0, 0.002, 0.0))), 'metal_dark')
        b.done(sharp=45)


def build_all():
    for tag in WHEELS:
        aero.wheel(tag, WHEELS, NODE_ORIGIN)
    suspension()
    lamps()
    nose()
    flank_vents()
    tail()
    mirrors()
    aero.wing(NODE_ORIGIN)
    aero.splitter()
    wipers()
    handles_trim()
    flaps()
