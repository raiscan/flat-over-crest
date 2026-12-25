"""blender -b --python tools/check.py : sizes, nodes, materials, air round the tyres, mirror normals, from out/car.glb"""
import bpy, sys, os, math, json
from collections import defaultdict
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=HERE + '/out/car.glb')
O = {o.name: o for o in bpy.data.objects if o.type == 'MESH'}
P = [o.matrix_world @ v.co for n, o in O.items() if not n.startswith(('mirror', 'flap', 'lplate', 'lamp_pod', 'guard')) for v in o.data.vertices]
S = [o.matrix_world @ v.co for n, o in O.items() if n in ('body', 'bonnet', 'bootlid', 'bumper_F', 'bumper_R', 'door_FL', 'door_FR') for s in [{i for i, m in enumerate(o.data.materials) if m.name == 'paint'}] for p in o.data.polygons if p.material_index in s for v in (o.data.vertices[i] for i in p.vertices)]
for nm, Q in (('all', P), ('paint', S)): print(nm, ['%.3f..%.3f' % (min(q[i] for q in Q), max(q[i] for q in Q)) for i in range(3)])
print('nodes', len(O), 'materials', len({m.name for o in O.values() for m in o.data.materials}), sorted({m.name for o in O.values() for m in o.data.materials}))
def tris(o, only=None, skip=()):
    M = o.matrix_world; V = [M @ v.co for v in o.data.vertices]; F = [tuple(p.vertices) for p in o.data.polygons if o.data.materials[p.material_index].name not in skip and (only is None or o.data.materials[p.material_index].name in only)]
    return V, F
SK = {n: BVHTree.FromPolygons(*tris(o)) for n, o in O.items() if n in ('body', 'bumper_F', 'bumper_R', 'door_FL', 'door_FR', 'underbody', 'interior', 'guard', 'lamp_pod') or n.startswith('flap')}
for t in ('FL', 'FR', 'RL', 'RR'):
    w = O['wheel_' + t]; V, F = tris(w, only={'tyre'}); use = {i for f in F for i in f}; c = w.matrix_world.translation; pts = [V[i] for i in use]
    R = max(math.hypot(p.y - c.y, p.z - c.z) for p in pts); W = max(p.x for p in pts) - min(p.x for p in pts); print(t, 'centre', tuple(round(q, 4) for q in c), 'radius %.4f width %.4f' % (R, W))
    pts = [p for p in pts if math.hypot(p.y - c.y, p.z - c.z) > 0.24]
    for a in ((-33, 0, 33) if t[0] == 'F' else (0,)):
        for up in (0.0, 0.04, 0.08):
            M = Matrix.Translation(c + Vector((0, 0, up))) @ Matrix.Rotation(math.radians(a), 4, 'Z') @ Matrix.Translation(-c); best = {}
            for p in pts:
                q = M @ p
                for n, b in SK.items():
                    lo, nn, i, d = b.find_nearest(q, 0.10)
                    if lo is not None and d < best.get(n, (9,))[0]: best[n] = (d, tuple(round(k, 3) for k in lo))
            print('  steer %4d up %.2f' % (a, up), {n: ('%.3f' % d, l) for n, (d, l) in sorted(best.items(), key=lambda k: k[1][0]) if d < 0.075})
for n, o in O.items():
    k = [i for i, m in enumerate(o.data.materials) if m.name == 'mirror']
    if k: q = [p for p in o.data.polygons if p.material_index == k[0]]; m = sum(((o.matrix_world.to_3x3() @ p.normal) * p.area for p in q), Vector()).normalized(); print('mirror in', n, len(q), 'faces, normal', tuple(round(x, 2) for x in m))
D = defaultdict(int)
for o in O.values():
    for p in o.data.polygons: D[o.data.materials[p.material_index].name] += len(p.vertices) - 2
print(dict(sorted(D.items(), key=lambda k: -k[1])))
N = {n: sum(len(p.vertices) - 2 for p in o.data.polygons) for n, o in O.items()}; print(N)
OFF = ('lplate', 'wing', 'lamp_pod', 'roof_vent', 'pins', 'guard', 'flap', 'cage', 'crew'); print('comes off for the plain road car:', sum(v for n, v in N.items() if n.startswith(OFF)), 'of', sum(N.values()))
import struct                                                                # the limits of the brief
for f, most in (('car.glb', 220000), ('car_lod1.glb', 62000), ('car_lod2.glb', 13000), ('car_proxy.glb', 600)):
    if not os.path.exists(HERE + '/out/' + f): continue
    d = open(HERE + '/out/' + f, 'rb').read(); js = json.loads(d[20:20 + struct.unpack_from('<I', d, 12)[0]]); t = sum(js['accessors'][p['indices']]['count'] // 3 for m in js['meshes'] for p in m['primitives']); print('%-14s %7d of %7d triangles  %.2f MB  %s' % (f, t, most, len(d) / 1e6, 'ok' if t <= most else 'TOO MANY'))
al = sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(HERE + '/out/tex') for f in fs) + sum(os.path.getsize(HERE + '/out/' + f) for f in os.listdir(HERE + '/out') if f in ('car.glb', 'car_lod1.glb', 'car_lod2.glb', 'car_proxy.glb')); print('all together %.2f MB of 13' % (al / 1e6), 'ok' if al < 13e6 and os.path.getsize(HERE + '/out/car.glb') <= 8.5e6 else 'TOO BIG')
