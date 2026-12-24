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
import body, masters, parts, interior, mats, layout

OUT = HERE + '/out/'
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
QUICK = '--quick' in ARGS
if '--out' in ARGS:                                 # build beside the delivered files:  -- --out work/new
    OUT = os.path.join(HERE, ARGS[ARGS.index('--out') + 1]).rstrip('/') + '/'; os.makedirs(OUT, exist_ok=True)
NODE_ORDER = ['body', 'bonnet', 'bootlid', 'door_FL', 'door_FR', 'bumper_F', 'bumper_R', 'wing',
              'mirror_L', 'mirror_R', 'glass', 'lamps', 'lamps_glass', 'interior', 'steering_wheel', 'hands', 'needle_rpm', 'needle_speed',
              'wheel_FL', 'wheel_FR', 'wheel_RL', 'wheel_RR', 'caliper_FL', 'caliper_FR', 'caliper_RL', 'caliper_RR',
              'wiper_L', 'flap_FL', 'flap_FR', 'flap_RL', 'flap_RR', 'crew_driver', 'crew_codriver', 'underbody']
NO_OCCLUDE = {'glass', 'lamp_glass', 'visor', 'mesh'}
CABIN = ('interior', 'steering_wheel', 'hands', 'needle_rpm', 'needle_speed')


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
        ch = me.attributes.get('chart'); rg = me.attributes.get('reg')
        M = ob.matrix_world; R = M.to_3x3()
        for p in me.polygons:
            if p.material_index != pi:
                continue
            n = tuple((R @ p.normal).normalized())
            c = ch.data[p.index].value if ch else 0; r = rg.data[p.index].value if rg else 0
            for li in p.loop_indices:
                co = M @ me.vertices[me.loops[li].vertex_index].co
                uv.data[li].uv = layout.paint_uv(node, tuple(co), n, c, r)
        for nm in ('chart', 'reg', 'lab', 'born'):
            a = me.attributes.get(nm)
            if a:
                me.attributes.remove(a)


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
    free = None
    if 'hands' in objs and 'steering_wheel' in objs:                         # the driver's place without the gloves and without the driver, who is not there in the cockpit view: they would paint black patches on it
        n0 = 0; out = {}
        for node, ob in objs.items():
            n1 = n0 + len(ob.data.vertices)
            if node in ('hands', 'crew_driver'): out[node] = (n0, n1)
            n0 = n1
        free = {k: BVHTree.FromPolygons(V, [f for f in F if not any(out[n][0] <= f[0] < out[n][1] for n in out if n != k)]) for k in ('hands', 'rest')}      # the gloves still shade themselves
    rng = np.random.default_rng(3)
    def sky(rays):
        out = []
        for k in range(rays):
            u = (k + 0.5) / rays; ph = 2.399963 * k
            r = math.sqrt(u); out.append((r * math.cos(ph), r * math.sin(ph), math.sqrt(1 - u)))
        return out
    coarse, fine = sky(rays), sky(32)
    MAXD = 0.55
    for node, ob in objs.items():
        me = ob.data; M = ob.matrix_world; R = M.to_3x3()
        nv = len(me.vertices); inside = node in CABIN; dirs = fine if inside else coarse; rays = len(dirs)
        col = np.ones((nv, 4), np.float32)
        isglass = all(m.name in NO_OCCLUDE for m in me.materials)
        lit = {i for p in me.polygons if inside and me.materials[p.material_index].name == 'dash' and (R @ p.normal).y < -.7 for i in p.vertices}      # instruments: the glass in front gathers light
        painted = {i for p in me.polygons if me.materials[p.material_index].name == 'paint' for i in p.vertices}
        bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
        for i, v in enumerate(me.vertices):
            p = M @ v.co; n = (R @ v.normal).normalized()
            # --- AO
            if QUICK:
                ao = 1.0
            else:
                a = Vector((0, 0, 1)) if abs(n.z) < 0.9 else Vector((1, 0, 0))
                t = a.cross(n).normalized(); b2 = n.cross(t)
                o = p + n * (0.0025 if inside else 0.010 if i in painted else 0.006)
                occ = 0.0
                for k_, (dx, dy, dz) in enumerate(dirs):
                    d = t * dx + b2 * dy + n * dz
                    hit = (free['hands' if node == 'hands' else 'rest'] if free and inside and k_ % 4 else bvh).ray_cast(o, d, MAXD)      # a quarter of the rays still sees the gloves
                    if hit[0] is not None:
                        occ += 1.0 - 0.6 * hit[3] / MAXD
                    elif d.z < -0.05 and -o.z / d.z < MAXD:
                        occ += 1.0 - 0.6 * (-o.z / d.z) / MAXD
                ao = 1.0 - occ / rays
                if i in lit: ao = max(ao, .9)
                if i in painted: ao = max(ao, .30)
            # --- mud
            yw = D.YW if p.y > 0 else -D.YW
            rho = math.hypot(p.y - yw, p.z - D.ZW)
            m = 0.75 * float(sstep(0.95, 0.22, p.z))
            m += 0.55 * math.exp(-max(rho - 0.41, 0.0) / 0.15) * (1.0 if (p.y - yw) < 0.05 else 0.45) * (abs(p.x) > 0.5)
            m += 0.40 * float(sstep(-1.55, -1.78, p.y)) * float(sstep(0.95, 0.45, p.z))
            m *= 0.35 + 0.65 * float(sstep(0.9, 0.2, n.z))
            if isglass:
                m *= 0.35
            if inside:
                m = 0.0                                  # nobody throws mud at the instruments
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
            if i in painted: cv *= .60                    # sharp folds everywhere: only a chip here and there
            col[i] = (max(0.0, min(1.0, ao)), max(0.0, min(1.0, m)), cv, 1.0)
        for _ in range(2):                                   # a single corner that sits in a seam must not throw a black wedge over the panel
            was = col[:, 0].copy()
            for i in painted:
                near = [was[e.other_vert(bm.verts[i]).index] for e in bm.verts[i].link_edges]
                if near: m = float(np.median(near)); col[i, 0] = m if was[i] < .72 * m else was[i]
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
    print('exported', path, os.path.getsize(path) // 1024, 'KiB')


def write_car_json():
    g = lambda p: [round(p[0], 4), round(p[2], 4), round(-p[1], 4)]
    I = parts.INFO
    json.dump({'eye': [0.32, 0.90, 0.02], 'lamps': {'head': [g(p) for p in I['head']], 'drive': [g(p) for p in I['drive']]},
               'exhaust': [g(p) for p in I['exhaust']], 'brake': [g(p) for p in I['brake']]}, open(OUT + 'car.json', 'w'), indent=1)


def tri_table(objs):
    return {n: tri_count(o) for n, o in objs.items()}


WEIGHT = {'interior': .20, 'steering_wheel': .22, 'hands': .11, 'door_FL': .92, 'door_FR': .92, 'needle_rpm': .3, 'needle_speed': .3, 'crew_driver': .5, 'crew_codriver': .5, 'underbody': .5,
          'caliper_FL': .5, 'caliper_FR': .5, 'caliper_RL': .5, 'caliper_RR': .5, 'glass': .6, 'wing': 1.3, 'bumper_F': 1.2, 'lamps': 1.1}


def without_small(ob, size, wheel):
    """Copy of a mesh without the pieces nobody sees from afar (bolts, tread blocks): they would only collapse into thorns."""
    bm = bmesh.new(); bm.from_mesh(ob.data); seen = set(); kill = []
    for f0 in bm.faces:
        if f0 in seen:
            continue
        isl = [f0]; seen.add(f0)
        for f in isl:
            for v in f.verts:
                for g in v.link_faces:
                    if g not in seen:
                        seen.add(g); isl.append(g)
        co = [v.co for f in isl for v in f.verts]
        d = sum((max(c[k] for c in co) - min(c[k] for c in co)) ** 2 for k in range(3)) ** .5
        if (d < size and not ob.data.materials[f0.material_index].name.startswith('lamp')) or (wheel and d < .13 and ob.data.materials[f0.material_index].name == 'tyre'):
            kill += isl
    bmesh.ops.delete(bm, geom=kill, context='FACES')
    me = ob.data.copy(); bm.to_mesh(me); bm.free()
    return me


SIGNALS = ('lamp_brake', 'lamp_reverse', 'lamp_indicator')


def with_signals(ob, me2, ratio=.22):
    names = [m.name for m in ob.data.materials]
    def part(me, keep):
        bm = bmesh.new(); bm.from_mesh(me)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if (names[f.material_index] in SIGNALS) != keep], context='FACES')
        q = me.copy(); bm.to_mesh(q); bm.free(); return q
    tmp = bpy.data.objects.new('tmp', part(ob.data, True)); bpy.context.scene.collection.objects.link(tmp)
    md = tmp.modifiers.new('d', 'DECIMATE'); md.ratio = ratio; md.use_collapse_triangulate = True
    sig = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(tmp)
    rest = part(me2, False); bm = bmesh.new(); bm.from_mesh(rest); bm.from_mesh(sig); bm.to_mesh(rest); bm.free()
    return rest


def round_tyre(ob, me2, N=22):
    """From afar the tyre is a plain round ring: thinned out by the modifier it would have eight corners and thorns."""
    names = [m.name for m in ob.data.materials]; mi = names.index('tyre'); src = ob.data; uvl = src.uv_layers.active.data; ca = src.color_attributes['Col'].data
    vs = {i for p in src.polygons if p.material_index == mi for i in p.vertices}; X = [src.vertices[i].co.x for i in vs]; R = [math.hypot(src.vertices[i].co.y, src.vertices[i].co.z) for i in vs]; x0, x1, r0, r1 = min(X), max(X), min(R), max(R)
    tread = [l for p in src.polygons if p.material_index == mi for l in p.loop_indices if math.hypot(*src.vertices[src.loops[l].vertex_index].co[1:]) > r1 - .002]; uv = uvl[tread[0]].uv.copy(); g = float(np.median([ca[l].color[1] for l in tread]))
    bm = bmesh.new(); bm.from_mesh(me2); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index == mi], context='FACES'); U = bm.loops.layers.uv.active; C = bm.loops.layers.color.get('Col') or bm.loops.layers.float_color.get('Col')
    w = x1 - x0; prof = [(x0 + .02 * w, r0), (x0, r1 * .90), (x0 + .09 * w, r1), (x1 - .09 * w, r1), (x1, r1 * .90), (x1 - .02 * w, r0)]
    ring = [[bm.verts.new((x, r * math.cos(2 * math.pi * k / N), r * math.sin(2 * math.pi * k / N))) for k in range(N)] for x, r in prof]
    for a, b in zip(ring, ring[1:]):
        for k in range(N):
            f = bm.faces.new([a[k], b[k], b[(k + 1) % N], a[(k + 1) % N]]); f.material_index = mi; f.smooth = True; f.normal_update(); c = f.calc_center_median(); out = Vector(((c.x - (x0 + x1) / 2) * .6, c.y, c.z))
            if f.normal.dot(out) < 0: f.normal_flip()
            for lp in f.loops:
                lp[U].uv = uv
                if C: lp[C] = (.85, g, 0, 1)
    q = me2.copy(); bm.to_mesh(q); bm.free(); return q


def make_lod(objs, target, suffix, floor=20):
    far = suffix == '_lod2'
    objs0 = objs; objs = dict(objs); temp = []
    for n, o in list(objs.items()):
        o2 = bpy.data.objects.new('src_' + n, without_small(o, .030 if far else .010, far and n.startswith('wheel_'))); o2.matrix_world = o.matrix_world
        objs[n] = o2; temp.append(o2)
    total = sum(tri_count(o) * WEIGHT.get(n, 1.0) for n, o in objs.items())
    ratio = target / total
    dg = bpy.context.evaluated_depsgraph_get()
    out = {}
    for it in range(3):
        for o in out.values():
            bpy.data.objects.remove(o)
        out = {}
        for node, ob in objs.items():
            tc = tri_count(ob)
            r = min(1.0, max(ratio * WEIGHT.get(node, 1.0), min(1.0, floor / max(tc, 1))))
            tmp = bpy.data.objects.new('tmp', ob.data)
            bpy.context.scene.collection.objects.link(tmp)
            md = tmp.modifiers.new('d', 'DECIMATE'); md.ratio = r
            md.use_collapse_triangulate = True
            dg = bpy.context.evaluated_depsgraph_get()
            me2 = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
            bpy.data.objects.remove(tmp)
            if far and node == 'lamps':                      # brake, reverse and indicator lamps are small but have to light up from afar too
                me2 = with_signals(ob, me2)
            if far and node.startswith('wheel_'): me2 = round_tyre(objs0[node], me2)
            me2.name = node + suffix
            o2 = bpy.data.objects.new(node, me2)
            o2.matrix_world = ob.matrix_world
            bpy.context.scene.collection.objects.link(o2)
            out[node] = o2
        tot = sum(tri_count(o) for o in out.values())
        if tot <= target:
            break
        ratio *= 0.93 * target / tot
    for o in temp:
        bpy.data.objects.remove(o)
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
    rm = ob.modifiers.new('r', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = 0.035; rm.use_smooth_shade = True
    dm = ob.modifiers.new('d', 'DECIMATE')
    dg = bpy.context.evaluated_depsgraph_get()
    dm.ratio = 0.05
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
    export({'proxy': px}, path)
    tc = tri_count(px)
    bpy.data.objects.remove(px)
    return tc


def poke(objs):
    """Lists inner parts that stick out through the skin: (node, material, where)."""
    import parts, collections
    for nm in ('interior', 'door_FL', 'door_FR', 'underbody', 'steering_wheel', 'hands', 'crew_driver', 'crew_codriver'):
        ob = objs.get(nm)
        if ob is None:
            continue
        hits = collections.Counter()
        for p in ob.data.polygons:
            if nm.startswith('door') and ob.data.materials[p.material_index].name not in ('suede', 'interior', 'harness', 'trim'):
                continue
            pts = [p.center] + [ob.matrix_world @ ob.data.vertices[i].co for i in p.vertices]
            for q in pts:
                q = ob.matrix_world @ q if q is p.center else q
                x, y, z = q
                if not nm.startswith('door') and abs(x) < .72 and -.55 < y < .70 and z > .8 and parts.top_pt(x, y, 'gh')[0] is not None and z > parts.top(x, y, 0, 'gh')[0].z - .003:
                    hits[('GLASS', ob.data.materials[p.material_index].name, round(x, 1), round(y, 1), round(z, 1))] += 1
                if not (-1.7 < y < 1.85 and .30 < z) or (abs(y - D.YW) < .37 or abs(y + D.YW) < .37) and (z < .60 or abs(x) > .80):
                    continue
                sx = 1 if x > 0 else -1
                w = parts.side_x(sx, y, z) if z < .80 else None
                t, _ = parts.top(x, y)
                if (w and abs(x) > w + .001) or (abs(x) > .76 and z > t.z + .002 and z < .86) or (y > .80 and z > t.z + .002):
                    hits[(ob.data.materials[p.material_index].name, round(sx * abs(x), 1), round(y, 1), round(z, 1))] += 1
        print('POKE', nm, len(hits), hits.most_common(12))


if __name__ == '__main__':
    objs = build_objects()
    assign_paint_uv(objs)
    if '--poke' in ARGS:
        poke(objs)
    vertex_colours(objs)
    tris = {'lod0': tri_table(objs)}
    tris['lod0_total'] = sum(tris['lod0'].values())
    print('LOD0 total', tris['lod0_total'])
    os.makedirs(OUT, exist_ok=True)
    export(objs, OUT + 'car_new.glb')
    os.replace(OUT + 'car_new.glb', OUT + 'car.glb')
    bpy.ops.wm.save_as_mainfile(filepath=HERE + '/work/car.blend')
    if '--nolod' not in ARGS:
        for suffix, target in (('_lod1', 68000), ('_lod2', 13600)):
            lo = make_lod(objs, target, suffix)
            tris[suffix[1:]] = tri_table(lo); tris[suffix[1:] + '_total'] = sum(tris[suffix[1:]].values())
            print(suffix, tris[suffix[1:] + '_total'])
            export(lo, OUT + 'car%s_new.glb' % suffix)
            os.replace(OUT + 'car%s_new.glb' % suffix, OUT + 'car%s.glb' % suffix)
            for o in lo.values():
                bpy.data.objects.remove(o)
        tris['proxy'] = make_proxy(OUT + 'car_proxy_new.glb'); os.replace(OUT + 'car_proxy_new.glb', OUT + 'car_proxy.glb')
        print('proxy', tris['proxy'])
    json.dump(tris, open(OUT + 'tris.json', 'w'), indent=1)
    write_car_json()
