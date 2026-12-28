"""Rebuild the whole car: blender -b --python build.py [-- --quick --nolod --bodyonly --out work/exp | --proxy (only that one)]
FOC_CAR=<folder> builds the car of another workshop, whose body is a smooth skin (../shell); its design.py then has NODES, EXTRAS, SKIN, SHARE, LEVELS and PROXY of its own. Writes out/car.glb, out/car_lod1.glb, out/car_lod2.glb, out/car_proxy.glb, out/car.json, out/tris.json"""
import bpy, bmesh, sys, os, math, time, json, struct
HOME = os.path.dirname(os.path.abspath(__file__)); HERE = os.path.abspath(os.environ.get('FOC_CAR', HOME)); sys.path[:0] = [HERE] if HERE == HOME else [HERE, HOME + '/../shell', HOME + '/../cockpit', HOME]; bpy.ops.wm.read_factory_settings(use_empty=True)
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
NODE_ORDER = getattr(D, 'NODES', None) or ['body', 'bonnet', 'bootlid', 'door_FL', 'door_FR', 'bumper_F', 'bumper_R', 'mirror_L', 'mirror_R', 'spoiler', 'glass', 'lamps', 'lamps_glass', 'interior', 'steering_wheel', 'hands', 'needle_rpm', 'needle_speed',
              *['wheel_' + t for t in W4], *['caliper_' + t for t in W4], 'wiper_L', 'wiper_R', 'underbody', 'crew_driver', 'crew_codriver', 'lplate_F', 'lplate_R', 'pods', 'vent', 'cage', *['flap_' + t for t in W4]]
EXTRAS = getattr(D, 'EXTRAS', None) or ('pods', 'vent', 'cage', 'lplate_F', 'lplate_R', *['flap_' + t for t in W4])          # what turns the road car into a rally car, and the learner plates: the game may leave any of them off
OWN = getattr(D, 'OWN', None) or {}                                       # what may be missing, with the triangles it gets in the simpler models: it takes nothing from the others and shades nobody
CLEAR = {'glass', 'lamp_glass', 'visor'}; CABIN = ('interior', 'steering_wheel', 'hands', 'needle_rpm', 'needle_speed', 'cage')
SKIN = getattr(D, 'SKIN', None) or ('body', 'bonnet', 'bootlid', 'spoiler', 'door_FL', 'door_FR', 'bumper_F', 'bumper_R', 'glass')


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
    def group(n): return n if any(n in q for q in OWN.values()) else n.split('_')[0] if n in EXTRAS else 'crew' if n.startswith('crew') else 'hands' if n in ('hands', 'steering_wheel') else 'car'
    for g in {group(n) for n in objs}:
        Vs, F = [], []
        for n, ob in objs.items():
            if group(n) not in ('car', g) and not (n == 'steering_wheel' and g in ('car', 'crew')): continue
            me = ob.data; M = ob.matrix_world; skip = {i for i, m in enumerate(me.materials) if m.name in CLEAR}; base = len(Vs); Vs.extend(M @ v.co for v in me.vertices); F.extend(tuple(base + i for i in p.vertices) for p in me.polygons if p.material_index not in skip)
        tree[g] = BVHTree.FromPolygons(Vs, F)
    coarse, fine = dirs(rays), dirs(int(os.environ.get('FOC_CABIN_RAYS', '28')))
    for n, ob in objs.items():
        me = ob.data; M = ob.matrix_world; R = M.to_3x3(); bvh = tree[group(n)]; inside = n in CABIN; ds = fine if inside else coarse; nv = len(me.vertices); col = np.ones((nv, 4), np.float32); skin = n in SKIN and n != 'glass'; anc = me.attributes.get('ancn'); clear = all(m.name in CLEAR for m in me.materials)
        lit = {v for p in me.polygons if me.materials[p.material_index].name in ('dash', 'plate', 'lplate') for v in p.vertices}; seen = {}; bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); lift = .0025 if inside else .006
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
            ao = max(ao, getattr(D, 'SHADE', {}).get(n, 0))
            if i in lit: ao = .55 + .45 * ao                                 # faces and signs are there to be read
            cv = 0.0; c = 0; bv = bm.verts[i]
            for e in bv.link_edges:
                dd = bv.co - e.other_vert(bv).co; L = dd.length
                if L > 1e-6: cv += dd.dot(v.normal) / L; c += 1
            col[i] = (max(0, min(1, ao)), max(0, min(1, m)), max(0, min(1, cv / max(c, 1) * 1.6 + .04)), 1)
        bm.free(); ca = me.color_attributes.get('Col') or me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER'); li = np.zeros(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li); ca.data.foreach_set('color', col[li].ravel()); me.color_attributes.active_color = ca; me.color_attributes.render_color_index = list(me.color_attributes).index(ca)
    print('vertex colours in %.1fs' % (time.time() - t0), flush=True)


def export(objs, path):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs.values()]; bpy.context.view_layer.objects.active = list(objs.values())[0]; props = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    kw = dict(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=False, export_normals=True, export_tangents=False, export_materials='EXPORT', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True, export_texcoords=True, export_animations=False, export_skins=False, export_morph=False, export_cameras=False, export_lights=False, export_extras=False, export_image_format='NONE', export_try_sparse_sk=False, export_shared_accessors=False)
    bpy.ops.export_scene.gltf(**{k: v for k, v in kw.items() if k in props}); slim(path)


POLISHED = {'paint', 'metal_bright', 'helmet', 'visor', 'mirror', 'lamp_reflector', 'lamp_glass', 'dash', 'glass', 'rim'}


def slim(path):
    """packs the vertices: colours in bytes as the game rounds them anyway, places in the picture in 16 bits where they lie inside it, normals in 16 bits on polished things and in 8 on dull ones; what has become the same is stored once"""
    d = open(path, 'rb').read(); n = struct.unpack_from('<I', d, 12)[0]; js = json.loads(d[20:20 + n]); raw = d[20 + n + 8:]; A, W = js['accessors'], js['bufferViews']; TY = {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}; C = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4); out = bytearray(); acc, views = [], []; total = 0
    def get(i): a = A[i]; v = W[a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); return np.frombuffer(raw, TY[a['componentType']], a['count'] * C[a['type']], o).reshape(a['count'], -1)
    def put(arr, comp, typ, target, **kw):
        nonlocal out; out += bytes(-len(out) % 4); st = arr.dtype.itemsize * arr.shape[1]; v = dict(buffer=0, byteOffset=len(out), byteLength=arr.nbytes, target=target)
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
SHARE = getattr(D, 'SHARE', None) or {'_lod1': dict(body=15, bonnet=3.5, bootlid=5, door_FL=3.6, door_FR=3.6, bumper_F=4.2, bumper_R=4.2, mirror_L=1, mirror_R=1, glass=2.6, lamps=7, lamps_glass=1.2, interior=11, steering_wheel=1.6, hands=.6, needle_rpm=.05, needle_speed=.05, wiper_L=.4, wiper_R=.4, underbody=3.4, crew_driver=3.2, crew_codriver=3.2, lplate_F=.4, lplate_R=.4, spoiler=1.6, pods=1.2, vent=1.0, cage=1.6, **four(wheel=5.7, caliper=.4, flap=.35)),
         '_lod2': dict(body=17, bonnet=4.0, bootlid=6, door_FL=4.2, door_FR=4.2, bumper_F=5, bumper_R=5, mirror_L=.9, mirror_R=.9, glass=3.4, lamps=8, lamps_glass=1.2, interior=6, steering_wheel=1.0, hands=.15, needle_rpm=.05, needle_speed=.05, wiper_L=.25, wiper_R=.25, underbody=2.2, crew_driver=3.6, crew_codriver=3.6, lplate_F=.3, lplate_R=.3, spoiler=1.6, pods=1.2, vent=.9, cage=1.0, **four(wheel=4.4, caliper=.15, flap=.3))}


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
                co = M @ me.vertices[vi].co; best = None; bd = .02
                for k in ('low', 'gh'):
                    loc, nor, idx, dist = body.MASTER[k][0].find_nearest(co, bd)
                    if loc is not None and dist < bd:
                        nn = master_normal(body.MASTER[k], co, .02)
                        if nn is not None: best = Vector(nn); bd = dist
                cache[vi] = best
            mn = cache[vi]
            if mn is not None and mn.dot(fn) > .55: out[li] = tuple((Ri @ mn).normalized())
    me.normals_split_custom_set(out)


def tuck(me, M):
    """collapsing edges pushes thin tubes out through the roof: whatever stands above the cabin's skin goes back below it"""
    import body; bvh = body.MASTER['gh'][0]; Mi = M.inverted()
    for v in me.vertices:
        p = M @ v.co
        if p.z < 1.0: continue
        loc, n, i, dist = bvh.find_nearest(p, .25)
        if loc is None: continue
        n = n if n.dot(loc - Vector((0, -.25, .95))) > 0 else -n
        if (loc - p).dot(n) < .012: v.co = Mi @ (loc - n * .012)


_IN = getattr(D, 'TYRE_IN', 0.2210)


def wall_of(y):
    """the rings of the plain skin of a tyre, and its radius: front or rear"""
    i = 0 if y > 0 else 1; rt = getattr(D, 'RADII', (D.RT, D.RT))[i]; at = getattr(D, 'TYRE_INS', (_IN, _IN))[i]; return tuple(at + (r - 0.200) * round((rt - 0.0146 - at) / 0.095, 3) for r in (0.2000, 0.2220, 0.2460, 0.2680, 0.2860)), rt      # as in parts_wheel.py


def light_wall(me, M):
    """the plain skin of a tyre with half the segments and fewer rings, evenly: a decimator would eat it up first, as the tread blocks cost more. Returns the mesh and the points that may still be thinned out"""
    WALL, rt = wall_of(M.translation.y); bm = bmesh.new(); bm.from_mesh(me); t = [m.name for m in me.materials].index('tyre'); R = lambda v: math.hypot((M @ v.co).y - oy, (M @ v.co).z - oz); oy, oz = M.translation.y, M.translation.z; todo = {f for f in bm.faces if f.material_index == t}; best = []
    while todo:
        st = [todo.pop()]; isl = st[:]
        while st:
            for e in st.pop().edges:
                for f in e.link_faces:
                    if f in todo: todo.discard(f); st.append(f); isl.append(f)
        if len(isl) > 100: best += isl                                       # a tread block has five faces
    vs = {v for f in best for v in f.verts}; ang = lambda v: math.atan2((M @ v.co).z - oz, (M @ v.co).y - oy); v0 = min(vs, key=lambda v: v.index); a0 = ang(v0); K = {v: round((ang(v) - a0) / (2 * math.pi / 56)) % 56 for v in vs}
    P = {v: (round(R(v), 4), round((M @ v.co).x, 4)) for v in vs}; out = lambda v: abs(P[v][1]) - abs(M.translation.x); keep = lambda v: P[v][0] > rt - 0.013 and abs(out(v)) > 0.068 or any(abs(P[v][0] - r) < 6e-4 for r in (WALL if out(v) > 0 else WALL[::2])); es = []
    for e in {e for f in best for e in f.edges}:
        a, b = e.verts
        if K[a] == K[b] and K[a] % 2 or K[a] != K[b] and not keep(a): es.append(e)
    bmesh.ops.dissolve_edges(bm, edges=es, use_verts=True, use_face_split=False); wall = {v for v in vs if v.is_valid}; bm.verts.index_update(); free = [v.index for v in bm.verts if v not in wall]; m2 = bpy.data.meshes.new('wall'); bm.to_mesh(m2); [m2.materials.append(m) for m in me.materials if m.name not in m2.materials]; bm.free(); return m2, free


def round_off(me, M):
    """a decimator pulls the tall bars of a farm tyre into spikes: back to the size of the tyre"""
    rt, t = wall_of(M.translation.y)[1], [m.name for m in me.materials].index('tyre')
    for i in {i for p in me.polygons if p.material_index == t for i in p.vertices}:
        x, y, z = me.vertices[i].co; r = math.hypot(y, z); k = min(1, rt / max(r, 1e-6)); w = D.TW / 2 + .003; me.vertices[i].co = (max(-w, min(w, x)), y * k, z * k)


def make_lod(objs, target, suffix):
    S = SHARE[suffix]; n0 = {n: tri_count(o) for n, o in objs.items()}; want = {}; free = dict(S)
    left = target
    for _ in range(8):                                                       # nodes that are smaller than their share hand the rest on
        k = left / sum(free[n] for n in free if n in n0); full = [n for n in free if n in n0 and free[n] * k >= n0[n]]
        if not full: break
        for n in full: want[n] = n0[n]; left -= n0[n]; del free[n]
    want.update({n: free[n] * k for n in free if n in n0}, **OWN.get(suffix, {})); out = {}; dg = None
    for n, ob in objs.items():
        r = min(1.0, max(want[n], 12) / max(1, n0[n])); wall = suffix == '_lod1' and n.startswith('wheel_') and getattr(D, 'THIN_WALL', True); data, rest = light_wall(ob.data, ob.matrix_world) if wall else (ob.data, None); tmp = bpy.data.objects.new('tmp', data); bpy.context.scene.collection.objects.link(tmp)
        if wall: r = min(1.0, want[n] / max(1, tri_count(tmp))); vg = tmp.vertex_groups.new(name='rest'); vg.add(rest, 1.0, 'REPLACE')
        if r < .999: md = tmp.modifiers.new('d', 'DECIMATE'); md.ratio = r; md.use_collapse_triangulate = True
        if r < .999 and wall: md.vertex_group = 'rest'
        me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(tmp); me.name = n + suffix; me.validate(clean_customdata=False)
        if n.startswith('wheel_') and hasattr(D, 'LUGS'): round_off(me, ob.matrix_world)
        if n in SKIN: repair_normals(me, ob.matrix_world)
        if n in ('cage', 'interior'): tuck(me, ob.matrix_world)
        o2 = bpy.data.objects.new(n, me); o2.matrix_world = ob.matrix_world; bpy.context.scene.collection.objects.link(o2); out[n] = o2
    return out


# ------------------------------------------------------------------ the simple shape for shadows and reflections
def solids():
    """body, glasshouse and two mirrors as closed solids, sampled straight from the design; the game adds the wheels itself. The spoiler is not part of it: it moves"""
    V, F = [], []
    def add(v): V.append(tuple(float(c) for c in v)); return len(V) - 1
    def hull(rows, zt, zb):
        """rows: rings of the right half from the middle of the nose to the middle of the tail, from below upwards; both halves, lid and floor to the middle line"""
        for s in (1, -1):
            f = lambda *q: F.append(q if s > 0 else q[::-1]); I = [[add((p[0] * s, p[1], p[2])) for p in r] for r in rows]; n = len(rows[0]); T = [add((0, p[1], zt(p[1]) if 0 < i < n - 1 else p[2])) for i, p in enumerate(rows[-1])]; B = [add((0, p[1], zb if 0 < i < n - 1 else p[2])) for i, p in enumerate(rows[0])]
            for a, c in zip(I, I[1:]): [f(a[i], c[i], c[i + 1], a[i + 1]) for i in range(n - 1)]
            for i in range(n - 1): f(I[-1][i], T[i], T[i + 1], I[-1][i + 1]); f(I[0][i], I[0][i + 1], B[i + 1], B[i])
    c = np.cumsum(D.LOW_COUNTS); pick = [0, c[0] * 2 // 3, c[0], (c[0] + c[1]) // 2, c[1], c[1] + 18, c[1] + 45, c[1] + 75, c[2] - 12, c[2], (c[2] + c[3]) // 2, c[3], c[3] + 9, len(D.C0) - 1]; walls = [D.low_wall(np.full(len(D.C0), t))[pick] for t in (0.0, .30, .72, 1.0)]
    for w in walls: w[0, 0] = w[-1, 0] = 0.0
    hull(walls, lambda y: float(D.T_low(0.0, y)), float(D.Z_BOT.min()))
    c = np.cumsum(D.GH_COUNTS); pick = [0, c[0], c[1], c[1] + 20, c[1] + 42, c[2], c[3], len(D.GB) - 1]; walls = [D.gh_wall(np.full(len(D.GB), t))[pick] for t in (0.0, .55, 1.0)]
    for w in walls: w[0, 0] = w[-1, 0] = 0.0
    hull(walls, lambda y: float(D.zc_roof(y)), float(D.GBZ.min()) - .02)
    for s in (-1, 1):                                                         # the boxes end ahead of the mirrors' glass (y .60-.64): behind it they would be seen in the mirrors as white squares
        x = s * .860; y = .690; z = 1.016; q = [add((x + sx * .086, y + sy * .031, z + sz * .048)) for sz in (-1, 1) for sy in (-1, 1) for sx in (-1, 1)]; F.extend([(q[0], q[2], q[3], q[1]), (q[4], q[5], q[7], q[6]), (q[0], q[1], q[5], q[4]), (q[2], q[6], q[7], q[3]), (q[0], q[4], q[6], q[2]), (q[1], q[3], q[7], q[5])])
    return V, F


def make_proxy(path):
    import body; V, F = getattr(body, 'solids', solids)()
    bm = bmesh.new(); vs = [bm.verts.new(v) for v in V]; [bm.faces.new([vs[i] for i in f]) for f in F]; bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.triangulate(bm, faces=bm.faces)
    torn = sum(len(e.link_faces) != 2 for e in bm.edges); tc = len(bm.faces); me = bpy.data.meshes.new('proxy'); bm.to_mesh(me); bm.free(); assert not me.validate() and not torn and tc <= 600, (torn, tc)
    me.materials.append(mats.basic('paint')); px = bpy.data.objects.new('proxy', me); bpy.context.scene.collection.objects.link(px); export({'proxy': px}, path); return tc


def info():
    """out/car.json for the game (x right, y up, z back)"""
    import parts, interior; g = lambda p: [round(p[0], 4), round(p[2], 4), round(-p[1], 4)]; I = parts.INFO; json.dump({'eye': g(interior.EYE), 'lamps': {'head': [g(p) for p in I['head']], 'drive': [g(p) for p in I['drive']]}, 'exhaust': [g(p) for p in I['exhaust']], **parts.MORE, 'brake': [g(p) for p in I['brake_lamp']]}, open(OUT + 'car.json', 'w', newline='\n'), indent=1)


if __name__ == '__main__':
    if '--proxy' in ARGS: T = json.load(open(OUT + 'tris.json')); T['proxy'] = make_proxy(OUT + 'car_proxy.glb'); print('proxy', T['proxy']); json.dump(T, open(OUT + 'tris.json', 'w'), indent=1); sys.exit()
    objs = objects(); info() if '--bodyonly' not in ARGS else None; vertex_colours(objs); T = {'lod0': {n: tri_count(o) for n, o in objs.items()}}; T['lod0_total'] = sum(T['lod0'].values()); print('LOD0', T['lod0_total'], flush=True); bad = [n for n, o in objs.items() if o.data.validate(clean_customdata=False)]; print('repaired by validate():', bad) if bad else None
    export(objs, OUT + 'car_new.glb'); os.replace(OUT + 'car_new.glb', OUT + 'car.glb')
    if '--nolod' not in ARGS and '--bodyonly' not in ARGS:
        for suffix, target in getattr(D, 'LEVELS', (('_lod1', 36500), ('_lod2', 12000))):
            t0 = time.time(); lo = make_lod(objs, target, suffix); k = suffix[1:]; T[k] = {n: tri_count(o) for n, o in lo.items()}; T[k + '_total'] = sum(T[k].values()); print(suffix, T[k + '_total'], '%.1fs' % (time.time() - t0), flush=True); export(lo, OUT + 'car%s_new.glb' % suffix); os.replace(OUT + 'car%s_new.glb' % suffix, OUT + 'car%s.glb' % suffix); [bpy.data.objects.remove(o) for o in lo.values()]
        T['proxy'] = make_proxy(OUT + 'car_proxy.glb'); print('proxy', T['proxy'])
    json.dump(T, open(OUT + 'tris.json', 'w'), indent=1)
