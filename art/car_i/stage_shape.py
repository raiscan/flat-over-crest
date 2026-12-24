"""Shape study in clay or zebra: blender -b --python stage_shape.py -- [--zebra] [--full] [--w 960] [--samples 24] views.."""
import bpy, sys, os, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
bpy.ops.wm.read_factory_settings(use_empty=True)
import numpy as np
import design as D
from common import *
import body, rend, mats, parts
from mathutils import Vector
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def opt(n, d):
    if n in A: i = A.index(n); v = A[i + 1]; del A[i:i + 2]; return v
    return d
W = int(opt('--w', '960')); SM = int(opt('--samples', '20')); ZEB = '--zebra' in A; FULL = '--full' in A; tag = opt('--tag', 'zebra' if ZEB else 'clay')
views = [a for a in A if not a.startswith('--')] or ['side', 'front34', 'rear34', 'front', 'rear', 'top34']
t0 = time.time(); body.build_body()
if FULL: parts.build_all()
else:
    for t in parts.WHEELS: parts.wheel(t)
    parts.wing(); parts.mirrors(); parts.suspension()
tot = 0
for node in list(body.PARTS):
    ob = body.assemble(node, parts.NODE_ORIGIN.get(node, (0, 0, 0))); tot += tri_count(ob); print(node, tri_count(ob))
print('TOTAL', tot, 'in', time.time() - t0)
def flat(name, col, rough, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; q = m.node_tree.nodes['Principled BSDF']; q.inputs['Base Color'].default_value = (*col, 1); q.inputs['Roughness'].default_value = rough; q.inputs['Metallic'].default_value = metal; return m
clay = flat('_c', (.52, .51, .49), .45); dark = flat('_d', (.03, .03, .035), .35); gl = flat('_g', (.05, .06, .07), .06); wh = flat('_w', (.75, .75, .74), .4); zb = flat('_z', (.01, .01, .01), .03, 1.0)
pick = {'glass': gl, 'lamp_glass': flat('_l', (.10, .11, .12), .08), 'rim': wh, 'tyre': dark, 'trim': dark, 'underbody': dark, 'mesh': dark, 'metal_dark': dark, 'paint': zb if ZEB else clay}
for o in bpy.data.objects:
    if o.type == 'MESH':
        for s in o.material_slots:
            if s.material and s.material.name in pick: s.material = pick[s.material.name]
rend.setup_cycles(SM, W, W * 9 // 16)
if ZEB: rend.world_zebra()
else: rend.world_hdri('studio_small_08_2k.hdr', 1.0, 1.2)
rend.ground()
rend.VIEWS.update(side=((13.5, 0, 0.95), (0, 0, 0.70), 92), plan=((0.001, 0, 14), (0, 0, 0), 92), low34=((4.4, 6.6, 0.75), (0, 0.2, 0.62), 62), nose=((2.2, 5.2, 1.0), (0.1, 1.6, 0.55), 62), tail=((2.4, -5.4, 1.35), (0.1, -1.6, 0.75), 62), side34=((7.5, 5.0, 1.3), (0, 0, .65), 78))
for v in views:
    loc, tgt, lens = rend.VIEWS[v]; cam = rend.camera(loc, tgt, lens)
    if v == 'plan': cam.rotation_euler = (0, 0, math.pi / 2)
    rend.render(cam, os.path.dirname(os.path.abspath(__file__)) + '/work/%s_%s.png' % (tag, v))
