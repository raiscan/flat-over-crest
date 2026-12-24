"""Exterior detail parts and wheels of the Oni."""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix
import design as D
import body
from builder import *
from common import sstep, get_mat

fl = float
XW, YW, ZW = D.XW, D.YW, D.ZW
WHEELS = {'FL': (-1, 1), 'FR': (1, 1), 'RL': (-1, -1), 'RR': (1, -1)}
NODE_ORIGIN = {}


# ------------------------------------------------------------------ wheels
def wheel(tag):
    """Ten straight flat-topped spokes, a deep step to the rim, five nuts round a small cap."""
    sx, sy = WHEELS[tag]
    c = Vector((sx * XW, sy * YW, ZW))
    NODE_ORIGIN['wheel_' + tag] = c
    NODE_ORIGIN['caliper_' + tag] = c
    M = T(c) @ (Z2X if sx > 0 else RZ(math.pi) @ Z2X)
    b = MB('wheel_' + tag)
    tyre = [(0.190, -0.078), (0.197, -0.092), (0.224, -0.104), (0.262, -0.108), (0.294, -0.1045), (0.3105, -0.097),
            (0.3160, -0.086), (0.3170, -0.04), (0.3170, 0.0), (0.3170, 0.04), (0.3160, 0.086), (0.3105, 0.097),
            (0.294, 0.1045), (0.262, 0.108), (0.224, 0.104), (0.197, 0.092), (0.190, 0.078)]
    b.lathe(tyre, M, 'tyre', segs=64, uvrect=(0, 0, 1, 1))
    nb = 44
    for ri, z in enumerate((-0.071, -0.0245, 0.0245, 0.071)):
        for k in range(nb):
            a = 2 * math.pi * (k + (0.5 if ri % 2 else 0.0)) / nb
            skew = 0.25 if ri in (1, 2) else -0.2
            b.box((0.0085, 0.031, 0.035 if ri in (1, 2) else 0.032), M @ RZ(a) @ T(0.3203, 0, z) @ RX(skew * (1 if ri % 2 else -1)), 'tyre')
            b.pal((0.5, 0.5))
    rim = [(0.196, 0.074), (0.2020, 0.090), (0.2015, 0.0985), (0.1965, 0.1015), (0.1895, 0.0990), (0.1860, 0.0900), (0.1845, 0.0760),
           (0.1790, 0.0690), (0.1770, 0.0480), (0.1755, 0.0), (0.175, -0.090), (0.188, -0.097), (0.196, -0.091)]
    b.lathe(rim, M, 'rim', segs=56)
    hub = [(0.0800, 0.018), (0.0800, 0.0460), (0.0770, 0.0500), (0.0600, 0.0515), (0.0585, 0.0480), (0.0400, 0.0480)]
    b.lathe(hub, M, 'rim', segs=40)
    b.lathe([(0.0345, 0.0480), (0.0345, 0.0600), (0.0325, 0.0625), (0.0230, 0.0635), (0.0220, 0.0622), (0.0005, 0.0622)], M, 'metal_dark', segs=28)
    ns = 10
    rs = [0.070, 0.092, 0.118, 0.145, 0.168, 0.1830]
    face = [0.0490, 0.0520, 0.0580, 0.0655, 0.0730, 0.0790]                 # the spokes climb outwards to the edge
    half = [0.0150, 0.0122, 0.0112, 0.0112, 0.0122, 0.0150]
    deep = [0.030, 0.030, 0.027, 0.025, 0.024, 0.024]
    for k in range(ns):
        Mk = M @ RZ(2 * math.pi * k / ns)
        P = [[Mk @ Vector((r, y, z)) for y, z in ((-w * 0.72, f - d), (-w, f - 0.0042), (-w + 0.0032, f), (w - 0.0032, f), (w, f - 0.0042), (w * 0.72, f - d))]
             for r, f, w, d in zip(rs, face, half, deep)]
        mid = Mk @ Vector((0.12, 0, 0.040))
        b.grid(P, 'rim').orient_last(lambda q, m=mid, X=(Mk.to_3x3() @ Vector((1, 0, 0))): (q - m) - X * (q - m).dot(X))
    for k in range(5):
        a = 2 * math.pi * (k + 0.5) / 5
        b.cyl(0.0110, 0.0110, 0.004, M @ RZ(a) @ T(0.0490, 0, 0.0495), 'metal_dark', segs=12)
        b.cyl(0.0085, 0.0078, 0.018, M @ RZ(a) @ T(0.0490, 0, 0.0570), 'metal_bright', segs=6)
    b.cyl(0.0035, 0.0035, 0.03, M @ RZ(0.31) @ T(0.1740, 0, 0.078) @ RY(-0.9), 'metal_dark', segs=6)
    disc = [(0.086, -0.052), (0.156, -0.052), (0.156, -0.044), (0.143, -0.044), (0.143, -0.032), (0.156, -0.032),
            (0.156, -0.024), (0.090, -0.024), (0.086, -0.004), (0.060, 0.012), (0.05, 0.02)]
    b.lathe(disc, M, 'disc', segs=48)
    for k in range(30):
        b.box((0.016, 0.004, 0.012), M @ RZ(2 * math.pi * k / 30) @ T(0.149, 0, -0.038) @ RZ(0.5), 'disc')
    b.done(sharp=35)
    cnode = MB('caliper_' + tag)
    ang = math.radians(150 if sy > 0 else 30)           # behind the axle at the front, ahead at the rear
    cc = c + Vector((-sx * 0.038, math.cos(ang) * 0.130, math.sin(ang) * 0.130))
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
        top = Vector((sx * 0.500, sy * YW - 0.02 * sy, 0.72 if sy > 0 else 0.78))
        bot = c + Vector((-sx * 0.192, 0, 0.11))
        ax = (top - bot).normalized()
        b.tube([bot, bot + ax * 0.22], 0.028, 'metal_bright', segs=14)
        b.tube([bot + ax * 0.22, top], 0.012, 'metal_dark', segs=8)
        # coil spring
        Ma = T(bot + ax * 0.19) @ align_z(ax)
        pts = [Ma @ Vector((0.058 * math.cos(t), 0.058 * math.sin(t), 0.20 * t / (2 * math.pi * 6)))
               for t in np.linspace(0, 2 * math.pi * 6, 72)]
        b.tube(pts, 0.0068, 'caliper', segs=6)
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
            yy = sy * YW + R * math.cos(a); zz = ZW + R * math.sin(a)
            sp, _ = side_pt(sx, yy, zz)
            if sp is not None:
                xo = abs(sp.x) - 0.012          # the liner stops just inside the body skin
            P.append([(sx * xx, yy, zz) for xx in (0.46, 0.62, min(0.78, xo - 0.04), xo)])
        b.grid(P, 'underbody').orient_last(lambda q, c=c: Vector((0, c.y - q.y, c.z - q.z)))
        P = [[(sx * 0.46, sy * YW + yy, zz) for yy in (-R, 0, R)] for zz in (0.18, 0.5, ZW + R)]
        b.grid(P, 'underbody').orient_last(lambda q, sx=sx: Vector((sx, 0, 0)))
    # floor, sump guard, exhaust
    P = [[(xx * w, yy, 0.205) for xx in (-1, 0, 1)] for yy, w in ((-2.08, 0.70), (-1.68, 0.70), (-1.66, 0.60), (-0.85, 0.60), (-0.83, 0.74), (0.0, 0.74), (0.82, 0.74), (0.84, 0.60), (0.88, 0.60))]     # narrow between the wheels
    b.grid(P, 'underbody').orient_last(lambda q: Vector((0, 0, -1)))
    P = [[(xx, yy, 0.178 + 0.085 * fl(sstep(1.80, 2.06, yy))) for xx in (-0.45, -0.22, 0, 0.22, 0.45)]
         for yy in np.linspace(0.90, 2.06, 9)]
    b.grid(P, 'metal_bright').orient_last(lambda q: Vector((0, 0, -1)))
    for xx in (-0.42, -0.21, 0, 0.21, 0.42):
        for yy in (1.0, 1.9):
            b.cyl(0.011, 0.011, 0.006, T((xx, yy, 0.176 + (0.02 if yy > 1.8 else 0))), 'metal_dark', segs=6)
    b.tube([(0.22, 0.6, 0.20), (0.24, -0.6, 0.19), (0.34, -1.25, 0.25), (0.49, -1.75, 0.255), (0.50, -2.0, 0.262)], 0.036, 'metal_dark', segs=12)
    b.tube([(0.47, -1.55, 0.245), (0.48, -1.95, 0.255)], 0.080, 'metal_dark', segs=16, squash=(0.8, 1.3))
    Mt = T((0.50, -2.232, 0.272)) @ RX(math.pi / 2)
    b.lathe([(0.044, -0.20), (0.0535, -0.17), (0.0540, -0.004), (0.0520, 0.001), (0.0485, -0.002), (0.0475, -0.012)], Mt, 'metal_bright', segs=32)
    b.lathe([(0.0475, -0.012), (0.0470, -0.15), (0.001, -0.15)], Mt, 'underbody', segs=24).orient_last(lambda c, o=Mt @ Vector((0, 0, -0.05)): o - c)
    b.done(sharp=40)


# ------------------------------------------------------------------ lamps
EYES3 = ((0.650, 0.6480, 0.0395, 'lamp_head'), (0.505, 0.6310, 0.0305, 'lamp_head'), (0.380, 0.6190, 0.0205, 'lamp_head'))     # x, z, radius: three round lamps that shrink towards the nose


def patch(b, sx, quad, mat, depth, nu=8, nv=5, rib=0.0, crown=0.0):
    """Curved piece of a tail lamp between four corners (x, z) given bottom-left, bottom-right, top-right, top-left, set back behind the lens."""
    P = []
    for j in range(nv + 1):
        v = j / nv; row = []
        for i in range(nu + 1):
            u = i / nu; x = (quad[0][0] * (1 - u) + quad[1][0] * u) * (1 - v) + (quad[3][0] * (1 - u) + quad[2][0] * u) * v
            z = (quad[0][1] * (1 - u) + quad[1][1] * u) * (1 - v) + (quad[3][1] * (1 - u) + quad[2][1] * u) * v
            p, n = rear_pt(sx * x, z)
            if p is None: return
            n = n if n.y < 0 else -n
            row.append(p - n * (depth + (rib if (i + j) % 2 else -rib) - crown * math.sin(math.pi * u)))
        P.append(row)
    b.grid(P, mat).orient_last(lambda c: Vector((sx * 0.4, -1.0, 0.0)))


def lamps():
    b = MB('lamps'); g = MB('lamps_glass')
    # floor behind the flush lenses (a copy of the lens moved inwards)
    me = body.KEEP.get('lampglass')
    if me is not None:
        bm = bmesh.new(); bm.from_mesh(me)
        for sx in (1, -1): bmesh.ops.bisect_plane(bm, geom=[f for f in bm.faces if f.calc_center_median().x * sx > 0.6 and f.calc_center_median().y > 0] + list({e for f in bm.faces if f.calc_center_median().x * sx > 0.6 and f.calc_center_median().y > 0 for e in f.edges}) + list({v for f in bm.faces if f.calc_center_median().x * sx > 0.6 and f.calc_center_median().y > 0 for v in f.verts}), plane_co=(sx * 0.7215, 0, 0.660), plane_no=(0.9553, 0, sx * 0.2955))
        cn = bm.verts.layers.float_vector.get('cn')
        for f in bm.faces:
            c = f.calc_center_median(); front = c.y > 0; x = 0.725 + (abs(c.x) - 0.7215) * 0.9553 + (c.z - 0.660) * 0.2955; vs = []
            for v in f.verts:
                nn = Vector(v[cn]); w = fl(sstep(0.640, 0.735, abs(v.co.x))); vs.append(b.bm.verts.new(v.co + Vector((0, -0.046 * (1 - w), 0)) - nn * (0.004 + 0.010 * w) if front else v.co - nn * 0.026))      # follows the lens closely round the corner
            nf = b.bm.faces.new(vs)
            nf.material_index = b.mi(('lamp_indicator' if x > 0.725 else 'metal_dark') if front else 'lamp_tail'); nf.smooth = True; nf[b.born] = 1
        bm.free()
        bmesh.ops.remove_doubles(b.bm, verts=b.bm.verts, dist=1e-5)
        b.adopt()
    for sx in (1, -1):
        for x, z, r, mat in EYES3:
            ps = [front_pt(sx * (x + r * dx), z + r * dz)[0] for dx, dz in ((0, 0), (0.9, 0), (-0.9, 0), (0, 0.9), (0, -0.9))]
            y = min(p.y for p in ps if p is not None) - 0.011
            M = T((sx * x, y, z)) @ Z2Y
            b.lathe([(r, -0.040), (r * 1.05, -0.004), (r * 1.02, 0.0), (r * 0.94, -0.002), (r * 0.90, -0.008)], M, 'metal_bright', segs=36)
            b.lathe([(r * 0.90, -0.008), (r * 0.80, -0.022), (r * 0.60, -0.032), (r * 0.44, -0.036)], M, 'lamp_reflector', segs=36).orient_last(lambda c, o=M @ Vector((0, 0, 0.02)): o - c)
            b.lathe([(r * 0.52, -0.030), (r * 0.52, -0.016), (r * 0.46, -0.013)], M, 'metal_dark', segs=28)
            b.lathe([(r * 0.46, -0.013), (r * 0.40, -0.007), (r * 0.26, -0.002), (0.0005, 0.0)], M, mat, segs=28).orient_last(lambda c: Vector((0, 1, 0)))
        for dx, h in ((0.582, 0.084), (0.444, 0.060), (0.722, 0.098)):                                                                  # dark ribs between the round lamps
            z = 0.612 + 0.10 * (dx - 0.262); p, n = front_pt(sx * dx, z)
            if p is not None: b.box((0.006, 0.046, h), T(p + Vector((0, -0.032, 0))) @ RY(sx * -0.30), 'trim')
        # tail: dark red all over, three bright claw marks torn through it, amber and white below
        sl = lambda x0, z: x0 + (z - 0.768) * (0.470 - 0.372) / (0.944 - 0.768) * -1.0                                                 # parallel to the slanted inner edge
        z0, z1 = 0.803, 0.936
        for x0, w0, w1, top in ((0.500, 0.020, 0.066, z1), (0.602, 0.022, 0.074, z1), (0.704, 0.020, 0.062, z1)):
            patch(b, sx, ((sl(x0, z0) - w0 / 2, z0), (sl(x0, z0) + w0 / 2, z0), (sl(x0, top) + w1 / 2, top), (sl(x0, top) - w1 / 2, top)), 'lamp_brake', 0.010, 8, 7, 0.0012, 0.004)
        patch(b, sx, ((0.625, 0.774), (0.765, 0.774), (0.765, 0.796), (0.612, 0.796)), 'lamp_indicator', 0.011, 14, 2, 0.0015)
        patch(b, sx, ((0.482, 0.774), (0.612, 0.774), (0.600, 0.796), (0.470, 0.796)), 'lamp_reverse', 0.011, 12, 2, 0.0015)
        # round lamp in the corner of the mouth
        for cx, cz in body.DL:
            p, n = front_pt(sx * cx, cz)
            ax = (Vector((0, 1, 0)) * 0.72 + Vector(n) * 0.28).normalized()
            M = T(p - ax * 0.034) @ align_z(ax)
            R = body.DLR - 0.004
            b.lathe([(R, 0.0), (R * 0.93, -0.016), (R * 0.72, -0.038), (R * 0.42, -0.052), (0.008, -0.057)], M, 'lamp_reflector', segs=40).flip_last()
            b.lathe([(R + 0.010, -0.010), (R + 0.010, 0.007), (R + 0.004, 0.012), (R - 0.003, 0.010), (R - 0.005, 0.0)], M, 'metal_dark', segs=40)
            b.cyl(0.010, 0.008, 0.036, M @ T(0, 0, -0.032), 'lamp_drive', segs=12)
            b.lathe([(0.0225, -0.012), (0.0225, -0.004), (0.0170, 0.0), (0.0005, 0.0015)], M, 'metal_bright', segs=18)
            for a in (math.pi / 6, math.pi * 5 / 6, math.pi * 1.5):
                b.box((R - 0.022, 0.0030, 0.0040), M @ RZ(a) @ T((R + 0.020) / 2, 0, -0.006), 'metal_dark')
            lens = [(R - 0.003, 0.005), (R * 0.8, 0.010), (R * 0.5, 0.0145), (R * 0.2, 0.0165), (0.0005, 0.0168)]
            g.lathe(lens, M, 'lamp_glass', segs=40)
    b.done(sharp=40); g.done(sharp=60)
    # the returns round the lenses are seen from inside the lamp: turn them to face it, dark at both ends
    for me in body.PARTS.get('lamps', []):
        if me.name.startswith('lampglass'):
            me.materials.append(get_mat('trim')); ti = len(me.materials) - 1
            bm = bmesh.new(); bm.from_mesh(me)
            cnl = bm.verts.layers.float_vector.get('cn')
            for f in bm.faces:
                f.material_index = ti; f.normal_flip()
            if cnl:
                for v in bm.verts: v[cnl] = -Vector(v[cnl])
            bm.to_mesh(me); bm.free()


def chamber(b, sx, x0, x1, z0, z1, mat, vertical, depth=0.012, pitch=0.012, amp=0.002):
    """One lamp chamber: a softly ribbed panel following the tail surface, set back behind the lens."""
    if vertical:
        cols = max(2, int(round((x1 - x0) / (pitch / 2)))); rows = 4
    else:
        cols = max(3, int(round((x1 - x0) / 0.012))); rows = max(2, int(round((z1 - z0) / (pitch / 2))))
    P = []
    for j in range(rows + 1):
        z = z0 + (z1 - z0) * j / rows
        row = []
        for i in range(cols + 1):
            x = x0 + (x1 - x0) * i / cols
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
def strip(node, x0, x1, z0, z1, back, mat, nx=12, nz=2, uvs=40.0, zlim=(0.24, 0.70)):
    P = []
    for zz in np.linspace(z0, z1, nz + 1):
        row = []
        for xx in np.linspace(x0, x1, nx + 1):
            p, _ = front_pt(xx, min(max(zz, zlim[0]), zlim[1])); p = p if p is not None else Vector((xx, 2.0, zz)); row.append((xx, p.y - back, zz))
        P.append(row)
    node.grid(P, mat, uvfn=lambda co: (co.x * uvs, co.z * uvs)).orient_last(lambda c: Vector((0, 1, 0)))


def tusk(b, x, sx):
    """a fang in the corner of the mouth: broad on the lower lip, bent outwards, pointed"""
    P = []; n = 12
    for k in range(9):
        t = k / 8; z = 0.234 + 0.190 * t; w = 0.036 * (1 - t ** 1.7) + 0.0012; cx = sx * (x + 0.034 * t * t); p, _ = front_pt(cx, z); yb = p.y - 0.010 - 0.012 * t
        P.append([(cx + w * math.cos(a) * (1 if abs(math.cos(a)) > .01 else 1), yb + 0.85 * w * math.sin(a) - 0.4 * w, z) for a in np.linspace(0, 2 * math.pi, n + 1)])
    axis = [(sum(q[0] for q in r[:-1]) / n, sum(q[1] for q in r[:-1]) / n) for r in P]; m = Vector((sx * (x + 0.010), axis[4][1], 0.3))
    b.grid(P, 'paint').orient_last(lambda c: Vector((c.x - sx * (x + 0.034 * ((c.z - 0.234) / 0.190) ** 2), c.y - m.y, 0)))
    front = lambda co: (Vector((sx * 0.30, 2.0, 0.32)), Vector((0, 1, 0))); b.anchor_last(front)


def nose_tail():
    b = MB('bumper_F'); bb = MB('body')
    # nostrils: slats and mesh; the mask between them
    for sx in (-1, 1):
        x0, x1 = sorted((sx * 0.050, sx * 0.242)); strip(bb, x0, x1, 0.580, 0.642, 0.030, 'mesh', 8); strip(bb, x0, x1, 0.580, 0.642, 0.064, 'underbody', 4)
        for k in range(2):
            pts = []
            for x in np.linspace(0.052, 0.240, 8):
                z = (0.5985 + 0.0145 * k) + 0.060 * (x - 0.146) * (0.6 + 0.8 * k); p, _ = front_pt(sx * x, z); pts.append((sx * x, p.y - 0.014, z))
            bb.tube(pts, 1.0, 'metal_dark', segs=6, squash=(0.0022, 0.0085))
    p, n = front_pt(0, 0.612); n = Vector(n); up = (Vector((0, 0, 1)) - n * n.z).normalized(); X = up.cross(n)
    badge(bb, T(p + n * 0.0005) @ Matrix((X, up, n)).transposed().to_4x4(), 0.0345)
    # the mouth: mesh, a wide intercooler with its tanks, two fangs
    for sx in (-1, 1): strip(b, *sorted((sx * 0.462, sx * 0.538)), 0.232, 0.512, 0.030, 'mesh', 4, 3)
    p, _ = front_pt(0.0, 0.36); y0 = p.y - 0.080
    for k in range(11):                                    # bright flat tubes, dark fins between them
        b.box((0.80, 0.030, 0.0105), T((0, y0, 0.256 + k * 0.0225)), 'rim', bevel=0.003)
    for k in range(54): b.box((0.0026, 0.020, 0.236), T((-0.395 + k * 0.0149, y0 - 0.006, 0.368)), 'metal_bright')
    b.box((0.82, 0.012, 0.246), T((0, y0 - 0.014, 0.368)), 'metal_dark')
    for sx in (-1, 1):
        b.box((0.056, 0.060, 0.250), T((sx * 0.427, y0 - 0.004, 0.368)), 'metal_dark', bevel=0.014)
        b.tube([(sx * 0.435, y0 - 0.01, 0.440), (sx * 0.480, y0 - 0.05, 0.450), (sx * 0.53, y0 - 0.14, 0.460)], 0.030, 'metal_dark', segs=12)
        tusk(b, 0.418, sx)
    b.box((1.09, 0.01, 0.29), T((0, y0 - 0.050, 0.370)), 'underbody')
    # front plate on the upper lip
    w, h = 0.340, 0.074
    Mp, yo, tb = plate_frame(front_pt, 0.5265, w + 0.008, h + 0.006, 1.0)
    b.box((w + 0.008, tb, h + 0.006), Mp @ T(0, yo - tb / 2, 0), 'trim', bevel=0.002)
    yq = yo + 0.0008
    b.quad([Mp @ Vector((w / 2, yq, -h / 2)), Mp @ Vector((-w / 2, yq, -h / 2)), Mp @ Vector((-w / 2, yq, h / 2)), Mp @ Vector((w / 2, yq, h / 2))],
           'plate', uvs=[(0, 0.5), (1, 0.5), (1, 1), (0, 1)])
    # tow strap, splitter that turns up at its ends
    b.tube([(0.560 + 0.026 * math.cos(t), 2.075, 0.215 + 0.042 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 14)], 0.007, 'caliper', segs=6, caps=False)
    P = []
    for xx in np.linspace(-0.765, 0.765, 33):
        pp, nn = front_pt(xx, 0.236); q = Vector((xx, pp.y if pp else 1.94, 0)); e = fl(sstep(0.60, 0.80, abs(xx))); o = 1 - 0.9 * fl(sstep(0.66, 0.765, abs(xx)))
        P.append([(xx * (1 + 0.010 * k), q.y + dy, z + 0.020 * e) for k, (dy, z) in enumerate(((-0.05, 0.190), (0.030 * o, 0.186), (0.036 * o, 0.190), (0.034 * o, 0.1955), (-0.004, 0.204)))])
    b.grid([list(r) for r in zip(*P)], 'trim').orient_last(lambda c: Vector((0, 0.2, 1.0 if c.z > 0.192 + 0.02 * fl(sstep(0.60, 0.80, abs(c.x))) else -1.0)))
    b.done(sharp=40)
    # ---- bonnet
    bn = MB('bonnet')
    zt = lambda x, y: fl(D.T_low(x, y)); topn = lambda c: Vector((0, 0, 1))
    for sx in (-1, 1):
        x, y = sx * 0.500, 1.800; z = zt(x, y)
        bn.cyl(0.021, 0.021, 0.004, T((x, y, z + 0.002)), 'metal_bright', segs=16)
        bn.cyl(0.004, 0.004, 0.022, T((x, y, z + 0.012)), 'metal_bright', segs=8)
        bn.tube([(x - 0.02, y, z + 0.016), (x + 0.024, y, z + 0.016)], 0.0018, 'metal_dark', segs=5)
        x, y = sx * 0.300, 1.010
        bn.box((0.03, 0.018, 0.008), T((x, y, zt(x, y) + 0.003)), 'trim', bevel=0.003)
    for poly, sdf, ns, ang in ((body.VG, body._fvg, 9, 0.0), (body.VS, body._fvs, 4, 0.262)):
        x0, x1 = min(p[0] for p in poly), max(p[0] for p in poly); y0_, y1_ = min(p[1] for p in poly), max(p[1] for p in poly)
        bn.grid([[(x, y, zt(x, y) - 0.034) for x in np.linspace(x0 - 0.01, x1 + 0.01, 5)] for y in np.linspace(y0_ - 0.01, y1_ + 0.01, 5)], 'underbody').orient_last(topn)
        # frame standing a little proud, slats that lean back
        ring = curve2(sdf, (x0 + x1) / 2, (y0_ + y1_) / 2, 0.004, 64)
        bn.tube([(x, y, zt(x, y) + 0.0005) for x, y in ring], 1.0, 'trim', segs=6, caps=False, squash=(0.0045, 0.0075))
        cx, cy = (x0 + x1) / 2, (y0_ + y1_) / 2; L = (y1_ - y0_) * (1 if ang == 0 else 0.62)
        for k in range(ns):
            v = cy + (-0.5 + (k + 0.5) / ns) * L * 0.96; pts = []
            for u in np.linspace(-0.30, 0.30, 61):
                x, y = cx + u * math.cos(ang), v + u * math.sin(ang)
                if sdf(x, y) < -0.003: pts.append((x, y))
            if len(pts) < 3: continue
            pts = [pts[round(i * (len(pts) - 1) / 5)] for i in range(6)]
            P = [[(x, y + dy, zt(x, y) + dz) for x, y in pts] for dy, dz in ((0.014, -0.0150), (0.0135, -0.0125), (-0.0135, -0.0010), (-0.0140, -0.0035))]
            bn.grid(P, 'metal_dark' if ang == 0 else 'trim').orient_last(lambda c: Vector((0, 0.5, 1)))
            bn.grid([P[0], P[-1]], 'trim').orient_last(lambda c: Vector((0, -0.5, -1)))
    # the mask on the bonnet's edge is painted; nothing stands there
    bn.done(sharp=40)
    # ---- roof vent: a low square flap box; aerials
    scoop(bb, D.T_roof, 0.0, -0.075, -0.335, 0.170, 0.046, 'paint')
    for sx in (-1, 0, 1):
        bb.box((0.004, 0.05, 0.034), T((sx * 0.075, -0.100, fl(D.T_roof(0, -0.1)) + 0.020)), 'trim')
    for x, ln in ((-0.32, 0.40), (0.32, 0.25)):
        y = -0.90; z = fl(D.T_roof(x, y))
        bb.cyl(0.018, 0.012, 0.014, T((x, y, z + 0.006)), 'trim', segs=12)
        bb.tube([(x, y, z + 0.01), (x, y - ln * 0.26, z + ln)], 0.0022, 'metal_dark', segs=5)
    gills(bb)
    bb.done(sharp=40)
    # ---- tail
    bt = MB('bootlid')
    w, h = 0.52, 0.11
    Mp, yo, tb = plate_frame(rear_pt, 0.775, w + 0.01, h + 0.008, -1.0)
    bt.box((w + 0.01, tb, h + 0.008), Mp @ T(0, yo + tb / 2, 0), 'trim', bevel=0.002)
    yq = yo - 0.0008
    bt.quad([Mp @ Vector((-w / 2, yq, -h / 2)), Mp @ Vector((w / 2, yq, -h / 2)), Mp @ Vector((w / 2, yq, h / 2)), Mp @ Vector((-w / 2, yq, h / 2))],
            'plate', uvs=[(0, 0), (1, 0), (1, 0.5), (0, 0.5)])
    p, n = rear_pt(0, 0.930); n = Vector(n) if n.y < 0 else -Vector(n); up = (Vector((0, 0, 1)) - n * n.z).normalized(); X = up.cross(n)
    badge(bt, T(p + n * 0.0005) @ Matrix((X, up, n)).transposed().to_4x4(), 0.034)
    bt.done(sharp=40)
    br = MB('bumper_R')
    br.tube([(-0.42 + 0.028 * math.cos(t), -2.165, 0.250 + 0.045 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 14)], 0.007, 'caliper', segs=6, caps=False)
    br.done()


def curve2(sdf, cx, cy, off, n):
    """closed ring at distance `off` outside an opening"""
    out = []
    for k in range(n + 1):
        a = 2 * math.pi * k / n; ca, sa = math.cos(a), math.sin(a); lo, hi = 0.0, 0.6
        for _ in range(28):
            m = (lo + hi) / 2
            if sdf(cx + ca * m, cy + sa * m) < off: lo = m
            else: hi = m
        out.append((cx + ca * lo, cy + sa * lo))
    return out


def gills(b):
    """three slanted cuts behind each front wheel, like claw marks"""
    for sx in (-1, 1):
        for k in range(3):
            P = []; zc = 0.500 + 0.066 * k
            for i in range(9):
                t = i / 8; y = 0.832 - 0.052 * t; z = zc + 0.034 * t; w = 0.0075 * math.sin(math.pi * min(1, 0.12 + 0.88 * t)) ** 0.8 + 0.0006; q = []
                for dz in (-w, w):
                    p, n = side_pt(sx, y, z + dz); q.append(p + Vector(n) * 0.0011)
                P.append(q)
            b.grid(P, 'underbody').orient_last(lambda c, sx=sx: Vector((sx, 0, 0)))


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


# the mask, seen from the front in a square of -1..1: two horns, a brow with a scowl, two fangs. No ring.
MASK = [[(-0.34, 0.30), (-0.62, 0.42), (-0.80, 0.66), (-0.74, 1.00), (-0.98, 0.74), (-0.96, 0.36), (-0.74, 0.08), (-0.46, 0.02)],                               # left horn
        [(-0.70, -0.04), (-0.40, -0.02), (-0.10, -0.26), (0.10, -0.26), (0.40, -0.02), (0.70, -0.04), (0.62, -0.34), (0.30, -0.40), (0.12, -0.62), (-0.12, -0.62), (-0.30, -0.40), (-0.62, -0.34)],     # brow and nose
        [(-0.52, -0.52), (-0.30, -0.58), (-0.24, -0.74), (-0.36, -1.02), (-0.50, -0.80)]]                                                                                     # left fang
MASK = MASK + [[(-x, y) for x, y in MASK[0]][::-1], [(-x, y) for x, y in MASK[2]][::-1]]


def badge(b, M, size=0.042, mat='metal_bright', h=0.0045):
    """Tanigawa emblem in relief. M: local Z faces the viewer, local Y up the panel, local X to the viewer's right."""
    from mathutils.geometry import tessellate_polygon
    n = (M.to_3x3() @ Vector((0, 0, 1))).normalized()
    for poly in MASK:
        cx = sum(p[0] for p in poly) / len(poly); cy = sum(p[1] for p in poly) / len(poly)
        base = [M @ Vector((x * size, y * size, -0.002)) for x, y in poly]
        top = [M @ Vector((x * size, y * size, h * 0.62)) for x, y in poly]
        inn = [M @ Vector(((x + (cx - x) * 0.20) * size, (y + (cy - y) * 0.20) * size, h)) for x, y in poly]
        c0 = M @ Vector((cx * size, cy * size, 0))
        b.grid([base + base[:1], top + top[:1]], mat).orient_last(lambda c, c0=c0: c - c0)
        b.grid([top + top[:1], inn + inn[:1]], mat).orient_last(lambda c: n)
        def fn():
            vs = [b.bm.verts.new(p) for p in inn]
            for t in tessellate_polygon([inn]):
                if len(set(t)) == 3: b.bm.faces.new([vs[i] for i in t])
        b._run(fn, mat); b.orient_last(lambda c: n)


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
        root = Vector((sx * 0.800, 0.590, 0.950))
        NODE_ORIGIN['mirror_' + tag] = root
        head = Vector((sx * 0.922, 0.590, 1.018))
        b.tube([root, root + Vector((sx * 0.045, 0.005, 0.030)), head + Vector((-sx * 0.040, 0, -0.028))], 0.013, 'trim', segs=8, squash=(1.0, 1.9))
        b.box((0.045, 0.115, 0.060), T(root + Vector((-sx * 0.014, 0.01, 0.012))), 'trim', bevel=0.012)
        # housing: a rounded block, blunt behind, bevelled in front
        nu, nv = 28, 14; P = []
        for j in range(nv + 1):
            v = math.pi * j / nv; row = []
            for i in range(nu + 1):
                u = 2 * math.pi * i / nu
                pw = lambda q, e: math.copysign(abs(q) ** e, q)
                X = 0.096 * pw(math.cos(u), 0.50) * math.sin(v) ** 0.62; Z = 0.060 * pw(math.sin(u), 0.50) * math.sin(v) ** 0.62; Y = 0.056 * pw(math.cos(v), 0.75)
                X += 0.010 * (Z / 0.06) * 1.0                                          # leans outwards at the top
                Y = max(Y, -0.020)
                row.append(head + Vector((sx * X, Y - 0.16 * X * 1.0, Z)))
            P.append(row)
        b.grid(P, 'paint'); hc = head
        b.orient_last(lambda c: c - hc)
        for f in b.last:
            c = f.calc_center_median() - head
            if f.normal.y < -0.9:
                f.material_index = b.mi('trim')
        bmesh.ops.remove_doubles(b.bm, verts=list(set(v for f in b.last for v in f.verts)), dist=1e-6)
        pane = [(0.084 * pw(math.cos(2 * math.pi * i / 40), 0.50), 0.049 * pw(math.sin(2 * math.pi * i / 40), 0.50)) for i in range(41)]           # the glass: its own clean pane, a hair in front
        b.grid([[head + Vector((sx * (x * f + 0.0016 * z * f / 0.06), -0.0216 - 0.0014 * (1 - f * f) - 0.16 * x * f, z * f)) for x, z in pane] for f in (1, 0.7, 0.4, 0.001)], 'mirror').orient_last(lambda c: Vector((0, -1, 0)))
        b.done(sharp=50)


def aerofoil(xs, chord, zc, y_le, aoa, th=0.10, camber=0.05, N=9):
    """closed section of an upside-down wing at x = xs: trailing edge high"""
    up = []; lo = []
    for i in range(N + 1):
        s2 = 0.5 * (1 - math.cos(math.pi * i / N))
        yt = 5 * th * (0.2969 * math.sqrt(s2) - 0.126 * s2 - 0.3516 * s2 ** 2 + 0.2843 * s2 ** 3 - 0.1036 * s2 ** 4)
        cam = -camber * 4 * s2 * (1 - s2)
        up.append((s2, cam + yt)); lo.append((s2, cam - yt))
    prof = up + lo[::-1][1:-1]
    ca, sa = math.cos(aoa), math.sin(aoa)
    return [(xs, y_le - (s2 * ca - t2 * sa) * chord, zc + (s2 * sa + t2 * ca) * chord) for s2, t2 in prof]


def loft_blade(b, secs, mat='paint'):
    def fn():
        vs = [[b.bm.verts.new(p) for p in s] for s in secs]
        n = len(secs[0])
        for i in range(len(secs) - 1):
            for j in range(n):
                j2 = (j + 1) % n
                b.bm.faces.new([vs[i][j], vs[i + 1][j], vs[i + 1][j2], vs[i][j2]])
        b.bm.faces.new(vs[0][::-1]); b.bm.faces.new(vs[-1])
    b._run(fn, mat)
    bmesh.ops.recalc_face_normals(b.bm, faces=b.last)


def plank(b, prof, x, t, mat='paint', bevel=0.003):
    """flat plate standing along the car: prof = [(y, z)], thickness t, edges broken"""
    def fn():
        a = [b.bm.verts.new((x - t / 2, y, z)) for y, z in prof]; c = [b.bm.verts.new((x + t / 2, y, z)) for y, z in prof]
        n = len(prof); fs = [b.bm.faces.new(a), b.bm.faces.new(c[::-1])]
        for i in range(n):
            j = (i + 1) % n; fs.append(b.bm.faces.new([a[j], a[i], c[i], c[j]]))
        bmesh.ops.recalc_face_normals(b.bm, faces=fs)
        if bevel:
            es = [e for f in fs[:2] for e in f.edges]
            bmesh.ops.bevel(b.bm, geom=es, offset=bevel, segments=2, profile=0.5, affect='EDGES')
    b._run(fn, mat)


WZ1, WZ2 = 1.322, 1.190                    # heights of the two blades


def curve(pts, n):
    """smooth closed-ended path through 2D points (Catmull-Rom)"""
    P = [np.array(p, float) for p in pts]; P = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]; out = []
    for i in range(1, len(P) - 2):
        for k in range(n):
            t = k / n; a, b_, c, d = P[i - 1:i + 3]
            out.append(tuple(0.5 * (2 * b_ + (c - a) * t + (2 * a - 5 * b_ + 4 * c - d) * t * t + (3 * b_ - a - 3 * c + d) * t ** 3)))
    return out + [tuple(P[-2])]


def wing():
    """Two blades between tall end plates, on two swept legs: the biggest thing on the car."""
    b = MB('wing')
    NODE_ORIGIN['wing'] = Vector((0, -1.93, 1.01))
    xs = np.linspace(-0.735, 0.735, 17)
    dip = lambda x: 0.016 * (1 - (x / 0.735) ** 2)                                  # the middle hangs a little lower
    loft_blade(b, [aerofoil(x, 0.275, WZ1 - dip(x), -1.885, math.radians(9), 0.105, 0.055) for x in xs])
    b.grid([[(x, -2.163 + dy, WZ1 - dip(x) + 0.043 + dz) for x in xs] for dy, dz in ((0.004, 0.004), (0.000, 0.029), (-0.0045, 0.030), (-0.0045, 0.000))], 'paint').orient_last(lambda c: Vector((0, 1, 0)) if c.y > -2.1622 else Vector((0, -1, 0)) if c.y < -2.1672 else Vector((0, 0, 1)))      # upright lip on the trailing edge: the white line a car behind sees
    loft_blade(b, [aerofoil(x, 0.165, WZ2 - 0.5 * dip(x), -1.945, math.radians(6), 0.11, 0.05, 7) for x in xs])
    for sx in (-1, 1):
        # end plate: a blade in itself, leaning forward, cut to a point like a horn
        plank(b, [(-1.900, 1.128), (-2.118, 1.150), (-2.205, 1.300), (-2.212, 1.402), (-2.150, 1.407), (-1.985, 1.386), (-1.862, 1.352), (-1.842, 1.300)], sx * 0.741, 0.011)
        # leg: sweeps back from the boot, through the lower blade, up to the upper one
        x = sx * 0.520
        za = lambda y: fl(D.T_low(x, y))
        front = curve([(-1.800, za(-1.80) - 0.004), (-1.852, 1.075), (-1.905, 1.180), (-1.932, WZ1 - 0.010)], 5)
        back = curve([(-2.045, WZ1 + 0.004), (-2.020, 1.200), (-1.990, 1.090), (-1.990, za(-1.99) - 0.004)], 5)
        plank(b, front + back, x, 0.017, bevel=0.004)
        y0, y1 = -1.775, -2.015; m = (y0 + y1) / 2
        b.box((0.062, y0 - y1, 0.008), T((x, m, (za(y0) + za(y1)) / 2 + 0.002)) @ RX(math.atan2(za(y0) - za(y1), y0 - y1)), 'trim', bevel=0.003)
        for y in (-1.80, -1.99):
            for s2 in (-1, 1): b.cyl(0.0055, 0.0050, 0.007, T((x + s2 * 0.022, y, za(y) + 0.008)), 'metal_dark', segs=6)
        for z in (WZ1 - 0.002, WZ2 + 0.004):
            b.cyl(0.006, 0.0055, 0.016, T((sx * 0.7445, -2.00, z)) @ Z2X, 'metal_dark', segs=8)
    b.done(sharp=38)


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
    for tag, sx, ys in (('FL', -1, (-0.105, 0.52, -0.216)), ('FR', 1, (-0.105, 0.52, -0.216)),
                        ('RL', -1, (-1.06, -0.224, -1.135)), ('RR', 1, (-1.06, -0.224, -1.135))):
        b = MB('door_' + tag)
        yh, ya, yb2 = ys
        zh = fl(D.z_sh(yh)) - 0.078
        p, n = side_pt(sx, yh, zh)
        if p is not None:
            zx = Vector(n).normalized(); yx = Vector((0, 1, 0)); yx = (yx - zx * yx.dot(zx)).normalized(); xx = yx.cross(zx)
            M = T(p) @ Matrix((xx, yx, zx)).transposed().to_4x4()
            b.box((0.034, 0.125, 0.006), M @ T(0, 0, 0.001), 'trim', bevel=0.002)
            b.box((0.022, 0.10, 0.012), M @ T(0.0, 0, 0.005) @ RY(0.0), 'trim', bevel=0.004)
            b.cyl(0.007, 0.007, 0.003, M @ T(-0.0, -0.085 if yh > -0.5 else 0.085, 0.002), 'metal_bright', segs=10)
        # belt weatherstrip
        pts = []
        for yy in np.linspace(ya, yb2, 14):
            xg = fl(D.gb_side(yy)) + 0.006
            pts.append((sx * xg, yy, fl(D.T_low(xg, yy)) + 0.004))
        b.tube(pts, 1.0, 'trim', segs=6, squash=(0.007, 0.011))
        if tag[0] == 'R':                                  # upright bar in the rear door's window: the small fixed pane behind it
            P = []
            for t in np.linspace(0, 1, 9):
                yy = -0.905 + 0.115 * t; zz = 0.990 + 0.326 * t; row = []
                for dy, out in ((0.0135, -0.006), (0.0125, 0.0015), (-0.0125, 0.0015), (-0.0135, -0.006)):
                    p, n = side_pt(sx, yy + dy, zz, 'gh')
                    if p is None: break
                    row.append(p + Vector(n) * out)
                if len(row) == 4: P.append(row)
            b.grid(P, 'trim').orient_last(lambda c: Vector((sx, 0, 0.3)))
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
        us = [-0.76, -0.38, 0.0, 0.38, 0.76]; ss = [0.30, 0.45, 0.60]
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
    yb = fl(D.gr_rear(0.0)) - 0.035; zb = fl(D.T_roof(0.0, yb)) - 0.085
    b.box((0.30, 0.03, 0.028), T((0, yb, zb)), 'trim', bevel=0.004)
    b.box((0.27, 0.004, 0.018), T((0, yb - 0.016, zb)), 'lamp_brake')
    b.done(sharp=40)
    br = MB('bumper_R')
    # black undertray with five fins, a cut on the right for the fat pipe
    P = []
    for x in np.linspace(-0.585, 0.585, 25):
        e = fl(sstep(0.47, 0.585, abs(x))); row = []
        for z, d in ((0.395 - 0.045 * e, 0.001), (0.392 - 0.045 * e, 0.006), (0.330, 0.008), (0.262, 0.009)):
            p, n = rear_pt(x, max(z, 0.262)); row.append((x, p.y - d, z))
        row += [(x, row[-1][1] + 0.05, 0.238), (x, row[-1][1] + 0.30, 0.205)]
        P.append(row)
    br.grid(P, 'trim').orient_last(lambda c: Vector((0, -1, 0.02 if c.z > 0.25 else -2)))
    for x in (-0.36, -0.18, 0.0, 0.18, 0.36):
        p, _ = rear_pt(x, 0.31); plank(br, [(p.y - 0.004, 0.372), (p.y - 0.030, 0.300), (p.y - 0.026, 0.222), (p.y + 0.20, 0.196), (p.y + 0.06, 0.300)], x, 0.007, 'trim', 0.0)
    for sx in (1, -1):
        p, n = rear_pt(sx * 0.690, 0.470)
        if p is not None:
            ang = math.atan2(-n.x, -n.y)
            br.box((0.120, 0.010, 0.030), T(p + Vector((0, 0.001, 0))) @ RZ(-ang), 'trim', bevel=0.003); br.box((0.110, 0.006, 0.022), T(p + Vector((0, -0.004, 0))) @ RZ(-ang), 'lamp_tail')
    p, n = rear_pt(0.0, 0.33); br.box((0.13, 0.03, 0.050), T(p + Vector((0.09, -0.004, 0.012))), 'trim', bevel=0.006); br.box((0.11, 0.006, 0.034), T(p + Vector((0.09, -0.020, 0.012))), 'lamp_brake')
    br.done(sharp=40)
    bt = MB('bootlid')
    p, n = rear_pt(0.0, 0.712)
    bt.cyl(0.010, 0.010, 0.006, T(p + Vector((0.31, 0.006, 0.02))) @ RX(math.pi / 2), 'metal_dark', segs=12)
    # crisp small lip along the trailing edge of the boot
    P = []
    for xx in np.linspace(-0.655, 0.655, 25):
        yy = fl(D.rear_y(abs(xx))) + 0.088; zz = zt_(xx, yy)
        P.append([(xx, yy + 0.050, zt_(xx, yy + 0.050) - 0.001), (xx, yy + 0.010, zz + 0.009), (xx, yy - 0.026, zz + 0.021), (xx, yy - 0.032, zz + 0.018), (xx, yy - 0.028, zz - 0.006)])
    bt.grid(P, 'paint').orient_last(lambda c: Vector((0, -0.5, 1))).anchor_last(lambda co: (Vector(co), Vector((0, 0, 1))))
    bt.done(sharp=50)
    bb = MB('body')
    for sx in (1, -1):
        pts = []
        for yy in np.linspace(0.115, -1.00, 16):
            xr = fl(D.roof_side(yy)) - 0.046; pts.append((sx * xr, yy, fl(D.T_roof(xr, yy)) + 0.002))
        bb.tube(pts, 1.0, 'trim', segs=6, squash=(0.0045, 0.010))
        p, n = side_pt(sx, 0.757, 0.700)
        if p is not None:
            bb.box((0.012, 0.046, 0.022), T(p), 'trim', bevel=0.003); bb.box((0.010, 0.038, 0.014), T(p + Vector((sx * 0.004, 0, 0))), 'lamp_indicator', bevel=0.003)
    bb.done(sharp=45)


def zt_(x, y): return fl(D.T_low(x, y))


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
