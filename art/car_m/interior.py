"""Cabin of the Bogey: a big square black dashboard with a long flat shelf, two round dials under one hood, seats and doors in a loud check, a golf ball on the gear lever
and a small green frog that nods. The cage is a node of its own: without it this is a road car."""
import bpy, bmesh, math, sys, os
import numpy as np
from mathutils import Vector, Matrix
import design as D
import body, layout, badge
from builder import *
from common import cut_iso, sstep, get_mat, decimated
from parts_wheel import emblem

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'cockpit'))
from kit import *

fl = float
DRV_X = 0.345
HUB = Vector((DRV_X, 0.258, 0.902))
TILT = 24
COL = Vector((0, -math.cos(rad(TILT)), math.sin(rad(TILT))))                 # column axis, towards the driver
WU = Vector((0, math.sin(rad(TILT)), math.cos(rad(TILT))))                   # "up" in the plane of the wheel
WHEEL = frame(Vector((1, 0, 0)), WU, COL, HUB)                               # x right, y up, z towards the driver
RIM, RT = 0.1840, 0.0140
NODE_MATRIX = {}
EYE = Vector((0.345, -0.170, 1.120))
SPAL = {'suit': (0.25, 0.75), 'black': (0.625, 0.125), 'white': (0.75, 0.375), 'red': (0.875, 0.125)}      # material `suit`; "red" is the green of the stripe on the helmet
# strips of the picture `interior`, painted by textures.py interior()
VINYL, CHECK, CORD, LINING, HIDE = LEATHER, px(0, 320, 1024, 416, 1), px(0, 416, 1024, 512, 1), SUEDE, TAN
KNIT, GRIP = px(0, 800, 1024, 848, 3), px(0, 848, 1024, 896, 3)
EP = {n: ((i + .5) / 16, 1 - 913 / 1024) for i, n in enumerate(('felt', 'dot', 'frog', 'belly', 'spot', 'eye', 'seam', 'tape', 'ball', 'note', 'gold', 'rubber', 'chalk', 'grey', 'red', 'sill'))}
D_WARN, D_HEAT, D_RADIO, D_DISC, D_GEAR, D_TAPE1, D_TAPE2 = px(0, 640, 512, 704, 1), px(512, 512, 1024, 768, 2), px(256, 384, 512, 512, 1), px(768, 256, 1024, 512, 0), px(0, 384, 256, 640, 0), px(0, 704, 384, 768, 1), px(0, 768, 384, 832, 1)
D_SWITCH = px(256, 512, 512, 576, 1)
UPV = lambda c: Vector((0, 0, 1)); BACK = lambda c: Vector((0, -1, 0.2))


def cloth(b, P, rect, ulen=0.42, want=None, u0=0.0):
    """patterned cloth from a narrow strip: the rows are laid again at one strip height each and the pattern is folded back and forth there. P: rows of points; the pattern climbs from row to row"""
    A = np.array([[tuple(p) for p in r] for r in P], float); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(A, axis=0), axis=2).mean(axis=1))]); h = (rect[3] - rect[1]) * ulen; n = max(1, int(round(L[-1] / h))); s = np.linspace(0, L[-1], n + 1)
    Q = np.empty((n + 1,) + A.shape[1:])
    for j in range(A.shape[1]):
        for k in range(3): Q[:, j, k] = np.interp(s, L, A[:, j, k])
    cu = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q, axis=1), axis=2).mean(axis=0))])
    def fn():
        vs = [[b.bm.verts.new(Vector(p)) for p in r] for r in Q]
        for i in range(n):
            for j in range(A.shape[1] - 1):
                f = b.bm.faces.new([vs[i][j], vs[i][j + 1], vs[i + 1][j + 1], vs[i + 1][j]])
                for lp, (a, c) in zip(f.loops, ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))): lp[b.uv].uv = (u0 + cu[c] / ulen, rect[1] if a % 2 == 0 else rect[3])
    b._run(fn, 'interior')
    if want is not None: b.orient_last(want if callable(want) else (lambda c, w=Vector(want): w))
    return b


def tr(R): return [list(q) for q in zip(*R)]
def under_glass(x, y, z, gap=0.014): p, _ = top_pt(x, y, 'gh'); return min(z, p.z - gap) if p is not None else z


def quarter(sx, y, z, off):
    """point on the inside of the body side, `off` metres in from the skin"""
    return (sx * (fl(D.side_x(y)) - fl(D.off_side(z, 0)) - off), y, z)


# ------------------------------------------------------------------ the shell from inside
ZL_ = 1.322                                                                  # above this line the lining is cloth, below it the pillars wear grey plastic


def liner():
    b = MB('interior'); src = body.MASTER['gh_ob'].data; bm = bmesh.new(); bm.from_mesh(src); body.fine_corners(bm, body.FG + body.RG); body.fine_screen(bm, D.GA0, D.gr_front, 0.024, 0.010, True)
    for f, pred in ((body.f_side_glass, lambda c: abs(c.x) > 0.600 and c.z < 1.372 and -1.30 < c.y < 0.80), (body.f_windscreen, lambda c: c.y > 0.08), (body.f_backlight, lambda c: c.y < -1.48)):
        g = lambda co, f=f: f(co) - 0.0035
        cut_iso(bm, g, [fa for fa in bm.faces if pred(fa.calc_center_median())]); bmesh.ops.delete(bm, geom=[fa for fa in bm.faces if pred(fa.calc_center_median()) and g(fa.calc_center_median()) < 0], context='FACES')
    bm.normal_update(); TH = 0.011; orig = {v: v.co.copy() for v in bm.verts}; nrm = {v: v.normal.copy() for v in bm.verts}; bl = []
    for e in bm.edges:
        if e.is_boundary and min(e.verts[0].co.z, e.verts[1].co.z) > 0.915: l = e.link_loops[0]; bl.append((l.vert, l.link_loop_next.vert))
    for v in bm.verts: v.co = v.co - nrm[v] * (TH + 0.010 * fl(sstep(-0.08, 0.08, -orig[v].y)))
    for a, c in bl: va = bm.verts.new(orig[a] - nrm[a] * 0.003); vc = bm.verts.new(orig[c] - nrm[c] * 0.003); bm.faces.new([c, a, va, vc])
    for fa in bm.faces: fa.normal_flip()
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); me = bpy.data.meshes.new('tmp'); bm.to_mesh(me); bm.free(); me = decimated(me, 0.30); bm = bmesh.new(); bm.from_mesh(me); cut_iso(bm, lambda c: c.z - ZL_, bm.faces[:]); bm.to_mesh(me); bm.free(); b.bm.from_mesh(me); b.adopt(); ri = b.mi('interior')
    for f in b.last:                                                          # light grey headliner; the pillars in dark grey plastic
        c0 = f.calc_center_median(); f.smooth = True; roof = c0.z > ZL_; f.material_index = ri
        for lp in f.loops: c = lp.vert.co; lp[b.uv].uv = (c.y / 1.92, LINING[1] + (LINING[3] - LINING[1]) * abs((c.x / 0.30 + 9.5) % 2 - 1)) if roof else EP['sill']
    bm = bmesh.new(); bm.from_mesh(body.MASTER['low_ob'].data); bm.normal_update()                                                          # lower side walls
    bmesh.ops.delete(bm, geom=[fa for fa in bm.faces if not (-1.80 < fa.calc_center_median().y < 0.90) or fa.normal.z > 0.55 or fa.calc_center_median().z < 0.235 or body.arch_f(fa.calc_center_median()) < 0.14 and abs(fa.calc_center_median().x) > 0.5], context='FACES')
    bm.normal_update()
    for v in bm.verts: v.co = v.co - v.normal * 0.028
    for fa in bm.faces: fa.normal_flip()
    me = bpy.data.meshes.new('tmp2'); bm.to_mesh(me); bm.free(); me = decimated(me, 0.12); b.bm.from_mesh(me); b.adopt(); i2 = b.mi('interior')
    for f in b.last: f.material_index = i2; f.smooth = True
    b.pal(IP['dark']); return b


SCUT = 0.238                                                                  # floor


def seat(b, x):
    """sports seat: check in the middle, thick black sides, white piping, open headrest on two chrome posts"""
    look = lambda c: Vector((0, 0.35, 1.10)) - Vector((0, c.y, c.z)); K = [(0.080, 0.388, 0.222, 0.0), (0.055, 0.432, 0.232, 0.018), (-0.05, 0.436, 0.238, 0.034), (-0.22, 0.408, 0.238, 0.040), (-0.345, 0.390, 0.230, 0.036), (-0.402, 0.420, 0.228, 0.038), (-0.436, 0.52, 0.232, 0.046), (-0.480, 0.68, 0.238, 0.052), (-0.524, 0.83, 0.226, 0.044), (-0.552, 0.930, 0.190, 0.022), (-0.564, 0.960, 0.160, 0.0)]
    q = smooth(K, 19); n = len(q); F = []
    for i in range(n): d = q[min(i + 1, n - 1)] - q[max(i - 1, 0)]; L = math.hypot(d[0], d[1]); F.append((Vector((x, q[i][0], q[i][1])), Vector((0, d[1] / L, -d[0] / L)), q[i][2], q[i][3]))
    at = lambda f, s, o: f[0] + Vector((f[2] * s, 0, 0)) + f[1] * o
    cloth(b, [[at(f, s, f[3] * (0.12 + 0.55 * abs(s / .60) ** 2.0)) for s in np.linspace(-.60, .60, 9)] for f in F], CHECK, 0.46, look)
    for sx in (-1, 1):
        R = [[at(f, sx * s, f[3] * o) for s, o in ((.60, .67), (.68, 1.10), (.80, 1.42), (.91, 1.30), (.985, .8), (1.0, -.1))] + [at(f, sx * .985, -.034), at(f, sx * .90, -.056)] for f in F]; cen = [(r_[0] + r_[7]) / 2 - f[1] * 0.02 for r_, f in zip(R, F)]
        sheet(b, tr(R), rect=VINYL, ulen=.50, want=lambda c, cen=cen: c - min(cen, key=lambda e: (e - c).length_squared)); b.tube([r_[0] + f[1] * .0010 for r_, f in zip(R, F)], .0032, 'interior', segs=5).pal(EP['seam'])
    b.grid([[at(f, s, o) for s, o in ((-.90, -.056), (-.4, -.066), (.4, -.066), (.90, -.056))] for f in F], 'interior').orient_last(lambda c: -look(c)).pal(IP['black'])
    for e, w in ((0, Vector((0, 1, 0.1))), (n - 1, Vector((0, 0, 1)))): f = F[e]; b.grid([[at(f, s, f[3] * 1.0) for s in np.linspace(-.97, .97, 7)], [at(f, s, -.056) for s in np.linspace(-.90, .90, 7)]], 'interior').orient_last(lambda c, w=w: w).pal(IP['black'])
    for sx in (-1, 1): b.tube([(x + sx * 0.060, -0.566, 0.93), (x + sx * 0.060, -0.584, 1.040)], 0.0060, 'metal_bright', segs=8).pal(MP['chrome'])
    H = Vector((x, -0.588, 1.085)); o = rounded(0.262, 0.128, 0.030, 5); Mh = T(H) @ frame(Vector((1, 0, 0)), Vector((0, 0.13, 1)).normalized(), Vector((0, 1, -0.13)).normalized(), (0, 0, 0))
    def ring(k, z): return [Mh @ Vector((px_ * k, py_ * k, z)) for px_, py_ in o + o[:1]]
    sheet(b, [ring(0.90, -0.050), ring(0.985, -0.036), ring(1.0, -0.010), ring(0.985, 0.014), ring(0.90, 0.030)], rect=VINYL, ulen=0.5, want=lambda c: c - H); cloth(b, [[Mh @ Vector((u * 0.1178, v * 0.0575, 0.0305 + 0.0070 * (1 - u * u) * (1 - v * v))) for u in np.linspace(-1, 1, 7)] for v in (-1, 0, 1)], CHECK, 0.46, lambda c: Vector((0, 1, 0))); b.quad(ring(0.90, -0.050)[:-1], 'interior').orient_last(lambda c: Vector((0, -1, 0))).pal(IP['black'])
    for s2 in (-1, 1): b.box((0.028, 0.42, 0.045), T((x + s2 * 0.170, -0.18, SCUT + 0.030)), 'metal_dark'); b.tube([(x + s2 * 0.170, 0.0, SCUT + 0.05), (x + s2 * 0.186, -0.02, 0.37)], 0.010, 'metal_dark', segs=6); b.tube([(x + s2 * 0.170, -0.34, SCUT + 0.05), (x + s2 * 0.186, -0.34, 0.36)], 0.010, 'metal_dark', segs=6)


def golf_ball(b, c, R, up):
    """a real one: white, with seventy-two dimples, drilled for the lever"""
    M = T(c) @ align_z(up); n = 72; P = [Vector((math.sqrt(1 - z * z) * math.cos(2.399963 * k), math.sqrt(1 - z * z) * math.sin(2.399963 * k), z)) for k in range(n) for z in (1 - 2 * (k + .5) / n,)]; ca = math.cos(0.172)
    b._run(lambda: bmesh.ops.create_icosphere(b.bm, subdivisions=4, radius=1.0), 'interior')
    for v in set(v for f in b.last for v in f.verts):
        d = v.co.normalized(); g = max(d.dot(p) for p in P); t = max(0.0, (g - ca) / (1 - ca)); v.co = M @ (d * (R - 0.0013 * min(1.0, t * 2.2) ** 0.8))
    b.orient_last(lambda q: q - c).pal(EP['ball']); return b


def cabin(b):
    zf = lambda x, y: SCUT + (0.085 if abs(x) < 0.1 else 0.0); xs = [-0.755, -0.47, -0.14, -0.09, 0.09, 0.14, 0.47, 0.755]
    b.grid([[(x, y, zf(x, y)) for x in xs] for y in (-0.82, -0.4, 0.2, 0.86)], 'interior').orient_last(UPV).pal(IP['dark']); b.grid([[(x, y, zf(x, y)) for x in (-0.47, -0.14, -0.09, 0.09, 0.14, 0.47)] for y in (-1.79, -0.82)], 'interior').orient_last(UPV).pal(IP['dark'])
    b.grid([[(x, 0.845 + 0.02 * (z > 0.6), z) for x in (-0.765, 0, 0.765)] for z in (SCUT, 0.6, 0.88)], 'interior').orient_last(lambda q: Vector((0, -1, 0))).pal(IP['dark']); b.grid([[(x, -1.800 + 0.02 * (z > 0.8), z) for x in (-0.70, 0, 0.70)] for z in (SCUT, 0.6, 0.925)], 'interior').orient_last(lambda q: Vector((0, 1, 0))).pal(IP['dark'])
    for x in (-DRV_X, DRV_X): P = [[(x + u * 0.190, 0.02 + 0.60 * v, SCUT + 0.006 + 0.10 * max(0, v - 0.75) ** 1.2) for u in (-1, -.5, 0, .5, 1)] for v in np.linspace(0, 1, 7)]; b.grid(P, 'interior').orient_last(UPV).pal(EP['rubber'])       # rubber mats
    # back seat in the same check, black edges
    YB = -1.030; b.box((0.90, 0.46, 0.14), T((0, YB, 0.395)), 'interior', bevel=0.035).planar(VINYL, 'z'); b.box((0.90, 0.12, 0.46), T((0, YB - 0.265, 0.640)) @ RX(0.18), 'interior', bevel=0.035).planar(VINYL, 'x')
    prof = [(-0.806, 0.400), (-0.840, 0.4685), (-0.950, 0.4695), (-1.120, 0.4640), (-1.196, 0.478), (-1.2230, 0.560), (-1.2560, 0.730), (-1.2740, 0.832)]; rows = [r_ for r_ in smooth([(a, c, 0) for a, c in prof], 18)]
    for x0, x1 in ((-0.368, -0.035), (0.035, 0.368)): cloth(b, [[(x, y + 0.004 * (1 - ((2 * (x - x0) / (x1 - x0)) - 1) ** 2), z + 0.004) for x in np.linspace(x0, x1, 7)] for y, z, _ in rows], CHECK, 0.46, lambda c: Vector((0, 0.6, 1)))
    for sx in (-1, 1):                                                       # wheel boxes and side panels: black, with a field of check
        b.box((0.10, 0.88, 0.47), T((sx * 0.428, -1.250, 0.475)), 'interior', bevel=0.03).planar(VINYL, 'x'); b.box((0.345, 0.88, 0.036), T((sx * 0.560, -1.250, 0.728)), 'interior', bevel=0.012).planar(VINYL, 'z'); V = lambda c, sx=sx: Vector((-sx, 0, 0))
        sheet(b, [[quarter(sx, y, z, 0.044) for y in (-0.480, -0.640, -0.815)] for z in (0.30, 0.52, 0.745)], rect=VINYL, ulen=0.42, want=V); ys = (-0.480, -0.80, -1.15, -1.50, -1.74); sheet(b, [[quarter(sx, y, z, 0.044) for y in ys] for z in (0.742, 0.82, 0.885)] + [[(sx * (fl(D.gb_side(y)) - 0.026), y, body.ZB(y) + 0.004) for y in ys]], rect=VINYL, ulen=0.42, want=V)
        cloth(b, [[(lambda q: (q[0] - sx * 0.004, q[1], q[2]))(quarter(sx, y, z, 0.044)) for y in np.linspace(-0.520, -1.120, 7)] for z in (0.765, 0.875)], CHECK, 0.46, V)
    P = []                                                                    # parcel shelf up to the rear window, with two loudspeakers
    for y, z in ((-1.310, 0.880), (-1.325, 0.900), (-1.345, 0.9035), (-1.55, 0.9100), (-1.755, 0.9150)): xw = fl(D.gb_side(y)) - 0.034; P.append([(x, y, z) for x in np.linspace(-xw, xw, 9)])
    sheet(b, P, rect=VINYL, ulen=0.42, want=lambda c: Vector((0, 0.3, 1)))
    for sx in (-1, 1): b.lathe([(0.0900, 0.0), (0.0885, 0.0060), (0.0790, 0.0085), (0.0760, 0.0050), (0.0100, 0.0030), (0.0005, 0.0060)], T((sx * 0.420, -1.555, 0.9110)), 'interior', segs=26).pal(IP['black']); [b.lathe([(r + 0.0022, 0.0060), (r, 0.0085), (r - 0.0022, 0.0060)], T((sx * 0.420, -1.555, 0.9110)), 'interior', segs=26).pal(EP['grey']) for r in (0.060, 0.044, 0.028)]
    P = []                                                                    # sill along the foot of the rear window
    for x in np.linspace(-0.690, 0.690, 17): yb = fl(D.gb_rear(x)); zb = fl(D.T_low(x, yb)) - 0.012; P.append([(x, yb + dy, zb + dz) for dy, dz in ((0.030, 0.030), (0.046, 0.032), (0.064, 0.022), (0.072, 0.004), (0.074, -0.050))])
    b.grid(tr(P), 'interior').orient_last(lambda c: Vector((0, 1, 1.0))).pal(IP['black'])
    # tunnel: gear lever with the golf ball, handbrake
    b.box((0.20, 0.64, 0.014), T((0, 0.10, 0.326)), 'interior', bevel=0.005).planar(VINYL, 'z'); g0 = Vector((0.024, 0.225, 0.336)); lev = smooth([g0, g0 + Vector((0.0, 0.010, 0.13)), g0 + Vector((0.008, -0.030, 0.25)), g0 + Vector((0.016, -0.085, 0.340))], 14); b.tube(lev, 0.0064, 'metal_bright', segs=9).pal(MP['chrome'])
    P = []                                                                    # square gaiter, folded
    for z, w in ((0.0, 0.062), (0.012, 0.062), (0.020, 0.050), (0.032, 0.053), (0.041, 0.040), (0.053, 0.043), (0.062, 0.030), (0.074, 0.032), (0.084, 0.020), (0.100, 0.011)): P.append([g0 + Vector((x * w, y * w + 0.06 * z, z - 0.004)) for x, y in ((lambda o: o + o[:1])(rounded(2, 2, 0.5, 3)))])
    sheet(b, P, rect=VINYL, ulen=0.30, want=lambda c: Vector((c.x - g0.x, c.y - g0.y, 0.02)))
    up = (Vector(lev[-1]) - Vector(lev[-2])).normalized(); golf_ball(b, Vector(lev[-1]) + up * 0.0190, 0.0228, up); b.lathe([(0.0098, -0.006), (0.0098, 0.0010), (0.0064, 0.0030)], T(lev[-1]) @ align_z(up), 'metal_bright', segs=14).pal(MP['silver'])
    plate(b, T((0.024, 0.128, 0.3345)), 0.046, 0.046, D_GEAR)                   # the pattern of the gears lies before it, engraved
    h0 = Vector((-0.040, -0.215, 0.335)); d = Vector((0.0, 0.93, 0.36)).normalized(); b.tube([h0, h0 + d * 0.15, h0 + d * 0.19], 0.0095, 'metal_dark', segs=9); b.tube([h0 + d * 0.16, h0 + d * 0.17, h0 + d * 0.285, h0 + d * 0.300], 0.0165, 'interior', segs=12, scale=[0.7, 1, 1, 0.75]).pal(IP['black']); b.cyl(0.0065, 0.0065, 0.016, T(h0 + d * 0.306) @ align_z(d), 'metal_bright', segs=10).pal(MP['chrome']); b.box((0.060, 0.120, 0.030), T(h0 + Vector((0, 0.03, -0.005))), 'interior', bevel=0.008).pal(EP['rubber'])
    for k, px_ in enumerate((0.225, 0.330, 0.455)):                              # pedals
        b.box((0.052 if k < 2 else 0.040, 0.012, 0.060 if k < 2 else 0.100), T((px_, 0.705, 0.360)) @ RX(-0.5), 'interior', bevel=0.004).pal(EP['rubber']); b.tube([(px_, 0.712, 0.37), (px_, 0.840, 0.54)], 0.006, 'metal_dark', segs=6)
    seat(b, DRV_X); seat(b, -DRV_X); b.done(sharp=42)


# ------------------------------------------------------------------ the dashboard: long flat shelf, one hood over two dials, everything square
YF = lambda x: 0.4350 - 0.014 * (abs(x) / 0.75) ** 3                          # face of the shelf in plan
CR = 0.9020                                                                  # height of the shelf
DZ = 0.9380
DIALS = {'needle_rpm': (DRV_X - 0.0760, DZ, 0.0600), 'needle_speed': (DRV_X + 0.0760, DZ, 0.0600)}      # x, z, radius
FT = math.tan(rad(10)); BY = 0.4080                                          # panel of the instruments


def pod(x, z): return facing((x, BY - (DZ - z) * FT, z), 10)
def board(x, z, tilt=8): a = abs(x) / 0.75; slope = -0.014 * 3 / 0.75 * a ** 2 * (1 if x > 0 else -1); return facing((x, YF(x) - 0.006 - (CR - z) * math.tan(rad(tilt)), z), tilt, math.degrees(math.atan(slope)))


def sq_vent(b, M, w, h, bars=4):
    """square air vent: frame, dark hole, flat slats, one upright vane with a knob"""
    o = rounded(w, h, 0.006, 3); R = lambda k, z: [M @ Vector((x - math.copysign(k, x), y - math.copysign(k, y), z)) for x, y in o + o[:1]]; n = M.to_3x3() @ Vector((0, 0, 1)); c0 = M.translation
    b.grid([R(0, -0.004), R(0, 0.0040), R(0.0015, 0.0055), R(0.0060, 0.0055), R(0.0072, 0.0040), R(0.0072, -0.022)], 'interior').orient_last(lambda c: n * 0.6 + (c - c0) * (8 if max(abs((M.inverted() @ c).x) - w / 2, abs((M.inverted() @ c).y) - h / 2) > -0.004 else -8)).pal(IP['black']); plate(b, M, w - 0.012, h - 0.012, DP['black'] * 2, z=-0.020)
    for k in range(bars): y = (h - 0.016) * ((k + 0.5) / bars - 0.5); b.box((w - 0.0145, 0.0016, 0.0130), M @ T(0, y, -0.0045) @ RX(0.32), 'interior').pal(IP['dark'])
    b.box((0.0030, h - 0.016, 0.006), M @ T(0.006, 0, 0.0030), 'interior').pal(IP['black']); b.box((0.0100, 0.0065, 0.0060), M @ T(0.006, -0.002, 0.0068), 'interior', bevel=0.0018).pal(EP['grey'])


def rocker(b, M, u0, lit=False):
    """square switch; u0: which of the four pictures"""
    b.box((0.0285, 0.0225, 0.010), M @ T(0, 0, 0.0025) @ RX(0.10 if not lit else -0.10), 'interior', bevel=0.0022).pal(IP['black']); w = (D_SWITCH[2] - D_SWITCH[0]) / 4; plate(b, M @ T(0, 0, 0.0080) @ RX(0.10 if not lit else -0.10), 0.0185, 0.0185, (D_SWITCH[0] + w * u0 + 0.001, D_SWITCH[1], D_SWITCH[0] + w * (u0 + 1) - 0.001, D_SWITCH[3]))


def knob(b, M, r, turn, uv=None):
    """round control with a white mark"""
    b.lathe([(r * 1.12, 0.0), (r * 1.12, 0.0025), (r, 0.0045), (r * 0.94, 0.0150), (r * 0.82, 0.0172), (0.0004, 0.0176)], M, 'interior', segs=26).pal(uv or IP['black']); b.box((0.0024, r * 0.62, 0.0012), M @ RZ(turn) @ T(0, r * 0.52, 0.0176), 'interior').pal(IP['white'])


def dashboard(b):
    xs = np.concatenate([np.linspace(-0.750, -0.30, 9), np.linspace(-0.25, 0.58, 16), np.linspace(0.63, 0.750, 5)]); far, roll, face_, belly = [], [], [], []
    for x in xs:
        yg = max(fl(D.gb_front(min(abs(x), 0.76))) - 0.022, YF(x) + 0.05); zg = min(fl(D.T_low(x, yg)) - 0.004, CR - 0.004); y0 = YF(x)
        far.append([(x, yg, zg), (x, yg - 0.02, under_glass(x, yg - 0.02, CR - 0.003)), (x, (yg + y0) / 2, under_glass(x, (yg + y0) / 2, CR - 0.001)), (x, y0 + 0.022, CR)])
        roll.append([(x, y0 + 0.022, CR), (x, y0 + 0.004, CR + 0.0005), (x, y0 - 0.0045, CR - 0.0020), (x, y0 - 0.0085, CR - 0.0075), (x, y0 - 0.0090, CR - 0.0290), (x, y0 - 0.0060, CR - 0.0330), (x, y0 - 0.0005, CR - 0.0340)])       # square edge
        z0 = CR - 0.0340; f0 = y0 - 0.0005; face_.append([(x, f0, z0), (x, f0 - 0.0010, z0 - 0.045), (x, f0 - 0.0035, 0.742)]); belly.append([(x, f0 - 0.0035, 0.742), (x, f0 - 0.0045, 0.734), (x, f0 + 0.002, 0.726), (x, f0 + 0.075, 0.716), (x, f0 + 0.12, 0.60)])
    sheet(b, tr(far), rect=VINYL, ulen=0.42, want=lambda c: Vector((0, -0.4, 1))); sheet(b, tr(roll), rect=VINYL, ulen=0.42, want=lambda c: Vector((0, -0.7, 1)) if c.z > CR - 0.010 else Vector((0, -1, -0.2))); sheet(b, tr(face_), rect=VINYL, ulen=0.42, want=BACK); sheet(b, tr(belly), rect=VINYL, ulen=0.42, want=lambda c: Vector((0, -1, -0.6)))
    # ---- the hood in front of the driver
    a, z0, z1, rc = 0.1640, 0.8720, 1.0180, 0.013; yq = BY - 0.006; o = [(-a, z0), (-a, z1 - rc)] + [(-a + rc - rc * math.cos(q), z1 - rc + rc * math.sin(q)) for q in np.linspace(0, math.pi / 2, 4)[1:]] + [(a - rc + rc * math.sin(q), z1 - rc + rc * math.cos(q)) for q in np.linspace(0, math.pi / 2, 4)] + [(a, z0)]; cz = 0.945; P = []
    for y, d in ((yq, 0.0085), (yq - 0.018, 0.0075), (yq - 0.0235, 0.0040), (yq - 0.0245, 0.0), (yq - 0.0230, -0.0028), (yq - 0.0160, -0.0040), (yq + 0.045, -0.0040), (0.530, -0.002)):
        row = []
        for x, z in o: L_ = math.hypot(x, z - cz) or 1; top = z > z0 + 0.001; row.append((DRV_X + x - x / a * d, y - (0.014 * (z - z0) / (z1 - z0) if y < 0.42 else 0.0), under_glass(DRV_X + x, y, z - (d if top else 0) * (1 if z > z1 - rc - 1e-6 else 0.0), 0.010)))
        P.append(row)
    mid = Vector((DRV_X, 0, cz)); inn = lambda c: Vector((mid.x - c.x, 0, mid.z - c.z)); outw = lambda c: Vector((c.x - mid.x, 0, c.z - mid.z + 0.02))
    sheet(b, P[:3], rect=VINYL, ulen=0.42, want=inn); sheet(b, P[2:6], rect=VINYL, ulen=0.42, want=lambda c: Vector((0, -1, 0)) + outw(c)); sheet(b, P[5:], rect=VINYL, ulen=0.42, want=outw); b.grid([[p for p in P[7]], [(p[0], p[1] + 0.001, CR - 0.02) for p in P[7]]], 'interior').orient_last(lambda c: Vector((0, 1, 0))).pal(IP['dark'])
    M = pod(DRV_X, DZ); slab(b, M, rounded(2 * a - 0.015, 0.132, 0.007, 3), -0.020, 0.0, 'interior', None, bevel=0.001, rect=VINYL, ulen=0.42)
    for node, rect in (('needle_rpm', D_TACH), ('needle_speed', D_SPEED)): x, z, r_ = DIALS[node]; dial(b, pod(x, z), r_, rect, ring='silver', segs=48, depth=0.008, k=1.045)
    for k in (0, 1): b.lathe([(0.0042, 0), (0.0042, 0.010), (0.0034, 0.0115), (0.0003, 0.0118)], M @ T(0, 0.050 - 0.100 * k, 0), 'interior', segs=12).pal(IP['black'])
    M = facing((DRV_X, YF(DRV_X) - 0.0135, 0.8520), 8); slab(b, M, rounded(0.236, 0.0290, 0.004), -0.008, 0.0030, 'interior', IP['black'], bevel=0.0015); plate(b, M @ T(0, 0, 0.0034), 0.224, 0.0240, (D_WARN[0], D_WARN[1] + 0.003, D_WARN[2], D_WARN[3] - 0.003))            # strip of warning lamps
    # ---- middle: two square vents, wireless, three round knobs
    for x in (-0.048, 0.076): sq_vent(b, board(x, 0.8310) @ T(0, 0, 0.002), 0.108, 0.0560)
    M = facing((0.014, YF(0) - 0.0200, 0.7480), 5); slab(b, M, rounded(0.246, 0.098, 0.006), -0.100, -0.001, 'interior', None, bevel=0.003, rect=VINYL, ulen=0.42); plate(b, M @ T(-0.018, 0.0215, 0.0), 0.176, 0.0440, D_RADIO)
    for x, r_ in ((-0.1130, 0.0085), (0.0800, 0.0085)): b.lathe([(r_, 0.0), (r_, 0.010), (r_ * 0.85, 0.0120), (0.0004, 0.0124)], M @ T(x + 0.0005, 0.0215, 0.0), 'metal_bright', segs=20).pal(MP['silver'])
    for k, (x, t) in enumerate(((-0.078, 0.9), (0.000, -0.4), (0.078, 2.2))): H = M @ T(x, -0.0240, 0.0); w = (D_HEAT[2] - D_HEAT[0]) / 3; plate(b, H, 0.0480, 0.0420, (D_HEAT[0] + w * k + 0.001, D_HEAT[1], D_HEAT[0] + w * (k + 1) - 0.001, D_HEAT[3]), z=0.0002); knob(b, H, 0.0125, t)
    # ---- right of the wheel: four square switches, a vent; left end: glove box with its plate, a vent
    for k, (x, z) in enumerate(((0.555, 0.8420), (0.5880, 0.8420), (0.555, 0.8160), (0.5880, 0.8160))): rocker(b, board(x, z), k, k == 1)
    for x in (-0.672, 0.672): sq_vent(b, board(x, 0.8310) @ T(0, 0, 0.002), 0.100, 0.0560)
    M = board(-0.375, 0.8130); slab(b, M, rounded(0.440, 0.098, 0.007), -0.004, 0.0032, 'interior', None, bevel=0.0024, rect=VINYL, ulen=0.42); b.box((0.060, 0.013, 0.008), M @ T(0, 0.034, 0.0058), 'interior', bevel=0.003).pal(IP['black']); plate(b, M @ T(0.125, -0.022, 0.0034), 0.120, 0.040, D_PLATE2); plate(b, M @ T(-0.090, -0.026, 0.0034) @ RZ(0.025), 0.150, 0.0250, D_TAPE1)
    # column, stalks, ignition with a key ring of the same green as the car
    b.box((0.070, 0.150, 0.060), WHEEL @ T(0, -0.006, -0.100) @ RX(math.pi / 2), 'interior', bevel=0.012).planar(VINYL, 'x')
    for sx in (-1, 1): p = [Vector((sx * 0.028, 0.0, -0.062)), Vector((sx * 0.080, 0.008, -0.058)), Vector((sx * 0.134, 0.014, -0.048))]; b.tube([WHEEL @ q for q in p], 1.0, 'interior', segs=8, squash=(0.0048, 0.0070), scale=[0.8, 1, 1.25]).pal(IP['black'])
    key = WHEEL @ Vector((0.046, -0.030, -0.088)); b.cyl(0.0095, 0.0095, 0.022, T(key) @ Z2X, 'metal_dark', segs=12); b.box((0.016, 0.003, 0.018), T(key + Vector((0.020, 0, 0))), 'metal_bright', bevel=0.001).pal(MP['silver']); b.tube(smooth([key + Vector((0.026, 0, -0.006)), key + Vector((0.030, -0.004, -0.030)), key + Vector((0.029, -0.004, -0.050))], 6), 0.0012, 'metal_bright', segs=4).pal(MP['chrome']); disc(b, facing(key + Vector((0.029, -0.006, -0.066)), 0), 0.0145, D_EMBLEM, 0.0, 24); disc(b, facing(key + Vector((0.029, -0.0055, -0.066)), 0) @ RY(math.pi), 0.0145, DP['green'] * 2, 0.0002, 24)
    # disc in the corner of the windscreen
    x, y = -0.560, 0.565; p, n = top_pt(x, y, 'gh'); Z = -n; X = Vector((1, 0, 0)); X = (X - Z * X.dot(Z)).normalized(); M = frame(X, Z.cross(X), Z, p + Z * 0.0060); disc(b, M, 0.0370, D_DISC, 0.0, 28); disc(b, M @ RY(math.pi), 0.0370, DP['cream'] * 2, 0.0004, 28)
    M = facing((-0.200, 0.472, CR + 0.0128), 30, 38); b.box((0.158, 0.0315, 0.0040), M @ T(0, 0, -0.0024), 'interior', bevel=0.0010).pal(IP['black']); plate(b, M, 0.150, 0.0250, D_TAPE2)          # a small sign beside the frog
    frog(b)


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


def frog(b):
    """a small green frog on a black foot. It nods. It has heard every pace note there is"""
    base = Vector((-0.330, 0.505, under_glass(-0.33, 0.505, CR) + 0.0010)); M = T(base) @ RZ(rad(-150)) @ Matrix.Scale(1.15, 4)              # +y is where it looks: at the driver
    b.lathe([(0.0360, 0.0), (0.0360, 0.0040), (0.0335, 0.0060), (0.0005, 0.0062)], M, 'interior', segs=28).pal(IP['black']); lift = M @ T(0, 0, 0.005)
    B_ = [ell((0, -0.010, 0.0215), (0.0205, 0.0245, 0.0165), RX(0.45)), ell((0, 0.006, 0.0245), (0.0150, 0.0120, 0.0140))]
    for sx in (-1, 1):
        B_ += [ell((sx * 0.0195, -0.0100, 0.0125), (0.0082, 0.0165, 0.0105), RX(0.25) @ RZ(sx * -0.25)), ell((sx * 0.0225, 0.0045, 0.0040), (0.0062, 0.0135, 0.0034), RZ(sx * -0.35))]                # folded hind legs and their long feet
        B_ += [ell((sx * 0.0125, 0.0135, 0.0135), (0.0044, 0.0048, 0.0125), RX(-0.20)), ell((sx * 0.0145, 0.0205, 0.0034), (0.0058, 0.0070, 0.0026), RZ(sx * -0.4))]                                       # front legs, small hands
    add_mesh(b, tmp_solid(B_, 0.0015, 1500), lift, lambda c: EP['belly'] if c.y > 0.0105 and abs(c.x) < 0.0090 and c.z > 0.008 else EP['frog'])
    for x, y, z, r in ((0.007, -0.022, 0.0335, 0.0028), (-0.009, -0.017, 0.0350, 0.0024), (0.000, -0.030, 0.0265, 0.0026), (-0.014, -0.025, 0.0260, 0.0022), (0.0145, -0.012, 0.0325, 0.0021)): b.sphere(1.0, lift @ T(x, y, z), 'interior', u=8, v=6, scale=(r, r, r * 0.55)).pal(EP['spot'])
    b.lathe([(0.0060, -0.004), (0.0052, 0.002), (0.0060, 0.0065)], lift @ T(0, 0.0075, 0.0385), 'metal_bright', segs=12).pal(MP['chrome'])                                                                    # the spring under its chin
    N = lift @ T(0, 0.0090, 0.0445) @ RX(rad(-7)) @ RY(rad(-6)); H = [ell((0, 0.002, 0.0070), (0.0215, 0.0195, 0.0115)), ell((0, 0.0095, 0.0040), (0.0185, 0.0150, 0.0080))]
    for sx in (-1, 1): H.append(ell((sx * 0.0125, 0.0010, 0.0165), (0.0078, 0.0080, 0.0076)))
    add_mesh(b, tmp_solid(H, 0.0013, 1100, 3), N, lambda c: EP['belly'] if c.z < 0.0030 and c.y > -0.004 else EP['frog'])
    for sx in (-1, 1):
        E = N @ T(sx * 0.0130, 0.0066, 0.0178); b.sphere(0.0052, E, 'interior', u=14, v=9).pal(EP['dot']); b.sphere(1.0, E @ T(sx * 0.0004, 0.0036, 0.0002), 'interior', u=12, v=8, scale=(0.0036, 0.0021, 0.0026)).pal(EP['eye']); b.sphere(0.0007, E @ T(0.0010, 0.0056, 0.0014), 'interior', u=6, v=4).pal(EP['dot'])
        b.sphere(0.0008, N @ T(sx * 0.0030, 0.0236, 0.0085), 'interior', u=6, v=4).pal(EP['eye'])
    q = [N @ Vector((0.0205 * math.sin(t), 0.0022 + 0.0232 * math.cos(t), 0.0042 + 0.0050 * abs(math.sin(t)) ** 2.5)) for t in np.linspace(-1.25, 1.25, 17)]; b.tube(q, 0.0007, 'interior', segs=5).pal(EP['eye'])                          # a wide, contented mouth


def mirror_inside(b):
    M = facing((0.080, 0.275, 1.2620), -4.0, 20); w, h = 0.186, 0.052; o = rounded(w, h, 0.0090, 5); slab(b, M @ RY(math.pi), o, -0.002, 0.020, 'interior', IP['black'], bevel=0.009, steps=3); b.tube([M @ Vector((x, y, 0.0022)) for x, y in o + o[:1]], 0.0022, 'trim', segs=6, caps=False); q = rounded(w - 0.004, h - 0.004, 0.0078, 5); n = M.to_3x3() @ Vector((0, 0, 1))
    b.grid([[M @ Vector((x * f, y * f, 0.0024 + 0.0022 * (1 - (x * f / w * 2) ** 2) * (1 - (y * f / h * 2) ** 2))) for x, y in q + q[:1]] for f in (1, 0.75, 0.5, 0.25, 0.001)], 'mirror'); b.orient_last(lambda c: n); top = M @ Vector((0, 0.012, -0.018)); p, n2 = top_pt(0.060, 0.190, 'gh'); foot = p - n2 * 0.012; b.sphere(0.0090, T(top), 'interior', u=12, v=8).pal(IP['black']); b.tube(smooth([top, top.lerp(foot, 0.5) + Vector((0, 0.010, 0)), foot], 8), 0.0048, 'interior', segs=8).pal(IP['black']); b.lathe([(0.018, 0.0), (0.018, 0.003), (0.012, 0.006), (0.0004, 0.0065)], T(foot) @ align_z(-n2), 'interior', segs=16).pal(IP['black'])
    # the two dancers on a short cord, left of the mirror and clear of the road ahead
    a = top + Vector((-0.012, 0.0, -0.004)); e = a + Vector((-0.010, 0.004, -0.074)); b.tube([a, a.lerp(e, 0.5) + Vector((0.001, 0, 0)), e], 0.0010, 'interior', segs=5).pal(EP['red']); Mb = facing(e + Vector((0, 0, -0.0330)), 0, 14); emblem(b, Mb, 0.0340, lift=0.0, segs=6)
    for s in (-1, 1): b.tube([e, Mb @ Vector((s * 0.735 * 0.0340, 0.420 * 0.0340, 0.0))], 0.0008, 'interior', segs=5).pal(EP['red'])                 # the string goes to the two raised hands


def doors_inside(b):
    """door cards: black, a broad field of the check, arm rest, window winder, a pocket"""
    for sx in (-1, 1):
        nx = Vector((-sx, 0, 0)); V = lambda c, nx=nx: nx; yR = [0.690, 0.52, 0.35, 0.18, 0.0, -0.17, -0.34, -0.455]; rail = []
        for y in yR: xg = fl(D.gb_side(y)); z0 = body.ZB(y) + 0.004; rail.append([(sx * (xg + dx), y, z0 + dz) for dx, dz in ((-0.002, -0.004), (-0.012, 0.002), (-0.030, 0.002), (-0.038, -0.003), (-0.041, -0.012), (-0.041, -0.040))])
        sheet(b, tr(rail), rect=VINYL, ulen=0.42, want=lambda c, sx=sx: Vector((-sx, 0, 1.2))); at = lambda y, z, o=0.0: tuple(Vector((sx * (fl(D.gb_side(y)) - 0.041), y, body.ZB(y) - 0.036)) + nx * o) if z > 0.86 else tuple(Vector(quarter(sx, y, z, 0.052)) + nx * o)
        sheet(b, [[at(y, z) for y in yR] for z in (0.90, 0.840, 0.70, 0.52, 0.400, 0.290)], rect=VINYL, ulen=0.42, want=V)
        ys = np.linspace(0.500, -0.415, 10); zz = (0.838, 0.690, 0.560); cloth(b, [[at(y, z, 0.0050) for y in ys] for z in zz], CHECK, 0.46, V); edge = [at(y, zz[0], 0.0046) for y in ys] + [at(ys[-1], z, 0.0046) for z in zz[1:]] + [at(y, zz[-1], 0.0046) for y in ys[::-1][1:]] + [at(ys[0], z, 0.0046) for z in zz[::-1][1:]]; b.tube(edge, 0.0038, 'interior', segs=6, caps=False).pal(EP['seam'])
        # arm rest with a grip, opener, winder, pocket
        q = [Vector(at(y, z, o)) for y, z, o in ((0.190, 0.640, 0.0), (0.165, 0.652, 0.034), (0.02, 0.664, 0.052), (-0.200, 0.664, 0.054), (-0.330, 0.655, 0.036), (-0.350, 0.644, 0.0))]; tubeuv(b, smooth(q, 14), 0.0230, rect=VINYL, ulen=0.42, segs=12, squash=(1.0, 0.85))
        Hh = Vector(at(0.300, 0.770, 0.006)); b.box((0.008, 0.086, 0.040), T(Hh), 'interior', bevel=0.003).pal(IP['black']); b.box((0.012, 0.056, 0.012), T(Hh + nx * 0.009), 'metal_bright', bevel=0.003).pal(MP['chrome'])
        yw, zw = 0.330, 0.610; H = frame(Vector((0, -sx, 0)), Vector((0, 0, 1)), nx, Vector(at(yw, zw, 0.005))); b.lathe([(0.024, 0.0), (0.024, 0.004), (0.017, 0.012), (0.0004, 0.0145)], H, 'interior', segs=20).pal(IP['black']); a = 0.7 if sx > 0 else 2.3; tip = Vector((0.088 * math.cos(a), 0.088 * math.sin(a), 0.020))
        b.tube([H @ Vector((0, 0, 0.012)), H @ (tip * 0.5 + Vector((0, 0, 0.006))), H @ tip], 1.0, 'interior', segs=8, squash=(0.0085, 0.0040)).pal(IP['black']); b.lathe([(0.0050, 0.0), (0.0105, 0.004), (0.0110, 0.018), (0.0085, 0.024), (0.0003, 0.025)], H @ T(tip), 'interior', segs=14).pal(IP['black'])
        P = [[tuple(Vector(at(y, z, 0.0)) + nx * (o * (1 - 0.6 * abs((y - 0.15) / 0.33) ** 4))) for y in np.linspace(0.480, -0.180, 9)] for z, o in ((0.330, 0.006), (0.345, 0.036), (0.420, 0.044), (0.470, 0.046), (0.474, 0.042), (0.470, 0.036), (0.420, 0.030))]; sheet(b, P, rect=VINYL, ulen=0.42, want=V)


def window_frames(b):
    bvh = body.MASTER['gh'][0]; ray_ = lambda o, d: bvh.ray_cast(Vector(o), Vector(d))[0]
    P = [ray_((x, 3, z), (0, -1, 0)) for x, z in trace_edge(lambda x, z: body.f_windscreen(Vector((x, 0.6, z))), 0.0, 1.13, -24, 204, -0.0085)]; bead(b, bvh, [p for p in P if p is not None], (0, 0.60, 1.13), (0, -0.25, 1.07), IP['black'], w=0.018, flange=0.030, deep=0.0040)
    # the shelf rises to the foot of the windscreen: without this one looks past it into the engine bay
    P = [ray_((x, 3, z), (0, -1, 0)) for x, z in trace_edge(lambda x, z: body.f_windscreen(Vector((x, 0.6, z))), 0.0, 1.13, 198, 342, -0.0085, far=0.05)]; rows = []
    for p in P:
        if p is None: continue
        loc, n, i, dist = bvh.find_nearest(p); n = n if n.dot(loc - Vector((0, -0.25, 1.07))) > 0 else -n; q = loc - n * 0.0100; low = min(CR - 0.0045, q.z - 0.002)
        rows.append([loc - n * 0.0015, q, Vector((q.x * 0.996, q.y - 0.014, q.z + 0.0030)), Vector((q.x * 0.99, q.y - 0.042, max(low, q.z + 0.0020))), Vector((q.x * 0.98, q.y - 0.095, low))])
    sheet(b, tr(rows), rect=VINYL, ulen=0.42, want=lambda c: Vector((0, -0.5, 1)))
    P = [ray_((x, -3, z), (0, 1, 0)) for x, z in trace_edge(lambda x, z: body.f_backlight(Vector((x, -1.7, z))), 0.0, 1.14, -90, 270, -0.0060, tol=0.0010, far=0.12)]; bead(b, bvh, [p for p in P if p is not None], (0, -1.68, 1.14), (0, -0.6, 1.07), IP['black'], w=0.018, flange=0.030, deep=0.0040)
    for sx in (-1, 1):
        for f, c, a0, a1 in ((body._ffg, (0.05, 1.08), -40, 220), (body._frg, (-0.77, 1.12), 0, 360)):
            P = [ray_((sx * 3, y, z), (-sx, 0, 0)) for y, z in trace_edge(f, *c, a0, a1, 0.0005)]; bead(b, bvh, [p for p in P if p is not None], (sx * 0.73, *c), (0, -0.05 if c[0] > -0.5 else -0.5, 1.07), IP['black'], w=0.014, flange=0.018 if c[0] > -0.5 else 0.014, deep=0.0040)


def cage():
    """six points, thin white tube close to the skin; a node of its own"""
    b = MB('cage'); NODE_ORIGIN_['cage'] = Vector((0, -0.66, 0.24)); R = 0.0195; YH = -0.660; rz = lambda x, y: fl(D.T_roof(x, y)) - 0.043; bvh = body.MASTER['gh'][0]
    def skin(p, d): loc, n, i, dist = bvh.find_nearest(p); n = n if n.dot(loc - Vector((0, -0.25, 0.95))) > 0 else -n; return loc - n * d
    for sx in (-1, 1):
        b.box((0.090, 0.110, 0.008), T((sx * 0.655, YH, SCUT + 0.006)), 'metal_dark'); leg = []
        for t in np.linspace(0.05, 0.90, 8): q = D.gh_wall(np.full(len(D.GB3), t)); s, e = q[D.GA0], q[D.GA1]; c = Vector((sx * (s[0] - 0.014), s[1], s[2])).lerp(Vector((sx * e[0], e[1] - 0.035, e[2])), 0.56); leg.append(skin(c, 0.0325))
        ht = Vector((sx * 0.560, YH, rz(0.560, YH) - 0.004)); at = Vector((sx * 0.550, -0.020, rz(0.550, -0.020)))
        Q = smooth([(sx * 0.705, 0.640, SCUT), (sx * 0.722, 0.640, 0.72), leg[0] + Vector((0, -0.012, -0.050))] + leg + [at], 28); b.tube(Q, 0.0175, 'cage', segs=10); b.tube(smooth([at, (sx * 0.566, -0.28, rz(0.566, -0.28)), ht], 10), R, 'cage', segs=10)
        tubeuv(b, [q for q in Q if Vector(q).z > 0.960], 0.0245, rect=VINYL, ulen=0.30, segs=12)                                             # padding beside the heads; a white tube there shines in the dark
        b.tube([ht + Vector((0, -0.01, -0.01)), (sx * 0.560, -1.10, 1.150), (sx * 0.555, -1.560, 0.905)], R * 0.9, 'cage', segs=10); b.box((0.080, 0.080, 0.008), T((sx * 0.555, -1.560, 0.9150)), 'metal_dark')
        b.tube(smooth([(sx * 0.718, 0.640, 0.700), (sx * 0.722, 0.20, 0.600), (sx * 0.718, -0.30, 0.560), (sx * 0.672, YH, 0.545)], 12), 0.0175, 'cage', segs=10)
    b.tube(smooth([(-0.672, YH, SCUT), (-0.672, YH, 0.86), (-0.640, YH, 1.12), (-0.588, YH, 1.285), (-0.480, YH, rz(0.48, YH)), (0, YH, rz(0, YH)), (0.480, YH, rz(0.48, YH)), (0.588, YH, 1.285), (0.640, YH, 1.12), (0.672, YH, 0.86), (0.672, YH, SCUT)], 38), R, 'cage', segs=12); b.tube([(-0.664, YH, 0.915), (0.664, YH, 0.915)], R * 0.9, 'cage', segs=10); b.tube([(-0.655, YH - 0.004, 0.30), (0.560, YH - 0.004, 1.315)], R * 0.9, 'cage', segs=10)
    b.tube(smooth([(x, y, rz(abs(x), y)) for x, y in ((-0.550, -0.020), (-0.28, 0.012), (0, 0.020), (0.28, 0.012), (0.550, -0.020))], 15), R, 'cage', segs=10)
    tubeuv(b, smooth([(0.160, YH, rz(0.16, YH)), (0.47, YH, rz(0.47, YH)), (0.584, YH, 1.292), (0.636, YH, 1.135)], 12), 0.0285, rect=VINYL, ulen=0.30, segs=12); tubeuv(b, smooth([(0.555, -0.10, rz(0.555, -0.10)), (0.566, -0.28, rz(0.566, -0.28)), (0.561, -0.58, rz(0.561, -0.58))], 9), 0.0275, rect=VINYL, ulen=0.30, segs=12)      # foam where the driver's helmet goes
    b.done(sharp=40)


def cockpit(): b = MB('interior'); dashboard(b); window_frames(b); doors_inside(b); mirror_inside(b); b.done(sharp=40); cage()


# ------------------------------------------------------------------ wheel, needles, hands
def steering_wheel():
    b = MB('steering_wheel'); M = WHEEL; NODE_MATRIX['steering_wheel'] = M; NODE_MATRIX['hands'] = M; at = lambda a, r=RIM, z=0.0: Vector((r * math.cos(rad(a)), r * math.sin(rad(a)), z))
    tubeuv(b, [M @ at(a) for a in np.linspace(0, 360, 61)[:-1]], RT, rect=GRIP, ulen=0.42, segs=12, up=COL, closed=True)                                                     # thick leather, sewn along the inside
    ins = lambda s: RIM - RT * math.cos(s); stitch(b, [M @ at(a, ins(0.25), RT * math.sin(0.25)) for a in np.linspace(0, 360, 90)], lambda c: (HUB - c).normalized() * 0.95 + COL * 0.25, step=0.0140, l=0.0085, w=0.0020, h=0.0012, slant=0.6, uv=EP['felt'])
    hz = lambda f: -0.0240 + 0.0240 * fl(sstep(0.10, 0.98, f))
    for a, w0, w1 in ((-6.0, 0.0215, 0.0150), (186.0, 0.0215, 0.0150), (270.0, 0.0190, 0.0130)):       # three broad spokes
        P = []; Mi = M @ RZ(rad(a))
        for r in np.linspace(0.034, RIM - 0.004, 11): f = (r - 0.034) / (RIM - 0.038); w = w0 + (w1 - w0) * f; z = hz(f); P.append([Mi @ Vector((r, y, z + dz)) for y, dz in ((-w, -0.0034), (-w, 0.0008), (-w + 0.0026, 0.0032), (0.0, 0.0040), (w - 0.0026, 0.0032), (w, 0.0008), (w, -0.0034))])
        sheet(b, P, rect=VINYL, ulen=0.30, want=COL, swap=True); b.grid([[q[0], q[-1]] for q in P], 'interior').orient_last(lambda c: -COL).pal(IP['black'])
        for r in (0.108, 0.128, 0.146): f = (r - 0.034) / (RIM - 0.038); H = Mi @ T(r, 0, hz(f) + 0.0042); b.lathe([(0.0052, 0.0), (0.0040, 0.0006), (0.0036, -0.0006)], H, 'metal_bright', segs=14).pal(MP['gun']); disc(b, H, 0.0037, DP['black'] * 2, 0.0001, 12)
    o = rounded(0.108, 0.092, 0.022, 4); slab(b, M @ T(0, -0.004, -0.030), o, 0.0, 0.0225, 'interior', None, bevel=0.0065, rect=VINYL, ulen=0.42, steps=3); dome(b, M @ T(0, -0.002, -0.0074), 0.0260, 0.0036, D_EMBLEM); b.lathe([(0.040, -0.030), (0.028, -0.034), (0.026, -0.060)], M, 'interior', segs=18).pal(IP['black']); b.done(sharp=40)


def needles():
    for node, (x, z, r) in DIALS.items(): M = pod(x, z); NODE_MATRIX[node] = M; b = MB(node); needle(b, M, r, 225, DP['orange'], hub='black', wide=0.0040, lift=0.0042); b.done(sharp=40)


GLOVES = dict(palm=('interior', HIDE), back=('interior', HIDE), pad=('interior', HIDE), thread=EP['felt'], strap=('interior', IP['black']), button='silver', band=SPAL['suit'], sleeve=SPAL['suit'])


def hands():
    """plain leather gloves; ten to two"""
    b = MB('hands')
    for sx in (1, -1): glove(b, WHEEL, RIM, RT, sx, 27, Vector((DRV_X + sx * 0.275, -0.205, 0.735)), GLOVES)
    b.done(sharp=50)


def person(node, x, driver):
    b = MB(node); hip = Vector((x, -0.285, 0.455)); sh = Vector((x, -0.400, 0.884)); head = Vector((x, -0.322, 1.108)); NODE_MATRIX[node] = T(hip); su = SPAL['suit']
    b.tube([hip + Vector((0, 0.02, -0.02)), hip + Vector((0, -0.04, 0.16)), (hip + sh) / 2 + Vector((0, 0, 0.06)), sh + Vector((0, 0.0, -0.03)), sh + Vector((0, 0.03, 0.05))], 1.0, 'suit', segs=14, squash=(0.180, 0.112), scale=[0.9, 0.95, 1.0, 1.04, 0.6]).pal(su)
    b.tube([sh + Vector((0, 0.04, 0.04)), head + Vector((0, 0.0, -0.10))], 0.056, 'suit', segs=10).pal(SPAL['black'])
    Mh = T(head) @ RX(-0.05); b.sphere(1.0, Mh, 'helmet', u=28, v=18, scale=(0.126, 0.146, 0.136))                                                                      # open helmets with a peak and goggles
    def shell(az, el, k): a_, e_ = rad(az), rad(el); return Mh @ Vector((0.126 * k * math.sin(a_) * math.cos(e_), 0.146 * k * math.cos(a_) * math.cos(e_), 0.136 * k * math.sin(e_)))
    hi = lambda q: 21 - 9 * abs(q) ** 3; lo = lambda q: -13 + 7 * abs(q) ** 3; qs = np.linspace(-1, 1, 15); b.grid([[shell(78 * q, lo(q) + (hi(q) - lo(q)) * t, 1.012) for q in qs] for t in np.linspace(0, 1, 5)], 'visor').orient_last(lambda c: c - head)
    rim_ = [shell(78 * q, hi(q), 1.010) for q in qs] + [shell(78 * q, lo(q), 1.010) for q in qs[::-1]]; b.tube(rim_ + rim_[:1], 0.0030, 'trim', segs=5, caps=False); b.grid([[shell(62 * q, hi(q) + 4, 1.0) + Vector((0, d * (1 - q * q) ** 0.5, d * 0.12)) for q in qs] for d in (0.0, 0.028, 0.052)], 'trim').orient_last(UPV)
    for w0, w1, c in ((-4.5, 4.5, 'red'),):                                      # a stripe over the crown
        b.grid([[shell(0, e, 1.006) + (Mh.to_3x3() @ Vector((dx, 0, 0))) for dx in (-0.016, 0.0, 0.016)] for e in range(30, 178, 12)], 'suit').orient_last(lambda c: c - head).pal(SPAL['red' if driver else 'suit'])
    for s2 in (-1, 1):
        shj = sh + Vector((s2 * 0.180, 0.01, -0.015))
        if driver: hand = WHEEL @ Vector((s2 * RIM * math.cos(rad(27)), RIM * math.sin(rad(27)), 0.02)); elbow = Vector((x + s2 * 0.268, -0.145, 0.729))
        else: hand = Vector((x + s2 * 0.10, 0.03, 0.694)); elbow = Vector((x + s2 * 0.250, -0.19, 0.659))
        b.tube([shj, (shj + elbow) / 2 + Vector((s2 * 0.01, 0, 0)), elbow], 0.051, 'suit', segs=10, scale=[1.1, 1.0, 0.9]).pal(su); b.tube([elbow, (elbow + hand) / 2, hand - (hand - elbow).normalized() * 0.05], 0.044, 'suit', segs=10, scale=[1.0, 0.9, 0.78]).pal(su); b.sphere(1.0, T(hand), 'interior', u=10, v=8, scale=(0.040, 0.052, 0.047)).pal(IP['tan'])
        hj = hip + Vector((s2 * 0.092, 0.0, 0.0)); knee = Vector((x + s2 * 0.120, 0.18, 0.535)); foot = Vector((x + s2 * 0.100, 0.615, 0.335)); b.tube([hj, (hj + knee) / 2, knee], 0.076, 'suit', segs=10, scale=[1.1, 1.0, 0.82]).pal(su); b.tube([knee, (knee + foot) / 2, foot], 0.060, 'suit', segs=10, scale=[1.0, 0.88, 0.72]).pal(su); b.box((0.082, 0.10, 0.19), T(foot + Vector((0, 0.03, 0.03))) @ RX(-0.6), 'suit', bevel=0.02).pal(SPAL['black'])
        buckle = hip + Vector((0, 0.11, 0.075)); b.tube([Vector((x + s2 * 0.07, -0.570, 0.965)), sh + Vector((s2 * 0.075, 0.0, 0.085)), sh + Vector((s2 * 0.07, 0.112, -0.03)), (hip + sh) / 2 + Vector((s2 * 0.05, 0.127, 0.03)), buckle], 1.0, 'harness', segs=6, squash=(0.024, 0.004)); b.tube([buckle, hip + Vector((s2 * 0.13, 0.085, 0.04)), hip + Vector((s2 * 0.210, -0.06, -0.06))], 1.0, 'harness', segs=6, squash=(0.024, 0.004))
    b.cyl(0.028, 0.028, 0.02, T(hip + Vector((0, 0.115, 0.075))) @ Z2Y, 'metal_bright', segs=10)
    if not driver: b.box((0.235, 0.012, 0.180), T((x, 0.050, 0.699)) @ RX(-1.0), 'interior').pal(IP['paper'])
    b.done(sharp=50)


NODE_ORIGIN_ = {}


def build_all():
    b = liner(); cabin(b); cockpit(); steering_wheel(); needles(); hands(); person('crew_driver', DRV_X, True); person('crew_codriver', -DRV_X, False)
    for n, o in NODE_ORIGIN_.items(): NODE_MATRIX[n] = T(o)
