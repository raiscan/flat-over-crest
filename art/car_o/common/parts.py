"""Everything on the outside that both Wade vans share: grille and round lamps, bumpers, plates, gutters, handles, hinges, tail lamps,
mirrors, wipers, flaps, underneath. What only one of them has is in errand/special.py and dripper/special.py."""
from pk import *
import van
import special

DR = van.DR
# places in the picture `plate`: front plate, rear plate, sticker (u0, v0, u1, v1)
PL_F, PL_R, PL_G = (0.0, 0.79, 1.0, 1.0), (0.0, 0.58, 1.0, 0.79), (0.0, 0.40, 1.0, 0.58)
# places in the picture `lplate`: the plate itself, then plain colours: string, back of the plate, tape
LP_FACE, LP_STRING, LP_BACK, LP_TAPE = (0.0, 0.125, 0.875, 1.0), (0.9375, 0.55), (0.9375, 0.80), (0.9375, 0.20)

# ------------------------------------------------------------------ nose
ZL, XL, RL = 0.814, 0.664, 0.0905
LEAN = 0.075


def nose():
    b = MB('lamps'); g = MB('lamps_glass'); bb = MB('body')
    bb.grid(skin_grid(np.linspace(-0.80, 0.80, 33), (0.670, 0.72, 0.78, 0.84, 0.90, 0.965), 0.070, zc=ZL), 'underbody').orient_last(FW)
    xi = 0.548; xm = np.linspace(-xi, xi, 31)
    for k in range(6):                                                                       # six pressed slats
        z = 0.7215 + 0.0370 * k; strake(bb, xm, z, [(0.0080, -0.0060), (0.0050, -0.0030), (0.0050, 0.0035), (0.0090, 0.0065), (0.040, 0.0110), (0.040, 0.0060)], 'metal_bright' if DR else 'trim')
    for x in np.linspace(-xi + 0.137, xi - 0.137, 7):
        p, _ = front_pt(x, ZL); bb.box((0.0055, 0.034, 0.215), T((x, p.y - 0.032, ZL)) @ RX(LEAN), 'trim')
    # frame round the whole panel and round plates behind the lamps
    pts = []; N = 72; gw, gh, gr = 0.782, 0.126, 0.040
    for k in range(N + 1):
        x, z = rr_at(2 * math.pi * k / N, gw - 0.004, gh - 0.004, gr); p, n = front_pt(x, ZL + z); pts.append(p + Vector((0, 0.0015, 0)))
    bb.tube(pts, 1.0, 'metal_bright' if DR else 'trim', segs=8, squash=(0.0075, 0.0055), caps=False)
    for sx in (-1, 1):
        x = sx * XL; p, _ = front_pt(x, ZL); p2, _ = front_pt(x + 0.05, ZL); p1, _ = front_pt(x - 0.05, ZL); yaw = math.atan2(p2.y - p1.y, 0.10) * 0.75
        M = face((x, p.y - 0.004, ZL), (-math.sin(yaw), math.cos(yaw), math.sin(LEAN)))
        o = [(math.copysign(1, 1), 0)]; NN = 56; q = lambda k, f, z: M @ Vector((*(Vector(rr_at(2 * math.pi * k / NN, 0.112, 0.121, 0.030)).lerp(Vector(((RL + 0.004) * math.cos(2 * math.pi * k / NN), (RL + 0.004) * math.sin(2 * math.pi * k / NN))), f)), z))
        loop_strip(bb, [[q(k, f, z) for k in range(NN)] for f, z in ((0, -0.050), (0, -0.016), (0.06, -0.012), (0.55, -0.009), (1.0, -0.010))], 'enamel' if DR else 'trim', caps=False); bb.orient_last(lambda c, M=M: M.to_3x3() @ Vector((0, 0, 1)))
        round_lamp(b, g, M, RL, 'lamp_head', info='head')
    p, n = front_pt(0.0, ZL); M = face((0, p.y + 0.0005, ZL), (0, 1, math.sin(LEAN))); o = rrect(0.150, 0.118, 0.040, 8)      # the badge on its own small shield in the middle
    loop_strip(bb, [[M @ Vector((x * k, y * k, z)) for x, y in o] for k, z in ((1.0, -0.030), (1.0, 0.0), (0.96, 0.0030))], 'paint'); solid(bb); swatch(bb, 3 if DR else 1)
    loop_strip(bb, [[M @ Vector((x * k, y * k, z)) for x, y in o] for k, z in ((1.005, -0.006), (1.035, -0.003), (1.035, 0.003), (1.0, 0.0045), (0.965, 0.0030))], 'metal_bright', caps=False); bb.orient_last(FW)
    emblem(bb, M @ T(0, 0.022, 0.0030), 0.0260, lift=0.0004); stroke_word(bb, 'WADE', M @ T(0, -0.030, 0.0030), 0.024, r=0.0022)
    # amber chambers behind the indicators at the corners; dark ones behind the tail lamps
    me = body.KEEP.get('lampglass')
    if me is not None:
        bm = bmesh.new(); bm.from_mesh(me); cn = bm.verts.layers.float_vector.get('cn')
        for f in bm.faces:
            fr = f.calc_center_median().y > 0; vs = [b.bm.verts.new(v.co - Vector(v[cn]) * (0.013 if fr else 0.028)) for v in f.verts]
            nf = b.bm.faces.new(vs); nf.material_index = b.mi('lamp_indicator' if fr else 'trim'); nf.smooth = True; nf[b.born] = 1; nf[b.fixed] = 1
        bm.free(); bmesh.ops.remove_doubles(b.bm, verts=b.bm.verts, dist=1e-6); b.adopt()
    special.nose(b, g, bb)
    b.done(sharp=40); g.done(sharp=60); turn_lens_rims(); return bb


# ------------------------------------------------------------------ bumpers
_cts = (26, 14, 64, 14, 26); YRB = D.YR + 0.0095                                # the number plate, not the bumper, is the very end of the van
BC, BN, _ = outline(lambda x: D.YF - 0.066 * np.abs(np.asarray(x, float) / 0.90) ** 2.3, lambda y: D.side_x(y) + 0.014, lambda x: YRB + 0.020 * np.abs(np.asarray(x, float) / 0.90) ** 2.8, 0.165, 0.095, _cts)
ZB = 0.545
_b = ([(-0.055, -0.074), (-0.020, -0.074), (-0.0060, -0.0700), (-0.0010, -0.0560), (0.0000, -0.0350), (-0.0110, -0.0180), (-0.0130, 0.0), (-0.0110, 0.0180), (0.0000, 0.0350), (-0.0010, 0.0560), (-0.0060, 0.0700), (-0.020, 0.0740), (-0.055, 0.0740)] if DR else
      [(-0.055, -0.086), (-0.024, -0.086), (-0.0080, -0.0820), (-0.0010, -0.0700), (0.0000, -0.0240), (-0.0050, -0.0190), (-0.0050, -0.0080), (0.0000, -0.0030), (0.0000, 0.0560), (-0.0040, 0.0700), (-0.0140, 0.0780), (-0.055, 0.0780)])
BP = [(o, ZB + z) for o, z in _b]
END_F, END_R = 1.815, D.YT + 0.245


def bumper(front):
    b = MB('bumper_F' if front else 'bumper_R'); n = len(BC)
    idx = [i for i in range(n) if (BC[i][1] > END_F if front else BC[i][1] < END_R)]; idx = idx if front else idx[::-1]
    ring = lambda i, sx, tip: [(sx * (BC[i][0] + BN[i][0] * (o - 0.016 * tip)), BC[i][1] + BN[i][1] * (o - 0.016 * tip), ZB + (z - ZB) * (1 - 0.18 * tip)) for o, z in BP]
    tip = lambda k: max(0.0, 1 - (len(idx) - 1 - k) / 1.0) if k > len(idx) - 2 else 0.0
    mat = 'metal_bright' if DR else 'paint'                                                  # the Errand's are painted in its second colour
    loop_strip(b, [ring(i, -1, tip(k)) for k, i in list(enumerate(idx))[::-1]] + [ring(i, 1, tip(k)) for k, i in list(enumerate(idx))[1:]], mat); solid(b)
    if not DR: swatch(b, 2)
    if DR:                                                                                   # chrome with a black rubber strip in its groove
        r2 = lambda i, sx: [(sx * (BC[i][0] + BN[i][0] * o), BC[i][1] + BN[i][1] * o, ZB + z) for o, z in ((-0.016, -0.0165), (-0.0050, -0.0145), (-0.0020, 0.0), (-0.0050, 0.0145), (-0.016, 0.0165))]
        loop_strip(b, [r2(i, -1) for i in idx[:-2][::-1]] + [r2(i, 1) for i in idx[1:-2]], 'trim'); solid(b)
    # rubber boots close both ends
    for sx in (-1, 1):
        o = [i for i in idx[-4:]]; R_ = [[Vector(p) for p in ring(i, sx, 0.0)] for i in o]; C_ = [sum(r, Vector()) / len(r) for r in R_]; t = (C_[-1] - C_[-2]).normalized(); grow = lambda r, c, k, d=0.0: [c + (p - c) * k + t * d for p in r]
        loop_strip(b, [grow(R_[1], C_[1], 1.00), grow(R_[1], C_[1], 1.07), grow(R_[2], C_[2], 1.07), grow(R_[3], C_[3], 1.05), grow(R_[3], C_[3], 0.93, 0.010), grow(R_[3], C_[3], 0.60, 0.015)], 'trim'); solid(b)
    return b


def bumpers():
    b = bumper(True); w, h = 0.500, 0.1080; z0 = 0.4040
    p, _ = front_pt(0.0, z0); M = face((0.0, p.y + 0.012, z0), (0, 1, -0.10)); b.box((w + 0.010, h + 0.010, 0.010), M @ T(0, 0, -0.0056), 'trim', bevel=0.0015); plate_quad(b, M, w, h, PL_F, 0.0004)
    for sx in (-1, 1): b.cyl(0.0056, 0.0056, 0.0030, M @ T(sx * 0.232, 0.0, 0.0016), 'plate', segs=10); b.pal((0.03, 0.90)); b.box((0.030, 0.044, 0.044), T((sx * 0.180, p.y - 0.018, z0 + 0.026)), 'metal_dark')
    for sx in (-1, 1):                                                                       # over-riders with rubber faces
        x = sx * 0.360; yb = D.YF - 0.066 * abs(x / 0.90) ** 2.3; b.box((0.046, 0.044, 0.205), T((x, yb - 0.012, ZB - 0.006)), 'trim', bevel=0.014, seg=3)
        p, _ = front_pt(sx * 0.52, 0.350); b.box((0.028, 0.090, 0.016), T((sx * 0.52, p.y - 0.030, 0.330)), 'metal_dark', bevel=0.003); b.tube([(sx * 0.52, p.y + 0.024 + 0.028 * math.cos(t), 0.326 + 0.028 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 18)], 0.0068, 'metal_dark', segs=8, caps=False)
    special.front_bumper(b)
    b.done(sharp=40)
    b = bumper(False); q = Vector((-0.44, YRB + 0.006, 0.408)); b.box((0.130, 0.040, 0.062), T(q + Vector((0, 0.024, 0))), 'trim', bevel=0.008); b.box((0.114, 0.006, 0.048), T(q + Vector((0, 0.0015, 0))), 'lamp_tail', bevel=0.002); b.box((0.014, 0.060, 0.070), T(q + Vector((0, 0.050, 0.048))), 'metal_dark')
    w, h = 0.520, 0.1120; M = face((0.0, YRB - 0.0060, ZB + (0.0 if DR else 0.0)), (0, -1, 0)); b.box((w + 0.010, h + 0.010, 0.010), M @ T(0, 0, -0.0056), 'trim', bevel=0.002); plate_quad(b, M, w, h, PL_R, 0.0004)
    for sx in (-1, 1): b.box((0.050, 0.030, 0.018), T((sx * 0.120, YRB + 0.006, ZB + 0.086)), 'trim', bevel=0.004); b.box((0.034, 0.018, 0.004), T((sx * 0.120, YRB + 0.000, ZB + 0.0765)), 'lamp_glass')
    for x0, x1 in ((-0.74, -0.33), (0.33, 0.74)):                                            # ribbed steps on top of it
        for k in range(4): b.box((x1 - x0, 0.0055, 0.004), T(((x0 + x1) / 2, YRB + 0.022 + 0.011 * k, ZB + (0.0745 if DR else 0.0785))), 'trim')
    p, _ = rear_pt(0.52, 0.40); b.tube([(0.52, p.y - 0.026 + 0.028 * math.cos(t), 0.350 + 0.028 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 18)], 0.0068, 'metal_dark', segs=8, caps=False); b.box((0.028, 0.090, 0.016), T((0.52, p.y + 0.030, 0.356)), 'metal_dark', bevel=0.003)
    b.done(sharp=40)


# ------------------------------------------------------------------ learner plates: nodes of their own, the van is whole without them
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
    """both stuck on with clear tape: in front on the panel beside the number plate, behind on the right back door"""
    def tapes(M):
        def strings(b, at):
            nz = M.to_3x3() @ Vector((0, 0, 1))
            for u in (-0.74, 0.72):
                q = [(M @ Vector((u * LS / 2, (LS / 2) * k, 0.0008 if k < 1.0 else -0.0012)), nz) for k in (0.80, 0.92, 1.0, 1.05, 1.17)]; tape(b, q, M.to_3x3() @ Vector((1, 0, 0)), 0.024, 'lplate', LP_TAPE, lift=0.0006, jag=0.002)
        return strings
    x, z = -0.600, 1.024                                                    # on the slope of the bonnet, above the left-hand lamp for whoever meets it
    p, n = top_pt(x, 1.905); M = face(p + n * 0.0030, n, (0, -1, 0.3), rad(3.0)); lplate('lplate_F', M, lambda u, v: -0.004 * u * u - 0.004 * v * v + 0.004, tapes(M))
    x, z = 0.520, 0.930; p, n = rear_pt(x, z); M = face(p + n * 0.0026, n, (0, 0, 1), rad(-2.0))
    lplate('lplate_R', M, lambda u, v: 0.030 * max(0.0, (u - v - 0.95) / 1.05) ** 1.7, tapes(M))


# ------------------------------------------------------------------ bonnet, gutters, sides
def bonnet():
    bn = MB('bonnet'); S = lambda x, y: fl(D.T_low(x, y))
    for sx in (-1, 1):                                                        # quick-release pins
        x, y = sx * 0.565, 1.900; z = S(x, y); bn.lathe([(0.020, -0.002), (0.0195, 0.0020), (0.0150, 0.0032), (0.0070, 0.0036)], T((x, y, z)) @ RX(-0.16), 'metal_dark', segs=20); bn.cyl(0.0050, 0.0045, 0.022, T((x, y, z + 0.010)) @ RX(-0.16), 'metal_bright', segs=10); bn.tube([(x - 0.017, y, z + 0.0125), (x + 0.018, y - 0.002, z + 0.0125)], 0.0018, 'metal_bright', segs=6)
        x = sx * 0.235; y = body.scr_front(x) + 0.082; bn.box((0.028, 0.018, 0.008), T((x, y, S(x, y) + 0.003)), 'trim', bevel=0.003)
    # rubber edge along the leading lip and air slots in front of the screen
    for x in np.linspace(-0.300, 0.300, 11):
        y = 1.560; z = S(x, y); bn.box((0.040, 0.0085, 0.0030), T((x, y, z + 0.0002)) @ RX(-0.12), 'trim', bevel=0.001); bn.box((0.040, 0.0085, 0.0030), T((x, y - 0.026, S(x, y - 0.026) + 0.0002)) @ RX(-0.12), 'trim', bevel=0.001)
    bn.done(sharp=40)


def on_gh(sx, y, z):
    return side_pt(sx, y, z, 'gh')


def side_bits(bb):
    for sx in (-1, 1):
        # rain gutter over the door, up the screen pillar
        pts = []
        for z in np.linspace(1.235, body.ZDT - 0.030, 10):
            y = body.aline(z) + 0.0465; p, n = on_gh(sx, y, z)
            if p is not None: pts.append(p + n * 0.0030)
        for y in np.linspace(body.aline(body.ZDT) + 0.022, body.YD1 - 0.030, 12):
            p, n = on_gh(sx, y, body.ZDT + 0.018 if y > body.aline(body.ZDT) + 0.02 else body.ZDT + 0.020)
            if p is not None: pts.append(p + n * 0.0050)
        bb.tube([tuple(q) for q in curve(pts, 34)], 1.0, 'trim', segs=6, squash=(0.0075, 0.0060))
        p, n = side_pt(sx, 1.640, 0.905 + 0.030); bb.box((0.014, 0.060, 0.032), T(p), 'trim', bevel=0.003); bb.box((0.022, 0.050, 0.022), T(p + n * 0.0010), 'lamp_indicator', bevel=0.005)      # repeater
        for yw in (YW, -YW):                                                              # rubber lip along the rolled edge of the arch
            pts = []
            for a in np.linspace(rad(-14), rad(194), 44):
                y, z = yw + D.RA * math.cos(a), D.ZA + D.RA * math.sin(a)
                if z < 0.262: continue
                p, n = side_pt(sx, y + 0.004 * math.cos(a), z + 0.004 * math.sin(a))
                if p is not None: pts.append((p, n, Vector((0, math.cos(a), math.sin(a)))))
            rings = [[p + n * o + r * d for o, d in ((-0.012, -0.0030), (0.0045, -0.0040), (0.0090, 0.0), (0.0088, 0.0055), (0.0045, 0.0120), (0.0002, 0.0135))] for p, n, r in pts]
            loop_strip(bb, rings, 'trim', closed=False); cz = Vector((0, yw, D.ZA)); bb.orient_last(lambda c, sx=sx, cz=cz: Vector((sx, 0, 0)) - Vector((0, c.y - cz.y, c.z - cz.z)).normalized() * 0.25)
    # filler cap, low on the right behind the door
    p, n = side_pt(1, -0.300, 0.735); M = T(p) @ align_z(n); bb.lathe([(0.0560, -0.004), (0.0560, 0.0012), (0.0530, 0.0034), (0.0480, 0.0026), (0.0470, 0.0130), (0.0435, 0.0185), (0.0330, 0.0205), (0.0005, 0.0210)], M, 'metal_bright' if DR else 'trim', segs=36); bb.box((0.056, 0.015, 0.012), M @ T(0, 0, 0.0230) @ RZ(0.5), 'metal_bright' if DR else 'trim', bevel=0.004); bb.cyl(0.0060, 0.0060, 0.002, M @ T(0, 0, 0.0300), 'metal_dark', segs=10)
    # aerial on the left wing
    x, y = -0.800, 1.480; p, n = top_pt(x, y); bb.lathe([(0.0165, -0.002), (0.0160, 0.005), (0.0095, 0.014), (0.0062, 0.026), (0.0036, 0.032)], T(p) @ RX(0.10), 'trim', segs=16)
    bb.tube([tuple(q) for q in curve([p + Vector((0, 0, 0.018)), p + Vector((0.002, -0.050, 0.30)), p + Vector((-0.004, -0.150, 0.66))], 9)], 0.0022, 'metal_bright', segs=6); bb.sphere(0.0050, T(p + Vector((-0.004, -0.150, 0.66))), 'trim', u=8, v=6)
    for tag, sx in (('FL', -1), ('FR', 1)):
        b = MB('door_' + tag); off = fl(body.ODD.get('offset', 0.0)) if sx > 0 else 0.0
        p, n = side_pt(sx, 0.120, 1.035); p = p + n * off; zx = Vector(n).normalized(); yx = Vector((0, 1, 0)); yx = (yx - zx * yx.dot(zx)).normalized(); xx = yx.cross(zx); M = T(p) @ Matrix((xx, yx, zx)).transposed().to_4x4()
        hm = 'metal_bright' if DR else 'trim'                                              # pull-out handle with a button and a lock
        b.box((0.040, 0.165, 0.006), M @ T(0, 0, 0.0008), hm, bevel=0.002); b.box((0.024, 0.120, 0.015), M @ T(0.003 * sx, 0.012, 0.0120), hm, bevel=0.0055); b.cyl(0.0105, 0.0100, 0.012, M @ T(0, -0.064, 0.0050), 'metal_bright', segs=16); b.box((0.0024, 0.010, 0.0008), M @ T(0, -0.064, 0.0113), 'trim')
        for z in (0.560, 1.060):                                                          # outside hinges at the front edge
            y = body.YD0 + 0.002 if z > 0.9 else body.YDL + 0.001; p, n = side_pt(sx, y, z); p = p + n * off
            b.tube([p + n * 0.0055 + Vector((0, 0, -0.034)), p + n * 0.0055 + Vector((0, 0, 0.034))], 0.0078, 'paint', segs=10); swatch(b, 2 if DR else 1); b.box((0.007, 0.036, 0.046), T(p + n * 0.0015 + Vector((0, -0.022, 0))), 'paint', bevel=0.002); swatch(b, 2 if DR else 1)
        # rubber lip along the foot of the window and the post of the small quarter light
        pts = []
        for y in np.linspace(body.aline(body.ZG0) - 0.012, body.YD1 + 0.045, 16):
            q, n = on_gh(sx, y, body.ZG0 - 0.004)
            if q is not None: pts.append(q + n * (0.0025 + off))
        b.tube(pts, 1.0, 'trim', segs=6, squash=(0.0085, 0.0055))
        pts = []; yq = body.aline(1.50) - 0.115
        for z in np.linspace(body.ZG0 - 0.002, body.ZG1 + 0.004, 8):
            q, n = on_gh(sx, yq - 0.018 * (z - 1.5), z)
            if q is not None and body.f_side_glass(q) < 0.012: pts.append(q + n * (0.0005 + off))
        if len(pts) > 2: b.tube(pts, 1.0, 'trim', segs=6, squash=(0.0060, 0.0110))
        b.done(sharp=45)


# ------------------------------------------------------------------ tail
CH = [(0.800, 0.868, 0.9500, 1.0440, 'lamp_indicator', False), (0.800, 0.868, 0.8620, 0.9460, 'lamp_brake', False), (0.800, 0.868, 0.7850, 0.8580, 'lamp_tail', True), (0.800, 0.868, 0.7210, 0.7810, 'lamp_reverse', False)]


def on_back(x, z, lift=0.0):
    """frame lying on the back doors: x to the viewer's right, y up, z towards the viewer"""
    low = z < D.ZBELT - 0.004; hit = lambda a, c: (rear_pt(a, c) if low else ray('gh', (a, -5, c), (0, 1, 0)))
    p, n = hit(x, z); u, _ = hit(x, min(z + 0.02, 1.155) if low else z + 0.02); d, _ = hit(x, z - 0.02 if low else max(z - 0.02, 1.175)); Y = (u - d).normalized(); r, _ = hit(x + 0.02, z); l, _ = hit(x - 0.02, z); X = (r - l).normalized(); Z = X.cross(Y).normalized(); Y = Z.cross(X)
    M = Matrix((X, Y, Z)).transposed().to_4x4(); M.translation = p + Z * lift; return M


def tail(bb):
    b = MB('lamps')
    for sx in (-1, 1):
        for x0, x1, z0, z1, mat, vert in CH:
            c = chamber(b, sx, x0, x1, z0, z1, mat, vert, pitch=0.0140, amp=0.0022)
            if mat == 'lamp_brake': INFO['brake_lamp'].append(c + Vector((0, -0.01, 0)))
        for z in (0.7830, 0.8600, 0.9480): p, n = rear_pt(sx * 0.834, z); b.box((0.076, 0.012, 0.0034), T(p + Vector((0, 0.0100, 0))) @ RZ(sx * 0.06), 'trim')
    b.done(sharp=40)
    for tag, sx in (('RL', -1), ('RR', 1)):
        bt = MB('door_' + tag); NODE_ORIGIN['door_' + tag] = Vector((sx * 0.776, D.YT + 0.004, 1.10))
        for z in (0.735, 1.095, 1.800):                                                   # three hinges at the outer edge
            M = on_back(sx * 0.771, z); bt.tube([M @ Vector((0, -0.036, 0.0070)), M @ Vector((0, 0.036, 0.0070))], 0.0088, 'metal_bright' if DR else 'metal_dark', segs=10); bt.box((0.052, 0.042, 0.006), M @ T(-sx * 0.030, 0, 0.0018), 'paint', bevel=0.002); swatch(bt, (1 if z > D.ZBELT else 2) if DR else 1)
            for dy in (-0.012, 0.012): bt.cyl(0.0042, 0.0036, 0.003, M @ T(-sx * 0.038, dy, 0.0058), 'metal_dark', segs=8)
        if sx > 0:                                                                       # handle that turns, with rods running up and down
            M = on_back(0.062, 1.060); bt.lathe([(0.0250, -0.002), (0.0250, 0.0040), (0.0210, 0.0065), (0.0110, 0.0072), (0.0110, 0.0240), (0.0005, 0.0245)], M, 'metal_bright', segs=22); bt.box((0.120, 0.020, 0.013), M @ T(0.044, 0, 0.0265) @ RZ(0.03), 'metal_bright', bevel=0.0055, seg=3)
            M = on_back(0.062, 1.005); bt.lathe([(0.0125, 0.0), (0.0125, 0.0030), (0.0105, 0.0045), (0.0005, 0.0046)], M, 'metal_bright', segs=18); bt.box((0.0024, 0.0100, 0.0008), M @ T(0, 0, 0.0050), 'trim')
        for z in (0.700, 1.880):
            M = on_back(sx * 0.090, z); bt.box((0.090, 0.022, 0.010), M @ T(0, 0, 0.003), 'trim', bevel=0.003)
        bt.done(sharp=40)
    INFO['exhaust'].append(Vector((-0.60, D.YR + 0.045, 0.300)))


# ------------------------------------------------------------------ mirrors, flaps
def mirrors():
    """tall van mirrors on two arms"""
    for tag, sx in (('L', -1), ('R', 1)):
        b = MB('mirror_' + tag); y0 = 1.000; zc = 1.325; r1, n1 = side_pt(sx, y0 - 0.005, 1.085); r2, n2 = on_gh(sx, body.aline(1.40) + 0.040, 1.400); root = r1.copy(); NODE_ORIGIN['mirror_' + tag] = root
        H = Vector((sx * 1.118, y0 + 0.030, zc)); W, Hh, r = 0.150, 0.232, 0.026; M = T(H) @ RZ(-sx * 0.10)
        arm = 'metal_bright' if DR else 'trim'
        b.tube([tuple(q) for q in curve([r1 + n1 * 0.004, r1 + Vector((sx * 0.055, 0.010, 0.020)), H + Vector((0, 0.028, -0.150)), H + Vector((0, 0.030, 0.0)), H + Vector((0, 0.028, 0.095)), r2 + Vector((sx * 0.060, 0.0, 0.040)), r2 + n2 * 0.004], 30)], 0.0078, arm, segs=8)
        b.box((0.012, 0.050, 0.060), T(r1 + n1 * 0.002), 'trim', bevel=0.004); b.box((0.012, 0.044, 0.044), T(r2 + n2 * 0.001), 'trim', bevel=0.004)
        o = rrect(W, Hh, r); R = lambda k, y, kz=None: [M @ Vector((x * k, y, z * (kz or k))) for x, z in o]; mat = 'paint' if DR else 'trim'
        shell = [(1.0, -0.018), (1.0, 0.004), (0.96, 0.020), (0.86, 0.030), (0.50, 0.034)]
        loop_strip(b, [R(*q) for q in shell], mat, caps=False); cc = Vector(H); b.orient_last(lambda c: c - cc + Vector((0, 0.02, 0)))
        if DR: swatch(b, 3)
        b.quad(R(*shell[-1]), mat); b.orient_last(FW)
        if DR: swatch(b, 3)
        ym = shell[0][1]; loop_strip(b, [R(1.0, ym), R(0.975, ym - 0.0025), R(0.945, ym - 0.0020, 0.965), R(0.935, ym + 0.004, 0.958)], 'trim', caps=False); b.orient_last(BW); b.quad(R(0.940, ym + 0.0035, 0.962), 'mirror'); b.orient_last(BW); b.done(sharp=40)


def flaps():
    W, H, t = 0.235, 0.270, 0.006; nk, ni = 5, 4
    for tag, (sx, sy) in WHEELS.items():
        b = MB('flap_' + tag); y = sy * YW - 0.425; top = Vector((sx * 0.808, y, 0.385)); NODE_ORIGIN['flap_' + tag] = top; wav = 0.012 if tag in ('FL', 'RR') else 0.004
        pt = lambda u, s_, off: (top.x + u * W / 2, y - 0.018 * s_ - 0.026 * s_ * s_ + wav * u * s_ * s_ + 0.006 * (1 - u * u) * s_ + off, top.z - H * s_)
        sheet = lambda off: [[pt(-1 + 2 * i / ni, k / nk, off) for i in range(ni + 1)] for k in range(nk + 1)]
        fr = sheet(t / 2); bk = sheet(-t / 2); mat = 'flap' if DR else 'paint'; col = (lambda: None) if DR else (lambda: swatch(b, 3))      # the Errand has them in its third colour
        b.grid(fr, mat).orient_last(FW); col(); b.grid(bk, mat).orient_last(BW); col(); b.grid([fr[-1], bk[-1]], mat).orient_last(DN); col()
        for side in (0, -1): b.grid([[r[side] for r in fr], [r[side] for r in bk]], mat).orient_last(lambda c: Vector((c.x - top.x, 0, 0))); col()
        b.box((W, 0.012, 0.024), T(top + Vector((0, 0.002, 0.0))), 'metal_dark')
        for u in (-0.6, 0.6): b.cyl(0.0070, 0.0070, 0.004, T(top + Vector((u * W / 2, -0.006, 0))) @ Z2Y, 'metal_dark', segs=6)
        b.done(sharp=45)


# ------------------------------------------------------------------ underneath
def underneath():
    b = MB('underbody')
    for tag, (sx, sy) in WHEELS.items():
        c = Vector((sx * XW, sy * YW, ZW)); xi = 0.440 if sy > 0 else 0.560
        if sy > 0:
            top = Vector((sx * 0.565, sy * YW - 0.02, 0.76)); bot = c + Vector((-sx * 0.195, 0, 0.06)); ax = (top - bot).normalized()
            b.tube([bot, bot + ax * 0.22], 0.027, 'metal_dark', segs=12); b.tube([bot + ax * 0.22, top], 0.012, 'metal_bright', segs=8); Ma = T(bot + ax * 0.16) @ align_z(ax)
            b.tube([Ma @ Vector((0.056 * math.cos(t), 0.056 * math.sin(t), 0.22 * t / (2 * math.pi * 6))) for t in np.linspace(0, 2 * math.pi * 6, 60)], 0.0066, 'metal_dark', segs=5)
            hub = c + Vector((-sx * 0.085, 0, -0.095))
            for dy in (-0.15, 0.13): b.tube([hub, Vector((sx * 0.28, sy * YW + dy, 0.262))], 0.015, 'metal_dark', segs=8)
            b.tube([c + Vector((-sx * 0.08, -0.115, 0.0)), Vector((sx * 0.22, YW - 0.14, ZW))], 0.009, 'metal_bright', segs=6)
        else:                                                                             # leaf springs, damper
            for k, L in enumerate((0.60, 0.46, 0.32)):
                pts = [(sx * 0.520, -YW + u * L, 0.262 + 0.012 * (3 - k) + 0.085 * u * u * (L / 0.60) ** 2) for u in np.linspace(-1, 1, 13)]; b.tube(pts, 1.0, 'metal_dark', segs=4, squash=(0.0050, 0.0420))
            b.tube([(sx * 0.470, -YW + 0.06, 0.300), (sx * 0.430, -YW - 0.16, 0.640)], 0.024, 'metal_dark', segs=10)
        R = D.RA + 0.018; P = []; xo = 0.95                                          # inner arch: over the tyre and a wall behind it
        for a in np.linspace(rad(-14), rad(194), 38):
            yy = sy * YW + R * math.cos(a); zz = D.ZA + R * math.sin(a); sp, _ = side_pt(sx, yy, max(zz, 0.27))
            if sp is not None: xo = abs(sp.x) - 0.012
            P.append([(sx * xx, yy, zz) for xx in (xi, 0.66, min(0.86, xo - 0.03), xo)])
        b.grid(P, 'underbody').orient_last(lambda q, c=c: Vector((0, c.y - q.y, c.z - q.z)))
        P = [[(sx * xi, sy * YW + yy, zz) for yy in (-R, 0, R)] for zz in (0.24, 0.50, D.ZA + R)]; b.grid(P, 'underbody').orient_last(lambda q, sx=sx: Vector((sx, 0, 0)))
    b.tube([(-0.70, -YW, ZW), (0.70, -YW, ZW)], 0.036, 'metal_dark', segs=12); b.sphere(0.115, T((0.04, -YW, ZW)), 'metal_dark', u=18, v=12, scale=(1.0, 1.15, 0.92)); b.tube([(0.03, -YW + 0.10, ZW), (0.02, 0.30, 0.330)], 0.030, 'metal_dark', segs=10)
    b.box((0.36, 0.40, 0.22), T((0.03, 1.40, 0.38)), 'metal_dark', bevel=0.03)
    b.grid([[(xx, yy, 0.262) for xx in (-0.90, -0.4, 0.4, 0.90)] for yy in (-0.900, 0.0, 0.900)], 'underbody').orient_last(DN)
    b.grid([[(xx, yy, 0.440) for xx in (-0.56, 0, 0.56)] for yy in (-1.800, -0.900)], 'underbody').orient_last(DN); b.grid([[(xx, -0.900, zz) for xx in (-0.56, 0, 0.56)] for zz in (0.262, 0.440)], 'underbody').orient_last(BW)
    ye = D.YT + 0.035; b.grid([[(xx, yy, zz) for xx in (-0.86, 0, 0.86)] for yy, zz in ((-1.800, 0.440), (ye - 0.0 + 0.10, 0.405), (ye, 0.330))], 'underbody').orient_last(DN)
    for sx in (-1, 1): b.box((0.055, 2.9, 0.070), T((sx * 0.40, -0.55, 0.300)), 'underbody', bevel=0.006)
    # sump guard: one sheet of steel, turned up in front
    xs = (-0.400, -0.24, 0.0, 0.24, 0.400); prof = [(0.900, 0.252), (1.10, 0.234), (1.50, 0.230), (1.82, 0.240), (1.950, 0.262), (2.010, 0.292), (2.030, 0.328)]; dents = lambda x, y: 0.006 * math.sin(x * 15 + y * 5) * fl(sstep(1.0, 1.3, y))
    for s in (1, -1):
        P = [[(x, y - 0.045 * abs(x / 0.40) ** 3 * (1 if y > 1.7 else 0), z + dents(x, y) + (0.0 if s > 0 else 0.004)) for x in xs] for y, z in prof]; b.grid(P, 'metal_bright', uvfn=lambda c: (c.x * 1.1 + 0.5, 0.37 + c.y * 0.05)).orient_last(lambda q, s=s: Vector((0, 0.5 if q.y > 1.9 else 0, -1)) * s)
    for x in (-0.35, 0.35):
        for y, z in ((1.02, 0.236), (1.62, 0.229)): b.cyl(0.011, 0.011, 0.006, T((x, y, z)), 'metal_dark', segs=6)
    ex = D.YR + 0.045; b.tube([tuple(q) for q in curve([(-0.20, 0.9, 0.285), (-0.24, -0.2, 0.280), (-0.30, -0.85, 0.290), (-0.36, -1.20, 0.415), (-0.40, -1.62, 0.400), (-0.60, D.YT + 0.35, 0.310), (-0.60, ex + 0.02, 0.300)], 30)], 0.0225, 'metal_dark', segs=12)
    b.tube([(-0.235, 0.10, 0.283), (-0.245, -0.52, 0.283)], 0.060, 'metal_dark', segs=16, squash=(0.60, 1.35)); Mt = T((-0.60, ex, 0.300)) @ RX(math.pi / 2); b.lathe([(0.0230, -0.12), (0.0255, -0.115), (0.0255, 0.0), (0.0235, 0.0015), (0.0212, 0.0)], Mt, 'metal_bright', segs=22); b.lathe([(0.0212, 0.0), (0.0212, -0.09), (0.001, -0.09)], Mt, 'underbody', segs=22)
    b.done(sharp=40)


def build_all():
    for tag in WHEELS: wheel(tag)
    underneath(); bb = nose(); bumpers(); lplates(); bonnet(); side_bits(bb); tail(bb); special.body_bits(bb); bb.done(sharp=40); mirrors()
    wiper('R', 0.420, -0.03, 0.450); wiper('L', -0.110, -0.560, 0.440); flaps(); special.extra()
