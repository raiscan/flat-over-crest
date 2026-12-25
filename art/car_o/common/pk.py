"""Tools for the parts on the outside of the vans (from art/car_k): bars that follow the skin, tape, lamps, letters, chambers."""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix
import design as D
import body, layout
from builder import *
from common import sstep, get_mat, outline
from parts_wheel import wheel, WHEELS, NODE_ORIGIN, pip_strokes

fl = float
XW, YW, ZW = D.XW, D.YW, D.ZW
INFO = {'head': [], 'drive': [], 'exhaust': [], 'brake_lamp': []}
rad = math.radians
FW = lambda c: Vector((0, 1, 0))
BW = lambda c: Vector((0, -1, 0))
UP = lambda c: Vector((0, 0, 1))
DN = lambda c: Vector((0, 0, -1))
OUT = lambda c: Vector((1.0 if c.x > 0 else -1.0, 0, 0))
SILVER = 'metal_dark'                                                       # sticky silver tape


def swatch(b, k):
    """the last primitive in the plain first, second or third colour of the van, or a fixed colour of the atlas"""
    return b.pal(layout.explicit(layout.SW[k]))


def loop_strip(b, rings, mat, closed=True, caps=True):
    """skin over a list of equal point rings"""
    def fn():
        vs = [[b.bm.verts.new(Vector(p)) for p in r] for r in rings]; n = len(rings[0])
        for i in range(len(rings) - 1):
            for j in range(n if closed else n - 1):
                k = (j + 1) % n; b.bm.faces.new([vs[i][j], vs[i][k], vs[i + 1][k], vs[i + 1][j]])
        if caps and closed:
            b.bm.faces.new(vs[0][::-1]); b.bm.faces.new(vs[-1])
    b._run(fn, mat); return b


def solid(b):
    """the last primitive is a closed body: normals outward"""
    bmesh.ops.recalc_face_normals(b.bm, faces=b.last)
    for f in b.last: f[b.fixed] = 1
    return b


def strake(b, xs, z, prof, mat, pt=None, caps=True):
    """bar that follows the nose (or tail) across the car. prof: closed list of (back from the skin, height)"""
    pt = pt or front_pt; sg = -1.0 if pt is front_pt else 1.0; rings = []
    for x in xs:
        p, _ = pt(x, z)
        if p is None: continue
        rings.append([(x, p.y + sg * d, z + h) for d, h in prof])
    return loop_strip(b, rings, mat, caps=caps)


def skin_grid(xs, zs, back, pt=None, zc=None):
    pt = pt or front_pt; sg = -1.0 if pt is front_pt else 1.0; P = []
    for z in zs:
        row = []
        for x in xs:
            p, _ = pt(x, zc if zc is not None else z); row.append((x, (p.y if p else 1.7 * -sg) + sg * back, z))
        P.append(row)
    return P


def rrect(w, h, r, n=5):
    out = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(n + 1): a = rad(a0 + 90 * k / n); out.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return out


def rr_at(a, hw, hh, r):
    """where the direction a meets a rounded rectangle"""
    c, s = math.cos(a), math.sin(a); t = min(hw / max(abs(c), 1e-9), hh / max(abs(s), 1e-9)); x, y = c * t, s * t
    if abs(x) > hw - r and abs(y) > hh - r:
        u, v = math.copysign(hw - r, c), math.copysign(hh - r, s); B = c * u + s * v; q = B + math.sqrt(max(0.0, B * B - (u * u + v * v - r * r))); x, y = c * q, s * q
    return x, y


def tape(b, pts, side, w, mat=SILVER, uv=None, lift=0.0012, jag=0.0):
    """a strip of tape through (point, normal) pairs; side: direction across the strip. Its ends are torn, not cut"""
    side = Vector(side); P = []
    for i, (p, n) in enumerate(pts):
        n = Vector(n).normalized(); s = (side - n * side.dot(n)).normalized(); t = (Vector(pts[min(i + 1, len(pts) - 1)][0]) - Vector(pts[max(i - 1, 0)][0])).normalized(); e = (-1 if i == 0 else 1) if i in (0, len(pts) - 1) else 0
        P.append([Vector(p) + n * lift + s * w * (k / 4 - 0.5) + t * (e * jag * (0.0, 0.9, -0.3, 1.0, 0.2)[k]) for k in range(5)])
    n0 = [Vector(q[1]) for q in pts]; mid = [Vector(q[0]) for q in pts]
    b.grid(P, mat).orient_last(lambda c: n0[min(range(len(mid)), key=lambda i: (mid[i] - c).length_squared)])
    if uv: b.pal(uv)
    return b


def emblem(b, M, R, line='metal_bright', lift=0.0012):
    """local Z faces the viewer, local Y is up"""
    for r, pts in pip_strokes(R): b.tube([M @ Vector((x, y, lift + r * 0.4)) for x, y in pts], 1.0, line, segs=6, squash=(r, r))
    return b


def face(p, d, up=(0, 0, 1), roll=0.0):
    """place where local z looks along d, local y is up and local x runs to the viewer's right"""
    z = Vector(d).normalized(); y = Vector(up); y = (y - z * y.dot(z)).normalized(); x = y.cross(z); M = Matrix((x, y, z)).transposed().to_4x4(); M.translation = Vector(p); return M @ RZ(roll)


def round_lamp(b, g, M, R, kind, shell=True, info=None, glass='lamp_glass', bulb=True):
    """round lamp with a chrome ring; local z looks forward, local y up. kind: lamp_head or lamp_drive"""
    Mi = M.inverted(); zf = M.to_3x3() @ Vector((0, 0, 1)); C = M.translation.copy(); k = R / 0.069; fwd = lambda c: zf; away = lambda s: (lambda c: (c - C) - zf * s)
    if shell: b.lathe([(0.012, -0.0720 * k), (0.030 * k, -0.0690 * k), (0.050 * k, -0.0560 * k), (0.0640 * k, -0.0340 * k), (R + 0.0015, -0.0120), (R + 0.0040, -0.0100)], M, 'trim', segs=36); b.orient_last(away(0.03))
    b.lathe([(R + 0.0030, -0.0130), (R + 0.0074, -0.0110), (R + 0.0080, -0.0020), (R + 0.0066, 0.0030), (R + 0.0030, 0.0052), (R - 0.0010, 0.0040), (R - 0.0022, 0.0005)], M, 'metal_bright', segs=44); b.orient_last(lambda c: away(-0.04)(c) if (Mi @ c).xy.length > R + 0.0015 else zf)
    b.lathe([(R - 0.002, -0.0010), (R * 0.93, -0.012 * k), (R * 0.76, -0.028 * k), (R * 0.52, -0.042 * k), (R * 0.28, -0.050 * k), (0.011, -0.052 * k)], M, 'lamp_reflector', segs=36).orient_last(fwd)
    b.cyl(0.0085, 0.0070, 0.026, M @ T(0, 0, -0.039 * k), kind, segs=12); b.lathe([(0.0140, -0.026), (0.0140, -0.019), (0.0115, -0.0155), (0.0005, -0.0145)], M, 'metal_bright', segs=16).orient_last(fwd)
    b.lathe([(R * 0.56, -0.0385 * k), (R * 0.36, -0.0460 * k), (0.012, -0.0505 * k)], M, kind, segs=28).orient_last(fwd)
    g.lathe([(R - 0.0015, 0.0012), (R * 0.94, 0.0040 * k), (R * 0.78, 0.0080 * k), (R * 0.52, 0.0112 * k), (R * 0.26, 0.0128 * k), (0.0005, 0.0133 * k)], M, glass, segs=36).orient_last(fwd)
    if info: INFO[info].append(M @ Vector((0, 0, 0.004)))


def square_lamp(b, g, M, W, H, kind, info=None, r=0.010):
    """square lamp in a slim black frame"""
    Mi = M.inverted(); zf = M.to_3x3() @ Vector((0, 0, 1)); C = M.translation.copy(); fwd = lambda c: zf; N = 48; sq = lambda k, dw, r_: rr_at(2 * math.pi * k / N, W + dw, H + dw, r_); P = lambda dw, r_, z: [M @ Vector((*sq(k, dw, r_), z)) for k in range(N)]
    loop_strip(b, [P(0.0070, r + 0.004, -0.050), P(0.0070, r + 0.004, 0.001), P(0.0050, r + 0.003, 0.0034), P(0.0018, r + 0.001, 0.0034), P(0.0, r, 0.0010), P(0.0, r, -0.012)], 'trim', caps=False); b.orient_last(lambda c: (c - C) - zf * zf.dot(c - C) + zf * 0.02 if max(abs((Mi @ c).x) - W, abs((Mi @ c).y) - H) > 0.0045 else zf)
    R = min(W, H); rings = []
    for t in np.linspace(0, 1, 10): f = 1.0 - 0.84 * t; m = fl(sstep(0.05, 0.75, t)); rings.append([M @ Vector((q[0] * f * (1 - m) + R * 1.05 * f * math.cos(2 * math.pi * k / N) * m, q[1] * f * (1 - m) + R * 1.05 * f * math.sin(2 * math.pi * k / N) * m, -0.0085 - 0.045 * (1 - (1 - t) ** 2.0))) for k in range(N) for q in (sq(k, -0.0005, r),)])
    loop_strip(b, rings, 'lamp_reflector', caps=False); b.orient_last(fwd)
    b.cyl(0.0080, 0.0068, 0.030, M @ T(0, 0, -0.040), kind, segs=12); b.lathe([(0.0130, -0.028), (0.0130, -0.021), (0.0105, -0.0175), (0.0005, -0.0165)], M, 'metal_bright', segs=16).orient_last(fwd)
    b.lathe([(R * 0.60, -0.0425), (R * 0.40, -0.0480), (0.0135, -0.0525)], M, kind, segs=26).orient_last(fwd)
    rings = [[M @ Vector((q[0] * f, q[1] * f, 0.0004 + 0.0056 * (1 - f ** 2.6))) for k in range(N) for q in (sq(k, -0.0004, r),)] for f in (1.0, 0.94, 0.80, 0.58, 0.32, 0.002)]
    loop_strip(g, rings, 'lamp_glass', caps=False); g.orient_last(fwd)
    if info: INFO[info].append(C.copy())


def curve(pts, n):
    """n points evenly along a smooth curve"""
    p = np.array([list(q) for q in pts], float); p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); out = []
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1], p[i], p[i + 1], p[i + 2]
        for t in np.linspace(0, 1, 13)[:-1]: out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(p[-2]); q = np.array(out); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]); s = np.linspace(0, L[-1], n)
    return np.stack([np.interp(s, L, q[:, k]) for k in range(q.shape[1])], 1)


def turn_lens_rims():
    """the returns round the flush lenses are seen from inside the lamp: black housing, turned to face it"""
    for me in body.PARTS.get('lamps', []):
        if me.name.startswith('lampglass'):
            me.materials.append(get_mat('trim')); ti = len(me.materials) - 1
            bm = bmesh.new(); bm.from_mesh(me); cnl = bm.verts.layers.float_vector.get('cn')
            for f in bm.faces: f.material_index = ti; f.normal_flip()
            if cnl:
                for v in bm.verts: v[cnl] = -Vector(v[cnl])
            bm.to_mesh(me); bm.free()


def plate_quad(b, M, w, h, rect, y=0.0):
    b.quad([M @ Vector(p) for p in ((-w / 2, -h / 2, y), (w / 2, -h / 2, y), (w / 2, h / 2, y), (-w / 2, h / 2, y))], 'plate', uvs=[(rect[0], rect[1]), (rect[2], rect[1]), (rect[2], rect[3]), (rect[0], rect[3])]); n = M.to_3x3() @ Vector((0, 0, 1)); return b.orient_last(lambda c: n)


FACE_F = lambda p, roll=0.0: T(p) @ Z2Y @ RZ(math.pi + roll)                # local z to the front, x to the viewer's right, y up
FACE_R = lambda p, roll=0.0: T(p) @ RX(math.pi / 2) @ RZ(roll)              # the same for the tail


def chamber(b, sx, x0, x1, z0, z1, mat, vertical, depth=0.012, pitch=0.0125, amp=0.0020):
    cols = max(3, int(round((x1 - x0) / (pitch / 2 if vertical else 0.014)))); rows = 3 if vertical else max(4, int(round((z1 - z0) / (pitch / 2)))); P = []
    for j in range(rows + 1):
        z = z0 + (z1 - z0) * j / rows; row = []
        for i in range(cols + 1):
            p, n = rear_pt(sx * (x0 + (x1 - x0) * i / cols), z); n = -n if n.y > 0 else n; k = i if vertical else j; row.append(p - n * (depth + (amp if k % 2 else -amp)))
        P.append(row)
    b.grid(P, mat).orient_last(lambda c: Vector((sx * 0.4, -1.0, 0.0)))
    c, _ = rear_pt(sx * (x0 + x1) / 2, (z0 + z1) / 2); return c


STROKE = {'W': (1.10, [[(0, 1), (0.27, 0), (0.55, 0.78), (0.83, 0), (1.10, 1)]]), 'A': (0.82, [[(0, 0), (0.41, 1), (0.82, 0)], [(0.17, 0.36), (0.65, 0.36)]]),
          'D': (0.74, [[(0, 0), (0, 1), (0.34, 1), (0.60, 0.88), (0.74, 0.62), (0.74, 0.38), (0.60, 0.12), (0.34, 0), (0, 0)]]), 'R': (0.72, [[(0, 0), (0, 1), (0.38, 1), (0.62, 0.90), (0.66, 0.74), (0.60, 0.58), (0.38, 0.48), (0, 0.48)], [(0.34, 0.48), (0.72, 0)]]), 'N': (0.76, [[(0, 0), (0, 1), (0.76, 0), (0.76, 1)]]),
          'E': (0.62, [[(0.62, 1), (0, 1), (0, 0), (0.62, 0)], [(0, 0.52), (0.52, 0.52)]])}


def stroke_word(b, word, M, h, mat='metal_bright', r=0.0042, lean=0.18, gap=0.30):
    """a small metal script out of bent wire; M: middle of the word, local z to the viewer, y up"""
    total = sum(STROKE[c][0] for c in word) + gap * (len(word) - 1); x = -total / 2
    for c in word:
        w, lines = STROKE[c]
        for l in lines: b.tube([M @ Vector(((x + u + lean * v) * h, (v - 0.5) * h, r * 0.7)) for u, v in l], 1.0, mat, segs=6, squash=(r, r))
        x += w + gap
    return total * h


def wiper(tag, px, xe, REACH):
    """blade lying along its arm at the foot of the screen, clear of the curved glass wherever it stands"""
    G = lambda x, y: top_pt(x, y, 'gh'); py = body.scr_front(px) - 0.014; p0, _ = G(px, py)
    ob = body.MASTER['gh_ob'].data; acc = Vector((0, 0, 0))
    for v in ob.vertices:
        if (v.co - p0).length < 0.55 and body.f_windscreen(v.co) < 0 and v.co.y > 0.8 and v.co.z > 1.1 and v.normal.y > 0.2 and v.normal.z > 0.1: acc += v.normal
    ax = acc.normalized(); piv = p0 + ax * 0.004; NODE_ORIGIN['wiper_' + tag] = piv
    ye = body.scr_front(xe) - 0.036; e = G(xe, ye)[0] - piv; e = (e - ax * e.dot(ax)).normalized(); side = ax.cross(e); side = side if side.z > 0 else -side
    def rise(r):
        best = -1.0
        for k in range(0, 100, 5):
            a = rad(k); d = e * math.cos(a) + side * math.sin(a); hit = body.MASTER['gh'][0].ray_cast(piv + d * r + ax * 0.25, -ax)
            if hit[0] is not None and body.f_windscreen(hit[0]) < 0.004: best = max(best, 0.25 - hit[3])
        return best
    rs = np.linspace(0.045, REACH, 12); hs = [rise(r) for r in rs]; good = [(r, h) for r, h in zip(rs, hs) if h > -0.5]
    q = np.polyfit([g[0] for g in good], [g[1] for g in good], 2); f = lambda r: fl(np.polyval(q, r)); lift = max(h - f(r) for r, h in good) + 0.0025
    P = lambda r, up, s=0.0: piv + e * r + ax * (f(r) + lift + up) + side * s
    b = MB('wiper_' + tag)
    b.lathe([(0.0175, -0.014), (0.0170, 0.006), (0.0135, 0.015), (0.0100, 0.019), (0.0004, 0.020)], T(piv) @ align_z(ax), 'trim', segs=16)
    rb = np.linspace(REACH - 0.36, REACH, 8); b.tube([P(r, 0.0035) for r in rb], 1.0, 'trim', segs=6, squash=(0.0045, 0.0022)); b.tube([P(r, 0.0100) for r in rb], 1.0, 'trim', segs=6, squash=(0.0030, 0.0070))
    mid = REACH - 0.18
    b.tube([piv + ax * 0.015, P(0.065, 0.024), P(mid * 0.6, 0.026), P(mid - 0.02, 0.021), P(mid, 0.0170)], 1.0, 'trim', segs=8, squash=(0.0045, 0.0085), scale=[1.25, 1.15, 0.95, 0.8, 0.7])
    b.tube([P(mid - 0.085, 0.0145), P(mid - 0.045, 0.0180), P(mid, 0.0195), P(mid + 0.045, 0.0180), P(mid + 0.085, 0.0145)], 1.0, 'trim', segs=6, squash=(0.0032, 0.0056))
    b.done(sharp=45)


