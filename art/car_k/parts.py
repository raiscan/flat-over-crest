"""Everything on the outside of the Pip that is not sheet metal: lamps, grille, bumpers, plates, letters, tape and string."""
import bpy, bmesh, math, os, sys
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
# places in the picture `plate`: front plate, rear plate, sticker of the garage (u0, v0, u1, v1)
PL_F, PL_R, PL_G = (0.0, 0.79, 1.0, 1.0), (0.0, 0.58, 1.0, 0.79), (0.0, 0.40, 1.0, 0.58)
# places in the picture `lplate`: the plate itself, then plain colours: string, back of the plate, tape
LP_FACE, LP_STRING, LP_BACK, LP_TAPE = (0.0, 0.125, 0.875, 1.0), (0.9375, 0.55), (0.9375, 0.80), (0.9375, 0.20)
SILVER = 'rim'                                                              # sticky silver tape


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


# ------------------------------------------------------------------ nose
ZL = 0.6105
LX, LW, LH = 0.5385, 0.0855, 0.0690                                         # square headlamps: middle, half width, half height


def head_lamp(b, g, sx):
    x = sx * LX; p, n = front_pt(x, ZL); C = Vector((x, p.y - 0.010, ZL)); M = T(C) @ RZ(-sx * 0.075) @ RX(0.075) @ Z2Y @ RZ(math.pi)      # local z forward, x to the viewer's right, y up
    N = 56; sq = lambda k, dw, r: rr_at(2 * math.pi * k / N, LW + dw, LH + dw, r); P = lambda dw, r, z: [M @ Vector((*sq(k, dw, r), z)) for k in range(N)]
    loop_strip(b, [P(0.0070, 0.013, -0.035), P(0.0070, 0.013, 0.001), P(0.0050, 0.012, 0.0032), P(0.0018, 0.010, 0.0032), P(0.0, 0.009, 0.0010), P(0.0, 0.009, -0.012)], 'trim', caps=False)
    b.orient_last(lambda c: Vector((0, 1, 0)) + (c - C) * (6 if (c - C).length > 0.060 and (M.inverted() @ c).z < -0.004 and abs((M.inverted() @ c).x) > LW + 0.004 else 0))
    RF = MB('lamps'); rings = []                                             # reflector: a bowl with the outline of the lamp that turns into a round one
    for t in np.linspace(0, 1, 11): r = 1.0 - 0.84 * t; m = fl(sstep(0.05, 0.75, t)); rings.append([M @ Vector((q[0] * r * (1 - m) + 0.0745 * r * math.cos(2 * math.pi * k / N) * m, q[1] * r * (1 - m) + 0.0745 * r * math.sin(2 * math.pi * k / N) * m, -0.0085 - 0.0515 * (1 - (1 - t) ** 2.0))) for k in range(N) for q in (sq(k, -0.0005, 0.009),)])
    loop_strip(RF, rings, 'lamp_reflector', caps=False); RF.orient_last(FW); RF.done(sharp=100)
    b.cyl(0.0085, 0.0070, 0.032, M @ T(0, 0, -0.045), 'lamp_head', segs=12); b.lathe([(0.0140, -0.031), (0.0140, -0.023), (0.0115, -0.0190), (0.0005, -0.0178)], M, 'metal_bright', segs=16).orient_last(FW)
    b.lathe([(0.0420, -0.0490), (0.0280, -0.0545), (0.0135, -0.0585)], M, 'lamp_head', segs=28).orient_last(FW)
    rings = [[M @ Vector((q[0] * f, q[1] * f, 0.0004 + 0.0062 * (1 - f ** 2.6))) for k in range(N) for q in (sq(k, -0.0004, 0.009),)] for f in (1.0, 0.94, 0.80, 0.58, 0.32, 0.002)]
    loop_strip(g, rings, 'lamp_glass', caps=False); g.orient_last(FW); INFO['head'].append(M @ Vector((0, 0, 0)))
    if sx < 0:                                                             # crosses of black tape against the stones, on one lamp: then the roll was empty
        for s in (-1, 1):
            pts = []
            for f in np.linspace(-1.05, 1.05, 9): X, Y = f * (LW + 0.002) * 0.97, s * f * (LH + 0.002) * 0.93; k = min(1.0, max(abs(X) / LW, abs(Y) / LH)); pts.append((M @ Vector((X, Y, 0.0006 + 0.0064 * (1 - k ** 2.6) + (0.0022 if abs(f) > 1 else 0.0) + (0.0009 if s > 0 else 0.0))), M.to_3x3() @ Vector((0, 0, 1))))
            tape(b, pts, M.to_3x3() @ Vector((-s * LH, LW, 0)).normalized(), 0.0175, 'trim', jag=0.004)


def drive_lamp(b, g, x, y, z, yaw, pitch, R=0.0690):
    M = T((x, y, z)) @ RZ(yaw) @ RX(pitch) @ Z2Y @ RZ(math.pi); C = Vector((x, y, z))
    b.lathe([(0.012, -0.0720), (0.030, -0.0690), (0.050, -0.0560), (0.0640, -0.0340), (R + 0.0015, -0.0120), (R + 0.0040, -0.0100)], M, 'trim', segs=36); b.orient_last(lambda c: c - C - Vector((0, 0.03, 0)))
    b.lathe([(R + 0.0030, -0.0130), (R + 0.0062, -0.0110), (R + 0.0062, 0.0010), (R + 0.0035, 0.0040), (R - 0.0010, 0.0035), (R - 0.0020, 0.0005)], M, 'metal_bright', segs=40); b.orient_last(lambda c: (c - C) + Vector((0, 0.04, 0)) if ((M.inverted() @ c).xy.length > R + 0.001) else Vector((0, 1, 0)))
    b.lathe([(R - 0.002, -0.0010), (R * 0.93, -0.012), (R * 0.76, -0.028), (R * 0.52, -0.042), (R * 0.28, -0.050), (0.011, -0.052)], M, 'lamp_reflector', segs=36).orient_last(FW)
    b.cyl(0.0070, 0.0060, 0.026, M @ T(0, 0, -0.039), 'lamp_drive', segs=12); b.lathe([(0.0120, -0.026), (0.0120, -0.019), (0.0100, -0.0155), (0.0005, -0.0145)], M, 'metal_bright', segs=16).orient_last(FW)
    b.lathe([(R * 0.56, -0.0385), (R * 0.36, -0.0460), (0.012, -0.0505)], M, 'lamp_drive', segs=28).orient_last(FW)
    g.lathe([(R - 0.0015, 0.0012), (R * 0.94, 0.0040), (R * 0.78, 0.0080), (R * 0.52, 0.0112), (R * 0.26, 0.0128), (0.0005, 0.0133)], M, 'lamp_glass', segs=36).orient_last(FW); INFO['drive'].append(M @ Vector((0, 0, 0.004)))
    b.box((0.030, 0.036, 0.004), T((x, y - 0.030, z - R - 0.0075)), 'metal_dark', bevel=0.001); b.cyl(0.006, 0.006, 0.030, T((x, y - 0.030, z - R - 0.012)), 'metal_bright', segs=6)
    for sx in (-1, 1): b.tube([(x + sx * 0.014, y - 0.030, z - R - 0.006), (x + sx * 0.030, y - 0.034, z - R + 0.004), (x + sx * 0.036, y - 0.036, z - R + 0.022)], 1.0, 'metal_dark', segs=5, squash=(0.002, 0.009))


def nose():
    b = MB('lamps'); g = MB('lamps_glass'); bb = MB('body')
    bb.grid(skin_grid(np.linspace(-0.645, 0.645, 27), (0.515, 0.57, 0.63, 0.705), 0.066, zc=ZL), 'underbody').orient_last(FW)
    xm = np.linspace(-0.436, 0.436, 25)
    for k in range(5):                                                                       # five thin slats
        z = 0.5545 + 0.0282 * k; strake(bb, xm, z, [(0.0075, -0.0040), (0.0060, -0.0015), (0.0060, 0.0015), (0.0080, 0.0040), (0.040, 0.0075), (0.040, 0.0040)], 'trim')
    for x in (-0.4410, -0.2200, 0.2200, 0.4410):
        p, _ = front_pt(x, ZL); w = abs(x) > 0.4; bb.box((0.0085 if w else 0.0050, 0.040, 0.150), T((x, p.y - (0.0245 if w else 0.0320), ZL)) @ RX(0.075), 'trim', bevel=0.0015)
    p, n = front_pt(0.0, ZL); M = T((0, p.y - 0.0010, ZL)) @ RX(0.075) @ Z2Y @ RZ(math.pi); o = rrect(0.092, 0.086, 0.012)      # the badge on its own small plate in the middle
    loop_strip(bb, [[M @ Vector((x * k, y * k, z)) for x, y in o] for k, z in ((1.0, -0.012), (1.0, 0.0), (0.965, 0.0016))], 'trim'); solid(bb); emblem(bb, M @ T(0, -0.002, 0.0016), 0.0300, lift=0.0002)
    for sx in (-1, 1): head_lamp(b, g, sx)
    # amber chambers behind the slim indicators at the corners
    me = body.KEEP.get('lampglass')
    if me is not None:
        bm = bmesh.new(); bm.from_mesh(me); cn = bm.verts.layers.float_vector.get('cn')
        for f in bm.faces:
            fr = f.calc_center_median().y > 0; vs = [b.bm.verts.new(v.co - Vector(v[cn]) * (0.012 if fr else 0.026)) for v in f.verts]
            nf = b.bm.faces.new(vs); nf.material_index = b.mi('lamp_indicator' if fr else 'trim'); nf.smooth = True; nf[b.born] = 1; nf[b.fixed] = 1
        bm.free(); bmesh.ops.remove_doubles(b.bm, verts=b.bm.verts, dist=1e-6); b.adopt()
    # ---- a length of angle iron with two old round lamps on it, somebody's afternoon in a garden shed
    zb = 0.5140; yb = D.YF - 0.020; ang = [(0.000, 0.000), (0.000, 0.0045), (0.0275, 0.0045), (0.0275, 0.034), (0.032, 0.034), (0.032, 0.000)]
    loop_strip(b, [[(x, yb + 0.012 - d, zb + h) for d, h in ang] for x in (-0.335, 0.335)], 'caliper'); solid(b)
    for k in range(13): x = -0.306 + 0.051 * k; b.lathe([(0.0058, 0.0), (0.0002, 0.0001)], T((x, yb + 0.012 - 0.0268, zb + 0.022)) @ Z2Y, 'underbody', segs=10).orient_last(FW)
    for x in (-0.285, 0.285): b.box((0.034, 0.034, 0.010), T((x, yb, zb - 0.003)), 'caliper', bevel=0.002); b.cyl(0.0095, 0.0095, 0.007, T((x, yb, zb + 0.0085)), 'metal_dark', segs=6); b.cyl(0.0050, 0.0050, 0.018, T((x, yb, zb + 0.012)), 'metal_dark', segs=8)
    zl = zb + 0.0045 + 0.0115 + 0.0690
    drive_lamp(b, g, -0.198, yb + 0.030, zl, 0.02, 0.0); drive_lamp(b, g, 0.198, yb + 0.030, zl, -0.055, -0.045)          # one of them squints a little
    for sx in (-1, 1):                                                                       # flex, run along the bar and in through the grille
        q = [(sx * 0.198, yb - 0.040, zl + 0.004), (sx * 0.232, yb - 0.075, zl - 0.030), (sx * 0.262, yb - 0.050, zb + 0.030), (sx * 0.305, yb - 0.045, zb + 0.034), (sx * 0.330, yb - 0.075, zb + 0.062), (sx * 0.322, yb - 0.130, zb + 0.082)]
        b.tube([tuple(v) for v in curve(q, 18)], 0.0032, 'trim', segs=6)
    b.done(sharp=40); g.done(sharp=60); turn_lens_rims(); return bb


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


# ------------------------------------------------------------------ bumpers: black plastic with grey ends
BC, BN, _ = outline(lambda x: D.YF - 0.052 * np.abs(np.asarray(x, float) / 0.75) ** 2.5, lambda y: D.side_x(y) + 0.013, lambda x: D.YR + 0.030 * np.abs(np.asarray(x, float) / 0.75) ** 2.6, 0.088, 0.078, (24, 12, 60, 12, 24))
BP = [(-0.055, 0.373), (-0.012, 0.3655), (-0.0025, 0.3700), (0.0000, 0.3790), (0.0010, 0.4190), (-0.0035, 0.4230), (-0.0035, 0.4300), (0.0010, 0.4340), (0.0000, 0.4850), (-0.0035, 0.4945), (-0.0130, 0.4990), (-0.055, 0.4990)]


def bumper(front):
    b = MB('bumper_F' if front else 'bumper_R'); n = len(BC); end = 1.500
    idx = [i for i in range(n) if (BC[i][1] > end if front else BC[i][1] < -end)]; idx = idx if front else idx[::-1]
    J = 24 if front else 24; main, cap = idx[:J], idx[J - 2:]
    ring = lambda i, sx, g, dz=0.0, out=0.0: [(sx * (BC[i][0] + BN[i][0] * (o + g + out)), BC[i][1] + BN[i][1] * (o + g + out), z + dz + (g if z > 0.43 else -g)) for o, z in BP]
    loop_strip(b, [ring(i, -1, 0) for i in main[::-1]] + [ring(i, 1, 0) for i in main[1:]], 'trim'); solid(b); L = lambda k: k / (len(cap) - 1)
    for sx in (-1, 1):
        loose = front and sx < 0; rings = []
        for k, i in enumerate(cap): s = L(k); rings.append(ring(i, sx, 0.0024, *((-0.004 - 0.017 * s ** 1.3, 0.002 + 0.011 * s ** 1.5) if loose else (0.0, 0.0))))
        loop_strip(b, rings, 'caliper'); solid(b)
        if loose:                                                                            # the corner that met a gatepost: silver tape round it, silver tape up to the wing
            at = lambda k, z, up=0.0: (Vector((sx * (BC[cap[k]][0] + BN[cap[k]][0] * 0.0034), BC[cap[k]][1] + BN[cap[k]][1] * 0.0034, z + up)) + Vector((sx * BN[cap[k]][0], BN[cap[k]][1], 0)) * (0.002 + 0.011 * L(k) ** 1.5), Vector((sx * BN[cap[k]][0], BN[cap[k]][1], 0)))
            mainp = lambda i, z: (Vector((sx * BC[i][0], BC[i][1], z)) + Vector((sx * BN[i][0], BN[i][1], 0)) * 0.0016, Vector((sx * BN[i][0], BN[i][1], 0)))
            tape(b, [mainp(main[J - 7], 0.470), mainp(main[J - 5], 0.4685), mainp(main[J - 3], 0.467)] + [at(k, 0.4655 - 0.0012 * k) for k in range(1, 8)], (0, 0, 1), 0.046, jag=0.004)
            tape(b, [mainp(main[J - 6], 0.396), mainp(main[J - 4], 0.399), mainp(main[J - 3], 0.401)] + [at(k, 0.4035 + 0.0015 * k) for k in range(1, 7)], (0, 0, 1), 0.044, jag=0.004, lift=0.0016)
            for y, w, z1 in ((1.600, 0.046, 0.572), (1.535, 0.040, 0.556)):
                k = min(range(len(cap)), key=lambda k: abs(BC[cap[k]][1] - y)); q = [at(k, 0.418), at(k, 0.455), at(k, 0.478)]; q = [(Vector((p.x, y, p.z)), m) for p, m in q]; e = q[-1][0]
                q.append((Vector((e.x + 0.006 * -sx * 1.0, y, 0.4860)), Vector((sx * 0.6, 0, 0.8)))); s0, m0 = side_pt(sx, y, 0.505); q.append((s0 + m0 * 0.004, (m0 + Vector((0, 0, 0.7))).normalized()))
                for z in (0.520, 0.540, z1): s_, m = side_pt(sx, y, z); q.append((s_, m))
                tape(b, q, (0, 1, 0), w, jag=0.004)
    return b


def plate_quad(b, M, w, h, rect, y=0.0):
    b.quad([M @ Vector(p) for p in ((-w / 2, -h / 2, y), (w / 2, -h / 2, y), (w / 2, h / 2, y), (-w / 2, h / 2, y))], 'plate', uvs=[(rect[0], rect[1]), (rect[2], rect[1]), (rect[2], rect[3]), (rect[0], rect[3])]); n = M.to_3x3() @ Vector((0, 0, 1)); return b.orient_last(lambda c: n)


FACE_F = lambda p, roll=0.0: T(p) @ Z2Y @ RZ(math.pi + roll)                # local z to the front, x to the viewer's right, y up
FACE_R = lambda p, roll=0.0: T(p) @ RX(math.pi / 2) @ RZ(roll)              # the same for the tail


def bumpers():
    b = bumper(True); w, h = 0.452, 0.0985; M = FACE_F((0.0, D.YF + 0.0060, 0.4310)); b.box((w + 0.006, h + 0.006, 0.007), M @ T(0, 0, -0.004), 'trim', bevel=0.0015); plate_quad(b, M, w, h, PL_F, 0.0004)
    for sx in (-1, 1): b.cyl(0.0052, 0.0052, 0.0030, M @ T(sx * 0.170, 0.0, 0.0016), 'plate', segs=10); b.pal((0.03, 0.90))
    # apron: a slot for the radiator, a towing loop, the lip of the sump guard
    b.grid(skin_grid(np.linspace(-0.300, 0.300, 9), np.linspace(0.274, 0.338, 3), -0.0012), 'underbody').orient_last(FW)
    for z in (0.2745, 0.2950, 0.3165, 0.3380): strake(b, np.linspace(-0.304, 0.304, 9), z, [(-0.0050, -0.0030), (-0.0065, 0.0), (-0.0050, 0.0030), (0.004, 0.0030), (0.004, -0.0030)], 'trim')
    for x in (-0.304, 0.304): p, _ = front_pt(x, 0.306); b.box((0.008, 0.010, 0.072), T((x, p.y, 0.306)) @ RX(0.16), 'trim', bevel=0.002)
    p, _ = front_pt(0.44, 0.27); b.box((0.026, 0.085, 0.014), T((0.44, p.y - 0.030, 0.258)), 'metal_dark', bevel=0.003); b.tube([(0.44, p.y + 0.022 + 0.026 * math.cos(t), 0.252 + 0.026 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 18)], 0.0062, 'metal_dark', segs=8, caps=False)
    b.done(sharp=40)
    b = bumper(False); p = Vector((-0.36, D.YR - 0.002, 0.330)); b.box((0.120, 0.050, 0.060), T(p + Vector((0, 0.028, 0.0))), 'trim', bevel=0.008); b.box((0.106, 0.006, 0.047), T(p + Vector((0, 0.0015, 0.0))), 'lamp_tail', bevel=0.002); b.box((0.012, 0.030, 0.050), T(p + Vector((0, 0.040, 0.045))), 'metal_dark')
    J = sorted((i for i in range(len(BC)) if BC[i][1] < -1.5 and 0.0 <= BC[i][0] < 0.55), key=lambda i: BC[i][0]); X_ = [fl(BC[i][0]) for i in J]; at = lambda x, z: Vector((x, fl(np.interp(x, X_, [fl(BC[i][1]) for i in J])) - 0.0028, z))      # a sticker, not quite straight
    for i in range(8):
        a, c = i / 8, (i + 1) / 8; p = lambda u, v: at(0.150 + 0.244 * u, 0.4365 + 0.0045 * u + 0.0435 * v)
        b.quad([p(a, 0), p(c, 0), p(c, 1), p(a, 1)], 'plate', uvs=[(a, 0.2207), (c, 0.2207), (c, 0.4004), (a, 0.4004)]); b.orient_last(lambda q: Vector((0, -1, 0)))
    q, _ = rear_pt(0.40, 0.30); b.box((0.026, 0.085, 0.014), T((0.40, q.y + 0.030, 0.292)), 'metal_dark', bevel=0.003); b.tube([(0.40, q.y - 0.022 + 0.026 * math.cos(t), 0.286 + 0.026 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 18)], 0.0062, 'metal_dark', segs=8, caps=False)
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


def lplates():
    # ---- front: hung on the bumper with garden string through two holes, it has slipped a little
    x = 0.350; y = D.YF - 0.052 * abs(x / 0.75) ** 2.5; M = FACE_F((x, y + 0.0085, 0.3860), rad(-3.5))
    def strings(b, at):
        for u, d in ((-0.80, 0.0), (0.80, 0.004)):
            h = at(u, 0.84, 0.0012); t = Vector((h.x + d, y + 0.004, 0.4945)); o = Vector((h.x + d * 1.5, y - 0.014, 0.5030)); k = Vector((h.x + d, y - 0.060, 0.5015))
            for s in (-0.0035, 0.0035): b.tube(curve([h + Vector((s * 0.4, 0, 0)), h.lerp(t, 0.5) + Vector((s, 0.0018, 0)), t + Vector((s, 0, 0)), o + Vector((s, 0, 0)), k + Vector((s, 0, 0))], 10), 0.0016, 'lplate', segs=5).pal(LP_STRING)
            kn = h + Vector((0, 0.003, 0.004)); b.sphere(0.0050, T(kn), 'lplate', u=8, v=6, scale=(1.2, 0.8, 0.9)).pal(LP_STRING)                       # knot, a small bow and two ends
            for s in (-1, 1): b.tube(curve([kn, kn + Vector((s * 0.016, 0.004, 0.008)), kn + Vector((s * 0.024, 0.005, -0.002)), kn + Vector((s * 0.012, 0.004, -0.004)), kn], 10), 0.0014, 'lplate', segs=5).pal(LP_STRING); b.tube(curve([kn, kn + Vector((s * 0.009, 0.004, -0.014)), kn + Vector((s * 0.011 + 0.003, 0.003, -0.034))], 6), 0.0014, 'lplate', segs=5).pal(LP_STRING)
    lplate('lplate_F', M, lambda u, v: 0.006 * max(0.0, -v) ** 2 + 0.0015 * u * u, strings)
    # ---- rear: stuck on the tailgate, one corner has let go
    x, z = 0.405, 0.7650; pu, _ = rear_pt(x, z + 0.07); pd, _ = rear_pt(x, z - 0.07); pl, _ = rear_pt(x - 0.07, z); pr, _ = rear_pt(x + 0.07, z); p, _ = rear_pt(x, z)
    Yv = (pu - pd).normalized(); Xv = (pr - pl).normalized(); Zv = Xv.cross(Yv).normalized(); Yv = Zv.cross(Xv); M = Matrix((Xv, Yv, Zv)).transposed().to_4x4(); M.translation = p; M = M @ T(0, 0, 0.0024) @ RZ(rad(2.0))
    def bend(u, v): q = max(0.0, (u - v - 0.85) / 1.15); return 0.034 * q ** 1.7
    def strings(b, at):                                                     # two bits of clear tape along the top
        nz = M.to_3x3() @ Vector((0, 0, 1))
        for u in (-0.74, 0.72):
            q = [(M @ Vector((u * LS / 2, (LS / 2) * k, 0.0008 if k < 1.0 else -0.0012)), nz) for k in (0.80, 0.92, 1.0, 1.05, 1.17)]; tape(b, q, M.to_3x3() @ Vector((1, 0, 0)), 0.024, 'lplate', LP_TAPE, lift=0.0006, jag=0.002)
    lplate('lplate_R', M, bend, strings)


# ------------------------------------------------------------------ bonnet and roof
def bonnet():
    bn = MB('bonnet'); S = lambda x, y: fl(D.T_low(x, y))
    for sx in (-1, 1):                                                        # rubber strap with a steel hook at each front corner, the catch gave up long ago
        x = sx * 0.372; ys = (1.560, 1.590, 1.625, 1.655, 1.680); pts = [(Vector((x, y, S(x, y))), Vector((0, 0.05, 1))) for y in ys]
        bn.box((0.040, 0.030, 0.012), T((x, 1.552, S(x, 1.552) + 0.004)) @ RX(-0.05), 'trim', bevel=0.004); bn.cyl(0.0060, 0.0060, 0.004, T((x, 1.552, S(x, 1.552) + 0.0115)), 'metal_bright', segs=6)
        f1, _ = front_pt(x, 0.6975); pts += [(Vector((x, f1.y - 0.004, 0.7090)), Vector((0, 0.7, 0.7))), (f1 + Vector((0, 0.001, 0)), Vector((0, 1, 0.1)))]
        P = [[q + n.normalized() * (0.0052 + o) + Vector((w * 0.0095, 0, 0)) for w, o in ((-1, -0.0045), (-1, 0.0), (-0.75, 0.0022), (0.75, 0.0022), (1, 0.0), (1, -0.0045))] for q, n in pts]; bn.grid(P, 'trim'); bn.orient_last(lambda c: Vector((0, 0.6, 1)))
        e = pts[-1][0]; bn.box((0.026, 0.008, 0.012), T(e + Vector((0, 0.004, -0.004))), 'metal_dark', bevel=0.002)
        x = sx * 0.215; bn.box((0.024, 0.016, 0.008), T((x, 0.905, S(x, 0.905) + 0.003)), 'trim', bevel=0.003)
    bn.done(sharp=40)


def roof(bb):
    S = lambda x, y: fl(D.T_roof(x, y))
    # rain gutters: up the screen pillar and along the edge of the roof
    for sx in (-1, 1):
        pts = []
        for t in np.linspace(0.04, 0.88, 9):
            q = D.gh_wall(np.full(len(D.GB3), t))[D.GA1]; p, n = side_pt(sx, fl(q[1]) - 0.012, fl(q[2]), 'gh')
            if p is not None: pts.append(p + n * 0.0030)
        for y in np.linspace(0.05, -1.44, 14):
            p, n = side_pt(sx, y, body.RAILZ(y) - 0.021, 'gh')
            if p is not None: pts.append(p + n * 0.0036)
        bb.tube(pts, 1.0, 'trim', segs=6, squash=(0.0064, 0.0050))
    # fresh air through a plumber's elbow: grey pipe, a collar, a hose clip and far too much sealant
    x, y = -0.02, 0.020; z = S(x, y); Rp = 0.0345; c = Vector((x, y, z)); bend_r = 0.050; arc = [c + Vector((0, 0, 0.0)), c + Vector((0, 0, 0.024))] + [c + Vector((0, bend_r - bend_r * math.cos(a), 0.024 + bend_r * math.sin(a))) for a in np.linspace(0.18, math.pi / 2, 9)] + [c + Vector((0, bend_r + 0.022, 0.024 + bend_r))]
    bb.lathe([(Rp + 0.024, -0.0010), (Rp + 0.021, 0.0040), (Rp + 0.012, 0.0070), (Rp + 0.003, 0.0095), (Rp - 0.002, 0.0100)], T(c), 'lamp_reverse', segs=28)
    bb.tube(arc, Rp, 'caliper', segs=22, caps=False); e = arc[-1]; Me = T(e) @ Z2Y
    bb.lathe([(Rp - 0.001, -0.020), (Rp + 0.0060, -0.019), (Rp + 0.0060, 0.012), (Rp + 0.0045, 0.0135), (Rp - 0.0020, 0.0135), (Rp - 0.0030, 0.010), (Rp - 0.0030, -0.045)], Me, 'caliper', segs=28); bb.orient_last(lambda q: Vector((0, 1, 0)) + ((q - e) * (30 if (Me.inverted() @ q).xy.length > Rp + 0.002 else -30)))
    bb.lathe([(Rp - 0.0030, -0.045), (0.001, -0.046)], Me, 'underbody', segs=24).orient_last(FW)
    for k in range(-2, 3): bb.box((2 * math.sqrt(max(0, Rp ** 2 - (k * 0.012) ** 2)) - 0.006, 0.0016, 0.0016), Me @ T(0, k * 0.012, 0.002), 'metal_dark')
    bb.lathe([(Rp + 0.0006, 0.0150), (Rp + 0.0024, 0.0155), (Rp + 0.0024, 0.0235), (Rp + 0.0006, 0.0240)], T(c), 'metal_bright', segs=28); bb.box((0.018, 0.012, 0.013), T(c + Vector((0.6 * Rp, -0.92 * Rp, 0.0195))) @ RZ(0.6), 'metal_bright', bevel=0.002)


def side_bits(bb):
    for sx in (-1, 1):
        p, n = side_pt(sx, 0.712, 0.655); bb.box((0.014, 0.046, 0.026), T(p), 'trim', bevel=0.003); bb.box((0.020, 0.038, 0.018), T(p + n * 0.0010), 'lamp_indicator', bevel=0.004)      # repeater
        for yw in (YW, -YW):                                                              # black rubber lip along the rolled edge of the arch
            pts = []
            for a in np.linspace(rad(-9), rad(189), 40):
                y, z = yw + D.RA * math.cos(a), D.ZA + D.RA * math.sin(a)
                if z < 0.252: continue
                p, n = side_pt(sx, y + 0.004 * math.cos(a), z + 0.004 * math.sin(a))
                if p is not None: pts.append((p, n, Vector((0, math.cos(a), math.sin(a)))))
            rings = [[p + n * o + r * d for o, d in ((-0.012, -0.0030), (0.0040, -0.0040), (0.0082, 0.0), (0.0080, 0.0050), (0.0040, 0.0110), (0.0002, 0.0125))] for p, n, r in pts]
            loop_strip(bb, rings, 'trim', closed=False); cz = Vector((0, yw, D.ZA)); bb.orient_last(lambda c, sx=sx, cz=cz: Vector((sx, 0, 0)) - Vector((0, c.y - cz.y, c.z - cz.z)).normalized() * 0.25)
    # fuel cap on the right rear wing
    p, n = side_pt(1, -1.470, 0.785); M = T(p) @ align_z(n); bb.lathe([(0.0480, -0.004), (0.0480, 0.0010), (0.0455, 0.0030), (0.0420, 0.0022), (0.0415, 0.0110), (0.0385, 0.0160), (0.0300, 0.0178), (0.0005, 0.0182)], M, 'trim', segs=36); bb.box((0.050, 0.013, 0.010), M @ T(0, 0, 0.0200) @ RZ(0.5), 'trim', bevel=0.004); bb.cyl(0.0055, 0.0055, 0.002, M @ T(0, 0.0, 0.0258), 'metal_bright', segs=10)
    # an old coat hanger is a very good aerial
    x, y = 0.655, 1.000; z = fl(D.T_low(x, y)); bb.lathe([(0.0155, -0.002), (0.0150, 0.005), (0.0090, 0.013), (0.0060, 0.024), (0.0035, 0.030)], T((x, y, z)) @ RX(-0.10), 'trim', segs=16)
    pts = curve([(x, y, z + 0.018), (x + 0.002, y - 0.020, z + 0.16), (x - 0.004, y - 0.052, z + 0.30), (x + 0.006, y - 0.082, z + 0.42)], 10); e = Vector(pts[-1]); hook = [e + Vector((0.0, -0.010 - 0.030 * math.sin(a) * 1.0 + 0.0, 0.034 - 0.034 * math.cos(a))) for a in np.linspace(0.35, math.pi * 1.45, 12)]
    bb.tube([tuple(q) for q in pts] + [tuple(q) for q in hook], 0.0021, 'metal_bright', segs=6)
    for i in range(3): bb.tube([Vector(pts[7]) + Vector((0.0030 * math.cos(t), 0.0030 * math.sin(t), 0.0045 * t / 6.28 + 0.010 * i)) for t in np.linspace(0, 12.6, 14)], 0.0013, 'metal_bright', segs=4)
    for tag, sx, yh, belt in (('FL', -1, -0.285, (0.560, -0.400)), ('FR', 1, -0.285, (0.560, -0.400))):
        b = MB('door_' + tag); off = 0.003 if sx > 0 else 0.0; p, n = side_pt(sx, yh, 0.775); p = p + n * off
        zx = Vector(n).normalized(); yx = Vector((0, 1, 0)); yx = (yx - zx * yx.dot(zx)).normalized(); xx = yx.cross(zx); M = T(p) @ Matrix((xx, yx, zx)).transposed().to_4x4()
        b.box((0.034, 0.150, 0.006), M @ T(0, 0, 0.0008), 'trim', bevel=0.002); b.box((0.022, 0.108, 0.013), M @ T(0.003 * sx, 0.012, 0.0080), 'trim', bevel=0.0045); b.cyl(0.0085, 0.0085, 0.006, M @ T(0, -0.058, 0.0030), 'metal_bright', segs=14); b.box((0.0022, 0.009, 0.0008), M @ T(0, -0.058, 0.0062), 'trim')
        pts = []
        for y in np.linspace(*belt, 16): xg = fl(D.gb_side(y)) + 0.005 + off; pts.append((sx * xg, y, fl(D.T_low(min(xg, fl(D.gb_side(y)) + 0.004), y)) + 0.0035))
        b.tube(pts, 1.0, 'trim', segs=6, squash=(0.0060, 0.0085)); b.done(sharp=45)
        pts = [(sx * (fl(D.gb_side(y)) + 0.005), y, fl(D.T_low(fl(D.gb_side(y)) + 0.004, y)) + 0.0035) for y in np.linspace(-0.455, -1.455, 12)]; bb.tube(pts, 1.0, 'trim', segs=6, squash=(0.0055, 0.0075))
        for zq in (0.965, 1.215):                                                        # hinges of the quarter window on the pillar
            p, n = side_pt(sx, body.YBP - 0.012, zq, 'gh'); bb.box((0.010, 0.036, 0.030), T(p + n * 0.002) @ RZ(0), 'trim', bevel=0.003); bb.cyl(0.0040, 0.0040, 0.003, T(p + n * 0.0075 + Vector((0, 0.006, 0))) @ Z2X, 'metal_bright', segs=10)
        y = body._yCt - 0.030; z = 1.090; p, n = side_pt(sx, body._cline(z) + 0.012, z, 'gh'); o = (body.YBP - body.HB - p.y) * body.OPEN if sx < 0 else 0.0
        if o: bb.tube([p - n * 0.010, p + n * (o * 0.55), p + n * (o + 0.004)], 0.0050, 'trim', segs=8); bb.cyl(0.011, 0.010, 0.006, T(p + n * (o + 0.005)) @ align_z(n), 'trim', segs=14)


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


CH = [(0.5945, 0.6880, 0.7205, 0.7675, 'lamp_indicator', False), (0.5945, 0.6880, 0.6740, 0.7170, 'lamp_brake', False), (0.5945, 0.6880, 0.6100, 0.6705, 'lamp_tail', True), (0.5945, 0.6880, 0.5645, 0.6065, 'lamp_reverse', False)]
LETTERS = {'P': (0.100, [[(0, 0), (0, 1), (0.60, 1), (0.86, 0.93), (1, 0.79), (1, 0.61), (0.86, 0.46), (0.60, 0.385), (0.30, 0.385), (0.30, 0)]], [[(0.30, 0.80), (0.56, 0.80), (0.66, 0.765), (0.70, 0.70), (0.66, 0.63), (0.56, 0.59), (0.30, 0.59)]]),
           'I': (0.031, [[(0, 0), (0, 1), (1, 1), (1, 0)]], [])}


def letter(b, ch, M, h, depth=0.0055, k=1.0):
    """a plain plastic letter: face, bevel, sides. Painted with the ink comb of the atlas, which the game turns light on a dark car"""
    w, outer, inner = LETTERS[ch]; w *= h / 0.135; uv = layout.explicit(layout.INK); nz = M.to_3x3() @ Vector((0, 0, 1))
    from mathutils.geometry import tessellate_polygon
    o = [(x * w, y * h) for x, y in outer[0]]; I = [(x * w, y * h) for x, y in inner[0]] if inner else []; loops = [[Vector((x, y, 0)) for x, y in o]] + ([[Vector((x, y, 0)) for x, y in I]] if I else []); flat = [v for l in loops for v in l]
    def fn():
        vs = [b.bm.verts.new(M @ Vector((v.x, v.y, depth))) for v in flat]
        for t in tessellate_polygon(loops): b.bm.faces.new([vs[i] for i in t])
    b._run(fn, 'paint'); b.orient_last(lambda c: nz); b.pal(uv)
    for l, s in zip(loops, (1, -1)):
        q = [(M @ Vector((v.x, v.y, depth)), M @ Vector((v.x, v.y, -0.003))) for v in l + l[:1]]; A = sum(l[i - 1].x * l[i].y - l[i].x * l[i - 1].y for i in range(len(l)))
        def fn2():
            for i in range(len(l)):
                u, v = q[i], q[i + 1]; f = b.bm.faces.new([b.bm.verts.new(p) for p in (u[0], v[0], v[1], u[1])]); d = (v[0] - u[0]); out = d.cross(nz) * (1 if A > 0 else -1) * s; f.normal_update()
                if f.normal.dot(out) < 0: f.normal_flip()
                f[b.fixed] = 1
        b._run(fn2, 'paint'); b.pal(uv)
    return w


PIP_AT = (-0.520, 0.7120, 0.138)                                            # left edge, foot and height of the name on the tailgate


def tail():
    b = MB('lamps')
    for sx in (-1, 1):
        for x0, x1, z0, z1, mat, vert in CH:
            c = chamber(b, sx, x0, x1, z0, z1, mat, vert)
            if mat == 'lamp_brake': INFO['brake_lamp'].append(c + Vector((0, -0.01, 0)))
        for z in (0.6085, 0.6722, 0.7188): p, n = rear_pt(sx * 0.641, z); b.box((0.096, 0.012, 0.0030), T(p + Vector((0, 0.0095, 0))) @ RZ(sx * 0.10), 'trim')
    b.done(sharp=40)
    bt = MB('bootlid'); skin = lambda x, z: rear_pt(x, z)
    def on(x, z, lift):
        p, n = skin(x, z); u, _ = skin(x, z + 0.02); d, _ = skin(x, z - 0.02); Y = (u - d).normalized(); r, _ = skin(x + 0.02, z); l, _ = skin(x - 0.02, z); X = (r - l).normalized(); Z = X.cross(Y).normalized(); Y = Z.cross(X); M = Matrix((X, Y, Z)).transposed().to_4x4(); M.translation = p + Z * lift; return M
    x, z0, h = PIP_AT
    for k, ch in enumerate('PIP'):
        w = LETTERS[ch][0] * h / 0.135; M = on(x + w / 2, z0 + h / 2, 0.0) @ (RZ(rad(-8.5)) @ T(0.004, -0.008, 0.0006) if k == 2 else Matrix()) @ T(-w / 2, -h / 2, 0); letter(bt, ch, M, h); x += w + 0.030
    w, h = 0.520, 0.1080; M = on(0.0, 0.6000, 0.0060); bt.box((w + 0.008, h + 0.008, 0.012), M @ T(0, 0, -0.0066), 'trim', bevel=0.002); plate_quad(bt, M, w, h, PL_R, 0.0004)
    M = on(0.0, 0.6760, 0.0); bt.box((0.235, 0.022, 0.040), M @ T(0, 0, 0.012), 'trim', bevel=0.006)                         # grip with the plate lamps under it
    for x in (-0.070, 0.070): bt.box((0.042, 0.004, 0.016), M @ T(x, -0.0115, 0.018), 'lamp_glass')
    bt.cyl(0.0100, 0.0100, 0.008, M @ T(0.155, 0.002, 0.003), 'metal_bright', segs=16); bt.box((0.0025, 0.010, 0.0008), M @ T(0.155, 0.002, 0.0074), 'trim')
    for sx in (-1, 1):                                                                # hinges along the edge of the roof
        yh = fl(D.gr_rear(sx * 0.36)) + 0.006; zh = fl(D.T_roof(sx * 0.36, yh)); bt.box((0.062, 0.034, 0.012), T((sx * 0.36, yh, zh + 0.001)) @ RX(0.45), 'trim', bevel=0.004)
    # sticker of the garage on the window
    P = []
    for up in (0.052, 0.080, 0.108): P.append([(lambda q: q[0] + q[1] * 0.0014)(rear_glass(x, up)) for x in np.linspace(-0.165, 0.165, 9)])
    bt.grid(P, 'plate').orient_last(BW); x0, x1 = -0.165, 0.165; za, zb = P[0][4].z, P[-1][4].z
    for f in bt.last:
        for lp in f.loops: c = lp.vert.co; lp[bt.uv].uv = (PL_G[0] + (PL_G[2] - PL_G[0]) * (c.x - x0) / (x1 - x0), PL_G[1] + (PL_G[3] - PL_G[1]) * min(1, max(0, (c.z - za) / (zb - za))))
    bt.done(sharp=40); INFO['exhaust'].append(Vector((-0.42, -1.720, 0.240)))


def rear_glass(x, up):
    """point on the tailgate glass, `up` metres above its foot"""
    z = fl(D.T_low(x, fl(D.gb_rear(x)))) + up; loc, nor = ray('gh', (x, -5, z), (0, 1, 0)); return loc, nor


# ------------------------------------------------------------------ mirrors, wipers, flaps
def mirrors():
    """not a pair: the left one is the small black original, the right one came with the other door"""
    for tag, sx in (('L', -1), ('R', 1)):
        big = sx > 0; b = MB('mirror_' + tag); y0 = 0.490; p, n = side_pt(sx, y0, fl(D.z_sh(y0)) + 0.045, 'gh'); root = p.copy(); NODE_ORIGIN['mirror_' + tag] = root
        b.box((0.016, 0.092 if big else 0.070, 0.074 if big else 0.056), T(p + n * 0.003), 'trim', bevel=0.006)
        W, Hh, r, reach = (0.172, 0.108, 0.026, 0.146) if big else (0.128, 0.084, 0.012, 0.108); H = Vector((root.x + sx * reach, y0 + 0.026, root.z + (0.026 if big else 0.012))); M = T(H) @ RZ(-sx * (0.10 if big else 0.05)) @ RY(0.0 if big else 0.05)
        b.tube([root + Vector((0, 0, -0.008)), root + Vector((sx * 0.034, 0.012, -0.010)), H + Vector((-sx * W * 0.34, 0.004, -0.016))], 1.0, 'trim', segs=10, squash=((0.0125, 0.0200) if big else (0.0085, 0.0130)))
        o = rrect(W, Hh, r); R = lambda k, y, dz=0.0: [M @ Vector((x * k, y, z * k + dz)) for x, z in o]; mat = 'paint' if big else 'trim'
        shell = [(1.0, -0.030), (1.0, 0.004), (0.965, 0.026), (0.88, 0.044), (0.70, 0.056), (0.40, 0.061)] if big else [(1.0, -0.022), (1.0, 0.010), (0.96, 0.020), (0.86, 0.026), (0.50, 0.029)]
        loop_strip(b, [R(*q) for q in shell], mat, caps=False); cc = Vector(H); b.orient_last(lambda c: c - cc + Vector((0, 0.02, 0)))
        if big: b.pal(layout.explicit(layout.SW[2]))
        b.quad(R(*shell[-1]), mat); b.orient_last(FW)
        if big: b.pal(layout.explicit(layout.SW[2]))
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
    W, H, t = 0.190, 0.232, 0.006; nk, ni = 5, 4
    for tag, (sx, sy) in WHEELS.items():
        b = MB('flap_' + tag); y = sy * YW - 0.366; top = Vector((sx * 0.662, y, 0.338)); NODE_ORIGIN['flap_' + tag] = top; wav = 0.012 if tag in ('FL', 'RR') else 0.004
        pt = lambda u, s_, off: (top.x + u * W / 2, y - 0.018 * s_ - 0.026 * s_ * s_ + wav * u * s_ * s_ + 0.006 * (1 - u * u) * s_ + off, top.z - H * s_)
        sheet = lambda off: [[pt(-1 + 2 * i / ni, k / nk, off) for i in range(ni + 1)] for k in range(nk + 1)]
        fr = sheet(t / 2); bk = sheet(-t / 2); b.grid(fr, 'flap').orient_last(FW); b.grid(bk, 'flap').orient_last(BW); b.grid([fr[-1], bk[-1]], 'flap').orient_last(lambda c: Vector((0, 0, -1)))
        for side in (0, -1): b.grid([[r[side] for r in fr], [r[side] for r in bk]], 'flap').orient_last(lambda c: Vector((c.x - top.x, 0, 0)))
        b.box((W, 0.012, 0.022), T(top + Vector((0, 0.002, 0.0))), 'metal_dark')
        for u in (-0.6, 0.6): b.cyl(0.0065, 0.0065, 0.004, T(top + Vector((u * W / 2, -0.006, 0))) @ Z2Y, 'metal_dark', segs=6)
        b.done(sharp=45)


# ------------------------------------------------------------------ underneath
def underneath():
    b = MB('underbody')
    for tag, (sx, sy) in WHEELS.items():
        c = Vector((sx * XW, sy * YW, ZW)); top = Vector((sx * (0.462 if sy > 0 else 0.480), sy * YW - 0.02 * sy, 0.66 if sy > 0 else 0.62)); bot = c + Vector((-sx * (0.180 if sy > 0 else 0.165), 0, 0.06)); ax = (top - bot).normalized()
        b.tube([bot, bot + ax * 0.20], 0.024, 'metal_dark', segs=12); b.tube([bot + ax * 0.20, top], 0.010, 'metal_bright', segs=8); Ma = T(bot + ax * 0.15) @ align_z(ax)
        b.tube([Ma @ Vector((0.050 * math.cos(t), 0.050 * math.sin(t), 0.19 * t / (2 * math.pi * 6))) for t in np.linspace(0, 2 * math.pi * 6, 60)], 0.0058, 'metal_dark', segs=5)
        b.cyl(0.058, 0.058, 0.010, T(bot + ax * 0.145) @ align_z(ax), 'metal_dark', segs=18); hub = c + Vector((-sx * 0.075, 0, -0.090))
        if sy > 0:
            for dy in (-0.13, 0.11): b.tube([hub, Vector((sx * 0.25, sy * YW + dy, 0.215))], 0.013, 'metal_dark', segs=8)
            b.tube([c + Vector((-sx * 0.05, 0, 0)), Vector((sx * 0.15, sy * YW, ZW + 0.01))], 0.013, 'metal_dark', segs=10); b.tube([c + Vector((-sx * 0.075, -0.10, 0.0)), Vector((sx * 0.20, YW - 0.12, ZW))], 0.008, 'metal_bright', segs=6)
        else: b.tube([c + Vector((-sx * 0.06, 0, -0.02)), Vector((sx * 0.50, -YW + 0.10, 0.262)), Vector((sx * 0.47, -YW + 0.36, 0.250))], 0.020, 'metal_dark', segs=8)
        R = D.RA + 0.013; P = []; xo = 0.80                                         # inner arch: over the tyre and a wall behind it
        for a in np.linspace(rad(-9), rad(189), 34):
            yy = sy * YW + R * math.cos(a); zz = D.ZA + R * math.sin(a); sp, _ = side_pt(sx, yy, max(zz, 0.24))
            if sp is not None: xo = abs(sp.x) - 0.010
            P.append([(sx * xx, yy, zz) for xx in (0.36 if sy > 0 else 0.45, 0.56, min(0.72, xo - 0.03), xo)])
        b.grid(P, 'underbody').orient_last(lambda q, c=c: Vector((0, c.y - q.y, c.z - q.z))); xi = 0.36 if sy > 0 else 0.45
        P = [[(sx * xi, sy * YW + yy, zz) for yy in (-R, 0, R)] for zz in (0.20, 0.45, D.ZA + R)]; b.grid(P, 'underbody').orient_last(lambda q, sx=sx: Vector((sx, 0, 0)))
    b.tube([(-0.47, -YW + 0.22, 0.252), (0.47, -YW + 0.22, 0.252)], 0.026, 'metal_dark', segs=10); b.box((0.34, 0.26, 0.20), T((0.05, 1.18, 0.33)), 'metal_dark', bevel=0.03)
    dn = lambda q: Vector((0, 0, -1))
    b.grid([[(xx, yy, 0.212) for xx in (-0.70, 0, 0.70)] for yy in (-0.765, 0.0, 0.765)], 'underbody').orient_last(dn)
    b.grid([[(xx, yy, 0.216) for xx in (-0.45, 0, 0.45)] for yy in (-1.500, -0.765)], 'underbody').orient_last(dn); b.grid([[(xx, yy, 0.216 + 0.040 * fl(sstep(-1.50, -1.64, yy))) for xx in (-0.60, 0, 0.60)] for yy in (-1.640, -1.500)], 'underbody').orient_last(dn)
    # sump guard: one sheet of steel, bent over a kerbstone, turned up in front of the apron
    xs = (-0.330, -0.20, 0.0, 0.20, 0.330); prof = [(0.780, 0.196), (0.95, 0.176), (1.30, 0.172), (1.55, 0.182), (1.655, 0.200), (1.702, 0.226), (1.718, 0.262)]; dents = lambda x, y: 0.006 * math.sin(x * 17 + y * 5) * fl(sstep(0.9, 1.2, y))
    for s in (1, -1):
        P = [[(x, y - 0.045 * abs(x / 0.33) ** 3 * (1 if y > 1.5 else 0), z + dents(x, y) + (0.0 if s > 0 else 0.004)) for x in xs] for y, z in prof]; b.grid(P, 'metal_bright', uvfn=lambda c: (c.x * 1.1 + 0.5, 0.37 + c.y * 0.05)).orient_last(lambda q, s=s: Vector((0, 0.5 if q.y > 1.62 else 0, -1)) * s)
    for x in (-0.29, 0.29):
        for y, z in ((0.90, 0.176), (1.42, 0.171)): b.cyl(0.010, 0.010, 0.006, T((x, y, z)), 'metal_dark', segs=6)
    b.tube([(-0.16, 0.6, 0.200), (-0.18, -0.6, 0.196), (-0.30, -1.10, 0.232), (-0.42, -1.45, 0.240), (-0.42, -1.700, 0.240)], 0.0185, 'metal_dark', segs=12)
    b.tube([(-0.17, -0.10, 0.205), (-0.18, -0.52, 0.205)], 0.050, 'metal_dark', segs=16, squash=(0.60, 1.30)); Mt = T((-0.42, -1.718, 0.240)) @ RX(math.pi / 2); b.lathe([(0.0195, -0.10), (0.0215, -0.095), (0.0215, 0.0), (0.0195, 0.0015), (0.0175, 0.0)], Mt, 'metal_bright', segs=20); b.lathe([(0.0175, 0.0), (0.0175, -0.08), (0.001, -0.08)], Mt, 'underbody', segs=20)
    b.done(sharp=40)


def build_all():
    for tag in WHEELS: wheel(tag)
    underneath(); bb = nose(); bumpers(); lplates(); bonnet(); roof(bb); side_bits(bb); bb.done(sharp=40); tail(); mirrors(); wiper('R', 0.360, -0.02, 0.430); wiper('L', -0.100, -0.475, 0.420); flaps()
