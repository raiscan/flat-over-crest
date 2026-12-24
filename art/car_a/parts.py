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
    rim = [(0.196, 0.070), (0.2015, 0.086), (0.2005, 0.094), (0.195, 0.097), (0.189, 0.093), (0.184, 0.083),
           (0.180, 0.060), (0.177, 0.0), (0.175, -0.088), (0.188, -0.094), (0.196, -0.088)]
    b.lathe(rim, M, 'rim', segs=48)
    hub = [(0.074, 0.020), (0.074, 0.050), (0.069, 0.056), (0.040, 0.057)]
    b.lathe(hub, M, 'rim', segs=40)
    cap = [(0.040, 0.057), (0.039, 0.063), (0.033, 0.067), (0.018, 0.069), (0.0005, 0.0695)]
    b.lathe(cap, M, 'metal_dark', segs=24)
    ns = 10
    for k in range(ns):
        a = 2 * math.pi * k / ns
        ca, sa = math.cos(a), math.sin(a)
        path = [(0.060, 0.047), (0.095, 0.052), (0.135, 0.062), (0.165, 0.071), (0.183, 0.076)]
        b.tube([M @ Vector((r * ca, r * sa, z)) for r, z in path], 1.0, 'rim', segs=10, caps=False,
               squash=(0.0105, 0.0165), scale=[1.30, 1.06, 0.95, 0.90, 0.92])
    for k in range(5):
        a = 2 * math.pi * (k + 0.5) / 5
        b.cyl(0.0095, 0.0085, 0.020, M @ RZ(a) @ T(0.052, 0, 0.062), 'metal_bright', segs=6)
    b.cyl(0.0035, 0.0035, 0.03, M @ RZ(0.3) @ T(0.170, 0, 0.074) @ RY(-0.9), 'metal_dark', segs=6)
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
    P = [[(xx, yy, 0.205) for xx in (-0.74, 0, 0.74)] for yy in (-2.08, -1.7, -0.85, 0.0, 0.88)]
    b.grid(P, 'underbody').orient_last(lambda q: Vector((0, 0, -1)))
    P = [[(xx, yy, 0.178 + 0.085 * fl(sstep(1.80, 2.06, yy))) for xx in (-0.58, -0.3, 0, 0.3, 0.58)]
         for yy in np.linspace(0.90, 2.06, 9)]
    b.grid(P, 'metal_bright').orient_last(lambda q: Vector((0, 0, -1)))
    for xx in (-0.5, -0.25, 0, 0.25, 0.5):
        for yy in (1.0, 1.9):
            b.cyl(0.011, 0.011, 0.006, T((xx, yy, 0.176 + (0.02 if yy > 1.8 else 0))), 'metal_dark', segs=6)
    b.tube([(0.22, 0.6, 0.20), (0.24, -0.6, 0.19), (0.34, -1.25, 0.25), (0.47, -1.75, 0.215), (0.49, -2.0, 0.215)], 0.03, 'metal_dark', segs=10)
    b.tube([(0.47, -1.55, 0.215), (0.47, -1.95, 0.215)], 0.075, 'metal_dark', segs=14, squash=(0.8, 1.3))
    Mt = T((0.49, -2.215, 0.218)) @ RX(math.pi / 2)
    b.lathe([(0.033, -0.12), (0.039, -0.11), (0.039, 0.0), (0.036, 0.002), (0.033, 0.0)], Mt, 'metal_bright', segs=20)
    b.lathe([(0.033, 0.0), (0.033, -0.10), (0.001, -0.10)], Mt, 'underbody', segs=20)
    b.done(sharp=40)


# ------------------------------------------------------------------ lamps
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
            if front:
                mat = 'lamp_indicator' if x > 0.635 else 'lamp_reflector'
            else:
                mat = 'trim'
            nf.material_index = b.mi(mat); nf.smooth = True; nf[b.born] = 1
        bm.free()
        bmesh.ops.remove_doubles(b.bm, verts=b.bm.verts, dist=1e-5)
        b.adopt()
    for sx in (1, -1):
        # headlamp: two rectangular chrome reflectors with shielded bulbs, indicator divider
        for x0, x1 in ((0.289, 0.452), (0.464, 0.622)):
            P = []
            nz, nx = 10, 16
            z0, z1 = 0.583, 0.652
            for j in range(nz + 1):
                v = -1 + 2 * j / nz
                row = []
                for i in range(nx + 1):
                    u = -1 + 2 * i / nx
                    x = sx * (x0 + (x1 - x0) * i / nx); z = z0 + (z1 - z0) * j / nz
                    p, _ = front_pt(x, z)
                    if p is None:
                        p = Vector((x, 1.95, z))
                    dep = 0.007 + 0.040 * (1 - (u * u + v * v) / 2.0) ** 1.0
                    row.append((x, p.y - dep, z))
                P.append(row)
            b.grid(P, 'lamp_reflector')
            if sx > 0:
                b.flip_last()
            xc = sx * (x0 + x1) / 2
            p, _ = front_pt(xc, 0.6175)
            if p is not None:
                M = T(p + Vector((0, -0.020, 0))) @ Z2Y
                b.cyl(0.0075, 0.0065, 0.030, M @ T(0, 0, -0.012), 'lamp_head', segs=10)
                b.lathe([(0.012, -0.006), (0.012, 0.004), (0.009, 0.008), (0.0005, 0.009)], M, 'metal_bright', segs=12)
        for dx, w in ((0.458, 0.004), (0.628, 0.007)):
            p, n = front_pt(sx * dx, 0.617)
            if p is not None:
                b.box((w, 0.05, 0.088), T(p + Vector((0, -0.028, 0))), 'trim')
        # tail lamps: ribbed coloured chambers set into the dark housing, smooth clear lens over them
        for x0, x1, mat, vert in ((0.308, 0.392, 'lamp_reverse', False), (0.400, 0.637, 'lamp_brake', True),
                                  (0.683, 0.742, 'lamp_tail', True), (0.750, 0.815, 'lamp_indicator', False)):
            chamber(b, sx, x0, x1, 0.750, 0.850, mat, vert)
        # driving lamps in the bumper
        for cx, cz in body.DL:
            p, n = front_pt(sx * cx, cz)
            if p is None:
                continue
            ax = (Vector((0, 1, 0)) * 0.7 + n * 0.3).normalized()
            M = T(p - ax * 0.030) @ align_z(ax)
            R = body.DLR - 0.004
            bowl = [(R, 0.0), (R * 0.93, -0.014), (R * 0.72, -0.034), (R * 0.42, -0.047), (0.008, -0.052)]
            b.lathe(bowl, M, 'lamp_reflector', segs=32).flip_last()
            b.lathe([(R + 0.009, -0.004), (R + 0.009, 0.006), (R + 0.004, 0.010), (R - 0.002, 0.008), (R - 0.003, 0.0)], M, 'metal_bright', segs=32)
            b.cyl(0.009, 0.007, 0.034, M @ T(0, 0, -0.030), 'lamp_drive', segs=10)
            b.cyl(0.016, 0.016, 0.004, M @ T(0, 0, -0.012), 'metal_bright', segs=12)
            lens = [(R - 0.002, 0.004), (R * 0.8, 0.0075), (R * 0.5, 0.010), (R * 0.2, 0.011), (0.0005, 0.0112)]
            g.lathe(lens, M, 'lamp_glass', segs=32)
    b.done(sharp=40); g.done(sharp=60)
    # the returns round the lenses are seen from inside the lamp: turn them to face it; at the tail they are
    # dark housing, not chrome
    for me in body.PARTS.get('lamps', []):
        if me.name.startswith('lampglass'):
            me.materials.append(get_mat('trim')); ti = len(me.materials) - 1
            bm = bmesh.new(); bm.from_mesh(me)
            cnl = bm.verts.layers.float_vector.get('cn')
            for f in bm.faces:
                if f.calc_center_median().y < 0:
                    f.material_index = ti
                f.normal_flip()
            if cnl:
                for v in bm.verts:
                    v[cnl] = -Vector(v[cnl])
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
    strip(-0.25, 0.25, 0.572, 0.662, 0.028, 'mesh', node=bb)
    strip(-0.25, 0.25, 0.572, 0.662, 0.066, 'underbody', node=bb)
    p, _ = front_pt(0, 0.617)
    badge(bb, p + Vector((0, -0.022, 0)), Z2Y)
    strip(-0.32, 0.32, 0.255, 0.452, 0.022, 'mesh')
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
    for xx in np.linspace(-0.74, 0.74, 25):
        pp, _ = front_pt(xx, 0.235)
        lip.append((xx, (pp.y if pp else 1.9) + 0.012, 0.212))
    b.tube(lip, 1.0, 'trim', segs=8, squash=(0.012, 0.022))
    b.done(sharp=40)
    # cowl: washer jets, bonnet pins, scoop, louvres on the bonnet
    bn = MB('bonnet')
    for sx in (-1, 1):
        x, y = sx * 0.47, 1.83
        z = fl(D.T_low(x, y))
        bn.cyl(0.021, 0.021, 0.004, T((x, y, z + 0.002)), 'metal_bright', segs=16)
        bn.cyl(0.004, 0.004, 0.022, T((x, y, z + 0.012)), 'metal_bright', segs=8)
        bn.tube([(x - 0.02, y, z + 0.016), (x + 0.024, y, z + 0.016)], 0.0018, 'metal_dark', segs=5)
        x, y = sx * 0.27, 1.03
        bn.box((0.03, 0.018, 0.008), T((x, y, fl(D.T_low(x, y)) + 0.003)), 'trim', bevel=0.003)
        # louvre panels
        cx, cy = sx * 0.40, 1.47
        for k in range(6):
            yy = cy - 0.07 + k * 0.028
            zz = fl(D.T_low(cx, yy))
            bn.box((0.19, 0.022, 0.004), T((cx, yy, zz + 0.006)) @ RX(0.55 + 0.11), 'trim')
        zz = fl(D.T_low(cx, cy))
        P = [[(cx + dx, cy + dy, fl(D.T_low(cx + dx, cy + dy)) + 0.0015) for dx in (-0.105, 0, 0.105)] for dy in (-0.09, 0, 0.085)]
        bn.grid(P, 'underbody')
        fr = [(cx - 0.105, cy - 0.09), (cx + 0.105, cy - 0.09), (cx + 0.105, cy + 0.085), (cx - 0.105, cy + 0.085), (cx - 0.105, cy - 0.09)]
        bn.tube([(a, c2, fl(D.T_low(a, c2)) + 0.002) for a, c2 in fr], 0.005, 'trim', segs=6, caps=False)
    scoop(bn, D.T_low, 0.0, 1.36, 1.04, 0.165, 0.052, 'paint')
    bn.done(sharp=40)
    # roof vent, aerials
    bb2 = bb
    scoop(bb2, D.T_roof, 0.0, -0.06, -0.33, 0.16, 0.042, 'paint')
    for x, ln in ((-0.30, 0.42), (0.30, 0.26)):
        y = -0.88; z = fl(D.T_roof(x, y))
        bb2.cyl(0.018, 0.012, 0.014, T((x, y, z + 0.006)), 'trim', segs=12)
        bb2.tube([(x, y, z + 0.01), (x, y - ln * 0.26, z + ln)], 0.0022, 'metal_dark', segs=5)
    # rear: plate, badge, tow eye, boot lip
    bt = MB('bootlid')
    w, h = 0.52, 0.11
    Mp, yo, tb = plate_frame(rear_pt, 0.80, w + 0.01, h + 0.008, -1.0)
    bt.box((w + 0.01, tb, h + 0.008), Mp @ T(0, yo + tb / 2, 0), 'trim')
    yq = yo - 0.0008
    bt.quad([Mp @ Vector((-w / 2, yq, -h / 2)), Mp @ Vector((w / 2, yq, -h / 2)), Mp @ Vector((w / 2, yq, h / 2)), Mp @ Vector((-w / 2, yq, h / 2))],
            'plate', uvs=[(0, 0), (1, 0), (1, 0.5), (0, 0.5)])
    Mb, yb, _ = plate_frame(rear_pt, 0.905, 0.06, 0.06, -1.0)
    badge(bt, Mb @ Vector((0, yb + 0.003, 0)), Mb.to_3x3().to_4x4() @ RZ(math.pi) @ Z2Y)
    bt.done(sharp=40)
    br = MB('bumper_R')
    loop = [(-0.30 + 0.028 * math.cos(t), -2.17, 0.245 + 0.045 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 14)]
    br.tube(loop, 0.007, 'caliper', segs=6, caps=False)
    br.done()
    bb.done(sharp=40)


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


def badge(b, p, R):
    """Corran emblem: a plain chrome crescent lying on its back, points up, about 6 cm wide (a sickle blade).
    No ring and no field. Local Z faces the viewer, local Y is up."""
    M = T(p) @ R
    Ro, Ri, d = 0.030, 0.0268, 0.0125
    yt = (Ro * Ro - Ri * Ri + d * d) / (2 * d)                # height of the two points
    a0 = math.atan2(yt, math.sqrt(Ro * Ro - yt * yt))
    b0 = math.atan2(yt - d, math.sqrt(Ri * Ri - (yt - d) ** 2))
    n = 22
    outer = []; inner = []
    for k in range(n + 1):
        t = k / n
        ao = (math.pi - a0) + (math.pi + 2 * a0) * t           # left point, round the bottom, right point
        ai = (math.pi - b0) + (math.pi + 2 * b0) * t
        # the frames handed in have local Y pointing down the panel, so the blade is drawn with -y: points up on the car
        outer.append(Vector((Ro * math.cos(ao), -Ro * math.sin(ao), 0.0)))
        inner.append(Vector((Ri * math.cos(ai), -(d + Ri * math.sin(ai)), 0.0)))
    up = Vector((0, 0, 1))
    ridge = [(o + i_) * 0.5 + up * 0.0042 for o, i_ in zip(outer, inner)]
    W = lambda L, z: [M @ (q + up * z) for q in L]
    zc = (M.to_3x3() @ up).normalized()
    b.grid([W(outer, 0.0016), [M @ q for q in ridge], W(inner, 0.0016)], 'metal_bright').orient_last(lambda c: zc)
    b.grid([W(outer, 0.0016), W(outer, -0.003)], 'metal_bright').orient_last(lambda c: c - (M @ Vector((0, 0, 0))))
    b.grid([W(inner, 0.0016), W(inner, -0.003)], 'metal_bright').orient_last(lambda c: (M @ Vector((0, -d, 0))) - c)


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
        root = Vector((sx * 0.805, 0.585, 0.925))
        NODE_ORIGIN['mirror_' + tag] = root
        head = Vector((sx * 0.935, 0.60, 1.005))
        b.tube([root, root + Vector((sx * 0.05, 0.005, 0.045)), head + Vector((-sx * 0.03, 0, -0.035))], 0.013, 'trim', segs=8, squash=(1.0, 1.8))
        b.box((0.05, 0.11, 0.07), T(root + Vector((-sx * 0.012, 0.01, 0.02))), 'trim', bevel=0.012)
        # housing: flattened ellipsoid with a flat rear face for the glass
        n0 = len(b.bm.verts)
        b.sphere(1.0, T(head) @ RZ(sx * -0.18), 'paint', u=20, v=12, scale=(0.092, 0.062, 0.062))
        cut = head.y - 0.018
        back = set()            # each vertex once (it used to be squashed once per face, which left no glass faces)
        for v in set(v for f in b.last for v in f.verts):
            if v.co.y < cut:
                v.co.y = cut + (v.co.y - cut) * 0.08; back.add(v)
        for f in b.last:
            if all(v in back for v in f.verts):
                c = f.calc_center_median()
                if abs(c.x - head.x) < 0.074 and abs(c.z - head.z) < 0.046:
                    f.material_index = b.mi('mirror')
                else:
                    f.material_index = b.mi('trim')
        b.done(sharp=50)


def wing():
    b = MB('wing')
    org = Vector((0, -1.97, 0.975))
    NODE_ORIGIN['wing'] = org
    zt = 1.168
    # main plane: lofted aerofoil
    def section(xs, chord, zc, y_le, aoa, th=0.11):
        pts = []
        N = 9
        up = []; lo = []
        for i in range(N + 1):
            t = i / N
            s2 = 0.5 * (1 - math.cos(math.pi * t))
            yt = 5 * th * (0.2969 * math.sqrt(s2) - 0.126 * s2 - 0.3516 * s2 ** 2 + 0.2843 * s2 ** 3 - 0.1036 * s2 ** 4)
            cam = -0.05 * 4 * s2 * (1 - s2)          # inverted camber
            up.append((s2, cam + yt)); lo.append((s2, cam - yt))
        prof = up + lo[::-1][1:-1]
        ca, sa = math.cos(aoa), math.sin(aoa)
        for s2, t2 in prof:
            yy = -(s2 * ca - t2 * sa) * chord
            zz = (s2 * sa + t2 * ca) * chord
            pts.append((xs, y_le + yy, zc + zz))
        return pts
    xs_l = np.linspace(-0.69, 0.69, 13)
    secs = [section(x, 0.245 - 0.02 * abs(x / 0.69) ** 2, zt, -1.945 - 0.02 * abs(x / 0.69) ** 2, math.radians(8)) for x in xs_l]
    def fn():
        vs = [[b.bm.verts.new(p) for p in s] for s in secs]
        n = len(secs[0])
        for i in range(len(secs) - 1):
            for j in range(n):
                j2 = (j + 1) % n
                b.bm.faces.new([vs[i][j], vs[i + 1][j], vs[i + 1][j2], vs[i][j2]])
        b.bm.faces.new(vs[0][::-1]); b.bm.faces.new(vs[-1])
    b._run(fn, 'paint')
    bmesh.ops.recalc_face_normals(b.bm, faces=b.last)
    top = max(b.last, key=lambda f: f.calc_center_median().z)
    if top.normal.z < 0:
        for f in b.last:
            f.normal_flip()
    # gurney
    b.box((1.36, 0.004, 0.018), T((0, -2.186, zt + 0.040)), 'trim')
    for sx in (-1, 1):
        # end plates
        b.box((0.012, 0.29, 0.105), T((sx * 0.694, -2.07, zt + 0.006)) @ RX(math.radians(-6)), 'paint', bevel=0.004)
        # uprights
        x = sx * 0.40
        z0a = fl(D.T_low(x, -1.80)); z0b = fl(D.T_low(x, -2.02))
        prof = [(-1.80, z0a - 0.004), (-2.04, z0b - 0.004), (-2.15, zt + 0.006), (-1.99, zt - 0.014)]
        vs = []
        def fn2():
            a = [b.bm.verts.new((x - 0.009, y, z)) for y, z in prof]
            c2 = [b.bm.verts.new((x + 0.009, y, z)) for y, z in prof]
            b.bm.faces.new(a); b.bm.faces.new(c2[::-1])
            for i in range(4):
                j = (i + 1) % 4
                b.bm.faces.new([a[j], a[i], c2[i], c2[j]])
        b._run(fn2, 'paint')
        bmesh.ops.recalc_face_normals(b.bm, faces=b.last)
        b.box((0.05, 0.27, 0.008), T((x, -1.91, (z0a + z0b) / 2 + 0.001)) @ RX(math.atan2(z0b - z0a, -0.22) * -1 + math.pi) , 'paint', bevel=0.003)
    b.done(sharp=40)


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
        zh = fl(D.z_sh(yh)) - 0.085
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
    Rr = RX(math.pi / 2)        # local Z -> -Y (faces the rear)
    # high-mount brake light inside the rear window
    yb = fl(D.gr_rear(0.0)) - 0.035
    zb = fl(D.T_roof(0.0, yb)) - 0.085
    b.box((0.30, 0.03, 0.028), T((0, yb, zb)), 'trim', bevel=0.004)
    b.box((0.27, 0.004, 0.018), T((0, yb - 0.016, zb)), 'lamp_brake')
    b.done(sharp=40)

    br = MB('bumper_R')
    for sx in (1, -1):
        p, n = rear_pt(sx * 0.66, 0.535)
        if p is not None:
            ang = math.atan2(-n.x, -n.y)
            br.box((0.13, 0.010, 0.034), T(p + Vector((0, 0.001, 0))) @ RZ(-ang), 'trim', bevel=0.003)
            br.box((0.12, 0.006, 0.026), T(p + Vector((0, -0.004, 0))) @ RZ(-ang), 'lamp_tail')
    p, n = rear_pt(0.0, 0.33)
    br.box((0.17, 0.03, 0.062), T(p + Vector((0, 0.004, 0))), 'trim', bevel=0.006)
    br.box((0.15, 0.006, 0.045), T(p + Vector((0, -0.012, 0))), 'lamp_brake')
    lip = []
    for xx in np.linspace(-0.74, 0.74, 25):
        pp, _ = rear_pt(xx, 0.285)
        lip.append((xx, (pp.y if pp else -2.0) + 0.004, 0.262))
    br.tube(lip, 1.0, 'trim', segs=8, squash=(0.016, 0.02))
    br.done(sharp=40)

    bt = MB('bootlid')
    for sx in (1, -1):
        p, n = rear_pt(sx * 0.12, 0.868)
        if p is not None:
            bt.box((0.05, 0.016, 0.012), T(p + Vector((0, -0.004, 0))), 'trim', bevel=0.003)
    p, n = rear_pt(0.0, 0.70)
    bt.cyl(0.013, 0.013, 0.006, T(p + Vector((0, -0.002, 0))) @ RX(math.pi / 2), 'metal_bright', segs=14)
    bt.cyl(0.008, 0.008, 0.008, T(p + Vector((0, -0.003, 0))) @ RX(math.pi / 2), 'metal_dark', segs=10)
    # small lip spoiler along the trailing edge of the boot lid
    P = []
    for xx in np.linspace(-0.64, 0.64, 21):
        yy = fl(D.rear_y(abs(xx))) + 0.105
        zz = fl(D.T_low(xx, yy))
        P.append([(xx, yy + 0.07, zz - 0.001), (xx, yy + 0.02, zz + 0.012), (xx, yy - 0.035, zz + 0.030), (xx, yy - 0.047, zz + 0.022), (xx, yy - 0.040, zz - 0.004)])
    bt.grid(P, 'paint')
    bt.flip_last()
    bt.done(sharp=50)

    bb = MB('body')
    for sx in (1, -1):
        pts = []
        for yy in np.linspace(0.13, -1.02, 16):
            xr = fl(D.roof_side(yy)) - 0.050
            pts.append((sx * xr, yy, fl(D.T_roof(xr, yy)) + 0.002))
        bb.tube(pts, 1.0, 'trim', segs=6, squash=(0.0045, 0.011))
        p, n = side_pt(sx, 0.80, 0.775)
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
