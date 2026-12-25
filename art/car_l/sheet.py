"""What is rolled, hammered and polished: radiator with horns and lamps, bonnet, tank, mudguards, hoop with its lamps, box, churn, plates."""
from builder import *
import design as D, layout
from common import sstep
from chassis import links
IRON_, FR, SH, BRASS, STEEL, GOLD = 'metal_dark', 'paint:2', 'paint:1', 'metal_bright:brass', 'metal_bright:steel', 'metal_bright:gold'
INFO = {'head': [], 'drive': [], 'brake': []}
FW, BW, UP = V(0, 1, 0), V(0, -1, 0), V(0, 0, 1)
FACE = lambda x, y, z: basis(V(-1, 0, 0), V(0, 0, 1), V(0, 1, 0), (x, y, z))                             # a picture that looks forward: x to its own right
BACK = lambda x, y, z: basis(V(1, 0, 0), V(0, 0, 1), V(0, -1, 0), (x, y, z))                             # one that looks back
D_EMBLEM, D_MAKER, D_PETROL = px(768, 768, 1024, 1024, 1), px(512, 576, 896, 768, 2), px(768, 256, 1024, 384, 2)
P_NAME, P_MIND = px(0, 0, 1024, 360, 2), px(0, 360, 1024, 560, 2)


def picture(b, M, w, h, rect, mat, z=0.0): return b.quad([M @ V(x * w / 2, y * h / 2, z) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))], mat, uvs=[(rect[0], rect[1]), (rect[2], rect[1]), (rect[2], rect[3]), (rect[0], rect[3])]).orient_last(M.to_3x3() @ V(0, 0, 1))
def disc(b, M, r, rect, mat='dash', z=0.0, segs=32): u, v, a, c = (rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2, (rect[2] - rect[0]) / 2, (rect[3] - rect[1]) / 2; f = M.inverted(); return b.loft([[M @ V(x * r, y * r, z) for x, y, _ in ring(1, segs)], [M @ V(x * r * .5, y * r * .5, z) for x, y, _ in ring(1, segs)], [M @ V(x * r * .01, y * r * .01, z) for x, y, _ in ring(1, segs)]], mat, caps=False).orient_last(M.to_3x3() @ V(0, 0, 1)).uvmap(lambda c_: (u + (f @ c_).x / r * a, v + (f @ c_).y / r * c))


# ------------------------------------------------------------------ radiator
def polar(hw, hh, r, cz, n=88, taper=0.0):
    """rounded rectangle as n points seen from its middle; taper narrows it towards the foot"""
    out = []; f = lambda x, z: (lambda ax, az: math.hypot(max(ax, 0), max(az, 0)) + min(max(ax, az), 0) - r)(abs(x) / (1 - taper * (.5 - z / hh / 2)) - hw + r, abs(z) - hh + r)
    cor = math.atan2(hh, hw); A = sorted([TAU * k / n for k in range(n)])
    for a in A:
        lo, hi = 0.0, 1.2
        for _ in range(30):
            m = (lo + hi) / 2
            if f(m * math.cos(a), m * math.sin(a)) < 0: lo = m
            else: hi = m
        out.append((lo * math.cos(a), cz + lo * math.sin(a)))
    return out


def radiator():
    b = MB('body'); y0, y1 = D.RAD_Y0, D.RAD_Y1; zm = (D.RAD_Z0 + D.RAD_Z1) / 2; hh = (D.RAD_Z1 - D.RAD_Z0) / 2; zo = .868; O = polar(.272, hh, .030, zm, 96, taper=.13); I = polar(.196, .212, .055, zo, 96)
    # the two outlines are seen from different middles: pair the points by direction from the middle of the opening
    def seen(P): return sorted(P, key=lambda p: math.atan2(p[1] - zo, p[0]))
    O, I = seen(O), seen(I); mix = lambda A, B, f: [(a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f) for a, c in zip(A, B)]
    inn = lambda P, d: [(x - math.copysign(min(abs(x), d), x), z - math.copysign(d, z - zm)) for x, z in P]
    R = [[V(x, y, z) for x, z in P] for P, y in ((O, y0), (O, y1 - .016), (inn(O, .0035), y1 - .0055), (inn(O, .012), y1 - .0005), (mix(O, I, .30), y1), (mix(O, I, .86), y1), (I, y1 - .003), (mix(I, O, -.03), y1 - .010), (mix(I, O, -.045), y0 + .070))]
    b.loft(R, SH, caps=False).orient_last(lambda c: V(c.x * .4, 1, (c.z - zm) * .4) if c.y > y1 - .014 and abs(c.x) < .262 else (V(-c.x, .2, zo - c.z) if abs(c.x) < .199 and abs(c.z - zo) < .215 else V(c.x, 0, (c.z - zm) * .85)))
    b.loft([[V(x * k, y0 - d, zm + (z - zm) * k) for x, z in O] for k, d in ((1, 0), (.95, .006))], SH, caps=False).orient_last(BW)
    b.at(1).rivets((-.225, y1, D.RAD_Z0 + .032), (.225, y1, D.RAD_Z0 + .032), FW, 9, SH, r=.0085, h=.0055)
    for sx in (-1, 1): b.rivets((sx * .234, y1, .665), (sx * .244, y1, 1.070), FW, 8, SH, r=.0085, h=.0055); b.box((.052, .110, .012), T(sx * .235, 1.345, D.RAIL_Z1 - .108), SH, bevel=.002)
    b.at(0).box((.330, .006, .098), T(0, y1 + .0005, 1.1500), 'trim', bevel=.0022)                                                                                   # a black tablet, so that the name reads on any paint
    add_mesh(b, letters('BULL', .1080, .0110, .0020), T(0, y1 + .002, 1.1500) @ FACE(0, 0, 0) @ Matrix.Diagonal((1.45, 1, 1, 1)), 'paint:4')                                                  # cast letters, picked out in cream
    b.at(1).loft([[V(x, y, z) for x, z in [(-w, 1.0985 + e), (w, 1.0985 + e), (w, 1.0985 - e), (-w, 1.0985 - e)]] for y, w, e in ((y1 - .002, .200, .0040), (y1 + .005, .198, .0025))], SH); b.at(0)
    # core: dark flat tubes and copper fins behind them, then the coarse grille of round iron
    b.quad([(-.21, y0 + .010, .64), (.21, y0 + .010, .64), (.21, y0 + .010, 1.10), (-.21, y0 + .010, 1.10)], 'trim').orient_last(FW)
    b.quad([(-.21, y0 + .004, .64), (.21, y0 + .004, .64), (.21, y0 + .004, 1.10), (-.21, y0 + .004, 1.10)], 'interior:dark').orient_last(BW)
    for k in range(18): b.at(0).box((.0060, .046, .440), T((k - 8.5) * .0232, y0 + .042, zo), 'metal_bright:copper')
    for k in range(40): b.at(1).box((.408, .038, .0013), T(0, y0 + .044, zo + (k - 19.5) * .0110), 'metal_bright:bronze')
    b.at(0)
    for k in range(7): x = (k - 3) * .0560; b.tube([(x, y1 - .020, zo - .216), (x, y1 - .010, zo - .19), (x, y1 - .010, zo + .19), (x, y1 - .020, zo + .216)], .0058, 'metal_bright:gun', segs=8)
    for z in (-.105, .105): b.tube([(-.200, y1 - .021, zo + z), (.200, y1 - .021, zo + z)], .0050, 'metal_bright:gun', segs=7)
    b.done(sharp=32)
    # brass tank with soldered seams, badge, filler with the lamb on it
    b = MB('body'); z0, zt, w = D.RAD_Z1, D.RAD_ZT, .272
    def out(k, dz=0): return [(x * k, z0 + (z - z0) * (1 - (1 - k) * .8) + dz) for x, z in [(-w, z0), (w, z0)] + [(w - .088 + .088 * math.cos(a), zt - .012 - .088 + .088 * math.sin(a)) for a in np.linspace(0, math.pi / 2, 9)] + [(.10, zt - .003), (0, zt), (-.10, zt - .003)] + [(-w + .088 - .088 * math.sin(a), zt - .012 - .088 + .088 * math.cos(a)) for a in np.linspace(0, math.pi / 2, 9)]]
    b.loft([[V(x, y, z) for x, z in out(k)] for y, k in ((y0 - .010, .930), (y0 - .008, .968), (y0 - .001, .992), (y0 + .010, 1.0), (y1 - .006, 1.0), (y1 + .006, .992), (y1 + .013, .968), (y1 + .015, .930))], BRASS)
    for y in (y0 + .014, y1 - .010): b.at(1).loft([[V(x, yy, z) for x, z in out(k)] for yy, k in ((y - .0055, 1.0), (y - .0040, 1.0085), (y + .0040, 1.0085), (y + .0055, 1.0))], BRASS, caps=False)
    b.box((2 * w + .006, y1 - y0 + .008, .010), T(0, (y0 + y1) / 2, z0 + .002), BRASS, bevel=.002); b.at(1).rivets((-.255, y1 + .0045, z0 + .002), (.255, y1 + .0045, z0 + .002), FW, 15, GOLD, r=.0045, h=.0030)
    b.at(0); E = FACE(0, y1 + .015, 1.2880); b.lathe([(.050, -.004), (.050, .002), (.0475, .0045), (.0440, .0045), (.0432, .0020)], E, GOLD, segs=36).orient_last(lambda c: (E.inverted() @ c).x * V(-1, 0, 0) + ((E.inverted() @ c).y) * V(0, 0, 1) + V(0, .02, 0)); disc(b, E, .0434, D_EMBLEM, z=.0022, segs=36)
    N = T(0, 1.345, zt - .006); b.lathe([(.040, -.006), (.036, .004), (.033, .010), (.033, .026)], N, BRASS, segs=28); b.lathe([(.034, .024), (.044, .026), (.0455, .031), (.0455, .041), (.040, .046), (.020, .0475), (0, .0475)], N, BRASS, segs=36); b.at(1)
    for k in range(20): a = TAU * k / 20; b.box((.0022, .0050, .0105), N @ RZ(a) @ T(.0456, 0, .036), GOLD)
    for s in (-1, 1): b.loft([[N @ V(s * x, dy, z + dz) for dy, dz in ((-.004, -h), (.004, -h), (.004, h), (-.004, h))] for x, z, h in ((.040, .036, .007), (.058, .037, .009), (.066, .038, .006))], BRASS)
    links(b, smooth([N @ V(.030, -.030, .030), N @ V(.060, -.055, .012), N @ V(.090, -.062, -.004), N @ V(.115, -.055, -.012)], 11), .0014, .0032, .0052, GOLD)
    b.done(sharp=34); lamb(N @ T(0, 0, .0470))
    b = MB('bumper_F'); nose(b); b.done(sharp=34); b = MB('body'); ring_(b); b.done()


def melt(prims, voxel, tris, soft=3):
    """melt simple shapes into one skin and thin it out"""
    from kit import tmp_eval
    bm = bmesh.new()
    for f in prims: f(bm)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('melt'); bm.to_mesh(me); bm.free(); hi = tmp_eval(me, [('REMESH', dict(mode='VOXEL', voxel_size=voxel, use_smooth_shade=True)), ('SMOOTH', dict(factor=.5, iterations=soft))]); n = sum(len(p.vertices) - 2 for p in hi.polygons)
    return tmp_eval(hi, [('DECIMATE', dict(ratio=min(1, tris / n), use_collapse_triangulate=True))]) if tris else hi


def ell(c, s, R=Matrix(), u=18, v=12): return lambda bm: bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=1.0, matrix=T(c) @ R @ Matrix.Diagonal((*s, 1)))


def lamb(M):
    """a brass lamb, lying down, looking ahead: the maker's sign"""
    b = MB('body'); k = 1.0; P = [ell((0, -.012, .024), (.021, .036, .019)), ell((0, .012, .025), (.017, .020, .017)), ell((0, .030, .045), (.0125, .0145, .0125), RX(-.35)), ell((0, .043, .0405), (.0080, .0105, .0075), RX(-.35)), ell((0, .022, .034), (.0120, .0110, .0150), RX(.5)), ell((0, -.050, .022), (.0060, .0085, .0060))]
    for s in (-1, 1): P += [ell((s * .0165, .0265, .0465), (.0095, .0042, .0040), RY(s * .45)), ell((s * .012, .036, .0075), (.0058, .0200, .0055)), ell((s * .0185, -.020, .0080), (.0068, .0200, .0065)), ell((s * .0190, -.028, .0150), (.0080, .0150, .0120))]
    for i in range(46): a = 2.39996 * i; q = 1 - (i + .5) / 46 * 1.25; r = math.sqrt(max(0, 1 - q * q)); P.append(ell((.0205 * r * math.cos(a), -.010 + .0350 * r * math.sin(a), .024 + .0190 * q), (.0056, .0056, .0050), u=8, v=6))   # wool
    P.append(lambda bm: bmesh.ops.create_cone(bm, cap_ends=True, segments=28, radius1=.034, radius2=.031, depth=.006, matrix=T(0, 0, .001)))
    b.at(0); add_mesh(b, melt(P, .0011, 1900, 2), M @ T(0, .002, .001) @ Matrix.Scale(1.12, 4), BRASS); b.done(sharp=70)


def nose(b):
    """one forged bar carries horns and lamps; it comes off in one piece"""
    y1 = D.RAD_Y1 + .004; b.at(0); zb = 1.2290
    b.tube(bent([(-.292, 1.330, zb), (-.292, y1 + .016, zb), (.292, y1 + .016, zb), (.292, 1.330, zb)], .030, 5), 1.0, IRON_, segs=8, squash=(.0055, .0130), up=(0, 0, 1)); b.at(1); [b.bolt((x, y1 + .0215, zb), FW, r=.0085, h=.008) for x in (-.235, -.080, .080, .235)]; b.at(0)
    for s in (-1, 1):
        # iron cup with a leather pad, buckled round the foot of the horn
        H = smooth([(.268, 1.345, 1.290), (.330, 1.346, 1.297), (.392, 1.354, 1.330), (.418, 1.372, 1.392), (.405, 1.396, 1.462), (.372, 1.418, 1.532)], 30); Rr = np.interp(np.linspace(0, 1, 30), [0, .10, .35, .60, .82, .95, 1], [.0355, .0350, .0300, .0220, .0125, .0055, .0012]); hu = STRIP['interior']['horn'][0]; rings = []; u = None; seg = 18
        for i, p in enumerate(H):
            t = Vector(H[min(i + 1, 29)] - H[max(i - 1, 0)]).normalized(); a = u or V(0, 1, 0); u = (a - t * a.dot(t)).normalized(); w = t.cross(u); g = 1 + .030 * math.sin(i * 2.6) * max(0, 1 - i / 13)                                     # rings of age near the root
            rings.append([V(s * 1, 0, 0) * q.x + V(0, q.y, q.z) for q in (Vector(p) + (u * math.cos(TAU * j / seg) * 1.0 + w * math.sin(TAU * j / seg) * .90) * float(Rr[i]) * g for j in range(seg))])
        b.loft(rings, 'interior', uvs=lambda a, c: (.01 + .98 * a / 29, hu[1] + (hu[3] - hu[1]) * abs(2 * c / seg - 1)))
        c0 = V(s * H[0][0], H[0][1], H[0][2]); d = (V(s * H[3][0], H[3][1], H[3][2]) - c0).normalized(); C = T(c0) @ align_z(d)
        b.lathe([(0, -.012), (.046, -.012), (.049, -.004), (.049, .010), (.0455, .012)], C, IRON_, segs=26); b.lathe([(.036, .004), (.0455, .006), (.0480, .016), (.0480, .032), (.0455, .042), (.0385, .046), (.0350, .044)], C, 'interior:leather', segs=26); b.at(1)
        for k in range(11): a = TAU * k / 11; b.lathe([(.0040, 0), (.0030, .0022), (0, .0030)], C @ RZ(a) @ T(.0478, 0, .024) @ Z2X, GOLD, segs=8)
        b.at(0); b.loft([[V(s * x, y + dy, z + dz) for dy, dz in ((-.022, -.005), (.022, -.005), (.022, .005), (-.022, .005))] for x, y, z in ((.292, 1.345, zb), (.300, 1.345, 1.246), (.286, 1.345, 1.262))], IRON_)
        lamp(b, s)


def lamp(b, s):
    """carriage lamp: brass drum, chimney, little red eye at the back, on a curved iron arm"""
    c = V(s * .4000, 1.478, 1.020); M = T(c) @ Z2Y; R = .0800
    arm = smooth([(s * .292, 1.442, 1.224), (s * .345, 1.448, 1.205), (s * .400, 1.450, 1.186), (s * .4000, 1.450, 1.165)], 9); b.tube(arm, .0110, IRON_, segs=9)
    low = smooth([(s * .262, 1.375, .810), (s * .315, 1.390, .792), (s * .372, 1.425, .822), (s * .4000, 1.452, .880), (s * .4000, 1.452, .915)], 14); b.tube(low, .0110, IRON_, segs=9, scale=list(np.linspace(1.15, .9, 14))); b.box((.012, .060, .080), T(s * .264, 1.375, .815), IRON_, bevel=.003); b.at(1); [b.bolt((s * .270, 1.375 + d, .815), (s, 0, 0), r=.0085) for d in (-.018, .018)]; b.at(0)
    b.box((.040, .040, .014), T(c + V(0, -.026, -.098)), IRON_, bevel=.003)
    b.lathe([(0, -.096), (.022, -.094), (.046, -.084), (.062, -.066), (.0690, -.044), (.0700, -.038), (.0735, -.036), (.0735, -.030), (.0700, -.028), (.0700, .038), (.0745, .040), (.0755, .046), (.0745, .052), (.0800, .056), (.0870, .062), (.0880, .070), (.0860, .080), (.0800, .084), (.0760, .080)], M, BRASS, segs=32).orient_last(lambda q: q - V(c.x, min(q.y, c.y + .05), c.z) + V(0, .001, 0) if q.y < c.y + .078 else V(0, 1, 0))
    b.lathe([(.0765, .080), (.072, .064), (.060, .046), (.040, .032), (.018, .024), (.0100, .023)], M, 'lamp_reflector', segs=36).orient_last(FW); b.lathe([(.0480, .0375), (.0300, .0290), (.0100, .0245)], M, 'lamp_head', segs=28).orient_last(FW)
    b.lathe([(.0085, .020), (.0100, .040), (.0085, .052), (0, .057)], M, 'lamp_head', segs=14); g = MB('bumper_F'); g.lathe([(.0775, .079), (.072, .0850), (.055, .0915), (.030, .0955), (0, .0970)], M, 'lamp_glass', segs=36).orient_last(FW); g.done(); INFO['head'].append(c + V(0, .085, 0))
    K = T(c + V(0, -.004, .064)); b.lathe([(.030, -.010), (.030, .016), (.024, .020), (.024, .040), (.033, .044), (.034, .050), (.026, .058), (.014, .068), (.013, .078), (.017, .081), (.010, .088), (0, .089)], K, BRASS, segs=24); b.at(1)
    for k in range(8): b.box((.006, .003, .012), K @ RZ(TAU * k / 8) @ T(.0245, 0, .030) @ RZ(math.pi / 2), 'trim')
    b.lathe([(.0125, .0), (.0125, .006), (.0100, .008), (.0095, .004), (0, .0040)], T(c + V(s * .069, -.004, 0)) @ (Z2X if s > 0 else RZ(math.pi) @ Z2X), GOLD, segs=16); b.lathe([(.0095, .0045), (.0060, .0075), (0, .0085)], T(c + V(s * .069, -.004, 0)) @ (Z2X if s > 0 else RZ(math.pi) @ Z2X), 'lamp_tail', segs=14)
    for a in (.6, 2.2, 3.7, 5.3): b.bolt(M @ V(.0835 * math.cos(a), .0835 * math.sin(a), .0835), FW, r=.0042, h=.003, mat=GOLD, washer=False)
    b.at(0)


def ring_(b):
    """a heavy brass nose ring under the radiator: the tow loop"""
    c = V(0, 1.452, .4980); b.at(0); b.loft([[V(x, y, z) for x, z in ((-w, z1), (w, z1), (w, z0), (-w, z0))] for y, w, z0, z1 in ((1.395, .050, .556, .592), (1.432, .044, .552, .592), (1.470, .022, .556, .584), (1.480, .015, .560, .580))], IRON_)
    b.lathe([(.0165, -.012), (.0205, -.008), (.0205, .008), (.0165, .012), (.0130, .008), (.0130, -.008)], T(0, 1.458, .568) @ Z2X, IRON_, segs=18, closed=True)
    n = 48; b.tube([c + V(.0740 * math.cos(TAU * k / n), .010 * math.sin(TAU * k / n) * .0 - .010 * (1 - math.sin(TAU * k / n)), .0740 * math.sin(TAU * k / n)) for k in range(n)], .0128, BRASS, segs=12, closed=True, up=(0, 1, 0)); b.at(1); b.sphere(.0170, T(c + V(.0740, -.010, 0)), BRASS, u=14, v=9); b.sphere(.0170, T(c + V(-.0740, -.010, 0)), BRASS, u=14, v=9); b.at(0)


# ------------------------------------------------------------------ bonnet, tank, bulkhead
def section(hw, zt, z0, r, n=6):
    """half a bonnet: from the middle of the top to the lower edge, as (x, z, way along the sheet)"""
    P = [(0, zt), (hw * .33, zt - .0010), (hw * .60, zt - .0045)]; cx, cz = hw - r, zt - .010 - r
    P += [(cx + r * math.sin(a), cz + r * math.cos(a)) for a in np.linspace(.12, math.pi / 2, n)] + [(hw, cz - (cz - z0) * f) for f in (.33, .66, .97)] + [(hw + .0015, z0)]; L = [0.0]
    for p, q in zip(P, P[1:]): L.append(L[-1] + math.hypot(q[0] - p[0], q[1] - p[1]))
    return [(x, z, l) for (x, z), l in zip(P, L)]


def bonnet():
    b = MB('bonnet'); y0, y1 = D.BON_Y0, D.BON_Y1; h0, h1, hw = D.HOLE; ys = [y0, y0 + .008, .530, h0, .660, .762, .865, h1, .985, 1.05, 1.12, 1.19, y1 - .008, y1]; rows, uv, full = [], [], []
    for y in ys:
        w, zt = D.bonnet_half(y); S = section(w, zt, D.BON_Z, .074); xs = [s[0] for s in S]; S = S[:1] + [(hw, float(np.interp(hw, xs, [s[1] for s in S])), float(np.interp(hw, xs, [s[2] for s in S])))] + [s for s in S if s[0] > hw + .006]
        full.append(S); rows.append([V(-x, y, z) for x, z, _ in S[::-1]] + [V(x, y, z) for x, z, _ in S[1:]]); uv.append([layout.bonnet(y, -l) for _, _, l in S[::-1]] + [layout.bonnet(y, l) for _, _, l in S[1:]])
    m = len(full[0]) - 1; out = lambda c: V(c.x, 0, c.z - 1.10)
    b.at(0).grid(rows, 'paint', uvs=uv, skip=lambda i, j: ys[i] >= h0 - 1e-6 and ys[i + 1] <= h1 + 1e-6 and m - 1 <= j <= m).orient_last(out)
    for r in (rows[0], rows[-1]): b.tube(r, .0038, 'paint:1', segs=6, caps=False)
    for s in (0, -1): b.tube([r[s] for r in rows], .0046, 'paint:1', segs=6)
    z = lambda y: D.bonnet_half(y)[1]; o = [(-hw, h0), (hw, h0), (hw, h1), (-hw, h1)]                     # turned-up edge of the hole
    E = [V(x, y, z(y) - .001 - .001 * (abs(x) > 0)) for x, y in [(-hw, h0), (0, h0), (hw, h0), (hw, (h0 + h1) / 2), (hw, h1), (0, h1), (-hw, h1), (-hw, (h0 + h1) / 2)]]; b.tube(E, .0046, 'paint:1', segs=6, closed=True)
    # hinge along the middle, rows of rivets, spring catches
    b.at(1)
    for a, e in ((y0 + .010, h0 - .010), (h1 + .010, y1 - .010)): b.tube([(0, a, z(a) + .0010), (0, e, z(e) + .0010)], .0048, STEEL, segs=8)
    for y in (y0 + .018, y1 - .018):
        w, zt = D.bonnet_half(y); S = section(w, zt, D.BON_Z, .074); L = [q[2] for q in S]
        for k in range(1, 12):
            l = L[-1] * (k - .35) / 11.2; x, zz = float(np.interp(l, L, [q[0] for q in S])), float(np.interp(l, L, [q[1] for q in S])); x2, z2 = float(np.interp(l + .004, L, [q[0] for q in S])), float(np.interp(l + .004, L, [q[1] for q in S]))
            for s in (-1, 1): b.rivet((s * x, y, zz), (s * -(z2 - zz), 0, x2 - x), 'paint:1', r=.0062, h=.0040)
    for s in (-1, 1):
        for k in range(17): y = y0 + .050 + k * (y1 - y0 - .100) / 16; b.rivet((s * (D.bonnet_half(y)[0] + .0005), y, D.BON_Z + .012), (s, 0, 0), 'paint:1', r=.0050, h=.0034)
        for y in (.560, 1.180): w = D.bonnet_half(y)[0]; b.box((.006, .026, .034), T(s * (w + .004), y, D.BON_Z + .004), BRASS, bevel=.002); b.tube([(s * (w + .007), y, D.BON_Z + .012), (s * (w + .018), y, D.BON_Z - .006), (s * (w + .008), y, D.BON_Z - .030)], .0035, STEEL, segs=6); b.sphere(.0065, T(s * (w + .008), y, D.BON_Z - .032), GOLD, u=8, v=6)
    b.done(sharp=48)
    b = MB('body')                                                            # sill the bonnet rests on
    for s in (-1, 1): b.tube([(s * .196, D.BON_Y0 - .02, D.BON_Z - .010), (s * .224, D.RAD_Y0 + .01, D.BON_Z - .010)], .0070, IRON_, segs=7)
    b.done()


def tank_and_bulkhead():
    b = MB('body'); y0, y1 = D.TANK_Y0, D.TANK_Y1; S = section(.214, 1.338, 1.040, .080, 8); b.at(0)
    ys = [(y0, .965), (y0 + .006, .992), (y0 + .014, 1.0), (y0 + .100, 1.0), (y1 - .100, 1.0), (y1 - .014, 1.0), (y1 - .006, .992), (y1, .965)]; at = lambda x, z, k: (x * k, 1.040 + (z - 1.040) * (1 - (1 - k) * .75))
    rows = [[V(-at(x, z, k)[0], y, at(x, z, k)[1]) for x, z, _ in S[::-1]] + [V(at(x, z, k)[0], y, at(x, z, k)[1]) for x, z, _ in S[1:]] for y, k in ys]; uv = [[layout.tank(y, -l) for _, _, l in S[::-1]] + [layout.tank(y, l) for _, _, l in S[1:]] for y, _ in ys]; b.grid(rows, 'paint', uvs=uv).orient_last(lambda c: V(c.x, 0, c.z - 1.1))
    for r, d in ((rows[0], BW), (rows[-1], FW)): b.loft([r, [p * .5 + V(0, r[0].y * .5 + d.y * .006, 1.16 * .5) for p in r]], 'paint:1').orient_last(d)
    b.box((.400, y1 - y0, .010), T(0, (y0 + y1) / 2, 1.038), 'paint:1')
    for y in (y0 + .020, y1 - .020):                                          # iron bands with a tightening screw
        b.loft([[V(x * (1 + e), y + d, 1.10 + (z - 1.10) * (1 + e)) for x, z in [(p.x, p.z) for p in rows[3]]] for d, e in ((-.0085, .001), (-.0075, .012), (.0075, .012), (.0085, .001))], STEEL, caps=False).orient_last(lambda c: V(c.x, 0, c.z - 1.1))
    N = T(0, .240, 1.334); b.lathe([(.060, -.004), (.056, .006), (.050, .010), (.050, .022)], N, BRASS, segs=32); b.lathe([(.052, .020), (.0640, .022), (.0660, .028), (.0660, .040), (.0610, .046), (.030, .049), (.026, .054), (.012, .057), (0, .057)], N, BRASS, segs=40); b.at(1)
    for k in range(30): b.box((.0024, .0055, .0120), N @ RZ(TAU * k / 30) @ T(.0662, 0, .034), GOLD)
    links(b, smooth([N @ V(.045, .045, .030), N @ V(.085, .055, .008), N @ V(.112, .050, .000), N @ V(.150, .040, -.012)], 13), .0015, .0034, .0056, GOLD); b.done(sharp=34)
    # bulkhead: rolled edge, upright, rounded on top; behind it the driver
    b = MB('body'); yb = .064; H = [(.120, .940), (.262, .985), (.262, 1.10), (.262, 1.360), (.258, 1.430), (.240, 1.482), (.200, 1.513), (.120, 1.530), (0, 1.535)]; o = H + [(-x, z) for x, z in H[-2::-1]]
    b.at(0).loft([[V(x * k, y, 1.18 + (z - 1.18) * k) for x, z in o] for y, k in ((yb + .008, .985), (yb + .008, 1), (yb - .001, 1), (yb - .001, .985))], 'paint:1'); b.tube([(x, yb + .003, z) for x, z in smooth([(x, z, 0) for x, z in o], 44)[:, :2]], .0080, 'paint:1', segs=8); b.at(1)
    for x, z in ((.235, 1.02), (.235, 1.11), (.235, 1.20), (.235, 1.29), (.150, .972)):
        for s in (-1, 1): b.rivet((s * x, yb - .001, z), BW, 'paint:1', r=.0070, h=.0045)
    b.box((.140, .003, .070), T(-.115, yb - .0025, 1.215), GOLD, bevel=.001); picture(b, BACK(-.115, yb - .0042, 1.215), .134, .067, D_MAKER, 'dash'); [b.lathe([(.0036, 0), (.0030, .0016), (0, .0020)], T(-.115 + x, yb - .004, 1.215 + z) @ align_z(BW), GOLD, segs=8) for x in (-.063, .063) for z in (-.029, .029)]
    b.done()


# ------------------------------------------------------------------ mudguards
def guard_pt(a, x, dr=0.0): r = D.GUARD_R + dr; return V(x, D.YR + r * math.cos(a), D.RR + r * math.sin(a))


def mudguard(s):
    b = MB('body'); a0, a1, x0, x1 = D.GUARD_A0, D.GUARD_A1, D.GUARD_X0, D.GUARD_X1; na = 36; A = np.linspace(a0, a1, na + 1); U = [0, .03, .075, .10, .125, .17, .33, .5, .67, .83, .875, .90, .925, .97, 1.0]
    dr = lambda u: .013 * (1 - (2 * u - 1) ** 2) + .0055 * (math.exp(-((u - .10) / .020) ** 2) + math.exp(-((u - .90) / .020) ** 2))
    P = [[guard_pt(a, s * (x0 + (x1 - x0) * u), dr(u)) for u in U] for a in A]; uv = [[layout.guard(s, D.GUARD_R * (a - a0), s * (x0 + (x1 - x0) * u)) for u in U] for a in A]; c0 = V(0, D.YR, D.RR)
    b.at(0).grid(P, 'paint', uvs=uv).orient_last(lambda c: V(0, c.y, c.z) - c0)
    b.tube([guard_pt(a, s * x1, 0) for a in A], .0085, 'paint:1', segs=6); b.tube([guard_pt(a, s * x0, 0) for a in A], .0085, 'paint:1', segs=6)
    for a in (a0, a1): b.tube([guard_pt(a, s * (x0 + (x1 - x0) * u), dr(u)) for u in U], .0065, 'paint:1', segs=7)
    # the inner side is closed as far down as the axle bracket, with a pressed ring
    rr = [D.GUARD_R, .745, .720, .700, .680, .620, .560]; dx = [0, 0, -.007, -.009, 0, 0, 0]; G = [[V(s * (x0 + d), D.YR + r * math.cos(a), D.RR + r * math.sin(a)) for r, d in zip(rr, dx)] for a in A[2:-2]]; b.grid(G, 'paint:1').orient_last(V(-s, 0, 0)); b.tube([r[-1] for r in G], .0060, 'paint:1', segs=7); b.at(1)
    for a in A[3:-2:2]: b.rivet(V(s * x0, D.YR + .764 * math.cos(a), D.RR + .764 * math.sin(a)), V(-s, 0, 0), 'paint:1', r=.0062, h=.0040)
    b.at(0)
    for a in (rad(52), rad(128)):                                             # struts down to the axle
        p = V(s * (x0 - .012), D.YR + .700 * math.cos(a), D.RR + .700 * math.sin(a)); q = V(s * .452, D.YR + .085 * math.cos(a), D.RR + .088 * math.sin(a)); e = V(s * (x0 - .012), D.YR + .54 * math.cos(a), D.RR + .54 * math.sin(a)); d = V(0, -math.sin(a), math.cos(a)); b.loft([[v + d * w + V(t, 0, 0) for w, t in ((-.018, -.0035), (.018, -.0035), (.018, .0035), (-.018, .0035))] for v in (p, e, q)], FR); b.at(1).bolt(p + V(-s * .004, 0, 0), (-s, 0, 0), r=.009); b.bolt(e.lerp(p, .35) + V(-s * .004, 0, 0), (-s, 0, 0), r=.009); b.at(0)
    # a rail to hold on to, along the outer edge
    xr = s * (x1 - .012); R = [guard_pt(rad(32), xr, .010), guard_pt(rad(35), xr, .060)] + [guard_pt(rad(q), xr, .074) for q in np.linspace(39, 112, 22)] + [guard_pt(rad(116), xr, .060), guard_pt(rad(119), xr, .010)]; b.tube(R, .0098, 'metal_bright:steel', segs=8)
    for q in (56, 76, 96): b.tube([guard_pt(rad(q), xr, .004), guard_pt(rad(q), xr, .070)], .0070, 'metal_bright:steel', segs=8)
    b.at(1); [b.lathe([(.017, -.002), (.017, .004), (.009, .007)], T(guard_pt(rad(q), xr, .006)) @ align_z(V(0, math.cos(rad(q)), math.sin(rad(q)))), IRON_, segs=12) for q in (32, 56, 76, 96, 119)]; b.at(0); lantern(b, s); b.done(sharp=34)


def lantern(b, s):
    """small red barn lantern: upper half brake light, lower half tail light"""
    a = rad(136); f = guard_pt(a, s * .800, .010); c = V(s * .800, f.y - .062, f.z + .040); b.at(0); b.tube([f, f + V(0, -.030, .008), c + V(0, 0, -.016)], .0085, IRON_, segs=8); b.box((.050, .034, .008), T(f) @ RX(a - math.pi / 2), IRON_, bevel=.002); M = T(c)
    b.lathe([(0, -.020), (.036, -.020), (.038, -.014), (.038, -.004), (.031, .002), (.027, .004)], M, BRASS, segs=24); b.lathe([(.026, .003), (.0345, .012), (.0372, .028), (.0375, .040)], M, 'lamp_tail', segs=24); b.lathe([(.0375, .040), (.0368, .054), (.0335, .070), (.026, .078)], M, 'lamp_brake', segs=24)
    b.lathe([(.026, .077), (.033, .079), (.034, .085), (.024, .096), (.013, .101), (.013, .108), (.018, .110), (.010, .117), (0, .118)], M, BRASS, segs=24); b.at(1)
    for k in range(4): q = TAU * k / 4 + .785; e = V(math.cos(q), math.sin(q), 0); b.tube([c + e * .036 + V(0, 0, -.004), c + e * .0415 + V(0, 0, .040), c + e * .033 + V(0, 0, .082)], .0022, GOLD, segs=5)
    b.tube([c + V(.034 * math.cos(t), 0, .100 + .040 * math.sin(t)) for t in np.linspace(0, math.pi, 11)], .0022, STEEL, segs=5); b.at(0); INFO['brake'].append(c + V(0, -.038, .040))


# ------------------------------------------------------------------ hoop, lamps, everything behind the seats
def hoop():
    b = MB('body'); X, Y, Z, R = D.HOOP_X, D.HOOP_Y, D.HOOP_Z - D.HOOP_R, D.HOOP_R; b.at(0); b.tube(bent([(-X, Y, .765), (-X, Y, Z), (X, Y, Z), (X, Y, .765)], .125, 8), R, FR, segs=12)
    b.tube(bent([(-.300, -1.580, .905), (-.300, -1.480, 1.300), (-X + .060, Y - .035, 1.660), (X - .060, Y - .035, 1.660), (.300, -1.480, 1.300), (.300, -1.580, .905)], .070, 6), R * .86, FR, segs=12)           # the second pipe leans on the first
    for s in (-1, 1):
        b.lathe([(R + .001, -.040), (R + .0075, -.038), (R + .0075, .038), (R + .001, .040)], T(s * X, Y, 1.660), FR, segs=18); b.box((.080, .030, .030), T(s * (X - .035), Y - .020, 1.660), FR, bevel=.006)          # clamps
        b.box((.078, .110, .012), T(s * X, Y, .772), IRON_, bevel=.003); b.box((.060, .100, .070), T(s * X, Y + .020, .735), IRON_, bevel=.006); b.lathe([(R + .010, 0), (R + .006, .012), (R + .001, .018)], T(s * X, Y, .777), FR, segs=16); b.at(1); [b.bolt((s * X + i * .028, Y + j * .040, .778), UP, r=.0085) for i in (-1, 1) for j in (-1, 1)]; b.at(0)
        b.lathe([(R + .0006, -.012), (R + .0040, -.010), (R + .0040, .010), (R + .0006, .012)], T(s * X, Y, 1.930), 'metal_bright:galv', segs=16); b.lathe([(R + .0006, -.012), (R + .0040, -.010), (R + .0040, .010), (R + .0006, .012)], T(s * X, Y, 1.180), 'metal_bright:galv', segs=16)
    # what is left of the gate: a hinge eye and a latch nobody sawed off
    b.at(1).lathe([(.016, -.016), (.026, -.014), (.026, .014), (.016, .016), (.013, .012), (.013, -.012)], T(X + .042, Y, 1.420), IRON_, segs=16, closed=True); b.box((.030, .018, .020), T(X + .022, Y, 1.420), IRON_, bevel=.003); b.box((.010, .040, .050), T(-X - .020, Y, 1.36), IRON_, bevel=.002)
    b.done()
    # padded top bar would be a kindness; there is a bit of sacking tied round it instead
    b = MB('wing'); body.ORIGIN['wing'] = V(0, Y, 1.985); yb = Y + .040; zb = 1.898; b.at(0); b.tube([(-X - .020, yb, zb), (X + .020, yb, zb)], .0125, IRON_, segs=10)
    for s in (-1, 1): b.box((.030, .056, .034), T(s * X, Y + .020, zb), IRON_, bevel=.004); b.at(1).bolt((s * X, yb + .014, zb), FW, r=.009); b.at(0)
    for x in (-.330, -.110, .110, .330):
        c = V(x, Y + .070, 1.985); M = T(c) @ Z2Y; R = .0790
        b.box((.020, .026, .030), T(x, yb, zb + .012), IRON_, bevel=.003); b.lathe([(0, -.070), (.022, -.068), (.046, -.056), (.064, -.036), (.0720, -.012), (.0735, 0), (R, .004), (R + .002, .012), (R, .022), (.0745, .026), (.0715, .022)], M, 'metal_bright:chrome' if abs(x) < .2 else BRASS, segs=30).orient_last(lambda q, c=c: q - c + V(0, .010, 0))
        b.lathe([(.0720, .021), (.066, .006), (.052, -.014), (.032, -.030), (.0100, -.038)], M, 'lamp_reflector', segs=32).orient_last(FW); b.lathe([(.0420, -.0200), (.0260, -.0310), (.0100, -.0360)], M, 'lamp_drive', segs=24).orient_last(FW); b.lathe([(.0070, -.040), (.0082, -.022), (.0070, -.012), (0, -.008)], M, 'lamp_drive', segs=12)
        g = MB('wing'); g.lathe([(.0730, .0215), (.066, .0270), (.044, .0330), (.020, .0360), (0, .0368)], M, 'lamp_glass', segs=32).orient_last(FW); g.done(); INFO['drive'].append(c + V(0, .030, 0)); b.at(1); b.tube(smooth([(x, Y + .005, 1.985), (x, Y - .012, 1.965), (x, Y + .010, 1.920), (x + .02, yb - .012, zb)], 9), .0035, 'trim', segs=5); b.at(0)
    b.done()


def behind():
    b = MB('body'); b.at(0)
    # tool box across the tail
    c = V(-.080, -1.490, .955); b.box((.460, .230, .170), T(c), 'paint:1', bevel=.004); b.box((.476, .246, .028), T(c + V(0, 0, .094)), 'paint:1', bevel=.005); b.at(1)
    for x in (-.215, .215): b.box((.022, .236, .176), T(c + V(x, 0, 0)), IRON_, bevel=.002)
    for x in (-.100, .100): b.box((.024, .004, .050), T(c + V(x, -.124, .070)), BRASS, bevel=.001)
    b.at(0); picture(b, BACK(c.x, c.y - .1185, c.z - .022), .400, .0780, P_MIND, 'plate'); b.box((.412, .004, .090), T(c.x, c.y - .1160, c.z - .022), IRON_, bevel=.001)
    for x in (-.24, .08): b.box((.030, .300, .012), T(x, -1.480, .864), FR); b.box((.030, .012, .180), T(x, -1.360, .780), FR); b.box((.030, .150, .012), T(x, -1.300, .700), FR)
    # milk churn full of petrol
    M = T(.336, -.955, .800); b.box((.200, .200, .010), T(.336, -.955, .795), FR, bevel=.002); b.box((.030, .012, .110), T(.336, -.955 + .02, .735), FR); r = .0960
    b.lathe([(0, 0), (r - .004, 0), (r, .004), (r, .018), (r - .004, .022), (r - .004, .250), (r, .254), (r, .262), (r - .006, .268), (.074, .312), (.060, .326), (.056, .334), (.056, .352), (.061, .355), (.061, .361), (.056, .364)], M, 'metal_bright:galv', segs=36); b.lathe([(.050, .358), (.066, .362), (.072, .370), (.071, .377), (.050, .386), (.020, .390), (0, .390)], M, 'metal_bright:galv', segs=32); b.at(1)
    b.tube([M @ V(.022 * math.cos(t), 0, .389 + .026 * math.sin(t)) for t in np.linspace(0, math.pi, 9)], .0045, 'metal_bright:galv', segs=6)
    for a in (.5, .5 + math.pi): Q = M @ RZ(a); b.tube([Q @ V(x, 0, z) for x, z in ((.066, .316), (.094, .322), (.106, .304), (.102, .276), (.090, .268))], .0062, 'metal_bright:galv', segs=7)
    b.at(0); [b.lathe([(r - .003, z - .012), (r + .0015, z - .011), (r + .0015, z + .011), (r - .003, z + .012)], M, 'interior:leather', segs=36) for z in (.090, .200)]; b.at(1); [b.box((.004, .030, .032), M @ RZ(-2.2) @ T(r + .003, 0, z), GOLD, bevel=.001) for z in (.090, .200)]
    W = M @ RZ(-math.pi / 2 + .55); mm = 9; rows = [[W @ V((r + .0006) * math.cos(t), (r + .0006) * math.sin(t), .146 + z) for t in np.linspace(-.55, .55, mm)] for z in (-.036, .036)]; b.at(0); e = D_PETROL; b.grid(rows, 'dash', uvs=[[(e[0] + (e[2] - e[0]) * k / (mm - 1), v) for k in range(mm)] for v in (e[1], e[3])]).orient_last(lambda q: q - V(.336, -.955, q.z))
    # the name, big and plain, for somebody who is just learning to read
    zp = 1.330; yp = -1.512; b.box((.700, .008, .246), T(0, yp, zp), 'paint:2', bevel=.002); picture(b, BACK(0, yp - .0046, zp), .688, .234, P_NAME, 'plate'); b.at(1)
    for s in (-1, 1): b.box((.022, .006, .330), T(s * .250, yp + .010, zp + .020), IRON_); [b.bolt((s * .322, yp - .0045, zp + z), BW, r=.0070, h=.005, mat='metal_bright:gun') for z in (-.098, .098)]; b.at(0).tube([(s * .250, yp + .010, 1.440), (s * .270, -1.440, 1.446), (s * .318, -1.352, 1.440)], .0070, IRON_, segs=7); b.tube([(s * .250, yp + .010, 1.215), (s * .285, -1.500, 1.215)], .0070, IRON_, segs=7); b.at(1)
    b.done()


def mirror():
    """one small round mirror on a stalk, on the right"""
    b = MB('mirror_R'); f = V(.262, .068, 1.300); c = V(.565, .110, 1.600); body.ORIGIN['mirror_R'] = f; b.at(0); b.tube(smooth([f, f + V(.060, .004, .020), V(.440, .100, 1.440), c + V(-.020, .016, -.060), c + V(0, .018, -.012)], 18), .0060, STEEL, segs=8); b.box((.020, .034, .046), T(f), IRON_, bevel=.003); M = T(c) @ align_z(V(0, -1, .04)); R = .066
    b.lathe([(0, -.030), (.020, -.029), (.046, -.020), (.062, -.006), (R, .002), (R + .002, .006), (R, .010), (R - .004, .010), (R - .005, .007)], M, BRASS, segs=36); b.lathe([(R - .0045, .0072), (R * .6, .0086), (0, .0095)], M, 'mirror', segs=32).orient_last(BW); b.sphere(.0130, T(c + V(0, .020, -.010)), BRASS, u=12, v=8); b.done()


def build(): radiator(); bonnet(); tank_and_bulkhead(); mudguard(1); mudguard(-1); hoop(); behind(); mirror()
