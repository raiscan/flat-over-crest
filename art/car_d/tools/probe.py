"""probe.py -- loc tgt lens  px,py px,py ...   (pixels in a 1000x562 picture): what is seen there"""
import bpy, sys, os
from mathutils import Vector
A = sys.argv[sys.argv.index('--') + 1:]
H = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=H + '/out/car.glb')
dg = bpy.context.evaluated_depsgraph_get(); sc = bpy.context.scene
i = 0
while i < len(A):
    loc, tgt = (Vector([float(c) for c in A[i + k].split(',')]) for k in (0, 1)); lens = float(A[i + 2]); i += 3
    d = (tgt - loc).normalized(); q = d.to_track_quat('-Z', 'Y'); half = 18.0 / lens
    while i < len(A) and A[i].count(',') == 1:
        px, py = (float(c) for c in A[i].split(',')); i += 1
        v = q @ Vector(((px / 500 - 1) * half, -(py / 281 - 1) * half * 562 / 1000, -1)); o = loc.copy(); out = []
        for _ in range(3):
            ok, p, n, fi, ob, m = sc.ray_cast(dg, o, v.normalized())
            if not ok: break
            me = ob.evaluated_get(dg).data; mat = me.materials[me.polygons[fi].material_index].name
            out.append('%s/%s (%.3f %.3f %.3f)' % (ob.name, mat, *p)); o = p + v.normalized() * .001
        print('PIX', px, py, ' | '.join(out))
