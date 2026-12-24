"""Exterior detail parts and wheels."""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix
import design as D
import body
from builder import *
from common import sstep

fl = float
XW, YW, ZW = D.XW, D.YW, D.ZW
WHEELS = {'FL': (-1, 1), 'FR': (1, 1), 'RL': (-1, -1), 'RR': (1, -1)}
NODE_ORIGIN = {}
INFO = {'head': [], 'drive': [], 'exhaust': [], 'brake': []}      # places the game asks for (car.json)


def crystal(b, M, r, mat, h=0.003, w=0.003, base=None):
    """Kitami emblem: a snow crystal with six arms, each with two pairs of twigs. Local Z faces the viewer."""
    if base:
        b.lathe([(r * 1.22, -0.004), (r * 1.22, 0.0), (r * 1.15, 0.0012), (0.0004, 0.0012)], M, base, segs=36)
        M = M @ T(0, 0, 0.0012)
    def bar(p, q, w0):
        p = Vector((p[0], p[1], 0)); q = Vector((q[0], q[1], 0)); d = q - p; L = d.length; a = math.atan2(d.y, d.x)
        Mb = M @ T((p + q) / 2) @ RZ(a)
        P = [[Mb @ Vector((x, y, z)) for y, z in ((-w0, 0.0), (-w0 * 0.55, h), (w0 * 0.55, h), (w0, 0.0))] for x in (-L / 2, L / 2)]
        up = M.to_3x3() @ Vector((0, 0, 1)); c0 = (P[0][0] + P[1][3]) / 2
        b.grid(P, mat).orient_last(lambda c: up + (c - c0) * 20)
        for e in (P[0], P[1]):
            b.quad(e, mat).orient_last(lambda c: c - c0)
    for k in range(6):
        a = math.pi / 6 + k * math.pi / 3; u = (math.cos(a), math.sin(a))
        bar((u[0] * r * 0.10, u[1] * r * 0.10), (u[0] * r, u[1] * r), w)
        for f, l in ((0.42, 0.34), (0.70, 0.24)):
            for s2 in (-1, 1):
                t = a + s2 * math.pi / 3.2
                p = (u[0] * r * f, u[1] * r * f); bar(p, (p[0] + math.cos(t) * r * l, p[1] + math.sin(t) * r * l), w * 0.80)


# ------------------------------------------------------------------ wheels
def wheel(tag):
    sx, sy = WHEELS[tag]
    c = Vector((sx * XW, sy * YW, ZW))
    NODE_ORIGIN['wheel_' + tag] = c
    NODE_ORIGIN['caliper_' + tag] = c
    M = T(c) @ (Z2X if sx > 0 else RZ(math.pi) @ Z2X)
    b = MB('wheel_' + tag)
    tyre = [(0.190, -0.074), (0.197, -0.088), (0.224, -0.100), (0.262, -0.105), (0.295, -0.101), (0.311, -0.093),
            (0.3185, -0.080), (0.3200, -0.04), (0.3200, 0.0), (0.3200, 0.04), (0.3185, 0.080), (0.311, 0.093),
            (0.295, 0.101), (0.262, 0.105), (0.224, 0.100), (0.197, 0.088), (0.190, 0.074)]
    b.lathe(tyre, M, 'tyre', segs=64, uvrect=(0, 0, 1, 1))
    # tread blocks
    nb = 44
    for ri, z in enumerate((-0.066, -0.023, 0.023, 0.066)):
        for k in range(nb):
            a = 2 * math.pi * (k + (0.5 if ri % 2 else 0.0)) / nb
            skew = 0.25 if ri in (1, 2) else -0.2
            b.box((0.0075, 0.031, 0.033 if ri in (1, 2) else 0.030),
                  M @ RZ(a) @ T(0.3215, 0, z) @ RX(skew * (1 if ri % 2 else -1)), 'tyre')
            b.pal((0.5, 0.5))
    rim = [(0.1960, 0.066), (0.2020, 0.080), (0.2060, 0.0885), (0.2050, 0.0945), (0.2005, 0.0960), (0.1965, 0.0925), (0.1930, 0.0840),
           (0.1880, 0.0700), (0.1840, 0.0560), (0.1800, 0.030), (0.1770, -0.010), (0.1750, -0.088), (0.188, -0.094), (0.196, -0.088)]
    b.lathe(rim, M, 'rim', segs=60)
    # hub: a shallow dish with five nuts, then a black cap with the snow crystal
    b.lathe([(0.0700, 0.010), (0.0700, 0.0420), (0.0680, 0.0475), (0.0640, 0.0500), (0.0520, 0.0500), (0.0480, 0.0480), (0.0340, 0.0480)], M, 'rim', segs=48)
    b.lathe([(0.0315, 0.0450), (0.0315, 0.0600), (0.0300, 0.0625), (0.0270, 0.0632), (0.0005, 0.0640)], M, 'trim', segs=30)
    crystal(b, M @ T(0, 0, 0.0642), 0.0215, 'metal_bright', h=0.0012, w=0.0021)
    # twelve slim spokes: flat faces with drafted flanks and a groove-free, tense line from hub to lip
    ns = 12
    ST = ((0.0600, 0.0500, 0.0128, 0.034), (0.0800, 0.0535, 0.0098, 0.030), (0.1050, 0.0580, 0.0084, 0.027), (0.1320, 0.0635, 0.0078, 0.025), (0.1580, 0.0695, 0.0078, 0.024), (0.1780, 0.0755, 0.0088, 0.024), (0.1925, 0.0815, 0.0125, 0.023))
    for k in range(ns):
        Mk = M @ RZ(2 * math.pi * (k + 0.5) / ns)
        P = []
        for r, zf, hw, dp in ST:             # radius, height of the face, half width, depth
            P.append([Mk @ Vector((r, y, z)) for y, z in ((-hw * 1.28, zf - dp), (-hw * 1.10, zf - 0.0045), (-hw * 0.86, zf - 0.0008), (0, zf + 0.0004),
                                                         (hw * 0.86, zf - 0.0008), (hw * 1.10, zf - 0.0045), (hw * 1.28, zf - dp))])
        ax = M.to_3x3() @ Vector((0, 0, 1)); mid = Mk @ Vector((0.12, 0, 0.045))
        dirv = (Mk.to_3x3() @ Vector((1, 0, 0))).normalized()
        b.grid(P, 'rim').orient_last(lambda c_, mid=mid, dirv=dirv, ax=ax: (c_ - mid) - dirv * (c_ - mid).dot(dirv) + ax * 0.004)
        b.grid([[p[0], p[-1]] for p in P], 'rim').orient_last(lambda c_, ax=ax: -ax)
    for k in range(5):
        a = 2 * math.pi * k / 5
        b.cyl(0.0088, 0.0080, 0.017, M @ RZ(a) @ T(0.0505, 0, 0.0570), 'metal_dark', segs=6)
    b.cyl(0.0035, 0.0035, 0.03, M @ RZ(0.262 + 0.262) @ T(0.176, 0, 0.0655) @ RY(-0.9), 'metal_dark', segs=6)
    # disc with vent groove + vanes
    disc = [(0.086, -0.052), (0.152, -0.052), (0.152, -0.044), (0.141, -0.044), (0.141, -0.032), (0.152, -0.032),
            (0.152, -0.024), (0.090, -0.024), (0.086, -0.004), (0.060, 0.012), (0.05, 0.02)]
    b.lathe(disc, M, 'disc', segs=48)
    for k in range(30):
        a = 2 * math.pi * k / 30
        b.box((0.016, 0.004, 0.012), M @ RZ(a) @ T(0.146, 0, -0.038) @ RZ(0.5), 'disc')
    b.done(sharp=35)
    # caliper + upright (steer, do not spin)
    cnode = MB('caliper_' + tag)
    ang = math.radians(150 if sy > 0 else 30)           # behind the axle at the front, ahead at the rear
    cc = c + Vector((-sx * 0.038, math.cos(ang) * 0.128, math.sin(ang) * 0.128))
    Mc = T(cc) @ RX(ang - math.pi / 2)
    cnode.box((0.085, 0.150, 0.068), Mc, 'caliper', bevel=0.010)
    for dy in (-0.045, 0.045):
        cnode.cyl(0.008, 0.008, 0.09, Mc @ T(0, dy, 0.0) @ RY(math.pi / 2), 'metal_dark', segs=8)
    cnode.box((0.045, 0.085, 0.27), T(c + Vector((-sx * 0.085, 0, 0.01))), 'metal_dark', bevel=0.012)
    cnode.cyl(0.052, 0.052, 0.07, T(c + Vector((-sx * 0.055, 0, 0))) @ Z2X, 'metal_dark', segs=20)
    cnode.done(sharp=35)


def suspension():
    b = MB('underbody')
    for tag, (sx, sy) in WHEELS.items():
        c = Vector((sx * XW, sy * YW, ZW))
        top = Vector((sx * 0.565, sy * YW - 0.02 * sy, 0.70 if sy > 0 else 0.76))
        bot = c + Vector((-sx * 0.10, 0, 0.11))
        ax = (top - bot).normalized()
        b.tube([bot, bot + ax * 0.22], 0.028, 'metal_bright', segs=14)
        b.tube([bot + ax * 0.22, top], 0.012, 'metal_dark', segs=8)
        # coil spring
        Ma = T(bot + ax * 0.19) @ align_z(ax)
        pts = [Ma @ Vector((0.058 * math.cos(t), 0.058 * math.sin(t), 0.20 * t / (2 * math.pi * 6)))
               for t in np.linspace(0, 2 * math.pi * 6, 72)]
        b.tube(pts, 0.0068, 'metal_dark', segs=6)
        b.cyl(0.066, 0.066, 0.012, T(bot + ax * 0.185) @ align_z(ax), 'metal_dark', segs=20)
        # arms, driveshaft, track rod
        hub = c + Vector((-sx * 0.09, 0, -0.105))
        for dy in (-0.16, 0.14):
            b.tube([hub, Vector((sx * 0.27, sy * YW + dy, 0.235))], 0.016, 'metal_dark', segs=8)
        b.tube([c + Vector((-sx * 0.06, 0, 0)), Vector((sx * 0.16, sy * YW, ZW + 0.01))], 0.017, 'metal_dark', segs=10)
        b.tube([c + Vector((-sx * 0.09, -0.11 * sy, 0.0)), Vector((sx * 0.22, sy * YW - 0.13 * sy, ZW + 0.0))], 0.009, 'metal_bright', segs=6)
        b.sphere(0.075, T(Vector((sx * 0.02 * 0, sy * YW, ZW + 0.02))), 'metal_dark', u=14, v=8, scale=(1.6, 1.0, 1.0))
        # wheel well liner
        R = D.RA + 0.02
        P = []
        xo = 0.80
        for a in np.linspace(math.radians(-25), math.radians(205), 26):
            yy = sy * YW + R * math.cos(a); zz = max(0.214, ZW + R * math.sin(a))          # never below the sill
            sp, _ = side_pt(sx, yy, zz)
            if sp is not None:
                xo = abs(sp.x) - 0.012          # the liner stops just inside the body skin
            P.append([(sx * xx, yy, zz) for xx in (0.46, 0.62, min(0.78, xo - 0.04), xo)])
        b.grid(P, 'underbody').orient_last(lambda q, c=c: Vector((0, c.y - q.y, c.z - q.z)))
        P = [[(sx * 0.46, sy * YW + yy, zz) for yy in (-R, 0, R)] for zz in (0.18, 0.5, ZW + R)]
        b.grid(P, 'underbody').orient_last(lambda q, sx=sx: Vector((sx, 0, 0)))
    # floor, sump guard, exhaust
    P = [[(xx * w, yy, 0.205) for xx in (-1, 0, 1)] for yy, w in ((-2.08, 0.46), (-1.95, 0.61), (-1.7, 0.70), (-0.85, 0.74), (0.0, 0.74), (0.88, 0.74))]
    b.grid(P, 'underbody').orient_last(lambda q: Vector((0, 0, -1)))
    P = [[(xx, yy, 0.178 + 0.085 * fl(sstep(1.80, 2.06, yy))) for xx in (-0.58, -0.3, 0, 0.3, 0.58)]
         for yy in np.linspace(0.90, 2.06, 9)]
    b.grid(P, 'metal_bright').orient_last(lambda q: Vector((0, 0, -1)))
    for xx in (-0.5, -0.25, 0, 0.25, 0.5):
        for yy in (1.0, 1.9):
            b.cyl(0.011, 0.011, 0.006, T((xx, yy, 0.176 + (0.02 if yy > 1.8 else 0))), 'metal_dark', segs=6)
    b.tube([(0.22, 0.6, 0.20), (0.24, -0.6, 0.19), (0.34, -1.25, 0.25), (0.46, -1.75, 0.218), (0.47, -2.0, 0.218)], 0.036, 'metal_dark', segs=10)
    b.tube([(0.46, -1.55, 0.225), (0.46, -1.98, 0.222)], 0.085, 'metal_dark', segs=18, squash=(0.8, 1.3))
    Mt = T((0.47, -2.232, 0.222)) @ RX(math.pi / 2)
    b.lathe([(0.050, -0.30), (0.0575, -0.27), (0.0580, -0.02), (0.0610, -0.006), (0.0605, 0.0015), (0.0560, 0.002), (0.0535, -0.004)], Mt, 'metal_bright', segs=36)
    b.lathe([(0.0535, -0.004), (0.0530, -0.16), (0.001, -0.17)], Mt, 'underbody', segs=36)
    INFO['exhaust'] = [Vector((0.47, -2.24, 0.222))]
    b.done(sharp=40)


# ------------------------------------------------------------------ lamps
CUT = 0.6120                        # where the clear cover of the head lamp ends (x)


def lamps():
    b = MB('lamps'); g = MB('lamps_glass')
    # backing behind the flush lenses (copy of the lens offset inward)
    me = body.KEEP.get('lampglass')
    if me is not None:
        bm = bmesh.new(); bm.from_mesh(me)
        cn = bm.verts.layers.float_vector.get('cn')
        n0 = len(b.bm.faces)
        for f in bm.faces:
            c = f.calc_center_median()
            front = c.y > 0
            x = abs(c.x)
            vs = []
            for v in f.verts:
                if front:
                    p = v.co + Vector((0, -0.050, 0)) - Vector(v[cn]) * 0.004
                else:
                    p = v.co - Vector(v[cn]) * 0.022          # dark housing floor behind the tail lenses
                vs.append(b.bm.verts.new(p))
            nf = b.bm.faces.new(vs)
            mat = 'trim'                                     # dark housing, front and rear
            nf.material_index = b.mi(mat); nf.smooth = True; nf[b.born] = 1
        bm.free()
        bmesh.ops.remove_doubles(b.bm, verts=b.bm.verts, dist=1e-5)
        b.adopt()
    for sx in (1, -1):
        # headlamp: dark housing, a round main lamp in the round end, a second bowl beside it, indicator in the slim end
        for cx, R, z0 in ((0.3730, 0.0400, 0.6335), (0.4760, 0.0365, 0.6375), (0.5660, 0.0340, 0.6410)):
            p, n = front_pt(sx * cx, z0)
            ax = (Vector((sx * 0.10, 1, 0.10))).normalized()
            M = T(p - Vector((0, 0.030, 0))) @ align_z(ax)
            rows = [(R, 0.012), (R * 0.80, -0.006), (R * 0.56, -0.017), (0.010, -0.024)]; NF = 14                  # flat facets, each row turned by half a step: a sparkling bowl, no big mirror
            pt = lambda k, a: M @ Vector((rows[k][0] * math.cos(a), rows[k][0] * math.sin(a), rows[k][1])); da = math.pi / NF
            for k in range(3):
                for i in range(NF):
                    a = 2 * da * (i + 0.5 * k); q0, q1 = [pt(k, a - da), pt(k, a + da)], [pt(k + 1, a - da), pt(k + 1, a), pt(k + 1, a + da)]
                    b.grid([[q0[0], q0[0].lerp(q0[1], 0.5), q0[1]], q1], 'lamp_reflector').orient_last(lambda c, q=p: (q + Vector((0, 0.05, 0))) - c)
            b.lathe([(R - 0.0002, 0.0125), (R + 0.0020, 0.0140), (R + 0.0035, 0.0115), (R + 0.0035, -0.010)], M, 'metal_bright', segs=36)
            b.lathe([(0.0135, -0.018), (0.0125, -0.008), (0.0090, -0.002), (0.0005, 0.0005)], M, 'lamp_head', segs=16)
            if cx < 0.5:
                INFO['head'].append(p)
        # indicator: ribbed amber cell with a round inner end, follows the corner; a dark frame stands round it
        XA, XB, NX = 0.6235, 0.7850, 30; P = []
        half = lambda x: (0.0295 - 0.0085 * (x - XA) / (XB - XA)) * math.sqrt(max(0.0, 1 - max(0.0, 1 - (x - XA) / 0.026) ** 2)) * (1 - 0.55 * max(0.0, (x - XB + 0.022) / 0.022) ** 2)
        mid = lambda x: 0.6435 + 0.0045 * (x - XA) / (XB - XA)
        def cell(x, z, d):
            p, n = front_pt(sx * x, z)
            if p is None or p.y < 1.78: p = Vector((sx * x, 1.78, z)); n = Vector((sx, 0.2, 0)).normalized()
            return p - n * d
        xs = [XA + (XB - XA) * (i / NX) ** 1.15 for i in range(NX + 1)]
        for j in range(7): P.append([cell(x, mid(x) + max(half(x), 0.0004) * (j / 3 - 1), 0.0050 + (0.0024 if i % 2 else -0.0008) + 0.006 * abs(j / 3 - 1) ** 6) for i, x in enumerate(xs)])
        rim_ = [cell(x, mid(x) + half(x), 0.0036) for x in xs] + [cell(x, mid(x) - half(x), 0.0036) for x in xs[::-1]]
        b.tube(rim_, 0.0022, 'metal_bright', segs=6, caps=False)
        b.grid(P, 'lamp_indicator').orient_last(lambda c: Vector((sx * 0.5, 1.0, 0.1)))
        # the game lights the whole clear cover together with the head lamps: it ends before the amber cell, at a dark post
        post = []
        for k in range(9):
            q, n = front_pt(sx * CUT, 0.6435 + 0.0300 * (k / 4 - 1)); post.append(q - n * 0.0022)
        b.tube(post, 0.0034, 'trim', segs=8)
        # tail lamps: ribbed coloured cells set into the dark housing, one smooth clear lens over them; their outline follows the lens
        for x0, x1, mat, vert in ((0.402, 0.470, 'lamp_reverse', False), (0.477, 0.640, 'lamp_brake', True),
                                  (0.647, 0.735, 'lamp_tail', True), (0.742, 0.806, 'lamp_indicator', False)):
            chamber(b, sx, x0, x1, mat, vert)
        p, _ = rear_pt(sx * 0.56, 0.807); INFO['brake'].append(p)
        # the two giant lamps in the bumper: black bowl rim, deep reflector, hooded bulb, domed and fluted glass
        for cx, cz in body.DL:
            p, n = front_pt(sx * cx, cz)
            ax = Vector((sx * 0.13, 1, 0.0)).normalized()
            M = T(p + ax * 0.004) @ align_z(ax)
            R = body.DLR - 0.013
            b.lathe([(R + 0.0100, -0.085), (R + 0.0100, 0.0105), (R + 0.0080, 0.0150), (R + 0.0030, 0.0165), (R - 0.0010, 0.0140), (R - 0.0020, 0.006)], M, 'metal_dark', segs=56)
            b.lathe([(R - 0.001, 0.007), (R * 0.95, -0.010), (R * 0.82, -0.034), (R * 0.62, -0.054), (R * 0.38, -0.066), (0.014, -0.071)], M, 'lamp_reflector', segs=48).orient_last(lambda c, q=p + ax * 0.10: q - c)
            b.cyl(0.0110, 0.0085, 0.042, M @ T(0, 0, -0.050), 'lamp_drive', segs=14)
            b.lathe([(0.0200, -0.030), (0.0205, -0.014), (0.0170, -0.006), (0.0005, -0.002)], M, 'metal_bright', segs=20)
            for a in (0.0, 2.094, 4.189):
                b.tube([M @ Vector((0.016 * math.sin(a), 0.016 * math.cos(a), -0.020)), M @ Vector(((R - 0.004) * math.sin(a), (R - 0.004) * math.cos(a), 0.000))], 0.0021, 'metal_bright', segs=6)
            lens = [(R - 0.0015, 0.0085), (R * 0.93, 0.0150), (R * 0.78, 0.0225), (R * 0.58, 0.0290), (R * 0.36, 0.0330), (R * 0.15, 0.0348), (0.0005, 0.0350)]
            g.lathe(lens, M, 'lamp_glass', segs=48)
            INFO['drive'].append(p + ax * 0.03)
    b.done(sharp=40); g.done(sharp=60)
    cover = body.KEEP['lampglass']; bm = bmesh.new(); bm.from_mesh(cover); n0 = len(bm.faces)
    for sx in (1, -1):
        fs = [f for f in bm.faces if f.calc_center_median().y > 0]
        geom = fs + list({e for f in fs for e in f.edges}) + list({v for f in fs for v in f.verts})
        bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-6, plane_co=(sx * CUT, 0, 0), plane_no=(sx, 0, 0), clear_outer=True)
    bm.to_mesh(cover); print('lamp cover faces', n0, '->', len(bm.faces)); bm.free()
    # the returns round the lenses are seen from inside the lamp: turn them to face it; at the tail they are
    # dark housing, not chrome
    for me in body.PARTS.get('lamps', []):
        if me.name.startswith('lampglass'):
            me.materials.append(get_mat('trim')); ti = len(me.materials) - 1
            bm = bmesh.new(); bm.from_mesh(me)
            cnl = bm.verts.layers.float_vector.get('cn')
            for f in bm.faces:
                f.material_index = ti
                f.normal_flip()
            if cnl:
                for v in bm.verts:
                    v[cnl] = -Vector(v[cnl])
            bm.to_mesh(me); bm.free()


def chamber(b, sx, x0, x1, mat, vertical, depth=0.012, pitch=0.012, amp=0.002, inset=0.0075):
    """One cell of a tail lamp: a softly ribbed panel following the tail surface, set back behind the lens; it ends
    where the outline of the lens (a capsule, see body.TLA) ends."""
    A, B = body.TLA, body.TLB
    def lim(x):
        lo = hi = None
        t = max(0.0, min(1.0, (x - A[0]) / (B[0] - A[0]))); zc = A[1] + (B[1] - A[1]) * t; r = A[2] + (B[2] - A[2]) * t - inset
        h = math.sqrt(max(r * r - max(0.0, A[0] - x) ** 2, 1e-6))
        return zc - h, zc + h
    cols = max(8, int(round((x1 - x0) / (pitch / 2)))); rows = 4 if vertical else 16
    P = []
    for j in range(rows + 1):
        row = []
        for i in range(cols + 1):
            x = x0 + (x1 - x0) * i / cols
            z0, z1 = lim(x); z = z0 + (z1 - z0) * j / rows
            p, n = rear_pt(sx * x, z)
            if p is None:
                row.append(None); continue
            if n.y > 0:
                n = -n
            k = i if vertical else j
            row.append(p - n * (depth + (amp if k % 2 else -amp)))
        P.append(row)
    ok = [i for i in range(cols + 1) if all(r[i] is not None for r in P)]
    if len(ok) < 2:
        return
    P = [[r[i] for i in ok] for r in P]
    b.grid(P, mat).orient_last(lambda c: Vector((sx * 0.4, -1.0, 0.0)))


# ------------------------------------------------------------------ nose / tail furniture
def nose_tail():
    b = MB('bumper_F')
    # grille mesh, intake mesh, intercooler
    def strip(x0, x1, z0, z1, back, mat, nx=12, nz=2, node=b, uvs=40.0):
        P = []
        for zz in np.linspace(z0, z1, nz + 1):
            row = []
            for xx in np.linspace(x0, x1, nx + 1):
                p, _ = front_pt(xx, min(max(zz, 0.24), 0.70))
                if p is None:
                    p = Vector((xx, 2.0, zz))
                row.append((xx, p.y - back, zz))
            P.append(row)
        node.grid(P, mat, uvfn=lambda co: (co.x * uvs, co.z * uvs))
    bb = MB('body')
    strip(-0.285, 0.285, 0.596, 0.672, 0.030, 'mesh', node=bb)
    strip(-0.285, 0.285, 0.596, 0.672, 0.066, 'underbody', node=bb)
    for sx in (-1, 1):                                     # one thin bright bar on each side of the crystal
        P = [front_pt(sx * x, 0.6335)[0] - Vector((0, 0.012, 0)) for x in np.linspace(0.046, 0.262, 8)]
        b2 = bb; b2.tube(P, 1.0, 'metal_bright', segs=8, squash=(0.0036, 0.0060))
    p, n = front_pt(0, 0.6335)
    crystal(bb, T(p + Vector((0, 0.002, 0))) @ align_z(Vector((0, 1, 0.22))), 0.0315, 'metal_bright', h=0.0042, w=0.0030, base='trim')
    strip(-0.325, 0.325, 0.232, 0.424, 0.024, 'mesh')
    for sx in (-1, 1):
        strip(sx * 0.690 - 0.024, sx * 0.690 + 0.024, 0.300, 0.482, 0.030, 'mesh', nx=2)
        strip(sx * 0.690 - 0.024, sx * 0.690 + 0.024, 0.300, 0.482, 0.060, 'underbody', nx=2)
    # intercooler core + end tanks
    p, _ = front_pt(0, 0.36)
    y0 = p.y - 0.105
    for k in range(13):
        zz = 0.272 + k * 0.0138
        b.box((0.50, 0.03, 0.007), T((0, y0, zz)), 'metal_bright')
    b.box((0.50, 0.012, 0.185), T((0, y0 - 0.012, 0.355)), 'metal_dark')
    for sx in (-1, 1):
        b.box((0.05, 0.05, 0.19), T((sx * 0.275, y0 - 0.005, 0.355)), 'metal_bright', bevel=0.012)
    b.box((0.66, 0.01, 0.22), T((0, y0 - 0.03, 0.355)), 'underbody')
    # front plate
    w, h = 0.46, 0.10
    Mp, yo, tb = plate_frame(front_pt, 0.505, w + 0.01, h + 0.008, 1.0)
    b.box((w + 0.01, tb, h + 0.008), Mp @ T(0, yo - tb / 2, 0), 'trim')
    yq = yo + 0.0008
    b.quad([Mp @ Vector((w / 2, yq, -h / 2)), Mp @ Vector((-w / 2, yq, -h / 2)), Mp @ Vector((-w / 2, yq, h / 2)), Mp @ Vector((w / 2, yq, h / 2))],
           'plate', uvs=[(0, 0.5), (1, 0.5), (1, 1), (0, 1)])
    # tow strap (front), splitter lip
    loop = [(0.245 + 0.028 * math.cos(t), 2.07 + 0.0, 0.205 + 0.045 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 14)]
    b.tube(loop, 0.007, 'caliper', segs=6, caps=False)
    lip = []
    for xx in np.linspace(-0.72, 0.72, 31):
        pp, _ = front_pt(xx, 0.232)
        lip.append((xx, (pp.y if pp else 1.9) + 0.014, 0.206))
    b.tube(lip, 1.0, 'trim', segs=8, squash=(0.012, 0.022))
    b.done(sharp=40)
    # cowl: washer jets, bonnet pins, scoop, louvres on the bonnet
    bn = MB('bonnet')
    for sx in (-1, 1):
        x, y = sx * 0.46, 1.86
        z = fl(D.T_low(x, y))
        bn.cyl(0.021, 0.021, 0.004, T((x, y, z + 0.002)), 'metal_bright', segs=20)
        bn.cyl(0.004, 0.004, 0.022, T((x, y, z + 0.012)), 'metal_bright', segs=8)
        bn.tube([(x - 0.02, y, z + 0.016), (x + 0.024, y, z + 0.016)], 0.0018, 'metal_dark', segs=5)
        x, y = sx * 0.27, 0.985
        bn.box((0.03, 0.018, 0.008), T((x, y, fl(D.T_low(x, y)) + 0.003)), 'trim', bevel=0.003)
        vent(bn, sx)
    scoop(bn, D.T_low, 0.0, 1.420, 0.960, 0.238, 0.074, 'paint')
    bn.done(sharp=40)
    # roof vent, aerials
    bb2 = bb
    scoop(bb2, D.T_roof, 0.0, -0.10, -0.40, 0.135, 0.046, 'paint')
    for x, ln in ((-0.41, 0.42), (0.41, 0.26)):
        y = -0.985; z = fl(D.T_roof(x, y))
        bb2.cyl(0.018, 0.012, 0.014, T((x, y, z + 0.006)), 'trim', segs=12)
        bb2.tube([(x, y, z + 0.01), (x, y - ln * 0.26, z + ln)], 0.0022, 'metal_dark', segs=5)
    # rear: plate, badge, tow eye, boot lip
    bt = MB('bootlid')
    w, h = 0.52, 0.11
    Mp, yo, tb = plate_frame(rear_pt, 0.785, w + 0.01, h + 0.008, -1.0)
    bt.box((w + 0.01, tb, h + 0.008), Mp @ T(0, yo + tb / 2, 0), 'trim')
    yq = yo - 0.0008
    bt.quad([Mp @ Vector((-w / 2, yq, -h / 2)), Mp @ Vector((w / 2, yq, -h / 2)), Mp @ Vector((w / 2, yq, h / 2)), Mp @ Vector((-w / 2, yq, h / 2))],
            'plate', uvs=[(0, 0), (1, 0), (1, 0.5), (0, 0.5)])
    p, n = rear_pt(0.0, 0.888)
    crystal(bt, T(p + n * 0.003) @ align_z(n), 0.022, 'metal_bright', h=0.0030, w=0.0023, base='trim')
    bt.done(sharp=40)
    br = MB('bumper_R')
    loop = [(-0.30 + 0.028 * math.cos(t), -2.17, 0.245 + 0.045 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 14)]
    br.tube(loop, 0.007, 'caliper', segs=6, caps=False)
    br.done()
    bb.done(sharp=40)


def vent(b, sx):
    """hot air outlet beside the scoop: a slanted slot with round ends, four blades standing in it"""
    cx, cy, L, W = sx * 0.425, 1.335, 0.130, 0.052           # half length, half width
    ax = Vector((-sx * 0.30, 1.0, 0)).normalized(); ay = Vector((-ax.y, ax.x, 0))
    def at(u, v, up=0.0):
        x, y = cx + ax.x * u + ay.x * v, cy + ax.y * u + ay.y * v
        return Vector((x, y, fl(D.T_low(x, y)) + up))
    n = 12; edge = []
    for e in (1, -1):
        for k in range(n + 1):
            a = -math.pi / 2 + math.pi * k / n
            edge.append((e * (L - W) + e * W * math.cos(a), e * W * math.sin(a)))
    edge.append(edge[0])
    P = [[at(u * f, v * f, 0.0016) for u, v in edge] for f in (1.0, 0.6, 0.02)]
    b.grid(P, 'underbody').orient_last(lambda c: Vector((0, 0, 1)))
    b.tube([at(u, v, 0.0022) for u, v in edge], 1.0, 'trim', segs=8, caps=False, squash=(0.0052, 0.0052))
    for u in (-0.088, -0.044, 0.0, 0.044, 0.088):
        hw = W if abs(u) < L - W else math.sqrt(max(W * W - (abs(u) - (L - W)) ** 2, 1e-6))
        rows = [[at(u + du, v, up) for v in np.linspace(-hw + 0.004, hw - 0.004, 6)] for du, up in ((0.018, 0.002), (0.004, 0.0105), (-0.012, 0.0125), (-0.013, 0.0105), (0.002, 0.0080), (0.014, 0.0005))]
        b.grid(rows, 'trim')


def plate_frame(ptfn, zc, w, h, out):
    """Frame of a flat plate lying on the nose (out=+1) or tail (out=-1): x right, z up the panel, y forward.
    Returns (matrix, local y of the plate's outer face, backing thickness): the outer face clears the panel
    by 5 mm at its closest point and the backing reaches the panel at its furthest."""
    pt = ptfn(0, zc + h / 2)[0]; pb = ptfn(0, zc - h / 2)[0]
    up = (pt - pb).normalized()
    X = Vector((1, 0, 0)); Y = up.cross(X).normalized()
    c = (pt + pb) * 0.5
    M = Matrix(((X.x, Y.x, up.x, c.x), (X.y, Y.y, up.y, c.y), (X.z, Y.z, up.z, c.z), (0, 0, 0, 1)))
    Mi = M.inverted()
    ds = []
    for i in range(7):
        for j in range(5):
            x = (-0.5 + i / 6) * w; z = zc + (-0.5 + j / 4) * h
            p = ptfn(x, z)[0]
            if p is not None:
                ds.append((Mi @ p).y * out)
    dmax, dmin = max(ds), min(ds)
    return M, out * (dmax + 0.005), (dmax - dmin) + 0.009


def scoop(b, Tf, cx, y_front, y_rear, hw, h, mat):
    """Forward-facing scoop on a top surface: closed arch shell, lip, dark throat. Paint comes from the panel below."""
    L = y_front - y_rear
    nt = 18
    VS = [0.0, 0.04, 0.09, 0.15, 0.22, 0.30, 0.39, 0.48, 0.57, 0.66, 0.75, 0.83, 0.90, 0.95, 0.985]
    surf = lambda x, y: fl(Tf(x, y))

    def wid(v): return hw * (1 - v ** 3.2) ** 0.5
    def hgt(v):
        if v < 0.22:
            return h * (0.80 + 0.20 * math.sin(math.pi / 2 * v / 0.22))
        return h * (1 - ((v - 0.22) / 0.78) ** 2.2)

    def arch(y, w, hz, lift=0.0008):
        row = []
        for k in range(nt + 1):
            a = math.pi * k / nt
            c, sn = math.cos(a), math.sin(a)
            x = cx + w * (1 if c >= 0 else -1) * abs(c) ** 0.85
            row.append((x, y, surf(x, y) + lift + hz * sn ** 0.9))
        return row

    out = lambda c: Vector((c.x - cx, 0.0, c.z - surf(cx, c.y) + 0.004))
    top = lambda co: (Vector(co), Vector((0, 0, 1)))
    P = [arch(y_front - L * v, wid(v), hgt(v)) for v in VS]
    yt = y_rear
    P.append([(cx + (x - cx) * 0.55, yt, surf(cx + (x - cx) * 0.55, yt) + 0.0008) for x, _, _ in P[-1]])
    b.grid(P, mat).orient_last(out).anchor_last(top)
    # skirt under the base so the shell never floats over the panel facets
    for side in (0, -1):
        edge = [r[side] for r in P]
        b.grid([edge, [(x, y, z - 0.006) for x, y, z in edge]], mat).orient_last(out).anchor_last(top)
    # mouth: lip, throat, back wall, floor
    t = 0.007
    lip_o = P[0]
    lip_i = arch(y_front, wid(0) - t, hgt(0) - t)
    b.grid([lip_o, lip_i], mat).orient_last(lambda c: Vector((0, 1, 0))).anchor_last(top)
    dth = min(0.10, 0.34 * L); vd = dth / L
    back = arch(y_front - dth, wid(vd) - t - 0.006, hgt(vd) - t - 0.004)
    b.grid([lip_i, back], 'underbody').orient_last(lambda c: -out(c))
    b.grid([back, [(x, y, surf(x, y) + 0.0012) for x, y, _ in back]], 'underbody').orient_last(lambda c: Vector((0, 1, 0)))
    fa = [(x, y_front + 0.004, surf(x, y_front + 0.004) + 0.0012) for x, _, _ in lip_i]
    fb = [(x, y, surf(x, y) + 0.0012) for x, y, _ in back]
    b.grid([fa, fb], 'underbody').orient_last(lambda c: Vector((0, 0, 1)))


# ------------------------------------------------------------------ mirrors, wing, wipers, handles, flaps
def mirrors():
    for tag, sx in (('L', -1), ('R', 1)):
        b = MB('mirror_' + tag)
        root = Vector((sx * 0.792, 0.500, 0.925))
        NODE_ORIGIN['mirror_' + tag] = root
        head = Vector((sx * 0.928, 0.515, 1.004))
        b.tube([root, root + Vector((sx * 0.05, 0.005, 0.045)), head + Vector((-sx * 0.03, 0, -0.035))], 0.013, 'trim', segs=8, squash=(1.0, 1.8))
        b.box((0.05, 0.11, 0.07), T(root + Vector((-sx * 0.012, 0.01, 0.02))), 'trim', bevel=0.012)
        # housing: a drop with a flat back, rounded-rectangular in section; the glass sits inside its black rim
        Mh = T(head) @ RZ(sx * -0.16); n = 32
        def ring(d, f, flat=0.0):
            out = []
            for k in range(n):
                a = 2 * math.pi * k / n; c, q = math.cos(a), math.sin(a)
                out.append(Mh @ Vector((0.093 * f * math.copysign(abs(c) ** 0.72, c), d - 0.020, 0.056 * f * math.copysign(abs(q) ** 0.78, q) + 0.010 * (1 - f))))
            return out + out[:1]
        ctr = Mh @ Vector((0, 0.02, 0)); outw = lambda c: c - ctr; back = (Mh.to_3x3() @ Vector((0, -1, 0))).normalized()
        b.grid([ring(d, f) for d, f in ((0.000, 0.965), (0.0035, 0.992), (0.014, 1.0), (0.036, 0.975), (0.060, 0.900), (0.082, 0.765), (0.098, 0.580), (0.108, 0.360), (0.112, 0.020))], 'paint').orient_last(outw)
        b.grid([ring(0.000, 0.965), ring(0.0005, 0.915), ring(0.006, 0.900)], 'trim').orient_last(lambda c: back)
        b.grid([ring(0.0055, 0.905), ring(0.0050, 0.60), ring(0.0048, 0.30), ring(0.0047, 0.004)], 'mirror').orient_last(lambda c: back)
        b.done(sharp=50)


def wing():
    """One tall blade whose ends curl down, on two feet that rise from the boot and sweep back in one curve."""
    b = MB('wing')
    org = Vector((0, -1.95, 0.99)); NODE_ORIGIN['wing'] = org
    zt, half, rc, drop, chord, yle, aoa = 1.232, 0.690, 0.060, 0.030, 0.232, -1.905, math.radians(9)
    def profile(ch, th=0.105):
        up, lo = [], []; N = 10
        for i in range(N + 1):
            s2 = 0.5 * (1 - math.cos(math.pi * i / N)); yt = 5 * th * (0.2969 * math.sqrt(s2) - 0.126 * s2 - 0.3516 * s2 ** 2 + 0.2843 * s2 ** 3 - 0.1036 * s2 ** 4) + 0.0022 * s2
            cam = -0.045 * 4 * s2 * (1 - s2); up.append((s2, cam + yt)); lo.append((s2, cam - yt))
        pr = up + lo[::-1][1:-1]; ca, sa = math.cos(aoa), math.sin(aoa)
        return [(-(s * ca - t * sa) * ch, (s * sa + t * ca) * ch) for s, t in pr]          # (backwards, outwards from the blade)
    path = []                                                                    # x, z, lean, share of the chord, set back
    for x in np.linspace(0, half - rc, 8): path.append((x, zt - 0.010 * (x / half) ** 2, 0.0, 1.0 - 0.05 * (x / half) ** 2, 0.012 * (x / half) ** 2))
    x0, z0 = path[-1][0], path[-1][1] - rc
    for a in np.linspace(0, math.radians(84), 8)[1:]: path.append((x0 + rc * math.sin(a), z0 + rc * math.cos(a), a, 0.95 - 0.10 * a, 0.012 + 0.012 * a))
    x1, z1, a1 = path[-1][0], path[-1][1], path[-1][2]
    for k in (0.5, 1.0): path.append((x1 + 0.004 * k, z1 - drop * k, a1, 0.80 - 0.06 * k, 0.034 + 0.010 * k))
    secs = []
    for x, z, a, k, sb in path: secs.append([Vector((x + math.sin(a) * n, yle - sb + y, z + math.cos(a) * n)) for y, n in profile(chord * k)])
    secs = [[Vector((-p.x, p.y, p.z)) for p in s] for s in secs[:0:-1]] + secs
    def fn():
        vs = [[b.bm.verts.new(p) for p in s] for s in secs]; n = len(secs[0])
        for i in range(len(secs) - 1):
            for j in range(n):
                j2 = (j + 1) % n; b.bm.faces.new([vs[i][j], vs[i + 1][j], vs[i + 1][j2], vs[i][j2]])
        b.bm.faces.new(vs[0][::-1]); b.bm.faces.new(vs[-1])
    b._run(fn, 'paint'); bmesh.ops.recalc_face_normals(b.bm, faces=b.last)
    b.tube([(x, yle - 0.012 * (x / half) ** 2 - chord * math.cos(aoa) + 0.002, zt + 0.0395 - 0.010 * (x / half) ** 2) for x in np.linspace(-0.60, 0.60, 13)], 1.0, 'trim', segs=6, squash=(0.0060, 0.0016))
    for sx in (-1, 1):                                                            # feet: broad at the root, slender in the middle, thick again under the blade
        x = sx * 0.445; surf = lambda yy: fl(D.T_low(x, yy))
        S = []                                                                   # t along the curve: front edge, rear edge
        F = [(-1.735, surf(-1.735) - 0.004), (-1.832, surf(-1.8) + 0.040), (-1.888, surf(-1.86) + 0.110), (-1.918, 1.150), (-1.935, zt - 0.006)]
        R = [(-2.030, surf(-2.030) - 0.004), (-1.992, surf(-2.0) + 0.040), (-2.002, surf(-2.0) + 0.110), (-2.040, 1.150), (-2.100, zt + 0.012)]
        def bez(P, t):
            Q = [Vector((p[0], p[1])) for p in P]
            n = len(Q) - 1; s = min(int(t * n), n - 1); u = t * n - s; g = lambda i: Q[max(0, min(n, i))]
            return 0.5 * ((2 * g(s)) + (g(s + 1) - g(s - 1)) * u + (2 * g(s - 1) - 5 * g(s) + 4 * g(s + 1) - g(s + 2)) * u * u + (3 * g(s) - g(s - 1) - 3 * g(s + 1) + g(s + 2)) * u ** 3)
        rings = []
        for t in np.linspace(0, 1, 17):
            f, r = bez(F, t), bez(R, t); th = 0.0095 + 0.012 * (1 - t) ** 5 ; ring = []
            for u, v in ((0.0, 0.0), (0.03, 0.62), (0.12, 0.95), (0.5, 1.0), (0.88, 0.95), (0.97, 0.62), (1.0, 0.0), (0.97, -0.62), (0.88, -0.95), (0.5, -1.0), (0.12, -0.95), (0.03, -0.62)):
                q = f.lerp(r, u); ring.append(Vector((x + th * v, q.x, q.y)))
            rings.append(ring)
        def fn2():
            vs = [[b.bm.verts.new(p) for p in s] for s in rings]; n = len(rings[0])
            for i in range(len(rings) - 1):
                for j in range(n):
                    j2 = (j + 1) % n; b.bm.faces.new([vs[i][j], vs[i][j2], vs[i + 1][j2], vs[i + 1][j]])
            b.bm.faces.new(vs[0]); b.bm.faces.new(vs[-1][::-1])
        b._run(fn2, 'paint'); bmesh.ops.recalc_face_normals(b.bm, faces=b.last)
        P = [[(x + sx * 0 + dx, y, surf_at(x + dx, y) + up) for dx, up in ((-0.034, 0.0), (-0.030, 0.0045), (0.030, 0.0045), (0.034, 0.0))] for y in np.linspace(-1.715, -2.050, 8)]
        b.grid(P, 'trim').orient_last(lambda c: Vector((0, 0, 1)))
    b.done(sharp=40)


def surf_at(x, y): return fl(D.T_low(x, y))


def wipers():
    def glass_pt(x, up):
        y = fl(D.gb_front(abs(x))) - up
        p, n = top_pt(x, y, 'gh')
        if p is None:
            return Vector((x, y, 0.95)), Vector((0, 0.5, 0.86))
        return p, n
    for tag, piv_x, x0, x1 in (('R', 0.47, 0.42, -0.06), ('L', -0.05, -0.10, -0.60)):
        b = MB('wiper_' + tag)
        py = fl(D.gb_front(abs(piv_x))) + 0.028
        piv = Vector((piv_x, py, fl(D.T_low(piv_x, py)) + 0.004))
        NODE_ORIGIN['wiper_' + tag] = piv
        b.cyl(0.016, 0.013, 0.02, T(piv + Vector((0, 0, 0.008))), 'trim', segs=12)
        pts = []
        for xx in np.linspace(x0, x1, 9):
            up = 0.060 + 0.05 * (xx - x0) / (x1 - x0) * -1 * 0 + 0.012
            p, n = glass_pt(xx, 0.07)
            pts.append(p + n * 0.012)
        b.tube(pts, 1.0, 'trim', segs=6, squash=(0.008, 0.005))
        mid = pts[4]
        b.tube([piv + Vector((0, 0, 0.018)), piv + Vector((-0.06, -0.035, 0.03)), mid + Vector((0, 0, 0.012))], 1.0, 'trim', segs=6, squash=(0.006, 0.009))
        b.tube([pts[2] + Vector((0, 0, 0.008)), mid + Vector((0, 0, 0.013)), pts[6] + Vector((0, 0, 0.008))], 0.004, 'trim', segs=5)
        b.done(sharp=45)


def handles_trim():
    for tag, sx, ys in (('FL', -1, (-0.470, 0.50, -0.575)), ('FR', 1, (-0.470, 0.50, -0.575))):
        b = MB('door_' + tag)
        yh, ya, yb2 = ys
        zh = fl(D.z_sh(yh)) - 0.085
        p, n = side_pt(sx, yh, zh)
        if p is not None:
            zx = Vector(n).normalized(); yx = Vector((0, 1, 0)); yx = (yx - zx * yx.dot(zx)).normalized(); xx = yx.cross(zx)
            M = T(p) @ Matrix((xx, yx, zx)).transposed().to_4x4()
            b.box((0.034, 0.125, 0.006), M @ T(0, 0, 0.001), 'trim', bevel=0.002)
            b.box((0.022, 0.10, 0.012), M @ T(0.0, 0, 0.005) @ RY(0.0), 'trim', bevel=0.004)
            b.cyl(0.007, 0.007, 0.003, M @ T(-0.0, -0.085, 0.002), 'metal_bright', segs=10)
        # belt weatherstrip
        pts = []
        for yy in np.linspace(ya, yb2, 14):
            xg = fl(D.gb_side(yy)) + 0.006
            pts.append((sx * xg, yy, fl(D.T_low(xg, yy)) + 0.004))
        b.tube(pts, 1.0, 'trim', segs=6, squash=(0.007, 0.011))
        b.done(sharp=45)


def flaps():
    import layout
    W, H, t = 0.25, 0.285, 0.007
    nk, ni = 6, 4
    u0, v0, u1, v1 = layout.FLAPS
    e = 3.0 / 4096
    for tag, (sx, sy) in WHEELS.items():
        b = MB('flap_' + tag)
        y = sy * YW - 0.405
        top = Vector((sx * 0.775, y, 0.372))
        NODE_ORIGIN['flap_' + tag] = top

        def pt(u, s_, off):
            yy = y - 0.026 * s_ - 0.034 * s_ * s_ + 0.007 * (1 - u * u) * s_ + off      # hangs back with a kick and a slight bow
            return (top.x + u * W / 2, yy, top.z - H * s_)

        def sheet(off, us=None, ss=None):
            us = us or [-1 + 2 * i / ni for i in range(ni + 1)]
            ss = ss or [k / nk for k in range(nk + 1)]
            return [[pt(u, s_, off) for u in us] for s_ in ss]

        fr = sheet(t / 2); bk = sheet(-t / 2)
        b.grid(fr, 'flap').orient_last(lambda c: Vector((0, 1, 0)))
        b.grid(bk, 'flap').orient_last(lambda c: Vector((0, -1, 0)))
        b.grid([fr[-1], bk[-1]], 'flap').orient_last(lambda c: Vector((0, 0, -1)))
        for side in (0, -1):
            b.grid([[r[side] for r in fr], [r[side] for r in bk]], 'flap').orient_last(lambda c: Vector((c.x - top.x, 0, 0)))
        # printed panel on the face that looks back at the following camera (livery decal sheet, see layout.FLAPS)
        us = [sx * 0.52 + 0.095 * k for k in (-4, -2, 0, 2, 4)]; ss = [0.60, 0.675, 0.75]       # on the outer half: the bumper hides the inner one from the following camera
        pr = sheet(-t / 2 - 0.0009, us, ss)
        b.grid(pr, 'paint').orient_last(lambda c: Vector((0, -1, 0)))
        for f in b.last:
            for lp in f.loops:
                c = lp.vert.co
                uu = (c.x - top.x) / (W / 2); vv = (top.z - c.z) / H
                fu = (uu - us[0]) / (us[-1] - us[0]); fv = 1.0 - (vv - ss[0]) / (ss[-1] - ss[0])
                lp[b.uv].uv = (-1.0 - (u0 + e + (u1 - u0 - 2 * e) * fu), v0 + e + (v1 - v0 - 2 * e) * fv)
        b.box((0.25, 0.012, 0.025), T(top + Vector((0, 0.002, 0.0))), 'metal_dark')
        b.done(sharp=45)


def tail_details():
    b = MB('lamps')
    Rr = RX(math.pi / 2)        # local Z -> -Y (faces the rear)
    # high-mount brake light inside the rear window
    yb = fl(D.gr_rear(0.0)) - 0.035
    zb = fl(D.T_roof(0.0, yb)) - 0.085
    b.box((0.30, 0.03, 0.028), T((0, yb, zb)), 'trim', bevel=0.004)
    b.box((0.27, 0.004, 0.018), T((0, yb - 0.016, zb)), 'lamp_brake')
    b.done(sharp=40)

    br = MB('bumper_R')
    for sx in (1, -1):
        p, n = rear_pt(sx * 0.62, 0.500)
        if p is not None:
            ang = math.atan2(-n.x, -n.y)
            br.box((0.13, 0.010, 0.034), T(p + Vector((0, 0.001, 0))) @ RZ(-ang), 'trim', bevel=0.003)
            br.box((0.12, 0.006, 0.026), T(p + Vector((0, -0.004, 0))) @ RZ(-ang), 'lamp_tail')
    p, n = rear_pt(0.0, 0.33)
    br.box((0.17, 0.03, 0.062), T(p + Vector((0, 0.004, 0))), 'trim', bevel=0.006)
    br.box((0.15, 0.006, 0.045), T(p + Vector((0, -0.012, 0))), 'lamp_brake')
    lip = []
    for xx in np.linspace(-0.60, 0.60, 25):
        pp, _ = rear_pt(xx, 0.285)
        lip.append((xx, (pp.y if pp else -2.0) + 0.004, 0.262))
    br.tube(lip, 1.0, 'trim', segs=8, squash=(0.016, 0.02), scale=[max(0.12, min(1.0, (0.615 - abs(q[0])) / 0.07)) for q in lip])      # ends before the mud flaps, so that their print stays whole
    br.done(sharp=40)

    bt = MB('bootlid')
    for sx in (1, -1):
        p, n = rear_pt(sx * 0.10, 0.849)
        if p is not None:
            bt.box((0.05, 0.016, 0.012), T(p + Vector((0, -0.004, 0))), 'trim', bevel=0.003)
    p, n = rear_pt(0.0, 0.70)
    bt.cyl(0.013, 0.013, 0.006, T(p + Vector((0, -0.002, 0))) @ RX(math.pi / 2), 'metal_bright', segs=14)
    bt.cyl(0.008, 0.008, 0.008, T(p + Vector((0, -0.003, 0))) @ RX(math.pi / 2), 'metal_dark', segs=10)
    # small lip spoiler along the trailing edge of the boot lid
    P = []
    for xx in np.linspace(-0.60, 0.60, 33):                     # a soft lip that grows out of the lid and dies away before its ends
        yy = fl(D.rear_y(abs(xx))) + 0.100; k = (1 - (abs(xx) / 0.60) ** 6) ** 0.8 if abs(xx) < 0.5999 else 0.0
        S = lambda dy: fl(D.T_low(xx, yy + dy))
        P.append([(xx, yy + 0.080, S(0.080) - 0.0010), (xx, yy + 0.045, S(0.045) + 0.0035 * k), (xx, yy + 0.010, S(0.010) + 0.0130 * k), (xx, yy - 0.022, S(-0.022) + 0.0270 * k), (xx, yy - 0.034 - 0.006 * k, S(-0.034) + 0.0290 * k),
                  (xx, yy - 0.036 - 0.008 * k, S(-0.036) + 0.0240 * k - 0.001), (xx, yy - 0.034 - 0.001 * k, S(-0.036) + 0.0080 * k - 0.004), (xx, yy - 0.030, S(-0.030) - 0.012)])
    bt.grid(P, 'paint').orient_last(lambda c: Vector((0, -0.5 if c.y > fl(D.rear_y(abs(c.x))) + 0.07 else -1.0, 0.8)))
    bt.done(sharp=50)

    bb = MB('body')
    for sx in (1, -1):
        pts = []
        for yy in np.linspace(0.08, -0.98, 16):
            xr = fl(D.roof_side(yy)) - 0.050
            pts.append((sx * xr, yy, fl(D.T_roof(xr, yy)) + 0.002))
        bb.tube(pts, 1.0, 'trim', segs=6, squash=(0.0045, 0.011))
        p, n = side_pt(sx, 0.765, 0.790)
        if p is not None:
            bb.box((0.012, 0.055, 0.022), T(p), 'trim', bevel=0.003)
            bb.box((0.010, 0.045, 0.014), T(p + Vector((sx * 0.004, 0, 0))), 'lamp_indicator', bevel=0.003)
    bb.done(sharp=45)


def build_all():
    for tag in WHEELS:
        wheel(tag)
    suspension()
    lamps()
    nose_tail()
    mirrors()
    wing()
    wipers()
    handles_trim()
    flaps()
    tail_details()
