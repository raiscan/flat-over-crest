"""Where every painted face looks into the atlas."""
from mathutils import Vector
import layout


def assign_paint_uv(objs):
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
            for li, co in zip(p.loop_indices, pts):
                uv.data[li].uv = layout.paint_uv(node, tuple(co), tuple(n), mid, zmax)
