"""Render helpers (Cycles, HIP)."""
import bpy, math, os
from mathutils import Vector

P = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CACHE = P + '/cache/car_d'


def setup_cycles(samples=48, w=1280, h=720):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    try:
        pr = bpy.context.preferences.addons['cycles'].preferences
        pr.compute_device_type = 'HIP'
        pr.get_devices()
        for d in pr.devices:
            d.use = (d.type == 'HIP')
        sc.cycles.device = 'GPU'
    except Exception as e:
        print('HIP setup failed', e)
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.03
    sc.cycles.max_bounces = 8
    sc.cycles.glossy_bounces = 6
    sc.cycles.transmission_bounces = 8
    sc.cycles.transparent_max_bounces = 12
    sc.render.resolution_x = w; sc.render.resolution_y = h
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'PNG'
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.render.film_transparent = False


def world_hdri(name, strength=1.0, rot=0.0):
    w = bpy.data.worlds.new('W'); bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputWorld')
    bg = nt.nodes.new('ShaderNodeBackground')
    env = nt.nodes.new('ShaderNodeTexEnvironment')
    env.image = bpy.data.images.load(os.path.join(CACHE, name))
    mp = nt.nodes.new('ShaderNodeMapping'); tc = nt.nodes.new('ShaderNodeTexCoord')
    mp.inputs['Rotation'].default_value[2] = rot
    nt.links.new(tc.outputs['Generated'], mp.inputs['Vector'])
    nt.links.new(mp.outputs['Vector'], env.inputs['Vector'])
    nt.links.new(env.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = strength
    nt.links.new(bg.outputs['Background'], out.inputs['Surface'])
    return w


def world_zebra():
    w = bpy.data.worlds.new('WZ'); bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputWorld')
    bg = nt.nodes.new('ShaderNodeBackground')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(tc.outputs['Generated'], sep.inputs['Vector'])
    # stripes by elevation-ish angle around the car's long axis: atan2(z, x)
    at = nt.nodes.new('ShaderNodeMath'); at.operation = 'ARCTAN2'
    nt.links.new(sep.outputs['Z'], at.inputs[0]); nt.links.new(sep.outputs['X'], at.inputs[1])
    mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = 46.0
    nt.links.new(at.outputs[0], mul.inputs[0])
    sn = nt.nodes.new('ShaderNodeMath'); sn.operation = 'SINE'
    nt.links.new(mul.outputs[0], sn.inputs[0])
    gt = nt.nodes.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = 0.0
    nt.links.new(sn.outputs[0], gt.inputs[0])
    nt.links.new(gt.outputs[0], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = 1.2
    nt.links.new(bg.outputs['Background'], out.inputs['Surface'])


def ground(size=60, color=(0.32, 0.32, 0.33, 1), rough=0.55):
    bpy.ops.mesh.primitive_plane_add(size=size, location=(0, 0, 0))
    g = bpy.context.active_object; g.name = '_ground'
    m = bpy.data.materials.new('_ground'); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = color; b.inputs['Roughness'].default_value = rough
    g.data.materials.append(m)
    return g


def camera(loc, target, lens=70, name='cam', fov_h=None):
    cd = bpy.data.cameras.new(name)
    cd.lens = lens; cd.sensor_width = 36
    if fov_h is not None:
        cd.lens_unit = 'FOV'; cd.angle = math.radians(fov_h)
    cd.clip_start = 0.02; cd.clip_end = 500
    ob = bpy.data.objects.new(name, cd)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = loc
    d = Vector(target) - Vector(loc)
    ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    return ob


def render(cam, path):
    sc = bpy.context.scene
    sc.camera = cam
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


VIEWS = {
    'front34': ((5.2, 8.3, 1.7), (0.0, 0.0, 0.55), 70),
    'side': ((13.5, 0.0, 1.0), (0, 0.0, 0.62), 85),
    'rear34': ((5.0, -7.6, 2.1), (0.0, 0.0, 0.58), 66),
    'front': ((0.0, 10.5, 0.95), (0, 0, 0.62), 85),
    'rear': ((0.0, -10.5, 1.0), (0, 0, 0.62), 85),
    'top34': ((4.6, 5.8, 6.6), (0, 0, 0.4), 60),
    'chase': ((0.0, -5.5 - 0.0, 1.6), (0.0, 0.0, 0.75), ('fov', 65)),
    'rearclose': ((1.9, -4.3, 1.55), (0.15, -1.75, 0.75), 50),
    'frontclose': ((2.0, 4.3, 1.25), (0.25, 1.85, 0.5), 50),
    'sideclose': ((4.2, -2.2, 1.1), (0.8, -0.7, 0.62), 60),
    'lampclose': ((1.35, 3.35, 1.05), (0.62, 1.95, 0.55), 70),
    'wheelclose': ((2.45, 2.45, 0.60), (0.85, 1.31, 0.36), 60),
    'cockpit': ((0.36, 0.0, 0.96), (0.36, 1.0, 0.87), ('fov', 75)),
    'inside': ((-0.52, -0.42, 1.06), (0.30, 0.55, 0.70), ('fov', 85)),
    'engine': ((0.0, -3.6, 2.6), (0.0, -1.35, 0.95), 60),
}
