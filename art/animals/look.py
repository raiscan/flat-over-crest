"""Pictures of the finished files: blender -b --factory-startup -P look.py -- out.png name [lod]. Four views on one page."""
import bpy, sys, json, struct
from math import radians, cos, sin
from mathutils import Vector
from pathlib import Path
a = sys.argv[sys.argv.index('--') + 1:]; out, name, lod = a[0], a[1], int(a[2]) if len(a) > 2 else 0; root = Path(__file__).resolve().parents[2] / 'assets/animals'
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
bpy.ops.import_scene.gltf(filepath=str(root / f'{name}.glb')); keep = [o for o in bpy.data.objects if o.name == f'{name}/{lod}'][0]
for o in list(bpy.data.objects):
    if o is not keep: bpy.data.objects.remove(o)
m = bpy.data.materials.new('m'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']
def img(f, data):
    n = t.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(str(root / f)); n.image.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; return n
c, n = img(f'{name}_col.webp', 0), img(f'{name}_nrm.jpg', 1); t.links.new(c.outputs[0], b.inputs['Base Color']); s = t.nodes.new('ShaderNodeSeparateColor'); t.links.new(n.outputs[0], s.inputs[0]); t.links.new(s.outputs[2], b.inputs['Roughness'])
j = t.nodes.new('ShaderNodeCombineColor'); j.inputs[2].default_value = 1; t.links.new(s.outputs[0], j.inputs[0]); t.links.new(s.outputs[1], j.inputs[1]); nm = t.nodes.new('ShaderNodeNormalMap'); t.links.new(j.outputs[0], nm.inputs[1]); t.links.new(nm.outputs[0], b.inputs['Normal'])
keep.data.materials.clear(); keep.data.materials.append(m)
box = [keep.matrix_world @ Vector(v) for v in keep.bound_box]; lo = Vector([min(v[i] for v in box) for i in range(3)]); hi = Vector([max(v[i] for v in box) for i in range(3)]); mid = (lo + hi) / 2; size = (hi - lo).length
g = bpy.data.materials.new('g'); g.use_nodes = True; g.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.32, .24, .17, 1); g.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1
bpy.ops.mesh.primitive_plane_add(size=80); bpy.context.object.data.materials.append(g)
sc = bpy.context.scene; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .68, .9, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
l = bpy.data.lights.new('s', 'SUN'); l.energy = 3.6; l.angle = .02; l.color = (1, .93, .82); so = bpy.data.objects.new('s', l); so.rotation_euler = (radians(52), 0, radians(38)); sc.collection.objects.link(so)
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; cam.lens = 85
sc.render.engine = 'CYCLES'; sc.cycles.samples = 10; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 3; sc.render.resolution_x = 640; sc.render.resolution_y = 540; sc.view_settings.view_transform = 'Standard'; sc.view_settings.exposure = -.35
nose = Vector((0, 1, 0)); files = []; head = Vector((0, hi.y - .12 * (hi.y - lo.y), hi.z - .10 * (hi.z - lo.z)))
views = [(90, 4, mid, 2.35), (35, 8, mid, 2.35), (200, 14, mid, 2.35), (0, 2, mid, 2.35), (62, 6, None, .75), (118, 3, None, .75)] if lod == 0 else [(90, 4, mid, 2.35), (35, 8, mid, 2.35)]
eye = json.loads((root / 'animals.json').read_text())[name].get('eye'); near = Vector((0, -eye[2], eye[1]))
for i, (ang, up, at, dist) in enumerate(views):  # 0 = seen from the front, 90 = its right side
    at = at or near; d = size * dist * (1.05 if at is mid else 1); r, e = radians(ang), radians(up); co.location = at + Vector((sin(r) * cos(e), cos(r) * cos(e), sin(e))) * d; co.location.z = max(.15, co.location.z); co.rotation_euler = (at - co.location).to_track_quat('-Z', 'Y').to_euler(); f = f'{out}.{i}.png'; sc.render.filepath = f; bpy.ops.render.render(write_still=True); files.append(f)
import subprocess, os
subprocess.run(['montage', *files, '-tile', '3x' if len(files) > 2 else '2x', '-geometry', '+3+3', out]); [os.remove(f) for f in files]
