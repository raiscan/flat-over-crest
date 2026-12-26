"""Plain material settings for the glTF files; the pictures and exact values come from out/tex/materials.json (textures.py)."""
import bpy, json, os
TAB = json.load(open(os.path.join(os.environ.get('FOC_CAR') or os.path.dirname(os.path.abspath(__file__)), 'out', 'tex', 'materials.json')))
MATS = tuple(k for k in TAB if k != 'needles')


def basic(name):
    t = TAB[name]; m = bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes.get('Principled BSDF'); b.inputs['Base Color'].default_value = (*t['base'], 1); b.inputs['Roughness'].default_value = t['roughness']; b.inputs['Metallic'].default_value = t['metallic']; b.inputs['Coat Weight'].default_value = t['clearcoat']
    if 'opacity' in t: b.inputs['Alpha'].default_value = t['opacity']
    return m
