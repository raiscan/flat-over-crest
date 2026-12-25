"""The big V8 somebody found somewhere: block, finned covers, scoop with three butterflies, leads, belt, fan, eight short pipes, two upright stacks with rain lids."""
from builder import *
import design as D
from common import sstep
IRON_, ALU, BRASS = 'metal_dark', 'metal_bright:alu', 'metal_bright:brass'
CZ = D.CRANK_Z; Y0, Y1 = .475, 1.105                                         # heads: rear and front end
PORTS = [1.020, .862, .704, .546]
Q = math.sqrt(.5)


def bank(s):
    """local x: away from the engine and down, z: along the cylinders and up; y runs forward on the right and backward on the left"""
    return basis(V(s * Q, 0, -Q), V(0, s, 0), V(s * Q, 0, Q), (0, 0, CZ))


def block(b):
    b.at(0); half = [(.150, .560), (.158, .690), (.170, .735), (.2405, .8130), (.1135, .9400), (.052, .885)]; o = [(-x, z) for x, z in half[::-1]] + half; o = o[::-1]
    b.loft([[V(x, y, z) for x, z in o] for y in (.440, Y1)], IRON_)
    # sump with cooling ribs, shallow over the axle
    S = [(.40, .118, .505), (.43, .135, .452), (.62, .138, .440), (.84, .138, .446), (.915, .136, .512), (1.095, .130, .522)]
    b.loft([[V(x, y, z) for x, z in ((-w, .562), (-w, z0 + .030), (-w + .028, z0), (w - .028, z0), (w, z0 + .030), (w, .562))] for y, w, z0 in S], ALU)
    b.box((.330, .690, .012), T(0, .765, .564), IRON_, bevel=.002); b.at(1)
    for k in range(9): b.box((.250, .006, .018), T(0, .485 + k * .040, .438), ALU)
    for sx in (-1, 1): b.rivets((sx * .158, .46, .571), (sx * .158, 1.08, .571), (0, 0, 1), 12, 'metal_bright:steel', r=.0070, h=.0060)
    b.bolt((0, .50, .443), (0, 0, -1), r=.016, h=.013)
    for s in (-1, 1):
        B = bank(s); n = V(s * Q, 0, -Q)
        for y in PORTS[:3]: b.lathe([(.0215, -.002), (.0215, .0030), (.0170, .0042), (.0160, .0008), (0, .0008)], T(B @ V(.0900, s * (y - .079), .150)) @ align_z(n), 'metal_bright:brass', segs=16)     # core plugs
        for y in (.50, 1.06): b.loft([[B @ V(.088 + h, s * (y + d), z) for d, h in ((-.007, 0), (-.007, e), (.007, e), (.007, 0))] for z, e in ((.02, .004), (.10, .018), (.24, .008))], IRON_)
    b.at(0)


def heads(b):
    for s in (-1, 1):
        B = bank(s); ym = s * (Y0 + Y1) / 2; L = Y1 - Y0; b.at(0).box((.186, L, .072), B @ T(0, ym, .288), IRON_, bevel=.006); b.box((.190, L + .004, .004), B @ T(0, ym, .2505), 'metal_bright:copper'); b.at(1)
        for k in range(5):                                                   # head bolts, outside
            y = s * (Y0 + .030 + k * (L - .060) / 4); b.bolt(B @ V(.083, y, .324), B.to_3x3() @ V(0, 0, 1), r=.0085, h=.009, turn=k)
        # rocker cover: comb of nine fins, end walls, cap nuts
        b.at(0); hw, z0, z1 = .064, .324, .392; comb = [(-hw - .010, z0), (-hw - .010, z0 + .008), (-hw, z0 + .010), (-hw, z1 - .020), (-hw + .012, z1 - .006)]; n = 8
        for k in range(n):
            x = -hw + .016 + (2 * hw - .032) * k / (n - 1); comb += [(x - .0032, z1 - .006), (x - .0022, z1 + .0085), (x + .0022, z1 + .0085), (x + .0032, z1 - .006)]
        comb += [(hw - .012, z1 - .006), (hw, z1 - .020), (hw, z0 + .010), (hw + .010, z0 + .008), (hw + .010, z0)]
        b.loft([[B @ V(x, s * y, z) for x, z in comb[::-1]] for y in (Y0 + .018, Y1 - .018)], ALU)
        for y in (Y0 + .010, Y1 - .010): b.box((2 * hw, .020, z1 - z0 - .004), B @ T(0, s * y, (z0 + z1) / 2), ALU, bevel=.005)
        b.at(1)
        for sx in (-1, 1):
            for k in range(5): b.bolt(B @ V(sx * (hw + .004), s * (Y0 + .03 + k * (L - .06) / 4), z0 + .008), B.to_3x3() @ V(0, 0, 1), r=.0060, h=.0065, turn=k * .7, mat='metal_bright:chrome')
        for y in (Y0 + .150, Y1 - .150): b.lathe([(.013, 0), (.013, .010), (.008, .015), (.005, .023), (0, .024)], B @ T(0, s * y, z1 + .002), 'metal_bright:gold', segs=14)
        yb = Y1 - .070 if s > 0 else Y0 + .240; b.at(0).lathe([(.014, 0), (.014, .020), (.022, .023), (.0245, .028), (.0245, .042), (.021, .047), (.010, .050), (0, .050)], B @ T(-.012, s * yb, z1), 'metal_bright:gun', segs=20)       # breather
        # LAMBKIN on a smooth plate between the fins would be too much: a small brass plate at the end
        b.at(1).box((.070, .003, .026), B @ T(0, s * (Y1 + .002), .355), BRASS, bevel=.001)


def scoop(b):
    """polished casting that looks forward over the bonnet"""
    b.at(0); S = [(.946, .158, 1.322, 1.494, .040), (.925, .162, 1.318, 1.499, .044), (.850, .160, 1.316, 1.500, .050), (.770, .148, 1.316, 1.482, .054), (.690, .130, 1.316, 1.445, .050), (.628, .110, 1.316, 1.394, .036), (.592, .094, 1.318, 1.348, .014)]
    b.loft([[V(x, y, (z0 + z1) / 2 + z) for x, z in rounded(2 * w, z1 - z0, r, 5)] for y, w, z0, z1, r in S], ALU, caps=False)
    y, w, z0, z1, r = S[-1]; b.loft([[V(x * k, y - d, (z0 + z1) / 2 + z * k) for x, z in rounded(2 * w, z1 - z0, r, 5)] for k, d in ((1, 0), (.9, .004))], ALU)
    # front plate with three throats
    zc, rr, pitch = 1.408, .0430, .0990; yf = .9455; o = rounded(.316, .172, .040, 5); F = basis(V(-1, 0, 0), V(0, 0, 1), V(0, 1, 0), (0, yf, zc))
    for k in (-1, 0, 1):
        c = k * pitch; m = 40; inn, out = [], []; lim0 = -.158 if k == -1 else c - pitch / 2; lim1 = .158 if k == 1 else c + pitch / 2
        for i in range(m):
            a = TAU * (i + .5) / m; ca, sa = math.cos(a), math.sin(a); inn.append(F @ V(c + rr * ca, rr * sa, 0)); t = min([(lim1 - c) / ca if ca > 1e-6 else 9, (lim0 - c) / ca if ca < -1e-6 else 9, .086 / abs(sa) if abs(sa) > 1e-6 else 9]); x, y = c + t * ca, t * sa
            ex, ey = abs(x) - .118, abs(y) - .046                              # rounded corners of the casting
            if ex > 0 and ey > 0 and math.hypot(ex, ey) > .040: q = .040 / math.hypot(ex, ey); x, y = math.copysign(.118 + ex * q, x), math.copysign(.046 + ey * q, y)
            out.append(F @ V(x, y, 0))
        b.grid([inn + inn[:1], out + out[:1]], ALU).orient_last(V(0, 1, 0)); C = F @ T(c, 0, 0)
        b.lathe([(rr + .0060, -.002), (rr + .0070, .004), (rr + .0035, .0085), (rr, .006), (rr - .0015, -.004), (rr - .0015, -.075)], C, 'metal_bright:chrome', segs=36).orient_last(lambda q, C=C: V(0, 1, 0) + (C.translation - q) * 4 if (q - C.translation).y < .003 else q - C.translation + V(0, .02, 0)); b.lathe([(rr - .001, -.070), (0, -.070)], C, 'trim', segs=24).orient_last(V(0, 1, 0))
        W = C @ T(0, 0, -.022) @ RX(rad(74)); b.lathe([(0, .0016), (rr - .004, .0016), (rr - .0035, 0), (rr - .004, -.0016), (0, -.0016)], W, BRASS, segs=32)                                         # butterfly, wide open
        b.at(1).cyl(.0044, .0044, 2 * rr + .012, C @ T(0, 0, -.022) @ Z2X, 'metal_bright:chrome', segs=10); [b.lathe([(.0036, .0016), (.0030, .0032), (0, .0034)], W @ T(x, 0, 0), 'metal_bright:gold', segs=8) for x in (-.014, .014)]; b.at(0)
    b.at(1)
    for x in (-.146, .146):
        for z in (-.070, .070): b.bolt((x * .96, yf, zc + z * .93), (0, 1, 0), r=.0055, h=.005, mat='metal_bright:chrome')
    # throttle shaft end, lever, rod down through the bonnet; a line of bolts along the top seam
    b.cyl(.0065, .0065, .030, T(.170, .923, zc) @ Z2X, 'metal_bright:chrome', segs=10); b.box((.005, .046, .012), T(.180, .905, zc - .004) @ RX(.25), 'metal_bright:chrome', bevel=.002); b.tube([(.186, .886, zc - .010), (.186, .850, 1.300), (.150, .84, 1.20)], .0032, 'metal_bright:chrome', segs=6); b.sphere(.0068, T(.186, .886, zc - .010), 'metal_bright:gold', u=10, v=6)
    b.at(0).box((.190, .280, .200), T(0, .765, 1.225), ALU, bevel=.010)                               # neck
    b.box((.200, .520, .150), T(0, .775, 1.030), ALU, bevel=.030, seg=2)                              # what it stands on
    for s in (-1, 1):
        for y in PORTS: b.tube([(s * .070, y - .02, 1.035), (s * .135, y - .02, 1.000), (s * .170, y - .02, .945)], .026, ALU, segs=10, squash=(1.0, .8))


def front_end(b):
    """timing cover, pulleys, belt, dynamo, hoses, starter, copper pipes"""
    yb = 1.166; b.at(0); b.prism([(x, z) for x, z in ((-.130, -.170), (.130, -.170), (.150, .010), (.075, .200), (-.075, .200), (-.150, .010))], T(0, Y1, CZ) @ basis(V(-1, 0, 0), V(0, 0, 1), V(0, 1, 0), (0, 0, 0)), 0, .026, ALU, bevel=.006)
    P = {'crank': (0, .640, .070), 'fan': (0, D.FAN[2], .047), 'dynamo': (-.226, .742, .033)}
    for n, (x, z, r) in P.items():
        M = T(x, yb, z) @ Z2Y; b.lathe([(0, .014), (r * .45, .014), (r * .5, .006), (r * .82, .006), (r * .9, .012), (r + .005, .012), (r - .003, .002), (r - .003, -.002), (r + .005, -.012), (r * .9, -.012), (r * .5, -.010), (0, -.010)], M, 'metal_bright:steel' if n != 'fan' else BRASS, segs=32); b.at(1).bolt((x, yb + .012, z), (0, 1, 0), r=.012, h=.010); b.at(0)
    c = [P['crank'], P['dynamo'], P['fan']]; hull = []                                                    # the belt: tight string round three circles
    for k in range(120):
        a = TAU * k / 120; u = (math.cos(a), math.sin(a)); q = max(c, key=lambda q: q[0] * u[0] + q[1] * u[1] + q[2] * 1.0); hull.append((q[0] + u[0] * (q[2] + .002), q[1] + u[1] * (q[2] + .002)))
    keep = [p for i, p in enumerate(hull) if math.hypot(p[0] - hull[i - 1][0], p[1] - hull[i - 1][1]) > .0008]; n = len(keep); pts = []
    for i, p in enumerate(keep):
        q = keep[(i + 1) % n]; d = math.hypot(q[0] - p[0], q[1] - p[1]); pts.append(p)
        if d > .05: pts += [(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t) for t in (.33, .67)]
    rings = []
    for i, p in enumerate(pts):
        a, e = pts[i - 1], pts[(i + 1) % len(pts)]; t = math.hypot(e[0] - a[0], e[1] - a[1]); nx, nz = (e[1] - a[1]) / t, -(e[0] - a[0]) / t; rings.append([V(p[0] + nx * o, yb + y, p[1] + nz * o) for o, y in ((-.0055, -.0050), (.0035, -.0085), (.0035, .0085), (-.0055, .0050))])
    b.loft(rings + rings[:1], 'trim', caps=False)
    D_ = T(-.226, 1.045, .742) @ Z2Y; b.lathe([(0, -.095), (.030, -.095), (.040, -.088), (.0435, -.075), (.0435, .070), (.038, .084), (.022, .090), (.012, .110), (0, .110)], D_, IRON_, segs=24); b.at(1)
    for z in (-.060, .058): b.lathe([(.0430, z - .006), (.0455, z - .005), (.0455, z + .005), (.0430, z + .006)], D_, BRASS, segs=24)
    b.box((.080, .070, .012), T(-.196, 1.02, .700), IRON_, bevel=.003); b.at(0)
    S_ = T(.214, .570, .742) @ Z2Y; b.lathe([(0, -.110), (.026, -.110), (.044, -.100), (.046, -.090), (.046, .080), (.040, .094), (0, .096)], S_, IRON_, segs=22); b.lathe([(0, -.060), (.020, -.060), (.022, -.054), (.022, .050), (.018, .056), (0, .056)], T(.262, .585, .775) @ Z2Y, 'metal_bright:copper', segs=16)     # starter with its switch
    F = T(-.214, .600, .742) @ RY(.0); b.lathe([(0, -.075), (.030, -.075), (.040, -.066), (.042, -.050), (.042, .060), (.030, .072), (.010, .074), (.010, .084), (0, .084)], F, BRASS, segs=24); b.at(1).lathe([(.0425, .020), (.0440, .022), (.0440, .034), (.0425, .036)], F, 'metal_bright:steel', segs=24)                                 # oil filter in a brass can
    for p in ([(-.214, .600, .826), (-.214, .620, .850), (-.180, .70, .800), (-.165, .74, .770)], [(-.214, .560, .690), (-.190, .52, .66), (-.158, .50, .640)], [(.120, .340, 1.120), (.150, .40, 1.110), (.130, .50, 1.085), (.098, .60, 1.060)]): b.tube(smooth(p, 14), .0048, 'metal_bright:copper', segs=7); [b.lathe([(.0095, -.006), (.0095, .006), (0, .006)], T(q) @ align_z(V(0, 1, .3)), 'metal_bright:gold', segs=6) for q in (p[0], p[-1])]
    b.at(0)
    for p in ([(.105, D.RAD_Y0 + .004, 1.250), (.105, 1.215, 1.248), (.085, 1.120, 1.150), (.060, 1.030, 1.085)], [(-.120, D.RAD_Y0 + .004, .625), (-.120, 1.215, .625), (-.105, 1.180, .600), (-.085, 1.120, .600)]):
        q = smooth(p, 14); b.tube(q, .0215, 'trim', segs=14); b.at(1); [b.lathe([(.0212, -.006), (.0232, -.005), (.0232, .005), (.0212, .006)], T(Vector(q[i])) @ align_z(Vector(q[min(i + 1, 13)]) - Vector(q[i - 1])), 'metal_bright:steel', segs=18) for i in (1, 12)]; b.at(0)


def ignition(b):
    """distributor in brass and brown bakelite behind the bonnet, eight leads in red rubber"""
    b.at(0); c = V(0, .418, 1.115); M = T(c); b.lathe([(0, -.120), (.024, -.120), (.024, -.040), (.034, -.030), (.036, 0), (0, 0)], M, BRASS, segs=22); b.lathe([(.0365, -.004), (.0365, .020), (.030, .034), (0, .036)], M, 'interior:dark', segs=22); b.at(1)
    for i, y in enumerate(PORTS):
        for s in (-1, 1):
            B = bank(s); a = rad(90 - s * (35 + 32 * i)); t = V(.022 * math.cos(a), .022 * math.sin(a), .030); pl = B @ V(.112, s * (y - .058), .318); n = B.to_3x3() @ V(.94, 0, .34)
            b.lathe([(.0048, 0), (.0048, .010), (0, .012)], T(c + t), 'interior:black', segs=8); lane = V(s * (.3240 + .0095 * (3 - i)), 0, .9820 - .0085 * (3 - i)); mid = [c + t, c + t + V(s * .010, 0, .038), V(s * .120, .440, 1.120 - .006 * i), V(s * .250, .452 + .004 * i, 1.060 - .010 * i)]
            path = mid + [V(lane.x, .520, lane.z + .008)] * (i < 3) + [V(lane.x, y - .110, lane.z)] + [V(lane.x + s * .004, y - .066, lane.z - .012), pl + n * .046]
            b.tube(smooth(path, 22), .0042, 'interior:red', segs=5)
            G = T(pl) @ align_z(n); b.lathe([(.0095, -.010), (.0095, .002), (.0060, .004), (.0055, .024), (0, .025)], G, 'interior:white', segs=10); b.lathe([(.0072, .018), (.0082, .022), (.0082, .046), (.0052, .054), (0, .055)], G, 'interior:black', segs=10)
    for s in (-1, 1):                                                        # combs that hold the leads
        for y in (.625, .785, .940): b.box((.052, .010, .012), T(s * .338, y, .972) @ RY(s * .75), 'interior:black', bevel=.002)
    b.at(0)


def pipes(b):
    """four short pipes a side, each at its own height, run back and up into the foot of the stack"""
    for s in (-1, 1):
        B = bank(s); b.at(0); cx = D.stack_x(.93)
        for i, y in enumerate(PORTS):
            p0 = B @ V(.094, s * y, .278); lx, lz = (.377, .357, .334, .306)[i], (.742, .784, .824, .862)[i]; ox, oy = ((.023, .023), (.023, -.023), (-.023, .023), (-.023, -.023))[i]; r = .0190
            b.at(1).loft([[p0 + (B.to_3x3() @ V(d, x, z)) for x, z in rounded(.078, .056, .020, 3)] for d in (-.002, .010)], IRON_); [b.bolt(p0 + B.to_3x3() @ V(.010, q, 0), B.to_3x3() @ V(1, 0, 0), r=.0068, h=.008, mat='metal_bright:gold') for q in (-.030, .030)]; b.at(0)
            path = [p0, p0 + B.to_3x3() @ V(.050, 0, 0) + V(0, -.008, 0), V(s * lx, y - .075, lz), V(s * lx, .505 + .010 * i, lz + .020), V(s * (cx + ox), .4200 + oy, .885), V(s * (cx + ox), .4200 + oy, .945)]
            q = bent(path, .055, 6); n = len(q); L = np.cumsum([0] + [(a - c).length for a, c in zip(q[1:], q)]); segs = 10; rings = []; u = None
            for k, p in enumerate(q):
                t = (q[min(k + 1, n - 1)] - q[max(k - 1, 0)]).normalized(); a = u or V(0, 0, 1); a = a if abs(a.dot(t)) < .95 else V(1, 0, 0); u = (a - t * a.dot(t)).normalized(); w = t.cross(u); rings.append([p + (u * math.cos(TAU * j / segs) + w * math.sin(TAU * j / segs)) * r for j in range(segs)])
            hv = STRIP['metal_bright']['heat'][0]; b.loft(rings, 'metal_bright:heat', uvs=lambda a, c, L=L: (c / segs, hv[1] + (hv[3] - hv[1]) * (.02 + .60 * L[a] / L[-1])))
        stack(b, s)


def stack(b, s):
    A = T(s * D.MOUTH[0], D.MOUTH[1], D.MOUTH[2]) @ RY(s * D.LEAN); R = D.STACK_R; hv = STRIP['metal_bright']['heat'][0]; b.at(0); z = lambda q: q - D.MOUTH[2]
    b.lathe([(.034, z(.905)), (.056, z(.912)), (.057, z(.930)), (.050, z(.965)), (R, z(.985))], A, 'metal_bright:heat', segs=28, uvrect=(0, hv[1] + .02, 1, hv[1] + .10))
    prof = [(R - .001, z(.968))]; n = 15; z0, z1 = .970, 1.285                # heat tape, one turn over the other
    for k in range(n): a = z(z0 + (z1 - z0) * k / n); h = (z1 - z0) / n; prof += [(R + .0062, a + .001), (R + .0034, a + h * .97)]
    wr = STRIP['interior']['wrap'][0]; b.lathe(prof + [(R - .001, z(z1))], A, 'interior:wrap', segs=24); f = A.inverted()
    b.uvmap(lambda c: (lambda p: ((math.atan2(p.y, p.x) / TAU + .5), wr[1] + (wr[3] - wr[1]) * layout.fold(((p.z - z(z0)) / (z1 - z0)) * 6, 1)))(f @ c))
    for q in list(b.last):                                                   # the face that closes the turn must not run backwards through the picture
        us = [lp[b.uv].uv.x for lp in q.loops]
        if max(us) - min(us) > .5:
            for lp in q.loops:
                if lp[b.uv].uv.x < .5: lp[b.uv].uv.x += 1
    b.at(1)
    for q in (.985, 1.270): b.lathe([(R + .0050, z(q) - .0055), (R + .0076, z(q) - .0050), (R + .0076, z(q) + .0050), (R + .0050, z(q) + .0055)], A, 'metal_bright:steel', segs=28); b.box((.020, .012, .011), A @ RZ(-1.9) @ T(R + .012, 0, z(q)), 'metal_bright:steel', bevel=.002)
    b.at(0); zs = [1.280, 1.34, 1.42, 1.50, 1.58, 1.66, 1.722]; b.lathe([(R, z(q)) for q in zs], A, 'metal_bright:heat', segs=32, uvrect=(0, hv[1] + (hv[3] - hv[1]) * .10, 1, hv[1] + (hv[3] - hv[1]) * .97))
    b.lathe([(R, z(1.716)), (R + .0035, z(1.720)), (R + .0035, z(1.744)), (R + .0012, z(1.748))], A, 'metal_bright:chrome', segs=32)
    b.lathe([(R + .0012, z(1.748)), (R + .0012, z(1.90)), (R + .0014, z(1.962)), (R + .0046, z(1.972)), (R + .0050, z(1.978)), (R + .0030, z(1.980)), (R - .0020, z(1.978)), (R - .0030, z(1.965)), (R - .0030, z(1.90))], A, 'metal_bright:chrome', segs=30).orient_last(lambda c, A=A: (c - A @ V(0, 0, (f @ c).z)) * (1 if math.hypot((f @ c).x, (f @ c).y) > R else -1) + V(0, 0, .002)); b.lathe([(R - .0030, z(1.90)), (R - .004, z(1.80)), (0, z(1.80))], A, 'trim', segs=24).orient_last(lambda c, A=A: A @ V(0, 0, (f @ c).z + .02) - c)
    # hinge ears of the rain lid, stay to the bulkhead
    H = V(s * D.MOUTH[0], D.MOUTH[1] - R - .010, D.MOUTH[2]); b.at(1)
    for d in (-1, 1): b.box((.0040, .018, .020), T(H + V(d * .0105, .002, -.006)), 'metal_bright:gun', bevel=.0015)
    b.at(0); C = A @ V(0, 0, z(1.400)); b.lathe([(R + .0004, -.011), (R + .0040, -.010), (R + .0040, .010), (R + .0004, .011)], T(C) @ RY(s * D.LEAN), 'metal_bright:steel', segs=28); b.tube([C + V(-s * .030, -R + .010, 0), V(s * .205, .330, 1.385), V(s * .190, .220, 1.360)], .0075, 'metal_bright:steel', segs=8); b.at(1).bolt(C + V(0, -R - .004, 0), (0, -1, 0), r=.008, h=.010)


def lids():
    for s, n in ((-1, 'lid_L'), (1, 'lid_R')):
        R = D.STACK_R; H = V(s * D.MOUTH[0], D.MOUTH[1] - R - .010, D.MOUTH[2] + .0040); body.ORIGIN[n] = H; b = MB(n); c = V(s * D.MOUTH[0], D.MOUTH[1], H.z)
        b.lathe([(0, -.0010), (R + .0050, -.0010), (R + .0075, .0004), (R + .0070, .0026), (R * .7, .0050), (0, .0062)], T(c), 'metal_bright:gun', segs=32); b.box((.0130, .052, .0050), T(c + V(0, -.034, .0060)), 'metal_bright:gun', bevel=.0015); b.cyl(.0050, .0050, .0280, T(H) @ Z2X, 'metal_bright:steel', segs=10)
        b.tube([H + V(0, 0, .002), H + V(0, -.020, .006), H + V(0, -.040, .002)], .0040, 'metal_bright:gun', segs=7); b.sphere(.0115, T(H + V(0, -.046, 0)), 'metal_dark', u=12, v=8); b.lathe([(.0060, 0), (.0055, .0030), (0, .0042)], T(c + V(0, -.018, .0076)), 'metal_bright:steel', segs=8); b.lathe([(.0060, 0), (.0055, .0030), (0, .0042)], T(c + V(0, .002, .0072)), 'metal_bright:steel', segs=8); b.done()


def fan():
    b = MB('fan'); body.ORIGIN['fan'] = V(*D.FAN); M = T(*D.FAN) @ Z2Y; b.lathe([(0, .022), (.020, .022), (.030, .014), (.036, .010), (.036, -.030), (0, -.030)], M, 'metal_dark', segs=20)
    for k in range(6):
        Q_ = M @ RZ(TAU * k / 6); P = []
        for r, w, t, z in ((.030, .016, .10, 0), (.062, .020, .32, 0), (.075, .034, .44, .001), (.130, .043, .40, .004), (.180, .046, .34, .006), (.196, .040, .32, .007)):
            P.append([Q_ @ T(r, 0, z) @ RX(t) @ V(0, y, .0045 * (1 - (y / w) ** 2)) for y in (-w, -w * .5, 0, w * .5, w)])
        b.grid(P, 'paint:2'); b.orient_last(V(0, 1, 0)); b.grid([[p + V(0, -.0022, 0) for p in r] for r in P], 'paint:2').orient_last(V(0, -1, 0)); b.at(1); [b.rivet(Q_ @ V(r, y, .010 + abs(y) * .5), V(0, 1, 0), 'metal_dark', r=.0050, h=.0035) for r, y in ((.044, 0), (.058, 0))]; b.at(0)
    b.lathe([(.014, .020), (.014, .030), (0, .032)], M, 'metal_bright:gold', segs=6); b.done()


def build():
    b = MB('body'); block(b); heads(b); b.done(); b = MB('body'); scoop(b); front_end(b); b.done(); b = MB('body'); ignition(b); pipes(b); b.done(); lids(); fan()
