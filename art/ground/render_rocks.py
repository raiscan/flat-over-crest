"""Review geometry-only GLBs in Blender with their external scan textures."""
import json
import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector, Matrix

ASSETS = Path('assets/rocks').resolve()
CACHE = Path('cache/ground').resolve()
manifest = json.loads((ASSETS/'rocks.json').read_text())
selection = set(sys.argv[sys.argv.index('--')+1:])
cell_w, cell_h = 380, 212
elevation = math.radians(28)
front = Vector((0,-math.cos(elevation),math.sin(elevation)))
up = Vector((0,math.sin(elevation),math.cos(elevation)))


def material(name, entry, color_name):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes,mat.node_tree.links
    bsdf = nodes.get('Principled BSDF')
    def texture(key, linear):
        texture = nodes.new('ShaderNodeTexImage')
        path = ASSETS/entry['textures'][key]
        if key == 'col':
            path = CACHE/'render_maps'/(path.stem+'.png')
        texture.image = bpy.data.images.load(str(path),check_existing=True)
        texture.image.colorspace_settings.name = 'Non-Color' if linear else 'sRGB'
        return texture
    diffuse = texture('col',False)
    packed = nodes.new('ShaderNodeSeparateColor')
    links.new(texture('mat',True).outputs['Color'],packed.inputs['Color'])
    links.new(packed.outputs['Red'],bsdf.inputs['Roughness'])
    norm = nodes.new('ShaderNodeNormalMap')
    norm.inputs['Strength'].default_value = .78
    links.new(texture('nrm',True).outputs['Color'],norm.inputs['Color'])
    links.new(norm.outputs['Normal'],bsdf.inputs['Normal'])
    if color_name:
        tint = nodes.new('ShaderNodeVertexColor')
        tint.layer_name = color_name
        separate = nodes.new('ShaderNodeSeparateColor')
        links.new(tint.outputs['Color'],separate.inputs['Color'])
        times = nodes.new('ShaderNodeMath')
        times.operation = 'MULTIPLY'
        links.new(packed.outputs['Green'],times.inputs[0])
        links.new(separate.outputs['Red'],times.inputs[1])
        mix = nodes.new('ShaderNodeMixRGB')
        mix.blend_type = 'MULTIPLY'
        mix.inputs[0].default_value = .46
        links.new(diffuse.outputs['Color'],mix.inputs[1])
        links.new(times.outputs['Value'],mix.inputs[2])
        links.new(mix.outputs[0],bsdf.inputs['Base Color'])
    else:
        links.new(diffuse.outputs['Color'],bsdf.inputs['Base Color'])
    return mat


def load(name):
    entry = manifest[name]
    prior = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(ASSETS/entry['file']))
    objects = {obj.name:obj for obj in set(bpy.data.objects)-prior if obj.type=='MESH'}
    first = next(iter(objects.values()))
    color = first.data.color_attributes.active_color
    mat = material(name,entry,color.name if color else '')
    for obj in objects.values():
        obj.data.materials.clear()
        obj.data.materials.append(mat)
    return objects


def card(obj, row, col, rows, cols):
    yaw = Matrix.Rotation(math.radians(-22),3,'Z')
    pts = [yaw @ Vector(x) for x in obj.bound_box]
    x = [p.x for p in pts]
    y = [p.dot(up) for p in pts]
    cell_width = 2.6
    cell_height = cell_width*cell_h/cell_w
    scale = min(.75*cell_width/(max(x)-min(x)), .78*cell_height/(max(y)-min(y)))
    screen_x = cell_width*(col-(cols-1)/2) - scale*(max(x)+min(x))/2
    screen_y = cell_height*((rows-1)/2-row) - scale*(max(y)+min(y))/2
    obj.matrix_world = (Matrix.Translation((screen_x,screen_y/up.y,0)) @
                        yaw.to_4x4() @ Matrix.Scale(scale,4))


def render(group, names):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 14
    scene.cycles.use_denoising = True
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = 4
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    world = bpy.data.worlds.new('soft overcast')
    world.use_nodes = True
    ambient = world.node_tree.nodes.get('Background')
    ambient.inputs['Color'].default_value = (.69,.75,.83,1)
    ambient.inputs['Strength'].default_value = .47
    scene.world = world
    pebble_group = group == 'pebbles'
    join_group = group == 'wall_join'
    rows = 2 if pebble_group else 1 if join_group else len(names)
    cols = 4 if pebble_group or join_group else 3
    labels = []
    for row,name in enumerate(names):
        objects = load(name)
        if join_group:
            for node,obj in objects.items():
                if node.split('.')[0] == 'lod0':
                    obj.location.x = -3 + 2*row
                else:
                    bpy.data.objects.remove(obj,do_unlink=True)
            labels.append(name)
            continue
        for col,(node,obj) in enumerate(sorted(objects.items())):
            y,x = (col//4,col%4) if pebble_group else (row,col)
            card(obj,y,x,rows,cols)
            node = node.split('.')[0]
            triangles = manifest[name]['triangles'][col]
            labels.append(f'{node}   /   {triangles:,} tris' if pebble_group else
                          f'{name}  /  {node}  /  {triangles:,} tris')
    bpy.ops.mesh.primitive_plane_add(size=200)
    plane = bpy.context.object
    plane.location.z = -.019
    mat = bpy.data.materials.new('neutral slate')
    mat.use_nodes = True
    mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value = (.093,.105,.12,1)
    plane.data.materials.append(mat)
    sun = bpy.data.lights.new('large soft key','SUN')
    sun.energy = 1.5
    sun.angle = .26
    light = bpy.data.objects.new('large soft key',sun)
    scene.collection.objects.link(light)
    light.rotation_euler = Vector((.48,.46,-.75)).to_track_quat('-Z','Y').to_euler()
    camera_data = bpy.data.cameras.new('contact sheet')
    camera_data.type = 'ORTHO'
    camera_data.sensor_fit = 'HORIZONTAL'
    camera_data.ortho_scale = cols*2.6
    camera_data.clip_end = 160
    camera = bpy.data.objects.new('contact sheet',camera_data)
    scene.collection.objects.link(camera)
    camera.location = front*26 + up*(.48 if join_group else 0.)
    camera.rotation_euler = (-front).to_track_quat('-Z','Y').to_euler()
    scene.camera = camera
    scene.render.resolution_x = cols*cell_w
    scene.render.resolution_y = rows*cell_h
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.filepath = str(CACHE/f'rocks_{group}.png')
    bpy.ops.render.render(write_still=True)
    (CACHE/f'rocks_{group}.json').write_text(json.dumps(dict(labels=labels,cols=cols,w=cell_w,h=cell_h)))


groups = {
    'glen': [f'boulder_{letter}' for letter in 'abcde'],
    'walls': ['wall_a','wall_b','wall_c','wall_end'],
    'wall_join': ['wall_a','wall_b','wall_c','wall_end'],
    'alpine': [name for name in manifest if name.startswith(('boulder_alpine','cliff_'))],
    'terra': [name for name in manifest if name.startswith('boulder_ochre')],
    'pebbles': ['pebbles'],
}
for group,names in groups.items():
    if group in selection:
        render(group,names)
