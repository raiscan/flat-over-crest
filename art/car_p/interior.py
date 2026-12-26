"""Cabin of the Teatime: black, round and tidy. Three round dials under one round hood, round vents with rings of metal, a wheel that is flat at the bottom,
two bright braces beside the console, and on the shelf a cup of tea that never spills."""
import bpy, bmesh, math, sys, os
import numpy as np
from mathutils import Vector, Matrix
import design as D
import body, layout
from builder import *
from common import cut_iso, sstep, get_mat, decimated
from parts_wheel import goat

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'cockpit'))
from kit import *

fl = float
DRV_X = 0.360
EYE = Vector((0.360, -0.150, 1.085))
HUB = Vector((DRV_X, 0.235, 0.886))
TILT = 24
COL = Vector((0, -math.cos(rad(TILT)), math.sin(rad(TILT))))                 # column axis, towards the driver
WU = Vector((0, math.sin(rad(TILT)), math.cos(rad(TILT))))                   # "up" in the plane of the wheel
WHEEL = frame(Vector((1, 0, 0)), WU, COL, HUB)                               # x right, y up, z towards the driver
RIM, RT, FLAT = 0.1720, 0.0150, 0.1380                                     # radius, thickness; how far below the hub the flat part runs
NODE_MATRIX = {}
SPAL = {'suit': (0.25, 0.75), 'black': (0.625, 0.125), 'white': (0.75, 0.375), 'red': (0.875, 0.125)}      # material `suit`
# strips of the picture `interior`, painted by textures.py interior()
VINYL, MID, SIDE, LINING, HIDE, CARPET = LEATHER, px(0, 320, 1024, 416, 2), px(0, 416, 1024, 512, 2), SUEDE, TAN, px(0, 800, 1024, 896, 2)
EP = {n: ((i + .5) / 16, 1 - 913 / 1024) for i, n in enumerate(('pillar', 'china', 'biscuit', 'tea', 'scarlet', 'ink', 'jam', 'tape', 'sugar', 'note', 'amber', 'rubber', 'chalk', 'grey', 'blue', 'gold'))}
D_WARN, D_TEMP, D_GEAR, D_CLOCK, D_DISC, D_HEAT, D_NAME = px(512, 384, 768, 448, 1), D_SM[0], D_SM[1], D_SM[2], D_SM[3], D_LABELS, px(512, 448, 768, 512, 1)
TIN = px(0, 440, 640, 875, 2)                                                 # the lid of the biscuit tin, in the picture of the number plates
UPV = lambda c: Vector((0, 0, 1)); BACK = lambda c: Vector((0, -1, 0.2)); BELOW = lambda c: Vector((0, -1, -0.6))


def tr(R): return [list(q) for q in zip(*R)]
def under_glass(x, y, z, gap=0.014): p, _ = top_pt(x, y, 'gh'); return min(z, p.z - gap) if p is not None else z


# ------------------------------------------------------------------ the shell from inside
ZL_ = 1.196                                                                  # above this line the lining is cloth, below it the pillars wear grey plastic
SCUT = 0.235                                                                 # floor


def liner():
    b = MB('interior'); src = body.MASTER['gh_ob'].data; bm = bmesh.new(); bm.from_mesh(src); body.fine_glass(bm)
    for f, pred in ((body.f_side_glass, lambda c: abs(c.x) > 0.50 and c.z < 1.350 and -1.60 < c.y < 0.90), (body.f_windscreen, lambda c: c.y > 0.02), (body.f_backlight, lambda c: c.y < -0.95)):
        g = lambda co, f=f: f(co) - 0.0035
        cut_iso(bm, g, [fa for fa in bm.faces if pred(fa.calc_center_median())]); bmesh.ops.delete(bm, geom=[fa for fa in bm.faces if pred(fa.calc_center_median()) and g(fa.calc_center_median()) < 0], context='FACES')
    bmesh.ops.delete(bm, geom=[fa for fa in bm.faces for c in (fa.calc_center_median(),) if c.y < -1.45 and c.z < 0.978], context='FACES')          # under the ledge of the rear window nobody sees it, and its corner would poke through the skin
    bm.normal_update(); TH = 0.011; orig = {v: v.co.copy() for v in bm.verts}; nrm = {v: v.normal.copy() for v in bm.verts}; bl = []
    for e in bm.edges:
        if e.is_boundary and min(e.verts[0].co.z, e.verts[1].co.z) > 0.905 and not (max(v.co.y for v in e.verts) < -1.42 and min(v.co.z for v in e.verts) < 1.000): l = e.link_loops[0]; bl.append((l.vert, l.link_loop_next.vert))
    for v in bm.verts: v.co = v.co - nrm[v] * (TH + 0.010 * fl(sstep(0.02, 0.18, -orig[v].y)))
    for a, c in bl: va = bm.verts.new(orig[a] - nrm[a] * 0.003); vc = bm.verts.new(orig[c] - nrm[c] * 0.003); bm.faces.new([c, a, va, vc])
    for fa in bm.faces: fa.normal_flip()
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); me = bpy.data.meshes.new('tmp'); bm.to_mesh(me); bm.free(); me = decimated(me, 0.22); bm = bmesh.new(); bm.from_mesh(me); cut_iso(bm, lambda c: c.z - ZL_, bm.faces[:]); bm.to_mesh(me); bm.free(); b.bm.from_mesh(me); b.adopt(); ri = b.mi('interior')
    for f in b.last:
        c0 = f.calc_center_median(); f.smooth = True; roof = c0.z > ZL_; f.material_index = ri
        for lp in f.loops: c = lp.vert.co; lp[b.uv].uv = (c.y / 0.55, LINING[1] + (LINING[3] - LINING[1]) * abs((c.x / 0.30 + 9.5) % 2 - 1)) if roof else EP['pillar']
    bm = bmesh.new(); bm.from_mesh(body.MASTER['low_ob'].data); bm.normal_update()                                                          # lower side walls
    bmesh.ops.delete(bm, geom=[fa for fa in bm.faces for c in (fa.calc_center_median(),) if not (-1.62 < c.y < 0.90) or fa.normal.z > 0.55 or c.z < 0.235 or body.arch_f(c) < 0.15 and abs(c.x) > 0.5], context='FACES'); bm.normal_update()
    for v in bm.verts: v.co = v.co - v.normal * 0.028
    for fa in bm.faces: fa.normal_flip()
    me = bpy.data.meshes.new('tmp2'); bm.to_mesh(me); bm.free(); me = decimated(me, 0.10); b.bm.from_mesh(me); b.adopt(); i2 = b.mi('interior')
    for f in b.last: f.material_index = i2; f.smooth = True
    b.pal(IP['dark']); return b


def side_rail(y):
    """profile of the padded sill under a side window: x, z from the glass inwards; in front it stays behind the pillar, which turns inwards there"""
    z0 = D.ZB(y) + 0.006; p, _ = side_pt(1, y, z0, 'gh'); xg = min(fl(D.gb_side(y)), p.x + (0.004 if y < 0.60 else -0.004)); return [(xg + dx, z0 + dz) for dx, dz in ((-0.002, -0.004), (-0.014, 0.003), (-0.030, 0.002), (-0.042, -0.006), (-0.047, -0.020), (-0.049, -0.060))]


def cabin(b):
    # carpet over floor and tunnel, up the firewall in front
    zf = lambda x: SCUT + (0.115 if abs(x) < 0.09 else 0.0); xs = [-0.755, -0.45, -0.165, -0.125, -0.085, 0.085, 0.125, 0.165, 0.45, 0.755]
    sheet(b, [[(x, y, zf(x)) for x in xs] for y in (0.660, 0.40, 0.0, -0.40, -0.700)], rect=CARPET, ulen=0.50, want=UPV)
    sheet(b, [[(x, y, z) for x in (-0.755, -0.165, 0.165, 0.755)] for y, z in ((0.660, SCUT), (0.790, 0.330), (0.870, 0.480))], rect=CARPET, ulen=0.50, want=lambda c: Vector((0, -0.6, 1)))
    b.grid([[(x, 0.872 + 0.02 * (z > 0.6), z) for x in (-0.76, 0, 0.76)] for z in (0.470, 0.66, 0.870)], 'interior').orient_last(lambda c: Vector((0, -1, 0))).pal(IP['dark'])
    for sx in (-1, 1): sheet(b, [[(sx * x, y, z) for y in (0.760, 0.3, -0.30, -0.82)] for x, z in ((0.700, SCUT + 0.002), (0.716, 0.330), (0.745, 0.345))], rect=CARPET, ulen=0.50, want=lambda c, sx=sx: Vector((-sx, 0, 0.8)))          # sill
    # behind the seats: a flat deck with carpet, room for one tin
    b.grid([[(x, -0.846, z) for x in (-0.74, 0, 0.74)] for z in (0.230, 0.745)], 'interior').orient_last(lambda c: Vector((0, 1, 0))).pal(IP['dark'])
    sheet(b, [[(x, y, z) for x in (-0.80, -0.40, 0, 0.40, 0.80)] for y, z in ((-0.840, 0.728), (-0.852, 0.745), (-1.20, 0.747), (-1.600, 0.747))], rect=CARPET, ulen=0.50, want=lambda c: Vector((0, 0.2, 1)))
    for sx in (-1, 1):
        nx = Vector((-sx, 0, 0.4)); xs_ = [side_rail(y) for y in np.linspace(-0.446, -1.500, 9)]; ys_ = list(np.linspace(-0.446, -1.500, 9)); sheet(b, tr([[(sx * x, y, z) for x, z in q] for q, y in zip(xs_, ys_)]), rect=VINYL, ulen=0.42, want=lambda c, sx=sx: Vector((-sx, 0, 1.2)))
        sheet(b, [[(sx * (q[-1][0] + dx), y, q[-1][1] + (0.745 - q[-1][1]) * t) for q, y in zip(xs_, ys_)] for t, dx in ((0.0, 0.0), (0.30, 0.004), (1.0, 0.030))], rect=VINYL, ulen=0.42, want=lambda c, nx=nx: nx)
        b.grid([[(sx * 0.780, y, z) for y in (-0.430, -0.846)] for z in (0.300, 0.900)], 'interior').orient_last(lambda c, sx=sx: Vector((-sx, 0, 0))).pal(IP['dark'])
    P = []                                                                    # padded sill along the foot of the rear window
    for x in np.linspace(-0.545, 0.545, 16): yb = fl(D.gb_rear(x)); zb = fl(D.T_low(x, yb)) - 0.012; P.append([(x, yb + dy, zb + dz) for dy, dz in ((0.040, 0.026), (0.054, 0.028), (0.072, 0.022), (0.082, 0.002), (0.086, -0.060), (0.090, 0.745 - zb))])
    sheet(b, tr(P), rect=VINYL, ulen=0.42, want=lambda c: Vector((0, 1, 1.0)))
    gate(b)
    h0 = Vector((-0.045, -0.235, 0.362)); d = Vector((0.0, 0.93, 0.36)).normalized(); b.tube([h0, h0 + d * 0.15, h0 + d * 0.19], 0.0095, 'metal_dark', segs=9); b.tube([h0 + d * 0.15, h0 + d * 0.16, h0 + d * 0.285, h0 + d * 0.300], 0.0165, 'interior', segs=12, scale=[0.7, 1, 1, 0.75]).pal(IP['black']); b.cyl(0.0065, 0.0065, 0.016, T(h0 + d * 0.306) @ align_z(d), 'metal_bright', segs=10).pal(MP['chrome']); b.box((0.056, 0.110, 0.028), T(h0 + Vector((0, 0.02, -0.004))), 'interior', bevel=0.008).pal(IP['black'])
    for k, px_ in enumerate((0.235, 0.335, 0.465)):                              # drilled pedals
        w, h = (0.056, 0.066) if k < 2 else (0.046, 0.115); Mp = T((px_, 0.735, 0.370)) @ RX(-0.5); b.box((w, 0.008, h), Mp, 'metal_bright', bevel=0.003).pal(MP['silver']); b.tube([(px_, 0.740, 0.38), (px_, 0.840, 0.53)], 0.0065, 'metal_dark', segs=6)
        for i in range(-1, 2):
            for j in range(-1, 2): b.cyl(0.0050, 0.0050, 0.0010, Mp @ T(i * w * 0.28, -0.0044, j * h * 0.30) @ Z2Y, 'interior', segs=8).pal(IP['black'])
    b.box((0.090, 0.010, 0.170), T((0.590, 0.745, 0.360)) @ RX(-0.62), 'metal_bright', bevel=0.003).pal(MP['silver'])
    b.box((0.300, 0.010, 0.200), T((-DRV_X, 0.690, 0.350)) @ RX(-0.9), 'metal_bright', bevel=0.003).pal(MP['silver'])
    E_ = T((-0.600, 0.170, 0.300)) @ RZ(0.06) @ Z2Y; b.lathe([(0.0005, -0.150), (0.032, -0.148), (0.043, -0.138), (0.043, 0.110), (0.036, 0.132), (0.016, 0.142), (0.015, 0.158)], E_, 'interior', segs=20).pal(EP['scarlet']); b.cyl(0.016, 0.014, 0.022, E_ @ T(0, 0, 0.168), 'metal_dark', segs=10); b.lathe([(0.0436, -0.016), (0.0446, -0.012), (0.0446, 0.012), (0.0436, 0.016)], E_ @ T(0, 0, 0.040), 'metal_bright', segs=20).pal(MP['silver'])
    for sx in (-1, 1):
        x = sx * DRV_X; bucket(b, x, MID, SIDE, EP['amber'], 0.42)
        for s2 in (-1, 1): b.box((0.028, 0.42, 0.05), T((x + s2 * 0.150, -0.20, 0.280)), 'metal_dark'); b.box((0.010, 0.30, 0.10), T((x + s2 * 0.220, -0.22, 0.335)), 'metal_dark')
    b.done(sharp=42)


def gate(b):
    """console with a short lever in a round metal cuff, and beside it two bright braces that hold up the dashboard"""
    C = Vector((0.070, 0.205, 0.5560)); up = Vector((0, -0.34, 1)).normalized(); X = Vector((1, 0, 0)); M = frame(X, up.cross(X), up, C); P = []
    for y, z, w in ((0.560, 0.735, 0.105), (0.420, 0.660, 0.100), (0.290, 0.575, 0.094), (0.150, 0.523, 0.090), (0.080, 0.470, 0.088), (0.040, 0.360, 0.088)): P.append([(0.020 + s * w, y, zz) for s, zz in ((-1.0, 0.235), (-1.0, z - 0.012), (-0.93, z), (0, z), (1.0, z), (1.62, z), (1.70, z - 0.012), (1.70, 0.235))])
    sheet(b, P, rect=VINYL, ulen=0.42, want=lambda c: Vector((c.x - 0.045, -0.3, c.z - 0.42)))
    b.lathe([(0.0620, -0.012), (0.0620, 0.0030), (0.0590, 0.0070), (0.0500, 0.0085), (0.0470, 0.0070), (0.0460, 0.0010)], M, 'metal_bright', segs=36).pal(MP['silver'])
    for k in range(6): screw(b, M @ RZ(TAU * k / 6 + 0.3) @ T(0.0548, 0, 0.0082), 0.0034)
    b.lathe([(0.0465, 0.002), (0.0440, 0.012), (0.0360, 0.018), (0.0345, 0.024), (0.0350, 0.029), (0.0270, 0.036), (0.0255, 0.042), (0.0262, 0.047), (0.0180, 0.056), (0.0110, 0.074), (0.0070, 0.080)], M, 'interior', segs=22).pal(IP['black'])
    f = M @ Vector((0.0, 0.0, 0.060)); k = C + Vector((0.004, -0.030, 0.186)); d = (k - f).normalized(); b.tube([f, f.lerp(k, 0.5), k], 0.0062, 'metal_bright', segs=12).pal(MP['chrome'])
    b.lathe([(0.0062, -0.006), (0.0125, 0.0), (0.0125, 0.010), (0.0090, 0.014)], T(k - d * 0.032) @ align_z(d), 'metal_bright', segs=18).pal(MP['chrome']); b.sphere(0.0280, T(k), 'metal_bright', u=24, v=14).pal(MP['silver'])
    Z = (EYE - k).normalized(); Z = (Z + Vector((0, 0, 0.9))).normalized(); X2 = Vector((0, 1, 0)).cross(Z).normalized(); dome(b, frame(X2, Z.cross(X2), Z, k + Z * 0.0226), 0.0158, 0.0060, D_GEAR, segs=22, rings=3)
    for x0, x1 in ((-0.128, -0.104), (0.222, 0.206)):                          # the braces: flat bars with a foot at each end
        A_, B_ = Vector((x0, 0.4020, 0.7450)), Vector((x1, 0.0350, 0.3620)); d = (B_ - A_).normalized(); n = Vector((1, 0, 0)).cross(d); n = n if n.z > 0 else -n; Q = [A_, A_ + d * 0.03, A_.lerp(B_, 0.5) + n * 0.012, B_ - d * 0.03, B_]
        sec = lambda p, w, h: [p + Vector((sx * w, 0, 0)) + n * hh for sx, hh in ((-1, 0.0), (-0.86, h), (0.86, h), (1, 0.0), (0.86, -h), (-0.86, -h), (-1, 0.0))]
        sheet(b, [sec(p, 0.0135, 0.0055) for p in smooth(Q, 9)], mat='metal_bright', rect=BRUSHED, ulen=0.30, want=lambda c, A_=A_, d=d: c - (A_ + d * (c - A_).dot(d)), swap=True)
        for p, m in ((A_ + d * 0.012, 1), (B_ - d * 0.012, -1)): Mf = frame(Vector((1, 0, 0)), -d, n, p + n * 0.0050); slab(b, Mf, rounded(0.040, 0.034, 0.008), -0.010, 0.0030, 'metal_bright', MP['silver'], bevel=0.0015); [screw(b, Mf @ T(q * 0.0125, 0, 0.0030), 0.0042) for q in (-1, 1)]


# ------------------------------------------------------------------ the dashboard: low, a round hood over three dials
YF = lambda x: 0.4150 - 0.030 * (abs(x) / 0.76) ** 2.4                       # face of the shelf in plan
CR = 0.8980                                                                  # height of the shelf
BY = 0.3920                                                                  # panel of the instruments
FT = math.tan(rad(12))
ZI = 0.9380                                                                  # middle of the instruments
DIALS = {'needle_rpm': (DRV_X, ZI + 0.0080, 0.0600), 'needle_speed': (DRV_X + 0.1120, ZI - 0.0140, 0.0420)}      # x, z, radius
LITTLE = (DRV_X - 0.1120, ZI - 0.0140, 0.0420)


def pod(x, z): return facing((x, BY - (ZI - z) * FT, z), 12)
def board(x, z, tilt=8): a = abs(x) / 0.76; slope = -0.030 * 2.4 / 0.76 * a ** 1.4 * (1 if x > 0 else -1); return facing((x, YF(x) - 0.006 - (CR - z) * math.tan(rad(tilt)), z), tilt, math.degrees(math.atan(slope)))


def dashboard(b):
    xs = np.linspace(-0.752, 0.752, 35); far, roll, face_, belly = [], [], [], []
    for x in xs:
        yg = max(fl(D.gb_front(min(abs(x), 0.72))) - 0.022, YF(x) + 0.05); zg = min(fl(D.T_low(x, yg)) - 0.004, CR - 0.004); y0 = YF(x)
        far.append([(x, yg, zg), (x, yg - 0.03, under_glass(x, yg - 0.03, CR - 0.003)), (x, (yg + y0) / 2, under_glass(x, (yg + y0) / 2, CR - 0.001)), (x, y0 + 0.036, CR)])
        roll.append([(x, y0 + 0.036, CR), (x, y0 + 0.016, CR - 0.0010), (x, y0 + 0.002, CR - 0.0070), (x, y0 - 0.0050, CR - 0.0170), (x, y0 - 0.0060, CR - 0.0270)]); z0 = CR - 0.0270
        face_.append([(x, y0 - 0.0060, z0), (x, y0 - 0.0090, z0 - 0.050), (x, y0 - 0.0100, 0.765)]); belly.append([(x, y0 - 0.0100, 0.765), (x, y0 - 0.004, 0.748), (x, y0 + 0.030, 0.736), (x, y0 + 0.120, 0.710), (x, y0 + 0.180, 0.600)])
    for rows, want in ((far, lambda c: Vector((0, -0.4, 1))), (roll, lambda c: Vector((0, -0.7, 1))), (face_, BACK), (belly, BELOW)): sheet(b, tr(rows), rect=VINYL, ulen=0.42, want=want)
    # a black strip from the far edge of the dashboard up to the windscreen: behind it lies the painted edge of the body
    def within(x, y, z): return x if abs(x) < 0.60 else math.copysign(min(abs(x), side_pt(1, y, max(z, D.ZB(y) - 0.012), 'gh')[0].x - 0.008), x)      # at its ends the cabin is narrower than the dashboard
    edge = [(x, r[0][1] - 0.0300, CR - 0.0040) for x, r in zip(xs, far)]; b.grid([[(within(x, y, z), y, z - 0.004) for x, y, z in edge], [(q, y - 0.0015, under_glass(q, y - 0.0015, 0.990, 0.0050)) for x, y, z in edge for q in (within(x, y, 0.990),)]], 'interior').orient_last(BACK).pal(IP['black'])
    # ---- hood: one round arch over the three dials
    a, z0, h1 = 0.1800, 0.8660, 0.1450; n = 30; yq = BY - 0.002
    arch = lambda d: [(-(a + d), z0)] + [((a + d) * -math.copysign(abs(math.cos(t)) ** 0.90, math.cos(t)), z0 + 0.012 + (h1 - 0.012 + d) * math.sin(t) ** 0.90) for t in np.linspace(0, math.pi, n)] + [(a + d, z0)]
    row = lambda y, d, lean=0.0: [(DRV_X + x, y - lean * (z - z0), under_glass(DRV_X + x, y, z, 0.010)) for x, z in arch(d)]
    P = [row(yq, 0.0), row(yq - 0.040, 0.002, 0.10), row(yq - 0.050, 0.0055, 0.10), row(yq - 0.052, 0.0090, 0.10), row(yq - 0.046, 0.0125, 0.10), row(yq - 0.030, 0.0135, 0.05), row(yq + 0.060, 0.0100), row(0.560, 0.0020)]
    mid = Vector((DRV_X, 0, ZI - 0.02)); inn = lambda c: Vector((mid.x - c.x, 0, mid.z - c.z)); outw = lambda c: Vector((c.x - mid.x, 0, c.z - mid.z + 0.03))
    sheet(b, P[:3], rect=VINYL, ulen=0.42, want=inn); sheet(b, P[2:5], rect=VINYL, ulen=0.42, want=lambda c: Vector((0, -1, 0)) + outw(c)); sheet(b, P[4:], rect=VINYL, ulen=0.42, want=outw); b.grid([P[7], [(p[0], p[1] + 0.001, CR - 0.02) for p in P[7]]], 'interior').orient_last(lambda c: Vector((0, 1, 0))).pal(IP['dark'])
    stitch(b, [Vector((p[0], p[1] - 0.0002, p[2])) for p in P[5][1:-1]], outw, step=0.0100, l=0.0066, w=0.0018, h=0.0010, uv=EP['amber'])
    M = pod(DRV_X, ZI); o = arch(-0.0010); slab(b, M, [(x, (z - ZI) / math.cos(rad(12))) for x, z in o], -0.016, 0.0, 'interior', None, bevel=0.001, rect=VINYL, ulen=0.42)
    for (x, z, r_), rect, ring in ((DIALS['needle_rpm'], D_TACH, 'chrome'), (DIALS['needle_speed'], D_SPEED, 'chrome'), (LITTLE, D_TEMP, 'chrome')): dial(b, pod(x, z), r_, rect, ring=ring, segs=48, depth=0.009, k=1.075)
    x, z, r_ = LITTLE; needle(b, pod(x, z) @ T(0, 0, 0), r_, 118, DP['black'], hub='black', wide=0.0034, lift=0.0040)                                             # water temperature: always just right
    # shift light on top of the hood, rather large
    s0 = Vector((DRV_X, yq - 0.018, under_glass(DRV_X, yq - 0.018, z0 + h1 + 0.0135))); Ms = T(s0 + Vector((0, 0, 0.012))) @ RX(math.pi / 2); b.lathe([(0.0125, -0.030), (0.0135, -0.004), (0.0125, 0.004), (0.0110, 0.005)], Ms, 'metal_dark', segs=20); dome(b, Ms @ T(0, 0, 0.0040), 0.0110, 0.0050, DP['red'] * 2); b.box((0.010, 0.020, 0.012), T(s0 + Vector((0, 0.010, 0.002))), 'metal_dark')
    M = facing((DRV_X, YF(DRV_X) - 0.0120, 0.8560), 8); slab(b, M, rounded(0.176, 0.0260, 0.006), -0.004, 0.0024, 'interior', IP['black'], bevel=0.0012); plate(b, M @ T(0, 0, 0.0028), 0.168, 0.0210, (D_WARN[0], D_WARN[1] + 0.003, D_WARN[2], D_WARN[3] - 0.003))
    # ---- middle: three round vents with rings of metal, the rally computer, a row of switches, three knobs for the heater
    M = board(0.030, 0.8260); slab(b, M, rounded(0.262, 0.138, 0.030, 5), -0.004, 0.0030, 'interior', IP['black'], bevel=0.0018)
    for x in (-0.0830, 0.0, 0.0830): vent(b, M @ T(x, 0.0310, 0.0030), 0.0290, ring='chrome', slats=4)
    Mt = M @ T(-0.050, -0.0330, 0.0030); slab(b, Mt, rounded(0.126, 0.060, 0.008), -0.002, 0.0130, 'interior', IP['black'], bevel=0.0025); plate(b, Mt @ T(0, 0, 0.0133), 0.112, 0.0500, D_TRIP)
    for k in range(4): toggle(b, M @ T(0.032 + 0.022 * k, -0.0230, 0.0030), up=k != 2, guard='copper' if k == 0 else None, s=0.9)
    plate(b, M @ T(0.064, -0.0500, 0.0034), 0.090, 0.0130, D_NAME)
    M = facing((0.030, YF(0.03) - 0.0150, 0.7250), 6); slab(b, M, rounded(0.232, 0.052, 0.020, 4), -0.050, 0.0, 'interior', None, bevel=0.003, rect=VINYL, ulen=0.42); plate(b, M @ T(0, 0, 0.0004), 0.206, 0.0370, D_HEAT)
    for k, x in enumerate((-0.074, 0.0, 0.074)): q = M @ T(x, 0, 0.0004); b.lathe([(0.0172, 0.0), (0.0172, 0.0050), (0.0160, 0.0060)], q, 'metal_bright', segs=24).pal(MP['chrome']); b.lathe([(0.0150, 0.0), (0.0148, 0.0100), (0.0132, 0.0135), (0.0003, 0.0140)], q, 'interior', segs=22).pal(IP['black']); b.box((0.0022, 0.0130, 0.0012), q @ RZ((0.9, -0.4, 0.3)[k]) @ T(0, 0.0060, 0.0142), 'interior').pal(IP['white'])
    # co-driver: a plate with the name, a friendly label, a handle to hold on to; round vents at both ends
    M = board(-0.430, 0.8320); slab(b, M, rounded(0.330, 0.086, 0.014, 4), -0.004, 0.0030, 'interior', None, bevel=0.002, rect=VINYL, ulen=0.42); plate(b, M @ T(0.085, -0.020, 0.0034), 0.112, 0.0370, D_PLATE2); plate(b, M @ T(-0.075, -0.020, 0.0034) @ RZ(0.02), 0.132, 0.0290, D_LABEL2)
    b.tube([tuple(v) for v in smooth([M @ Vector(p) for p in ((-0.130, 0.0215, 0.002), (-0.126, 0.0225, 0.026), (-0.100, 0.0235, 0.034), (0.100, 0.0235, 0.034), (0.126, 0.0225, 0.026), (0.130, 0.0215, 0.002))], 22)], 0.0085, 'metal_bright', segs=10).pal(MP['silver'])
    for x in (0.672, -0.672): vent(b, board(x, 0.8480) @ T(0, 0, 0.002), 0.0330, ring='chrome', slats=5)
    # right of the wheel: starter button under a ring of bright metal, two little switches
    M = board(0.580, 0.8260); slab(b, M, rounded(0.074, 0.054, 0.008), -0.003, 0.0026, 'interior', IP['black'], bevel=0.001); b.lathe([(0.0165, 0.0026), (0.0165, 0.0075), (0.0140, 0.0085), (0.0132, 0.0060)], M, 'metal_bright', segs=26).pal(MP['chrome']); dome(b, M @ T(0, 0, 0.0062), 0.0130, 0.0024, D_START)
    # column, stalks
    b.lathe([(0.024, -0.026), (0.030, -0.040), (0.034, -0.090), (0.038, -0.160)], WHEEL, 'interior', segs=18).pal(IP['black'])
    for sx in (-1, 1): p = [Vector((sx * 0.028, 0.0, -0.060)), Vector((sx * 0.080, 0.008, -0.056)), Vector((sx * 0.124, 0.014, -0.048))]; b.tube([WHEEL @ q for q in p], 0.0042, 'interior', segs=8, scale=[1, 1, 1.35]).pal(IP['black']); b.sphere(0.0068, T(WHEEL @ p[2]), 'interior', u=10, v=6).pal(IP['black'])
    # disc in the corner of the windscreen
    x, y = -0.430, 0.700; p, n = top_pt(x, y, 'gh'); Z = -n; X = Vector((1, 0, 0)); X = (X - Z * X.dot(Z)).normalized(); M = frame(X, Z.cross(X), Z, p + Z * 0.0060); disc(b, M, 0.0370, D_DISC, 0.0, 28); disc(b, M @ RY(math.pi), 0.0370, D_DISC, 0.0004, 28)
    tea(b)


def tea(b):
    """a cup of tea on its saucer, in a ring of rubber, with two lumps of sugar and a spoon. It stands there as if the car were a drawing room"""
    x, y = -0.225, 0.505; M = T((x, y, under_glass(x, y, CR) + 0.0004)) @ RZ(rad(-38)) @ Matrix.Scale(1.22, 4); n = 36
    b.lathe([(0.0560, 0.0), (0.0600, 0.0002), (0.0780, 0.0002), (0.0800, 0.0040), (0.0780, 0.0095), (0.0730, 0.0105), (0.0690, 0.0080)], M, 'interior', segs=n).pal(EP['rubber'])
    b.lathe([(0.0005, 0.0030), (0.0400, 0.0030), (0.0660, 0.0100), (0.0715, 0.0140), (0.0722, 0.0150), (0.0712, 0.0156), (0.0640, 0.0116), (0.0440, 0.0062), (0.0280, 0.0052), (0.0005, 0.0050)], M, 'interior', segs=n).pal(EP['china'])
    b.lathe([(0.0702, 0.0154), (0.0672, 0.0137)], M @ T(0, 0, 0.0003), 'interior', segs=n).pal(EP['blue'])
    b.lathe([(0.0005, 0.0052), (0.0200, 0.0052), (0.0205, 0.0086), (0.0230, 0.0110), (0.0330, 0.0220), (0.0390, 0.0360), (0.0420, 0.0520), (0.0438, 0.0640), (0.0436, 0.0650), (0.0422, 0.0650), (0.0410, 0.0610), (0.0396, 0.0500)], M, 'interior', segs=n).pal(EP['china'])
    b.lathe([(0.0429, 0.0560), (0.0438, 0.0615)], M @ Matrix.Diagonal((1.012, 1.012, 1, 1)), 'interior', segs=n).pal(EP['blue'])
    b.lathe([(0.0412, 0.0560), (0.0385, 0.0556), (0.0005, 0.0556)], M, 'interior', segs=n).pal(EP['tea'])
    b.tube(smooth([M @ Vector(p) for p in ((0.0405, 0, 0.0520), (0.0560, 0, 0.0560), (0.0660, 0, 0.0480), (0.0610, 0, 0.0330), (0.0480, 0, 0.0250), (0.0335, 0, 0.0245))], 16), 1.0, 'interior', segs=8, squash=(0.0052, 0.0036)).pal(EP['china'])
    q = M @ RZ(rad(-112)); z = Vector((1, 0, 0.36)).normalized(); X = Vector((0, 1, 0)); goat(b, q @ frame(X, z.cross(X), z, (0.0392, 0, 0.0350)), 0.0135, 'interior', EP['blue'])          # the maker's goat, in blue, towards the driver
    for a, t, h in ((-150, 0.3, 0.0), (-172, 1.0, 0.0008)): b.box((0.0125, 0.0125, 0.0110), M @ RZ(rad(a)) @ T(0.0545, 0, 0.0142 + h) @ RY(-0.27) @ RZ(t), 'interior', bevel=0.0012).pal(EP['sugar'])
    S = M @ RZ(rad(-70)) @ T(0.0545, 0, 0.0112) @ RZ(rad(82)); b.tube([S @ Vector(p) for p in ((-0.012, 0, 0.0030), (0.020, 0, 0.0045), (0.060, 0, 0.0110))], 1.0, 'metal_bright', segs=6, squash=(0.0026, 0.0012)).pal(MP['silver']); b.sphere(1.0, S @ T(-0.020, 0, 0.0030), 'metal_bright', u=14, v=8, scale=(0.0130, 0.0085, 0.0026)).pal(MP['silver'])


def tin(b):
    """the biscuit tin, strapped to the cage behind the seats; its lid looks out of the rear window"""
    M = facing((0.0, -0.735, 0.9740), 14); w, h = 0.262, 0.178; slab(b, M, rounded(w - 0.010, h - 0.010, 0.020, 4), -0.040, 0.030, 'interior', EP['scarlet'], bevel=0.004); slab(b, M, rounded(w, h, 0.024, 5), 0.020, 0.0420, 'interior', EP['biscuit'], bevel=0.004, steps=3); plate(b, M @ T(0, 0, 0.0424), w - 0.016, h - 0.014, TIN, mat='plate')
    for x in (-0.1090, 0.1090):
        P = [(x, h / 2 + 0.002, 0.0436), (x, -h / 2 - 0.002, 0.0436), (x, -h / 2 - 0.004, 0.038), (x, -h / 2 - 0.004, -0.040), (x, -h / 2, -0.0430), (x, h / 2, -0.0430), (x, h / 2 + 0.004, -0.040), (x, h / 2 + 0.004, 0.038)]
        for a_, c_ in zip(P, P[1:] + P[:1]): p, q = Vector(a_), Vector(c_); L = (q - p).length; X = (q - p).normalized(); Y = Vector((1, 0, 0)); b.box((L + 0.002, 0.0170, 0.0022), M @ T((p + q) / 2) @ frame(X, Y, X.cross(Y), (0, 0, 0)), 'interior').pal(EP['rubber'])
        slab(b, M @ T(x, 0.030, 0.0440), rounded(0.026, 0.024, 0.004), 0.0, 0.0042, 'metal_bright', MP['silver'], bevel=0.001)


def mirror_inside(b):
    M = facing((0.070, 0.235, 1.1980), -4.0, 24); w, h = 0.176, 0.044; o = rounded(w, h, 0.0180, 6); slab(b, M @ RY(math.pi), o, -0.002, 0.022, 'interior', IP['black'], bevel=0.010, steps=3); b.tube([M @ Vector((x, y, 0.0022)) for x, y in o + o[:1]], 0.0022, 'trim', segs=6, caps=False); q = rounded(w - 0.004, h - 0.004, 0.0165, 6); n = M.to_3x3() @ Vector((0, 0, 1))
    b.grid([[M @ Vector((x * f, y * f, 0.0024 + 0.0022 * (1 - (x * f / w * 2) ** 2) * (1 - (y * f / h * 2) ** 2))) for x, y in q + q[:1]] for f in (1, 0.75, 0.5, 0.25, 0.001)], 'mirror'); b.orient_last(lambda c: n); top = M @ Vector((0, 0.012, -0.018)); p, n2 = top_pt(0.060, 0.270, 'gh'); foot = p - n2 * 0.012; b.sphere(0.0090, T(top), 'interior', u=12, v=8).pal(IP['black'])
    b.tube(smooth([top, top.lerp(foot, 0.5) + Vector((0, 0.010, 0)), foot], 8), 0.0048, 'interior', segs=8).pal(IP['black']); b.lathe([(0.018, 0.0), (0.018, 0.003), (0.012, 0.006), (0.0004, 0.0065)], T(foot) @ align_z(-n2), 'interior', segs=16).pal(IP['black'])
    for sx in (-1, 1):                                                        # sun visors, folded up
        us, vs = np.linspace(-1, 1, 9), np.linspace(-1, 1, 6); pad = lambda u, v, d: (lambda p, n: p - n * (0.015 + d))(*top_pt(sx * (0.290 + 0.140 * u * (1 - 0.04 * abs(v) ** 6)), 0.150 + 0.060 * v * (1 - 0.10 * abs(u) ** 8), 'gh')); b.grid([[pad(u, v, 0.010 * (1 - u ** 6) * (1 - v ** 6)) for u in us] for v in vs], 'interior', uvfn=lambda c: (c.x / 0.55, VINYL[1] + (VINYL[3] - VINYL[1]) * (0.5 + (c.y - 0.150) / 0.30))).orient_last(lambda c: Vector((0, 0, -1)))
        rim = [pad(u, -1, 0) for u in us] + [pad(1, v, 0) for v in vs[1:]] + [pad(u, 1, 0) for u in us[::-1][1:]] + [pad(-1, v, 0) for v in vs[::-1][1:-1]]; b.tube(rim + rim[:1], 0.0032, 'interior', segs=5, caps=False).pal(IP['black'])


def doors_inside(b):
    """black card with a cushion, a metal handle, a speaker"""
    for sx in (-1, 1):
        nx = Vector((-sx, 0, 0)); yR = list(np.linspace(0.735, -0.394, 11)); IN = Vector((-sx, 0, 1.2)); rail = [[(sx * x, y, z) for x, z in side_rail(y)] for y in yR]
        sheet(b, tr(rail), rect=VINYL, ulen=0.42, want=lambda c, IN=IN: IN); xa = lambda y: fl(D.gb_side(y)) - 0.049; lo = lambda y: fl(D.side_x(y)) - 0.122
        xi = lambda y, z: xa(y) + (lo(y) - xa(y)) * fl(sstep(0.80, 0.66, z)); sheet(b, [[(sx * xi(y, z or D.ZB(y) - 0.052), y, z or D.ZB(y) - 0.052) for y in yR] for z in (None, 0.790, 0.720, 0.660, 0.55, 0.42, 0.300)], rect=VINYL, ulen=0.42, want=lambda c, nx=nx: nx)
        cu = [[(sx * (xi(y, z) - 0.010 * min(1, 3.2 * (1 - abs(v))) * min(1, 3.2 * (1 - abs(u))) - 0.0015), y, z) for u in np.linspace(-1, 1, 9) for y in (0.165 + 0.40 * u,)] for v in np.linspace(-1, 1, 7) for z in (0.672 + 0.072 * v,)]; sheet(b, cu, rect=MID, ulen=0.42, want=lambda c, nx=nx: nx, fit=True)
        y0 = 0.050; b.tube([tuple(v) for v in smooth([(sx * (xi(y, 0.755) - h), y, z) for y, z, h in ((0.230, 0.772, 0.0), (0.205, 0.772, 0.034), (0.050, 0.776, 0.040), (-0.105, 0.772, 0.034), (-0.130, 0.772, 0.0))], 16)], 0.0100, 'metal_bright', segs=10).pal(MP['silver'])
        Hh = Vector((sx * xi(-0.250, 0.760), -0.250, 0.765)); b.box((0.006, 0.080, 0.042), T(Hh), 'interior', bevel=0.003).pal(IP['black']); b.box((0.010, 0.056, 0.012), T(Hh + nx * 0.008), 'metal_bright', bevel=0.003).pal(MP['silver'])
        yw, zw = 0.420, 0.735; H = frame(Vector((0, -sx, 0)), Vector((0, 0, 1)), nx, (sx * xi(yw, zw), yw, zw)); b.lathe([(0.020, 0.0), (0.020, 0.004), (0.013, 0.010), (0.0004, 0.0110)], H, 'interior', segs=20).pal(IP['black']); tip = Vector((0.070 * math.cos(2.3), 0.070 * math.sin(2.3), 0.018)); b.tube([H @ Vector((0, 0, 0.010)), H @ (tip * 0.5 + Vector((0, 0, 0.005))), H @ tip], 1.0, 'interior', segs=8, squash=(0.0080, 0.0042)).pal(IP['black']); b.lathe([(0.0050, 0.0), (0.0100, 0.004), (0.0105, 0.016), (0.0080, 0.021), (0.0003, 0.022)], H @ T(tip), 'interior', segs=14).pal(IP['black'])      # winder
        Ms = frame(Vector((0, -sx, 0)), Vector((0, 0, 1)), nx, (sx * (xi(0.560, 0.45) - 0.001), 0.560, 0.430)); b.lathe([(0.080, 0.0), (0.080, 0.007), (0.076, 0.010), (0.071, 0.009), (0.070, 0.005)], Ms, 'metal_bright', segs=30).pal(MP['chrome']); b.lathe([(0.070, 0.005), (0.0004, 0.003)], Ms, 'interior', segs=30).pal(IP['black'])
        for r in (0.020, 0.036, 0.052): b.lathe([(r - 0.003, 0.0040), (r, 0.0062), (r + 0.003, 0.0046)], Ms, 'interior', segs=26).pal(IP['dark'])


def window_frames(b):
    bvh = body.MASTER['gh'][0]; ray_ = lambda o, d: bvh.ray_cast(Vector(o), Vector(d))[0]
    P = [ray_((x, 3, z), (0, -1, 0)) for x, z in trace_edge(lambda x, z: body.f_windscreen(Vector((x, 0.5, z))), 0.0, 1.10, -24, 204, -0.0085, tol=0.0012)]; bead(b, bvh, [p for p in P if p is not None], (0, 0.65, 1.10), (0, -0.25, 1.06), IP['black'], w=0.018, flange=0.030, deep=0.0040)
    P = [ray_((x, -3, z), (0, 1, 0)) for x, z in trace_edge(lambda x, z: body.f_backlight(Vector((x, -1.4, z))), 0.0, 1.085, -90, 270, -0.0060, tol=0.0014, far=0.12)]; bead(b, bvh, [p for p in P if p is not None], (0, -1.40, 1.085), (0, -0.5, 1.06), IP['black'], w=0.018, flange=0.030, deep=0.0040)
    for sx in (-1, 1):
        for f, c, a0, a1 in ((body._ffg, (0.00, 1.06), -40, 220), (body._frg, (-0.70, 1.035), 0, 360)):
            P = [ray_((sx * 3, y, z), (-sx, 0, 0)) for y, z in trace_edge(f, *c, a0, a1, 0.0005, tol=0.0012)]; bead(b, bvh, [p for p in P if p is not None], (sx * 0.70, *c), (0, -0.05 if c[0] > -0.5 else -0.5, 1.06), IP['black'], w=0.014, flange=0.018 if c[0] > -0.5 else 0.014, deep=0.0040)


# ------------------------------------------------------------------ cage: a node of its own; the plain road car is sold without it
def pillar_edges(t, sx=1):
    """windscreen edge and side window edge at height share t (0 = foot)"""
    q = D.gh_wall(np.full(len(D.GB3), t)); s, e = q[D.GA0 + 2], q[D.GA1]; return Vector((sx * (s[0] - 0.008), s[1], s[2])), Vector((sx * e[0], e[1] - 0.004, e[2]))


def cage():
    """thin tubes close to the skin; foam only where a helmet could reach"""
    b = MB('cage'); R = 0.0190; bvh = body.MASTER['gh'][0]; YH = -0.700; NODE_MATRIX['cage'] = T((0, YH, SCUT))
    def skin(p, d):
        loc, n, i, dist = bvh.find_nearest(p); n = n if n.dot(loc - Vector((0, -0.25, 0.95))) > 0 else -n; return loc - n * d
    def under(P, r):
        """a smoothed way swings out at its corners: every point back below the skin, r and a finger's breadth deep"""
        out = []
        for p in P:
            p = Vector(p); loc, n, i, dist = bvh.find_nearest(p); n = n if n.dot(loc - Vector((0, -0.25, 0.95))) > 0 else -n; d = (loc - p).dot(n) - r - 0.009; out.append(p + n * min(d, 0.0) if p.z > 0.98 else p)
        return out
    rz = lambda x, y: min(fl(D.T_roof(x, y)), bvh.ray_cast(Vector((x, y, 3)), Vector((0, 0, -1)))[0].z) - 0.043      # below the real skin: at the corners it is rounder than the roof
    wx = lambda y, z: abs(bvh.ray_cast(Vector((3, y, z)), Vector((-1, 0, 0)))[0].x)
    for sx in (-1, 1):
        leg = []
        for t in np.linspace(0.05, 0.90, 9): s, e = pillar_edges(t, sx); leg.append(skin(s.lerp(e, 0.56), 0.011 + 0.0165 + 0.003))
        ht = Vector((sx * 0.440, YH, rz(0.440, YH))); at = Vector((sx * 0.425, -0.015, rz(0.425, -0.015))); p = smooth([(sx * 0.700, 0.640, 0.245), (sx * 0.700, 0.690, 0.720), leg[0] + Vector((0, -0.012, -0.050))] + leg + [at], 28); p = under(p, 0.0195); b.tube(p, 0.0165, 'cage', segs=10)
        b.tube(under(smooth([at, (sx * 0.450, -0.32, rz(0.450, -0.32)), ht], 10), R), R, 'cage', segs=10); tubeuv(b, p[19:], 0.0195, rect=VINYL, ulen=0.26, segs=12); b.sphere(0.0222, T(at), 'interior', u=12, v=8).pal(IP['black'])
        hoop = [(sx * (wx(YH, z) - 0.050), YH, z) for z in (0.975, 1.060, 1.140, 1.205)]
        b.tube(under(smooth([(sx * 0.690, YH, 0.24), (sx * 0.680, YH, 0.80)] + hoop + [ht, (sx * 0.24, YH, rz(0.24, YH)), (0, YH, rz(0, YH))], 24), 0.0262), R, 'cage', segs=10); tubeuv(b, under(smooth([at, (sx * 0.24, -0.005, rz(0.24, -0.005)), (0, 0.000, rz(0, 0.000))], 9), 0.0205), 0.0205, rect=VINYL, ulen=0.26, segs=12)
        b.tube([ht, (sx * 0.450, -1.400, 0.760)], R, 'cage', segs=10); b.box((0.090, 0.110, 0.008), T((sx * 0.450, -1.405, 0.753)), 'metal_dark')
        b.tube(smooth([(sx * 0.706, 0.660, 0.700), (sx * 0.706, 0.28, 0.585), (sx * 0.706, -0.20, 0.520), (sx * 0.688, YH, 0.500)], 12), R * 0.95, 'cage', segs=10); b.tube(smooth([(sx * 0.702, 0.640, 0.32), (sx * 0.706, 0.10, 0.45), (sx * 0.706, -0.20, 0.520)], 8), R * 0.9, 'cage', segs=10)
        b.box((0.090, 0.110, 0.008), T((sx * 0.690, YH, SCUT + 0.006)), 'metal_dark'); b.box((0.090, 0.110, 0.008), T((sx * 0.690, 0.640, SCUT + 0.006)), 'metal_dark')
        tubeuv(b, under(smooth([(sx * 0.180, YH, rz(0.18, YH)), (sx * 0.34, YH, rz(0.34, YH)), ht, hoop[3], hoop[2]], 12), 0.0262), 0.0262, rect=VINYL, ulen=0.30, segs=12)
    b.tube([(-0.688, YH - 0.02, 0.860), (0.688, YH - 0.02, 0.860)], R, 'cage', segs=10); b.tube([(-0.690, YH, 0.30), (0.440, YH, rz(0.440, YH))], R * 0.9, 'cage', segs=10); tin(b); b.done(sharp=40)


def cockpit(): b = MB('interior'); dashboard(b); window_frames(b); doors_inside(b); mirror_inside(b); b.done(sharp=40)


# ------------------------------------------------------------------ wheel, needles, hands
def rr(a):
    """radius of the rim at an angle: round, and flat at the bottom"""
    f = FLAT / max(-math.sin(rad(a)), 1e-4); return (RIM ** -22 + f ** -22) ** (-1 / 22) if f < 3 * RIM else RIM


def steering_wheel():
    b = MB('steering_wheel'); M = WHEEL; NODE_MATRIX['steering_wheel'] = M; NODE_MATRIX['hands'] = M; at = lambda a, dr=0.0, z=0.0: Vector(((rr(a) + dr) * math.cos(rad(a)), (rr(a) + dr) * math.sin(rad(a)), z))
    tubeuv(b, [M @ at(a) for a in np.linspace(0, 360, 73)[:-1]], RT, rect=VINYL, ulen=0.36, segs=14, up=COL, closed=True); ins = lambda s: -RT * math.cos(s)
    stitch(b, [M @ at(a, ins(0.25), RT * math.sin(0.25)) for a in np.linspace(0, 360, 90)], lambda c: (HUB - c).normalized() * 0.95 + COL * 0.25, step=0.0110, l=0.0085, w=0.0020, h=0.0012, slant=0.75, uv=EP['amber'])
    P = [[M @ (at(90 + s * 4.2, (RT + 0.0006) * math.cos(t), (RT + 0.0006) * math.sin(t))) for t in np.linspace(-0.4, math.pi + 0.4, 9)] for s in (-1, 0, 1)]; b.grid(P, 'interior').orient_last(lambda c: c - M @ (at(90))).pal(EP['scarlet'])        # red mark: straight ahead
    hz = lambda f: -0.0260 + 0.0260 * fl(sstep(0.10, 0.98, f))
    for a in (-4.0, 184.0, 270.0):                                               # three flat spokes of brushed metal with a slot in each
        P = []; Mi = M @ RZ(rad(a)); E_ = rr(a) - 0.004
        for r in np.linspace(0.030, E_, 11): f = (r - 0.030) / (E_ - 0.030); w = 0.0190 - 0.0060 * math.sin(math.pi * f) + 0.0040 * f; z = hz(f); P.append([Mi @ Vector((r, y, z + dz)) for y, dz in ((-w, -0.0022), (-w, 0.0006), (-w + 0.0014, 0.0018), (0.0, 0.0018), (w - 0.0014, 0.0018), (w, 0.0006), (w, -0.0022))])
        sheet(b, P, mat='metal_bright', rect=BRUSHED, ulen=0.30, want=COL, swap=True); b.grid([[q[0], q[-1]] for q in P], 'metal_dark').orient_last(lambda c: -COL)
        f0, f1 = 0.30, 0.78; b.grid([[Mi @ Vector((0.030 + (E_ - 0.030) * f, y * (0.0052 if 0.31 < f < 0.77 else 0.0030), hz(f) + 0.0022)) for y in (-1, 0, 1)] for f in np.linspace(f0, f1, 9)], 'interior').orient_last(lambda c: COL).pal(IP['black'])
    b.lathe([(0.0400, -0.0340), (0.0440, -0.0260), (0.0440, -0.0170), (0.0415, -0.0135), (0.0385, -0.0130)], M, 'interior', segs=36).pal(IP['black'])
    b.lathe([(0.0388 * f, -0.0134 + 0.0030 * (1 - f * f)) for f in (1.0, 0.8, 0.55, 0.28)] + [(0.0004, -0.0104)], M, 'interior', segs=32).pal(IP['black'])          # not of the lit stuff the dials are made of: it would glow at night
    goat(b, M @ T(0.0015, 0.0010, -0.0112), 0.0300, 'rim')
    b.lathe([(0.040, -0.032), (0.028, -0.036), (0.026, -0.060)], M, 'interior', segs=18).pal(IP['black'])
    for k in range(6): screw(b, M @ RZ(TAU * k / 6 + 0.26) @ T(0.0415, 0, -0.0138), 0.0026)
    b.done(sharp=40)


def needles():
    for node, (x, z, r) in DIALS.items(): M = pod(x, z); NODE_MATRIX[node] = M; b = MB(node); needle(b, M, r, 225, DP['red' if node == 'needle_rpm' else 'black'], hub='black', wide=0.0042 if node == 'needle_rpm' else 0.0032, lift=0.0044); b.done(sharp=40)


GLOVES = dict(palm=('interior', HIDE), back=('interior', SIDE), pad=('interior', HIDE), thread=EP['amber'], strap=('interior', IP['black']), button='chrome', band=SPAL['red'], sleeve=SPAL['suit'])


def hands():
    """black gloves; a quarter to three"""
    b = MB('hands')
    for sx in (1, -1): glove(b, WHEEL, RIM, RT, sx, 14, Vector((DRV_X + sx * 0.262, -0.225, 0.700)), GLOVES)
    b.done(sharp=50)


def person(node, x, driver):
    b = MB(node); hip = Vector((x, -0.285, 0.440)); sh = Vector((x, -0.400, 0.872)); head = Vector((x, -0.318, 1.095)); NODE_MATRIX[node] = T(hip); su = SPAL['suit']
    b.tube([hip + Vector((0, 0.02, -0.02)), hip + Vector((0, -0.04, 0.16)), (hip + sh) / 2 + Vector((0, 0, 0.06)), sh + Vector((0, 0.0, -0.03)), sh + Vector((0, 0.03, 0.05))], 1.0, 'suit', segs=14, squash=(0.180, 0.112), scale=[0.9, 0.95, 1.0, 1.04, 0.6]).pal(su)
    b.tube([sh + Vector((0, 0.04, 0.04)), head + Vector((0, 0.0, -0.10))], 0.056, 'suit', segs=10).pal(SPAL['red' if not driver else 'black'])
    Mh = T(head) @ RX(-0.05); b.sphere(1.0, Mh, 'helmet', u=24, v=14, scale=(0.126, 0.146, 0.136))                                                                      # helmets with a wide dark visor and a small peak
    def shell(az, el, k): a_, e_ = rad(az), rad(el); return Mh @ Vector((0.126 * k * math.sin(a_) * math.cos(e_), 0.146 * k * math.cos(a_) * math.cos(e_), 0.136 * k * math.sin(e_)))
    hi = lambda q: 21 - 9 * abs(q) ** 3; lo = lambda q: -13 + 7 * abs(q) ** 3; qs = np.linspace(-1, 1, 15); b.grid([[shell(78 * q, lo(q) + (hi(q) - lo(q)) * t, 1.012) for q in qs] for t in np.linspace(0, 1, 5)], 'visor').orient_last(lambda c: c - head)
    rim_ = [shell(78 * q, hi(q), 1.010) for q in qs] + [shell(78 * q, lo(q), 1.010) for q in qs[::-1]]; b.tube(rim_ + rim_[:1], 0.0030, 'trim', segs=5, caps=False); b.grid([[shell(62 * q, hi(q) + 4, 1.0) + Vector((0, d * (1 - q * q) ** 0.5, d * 0.12)) for q in qs] for d in (0.0, 0.028, 0.052)], 'trim').orient_last(UPV)
    for w0, w1, c in ((-4.5, 4.5, 'red'),):                                      # a stripe over the crown
        b.grid([[shell(0, e, 1.006) + (Mh.to_3x3() @ Vector((dx, 0, 0))) for dx in (-0.016, 0.0, 0.016)] for e in range(30, 178, 12)], 'suit').orient_last(lambda c: c - head).pal(SPAL['red' if driver else 'suit'])
    for s2 in (-1, 1):
        shj = sh + Vector((s2 * 0.180, 0.01, -0.015))
        if driver: hand = WHEEL @ Vector((s2 * RIM * math.cos(rad(27)), RIM * math.sin(rad(27)), 0.02)); elbow = Vector((x + s2 * 0.262, -0.145, 0.715))
        else: hand = Vector((x + s2 * 0.10, 0.03, 0.680)); elbow = Vector((x + s2 * 0.250, -0.19, 0.645))
        b.tube([shj, (shj + elbow) / 2 + Vector((s2 * 0.01, 0, 0)), elbow], 0.051, 'suit', segs=10, scale=[1.1, 1.0, 0.9]).pal(su); b.tube([elbow, (elbow + hand) / 2, hand - (hand - elbow).normalized() * 0.05], 0.044, 'suit', segs=10, scale=[1.0, 0.9, 0.78]).pal(su); b.sphere(1.0, T(hand), 'interior', u=10, v=8, scale=(0.040, 0.052, 0.047)).pal(IP['tan'])
        hj = hip + Vector((s2 * 0.092, 0.0, 0.0)); knee = Vector((x + s2 * 0.120, 0.17, 0.520)); foot = Vector((x + s2 * 0.100, 0.600, 0.330)); b.tube([hj, (hj + knee) / 2, knee], 0.076, 'suit', segs=10, scale=[1.1, 1.0, 0.82]).pal(su); b.tube([knee, (knee + foot) / 2, foot], 0.060, 'suit', segs=10, scale=[1.0, 0.88, 0.72]).pal(su); b.box((0.082, 0.10, 0.19), T(foot + Vector((0, 0.03, 0.03))) @ RX(-0.6), 'suit', bevel=0.02).pal(SPAL['black'])
        buckle = hip + Vector((0, 0.11, 0.075)); b.tube([Vector((x + s2 * 0.07, -0.570, 0.950)), sh + Vector((s2 * 0.075, 0.0, 0.085)), sh + Vector((s2 * 0.07, 0.112, -0.03)), (hip + sh) / 2 + Vector((s2 * 0.05, 0.127, 0.03)), buckle], 1.0, 'harness', segs=6, squash=(0.024, 0.004)); b.tube([buckle, hip + Vector((s2 * 0.13, 0.085, 0.04)), hip + Vector((s2 * 0.210, -0.06, -0.06))], 1.0, 'harness', segs=6, squash=(0.024, 0.004))
    b.cyl(0.028, 0.028, 0.02, T(hip + Vector((0, 0.115, 0.075))) @ Z2Y, 'metal_bright', segs=10)
    if not driver: b.box((0.235, 0.012, 0.180), T((x, 0.050, 0.685)) @ RX(-1.0), 'interior').pal(IP['paper'])
    b.done(sharp=50)


def build_all():
    b = liner(); cabin(b); cockpit(); cage(); steering_wheel(); needles(); hands(); person('crew_driver', DRV_X, True); person('crew_codriver', -DRV_X, False)
