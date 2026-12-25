"""Cabin of the Pip: a shelf of brown-black plastic, two seats from two different lives, two felt dice, one nodding dog, two people."""
import bpy, bmesh, math, sys, os
import numpy as np
from mathutils import Vector, Matrix
import design as D
import body, layout
from builder import *
from common import cut_iso, sstep, get_mat, decimated

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'cockpit'))
from kit import *

fl = float
DRV_X = 0.330
HUB = Vector((DRV_X, 0.262, 0.888))
TILT = 24
COL = Vector((0, -math.cos(rad(TILT)), math.sin(rad(TILT))))                 # column axis, towards the driver
WU = Vector((0, math.sin(rad(TILT)), math.cos(rad(TILT))))                   # "up" in the plane of the wheel
WHEEL = frame(Vector((1, 0, 0)), WU, COL, HUB)                               # x right, y up, z towards the driver
RIM, RT = 0.1830, 0.0128
NODE_MATRIX = {}
EYE = Vector((0.330, -0.160, 1.110))
SPAL = {'suit': (0.25, 0.75), 'black': (0.625, 0.125), 'white': (0.75, 0.375), 'red': (0.875, 0.125)}      # material `suit`
# strips of the picture `interior`, painted by textures.py interior()
VINYL, CHECK, TARTAN, LINING, HIDE = LEATHER, px(0, 320, 1024, 416, 1), px(0, 416, 1024, 512, 1), SUEDE, TAN
KNIT, TOWEL = px(0, 800, 1024, 848, 3), px(0, 848, 1024, 896, 3)
EP = {n: ((i + .5) / 16, 1 - 913 / 1024) for i, n in enumerate(('felt', 'dot', 'dog', 'snout', 'collar', 'nose', 'foam', 'tape', 'knob', 'note', 'orange', 'rubber', 'chalk', 'wood', 'blue', 'putty'))}
D_WARN, D_HEAT, D_NOTE, D_DISC, D_GEAR, D_TAPE1, D_TAPE2 = px(0, 640, 512, 704, 1), px(512, 512, 1024, 768, 2), px(768, 0, 1024, 256, 1), px(768, 256, 1024, 512, 0), px(0, 384, 256, 640, 0), px(0, 704, 384, 768, 1), px(0, 768, 384, 832, 1)
SHEET = TURNED
C1, C2 = layout.explicit(layout.SW[1]), layout.explicit(layout.SW[2])          # bare paint of the body, and of the odd door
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


# ------------------------------------------------------------------ the shell from inside
ZL_ = 1.302                                                                  # above this line the lining is cloth, below it the pillars are bare


def liner():
    b = MB('interior'); src = body.MASTER['gh_ob'].data; bm = bmesh.new(); bm.from_mesh(src); body.fine_corners(bm, body.FG + body.RG); body.fine_screen(bm, D.GA0, D.gr_front, 0.022, 0.010, True);
    for f, pred in ((body.f_side_glass, lambda c: abs(c.x) > 0.578 and c.z < 1.356 and -1.50 < c.y < 0.72), (body.f_windscreen, lambda c: c.y > 0.02), (body.f_backlight, lambda c: c.y < -1.45)):
        g = lambda co, f=f: f(co) - 0.0035
        cut_iso(bm, g, [fa for fa in bm.faces if pred(fa.calc_center_median())]); bmesh.ops.delete(bm, geom=[fa for fa in bm.faces if pred(fa.calc_center_median()) and g(fa.calc_center_median()) < 0], context='FACES')
    bm.normal_update(); TH = 0.011; orig = {v: v.co.copy() for v in bm.verts}; nrm = {v: v.normal.copy() for v in bm.verts}; bl = []
    for e in bm.edges:
        if e.is_boundary and min(e.verts[0].co.z, e.verts[1].co.z) > 0.880: l = e.link_loops[0]; bl.append((l.vert, l.link_loop_next.vert))
    for v in bm.verts: v.co = v.co - nrm[v] * (TH + 0.010 * fl(sstep(0.02, 0.18, -orig[v].y)))
    for a, c in bl: va = bm.verts.new(orig[a] - nrm[a] * 0.003); vc = bm.verts.new(orig[c] - nrm[c] * 0.003); bm.faces.new([c, a, va, vc])
    for fa in bm.faces: fa.normal_flip()
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); me = bpy.data.meshes.new('tmp'); bm.to_mesh(me); bm.free(); me = decimated(me, 0.30); bm = bmesh.new(); bm.from_mesh(me); cut_iso(bm, lambda c: c.z - ZL_, bm.faces[:]); bm.to_mesh(me); bm.free(); b.bm.from_mesh(me); b.adopt(); ri = b.mi('interior')
    for f in b.last:                                                          # a cloth headliner, somewhat baggy; the pillars are bare metal in the cream it left the works in (not lacquer: that would shine in the cabin at night)
        c0 = f.calc_center_median(); f.smooth = True; roof = c0.z > ZL_; f.material_index = ri
        for lp in f.loops: c = lp.vert.co; lp[b.uv].uv = (c.y / 0.55, LINING[1] + (LINING[3] - LINING[1]) * abs((c.x / 0.30 + 9.5) % 2 - 1)) if roof else IP['cream']
    bm = bmesh.new(); bm.from_mesh(body.MASTER['low_ob'].data); bm.normal_update()                                                          # lower side walls
    bmesh.ops.delete(bm, geom=[fa for fa in bm.faces if not (-1.62 < fa.calc_center_median().y < 0.80) or fa.normal.z > 0.55 or fa.calc_center_median().z < 0.235 or body.arch_f(fa.calc_center_median()) < 0.14 and abs(fa.calc_center_median().x) > 0.5], context='FACES')
    bm.normal_update()
    for v in bm.verts: v.co = v.co - v.normal * 0.028
    for fa in bm.faces: fa.normal_flip()
    me = bpy.data.meshes.new('tmp2'); bm.to_mesh(me); bm.free(); me = decimated(me, 0.12); b.bm.from_mesh(me); b.adopt(); i2 = b.mi('interior')
    for f in b.last: f.material_index = i2; f.smooth = True
    b.pal(IP['dark']); return b


SCUT = 0.235                                                                  # floor


def seat_rally(b, x):
    """the driver's second-hand bucket: older than the car, foam showing at one shoulder, a strip of tape over the worst of it"""
    bucket(b, x, VINYL, VINYL, IP['tan'], 0.42)
    for s2 in (-1, 1): b.box((0.028, 0.40, 0.05), T((x + s2 * 0.150, -0.20, 0.272)), 'metal_dark'); b.box((0.010, 0.30, 0.09), T((x + s2 * 0.218, -0.22, 0.325)), 'metal_dark')
    b.sphere(1.0, T((x - 0.186, -0.498, 0.868)), 'interior', u=10, v=7, scale=(0.017, 0.013, 0.030)).pal(EP['foam']); b.box((0.052, 0.006, 0.030), T((x - 0.170, -0.470, 0.905)) @ RZ(-0.5) @ RX(-0.12) @ RY(0.35), 'interior', bevel=0.002, seg=1).pal(EP['tape'])


def seat_original(b, x):
    """the co-driver still sits on the chair the works fitted: thin legs, thin head, checked cloth"""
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
    H = Vector((x, -0.582, 1.075)); o = rounded(0.250, 0.115, 0.034, 5); Mh = T(H) @ frame(Vector((1, 0, 0)), Vector((0, 0.13, 1)).normalized(), Vector((0, 1, -0.13)).normalized(), (0, 0, 0)) @ Matrix.Diagonal((1, 1, 1, 1))
    def ring(k, z): return [Mh @ Vector((px_ * k, py_ * k, z)) for px_, py_ in o + o[:1]]
    sheet(b, [ring(0.90, -0.046), ring(0.985, -0.034), ring(1.0, -0.010), ring(0.985, 0.012), ring(0.90, 0.026)], rect=VINYL, ulen=0.5, want=lambda c: c - H); cloth(b, [[Mh @ Vector((u * 0.112, v * 0.050, 0.0265 + 0.0060 * (1 - u * u) * (1 - v * v)))for u in np.linspace(-1, 1, 7)] for v in (-1, 0, 1)], CHECK, 0.42, lambda c: Vector((0, 1, 0))); b.quad(ring(0.90, -0.046)[:-1], 'interior').orient_last(lambda c: Vector((0, -1, 0))).pal(IP['dark'])
    for s2 in (-1, 1): b.box((0.028, 0.40, 0.045), T((x + s2 * 0.165, -0.18, 0.268)), 'metal_dark'); b.tube([(x + s2 * 0.165, 0.0, 0.29), (x + s2 * 0.180, -0.02, 0.37)], 0.010, 'metal_dark', segs=6); b.tube([(x + s2 * 0.165, -0.34, 0.29), (x + s2 * 0.180, -0.34, 0.36)], 0.010, 'metal_dark', segs=6)


def cabin(b):
    zf = lambda x, y: SCUT + (0.085 if abs(x) < 0.1 else 0.0); xs = [-0.71, -0.45, -0.14, -0.09, 0.09, 0.14, 0.45, 0.71]
    b.grid([[(x, y, zf(x, y)) for x in xs] for y in (-0.76, -0.4, 0.2, 0.80)], 'interior').orient_last(UPV).pal(IP['dark']); b.grid([[(x, y, zf(x, y)) for x in xs[1:-1]] for y in (-1.62, -0.76)], 'interior').orient_last(UPV).pal(IP['dark'])
    b.grid([[(x, 0.785 + 0.02 * (z > 0.6), z) for x in (-0.72, 0, 0.72)] for z in (SCUT, 0.6, 0.85)], 'interior').orient_last(lambda q: Vector((0, -1, 0))).pal(IP['dark']); b.grid([[(x, -1.612 + 0.02 * (z > 0.8), z) for x in (-0.66, 0, 0.66)] for z in (SCUT, 0.6, 0.880)], 'interior').orient_last(lambda q: Vector((0, 1, 0))).pal(IP['dark'])
    for x in (-DRV_X, DRV_X): P = [[(x + u * 0.185, 0.02 + 0.56 * v, SCUT + 0.006 + 0.10 * max(0, v - 0.75) ** 1.2) for u in (-1, -.5, 0, .5, 1)] for v in np.linspace(0, 1, 7)]; b.grid(P, 'interior').orient_last(UPV).pal(EP['rubber'])       # rubber mats
    # back seat: folded bench, and over it a tartan rug that smells of dog
    YB, ZB_ = -0.985, 0.655; b.box((0.86, 0.42, 0.13), T((0, YB, 0.385)), 'interior', bevel=0.035).planar(VINYL, 'z'); b.box((0.86, 0.11, 0.40), T((0, YB - 0.250, 0.590)) @ RX(0.16), 'interior', bevel=0.035).planar(VINYL, 'x')
    prof = [(-0.735, 0.290), (-0.752, 0.400), (-0.790, 0.462), (-0.900, 0.462), (-1.050, 0.456), (-1.130, 0.478), (-1.170, 0.600), (-1.200, 0.745), (-1.228, 0.808), (-1.290, 0.812), (-1.330, 0.760), (-1.345, 0.640)]
    rows = smooth([(a, c, 0) for a, c in prof], 26); cloth(b, [[(u * (0.395 + 0.012 * math.sin(i * 1.3)), y + 0.005 * math.sin(u * 9 + i), z + 0.0075 * math.sin(u * 13 + i * 0.9) * math.sin(i * 0.7 + u * 2)) for u in np.linspace(-1, 1, 15)] for i, (y, z, _) in enumerate(rows)], TARTAN, 0.42, lambda c: Vector((0, 0.4, 1)) if c.y > -1.24 else Vector((0, -1, 0.6)))
    for i in range(34): u = -0.385 + 0.0233 * i; b.tube([(u, -0.734, 0.291), (u + 0.003 * math.sin(i * 2.1), -0.733, 0.262)], 0.0022, 'interior', segs=4).pal(EP[('collar', 'chalk')[i % 2]])                               # fringe
    for sx in (-1, 1):                                                       # wheel boxes in bare paint
        b.box((0.10, 0.80, 0.42), T((sx * 0.390, -1.20, 0.440)), 'paint', bevel=0.03).pal(C1); b.box((0.350, 0.80, 0.040), T((sx * 0.520, -1.20, 0.697)), 'paint', bevel=0.012).pal(C1); b.grid([[(sx * x, y, z) for y in (-0.44, -0.755)] for x, z in ((0.694, 0.45), (0.700, 0.70))], 'paint').orient_last(lambda c, sx=sx: Vector((-sx, 0, 0))).pal(C1); q = [[(sx * x, y, z) for y in (-0.44, -0.755, -1.10, -1.44)] for x, z in ((0.700, 0.70), (0.698, 0.845), (0.690, 0.868))]; b.grid(q, 'paint').orient_last(lambda c, sx=sx: Vector((-sx, 0, 0))).pal(C1)
    b.grid([[(x, y, 0.500) for x in (-0.42, 0, 0.42)] for y in (-1.60, -1.35)], 'interior').orient_last(UPV).pal(IP['dark'])                      # boot floor with a jerrican and a pair of wellingtons nobody owns up to
    can = T((0.20, -1.475, 0.655)); b.box((0.29, 0.13, 0.30), can, 'interior', bevel=0.022).pal(EP['felt']); b.box((0.20, 0.008, 0.19), can @ T(0, 0.064, -0.01), 'interior', bevel=0.003).pal(EP['felt']); b.tube([can @ Vector((-0.07, 0, 0.150)), can @ Vector((-0.065, 0, 0.178)), can @ Vector((0.04, 0, 0.178)), can @ Vector((0.045, 0, 0.150))], 0.009, 'interior', segs=8).pal(EP['felt'])
    for k in (0, 1): c = Vector((-0.17 - 0.115 * k, -1.480, 0.505)); b.tube([c, c + Vector((0, 0, 0.12)), c + Vector((0.004, -0.004, 0.255))], 1.0, 'interior', segs=14, squash=(0.052, 0.047), scale=[0.86, 0.95, 1.12]).pal(EP['felt']); b.box((0.090, 0.210, 0.030), T(c + Vector((0, 0.050, 0.008))), 'interior', bevel=0.012).pal(EP['felt'])
    P = []                                                                    # sill along the foot of the rear window
    for x in np.linspace(-0.640, 0.640, 17): yb = fl(D.gb_rear(x)); zb = fl(D.T_low(x, yb)) - 0.012; P.append([(x, yb + dy, zb + dz) for dy, dz in ((0.040, 0.030), (0.054, 0.032), (0.070, 0.026), (0.076, 0.008), (0.076, -0.040))])
    b.grid(tr(P), 'paint').orient_last(lambda c: Vector((0, 1, 1.0))).pal(C1)
    # tunnel: gear lever long and bent, handbrake, bag with sweets
    b.box((0.19, 0.60, 0.012), T((0, 0.10, 0.322)), 'interior', bevel=0.004).pal(IP['dark']); g0 = Vector((0.020, 0.235, 0.330)); lev = smooth([g0, g0 + Vector((0.0, 0.020, 0.14)), g0 + Vector((0.012, -0.035, 0.27)), g0 + Vector((0.028, -0.125, 0.375)), g0 + Vector((0.040, -0.165, 0.440))], 16); b.tube(lev, 0.0068, 'metal_bright', segs=9).pal(MP['chrome'])
    b.lathe([(0.055, 0.0), (0.056, 0.010), (0.044, 0.017), (0.049, 0.028), (0.037, 0.035), (0.041, 0.046), (0.029, 0.053), (0.031, 0.064), (0.018, 0.072), (0.010, 0.082)], T(g0 + Vector((0, 0, -0.004))), 'interior', segs=18).pal(EP['rubber'])
    kn = Vector(lev[-1]) + Vector((0.002, -0.006, 0.018)); b.sphere(0.0275, T(kn), 'interior', u=20, v=12).pal(EP['knob']); kd = (Vector((0.15, -0.55, 0.82))).normalized(); Mk = T(kn) @ align_z(kd); X = kd.cross(Vector((0, 0.3, 1))).normalized() * -1; Mk = frame(X, kd.cross(X), kd, kn); dome(b, Mk @ T(0, 0, 0.0220), 0.0160, 0.0062, D_GEAR, segs=20, rings=3)
    h0 = Vector((-0.040, -0.215, 0.335)); d = Vector((0.0, 0.93, 0.36)).normalized(); b.tube([h0, h0 + d * 0.15, h0 + d * 0.19], 0.0095, 'metal_dark', segs=9); b.tube([h0 + d * 0.16, h0 + d * 0.17, h0 + d * 0.285, h0 + d * 0.300], 0.0165, 'interior', segs=12, scale=[0.7, 1, 1, 0.75]).pal(IP['black']); b.cyl(0.0065, 0.0065, 0.016, T(h0 + d * 0.306) @ align_z(d), 'metal_bright', segs=10).pal(MP['chrome']); b.box((0.060, 0.120, 0.030), T(h0 + Vector((0, 0.03, -0.005))), 'interior', bevel=0.008).pal(EP['rubber'])
    for k, px_ in enumerate((0.215, 0.320, 0.440)):                              # pedals
        b.box((0.052 if k < 2 else 0.040, 0.012, 0.060 if k < 2 else 0.100), T((px_, 0.690, 0.360)) @ RX(-0.5), 'interior', bevel=0.004).pal(EP['rubber']); b.tube([(px_, 0.697, 0.37), (px_, 0.785, 0.52)], 0.006, 'metal_dark', segs=6)
    # fire extinguisher in front of the co-driver's seat, small and very red
    E_ = T((-0.545, 0.190, 0.292)) @ RZ(0.10) @ Z2Y; b.lathe([(0.0005, -0.150), (0.030, -0.148), (0.041, -0.138), (0.041, 0.110), (0.034, 0.132), (0.016, 0.142), (0.015, 0.158)], E_, 'interior', segs=20).pal(IP['red']); b.cyl(0.016, 0.014, 0.022, E_ @ T(0, 0, 0.168), 'metal_dark', segs=10); b.box((0.012, 0.012, 0.060), E_ @ T(0.0, 0.018, 0.185), 'metal_dark', bevel=0.003); b.lathe([(0.0416, -0.016), (0.0424, -0.012), (0.0424, 0.012), (0.0416, 0.016)], E_ @ T(0, 0, 0.040), 'metal_bright', segs=20).pal(MP['silver'])
    seat_rally(b, DRV_X); seat_original(b, -DRV_X); b.done(sharp=42)


# ------------------------------------------------------------------ the dashboard: a shelf, a square box with two dials, and holes
YF = lambda x: 0.4350 - 0.022 * (abs(x) / 0.70) ** 2.4                       # face of the shelf in plan
CR = 0.8880                                                                  # height of the shelf
DIALS = {'needle_rpm': (DRV_X - 0.0720, 0.9290, 0.0570), 'needle_speed': (DRV_X + 0.0720, 0.9290, 0.0570)}      # x, z, radius
FT = math.tan(rad(10)); BY = 0.4080                                          # panel of the binnacle


def pod(x, z): return facing((x, BY - (0.929 - z) * FT, z), 10)
def board(x, z, tilt=8): a = abs(x) / 0.70; slope = -0.022 * 2.4 / 0.70 * a ** 1.4 * (1 if x > 0 else -1); return facing((x, YF(x) - 0.006 - (CR - z) * math.tan(rad(tilt)), z), tilt, math.degrees(math.atan(slope)))


def dashboard(b):
    xs = np.concatenate([np.linspace(-0.708, -0.30, 9), np.linspace(-0.25, 0.56, 16), np.linspace(0.60, 0.708, 5)]); far, roll, face_, belly = [], [], [], []
    for x in xs:
        yg = max(fl(D.gb_front(min(abs(x), 0.72))) - 0.020, YF(x) + 0.05); zg = min(fl(D.T_low(x, yg)) - 0.004, CR - 0.004); y0 = YF(x)
        far.append([(x, yg, zg), (x, yg - 0.02, under_glass(x, yg - 0.02, CR - 0.003)), (x, (yg + y0) / 2, under_glass(x, (yg + y0) / 2, CR - 0.001)), (x, y0 + 0.026, CR)])
        roll.append([(x, y0 + 0.026, CR), (x, y0 + 0.010, CR + 0.0035), (x, y0 - 0.001, CR + 0.0030), (x, y0 - 0.0085, CR - 0.0040), (x, y0 - 0.0105, CR - 0.0140), (x, y0 - 0.0070, CR - 0.0215), (x, y0 - 0.0005, CR - 0.0240)])
        z0 = CR - 0.0240; f0 = y0 - 0.0005; face_.append([(x, f0, z0), (x, f0 - 0.0010, z0 - 0.045), (x, f0 - 0.0035, 0.760)]); belly.append([(x, f0 - 0.0035, 0.760), (x, f0 - 0.004, 0.752), (x, f0 + 0.002, 0.745), (x, f0 + 0.075, 0.735), (x, f0 + 0.12, 0.62)])
    sheet(b, tr(far), rect=VINYL, ulen=0.42, want=lambda c: Vector((0, -0.4, 1))); sheet(b, tr(roll), rect=VINYL, ulen=0.42, want=lambda c: Vector((0, -0.7, 1)) if c.z > CR - 0.012 else Vector((0, -1, -0.2))); sheet(b, tr(face_), rect=VINYL, ulen=0.42, want=BACK); sheet(b, tr(belly), rect=VINYL, ulen=0.42, want=lambda c: Vector((0, -1, -0.6)))
    # the crack in the shelf, and the tape that stops it from growing
    ck = [(-0.128, 0.585), (-0.139, 0.560), (-0.131, 0.532), (-0.146, 0.505), (-0.140, 0.478), (-0.152, 0.462)]; b.tube([(x, y, under_glass(x, y, CR) + 0.0006) for x, y in ck], 1.0, 'trim', segs=4, squash=(0.0006, 0.0014))
    for (x, y), a, l in (((-0.139, 0.545), 0.22, 0.110), ((-0.146, 0.492), -0.10, 0.125)):
        P = [[(x + math.cos(a) * u * l / 2 - math.sin(a) * v * 0.0115, y + math.sin(a) * u * l / 2 + math.cos(a) * v * 0.0115, CR + 0.0014 + (0.0008 if abs(v) < 1 else 0)) for u in np.linspace(-1, 1, 7)] for v in (-1, 0, 1)]; b.grid(P, 'interior').orient_last(UPV).pal(EP['tape'])
    # ---- the square box in front of the driver
    a, z0, z1, rc = 0.1490, 0.8600, 0.9985, 0.011; yq = BY - 0.004; o = [(-a, z0), (-a, z1 - rc)] + [(-a + rc - rc * math.cos(q), z1 - rc + rc * math.sin(q)) for q in np.linspace(0, math.pi / 2, 4)[1:]] + [(a - rc + rc * math.sin(q), z1 - rc + rc * math.cos(q)) for q in np.linspace(0, math.pi / 2, 4)] + [(a, z0)]; cz = 0.93; P = []
    for y, d in ((yq, 0.0075), (yq - 0.030, 0.0065), (yq - 0.0345, 0.0035), (yq - 0.0355, 0.0), (yq - 0.0340, -0.0025), (yq - 0.0280, -0.0035), (yq + 0.040, -0.0035), (0.505, -0.002)):
        row = []
        for x, z in o: L_ = math.hypot(x, z - cz) or 1; top = z > z0 + 0.001; row.append((DRV_X + x - x / a * d, y - (0.012 * (z - z0) / (z1 - z0) if y < 0.42 else 0.0), under_glass(DRV_X + x, y, z - (d if top else 0) * (1 if z > z1 - rc - 1e-6 else 0.0), 0.010)))
        P.append(row)
    mid = Vector((DRV_X, 0, cz)); inn = lambda c: Vector((mid.x - c.x, 0, mid.z - c.z)); outw = lambda c: Vector((c.x - mid.x, 0, c.z - mid.z + 0.02))
    sheet(b, P[:3], rect=VINYL, ulen=0.42, want=inn); sheet(b, P[2:6], rect=VINYL, ulen=0.42, want=lambda c: Vector((0, -1, 0)) + outw(c)); sheet(b, P[5:], rect=VINYL, ulen=0.42, want=outw); b.grid([[p for p in P[7]], [(p[0], p[1] + 0.001, CR - 0.02) for p in P[7]]], 'interior').orient_last(lambda c: Vector((0, 1, 0))).pal(IP['dark'])
    M = pod(DRV_X, 0.9290); slab(b, M, rounded(2 * a - 0.013, 0.126, 0.006, 3), -0.020, 0.0, 'interior', None, bevel=0.001, rect=VINYL, ulen=0.42)
    for node, rect in (('needle_rpm', D_TACH), ('needle_speed', D_SPEED)): x, z, r_ = DIALS[node]; dial(b, pod(x, z), r_, rect, ring='silver', segs=44, depth=0.008, k=1.055)
    for k in (0, 1): b.lathe([(0.0042, 0), (0.0042, 0.010), (0.0034, 0.0115), (0.0003, 0.0118)], M @ T(0, 0.046 - 0.092 * k, 0), 'interior', segs=12).pal(IP['black'])
    # strip of warning lamps under it; one has been on since 1991, so somebody has put a plaster over it
    M = facing((DRV_X, YF(DRV_X) - 0.0070, 0.8445), 8); slab(b, M, rounded(0.224, 0.0290, 0.004), -0.004, 0.0030, 'interior', IP['black'], bevel=0.0015); plate(b, M @ T(0, 0, 0.0034), 0.212, 0.0232, (D_WARN[0], D_WARN[1] + 0.003, D_WARN[2], D_WARN[3] - 0.003)); q = M @ T(0.0365, 0.0045, 0.0042) @ RZ(0.42)
    b.box((0.044, 0.0125, 0.0010), q, 'interior', bevel=0.0004, seg=1).pal(EP['snout']); b.box((0.0125, 0.0105, 0.0004), q @ T(0, 0, 0.0008), 'interior').pal(EP['chalk'])
    # ---- middle: heater levers, the hole where the radio was, label tape, sticky note
    M = board(0.030, 0.8260); slab(b, M, rounded(0.178, 0.076, 0.004), -0.003, 0.0022, 'interior', IP['black'], bevel=0.0012); plate(b, M @ T(0, 0, 0.0026), 0.168, 0.0700, D_HEAT)
    for k, (y, u) in enumerate(((0.0143, 0.62), (-0.0066, 0.28), (-0.0273, 0.94))):
        x = -0.055 + 0.113 * u; b.box((0.0100, 0.0030, 0.010), M @ T(x, y - 0.0015, 0.006), 'metal_dark')
        if k == 1: b.lathe([(0.0030, 0.0), (0.0068, 0.002), (0.0075, 0.008), (0.0055, 0.0120), (0.0003, 0.0128)], M @ T(x, y - 0.0015, 0.010), 'interior', segs=14).pal(EP['wood'])                      # this knob has been a cork for years
        else: b.box((0.0150, 0.0100, 0.0095), M @ T(x, y - 0.0015, 0.0145), 'interior', bevel=0.0025).pal(EP['chalk'])
    M = board(0.030, 0.7600 - 0.0260, 0); fr = rounded(0.196, 0.062, 0.004); M = facing((0.030, YF(0.03) - 0.018, 0.7230), 4)                              # box under the shelf with an empty slot
    slab(b, M, rounded(0.226, 0.092, 0.006), -0.090, -0.002, 'interior', None, bevel=0.003, rect=VINYL, ulen=0.42); R = lambda w, h, z: [M @ Vector((x, y, z)) for x, y in rounded(w, h, 0.003, 2) + rounded(w, h, 0.003, 2)[:1]]
    b.grid([R(0.226 - 0.006, 0.092 - 0.006, -0.0018), R(0.186, 0.054, -0.0012), R(0.182, 0.050, -0.0025), R(0.180, 0.048, -0.045)], 'interior').orient_last(lambda c: M.to_3x3() @ Vector((0, 0, 1)) + (M.translation - c) * 6).pal(IP['dark']); plate(b, M, 0.182, 0.050, DP['black'] * 2, z=-0.044)
    for k, (c, x0) in enumerate((('red', -0.050), ('orange', -0.034), ('green', -0.020), ('grey', 0.046))): b.tube(smooth([M @ Vector((x0, 0.012 - 0.006 * k, -0.040)), M @ Vector((x0 + 0.010, -0.004, -0.010)), M @ Vector((x0 + 0.022, -0.026 - 0.004 * k, 0.012)), M @ Vector((x0 + 0.016 + 0.01 * k, -0.046 - 0.006 * k, 0.010 + 0.004 * k))], 10), 0.0013, 'dash', segs=5).pal(DP[c])
    for k in (0, 1): plate(b, M @ T(0.004, 0.0375, 0.0) @ RZ(0.012), 0.104, 0.0145, D_TAPE1, z=-0.0008) if k == 0 else None
    M = board(-0.150, 0.8230); g = M @ RZ(-0.09); P = [[g @ Vector((x, y, 0.0015 + 0.010 * max(0, -y / 0.033) ** 2.0 + 0.002 * (x / 0.03) ** 2)) for x in np.linspace(-0.0330, 0.0330, 5)] for y in np.linspace(-0.0330, 0.0330, 6)]; Mi = g.inverted(); b.grid(P, 'dash', uvfn=lambda c: (D_NOTE[0] + (D_NOTE[2] - D_NOTE[0]) * min(1, max(0, (Mi @ c).x / 0.066 + .5)), D_NOTE[1] + (D_NOTE[3] - D_NOTE[1]) * min(1, max(0, (Mi @ c).y / 0.066 + .5)))).orient_last(BACK)
    M = board(-0.435, 0.8210); slab(b, M, rounded(0.300, 0.082, 0.006), -0.004, 0.0030, 'interior', None, bevel=0.002, rect=VINYL, ulen=0.42); b.box((0.050, 0.012, 0.008), M @ T(0, 0.030, 0.0055), 'interior', bevel=0.003).pal(IP['black']); plate(b, M @ T(0.070, -0.022, 0.0032), 0.108, 0.036, D_PLATE2); plate(b, M @ T(-0.075, -0.024, 0.0032) @ RZ(0.03), 0.120, 0.0200, D_TAPE2)                         # glove box
    # knobs right of the wheel: wipers, lamps, choke pulled out
    for k, (x, z, out_, c) in enumerate(((0.545, 0.838, 0.012, 'black'), (0.590, 0.838, 0.012, 'black'), (0.5675, 0.800, 0.034, 'black'))): M = board(x, z); b.cyl(0.0035, 0.0035, out_, M @ T(0, 0, out_ / 2), 'metal_bright', segs=8).pal(MP['chrome']); b.lathe([(0.0105, 0.0), (0.0120, 0.003), (0.0112, 0.010), (0.0085, 0.0135), (0.0003, 0.0145)], M @ T(0, 0, out_), 'interior', segs=18).pal(IP[c])
    for sx, x in ((1, 0.655), (-1, -0.655)): vent(b, board(x, 0.8300) @ T(0, 0, 0.002), 0.0290, ring='gun', slats=4)
    # column, stalks, ignition
    b.lathe([(0.024, -0.026), (0.030, -0.040), (0.033, -0.090), (0.036, -0.175)], WHEEL, 'interior', segs=18).pal(IP['black'])
    for sx in (-1, 1): p = [Vector((sx * 0.028, 0.0, -0.060)), Vector((sx * 0.080, 0.008, -0.056)), Vector((sx * 0.132, 0.014, -0.046))]; b.tube([WHEEL @ q for q in p], 0.0042, 'interior', segs=8, scale=[1, 1, 1.35]).pal(IP['black']); b.sphere(0.0068, T(WHEEL @ p[2]), 'interior', u=10, v=6).pal(IP['black'])
    key = WHEEL @ Vector((0.040, -0.030, -0.085)); b.cyl(0.0095, 0.0095, 0.022, T(key) @ Z2X, 'metal_dark', segs=12); b.box((0.016, 0.003, 0.018), T(key + Vector((0.020, 0, 0))), 'metal_bright', bevel=0.001).pal(MP['silver']); b.tube(smooth([key + Vector((0.026, 0, -0.006)), key + Vector((0.030, -0.004, -0.030)), key + Vector((0.029, -0.004, -0.052))], 6), 0.0012, 'metal_bright', segs=4).pal(MP['chrome']); b.sphere(1.0, T(key + Vector((0.029, -0.004, -0.066))), 'interior', u=12, v=8, scale=(0.012, 0.012, 0.0145)).pal(IP['red']); b.tube([key + Vector((0.029, -0.004, -0.052)), key + Vector((0.031, -0.002, -0.046))], 0.0014, 'interior', segs=5).pal(EP['wood'])      # an apple for a key ring
    # certificate disc in the corner of the windscreen
    x, y = -0.520, 0.480; p, n = top_pt(x, y, 'gh'); Z = -n; X = Vector((1, 0, 0)); X = (X - Z * X.dot(Z)).normalized(); M = frame(X, Z.cross(X), Z, p + Z * 0.0060); disc(b, M, 0.0370, D_DISC, 0.0, 28); disc(b, M @ RY(math.pi), 0.0370, DP['cream'] * 2, 0.0004, 28)
    dog(b)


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


def dog(b):
    """a small brown dog that agrees with everything; it looks at the driver"""
    base = Vector((-0.300, 0.498, under_glass(-0.30, 0.498, CR) + 0.0010)); M = T(base) @ RZ(rad(-148)) @ Matrix.Scale(1.12, 4)              # +y is where it looks
    b.box((0.060, 0.092, 0.006), M @ T(0, -0.004, 0.003), 'interior', bevel=0.003).pal(EP['felt'])
    B_ = [ell((0, -0.014, 0.030), (0.019, 0.034, 0.018)), ell((0, 0.012, 0.036), (0.016, 0.016, 0.020), RX(0.4)), ell((0, -0.044, 0.026), (0.015, 0.013, 0.017))]
    for sx in (-1, 1): B_ += [ell((sx * 0.0115, 0.018, 0.014), (0.0062, 0.0068, 0.016)), ell((sx * 0.0120, 0.025, 0.0085), (0.0066, 0.010, 0.0050)), ell((sx * 0.0135, -0.040, 0.014), (0.0070, 0.0100, 0.014)), ell((sx * 0.0135, -0.030, 0.0085), (0.0066, 0.012, 0.0050))]
    B_ += [ell((0, -0.0585 - 0.004 * k, 0.034 + 0.0062 * k), (0.0046 - 0.0004 * k,) * 3) for k in range(5)]; add_mesh(b, tmp_solid(B_, 0.0016, 1500), M, lambda c: EP['snout'] if c.y > 0.017 and c.z < 0.042 and abs(c.x) < 0.0085 else EP['dog'])
    N = M @ T(0, 0.024, 0.056) @ RX(rad(-9)) @ RY(rad(7)); H = [ell((0, 0.002, 0.012), (0.0185, 0.0205, 0.0180)), ell((0, 0.021, 0.0055), (0.0105, 0.0150, 0.0095)), ell((0, -0.008, 0.002), (0.0110, 0.0110, 0.0120))]; add_mesh(b, tmp_solid(H, 0.0014, 1000), N, lambda c: EP['snout'] if c.y > 0.0175 and c.z < 0.0145 else EP['dog'])
    for sx in (-1, 1): E_ = [ell((sx * 0.0190, -0.002, 0.0110), (0.0050, 0.0085, 0.0165), RY(sx * -0.24)), ell((sx * 0.0145, -0.002, 0.0235), (0.0072, 0.0075, 0.0052))]; add_mesh(b, tmp_solid(E_, 0.0013, 360), N, lambda c: EP['nose'] if c.z < 0.004 else EP['wood'])
    for sx in (-1, 1): b.sphere(0.0036, N @ T(sx * 0.0082, 0.0185, 0.0178), 'interior', u=10, v=7).pal(EP['nose']); b.sphere(0.0011, N @ T(sx * 0.0082 + 0.0010, 0.0215, 0.0192), 'interior', u=6, v=4).pal(EP['dot'])
    b.sphere(1.0, N @ T(0, 0.0350, 0.0090), 'interior', u=10, v=7).move_last(N @ T(0, 0.0350, 0.0090) @ Matrix.Diagonal((0.0046, 0.0036, 0.0036, 1)) @ (N @ T(0, 0.0350, 0.0090)).inverted()).pal(EP['nose'])
    b.lathe([(0.0150, -0.0030), (0.0162, -0.0024), (0.0162, 0.0024), (0.0150, 0.0030)], M @ T(0, 0.0165, 0.0510) @ RX(-0.35), 'interior', segs=20).pal(EP['collar']); b.lathe([(0.0042, -0.0006), (0.0042, 0.0006), (0.0003, 0.0008)], M @ T(0, 0.0330, 0.0440) @ RX(-1.4), 'metal_bright', segs=12).pal(MP['gold'])


def felt_die(b, c, e, R, spin):
    M = T(c) @ R; b.box((e, e, e), M, 'interior', bevel=e * 0.10, seg=3).pal(EP['felt']); k = 0.255 * e; P = {1: [(0, 0)], 2: [(-k, k), (k, -k)], 3: [(-k, k), (0, 0), (k, -k)]}; P[4] = [(sx * k, sy * k) for sx in (-1, 1) for sy in (-1, 1)]; P[5] = P[4] + [(0, 0)]; P[6] = [(sx * k, sy * k) for sx in (-1, 1) for sy in (-1, 0, 1)]
    for n, Q in ((3, Matrix()), (4, RY(math.pi)), (6, RX(-math.pi / 2)), (1, RX(math.pi / 2)), (2, RY(math.pi / 2)), (5, RY(-math.pi / 2))):
        for u, v in P[n]: b.lathe([(e * 0.095, 0.0), (e * 0.088, 0.0007), (0.0002, 0.0010)], M @ Q @ T(u, v, e / 2), 'interior', segs=10).pal(EP['dot'])


def mirror_inside(b):
    M = facing((0.075, 0.170, 1.2350), -4.0, 24); w, h = 0.176, 0.050; o = rounded(w, h, 0.0100, 5); slab(b, M @ RY(math.pi), o, -0.002, 0.020, 'interior', IP['black'], bevel=0.009, steps=3); b.tube([M @ Vector((x, y, 0.0022)) for x, y in o + o[:1]], 0.0022, 'trim', segs=6, caps=False); q = rounded(w - 0.004, h - 0.004, 0.0085, 5); n = M.to_3x3() @ Vector((0, 0, 1))
    b.grid([[M @ Vector((x * f, y * f, 0.0024 + 0.0022 * (1 - (x * f / w * 2) ** 2) * (1 - (y * f / h * 2) ** 2))) for x, y in q + q[:1]] for f in (1, 0.75, 0.5, 0.25, 0.001)], 'mirror'); b.orient_last(lambda c: n); top = M @ Vector((0, 0.012, -0.018)); p, n2 = top_pt(0.055, 0.075, 'gh'); foot = p - n2 * 0.012; b.sphere(0.0090, T(top), 'interior', u=12, v=8).pal(IP['black']); b.tube(smooth([top, top.lerp(foot, 0.5) + Vector((0, 0.010, 0)), foot], 8), 0.0048, 'interior', segs=8).pal(IP['black']); b.lathe([(0.018, 0.0), (0.018, 0.003), (0.012, 0.006), (0.0004, 0.0065)], T(foot) @ align_z(-n2), 'interior', segs=16).pal(IP['black'])
    # two dice of green felt on one string, over the neck of the mirror; they hang left of it, clear of the road ahead
    e = 0.040; knot = top + Vector((-0.010, 0.0, -0.004)); A_, B_ = Vector((-0.012, 0.205, 1.1160)), Vector((-0.062, 0.212, 1.0880))
    for c, R in ((A_, RZ(0.5) @ RY(0.62) @ RX(0.60)), (B_, RZ(-0.25) @ RY(-0.55) @ RX(0.70))): felt_die(b, c, e, R, 0); up = max(((R @ Vector((sx, sy, sz))) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)), key=lambda v: v.z); f = c + up * e * 0.44; b.tube(smooth([f, f.lerp(knot, 0.5) + Vector((0.004, 0, -0.004)), knot], 10), 0.0013, 'interior', segs=5).pal(EP['chalk']); b.sphere(0.0030, T(f), 'interior', u=8, v=5).pal(EP['chalk'])
    b.lathe([(0.0062, -0.002), (0.0070, 0.0), (0.0062, 0.002)], T(top.lerp(foot, 0.10)) @ align_z(foot - top), 'interior', segs=12).pal(EP['chalk'])


def doors_inside(b):
    """bare painted metal: a frame with holes in it, window winder, a loop of webbing to pull at. The driver's door is blue inside too"""
    for sx in (-1, 1):
        cc = C2 if sx > 0 else C1; nx = Vector((-sx, 0, 0)); yR = [0.600, 0.45, 0.30, 0.15, 0.0, -0.15, -0.30, -0.418]; IN = lambda y, z: 0.050 if z > 0.8 else 0.056
        rail, card = [], []
        for y in yR: xg = fl(D.gb_side(y)); z0 = body.ZB(y) + 0.006; rail.append([(sx * (xg + dx), y, z0 + dz) for dx, dz in ((-0.002, -0.004), (-0.012, 0.002), (-0.028, 0.002), (-0.036, -0.003), (-0.039, -0.012), (-0.039, -0.052))])
        b.grid(tr(rail), 'paint').orient_last(lambda c, sx=sx: Vector((-sx, 0, 1.2))).pal(cc); xa = lambda y: fl(D.gb_side(y)) - 0.039; xi = lambda y: fl(D.side_x(y)) - 0.058
        q = [[(sx * (xa(y) if z > 0.79 else xi(y)), y, z) for y in yR] for z in (0.812, 0.796, 0.700, 0.55, 0.42, 0.300)]; b.grid(q, 'paint').orient_last(lambda c, nx=nx: nx).pal(cc)
        for y0, z0, w, h in ((0.385, 0.585, 0.300, 0.165), (0.040, 0.585, 0.260, 0.165), (0.385, 0.385, 0.300, 0.110), (0.040, 0.385, 0.260, 0.110)):                      # openings of the inner panel: dark, with a pressed rim
            Mo = frame(Vector((0, -sx, 0)), Vector((0, 0, 1)), nx, (sx * (xi(y0) - 0.0006), y0, z0)); o = rounded(w, h, 0.030, 4); b.grid([[Mo @ Vector((u * k, v * k2, z)) for u, v in o + o[:1]] for k, k2, z in ((1.0, 1.0, 0.0), (0.985, 0.970, 0.0040), (0.965, 0.935, 0.0040), (0.955, 0.915, 0.0012))], 'paint').orient_last(lambda c, nx=nx: nx).pal(cc); b.quad([Mo @ Vector((u * 0.957, v * 0.918, 0.0010)) for u, v in o], 'interior').orient_last(lambda c, nx=nx: nx).pal(IP['black'])
        yw, zw = 0.215, 0.690; H = frame(Vector((0, -sx, 0)), Vector((0, 0, 1)), nx, (sx * xi(yw), yw, zw)); b.lathe([(0.026, 0.0), (0.026, 0.004), (0.018, 0.010), (0.011, 0.014), (0.0004, 0.0145)], H, 'metal_bright', segs=20).pal(MP['chrome']); a = 0.7 if sx > 0 else 2.3; tip = Vector((0.092 * math.cos(a), 0.092 * math.sin(a), 0.020))                                    # window winder
        b.tube([H @ Vector((0, 0, 0.012)), H @ (tip * 0.5 + Vector((0, 0, 0.006))), H @ tip], 1.0, 'metal_bright', segs=8, squash=(0.0070, 0.0035)).pal(MP['chrome']); b.lathe([(0.0050, 0.0), (0.0105, 0.004), (0.0110, 0.018), (0.0085, 0.024), (0.0003, 0.025)], H @ T(tip), 'interior', segs=14).pal(IP['black'] if sx > 0 else IP['red'])
        q = [Vector((sx * (xi(y) - h), y, z)) for y, z, h in ((-0.090, 0.768, 0.0), (-0.110, 0.762, 0.020), (-0.185, 0.752, 0.034), (-0.260, 0.762, 0.020), (-0.280, 0.768, 0.0))]; b.tube([tuple(v) for v in smooth(q, 12)], 1.0, 'harness', segs=6, squash=(0.0135, 0.0018)); [b.cyl(0.0090, 0.0080, 0.0040, T(e + nx * 0.002) @ align_z(nx), 'metal_bright', segs=12).pal(MP['silver']) for e in (q[0], q[-1])]
        Hh = Vector((sx * xi(-0.30), -0.340, 0.712)); b.box((0.006, 0.060, 0.036), T(Hh), 'interior', bevel=0.003).pal(IP['black']); b.box((0.010, 0.040, 0.012), T(Hh + nx * 0.008), 'metal_bright', bevel=0.003).pal(MP['chrome'])


def window_frames(b):
    bvh = body.MASTER['gh'][0]; ray_ = lambda o, d: bvh.ray_cast(Vector(o), Vector(d))[0]
    P = [ray_((x, 3, z), (0, -1, 0)) for x, z in trace_edge(lambda x, z: body.f_windscreen(Vector((x, 0.5, z))), 0.0, 1.10, -24, 204, -0.0085)]; bead(b, bvh, [p for p in P if p is not None], (0, 0.50, 1.10), (0, -0.25, 1.06), IP['black'], w=0.018, flange=0.030, deep=0.0040)
    P = [ray_((x, -3, z), (0, 1, 0)) for x, z in trace_edge(lambda x, z: body.f_backlight(Vector((x, -1.6, z))), 0.0, 1.12, -90, 270, -0.0060, tol=0.0010, far=0.12)]; bead(b, bvh, [p for p in P if p is not None], (0, -1.55, 1.12), (0, -0.6, 1.06), IP['black'], w=0.018, flange=0.030, deep=0.0040)
    for sx in (-1, 1):
        for f, c, a0, a1 in ((body._ffg, (0.02, 1.02), -40, 220), (body._frg, (-0.92, 1.08), 0, 360)):
            P = [ray_((sx * 3, y, z), (-sx, 0, 0)) for y, z in trace_edge(f, *c, a0, a1, 0.0005)]; bead(b, bvh, [p for p in P if p is not None], (sx * 0.68, *c), (0, -0.05 if c[0] > -0.5 else -0.5, 1.06), IP['black'], w=0.014, flange=0.018 if c[0] > -0.5 else 0.014, deep=0.0040)


def cage(b):
    """a plain hoop behind the seats with two stays, bent by somebody who also makes gates"""
    R = 0.0200; YH = -0.640; rz = lambda x, y: fl(D.T_roof(x, y)) - 0.044
    for sx in (-1, 1): b.box((0.090, 0.110, 0.008), T((sx * 0.600, YH, SCUT + 0.006)), 'metal_dark'); ht = Vector((sx * 0.480, YH, rz(0.48, YH) - 0.012)); b.tube([ht + Vector((0, -0.01, -0.02)), (sx * 0.500, -1.02, 1.040), (sx * 0.500, -1.375, 0.730)], R * 0.9, 'cage', segs=10)
    b.tube(smooth([(-0.625, YH, SCUT), (-0.625, YH, 0.80), (-0.592, YH, 1.10), (-0.535, YH, 1.255), (-0.425, YH, rz(0.42, YH)), (0, YH, rz(0, YH)), (0.425, YH, rz(0.42, YH)), (0.535, YH, 1.255), (0.592, YH, 1.10), (0.625, YH, 0.80), (0.625, YH, SCUT)], 36), R, 'cage', segs=12); b.tube([(-0.615, YH, 0.885), (0.615, YH, 0.885)], R * 0.9, 'cage', segs=10)
    tubeuv(b, smooth([(0.140, YH, rz(0.14, YH)), (0.42, YH, rz(0.42, YH)), (0.530, YH, 1.262), (0.588, YH, 1.115)], 12), 0.0285, rect=VINYL, ulen=0.30, segs=12)                          # foam where the driver's helmet goes


def cockpit(): b = MB('interior'); dashboard(b); window_frames(b); doors_inside(b); cage(b); mirror_inside(b); b.done(sharp=40)


# ------------------------------------------------------------------ wheel, needles, hands
def steering_wheel():
    b = MB('steering_wheel'); M = WHEEL; NODE_MATRIX['steering_wheel'] = M; NODE_MATRIX['hands'] = M; at = lambda a, r=RIM, z=0.0: Vector((r * math.cos(rad(a)), r * math.sin(rad(a)), z))
    tubeuv(b, [M @ at(a) for a in np.linspace(0, 360, 61)[:-1]], RT, rect=TOWEL, ulen=0.42, segs=12, up=COL, closed=True)                                                     # a towelling cover, laced along the inside
    ins = lambda s: RIM - RT * math.cos(s); stitch(b, [M @ at(a, ins(0.25), RT * math.sin(0.25)) for a in np.linspace(0, 360, 90)], lambda c: (HUB - c).normalized() * 0.95 + COL * 0.25, step=0.0165, l=0.0135, w=0.0024, h=0.0014, slant=0.75, uv=EP['wood'])
    hz = lambda f: -0.0230 + 0.0230 * fl(sstep(0.10, 0.98, f))
    for a in (-9.0, 189.0):                                                     # two thin spokes, hanging a little like a moustache
        P = []; Mi = M @ RZ(rad(a))
        for r in np.linspace(0.034, RIM - 0.004, 11): f = (r - 0.034) / (RIM - 0.038); w = 0.0150 - 0.0045 * f; z = hz(f); P.append([Mi @ Vector((r, y, z + dz)) for y, dz in ((-w, -0.0030), (-w, 0.0004), (-w + 0.0022, 0.0024), (0.0, 0.0030), (w - 0.0022, 0.0024), (w, 0.0004), (w, -0.0030))])
        sheet(b, P, rect=VINYL, ulen=0.30, want=COL, swap=True); b.grid([[q[0], q[-1]] for q in P], 'interior').orient_last(lambda c: -COL).pal(IP['black'])
    o = [(0.047 * math.cos(rad(t)) * (1.18 if abs(math.cos(rad(t))) > 0.3 else 1.0), 0.041 * math.sin(rad(t))) for t in range(0, 360, 12)]; slab(b, M @ T(0, 0, -0.030), o, 0.0, 0.0190, 'interior', None, bevel=0.007, rect=VINYL, ulen=0.42, steps=3); dome(b, M @ T(0, 0, -0.0110), 0.0230, 0.0040, D_EMBLEM); b.lathe([(0.040, -0.030), (0.028, -0.034), (0.026, -0.060)], M, 'interior', segs=18).pal(IP['black']); b.done(sharp=40)


def needles():
    for node, (x, z, r) in DIALS.items(): M = pod(x, z); NODE_MATRIX[node] = M; b = MB(node); needle(b, M, r, 225, DP['orange'], hub='black', wide=0.0040, lift=0.0042); b.done(sharp=40)


GLOVES = dict(palm=('interior', HIDE), back=('interior', KNIT), pad=('interior', HIDE), thread=IP['cream'], strap=('interior', IP['tan']), button='gold', band=SPAL['suit'], sleeve=SPAL['suit'])


def hands():
    """string-back driving gloves, a present from a grandmother; ten to two, as taught"""
    b = MB('hands')
    for sx in (1, -1): glove(b, WHEEL, RIM, RT, sx, 27, Vector((DRV_X + sx * 0.270, -0.205, 0.720)), GLOVES)
    b.done(sharp=50)


def person(node, x, driver):
    b = MB(node); hip = Vector((x, -0.285, 0.440)); sh = Vector((x, -0.400, 0.872)); head = Vector((x, -0.318, 1.095)); NODE_MATRIX[node] = T(hip); su = SPAL['suit']
    b.tube([hip + Vector((0, 0.02, -0.02)), hip + Vector((0, -0.04, 0.16)), (hip + sh) / 2 + Vector((0, 0, 0.06)), sh + Vector((0, 0.0, -0.03)), sh + Vector((0, 0.03, 0.05))], 1.0, 'suit', segs=14, squash=(0.180, 0.112), scale=[0.9, 0.95, 1.0, 1.04, 0.6]).pal(su)
    b.tube([sh + Vector((0, 0.04, 0.04)), head + Vector((0, 0.0, -0.10))], 0.056, 'suit', segs=10).pal(SPAL['red' if not driver else 'black'])
    Mh = T(head) @ RX(-0.05); b.sphere(1.0, Mh, 'helmet', u=28, v=18, scale=(0.126, 0.146, 0.136))                                                                      # open helmets with a peak and goggles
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
    b = liner(); cabin(b); cockpit(); steering_wheel(); needles(); hands(); person('crew_driver', DRV_X, True); person('crew_codriver', -DRV_X, False)
