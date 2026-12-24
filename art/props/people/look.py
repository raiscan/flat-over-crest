"""A quick picture of finished (dressed) models: blender -b --factory-startup -P look.py -- OUT crowd-wet.glb shot.png names [--face] [--turn deg] [--open 0..1, the mouth]"""
import json, math, struct, sys
import numpy as np
import bpy
a = sys.argv[sys.argv.index('--') + 1:]; out, glb, shot, names = a[0], a[1], a[2], a[3].split(',')
face = '--face' in a; turn = float(a[a.index('--turn') + 1]) if '--turn' in a else 20; mouth = float(a[a.index('--open') + 1]) if '--open' in a else 0
d = open(f'{out}/{glb}', 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; doc = json.loads(d[20:20 + n]); base = 28 + n
DT = {5126: ('<f4', 4), 5123: ('<u2', 2), 5120: ('i1', 1), 5121: ('u1', 1)}; SZ = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4)


def read(i):
    q = doc['accessors'][i]; v = doc['bufferViews'][q['bufferView']]; dt, b = DT[q['componentType']]; c = SZ[q['type']]
    r = np.frombuffer(d, dt, v['byteLength'] // b, base + v['byteOffset']); return r.reshape(-1, v.get('byteStride', c * b) // b)[:, :c]


for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
S = bpy.context.scene; img = bpy.data.images.load(f'{out}/people.png')
PAL = [(.13, .28, .43), (.29, .12, .07), (.28, .32, .22), (.49, .16, .085), (.09, .20, .18), (.48, .34, .12)]


def mat(tint):
    m = bpy.data.materials.new('m'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .7
    x = nt.nodes.new('ShaderNodeTexImage'); x.image = img; v = nt.nodes.new('ShaderNodeVertexColor'); v.layer_name = 'c'; k = nt.nodes.new('ShaderNodeVectorMath'); k.operation = 'MULTIPLY'; k2 = nt.nodes.new('ShaderNodeVectorMath'); k2.operation = 'MULTIPLY'; k2.inputs[1].default_value = tint
    g = nt.nodes.new('ShaderNodeMath'); g.operation = 'GREATER_THAN'; g.inputs[1].default_value = .44; nt.links.new(x.outputs[1], g.inputs[0]); nt.links.new(g.outputs[0], b.inputs['Alpha'])
    nt.links.new(x.outputs[0], k.inputs[0]); nt.links.new(v.outputs[0], k.inputs[1]); nt.links.new(k.outputs[0], k2.inputs[0]); nt.links.new(k2.outputs[0], b.inputs['Base Color']); return m


tall = 0
for j, name in enumerate(names):
    node = next(q for q in doc['nodes'] if q['name'] == name); p = doc['meshes'][node['mesh']]['primitives'][0]; at = p['attributes']
    P, N, U, C, I = read(at['POSITION']), read(at['NORMAL']) / 127., read(at['TEXCOORD_0']) / 65535., read(at['COLOR_0']), read(p['indices']).reshape(-1, 3)
    s = C[:, 2].astype(float) * (C[:, 1] == 0x11); down, up = np.minimum(s, 127) / 127 * .036, np.maximum(0, s - 128) / 127 * .012; P = P + np.stack([s * 0, np.where(s > 128, up, -down), np.where(s > 128, 0, down * .25)], 1) * mouth
    m = bpy.data.meshes.new(name); m.from_pydata(np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1).tolist(), [], I.tolist())
    uv = m.uv_layers.new(name='uv'); l = np.empty(len(m.loops), int); m.loops.foreach_get('vertex_index', l); uv.data.foreach_set('uv', np.stack([U[l, 0], 1 - U[l, 1]], 1).reshape(-1).astype('f4'))
    c = m.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); s = C[:, 0] / 255.; c.data.foreach_set('color', np.stack([s, s, s, s * 0 + 1], 1).reshape(-1).astype('f4'))
    kinds = C[:, 3]; seed = PAL[j % len(PAL)]
    for q, tint in enumerate(((1, 1, 1), tuple(2. * z for z in seed), (.62, .60, .55), (.5, .25, .2))):
        m.materials.append(mat(tint))
    mi = np.select([np.isin(kinds[I[:, 0]], (67, 68)), kinds[I[:, 0]] == 75, kinds[I[:, 0]] == 71], [1, 2, 3], 0); m.polygons.foreach_set('material_index', mi)
    m.polygons.foreach_set('use_smooth', np.ones(len(I), bool)); m.normals_split_custom_set_from_vertices(np.stack([N[:, 0], -N[:, 2], N[:, 1]], 1).tolist())
    for M in m.materials:
        M.use_backface_culling = True
    o = bpy.data.objects.new(name, m); S.collection.objects.link(o); o.location = ((j - (len(names) - 1) / 2) * (1.15 if not face else .55), 0, 0); o.rotation_euler = (0, 0, math.pi + math.radians(turn)); tall = max(tall, P[:, 1].max())
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .62, .7, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
s = bpy.data.lights.new('s', 'SUN'); s.energy = 3.2; s.angle = .05; so = bpy.data.objects.new('s', s); so.rotation_euler = (math.radians(52), 0, math.radians(-38)); S.collection.objects.link(so)
c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); S.collection.objects.link(co); S.camera = co; c.lens = 85
W = len(names) * (1.15 if not face else .55) + (.35 if not face else 0); H = 2.15 if not face else .62; dist = 85 / 36 * max(W, H * 16 / 9 * .56) if not face else 85 / 36 * W
co.location = (0, -dist, 1.02 if not face else 1.58); co.rotation_euler = (math.pi / 2, 0, 0)
S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = 12; S.cycles.use_denoising = False; S.cycles.max_bounces = 2; S.render.threads_mode = 'FIXED'; S.render.threads = 6
S.render.resolution_x = 1500; S.render.resolution_y = int(1500 * min(1.1, H / W)); S.view_settings.view_transform = 'Standard'; S.render.filepath = shot; bpy.ops.render.render(write_still=True)
