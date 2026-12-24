"""blender -b work/car.blend --python tools/clear.py   air between tyre and body from the finished meshes: at rest, steered 33 degrees, sprung 4 cm; and how round and centred the arches are"""
import bpy, math, sys
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
YW, ZW, XW = 1.09, .310, .73; SOLID = {'paint', 'trim', 'underbody', 'interior', 'flap', 'mesh'}; V, F, N = [], [], []
for o in bpy.data.objects:
    if o.type != 'MESH' or o.name.startswith(('wheel', 'caliper', 'crew', 'hands')): continue
    ok = {i for i, m in enumerate(o.data.materials) if m.name in SOLID}; b = len(V); V += [o.matrix_world @ v.co for v in o.data.vertices]
    for p in o.data.polygons:
        if p.material_index in ok: F.append(tuple(b + i for i in p.vertices)); N.append((o.name, o.data.materials[p.material_index].name))
bvh = BVHTree.FromPolygons(V, F)
def ring(sy):          # nearest and farthest edge of the painted skin round the wheel centre, over the upper half of the arch
    r = []
    for k in range(37):
        a = math.radians(k * 5); d = Vector((0, math.cos(a), math.sin(a))); best = None
        for x in (.86, .85, .84, .83, .82, .81):
            q = Vector((x, sy * YW, ZW)); h = bvh.ray_cast(q + d * .30, d, .2)
            if h[0] is not None and (best is None or h[3] < best): best = h[3]
        if best is not None: r.append((.30 + best, k * 5))
    return r
for sy, n in ((1, 'front'), (-1, 'rear')):
    r = ring(sy); lo, hi = min(r), max(r); print(f'ARCH {n}: opening radius {lo[0]*1000:.0f} to {hi[0]*1000:.0f} mm round the wheel centre, over the tyre top {[round(q[0]*1000) for q in r if q[1] == 90][0]} mm (tyre 310)')
for tag in ('wheel_FR', 'wheel_FL', 'wheel_RR'):
    o = bpy.data.objects[tag]; c = o.matrix_world.translation; mi = [i for i, m in enumerate(o.data.materials) if m.name == 'tyre']; vs = sorted({i for p in o.data.polygons if p.material_index in mi for i in p.vertices})[::3]; P = [o.matrix_world @ o.data.vertices[i].co - c for i in vs]
    for steer in ((0, 33, -33) if 'F' in tag else (0,)):
        for up in (0, .04):
            R = Matrix.Rotation(math.radians(steer), 3, 'Z'); best = (9, None, None)
            for p in P:
                q = R @ p + c + Vector((0, 0, up)); h = bvh.find_nearest(q, best[0])
                if h[0] is not None and h[3] < best[0]: best = (h[3], h[2], q)
            print(f'AIR {tag} steer {steer:+d} up {up*100:.0f} cm: {best[0]*1000:.0f} mm to {N[best[1]]} at x {best[2].x:.2f} y {best[2].y:.2f} z {best[2].z:.2f}')
w = [v for v, in zip(V)]; print('SIZE x %.3f..%.3f y %.3f..%.3f z max %.3f' % (min(v.x for v in w), max(v.x for v in w), min(v.y for v in w), max(v.y for v in w), sorted(v.z for v in w)[-1]))
P = [o for o in bpy.data.objects if o.type == 'MESH']
def paint(names):
    out = []
    for o in P:
        if o.name in names:
            pi = [i for i, m in enumerate(o.data.materials) if m.name == 'paint']; out += [o.matrix_world @ o.data.vertices[i].co for p in o.data.polygons if p.material_index in pi for i in p.vertices]
    return out
b = paint(('body', 'bonnet', 'bootlid', 'bumper_F', 'bumper_R', 'door_FL', 'door_FR')); f = lambda a, c: max(abs(v.x) for v in b if a < v.y < c)
print('PAINT width front %.3f door %.3f rear %.3f | length %.3f..%.3f | tail edge z %.3f | nose edge y %.3f z %.3f | roof %.3f | hoop %.3f' % (2 * f(.7, 1.5), 2 * f(-.35, .3), 2 * f(-1.5, -.7), min(v.y for v in b), max(v.y for v in b), max(v.z for v in b if v.y < -1.77), max(b, key=lambda v: v.y).y, max(b, key=lambda v: v.y).z, max(v.z for v in b), max(v.z for v in paint(('wing',)))))
