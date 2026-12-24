"""blender -b --python panels_quick.py -- out.png [parts] [cabin] views...   the cut panels (and parts) with the software renderer"""
import bpy, bmesh, sys, os, math, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
bpy.ops.wm.read_factory_settings(use_empty=True)
import numpy as np, quick, body, mats, design as D
from common import *
A = sys.argv[sys.argv.index('--') + 1:]; t0 = time.time(); opt = [a for a in A[1:] if a in ('parts', 'cabin', 'zebra', 'tex')]
body.build_body(); print('panels %.1fs' % (time.time() - t0)); NM = {}
if 'parts' in opt or 'cabin' in opt:
    import parts; parts.build_all(); print('parts %.1fs' % (time.time() - t0))
if 'cabin' in opt:
    import interior; interior.build_all(); NM = interior.NODE_MATRIX; print('cabin %.1fs' % (time.time() - t0))
COL = {'paint': (.66, .64, .60), 'trim': (.02, .02, .021), 'glass': (.05, .065, .07), 'rim': (.46, .30, .10), 'tyre': (.02, .02, .02), 'metal_bright': (.55, .55, .56), 'metal_dark': (.09, .09, .1), 'lamp_glass': (.5, .52, .55), 'mesh': (.02, .02, .02), 'underbody': (.012, .012, .012),
       'lamp_head': (.9, .88, .8), 'lamp_drive': (.9, .88, .8), 'lamp_tail': (.45, .01, .01), 'lamp_brake': (.6, .02, .02), 'lamp_indicator': (.8, .3, .02), 'lamp_reverse': (.8, .8, .78), 'lamp_reflector': (.7, .7, .7), 'mirror': (.7, .72, .74)}
ps = []; tot = 0
KINDS = {'interior': 1, 'dash': 2, 'metal_bright': 3, 'paint': 4}
if 'tex' in opt:
    import layout; C = '../../cache/car_e/'; quick.TEX.update(mask=np.memmap(C + 'mask.rgb', np.uint8, 'r', shape=(4096, 4096, 3)), dec=np.memmap(C + 'dec.rgba', np.uint8, 'r', shape=(4096, 4096, 4)), **{k: np.memmap(C + k + '.rgb', np.uint8, 'r', shape=(1024, 1024, 3)) for k in ('interior', 'dash', 'metal')})
def textured(node, ob, colour):
    me = ob.data
    if any(a.startswith('cockpit') for a in A) and any(m.name == 'glass' for m in me.materials):          # from inside the glass is not there
        gi = [i for i, m in enumerate(me.materials) if m.name == 'glass'][0]; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index == gi], context='FACES'); bm.to_mesh(me); bm.free()
    q = quick.of(ob, colour)
    if 'tex' not in opt: return q
    uv = np.zeros(len(me.loops) * 2, np.float32); me.uv_layers['UVMap'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2).astype(float); pi = [i for i, m in enumerate(me.materials) if m.name == 'paint']; mi = np.zeros(len(me.loop_triangles), int); me.loop_triangles.foreach_get('material_index', mi); kd = np.array([KINDS.get(m.name, 0) for m in me.materials] or [0])[mi]
    if pi:
        M = ob.matrix_world; R = M.to_3x3(); ch, rg = me.attributes.get('chart'), me.attributes.get('reg'); vs = me.vertices; lo = me.loops
        for p in me.polygons:
            if p.material_index != pi[0]: continue
            n = tuple((R @ p.normal).normalized()); c = ch.data[p.index].value if ch else 0; r = rg.data[p.index].value if rg else 0
            for li in p.loop_indices: uv[li] = layout.paint_uv(node, tuple(M @ vs[lo[li].vertex_index].co), n, c, r)
    return (*q, uv, kd)
for n in list(body.PARTS):
    if any(a.startswith('cockpit') for a in A) and n.startswith('crew'): continue
    if not any(a.startswith('cockpit') for a in A) and n in ('hands',): continue
    ob = body.assemble(n, NM.get(n, (0, 0, 0))); k = tri_count(ob); tot += k; print(n, k); ps.append(textured(n, ob, lambda m: COL.get(m, mats.MATS.get(m, ((.3, .3, .3),))[0])))
print('total', tot)
if 'parts' not in opt and 'cabin' not in opt:
    for sx in (-1, 1):
        for sy in (-1, 1):
            for r, d, c in ((D.RT, .21, (.02, .02, .02)), (.195, .214, (.45, .30, .12))):
                bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d, vertices=64, location=(sx * D.XW, sy * D.YW, D.ZW), rotation=(0, math.pi / 2, 0)); w = bpy.context.active_object; w.data.shade_flat(); bpy.context.view_layer.update(); ps.append(quick.of(w, c))
quick.sheet(ps, [a for a in A[1:] if a not in opt], A[0], 'zebra' if 'zebra' in opt else 'colour', cols=2 if len(A) - len(opt) > 2 else 1); print('done %.1fs' % (time.time() - t0))
