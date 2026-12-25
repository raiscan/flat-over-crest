"""Everything on the outside of the Bogey that is not sheet metal: lamps, grille, bumpers, plates, letters. What makes a rally car of it stands in nodes of its own
(wing, lamp_pod, roof_vent, pins, guard, flap_*): without them the car is complete and plain."""
import bpy, bmesh, math, os, sys
import numpy as np
from mathutils import Vector, Matrix
import design as D
import body, layout
from builder import *
from common import sstep, get_mat, outline
from parts_wheel import wheel, WHEELS, NODE_ORIGIN, emblem, ACC

fl = float
XW, YW, ZW = D.XW, D.YW, D.ZW
INFO = {'head': [], 'drive': [], 'exhaust': [], 'brake_lamp': []}
rad = math.radians
FW = lambda c: Vector((0, 1, 0))
BW = lambda c: Vector((0, -1, 0))
UP = lambda c: Vector((0, 0, 1))
PL_F, PL_R = (0.0, 0.79, 1.0, 1.0), (0.0, 0.58, 1.0, 0.79)                    # front and rear plate in the picture `plate` (u0, v0, u1, v1). Stickers belong into livery_decals: the plain road car leaves that picture out
# places in the picture `lplate`: the plate itself, then plain colours: string, back of the plate, tape
LP_FACE, LP_STRING, LP_BACK, LP_TAPE = (0.0, 0.125, 0.875, 1.0), (0.9375, 0.55), (0.9375, 0.80), (0.9375, 0.20)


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


def tape(b, pts, side, w, mat='trim', uv=None, lift=0.0012, jag=0.0):
    """a strip of tape through (point, normal) pairs; side: direction across the strip. Its ends are torn, not cut"""
    side = Vector(side); P = []
    for i, (p, n) in enumerate(pts):
        n = Vector(n).normalized(); s = (side - n * side.dot(n)).normalized(); t = (Vector(pts[min(i + 1, len(pts) - 1)][0]) - Vector(pts[max(i - 1, 0)][0])).normalized(); e = (-1 if i == 0 else 1) if i in (0, len(pts) - 1) else 0
        P.append([Vector(p) + n * lift + s * w * (k / 4 - 0.5) + t * (e * jag * (0.0, 0.9, -0.3, 1.0, 0.2)[k]) for k in range(5)])
    n0 = [Vector(q[1]) for q in pts]; mid = [Vector(q[0]) for q in pts]
    b.grid(P, mat).orient_last(lambda c: n0[min(range(len(mid)), key=lambda i: (mid[i] - c).length_squared)])
    if uv: b.pal(uv)
    return b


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


# ------------------------------------------------------------------ nose: one flat black grille, a thin line round its edge, four round lamps
GX, GZ0, GZ1 = body.GRL[2][0], body.GRL[0][1], body.GRL[1][1]
ZL = body.LAMPS[0][1]
CELL = 0.5430                                                               # border between the fields of the two lamps


def skin_y(x, z=ZL): p, _ = front_pt(x, z); return p.y if p is not None else fl(D.front_y(x))


def round_lamp(b, g, sx, lx, R):
    """bowl, bulb and domed glass behind a plain black ring"""
    x = sx * lx; C = Vector((x, skin_y(x) - 0.012, ZL)); M = T(C) @ RZ(-sx * 0.05) @ RX(0.03) @ Z2Y @ RZ(math.pi); Mi = M.inverted()                         # local z forward, x to the viewer's right, y up
    b.lathe([(R + 0.0100, -0.020), (R + 0.0100, 0.0060), (R + 0.0080, 0.0092), (R + 0.0040, 0.0094), (R + 0.0002, 0.0060), (R + 0.0002, -0.010)], M, 'trim', segs=44)
    b.orient_last(lambda c: M.to_3x3() @ (Vector((0, 0, 1)) + Vector(((Mi @ c).x, (Mi @ c).y, 0)).normalized() * (3 if (Mi @ c).xy.length > R + 0.009 else 0)))
    b.lathe([(R + 0.0030, -0.0060), (R * 0.97, -0.0130), (R * 0.86, -0.0300), (R * 0.66, -0.0460), (R * 0.40, -0.0560), (0.013, -0.0590)], M, 'lamp_reflector', segs=40).orient_last(FW)
    b.cyl(0.0085, 0.0070, 0.030, M @ T(0, 0, -0.043), 'lamp_head', segs=12); b.lathe([(0.0145, -0.030), (0.0145, -0.021), (0.0118, -0.0170), (0.0005, -0.0158)], M, 'metal_bright', segs=18).orient_last(FW)
    b.lathe([(R * 0.44, -0.0530), (R * 0.30, -0.0560), (0.0130, -0.0575)], M, 'lamp_head', segs=30).orient_last(FW)
    g.lathe([(R + 0.0002, 0.0020), (R * 0.94, 0.0060), (R * 0.80, 0.0105), (R * 0.56, 0.0145), (R * 0.28, 0.0166), (0.0005, 0.0172)], M, 'lamp_glass', segs=40).orient_last(FW)
    INFO['head'].append(M @ Vector((0, 0, 0.006)))


def lamp_field(b, sx, lx, R, x0, x1):
    """black panel round a lamp: from the round hole to the edges of its field"""
    z0, z1 = GZ0 - 0.004, GZ1 + 0.004; cs = [math.atan2(z - ZL, x - lx) for x in (x0, x1) for z in (z0, z1)]; A = sorted([2 * math.pi * k / 44 - math.pi for k in range(44)] + cs); IN, OUT = [], []
    for a in A + A[:1]:
        c, s = math.cos(a), math.sin(a); t = min(((x1 if c > 0 else x0) - lx) / c if abs(c) > 1e-6 else 9, ((z1 if s > 0 else z0) - ZL) / s if abs(s) > 1e-6 else 9); ring_ = R + 0.0095
        IN.append(Vector((sx * (lx + ring_ * c), skin_y(sx * (lx + ring_ * c)) - 0.0110, ZL + ring_ * s))); OUT.append(Vector((sx * (lx + t * c), skin_y(sx * (lx + t * c)) - 0.0110, ZL + t * s)))
    b.grid([IN, OUT], 'trim').orient_last(FW)


def nose():
    b = MB('lamps'); g = MB('lamps_glass'); bb = MB('body'); inner = body.LAMPS[1][0] - body.LAMPS[1][2] - 0.022
    bb.grid(skin_grid(np.linspace(-GX - 0.01, GX + 0.01, 33), (GZ0 - 0.02, 0.60, 0.68, GZ1 + 0.012), 0.068, zc=ZL), 'underbody').orient_last(FW)
    xm = np.linspace(-inner, inner, 25)
    for k in range(6): strake(bb, xm, GZ0 + 0.0200 + 0.0258 * k, [(0.0125, -0.0040), (0.0108, -0.0015), (0.0108, 0.0015), (0.0130, 0.0042), (0.044, 0.0080), (0.044, 0.0040)], 'trim')      # six flat bars
    for x in (-inner, inner): bb.box((0.010, 0.040, GZ1 - GZ0), T((x, skin_y(x) - 0.031, ZL)), 'trim', bevel=0.0015)
    for sx in (-1, 1):
        for (lx, _, R), x0, x1 in zip(body.LAMPS, (CELL, inner), (GX + 0.004, CELL)): lamp_field(bb, sx, lx, R, x0, x1); round_lamp(b, g, sx, lx, R)
    # frame, and in it the thin line in the third colour
    o = rrect(2 * GX, GZ1 - GZ0, 0.026, 7); cz = (GZ0 + GZ1) / 2; lean = lambda z: 0.060 * (z - ZL); fr = lambda k, d: [(x - math.copysign(k, x), skin_y(x - math.copysign(k, x)) - d - lean(cz + z - math.copysign(k, z)), cz + z - math.copysign(k, z)) for x, z in dense(o)]      # the face leans back a little, its frame with it
    loop_strip(bb, [fr(0.0010, 0.0140), fr(0.0010, 0.0050), fr(0.0125, 0.0050), fr(0.0135, 0.0060), fr(0.0135, 0.0160)], 'trim', caps=False); bb.orient_last(FW)
    q = fr(0.0066, 0.0040); bb.tube(q + q[:1], 1.0, 'paint', segs=6, squash=(0.0030, 0.0036), caps=False).pal(ACC)
    # the badge in the middle, big enough to be read from the pavement
    M = T((0, skin_y(0) - 0.0060, ZL)) @ Z2Y @ RZ(math.pi); emblem(bb, M, 0.0680, 'plate', lift=0.0030)
    b.done(sharp=40); g.done(sharp=60); turn_lens_rims(); return bb


def dense(o, step=0.055):
    """points along the long sides too, so that a loop can follow the curved nose"""
    out = []
    for p, q in zip(o, o[1:] + o[:1]): n = max(1, int(math.hypot(q[0] - p[0], q[1] - p[1]) / step)); out += [(p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n) for k in range(n)]
    return out


# ------------------------------------------------------------------ bumpers: deep, black, one piece from arch to arch
BC, BN, _ = outline(lambda x: D.YF - 0.046 * np.abs(np.asarray(x, float) / 0.80) ** 2.6, lambda y: D.side_x(y) + 0.013, lambda x: D.YR + 0.026 * np.abs(np.asarray(x, float) / 0.81) ** 2.6, 0.150, 0.140, (24, 14, 60, 14, 24))
BP = [(-0.078, 0.3520), (-0.016, 0.3440), (-0.0045, 0.3480), (0.0000, 0.3580), (0.0010, 0.4030), (-0.0045, 0.4075), (-0.0045, 0.4155), (0.0010, 0.4200), (0.0005, 0.5160), (-0.0045, 0.5320), (-0.0170, 0.5405), (-0.078, 0.5430)]
BEND = 1.622                                                                # where they end, just before the lip of the arch


def bumper(front):
    b = MB('bumper_F' if front else 'bumper_R'); idx = [i for i in range(len(BC)) if (BC[i][1] > BEND if front else BC[i][1] < -BEND)]; idx = idx if front else idx[::-1]; e = idx[-1] + (1 if front else -1); i = idx[-1]
    t = ((BEND if front else -BEND) - BC[i][1]) / (BC[e][1] - BC[i][1]); path = [(BC[j], BN[j]) for j in idx] + [(BC[i] + (BC[e] - BC[i]) * t, BN[i])]
    ring = lambda q, sx: [(sx * (q[0][0] + q[1][0] * o), q[0][1] + q[1][1] * o, z) for o, z in BP]
    loop_strip(b, [ring(q, -1) for q in path[::-1]] + [ring(q, 1) for q in path[1:]], 'trim'); solid(b); return b


def on_bumper(x, z, front, out=0.0):
    """point on the face of a bumper and its normal"""
    J = sorted((i for i in range(len(BC)) if (BC[i][1] > 1.70 if front else BC[i][1] < -1.70) and BC[i][0] < 0.80), key=lambda i: BC[i][0]); X = [fl(BC[i][0]) for i in J]; a = abs(x); f = lambda k, A: fl(np.interp(a, X, [fl(A[i][k]) for i in J]))
    n = Vector((math.copysign(f(0, BN), x) if x else 0.0, f(1, BN), 0)).normalized(); return Vector((x, f(1, BC), z)) + n * out, n


def bumper_patch(b, x0, x1, z0, z1, front, out, mat, uv=None, n=6):
    P = [[on_bumper(x0 + (x1 - x0) * i / n, z, front, out)[0] for i in range(n + 1)] for z in (z0, z1)]; b.grid(P, mat).orient_last(FW if front else BW)
    if uv:
        k = 0
        for f in b.last:
            for lp in f.loops: c = lp.vert.co; u = (c.x - x0) / (x1 - x0); lp[b.uv].uv = (uv[0] + (uv[2] - uv[0]) * u, uv[1] + (uv[3] - uv[1]) * (0 if abs(c.z - z0) < 1e-4 else 1))
    return b


def plate_quad(b, M, w, h, rect, y=0.0):
    b.quad([M @ Vector(p) for p in ((-w / 2, -h / 2, y), (w / 2, -h / 2, y), (w / 2, h / 2, y), (-w / 2, h / 2, y))], 'plate', uvs=[(rect[0], rect[1]), (rect[2], rect[1]), (rect[2], rect[3]), (rect[0], rect[3])]); n = M.to_3x3() @ Vector((0, 0, 1)); return b.orient_last(lambda c: n)


FACE_F = lambda p, roll=0.0: T(p) @ Z2Y @ RZ(math.pi + roll)                # local z to the front, x to the viewer's right, y up
FACE_R = lambda p, roll=0.0: T(p) @ RX(math.pi / 2) @ RZ(roll)              # the same for the tail


def chin(b):
    """soft black lip under the apron: it follows the nose round both corners and runs out before the wheel arches"""
    bvh = body.MASTER['low'][0]; z0 = 0.2660; piv = Vector((0.50, 1.700, z0)); path = []
    for x in np.linspace(0.0, 0.50, 12)[:-1]:
        p, _ = front_pt(x, z0); path.append((Vector((x, p.y, z0)), Vector((0, 1, 0))))
    for a in np.linspace(90, -16, 21):
        d = Vector((math.cos(rad(a)), math.sin(rad(a)), 0)); h = bvh.ray_cast(piv + d * 0.9, -d)[0]
        if h is not None and h.y > YW + D.RA + 0.016: path.append((h.copy(), d))
    P = [p for p, _ in path]; N = []
    for k in range(len(P)):
        t_ = P[min(k + 1, len(P) - 1)] - P[max(k - 1, 0)]; n = Vector((-t_.y, t_.x, 0)); n = n if n.dot(path[k][1]) > 0 else -n; N.append(n.normalized() if k else Vector((0, 1, 0)))
    L = [0.0]
    for k in range(1, len(P)): L.append(L[-1] + (P[k] - P[k - 1]).length)
    prof = [(0.014, 0.0040), (-0.004, 0.0040), (-0.012, -0.0040), (-0.026, -0.0300), (-0.042, -0.0500), (-0.0420, -0.0580), (-0.024, -0.0570), (0.014, -0.0520)]; rings = []
    for p, n, l in zip(P, N, L):
        e = min(1.0, max(0.0, (L[-1] - l) / 0.34)); e = e * e * (3 - 2 * e); ko = 0.16 + 0.84 * e; kz = 0.42 + 0.58 * e
        rings.append([p - n * (d if d > 0 else d * ko) + Vector((0, 0, h if h > 0 else h * kz)) for d, h in prof])
    mir = [[Vector((-q.x, q.y, q.z)) for q in r] for r in rings[:0:-1]]; loop_strip(b, mir + rings, 'trim'); solid(b)


def bumpers():
    b = bumper(True); w, h = 0.500, 0.1050; M = FACE_F((0.0, D.YF + 0.0062, 0.4680)); b.box((w + 0.006, h + 0.006, 0.007), M @ T(0, 0, -0.004), 'trim', bevel=0.0015); plate_quad(b, M, w, h, PL_F, 0.0004)
    for sx in (-1, 1):
        b.cyl(0.0050, 0.0050, 0.0030, M @ T(sx * 0.190, 0.0, 0.0014), 'plate', segs=10); b.pal((0.03, 0.90))
        x0, x1 = 0.560, 0.690; bumper_patch(b, sx * x0 - (0 if sx > 0 else 0), sx * x1, 0.4380, 0.5000, True, 0.0014, 'trim'); bumper_patch(b, sx * (x0 + 0.006), sx * (x1 - 0.006), 0.4430, 0.4950, True, 0.0032, 'lamp_indicator')      # indicators, set into the plastic
        for k in range(1, 4): bumper_patch(b, sx * (x0 + 0.004), sx * (x1 - 0.004), 0.4430 + 0.013 * k - 0.0008, 0.4430 + 0.013 * k + 0.0008, True, 0.0038, 'trim')
    # apron in the colour of the car: a slot for the radiator with thin bars, a towing loop; below it the small chin
    b.grid(skin_grid(np.linspace(-0.400, 0.400, 11), np.linspace(0.281, 0.332, 3), -0.0012), 'underbody').orient_last(FW)
    for z in (0.2815, 0.2985, 0.3155, 0.3320): strake(b, np.linspace(-0.404, 0.404, 11), z, [(-0.0050, -0.0028), (-0.0062, 0.0), (-0.0050, 0.0028), (0.004, 0.0028), (0.004, -0.0028)], 'trim')
    for x in (-0.404, 0.404): p, _ = front_pt(x, 0.306); b.box((0.008, 0.010, 0.060), T((x, p.y, 0.3065)) @ RX(0.14), 'trim', bevel=0.002)
    chin(b)
    p, _ = front_pt(0.52, 0.27); b.box((0.026, 0.085, 0.014), T((0.52, p.y - 0.030, 0.300)), 'metal_dark', bevel=0.003); b.tube([(0.52, p.y + 0.024 + 0.026 * math.cos(t), 0.300 + 0.026 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 18)], 0.0062, 'metal_dark', segs=8, caps=False); b.done(sharp=40)
    b = bumper(False); bumper_patch(b, 0.300, 0.420, 0.3620, 0.4000, False, 0.0014, 'trim'); bumper_patch(b, 0.305, 0.415, 0.3665, 0.3955, False, 0.0030, 'lamp_tail')
    q, _ = rear_pt(0.52, 0.30); b.box((0.026, 0.085, 0.014), T((0.52, q.y + 0.030, 0.305)), 'metal_dark', bevel=0.003); b.tube([(0.52, q.y - 0.024 + 0.026 * math.cos(t), 0.305 + 0.026 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 18)], 0.0062, 'metal_dark', segs=8, caps=False); b.done(sharp=40)


def lamp_pod():
    """a low black pod with four round lamps; it stands on the bumper before the grille and leaves the headlamps free"""
    b = MB('lamp_pod'); y1 = D.YF + 0.022; NODE_ORIGIN['lamp_pod'] = Vector((0, y1 - 0.05, 0.560)); HW = 0.374; R = 0.0705; zc = 0.6370; sec = [(-0.105, 0.553), (-0.016, 0.553), (-0.004, 0.560), (0.0, 0.572), (0.0, 0.704), (-0.005, 0.716), (-0.020, 0.724), (-0.060, 0.727), (-0.105, 0.720)]
    rings = []
    for x, k in [(-HW, 0.72), (-HW + 0.006, 0.86), (-HW + 0.018, 0.96), (-HW + 0.034, 1.0)] + [(x, 1.0) for x in np.linspace(-0.27, 0.27, 9)] + [(HW - 0.034, 1.0), (HW - 0.018, 0.96), (HW - 0.006, 0.86), (HW, 0.72)]: rings.append([(x, y1 - 0.050 * (x / HW) ** 2 * 0.35 - 0.050 + (dy + 0.050) * k, zc + (z - zc) * k) for dy, z in sec])
    loop_strip(b, rings, 'trim'); solid(b)
    for x in (-0.285, -0.0985, 0.0985, 0.285):
        C = Vector((x, y1 - 0.050 * (x / HW) ** 2 * 0.35 + 0.0005, zc)); M = T(C) @ RZ(-0.09 * x / 0.285) @ Z2Y @ RZ(math.pi); Mi = M.inverted()
        b.lathe([(R + 0.0085, -0.004), (R + 0.0085, 0.0240), (R + 0.0062, 0.0272), (R + 0.0015, 0.0275), (R - 0.0010, 0.0250), (R - 0.0010, 0.0195)], M, 'trim', segs=40); b.orient_last(lambda c: M.to_3x3() @ (Vector((0, 0, 1)) + Vector(((Mi @ c).x, (Mi @ c).y, 0)).normalized() * (3 if (Mi @ c).xy.length > R + 0.0075 else 0)))
        b.lathe([(R - 0.0008, 0.0205), (R * 0.92, 0.0145), (R * 0.78, 0.0085), (R * 0.55, 0.0036), (R * 0.30, 0.0014), (0.011, 0.0010)], M, 'lamp_reflector', segs=36).orient_last(FW)              # a bowl in a short barrel of its own
        b.lathe([(R * 0.42, 0.0036), (R * 0.28, 0.0024), (0.012, 0.0018)], M, 'lamp_drive', segs=28).orient_last(FW); b.lathe([(0.0125, 0.0014), (0.0115, 0.0130), (0.0085, 0.0150), (0.0005, 0.0156)], M, 'metal_bright', segs=16).orient_last(FW)
        b.lathe([(R - 0.0010, 0.0252), (R * 0.94, 0.0280), (R * 0.78, 0.0314), (R * 0.52, 0.0340), (R * 0.26, 0.0352), (0.0005, 0.0356)], M, 'lamp_glass', segs=36).orient_last(FW); INFO['drive'].append(M @ Vector((0, 0, 0.024)))
    M = T((0, y1 + 0.0006, zc)) @ Z2Y @ RZ(math.pi); emblem(b, M, 0.0200, 'plate', lift=0.0004, segs=5)
    for sx in (-1, 1): b.box((0.034, 0.050, 0.016), T((sx * 0.200, y1 - 0.055, 0.5480)), 'metal_dark', bevel=0.003); b.cyl(0.0085, 0.0085, 0.008, T((sx * 0.340, y1 - 0.060, 0.7220)), 'metal_bright', segs=6)
    b.done(sharp=40)


# ------------------------------------------------------------------ learner plates: nodes of their own, the car is whole without them
LS = 0.180


def lplate(node, M, bend, strings):
    b = MB(node); NODE_ORIGIN[node] = M.translation.copy(); n = 10; r = 0.010; f = lambda k: -1 + 2 * k / n; nz = M.to_3x3() @ Vector((0, 0, 1))
    def at(u, v, off):                                                      # square with softly rounded corners
        a, c = abs(u) * LS / 2, abs(v) * LS / 2; k = LS / 2 - r
        if a > k and c > k:
            L = math.hypot(a - k, c - k)
            if L > r: a, c = k + (a - k) * r / L, k + (c - k) * r / L
        return M @ Vector((math.copysign(a, u), math.copysign(c, v), bend(u, v) + off))
    for off, mat_uv, s in ((0.0008, LP_FACE, 1), (-0.0008, None, -1)):
        P = [[at(f(i), f(j), off) for i in range(n + 1)] for j in range(n + 1)]; b.grid(P, 'lplate'); b.orient_last(lambda c, s=s: nz * s)
        if mat_uv is None: b.pal(LP_BACK); continue
        Mi = M.inverted()
        for fa in b.last:
            for lp in fa.loops: c = Mi @ lp.vert.co; lp[b.uv].uv = (LP_FACE[0] + (LP_FACE[2] - LP_FACE[0]) * min(1, max(0, c.x / LS + 0.5)), LP_FACE[1] + (LP_FACE[3] - LP_FACE[1]) * min(1, max(0, c.y / LS + 0.5)))
    edge = [(-1, -1 + 0.2 * i) for i in range(10)] + [(-1 + 0.2 * i, 1) for i in range(10)] + [(1, 1 - 0.2 * i) for i in range(10)] + [(1 - 0.2 * i, -1) for i in range(10)]; edge.append(edge[0])
    cen = M.translation; b.grid([[at(u, v, 0.0008) for u, v in edge], [at(u, v, -0.0008) for u, v in edge]], 'lplate').orient_last(lambda c: c - cen).pal(LP_BACK)
    strings(b, at); b.done(sharp=60)


def on_plate(p, n):
    """frame of a flat thing on the skin: local z out of it, y up, x to the viewer's right"""
    Z = Vector(n).normalized(); Y = Vector((0, 0, 1)); Y = (Y - Z * Y.dot(Z)).normalized(); X = Y.cross(Z); M = Matrix((X, Y, Z)).transposed().to_4x4(); M.translation = Vector(p); return M


def lplates():
    """white squares held by strips of tape: right of the number plate in front, right of it at the back"""
    def taped(b, at, M):
        nz = M.to_3x3() @ Vector((0, 0, 1))
        for u in (-0.78, 0.78):
            for v in (-0.62, 0.62): s = 1 if u > 0 else -1; q = [(M @ Vector((s * (LS / 2) * k, v * LS / 2, 0.0010 if k < 1.0 else -0.0022)), nz) for k in (0.78, 0.90, 1.0, 1.06, 1.17)]; tape(b, q, M.to_3x3() @ Vector((0, 1, 0)), 0.022, 'lplate', LP_TAPE, lift=0.0006, jag=0.002)
    p, n = on_bumper(-0.4250, 0.4450, True, 0.0038); lplate('lplate_F', on_plate(p, n) @ RZ(rad(1.4)), lambda u, v: 0.0004 * u * u, lambda b, at: taped(b, at, on_plate(p, n)))
    x, z = 0.415, 0.6440; p, n = rear_pt(x, z); n = n if n.y < 0 else -n; Mr = on_plate(p + n * 0.0040, n); lplate('lplate_R', Mr @ RZ(rad(-1.8)), lambda u, v: 0.0004 * u * u, lambda b, at: taped(b, at, Mr))


# ------------------------------------------------------------------ bonnet and roof
def bonnet():
    bn = MB('bonnet'); S = lambda x, y: fl(D.T_low(x, y))
    for sx in (-1, 1): x = sx * 0.230; bn.box((0.026, 0.018, 0.009), T((x, 1.010, S(x, 1.010) + 0.0032)) @ RX(-0.05), 'trim', bevel=0.003)      # washer jets
    bn.done(sharp=40)
    b = MB('pins'); NODE_ORIGIN['pins'] = Vector((0, 1.770, 0.82))                             # bonnet pins with their little chains: only the rally car needs them
    for sx in (-1, 1):
        x, y = sx * 0.560, 1.765; p, n = top_pt(x, y); M = T(p) @ align_z(n); b.lathe([(0.0240, -0.001), (0.0240, 0.0016), (0.0215, 0.0026), (0.0085, 0.0026), (0.0085, 0.0010)], M, 'metal_bright', segs=28); b.lathe([(0.0062, -0.004), (0.0062, 0.0165), (0.0045, 0.0195), (0.0005, 0.0200)], M, 'metal_dark', segs=14)
        b.tube([M @ Vector((0.0190 * math.cos(t) - 0.010, 0.0085 * math.sin(t), 0.0110)) for t in np.linspace(0.35, 5.9, 14)], 0.0013, 'metal_bright', segs=5); q = [M @ Vector((0.010, 0.004, 0.010)), M @ Vector((0.026, 0.010, 0.0045)), M @ Vector((0.036, 0.024, 0.0028)), M @ Vector((0.030, 0.042, 0.0026))]; b.tube([tuple(v) for v in curve(q, 9)], 0.0011, 'trim', segs=5); b.cyl(0.0042, 0.0042, 0.0040, T(q[-1]) @ align_z(n), 'metal_bright', segs=8)
    b.done(sharp=40)


def roof(bb):
    # rain gutters: up the screen pillar and along the edge of the roof
    for sx in (-1, 1):
        pts = []
        for t in np.linspace(0.04, 0.88, 9):
            q = D.gh_wall(np.full(len(D.GB3), t))[D.GA1]; p, n = side_pt(sx, fl(q[1]) - 0.012, fl(q[2]), 'gh')
            if p is not None: pts.append(p + n * 0.0028)
        for y in np.linspace(0.12, -1.40, 16):
            p, n = side_pt(sx, y, body.RAILZ(y) - 0.0235, 'gh')
            if p is not None: pts.append(p + n * 0.0050)
        bb.tube(pts, 1.0, 'trim', segs=6, squash=(0.0100, 0.0060), scale=[0.35, 0.8] + [1.0] * (len(pts) - 4) + [0.8, 0.35])          # together they are the black edge of the roof


def roof_vent():
    """a flat black scoop near the front edge of the roof, three upright vanes in its mouth"""
    b = MB('roof_vent'); S = lambda x, y: fl(D.T_roof(x, y)); y0, y1, W, H = -0.270, 0.130, 0.165, 0.052; NODE_ORIGIN['roof_vent'] = Vector((0, y0, S(0, y0))); us = [-1, -0.97, -0.90, -0.75, -0.45, 0, 0.45, 0.75, 0.90, 0.97, 1]
    hh = lambda y: H * fl(sstep(y0 - 0.04, y1 - 0.06, y)); sh = lambda u: (1 - abs(u) ** 7); w = lambda y: W * (0.84 + 0.16 * (y - y0) / (y1 - y0)); pt = lambda u, y, d=0.0: Vector((u * w(y), y, S(u * w(y), y) - 0.0015 + max(0.0, hh(y) * sh(u) - d) + (0.002 if d == 0 else 0)))
    ys = np.linspace(y0, y1, 10); b.grid([[pt(u, y) for u in us] for y in ys], 'trim').orient_last(UP); e = [pt(u, y1) for u in us]; i = [Vector((q.x * 0.965, y1 + 0.001, max(S(q.x, y1) + 0.001, q.z - 0.0060))) for q in e]; b.grid([e, i], 'trim').orient_last(FW)
    d = [Vector((q.x, y1 - 0.075, max(S(q.x, y1 - 0.075) + 0.001, q.z - 0.012))) for q in i]; b.grid([i, d], 'underbody').orient_last(lambda c: Vector((0, 0.2, -1))); b.grid([d, [Vector((q.x, y1 - 0.075, S(q.x, y1 - 0.075) - 0.002)) for q in d]], 'underbody').orient_last(FW)
    for x in (-0.075, 0.0, 0.075): z = S(x, y1); b.box((0.0035, 0.045, H - 0.005), T((x, y1 - 0.024, z + (H - 0.005) / 2)), 'trim')
    for sx in (-1, 1):
        for y in (y0 + 0.05, y1 - 0.05): x = sx * w(y) * 0.985; b.cyl(0.0042, 0.0042, 0.0030, T((x, y, S(x, y) + 0.004)), 'metal_bright', segs=8)
    b.done(sharp=40)


def strip(b, sx, y0, y1, n):
    """rubbing strip along the flank at the height of the bumpers' lower edge, with the pinstripe in the third colour let into it"""
    prof = [(-0.004, 0.4030), (0.0085, 0.4040), (0.0110, 0.4080), (0.0115, 0.4190), (0.0095, 0.4205), (0.0095, 0.4315), (0.0115, 0.4330), (0.0110, 0.4440), (0.0085, 0.4480), (-0.004, 0.4490)]; R, P = [], []
    for y in np.linspace(y0, y1, n):
        p, m = side_pt(sx, y, 0.426); R.append([(p.x + sx * o, y, z) for o, z in prof]); P.append((p.x + sx * 0.0100, y, 0.4260))
    loop_strip(b, R, 'trim'); solid(b); s = 1 if y1 > y0 else -1; b.tube(P, 1.0, 'paint', segs=6, squash=(0.0044, 0.0022)).pal(ACC)


def side_bits(bb):
    for sx in (-1, 1):
        p, n = side_pt(sx, 0.800, 0.640); bb.box((0.014, 0.050, 0.026), T(p), 'trim', bevel=0.003); bb.box((0.020, 0.042, 0.018), T(p + n * 0.0010), 'lamp_indicator', bevel=0.004)      # repeater
        for yw in (YW, -YW):                                                              # the wide black lip round every arch
            pts = []; cz = Vector((0, yw, D.ZA))
            for a in np.linspace(rad(-11), rad(191), 46):
                c_, s_ = math.cos(a), math.sin(a); z = D.ZA + D.RA * s_
                if z < 0.250: continue
                e, n = side_pt(sx, yw + (D.RA + 0.003) * c_, D.ZA + (D.RA + 0.003) * s_); f, m = side_pt(sx, yw + (D.RA + 0.037) * c_, D.ZA + (D.RA + 0.037) * s_)
                if e is not None and f is not None: pts.append((abs(e.x), abs(f.x), c_, s_))
            rings = [[(sx * (xe + (xf - xe) * min(1, max(0, d / 0.037)) + o), yw + (D.RA + d) * c_, D.ZA + (D.RA + d) * s_) for o, d in ((-0.016, -0.0030), (0.0080, -0.0045), (0.0140, -0.0020), (0.0150, 0.0030), (0.0135, 0.0180), (0.0095, 0.0300), (0.0050, 0.0360), (-0.0010, 0.0375))] for xe, xf, c_, s_ in pts]
            loop_strip(bb, rings, 'trim', closed=False); bb.orient_last(lambda c, sx=sx, cz=cz: Vector((sx, 0, 0)) - Vector((0, c.y - cz.y, c.z - cz.z)).normalized() * 0.25)
            for r_ in (rings[0], rings[-1]): bb.quad(r_, 'trim'); bb.orient_last(lambda c: Vector((0, 0, -1)))
        strip(bb, sx, 0.8440, 0.7500, 3); strip(bb, sx, -0.4710, -0.8420, 7)
        # the broad rear pillar carries three slots for the air from the cabin and the badge
        for k in range(3):
            q = []
            for y in np.linspace(-1.265 - 0.010 * k, -1.405 - 0.010 * k, 6): p, n = side_pt(sx, y, 1.010 + 0.026 * k, 'gh'); q.append(p + n * 0.0006)
            bb.tube(q, 1.0, 'underbody', segs=6, squash=(0.0052, 0.0016)); bb.tube([p + Vector((sx * 0.0008, 0, -0.0062)) for p in q], 1.0, 'trim', segs=5, squash=(0.0016, 0.0022))
        p, n = side_pt(sx, -1.335, 1.150, 'gh'); M = on_plate(p, n); emblem(bb, M, 0.0500, 'plate', lift=0.0030, segs=5, foot=0.0028)
        pts = [(sx * (fl(D.gb_side(y)) + 0.005), y, fl(D.T_low(fl(D.gb_side(y)) + 0.004, y)) + 0.0035) for y in np.linspace(-0.490, -1.165, 10)]; bb.tube(pts, 1.0, 'trim', segs=6, squash=(0.0055, 0.0075))
    # fuel flap on the right rear wing: a round lid in body colour, flush, in a thin dark ring
    p, n = side_pt(1, -1.560, 0.822); M = T(p) @ align_z(n); bb.lathe([(0.0655, 0.0002), (0.0640, 0.0016), (0.0612, 0.0016), (0.0600, 0.0000)], M, 'trim', segs=44).orient_last(lambda c: n); bb.lathe([(0.0598, 0.0008), (0.0585, 0.0022), (0.0300, 0.0026), (0.0005, 0.0027)], M, 'paint', segs=40).orient_last(lambda c: n); bb.box((0.016, 0.007, 0.0020), M @ T(0, 0.046, 0.0026), 'trim', bevel=0.0008)
    # a short aerial with a spring at its foot, on the left front wing
    x, y = -0.705, 1.020; p, n = top_pt(x, y); bb.lathe([(0.0170, -0.002), (0.0165, 0.005), (0.0100, 0.013), (0.0065, 0.022), (0.0060, 0.040), (0.0030, 0.044)], T(p) @ RX(0.50), 'trim', segs=16); A = T(p) @ RX(0.50); bb.tube([A @ Vector((0, 0, z)) for z in (0.040, 0.20, 0.36)], 0.0021, 'trim', segs=6, scale=[1.3, 1.0, 0.7]); bb.sphere(0.0038, T(A @ Vector((0, 0, 0.362))), 'trim', u=8, v=6)
    for tag, sx in (('FL', -1), ('FR', 1)):
        b = MB('door_' + tag); p, n = side_pt(sx, -0.325, 0.808); zx = Vector(n).normalized(); yx = Vector((0, 1, 0)); yx = (yx - zx * yx.dot(zx)).normalized(); xx = yx.cross(zx); M = T(p) @ Matrix((xx, yx, zx)).transposed().to_4x4()
        b.box((0.036, 0.165, 0.006), M @ T(0, 0, 0.0008), 'trim', bevel=0.002); b.box((0.023, 0.118, 0.013), M @ T(0.003 * sx, 0.014, 0.0080), 'trim', bevel=0.0045); b.cyl(0.0085, 0.0085, 0.006, M @ T(0, -0.064, 0.0030), 'metal_bright', segs=14); b.box((0.0022, 0.009, 0.0008), M @ T(0, -0.064, 0.0062), 'trim')
        pts = []
        for y in np.linspace(0.640, -0.440, 16): xg = fl(D.gb_side(y)) + 0.005; pts.append((sx * xg, y, fl(D.T_low(xg, y)) + 0.0035))
        b.tube(pts, 1.0, 'trim', segs=6, squash=(0.0060, 0.0085)); strip(b, sx, 0.7330, -0.4530, 15); b.done(sharp=45)


# ------------------------------------------------------------------ tail
def chamber(b, sx, x0, x1, z0, z1, mat, vertical, depth=0.012, pitch=0.0125, amp=0.0020):
    cols = max(3, int(round((x1 - x0) / (pitch / 2 if vertical else 0.014)))); rows = 3 if vertical else max(4, int(round((z1 - z0) / (pitch / 2)))); P = []
    for j in range(rows + 1):
        z = z0 + (z1 - z0) * j / rows; row = []
        for i in range(cols + 1):
            p, n = rear_pt(sx * (x0 + (x1 - x0) * i / cols), z); n = -n if n.y > 0 else n; k = i if vertical else j; row.append(p - n * (depth + (amp if k % 2 else -amp)))
        P.append(row)
    b.grid(P, mat).orient_last(lambda c: Vector((sx * 0.4, -1.0, 0.0)))
    c, _ = rear_pt(sx * (x0 + x1) / 2, (z0 + z1) / 2); return c


CH = [(0.5800, 0.7415, 0.8420, 0.8780, 'lamp_indicator', False), (0.5800, 0.7415, 0.7950, 0.8390, 'lamp_brake', False), (0.6420, 0.7415, 0.7580, 0.7920, 'lamp_tail', True), (0.5800, 0.6390, 0.7580, 0.7920, 'lamp_reverse', False)]


def sup(a, b, t0, t1, n, e=2.7):
    """piece of a squarish ellipse round the middle of a letter, degrees"""
    out = []
    for k in range(n + 1): t = rad(t0 + (t1 - t0) * k / n); c, s = math.cos(t), math.sin(t); out.append((0.5 + a * math.copysign(abs(c) ** (2 / e), c), 0.5 + b * math.copysign(abs(s) ** (2 / e), s)))
    return out


LETTERS = {'B': (0.104, [(0, 0), (.62, 0), (.86, .05), (1, .17), (1, .36), (.91, .47), (.80, .515), (.90, .57), (.96, .66), (.96, .82), (.83, .95), (.60, 1), (0, 1)],
                 [[(.29, .190), (.56, .190), (.68, .225), (.715, .295), (.68, .365), (.56, .405), (.29, .405)], [(.29, .595), (.54, .595), (.645, .63), (.675, .700), (.645, .77), (.54, .810), (.29, .810)]]),
           'O': (0.114, sup(.5, .5, 0, 345, 23), [sup(.232, .305, 0, 340, 17)]),
           'G': (0.112, sup(.5, .5, 42, 312, 18) + [(1, .20), (1, .54), (.53, .54), (.53, .355), (.735, .355), (.735, .262)] + sup(.235, .305, 300, 42, 15)[1:], []),
           'E': (0.088, [(0, 0), (1, 0), (1, .195), (.345, .195), (.345, .405), (.92, .405), (.92, .595), (.345, .595), (.345, .805), (.985, .805), (.985, 1), (0, 1)], []),
           'Y': (0.118, [(.365, 0), (.635, 0), (.635, .39), (1, 1), (.695, 1), (.50, .62), (.305, 1), (0, 1), (.365, .39)], [])}


def grow(l, d):
    """the outline l pushed out by d (pulled in when d is negative)"""
    A = sum(l[i - 1].x * l[i].y - l[i].x * l[i - 1].y for i in range(len(l))); s = 1 if A > 0 else -1; out = []
    for i, p in enumerate(l):
        a, c = (p - l[i - 1]).normalized(), (l[(i + 1) % len(l)] - p).normalized(); n1, n2 = Vector((a.y, -a.x, 0)) * s, Vector((c.y, -c.x, 0)) * s; out.append(p + (n1 + n2) * (d / max(0.45, 1 + n1.dot(n2))))
    return out


WHITE = (0.50, 0.25)                                                        # a plain white field in the picture `plate`


def letter(b, ch, M, h, rim=0.0050):
    """a plastic letter: white on a slightly larger black foot, so that it can be read on a car of any colour, with or without stickers"""
    w, outer, inner = LETTERS[ch]; w *= h / 0.135; nz = M.to_3x3() @ Vector((0, 0, 1))
    from mathutils.geometry import tessellate_polygon
    face = [[Vector((x * w, y * h, 0)) for x, y in l] for l in [outer] + inner]; foot = [grow(l, rim if i == 0 else -rim) for i, l in enumerate(face)]
    for loops, z0, z1, mat in ((foot, -0.003, 0.0022, 'trim'), (face, 0.0015, 0.0062, 'plate')):
        flat = [v for l in loops for v in l]
        def fn():
            vs = [b.bm.verts.new(M @ Vector((v.x, v.y, z1))) for v in flat]
            for t in tessellate_polygon(loops): b.bm.faces.new([vs[i] for i in t])
        b._run(fn, mat); b.orient_last(lambda c: nz); b.pal(WHITE)
        for l, s in zip(loops, (1, -1, -1)):
            q = [(M @ Vector((v.x, v.y, z1)), M @ Vector((v.x, v.y, z0))) for v in l + l[:1]]; A = sum(l[i - 1].x * l[i].y - l[i].x * l[i - 1].y for i in range(len(l)))
            def fn2():
                for i in range(len(l)):
                    u, v = q[i], q[i + 1]; f = b.bm.faces.new([b.bm.verts.new(p) for p in (u[0], v[0], v[1], u[1])]); out = (v[0] - u[0]).cross(nz) * (1 if A > 0 else -1) * s; f.normal_update()
                    if f.normal.dot(out) < 0: f.normal_flip()
                    f[b.fixed] = 1
            b._run(fn2, mat); b.pal(WHITE)
    return w


NAME_Z, NAME_H, NAME_GAP = 0.7640, 0.1080, 0.0360                           # foot and height of BOGEY between the tail lamps


def tail():
    b = MB('lamps')
    for sx in (-1, 1):
        for x0, x1, z0, z1, mat, vert in CH:
            c = chamber(b, sx, x0, x1, z0, z1, mat, vert)
            if mat == 'lamp_brake': INFO['brake_lamp'].append(c + Vector((0, -0.01, 0)))
        for z in (0.8405, 0.7935): p = [rear_pt(sx * x, z)[0] + Vector((0, 0.0090, 0)) for x in np.linspace(0.578, 0.7435, 6)]; b.tube(p, 1.0, 'trim', segs=6, squash=(0.0022, 0.0060))
    me = body.KEEP.get('lampglass')                                          # black behind it all
    if me is not None:
        bm = bmesh.new(); bm.from_mesh(me); cn = bm.verts.layers.float_vector.get('cn')
        for f in bm.faces: nf = b.bm.faces.new([b.bm.verts.new(v.co - Vector(v[cn]) * 0.026) for v in f.verts]); nf.material_index = b.mi('trim'); nf.smooth = True; nf[b.born] = 1; nf[b.fixed] = 1
        bm.free(); bmesh.ops.remove_doubles(b.bm, verts=b.bm.verts, dist=1e-6); b.adopt()
    b.done(sharp=40)
    bt = MB('bootlid'); skin = lambda x, z: rear_pt(x, z)
    def on(x, z, lift):
        p, n = skin(x, z); u, _ = skin(x, z + 0.02); d, _ = skin(x, z - 0.02); Y = (u - d).normalized(); r, _ = skin(x + 0.02, z); l, _ = skin(x - 0.02, z); X = (r - l).normalized(); Z = X.cross(Y).normalized(); Y = Z.cross(X); M = Matrix((X, Y, Z)).transposed().to_4x4(); M.translation = p + Z * lift; return M
    ws = [LETTERS[ch][0] * NAME_H / 0.135 for ch in 'BOGEY']; x = -(sum(ws) + NAME_GAP * 4) / 2
    for ch, w in zip('BOGEY', ws): letter(bt, ch, on(x + w / 2, NAME_Z + NAME_H / 2, 0.0) @ T(-w / 2, -NAME_H / 2, 0), NAME_H); x += w + NAME_GAP
    w, h = 0.500, 0.1050; M = on(0.0, 0.6320, 0.0060); bt.box((w + 0.008, h + 0.008, 0.012), M @ T(0, 0, -0.0066), 'trim', bevel=0.002); plate_quad(bt, M, w, h, PL_R, 0.0004)
    M = on(0.0, 0.7080, 0.0); bt.box((0.300, 0.022, 0.040), M @ T(0, 0, 0.012), 'trim', bevel=0.006)                         # grip with the plate lamps under it
    for x in (-0.090, 0.090): bt.box((0.042, 0.004, 0.016), M @ T(x, -0.0115, 0.018), 'lamp_glass')
    bt.cyl(0.0100, 0.0100, 0.008, M @ T(0.190, 0.002, 0.003), 'metal_bright', segs=16); bt.box((0.0025, 0.010, 0.0008), M @ T(0.190, 0.002, 0.0074), 'trim')
    # wiper of the rear window, parked along its foot
    G = lambda x, up, o: (lambda q: q[0] + q[1] * o)(rear_glass(x, up)); a = G(0.0, 0.040, 0.0); bt.lathe([(0.0190, -0.010), (0.0185, 0.008), (0.0130, 0.016), (0.0005, 0.018)], T(a) @ align_z(rear_glass(0.0, 0.040)[1]), 'trim', segs=18)
    bt.tube([G(0.0, 0.040, 0.015), G(-0.06, 0.052, 0.020), G(-0.19, 0.064, 0.019), G(-0.245, 0.066, 0.015)], 1.0, 'trim', segs=8, squash=(0.0045, 0.0085), scale=[1.25, 1.1, 0.8, 0.7]); bt.tube([G(x, 0.062, 0.0055) for x in np.linspace(-0.075, -0.415, 9)], 1.0, 'trim', segs=6, squash=(0.0030, 0.0085))
    bt.done(sharp=40)


def wing():
    """short black spoiler above the rear window, its ends turned down a little over the pillars; the tailgate under it is whole"""
    b = MB('wing'); HS = 0.592; yb = lambda x: fl(D.gr_rear(x)); zr = lambda x, y: fl(D.T_roof(x, y)); NODE_ORIGIN['wing'] = Vector((0, yb(0), zr(0, yb(0)))); rings = []; e_ = (0.945, 0.965, 0.980, 0.991, 1.0)
    for s in [-q for q in e_[::-1]] + list(np.linspace(-0.92, 0.92, 27)) + list(e_):
        x = HS * s; y = yb(x); e = abs(s) ** 9; k = 1 - 0.42 * e; z = zr(x, y + 0.02) - 0.026 * e; t = 0.22 + 0.78 * math.sqrt(max(0.0, 1 - max(0.0, (abs(s) - 0.93) / 0.07) ** 2))      # it carries on the line of the roof; the ends run out thin and round
        rings.append([(x, y + dy * k, z - 0.004 + (dz + 0.004) * t) for dy, dz in ((0.070, 0.0010), (0.020, 0.0085), (-0.050, 0.0130), (-0.125, 0.0115), (-0.150, 0.0090), (-0.158, 0.0035), (-0.154, -0.0025), (-0.110, -0.0090), (-0.060, -0.0175), (-0.020, -0.0250), (0.030, -0.0140))])
    loop_strip(b, rings, 'trim'); solid(b)
    p = [Vector(r[5]) + Vector((0, -0.0004, 0.0)) for r in rings[5:-5]]; b.tube(p, 1.0, 'paint', segs=6, squash=(0.0030, 0.0018)).pal(ACC)       # the thin line once more
    for x in (-0.30, 0.0, 0.30): y = yb(x); b.box((0.046, 0.030, 0.014), T((x, y - 0.034, zr(x, y) - 0.020)) @ RX(0.5), 'trim', bevel=0.004)
    b.done(sharp=38)


def rear_glass(x, up):
    """point on the tailgate glass, `up` metres above its foot"""
    z = fl(D.T_low(x, fl(D.gb_rear(x)))) + up; loc, nor = ray('gh', (x, -5, z), (0, 1, 0)); return loc, nor


# ------------------------------------------------------------------ mirrors, wipers, flaps
def mirrors():
    """square black housings on a black triangle in the corner of the door window"""
    for tag, sx in (('L', -1), ('R', 1)):
        b = MB('mirror_' + tag); y0 = 0.555; p, n = side_pt(sx, y0, fl(D.z_sh(y0)) + 0.050, 'gh'); root = p.copy(); NODE_ORIGIN['mirror_' + tag] = root; b.box((0.016, 0.100, 0.078), T(p + n * 0.003), 'trim', bevel=0.006)
        W, Hh, r, reach = 0.168, 0.110, 0.020, 0.142; H = Vector((root.x + sx * reach, y0 + 0.024, root.z + 0.022)); M = T(H) @ RZ(-sx * 0.10)
        b.tube([root + Vector((0, 0, -0.008)), root + Vector((sx * 0.034, 0.010, -0.010)), H + Vector((-sx * W * 0.34, 0.004, -0.014))], 1.0, 'trim', segs=10, squash=(0.0135, 0.0215))
        o = rrect(W, Hh, r); R = lambda k, y, dz=0.0: [M @ Vector((x * k, y, z * k + dz)) for x, z in o]; shell = [(1.0, -0.030), (1.0, 0.006), (0.975, 0.026), (0.90, 0.044), (0.72, 0.056), (0.42, 0.061)]
        loop_strip(b, [R(*q) for q in shell], 'trim', caps=False); cc = Vector(H); b.orient_last(lambda c: c - cc + Vector((0, 0.02, 0))); b.quad(R(*shell[-1]), 'trim'); b.orient_last(FW)
        ym = shell[0][1]; loop_strip(b, [R(1.0, ym), R(0.975, ym - 0.0025), R(0.945, ym - 0.0020), R(0.935, ym + 0.004)], 'trim', caps=False); b.orient_last(BW); b.quad(R(0.940, ym + 0.0035), 'mirror'); b.orient_last(BW); b.done(sharp=40)


def wiper(tag, px, xe, REACH):
    """blade lying along its arm at the foot of the screen, clear of the curved glass wherever it stands"""
    G = lambda x, y: top_pt(x, y, 'gh'); py = fl(D.gb_front(abs(px))) - 0.012; p0, _ = G(px, py)
    ob = body.MASTER['gh_ob'].data; acc = Vector((0, 0, 0))
    for v in ob.vertices:
        if (v.co - p0).length < 0.55 and body.f_windscreen(v.co) < 0 and v.co.y > 0.1 and v.co.z > 0.8 and v.normal.y > 0.2 and v.normal.z > 0.1: acc += v.normal
    ax = acc.normalized(); piv = p0 + ax * 0.004; NODE_ORIGIN['wiper_' + tag] = piv
    ye = fl(D.gb_front(abs(xe))) - 0.034; e = G(xe, ye)[0] - piv; e = (e - ax * e.dot(ax)).normalized(); side = ax.cross(e); side = side if side.z > 0 else -side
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


def flaps():
    """mud flaps in the third colour"""
    W, H, t = 0.212, 0.245, 0.006; nk, ni = 5, 4
    for tag, (sx, sy) in WHEELS.items():
        b = MB('flap_' + tag); y = sy * YW - 0.392; top = Vector((sx * 0.704, y, 0.345)); NODE_ORIGIN['flap_' + tag] = top
        pt = lambda u, s_, off: (top.x + u * W / 2, y - 0.018 * s_ - 0.024 * s_ * s_ + 0.005 * (1 - u * u) * s_ + off, top.z - H * s_)
        sheet = lambda off: [[pt(-1 + 2 * i / ni, k / nk, off) for i in range(ni + 1)] for k in range(nk + 1)]; fr = sheet(t / 2); bk = sheet(-t / 2)
        b.grid(fr, 'paint').orient_last(FW).pal(ACC); b.grid(bk, 'paint').orient_last(BW).pal(ACC); b.grid([fr[-1], bk[-1]], 'paint').orient_last(lambda c: Vector((0, 0, -1))).pal(ACC)
        for side in (0, -1): b.grid([[r[side] for r in fr], [r[side] for r in bk]], 'paint').orient_last(lambda c: Vector((c.x - top.x, 0, 0))).pal(ACC)
        b.box((W, 0.012, 0.022), T(top + Vector((0, 0.002, 0.0))), 'metal_dark')
        for u in (-0.7, 0.0, 0.7): b.cyl(0.0065, 0.0065, 0.004, T(top + Vector((u * W / 2, -0.006, 0))) @ Z2Y, 'metal_dark', segs=6)
        b.done(sharp=45)


# ------------------------------------------------------------------ underneath
def guard():
    """sump guard: one sheet of light metal, turned up behind the chin"""
    b = MB('guard'); NODE_ORIGIN['guard'] = Vector((0, 1.30, 0.180)); xs = (-0.350, -0.21, 0.0, 0.21, 0.350); prof = [(0.875, 0.198), (1.05, 0.178), (1.42, 0.172), (1.70, 0.180), (1.82, 0.194), (1.885, 0.214)]
    for s in (1, -1):
        P = [[(x, y - 0.040 * abs(x / 0.35) ** 3 * (1 if y > 1.6 else 0), z + (0.0 if s > 0 else 0.004)) for x in xs] for y, z in prof]; b.grid(P, 'metal_bright' if s > 0 else 'metal_dark', uvfn=lambda c: (c.x * 1.1 + 0.5, 0.37 + c.y * 0.05)).orient_last(lambda q, s=s: Vector((0, 0.5 if q.y > 1.75 else 0, -1)) * s)
    for x in (-0.31, 0.31):
        for y, z in ((0.99, 0.181), (1.55, 0.172)): b.cyl(0.010, 0.010, 0.006, T((x, y, z)), 'metal_dark', segs=6)
    b.done(sharp=40)


def underneath():
    b = MB('underbody')
    for tag, (sx, sy) in WHEELS.items():
        c = Vector((sx * XW, sy * YW, ZW)); top = Vector((sx * (0.500 if sy > 0 else 0.520), sy * YW - 0.02 * sy, 0.70 if sy > 0 else 0.66)); bot = c + Vector((-sx * (0.195 if sy > 0 else 0.180), 0, 0.06)); ax = (top - bot).normalized()
        b.tube([bot, bot + ax * 0.20], 0.026, 'metal_dark', segs=12); b.tube([bot + ax * 0.20, top], 0.021, 'trim', segs=10); Ma = T(bot + ax * 0.15) @ align_z(ax)
        b.tube([Ma @ Vector((0.050 * math.cos(t), 0.050 * math.sin(t), 0.21 * t / (2 * math.pi * 6))) for t in np.linspace(0, 2 * math.pi * 6, 60)], 0.0060, 'metal_dark', segs=5)
        b.cyl(0.058, 0.058, 0.010, T(bot + ax * 0.145) @ align_z(ax), 'metal_dark', segs=18); hub = c + Vector((-sx * 0.080, 0, -0.095))
        if sy > 0:
            for dy in (-0.14, 0.12): b.tube([hub, Vector((sx * 0.27, sy * YW + dy, 0.222))], 0.014, 'metal_dark', segs=8)
            b.tube([c + Vector((-sx * 0.05, 0, 0)), Vector((sx * 0.16, sy * YW, ZW + 0.01))], 0.014, 'metal_dark', segs=10); b.tube([c + Vector((-sx * 0.080, -0.10, 0.0)), Vector((sx * 0.21, YW - 0.12, ZW))], 0.008, 'metal_bright', segs=6)
        else: b.tube([c + Vector((-sx * 0.06, 0, -0.02)), Vector((sx * 0.54, -YW + 0.10, 0.270)), Vector((sx * 0.51, -YW + 0.38, 0.255))], 0.021, 'metal_dark', segs=8)
        R = D.RA + 0.017; P = []; xo = 0.80; xi = 0.40 if sy > 0 else 0.48                         # inner arch: over the tyre and a wall behind it
        for a in np.linspace(rad(-9), rad(189), 36):
            yy = sy * YW + R * math.cos(a); zz = D.ZA + R * math.sin(a); sp, _ = side_pt(sx, yy, max(zz, 0.24))
            if sp is not None: xo = abs(sp.x) - 0.010
            P.append([(sx * xx, yy, zz) for xx in (xi, 0.60, min(0.76, xo - 0.03), xo)])
        b.grid(P, 'underbody').orient_last(lambda q, c=c: Vector((0, c.y - q.y, c.z - q.z))); P = [[(sx * xi, sy * YW + yy, zz) for yy in (-R, 0, R)] for zz in (0.20, 0.45, D.ZA + R)]; b.grid(P, 'underbody').orient_last(lambda q, sx=sx: Vector((sx, 0, 0)))
    b.tube([(-0.50, -YW + 0.23, 0.258), (0.50, -YW + 0.23, 0.258)], 0.027, 'metal_dark', segs=10); b.box((0.40, 0.28, 0.22), T((0.05, 1.30, 0.345)), 'metal_dark', bevel=0.03)
    dn = lambda q: Vector((0, 0, -1)); b.grid([[(xx, yy, 0.212) for xx in (-0.755, 0, 0.755)] for yy in (-0.862, 0.0, 0.862)], 'underbody').orient_last(dn)
    b.grid([[(xx, yy, 0.218) for xx in (-0.48, 0, 0.48)] for yy in (-1.625, -0.862)], 'underbody').orient_last(dn); b.grid([[(xx, yy, 0.218 + 0.045 * fl(sstep(-1.62, -1.86, yy))) for xx in (-0.66, 0, 0.66)] for yy in (-1.870, -1.745, -1.625)], 'underbody').orient_last(dn)
    # one exhaust, two thin tails
    px, pz = -0.46, 0.240; b.tube([(-0.16, 0.70, 0.202), (-0.18, -0.60, 0.198), (-0.30, -1.18, 0.226), (-0.42, -1.50, 0.238), (px, -1.66, pz)], 0.0205, 'metal_dark', segs=12); b.tube([(-0.17, -0.10, 0.208), (-0.18, -0.56, 0.208)], 0.052, 'metal_dark', segs=16, squash=(0.60, 1.30)); b.tube([(px, -1.640, pz), (px, -1.650, pz), (px, -1.835, pz), (px, -1.845, pz)], 1.0, 'metal_dark', segs=20, squash=(0.052, 0.082), scale=[0.8, 1, 1, 0.8])
    for sx in (-1, 1):
        x = px + sx * 0.0310; b.tube([(px + sx * 0.022, -1.840, pz), (x, -1.880, pz), (x, -1.962, pz)], 0.0170, 'metal_bright', segs=18, caps=False); Mt = T((x, -1.9795, pz)) @ RX(math.pi / 2)
        b.lathe([(0.0170, -0.020), (0.0190, -0.016), (0.0190, 0.0), (0.0172, 0.0010), (0.0152, 0.0), (0.0150, -0.014)], Mt, 'metal_bright', segs=22); b.lathe([(0.0152, -0.002), (0.0150, -0.090), (0.0005, -0.090)], Mt, 'underbody', segs=22)
    INFO['exhaust'].append(Vector((px, -1.980, pz))); b.done(sharp=40)


def build_all():
    for tag in WHEELS: wheel(tag)
    underneath(); guard(); bb = nose(); bumpers(); lamp_pod(); lplates(); bonnet(); roof(bb); roof_vent(); side_bits(bb); bb.done(sharp=40); tail(); wing(); mirrors(); wiper('R', 0.390, -0.015, 0.470); wiper('L', -0.110, -0.510, 0.455); flaps()
