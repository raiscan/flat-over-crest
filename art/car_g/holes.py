"""Looks at the exported car from many sides with rays: which faces are seen from behind (holes, flipped faces)?  blender -b --python holes.py -- [glb] [rays across]"""
import bpy, sys, os, math
from collections import Counter, defaultdict
from mathutils import Vector
from mathutils.bvhtree import BVHTree
H = os.path.dirname(os.path.abspath(__file__)); a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=a[0] if a else H + '/out/car.glb'); bpy.context.view_layer.update()
N = int(a[1]) if len(a) > 1 else 150; vs, fs, src, nor = [], [], [], []
for o in bpy.data.objects:
    if o.type != 'MESH': continue
    k = len(vs); M = o.matrix_world; vs += [M @ v.co for v in o.data.vertices]; R = M.to_3x3()
    for p in o.data.polygons:
        m = o.data.materials[p.material_index].name
        if m in ('glass', 'lamp_glass', 'mesh'): continue
        fs.append([k + i for i in p.vertices]); src.append((o.name.split('.')[0], m)); nor.append((R @ p.normal).normalized())
T = BVHTree.FromPolygons(vs, fs); tot = Counter(); where = defaultdict(list); hits = 0
cams = [(math.radians(az), math.radians(el), 6.0) for el in (4, 18, 40, 75) for az in range(0, 360, 30)]
for az, el, d in cams:
    c = Vector((math.cos(az) * math.cos(el) * d, math.sin(az) * math.cos(el) * d, 0.6 + math.sin(el) * d)); f = (Vector((0, 0, 0.6)) - c).normalized(); r = f.cross(Vector((0, 0, 1))).normalized(); u = r.cross(f)
    for i in range(N):
        for j in range(N * 5 // 12):
            q = (f + r * ((i + 0.5) / N - 0.5) * 0.84 + u * ((j + 0.5) / (N * 5 // 12) - 0.5) * 0.35).normalized(); loc, n, idx, _ = T.ray_cast(c, q)
            if idx is None: continue
            hits += 1
            if nor[idx].dot(q) > 0.05: tot[src[idx]] += 1; where[src[idx]].append(loc)
print('rays that hit', hits, 'seen from behind', sum(tot.values()))
for k, n in tot.most_common(24):
    g = Counter((round(p.x, 1), round(p.y, 1), round(p.z, 1)) for p in where[k]); print(k, n, g.most_common(4))
