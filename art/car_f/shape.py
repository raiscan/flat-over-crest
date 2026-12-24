"""Quick look at the body. blender -b --python shape.py -- [--clay|--zebra|--paint] [--parts] [--w 960] [--s 24] view view ..."""
import bpy, sys, os, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
bpy.ops.wm.read_factory_settings(use_empty=True)
from mathutils import Vector
import design as D
from common import *
import body, rend, mats
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def opt(n, d=None):
    if n in A:
        i = A.index(n); v = A[i + 1]; del A[i:i + 2]; return v
    return d
W = int(opt('--w', 960)); S = int(opt('--s', 24)); PRE = opt('--pre', 's')
modes = [m for m in ('clay', 'zebra', 'paint') if '--' + m in A] or ['clay']
full = '--parts' in A
views = [a for a in A if not a.startswith('--')] or ['side', 'front34', 'rear34', 'front', 'rear', 'top']
t0 = time.time()
body.build_body(); print('body', round(time.time() - t0, 1))
origin = {}
if full:
    import parts; parts.build_all(); origin = parts.NODE_ORIGIN
else:
    import parts_wheel as pw
    for t in pw.WHEELS: pw.wheel(t)
    origin = pw.NODE_ORIGIN
tot = 0
for node in list(body.PARTS):
    ob = body.assemble(node, origin.get(node, (0, 0, 0))); tot += tri_count(ob); print('  ', node, tri_count(ob))
print('tris', tot, round(time.time() - t0, 1))
V = dict(rend.VIEWS)
V.update({'side': ((16.0, 0.02, 0.95), (0, 0.02, 0.70), 125), 'front': ((0.0, 16.0, 0.95), (0, 0, 0.72), 140), 'rear': ((0.0, -16.0, 1.0), (0, 0, 0.72), 140),
          'top': ((0.0001, 0.0, 16.0), (0, 0, 0), 125), 'front34': ((4.3, 7.4, 1.55), (0, 0.05, 0.62), 72), 'rear34': ((4.5, -7.2, 1.75), (0, -0.05, 0.62), 72),
          'low34': ((3.2, 5.2, 0.55), (0, 0.1, 0.66), 55), 'chase': ((0.0, -6.2, 2.1), (0, 0, 0.75), 35), 'nose': ((1.25, 3.6, 0.95), (0.25, 1.8, 0.58), 60),
          'tail': ((1.4, -3.7, 1.15), (0.2, -1.8, 0.72), 55), 'flank': ((3.2, 0.4, 1.1), (0.7, 0.1, 0.7), 40), 'arch': ((2.9, 2.6, 0.75), (0.8, 1.15, 0.45), 65), 'archr': ((2.9, -2.6, 0.95), (0.8, -1.2, 0.5), 60)})
out = os.path.dirname(os.path.abspath(__file__)) + '/work/'
mats.setup_preview_materials()
rend.setup_cycles(S, W, W * 9 // 16)
bpy.context.scene.cycles.max_bounces = 5
for md in modes:
    if md == 'zebra':
        rend.world_zebra()
    else:
        rend.world_hdri('studio_small_08_2k.hdr', 1.0, 1.2)
    if '_ground' not in bpy.data.objects:
        rend.ground()
    for m in bpy.data.materials:
        b = m.node_tree and m.node_tree.nodes.get('Principled BSDF')
        if not b or m.name.startswith('_'):
            continue
        if md == 'clay' and m.name not in ('glass', 'trim', 'tyre', 'mesh', 'lamp_glass', 'underbody'):
            b.inputs['Base Color'].default_value = (0.42, 0.42, 0.43, 1); b.inputs['Roughness'].default_value = 0.42; b.inputs['Metallic'].default_value = 0; b.inputs['Coat Weight'].default_value = 0.35
        if m.name == 'glass':
            b.inputs['Transmission Weight'].default_value = 0.0; b.inputs['Base Color'].default_value = (0.012, 0.014, 0.016, 1); b.inputs['Roughness'].default_value = 0.05
        if md == 'zebra' and m.name == 'paint':
            b.inputs['Base Color'].default_value = (0.05, 0.05, 0.05, 1); b.inputs['Roughness'].default_value = 0.03; b.inputs['Metallic'].default_value = 1.0; b.inputs['Base Color'].default_value = (0.9, 0.9, 0.9, 1)
    for vn in views:
        loc, tgt, lens = V[vn]
        cam = rend.camera(loc, tgt, lens)
        rend.render(cam, out + '%s_%s_%s.png' % (PRE, md, vn))
print('done', round(time.time() - t0, 1))
