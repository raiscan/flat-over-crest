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
BACKFACE = '--backface' in A
if BACKFACE:
    A.remove('--backface')
TEX = HERE + '/out/tex/'
def lin(h): return tuple((lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5))
SCHEMES = {   # primary, secondary, accent
    'works': (lin('#2c7a3f'), lin('#1f2123'), lin('#d8352b')), 'white': (lin('#eceae2'), lin('#1f2123'), lin('#2c7a3f')), 'red': (lin('#b3261e'), lin('#1f2123'), lin('#e6e2d6')), 'blue': (lin('#23467e'), lin('#d9d5c8'), lin('#e0a126')), 'dark': (lin('#1b1d20'), lin('#4a4f54'), lin('#2f9e4f')),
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
    M = json.load(open(HERE + '/out/tex/materials.json')); paint_material(scheme)
    for n, q in M.items():
        if n in ('paint', 'needles'): continue
        t = q.get('textures', {})
        if 'opacity' in q and n != 'visor': thin_glass(n, q['base'], nrm=t.get('normal'))
        else: pbr(n, q['base'], q['roughness'], q['metallic'], q['clearcoat'], tex=t.get('color'), nrm=t.get('normal'), rgh=t.get('roughness'), emit=0.22 if n in ('lamp_head', 'lamp_drive') else 0.0)


def override_all(make):
    for o in OBJ.values():
        for s in o.material_slots:
            s.material = make(s.material)


EYE = Vector((0.345, -0.17, 1.17))
# name: (loc, target, lens or ('fov', deg), world, extras)
SET = {
    '01_front34': ((-4.7, 7.7, 1.55), (0.0, 0.02, 0.60), 68), '02_side': ((13.5, 0.02, 0.95), (0, 0.02, 0.64), 98), '03_rear34': ((5.0, -7.5, 1.75), (0.0, -0.02, 0.60), 68), '04_front': ((0.0, 10.7, 0.92), (0, 0, 0.66), 98), '05_rear': ((0.0, -10.7, 1.0), (0, 0, 0.66), 98), '06_top34': ((-4.2, 5.5, 6.2), (0, 0, 0.36), 60),
    '07_wheel_close': ((-2.2, 2.15, 0.50), (-0.71, 1.24, 0.30), 74), '08_headlamp_close': ((-1.55, 3.45, 0.92), (-0.38, 1.92, 0.60), 66), '09_tail_close': ((1.30, -3.65, 1.10), (0.16, -1.88, 0.74), 62), '10_cockpit': (tuple(EYE), tuple(EYE + Vector((0.0, 1.0, -0.10))), ('fov', 78)), '11_interior_side': ((-0.52, 0.36, 1.14), (0.36, -0.12, 0.86), ('fov', 82)),
    '12_low_front_gravel': ((-2.45, 5.4, 0.42), (0.0, 0.5, 0.60), 50), '13_zebra': ((-4.7, 7.7, 1.55), (0.0, 0.02, 0.60), 68), '14_clay': ((5.0, -7.5, 1.75), (0.0, -0.02, 0.60), 68), '15_chase': ((0.0, -5.4, 1.6), (0.0, 0.0, 0.74), ('fov', 62)), '16_right34': ((4.7, 7.7, 1.55), (0.0, 0.02, 0.60), 68), '17_left_rear34': ((-5.0, -7.5, 1.75), (0.0, -0.02, 0.60), 68),
    '18_look_right': (tuple(EYE), tuple(EYE + Vector((0.8, 1.0, -0.30))), ('fov', 70)), '19_look_left': (tuple(EYE), tuple(EYE + Vector((-1.0, 1.0, -0.30))), ('fov', 78)), '20_dash': (tuple(EYE), tuple(EYE + Vector((-0.12, 1.0, -0.42))), ('fov', 56)), '21_frog': (tuple(EYE), tuple(EYE + Vector((-1.0, 1.0, -0.36))), ('fov', 34)),
    '22_flank_right': ((3.1, -0.5, 0.95), (0.74, -0.45, 0.60), 42), '23_flank_left': ((-3.1, -0.5, 0.95), (-0.74, -0.45, 0.60), 42), '24_seats': ((0.55, 0.60, 1.22), (-0.24, -0.50, 0.76), ('fov', 76)), '25_road_front34': ((-4.7, 7.7, 1.55), (0.0, 0.02, 0.60), 68), '26_road_rear34': ((5.0, -7.5, 1.75), (0.0, -0.02, 0.60), 68),
}
ROAD = ('lplate', 'wing', 'lamp_pod', 'roof_vent', 'pins', 'guard', 'flap', 'cage', 'crew')              # what the plain car from the shop does not have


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
    '12_low_front_gravel': 26.0, '15_chase': -37.0, '10_cockpit': 30.0, '11_interior_side': 127.0, '18_look_right': 30.0, '19_look_left': 30.0, '20_dash': 30.0, '21_frog': 30.0, '24_seats': 100.0,
}
HDRI_OUT = 'qwantani_dusk_2_2k.hdr'


def main():
    views = [a for a in A if not a.startswith('--')] or [v for v in SET if v[:2] < '15']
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
            nt.links.new(mx.outputs[0], o_.inputs['Surface'])
            tr_ = bpy.data.materials.new('_bfglass'); tr_.use_nodes = True
            nt = tr_.node_tree; nt.nodes.clear()
            o_ = nt.nodes.new('ShaderNodeOutputMaterial'); t_ = nt.nodes.new('ShaderNodeBsdfTransparent')
            nt.links.new(t_.outputs[0], o_.inputs['Surface'])
            override_all(lambda m: tr_ if m and m.name in ('glass', 'lamp_glass') else bm_)
        elif want == 'clay':
            rend.world_hdri('studio_small_08_2k.hdr', 1.0, 1.2)
            cm = bpy.data.materials.new('_clay'); cm.use_nodes = True
            cb = cm.node_tree.nodes['Principled BSDF']
            cb.inputs['Base Color'].default_value = (0.55, 0.53, 0.50, 1); cb.inputs['Roughness'].default_value = 0.6
            override_all(lambda m: cm)
        hide = v[:2] in ('10', '18', '19', '20', '21')
        for n in ('crew_driver', 'crew_codriver'):
            if n in OBJ:
                OBJ[n].hide_render = hide
        if 'hands' in OBJ:
            OBJ['hands'].hide_render = not hide
        for n, o in OBJ.items():
            if n.startswith(ROAD) and not n.startswith('crew'): o.hide_render = '_road_' in v
            elif '_road_' in v and n.startswith('crew'): o.hide_render = True
        rend.render(cam, os.path.join(OUTDIR, v + '.png'))
        print('rendered', v)


main()
