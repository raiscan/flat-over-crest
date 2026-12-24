"""Fast look at the bare master surfaces: blender -b --python shell_test.py -- outdir [zebra] views..."""
import bpy, sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
bpy.ops.wm.read_factory_settings(use_empty=True)
import masters, rend, design as D
from common import *
A = sys.argv[sys.argv.index('--') + 1:]
out = A[0]; os.makedirs(out, exist_ok=True)
low, gh = masters.make_low(), masters.make_gh()
for sx in (-1, 1):
    for sy in (-1, 1):
        bpy.ops.mesh.primitive_cylinder_add(radius=D.RT, depth=0.27, vertices=64, location=(sx * D.XW, sy * D.YW, D.ZW), rotation=(0, math.pi / 2, 0))
        w = bpy.context.active_object; w.data.materials.append(get_mat('_w', (0.03, 0.03, 0.03, 1), 0.7))
rend.setup_cycles(24, 1280, 720)
V = {'side': ((14, 0, .62), (0, 0, .62), 'o', 5.0), 'front': ((0, 14, .62), (0, 0, .62), 'o', 3.0), 'top': ((0, 0, 14), (0, 0, 0), 'o', 5.0), 'rear': ((0, -14, .62), (0, 0, .62), 'o', 3.0),
     'f34': ((5.2, 8.3, 1.7), (0, 0, .55), 70, 0), 'r34': ((5.0, -7.6, 2.1), (0, 0, .6), 65, 0), 'chase': ((0, -5.5, 1.6), (0, 0, .8), ('fov', 65), 0)}
names = [a for a in A[1:] if a in V] or list(V)
for mode in (['zebra'] if 'zebra' in A else []) + (['clay'] if 'clay' in A or 'zebra' not in A else []):
    if mode == 'zebra':
        rend.world_zebra(); m = get_mat('_z', (0.01, 0.01, 0.01, 1), 0.03, 1.0)
        m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.9, .9, .9, 1)
    else:
        rend.world_hdri('studio_small_08_2k.hdr', 1.0, 1.2); m = get_mat('_c', (0.75, 0.42, 0.10, 1) if 'gold' in A else (0.5, 0.48, 0.45, 1), 0.25 if 'gold' in A else 0.55, 1.0 if 'gold' in A else 0.0)
        rend.ground()
    for o in (low, gh):
        o.data.materials.clear(); o.data.materials.append(m)
    for n in names:
        loc, tgt, lens, sc = V[n]
        if lens == 'o':
            cam = rend.camera(loc, tgt, 50, n); cam.data.type = 'ORTHO'; cam.data.ortho_scale = sc
            if n == 'top':
                cam.rotation_euler = (0, 0, math.pi / 2)
        elif isinstance(lens, tuple):
            cam = rend.camera(loc, tgt, 50, n, fov_h=lens[1])
        else:
            cam = rend.camera(loc, tgt, lens, n)
        rend.render(cam, f'{out}/{mode}_{n}.png')
