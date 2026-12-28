"""Cabin furniture for the Trophée and the Vesper: sheets with real texture lengths, stitches, dials, switches, vents, screws, gloves.
Works with the MB class of art/car_a and art/car_c (import it from the car's own folder first)."""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from builder import RX, RY, RZ, T, Z2Y, align_z, MB
from common import get_mat
import body
TAU = 2 * math.pi; rad = math.radians


# ---- texture places shared by both cars: (u0, v0, u1, v1), v up -----------------------------------------------------------------
def px(x0, y0, x1, y1, e=2): return ((x0 + e) / 1024, 1 - (y1 - e) / 1024, (x1 - e) / 1024, 1 - (y0 + e) / 1024)
# material `interior`: strips that repeat sideways
LEATHER = px(0, 0, 1024, 320, 5); QUILT = px(0, 320, 1024, 512, 5); SUEDE = px(0, 512, 1024, 672, 5); TAN = px(0, 672, 1024, 800, 5); WOOD = px(0, 800, 1024, 896, 5)
IP = {n: ((i + .5) / 8, .0625) for i, n in enumerate(('black', 'red', 'cream', 'paper', 'dark', 'tan', 'white', 'amber'))}
# material `metal_bright`: engine turning, brushed, plain colours. The corners stay as they always were: the outside of the car uses them.
TURNED = px(0, 0, 1024, 512, 5); BRUSHED = px(0, 512, 1024, 768, 5)
MP = {n: ((i + .5) / 8, .125) for i, n in enumerate(('chrome', 'bronze', 'gold', 'silver', 'gun', 'copper', 'black', 'chrome2'))}
# material `dash`: faces and lettering
D_TACH = px(0, 0, 384, 384, 0); D_SPEED = px(384, 0, 768, 384, 0); D_SM = [px(768, 0, 1024, 256, 0), px(768, 256, 1024, 512, 0), px(0, 384, 256, 640, 0), px(256, 384, 512, 640, 0)]
D_TRIP = px(512, 512, 1024, 768, 2); D_LABELS = px(0, 640, 512, 704, 1); D_PLAQUE = px(0, 704, 384, 832, 1); D_PLATE2 = px(384, 768, 768, 896, 1); D_EMBLEM = px(768, 768, 1024, 1024, 1)
D_START = px(512, 896, 640, 1024, 1); D_LABEL2 = px(0, 832, 384, 960, 1)
DP = {n: ((i + .5) / 16, .03125) for i, n in enumerate(('black', 'cream', 'red', 'orange', 'white', 'grey', 'dark', 'green'))}


def frame(x, y, z, o):
    M = Matrix((x, y, z)).transposed().to_4x4(); M.translation = Vector(o); return M


def facing(c, tilt=0.0, yaw=0.0):
    """x to the driver's right, y up, z towards the driver; tilt leans the top away, yaw turns the face to the driver's right"""
    return T(Vector(c)) @ RZ(rad(yaw)) @ frame(Vector((1, 0, 0)), Vector((0, math.sin(rad(tilt)), math.cos(rad(tilt)))), Vector((0, -math.cos(rad(tilt)), math.sin(rad(tilt)))), (0, 0, 0))


def smooth(pts, n):
    """n points evenly along a Catmull-Rom curve through pts (any dimension)"""
    p = np.array([list(q) for q in pts], float); p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); out = []
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1], p[i], p[i + 1], p[i + 2]
        for t in np.linspace(0, 1, 13)[:-1]:
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(p[-2]); q = np.array(out); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]); s = np.linspace(0, L[-1], n)
    return np.stack([np.interp(s, L, q[:, k]) for k in range(q.shape[1])], 1)


def sheet(b, P, mat='interior', rect=LEATHER, ulen=.40, want=None, swap=False, u0=0.0, fit=False, ring=False):
    """A soft surface: rows of points. u runs along each row in real length (ulen metres = once round the picture), v across the rows inside rect."""
    P = [[Vector(p) for p in r] for r in P]; n, m = len(P), len(P[0]); D = lambda a, c: (a - c).length
    cu = np.concatenate([[0], np.cumsum([np.mean([D(P[i][j], P[i][j - 1]) for i in range(0, n, max(1, n // 4))]) for j in range(1, m)])])
    cv = np.concatenate([[0], np.cumsum([np.mean([D(P[i][j], P[i - 1][j]) for j in range(0, m, max(1, m // 6))]) for i in range(1, n)])])
    if swap: cu, cv = cv, cu
    vh = (rect[3] - rect[1]); k = 1.0 if not fit and cv[-1] / ulen < vh else vh * ulen / max(cv[-1], 1e-6)
    def fn():
        vs = [[b.bm.verts.new(p) for p in r] for r in P]
        for i in range(n - 1):
            for j in range(m - 1):
                f = b.bm.faces.new([vs[i][j], vs[i][j + 1], vs[i + 1][j + 1], vs[i + 1][j]])
                for lp, (a, c) in zip(f.loops, ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))):
                    q = (cu[a], cv[c]) if swap else (cu[c], cv[a]); lp[b.uv].uv = (u0 + q[0] / ulen * (k if fit else 1), rect[3] - q[1] / ulen * k)
    b._run(fn, mat)
    if want is not None: b.orient_last(want if callable(want) else (lambda c, w=Vector(want): w))
    return b


def tubeuv(b, pts, r, mat='interior', rect=LEATHER, ulen=.40, segs=12, squash=(1, 1), scale=None, closed=False, up=None):
    """a wrapped tube whose texture runs along it"""
    pts = [Vector(p) for p in pts]; n = len(pts); P = []; pu = None
    for i, p in enumerate(pts):
        t = ((pts[(i + 1) % n] - pts[i - 1]) if closed else (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)])).normalized(); a = Vector(up) if up else pu or (Vector((0, 0, 1)) if abs(t.z) < .9 else Vector((1, 0, 0)))
        u = (a - t * a.dot(t)).normalized(); pu = u; w = t.cross(u); k = r * (scale[i] if scale is not None else 1)
        P.append([p + u * k * squash[0] * math.cos(TAU * j / segs) + w * k * squash[1] * math.sin(TAU * j / segs) for j in range(segs)])
    if closed: P.append(P[0])
    L = np.concatenate([[0], np.cumsum([(pts[(i + 1) % n] - pts[i]).length for i in range(n if closed else n - 1)])]); vh = rect[3] - rect[1]; circ = TAU * r / ulen; kv = min(1, vh / circ)
    def fn():
        R = [[b.bm.verts.new(p) for p in row] for row in (P[:-1] if closed else P)]
        if closed: R.append(R[0])
        for i in range(len(R) - 1):
            for j in range(segs):
                j2 = (j + 1) % segs; f = b.bm.faces.new([R[i][j], R[i][j2], R[i + 1][j2], R[i + 1][j]])
                for lp, (a, c) in zip(f.loops, ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))): lp[b.uv].uv = (L[a] / ulen, rect[3] - circ * kv * c / segs)
        if not closed:
            for ring in (R[0][::-1], R[-1]):
                f = b.bm.faces.new(ring)
                for lp in f.loops: lp[b.uv].uv = (0, (rect[1] + rect[3]) / 2)
    return b._run(fn, mat)


def resample(pts, step):
    pts = [Vector(p) for p in pts]; L = [0]
    for p, q in zip(pts, pts[1:]): L.append(L[-1] + (q - p).length)
    n = max(1, int(L[-1] / step)); out = []
    for k in range(n):
        s = L[-1] * (k + .5) / n; i = min(max(int(np.searchsorted(L, s)) - 1, 0), len(pts) - 2); d = (pts[i + 1] - pts[i]); out.append((pts[i] + d * ((s - L[i]) / max(d.length, 1e-9)), d.normalized()))
    return out


def stitch(b, pts, up, step=.0085, l=.0056, w=.0017, h=.0010, mat='interior', uv=None, slant=0.0):
    """a row of threads: little roofs, four triangles each. up: direction or function of the point"""
    uv = uv or IP['cream']
    def fn():
        for c, t in resample(pts, step):
            u = Vector(up(c) if callable(up) else up); u = (u - t * u.dot(t)).normalized(); s = t.cross(u); t2 = (t + s * slant).normalized(); s2 = u.cross(t2)
            A = [b.bm.verts.new(c + t2 * (l / 2 * i) + s2 * (w / 2 * j) - u * .0004) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; B = [b.bm.verts.new(c + t2 * (l * .32 * i) + u * h) for i in (-1, 1)]
            for f in ((A[0], A[1], B[1], B[0]), (A[2], A[3], B[0], B[1])): b.bm.faces.new(f)
    b._run(fn, mat).pal(uv); fx = b.fixed
    for f in b.last: f[fx] = 1
    # windings: away from the seam
    for f in b.last:
        f.normal_update(); u = Vector(up(f.calc_center_median()) if callable(up) else up)
        if f.normal.dot(u) < 0: f.normal_flip()
    return b


def plate(b, M, w, h, rect, mat='dash', z=.0, flip=False):
    q = [M @ Vector(p) for p in ((-w / 2, -h / 2, z), (w / 2, -h / 2, z), (w / 2, h / 2, z), (-w / 2, h / 2, z))]
    b.quad(q, mat, uvs=[(rect[0], rect[1]), (rect[2], rect[1]), (rect[2], rect[3]), (rect[0], rect[3])]); n = M.to_3x3() @ Vector((0, 0, 1))
    return b.orient_last(lambda c: n)


def rounded(w, h, r, n=4):
    out = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(n + 1): a = rad(a0 + 90 * k / n); out.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return out


def slab(b, M, outline, z0, z1, mat, uv=None, bevel=.0015, rect=None, ulen=.35, steps=2):
    """a plate with softened front edge: outline (x, y) in M's plane from z0 up to z1"""
    n = len(outline); c = (sum(p[0] for p in outline) / n, sum(p[1] for p in outline) / n)
    def inset(d):
        out = []
        for i in range(n):
            p0, p, p1 = outline[i - 1], outline[i], outline[(i + 1) % n]; e0 = (p[0] - p0[0], p[1] - p0[1]); e1 = (p1[0] - p[0], p1[1] - p[1]); l0 = math.hypot(*e0) or 1; l1 = math.hypot(*e1) or 1
            nx = -(e0[1] / l0 + e1[1] / l1); ny = e0[0] / l0 + e1[0] / l1; L = math.hypot(nx, ny) or 1; out.append((p[0] + nx / L * d, p[1] + ny / L * d))
        return out
    A = sum(outline[i - 1][0] * outline[i][1] - outline[i][0] * outline[i - 1][1] for i in range(n)); sg = 1 if A > 0 else -1
    rings = [[(x, y, z0) for x, y in outline]]
    for k in range(steps + 1):
        a = math.pi / 2 * k / steps; rings.append([(x, y, z1 - bevel + bevel * math.sin(a)) for x, y in inset(sg * bevel * (1 - math.cos(a)))])
    def fn():
        R = [[b.bm.verts.new(M @ Vector(p)) for p in r] for r in rings]; fs = []
        for i in range(len(R) - 1):
            for j in range(n): fs.append(b.bm.faces.new([R[i][j], R[i][(j + 1) % n], R[i + 1][(j + 1) % n], R[i + 1][j]]))
        fs.append(b.bm.faces.new(R[-1])); fs.append(b.bm.faces.new(R[0][::-1])); bmesh.ops.recalc_face_normals(b.bm, faces=fs)
        if rect:
            Mi = M.inverted()
            for f in fs:
                for lp in f.loops: p = Mi @ lp.vert.co; lp[b.uv].uv = (p.x / ulen, rect[1] + (rect[3] - rect[1]) * .5 + p.y / ulen)
    b._run(fn, mat)
    return b.pal(uv) if uv else b


def disc(b, M, r, rect, z=0.0, segs=32, mat='dash'):
    def fn():
        c = b.bm.verts.new(M @ Vector((0, 0, z))); R = [b.bm.verts.new(M @ Vector((r * math.cos(TAU * k / segs), r * math.sin(TAU * k / segs), z))) for k in range(segs)]
        uvc = ((rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2); hu, hv = (rect[2] - rect[0]) / 2, (rect[3] - rect[1]) / 2
        for k in range(segs):
            f = b.bm.faces.new([c, R[k], R[(k + 1) % segs]])
            for lp, q in zip(f.loops, (None, k, k + 1)): lp[b.uv].uv = uvc if q is None else (uvc[0] + hu * math.cos(TAU * q / segs), uvc[1] + hv * math.sin(TAU * q / segs))
    b._run(fn, mat); n = M.to_3x3() @ Vector((0, 0, 1)); return b.orient_last(lambda c: n)


def spoke_hole(b, Mi, rs, zs, r, h, ring='silver', top=.0018):
    """a drilled hole in a dished spoke: ring and black disc lie on the chord of the bent sheet, just clear of its highest point"""
    z = lambda x: float(np.interp(x, rs, zs)) + top; k = h * 1.28; a, c = z(r - k), z(r + k); up = max(z(r + k * q) - (a + (c - a) * (q + 1) / 2) for q in np.linspace(-1, 1, 13))
    H = Mi @ T(r, 0, (a + c) / 2 + max(up, 0) + .0002) @ RY(-math.atan2(c - a, 2 * k)); b.lathe([(k, -.0012), (h * 1.16, .0009), (h, .0003)], H, 'metal_bright', segs=18).pal(MP[ring]); return disc(b, H, h, DP['black'] + DP['black'], .0004, 18)


def dome(b, M, r, rise, rect, segs=28, rings=4, mat='dash'):
    """a picture on a shallow dome"""
    P = [[M @ Vector((r * f * math.cos(TAU * k / segs), r * f * math.sin(TAU * k / segs), rise * (1 - f * f))) for k in range(segs + 1)] for f in np.linspace(1, .001, rings)]; Mi = M.inverted(); n = M.to_3x3() @ Vector((0, 0, 1))
    b.grid(P, mat, uvfn=lambda c: ((rect[0] + rect[2]) / 2 + (Mi @ c).x / r * (rect[2] - rect[0]) / 2, (rect[1] + rect[3]) / 2 + (Mi @ c).y / r * (rect[3] - rect[1]) / 2))
    return b.orient_last(lambda c: n)


def dial(b, M, r, rect, ring='bronze', segs=40, depth=.010, k=1.15):
    """turned bezel, black inner wall, face lying deep behind it"""
    b.lathe([(r * k, -.006), (r * k, depth * .55), (r * k - .0015, depth * .85), (r * k - .0035, depth), (r * 1.04, depth), (r * 1.015, depth * .82)], M, 'metal_bright', segs=segs).pal(MP[ring])
    b.lathe([(r * 1.015, depth * .82), (r * 1.0, depth * .5), (r * 1.0, .0)], M, 'dash', segs=segs).pal(DP['black']); n = M
    b.orient_last(lambda c: (M @ Vector((0, 0, (M.inverted() @ c).z))) - c)
    return disc(b, M, r, rect, .0004, segs)


def needle(b, M, r, turn, uv, hub='black', tail=.26, wide=.0030, lift=.0042):
    """a thin blade standing off the face, with its cap; turn in degrees from the driver's right, counter-clockwise"""
    N = M @ RZ(rad(turn)); t = .0009
    def fn():
        pr = [(-r * tail, wide * .75), (0, wide * .62), (r * .80, wide * .22), (r * .90, .0002)]
        up = [b.bm.verts.new(N @ Vector((x, y, lift))) for x, y in pr]; dn = [b.bm.verts.new(N @ Vector((x, -y, lift))) for x, y in pr]; md = [b.bm.verts.new(N @ Vector((x, 0, lift + t))) for x, y in pr]; fs = []
        for i in range(3): fs += [b.bm.faces.new([up[i], md[i], md[i + 1], up[i + 1]]), b.bm.faces.new([md[i], dn[i], dn[i + 1], md[i + 1]]), b.bm.faces.new([up[i], up[i + 1], dn[i + 1], dn[i]])]
        fs += [b.bm.faces.new([up[0], dn[0], md[0]]), b.bm.faces.new([up[3], md[3], dn[3]])]; bmesh.ops.recalc_face_normals(b.bm, faces=fs)
    b._run(fn, 'dash').pal(uv)
    return b.lathe([(r * .125, .0004), (r * .125, lift + .0010), (r * .09, lift + .0024), (.0003, lift + .0028)], M, 'dash', segs=16).pal(DP[hub])


def trace_edge(f, cu, cv, a0, a1, level, tol=.0005, far=.07):
    """the line f(u, v) = level seen from (cu, cv), between two angles in degrees; points lie close together only where it bends"""
    pts = []
    for a in np.linspace(rad(a0), rad(a1), 900):
        lo, hi = .02, 1.3
        for _ in range(24):
            m = (lo + hi) / 2
            if f(cu + math.cos(a) * m, cv + math.sin(a) * m) < level: lo = m
            else: hi = m
        pts.append((cu + math.cos(a) * lo, cv + math.sin(a) * lo))
    p = np.array(pts); keep = {0, len(p) - 1}; todo = [(0, len(p) - 1)]
    while todo:
        i, j = todo.pop()
        if j - i < 2: continue
        d = p[j] - p[i]; L = np.linalg.norm(d); q = p[i + 1:j] - p[i]; e = np.abs(q[:, 0] * d[1] - q[:, 1] * d[0]) / max(L, 1e-9)
        k = i + 1 + int(np.argmax(e))
        if e.max() < tol: 
            if L < far: continue
            k = (i + j) // 2
        keep.add(k); todo += [(i, k), (k, j)]
    return [tuple(p[k]) for k in sorted(keep)]


def bead(b, bvh, P, mid, cabin, uv, w=.022, flange=.058, mat='interior', deep=0.0):
    """A rubber moulding round a pane. P: points on the outer skin along the edge of the glass; mid: middle of the pane; cabin: a point inside.
    Its outer side follows the skin round the pillar, so that no daylight shows between the moulding and the lining."""
    mid, cabin = Vector(mid), Vector(cabin); rows = []; flat = []; P = [Vector(p) for p in P]
    def skin(q, d):
        loc, n, i, _ = bvh.find_nearest(q); n = n if n.dot(loc - cabin) > 0 else -n; return loc - n * (d + (deep if d > .009 else 0))        # deep: the painted returns of the body reach further in on some cars
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); loc, n, k, _ = bvh.find_nearest(p); s = n.cross(t).normalized()
        if s.dot(p - mid) < 0: s = -s
        rows.append([skin(p, .0015), skin(p, .0100), skin(p + s * .0035, .0142), skin(p + s * w * .6, .0158), skin(p + s * w * .92, .0152), skin(p + s * w, .0132)]); flat.append([skin(p + s * w, .0132), skin(p + s * (w + flange) / 2, .0134), skin(p + s * flange, .0128), skin(p + s * (flange + .002), .0098)])
    sheet(b, rows, mat, LEATHER, want=lambda c: cabin - c, swap=True).pal(uv)
    return sheet(b, flat, mat, SUEDE, ulen=.55, want=lambda c: cabin - c, swap=True)             # a flat lining over the cut edge of the shell


def screw(b, M, r=.0036, uv='silver', turn=20):
    b.lathe([(r, -.0004), (r * .92, r * .36), (.0003, r * .62)], M, 'metal_bright', segs=9).pal(MP[uv]); q = M @ RZ(rad(turn)); n = M.to_3x3() @ Vector((0, 0, 1))
    return b.quad([q @ Vector((x * r * .72, y * r * .15, r * .64)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 'trim').orient_last(lambda c: n)


def toggle(b, M, up=True, metal='silver', guard=None, s=1.0):
    """bat switch: hex nut, collar, lever with a round end; guard: a bent wire each side"""
    b.lathe([(.0088 * s, 0), (.0088 * s, .0024 * s), (.0076 * s, .0034 * s), (.0056 * s, .0034 * s), (.0054 * s, .0068 * s), (.0040 * s, .0076 * s), (.0004, .0076 * s)], M, 'metal_bright', segs=6).pal(MP[metal])
    d = Vector((0, .42 if up else -.42, 1)).normalized(); L = align_z(d); L.translation = Vector((0, 0, .005 * s))
    b.lathe([(.0021 * s, 0), (.0024 * s, .010 * s), (.0036 * s, .0175 * s), (.0038 * s, .0205 * s), (.0028 * s, .0232 * s), (.0004, .0242 * s)], M @ L, 'metal_bright', segs=10).pal(MP['chrome'])
    if guard:
        for sx in (-1, 1): b.tube([M @ Vector((sx * .0135 * s, y * s, z * s)) for y, z in ((-.015, -.001), (-.015, .014), (-.010, .021), (.010, .021), (.015, .014), (.015, -.001))], .0014 * s, 'metal_bright', segs=6).pal(MP[guard])
    return b


def vent(b, M, r=.036, ring='bronze', slats=5):
    b.lathe([(r * 1.16, -.004), (r * 1.16, .005), (r * 1.08, .010), (r * 1.0, .009), (r * .96, .003)], M, 'metal_bright', segs=32).pal(MP[ring])
    b.lathe([(r * .96, .003), (r * .93, -.010), (.0004, -.014)], M, 'interior', segs=32).pal(IP['black']); n = M.to_3x3() @ Vector((0, 0, 1)); b.orient_last(lambda c: n)
    for k in range(slats):
        y = r * .72 * (2 * k / (slats - 1) - 1); w = 2 * math.sqrt(max(0, (r * .93) ** 2 - y * y)) - .001; b.box((w, .0016, .010), M @ T(0, y, .000) @ RX(-.45), 'interior').pal(IP['dark'])
    b.box((.0045, r * 1.5, .004), M @ T(0, 0, .006), 'metal_bright', bevel=.001, seg=1).pal(MP[ring]); return b.sphere(.0055, M @ T(0, 0, .009), 'metal_bright', u=10, v=6).pal(MP[ring])


def bucket(b, x, mid, side, pipe, ulen_mid=.55, shell=None, K=None):
    """A bucket seat in one swing: cushion, back, low head; padded middle, rolled bolsters, piping, slots for the belts, hard shell behind.
    mid, side: strips of the picture `interior`; pipe, shell: plain colours; K: its line from the knees to the head, as (y, z, half width, height of the bolsters)."""
    K = K or [(.050, .405, .188, .026), (.000, .425, .200, .055), (-.150, .395, .208, .080), (-.330, .372, .205, .092), (-.425, .410, .200, .100), (-.475, .530, .200, .105), (-.510, .700, .212, .110), (-.545, .860, .220, .092), (-.572, .965, .200, .055), (-.590, 1.030, .150, .028), (-.602, 1.085, .124, .016), (-.606, 1.112, .100, .008)]
    q = smooth(K, 19); n = len(q); F = []
    for i in range(n):
        d = q[min(i + 1, n - 1)] - q[max(i - 1, 0)]; L = math.hypot(d[0], d[1]); F.append((Vector((x, q[i][0], q[i][1])), Vector((0, d[1] / L, -d[0] / L)), q[i][2], q[i][3]))
    at = lambda f, s, o: f[0] + Vector((f[2] * s, 0, 0)) + f[1] * o; M = [[at(f, s, f[3] * .13 * (s / .6) ** 2) for s in np.linspace(-.6, .6, 7)] for f in F]; t = lambda R: [list(c) for c in zip(*R)]; look = lambda c: Vector((0, .30, 1.05)) - Vector((0, c.y, c.z))
    sheet(b, t(M), rect=mid, ulen=ulen_mid, want=look, fit=True); B = []
    for sx in (-1, 1):
        R = [[at(f, sx * s, f[3] * o) for s, o in ((.60, .13), (.68, .26), (.79, .68), (.88, .93), (.96, 1.0), (1.03, .93), (1.08, .72))] + [at(f, sx * 1.10, f[3] * .2), at(f, sx * 1.09, -.022)] for f in F]; B.append(R)
        cen = [(r_[0] + r_[8]) / 2 for r_ in R]; sheet(b, t(R), rect=side, ulen=.60, want=lambda c, cen=cen: c - min(cen, key=lambda e: (e - c).length_squared)); b.tube([r_[0] + f[1] * .0012 for r_, f in zip(R, F)], .0034, 'interior', segs=4).pal(pipe)
    H = [[at(f, s, o) for s, o in ((-1.09, -.022), (-.95, -.040), (-.5, -.052), (.5, -.052), (.95, -.040), (1.09, -.022))] for f in F]; b.grid(H, 'interior').orient_last(lambda c: -look(c)).pal(shell or IP['black'])
    for e, w in ((0, Vector((0, 1, 0))), (n - 1, Vector((0, 0, 1)))):                    # close the front edge and the top
        front = B[0][e][::-1][1:] + M[e][1:-1] + B[1][e][:-1]; f = F[e]; m = len(front); b.grid([front, [at(f, 1.09 * (2 * k / (m - 1) - 1), -.022 - .030 * (1 - abs(2 * k / (m - 1) - 1) ** 3)) for k in range(m)]], 'interior').orient_last(lambda c, w=w: w).pal(shell or IP['black'])
    k = min(range(n), key=lambda i: abs(q[i][1] - .945) + (0 if i > n // 2 else 9)); f = F[k]
    for sx in (-1, 1):
        G = frame(Vector((1, 0, 0)), f[1].cross(Vector((1, 0, 0))), f[1], at(f, sx * .37, f[3] * .05)); slab(b, G, rounded(.066, .030, .010), -.002, .0045, 'interior', pipe, bevel=.002); plate(b, G, .050, .014, DP['black'] + DP['black'], z=.0050)
    return b


def figure(b, x, hip, sh, head, elbow, hand, knee, foot, strap, SPAL, driver=True, thick=1.0, boot=-0.6):
    """somebody in overalls with belts and helmet. hip, sh(oulders), head: in the middle of the body; elbow, hand, knee, foot, strap (where the belt comes from): of the right side, x from the middle, or a pair where the left side does something else; boot: how far the toes point ahead, radians"""
    own = lambda s2, p: p[0 if s2 > 0 else 1] if isinstance(p[0], tuple) else p; side = lambda s2, p: (lambda q: Vector((x + s2 * q[0], q[1], q[2])))(own(s2, p)); su = SPAL['suit']; wide = 0.180 * thick
    b.tube([hip + Vector((0, 0.02, -0.02)), hip + Vector((0, -0.04, 0.16)), (hip + sh) / 2 + Vector((0, 0, 0.06)), sh + Vector((0, 0.0, -0.03)), sh + Vector((0, 0.03, 0.05))], 1.0, 'suit', segs=14, squash=(wide, 0.112), scale=[0.9, 0.95, 1.0, 1.04, 0.6]).pal(su)
    b.tube([sh + Vector((0, 0.04, 0.04)), head + Vector((0, 0.0, -0.10))], 0.056, 'suit', segs=10).pal(SPAL['red' if not driver else 'black'])
    Mh = T(head) @ RX(-0.05); b.sphere(1.0, Mh, 'helmet', u=24, v=14, scale=(0.126, 0.146, 0.136))                                                                      # helmets with a wide dark visor and a small peak
    def shell(az, el, k): a_, e_ = rad(az), rad(el); return Mh @ Vector((0.126 * k * math.sin(a_) * math.cos(e_), 0.146 * k * math.cos(a_) * math.cos(e_), 0.136 * k * math.sin(e_)))
    hi = lambda q: 21 - 9 * abs(q) ** 3; lo = lambda q: -13 + 7 * abs(q) ** 3; qs = np.linspace(-1, 1, 15); b.grid([[shell(78 * q, lo(q) + (hi(q) - lo(q)) * t, 1.012) for q in qs] for t in np.linspace(0, 1, 5)], 'visor').orient_last(lambda c: c - head)
    rim_ = [shell(78 * q, hi(q), 1.010) for q in qs] + [shell(78 * q, lo(q), 1.010) for q in qs[::-1]]; b.tube(rim_ + rim_[:1], 0.0030, 'trim', segs=5, caps=False); b.grid([[shell(62 * q, hi(q) + 4, 1.0) + Vector((0, d * (1 - q * q) ** 0.5, d * 0.12)) for q in qs] for d in (0.0, 0.028, 0.052)], 'trim').orient_last(lambda c: Vector((0, 0, 1)))
    for w0, w1, c in ((-4.5, 4.5, 'red'),):                                      # a stripe over the crown
        b.grid([[shell(0, e, 1.006) + (Mh.to_3x3() @ Vector((dx, 0, 0))) for dx in (-0.016, 0.0, 0.016)] for e in range(30, 178, 12)], 'suit').orient_last(lambda c: c - head).pal(SPAL['red' if driver else 'suit'])
    for s2 in (-1, 1):
        el, ha = side(s2, elbow), side(s2, hand); shj = sh + Vector((s2 * wide, 0.01, -0.015))
        b.tube([shj, (shj + el) / 2 + Vector((s2 * 0.01, 0, 0)), el], 0.051, 'suit', segs=10, scale=[1.1, 1.0, 0.9]).pal(su); b.tube([el, (el + ha) / 2, ha - (ha - el).normalized() * 0.05], 0.044, 'suit', segs=10, scale=[1.0, 0.9, 0.78]).pal(su); b.sphere(1.0, T(ha), 'interior', u=10, v=8, scale=(0.040, 0.052, 0.047)).pal(IP['tan'])
        hj = hip + Vector((s2 * 0.092 * thick, 0.0, 0.0)); kn, fo = side(s2, knee), side(s2, foot); b.tube([hj, (hj + kn) / 2, kn], 0.076, 'suit', segs=10, scale=[1.1, 1.0, 0.82]).pal(su); b.tube([kn, (kn + fo) / 2, fo], 0.060, 'suit', segs=10, scale=[1.0, 0.88, 0.72]).pal(su); b.box((0.082, 0.10, 0.19), T(fo + Vector((0, 0.03, 0.03))) @ RX(boot), 'suit', bevel=0.02).pal(SPAL['black'])
        buckle = hip + Vector((0, 0.11, 0.075)); b.tube([side(s2, strap), sh + Vector((s2 * 0.075, 0.0, 0.085)), sh + Vector((s2 * 0.07, 0.112, -0.03)), (hip + sh) / 2 + Vector((s2 * 0.05, 0.127, 0.03)), buckle], 1.0, 'harness', segs=6, squash=(0.024, 0.004)); b.tube([buckle, hip + Vector((s2 * 0.13, 0.085, 0.04)), hip + Vector((s2 * 0.210, -0.06, -0.06))], 1.0, 'harness', segs=6, squash=(0.024, 0.004))
    b.cyl(0.028, 0.028, 0.02, T(hip + Vector((0, 0.115, 0.075))) @ Z2Y, 'metal_bright', segs=10)
    return b


# ---- gloves ------------------------------------------------------------------------------------------------------------------------
def capsule(bm, pts, rs, step=.0028, segs=14):
    """a limb with round ends through the points, thickness rs"""
    q = smooth([(*p, r) for p, r in zip(pts, rs)], max(4, int(sum((Vector(a) - Vector(c)).length for a, c in zip(pts, pts[1:])) / step))); C = [Vector(p[:3]) for p in q]; R = [p[3] for p in q]
    t0 = (C[1] - C[0]).normalized(); t1 = (C[-1] - C[-2]).normalized()
    pre = [(C[0] - t0 * R[0] * math.cos(a), R[0] * math.sin(a), t0) for a in np.linspace(.12, math.pi / 2, 6)[:-1]]; post = [(C[-1] + t1 * R[-1] * math.cos(a), R[-1] * math.sin(a), t1) for a in np.linspace(math.pi / 2, .12, 6)[1:]]
    mid = [(C[i], R[i], (C[min(i + 1, len(C) - 1)] - C[max(i - 1, 0)]).normalized()) for i in range(len(C))]; rings = []; pu = Vector((.31, .52, .79))
    for p, r, t in pre + mid + post:
        u = (pu - t * pu.dot(t)).normalized(); pu = u; w = t.cross(u); rings.append([bm.verts.new(p + (u * math.cos(TAU * k / segs) + w * math.sin(TAU * k / segs)) * r) for k in range(segs)])
    for A, B in zip(rings, rings[1:]):
        for k in range(segs): bm.faces.new([A[k], A[(k + 1) % segs], B[(k + 1) % segs], B[k]])
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])


def tmp_eval(me, mods):
    ob = bpy.data.objects.new('tmp', me); bpy.context.scene.collection.objects.link(ob)
    for kind, kw in mods:
        m = ob.modifiers.new('m', kind)
        for k, v in kw.items(): setattr(m, k, v)
    out = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(ob); return out


def glove(b, W, R, rr, side, theta, elbow, look, tris=1150, phi=25.0):
    """A gloved hand that grips a steering wheel rim. W: wheel frame (z towards the driver), R: rim radius, rr: rim thickness (radius),
    side: +1 right, theta: degrees above the horizontal, elbow: world point, look: materials and colours."""
    def L(o, n, t):                                                      # outward, towards the driver, along the rim (up): bent round the rim
        a = rad(theta) + t / R; a = a if side > 0 else math.pi - a; return W @ Vector(((R + o) * math.cos(a), (R + o) * math.sin(a), n))
    def q(rho, f, t): return L(rho * math.cos(rad(f)), rho * math.sin(rad(f)), t)
    bm = bmesh.new(); tk = (.0315, .0108, -.0098, -.0290); rk = (.0094, .0098, .0094, .0084); mcp = []; dip = rr + .0112
    for k, (t, r) in enumerate(zip(tk, rk)):
        e = (-.001, .002, .0005, -.002)[k]; f0 = phi + (4, 0, 2, 8)[k]
        pts = [q(.0405 + e, f0, t), q(.0405 + e, f0 - 34, t * .99), q(.0385 + e, f0 - 68, t * .97), q(.0325 + e * .5, f0 - 104, t * .95), q(dip + .001, f0 - 142, t * .93), q(dip - .0010, f0 - 176, t * .92), q(dip - .0016, f0 - 208 + (0, 0, 4, 14)[k], t * .91)]
        capsule(bm, pts, [r * 1.12, r * 1.0, r * 1.10, r * .97, r * 1.04, r * .97, r * .90]); mcp.append(pts[0])
    wrist = L(.021, .080, -.053); el = Vector(elbow); d = (el - wrist).normalized(); across = (L(.021, .080, -.020) - wrist).normalized(); across = (across - d * across.dot(d)).normalized(); back = d.cross(across)
    if back.dot(mcp[1] - L(0, 0, 0)) < 0: back = -back
    wk = [wrist + across * a - d * .004 for a in (.0165, .006, -.0055, -.0155)]
    for k in range(4):                                                    # the back of the hand
        m = (mcp[k] + wk[k]) / 2 + back * .0035; capsule(bm, [mcp[k], m, wk[k]], [(.0118, .0125, .0118, .0104)[k], .0128, .0125])
    capsule(bm, [L(.030, .008, .022), L(.026, .034, .004), L(.022, .060, -.026)], [.0125, .0155, .0150]); capsule(bm, [L(.027, .010, -.024), L(.021, .036, -.034), L(.020, .062, -.046)], [.0130, .0155, .0150])
    capsule(bm, [L(.024, .064, -.034), L(.013, .046, -.008), L(.001, .0375, .018), q(rr + .0128, 112, .042), q(rr + .0112, 120, .060), q(rr + .0105, 124, .072)], [.0150, .0158, .0135, .0112, .0115, .0096])   # thumb
    capsule(bm, [wrist - d * .012, wrist + d * .010, wrist + d * .034], [.0215, .0225, .0245]);  capsule(bm, [wrist + across * .010, wrist + across * .010 + d * .03], [.0195, .0215]); capsule(bm, [wrist - across * .010, wrist - across * .010 + d * .03], [.0195, .0215])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('hand'); bm.to_mesh(me); bm.free()
    hi = tmp_eval(me, [('REMESH', dict(mode='VOXEL', voxel_size=.0015, use_smooth_shade=True)), ('SMOOTH', dict(factor=.5, iterations=5))])
    n = sum(len(p.vertices) - 2 for p in hi.polygons); lo = tmp_eval(hi, [('DECIMATE', dict(ratio=tris / n, use_collapse_triangulate=True))])
    vs = [v.co.copy() for v in hi.vertices]; bvh = BVHTree.FromPolygons(vs, [tuple(p.vertices) for p in hi.polygons]); hn = [v.normal.copy() for v in hi.vertices]; pol = [tuple(p.vertices) for p in hi.polygons]
    def nrm(p):
        loc, no, i, _ = bvh.find_nearest(p); w = [1 / (1e-5 + (vs[j] - loc).length) for j in pol[i]]; s = Vector((0, 0, 0))
        for j, k in zip(pol[i], w): s += hn[j] * k
        return s.normalized()
    # the hand itself: palm and fingers in one leather, the back of the hand in another
    g = bmesh.new(); g.from_mesh(lo); uv = g.loops.layers.uv.new('UVMap'); cn = g.verts.layers.float_vector.new('cn'); mats = [look['palm'][0], look['back'][0]]; km = sum(mcp, Vector()) / 4; axis = (wrist - km).normalized()
    for v in g.verts: v[cn] = nrm(v.co)
    for f in g.faces:
        c = f.calc_center_median(); s = (c - km).dot(axis) / (wrist - km).length; no = nrm(c); onback = .06 < s < 1.02 and no.dot(back) > .38; f.material_index = 1 if onback else 0; f.smooth = True
        rect = look['back' if onback else 'palm'][1]; e = (across, back, axis); ax = max(range(3), key=lambda i: abs(no.dot(e[i]))); a, c2 = [i for i in (2, 1, 0) if i != ax]
        for lp in f.loops:
            p = lp.vert.co - km
            if len(rect) == 2: lp[uv].uv = rect
            else: h = (rect[3] - rect[1]); y = abs((p.dot(e[c2]) / .26 / h + 40.3) % 2 - 1); lp[uv].uv = (p.dot(e[a]) / .26, rect[1] + h * y)      # folded back and forth inside its strip
    out = bpy.data.meshes.new(b.node); g.to_mesh(out); g.free()
    for m in mats: out.materials.append(get_mat(m))
    body.add_part(b.node, out)
    # laid on the surface: stitched lines on the back, knuckle pads
    def on(p, lift=.0004):
        loc, no, i, _ = bvh.ray_cast(p + back * .05, -back, .09)
        if loc is None: loc, no, i, _ = bvh.find_nearest(p)
        return loc + no * lift
    for k in range(3):
        a0 = (mcp[k] + mcp[k + 1]) / 2; a1 = (wk[k] + wk[k + 1]) / 2; stitch(b, [on(a0.lerp(a1, s), .0003) for s in np.linspace(.18, .80, 12)], back, step=.0064, l=.0043, w=.0015, h=.0009, uv=look['thread'])
    for k in range(4):
        c = mcp[k] + (back * .006); t1 = (mcp[0] - mcp[3]).normalized(); r = rk[k] * .74; P = []
        nose = (c - L(0, 0, tk[k])).normalized(); u2 = nose.cross(t1).normalized()
        for rho, lift in ((1.0, .0002), (.80, .0018), (.02, .0026)):
            row = []
            for j in range(9):
                a = TAU * j / 8; p = c + (t1 * math.cos(a) + u2 * math.sin(a) * 1.25) * r * rho; loc, no, i, _ = bvh.ray_cast(p + nose * .03, -nose, .06)
                if loc is None: loc, no, i, _ = bvh.find_nearest(p)
                row.append(loc + no * lift)
            P.append(row)
        sheet(b, P, look['pad'][0], look['pad'][1] if len(look['pad'][1]) == 4 else LEATHER, .3, want=nose)
        if len(look['pad'][1]) == 2: b.pal(look['pad'][1])
    def seam(P, away, n=16):                                                # a thread laid on the skin, seen from the side `away` points to
        out = []
        for p in smooth(P, n):
            p = Vector(p); loc, no, i, _ = bvh.ray_cast(p + away * .05, -away, .09)
            if loc is None: loc, no, i, _ = bvh.find_nearest(p)
            out.append((loc + no * .0003, no))
        return out
    see = (W.to_3x3() @ Vector((-.28 * side, .10, 1))).normalized()
    for P in ([q(rr + .0118, 118, .068), q(rr + .0122, 114, .050), L(-.004, .036, .030), L(.004, .044, .010), L(.014, .055, -.012), L(.020, .066, -.034)],
              [q(.0405, phi + 14, tk[0] + .006), L(.036, .030, .020), L(.031, .048, .002), L(.027, .064, -.020)]):
        S = seam(P, see); no = S[len(S) // 2][1]; stitch(b, [p for p, _ in S], lambda c, S=S: min(S, key=lambda e: (e[0] - c).length)[1], step=.0062, l=.0043, w=.0015, h=.0010, uv=look['thread'])
    # cuff, strap with its button, sleeve
    def ring(s, r, k=1.0): return [wrist + d * s + (across * math.cos(TAU * j / 20) * r * 1.22 + back * math.sin(TAU * j / 20) * r * k) for j in range(21)]
    cr = look['palm'][1] if len(look['palm'][1]) == 4 else LEATHER
    sheet(b, [ring(.016, .0246), ring(.022, .0262), ring(.040, .0278), ring(.056, .0305), ring(.060, .0312), ring(.0605, .0290)], look['palm'][0], cr, .3, want=lambda c: c - (wrist + d * (c - wrist).dot(d)))
    if len(look['palm'][1]) == 2: b.pal(look['palm'][1])
    sheet(b, [ring(.0215, .0262), ring(.0220, .0288), ring(.0235, .0296), ring(.0345, .0304), ring(.0360, .0296), ring(.0365, .0272)], look['strap'][0], LEATHER, .3, want=lambda c: c - (wrist + d * (c - wrist).dot(d))).pal(look['strap'][1])
    side_ = (back * .55 + across * .85).normalized() * 1; sp = wrist + d * .029 + across * .0304 * 1.22 * .72 + back * .0304 * .70; sn = (sp - (wrist + d * .029)).normalized()
    b.lathe([(.0062, -.001), (.0062, .0012), (.0044, .0026), (.0004, .0030)], T(sp) @ align_z(sn), 'metal_bright', segs=14).pal(MP[look['button']])
    stitch(b, [Vector(p) for p in ring(.0545, .0311)], lambda c: c - (wrist + d * (c - wrist).dot(d)), step=.0068, l=.0045, w=.0014, h=.0008, uv=look['thread'])
    far = (el - wrist).length; rows = []
    for s, r in ((.050, .0300), (.0505, .0345), (.054, .0366), (.066, .0372), (.070, .0364), (.074, .0392), (.10, .0410), (.14, .0425), (.19, .0445), (.25, .0480), (min(.36, far), .0540)): rows.append([wrist + d * s + (across * math.cos(TAU * j / 16) * r * 1.10 + back * math.sin(TAU * j / 16) * r * .96) for j in range(17)])
    axis_out = lambda c: c - (wrist + d * (c - wrist).dot(d))
    sheet(b, rows[:5], 'suit', LEATHER, .3, want=axis_out).pal(look['band']); sheet(b, rows[4:], 'suit', LEATHER, .3, want=axis_out).pal(look['sleeve'])
    if look.get('stripe'):
        for s in (.112, .124): sheet(b, [[wrist + d * (s + e) + (across * math.cos(TAU * j / 16) * r * 1.10 + back * math.sin(TAU * j / 16) * r * .96) for j in range(17)] for e, r in ((0, .0424), (.007, .0428))], 'suit', LEATHER, .3, want=axis_out).pal(look['stripe'])
    return lo


def seam_free_done(b, sharp): b.done(sharp=sharp)
