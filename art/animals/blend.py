"""Blender's part of the work: fewer triangles for the bodies, small parts added, everything unwrapped. blender -b --factory-startup -P blend.py -- in.npz out.npz"""
import bpy, sys
import numpy as np
from math import radians

src, dst = sys.argv[sys.argv.index('--') + 1:][:2]
J = np.load(src)
out = {}


def make(V, T, name):
    m = bpy.data.meshes.new(name)
    m.vertices.add(len(V)); m.vertices.foreach_set('co', np.asarray(V, np.float32).ravel())
    m.loops.add(len(T) * 3); m.loops.foreach_set('vertex_index', np.asarray(T, np.int32).ravel())
    m.polygons.add(len(T)); m.polygons.foreach_set('loop_start', np.arange(len(T), dtype=np.int32) * 3)
    m.update(calc_edges=True); m.validate()
    o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o)
    return o


def arrays(m):
    m.calc_loop_triangles()
    V = np.zeros(len(m.vertices) * 3, np.float32); m.vertices.foreach_get('co', V)
    T = np.zeros(len(m.loop_triangles) * 3, np.int32); m.loop_triangles.foreach_get('vertices', T)
    L = np.zeros(len(m.loop_triangles) * 3, np.int32); m.loop_triangles.foreach_get('loops', L)
    return V.reshape(-1, 3), T.reshape(-1, 3), L


for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
for lod in range(3):
    o = make(J['V'], J['T'], 'body%d' % lod)
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    g = o.vertex_groups.new(name='fine'); W = J['W']
    for w in np.unique(np.round(W * 8) / 8):
        g.add(np.nonzero(np.abs(W - w) < .0626)[0].tolist(), float(w), 'REPLACE')
    d = o.modifiers.new('less', 'DECIMATE'); d.ratio = min(1., float(J['want'][lod]) / len(J['T'])); d.use_collapse_triangulate = True
    d.vertex_group = 'fine'; d.vertex_group_factor = float(J['factor'][lod]); d.invert_vertex_group = False
    m = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    V, T, _ = arrays(m)
    mat = np.zeros(len(V), np.int32)
    if len(J['xV%d' % lod]):
        T = np.concatenate([T, J['xT%d' % lod] + len(V)]); mat = np.concatenate([mat, J['xM%d' % lod]]); V = np.concatenate([V, J['xV%d' % lod]])
    o.select_set(False)
    p = make(V, T, 'all%d' % lod); assert len(p.data.vertices) == len(V)
    bpy.context.view_layer.objects.active = p; p.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=radians(float(J['angle'][lod])), island_margin=float(J['margin'][lod]), area_weight=0.4, correct_aspect=False, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT'); p.select_set(False)
    V2, T2, L = arrays(p.data)
    U = np.zeros(len(p.data.loops) * 2, np.float32); p.data.uv_layers.active.data.foreach_get('uv', U)
    out['V%d' % lod], out['T%d' % lod], out['U%d' % lod], out['M%d' % lod] = V2, T2, U.reshape(-1, 2)[L], mat
    print('lod', lod, len(V2), len(T2))
np.savez(dst, **out)
