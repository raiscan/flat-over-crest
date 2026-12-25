"""What stands off the core body of the Twostep: rims round the wheel arches, sill boards, chin, belly plate, heel."""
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


# ------------------------------------------------------------------ rims round the arches: one flat black band, bolted on
def arch_rim(sx, front):
    b = MB('body'); yc = YW if front else -YW; rows = []; bolts = []
    a0, a1 = rad(-17.5), rad(197.5); n = 44; wide = 0.062
    for i in range(n + 1):
        a = lerp(a0, a1, i / n); ca, sa = math.cos(a), math.sin(a); C = lambda r: (yc + r * ca, ZW + r * sa)
        foot = fl(sstep(0.30, 0.22, ZW + R0 * sa)); w = wide + 0.016 * max(0.0, sa) ** 2
        xs = max(core_x(*C(R0 + w)), core_x(*C(R0 + w + 0.012)), 0.80); xo = D.XFACE - 0.012 * foot
        q = lambda r, x: (sx * x, *C(r)); xo2 = min(xo - 0.004, max(xs + 0.010, xo - 0.016))
        rows.append([q(R0 - 0.004, 0.800), q(R0 - 0.004, xo - 0.012), q(R0 - 0.001, xo - 0.003), q(R0 + 0.006, xo), q(R0 + w * 0.55, lerp(xo, xo2, 0.4)), q(R0 + w - 0.006, xo2), q(R0 + w, xo2 - 0.004), q(R0 + w + 0.0015, xs - 0.012)])
        if i % 6 == 4 and 2 < i < n - 2: bolts.append((q(R0 + w * 0.60, lerp(xo, xo2, 0.45)), a))
    mid = lambda c: Vector((sx * 0.3, yc - c.y, ZW - c.z))
    b.grid([r[:3] for r in rows], 'trim').orient_last(mid); b.grid([r[2:] for r in rows], 'trim').orient_last(lambda c: Vector((sx, (c.y - yc) * 0.2, (c.z - ZW) * 0.2)))
    bmesh.ops.remove_doubles(b.bm, verts=b.bm.verts, dist=2e-5)
    for p, a in bolts: b.cyl(0.0065, 0.0055, 0.006, T(p) @ (Z2X if sx > 0 else RZ(math.pi) @ Z2X), 'metal_dark', segs=10)
    b.done(sharp=40)


def sills():
    """a narrow board along the foot of each skirt, its tip in the second colour"""
    b = MB('body')
    for sx in (-1, 1):
        r = []
        for y in np.linspace(0.925, -0.925, 22):
            xo = 0.918 - 0.010 * math.cos(y / 0.925 * math.pi / 2) ; z = 0.196
            r.append([(sx * 0.72, y, z + 0.030), (sx * (xo - 0.045), y, z + 0.022), (sx * (xo - 0.004), y, z + 0.014), (sx * xo, y, z + 0.011), (sx * xo, y, z + 0.003), (sx * (xo - 0.003), y, z), (sx * 0.72, y, z)])
        solid(b, r, 'trim')
    b.done(sharp=35, weighted=True)


def chin():
    """thin lip under the nose and the plate that lets it slide over stones"""
    b = MB('bumper_F'); r = []
    for x in np.linspace(-0.800, 0.800, 31):
        p, _ = front_pt(x, 0.300); y = p.y; k = (abs(x) / 0.80) ** 5
        r.append([(x, y - 0.140, 0.192), (x, y - 0.140, 0.206), (x, y + 0.012 - 0.02 * k, 0.2055), (x, y + 0.026 - 0.02 * k, 0.2020), (x, y + 0.026 - 0.02 * k, 0.1960), (x, y + 0.018 - 0.02 * k, 0.1920)])
    solid(b, r, 'trim')
    # towing eye
    p, _ = front_pt(0.345, 0.270); b.box((0.030, 0.080, 0.007), T((0.345, p.y + 0.012, 0.262)), 'caliper', bevel=0.002)
    b.tube([(0.345, p.y + 0.052 + 0.017 * math.cos(t), 0.262 + 0.017 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 14)], 0.0058, 'caliper', segs=8, caps=False)
    b.done(sharp=35, weighted=True)
    b = MB('underbody'); prof = [(2.150, 0.196), (2.02, 0.180), (1.78, 0.172), (1.30, 0.172), (0.95, 0.182)]
    b.grid([[(x, y, z + 0.012 * (abs(x) / 0.42) ** 4) for x in (-0.42, -0.30, -0.1, 0.1, 0.30, 0.42)] for y, z in prof], 'metal_bright').orient_last(DN)
    b.grid([[(x, y, z + 0.022) for x in (-0.80, 0.80)] for y, z in prof[:3]], 'underbody').orient_last(DN)
    for y in (2.06, 1.70, 1.35, 1.0):
        for x in (-0.36, 0.36): b.cyl(0.012, 0.012, 0.006, T((x, y, fl(np.interp(-y, [-p[0] for p in prof], [p[1] for p in prof])) + 0.004)), 'metal_dark', segs=6)
    b.done(sharp=40)


def heel():
    """under the tail: a rising floor with four fins, no pipe anywhere"""
    b = MB('underbody'); prof = [(-1.360, 0.200), (-1.70, 0.222), (-1.95, 0.262), (-2.170, 0.322)]
    b.grid([[(x, y, z) for x in (-0.62, -0.3, 0, 0.3, 0.62)] for y, z in prof], 'trim').orient_last(DN); b.done(sharp=40)
    b = MB('bumper_R'); up = lambda y: fl(np.interp(-y, [-p[0] for p in prof], [p[1] for p in prof]))
    for x in (-0.42, -0.14, 0.14, 0.42): plate_yz(b, x, [(-1.70, up(-1.70) - 0.012), (-1.95, 0.225), (-2.215, 0.268), (-2.235, 0.300), (-2.200, up(-2.170) + 0.02), (-1.95, up(-1.95) + 0.006)], 0.008, 'trim')
    p, _ = rear_pt(-0.345, 0.40); b.box((0.030, 0.070, 0.007), T((-0.345, p.y - 0.018, 0.352)), 'caliper', bevel=0.002)
    b.tube([(-0.345, p.y - 0.046 + 0.017 * math.cos(t), 0.352 + 0.017 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 14)], 0.0058, 'caliper', segs=8, caps=False)
    b.done(sharp=35, weighted=True)


def build_all():
    for sx in (-1, 1): arch_rim(sx, True); arch_rim(sx, False)
    sills(); chin(); heel()
