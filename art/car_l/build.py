"""Rebuild everything: blender -b --python build.py [-- --quick --nolod --out work/exp | --proxy (only that one)]
Writes out/car.glb, out/car_lod1.glb, out/car_lod2.glb, out/car_proxy.glb, out/car.json, out/tris.json"""
import bpy, bmesh, sys, os, math, time, json, struct
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); bpy.ops.wm.read_factory_settings(use_empty=True)
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
import design as D
from common import sstep, tri_count
import body, assembly, mats
import fcntl                                                                 # two builds must never write out/ at the same time
os.makedirs(HERE + '/work', exist_ok=True); _LOCK = open(HERE + '/work/build.lock', 'w'); fcntl.flock(_LOCK, fcntl.LOCK_EX)
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; QUICK = '--quick' in ARGS; OUT = os.path.join(HERE, ARGS[ARGS.index('--out') + 1] if '--out' in ARGS else 'out').rstrip('/') + '/'; os.makedirs(OUT, exist_ok=True)
ROPE = ['rope_%d' % i for i in range(D.ROPE_N)]
NODE_ORDER = ['body', 'bonnet', 'bumper_F', 'wing', 'mirror_R', 'fan', 'lid_L', 'lid_R', 'interior', 'steering_wheel', 'hands', 'needle_rpm', 'needle_speed', 'wheel_FL', 'wheel_FR', 'wheel_RL', 'wheel_RR', 'caliper_FL', 'caliper_FR', 'crew_driver', 'crew_codriver', 'underbody', 'horse'] + ROPE
CLEAR = {'lamp_glass', 'visor'}; CABIN = ('steering_wheel', 'hands', 'needle_rpm', 'needle_speed'); TRAILER = {'horse', *ROPE}


def objects():
    t0 = time.time(); objs = assembly.make(); [mats.basic(n) for n in mats.MATS]
    for n in NODE_ORDER:
        if n not in objs: print('MISSING NODE', n)
    for n in objs:
        if n not in NODE_ORDER: print('EXTRA NODE', n)
    for m in bpy.data.materials:
        if m.name not in mats.MATS: print('UNLISTED MATERIAL', m.name)
    print('built in %.1fs' % (time.time() - t0), flush=True); return {n: objs[n] for n in NODE_ORDER if n in objs}


def dirs(rays): return [(math.sqrt((k + .5) / rays) * math.cos(2.399963 * k), math.sqrt((k + .5) / rays) * math.sin(2.399963 * k), math.sqrt(1 - (k + .5) / rays)) for k in range(rays)]


def vertex_colours(objs, rays=int(os.environ.get('FOC_RAYS', '9'))):
    """red: baked shade, green: where mud collects, blue: edges that lose their paint"""
    t0 = time.time(); far = .50; tree = {}; own = {}
    # who can shade whom: the game shows the hands only from the seat and the outside driver only from outside, the crew is not there in the garage, the horse and its rope move
    def group(n): return 'horse' if n in TRAILER else 'crew' if n.startswith('crew') else 'hands' if n in ('hands', 'steering_wheel') else 'car'
    for grp, takes in dict(horse=('horse',), crew=('car', 'crew'), hands=('car', 'hands'), car=('car',)).items():
        Vs, F = [], []
        for n, ob in objs.items():
            if group(n) not in takes and not (n == 'steering_wheel' and grp in ('crew', 'car')): continue
            me = ob.data; M = ob.matrix_world; skip = {i for i, m in enumerate(me.materials) if m.name in CLEAR}; base = len(Vs); Vs.extend(M @ v.co for v in me.vertices); F.extend(tuple(base + i for i in p.vertices) for p in me.polygons if p.material_index not in skip)
        tree[grp] = BVHTree.FromPolygons(Vs, F)
    coarse, fine = dirs(rays), dirs(rays * 2)
    for n, ob in objs.items():
        me = ob.data; M = ob.matrix_world; R = M.to_3x3(); bvh = tree[group(n)]; ds = fine if n in CABIN + ('interior', 'horse') else coarse; nv = len(me.vertices); col = np.ones((nv, 4), np.float32); lit = {v for p in me.polygons if me.materials[p.material_index].name in ('dash', 'plate') for v in p.vertices}; seen = {}; bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
        for i, v in enumerate(me.vertices):
            p = M @ v.co; no = (R @ v.normal).normalized(); key = (round(p.x, 4), round(p.y, 4), round(p.z, 4), round(no.x, 1), round(no.y, 1), round(no.z, 1)); ao = seen.get(key)
            if ao is None:
                if QUICK: ao = 1.0
                else:
                    a = Vector((0, 0, 1)) if abs(no.z) < .9 else Vector((1, 0, 0)); t = a.cross(no).normalized(); b2 = no.cross(t); o = p + no * .004; occ = 0.0
                    for dx, dy, dz in ds:
                        d = t * dx + b2 * dy + no * dz; h = bvh.ray_cast(o, d, far)
                        if h[0] is not None: occ += 1 - .6 * h[3] / far
                        elif d.z < -.05 and -o.z / d.z < far: occ += 1 - .6 * (-o.z / d.z) / far
                    ao = 1 - occ / len(ds)
                seen[key] = ao
            if n in TRAILER: m = .55 * float(sstep(.30, .02, p.z)) * (n == 'horse')
            else:
                rf = math.hypot(p.y - D.YF, p.z - D.RF); rr = math.hypot(p.y - D.YR, p.z - D.RR); m = .70 * float(sstep(.85, .20, p.z)) + .50 * math.exp(-max(rr - D.RR, 0) / .16) * (abs(p.x) > .40) + .35 * math.exp(-max(rf - D.RF, 0) / .14) * (abs(p.x) > .5); m *= .35 + .65 * float(sstep(.9, .2, no.z))
                if n in CABIN: m = 0.0
            if i in lit: ao = .55 + .45 * ao                                 # faces and signs are there to be read
            bv = bm.verts[i]; cv = 0.0; c = 0
            for e in bv.link_edges:
                dd = bv.co - e.other_vert(bv).co; L = dd.length
                if L > 1e-6: cv += dd.dot(v.normal) / L; c += 1
            col[i] = (max(0, min(1, ao)), max(0, min(1, m)), max(0, min(1, cv / max(c, 1) * 1.7 + .06)), 1)
        bm.free(); ca = me.color_attributes.get('Col') or me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER'); li = np.zeros(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li); ca.data.foreach_set('color', col[li].ravel()); me.color_attributes.active_color = ca; me.color_attributes.render_color_index = list(me.color_attributes).index(ca)
    print('vertex colours in %.1fs' % (time.time() - t0), flush=True)


def export(objs, path):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs.values()]; bpy.context.view_layer.objects.active = list(objs.values())[0]; props = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    kw = dict(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=False, export_normals=True, export_tangents=False, export_materials='EXPORT', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True, export_texcoords=True, export_animations=False, export_skins=False, export_morph=False, export_cameras=False, export_lights=False, export_extras=False, export_image_format='NONE', export_try_sparse_sk=False, export_shared_accessors=False)
    bpy.ops.export_scene.gltf(**{k: v for k, v in kw.items() if k in props}); slim(path)


POLISHED = {'paint', 'metal_bright', 'helmet', 'visor', 'mirror', 'lamp_reflector', 'lamp_glass', 'dash'}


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
# share of the triangles a node may keep, against its size in the full model
WEIGHT = {'_lod1': dict(body=1.0, bonnet=1.5, bumper_F=1.2, wing=1.0, underbody=.55, interior=.55, hands=.35, steering_wheel=.8, crew_driver=1.0, crew_codriver=1.1, horse=0, wheel_FL=.95, wheel_FR=.95, wheel_RL=1.1, wheel_RR=1.1, fan=.8), '_lod2': dict(body=1.0, bonnet=1.6, bumper_F=1.3, wing=1.0, underbody=.35, interior=.30, hands=.10, steering_wheel=.7, crew_driver=1.4, crew_codriver=1.5, horse=0, wheel_FL=.85, wheel_FR=.85, wheel_RL=1.15, wheel_RR=1.15, fan=.4)}
FIXED = {'_lod1': dict(horse=6900, needle_rpm=30, needle_speed=30, **{r: 150 for r in ROPE}), '_lod2': dict(horse=1180, needle_rpm=8, needle_speed=8, **{r: 26 for r in ROPE})}


def thinned(ob, tris, top):
    """drops the small things (tier above `top`), welds the rest, collapses edges and lays the normals anew"""
    bm = bmesh.new(); bm.from_mesh(ob.data); tl = bm.faces.layers.int.get('tier'); kill = [f for f in bm.faces if tl and f[tl] > top]
    if len(kill) < len(bm.faces): bmesh.ops.delete(bm, geom=kill, context='FACES')
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.triangulate(bm, faces=bm.faces); n = len(bm.faces); me = bpy.data.meshes.new('t'); bm.to_mesh(me); bm.free(); [me.materials.append(m) for m in ob.data.materials]
    if n > tris:
        tmp = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(tmp); md = tmp.modifiers.new('d', 'DECIMATE'); md.ratio = tris / n; md.use_collapse_triangulate = True; m2 = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(tmp); bpy.data.meshes.remove(me); me = m2
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6); bmesh.ops.triangulate(bm, faces=bm.faces); bm.normal_update(); es = [e for e in bm.edges if len(e.link_faces) != 2 or e.calc_face_angle(0) > math.radians(58)]; bmesh.ops.split_edges(bm, edges=[e for e in es if len(e.link_faces) == 2]); bm.normal_update(); ns = []
    for v in bm.verts:
        q = Vector((0, 0, 0))
        for f in v.link_faces: q += f.normal * f.calc_area()
        ns.append(tuple(q.normalized()) if q.length > 1e-12 else tuple(v.normal))
    for f in bm.faces: f.smooth = True
    bm.to_mesh(me); bm.free(); me.normals_split_custom_set_from_vertices(ns); ca = me.color_attributes.get('Col'); me.color_attributes.active_color = ca; me.color_attributes.render_color_index = list(me.color_attributes).index(ca); return me


def make_lod(objs, target, suffix, top):
    """fixed shares for horse and rope, the rest is spread by weight; what a small node does not need goes to the others"""
    fix = FIXED[suffix]; W = WEIGHT[suffix]; rest = target - sum(fix.values()); n0 = {}
    for n, o in objs.items():
        if n in fix: continue
        me = o.data; t = me.attributes.get('tier'); tr = np.empty(len(me.polygons), np.int32); t.data.foreach_get('value', tr); lt = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_total', lt); n0[n] = int((lt - 2)[tr <= top].sum())
    share = dict(n0)
    for _ in range(12): k = rest / max(1, sum(share[n] * W.get(n, 1.0) if share[n] * W.get(n, 1.0) < n0[n] else share[n] for n in n0)); share = {n: min(n0[n], n0[n] * W.get(n, 1.0) * k) if _ == 0 else min(n0[n], share[n] * (k if share[n] < n0[n] else 1)) for n in n0}; W = {}
    out = {}
    for n, o in objs.items(): me = thinned(o, max(12, int(fix.get(n, share.get(n, 12)))), top if n not in ('horse',) else max(top, 1) if suffix == '_lod1' else top); me.name = n + suffix; o2 = bpy.data.objects.new(n, me); o2.matrix_world = o.matrix_world; bpy.context.scene.collection.objects.link(o2); out[n] = o2
    return out


def make_proxy(path):
    """a few closed solids set by hand, for shadows and for what mirrors and paint see of it from afar; without horse and rope"""
    bm = bmesh.new(); V = Vector
    def skin(rings, caps=True):
        R = [[bm.verts.new(p) for p in r] for r in rings]; n = len(R[0])
        for a, c in zip(R, R[1:]): [bm.faces.new((a[k], a[(k + 1) % n], c[(k + 1) % n], c[k])) for k in range(n)]
        if caps: bm.faces.new(R[0][::-1]); bm.faces.new(R[-1])
    def rod(pts, radii, n):
        rings = []
        for k, p in enumerate(pts): d = (V(pts[min(k + 1, len(pts) - 1)]) - V(pts[max(k - 1, 0)])).normalized(); u = d.cross(V((0, 0, 1)) if abs(d.z) < .9 else V((0, 1, 0))).normalized(); w = d.cross(u); rings.append([V(p) + (u * math.cos(q * math.tau / n) + w * math.sin(q * math.tau / n)) * radii[k] for q in range(n)])
        skin(rings)
    def box(x0, x1, y0, y1, z0, z1, top=1.0): m = (x0 + x1) / 2; h = (x1 - x0) / 2; skin([[V((m + s * h * k, y, z)) for s, y in ((-1, y0), (1, y0), (1, y1), (-1, y1))] for z, k in ((z0, 1), (z1, top))])
    for s in (-1, 1):
        rod([(s * (D.XW - D.WF / 2), D.YF, D.RF), (s * (D.XW + D.WF / 2), D.YF, D.RF)], [D.RF] * 2, 10); rod([(s * (D.XW - D.WR / 2), D.YR, D.RR), (s * (D.XW + D.WR / 2), D.YR, D.RR)], [D.RR] * 2, 12)
        rod([(s * D.stack_x(1.0), D.MOUTH[1], 1.0), (s * D.MOUTH[0], D.MOUTH[1], D.MOUTH[2])], [D.STACK_R * 1.08] * 2, 5)
        rod([(s * .26, 1.345, 1.290), (s * .41, 1.372, 1.360), (s * .372, 1.418, 1.532)], [.036, .026, .004], 3)
        rod([(s * .40, 1.36, 1.02), (s * .40, 1.555, 1.02)], [.075, .095], 6); rod([(s * D.HOOP_X, D.HOOP_Y, .95), (s * D.HOOP_X, D.HOOP_Y, D.HOOP_Z - .02)], [D.HOOP_R * 1.25] * 2, 4)
        x0, x1 = s * D.GUARD_X0, s * D.GUARD_X1; skin([[V((x, D.YR + r * math.cos(a), D.RR + r * math.sin(a))) for x, r in ((x0, D.GUARD_R - .012), (x1, D.GUARD_R - .012), (x1, D.GUARD_R + .006), (x0, D.GUARD_R + .006))] for a in [D.GUARD_A0 + (D.GUARD_A1 - D.GUARD_A0) * q / 4 for q in range(5)]])
    box(-D.HOOP_X, D.HOOP_X, D.HOOP_Y - .02, D.HOOP_Y + .02, D.HOOP_Z - .045, D.HOOP_Z); box(-.42, .42, D.HOOP_Y + .02, D.HOOP_Y + .12, 1.92, 2.05)
    box(-.255, .255, D.RAD_Y0, D.RAD_Y1, D.RAD_Z0, D.RAD_ZT, .92); box(-.215, .215, D.TANK_Y0, D.RAD_Y0, D.BON_Z, 1.30, .82); box(-.30, .30, .52, 1.22, .66, D.BON_Z, .80); box(-.14, .14, .60, 1.0, 1.29, 1.555, .85); box(-.25, .25, .05, .085, .95, 1.60, .85)
    box(-D.RAIL_X, D.RAIL_X, -.30, 1.44, .52, .70); box(-.20, .20, -1.30, -.30, .45, .90, .75); box(-D.XW, D.XW, D.YR - .09, D.YR + .09, D.RR - .09, D.RR + .09); box(-.24, .24, -1.52, -1.32, .92, 1.08)
    for hip, neck, head, knees, foot in (((0, -.79, 1.10), (0, -.83, 1.52), (0, -.72, 1.708), ((-.185, -.345, 1.15), (.18, -.345, 1.15)), .82), ((-.71, -.415, 1.31), (-.69, -.44, 1.71), (-.655, -.326, 1.90), ((-.735, -.045, 1.33), (-.51, -.04, 1.265)), .74)):
        rod([hip, neck], [.17, .19], 5); h = V(head); c = [bm.verts.new(h + V(q) * .142) for q in ((1, 0, 0), (0, 1, 0), (-1, 0, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))]; [bm.faces.new((c[k], c[(k + 1) % 4], c[4])) and bm.faces.new((c[(k + 1) % 4], c[k], c[5])) for k in range(4)]
        for k in knees: rod([(hip[0] + (k[0] - hip[0]) * .5, hip[1], hip[2]), k, (k[0], k[1] + .24, foot)], [.085, .075, .055], 3)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.triangulate(bm, faces=bm.faces); torn = sum(len(e.link_faces) != 2 for e in bm.edges); tc = len(bm.faces); me = bpy.data.meshes.new('proxy'); bm.to_mesh(me); bm.free(); assert not me.validate() and not torn and tc <= 600, (torn, tc)
    me.materials.append(mats.basic('paint')); px = bpy.data.objects.new('proxy', me); bpy.context.scene.collection.objects.link(px); export({'proxy': px}, path); return tc


def info():
    """out/car.json for the game (x right, y up, z back)"""
    import sheet; g = lambda p: [round(p[0], 4), round(p[2], 4), round(-p[1], 4)]; I = sheet.INFO; m = D.MOUTH; json.dump({'eye': g(D.EYE), 'lamps': {'head': [g(p) for p in I['head']], 'drive': [g(p) for p in I['drive']]}, 'exhaust': [g((-m[0], m[1], m[2])), g(m)], 'brake': [g(p) for p in I['brake']], 'hook': g(D.HOOK), 'horse': g(D.HORSE), 'ring': g(D.RING), 'rope': {'pieces': D.ROPE_N, 'length': D.ROPE_L}}, open(OUT + 'car.json', 'w'), indent=1)


if __name__ == '__main__':
    if '--proxy' in ARGS: T = json.load(open(OUT + 'tris.json')); T['proxy'] = make_proxy(OUT + 'car_proxy.glb'); print('proxy', T['proxy']); json.dump(T, open(OUT + 'tris.json', 'w'), indent=1); sys.exit()
    objs = objects(); info(); vertex_colours(objs); T = {'lod0': {n: tri_count(o) for n, o in objs.items()}}; T['lod0_total'] = sum(T['lod0'].values()); print('LOD0', T['lod0_total'], flush=True); bad = [n for n, o in objs.items() if o.data.validate(clean_customdata=False)]; print('repaired by validate():', bad) if bad else None
    export(objs, OUT + 'car_new.glb'); os.replace(OUT + 'car_new.glb', OUT + 'car.glb')
    if '--nolod' not in ARGS:
        for suffix, target, top in (('_lod1', 60500, 1), ('_lod2', 12700, 0)):
            t0 = time.time(); lo = make_lod(objs, target, suffix, top); [o.data.validate(clean_customdata=False) for o in lo.values()]; k = suffix[1:]; T[k] = {n: tri_count(o) for n, o in lo.items()}; T[k + '_total'] = sum(T[k].values()); print(suffix, T[k + '_total'], 'horse', T[k]['horse'], '%.1fs' % (time.time() - t0)); export(lo, OUT + 'car%s_new.glb' % suffix); os.replace(OUT + 'car%s_new.glb' % suffix, OUT + 'car%s.glb' % suffix); [bpy.data.objects.remove(o) for o in lo.values()]
        T['proxy'] = make_proxy(OUT + 'car_proxy.glb'); print('proxy', T['proxy'])
    json.dump(T, open(OUT + 'tris.json', 'w'), indent=1)
