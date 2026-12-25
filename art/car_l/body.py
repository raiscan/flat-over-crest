"""Collects the parts of every node and joins them into one object."""
import bpy, bmesh
from mathutils import Vector, Matrix
from common import get_mat
PARTS, ORIGIN = {}, {}                                                       # node -> list of meshes; node -> point or 4x4 matrix


def add_part(node, me): PARTS.setdefault(node, []).append(me)


def assemble(node):
    """one object with the normals from the vertex layer 'cn'"""
    bm = bmesh.new(); cnl = bm.verts.layers.float_vector.new('cn'); bm.loops.layers.uv.new('UVMap'); bm.faces.layers.int.new('tier'); mats = []
    for me in PARTS[node]:
        n0 = len(bm.faces); bm.from_mesh(me); bm.faces.ensure_lookup_table(); remap = {}
        for i in sorted({f.material_index for f in bm.faces[n0:]}):
            m = me.materials[i].name
            if m not in mats: mats.append(m)
            remap[i] = mats.index(m)
        for f in bm.faces[n0:]: f.material_index = remap[f.material_index]; f.smooth = True
    org = ORIGIN.get(node, (0, 0, 0)); M = org if isinstance(org, Matrix) else Matrix.Translation(Vector(org)); Mi = M.inverted(); R = Mi.to_3x3(); cnl = bm.verts.layers.float_vector.get('cn')
    for v in bm.verts: v.co = Mi @ v.co; v[cnl] = R @ Vector(v[cnl])
    bm.normal_update(); me = bpy.data.meshes.new(node); bm.to_mesh(me); ns = []
    for v in bm.verts: n = Vector(v[cnl]); ns.append(tuple(n.normalized()) if n.length > 1e-6 else tuple(v.normal))
    bm.free()
    for m in mats: me.materials.append(get_mat(m))
    me.normals_split_custom_set_from_vertices(ns); ob = bpy.data.objects.new(node, me); ob.matrix_world = M; bpy.context.scene.collection.objects.link(ob); return ob
