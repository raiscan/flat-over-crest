"""Exterior of the Twostep: lamps, badge, scoop, pods, mirrors, wipers, everything that is bolted on."""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix
import design as D
import body
from builder import *
from common import sstep, get_mat
from parts_wheel import wheel, WHEELS, NODE_ORIGIN
import aero
from aero import solid, plate_yz, lerp, core_x, chart, tint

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


# ------------------------------------------------------------------ the badge: a pole and two ribbons wound round it
def emblem(b, M, R=0.030, field='trim', depth=0.004, pole='metal_bright', band='metal_bright', round_=True):
    """local Z faces the viewer, local Y is up. A double helix in two strokes: each ribbon passes over the other in turn"""
    W = lambda x, y, z: M @ Vector((x * R, y * R, z)); zc = (M.to_3x3() @ Vector((0, 0, 1))).normalized(); e = 0.0
    if round_:
        o = [(0.66 * math.copysign(abs(math.cos(a)) ** 0.75, math.cos(a)), 1.18 * math.copysign(abs(math.sin(a)) ** 0.75, math.sin(a))) for a in np.linspace(0, 2 * math.pi, 29)[:-1]]
        solid(b, [[W(x, y, z) for x, y in o] for z in (-0.002, depth * 0.40)] + [[W(x * 0.93, y * 0.96, depth * 0.62) for x, y in o]], field)
        b.tube([W(x, y, depth * 0.45) for x, y in o + o[:1]], R * 0.045, pole, segs=6, caps=False)
    b.tube([W(0, -1.0, depth * 0.7), W(0, 1.0, depth * 0.7)], R * 0.060, pole, segs=8)
    half = lambda t: 0.44 * (1 - 0.30 * t)                                        # wide at the foot, tighter at the top
    for s_ in (-1, 1):
        P = []
        for t in np.linspace(0, 1, 41):
            ph = 3 * math.pi * t; over = math.cos(ph + (0 if s_ > 0 else math.pi)); P.append(W(s_ * half(t) * math.sin(ph) if t < 1 else 0.0, -0.86 + 1.72 * t, depth * (1.05 + 0.38 * over)))
        b.tube(P, 1.0, band, segs=6, squash=(R * 0.085, R * 0.030) if False else (R * 0.070, R * 0.070))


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


STAVE = [0.497, 0.563, 0.629, 0.695, 0.761]          # five upright blocks of light each side, like the lines of a stave
STAVE_Z = (0.672, 0.768)


def nose():
    b = MB('lamps'); bb = MB('body'); bf = MB('bumper_F')
    for sx in (-1, 1):
        lamp_panel(b, body.HL, 0.050, 'trim', sx, front_pt, 13)
        for i, x in enumerate(STAVE):
            z0, z1 = STAVE_Z; c = (z0 + z1) / 2; w = 0.0165; r = []
            for q in (-1, 1):
                p, _ = front_pt(sx * (x + q * w), c); r.append(p.y - 0.012)
            for d0, d1, g, mat in ((0.000, 0.016, 0.0, 'lamp_head'), (0.008, 0.030, 0.0050, 'metal_dark')):        # the block and the frame it stands in
                P = lambda q, z, d: (sx * (x + q * (w + g)), (r[0] if q < 0 else r[1]) - d, z)
                e = 0.0035; rows = [[P(-1, z0 - g, d1), P(1, z0 - g, d1), P(1, z1 + g, d1), P(-1, z1 + g, d1)], [P(-1, z0 - g, d0 + e), P(1, z0 - g, d0 + e), P(1, z1 + g, d0 + e), P(-1, z1 + g, d0 + e)]]
                k = 1 - e / w; rows.append([P(-k, z0 - g + e, d0), P(k, z0 - g + e, d0), P(k, z1 + g - e, d0), P(-k, z1 + g - e, d0)]); solid(b, rows, mat)
        xs = np.linspace(0.482, 0.788, 9); skin_bar(b, [(sx * x, 0.6585) for x in xs], 0.0042, 0.016, 0.012, 'lamp_indicator')
        C = (STAVE_Z[0] + STAVE_Z[1]) / 2; INFO['head'].append(Vector((sx * 0.63, front_pt(sx * 0.63, C)[0].y, C)))
    # the badge in the middle of the chest: here both ribbons of the paint begin
    p, n = front_pt(0.0, BADGE_Z); emblem(bb, T(p + n * 0.001) @ align_z(n) @ RZ(math.pi), 0.052, depth=0.006)
    # number plate low on the bumper
    w, h = 0.360, 0.078
    Mp, yo, tb = plate_frame(front_pt, 0.420, w + 0.01, h + 0.008, 1.0)
    bf.box((w + 0.012, tb, h + 0.010), Mp @ T(0, yo - tb / 2, 0), 'trim', bevel=0.002); yq = yo + 0.0008
    bf.quad([Mp @ Vector((w / 2, yq, -h / 2)), Mp @ Vector((-w / 2, yq, -h / 2)), Mp @ Vector((-w / 2, yq, h / 2)), Mp @ Vector((w / 2, yq, h / 2))], 'plate', uvs=[(0, 0.5), (1, 0.5), (1, 1), (0, 1)])
    b.done(sharp=40); bf.done(sharp=40)
    turn_lens_rims()
    return bb


BADGE_Z = 0.712


def pods():
    """four lamps on a rail before the edge of the bonnet; only the rally car wears them"""
    b = MB('pods'); zc = 0.925; R = 0.068; xs = (-0.330, -0.115, 0.115, 0.330)
    yr = lambda x: front_pt(x, 0.76)[0].y - 0.030 - 0.020 * (x / 0.33) ** 2
    b.tube([(x, yr(x) - 0.045, 0.866) for x in np.linspace(-0.44, 0.44, 15)], 0.0125, 'metal_dark', segs=10)
    for sx in (-1, 1): b.tube([(sx * 0.43, yr(0.43) - 0.045, 0.866), (sx * 0.445, yr(0.43) - 0.075, fl(D.T_low(0.445, yr(0.43) - 0.10)) - 0.004)], 0.0085, 'metal_dark', segs=8)
    for x in xs:
        C = Vector((x, yr(x), zc)); M = T(C) @ Z2Y
        b.lathe([(0.014, -0.082), (0.040, -0.076), (0.060, -0.050), (R, -0.012), (R + 0.0035, 0.004), (R + 0.0020, 0.0095), (R - 0.004, 0.0100), (R - 0.0055, 0.004)], M, 'trim', segs=36)
        b.lathe([(R - 0.0055, 0.004), (R * 0.80, -0.012), (R * 0.50, -0.030), (0.001, -0.038)], M, 'lamp_reflector', segs=28).orient_last(FW)
        for k in range(4):                                                      # four small upright blocks: the stave again
            q = (k - 1.5) * 0.026; hh = 0.046 if k in (1, 2) else 0.034; b.box((0.0165, 0.010, hh * 2), T(C + Vector((q, -0.004, 0))), 'lamp_drive', bevel=0.003)
        b.box((0.028, 0.030, 0.050), T((x, yr(x) - 0.045, 0.872)), 'metal_dark', bevel=0.004)
        if x > 0: INFO['drive'].append(C) if abs(x) > 0.3 else None
        elif abs(x) > 0.3: INFO['drive'].append(C)
    b.done(sharp=40)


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
    for sx in (-1, 1):                                                          # pins that hold it down
        x, y = sx * 0.520, 1.930; z = S(x, y); n = Vector((0, 0.12, 1)).normalized(); M = T((x, y, z)) @ align_z(n)
        bn.lathe([(0.023, 0.0), (0.023, 0.0025), (0.019, 0.0035), (0.0005, 0.0035)], M, 'metal_dark', segs=20)
        bn.cyl(0.0048, 0.0042, 0.024, M @ T(0, 0, 0.012), 'metal_bright', segs=10)
        bn.tube([M @ Vector((-0.026, 0, 0.017)), M @ Vector((0.022, 0, 0.017)), M @ Vector((0.028, 0.006, 0.014)), M @ Vector((0.020, 0.010, 0.010))], 0.0016, 'metal_dark', segs=6)
        x, y = sx * 0.34, 1.130; bn.box((0.026, 0.018, 0.009), T((x, y, S(x, y) + 0.003)), 'trim', bevel=0.003)
    bn.done(sharp=40)


# ------------------------------------------------------------------ roof
def scoop():
    """a square scoop on the roof with nothing behind it but a fan"""
    S = lambda x, y: fl(D.T_roof(x, y)); yf, yr, w, h = 0.060, -0.430, 0.170, 0.072; b = MB('vent'); lift = 0.0005; import layout as LY
    st = [(yf, 1.0, 1.0), (yf - 0.05, 1.0, 1.02), (yf - 0.17, 0.99, 0.94), (yf - 0.32, 0.96, 0.58), (yr + 0.03, 0.93, 0.13), (yr, 0.92, 0.0)]
    A = ((1.07, 0.0), (1.045, 0.10), (1.0, 0.84), (0.965, 0.965), (0.90, 1.0), (0.45, 1.02), (0.0, 1.025))
    prof = lambda y, kx, kh, d=0.0: [(sg * (w - d) * kx * a, y, S(w * a, y) + lift + (h * kh - d) * c) for sg, a, c in [(-1, *q) for q in A] + [(1, *q) for q in A[-2::-1]]]
    P = [prof(*q) for q in st]; b.grid(P, 'paint').orient_last(lambda c: Vector((c.x * 0.4, 0, 0.05)))
    chart(b, lambda c, n, m: LY.uv_top(c.x, c.y) if n.z > abs(n.x) else (LY.SCOOP[0] + ((0.1 - c.y) if m.x > 0 else (c.y + 0.5)) * LY.S, LY.SCOOP[1] + (c.z - S(c.x, c.y) + (0.10 if m.x < 0 else 0.0)) * LY.S))
    lip = prof(yf, 1.0, 1.0, 0.007); b.grid([[(x, y + 0.001, z) for x, y, z in P[0]], [(x, y + 0.001, z) for x, y, z in lip]], 'paint').orient_last(FW); tint(b, 2)
    back = [(x, yf - 0.150, z) for x, y, z in lip]; b.grid([lip, back], 'underbody').orient_last(lambda c: Vector((-c.x, 0, -0.1)))
    b.grid([back, [(x, y, S(x, y) + 0.001) for x, y, _ in back]], 'underbody').orient_last(FW)
    b.grid([[(x, yf, S(x, yf) + 0.0012) for x, _, _ in lip], [(x, yf - 0.150, S(x, yf - 0.150) + 0.0012) for x, _, _ in lip]], 'underbody').orient_last(UP)
    # the ring of the fan and its cross
    C = Vector((0, yf - 0.060, S(0, yf - 0.06) + 0.0385)); M = T(C) @ Z2Y; R = 0.0325
    for x in (-0.085, 0.0, 0.085): b.lathe([(R + 0.004, -0.010), (R + 0.004, 0.010), (R, 0.012), (R, -0.010)], T((x, 0, -0.0007 * (x / 0.085) ** 2)) @ M, 'metal_bright', segs=24)
    b.done(sharp=40)
    f = MB('fan'); NODE_ORIGIN['fan'] = C                                        # the one in the middle turns; the other two only look as if
    def rotor(fb, M):
        fb.lathe([(0.008, -0.006), (0.008, 0.006), (0.005, 0.009), (0.0003, 0.010)], M, 'metal_bright', segs=12)
        for k in range(7):
            a = 2 * math.pi * k / 7; q = lambda r, da, z: M @ Vector((r * math.cos(a + da), r * math.sin(a + da), z)); fb.grid([[q(0.007, -0.30, 0.004), q(0.007, 0.30, -0.004)], [q(0.030, -0.12, 0.005), q(0.030, 0.42, -0.005)]], 'metal_bright')
    rotor(f, M); f.done(sharp=40); b = MB('vent')
    for x in (-0.085, 0.085): rotor(b, T((x, 0, -0.0007)) @ M)
    b.done(sharp=40)


def aerials(b):
    S = lambda x, y: fl(D.T_roof(x, y))
    for x, ln in ((-0.27, 0.36), (0.27, 0.25)):
        y = -0.560; z = S(x, y); b.lathe([(0.020, 0.0), (0.020, 0.004), (0.013, 0.014), (0.006, 0.020)], T((x, y, z)), 'trim', segs=16)
        b.tube([(x, y, z + 0.016), (x, y - ln * 0.10, z + ln * 0.5), (x, y - ln * 0.28, z + ln)], 0.0021, 'metal_dark', segs=6)


def sun_band(bb):
    """band across the top of the windscreen, on the outside of the glass; dark on the inside"""
    import layout
    u0, v0, u1, v1 = layout.SUN; H = 0.056; n = 20
    hit = lambda x, z: ray('gh', (x, 3, z), (0, -1, 0)); on = lambda q: q is not None and body.f_windscreen(q) < 0.004
    def top(x):
        lo, hi = 1.18, 1.45
        for _ in range(24): m = (lo + hi) / 2; lo, hi = (m, hi) if on(hit(x, m)[0]) and m < 1.42 else (lo, m)
        return lo
    xs = np.linspace(0, 0.36, 10); q2 = np.polyfit(xs ** 2, [top(x) for x in xs], 1); z_ = lambda x, t: fl(np.polyval(q2, x * x)) - H * t; P, UVS = [], []
    for t in (0.02, 0.35, 0.7, 1.0):                                         # every row ends at the pillar, the lower edge runs parallel to the roof
        xm = 0.38
        while on(hit(xm + 0.002, z_(xm + 0.002, t))[0]): xm += 0.002
        row = []; uvs = []
        for i in range(n + 1): x = xm * (2 * i / n - 1); q, nn = hit(x, z_(x, t)); row.append(q + nn * 0.0016); uvs.append((0.5 * (u0 + u1) - x / 1.24 * (u1 - u0), v1 + (v0 - v1) * (0.08 + 0.84 * t)))
        P.append(row); UVS.append(uvs)
    W = {tuple(round(c, 5) for c in q): u for r, s in zip(P, UVS) for q, u in zip(r, s)}
    bb.grid(P, 'paint').orient_last(lambda c: Vector((0, 1, 0.4)))
    for f in bb.last:
        for lp in f.loops: u, v = W[tuple(round(c, 5) for c in lp.vert.co)]; lp[bb.uv].uv = (-1.0 - u, v)
    bb.grid([[q - Vector((0, 0.0004, 0)) for q in r] for r in P], 'underbody').orient_last(lambda c: Vector((0, -1, -0.4)))


def side_bits(bb):
    for sx in (-1, 1):
        p, n = side_pt(sx, 0.880, 0.905); M = T(p) @ align_z(n) @ RZ(0)
        bb.box((0.022, 0.052, 0.008), T(p) @ RY(0), 'trim', bevel=0.003); bb.box((0.016, 0.044, 0.011), T(p + n * 0.0015), 'lamp_indicator', bevel=0.003)
    for tag, sx, yh, belt in (('FL', -1, -0.170, (0.690, -0.255)), ('FR', 1, -0.170, (0.690, -0.255)), ('RL', -1, -1.060, (-0.320, -1.200)), ('RR', 1, -1.060, (-0.320, -1.200))):
        b = MB('door_' + tag); zh = fl(D.z_up(yh)) - 0.045; p, n = side_pt(sx, yh, zh)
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


TZ = 0.906


def bow(x, s_):
    """the two ribbons of light behind: they cross in the middle and meet again at both ends"""
    return TZ + s_ * 0.0360 * math.sin(math.pi * x / 0.80)


def tail():
    """the band of light crosses the gap of the tailgate: its middle goes up with it, its ends stay on the body"""
    b = MB('lamps'); lid = MB('bootlid'); X = body.XT
    for sx in (-1, 1):
        lamp_panel(lid, [(0.0, 0.838), (X - 0.002, 0.838), (X - 0.002, 0.974), (0.0, 0.974)], 0.050, 'trim', sx, rear_pt, 13); lamp_panel(b, [(X + 0.002, 0.838), (0.70, 0.838), (0.812, 0.850), (0.812, 0.960), (0.70, 0.974), (X + 0.002, 0.974)], 0.050, 'trim', sx, rear_pt, 5)
    pieces = [(b, np.linspace(-0.792, -X - 0.0015, 8)), (lid, np.linspace(-X + 0.0015, X - 0.0015, 67)), (b, np.linspace(X + 0.0015, 0.792, 8))]; dep = lambda x, s_: 0.0165 + 0.0065 * s_ * (math.cos(math.pi * x / 0.80) if abs(x) < 0.4 else 0.0)
    for s_ in (-1, 1):                                                          # one passes over the other
        for (lo, hi, out, mat) in ((-0.0145, -0.0070, 0.0, 'lamp_tail'), (-0.0070, 0.0070, -0.0035, 'lamp_brake'), (0.0070, 0.0145, 0.0, 'lamp_tail')):
            for on, xs in pieces:
                r = []
                for x in xs:
                    z = bow(x, s_); p, _ = rear_pt(x, z); d = dep(x, s_) + out; r.append([(x, p.y + d, z + lo), (x, p.y + d, z + hi), (x, p.y + d + 0.010, z + hi), (x, p.y + d + 0.010, z + lo)])
                solid(on, r, mat)
    for sx in (-1, 1):                                                          # in the eyes of the bow
        for x0, x1, mat in ((0.250, 0.350, 'lamp_reverse'), (0.385, 0.545, 'lamp_indicator')):
            skin_bar(lid, [(sx * x, TZ) for x in np.linspace(x0, x1, 6)], 0.0075, 0.022, 0.010, mat, rear_pt)
        p, _ = rear_pt(sx * 0.60, TZ); INFO['brake_lamp'].append(p + Vector((0, -0.005, 0)))
    # high brake lamp under the lip, rain light in the heel
    r = []
    for x in np.linspace(-0.20, 0.20, 9): p, _ = rear_pt(x, 1.000); r.append([(x, p.y - 0.0022, 0.9955), (x, p.y - 0.0022, 1.0045), (x, p.y + 0.012, 1.0065), (x, p.y + 0.012, 0.9935)])
    solid(lid, r, 'lamp_brake'); INFO['brake_lamp'].append(Vector((0, rear_pt(0, 1.0)[0].y - 0.01, 1.0)))
    p, _ = rear_pt(0.0, 0.385); b.box((0.100, 0.020, 0.052), T((0, p.y - 0.002, 0.385)), 'trim', bevel=0.004); b.box((0.086, 0.010, 0.038), T((0, p.y - 0.0095, 0.385)), 'lamp_tail', bevel=0.002)
    b.done(sharp=40)
    p, n = rear_pt(0.0, 0.775); emblem(lid, T(p + n * 0.001) @ align_z(n), 0.044, depth=0.006)
    for sx in (-1, 1):                                                                # quick clips instead of a lock
        p, n = rear_pt(sx * 0.600, 0.735); lid.box((0.020, 0.050, 0.008), T(p + n * 0.003) @ align_z(n) @ RZ(0), 'metal_dark', bevel=0.003)
    lid.done(sharp=40); br = MB('bumper_R'); w, h = 0.44, 0.095
    Mp, yo, tb = plate_frame(rear_pt, 0.560, w + 0.01, h + 0.008, -1.0)
    br.box((w + 0.012, tb, h + 0.010), Mp @ T(0, yo + tb / 2, 0), 'trim', bevel=0.002); yq = yo - 0.0008
    br.quad([Mp @ Vector((-w / 2, yq, -h / 2)), Mp @ Vector((w / 2, yq, -h / 2)), Mp @ Vector((w / 2, yq, h / 2)), Mp @ Vector((-w / 2, yq, h / 2))], 'plate', uvs=[(0, 0), (1, 0), (1, 0.5), (0, 0.5)])
    br.done(sharp=40)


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
        b = MB('mirror_' + tag); y0 = 0.600; zb = fl(D.z_sh(y0)); p, n = side_pt(sx, y0, zb + 0.030, 'gh'); root = p.copy(); NODE_ORIGIN['mirror_' + tag] = root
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
        b = MB('flap_' + tag); y = sy * YW - 0.420; top = Vector((sx * 0.790, y, 0.352)); NODE_ORIGIN['flap_' + tag] = top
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
        R = D.RA + 0.016; P = []; xo = 0.80
        for a in np.linspace(rad(-25), rad(205), 34):
            yy = sy * YW + R * math.cos(a); zz = ZW + R * math.sin(a); xo = 0.860
            P.append([(sx * xx, yy, zz) for xx in (0.46, 0.62, 0.755, xo)])
        b.grid(P, 'underbody').orient_last(lambda q, c=c: Vector((0, c.y - q.y, c.z - q.z)))
        P = [[(sx * 0.46, sy * YW + yy, zz) for yy in (-R, 0, R)] for zz in (0.18, 0.5, ZW + R)]; b.grid(P, 'underbody').orient_last(lambda q, sx=sx: Vector((sx, 0, 0)))
    b.grid([[(xx, yy, 0.200) for xx in (-0.74, 0, 0.74)] for yy in (-0.94, 0.0, 0.95)], 'underbody').orient_last(lambda q: Vector((0, 0, -1)))          # the battery: one flat floor
    b.grid([[(xx, yy, 0.200) for xx in (-0.46, 0, 0.46)] for yy in (-1.40, -0.94)], 'underbody').orient_last(lambda q: Vector((0, 0, -1)))
    for yy in np.linspace(-0.80, 0.80, 5): b.box((1.30, 0.030, 0.010), T((0, yy, 0.198)), 'metal_dark', bevel=0.003)
    b.done(sharp=40)


def build_all(shape=False):
    for tag in WHEELS: wheel(tag)
    suspension(); aero.build_all(); bb = nose(); pods(); bonnet(); scoop(); aerials(bb); sun_band(bb); side_bits(bb); bb.done(sharp=40); tail(); mirrors(); wiper('R', 0.400, -0.02, 0.47); wiper('L', -0.110, -0.52, 0.46); flaps()
