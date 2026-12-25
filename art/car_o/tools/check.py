"""blender -b --python tools/check.py -- --van dripper : sizes, nodes, materials, air round the tyres, mirror normals, from car.glb"""
import bpy, sys, os, math, json
from collections import defaultdict
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, HERE + '/common'); import van
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=van.OUT + 'car.glb')
O = {o.name: o for o in bpy.data.objects if o.type == 'MESH'}
P = [o.matrix_world @ v.co for n, o in O.items() if not n.startswith(('mirror', 'flap', 'lplate', 'wing', 'wobble')) for v in o.data.vertices]
S = [o.matrix_world @ v.co for n, o in O.items() if n in ('body', 'bonnet', 'bumper_F', 'bumper_R', 'door_FL', 'door_FR', 'door_RL', 'door_RR') for s in [{i for i, m in enumerate(o.data.materials) if m.name == 'paint'}] for p in o.data.polygons if p.material_index in s for v in (o.data.vertices[i] for i in p.vertices)]
for nm, Q in (('all', P), ('paint', S)): print(nm, ['%.3f..%.3f' % (min(q[i] for q in Q), max(q[i] for q in Q)) for i in range(3)])
print('nodes', len(O), 'materials', len({m.name for o in O.values() for m in o.data.materials}), sorted({m.name for o in O.values() for m in o.data.materials}))
def tris(o, only=None, skip=()):
    M = o.matrix_world; V = [M @ v.co for v in o.data.vertices]; F = [tuple(p.vertices) for p in o.data.polygons if o.data.materials[p.material_index].name not in skip and (only is None or o.data.materials[p.material_index].name in only)]
    return V, F
SK = {n: BVHTree.FromPolygons(*tris(o)) for n, o in O.items() if n in ('body', 'bumper_F', 'bumper_R', 'door_FL', 'door_FR', 'underbody', 'interior') or n.startswith('flap')}
for t in ('FL', 'FR', 'RL', 'RR'):
    w = O['wheel_' + t]; V, F = tris(w, only={'tyre'}); use = {i for f in F for i in f}; c = w.matrix_world.translation; pts = [V[i] for i in use]
    R = max(math.hypot(p.y - c.y, p.z - c.z) for p in pts); W = max(p.x for p in pts) - min(p.x for p in pts); print(t, 'centre', tuple(round(q, 4) for q in c), 'radius %.4f width %.4f' % (R, W))
    pts = [p for p in pts if math.hypot(p.y - c.y, p.z - c.z) > 0.26]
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
print({n: sum(len(p.vertices) - 2 for p in o.data.polygons) for n, o in O.items()})
L = [(n, tuple(round(q, 3) for q in c)) for n, o in O.items() for c in [o.matrix_world.translation] if n.startswith(('wobble', 'wing', 'door', 'flap', 'steer'))]; print('origins', L)
for t in ('wobble_cone', 'wing'):
    if t in O: q = [O[t].matrix_world @ v.co for v in O[t].data.vertices]; print(t, ['%.3f..%.3f' % (min(p[i] for p in q), max(p[i] for p in q)) for i in range(3)])
if 'wobble_cone' in O:                                                        # does the cone touch anything while it swings?
    o = O['wobble_cone']; c = o.matrix_world.translation; V = [o.matrix_world @ v.co for v in o.data.vertices]; G = {n: tris(b) for n, b in O.items() if n in ('body', 'lamps', 'lamps_glass')}; T = {n: BVHTree.FromPolygons(*g) for n, g in G.items()}
    for ax in ('X', 'Y'):
        for a in (-23, -12, 12, 23):
            M = Matrix.Translation(c) @ Matrix.Rotation(math.radians(a), 4, ax) @ Matrix.Translation(-c); F = [tuple(p.vertices) for p in o.data.polygons]; b = BVHTree.FromPolygons([M @ v for v in V], F); far = {n: max([(sum((G[n][0][k] for k in G[n][1][i]), Vector()) / len(G[n][1][i]) - c).xy.length for i, _ in t.overlap(b)], default=0.0) for n, t in T.items()}
            print('cone', ax, a, 'ok, only inside its collar' if max(far.values()) < 0.140 else 'TOUCHES', {n: round(q, 3) for n, q in far.items()})
