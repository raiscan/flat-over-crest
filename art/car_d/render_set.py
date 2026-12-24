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
TEX = HERE + '/out/tex/'
JM = json.load(open(TEX + 'materials.json')); G3 = JM['paint']['metals']
gold = G3['gold']
SCHEMES = {'works': (gold, [gold[0] * .72, gold[1] * .62, gold[2] * .5], [min(.97, gold[0] * 1.08), min(.97, gold[1] * 1.25), min(.97, gold[2] * 1.9)])}     # the same three golds the game mixes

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
        nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = 0.5
        nt.links.new(n.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], gl.inputs['Normal'])


def paint_material(scheme):
    """Metal under lacquer, as the game does it: three golds by the mask, stickers over them by alpha (and not metal)."""
    m, nt, b = reset('paint')
    if m is None:
        return
    b.inputs['Coat Weight'].default_value = 1.0; b.inputs['Coat Roughness'].default_value = 0.03
    b.inputs['Metallic'].default_value = 1.0; b.inputs['Roughness'].default_value = 0.20
    L = nt.links
    tm = nt.nodes.new('ShaderNodeTexImage'); tm.image = img('livery_mask.png', 'Non-Color')
    sep = nt.nodes.new('ShaderNodeSeparateColor'); L.new(tm.outputs['Color'], sep.inputs[0])
    last = None
    for col, k in zip(SCHEMES[scheme], range(3)):
        if last is None:
            c = nt.nodes.new('ShaderNodeRGB'); c.outputs[0].default_value = (*col, 1); last = c.outputs[0]; continue
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(sep.outputs[k], mx.inputs[0]); L.new(last, mx.inputs[6]); mx.inputs[7].default_value = (*col, 1); last = mx.outputs[2]
    td = nt.nodes.new('ShaderNodeTexImage'); td.image = img('livery_decals.webp')
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(td.outputs['Alpha'], mx.inputs[0]); L.new(last, mx.inputs[6]); L.new(td.outputs['Color'], mx.inputs[7])
    base = mx.outputs[2]; alpha = td.outputs['Alpha']
    pn = HERE + '/work/proof_numbers.png'
    if os.path.exists(pn):
        tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = bpy.data.images.load(pn)
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(tn.outputs['Alpha'], mx.inputs[0]); L.new(base, mx.inputs[6]); L.new(tn.outputs['Color'], mx.inputs[7]); base = mx.outputs[2]
    L.new(base, b.inputs['Base Color'])
    inv = nt.nodes.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1.0; L.new(alpha, inv.inputs[1]); L.new(inv.outputs[0], b.inputs['Metallic'])
    ro = nt.nodes.new('ShaderNodeMath'); ro.operation = 'MULTIPLY_ADD'; ro.inputs[1].default_value = 0.12; ro.inputs[2].default_value = 0.20; L.new(sep.outputs[1], ro.inputs[0]); L.new(ro.outputs[0], b.inputs['Roughness'])


def lookdev(scheme):
    paint_material(scheme)
    for name, e in JM.items():
        if name in ('paint', 'glass', 'lamp_glass', 'mesh', 'needles') or 'base' not in e:
            continue
        t = e.get('textures', {})
        pbr(name, e['base'], max(.03, e['roughness']), e['metallic'], e['clearcoat'], tex=t.get('color'), nrm=t.get('normal'), rgh=t.get('roughness'),
            emit={'lamp_head': .7, 'lamp_drive': .6, 'lamp_tail': .45, 'lamp_brake': .10, 'lamp_indicator': .05}.get(name, 0.0), nstr=1.2)
    thin_glass('glass', (0.55, 0.60, 0.58)); thin_glass('lamp_glass', (0.96, 0.96, 0.96))
    m, nt, b = reset('mesh')
    if m:
        b.inputs['Base Color'].default_value = (0.02, 0.02, 0.02, 1); b.inputs['Metallic'].default_value = 0.6; b.inputs['Roughness'].default_value = 0.4
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = img('mesh_col.png'); nt.links.new(n.outputs['Alpha'], b.inputs['Alpha'])


def override_all(make):
    for o in OBJ.values():
        for s in o.material_slots:
            s.material = make(s.material)


EYE = Vector((0.36, 0.0, 0.96))
SET = {
    '01_front34': ((5.2, 8.3, 1.7), (0.0, 0.0, 0.55), 70),
    '02_side': ((13.5, 0.0, 1.0), (0, 0.0, 0.62), 85),
    '03_rear34': ((5.0, -7.6, 2.1), (0.0, 0.0, 0.58), 66),
    '04_front': ((0.0, 10.5, 0.95), (0, 0, 0.62), 85),
    '05_rear': ((0.0, -10.5, 1.0), (0, 0, 0.62), 85),
    '06_top34': ((4.6, 5.8, 6.6), (0, 0, 0.4), 60),
    '07_wheel_close': ((2.45, 2.45, 0.60), (0.85, 1.31, 0.36), 60),
    '08_headlamp_close': ((1.35, 3.45, 1.05), (0.55, 1.95, 0.52), 62),
    '09_tail_close': ((1.7, -4.2, 1.45), (0.25, -1.85, 0.75), 52),
    '10_cockpit': (tuple(EYE), tuple(EYE + Vector((0.0, 1.0, -0.12))), ('fov', 75)),
    '11_interior_side': ((-0.56, -0.30, 1.05), (0.30, 0.46, 0.66), ('fov', 82)),
    '15_chase': ((0.0, -5.5, 1.6), (0.0, 0.0, 0.85), ('fov', 65)),
    '16_engine': ((0.55, -3.3, 2.15), (0.0, -1.25, 0.95), 62),
    '17_side_intake': ((3.6, 1.3, 1.05), (0.8, -0.75, 0.62), 60),
    '12_low_front_gravel': ((2.6, 5.6, 0.42), (0.0, 0.6, 0.58), 50),
    '18_low_rear_gravel': ((-3.0, -5.4, 0.75), (0.0, -0.4, 0.66), 50),
    '13_zebra': ((5.2, 8.3, 1.7), (0.0, 0.0, 0.55), 70),
    '14_clay': ((5.0, -7.6, 2.1), (0.0, 0.0, 0.58), 66),
}


def gravel_ground():
    g = bpy.data.objects.get('_ground')
    if g:
        bpy.data.objects.remove(g)
    bpy.ops.mesh.primitive_plane_add(size=160, location=(0, 0, 0))
    g = bpy.context.active_object; g.name = '_ground'
    m = bpy.data.materials.new('_gravel'); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (0.30, 0.30, 0.30); mp.inputs['Rotation'].default_value[2] = 0.35
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    def tex(fn, cs):
        n = nt.nodes.new('ShaderNodeTexImage')
        n.image = bpy.data.images.load(rend.CACHE + '/' + fn); n.image.colorspace_settings.name = cs
        nt.links.new(mp.outputs['Vector'], n.inputs['Vector'])
        return n
    d = tex('gravel_road_diff_2k.jpg', 'sRGB'); nr = tex('gravel_road_nor_gl_2k.jpg', 'Non-Color'); rg = tex('gravel_road_rough_2k.jpg', 'Non-Color')
    nt.links.new(d.outputs['Color'], b.inputs['Base Color']); nt.links.new(rg.outputs['Color'], b.inputs['Roughness'])
    nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = 1.4
    nt.links.new(nr.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    g.data.materials.append(m)


def main():
    views = [a for a in A if not a.startswith('--')] or list(SET)
    rend.setup_cycles(SAMPLES, int(1920 * SCALE), int(1080 * SCALE))
    os.makedirs(OUTDIR, exist_ok=True)
    lookdev(SCHEME)
    rend.ground(color=(0.30, 0.30, 0.31, 1), rough=0.5)
    cur = None
    special = [v for v in views if v in ('13_zebra', '14_clay')]
    normal = [v for v in views if v not in special]
    for v in normal + special:
        env = None
        if v.startswith('cam:'):                       # cam:name:x,y,z:x,y,z:lens[:studio|gravel]  a free close-up
            q = v.split(':'); f3 = lambda t: tuple(float(c) for c in t.split(','))
            v = q[1]; SET[v] = (f3(q[2]), f3(q[3]), float(q[4])); env = q[5] if len(q) > 5 else None
        loc, tgt, lens = SET[v]
        if isinstance(lens, tuple):
            cam = rend.camera(loc, tgt, 50, v, fov_h=lens[1])
        else:
            cam = rend.camera(loc, tgt, lens, v)
        want = 'gravel' if v in ('12_low_front_gravel', '10_cockpit', '11_interior_side', '15_chase', '18_low_rear_gravel') else ('zebra' if v == '13_zebra' else ('clay' if v == '14_clay' else 'studio'))
        want = env or want
        if want != cur:
            if want == 'studio':
                rend.world_hdri('studio_small_08_2k.hdr', 1.0, 1.2)
            elif want == 'gravel':
                rend.world_hdri('qwantani_dusk_2_2k.hdr', 1.6, 2.4)
                gravel_ground()
            elif want == 'zebra':
                rend.world_zebra()
                zm = bpy.data.materials.new('_zebra'); zm.use_nodes = True
                zb = zm.node_tree.nodes['Principled BSDF']
                zb.inputs['Base Color'].default_value = (0.01, 0.01, 0.01, 1); zb.inputs['Roughness'].default_value = 0.03
                zb.inputs['Metallic'].default_value = 1.0
                gm = bpy.data.materials.get('glass')
                override_all(lambda m: zm)
                g = bpy.data.objects.get('_ground')
                if g:
                    g.hide_render = True
            elif want == 'clay':
                rend.world_hdri('studio_small_08_2k.hdr', 1.0, 1.2)
                cm = bpy.data.materials.new('_clay'); cm.use_nodes = True
                cb = cm.node_tree.nodes['Principled BSDF']
                cb.inputs['Base Color'].default_value = (0.55, 0.53, 0.50, 1); cb.inputs['Roughness'].default_value = 0.6
                override_all(lambda m: cm)
                g = bpy.data.objects.get('_ground')
                if g:
                    g.hide_render = False
            cur = want
        hide = v in ('10_cockpit', '11_interior_side')
        for n in ('crew_driver', 'crew_codriver'):
            if n in OBJ:
                OBJ[n].hide_render = hide
        if 'hands' in OBJ:
            OBJ['hands'].hide_render = not hide
        rend.render(cam, os.path.join(OUTDIR, v + '.png'))
        print('rendered', v)


if __name__ == '__main__':
    main()
