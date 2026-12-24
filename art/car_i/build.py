"""Rebuild the whole car: blender -b --python build.py [-- --quick]
Writes out/car.glb, out/car_lod1.glb, out/car_lod2.glb, out/car_proxy.glb, out/tris.json"""
import bpy, bmesh, sys, os, math, time, json
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
bpy.ops.wm.read_factory_settings(use_empty=True)
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
import design as D
from common import *
import body, parts, interior, mats, layout

OUT = HERE + '/out/'
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
QUICK = '--quick' in ARGS
if '--out' in ARGS:                                 # build beside the delivered files:  -- --out work/exp
    OUT = os.path.join(HERE, ARGS[ARGS.index('--out') + 1]).rstrip('/') + '/'
    os.makedirs(OUT, exist_ok=True)
NODE_ORDER = ['body', 'bonnet', 'bootlid', 'door_FL', 'door_FR', 'door_RL', 'door_RR', 'bumper_F', 'bumper_R', 'wing',
              'mirror_L', 'mirror_R', 'glass', 'lamps', 'lamps_glass', 'interior', 'steering_wheel', 'hands', 'needle_rpm', 'needle_speed',
              'wheel_FL', 'wheel_FR', 'wheel_RL', 'wheel_RR', 'caliper_FL', 'caliper_FR', 'caliper_RL', 'caliper_RR',
              'wiper_L', 'wiper_R', 'flap_FL', 'flap_FR', 'flap_RL', 'flap_RR', 'crew_driver', 'crew_codriver', 'underbody']
NO_OCCLUDE = {'glass', 'lamp_glass', 'visor', 'mesh'}


def build_objects():
    t0 = time.time()
    body.build_body()
    parts.build_all()
    interior.build_all()
    for n in mats.MATS:
        mats.basic(n)
    objs = {}
    for node in NODE_ORDER:
        if node not in body.PARTS:
            print('MISSING NODE', node); continue
        org = interior.NODE_MATRIX.get(node, parts.NODE_ORIGIN.get(node, (0, 0, 0)))
        objs[node] = body.assemble(node, org)
    for node in body.PARTS:
        if node not in objs:
            print('EXTRA NODE', node)
    for m in list(bpy.data.materials):
        if m.name not in mats.MATS:
            print('UNLISTED MATERIAL', m.name)
    print('built in %.1fs' % (time.time() - t0))
    return objs


def assign_paint_uv(objs):
    for node, ob in objs.items():
        me = ob.data
        pi = [i for i, m in enumerate(me.materials) if m.name == 'paint']
        if not pi:
            continue
        pi = pi[0]
        uv = me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap')
        M = ob.matrix_world; R = M.to_3x3()
        cn = me.corner_normals
        A = me.attributes.get('anc'); AN = me.attributes.get('ancn')
        for p in me.polygons:
            if p.material_index != pi:
                continue
            if p.loop_total and uv.data[p.loop_start].uv.x < -0.5:
                # explicit atlas coordinates were stored as (-1 - u, v) by the part builder
                for li in p.loop_indices:
                    q = uv.data[li].uv
                    uv.data[li].uv = (-1.0 - q.x, q.y)
                continue
            anchored = [vi for vi in p.vertices if AN is not None and Vector(AN.data[vi].vector).length > 0.5]
            if anchored:
                n = (R @ Vector(AN.data[anchored[0]].vector)).normalized()
            else:
                n = Vector((0, 0, 0))
                for li in p.loop_indices:
                    n += Vector(cn[li].vector)
                n = (R @ n)
                if n.length < 1e-6:
                    n = R @ p.normal
                n.normalize()
            where = {me.loops[li].vertex_index: (M @ Vector(A.data[me.loops[li].vertex_index].vector) if me.loops[li].vertex_index in anchored else M @ me.vertices[me.loops[li].vertex_index].co) for li in p.loop_indices}
            mid = sum((where[vi] for vi in (anchored or where)), Vector()) / len(anchored or where)
            for li in p.loop_indices:
                vi = me.loops[li].vertex_index
                if anchored and vi in anchored:
                    co = M @ Vector(A.data[vi].vector)
                else:
                    co = M @ me.vertices[vi].co
                uv.data[li].uv = layout.paint_uv(node, tuple(co), tuple(n), tuple(mid))


def lamp_glass_uv(objs):
    ob = objs.get('lamps_glass')
    if not ob:
        return
    me = ob.data
    uv = me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap')
    for l in me.loops:
        co = ob.matrix_world @ me.vertices[l.vertex_index].co
        # flutes run vertically in front/rear view: u depends on x only (plus the plan wrap at the corners)
        ax = abs(co.x)
        yr = float(D.front_y(ax)) if co.y > 0 else float(D.rear_y(ax))
        sgn = 1.0 if co.x >= 0 else -1.0
        uv.data[l.index].uv = ((co.x + sgn * abs(yr - (D.YF if co.y > 0 else D.YR)) * 0.6) * 6.0, co.z * 6.0)


CABIN = ('interior', 'steering_wheel', 'hands', 'needle_rpm', 'needle_speed')


def sky_dirs(rays):
    out = []
    for k in range(rays):
        u = (k + 0.5) / rays; ph = 2.399963 * k
        r = math.sqrt(u); out.append((r * math.cos(ph), r * math.sin(ph), math.sqrt(1 - u)))
    return out


def vertex_colours(objs, rays=8):
    t0 = time.time()
    V = []; F = []
    for node, ob in objs.items():
        me = ob.data; M = ob.matrix_world
        skip = {i for i, m in enumerate(me.materials) if m.name in NO_OCCLUDE}
        base = len(V)
        V.extend(M @ v.co for v in me.vertices)
        for p in me.polygons:
            if p.material_index in skip:
                continue
            F.append(tuple(base + i for i in p.vertices))
    bvh = BVHTree.FromPolygons(V, F)
    rng = np.random.default_rng(3)
    coarse = sky_dirs(rays); fine = sky_dirs(int(os.environ.get('FOC_CABIN_RAYS', '36')))
    MAXD = 0.55
    for node, ob in objs.items():
        me = ob.data; M = ob.matrix_world; R = M.to_3x3()
        inside = node in CABIN; dirs = fine if inside else coarse; rays = len(dirs)
        nv = len(me.vertices)
        col = np.ones((nv, 4), np.float32)
        isglass = all(m.name in NO_OCCLUDE for m in me.materials)
        bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
        for i, v in enumerate(me.vertices):
            p = M @ v.co; n = (R @ v.normal).normalized()
            # --- AO
            if QUICK:
                ao = 1.0
            else:
                a = Vector((0, 0, 1)) if abs(n.z) < 0.9 else Vector((1, 0, 0))
                t = a.cross(n).normalized(); b2 = n.cross(t)
                o = p + n * (0.0025 if inside else 0.006)
                occ = 0.0
                for dx, dy, dz in dirs:
                    d = t * dx + b2 * dy + n * dz
                    hit = bvh.ray_cast(o, d, MAXD)
                    if hit[0] is not None:
                        occ += 1.0 - 0.6 * hit[3] / MAXD
                    elif d.z < -0.05 and -o.z / d.z < MAXD:
                        occ += 1.0 - 0.6 * (-o.z / d.z) / MAXD
                ao = 1.0 - occ / rays
            # --- mud
            yw = D.YW if p.y > 0 else -D.YW
            rho = math.hypot(p.y - yw, p.z - D.ZW)
            m = 0.75 * float(sstep(0.95, 0.22, p.z))
            m += 0.55 * math.exp(-max(rho - 0.40, 0.0) / 0.16) * (1.0 if (p.y - yw) < 0.05 else 0.45) * (abs(p.x) > 0.5)
            m += 0.45 * float(sstep(-1.9, -2.12, p.y)) * float(sstep(1.05, 0.55, p.z))
            m *= 0.35 + 0.65 * float(sstep(0.9, 0.2, n.z))
            if inside:
                m = 0.0                                  # nobody throws mud at the instruments
            if isglass:
                m *= 0.35
            # --- convexity / edge wear
            bv = bm.verts[i]
            cv = 0.0; cnt = 0
            for e in bv.link_edges:
                o2 = e.other_vert(bv)
                dd = bv.co - o2.co
                L = dd.length
                if L > 1e-6:
                    cv += dd.dot(v.normal) / L; cnt += 1
            cv = max(0.0, min(1.0, (cv / max(cnt, 1)) * 2.2 + 0.08))
            col[i] = (max(0.0, min(1.0, ao)), max(0.0, min(1.0, m)), cv, 1.0)
        cloth, faces_ = set(), set()                                 # white faces and white cloth show every speck of the baked shade: calm it down
        for p in me.polygons:
            m_ = me.materials[p.material_index].name
            if m_ == 'dash': faces_.update(p.vertices)
            elif m_ == 'suit' and not QUICK: cloth.update(p.vertices)
        for i in faces_: col[i, 0] = max(col[i, 0], 0.93)
        for _ in range(6):
            new = {i: (col[i, 0] + sum(col[e.other_vert(bm.verts[i]).index, 0] for e in bm.verts[i].link_edges)) / (1 + len(bm.verts[i].link_edges)) for i in cloth}
            for i, q in new.items(): col[i, 0] = q
        bm.free()
        ca = me.color_attributes.get('Col') or me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
        li = np.zeros(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li)
        ca.data.foreach_set('color', col[li].ravel())
        me.color_attributes.active_color = ca
        try:
            me.color_attributes.render_color_index = list(me.color_attributes).index(ca)
        except Exception:
            pass
    print('vertex colours in %.1fs' % (time.time() - t0))


def slim(path):
    """vertex colours from 16 to 8 bits a channel (the game keeps 8): about a megabyte less"""
    import struct
    d = open(path, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); B = d[28 + n:]
    cols = {p['attributes']['COLOR_0'] for m in j['meshes'] for p in m['primitives'] if 'COLOR_0' in p['attributes']}
    users = {}
    for i, a in enumerate(j['accessors']): users.setdefault(a['bufferView'], []).append(i)
    out = bytearray()
    for k, v in enumerate(j['bufferViews']):
        q = B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]; ids = users.get(k, [])
        if len(ids) == 1 and ids[0] in cols and j['accessors'][ids[0]]['componentType'] == 5123 and 'byteStride' not in v:
            q = np.round(np.frombuffer(q, '<u2').astype(np.float64) / 257.0).astype(np.uint8).tobytes(); j['accessors'][ids[0]]['componentType'] = 5121; j['accessors'][ids[0]]['normalized'] = True
        out += b'\0' * (-len(out) % 4); v['byteOffset'] = len(out); v['byteLength'] = len(q); out += q
    out += b'\0' * (-len(out) % 4); j['buffers'][0]['byteLength'] = len(out); h = json.dumps(j, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4)
    open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(h) + len(out)) + struct.pack('<I4s', len(h), b'JSON') + h + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out))


def export(objs, path):
    bpy.ops.object.select_all(action='DESELECT')
    for ob in objs.values():
        ob.select_set(True)
    bpy.context.view_layer.objects.active = list(objs.values())[0]
    props = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    kw = dict(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=False,
              export_normals=True, export_tangents=False, export_materials='EXPORT', export_vertex_color='ACTIVE',
              export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True,
              export_texcoords=True, export_animations=False, export_skins=False, export_morph=False,
              export_cameras=False, export_lights=False, export_extras=False, export_image_format='NONE',
              export_try_sparse_sk=False, export_shared_accessors=False)
    kw = {k: v for k, v in kw.items() if k in props}
    bpy.ops.export_scene.gltf(**kw); slim(path)
    print('exported', path, os.path.getsize(path) // 1024, 'KiB')


def tri_table(objs):
    return {n: tri_count(o) for n, o in objs.items()}


# parts that are hidden or tiny at a distance give their triangles to the body and wheels
LOD_W = {'interior': 0.5, 'underbody': 0.45, 'crew_driver': 0.5, 'crew_codriver': 0.5, 'hands': 0.4,
         'steering_wheel': 0.5, 'needle_rpm': 0.3, 'needle_speed': 0.3,
         'caliper_FL': 0.5, 'caliper_FR': 0.5, 'caliper_RL': 0.5, 'caliper_RR': 0.5}


BASE_W = {}
OLD_CABIN = {'interior': 11000, 'steering_wheel': 1272, 'hands': 888, 'needle_rpm': 56, 'needle_speed': 56}
CH_MATS = ('lamp_tail', 'lamp_brake', 'lamp_reverse', 'lamp_indicator')


def split_chambers(ob):
    """The ribbed tail lamp chambers do not survive decimation (the lamps turn black at a distance):
    take them out and return flat stand-ins as (material, lower row, upper row)."""
    me = ob.data; M = ob.matrix_world
    bm = bmesh.new(); bm.from_mesh(me)
    names = [m.name for m in me.materials]
    groups = {}; kill = []
    for f in bm.faces:
        nm = names[f.material_index]
        c = M @ f.calc_center_median()
        if nm in CH_MATS and c.y < -1.9 and 0.765 < c.z < 0.945 and nm != 'lamp_tail':
            kill.append(f)
            groups.setdefault((nm, c.x > 0), set()).update(f.verts)
    quads = []
    for (nm, right), vs in groups.items():
        pts = [v.co.copy() for v in vs]
        z0 = min(p.z for p in pts); z1 = max(p.z for p in pts)
        lo = sorted([p for p in pts if p.z < z0 + 0.004], key=lambda p: p.x)
        hi = sorted([p for p in pts if p.z > z1 - 0.004], key=lambda p: p.x)
        pick = lambda L: [L[round(i * (len(L) - 1) / 3)] for i in range(4)]
        if len(lo) >= 2 and len(hi) >= 2:
            quads.append((nm, pick(lo), pick(hi)))
    bmesh.ops.delete(bm, geom=kill, context='FACES')
    me2 = bpy.data.meshes.new('lamps_nochamber'); bm.to_mesh(me2); bm.free()
    if not me2.materials:
        for m in me.materials:
            me2.materials.append(m)
    return me2, quads


def add_flat_chambers(me2, quads):
    bm = bmesh.new(); bm.from_mesh(me2)
    col = bm.loops.layers.color.get('Col')
    names = [m.name for m in me2.materials]
    for nm, lo, hi in quads:
        if nm not in names:
            me2.materials.append(mats.basic(nm)); names.append(nm)
        mi = names.index(nm)
        for i in range(len(lo) - 1):
            if (lo[i] - lo[i + 1]).length < 1e-5:
                continue
            f = bm.faces.new([bm.verts.new(p) for p in (lo[i], lo[i + 1], hi[i + 1], hi[i])])
            f.material_index = mi; f.smooth = True
            f.normal_update()
            if f.normal.y > 0:
                f.normal_flip()
            if col:
                for lp in f.loops:
                    lp[col] = (0.8, 0.25, 0.0, 1.0)
    bm.to_mesh(me2); bm.free()
    ca = me2.color_attributes.get('Col')
    if ca:
        me2.color_attributes.active_color = ca
        try:
            me2.color_attributes.render_color_index = list(me2.color_attributes).index(ca)
        except Exception:
            pass


def make_lod(objs, target, suffix, floor=24):
    for n, was in OLD_CABIN.items():                     # the body keeps exactly the share of triangles it had with the plain cabin
        LOD_W[n] = BASE_W.setdefault(n, LOD_W.get(n, 1.0)) * was / max(1, tri_count(objs[n]))
    total = sum(tri_count(o) * LOD_W.get(n, 1.0) for n, o in objs.items())
    ratio = target / total
    dg = bpy.context.evaluated_depsgraph_get()
    out = {}
    for it in range(3):
        for o in out.values():
            bpy.data.objects.remove(o)
        out = {}
        for node, ob in objs.items():
            tc = tri_count(ob)
            r = min(1.0, max(ratio * LOD_W.get(node, 1.0), floor / max(tc, 1)))
            src, quads = (split_chambers(ob) if node == 'lamps' else (ob.data, None))
            tmp = bpy.data.objects.new('tmp', src)
            bpy.context.scene.collection.objects.link(tmp)
            md = tmp.modifiers.new('d', 'DECIMATE'); md.ratio = r
            md.use_collapse_triangulate = True
            dg = bpy.context.evaluated_depsgraph_get()
            me2 = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
            bpy.data.objects.remove(tmp)
            me2.name = node + suffix
            if quads:
                add_flat_chambers(me2, quads)
            me2.validate(clean_customdata=False)
            o2 = bpy.data.objects.new(node, me2)
            o2.matrix_world = ob.matrix_world
            bpy.context.scene.collection.objects.link(o2)
            out[node] = o2
        tot = sum(tri_count(o) for o in out.values())
        if tot <= target:
            break
        ratio *= 0.93 * target / tot
    for node, o in out.items():                          # thinning thin tubes sometimes throws a corner far away: put it back on the part
        src = objs[node].data; tree = BVHTree.FromPolygons([v.co for v in src.vertices], [tuple(p.vertices) for p in src.polygons]); n = 0
        for v in o.data.vertices:
            loc, no, i, d = tree.find_nearest(v.co)
            if d is not None and d > 0.035: v.co = loc; n += 1
        if n: print('put back', n, 'corners of', node, suffix)
        if node in SKIN: smooth_like(o.data, src, tree)
    return out


SKIN = ('body', 'bonnet', 'bootlid', 'door_FL', 'door_FR', 'door_RL', 'door_RR', 'bumper_F', 'bumper_R')


def smooth_like(me, src, tree):
    """give the thinned panels the shading of the full ones: every corner takes the normal of the full panel at that place"""
    from mathutils.interpolate import poly_3d_calc
    cn = [Vector(c.vector) for c in src.corner_normals]; ps = [(p.loop_start, [src.vertices[v].co for v in p.vertices], p.normal.copy()) for p in src.polygons]
    old = [Vector(c.vector) for c in me.corner_normals]; new = list(old); memo = {}
    for p in me.polygons:
        fn = p.normal
        for li in p.loop_indices:
            vi = me.loops[li].vertex_index; key = (vi, round(fn.x * 2), round(fn.y * 2), round(fn.z * 2)); got = memo.get(key)
            if got is None:
                best = None
                for loc, n, i, d in tree.find_nearest_range(me.vertices[vi].co, 0.018):
                    if ps[i][2].dot(fn) > 0.55 and (best is None or d < best[0]): best = (d, i, loc)
                if best:
                    s0, cs, _ = ps[best[1]]; w = poly_3d_calc(cs, best[2]); got = sum((cn[s0 + k] * q for k, q in enumerate(w)), Vector())
                    got = got.normalized() if got.length > 0.2 and got.dot(fn) > 0.25 else old[li]
                else: got = old[li]
                memo[key] = got
            new[li] = got
    for p in me.polygons: p.use_smooth = True
    me.normals_split_custom_set(new)


def make_proxy(path, maxtris=590):
    obs = []
    for key in ('low_ob', 'gh_ob'):
        src = body.MASTER[key]
        bm = bmesh.new(); bm.from_mesh(src.data)
        be = [e for e in bm.edges if e.is_boundary]
        bmesh.ops.holes_fill(bm, edges=be, sides=0)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new('px'); bm.to_mesh(me); bm.free()
        ob = bpy.data.objects.new('px', me); bpy.context.scene.collection.objects.link(ob)
        obs.append(ob)
    bpy.ops.object.select_all(action='DESELECT')
    for ob in obs:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    rm = ob.modifiers.new('r', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = 0.035; rm.use_smooth_shade = True
    dm = ob.modifiers.new('d', 'DECIMATE')
    dg = bpy.context.evaluated_depsgraph_get()
    dm.ratio = 0.05; maxtris -= 60
    for _ in range(6):
        dg = bpy.context.evaluated_depsgraph_get()
        me2 = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        tc = sum(len(p.vertices) - 2 for p in me2.polygons)
        if tc <= maxtris:
            break
        dm.ratio *= 0.9 * maxtris / tc
    px = bpy.data.objects.new('proxy', me2); bpy.context.scene.collection.objects.link(px)
    me2.materials.append(mats.basic('paint'))
    for p in me2.polygons:
        p.use_smooth = True
    bpy.data.objects.remove(ob)
    bm = bmesh.new(); bm.from_mesh(me2)                     # the wing throws a shadow too: two planks and two end plates
    for size, at, tilt in (((1.47, 0.27, 0.022), (0, -2.02, parts.WZ1 + 0.018), -0.157), ((1.47, 0.16, 0.014), (0, -2.02, parts.WZ2 + 0.006), -0.10), ((0.012, 0.33, 0.20), (0.741, -2.03, 1.29), 0), ((0.012, 0.33, 0.20), (-0.741, -2.03, 1.29), 0), ((0.018, 0.13, 0.30), (0.52, -1.94, 1.15), 0.1)):
        bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation(at) @ Matrix.Rotation(tilt, 4, 'X') @ Matrix.Diagonal((*size, 1)))
    bm.to_mesh(me2); bm.free()
    for p in me2.polygons: p.material_index = 0
    export({'proxy': px}, path)
    tc = tri_count(px)
    bpy.data.objects.remove(px)
    return tc


def write_car_json():
    from builder import front_pt, rear_pt
    g = lambda p: [round(p[0], 4), round(p[2], 4), round(-p[1], 4)]
    at = lambda fn, x, z: g(fn(x, z)[0])
    head = [at(front_pt, sx * x, z) for sx in (-1, 1) for x, z, r, m in parts.EYES3[:2]]; drive = [at(front_pt, sx * x, z) for sx in (-1, 1) for x, z in body.DL]
    brake = [at(rear_pt, sx * x, 0.865) for sx in (-1, 1) for x in (0.46, 0.57, 0.68)]
    json.dump({'eye': EYE, 'lamps': {'head': head, 'drive': drive}, 'exhaust': [[0.5, 0.272, 2.236]], 'brake': brake}, open(OUT + 'car.json', 'w'), indent=1)


EYE = [0.36, 1.12, 0.20]                        # game axes: right, up, back


if __name__ == '__main__':
    objs = build_objects()
    assign_paint_uv(objs)
    lamp_glass_uv(objs)
    vertex_colours(objs)
    tris = {'lod0': tri_table(objs)}
    tris['lod0_total'] = sum(tris['lod0'].values())
    print('LOD0 total', tris['lod0_total'])
    os.makedirs(OUT, exist_ok=True)
    export(objs, OUT + 'car_new.glb')
    os.replace(OUT + 'car_new.glb', OUT + 'car.glb')
    bpy.ops.wm.save_as_mainfile(filepath=HERE + '/work/car.blend')
    if '--nolod' not in ARGS:
        for suffix, target in (('_lod1', 68500), ('_lod2', 13800)):
            lo = make_lod(objs, target, suffix)
            tris[suffix[1:]] = tri_table(lo); tris[suffix[1:] + '_total'] = sum(tris[suffix[1:]].values())
            print(suffix, tris[suffix[1:] + '_total'])
            export(lo, OUT + 'car%s_new.glb' % suffix)
            os.replace(OUT + 'car%s_new.glb' % suffix, OUT + 'car%s.glb' % suffix)
            for o in lo.values():
                bpy.data.objects.remove(o)
        tris['proxy'] = make_proxy(OUT + 'car_proxy.glb')
        print('proxy', tris['proxy'])
    json.dump(tris, open(OUT + 'tris.json', 'w'), indent=1)
    write_car_json()
