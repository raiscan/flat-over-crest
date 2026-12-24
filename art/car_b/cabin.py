"""The driver's place of the Tarn: a works rally car of about 1990. Black crackle paint and flock, bare aluminium, white tube, orange and teal.
   blender -b --python art/car_b/cabin.py -- finished_car.glb out.glb
Takes the finished car (for its shell, its seats and what lies behind them), builds everything in front of the seats anew with the furniture of
art/cockpit/kit.py and writes only the cabin nodes; art/car_b/tools/splice.py puts them into the car. Pictures: cabin_tex.py."""
import bpy, bmesh, math, os, sys, time, importlib.util
HERE = os.path.dirname(os.path.abspath(__file__)); ARGS = sys.argv[sys.argv.index('--') + 1:]; sys.dont_write_bytecode = True
os.environ['CORRAN_OUTPUT'] = os.path.join(HERE, 'work', 'shape'); sys.argv = sys.argv[:1]
spec = importlib.util.spec_from_file_location('tarn_build', os.path.join(HERE, 'build.py')); TB = importlib.util.module_from_spec(spec); spec.loader.exec_module(TB)      # the car's own curves
sys.path.remove(str(TB.ROOT)); sys.path[:0] = [os.path.join(HERE, '..', 'cockpit'), os.path.join(HERE, '..', 'car_a')]
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
import body
from builder import MB, RX, RY, RZ, T, align_z, Z2X, Z2Y, top_pt
from common import sstep, get_mat
import kit
for n, i in (('orange', 1), ('teal', 5), ('red', 1), ('tan', 5)): kit.IP[n] = ((i + .5) / 8, .0625)
kit.DP['blue'] = (10.5 / 16, .03125); kit.DP['yellow'] = (11.5 / 16, .03125)
from kit import *

fl = float
VINYL, GREY, ORANGE, FLOCK, HIDE, SCUFF = LEATHER, px(0, 320, 1024, 416, 5), px(0, 416, 1024, 512, 5), SUEDE, TAN, WOOD      # strips of the picture `interior`
SHEET = TURNED; UK = .30; SLOGAN, FUSES = px(80, 709, 304, 763, 0), px(192, 768, 384, 832, 1)
DRV_X = .36
EYE = Vector((DRV_X, -.205, 1.17))                                           # cockpit camera, Blender axes (contracts.ts: .36 1.12 .205; the camera adds .05)
HUB = Vector((DRV_X, .215, .908)); TILT = 22
COL = Vector((0, -math.cos(rad(TILT)), math.sin(rad(TILT)))); WHEEL = frame(Vector((1, 0, 0)), Vector((0, math.sin(rad(TILT)), math.cos(rad(TILT)))), COL, HUB)
RIM, RT = .1680, .0150
NODE_MATRIX = {}; NODES = ('interior', 'steering_wheel', 'hands', 'needle_rpm', 'needle_speed')
flip = lambda R: [list(q) for q in zip(*R)]


# ---- the shell, from the car's own curves -----------------------------------------------------------------------------------------------
def wind(x, v, end=0):
    """a point of the windscreen's (end 0) or the rear window's (end 1) surface at height share v"""
    e = TB.side_cabin(1, end, v); x = max(-e[0], min(e[0], x)); a = x / e[0]; return Vector((x, e[1] + (-1 if end else 1) * (.043 + .022 * v) * (1 - a * a), e[2] + (.015 + .009 * v) * (1 - a * a)))


ROOF = .010                                                                  # the bare inner sheet lies this far under the skin
def roof(x, y): return TB.roof_height(x, y) - ROOF
def rail(sx, y, r=.0165):
    e = min((TB.side_cabin(1, u, 1) for u in np.linspace(0, 1, 60)), key=lambda q: abs(q[1] - y)); x = e[0] - .040; return Vector((sx * x, y, roof(x, y) - r - .004))


def panel(b, P, rect, ulen, want=None, mat='interior', u0=0.0):
    """rows of points as a trimmed surface; the picture keeps its true size and is folded back where its strip ends"""
    P = [[Vector(p) for p in r] for r in P]; n, m = len(P), len(P[0]); H = (rect[3] - rect[1]) * ulen; dist = lambda a, c: (a - c).length; cv = [0.0]; cu = [0.0]
    for i in range(1, n): cv.append(cv[-1] + fl(np.mean([dist(P[i][j], P[i - 1][j]) for j in range(0, m, max(1, m // 6))])))
    for j in range(1, m): cu.append(cu[-1] + fl(np.mean([dist(P[i][j], P[i][j - 1]) for i in range(0, n, max(1, n // 4))])))
    rows, vs = [P[0]], [0.0]
    for i in range(1, n):
        k = math.floor(vs[-1] / H + 1e-6) + 1
        while k * H < cv[i] - 1e-6: t = (k * H - cv[i - 1]) / max(cv[i] - cv[i - 1], 1e-9); rows.append([a.lerp(c, t) for a, c in zip(P[i - 1], P[i])]); vs.append(k * H); k += 1
        rows.append(P[i]); vs.append(cv[i])
    def fn():
        V = [[b.bm.verts.new(p) for p in r] for r in rows]
        for i in range(len(rows) - 1):
            k = math.floor((vs[i] + vs[i + 1]) / 2 / H); loc = [min(H, max(0, vs[q] - k * H)) for q in (i, i + 1)]
            if k % 2: loc = [H - q for q in loc]
            for j in range(m - 1):
                f = b.bm.faces.new([V[i][j], V[i][j + 1], V[i + 1][j + 1], V[i + 1][j]])
                for lp, (a, c) in zip(f.loops, ((0, j), (0, j + 1), (1, j + 1), (1, j))): lp[b.uv].uv = (u0 + cu[c] / ulen, rect[3] - loc[a] / ulen)
    b._run(fn, mat)
    if want is not None: b.orient_last(want if callable(want) else (lambda c, w=Vector(want): w))
    return b


def weld(b, p, d, r, w=.0021, n=30):
    """a weld bead round a tube: a ring of small overlapping drops"""
    M = T(p) @ align_z(d); b.tube([M @ Vector(((r - .0004) * math.cos(TAU * k / n), (r - .0004) * math.sin(TAU * k / n), 0)) for k in range(n + 1)], w, 'interior', segs=5, caps=False, scale=[1.0 if k % 2 else .72 for k in range(n + 1)]).pal(IP['white'])


def bolt(b, M, r=.0045, uv='silver'):
    b.lathe([(r, -.0004), (r, r * .55), (r * .85, r * .75), (.0003, r * .75)], M, 'metal_bright', segs=6).pal(MP[uv])


def strap(b, pts, w, uv=None, n=14, t=.0016):
    b.tube([tuple(v) for v in smooth(pts, n)], 1.0, 'interior' if uv else 'harness', segs=6, squash=(w, t))
    if uv: b.pal(uv)


# ---- dashboard --------------------------------------------------------------------------------------------------------------------------
HALF = .752; FT = math.tan(rad(12))
YF = lambda x: .400 - .030 * (abs(x) / .74) ** 2.4
CREST = lambda x: .944 - .018 * fl(sstep(.50, .78, abs(x)))
ZC, ZB = .838, .742                                                          # crease of the panel, lower edge
TACH = DRV_X + .016
DIALS = {'needle_rpm': (TACH, .9470, .0560), 'needle_speed': (TACH - .1100, .9470, .0385)}
SMALL = ((TACH + .0915, .9760, D_SM[0], 104), (TACH + .0915, .9210, D_SM[1], 74))


def board(x, z, tilt=12):
    a = abs(x) / .74; slope = -.030 * 2.4 / .74 * a ** 1.4 * (1 if x > 0 else -1); return facing((x, YF(x) - (.944 - z) * FT, z), tilt, math.degrees(math.atan(slope)))


def pod(x, z): return facing((x, .368 - (.950 - z) * FT, z), 12)


def dashboard(b):
    xs = np.concatenate([np.linspace(-HALF, -.30, 9), np.linspace(-.25, .60, 18), np.linspace(.63, HALF, 6)]); far, lip, face_, low = [], [], [], []
    for x in xs:
        x = fl(x); g = wind(x, .035); y0, c = YF(x), CREST(x); m = y0 + .040; yg = max(g.y - .016, m + .06); zg = min(g.z - .006, c)
        under = lambda y, z: min(z, wind(x, .035).z + max(0, (g.y - y)) * .80 - .006)
        far.append([(x, yg, zg - .012), (x, yg - .012, zg), (x, (yg + m) / 2, under((yg + m) / 2, zg + (c - zg) * .7)), (x, m, c - .001)])
        lip.append([(x, m, c - .001), (x, y0 + .016, c), (x, y0 + .002, c - .0022), (x, y0 - .0080, c - .0085), (x, y0 - .0112, c - .0165), (x, y0 - .0095, c - .0245), (x, y0 - .0030, c - .0290)])
        zt = c - .0290; f = lambda z: y0 - .003 - (zt - z) * FT; yc = f(ZC); face_.append([(x, f(z), z) for z in (zt, (zt + ZC) / 2, ZC + .004)] + [(x, yc + .0010, ZC), (x, yc + .0050, ZC - .004), (x, yc + .052, ZB + .006)])
        yb = yc + .052; low.append([(x, yb, ZB + .006), (x, yb + .001, ZB + .001), (x, yb + .006, ZB), (x, yb + .060, ZB + .004), (x, yb + .10, ZB - .12)])
    back = lambda c: Vector((0, -1, .2))
    sheet(b, flip(far), rect=FLOCK, ulen=.55, want=lambda c: Vector((0, -.4, 1))); sheet(b, flip(lip), rect=FLOCK, ulen=.55, want=lambda c: Vector((0, -.7, 1)) if c.z > CREST(c.x) - .018 else Vector((0, -1, -.2)))
    panel(b, flip(face_), VINYL, UK, want=back); panel(b, flip(low), VINYL, UK, want=lambda c: Vector((0, -1, -.6)))
    for x in (-.70, -.52, -.34, -.16, .540, .738): screw(b, board(x, .900) @ T(0, 0, .0036), .0040, 'silver', (x * 900) % 180)
    for x0 in (-.36, .36):                                                     # demister slots along the foot of the glass
        for k in range(8): x = x0 + (k - 3.5) * .030; b.box((.021, .034, .004), T(x, .690, CREST(x) - .0060), 'interior').pal(IP['black'])
    # ---- the big binnacle: a bent black sheet over a flat panel
    a, z0, z1, rc = .1480, .868, 1.0290, .022; o = [(-a, z0), (-a, (z0 + z1 - rc) / 2), (-a, z1 - rc)] + [(-a + rc - rc * math.cos(q), z1 - rc + rc * math.sin(q)) for q in np.linspace(0, math.pi / 2, 5)[1:]] + [(-.055, z1), (.055, z1)]
    o += [(-x, z) for x, z in o[:-2][::-1]]; cz = .945; P = []
    for y, d, k in ((.392, .0060, 1), (.350, .0060, 1), (.322, .0055, 1), (.3170, .0032, 1), (.3155, .0, 1), (.3175, -.0032, 1), (.326, -.0046, 1), (.372, -.0046, 1), (.440, -.0020, .975), (.510, .004, .87), (.570, .014, .64), (.625, .030, .40)):
        row = []
        for x, z in o:
            L = math.hypot(x, z - cz) or 1; q = (x - x / L * d, z - (z - cz) / L * d * (1 if z > z0 + .001 else 0)); row.append((DRV_X + q[0], y - .020 * (q[1] - z0) / (z1 - z0) * (1 if y < .43 else 0), z0 + (q[1] - z0) * k))
        P.append(row)
    mid = Vector((DRV_X, 0, cz)); inn = lambda c: Vector((mid.x - c.x, 0, mid.z - c.z)); outw = lambda c: Vector((c.x - mid.x, 0, c.z - mid.z + .01))
    sheet(b, P[:4], rect=FLOCK, ulen=.55, want=inn); sheet(b, P[3:7], rect=VINYL, ulen=UK, want=lambda c: outw(c) * .6 + Vector((0, -.1, 0))); sheet(b, P[6:], rect=FLOCK, ulen=.55, want=outw)
    M = pod(DRV_X, .9490); slab(b, M, rounded(2 * a - .012, .154, .018, 4), -.020, .0, 'interior', None, bevel=.001, rect=VINYL, ulen=UK + .19)
    for node, rect in (('needle_rpm', D_TACH), ('needle_speed', D_SPEED)): x, z, r_ = DIALS[node]; dial(b, pod(x, z), r_, rect, ring='gun', segs=48 if node == 'needle_rpm' else 38, depth=.012, k=1.10)
    for x, z, rect, turn in SMALL: q = pod(x, z); dial(b, q, .0238, rect, ring='gun', segs=30, depth=.009, k=1.12); needle(b, q, .0238, turn, DP['orange'], hub='black', wide=.0025, lift=.0032)
    for sx in (-1, 1):
        for y in (-.062, .064): screw(b, M @ T(sx * .1355, y, .0002), .0034, 'silver', 40 * sx + 30)
    for k, c in enumerate(('red', 'yellow', 'green', 'blue')):                 # warning lamps under the speedometer
        q = pod(TACH - .1455 + .0220 * k, .8865); b.lathe([(.0056, .0), (.0056, .0022), (.0044, .0026)], q, 'metal_bright', segs=12).pal(MP['silver']); b.sphere(.0042, q @ T(0, 0, .0018), 'dash', u=10, v=6, scale=(1, 1, .6)).pal(DP[c])
    # ---- trip meter on the dash, turned to the driver
    M = facing((.070, .372, .9960), 11, 15); slab(b, M, rounded(.182, .090, .006), -.060, .002, 'interior', None, bevel=.0030, rect=VINYL, ulen=UK, steps=3); slab(b, M, rounded(.176, .084, .004), .0015, .0030, 'metal_bright', None, bevel=.0006, rect=SHEET, ulen=.36); plate(b, M @ T(0, 0, .0033), .156, .078, D_TRIP)
    for sx in (-1, 1):
        for sy in (-1, 1): screw(b, M @ T(sx * .0825, sy * .0365, .0029), .0026, 'silver', 25 * sx + 60 * sy)
        b.box((.0025, .046, .070), M @ T(sx * .0935, -.024, -.040) @ RX(1.57), 'metal_bright', bevel=.0006, seg=1).pal(MP['silver']); b.lathe([(.0085, .0), (.0085, .006), (.0070, .0075), (.0003, .0078)], M @ T(sx * .0948, -.004, -.032) @ RY(sx * math.pi / 2), 'interior', segs=12).pal(IP['orange'])
    # ---- the switch panel: bent aluminium, bare
    M = facing((.028, .333, .8640), 24, 11); w, h = .318, .132; F = lambda x, y, z: M @ Vector((x, y, z)); xs2 = np.linspace(-w / 2, w / 2, 7)
    prof = [(h / 2 + .002, -.075), (h / 2 + .002, -.004), (h / 2 + .0008, -.0010), (h / 2 - .003, .0), (0, .0), (-h / 2 + .003, .0), (-h / 2 - .0008, -.0010), (-h / 2 - .002, -.004), (-h / 2 - .002, -.030)]
    n1 = M.to_3x3() @ Vector((0, 0, 1)); panel(b, [[F(x, y, z) for x in xs2] for y, z in prof], SHEET, .50, want=lambda c: n1 + M.to_3x3() @ Vector((0, (M.inverted() @ c).y * 30, 0)), mat='metal_bright')
    for sx in (-1, 1): b.grid([[F(sx * w / 2, y, z) for y in (-h / 2, h / 2)] for z in (0, -.030)], 'metal_bright').orient_last(lambda c, sx=sx: M.to_3x3() @ Vector((sx, 0, 0))).pal(MP['silver'])
    plate(b, M @ T(-.080, .0445, .0006), .106, .0255, SLOGAN); plate(b, M @ T(0, .0135, .0006), .296, .0250, (D_LABELS[0], D_LABELS[1] + .006, D_LABELS[2], D_LABELS[3] - .006))
    for k in range(6): toggle(b, M @ T(-.1233 + .04933 * k, -.0190, .0), up=k in (0, 1, 3), metal='silver', guard='bronze' if k in (0, 5) else None, s=1.20)
    for k in range(3): q = M @ T(.036 + .030 * k, .0450, .0); b.lathe([(.0066, 0), (.0066, .0022), (.0052, .0030)], q, 'metal_bright', segs=12).pal(MP['gun']); b.sphere(.0050, q @ T(0, 0, .0020), 'dash', u=10, v=6, scale=(1, 1, .6)).pal(DP[('green', 'yellow', 'red')[k]])
    q = M @ T(.130, .0440, 0); b.lathe([(.0125, 0), (.0125, .0022), (.0105, .0034), (.0090, .0034), (.0085, .010), (.0074, .0112), (.0003, .0114)], q, 'interior', segs=18).pal(IP['black']); b.box((.0016, .0085, .002), q @ RZ(-.6) @ T(0, .0045, .0112), 'interior').pal(IP['white'])      # dimmer knob
    for k in range(8): q = M @ T(-.1330 + .0380 * k, -.0510, .0); b.lathe([(.0052, 0), (.0052, .0016), (.0044, .0022), (.0040, .0022), (.0040, .0060), (.0030, .0070), (.0003, .0072)], q, 'interior', segs=12).pal(IP['black' if k % 3 else 'orange'])      # push-in breakers
    for sx in (-1, 1):
        for sy in (-1, 1): screw(b, M @ T(sx * .1500, sy * .0580, .0), .0034, 'silver', 25 + 40 * sx * sy)
    # ---- starter and main switch, fuses: two aluminium plates on the driver's right
    M = board(.572, .872) @ T(0, 0, .0036); slab(b, M, rounded(.064, .092, .005), -.002, .0020, 'metal_bright', None, bevel=.0007, rect=SHEET, ulen=.36); q = M @ T(0, .0215, .0018); b.lathe([(.0190, 0), (.0190, .004), (.0170, .0055), (.0152, .0050), (.0152, .001)], q, 'metal_bright', segs=24).pal(MP['gun']); b.lathe([(.0148, .0), (.0147, .0075), (.0138, .0088), (.0131, .0090)], q, 'dash', segs=22).pal(DP['dark']); disc(b, q, .0132, D_START, .0090, 22)
    q = M @ T(0, -.0225, .0018); b.lathe([(.0155, 0), (.0150, .004), (.0095, .007), (.0088, .013), (.0003, .0135)], q, 'interior', segs=18).pal(IP['black']); b.box((.0350, .0090, .0105), q @ T(0, 0, .0172) @ RZ(.35), 'interior', bevel=.0026).pal(IP['orange'])
    for sy in (-1, 1): screw(b, M @ T(.026, sy * .040, .0018), .0026, 'silver', 50 * sy)
    M = board(.672, .876) @ T(0, 0, .0036); slab(b, M, rounded(.120, .082, .005), -.002, .0085, 'metal_bright', None, bevel=.0022, rect=SHEET, ulen=.36); plate(b, M @ T(0, -.0215, .0088), .108, .030, (D_LABEL2[0] + .004, D_LABEL2[1] + .006, D_LABEL2[2] - .004, D_LABEL2[3] - .006)); plate(b, M @ T(-.030, .0305, .0088), .046, .0130, (FUSES[0] + .028, FUSES[1] + .005, FUSES[2] - .028, FUSES[3] - .005))
    for k, c in enumerate(('amber', 'orange', 'orange', 'teal', 'teal', 'white')): q = M @ T(-.0450 + .0180 * k, .0080, .0085); b.box((.0155, .0240, .003), q, 'interior').pal(IP['black']); b.box((.0125, .0065, .0125), q @ T(0, 0, .006), 'interior', bevel=.0012, seg=1).pal(IP[c])
    for sx in (-1, 1): screw(b, M @ T(sx * .0535, .0330, .0085), .0026, 'silver', 50 * sx)
    # ---- the co-driver's side: maker's plate, map light, map pocket under the dash
    M = board(-.330, .876) @ T(0, 0, .0036); slab(b, M, rounded(.118, .044, .003), -.002, .0008, 'metal_bright', MP['silver'], bevel=.0004); plate(b, M @ T(0, 0, .0010), .112, .0375, D_PLATE2)
    M = board(-.555, .872) @ T(0, 0, .0036); slab(b, M, rounded(.230, .086, .006), -.002, .0022, 'metal_bright', None, bevel=.0007, rect=SHEET, ulen=.50)
    for sx in (-1, 1):
        for sy in (-1, 1): screw(b, M @ T(sx * .106, sy * .036, .0022), .0030, 'silver', 25 * sx + 60 * sy)
    for k in range(3): toggle(b, M @ T(-.060 + .060 * k, .004, .0022), up=k == 1, s=1.15)
    p = smooth([(-.170, .470, .938), (-.171, .462, .990), (-.186, .436, 1.022), (-.216, .404, 1.024), (-.238, .384, 1.004)], 22); b.tube(p, .0034, 'metal_bright', segs=7).pal(MP['gun'])
    d = (Vector(p[-1]) - Vector(p[-3])).normalized(); H = T(p[-1]) @ align_z(d); b.lathe([(.0004, -.006), (.0065, -.005), (.0075, .004), (.0135, .014), (.0145, .026), (.0135, .0265), (.0125, .020)], H, 'interior', segs=18).pal(IP['orange']); disc(b, H, .0126, DP['cream'] + DP['cream'], .0205, 18)
    b.lathe([(.013, .0), (.013, .004), (.008, .007), (.004, .012)], T(-.170, .470, .940), 'metal_bright', segs=16).pal(MP['gun'])
    # ---- column with its stalks
    b.lathe([(.030, -.030), (.036, -.045), (.038, -.090), (.042, -.170)], WHEEL, 'interior', segs=18).pal(IP['black'])
    for sx in (-1, 1):
        p = [Vector((sx * .030, .004, -.066)), Vector((sx * .080, .016, -.062)), Vector((sx * .128, .024, -.052))]; b.tube([WHEEL @ q for q in p], .0046, 'interior', segs=8).pal(IP['black']); b.tube([WHEEL @ (p[1].lerp(p[2], q)) for q in (.50, .60, 1.0, 1.15, 1.20)], .0078, 'interior', segs=8, scale=[.6, .95, 1.0, .9, .4]).pal(IP['black'])


# ---- cage, roof, mirror -------------------------------------------------------------------------------------------------------------------
R = .0165; YH = -.644


def gusset(b, M, l=.075):
    """a corner plate with a drilled hole, welded into the angle between two tubes; M: corner, x and y along the tubes"""
    slab(b, M, [(.012, .010), (l, .010), (l, .017), (.050, .026), (.026, .050), (.017, l), (.010, l), (.010, .012)], -.0014, .0014, 'interior', IP['white'], bevel=.0005, steps=1)
    for z, s in ((.0016, 1), (-.0016, -1)): q = M @ T(.0285, .0285, z); b.lathe([(.0075, .0), (.0066, .0004), (.0060, .0)], q, 'interior', segs=14).pal(IP['white']); disc(b, q, .0060, DP['black'] + DP['black'], .0001, 14)


def cage(b):
    for sx in (-1, 1):
        leg = []
        for v in np.linspace(.06, .92, 9): k = Vector(TB.side_cabin(1, 0, fl(v))); leg.append(Vector((sx * (k.x - .023), k.y - .048, k.z - .006)))
        at = rail(sx, .285); p = smooth([(sx * .690, .715, .290), (sx * .712, .735, .70), leg[0] + Vector((0, -.004, -.060))] + leg + [at], 34); tubeuv(b, p, R, rect=SCUFF, ulen=.80, segs=12)
        top = smooth([at, rail(sx, .10), rail(sx, -.20), Vector((sx * .553, YH, 1.292))], 16); tubeuv(b, top, R, rect=SCUFF, ulen=.80, segs=10)
        # sleeve beside the helmet: black foam, laced with orange thread
        q = smooth([at.lerp(rail(sx, .10), .55), rail(sx, .0), rail(sx, -.20), rail(sx, -.45)], 16); tubeuv(b, q, .0232, rect=FLOCK, ulen=.40, segs=20)
        mid = Vector((0, -.2, 1.0)); inw = lambda c: (Vector((0, c.y, 1.02)) - c).normalized(); stitch(b, [Vector(c) + inw(Vector(c)) * .0232 for c in smooth(q, 60)], inw, step=.0100, l=.0072, w=.0018, h=.0009, slant=.7, uv=IP['orange'])
        for e in (0, -1): c = Vector(q[e]); d = (Vector(q[1]) - Vector(q[0])).normalized(); b.lathe([(R, -.0060), (.0238, -.0055), (.0243, 0), (.0238, .0055), (R, .0060)], T(c) @ align_z(d), 'interior', segs=20).pal(IP['dark'])
        # bars across the door
        for P_, r in (([(sx * .698, .715, .800), (sx * .700, .30, .748), (sx * .694, -.20, .690), (sx * .681, -.655, .640)], .0180), ([(sx * .686, .715, .335), (sx * .700, .05, .520), (sx * .694, -.20, .690)], .0165), ([(sx * .700, .05, .520), (sx * .681, -.650, .360)], .0165)):
            tubeuv(b, smooth(P_, 14), r, rect=SCUFF, ulen=.62, segs=12)
        weld(b, (sx * .7005, .690, .7972), (0, 1, .13), .0180); weld(b, (sx * .694, -.20, .690), (0, 1, .1), .0182)
        X, Y, Z = Vector((-sx, 0, 0)), Vector((0, -1, 0)), Vector((0, 0, -1)); gusset(b, frame(X, Y, Z, at + Vector((0, 0, -R * .80))), .085); weld(b, at + Vector((-sx * .0178, 0, .0004)), (1, 0, 0), R)
    xs = np.linspace(-1, 1, 15); a0 = rail(1, .285); bar = [(a0.x * x, .285, min(roof(a0.x * x, .285) - R - .004, 9)) for x in xs]; tubeuv(b, bar, R, rect=SCUFF, ulen=.80, segs=12)
    b.tube([(-.700, .470, .640), (.700, .470, .640)], .0190, 'cage', segs=12)      # behind the dash


def ceiling(b):
    """one bare painted sheet, stiffened with pressed ribs"""
    us = [.5]; ribs = [.5 + .098 * k for k in (-4, -3, -2, -1, 0, 1, 2, 3, 4)]; prof = ((-.0150, 0), (-.0095, .7), (-.0040, 1), (.0040, 1), (.0095, .7), (.0150, 0)); cols = [(0.0, 0)]
    for u in ribs: cols += [(u + d, h) for d, h in prof]
    cols.append((1.0, 0)); P = []
    for v in (.012, .028, .045, .065, .09, .13, .18, .25, .35, .50, .65, .80, .92, .985):
        fade = fl(sstep(.022, .050, v)) * fl(sstep(.985, .94, v)); P.append([Vector(TB.roof_skin(u, v)) - Vector((0, 0, ROOF + .0055 * h * fade)) for u, h in cols])
    panel(b, P, GREY, 1.0, want=(0, 0, -1), u0=.13)
    for end, v0, v1, back in ((0, .010, .034, -1), (1, .990, .960, 1)):         # the headers between the two windows and the roof
        H = []
        for u in np.linspace(.004, .996, 25): u = fl(u); q = Vector(TB.roof_skin(u, v0)); H.append([wind(q.x, .966, end) + Vector((0, back * .004, 0)), wind(q.x, .985, end) + Vector((0, back * .010, -.006)), q + Vector((0, -back * .004, -.014)), Vector(TB.roof_skin(u, v1)) - Vector((0, 0, ROOF + .001))])
        sheet(b, flip(H), rect=FLOCK, ulen=.55, want=(0, back * .5, -1))
    for sx in (-1, 1):                                                         # the inside of the roof rail, down to the window
        Q = [[Vector(TB.side_cabin(sx, fl(u), v, d)) for u in np.linspace(.0, 1.0, 22)] for v, d in ((.964, .008), (.972, .016), (.985, .019), (1.0, .015))]; panel(b, Q, FLOCK, .55, want=lambda c, sx=sx: Vector((-sx, 0, -.3)))
    down = lambda x, y, d=0.0: frame(Vector((1, 0, 0)), Vector((0, -1, 0)), Vector((0, 0, -1)), (x, y, roof(x, y) - .0062 - d))
    # the roof vent from inside: frame, flap, handle
    M = down(.0, .195); slab(b, M, rounded(.270, .118, .014), -.004, .0040, 'metal_bright', None, bevel=.0014, rect=SHEET, ulen=.36); plate(b, M @ T(0, 0, .0043), .222, .074, DP['black'] + DP['black'])
    for k in range(4): b.box((.220, .0165, .0016), M @ T(0, -.027 + .018 * k, .0085) @ RX(.55), 'metal_bright', bevel=.0005, seg=1).pal(MP['gun'])
    for sx in (-1, 1):
        for y in (-.049, .0, .049): bolt(b, M @ T(sx * .1235, y, .0040), .0038)
    b.box((.012, .050, .005), M @ T(0, .034, .0140), 'metal_bright', bevel=.001, seg=1).pal(MP['silver']); b.sphere(.0095, M @ T(0, .060, .0180), 'interior', u=12, v=8).pal(IP['orange'])
    # roof lamp with its switch
    M = down(.232, .178); slab(b, M, rounded(.092, .052, .008), -.004, .0120, 'interior', IP['black'], bevel=.0030, steps=3); slab(b, M @ T(-.010, 0, 0), rounded(.058, .036, .005), .010, .0150, 'interior', IP['cream'], bevel=.0030, steps=3); toggle(b, M @ T(.034, 0, .0115), s=.8)


def mirror_inside(b):
    M = facing((.020, .268, 1.2560), -4.5, 20); w, h = .156, .041; o = rounded(w, h, .0070, 4); slab(b, M @ RY(math.pi), o, -.002, .020, 'interior', None, bevel=.007, steps=3, rect=VINYL, ulen=UK); b.tube([M @ Vector((x, y, .0022)) for x, y in o + o[:1]], .0020, 'trim', segs=6, caps=False)
    q = rounded(w - .004, h - .004, .0056, 4); n = M.to_3x3() @ Vector((0, 0, 1)); b.grid([[M @ Vector((x * f, y * f, .0024 + .0022 * (1 - (x * f / w * 2) ** 2) * (1 - (y * f / h * 2) ** 2))) for x, y in q + q[:1]] for f in (1, .75, .5, .25, .001)], 'mirror'); b.orient_last(lambda c: n)
    x = .020; c = Vector((x, .285, roof(x, .285) - R - .004)); top = M @ Vector((0, .006, -.018)); b.tube(smooth([top, top.lerp(c, .5) + Vector((0, .004, 0)), c], 6), .0048, 'metal_bright', segs=8).pal(MP['gun']); b.sphere(.0085, T(top), 'interior', u=12, v=8).pal(IP['black']); b.lathe([(R + .0004, -.009), (R + .0022, -.0085), (R + .0022, .0085), (R + .0004, .009)], T(c) @ Z2X, 'metal_bright', segs=18).pal(MP['gun'])


# ---- doors, floor ---------------------------------------------------------------------------------------------------------------------------
def doors(b):
    belt = lambda y: TB.profile(TB.BELT, y); xw = lambda y: TB.side_x(y, belt(y) - .004) - .022
    for sx in (-1, 1):
        rl, card = [], []
        for y in np.linspace(.63, -1.05, 19):
            y = fl(y); xg = xw(y) - .004; z0 = belt(y) + .018; xc = min(TB.side_x(y, .55), TB.side_x(y, .70)) - .062
            rl.append([(sx * (xg + dx), y, z0 + dz) for dx, dz in ((.002, -.010), (-.006, .000), (-.022, .001), (-.031, -.004), (-.035, -.014), (-.034, -.026))]); card.append([(sx * (xg - .0335), y, z0 - .027), (sx * min(xc + .010, xg - .034), y, .74), (sx * xc, y, .66), (sx * xc, y, .50), (sx * (xc - .016), y, .31)])
        inside = lambda c, sx=sx: Vector((-sx, 0, 0)); sheet(b, flip(rl), rect=FLOCK, ulen=.55, want=lambda c, sx=sx: Vector((-sx, 0, 1.2))); panel(b, flip(card), SHEET, .62, want=inside, mat='metal_bright')
        cx = lambda y, z: fl(np.interp(z, (.31, .50, .66, .74, belt(y) - .009), (min(TB.side_x(y, .55), TB.side_x(y, .70)) - .078, *(min(TB.side_x(y, .55), TB.side_x(y, .70)) - .062,) * 2, min(min(TB.side_x(y, .55), TB.side_x(y, .70)) - .052, xw(y) - .038), xw(y) - .0375))); on = lambda y, z, d=0.0: Vector((sx * (cx(y, z) - d), y, z)); fr = lambda y, z, d=0.0: frame(Vector((0, -sx, 0)), Vector((0, 0, 1)), Vector((-sx, 0, 0)), on(y, z, d))
        for y in np.arange(.56, -.60, -.145): screw(b, fr(fl(y), belt(fl(y)) - .030), .0038, 'silver', (y * 800) % 180); screw(b, fr(fl(y), .345), .0038, 'silver', (y * 500) % 180)
        strap(b, [on(.470, .852, .002), on(.450, .846, .020), on(.370, .832, .036), on(.290, .840, .020), on(.270, .846, .002)], .0130, IP['teal'])      # pull strap between two plates
        for y, z in ((.470, .852), (.270, .846)): b.box((.004, .024, .036), T(on(y, z, .003)), 'metal_bright', bevel=.001, seg=1).pal(MP['silver']); bolt(b, fr(y, z, .005), .0045)
        # a net for maps and gloves
        y0, y1, zt, zb = .205, -.185, .800, .610; hem = [on(y0, zt, .004), on((y0 + y1) / 2, zt - .020, .042), on(y1, zt, .004)]; H = [Vector(q) for q in smooth(hem, 15)]; F_ = [on(fl(y), zb, .004) for y in np.linspace(y0, y1, 15)]; b.tube(H, .0050, 'interior', segs=7).pal(IP['orange']); b.tube(F_, .0040, 'interior', segs=6).pal(IP['black'])
        G = lambda s, t: (lambda i, f: (F_[i].lerp(F_[i + 1], f)).lerp(H[i].lerp(H[i + 1], f), t) + Vector((-sx * .030 * math.sin(math.pi * min(1, s)) * math.sin(math.pi * t * .9), 0, 0)))(min(13, int(s * 14)), s * 14 - min(13, int(s * 14)))
        for k in range(-6, 13):
            for way in (1, -1):
                L = [(k / 12 + way * t * .5 if way > 0 else (k + 6) / 12 - t * .5, t) for t in np.linspace(0, 1, 7)]; L = [(s, t) for s, t in L if -1e-6 <= s <= 1 + 1e-6]
                if len(L) > 1: b.tube([G(max(0, s), t) for s, t in L], .0013, 'interior', segs=4, caps=False).pal(IP['black'])


def floor(b):
    dark = lambda c: Vector((0, 0, 1)); W = lambda x: x
    # pressed tunnel, floor plates, firewall: the shell's own grey paint
    prof = [(-.62, .292), (-.150, .292), (-.128, .300), (-.112, .420), (-.090, .446), (.090, .446), (.112, .420), (.128, .300), (.150, .292), (.62, .292)]; panel(b, [[(x, y, z) for y in (-.62, -.30, .0, .30, .62, .80)] for x, z in prof], GREY, .80, want=lambda c: Vector((c.x * 2 if abs(c.x) < .14 else 0, 0, .5)))
    panel(b, [[(x, y, z) for x in np.linspace(-.76, .76, 7)] for y, z in ((.735, .290), (.800, .360), (.815, .62), (.815, .905))], GREY, .80, want=(0, -1, .3))
    # driver: heel plate, rest for the left foot, three pedals
    rib = lambda M, w, h, n: [b.box((w * .86, .004, .0016), M @ T(0, -h * .40 + h * .80 * k / (n - 1), .0030), 'metal_bright', bevel=.0006, seg=1).pal(MP['silver']) for k in range(n)]
    M = T(.36, .46, .2975); slab(b, M, rounded(.330, .300, .012), -.002, .0024, 'metal_bright', None, bevel=.0008, rect=SHEET, ulen=.50); rib(M, .32, .28, 9)
    for px_, w, h, z in ((.255, .062, .078, .435), (.360, .062, .078, .435), (.462, .044, .120, .405)): M = facing((px_, .600, z), 32); slab(b, M, rounded(w, h, .008), -.004, .0015, 'metal_bright', None, bevel=.0010, rect=SHEET, ulen=.36); rib(M, w, h, 4 if h < .1 else 6); b.tube([(px_, .606, z), (px_, .690, z + .10), (px_, .720, z + .28)], .0080, 'metal_dark', segs=8)
    M = facing((.166, .630, .400), 38); slab(b, M, rounded(.070, .190, .008), -.004, .0015, 'metal_bright', None, bevel=.0010, rect=SHEET, ulen=.36); rib(M, .070, .19, 7)
    # co-driver: foot plate with a horn button
    M = facing((-.36, .600, .420), 46); slab(b, M, rounded(.380, .230, .012), -.004, .0020, 'metal_bright', None, bevel=.0010, rect=SHEET, ulen=.50); rib(M, .36, .21, 8); b.lathe([(.026, 0), (.026, .010), (.020, .016), (.0003, .018)], M @ T(.140, .070, .002), 'interior', segs=18).pal(IP['orange'])
    # tall gear lever, handbrake, intercom box, extinguisher beside the tunnel
    b.box((.150, .190, .006), T(.045, .130, .449), 'metal_bright', bevel=.0015).pal(MP['gun']); b.lathe([(.056, .0), (.058, .012), (.046, .020), (.051, .033), (.039, .041), (.043, .054), (.031, .062), (.034, .074), (.022, .082), (.013, .092)], T(.045, .130, .451), 'interior', segs=18).pal(IP['black'])
    g = [(.045, .130, .50), (.055, .150, .62), (.088, .196, .770), (.100, .208, .858)]; b.tube(smooth(g, 10), .0095, 'metal_bright', segs=10).pal(MP['silver']); K = Vector(g[-1]); D_ = (K - Vector(g[-2])).normalized(); b.lathe([(.0110, -.030), (.0125, -.024), (.0110, -.018)], T(K) @ align_z(D_), 'metal_bright', segs=14).pal(MP['gun']); b.sphere(.0265, T(K), 'interior', u=22, v=14).pal(IP['orange'])
    b.tube([(.104, -.190, .455), (.106, -.090, .660)], .0115, 'metal_bright', segs=9).pal(MP['silver']); b.tube([(.1055, -.105, .628), (.1066, -.070, .702)], .0165, 'interior', segs=10).pal(IP['black']); b.box((.050, .120, .030), T(.104, -.190, .460), 'metal_bright', bevel=.003).pal(MP['gun'])
    b.box((.120, .150, .046), T(-.01, -.330, .470), 'interior', bevel=.005).pal(IP['black'])
    b.lathe([(.0003, -.170), (.040, -.165), (.052, -.150), (.052, .110), (.044, .135), (.018, .150), (.016, .175), (.0003, .176)], T(-.200, .020, .360) @ Z2Y, 'harness', segs=22)
    for y in (-.080, .080): b.lathe([(.0525, -.010), (.0545, -.0095), (.0545, .0095), (.0525, .010)], T(-.200, y, .360) @ Z2Y, 'metal_bright', segs=22).pal(MP['gun'])
    b.box((.030, .050, .018), T(-.200, .215, .372), 'interior', bevel=.004).pal(IP['black'])


# ---- wheel, needles, gloves -------------------------------------------------------------------------------------------------------------------
def steering_wheel():
    b = MB('steering_wheel'); M = WHEEL; NODE_MATRIX['steering_wheel'] = NODE_MATRIX['hands'] = M; at = lambda a, r=RIM, z=0.0: Vector((r * math.cos(rad(a)), r * math.sin(rad(a)), z)); inw = lambda p: (HUB - p).normalized()
    band = lambda a, w, up, uv: b.lathe([(RT - .002, -w), (RT + up, -w + .0004), (RT + up, w - .0004), (RT - .002, w)], M @ T(at(a)) @ align_z(Vector((-math.sin(rad(a)), math.cos(rad(a)), 0))), 'interior', segs=18).pal(uv)
    tubeuv(b, [M @ at(a) for a in np.linspace(90, 450, 73)[:-1]], RT, rect=FLOCK, ulen=.40, segs=16, up=COL, closed=True); band(90, .0085, .0011, IP['orange'])
    for s in (-1, 1): band(90 + s * 3.9, .0012, .0014, IP['white'])
    stitch(b, [M @ at(a, RIM - RT * math.cos(.62), RT * math.sin(.62)) for a in np.linspace(0, 360, 150)], lambda c: inw(c) * .81 + COL * .58, step=.0074, l=.0060, w=.0014, h=.0008, slant=.8, uv=IP['orange'])
    rs = np.linspace(.030, RIM - .004, 11); hz = lambda f: -.0250 + .0250 * fl(sstep(.10, .98, f)); zs = [hz((q - .030) / (RIM - .034)) for q in rs]
    for a in (8.0, 172.0, 270.0):                                              # flat dished spokes, black, drilled three times
        Mi = M @ RZ(rad(a)); P = []
        for r in rs:
            f = (r - .030) / (RIM - .034); w = .0195 - .0060 * f + .0080 * max(0.0, f - .82) / .18; z = hz(f); P.append([Mi @ Vector((r, y, z + dz)) for y, dz in ((-w, -.0016), (-w, .0006), (-w + .0014, .0017), (.0, .0019), (w - .0014, .0017), (w, .0006), (w, -.0016))])
        sheet(b, P, 'interior', VINYL, ulen=UK, want=COL, swap=True); b.grid([[q[0], q[-1]] for q in P], 'interior').orient_last(lambda c: -COL).pal(IP['black'])
        for j in (0, -1): b.tube([q[2 if j == 0 else 4] + COL * .0001 for q in P], .0006, 'metal_bright', segs=4, caps=False).pal(MP['silver'])      # edges worn bare
        for r, h in ((.064, .0092), (.0890, .0078), (.1110, .0064)): spoke_hole(b, Mi, rs, zs, r, h, top=.0019)
        band(a, .0155, .0014, IP['dark'])
    # hub: a turned ring, six bolts, the crescent on the horn button
    b.lathe([(.0445, -.034), (.0455, -.024), (.0442, -.0190), (.0335, -.0172), (.0322, -.0142), (.0312, -.0130)], M, 'metal_bright', segs=40).pal(MP['gun'])
    for k in range(6): b.lathe([(.0034, 0), (.0034, .0020), (.0026, .0028), (.0014, .0028), (.0013, .0012), (.0002, .0012)], M @ T(at(30 + 60 * k, .0390, -.0184)), 'metal_bright', segs=6).pal(MP['silver'])
    dome(b, M @ T(0, 0, -.0140), .0314, .0075, D_EMBLEM); b.lathe([(.043, -.033), (.030, -.036), (.030, -.060)], M, 'interior', segs=18).pal(IP['black'])
    b.done(sharp=40)


def needles():
    for node, (x, z, r) in DIALS.items():
        M = pod(x, z); NODE_MATRIX[node] = M; b = MB(node); needle(b, M, r, 225, DP['orange'], hub='black', wide=.0038 if node == 'needle_rpm' else .0030, lift=.0050); b.done(sharp=40)


inset = lambda r, k: (r[0], r[1] + (r[3] - r[1]) * k, r[2], r[3] - (r[3] - r[1]) * k)      # the glove folds its picture at the edges of the strip: stay clear of the neighbour
GLOVES = dict(palm=('interior', inset(HIDE, .08)), back=('interior', inset(ORANGE, .08)), pad=('interior', IP['black']), thread=IP['cream'], strap=('interior', IP['dark']), button='gun', band=(.625, .125), sleeve=(.25, .25), stripe=(.75, .375))


def back_panel(me, L, w, sx):
    """the coloured back of the glove reaches as far as the seam beside the thumb, where the driver sees it: cut along the seam, then change strips"""
    see = (WHEEL.to_3x3() @ Vector((-.28 * sx, .10, 1))).normalized(); a, c = L(-.004, .036, .030), L(.017, .061, -.024); n = (c - a).cross(see).normalized(); k = L(.0354, .0196, 0); n = n if n.dot(k - a) > 0 else -n; ax = (w - k).normalized(); s0 = k + ax * .010
    bm = bmesh.new(); bm.from_mesh(me); uv = bm.loops.layers.uv['UVMap']
    for o, m in ((a, n), (s0, ax)): bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=o, plane_no=m)
    bm.normal_update(); r0, r1 = GLOVES['palm'][1], GLOVES['back'][1]; look = (see + (WHEEL.to_3x3() @ Vector((sx, 0, 0)))).normalized()
    for f in bm.faces:
        m = f.calc_center_median(); s = (m - k).dot(ax) / (w - k).length
        if (m - a).dot(n) > 0 and (m - s0).dot(ax) > 0 and s < 1.25 and f.normal.dot(look) > -.15:
            for lp in f.loops:
                q = lp[uv].uv
                if r0[1] - .002 < q.y < r0[3] + .002: lp[uv].uv = (q.x, r1[1] + min(1, max(0, (q.y - r0[1]) / (r0[3] - r0[1]))) * (r1[3] - r1[1]))
    bm.to_mesh(me); bm.free()


def hands():
    b = MB('hands'); plain = kit.capsule; TH = 11                              # fuller finger ends: thin ones look like beads on a string
    kit.capsule = lambda bm, pts, rs, **kw: plain(bm, pts, [r * k for r, k in zip(rs, (1, 1.02, .98, 1.05, 1.02, 1.09, 1.13))] if len(pts) == 7 else rs, **kw); wrists = []
    for sx in (1, -1):
        el = Vector((DRV_X + sx * .285, -.235, .745)); glove(b, WHEEL, RIM, RT, sx, TH, el, GLOVES, tris=1500)
        def L(o, n, t): a = rad(TH) + t / RIM; a = a if sx > 0 else math.pi - a; return WHEEL @ Vector(((RIM + o) * math.cos(a), (RIM + o) * math.sin(a), n))
        w = L(.021, .080, -.053); d = (el - w).normalized(); wrists.append((w, d)); back_panel(body.PARTS['hands'][-1], L, w, sx); ac = (L(.021, .080, -.020) - w).normalized(); ac = (ac - d * ac.dot(d)).normalized(); bk = d.cross(ac)
        b.tube([w + d * .0172 + ac * math.cos(TAU * j / 28) * .0262 * 1.22 + bk * math.sin(TAU * j / 28) * .0262 for j in range(-7, 22)], .0036, 'interior', segs=7, caps=False).pal(IP['black'])
    kit.capsule = plain; suit, leather = b.mi('suit'), b.mi('interior')
    for f in b.bm.faces:                                                      # the knitted cuff and the two sewn bands: white and orange
        if f.material_index != suit: continue
        at = f.loops[0][b.uv].uv; c = f.calc_center_median(); w, d = min(wrists, key=lambda q: (q[0] - c).length)
        uv = IP['dark'] if (at - Vector(GLOVES['band'])).length < 1e-4 else IP['white' if (c - w).dot(d) < .1215 else 'orange'] if (at - Vector(GLOVES['stripe'])).length < 1e-4 else None
        if uv:
            f.material_index = leather
            for lp in f.loops: lp[b.uv].uv = uv
    b.done(sharp=50)


# ---- what stays, shade, writing ----------------------------------------------------------------------------------------------------------------
def keep(ob):
    """seats, belts, the cage behind the crew and what lies there stay; their pictures move to the new places"""
    me = ob.data; M = ob.matrix_world; co = [M @ v.co for v in me.vertices]; top = {}; root = list(range(len(co)))
    def find(i):
        while root[i] != i: root[i] = root[root[i]]; i = root[i]
        return i
    for i, p in enumerate(co):
        k = tuple(round(c * 5000) for c in p); j = top.setdefault(k, i); root[find(i)] = find(j)
    for p in me.polygons:
        a = find(p.vertices[0])
        for i in p.vertices[1:]: root[find(i)] = a
    lo, hi = {}, {}
    for i, p in enumerate(co): r = find(i); lo[r] = min(lo.get(r, 9), p.y); hi[r] = max(hi.get(r, -9), p.y)
    bm = bmesh.new(); bm.from_mesh(me); cn = bm.verts.layers.float_vector.new('cn'); uv = bm.loops.layers.uv.active; bm.verts.ensure_lookup_table(); names = [m.name.split('.')[0] for m in me.materials]
    for poly in me.polygons:
        for i, li in zip(poly.vertices, poly.loop_indices): bm.verts[i][cn] = M.to_3x3() @ Vector(me.corner_normals[li].vector)
    for v in bm.verts: v.co = co[v.index]
    drop = [f for f in bm.faces if (lo[find(f.verts[0].index)] + hi[find(f.verts[0].index)]) / 2 > -.30]; harness = names.index('harness')
    for f in bm.faces:
        n = names[f.material_index]
        if n == 'lamp_brake': f.material_index = harness                          # the bottle is red paint, not a lamp
        if n not in ('interior', 'dash', 'metal_bright'): continue
        for lp in f.loops:
            c = lp.vert.co; lp[uv].uv = MP['silver'] if n == 'metal_bright' else (c.x / .55, FLOCK[1] + (FLOCK[3] - FLOCK[1]) * (.1 + .8 * abs((c.z * 4) % 2 - 1)))
    bmesh.ops.delete(bm, geom=drop, context='FACES'); out = bpy.data.meshes.new('kept'); bm.to_mesh(out); bm.free(); used = names
    if out.uv_layers[0].name != 'UVMap': out.uv_layers[0].name = 'UVMap'
    for a in [a.name for a in out.color_attributes]: out.color_attributes.remove(out.color_attributes[a])
    for n in used: out.materials.append(get_mat(n))
    body.add_part('interior', out); print('kept', len(out.polygons), 'of', len(me.polygons))


def shade(objs, others):
    """vertex colours: how much sky each point sees, no mud, worn edges. The driver is not there in the cockpit view and the gloves move: they shade only a quarter as much."""
    skip = {'glass', 'lamp_glass', 'visor', 'mesh'}; groups = {}
    for name, ob in list(others.items()) + list(objs.items()):
        me = ob.data; M = ob.matrix_world; bad = {i for i, m in enumerate(me.materials) if m.name.split('.')[0] in skip}; groups[name] = ([M @ v.co for v in me.vertices], [tuple(p.vertices) for p in me.polygons if p.material_index not in bad])
    def tree(names):
        V, F = [], []
        for n in names: v, f = groups[n]; o = len(V); V += v; F += [tuple(o + i for i in q) for q in f]
        return BVHTree.FromPolygons(V, F)
    every = tree(groups); free = tree([n for n in groups if n not in ('hands', 'crew_driver')]); own = tree([n for n in groups if n != 'crew_driver'])
    dirs = [(math.sqrt((k + .5) / 32) * math.cos(2.399963 * k), math.sqrt((k + .5) / 32) * math.sin(2.399963 * k), math.sqrt(1 - (k + .5) / 32)) for k in range(32)]; MAXD = .55
    for node, ob in objs.items():
        me = ob.data; M = ob.matrix_world; Q = M.to_3x3(); col = np.ones((len(me.vertices), 4), np.float32); lit = {i for p in me.polygons if me.materials[p.material_index].name == 'dash' and (Q @ p.normal).y < -.7 for i in p.vertices}; soft = own if node == 'hands' else free
        nor = np.zeros((len(me.vertices), 3)); 
        for p in me.polygons:
            for i, li in zip(p.vertices, p.loop_indices): nor[i] = me.corner_normals[li].vector
        bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
        for i, v in enumerate(me.vertices):
            n = (Q @ Vector(nor[i])).normalized(); a = Vector((0, 0, 1)) if abs(n.z) < .9 else Vector((1, 0, 0)); t = a.cross(n).normalized(); u = n.cross(t); o = M @ v.co + n * .0025; occ = 0.0
            for k, (x, y, z) in enumerate(dirs):
                hit = (soft if k % 4 else every).ray_cast(o, t * x + u * y + n * z, MAXD)
                if hit[0] is not None: occ += 1 - .6 * hit[3] / MAXD
            ao = 1 - occ / 32; e = bm.verts[i].link_edges; cv = sum((v.co - q.other_vert(bm.verts[i]).co).normalized().dot(v.normal) for q in e if q.calc_length() > 1e-6) / max(len(e), 1); col[i] = (max(ao, .9) if i in lit else max(0, min(1, ao)), 0, max(0, min(1, cv * 2.2 + .08)), 1)
        bm.free(); ca = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER'); li = np.zeros(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li); ca.data.foreach_set('color', col[li].ravel()); me.color_attributes.active_color = ca; me.color_attributes.render_color_index = list(me.color_attributes).index(ca)


def main(base, out):
    t0 = time.time(); bpy.ops.import_scene.gltf(filepath=base); old = {o.name.split('.')[0]: o for o in bpy.data.objects if o.type == 'MESH'}; bpy.context.view_layer.update(); V, F = [], []
    for n in ('body', 'glass', 'bonnet'):
        o = old[n]; k = len(V); V += [o.matrix_world @ v.co for v in o.data.vertices]; F += [tuple(k + i for i in p.vertices) for p in o.data.polygons]
    body.MASTER['gh'] = body.MASTER['low'] = (BVHTree.FromPolygons(V, F),)
    keep(old['interior']); b = MB('interior'); dashboard(b); cage(b); ceiling(b); mirror_inside(b); doors(b); floor(b); b.done(sharp=40); steering_wheel(); needles(); hands()
    objs = {}
    for n in NODES: old[n].name = 'old_' + n; objs[n] = body.assemble(n, NODE_MATRIX.get(n, (0, 0, 0)))
    bpy.context.view_layer.update(); print('built %.1fs' % (time.time() - t0)); shade(objs, {n: o for n, o in old.items() if n not in NODES}); print('shaded %.1fs' % (time.time() - t0))
    for n in NODES: bpy.data.objects.remove(old[n])
    for m in bpy.data.materials:
        if m.name == 'metal_bright': m.name = 'metal_sheet'                       # the outside keeps its own bright metal
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs.values(): o.select_set(True)
    bpy.context.view_layer.objects.active = objs['interior']
    kw = dict(filepath=out, export_format='GLB', use_selection=True, export_yup=True, export_apply=False, export_normals=True, export_tangents=False, export_materials='EXPORT', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True, export_texcoords=True, export_animations=False, export_skins=False, export_morph=False, export_cameras=False, export_lights=False, export_extras=False, export_image_format='NONE', export_try_sparse_sk=False, export_shared_accessors=False)
    known = bpy.ops.export_scene.gltf.get_rna_type().properties.keys(); bpy.ops.export_scene.gltf(**{k: v for k, v in kw.items() if k in known})
    for n, o in objs.items(): print(n, sum(len(p.vertices) - 2 for p in o.data.polygons))


if __name__ == '__main__': main(*[os.path.abspath(a) for a in ARGS[:2]])
