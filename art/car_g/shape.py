"""The shape alone: clay and zebra.  blender -b --python shape.py -- <outdir> [clay|zebra] [views...]"""
import bpy, sys, os, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
bpy.ops.wm.read_factory_settings(use_empty=True)
import numpy as np
import design as D
from common import *
import body, rend, mats, aero
from builder import *
a = sys.argv[sys.argv.index('--') + 1:]
out, look, views = a[0].rstrip('/') + '/', a[1], a[2:]
os.makedirs(out, exist_ok=True)
t0 = time.time(); body.build_body(); print('body %.1fs' % (time.time() - t0))
W = {'FL': (-1, 1), 'FR': (1, 1), 'RL': (-1, -1), 'RR': (1, -1)}; ORG = {}
for t in W: aero.wheel(t, W, ORG)
aero.wing(ORG); aero.splitter()
b = MB('underbody')
for sx in (1, -1):
    for sy in (1, -1):
        P = [[(sx * x, sy * D.YW + 0.41 * math.cos(q), D.ZW + 0.41 * math.sin(q)) for x in (0.45, 0.80)] for q in np.linspace(-0.4, math.pi + 0.4, 20)]
        b.grid(P, 'underbody'); b.box((0.02, 0.84, 0.6), T((sx * 0.45, sy * D.YW, 0.5)), 'underbody')
b.box((1.5, 3.5, 0.02), T((0, 0.05, 0.22)), 'underbody'); b.box((1.30, 0.02, 0.40), T((0, 1.86, 0.46)), 'underbody'); b.box((1.70, 0.02, 0.42), T((0, -1.85, 0.56)), 'underbody')
b.done()
for node, ms in body.PARTS.items():
    for me in ms:
        c = sum(len(p.vertices) - 2 for p in me.polygons)
        if c > 700: print('   part', node, me.name, c)
tot = 0
for node in list(body.PARTS):
    ob = body.assemble(node, ORG.get(node, (0, 0, 0))); tot += tri_count(ob); print(node, tri_count(ob))
print('TOTAL', tot)
mats.setup_preview_materials(paint=(0.42, 0.42, 0.42))
def flat(n, c, r, coat=0.0, metal=0.0):
    m = bpy.data.materials.get(n)
    if m is None: return
    q = m.node_tree.nodes['Principled BSDF']; q.inputs['Base Color'].default_value = (*c, 1); q.inputs['Roughness'].default_value = r; q.inputs['Coat Weight'].default_value = coat; q.inputs['Metallic'].default_value = metal; q.inputs['Transmission Weight'].default_value = 0; q.inputs['Alpha'].default_value = 1
flat('glass', (0.03, 0.035, 0.04), 0.05); flat('lamp_glass', (0.5, 0.52, 0.5), 0.15)
if look == 'zebra':
    flat('paint', (0.02, 0.02, 0.02), 0.03, 0.0); q = bpy.data.materials['paint'].node_tree.nodes['Principled BSDF']; q.inputs['Metallic'].default_value = 1.0; q.inputs['Base Color'].default_value = (0.9, 0.9, 0.9, 1)
    rend.setup_cycles(24, 960, 540); rend.world_zebra()
else:
    flat('paint', (0.40, 0.40, 0.40), 0.45, 0.25)
    rend.setup_cycles(24, 960, 540); rend.world_hdri('studio_small_08_2k.hdr', 1.0, 1.2)
rend.ground()
V = {'side': ((13.5, 0.0, 0.95), (0, 0.0, 0.66), 105), 'front34': ((4.9, 8.0, 1.55), (0, 0.0, 0.62), 85), 'rear34': ((5.0, -8.0, 1.8), (0, 0, 0.66), 85),
     'front': ((0, 11.5, 0.85), (0, 0, 0.68), 118), 'rear': ((0, -11.5, 1.0), (0, 0, 0.72), 118), 'plan': ((0.001, 0, 13.5), (0, 0, 0.4), 105),
     'high': ((3.6, 5.6, 3.6), (0, 0.1, 0.5), 62), 'nose': ((1.9, 4.6, 1.05), (0.25, 1.75, 0.50), 70), 'tail': ((2.0, -4.6, 1.35), (0.25, -1.7, 0.70), 62), 'flank': ((5.0, 1.8, 0.9), (0.85, 0.0, 0.62), 62), 'chase': ((0, -5.5, 1.9), (0, 0, 0.9), 35), 'bon': ((1.3, 3.3, 1.9), (0.35, 1.35, 0.8), 62), 'cb': ((1.7, 3.5, 1.5), (0.70, 1.88, 0.68), 110), 'lc': ((0.35, 4.0, 0.95), (0.60, 1.95, 0.66), 125), 'tc': ((0.6, -3.6, 0.95), (0.42, -1.95, 0.72), 130), 'bc': ((1.6, -3.0, 1.9), (0.66, -1.65, 0.85), 85), 'roof': ((1.8, -0.3, 2.9), (0.45, -0.35, 1.2), 62)}
for v in views:
    loc, tgt, lens = V[v]; cam = rend.camera(loc, tgt, lens); bpy.data.objects['wing'].hide_render = v == 'bc'
    if v == 'plan': cam.rotation_euler = (0, 0, math.pi / 2)
    rend.render(cam, out + look + '_' + v + '.png')
