"""Cabin of the two Wade vans: a high seat, a flat steering wheel, a painted shelf of a dashboard, two people. What stands on the shelf
and what is behind the seats is different in each van: errand/cargo.py and dripper/kitchen.py."""
import bpy, bmesh, math, sys, os
import numpy as np
from mathutils import Vector, Matrix
import van
import design as D
import body, layout
from builder import *
from common import cut_iso, sstep, get_mat, decimated
from kit import *

DR = van.DR
fl = float
DRV_X = 0.420
HUB = Vector((DRV_X, 0.885, 1.320))
TILT = 35
COL = Vector((0, -math.cos(rad(TILT)), math.sin(rad(TILT))))                 # column axis, towards the driver
WU = Vector((0, math.sin(rad(TILT)), math.cos(rad(TILT))))                   # "up" in the plane of the wheel
WHEEL = frame(Vector((1, 0, 0)), WU, COL, HUB)                               # x right, y up, z towards the driver
RIM, RT = 0.2050, 0.0130
NODE_MATRIX = {}
EYE = Vector((0.420, 0.500, 1.600))
LIFT = Vector((0, 0.660, 0.490))                                             # the seats were drawn for a small car: this is where they stand here
SPAL = {'suit': (0.25, 0.75), 'black': (0.625, 0.125), 'white': (0.75, 0.375), 'red': (0.875, 0.125)}      # material `suit`
# strips of the picture `interior`, painted by textures.py interior()
VINYL, CHECK, PLANKS, LINING, HIDE = LEATHER, px(0, 320, 1024, 416, 1), px(0, 416, 1024, 512, 1), SUEDE, px(0, 672, 1024, 736, 3)
WAFM, KNIT, TOWEL = px(0, 736, 1024, 800, 1), px(0, 800, 1024, 848, 3), px(0, 848, 1024, 896, 3)
EP = {n: ((i + .5) / 16, 1 - 913 / 1024) for i, n in enumerate(('felt', 'dot', 'cream', 'choc', 'pink', 'mint', 'foam', 'tape', 'knob', 'yellow', 'orange', 'rubber', 'chalk', 'wood', 'blue', 'steel'))}
D_WARN, D_HEAT, D_GEAR, D_BADGE = px(576, 512, 1024, 576, 1), px(576, 576, 832, 704, 1), px(832, 576, 960, 704, 0), px(832, 704, 1024, 896, 1)
D_TAPE1, D_TAPE2, D_TAPE3, D_NOTE, D_DISC, D_BIG = px(576, 704, 832, 768, 1), px(576, 768, 832, 832, 1), px(576, 832, 832, 896, 1), px(768, 0, 1024, 256, 1), px(768, 256, 1024, 512, 0), px(0, 384, 576, 960, 0)
C1, C2, C3 = (layout.explicit(layout.SW[k]) for k in (1, 2, 3))              # bare paint of the van
# Painted metal inside is of the material `interior`, never `paint`: lacquer gets rain drops and, at night, a faint light that travels with the camera
CU = EP['cream'] if DR else IP['white']                                       # upper half inside
CL = EP['pink'] if DR else IP['white']                                        # doors and dashboard
WALL = ('interior', IP['white'])
UPV = lambda c: Vector((0, 0, 1)); BACK = lambda c: Vector((0, -1, 0.3))
FLOOR = 0.560
YB_END = D.YT + 0.045                                                        # inside of the back doors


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
def under_glass(x, y, z, gap=0.016): p, _ = top_pt(x, y, 'gh'); return min(z, p.z - gap) if p is not None else z


def moved(b, M, fn, *a, **k):
    """build something at its old place, then set it down where it belongs"""
    old = set(b.bm.verts); fn(b, *a, **k)
    for v in b.bm.verts:
        if v not in old: v.co = M @ v.co
    return b


# ------------------------------------------------------------------ the shell from inside
def wheel_box(b, sx, mat, col):
    """box over a back wheel: only its top and the sides one sees from inside, so nothing hangs down to the tyre"""
    b.box((0.38, 0.88, 0.25), T((sx * 0.745, -1.345, FLOOR + 0.125)), mat, bevel=0.02).pal(col); b.bm.normal_update()
    bmesh.ops.delete(b.bm, geom=[f for f in b.last if f.normal.z < -0.3 or f.normal.x * sx > 0.3], context='FACES')


def long_rail(b, sx):
    """pressed rail along the wall, over the joint of the two halves"""
    pts = [side_pt(sx, y, 1.205, 'gh') for y in np.linspace(-0.05, -2.24, 12)]; b.tube([p - n * 0.036 - Vector((0, 0, 0.030)) for p, n in pts], 1.0, 'interior', segs=6, squash=(0.0170, 0.0620)).pal(WALL[1])


ZR = 1.868 if DR else 1.822                                                  # the cloth of the ceiling ends here


def liner():
    b = MB('interior'); src = body.MASTER['gh_ob'].data; bm = bmesh.new(); bm.from_mesh(src); flank = lambda c: abs(c.x) > 0.62
    body.fine(bm, 1, 2, body.FG, flank, 0.0085, 4); body.fine(bm, 0, 2, body.BW, lambda c: c.y < D.YT + 0.12, 0.012, 4)
    holes = [(body.f_side_glass, lambda c: abs(c.x) > 0.62 and c.z < 1.90 and -0.10 < c.y < 1.30), (body.f_windscreen, lambda c: c.y > 0.70 and c.z < 1.92), (lambda co: body._fbw(abs(co.x), co.z), lambda c: c.y < D.YT + 0.12 and c.z < 1.9)]
    if DR: body.fine(bm, 1, 2, body.SVP, lambda c: c.x < -0.7, 0.012, 5); holes.append((body.f_serve, lambda c: c.x < -0.70 and c.z < 1.92 and -1.70 < c.y < -0.10))
    for f, pred in holes:
        g = lambda co, f=f: f(co) - 0.0035
        cut_iso(bm, g, [fa for fa in bm.faces if pred(fa.calc_center_median())]); bmesh.ops.delete(bm, geom=[fa for fa in bm.faces if pred(fa.calc_center_median()) and g(fa.calc_center_median()) < 0], context='FACES')
    bm.normal_update(); orig = {v: v.co.copy() for v in bm.verts}; nrm = {v: v.normal.copy() for v in bm.verts}; bl = []
    for e in bm.edges:
        if e.is_boundary and min(e.verts[0].co.z, e.verts[1].co.z) > 1.19: l = e.link_loops[0]; bl.append((l.vert, l.link_loop_next.vert))
    for v in bm.verts: v.co = v.co - nrm[v] * (0.013 + 0.006 * fl(sstep(0.0, -0.15, orig[v].y)))
    for a, c in bl: va = bm.verts.new(orig[a] - nrm[a] * 0.003); vc = bm.verts.new(orig[c] - nrm[c] * 0.003); bm.faces.new([c, a, va, vc])
    for fa in bm.faces: fa.normal_flip()
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); me = bpy.data.meshes.new('tmp'); bm.to_mesh(me); bm.free(); me = decimated(me, 0.26); bm = bmesh.new(); bm.from_mesh(me); cut_iso(bm, lambda c: c.y + 0.02, bm.faces[:]); cut_iso(bm, lambda c: c.z - ZR, [f for f in bm.faces if f.calc_center_median().y > -0.02]); bm.to_mesh(me); bm.free(); b.bm.from_mesh(me); b.adopt(); ri, pi = b.mi('interior'), b.mi(WALL[0])
    for f in b.last:                                                          # cloth over the seats, bare metal or white boards behind
        c0 = f.calc_center_median(); f.smooth = True; roof = c0.z > ZR and c0.y > -0.02; f.material_index = ri if roof else (pi if c0.y < -0.02 else b.mi('interior'))
        for lp in f.loops: c = lp.vert.co; lp[b.uv].uv = (c.y / 0.55, LINING[1] + (LINING[3] - LINING[1]) * abs((c.x / 0.30 + 9.5) % 2 - 1)) if roof else (WALL[1] if c0.y < -0.02 else CU)
    bm = bmesh.new(); bm.from_mesh(body.MASTER['low_ob'].data); bm.normal_update()                                                          # lower side walls
    bmesh.ops.delete(bm, geom=[fa for fa in bm.faces for c in (fa.calc_center_median(),) if c.y > 1.30 or fa.normal.z > 0.55 or c.z < 0.50 or c.z > 1.155 or body.arch_f(c) < 0.02 and abs(c.x) > 0.5], context='FACES')
    bm.normal_update()
    for v in bm.verts: v.co = v.co - v.normal * 0.034
    for fa in bm.faces: fa.normal_flip()
    me = bpy.data.meshes.new('tmp2'); bm.to_mesh(me); bm.free(); me = decimated(me, 0.10); bm = bmesh.new(); bm.from_mesh(me); cut_iso(bm, lambda c: c.y + 0.02, bm.faces[:]); bm.to_mesh(me); bm.free(); b.bm.from_mesh(me); b.adopt(); i2, i3 = b.mi(WALL[0]), b.mi('interior')
    for f in b.last:
        fr = f.calc_center_median().y > -0.02; f.material_index = i3 if fr else i2; f.smooth = True
        for lp in f.loops: lp[b.uv].uv = IP['dark'] if fr else WALL[1]
    b.done(sharp=60)


# ------------------------------------------------------------------ seats
def seat_rally(b, x):
    """the driver's bucket"""
    bucket(b, x, CHECK if False else VINYL, VINYL, EP['pink'] if DR else IP['tan'], 0.42)


def seat_original(b, x):
    """the co-driver still sits on the chair the works fitted: thin legs, thin head, patterned cloth"""
    look = lambda c: Vector((0, 0.35, 1.10)) - Vector((0, c.y, c.z)); K = [(0.075, 0.385, 0.205, 0.0), (0.055, 0.425, 0.215, 0.012), (-0.05, 0.432, 0.222, 0.020), (-0.22, 0.408, 0.222, 0.022), (-0.345, 0.392, 0.215, 0.020), (-0.400, 0.420, 0.212, 0.020), (-0.432, 0.52, 0.212, 0.022), (-0.475, 0.68, 0.212, 0.026), (-0.520, 0.84, 0.196, 0.024), (-0.548, 0.930, 0.165, 0.014), (-0.560, 0.955, 0.140, 0.0)]
    q = smooth(K, 17); n = len(q); F = []
    for i in range(n): d = q[min(i + 1, n - 1)] - q[max(i - 1, 0)]; L = math.hypot(d[0], d[1]); F.append((Vector((x, q[i][0], q[i][1])), Vector((0, d[1] / L, -d[0] / L)), q[i][2], q[i][3]))
    at = lambda f, s, o: f[0] + Vector((f[2] * s, 0, 0)) + f[1] * o
    cloth(b, [[at(f, s, f[3] * (0.30 + 1.0 * abs(s / .62) ** 2.0)) for s in np.linspace(-.62, .62, 9)] for f in F], CHECK, 0.42, look)
    for sx in (-1, 1):                                                       # vinyl sides
        R = [[at(f, sx * s, f[3] * o) for s, o in ((.62, 1.30), (.72, 1.62), (.88, 1.45), (.97, .8), (1.0, -.2))] + [at(f, sx * .985, -.028), at(f, sx * .90, -.050)] for f in F]; cen = [(r_[0] + r_[6]) / 2 - f[1] * 0.02 for r_, f in zip(R, F)]; sheet(b, tr(R), rect=VINYL, ulen=.50, want=lambda c, cen=cen: c - min(cen, key=lambda e: (e - c).length_squared)); b.tube([r_[0] + f[1] * .0008 for r_, f in zip(R, F)], .0028, 'interior', segs=4).pal(EP['chalk'])
    b.grid([[at(f, s, o) for s, o in ((-.90, -.050), (-.4, -.060), (.4, -.060), (.90, -.050))] for f in F], 'interior').orient_last(lambda c: -look(c)).pal(IP['dark'])
    for e, w in ((0, Vector((0, 1, 0.1))), (n - 1, Vector((0, 0, 1)))): f = F[e]; b.grid([[at(f, s, f[3] * 1.0) for s in np.linspace(-.97, .97, 7)], [at(f, s, -.050) for s in np.linspace(-.90, .90, 7)]], 'interior').orient_last(lambda c, w=w: w).pal(IP['dark'])
    for sx in (-1, 1): b.tube([(x + sx * 0.062, -0.560, 0.93), (x + sx * 0.062, -0.578, 1.035)], 0.0055, 'metal_bright', segs=8).pal(MP['chrome'])
    H = Vector((x, -0.582, 1.075)); o = rounded(0.250, 0.115, 0.034, 5); Mh = T(H) @ frame(Vector((1, 0, 0)), Vector((0, 0.13, 1)).normalized(), Vector((0, 1, -0.13)).normalized(), (0, 0, 0))
    def ring(k, z): return [Mh @ Vector((px_ * k, py_ * k, z)) for px_, py_ in o + o[:1]]
    sheet(b, [ring(0.90, -0.046), ring(0.985, -0.034), ring(1.0, -0.010), ring(0.985, 0.012), ring(0.90, 0.026)], rect=VINYL, ulen=0.5, want=lambda c: c - H); cloth(b, [[Mh @ Vector((u * 0.112, v * 0.050, 0.0265 + 0.0060 * (1 - u * u) * (1 - v * v)))for u in np.linspace(-1, 1, 7)] for v in (-1, 0, 1)], CHECK, 0.42, lambda c: Vector((0, 1, 0))); b.quad(ring(0.90, -0.046)[:-1], 'interior').orient_last(lambda c: Vector((0, -1, 0))).pal(IP['dark'])


def cabin():
    b = MB('interior'); xs = [-0.93, -0.42, 0.0, 0.42, 0.93]
    b.grid([[(x, y, FLOOR) for x in xs] for y in (0.10, 0.50, 0.905)], 'interior').orient_last(UPV).pal(IP['dark']); b.grid([[(x, y, FLOOR) for x in (-0.42, 0, 0.42)] for y in (0.905, 1.36)], 'interior').orient_last(UPV).pal(IP['dark'])
    for w, z0, z1 in ((0.425, FLOOR, 0.800), (0.92, 0.800, 1.205)): b.grid([[(x, 1.355, z) for x in (-w, 0, w)] for z in (z0, z1)], 'interior').orient_last(lambda q: Vector((0, -1, 0))).pal(IP['dark'])      # nothing below 0.80 where a tyre turns
    for sx in (-1, 1):                                                       # boxes over the front wheels
        b.grid([[(sx * 0.425, y, z) for y in (0.900, 1.355)] for z in (FLOOR, 0.800)], 'interior').orient_last(lambda c, sx=sx: Vector((-sx, 0, 0))).pal(IP['dark']); b.grid([[(sx * x, 0.900, z) for x in (0.425, 0.93)] for z in (FLOOR, 0.800)], 'interior').orient_last(BACK).pal(IP['dark']); b.grid([[(sx * x, y, 0.800) for x in (0.425, 0.93)] for y in (0.900, 1.355)], 'interior').orient_last(UPV).pal(IP['dark'])
    for x in (-DRV_X, DRV_X):
        P = [[(x + u * 0.185, 0.52 + 0.36 * v, FLOOR + 0.006) for u in (-1, 0, 1)] for v in (0, 0.5, 1)]; b.grid(P, 'interior').orient_last(UPV).pal(EP['rubber'])
        b.box((0.420, 0.440, 0.285), T((x, 0.490, FLOOR + 0.142)), 'interior', bevel=0.018).pal(CL)       # boxes under the seats
        for s2 in (-1, 1): b.box((0.028, 0.42, 0.030), T((x + s2 * 0.150, 0.490, 0.858)), 'metal_dark')
    # engine hump between the seats, with a tray on it
    b.box((0.270, 0.640, 0.200), T((0, 0.960, FLOOR + 0.10)), 'interior', bevel=0.040, seg=3).planar(VINYL, 'z')
    g0 = Vector((0.050, 0.830, 0.745)); lev = smooth([g0, g0 + Vector((0.0, 0.010, 0.12)), g0 + Vector((0.020, -0.030, 0.24)), g0 + Vector((0.040, -0.085, 0.330))], 14); b.tube(lev, 0.0075, 'metal_bright', segs=9).pal(MP['chrome'])
    b.lathe([(0.060, 0.0), (0.061, 0.010), (0.048, 0.017), (0.053, 0.028), (0.040, 0.035), (0.044, 0.046), (0.031, 0.053), (0.020, 0.072), (0.011, 0.082)], T(g0 + Vector((0, 0, -0.006))), 'interior', segs=18).pal(EP['rubber'])
    kn = Vector(lev[-1]) + Vector((0.002, -0.006, 0.018)); b.sphere(0.0290, T(kn), 'interior', u=20, v=12).pal(EP['knob']); kd = (EYE - kn).normalized(); X = kd.cross(Vector((0, 0.3, 1))).normalized() * -1; Mk = frame(X, kd.cross(X), kd, kn); dome(b, Mk @ T(0, 0, 0.0232), 0.0168, 0.0064, D_GEAR, segs=20, rings=3)
    h0 = Vector((-0.060, 0.480, FLOOR + 0.03)); d = Vector((0.0, 0.70, 0.71)).normalized(); b.tube([h0, h0 + d * 0.24], 0.0100, 'metal_dark', segs=9); b.tube([h0 + d * 0.22, h0 + d * 0.23, h0 + d * 0.345, h0 + d * 0.360], 0.0175, 'interior', segs=12, scale=[0.7, 1, 1, 0.75]).pal(IP['black'])
    for k, px_ in enumerate((0.270, 0.350, 0.415)):                          # pedals
        b.box((0.054 if k < 2 else 0.040, 0.012, 0.062 if k < 2 else 0.100), T((px_, 0.950, 0.680)) @ RX(-0.6), 'interior', bevel=0.004).pal(EP['rubber']); b.tube([(px_, 0.957, 0.69), (px_, 1.10, 0.90)], 0.007, 'metal_dark', segs=6)
    E_ = T((-0.150, 0.560, FLOOR + 0.050)) @ RZ(0.10) @ Z2Y; b.lathe([(0.0005, -0.150), (0.030, -0.148), (0.041, -0.138), (0.041, 0.110), (0.034, 0.132), (0.016, 0.142), (0.015, 0.158)], E_, 'interior', segs=20).pal(IP['red']); b.cyl(0.016, 0.014, 0.022, E_ @ T(0, 0, 0.168), 'metal_dark', segs=10)
    moved(b, T(LIFT + Vector((DRV_X, 0, 0))), seat_rally, 0.0); moved(b, T(LIFT + Vector((-DRV_X, 0, 0))), seat_original, 0.0); b.done(sharp=42)


# ------------------------------------------------------------------ the dashboard: a painted shelf with a square box for two dials
YF = lambda x: 1.1050 - 0.030 * (abs(x) / 0.90) ** 2.4                       # face of the shelf in plan
CR = 1.2550                                                                  # height of the shelf
ZD = 1.3640
DIALS = {'needle_rpm': (DRV_X - 0.0750, ZD, 0.0590), 'needle_speed': (DRV_X + 0.0750, ZD, 0.0590)}      # x, z, radius
PT = 21; FT = math.tan(rad(PT)); BY = 1.1300                                 # panel of the binnacle
ZF = 1.085                                                                   # lower edge of the face


def pod(x, z): return facing((x, BY + (z - ZD) * FT, z), PT)
def board(x, z, tilt=10): a = abs(x) / 0.90; slope = -0.030 * 2.4 / 0.90 * a ** 1.4 * (1 if x > 0 else -1); return facing((x, YF(x) - 0.006 - (CR - z) * math.tan(rad(4)), z), tilt, math.degrees(math.atan(slope)))


def dashboard(b):
    xs = np.concatenate([np.linspace(-0.905, -0.40, 11), np.linspace(-0.34, 0.70, 18), np.linspace(0.76, 0.905, 4)]); far, roll, face_, belly = [], [], [], []
    for x in xs:
        yg = body.scr_front(x) - 0.030 - 0.25 * max(0.0, abs(x) - 0.84); zg = min(fl(D.T_low(x, yg)) - 0.004, CR - 0.020); y0 = YF(x); xi = x
        far.append([(xi, yg, zg), (xi, yg - 0.05, under_glass(x, yg - 0.05, CR - 0.008)), (xi, (yg + y0) / 2, under_glass(x, (yg + y0) / 2, CR - 0.002)), (xi, y0 + 0.030, CR)])
        roll.append([(xi, y0 + 0.030, CR), (xi, y0 + 0.012, CR + 0.0040), (xi, y0 - 0.001, CR + 0.0034), (xi, y0 - 0.0095, CR - 0.0045), (xi, y0 - 0.0115, CR - 0.0160), (xi, y0 - 0.0075, CR - 0.0245), (xi, y0 - 0.0005, CR - 0.0270)])
        z0 = CR - 0.0270; f0 = y0 - 0.0005; face_.append([(xi, f0, z0), (xi, f0 - 0.0020, z0 - 0.055), (xi, f0 - 0.0070, ZF)]); belly.append([(xi, f0 - 0.0070, ZF), (xi, f0 - 0.006, ZF - 0.010), (xi, f0 + 0.004, ZF - 0.016), (xi, f0 + 0.090, ZF - 0.026), (xi, f0 + 0.14, ZF - 0.16)])
    sheet(b, tr(far), rect=VINYL, ulen=0.42, want=lambda c: Vector((0, -0.4, 1))); sheet(b, tr(roll), rect=VINYL, ulen=0.42, want=lambda c: Vector((0, -0.7, 1)) if c.z > CR - 0.014 else Vector((0, -1, -0.2)))
    b.grid(tr(face_), 'interior').orient_last(BACK).pal(CL); sheet(b, tr(belly), rect=VINYL, ulen=0.42, want=lambda c: Vector((0, -1, -0.6)))
    b.tube([(x, YF(x) - 0.0045, CR - 0.0300) for x in xs], 0.0026, 'metal_bright', segs=6).pal(MP['chrome']); b.tube([(x, YF(x) - 0.0100, ZF + 0.004) for x in xs], 0.0026, 'metal_bright', segs=6).pal(MP['chrome'])
    # ---- the square box in front of the driver
    a, z0, z1, rc = 0.1560, 1.2350, 1.4400, 0.024; o = [(-a, z0), (-a, z1 - rc)] + [(-a + rc - rc * math.cos(q), z1 - rc + rc * math.sin(q)) for q in np.linspace(0, math.pi / 2, 5)[1:]] + [(a - rc + rc * math.sin(q), z1 - rc + rc * math.cos(q)) for q in np.linspace(0, math.pi / 2, 5)] + [(a, z0)]; cz = ZD; P = []
    for dy, d in ((-0.004, 0.0075), (-0.034, 0.0065), (-0.0385, 0.0035), (-0.0395, 0.0), (-0.0380, -0.0025), (-0.0320, -0.0035), (0.040, -0.0035), (0.150, 0.010)):
        row = []
        for x, z in o: L_ = math.hypot(x, z - cz) or 1; y = BY + dy + (z - ZD) * FT; zz = z - (d if z > z0 + 0.001 else 0) * (1 if z > z1 - rc - 1e-6 else 0.0); row.append((DRV_X + x - x / a * d, y, under_glass(DRV_X + x, y, zz, 0.012)))
        P.append(row)
    mid = Vector((DRV_X, 0, cz)); inn = lambda c: Vector((mid.x - c.x, 0, mid.z - c.z)); outw = lambda c: Vector((c.x - mid.x, 0, c.z - mid.z + 0.02))
    sheet(b, P[:3], rect=VINYL, ulen=0.42, want=inn); sheet(b, P[2:6], rect=VINYL, ulen=0.42, want=lambda c: Vector((0, -1, 0)) + outw(c)); sheet(b, P[5:], rect=VINYL, ulen=0.42, want=outw); b.grid([[p for p in P[7]], [(p[0], p[1] + 0.001, CR - 0.02) for p in P[7]]], 'interior').orient_last(lambda c: Vector((0, 1, 0))).pal(IP['dark'])
    M = pod(DRV_X, ZD); slab(b, M, rounded(2 * a - 0.013, 0.150, 0.016, 4), -0.020, 0.0, 'interior', None, bevel=0.001, rect=VINYL, ulen=0.42)
    for node, rect in (('needle_rpm', D_TACH), ('needle_speed', D_SPEED)): x, z, r_ = DIALS[node]; dial(b, pod(x, z), r_, rect, ring='silver', segs=44, depth=0.008, k=1.055)
    # ---- face: warning lamps, heater, glove box, knobs, vents
    M = board(DRV_X, 1.2050); slab(b, M, rounded(0.232, 0.0340, 0.004), -0.004, 0.0030, 'interior', IP['black'], bevel=0.0015); plate(b, M @ T(0, 0, 0.0034), 0.220, 0.0275, (D_WARN[0], D_WARN[1] + 0.003, D_WARN[2], D_WARN[3] - 0.003))
    M = board(0.060, 1.1580); slab(b, M, rounded(0.188, 0.094, 0.006), -0.003, 0.0026, 'interior', IP['black'], bevel=0.0012); plate(b, M @ T(0, 0, 0.0030), 0.176, 0.0850, D_HEAT)
    for k, (y, u) in enumerate(((0.0174, 0.62), (-0.0080, 0.28), (-0.0332, 0.94))):
        x = -0.058 + 0.118 * u; b.box((0.0100, 0.0030, 0.010), M @ T(x, y - 0.0015, 0.006), 'metal_dark'); b.box((0.0160, 0.0110, 0.0100), M @ T(x, y - 0.0015, 0.0145), 'interior', bevel=0.0025).pal(EP['chalk'])
    M = board(-0.440, 1.1580); slab(b, M, rounded(0.380, 0.112, 0.012), -0.004, 0.0035, 'interior', CL, bevel=0.0025); b.box((0.058, 0.012, 0.009), M @ T(0, 0.042, 0.0060), 'metal_bright', bevel=0.003).pal(MP['chrome']); plate(b, M @ T(0.100, -0.036, 0.0038) @ RZ(0.02), 0.128, 0.0300, D_TAPE2)
    M = board(-0.170, 1.2060); plate(b, M @ RZ(-0.015), 0.122, 0.0290, D_TAPE1, z=0.0012)
    g = board(-0.170, 1.1450) @ RZ(0.06); P = [[g @ Vector((x, y, 0.0015 + 0.012 * max(0, -y / 0.036) ** 2.0 + 0.002 * (x / 0.03) ** 2)) for x in np.linspace(-0.0360, 0.0360, 5)] for y in np.linspace(-0.0360, 0.0360, 6)]; Mi = g.inverted(); b.grid(P, 'dash', uvfn=lambda c: (D_NOTE[0] + (D_NOTE[2] - D_NOTE[0]) * min(1, max(0, (Mi @ c).x / 0.072 + .5)), D_NOTE[1] + (D_NOTE[3] - D_NOTE[1]) * min(1, max(0, (Mi @ c).y / 0.072 + .5)))).orient_last(BACK)
    for k, (x, z, out_, c) in enumerate(((0.605, 1.196, 0.012, 'cream' if DR else 'black'), (0.655, 1.196, 0.012, 'cream' if DR else 'black'), (0.630, 1.145, 0.032, 'red'))): M = board(x, z); b.cyl(0.0035, 0.0035, out_, M @ T(0, 0, out_ / 2), 'metal_bright', segs=8).pal(MP['chrome']); b.lathe([(0.0115, 0.0), (0.0130, 0.003), (0.0122, 0.010), (0.0090, 0.0140), (0.0003, 0.0150)], M @ T(0, 0, out_), 'interior', segs=18).pal(IP[c])
    M = board(0.725, 1.128); plate(b, M, 0.110, 0.0260, D_TAPE3, z=0.0012)
    for sx, x in ((1, 0.795), (-1, -0.795)): vent(b, board(x, 1.1880) @ T(0, 0, 0.002), 0.0330, ring='chrome' if DR else 'gun', slats=4)
    # column, stalks, ignition
    b.lathe([(0.026, -0.030), (0.032, -0.044), (0.035, -0.090), (0.038, -0.240)], WHEEL, 'interior', segs=18).pal(IP['black'])
    for sx in (-1, 1): p = [Vector((sx * 0.030, 0.0, -0.062)), Vector((sx * 0.090, 0.008, -0.056)), Vector((sx * 0.150, 0.014, -0.046))]; b.tube([WHEEL @ q for q in p], 0.0042, 'interior', segs=8, scale=[1, 1, 1.35]).pal(IP['black']); b.sphere(0.0070, T(WHEEL @ p[2]), 'interior', u=10, v=6).pal(IP['black'])
    x, y = -0.640, 1.215; p, n = top_pt(x, y, 'gh'); Z = -n; X = Vector((1, 0, 0)); X = (X - Z * X.dot(Z)).normalized(); M = frame(X, Z.cross(X), Z, p + Z * 0.0060); disc(b, M, 0.0400, D_DISC, 0.0, 28); disc(b, M @ RY(math.pi), 0.0400, DP['cream'] * 2, 0.0004, 28)      # paper disc in the corner of the windscreen


def mirror_inside(b):
    M = facing((0.030, 0.930, 1.7850), -4.0, 24); w, h = 0.196, 0.054; o = rounded(w, h, 0.0110, 5); slab(b, M @ RY(math.pi), o, -0.002, 0.020, 'interior', IP['black'], bevel=0.009, steps=3); b.tube([M @ Vector((x, y, 0.0022)) for x, y in o + o[:1]], 0.0022, 'trim', segs=6, caps=False); q = rounded(w - 0.004, h - 0.004, 0.0095, 5); n = M.to_3x3() @ Vector((0, 0, 1))
    b.grid([[M @ Vector((x * f, y * f, 0.0024 + 0.0022 * (1 - (x * f / w * 2) ** 2) * (1 - (y * f / h * 2) ** 2))) for x, y in q + q[:1]] for f in (1, 0.75, 0.5, 0.25, 0.001)], 'mirror'); b.orient_last(lambda c: n); top = M @ Vector((0, 0.012, -0.018)); p, n2 = top_pt(0.020, 0.900, 'gh'); foot = p - n2 * 0.024
    b.sphere(0.0090, T(top), 'interior', u=12, v=8).pal(IP['black']); b.tube(smooth([top, top.lerp(foot, 0.5) + Vector((0, 0.010, 0)), foot], 8), 0.0050, 'interior', segs=8).pal(IP['black']); b.lathe([(0.020, 0.0), (0.020, 0.003), (0.013, 0.006), (0.0004, 0.0065)], T(foot) @ align_z(-n2), 'interior', segs=16).pal(IP['black'])


def doors_inside(b):
    """painted metal with a soft card, window winder, pull strap"""
    for sx in (-1, 1):
        nx = Vector((-sx, 0, 0)); yR = [1.150, 1.00, 0.85, 0.70, 0.50, 0.30, 0.15, 0.030]; XO = lambda y: abs(side_pt(sx, y, 1.10)[0].x); rail = []
        for y in yR: xg = XO(y); z0 = body.ZG0 - 0.004; rail.append([(sx * (xg + dx), y, z0 + dz) for dx, dz in ((-0.010, -0.004), (-0.022, 0.003), (-0.044, 0.003), (-0.054, -0.003), (-0.058, -0.014), (-0.058, -0.070))])
        b.grid(tr(rail), 'interior').orient_last(lambda c, sx=sx: Vector((-sx, 0, 1.2))).pal(CL); xi = lambda y: XO(y) - 0.058
        for ya, yb, zs in ((0.030, 1.150, (1.150, 1.000, 0.860)), (0.030, 0.855, (0.860, 0.720, 0.580))):
            ys = np.linspace(yb, ya, 8); b.grid([[(sx * xi(y), y, z) for y in ys] for z in zs], 'interior').orient_last(lambda c, nx=nx: nx).pal(CL)
        Mo = frame(Vector((0, -sx, 0)), Vector((0, 0, 1)), nx, (sx * (xi(0.45) - 0.004), 0.450, 0.930)); o = rounded(0.720, 0.270, 0.040, 5); slab(b, Mo, o, -0.012, 0.0045, 'interior', None, bevel=0.004, rect=CHECK if False else VINYL, ulen=0.42); b.tube([Mo @ Vector((x, y, 0.0045)) for x, y in rounded(0.690, 0.240, 0.032, 5) + rounded(0.690, 0.240, 0.032, 5)[:1]], 0.0022, 'interior', segs=5, caps=False).pal(EP['chalk'])
        yw, zw = 0.700, 1.020; H = frame(Vector((0, -sx, 0)), Vector((0, 0, 1)), nx, (sx * (xi(yw) - 0.004), yw, zw)); b.lathe([(0.026, 0.0), (0.026, 0.008), (0.018, 0.014), (0.011, 0.018), (0.0004, 0.0185)], H, 'metal_bright', segs=20).pal(MP['chrome']); a = 0.7 if sx > 0 else 2.3; tip = Vector((0.092 * math.cos(a), 0.092 * math.sin(a), 0.024))
        b.tube([H @ Vector((0, 0, 0.016)), H @ (tip * 0.5 + Vector((0, 0, 0.006))), H @ tip], 1.0, 'metal_bright', segs=8, squash=(0.0070, 0.0035)).pal(MP['chrome']); b.lathe([(0.0050, 0.0), (0.0105, 0.004), (0.0110, 0.018), (0.0085, 0.024), (0.0003, 0.025)], H @ T(tip), 'interior', segs=14).pal(EP['cream'] if DR else IP['black'])
        q = [Vector((sx * (xi(y) - 0.004 - h), y, z)) for y, z, h in ((0.420, 1.060, 0.0), (0.390, 1.052, 0.022), (0.310, 1.040, 0.036), (0.230, 1.052, 0.022), (0.200, 1.060, 0.0))]; b.tube([tuple(v) for v in smooth(q, 12)], 1.0, 'interior', segs=6, squash=(0.0135, 0.0040)).pal(IP['black']); [b.cyl(0.0095, 0.0085, 0.0050, T(e + nx * 0.002) @ align_z(nx), 'metal_bright', segs=12).pal(MP['silver']) for e in (q[0], q[-1])]


def window_frames(b):
    bvh = body.MASTER['gh'][0]; ray_ = lambda o, d: bvh.ray_cast(Vector(o), Vector(d))[0]
    P = [ray_((x, 3, z), (0, -1, 0)) for x, z in trace_edge(lambda x, z: body.f_windscreen(Vector((x, body.scr_front(x) - 0.55 * max(0.0, z - 1.20), z))), 0.0, 1.55, -28, 208, -0.0085)]; bead(b, bvh, [p for p in P if p is not None], (0, 1.25, 1.55), (0, 0.45, 1.50), IP['black'], w=0.018, flange=0.034, deep=0.0040)
    for sx in (-1, 1):
        P = [ray_((sx * 3, y, z), (-sx, 0, 0)) for y, z in trace_edge(body._ffg, 0.50, 1.50, -40, 220, 0.0005)]; bead(b, bvh, [p for p in P if p is not None], (sx * 0.92, 0.50, 1.50), (0, 0.45, 1.50), IP['black'], w=0.015, flange=0.020, deep=0.0040)
        P = [ray_((sx * x, -5, z), (0, 1, 0)) for x, z in trace_edge(body._fbw, 0.388, 1.51, 0, 360, 0.0005)]; bead(b, bvh, [p for p in P if p is not None], (sx * 0.388, D.YT, 1.51), (sx * 0.2, -1.5, 1.50), IP['black'], w=0.014, flange=0.018, deep=0.0040)


def bent(pts, R, step=7.5):
    """a tube as a workshop bends it: straight pieces with round corners of radius R"""
    P = [Vector(p) for p in pts]; out = [P[0]]
    for i in range(1, len(P) - 1):
        a, c = (P[i - 1] - P[i]), (P[i + 1] - P[i]); la, lc = a.length, c.length; a.normalize(); c.normalize(); turn = math.pi - a.angle(c)
        t = min(R * math.tan(turn / 2), 0.47 * la, 0.47 * lc); n = max(1, math.ceil(math.degrees(turn) / step)); r = t / max(math.tan(turn / 2), 1e-6); mid = (a + c).normalized(); o = P[i] + mid * (r / math.cos(turn / 2)); p0, p1 = P[i] + a * t - o, P[i] + c * t - o
        out += [o + (p0 * math.sin((1 - k / n) * turn) + p1 * math.sin(k / n * turn)) / math.sin(turn) for k in range(n + 1)] if turn > 0.03 else [P[i]]
    return out + [P[-1]]


def cage(b):
    """a hoop behind the seats, two bars along the roof, two stays"""
    R = 0.0210; YH = -0.030; rz = lambda x, y: min(fl(D.T_roof(x, y)) - 0.050, 1.940 if not DR else 1.990)
    side = [(0.850, YH, FLOOR), (0.850, YH, 1.10), (0.835, YH, 1.45), (0.800, YH, 1.72), (0.700, YH, rz(0.70, YH) - 0.030), (0.52, YH, rz(0.5, YH))]; b.tube(bent([(-x, y, z) for x, y, z in side] + side[::-1], 0.16), R, 'cage', segs=12)
    b.tube([(-0.845, YH, 1.215), (0.845, YH, 1.215)], R * 0.9, 'cage', segs=10); b.tube([(-0.845, YH, 0.60), (0.745, YH, 1.790)], R * 0.9, 'cage', segs=10)
    for sx in (-1, 1):
        b.box((0.100, 0.110, 0.008), T((sx * 0.840, YH, FLOOR + 0.006)), 'metal_dark'); b.tube([(sx * 0.720, YH - 0.01, rz(0.70, YH) - 0.05), (sx * 0.740, -0.90, 1.05), (sx * 0.740, -1.00, 0.80)], R * 0.9, 'cage', segs=10)
        top = [(sx * 0.690, YH, rz(0.69, YH) - 0.030), (sx * 0.700, 0.50, 1.838), (sx * 0.715, 0.840, 1.815)]
        for z in (1.65, 1.45, 1.27): top.append((sx * (D.screen_edge(D.GA1, z)[0] - 0.050), D.screen_edge(D.GA1, z)[1] - 0.030, z))
        b.tube(bent(top, 0.17, 6), R * 0.85, 'cage', segs=12)
    tubeuv(b, smooth([(0.200, YH, rz(0.2, YH)), (0.52, YH, rz(0.5, YH)), (0.690, YH, rz(0.70, YH) - 0.026)], 10), 0.0300, rect=VINYL, ulen=0.30, segs=12)


def cockpit(): b = MB('interior'); dashboard(b); window_frames(b); doors_inside(b); cage(b); mirror_inside(b); b.done(sharp=40)


# ------------------------------------------------------------------ wheel, needles, hands
def steering_wheel():
    b = MB('steering_wheel'); M = WHEEL; NODE_MATRIX['steering_wheel'] = M; NODE_MATRIX['hands'] = M; at = lambda a, r=RIM, z=0.0: Vector((r * math.cos(rad(a)), r * math.sin(rad(a)), z))
    ringP = [M @ at(a) for a in np.linspace(0, 360, 61)[:-1]]
    if DR: b.tube(ringP + ringP[:1], RT * 0.94, 'interior', segs=12, caps=False).pal(EP['cream'])                                                       # cream-coloured plastic, thin and shiny
    else: tubeuv(b, ringP, RT, rect=TOWEL, ulen=0.42, segs=12, up=COL, closed=True)
    hz = lambda f: -0.0330 + 0.0330 * fl(sstep(0.10, 0.98, f))
    for a in (-14.0, 194.0):                                                    # two spokes, hanging a little
        P = []; Mi = M @ RZ(rad(a))
        for r in np.linspace(0.040, RIM - 0.004, 12): f = (r - 0.040) / (RIM - 0.044); w = 0.0170 - 0.0050 * f; z = hz(f); P.append([Mi @ Vector((r, y, z + dz)) for y, dz in ((-w, -0.0030), (-w, 0.0004), (-w + 0.0022, 0.0026), (0.0, 0.0034), (w - 0.0022, 0.0026), (w, 0.0004), (w, -0.0030))])
        if DR: b.grid(P, 'metal_bright').orient_last(lambda c: COL).pal(MP['chrome'])
        else: sheet(b, P, rect=VINYL, ulen=0.30, want=COL, swap=True)
        b.grid([[q[0], q[-1]] for q in P], 'interior').orient_last(lambda c: -COL).pal(IP['black'])
    if DR: q = [M @ at(a, 0.135, -0.006) for a in np.linspace(196, 344, 24)]; b.tube(q, 0.0044, 'metal_bright', segs=8).pal(MP['chrome'])                    # half a horn ring
    o = [(0.052 * math.cos(rad(t)), 0.052 * math.sin(rad(t))) for t in range(0, 360, 10)]; slab(b, M @ T(0, 0, -0.040), o, 0.0, 0.0240, 'interior', EP['pink'] if DR else None, bevel=0.009, rect=None if DR else VINYL, ulen=0.42, steps=3); dome(b, M @ T(0, 0, -0.0160), 0.0340, 0.0060, D_BADGE); b.lathe([(0.044, -0.040), (0.030, -0.046), (0.028, -0.070)], M, 'interior', segs=18).pal(IP['black']); b.done(sharp=40)


def needles():
    for node, (x, z, r) in DIALS.items(): M = pod(x, z); NODE_MATRIX[node] = M; b = MB(node); needle(b, M, r, 225, DP['red' if DR else 'orange'], hub='black', wide=0.0042, lift=0.0042); b.done(sharp=40)


GLOVES = dict(palm=('interior', HIDE), back=('interior', KNIT), pad=('interior', HIDE), thread=IP['cream'], strap=('interior', IP['tan']), button='gold', band=SPAL['suit'], sleeve=SPAL['suit'])


def hands():
    b = MB('hands')
    for sx in (1, -1): glove(b, WHEEL, RIM, RT, sx, 24, Vector((DRV_X + sx * 0.290, 0.440, 1.170)), GLOVES)
    b.done(sharp=50)


def person(node, x, driver):
    b = MB(node); hip = Vector((x, 0.390, 0.945)); sh = Vector((x, 0.265, 1.362)); head = Vector((x, 0.342, 1.585)); NODE_MATRIX[node] = T(hip); su = SPAL['suit']
    b.tube([hip + Vector((0, 0.02, -0.02)), hip + Vector((0, -0.04, 0.16)), (hip + sh) / 2 + Vector((0, 0, 0.06)), sh + Vector((0, 0.0, -0.03)), sh + Vector((0, 0.03, 0.05))], 1.0, 'suit', segs=14, squash=(0.180, 0.112), scale=[0.9, 0.95, 1.0, 1.04, 0.6]).pal(su)
    b.tube([sh + Vector((0, 0.04, 0.04)), head + Vector((0, 0.0, -0.10))], 0.056, 'suit', segs=10).pal(SPAL['red' if not driver else 'black'])
    Mh = T(head) @ RX(-0.05); b.sphere(1.0, Mh, 'helmet', u=28, v=18, scale=(0.126, 0.146, 0.136))                                                                      # open helmets with a peak and goggles
    def shell(az, el, k): a_, e_ = rad(az), rad(el); return Mh @ Vector((0.126 * k * math.sin(a_) * math.cos(e_), 0.146 * k * math.cos(a_) * math.cos(e_), 0.136 * k * math.sin(e_)))
    hi = lambda q: 21 - 9 * abs(q) ** 3; lo = lambda q: -13 + 7 * abs(q) ** 3; qs = np.linspace(-1, 1, 15); b.grid([[shell(78 * q, lo(q) + (hi(q) - lo(q)) * t, 1.012) for q in qs] for t in np.linspace(0, 1, 5)], 'visor').orient_last(lambda c: c - head)
    rim_ = [shell(78 * q, hi(q), 1.010) for q in qs] + [shell(78 * q, lo(q), 1.010) for q in qs[::-1]]; b.tube(rim_ + rim_[:1], 0.0030, 'trim', segs=5, caps=False); b.grid([[shell(62 * q, hi(q) + 4, 1.0) + Vector((0, d * (1 - q * q) ** 0.5, d * 0.12)) for q in qs] for d in (0.0, 0.028, 0.052)], 'trim').orient_last(UPV)
    if not (DR and not driver): b.grid([[shell(0, e, 1.006) + (Mh.to_3x3() @ Vector((dx, 0, 0))) for dx in (-0.016, 0.0, 0.016)] for e in range(30, 178, 12)], 'suit').orient_last(lambda c: c - head).pal(SPAL['red' if driver else 'suit'])
    else: paper_hat(b, Mh, head)
    for s2 in (-1, 1):
        shj = sh + Vector((s2 * 0.180, 0.01, -0.015))
        if driver: hand = WHEEL @ Vector((s2 * RIM * math.cos(rad(24)), RIM * math.sin(rad(24)), 0.02)); elbow = Vector((x + s2 * 0.285, 0.500, 1.165))
        else: hand = Vector((x + s2 * 0.10, 0.690, 1.150)); elbow = Vector((x + s2 * 0.250, 0.470, 1.120))
        b.tube([shj, (shj + elbow) / 2 + Vector((s2 * 0.01, 0, 0)), elbow], 0.051, 'suit', segs=10, scale=[1.1, 1.0, 0.9]).pal(su); b.tube([elbow, (elbow + hand) / 2, hand - (hand - elbow).normalized() * 0.05], 0.044, 'suit', segs=10, scale=[1.0, 0.9, 0.78]).pal(su); b.sphere(1.0, T(hand), 'interior', u=10, v=8, scale=(0.040, 0.052, 0.047)).pal(IP['tan'])
        hj = hip + Vector((s2 * 0.092, 0.0, 0.0)); knee = Vector((x + s2 * 0.110, 0.790, 0.985)); foot = Vector((x + s2 * 0.075 - (0.05 if x > 0 else -0.05), 0.860, 0.650)); b.tube([hj, (hj + knee) / 2, knee], 0.076, 'suit', segs=10, scale=[1.1, 1.0, 0.82]).pal(su); b.tube([knee, (knee + foot) / 2, foot], 0.060, 'suit', segs=10, scale=[1.0, 0.88, 0.72]).pal(su); b.box((0.082, 0.20, 0.080), T(foot + Vector((0, 0.03, -0.035))), 'suit', bevel=0.02).pal(SPAL['black'])
        buckle = hip + Vector((0, 0.11, 0.075)); b.tube([Vector((x + s2 * 0.07, 0.080, 1.440)), sh + Vector((s2 * 0.075, 0.0, 0.085)), sh + Vector((s2 * 0.07, 0.112, -0.03)), (hip + sh) / 2 + Vector((s2 * 0.05, 0.127, 0.03)), buckle], 1.0, 'harness', segs=6, squash=(0.024, 0.004)); b.tube([buckle, hip + Vector((s2 * 0.13, 0.085, 0.04)), hip + Vector((s2 * 0.210, -0.06, -0.06))], 1.0, 'harness', segs=6, squash=(0.024, 0.004))
    b.cyl(0.028, 0.028, 0.02, T(hip + Vector((0, 0.115, 0.075))) @ Z2Y, 'metal_bright', segs=10)
    if not driver: b.box((0.235, 0.012, 0.180), T((x, 0.710, 1.155)) @ RX(-1.0), 'interior').pal(IP['paper'])
    b.done(sharp=50)


def paper_hat(b, Mh, head):
    """the folded paper hat of an ice-cream seller, worn over a helmet"""
    L_, W_, H_ = 0.142, 0.098, 0.088; rows = []
    for t in np.linspace(0, 1, 6):                                            # sides lean in to a crease along the top
        row = []
        for a in np.linspace(0, 2 * math.pi, 25): x, y = math.sin(a), math.cos(a); k = 1 - 0.94 * t ** 1.2; row.append(Mh @ Vector((W_ * x * k * (1 - 0.10 * y * y), L_ * y * (1.0 + 0.10 * t), 0.078 + H_ * t + 0.030 * y * y * t - 0.012 * (1 - t) * abs(y))))
        rows.append(row)
    b.grid(rows, 'interior').orient_last(lambda c: c - head).pal(IP['white'])
    b.grid([[Mh @ (Mh.inverted() @ p + (Mh.inverted() @ p - Vector((0, 0, (Mh.inverted() @ p).z))).normalized() * 0.0022) + Vector((0, 0, dz)) for p in rows[0]] for dz in (0.006, 0.030)], 'interior').orient_last(lambda c: c - head).pal(EP['pink'])


def clear_arches():
    """furniture stands on the boxes over the back wheels: whatever reaches down into them is cut away, the tyres need the room"""
    for me in body.PARTS['interior']:
        bm = bmesh.new(); bm.from_mesh(me); hit = False
        for sx in (-1, 1):
            near = lambda f: any(v.co.x * sx > 0.55 for v in f.verts) and min(v.co.z for v in f.verts) < 0.785 and min(v.co.y for v in f.verts) < -0.915 and max(v.co.y for v in f.verts) > -1.775
            for co, no in (((0, 0, 0.785), (0, 0, 1)), ((0, -0.915, 0), (0, 1, 0)), ((0, -1.775, 0), (0, 1, 0)), ((sx * 0.560, 0, 0), (1, 0, 0))):
                fs = [f for f in bm.faces if near(f)]
                if fs: bmesh.ops.bisect_plane(bm, geom=fs + list({e for f in fs for e in f.edges}) + list({v for f in fs for v in f.verts}), dist=1e-5, plane_co=co, plane_no=no)
            gone = [f for f in bm.faces for c in (f.calc_center_median(),) if c.x * sx > 0.560 and c.z < 0.785 and -1.775 < c.y < -0.915]
            if gone: hit = True; bmesh.ops.delete(bm, geom=gone, context='FACES')
        if hit: bm.to_mesh(me)
        bm.free()


def build_all():
    import inside
    liner(); cabin(); cockpit(); steering_wheel(); needles(); hands(); person('crew_driver', DRV_X, True); person('crew_codriver', -DRV_X, False); inside.build_all(); clear_arches()
