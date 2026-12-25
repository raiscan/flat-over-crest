"""Builds a whole van: blender -b --python common/build.py -- --van dripper [--quick] [--nolod]
Writes car.glb, car_lod1.glb, car_lod2.glb, car_proxy.glb, car.json, tris.json in out/<van>/"""
import bpy, bmesh, sys, os, math, time, json
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import van
bpy.ops.wm.read_factory_settings(use_empty=True)
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
import design as D
from common import *
import body, parts, interior, mats, layout
from build_uv import assign_paint_uv

OUT = van.OUT; WORK = van.WORK; DR = van.DR
import fcntl                                        # two builds must never write out/ at the same time
_LOCK = open(WORK + 'build.lock', 'w'); fcntl.flock(_LOCK, fcntl.LOCK_EX)
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
QUICK = '--quick' in ARGS
if '--out' in ARGS:                                 # build beside the delivered files:  -- --out work/exp
    OUT = os.path.join(van.ROOT, ARGS[ARGS.index('--out') + 1]).rstrip('/') + '/'
    os.makedirs(OUT, exist_ok=True)
NODE_ORDER = ['body', 'bonnet', 'door_FL', 'door_FR', 'door_RL', 'door_RR', 'bumper_F', 'bumper_R', 'lplate_F', 'lplate_R',
              'mirror_L', 'mirror_R', 'glass', 'lamps', 'lamps_glass', 'interior', 'steering_wheel', 'hands', 'needle_rpm', 'needle_speed',
              'wheel_FL', 'wheel_FR', 'wheel_RL', 'wheel_RR', 'caliper_FL', 'caliper_FR', 'caliper_RL', 'caliper_RR',
              'wiper_L', 'wiper_R', 'flap_FL', 'flap_FR', 'flap_RL', 'flap_RR', 'crew_driver', 'crew_codriver', 'underbody'] + (['wobble_cone', 'wobble_mini'] if DR else ['wing'])
NO_OCCLUDE = {'glass', 'lamp_glass', 'visor'}
GOES = ('lplate', 'wing', 'wobble', 'flap')                       # the game takes these off or moves them: no shadow of theirs stays on the paint


def build_objects():
    t0 = time.time()
    body.build_body()
    if '--bodyonly' not in ARGS:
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
        wrap = 0.066 * (ax / 0.90) ** 2.3 if co.y > 0 else 0.10 * float(sstep(0.80, 0.99, ax))
        sgn = 1.0 if co.x >= 0 else -1.0
        uv.data[l.index].uv = ((co.x + sgn * wrap * 0.6) * 6.0, co.z * 6.0)


CABIN = ('interior', 'steering_wheel', 'hands', 'needle_rpm', 'needle_speed', 'wobble_mini')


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
            if p.material_index in skip or node.startswith(GOES):
                continue
            F.append(tuple(base + i for i in p.vertices))
    bvh = BVHTree.FromPolygons(V, F)
    rng = np.random.default_rng(3)
    coarse = sky_dirs(rays); fine = sky_dirs(int(os.environ.get('FOC_CABIN_RAYS', '36')))
    MAXD = 0.55
    for node, ob in objs.items():
        skin = node in SKIN; anc = ob.data.attributes.get('ancn')
        inside = node in CABIN; dirs = fine if inside else coarse; rays = len(dirs)
        me = ob.data; M = ob.matrix_world; R = M.to_3x3()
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
                occ = 0.0; bare = skin and (anc is None or Vector(anc.data[i].vector).length < 0.5)
                for dx, dy, dz in dirs:
                    d = t * dx + b2 * dy + n * dz
                    hit = bvh.ray_cast(o, d, MAXD)
                    if bare and hit[0] is not None and hit[3] < 0.014:          # a lamp or a handle standing on the panel must not leave a dark patch round it
                        hit = bvh.ray_cast(o + d * 0.016, d, MAXD)
                    if hit[0] is not None:
                        occ += 1.0 - 0.6 * hit[3] / MAXD
                    elif d.z < -0.05 and -o.z / d.z < MAXD:
                        occ += 1.0 - 0.6 * (-o.z / d.z) / MAXD
                ao = 1.0 - occ / rays
            # --- mud
            yw = D.YW if p.y > 0 else -D.YW
            rho = math.hypot(p.y - yw, p.z - D.ZW)
            m = 0.75 * float(sstep(0.98, 0.24, p.z))
            m += 0.55 * math.exp(-max(rho - 0.44, 0.0) / 0.15) * (1.0 if (p.y - yw) < 0.05 else 0.45) * (abs(p.x) > 0.5)
            m += (0.45 if DR else 0.55) * float(sstep(D.YT + 0.35, D.YT + 0.05, p.y)) * float(sstep(1.75 if DR else 1.95, 0.60, p.z))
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
    bpy.ops.export_scene.gltf(**kw)
    print('exported', os.path.basename(path), os.path.getsize(path) // 1024, 'KiB'); slim(path)


def slim(path):
    """vertex colours from two bytes a channel to one, rounded as the game itself rounds them when it loads: half a megabyte less, the same picture"""
    import struct
    d = open(path, 'rb').read(); n = struct.unpack_from('<I', d, 12)[0]; js = json.loads(d[20:20 + n]); bin_ = d[20 + n + 8:]; out = bytearray(); A = js['accessors']
    col = {p['attributes']['COLOR_0'] for m in js['meshes'] for p in m['primitives'] if 'COLOR_0' in p['attributes']}; by = {A[i]['bufferView']: A[i] for i in col if A[i]['componentType'] == 5123 and A[i]['type'] == 'VEC4'}
    for i, v in enumerate(js['bufferViews']):
        b = bin_[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]
        if i in by: b = np.rint(np.frombuffer(b, '<u2') * (255.0 / 65535.0)).astype(np.uint8).tobytes(); by[i]['componentType'] = 5121; by[i]['normalized'] = True; [by[i].pop(k, None) for k in ('min', 'max')]
        out += bytes(-len(out) % 4); v['byteOffset'] = len(out); v['byteLength'] = len(b); out += b
    out += bytes(-len(out) % 4); js['buffers'][0]['byteLength'] = len(out); t = json.dumps(js, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
    open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(t) + len(out)) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out)); print('slim', os.path.basename(path), os.path.getsize(path) // 1024, 'KiB')


def tri_table(objs):
    return {n: tri_count(o) for n, o in objs.items()}


# parts that are hidden or tiny at a distance give their triangles to the body and wheels
SKIN = ('body', 'bonnet', 'door_FL', 'door_FR', 'door_RL', 'door_RR', 'glass')
LOD_W = {'body': 1.2, 'bonnet': 1.3, 'door_FL': 1.3, 'door_FR': 1.3, 'door_RL': 1.1, 'door_RR': 1.1, 'wobble_cone': 0.9, 'wobble_mini': 0.4, 'wing': 0.7, 'flap_FL': 0.5, 'flap_FR': 0.5, 'flap_RL': 0.5, 'flap_RR': 0.5, 'bumper_F': 1.0, 'bumper_R': 0.9, 'lplate_F': 0.35, 'lplate_R': 0.8,
         'wheel_FL': 0.8, 'wheel_FR': 0.8, 'wheel_RL': 0.8, 'wheel_RR': 0.8, 'lamps': 0.7,
         'interior': 0.5, 'underbody': 0.45, 'crew_driver': 0.5, 'crew_codriver': 0.5, 'hands': 0.4,
         'steering_wheel': 0.5, 'needle_rpm': 0.3, 'needle_speed': 0.3,
         'caliper_FL': 0.5, 'caliper_FR': 0.5, 'caliper_RL': 0.5, 'caliper_RR': 0.5}


BASE_W = {}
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
        if nm in CH_MATS and c.y < D.YT + 0.12 and 0.66 < c.z < 1.10:
            kill.append(f)
            groups.setdefault((nm, c.x > 0), set()).update(f.verts)
    quads = []
    clusters = []
    for (nm, right), vs in groups.items():          # one stand-in per lamp section, not per colour
        srt = sorted((v.co.copy() for v in vs), key=lambda p: abs(p.x))
        cur = [srt[0]]
        for p in srt[1:]:
            if abs(p.x) - abs(cur[-1].x) > 0.02:
                clusters.append((nm, cur)); cur = []
            cur.append(p)
        clusters.append((nm, cur))
    for nm, pts in clusters:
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


def repair_normals(me2, M):
    """Decimation leaves the skin lumpy, which polished metal shows at once: give skin faces back the smooth
    normals of the master surfaces (same source as the full model)."""
    names = [m.name for m in me2.materials]
    skin = {i for i, n in enumerate(names) if n in ('paint', 'glass')}
    if not skin:
        return
    R = M.to_3x3(); Ri = R.inverted()
    cur = [Vector(c.vector) for c in me2.corner_normals]
    cache = {}
    out = [None] * len(me2.loops)
    for p in me2.polygons:
        fn = (R @ p.normal).normalized()
        for li in p.loop_indices:
            n = None
            if p.material_index in skin:
                vi = me2.loops[li].vertex_index
                if vi not in cache:
                    co = M @ me2.vertices[vi].co
                    best = None; bd = 0.02
                    for k in ('low', 'gh'):
                        loc, nor, idx, dist = body.MASTER[k][0].find_nearest(co, bd)
                        if loc is not None and dist < bd:
                            nn = master_normal(body.MASTER[k], co, 0.02)
                            if nn is not None:
                                best = Vector(nn); bd = dist
                    cache[vi] = best
                mn = cache[vi]
                if mn is not None and mn.dot(fn) > 0.55:
                    n = (Ri @ mn).normalized()
            out[li] = tuple(n) if n is not None else tuple(cur[li])
    me2.normals_split_custom_set(out)


FAR = ('crew_driver', 'crew_codriver', 'steering_wheel')            # below a hundred triangles a head is a splinter
OLD_CABIN = {'interior': 26000 if DR else 17000, 'steering_wheel': 1272, 'hands': 888, 'needle_rpm': 56, 'needle_speed': 56}


def make_lod(objs, target, suffix, floor=24):
    for n, was in OLD_CABIN.items():                     # the cabin gets a fixed share of the triangles, whatever stands in it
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
            r = min(1.0, max(ratio * LOD_W.get(node, 1.0) * (2.6 if suffix == '_lod2' and node in FAR else 1.0), floor / max(tc, 1)))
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
            if node in SKIN:
                repair_normals(me2, ob.matrix_world)
            o2 = bpy.data.objects.new(node, me2)
            o2.matrix_world = ob.matrix_world
            bpy.context.scene.collection.objects.link(o2)
            out[node] = o2
        tot = sum(tri_count(o) for o in out.values())
        if tot <= target:
            break
        ratio *= 0.93 * target / tot
    return out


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
    rm = ob.modifiers.new('r', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = 0.045; rm.use_smooth_shade = True
    dm = ob.modifiers.new('d', 'DECIMATE')
    dg = bpy.context.evaluated_depsgraph_get()
    dm.ratio = 0.05
    for _ in range(6):
        dg = bpy.context.evaluated_depsgraph_get()
        me2 = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        tc = sum(len(p.vertices) - 2 for p in me2.polygons)
        if tc <= maxtris - (90 if DR else 0):
            break
        dm.ratio *= 0.9 * (maxtris - (90 if DR else 0)) / tc
    if DR:                                           # the cone belongs to the outline of this van: eight sides, five rings
        bm = bmesh.new(); bm.from_mesh(me2); O = Vector(parts.NODE_ORIGIN['wobble_cone']); H = 3.246 - O.z; R = [[bm.verts.new(O + Vector((r * H * math.cos(k * math.pi / 4), r * H * math.sin(k * math.pi / 4), z * H))) for k in range(8)] for r, z in ((0.080, 0.0), (0.290, 0.50), (0.265, 0.62), (0.140, 0.80))]; top = bm.verts.new(O + Vector((0, 0, H)))
        for a, b in zip(R, R[1:]): [bm.faces.new((a[k], a[(k + 1) % 8], b[(k + 1) % 8], b[k])) for k in range(8)]
        [bm.faces.new((R[-1][k], R[-1][(k + 1) % 8], top)) for k in range(8)]; bm.to_mesh(me2); bm.free()
    px = bpy.data.objects.new('proxy', me2); bpy.context.scene.collection.objects.link(px)
    me2.materials.append(mats.basic('paint'))
    for p in me2.polygons:
        p.use_smooth = True
    bpy.data.objects.remove(ob)
    export({'proxy': px}, path)
    tc = tri_count(px)
    bpy.data.objects.remove(px)
    return tc


def write_info():
    """car.json for the game (x right, y up, z back)."""
    g = lambda p: [round(p.x, 4), round(p.z, 4), round(-p.y, 4)]; I = parts.INFO
    info = {'eye': g(interior.EYE), 'lamps': {'head': [g(p) for p in I['head']], 'drive': [g(p) for p in I['drive']]},
            'exhaust': [g(p) for p in I['exhaust']], 'brake': [g(p) for p in I['brake_lamp']]}
    json.dump(info, open(OUT + 'car.json', 'w'), indent=1)


if __name__ == '__main__':
    objs = build_objects()
    write_info()
    assign_paint_uv(objs)
    lamp_glass_uv(objs)
    vertex_colours(objs)
    tris = {'lod0': tri_table(objs)}
    tris['lod0_total'] = sum(tris['lod0'].values())
    print('LOD0 total', tris['lod0_total'])
    os.makedirs(OUT, exist_ok=True)
    objs['hands'].data.validate(clean_customdata=False)
    export(objs, OUT + 'car_new.glb')
    os.replace(OUT + 'car_new.glb', OUT + 'car.glb')
    bpy.ops.wm.save_as_mainfile(filepath=WORK + 'car.blend')
    if '--nolod' not in ARGS:
        for suffix, target in (('_lod1', 60000), ('_lod2', 12600)):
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
