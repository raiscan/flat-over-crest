"""Pictures of the motorbikes in clay, by Blender's path tracer.
blender -b -t 6 --python look.py -- <folder for the pictures> name [name ...] [--views side,left,front34,rear34] [--w 1600] [--rider] [--pillion] [--scale 420] [--colour]
side is exact: seen square from the right through a lens without perspective, nose to the right. --scale: so many pixels a metre and nothing behind, for the line-up; --rider: with somebody in the saddle; --colour: painted instead of clay; <name>-<view>.png"""
import bpy, sys, os, math, time, json
import numpy as np
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__)); A = sys.argv[sys.argv.index('--') + 1:]
def opt(n, d): return d if n not in A else (A.pop(A.index(n) + 1), A.remove(n))[0]
def flag(n): return n in A and (A.remove(n) or True)
W, VIEWS, SCALE, N = int(opt('--w', '1600')), opt('--views', 'side,front34').split(','), float(opt('--scale', '0')), int(opt('--samples', '40')); PILLION, RIDER, COLOUR = flag('--pillion'), flag('--rider'), flag('--colour'); RIDER = RIDER or PILLION; OUT, NAMES = A[0], A[1:]
CLAY = (.40, .385, .36)
# colour, how much it is metal, roughness
MAT = dict(paint=(CLAY, 0, .30), paint2=((.17, .165, .16), 0, .32), accent=((.62, .13, .02), 0, .35), alu=((.62, .62, .61), .85, .36), polish=((.80, .80, .79), 1, .16), chrome=((.86, .86, .86), 1, .07), metal=((.34, .34, .345), .9, .38), metal_dark=((.10, .10, .105), .8, .42), frame=((.045, .045, .048), 0, .35), black=((.016, .016, .017), 0, .42), rubber=((.022, .022, .022), 0, .75), tyre=((.026, .026, .026), 0, .82), seat=((.045, .032, .026), 0, .50), leather=((.22, .095, .04), 0, .50), chain=((.40, .33, .20), .9, .40), gold=((.75, .52, .18), 1, .28), brass=((.78, .56, .22), 1, .22), copper=((.80, .40, .24), 1, .22), disc=((.42, .42, .43), 1, .30), white=((.80, .80, .79), 0, .45), red=((.55, .03, .02), 0, .35), amber=((.85, .30, .02), 0, .15), taillamp=((.48, .015, .012), 0, .12), eye=((.72, .77, .82), 0, .05), lampbed=((.75, .75, .75), .9, .15), glass=((.012, .014, .018), 0, .05), screen=((.10, .115, .125), 0, .04), dark=((.008, .008, .008), 0, .9), mirror=((.75, .77, .80), 1, .04), wood=((.36, .20, .09), 0, .5), card=((.42, .29, .17), 0, .7), suit=((.24, .28, .33), 0, .8), helmet=((.78, .78, .78), 0, .2), boots=((.05, .05, .05), 0, .6), gloves=((.05, .05, .05), 0, .7), burnt=((.30, .22, .17), .9, .32), steel=((.50, .49, .47), .95, .28), titan=((.48, .45, .46), .95, .30), seat_a=((.62, .10, .05), 0, .85), seat_b=((.80, .77, .70), 0, .85), gum=((.50, .44, .35), 0, .8), glow=((1, .25, .03), 0, .5), soot=((.03, .03, .032), .2, .6), eggwhite=((.86, .85, .80), 0, .22), yolk=((.95, .48, .02), 0, .10), sausage=((.27, .080, .022), 0, .22), bean=((.72, .22, .03), 0, .20), bacon_a=((.50, .085, .055), 0, .30), bacon_b=((.78, .52, .38), 0, .32), toast=((.66, .40, .15), 0, .85), crust=((.30, .13, .035), 0, .8), pudding=((.060, .030, .026), 0, .55), mushroom=((.52, .38, .25), 0, .55), enamel=((.82, .83, .83), 0, .16), hose=((.45, .46, .47), .2, .5), sock_a=((.80, .10, .08), 0, .9), sock_b=((.86, .85, .80), 0, .9), tweed=((.115, .098, .066), 0, .95), check=((.30, .26, .17), 0, .95), tilt=((.46, .41, .30), 0, .85), tile=((.74, .76, .74), 0, .25), carrot=((.80, .28, .03), 0, .5), turnip=((.42, .10, .30), 0, .4), tomato=((.62, .05, .02), 0, .25), potato=((.36, .24, .11), 0, .8), husk=((.15, .27, .045), 0, .55), cheese=((.80, .52, .10), 0, .4), cloth=((.42, .10, .08), 0, .9), pipeblack=((.03, .03, .03), .3, .45))
PAINT = {k: v['colours'] for k, v in json.load(open(HERE + '/machines.json')).items()} if COLOUR else {}
lin = lambda h: tuple((c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)))
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; made = {}


def mat(name, bike):
    own = PAINT.get(bike, {}).get(name); key = name + ('@' + bike if own else '')
    if key not in made:
        m = made[key] = bpy.data.materials.new(key); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; c, k, r = MAT.get(name, MAT['paint']); c = lin(own) if own else c; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = k; b.inputs['Roughness'].default_value = r
        if name == 'screen': b.inputs['Transmission Weight'].default_value = .85; b.inputs['Base Color'].default_value = (.75, .80, .84, 1); b.inputs['IOR'].default_value = 1.05
        if name == 'glow': b.inputs['Emission Color'].default_value = (1, .22, .02, 1); b.inputs['Emission Strength'].default_value = 3
        if name == 'eye': b.inputs['Transmission Weight'].default_value = .92; b.inputs['Base Color'].default_value = (.93, .95, .97, 1); b.inputs['IOR'].default_value = 1.12
        if name in ('paint', 'paint2', 'accent') and COLOUR: b.inputs['Coat Weight'].default_value = .6; b.inputs['Coat Roughness'].default_value = .06
    return made[key]


def load(name):
    Z = np.load(HERE + '/work/%s.npz' % name); lo, hi = np.full(3, 9e9), np.full(3, -9e9); obs = []
    for k in sorted({k[:-2] for k in Z.files}):
        node, m = k.rsplit('.', 1)[0].split('/')
        if node == 'rider' and not RIDER or node == 'pillion' and not PILLION: continue
        P, T, Nn = Z[k + '.P'], Z[k + '.T'], Z[k + '.N']; me = bpy.data.meshes.new(k); me.vertices.add(len(P)); me.vertices.foreach_set('co', P.ravel()); me.loops.add(T.size); me.loops.foreach_set('vertex_index', T.ravel()); me.polygons.add(len(T)); me.polygons.foreach_set('loop_start', np.arange(0, T.size, 3)); me.update(calc_edges=True); me.validate(); me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); me.materials.append(mat(m, name.split('_')[0]))
        if len(Nn) and len(me.vertices) == len(Nn): me.normals_split_custom_set_from_vertices(Nn.tolist())
        else: me.set_sharp_from_angle(angle=math.radians(38))
        o = bpy.data.objects.new(k, me); S.collection.objects.link(o); obs.append(o)
        lo, hi = np.minimum(lo, P.min(0)), np.maximum(hi, P.max(0))
    return obs, lo, hi


def plain(c, rough=.9): m = bpy.data.materials.new('g'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rough; return m
def light(size, sy, power): l = bpy.data.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y, l.energy = size, sy, power; o = bpy.data.objects.new('l', l); S.collection.objects.link(o); return o
def look(o, at, to): o.location = at; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (Vector(at) - Vector(to)).to_track_quat('Z', 'Y')


S.world = bpy.data.worlds.new('w'); S.world.use_nodes = True; bg = S.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (.80, .84, .90, 1); bg.inputs[1].default_value = .62
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(cam); S.camera = cam; cam.data.clip_end = 200
S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = N; S.cycles.use_denoising = True; S.cycles.max_bounces = 5; S.render.threads_mode = 'FIXED'; S.render.threads = 6; S.render.use_persistent_data = True; S.view_settings.view_transform = 'Standard'; S.render.image_settings.file_format = 'PNG'
ground = plain((.42, .42, .425)); q = [(-a, 0) for a in (-60, 0, 2.2)] + [(-2.2 - 2.6 * math.sin(a), 2.6 - 2.6 * math.cos(a)) for a in [math.pi / 2 * i / 16 for i in range(1, 17)]] + [(-4.8, 60)]; me = bpy.data.meshes.new('floor'); me.from_pydata([(x, y, z) for y, z in q for x in (-90, 90)], [], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(q) - 1)]); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); floor = bpy.data.objects.new('floor', me); S.collection.objects.link(floor); me.materials.append(plain((.50, .505, .51)))      # a floor that bends up into a wall behind the bike
bpy.ops.mesh.primitive_cube_add(size=1); bench = bpy.context.object; bench.data.materials.append(ground)      # for the exact side view: a table seen from its edge
bpy.ops.mesh.primitive_plane_add(size=1); wall = bpy.context.object; wall.data.materials.append(plain((.62, .63, .64), 1)); key, rim, fill = light(1, 1, 1), light(1, 1, 1), light(1, 1, 1)
for name in NAMES:
    obs, lo, hi = load(name); mid = (lo + hi) / 2; long, high = hi[1] - lo[1], hi[2]; big = max(long, high * 1.35) / 2.2
    for v in VIEWS:
        t = time.time(); flat = v in ('side', 'left', 'front', 'back', 'top'); s = -1 if v == 'left' else 1; floor.hide_render, bench.hide_render, wall.hide_render = flat and v != 'top', not flat or v == 'top', not flat or v == 'top' or bool(SCALE); S.render.film_transparent = bool(SCALE)
        if flat:
            w = (long if v in ('side', 'left', 'top') else hi[0] - lo[0]) + .26 * big; px = SCALE or W / w; h = high + .20 * big if v != 'top' else hi[0] - lo[0] + .2; S.render.resolution_x = int(round(w * px)); S.render.resolution_y = int(round(h * px)); c = Vector((mid[0] if v in ('front', 'back') else 0, mid[1], h / 2 - .09 * big if v != 'top' else 0)); d = Vector({'side': (1, 0, 0), 'left': (-1, 0, 0), 'front': (0, 1, 0), 'back': (0, -1, 0), 'top': (.0001, 0, 1)}[v]); cam.data.type = 'ORTHO'; cam.data.ortho_scale = max(w, h); look(cam, c + d * 30, c)
            bench.scale = (3.2 * big, long + 9 * big, .3) if v in ('side', 'left') else (9 * big, long + 1.2, .3); bench.location = (0, mid[1], -.15); wall.scale = (60, 60, 1); look(wall, c - d * (9 * big), c); right = Vector((0, s, 0)) if v in ('side', 'left') else Vector((-d.y, 0, 0)); up = Vector((0, 0, 1))
            if SCALE: open(os.path.join(OUT, '%s-%s.json' % (name, v)), 'w').write(json.dumps(dict(ground=S.render.resolution_y - .09 * big * px, px=px, long=float(long), high=float(high))))
        else:
            side = -1 if v.endswith('L') else 1; q = v.rstrip('L'); az, el, f = dict(front34=(36, 9, 1), rear34=(142, 13, 1), low34=(28, 3, 1), engine=(82, 6, .42), nose=(24, 8, .55), tail=(150, 12, .55), high=(50, 32, 1))[q]; a, e = math.radians(az), math.radians(el); d = Vector((side * math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e))); S.render.resolution_x, S.render.resolution_y = W, W * 11 // 16; cam.data.type = 'PERSP'; cam.data.lens = 90
            c = Vector((0, mid[1] + (.0 if f == 1 else {'engine': .05, 'nose': .33 * long, 'tail': -.33 * long}[q]), high * (.47 if f == 1 else .42))); span = f * (abs(math.sin(a)) * long + abs(math.cos(a)) * (hi[0] - lo[0]) + .30 * big); span = max(span, f * (high + .22 * big) * 16 / 11); look(cam, c + d * (span * 90 / 36 + .35 * long), c); floor.scale = (big,) * 3; floor.rotation_euler = (0, 0, math.atan2(-d.x, d.y)); up = Vector((0, 0, 1)); right = up.cross(d).normalized()
        for o, p, sx, sy, e in ((key, d * 2.2 - right * 2.0 + up * 3.0, 2.6, 1.6, 190), (rim, -d * 2.4 + right * 1.6 + up * 2.6, 2.4, 1.0, 130), (fill, d * 2.6 + right * 3.0 + up * .9, 2.2, 1.8, 42)): o.data.size, o.data.size_y, o.data.energy = sx * big, sy * big, e * big ** 2; look(o, c + p * big, c)
        S.render.filepath = os.path.join(os.path.abspath(OUT), '%s-%s%s.png' % (name, v, ('-pillion' if PILLION else '-rider' if RIDER else '') + ('-colour' if COLOUR else ''))); bpy.ops.render.render(write_still=True); print(name, v, round(time.time() - t, 1), flush=True)
    for o in obs: bpy.data.objects.remove(o)
