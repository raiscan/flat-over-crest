"""Everything heavy underneath: riveted channel iron, front axle on its pivot, cast gearbox and rear axle, steps, towbar, chain."""
from builder import *
import design as D
from common import sstep

IRON_, FR, STEEL = 'metal_dark', 'paint:2', 'metal_bright:steel'


def rrect(hw, z0, z1, r, y, n=3):
    """rounded rectangle across the car at y, as a ring of points"""
    return [Vector((x, y, (z0 + z1) / 2 + z)) for x, z in rounded(2 * hw, z1 - z0, min(r, hw * .98, (z1 - z0) * .49), n)]


def rails(b):
    X, z0, z1 = D.RAIL_X, D.RAIL_Z0, D.RAIL_Z1; t, fl = .008, .050
    for sx in (-1, 1):
        def sec(y, k=1.0): zm = z1 - (z1 - z0) * k; return [Vector((sx * x, y, z)) for x, z in ((X, z1), (X, zm), (X - fl, zm), (X - fl, zm + t), (X - t, zm + t), (X - t, z1 - t), (X - fl, z1 - t), (X - fl, z1))]
        b.at(0).loft([sec(1.425, .72), sec(1.330), sec(.30), sec(-.240, .92)], FR)
        # rivets along both edges, doubled where a cross member is held
        b.at(1)
        for zz, n in ((z1 - .016, 26), (z0 + .016, 26)): b.rivets((sx * X, 1.30, zz), (sx * X, -.20, zz), (sx, 0, 0), n - 4, FR, r=.0068, h=.0044)
        for y in (1.375, 1.050, .330, -.130):
            for dy in (-.022, .022): b.rivets((sx * X, y + dy, z1 - .040), (sx * X, y + dy, z0 + .040), (sx, 0, 0), 2, FR, r=.0080, h=.0052)
        b.at(1)
        for y, w in ((1.050, .150), (.330, .130), (-.130, .110)): b.box((.007, w, .118), T(sx * (X + .0035), y, (z0 + z1) / 2), FR, bevel=.002)       # fish plates
        for y in (1.050, .330, -.130):
            for dy in (-.050, .050): b.bolt((sx * (X + .007), y + dy * .9, z1 - .024), (sx, 0, 0), r=.0085, h=.007); b.bolt((sx * (X + .007), y + dy * .9, z0 + .024), (sx, 0, 0), r=.0085, h=.007, turn=.9)
    b.at(0)
    for y, z, h in ((1.395, .610, .100), (1.050, .588, .066), (.330, .606, .100)):                       # cross members
        for d in (-1, 1): b.box((2 * X - .016, .007, h), T(0, y + d * .026, z), FR)
        b.box((2 * X - .016, .052, .007), T(0, y, z + h / 2), FR)


def front_axle(b):
    """straight forged beam that swings about a pin, a cross spring over it, a wishbone back to the gearbox"""
    zc, y = D.RF, D.YF; b.at(0)
    sec = lambda x, h, w: [V(x, y + dy, zc + dz) for dy, dz in ((-w, h), (w, h), (w, h - .012), (.007, h - .016), (.007, -h + .016), (w, -h + .012), (w, -h), (-w, -h), (-w, -h + .012), (-.007, -h + .016), (-.007, h - .016), (-w, h - .012))]
    b.loft([sec(x, h, .024) for x, h in ((-.560, .026), (-.42, .030), (-.12, .040), (0, .044), (.12, .040), (.42, .030), (.560, .026))], FR)
    for sx in (-1, 1):
        b.cyl(.036, .036, .110, T(sx * .592, y, zc), FR, segs=18); b.lathe([(0, .058), (.030, .058), (.036, .052)], T(sx * .592, y, zc), IRON_, segs=16); b.sphere(.012, T(sx * .592, y, zc + .064), 'metal_bright:gold', u=8, v=5)
    b.cyl(.046, .046, .120, T(0, y, zc) @ Z2Y, IRON_, segs=20); b.cyl(.022, .022, .150, T(0, y, zc) @ Z2Y, STEEL, segs=16)                    # the pin and its bearing
    for d in (-1, 1):
        b.loft([[V(x, y + d * .062 + dy, z) for dy in (-.008, .008) for x in ((-w, w) if dy < 0 else (w, -w))] for w, z in ((.050, zc - .040), (.056, zc), (.090, .556))], IRON_); b.at(1).bolt((0, y + d * .072, zc), (0, d, 0), r=.017, h=.013); b.at(0)
    # cross spring: five leaves under a clamp, shackled near the ends of the beam
    for k in range(5):
        L = .435 - .075 * k; z = lambda x, k=k: .548 - .0115 * k - .062 * (abs(x) / .435) ** 1.7; xs = np.linspace(-L, L, 13 if k < 2 else 9)
        b.loft([[V(x, y + dy, z(x) + dz) for dy, dz in ((-.026, .0045), (.026, .0045), (.026, -.0045), (-.026, -.0045))] for x in xs], IRON_)
        if k == 0:
            for sx in (-1, 1): b.cyl(.013, .013, .062, T(sx * .437, y, .487) @ Z2Y, IRON_, segs=12); b.box((.010, .070, .060), T(sx * .440, y, .464), IRON_, bevel=.003)
    b.box((.110, .066, .012), T(0, y, .494), IRON_, bevel=.003); b.at(1)
    for sx in (-1, 1):
        for d in (-1, 1): b.tube([(sx * .042, y + d * .034, .490), (sx * .042, y + d * .034, .566)], .0062, STEEL, segs=7); b.bolt((sx * .042, y + d * .034, .487), (0, 0, -1), r=.010, h=.010)
        b.box((.012, .060, .075), T(sx * .215, y, .512 - .008), IRON_, bevel=.002)                          # clips round the leaves
    b.at(0)
    for sx in (-1, 1): b.tube([(sx * .500, y - .020, zc - .020), (sx * .10, .50, .405), (sx * .030, .42, .402)], .0150, FR, segs=10); b.box((.050, .050, .050), T(sx * .500, y - .012, zc - .020), IRON_, bevel=.006)
    b.sphere(.036, T(0, .40, .404), IRON_, u=14, v=9); b.box((.090, .070, .070), T(0, .365, .425), IRON_, bevel=.010)
    # track rod behind the beam, drop arm and drag link of the steering
    b.tube([(-.575, y - .110, zc + .012), (.575, y - .110, zc + .012)], .0110, STEEL, segs=9)
    for sx in (-1, 1): b.sphere(.0185, T(sx * .575, y - .110, zc + .012), IRON_, u=10, v=7)
    arm = V(.292, .165, .600); b.cyl(.026, .026, .080, T(.268, .170, .720) @ Z2X, IRON_, segs=14); b.loft([[V(.300 + dx, .170 + s * w + (z - .72) * .04, z) for dx, s in ((-.007, -1), (.007, -1), (.007, 1), (-.007, 1))] for w, z in ((.024, .735), (.019, .66), (.015, .595))], IRON_)
    b.tube([arm + V(.022, 0, 0), (.326, .60, .548), (.392, .835, .500), (.505, y - .120, .470)], .0095, STEEL, segs=9); b.sphere(.0175, T(arm + V(.022, 0, 0)), IRON_, u=10, v=7); b.sphere(.0175, T(.505, y - .120, .470), IRON_, u=10, v=7); b.box((.030, .130, .022), T(.535, y - .062, .455), IRON_, bevel=.004)


def gearbox(b):
    """old iron: a bell behind the engine, a long box with ribs, a great round case across, two trumpets"""
    b.at(0); zc = .700
    b.lathe([(0, .150), (.205, .150), (.232, .142), (.236, .118), (.232, .100), (.214, .092), (.185, .030), (.150, -.060), (.142, -.075), (0, -.075)], T(0, .285, zc) @ Z2Y, IRON_, segs=40)
    b.at(1)
    for k in range(16): a = TAU * (k + .5) / 16; p = V(.222 * math.cos(a), .383, zc + .222 * math.sin(a)); b.bolt(p, (0, -1, 0), r=.0090, h=.008, turn=a)
    b.at(0); S = [(.215, .118, .575, .840, .050), (.150, .128, .560, .850, .040), (-.020, .128, .552, .846, .036), (-.200, .122, .545, .836, .036), (-.420, .128, .535, .850, .040), (-.620, .150, .505, .880, .055), (-.800, .172, .480, .905, .070)]
    b.loft([rrect(w, z0, z1, r, y) for y, w, z0, z1, r in S], IRON_)
    for y in (.060, -.110, -.290, -.500):                                    # ribs and casting seam
        w, z0, z1 = [float(np.interp(-y, [-s[0] for s in S], [s[i] for s in S])) for i in (1, 2, 3)]; b.loft([rrect(w + e, z0 - e, z1 + e * .4, .045, y + d) for d, e in ((.009, .002), (.006, .016), (-.006, .016), (-.009, .002))], IRON_)
    for sx in (-1, 1): b.loft([[V(sx * (float(np.interp(-y, [-s[0] for s in S], [s[1] for s in S])) + e), y, .700 + z) for e, z in ((-.004, .0045), (.0055, .0028), (.0055, -.0028), (-.004, -.0045))] for y in (.19, .10, 0, -.20, -.42, -.62, -.78)], IRON_)
    # lid of the box: a plate with a ring of bolts, the filler, the breather
    b.box((.190, .300, .016), T(0, -.205, .850) @ RX(-.02), IRON_, bevel=.004); b.at(1)
    for x in (-.080, .080):
        for y in (-.075, -.160, -.250, -.335): b.bolt((x, y, .857), (0, 0, 1), r=.0080, h=.0075, turn=y * 9)
    b.at(0).lathe([(.026, 0), (.026, .030), (.031, .032), (.031, .046), (.024, .052), (0, .053)], T(-.062, -.420, .846), 'metal_bright:brass', segs=20)
    # round case across, trumpets, flanges
    prof = [(0, -.578), (.050, -.578), (.050, -.500), (.082, -.500), (.112, -.496), (.112, -.478), (.076, -.470), (.080, -.400), (.098, -.290), (.150, -.225), (.206, -.205), (.232, -.198), (.236, -.182), (.226, -.172), (.226, .172), (.236, .182), (.232, .198), (.206, .205), (.150, .225), (.098, .290), (.080, .400), (.076, .470), (.112, .478), (.112, .496), (.082, .500), (.050, .500), (.050, .578), (0, .578)]
    b.lathe(prof, T(0, D.YR, D.RR) @ Z2X, IRON_, segs=40)
    for x in (-.085, .085): b.lathe([(.224, -.010), (.236, -.007), (.236, .007), (.224, .010)], T(x, D.YR, D.RR) @ Z2X, IRON_, segs=40)
    for sx in (-1, 1):
        for k in range(6): a = TAU * k / 6 + .52; R = T(0, D.YR, D.RR) @ RX(a); b.at(1).loft([[R @ V(sx * x, d, z) for d in (-.006, .006) for z in ((z0, z1) if d < 0 else (z1, z0))] for x, z0, z1 in ((.200, .10, .205), (.260, .08, .132), (.400, .06, .086))], IRON_)
        for k in range(12): a = TAU * k / 12; b.bolt((sx * .198, D.YR + .219 * math.cos(a), D.RR + .219 * math.sin(a)), (sx, 0, 0), r=.0085, h=.0075, turn=a)
        for k in range(8): a = TAU * k / 8 + .2; b.bolt((sx * .478, D.YR + .096 * math.cos(a), D.RR + .096 * math.sin(a)), (-sx, 0, 0), r=.0072, h=.0065, turn=a)
    b.bolt((0, D.YR - .02, D.RR - .228), (0, -.1, -1), r=.020, h=.017); b.bolt((0, -.30, .543), (0, 0, -1), r=.017, h=.015); b.bolt((.060, D.YR - .232, D.RR + .02), (0, -1, 0), r=.014, h=.010, mat='metal_bright:gold')       # drain plugs, a brass level plug
    b.at(0).box((.120, .010, .076), T(-.02, D.YR - .2395, D.RR + .070), IRON_, bevel=.004)                    # casting plate
    b.at(1); add_mesh(b, letters('LAMBKIN', .036, .004, .0006, res=2), T(-.02, D.YR - .2440, D.RR + .078) @ basis(V(1, 0, 0), V(0, 0, 1), V(0, -1, 0), (0, 0, 0)), IRON_); add_mesh(b, letters('No 7', .022, .004, .0005, res=2), T(-.02, D.YR - .2440, D.RR + .050) @ basis(V(1, 0, 0), V(0, 0, 1), V(0, -1, 0), (0, 0, 0)), IRON_)


def sprocket(b, c, r, teeth, sx, mat=IRON_):
    out = []
    for k in range(teeth * 4): out.append(((r + (.0060 if k % 4 in (1, 2) else -.0035)) * math.cos(TAU * k / teeth / 4), (r + (.0060 if k % 4 in (1, 2) else -.0035)) * math.sin(TAU * k / teeth / 4)))
    M = T(c) @ (Z2X if sx > 0 else RZ(math.pi) @ Z2X); b.prism(out, M, -.0035, .0035, mat); b.lathe([(0, .020), (r * .24, .020), (r * .28, .016), (r * .28, -.008), (0, -.008)], M, mat, segs=16)
    if r > .06:
        for k in range(5): a = TAU * k / 5; b.lathe([(r * .17, .0040), (r * .15, .0047), (0, .0047)], M @ T(r * .58 * math.cos(a), r * .58 * math.sin(a), 0), 'trim', segs=12)
    return M


def chain(b, c0, r0, c1, r1, sx, pitch=.0254):
    """roller chain round two wheels in the plane y-z: outer and inner links in turn"""
    c0, c1 = Vector(c0), Vector(c1); d = c1 - c0; L = math.hypot(d.y, d.z); base = math.atan2(d.z, d.y); al = math.acos((r0 - r1) / L); P = []
    at = lambda c, r, a: V(c.x, c.y + r * math.cos(a), c.z + r * math.sin(a))
    for k in range(17): P.append(at(c0, r0, base + al + (TAU - 2 * al) * k / 16))
    for k in range(17): P.append(at(c1, r1, base - al + 2 * al * k / 16))
    P.append(P[0]); S = [0]
    for p, q in zip(P, P[1:]): S.append(S[-1] + (q - p).length)
    n = int(round(S[-1] / pitch / 2)) * 2; A = np.array(P); pts = [Vector([float(np.interp(S[-1] * k / n, S, A[:, i])) for i in range(3)]) for k in range(n)]
    for k in range(n):
        p, q = pts[k], pts[(k + 1) % n]; t = (q - p).normalized(); up = V(1, 0, 0).cross(t); m = (p + q) / 2; w = .0088 if k % 2 else .0062
        for s in (-1, 1): b.box((.0016, (q - p).length + .010, .0135), basis(V(1, 0, 0), t, up, m + V(s * w, 0, 0)), IRON_)
        b.cyl(.0048, .0048, .0195, T(p) @ Z2X, STEEL, segs=6)


def drive(b):
    """on the left side a chain drives the oil pump of the back axle; on the right the flat belt pulley every farm needs"""
    b.at(1); sx = -1; a, c = V(-.176, -.300, .690), V(-.262, -.760, .640); c.x = a.x = -.215
    b.cyl(.020, .020, .110, T(-.165, a.y, a.z) @ Z2X, STEEL, segs=12); b.cyl(.020, .020, .090, T(-.180, c.y, c.z) @ Z2X, STEEL, segs=12); sprocket(b, a, .062, 15, sx); sprocket(b, c, .102, 25, sx); chain(b, a, .063, c, .103, sx)
    b.box((.050, .080, .060), T(-.140, a.y, a.z), IRON_, bevel=.010); b.at(0)
    M = T(.128, -.020, .690) @ Z2X; b.lathe([(0, .014), (.050, .014), (.052, .060), (.030, .066), (.030, .072), (0, .072)], M, IRON_, segs=20); b.lathe([(.108, .030), (.112, .034), (.114, .070), (.112, .106), (.108, .110), (.100, .108), (.099, .034)], M, 'paint:2', segs=36, closed=True)
    for k in range(5): b.loft([[M @ RZ(TAU * k / 5) @ V(r, s * w, .055 + z) for s, z in ((-1, -.004), (1, -.004), (1, .004), (-1, .004))] for r, w in ((.044, .016), (.102, .010))], 'paint:2')


def steps(b):
    b.at(0)
    for sx in (-1, 1):
        for y in (-.235, .045): b.loft([[V(sx * (x + dx), y + dy, z) for dx, dy in ((-.004, -.017), (.004, -.017), (.004, .017), (-.004, .017))] for x, z in ((.258, .640), (.300, .560), (.352, .420), (.372, .330))], FR); b.at(1).bolt((sx * .254, y, .625), (sx, 0, 0), r=.0085); b.at(0)
        for x, z, w in ((.352, .345, .110), (.300, .520, .080)):
            b.box((w, .270, .008), T(sx * (x + .030), -.095, z), FR, bevel=.002); b.at(2)
            for i in range(3):
                for j in range(8): b.box((.0032, .0160, .0022), T(sx * (x + .030) + (i - 1) * w * .29, -.095 + (j - 3.5) * .033, z + .0048) @ RZ(.75 if (i + j) % 2 else -.75), 'metal_bright:gun')
            b.at(0)
        # platform for the feet, hung from the box by two angle irons
        P = T(sx * .240, -.060, .664); b.box((.215, .400, .007), P, FR, bevel=.002); b.box((.215, .007, .030), P @ T(0, .200, .012), FR, bevel=.002); b.at(2)
        for i in range(5):
            for j in range(10): b.box((.0034, .0200, .0024), P @ T((i - 2) * .040, (j - 4.5) * .039, .0044) @ RZ(.78 if (i + j) % 2 else -.78), 'metal_bright:gun')
        b.at(0)
        for y in (-.215, .100): b.box((.230, .028, .006), T(sx * .235, y, .656), FR)


def rear(b):
    """towbar with its hook, safety chain, the leaf spring of the seat, struts of the mudguards"""
    b.at(0); z = D.HOOK[2]
    for sx in (-1, 1):
        b.loft([[V(sx * x + dx, y, zz + dz) for dx, dz in ((-.009, -.028), (.009, -.028), (.009, .028), (-.009, .028))] for x, y, zz in ((.110, -.560, z + .035), (.150, -.800, z + .010), (.140, -1.200, z), (.052, -1.640, z), (.040, -1.700, z))], FR)
        b.box((.014, .110, .240), T(sx * .150, -1.050, .555), IRON_, bevel=.004); b.box((.014, .060, .160), T(sx * .108, -.600, .560), IRON_, bevel=.004)
        b.tube([(sx * .046, -1.560, z + .015), (sx * .110, -1.420, .660), (sx * .150, -1.215, .800)], .0130, FR, segs=9)
        b.at(1); [b.bolt((sx * (x + .010), y, z + .002), (sx, 0, 0), r=.010, h=.009) for x, y in ((.142, -1.09), (.142, -1.01), (.060, -1.62), (.052, -1.67))]; b.at(0)
    b.box((.094, .100, .064), T(0, -1.665, z), IRON_, bevel=.008); b.cyl(.017, .017, .070, T(0, -1.735, z) @ Z2Y, STEEL, segs=14); b.at(1).bolt((0, -1.613, z), (0, 1, 0), r=.022, h=.018); b.at(0)
    h = [V(0, -1.765, z), V(0, -1.795, z - .012), V(0, -1.812, z - .030), V(0, -1.802, z - .052), V(0, -1.778, z - .056), V(0, -1.760, z - .040)]
    b.tube(smooth([V(0, -1.730, z)] + [V(p.x, p.y + .010, p.z + .006) for p in h], 16), .0115, IRON_, segs=9, scale=list(np.linspace(1.35, 1.0, 11)) + [.95, .85, .7, .55, .35]); b.box((.006, .034, .012), T(0, -1.752, z - .010) @ RX(.75), STEEL, bevel=.002)            # hook and its spring keep
    # hanging chain with proper links
    b.at(1); P = smooth([V(-.046, -1.675, z - .030), V(-.075, -1.690, z - .120), V(-.020, -1.690, z - .175), V(.045, -1.690, z - .120), V(.046, -1.675, z - .030)], 17)
    links(b, P, .0048, .0100, .0170); b.at(0)
    # spring under the seat: three leaves, bolted to the box, swinging back and up
    for k, (e, w) in enumerate(((1.0, .034), (.78, .034), (.55, .034))):
        c = smooth([(0, -.560, .905), (0, -.720, .912), (0, -.960, .925), (0, -1.030, .955), (0, -1.020, .990), (0, -.920, 1.004), (0, -.780, 1.005)], 25)[:int(25 * e)]; off = -.0085 * k; ring_ = []
        for i, p in enumerate(c): t = Vector(c[min(i + 1, len(c) - 1)] - c[max(i - 1, 0)]).normalized(); n = V(1, 0, 0).cross(t); ring_.append([Vector(p) + V(x, 0, 0) + n * (off + q) for x, q in ((-w, -.004), (w, -.004), (w, .004), (-w, .004))])
        b.loft(ring_, IRON_)
    b.box((.086, .060, .030), T(0, -.600, .905), IRON_, bevel=.004); b.at(1); [b.bolt((x, -.600, .920), (0, 0, 1), r=.0095, h=.010) for x in (-.026, .026)]


def links(b, P, r, w, l, mat=IRON_):
    """chain links along points; every second one stands on edge"""
    P = [Vector(p) for p in P]
    for i in range(len(P) - 1):
        m = (P[i] + P[i + 1]) / 2; t = (P[i + 1] - P[i]).normalized(); u = t.cross(V(1, 0, 0) if abs(t.x) < .8 else V(0, 1, 0)).normalized(); v = t.cross(u); s = u if i % 2 else v
        b.tube([m + t * (l * .5 * a + r * .5 * a) + s * (w * .72 * c) for a, c in ((1, .55), (1.32, 0), (1, -.55), (0, -1), (-1, -.55), (-1.32, 0), (-1, .55), (0, 1))], r, mat, segs=5, closed=True)


def build():
    b = MB('body'); rails(b); steps(b); b.done()
    b = MB('underbody'); front_axle(b); gearbox(b); b.done()
    b = MB('underbody'); drive(b); rear(b); b.done()
