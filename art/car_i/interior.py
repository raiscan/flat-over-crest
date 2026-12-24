"""Interior, roll cage, steering wheel, crew."""
import bpy, bmesh, math, sys, os
import numpy as np
from mathutils import Vector, Matrix
import design as D
import body
from builder import *
from common import cut_iso, sstep, get_mat, decimated

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'cockpit'))
from kit import *

fl = float
DRV_X = 0.36
HUB = Vector((DRV_X, 0.225, 0.905))
COL = Vector((0, -math.cos(math.radians(22)), math.sin(math.radians(22))))   # column axis, towards the driver
WU = Vector((0, math.sin(math.radians(22)), math.cos(math.radians(22))))     # "up" in the plane of the wheel
WHEEL = frame(Vector((1, 0, 0)), WU, COL, HUB)                               # x right, y up, z towards the driver
RIM, RT = 0.1680, 0.0150
NODE_MATRIX = {}
SPAL = {'suit': (0.25, 0.25), 'black': (0.625, 0.125), 'white': (0.75, 0.375), 'red': (0.875, 0.125)}      # material `suit`
# strips of the picture `interior`, painted by art/cockpit/paint.py works()
VINYL, FLOCK, REDL, SCUFF = LEATHER, SUEDE, TAN, WOOD
CARBON = QUILT; SHEET = TURNED
DP['blue'] = (10.5 / 16, .03125); DP['yellow'] = (11.5 / 16, .03125)
EYES, FUSES = px(0, 704, 384, 768, 1), px(192, 768, 384, 832, 1)


def carbon(b, P, want, ulen=.80):
    """a sheet of carbon twill: cut into bands that fit the strip, so the weave keeps its size"""
    P = [[Vector(p) for p in r] for r in P]; room = (CARBON[3] - CARBON[1]) * ulen * .98; rows = [P[0]]; out = []
    for a, c in zip(P, P[1:]):
        k = max(1, math.ceil(max((p - q).length for p, q in zip(a, c)) / room))
        for i in range(1, k + 1): rows.append([p.lerp(q, i / k) for p, q in zip(a, c)])
    band, used = [rows[0]], 0.0
    for a, c in zip(rows, rows[1:]):
        d = sum((p - q).length for p, q in zip(a, c)) / len(a)
        if used + d > room and len(band) > 1: out.append(band); band, used = [a], 0.0
        band.append(c); used += d
    for q in out + [band]: sheet(b, q, rect=CARBON, ulen=ulen, want=want)
    return b


def liner():
    b = MB('interior')
    # glasshouse inner skin with clean window openings and reveals
    src = body.MASTER['gh_ob'].data
    bm = bmesh.new(); bm.from_mesh(src)
    for f, pred in ((body.f_side_glass, lambda c: abs(c.x) > 0.4 and c.z < 1.36 and -1.45 < c.y < 0.75),
                    (body.f_windscreen, lambda c: c.y > -0.3), (body.f_backlight, lambda c: c.y < -0.6)):
        g = lambda co, f=f: f(co) + 0.004
        cut_iso(bm, g, [fa for fa in bm.faces if pred(fa.calc_center_median())])
        bmesh.ops.delete(bm, geom=[fa for fa in bm.faces if pred(fa.calc_center_median()) and g(fa.calc_center_median()) < 0], context='FACES')
    bm.normal_update()
    TH = 0.011                                    # thin: every millimetre here is view
    orig = {v: v.co.copy() for v in bm.verts}
    nrm = {v: v.normal.copy() for v in bm.verts}
    bl = []
    for e in bm.edges:
        if e.is_boundary and min(e.verts[0].co.z, e.verts[1].co.z) > 0.90:
            l = e.link_loops[0]
            bl.append((l.vert, l.link_loop_next.vert))
    for v in bm.verts:
        v.co = v.co - nrm[v] * (TH + 0.011 * fl(sstep(0.02, 0.18, -orig[v].y)))       # behind the driver it covers the painted returns of the doors
    for a, c in bl:
        va = bm.verts.new(orig[a] - nrm[a] * 0.003); vc = bm.verts.new(orig[c] - nrm[c] * 0.003)
        bm.faces.new([c, a, va, vc])
    for fa in bm.faces:
        fa.normal_flip()
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    me = bpy.data.meshes.new('tmp'); bm.to_mesh(me); bm.free()
    me = decimated(me, 0.19)
    b.bm.from_mesh(me); b.adopt()
    for f in b.last:
        f.material_index = b.mi('interior'); f.smooth = True
        roof = abs(f.normal.z) > 0.7
        for lp in f.loops:
            c = lp.vert.co; t = (c.x + 0.7) / 1.4 if roof else (c.z - 0.86) / 0.55
            lp[b.uv].uv = (c.y / 3.4 + (0.4 if roof else 0.0), FLOCK[1] + (FLOCK[3] - FLOCK[1]) * min(1.0, max(0.0, t)))
    # lower inner skin (cabin only)
    bm = bmesh.new(); bm.from_mesh(body.MASTER['low_ob'].data)
    bm.normal_update()
    bmesh.ops.delete(bm, geom=[fa for fa in bm.faces if not (-1.72 < fa.calc_center_median().y < 0.98) or fa.normal.z > 0.55
                               or body.arch_f(fa.calc_center_median()) < 0.16 and abs(fa.calc_center_median().x) > 0.5],
                     context='FACES')
    bm.normal_update()
    for v in bm.verts:
        v.co = v.co - v.normal * 0.03
    for fa in bm.faces:
        fa.normal_flip()
    me = bpy.data.meshes.new('tmp2'); bm.to_mesh(me); bm.free()
    me = decimated(me, 0.17)
    b.bm.from_mesh(me); b.adopt()
    for f in b.last:
        f.material_index = b.mi('interior'); f.smooth = True
    b.pal(IP['dark'])
    return b


def cabin(b):
    # floor with tunnel, firewall, rear bulkhead, parcel shelf
    xs = [-0.76, -0.45, -0.14, -0.09, 0.09, 0.14, 0.45, 0.76]
    zf = lambda x, y: 0.235 + (0.115 if abs(x) < 0.1 else 0.0)
    wd = lambda y: 0.60 if y > 0.75 or y < -0.80 else 0.76                     # the floor steps in beside the wheels
    P = [[(max(-wd(y), min(wd(y), x)), y, zf(x, y)) for x in xs] for y in (-1.66, -1.2, -0.81, -0.79, -0.4, 0.2, 0.74, 0.76, 0.90)]
    b.grid(P, 'interior').orient_last(lambda q: Vector((0, 0, 1))).pal(IP['dark'])
    P = [[(x * w, 0.90 + 0.02 * (z > 0.6), z) for x in (-1, 0, 1)] for z, w in ((0.235, 0.60), (0.6, 0.60), (0.72, 0.62), (0.76, 0.78), (0.87, 0.78))]
    b.grid(P, 'interior').orient_last(lambda q: Vector((0, -1, 0))).pal(IP['dark'])
    P = [[(x * w, -1.60, z) for x in (-1, 0, 1)] for z, w in ((0.235, 0.62), (0.70, 0.62), (0.76, 0.78), (0.955, 0.78))]
    b.grid(P, 'interior').orient_last(lambda q: Vector((0, 1, 0))).pal(IP['dark'])
    P = [[(x, y, 0.957) for x in (-0.74, -0.4, 0, 0.4, 0.74)] for y in (-1.74, -1.59, -1.56)]
    sheet(b, P, rect=FLOCK, ulen=0.55, want=(0, 0, 1))
    for sx in (-1, 1):
        # wheel box: a wall inside the tyre (which begins 0.655 from the middle) and a lid above it, both short of the outer skin
        b.box((0.20, 1.02, 0.64), T((sx * 0.54, -1.25, 0.52)), 'interior', bevel=0.05).planar(FLOCK, 'z')
        b.box((0.13, 1.00, 0.06), T((sx * 0.655, -1.25, 0.805)), 'interior', bevel=0.012).planar(FLOCK, 'z')
        P = [[(sx * x, y, z) for y in (-0.80, -1.10, -1.40, -1.62)] for x, z in ((0.700, 0.70), (0.722, 0.90), (0.742, 0.962))]            # rear side trim: from the wheel box up to the window
        carbon(b, P, lambda c, sx=sx: Vector((-sx, 0, 0.1)))
    P = []                                                                    # padded sill along the foot of the rear window
    for x in np.linspace(-0.735, 0.735, 21):
        yb = fl(D.gb_rear(x)); zb = fl(D.T_low(x, yb)) - 0.012; e = (abs(x) / 0.735) ** 4; P.append([(x, yb + dy * (1 + 0.45 * e), zb + dz + 0.010 * e) for dy, dz in ((0.050, 0.030), (0.064, 0.034), (0.082, 0.029), (0.093, 0.012), (0.094, -0.030), (0.060, -0.075))])
    sheet(b, [list(q) for q in zip(*P)], rect=VINYL, ulen=0.42, want=lambda c: Vector((0, 1, 1.0)))
    # intercom, levers, pedals, extinguishers
    b.box((0.13, 0.17, 0.05), T((0, -0.36, 0.375)), 'interior', bevel=0.006).pal(IP['black'])
    b.tube([(0.03, 0.10, 0.34), (0.045, 0.06, 0.80)], 0.010, 'metal_bright', segs=10).pal(MP['silver']); b.lathe([(0.0145, 0.0), (0.0155, 0.006), (0.0155, 0.052), (0.0145, 0.058)], T((0.0436, 0.0645, 0.735)) @ RX(0.085), 'interior', segs=14).pal(IP['red'])
    b.sphere(0.026, T((0.045, 0.058, 0.822)), 'interior', u=16, v=10).pal(IP['white'])
    b.box((0.13, 0.19, 0.012), T((0.03, 0.10, 0.356)), 'metal_bright', bevel=0.002).pal(MP['gun'])
    b.lathe([(0.052, 0.0), (0.054, 0.012), (0.043, 0.019), (0.048, 0.031), (0.037, 0.038), (0.041, 0.050), (0.030, 0.057), (0.033, 0.068), (0.022, 0.076), (0.013, 0.086)], T((0.031, 0.099, 0.360)) @ RX(0.08), 'interior', segs=18).pal(IP['black'])
    b.tube([(0.10, -0.10, 0.34), (0.105, -0.03, 0.74)], 0.012, 'metal_bright', segs=8).pal(MP['chrome'])
    b.tube([(0.105, -0.034, 0.70), (0.105, -0.026, 0.80)], 0.017, 'interior', segs=10).pal(IP['red'])
    b.cyl(0.02, 0.02, 0.11, T((0.10, -0.02, 0.37)) @ RX(1.2), 'metal_bright', segs=10).pal(MP['silver'])
    for k, px_ in enumerate((0.22, 0.34, 0.47)):
        b.box((0.055 if k < 2 else 0.04, 0.012, 0.075 if k < 2 else 0.11), T((px_, 0.72, 0.36)) @ RX(-0.5), 'metal_bright', bevel=0.003).pal(MP['silver'])
        b.tube([(px_, 0.725, 0.37), (px_, 0.84, 0.50)], 0.007, 'metal_dark', segs=6)
    b.box((0.30, 0.01, 0.20), T((-DRV_X, 0.66, 0.36)) @ RX(-0.9), 'metal_bright').pal(MP['silver'])
    b.cyl(0.062, 0.062, 0.34, T((-0.02, -0.92, 0.42)) @ Z2X, 'interior', segs=16).pal(IP['red'])
    b.cyl(0.02, 0.012, 0.05, T((0.17, -0.92, 0.42)) @ Z2X, 'metal_dark', segs=10)
    b.cyl(0.045, 0.045, 0.24, T((-0.60, 0.30, 0.31)) @ Z2Y, 'interior', segs=14).pal(IP['red'])
    # seats
    for sx in (-1, 1):
        x = sx * DRV_X; bucket(b, x, REDL, FLOCK, IP['white'], 0.55)
        for s2 in (-1, 1): b.box((0.03, 0.42, 0.05), T((x + s2 * 0.15, -0.20, 0.285)), 'metal_dark'); b.box((0.012, 0.30, 0.10), T((x + s2 * 0.222, -0.22, 0.340)), 'metal_dark')
    b.done(sharp=42)


# ---- the driver's place ---------------------------------------------------------------------------------------------------------------
FT = math.tan(math.radians(12))
YF = lambda x: 0.400 - 0.030 * (abs(x) / 0.74) ** 2.4                        # face of the dashboard in plan
CREST = lambda x: 0.947 - 0.018 * fl(sstep(0.50, 0.78, abs(x)))
DIALS = {'needle_rpm': (DRV_X, 0.9640, 0.0620), 'needle_speed': (DRV_X - 0.1120, 0.9440, 0.0370)}          # x, z, radius: one big rev counter, the rest is small


def board(x, z, tilt=12):
    """a place on the face of the dashboard, looking at the driver"""
    a = abs(x) / 0.74; slope = -0.030 * 2.4 / 0.74 * a ** 1.4 * (1 if x > 0 else -1); return facing((x, YF(x) - (0.947 - z) * FT, z), tilt, math.degrees(math.atan(slope)))


def pod(x, z):
    """a place on the panel of the binnacle; the rev counter stands ahead of it in a tube of its own"""
    return facing((x, 0.370 - (0.952 - z) * FT - (0.036 if abs(x - DRV_X) < 0.02 else 0.0), z), 12)


def turned(b, M, prof, want, rect=FLOCK, ulen=0.55, segs=44):
    """a turned part with a cloth surface: prof (radius, height) in M"""
    return sheet(b, [[M @ Vector((r * math.cos(TAU * k / segs), r * math.sin(TAU * k / segs), z)) for k in range(segs + 1)] for r, z in prof], rect=rect, ulen=ulen, want=want)


def under_glass(x, y, z, gap=0.016):
    p, _ = top_pt(x, y, 'gh'); return min(z, p.z - gap) if p is not None else z


def dashboard(b):
    xs = np.concatenate([np.linspace(-0.775, -0.30, 9), np.linspace(-0.25, 0.60, 18), np.linspace(0.63, 0.775, 6)]); far, roll, face_, belly = [], [], [], []
    for x in xs:
        yg = max(fl(D.gb_front(min(abs(x), 0.80))) - 0.022, YF(x) + 0.10); zg = fl(D.T_low(x, yg)) - 0.002; y0, c = YF(x), CREST(x); m = y0 + 0.040
        far.append([(x, yg, min(zg, c)), (x, yg - 0.02, under_glass(x, yg - 0.02, zg + (c - zg) * 0.25)), (x, (yg + m) / 2, under_glass(x, (yg + m) / 2, zg + (c - zg) * 0.75)), (x, m, c - 0.001)])
        roll.append([(x, m, c - 0.001), (x, y0 + 0.018, c), (x, y0 + 0.002, c - 0.003), (x, y0 - 0.010, c - 0.0105), (x, y0 - 0.0145, c - 0.021), (x, y0 - 0.0125, c - 0.0315), (x, y0 - 0.004, c - 0.0385)])
        zt = c - 0.0385; face_.append([(x, y0 - 0.004 - (zt - z) * FT, z) for z in np.linspace(zt, 0.735, 4)])
        yb = face_[-1][-1][1]; belly.append([(x, yb + dy, 0.735 + dz) for dy, dz in ((0.0, 0.0), (-0.004, -0.006), (0.0, -0.014), (0.030, -0.030), (0.080, -0.120), (0.11, -0.215))])
    t = lambda R: [list(q) for q in zip(*R)]; back = lambda c: Vector((0, -1, 0.2))
    sheet(b, t(far), rect=FLOCK, ulen=0.55, want=lambda c: Vector((0, -0.4, 1))); sheet(b, t(roll), rect=FLOCK, ulen=0.55, want=lambda c: Vector((0, -0.7, 1)) if c.z > CREST(c.x) - 0.020 else Vector((0, -1, -0.2)))
    sheet(b, t(face_), rect=CARBON, ulen=0.90, want=back); sheet(b, t(belly), rect=FLOCK, ulen=0.55, want=lambda c: Vector((0, -1, -0.3)))
    for x in (-0.70, -0.52, -0.34, -0.20, 0.52, 0.745): screw(b, board(x, 0.899) @ T(0, 0, 0.0045), 0.0042, 'silver', (x * 900) % 180)
    # demister slots along the foot of the glass
    for x0 in (-0.36, 0.36):
        for k in range(9): x = x0 + (k - 4) * 0.026; y = 0.690; p = Vector((x, y, CREST(x) - 0.0065)); b.box((0.020, 0.030, 0.004), T(p) @ RX(-0.02), 'trim')
    # ---- the big binnacle in front of the driver
    a, z0, z1, rc = 0.1640, 0.868, 0.9960, 0.034; o = [(-a, z0), (-a, (z0 + z1 - rc) / 2), (-a, z1 - rc)] + [(-a + rc - rc * math.cos(q), z1 - rc + rc * math.sin(q)) for q in np.linspace(0, math.pi / 2, 7)[1:]] + [(-0.045, z1), (0.045, z1)]
    o += [(-x, z) for x, z in o[:-2][::-1]]; n = len(o); cz = 0.945; P = []
    for y, d, k in ((0.402, 0.0065, 1), (0.378, 0.0065, 1), (0.358, 0.0060, 1), (0.3525, 0.0035, 1), (0.3510, 0.0, 1), (0.3535, -0.0035, 1), (0.362, -0.0050, 1), (0.390, -0.0050, 1), (0.440, -0.0020, 0.985), (0.510, 0.004, 0.88), (0.570, 0.014, 0.66), (0.625, 0.030, 0.42)):
        row = []
        for x, z in o:
            L = math.hypot(x, z - cz) or 1; q = (x - x / L * d, z - (z - cz) / L * d * (1 if z > z0 + 0.001 else 0)); zz = z0 + (q[1] - z0) * k; row.append((DRV_X + q[0], y - 0.002 * (q[1] - z0) / (z1 - z0) * (1 if y < 0.43 else 0), zz))
        P.append(row)
    mid = Vector((DRV_X, 0, cz)); inn = lambda c: Vector((mid.x - c.x, 0, mid.z - c.z)); outw = lambda c: Vector((c.x - mid.x, 0, c.z - mid.z + 0.01))
    sheet(b, P[:4], rect=FLOCK, ulen=0.55, want=inn); sheet(b, P[3:7], rect=VINYL, ulen=0.42, want=lambda c: outw(c) * 0.6 + Vector((0, -0.1, 0))); sheet(b, P[6:], rect=FLOCK, ulen=0.55, want=outw)
    M = facing((DRV_X, 0.370 - (0.952 - 0.9350) * FT, 0.9350), 12); slab(b, M, rounded(2 * a - 0.013, 0.121, 0.028, 5), -0.020, 0.0, 'interior', None, bevel=0.001, rect=CARBON, ulen=0.80)
    Mt = pod(DRV_X, DIALS['needle_rpm'][1]); ctr = lambda c: Mt @ Vector((0, 0, (Mt.inverted() @ c).z)); r0 = DIALS['needle_rpm'][2]
    turned(b, Mt, [(r0 + 0.0065, 0.0), (r0 + 0.0065, 0.026), (r0 + 0.0072, 0.0300)], lambda c: ctr(c) - c)
    turned(b, Mt, [(r0 + 0.0125, 0.0270), (r0 + 0.0130, 0.020), (r0 + 0.0130, -0.040), (r0 + 0.0100, -0.110), (r0 - 0.0060, -0.170), (r0 - 0.030, -0.200)], lambda c: c - ctr(c) + Vector((0, 0, 0.001)))
    b.lathe([(r0 + 0.0070, 0.0290), (r0 + 0.0080, 0.0318), (r0 + 0.0100, 0.0326), (r0 + 0.0122, 0.0316), (r0 + 0.0132, 0.0285), (r0 + 0.0130, 0.0255)], Mt, 'interior', segs=48).pal(IP['red'])      # red ring round the mouth of the tube
    dial(b, Mt, r0, D_TACH, ring='black', segs=52, depth=0.010, k=1.09)
    x, z, r_ = DIALS['needle_speed']; dial(b, pod(x, z), r_, D_SPEED, ring='silver', segs=36, depth=0.011, k=1.13)
    q = pod(DRV_X + 0.1120, 0.9440); dial(b, q, 0.0370, D_SM[2], ring='silver', segs=36, depth=0.011, k=1.13); needle(b, q, 0.0370, 205, DP['orange'], hub='black', wide=0.0030, lift=0.0036)
    for sx in (-1, 1):                                                        # two lamps each side of the tube, a screw in each corner
        for k, c in enumerate(('red', 'yellow') if sx < 0 else ('green', 'blue')):
            q = M @ T(sx * (0.0800 + 0.0230 * k), -0.0470, 0); b.lathe([(0.0056, 0.0), (0.0056, 0.0022), (0.0044, 0.0026)], q, 'metal_bright', segs=12).pal(MP['silver']); b.sphere(0.0042, q @ T(0, 0, 0.0018), 'dash', u=10, v=6, scale=(1, 1, 0.6)).pal(DP[c])
        for y in (-0.0480, 0.0480): screw(b, M @ T(sx * 0.1480, y * (1 if y < 0 else 0.92), 0.0002), 0.0036, 'silver', 40 * sx + 30)
    # shift lamp: a little red eye on the roof of the binnacle, right of the tube
    q = facing((DRV_X + 0.1080, 0.345, 1.0100), 6, -4); b.lathe([(0.0040, -0.044), (0.0110, -0.036), (0.0128, -0.018), (0.0128, 0.0), (0.0118, 0.0014), (0.0106, 0.0008)], q, 'interior', segs=22).pal(IP['black']); b.sphere(0.0104, q @ T(0, 0, -0.0010), 'dash', u=16, v=8, scale=(1, 1, 0.55)).pal(DP['red'])
    b.box((0.012, 0.026, 0.012), T((DRV_X + 0.1080, 0.362, 0.9975)), 'interior', bevel=0.002).pal(IP['black'])
    # ---- carbon console: three small instruments let into it, leaning towards the driver
    M = facing((0.046, 0.3580, 0.9370), 14, 9); slab(b, M, rounded(0.292, 0.102, 0.014, 5), -0.085, 0.004, 'interior', None, bevel=0.007, rect=FLOCK, ulen=0.80, steps=3); slab(b, M, rounded(0.276, 0.086, 0.008), 0.003, 0.0054, 'interior', None, bevel=0.0008, rect=CARBON, ulen=0.80)
    for k, (rect, turn) in enumerate(((D_SM[0], 104), (D_SM[1], 74), (D_SM[3], 38))): q = M @ T(-0.0860 + 0.0860 * k, 0, 0.0056); dial(b, q, 0.0325, rect, ring='silver', segs=34, depth=0.010); needle(b, q, 0.0325, turn, DP['orange'], hub='black', wide=0.0028, lift=0.0034)
    for x in (-0.1290, -0.0430, 0.0430, 0.1290):
        for sy in (-1, 1): screw(b, M @ T(x, sy * 0.0355, 0.0054), 0.0027, 'silver', 70 * sy + x * 900)
    # ---- the rally computer on its bracket
    M = facing((-0.214, 0.372, 0.9960), 9, 21); slab(b, M, rounded(0.172, 0.092, 0.007), -0.075, 0.002, 'interior', None, bevel=0.0035, rect=VINYL, ulen=0.42, steps=3); plate(b, M @ T(0, 0, 0.0024), 0.158, 0.079, D_TRIP)
    for sx in (-1, 1):
        for sy in (-1, 1): screw(b, M @ T(sx * 0.0815, sy * 0.0415, 0.0018), 0.0026, 'silver', 25 * sx + 60 * sy)
        b.box((0.0025, 0.050, 0.075), M @ T(sx * 0.0885, -0.026, -0.045) @ RX(1.57), 'metal_bright', bevel=0.0006, seg=1).pal(MP['silver']); b.lathe([(0.0085, 0.0), (0.0085, 0.006), (0.0070, 0.0075), (0.0003, 0.0078)], M @ T(sx * 0.0897, -0.004, -0.036) @ RY(sx * math.pi / 2), 'interior', segs=12).pal(IP['black'])
    # ---- map light on its swan neck
    p = smooth([(-0.442, 0.450, 0.940), (-0.443, 0.445, 1.020), (-0.454, 0.420, 1.092), (-0.488, 0.392, 1.112), (-0.518, 0.374, 1.092)], 24); b.tube(p, 0.0034, 'metal_bright', segs=7).pal(MP['gun'])
    d = (Vector(p[-1]) - Vector(p[-3])).normalized(); H = T(p[-1]) @ align_z(d); b.lathe([(0.0004, -0.006), (0.0065, -0.005), (0.0075, 0.004), (0.0135, 0.014), (0.0145, 0.026), (0.0135, 0.0265), (0.0125, 0.020)], H, 'interior', segs=18).pal(IP['black']); disc(b, H, 0.0126, (DP['cream'][0],) + (DP['cream'][1],) + DP['cream'], 0.0205, 18)
    b.lathe([(0.013, 0.0), (0.013, 0.004), (0.008, 0.007), (0.004, 0.012)], T((-0.442, 0.450, 0.942)), 'metal_bright', segs=16).pal(MP['gun'])
    # ---- switch box under the dash
    M = facing((0.030, 0.3000, 0.8450), 33, 4); slab(b, M, rounded(0.312, 0.106, 0.006), -0.060, 0.002, 'interior', None, bevel=0.004, rect=FLOCK, ulen=0.80, steps=3); slab(b, M, rounded(0.298, 0.092, 0.004), 0.001, 0.0034, 'interior', None, bevel=0.0008, rect=CARBON, ulen=0.80)
    plate(b, M @ T(-0.056, 0.0325, 0.0038), 0.132, 0.022, EYES); plate(b, M @ T(0, 0.0065, 0.0038), 0.280, 0.0240, (D_LABELS[0], D_LABELS[1] + 0.006, D_LABELS[2], D_LABELS[3] - 0.006))
    for k in range(6): toggle(b, M @ T(-0.1167 + 0.04667 * k, -0.0220, 0.0032), up=k in (0, 1, 3), metal='silver', guard='silver' if k in (0, 5) else None, s=1.15)
    for sx in (-1, 1):
        for sy in (-1, 1): screw(b, M @ T(sx * 0.1420, sy * 0.0385, 0.0033), 0.0032, 'silver', 25 + 40 * sx * sy)
    for k in range(3): q = M @ T(0.058 + 0.030 * k, 0.0325, 0.0034); b.lathe([(0.0062, 0), (0.0062, 0.0022), (0.0050, 0.0030)], q, 'metal_bright', segs=12).pal(MP['gun']); b.sphere(0.0048, q @ T(0, 0, 0.0020), 'dash', u=10, v=6, scale=(1, 1, 0.6)).pal(DP[('green', 'yellow', 'red')[k]])
    # ---- starter, main switch, fuses on the driver's right
    M = board(0.578, 0.872) @ T(0, 0, 0.004); slab(b, M, rounded(0.058, 0.088, 0.004), -0.002, 0.0022, 'metal_bright', None, bevel=0.0007, rect=SHEET, ulen=0.36); q = M @ T(0, 0.0200, 0.002); b.lathe([(0.0185, 0), (0.0185, 0.004), (0.0165, 0.0055), (0.0150, 0.0050), (0.0150, 0.001)], q, 'metal_bright', segs=24).pal(MP['gun']); b.lathe([(0.0146, 0.0), (0.0145, 0.0075), (0.0136, 0.0088), (0.0130, 0.0090)], q, 'dash', segs=22).pal(DP['green']); disc(b, q, 0.0131, D_START, 0.0090, 22)
    q = M @ T(0, -0.0220, 0.002); b.lathe([(0.0150, 0), (0.0145, 0.004), (0.0090, 0.007), (0.0085, 0.013), (0.0003, 0.0135)], q, 'interior', segs=18).pal(IP['black']); b.box((0.0330, 0.0085, 0.0100), q @ T(0, 0, 0.0170) @ RZ(0.35), 'interior', bevel=0.0025).pal(IP['red'])
    M = board(0.676, 0.876) @ T(0, 0, 0.004); slab(b, M, rounded(0.122, 0.078, 0.005), -0.002, 0.010, 'interior', None, bevel=0.003, rect=VINYL, ulen=0.42); plate(b, M @ T(0, -0.0205, 0.0103), 0.108, 0.030, (D_LABEL2[0] + 0.004, D_LABEL2[1] + 0.006, D_LABEL2[2] - 0.004, D_LABEL2[3] - 0.006)); plate(b, M @ T(-0.030, 0.0300, 0.0103), 0.046, 0.0125, (FUSES[0] + 0.028, FUSES[1] + 0.005, FUSES[2] - 0.028, FUSES[3] - 0.005))
    for k, c in enumerate(('yellow', 'red', 'red', 'blue', 'blue', 'green')): q = M @ T(-0.0450 + 0.0180 * k, 0.0080, 0.010); b.box((0.0155, 0.0240, 0.003), q, 'interior').pal(IP['black']); b.box((0.0125, 0.0065, 0.0125), q @ T(0, 0, 0.006), 'dash', bevel=0.0012, seg=1).pal(DP[c])
    for sx in (-1, 1): screw(b, M @ T(sx * 0.0545, 0.0320, 0.0100), 0.0026, 'silver', 50 * sx)
    # chassis plate for the co-driver, column with its stalks
    M = board(-0.560, 0.865) @ T(0, 0, 0.004); slab(b, M, rounded(0.112, 0.040, 0.003), -0.002, 0.0008, 'metal_bright', MP['silver'], bevel=0.0004); plate(b, M @ T(0, 0, 0.0010), 0.108, 0.036, D_PLATE2)
    b.lathe([(0.030, -0.030), (0.036, -0.045), (0.038, -0.090), (0.042, -0.170)], WHEEL, 'interior', segs=18).pal(IP['black'])
    for sx, dz in ((-1, 0.004), (1, 0.004)):
        p = [Vector((sx * 0.030, dz, -0.066)), Vector((sx * 0.080, dz + 0.012, -0.062)), Vector((sx * 0.128, dz + 0.020, -0.052))]; b.tube([WHEEL @ q for q in p], 0.0048, 'interior', segs=8).pal(IP['black']); b.tube([WHEEL @ (p[1].lerp(p[2], q)) for q in (0.50, 0.60, 1.0, 1.15, 1.20)], 0.0078, 'interior', segs=8, scale=[0.6, 0.95, 1.0, 0.9, 0.4]).pal(IP['black'])


def doors_inside(b):
    for sx in (-1, 1):
        ys = np.linspace(0.62, -0.90, 14); rail, card = [], []
        for y in ys:
            xg = fl(D.gb_side(y)); z0 = body.ZB(y) + 0.008; xc = fl(D.side_x(y)) - 0.082
            rail.append([(sx * (xg + dx), y, z0 + dz) for dx, dz in ((-0.002, -0.004), (-0.012, 0.003), (-0.030, 0.004), (-0.043, -0.002), (-0.049, -0.014), (-0.047, -0.030))]); card.append([(sx * (xg - 0.0465), y, z0 - 0.031), (sx * min(xc, xg - 0.046), y, 0.70), (sx * xc, y, 0.50), (sx * (xc - 0.016), y, 0.28)])
        t = lambda R: [list(q) for q in zip(*R)]
        sheet(b, t(rail), rect=VINYL, ulen=0.42, want=lambda c, sx=sx: Vector((-sx, 0, 1.2))); carbon(b, t(card), lambda c, sx=sx: Vector((-sx, 0, 0)))
        for y in np.arange(0.56, -0.86, -0.13): x = fl(D.gb_side(y)) - 0.0485; screw(b, frame(Vector((0, -sx, 0)), Vector((0, 0, 1)), Vector((-sx, 0, 0)), (sx * x, y, body.ZB(y) - 0.036)), 0.0040, 'silver', (y * 800) % 180)
        for y0 in (0.40, -0.50):                                              # pull strap: webbing between two plates
            q = [Vector((sx * (fl(D.gb_side(y)) - 0.052 - h), y, z)) for y, z, h in ((y0 + 0.09, 0.812, 0.0), (y0 + 0.07, 0.806, 0.020), (y0, 0.796, 0.034), (y0 - 0.07, 0.806, 0.020), (y0 - 0.09, 0.812, 0.0))]; b.tube([tuple(v) for v in smooth(q, 14)], 1.0, 'harness', segs=6, squash=(0.0135, 0.0018))
            for e in (q[0], q[-1]): b.box((0.004, 0.022, 0.034), T(e), 'metal_bright', bevel=0.001, seg=1).pal(MP['silver'])


def window_frames(b):
    """rubber beads that follow the edge of the glass exactly, so that the opening has a clean line"""
    bvh = body.MASTER['gh'][0]; ray_ = lambda o, d: bvh.ray_cast(Vector(o), Vector(d))[0]
    P = [ray_((x, 3, z), (0, -1, 0)) for x, z in trace_edge(lambda x, z: body.f_windscreen(Vector((x, 0.5, z))), 0.0, 1.13, -24, 204, -0.0095)]
    bead(b, bvh, [p for p in P if p is not None], (0, 0.55, 1.13), (0, -0.25, 1.08), IP['black'], deep=0.0040)
    P = [ray_((x, -3, z), (0, 1, 0)) for x, z in trace_edge(lambda x, z: body.f_backlight(Vector((x, -1.5, z))), 0.0, 1.15, -90, 270, -0.0060, tol=0.0010, far=0.12)]
    bead(b, bvh, [p for p in P if p is not None], (0, -1.35, 1.15), (0, -0.6, 1.08), IP['black'], deep=0.0040)
    for sx in (-1, 1):
        P = [ray_((sx * 3, y, z), (-sx, 0, 0)) for y, z in trace_edge(lambda y, z: body._ffg(y, z), 0.02, 1.03, -40, 220, 0.0005)]
        bead(b, bvh, [p for p in P if p is not None], (sx * 0.7, 0.02, 1.03), (0, -0.05, 1.08), IP['black'], w=0.020, flange=0.050, deep=0.0040)


def pillar_edges(t, sx=1):
    """windscreen edge and side window edge at height share t (0 = foot)"""
    q = D.gh_wall(np.full(len(D.GB3), t)); s, e = q[D.GA0], q[D.GA1]; return Vector((sx * (s[0] - 0.014), s[1], s[2])), Vector((sx * e[0], e[1] - 0.035, e[2]))


def cage(b):
    """bare painted tubes: thin, close to the skin; padding only where a helmet could reach"""
    R = 0.0190; bvh = body.MASTER['gh'][0]; YH = -0.72
    def skin(p, d):
        loc, n, i, dist = bvh.find_nearest(p); n = n if n.dot(loc - Vector((0, -0.25, 0.95))) > 0 else -n; return loc - n * d
    rz = lambda x, y: fl(D.T_roof(x, y)) - 0.036
    for sx in (-1, 1):
        leg = []
        for t in np.linspace(0.03, 0.90, 9): s, e = pillar_edges(t, sx); leg.append(skin(s.lerp(e, 0.56), 0.011 + 0.0165 + 0.003))
        ht = Vector((sx * 0.540, YH, rz(0.540, YH))); at = Vector((sx * 0.520, -0.020, rz(0.520, -0.020))); p = smooth([(sx * 0.705, 0.60, 0.245), (sx * 0.722, 0.60, 0.70), leg[0] + Vector((0, -0.012, -0.050))] + leg + [at], 28)
        tubeuv(b, p, 0.0150, rect=SCUFF, ulen=0.80, segs=12); b.tube(smooth([at, (sx * 0.545, -0.35, rz(0.545, -0.35)), ht], 10), R, 'cage', segs=10)
        q = p[18:]; tubeuv(b, q, 0.0190, rect=VINYL, ulen=0.26, segs=14)                                                                   # foam sleeve with bands of tape
        for i in (0, 4, 8): b.lathe([(0.0180, -0.011), (0.0200, -0.0105), (0.0200, 0.0105), (0.0180, 0.011)], T(Vector(q[i]) + (Vector(q[i + 1]) - Vector(q[i])).normalized() * 0.010) @ align_z(Vector(q[i + 1]) - Vector(q[i])), 'interior', segs=14).pal(IP['red' if i == 4 else 'dark'])
        b.tube(smooth([(sx * 0.68, YH, 0.24), (sx * 0.675, YH, 0.90), (sx * 0.605, YH, 1.20), ht, (sx * 0.28, YH, rz(0.28, YH)), (0, YH, rz(0, YH))], 16), R, 'cage', segs=10); tubeuv(b, smooth([at, (sx * 0.27, 0.030, rz(0.27, 0.030)), (0, 0.040, rz(0, 0.040))], 9), 0.0215, rect=VINYL, ulen=0.26, segs=12)             # padded: at speed it dips into the top of the picture
        b.tube([ht, (sx * 0.53, -1.15, 1.12), (sx * 0.50, -1.50, 0.80)], R, 'cage', segs=10)
        # door bars, scuffed by years of boots
        tubeuv(b, smooth([(sx * 0.715, 0.60, 0.800), (sx * 0.722, 0.30, 0.752), (sx * 0.722, -0.20, 0.690), (sx * 0.676, YH, 0.640)], 14), 0.0190, rect=SCUFF, ulen=0.62, segs=12); tubeuv(b, smooth([(sx * 0.705, 0.60, 0.32), (sx * 0.722, 0.0, 0.52), (sx * 0.722, -0.18, 0.690)], 10), 0.0170, rect=SCUFF, ulen=0.62, segs=10)
        b.tube([(sx * 0.722, 0.0, 0.52), (sx * 0.676, YH, 0.36)], R * 0.9, 'cage', segs=10)
    b.tube([(-0.675, YH - 0.02, 0.86), (0.675, YH - 0.02, 0.86)], R, 'cage', segs=10); b.tube([(-0.675, YH, 0.30), (0.540, YH, rz(0.540, YH))], R * 0.9, 'cage', segs=10); b.tube([(-0.50, -1.50, 0.80), (0.50, -1.50, 0.80)], R * 0.9, 'cage', segs=10)


def mirror_inside(b):
    M = facing((0.098, 0.232, 1.2440), -4.5, 24); w, h = 0.168, 0.046; o = rounded(w, h, 0.0100, 5)
    slab(b, M @ RY(math.pi), o, -0.002, 0.022, 'interior', IP['black'], bevel=0.009, steps=3); b.tube([M @ Vector((x, y, 0.0022)) for x, y in o + o[:1]], 0.0022, 'trim', segs=6, caps=False)
    q = rounded(w - 0.004, h - 0.004, 0.0085, 5); n = M.to_3x3() @ Vector((0, 0, 1))                    # very slightly domed: a wider view back
    b.grid([[M @ Vector((x * f, y * f, 0.0024 + 0.0022 * (1 - (x * f / w * 2) ** 2) * (1 - (y * f / h * 2) ** 2))) for x, y in q + q[:1]] for f in (1, 0.75, 0.5, 0.25, 0.001)], 'mirror'); b.orient_last(lambda c: n)
    top = M @ Vector((0, 0.010, -0.018)); p, n2 = top_pt(0.105, 0.130, 'gh'); foot = p - n2 * 0.012; b.sphere(0.0090, T(top), 'interior', u=12, v=8).pal(IP['black']); b.tube(smooth([top, top.lerp(foot, 0.5) + Vector((0, 0.010, 0)), foot], 8), 0.0050, 'interior', segs=8).pal(IP['black'])
    b.lathe([(0.018, 0.0), (0.018, 0.003), (0.012, 0.006), (0.0004, 0.0065)], T(foot) @ align_z(-n2), 'interior', segs=16).pal(IP['black'])


def cockpit():
    b = MB('interior'); dashboard(b); window_frames(b); doors_inside(b); cage(b); mirror_inside(b); b.done(sharp=40)


def steering_wheel():
    b = MB('steering_wheel'); M = WHEEL; NODE_MATRIX['steering_wheel'] = M; NODE_MATRIX['hands'] = M
    at = lambda a, r=RIM, z=0.0: Vector((r * math.cos(math.radians(a)), r * math.sin(math.radians(a)), z)); ring = lambda a, w, up, mat, uv: b.lathe([(RT - 0.002, -w), (RT + up, -w + 0.0004), (RT + up, w - 0.0004), (RT - 0.002, w)], M @ T(at(a)) @ align_z(Vector((-math.sin(math.radians(a)), math.cos(math.radians(a)), 0))), mat, segs=16).pal(uv)
    tubeuv(b, [M @ at(a) for a in np.linspace(0, 360, 65)[:-1]], RT, rect=FLOCK, ulen=0.40, segs=14, up=COL, closed=True); ring(90, 0.0085, 0.0011, 'interior', IP['red'])
    stitch(b, [M @ at(a, RIM - RT * math.cos(0.62), RT * math.sin(0.62)) for a in np.linspace(0, 360, 120)], lambda c: (HUB - c).normalized() * 0.81 + COL * 0.58, step=0.0090, l=0.0060, w=0.0014, h=0.0008, slant=0.5, uv=IP['red'])
    hz = lambda f: -0.0250 + 0.0250 * fl(sstep(0.10, 0.98, f))
    for a in (8.0, 172.0, 270.0):                                                 # flat dished spokes, dark, with cloth tape round their ends
        P = []; Mi = M @ RZ(math.radians(a))
        for r in np.linspace(0.030, RIM - 0.004, 10):
            f = (r - 0.030) / (RIM - 0.034); w = 0.0185 - 0.0050 * f + 0.0080 * max(0.0, f - 0.82) / 0.18; z = hz(f); P.append([Mi @ Vector((r, y, z + dz)) for y, dz in ((-w, -0.0014), (-w, 0.0006), (-w + 0.0012, 0.0016), (0.0, 0.0018), (w - 0.0012, 0.0016), (w, 0.0006), (w, -0.0014))])
        b.grid(P, 'metal_dark').orient_last(lambda c: COL); b.grid([[q[0], q[-1]] for q in P], 'metal_dark').orient_last(lambda c: -COL)
        rs = np.linspace(0.030, RIM - 0.004, 10)
        zs = [hz((q - 0.030) / (RIM - 0.034)) for q in rs]
        for r, h in ((0.0640, 0.0066), (0.0830, 0.0058), (0.1000, 0.0050)): spoke_hole(b, Mi, rs, zs, r, h)
        if a != 270.0:                                                        # thumb buttons: horn and lamps
            q = Mi @ T(0.1240, 0, float(np.interp(0.1240, rs, zs)) + 0.0014) @ RY(-0.16); b.lathe([(0.0115, 0.0), (0.0115, 0.0040), (0.0100, 0.0054), (0.0080, 0.0054)], q, 'interior', segs=20).pal(IP['black']); b.lathe([(0.0078, 0.0040), (0.0076, 0.0078), (0.0060, 0.0090), (0.0003, 0.0092)], q, 'dash', segs=18).pal(DP['red' if a > 90 else 'yellow'])
        ring(a, 0.0150, 0.0018, 'interior', IP['dark'])
    b.lathe([(0.0480, -0.034), (0.0490, -0.024), (0.0475, -0.0195), (0.0360, -0.0175)], M, 'interior', segs=36).pal(IP['black']); b.lathe([(0.0362, -0.0178), (0.0362, -0.0140), (0.0350, -0.0122), (0.0330, -0.0122)], M, 'interior', segs=36).pal(IP['red'])
    for k in range(6): b.lathe([(0.0034, 0), (0.0034, 0.0020), (0.0026, 0.0028), (0.0014, 0.0028), (0.0013, 0.0012), (0.0002, 0.0012)], M @ T(at(30 + 60 * k, 0.0418, -0.0188)), 'metal_bright', segs=6).pal(MP['silver'])
    dome(b, M @ T(0, 0, -0.0140), 0.0332, 0.0070, D_EMBLEM); b.lathe([(0.046, -0.033), (0.032, -0.036), (0.032, -0.060)], M, 'interior', segs=18).pal(IP['black'])
    b.done(sharp=40)


def person(node, x, driver):
    b = MB(node)
    hip = Vector((x, -0.30, 0.455)); sh = Vector((x, -0.43, 0.90)); head = Vector((x, -0.34, 1.125))
    NODE_MATRIX[node] = T(hip)
    su = SPAL['suit']
    b.tube([hip + Vector((0, 0.02, -0.02)), hip + Vector((0, -0.04, 0.16)), (hip + sh) / 2 + Vector((0, 0, 0.06)), sh + Vector((0, 0.0, -0.03)), sh + Vector((0, 0.03, 0.05))],
           1.0, 'suit', segs=14, squash=(0.185, 0.115), scale=[0.9, 0.95, 1.0, 1.05, 0.6]).pal(su)
    # chest panel for the suit graphics
    b.tube([sh + Vector((0, 0.04, 0.04)), head + Vector((0, 0.0, -0.10))], 0.058, 'suit', segs=10).pal(SPAL['black'])
    # helmet
    Mh = T(head) @ RX(-0.05)
    b.sphere(1.0, Mh, 'helmet', u=24, v=16, scale=(0.128, 0.148, 0.138))
    R3 = Vector((0.128, 0.148, 0.138)); on = lambda az, el, k: Mh @ Vector((R3.x * k * math.sin(az) * math.cos(el), R3.y * k * math.cos(az) * math.cos(el), R3.z * k * math.sin(el)))
    A_ = np.radians(np.linspace(-74, 74, 23)); lo = [-0.23 + 0.10 * abs(a / A_[-1]) ** 2.2 for a in A_]; hi = [0.34 - 0.16 * abs(a / A_[-1]) ** 2.6 for a in A_]
    b.grid([[on(a, l + (h - l) * t, 1.012 if 0 < t < 1 else 1.002) for a, l, h in zip(A_, lo, hi)] for t in (0, 0.06, 0.35, 0.65, 0.94, 1)], 'visor').orient_last(lambda c: c - head)
    b.grid([[on(math.copysign(0.0, 1) + (0 if e_ < math.pi / 2 else math.pi), e_ if e_ < math.pi / 2 else math.pi - e_, 1.004) + Vector((w, 0, 0)) for e_ in np.linspace(0.40, math.pi - 0.25, 16)] for w in (-0.022, 0.022)], 'interior').orient_last(lambda c: c - head).pal(IP['red'])
    b.box((0.012, 0.02, 0.03), T(head + Vector((-0.125 if driver else 0.125, 0.03, -0.045))), 'metal_dark')
    b.tube([head + Vector((-0.12 if driver else 0.12, 0.04, -0.05)), head + Vector((-0.07 if driver else 0.07, 0.15, -0.07))], 0.004, 'metal_dark', segs=5)
    for s2 in (-1, 1):
        shj = sh + Vector((s2 * 0.185, 0.01, -0.015))
        if driver:
            hand = HUB + COL * 0.01 + Vector((s2 * 0.166, 0, 0.012))
            elbow = Vector((x + s2 * 0.275, -0.15, 0.735))
        else:
            hand = Vector((x + s2 * 0.10, 0.03, 0.70))
            elbow = Vector((x + s2 * 0.265, -0.20, 0.66))
        b.tube([shj, (shj + elbow) / 2 + Vector((s2 * 0.01, 0, 0)), elbow], 0.052, 'suit', segs=10, scale=[1.1, 1.0, 0.9]).pal(su)
        b.tube([elbow, (elbow + hand) / 2, hand - (hand - elbow).normalized() * 0.05], 0.045, 'suit', segs=10, scale=[1.0, 0.9, 0.78]).pal(su)
        b.sphere(1.0, T(hand), 'suit', u=10, v=8, scale=(0.042, 0.055, 0.05)).pal(SPAL['black'])
        hj = hip + Vector((s2 * 0.095, 0.0, 0.0))
        knee = Vector((x + s2 * 0.125, 0.17, 0.535))
        foot = Vector((x + s2 * (0.11 if driver else 0.10), 0.64, 0.335))
        b.tube([hj, (hj + knee) / 2, knee], 0.078, 'suit', segs=10, scale=[1.1, 1.0, 0.82]).pal(su)
        b.tube([knee, (knee + foot) / 2, foot], 0.062, 'suit', segs=10, scale=[1.0, 0.88, 0.72]).pal(su)
        b.box((0.085, 0.10, 0.20), T(foot + Vector((0, 0.03, 0.03))) @ RX(-0.6), 'suit', bevel=0.02).pal(SPAL['black'])
        # harness: shoulder strap + lap strap
        buckle = hip + Vector((0, 0.11, 0.075))
        b.tube([Vector((x + s2 * 0.07, -0.60, 0.99)), sh + Vector((s2 * 0.075, 0.0, 0.085)), sh + Vector((s2 * 0.07, 0.115, -0.03)),
                (hip + sh) / 2 + Vector((s2 * 0.05, 0.13, 0.03)), buckle], 1.0, 'harness', segs=6, squash=(0.026, 0.005))
        b.tube([buckle, hip + Vector((s2 * 0.13, 0.085, 0.04)), hip + Vector((s2 * 0.215, -0.06, -0.06))], 1.0, 'harness', segs=6, squash=(0.026, 0.005))
    b.cyl(0.03, 0.03, 0.02, T(hip + Vector((0, 0.115, 0.075))) @ Z2Y, 'metal_bright', segs=10)
    if not driver:
        b.box((0.25, 0.012, 0.19), T((x, 0.05, 0.705)) @ RX(-1.0), 'interior').pal(IP['paper'])
    b.done(sharp=50)


def needles():
    for node, (x, z, r) in DIALS.items():
        M = pod(x, z); NODE_MATRIX[node] = M; b = MB(node); needle(b, M, r, 225, DP['red' if node == 'needle_rpm' else 'orange'], hub='black', wide=0.0040, lift=0.0050); b.done(sharp=40)


GLOVES = dict(palm=('interior', VINYL), back=('interior', REDL), pad=('interior', IP['white']), thread=IP['white'], strap=('interior', IP['black']), button='silver', band=SPAL['red'], sleeve=SPAL['suit'], stripe=SPAL['red'])


def hands():
    """Works gloves, black palm, red back, white knuckles, at ten to two; same origin and axes as the steering wheel."""
    b = MB('hands')
    for sx in (1, -1): glove(b, WHEEL, RIM, RT, sx, 25, Vector((DRV_X + sx * 0.285, -0.225, 0.740)), GLOVES)
    uv = b.bm.loops.layers.uv.active or b.bm.loops.layers.uv[0]; si = b.mi('suit')              # sleeves: real cloth instead of one point of the picture
    for f in b.bm.faces:
        if f.material_index != si: continue
        c = f.loops[0][uv].uv
        if abs(c[0] - SPAL['suit'][0]) > 1e-3 or abs(c[1] - SPAL['suit'][1]) > 1e-3: continue
        f.normal_update(); k = max(range(3), key=lambda i: abs(f.normal[i])); a, d = [i for i in range(3) if i != k]
        for lp in f.loops: p = lp.vert.co; lp[uv].uv = (0.25 + (p[a] - (0.35, -0.10, 0.80)[a]) * 0.55, 0.25 + (p[d] - (0.35, -0.10, 0.80)[d]) * 0.55)
    b.done(sharp=50)


def build_all():
    b = liner()
    cabin(b)
    cockpit()
    steering_wheel()
    needles()
    hands()
    person('crew_driver', DRV_X, True)
    person('crew_codriver', -DRV_X, False)
