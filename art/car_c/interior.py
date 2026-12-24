"""Interior, roll cage, steering wheel, crew."""
import bpy, bmesh, math, sys, os
import numpy as np
from mathutils import Vector, Matrix
import design as D
import body
from builder import *
from common import cut_iso, sstep, get_mat, decimated

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'cockpit'))
from kit import *

fl = float
DRV_X = 0.36
DY, DZ, ZA, ZFL = 0.15, -0.12, 0.60, 0.250      # move back->forward, lower, knee line, floor height
SH = Vector((0, DY, DZ))
HUB = Vector((DRV_X, 0.430, 0.765))
HUB0 = HUB - SH                                 # layout coordinates (before the move)


def zmap(z):
    return z + DZ if z >= ZA else ZFL + (z - 0.235) * (ZA + DZ - ZFL) / (ZA - 0.235)


def wp(p):
    p = Vector(p)
    return Vector((p.x, p.y + DY, zmap(p.z)))


def warp(b, n0=0):
    """Move layout coordinates to the car: everything above the knee line shifts rigidly, the footwell is squeezed."""
    b.bm.verts.ensure_lookup_table()
    for v in b.bm.verts[n0:] if n0 else b.bm.verts:
        v.co = wp(v.co)
COL = Vector((0, -math.cos(math.radians(22)), math.sin(math.radians(22))))   # column axis, towards the driver
NODE_MATRIX = {}
EYE = Vector((0.36, -0.02, 0.985))      # cockpit camera, Blender axes (game: 0.36, 0.985, 0.02)
WU = Vector((0, math.sin(math.radians(22)), math.cos(math.radians(22))))      # "up" in the plane of the wheel
WHEEL = frame(Vector((1, 0, 0)), WU, COL, HUB)                               # x right, y up, z towards the driver
RIM, RT = 0.1685, 0.0140
SPAL = {'suit': (0.25, 0.25), 'black': (0.625, 0.125), 'white': (0.75, 0.375), 'red': (0.875, 0.125)}      # material `suit`
IPAL = {'white': IP['black'], 'red': IP['red'], 'black': IP['black'], 'paper': IP['paper'], 'yellow': IP['cream'], 'alu': IP['white']}      # the shell is dark now
SU = ((SUEDE[0] + SUEDE[2]) / 2, (SUEDE[1] + SUEDE[3]) / 2)


def liner():
    b = MB('interior')
    # glasshouse inner skin with clean window openings and reveals
    src = body.MASTER['gh_ob'].data
    bm = bmesh.new(); bm.from_mesh(src)
    for f, pred in ((body.f_side_glass, lambda c: abs(c.x) > 0.4 and c.z < 1.225 and -0.95 < c.y < 0.95),
                    (body.f_windscreen, lambda c: c.y > 0.1 and c.z > 0.8), (body.f_rearglass, lambda c: -0.95 < c.y < -0.35 and abs(c.x) < 0.5 and c.z > 0.95)):
        g = lambda co, f=f: f(co) + 0.004
        cut_iso(bm, g, [fa for fa in bm.faces if pred(fa.calc_center_median())])
        bmesh.ops.delete(bm, geom=[fa for fa in bm.faces if pred(fa.calc_center_median()) and g(fa.calc_center_median()) < 0], context='FACES')
    bmesh.ops.delete(bm, geom=[fa for fa in bm.faces if fa.calc_center_median().y < -0.86], context='FACES')
    bm.normal_update()
    TH = 0.011                                    # thin: every millimetre here is view
    orig = {v: v.co.copy() for v in bm.verts}
    nrm = {v: v.normal.copy() for v in bm.verts}
    bl = []
    for e in bm.edges:
        if e.is_boundary and min(e.verts[0].co.z, e.verts[1].co.z) > 0.90:
            l = e.link_loops[0]
            bl.append((l.vert, l.link_loop_next.vert))
    for v in bm.verts:
        v.co = v.co - nrm[v] * (TH + 0.011 * fl(sstep(-0.12, 0.04, -orig[v].y)))       # behind the driver it covers the painted returns of the doors
    for a, c in bl:
        va = bm.verts.new(orig[a] - nrm[a] * 0.003); vc = bm.verts.new(orig[c] - nrm[c] * 0.003)
        bm.faces.new([c, a, va, vc])
    for fa in bm.faces:
        fa.normal_flip()
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    me = bpy.data.meshes.new('tmp'); bm.to_mesh(me); bm.free()
    me = decimated(me, 0.20)
    b.bm.from_mesh(me); b.adopt()
    for f in b.last:
        f.material_index = b.mi('interior'); f.smooth = True
        roof = abs(f.normal.z) > 0.7
        for lp in f.loops:
            c = lp.vert.co; t = (c.x + 0.7) / 1.4 if roof else (c.z - 0.75) / 0.55
            lp[b.uv].uv = (c.y / 3.4 + (0.4 if roof else 0.0), SUEDE[1] + (SUEDE[3] - SUEDE[1]) * min(1.0, max(0.0, t)))
    # lower inner skin (cabin only)
    bm = bmesh.new(); bm.from_mesh(body.MASTER['low_ob'].data)
    bm.normal_update()
    bmesh.ops.delete(bm, geom=[fa for fa in bm.faces if not (-0.55 < fa.calc_center_median().y < 0.925) or fa.normal.z > 0.55
                               or body.arch_f(fa.calc_center_median()) < 0.16 and abs(fa.calc_center_median().x) > 0.5],
                     context='FACES')
    bm.normal_update()
    for v in bm.verts:
        v.co = v.co - v.normal * 0.03
    for fa in bm.faces:
        fa.normal_flip()
    me = bpy.data.meshes.new('tmp2'); bm.to_mesh(me); bm.free()
    me = decimated(me, 0.18)
    b.bm.from_mesh(me); b.adopt()
    for f in b.last:
        f.material_index = b.mi('interior'); f.smooth = True
    b.pal(IPAL['white'])
    return b


def cabin(b):
    b.bm.verts.ensure_lookup_table()
    n0 = len(b.bm.verts)
    # floor with tunnel, firewall, rear bulkhead, parcel shelf
    xs = [-0.76, -0.45, -0.14, -0.09, 0.09, 0.14, 0.45, 0.76]
    zf = lambda x, y: 0.235 + (0.115 if abs(x) < 0.1 else 0.0) * (1.0 if y < 0.6 else 1.0)
    YB, XB = 0.775, 0.49                          # wheel boxes: the cabin narrows ahead of here
    P = [[(x, y, zf(x, y)) for x in xs] for y in (-0.69, -0.4, 0.2, YB)]
    b.grid(P, 'interior').orient_last(lambda q: Vector((0, 0, 1))).planar(SUEDE, 'z')
    xsn = [-XB, -0.14, -0.09, 0.09, 0.14, XB]
    P = [[(x, y, zf(x, y)) for x in xsn] for y in (YB, 0.90)]
    b.grid(P, 'interior').orient_last(lambda q: Vector((0, 0, 1))).planar(SUEDE, 'z')
    P = [[(x, 0.90 + 0.02 * (z > 0.6), z) for x in (-XB, 0, XB)] for z in (0.235, 0.6, 0.87)]
    b.grid(P, 'interior').orient_last(lambda q: Vector((0, -1, 0))).pal(IPAL['white'])
    for sx in (-1, 1):
        P = [[(sx * x, YB, z) for x in (XB, 0.64, 0.79)] for z in (0.235, 0.6, 0.87)]
        b.grid(P, 'interior').orient_last(lambda q: Vector((0, -1, 0))).pal(IPAL['white'])
        P = [[(sx * XB, y, z) for y in (YB, 0.92)] for z in (0.235, 0.6, 0.87)]
        b.grid(P, 'interior').orient_last(lambda q, sx=sx: Vector((-sx, 0, 0))).pal(IPAL['white'])
    def inside(p, margin=0.036):
        """Pull a layout point inside the skin, so that no wall pokes out through the body at the rear pillar."""
        w = wp(p); lim = None
        for dz in (0.0, 0.04):
            out = None
            for mk in ('gh', 'low'):
                q, _ = side_pt(1, w.y, w.z + dz, mk)
                if q is not None and (out is None or q.x > out):
                    out = q.x
            if out is not None and (lim is None or out < lim):
                lim = out
        lim = (lim - margin) if lim is not None else 0.25
        return (max(-lim, min(lim, p[0])), p[1], p[2])
    xs3 = (-0.80, -0.6, -0.3, 0, 0.3, 0.6, 0.80)
    P = [[inside((x, -0.69, z)) for x in xs3] for z in (0.235, 0.6, 0.85, 0.95, 1.01, 1.07)]
    b.grid(P, 'interior').orient_last(lambda q: Vector((0, 1, 0))).pal(IPAL['white'])
    P = [[inside((x, y, 1.07)) for x in xs3] for y in (-0.982, -0.93, -0.85, -0.77, -0.69)]
    b.grid(P, 'interior').orient_last(lambda q: Vector((0, 0, 1))).pal(IPAL['black'])
    xs2 = [-0.74, -0.68, -0.6, -0.5, -0.25, 0, 0.25, 0.5, 0.6, 0.68, 0.74]
    P = []
    for t in (0.0, 0.25, 0.5, 0.75, 1.0):
        row = []
        for x in xs2:
            x1 = inside((x, -0.980, 1.07 + 0.04), 0.020)[0]            # stay inside all the way up
            x1 = math.copysign(min(abs(x1), abs(x)) * (1.0 - 0.06 * t), x) if x else 0.0
            zt = fl(D.T_roof(x1, -0.980 + DY)) - 0.012 - DZ
            row.append(inside((x1, -0.980, 1.07 + (zt - 1.07) * t), 0.020))
        P.append(row)
    b.grid(P, 'interior').orient_last(lambda q: Vector((0, 1, 0))).pal(IPAL['black'])
    # intercom, levers, pedals, extinguishers
    b.box((0.13, 0.17, 0.05), T((0, -0.36, 0.375)), 'dash', bevel=0.006).pal(IP['black'])
    b.tube([(0.03, 0.10, 0.34), (0.045, 0.06, 0.78)], 0.011, 'metal_bright', segs=8)
    b.sphere(0.027, T((0.045, 0.058, 0.80)), 'interior', u=12, v=8).pal(IP['black'])
    b.box((0.10, 0.16, 0.06), T((0.03, 0.10, 0.37)), 'metal_dark', bevel=0.01)
    b.tube([(0.10, -0.10, 0.34), (0.105, -0.03, 0.74)], 0.012, 'metal_bright', segs=8)
    b.tube([(0.105, -0.034, 0.70), (0.105, -0.026, 0.80)], 0.017, 'interior', segs=10).pal(IP['dark'])
    b.cyl(0.02, 0.02, 0.11, T((0.10, -0.02, 0.37)) @ RX(1.2), 'metal_bright', segs=10)
    for k, px in enumerate((0.22, 0.34, 0.47)):
        b.box((0.055 if k < 2 else 0.04, 0.012, 0.075 if k < 2 else 0.11), T((px, 0.72, 0.36)) @ RX(-0.5), 'metal_bright', bevel=0.003)
        b.tube([(px, 0.725, 0.37), (px, 0.84, 0.50)], 0.007, 'metal_dark', segs=6)
    b.box((0.30, 0.01, 0.20), T((-DRV_X, 0.66, 0.36)) @ RX(-0.9), 'metal_bright')
    b.cyl(0.055, 0.055, 0.30, T((0.0, -0.50, 0.44)) @ Z2X, 'interior', segs=16).pal(IPAL['red'])
    b.cyl(0.02, 0.012, 0.05, T((0.17, -0.50, 0.44)) @ Z2X, 'metal_dark', segs=10)
    b.cyl(0.045, 0.045, 0.24, T((-0.60, 0.30, 0.31)) @ Z2Y, 'interior', segs=14).pal(IPAL['red'])
    # seats
    for sx in (-1, 1):
        x = sx * DRV_X; bucket(b, x, QUILT, LEATHER, IP['cream'], 0.52)
        for s2 in (-1, 1): b.box((0.03, 0.42, 0.05), T((x + s2 * 0.15, -0.20, 0.285)), 'metal_dark'); b.box((0.012, 0.30, 0.10), T((x + s2 * 0.222, -0.22, 0.340)), 'metal_dark')
    warp(b, n0)
    b.done(sharp=42)


# ---- the driver's place, in car coordinates ------------------------------------------------------------------------------------------
YF = lambda x: 0.585 - 0.050 * (abs(x) / 0.74) ** 2.4                       # the instrument board in plan: its ends come round to the driver
BROW = lambda x: math.exp(-((x - DRV_X) / 0.165) ** 4)
CREST = lambda x: 0.896 + 0.016 * BROW(x) - 0.055 * fl(sstep(0.56, 0.80, abs(x)))
FT = math.tan(math.radians(12))


def board(x, z, tilt=12):
    """a place on the instrument board, facing the driver"""
    a = abs(x) / 0.74; slope = -0.050 * 2.4 / 0.74 * a ** 1.4 * (1 if x > 0 else -1)
    return facing((x, YF(x) - (0.870 - z) * FT, z), tilt, math.degrees(math.atan(slope)))


def under_glass(x, y, z, gap=0.016):
    p, _ = top_pt(x, y, 'gh'); return min(z, p.z - gap) if p is not None else z


def dashboard(b):
    xs = np.concatenate([np.linspace(-0.80, 0.10, 25), np.linspace(0.13, 0.62, 21), np.linspace(0.65, 0.80, 7)]); far, roll, face_, low, belly = [], [], [], [], []
    for x in xs:
        yg = fl(D.gb_front(min(abs(x), 0.80))) - 0.022; zg = fl(D.T_low(x, yg)) - 0.002; y0, c = YF(x), CREST(x); br = BROW(x)
        yg = max(yg, y0 + 0.13); m = y0 + 0.062
        far.append([(x, yg, min(zg, c)), (x, yg - 0.02, under_glass(x, yg - 0.02, zg + (c - zg) * 0.18)), (x, (yg + m) / 2, under_glass(x, (yg + m) / 2, zg + (c - zg) * 0.72)), (x, m + 0.012, under_glass(x, m + 0.012, c - 0.006)), (x, m, under_glass(x, m, c - 0.0045))])
        n = 0.012 * br                                                       # over the driver's dials the pad reaches further out
        pr = [(m, c - 0.0045), (m - 0.004, c - 0.0070), (m - 0.008, c - 0.0030), (0.036, c), (0.012, c + 0.0010), (-0.010 - n, c - 0.0025), (-0.026 - n, c - 0.0110), (-0.0325 - n, c - 0.0215), (-0.029 - n, c - 0.0310), (-0.014, c - 0.0355), (0.004, c - 0.0360)]
        roll.append([(x, (y if y > 0.2 else y0 + y), under_glass(x, y if y > 0.2 else y0 + y, z)) for y, z in pr])
        zt = c - 0.034; face_.append([tuple(board(x, z).translation) for z in np.linspace(zt, 0.746, 5)])
        yb = YF(x) - (0.870 - 0.748) * FT; low.append([(x, yb + dy, 0.748 + dz) for dy, dz in ((0.002, 0.0), (-0.010, 0.0045), (-0.021, 0.0020), (-0.0280, -0.0075), (-0.0270, -0.0190), (-0.0170, -0.0275), (0.0, -0.0300))])
        belly.append([(x, yb + dy, 0.748 + dz) for dy, dz in ((0.0, -0.030), (0.030, -0.040), (0.060, -0.075), (0.090, -0.150), (0.115, -0.240))])
    t = lambda R: [list(r) for r in zip(*R)]
    up = lambda c: Vector((0, -0.4, 1)); back = lambda c: Vector((0, -1, 0.2))
    sheet(b, t(far), rect=SUEDE, ulen=0.55, want=up); sheet(b, t(roll), rect=LEATHER, ulen=0.30, want=lambda c: Vector((0, c.y * 0 - 0.6, 1)) if c.z > CREST(c.x) - 0.018 else Vector((0, -1, -0.35)))
    # the engine-turned board: real metal
    sheet(b, t(face_), 'metal_bright', TURNED, ulen=0.36, want=back)
    sheet(b, t(low), rect=LEATHER, ulen=0.30, want=lambda c: c - Vector((c.x, YF(c.x) - 0.022, 0.734))); sheet(b, t(belly), rect=SUEDE, ulen=0.55, want=lambda c: Vector((0, -1, -0.3)))
    # threads: a double row along the pad, one along the lower roll
    for k in (1, 2): pass
    zr = lambda i, dy, dz: [Vector(r[i]) + Vector((0, dy, dz)) for r in roll][4:-1]
    stitch(b, zr(0, 0.0045, 0.0006), (0, 0, 1), step=0.0088); stitch(b, zr(2, -0.0035, 0.0010), (0, 0, 1), step=0.0088)
    stitch(b, [Vector(r[6]) + Vector((0, -0.0004, 0.0004)) for r in roll][4:-1], (0, -0.8, 0.6), step=0.0088)
    stitch(b, [Vector(r[3]) + Vector((0, -0.0006, 0.0)) for r in low][4:-1], (0, -1, 0.15), step=0.0088)
    # bronze beads along the board, screws
    b.tube([Vector(r[0]) + Vector((0, -0.0025, -0.0030)) for r in face_], 0.0024, 'metal_bright', segs=6).pal(MP['bronze']); b.tube([Vector(r[-1]) + Vector((0, -0.0035, 0.0050)) for r in face_], 0.0024, 'metal_bright', segs=6).pal(MP['bronze'])
    # ---- instruments
    for x, r, rect in ((DIALS['needle_rpm'][0], DIALS['needle_rpm'][2], D_TACH), (DIALS['needle_speed'][0], DIALS['needle_speed'][2], D_SPEED)): dial(b, board(x, DIALS['needle_rpm'][1]), r, rect, segs=48, depth=0.013)
    for k, (x, rect, turn) in enumerate(((-0.030, D_SM[0], 112), (0.070, D_SM[1], 70), (0.170, D_SM[2], 20))):
        M = board(x, 0.815); dial(b, M, 0.0345, rect, segs=32, depth=0.009); needle(b, M, 0.0345, turn, DP['red'], hub='cream', wide=0.0026, lift=0.0032)
    M = board(-0.285, 0.815); dial(b, M, 0.0345, D_SM[3], segs=32, depth=0.009)
    for a, l in ((215, 0.55), (72, 0.80)): needle(b, M, 0.0345 * l / 0.9, a, DP['cream'], wide=0.0028, lift=0.0032, tail=0.1)
    # trip meter in its own little case with two knurled knobs
    M = board(-0.150, 0.8145); slab(b, M, rounded(0.166, 0.092, 0.010), -0.01, 0.016, 'interior', IP['black'], bevel=0.003); plate(b, M @ T(0, 0, 0.0163), 0.148, 0.074, D_TRIP)
    for sy in (-1, 1): b.lathe([(0.0068, 0.0), (0.0068, 0.010), (0.0055, 0.0118), (0.0004, 0.0122)], M @ T(0.077, sy * 0.0235, 0.0150), 'metal_bright', segs=12).pal(MP['bronze'])
    for sx in (-1, 1):
        for sy in (-1, 1): screw(b, M @ T(sx * 0.0775, sy * 0.0405, 0.0160), 0.0024, 'silver', 30 * sx + 50 * sy)
    # plaque, starter with its ring, vents
    M = board(0.557, 0.838); slab(b, M, rounded(0.086, 0.0290, 0.003), -0.001, 0.0022, 'metal_bright', MP['bronze'], bevel=0.0008); plate(b, M @ T(0, 0, 0.0025), 0.081, 0.027, D_PLAQUE)
    M = board(0.557, 0.783); b.lathe([(0.0225, -0.001), (0.0225, 0.0035), (0.0200, 0.0060), (0.0168, 0.0050), (0.0165, 0.001)], M, 'metal_bright', segs=28).pal(MP['bronze']); b.lathe([(0.0160, 0.0), (0.0158, 0.0085), (0.0148, 0.0098), (0.0140, 0.0100)], M, 'dash', segs=24).pal(DP['red']); disc(b, M, 0.0141, D_START, 0.0100, 24)
    for x in (0.665, -0.665): vent(b, board(x, 0.803), 0.0315)
    for x in (-0.735, -0.60, -0.235, -0.0795 - 0.001, 0.2275, 0.4995, 0.610, 0.735):
        for z in (0.7600, CREST(x) - 0.0445): screw(b, board(x, z), 0.0034, 'silver', (x * 900 + z * 4000) % 180)
    # a grab bar for the co-driver
    P = [board(x, 0.800) @ Vector((0, 0, h)) for x, h in ((-0.575, 0.0), (-0.572, 0.020), (-0.555, 0.031), (-0.42, 0.031), (-0.403, 0.020), (-0.400, 0.0))]; tubeuv(b, smooth(P, 22), 0.0085, rect=LEATHER, ulen=0.25, segs=10)
    # ---- switch panel under the board
    M = facing((0.022, 0.5190, 0.7290), 33); out = [(-0.158, -0.046), (0.158, -0.046), (0.150, 0.040), (-0.150, 0.040)]
    slab(b, M, [(x * 1.03, y * 1.07) for x, y in out], -0.045, 0.004, 'interior', None, bevel=0.010, rect=LEATHER, ulen=0.30, steps=4)
    slab(b, M @ T(0, 0, 0.0035), rounded(0.288, 0.074, 0.008), -0.001, 0.0022, 'metal_bright', None, bevel=0.0010, rect=TURNED, ulen=0.36); plate(b, M @ T(0, -0.0225, 0.0061), 0.270, 0.0225, D_LABELS)
    for k in range(6): toggle(b, M @ T(-0.1125 + 0.045 * k, 0.0060, 0.0055), up=k in (0, 1, 3), metal='bronze', guard='bronze' if k == 0 else None, s=1.12)
    for sx in (-1, 1):
        for sy in (-1, 1): screw(b, M @ T(sx * 0.1375, sy * 0.0300, 0.0057), 0.0028, 'silver', 25 + 40 * sx * sy)
    stitch(b, [M @ Vector(p) for p in ((-0.1535, -0.044, 0.0044), (-0.1465, 0.0385, 0.0044), (0.1465, 0.0385, 0.0044), (0.1535, -0.044, 0.0044))], M.to_3x3() @ Vector((0, 0, 1)), step=0.0088)
    # ---- column, stalks
    b.lathe([(0.030, -0.030), (0.034, -0.045), (0.036, -0.090), (0.040, -0.160)], WHEEL, 'interior', segs=20).pal(IP['black'])
    for sx, dz in ((-1, 0.004), (1, 0.004), (1, -0.030)):
        p = [Vector((sx * 0.030, dz, -0.066)), Vector((sx * 0.080, dz + 0.012, -0.062)), Vector((sx * 0.118, dz + 0.018, -0.054))]; b.tube([WHEEL @ q for q in p], 0.0030, 'metal_bright', segs=8).pal(MP['silver'])
        b.tube([WHEEL @ (p[1].lerp(p[2], q)) for q in (0.55, 0.62, 1.0, 1.42, 1.50)], 0.0066, 'interior', segs=10, scale=[0.6, 0.95, 1.0, 1.05, 0.5]).pal(IP['black'])


def doors_inside(b):
    for sx in (-1, 1):
        ys = np.linspace(0.62, -0.562, 16); rail, card = [], []
        for y in ys:
            xg = fl(D.gb_side(y)); z0 = fl(D.z_sh(y)) + 0.031; xc = fl(D.side_x(y)) - 0.112
            rail.append([(sx * (xg + dx), y, z0 + dz) for dx, dz in ((-0.004, -0.004), (-0.012, 0.005), (-0.030, 0.008), (-0.045, 0.003), (-0.054, -0.010), (-0.054, -0.028), (-0.046, -0.042))])
            card.append([(sx * (xg - 0.0465), y, z0 - 0.042), (sx * (xg - 0.050), y, z0 - 0.052), (sx * min(xc, xg - 0.048), y, 0.66), (sx * xc, y, 0.52), (sx * (xc - 0.010), y, 0.36), (sx * (xc - 0.030), y, 0.27)])
        t = lambda R: [list(r) for r in zip(*R)]
        inn = lambda c, sx=sx: Vector((-sx, 0, 0.6)) if c.z > 0.77 else Vector((-sx, 0, 0.05))
        sheet(b, t(rail), rect=SUEDE, ulen=0.55, want=lambda c, sx=sx: Vector((-sx, 0, 1.2))); sheet(b, t(card), rect=QUILT, ulen=0.52, want=lambda c, sx=sx: Vector((-sx, 0, 0)), fit=False)
        stitch(b, [Vector(r[4]) + Vector((-sx * 0.0004, 0, 0.004)) for r in rail], (-sx, 0, 0.5), step=0.0088)
        b.tube([Vector(r[1]) + Vector((-sx * 0.0015, 0, 0)) for r in card], 0.0030, 'metal_bright', segs=6).pal(MP['bronze'])
        P = [Vector((sx * (fl(D.gb_side(y)) - 0.050 - h), y, z)) for y, z, h in ((0.52, 0.735, 0.0), (0.515, 0.735, 0.022), (0.49, 0.735, 0.032), (0.37, 0.728, 0.032), (0.345, 0.727, 0.022), (0.34, 0.727, 0.0))]
        tubeuv(b, smooth(P, 22), 0.0095, rect=LEATHER, ulen=0.25, segs=10)
        for q in (P[0], P[-1]): b.lathe([(0.0165, -0.004), (0.0165, 0.003), (0.0125, 0.006), (0.0100, 0.006)], T(q) @ align_z((-sx, 0, 0)), 'metal_bright', segs=16).pal(MP['bronze'])


def window_frames(b):
    """rubber beads that follow the edge of the glass exactly, so that the opening has a clean line"""
    bvh = body.MASTER['gh'][0]; ray_ = lambda o, d: bvh.ray_cast(Vector(o), Vector(d))[0]
    P = [ray_((x, 3, z), (0, -1, 0)) for x, z in trace_edge(lambda x, z: body.f_windscreen(Vector((x, 0.5, z))), 0.0, 1.0, -22, 202, -0.0060)]
    bead(b, bvh, [p for p in P if p is not None], (0, 0.55, 1.02), (0, -0.05, 0.95), IP['black'], deep=0.0030)
    for sx in (-1, 1):
        P = [ray_((sx * 3, y, z), (-sx, 0, 0)) for y, z in trace_edge(lambda y, z: body.f_side_glass(Vector((0.7, y, z))), 0.05, 0.98, -40, 220, 0.0005)]
        bead(b, bvh, [p for p in P if p is not None], (sx * 0.7, 0.05, 0.98), (0, 0.05, 0.95), IP['black'], w=0.020, flange=0.050, deep=0.0030)


def pillar_edges(t, sx=1):
    """windscreen edge and side window edge at height share t (0 = foot)"""
    q = D.gh_wall(np.full(len(D.GB3), t)); s, e = q[D.GA0], q[D.GA1]; return Vector((sx * (s[0] - 0.014), s[1], s[2])), Vector((sx * e[0], e[1] - 0.035, e[2]))


def cage(b):
    R = 0.0190; bvh = body.MASTER['gh'][0]
    def skin(p, d):
        loc, n, i, dist = bvh.find_nearest(p); n = n if n.dot(loc - Vector((0, -0.1, 0.8))) > 0 else -n; return loc - n * d
    rz = lambda x, y: fl(D.T_roof(x, y)) - 0.036; YH = -0.502
    for sx in (-1, 1):
        leg = []
        for t in np.linspace(0.02, 0.90, 9):
            s, e = pillar_edges(t, sx); leg.append(skin(s.lerp(e, 0.56), 0.011 + 0.0165 + 0.002))      # close to the pillar, in its shadow as the driver sees it
        ht = Vector((sx * 0.455, YH, rz(0.455, YH))); at = Vector((sx * 0.470, 0.030, rz(0.470, 0.030)))
        p = smooth([(sx * 0.70, 0.70, 0.245), (sx * 0.735, 0.695, 0.62), leg[0] + Vector((0, -0.010, -0.045))] + leg + [at], 26); b.tube(p, 0.0165, 'cage', segs=10)
        b.tube(smooth([at, (sx * 0.480, -0.20, rz(0.480, -0.20)), ht], 12), R, 'cage', segs=10)
        k0 = 13; q = p[k0:]; tubeuv(b, q, 0.0215, rect=SUEDE, ulen=0.55, segs=14); inner = Vector((-sx * 0.5, -0.8, -0.1))
        for ring in (q[0],): b.lathe([(0.0170, -0.004), (0.0228, -0.003), (0.0234, 0.0), (0.0228, 0.004), (0.0170, 0.005)], T(Vector(ring)) @ align_z(Vector(p[k0 + 1]) - Vector(p[k0])), 'metal_bright', segs=18).pal(MP['bronze'])
        c = [Vector(r) for r in q]; stitch(b, [r + (inner - (c[min(i + 1, len(c) - 1)] - c[max(i - 1, 0)]).normalized() * inner.dot((c[min(i + 1, len(c) - 1)] - c[max(i - 1, 0)]).normalized())).normalized() * 0.0214 for i, r in enumerate(c)], inner, step=0.0090)
        b.lathe([(0.034, 0.0), (0.034, 0.004), (0.030, 0.006), (0.017, 0.007)], T(leg[0] + Vector((0, -0.004, 0.012))) @ align_z(leg[1] - leg[0]), 'metal_bright', segs=20).pal(MP['bronze'])
        b.tube(smooth([(sx * 0.70, YH, 0.25), (sx * 0.695, YH, 0.78), (sx * 0.555, YH, 1.08), ht, (sx * 0.25, YH, rz(0.25, YH)), (0, YH, rz(0, YH))], 16), R, 'cage', segs=10)
        b.tube(smooth([at, (sx * 0.25, 0.055, rz(0.25, 0.055)), (0, 0.060, rz(0, 0.060))], 9), R, 'interior', segs=12).pal(SU)
        b.tube([(sx * 0.710, 0.69, 0.33), (sx * 0.745, 0.10, 0.47), (sx * 0.700, YH, 0.64)], R * 0.9, 'cage', segs=10); b.tube([(sx * 0.722, 0.69, 0.62), (sx * 0.745, 0.10, 0.47), (sx * 0.703, YH, 0.33)], R * 0.9, 'cage', segs=10)
    b.tube([(-0.695, YH - 0.012, 0.74), (0.695, YH - 0.012, 0.74)], R, 'cage', segs=10); b.tube([(-0.695, YH, 0.29), (0.455, YH, rz(0.455, YH))], R * 0.9, 'cage', segs=10)


def mirror_inside(b):
    M = facing((0.098, 0.400, 1.108), -4.5, 24); w, h = 0.158, 0.043
    slab(b, M @ RY(math.pi), rounded(w, h, 0.0205, 7), -0.001, 0.020, 'interior', None, bevel=0.012, rect=SUEDE, ulen=0.55, steps=4)
    o = rounded(w, h, 0.0205, 7); b.tube([M @ Vector((x, y, 0.0015)) for x, y in o + o[:1]], 0.0026, 'metal_bright', segs=6, caps=False).pal(MP['bronze'])
    q = rounded(w - 0.004, h - 0.004, 0.0190, 7); n = M.to_3x3() @ Vector((0, 0, 1))                 # very slightly domed: a wider view back
    b.grid([[M @ Vector((x * f, y * f, 0.0018 + 0.0022 * (1 - (x * f / w * 2) ** 2) * (1 - (y * f / h * 2) ** 2))) for x, y in q + q[:1]] for f in (1, 0.75, 0.5, 0.25, 0.001)], 'mirror'); b.orient_last(lambda c: n)
    top = M @ Vector((0, 0.010, -0.016)); p, n2 = top_pt(0.105, 0.262, 'gh'); foot = p - n2 * 0.006
    b.sphere(0.0085, T(top), 'metal_bright', u=12, v=8).pal(MP['bronze']); b.tube(smooth([top, top.lerp(foot, 0.5) + Vector((0, 0.012, 0)), foot], 8), 0.0042, 'metal_bright', segs=8).pal(MP['gun'])
    b.lathe([(0.018, 0.0), (0.018, 0.003), (0.012, 0.006), (0.0004, 0.0065)], T(foot) @ align_z(-n2), 'interior', segs=18).pal(IP['black'])


DIALS = {'needle_rpm': (DRV_X - 0.0595, 0.8145, 0.0500), 'needle_speed': (DRV_X + 0.0595, 0.8145, 0.0500)}          # x, z, radius


def cockpit():
    b = MB('interior')
    dashboard(b); window_frames(b); doors_inside(b); cage(b); mirror_inside(b)
    b.done(sharp=40)


def steering_wheel():
    b = MB('steering_wheel'); M = WHEEL; NODE_MATRIX['steering_wheel'] = M; NODE_MATRIX['hands'] = M
    at = lambda a, r=RIM, z=0.0: Vector((r * math.cos(math.radians(a)), r * math.sin(math.radians(a)), z))
    # walnut above and below, stitched leather where the hands are, a bronze ring at every joint
    for a0, a1, wood in ((64, 116, 1), (116, 240, 0), (240, 300, 1), (300, 424, 0)):
        n = max(6, int((a1 - a0) / 4)); aa = np.linspace(a0, a1, n + 1)
        tubeuv(b, [M @ at(a) for a in aa], RT if wood else RT + 0.0008, rect=WOOD if wood else LEATHER, ulen=0.36 if wood else 0.25, segs=14, up=COL)
        if not wood: stitch(b, [M @ at(a, RIM - (RT + 0.0008) * math.cos(0.5), (RT + 0.0008) * math.sin(0.5)) for a in np.linspace(a0 + 1, a1 - 1, 2 * n)], lambda c: (HUB - c).normalized() * 0.88 + COL * 0.48, step=0.0062, l=0.0050, w=0.0016, h=0.0009, slant=0.9)
        t = Vector((-math.sin(math.radians(a0)), math.cos(math.radians(a0)), 0)); b.lathe([(RT - 0.002, -0.0030), (RT + 0.0018, -0.0026), (RT + 0.0024, 0.0), (RT + 0.0018, 0.0026), (RT - 0.002, 0.0030)], M @ T(at(a0)) @ align_z(t), 'metal_bright', segs=18).pal(MP['bronze'])
    b.lathe([(RT - 0.002, -0.0060), (RT + 0.0010, -0.0055), (RT + 0.0014, 0.0), (RT + 0.0010, 0.0055), (RT - 0.002, 0.0060)], M @ T(at(90)) @ align_z((1, 0, 0)), 'interior', segs=16).pal(IP['cream'])
    # drilled spokes, dished
    for a in (9.0, 171.0, 270.0):
        P = []
        for r in np.linspace(0.030, RIM - 0.004, 12):
            f = (r - 0.030) / (RIM - 0.034); w = 0.0165 - 0.0045 * f + 0.0090 * max(0.0, f - 0.82) / 0.18 + 0.004 * max(0.0, 0.15 - f) / 0.15; z = -0.0230 + 0.0230 * fl(sstep(0.10, 0.98, f))
            P.append([M @ RZ(math.radians(a)) @ Vector((r, y, z + dz)) for y, dz in ((-w, -0.0014), (-w, 0.0006), (-w + 0.0012, 0.0016), (0.0, 0.0018), (w - 0.0012, 0.0016), (w, 0.0006), (w, -0.0014))])
        sheet(b, P, 'metal_bright', BRUSHED, ulen=0.30, want=COL, swap=True); Mi = M @ RZ(math.radians(a))
        b.grid([[r[0], r[-1]] for r in P], 'metal_bright').orient_last(lambda c: -COL).pal(MP['gun'])
        rs = np.linspace(0.030, RIM - 0.004, 12); zs = [-0.0230 + 0.0230 * fl(sstep(0.10, 0.98, (q - 0.030) / (RIM - 0.034))) for q in rs]
        for r, h in ((0.066, 0.0076), (0.088, 0.0068), (0.108, 0.0060), (0.126, 0.0052)): spoke_hole(b, Mi, rs, zs, r, h)
    # boss: ring with six bolts, domed emblem
    b.lathe([(0.0460, -0.032), (0.0475, -0.022), (0.0460, -0.0175), (0.0350, -0.0155), (0.0335, -0.0120), (0.0318, -0.0115)], M, 'metal_bright', segs=40).pal(MP['bronze'])
    for k in range(6): p = at(30 + 60 * k, 0.0405, -0.0168); b.lathe([(0.0030, 0), (0.0030, 0.0018), (0.0022, 0.0026), (0.0012, 0.0026), (0.0011, 0.0012), (0.0002, 0.0012)], M @ T(p), 'metal_bright', segs=6).pal(MP['silver'])
    dome(b, M @ T(0, 0, -0.0122), 0.0322, 0.0050, D_EMBLEM); b.lathe([(0.044, -0.031), (0.030, -0.034), (0.030, -0.060)], M, 'interior', segs=20).pal(IP['black'])
    b.done(sharp=40)


def person(node, x, driver):
    b = MB(node)
    hip = Vector((x, -0.30, 0.455)); sh = Vector((x, -0.43, 0.90)); head = Vector((x, -0.34, 1.125))
    NODE_MATRIX[node] = T(wp(hip))
    su = SPAL['suit']
    b.tube([hip + Vector((0, 0.02, -0.02)), hip + Vector((0, -0.04, 0.16)), (hip + sh) / 2 + Vector((0, 0, 0.06)), sh + Vector((0, 0.0, -0.03)), sh + Vector((0, 0.03, 0.05))],
           1.0, 'suit', segs=14, squash=(0.185, 0.115), scale=[0.9, 0.95, 1.0, 1.05, 0.6]).pal(su)
    # chest panel for the suit graphics
    b.tube([sh + Vector((0, 0.04, 0.04)), head + Vector((0, 0.0, -0.10))], 0.058, 'suit', segs=10).pal(SPAL['black'])
    # helmet
    Mh = T(head) @ RX(-0.05)
    b.sphere(1.0, Mh, 'helmet', u=24, v=16, scale=(0.128, 0.148, 0.138))
    # visor: a smooth band laid just outside the shell
    P = []
    for el in np.linspace(math.radians(-13), math.radians(21), 6):
        row = []
        for az in np.linspace(math.radians(-74), math.radians(74), 19):
            dv = Vector((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el)))
            row.append(Mh @ Vector((dv.x * 0.128 * 1.014, dv.y * 0.148 * 1.014, dv.z * 0.138 * 1.014)))
        P.append(row)
    b.grid(P, 'visor').orient_last(lambda c: c - head)
    b.box((0.012, 0.02, 0.03), T(head + Vector((-0.125 if driver else 0.125, 0.03, -0.045))), 'metal_dark')
    b.tube([head + Vector((-0.12 if driver else 0.12, 0.04, -0.05)), head + Vector((-0.07 if driver else 0.07, 0.15, -0.07))], 0.004, 'metal_dark', segs=5)
    for s2 in (-1, 1):
        shj = sh + Vector((s2 * 0.185, 0.01, -0.015))
        if driver:
            hand = HUB0 + COL * 0.01 + Vector((s2 * 0.166, 0, 0.012))
            elbow = Vector((x + s2 * 0.275, -0.15, 0.735))
        else:
            hand = Vector((x + s2 * 0.10, 0.03, 0.70))
            elbow = Vector((x + s2 * 0.265, -0.20, 0.66))
        b.tube([shj, (shj + elbow) / 2 + Vector((s2 * 0.01, 0, 0)), elbow], 0.052, 'suit', segs=10, scale=[1.1, 1.0, 0.9]).pal(su)
        b.tube([elbow, (elbow + hand) / 2, hand - (hand - elbow).normalized() * 0.05], 0.045, 'suit', segs=10, scale=[1.0, 0.9, 0.78]).pal(su)
        b.sphere(1.0, T(hand), 'suit', u=10, v=8, scale=(0.042, 0.055, 0.05)).pal(SPAL['black'])
        hj = hip + Vector((s2 * 0.095, 0.0, 0.0))
        knee = Vector((x + s2 * 0.125, 0.17, 0.535))
        foot = Vector((x + s2 * (0.11 if driver else 0.10), 0.64, 0.335))
        b.tube([hj, (hj + knee) / 2, knee], 0.078, 'suit', segs=10, scale=[1.1, 1.0, 0.82]).pal(su)
        b.tube([knee, (knee + foot) / 2, foot], 0.062, 'suit', segs=10, scale=[1.0, 0.88, 0.72]).pal(su)
        b.box((0.085, 0.10, 0.20), T(foot + Vector((0, 0.03, 0.03))) @ RX(-0.6), 'suit', bevel=0.02).pal(SPAL['black'])
        # harness: shoulder strap + lap strap
        buckle = hip + Vector((0, 0.11, 0.075))
        b.tube([Vector((x + s2 * 0.07, -0.60, 0.99)), sh + Vector((s2 * 0.075, 0.0, 0.085)), sh + Vector((s2 * 0.07, 0.115, -0.03)),
                (hip + sh) / 2 + Vector((s2 * 0.05, 0.13, 0.03)), buckle], 1.0, 'harness', segs=6, squash=(0.026, 0.005))
        b.tube([buckle, hip + Vector((s2 * 0.13, 0.085, 0.04)), hip + Vector((s2 * 0.215, -0.06, -0.06))], 1.0, 'harness', segs=6, squash=(0.026, 0.005))
    b.cyl(0.03, 0.03, 0.02, T(hip + Vector((0, 0.115, 0.075))) @ Z2Y, 'metal_bright', segs=10)
    if not driver:
        b.box((0.25, 0.012, 0.19), T((x, 0.05, 0.705)) @ RX(-1.0), 'interior').pal(IPAL['paper'])
    warp(b)
    b.done(sharp=50)


def needles():
    for node, (x, z, r) in DIALS.items():
        M = board(x, z); NODE_MATRIX[node] = M; b = MB(node); needle(b, M, r, 225, DP['red'] if node == 'needle_rpm' else DP['cream'], hub='black', wide=0.0034, lift=0.0050); b.done(sharp=40)


GLOVES = dict(palm=('interior', TAN), back=('interior', LEATHER), pad=('interior', LEATHER), thread=IP['cream'], strap=('interior', IP['dark']), button='bronze', band=SPAL['black'], sleeve=SPAL['suit'], stripe=SPAL['white'])


def hands():
    """Leather driving gloves at ten to two; same origin and axes as the steering wheel."""
    b = MB('hands')
    for sx in (1, -1): glove(b, WHEEL, RIM, RT, sx, 25, Vector((DRV_X + sx * 0.285, -0.02, 0.600)), GLOVES)
    b.done(sharp=50)


def build_all():
    b = liner()
    cabin(b)
    cockpit()
    steering_wheel()
    needles()
    hands()
    person('crew_driver', DRV_X, True)
    person('crew_codriver', -DRV_X, False)
