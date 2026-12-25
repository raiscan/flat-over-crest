"""Small mesh builder for detail parts. Every part ends up as a mesh with 'cn' normals and a 'UVMap'."""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix
from common import get_mat
import body

RX = lambda a: Matrix.Rotation(a, 4, 'X')
RY = lambda a: Matrix.Rotation(a, 4, 'Y')
RZ = lambda a: Matrix.Rotation(a, 4, 'Z')
T = lambda *v: Matrix.Translation(Vector(v[0]) if len(v) == 1 else Vector(v))
Z2Y = RX(-math.pi / 2)      # local Z -> world +Y
Z2X = RY(math.pi / 2)       # local Z -> world +X


def align_z(d):
    """Rotation matrix taking local Z to direction d."""
    return Vector(d).normalized().to_track_quat('Z', 'Y').to_matrix().to_4x4()


def spine_rule(c):
    """Exterior parts face away from the car's spine."""
    return Vector((c.x, c.y - max(-1.5, min(1.4, c.y)), c.z - 0.55))


def cabin_rule(c):
    return Vector((0.0, -0.25, 0.95)) - c


def lamp_rule(c):
    return Vector(((1.0 if c.x > 0 else -1.0) * 0.35, 1.0 if c.y > 0 else -1.0, 0.0))


def under_rule(c):
    yw = 1.3675 if c.y > 0 else -1.3675
    if abs(c.x) > 0.40 and math.hypot(c.y - yw, c.z - 0.335) < 0.52:
        return Vector(((0.80 if c.x > 0 else -0.80), yw, 0.335)) - c
    return Vector((0, 0, -1))


ORIENT = {'interior': cabin_rule, 'lamps': lamp_rule, 'underbody': under_rule, 'wheel': None, 'caliper': None,
          'crew': None, 'hands': None, 'steering': None, 'needle': None, 'wiper': None, 'mirror': None, 'flap': None}


class MB:
    def __init__(s, node):
        s.bm = bmesh.new(); s.node = node; s.mats = []
        s.uv = s.bm.loops.layers.uv.new('UVMap')
        s.born = s.bm.faces.layers.int.new('born')
        s.anc = s.bm.verts.layers.float_vector.new('anc'); s.ancn = s.bm.verts.layers.float_vector.new('ancn')
        s.fixed = s.bm.faces.layers.int.new('fixed')
        s.last = []

    def anchor_last(s, fn):
        """Paint anchor for the last primitive: fn(co) -> (position, normal) used to look up the livery."""
        for v in set(v for f in s.last for v in f.verts):
            p, n = fn(v.co)
            v[s.anc] = p; v[s.ancn] = n
        return s

    def orient_last(s, fn):
        """Make every face of the last primitive face the way fn(centre) points."""
        for f in s.last:
            f.normal_update()
            if f.normal.dot(fn(f.calc_center_median())) < 0:
                f.normal_flip()
            f[s.fixed] = 1
        return s

    def orient_islands(s):
        """Winding must agree with the side a surface is seen from (lighting, occlusion bake, culling):
        closed shells face outward, open sheets follow the node's rule by majority."""
        bm = s.bm
        rule = ORIENT.get(s.node, ORIENT.get(s.node.split('_')[0], spine_rule))
        seen = set()
        for f0 in list(bm.faces):
            if f0 in seen:
                continue
            isl = [f0]; seen.add(f0); stack = [f0]
            while stack:
                f = stack.pop()
                for e in f.edges:
                    for g in e.link_faces:
                        if g not in seen:
                            seen.add(g); isl.append(g); stack.append(g)
            if any(f[s.fixed] for f in isl):
                continue
            if all(len(e.link_faces) == 2 for f in isl for e in f.edges):
                bmesh.ops.recalc_face_normals(bm, faces=isl)
                continue
            if rule is None:
                continue
            tot = 0.0; area = 0.0
            for f in isl:
                f.normal_update()
                a = f.calc_area(); area += a
                d = rule(f.calc_center_median())
                if d is not None and d.length > 1e-9:
                    tot += f.normal.dot(d.normalized()) * a
            if tot < -0.15 * area:
                for f in isl:
                    f.normal_flip()

    def mi(s, name):
        if name not in s.mats:
            s.mats.append(name)
        return s.mats.index(name)

    def adopt(s):
        """Collect faces made since the last primitive (bmesh reuses freed slots, so order is not creation order)."""
        born = s.born
        s.last = [f for f in s.bm.faces if f[born] == 0]
        for f in s.last:
            f[born] = 1
        return s.last

    def _run(s, fn, mat):
        fn()
        s.adopt()
        i = s.mi(mat)
        for f in s.last:
            f.material_index = i; f.smooth = True
        return s

    def box(s, size, M, mat, bevel=0.0, seg=2):
        def fn():
            r = bmesh.ops.create_cube(s.bm, size=1.0, matrix=M @ Matrix.Diagonal((size[0], size[1], size[2], 1)))
            if bevel:
                es = list(set(e for v in r['verts'] for e in v.link_edges))
                bmesh.ops.bevel(s.bm, geom=es, offset=bevel, segments=seg, profile=0.5, affect='EDGES')
        return s._run(fn, mat)

    def cyl(s, r1, r2, depth, M, mat, segs=24, caps=True):
        return s._run(lambda: bmesh.ops.create_cone(s.bm, cap_ends=caps, cap_tris=False, segments=segs,
                                                    radius1=r1, radius2=r2, depth=depth, matrix=M), mat)

    def sphere(s, r, M, mat, u=16, v=10, scale=(1, 1, 1)):
        return s._run(lambda: bmesh.ops.create_uvsphere(s.bm, u_segments=u, v_segments=v, radius=r,
                                                        matrix=M @ Matrix.Diagonal((*scale, 1))), mat)

    def lathe(s, prof, M, mat, segs=32, uvrect=None, mats=None):
        """prof: list of (r, z). Revolved about local Z. mats: optional per-segment material names."""
        def fn():
            rings = []
            for r, z in prof:
                ring = []
                for k in range(segs):
                    a = 2 * math.pi * k / segs
                    ring.append(s.bm.verts.new(M @ Vector((r * math.cos(a), r * math.sin(a), z))))
                rings.append(ring)
            L = [0.0]
            for i in range(1, len(prof)):
                L.append(L[-1] + math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]))
            for i in range(len(prof) - 1):
                for k in range(segs):
                    k2 = (k + 1) % segs
                    try:
                        f = s.bm.faces.new([rings[i][k], rings[i][k2], rings[i + 1][k2], rings[i + 1][k]])
                    except ValueError:
                        continue
                    if mats:
                        f.material_index = s.mi(mats[i])
                    if uvrect:
                        u0, v0, u1, v1 = uvrect
                        us = [k / segs, (k + 1) / segs, (k + 1) / segs, k / segs]
                        vs = [L[i] / L[-1], L[i] / L[-1], L[i + 1] / L[-1], L[i + 1] / L[-1]]
                        for lp, uu, vv in zip(f.loops, us, vs):
                            lp[s.uv].uv = (u0 + (u1 - u0) * uu, v0 + (v1 - v0) * vv)
        s._run(fn, mat)
        return s

    def tube(s, pts, r, mat, segs=8, caps=True, scale=None, squash=None):
        """Sweep a circle (or squashed ellipse (a,b)) along a polyline."""
        pts = [Vector(p) for p in pts]
        def fn():
            rings = []
            n = len(pts)
            prev_u = None
            for i, p in enumerate(pts):
                t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
                if prev_u is None:
                    a = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
                    u = (a - t * a.dot(t)).normalized()
                else:
                    u = (prev_u - t * prev_u.dot(t)).normalized()
                prev_u = u
                w = t.cross(u)
                rr = r * (scale[i] if scale else 1.0)
                ra, rb = (rr, rr) if not squash else (rr * squash[0], rr * squash[1])
                rings.append([s.bm.verts.new(p + u * ra * math.cos(2 * math.pi * k / segs) + w * rb * math.sin(2 * math.pi * k / segs))
                              for k in range(segs)])
            for i in range(n - 1):
                for k in range(segs):
                    k2 = (k + 1) % segs
                    s.bm.faces.new([rings[i][k], rings[i][k2], rings[i + 1][k2], rings[i + 1][k]])
            if caps:
                s.bm.faces.new(rings[0][::-1]); s.bm.faces.new(rings[-1])
            s.bm.normal_update()
            f0 = rings[0][0].link_faces[0] if rings[0][0].link_faces else None
            walls = [f for v in rings[0] for f in v.link_faces if len(f.verts) == 4]
            if walls:
                f0 = walls[0]; f0.normal_update()
                mid = (pts[0] + pts[1]) * 0.5
                if f0.normal.dot(f0.calc_center_median() - mid) < 0:
                    for f in set(f for ring in rings for v in ring for f in v.link_faces):
                        f.normal_flip()
        return s._run(fn, mat)

    def quad(s, pts, mat, uvs=None):
        def fn():
            f = s.bm.faces.new([s.bm.verts.new(Vector(p)) for p in pts])
            if uvs:
                for lp, uvc in zip(f.loops, uvs):
                    lp[s.uv].uv = uvc
        return s._run(fn, mat)

    def grid(s, P, mat, uvfn=None):
        """P: 2D list of points [rows][cols]."""
        def fn():
            vs = [[s.bm.verts.new(Vector(p)) for p in row] for row in P]
            for i in range(len(P) - 1):
                for j in range(len(P[0]) - 1):
                    f = s.bm.faces.new([vs[i][j], vs[i][j + 1], vs[i + 1][j + 1], vs[i + 1][j]])
                    if uvfn:
                        for lp in f.loops:
                            lp[s.uv].uv = uvfn(lp.vert.co)
        return s._run(fn, mat)

    def flip_last(s):
        for f in s.last:
            f.normal_flip()
        return s

    def pal(s, uv):
        """Point every loop of the last primitive at one palette texel."""
        for f in s.last:
            for lp in f.loops:
                lp[s.uv].uv = uv
        return s

    def planar(s, rect, ax='z', flip=False):
        """Planar-project the last primitive into a uv rect."""
        cs = [lp.vert.co for f in s.last for lp in f.loops]
        ia, ib = {'x': (1, 2), 'y': (0, 2), 'z': (0, 1)}[ax]
        a0 = min(c[ia] for c in cs); a1 = max(c[ia] for c in cs)
        b0 = min(c[ib] for c in cs); b1 = max(c[ib] for c in cs)
        u0, v0, u1, v1 = rect
        for f in s.last:
            for lp in f.loops:
                c = lp.vert.co
                uu = (c[ia] - a0) / max(a1 - a0, 1e-9); vv = (c[ib] - b0) / max(b1 - b0, 1e-9)
                if flip:
                    uu = 1 - uu
                lp[s.uv].uv = (u0 + (u1 - u0) * uu, v0 + (v1 - v0) * vv)
        return s

    def move_last(s, M):
        vs = set(v for f in s.last for v in f.verts)
        for v in vs:
            v.co = M @ v.co
        return s

    def done(s, sharp=40.0, node=None, weighted=False):
        bm = s.bm
        s.orient_islands()
        bm.normal_update()
        ca = math.radians(sharp)
        es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > ca]
        if es:
            bmesh.ops.split_edges(bm, edges=es)
        bm.normal_update()
        cn = bm.verts.layers.float_vector.new('cn')
        for v in bm.verts:
            v[cn] = v.normal
            if weighted and v.link_faces:                # big faces stay flat, the narrow bevels carry the rounding
                n = Vector((0, 0, 0))
                for f in v.link_faces: n += f.normal * f.calc_area()
                if n.length > 1e-12: v[cn] = n.normalized()
        me = bpy.data.meshes.new(node or s.node)
        bm.to_mesh(me); bm.free()
        for m in s.mats:
            me.materials.append(get_mat(m))
        body.add_part(node or s.node, me)
        return me


def ray(mk, o, d):
    bvh = body.MASTER[mk][0]
    loc, nor, idx, dist = bvh.ray_cast(Vector(o), Vector(d))
    return loc, nor


def front_pt(x, z, back=0.0):
    loc, nor = ray('low', (x, 5, z), (0, -1, 0))
    if loc is None:
        return None, None
    return loc + Vector((0, -back, 0)), nor


def rear_pt(x, z, back=0.0):
    loc, nor = ray('low', (x, -5, z), (0, 1, 0))
    if loc is None:
        return None, None
    return loc + Vector((0, back, 0)), nor


def side_pt(sx, y, z, mk='low'):
    loc, nor = ray(mk, (sx * 5, y, z), (-sx, 0, 0))
    return loc, nor


def top_pt(x, y, mk='low'):
    loc, nor = ray(mk, (x, y, 5), (0, 0, -1))
    return loc, nor
