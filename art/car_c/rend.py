"""Render helpers (Cycles, HIP)."""
import bpy, math, os
from mathutils import Vector

P = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CACHE = P + '/cache/car_c'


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
    env.image = bpy.data.images.load(os.path.join(CACHE, name), check_existing=True)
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


def cyclorama(r0=17.0, rc=7.0, top=26.0, color=(0.30, 0.30, 0.31, 1)):
    """Seamless studio sweep seen by the camera only: light and reflections still come from the HDRI."""
    import bmesh
    bm = bmesh.new()
    prof = [(r0 - 0.5, 0.002)]
    for k in range(13):
        a = math.pi / 2 * k / 12
        prof.append((r0 + rc * math.sin(a), rc * (1 - math.cos(a)) + 0.002))
    prof.append((r0 + rc, top))
    segs = 96
    rings = []
    for r, z in prof:
        rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / segs), r * math.sin(2 * math.pi * i / segs), z)) for i in range(segs)])
    for a, b in zip(rings, rings[1:]):
        for i in range(segs):
            f = bm.faces.new((a[i], b[i], b[(i + 1) % segs], a[(i + 1) % segs])); f.smooth = True
    me = bpy.data.meshes.new('_cyc'); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new('_cyc', me); bpy.context.scene.collection.objects.link(ob)
    m = bpy.data.materials.new('_cyc'); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = color; b.inputs['Roughness'].default_value = 0.9
    me.materials.append(m)
    for k in ('visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_volume_scatter', 'visible_shadow'):
        setattr(ob, k, False)
    return ob


def softbox(size=(16.0, 11.0), z=8.5, strength=2.2):
    """Big overhead light card: polished metal needs something bright to reflect on its upper surfaces."""
    import bmesh
    me = bpy.data.meshes.new('_box'); bm = bmesh.new()
    w, h = size[0] / 2, size[1] / 2
    bm.faces.new([bm.verts.new(p) for p in ((-w, -h, z), (-w, h, z), (w, h, z), (w, -h, z))])
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new('_box', me); bpy.context.scene.collection.objects.link(ob)
    m = bpy.data.materials.new('_box'); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); e = nt.nodes.new('ShaderNodeEmission')
    e.inputs['Color'].default_value = (1.0, 0.98, 0.95, 1); e.inputs['Strength'].default_value = strength
    nt.links.new(e.outputs[0], o.inputs['Surface'])
    me.materials.append(m)
    ob.visible_camera = False
    return ob


def hdri_sun_dir(name):
    """Direction (unit vector, before any rotation) of the brightest patch of an equirectangular HDRI."""
    import numpy as np
    im = bpy.data.images.load(os.path.join(CACHE, name), check_existing=True)
    w, h = im.size
    px = np.empty(w * h * 4, dtype=np.float32); im.pixels.foreach_get(px)
    lum = px.reshape(h, w, 4)[:, :, :3].sum(axis=2)
    k = 8
    lum = lum[:h // k * k, :w // k * k].reshape(h // k, k, w // k, k).mean(axis=(1, 3))
    j, i = np.unravel_index(np.argmax(lum), lum.shape)
    u = (i + 0.5) / lum.shape[1]; v = (j + 0.5) / lum.shape[0]
    az = (u - 0.5) * 2 * math.pi; el = (v - 0.5) * math.pi
    return Vector((-math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el))), float(lum[j, i])


def sun(direction, strength=3.0, color=(1.0, 0.82, 0.62), angle=1.5):
    sd = bpy.data.lights.new('_sun', 'SUN'); sd.energy = strength; sd.color = color; sd.angle = math.radians(angle)
    ob = bpy.data.objects.new('_sun', sd); bpy.context.scene.collection.objects.link(ob)
    ob.rotation_euler = Vector(direction).normalized().to_track_quat('Z', 'Y').to_euler()
    return ob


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
    'front34': ((5.2, 8.3, 1.7), (0.0, 0.0, 0.60), 70),
    'side': ((13.5, 0.0, 1.0), (0, 0.0, 0.66), 85),
    'rear34': ((5.6, -8.2, 1.9), (0.0, 0.0, 0.60), 70),
    'front': ((0.0, 10.5, 0.95), (0, 0, 0.68), 85),
    'rear': ((0.0, -10.5, 1.0), (0, 0, 0.68), 85),
    'top34': ((4.6, 5.8, 6.6), (0, 0, 0.4), 60),
}
