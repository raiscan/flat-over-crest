"""Two people who do this for a living: one on the pan seat, one on the mudguard. Overalls, open helmets, goggles, red spotted neckerchiefs."""
from builder import *
import design as D
from sheet import melt, ell, UP
from cabin import WHEEL, RIM, PEG
import kit
SUIT, LEATHER, GLOVE, SPOTS = 'suit:suit', 'interior:leather', 'interior:glove', 'interior:spots'


def limb(*a): pts, rs = a; return lambda bm: kit.capsule(bm, pts, rs, step=.012, segs=14)


def cloth(b, sh, hip, ax, half, arms, legs):
    """lay the picture of the overalls along each limb: the crook of the bend at the left edge, the joint at the bottom"""
    S_ = []
    for s in (-1, 1):
        e, h, _ = arms[s]; j, k, a, t = legs[s]; sj = sh + V(s * half, 0, -.006)
        for o, p, q, r in ((e, sj, h, .058), (e, h, sj, .048), (k, j, a, .080), (k, a, j, .058)): d = (p - o); c = (p - o).normalized() + (q - o).normalized(); u = d.normalized(); c = (c - u * c.dot(u)).normalized(); S_.append((o, d, r, c, u.cross(c), False))
    d = sh - hip; c = V(0, 1, 0); c = (c - ax * c.dot(ax)).normalized(); S_.append((hip, d, .150, c, ax.cross(c), True))
    b.bm.faces.ensure_lookup_table()
    for f in b.bm.faces:
        m = f.calc_center_median(); best = None
        for g in S_:
            o, d, r, c, w, trunk = g; t = (m - o).dot(d) / d.length_squared; q = m - o - d * min(1.0, max(0.0, t)); l = q.length if not trunk else math.hypot(q.dot(w) / 1.25, q.dot(c), q.dot(d.normalized())); l = l / r
            if best is None or l < best[0]: best = (l, g)
        o, d, r, c, w, trunk = best[1]; an = lambda p: math.atan2((p - o).dot(w), (p - o).dot(c)); a0 = an(m); s = 1 if a0 >= 0 else -1; f[b.auto] = 0
        for lp in f.loops:
            p = lp.vert.co; a = s * (a0 + (an(p) - a0 + math.pi) % TAU - math.pi) / math.pi; t = min(1.05, max(-.06, (p - o).dot(d) / d.length_squared)); lp[b.uv].uv = (.5 + .5 * (.09 + .82 * a), .52 + .445 * t) if trunk else (.5 * (.09 + .82 * a), .0625 + .875 * t)


def person(node, hip, sh, head, turn, arms, legs):
    """arms / legs: for -1 and +1 (elbow, hand, way of the fingers) / (joint, knee, ankle, toe)"""
    b = MB(node); body.ORIGIN[node] = hip; ax = (sh - hip).normalized(); lean = lambda f, y=0.0: hip.lerp(sh, f) + V(0, y, 0); P = []; half = .165
    for s in (-1, 1):
        e, h, _ = arms[s]; j, k, a, t = legs[s]; sj = sh + V(s * half, 0, -.006)
        P += [limb([sj, sj.lerp(e, .5) + V(s * .004, 0, 0), e], [.066, .057, .050]), limb([e, e.lerp(h, .45), e.lerp(h, .84)], [.050, .046, .037]), limb([j, j.lerp(k, .5) + V(0, 0, .004), k], [.092, .081, .066]), limb([k, k.lerp(a, .4), a + (k - a).normalized() * .10], [.066, .062, .050]), limb([lean(.10) + V(s * .075, 0, 0), lean(.55, .012) + V(s * .082, 0, 0), lean(.93, .006) + V(s * .080, 0, 0)], [.092, .098, .080])]
    P += [limb([lean(-.05), lean(.2, .02), lean(.55, .022), lean(.90)], [.100, .112, .112, .085]), limb([sh + V(-half, 0, .004), sh + V(0, 0, .030), sh + V(half, 0, .004)], [.060, .064, .060]), limb([sh + V(0, .004, .02), sh.lerp(head, .5)], [.066, .056])]
    me = melt(P, .0105, 3900, 5); b.at(0); add_mesh(b, me, Matrix(), SUIT); cloth(b, sh, hip, ax, half, arms, legs); body.INFO = getattr(body, 'INFO', {})
    # seams that tell cloth from clay: a zip, a chest pocket, stripes down the sleeves, a turned collar
    R = kit.BVHTree.FromPolygons([v.co.copy() for v in me.vertices], [tuple(p.vertices) for p in me.polygons])
    def on(p, d, lift=.0016): loc, no, *_ = R.ray_cast(p + d * .25, -d, .40); return (loc + no * lift, no) if loc else (p, d)
    front = V(0, 1, .12).normalized()
    def ribbon(pts, d, w, mat, lift=.0016, side=None):
        Q = [on(Vector(p), d, lift) for p in pts]; rows = []
        for i, (p, n) in enumerate(Q): t = (Q[min(i + 1, len(Q) - 1)][0] - Q[max(i - 1, 0)][0]).normalized(); u = t.cross(d).normalized(); rows.append([on(p + u * x, d, lift)[0] for x in (-w, 0, w)])
        b.grid(rows, mat).orient_last(d)
    b.at(0); ribbon([lean(f) for f in np.linspace(.16, .98, 12)], front, .0085, 'suit:black'); b.at(1)
    ribbon([lean(.74) + V(-.115 + .060 * q, 0, 0) for q in np.linspace(0, 1, 5)], front, .0050, 'suit:red')
    for s in (-1, 1):
        e, h, _ = arms[s]; sj = sh + V(s * half, 0, 0); out = V(s, .10, .35).normalized(); b.at(0); ribbon([sj.lerp(e, f) for f in np.linspace(.12, .96, 8)] + [e.lerp(h, f) for f in np.linspace(.08, .76, 7)], out, .0115, 'suit:red'); j, k, a, t = legs[s]; ribbon([j.lerp(k, f) for f in np.linspace(.15, .95, 8)] + [k.lerp(a, f) for f in np.linspace(.06, .66, 6)], V(s, .05, .25).normalized(), .0115, 'suit:red')
        # gloves and boots
        d = (h - e).normalized(); w = arms[s][2].normalized(); n = d.cross(w).normalized(); q = h - d * .010; b.at(0); add_mesh(b, melt([limb([h - d * .082, h - d * .045], [.041, .037]), ell(q, (.040, .036, .030), basis(d, w, n, (0, 0, 0)))] + [limb([q + w * f + d * .020, q + w * f * 1.02 + d * .042 - n * .010 * s, q + w * f + d * .036 - n * .034 * s], [.0125, .0118, .0105]) for f in (-.028, -.009, .010, .028)] + [limb([q - w * .026 - d * .006, q - w * .046 + d * .012 - n * .012 * s], [.0140, .0115])], .0052, 640, 2), Matrix(), GLOVE)
        u = (k - a).normalized(); f = (t - a).normalized(); add_mesh(b, melt([limb([a + u * .135, a + u * .07, a], [.054, .050, .046]), limb([a - u * .020 - f * .030, a - u * .026 + f * .060, a - u * .034 + f * .150], [.040, .040, .033])], .0075, 560, 3), Matrix(), LEATHER)
        so = basis(f, u.cross(f).normalized(), f.cross(u.cross(f)).normalized() * (1 if f.cross(u.cross(f)).dot(u) > 0 else -1), a - u * .058 + f * .062); b.box((.265, .078, .014), so, 'interior:rubber', bevel=.005); b.at(1); b.tube([a + u * .100 + (f * math.cos(t_) + u.cross(f).normalized() * math.sin(t_)) * .0535 for t_ in np.linspace(0, TAU, 17)[:-1]], 1.0, 'interior:tan', segs=6, squash=(.0035, .011), closed=True, up=tuple(u))
    b.at(0); belt = [on(lean(.20) + V(math.sin(t) * .02, math.cos(t) * .02, 0), V(math.sin(t), math.cos(t), 0), .003)[0] for t in np.linspace(0, TAU, 25)[:-1]]; b.tube(belt, 1.0, LEATHER, segs=6, squash=(.0040, .018), closed=True, up=tuple(ax)); g = on(lean(.20), V(0, 1, 0), .006); b.at(1).box((.044, .006, .038), T(g[0]) @ align_z(g[1]) @ RX(math.pi / 2), 'metal_bright:brass', bevel=.002)
    b.done(sharp=60); headgear(node, sh, head, turn); return on


def headgear(node, sh, head, turn):
    b = MB(node); M = T(head) @ turn; A, B, C = .1270, .1480, .1360; at = lambda az, el, k=1.0: M @ V(A * k * math.sin(rad(az)) * math.cos(rad(el)), B * k * math.cos(rad(az)) * math.cos(rad(el)), C * k * math.sin(rad(el))); mid = lambda c: c - head
    lo = lambda az: 21 - 62 * float(sstep_(52, 84, abs(az))) - 2 * math.cos(rad(az)); AZ = np.linspace(-180, 180, 41); F = np.linspace(0, 1, 9); b.at(0)
    b.grid([[at(a, lo(a) + (90 - lo(a)) * f) for a in AZ] for f in F], 'helmet').orient_last(mid); b.grid([[at(a, lo(a) + (60 - lo(a)) * f, .94) for a in AZ] for f in (0, .5, 1)], 'interior:dark').orient_last(lambda c: -mid(c)); edge = [at(a, lo(a) - .8, .970) for a in AZ[:-1]]; b.tube(edge, 1.0, 'trim', segs=6, squash=(.0055, .0050), closed=True)
    b.grid([[at(0, e, 1.006) + M.to_3x3() @ V(dx, 0, 0) for dx in (-.019, -.0065, .0065, .019)] for e in np.linspace(26, 205, 20)], 'suit:red').orient_last(mid)
    pk = [[at(q * 60, 23, .985) + M.to_3x3() @ V(0, d * math.sqrt(max(0, 1 - (q * .97) ** 2)), -.10 * d - .012 * q * q * d / .06) for q in np.linspace(-1, 1, 13)] for d in (0, .030, .058, .066)]; b.grid(pk, 'trim').orient_last(UP); b.grid([[p - V(0, 0, .003) for p in r] for r in pk], 'trim').orient_last(-UP)
    b.sphere(1.0, M @ T(0, -.004, -.010), 'interior:dark', u=20, v=14, scale=(.0960, .1130, .1180))
    # goggles: leather mask, two round glasses in brass, the strap outside round the helmet
    b.grid([[at(a, e - (4 * math.cos(rad(a * 3.2)) if e < 0 else 0), k) for a in np.linspace(-58, 58, 17)] for e, k in ((17, .87), (13, .925), (0, .955), (-12, .925), (-17, .87))], 'interior:leather').orient_last(mid)
    for s in (-1, 1):
        p = at(s * 24, .5, .945); n = (M.to_3x3() @ V(s * .26, 1, -.02)).normalized(); G = T(p) @ align_z(n); b.lathe([(.0385, -.012), (.0385, .008), (.0360, .012), (.0325, .012), (.0315, .008)], G, 'metal_bright:brass', segs=26); b.lathe([(.0320, .0075), (.020, .0100), (0, .0110)], G, 'visor', segs=24).orient_last(n)
    b.tube([at(-9, 1, .985), at(9, 1, .985)], .0050, 'metal_bright:brass', segs=7); b.grid([[at(a, e, 1.022) for a in np.linspace(56, 304, 25)] for e in (5, -4)], 'interior:black').orient_last(mid); b.at(1); b.box((.020, .006, .030), T(at(180, 0, 1.03)) @ turn, 'metal_bright:brass', bevel=.001); b.at(0)
    # the neckerchief, pulled up over the nose: spotted, tied behind, its corner on the chest
    st = STRIP['interior']['spots']; f = (M.to_3x3() @ V(0, 1, 0)); f.z = 0; f.normalize(); r = V(f.y, -f.x, 0); nk = sh.lerp(head, .42); AZ = np.linspace(-180, 180, 37); rows = []; uvs = []; low = nk + V(0, 0, -.035)
    for j, q in enumerate(np.linspace(0, 1, 12)):
        row, uv = [], []
        for a in AZ:
            c, s_ = math.cos(rad(a)), math.sin(rad(a)); w = max(0, math.cos(rad(a * .82))) ** 2.0; top = at(a, -13 - 22 * (1 - w), .90) if abs(a) < 95 else None; ring_ = nk + (r * s_ * .076 + f * (c * .082 - .006)) + V(0, 0, .020 - .012 * c); k_ = float(sstep_(95, 55, abs(a))); hi = ring_ if top is None else ring_.lerp(top, k_); chin = ring_ if top is None else ring_.lerp(at(a, -44 - 14 * (1 - w), .93), k_); tip = max(0, 1 - abs(a) / 62); bot = low + (r * s_ * (.088 + .02 * tip) + f * (c * .096 + .016 * tip)) + V(0, 0, -.115 * tip ** 1.3); throat = nk + (r * s_ * .080 + f * (c * .084 - .002)) + V(0, 0, -.004); p = hi.lerp(chin, q / .38) if q < .38 else chin.lerp(throat, (q - .38) / .24) if q < .62 else throat.lerp(bot, (q - .62) / .38); bulge = math.sin(math.pi * q) * (.005 + .0045 * math.cos(a * .31 + q * 9)); d = (r * s_ + f * c); p += d * bulge; row.append(p)
        rows.append(row)
    along = lambda P: np.concatenate([[0], np.cumsum([(a - c).length for a, c in zip(P[1:], P)])]); high = (st[0][3] - st[0][1]) * st[1]; step = high / max(1, round(high / .0150)); vs = [along([r_[j] for r_ in rows]) for j in range(len(AZ))]; uvs = [[strip_uv(st[0], st[1], .5 + vs[j][i], j * step) for j in range(len(AZ))] for i in range(len(rows))]      # down the cloth along the strip, round the neck across it with every turn of the strip on a column: the spots stay round
    b.grid(rows, 'interior', uvs=uvs).orient_last(lambda c: V(c.x - nk.x, c.y - nk.y, 0)); k = nk - f * .098 + V(0, 0, -.004); b.sphere(1.0, T(k), SPOTS, u=10, v=8, scale=(.022, .018, .018))
    for s in (-1, 1): e = [k, k + r * s * .030 - f * .012 + V(0, 0, -.012), k + r * s * .055 - f * .022 + V(0, 0, -.050)]; b.loft([[p + r * x * w + f * y for x, y in ((-1, -.0015), (1, -.0015), (1, .0015), (-1, .0015))] for p, w in zip(e, (.007, .019, .024))], SPOTS)
    b.done(sharp=60)


def sstep_(a, b, x): t = max(0.0, min(1.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)


def build():
    hand = lambda s: WHEEL @ V(s * (RIM + .010) * math.cos(rad(24)), (RIM + .010) * math.sin(rad(24)), .024); up = lambda s: (WHEEL.to_3x3() @ V(-s * math.sin(rad(24)), math.cos(rad(24)), 0))
    person('crew_driver', V(0, -.790, 1.135), V(0, -.835, 1.468), V(0, -.720, 1.708), RX(-.03), {s: (V(s * .262, -.570, 1.232), hand(s), up(s)) for s in (-1, 1)},
           {-1: (V(-.090, -.755, 1.120), V(-.185, -.345, 1.150), V(-.192, -.055, .850), V(-.196, .020, .885)), 1: (V(.090, -.755, 1.120), V(.185, -.345, 1.150), V(.176, -.055, .850), V(.176, .020, .885))})
    h, s = V(-.710, -.415, 1.345), V(-.690, -.440, 1.665); p = PEG[-1]; thigh = V(-.560, -.190, 1.385)
    person('crew_codriver', h, s, V(-.655, -.326, 1.900), RZ(-.16) @ RX(-.16), {-1: (V(-.905, -.650, 1.500), V(-.918, -.522, 1.372), V(0, .74, -.67)), 1: (V(-.462, -.385, 1.420), V(-.492, -.215, 1.420), V(-.4, .9, .1))},
           {-1: (V(-.790, -.385, 1.330), V(-.735, -.045, 1.330), V(p.x, p.y - .025, p.z + .075), V(p.x + .015, p.y + .060, p.z + .070)), 1: (V(-.625, -.385, 1.330), V(-.510, -.040, 1.265), V(-.372, -.010, .748), V(-.365, .070, .742))})
    b = MB('crew_codriver'); b.at(0); N = T(thigh) @ RZ(-.28) @ RX(-.02) @ T(0, .02, .044); b.box((.160, .225, .006), N, 'interior:tan', bevel=.002); b.box((.148, .205, .006), N @ T(0, -.004, .005), 'interior:paper'); b.at(1); b.box((.060, .018, .010), N @ T(0, .100, .009), 'metal_bright:steel', bevel=.002)
    for i in range(6): b.box((.098 - .022 * (i * 7 % 3), .0050, .0008), N @ T(-.012 - .010 * (i * 5 % 3) * .5, .068 - .028 * i, .0084), 'interior:black' if i % 3 else 'interior:red')
    b.tube(smooth([N @ V(.055, .104, .010), N @ V(.085, .060, .014), N @ V(.080, -.02, .010)], 8), .0012, 'interior:twine', segs=4); b.at(0)
    b.tube(smooth([h + V(-.100, -.100, .060), V(-.800, -.600, 1.375), V(-.800, -.640, 1.360)], 6), 1.0, LEATHER, segs=6, squash=(.0035, .017), up=(1, 0, 0)); b.tube(smooth([h + V(.100, -.100, .060), V(-.620, -.600, 1.375), V(-.620, -.640, 1.360)], 6), 1.0, LEATHER, segs=6, squash=(.0035, .017), up=(1, 0, 0)); b.done()
