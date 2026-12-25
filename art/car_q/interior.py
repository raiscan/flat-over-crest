"""Cabin of the Twostep: calm and high up. A slim display before the driver, a tall screen standing in the middle, seats woven from old climbing ropes,
a cage in turquoise, a tiny maypole on the shelf and a coil of charging cable on the spare wheel."""
import bpy, bmesh, math, sys, os
import numpy as np
from mathutils import Vector, Matrix
import design as D
import body, layout
from builder import *
from common import cut_iso, sstep, get_mat, decimated
from aero import core_x

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'cockpit'))
from kit import *

fl = float
DRV_X = 0.370
EYE = Vector((0.370, -0.120, 1.130))
HUB = Vector((DRV_X, 0.315, 0.892))
TILT = 23
COL = Vector((0, -math.cos(rad(TILT)), math.sin(rad(TILT))))                 # column axis, towards the driver
WU = Vector((0, math.sin(rad(TILT)), math.cos(rad(TILT))))                   # "up" in the plane of the wheel
WHEEL = frame(Vector((1, 0, 0)), WU, COL, HUB)                               # x right, y up, z towards the driver
RIM, RT = 0.1530, 0.0152
NODE_MATRIX = {}
SPAL = {'suit': (0.25, 0.75), 'black': (0.625, 0.125), 'white': (0.75, 0.375), 'red': (0.875, 0.125)}      # material `suit`
# strips of the picture `interior`, painted by textures.py interior()
RUBBER, RIBS, SKYL, FLOCK, HIDE, PANEL = LEATHER, px(0, 320, 1024, 416, 2), px(0, 416, 1024, 512, 2), SUEDE, TAN, px(0, 800, 1024, 896, 2)
# places in the picture `dash`
S_SCREEN, S_TALL = px(0, 0, 768, 296, 0), px(0, 300, 460, 936, 0)
S_TRIP, S_PLATE, S_TAPE, S_BADGE, S_START = px(768, 0, 1024, 160, 1), px(768, 160, 1024, 288, 1), px(768, 288, 1024, 352, 1), px(768, 352, 1024, 608, 1), px(768, 608, 896, 736, 1)
KEY = lambda i: px(468 + 100 * (i % 3), 300 + 76 * (i // 3), 568 + 100 * (i % 3), 376 + 76 * (i // 3), 1)
STICKER = [px(468, 610 + 84 * i, 768, 690 + 84 * i, 1) for i in range(3)]          # four times as wide as high
DOT = {n: ((i + .5) / 16, .03125) for i, n in enumerate(('black', 'cream', 'red', 'orange', 'white', 'grey', 'dark', 'green', 'teal', 'blue', 'yellow', 'night'))}
DOT_I = {'teal': (0.5, SKYL[1] + 0.045)}
UPV = lambda c: Vector((0, 0, 1)); BACK = lambda c: Vector((0, -1, 0.2)); BELOW = lambda c: Vector((0, -1, -0.6))


# a strip of the picture is narrow; on anything wider than the strip it runs there and back again, so that its grain is never pulled out of shape
FOLD = {FLOCK: 0.80, RUBBER: 0.62, PANEL: 1.40}                              # metres once round the picture
sheet_, tubeuv_ = sheet, tubeuv


def sheet(b, P, mat='interior', rect=LEATHER, ulen=.40, want=None, **kw):
    if rect not in FOLD or kw: return sheet_(b, P, mat, rect, ulen, want, **kw)
    ulen = FOLD[rect]; P = [[Vector(p) for p in r] for r in P]; m = len(P[0]); far = lambda A, B: float(np.mean([(p - q).length for p, q in zip(A, B)])); cu = np.concatenate([[0], np.cumsum([np.mean([(r[j] - r[j - 1]).length for r in P]) for j in range(1, m)])]) / ulen
    h = (rect[3] - rect[1]) * ulen; cv = [0.0]
    for A, B in zip(P, P[1:]): cv.append(cv[-1] + far(A, B))
    if cv[-1] < h * 1.35: h = max(h, cv[-1])
    rows, at = [P[0]], [0.0]
    for i in range(1, len(P)):
        k = math.floor(at[-1] / h + 1e-4) + 1
        while k * h < cv[i] - 0.12 * h and cv[i] - cv[i - 1] > 1e-6:
            if k * h > cv[i - 1] + 0.02 * h: t = (k * h - cv[i - 1]) / (cv[i] - cv[i - 1]); rows.append([p.lerp(q, t) for p, q in zip(P[i - 1], P[i])]); at.append(k * h)
            k += 1
        rows.append(P[i]); at.append(cv[i])
    def fn():
        vs = [[b.bm.verts.new(p) for p in r] for r in rows]
        for i in range(len(rows) - 1):
            odd = math.floor((at[i] + at[i + 1]) / 2 / h) % 2; base = math.floor((at[i] + at[i + 1]) / 2 / h)
            for j in range(m - 1):
                f = b.bm.faces.new([vs[i][j], vs[i][j + 1], vs[i + 1][j + 1], vs[i + 1][j]])
                for lp, (a, c) in zip(f.loops, ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))): t = min(1.0, max(0.0, at[a] / h - base)); t = 1 - t if odd else t; lp[b.uv].uv = (cu[c], rect[3] - t * (rect[3] - rect[1]))
    b._run(fn, mat)
    if want: b.orient_last(want)
    return b


def tubeuv(b, pts, r, mat='interior', rect=LEATHER, ulen=.40, closed=False, **kw):
    """once round the tube is once across the strip"""
    pts = list(pts); ulen = TAU * r / (rect[3] - rect[1])
    if closed: L = sum((Vector(p) - Vector(q)).length for p, q in zip(pts, pts[1:] + pts[:1])); ulen = L / max(1, round(L / ulen))
    return tubeuv_(b, pts, r, mat, rect, ulen, closed=closed, **kw)


def tr(R): return [list(q) for q in zip(*R)]
def under_glass(x, y, z, gap=0.014): p, _ = top_pt(x, y, 'gh'); return min(z, p.z - gap) if p is not None else z


def outside(p):
    """how far a point stands out of the body (negative: inside), and the place on the skin it should go back to"""
    best = None
    for k, c in (('low', Vector((0, 0, 0.55))), ('gh', Vector((0, -0.25, 0.95)))):
        loc, n, i, dist = body.MASTER[k][0].find_nearest(p); c = Vector((0, max(-1.5, min(1.5, p.y)) if k == 'low' else max(-0.9, min(0.2, p.y)), c.z)); n = n if n.dot(loc - c) > 0 else -n; d = (p - loc).dot(n)
        if best is None or d < best[0]: best = (d, loc - n * 0.012)
    return best


def keep_inside(b, name=''):
    """nothing of the cabin may look out through the skin"""
    k = 0
    for v in b.bm.verts:
        if v.co.z > 0.33 and (abs(v.co.x) > 0.5 or v.co.y < -1.60 or v.co.z > 1.15):
            d, q = outside(v.co)
            if d > -0.007: k += 1; v.co = q
    print('cabin points put back inside the skin:', name, k)


# ------------------------------------------------------------------ the shell from inside
SCUT = 0.235                                                                 # floor
ZL_ = 1.285                                                                  # above this line black flock, below it the pillars are bare


def liner():
    b = MB('interior'); src = body.MASTER['gh_ob'].data; bm = bmesh.new(); bm.from_mesh(src)
    for f, pred in ((body.f_side_glass, lambda c: abs(c.x) > 0.50 and c.z < 1.385 and -1.34 < c.y < 0.93), (body.f_windscreen, lambda c: c.y > 0.16), (body.f_backlight, lambda c: c.y < -1.13)):
        g = lambda co, f=f: f(co) - 0.0035
        cut_iso(bm, g, [fa for fa in bm.faces if pred(fa.calc_center_median())]); bmesh.ops.delete(bm, geom=[fa for fa in bm.faces if pred(fa.calc_center_median()) and g(fa.calc_center_median()) < 0], context='FACES')
    bmesh.ops.delete(bm, geom=[fa for fa in bm.faces for c in (fa.calc_center_median(),) if c.y < -1.86 and c.z < 1.085], context='FACES')          # under the ledge of the rear window nobody sees it, and its corner would poke through the skin
    bm.normal_update(); TH = 0.011; orig = {v: v.co.copy() for v in bm.verts}; nrm = {v: v.normal.copy() for v in bm.verts}; bl = []
    for e in bm.edges:
        if e.is_boundary and all(v.co.z > body.ZB(v.co.y) - 0.007 for v in e.verts) and not (max(v.co.y for v in e.verts) < -1.84 and min(v.co.z for v in e.verts) < 1.11): l = e.link_loops[0]; bl.append((l.vert, l.link_loop_next.vert))
    for v in bm.verts: v.co = v.co - nrm[v] * (TH + 0.010 * fl(sstep(0.02, 0.18, -orig[v].y)))
    for a, c in bl: va = bm.verts.new(orig[a] - nrm[a] * 0.003); vc = bm.verts.new(orig[c] - nrm[c] * 0.003); bm.faces.new([c, a, va, vc])
    for fa in bm.faces: fa.normal_flip()
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); me = bpy.data.meshes.new('tmp'); bm.to_mesh(me); bm.free(); me = decimated(me, 0.22); bm = bmesh.new(); bm.from_mesh(me); cut_iso(bm, lambda c: c.z - ZL_, bm.faces[:]); bm.to_mesh(me); bm.free(); b.bm.from_mesh(me); b.adopt(); ri = b.mi('interior')
    for f in b.last:
        c0 = f.calc_center_median(); f.smooth = True; roof = c0.z > ZL_; f.material_index = ri
        for lp in f.loops: c = lp.vert.co; lp[b.uv].uv = (c.y / 0.55, FLOCK[1] + (FLOCK[3] - FLOCK[1]) * abs((c.x / 0.30 + 9.5) % 2 - 1)) if roof else IP['dark']
    bm = bmesh.new(); bm.from_mesh(body.MASTER['low_ob'].data); bm.normal_update()                                                          # lower side walls
    bmesh.ops.delete(bm, geom=[fa for fa in bm.faces for c in (fa.calc_center_median(),) if not (-1.97 < c.y < 1.00) or fa.normal.z > 0.55 or c.z < 0.235 or c.y < -1.88 and c.z > 0.98 or body.arch_f(c) < 0.15 and abs(c.x) > 0.5], context='FACES'); bm.normal_update()
    for v in bm.verts: v.co = v.co - v.normal * 0.024
    for fa in bm.faces: fa.normal_flip()
    me = bpy.data.meshes.new('tmp2'); bm.to_mesh(me); bm.free(); me = decimated(me, 0.10); b.bm.from_mesh(me); b.adopt(); i2 = b.mi('interior')
    for f in b.last: f.material_index = i2; f.smooth = True
    b.pal(IP['dark']); keep_inside(b, 'lining'); return b


WX_ = 0.690                                                                  # half width of the floor between the hollow flanks


def cabin(b):
    # painted steel: floor, tunnel (a flat one: the battery lies under the floor), firewall
    zf = lambda x: SCUT + (0.060 if abs(x) < 0.09 else 0.0); xs = [-WX_, -0.45, -0.165, -0.125, -0.085, 0.085, 0.125, 0.165, 0.45, WX_]
    sheet(b, [[(x, y, zf(x)) for x in xs] for y in (0.760, 0.40, 0.0, -0.40, -0.860)], rect=PANEL, ulen=0.62, want=UPV)
    sheet(b, [[(x, y, z) for x in (-WX_, -0.165, 0.165, WX_)] for y, z in ((0.760, SCUT), (0.890, 0.330), (0.970, 0.480))], rect=PANEL, ulen=0.62, want=lambda c: Vector((0, -0.6, 1)))
    b.grid([[(x, 0.972 + 0.02 * (z > 0.6), z) for x in (-0.76, 0, 0.76)] for z in (0.470, 0.66, 0.890)], 'interior').orient_last(lambda c: Vector((0, -1, 0))).pal(IP['dark'])
    for sx in (-1, 1): sheet(b, [[(sx * x, y, z) for y in (0.860, 0.3, -0.30, -0.86)] for x, z in ((0.640, SCUT + 0.002), (0.652, 0.320), (0.690, 0.335), (0.800, 0.345))], rect=PANEL, ulen=0.62, want=lambda c, sx=sx: Vector((-sx, 0, 0.8)))          # sill
    for sx in (-1, 1): b.grid([[(sx * 0.688, y, z) for y in (0.70, 0.84, 0.99)] for z in (0.225, 0.38, 0.62)], 'interior').orient_last(lambda c, sx=sx: Vector((-sx, 0, 0))).pal(IP['dark'])          # beside the feet
    # behind the seats: a wall, a shelf, boxes over the wheels, the spare wheel under a strap and on it the charging cable, neatly coiled
    ZS_ = 0.790
    sheet(b, [[(x, -0.862, z) for x in (-0.74, -0.35, 0, 0.35, 0.74)] for z in (SCUT, 0.5, ZS_)], rect=PANEL, ulen=0.62, want=lambda c: Vector((0, 1, 0)))
    sheet(b, [[(x, y, ZS_ + 0.05 * (y < -1.8)) for x in (-0.76, -0.35, 0, 0.35, 0.76)] for y in (-0.862, -1.2, -1.55, -1.82, -1.930)], rect=PANEL, ulen=0.62, want=UPV)
    for sx in (-1, 1): b.box((0.250, 0.78, 0.070), T((sx * 0.655, -1.367, ZS_ + 0.030)), 'interior', bevel=0.020).planar(FLOCK, 'z')
    Ms = T((0.0, -1.330, ZS_ + 0.115)) @ RX(0.03); b.lathe([(0.190, -0.080), (0.215, -0.100), (0.270, -0.105), (0.302, -0.092), (0.312, -0.060), (0.312, 0.060), (0.302, 0.092), (0.270, 0.105), (0.215, 0.100), (0.190, 0.080)], Ms, 'interior', segs=36).pal(IP['black'])
    b.lathe([(0.196, 0.078), (0.203, 0.092), (0.196, 0.097), (0.186, 0.080), (0.180, 0.020), (0.060, 0.050), (0.0005, 0.052)], Ms, 'rim', segs=36)
    for k in range(5): b.box((0.044, 0.118, 0.012), Ms @ RZ(TAU * k / 5) @ T(0, 0.118, 0.046) @ RX(0.10), 'rim', bevel=0.004)
    for sx in (-1, 1): b.tube([Ms @ Vector((sx * 0.02, 0.0, 0.062)), Ms @ Vector((sx * 0.17, sx * 0.10, 0.100)), Ms @ Vector((sx * 0.27, sx * 0.16, 0.112)), Ms @ Vector((sx * 0.322, sx * 0.19, 0.060)), Ms @ Vector((sx * 0.345, sx * 0.205, -0.090))], 1.0, 'harness', segs=6, squash=(0.0030, 0.0220))
    P = []; rnd = np.random.RandomState(5); n = 124                             # the cable: four rounds and a loose end with its plug
    for i in range(n): a = TAU * 4.1 * i / (n - 1); r = 0.232 + 0.012 * math.sin(a * 0.73 + 1) + 0.010 * math.sin(i * 0.05); P.append(Ms @ Vector((r * math.cos(a), r * math.sin(a), 0.124 + 0.0165 * a / TAU * (0.55 + 0.45 * math.sin(a * 1.9) ** 2))))
    e = P[-1]; P += [Vector(p) for p in smooth([e, e + Vector((-0.045, 0.085, -0.010)), Vector((0.140, -0.985, ZS_ + 0.070)), Vector((0.060, -0.945, ZS_ + 0.034))], 9)][1:]; b.tube(P, 0.0085, 'harness', segs=7)
    G = T(P[-1]) @ align_z((P[-1] - P[-2]).normalized()); b.lathe([(0.0100, -0.004), (0.0165, 0.004), (0.0185, 0.030), (0.0215, 0.070), (0.0265, 0.078), (0.0265, 0.112), (0.0240, 0.116), (0.0003, 0.1165)], G, 'interior', segs=18).pal(IP['black']); b.lathe([(0.0275, 0.082), (0.0282, 0.086), (0.0275, 0.090)], G, 'interior', segs=18).pal(IP['white'])
    P = []                                                                    # sill along the foot of the rear window
    for x in np.linspace(-0.600, 0.600, 14): yb = fl(D.gb_rear(x)); zb = fl(D.T_low(x, yb)) - 0.014; P.append([(x, yb + dy, zb + dz) for dy, dz in ((0.040, 0.024), (0.056, 0.026), (0.074, 0.018), (0.082, -0.004), (0.082, -0.270))])
    sheet(b, tr(P), rect=FLOCK, ulen=0.42, want=lambda c: Vector((0, 1, 1.0)))
    console(b)
    for px_, w, h in ((0.300, 0.094, 0.062), (0.480, 0.048, 0.120)):             # two pedals, no third
        Mp = T((px_, 0.835, 0.370)) @ RX(-0.5); b.box((w, 0.008, h), Mp, 'metal_bright', bevel=0.003).pal(MP['gun']); b.tube([(px_, 0.840, 0.38), (px_, 0.940, 0.53)], 0.0065, 'metal_dark', segs=6)
        for i in range(-1, 2):
            for j in range(-1, 2): b.cyl(0.0050, 0.0050, 0.0010, Mp @ T(i * w * 0.30, -0.0044, j * h * 0.30) @ Z2Y, 'interior', segs=8).pal(IP['black'])
    b.box((0.090, 0.010, 0.170), T((0.600, 0.835, 0.360)) @ RX(-0.62), 'interior', bevel=0.003).planar(RUBBER, 'x'); b.box((0.300, 0.010, 0.200), T((-DRV_X, 0.790, 0.350)) @ RX(-0.9), 'interior', bevel=0.003).planar(RUBBER, 'x')
    E_ = T((-0.600, 0.270, 0.300)) @ RZ(0.06) @ Z2Y; b.lathe([(0.0005, -0.150), (0.032, -0.148), (0.043, -0.138), (0.043, 0.110), (0.036, 0.132), (0.016, 0.142), (0.015, 0.158)], E_, 'interior', segs=20).pal(IP['red']); b.cyl(0.016, 0.014, 0.022, E_ @ T(0, 0, 0.168), 'metal_dark', segs=10); b.lathe([(0.0436, -0.016), (0.0446, -0.012), (0.0446, 0.012), (0.0436, 0.016)], E_ @ T(0, 0, 0.040), 'metal_bright', segs=20).pal(MP['silver'])
    for sx in (-1, 1):
        x = sx * DRV_X
        for s2 in (-1, 1): b.box((0.028, 0.42, 0.05), T((x + s2 * 0.150, -0.10, 0.280)), 'metal_dark'); b.box((0.010, 0.30, 0.10), T((x + s2 * 0.220, -0.12, 0.335)), 'metal_dark')
    b.done(sharp=42)
    b = MB('interior')
    for sx in (-1, 1): bucket(b, sx * DRV_X, RIBS, FLOCK, IP['amber'], 0.42, shell=IP['dark'])
    for v in b.bm.verts: v.co.y += 0.100
    b.done(sharp=42)

def console(b):
    """between the seats: nothing to shift. A tall handbrake, a round knob that says D, a mug that has seen every service park"""
    b.box((0.170, 0.440, 0.080), T((0.030, 0.250, 0.362)), 'interior', bevel=0.016).planar(FLOCK, 'z')
    x, y0, y1, z1 = 0.118, 0.225, 0.205, 0.900; f = Vector((x - 0.030, y0, 0.392)); k = Vector((x, y1, z1)); d = (k - f).normalized(); q = Vector((1, 0, 0)); q = (q - d * q.dot(d)).normalized(); n = q.cross(d); M = frame(n, d, q, f); L = (k - f).length
    slab(b, M @ T(0, 0, -0.0035), [(-0.020, 0.0), (0.020, 0.0), (0.0095, L - 0.055), (-0.0095, L - 0.055)], 0.0, 0.0070, 'metal_bright', MP['silver'], bevel=0.0015)
    for i in range(5): t = 0.12 + 0.15 * i; r = 0.0092 - 0.0011 * i; [b.lathe([(r, 0.0), (r * 0.93, 0.0004), (0.0002, 0.0004)], M @ (T(0, t * L, 0.0036) if e > 0 else T(0, t * L, -0.0036) @ RY(math.pi)), 'interior', segs=12).pal(IP['black']) for e in (1, -1)]
    b.box((0.036, 0.046, 0.030), T(f + Vector((0, 0, -0.004))), 'metal_dark', bevel=0.004); G = T(k - d * 0.060) @ align_z(d)
    b.lathe([(0.0120, -0.030), (0.0150, -0.024), (0.0140, 0.010), (0.0152, 0.050), (0.0148, 0.080), (0.0170, 0.088), (0.0150, 0.096), (0.0004, 0.098)], G, 'interior', segs=22).pal(IP['black'])
    for z in (-0.010, 0.085): b.lathe([(0.0160, z), (0.0170, z + 0.002), (0.0160, z + 0.004)], G, 'metal_bright', segs=22).pal(MP['copper'])
    # the knob, and the mug in its ring
    K_ = T((0.030, 0.370, 0.402)); b.lathe([(0.0360, 0.0), (0.0350, 0.004), (0.0290, 0.005)], K_, 'metal_bright', segs=28).pal(MP['gun']); b.lathe([(0.0260, 0.003), (0.0255, 0.026), (0.0235, 0.0290)], K_, 'interior', segs=28).pal(IP['black']); dome(b, K_ @ T(0, 0, 0.0288), 0.0236, 0.0010, KEY(11), segs=26, rings=2)
    U = T((0.000, 0.140, 0.402)); b.lathe([(0.0480, 0.0), (0.0480, 0.012), (0.0440, 0.014), (0.0420, 0.004)], U, 'interior', segs=24).pal(IP['black'])
    b.lathe([(0.0340, 0.002), (0.0385, 0.008), (0.0400, 0.080), (0.0415, 0.096), (0.0392, 0.0965), (0.0375, 0.080), (0.0370, 0.074)], U, 'dash', segs=26).pal(DOT['teal']); b.cyl(0.0372, 0.0372, 0.001, U @ T(0, 0, 0.074), 'interior', segs=22).pal(IP['tan'])
    b.tube(smooth([U @ Vector(p) for p in ((-0.0385, 0.0, 0.078), (-0.0600, 0.0, 0.076), (-0.0670, 0.0, 0.050), (-0.0580, 0.0, 0.026), (-0.0370, 0.0, 0.022))], 12), 0.0048, 'dash', segs=8).pal(DOT['teal'])
    b.lathe([(0.0404, 0.034), (0.0410, 0.036), (0.0412, 0.044), (0.0406, 0.046)], U, 'dash', segs=26).pal(DOT['orange'])


# ------------------------------------------------------------------ the dashboard: a low black shelf, the screen standing on the column
YF = lambda x: 0.5350 - 0.030 * (abs(x) / 0.74) ** 2.4                       # face of the shelf in plan
CR = 0.9050                                                                  # height of the shelf
SCR = Vector((DRV_X, 0.5000, 0.9250)); SW_, SH_ = 0.2500, 0.0962; STILT = 13                                                               # the slim display before the driver: middle and size
MS = facing(SCR, STILT)
TALL = facing((0.028, 0.4600, 0.9000), 10, 14); TW, TH_ = 0.2050, 0.2834      # the tall screen in the middle, turned a little to the driver
# the two scales on the display: middle (share of the picture from the left, from the top; the bar's lies far below), radius in shares of the height, start and way in degrees
ARCS = {'needle_rpm': (0.500, 2.200, 2.000, 90.0, 33.0), 'needle_speed': (0.500, 0.930, 0.560, 180.0, 180.0)}


def arc_place(n): u, v, r, _, _ = ARCS[n]; return MS @ T((u - 0.5) * SW_, (0.5 - v) * SH_, 0.0006), r * SH_
def board(x, z, tilt=8): a = abs(x) / 0.74; slope = -0.030 * 2.4 / 0.74 * a ** 1.4 * (1 if x > 0 else -1); return facing((x, YF(x) - 0.006 - (CR - z) * math.tan(rad(tilt)), z), tilt, math.degrees(math.atan(slope)))


def dashboard(b):
    xs = np.linspace(-0.745, 0.745, 35); far, roll, face_, belly = [], [], [], []
    for x in xs:
        yg = max(fl(D.gb_front(min(abs(x), 0.75))) - 0.022, YF(x) + 0.05); zg = min(fl(D.T_low(x, yg)) - 0.004, CR - 0.004); y0 = YF(x)
        far.append([(x, yg, zg), (x, yg - 0.03, under_glass(x, yg - 0.03, CR - 0.003)), (x, (yg + y0) / 2, under_glass(x, (yg + y0) / 2, CR - 0.001)), (x, y0 + 0.036, CR)])
        roll.append([(x, y0 + 0.036, CR), (x, y0 + 0.016, CR - 0.0010), (x, y0 + 0.002, CR - 0.0070), (x, y0 - 0.0050, CR - 0.0170), (x, y0 - 0.0060, CR - 0.0270)]); z0 = CR - 0.0270
        face_.append([(x, y0 - 0.0060, z0), (x, y0 - 0.0090, z0 - 0.050), (x, y0 - 0.0100, 0.775)]); belly.append([(x, y0 - 0.0100, 0.775), (x, y0 - 0.004, 0.758), (x, y0 + 0.030, 0.746), (x, y0 + 0.120, 0.730), (x, y0 + 0.180, 0.600)])
    for rows, want in ((far, lambda c: Vector((0, -0.4, 1))), (roll, lambda c: Vector((0, -0.7, 1))), (face_, BACK), (belly, BELOW)): sheet(b, tr(rows), rect=FLOCK, ulen=0.42, want=want)
    # ---- the slim display: a flat black strip with a thin visor, on two arms from the shelf
    H2, W2 = SH_ / 2, SW_ / 2; slab(b, MS, rounded(SW_ + 0.022, SH_ + 0.022, 0.010, 5), -0.020, -0.0012, 'interior', IP['black'], bevel=0.0035, steps=3); plate(b, MS, SW_, SH_, S_SCREEN, z=0.0004)
    vis = [[MS @ Vector((x, H2 + 0.0108 + dy - 0.016 * abs(x / 0.134) ** 8, z)) for x in np.linspace(-0.134, 0.134, 15)] for z, dy in ((-0.018, 0.0), (0.004, 0.0015), (0.024, 0.0035), (0.0255, 0.0046), (0.024, 0.0056), (-0.018, 0.0030))]
    sheet(b, vis[:3], rect=FLOCK, ulen=0.42, want=lambda c: MS.to_3x3() @ Vector((0, -1, 0))); sheet(b, vis[2:], rect=FLOCK, ulen=0.42, want=lambda c: MS.to_3x3() @ Vector((0, 1, 0.3)))
    for sx in (-1, 1): b.box((0.014, 0.080, 0.050), T((DRV_X + sx * 0.070, 0.540, 0.895)), 'metal_dark', bevel=0.004)
    # ---- the tall screen, a thin plate that stands before the shelf
    slab(b, TALL, rounded(TW + 0.018, TH_ + 0.018, 0.013, 5), -0.014, -0.0010, 'interior', IP['black'], bevel=0.0040, steps=3); plate(b, TALL, TW, TH_, S_TALL, z=0.0004); b.box((0.090, 0.090, 0.100), TALL @ T(0, -0.040, -0.055), 'metal_dark', bevel=0.006)
    # ---- below it a slim post with one row of keys, the cut-off in its yellow ring and the start button
    Mk = facing((0.040, 0.458, 0.6600), 26, 14); slab(b, Mk, rounded(0.216, 0.106, 0.012, 4), -0.100, 0.0, 'interior', IP['dark'], bevel=0.0030); slab(b, Mk @ T(0, -0.150, -0.050), rounded(0.120, 0.250, 0.010, 3), -0.060, 0.0, 'interior', IP['black'], bevel=0.0030)
    plate(b, Mk @ T(0, -0.0780, -0.0494), 0.1040, 0.0260, S_TAPE, z=0.0004)
    for i in range(6): q = Mk @ T(-0.0860 + 0.0344 * i, 0.0270, 0.0); slab(b, q, rounded(0.0304, 0.0290, 0.0040, 2), -0.001, 0.0044, 'interior', IP['black'], bevel=0.0014); plate(b, q, 0.0264, 0.0201, KEY(i), z=0.0046)
    Mb = Mk @ T(0, -0.0215, 0); b.lathe([(0.0190, 0.0), (0.0190, 0.0030), (0.0110, 0.0034)], Mb @ T(-0.072, 0, 0), 'interior', segs=26).pal(IP['amber']); b.lathe([(0.0090, 0.0), (0.0090, 0.012), (0.0150, 0.014), (0.0158, 0.019), (0.0130, 0.024), (0.0004, 0.0260)], Mb @ T(-0.072, 0, 0), 'interior', segs=24).pal(IP['red'])
    b.lathe([(0.0205, 0.0), (0.0205, 0.0060), (0.0180, 0.0070), (0.0174, 0.0045)], Mb @ T(0.0, 0, 0), 'metal_bright', segs=28).pal(MP['chrome']); dome(b, Mb @ T(0.0, 0, 0.0046), 0.0172, 0.0022, S_START)
    q = Mb @ T(0.070, 0, 0); b.lathe([(0.0160, 0.0), (0.0156, 0.0100), (0.0140, 0.0130), (0.0003, 0.0135)], q, 'interior', segs=22).pal(IP['black']); b.box((0.0024, 0.0130, 0.0012), q @ RZ(0.7) @ T(0, 0.0066, 0.0137), 'interior').pal(IP['white'])
    # ---- the co-driver's side: clock on a stalk, name plate, stickers
    Mt = facing((-DRV_X + 0.010, 0.485, 0.9450), 14); slab(b, Mt, rounded(0.150, 0.100, 0.008, 4), -0.022, -0.0010, 'interior', IP['black'], bevel=0.003); plate(b, Mt, 0.136, 0.0850, S_TRIP, z=0.0002); b.tube([(-DRV_X + 0.010, 0.510, 0.924), (-DRV_X + 0.010, 0.555, 0.889)], 0.0090, 'metal_dark', segs=8)
    M = board(-0.585, 0.8330); plate(b, M, 0.112, 0.0560, S_PLATE, z=0.0016); [screw(b, M @ T(sx * 0.0500, sy * 0.0220, 0.0016), 0.0026) for sx in (-1, 1) for sy in (-1, 1)]
    plate(b, board(-0.415, 0.8360) @ RZ(-0.02), 0.172, 0.0459, STICKER[1], z=0.0016); plate(b, board(-0.215, 0.8300) @ RZ(0.03), 0.172, 0.0459, STICKER[2], z=0.0016); plate(b, board(0.185, 0.8330) @ RZ(-0.05), 0.094, 0.0251, STICKER[0], z=0.0016)
    for x in (0.640, -0.692): vent(b, board(x, 0.8350) @ T(0, 0, 0.002), 0.0290, ring='gun', slats=4)
    # column
    b.lathe([(0.026, -0.030), (0.026, -0.080), (0.036, -0.084), (0.038, -0.190)], WHEEL, 'interior', segs=18).pal(IP['black'])


def mirror_inside(b):
    M = facing((0.080, 0.330, 1.2700), -4.0, 24); w, h = 0.184, 0.050; o = rounded(w, h, 0.0180, 6); slab(b, M @ RY(math.pi), o, -0.002, 0.022, 'interior', IP['black'], bevel=0.010, steps=3); b.tube([M @ Vector((x, y, 0.0022)) for x, y in o + o[:1]], 0.0022, 'trim', segs=6, caps=False); q = rounded(w - 0.004, h - 0.004, 0.0165, 6); n = M.to_3x3() @ Vector((0, 0, 1))
    b.grid([[M @ Vector((x * f, y * f, 0.0024 + 0.0022 * (1 - (x * f / w * 2) ** 2) * (1 - (y * f / h * 2) ** 2))) for x, y in q + q[:1]] for f in (1, 0.75, 0.5, 0.25, 0.001)], 'mirror'); b.orient_last(lambda c: n); top = M @ Vector((0, 0.012, -0.018)); p, n2 = top_pt(0.070, 0.235, 'gh'); foot = p - n2 * 0.012; b.sphere(0.0090, T(top), 'interior', u=12, v=8).pal(IP['black'])
    b.tube(smooth([top, top.lerp(foot, 0.5) + Vector((0, 0.010, 0)), foot], 8), 0.0048, 'interior', segs=8).pal(IP['black']); b.lathe([(0.018, 0.0), (0.018, 0.003), (0.012, 0.006), (0.0004, 0.0065)], T(foot) @ align_z(-n2), 'interior', segs=16).pal(IP['black'])

def doors_inside(b):
    """flat dark cards, a strap to pull, a thin line in turquoise"""
    for sx in (-1, 1):
        nx = Vector((-sx, 0, 0)); yR = list(np.linspace(0.835, -0.300, 11)); IN = Vector((-sx, 0, 1.2)); rail = []
        inn = lambda y, z: max(0.55, core_x(y, z) - 0.034)
        for y in yR: xg = fl(D.gb_side(y)); z0 = body.ZB(y) + 0.004; rail.append([(sx * (xg + dx), y, z0 + dz) for dx, dz in ((-0.004, -0.004), (-0.016, 0.002), (-0.030, 0.000), (-0.040, -0.010), (-0.044, -0.030), (-0.044, -0.060))])
        sheet(b, tr(rail), rect=FLOCK, ulen=0.42, want=lambda c, IN=IN: IN); xa = lambda y: fl(D.gb_side(y)) - 0.044
        xi = lambda y, z: xa(y) + (inn(y, z) - xa(y)) * fl(sstep(0.92, 0.74, z)); sheet(b, [[(sx * xi(y, z), y, z) for y in yR] for z in (body.ZB(0.835) - 0.055, 0.840, 0.760, 0.66, 0.54, 0.44, 0.360)], rect=RUBBER, ulen=0.52, want=lambda c, nx=nx: nx)
        b.grid([[(sx * (xi(y, z) - 0.0012), y, z) for y in np.linspace(0.72, -0.24, 9)] for z in (0.830, 0.816)], 'interior').orient_last(lambda c, nx=nx: nx).pal(DOT_I['teal'])
        b.tube([tuple(v) for v in smooth([(sx * (xi(y, 0.785) - h), y, z) for y, z, h in ((0.300, 0.772, 0.0), (0.280, 0.772, 0.020), (0.150, 0.768, 0.030), (0.020, 0.772, 0.020), (0.000, 0.772, 0.0))], 14)], 1.0, 'harness', segs=6, squash=(0.0030, 0.0140))
        H = Vector((sx * xi(-0.200, 0.850), -0.200, 0.860)); b.box((0.008, 0.060, 0.026), T(H), 'interior', bevel=0.003).pal(IP['black']); b.box((0.010, 0.040, 0.010), T(H + nx * 0.008), 'metal_bright', bevel=0.003).pal(MP['copper'])
        zz = (0.950, 0.86, 0.76, 0.62, 0.46, 0.360); sheet(b, [[(sx * (min(fl(D.gb_side(y)) - 0.030, inn(y, z)) if z > 0.85 else inn(y, z) - 0.004), y, z) for y in (-0.300, -0.55, -0.80, -0.862)] for z in zz], rect=RUBBER, ulen=0.52, want=lambda c, nx=nx: nx)          # the rear doors are bare
        sheet(b, [[(sx * (fl(D.gb_side(y)) + dx), y, body.ZB(y) + dz) for y in (-0.285, -0.60, -0.90, -1.20, -1.50, -1.78)] for dx, dz in ((-0.003, 0.000), (-0.014, 0.007), (-0.034, 0.002), (-0.046, -0.016), (-0.054, -0.070), (-0.060, -0.180))], rect=FLOCK, ulen=0.42, want=lambda c, IN=IN: IN)


def window_frames(b):
    bvh = body.MASTER['gh'][0]; ray_ = lambda o, d: bvh.ray_cast(Vector(o), Vector(d))[0]
    P = [ray_((x, 3, z), (0, -1, 0)) for x, z in trace_edge(lambda x, z: body.f_windscreen(Vector((x, 0.5, z))), 0.0, 1.17, -24, 204, -0.0085)]; bead(b, bvh, [p for p in P if p is not None], (0, 0.66, 1.17), (0, -0.15, 1.06), IP['black'], w=0.018, flange=0.046, deep=0.0040)
    foot = [p for p in P if p is not None and p.z < 1.045 and abs(p.x) < 0.78]; foot.sort(key=lambda p: p.x); c = Vector((0, -0.15, 1.06)); rows = []          # a black wall from the foot of the glass down to the shelf, else one looks past it into the nose
    for p in foot: loc, n, i, _ = bvh.find_nearest(p); n = n if n.dot(loc - c) > 0 else -n; q = loc + Vector((0, -0.038, 0.004)); rows.append([loc - n * 0.0160, q, Vector((q.x, q.y - 0.004, min(q.z - 0.012, 0.950))), Vector((q.x, q.y - 0.006, CR - 0.012))])
    for k, sx in ((0, -1), (len(rows) - 1, 1)): e = [v + Vector((sx * (0.745 - abs(v.x)), -0.045, -0.004)) for v in rows[k]]; rows.insert(0 if sx < 0 else len(rows), e)          # on to the pillars
    b.grid(tr(rows), 'interior').orient_last(lambda c: Vector((0, -1, 0.2))).pal(IP['black'])
    P = [ray_((x, -3, z), (0, 1, 0)) for x, z in trace_edge(lambda x, z: body.f_backlight(Vector((x, -1.8, z))), 0.0, 1.20, -90, 270, -0.0060, tol=0.0010, far=0.12)]; bead(b, bvh, [p for p in P if p is not None], (0, -1.60, 1.20), (0, -0.7, 1.06), IP['black'], w=0.018, flange=0.030, deep=0.0040)
    for sx in (-1, 1):
        for f, c, a0, a1 in ((body._ffg, (0.15, 1.10), -40, 220), (body._frg, (-0.74, 1.16), 0, 360)):
            P = [ray_((sx * 3, y, z), (-sx, 0, 0)) for y, z in trace_edge(f, *c, a0, a1, 0.0005)]; bead(b, bvh, [p for p in P if p is not None], (sx * 0.70, *c), (0, -0.05 if c[0] > -0.5 else -0.5, 1.06), IP['black'], w=0.014, flange=0.048 if c[0] > -0.5 else 0.038, deep=0.0040)


def pillar_edges(t, sx=1):
    """windscreen edge and side window edge at height share t (0 = foot)"""
    q = D.gh_wall(np.full(len(D.GB3), t)); s, e = q[D.GA0], q[D.GA1]; return Vector((sx * (s[0] - 0.014), s[1], s[2])), Vector((sx * e[0], e[1] - 0.030, e[2]))


def cage(b):
    """tubes in the car's own turquoise, close to the skin; foam where a helmet could reach"""
    R = 0.0195; bvh = body.MASTER['gh'][0]; YH = -0.640
    def skin(p, d):
        loc, n, i, dist = bvh.find_nearest(p); n = n if n.dot(loc - Vector((0, -0.25, 0.95))) > 0 else -n; return loc - n * d
    rz = lambda x, y: fl(D.T_roof(x, y)) - 0.042
    for sx in (-1, 1):
        leg = []
        for t in np.linspace(0.05, 0.90, 9): s, e = pillar_edges(t, sx); leg.append(skin(s.lerp(e, 0.56), 0.011 + 0.0165 + 0.003))
        ht = Vector((sx * 0.505, YH, rz(0.505, YH))); at = Vector((sx * 0.485, 0.185, rz(0.485, 0.185))); p = smooth([(sx * 0.650, 0.740, 0.245), (sx * 0.665, 0.755, 0.740), leg[0] + Vector((-sx * 0.010, -0.012, -0.050))] + leg + [at], 28); b.tube(p, 0.0165, 'cage', segs=10)
        b.tube(smooth([at, (sx * 0.512, -0.23, rz(0.512, -0.23)), ht], 10), R, 'cage', segs=10); tubeuv(b, p[19:], 0.0200, rect=FLOCK, ulen=0.26, segs=12); b.sphere(0.0225, T(at), 'interior', u=12, v=8).pal(IP['black'])
        b.tube(smooth([(sx * 0.650, YH, 0.24), (sx * 0.665, YH, 0.92), (sx * 0.640, YH, 1.14), (sx * 0.592, YH, 1.285), ht, (sx * 0.28, YH, rz(0.28, YH)), (0, YH, rz(0, YH))], 20), R, 'cage', segs=10); tubeuv(b, smooth([at, (sx * 0.27, 0.225, rz(0.27, 0.225)), (0, 0.235, rz(0, 0.235))], 9), 0.0210, rect=FLOCK, ulen=0.26, segs=12)
        b.tube([ht, (sx * 0.505, -1.25, 1.210), (sx * 0.495, -1.780, 0.850)], R, 'cage', segs=10)
        b.tube(smooth([(sx * 0.660, 0.750, 0.700), (sx * 0.655, 0.38, 0.600), (sx * 0.655, -0.12, 0.530), (sx * 0.650, YH, 0.500)], 12), R * 0.95, 'cage', segs=10); b.tube(smooth([(sx * 0.650, 0.740, 0.32), (sx * 0.655, 0.20, 0.45), (sx * 0.655, -0.12, 0.530)], 8), R * 0.9, 'cage', segs=10)
        b.box((0.080, 0.110, 0.008), T((sx * 0.640, YH, SCUT + 0.006)), 'metal_dark'); b.box((0.080, 0.110, 0.008), T((sx * 0.640, 0.740, SCUT + 0.006)), 'metal_dark')
        tubeuv(b, smooth([(sx * 0.180, YH, rz(0.18, YH)), (sx * 0.42, YH, rz(0.42, YH)), ht, (sx * 0.594, YH, 1.277), (sx * 0.634, YH, 1.160)], 12), 0.0275, rect=FLOCK, ulen=0.30, segs=12)
    b.tube([(-0.650, YH - 0.02, 0.880), (0.650, YH - 0.02, 0.880)], R, 'cage', segs=10); b.tube([(-0.505, YH, rz(0.505, YH)), (0.640, YH, 0.44)], R * 0.9, 'cage', segs=10); b.tube([(0.505, YH, rz(0.505, YH)), (-0.640, YH, 0.44)], R * 0.9, 'cage', segs=10)


def cockpit():
    b = MB('interior'); dashboard(b); window_frames(b); doors_inside(b); mirror_inside(b); keep_inside(b, 'cockpit'); b.done(sharp=40); b = MB('interior'); cage(b); keep_inside(b, 'cage'); b.done(sharp=40)


# ------------------------------------------------------------------ wheel, needles, hands
def steering_wheel():
    b = MB('steering_wheel'); M = WHEEL; NODE_MATRIX['steering_wheel'] = M; NODE_MATRIX['hands'] = M
    def R(a):                                                                   # flat at the foot
        q = math.cos(rad(a - 270)); return RIM if q < 0.80 else RIM - (RIM - RIM * 0.80 / q) * fl(sstep(0.80, 0.86, q))
    at = lambda a, r=0.0, z=0.0: Vector(((R(a) + r) * math.cos(rad(a)), (R(a) + r) * math.sin(rad(a)), z))
    tubeuv(b, [M @ at(a) for a in np.linspace(0, 360, 73)[:-1]], RT, rect=FLOCK, ulen=0.36, segs=14, up=COL, closed=True)
    stitch(b, [M @ at(a, -RT * math.cos(0.25), RT * math.sin(0.25)) for a in np.linspace(0, 360, 90)], lambda c: (HUB - c).normalized() * 0.95 + COL * 0.25, step=0.0110, l=0.0085, w=0.0020, h=0.0012, slant=0.75, uv=DOT_I['teal'])
    for s2, c in ((-1, IP['amber']), (1, DOT_I['teal'])): P = [[M @ at(90 + s2 * 2.6 + e * 2.4, (RT + 0.0006) * math.cos(t), (RT + 0.0006) * math.sin(t)) for t in np.linspace(-0.4, math.pi + 0.4, 9)] for e in (-1, 0, 1)]; b.grid(P, 'interior').orient_last(lambda c_: c_ - M @ at(90)).pal(c)        # two marks side by side: straight ahead
    # two level arms and a short one below; a soft square in the middle
    o = [(0.150, 0.014), (0.078, 0.022), (0.052, 0.040), (-0.052, 0.040), (-0.078, 0.022), (-0.150, 0.014), (-0.150, -0.014), (-0.072, -0.028), (-0.040, -0.050), (-0.018, -0.124), (0.018, -0.124), (0.040, -0.050), (0.072, -0.028), (0.150, -0.014)]
    slab(b, M, o[::-1], -0.0165, -0.0110, 'interior', IP['dark'], bevel=0.0012)
    Mk = M @ T(0, 0, -0.0110); slab(b, Mk, rounded(0.124, 0.078, 0.026, 6), -0.002, 0.0140, 'interior', IP['black'], bevel=0.0050, steps=3); F = Mk @ T(0, 0, 0.0140)
    for (x, y, c) in ((-0.044, 0.0150, 'teal'), (0.044, 0.0150, 'orange'), (-0.044, -0.0150, 'white'), (0.044, -0.0150, 'green')):
        b.lathe([(0.0092, -0.0004), (0.0092, 0.0014), (0.0078, 0.0022)], F @ T(x, y, 0), 'metal_dark', segs=16); b.lathe([(0.0070, 0.0006), (0.0068, 0.0048), (0.0054, 0.0060), (0.0004, 0.0062)], F @ T(x, y, 0), 'dash', segs=16).pal(DOT[c])
    disc(b, F, 0.0235, S_BADGE, 0.0006, 30); b.lathe([(0.0247, -0.0002), (0.0247, 0.0014), (0.0233, 0.0014)], F, 'metal_bright', segs=30).pal(MP['gun'])
    for x, y in ((0.133, -0.002), (-0.133, -0.002), (0.0, -0.108)): b.lathe([(0.0075, 0.0), (0.0068, 0.0006), (0.0002, 0.0006)], M @ T(x, y, -0.0110), 'interior', segs=14).pal(IP['black'])
    for k in range(6): a = TAU * k / 6 + 0.52; screw(b, M @ T(0.093 * (1 if math.cos(a) > 0 else -1), 0.012 * (k % 3 - 1), -0.0110), 0.0024)
    b.lathe([(0.034, -0.016), (0.034, -0.030), (0.028, -0.034), (0.026, -0.060)], M, 'interior', segs=20).pal(IP['black'])
    b.done(sharp=40)


def pointer(b, M, r, turn, wide, foot=0.30):
    """slim pointer that runs along the arc: only its outer end is seen, as on a screen"""
    N = M @ RZ(rad(turn)); z = 0.0010
    q = [(r * foot, wide), (r * 0.985, wide * 0.42), (r * 0.985, -wide * 0.42), (r * foot, -wide)]
    b.quad([N @ Vector((x, y, z)) for x, y in q], 'dash').orient_last(lambda c: N.to_3x3() @ Vector((0, 0, 1))).pal(DOT['orange'])
    b.quad([N @ Vector((x, y * 0.36, z + 0.0003)) for x, y in q], 'dash').orient_last(lambda c: N.to_3x3() @ Vector((0, 0, 1))).pal(DOT['white'])


def needles():
    for node, (_, _, _, a0, _) in ARCS.items(): M, r = arc_place(node); NODE_MATRIX[node] = M; b = MB(node); pointer(b, M, r, a0, *((0.0026, 0.885) if node == 'needle_rpm' else (0.0026, 0.40))); b.done(sharp=40)


GLOVES = dict(palm=('interior', HIDE), back=('interior', HIDE), pad=('interior', HIDE), thread=IP['white'], strap=('interior', IP['black']), button='chrome', band=SPAL['red'], sleeve=SPAL['suit'])


def hands():
    """gloves; a quarter to three"""
    b = MB('hands')
    for sx in (1, -1): glove(b, WHEEL, RIM, RT, sx, 14, Vector((DRV_X + sx * 0.250, -0.130, 0.720)), GLOVES)
    b.done(sharp=50)


def person(node, x, driver):
    b = MB(node); hip = Vector((x, -0.185, 0.440)); sh = Vector((x, -0.300, 0.872)); head = Vector((x, -0.218, 1.095)); NODE_MATRIX[node] = T(hip); su = SPAL['suit']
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
        if driver: hand = WHEEL @ Vector((s2 * RIM * math.cos(rad(27)), RIM * math.sin(rad(27)), 0.02)); elbow = Vector((x + s2 * 0.262, -0.045, 0.715))
        else: hand = Vector((x + s2 * 0.10, 0.13, 0.680)); elbow = Vector((x + s2 * 0.250, -0.09, 0.645))
        b.tube([shj, (shj + elbow) / 2 + Vector((s2 * 0.01, 0, 0)), elbow], 0.051, 'suit', segs=10, scale=[1.1, 1.0, 0.9]).pal(su); b.tube([elbow, (elbow + hand) / 2, hand - (hand - elbow).normalized() * 0.05], 0.044, 'suit', segs=10, scale=[1.0, 0.9, 0.78]).pal(su); b.sphere(1.0, T(hand), 'interior', u=10, v=8, scale=(0.040, 0.052, 0.047)).pal(IP['tan'])
        hj = hip + Vector((s2 * 0.092, 0.0, 0.0)); knee = Vector((x + s2 * 0.120, 0.27, 0.520)); foot = Vector((x + s2 * 0.100, 0.700, 0.330)); b.tube([hj, (hj + knee) / 2, knee], 0.076, 'suit', segs=10, scale=[1.1, 1.0, 0.82]).pal(su); b.tube([knee, (knee + foot) / 2, foot], 0.060, 'suit', segs=10, scale=[1.0, 0.88, 0.72]).pal(su); b.box((0.082, 0.10, 0.19), T(foot + Vector((0, 0.03, 0.03))) @ RX(-0.6), 'suit', bevel=0.02).pal(SPAL['black'])
        buckle = hip + Vector((0, 0.11, 0.075)); b.tube([Vector((x + s2 * 0.07, -0.470, 0.950)), sh + Vector((s2 * 0.075, 0.0, 0.085)), sh + Vector((s2 * 0.07, 0.112, -0.03)), (hip + sh) / 2 + Vector((s2 * 0.05, 0.127, 0.03)), buckle], 1.0, 'harness', segs=6, squash=(0.024, 0.004)); b.tube([buckle, hip + Vector((s2 * 0.13, 0.085, 0.04)), hip + Vector((s2 * 0.210, -0.06, -0.06))], 1.0, 'harness', segs=6, squash=(0.024, 0.004))
    b.cyl(0.028, 0.028, 0.02, T(hip + Vector((0, 0.115, 0.075))) @ Z2Y, 'metal_bright', segs=10)
    if not driver: b.box((0.235, 0.012, 0.180), T((x, 0.150, 0.685)) @ RX(-1.0), 'interior').pal(IP['paper'])
    b.done(sharp=50)


FOOT = Vector((0.146, 0.665, CR))


def little_maypole():
    """stands on the shelf; six ribbons hang from its crown. The game lets it lean in corners (its place in space is its foot)"""
    b = MB('wobble_maypole'); M = T(FOOT); NODE_MATRIX['wobble_maypole'] = M
    b.lathe([(0.0230, 0.0), (0.0230, 0.0040), (0.0205, 0.0070), (0.0060, 0.0085)], M, 'interior', segs=22).pal(IP['tan']); b.lathe([(0.0022, 0.006), (0.0019, 0.118)], M, 'interior', segs=8).pal(IP['white'])
    b.tube([M @ Vector((0.0024 * math.cos(a), 0.0024 * math.sin(a), 0.010 + 0.0105 * a / 1.8)) for a in np.linspace(0, 17.5, 56)], 0.0008, 'dash', segs=4).pal(DOT['orange'])
    b.lathe([(0.0002, 0.1330), (0.0034, 0.1320), (0.0050, 0.1280), (0.0034, 0.1240), (0.0022, 0.1225)], M, 'metal_bright', segs=14).pal(MP['gold']); b.tube([M @ Vector((0.0120 * math.cos(a), 0.0120 * math.sin(a), 0.1185)) for a in np.linspace(0, TAU, 25)], 0.0021, 'dash', segs=6, caps=False).pal(DOT['green'])
    for k in range(6):
        a0 = TAU * k / 6; rows = []
        for t in np.linspace(0, 1, 9): r = 0.0125 + 0.0205 * t ** 0.62; z = 0.1175 - 0.094 * t; a = a0 + 0.55 * t; w = 0.0040 / r; rows.append([M @ Vector((r * math.cos(a + e * w), r * math.sin(a + e * w), z)) for e in (-1, 1)])
        for side in (1, -1): b.grid([[p + (p - M @ Vector((0, 0, p.z - FOOT.z))).normalized() * 0.0002 * side for p in r_] for r_ in rows], 'dash').orient_last(lambda c, side=side: (c - M @ Vector((0, 0, c.z - FOOT.z))) * side).pal(DOT['teal' if k % 2 else 'orange'])
    b.done(sharp=50)


def build_all():
    b = liner(); cabin(b); cockpit(); steering_wheel(); needles(); little_maypole(); hands(); person('crew_driver', DRV_X, True); person('crew_codriver', -DRV_X, False)
