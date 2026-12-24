"""blender -b --python tools/lods.py -- out.png view files...   the finished .glb files side by side with the small software renderer: do the simpler models hold together, is everything there"""
import bpy, sys, os, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
import quick
from mats import MATS
A = sys.argv[sys.argv.index('--') + 1:]; C = os.path.join(HERE, '../../../cache/car_e/')
quick.TEX.update(mask=np.memmap(C + 'mask.rgb', np.uint8, 'r', shape=(4096, 4096, 3)), dec=np.memmap(C + 'dec.rgba', np.uint8, 'r', shape=(4096, 4096, 4)), **{k: np.memmap(C + k + '.rgb', np.uint8, 'r', shape=(1024, 1024, 3)) for k in ('interior', 'dash', 'metal')})
COL = {'paint': (.66, .64, .60), 'trim': (.02, .02, .021), 'glass': (.05, .065, .07), 'rim': (.46, .30, .10), 'tyre': (.02, .02, .02), 'lamp_tail': (.45, .01, .01), 'lamp_brake': (.6, .02, .02), 'lamp_indicator': (.8, .3, .02), 'lamp_reverse': (.8, .8, .78), 'lamp_head': (.9, .88, .8), 'lamp_drive': (.9, .88, .8)}
KINDS = {'interior': 1, 'dash': 2, 'metal_bright': 3, 'paint': 4}; ims = []
for f in A[2:]:
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f); bpy.context.view_layer.update(); ps = []
    for o in bpy.data.objects:
        if o.type != 'MESH' or o.name.startswith('hands'): continue
        me = o.data; q = quick.of(o, lambda m: COL.get(m.split('.')[0], MATS.get(m.split('.')[0], ((.3, .3, .3),))[0]))
        if me.uv_layers:
            uv = np.zeros(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); mi = np.zeros(len(me.loop_triangles), int); me.loop_triangles.foreach_get('material_index', mi); q = (*q, uv.reshape(-1, 2).astype(float), np.array([KINDS.get(m.name.split('.')[0], 0) for m in me.materials] or [0])[mi])
        ps.append(q)
    ims.append(quick.look(ps, A[1], 900, 520, mode='colour')); print('LOD', f, len(ps))
quick.png(A[0], np.concatenate(ims, 1))
