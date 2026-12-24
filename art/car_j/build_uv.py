"""Where every painted face looks into the atlas."""
import math
from mathutils import Vector
import layout


def hidden_ones(objs):
    """tells whether a place on the flank has another wall of the body in front of it: inside the scoops and behind the boxes over the wheels nothing may be printed, or half words would look out"""
    from mathutils.bvhtree import BVHTree; V, F = [], []
    for n, ob in objs.items():
        if n in ('body', 'bumper_F', 'bumper_R', 'door_RL', 'door_RR'): k = len(V); V += [ob.matrix_world @ v.co for v in ob.data.vertices]; F += [tuple(k + i for i in p.vertices) for p in ob.data.polygons]
    tree = BVHTree.FromPolygons(V, F)
    def hidden(q):
        if not ((0.88 < q[1] < 1.92 or -1.86 < q[1] < -0.44) and q[2] > 0.36 and abs(q[0]) > 0.5): return False
        d = Vector((1 if q[0] > 0 else -1, 0, 0)); return tree.ray_cast(Vector(q) + d * 0.004, d, 0.40)[0] is not None
    return hidden


def assign_paint_uv(objs):
    hidden = hidden_ones(objs)
    for node, ob in objs.items():
        me = ob.data
        pi = [i for i, m in enumerate(me.materials) if m.name == 'paint']
        if not pi:
            continue
        pi = pi[0]
        uv = me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap')
        M = ob.matrix_world; R = M.to_3x3()
        cn = me.corner_normals
        A = me.attributes.get('anc'); AN = me.attributes.get('ancn')
        for p in me.polygons:
            if p.material_index != pi:
                continue
            if p.loop_total and uv.data[p.loop_start].uv.x < -0.5:
                # explicit atlas coordinates were stored as (-1 - u, v) by the part builder
                for li in p.loop_indices:
                    q = uv.data[li].uv
                    uv.data[li].uv = (-1.0 - q.x, q.y)
                continue
            anchored = [vi for vi in p.vertices if AN is not None and Vector(AN.data[vi].vector).length > 0.5]
            if anchored:
                n = (R @ Vector(AN.data[anchored[0]].vector)).normalized()
            else:
                n = Vector((0, 0, 0))
                for li in p.loop_indices:
                    n += Vector(cn[li].vector)
                n = (R @ n)
                if n.length < 1e-6:
                    n = R @ p.normal
                n.normalize()
            pts = [M @ Vector(A.data[vi].vector) if anchored and vi in anchored else M @ me.vertices[vi].co for vi in p.vertices]
            mid = tuple(sum(pts, Vector()) / len(pts)); zmax = max(q.z for q in pts)
            inside = node in ('body', 'bumper_F', 'bumper_R', 'door_RL', 'door_RR') and hidden(mid)
            near = math.hypot(abs(mid[1]) - 1.315, mid[2] - 0.325) < 0.375; plain = (1 if mid[1] > 0 else 2) if inside and (near or abs(n.x) > 0.3) else 0
            for li, co in zip(p.loop_indices, pts):
                uv.data[li].uv = layout.SW[plain] if plain else layout.paint_uv(node, tuple(co), tuple(n), mid, zmax)
