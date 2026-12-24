"""Cabin of the Brenta Lama: tight and plain. A brushed metal panel with eight round dials, a small thick wheel, dark lining as thin as the pillars allow, a helmet in the pocket of each door.
Built with the furniture of art/cockpit/kit.py; its pictures: cabin_tex.py."""
import bpy, bmesh, math, sys, os
import numpy as np
from mathutils import Vector, Matrix
import design as D
import body, masters
from builder import *
from common import cut_iso, sstep, get_mat, decimated
from parts import top, side_x
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'cockpit'))
from kit import *

fl = float
DRV_X = .32
EYE = Vector((DRV_X, -.02, .95))                            # cockpit camera, Blender axes (game: eye .32 .90 .02, the camera adds .05)
HUB = Vector((DRV_X, .352, .678)); TILT = 23
COL = Vector((0, -math.cos(rad(TILT)), math.sin(rad(TILT))))
WHEEL = frame(Vector((1, 0, 0)), Vector((0, math.sin(rad(TILT)), math.cos(rad(TILT)))), COL, HUB)          # x right, y up, z towards the driver
RIM, RT = .1580, .0170                                      # small and thick
NODE_MATRIX = {}
SPAL = {'suit': (.25, .25), 'black': (.75, .125), 'green': (.75, .375)}
SU = ((SUEDE[0] + SUEDE[2]) / 2, (SUEDE[1] + SUEDE[3]) / 2)
D_SM6 = D_SM + [px(512, 512, 768, 768, 0), px(768, 512, 1024, 768, 0)]
t_ = lambda R: [list(r) for r in zip(*R)]


class KB(MB):
    """the builder with what the kit needs: faces told which way to look, open sheets turned by a rule"""
    def __init__(s, node, rule=None):
        super().__init__(node); s.fixed = s.bm.faces.layers.int.new('fixed'); s.rule = rule

    def orient_last(s, fn):
        for f in s.last:
            f.normal_update()
            if f.normal.dot(fn(f.calc_center_median())) < 0: f.normal_flip()
            f[s.fixed] = 1
        return s

    def done(s, sharp=40.0, node=None):
        bm = s.bm; seen = set()
        for f0 in list(bm.faces):
            if f0 in seen: continue
            isl = [f0]; seen.add(f0)
            for f in isl:
                for e in f.edges:
                    for g in e.link_faces:
                        if g not in seen: seen.add(g); isl.append(g)
            if any(f[s.fixed] for f in isl): continue
            if all(len(e.link_faces) == 2 for f in isl for e in f.edges): bmesh.ops.recalc_face_normals(bm, faces=isl); continue
            if s.rule is None: continue
            t = 0.0
            for f in isl: f.normal_update(); t += f.normal.dot(s.rule(f.calc_center_median()).normalized()) * f.calc_area()
            if t < 0:
                for f in isl: f.normal_flip()
        return super().done(sharp, node)


INWARD = lambda c: Vector((0, -.05, .78)) - c
def foot_x(y):
    """half width of the glasshouse at its foot, beside the seats"""
    F = [p for p in masters.FOOT if p[0] > .3]; q = sorted((p[1], p[0]) for p in F); return fl(np.interp(y, [a for a, _ in q], [b for _, b in q]))


def skin(x, y, gap):
    """highest place for a part of the cabin: under the glass or under the bodywork"""
    p, n = top(x, y, 0, 'gh') if abs(x) < foot_x(y) - .004 and y < body.foot_y(x) - .002 else top(x, y, 0, 'low'); return p.z - gap


# ------------------------------------------------------------------ lining
def liner(b):
    bm = bmesh.new(); bm.from_mesh(body.MASTER['gh_ob'].data); rg = bm.faces.layers.int.get('reg')
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().y < -.580], context='FACES')
    for fn, pred in ((body.f_screen, lambda c: body.visor(c)[0] < body.ap() + .05), (body.f_side, lambda c: body.visor(c)[0] > body.ap() - .05)):
        g = lambda co, fn=fn: fn(co) + .002
        cut_iso(bm, g, [f for f in bm.faces if f[rg] == 2 and pred(f.calc_center_median())])
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f[rg] == 2 and pred(f.calc_center_median()) and g(f.calc_center_median()) < 0], context='FACES')
    bm.normal_update(); nrm = {v: v.normal.copy() for v in bm.verts}; orig = {v: v.co.copy() for v in bm.verts}
    bl = [(e.link_loops[0].vert, e.link_loops[0].link_loop_next.vert) for e in bm.edges if e.is_boundary and min(e.verts[0].co.y, e.verts[1].co.y) > -.555 and max(body.visor(e.verts[0].co)[1], body.visor(e.verts[1].co)[1]) < .6]
    for v in bm.verts: v.co = v.co - nrm[v] * (.0105 + .006 * fl(sstep(-.10, -.25, orig[v].y)))
    for a, c in bl:                                         # the cut edge folds back to the glass
        va = bm.verts.new(orig[a] - nrm[a] * .0035); vc = bm.verts.new(orig[c] - nrm[c] * .0035); bm.faces.new([c, a, va, vc])
    for f in bm.faces: f.normal_flip()
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); me = bpy.data.meshes.new('t'); bm.to_mesh(me); bm.free(); me = decimated(me, .34); me.materials.clear()
    for v in me.vertices:                                   # nothing of the lining may come through the roof at its rear seam
        if v.co.y < -.45 and abs(v.co.x) < foot_x(v.co.y) - .10: v.co.z = min(v.co.z, skin(v.co.x, v.co.y, .009))
    b.bm.from_mesh(me); b.adopt()
    for f in b.last:
        f.material_index = b.mi('interior'); f.smooth = True; roof = abs(f.normal.z) > .7; f[b.fixed] = 1
        for lp in f.loops: c = lp.vert.co; t = (c.x + .7) / 1.4 if roof else (c.z - .70) / .45; lp[b.uv].uv = (c.y / .55 + (.4 if roof else 0), SUEDE[1] + (SUEDE[3] - SUEDE[1]) * min(1, max(0, abs((t * 2.6) % 2 - 1))))


# ------------------------------------------------------------------ tub: floor, bulkheads, pedals, levers, seats
def tub(b):
    su = lambda P, want, u=.55: sheet(b, P, rect=SUEDE, ulen=u, want=want, fit=True)
    prof = [(-.755, .300), (-.700, .206), (-.40, .200), (-.105, .200), (-.090, .330), (.090, .330), (.105, .200), (.40, .200), (.700, .206), (.755, .300)]
    su([[(x, y, z) for x, z in prof] for y in (-.60, -.2, .25, .690)], (0, 0, 1)); su([[(max(-.40, min(.40, x)), y, z if abs(x) < .5 else .200) for x, z in prof[2:-2]] for y in (.690, .98)], (0, 0, 1))
    su([[(x, y, z) for x in (-.40, 0, .40)] for y, z in ((.98, .2), (.98, .45), (.90, .655))], (0, -1, 0))
    for sx in (-1, 1):                                      # wheel boxes
        su([[(sx * x, .690, z) for x in (.40, .58, .755)] for z in (.2, .45, .70)], (0, -1, 0)); su([[(sx * .40, y, min(z, skin(.40, y, .030))) for y in (.690, .98)] for z in (.2, .45, .70)], (-sx, 0, 0))
    # behind the seats: wall, shelf edge, small black window to the engine
    w = lambda z: (.690 if z < .72 else foot_x(-.60) - .052 - .150 * max(0, z - .755) / .31)
    su([[(w(z) * k, -.600 - .02 * (z > .74), min(z, skin(w(z) * k, -.61, .016))) for k in (-1, -.5, 0, .5, 1)] for z in (.20, .45, .72, .80, .90, .99, 1.060)], (0, 1, 0))
    slab(b, facing((0, -.6165, .925), 0) @ RY(math.pi), rounded(.82, .17, .03), -.001, .006, 'interior', IP['black'], bevel=.003)
    # pedals, footrest, levers
    for x, w_, h in ((.215, .052, .075), (.315, .052, .075), (.420, .040, .125)):
        slab(b, T(x, .720, .335) @ RX(math.pi / 2 - .42), rounded(w_, h, .006), -.004, .004, 'metal_bright', MP['silver'], bevel=.001); b.tube([(x, .728, .35), (x, .80, .52)], .007, 'metal_dark', segs=6)
        for k in (-.022, 0, .022): b.box((w_ * .8, .004, .005), T(x, .713 + k * .40, .336 + k), 'interior').pal(IP['black'])
    sheet(b, [[(x, y, z) for x in (-.40, -.32, -.20)] for y, z in ((.66, .215), (.74, .36))], 'metal_bright', BRUSHED, .3, want=(0, -1, .6))
    slab(b, T(.010, .150, .331), rounded(.150, .300, .02), -.002, .006, 'metal_bright', None, bevel=.002, rect=BRUSHED, ulen=.36)
    b.lathe([(.040, 0), (.036, .012), (.026, .030), (.020, .034)], T(.030, .235, .336), 'interior', segs=20).pal(IP['black']); b.tube([(.030, .235, .35), (.040, .215, .560)], .0085, 'metal_bright', segs=10).pal(MP['chrome'])
    b.sphere(.0255, T(.041, .213, .578), 'interior', u=18, v=12).pal(IP['black']); b.lathe([(.0125, 0), (.0110, .0022), (.0004, .0030)], T(.0405, .2135, .6025), 'interior', segs=14).pal(IP['cream'])
    b.tube([(-.045, .02, .35), (-.045, .185, .455)], .010, 'metal_bright', segs=10); tubeuv(b, [(-.045, .125, .417), (-.045, .200, .4645)], .0150, ulen=.25, segs=12)
    b.cyl(.052, .052, .28, T(-.32, .300, .262) @ Z2X, 'interior', segs=18).pal(IP['red']); b.cyl(.018, .012, .05, T(-.160, .300, .262) @ Z2X, 'metal_dark', segs=10)
    for y in (.23, .37): b.lathe([(.0535, -.008), (.0545, -.008), (.0545, .008), (.0535, .008)], T(-.32 + (y - .30) * 1.2, .300, .262) @ Z2X, 'metal_bright', segs=18)
    b.bm.verts.ensure_lookup_table(); n0 = len(b.bm.verts)
    for sx in (-1, 1): bucket(b, sx * DRV_X, QUILT, LEATHER, IP['cream'], .52, shell=IP['dark'])
    b.bm.verts.ensure_lookup_table()
    for v in b.bm.verts[n0:]: v.co = (v.co.x, v.co.y + .205, .338 + (v.co.z - .405) * .955)
    for sx in (-1, 1):
        for s2 in (-1, 1): b.box((.028, .42, .09), T(sx * DRV_X + s2 * .165, -.02, .245), 'metal_dark')


# ------------------------------------------------------------------ the driver's place
YF = lambda x: .508 - .085 * (abs(x) / .70) ** 2.4                          # the board in plan: its ends come round to the driver
BROW = lambda x: math.exp(-((x - DRV_X) / .155) ** 4)
CREST = lambda x: .780 + .012 * BROW(x) - .066 * fl(sstep(.47, .64, abs(x)))
ZLOW = .6440; FT = math.tan(rad(12))


def board(x, z, tilt=12):
    a = abs(x) / .70; slope = -.085 * 2.4 / .70 * a ** 1.4 * (1 if x > 0 else -1); return facing((x, YF(x) - (.755 - z) * FT, z), tilt, math.degrees(math.atan(slope)))


BIG = .0455; SMALL = .0285
DIALS = {'needle_rpm': (DRV_X - .0560, .7035, BIG), 'needle_speed': (DRV_X + .0560, .7035, BIG)}          # x, z, radius
SMALLS = [(.1690, 0, 118), (.0960, 1, 60), (.0230, 3, 95), (-.0500, 2, 25), (.4710, 4, 72), (.5440, 5, 105)]   # x, picture, needle


def dashboard(b):
    xs = np.concatenate([np.linspace(-.700, .08, 25), np.linspace(.11, .55, 23), np.linspace(.575, .700, 8)]); far, roll, face_, low, belly = [], [], [], [], []
    for x in xs:
        y0, c = YF(x), CREST(x); br = BROW(x); g = abs(x) < .585; yg = body.foot_y(x) - .012 if g else y0 + .10; yg = max(yg, y0 + .075); m = y0 + .050; lim = lambda y, z: min(z, skin(x, y, .013))
        zg = lim(yg, c - .035); far.append([(x, yg, zg), (x, yg - .02, lim(yg - .02, zg + (c - zg) * .3)), (x, (yg + m) / 2, lim((yg + m) / 2, zg + (c - zg) * .75)), (x, m + .012, lim(m + .012, c - .006)), (x, m, lim(m, c - .0045))])
        n = .010 * br; pr = [(m, c - .0045), (m - .004, c - .0070), (m - .008, c - .0030), (.030, c), (.010, c + .0010), (-.010 - n, c - .0025), (-.024 - n, c - .0105), (-.0300 - n, c - .0200), (-.027 - n, c - .0290), (-.013, c - .0330), (.004, c - .0335)]
        roll.append([(x, (y if y > .3 else y0 + y), lim(y if y > .3 else y0 + y, z)) for y, z in pr])
        zt = min(c, skin(x, y0, .013)) - .0315; face_.append([tuple(board(x, z).translation) for z in np.linspace(zt, ZLOW - .002, 5)])
        yb = YF(x) - (.755 - ZLOW) * FT; low.append([(x, yb + dy, ZLOW + dz) for dy, dz in ((.002, 0), (-.009, .0040), (-.019, .0016), (-.0250, -.0070), (-.0240, -.0170), (-.0150, -.0245), (0, -.0265))])
        belly.append([(x, yb + dy, ZLOW + dz) for dy, dz in ((0, -.0265), (.030, -.036), (.055, -.070), (.080, -.150), (.100, -.225))])
    sheet(b, t_(far), rect=SUEDE, ulen=.55, want=lambda c: Vector((0, -.4, 1))); sheet(b, t_(roll), rect=LEATHER, ulen=.30, want=lambda c: Vector((0, -.6, 1)) if c.z > CREST(c.x) - .017 else Vector((0, -1, -.35)))
    sheet(b, t_(face_), 'metal_bright', BRUSHED, ulen=.42, want=lambda c: Vector((0, -1, .2)))                     # the brushed board
    sheet(b, t_(low), rect=LEATHER, ulen=.30, want=lambda c: c - Vector((c.x, YF(c.x) - .030, ZLOW - .012))); sheet(b, t_(belly), rect=SUEDE, ulen=.55, want=lambda c: Vector((0, -1, -.3)))
    stitch(b, [Vector(r[3]) + Vector((0, .004, .0006)) for r in roll][2:-2], (0, 0, 1), step=.0088); stitch(b, [Vector(r[6]) + Vector((0, -.0004, .0004)) for r in roll][2:-2], (0, -.8, .6), step=.0088)
    stitch(b, [Vector(r[3]) + Vector((0, -.0006, 0)) for r in low][2:-2], (0, -1, .15), step=.0088)
    # eight round dials
    for k, rect in (('needle_rpm', D_TACH), ('needle_speed', D_SPEED)): x, z, r = DIALS[k]; dial(b, board(x, z), r, rect, ring='chrome', segs=48, depth=.013)
    for x, p, turn in SMALLS: M = board(x, .7110); dial(b, M, SMALL, D_SM6[p], ring='chrome', segs=34, depth=.009); needle(b, M, SMALL, turn, DP['orange'], hub='black', wide=.0026, lift=.0032)
    # warning lamps between them, starter, choke and light pulls under the small dials
    for x, c in ((.1325, 'green'), (.0595, 'orange'), (-.0135, 'red'), (.5075, 'green')): b.lathe([(.0052, -.001), (.0052, .0022), (.0042, .0032), (.0034, .0032)], board(x, .7480), 'metal_bright', segs=14).pal(MP['chrome']); b.lathe([(.0036, .0020), (.0030, .0046), (.0004, .0054)], board(x, .7480), 'dash', segs=12).pal(DP[c])
    for k, x in enumerate((.1690, .1325, .0960, .0595)):
        M = board(x, .6620); b.lathe([(.0070, 0), (.0070, .003), (.0035, .004), (.0035, .012)], M, 'metal_bright', segs=12).pal(MP['silver']); b.lathe([(.0060, .010), (.0085, .013), (.0085, .018), (.0070, .0205), (.0004, .0212)], M, 'interior', segs=16).pal(IP['black' if k else 'red'])
    M = board(-.030, .6640); b.lathe([(.0150, -.001), (.0150, .0030), (.0130, .0050), (.0112, .0040), (.0112, .001)], M, 'metal_bright', segs=24).pal(MP['chrome']); b.lathe([(.0108, 0), (.0106, .0070), (.0098, .0080), (.0092, .0082)], M, 'dash', segs=20).pal(DP['red']); disc(b, M, .0093, D_START, .0082, 20)
    # the co-driver's side: name plate, grab bar, fuses, scrutineer's label, vents
    M = board(-.190, .7020); slab(b, M, rounded(.170, .0600, .004), -.001, .0022, 'metal_bright', MP['silver'], bevel=.0008); plate(b, M @ T(0, 0, .0025), .164, .0547, D_PLAQUE)
    M = board(-.505, .7010); slab(b, M, rounded(.112, .040, .003), -.001, .0016, 'interior', IP['black'], bevel=.0006); plate(b, M @ T(0, 0, .0019), .108, .036, D_LABEL2)
    P = [board(x, .6980) @ Vector((0, 0, h)) for x, h in ((-.435, 0), (-.432, .020), (-.416, .031), (-.316, .031), (-.300, .020), (-.297, 0))]; tubeuv(b, smooth(P, 22), .0088, ulen=.25, segs=10)
    for q in (P[0], P[-1]): b.lathe([(.0155, -.004), (.0155, .003), (.0115, .006), (.0095, .006)], T(q) @ align_z(board(-.36, .70).to_3x3() @ Vector((0, 0, 1))), 'metal_bright', segs=16).pal(MP['silver'])
    for x in (.632, -.632): vent(b, board(x, .6900), .0250, ring='silver', slats=4)
    for x in (-.675, -.575, -.435 - .02, -.275, -.095, .2125, .4270, .585, .675):
        for z in (.6540, min(CREST(x), .775) - .0420): screw(b, board(x, z), .0032, 'silver', (x * 900 + z * 4000) % 180)
    # switches on a small tilted console
    M = facing((.020, .4350, .6130), 34); slab(b, M, [(x * 1.03, y * 1.08) for x, y in ((-.140, -.040), (.140, -.040), (.133, .034), (-.133, .034))], -.045, .004, 'interior', None, bevel=.009, rect=LEATHER, ulen=.30, steps=4)
    slab(b, M @ T(0, 0, .0035), rounded(.256, .066, .006), -.001, .0022, 'metal_bright', None, bevel=.0010, rect=BRUSHED, ulen=.42); plate(b, M @ T(0, -.0205, .0061), .240, .0195, D_LABELS)
    for k in range(6): toggle(b, M @ T(-.100 + .040 * k, .0060, .0055), up=k in (0, 1, 3), metal='silver', guard='silver' if k == 0 else None, s=1.10)
    for sx in (-1, 1):
        for sy in (-1, 1): screw(b, M @ T(sx * .1215, sy * .0265, .0057), .0026, 'silver', 25 + 40 * sx * sy)
    # column, stalks
    b.lathe([(.028, -.030), (.032, -.045), (.034, -.090), (.037, -.150)], WHEEL, 'interior', segs=20).pal(IP['black'])
    for sx, dz in ((-1, .004), (1, .004)):
        p = [Vector((sx * .030, dz, -.062)), Vector((sx * .075, dz + .012, -.058)), Vector((sx * .112, dz + .018, -.050))]; b.tube([WHEEL @ q for q in p], .0030, 'metal_bright', segs=8).pal(MP['silver']); b.tube([WHEEL @ (p[1].lerp(p[2], q)) for q in (.55, .62, 1.0, 1.42, 1.50)], .0064, 'interior', segs=10, scale=[.6, .95, 1.0, 1.05, .5]).pal(IP['black'])


# ------------------------------------------------------------------ doors: rail, hollow card, pocket with a helmet
def doors():
    for tag, sx in (('door_FL', -1), ('door_FR', 1)):
        b = KB(tag, INWARD); ys = np.linspace(.470, -.560, 17); rail, card = [], []
        wall = lambda y, z: (side_x(sx, y, z) or .79) - .034
        for y in ys:
            xg = min(foot_x(y), .742); z0 = min(fl(D.topz(xg, y)), .765) - .012
            rail.append([(sx * (xg + dx), y, z0 + dz) for dx, dz in ((-.002, -.006), (-.012, .003), (-.028, .006), (-.041, .002), (-.050, -.010), (-.050, -.027), (-.042, -.040))])
            card.append([(sx * (xg - .044), y, z0 - .040), (sx * (xg - .046), y, z0 - .050), (sx * (wall(y, .60) - .012), y, .615), (sx * wall(y, .50), y, .500), (sx * wall(y, .38), y, .380), (sx * (wall(y, .28) - .010), y, .262)])
        sheet(b, t_(rail), rect=SUEDE, ulen=.55, want=lambda c: Vector((-sx, 0, 1.2))); sheet(b, t_(card), rect=LEATHER, ulen=.40, want=lambda c: Vector((-sx, 0, 0)), fit=True)
        for q in (0, -1):                                   # the ends of the card run out to the edge of the door
            e = card[q]; b.grid([[Vector(p) for p in e], [Vector((sx * (abs(p[0]) + .026), p[1] + (.006 if q == 0 else -.006), p[2])) for p in e]], 'interior').orient_last(lambda c, q=q: Vector((0, -1 if q == 0 else 1, 0))).pal(IP['black'])
        stitch(b, [Vector(r[4]) + Vector((-sx * .0004, 0, .004)) for r in rail], (-sx, 0, .5), step=.0088)
        # pocket: a bowed wall with a padded lip, deep enough for a helmet
        yy = np.linspace(.420, -.250, 19); bow = lambda y: .150 * max(0, 1 - abs((y - .085) / .345) ** 3.4); ztop = lambda y: .455 + .045 * ((.085 - y) / .335)
        W_ = [[(sx * (wall(y, z) - .004 - bow(y) * (.80 + .20 * k)), y, z) for y in yy] for k in (0, .5, 1) for z in (.262 + (.0 if k == 0 else 1) * 0,)]
        rows = [[(sx * (wall(y, .40) - .004 - bow(y) * (.78 + .22 * k)), y, .262 + (ztop(y) - .262) * k) for y in yy] for k in (0, .25, .5, .75, 1)]
        sheet(b, rows, rect=QUILT, ulen=.52, want=lambda c: Vector((-sx, 0, 0)), fit=True); inn = [[(p[0] + sx * .010, p[1], p[2]) for p in r] for r in rows]; b.grid(inn, 'interior').orient_last(lambda c: Vector((sx, 0, 0))).pal(IP['black'])
        lip = [Vector(p) + Vector((sx * .005, 0, .002)) for p in rows[-1]]; tubeuv(b, lip, .0085, ulen=.25, segs=10); stitch(b, [p + Vector((-sx * .0086, 0, .0008)) for p in lip[1:-1]], (-sx, 0, .1), step=.0088)
        # the helmet in it, visor up
        Mh = T(sx * .640, .110, .455) @ RZ(sx * .5) @ RX(.25); b.sphere(1.0, Mh, 'helmet', u=26, v=18, scale=(.108, .128, .116)); n = Mh.to_3x3()
        for f in b.last:
            c = Mh.inverted() @ f.calc_center_median()
            if c.y > .030 and -.030 < c.z < .040: f.material_index = b.mi('visor')
        b.lathe([(.0004, .1175), (.004, .1175), (.004, .1155)], Mh, 'interior', segs=8)
        # handle, strap, window crank
        q = [Vector((sx * (wall(y, .575) - .012 - h), y, .592)) for y, h in ((-.300, 0), (-.306, .022), (-.330, .032), (-.420, .032), (-.444, .022), (-.450, 0))]; tubeuv(b, smooth(q, 20), .0090, ulen=.25, segs=10)
        M = frame(Vector((0, -sx, 0)), Vector((0, 0, 1)), Vector((-sx, 0, 0)), (sx * (foot_x(.33) - .050), .330, .672)); M = M if M.determinant() > 0 else frame(Vector((0, sx, 0)), Vector((0, 0, 1)), Vector((-sx, 0, 0)), (sx * (foot_x(.33) - .050), .330, .672))
        b.lathe([(.019, -.012), (.019, .003), (.014, .006), (.0004, .007)], M, 'metal_bright', segs=20).pal(MP['silver']); b.bar([M @ Vector(p) for p in ((0, 0, .008), (.030, -.012, .012), (.058, -.020, .012))], .011, .005, 'metal_bright', up=tuple(M.to_3x3() @ Vector((0, 0, 1)))).pal(MP['silver']); b.sphere(.0085, M @ T(.058, -.020, .020), 'interior', u=12, v=8).pal(IP['black'])
        b.done(sharp=40)


def cage(b):
    R = .0190; P0, P1, tg, _ = masters.GEN['pillar']; gv = body.MASTER['gh'][0]
    def off(p, d):
        loc, n, i, _ = gv.find_nearest(p); n = n if n.dot(loc - Vector((0, 0, .8))) > 0 else -n; return loc - n * d
    rz = lambda x, y: top(x, y, 0, 'gh')[0].z - .034; YH = -.505
    for sx in (-1, 1):
        m = lambda v: Vector((sx * v.x, v.y, v.z)); leg = [m(off(P0.lerp(P1, t) + tg * (.030 + .012 * t), .0305)) for t in np.linspace(.06, .97, 9)]         # behind the front pillar as the driver sees it
        ht = Vector((sx * .490, YH, rz(.490, YH))); at = Vector((sx * .492, -.120, rz(.492, -.120)))
        p = smooth([(sx * .690, .640, .225), (sx * .700, .620, .55), leg[0] + Vector((0, .010, -.060))] + leg + [at], 28); b.tube(p[:16], .0160, 'cage', segs=12); tubeuv(b, p[14:], .0205, rect=SUEDE, ulen=.55, segs=14)
        b.lathe([(.0165, -.004), (.0216, -.003), (.0222, 0), (.0216, .004), (.0165, .005)], T(Vector(p[14])) @ align_z(Vector(p[15]) - Vector(p[14])), 'metal_bright', segs=18).pal(MP['silver'])
        tubeuv(b, smooth([at, (sx * .492, -.30, rz(.492, -.30)), ht], 8), .0205, rect=SUEDE, ulen=.55, segs=14)
        b.tube(smooth([(sx * .680, YH, .215), (sx * .680, YH, .72), (sx * .600, YH, .93), ht, (sx * .25, YH, rz(.25, YH)), (0, YH, rz(0, YH))], 18), R, 'cage', segs=12)
        b.tube([(sx * .690, .600, .300), (sx * .700, .10, .285), (sx * .680, YH, .300)], R * .9, 'cage', segs=12)
        for q in ((sx * .690, .640, .212), (sx * .680, YH, .212)): b.box((.085, .085, .006), T(q), 'metal_dark')
    b.tube([(-.680, YH - .012, .655), (.680, YH - .012, .655)], R, 'cage', segs=12); b.tube([(-.680, YH, .25), (.470, YH, rz(.470, YH) - .01)], R * .9, 'cage', segs=12)


def mirror_inside(b):
    M = facing((.120, .264, .9985), -4.5, 21); w, h = .140, .040; o = rounded(w, h, .0190, 7); slab(b, M @ RY(math.pi), o, -.001, .018, 'interior', None, bevel=.011, rect=SUEDE, ulen=.55, steps=4)
    b.tube([M @ Vector((x, y, .0015)) for x, y in o + o[:1]], .0024, 'interior', segs=6, caps=False).pal(IP['black']); q = rounded(w - .004, h - .004, .0176, 7); n = M.to_3x3() @ Vector((0, 0, 1))
    b.grid([[M @ Vector((x * f, y * f, .0018 + .0022 * (1 - (x * f / w * 2) ** 2) * (1 - (y * f / h * 2) ** 2))) for x, y in q + q[:1]] for f in (1, .75, .5, .25, .001)], 'mirror').orient_last(lambda c: n)
    a = M @ Vector((0, .010, -.014)); p, n2 = top(.122, .150, 0, 'gh'); foot = p - n2 * .012; b.sphere(.0080, T(a), 'metal_bright', u=12, v=8).pal(MP['gun']); b.tube(smooth([a, a.lerp(foot, .5) + Vector((0, .006, .004)), foot], 8), .0040, 'metal_bright', segs=8).pal(MP['gun'])
    b.lathe([(.017, 0), (.017, .003), (.011, .006), (.0004, .0065)], T(foot) @ align_z(-n2), 'interior', segs=18).pal(IP['black'])


def steering_wheel():
    b = KB('steering_wheel'); M = WHEEL; NODE_MATRIX['steering_wheel'] = M; NODE_MATRIX['hands'] = M; at = lambda a, r=RIM, z=0.0: Vector((r * math.cos(rad(a)), r * math.sin(rad(a)), z))
    aa = np.linspace(0, 360, 73); tubeuv(b, [M @ at(a) for a in aa[:-1]], RT, ulen=.25, segs=16, up=COL, closed=True)          # thick black leather with a cream seam, a red band at the top
    stitch(b, [M @ at(a, RIM - RT * math.cos(.5), RT * math.sin(.5)) for a in np.linspace(0, 360, 150)], lambda c: (HUB - c).normalized() * .88 + COL * .48, step=.0062, l=.0050, w=.0016, h=.0009, slant=.9)
    b.lathe([(RT - .002, -.0085), (RT + .0010, -.0080), (RT + .0014, 0), (RT + .0010, .0080), (RT - .002, .0085)], M @ T(at(90)) @ align_z((1, 0, 0)), 'interior', segs=16).pal(IP['red'])
    for a in (0.0, 180.0, 270.0):                          # three flat spokes, each with one long slot, dished towards the dash
        P = []; rs = np.linspace(.028, RIM - .004, 12); zf = lambda r: -.0300 + .0300 * fl(sstep(.10, .98, (r - .030) / (RIM - .034))); Mi = M @ RZ(rad(a))
        for r in rs: w = .0175 - .0030 * (r - .028) / .12 + .007 * max(0, r - .128) / .03; P.append([Mi @ Vector((r, y, zf(r) + dz)) for y, dz in ((-w, -.0016), (-w, .0006), (-w + .0012, .0018), (0, .0020), (w - .0012, .0018), (w, .0006), (w, -.0016))])
        sheet(b, P, 'metal_bright', BRUSHED, ulen=.30, want=COL, swap=True); b.grid([[r[0], r[-1]] for r in P], 'metal_bright').orient_last(lambda c: -COL).pal(MP['gun'])
        o = [(x, y) for x, y in rounded(.062, .0135, .0066, 5)]; b.grid([[Mi @ Vector((.090 + x, y, zf(.090 + x) + .0025)) for x, y in o[6 * k:6 * k + 12]][:12] for k in (0,)] + [[Mi @ Vector((.090 + x, y, zf(.090 + x) + .0025)) for x, y in (o[12:] )][::-1][:12]], 'interior').orient_last(lambda c: COL).pal(IP['black'])
        rim_ = [Mi @ Vector((.090 + x, y, zf(.090 + x) + .0026)) for x, y in o]; b.tube(rim_ + rim_[:1], .0009, 'metal_bright', segs=5, caps=False).pal(MP['chrome'])
    b.lathe([(.0440, -.040), (.0455, -.030), (.0440, -.0250), (.0350, -.0230), (.0335, -.0190), (.0318, -.0180)], M, 'interior', segs=40).pal(IP['black'])
    for k in range(6): p = at(30 + 60 * k, .0395, -.0240); b.lathe([(.0030, 0), (.0030, .0018), (.0022, .0026), (.0012, .0026), (.0011, .0012), (.0002, .0012)], M @ T(p), 'metal_bright', segs=6).pal(MP['silver'])
    dome(b, M @ T(0, 0, -.0188), .0322, .0050, D_EMBLEM); b.lathe([(.042, -.039), (.030, -.042), (.030, -.066)], M, 'interior', segs=20).pal(IP['black'])
    b.done(sharp=40)


def needles():
    for node, (x, z, r) in DIALS.items():
        M = board(x, z); NODE_MATRIX[node] = M; b = KB(node); needle(b, M, r, 225, DP['orange'], hub='black', wide=.0034, lift=.0050); b.done(sharp=40)


GLOVES = dict(palm=('interior', LEATHER), back=('interior', TAN), pad=('interior', LEATHER), thread=IP['cream'], strap=('interior', IP['tan']), button='silver', band=SPAL['black'], sleeve=SPAL['suit'], stripe=SPAL['green'])


def hands():
    """black palms, cream backs, at ten to two; same origin and axes as the steering wheel"""
    b = KB('hands')
    for sx in (1, -1): glove(b, WHEEL, RIM, RT, sx, 22, Vector((DRV_X + sx * .270, -.075, .540)), GLOVES)
    b.done(sharp=50)


def fist(b, hand, sx):
    z = COL.normalized(); x = Vector((1, 0, 0)); y = z.cross(x); b.sphere(1.0, frame(x, y, z, hand + x * sx * .010 + z * .010), 'suit', u=14, v=10, scale=(.030, .046, .026)).pal(SPAL['black'])
    for k in range(4):
        yy = .030 - .020 * k; c = [hand + y * yy + x * sx * .020 + z * .020, hand + y * yy - x * sx * .010 + z * .026, hand + y * yy - x * sx * .026 + z * .004, hand + y * yy - x * sx * .012 - z * .020]; b.tube(c, .0108, 'suit', segs=8, scale=[1, 1.05, 1, .8]).pal(SPAL['black'])
    b.tube([hand - y * .012 + x * sx * .012 + z * .022, hand + y * .020 - x * sx * .012 + z * .030, hand + y * .046 - x * sx * .022 + z * .020], .0115, 'suit', segs=8, scale=[1.1, 1, .8]).pal(SPAL['black'])


def person(node, x, driver):
    b = KB(node); hip = Vector((x, -.165, .365)); sh = Vector((x, -.325, .735)); head = Vector((x, -.175 + (.035 if driver else 0), .932)); NODE_MATRIX[node] = T(hip); su = SPAL['suit']
    b.tube([hip + Vector((0, .02, -.03)), hip + Vector((0, -.04, .13)), (hip + sh) / 2 + Vector((0, 0, .06)), sh + Vector((0, 0, -.03)), sh + Vector((0, .03, .05))], 1.0, 'suit', segs=16, squash=(.172, .108), scale=[.9, .95, 1.0, 1.05, .6]).pal(su)
    b.tube([sh + Vector((0, .03, .02)), head + Vector((0, -.01, -.10))], .060, 'suit', segs=12).pal(SPAL['black']); Mh = T(head) @ RX(-.04); b.sphere(1.0, Mh, 'helmet', u=32, v=22, scale=(.122, .145, .133))
    for f in b.last:
        c = Mh.inverted() @ f.calc_center_median(); k = (abs(c.x) / .122) ** 2
        if c.y > .035 and -.034 - .012 * k < c.z < .052 - .024 * k: f.material_index = b.mi('visor')
    b.bar([Mh @ Vector((sx, .141 if sx == 0 else .097, z)) for sx, z in ((-.086, .060), (0, .068), (.086, .060))], .048, .006, 'helmet', up=(0, .4, 1)); b.box((.10, .05, .043), Mh @ T(0, .113, -.073), 'helmet', bevel=.018); s1 = -1 if driver else 1
    b.tube([head + Vector((s1 * .120, .02, -.05)), head + Vector((s1 * .080, .125, -.075)), head + Vector((s1 * .02, .158, -.072))], .004, 'metal_dark', segs=6)
    for s2 in (-1, 1):
        shj = sh + Vector((s2 * .175, .01, -.015))
        if driver: hand = WHEEL @ Vector((s2 * RIM * .985, .010, 0)); elbow = Vector((x + s2 * .245, .030, .560))
        else: hand = Vector((x + s2 * .11, .170, .560)); elbow = Vector((x + s2 * .240, -.09, .525))
        d = (elbow - hand).normalized(); b.tube([shj, (shj + elbow) / 2 + Vector((s2 * .012, 0, 0)), elbow], .052, 'suit', segs=12, scale=[1.12, 1, .9]).pal(su); b.tube([elbow, (elbow + hand) / 2, hand + d * .075], .044, 'suit', segs=12, scale=[1, .92, .8]).pal(su); b.tube([hand + d * .10, hand + d * .02], .035, 'suit', segs=10, scale=[1.1, .9]).pal(SPAL['black'])
        if driver: fist(b, hand, s2)
        else: b.sphere(1.0, T(hand), 'suit', u=10, v=8, scale=(.036, .05, .034)).pal(SPAL['black'])
        hj = hip + Vector((s2 * .092, 0, 0)); knee = Vector((x + s2 * .100, .270, .452)); foot = Vector((x + s2 * .085, .640, .290)); b.tube([hj, (hj + knee) / 2, knee], .078, 'suit', segs=12, scale=[1.1, 1, .82]).pal(su); b.tube([knee, (knee + foot) / 2, foot], .060, 'suit', segs=12, scale=[1, .88, .72]).pal(su); b.box((.080, .10, .19), T(foot + Vector((0, .02, .025))) @ RX(-.6), 'suit', bevel=.02).pal(SPAL['black'])
        b.tube([shj + Vector((s2 * .040, .035, .02)), (shj + elbow) / 2 + Vector((s2 * .053, .030, 0)), elbow + Vector((s2 * .040, .025, 0))], .010, 'suit', segs=6).pal(SPAL['green']); buckle = hip + Vector((0, .112, .075))
        b.tube([Vector((x + s2 * .07, -.440, .775)), sh + Vector((s2 * .078, 0, .078)), sh + Vector((s2 * .072, .112, -.03)), (hip + sh) / 2 + Vector((s2 * .05, .122, .02)), buckle], 1.0, 'harness', segs=6, squash=(.027, .005)); b.tube([buckle, hip + Vector((s2 * .13, .088, .045)), hip + Vector((s2 * .200, -.04, -.03))], 1.0, 'harness', segs=6, squash=(.027, .005))
    b.lathe([(.032, -.008), (.032, .008), (.026, .012), (.0004, .012)], T(hip + Vector((0, .122, .075))) @ Z2Y, 'metal_bright', segs=12)
    if not driver: b.box((.24, .010, .19), T(x, .200, .575) @ RX(-1.05), 'interior').pal(IP['paper'])
    b.done(sharp=50)


def build_all():
    b = KB('interior', INWARD); liner(b); tub(b); b.done(sharp=40)
    k = KB('interior', INWARD); dashboard(k); cage(k); mirror_inside(k); k.done(sharp=40)
    doors(); steering_wheel(); needles(); hands(); person('crew_driver', DRV_X, True); person('crew_codriver', -DRV_X, False)
