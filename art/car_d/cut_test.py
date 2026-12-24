"""Look at the cut panels only: blender -b --python cut_test.py -- outdir [parts] views"""
import bpy, sys, os, math, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
bpy.ops.wm.read_factory_settings(use_empty=True)
import body, rend, mats, design as D
from common import *
A = sys.argv[sys.argv.index('--') + 1:]
out = A[0]; os.makedirs(out, exist_ok=True)
t = time.time(); body.build_body(); print('body %.1fs' % (time.time() - t))
if 'parts' in A:
    import parts
    parts.build_all()
    if 'interior' in A:
        import interior; interior.build_all()
mats.setup_preview_materials((0.90, 0.56, 0.17))
import json
tot = 0
for node in list(body.PARTS):
    ob = body.assemble(node, (interior.NODE_MATRIX if 'interior' in A else {}).get(node, (0, 0, 0))); n = tri_count(ob); tot += n; print(node, n)
print('total', tot)
mats.setup_preview_materials((0.90, 0.56, 0.17))
if 'parts' not in A:
    for sx in (-1, 1):
        for sy in (-1, 1):
            bpy.ops.mesh.primitive_cylinder_add(radius=D.RT, depth=0.27, vertices=64, location=(sx * D.XW, sy * D.YW, D.ZW), rotation=(0, math.pi / 2, 0))
            bpy.context.active_object.data.materials.append(bpy.data.materials['tyre'])
hi = 'hi' in A
rend.setup_cycles(48 if hi else 24, 1600 if hi else 1280, 900 if hi else 720)
rend.world_hdri('kloofendal_48d_partly_cloudy_puresky_2k.hdr' if 'sky' in A else 'studio_small_08_2k.hdr', 0.35 if 'sky' in A else 1.0, 1.2)
rend.ground(color=(0.20, 0.17, 0.14, 1) if 'sky' in A else (0.32, 0.32, 0.33, 1))
V = rend.VIEWS
if 'cockpit' in A or 'inside' in A:
    bpy.data.objects['crew_driver'].hide_render = True; bpy.data.objects['crew_codriver'].hide_render = True
for n in [a for a in A[1:] if a in V]:
    loc, tgt, lens = V[n]
    cam = rend.camera(loc, tgt, 50, n, fov_h=lens[1]) if isinstance(lens, tuple) else rend.camera(loc, tgt, lens, n)
    rend.render(cam, f'{out}/{n}.png')
