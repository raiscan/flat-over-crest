"""Shapes in clay by Blender's own path tracer, every view through the same lens from the same distance; the light moves with the camera.
blender -b -t 3 --python clay.py -- <path>/name [--w 1600] [--views side,front,rear,top,front34,rear34] car_r            one car: work/shape.npz of its folder
                                         -- <path>/name --group [--views ...] car_r teatime vesper                       several side by side; --dark: at night with its lamps on; names without car_ are finished cars of the game (--crew: with their driver), car_t:b is another shape in the same folder, rx_clay:biscuit one of a folder that is not a car's; --far, --gap: distance of the camera and between the cars; --mid: where along the car the middle of the picture is, from the side and from above; --up: how much higher the camera and its aim are; --at -3,0/1,4: where the cars of a group stand, x or x/y; --row: in a line square to the camera of front34, so that all are equally far away"""
import bpy, sys, os, math, time
import numpy as np
from mathutils import Vector, Quaternion
HERE = os.path.dirname(os.path.abspath(__file__)); A = sys.argv[sys.argv.index('--') + 1:]
def opt(n, d): return d if n not in A else (A.pop(A.index(n) + 1), A.remove(n))[0]
W = int(opt('--w', '1600')); FAR, GAP, MID = float(opt('--far', '0')), float(opt('--gap', '2.35')), float(opt('--mid', '0')); UP, AT = float(opt('--up', '0')), opt('--at', ''); ROW, CREW = '--row' in A, '--crew' in A; A = [a for a in A if a not in ('--row', '--crew')]; VIEWS = opt('--views', 'side,front,rear,top,front34,rear34').split(','); GROUP, DARK = '--group' in A, '--dark' in A; A = [a for a in A if a not in ('--group', '--dark')]; OUT, CARS = A[0], A[1:]
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
CLAY = (.36, .356, .348); TINT = dict(glass=(.012, .014, .017), lamp=(.03, .035, .042), lamp_glass=(.035, .042, .05), eye=(.60, .64, .70), dark=(.022, .022, .023), trim=(.02, .02, .02), brush=(.012, .012, .012), tyre=(.028, .028, .028), underbody=(.01, .01, .01), metal=(.16, .16, .165), metal_dark=(.03, .03, .03), fan=(.42, .30, .10), key=(.50, .36, .10), disc=(.1, .1, .1), rim=(.42, .42, .42), taillamp=(.45, .02, .015), brakelamp=(.75, .05, .03), lampbed=(.02, .02, .02), lamp_head=(.60, .64, .70), lamp_drive=(.60, .64, .70), lamp_brake=(.45, .02, .015), gold=(.42, .30, .10), chrome=(.5, .5, .5), membrane=(.40, .52, .47), red=(.45, .04, .03), white=(.75, .75, .75), amber=(.75, .30, .02), recess=(.62, .13, .02), accent=(.62, .13, .02), mirror=(.6, .6, .62), lamp_tail=(.30, .02, .02), wing=(.30, .33, .36), mesh=(.02, .02, .02), pink=(.60, .22, .22), flap=(.02, .02, .02), horn=(.62, .55, .42), interior=(.02, .02, .02), suit=(.30, .33, .36), helmet=(.75, .75, .75), card=(.40, .27, .15), wood=(.55, .40, .22), strap=(.16, .07, .03), root=(.62, .58, .55), crown=(.30, .10, .24), leaf=(.10, .20, .05))
MAT = {}
def mat(name):
    if name not in MAT:
        m = MAT[name] = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; c = TINT.get(name, CLAY); b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = .08 if name in ('glass', 'lamp', 'lamp_glass', 'eye', 'taillamp') else .8 if name in ('tyre', 'brush', 'underbody', 'trim') else .34
        if DARK and name in ('lamp_head', 'lamp_drive', 'amber', 'eye'): b.inputs['Emission Color'].default_value = (*((1, .92, .80) if name != 'amber' else (1, .35, .02)), 1); b.inputs['Emission Strength'].default_value = 30 if name != 'amber' else 6
        if name == 'paint': g = t.nodes.new('ShaderNodeNewGeometry'); x = t.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.inputs[6].default_value = (*c, 1); x.inputs[7].default_value = (.008, .008, .008, 1); t.links.new(g.outputs['Backfacing'], x.inputs[0]); t.links.new(x.outputs[2], b.inputs['Base Color'])
    return MAT[name]


def put(name, P, T, N, mats, index, x):
    me = bpy.data.meshes.new(name); me.from_pydata((P + [*x, 0]).tolist(), [], T.tolist()); [me.materials.append(mat(m)) for m in mats]; me.polygons.foreach_set('material_index', index); me.polygons.foreach_set('use_smooth', np.ones(len(T), bool))
    if N is not None: me.normals_split_custom_set_from_vertices(N.tolist())
    ob = bpy.data.objects.new(name, me); S.collection.objects.link(ob); return ob


def car(name, x):
    if name.startswith('car_') or ':' in name:
        name, _, idea = name.partition(':'); Z = np.load(os.path.join(HERE, '..', name, 'work', (idea or 'shape') + '.npz'))
        for k in sorted({k[:-2] for k in Z.files}):
            P, T, N = (Z[k + s] for s in ('.P', '.T', '.N')); n = k.rsplit('.', 1)[0].split('/'); n = n[-1] if n[-1] in TINT or len(n) < 3 else n[1]; ob = put(k, P, T, N if len(N) else None, [n], np.zeros(len(T), int), x)
            if not len(N): ob.data.set_sharp_from_angle(angle=math.radians(38))
        return
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(HERE, '..', '..', 'assets', 'car', name, 'car.glb'))
    for o in [o for o in bpy.data.objects if o not in old]:
        if o.type != 'MESH' or o.name.split('.')[0].startswith(('lplate',) if CREW else ('crew', 'hands', 'lplate')): bpy.data.objects.remove(o); continue
        o.location.x += x[0]; o.location.y += x[1]
        for i, m in enumerate(o.data.materials): o.data.materials[i] = mat(m.name.split('.')[0])


place = [tuple(float(q) for q in (p + '/0').split('/')[:2]) for p in AT.split(',')] if AT else [((i - (len(CARS) - 1) / 2) * GAP, 0) for i in range(len(CARS))]; place = [(.8605 * x, .5095 * x) for x, _ in place] if ROW else place; [car(c, x) for c, x in zip(CARS, place)]
g = bpy.data.materials.new('ground'); g.use_nodes = True; g.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.30, .30, .305, 1); g.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .9; bpy.ops.mesh.primitive_plane_add(size=400); bpy.context.object.data.materials.append(g)
S.world = bpy.data.worlds.new('w'); S.world.use_nodes = True; S.world.node_tree.nodes['Background'].inputs[0].default_value = (.60, .66, .74, 1); S.world.node_tree.nodes['Background'].inputs[1].default_value = .012 if DARK else .72; LAMPS = []; big = (2.2 if not FAR else FAR / 11.6) if GROUP else 1.0
for size, power in ((3.0, 420), (2.4, 120)): l = bpy.data.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.size = size * big; l.size_y = big; l.energy = power * big ** 2 * (.02 if DARK else 1); o = bpy.data.objects.new('l', l); S.collection.objects.link(o); LAMPS.append(o)
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(cam); S.camera = cam; cam.data.lens = 85; cam.data.clip_end = 300
S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = 24; S.cycles.use_denoising = True; S.cycles.max_bounces = 3; S.render.threads_mode = 'FIXED'; S.render.threads = 3; S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = W, W * 9 // 16, 100; S.view_settings.view_transform = 'Standard'; S.render.image_settings.file_format = 'PNG'
SEE = dict(side=((16, 0, .95), (0, 0, .60)), front=((0, 16, .95), (0, 0, .60)), rear=((0, -16, 1.0), (0, 0, .60)), top=((0, 0, 16), (0, 0, 0)), front34=((-4.5, 7.6, 1.75), (0, .04, .52)), rear34=((4.7, -7.4, 2.0), (0, -.02, .55)), low34=((-3.4, 7.6, .75), (0, .1, .50)), tail=((1.5, -7.0, 1.9), (0, -1.3, .60)), nose=((-2.4, 7.0, 1.6), (0, 1.2, .45)))
for v in VIEWS:
    t0 = time.time(); loc, tgt = map(Vector, SEE[v]); loc, tgt = (p + Vector((0, MID if v in ('side', 'top') else 0, UP)) for p in (loc, tgt)); back = (loc - tgt).normalized(); far = FAR or 12.5 * (1 if not GROUP else 2.05 if v != 'top' else 2.5); flat = abs(back.z) > .99; q = Vector((0, 0, 1)).to_track_quat('Z', 'Y') @ Quaternion((0, 0, 1), 0 if GROUP else -math.pi / 2) if flat else back.to_track_quat('Z', 'Y')
    cam.location = tgt + back * far; cam.rotation_mode = 'QUATERNION'; cam.rotation_quaternion = q; cam.data.lens = 190 if v in ('tail', 'nose') else 85; right, up = q @ Vector((1, 0, 0)), q @ Vector((0, 1, 0)) if flat else Vector((0, 0, 1))
    for o, d in zip(LAMPS, (back * .55 - right * .75 + up * 1.05, back * .35 + right + up * .45)): d = d.normalized(); o.location = tgt + d * 6 * big; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y')
    S.render.filepath = os.path.abspath(OUT) + '_%s.png' % v; bpy.ops.render.render(write_still=True); print(v, round(time.time() - t0, 1), flush=True)
