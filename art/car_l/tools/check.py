"""blender -b --python tools/check.py : measures, nodes, materials, air round the tyres, origins of what moves, eye, from out/car.glb"""
import bpy, sys, os, math, json
from collections import defaultdict
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, HERE); import design as D
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=HERE + '/out/car.glb'); O = {o.name: o for o in bpy.data.objects if o.type == 'MESH'}; bad = []
def ok(c, t): print(('ok   ' if c else 'WRONG'), t); bad.append(t) if not c else None
W = {n: [o.matrix_world @ v.co for v in o.data.vertices] for n, o in O.items()}; tow = lambda n: n == 'horse' or n.startswith('rope'); P = [p for n, q in W.items() if not tow(n) for p in q]; ext = lambda Q: [(min(q[i] for q in Q), max(q[i] for q in Q)) for i in range(3)]; G = lambda v: tuple(round(x, 4) for x in (v[0], v[2], -v[1]))
e = ext(P); print('tractor x %.3f..%.3f  z(game) %.3f..%.3f  height %.3f..%.3f' % (*e[0], -e[1][1], -e[1][0], *e[2])); ok(e[0][1] - e[0][0] < 1.925, 'width %.3f (1.92)' % (e[0][1] - e[0][0])); ok(-e[1][1] > -1.60 and -e[1][0] < 1.83, 'length'); ok(max(q.z for n in ('body', 'wing') for q in W[n]) < 2.105, 'hoop %.3f (2.10)' % max(q.z for n in ('body', 'wing') for q in W[n])); ok(e[2][0] > -.004, 'lowest point %.3f' % e[2][0])
for n in ('crew_driver', 'crew_codriver'): t = max(q.z for q in W[n]); ok(t < 2.10, '%s top %.3f, below the hoop' % (n, t))
names = {m.name for o in O.values() for m in o.data.materials}; ok(len(O) <= 46, 'nodes %d' % len(O)); ok(len(names) <= 40, 'materials %d %s' % (len(names), sorted(names))); T = json.load(open(HERE + '/out/tex/materials.json')); tx = [k for k, v in T.items() if v.get('textures') and k != 'paint' and k != 'needles']; ok(len(tx) <= 8, 'with pictures %d %s' % (len(tx), tx)); ok(names <= set(T), 'all in materials.json')
want = dict(wheel_FL=(-D.XW, D.YF, D.RF), wheel_FR=(D.XW, D.YF, D.RF), wheel_RL=(-D.XW, D.YR, D.RR), wheel_RR=(D.XW, D.YR, D.RR), horse=D.HORSE)
for n, c in want.items(): d = (O[n].matrix_world.translation - Vector(c)).length; ok(d < .001, '%s origin %s' % (n, G(O[n].matrix_world.translation)))
for n in ('fan', 'lid_L', 'lid_R', 'rope_0', 'rope_7', 'steering_wheel', 'needle_rpm', 'needle_speed', 'mirror_R', 'bumper_F', 'wing'): x = ext([v.co for v in O[n].data.vertices]); print('     %s origin %s, own size x %.3f..%.3f y %.3f..%.3f z %.3f..%.3f' % (n, G(O[n].matrix_world.translation), *x[0], *x[1], *x[2]))
for i in range(D.ROPE_N): x = ext([v.co for v in O['rope_%d' % i].data.vertices]); ok(abs(-x[1][0] - D.ROPE_L) < (.02 if i in (0, 7) else .002), 'rope_%d length %.3f' % (i, -x[1][0])) if i in (0, 3, 7) else None
h = ext([v.co for v in O['horse'].data.vertices]); ok(abs(h[2][0] + .40) < .004 and abs(h[2][1] - .62) < .03, 'horse %.3f..%.3f high, %.3f..%.3f long, %.3f wide' % (*h[2], *h[1], h[0][1] - h[0][0]))
def tris(o, only=None): V = [o.matrix_world @ v.co for v in o.data.vertices]; return V, [tuple(p.vertices) for p in o.data.polygons if only is None or o.data.materials[p.material_index].name in only]
SK = {n: BVHTree.FromPolygons(*tris(o)) for n, o in O.items() if n in ('body', 'bumper_F', 'underbody', 'interior', 'crew_codriver', 'crew_driver', 'bonnet', 'mirror_R')}
for t in ('FL', 'FR', 'RL', 'RR'):
    w = O['wheel_' + t]; V, F = tris(w, {'tyre'}); use = sorted({i for f in F for i in f}); c = w.matrix_world.translation; pts = [V[i] for i in use]; R = max(math.hypot(p.y - c.y, p.z - c.z) for p in pts); wd = max(p.x for p in pts) - min(p.x for p in pts); r0, w0 = (D.RF, D.WF) if t[0] == 'F' else (D.RR, D.WR); ok(abs(R - r0) < .004 and abs(wd - w0) < .012, 'wheel_%s radius %.3f width %.3f' % (t, R, wd)); pts = [p for p in pts if math.hypot(p.y - c.y, p.z - c.z) > r0 * .62][::3]
    for a in ((-33, -16, 0, 16, 33) if t[0] == 'F' else (0,)):
        for up in (0, .06):
            M = Matrix.Translation(c + Vector((0, 0, up))) @ Matrix.Rotation(math.radians(a), 4, 'Z') @ Matrix.Translation(-c); best = {}
            for p in pts:
                q = M @ p
                for n, b in SK.items():
                    lo, nn, i, d = b.find_nearest(q, .12)
                    if lo is not None and d < best.get(n, (9,))[0]: best[n] = (d, tuple(round(k, 2) for k in lo))
            print('  steer %4d up %.2f' % (a, up), {n: ('%.3f' % d, l) for n, (d, l) in sorted(best.items(), key=lambda k: k[1][0]) if d < .09})
for n, o in O.items():
    k = [i for i, m in enumerate(o.data.materials) if m.name == 'mirror']
    if k: m = sum(((o.matrix_world.to_3x3() @ p.normal) * p.area for p in o.data.polygons if p.material_index == k[0]), Vector()).normalized(); ok(m.y < -.5, 'mirror in %s looks back %s' % (n, tuple(round(x, 2) for x in m)))
# what the driver sees: share of the picture that is taken by anything, upper half and lower half
A = [n for n in O if n not in ('crew_driver',) and not tow(n)]; Vs, Fs, own = [], [], []
for n in A: V, F = tris(O[n]); k = len(Vs); Vs += V; Fs += [tuple(k + i for i in f) for f in F]; own += [n] * len(F)
bv = BVHTree.FromPolygons(Vs, Fs); eye = Vector((D.EYE[0], D.EYE[1], D.EYE[2] + .05)); hit = defaultdict(int); N = 0; road = 0; free = 0; pitch = math.radians(-3); tv = math.tan(math.radians(30))
for j in range(54):
    for i in range(96): u, v = ((i + .5) / 48 - 1) * tv * 16 / 9, (1 - (j + .5) / 27) * tv; d = Vector((u, math.cos(pitch) - v * math.sin(pitch), math.sin(pitch) + v * math.cos(pitch))).normalized(); r = bv.ray_cast(eye, d); N += 1; mid = abs(u) < .22 and -.24 < v < .05; road += mid; free += mid and r[2] is None; hit[own[r[2]] if r[2] is not None else 'free'] += 1
print('view: free %.0f %%; ' % (100 * hit['free'] / N), {k: '%.1f %%' % (100 * v / N) for k, v in sorted(hit.items(), key=lambda k: -k[1]) if k != 'free'}); ok(free / road > .6, 'the road straight ahead is %.0f %% free' % (100 * free / road))
print('RESULT', 'all well' if not bad else 'WRONG: ' + '; '.join(bad))
