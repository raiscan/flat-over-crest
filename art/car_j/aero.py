"""Everything that stands off the core body of the Baram: arch boxes, side scoops, splitter, flicks, sill boards, diffuser, wings."""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix
import design as D
import body
from builder import *
from common import sstep, softramp, get_mat
import layout as LY
from parts_wheel import NODE_ORIGIN

fl = float
XW, YW, ZW, R0 = D.XW, D.YW, D.ZW, D.RA
rad = math.radians
OUT = lambda sx: (lambda c: Vector((sx, 0, 0)))
UP = lambda c: Vector((0, 0, 1))
DN = lambda c: Vector((0, 0, -1))
FW = lambda c: Vector((0, 1, 0))
BW = lambda c: Vector((0, -1, 0))


def lerp(a, b, t): return a + (b - a) * t


def solid(b, rings, mat, closed=True, caps=True):
    """closed skin over equal rings, turned outwards"""
    def fn():
        vs = [[b.bm.verts.new(Vector(p)) for p in r] for r in rings]; n = len(rings[0])
        for i in range(len(rings) - 1):
            for j in range(n if closed else n - 1):
                k = (j + 1) % n; b.bm.faces.new([vs[i][j], vs[i][k], vs[i + 1][k], vs[i + 1][j]])
        if caps and closed: b.bm.faces.new(vs[0][::-1]); b.bm.faces.new(vs[-1])
    b._run(fn, mat); bmesh.ops.recalc_face_normals(b.bm, faces=b.last)
    for f in b.last: f[b.fixed] = 1
    return b


def tint(b, k):
    """the last faces take a plain field of the atlas: first, second or third colour"""
    import layout
    u, v = layout.SW[k]; return b.pal((-1.0 - u, v))


def chart(b, fn):
    """fixed places in the atlas for the last faces: fn(corner, normal of the face, middle of the face) -> (u, v)"""
    for f in b.last:
        f.normal_update(); n = f.normal.copy(); m = f.calc_center_median()
        for lp in f.loops: u, v = fn(lp.vert.co, n, m); lp[b.uv].uv = (-1.0 - u, v)
    return b


def plate_yz(b, x, poly, t, mat, bev=0.0015):
    """flat plate standing in the y-z plane, slightly bevelled edges"""
    from common import offset_poly
    q = offset_poly(poly, -bev); h = t / 2
    solid(b, [[(x - h, y, z) for y, z in q], [(x - h + bev, y, z) for y, z in poly], [(x + h - bev, y, z) for y, z in poly], [(x + h, y, z) for y, z in q]], mat)


def path(pts, step):
    """polyline with every corner kept; returns points and the running index of each corner"""
    out = []; idx = []
    for (a, b) in zip(pts, pts[1:]):
        idx.append(len(out)); n = max(1, int(round(math.dist(a, b) / step)))
        for k in range(n): out.append((lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)))
    idx.append(len(out)); out.append(pts[-1]); return out, idx


def core_x(y, z):
    """how far out the body (or the glasshouse) reaches at this place"""
    best = 0.0
    for mk in ('low', 'gh'):
        p, _ = side_pt(1, y, z, mk)
        if p is not None: best = max(best, p.x)
    return best


def xface(y, z, front):
    yc = YW if front else -YW
    return D.XFACE - 0.0035 * ((y - yc) / 0.45) ** 2 - 0.045 * max(0.0, z - 0.60) - 0.05 * max(0.0, 0.33 - z)


SLAT = (1.050, 1.590)          # louvres in the top of the front boxes
F_OUT = [(1.768, 0.168), (1.776, 0.400), (1.776, 0.622), (1.694, 0.826), (SLAT[1], 0.828), (SLAT[0], 0.840), (0.846, 0.844), (0.838, 0.832), (0.880, 0.205)]
R_OUT = [(-0.850, 0.205), (-0.800, 0.470), (-0.796, 0.690), (-0.850, 0.826), (-1.800, 0.836), (-1.812, 0.824), (-1.768, 0.300)]
RSLAT = (-1.640, -1.760)


def arch_box(sx, front):
    b = MB('body'); yc = YW if front else -YW; pts = F_OUT if front else R_OUT; P, idx = path(pts, 0.040); n = len(P)
    X = lambda y, z: xface(y, z, front)
    nb = idx[6] if front else idx[4]                 # first station of the open back edge
    face = []; inner = []; shelf = []
    for i, (y, z) in enumerate(P):
        a = math.atan2(z - ZW, y - yc); cy, cz = math.cos(a), math.sin(a); C = lambda r: (yc + r * cy, ZW + r * cz)
        L = math.hypot(y - yc, z - ZW); q = lambda r, d: (sx * (X(*C(r)) - d), *C(r))
        face.append([q(R0, 0.030), q(R0, 0.0095), q(R0 + 0.004, 0.0060), q(R0 + 0.020, 0.0), q(lerp(R0 + 0.020, L - 0.007, 0.5), 0.0), q(L - 0.007, 0.0)])
        inner.append([q(R0 + 0.002, 0.030), q(R0 + 0.02, 0.0095), q(L - 0.010, 0.0095)])
    if front:
        front_end = lambda y, z: (0.745, y + 0.112, z)
        corner = idx[3]; c0 = idx[2]
        for i in range(0, nb + 1):
            y, z = P[i]; x0 = X(y, z)
            if i <= c0: e = Vector((0.745, y + 0.112, z))
            elif i < corner: t = (i - c0) / (corner - c0); e = Vector((lerp(0.745, 0.760, t), y + lerp(0.112, 0.060, t), z + 0.018 * t))
            elif i == corner: e = Vector((0.760, y + 0.060, z + 0.018))
            else: e = Vector((0.766, y, z + 0.016))
            o = Vector((x0, y, z)); d = e - o; dn = d.normalized()
            if i > corner: fr = [0.007 / d.length, (x0 - 0.913) / (x0 - 0.766), (x0 - 0.822) / (x0 - 0.766), 1.0]
            else: fr = [0.007 / d.length, 0.16, 0.72, 1.0]
            shelf.append([(sx * p.x, p.y, p.z) for p in [o + d * f for f in fr]])
    else:
        for i in range(0, nb + 1):
            y, z = P[i]; x0 = X(y, z); c2, c3 = idx[2], idx[3]
            if i <= c2: e = Vector((0.735, y + 0.085, z))
            elif i < c3: t = (i - c2) / (c3 - c2); e = Vector((lerp(0.735, 0.760, t), y + 0.085 * (1 - t), z + 0.012 * t))
            else: e = Vector((0.760, y, z + 0.012))
            o = Vector((x0, y, z)); d = e - o
            shelf.append([(sx * p.x, p.y, p.z) for p in [o + d * f for f in (0.007 / d.length, 0.20, 0.72, 1.0)]])
    rule = lambda c: Vector((sx * 1.0, 0, 0))
    b.grid(face, 'paint').orient_last(lambda c: Vector((sx, 0, 0)) if abs(c.x) > D.XFACE - 0.03 and math.hypot(c.y - yc, c.z - ZW) > R0 + 0.003 else Vector((sx * 0.3, yc - c.y, ZW - c.z)))
    G = [[face[i][5]] + shelf[i] for i in range(nb + 1)]
    srule = lambda c: Vector((sx * 0.4, 0.5 * (c.y - yc), max(0.0, c.z - 0.58) * 3.0))
    if front:
        s0, s1 = idx[4], idx[5]
        b.grid([r[:2 + 1] for r in G], 'paint').orient_last(srule); b.grid([r[3:] for r in G], 'paint').orient_last(srule)
        b.grid([r[2:4] for r in G[:s0 + 1]], 'paint').orient_last(srule); b.grid([r[2:4] for r in G[s1:]], 'paint').orient_last(srule)
        louvres(b, sx, [G[i][2] for i in range(s0, s1 + 1)], [G[i][3] for i in range(s0, s1 + 1)])
    else:
        b.grid(G, 'paint').orient_last(srule)
    # open back edge: a folded return, nothing behind it but the tyre
    ret = []
    for i in range(nb, n):
        p = Vector(face[i][5]); y, z = P[i]; o = Vector((sx * (X(y, z) - 0.007), y, z)); ret.append([p, o, o + Vector((-sx * 0.022, 0, 0))])
    b.grid(ret, 'paint').orient_last(BW)
    top = [[(sx * lerp(X(*P[nb]) - 0.007, 0.766, t), P[nb][0], P[nb][1] + 0.016 * t - dz) for t in (0, 0.33, 0.66, 1.0)] for dz in (0.0, 0.020)]
    b.grid(top, 'paint').orient_last(BW)
    # inside: dark skins seen through the opening and the louvres
    b.grid(inner, 'underbody').orient_last(lambda c: Vector((-sx, 0, 0)))
    if not front:
        b.grid([[(p[0], p[1], p[2] - 0.009) for p in r[1:]] for r in G[idx[3]:]], 'underbody').orient_last(DN)
    # foot of the closed end
    f0 = face[0]; y, z = P[0]; b.quad([f0[0], f0[5], shelf[0][0], shelf[0][3], (sx * 0.745, f0[0][1], f0[0][2])], 'trim'); b.orient_last(DN)
    # a thin upright vane in the opening behind the wheel, held by two pegs
    if front:
        vane = [(0.905, 0.805), (0.862, 0.805), (0.885, 0.300), (0.905, 0.300)]
        plate_yz(b, sx * 0.862, vane, 0.005, 'trim')
    bmesh.ops.remove_doubles(b.bm, verts=b.bm.verts, dist=2e-5)
    b.done(sharp=50, weighted=True)


def louvres(b, sx, outer, inner):
    """slats across an opening whose long edges are the point rows outer and inner"""
    o0, o1 = Vector(outer[0]), Vector(outer[-1]); i0, i1 = Vector(inner[0]), Vector(inner[-1]); n = 7
    dn = Vector((0, 0, -0.016))
    b.grid([[Vector(p) for p in outer], [Vector(p) + dn for p in outer]], 'paint').orient_last(lambda c: Vector((-sx, 0, 0)))
    b.grid([[Vector(p) for p in inner], [Vector(p) + dn for p in inner]], 'paint').orient_last(lambda c: Vector((sx, 0, 0)))
    b.grid([[o0, i0], [o0 + dn, i0 + dn]], 'paint').orient_last(BW); b.grid([[o1, i1], [o1 + dn, i1 + dn]], 'paint').orient_last(FW)
    for k in range(n):
        t = (k + 0.5) / n; a = o0.lerp(o1, t); c = i0.lerp(i1, t); r = []
        for p in (a, c): r.append([p + Vector((0, y, z)) for y, z in ((0.037, -0.030), (0.035, -0.034), (-0.034, -0.002), (-0.037, 0.0015), (-0.030, 0.0015))])
        solid(b, r, 'trim')


# ------------------------------------------------------------------ the scoop that swallows the rear quarter window
SC_Y0, SC_Y1 = -0.742, -1.700


def scoop_sec(y, n=1.0):
    """outer section at station y: foot on the box, upper edge, inner end in the glasshouse"""
    t = (SC_Y0 - y) / (SC_Y0 - SC_Y1); t = max(0.0, min(1.0, t))
    zt = lerp(1.128, 0.850, t ** 1.45); xt = lerp(0.880, 0.924, t ** 1.5)
    return t, zt, xt


def side_scoop(sx):
    b = MB('body'); ys = [SC_Y0 + (SC_Y1 - SC_Y0) * k / 16 for k in range(17)]; rows = []; under = []
    for y in ys:
        t, zt, xt = scoop_sec(y); z0 = lerp(0.700, 0.822, fl(sstep(0.02, 0.20, t))); lean = 0.150 * (1 - t) ** 2
        Y = lambda z: y - lean * (z - 0.70) / 0.42
        x0 = xface(y, z0, False) + 0.0014; prof = []
        for k in range(7):
            u = k / 6; z = lerp(z0, zt - 0.007, u); prof.append((lerp(x0, xt, u) + 0.010 * 4 * u * (1 - u) * (1 - t), z))
        xi = core_x(max(-1.62, Y(zt)), zt + 0.016) - 0.018
        prof += [(xt - 0.007, zt + 0.0015), (lerp(xt, xi, 0.5), zt + 0.0095), (xi, zt + 0.016)]
        rows.append([(sx * x, Y(z), z) for x, z in prof]); under.append([(sx * (x - (0.009 if i < 7 else 0.0)), Y(z), z - (0.009 if i >= 6 else 0.0)) for i, (x, z) in enumerate(prof)])
    b.grid(rows, 'paint').orient_last(lambda c: Vector((sx * 0.5, -0.1, 0.6)))
    b.grid([rows[0], under[0]], 'paint').orient_last(FW)
    b.grid(under[:9], 'underbody').orient_last(lambda c: Vector((-sx * 0.5, 0, -0.6)))
    # floor lip and the dark throat
    f0 = Vector(rows[0][0]); xc = core_x(SC_Y0 - 0.02, 0.70) - 0.02
    b.grid([[(sx * xc, f0.y + 0.028, f0.z - 0.004), (sx * xc, f0.y - 0.34, f0.z + 0.05)], [(f0.x - sx * 0.006, f0.y, f0.z - 0.004), (f0.x - sx * 0.010, f0.y - 0.34, f0.z + 0.05)]], 'underbody').orient_last(UP)
    solid(b, [[(sx * xc, f0.y + 0.030, f0.z - 0.013), (sx * xc, f0.y + 0.030, f0.z - 0.003), (sx * xc, f0.y - 0.06, f0.z - 0.003), (sx * xc, f0.y - 0.06, f0.z - 0.013)],
              [(f0.x, f0.y + 0.002, f0.z - 0.013), (f0.x, f0.y + 0.002, f0.z - 0.003), (f0.x, f0.y - 0.06, f0.z - 0.003), (f0.x, f0.y - 0.06, f0.z - 0.013)]], 'paint')
    ym = -1.03; zs = np.linspace(0.70, 1.06, 6); wall = lambda y, z, k: sx * lerp(core_x(y, z) - 0.02, min(xface(y, 0.70, False), lerp(0.93, 0.878, (z - 0.70) / 0.42)) - 0.012, k)
    b.grid([[(wall(ym, z, k), ym - 0.10 * (z - 0.7), z) for k in (0, 0.5, 1)] for z in zs], 'mesh', uvfn=lambda c: (c.x * 40, c.z * 40)).orient_last(FW)
    b.grid([[(wall(ym - 0.04, z, k), ym - 0.04 - 0.10 * (z - 0.7), z) for k in (0, 1)] for z in zs], 'underbody').orient_last(FW)
    for z in (0.830, 0.960):                                                                  # two blades across the mouth
        u = (z - 0.70) / 0.42; yy = SC_Y0 - 0.150 * u - 0.030; r = []
        for k in (0, 1): x = wall(yy - 0.03, z, k); r.append([(x, yy + dy, z + dz) for dy, dz in ((0.0, 0.0), (-0.010, 0.0045), (-0.075, 0.003), (-0.075, -0.003), (-0.010, -0.0045))])
        solid(b, r, 'trim')
    b.done(sharp=50, weighted=True)


# ------------------------------------------------------------------ nose: splitter, flicks
SPL = [(0.0, 2.122), (0.20, 2.119), (0.40, 2.107), (0.56, 2.086), (0.70, 2.046), (0.80, 1.990), (0.880, 1.905), (0.920, 1.820), (0.925, 1.735)]


def splitter():
    b = MB('bumper_F'); half = SPL; line = [(-x, y) for x, y in half[::-1]] + half[1:]; r = []
    for i, (x, y) in enumerate(line):
        a = Vector(line[max(0, i - 1)]); c = Vector(line[min(len(line) - 1, i + 1)]); t = (c - a).normalized(); n = Vector((-t.y, t.x)) if True else None
        if n.dot(Vector((x, y - 1.2))) < 0: n = -n
        q = lambda d, z: (x - n.x * d, y - n.y * d, z)
        k = min(1.0, max(0.0, (1.80 - y) / 0.06)) if abs(x) > 0.9 else 0.0
        r.append([q(0.0, 0.1545), q(0.003, 0.1500), q(0.16 - 0.03 * k, 0.1500), q(0.16 - 0.03 * k, 0.1640), q(0.012, 0.1620), q(0.002, 0.1590)])
    solid(b, r, 'trim')
    # the floor board behind it
    b.grid([[(-0.80, 1.99, 0.163), (0.80, 1.99, 0.163)], [(-0.62, 1.67, 0.163), (0.62, 1.67, 0.163)]], 'trim').orient_last(UP)
    b.grid([[(-0.80, 1.99, 0.151), (0.80, 1.99, 0.151)], [(-0.62, 1.67, 0.151), (0.62, 1.67, 0.151)]], 'trim').orient_last(DN)
    for sx in (-1, 1):
        plate_yz(b, sx * 0.926, [(1.915, 0.150), (1.880, 0.190), (1.800, 0.262), (1.735, 0.272), (1.735, 0.150)], 0.006, 'paint'); tint(b, 3)
        for x in (0.215, 0.36):                                                             # stays
            p, _ = front_pt(sx * x, 0.27)
            b.tube([(sx * x, p.y + 0.002, 0.262), (sx * x, p.y + 0.045, 0.160)], 0.0042, 'metal_bright', segs=8)
    b.done(sharp=35, weighted=True)


def flick(b, sx, z0, rise, wide, mat='paint'):
    """little wing round the corner of the nose; it climbs towards the wheel"""
    root = [(0.600, 1.990), (0.690, 1.940), (0.760, 1.885), (0.830, 1.832), (0.890, 1.795), (0.940, 1.764)]; w = [0.006, 0.052, 0.078, 0.084, 0.078, 0.066]
    P = np.array(root); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); s /= s[-1]; tt = np.linspace(0, 1, 13); r = []
    for t in tt:
        x, y = np.interp(t, s, P[:, 0]), np.interp(t, s, P[:, 1]); ww = np.interp(t, s, w) * wide; z = z0 + rise * t ** 1.35
        d = Vector((0.60, 0.80)); q = lambda k, dz: (sx * min(0.9400, x + d.x * k), y + d.y * k, z + dz)
        r.append([q(-0.06, -0.003), q(ww - 0.004, -0.0045), q(ww, -0.002), q(ww, 0.017), q(ww - 0.005, 0.017), q(ww - 0.009, 0.0035), q(-0.06, 0.0045)])
    solid(b, r, mat); tint(b, 2)
    z = z0 + rise; plate_yz(b, sx * 0.9425, [(1.832, z - 0.040), (1.828, z + 0.006), (1.750, z + 0.050), (1.738, z + 0.050), (1.738, z - 0.022)], 0.006, mat); tint(b, 3)


def flicks():
    b = MB('bumper_F')
    for sx in (-1, 1): flick(b, sx, 0.330, 0.085, 1.0); flick(b, sx, 0.505, 0.085, 0.86)
    b.done(sharp=35, weighted=True)


# ------------------------------------------------------------------ sills
def sills():
    b = MB('body')
    for sx in (-1, 1):
        r = []
        for y in np.linspace(0.900, -0.845, 24):
            t = (0.90 - y) / 1.745; xo = 0.912 + 0.018 * t - 0.022 * math.sin(math.pi * t); z = 0.196 + 0.006 * t; xi = 0.70
            r.append([(sx * xi, y, z + 0.034), (sx * (xo - 0.075), y, z + 0.020), (sx * (xo - 0.012), y, z + 0.0140), (sx * (xo - 0.0070), y, z + 0.050), (sx * (xo - 0.0020), y, z + 0.0505), (sx * xo, y, z + 0.046), (sx * xo, y, z + 0.003), (sx * (xo - 0.003), y, z), (sx * xi, y, z)])
        solid(b, r, 'paint'); chart(b, lambda c, n, m: LY.SW[3 if abs(m.x) > 0.893 else 2])
        # one long upright fin in the hollow, two short fences on the board
        for y0, h in ((0.520, 0.150), (0.150, 0.130), (-0.330, 0.150)):
            zb = 0.205; xo = 0.862; xi = 0.70; t = 0.0045
            o = [(xi, zb), (xo, zb + 0.004), (xo - 0.010, zb + 0.030), (xi + 0.065, zb + h), (xi, zb + h)]
            solid(b, [[(sx * x, y0 - (z - zb) * 0.25 + dt, z) for x, z in o] for dt in (-t / 2, t / 2)], 'trim')
        r = []
        for y in np.linspace(0.560, -0.640, 14):
            t = (0.56 - y) / 1.2; xi = core_x(y, 0.315); w = 0.052 * (math.sin(math.pi * min(1.0, 0.06 + t * 0.94) * 0.5)) + 0.004; z = 0.300 + 0.024 * t
            r.append([(sx * (xi - 0.006), y, z + 0.005), (sx * (xi + w - 0.003), y, z + 0.0035), (sx * (xi + w), y, z), (sx * (xi + w - 0.003), y, z - 0.0035), (sx * (xi - 0.006), y, z - 0.005)])
        solid(b, r, 'trim')
    b.done(sharp=35, weighted=True)


# ------------------------------------------------------------------ tail: diffuser, step
def diffuser():
    b = MB('underbody'); prof = [(-1.380, 0.187), (-1.55, 0.215), (-1.72, 0.285), (-1.86, 0.362), (-1.965, 0.428)]; hw = 0.600
    b.grid([[(x, y, z) for x in (-hw, -0.4, -0.2, 0, 0.2, 0.4, hw)] for y, z in prof], 'trim').orient_last(DN)
    b.grid([[(x, -1.965 + 0.01 * k, 0.428 + 0.03 * k) for x in (-hw, 0, hw)] for k in (0, 1)], 'trim').orient_last(BW)
    b.done(sharp=40)
    b = MB('bumper_R'); up = lambda y: fl(np.interp(-y, [-p[0] for p in prof], [p[1] for p in prof]))
    for x in (-hw, -0.40, -0.20, 0.0, 0.20, 0.40, hw):
        end = abs(x) > 0.5; yb = -2.000 if not end else -1.985; zb = 0.262 if not end else 0.235
        poly = [(-1.42, 0.186), (-1.62, 0.183), (-1.88, zb - 0.045), (yb, zb), (yb + 0.006, 0.300), (yb + 0.022, 0.420), (-1.955, up(-1.955) + 0.006)] + [(y, up(y) + 0.004) for y in (-1.86, -1.72, -1.55)]
        plate_yz(b, x, poly, 0.007 if not end else 0.010, 'trim')
    # painted lower edge of the bumper: a blade over the whole width of the diffuser
    r = []
    for x in np.linspace(-0.690, 0.690, 23):
        p, _ = rear_pt(x, 0.475); y = p.y; k = max(0.0, (abs(x) - 0.60) / 0.09)
        r.append([(x, y + 0.050, 0.446 - 0.0 * k), (x, y - 0.026 + 0.018 * k, 0.446), (x, y - 0.034 + 0.020 * k, 0.4495), (x, y - 0.034 + 0.020 * k, 0.4545), (x, y - 0.028 + 0.018 * k, 0.458), (x, y + 0.050, 0.462)])
    solid(b, r, 'paint'); tint(b, 3); b.done(sharp=35, weighted=True)


def step():
    """lip across the foot of the tailgate glass"""
    b = MB('bootlid'); r = []
    for x in np.linspace(-0.610, 0.610, 23):
        y = fl(D.rear_y(x)) + 0.078; z = fl(D.T_low(x, y + 0.02)); k = (abs(x) / 0.61) ** 6; o = 0.066 * (1 - 0.35 * k)
        r.append([(x, y + 0.055, z - 0.006), (x, y - o + 0.02, z + 0.0190), (x, y - o, z + 0.0235), (x, y - o - 0.003, z + 0.0195), (x, y - o + 0.004, z + 0.0125), (x, y - 0.010, z - 0.022), (x, y + 0.03, z - 0.03)])
    solid(b, r, 'paint'); b.done(sharp=35, weighted=True)


# ------------------------------------------------------------------ roof wing: two decks between toothed end plates
HS = 0.700


def foil(x, chord, zc, yl, aoa, th=0.10, camber=-0.045, N=10):
    up, lo, pts = [], [], []
    for i in range(N + 1):
        s = 0.5 * (1 - math.cos(math.pi * i / N)); yt = 5 * th * (0.2969 * math.sqrt(s) - 0.126 * s - 0.3516 * s ** 2 + 0.2843 * s ** 3 - 0.1036 * s ** 4); cam = camber * 4 * s * (1 - s); up.append((s, cam + yt)); lo.append((s, cam - yt))
    ca, sa = math.cos(aoa), math.sin(aoa)
    for s, t in up + lo[::-1][1:-1]: pts.append((x, yl - (s * ca - t * sa) * chord, zc + (s * sa + t * ca) * chord))
    return pts


DECK = [dict(y=-1.485, z=1.306, c=0.270, a=rad(5.5), dz=-0.016), dict(y=-1.700, z=1.372, c=0.276, a=rad(11.0), dz=0.0)]
END = [(-1.440, 1.292), (-1.500, 1.352), (-1.640, 1.406), (-1.800, 1.432), (-1.985, 1.442)]
END_LOW = [(-1.880, 1.110), (-1.760, 1.120), (-1.600, 1.210), (-1.475, 1.262)]


def wing():
    b = MB('wing'); org = Vector((0, -1.53, fl(D.T_roof(0, -1.50)))); NODE_ORIGIN['wing'] = org
    for k, d in enumerate(DECK):
        sec = lambda x: foil(x, d['c'], d['z'] + d['dz'] * (abs(x) / HS) ** 2.2, d['y'], d['a'])
        solid(b, [sec(x) for x in np.linspace(-HS, HS, 21)], 'paint'); ye = d['y'] - d['c']
        chart(b, lambda c, n, m: LY.uv_deck(k, c.x, c.y - ye) if n.z > 0 else LY.uv_under(c.x, c.y - ye))
        r = []
        for x in np.linspace(-HS + 0.004, HS - 0.004, 15):                               # upright strip along the trailing edge
            y = d['y'] - d['c'] * math.cos(d['a']); z = d['z'] + d['dz'] * (abs(x) / HS) ** 2.2 + d['c'] * math.sin(d['a']); h = 0.012 + 0.010 * k
            r.append([(x, y + 0.004, z - 0.003), (x, y - 0.003, z - 0.003), (x, y - 0.005, z + h), (x, y - 0.001, z + h)])
        solid(b, r, 'paint' if k else 'trim'); tint(b, 3) if k else None
    # end plates; seven teeth down the back edge
    teeth = []; z0, z1 = 1.420, 1.124; n = 7
    for k in range(n):
        a = lerp(z0, z1, k / n); c = lerp(z0, z1, (k + 1) / n); y = lerp(-1.988, -1.890, (k + 0.5) / n)
        teeth += [(y, a), (y, lerp(a, c, 0.55)), (y + 0.022, lerp(a, c, 0.62)), (y + 0.020, c)]
    for sx in (-1, 1):
        X = sx * (HS + 0.004); plate_yz(b, X, END + teeth + END_LOW, 0.009, 'paint', bev=0.002)
        chart(b, lambda c, n, m: LY.uv_plate_i(c.y, c.z) if n.x * sx < 0.2 else LY.uv_plate_r(c.y, c.z) if sx > 0 else LY.uv_plate_l(c.y, c.z))
        for zz, y0, y1 in ((1.215, -1.640, -1.900), (1.165, -1.735, -1.888)):            # two small blades outside on each plate
            solid(b, [[(X + sx * d, lerp(y0, y1, t), zz + 0.012 * t + h) for d, h in ((0.003, 0.003), (0.024 * (t ** 0.5) + 0.004, 0.0015), (0.024 * (t ** 0.5) + 0.004, -0.0015), (0.003, -0.003))] for t in (0.0, 0.25, 0.6, 1.0)], 'trim')
    # two stands from the roof through the lower deck to the upper one
    for x in (-0.235, 0.235):
        S = lambda y: fl(D.T_roof(x, y))
        poly = [(-1.420, S(-1.42) - 0.003), (-1.700, 1.382), (-1.815, 1.392), (-1.720, 1.318), (-1.600, S(-1.58) - 0.02), (-1.560, S(-1.56) - 0.006)]
        plate_yz(b, x, poly, 0.010, 'trim', bev=0.002)
        b.box((0.050, 0.150, 0.005), T((x, -1.470, S(-1.470) + 0.0015)) @ RX(math.atan2(S(-1.40) - S(-1.54), 0.14)), 'trim', bevel=0.0018)
    b.done(sharp=35, weighted=True)


def build_all():
    for sx in (-1, 1):
        arch_box(sx, True); arch_box(sx, False); side_scoop(sx)
    splitter(); flicks(); sills(); diffuser(); step(); wing()
