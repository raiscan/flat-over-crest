"""Plain material settings for the glTF files; the pictures and exact values come from out/tex/materials.json (textures.py)."""
import bpy, json, os
TAB = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out', 'tex', 'materials.json')
MATS = ('paint', 'metal_bright', 'metal_dark', 'tyre', 'interior', 'dash', 'suit', 'plate', 'horse', 'trim', 'underbody', 'helmet', 'visor', 'mirror', 'lamp_glass', 'lamp_reflector', 'lamp_head', 'lamp_drive', 'lamp_tail', 'lamp_brake')


def basic(name, tab={}):
    if not tab: tab.update(json.load(open(TAB)))
    t = tab[name]; m = bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes.get('Principled BSDF'); b.inputs['Base Color'].default_value = (*t['base'], 1); b.inputs['Roughness'].default_value = t['roughness']; b.inputs['Metallic'].default_value = t['metallic']; b.inputs['Coat Weight'].default_value = t['clearcoat']
    if 'opacity' in t: b.inputs['Alpha'].default_value = t['opacity']
    return m
