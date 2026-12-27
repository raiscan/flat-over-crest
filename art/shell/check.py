"""Measures the finished car.glb against its design: blender -b --python art/shell/check.py -- car_r     wheels, height above the road, air round the tyres when steered and pushed up, mirrors, view from the seat"""
import bpy, sys, os, math, json
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
C = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', sys.argv[sys.argv.index('--') + 1])); sys.path.insert(0, C); sys.dont_write_bytecode = True; import design as D
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=C + '/out/car.glb'); O = {o.name: o for o in bpy.data.objects if o.type == 'MESH'}; bad = []; LOCK = getattr(D, 'LOCK', 33)
def ok(c, t): print('ok   ' if c else 'WRONG', t); bad.append(t) if not c else None
W = {n: [o.matrix_world @ v.co for v in o.data.vertices] for n, o in O.items()}; ext = lambda Q, i: (min(q[i] for q in Q), max(q[i] for q in Q))
def tris(o, only=None, but=()): return [o.matrix_world @ v.co for v in o.data.vertices], [tuple(p.vertices) for p in o.data.polygons if (only is None or o.data.materials[p.material_index].name in only) and o.data.materials[p.material_index].name not in but]
Q = [q for n, w in W.items() if not n.startswith(('wheel', 'caliper')) for q in w]; print('all of it: x %.2f..%.2f, y %.2f..%.2f, z %.3f..%.2f' % (*ext(Q, 0), *ext(Q, 1), *ext(Q, 2))); V, F = tris(O['underbody'], {'underbody'}); low = min(V[i].z for f in F for i in f); ok(low > D.FLOOR - .015, 'the hard floor stands %.3f above the road' % low); ok(len(O) <= 57, '%d nodes' % len(O))
for n in O:
    if n.startswith('wheel_'):
        c = O[n].matrix_world.translation; i = 'FR'.index(n[6]); tw = getattr(D, 'WIDTHS', (D.TW, D.TW))[i]; tr = getattr(D, 'TRACK', D.XW); tr = tr if isinstance(tr, (int, float)) else tr[i]; w = Vector(((1 if n[7] == 'R' else -1) * tr, (1 if n[6] == 'F' else -1) * D.YW, D.ZW)); V, F = tris(O[n], {'tyre'}); P = [V[i] for i in {i for f in F for i in f}]; r = max(math.hypot(p.y - c.y, p.z - c.z) for p in P); wide = max(p.x for p in P) - min(p.x for p in P); rt = getattr(D, 'RADII', (D.RT, D.RT))[i]; w.z = rt; ok((c - w).length < .001 and abs(r - rt) < .004 and abs(wide - tw) < .012, '%s in its place, radius %.3f, width %.3f' % (n, r, wide))
SKIN = {n: BVHTree.FromPolygons(*tris(o, but=('tyre',))) for n, o in O.items() if not n.startswith(('wheel', 'caliper', 'crew', 'hands', 'steering', 'needle', 'glass', 'fan', 'key', 'wobble', 'turbo', 'spoiler', 'interior', 'flap', 'turnip', 'parcel', 'load'))}
for t in ('FR', 'RR'):
    w = O['wheel_' + t]; c = w.matrix_world.translation; V, F = tris(w, {'tyre'}); P = [V[i] for i in {i for f in F for i in f} if math.hypot(V[i].y - c.y, V[i].z - c.z) > getattr(D, 'RADII', (D.RT, D.RT))['FR'.index(t[0])] * .7][::2]
    for a in ((-LOCK, 0, LOCK) if t[0] == 'F' else (0,)):
        for up in (0, .06, .10):
            M = Matrix.Translation(c + Vector((0, 0, up))) @ Matrix.Rotation(math.radians(a), 4, 'Z') @ Matrix.Translation(-c); best = min(((b.find_nearest(M @ p, .12)[3] or .12, n) for p in P for n, b in SKIN.items()), key=lambda q: q[0]); line = 'wheel_%s steered %4.1f, up %.2f: %3.0f mm of air, next is %s' % (t, a, up, best[0] * 1000, best[1]); ok(best[0] > .003, line) if up == 0 else print('     ', line)
for n, o in O.items():
    k = [i for i, m in enumerate(o.data.materials) if m.name == 'mirror']
    if k: m = sum(((o.matrix_world.to_3x3() @ p.normal) * p.area for p in o.data.polygons if p.material_index == k[0]), Vector()).normalized(); ok(m.y < -.5, 'the glass in %s looks back %s' % (n, tuple(round(x, 2) for x in m)))
Vs, Fs, own = [], [], []
for n, o in O.items():
    if n.startswith('crew'): continue
    V, F = tris(o, but=('glass', 'lamp_glass')); k = len(Vs); Vs += V; Fs += [tuple(k + i for i in f) for f in F]; own += [n] * len(F)
q = json.load(open(C + '/out/car.json'))['eye']; eye = Vector((q[0], -q[2], q[1] + .05)); bv = BVHTree.FromPolygons(Vs, Fs)
for fov in (50, 60, 75):
    hit, road, free, N = {}, 0, 0, 0; pitch = math.radians(-3); tv = math.tan(math.radians(fov / 2))
    for j in range(54):
        for i in range(96): u, v = ((i + .5) / 48 - 1) * tv * 16 / 9, (1 - (j + .5) / 27) * tv; d = Vector((u, math.cos(pitch) - v * math.sin(pitch), math.sin(pitch) + v * math.cos(pitch))).normalized(); r = bv.ray_cast(eye, d); N += 1; mid = abs(u) < .22 and -.20 < v < .10; road += mid; free += mid and r[2] is None; k = own[r[2]] if r[2] is not None else 'free'; hit[k] = hit.get(k, 0) + 1
    seen = 0                                                                 # how much of the dials one sees at this angle
    for n in ('needle_rpm', 'needle_speed'): p = O[n].matrix_world.translation + O[n].matrix_world.to_3x3() @ Vector((0, 0, .02)); d = p - eye; v = (d.normalized().z * 1.0); r = bv.ray_cast(eye, d.normalized(), d.length - .012); ang = math.degrees(math.atan2(d.z, d.y)) + 3; seen += abs(ang) < fov / 2 and r[2] is None
    print('view of %d degrees: free %.0f %%, the road ahead %.0f %%, dials in sight %d of 2; ' % (fov, 100 * hit.get('free', 0) / N, 100 * free / road, seen), {k: '%.0f %%' % (100 * v / N) for k, v in sorted(hit.items(), key=lambda k: -k[1])[1:7]}); ok(free / road > getattr(D, 'ROAD_FREE', .6), 'the road is free at %d degrees' % fov) if fov == 60 else None
print('RESULT', 'all well' if not bad else 'WRONG: ' + '; '.join(bad))
