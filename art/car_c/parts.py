"""Exterior detail parts, wheels and engine of the Aurelle Trophee."""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix
import design as D
import body, layout
from builder import *
from common import sstep

fl = float
XW, YW, ZW = D.XW, D.YW, D.ZW
WHEELS = {'FL': (-1, 1), 'FR': (1, 1), 'RL': (-1, -1), 'RR': (1, -1)}
NODE_ORIGIN = {}
INFO = {'head': [], 'drive': [], 'exhaust': [], 'brake': []}     # Blender-axis points for out/car.json


def sw(b, key):
    """Point the last primitive at one of the three metal swatches of the paint atlas."""
    u, v = layout.SW[key]
    for f in b.last:
        for lp in f.loops:
            lp[b.uv].uv = (-1.0 - u, v)
    return b


def ribbon(b, pts, nrms, w, h, key='m3', bev=0.006, sink=0.004):
    """Raised strip of paint along a path on the body. pts/nrms: surface points and normals."""
    n = len(pts)
    pts = [Vector(p) for p in pts]; nrms = [Vector(q).normalized() for q in nrms]
    P = []
    for i in range(n):
        t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
        sd = t.cross(nrms[i]).normalized()
        p = pts[i]; nn = nrms[i]
        P.append([p - sd * (w / 2) - nn * sink, p - sd * (w / 2 - bev) + nn * h, p + sd * (w / 2 - bev) + nn * h, p + sd * (w / 2) - nn * sink])

    def out(c):
        k = min(range(n), key=lambda i: (pts[i] - c).length_squared)
        return nrms[k]
    b.grid(P, 'paint').orient_last(out)
    sw(b, key)
    for e in (0, -1):
        b.quad([P[e][0], P[e][1], P[e][2], P[e][3]], 'paint').orient_last(lambda c, e=e: (pts[e] - pts[e + (1 if e == 0 else -1)]))
        sw(b, key)
    return b


# ------------------------------------------------------------------ wheels
def wheel(tag):
    sx, sy = WHEELS[tag]
    c = Vector((sx * XW, sy * YW, ZW))
    NODE_ORIGIN['wheel_' + tag] = c
    NODE_ORIGIN['caliper_' + tag] = c
    M = T(c) @ (Z2X if sx > 0 else RZ(math.pi) @ Z2X)
    b = MB('wheel_' + tag)
    kz = 0.135 / 0.105
    kr = lambda r: 0.238 + (r - 0.190) * (D.RT - 0.238) / (0.320 - 0.190)
    tyre = [(0.190, -0.074), (0.197, -0.088), (0.224, -0.100), (0.262, -0.105), (0.295, -0.101), (0.311, -0.093),
            (0.3185, -0.080), (0.3200, -0.04), (0.3200, 0.0), (0.3200, 0.04), (0.3185, 0.080), (0.311, 0.093),
            (0.295, 0.101), (0.262, 0.105), (0.224, 0.100), (0.197, 0.088), (0.190, 0.074)]
    b.lathe([(kr(r), z * kz) for r, z in tyre], M, 'tyre', segs=64, uvrect=(0, 0, 1, 1))
    nb = 46
    for ri, z in enumerate((-0.088, -0.030, 0.030, 0.088)):
        for k in range(nb):
            a = 2 * math.pi * (k + (0.5 if ri % 2 else 0.0)) / nb
            skew = 0.25 if ri in (1, 2) else -0.2
            b.box((0.0085, 0.033, 0.044 if ri in (1, 2) else 0.038),
                  M @ RZ(a) @ T(D.RT + 0.0015, 0, z) @ RX(skew * (1 if ri % 2 else -1)), 'tyre')
            b.pal((0.5, 0.5))
    dr = 0.048
    rim = [(0.196, 0.070), (0.2015, 0.086), (0.2005, 0.094), (0.195, 0.097), (0.189, 0.093), (0.184, 0.083),
           (0.180, 0.060), (0.177, 0.0), (0.175, -0.088), (0.188, -0.094), (0.196, -0.088)]
    b.lathe([(r + dr, z * kz) for r, z in rim], M, 'rim', segs=56)
    hub = [(0.080, 0.020), (0.080, 0.058), (0.074, 0.066), (0.046, 0.068)]
    b.lathe(hub, M, 'rim', segs=40)
    cap = [(0.046, 0.068), (0.045, 0.078), (0.038, 0.084), (0.020, 0.087), (0.0005, 0.0875)]
    b.lathe(cap, M, 'metal_bright', segs=24)
    emblem(b, M @ T(0, 0, 0.0868))
    ns = 7
    for k in range(ns):
        a = 2 * math.pi * k / ns
        for da in (-0.115, 0.115):
            path = [(0.066, 0.056), (0.110, 0.064), (0.160, 0.078), (0.200, 0.090), (0.229, 0.097)]
            pts = []
            for r, z in path:
                aa = a + da * (r - 0.02) / 0.21
                pts.append(M @ Vector((r * math.cos(aa), r * math.sin(aa), z)))
            b.tube(pts, 1.0, 'rim', segs=10, caps=False, squash=(0.0105, 0.0175), scale=[1.35, 1.05, 0.92, 0.88, 0.95])
    for k in range(5):
        a = 2 * math.pi * (k + 0.5) / 5
        b.cyl(0.0105, 0.0095, 0.022, M @ RZ(a) @ T(0.060, 0, 0.074), 'metal_bright', segs=6)
    b.cyl(0.0035, 0.0035, 0.03, M @ RZ(0.3) @ T(0.212, 0, 0.094) @ RY(-0.9), 'metal_dark', segs=6)
    kd = 1.30
    disc = [(0.086, -0.052), (0.152, -0.052), (0.152, -0.044), (0.141, -0.044), (0.141, -0.032), (0.152, -0.032),
            (0.152, -0.024), (0.090, -0.024), (0.086, -0.004), (0.060, 0.012), (0.05, 0.02)]
    b.lathe([(r * kd, z * kz) for r, z in disc], M, 'disc', segs=48)
    for k in range(36):
        a = 2 * math.pi * k / 36
        b.box((0.018, 0.004, 0.014), M @ RZ(a) @ T(0.146 * kd, 0, -0.038 * kz) @ RZ(0.5), 'disc')
    b.done(sharp=35)
    cnode = MB('caliper_' + tag)
    ang = math.radians(150 if sy > 0 else 30)
    cc = c + Vector((-sx * 0.050, math.cos(ang) * 0.166, math.sin(ang) * 0.166))
    Mc = T(cc) @ RX(ang - math.pi / 2)
    cnode.box((0.10, 0.21, 0.078), Mc, 'caliper', bevel=0.012)
    for dy in (-0.062, 0.062):
        cnode.cyl(0.009, 0.009, 0.105, Mc @ T(0, dy, 0.0) @ RY(math.pi / 2), 'metal_dark', segs=8)
    cnode.box((0.05, 0.095, 0.30), T(c + Vector((-sx * 0.115, 0, 0.01))), 'metal_dark', bevel=0.012)
    cnode.cyl(0.058, 0.058, 0.08, T(c + Vector((-sx * 0.075, 0, 0))) @ Z2X, 'metal_dark', segs=20)
    cnode.done(sharp=35)
    INFO['brake'].append(c + Vector((-sx * 0.06, 0, 0)))


def suspension():
    b = MB('underbody')
    for tag, (sx, sy) in WHEELS.items():
        c = Vector((sx * XW, sy * YW, ZW))
        top = Vector((sx * 0.60, sy * YW - 0.02 * sy, 0.66 if sy > 0 else 0.80))
        bot = c + Vector((-sx * 0.13, 0, 0.11))
        ax = (top - bot).normalized()
        b.tube([bot, bot + ax * 0.20], 0.030, 'metal_bright', segs=14)
        b.tube([bot + ax * 0.20, top], 0.013, 'metal_dark', segs=8)
        Ma = T(bot + ax * 0.17) @ align_z(ax)
        Ls = (top - bot).length - 0.19
        pts = [Ma @ Vector((0.058 * math.cos(t), 0.058 * math.sin(t), Ls * t / (2 * math.pi * 5)))
               for t in np.linspace(0, 2 * math.pi * 5, 60)]
        b.tube(pts, 0.0072, 'caliper', segs=6)
        b.cyl(0.066, 0.066, 0.012, T(bot + ax * 0.165) @ align_z(ax), 'metal_dark', segs=20)
        hub = c + Vector((-sx * 0.12, 0, -0.105))
        for dy in (-0.17, 0.15):
            b.tube([hub, Vector((sx * 0.32, sy * YW + dy, 0.255))], 0.018, 'metal_dark', segs=8)
        b.tube([c + Vector((-sx * 0.08, 0, 0)), Vector((sx * 0.18, sy * YW, ZW + 0.01))], 0.019, 'metal_dark', segs=10)
        b.tube([c + Vector((-sx * 0.12, -0.12 * sy, 0.0)), Vector((sx * 0.25, sy * YW - 0.14 * sy, ZW + 0.0))], 0.010, 'metal_bright', segs=6)
        # wheel well liner
        R = D.RA + 0.012
        P = []
        xo = 0.86
        for a in np.linspace(math.radians(-25), math.radians(205), 26):
            yy = sy * YW + R * math.cos(a); zz = ZW + R * math.sin(a)
            sp, _ = side_pt(sx, yy, zz)
            if sp is not None:
                xo = abs(sp.x) - 0.012
            P.append([(sx * xx, yy, zz) for xx in (0.50, 0.66, min(0.82, xo - 0.04), xo)])
        b.grid(P, 'underbody').orient_last(lambda q, c=c: Vector((0, c.y - q.y, c.z - q.z)))
        # inner wall of the well: follows the arc, so it never stands above the liner (it used to poke through the front lid)
        arc = [(sy * YW + R * math.cos(a), ZW + R * math.sin(a)) for a in np.linspace(math.radians(-25), math.radians(205), 26)]
        P = [[(sx * 0.50, yy, zz) for yy, zz in arc], [(sx * 0.50, yy, min(zz, 0.20)) for yy, zz in arc]]
        b.grid(P, 'underbody').orient_last(lambda q, sx=sx: Vector((sx, 0, 0)))
    dn = lambda q: Vector((0, 0, -1))
    for xw, ys in ((0.80, (-0.94, -0.3, 0.3, 0.94)), (0.50, (0.94, 1.60)), (0.50, (-1.66, -0.94))):
        b.grid([[(xx, yy, 0.232) for xx in (-xw, 0, xw)] for yy in ys], 'underbody').orient_last(dn)
    # skid plates: bright alloy, the front one wraps up under the chin, the rear one rises as a diffuser
    xs = np.linspace(-0.62, 0.62, 15)
    P = []
    for t in np.linspace(0, 1, 9):
        row = []
        for xx in xs:
            pp, _ = front_pt(xx, 0.262)
            yf = (pp.y if pp else 2.2) - 0.004
            row.append((xx, 1.56 + (yf - 1.56) * t, 0.214 + 0.040 * t ** 3))
        P.append(row)
    b.grid(P, 'metal_bright').orient_last(dn)
    xs = np.linspace(-0.56, 0.56, 13)
    P = []
    for t in np.linspace(0, 1, 8):
        row = []
        for xx in xs:
            pp, _ = rear_pt(xx, 0.315)
            yr = (pp.y if pp else -2.1) + 0.004
            row.append((xx, -1.62 + (yr + 1.62) * t, 0.222 + 0.085 * t ** 2))
        P.append(row)
    b.grid(P, 'metal_bright').orient_last(dn)
    for xx in (-0.5, -0.25, 0, 0.25, 0.5):
        b.cyl(0.012, 0.012, 0.006, T((xx, 1.66, 0.211)), 'metal_dark', segs=6)
        b.cyl(0.012, 0.012, 0.006, T((xx * 0.9, -1.70, 0.220)), 'metal_dark', segs=6)
    for xx in (-0.36, -0.18, 0.0, 0.18, 0.36):          # diffuser fins
        b.box((0.008, 0.40, 0.05), T((xx, -1.93, 0.262)) @ RX(-0.20), 'trim')
    b.done(sharp=40)


# ------------------------------------------------------------------ lamps
def hl_z(x):
    return 0.588 + 0.082 * (x - 0.38) + 0.004


def lamps():
    b = MB('lamps'); g = MB('lamps_glass')
    me = body.KEEP.get('lampglass')
    if me is not None:
        bm = bmesh.new(); bm.from_mesh(me)
        cn = bm.verts.layers.float_vector.get('cn')
        for f in bm.faces:
            c = f.calc_center_median()
            front = c.y > 0
            vs = []
            for v in f.verts:
                if front:
                    p = v.co + body.lamp_dir(v.co) * 0.058 - Vector(v[cn]) * 0.004
                else:
                    p = v.co - Vector(v[cn]) * 0.020
                vs.append(b.bm.verts.new(p))
            nf = b.bm.faces.new(vs)
            nf.material_index = b.mi('trim'); nf.smooth = True; nf[b.born] = 1
        bm.free()
        bmesh.ops.remove_doubles(b.bm, verts=b.bm.verts, dist=1e-5)
        b.adopt()
    fy = lambda c: Vector((0, 1, 0))
    for sx in (1, -1):
        # headlamp: four square cells in a row, each a little stepped chrome box round a square emitter
        for k in range(4):
            xc = 0.426 + 0.080 * k
            zc = hl_z(xc)
            p, _ = front_pt(sx * xc, zc)
            if p is None:
                continue
            hw, hh = 0.0355, 0.028
            y0 = p.y - 0.010; y1 = p.y - 0.034; y2 = p.y - 0.046
            ring = lambda w, h_, y: [(sx * xc - w, y, zc - h_), (sx * xc + w, y, zc - h_), (sx * xc + w, y, zc + h_), (sx * xc - w, y, zc + h_), (sx * xc - w, y, zc - h_)]
            b.grid([ring(hw, hh, y0), ring(hw * 0.62, hh * 0.62, y1)], 'lamp_reflector').orient_last(lambda c, xc=xc, zc=zc: Vector((sx * xc - c.x, 0.5, zc - c.z)))
            b.grid([ring(hw * 0.62, hh * 0.62, y1), ring(hw * 0.50, hh * 0.50, y2)], 'metal_bright').orient_last(lambda c, xc=xc, zc=zc: Vector((sx * xc - c.x, 0.5, zc - c.z)))
            q = ring(hw * 0.50, hh * 0.50, y2)[:4]
            b.quad(q, 'lamp_head').orient_last(fy)
            b.grid([ring(hw + 0.004, hh + 0.004, y0), ring(hw, hh, y0)], 'trim').orient_last(fy)
            INFO['head'].append(Vector((sx * xc, p.y - 0.02, zc)))
        # indicator blade at the outer end, daytime strip under the cells
        p, _ = front_pt(sx * 0.742, hl_z(0.742) + 0.008)
        if p is not None:
            b.box((0.060, 0.008, 0.030), T(p + Vector((0, -0.040, 0))) @ RZ(-sx * 0.62), 'lamp_indicator')
        # tail: one thin bar across the car; ribbed panels behind a smooth lens
        for x0, x1, mat in ((0.004, 0.30, 'lamp_brake'), (0.308, 0.62, 'lamp_tail'), (0.628, 0.755, 'lamp_indicator'), (0.763, 0.868, 'lamp_tail')):
            chamber(b, sx, x0, x1, 0.7465, 0.7715, mat, True, depth=0.010, pitch=0.010, amp=0.0015)
        pq, _ = rear_pt(sx * 0.15, 0.759)
        if pq is not None:
            INFO.setdefault('brake_lamp', []).append(pq.copy())
    # pod of four round driving lamps on a bar across the nose
    axis = Vector((0, 0.985, 0.17)).normalized()
    R = 0.082
    for cx in (-0.315, -0.105, 0.105, 0.315):
        yb = 2.075 - 0.10 * (abs(cx) / 0.4) ** 2
        zs = fl(D.T_low(cx, yb))
        c = Vector((cx, yb + 0.03, zs + 0.028 + R))
        M = T(c) @ align_z(axis)
        shell = [(R + 0.007, 0.004), (R + 0.007, -0.022), (R * 0.93, -0.052), (R * 0.66, -0.080), (R * 0.30, -0.094), (0.0005, -0.096)]
        b.lathe(shell, M, 'trim', segs=32).orient_last(lambda q, c=c: q - (c - axis * 0.04))
        bowl = [(R, 0.0), (R * 0.93, -0.014), (R * 0.72, -0.034), (R * 0.42, -0.047), (0.008, -0.052)]
        b.lathe(bowl, M, 'lamp_reflector', segs=32).orient_last(lambda q, c=c: (c + axis * 0.05) - q)
        b.lathe([(R + 0.009, -0.004), (R + 0.009, 0.006), (R + 0.004, 0.010), (R - 0.002, 0.008), (R - 0.003, 0.0)], M, 'metal_bright', segs=32)
        b.cyl(0.009, 0.007, 0.034, M @ T(0, 0, -0.030), 'lamp_drive', segs=10)
        b.cyl(0.016, 0.016, 0.004, M @ T(0, 0, -0.012), 'metal_bright', segs=12)
        lens = [(R - 0.002, 0.004), (R * 0.8, 0.0075), (R * 0.5, 0.010), (R * 0.2, 0.011), (0.0005, 0.0112)]
        g.lathe(lens, M, 'lamp_glass', segs=32)
        b.tube([c - axis * 0.06 + Vector((0, 0, -R * 0.75)), Vector((cx, yb - 0.01, zs - 0.004))], 0.010, 'metal_dark', segs=8)
        INFO['drive'].append(c.copy())
    bar = []
    for xx in np.linspace(-0.44, 0.44, 13):
        yb = 2.075 - 0.10 * (abs(xx) / 0.4) ** 2
        bar.append((xx, yb - 0.035, fl(D.T_low(xx, yb)) + 0.028 + R * 0.25))
    b.tube(bar, 0.011, 'metal_dark', segs=8)
    for sx in (-1, 1):
        xx = sx * 0.44; yb = 2.075 - 0.10 * (0.44 / 0.4) ** 2
        b.tube([bar[0 if sx < 0 else -1], (xx, yb - 0.04, fl(D.T_low(xx, yb - 0.04)) - 0.004)], 0.010, 'metal_dark', segs=8)
    b.done(sharp=40); g.done(sharp=60)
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



def outline_pts(f, cx, cz, n=56, rmax_=0.6):
    """Points of the zero line of a 2D signed distance f(a, b) around (cx, cz)."""
    out = []
    for k in range(n):
        a = 2 * math.pi * k / n
        lo, hi = 0.0, rmax_
        for _ in range(28):
            mid = (lo + hi) / 2
            if f(cx + mid * math.cos(a), cz + mid * math.sin(a)) < 0:
                lo = mid
            else:
                hi = mid
        out.append((cx + lo * math.cos(a), cz + lo * math.sin(a)))
    return out


def emblem(b, M):
    """Aurelle emblem: a little cast ingot (a bar with sloped sides), 62 mm long. Local Z faces the viewer, X along it."""
    L, W, H = 0.062, 0.017, 0.0055
    lo = [(-L / 2, -W / 2), (L / 2, -W / 2), (L / 2, W / 2), (-L / 2, W / 2)]
    k1, k2 = 0.80, 0.56
    hi = [(x * k1, y * k2) for x, y in lo]
    P0 = [M @ Vector((x, y, -0.002)) for x, y in lo]; P1 = [M @ Vector((x, y, 0.0008)) for x, y in lo]; P2 = [M @ Vector((x, y, H)) for x, y in hi]
    cen = M @ Vector((0, 0, 0)); zc = (M.to_3x3() @ Vector((0, 0, 1))).normalized()
    out = lambda c: (c - cen) + zc * 0.004
    b.grid([P0 + P0[:1], P1 + P1[:1], P2 + P2[:1]], 'metal_bright').orient_last(out)
    b.quad(P2, 'metal_bright').orient_last(lambda c: zc)


def nose_tail():
    b = MB('bumper_F'); bb = MB('body')

    def strip(node, ptfn, sgn, x0, x1, z0, z1, back, mat, nx=12, nz=4, uvs=42.0):
        P = []
        for zz in np.linspace(z0, z1, nz + 1):
            row = []
            for xx in np.linspace(x0, x1, nx + 1):
                p, _ = ptfn(xx, zz)
                if p is None:
                    p = Vector((xx, sgn * 2.0, zz))
                row.append((xx, p.y - sgn * back, zz))
            P.append(row)
        node.grid(P, mat, uvfn=lambda co: (co.x * uvs, co.z * uvs)).orient_last(lambda c: Vector((0, sgn, 0)))

    # tall grille: mesh, dark box behind, a surround in the third metal
    strip(bb, front_pt, 1, -0.20, 0.20, 0.285, 0.665, 0.030, 'mesh', nx=8, nz=8)
    strip(bb, front_pt, 1, -0.22, 0.22, 0.27, 0.68, 0.085, 'underbody', nx=4, nz=4)
    ring = outline_pts(body._fgr, 0.0, 0.48)
    pts = []; nr = []
    for x, z in ring + ring[:1]:
        p, n = front_pt(x, z)
        pts.append(p); nr.append(n)
    ribbon(bb, pts, nr, 0.030, 0.008, 'm3')
    for xx in (-0.085, 0.0, 0.085):                 # three fine upright bars
        col = []
        for zz in np.linspace(0.305, 0.640, 8):
            p, _ = front_pt(xx, zz)
            col.append(p + Vector((0, -0.018, 0)))
        bb.tube(col, 1.0, 'metal_bright', segs=6, squash=(0.004, 0.009))
    # side intakes
    for sx in (-1, 1):
        a, c2 = (0.25, 0.86) if sx > 0 else (-0.86, -0.25)
        strip(b, front_pt, 1, a, c2, 0.285, 0.47, 0.040, 'mesh', nx=10, nz=3)
        strip(b, front_pt, 1, a, c2, 0.27, 0.48, 0.11, 'underbody', nx=4, nz=2)
        for zz in (0.345, 0.40):
            row = []
            for xx in np.linspace(0.29, 0.81, 9):
                p, _ = front_pt(sx * xx, zz)
                row.append(p + Vector((0, -0.022, 0)))
            b.tube(row, 1.0, 'trim', segs=6, squash=(0.010, 0.005))
    # front plate, low on the grille
    w, h = 0.36, 0.085
    Mp, yo, tb = plate_frame(front_pt, 0.352, w + 0.01, h + 0.008, 1.0)
    b.box((w + 0.01, tb, h + 0.008), Mp @ T(0, yo - tb / 2, 0), 'trim')
    yq = yo + 0.0008
    b.quad([Mp @ Vector((w / 2, yq, -h / 2)), Mp @ Vector((-w / 2, yq, -h / 2)), Mp @ Vector((-w / 2, yq, h / 2)), Mp @ Vector((w / 2, yq, h / 2))],
           'plate', uvs=[(0, 0.5), (1, 0.5), (1, 1), (0, 1)])
    # tow eye, splitter lip
    p, _ = front_pt(0.50, 0.275)
    loop = [(0.50 + 0.030 * math.cos(t), p.y + 0.012, 0.262 + 0.046 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 14)]
    b.tube(loop, 0.008, 'caliper', segs=6, caps=False)
    lip = []
    for xx in np.linspace(-0.80, 0.80, 27):
        pp, _ = front_pt(xx, 0.262)
        lip.append((xx, (pp.y if pp else 1.9) + 0.014, 0.243))
    b.tube(lip, 1.0, 'trim', segs=8, squash=(0.016, 0.024))
    b.done(sharp=40)
    # front lid: pins, emblem
    bn = MB('bonnet')
    for sx in (-1, 1):
        x, y = sx * 0.40, 1.78
        z = fl(D.T_low(x, y))
        bn.cyl(0.021, 0.021, 0.004, T((x, y, z + 0.002)), 'metal_bright', segs=16)
        bn.cyl(0.004, 0.004, 0.022, T((x, y, z + 0.012)), 'metal_bright', segs=8)
        bn.tube([(x - 0.02, y, z + 0.016), (x + 0.024, y, z + 0.016)], 0.0018, 'metal_dark', segs=5)
    bn.done(sharp=40)
    # roof scoop, aerials
    scoop(bb, D.T_roof, 0.0, 0.165, -0.24, 0.15, 0.058, 'paint')
    for x, ln in ((-0.30, 0.40), (0.30, 0.25)):
        y = -0.30; z = fl(D.T_roof(x, y))
        bb.cyl(0.018, 0.012, 0.014, T((x, y, z + 0.006)), 'trim', segs=12)
        bb.tube([(x, y, z + 0.01), (x, y - ln * 0.30, z + ln)], 0.0022, 'metal_dark', segs=5)
    # tail: mesh vent, plate on it, emblem over the lamp
    strip(bb, rear_pt, -1, -0.76, 0.76, 0.59, 0.722, 0.035, 'mesh', nx=16, nz=3)
    strip(bb, rear_pt, -1, -0.78, 0.78, 0.58, 0.73, 0.12, 'underbody', nx=6, nz=2)
    w, h = 0.52, 0.11
    Mp, yo, tb = plate_frame(rear_pt, 0.656, w + 0.01, h + 0.008, -1.0)
    bb.box((w + 0.01, tb, h + 0.008), Mp @ T(0, yo + tb / 2, 0), 'trim')
    yq = yo - 0.0008
    bb.quad([Mp @ Vector((-w / 2, yq, -h / 2)), Mp @ Vector((w / 2, yq, -h / 2)), Mp @ Vector((w / 2, yq, h / 2)), Mp @ Vector((-w / 2, yq, h / 2))],
            'plate', uvs=[(0, 0), (1, 0), (1, 0.5), (0, 0.5)])
    Mb, yb, _ = plate_frame(rear_pt, 0.800, 0.07, 0.03, -1.0)
    emblem(bb, Mb @ T(0, yb - 0.003, 0) @ RX(math.pi / 2))
    p, _ = front_pt(0.0, 0.690)
    if p is not None:
        Mf, yf, _ = plate_frame(front_pt, 0.690, 0.07, 0.03, 1.0)
        emblem(bb, Mf @ T(0, yf - 0.003, 0) @ RX(-math.pi / 2))
    bb.done(sharp=40)
    # big central exhaust in its recess, reverse lamp, reflectors, tow eye
    br = MB('bumper_R')
    zc = 0.465
    p, _ = rear_pt(0.0, zc)
    ys = p.y
    strip(br, rear_pt, -1, -0.235, 0.235, 0.385, 0.545, 0.16, 'underbody', nx=4, nz=2)
    sl = lambda y, a, c2: [(a * math.cos(t), y, zc + c2 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 37)]
    a, c2 = 0.185, 0.050
    inw = lambda q: Vector((-q.x * 0.07, 0, zc - q.z))
    br.grid([sl(ys + 0.15, a, c2), sl(ys - 0.022, a, c2)], 'metal_bright').orient_last(lambda q: -inw(q))
    br.grid([sl(ys - 0.022, a, c2), sl(ys - 0.022, a - 0.007, c2 - 0.007)], 'metal_bright').orient_last(lambda q: Vector((0, -1, 0)))
    br.grid([sl(ys - 0.022, a - 0.007, c2 - 0.007), sl(ys + 0.13, a - 0.012, c2 - 0.012)], 'underbody').orient_last(inw)
    for xx in (-0.118, -0.039, 0.039, 0.118):
        Mt = T((xx, ys + 0.02, zc)) @ RX(math.pi / 2)
        br.lathe([(0.030, -0.11), (0.0345, -0.10), (0.0345, 0.0), (0.032, 0.002), (0.030, 0.0)], Mt, 'metal_dark', segs=18)
        br.lathe([(0.030, 0.0), (0.030, -0.10), (0.001, -0.10)], Mt, 'underbody', segs=18)
        INFO['exhaust'].append(Vector((xx, ys - 0.02, zc)))
    for sx in (1, -1):
        p, n = rear_pt(sx * 0.62, 0.50)
        if p is not None:
            ang = math.atan2(-n.x, -n.y)
            br.box((0.14, 0.010, 0.030), T(p + Vector((0, 0.001, 0))) @ RZ(-ang), 'trim', bevel=0.003)
            br.box((0.13, 0.006, 0.022), T(p + Vector((0, -0.004, 0))) @ RZ(-ang), 'lamp_tail')
        p, n = rear_pt(sx * 0.36, 0.345)
        if p is not None:
            br.box((0.10, 0.02, 0.04), T(p + Vector((0, 0.004, 0))), 'trim', bevel=0.005)
            br.box((0.088, 0.006, 0.028), T(p + Vector((0, -0.008, 0))), 'lamp_reverse' if sx > 0 else 'lamp_brake')
    p, _ = rear_pt(-0.52, 0.33)
    loop = [(-0.52 + 0.030 * math.cos(t), p.y - 0.012, 0.325 + 0.046 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 14)]
    br.tube(loop, 0.008, 'caliper', segs=6, caps=False)
    br.done(sharp=40)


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



# ------------------------------------------------------------------ the C line and the spine (third metal)
def skin_pt(sx, y, z):
    """Outermost point of the body side at (y, z): canopy or lower body."""
    best = None
    for mk in ('low', 'gh'):
        p, n = side_pt(sx, y, z, mk)
        if p is not None and (best is None or abs(p.x) > abs(best[0].x)):
            best = (p, n)
    return best


def dense_path(pts, nrms, mark, step=0.014):
    """Resample a path on the body every `step` metres, round its corners a little and press each sample back
    onto the outer skin (canopy or lower body, whichever is outside). Returns points, normals and the new index of `mark`."""
    P = []; N = []; mk_i = None
    for i in range(len(pts) - 1):
        if i == mark:
            mk_i = len(P)
        a, c = Vector(pts[i]), Vector(pts[i + 1])
        k = max(1, int(math.ceil((c - a).length / step)))
        for j in range(k):
            t = j / k
            P.append(a.lerp(c, t)); N.append(Vector(nrms[i]).lerp(Vector(nrms[i + 1]), t).normalized())
    P.append(Vector(pts[-1])); N.append(Vector(nrms[-1]).normalized())
    if mk_i is None:
        mk_i = len(P)
    for _ in range(4):
        P = [P[0]] + [(P[i - 1] + P[i] * 2 + P[i + 1]) / 4 for i in range(1, len(P) - 1)] + [P[-1]]
    out = []; outn = []
    for p, n in zip(P, N):
        best = None
        for mk in ('gh', 'low'):
            loc, nor, idx, dist = body.MASTER[mk][0].find_nearest(p)
            if loc is None or dist > 0.06:
                continue
            if nor.dot(n) < 0:
                nor = -nor
            d = (loc - p).dot(n)
            if best is None or d > best[0]:
                best = (d, loc.copy(), nor.copy())
        if best is None:
            out.append(p); outn.append(n)
        else:
            out.append(best[1]); outn.append(best[2])
    # where the path steps from the canopy onto the deck the normal turns at once: spread that turn over a few samples
    # (otherwise the strip twists into a little tab there) and take the step out of the positions
    for _ in range(7):
        outn = [outn[0]] + [(outn[i - 1] + outn[i] * 2 + outn[i + 1]).normalized() for i in range(1, len(outn) - 1)] + [outn[-1]]
    for _ in range(4):
        out = [out[0]] + [(out[i - 1] + out[i] * 2 + out[i + 1]) / 4 for i in range(1, len(out) - 1)] + [out[-1]]
    return out, outn, mk_i


def junction_curve():
    """Where the canopy meets the lower body (right side), from beside the door back round the tail of the canopy to the
    centre line. It is the border between the second metal (canopy) and the leading metal (haunches, tail) in the livery."""
    cx, cy = 0.0, -1.30

    def g(x, y):
        a, _ = top_pt(x, y, 'gh'); c, _ = top_pt(x, y, 'low')
        if a is None:
            return -1.0, (c.z if c is not None else 0.0)
        if c is None:
            return 1.0, a.z
        return a.z - c.z, max(a.z, c.z)
    pts = []
    for th in np.linspace(math.radians(40), math.pi, 150):
        dx, dy = math.sin(th), math.cos(th)
        lo, hi = 0.10, 1.30
        if g(cx + dx * lo, cy + dy * lo)[0] <= 0:
            continue
        for _ in range(22):
            mid = (lo + hi) / 2
            if g(cx + dx * mid, cy + dy * mid)[0] > 0:
                lo = mid
            else:
                hi = mid
        r = (lo + hi) / 2
        x, y = cx + dx * r, cy + dy * r
        pts.append(Vector((x, y, g(x, y)[1])))
    return pts


def c_line():
    b = MB('body')
    R = lambda y: body.RAILZ(y) - 0.022
    for sx in (-1, 1):
        pts = []; nr = []

        def add(pp):
            if pp is not None and pp[0] is not None:
                pts.append(pp[0]); nr.append(pp[1])
        # it starts at the foot of the screen pillar, climbs the pillar just ahead of the door glass ...
        za, zb = body._zAb + 0.075, body._zAt - 0.040
        for z in np.linspace(za, zb, 8):
            add(side_pt(sx, body._aline(z) + 0.024, z, 'gh'))
        # ... and runs back along the roof rail to behind the door
        for y in np.linspace(body._yAt - 0.045, -0.50, 13):
            add(side_pt(sx, y, R(y), 'gh'))
        # down the rear pillar of the canopy
        for y, z in ((-0.585, 1.135), (-0.655, 1.075), (-0.715, 1.01), (-0.755, 0.955)):
            add(side_pt(sx, y, z, 'gh'))
        # across the deck to the shoulder
        y = -0.79
        x0 = fl(D.gb_side(y)) + 0.012
        p, n = side_pt(sx, y - 0.05, fl(D.z_sh(y - 0.05)) - 0.06)
        x1 = abs(p.x) - 0.045
        for k in range(5):
            xx = x0 + (x1 - x0) * k / 4
            add(top_pt(sx * xx, y - 0.045 * k / 4, 'low'))
        ntop = len(pts)
        # down the flank in a full curve and forward along the sill
        for y, z in ((-0.845, 0.845), (-0.855, 0.80), (-0.862, 0.74), (-0.862, 0.68), (-0.850, 0.62), (-0.822, 0.56), (-0.775, 0.51),
                     (-0.705, 0.47), (-0.61, 0.444), (-0.50, 0.432), (-0.36, 0.428), (-0.2, 0.428), (0.0, 0.428), (0.2, 0.428),
                     (0.4, 0.428), (0.6, 0.428), (0.75, 0.428), (0.86, 0.430)):
            add(side_pt(sx, y, z, 'low'))
        # sample finely and press every sample back onto the skin: between sparse samples the strip dived under the surface
        pts, nr, ntop = dense_path(pts, nr, ntop)
        ribbon(b, pts, nr, 0.036, 0.007, 'm3')
        if sx > 0:
            INFO['cline'] = [p.copy() for p in pts]
            INFO['cline_top'] = ntop
    INFO['junction'] = junction_curve()
    b.done(sharp=50)


def flank_intakes():
    """Dark duct and mesh behind the opening in each flank."""
    b = MB('body')
    for sx in (-1, 1):
        P = []; Q = []
        for zz in np.linspace(0.52, 0.80, 5):
            row = []; row2 = []
            for yy in np.linspace(-0.52, -0.83, 6):
                p, _ = side_pt(sx, yy, zz)
                if p is None:
                    p = Vector((sx * 0.9, yy, zz))
                row.append((p.x - sx * 0.035, yy, zz)); row2.append((p.x - sx * 0.12, yy - 0.06, zz))
            P.append(row); Q.append(row2)
        b.grid(P, 'mesh', uvfn=lambda co: (co.y * 42.0, co.z * 42.0)).orient_last(lambda c: Vector((sx, 0, 0)))
        b.grid(Q, 'underbody').orient_last(lambda c: Vector((sx, 0.3, 0)))
    b.done(sharp=40)


def spine():
    def top_any(y):
        best = None
        for mk in ('low', 'gh'):
            p, n = top_pt(0.0005, y, mk)
            if p is not None and (best is None or p.z > best[0].z):
                best = (p, n)
        return best
    for node, y0, y1, n in (('body', 2.135, 2.045, 4), ('bonnet', 2.02, 1.03, 22), ('body', -0.262, -0.855, 14),
                            ('bootlid', -0.865, -1.525, 13), ('body', -1.54, -1.975, 10)):
        b = MB(node)
        pts = []; nr = []
        for y in np.linspace(y0, y1, n):
            pp = top_any(y)
            if pp is not None:
                pts.append(pp[0]); nr.append(Vector((0, pp[1].y, pp[1].z)))
        ribbon(b, pts, nr, 0.030, 0.011, 'm3', bev=0.011)
        b.done(sharp=50)


# ------------------------------------------------------------------ engine on show under the cover
def engine():
    b = MB('body')
    zt = lambda x, y: fl(D.T_roof(x, y))
    cen = Vector((0, -1.2, 0.85))
    inw = lambda q: cen - q
    # bay lined with bright heat shield so the engine is lit from all round
    b.grid([[(xx, yy, 0.56) for xx in (-0.60, 0, 0.60)] for yy in (-1.70, -1.25, -0.845)], 'underbody').orient_last(lambda q: Vector((0, 0, 1)))
    def zs(x, y):
        best = None
        for mk in ('gh', 'low'):
            p, n = top_pt(x, y, mk)
            if p is not None and (best is None or p.z > best):
                best = p.z
        return min(best if best is not None else 0.90, zt(x, y)) - 0.035
    for yy in (-0.845, -1.70):
        b.grid([[(xx, yy, 0.56) for xx in (-0.60, -0.3, 0, 0.3, 0.60)], [(xx, yy, zs(xx, yy)) for xx in (-0.52, -0.3, 0, 0.3, 0.52)]], 'metal_bright').orient_last(inw)
    for sx in (-1, 1):
        ys = (-1.70, -1.4, -1.1, -0.845)
        b.grid([[(sx * 0.60, yy, 0.56) for yy in ys], [(sx * 0.52, yy, zs(sx * 0.52, yy)) for yy in ys]], 'metal_bright').orient_last(inw)
    # block, sump pan, front cover
    b.box((0.50, 0.66, 0.26), T((0, -1.19, 0.70)), 'metal_dark', bevel=0.02)
    b.box((0.30, 0.05, 0.22), T((0, -0.895, 0.74)), 'metal_dark', bevel=0.01)
    for sx in (-1, 1):
        # cam covers in the third metal, ribbed
        Mc = T((sx * 0.165, -1.19, 0.855)) @ RY(sx * 0.42)
        b.box((0.19, 0.60, 0.07), Mc, 'paint', bevel=0.018); sw(b, 'm3')
        for k in range(9):
            b.box((0.15, 0.012, 0.012), Mc @ T(0, -0.25 + k * 0.0625, 0.038), 'paint'); sw(b, 'm3')
        for k in range(4):
            b.cyl(0.013, 0.013, 0.012, Mc @ T(0.0, -0.22 + k * 0.146, 0.046), 'metal_dark', segs=10)
        # the big polished intake pipe over each bank, following the line of the cover
        xp = sx * 0.185
        path = [(xp, y, zt(xp, y) - 0.105) for y in np.linspace(-0.975, -1.415, 8)]
        b.tube(path, 0.064, 'paint', segs=22); sw(b, 'm1')
        b.sphere(0.064, T(path[-1]), 'paint', u=20, v=10, scale=(1, 0.75, 1)); sw(b, 'm1')
        for i in (1, 3, 5):
            b.tube([Vector(path[i]) + Vector((0, 0.012, 0)), Vector(path[i]) - Vector((0, 0.012, 0))], 0.0675, 'metal_bright', segs=22)
        # it sweeps out to the flank at the front
        p0 = Vector(path[0])
        b.tube([p0, p0 + Vector((sx * 0.02, 0.05, -0.004)), p0 + Vector((sx * 0.10, 0.075, -0.02)), p0 + Vector((sx * 0.22, 0.07, -0.05)),
                p0 + Vector((sx * 0.31, 0.02, -0.10))], 0.064, 'paint', segs=22, scale=[1.0, 1.0, 1.0, 1.0, 1.08]); sw(b, 'm1')
        # runners down to the heads
        for k in range(4):
            y = -1.03 - k * 0.118
            zc = zt(xp, y) - 0.105
            b.tube([(xp - sx * 0.02, y, zc - 0.045), (xp - sx * 0.05, y, zc - 0.085), (sx * 0.105, y, 0.905)], 0.021, 'metal_bright', segs=10)
        # fuel rail, coil packs
        b.tube([(sx * 0.075, -0.97, 0.925), (sx * 0.075, -1.42, 0.915)], 0.008, 'caliper', segs=6)
    # valley cover with the maker's ingot
    b.box((0.10, 0.52, 0.03), T((0, -1.19, 0.905)), 'trim', bevel=0.008)
    emblem(b, T((0, -1.19, 0.922)) @ RZ(math.pi / 2))
    b.done(sharp=40)


# ------------------------------------------------------------------ mirrors, wing, wiper, handles, flaps
def mirrors():
    for tag, sx in (('L', -1), ('R', 1)):
        b = MB('mirror_' + tag)
        y0 = 0.60
        p, _ = side_pt(sx, y0, fl(D.z_sh(y0)) - 0.035)
        root = p if p is not None else Vector((sx * 0.86, y0, 0.78))
        NODE_ORIGIN['mirror_' + tag] = root
        head = Vector((root.x + sx * 0.135, y0 + 0.02, root.z + 0.135))
        b.tube([root + Vector((-sx * 0.01, 0, 0)), root + Vector((sx * 0.05, 0.008, 0.050)), head + Vector((-sx * 0.02, 0, -0.045))], 0.012, 'trim', segs=8, squash=(1.0, 2.2))
        b.sphere(1.0, T(head) @ RZ(sx * -0.18), 'paint', u=20, v=12, scale=(0.095, 0.060, 0.052))
        cut = head.y - 0.018
        back = set()
        for v in set(v for f in b.last for v in f.verts):
            if v.co.y < cut:
                v.co.y = cut + (v.co.y - cut) * 0.08; back.add(v)
        for f in b.last:
            if all(v in back for v in f.verts):
                c = f.calc_center_median()
                if abs(c.x - head.x) < 0.078 and abs(c.z - head.z) < 0.040:
                    f.material_index = b.mi('mirror')
                else:
                    f.material_index = b.mi('trim')
        b.done(sharp=50)


WING_Z = 1.085


def wing():
    b = MB('wing')
    org = Vector((0, -2.02, 0.93))
    NODE_ORIGIN['wing'] = org
    zt = WING_Z

    def section(xs, chord, zc, y_le, aoa, th=0.11):
        pts = []
        N = 9
        up = []; lo = []
        for i in range(N + 1):
            t = i / N
            s2 = 0.5 * (1 - math.cos(math.pi * t))
            yt = 5 * th * (0.2969 * math.sqrt(s2) - 0.126 * s2 - 0.3516 * s2 ** 2 + 0.2843 * s2 ** 3 - 0.1036 * s2 ** 4)
            cam = -0.05 * 4 * s2 * (1 - s2)
            up.append((s2, cam + yt)); lo.append((s2, cam - yt))
        prof = up + lo[::-1][1:-1]
        ca, sa = math.cos(aoa), math.sin(aoa)
        for s2, t2 in prof:
            yy = -(s2 * ca - t2 * sa) * chord
            zz = (s2 * sa + t2 * ca) * chord
            pts.append((xs, y_le + yy, zc + zz))
        return pts
    HS = 0.84
    xs_l = np.linspace(-HS, HS, 17)
    secs = [section(x, 0.275 - 0.035 * abs(x / HS) ** 2, zt - 0.030 * abs(x / HS) ** 2.5, -1.985 - 0.085 * abs(x / HS) ** 2.2, math.radians(7)) for x in xs_l]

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
    for sx in (-1, 1):
        b.box((0.012, 0.30, 0.10), T((sx * (HS + 0.004), -2.19, zt - 0.022)) @ RX(math.radians(-6)), 'paint', bevel=0.004)
        x = sx * 0.50
        pa = top_pt(x, -1.86)[0]; pb = top_pt(x, -2.06)[0]
        z0a = pa.z if pa else 0.86; z0b = pb.z if pb else 0.84
        prof = [(-1.86, z0a - 0.006), (-2.06, z0b - 0.006), (-2.20, zt + 0.004), (-2.05, zt - 0.016)]

        def fn2():
            a = [b.bm.verts.new((x - 0.008, y, z)) for y, z in prof]
            c2 = [b.bm.verts.new((x + 0.008, y, z)) for y, z in prof]
            b.bm.faces.new(a); b.bm.faces.new(c2[::-1])
            for i in range(4):
                j = (i + 1) % 4
                b.bm.faces.new([a[j], a[i], c2[i], c2[j]])
        b._run(fn2, 'trim')
        bmesh.ops.recalc_face_normals(b.bm, faces=b.last)
    b.done(sharp=40)


def wipers():
    """One big blade lying along its arm at the foot of the screen, towards the passenger. It keeps clear of the curved glass
    wherever it stands: its height at every distance from the spindle is the most the glass rises there over the whole sweep."""
    G = lambda x, y: top_pt(x, y, 'gh')
    px = -0.05; py = fl(D.gb_front(abs(px))) - 0.012; p0, _ = G(px, py)
    # the game turns it about the mean normal of the glass within 0.55 m; same here
    ob = body.MASTER['gh_ob'].data; acc = Vector((0, 0, 0))
    for v in ob.vertices:
        if (v.co - p0).length < 0.55 and body.f_windscreen(v.co) < 0 and v.co.y > 0.1 and v.co.z > 0.8 and v.normal.y > 0.2 and v.normal.z > 0.1: acc += v.normal
    ax = acc.normalized(); piv = p0 + ax * 0.004
    NODE_ORIGIN['wiper_L'] = piv
    REACH = 0.60; tx, _ = None, None
    xe = -0.632; ye = fl(D.gb_front(abs(xe))) - 0.030; e = G(xe, ye)[0] - piv; e = (e - ax * e.dot(ax)).normalized(); side = ax.cross(e); side = side if side.z > 0 else -side
    def rise(r):
        best = -1.0
        for k in range(0, 156, 5):
            for sg in (1,):                                       # from the passenger's side up and over to the driver
                a = math.radians(k) * sg; d = e * math.cos(a) + side * math.sin(a); q = piv + d * r
                hit = body.MASTER['gh'][0].ray_cast(q + ax * 0.25, -ax)
                if hit[0] is not None and body.f_windscreen(hit[0]) < 0.004: best = max(best, 0.25 - hit[3])
        return best
    rs = np.linspace(0.045, REACH, 12); hs = [rise(r) for r in rs]; print('wiper: glass rises', [round(h * 1000, 1) for h in hs], 'mm; axis', tuple(round(c, 3) for c in ax), 'spindle', tuple(round(c, 3) for c in piv))
    good = [(r, h) for r, h in zip(rs, hs) if h > -0.5]; q = np.polyfit([g[0] for g in good], [g[1] for g in good], 2); f = lambda r: fl(np.polyval(q, r)); lift = max(h - f(r) for r, h in good) + 0.0025
    for k in range(0, 156, 15):                              # what is left between rubber and glass, for the log
        d = e * math.cos(math.radians(k)) + side * math.sin(math.radians(k)); row = []
        for r in (0.15, 0.3, 0.45, 0.6):
            hit = body.MASTER['gh'][0].ray_cast(piv + d * r + ax * 0.25, -ax); row.append(round((f(r) + lift - (0.25 - hit[3])) * 1000) if hit[0] is not None and body.f_windscreen(hit[0]) < 0.004 else None)
        print('  at %3d deg, points up %.2f, gaps in mm' % (k, d.z), row)
    P = lambda r, up, s=0.0: piv + e * r + ax * (f(r) + lift + up) + side * s
    b = MB('wiper_L')
    b.lathe([(0.0195, -0.014), (0.0190, 0.006), (0.0150, 0.017), (0.0110, 0.022), (0.0004, 0.023)], T(piv) @ align_z(ax), 'trim', segs=18)
    b.lathe([(0.0080, 0.0), (0.0080, 0.004), (0.0060, 0.007), (0.0004, 0.007)], T(piv + ax * 0.022) @ align_z(ax), 'metal_dark', segs=6)
    rb = [0.10, 0.17, 0.24, 0.31, 0.38, 0.45, 0.52, REACH]                                                    # rubber, then its spine
    b.tube([P(r, 0.0035) for r in rb], 1.0, 'trim', segs=6, squash=(0.0045, 0.0022)); b.tube([P(r, 0.0100) for r in rb], 1.0, 'trim', segs=6, squash=(0.0032, 0.0075))
    mid = 0.35
    b.tube([piv + ax * 0.016, P(0.075, 0.026), P(0.20, 0.028), P(mid - 0.02, 0.022), P(mid, 0.0175)], 1.0, 'trim', segs=8, squash=(0.0050, 0.0095), scale=[1.25, 1.15, 0.95, 0.8, 0.7])
    b.tube([P(mid - 0.105, 0.0150), P(mid - 0.05, 0.0190), P(mid, 0.0205), P(mid + 0.05, 0.0190), P(mid + 0.105, 0.0150)], 1.0, 'trim', segs=6, squash=(0.0034, 0.0060))
    for r in (mid - 0.105, mid + 0.105): b.box((0.012, 0.016, 0.010), T(P(r, 0.0135)) @ Matrix((e, side, ax)).transposed().to_4x4(), 'trim', bevel=0.002)
    b.done(sharp=45)


def handles_trim():
    for tag, sx in (('FL', -1), ('FR', 1)):
        b = MB('door_' + tag)
        yh = -0.30
        zh = fl(D.z_sh(yh)) - 0.10
        p, n = side_pt(sx, yh, zh)
        if p is not None:
            zx = Vector(n).normalized(); yx = Vector((0, 1, 0)); yx = (yx - zx * yx.dot(zx)).normalized(); xx = yx.cross(zx)
            M = T(p) @ Matrix((xx, yx, zx)).transposed().to_4x4()
            b.box((0.030, 0.135, 0.006), M @ T(0, 0, 0.001), 'metal_bright', bevel=0.002)
            b.box((0.016, 0.11, 0.010), M @ T(0.0, 0, 0.005), 'metal_bright', bevel=0.004)
        pts = []
        for yy in np.linspace(0.70, body.YBP + 0.02, 14):
            xg = fl(D.gb_side(yy)) + 0.006
            pts.append((sx * xg, yy, fl(D.T_low(xg, yy)) + 0.004))
        b.tube(pts, 1.0, 'trim', segs=6, squash=(0.007, 0.011))
        b.done(sharp=45)
    bb = MB('body')
    for sx in (1, -1):
        p, n = side_pt(sx, 0.86, 0.60)
        if p is not None:
            bb.box((0.012, 0.055, 0.020), T(p), 'trim', bevel=0.003)
            bb.box((0.010, 0.045, 0.012), T(p + Vector((sx * 0.004, 0, 0))), 'lamp_indicator', bevel=0.003)
    bb.done(sharp=45)


def flaps():
    import layout
    W, H, t = 0.30, 0.30, 0.007
    nk, ni = 6, 4
    u0, v0, u1, v1 = layout.FLAPS
    e = 3.0 / 4096
    for tag, (sx, sy) in WHEELS.items():
        b = MB('flap_' + tag)
        y = sy * YW - 0.425
        top = Vector((sx * 0.845, y, 0.385))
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
        b.box((0.30, 0.012, 0.025), T(top + Vector((0, 0.002, 0.0))), 'metal_dark')
        b.done(sharp=45)



def build_all():
    for tag in WHEELS:
        wheel(tag)
    suspension()
    lamps()
    nose_tail()
    c_line()
    flank_intakes()
    spine()
    engine()
    mirrors()
    wing()
    wipers()
    handles_trim()
    flaps()
