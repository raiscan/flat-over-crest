"""Errand inside: an empty box with ribs in its walls, plywood on the floor, one lost traffic cone; on the shelf of the dashboard a working life."""
from interior import *


def box(b):
    for y0, y1, w in ((-0.02, -0.91, 0.90), (-0.91, -1.78, 0.55), (-1.78, YB_END, 0.86)):
        cloth(b, [[(x, y, FLOOR + 0.002) for x in np.linspace(-w, w, 5)] for y in np.linspace(y1, y0, 3)], PLANKS, 1.10, UPV)
    for sx in (-1, 1):
        wheel_box(b, sx, *WALL)
        for y in (-0.36, -0.72, -1.08, -1.44, -1.80, -2.16):                             # pressed ribs
            pts = []
            for z in np.linspace(0.62, 1.86, 9):
                p, n = side_pt(sx, y, z, 'low' if z < 1.13 else 'gh')
                if p is not None: pts.append(p - n * 0.034)
            b.tube(pts, 1.0, 'interior', segs=6, squash=(0.0260, 0.0150)).pal(WALL[1])
        long_rail(b, sx)
    for y in (-0.36, -0.90, -1.44, -1.98): b.tube([(x, y, fl(D.T_roof(x, y)) - 0.038) for x in np.linspace(-0.78, 0.78, 11)], 1.0, 'interior', segs=6, squash=(0.0150, 0.0280)).pal(WALL[1])
    # the lost traffic cone, lying down, and a length of rope
    M = T((0.180, -1.640, FLOOR + 0.150)) @ RZ(0.7) @ RX(math.pi / 2 - 0.36); b.lathe([(0.150, -0.010), (0.128, 0.010), (0.118, 0.020), (0.092, 0.140)], M, 'interior', segs=28).pal(EP['orange']); b.lathe([(0.092, 0.140), (0.066, 0.255)], M, 'interior', segs=28).pal(IP['white']); b.lathe([(0.066, 0.255), (0.030, 0.415), (0.022, 0.420), (0.018, 0.410)], M, 'interior', segs=28).pal(EP['orange']); b.box((0.330, 0.330, 0.026), M @ T(0, 0, -0.012), 'interior', bevel=0.010).pal(IP['black'])
    c = Vector((-0.350, -0.560, FLOOR + 0.020)); b.tube([c + Vector(((0.120 + 0.012 * math.sin(5 * t)) * math.cos(t), (0.120 + 0.012 * math.sin(3 * t)) * math.sin(t), 0.0045 * t)) for t in np.linspace(0, 6 * math.pi, 70)], 0.0085, 'rope', segs=6)


def newspaper(b):
    """THE DAILY DETOUR, rolled up, front page outside"""
    a = rad(8); c = Vector((-0.150, 1.200, CR + 0.031)); ax = Vector((math.cos(a), math.sin(a), 0)); up = Vector((0, 0, 1)); s = ax.cross(up); R = 0.0290; L_ = 0.330; z0 = under_glass(c.x, c.y, CR) + R + 0.001; c.z = z0; P = []
    for t in np.linspace(0, 1, 24):
        th = 2.2 + 2 * math.pi * 1.35 * t; r = R * (1 - 0.16 * t); P.append([c + ax * (u * L_) - s * (r * math.cos(th)) + up * (r * math.sin(th) * 0.92) for u in (-0.5, 0, 0.5)])
    b.grid(P, 'dash'); b.orient_last(lambda q: (q - c) - ax * (q - c).dot(ax)); u0, v0, u1, v1 = D_BIG
    for f in b.last:
        for lp in f.loops:
            q = lp.vert.co - c; w = min(1, max(0, q.dot(ax) / L_ + 0.5)); th = math.atan2(q.z / 0.92, -q.dot(s)); lp[b.uv].uv = (u0 + (u1 - u0) * w, v0 + (v1 - v0) * (0.985 - 0.40 * (max(0.0, th - 0.95) / math.pi) if th > -0.3 else 0.35))
    for e in (-1, 1): b.lathe([(R * 0.90, 0.0), (R * 0.55, -0.004), (0.0005, -0.010)], T(c + ax * (e * L_ * 0.498)) @ align_z(ax * e), 'interior', segs=18).pal(IP['paper'])
    b.lathe([(R + 0.0012, -0.004), (R + 0.0020, 0.0), (R + 0.0012, 0.004)], T(c + ax * 0.085) @ align_z(ax), 'interior', segs=22).pal(IP['red'])                     # rubber band


def shelf(b):
    newspaper(b); at = lambda x, y: Vector((x, y, under_glass(x, y, CR) + 0.0012))
    # mug with a chipped rim and a ring under it
    c = at(0.115, 1.165); b.lathe([(0.0005, 0.004), (0.034, 0.002), (0.039, 0.010), (0.040, 0.088), (0.0385, 0.091), (0.0365, 0.088), (0.0360, 0.055), (0.0005, 0.055)], T(c), 'interior', segs=30).pal(EP['blue']); b.lathe([(0.0355, 0.0635), (0.0005, 0.0640)], T(c), 'interior', segs=24).orient_last(UPV).pal(EP['choc']); b.tube(smooth([c + Vector((-0.038, -0.004, 0.074)), c + Vector((-0.064, -0.008, 0.068)), c + Vector((-0.064, -0.008, 0.032)), c + Vector((-0.038, -0.004, 0.024))], 12), 1.0, 'interior', segs=8, squash=(0.0065, 0.0048)).pal(EP['blue'])
    # pencil, flat and chewed, that has rolled against the lip
    p0, p1 = at(-0.420, 1.142) + Vector((0, 0, 0.0040)), at(-0.255, 1.128) + Vector((0, 0, 0.0040)); d = (p1 - p0).normalized(); b.cyl(0.0042, 0.0042, (p1 - p0).length, T((p0 + p1) / 2) @ align_z(d), 'interior', segs=6).pal(EP['orange']); b.lathe([(0.0042, 0.0), (0.0012, 0.013), (0.0002, 0.016)], T(p1) @ align_z(d), 'interior', segs=6).pal(EP['wood']); b.cyl(0.0043, 0.0043, 0.009, T(p0 - d * 0.0045) @ align_z(d), 'metal_bright', segs=8).pal(MP['chrome'])
    # tape measure
    c = at(-0.505, 1.185); M = T(c + Vector((0, 0, 0.032))) @ RZ(0.45); b.box((0.066, 0.034, 0.062), M, 'interior', bevel=0.010, seg=3).pal(EP['yellow']); b.lathe([(0.021, 0.0), (0.021, 0.0010), (0.0005, 0.0014)], M @ T(0, -0.0172, 0) @ RX(math.pi / 2), 'metal_bright', segs=20).pal(MP['silver']); b.box((0.046, 0.0190, 0.0008), M @ T(0.054, 0, -0.0275), 'interior').pal(IP['white']); b.box((0.0015, 0.0200, 0.0090), M @ T(0.077, 0, -0.0305), 'metal_bright').pal(MP['chrome'])
    # half a sandwich in greaseproof paper
    c = at(-0.690, 1.130); M = T(c) @ RZ(-0.35)
    for z, col, h in ((0.009, 'cream', 0.016), (0.0195, 'mint', 0.004), (0.0235, 'yellow', 0.004), (0.0335, 'cream', 0.016)):
        o = [(-0.058, -0.040), (0.058, -0.040), (-0.058, 0.052)]; loop_ = [[M @ Vector((x, y, z + s * h / 2)) for x, y in o] for s in (-1, 1)]; b.grid([r + r[:1] for r in loop_], 'interior').orient_last(lambda q, M=M: q - M @ Vector((-0.02, -0.01, z))).pal(EP[col]); b.quad(loop_[1], 'interior').orient_last(UPV).pal(EP[col])
    P = [[M @ Vector((x, y, 0.0008 + 0.052 * max(0.0, (abs(y + 0.0) - 0.050) / 0.040) ** 0.8 * (1 if y > 0 else 0.55) + 0.004 * math.sin(x * 90 + y * 70))) for x in np.linspace(-0.080, 0.075, 9)] for y in np.linspace(-0.080, 0.086, 11)]
    for s in (1, -1): b.grid([[q + Vector((0, 0, 0.0008 * s)) for q in r] for r in P], 'interior').orient_last(lambda q, s=s: Vector((0, 0, s))).pal(IP['paper'])
    # invoices under a bulldog clip, on the far right
    c = at(0.720, 1.170); M = T(c) @ RZ(0.2)
    for k in range(3): b.box((0.100, 0.140, 0.0010), M @ T(0.002 * k, 0.003 * k, 0.001 + 0.0014 * k) @ RZ(0.03 * k), 'interior').pal((IP['paper'], EP['pink'], IP['white'])[k])
    b.box((0.040, 0.016, 0.012), M @ T(0.004, -0.064, 0.008), 'interior', bevel=0.003).pal(IP['black'])


def build_all():
    b = MB('interior'); box(b); shelf(b); b.done(sharp=40)
