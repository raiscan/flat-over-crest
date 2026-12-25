"""Cabin of the Citizen: a low dashboard with everything within reach, red bucket seats, red carpet, a yellow rev counter in the middle, an open gear gate,
and a lucky cat with one paw in the air."""
import bpy, bmesh, math, sys, os
import numpy as np
from mathutils import Vector, Matrix
import design as D
import body, layout
from builder import *
from common import cut_iso, sstep, get_mat, decimated
from parts_wheel import honcho_strokes

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'cockpit'))
from kit import *

fl = float
DRV_X = 0.355
EYE = Vector((0.355, -0.190, 1.090))
HUB = Vector((DRV_X, 0.235, 0.868))
TILT = 24
COL = Vector((0, -math.cos(rad(TILT)), math.sin(rad(TILT))))                 # column axis, towards the driver
WU = Vector((0, math.sin(rad(TILT)), math.cos(rad(TILT))))                   # "up" in the plane of the wheel
WHEEL = frame(Vector((1, 0, 0)), WU, COL, HUB)                               # x right, y up, z towards the driver
RIM, RT = 0.1690, 0.0148
NODE_MATRIX = {}
SPAL = {'suit': (0.25, 0.75), 'black': (0.625, 0.125), 'white': (0.75, 0.375), 'red': (0.875, 0.125)}      # material `suit`
# strips of the picture `interior`, painted by textures.py interior()
VINYL, RED, REDS, LINING, HIDE, CARPET = LEATHER, px(0, 320, 1024, 416, 2), px(0, 416, 1024, 512, 2), SUEDE, TAN, px(0, 800, 1024, 896, 2)
EP = {n: ((i + .5) / 16, 1 - 913 / 1024) for i, n in enumerate(('pillar', 'cat', 'blush', 'ear', 'scarlet', 'ink', 'pink', 'tape', 'knob', 'note', 'orange', 'rubber', 'chalk', 'grey', 'blue', 'mint'))}
D_WARN, D_TEMP, D_GEAR, D_CLOCK, D_DISC, D_HEAT, D_NAME = px(512, 384, 768, 448, 1), D_SM[0], D_SM[1], D_SM[2], D_SM[3], D_LABELS, px(512, 448, 768, 512, 1)
UPV = lambda c: Vector((0, 0, 1)); BACK = lambda c: Vector((0, -1, 0.2)); BELOW = lambda c: Vector((0, -1, -0.6))


def tr(R): return [list(q) for q in zip(*R)]
def under_glass(x, y, z, gap=0.014): p, _ = top_pt(x, y, 'gh'); return min(z, p.z - gap) if p is not None else z


# ------------------------------------------------------------------ the shell from inside
ZL_ = 1.262                                                                  # above this line the lining is cloth, below it the pillars wear grey plastic
SCUT = 0.235                                                                 # floor


def liner():
    b = MB('interior'); src = body.MASTER['gh_ob'].data; bm = bmesh.new(); bm.from_mesh(src); body.fine_glass(bm)
    for f, pred in ((body.f_side_glass, lambda c: abs(c.x) > 0.50 and c.z < 1.350 and -1.60 < c.y < 0.90), (body.f_windscreen, lambda c: c.y > 0.02), (body.f_backlight, lambda c: c.y < -1.30)):
        g = lambda co, f=f: f(co) - 0.0035
        cut_iso(bm, g, [fa for fa in bm.faces if pred(fa.calc_center_median())]); bmesh.ops.delete(bm, geom=[fa for fa in bm.faces if pred(fa.calc_center_median()) and g(fa.calc_center_median()) < 0], context='FACES')
    bmesh.ops.delete(bm, geom=[fa for fa in bm.faces for c in (fa.calc_center_median(),) if c.y < -1.79 and c.z < 0.962], context='FACES')          # under the ledge of the rear window nobody sees it, and its corner would poke through the skin
    bm.normal_update(); TH = 0.011; orig = {v: v.co.copy() for v in bm.verts}; nrm = {v: v.normal.copy() for v in bm.verts}; bl = []
    for e in bm.edges:
        if e.is_boundary and min(e.verts[0].co.z, e.verts[1].co.z) > 0.900 and not (max(v.co.y for v in e.verts) < -1.74 and min(v.co.z for v in e.verts) < 0.985): l = e.link_loops[0]; bl.append((l.vert, l.link_loop_next.vert))
    for v in bm.verts: v.co = v.co - nrm[v] * (TH + 0.010 * fl(sstep(0.02, 0.18, -orig[v].y)))
    for a, c in bl: va = bm.verts.new(orig[a] - nrm[a] * 0.003); vc = bm.verts.new(orig[c] - nrm[c] * 0.003); bm.faces.new([c, a, va, vc])
    for fa in bm.faces: fa.normal_flip()
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); me = bpy.data.meshes.new('tmp'); bm.to_mesh(me); bm.free(); me = decimated(me, 0.22); bm = bmesh.new(); bm.from_mesh(me); cut_iso(bm, lambda c: c.z - ZL_, bm.faces[:]); bm.to_mesh(me); bm.free(); b.bm.from_mesh(me); b.adopt(); ri = b.mi('interior')
    for f in b.last:
        c0 = f.calc_center_median(); f.smooth = True; roof = c0.z > ZL_; f.material_index = ri
        for lp in f.loops: c = lp.vert.co; lp[b.uv].uv = (c.y / 0.55, LINING[1] + (LINING[3] - LINING[1]) * abs((c.x / 0.30 + 9.5) % 2 - 1)) if roof else EP['pillar']
    bm = bmesh.new(); bm.from_mesh(body.MASTER['low_ob'].data); bm.normal_update()                                                          # lower side walls
    bmesh.ops.delete(bm, geom=[fa for fa in bm.faces for c in (fa.calc_center_median(),) if not (-1.86 < c.y < 0.90) or fa.normal.z > 0.55 or c.z < 0.235 or c.y < -1.80 and c.z > 0.88 or body.arch_f(c) < 0.15 and abs(c.x) > 0.5], context='FACES'); bm.normal_update()
    for v in bm.verts: v.co = v.co - v.normal * 0.028
    for fa in bm.faces: fa.normal_flip()
    me = bpy.data.meshes.new('tmp2'); bm.to_mesh(me); bm.free(); me = decimated(me, 0.10); b.bm.from_mesh(me); b.adopt(); i2 = b.mi('interior')
    for f in b.last: f.material_index = i2; f.smooth = True
    b.pal(IP['dark']); return b


def cabin(b):
    # red carpet over floor and tunnel, up the firewall in front
    zf = lambda x: SCUT + (0.115 if abs(x) < 0.09 else 0.0); xs = [-0.755, -0.45, -0.165, -0.125, -0.085, 0.085, 0.125, 0.165, 0.45, 0.755]
    sheet(b, [[(x, y, zf(x)) for x in xs] for y in (0.660, 0.40, 0.0, -0.40, -0.700)], rect=CARPET, ulen=0.50, want=UPV)
    sheet(b, [[(x, y, z) for x in (-0.755, -0.165, 0.165, 0.755)] for y, z in ((0.660, SCUT), (0.790, 0.330), (0.870, 0.480))], rect=CARPET, ulen=0.50, want=lambda c: Vector((0, -0.6, 1)))
    b.grid([[(x, 0.872 + 0.02 * (z > 0.6), z) for x in (-0.76, 0, 0.76)] for z in (0.470, 0.66, 0.870)], 'interior').orient_last(lambda c: Vector((0, -1, 0))).pal(IP['dark'])
    for sx in (-1, 1): sheet(b, [[(sx * x, y, z) for y in (0.760, 0.3, -0.30, -0.82)] for x, z in ((0.700, SCUT + 0.002), (0.716, 0.330), (0.745, 0.345))], rect=CARPET, ulen=0.50, want=lambda c, sx=sx: Vector((-sx, 0, 0.8)))          # sill
    # small bench in the back
    YB = -1.010; b.box((0.94, 0.44, 0.14), T((0, YB, 0.395)), 'interior', bevel=0.040).planar(VINYL, 'z'); b.box((0.94, 0.12, 0.44), T((0, YB - 0.270, 0.615)) @ RX(0.20), 'interior', bevel=0.040).planar(VINYL, 'x')
    for sx in (-1, 1):
        cush = lambda P, want: sheet(b, P, rect=RED, ulen=0.42, want=want, fit=True); c0 = sx * 0.235
        cush([[(c0 + u * 0.170, y, 0.4665 + 0.010 * (1 - u * u)) for u in (-1, -.6, 0, .6, 1)] for y in (-0.815, -0.92, -1.05, -1.170)], UPV); up = RX(0.20)
        cush([[Vector((0, YB - 0.270, 0.615)) + (up @ Vector((c0 + u * 0.170, 0.0605 + 0.010 * (1 - u * u), z))) for u in (-1, -.6, 0, .6, 1)] for z in (0.175, 0.06, -0.06, -0.140)], lambda c: Vector((0, 1, 0.2)))
        b.box((0.040, 0.86, 0.46), T((sx * 0.500, -1.300, 0.480)), 'interior', bevel=0.012).pal(IP['dark']); b.box((0.270, 0.86, 0.030), T((sx * 0.630, -1.300, 0.738)), 'interior', bevel=0.012).planar(VINYL, 'z')
        sheet(b, [[(sx * x, y, z) for y in (-0.430, -0.80, -1.20, -1.560)] for x, z in ((0.758, 0.700), (0.752, 0.820), (0.742, 0.912))], rect=VINYL, ulen=0.42, want=lambda c, sx=sx: Vector((-sx, 0, 0.1)))
        b.grid([[(sx * 0.770, y, z) for y in (-0.430, -0.86)] for z in (0.300, 0.700)], 'interior').orient_last(lambda c, sx=sx: Vector((-sx, 0, 0))).pal(IP['dark'])
    sheet(b, [[(x, y, z) for x in (-0.70, -0.35, 0, 0.35, 0.70)] for y, z in ((-1.350, 0.838), (-1.360, 0.872), (-1.60, 0.900), (-1.880, 0.915))], rect=VINYL, ulen=0.42, want=lambda c: Vector((0, 0.3, 1)))          # shelf over the boot
    b.grid([[(x, -1.355, z) for x in (-0.55, 0, 0.55)] for z in (0.400, 0.840)], 'interior').orient_last(lambda c: Vector((0, 1, 0))).pal(IP['dark'])
    P = []                                                                    # padded sill along the foot of the rear window
    for x in np.linspace(-0.592, 0.592, 16): yb = fl(D.gb_rear(x)); zb = fl(D.T_low(x, yb)) - 0.012; P.append([(x, yb + dy, zb + dz) for dy, dz in ((0.040, 0.030), (0.054, 0.032), (0.072, 0.026), (0.080, 0.006), (0.080, -0.040))])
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
        x = sx * DRV_X; bucket(b, x, RED, REDS, IP['white'], 0.42)
        for s2 in (-1, 1): b.box((0.028, 0.42, 0.05), T((x + s2 * 0.150, -0.20, 0.280)), 'metal_dark'); b.box((0.010, 0.30, 0.10), T((x + s2 * 0.220, -0.22, 0.335)), 'metal_dark')
    b.done(sharp=42)


def gate(b):
    """the open gear gate: a plate of bright metal with six slots, close to the wheel; a bare steel lever, a round knob of titanium"""
    C = Vector((0.078, 0.215, 0.560)); up = Vector((0, -0.34, 1)).normalized(); X = Vector((1, 0, 0)); M = frame(X, up.cross(X), up, C); W, L = 0.108, 0.128
    # console that rises from the tunnel to the dashboard
    P = []
    for y, z, w in ((0.560, 0.735, 0.105), (0.420, 0.660, 0.100), (0.290, 0.575, 0.094), (0.150, 0.523, 0.090), (0.080, 0.470, 0.088), (0.040, 0.360, 0.088)): P.append([(0.020 + s * w, y, zz) for s, zz in ((-1.0, 0.235), (-1.0, z - 0.012), (-0.93, z), (0, z), (1.0, z), (1.62, z), (1.70, z - 0.012), (1.70, 0.235))])
    sheet(b, P, rect=VINYL, ulen=0.42, want=lambda c: Vector((c.x - 0.045, -0.3, c.z - 0.42)))
    slab(b, M, rounded(W, L, 0.012, 4), -0.004, 0.0060, 'metal_bright', MP['silver'], bevel=0.0015)
    sl = [(-0.030, 0), (0.0, 0), (0.030, 0)]; z = 0.0064; dark = lambda cx, cy, w, h: b.box((w, h, 0.0006), M @ T(cx, cy, z - 0.0001), 'interior', bevel=0.0, seg=1).pal(IP['black'])
    for x, _ in sl: dark(x, 0.0, 0.0125, 0.092); b.cyl(0.00625, 0.00625, 0.0006, M @ T(x, 0.046, z - 0.0001), 'interior', segs=14).pal(IP['black']); b.cyl(0.00625, 0.00625, 0.0006, M @ T(x, -0.046, z - 0.0001), 'interior', segs=14).pal(IP['black'])
    dark(0.0, 0.0, 0.0600, 0.0125)
    for sx in (-1, 1):
        for sy in (-1, 1): screw(b, M @ T(sx * (W / 2 - 0.009), sy * (L / 2 - 0.009), 0.0062), 0.0036)
    f = M @ Vector((0.0, 0.0, 0.0)); k = C + Vector((0.004, -0.028, 0.198)); b.tube([f, f.lerp(k, 0.5) + Vector((0, 0.003, 0)), k], 0.0062, 'metal_bright', segs=12).pal(MP['chrome']); d = (k - f).normalized()
    b.lathe([(0.0062, -0.006), (0.0125, 0.0), (0.0125, 0.010), (0.0090, 0.014)], T(k - d * 0.030) @ align_z(d), 'metal_bright', segs=18).pal(MP['chrome']); b.sphere(0.0265, T(k), 'metal_bright', u=24, v=14).pal(MP['silver'])
    Z = (EYE - k).normalized(); Z = (Z + Vector((0, 0, 0.9))).normalized(); X2 = Vector((0, 1, 0)).cross(Z).normalized(); dome(b, frame(X2, Z.cross(X2), Z, k + Z * 0.0212), 0.0150, 0.0058, D_GEAR, segs=22, rings=3)


# ------------------------------------------------------------------ the dashboard: low, a round hood over three dials
YF = lambda x: 0.4150 - 0.030 * (abs(x) / 0.76) ** 2.4                       # face of the shelf in plan
CR = 0.8780                                                                  # height of the shelf
BY = 0.3920                                                                  # panel of the instruments
FT = math.tan(rad(12))
DIALS = {'needle_rpm': (DRV_X, 0.9260, 0.0620), 'needle_speed': (DRV_X + 0.1080, 0.9150, 0.0430)}      # x, z, radius
LITTLE = (DRV_X - 0.1080, 0.9150, 0.0430)


def pod(x, z): return facing((x, BY - (0.920 - z) * FT, z), 12)
def board(x, z, tilt=8): a = abs(x) / 0.76; slope = -0.030 * 2.4 / 0.76 * a ** 1.4 * (1 if x > 0 else -1); return facing((x, YF(x) - 0.006 - (CR - z) * math.tan(rad(tilt)), z), tilt, math.degrees(math.atan(slope)))


def dashboard(b):
    xs = np.linspace(-0.772, 0.772, 35); far, roll, face_, belly = [], [], [], []
    for x in xs:
        yg = max(fl(D.gb_front(min(abs(x), 0.75))) - 0.022, YF(x) + 0.05); zg = min(fl(D.T_low(x, yg)) - 0.004, CR - 0.004); y0 = YF(x)
        far.append([(x, yg, zg), (x, yg - 0.03, under_glass(x, yg - 0.03, CR - 0.003)), (x, (yg + y0) / 2, under_glass(x, (yg + y0) / 2, CR - 0.001)), (x, y0 + 0.036, CR)])
        roll.append([(x, y0 + 0.036, CR), (x, y0 + 0.016, CR - 0.0010), (x, y0 + 0.002, CR - 0.0070), (x, y0 - 0.0050, CR - 0.0170), (x, y0 - 0.0060, CR - 0.0270)]); z0 = CR - 0.0270
        face_.append([(x, y0 - 0.0060, z0), (x, y0 - 0.0090, z0 - 0.050), (x, y0 - 0.0100, 0.745)]); belly.append([(x, y0 - 0.0100, 0.745), (x, y0 - 0.004, 0.728), (x, y0 + 0.030, 0.716), (x, y0 + 0.120, 0.700), (x, y0 + 0.180, 0.600)])
    for rows, want in ((far, lambda c: Vector((0, -0.4, 1))), (roll, lambda c: Vector((0, -0.7, 1))), (face_, BACK), (belly, BELOW)): sheet(b, tr(rows), rect=VINYL, ulen=0.42, want=want)
    # ---- hood: a flat arch over the three dials
    a, z0, h1 = 0.1720, 0.8480, 0.1520; n = 26; yq = BY - 0.002
    arch = lambda d: [(-(a + d), z0)] + [((a + d) * -math.copysign(abs(math.cos(t)) ** 0.62, math.cos(t)), z0 + 0.018 + (h1 - 0.018 + d) * math.sin(t) ** 0.62) for t in np.linspace(0, math.pi, n)] + [(a + d, z0)]
    row = lambda y, d, lean=0.0: [(DRV_X + x, y - lean * (z - z0), under_glass(DRV_X + x, y, z, 0.010)) for x, z in arch(d)]
    P = [row(yq, 0.0), row(yq - 0.040, 0.002, 0.10), row(yq - 0.050, 0.0055, 0.10), row(yq - 0.052, 0.0090, 0.10), row(yq - 0.046, 0.0125, 0.10), row(yq - 0.030, 0.0135, 0.05), row(yq + 0.060, 0.0100), row(0.560, 0.0020)]
    mid = Vector((DRV_X, 0, 0.90)); inn = lambda c: Vector((mid.x - c.x, 0, mid.z - c.z)); outw = lambda c: Vector((c.x - mid.x, 0, c.z - mid.z + 0.03))
    sheet(b, P[:3], rect=VINYL, ulen=0.42, want=inn); sheet(b, P[2:5], rect=VINYL, ulen=0.42, want=lambda c: Vector((0, -1, 0)) + outw(c)); sheet(b, P[4:], rect=VINYL, ulen=0.42, want=outw); b.grid([P[7], [(p[0], p[1] + 0.001, CR - 0.02) for p in P[7]]], 'interior').orient_last(lambda c: Vector((0, 1, 0))).pal(IP['dark'])
    stitch(b, [Vector((p[0], p[1] - 0.0002, p[2])) for p in P[5][1:-1]], outw, step=0.0100, l=0.0066, w=0.0018, h=0.0010, uv=EP['scarlet'])
    M = pod(DRV_X, 0.920); o = arch(-0.0010); slab(b, M, [(x, (z - 0.920) / math.cos(rad(12))) for x, z in o], -0.016, 0.0, 'interior', None, bevel=0.001, rect=VINYL, ulen=0.42)
    for (x, z, r_), rect, ring in ((DIALS['needle_rpm'], D_TACH, 'chrome'), (DIALS['needle_speed'], D_SPEED, 'silver'), (LITTLE, D_TEMP, 'silver')): dial(b, pod(x, z), r_, rect, ring=ring, segs=48, depth=0.009, k=1.050)
    x, z, r_ = LITTLE; needle(b, pod(x, z) @ T(0, 0, 0), r_, 118, DP['red'], hub='black', wide=0.0032, lift=0.0040)                                             # water temperature: always just right
    # shift light on top of the hood, rather large
    s0 = Vector((DRV_X, yq - 0.018, under_glass(DRV_X, yq - 0.018, z0 + h1 + 0.0135))); Ms = T(s0 + Vector((0, 0, 0.012))) @ RX(math.pi / 2); b.lathe([(0.0125, -0.030), (0.0135, -0.004), (0.0125, 0.004), (0.0110, 0.005)], Ms, 'metal_dark', segs=20); dome(b, Ms @ T(0, 0, 0.0040), 0.0110, 0.0050, DP['red'] * 2); b.box((0.010, 0.020, 0.012), T(s0 + Vector((0, 0.010, 0.002))), 'metal_dark')
    M = facing((DRV_X, YF(DRV_X) - 0.0120, 0.8380), 8); slab(b, M, rounded(0.176, 0.0260, 0.006), -0.004, 0.0024, 'interior', IP['black'], bevel=0.0012); plate(b, M @ T(0, 0, 0.0028), 0.168, 0.0210, (D_WARN[0], D_WARN[1] + 0.003, D_WARN[2], D_WARN[3] - 0.003))
    # ---- middle, turned towards the driver: two vents, the rally computer, a row of switches, three knobs for the heater
    M = board(0.030, 0.8080); slab(b, M, rounded(0.262, 0.136, 0.014, 4), -0.004, 0.0030, 'interior', IP['black'], bevel=0.0018)
    for x in (-0.078, 0.078): vent(b, M @ T(x, 0.0330, 0.0030), 0.0240, ring='gun', slats=4)
    b.box((0.034, 0.024, 0.010), M @ T(0, 0.0340, 0.006), 'interior', bevel=0.003).pal(IP['red']); b.tube([M @ Vector(p) for p in ((-0.009, 0.028, 0.0114), (0.0, 0.043, 0.0114), (0.009, 0.028, 0.0114), (-0.009, 0.028, 0.0114))], 0.0010, 'interior', segs=4).pal(IP['white'])
    Mt = M @ T(-0.052, -0.0290, 0.0030); slab(b, Mt, rounded(0.134, 0.066, 0.006), -0.002, 0.0130, 'interior', IP['black'], bevel=0.0025); plate(b, Mt @ T(0, 0, 0.0133), 0.122, 0.0560, (D_TRIP[0], D_TRIP[1], D_TRIP[2], D_TRIP[3]))
    for k in range(4): toggle(b, M @ T(0.034 + 0.024 * k, -0.0200, 0.0030), up=k != 2, guard='copper' if k == 0 else None, s=0.9)
    plate(b, M @ T(0.070, -0.0480, 0.0034), 0.098, 0.0140, D_NAME)
    M = facing((0.030, YF(0.03) - 0.0150, 0.7100), 6); slab(b, M, rounded(0.232, 0.052, 0.012, 4), -0.050, 0.0, 'interior', None, bevel=0.003, rect=VINYL, ulen=0.42); plate(b, M @ T(0, 0, 0.0004), 0.222, 0.0400, D_HEAT)
    for k, x in enumerate((-0.074, 0.0, 0.074)): q = M @ T(x, 0, 0.0004); b.lathe([(0.0150, 0.0), (0.0148, 0.0090), (0.0132, 0.0125), (0.0003, 0.0130)], q, 'interior', segs=22).pal(IP['black']); b.box((0.0022, 0.0130, 0.0012), q @ RZ((0.9, -0.4, 0.3)[k]) @ T(0, 0.0060, 0.0132), 'interior').pal(IP['white'])
    # co-driver: a net for the road book would be too grown-up; a plate with the name and a handle to hold on to
    M = board(-0.440, 0.8120); slab(b, M, rounded(0.330, 0.086, 0.010, 4), -0.004, 0.0030, 'interior', None, bevel=0.002, rect=VINYL, ulen=0.42); plate(b, M @ T(0.085, -0.020, 0.0034), 0.112, 0.0370, D_PLATE2); plate(b, M @ T(-0.075, -0.020, 0.0034) @ RZ(0.02), 0.132, 0.0290, D_LABEL2)
    b.tube([tuple(v) for v in smooth([M @ Vector(p) for p in ((-0.130, 0.0215, 0.002), (-0.126, 0.0225, 0.026), (-0.100, 0.0235, 0.034), (0.100, 0.0235, 0.034), (0.126, 0.0225, 0.026), (0.130, 0.0215, 0.002))], 22)], 0.0085, 'interior', segs=10).pal(EP['scarlet'])
    for sx, x in ((1, 0.700), (-1, -0.700)): vent(b, board(x, 0.8300) @ T(0, 0, 0.002), 0.0290, ring='gun', slats=4)
    # right of the wheel: starter button under a ring of bright metal, two little switches
    M = board(0.585, 0.8230); slab(b, M, rounded(0.074, 0.054, 0.008), -0.003, 0.0026, 'interior', IP['black'], bevel=0.001); b.lathe([(0.0165, 0.0026), (0.0165, 0.0075), (0.0140, 0.0085), (0.0132, 0.0060)], M, 'metal_bright', segs=26).pal(MP['chrome']); dome(b, M @ T(0, 0, 0.0062), 0.0130, 0.0024, D_START)
    # column, stalks
    b.lathe([(0.024, -0.026), (0.030, -0.040), (0.034, -0.090), (0.038, -0.160)], WHEEL, 'interior', segs=18).pal(IP['black'])
    for sx in (-1, 1): p = [Vector((sx * 0.028, 0.0, -0.060)), Vector((sx * 0.080, 0.008, -0.056)), Vector((sx * 0.124, 0.014, -0.048))]; b.tube([WHEEL @ q for q in p], 0.0042, 'interior', segs=8, scale=[1, 1, 1.35]).pal(IP['black']); b.sphere(0.0068, T(WHEEL @ p[2]), 'interior', u=10, v=6).pal(IP['black'])
    # disc in the corner of the windscreen
    x, y = -0.540, 0.640; p, n = top_pt(x, y, 'gh'); Z = -n; X = Vector((1, 0, 0)); X = (X - Z * X.dot(Z)).normalized(); M = frame(X, Z.cross(X), Z, p + Z * 0.0060); disc(b, M, 0.0370, D_DISC, 0.0, 28); disc(b, M @ RY(math.pi), 0.0370, D_DISC, 0.0004, 28)
    cat(b)


def tmp_solid(prims, voxel, tris, smooth_it=4):
    """melt simple shapes into one and thin it out"""
    bm = bmesh.new()
    for f in prims: f(bm)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('melt'); bm.to_mesh(me); bm.free(); hi = tmp_eval(me, [('REMESH', dict(mode='VOXEL', voxel_size=voxel, use_smooth_shade=True)), ('SMOOTH', dict(factor=.5, iterations=smooth_it))]); n = sum(len(p.vertices) - 2 for p in hi.polygons); return tmp_eval(hi, [('DECIMATE', dict(ratio=min(1, tris / n), use_collapse_triangulate=True))])


def ell(c, s, R=Matrix()): return lambda bm: bmesh.ops.create_uvsphere(bm, u_segments=18, v_segments=12, radius=1.0, matrix=T(c) @ R @ Matrix.Diagonal((*s, 1)))


def add_mesh(b, me, M, uvfn, mat='interior'):
    me.transform(M); b.bm.from_mesh(me); b.adopt(); i = b.mi(mat)
    for f in b.last:
        f.material_index = i; f.smooth = True; f[b.fixed] = 1; uv = uvfn(M.inverted() @ f.calc_center_median())
        for lp in f.loops: lp[b.uv].uv = uv
    return b


def cat(b):
    """a small white cat of porcelain with one paw in the air: good roads are on their way. It looks at the driver"""
    base = Vector((-0.235, 0.520, under_glass(-0.235, 0.520, CR) + 0.0008)); M = T(base) @ RZ(rad(-140)) @ Matrix.Scale(1.22, 4)              # +y is where it looks
    b.lathe([(0.0005, 0.0), (0.0265, 0.0), (0.0275, 0.0020), (0.0265, 0.0048), (0.0005, 0.0052)], M, 'interior', segs=28).pal(EP['scarlet'])
    L_ = T(0, 0, 0.0044); N = M @ L_
    body_ = [ell((0, -0.001, 0.0225), (0.0205, 0.0180, 0.0240)), ell((0, 0.003, 0.0130), (0.0225, 0.0190, 0.0135)), ell((-0.0110, 0.0165, 0.0055), (0.0078, 0.0105, 0.0055)), ell((0.0110, 0.0165, 0.0055), (0.0078, 0.0105, 0.0055)), ell((0, 0.002, 0.0400), (0.0120, 0.0110, 0.0100)),
             ell((-0.0190, 0.0085, 0.0290), (0.0058, 0.0062, 0.0125), RY(0.35) @ RX(-0.35)), ell((-0.0125, 0.0175, 0.0215), (0.0062, 0.0062, 0.0062)), ell((0.0205, 0.0050, 0.0420), (0.0062, 0.0064, 0.0165), RY(0.18)), ell((0.0235, 0.0070, 0.0600), (0.0078, 0.0076, 0.0088)), ell((0.0, -0.0190, 0.0120), (0.0060, 0.0085, 0.0060))]
    add_mesh(b, tmp_solid(body_, 0.0014, 1400), N, lambda c: EP['cat'])
    H = N @ T(0, 0.0020, 0.0570); head = [ell((0, 0, 0), (0.0218, 0.0178, 0.0170)), ell((0, 0.0110, -0.0055), (0.0110, 0.0085, 0.0070))] + [ell((sx * 0.0138, -0.0010, 0.0150), (0.0058, 0.0036, 0.0088), RY(sx * 0.42)) for sx in (-1, 1)]; add_mesh(b, tmp_solid(head, 0.0013, 1100), H, lambda c: EP['cat'])
    for sx in (-1, 1):
        b.sphere(1.0, H @ T(sx * 0.0137, 0.0018, 0.0146) @ RY(sx * 0.42), 'interior', u=10, v=7, scale=(0.0034, 0.0022, 0.0056)).pal(EP['ear'])
        e = [H @ Vector((sx * 0.0088 + 0.0046 * math.cos(t), 0.0168 - 0.072 * abs(sx * 0.0088 + 0.0046 * math.cos(t)), 0.0010 + 0.0042 * math.sin(t))) for t in np.linspace(0.25, math.pi - 0.25, 7)]; b.tube(e, 0.00085, 'interior', segs=5).pal(EP['ink'])                                  # eyes closed, smiling
        b.sphere(1.0, H @ T(sx * 0.0132, 0.0136, -0.0050), 'interior', u=10, v=6, scale=(0.0036, 0.0016, 0.0024)).pal(EP['blush'])
        w = [H @ Vector((sx * x, y, z)) for x, y, z in ((0.0014, 0.0198, -0.0072), (0.0030, 0.0192, -0.0088), (0.0052, 0.0178, -0.0082))]; b.tube(w, 0.0006, 'interior', segs=4).pal(EP['ink'])
        for j in (-1, 1): b.tube([H @ Vector((sx * 0.0130, 0.0126, -0.0035 + j * 0.0014)), H @ Vector((sx * 0.0245, 0.0110, -0.0030 + j * 0.0034))], 0.00035, 'interior', segs=4).pal(EP['ink'])
    b.sphere(1.0, H @ T(0, 0.0196, -0.0042), 'interior', u=10, v=6, scale=(0.0018, 0.0013, 0.0013)).pal(EP['pink'])
    b.lathe([(0.0148, -0.0022), (0.0160, -0.0016), (0.0160, 0.0016), (0.0148, 0.0022)], N @ T(0, 0.0020, 0.0420) @ RX(-0.25), 'interior', segs=24).pal(EP['scarlet']); b.sphere(0.0040, N @ T(0, 0.0185, 0.0375), 'metal_bright', u=12, v=8).pal(MP['gold'])
    G = N @ T(-0.0060, 0.0235, 0.0200) @ RX(-1.35); b.lathe([(0.0004, 0.0), (0.0080, 0.0), (0.0088, 0.0008), (0.0088, 0.0018), (0.0080, 0.0026), (0.0004, 0.0026)], G @ Matrix.Diagonal((0.72, 1.0, 1.0, 1.0)), 'metal_bright', segs=22).pal(MP['gold'])
    for k in range(3): b.sphere(1.0, N @ T(0.0205 + 0.0026 * (k - 1) + 0.0030, 0.0146, 0.0615 + 0.0010 * (1 - abs(k - 1))), 'interior', u=6, v=4, scale=(0.0010, 0.0006, 0.0014)).pal(EP['pink'])


def mirror_inside(b):
    M = facing((0.085, 0.245, 1.2350), -4.0, 24); w, h = 0.184, 0.050; o = rounded(w, h, 0.0180, 6); slab(b, M @ RY(math.pi), o, -0.002, 0.022, 'interior', IP['black'], bevel=0.010, steps=3); b.tube([M @ Vector((x, y, 0.0022)) for x, y in o + o[:1]], 0.0022, 'trim', segs=6, caps=False); q = rounded(w - 0.004, h - 0.004, 0.0165, 6); n = M.to_3x3() @ Vector((0, 0, 1))
    b.grid([[M @ Vector((x * f, y * f, 0.0024 + 0.0022 * (1 - (x * f / w * 2) ** 2) * (1 - (y * f / h * 2) ** 2))) for x, y in q + q[:1]] for f in (1, 0.75, 0.5, 0.25, 0.001)], 'mirror'); b.orient_last(lambda c: n); top = M @ Vector((0, 0.012, -0.018)); p, n2 = top_pt(0.070, 0.300, 'gh'); foot = p - n2 * 0.012; b.sphere(0.0090, T(top), 'interior', u=12, v=8).pal(IP['black'])
    b.tube(smooth([top, top.lerp(foot, 0.5) + Vector((0, 0.010, 0)), foot], 8), 0.0048, 'interior', segs=8).pal(IP['black']); b.lathe([(0.018, 0.0), (0.018, 0.003), (0.012, 0.006), (0.0004, 0.0065)], T(foot) @ align_z(-n2), 'interior', segs=16).pal(IP['black'])
    for sx in (-1, 1):                                                        # sun visors, folded up
        us, vs = np.linspace(-1, 1, 9), np.linspace(-1, 1, 6); pad = lambda u, v, d: (lambda p, n: p - n * (0.015 + d))(*top_pt(sx * (0.300 + 0.165 * u * (1 - 0.04 * abs(v) ** 6)), 0.190 + 0.070 * v * (1 - 0.10 * abs(u) ** 8), 'gh')); b.grid([[pad(u, v, 0.010 * (1 - u ** 6) * (1 - v ** 6)) for u in us] for v in vs], 'interior', uvfn=lambda c: (c.x / 0.55, VINYL[1] + (VINYL[3] - VINYL[1]) * (0.5 + (c.y - 0.190) / 0.30))).orient_last(lambda c: Vector((0, 0, -1)))
        rim = [pad(u, -1, 0) for u in us] + [pad(1, v, 0) for v in vs[1:]] + [pad(u, 1, 0) for u in us[::-1][1:]] + [pad(-1, v, 0) for v in vs[::-1][1:-1]]; b.tube(rim + rim[:1], 0.0032, 'interior', segs=5, caps=False).pal(EP['scarlet'])


def doors_inside(b):
    """grey card with a cushion of red cloth, a pull handle, a pocket"""
    for sx in (-1, 1):
        nx = Vector((-sx, 0, 0)); yR = list(np.linspace(0.745, -0.388, 11)); IN = Vector((-sx, 0, 1.2)); rail = []
        for y in yR: xg = fl(D.gb_side(y)); z0 = D.ZB(y) + 0.006; rail.append([(sx * (xg + dx), y, z0 + dz) for dx, dz in ((-0.002, -0.004), (-0.014, 0.003), (-0.030, 0.002), (-0.042, -0.006), (-0.047, -0.020), (-0.049, -0.060))])
        sheet(b, tr(rail), rect=VINYL, ulen=0.42, want=lambda c, IN=IN: IN); xa = lambda y: fl(D.gb_side(y)) - 0.049; lo = lambda y: fl(D.side_x(y)) - 0.080
        xi = lambda y, z: xa(y) + (lo(y) - xa(y)) * fl(sstep(0.80, 0.66, z)); sheet(b, [[(sx * xi(y, z), y, z) for y in yR] for z in (0.836, 0.780, 0.700, 0.55, 0.42, 0.300)], rect=VINYL, ulen=0.42, want=lambda c, nx=nx: nx)
        cu = [[(sx * (xi(y, z) - 0.010 * min(1, 3.2 * (1 - abs(v))) * min(1, 3.2 * (1 - abs(u))) - 0.0015), y, z) for u in np.linspace(-1, 1, 9) for y in (0.165 + 0.40 * u,)] for v in np.linspace(-1, 1, 7) for z in (0.672 + 0.072 * v,)]; sheet(b, cu, rect=RED, ulen=0.42, want=lambda c, nx=nx: nx, fit=True)
        y0 = 0.050; b.tube([tuple(v) for v in smooth([(sx * (xi(y, 0.755) - h), y, z) for y, z, h in ((0.230, 0.772, 0.0), (0.205, 0.772, 0.034), (0.050, 0.776, 0.040), (-0.105, 0.772, 0.034), (-0.130, 0.772, 0.0))], 16)], 0.0105, 'interior', segs=10).pal(IP['black'])
        Hh = Vector((sx * xi(-0.250, 0.760), -0.250, 0.765)); b.box((0.006, 0.080, 0.042), T(Hh), 'interior', bevel=0.003).pal(IP['black']); b.box((0.010, 0.056, 0.012), T(Hh + nx * 0.008), 'metal_bright', bevel=0.003).pal(MP['silver'])
        yw, zw = 0.420, 0.735; H = frame(Vector((0, -sx, 0)), Vector((0, 0, 1)), nx, (sx * xi(yw, zw), yw, zw)); b.lathe([(0.020, 0.0), (0.020, 0.004), (0.013, 0.010), (0.0004, 0.0110)], H, 'interior', segs=20).pal(IP['black']); tip = Vector((0.070 * math.cos(2.3), 0.070 * math.sin(2.3), 0.018)); b.tube([H @ Vector((0, 0, 0.010)), H @ (tip * 0.5 + Vector((0, 0, 0.005))), H @ tip], 1.0, 'interior', segs=8, squash=(0.0080, 0.0042)).pal(IP['black']); b.lathe([(0.0050, 0.0), (0.0100, 0.004), (0.0105, 0.016), (0.0080, 0.021), (0.0003, 0.022)], H @ T(tip), 'interior', segs=14).pal(IP['black'])      # winder
        Ms = frame(Vector((0, -sx, 0)), Vector((0, 0, 1)), nx, (sx * (xi(0.560, 0.45) - 0.001), 0.560, 0.430)); b.lathe([(0.078, 0.0), (0.078, 0.006), (0.072, 0.009), (0.070, 0.005), (0.0004, 0.003)], Ms, 'interior', segs=30).pal(IP['black'])
        for r in (0.020, 0.036, 0.052): b.lathe([(r - 0.003, 0.0040), (r, 0.0062), (r + 0.003, 0.0046)], Ms, 'interior', segs=26).pal(IP['dark'])


def window_frames(b):
    bvh = body.MASTER['gh'][0]; ray_ = lambda o, d: bvh.ray_cast(Vector(o), Vector(d))[0]
    P = [ray_((x, 3, z), (0, -1, 0)) for x, z in trace_edge(lambda x, z: body.f_windscreen(Vector((x, 0.5, z))), 0.0, 1.10, -24, 204, -0.0085)]; bead(b, bvh, [p for p in P if p is not None], (0, 0.65, 1.10), (0, -0.25, 1.06), IP['black'], w=0.018, flange=0.030, deep=0.0040)
    P = [ray_((x, -3, z), (0, 1, 0)) for x, z in trace_edge(lambda x, z: body.f_backlight(Vector((x, -1.8, z))), 0.0, 1.10, -90, 270, -0.0060, tol=0.0010, far=0.12)]; bead(b, bvh, [p for p in P if p is not None], (0, -1.70, 1.10), (0, -0.6, 1.06), IP['black'], w=0.018, flange=0.030, deep=0.0040)
    for sx in (-1, 1):
        for f, c, a0, a1 in ((body._ffg, (0.05, 1.05), -40, 220), (body._frg, (-0.85, 1.10), 0, 360)):
            P = [ray_((sx * 3, y, z), (-sx, 0, 0)) for y, z in trace_edge(f, *c, a0, a1, 0.0005)]; bead(b, bvh, [p for p in P if p is not None], (sx * 0.70, *c), (0, -0.05 if c[0] > -0.5 else -0.5, 1.06), IP['black'], w=0.014, flange=0.018 if c[0] > -0.5 else 0.014, deep=0.0040)


# ------------------------------------------------------------------ cage: a node of its own; the plain road car is sold without it
def pillar_edges(t, sx=1):
    """windscreen edge and side window edge at height share t (0 = foot)"""
    q = D.gh_wall(np.full(len(D.GB3), t)); s, e = q[D.GA0], q[D.GA1]; return Vector((sx * (s[0] - 0.014), s[1], s[2])), Vector((sx * e[0], e[1] - 0.030, e[2]))


def cage():
    """thin white tubes close to the skin; foam only where a helmet could reach"""
    b = MB('cage'); R = 0.0190; bvh = body.MASTER['gh'][0]; YH = -0.700; NODE_MATRIX['cage'] = T((0, YH, SCUT))
    def skin(p, d):
        loc, n, i, dist = bvh.find_nearest(p); n = n if n.dot(loc - Vector((0, -0.25, 0.95))) > 0 else -n; return loc - n * d
    rz = lambda x, y: fl(D.T_roof(x, y)) - 0.040
    for sx in (-1, 1):
        leg = []
        for t in np.linspace(0.05, 0.90, 9): s, e = pillar_edges(t, sx); leg.append(skin(s.lerp(e, 0.56), 0.011 + 0.0165 + 0.003))
        ht = Vector((sx * 0.520, YH, rz(0.520, YH))); at = Vector((sx * 0.500, 0.060, rz(0.500, 0.060))); p = smooth([(sx * 0.712, 0.640, 0.245), (sx * 0.722, 0.655, 0.720), leg[0] + Vector((0, -0.012, -0.050))] + leg + [at], 28); b.tube(p, 0.0165, 'cage', segs=10)
        b.tube(smooth([at, (sx * 0.525, -0.32, rz(0.525, -0.32)), ht], 10), R, 'cage', segs=10); tubeuv(b, p[19:], 0.0195, rect=VINYL, ulen=0.26, segs=12); b.sphere(0.0222, T(at), 'interior', u=12, v=8).pal(IP['black'])
        b.tube(smooth([(sx * 0.690, YH, 0.24), (sx * 0.688, YH, 0.88), (sx * 0.632, YH, 1.14), (sx * 0.590, YH, 1.255), ht, (sx * 0.28, YH, rz(0.28, YH)), (0, YH, rz(0, YH))], 20), R, 'cage', segs=10); tubeuv(b, smooth([at, (sx * 0.27, 0.105, rz(0.27, 0.105)), (0, 0.115, rz(0, 0.115))], 9), 0.0205, rect=VINYL, ulen=0.26, segs=12)
        b.tube([ht, (sx * 0.520, -1.15, 1.130), (sx * 0.505, -1.560, 0.790)], R, 'cage', segs=10)
        b.tube(smooth([(sx * 0.722, 0.650, 0.700), (sx * 0.722, 0.28, 0.585), (sx * 0.722, -0.20, 0.520), (sx * 0.690, YH, 0.500)], 12), R * 0.95, 'cage', segs=10); b.tube(smooth([(sx * 0.712, 0.640, 0.32), (sx * 0.722, 0.10, 0.45), (sx * 0.722, -0.20, 0.520)], 8), R * 0.9, 'cage', segs=10)
        b.box((0.090, 0.110, 0.008), T((sx * 0.690, YH, SCUT + 0.006)), 'metal_dark'); b.box((0.090, 0.110, 0.008), T((sx * 0.700, 0.640, SCUT + 0.006)), 'metal_dark')
        tubeuv(b, smooth([(sx * 0.180, YH, rz(0.18, YH)), (sx * 0.42, YH, rz(0.42, YH)), ht, (sx * 0.585, YH, 1.255), (sx * 0.625, YH, 1.140)], 12), 0.0270, rect=VINYL, ulen=0.30, segs=12)
    b.tube([(-0.688, YH - 0.02, 0.860), (0.688, YH - 0.02, 0.860)], R, 'cage', segs=10); b.tube([(-0.690, YH, 0.30), (0.520, YH, rz(0.520, YH))], R * 0.9, 'cage', segs=10); b.done(sharp=40)


def cockpit(): b = MB('interior'); dashboard(b); window_frames(b); doors_inside(b); mirror_inside(b); b.done(sharp=40)


# ------------------------------------------------------------------ wheel, needles, hands
def steering_wheel():
    b = MB('steering_wheel'); M = WHEEL; NODE_MATRIX['steering_wheel'] = M; NODE_MATRIX['hands'] = M; at = lambda a, r=RIM, z=0.0: Vector((r * math.cos(rad(a)), r * math.sin(rad(a)), z))
    tubeuv(b, [M @ at(a) for a in np.linspace(0, 360, 65)[:-1]], RT, rect=VINYL, ulen=0.36, segs=14, up=COL, closed=True); ins = lambda s: RIM - RT * math.cos(s)
    stitch(b, [M @ at(a, ins(0.25), RT * math.sin(0.25)) for a in np.linspace(0, 360, 90)], lambda c: (HUB - c).normalized() * 0.95 + COL * 0.25, step=0.0110, l=0.0085, w=0.0020, h=0.0012, slant=0.75, uv=EP['scarlet'])
    P = [[M @ (at(90 + s * 4.2, RIM + (RT + 0.0006) * math.cos(t), (RT + 0.0006) * math.sin(t))) for t in np.linspace(-0.4, math.pi + 0.4, 9)] for s in (-1, 0, 1)]; b.grid(P, 'interior').orient_last(lambda c: c - M @ (at(90))).pal(EP['scarlet'])        # red mark: straight ahead
    hz = lambda f: -0.0260 + 0.0260 * fl(sstep(0.10, 0.98, f))
    for a in (-6.0, 186.0, 270.0):                                               # three flat spokes of brushed metal with a slot in each
        P = []; Mi = M @ RZ(rad(a))
        for r in np.linspace(0.030, RIM - 0.004, 11): f = (r - 0.030) / (RIM - 0.034); w = 0.0175 - 0.0055 * math.sin(math.pi * f) + 0.0030 * f; z = hz(f); P.append([Mi @ Vector((r, y, z + dz)) for y, dz in ((-w, -0.0022), (-w, 0.0006), (-w + 0.0014, 0.0018), (0.0, 0.0018), (w - 0.0014, 0.0018), (w, 0.0006), (w, -0.0022))])
        sheet(b, P, mat='metal_bright', rect=BRUSHED, ulen=0.30, want=COL, swap=True); b.grid([[q[0], q[-1]] for q in P], 'metal_dark').orient_last(lambda c: -COL)
        for r in (0.072, 0.100, 0.126): f = (r - 0.030) / (RIM - 0.034); b.lathe([(0.0062, 0.0004), (0.0054, 0.0010), (0.0050, 0.0002), (0.0002, 0.0002)], Mi @ T(r, 0, hz(f) + 0.0018), 'interior', segs=14).pal(IP['black'])
    b.lathe([(0.0400, -0.0340), (0.0440, -0.0260), (0.0440, -0.0170), (0.0415, -0.0135), (0.0385, -0.0130)], M, 'interior', segs=36).pal(IP['black'])
    b.lathe([(0.0388 * f, -0.0134 + 0.0060 * (1 - f * f)) for f in (1.0, 0.8, 0.55, 0.28)] + [(0.0004, -0.0074)], M, 'interior', segs=32).pal(EP['scarlet'])          # not of the lit stuff the dials are made of: it would glow at night
    for q, pts in honcho_strokes(0.0265): b.tube([M @ Vector((x, y, -0.0134 + 0.0060 * (1 - (x * x + y * y) / 0.0388 ** 2) + 0.0002)) for x, y in pts], 1.0, 'interior', segs=4, squash=(q * 0.35, q)).pal(EP['chalk'])
    b.lathe([(0.040, -0.032), (0.028, -0.036), (0.026, -0.060)], M, 'interior', segs=18).pal(IP['black'])
    for k in range(6): screw(b, M @ RZ(TAU * k / 6 + 0.26) @ T(0.0415, 0, -0.0138), 0.0026)
    b.done(sharp=40)


def needles():
    for node, (x, z, r) in DIALS.items(): M = pod(x, z); NODE_MATRIX[node] = M; b = MB(node); needle(b, M, r, 225, DP['red' if node == 'needle_rpm' else 'orange'], hub='black', wide=0.0042 if node == 'needle_rpm' else 0.0032, lift=0.0044); b.done(sharp=40)


GLOVES = dict(palm=('interior', HIDE), back=('interior', REDS), pad=('interior', HIDE), thread=IP['white'], strap=('interior', IP['black']), button='chrome', band=SPAL['red'], sleeve=SPAL['suit'])


def hands():
    """red gloves; a quarter to three"""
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
