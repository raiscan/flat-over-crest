"""The driver's place of the Saetta Dorata: open carbon, black leather and Alcantara with gold thread, hexagon instruments.
Built with the furniture of art/cockpit/kit.py; pictures and their places: cabin_tex.py. interior.py holds floor, seats, cage behind the crew, crew."""
import bpy, bmesh, math, sys, os
import numpy as np
from mathutils import Vector, Matrix
import design as D
import body
from builder import MB, RX, RY, RZ, T, align_z, Z2X, Z2Y
from common import cut_iso, sstep, get_mat
from parts import top, badge
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'cockpit'))
import kit
from cabin_tex import CARB, HIDE, ALC, GLOVE, IP, GUN, GOLDB, BRUSH, MP, DP, FACE, F_TACH, F_SPEED, F_INFO, F_TRIP, F_START, F_LABELS, F_PLAQUE
kit.LEATHER = HIDE; kit.SUEDE = ALC; kit.IP = IP; kit.MP = MP; kit.DP = DP
from kit import frame, facing, smooth, tubeuv, stitch, plate, rounded, slab, disc, needle, trace_edge, bead, screw, toggle, glove

fl = float; TAU = 2 * math.pi; rad = math.radians
UC, UL, UA = .256, .30, .42                                # metres that one picture width covers: carbon, leather, Alcantara
DRV_X = .36
EYE = Vector((DRV_X, .045, .968))                          # cockpit camera, Blender axes (game: eye .36 .918 -.045, the camera adds .05)
HUB = Vector((DRV_X, .500, .712)); TILT = 22
COL = Vector((0, -math.cos(rad(TILT)), math.sin(rad(TILT))))           # column axis, towards the driver
WHEEL = frame(Vector((1, 0, 0)), Vector((0, math.sin(rad(TILT)), math.cos(rad(TILT)))), COL, HUB)
RIM, RT = .1690, .0145


class KB(MB):
    """the builder with the extras the kit needs: faces told which way to look, islands turned towards the cabin"""
    def __init__(s, node, rule=None):
        super().__init__(node); s.fixed = s.bm.faces.layers.int.new('fixed'); s.rule = rule

    def orient_last(s, fn):
        for f in s.last:
            f.normal_update()
            if f.normal.dot(fn(f.calc_center_median())) < 0: f.normal_flip()
            f[s.fixed] = 1
        return s

    def done(s, sharp=40.0, node=None):
        bm = s.bm; seen = set()
        for f0 in list(bm.faces):
            if f0 in seen: continue
            isl = [f0]; seen.add(f0)
            for f in isl:
                for e in f.edges:
                    for g in e.link_faces:
                        if g not in seen: seen.add(g); isl.append(g)
            if any(f[s.fixed] for f in isl): continue
            if all(len(e.link_faces) == 2 for f in isl for e in f.edges): bmesh.ops.recalc_face_normals(bm, faces=isl); continue
            if s.rule is None: continue
            t = 0.0
            for f in isl: f.normal_update(); t += f.normal.dot(s.rule(f.calc_center_median()).normalized()) * f.calc_area()
            if t < 0:
                for f in isl: f.normal_flip()
        return super().done(sharp, node)


def panel(b, P, rect=HIDE, ulen=UL, want=None, mat='interior', u0=0.0, tile=None):
    """rows of points as a trimmed surface. The picture keeps its true size: where its strip ends, the next one begins (carbon) or it is folded back (hides)."""
    P = [[Vector(p) for p in r] for r in P]; n, m = len(P), len(P[0]); H = (rect[3] - rect[1]) * ulen; tile = rect is CARB if tile is None else tile
    dist = lambda a, c: (a - c).length
    cv = [0.0]
    for i in range(1, n): cv.append(cv[-1] + fl(np.mean([dist(P[i][j], P[i - 1][j]) for j in range(0, m, max(1, m // 6))])))
    cu = [0.0]
    for j in range(1, m): cu.append(cu[-1] + fl(np.mean([dist(P[i][j], P[i][j - 1]) for i in range(0, n, max(1, n // 4))])))
    rows, vs = [P[0]], [0.0]
    for i in range(1, n):
        k = math.floor(vs[-1] / H + 1e-6) + 1
        while k * H < cv[i] - 1e-6:
            t = (k * H - cv[i - 1]) / max(cv[i] - cv[i - 1], 1e-9); rows.append([a.lerp(c, t) for a, c in zip(P[i - 1], P[i])]); vs.append(k * H); k += 1
        rows.append(P[i]); vs.append(cv[i])
    def fn():
        V = [[b.bm.verts.new(p) for p in r] for r in rows]
        for i in range(len(rows) - 1):
            k = math.floor((vs[i] + vs[i + 1]) / 2 / H); loc = [min(H, max(0, vs[q] - k * H)) for q in (i, i + 1)]
            if not tile and k % 2: loc = [H - q for q in loc]
            for j in range(m - 1):
                f = b.bm.faces.new([V[i][j], V[i][j + 1], V[i + 1][j + 1], V[i + 1][j]])
                for lp, (a, c) in zip(f.loops, ((0, j), (0, j + 1), (1, j + 1), (1, j))): lp[b.uv].uv = (u0 + cu[c] / ulen, rect[3] - loc[a] / ulen)
    b._run(fn, mat)
    if want is not None: b.orient_last(want if callable(want) else (lambda c, w=Vector(want): w))
    return b


def wrap_last(b, rect, ulen, iu, iv):
    """lay a picture over the last primitive by position (axes iu, iv), strip by strip, folded"""
    H = (rect[3] - rect[1]) * ulen
    for f in b.last:
        k = math.floor(f.calc_center_median()[iv] / H)
        for lp in f.loops:
            c = lp.vert.co; q = min(H, max(0, c[iv] - k * H)); q = H - q if k % 2 else q; lp[b.uv].uv = (c[iu] / ulen, rect[1] + q / ulen)
    return b


def rhex(r, soft=.18, turn=90.0, n=3, sx=1.0, sy=1.0):
    """hexagon with rounded corners; r: outer radius of the sharp one, soft: corner radius as a share of r"""
    out = []; q = soft * r; c = r - q / math.cos(rad(30))
    for k in range(6):
        a = turn + 60 * k
        for i in range(n + 1): e = rad(a - 30 + 60 * i / n); out.append((sx * (c * math.cos(rad(a)) + q * math.cos(e)), sy * (c * math.sin(rad(a)) + q * math.sin(e))))
    return out


def hexring(b, M, prof, mat, uv, soft=.18, turn=90.0, sx=1.0, sy=1.0, cap=False):
    """a turned profile, but six-sided: prof = [(outer radius, height)]"""
    R = [[M @ Vector((x, y, z)) for x, y in rhex(r, soft, turn, 3, sx, sy)] for r, z in prof]
    def fn():
        V = [[b.bm.verts.new(p) for p in r] for r in R]; m = len(V[0])
        for a, c in zip(V, V[1:]):
            for k in range(m): b.bm.faces.new([a[k], a[(k + 1) % m], c[(k + 1) % m], c[k]])
        if cap: b.bm.faces.new(V[-1])
    b._run(fn, mat).pal(uv); mid = Matrix(M); o = mid.translation; nz = mid.to_3x3() @ Vector((0, 0, 1)); r1, r0 = prof[-1][0], prof[0][0]
    # an outer wall looks out, the last step inwards looks in: judged by the profile's own direction
    k = 0; m = 24; faces = b.last
    for i in range(len(prof) - 1):
        dr, dz = prof[i + 1][0] - prof[i][0], prof[i + 1][1] - prof[i][1]
        for f in faces[k:k + m]:
            f.normal_update(); c = f.calc_center_median() - o; out = (c - nz * c.dot(nz)).normalized(); w = out * dz - nz * dr
            if f.normal.dot(w) < 0: f.normal_flip()
            f[b.fixed] = 1
        k += m
    for f in faces[k:]:
        f.normal_update(); f[b.fixed] = 1
        if f.normal.dot(nz) < 0: f.normal_flip()
    return b


def hexdial(b, M, r, rect, ring='bronze', depth=.013):
    """instrument: a bevelled hexagon ring, a dark wall, the face deep behind it. r: outer radius of the face"""
    hexring(b, M, [(r * 1.17, -.006), (r * 1.17, depth * .5), (r * 1.155, depth * .82), (r * 1.12, depth), (r * 1.06, depth), (r * 1.03, depth * .84)], 'metal_bright', MP[ring], soft=.16)
    hexring(b, M, [(r * 1.03, depth * .84), (r * 1.0, depth * .5), (r * 1.0, .0)], 'dash', DP['black'], soft=.16)
    n = M.to_3x3() @ Vector((0, 0, 1)); o = rhex(r * 1.005, .16)
    def fn():
        c = b.bm.verts.new(M @ Vector((0, 0, .0004))); V = [b.bm.verts.new(M @ Vector((x, y, .0004))) for x, y in o]; m = len(V); uc = ((rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2); h = ((rect[2] - rect[0]) / 2, (rect[3] - rect[1]) / 2)
        for k in range(m):
            f = b.bm.faces.new([c, V[k], V[(k + 1) % m]])
            for lp, q in zip(f.loops, ((0, 0), o[k], o[(k + 1) % m])): lp[b.uv].uv = (uc[0] + max(-1, min(1, q[0] / r)) * h[0], uc[1] + max(-1, min(1, q[1] / r)) * h[1])
    b._run(fn, 'dash'); return b.orient_last(lambda c: n)


# ---- the dash -------------------------------------------------------------------------------------------------------------------------
HALF = .795
YF = lambda x: .655 - .055 * (abs(x) / .79) ** 2.2
BROW = lambda x: 1 - fl(sstep(.128, .192, abs(x - DRV_X)))                   # a six-cornered brow over the instruments
CREST = lambda x: .842 + .021 * BROW(x) - .050 * fl(sstep(.54, .80, abs(x)))
FT = math.tan(rad(12)); ZLOW = .690


def board(x, z, tilt=12):
    a = abs(x) / .79; slope = -.055 * 2.2 / .79 * a ** 1.2 * (1 if x > 0 else -1)
    return facing((x, YF(x) - (.815 - z) * FT, z), tilt, math.degrees(math.atan(slope)))


def under(x, y, z, gap=.016):
    p, _ = kit_top(x, y); return min(z, p.z - gap) if p is not None else z


def kit_top(x, y):
    p, n = top(x, y, 0, 'gh'); q = body.MASTER['gh'][0].ray_cast(Vector((x, y, 5)), Vector((0, 0, -1)))[0]; return (q, n) if q is not None else (None, None)


DIALS = {'needle_rpm': (DRV_X, .7600, .0560), 'needle_speed': (DRV_X - .0985, .7540, .0400)}      # x, z, outer radius of the face
INFO_X = DRV_X + .0985


def dashboard(b):
    xs = np.unique(np.concatenate([np.linspace(-HALF, .14, 25), np.linspace(.14, .58, 33), np.linspace(.58, HALF, 9)]).round(5)); far, roll, face_, low, belly = [], [], [], [], []
    for x in xs:
        x = fl(x); y0, c, br = YF(x), CREST(x), BROW(x); yg = max(body.foot_y(x) - .012, y0 + .125); g = kit_top(x, yg)[0]; zg = min(c, (g.z if g is not None else c) - .012); m = y0 + .062
        far.append([(x, yg, zg)] + [(x, yg + (m - yg) * t, under(x, yg + (m - yg) * t, zg + (c - .0045 - zg) * k)) for t, k in ((.10, .16), (.35, .48), (.65, .80), (.9, .97), (1, 1))])
        n = .016 * br                                                         # over the instruments the pad reaches further out
        pr = [(m, c - .0045), (m - .004, c - .0070), (m - .008, c - .0030), (.036, c), (.012, c + .0008), (-.012 - n, c - .0020), (-.025 - n, c - .0070), (-.0315 - n, c - .0150), (-.0325 - n, c - .0230), (-.0275 - n, c - .0300), (-.014, c - .0335), (.004, c - .0340)]
        roll.append([(x, (y if y > .2 else y0 + y), under(x, y if y > .2 else y0 + y, z)) for y, z in pr])
        face_.append([tuple(board(x, z).translation) for z in np.linspace(c - .032, ZLOW - .002, 5)])
        yb = YF(x) - (.815 - ZLOW) * FT; low.append([(x, yb + dy, ZLOW + dz) for dy, dz in ((.002, 0), (-.012, .0040), (-.024, .0010), (-.0305, -.0080), (-.0300, -.0190), (-.0200, -.0275), (0, -.0300))])
        belly.append([(x, yb + dy, ZLOW + dz) for dy, dz in ((0, -.030), (.030, -.038), (.075, -.070), (.120, -.145), (.150, -.250))])
    t = lambda R: [list(r) for r in zip(*R)]; upw = lambda c: Vector((0, -.3, 1)); back = lambda c: Vector((0, -1, .2))
    panel(b, t(far), ALC, UA, upw)
    panel(b, t(roll), HIDE, UL, lambda c: Vector((0, -.6, 1)) if c.z > CREST(c.x) - .017 else Vector((0, -1, -.35)))
    panel(b, t(face_), CARB, UC, back)
    panel(b, t(low), HIDE, UL, lambda c: c - Vector((c.x, YF(c.x) - .037, ZLOW - .013))); panel(b, t(belly), ALC, UA, lambda c: Vector((0, -1, -.3)))
    for k, sx in ((0, -1), (-1, 1)):
        prof = [Vector(p) for p in roll[k][3:]] + [Vector(p) for p in face_[k][1:]] + [Vector(p) for p in low[k][1:]]
        panel(b, [prof] + [[p + Vector((sx * dx, dy, 0)) for p in prof] for dx, dy in ((.0025, .0010), (.0045, .0045), (.0080, .0250), (.0300, .1200))], HIDE, UL, lambda c, sx=sx: Vector((sx, -.8, 0)))
    row = lambda R, i, dy, dz: [Vector(r[i]) + Vector((0, dy, dz)) for r in R][3:-2]
    thread = dict(step=.0084, l=.0054, w=.0015, h=.0009)
    stitch(b, row(roll, 0, .0045, .0007), (0, 0, 1), **thread); stitch(b, row(roll, 2, -.0038, .0008), (0, 0, 1), **thread)
    stitch(b, row(roll, 6, -.0006, .0006), (0, -.7, .7), **thread); stitch(b, row(low, 3, -.0006, 0), (0, -1, .15), **thread)
    # a thin gold line under the brow and one along the lower roll; the upper one is a light guide: at night it glows a little and shows the edge of the pad
    b.tube([Vector(r[0]) + Vector((0, -.0022, -.0032)) for r in face_], .0016, 'dash', segs=6).pal(DP['dim']); b.tube([Vector(r[-1]) + Vector((0, -.0035, .0056)) for r in face_], .0018, 'metal_bright', segs=6).pal(MP['gold'])
    # ---- instruments
    for node, rect in (('needle_rpm', F_TACH), ('needle_speed', F_SPEED)): x, z, r = DIALS[node]; hexdial(b, board(x, z), r, rect)
    hexdial(b, board(INFO_X, .7540), .0400, F_INFO)
    # shift lights: two rows of lenses along the upper edges of the rev counter
    M = board(*DIALS['needle_rpm'][:2]); R = .0560 * 1.17 + .0052
    for sx in (-1, 1):
        for k in range(5):
            u = .20 + .155 * k; p = (sx * R * .866 * u, R * (1 - .5 * u)); H = M @ T(p[0], p[1], 0); hot = k < 2
            b.lathe([(.0036, -.001), (.0036, .0022), (.0030, .0030)], H, 'metal_bright', segs=12).pal(MP['gun']); b.lathe([(.0030, .0028), (.0022, .0040), (.0003, .0045)], H, 'interior', segs=12).pal(IP['red'] if hot else IP['amber'])
    # ---- to the right: plaque, starter, vent
    M = board(.572, .7850); slab(b, M, rounded(.084, .0260, .003), -.001, .0024, 'metal_bright', MP['gold'], bevel=.0009); plate(b, M @ T(0, 0, .0027), .079, .0231, F_PLAQUE)
    for sx in (-1, 1): screw(b, M @ T(sx * .0465, 0, 0), .0030, 'gun', 35 * sx)
    M = board(.560, .7330); hexring(b, M, [(.0285, -.002), (.0285, .0040), (.0268, .0062), (.0225, .0062), (.0212, .0040), (.0212, .0006)], 'metal_bright', MP['bronze'], soft=.22)
    b.lathe([(.0165, 0), (.0163, .0075), (.0152, .0090), (.0142, .0093)], M, 'metal_bright', segs=28).pal(MP['gun']); disc(b, M, .0143, F_START, .0093, 28)
    for x in (.682, -.682): hexvent(b, board(x, .7480), .0300)
    # ---- to the left: three hexagon knobs, the trip meter, a bar for the co-driver
    for k, x in enumerate((.196, .146, .096)): knob(b, board(x, .7560), .0165, ('amber', 'red', 'amber')[k], (25, -8, 48)[k])
    M = board(-.018, .7560); slab(b, M, [(x, y) for x, y in hexplate(.182, .094, .014)], -.01, .0130, 'interior', IP['black'], bevel=.0035, steps=3); plate(b, M @ T(0, .0005, .0133), .150, .075, F_TRIP)
    for sx in (-1, 1): screw(b, M @ T(sx * .0815, 0, .0130), .0028, 'bronze', 40 * sx)
    hexvent(b, board(-.180, .7480), .0300)
    P = [board(x, .755) @ Vector((0, 0, h)) for x, h in ((-.620, 0), (-.617, .021), (-.600, .032), (-.44, .032), (-.423, .021), (-.420, 0))]; tubeuv(b, smooth(P, 22), .0088, rect=HIDE, ulen=.25, segs=10)
    for q in (P[0], P[-1]): b.lathe([(.0165, -.004), (.0165, .003), (.0125, .006), (.0095, .006)], T(q) @ align_z((0, -1, .2)), 'metal_bright', segs=16).pal(MP['bronze'])
    for x in (-.755, -.655, -.245, -.115, .232, .4985, .625, .752):
        for z in (ZLOW + .0125, CREST(x) - .0415): screw(b, board(x, z), .0030, 'gun', (x * 900 + z * 4000) % 180)
    # ---- switch panel under the board: a six-cornered plate of brushed dark metal in a leather surround
    M = facing((.060, .5880, .6620), 34); o = hexplate(.330, .104, .020); slab(b, M, o, -.05, .004, 'interior', None, bevel=.009, rect=HIDE, ulen=.40, steps=4)
    q = hexplate(.300, .082, .016); slab(b, M @ T(0, 0, .0035), q, -.001, .0024, 'interior', IP['black'], bevel=.0011); hexinlay(b, M, .294, .076, .0150, .0061); slab(b, M @ T(0, -.0255, .0056), rounded(.262, .0200, .003), 0, .0016, 'dash', DP['black'], bevel=.0006); plate(b, M @ T(0, -.0255, .0074), .258, .0176, F_LABELS)
    b.tube([M @ Vector((x * .965, y * .925, .0060)) for x, y in q + q[:1]], .0008, 'metal_bright', segs=4, caps=False).pal(MP['gold'])
    for k in range(6):
        Mk = M @ T(258 / 1000 * ((k + .5) / 6 - .5), .0060, .0056); hexring(b, Mk, [(.0142, 0), (.0142, .0020), (.0130, .0032), (.0060, .0032)], 'metal_bright', MP['bronze'], soft=.2, turn=0, cap=True); toggle(b, Mk @ T(0, 0, .0016), up=k in (0, 1, 3), metal='gun', guard='bronze' if k == 0 else None, s=1.12)
    for sx in (-1, 1): screw(b, M @ T(sx * .1395, 0, .0058), .0028, 'silver', 25 + 40 * sx)
    stitch(b, [M @ Vector((x * .967, y * .905, .0046)) for x, y in o + o[:1]], M.to_3x3() @ Vector((0, 0, 1)), **thread)
    # ---- column, stalks
    b.lathe([(.030, -.030), (.034, -.045), (.036, -.090), (.040, -.190)], WHEEL, 'interior', segs=20).pal(IP['black'])
    for sx, dz in ((-1, .004), (1, .004)):
        p = [Vector((sx * .030, dz, -.070)), Vector((sx * .080, dz + .010, -.066)), Vector((sx * .116, dz + .014, -.058))]; b.tube([WHEEL @ q for q in p], .0030, 'metal_bright', segs=8).pal(MP['gun'])
        b.tube([WHEEL @ (p[1].lerp(p[2], q)) for q in (.55, .62, 1.0, 1.42, 1.50)], .0062, 'interior', segs=10, scale=[.6, .95, 1.0, 1.05, .5]).pal(IP['black'])


def hexplate(w, h, cut):
    """outline of a plate whose ends run out to a corner, corners rounded a little"""
    P = [(w / 2, 0), (w / 2 - cut, h / 2), (-w / 2 + cut, h / 2), (-w / 2, 0), (-w / 2 + cut, -h / 2), (w / 2 - cut, -h / 2)]; out = []; r = .0055
    for i in range(6):
        a, p, c = (Vector(P[k % 6]) for k in (i - 1, i, i + 1)); u, v = (a - p).normalized(), (c - p).normalized()
        for t in (0, .25, .5, .75, 1): out.append(tuple(p + u * r * (1 - t) ** 2 + v * r * t ** 2))
    return out


def hexinlay(b, M, w, h, cut, z, rect=CARB, ulen=UC):
    """a flat six-cornered field with a picture in its true size"""
    H = (rect[3] - rect[1]) * ulen; ys = sorted({-h / 2, 0.0, h / 2} | {k * H for k in range(-9, 10) if abs(k * H) < h / 2}); half = lambda y: w / 2 - cut * abs(y) / (h / 2)
    def fn():
        for a, c in zip(ys, ys[1:]):
            k = math.floor((a + c) / 2 / H); P = [(-half(a), a), (half(a), a), (half(c), c), (-half(c), c)]; f = b.bm.faces.new([b.bm.verts.new(M @ Vector((x, y, z))) for x, y in P])
            for lp, (x, y) in zip(f.loops, P): lp[b.uv].uv = (x / ulen, rect[1] + (y - k * H) / ulen)
    b._run(fn, 'interior'); n = M.to_3x3() @ Vector((0, 0, 1)); return b.orient_last(lambda c: n)


def knob(b, M, r, line, turn):
    hexring(b, M, [(r * 1.35, -.001), (r * 1.35, .0026), (r * 1.24, .0042), (r * .9, .0042)], 'metal_bright', MP['bronze'], soft=.2)
    b.lathe([(r * .92, .003), (r * .92, .0120), (r * .84, .0148), (r * .62, .0156), (r * .56, .0150), (.0003, .0150)], M, 'interior', segs=24).pal(IP['charcoal'])
    for k in range(18): a = TAU * k / 18; b.box((.0011, .0011, .0085), M @ RZ(a) @ T(r * .925, 0, .0078), 'interior').pal(IP['black'])
    b.box((.0018, r * .62, .0010), M @ RZ(rad(turn)) @ T(0, r * .30, .0154), 'interior').pal(IP[line])


def hexvent(b, M, r):
    hexring(b, M, [(r * 1.18, -.004), (r * 1.18, .0050), (r * 1.12, .0088), (r * 1.03, .0092), (r * .97, .0050), (r * .95, -.004)], 'metal_bright', MP['bronze'], soft=.2)
    hexring(b, M, [(r * .955, -.0035), (r * .955, -.012), (r * .02, -.012)], 'interior', IP['black'], soft=.2)
    n = M.to_3x3() @ Vector((0, 0, 1)); o = M.translation
    for k in range(5):
        y = r * .60 * (2 * k / 4 - 1); w = 2 * min(r * .82, (r * .93 - abs(y)) * 1.732); b.box((w, .0020, .010), M @ T(0, y, -.001) @ RX(-.45), 'interior', bevel=.0006, seg=1).pal(IP['charcoal'])
    b.box((.0042, r * 1.45, .0040), M @ T(0, 0, .0050), 'metal_bright', bevel=.001, seg=1).pal(MP['gun'])


# ---- windows, pillars, mirror ------------------------------------------------------------------------------------------------------------
def window_frame(b):
    bvh = body.MASTER['gh'][0]; P = [bvh.ray_cast(Vector((x, y, 5)), Vector((0, 0, -1)))[0] for x, y in trace_edge(lambda x, y: body.f_screen(Vector((x, y, 1))), 0, .60, -90, 270, .0005)]
    bead(b, bvh, [p for p in P if p is not None], (0, .60, 1.0), (0, 0, .85), IP['black'], w=.014, flange=.040, deep=.0025)


def door_frame(b, sx):
    bvh = body.MASTER['gh'][0]; P = [bvh.ray_cast(Vector((sx * 3, y, z)), Vector((-sx, 0, 0)))[0] for y, z in trace_edge(lambda y, z: body._fsg(y, z), 0, 1.0, -90, 270, .0005)]
    bead(b, bvh, [p for p in P if p is not None], (sx * .7, 0, 1.0), (0, 0, .85), IP['black'], w=.014, flange=.030, deep=.0025)


def pillar(b, sx):
    """padded tube of the cage in front, laid into the shadow the screen pillar throws towards the driver"""
    eye = Vector((sx * DRV_X, EYE.y, EYE.z)); pts = []
    bvh = body.MASTER['gh'][0]
    def clear(p, d):                                       # push it inwards until it keeps this distance from the outer skin on both sides of the pillar
        for _ in range(12):
            loc, n, i, k = bvh.find_nearest(p); n = n if n.dot(loc - Vector((0, -.1, .75))) > 0 else -n; deep = (loc - p).dot(n)
            if deep >= d - 1e-4: break
            p = p - n * (d - deep)
        return p
    for y in np.linspace(.735, .16, 9): p = Vector((sx * (body.g2x(y) + .004), y, body.g2z(y) - .008)); pts.append(clear(p + (eye - p).normalized() * .030, .0345))
    head = Vector((sx * .520, .045, top(.520, .045, 0, 'gh')[0].z - .046)); q = smooth([pts[0] + (pts[0] - pts[1]) * .9] + pts + [head], 26); C = [Vector(p) for p in q]
    tubeuv(b, C, .0205, rect=ALC, ulen=UA, segs=16); inner = Vector((-sx * .55, -.8, -.12))
    def side(i): d = (C[min(i + 1, len(C) - 1)] - C[max(i - 1, 0)]).normalized(); return (inner - d * inner.dot(d)).normalized()
    stitch(b, [r + side(i) * .0204 for i, r in enumerate(C)], inner, step=.0088, l=.0056, w=.0015, h=.0009)
    k = 3; b.lathe([(.0190, -.007), (.0222, -.0055), (.0228, 0), (.0222, .0055), (.0190, .007)], T(C[k]) @ align_z(C[k + 1] - C[k]), 'metal_bright', segs=20).pal(MP['bronze'])
    return C[-1]


def mirror_inside(b):
    M = facing((.118, .415, 1.0130), -3, 21); w, h = .160, .040; o = hexplate(w, h, .0165)
    slab(b, M @ RY(math.pi), [(-x, y) for x, y in o], -.001, .018, 'interior', None, bevel=.010, rect=HIDE, ulen=UL, steps=4)
    b.tube([M @ Vector((x, y, .0012)) for x, y in o + o[:1]], .0022, 'metal_bright', segs=6, caps=False).pal(MP['bronze'])
    q = hexplate(w - .004, h - .004, .0155); n = M.to_3x3() @ Vector((0, 0, 1))
    b.grid([[M @ Vector((x * f, y * f, .0018 + .0022 * (1 - (x * f / w * 2) ** 2) * (1 - (y * f / h * 2) ** 2))) for x, y in q + q[:1]] for f in (1, .75, .5, .25, .001)], 'mirror'); b.orient_last(lambda c: n)
    a = M @ Vector((0, .008, -.014)); p, n2 = top(.105, .335, 0, 'gh'); foot = p - n2 * .006
    b.sphere(.0080, T(a), 'metal_bright', u=12, v=8).pal(MP['gun']); b.tube(smooth([a, a.lerp(foot, .5) + Vector((0, .008, 0)), foot], 8), .0030, 'metal_bright', segs=8).pal(MP['gun'])
    b.lathe([(.011, 0), (.011, .002), (.008, .004), (.0004, .0045)], T(foot) @ align_z(-n2), 'interior', segs=18).pal(IP['black'])


# ---- steering wheel ---------------------------------------------------------------------------------------------------------------------
def rim_at(a):
    """round at the sides, slightly flattened above, flat below"""
    x, y = RIM * math.cos(rad(a)), RIM * math.sin(rad(a)); soft = lambda v, w: .5 * (v + math.sqrt(v * v + w * w)) - .5 * w
    y = -RIM * .80 + soft(y + RIM * .80, .030) if y < 0 else RIM * .955 - soft(RIM * .955 - y, .012); return Vector((x, y, 0))


def steering_wheel(node_matrix):
    b = KB('steering_wheel'); M = WHEEL; node_matrix['steering_wheel'] = M; node_matrix['hands'] = M; inw = lambda p: (HUB - p).normalized()
    thread = dict(step=.0060, l=.0048, w=.0014, h=.0009, slant=.9)
    for a0, a1, grip in ((60, 120, 0), (120, 214, 1), (214, 326, 0), (326, 420, 1)):
        n = max(8, int((a1 - a0) / 3)); aa = np.linspace(a0, a1, n + 1); r = RT + (.0012 if grip else 0); C = [M @ rim_at(a) for a in aa]
        tubeuv(b, C, r, rect=HIDE if grip else ALC, ulen=.25 if grip else UA, segs=18, up=COL, squash=(1.10, 1.0))
        ss = [M @ rim_at(a) for a in np.linspace(a0 + 1, a1 - 1, 3 * n)]; stitch(b, [p + inw(p) * r * math.cos(.5) + COL * r * 1.10 * math.sin(.5) for p in ss], lambda c: inw(c) * .88 + COL * .48, **thread)
        t = (M @ rim_at(a0 + .5) - M @ rim_at(a0 - .5)).normalized(); b.lathe([(RT - .002, -.0022), (RT + .0022, -.0018), (RT + .0028, 0), (RT + .0022, .0018), (RT - .002, .0022)], T(M @ rim_at(a0)) @ align_z(t) , 'metal_bright', segs=22).pal(MP['gun'])
    b.lathe([(RT - .002, -.0040), (RT + .0014, -.0034), (RT + .0019, 0), (RT + .0014, .0034), (RT - .002, .0040)], M @ T(rim_at(90)) @ align_z((1, 0, 0)), 'interior', segs=20).pal(IP['gold'])
    # spokes: open carbon with a bevelled edge, a six-cornered opening in each
    L = RIM - .010
    for a, w in ((-3, 1.0), (183, 1.0), (270, .92)):
        l = L if a != 270 else RIM * .80 - .008; dish = math.atan2(.021, l - .040); S = M @ RZ(rad(a)) @ T(.040, 0, -.0235) @ RY(-dish); e = l - .040
        o = [(-.004, -.026 * w), (.030, -.0215 * w), (e * .72, -.0150 * w), (e, -.0200 * w), (e, .0170 * w), (e * .72, .0125 * w), (.030, .0185 * w), (-.004, .0240 * w)]
        slab(b, S, o, -.0035, .0030, 'interior', None, bevel=.0016, rect=CARB, ulen=UC, steps=2)
        if a != 270:
            for x, c in ((.034, 'amber' if a < 0 else 'charcoal'), (.060, 'red' if a < 0 else 'amber')):
                Mb = S @ T(x, -.0010, .0026); hexring(b, Mb, [(.0112, -.001), (.0112, .0030), (.0102, .0044), (.0086, .0044)], 'metal_bright', MP['gun'], soft=.24); b.lathe([(.0082, .0030), (.0080, .0064), (.0068, .0078), (.0004, .0084)], Mb, 'interior', segs=18).pal(IP[c])
        for x in (e - .010,): p = S @ T(x, 0, .0030); b.lathe([(.0030, 0), (.0030, .0016), (.0022, .0024), (.0012, .0024), (.0011, .0010), (.0002, .0010)], p, 'metal_bright', segs=6).pal(MP['bronze'])
    # boss with the flash
    hexring(b, M, [(.0490, -.034), (.0490, -.0190), (.0470, -.0155), (.0430, -.0140)], 'interior', IP['black'], soft=.22); slab(b, M, rhex(.0440, .22), -.020, -.0105, 'interior', None, bevel=.0042, rect=HIDE, ulen=.32, steps=4)
    hexring(b, M, [(.0325, -.0112), (.0325, -.0094), (.0314, -.0087), (.0300, -.0087), (.0294, -.0100)], 'metal_bright', MP['bronze'], soft=.2)
    badge(b, M @ Vector((0, 0, -.0102)), COL, .72)
    for f in b.last: f[b.fixed] = 0
    o = rhex(.0378, .22); stitch(b, [M @ Vector((x, y, -.0106)) for x, y in o + o[:1]], COL, step=.0058, l=.0042, w=.0012, h=.0007)
    b.lathe([(.044, -.032), (.030, -.036), (.030, -.070)], M, 'interior', segs=20).pal(IP['black'])
    for sx in (-1, 1):
        # shift paddles in brushed dark metal, softened edges
        o = [(.066, -.046), (.112, -.036), (.128, -.004), (.122, .026), (.092, .030), (.070, .008)]; o = [(sx * x, y) for x, y in o]; slab(b, M @ T(0, 0, -.050), o if sx > 0 else o[::-1], 0, .0050, 'interior', IP['charcoal'], bevel=.0022, steps=3); plate_ = [(x * .985 + sx * .0014, y * .93) for x, y in o]; b.tube([M @ Vector((x, y, -.0449)) for x, y in plate_ + plate_[:1]], .0006, 'metal_bright', segs=4, caps=False).pal(MP['gold'])
    b.done(sharp=40)


inset = lambda r, k: (r[0], r[1] + (r[3] - r[1]) * k, r[2], r[3] - (r[3] - r[1]) * k)      # the glove folds its picture at the edges of the strip: stay clear of the neighbour
GLOVES = dict(palm=('interior', inset(HIDE, .03)), back=('interior', inset(HIDE, .03)), pad=('interior', HIDE), thread=IP['thread'], strap=('interior', IP['black']), button='bronze', band=(.625, .125), sleeve=(.25, .25), stripe=(.75, .375))


def hands():
    b = KB('hands')
    plain = kit.capsule                                                      # fuller finger ends: thin ones look like beads on a string between the spokes
    kit.capsule = lambda bm, pts, rs, **kw: plain(bm, pts, [r * k for r, k in zip(rs, (1, 1.02, .98, 1.05, 1.02, 1.09, 1.13))] if len(pts) == 7 else rs, **kw)
    for sx in (1, -1):
        el = Vector((DRV_X + sx * .275, .045, .545)); glove(b, WHEEL, RIM, RT, sx, 19, el, GLOVES, tris=1500)
        # a rolled hem where the hand enters the cuff (same wrist as in kit.glove)
        def L(o, n, t): a = rad(19) + t / RIM; a = a if sx > 0 else math.pi - a; return WHEEL @ Vector(((RIM + o) * math.cos(a), (RIM + o) * math.sin(a), n))
        w = L(.021, .080, -.053); d = (el - w).normalized(); ac = (L(.021, .080, -.020) - w).normalized(); ac = (ac - d * ac.dot(d)).normalized(); bk = d.cross(ac)
        b.tube([w + d * .0172 + ac * math.cos(TAU * j / 28) * .0262 * 1.22 + bk * math.sin(TAU * j / 28) * .0262 for j in range(-7, 22)], .0036, 'interior', segs=7, caps=False).pal(IP['black'])
    kit.capsule = plain; suit, leather = b.mi('suit'), b.mi('interior')
    for f in b.bm.faces:
        if f.material_index == suit and all((lp[b.uv].uv - Vector(GLOVES['band'])).length < 1e-4 for lp in f.loops):
            f.material_index = leather
            for lp in f.loops: lp[b.uv].uv = IP['dark']
    b.done(sharp=50)


def needles(node_matrix):
    for node, (x, z, r) in DIALS.items():
        M = board(x, z); node_matrix[node] = M; b = KB(node); needle(b, M, r * FACE, 225, DP['red'], hub='gold' if node == 'needle_rpm' else 'dark', wide=.0036 if node == 'needle_rpm' else .0030, lift=.0050); b.done(sharp=40)


def soft(P, r):
    """a polygon with its corners rounded"""
    out = []; n = len(P)
    for i in range(n):
        a, p, c = Vector(P[i - 1]), Vector(P[i]), Vector(P[(i + 1) % n]); u, v = (a - p).normalized(), (c - p).normalized()
        for t in (0, .25, .5, .75, 1): out.append(tuple(p + u * r * (1 - t) ** 2 + v * r * t ** 2))
    return out


def hexes(b, P, size=.052):
    """hexagons sewn into the middle of a seat. P: rows from the front edge of the cushion up to the head, columns across"""
    P = [[Vector(p) for p in r] for r in P]; n, m = len(P), len(P[0]); L = [0.0]
    for i in range(1, n): L.append(L[-1] + (P[i][m // 2] - P[i - 1][m // 2]).length)
    X = [r - P[n // 2][m // 2].x for r in (p.x for p in P[n // 2])]
    def on(x, s):
        i = min(max(int(np.searchsorted(L, s)) - 1, 0), n - 2); f = (s - L[i]) / max(L[i + 1] - L[i], 1e-9); j = min(max(int(np.searchsorted(X, x)) - 1, 0), m - 2); g = (x - X[j]) / max(X[j + 1] - X[j], 1e-9)
        a = P[i][j].lerp(P[i][j + 1], g).lerp(P[i + 1][j].lerp(P[i + 1][j + 1], g), f); nn = (P[i][j + 1] - P[i][j]).cross(P[i + 1][j] - P[i][j]).normalized(); w = Vector((0, .30, 1.05)) - Vector((0, a.y, a.z)); return a, (nn if nn.dot(w) > 0 else -nn)
    W = .112; seen = set()
    for row in range(int(L[-1] / (size * 1.5)) + 1):
        for k in range(-3, 4):
            cx = (k + .5 * (row % 2)) * size * 1.732; cy = .05 + row * size * 1.5
            c = [(cx + size * math.sin(rad(60 * q)), cy + size * math.cos(rad(60 * q))) for q in range(7)]
            for a, e in zip(c, c[1:]):
                key = tuple(sorted(((round(a[0], 3), round(a[1], 3)), (round(e[0], 3), round(e[1], 3)))))
                if key in seen or max(abs(a[0]), abs(e[0])) > W or not (.03 < min(a[1], e[1]) and max(a[1], e[1]) < L[-1] - .16): continue
                seen.add(key); q = [on(a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t) for t in (0, .5, 1)]; stitch(b, [p + nn * .0004 for p, nn in q], q[1][1], step=.0095, l=.0062, w=.0016, h=.0008)
