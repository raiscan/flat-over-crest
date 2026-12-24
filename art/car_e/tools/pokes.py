"""blender -b work/car.blend --python tools/pokes.py   looks from above and from both sides: what lies on top although paint lies all round it and no part of the outside is meant to be there"""
import bpy, numpy as np
from collections import defaultdict
from mathutils import Vector
from mathutils.bvhtree import BVHTree
V, F, K = [], [], []
for o in bpy.data.objects:
    if o.type != 'MESH' or o.name.startswith(('M_', 'wheel', 'crew', 'hands', 'proxy')) or '_lod' in o.name: continue
    M = o.matrix_world; b = len(V); V += [M @ v.co for v in o.data.vertices]
    for p in o.data.polygons: F.append([b + i for i in p.vertices]); K.append((o.name, o.data.materials[p.material_index].name))
T = BVHTree.FromPolygons(V, F); out = defaultdict(list); H = .006; INSIDE = ('interior', 'underbody', 'steering_wheel', 'needle')
def look(name, us, vs, ray):
    G = {}
    for i, u in enumerate(us):
        for j, v in enumerate(vs):
            h = T.ray_cast(*ray(u, v), 9)
            if h[0]: G[i, j] = (K[h[2]], h[0], h[3])
    for (i, j), (k, p, d) in G.items():
        if k[1] == 'paint' or not (k[0].startswith(INSIDE) or k[1] in ('metal_bright', 'metal_dark', 'interior', 'underbody', 'trim', 'mesh') and k[0] == 'body'): continue
        n = [G.get((i + a * s, j + b * s)) for s in (2, 4) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))]
        if sum(q is not None and q[0][1] == 'paint' and q[2] > d - .004 for q in n) > 4: out[(name,) + k].append(tuple(round(c, 3) for c in p))
look('top', np.arange(-.9, .9, H), np.arange(-1.8, 1.92, H), lambda u, v: (Vector((u, v, 2)), Vector((0, 0, -1))))
for s in (-1, 1): look('side%+d' % s, np.arange(-1.8, 1.92, H), np.arange(.2, 1.1, H), lambda u, v: (Vector((s * 2, u, v)), Vector((-s, 0, 0))))
for k, v in sorted(out.items(), key=lambda t: -len(t[1])):
    c = defaultdict(int)
    for p in v: c[tuple(round(q, 1) for q in p)] += 1
    print('OUT', k, len(v), sorted(c.items(), key=lambda t: -t[1])[:8])
print('OUT done')
