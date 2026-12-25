"""Everything on the outside of the Citizen that is not sheet metal: lamps, slot and mouth, lip and skirts, plates, letters, mirrors, underside.
What makes a rally car of it hangs on nodes of its own, so that the game can sell the plain road car first: `wing`, `pods` (lamps in the mouth), `vent` (scoop on
the roof), `flap_*`; the cage, the crew and the learner plates too."""
import bpy, bmesh, math, os, sys
import numpy as np
from mathutils import Vector, Matrix
import design as D
import body, layout
from builder import *
from common import sstep, get_mat, cut_iso
from parts_wheel import wheel, WHEELS, NODE_ORIGIN, badge

fl = float
XW, YW, ZW = D.XW, D.YW, D.ZW
INFO = {'head': [], 'drive': [], 'exhaust': [], 'brake_lamp': []}
rad = math.radians
FW = lambda c: Vector((0, 1, 0))
BW = lambda c: Vector((0, -1, 0))
UP = lambda c: Vector((0, 0, 1))
# places in the picture `plate`: front plate, rear plate (u0, v0, u1, v1)
PL_F, PL_R = (0.0, 0.79, 1.0, 1.0), (0.0, 0.58, 1.0, 0.79)
# places in the picture `lplate`: the plate itself, then plain colours: back of the plate, tape
LP_FACE, LP_BACK, LP_TAPE = (0.0, 0.125, 0.875, 1.0), (0.9375, 0.80), (0.9375, 0.20)
C1, C2, C3 = (layout.explicit(layout.SW[k]) for k in (1, 2, 3))             # bare first, second and third colour
MESHUV = lambda c: (c.x * 40, c.z * 40)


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
        if me.name.startswith(('headglass', 'tailglass')):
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


def tape(b, pts, side, w, mat='lplate', uv=None, lift=0.0012, jag=0.0):
    """a strip of tape through (point, normal) pairs; side: direction across the strip. Its ends are torn, not cut"""
    side = Vector(side); P = []
    for i, (p, n) in enumerate(pts):
        n = Vector(n).normalized(); s = (side - n * side.dot(n)).normalized(); t = (Vector(pts[min(i + 1, len(pts) - 1)][0]) - Vector(pts[max(i - 1, 0)][0])).normalized(); e = (-1 if i == 0 else 1) if i in (0, len(pts) - 1) else 0
        P.append([Vector(p) + n * lift + s * w * (k / 4 - 0.5) + t * (e * jag * (0.0, 0.9, -0.3, 1.0, 0.2)[k]) for k in range(5)])
    n0 = [Vector(q[1]) for q in pts]; mid = [Vector(q[0]) for q in pts]
    b.grid(P, mat).orient_last(lambda c: n0[min(range(len(mid)), key=lambda i: (mid[i] - c).length_squared)])
    if uv: b.pal(uv)
    return b


# ------------------------------------------------------------------ lamps
def housing(b, me, split, near, far, mats, holes):
    """the inside of a lamp: the lens again, further back. split(c) > 0 is the coloured end next to the lens, the rest lies deep and has round holes for the lamps.
    near, far: how far behind the lens; mats: (deep part, coloured end)"""
    for want, off, mat in ((-1, far, mats[0]), (1, near, mats[1])):
        bm = bmesh.new(); bm.from_mesh(me); cn = bm.verts.layers.float_vector.get('cn'); cut_iso(bm, split, bm.faces[:]); bmesh.ops.delete(bm, geom=[f for f in bm.faces if split(f.calc_center_median()) * want < 0], context='FACES')
        for v in bm.verts: v.co -= Vector(v[cn]).normalized() * off           # move it back first, then cut: the lamps do not look along the normal of the skin
        for C, Z, r in holes if want < 0 else ():
            flat = lambda c, C=C, Z=Z: (c - C) - Z * (c - C).dot(Z); U = Vector((0, 0, 1)).cross(Z).normalized()
            near_ = lambda k: [f for f in bm.faces if (f.calc_center_median() - C).length < 0.09 and any(flat(q).length < k for q in [v.co for v in f.verts] + [f.calc_center_median()])]
            for A in (U, Z.cross(U)):                                         # first lines around and through every hole, else long faces would not notice it
                for k in (-1.12, -0.4, 0.4, 1.12): cut_iso(bm, lambda c, A=A, k=k: (c - C).dot(A) - k * r, near_(r * 2.2))
            cut_iso(bm, lambda c: flat(c).length - r, near_(r * 1.8)); bmesh.ops.delete(bm, geom=[f for f in near_(r * 1.8) if flat(f.calc_center_median()).length < r], context='FACES')
        n0 = len(bm.faces); bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(2.5), verts=bm.verts[:], edges=bm.edges[:]); bmesh.ops.triangulate(bm, faces=bm.faces[:]); print('housing', mat, n0, '->', len(bm.faces))          # it is nearly flat and lies in the dark: it needs none of the lines of the lens
        vs = {}; mi = b.mi(mat)
        for f in bm.faces:
            for v in f.verts:
                if v not in vs: vs[v] = b.bm.verts.new(v.co)
            q = [vs[v] for v in f.verts]
            if b.bm.faces.get(q): continue                                    # two slivers on the same three points
            nf = b.bm.faces.new(q); nf.material_index = mi; nf.smooth = True; nf[b.born] = 1; nf[b.fixed] = 1
        bm.free()


def lamp_axis(x, z, pt, lean=0.55):
    """middle of a round lamp behind the glass, and the way it looks: half with the glass, half straight ahead"""
    p, n = pt(x, z); n = n if n.y * (1 if pt is front_pt else -1) > 0 else -n; ahead = Vector((0, 1 if pt is front_pt else -1, 0)); return p, (n * lean + ahead * (1 - lean)).normalized()


EYES = ((0.655, 0.6375, 0.0305), (0.545, 0.6260, 0.0330), (0.438, 0.6125, 0.0285), (0.350, 0.6020, 0.0190))         # four round lamps in a row, like peas in a pod


def head_lamps(b):
    holes = []
    for sx in (-1, 1):
        for i, (x, z, r) in enumerate(EYES):
            p, Z = lamp_axis(sx * x, z, front_pt); C = p - Z * 0.0125; holes.append((C, Z, r)); M = T(C) @ align_z(Z)
            b.lathe([(r + 0.0010, -0.0150), (r + 0.0014, -0.0010), (r - 0.0002, 0.0012), (r - 0.0022, -0.0006)], M, 'metal_bright', segs=30).orient_last(lambda c, C=C, Z=Z: Z + (c - C) * (12 if (c - C).length > r else 0)); b.pal((0.0625, 0.125))
            k = r - 0.0020; b.lathe([(k, -0.0006), (k * 0.94, -0.0110), (k * 0.78, -0.0230), (k * 0.52, -0.0320), (k * 0.26, -0.0365), (0.0060, -0.0375)], M, 'lamp_reflector', segs=26).orient_last(lambda c, Z=Z: Z)
            if i < 3:
                b.lathe([(k * 0.52, -0.0305), (k * 0.30, -0.0350), (0.0065, -0.0365)], M, 'lamp_head', segs=24).orient_last(lambda c, Z=Z: Z)
                b.lathe([(0.0062, -0.0370), (0.0060, -0.0220), (0.0045, -0.0195), (0.0004, -0.0188)], M, 'lamp_head', segs=12)
            else: b.sphere(0.0065, M @ T(0, 0, -0.026), 'lamp_head', u=10, v=7)
            if i == 1: INFO['head'].append(C + Z * 0.012)
    me = body.KEEP.get('headglass')
    if me is not None: housing(b, me, lambda c: body.sF(c) - 0.800, 0.0110, 0.0300, ('trim', 'lamp_indicator'), holes)


ROUND = ((0.7050, 0.7720, 0.0410, 'lamp_brake'), (0.6300, 0.7360, 0.0190, 'lamp_reverse'))


def tail_lamps(b):
    holes = []
    for sx in (-1, 1):
        for x, z, r, mat in ROUND:
            p, Z = lamp_axis(sx * x, z, rear_pt, 0.75); C = p - Z * 0.0110; holes.append((C, Z, r)); M = T(C) @ align_z(Z)
            b.lathe([(r + 0.0008, -0.0140), (r + 0.0012, 0.0), (r - 0.0004, 0.0020), (r - 0.0030, 0.0002), (r - 0.0040, -0.0050)], M, 'lamp_reflector', segs=36).orient_last(lambda c, C=C, Z=Z: Z + (c - C) * (12 if (c - C).length > r else 0))
            k = r - 0.0038; prof = [(k * (1 - i / 6), -0.0052 + 0.0050 * math.sin(math.pi / 2 * i / 6) + (0.0011 if i % 2 else 0.0)) for i in range(6)] + [(0.0004, -0.0002)]; b.lathe(prof, M, mat, segs=32).orient_last(lambda c, Z=Z: Z)
            if mat == 'lamp_brake': INFO['brake_lamp'].append(C + Z * 0.012)
    me = body.KEEP.get('tailglass')
    if me is not None: housing(b, me, lambda c: body.sR(c) - 0.905, 0.0100, 0.0220, ('lamp_tail', 'lamp_indicator'), holes)


# ------------------------------------------------------------------ nose
def nose(bb):
    b = MB('lamps'); bf = MB('bumper_F'); head_lamps(b); tail_lamps(b); b.done(sharp=40); turn_lens_rims()
    bb.grid(skin_grid(np.linspace(-0.300, 0.300, 13), (0.560, 0.598, 0.640), 0.034, zc=0.598), 'underbody').orient_last(FW)          # dark behind the slot, one slim bar in it, the badge
    strake(bb, np.linspace(-0.256, 0.256, 17), 0.5975, [(0.0060, -0.0024), (0.0045, 0.0), (0.0060, 0.0024), (0.0260, 0.0040), (0.0260, -0.0040)], 'metal_bright')
    p, n = front_pt(0.0, 0.5980); M = T(p + Vector((0, 0.0040, 0))) @ align_z(n) @ RZ(math.pi); Zv = Vector(n).normalized(); Xv = Vector((-1, 0, 0)); Yv = Zv.cross(Xv).normalized(); M = Matrix((Xv, Yv, Zv)).transposed().to_4x4(); M.translation = p + Zv * 0.0036
    badge(bb, M, 0.0245, depth=0.0045); bb.box((0.050, 0.044, 0.020), M @ T(0, 0, -0.014), 'trim', bevel=0.003)
    # mouth: mesh, behind it a radiator, all dark
    bf.grid(skin_grid(np.linspace(-0.510, 0.510, 21), np.linspace(0.272, 0.456, 5), 0.036, zc=0.365), 'mesh', uvfn=MESHUV).orient_last(FW)
    p0, _ = front_pt(0, 0.365); y0 = p0.y - 0.105
    for k in range(12): bf.box((0.60, 0.028, 0.0060), T((0, y0, 0.283 + k * 0.0148)), 'metal_dark')
    bf.box((1.044, 0.010, 0.215), T((0, y0 - 0.020, 0.365)), 'underbody')
    for sx in (-1, 1): bf.box((0.010, 0.066, 0.180), T((sx * 0.520, p0.y - 0.124, 0.370)), 'underbody')
    # number plate on the bumper, over the mouth
    w, h = 0.440, 0.0920; p, _ = front_pt(0.0, 0.5000); M = FACE_F((0.0, p.y + 0.0042, 0.5000)); bf.box((w + 0.006, h + 0.006, 0.006), M @ T(0, 0, -0.0032), 'trim', bevel=0.0015); plate_quad(bf, M, w, h, PL_F, 0.0004)
    for x in (-0.20, 0.20): q, _ = front_pt(x, 0.500); bf.box((0.030, max(0.004, p.y - q.y + 0.002), 0.060), T((x, (p.y + q.y) / 2 - 0.001, 0.500)), 'trim')
    # lip along the lower edge, in the third colour, and a red towing eye
    hem(bf, lambda y: y > 1.700, [(-0.030, 0.0140), (0.0060, 0.0130), (0.0190, 0.0040), (0.0320, -0.0110), (0.0318, -0.0165), (0.0280, -0.0185), (-0.035, -0.0170)], lambda y: 0.35 + 0.65 * fl(sstep(1.700, 1.86, y)))
    q, _ = front_pt(-0.560, 0.250); bf.box((0.022, 0.090, 0.012), T((-0.560, q.y - 0.030, 0.236)), 'caliper', bevel=0.003); bf.tube([(-0.560, q.y + 0.022 + 0.026 * math.cos(t), 0.232 + 0.026 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 18)], 0.0062, 'caliper', segs=8, caps=False)
    bf.done(sharp=40)


def hem(b, where, prof, grow=lambda y: 1.0):
    """a folded strip along the lower edge of the body. prof: closed list of (outwards, height) from that edge; grow(y): how much of it stands out"""
    W = D.low_wall(np.zeros(len(D.C0))); idx = [i for i in range(len(W)) if where(fl(W[i][1]))]; run = max(np.split(np.array(idx), np.where(np.diff(idx) != 1)[0] + 1), key=len); front = fl(W[run[0]][0]) < 0.01 or fl(W[run[-1]][0]) < 0.01
    R = lambda i, sx: [(sx * (fl(W[i][0]) + fl(D.N0[i][0]) * (o if o < 0 else o * grow(fl(W[i][1])))), fl(W[i][1]) + fl(D.N0[i][1]) * (o if o < 0 else o * grow(fl(W[i][1]))), fl(W[i][2]) + dz) for o, dz in prof]
    if front:
        r = list(run) if fl(W[run[0]][0]) < 0.01 else list(run)[::-1]; loop_strip(b, [R(i, -1) for i in r[::-1]] + [R(i, 1) for i in r[1:]], 'paint'); solid(b).pal(C3)
    else:
        for sx in (-1, 1): loop_strip(b, [R(i, sx) for i in run], 'paint'); solid(b).pal(C3)


# ------------------------------------------------------------------ two slim lamps let into the mouth: a node of their own
def pods():
    b = MB('pods'); p0, _ = front_pt(0.300, 0.366); NODE_ORIGIN['pods'] = Vector((0, p0.y, 0.366)); HW, HH = 0.0820, 0.0400; N = 48
    for sx in (-1, 1):
        x = sx * 0.300; p, n = front_pt(x, 0.366); Z = (Vector(n) * 0.35 + Vector((0, 1, 0)) * 0.65).normalized(); X = Vector((-1, 0, 0)); X = (X - Z * X.dot(Z)).normalized(); M = Matrix((X, Z.cross(X), Z)).transposed().to_4x4(); M.translation = p - Z * 0.0040; C = M.translation.copy()
        at = lambda k, dw=0.0, z=0.0, f=1.0: M @ Vector((*[q * f for q in rr_at(2 * math.pi * k / N, HW + dw, HH + dw, HH + dw - 0.0005)], z)); ring = lambda dw, z, f=1.0: [at(k, dw, z, f) for k in range(N)]
        loop_strip(b, [ring(0.0060, -0.052), ring(0.0085, -0.004), ring(0.0070, 0.0030), ring(0.0020, 0.0036), ring(0.0, 0.0010), ring(0.0, -0.006)], 'trim', caps=False); b.orient_last(lambda c, C=C, Z=Z, M=M: Z + (c - C - Z * (c - C).dot(Z)) * (20 if rr_out(M, c, HW, HH) else -4))
        rows = [ring(-0.0004, -0.006, 1.0), ring(-0.0004, -0.018, 0.93), ring(-0.0004, -0.030, 0.78), ring(-0.0004, -0.038, 0.55), ring(-0.0004, -0.041, 0.30), ring(-0.0004, -0.042, 0.02)]; loop_strip(b, rows, 'lamp_reflector', caps=False); b.orient_last(lambda c, Z=Z: Z)
        for u in (-0.036, 0.036):                                             # two bright cores behind each glass
            Mu = M @ T(u, 0, 0); b.lathe([(0.0250, -0.0290), (0.0170, -0.0345), (0.0060, -0.0370)], Mu, 'lamp_drive', segs=22).orient_last(lambda c, Z=Z: Z); b.lathe([(0.0060, -0.0370), (0.0058, -0.0220), (0.0004, -0.0200)], Mu, 'lamp_drive', segs=10); b.lathe([(0.0300, -0.0235), (0.0290, -0.0215), (0.0276, -0.0235)], Mu, 'metal_bright', segs=24).orient_last(lambda c, Z=Z: Z)
        loop_strip(b, [ring(-0.0004, 0.0006 + 0.0042 * (1 - f ** 2.4), f) for f in (1.0, 0.92, 0.74, 0.48, 0.02)], 'lamp_glass', caps=False); b.orient_last(lambda c, Z=Z: Z); INFO['drive'].append(C + Z * 0.004)
        b.box((0.012, 0.060, 0.018), T((x, p.y - 0.060, 0.366 - HH - 0.012)), 'metal_dark')
    b.done(sharp=40)


def rr_out(M, c, hw, hh): q = M.inverted() @ c; e = max(abs(q.x) - (hw - hh), 0.0); return math.hypot(e, q.y) > hh + 0.0045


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


def rear_glass(x, up):
    """point on the tailgate glass, `up` metres above the deck at its foot (the glass itself begins at 0.028)"""
    return ray('gh', (x, -5, fl(D.T_low(x, fl(D.gb_rear(x)))) + up), (0, 1, 0))


def on(pt, x, z, lift, s=1.0):
    """a place on the nose or the tail: local z looks away from the car, x to the viewer's right, y up"""
    p, _ = pt(x, z); u, _ = pt(x, z + 0.02); d, _ = pt(x, z - 0.02); r, _ = pt(x + 0.02 * s, z); l, _ = pt(x - 0.02 * s, z)
    Y = (u - d).normalized(); X = (r - l).normalized(); Z = X.cross(Y).normalized(); Y = Z.cross(X); M = Matrix((X, Y, Z)).transposed().to_4x4(); M.translation = p + Z * lift; return M


def lplates():
    def strings(b, at, M):                                                  # two bits of clear tape along the top
        nz = M.to_3x3() @ Vector((0, 0, 1))
        for u in (-0.72, 0.72):
            q = [(M @ Vector((u * LS / 2, (LS / 2) * k, 0.0008 if k < 1.0 else -0.0014)), nz) for k in (0.82, 0.93, 1.0, 1.05, 1.16)]; tape(b, q, M.to_3x3() @ Vector((1, 0, 0)), 0.026, 'lplate', LP_TAPE, lift=0.0006, jag=0.002)
    M = on(front_pt, -0.365, 0.4720, 0.0040, -1.0) @ RZ(rad(1.5)); lplate('lplate_F', M, lambda u, v: -0.0022 * u * u, lambda b, at: strings(b, at, M))
    N = on(rear_pt, -0.415, 0.7450, 0.0026) @ RZ(rad(-1.5)); lplate('lplate_R', N, lambda u, v: 0.022 * max(0.0, (u - v - 0.95) / 1.05) ** 1.7, lambda b, at: strings(b, at, N))


# ------------------------------------------------------------------ bonnet and roof
def bonnet():
    bn = MB('bonnet'); S = lambda x, y: fl(D.T_low(x, y)); top = lambda c: (Vector(c), Vector((0, 0, 1)))
    for sx in (-1, 1):                                                        # vents: a dark opening under three folded blades, slanted like the folds of the bonnet
        y0, y1 = 1.275, 1.450; xa = lambda y: 0.150 - 0.10 * (y - y0); xb = lambda y: fl(D.SW_X(y)) - 0.075
        X = lambda f, y: sx * (xa(y) + (xb(y) - xa(y)) * f)
        bn.grid([[(X(f, y), y, S(X(f, y), y) + 0.0008) for f in np.linspace(0, 1, 7)] for y in np.linspace(y0, y1, 5)], 'underbody').orient_last(UP)
        for k in range(3):
            ya = y0 + 0.022 + 0.0545 * k; sec = [(0.042, 0.0010), (0.030, 0.0056), (0.012, 0.0112), (-0.006, 0.0128), (-0.007, 0.0112), (0.012, 0.0092), (0.032, 0.0010)]
            loop_strip(bn, [[(X(f, ya + dy), ya + dy, S(X(f, ya + dy), ya + dy) + h * (0.25 if f in (0.0, 1.0) else 1.0)) for dy, h in sec] for f in (0.0, 0.05, 0.25, 0.5, 0.75, 0.95, 1.0)], 'paint'); solid(bn).pal(C3)
        rim = [(X(0, y), y) for y in np.linspace(y0, y1, 6)] + [(X(f, y1), y1) for f in np.linspace(0, 1, 6)[1:]] + [(X(1, y), y) for y in np.linspace(y1, y0, 6)[1:]] + [(X(f, y0), y0) for f in np.linspace(1, 0, 6)[1:]]
        bn.tube([(x, y, S(x, y) + 0.0010) for x, y in rim], 1.0, 'trim', segs=5, squash=(0.0026, 0.0034), caps=False)
        x, y = sx * 0.445, 1.800; bn.lathe([(0.0210, -0.002), (0.0205, 0.0018), (0.0150, 0.0030), (0.0060, 0.0032), (0.0058, 0.0080), (0.0004, 0.0085)], T((x, y, S(x, y))) @ align_z((0, 0.30, 1)), 'metal_bright', segs=22)               # quick pins
        bn.box((0.016, 0.0030, 0.0070), T((x, y + 0.002, S(x, y) + 0.0075)) @ RZ(0.6 * sx), 'metal_bright', bevel=0.001)
        x = sx * 0.230; y = fl(D.gb_front(x)) + 0.085; bn.box((0.022, 0.014, 0.007), T((x, y, S(x, y) + 0.003)), 'trim', bevel=0.003)
    bn.done(sharp=40)


def vent():
    """flat scoop on the roof, open to the front: a node of its own"""
    b = MB('vent'); S = lambda x, y: fl(D.T_roof(x, y)); yf, yr, w, h = 0.060, -0.235, 0.128, 0.036; NODE_ORIGIN['vent'] = Vector((0, yf, S(0, yf)))
    top = lambda c: (Vector(c), Vector((0, 0, 1))); lift = 0.0008
    st = [(yf + 0.012, 0.92, 1.0), (yf, 1.0, 1.0), (yf - 0.05, 1.0, 1.04), (yf - 0.15, 1.0, 0.84), (yr + 0.03, 0.96, 0.22), (yr, 0.94, 0.0)]
    prof = lambda y, kx, kh: [(sx * w * kx * a, y, S(w * a, y) + lift + h * kh * c) for sx, a, c in ((-1, 1.10, 0.0), (-1, 1.05, 0.30), (-1, 0.99, 0.82), (-1, 0.94, 0.97), (-1, 0.86, 1.0), (-1, 0.4, 1.03), (1, 0.0, 1.04), (1, 0.4, 1.03), (1, 0.86, 1.0), (1, 0.94, 0.97), (1, 0.99, 0.82), (1, 1.05, 0.30), (1, 1.10, 0.0))]
    P = [prof(*q) for q in st]; b.grid(P[1:], 'paint').orient_last(lambda c: Vector((c.x * 0.3, 0, 0.05))).anchor_last(top)
    inner = lambda y, k: [(x * 0.965, y, z - 0.0045 * (1 if i not in (0, 12) else 0)) for i, (x, _, z) in enumerate(prof(y, 1.0, k))]
    b.grid([P[1], inner(yf - 0.001, 1.0)], 'paint').orient_last(FW).anchor_last(top); b.grid([inner(yf - 0.001, 1.0), inner(yf - 0.10, 1.0)], 'underbody').orient_last(lambda c: Vector((-c.x, 0, -0.1)))
    back = inner(yf - 0.055, 1.0); b.grid([back, [(x, y, S(x, y) + 0.001) for x, y, _ in back]], 'mesh', uvfn=MESHUV).orient_last(FW); back = inner(yf - 0.10, 1.0); b.grid([back, [(x, y, S(x, y) + 0.001) for x, y, _ in back]], 'underbody').orient_last(FW)
    b.grid([[(x, yy, S(x, yy) + 0.0012) for x, _, _ in back] for yy in (yf + 0.004, yf - 0.10)], 'underbody').orient_last(UP); b.done(sharp=40)


def roof(bb):
    S = lambda x, y: fl(D.T_roof(x, y))
    for sx in (-1, 1):                                                        # one slim black strip each side, let into the roof
        pts = []
        for y in np.linspace(0.200, -1.440, 18): x = sx * (fl(D.roof_side(y)) - 0.052); pts.append((x, y, S(x, y) + 0.0006))
        bb.tube(pts, 1.0, 'trim', segs=6, squash=(0.0022, 0.0062))
    y = -1.420; z = S(0, y); bb.lathe([(0.0190, -0.001), (0.0185, 0.0050), (0.0120, 0.0130), (0.0060, 0.0190)], T((0, y, z)) @ RX(0.10), 'trim', segs=18)
    bb.tube([(0, y, z + 0.014), (0, y - 0.075, z + 0.130), (0, y - 0.150, z + 0.235)], 0.0024, 'trim', segs=6); bb.sphere(0.0040, T((0, y - 0.150, z + 0.236)), 'trim', u=8, v=6)


def side_bits(bb):
    hem(bb, lambda y: -0.925 < y < 0.925, [(0.0, 0.0620), (0.0250, 0.0600), (0.0330, 0.0520), (0.0380, 0.0220), (0.0350, -0.0040), (0.0240, -0.0100), (-0.020, -0.0080)], lambda y: 0.72 + 0.28 * fl(sstep(0.925, 0.80, abs(y))))
    for sx in (-1, 1):
        p, n = side_pt(sx, 0.905, 0.735); M = T(p) @ align_z(n); bb.sphere(1.0, T(p + n * 0.0008), 'lamp_indicator', u=16, v=8, scale=(0.0060, 0.0210, 0.0110))               # repeater
    # fuel flap: a small cup to pull it open by
    y, z, h = D.FLAP; p, n = side_pt(1, y - h * 0.62, z); bb.sphere(1.0, T(p + n * 0.0002), 'trim', u=14, v=8, scale=(0.0022, 0.0100, 0.0150))
    for tag, sx in (('FL', -1), ('FR', 1)):
        b = MB('door_' + tag); yh, zh = -0.275, fl(D.z_c(-0.275)) + 0.046; p, n = side_pt(sx, yh, zh)
        zx = Vector(n).normalized(); yx = Vector((0, 1, 0)); yx = (yx - zx * yx.dot(zx)).normalized(); xx = yx.cross(zx); M = T(p) @ Matrix((xx, yx, zx)).transposed().to_4x4()
        b.sphere(1.0, M @ T(0, 0.004, -0.0016), 'trim', u=22, v=10, scale=(0.0235, 0.0640, 0.0034))
        pts = [M @ Vector((0.0, yy, zz)) for yy, zz in ((-0.058, 0.0010), (-0.050, 0.0085), (-0.020, 0.0125), (0.024, 0.0125), (0.056, 0.0085), (0.064, 0.0010))]; anchor = (p, Vector(n)); b.tube(pts, 1.0, 'paint', segs=10, squash=(0.0115, 0.0050)); b.anchor_last(lambda c, a=anchor: a)
        b.cyl(0.0075, 0.0075, 0.0030, M @ T(0, -0.082, 0.0008), 'metal_bright', segs=14); b.box((0.0020, 0.0080, 0.0006), M @ T(0, -0.082, 0.0025), 'trim')
        belt = lambda y: (sx * (fl(D.gb_side(y)) + 0.005), y, fl(D.T_low(fl(D.gb_side(y)) + 0.004, y)) + 0.0030)
        b.tube([belt(y) for y in np.linspace(0.760, YD1_ + 0.006, 18)], 1.0, 'trim', segs=6, squash=(0.0050, 0.0075)); b.done(sharp=45)
        bb.tube([belt(y) for y in np.linspace(YD1_ - 0.006, -1.300, 14)], 1.0, 'trim', segs=6, squash=(0.0050, 0.0070))


YD1_ = D.YD1


# ------------------------------------------------------------------ tail
LETTERS = dict(C=(0.74, [[(0.530 + 0.460 * math.cos(math.radians(t)), 0.5 + 0.455 * math.sin(math.radians(t))) for t in np.linspace(44, 316, 17)]]), I=(0.20, [[(0.5, 0.0), (0.5, 1.0)]]), T=(0.70, [[(0.0, 0.92), (1.0, 0.92)], [(0.5, 0.92), (0.5, 0.0)]]),
               Z=(0.68, [[(0.04, 0.92), (0.93, 0.92), (0.07, 0.08), (0.96, 0.08)]]), E=(0.62, [[(0.98, 0.92), (0.10, 0.92), (0.10, 0.08), (0.98, 0.08)], [(0.10, 0.51), (0.86, 0.51)]]), N=(0.74, [[(0.10, 0.0), (0.10, 1.0)], [(0.90, 0.0), (0.90, 1.0)], 'slant']))


def stroke(b, P, w, z0, z1, M, uv):
    """a flat bar of even width along a polyline, mitred at the corners, standing up from the surface"""
    n = len(P); L, R = [], []
    for i in range(n):
        a = Vector(P[i]) - Vector(P[i - 1]) if i else None; c = Vector(P[i + 1]) - Vector(P[i]) if i < n - 1 else None; a = a.normalized() if a else c.normalized(); c = c.normalized() if c else a
        na, nc = Vector((-a.y, a.x)), Vector((-c.y, c.x)); m = na + nc; m = m.normalized() if m.length > 1e-6 else na; k = min(1.7, 1 / max(0.3, m.dot(na))); p = Vector(P[i]); L.append(p + m * w / 2 * k); R.append(p - m * w / 2 * k)
    at = lambda q, z: M @ Vector((q.x, q.y, z)); loop_strip(b, [[at(L[i], z0), at(L[i], z1), at(R[i], z1), at(R[i], z0)] for i in range(n)], 'paint'); solid(b).pal(uv)


def word(b, text, place, x, z, h, gap, w, uv, depth=0.0028):
    """letters made of bars. place(x, z): matrix on the skin; x, z: left end and foot"""
    total = 0.0
    for ch in text:
        W = LETTERS[ch][0] * h; M = place(x + W / 2, z + h / 2)
        for P in LETTERS[ch][1]:
            if P == 'slant':                                                  # the slanting bar of the N: cut level at both ends
                l = -0.40 * W - w / 2; k = w * math.hypot(1, W / h) * 0.94; q = [(l, h / 2), (l + k, h / 2), (-l, -h / 2), (-l - k, -h / 2)]; at = lambda p, d: M @ Vector((p[0], p[1], d))
                loop_strip(b, [[at(q[0], -0.0015), at(q[0], depth), at(q[1], depth), at(q[1], -0.0015)], [at(q[3], -0.0015), at(q[3], depth), at(q[2], depth), at(q[2], -0.0015)]], 'paint'); solid(b).pal(uv); continue
            stroke(b, [((a - 0.5) * W, (c - 0.5) * h) for a, c in P], w, -0.0015, depth, M, uv)
        x += W + gap; total += W + gap
    return total - gap


def tail():
    bt = MB('bootlid'); place = lambda x, z: on(rear_pt, x, z, 0.0)
    h, gap, wid = 0.0560, 0.0170, 0.0108; total = sum(LETTERS[c][0] * h + gap for c in 'CITIZEN') - gap; word(bt, 'CITIZEN', place, 0.535 - total, 0.8560, h, gap, wid, C2)          # red letters at the right, under the window
    badge(bt, on(rear_pt, 0.0, 0.8780, 0.0010), 0.0260, depth=0.0040)
    w, h = 0.520, 0.1080; M = on(rear_pt, 0.0, 0.7180, 0.0060); bt.box((w + 0.008, h + 0.008, 0.012), M @ T(0, 0, -0.0066), 'trim', bevel=0.002); plate_quad(bt, M, w, h, PL_R, 0.0004)
    M = on(rear_pt, 0.0, 0.7960, 0.0); bt.box((0.300, 0.020, 0.030), M @ T(0, 0, 0.008), 'trim', bevel=0.006)                                                            # grip with the plate lamps under it
    for x in (-0.090, 0.090): bt.box((0.042, 0.004, 0.014), M @ T(x, -0.0105, 0.013), 'lamp_glass')
    # high brake lamp behind the glass, along its upper edge
    P = []
    for x in np.linspace(-0.130, 0.130, 9):
        yb = fl(D.gr_rear(x)); zt = fl(D.T_roof(x, yb)) - 0.082; q, n = ray('gh', (x, -5, zt), (0, 1, 0)); P.append([q + Vector((0, 0.012, d)) for d in (-0.008, 0.008)])
    bt.grid(P, 'lamp_brake').orient_last(BW)
    # wiper of the rear window, at rest
    q, n = rear_glass(0.0, 0.052); bt.lathe([(0.0170, -0.004), (0.0165, 0.010), (0.0110, 0.017), (0.0004, 0.018)], T(q) @ align_z(n), 'trim', segs=16); arm = [(lambda r: r[0] + r[1] * up)(rear_glass(x, 0.052 + dz)) for x, dz, up in ((0.0, 0.0, 0.016), (0.10, 0.004, 0.016), (0.20, 0.010, 0.012))]; bt.tube(arm, 1.0, 'trim', segs=6, squash=(0.0050, 0.0036))
    bt.tube([(lambda r: r[0] + r[1] * 0.0060)(rear_glass(x, 0.056 + 0.012 * (x - 0.02) / 0.36)) for x in np.linspace(0.02, 0.380, 9)], 1.0, 'trim', segs=6, squash=(0.0060, 0.0036)); bt.done(sharp=40)
    # lower edge of the rear bumper: an insert in the third colour with four fins; exhaust
    br = MB('bumper_R'); xs = np.linspace(-0.392, 0.392, 21); sh = lambda x: 0.006 * abs(x / 0.392) ** 3
    P = [[(lambda q: (x * k, q.y - o, z))(rear_pt(x * k, z)[0]) for x in xs] for z, o, k in ((0.3560, -0.0010, 1.0), (0.3545, 0.0050, 0.997), (0.3300, 0.0070, 0.985), (0.2900, 0.0090, 0.965), (0.2700, 0.0080, 0.955), (0.2680, -0.0020, 0.955))]
    br.grid(P, 'paint').orient_last(lambda c: Vector((0, -1, 0.2 if c.z > 0.35 else 0))).pal(C3)
    for x in (-0.27, -0.09, 0.09, 0.27): q, _ = rear_pt(x, 0.305); br.box((0.0070, 0.050, 0.066), T((x, q.y - 0.014, 0.303)) @ RX(-0.10), 'paint', bevel=0.0022); br.pal(C3)
    for sx in (-1, 1):                                                        # reflectors low in the corners
        for x in (0.640,): M = on(rear_pt, sx * x, 0.4150, 0.0010); br.box((0.105, 0.024, 0.005), M, 'lamp_tail', bevel=0.0022)
    br.done(sharp=40); INFO['exhaust'].append(Vector(D.PIPE))


# ------------------------------------------------------------------ wing on two short feet: a node of its own
def foil(xs, chord, zc, yl, aoa, th=0.13, camber=-0.035, N=9):
    up, lo, pts = [], [], []
    for i in range(N + 1):
        s = 0.5 * (1 - math.cos(math.pi * i / N)); yt = 5 * th * (0.2969 * math.sqrt(s) - 0.126 * s - 0.3516 * s ** 2 + 0.2843 * s ** 3 - 0.1036 * s ** 4); cam = camber * 4 * s * (1 - s); up.append((s, cam + yt)); lo.append((s, cam - yt))
    ca, sa = math.cos(aoa), math.sin(aoa)
    for s, t in up + lo[::-1][1:-1]: pts.append((xs, yl - (s * ca - t * sa) * chord, zc + (s * sa + t * ca) * chord))
    return pts


def wing():
    b = MB('wing'); zr = fl(D.T_roof(0, -1.50)); org = Vector((0, -1.560, zr)); NODE_ORIGIN['wing'] = org; HS = 0.500; A = rad(7); CH = 0.168
    yl = lambda x: -1.588 + 0.036 * abs(x / HS) ** 2.2; zl = lambda x: zr + 0.042 - 0.022 * abs(x / HS) ** 2.4; X = np.linspace(-HS, HS, 21)
    loop_strip(b, [foil(x, CH, zl(x), yl(x), A) for x in X], 'paint'); solid(b)
    b.bm.normal_update()
    for f in b.last:                                                          # upper side: a chart of its own, to be read from behind
        up = f.normal.z > 0.3 or f.calc_center_median().z > zl(f.calc_center_median().x) + 0.004
        for lp in f.loops: c = lp.vert.co; lp[b.uv].uv = layout.explicit(layout.uv_wing(max(-0.6, min(0.6, c.x)), 0.200 - (yl(c.x) - c.y))) if up else C1
    lipz = lambda x: zl(x) + CH * math.sin(A); lipy = lambda x: yl(x) - CH * math.cos(A)
    loop_strip(b, [[(x, lipy(x) + dy, lipz(x) + dz) for dy, dz in ((0.006, -0.004), (-0.0030, -0.004), (-0.0045, 0.0100), (-0.0010, 0.0105))] for x in X], 'paint'); solid(b).pal(C3)
    for sx in (-1, 1):                                                        # end plates in the second colour
        x = sx * (HS + 0.0035); y0, z0 = yl(HS), zl(HS); o = [(0.022, -0.012), (0.018, 0.010), (-0.040, 0.030), (-0.120, 0.048), (-0.176, 0.056), (-0.190, 0.046), (-0.188, 0.004), (-0.160, -0.020), (-0.060, -0.030), (0.004, -0.028)]
        loop_strip(b, [[(x + sx * t, y0 + dy * k, z0 + 0.008 + (dz - 0.008) * k) for dy, dz in o] for t, k in ((-0.0035, 0.985), (-0.0022, 1.0), (0.0022, 1.0), (0.0035, 0.985))], 'paint'); solid(b).pal(C2)
    for x in (-0.300, 0.300):
        S = lambda y: top_pt(x, y, 'gh')[0].z; ys = (-1.555, -1.590, -1.630, -1.662); foot = [(y, S(y) - 0.003) for y in ys]
        prof = foot + [(-1.690, zl(x) + 0.002), (-1.672, zl(x) + 0.012), (-1.625, zl(x) + 0.004)]; loop_strip(b, [[(x + t, y, z) for y, z in prof] for t in (-0.0075, 0.0075)], 'paint'); solid(b).pal(C3)
    b.done(sharp=35)


# ------------------------------------------------------------------ mirrors, wipers, flaps
def mirrors():
    for tag, sx in (('L', -1), ('R', 1)):
        b = MB('mirror_' + tag); y0 = 0.700; p, n = side_pt(sx, y0, fl(D.z_sh(y0)) + 0.044, 'gh'); root = p.copy(); NODE_ORIGIN['mirror_' + tag] = root
        o = [(0.074, -0.034), (0.010, 0.052), (-0.030, 0.056), (-0.066, 0.040), (-0.072, -0.034)]; q = [side_pt(sx, y0 + dy, root.z + dz, 'gh') for dy, dz in o]                      # triangular foot in the corner of the window
        loop_strip(b, [[a + m * h for a, m in q] for h in (-0.004, 0.0060)], 'trim'); solid(b)
        W, Hh, r = 0.190, 0.112, 0.046; H = Vector((root.x + sx * 0.150, y0 + 0.030, root.z + 0.020)); M = T(H) @ RZ(-sx * 0.10) @ RY(sx * 0.05)
        b.tube([root + Vector((0, 0.004, -0.012)), root + Vector((sx * 0.040, 0.014, -0.016)), H + Vector((-sx * W * 0.36, 0.006, -0.020))], 1.0, 'paint', segs=12, squash=(0.0110, 0.0260)); b.pal(C3)
        egg = lambda x, z: (x, z + 0.10 * z * (1 if sx * x > 0 else -1) * -1)                                                                                                  # taller towards the car, slimmer outside
        o = [egg(*p_) for p_ in rrect(W, Hh, r, 7)]; R = lambda k, y, dz=0.0: [M @ Vector((x * k, y, z * k + dz)) for x, z in o]; cc = Vector(H)
        shell = [(1.0, -0.030), (1.006, -0.006), (0.985, 0.016), (0.925, 0.036), (0.815, 0.052), (0.640, 0.064), (0.400, 0.071), (0.130, 0.074)]
        loop_strip(b, [R(*s) for s in shell], 'paint', caps=False); b.orient_last(lambda c: c - cc + Vector((0, 0.02, 0))).pal(C3); b.quad(R(*shell[-1]), 'paint'); b.orient_last(FW).pal(C3)
        ym = shell[0][1]; loop_strip(b, [R(1.0, ym), R(0.975, ym - 0.0025), R(0.945, ym - 0.0020), R(0.935, ym + 0.004)], 'trim', caps=False); b.orient_last(BW); b.quad(R(0.940, ym + 0.0035), 'mirror'); b.orient_last(BW)
        b.done(sharp=40)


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
    """clear plastic with a red edge"""
    W, H, t = 0.206, 0.248, 0.004; nk, ni = 6, 4
    for tag, (sx, sy) in WHEELS.items():
        b = MB('flap_' + tag); y = sy * YW - 0.392; top = Vector((sx * 0.734, y, 0.352)); NODE_ORIGIN['flap_' + tag] = top; wav = 0.008 if tag in ('FL', 'RR') else 0.003
        pt = lambda u, s_, off: (top.x + u * W / 2, y - 0.022 * s_ - 0.030 * s_ * s_ + wav * u * s_ * s_ + 0.007 * (1 - u * u) * s_ + off, top.z - H * s_)
        us = [-1 + 2 * i / ni for i in range(ni + 1)]; ss = [k / nk for k in range(nk + 1)]
        b.grid([[pt(u, s_, 0.0) for u in us] for s_ in ss], 'glass').orient_last(BW)
        edge = [(-1, s_) for s_ in ss] + [(u, 1.0) for u in us[1:]] + [(1, s_) for s_ in ss[::-1][1:]]; mid = [(u * (1 - 0.110), s_ if s_ < 0.999 else 1 - 0.190) for u, s_ in edge]
        for off, way in ((t / 2, FW), (-t / 2, BW)): b.grid([[pt(u, s_, off) for u, s_ in edge], [pt(u, min(s_, 1 - 0.190), off) for u, s_ in mid]], 'paint').orient_last(way).pal(C2)
        b.grid([[pt(u, s_, t / 2) for u, s_ in edge], [pt(u, s_, -t / 2) for u, s_ in edge]], 'paint').orient_last(lambda c: Vector((c.x - top.x, 0, c.z - top.z + 0.05))).pal(C2)
        b.box((W, 0.012, 0.022), T(top + Vector((0, 0.002, 0.0))), 'metal_dark')
        for u in (-0.6, 0.0, 0.6): b.cyl(0.0060, 0.0060, 0.004, T(top + Vector((u * W / 2, -0.006, 0))) @ Z2Y, 'metal_bright', segs=6)
        b.done(sharp=45)


# ------------------------------------------------------------------ underneath
def underneath():
    b = MB('underbody')
    for tag, (sx, sy) in WHEELS.items():
        c = Vector((sx * XW, sy * YW, ZW)); top = Vector((sx * (0.500 if sy > 0 else 0.540), sy * YW - 0.02 * sy, 0.72 if sy > 0 else 0.70)); bot = c + Vector((-sx * (0.222 if sy > 0 else 0.200), 0, 0.07)); ax = (top - bot).normalized()
        b.tube([bot, bot + ax * 0.22], 0.027, 'metal_bright', segs=14); b.tube([bot + ax * 0.22, top], 0.011, 'metal_dark', segs=8); Ma = T(bot + ax * 0.17) @ align_z(ax)
        b.tube([Ma @ Vector((0.054 * math.cos(t), 0.054 * math.sin(t), 0.20 * t / (2 * math.pi * 6))) for t in np.linspace(0, 2 * math.pi * 6, 50)], 0.0064, 'caliper', segs=4)
        b.cyl(0.062, 0.062, 0.010, T(bot + ax * 0.165) @ align_z(ax), 'metal_dark', segs=18); hub = c + Vector((-sx * 0.085, 0, -0.100))
        for dy in (-0.15, 0.13): b.tube([hub, Vector((sx * 0.28, sy * YW + dy, 0.226))], 0.014, 'metal_dark', segs=8)
        if sy > 0: b.tube([c + Vector((-sx * 0.06, 0, 0)), Vector((sx * 0.17, sy * YW, ZW + 0.01))], 0.015, 'metal_dark', segs=10); b.tube([c + Vector((-sx * 0.085, -0.11, 0.0)), Vector((sx * 0.22, YW - 0.13, ZW))], 0.009, 'metal_bright', segs=6)
        R = D.RA + 0.016; P = []; xo = 0.80; xi = 0.415 if sy > 0 else 0.500                                     # inner arch: over the tyre and a wall behind it
        for a in np.linspace(rad(-13), rad(193), 38):
            yy = sy * YW + R * math.cos(a); zz = D.ZA + R * math.sin(a); sp, _ = side_pt(sx, yy, max(zz, 0.245))
            if sp is not None: xo = abs(sp.x) - 0.012
            P.append([(sx * xx, yy, zz) for xx in (xi, 0.62, min(0.78, xo - 0.03), xo)])
        b.grid(P, 'underbody').orient_last(lambda q, c=c: Vector((0, c.y - q.y, c.z - q.z)))
        b.grid([[(sx * xi, sy * YW + yy, zz) for yy in (-R, 0, R)] for zz in (0.20, 0.47, D.ZA + R)], 'underbody').orient_last(lambda q, sx=sx: Vector((sx, 0, 0)))
    dn = lambda q: Vector((0, 0, -1)); b.box((0.40, 0.28, 0.20), T((0.06, 1.34, 0.36)), 'metal_dark', bevel=0.03)
    b.grid([[(xx, yy, 0.214) for xx in (-0.755, 0, 0.755)] for yy in (-0.925, 0.0, 0.925)], 'underbody').orient_last(dn)
    b.grid([[(xx, yy, 0.218) for xx in (-0.50, 0, 0.50)] for yy in (-1.690, -0.925)], 'underbody').orient_last(dn); b.grid([[(xx, yy, 0.218 + 0.050 * fl(sstep(-1.69, -1.93, yy))) for xx in (-0.66, 0, 0.66)] for yy in (-1.950, -1.860, -1.780, -1.690)], 'underbody').orient_last(dn)
    b.grid([[(xx, yy, 0.212) for xx in (-0.60, 0, 0.60)] for yy in (1.690, 1.960)], 'underbody').orient_last(dn)
    xs = (-0.360, -0.20, 0.0, 0.20, 0.360); prof = [(0.900, 0.200), (1.05, 0.184), (1.45, 0.180), (1.72, 0.186), (1.90, 0.197), (1.990, 0.206)]                                       # sump guard
    b.grid([[(x, y - 0.030 * abs(x / 0.36) ** 3 * (1 if y > 1.8 else 0), z) for x in xs] for y, z in prof], 'metal_bright', uvfn=lambda c: (c.x * 1.1 + 0.5, 0.37 + c.y * 0.05)).orient_last(dn)
    for x in (-0.31, 0.31):
        for y in (1.02, 1.62): b.cyl(0.010, 0.010, 0.006, T((x, y, 0.181)), 'metal_dark', segs=6)
    ex, ey, ez = D.PIPE; R = D.PIPE_R; b.tube([(-0.14, 0.7, 0.202), (-0.15, -0.6, 0.200), (0.10, -1.05, 0.226), (0.30, -1.45, 0.236), (0.400, -1.66, 0.240)], 0.024, 'metal_dark', segs=12)
    b.tube([(0.440, -1.640, 0.250), (0.462, -1.940, 0.246)], 0.078, 'metal_bright', segs=20, squash=(0.80, 1.10)); b.pal((0.4375, 0.125)); b.tube([(-0.14, 0.15, 0.206), (-0.15, -0.36, 0.206)], 0.054, 'metal_dark', segs=16, squash=(0.60, 1.30))
    Mt = T((ex, ey, ez)) @ RX(math.pi / 2); b.lathe([(R - 0.006, -0.16), (R, -0.150), (R, -0.004), (R - 0.0012, 0.0), (R - 0.0040, 0.0006), (R - 0.0052, -0.0020)], Mt, 'metal_bright', segs=36); b.lathe([(R - 0.0052, -0.0020), (R - 0.0054, -0.120), (0.001, -0.121)], Mt, 'underbody', segs=30)
    b.done(sharp=40)


def build_all():
    for tag in WHEELS: wheel(tag)
    underneath(); bb = MB('body'); nose(bb); roof(bb); side_bits(bb); bb.done(sharp=40); pods(); lplates(); bonnet(); vent(); tail(); wing(); mirrors(); wiper('R', 0.420, -0.03, 0.500); wiper('L', -0.130, -0.585, 0.480); flaps()

