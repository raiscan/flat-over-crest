"""Render the fixed set from the exported GLB.
blender -b --python render_set.py -- [--scale 0.5] [--samples 64] [--out DIR] [--glb FILE] [--colors blue] view1 view2 ..."""
import bpy, sys, os, math, json
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
bpy.ops.wm.read_factory_settings(use_empty=True)
from mathutils import Vector, Matrix
import rend

A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []


def opt(name, default):
    if name in A:
        i = A.index(name); v = A[i + 1]; del A[i:i + 2]; return v
    return default


SCALE = float(opt('--scale', '1.0')); SAMPLES = int(opt('--samples', '96'))
OUTDIR = opt('--out', HERE + '/out/renders'); GLB = opt('--glb', HERE + '/out/car.glb')
SCHEME = opt('--colors', 'works')
HOLES = '--holes' in A
BACKFACE = '--backface' in A or HOLES
A[:] = [a for a in A if a not in ('--backface', '--holes')]
TEX = HERE + '/out/tex/'
def lin(h): return tuple((lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5))
SCHEMES = {   # primary, secondary, accent
    'works': (lin('#ece9df'), lin('#1c2f66'), lin('#d8352b')), 'red': (lin('#c0201c'), lin('#f0eee6'), lin('#1a1a1c')), 'green': (lin('#1f5a3a'), lin('#efe6c8'), lin('#e0a020')),
}

bpy.ops.import_scene.gltf(filepath=GLB)
OBJ = {o.name: o for o in bpy.data.objects if o.type == 'MESH'}
print('imported', len(OBJ), 'meshes')


def img(name, cs='sRGB'):
    p = TEX + name
    if not os.path.exists(p):
        return None
    im = bpy.data.images.load(p, check_existing=True)
    im.colorspace_settings.name = cs
    return im


def reset(name):
    m = bpy.data.materials.get(name)
    if m is None:
        return None, None, None
    m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(b.outputs[0], out.inputs['Surface'])
    return m, nt, b


def pbr(name, col, rough, metal=0.0, coat=0.0, tex=None, nrm=None, rgh=None, emit=0.0, nstr=1.0):
    m, nt, b = reset(name)
    if m is None:
        return None
    b.inputs['Base Color'].default_value = (*col, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = 0.03
    if emit:
        b.inputs['Emission Color'].default_value = (*col, 1); b.inputs['Emission Strength'].default_value = emit
    t = img(tex) if tex else None
    if t:
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = t
        nt.links.new(n.outputs['Color'], b.inputs['Base Color'])
    t = img(nrm, 'Non-Color') if nrm else None
    if t:
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = t
        nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = nstr
        nt.links.new(n.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    t = img(rgh, 'Non-Color') if rgh else None
    if t:
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = t
        nt.links.new(n.outputs['Color'], b.inputs['Roughness'])
    return b


def thin_glass(name, tint, rough=0.0, nrm=None):
    """Thin two-sided glass: tinted see-through plus a Schlick reflection that also works from inside."""
    m, nt, b = reset(name)
    if m is None:
        return
    nt.nodes.remove(b)
    out = [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0]
    tr = nt.nodes.new('ShaderNodeBsdfTransparent'); tr.inputs['Color'].default_value = (*tint, 1)
    gl = nt.nodes.new('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value = rough
    lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = 0.5
    pw = nt.nodes.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 5.0
    nt.links.new(lw.outputs['Facing'], pw.inputs[0])
    ma = nt.nodes.new('ShaderNodeMath'); ma.operation = 'MULTIPLY_ADD'; ma.inputs[1].default_value = 0.92; ma.inputs[2].default_value = 0.05
    nt.links.new(pw.outputs[0], ma.inputs[0])
    mx = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(ma.outputs[0], mx.inputs[0]); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(gl.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs['Surface'])
    t = img(nrm, 'Non-Color') if nrm else None
    if t:
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = t
        nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = 0.2
        nt.links.new(n.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], gl.inputs['Normal'])


def paint_material(scheme):
    c1, c2, c3 = SCHEMES[scheme]
    m, nt, b = reset('paint')
    if m is None:
        return
    b.inputs['Roughness'].default_value = 0.28
    b.inputs['Coat Weight'].default_value = 1.0; b.inputs['Coat Roughness'].default_value = 0.025
    mask = img('livery_mask.png', 'Non-Color'); dec = img('livery_decals.webp')
    if not mask:
        b.inputs['Base Color'].default_value = (*c1, 1); return
    tm = nt.nodes.new('ShaderNodeTexImage'); tm.image = mask
    sep = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(tm.outputs['Color'], sep.inputs[0])

    def scaled(col, sock):
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MIX'
        mx.inputs[6].default_value = (0, 0, 0, 1); mx.inputs[7].default_value = (*col, 1)
        nt.links.new(sock, mx.inputs[0])
        return mx.outputs[2]
    a = scaled(c1, sep.outputs[0]); bb = scaled(c2, sep.outputs[1]); c = scaled(c3, sep.outputs[2])
    ad1 = nt.nodes.new('ShaderNodeMix'); ad1.data_type = 'RGBA'; ad1.blend_type = 'ADD'; ad1.inputs[0].default_value = 1
    nt.links.new(a, ad1.inputs[6]); nt.links.new(bb, ad1.inputs[7])
    ad2 = nt.nodes.new('ShaderNodeMix'); ad2.data_type = 'RGBA'; ad2.blend_type = 'ADD'; ad2.inputs[0].default_value = 1
    nt.links.new(ad1.outputs[2], ad2.inputs[6]); nt.links.new(c, ad2.inputs[7])
    last = ad2.outputs[2]
    if dec:
        td = nt.nodes.new('ShaderNodeTexImage'); td.image = dec
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'
        nt.links.new(td.outputs['Alpha'], mx.inputs[0]); nt.links.new(last, mx.inputs[6]); nt.links.new(td.outputs['Color'], mx.inputs[7])
        last = mx.outputs[2]
    nt.links.new(last, b.inputs['Base Color'])
    pn = img('paint_nrm.jpg', 'Non-Color')
    if pn:
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = pn
        nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = 0.6
        nt.links.new(n.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
        nt.links.new(nm.outputs['Normal'], b.inputs['Coat Normal'])


def lookdev(scheme):
    M = json.load(open(HERE + '/out/tex/materials.json')) if os.path.exists(HERE + '/out/tex/materials.json') else {}
    paint_material(scheme)
    pbr('trim', (0.012, 0.012, 0.013), 0.5)
    pbr('metal_bright', (0.80, 0.80, 0.82), 0.25, 1.0, tex='metal_col.webp', nrm='metal_nrm.jpg', rgh='metal_rgh.webp')
    pbr('metal_dark', (0.09, 0.09, 0.10), 0.45, 1.0)
    pbr('rim', (0.82, 0.82, 0.80), 0.35, 0.0, 0.5)
    pbr('tyre', (0.02, 0.02, 0.021), 0.82, tex='tyre_col.webp', nrm='tyre_nrm.jpg', rgh='tyre_rgh.webp', nstr=1.5)
    pbr('disc', (0.40, 0.38, 0.36), 0.32, 1.0)
    pbr('caliper', (0.60, 0.030, 0.015), 0.35, 0.0, 0.5)
    thin_glass('glass', (0.70, 0.80, 0.76))
    thin_glass('lamp_glass', (0.96, 0.96, 0.96), nrm='lamp_flute_nrm.jpg')
    pbr('mirror', (0.9, 0.9, 0.9), 0.02, 1.0)
    pbr('lamp_reflector', (0.93, 0.93, 0.93), 0.06, 1.0)
    pbr('lamp_head', (1.0, 0.95, 0.85), 0.2, emit=0.25)
    pbr('lamp_drive', (1.0, 0.97, 0.9), 0.2, emit=0.2)
    pbr('lamp_tail', (0.30, 0.008, 0.008), 0.25, 0.0, 0.6)
    pbr('lamp_brake', (0.36, 0.010, 0.008), 0.25, 0.0, 0.6)
    pbr('lamp_reverse', (0.46, 0.46, 0.47), 0.25, 0.0, 0.6)
    pbr('lamp_indicator', (0.72, 0.26, 0.01), 0.25, 0.0, 0.6)
    pbr('interior', (0.6, 0.6, 0.6), 0.55, tex='interior_col.webp', nrm='interior_nrm.jpg', rgh='interior_rgh.webp')
    pbr('dash', (0.03, 0.03, 0.032), 0.7, tex='dash_col.webp', nrm='dash_nrm.jpg', rgh='dash_rgh.webp')
    pbr('fabric', (0.03, 0.03, 0.035), 0.92, tex='fabric_col.webp', nrm='fabric_nrm.jpg', rgh='fabric_rgh.webp')
    pbr('suede', (0.05, 0.05, 0.054), 0.97)
    pbr('harness', (0.78, 0.045, 0.035), 0.8)
    pbr('cage', (0.020, 0.040, 0.160), 0.42, 0.0, 0.3)
    pbr('suit', (0.05, 0.10, 0.35), 0.85, tex='suit_col.webp', nrm='suit_nrm.jpg', rgh='suit_rgh.webp')
    pbr('helmet', (0.85, 0.85, 0.83), 0.2, 0.0, 0.8)
    pbr('visor', (0.01, 0.01, 0.012), 0.03, 0.0, 1.0)
    pbr('plate', (0.9, 0.9, 0.9), 0.55, tex='plate_col.webp')
    pbr('flap', (0.035, 0.035, 0.038), 0.62)
    pbr('underbody', (0.03, 0.03, 0.032), 0.75)
    # grille mesh with alpha
    m, nt, b = reset('mesh')
    if m:
        b.inputs['Base Color'].default_value = (0.015, 0.015, 0.016, 1); b.inputs['Metallic'].default_value = 0.6
        b.inputs['Roughness'].default_value = 0.45
        t = img('mesh_col.png')
        if t:
            n = nt.nodes.new('ShaderNodeTexImage'); n.image = t
            nt.links.new(n.outputs['Alpha'], b.inputs['Alpha'])


def override_all(make):
    for o in OBJ.values():
        for s in o.material_slots:
            s.material = make(s.material)


EYE = Vector((0.35, -0.18, 1.13))
# name: (loc, target, lens or ('fov', deg), world, extras)
SET = {
    '01_front34': ((5.3, 8.4, 1.75), (0.0, 0.0, 0.60), 70),
    '02_side': ((13.5, 0.0, 1.0), (0, 0.0, 0.66), 85),
    '03_rear34': ((5.6, -8.2, 1.9), (0.0, 0.0, 0.60), 70),
    '04_front': ((0.0, 10.5, 0.95), (0, 0, 0.68), 85),
    '05_rear': ((0.0, -10.5, 1.0), (0, 0, 0.68), 85),
    '06_top34': ((4.6, 5.8, 6.6), (0, 0, 0.4), 60),
    '07_wheel_close': ((2.25, 2.35, 0.55), (0.78, 1.24, 0.32), 70),
    '08_headlamp_close': ((1.35, 3.45, 0.88), (0.42, 1.92, 0.58), 70),
    '09_tail_close': ((1.25, -3.55, 1.05), (0.42, -1.85, 0.72), 70),
    '10_cockpit': (tuple(EYE), tuple(EYE + Vector((0.0, 1.0, -0.10))), ('fov', 75)),
    '11_interior_side': ((-0.50, 0.30, 1.10), (0.36, -0.12, 0.86), ('fov', 82)),
    '15_chase': ((0.0, -5.5 - 0.0, 1.6), (0.0, 0.0, 0.75), ('fov', 65)),
    '35_arch_bel': ((-1.5, 3.6, -2.4), (-0.62, 1.30, 0.35), 90), '30_below': ((2.6, 3.6, -2.2), (0.1, 0.5, 0.3), 42), '31_below_rear': ((2.6, -3.6, -2.2), (0.1, -0.5, 0.3), 42), '33_wheel': ((2.4, 1.6, 0.5), (0.78, 1.24, 0.32), 80), '34_wheel_inside_bel': ((0.1, 2.0, -0.6), (0.72, 1.24, 0.32), 60), '32_belly': ((0.0, 0.0, -6.5), (0.0, 0.001, 0.0), 55),
    '27_corner': ((2.6, -2.9, 1.25), (0.78, -1.66, 0.74), 110), '28_fender': ((3.2, 1.9, 1.15), (0.84, 1.10, 0.62), 60), '29_nose': ((0.9, 4.2, 0.95), (0.25, 1.9, 0.55), 62), '21_under': ((2.4, 4.6, 0.12), (0.2, 0.4, 0.35), 35), '22_tail_right': ((2.3, -3.2, 1.35), (0.62, -1.55, 0.92), 60), '23_nose_corner': ((2.3, 3.1, 1.1), (0.70, 1.60, 0.60), 60), '24_bonnet': ((0.3, 4.6, 2.6), (0.0, 1.2, 0.8), 55), '25_mirror': ((1.6, -0.9, 1.25), (0.84, 0.45, 0.98), 80), '26_rearwheel': ((3.0, -1.6, 0.55), (0.75, -1.24, 0.45), 60), '16_flank': ((3.6, -0.9, 1.0), (0.7, -0.55, 0.66), 45), '17_rear_high': ((1.2, -4.6, 2.3), (0.0, -1.2, 0.95), 45), '18_look_right': (tuple(EYE), tuple(EYE + Vector((0.8, 0.8, -0.12))), ('fov', 75)), '19_look_left': (tuple(EYE), tuple(EYE + Vector((-0.9, 0.6, -0.15))), ('fov', 75)), '20_dash': ((0.35, -0.10, 1.10), (0.30, 0.40, 0.95), ('fov', 50)),
    '12_low_front_gravel': ((2.6, 5.6, 0.42), (0.0, 0.6, 0.62), 50),
    '13_zebra': ((5.3, 8.4, 1.75), (0.0, 0.0, 0.60), 70),
    '14_clay': ((5.6, -8.2, 1.9), (0.0, 0.0, 0.60), 70),
}


def gravel_ground():
    g = bpy.data.objects.get('_gravel')
    if g:
        return g
    bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, 0))
    g = bpy.context.active_object; g.name = '_gravel'
    m = bpy.data.materials.new('_gravel'); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (0.55, 0.55, 0.55); mp.inputs['Rotation'].default_value[2] = 0.35
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    def tex(fn, cs):
        n = nt.nodes.new('ShaderNodeTexImage')
        n.image = bpy.data.images.load(rend.CACHE + '/' + fn, check_existing=True); n.image.colorspace_settings.name = cs
        nt.links.new(mp.outputs['Vector'], n.inputs['Vector'])
        return n
    d = tex('rocky_trail_diff_2k.jpg', 'sRGB'); nr = tex('rocky_trail_nor_gl_2k.jpg', 'Non-Color'); rg = tex('rocky_trail_rough_2k.jpg', 'Non-Color')
    # break the tiling with broad lighter and darker patches
    hs = nt.nodes.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = 0.90; hs.inputs['Value'].default_value = 1.0
    nt.links.new(d.outputs['Color'], hs.inputs['Color'])
    no = nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 0.35; no.inputs['Detail'].default_value = 3.0
    nt.links.new(tc.outputs['Object'], no.inputs['Vector'])
    rp = nt.nodes.new('ShaderNodeMapRange'); rp.inputs[1].default_value = 0.3; rp.inputs[2].default_value = 0.7
    rp.inputs[3].default_value = 0.78; rp.inputs[4].default_value = 1.10
    nt.links.new(no.outputs['Fac'], rp.inputs[0])
    mu = nt.nodes.new('ShaderNodeMix'); mu.data_type = 'RGBA'; mu.blend_type = 'MULTIPLY'; mu.inputs[0].default_value = 1.0
    nt.links.new(hs.outputs['Color'], mu.inputs[6]); nt.links.new(rp.outputs[0], mu.inputs[7])
    nt.links.new(mu.outputs[2], b.inputs['Base Color']); nt.links.new(rg.outputs['Color'], b.inputs['Roughness'])
    nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = 1.2
    nt.links.new(nr.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    g.data.materials.append(m)
    return g


OUTDOOR = {   # view: azimuth of the low sun as seen from the car (degrees from +X towards +Y)
    '12_low_front_gravel': 26.0, '15_chase': -37.0, '10_cockpit': 30.0, '11_interior_side': 127.0, '18_look_right': 30.0, '19_look_left': 30.0, '20_dash': 30.0,
}
HDRI_OUT = 'qwantani_dusk_2_2k.hdr'


def main():
    views = [next((v for v in SET if v == a or v.startswith(a + '_')), a) for a in A if not a.startswith('--')] or [v for v in SET if v[:2] < '16']
    rend.setup_cycles(SAMPLES, int(1920 * SCALE), int(1080 * SCALE))
    os.makedirs(OUTDIR, exist_ok=True)
    lookdev(SCHEME)
    floor = rend.ground(color=(0.30, 0.30, 0.31, 1), rough=0.5)
    cyc = rend.cyclorama()
    grav = None; sun = None
    sdir, _ = rend.hdri_sun_dir(HDRI_OUT)
    s_az = math.atan2(sdir.y, sdir.x)
    print('hdri sun', tuple(round(c, 3) for c in sdir))
    special = [v for v in views if v in ('13_zebra', '14_clay')]
    normal = [v for v in views if v not in special]
    for v in normal + special:
        loc, tgt, lens = SET[v]
        if isinstance(lens, tuple):
            cam = rend.camera(loc, tgt, 50, v, fov_h=lens[1])
        else:
            cam = rend.camera(loc, tgt, lens, v)
        want = 'outdoor' if v in OUTDOOR else ('zebra' if v == '13_zebra' else ('clay' if v == '14_clay' else 'studio'))
        if sun:
            bpy.data.objects.remove(sun); sun = None
        if grav:
            grav.hide_render = want != 'outdoor'
        floor.hide_render = want not in ('studio', 'clay'); cyc.hide_render = floor.hide_render
        if '_bel' in v: floor.hide_render = cyc.hide_render = True
        if want == 'studio':
            rend.world_hdri('studio_small_08_2k.hdr', 1.0, 1.2)
        elif want == 'outdoor':
            az = math.radians(OUTDOOR[v])
            rend.world_hdri(HDRI_OUT, 0.8, s_az - az)
            grav = gravel_ground(); grav.hide_render = False
            el = math.radians(11.0)
            sun = rend.sun((math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el)), 8.0)
        elif want == 'zebra':
            rend.world_zebra()
            zm = bpy.data.materials.new('_zebra'); zm.use_nodes = True
            zb = zm.node_tree.nodes['Principled BSDF']
            zb.inputs['Base Color'].default_value = (0.9, 0.9, 0.9, 1); zb.inputs['Roughness'].default_value = 0.03
            zb.inputs['Metallic'].default_value = 1.0
            override_all(lambda m: zm)
        if BACKFACE and not getattr(main, '_bf', False):
            main._bf = True
            bm_ = bpy.data.materials.new('_bf'); bm_.use_nodes = True
            nt = bm_.node_tree; nt.nodes.clear()
            o_ = nt.nodes.new('ShaderNodeOutputMaterial'); mx = nt.nodes.new('ShaderNodeMixShader')
            d_ = nt.nodes.new('ShaderNodeBsdfDiffuse'); d_.inputs['Color'].default_value = (0.5, 0.5, 0.5, 1)
            e_ = nt.nodes.new('ShaderNodeEmission'); e_.inputs['Color'].default_value = (1, 0, 0.8, 1); e_.inputs['Strength'].default_value = 3
            g_ = nt.nodes.new('ShaderNodeNewGeometry')
            nt.links.new(g_.outputs['Backfacing'], mx.inputs[0]); nt.links.new(d_.outputs[0], mx.inputs[1]); nt.links.new(e_.outputs[0], mx.inputs[2])
            if HOLES:                                                              # as the game sees it: backs are not drawn, and what one sees through the car is magenta
                t_ = nt.nodes.new('ShaderNodeBsdfTransparent'); nt.links.new(t_.outputs[0], mx.inputs[2]); d_.inputs['Color'].default_value = (0.02, 0.02, 0.02, 1)
                w_ = bpy.data.worlds.new('_magenta'); w_.use_nodes = True; w_.node_tree.nodes['Background'].inputs['Color'].default_value = (1, 0, 0.8, 1); bpy.context.scene.world = w_
            nt.links.new(mx.outputs[0], o_.inputs['Surface'])
            tr_ = bpy.data.materials.new('_bfglass'); tr_.use_nodes = True
            nt = tr_.node_tree; nt.nodes.clear()
            o_ = nt.nodes.new('ShaderNodeOutputMaterial'); t_ = nt.nodes.new('ShaderNodeBsdfTransparent')
            nt.links.new(t_.outputs[0], o_.inputs['Surface'])
            override_all(lambda m: tr_ if m and m.name in ('glass', 'lamp_glass', 'mesh') else bm_)
        elif want == 'clay':
            rend.world_hdri('studio_small_08_2k.hdr', 1.0, 1.2)
            cm = bpy.data.materials.new('_clay'); cm.use_nodes = True
            cb = cm.node_tree.nodes['Principled BSDF']
            cb.inputs['Base Color'].default_value = (0.55, 0.53, 0.50, 1); cb.inputs['Roughness'].default_value = 0.6
            override_all(lambda m: cm)
        hide = v[:2] in ('10', '18', '19', '20')
        for n in ('crew_driver', 'crew_codriver'):
            if n in OBJ:
                OBJ[n].hide_render = hide
        if 'hands' in OBJ:
            OBJ['hands'].hide_render = not hide
        rend.render(cam, os.path.join(OUTDIR, v + '.png'))
        print('rendered', v)


main()
