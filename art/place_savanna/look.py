"""Pictures of what the scripts here have made, without a graphics card:
blender -b --factory-startup -t 1 -P art/place_savanna/look.py -- out.png plants|rocks|props name[:lod[:scale]] ... [--size 1000x520] [--from angle] [--up metres] [--back metres] [--samples n]
Things of `props` show their colours but not the grain of their material."""
import json
import sys
from math import cos, radians, sin
from pathlib import Path

import bpy
from mathutils import Vector

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'art/plants'))
import render as R

args = sys.argv[sys.argv.index('--') + 1:]


def opt(name, default):
    if '--' + name not in args:
        return default
    i = args.index('--' + name)
    value = args[i + 1]
    del args[i:i + 2]
    return value


w, h = (int(v) for v in opt('size', '1000x520').split('x'))
angle, up, back, samples = float(opt('from', '20')), opt('up', None), opt('back', None), int(opt('samples', '20'))
out, kind, names = args[0], args[1], args[2:]
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
scene = bpy.context.scene


def flat(colour, rough=.9):
    m = bpy.data.materials.new('flat')
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*colour, 1)
    b.inputs['Roughness'].default_value = rough
    return m


def painted():
    m = flat((1, 1, 1))
    c = m.node_tree.nodes.new('ShaderNodeVertexColor')
    c.layer_name = 'COLOR_0'
    m.node_tree.links.new(c.outputs[0], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    return m


if kind == 'props':
    seen = {}
    for file in ('savanna', 'homes-savanna'):
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=str(ROOT / f'assets/props/{file}.glb'))
        for o in set(bpy.data.objects) - before:
            seen[o.name] = o.data
            bpy.data.objects.remove(o)
    paint = painted()
elif kind == 'plants':
    index = {v['name']: v for v in json.loads((R.ASSETS / 'plants.json').read_text())['variants']}
else:
    R.ASSETS = ROOT / 'assets/rocks'
    index = {n: {'name': n, 'file': r['file'], 'materials': {'bark': {'color': r['textures']['col'], 'normal': r['textures']['nrm'], 'material': r['textures']['mat']}}} for n, r in json.loads((R.ASSETS / 'rocks.json').read_text()).items() if r.get('file')}
x, tall, wide = 0., 0., []
for name in names:
    name, lod, scale = (name.split(':') + ['0', '1'])[:3] if name.count(':') < 2 else name.split(':')
    if kind == 'props':
        mesh = seen[f'{name}/{lod}']
        mesh.materials.clear()
        mesh.materials.append(paint)
    else:
        mesh = R.gltf_mesh(index[name], int(lod))
    o = bpy.data.objects.new(name, mesh)
    o.scale = (float(scale),) * 3
    o.color = (1, 1, 1, 1)
    scene.collection.objects.link(o)
    bpy.context.view_layer.update()
    box = [o.matrix_world @ Vector(v) for v in o.bound_box]
    lo, hi = min(v.x for v in box), max(v.x for v in box)
    o.location.x = x - lo
    x += hi - lo + .12 * (hi - lo) + .3
    tall = max(tall, max(v.z for v in box))
bpy.ops.mesh.primitive_plane_add(size=4000)
bpy.context.object.data.materials.append(flat((.33, .215, .085)))
world = bpy.data.worlds.new('w')
scene.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (.62, .70, .85, 1)
world.node_tree.nodes['Background'].inputs[1].default_value = .75
sun = bpy.data.lights.new('sun', 'SUN')
sun.energy, sun.angle, sun.color = 4.2, .015, (1, .80, .55)
s = bpy.data.objects.new('sun', sun)
s.rotation_euler = (radians(68), 0, radians(48))
scene.collection.objects.link(s)
d = float(back) if back else max(x * 1.0, tall * w / h * 1.15) * 1.15
mid = Vector((x / 2, 0, tall * .46))
a = radians(angle)
place = Vector((x / 2 - sin(a) * d, -cos(a) * d, float(up) if up else 1.4))
cam = R.camera(place, mid, 36)
cam.data.clip_end = 5000
e = scene
e.render.engine = 'CYCLES'
e.cycles.device = 'CPU'
e.cycles.samples, e.cycles.use_denoising, e.cycles.max_bounces, e.cycles.transparent_max_bounces = samples, True, 3, 24
e.render.resolution_x, e.render.resolution_y = w, h
e.view_settings.view_transform = 'AgX'
e.view_settings.exposure = .2
e.render.image_settings.file_format = 'PNG'
e.render.filepath = out
bpy.ops.render.render(write_still=True)
