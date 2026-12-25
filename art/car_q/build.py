"""Rebuild the whole car: blender -b --python build.py [-- --quick --nolod --bodyonly --out work/exp | --proxy (only that one)]
Writes out/car.glb, out/car_lod1.glb, out/car_lod2.glb, out/car_proxy.glb, out/car.json, out/tris.json"""
import bpy, bmesh, sys, os, math, time, json, struct
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); bpy.ops.wm.read_factory_settings(use_empty=True)
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
import design as D
from common import sstep, tri_count, master_normal
import mats
import fcntl                                                                 # two builds must never write out/ at the same time
os.makedirs(HERE + '/work', exist_ok=True); _LOCK = open(HERE + '/work/build.lock', 'w'); fcntl.flock(_LOCK, fcntl.LOCK_EX)
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; QUICK = '--quick' in ARGS; OUT = os.path.join(HERE, ARGS[ARGS.index('--out') + 1] if '--out' in ARGS else 'out').rstrip('/') + '/'; os.makedirs(OUT, exist_ok=True)
W4 = ('FL', 'FR', 'RL', 'RR')
NODE_ORDER = ['body', 'bonnet', 'bootlid', 'door_FL', 'door_FR', 'door_RL', 'door_RR', 'bumper_F', 'bumper_R', 'mirror_L', 'mirror_R', 'glass', 'lamps', 'lamps_glass', 'interior', 'steering_wheel', 'hands', 'needle_rpm', 'needle_speed', 'wobble_maypole',
              *['wheel_' + t for t in W4], *['caliper_' + t for t in W4], 'wiper_L', 'wiper_R', 'underbody', 'crew_driver', 'crew_codriver', 'pods', 'vent', 'fan', *['flap_' + t for t in W4]]
EXTRAS = ('pods', 'vent', 'fan', *['flap_' + t for t in W4])                                # bolted on, may come off: they shade nothing but themselves
CLEAR = {'glass', 'lamp_glass', 'visor'}; CABIN = ('interior', 'steering_wheel', 'hands', 'needle_rpm', 'needle_speed', 'wobble_maypole')
SKIN = ('body', 'bonnet', 'bootlid', 'door_FL', 'door_FR', 'door_RL', 'door_RR', 'bumper_F', 'bumper_R', 'glass')


def objects():
    import body, build_uv; t0 = time.time(); body.build_body(); org = {}
    if '--bodyonly' not in ARGS:
        import parts, interior; parts.build_all(); interior.build_all(); org = {**parts.NODE_ORIGIN, **interior.NODE_MATRIX}
    [mats.basic(n) for n in mats.MATS]
    for n in NODE_ORDER:
        if n not in body.PARTS: print('MISSING NODE', n)
    for n in body.PARTS:
        if n not in NODE_ORDER: print('EXTRA NODE', n)
    for m in bpy.data.materials:
        if m.name not in mats.MATS: print('UNLISTED MATERIAL', m.name)
    objs = {n: body.assemble(n, org.get(n, (0, 0, 0))) for n in NODE_ORDER if n in body.PARTS}; build_uv.assign_paint_uv(objs); print('built in %.1fs' % (time.time() - t0), flush=True); return objs


def dirs(rays): return [(math.sqrt((k + .5) / rays) * math.cos(2.399963 * k), math.sqrt((k + .5) / rays) * math.sin(2.399963 * k), math.sqrt(1 - (k + .5) / rays)) for k in range(rays)]


def vertex_colours(objs, rays=int(os.environ.get('FOC_RAYS', '9'))):
    """red: baked shade, green: where mud collects, blue: edges that lose their paint"""
    t0 = time.time(); far = .55; tree = {}
    # who can shade whom: an extra darkens nothing but itself, so that no trace of it stays when it is taken off; crew and hands are never seen together
    def group(n): return 'vent' if n == 'fan' else n.split('_')[0] if n in EXTRAS else 'crew' if n.startswith('crew') else 'hands' if n in ('hands', 'steering_wheel') else 'car'
    for g in {group(n) for n in objs}:
        Vs, F = [], []
        for n, ob in objs.items():
            if group(n) not in ('car', g) and not (n == 'steering_wheel' and g in ('car', 'crew')): continue
            me = ob.data; M = ob.matrix_world; skip = {i for i, m in enumerate(me.materials) if m.name in CLEAR}; base = len(Vs); Vs.extend(M @ v.co for v in me.vertices); F.extend(tuple(base + i for i in p.vertices) for p in me.polygons if p.material_index not in skip)
        tree[g] = BVHTree.FromPolygons(Vs, F)
    coarse, fine = dirs(rays), dirs(int(os.environ.get('FOC_CABIN_RAYS', '28')))
    for n, ob in objs.items():
        me = ob.data; M = ob.matrix_world; R = M.to_3x3(); bvh = tree[group(n)]; inside = n in CABIN; ds = fine if inside else coarse; nv = len(me.vertices); col = np.ones((nv, 4), np.float32); skin = n in SKIN and n != 'glass'; anc = me.attributes.get('ancn'); clear = all(m.name in CLEAR for m in me.materials)
        lit = {v for p in me.polygons if me.materials[p.material_index].name in ('dash', 'plate') for v in p.vertices}; seen = {}; bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); lift = .0025 if inside else .006
        for i, v in enumerate(me.vertices):
            p = M @ v.co; no = (R @ v.normal).normalized(); bare = skin and (anc is None or Vector(anc.data[i].vector).length < .5); key = (round(p.x, 4), round(p.y, 4), round(p.z, 4), round(no.x, 1), round(no.y, 1), round(no.z, 1), bare); ao = seen.get(key)
            if ao is None:
                if QUICK or clear: ao = 1.0
                else:
                    a = Vector((0, 0, 1)) if abs(no.z) < .9 else Vector((1, 0, 0)); t = a.cross(no).normalized(); b2 = no.cross(t); o = p + no * lift; occ = 0.0
                    for dx, dy, dz in ds:
                        d = t * dx + b2 * dy + no * dz; h = bvh.ray_cast(o, d, far)
                        if bare and h[0] is not None and h[3] < .014: h = bvh.ray_cast(o + d * .016, d, far)          # a lamp or a handle standing on the panel must not leave a dark patch round it
                        if h[0] is not None: occ += 1 - .6 * h[3] / far
                        elif d.z < -.05 and -o.z / d.z < far: occ += 1 - .6 * (-o.z / d.z) / far
                    ao = 1 - occ / len(ds)
                seen[key] = ao
            rho = math.hypot(p.y - math.copysign(D.YW, p.y), p.z - D.ZW); m = .75 * float(sstep(.95, .22, p.z)) + .55 * math.exp(-max(rho - .36, 0.0) / .15) * (1.0 if p.y - math.copysign(D.YW, p.y) < .05 else .45) * (abs(p.x) > .5) + .40 * float(sstep(-1.55, -1.95, p.y)) * float(sstep(1.05, .55, p.z)); m *= .35 + .65 * float(sstep(.9, .2, no.z))
            if inside: m = 0.0
            if clear and not n.startswith('flap'): m *= .35
            if i in lit: ao = .55 + .45 * ao                                 # faces and signs are there to be read
            cv = 0.0; c = 0; bv = bm.verts[i]; far_ = 0.0
            for e in bv.link_edges:
                dd = bv.co - e.other_vert(bv).co; L = dd.length
                if L > 1e-6: cv += dd.dot(v.normal) / L; c += 1; far_ = max(far_, L)
            col[i] = (max(0, min(1, ao)), max(0, min(1, m)), max(0, min(1, cv / max(c, 1) * 1.6 + .04)) * (max(.45, min(1, .05 / max(far_, 1e-6))) if skin else 1), 1)          # the skin has long faces: an edge must not sprinkle its chips over half a wing
        bm.free(); ca = me.color_attributes.get('Col') or me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER'); li = np.zeros(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li); ca.data.foreach_set('color', col[li].ravel()); me.color_attributes.active_color = ca; me.color_attributes.render_color_index = list(me.color_attributes).index(ca)
    print('vertex colours in %.1fs' % (time.time() - t0), flush=True)


def export(objs, path):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs.values()]; bpy.context.view_layer.objects.active = list(objs.values())[0]; props = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    kw = dict(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=False, export_normals=True, export_tangents=False, export_materials='EXPORT', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True, export_texcoords=True, export_animations=False, export_skins=False, export_morph=False, export_cameras=False, export_lights=False, export_extras=False, export_image_format='NONE', export_try_sparse_sk=False, export_shared_accessors=False)
    bpy.ops.export_scene.gltf(**{k: v for k, v in kw.items() if k in props}); slim(path)


POLISHED = {'paint', 'metal_bright', 'helmet', 'visor', 'mirror', 'lamp_reflector', 'lamp_glass', 'dash', 'glass', 'rim', 'caliper', 'lamp_tail', 'lamp_brake', 'lamp_indicator', 'lamp_reverse'}


def slim(path):
    """packs the vertices: colours in bytes as the game rounds them anyway, places in the picture in 16 bits where they lie inside it, normals in 16 bits on polished things and in 8 on dull ones; what has become the same is stored once"""
    d = open(path, 'rb').read(); n = struct.unpack_from('<I', d, 12)[0]; js = json.loads(d[20:20 + n]); raw = d[20 + n + 8:]; A, W = js['accessors'], js['bufferViews']; TY = {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}; C = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4); out = bytearray(); acc, views = [], []; total = 0
    seen = {}      # wheels of one side are the same wheel: stored once
    def get(i): a = A[i]; v = W[a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); return np.frombuffer(raw, TY[a['componentType']], a['count'] * C[a['type']], o).reshape(a['count'], -1)
    def put(arr, comp, typ, target, **kw):
        nonlocal out; key = (comp, typ, target, arr.shape, arr.tobytes())
        if key in seen: return seen[key]
        seen[key] = len(acc); out += bytes(-len(out) % 4); st = arr.dtype.itemsize * arr.shape[1]; v = dict(buffer=0, byteOffset=len(out), byteLength=arr.nbytes, target=target)
        if target == 34962: v['byteStride'] = st
        views.append(v); out += arr.tobytes(); acc.append(dict(bufferView=len(views) - 1, componentType=comp, count=len(arr), type=typ, **kw)); return len(acc) - 1
    for m in js['meshes']:
        for p in m['primitives']:
            t = p['attributes']; name = js['materials'][p['material']]['name']; pos = get(t['POSITION']).astype('<f4'); w = 32767 if name in POLISHED and '_lod' not in path else 127; nr = np.zeros((len(pos), 4), np.int16 if w > 127 else np.int8); nr[:, :3] = np.rint(np.clip(get(t['NORMAL']), -1, 1) * w); uv = get(t['TEXCOORD_0']).astype('<f4') if 'TEXCOORD_0' in t else None; small = uv is not None and uv.min() >= 0 and uv.max() <= 1; idx = get(p['indices']).ravel()
            if small: uv = np.rint(uv * 65535).astype('<u2')
            col = get(t['COLOR_0']) if 'COLOR_0' in t else None
            if col is not None and col.dtype != np.uint8: col = np.rint(col * (255.0 / (65535.0 if col.dtype.itemsize == 2 else 1.0))).astype(np.uint8)
            rows = np.concatenate([np.ascontiguousarray(q).view(np.uint8).reshape(len(pos), -1) for q in (pos, nr, uv, col) if q is not None], 1); _, first, inv = np.unique(np.ascontiguousarray(rows).view('V%d' % rows.shape[1]).ravel(), return_index=True, return_inverse=True); idx = inv.ravel()[idx]; tri = idx.reshape(-1, 3); idx = tri[(tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2])].ravel(); used, at = np.unique(idx, return_index=True); order = used[np.argsort(at)]; new = np.zeros(len(first), np.int64); new[order] = np.arange(len(order)); idx = new[idx]; k = first[order]; total += len(k)      # in the order of first use
            t.clear(); t['POSITION'] = put(pos[k], 5126, 'VEC3', 34962, min=pos[k].min(0).tolist(), max=pos[k].max(0).tolist()); t['NORMAL'] = put(nr[k], 5122 if w > 127 else 5120, 'VEC3', 34962, normalized=True)
            if uv is not None: t['TEXCOORD_0'] = put(uv[k], 5123, 'VEC2', 34962, normalized=True) if small else put(uv[k], 5126, 'VEC2', 34962)
            if col is not None: t['COLOR_0'] = put(col[k], 5121, 'VEC4', 34962, normalized=True)
            big = len(k) > 65535; p['indices'] = put(idx.astype('<u4' if big else '<u2').reshape(-1, 1), 5125 if big else 5123, 'SCALAR', 34963)
    out += bytes(-len(out) % 4); js.update(accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(out))]); js['extensionsUsed'] = sorted({*js.get('extensionsUsed', []), 'KHR_mesh_quantization'}); js['extensionsRequired'] = ['KHR_mesh_quantization']; t = json.dumps(js, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
    open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(t) + len(out)) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out)); print(os.path.basename(path), os.path.getsize(path) // 1024, 'KiB', total, 'vertices', flush=True)


# ------------------------------------------------------------------ levels of detail
# shares of the triangles; what a small node does not need goes to the others
def four(**k): return {'%s_%s' % (n, t): v for n, v in k.items() for t in W4}
SHARE = {'_lod1': dict(body=17, bonnet=3.0, bootlid=7.6, door_FL=2.6, door_FR=2.6, door_RL=2.2, door_RR=2.2, bumper_F=7.0, bumper_R=4.2, mirror_L=.7, mirror_R=.7, glass=1.6, lamps=2.4, lamps_glass=.7, interior=11.5, steering_wheel=2.2, hands=.6, needle_rpm=.05, needle_speed=.05, wobble_maypole=.25, wiper_L=.4, wiper_R=.4, underbody=2.6, crew_driver=2.8, crew_codriver=2.8, pods=1.5, vent=1.2, fan=.12, **four(wheel=5.2, caliper=.35, flap=.3)),
         '_lod2': dict(body=18, bonnet=3.6, bootlid=8.6, door_FL=3.2, door_FR=3.2, door_RL=2.7, door_RR=2.7, bumper_F=7.5, bumper_R=4.6, mirror_L=.8, mirror_R=.8, glass=2.2, lamps=2.8, lamps_glass=.8, interior=6, steering_wheel=1.1, hands=.15, needle_rpm=.05, needle_speed=.05, wobble_maypole=.06, wiper_L=.25, wiper_R=.25, underbody=1.8, crew_driver=3.2, crew_codriver=3.2, pods=1.5, vent=1.3, fan=.10, **four(wheel=6.6, caliper=.15, flap=.25))}


def repair_normals(me, M):
    """collapsing edges leaves the skin lumpy, and polished paint shows that at once: skin faces take the smooth normals of the master surfaces again"""
    import body; names = [m.name for m in me.materials]; skin = {i for i, n in enumerate(names) if n in ('paint', 'glass')}
    if not skin: return
    R = M.to_3x3(); Ri = R.inverted(); cur = [Vector(c.vector) for c in me.corner_normals]; cache = {}; out = [tuple(c) for c in cur]
    for p in me.polygons:
        if p.material_index not in skin: continue
        fn = (R @ p.normal).normalized()
        for li in p.loop_indices:
            vi = me.loops[li].vertex_index
            if vi not in cache:
                co = M @ me.vertices[vi].co; best = None; bd = .006
                for k in ('low', 'gh'):
                    loc, nor, idx, dist = body.MASTER[k][0].find_nearest(co, bd)
                    if loc is not None and dist < bd:
                        nn = master_normal(body.MASTER[k], co, .02)
                        if nn is not None: best = Vector(nn); bd = dist
                cache[vi] = best
            mn = cache[vi]
            if mn is not None and mn.dot(fn) > .55: out[li] = tuple((Ri @ mn).normalized())
    me.normals_split_custom_set(out)


WALL = (0.2205, 0.2510, 0.2790, 0.3050)


def light_wall(me, M):
    """the plain skin of a tyre with half the segments and fewer rings, evenly: a decimator would eat it up first, as the tread blocks cost more. Returns the mesh and the points that may still be thinned out"""
    bm = bmesh.new(); bm.from_mesh(me); t = [m.name for m in me.materials].index('tyre'); R = lambda v: math.hypot((M @ v.co).y - oy, (M @ v.co).z - oz); oy, oz = M.translation.y, M.translation.z; todo = {f for f in bm.faces if f.material_index == t}; best = []
    while todo:
        st = [todo.pop()]; isl = st[:]
        while st:
            for e in st.pop().edges:
                for f in e.link_faces:
                    if f in todo: todo.discard(f); st.append(f); isl.append(f)
        if len(isl) > 100: best += isl                                       # a tread block has five faces
    vs = {v for f in best for v in f.verts}; ang = lambda v: math.atan2((M @ v.co).z - oz, (M @ v.co).y - oy); v0 = min(vs, key=lambda v: v.index); a0 = ang(v0); K = {v: round((ang(v) - a0) / (2 * math.pi / 56)) % 56 for v in vs}
    P = {v: (round(R(v), 4), round((M @ v.co).x, 4)) for v in vs}; out = lambda v: abs(P[v][1]) - D.XW; keep = lambda v: P[v][0] > 0.307 and abs(out(v)) > 0.06 or any(abs(P[v][0] - r) < 6e-4 for r in (WALL if out(v) > 0 else WALL[::2])); es = []
    for e in {e for f in best for e in f.edges}:
        a, b = e.verts
        if K[a] == K[b] and K[a] % 2 or K[a] != K[b] and not keep(a): es.append(e)
    bmesh.ops.dissolve_edges(bm, edges=es, use_verts=True, use_face_split=False); wall = {v for v in vs if v.is_valid}; bm.verts.index_update(); free = [v.index for v in bm.verts if v not in wall]; m2 = bpy.data.meshes.new('wall'); bm.to_mesh(m2); [m2.materials.append(m) for m in me.materials if m.name not in m2.materials]; bm.free(); return m2, free


def simpler(n, me, suffix):
    """before the decimator: the band over the windscreen stands a little prouder, or the coarser glass would cut through it; far away nobody sees what stands behind the spokes"""
    import layout; bm = bmesh.new(); bm.from_mesh(me); uv = bm.loops.layers.uv.active; names = [m.name for m in me.materials]; u0, v0, u1, v1 = layout.SUN; far = suffix == '_lod2'
    if n == 'body': p = names.index('paint'); band = [f for f in bm.faces if f.material_index == p and all(u0 - .001 < l[uv].uv.x < u1 + .001 and v0 - .001 < l[uv].uv.y < v1 + .001 for l in f.loops)]; assert band; [setattr(v, 'co', v.co + v.normal * (.007 if far else .0025)) for v in {v for f in band for v in f.verts}]
    if far and n.startswith('wheel_'): bmesh.ops.delete(bm, geom=[f for f in bm.faces if names[f.material_index] not in ('rim', 'tyre')], context='FACES')
    out = bpy.data.meshes.new(n); bm.to_mesh(out); bm.free(); [out.materials.append(m) for m in me.materials if m.name not in out.materials]; return out


def make_lod(objs, target, suffix):
    S = SHARE[suffix]; n0 = {n: tri_count(o) for n, o in objs.items()}; want = {}; free = dict(S)
    left = target
    for _ in range(8):                                                       # nodes that are smaller than their share hand the rest on
        k = left / sum(free[n] for n in free if n in n0); full = [n for n in free if n in n0 and free[n] * k >= n0[n]]
        if not full: break
        for n in full: want[n] = n0[n]; left -= n0[n]; del free[n]
    want.update({n: free[n] * k for n in free if n in n0}); out = {}; dg = None
    for n, ob in objs.items():
        r = min(1.0, max(want[n], 12) / max(1, n0[n])); wall = suffix == '_lod1' and n.startswith('wheel_'); data, rest = light_wall(ob.data, ob.matrix_world) if wall else (simpler(n, ob.data, suffix) if n == 'body' or n.startswith('wheel_') else ob.data, None); tmp = bpy.data.objects.new('tmp', data); bpy.context.scene.collection.objects.link(tmp)
        if wall: r = min(1.0, want[n] / max(1, tri_count(tmp))); vg = tmp.vertex_groups.new(name='rest'); vg.add(rest, 1.0, 'REPLACE')
        if r < .999: md = tmp.modifiers.new('d', 'DECIMATE'); md.ratio = r; md.use_collapse_triangulate = True
        if r < .999 and wall: md.vertex_group = 'rest'
        me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(tmp); me.name = n + suffix; me.validate(clean_customdata=False)
        if n in SKIN: repair_normals(me, ob.matrix_world)
        if n == 'interior' and suffix == '_lod2':
            for v in me.vertices: v.co.x -= math.copysign(.03, v.co.x) if abs(v.co.x) > .5 else 0          # the coarse lining would look out of the doors
        o2 = bpy.data.objects.new(n, me); o2.matrix_world = ob.matrix_world; bpy.context.scene.collection.objects.link(o2); out[n] = o2
    return out


# ------------------------------------------------------------------ the simple shape for shadows and reflections
POD = (2.09, 0.93, 0.47)                                                     # and of the row of lamps: y, z, half its width (parts.py pods())
MIRROR = (0.90, 0.58, 1.02)                                                  # middle of the head of a mirror (parts.py mirrors())


def make_proxy(path):
    """body, glasshouse and two mirrors as closed solids, sampled straight from the design; the game adds the wheels itself. Boxes over the wheels, scoops, sills and the wing belong to its outline"""
    V, F = [], []
    def add(v): V.append(tuple(float(c) for c in v)); return len(V) - 1
    def hull(rows, zt, zb):
        """rows: rings of the right half from the middle of the nose to the middle of the tail, from below upwards; both halves, lid and floor to the middle line"""
        for s in (1, -1):
            f = lambda *q: F.append(q if s > 0 else q[::-1]); I = [[add((p[0] * s, p[1], p[2])) for p in r] for r in rows]; n = len(rows[0]); T = [add((0, p[1], zt(p[1]) if 0 < i < n - 1 else p[2])) for i, p in enumerate(rows[-1])]; B = [add((0, p[1], zb if 0 < i < n - 1 else p[2])) for i, p in enumerate(rows[0])]
            for a, c in zip(I, I[1:]): [f(a[i], c[i], c[i + 1], a[i + 1]) for i in range(n - 1)]
            for i in range(n - 1): f(I[-1][i], T[i], T[i + 1], I[-1][i + 1]); f(I[0][i], I[0][i + 1], B[i + 1], B[i])
    c = np.cumsum(D.LOW_COUNTS); n = D.LOW_COUNTS[2]; pick = [0, c[0], c[1], c[1] + n // 4, c[1] + n // 2, c[1] + n * 3 // 4, c[2], c[3], c[3] + 8, len(D.C0) - 1]; walls = [D.low_wall(np.full(len(D.C0), t))[pick] for t in (0.0, .45, .72, 1.0)]
    for w in walls: w[0, 0] = w[-1, 0] = 0.0
    hull(walls, lambda y: float(D.T_low(0.0, y)), float(D.Z_BOT.min()))
    c = np.cumsum(D.GH_COUNTS); n = D.GH_COUNTS[2]; pick = [0, c[0], c[1], c[1] + n // 3, c[1] + n * 2 // 3, c[2], c[3], len(D.GB) - 1]; walls = [D.gh_wall(np.full(len(D.GB), t))[pick] for t in (0.0, .55, 1.0)]
    for w in walls: w[0, 0] = w[-1, 0] = 0.0
    hull(walls, lambda y: float(D.zc_roof(y)), float(D.GBZ.min()) - .02)
    def block(rows):                                                          # closed solid over equal rings
        n = len(rows[0]); I = [[add(p) for p in r] for r in rows]
        for a, c in zip(I, I[1:]): F.extend((a[i], a[(i + 1) % n], c[(i + 1) % n], c[i]) for i in range(n))
        F.append(tuple(I[0][::-1])); F.append(tuple(I[-1]))
    for s in (-1, 1):
        # the black bands round the arches
        for yc in (D.YW, -D.YW):
            ring = lambda r, z0, n: [(yc + r * math.cos(t), D.ZW + r * math.sin(t)) for t in np.linspace(math.asin((z0 - D.ZW) / r), math.pi - math.asin((z0 - D.ZW) / r), n)]; block([[(s * x, y, z) for y, z in ring(.470, .24, 7) + ring(.392, .24, 7)[::-1]] for x in (.72, .934)])
        block([[(s * x, y, z) for x, z in ((.70, .197), (.915, .197), (.915, .212), (.70, .226))] for y in (.925, -.925)])          # board under the doors
        x = s * (abs(MIRROR[0])); y = MIRROR[1] + .030; z = MIRROR[2]; block([[(x + a * .082, y + d, z + h) for a, h in ((-1, -.036), (1, -.036), (1, .040), (-1, .040))] for d in (-.022, .022)])      # the boxes end ahead of the mirrors' glass: behind it they would be seen in the mirrors
    top = lambda y: float(D.zc_roof(y)); block([[(x, y, top(y) + h) for x, h in ((-w, -.02), (w, -.02), (w * .94, k), (-w * .94, k))] for y, w, k in ((.060, .172, .074), (-.120, .168, .068), (-.405, .158, .010))])          # scoop on the roof
    block([[(x, y, z) for y, z in ((POD[0] + .055, POD[1] - .070), (POD[0] + .055, POD[1] + .070), (POD[0] - .045, POD[1] + .055), (POD[0] - .045, POD[1] - .055))] for x in (-POD[2], POD[2])])          # row of lamps
    bm = bmesh.new(); vs = [bm.verts.new(v) for v in V]; [bm.faces.new([vs[i] for i in f]) for f in F]; bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.triangulate(bm, faces=bm.faces)
    torn = sum(len(e.link_faces) != 2 for e in bm.edges); tc = len(bm.faces); me = bpy.data.meshes.new('proxy'); bm.to_mesh(me); bm.free(); assert not me.validate() and not torn and tc <= 600, (torn, tc)
    me.materials.append(mats.basic('paint')); px = bpy.data.objects.new('proxy', me); bpy.context.scene.collection.objects.link(px); export({'proxy': px}, path); return tc


def info():
    """out/car.json for the game (x right, y up, z back)"""
    import parts, interior; g = lambda p: [round(p[0], 4), round(p[2], 4), round(-p[1], 4)]; I = parts.INFO; json.dump({'eye': g(interior.EYE), 'lamps': {'head': [g(p) for p in I['head']], 'drive': [g(p) for p in I['drive']]}, 'exhaust': [g(p) for p in I['exhaust']], 'brake': [g(p) for p in I['brake_lamp']]}, open(OUT + 'car.json', 'w'), indent=1)


if __name__ == '__main__':
    if '--proxy' in ARGS: T = json.load(open(OUT + 'tris.json')); T['proxy'] = make_proxy(OUT + 'car_proxy.glb'); print('proxy', T['proxy']); json.dump(T, open(OUT + 'tris.json', 'w'), indent=1); sys.exit()
    objs = objects(); info() if '--bodyonly' not in ARGS else None; vertex_colours(objs); T = {'lod0': {n: tri_count(o) for n, o in objs.items()}}; T['lod0_total'] = sum(T['lod0'].values()); print('LOD0', T['lod0_total'], flush=True); bad = [n for n, o in objs.items() if o.data.validate(clean_customdata=False)]; print('repaired by validate():', bad) if bad else None
    export(objs, OUT + 'car_new.glb'); os.replace(OUT + 'car_new.glb', OUT + 'car.glb')
    if '--nolod' not in ARGS and '--bodyonly' not in ARGS:
        for suffix, target in (('_lod1', 42500), ('_lod2', 13300)):
            t0 = time.time(); lo = make_lod(objs, target, suffix); k = suffix[1:]; T[k] = {n: tri_count(o) for n, o in lo.items()}; T[k + '_total'] = sum(T[k].values()); print(suffix, T[k + '_total'], '%.1fs' % (time.time() - t0), flush=True); export(lo, OUT + 'car%s_new.glb' % suffix); os.replace(OUT + 'car%s_new.glb' % suffix, OUT + 'car%s.glb' % suffix); [bpy.data.objects.remove(o) for o in lo.values()]
        T['proxy'] = make_proxy(OUT + 'car_proxy.glb'); print('proxy', T['proxy'])
    json.dump(T, open(OUT + 'tris.json', 'w'), indent=1)
