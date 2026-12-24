"""Checks on the exported car: air round the tyres (at rest, sprung, steered), size, names, triangles, loose bits.
blender -b --python check.py -- [out/car.glb]"""
import bpy, sys, os, math
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
HERE = os.path.dirname(os.path.abspath(__file__)); a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a[0] if a else HERE + '/out/car.glb')
obs = {o.name.split('.')[0]: o for o in bpy.data.objects if o.type == 'MESH'}
bpy.context.view_layer.update()
print('nodes', len(obs), sorted(obs)); print('materials', len({m.name for o in obs.values() for m in o.data.materials}), sorted({m.name for o in obs.values() for m in o.data.materials}))
P = np.array([o.matrix_world @ v.co for n, o in obs.items() for v in o.data.vertices]); print('size', (P.max(0) - P.min(0)).round(3), P.min(0).round(3), P.max(0).round(3))
no_aerial = np.array([o.matrix_world @ v.co for n, o in obs.items() if n not in ('mirror_L', 'mirror_R') for v in o.data.vertices]); print('width without mirrors', np.abs(no_aerial[:, 0]).max().round(3))
own = ('wheel', 'caliper', 'suspension', 'hub', 'arm', 'flap')
vs, fs, src = [], [], []
for n, o in obs.items():
    if n.startswith(own) or n in ('interior', 'hands', 'steering_wheel') or n.startswith('crew'): continue
    k = len(vs); vs += [o.matrix_world @ v.co for v in o.data.vertices]
    for p in o.data.polygons: fs.append([k + i for i in p.vertices]); src.append((n, o.data.materials[p.material_index].name))
tree = BVHTree.FromPolygons(vs, fs)
for t, cx, cy in (('FL', -.785, 1.11), ('FR', .785, 1.11), ('RL', -.785, -1.11), ('RR', .785, -1.11)):
    W = obs['wheel_' + t]; C = Vector((cx, cy, 0.325)); pts = [W.matrix_world @ v.co for v in W.data.vertices]; pts = [p for p in pts if (Vector((0, p.y, p.z)) - Vector((0, cy, 0.325))).length > 0.27]
    for up in (0.0, 0.06):
        for st in ((0, 33, -33, 16, -16) if t[0] == 'F' else (0,)):
            R = Matrix.Translation(C + Vector((0, 0, up))) @ Matrix.Rotation(math.radians(st), 4, 'Z') @ Matrix.Translation(-C); best = (9, None, None)
            for p in pts[::2]:
                q = R @ p; loc, nor, idx, d = tree.find_nearest(q, 0.2)
                if loc is not None and d < best[0]: best = (d, idx, loc)
            print(t, 'up %.2f steer %4d: %5.1f mm' % (up, st, best[0] * 1000), src[best[1]] if best[1] is not None else '', tuple(round(c, 3) for c in best[2]) if best[2] else '')
