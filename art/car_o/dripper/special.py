"""What makes a Wade van a Big Dripper: serving window with counter and awning, picture menu, lamps on the brow, loudspeaker horns, the giant cone."""
from pk import *
import body

FAT = 0.27                                  # how much wider the cone is than a proper one
CONE = Vector((0.0, 0.560, 0.0))            # where the giant cone stands (height from the roof)
AWN_Z = 1.905
S_ = lambda k: Matrix.Diagonal((k, k, k, 1))
MENU = (-1.650, -2.330, 1.262, 1.930)       # y front, y back, z low, z high
MENU_UV = (0.0, 0.0625, 0.5625, 0.625)      # its place in the picture `dash` (u0, v0, u1, v1)
BAR_Y, BAR_X = 1.085, (-0.640, -0.320, 0.0, 0.320, 0.640)
LAMP_UV = [(0.625 + 0.0625 * k, 0.09375) for k in range(5)]     # plain bright patches in `dash`, one for each lamp


def nose(b, g, bb):
    """two round lamps low in front, on little brackets before the bumper"""
    for sx in (-1, 1):
        x = sx * 0.545; y = D.YF - 0.066 * abs(x / 0.90) ** 2.3 + 0.004; M = face((x, y, 0.418), (0.05 * sx, 1, 0.0)); round_lamp(b, g, M, 0.0720, 'lamp_drive', info='drive')
        b.box((0.034, 0.060, 0.006), T((x, y - 0.050, 0.478)), 'metal_dark', bevel=0.001); b.tube([(x, y - 0.030, 0.480), (x, y - 0.034, 0.492)], 0.008, 'metal_bright', segs=6)


def front_bumper(b):
    pass


# ------------------------------------------------------------------ lamps along the brow
def brow(bb):
    b = MB('lamps'); g = MB('lamps_glass'); pts = []
    foot = lambda x: top_pt(x, BAR_Y - 0.050 * abs(x / 0.8) ** 2, 'gh')[0]
    zbar = foot(0.0).z + 0.052
    line = lambda x: Vector((x, BAR_Y - 0.050 * abs(x / 0.8) ** 2, zbar - 0.040 * abs(x / 0.8) ** 2))
    bb.tube([line(x) for x in np.linspace(-0.770, 0.770, 25)], 0.0135, 'metal_bright', segs=10)
    for x in (-0.700, -0.160, 0.160, 0.700):
        q = line(x); f = foot(x); bb.tube([q, f - Vector((0, 0, 0.006))], 0.0100, 'metal_bright', segs=8); bb.lathe([(0.026, -0.004), (0.025, 0.003), (0.016, 0.007), (0.010, 0.008)], T(f), 'trim', segs=16)
    for k, x in enumerate(BAR_X):
        q = line(x); M = face(q + Vector((0, 0.042, 0.022)), (0.10 * x, 1, -0.05))
        if k == 2: round_lamp(b, g, M, 0.0700, 'lamp_drive', info=None)
        else:
            R = 0.0620; kk = R / 0.069; fwd = lambda c, M=M: M.to_3x3() @ Vector((0, 0, 1)); C = M.translation.copy(); Mi = M.inverted()
            b.lathe([(0.012, -0.0620), (0.030 * kk, -0.0600), (0.050 * kk, -0.0500), (0.0640 * kk, -0.0310), (R + 0.0015, -0.0120), (R + 0.0040, -0.0100)], M, 'metal_bright', segs=32); b.orient_last(lambda c, C=C, M=M: (c - C) - M.to_3x3() @ Vector((0, 0, 0.03)))
            b.lathe([(R + 0.0030, -0.0130), (R + 0.0070, -0.0110), (R + 0.0070, 0.0010), (R + 0.0035, 0.0045), (R - 0.0020, 0.0030)], M, 'metal_bright', segs=36); b.orient_last(lambda c, C=C, M=M, Mi=Mi, R=R: (c - C) if (Mi @ c).xy.length > R + 0.002 else M.to_3x3() @ Vector((0, 0, 1)))
            i = MB('interior') if False else b
            i.lathe([(R - 0.0015, 0.0010), (R * 0.93, 0.0065), (R * 0.76, 0.0130), (R * 0.50, 0.0180), (R * 0.25, 0.0205), (0.0005, 0.0212)], M, 'dash', segs=32).orient_last(fwd); i.pal(LAMP_UV[k])
    b.done(sharp=40); g.done(sharp=60)


# ------------------------------------------------------------------ a pair of old loudspeaker horns
def horns(bb):
    for sx in (-1, 1):
        x, y = sx * 0.400, 0.760; f, n = top_pt(x, y, 'gh'); c = f + Vector((0, 0, 0.128)); M = face(c, (0.16 * sx, 1, 0.02)); Mi = M.inverted(); fw = M.to_3x3() @ Vector((0, 0, 1))
        prof = [(0.027, -0.170), (0.029, -0.120), (0.036, -0.070), (0.050, -0.020), (0.073, 0.028), (0.099, 0.062), (0.111, 0.070)]
        bb.lathe(prof, M, 'paint', segs=36); bb.orient_last(lambda q, c=c, fw=fw: (q - c) - fw * (q - c).dot(fw) - fw * 0.02); swatch(bb, 3)
        bb.lathe([(r - 0.0035, z + 0.001) for r, z in prof[1:]], M, 'enamel', segs=36); bb.orient_last(lambda q, c=c, fw=fw: fw * (q - c).dot(fw) - (q - c) + fw * 0.02)
        bb.lathe([(0.1075, 0.0710), (0.1100, 0.0745), (0.1130, 0.0735), (0.1140, 0.0700), (0.1110, 0.0690)], M, 'metal_bright', segs=36); bb.orient_last(lambda q, c=c, fw=fw, Mi=Mi: (q - c) if (Mi @ q).xy.length > 0.112 else fw)
        bb.lathe([(0.0255, -0.030), (0.020, -0.020), (0.0005, -0.014)], M, 'metal_dark', segs=20).orient_last(lambda q, fw=fw: fw)
        bb.lathe([(0.0005, -0.262), (0.034, -0.260), (0.046, -0.250), (0.050, -0.225), (0.050, -0.190), (0.042, -0.174), (0.028, -0.168)], M, 'metal_dark', segs=26)
        bb.box((0.030, 0.042, 0.006), T(f + Vector((0, -0.06, 0.002))), 'metal_dark', bevel=0.001); bb.box((0.022, 0.006, 0.118), T(f + Vector((0, -0.075, 0.060))) @ RX(0.0), 'metal_dark', bevel=0.001); bb.lathe([(0.0360, -0.092), (0.0410, -0.092), (0.0410, -0.076), (0.0360, -0.076)], M, 'metal_dark', segs=24)
        bb.tube([tuple(q) for q in curve([c + fw * -0.255, c + fw * -0.285 + Vector((0, 0, -0.030)), Vector((x * 0.8, y - 0.34, f.z + 0.010)), Vector((sx * 0.20, y - 0.36, f.z + 0.010))], 16)], 0.0045, 'trim', segs=6)


# ------------------------------------------------------------------ the cone
WAF = layout.WAFFLE


def star_tube(b, pts, radii, mat, uvs, segs=20, lobes=5, amp=0.16, twist=0.0, mb_mat=None):
    """a rope of soft ice cream: star-shaped section swept along a curve"""
    pts = [Vector(p) for p in pts]; n = len(pts); rings = []; u = None
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
        if u is None: a = Vector((0, 0, 1)); u = (a - t * a.dot(t)).normalized()
        else: u = (u - t * u.dot(t)).normalized()
        w = t.cross(u); rings.append([p + (u * math.cos(a) + w * math.sin(a)) * radii[i] * (1 + amp * (abs(math.cos(lobes * (a + twist * i) / 2)) - 0.55)) for a in [2 * math.pi * k / segs for k in range(segs)]])
    vs_uv = []

    def fn():
        V = [[b.bm.verts.new(q) for q in r] for r in rings]
        for i in range(n - 1):
            for k in range(segs):
                k2 = (k + 1) % segs; f = b.bm.faces.new([V[i][k], V[i][k2], V[i + 1][k2], V[i + 1][k]])
                for lp, (ii, kk) in zip(f.loops, ((i, k), (i, k2), (i + 1, k2), (i + 1, k))): lp[b.uv].uv = uvs(ii / (n - 1), kk / segs)
        for r, s, e in ((V[0], 0, 0.0), (V[-1], -1, 1.0)):
            f = b.bm.faces.new(r)
            for lp in f.loops: lp[b.uv].uv = uvs(e, 0.0)
    b._run(fn, mat); bmesh.ops.recalc_face_normals(b.bm, faces=b.last)
    for f in b.last: f[b.fixed] = 1
    return b


def cone(node, O, H, mat, waffle, cream, choc, sauce, fine=1.0, M=None):
    """a cone of height H standing on O; waffle(a, v), cream(v), choc(v), sauce(): places in the picture"""
    b = MB(node); NODE_ORIGIN[node] = Vector(O); k = H / 0.85; M = M or T(O); s = max(18, int(64 * fine)); P = lambda x, y, z: M @ Vector((x * k, y * k, z * k)); q = M @ Matrix.Diagonal((k, k, k, 1))
    # wafer: a tapering cup with a rolled collar on top
    prof = [(0.066, 0.000), (0.070, 0.012), (0.0745, 0.030), (0.108, 0.150), (0.142, 0.270), (0.164, 0.345), (0.176, 0.352), (0.186, 0.362), (0.193, 0.392), (0.199, 0.424), (0.201, 0.436), (0.196, 0.441), (0.186, 0.432)]
    zz = [z for _, z in prof]; b.lathe(prof, q, mat, segs=s)
    for f in b.last:
        ls = list(f.loops); cs = [M.inverted() @ lp.vert.co for lp in ls]; an = [math.atan2(c.y, c.x) / (2 * math.pi) % 1.0 for c in cs]
        if max(an) - min(an) > 0.5: an = [a + 1.0 if a < 0.5 else a for a in an]
        for lp, c, a in zip(ls, cs, an): lp[b.uv].uv = waffle(a, c.z / k / 0.445)
    b.orient_last(lambda c: (c - M @ Vector((0, 0, 0.25 * k))) - (M.to_3x3() @ Vector((0, 0, 1))) * (c - M @ Vector((0, 0, 0.25 * k))).dot(M.to_3x3() @ Vector((0, 0, 1))) * 0.8)
    # soft ice: a rope that winds up in three and a half turns and ends in a curl
    n = int(118 * max(fine, 0.42)); T0 = 3.55; pts, rad_ = [], []
    for i in range(n):
        t = i / (n - 1); a = 2 * math.pi * T0 * t + 0.4; R = 0.118 * (1 - t) ** 0.80 * (1 if t > 0.02 else 1) + 0.004; z = 0.452 + 0.318 * t ** 0.93 ; pts.append(P(R * math.cos(a), R * math.sin(a), z)); rad_.append(k * (0.084 * (1 - 0.72 * t) * min(1.0, 0.75 + t * 6)))
    for j, (dx, dy, dz, r) in enumerate(((0.012, 0.004, 0.022, 0.0200), (0.026, 0.006, 0.040, 0.0150), (0.040, 0.004, 0.046, 0.0095), (0.050, 0.0, 0.040, 0.0040))): pts.append(pts[n - 1] + (P(dx, dy, dz) - P(0, 0, 0))); rad_.append(k * r)
    b_u = lambda i, a: cream(i * 0.9 + 0.05, a); star_tube(b, pts, rad_, mat, b_u, segs=max(10, int(20 * fine)), amp=0.20, twist=0.02)
    b.lathe([(0.0005, 0.420), (0.180, 0.430), (0.186, 0.452), (0.170, 0.485), (0.130, 0.56), (0.080, 0.66), (0.030, 0.75), (0.0005, 0.78)], q, mat, segs=max(14, int(28 * fine))); b.pal(cream(0.35, 0.2))
    # one drip runs over the rim and down the front
    a0 = 1.75; ca, sa = math.cos(a0), math.sin(a0); D_ = [(0.150, 0.478, 0.030), (0.186, 0.466, 0.028), (0.209, 0.440, 0.0245), (0.208, 0.400, 0.0215), (0.200, 0.362, 0.0200), (0.182, 0.325, 0.0200), (0.170, 0.285, 0.0220), (0.161, 0.250, 0.0270), (0.155, 0.226, 0.0265), (0.150, 0.206, 0.0170), (0.148, 0.198, 0.0040)]
    c = curve([(*(P(r * ca, r * sa, z)), w * k) for r, z, w in D_], max(14, int(34 * fine))); star_tube(b, [p[:3] for p in c], [p[3] for p in c], mat, lambda i, a: cream(0.55, a), segs=max(8, int(14 * fine)), amp=0.0)
    # a stick of chocolate, stuck in at an angle: a bundle of folded flakes
    d = Vector((-0.42, 0.10, 1.0)).normalized(); s0 = Vector((-0.050, -0.030, 0.535)); L = 0.310; sg = max(9, int(18 * fine)); Mx = T(s0) @ align_z(d)
    rings = [[M @ (Mx @ Vector((r * math.cos(a), r * math.sin(a), z)) * k) for j in range(sg) for a in (2 * math.pi * j / sg,) for r in (0.0285 * (1 + 0.16 * math.sin(3 * a + 1.0) + 0.09 * math.sin(7 * a + 0.4 + z * 3)) * w,)] for z, w in ((0.0, 1.0), (L * 0.33, 1.02), (L * 0.66, 0.99), (L * 0.985, 1.0), (L, 0.90))]
    loop_strip(b, rings, mat); solid(b)
    for f in b.last:
        for lp in f.loops: lp[b.uv].uv = choc((lp.index % 7) / 7)
    # giant: everything above the foot is wider than a real one would be
    Mi = M.inverted()
    for v in b.bm.verts:
        c = Mi @ v.co; t = min(1.0, max(0.0, c.z / k / 0.24)); f = 1 + FAT * t * t * (3 - 2 * t); v.co = M @ Vector((c.x * f, c.y * f, c.z))
    b.done(sharp=48); return b


def big_cone(bb):
    f, _ = top_pt(CONE.x, CONE.y, 'gh'); O = Vector((CONE.x, CONE.y, f.z + 0.004)); H = 3.246 - O.z
    # rubber bellows on the roof: the foot stands in them without touching
    bb.lathe([(0.158, -0.014), (0.156, 0.004), (0.146, 0.010), (0.136, 0.013), (0.138, 0.020), (0.142, 0.026), (0.134, 0.031), (0.127, 0.034), (0.130, 0.040), (0.132, 0.045), (0.124, 0.050), (0.117, 0.052), (0.112, 0.048), (0.110, 0.034), (0.108, 0.002), (0.0005, 0.000)], T(f), 'trim', segs=48); bb.orient_last(lambda c: (c - f) - Vector((0, 0, 0.01)) if (c - f).xy.length > 0.1125 else Vector((0, 0, 1)) - (c - f) * 6)
    for k in range(8): a = 2 * math.pi * (k + 0.5) / 8; p, n = top_pt(CONE.x + 0.149 * math.cos(a), CONE.y + 0.149 * math.sin(a), 'gh'); bb.cyl(0.0065, 0.0060, 0.007, T(p + n * 0.0095) @ align_z(n), 'metal_bright', segs=6)
    lerp = lambda r: (lambda a, b: layout.patch(r, a, b))
    cone('wobble_cone', O, H, 'paint', lambda a, v: layout.explicit((WAF[0] + (WAF[2] - WAF[0]) * (0.02 + 0.96 * (a % 1.0001 if a <= 1.0 else a - 1.0 if a > 1.5 else 1.0)), WAF[1] + (WAF[3] - WAF[1]) * (0.02 + 0.96 * min(1, max(0, v))))),
         lambda i, a: layout.patch(layout.SWIRL, 0.06 + 0.88 * abs(2 * a - 1), 0.04 + 0.92 * i), lambda t: layout.explicit((layout.SW['choc'][0] + 0.006 * (t - 0.5), layout.SW['choc'][1])), None)


# ------------------------------------------------------------------ serving window
SV = body.SV


def wall(y, z):
    p, n = side_pt(-1, y, z, 'gh'); return p, n


def edge_loop(inset, n=88):
    """points round the opening, `inset` metres inside its edge"""
    cy, cz = (SV[0] + SV[1]) / 2, (SV[2] + SV[3]) / 2; hw, hh = (SV[1] - SV[0]) / 2 - inset, (SV[3] - SV[2]) / 2 - inset; r = max(0.012, body.R_SV - inset); out = []
    per = rrect(2 * hw, 2 * hh, r, 6)
    # even points on the straight pieces as well
    q = [];
    for i in range(len(per)):
        a, b = Vector(per[i]), Vector(per[(i + 1) % len(per)]); m = max(1, int((b - a).length / 0.10)); q += [a.lerp(b, j / m) for j in range(m)]
    return [(cy + p.x, cz + p.y) for p in q]


_plane = None


def xw(y, z):
    """the wall itself has a hole here: its smooth course over the opening, from the bare shell"""
    p, n = side_pt(-1, y, z, 'gh'); return p.x


def window(bb):
    # bright frame in the opening
    L_ = edge_loop(0.0); L1 = edge_loop(0.022)
    rings = [[Vector((xw(y, z) + dx, y, z)) for y, z in (L_ if w == 0 else L1 if w == 1 else edge_loop(-0.010))] for w, dx in ((2, -0.0030), (2, -0.0060), (0, -0.0075), (1, -0.0050), (1, 0.034))]
    m = len(rings[2]); bb_r = []
    for r in rings: bb_r.append([r[round(j * len(r) / m) % len(r)] for j in range(m)] if len(r) != m else r)
    loop_strip(bb, bb_r, 'metal_bright', caps=False); mid = Vector((-0.97, (SV[0] + SV[1]) / 2, (SV[2] + SV[3]) / 2)); bb.orient_last(lambda c: Vector((-1, 0, 0)) + (mid - c) * Vector((0, 1, 1)).length * (0.0) if c.x < xw(c.y, c.z) + 0.004 else Vector((0, mid.y - c.y, mid.z - c.z)))
    # two panes that slide past each other
    g = MB('glass'); ym = (SV[0] + SV[1]) / 2
    for y0, y1, dx in ((SV[0] + 0.012, ym + 0.030, 0.0265), (ym - 0.030, SV[1] - 0.012, 0.0140)):
        ys = np.linspace(y0, y1, 9); zs = np.linspace(SV[2] + 0.012, SV[3] - 0.012, 7); g.grid([[(xw(y, z) + dx, y, z) for y in ys] for z in zs], 'glass').orient_last(lambda c: Vector((-1, 0, 0)))
        for y in (y0 + 0.010, y1 - 0.010):
            if abs(y - ym) < 0.05: bb.tube([(xw(y, z) + dx, y, z) for z in np.linspace(SV[2] + 0.006, SV[3] - 0.006, 8)], 1.0, 'metal_bright', segs=6, squash=(0.0100, 0.0050))
    g.done(sharp=60)
    p = Vector((xw(ym - 0.075, 1.52) + 0.010, ym - 0.075, 1.52)); bb.box((0.010, 0.016, 0.090), T(p), 'trim', bevel=0.004)          # grip
    # counter: a white board with a bright edge on two folding brackets
    zc = 1.196; ys = np.linspace(SV[0] - 0.010, SV[1] + 0.010, 12); w = 0.092; top, low = [], []
    prof = lambda y: [(0.014, 0.012), (-w + 0.010, 0.012), (-w, 0.004), (-w, -0.010), (-w + 0.006, -0.014), (0.014, -0.014)]
    loop_strip(bb, [[(wall(y, zc)[0].x + a, y, zc + h) for a, h in prof(y)] for y in ys], 'enamel'); solid(bb)
    bb.tube([(wall(y, zc)[0].x - w - 0.0005, y, zc - 0.003) for y in ys], 1.0, 'metal_bright', segs=6, squash=(0.0085, 0.0040))
    for y in (SV[0] + 0.16, SV[1] - 0.16):
        x0 = wall(y, 1.10)[0].x if wall(y, 1.10)[0] is not None else side_pt(-1, y, 1.10)[0].x; q = side_pt(-1, y, 1.085)[0]; bb.box((0.006, 0.026, 0.120), T((q.x - 0.002, y, 1.110)), 'metal_dark', bevel=0.001); bb.tube([(q.x - 0.004, y, 1.062), (wall(y, zc)[0].x - w + 0.022, y, zc - 0.018)], 1.0, 'metal_dark', segs=6, squash=(0.006, 0.010))
    # a paper-napkin box and a bell stay inside; outside only two webbing straps hold the panes on rough roads
    for y in (SV[0] + 0.330, SV[1] - 0.330):
        P = []
        for z in np.linspace(SV[2] - 0.022, SV[3] + 0.028, 14): x = xw(y, z) - (0.0095 if SV[2] - 0.012 < z < SV[3] + 0.012 else 0.0030); P.append([(x, y + s * 0.0165, z) for s in (-1, 1)])
        bb.grid(P, 'harness').orient_last(lambda c: Vector((-1, 0, 0))); z = 1.545; x = xw(y, z) - 0.0135; bb.box((0.008, 0.052, 0.040), T((x, y, z)), 'metal_bright', bevel=0.0025); bb.box((0.006, 0.026, 0.016), T((x - 0.0045, y, z - 0.004)), 'trim', bevel=0.002)
        bb.box((0.010, 0.046, 0.020), T((xw(y, SV[3] + 0.026) - 0.003, y, SV[3] + 0.026)), 'metal_dark', bevel=0.002)


def awning(bb):
    """rolled up above the window: a fat striped roll, its scalloped edge hangs down a little"""
    y0, y1 = SV[0] - 0.045, SV[1] + 0.045; R = 0.047; n = 34; ys = np.linspace(y0, y1, n); x = lambda y: xw(y, AWN_Z) - R - 0.010; ST = layout.STRIPE; U = lambda y: (y1 - y) / (y1 - y0)
    m = 20; rings = [[(x(y) + R * (1 + 0.05 * math.sin(3 * a + 9 * y)) * math.cos(a), y, AWN_Z + R * (1 + 0.05 * math.sin(3 * a + 9 * y)) * math.sin(a)) for a in [2 * math.pi * k / m for k in range(m)]] for y in ys]
    loop_strip(bb, rings, 'paint', caps=False); cen = lambda c: Vector((x(c.y), c.y, AWN_Z)); bb.orient_last(lambda c: c - cen(c))
    for f in bb.last:
        for lp in f.loops: c = lp.vert.co; lp[bb.uv].uv = layout.patch(ST, U(c.y), 0.55 + 0.35 * math.atan2(c.z - AWN_Z, c.x - x(c.y)) / math.pi)
    for y, s in ((y0, -1), (y1, 1)): bb.lathe([(R + 0.004, -0.004), (R + 0.005, 0.004), (R - 0.002, 0.009), (0.016, 0.010), (0.014, 0.016), (0.0005, 0.017)], T((x(y), y, AWN_Z)) @ RX(-s * math.pi / 2), 'metal_bright', segs=24)
    N = 13; w = (y1 - y0 - 0.02) / N; P = []; q = 6
    cols = [y0 + 0.01 + w * i / q for i in range(N * q + 1)]; H = lambda y: 0.050 + 0.026 * math.sqrt(max(0.0, 1 - (2 * (((y - y0 - 0.01) / w) % 1.0) - 1) ** 2))
    zt = AWN_Z - R + 0.012; rows = [[(x(y) - 0.024 + 0.004 * math.sin(y * 14), y, zt - H(y) * t) for y in cols] for t in (0.0, 0.33, 0.66, 1.0)]
    for s, off in ((-1, 0.0), (1, 0.0016)):
        bb.grid([[(a + off, b_, c) for a, b_, c in r] for r in rows], 'paint').orient_last(lambda c, s=s: Vector((s, 0, 0)))
        for f in bb.last:
            for lp in f.loops: c = lp.vert.co; lp[bb.uv].uv = layout.patch(ST, U(c.y), 0.30 - 0.28 * (zt - c.z) / 0.08)
    for y in (y0 + 0.012, y1 - 0.012):                                                    # folded arms and brackets
        a = Vector((x(y), y, AWN_Z)); p, nn = wall(y, AWN_Z + 0.020); bb.box((0.075, 0.010, 0.034), T(((a.x + p.x) / 2, y, AWN_Z + 0.006)), 'metal_bright', bevel=0.002)


def menu(bb):
    y0, y1, z0, z1 = MENU; ys = np.linspace(y0, y1, 9); zs = np.linspace(z0, z1, 9); X = lambda y, z: wall(y, z)[0].x - 0.016
    bb.grid([[(X(y, z), y, z) for y in ys] for z in zs], 'dash').orient_last(lambda c: Vector((-1, 0, 0))); u0, v0, u1, v1 = MENU_UV
    for f in bb.last:
        for lp in f.loops: c = lp.vert.co; lp[bb.uv].uv = (u0 + (u1 - u0) * (c.y - y0) / (y1 - y0), v0 + (v1 - v0) * (c.z - z0) / (z1 - z0))
    per = [(y, z0) for y in ys] + [(y1, z) for z in zs[1:]] + [(y, z1) for y in ys[::-1][1:]] + [(y0, z) for z in zs[::-1][1:]]
    rings = [[(X(y, z) + a, y + math.copysign(o, y - (y0 + y1) / 2) * (1 if y in (y0, y1) else 0), z + math.copysign(o, z - (z0 + z1) / 2) * (1 if z in (z0, z1) else 0)) for y, z in per[:-1]] for a, o in ((0.018, 0.014), (-0.004, 0.014), (-0.007, 0.010), (-0.006, 0.000), (0.002, -0.002))]
    loop_strip(bb, rings, 'metal_bright', caps=False); C = Vector((-0.97, (y0 + y1) / 2, (z0 + z1) / 2)); bb.orient_last(lambda c: Vector((-0.6, 0, 0)) + Vector((0, (c.y - C.y) * (1 if abs(c.y - C.y) > 0.342 else 0), (c.z - C.z) * (1 if abs(c.z - C.z) > 0.336 else 0))) * 3)
    for y in (y0 - 0.170, y1 + 0.170):                                                    # two lamps on necks light it from above
        p, n = wall(y, z1 + 0.058); e = p + Vector((-0.125, 0, 0.052)); Me = T(e) @ RY(-0.55) @ S_(1.75); bb.lathe([(0.020, -0.002), (0.020, 0.004), (0.010, 0.008)], face(p, n), 'metal_bright', segs=18)
        bb.tube([tuple(q) for q in curve([p, p + Vector((-0.045, 0, 0.062)), p + Vector((-0.100, 0, 0.096)), e + Vector((0.012, 0, 0.030))], 12)], 0.0062, 'metal_bright', segs=8)
        bb.lathe([(0.0005, 0.024), (0.008, 0.022), (0.012, 0.012), (0.026, -0.012), (0.029, -0.020)], Me, 'paint', segs=22); bb.orient_last(lambda c, e=e: c - e + Vector((0, 0, 0.004))); swatch(bb, 3); bb.lathe([(0.0285, -0.0195), (0.014, 0.008), (0.0005, 0.010)], Me, 'enamel', segs=18); bb.orient_last(lambda c, e=e: e - c + Vector((0, 0, -0.03))); bb.sphere(0.011, Me @ T(0, 0, -0.008), 'dash', u=12, v=8); bb.pal(LAMP_UV[2])


def belt(bb):
    """a bright strip hides the joint between steel and glass fibre, all the way round behind the doors"""
    z = D.ZBELT + 0.002
    for sx in (-1, 1):
        pts = []
        for y in np.linspace(body.YD1 - 0.022, D.YT + 0.115, 26):
            q, n = side_pt(sx, y, z - 0.026); q2, _ = side_pt(sx, y, z + 0.032, 'gh'); pts.append(Vector((sx * max(abs(q.x), abs(q2.x) if q2 is not None else 0), y, z)))
        bb.tube(pts, 1.0, 'metal_bright', segs=8, squash=(0.0125, 0.0060))


def body_bits(bb):
    brow(bb); horns(bb); big_cone(bb); window(bb); awning(bb); menu(bb); belt(bb)
    # a roof hatch with a ventilator behind the cone, small and flat
    x, y = 0.0, -0.75; f, n = top_pt(x, y, 'gh'); M = face(f, n, (0, 1, 0))
    bb.box((0.46, 0.46, 0.036), M @ T(0, 0, 0.012), 'paint', bevel=0.014, seg=3); swatch(bb, 1); bb.lathe([(0.115, 0.028), (0.115, 0.056), (0.135, 0.060), (0.132, 0.070), (0.080, 0.084), (0.0005, 0.088)], M, 'metal_bright', segs=32)
    for sx in (-1, 1): bb.box((0.050, 0.030, 0.014), M @ T(sx * 0.15, 0.235, 0.022), 'trim', bevel=0.004)


def extra():
    pass
