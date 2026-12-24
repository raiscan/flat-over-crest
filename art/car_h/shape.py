"""Shape sheet: blender -b --python shape.py -- OUT.jpg [clay|zebra|paint] [views..] [--full]"""
import bpy, sys, os, math, time, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
bpy.ops.wm.read_factory_settings(use_empty=True)
import numpy as np
import design as D
from common import *
import body, rend, mats, parts
A = sys.argv[sys.argv.index('--') + 1:]
out, look = A[0], A[1]; views = [a for a in A[2:] if not a.startswith('--')] or ['side', 'front', 'rear', 'plan', 'front34', 'rear34']
W, H = (int(v) for v in (A[A.index('--size') + 1] if '--size' in A else '960x540').split('x')) if '--size' in A else (960, 540)
views = [v for v in views if 'x' not in v or not v[0].isdigit()]
body.build_body(); parts.build_all()
for node in list(body.PARTS): body.assemble(node, parts.NODE_ORIGIN.get(node, (0, 0, 0)))
print('TRIS', {n: sum(sum(len(p.vertices) - 2 for p in m.polygons) for m in ms) for n, ms in body.PARTS.items()})
mats.setup_preview_materials((0.010, 0.050, 0.38))
P = lambda n: bpy.data.materials[n].node_tree.nodes['Principled BSDF'].inputs if n in bpy.data.materials else None
q = P('rim'); q['Base Color'].default_value = (0.58, 0.36, 0.07, 1); q['Roughness'].default_value = 0.35
if look == 'clay':
    q = P('paint'); q['Base Color'].default_value = (0.50, 0.49, 0.47, 1); q['Roughness'].default_value = 0.45; q['Coat Weight'].default_value = 0.0
    q = P('glass'); q['Transmission Weight'].default_value = 0; q['Base Color'].default_value = (0.02, 0.025, 0.03, 1); q['Roughness'].default_value = 0.15
if look == 'zebra':
    for n in ('paint', 'glass'):
        q = P(n); q['Transmission Weight'].default_value = 0; q['Base Color'].default_value = (0.02, 0.02, 0.02, 1); q['Roughness'].default_value = 0.03; q['Metallic'].default_value = 1.0
        q['Base Color'].default_value = (0.9, 0.9, 0.9, 1)
rend.setup_cycles(14, W, H)
rend.world_zebra() if look == 'zebra' else rend.world_hdri('studio_small_08_2k.hdr', 1.0, 1.2)
if look != 'zebra': rend.ground()
V = dict(rend.VIEWS); V['plan'] = ((0.001, 0.0, 14.0), (0, 0, 0), 85); V['low34'] = ((3.4, 5.6, 0.75), (0.1, 0.55, 0.60), 60); V['nose'] = ((1.5, 4.6, 0.9), (0.15, 1.6, 0.55), 70); V['tail'] = ((-1.6, -4.8, 1.25), (-0.1, -1.7, 0.80), 70); V['wheel'] = ((2.6, 2.6, 0.55), (0.8, 1.26, 0.38), 75); V['haunch'] = ((3.2, -4.4, 1.3), (0.5, -1.2, 0.7), 60)
V['chase'] = ((0, -5.6, 1.75), (0, 0, 0.75), 38)
tmp = os.environ.get('SHOTS', rend.P + '/cache/car_h/'); fs = []
for v in views:
    loc, tgt, lens = V[v]; cam = rend.camera(loc, tgt, lens)
    if v == 'plan': cam.rotation_euler = (0, 0, math.pi / 2)
    f = tmp + 'sh_%s_%s.png' % (look, v); rend.render(cam, f); fs.append(f)
subprocess.run(['montage', *fs, '-tile', '2x' if len(fs) > 1 else '1x', '-geometry', '+3+3', '-background', '#222', '-quality', '90', out])
