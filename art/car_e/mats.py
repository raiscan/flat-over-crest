"""Material definitions: simple PBR values for the GLB + richer Cycles look-dev for renders."""
import bpy, os

# name: (base colour linear rgb, roughness, metallic, clearcoat, extra)
MATS = {
    'paint': ((0.84, 0.815, 0.74), 0.22, 0.0, 1.0, {}),
    'trim': ((0.012, 0.012, 0.013), 0.55, 0.0, 0.0, {}),
    'metal_bright': ((0.82, 0.82, 0.84), 0.22, 1.0, 0.0, {}),
    'metal_dark': ((0.10, 0.10, 0.11), 0.45, 1.0, 0.0, {}),
    'rim': ((0.58, 0.37, 0.13), 0.34, 0.55, 0.5, {}),
    'tyre': ((0.022, 0.022, 0.023), 0.85, 0.0, 0.0, {}),
    'disc': ((0.42, 0.40, 0.38), 0.35, 1.0, 0.0, {}),
    'caliper': ((0.50, 0.030, 0.022), 0.32, 0.0, 0.6, {}),
    'glass': ((0.60, 0.68, 0.66), 0.02, 0.0, 0.0, {'alpha': 0.28, 'transmission': 1.0}),
    'lamp_glass': ((0.95, 0.95, 0.95), 0.03, 0.0, 0.0, {'alpha': 0.18, 'transmission': 1.0}),
    'mirror': ((0.9, 0.9, 0.9), 0.02, 1.0, 0.0, {}),
    'lamp_reflector': ((0.92, 0.92, 0.92), 0.08, 1.0, 0.0, {}),
    'lamp_head': ((1.0, 0.97, 0.88), 0.2, 0.0, 0.0, {'emit': 0.0}),
    'lamp_drive': ((1.0, 0.98, 0.92), 0.2, 0.0, 0.0, {'emit': 0.0}),
    'lamp_tail': ((0.55, 0.01, 0.01), 0.25, 0.0, 0.0, {'emit': 0.0}),
    'lamp_brake': ((0.75, 0.02, 0.01), 0.25, 0.0, 0.0, {'emit': 0.0}),
    'lamp_reverse': ((0.9, 0.9, 0.9), 0.25, 0.0, 0.0, {'emit': 0.0}),
    'lamp_indicator': ((1.0, 0.42, 0.02), 0.25, 0.0, 0.0, {'emit': 0.0}),
    'interior': ((0.03, 0.03, 0.032), 0.6, 0.0, 0.0, {}),
    'dash': ((0.035, 0.035, 0.037), 0.7, 0.0, 0.0, {}),
    'fabric': ((0.03, 0.03, 0.035), 0.9, 0.0, 0.0, {}),
    'suede': ((0.02, 0.02, 0.022), 0.98, 0.0, 0.0, {}),
    'harness': ((0.42, 0.03, 0.024), 0.8, 0.0, 0.0, {}),
    'cage': ((0.040, 0.042, 0.045), 0.38, 0.0, 0.5, {}),
    'suit': ((0.02, 0.02, 0.022), 0.85, 0.0, 0.0, {}),
    'helmet': ((0.80, 0.78, 0.71), 0.25, 0.0, 0.8, {}),
    'visor': ((0.02, 0.02, 0.025), 0.05, 0.0, 0.0, {'alpha': 0.75}),
    'mesh': ((0.02, 0.02, 0.02), 0.5, 0.6, 0.0, {'alpha': 0.5}),
    'plate': ((0.9, 0.9, 0.9), 0.4, 0.0, 0.0, {}),
    'flap': ((0.02, 0.02, 0.02), 0.6, 0.0, 0.0, {}),
    'underbody': ((0.03, 0.03, 0.032), 0.75, 0.0, 0.0, {}),
}


def basic(name):
    col, rough, metal, coat, ex = MATS[name]
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*col, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = 0.04
    if 'alpha' in ex:
        b.inputs['Alpha'].default_value = ex['alpha']
        try:
            m.surface_render_method = 'BLENDED'
        except Exception:
            pass
    return m


def setup_preview_materials(paint=(0.02, 0.10, 0.42)):
    """Cycles look for quick previews (no textures)."""
    for name in MATS:
        m = basic(name)
        b = m.node_tree.nodes['Principled BSDF']
        ex = MATS[name][4]
        if name == 'paint':
            b.inputs['Base Color'].default_value = (*paint, 1)
            b.inputs['Roughness'].default_value = 0.20; b.inputs['Metallic'].default_value = 1.0
        if name in ('glass',):
            b.inputs['Alpha'].default_value = 1.0
            b.inputs['Transmission Weight'].default_value = 1.0
            b.inputs['Base Color'].default_value = (0.55, 0.66, 0.62, 1)
            b.inputs['Roughness'].default_value = 0.0
            b.inputs['IOR'].default_value = 1.5
        if name == 'lamp_glass':
            b.inputs['Alpha'].default_value = 1.0
            b.inputs['Transmission Weight'].default_value = 1.0
            b.inputs['Roughness'].default_value = 0.02
            b.inputs['IOR'].default_value = 1.45
        if name == 'visor':
            b.inputs['Alpha'].default_value = 1.0
