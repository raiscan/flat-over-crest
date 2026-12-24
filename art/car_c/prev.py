"""Quick look at the body shell only (stand-in wheels): blender -b --python prev.py -- NAME [views..]
Writes work/NAME/*.png. Not part of the delivery."""
import bpy, sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
bpy.ops.wm.read_factory_settings(use_empty=True)
import design as D
import body, mats, rend

A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
NAME = A[0] if A else 'p'
VIEWS = A[1:] or ['front34', 'side', 'rear34', 'top34', 'front', 'rear']
body.build_body()
for n in mats.MATS:
    mats.basic(n)
for node in list(body.PARTS):
    body.assemble(node)
mats.setup_preview_materials()
p = bpy.data.materials['paint'].node_tree.nodes['Principled BSDF']
p.inputs['Base Color'].default_value = (0.83, 0.56, 0.20, 1); p.inputs['Metallic'].default_value = 1.0
p.inputs['Roughness'].default_value = 0.22
g = bpy.data.materials['glass'].node_tree.nodes['Principled BSDF']
g.inputs['Transmission Weight'].default_value = 0.0; g.inputs['Base Color'].default_value = (0.02, 0.025, 0.03, 1)
g.inputs['Roughness'].default_value = 0.03
tm = bpy.data.materials['tyre']
for sx in (-1, 1):
    for sy in (-1, 1):
        bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=D.RT, depth=0.27, location=(sx * D.XW, sy * D.YW, D.ZW),
                                            rotation=(0, math.pi / 2, 0))
        bpy.context.active_object.data.materials.append(tm)
rend.setup_cycles(32, 1120, 630)
rend.world_hdri('studio_small_08_2k.hdr', 1.0, 1.2)
rend.ground(color=(0.30, 0.30, 0.31, 1), rough=0.5)
os.makedirs(HERE + '/work/' + NAME, exist_ok=True)
for v in VIEWS:
    loc, tgt, lens = rend.VIEWS[v]
    rend.render(rend.camera(loc, tgt, lens, v), HERE + '/work/%s/%s.png' % (NAME, v))
    print('rendered', v)
