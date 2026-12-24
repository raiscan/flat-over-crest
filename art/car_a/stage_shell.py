"""Quick look at the body panels only. Usage: blender -b --python stage_shell.py -- [views]"""
import bpy, sys, os, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
bpy.ops.wm.read_factory_settings(use_empty=True)
import numpy as np
import design as D
from common import *
import body, rend, mats, parts

t0 = time.time()
body.build_body()
print('body built', time.time() - t0)
parts.build_all()
print('parts built', time.time() - t0)
tot = 0
for node in list(body.PARTS):
    ob = body.assemble(node, parts.NODE_ORIGIN.get(node, (0, 0, 0)))
    tot += tri_count(ob)
    print(node, tri_count(ob))
print('TOTAL', tot)
mats.setup_preview_materials()
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
views = args or ['side', 'front34', 'rear34', 'front', 'rear']
rend.setup_cycles(48, 1600, 900)
rend.world_hdri('studio_small_08_2k.hdr', 1.0, 1.2)
rend.ground()
out = rend.P + '/art/car_a/work/'
for vn in views:
    loc, tgt, lens = rend.VIEWS[vn]
    cam = rend.camera(loc, tgt, lens)
    rend.render(cam, out + 'shell_%s.png' % vn)
