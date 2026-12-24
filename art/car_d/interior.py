"""Cabin of the Saetta Dorata: lining, floor, doors, seats, cage behind the crew, the crew. The driver's place itself: cabin.py."""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix
import design as D
import body
from builder import *
from common import cut_iso, sstep
from parts import frame, hexa, top, side_x, Mside, TAU, loft_closed, badge

fl = float
DRV_X = 0.36
import cabin as CB
from cabin import KB, panel, wrap_last, HUB, COL, RIM, IP, HIDE, ALC, CARB, UL, UA, UC
from kit import stitch as thread_, tubeuv, smooth
NODE_MATRIX = {}
IPAL = {'black': IP['black'], 'gold': IP['gold'], 'red': IP['red'], 'alu': IP['alu'], 'paper': IP['paper']}
I_CARBON = CARB
SPAL = {'suit': (.25, .25), 'black': (.75, .125), 'gold': (.75, .375)}

def liner(b):
    src = body.MASTER['gh_ob'].data
    bm = bmesh.new(); bm.from_mesh(src)
    rg = bm.faces.layers.int.get('reg')
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().y < -.74], context='FACES')
    fs = lambda co: body._fsg(co.y, co.z) - .004
    fw = lambda co: body.f_screen(co) - .004
    for f, k in ((fs, 2), (fw, 1)):
        cut_iso(bm, f, [q for q in bm.faces if q[rg] == k and (k == 2 or q.calc_center_median().y > 0)])
        bmesh.ops.delete(bm, geom=[q for q in bm.faces if q[rg] == k and (k == 2 or q.calc_center_median().y > 0) and f(q.calc_center_median()) < 0], context='FACES')
    bm.normal_update()
    nrm = {v: v.normal.copy() for v in bm.verts}; orig = {v: v.co.copy() for v in bm.verts}
    bl = [(e.link_loops[0].vert, e.link_loops[0].link_loop_next.vert) for e in bm.edges if e.is_boundary and e.verts[0].co.z > .84]
    for v in bm.verts:
        v.co = v.co - nrm[v] * (.0125 + .0095 * fl(sstep(-.05, -.20, orig[v].y)) - .0060 * fl(sstep(-.05, .02, orig[v].y)) * (1 - fl(sstep(.15, .22, orig[v].y))) * fl(sstep(.84, .95, nrm[v].z)))      # thinnest over the driver's head
    for a, c in bl:
        va = bm.verts.new(orig[a] - nrm[a] * .0035); vc = bm.verts.new(orig[c] - nrm[c] * .0035)
        bm.faces.new([c, a, va, vc])
    for f in bm.faces:
        f.normal_flip()
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    me = bpy.data.meshes.new('t'); bm.to_mesh(me); bm.free()
    from common import get_mat
    ob = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(ob)
    md = ob.modifiers.new('d', 'DECIMATE'); md.ratio = .45
    dg = bpy.context.evaluated_depsgraph_get(); m2 = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); bpy.data.objects.remove(ob)
    while len(m2.materials):
        m2.materials.pop()
    b.bm.from_mesh(m2); b.adopt()
    for f in b.last:
        f.material_index = b.mi('interior'); f.smooth = True
    wrap_last(b, ALC, UA, 1, 0)
    side = [f for f in b.last if abs(f.normal.x) > .75]; keep = b.last; b.last = side; wrap_last(b, ALC, UA, 1, 2); b.last = keep


def stitch(b, pts, up=(0, 0, 1), step=.014, l=.008, r=.0011):
    """a run of gold stitches along a polyline"""
    pts = [Vector(p) for p in pts]; d = 0.0
    for p, q in zip(pts[:-1], pts[1:]):
        L = (q - p).length; t = (q - p).normalized()
        n = max(1, int(L / step))
        for k in range(n):
            c = p + t * (L * (k + .5) / n)
            b.bar([c - t * l / 2, c + t * l / 2], r * 2.6, r * 1.6, 'interior', up=up, caps=False); b.pal(IPAL['gold'])


def cabin(b):
    # floor, tunnel, bulkheads
    P = [[(x, y, z) for x, z in ((-.80, .225), (-.45, .220), (-.13, .220), (-.115, .400), (.115, .400), (.13, .220), (.45, .220), (.80, .225))] for y in (-.70, -.2, .4, 1.02)]
    panel(b, P, ALC, UA, (0, 0, 1))
    P = [[(x, y, z) for x in (-.80, 0, .80)] for y, z in ((.86, .22), (1.05, .42), (1.05, .78))]
    panel(b, P, ALC, UA, (0, -1, .1))
    P = [[(x * w, y, z) for x in (-1, -.5, 0, .5, 1)] for y, z, w in ((-.62, .22, .76), (-.655, .50, .755), (-.68, .78, .765), (-.695, .92, .715), (-.705, 1.04, .605), (-.71, 1.145, .515))]
    panel(b, P, ALC, UA, (0, 1, .1))
    b.quad([(-.30, -.685, .93), (.30, -.685, .93), (.26, -.692, 1.08), (-.26, -.692, 1.08)], 'interior').pal(IPAL['black'])
    stitch(b, [(-.30, -.683, .925), (.30, -.683, .925)], up=(0, 1, 0)); stitch(b, [(-.26, -.690, 1.085), (.26, -.690, 1.085)], up=(0, 1, 0))
    for sx in (-1, 1):
        # wheel boxes in the footwell, door cards with six-sided panels, pull strap
        b.box((.30, .52, .42), T(sx * .70, 1.16, .43), 'interior', bevel=.05); wrap_last(b, ALC, UA, 1, 2)
        # the card follows the door skin and stays clear of the scoop floor
        xw = lambda y, z: fl(D.W4X(y)) - max(.100, fl(D.scoop_depth(y)) + .034) - .06 * fl(sstep(.6, .25, z)) - .02 * (z > .8)
        # the card belongs to the door: it swings up with it, together with the faces that close the edge of the door
        bd = KB('door_FR' if sx > 0 else 'door_FL'); inward = lambda c, sx=sx: Vector((-sx, 0, .05)); CB.door_frame(bd, sx)
        yf = lambda z: .775 + .035 * (1 - abs(z - .56) / .32); yr = lambda z: -.498 - .115 * (z - .245) / .615
        zs = (.262, .34, .52, .70, .84); tt = np.linspace(0, 1, 9)
        P = [[(sx * xw(yf(z) + (yr(z) - yf(z)) * t, z), yf(z) + (yr(z) - yf(z)) * t, z) for t in tt] for z in zs]
        panel(bd, P, ALC, UA, inward)
        loop = [P[-1][0]] + [r[0] for r in P[::-1][1:]] + P[0][1:] + [r[-1] for r in P[1:]]
        fine = []                                              # small steps: the skin has a ledge at the sill and a hollow behind
        for p, q in zip(loop, loop[1:]):
            m = max(1, int(math.dist(p, q) / .018)); fine += [tuple(p[k] + (q[k] - p[k]) * i / m for k in range(3)) for i in range(m)]
        loop = fine + [loop[-1]]
        def rim_(p):
            w = min(side_x(sx, p[1] + dy, p[2] + dz) or abs(p[0]) + .03 for dy in (-.015, 0, .015) for dz in (-.016, 0, .016))
            return (sx * max(w - .012, abs(p[0]) + .002), p[1], p[2])
        rows = [loop, [rim_(p) for p in loop]]
        bd.grid(rows, 'trim'); bd.bm.normal_update()
        mid = Vector((sx * .85, .10, .55)); f = bd.last[2]
        if (f.calc_center_median() - mid).dot(f.normal) < 0:
            bd.flip_last()
        # fixed jambs behind the front and the rear edge of the door
        for y0, y1 in ((.90, .73), (-.46, -.655)):
            J = [[(sx * (xw(y, z) + .020), y, min(z, .795)) for y in (y0, y1)] for z in zs]
            panel(b, J, ALC, UA, inward)
        M = lambda y, z, o=.0: frame(Vector((0, -sx, 0)) if sx > 0 else Vector((0, 1, 0)), Vector((0, 0, 1)), Vector((-sx, 0, 0)), (sx * (xw(y, z) - o), y, z))
        # carbon insert with a gold edge, a leather pad above it, a strap to pull
        o = [(-.33, -.10), (-.38, .0), (-.30, .095), (.26, .125), (.34, .02), (.27, -.10)]; Mc = M(.12, .56, .004); q = CB.soft(o, .018)
        CB.slab(bd, Mc, q, 0, .0110, 'interior', None, bevel=.0040, steps=3); wrap_last(bd, CARB, UC, 1, 2)
        bd.tube([Mc @ Vector((x, z, .0100)) for x, z in q + q[:1]], .0016, 'metal_bright', segs=5, caps=False).pal(CB.MP['gold'])
        yy = np.linspace(.735, -.56, 15); pad = [[(sx * (xw(y, .835) - h), y, z + .012 * (y < .5) * 0) for y in yy] for z, h in ((.846, -.004), (.848, .010), (.840, .022), (.822, .028), (.800, .026), (.782, .014), (.776, -.002))]
        panel(bd, pad, HIDE, UL, lambda c, sx=sx: Vector((-sx, 0, .7)) if c.z > .815 else Vector((-sx, 0, -.4)))
        thread_(bd, [Vector(p) + Vector((-sx * .0005, 0, .0004)) for p in pad[2]], (-sx, 0, .8), step=.0084, l=.0054, w=.0015, h=.0009); thread_(bd, [Vector(p) + Vector((-sx * .0005, 0, -.0002)) for p in pad[4]], (-sx, 0, -.2), step=.0084, l=.0054, w=.0015, h=.0009)
        bd.bar([M(.40, .700, .010) @ Vector((0, 0, 0)), M(.33, .668, .036) @ Vector((0, 0, 0)), M(.22, .655, .046) @ Vector((0, 0, 0)), M(.11, .668, .036) @ Vector((0, 0, 0)), M(.05, .700, .010) @ Vector((0, 0, 0))], .026, .0045, 'interior', up=(sx, 0, 0)).pal(IPAL['gold'])
        bd.done(sharp=35)
    # covered starter switch in red, as in a fighter
    b.prism([(-.016, -.028), (.016, -.028), (.016, .020), (-.016, .020)], T(0, .335, .425) @ RX(-.5), .018, 'interior', bevel=.004).pal(IPAL['red'])
    # levers, pedals
    b.box((.17, .55, .012), T(0, .02, .407), 'interior', bevel=.004); wrap_last(b, CARB, UC, 0, 1)
    b.tube([(.075, .235, .41), (.080, .220, .60)], .012, 'metal_bright', segs=10); b.tube([(.080, .222, .575), (.082, .214, .690)], .0175, 'interior', segs=12).pal(IPAL['black'])
    b.prism(hexa(.017, 0), T(.082, .214, .690), .006, 'rim', bevel=.001)
    b.box((.09, .15, .045), T(.075, .245, .425), 'metal_dark', bevel=.01)
    for k in range(3):
        b.prism(hexa(.016, 0), T(-.055, .10 + .055 * k, .412), .008, 'rim', bevel=.002)
    for k, px in enumerate((.235, .345, .465)):
        b.box((.058 if k < 2 else .042, .010, .078 if k < 2 else .13), T(px, .900, .345) @ RX(-.45), 'metal_bright', bevel=.003)
        b.tube([(px, .905, .36), (px, .965, .52)], .008, 'metal_dark', segs=6)
        for j in range(3):
            b.hexnut(.006, .003, T(px, .8935 - .0, .325 + .02 * j) @ RX(-.45) @ Z2Yn, 'metal_dark')
    b.box((.30, .01, .22), T(-DRV_X, .84, .345) @ RX(-.85), 'metal_bright')
    b.cyl(.055, .055, .30, T(-.36, .245, .285) @ Z2X, 'interior', segs=18).pal(IPAL['red']); b.cyl(.018, .012, .05, T(-.185, .245, .285) @ Z2X, 'metal_dark', segs=10)
    seats(b)
    cage(b)


SEAT = [(.285, .335, .185, .035), (.17, .335, .200, .060), (.02, .305, .212, .085), (-.13, .285, .216, .095), (-.225, .320, .214, .098), (-.285, .405, .212, .100),
        (-.325, .530, .214, .095), (-.360, .665, .226, .090), (-.390, .775, .230, .080), (-.412, .860, .180, .045), (-.430, .940, .150, .055), (-.440, 1.020, .142, .060), (-.445, 1.065, .120, .040)]


def seats(b):
    S = np.array(SEAT); s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(S[:, 0]), np.diff(S[:, 1])))])
    from common import Spline
    q = np.linspace(0, s[-1], 34); C = [Spline(s, S[:, k])(q) for k in range(4)]
    ty, tz = np.gradient(C[0]), np.gradient(C[1]); L = np.hypot(ty, tz); ny, nz = tz / L, -ty / L         # towards the driver: forward / up
    ny, nz = -ny * 0 + tz / L, -ty / L
    us = [-1, -.96, -.86, -.70, -.45, -.2, 0, .2, .45, .70, .86, .96, 1]
    for sx in (-1, 1):
        x = sx * DRV_X
        P, B = [], []
        for i in range(len(q)):
            row, bk = [], []
            for u in us:
                h = C[3][i] * abs(u) ** 3.2 - (.030 if abs(u) == 1 else 0)
                row.append((x + u * C[2][i], C[0][i] + ny[i] * h, C[1][i] + nz[i] * h))
                h2 = -.045 * (1 - abs(u) ** 6) + (C[3][i] - .030) * abs(u) ** 6
                bk.append((x + u * (C[2][i] + .006), C[0][i] + ny[i] * h2, C[1][i] + nz[i] * h2))
            P.append(row); B.append(bk)
        kb = KB('interior'); panel(kb, P, ALC, UA, lambda c: Vector((0, .30, 1.05)) - Vector((0, c.y, c.z))); CB.hexes(kb, P); kb.done(sharp=60)
        for G, mat in ((B, 'interior'),):
            b.grid(G, mat)
            for f in b.last:
                for lp in f.loops:
                    pass
            # uv along the seat
            b.bm.verts.ensure_lookup_table()
            uv = {}
            for i, r in enumerate(G):
                for j, p in enumerate(r):
                    uv[(round(p[0], 5), round(p[1], 5), round(p[2], 5))] = (us[j] * .24, q[i])
            for f in b.last:
                for lp in f.loops:
                    c = lp.vert.co; k = uv.get((round(c.x, 5), round(c.y, 5), round(c.z, 5)), (0, 0))
                    lp[b.uv].uv = (.05 + .4 * (k[0] + .24), CARB[1] + (CARB[3] - CARB[1]) * k[1] / 1.3)
            b.bm.normal_update()
            f = b.last[len(b.last) // 2]; want = Vector((0, 1, .3)) if mat == 'fabric' else Vector((0, -1, -.3))
            g = sum((f.normal.dot(want) for f in b.last), 0.0)
            if g < 0:
                b.flip_last()
        # rolled edge with gold piping, harness slots, badge in the head rest
        for j in (0, -1):
            b.tube([Vector(r[j]) for r in P[::1]], .0055, 'interior', segs=6).pal(IPAL['gold'])
        for s2 in (-1, 1):
            i = 24; p = Vector(P[i][6]) + Vector((s2 * .070, .003, 0))
            b.prism(hexa(.030, 0, 1, .55), frame(Vector((1, 0, 0)), Vector((0, .12, 1)).normalized(), Vector((0, 1, -.12)).normalized(), p + Vector((0, -.002, 0))), .004, 'metal_dark', bevel=.001)
            b.box((.03, .46, .05), T(x + s2 * .16, -.03, .25), 'metal_dark')
        p = Vector(P[29][6]); badge(b, p + Vector((0, .0065, .001)), (0, 1, .10), .8)


def cage(b):
    R = .0205
    rz = lambda x, y: top(x, y, 0, 'gh')[0].z - .036
    for sx in (-1, 1):
        ht = Vector((sx * .505, -.600, rz(.505, -.600))); 
        b.tube([(sx * .72, -.600, .225), (sx * .715, -.600, .80), (sx * .635, -.600, 1.00), ht, (sx * .28, -.600, rz(.28, -.6)), (0, -.600, rz(0, -.6))], R, 'cage', segs=10)
        b.tube([(sx * .745, .80, .225), (sx * .745, .785, .62), (sx * .735, .765, .775)], .0175, 'cage', segs=10)
        kb = KB('interior'); at = CB.pillar(kb, sx)
        b.tube([Vector((sx * .500, -.25, rz(.50, -.25))).lerp(ht, .72), ht], R, 'cage', segs=14)
        # padding where heads could touch
        q = [Vector(at), Vector((sx * .500, -.25, rz(.50, -.25))), Vector(ht)]
        r_ = smooth([q[0], q[0].lerp(q[1], .5) + Vector((0, 0, .004)), q[1], q[1].lerp(q[2], .80)], 12); tubeuv(kb, r_, .0215, rect=ALC, ulen=UA, segs=14); kb.done(sharp=60)
        b.tube([(sx * .745, .78, .30), (sx * .755, .10, .50), (sx * .722, -.600, .68)], R * .9, 'cage', segs=14)
        b.tube([(sx * .745, .77, .66), (sx * .755, .10, .50), (sx * .722, -.600, .30)], R * .9, 'cage', segs=14)
        for p, d in (((sx * .72, -.600, .235), (0, 0, 1)), ((sx * .745, .80, .235), (0, 0, 1))):
            b.box((.09, .09, .006), T(p), 'metal_dark')
    b.tube([(-.715, -.61, .72), (.715, -.61, .72)], R, 'cage', segs=10)
    b.tube([(-.715, -.605, .28), (.480, -.605, rz(.48, -.6))], R * .9, 'cage', segs=8)


def fist(b, hand, dirn, sx, M):
    """fist round the rim: palm, four finger rolls, thumb, cuff"""
    z = COL.normalized(); x = Vector((1, 0, 0)); y = z.cross(x)
    b.sphere(1.0, frame(x, y, z, hand + x * sx * .010 + z * .010), 'suit', u=14, v=10, scale=(.030, .046, .026)).pal(SPAL['black'])
    for k in range(4):
        yy = .030 - .020 * k
        c = [hand + y * yy + x * sx * .020 + z * .020, hand + y * yy - x * sx * .010 + z * .026, hand + y * yy - x * sx * .026 + z * .004, hand + y * yy - x * sx * .012 - z * .020]
        b.tube(c, .0108, 'suit', segs=8, scale=[1, 1.05, 1, .8]).pal(SPAL['black'])
        b.box((.010, .012, .004), frame(x, y, z, c[0].lerp(c[1], .5) + z * .010), 'suit', bevel=.001).pal(SPAL['gold'])
    b.tube([hand - y * .012 + x * sx * .012 + z * .022, hand + y * .020 - x * sx * .012 + z * .030, hand + y * .046 - x * sx * .022 + z * .020], .0115, 'suit', segs=8, scale=[1.1, 1, .8]).pal(SPAL['black'])


def person(node, x, driver):
    b = MB(node)
    hip = Vector((x, -.10, .385)); sh = Vector((x, -.265, .755)); head = Vector((x, -.115 + (.040 if driver else 0), .955))
    NODE_MATRIX[node] = T(hip); su = SPAL['suit']
    b.tube([hip + Vector((0, .02, -.03)), hip + Vector((0, -.04, .13)), (hip + sh) / 2 + Vector((0, 0, .06)), sh + Vector((0, 0, -.03)), sh + Vector((0, .03, .05))], 1.0, 'suit', segs=16, squash=(.180, .112), scale=[.9, .95, 1.0, 1.05, .6]).pal(su)
    b.tube([sh + Vector((0, .03, .02)), head + Vector((0, -.01, -.10))], .062, 'suit', segs=12).pal(SPAL['black'])
    Mh = T(head) @ RX(-.04)
    b.sphere(1.0, Mh, 'helmet', u=32, v=22, scale=(.128, .150, .138))
    for f in b.last:
        c = Mh.inverted() @ f.calc_center_median(); k = (abs(c.x) / .128) ** 2
        if c.y > .035 and -.034 - .012 * k < c.z < .052 - .024 * k:
            f.material_index = b.mi('visor')
    b.bar([Mh @ Vector((sx, .146 if sx == 0 else .10, z)) for sx, z in ((-.09, .062), (0, .070), (.09, .062))], .050, .006, 'helmet', up=(0, .4, 1))
    b.box((.10, .05, .045), Mh @ T(0, .118, -.075), 'helmet', bevel=.018)
    s1 = -1 if driver else 1
    b.tube([head + Vector((s1 * .126, .02, -.05)), head + Vector((s1 * .085, .13, -.075)), head + Vector((s1 * .02, .165, -.072))], .004, 'metal_dark', segs=6)
    for s2 in (-1, 1):
        shj = sh + Vector((s2 * .185, .01, -.015))
        if driver:
            hand = NODE_MATRIX['steering_wheel'] @ Vector((s2 * RIM * .985, .010, 0)); elbow = Vector((x + s2 * .265, .120, .585))
        else:
            hand = Vector((x + s2 * .11, .235, .585)); elbow = Vector((x + s2 * .255, -.03, .545))
        d = (elbow - hand).normalized()
        b.tube([shj, (shj + elbow) / 2 + Vector((s2 * .012, 0, 0)), elbow], .054, 'suit', segs=12, scale=[1.12, 1, .9]).pal(su)
        b.tube([elbow, (elbow + hand) / 2, hand + d * .075], .046, 'suit', segs=12, scale=[1, .92, .8]).pal(su)
        b.tube([hand + d * .10, hand + d * .02], .036, 'suit', segs=10, scale=[1.1, .9]).pal(SPAL['black'])
        if driver:
            fist(b, hand, d, s2, None)
        else:
            b.sphere(1.0, T(hand), 'suit', u=10, v=8, scale=(.036, .05, .034)).pal(SPAL['black'])
        hj = hip + Vector((s2 * .095, 0, 0)); knee = Vector((x + s2 * .125, .345, .485)); foot = Vector((x + s2 * .10, .800, .320))
        b.tube([hj, (hj + knee) / 2, knee], .080, 'suit', segs=12, scale=[1.1, 1, .82]).pal(su)
        b.tube([knee, (knee + foot) / 2, foot], .062, 'suit', segs=12, scale=[1, .88, .72]).pal(su)
        b.box((.085, .10, .20), T(foot + Vector((0, .03, .03))) @ RX(-.6), 'suit', bevel=.02).pal(SPAL['black'])
        # gold piping down the arm, harness
        b.tube([shj + Vector((s2 * .040, .035, .02)), (shj + elbow) / 2 + Vector((s2 * .055, .030, 0)), elbow + Vector((s2 * .040, .025, 0))], .006, 'suit', segs=6).pal(SPAL['gold'])
        buckle = hip + Vector((0, .115, .075))
        b.tube([Vector((x + s2 * .07, -.415, .80)), sh + Vector((s2 * .078, 0, .078)), sh + Vector((s2 * .072, .115, -.03)), (hip + sh) / 2 + Vector((s2 * .05, .125, .02)), buckle], 1.0, 'harness', segs=6, squash=(.027, .005))
        b.tube([buckle, hip + Vector((s2 * .13, .09, .045)), hip + Vector((s2 * .205, -.04, -.03))], 1.0, 'harness', segs=6, squash=(.027, .005))
    b.lathe([(.032, -.008), (.032, .008), (.026, .012), (.0004, .012)], T(hip + Vector((0, .125, .075))) @ Z2Y, 'metal_bright', segs=6)
    if not driver:
        b.box((.24, .010, .19), T(x, .265, .600) @ RX(-1.05), 'interior').pal(IPAL['paper'])
    b.done(sharp=50)


def build_all():
    b = KB('interior')
    liner(b); cabin(b)
    b.done(sharp=38)
    k = KB('interior', lambda c: Vector((0, 0, .80)) - c)
    CB.dashboard(k); CB.window_frame(k); CB.mirror_inside(k)
    k.done(sharp=40)
    CB.steering_wheel(NODE_MATRIX); CB.needles(NODE_MATRIX); CB.hands()
    person('crew_driver', DRV_X, True); person('crew_codriver', -DRV_X, False)
