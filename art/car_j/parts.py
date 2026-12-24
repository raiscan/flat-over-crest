"""Exterior of the Baram: lamps, grilles, vents, wing, mirrors, wipers, everything that is bolted on."""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix
import design as D
import body
from builder import *
from common import sstep, get_mat
from parts_wheel import wheel, WHEELS, NODE_ORIGIN
import aero
from aero import solid, plate_yz, lerp, core_x

fl = float
XW, YW, ZW = D.XW, D.YW, D.ZW
INFO = {'head': [], 'drive': [], 'exhaust': [], 'brake_lamp': []}
rad = math.radians


def loop_strip(b, rings, mat, closed=True, caps=True):
    """skin over a list of equal point rings"""
    def fn():
        vs = [[b.bm.verts.new(Vector(p)) for p in r] for r in rings]; n = len(rings[0])
        for i in range(len(rings) - 1):
            for j in range(n if closed else n - 1):
                k = (j + 1) % n; b.bm.faces.new([vs[i][j], vs[i][k], vs[i + 1][k], vs[i + 1][j]])
        if caps and closed:
            b.bm.faces.new(vs[0][::-1]); b.bm.faces.new(vs[-1])
    b._run(fn, mat); return b


def strake(b, xs, z, prof, mat, pt=None, caps=True):
    """bar that follows the nose (or tail) across the car. prof: closed list of (back from the skin, height)"""
    pt = pt or front_pt; sg = -1.0 if pt is front_pt else 1.0; rings = []
    for x in xs:
        p, _ = pt(x, z)
        if p is None: continue
        rings.append([(x, p.y + sg * d, z + h) for d, h in prof])
    return loop_strip(b, rings, mat, caps=caps)


def skin_grid(xs, zs, back, pt=None, zc=None):
    pt = pt or front_pt; sg = -1.0 if pt is front_pt else 1.0; P = []
    for z in zs:
        row = []
        for x in xs:
            p, _ = pt(x, zc if zc is not None else z); row.append((x, (p.y if p else 1.9) + sg * back, z))
        P.append(row)
    return P


FW = lambda c: Vector((0, 1, 0))
BW = lambda c: Vector((0, -1, 0))
UP = lambda c: Vector((0, 0, 1))


# ------------------------------------------------------------------ the badge: a kite with its tail
KITE = [(0.0, 1.0), (0.62, 0.30), (0.0, -0.62), (-0.62, 0.30)]


def emblem(b, M, R=0.030, field='trim', line='metal_bright', depth=0.004):
    """local Z faces the viewer, local Y is up: four lines and a tail in the wind"""
    W = lambda x, y, z: M @ Vector((x * R, y * R, z)); zc = (M.to_3x3() @ Vector((0, 0, 1))).normalized()
    b.quad([W(x * 1.02, y * 1.02, depth * 0.5) for x, y in KITE], field); b.orient_last(lambda c: zc)
    for p, q in zip(KITE, KITE[1:] + KITE[:1]):
        p, q = Vector(p), Vector(q); e = (q - p) * 0.045; b.tube([W(*(p - e), depth * 0.6), W(*(q + e), depth * 0.6)], R * 0.085, line, segs=6)
    t = [(0.0, -0.62), (0.10, -0.80), (0.30, -0.90), (0.52, -0.84), (0.72, -0.90), (0.92, -1.06)]
    b.tube([W(x, y, depth * 0.6) for x, y in t], R * 0.055, line, segs=6)
    for (x, y), a in (((0.40, -0.88), 0.2), ((0.76, -0.93), -0.5)):
        for k in (-1, 1):
            b.quad([W(x, y, depth * 0.9), W(x + k * 0.13 * math.cos(a) - 0.07 * math.sin(a), y + k * 0.13 * math.sin(a) + 0.07 * math.cos(a), depth * 0.9), W(x + k * 0.13 * math.cos(a) + 0.07 * math.sin(a), y + k * 0.13 * math.sin(a) - 0.07 * math.cos(a), depth * 0.9)], line); b.orient_last(lambda c: zc)


# ------------------------------------------------------------------ nose
def skin_bar(b, pts, h, back, thick, mat, pt=None, lean=0.0):
    """bar that follows the skin, `back` behind it: pts (x, z) of its centre line, h its half height"""
    pt = pt or front_pt; sg = -1.0 if pt is front_pt else 1.0; r = []
    for x, z in pts:
        p, n = pt(x, z)
        if p is None: continue
        r.append([(x + lean * dz, p.y + sg * (back + d), z + dz) for d, dz in ((0.0, -h), (0.0, h), (thick, h), (thick, -h))])
    return solid(b, r, mat)


def lamp_panel(b, poly, back, mat, sx, pt, n=9):
    """panel of a lamp's outline, moved back from the skin"""
    from common import offset_poly
    xs = [p[0] for p in poly]; x0, x1 = min(xs), max(xs); rows = [[], [], []]
    for x in np.linspace(x0 + 0.002, x1 - 0.002, n):
        zz = []
        for (ax, az), (bx, bz) in zip(poly, poly[1:] + poly[:1]):
            if (ax - x) * (bx - x) <= 0 and abs(ax - bx) > 1e-6: zz.append(az + (bz - az) * (x - ax) / (bx - ax))
        lo, hi = min(zz), max(zz)
        for k, r in enumerate(rows):
            z = lerp(lo, hi, k / 2); p, _ = pt(sx * x, z); r.append((sx * x, p.y + (-back if pt is front_pt else back), z))
    b.grid(rows, mat).orient_last(FW if pt is front_pt else BW)


def head_line(x):                                                      # middle of the slim lamp
    return fl(np.interp(x, [0.386, 0.650, 0.770], [0.7020, 0.7470, 0.7585]))


def nose():
    b = MB('lamps'); bb = MB('body'); bf = MB('bumper_F')
    # slot between the lamps
    xs = np.linspace(-0.36, 0.36, 21)
    bb.grid(skin_grid(xs, (0.682, 0.7065, 0.732), 0.050, zc=0.7065), 'mesh', uvfn=lambda c: (c.x * 40, c.z * 40)).orient_last(FW)
    bb.grid(skin_grid(xs, (0.670, 0.7065, 0.742), 0.075, zc=0.7065), 'underbody').orient_last(FW)
    # ---- lamps: a black trough, in it a line of light broken into four strokes, and one round lens at the outer end
    for sx in (-1, 1):
        lamp_panel(b, body.HL, 0.044, 'trim', sx, front_pt, 11)
        for x0, x1 in ((0.405, 0.462), (0.480, 0.537), (0.555, 0.612)):
            pts = [(sx * x, head_line(x) - 0.0065) for x in np.linspace(x0, x1, 4)]
            skin_bar(b, pts, 0.0052, 0.010, 0.012, 'lamp_head', lean=sx * 0.55)
            skin_bar(b, [(x, z) for x, z in pts], 0.0085, 0.021, 0.004, 'metal_bright', lean=sx * 0.55)
        for x in (0.471, 0.546, 0.621):                                                    # thin slanted ribs in the gaps
            p, _ = front_pt(sx * x, head_line(x)); b.box((0.0035, 0.030, 0.030), T((sx * x, p.y - 0.028, head_line(x))) @ RY(sx * 0.45), 'trim')
        x = 0.677; z = head_line(x) - 0.001; p, _ = front_pt(sx * x, z); C = Vector((sx * x, p.y - 0.018, z)); M = T(C) @ RZ(-sx * 0.30) @ Z2Y; R = 0.0205
        b.lathe([(R + 0.0050, -0.016), (R + 0.0045, 0.001), (R + 0.0015, 0.0025), (R, 0.0)], M, 'metal_bright', segs=28).orient_last(FW)
        b.lathe([(R, 0.0), (R * 0.82, -0.010), (R * 0.45, -0.020), (0.002, -0.024)], M, 'lamp_reflector', segs=24).orient_last(FW)
        b.lathe([(R * 0.80, -0.007), (R * 0.70, 0.0005), (R * 0.42, 0.0042), (0.0004, 0.0055)], M, 'lamp_drive', segs=24).orient_last(FW)
        for h, w in ((0.0058, 0.0),):
            skin_bar(b, [(sx * q, head_line(q) + 0.003) for q in (0.716, 0.735, 0.754)], 0.0060, 0.010, 0.012, 'lamp_indicator', lean=sx * 0.55)
        INFO['head'].append(Vector((sx * 0.51, front_pt(sx * 0.51, 0.722)[0].y, 0.722))); INFO['drive'].append(C)
    # badge on the nose, a hand's breadth above the slot
    p, n = front_pt(0.0, 0.757); emblem(bb if False else bf, T(p + n * 0.0015) @ align_z(n) @ RZ(math.pi), 0.030, depth=0.005)
    # ---- mouth: net, cooler, one blade
    net = lambda c: (c.x * 40, c.z * 40)
    bf.grid(skin_grid(np.linspace(-0.49, 0.49, 21), np.linspace(0.215, 0.512, 5), 0.060, zc=0.36), 'mesh', uvfn=net).orient_last(FW)
    y0 = front_pt(0, 0.36)[0].y - 0.135
    for k in range(18): bf.box((0.92, 0.03, 0.0065), T((0, y0, 0.222 + k * 0.0165)), 'metal_bright')
    bf.box((0.94, 0.012, 0.330), T((0, y0 - 0.012, 0.362)), 'metal_dark')
    for sx in (-1, 1): bf.box((0.050, 0.05, 0.330), T((sx * 0.480, y0 - 0.005, 0.362)), 'metal_bright', bevel=0.012)
    blade = [(0.010, -0.0060), (0.0070, 0.0), (0.010, 0.0060), (0.050, 0.0100), (0.050, 0.0010)]
    strake(bf, np.linspace(-0.455, 0.455, 21), 0.312, blade, 'trim'); strake(bf, np.linspace(-0.430, 0.430, 21), 0.405, blade, 'trim')
    # corner openings: three slanted blades before a dark duct
    for sx in (-1, 1):
        xr = np.linspace(0.455, 0.735, 11) * sx
        bf.grid(skin_grid(xr, (0.215, 0.35, 0.50, 0.640), 0.105, zc=0.40), 'underbody').orient_last(FW)
        bf.grid(skin_grid(xr, (0.215, 0.35, 0.50, 0.640), 0.070, zc=0.40), 'mesh', uvfn=net).orient_last(FW)
        for z, x0 in ((0.322, 0.522), (0.420, 0.498), (0.518, 0.480)):
            r = []
            for x in np.linspace(x0, 0.728, 9):
                zz = z + 0.10 * (x - x0); p, _ = front_pt(sx * x, zz)
                if p is not None: r.append([(sx * x, p.y - d, zz + h) for d, h in blade])
            solid(bf, r, 'trim')
        p, _ = front_pt(sx * 0.505, 0.30)
    # number plate on the panel over the mouth
    w, h = 0.360, 0.078
    Mp, yo, tb = plate_frame(front_pt, 0.5820, w + 0.01, h + 0.008, 1.0)
    bf.box((w + 0.012, tb, h + 0.010), Mp @ T(0, yo - tb / 2, 0), 'trim', bevel=0.002); yq = yo + 0.0008
    bf.quad([Mp @ Vector((w / 2, yq, -h / 2)), Mp @ Vector((-w / 2, yq, -h / 2)), Mp @ Vector((-w / 2, yq, h / 2)), Mp @ Vector((w / 2, yq, h / 2))], 'plate', uvs=[(0, 0.5), (1, 0.5), (1, 1), (0, 1)])
    # towing strap
    p, _ = front_pt(0.300, 0.245); bf.box((0.030, 0.070, 0.006), T((0.300, p.y + 0.012, 0.243)) @ RX(-0.15), 'caliper', bevel=0.002)
    bf.tube([(0.300, p.y + 0.040 + 0.016 * math.cos(t), 0.246 + 0.016 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 14)], 0.0055, 'caliper', segs=8, caps=False)
    b.done(sharp=40); bf.done(sharp=40)
    turn_lens_rims()
    return bb


def turn_lens_rims():
    """the returns round the flush lenses are seen from inside the lamp: black housing, turned to face it"""
    for me in body.PARTS.get('lamps', []):
        if me.name.startswith('lampglass'):
            me.materials.append(get_mat('trim')); ti = len(me.materials) - 1
            bm = bmesh.new(); bm.from_mesh(me); cnl = bm.verts.layers.float_vector.get('cn')
            for f in bm.faces: f.material_index = ti; f.normal_flip()
            if cnl:
                for v in bm.verts: v[cnl] = -Vector(v[cnl])
            bm.to_mesh(me); bm.free()


def plate_frame(ptfn, zc, w, h, out):
    pt = ptfn(0, zc + h / 2)[0]; pb = ptfn(0, zc - h / 2)[0]
    up = (pt - pb).normalized(); X = Vector((1, 0, 0)); Y = up.cross(X).normalized(); c = (pt + pb) * 0.5
    M = Matrix(((X.x, Y.x, up.x, c.x), (X.y, Y.y, up.y, c.y), (X.z, Y.z, up.z, c.z), (0, 0, 0, 1))); Mi = M.inverted(); ds = []
    for i in range(7):
        for j in range(5):
            p = ptfn((-0.5 + i / 6) * w, zc + (-0.5 + j / 4) * h)[0]
            if p is not None: ds.append((Mi @ p).y * out)
    return M, out * (max(ds) + 0.004), (max(ds) - min(ds)) + 0.008


# ------------------------------------------------------------------ bonnet
def bonnet():
    bn = MB('bonnet'); S = lambda x, y: fl(D.T_low(x, y))
    for i, V in enumerate(body.VENTS):
        (xa, ya), (xb_, yb), (xc, yc), (xd, yd) = V                       # inner rear, inner front, outer front, outer rear
        In = lambda y: lerp(xa, xb_, (y - ya) / (yb - ya)); Ou = lambda y: lerp(xd, xc, (y - yd) / (yc - yd))
        for sx in (-1, 1):
            q = lambda x, y, d: (sx * x, y, S(x, y) - d)
            ys = np.linspace(ya - 0.004, yb + 0.004, 4)
            bn.grid([[q(lerp(In(y) - .004, Ou(y) + .004, k), y, 0.036) for k in (0, 0.5, 1)] for y in ys], 'mesh', uvfn=lambda c: (c.x * 40, c.y * 40)).orient_last(UP)
            bn.grid([[q(lerp(In(y) - .012, Ou(y) + .02, k), y, 0.070) for k in (0, 1)] for y in ys], 'underbody').orient_last(UP)
            n = max(3, int(round((yb - ya) / 0.052)))
            for k in range(n):                                                          # deep slanted louvres, their upper edges level with the skin
                y = ya + (k + 0.5) * (yb - ya) / n; rings = []
                for t in np.linspace(0, 1, 5):
                    x = lerp(In(y) + 0.001, Ou(y) - 0.001, t); rings.append([(sx * x, y + dy, S(x, y) + dz) for dy, dz in ((0.020, -0.0005), (0.0190, 0.0012), (-0.018, -0.0230), (-0.0175, -0.0250))])
                loop_strip(bn, rings, 'trim')
    for sx in (-1, 1):
        x, y = sx * 0.470, 1.700; z = S(x, y); n = Vector((0, 0.10, 1)).normalized(); M = T((x, y, z)) @ align_z(n)
        bn.lathe([(0.023, 0.0), (0.023, 0.0025), (0.019, 0.0035), (0.0005, 0.0035)], M, 'metal_bright', segs=20)
        bn.cyl(0.0048, 0.0042, 0.024, M @ T(0, 0, 0.012), 'metal_bright', segs=10)
        bn.tube([M @ Vector((-0.026, 0, 0.017)), M @ Vector((0.022, 0, 0.017)), M @ Vector((0.028, 0.006, 0.014)), M @ Vector((0.020, 0.010, 0.010))], 0.0016, 'metal_dark', segs=6)
        x, y = sx * 0.30, 1.080; bn.box((0.026, 0.018, 0.009), T((x, y, S(x, y) + 0.003)), 'trim', bevel=0.003)
    bn.done(sharp=40)


# ------------------------------------------------------------------ roof
def roof(bb):
    # flat-topped air scoop, folded from sheet: three faces, open to the front
    S = lambda x, y: fl(D.T_roof(x, y)); yf, yr, w, h = -0.10, -0.46, 0.165, 0.042
    top = lambda co: (Vector(co), Vector((0, 0, 1))); lift = 0.0008
    st = [(yf + 0.012, 0.92, 1.0), (yf, 1.0, 1.0), (yf - 0.05, 1.0, 1.04), (yf - 0.16, 1.0, 0.86), (yr + 0.03, 0.96, 0.22), (yr, 0.94, 0.0)]
    prof = lambda y, kx, kh: [(sx * w * kx * a, y, S(w * a, y) + lift + h * kh * c) for sx, a, c in ((-1, 1.10, 0.0), (-1, 1.05, 0.30), (-1, 0.99, 0.82), (-1, 0.94, 0.97), (-1, 0.86, 1.0), (-1, 0.4, 1.03), (1, 0.0, 1.04), (1, 0.4, 1.03), (1, 0.86, 1.0), (1, 0.94, 0.97), (1, 0.99, 0.82), (1, 1.05, 0.30), (1, 1.10, 0.0))]
    P = [prof(*q) for q in st]; b = bb
    b.grid(P[1:], 'paint').orient_last(lambda c: Vector((c.x * 0.3, 0, 0.05))).anchor_last(top)
    inner = lambda y, k: [(x * 0.965, y, z - 0.005 * (1 if i not in (0, 12) else 0)) for i, (x, _, z) in enumerate(prof(y, 1.0, k))]
    b.grid([P[1], inner(yf - 0.001, 1.0)], 'paint').orient_last(FW).anchor_last(top)
    b.grid([inner(yf - 0.001, 1.0), inner(yf - 0.10, 1.0)], 'underbody').orient_last(lambda c: Vector((-c.x, 0, -0.1)))
    back = inner(yf - 0.10, 1.0); b.grid([back, [(x, y, S(x, y) + 0.001) for x, y, _ in back]], 'mesh', uvfn=lambda c: (c.x * 40, c.z * 40)).orient_last(FW)
    b.grid([[(x, yf + 0.004, S(x, yf) + 0.0012) for x, _, _ in back], [(x, yf - 0.10, S(x, yf - 0.10) + 0.0012) for x, _, _ in back]], 'underbody').orient_last(UP)
    for x, ln in ((-0.27, 0.36), (0.27, 0.25)):
        y = -0.525; z = S(x, y); b.lathe([(0.020, 0.0), (0.020, 0.004), (0.013, 0.014), (0.006, 0.020)], T((x, y, z)), 'trim', segs=16)
        b.tube([(x, y, z + 0.016), (x, y - ln * 0.10, z + ln * 0.5), (x, y - ln * 0.28, z + ln)], 0.0021, 'metal_dark', segs=6)


def sun_band(bb):
    """band across the top of the windscreen, on the outside of the glass; dark on the inside"""
    import layout
    u0, v0, u1, v1 = layout.SUN; H = 0.050; n = 20
    hit = lambda x, z: ray('gh', (x, 3, z), (0, -1, 0)); on = lambda q: q is not None and body.f_windscreen(q) < 0.004
    def top(x):
        lo, hi = 1.15, 1.40
        for _ in range(24): m = (lo + hi) / 2; lo, hi = (m, hi) if on(hit(x, m)[0]) and m < 1.37 else (lo, m)
        return lo
    xs = np.linspace(0, 0.36, 10); q2 = np.polyfit(xs ** 2, [top(x) for x in xs], 1); z_ = lambda x, t: fl(np.polyval(q2, x * x)) - H * t; P, UVS = [], []
    for t in (0.02, 0.35, 0.7, 1.0):                                         # every row ends at the pillar, the lower edge runs parallel to the roof
        xm = 0.36
        while on(hit(xm + 0.002, z_(xm + 0.002, t))[0]): xm += 0.002
        row = []; uvs = []
        for i in range(n + 1): x = xm * (2 * i / n - 1); q, nn = hit(x, z_(x, t)); row.append(q + nn * 0.0016); uvs.append((0.5 * (u0 + u1) - x / 1.2 * (u1 - u0), v1 + (v0 - v1) * (0.08 + 0.84 * t)))
        P.append(row); UVS.append(uvs)
    W = {tuple(round(c, 5) for c in q): u for r, s in zip(P, UVS) for q, u in zip(r, s)}
    bb.grid(P, 'paint').orient_last(lambda c: Vector((0, 1, 0.4)))
    for f in bb.last:
        for lp in f.loops: u, v = W[tuple(round(c, 5) for c in lp.vert.co)]; lp[bb.uv].uv = (-1.0 - u, v)
    bb.grid([[q - Vector((0, 0.0004, 0)) for q in r] for r in P], 'underbody').orient_last(lambda c: Vector((0, -1, -0.4)))


def side_bits(bb):
    for sx in (-1, 1):
        p, n = side_pt(sx, 0.755, 0.845); M = T(p) @ align_z(n) @ RZ(0)
        bb.box((0.022, 0.052, 0.008), T(p) @ RY(0), 'trim', bevel=0.003); bb.box((0.016, 0.044, 0.011), T(p + n * 0.0015), 'lamp_indicator', bevel=0.003)
    for tag, sx, yh, belt in (('FL', -1, -0.190, (0.640, -0.258)), ('FR', 1, -0.190, (0.640, -0.258)), ('RL', -1, -0.660, (-0.330, -0.900)), ('RR', 1, -0.660, (-0.330, -0.900))):
        b = MB('door_' + tag); zh = fl(D.z_sh(yh)) - 0.070; p, n = side_pt(sx, yh, zh)
        zx = Vector(n).normalized(); yx = Vector((0, 1, 0)); yx = (yx - zx * yx.dot(zx)).normalized(); xx = yx.cross(zx); M = T(p) @ Matrix((xx, yx, zx)).transposed().to_4x4()
        b.box((0.042, 0.128, 0.005), M @ T(0, 0, 0.0008), 'trim', bevel=0.002); b.box((0.024, 0.108, 0.011), M @ T(0.004 * sx, 0, 0.0045), 'trim', bevel=0.0045)
        b.cyl(0.0075, 0.0075, 0.003, M @ T(0, -0.080 if yh > -0.5 else 0.080, 0.0015), 'metal_bright', segs=12)
        pts = []
        for y in np.linspace(*belt, 14): xg = fl(D.gb_side(y)) + 0.005; pts.append((sx * xg, y, fl(D.T_low(xg, y)) + 0.0035))
        b.tube(pts, 1.0, 'trim', segs=6, squash=(0.0060, 0.0085)); b.done(sharp=45)


# ------------------------------------------------------------------ tail
def chamber(b, sx, x0, x1, z0, z1, mat, vertical, depth=0.013, pitch=0.0125, amp=0.0022):
    cols = max(3, int(round((x1 - x0) / (pitch / 2 if vertical else 0.014)))); rows = 3 if vertical else max(4, int(round((z1 - z0) / (pitch / 2)))); P = []
    for j in range(rows + 1):
        z = z0 + (z1 - z0) * j / rows; row = []
        for i in range(cols + 1):
            p, n = rear_pt(sx * (x0 + (x1 - x0) * i / cols), z); n = -n if n.y > 0 else n; k = i if vertical else j; row.append(p - n * (depth + (amp if k % 2 else -amp)))
        P.append(row)
    b.grid(P, mat).orient_last(lambda c: Vector((sx * 0.4, -1.0, 0.0)))
    c, _ = rear_pt(sx * (x0 + x1) / 2, (z0 + z1) / 2); return c


TAILS = [(0.352, 0.402), (0.418, 0.468), (0.484, 0.534), (0.550, 0.600)]          # the same broken line as in front


def tail_line(x): return fl(np.interp(x, [0.335, 0.610, 0.768], [0.8270, 0.8425, 0.8425]))


def tail():
    b = MB('lamps')
    for sx in (-1, 1):
        lamp_panel(b, body.TL, 0.040, 'trim', sx, rear_pt, 11)
        for i, (x0, x1) in enumerate(TAILS):
            skin_bar(b, [(sx * x, tail_line(x)) for x in np.linspace(x0, x1, 4)], 0.0085, 0.010, 0.012, 'lamp_tail', rear_pt, lean=sx * 0.55)
        for z0, z1, mat in ((0.830, 0.864, 'lamp_brake'), (0.8105, 0.8235, 'lamp_indicator'), (0.7900, 0.8035, 'lamp_reverse')):
            xs = np.linspace(0.640 if z0 > 0.82 else 0.700 if z0 < 0.80 else 0.668, 0.752, 6); c = 0.5 * (z0 + z1)
            skin_bar(b, [(sx * x, c) for x in xs], (z1 - z0) / 2, 0.010, 0.012, mat, rear_pt, lean=sx * 0.55)
            if mat == 'lamp_brake': p, _ = rear_pt(sx * 0.70, c); INFO['brake_lamp'].append(p + Vector((0, -0.005, 0)))
    # high brake lamp under the step, rain light over the diffuser
    x = 0.0; y = fl(D.rear_y(0)) + 0.078 - 0.066; z = fl(D.T_low(0, y + 0.086)); lid = MB('bootlid'); lid.box((0.34, 0.006, 0.010), T((0, y + 0.0045, z + 0.0050)), 'lamp_brake'); lid.done(sharp=40); INFO['brake_lamp'].append(Vector((0, y - 0.01, z + 0.005)))
    b.box((0.100, 0.020, 0.052), T((0, -1.985, 0.372)), 'trim', bevel=0.004); b.box((0.086, 0.010, 0.038), T((0, -1.9925, 0.372)), 'lamp_tail', bevel=0.002)
    b.done(sharp=40)
    bt = MB('bootlid'); br = MB('bumper_R'); w, h = 0.44, 0.095
    Mp, yo, tb = plate_frame(rear_pt, 0.530, w + 0.01, h + 0.008, -1.0)
    br.box((w + 0.012, tb, h + 0.010), Mp @ T(0, yo + tb / 2, 0), 'trim', bevel=0.002); yq = yo - 0.0008
    br.quad([Mp @ Vector((-w / 2, yq, -h / 2)), Mp @ Vector((w / 2, yq, -h / 2)), Mp @ Vector((w / 2, yq, h / 2)), Mp @ Vector((-w / 2, yq, h / 2))], 'plate', uvs=[(0, 0), (1, 0), (1, 0.5), (0, 0.5)])
    p, n = rear_pt(0.0, 0.858); emblem(bt, T(p + n * 0.002) @ align_z(n), 0.040, depth=0.005)
    for sx in (-1, 1):                                                                # quick clips instead of a lock
        p, n = rear_pt(sx * 0.545, 0.660); bt.box((0.020, 0.050, 0.008), T(p + n * 0.003) @ align_z(n) @ RZ(0), 'metal_bright', bevel=0.003)
    bt.done(sharp=40)
    for sx in (-1, 1):
        xr = np.linspace(0.445, 0.725, 9) * sx
        br.grid(skin_grid(xr, (0.455, 0.515, 0.575), 0.040, rear_pt, zc=0.515), 'mesh', uvfn=lambda c: (c.x * 40, c.z * 40)).orient_last(BW)
        br.grid(skin_grid(xr, (0.445, 0.515, 0.585), 0.070, rear_pt, zc=0.515), 'underbody').orient_last(BW)
        for z in (0.500, 0.530): strake(br, np.linspace(0.468, 0.706, 9) * sx, z, [(0.006, -0.0040), (0.0045, 0.0), (0.006, 0.0040), (0.034, 0.0075), (0.034, 0.0)], 'trim', rear_pt)
    p, _ = rear_pt(-0.34, 0.47); br.box((0.030, 0.060, 0.006), T((-0.30, p.y - 0.030, 0.436)), 'caliper', bevel=0.002)
    br.tube([(-0.30, p.y - 0.058 + 0.016 * math.cos(t), 0.436 + 0.016 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 14)], 0.0055, 'caliper', segs=8, caps=False)
    br.done(sharp=40)
    INFO['exhaust'].append(Vector((0.30, -2.030, 0.322)))


def rear_glass(x, up):
    """point on the tailgate glass, `up` metres above its foot"""
    z = fl(D.T_low(x, fl(D.gb_rear(x)))) + up; loc, nor = ray('gh', (x, -5, z), (0, 1, 0)); return loc, nor


# ------------------------------------------------------------------ mirrors, wipers, flaps
def rrect(w, h, r, n=5):
    out = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(n + 1): a = rad(a0 + 90 * k / n); out.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return out


def mirrors():
    """slim arrow-shaped heads on a flat stalk"""
    for tag, sx in (('L', -1), ('R', 1)):
        b = MB('mirror_' + tag); y0 = 0.560; zb = fl(D.z_sh(y0)); p, n = side_pt(sx, y0, zb + 0.030, 'gh'); root = p.copy(); NODE_ORIGIN['mirror_' + tag] = root
        b.box((0.016, 0.120, 0.055), T(p + n * 0.001 + Vector((0, 0, -0.004))) @ RX(-0.10), 'trim', bevel=0.005)
        H = Vector((root.x + sx * 0.165, y0 + 0.020, root.z + 0.058)); M = T(H) @ RZ(-sx * 0.12)
        solid(b, [[r_ + Vector((0, dy * c, dz)) for dy, dz in ((0.030, 0.0), (0.008, 0.0060), (-0.030, 0.003), (-0.030, -0.003), (0.008, -0.0060))] for r_, c in ((root + Vector((-sx * 0.005, 0.006, -0.006)), 1.25), (root + Vector((sx * 0.055, 0.016, 0.002)), 1.0), (H + Vector((-sx * 0.055, 0.012, -0.036)), 0.85), (H + Vector((-sx * 0.010, 0.010, -0.040)), 0.75))], 'trim')
        # outline: flat top, pointed towards the outside; the shell narrows evenly to a blunt nose, with one crease along its middle
        o = [(sx * x, z) for x, z in ((-0.082, -0.036), (0.054, -0.042), (0.082, -0.022), (0.093, 0.012), (0.080, 0.038), (0.058, 0.046), (-0.074, 0.046), (-0.086, 0.034), (-0.090, 0.000))]
        R = lambda k, y, dz=0.0: [M @ Vector((x * k, y, z * k + dz)) for x, z in o]
        solid(b, [R(1.0, -0.028), R(1.0, 0.002), R(0.965, 0.020), R(0.90, 0.036), R(0.80, 0.052), R(0.66, 0.066), R(0.46, 0.076), R(0.20, 0.081)], 'paint')
        solid(b, [R(1.004, -0.0325), R(1.004, -0.0275)], 'trim')
        b.quad(R(0.930, -0.0332), 'mirror'); b.orient_last(BW); b.done(sharp=50)


def wiper(tag, px, xe, REACH):
    """blade lying along its arm at the foot of the screen, clear of the curved glass wherever it stands (after art/car_c)"""
    G = lambda x, y: top_pt(x, y, 'gh'); py = fl(D.gb_front(abs(px))) - 0.012; p0, _ = G(px, py)
    ob = body.MASTER['gh_ob'].data; acc = Vector((0, 0, 0))
    for v in ob.vertices:
        if (v.co - p0).length < 0.55 and body.f_windscreen(v.co) < 0 and v.co.y > 0.1 and v.co.z > 0.8 and v.normal.y > 0.2 and v.normal.z > 0.1: acc += v.normal
    ax = acc.normalized(); piv = p0 + ax * 0.004; NODE_ORIGIN['wiper_' + tag] = piv
    ye = fl(D.gb_front(abs(xe))) - 0.034; e = G(xe, ye)[0] - piv; e = (e - ax * e.dot(ax)).normalized(); side = ax.cross(e); side = side if side.z > 0 else -side
    def rise(r):
        best = -1.0
        for k in range(0, 100, 5):
            a = rad(k); d = e * math.cos(a) + side * math.sin(a); hit = body.MASTER['gh'][0].ray_cast(piv + d * r + ax * 0.25, -ax)
            if hit[0] is not None and body.f_windscreen(hit[0]) < 0.004: best = max(best, 0.25 - hit[3])
        return best
    rs = np.linspace(0.045, REACH, 12); hs = [rise(r) for r in rs]; good = [(r, h) for r, h in zip(rs, hs) if h > -0.5]
    q = np.polyfit([g[0] for g in good], [g[1] for g in good], 2); f = lambda r: fl(np.polyval(q, r)); lift = max(h - f(r) for r, h in good) + 0.0025
    P = lambda r, up, s=0.0: piv + e * r + ax * (f(r) + lift + up) + side * s
    b = MB('wiper_' + tag)
    b.lathe([(0.0195, -0.014), (0.0190, 0.006), (0.0150, 0.017), (0.0110, 0.022), (0.0004, 0.023)], T(piv) @ align_z(ax), 'trim', segs=18)
    rb = np.linspace(REACH - 0.40, REACH, 8); b.tube([P(r, 0.0035) for r in rb], 1.0, 'trim', segs=6, squash=(0.0045, 0.0022)); b.tube([P(r, 0.0100) for r in rb], 1.0, 'trim', segs=6, squash=(0.0032, 0.0075))
    mid = REACH - 0.20
    b.tube([piv + ax * 0.016, P(0.065, 0.026), P(mid * 0.6, 0.028), P(mid - 0.02, 0.022), P(mid, 0.0175)], 1.0, 'trim', segs=8, squash=(0.0050, 0.0095), scale=[1.25, 1.15, 0.95, 0.8, 0.7])
    b.tube([P(mid - 0.095, 0.0150), P(mid - 0.05, 0.0190), P(mid, 0.0205), P(mid + 0.05, 0.0190), P(mid + 0.095, 0.0150)], 1.0, 'trim', segs=6, squash=(0.0034, 0.0060))
    b.done(sharp=45)


def flaps():
    import layout
    W, H, t = 0.250, 0.262, 0.007; nk, ni = 6, 4; u0, v0, u1, v1 = layout.FLAPS; e = 3.0 / 4096
    for tag, (sx, sy) in WHEELS.items():
        b = MB('flap_' + tag); y = sy * YW - 0.412; top = Vector((sx * 0.795, y, 0.352)); NODE_ORIGIN['flap_' + tag] = top
        pt = lambda u, s_, off: (top.x + u * W / 2, y - 0.026 * s_ - 0.034 * s_ * s_ + 0.007 * (1 - u * u) * s_ + off, top.z - H * s_)
        def sheet(off, us=None, ss=None): return [[pt(u, s_, off) for u in (us or [-1 + 2 * i / ni for i in range(ni + 1)])] for s_ in (ss or [k / nk for k in range(nk + 1)])]
        fr = sheet(t / 2); bk = sheet(-t / 2); b.grid(fr, 'flap').orient_last(FW); b.grid(bk, 'flap').orient_last(BW); b.grid([fr[-1], bk[-1]], 'flap').orient_last(lambda c: Vector((0, 0, -1)))
        for side in (0, -1): b.grid([[r[side] for r in fr], [r[side] for r in bk]], 'flap').orient_last(lambda c: Vector((c.x - top.x, 0, 0)))
        us = [-0.76, -0.38, 0.0, 0.38, 0.76]; ss = [0.30, 0.45, 0.60]; b.grid(sheet(-t / 2 - 0.0009, us, ss), 'paint').orient_last(BW)
        for f in b.last:
            for lp in f.loops:
                c = lp.vert.co; uu = (c.x - top.x) / (W / 2); vv = (top.z - c.z) / H; fu = (uu - us[0]) / (us[-1] - us[0]); fv = 1.0 - (vv - ss[0]) / (ss[-1] - ss[0])
                lp[b.uv].uv = (-1.0 - (u0 + e + (u1 - u0 - 2 * e) * fu), v0 + e + (v1 - v0 - 2 * e) * fv)
        b.box((W, 0.012, 0.025), T(top + Vector((0, 0.002, 0.0))), 'metal_dark'); b.done(sharp=45)


# ------------------------------------------------------------------ underneath
def suspension():
    b = MB('underbody')
    for tag, (sx, sy) in WHEELS.items():
        c = Vector((sx * XW, sy * YW, ZW)); top = Vector((sx * 0.510, sy * YW - 0.02 * sy, 0.70 if sy > 0 else 0.76)); bot = c + Vector((-sx * 0.195, 0, 0.08)); ax = (top - bot).normalized()
        b.tube([bot, bot + ax * 0.22], 0.028, 'metal_bright', segs=14); b.tube([bot + ax * 0.22, top], 0.012, 'metal_dark', segs=8); Ma = T(bot + ax * 0.19) @ align_z(ax)
        b.tube([Ma @ Vector((0.058 * math.cos(t), 0.058 * math.sin(t), 0.20 * t / (2 * math.pi * 6))) for t in np.linspace(0, 2 * math.pi * 6, 54)], 0.0068, 'caliper', segs=5)
        b.cyl(0.066, 0.066, 0.012, T(bot + ax * 0.185) @ align_z(ax), 'metal_dark', segs=20); hub = c + Vector((-sx * 0.09, 0, -0.105))
        for dy in (-0.16, 0.14): b.tube([hub, Vector((sx * 0.27, sy * YW + dy, 0.230))], 0.016, 'metal_dark', segs=8)
        b.tube([c + Vector((-sx * 0.06, 0, 0)), Vector((sx * 0.16, sy * YW, ZW + 0.01))], 0.017, 'metal_dark', segs=10); b.tube([c + Vector((-sx * 0.09, -0.11 * sy, 0.0)), Vector((sx * 0.22, sy * YW - 0.13 * sy, ZW))], 0.009, 'metal_bright', segs=6)
        b.sphere(0.075, T(Vector((0, sy * YW, ZW + 0.02))), 'metal_dark', u=14, v=8, scale=(1.6, 1.0, 1.0))
        R = D.RA + 0.018; P = []; xo = 0.80
        for a in np.linspace(rad(-25), rad(205), 34):
            yy = sy * YW + R * math.cos(a); zz = ZW + R * math.sin(a); xo = 0.918 if a < rad(122) else 0.770
            P.append([(sx * xx, yy, zz) for xx in (0.46, 0.62, 0.755, xo)])
        b.grid(P, 'underbody').orient_last(lambda q, c=c: Vector((0, c.y - q.y, c.z - q.z)))
        P = [[(sx * 0.46, sy * YW + yy, zz) for yy in (-R, 0, R)] for zz in (0.18, 0.5, ZW + R)]; b.grid(P, 'underbody').orient_last(lambda q, sx=sx: Vector((sx, 0, 0)))
    b.grid([[(xx, yy, 0.196) for xx in (-0.72, 0, 0.72)] for yy in (-0.90, 0.0, 0.91)], 'underbody').orient_last(lambda q: Vector((0, 0, -1)))
    b.grid([[(xx, yy, 0.196) for xx in (-0.46, 0, 0.46)] for yy in (-1.40, -0.90)], 'underbody').orient_last(lambda q: Vector((0, 0, -1)))
    b.grid([[(xx, yy, 0.176 - 0.013 * fl(sstep(0.95, 1.60, yy))) for xx in (-0.44, -0.25, 0, 0.25, 0.44)] for yy in np.linspace(0.90, 1.66, 7)], 'metal_bright').orient_last(lambda q: Vector((0, 0, -1)))
    for xx in (-0.40, -0.2, 0, 0.2, 0.40): b.cyl(0.011, 0.011, 0.006, T((xx, 0.95, 0.174)), 'metal_dark', segs=6)
    b.tube([(0.10, 0.6, 0.200), (0.14, -0.6, 0.196), (0.24, -1.20, 0.250), (0.30, -1.50, 0.262), (0.30, -1.76, 0.290), (0.30, -1.90, 0.318)], 0.031, 'metal_dark', segs=12)
    Mt = T((0.30, -2.026, 0.322)) @ RX(math.pi / 2); b.lathe([(0.037, -0.19), (0.0445, -0.17), (0.0445, 0.0), (0.0410, 0.0025), (0.0375, 0.0)], Mt, 'metal_bright', segs=28); b.lathe([(0.0375, 0.0), (0.0375, -0.12), (0.001, -0.12)], Mt, 'underbody', segs=28)
    b.done(sharp=40)


def build_all(shape=False):
    for tag in WHEELS: wheel(tag)
    suspension(); aero.build_all(); bb = nose(); bonnet(); roof(bb); sun_band(bb); side_bits(bb); bb.done(sharp=40); tail(); mirrors(); wiper('R', 0.400, -0.02, 0.47); wiper('L', -0.110, -0.52, 0.46); flaps()
