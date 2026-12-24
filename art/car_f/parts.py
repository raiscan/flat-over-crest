"""Exterior of the Dado: lamps, grilles, vents, wing, mirrors, wipers, everything that is bolted on."""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix
import design as D
import body
from builder import *
from common import sstep, get_mat
from parts_wheel import wheel, WHEELS, NODE_ORIGIN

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


# ------------------------------------------------------------------ the badge: a die seen on its corner
def emblem(b, M, R=0.030, field='trim', line='metal_bright', depth=0.004):
    """local Z faces the viewer, local Y is up: a hexagon that is a die, one, two and three pips"""
    hexa = lambda r: [Vector((r * math.cos(rad(90 + 60 * k)), r * math.sin(rad(90 + 60 * k)), 0)) for k in range(6)]
    o = hexa(R); W = lambda q, z: M @ (q + Vector((0, 0, z)))
    zc = (M.to_3x3() @ Vector((0, 0, 1))).normalized()
    loop_strip(b, [[W(q, -depth) for q in o], [W(q, depth * 0.4) for q in o], [W(q * 0.965, depth * 0.55) for q in o]], field, caps=False)
    cen = M @ Vector((0, 0, 0)); b.orient_last(lambda c: (c - cen) - zc * ((c - cen).dot(zc) - 0.002))
    b.quad([W(q * 0.965, depth * 0.55) for q in o[:4]], field); b.orient_last(lambda c: zc)
    b.quad([W(q * 0.965, depth * 0.55) for q in (o[3], o[4], o[5], o[0])], field); b.orient_last(lambda c: zc)
    bars = [(o[k] * 0.90, o[(k + 1) % 6] * 0.90) for k in range(6)] + [(Vector((0, 0, 0)), o[k] * 0.90) for k in (1, 3, 5)]
    for p, q in bars:
        b.tube([W(p, depth * 0.62), W(q, depth * 0.62)], R * 0.050, line, segs=6)
    ax = {1: o[1] * 0.9, 3: o[3] * 0.9, 5: o[5] * 0.9}
    def pip(u, v, s, t):                      # place on the face spanned by corners u and v
        p = ax[u] * s + ax[v] * t
        b.lathe([(R * 0.085, depth * 0.55), (R * 0.080, depth * 0.95), (0.0004, depth * 1.05)], M @ T(p), line, segs=10)
    pip(1, 5, 0.5, 0.5)
    for s in (0.28, 0.72): pip(1, 3, s, 1 - s)
    for s in (0.22, 0.5, 0.78): pip(3, 5, s, s)


# ------------------------------------------------------------------ nose
LAMPS = [(0.592, 'lamp_head'), (0.447, 'lamp_drive')]
ZL = 0.667
RL = 0.0575


def lamp_unit(b, g, sx, cx, kind):
    x = sx * cx; p, n = front_pt(x, ZL); yaw = -sx * 0.10 * (cx - 0.35)
    C = Vector((x, p.y - 0.012, ZL)); M = T(C) @ RZ(yaw) @ Z2Y                      # local z forward, x right, y down
    N = 48; hw = 0.0685; rc = 0.013
    def sq(k, grow=0.0):
        a = 2 * math.pi * k / N; h = hw + grow; c, s_ = math.cos(a), math.sin(a); t = h / max(abs(c), abs(s_)); q = [c * t, s_ * t]
        m = h - rc
        if abs(q[0]) > m and abs(q[1]) > m:                                            # rounded corner
            u, v = math.copysign(m, q[0]), math.copysign(m, q[1]); A = 1; B = c * u + s_ * v; Cc = u * u + v * v - rc * rc; t = B + math.sqrt(max(0, B * B - A * Cc)); q = [c * t, s_ * t]
        return q
    ci = lambda k, r, z: M @ Vector((r * math.cos(2 * math.pi * k / N), r * math.sin(2 * math.pi * k / N), z))
    rings = [[M @ Vector((*sq(k, 0.002), -0.030)) for k in range(N)], [M @ Vector((*sq(k, 0.0), -0.004)) for k in range(N)], [M @ Vector((*sq(k, -0.004), 0.0)) for k in range(N)],
             [ci(k, RL + 0.0065, 0.0005) for k in range(N)], [ci(k, RL + 0.0035, -0.003) for k in range(N)], [ci(k, RL + 0.0025, -0.014) for k in range(N)]]
    loop_strip(b, rings, 'trim', caps=False); b.orient_last(lambda c: Vector((0, 1, 0)) + (c - C) * (2.0 if (c - C).length > 0.063 else -4.0))
    b.lathe([(RL + 0.0030, -0.0130), (RL + 0.0030, -0.0085), (RL + 0.0008, -0.0065), (RL - 0.0018, -0.0085), (RL - 0.0020, -0.0130)], M, 'metal_bright', segs=48); b.orient_last(FW)
    R = RL - 0.0010
    b.lathe([(R, -0.012), (R * 0.95, -0.022), (R * 0.80, -0.037), (R * 0.56, -0.050), (R * 0.30, -0.058), (0.012, -0.060)], M, 'lamp_reflector', segs=40).orient_last(FW)
    # bulb with a shield on three feet
    b.cyl(0.0085, 0.0070, 0.030, M @ T(0, 0, -0.045), kind, segs=14)
    b.lathe([(0.0145, -0.031), (0.0145, -0.023), (0.0120, -0.0190), (0.0005, -0.0178)], M, 'metal_bright', segs=18).orient_last(FW)
    for k in range(3):
        a = rad(90 + 120 * k); b.tube([M @ Vector((0.014 * math.cos(a), 0.014 * math.sin(a), -0.024)), M @ Vector((0.040 * math.cos(a), 0.040 * math.sin(a), -0.034))], 0.0013, 'metal_bright', segs=5)
    # a softly glowing inner bowl so that the lit lamp fills its glass
    b.lathe([(R * 0.62, -0.0470), (R * 0.42, -0.0540), (0.014, -0.0580)], M, kind, segs=32).orient_last(FW)
    lens = [(R + 0.0010, -0.0105), (R * 0.985, -0.0075), (R * 0.86, -0.0035), (R * 0.62, 0.0005), (R * 0.32, 0.0026), (0.0005, 0.0032)]
    g.lathe(lens, M, 'lamp_glass', segs=40).orient_last(FW)
    INFO['head' if kind == 'lamp_head' else 'drive'].append(M @ Vector((0, 0, 0.0)))


def nose():
    b = MB('lamps'); g = MB('lamps_glass'); bb = MB('body'); bf = MB('bumper_F')
    xs = np.linspace(-0.680, 0.680, 41)
    # black back panel, then in the middle a radiator behind five deep vanes
    bb.grid(skin_grid(xs, (0.585, 0.62, 0.66, 0.70, 0.750), 0.092, zc=ZL), 'trim').orient_last(FW)
    xm = np.linspace(-0.368, 0.368, 23)
    bb.grid(skin_grid(xm, np.linspace(0.594, 0.740, 5), 0.030, zc=ZL), 'mesh', uvfn=lambda c: (c.x * 40, c.z * 40)).orient_last(FW)
    for k in range(5):
        z = 0.6135 + 0.0268 * k
        strake(bb, xm, z, [(0.0085, -0.0046), (0.0070, 0.0), (0.0085, 0.0046), (0.034, 0.0060), (0.034, -0.0060)], 'trim')
    for sx in (-1, 1):
        p, _ = front_pt(sx * 0.372, ZL); bb.box((0.007, 0.034, 0.143), T((sx * 0.3715, p.y - 0.026, ZL)), 'trim', bevel=0.002)
        for cx, kind in LAMPS: lamp_unit(b, g, sx, cx, kind)
    p, _ = front_pt(-0.262, ZL); emblem(bb, T((-0.262, p.y - 0.0035, ZL)) @ RZ(0.03) @ Z2Y @ RZ(math.pi), 0.0410, depth=0.0055)
    # indicator units in the corners of the bumper: an amber lens just inside its frame; it has no clear cover, because the game lights every clear cover at the front together with the head lamps
    me = body.KEEP.get('lampglass')
    if me is not None:
        bm = bmesh.new(); bm.from_mesh(me); cn = bm.verts.layers.float_vector.get('cn')
        for f in bm.faces:
            fr = f.calc_center_median().y > 0; vs = [b.bm.verts.new(v.co - Vector(v[cn]) * (0.0035 if fr else 0.026)) for v in f.verts]
            nf = b.bm.faces.new(vs); nf.material_index = b.mi('lamp_indicator' if fr else 'trim'); nf.smooth = True; nf[b.born] = 1; nf[b.fixed] = 1
        bm.free(); bmesh.ops.remove_doubles(b.bm, verts=b.bm.verts, dist=1e-6); b.adopt()
    # ---- bumper: everything behind the slots
    MZ = (0.300, 0.452)
    bf.grid(skin_grid(np.linspace(-0.29, 0.29, 15), np.linspace(MZ[0] - 0.012, MZ[1] + 0.012, 4), 0.040, zc=0.40), 'mesh', uvfn=lambda c: (c.x * 40, c.z * 40)).orient_last(FW)
    p0, _ = front_pt(0, 0.38); y0 = p0.y - 0.105
    for k in range(11): bf.box((0.52, 0.03, 0.0065), T((0, y0, 0.307 + k * 0.0138)), 'metal_bright')
    bf.box((0.52, 0.012, 0.170), T((0, y0 - 0.012, 0.376)), 'metal_dark')
    for sx in (-1, 1): bf.box((0.045, 0.05, 0.175), T((sx * 0.284, y0 - 0.005, 0.376)), 'metal_bright', bevel=0.012)
    bf.box((1.36, 0.01, 0.300), T((0, y0 - 0.055, 0.405)), 'underbody')
    bf.grid([[(x, y0 - 0.052 + (front_pt(x, 0.553)[0].y - 0.004 - y0 + 0.052) * t, 0.553) for t in (0.0, 0.5, 1.0)] for x in np.linspace(-0.679, 0.679, 15)], 'underbody').orient_last(lambda p: Vector((0, 0, -1)))      # its lid: from below one looked over the plate and out through the bonnet
    blade = [(0.006, -0.0050), (0.0045, 0.0), (0.006, 0.0050), (0.036, 0.0100), (0.036, 0.0010)]
    for z in (0.350, 0.402): strake(bf, np.linspace(-0.276, 0.276, 15), z, blade, 'trim')
    for sx in (-1, 1):
        xr = np.linspace(0.308, 0.640, 11) * sx
        for z in (0.326, 0.353, 0.380, 0.407, 0.434): strake(bf, xr, z, blade, 'trim')
        bf.grid(skin_grid(xr, (0.29, 0.36, 0.46), 0.046, zc=0.40), 'mesh', uvfn=lambda c: (c.x * 40, c.z * 40)).orient_last(FW)
        xr = np.linspace(0.262, 0.600, 11) * sx
        bf.grid(skin_grid(xr, (0.478, 0.508, 0.538), 0.022, zc=0.508), 'mesh', uvfn=lambda c: (c.x * 40, c.z * 40)).orient_last(FW)
        for x in (0.3170, 0.3665, 0.4940, 0.5435):                                          # upright ribs: a row of little squares
            p, _ = front_pt(sx * x, 0.508); bf.box((0.0070, 0.030, 0.050), T((sx * x, p.y - 0.019, 0.508)), 'trim', bevel=0.002)
    # number plate in the middle, over the mouth
    w, h = 0.400, 0.086
    Mp, yo, tb = plate_frame(front_pt, 0.5090, w + 0.01, h + 0.008, 1.0)
    bf.box((w + 0.012, tb, h + 0.010), Mp @ T(0, yo - tb / 2, 0), 'trim', bevel=0.002); yq = yo + 0.0008
    bf.quad([Mp @ Vector((w / 2, yq, -h / 2)), Mp @ Vector((-w / 2, yq, -h / 2)), Mp @ Vector((-w / 2, yq, h / 2)), Mp @ Vector((w / 2, yq, h / 2))], 'plate', uvs=[(0, 0.5), (1, 0.5), (1, 1), (0, 1)])
    # splitter lip in one piece round the corner, with two stays; towing eye
    ring = []; pts = [(fl(x), fl(y), n) for (x, y), n in zip(D.low_wall(np.zeros(len(D.C0)))[:, :2], D.N0) if y > 1.72]
    half = [(x, y, n) for x, y, n in pts]; line = [(-x, y, (-n[0], n[1])) for x, y, n in half[::-1]] + half[1:]
    for x, y, n in line:
        f = 0.032 * max(0.0, min(1.0, (y - 1.72) / 0.10)); ring.append([(x + n[0] * (f + a), y + n[1] * (f + a), z) for a, z in ((-0.030, 0.226), (-0.004, 0.2245), (0.0, 0.2180), (-0.004, 0.2115), (-0.045, 0.2115))])
    loop_strip(bf, ring, 'trim')
    p, _ = front_pt(0.30, 0.245); bf.box((0.020, 0.10, 0.030), T((0.292, p.y - 0.045, 0.262)), 'caliper', bevel=0.004)
    bf.tube([(0.292, p.y - 0.004 + 0.030 * math.cos(t), 0.258 + 0.030 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 18)], 0.0075, 'caliper', segs=8, caps=False)
    b.done(sharp=40); g.done(sharp=60); bf.done(sharp=40)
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
        x0, y0 = V[0]; x1, y1 = V[2]
        for sx in (-1, 1):
            q = lambda x, y, d: (sx * x, y, S(x, y) - d)
            bn.grid([[q(x, y, 0.029) for x in (x0 - .004, (x0 + x1) / 2, x1 + .004)] for y in (y0 - .004, (y0 + y1) / 2, y1 + .004)], 'mesh', uvfn=lambda c: (c.x * 40, c.y * 40)).orient_last(UP)
            bn.grid([[q(x, y, 0.060) for x in (x0 - .02, x1 + .02)] for y in (y0 - .02, y1 + .02)], 'underbody').orient_last(UP)
            n = max(3, int(round((y1 - y0) / 0.0265)))
            for k in range(n):                                                          # slanted louvres that open backwards, their upper edges level with the skin
                y = y0 + (k + 0.5) * (y1 - y0) / n; rings = []
                for x in np.linspace(x0 + 0.0035, x1 - 0.0035, 5): rings.append([(sx * x, y + dy, S(x, y) + dz) for dy, dz in ((-0.0085, -0.0024), (-0.0095, -0.0002), (-0.0065, 0.0004), (0.0105, -0.0150), (0.0100, -0.0172))])
                loop_strip(bn, rings, 'trim')
            fr = [(x0, y0), (x1, y0), (x1, y1), (x0, y1), (x0, y0)]; pts = []
            for (a, c), (a2, c2) in zip(fr, fr[1:]): pts += [(a + (a2 - a) * t, c + (c2 - c) * t) for t in (0.06, 0.35, 0.65, 0.94)]
            pts.append(pts[0]); bn.tube([(sx * a, c, S(a, c) + 0.0006) for a, c in pts], 1.0, 'trim', segs=6, caps=False, squash=(0.0026, 0.0052))
    for sx in (-1, 1):
        x, y = sx * 0.545, 1.765; z = S(x, y); n = Vector((0, 0.10, 1)).normalized(); M = T((x, y, z)) @ align_z(n)
        bn.lathe([(0.023, 0.0), (0.023, 0.0025), (0.019, 0.0035), (0.0005, 0.0035)], M, 'metal_bright', segs=20)
        bn.cyl(0.0048, 0.0042, 0.024, M @ T(0, 0, 0.012), 'metal_bright', segs=10)
        bn.tube([M @ Vector((-0.026, 0, 0.017)), M @ Vector((0.022, 0, 0.017)), M @ Vector((0.028, 0.006, 0.014)), M @ Vector((0.020, 0.010, 0.010))], 0.0016, 'metal_dark', segs=6)
        x, y = sx * 0.30, 0.885; bn.box((0.026, 0.018, 0.009), T((x, y, S(x, y) + 0.003)), 'trim', bevel=0.003)
    bn.done(sharp=40)


# ------------------------------------------------------------------ roof
def roof(bb):
    # flat-topped air scoop, folded from sheet: three faces, open to the front
    S = lambda x, y: fl(D.T_roof(x, y)); yf, yr, w, h = -0.10, -0.42, 0.150, 0.040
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
    for x, ln in ((-0.32, 0.40), (0.32, 0.27)):
        y = -1.02; z = S(x, y); b.lathe([(0.020, 0.0), (0.020, 0.004), (0.013, 0.014), (0.006, 0.020)], T((x, y, z)), 'trim', segs=16)
        b.tube([(x, y, z + 0.016), (x, y - ln * 0.10, z + ln * 0.5), (x, y - ln * 0.28, z + ln)], 0.0021, 'metal_dark', segs=6)
    # rain gutters: up the screen pillar and along the edge of the roof
    for sx in (-1, 1):
        pts = []
        for t in np.linspace(0.04, 0.88, 9):
            q = D.gh_wall(np.full(len(D.GB3), t))[D.GA1]; p, n = side_pt(sx, fl(q[1]) - 0.012, fl(q[2]), 'gh')
            if p is not None: pts.append(p + n * 0.0025)
        for y in np.linspace(0.05, -1.50, 14):
            p, n = side_pt(sx, y, body.RAILZ(y) - 0.021, 'gh')
            if p is not None: pts.append(p + n * 0.0028)
        b.tube(pts, 1.0, 'trim', segs=6, squash=(0.0062, 0.0040))
    # quick filler on the right rear pillar
    p, n = side_pt(1, -1.440, 1.075, 'gh'); M = T(p) @ align_z(n)
    b.lathe([(0.052, -0.004), (0.052, 0.004), (0.047, 0.0075), (0.041, 0.0065), (0.040, 0.003), (0.0005, 0.0045)], M, 'metal_dark', segs=36)
    b.box((0.052, 0.013, 0.009), M @ T(0, 0, 0.0075), 'metal_bright', bevel=0.003)
    for k in range(6): a = rad(60 * k + 30); b.lathe([(0.0036, 0.0060), (0.0033, 0.0092), (0.0004, 0.0092)], M @ T(0.0440 * math.cos(a), 0.0440 * math.sin(a), 0), 'metal_bright', segs=6)


def side_bits(bb):
    for sx in (-1, 1):
        p, n = side_pt(sx, 0.665, 0.700); M = T(p) @ align_z(n) @ RZ(0)
        bb.box((0.022, 0.052, 0.008), T(p) @ RY(0), 'trim', bevel=0.003); bb.box((0.016, 0.044, 0.011), T(p + n * 0.0015), 'lamp_indicator', bevel=0.003)
    for tag, sx, yh, belt in (('FL', -1, -0.165, (0.545, -0.2553)), ('FR', 1, -0.165, (0.545, -0.2553)), ('RL', -1, -0.985, (-0.2647, -1.262)), ('RR', 1, -0.985, (-0.2647, -1.262))):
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


CH = [(0.552, 0.652, 0.7085, 0.768, 'lamp_tail', True), (0.664, 0.730, 0.7085, 0.768, 'lamp_indicator', False), (0.552, 0.600, 0.638, 0.6975, 'lamp_reverse', False), (0.612, 0.730, 0.638, 0.6975, 'lamp_brake', True)]


def tail():
    b = MB('lamps')
    for sx in (-1, 1):
        for x0, x1, z0, z1, mat, vert in CH:
            c = chamber(b, sx, x0, x1, z0, z1, mat, vert)
            if mat == 'lamp_brake': INFO['brake_lamp'].append(c + Vector((0, -0.01, 0)))
    yb = fl(D.gr_rear(0.0)) + 0.012; zb = fl(D.T_roof(0.0, yb)) - 0.082                 # high brake lamp inside the glass
    b.box((0.30, 0.03, 0.028), T((0, yb, zb)), 'trim', bevel=0.004); b.box((0.27, 0.004, 0.018), T((0, yb - 0.016, zb)), 'lamp_brake'); INFO['brake_lamp'].append(Vector((0, yb - 0.02, zb)))
    b.done(sharp=40)
    bt = MB('bootlid'); br = MB('bumper_R'); w, h = 0.52, 0.11                              # the plate sits low in the bumper: the tailgate belongs to the name
    Mp, yo, tb = plate_frame(rear_pt, 0.440, w + 0.01, h + 0.008, -1.0)
    br.box((w + 0.012, tb, h + 0.010), Mp @ T(0, yo + tb / 2, 0), 'trim', bevel=0.002); yq = yo - 0.0008
    br.quad([Mp @ Vector((-w / 2, yq, -h / 2)), Mp @ Vector((w / 2, yq, -h / 2)), Mp @ Vector((w / 2, yq, h / 2)), Mp @ Vector((-w / 2, yq, h / 2))], 'plate', uvs=[(0, 0), (1, 0), (1, 0.5), (0, 0.5)])
    p, n = rear_pt(0, 0.520); br.box((0.24, 0.026, 0.018), T(p + Vector((0, -0.006, 0))), 'trim', bevel=0.006)      # two plate lamps in a small hood
    for x in (-0.075, 0.075): br.box((0.045, 0.014, 0.006), T(p + Vector((x, -0.008, -0.0105))), 'lamp_glass')
    p, n = rear_pt(0, 0.600); bt.box((0.26, 0.022, 0.016), T(p + Vector((0, -0.005, 0))), 'trim', bevel=0.006)      # grip of the tailgate
    p, n = rear_pt(0.0, 0.858); emblem(bt, T(p + n * 0.002) @ align_z(n), 0.036, depth=0.005)
    # rear wiper parked along the foot of the glass
    y = lambda x: fl(D.gb_rear(x)); g_ = lambda x, up: (lambda q: q[0] + q[1] * 0.010)(rear_glass(x, up))
    piv = rear_glass(0.02, 0.012); bt.lathe([(0.020, -0.006), (0.0195, 0.010), (0.0150, 0.019), (0.0004, 0.022)], T(piv[0]) @ align_z(piv[1]), 'trim', segs=18)
    pts = [g_(x, 0.060) for x in np.linspace(-0.10, 0.36, 9)]; bt.tube(pts, 1.0, 'trim', segs=6, squash=(0.0070, 0.0042))
    bt.tube([piv[0] + piv[1] * 0.018, g_(0.08, 0.050) + piv[1] * 0.012, pts[5] + piv[1] * 0.007], 1.0, 'trim', segs=6, squash=(0.0052, 0.0085), scale=[1.2, 1.0, 0.7])
    for sx in (-1, 1):                                                                # hinges and spring stays of the tailgate
        q, n2 = rear_glass(sx * 0.42, 0.395); bt.box((0.070, 0.035, 0.012), T(q + n2 * 0.004) @ RX(-0.5), 'trim', bevel=0.004)
    bt.done(sharp=40)
    for sx in (-1, 1):
        xr = np.linspace(0.285, 0.690, 13) * sx
        br.grid(skin_grid(xr, (0.390, 0.435, 0.480), 0.040, rear_pt, zc=0.435), 'mesh', uvfn=lambda c: (c.x * 40, c.z * 40)).orient_last(BW)
        br.grid(skin_grid(xr, (0.380, 0.435, 0.490), 0.075, rear_pt, zc=0.435), 'underbody').orient_last(BW)
        for z in (0.4215, 0.4485): strake(br, xr[1:-1], z, [(0.006, -0.0040), (0.0045, 0.0), (0.006, 0.0040), (0.034, 0.0075), (0.034, 0.0)], 'trim', rear_pt)
        p, n = rear_pt(sx * 0.585, 0.332); br.box((0.130, 0.012, 0.030), T(p) @ RZ(-sx * 0.05), 'trim', bevel=0.003); br.box((0.118, 0.014, 0.020), T(p + Vector((0, -0.0015, 0))) @ RZ(-sx * 0.05), 'lamp_tail', bevel=0.002)
    strake(br, np.linspace(-0.70, 0.70, 27), 0.560, [(-0.002, -0.004), (-0.0035, 0.0), (0.0, 0.0045), (0.03, 0.0045), (0.03, -0.004)], 'trim', rear_pt)
    p, _ = rear_pt(0.33, 0.30); br.tube([(0.335, p.y + 0.004 + 0.030 * math.cos(t), 0.262 + 0.030 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 18)], 0.0075, 'caliper', segs=8, caps=False)
    br.done(sharp=40)
    INFO['exhaust'].append(Vector((-0.40, -1.930, 0.222)))


def rear_glass(x, up):
    """point on the tailgate glass, `up` metres above its foot"""
    z = fl(D.T_low(x, fl(D.gb_rear(x)))) + up; loc, nor = ray('gh', (x, -5, z), (0, 1, 0)); return loc, nor


# ------------------------------------------------------------------ roof spoiler, mirrors, wipers, flaps
def foil(xs, chord, zc, yl, aoa, th=0.13, camber=-0.035, N=9):
    up, lo, pts = [], [], []
    for i in range(N + 1):
        s = 0.5 * (1 - math.cos(math.pi * i / N)); yt = 5 * th * (0.2969 * math.sqrt(s) - 0.126 * s - 0.3516 * s ** 2 + 0.2843 * s ** 3 - 0.1036 * s ** 4); cam = camber * 4 * s * (1 - s); up.append((s, cam + yt)); lo.append((s, cam - yt))
    ca, sa = math.cos(aoa), math.sin(aoa)
    for s, t in up + lo[::-1][1:-1]: pts.append((xs, yl - (s * ca - t * sa) * chord, zc + (s * sa + t * ca) * chord))
    return pts


def wing():
    """adjustable blade along the top edge of the tailgate: three stands with a row of holes"""
    b = MB('wing'); zr = fl(D.T_roof(0, -1.50)); org = Vector((0, -1.53, zr)); NODE_ORIGIN['wing'] = org; HS = 0.560; A = rad(11)
    yl = lambda x: -1.500 + 0.020 * abs(x / HS) ** 2.4; zl = lambda x: zr + 0.046 - 0.014 * abs(x / HS) ** 2.4
    ch = lambda x: 0.215
    loop_strip(b, [foil(x, ch(x), zl(x), yl(x), A) for x in np.linspace(-HS, HS, 17)], 'paint'); bmesh.ops.recalc_face_normals(b.bm, faces=b.last)
    for f in b.last: f[b.fixed] = 1
    strake_ = [[(x, yl(x) - ch(x) * math.cos(A) + dy, zl(x) + ch(x) * math.sin(A) + dz) for dy, dz in ((0.004, -0.004), (-0.004, -0.004), (-0.004, 0.012), (0.0, 0.012))] for x in np.linspace(-HS + 0.004, HS - 0.004, 17)]
    loop_strip(b, strake_, 'trim')
    for sx in (-1, 1):                                                                # flat end fins with clipped corners
        x = sx * (HS + 0.004); y0, z0 = yl(HS), zl(HS); o = [(0.012, -0.010), (0.012, 0.012), (-0.075, 0.040), (-0.222, 0.070), (-0.236, 0.060), (-0.236, 0.000), (-0.200, -0.032), (-0.050, -0.030)]
        loop_strip(b, [[(x + sx * t, y0 + dy, z0 + dz) for dy, dz in o] for t in (-0.004, 0.004)], 'paint'); bmesh.ops.recalc_face_normals(b.bm, faces=b.last)
        for f in b.last: f[b.fixed] = 1
    for x in (-0.36, 0.0, 0.36):
        S = lambda y: fl(D.T_roof(x, y)); yb = -1.565
        o = [(-1.445, S(-1.445) - 0.002), (-1.545, S(-1.545) - 0.006), (-1.600, zl(x) + 0.010), (-1.585, zl(x) + 0.018), (-1.520, zl(x) - 0.002)]
        loop_strip(b, [[(x + t, y, z) for y, z in o] for t in (-0.0050, 0.0050)], 'trim'); bmesh.ops.recalc_face_normals(b.bm, faces=b.last)
        b.box((0.046, 0.108, 0.005), T((x, -1.495, S(-1.495) + 0.0015)) @ RX(math.atan2(S(-1.445) - S(-1.545), 0.10)), 'trim', bevel=0.0018)
        for k in range(3):
            for sx in (-1, 1): b.cyl(0.0040, 0.0040, 0.0022, T((x + sx * 0.0058, -1.535 - 0.011 * k, zr + 0.026 + 0.006 * k)) @ Z2X, 'metal_bright', segs=8)
    b.done(sharp=35)


def rrect(w, h, r, n=5):
    out = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(n + 1): a = rad(a0 + 90 * k / n); out.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return out


def mirrors():
    for tag, sx in (('L', -1), ('R', 1)):
        b = MB('mirror_' + tag); y0 = 0.500; p, n = side_pt(sx, y0, fl(D.z_sh(y0)) + 0.050, 'gh'); root = p.copy(); NODE_ORIGIN['mirror_' + tag] = root
        # black foot filling the corner of the window, short arm, square-edged head
        b.box((0.016, 0.105, 0.085), T(p + n * 0.002), 'trim', bevel=0.006)
        H = Vector((root.x + sx * 0.148, y0 + 0.030, root.z + 0.022)); M = T(H) @ RZ(-sx * 0.10)
        b.tube([root + Vector((0, 0, -0.010)), root + Vector((sx * 0.040, 0.012, -0.012)), H + Vector((-sx * 0.062, 0.004, -0.020))], 1.0, 'trim', segs=10, squash=(0.0130, 0.0230))
        o = rrect(0.176, 0.104, 0.020)
        R = lambda k, y, dz=0.0: [M @ Vector((x * k, y, z * k + dz)) for x, z in o]
        loop_strip(b, [R(1.0, -0.030), R(1.0, 0.004), R(0.965, 0.026), R(0.88, 0.044), R(0.70, 0.056), R(0.40, 0.061)], 'paint', caps=False); cc = Vector(H); b.orient_last(lambda c: c - cc + Vector((0, 0.02, 0))); b.quad(R(0.40, 0.061), 'paint'); b.orient_last(FW)
        loop_strip(b, [R(1.0, -0.030), R(0.975, -0.0325), R(0.945, -0.0320), R(0.935, -0.026)], 'trim', caps=False); b.orient_last(BW)
        b.quad(R(0.940, -0.0265), 'mirror'); b.orient_last(BW); b.done(sharp=40)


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
    W, H, t = 0.245, 0.262, 0.007; nk, ni = 6, 4; u0, v0, u1, v1 = layout.FLAPS; e = 3.0 / 4096
    for tag, (sx, sy) in WHEELS.items():
        b = MB('flap_' + tag); y = sy * YW - 0.412; top = Vector((sx * 0.752, y, 0.352)); NODE_ORIGIN['flap_' + tag] = top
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
def closed_floor(b, z=0.237):
    """a black plate from skin to skin just above the floor and the skid plates, open only for the four wheels, with a rim down to the lower edge of the skin:
    the game does not draw the back of a surface, and a car that lies on its side must not be hollow"""
    R = (D.RA + 0.018) * math.cos(rad(11)); a, c = YW - R, YW + R; down = lambda p: Vector((0, 0, -1)); inward = lambda p: Vector((-p.x, 0, 0))
    def low(hit):                                                                   # height of the lower edge of the skin along one ray, and the skin a little above it
        h = 0.36
        while h > 0.196 and hit(h - 0.004) is not None: h -= 0.004
        return h, hit(max(z, h + 0.022) + 0.004), hit(h + 0.0015)
    # between the wheels
    P, L = [], []
    for y in np.linspace(-a, a, 17):
        h, p, e = low(lambda q, y=float(y): side_pt(1, y, q)[0]); q = abs(p.x) - 0.004; P.append([(x, y, z) for x in (-q, -0.463, 0.0, 0.463, q)]); L.append((q, y, h + 0.001, abs((e or p).x) - 0.003))
    b.grid(P, 'underbody').orient_last(down)
    for sx in (-1, 1): b.grid([[(sx * q, y, z), (sx * k, y, h)] for q, y, h, k in L], 'underbody').orient_last(inward)
    # between the wheel houses, and the walls beside them
    for sy in (-1, 1):
        b.grid([[(x, sy * y, z) for x in (-0.463, 0.0, 0.463)] for y in (a, YW, c)], 'underbody').orient_last(down)
        for sx in (-1, 1):
            b.grid([[(sx * 0.459, sy * y, h) for h in (0.180, z)] for y in (a, YW, c)], 'underbody').orient_last(inward)
            b.grid([[(sx * x, sy * (a + 0.0006), h) for h in (0.204, z)] for x in (0.463, 0.66, 0.868)], 'underbody').orient_last(lambda p, sy=sy: Vector((0, sy, 0)))
    # from the wheels to the ends of the car
    for sy, pt in ((-1, rear_pt), (1, front_pt)):
        def hit(q, x):
            p, _ = pt(x, q); return p if p is not None and p.y * sy > 1.5 else None
        C, L = [], []
        for x in np.linspace(-0.862, 0.862, 27):
            h, p, e = low(lambda q, x=float(x): hit(q, x)); ze = max(z, h + 0.022); ye = p.y - sy * 0.004; C.append([(x, sy * c + (ye - sy * c) * t, z + (ze - z) * t * t) for t in (0.0, 0.33, 0.67, 1.0)]); L.append([(x, ye, ze), (x, (e or p).y - sy * 0.003, h + 0.001)])
        b.grid(C, 'underbody').orient_last(down); b.grid(L, 'underbody').orient_last(lambda p: Vector((-p.x * 0.6, -p.y, 0)))


def suspension():
    b = MB('underbody')
    for tag, (sx, sy) in WHEELS.items():
        c = Vector((sx * XW, sy * YW, ZW)); top = Vector((sx * 0.510, sy * YW - 0.02 * sy, 0.70 if sy > 0 else 0.76)); bot = c + Vector((-sx * 0.195, 0, 0.08)); ax = (top - bot).normalized()
        b.tube([bot, bot + ax * 0.186], 0.028, 'metal_bright', segs=14); b.tube([bot + ax * 0.186, top], 0.020, 'metal_dark', segs=10); Ma = T(bot + ax * 0.19) @ align_z(ax)
        b.tube([Ma @ Vector((0.058 * math.cos(t), 0.058 * math.sin(t), 0.20 * t / (2 * math.pi * 6))) for t in np.linspace(0, 2 * math.pi * 6, 72)], 0.0068, 'metal_dark', segs=6)
        b.cyl(0.066, 0.066, 0.012, T(bot + ax * 0.185) @ align_z(ax), 'metal_dark', segs=20); hub = c + Vector((-sx * 0.09, 0, -0.105))
        for dy in (-0.16, 0.14): b.tube([hub, Vector((sx * 0.27, sy * YW + dy, 0.230))], 0.016, 'metal_dark', segs=8)
        b.tube([c + Vector((-sx * 0.06, 0, 0)), Vector((sx * 0.16, sy * YW, ZW + 0.01))], 0.017, 'metal_dark', segs=10); b.tube([c + Vector((-sx * 0.09, -0.11 * sy, 0.0)), Vector((sx * 0.22, sy * YW - 0.13 * sy, ZW))], 0.009, 'metal_bright', segs=6)
        b.sphere(0.075, T(Vector((0, sy * YW, ZW + 0.02))), 'metal_dark', u=14, v=8, scale=(1.6, 1.0, 1.0))
        R = D.RA + 0.018; P = []; xo = 0.80
        for a in np.linspace(rad(-11), rad(191), 34):
            yy = sy * YW + R * math.cos(a); zz = ZW + R * math.sin(a); sp, _ = side_pt(sx, yy, zz)
            if sp is not None: xo = abs(sp.x) - 0.012
            P.append([(sx * xx, yy, zz) for xx in (0.46, 0.62, min(0.78, xo - 0.04), xo)])
        b.grid(P, 'underbody').orient_last(lambda q, c=c: Vector((0, c.y - q.y, c.z - q.z)))
        P = [[(sx * 0.46, sy * YW + yy, zz) for yy in (-R, 0, R)] for zz in (0.18, 0.5, ZW + R)]; b.grid(P, 'underbody').orient_last(lambda q, sx=sx: Vector((sx, 0, 0)))
    closed_floor(b)
    b.grid([[(xx, yy, 0.205) for xx in (-0.72, 0, 0.72)] for yy in (-0.83, 0.0, 0.84)], 'underbody').orient_last(lambda q: Vector((0, 0, -1)))
    b.grid([[(xx, yy, 0.205) for xx in (-0.46, 0, 0.46)] for yy in (-1.655, -0.83)], 'underbody').orient_last(lambda q: Vector((0, 0, -1)))
    b.grid([[(xx, yy, 0.205 + 0.075 * fl(sstep(-1.655, -1.82, yy))) for xx in (-0.62, -0.46, 0.46, 0.62)] for yy in (-1.84, -1.74, -1.655)], 'underbody').orient_last(lambda q: Vector((0, 0, -1)))
    b.grid([[(xx, yy, 0.176 + 0.045 * fl(sstep(1.68, 1.94, yy))) for xx in (-0.44, -0.25, 0, 0.25, 0.44)] for yy in np.linspace(0.86, 1.94, 9)], 'metal_bright').orient_last(lambda q: Vector((0, 0, -1)))
    for xx in (-0.40, -0.2, 0, 0.2, 0.40): b.cyl(0.011, 0.011, 0.006, T((xx, 0.95, 0.174)), 'metal_dark', segs=6)
    b.tube([(-0.20, 0.6, 0.198), (-0.22, -0.6, 0.190), (-0.30, -1.20, 0.250), (-0.40, -1.58, 0.222), (-0.40, -1.80, 0.222)], 0.031, 'metal_dark', segs=12)
    b.tube([(-0.36, -1.42, 0.228), (-0.36, -1.74, 0.228)], 0.075, 'metal_dark', segs=16, squash=(0.75, 1.35))
    Mt = T((-0.40, -1.928, 0.222)) @ RX(math.pi / 2); b.lathe([(0.037, -0.17), (0.0445, -0.15), (0.0445, 0.0), (0.0410, 0.0025), (0.0375, 0.0)], Mt, 'metal_bright', segs=28); b.lathe([(0.0375, 0.0), (0.0375, -0.12), (0.001, -0.12)], Mt, 'underbody', segs=28)
    b.done(sharp=40)


def build_all():
    for tag in WHEELS: wheel(tag)
    suspension(); bb = nose(); bonnet(); roof(bb); side_bits(bb); bb.done(sharp=40); tail(); mirrors(); wing(); wiper('R', 0.400, -0.02, 0.47); wiper('L', -0.110, -0.52, 0.46); flaps()
