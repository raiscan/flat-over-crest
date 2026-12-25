"""blender -b --python tools/check.py : measures, nodes, materials, air round the tyres, mirrors, view from the seat, from out/car.glb"""
import bpy, sys, os, math, json
from collections import defaultdict
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, HERE); bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=HERE + '/out/car.glb'); O = {o.name: o for o in bpy.data.objects if o.type == 'MESH'}; bad = []
def ok(c, t): print(('ok   ' if c else 'WRONG'), t); bad.append(t) if not c else None
G = lambda v: tuple(round(x, 4) for x in (v[0], v[2], -v[1])); ext = lambda Q: [(min(q[i] for q in Q), max(q[i] for q in Q)) for i in range(3)]
W = {n: [o.matrix_world @ v.co for v in o.data.vertices] for n, o in O.items()}; SKIN = ('body', 'bonnet', 'bootlid', 'bumper_F', 'bumper_R', 'door_FL', 'door_FR', 'door_RL', 'door_RR')
def of(n, kind): o = O[n]; use = {i for p in o.data.polygons if o.data.materials[p.material_index].name == kind for i in p.vertices}; return [W[n][i] for i in use]
e = ext([q for n in SKIN for q in of(n, 'paint')]); a = ext([q for n, o in O.items() if not n.startswith('mirror') for m in {m.name for m in o.data.materials} - {'caliper'} for q in of(n, m)]); print('paint  x %.3f..%.3f  y %.3f..%.3f  z %.3f..%.3f' % (*e[0], *e[1], *e[2])); print('all but the mirrors and the towing eyes %s' % [tuple(round(v, 3) for v in q) for q in a])
ok(abs(a[0][1] - a[0][0] - 1.87) < .012, 'width without mirrors %.3f (1.87)' % (a[0][1] - a[0][0])); ok(abs(a[1][1] - a[1][0] - 4.60) < .012, 'length %.3f (4.60)' % (a[1][1] - a[1][0])); ok(abs(e[2][1] - 1.435) < .03, 'roof %.3f (1.46 with the scoop)' % e[2][1]); ok(min(q.z for Q in W.values() for q in Q) > -.004, 'lowest point %.3f' % min(q.z for Q in W.values() for q in Q)); low = min(q.z for n in W if not n.startswith(('wheel', 'flap', 'caliper')) for q in W[n]); ok(low > .10, 'ground clearance %.3f' % low)
names = {m.name for o in O.values() for m in o.data.materials}; ok(True, 'nodes %d' % len(O)); ok(len(names) <= 40, 'materials %d %s' % (len(names), sorted(names))); T = json.load(open(HERE + '/out/tex/materials.json')); tx = [k for k, v in T.items() if v.get('textures', {}).get('color') and k != 'paint']; ok(len(tx) <= 8, 'with pictures %d %s' % (len(tx), tx)); ok(names <= set(T), 'all in materials.json')
for n, c in dict(wheel_FL=(-.80, 1.3675, .335), wheel_FR=(.80, 1.3675, .335), wheel_RL=(-.80, -1.3675, .335), wheel_RR=(.80, -1.3675, .335)).items(): ok((O[n].matrix_world.translation - Vector(c)).length < .001, '%s origin %s' % (n, G(O[n].matrix_world.translation)))
for n in ('steering_wheel', 'needle_rpm', 'needle_speed', 'wobble_maypole', 'vent', 'mirror_L', 'flap_RL'): x = ext([v.co for v in O[n].data.vertices]); print('     %s origin %s, own size x %.3f..%.3f y %.3f..%.3f z %.3f..%.3f' % (n, G(O[n].matrix_world.translation), *x[0], *x[1], *x[2]))
for n in ('steering_wheel', 'needle_rpm', 'needle_speed'): x = ext([v.co for v in O[n].data.vertices]); s = [q[1] - q[0] for q in x]; ok(s.index(min(s)) == 2, '%s is thinnest along its axis %s' % (n, [round(v, 3) for v in s]))
def tris(o, only=None): return [o.matrix_world @ v.co for v in o.data.vertices], [tuple(p.vertices) for p in o.data.polygons if only is None or o.data.materials[p.material_index].name in only]
SK = {n: BVHTree.FromPolygons(*tris(o)) for n, o in O.items() if n in SKIN + ('underbody', 'interior') or n.startswith('flap')}
for t in ('FL', 'FR', 'RL', 'RR'):
    w = O['wheel_' + t]; V, F = tris(w, {'tyre'}); use = sorted({i for f in F for i in f}); c = w.matrix_world.translation; pts = [V[i] for i in use]; R = max(math.hypot(p.y - c.y, p.z - c.z) for p in pts); wd = max(p.x for p in pts) - min(p.x for p in pts); ok(abs(R - .335) < .004 and abs(wd - .23) < .012, 'wheel_%s radius %.3f width %.3f' % (t, R, wd)); pts = [p for p in pts if math.hypot(p.y - c.y, p.z - c.z) > .23][::2]
    for a in ((-33, -16, 0, 16, 33) if t[0] == 'F' else (0,)):
        for up in (0, .04, .08):
            M = Matrix.Translation(c + Vector((0, 0, up))) @ Matrix.Rotation(math.radians(a), 4, 'Z') @ Matrix.Translation(-c); best = {}
            for p in pts:
                q = M @ p
                for n, b in SK.items():
                    lo, nn, i, d = b.find_nearest(q, .10)
                    if lo is not None and d < best.get(n, (9,))[0]: best[n] = (d, tuple(round(k, 2) for k in lo))
            print('  steer %4d up %.2f' % (a, up), {n: ('%.3f' % d, l) for n, (d, l) in sorted(best.items(), key=lambda k: k[1][0]) if d < .09})
            if up == 0: ok(all(d > .012 for d, _ in best.values()), 'wheel_%s is free at %d degrees' % (t, a))
for n, o in O.items():
    k = [i for i, m in enumerate(o.data.materials) if m.name == 'mirror']
    if k: m = sum(((o.matrix_world.to_3x3() @ p.normal) * p.area for p in o.data.polygons if p.material_index == k[0]), Vector()).normalized(); ok(m.y < -.5, 'mirror in %s looks back %s' % (n, tuple(round(x, 2) for x in m)))
# what the driver sees
A = [n for n in O if not n.startswith('crew')]; Vs, Fs, own = [], [], []
for n in A: V, F = tris(O[n], {m.name for m in O[n].data.materials} - {'glass', 'lamp_glass'}); k = len(Vs); Vs += V; Fs += [tuple(k + i for i in f) for f in F]; own += [n] * len(F)
C = json.load(open(HERE + '/out/car.json')); q = C['eye']; bv = BVHTree.FromPolygons(Vs, Fs); eye = Vector((q[0], -q[2], q[1] + .05)); hit = defaultdict(int); N = road = free = 0; pitch = math.radians(-3); tv = math.tan(math.radians(30))
for j in range(54):
    for i in range(96): u, v = ((i + .5) / 48 - 1) * tv * 16 / 9, (1 - (j + .5) / 27) * tv; d = Vector((u, math.cos(pitch) - v * math.sin(pitch), math.sin(pitch) + v * math.cos(pitch))).normalized(); r = bv.ray_cast(eye, d); N += 1; mid = abs(u) < .22 and -.20 < v < .10; road += mid; free += mid and r[2] is None; hit[own[r[2]] if r[2] is not None else 'free'] += 1
print('view: free %.0f %%; ' % (100 * hit['free'] / N), {k: '%.1f %%' % (100 * v / N) for k, v in sorted(hit.items(), key=lambda k: -k[1]) if k != 'free'}); ok(free / road > .5, 'the road straight ahead is %.0f %% free' % (100 * free / road))
D = defaultdict(int)
for o in O.values():
    for p in o.data.polygons: D[o.data.materials[p.material_index].name] += len(p.vertices) - 2
print(dict(sorted(D.items(), key=lambda k: -k[1]))); print({n: sum(len(p.vertices) - 2 for p in o.data.polygons) for n, o in O.items()})
print('RESULT', 'all well' if not bad else 'WRONG: ' + '; '.join(bad))
