"""Tiny ray caster for judging the shape without the graphics card (one core, a few seconds a view).
blender -b -t 1 --python quick.py -- [--parts] [--zebra] [--w 640] [--pre q] view view ..."""
import bpy, sys, os, math, time, array
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
bpy.ops.wm.read_factory_settings(use_empty=True)
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.interpolate import poly_3d_calc
import numpy as np
import design as D
import body
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def opt(n, d=None):
    if n in A:
        i = A.index(n); v = A[i + 1]; del A[i:i + 2]; return v
    return d
W = int(opt('--w', 640)); PRE = opt('--pre', 'q'); H = W * 9 // 16
zebra = '--zebra' in A; full = '--parts' in A
views = [a for a in A if not a.startswith('--')] or ['side', 'front34', 'rear34', 'front', 'rear', 'top']
body.build_body()
if full:
    import parts; parts.build_all()
else:
    import parts_wheel as pw
    for t in pw.WHEELS: pw.wheel(t)
VS, NS, FS, MT = [], [], [], []
for node, ms in body.PARTS.items():
    for me in ms:
        o = len(VS); VS.extend(v.co.copy() for v in me.vertices); a = me.attributes.get('cn')
        NS.extend(Vector(d.vector).normalized() for d in a.data) if a else NS.extend(v.normal.copy() for v in me.vertices)
        names = [m.name for m in me.materials]
        for p in me.polygons:
            if names[p.material_index] in ('lamp_glass',): continue
            FS.append(tuple(o + i for i in p.vertices)); MT.append(names[p.material_index])
bvh = BVHTree.FromPolygons(VS, FS)
COL = dict(paint=(.62, .62, .63), glass=(.05, .06, .07), trim=(.05, .05, .05), tyre=(.05, .05, .05), rim=(.75, .75, .73), metal_dark=(.12, .12, .13), underbody=(.04, .04, .04), mesh=(.03, .03, .03),
           lamp_reflector=(.8, .8, .8), lamp_tail=(.5, .02, .02), lamp_brake=(.6, .02, .02), lamp_indicator=(.8, .35, .03), lamp_head=(1, 1, .9), lamp_drive=(1, 1, .9), lamp_reverse=(.8, .8, .8), caliper=(.5, .05, .04), disc=(.4, .4, .4), metal_bright=(.7, .7, .7), plate=(.9, .9, .7), mirror=(.8, .8, .8))
V = {'zb': ((2.6, -0.30, 1.15), (0.80, -0.262, 0.885), 420), 'zi': ((2.6, 0.66, 1.0), (0.84, 0.66, 0.71), 420), 'zv': ((0.45, 0.75, 1.35), (0.19, 1.54, 0.83), 60), 'zv2': ((0.55, 1.2, 1.3), (0.24, 1.54, 0.83), 110), 'zc': ((2.9, -2.7, 1.15), (0.80, -1.68, 0.74), 260), 'zn': ((2.9, 2.9, 1.15), (0.80, 1.68, 0.70), 200), 'zt': ((2.6, -1.24, 0.95), (0.86, -1.24, 0.72), 420), 'zz': ((2.3, 2.6, 1.2), (0.84, 0.82, 0.78), 330), 'zz2': ((2.3, -2.6, 1.2), (0.84, -0.82, 0.78), 330), 'zf': ((2.6, 1.24, 0.95), (0.86, 1.24, 0.72), 420), 'bl': ((-0.9, 2.2, 1.5), (-0.70, 1.62, 0.8), 80), 'bl2': ((0.9, 2.2, 1.5), (0.70, 1.62, 0.8), 80), 'ce': ((-2.2, -3.2, 1.4), (-0.6, -1.78, 0.88), 120), 'ncorner': ((2.4, 3.4, 1.35), (0.74, 1.75, 0.70), 110), 'ncorner2': ((2.8, 2.2, 0.9), (0.80, 1.65, 0.62), 90), 'tcorner': ((2.3, -3.4, 1.3), (0.76, -1.75, 0.78), 110), 'tcorner2': ((2.9, -2.4, 1.0), (0.80, -1.65, 0.66), 90), 'front34': ((4.3, 7.4, 1.55), (0, 0.05, 0.62), 72), 'rear34': ((4.5, -7.2, 1.75), (0, -0.05, 0.62), 72), 'low34': ((3.2, 5.2, 0.55), (0, 0.1, 0.66), 55),
     'side': ((16.0, 0.02, 0.95), (0, 0.02, 0.70), 125), 'front': ((0.0, 16.0, 0.95), (0, 0, 0.72), 140), 'rear': ((0.0, -16.0, 1.0), (0, 0, 0.72), 140), 'top': ((0.0001, 0, 16), (0, 0, 0), 125),
     'nose': ((1.25, 3.6, 0.95), (0.25, 1.8, 0.58), 60), 'tail': ((1.4, -3.7, 1.15), (0.2, -1.8, 0.72), 55), 'flank': ((3.2, 0.4, 1.1), (0.7, 0.1, 0.7), 40), 'arch': ((2.9, 2.6, 0.75), (0.8, 1.15, 0.45), 65),
     'archr': ((2.9, -2.6, 0.95), (0.8, -1.2, 0.5), 60), 'chase': ((0.0, -6.2, 2.1), (0, 0, 0.75), 35), 'bonnet': ((1.0, 3.9, 2.4), (0.0, 1.35, 0.8), 60), 'roof': ((1.6, -3.4, 2.3), (0.0, -1.2, 1.2), 60), 'wheel': ((2.6, 1.5, 0.5), (0.8, 1.24, 0.33), 90)}
def env(d):
    if zebra:
        return 1.0 if math.sin(math.atan2(d.z, d.x) * 46.0) > 0 else 0.0
    if d.z < 0: return 0.22 + 0.10 * d.z
    v = 0.30 + 0.35 * d.z
    a = math.atan2(d.z, abs(d.x) + 1e-6)
    if 0.95 < a < 1.35 and abs(d.y) < 0.75: v += 1.6
    if 0.10 < a < 0.24: v += 0.5
    return v
Lk = Vector((0.45, 0.35, 0.82)).normalized()
for vn in views:
    loc, tgt, lens = V[vn]; t0 = time.time()
    o = Vector(loc); f = (Vector(tgt) - o).normalized(); up = Vector((0, 0, 1)) if abs(f.z) < 0.99 else Vector((1, 0, 0))
    r = f.cross(up).normalized(); u = r.cross(f); k = 36.0 / lens / 2
    img = np.zeros((H, W, 4), np.float32); img[..., 3] = 1
    for j in range(H):
        dy = (2 * (j + .5) / H - 1) * k * H / W; b0 = f + u * dy
        for i in range(W):
            d = (b0 + r * ((2 * (i + .5) / W - 1) * k)).normalized()
            p, n, idx, dist = bvh.ray_cast(o, d)
            if p is None:
                c = (.36, .36, .37) if d.z > -0.0 or (o.z / -d.z) > 60 else None
                if c is None:
                    g = o + d * (o.z / -d.z); s = bvh.ray_cast(g + Vector((0, 0, .002)), Lk)[0]; q = 0.30 if s is None else 0.12; c = (q, q, q)
                img[j, i, :3] = c; continue
            fv = FS[idx]; w = poly_3d_calc([VS[a] for a in fv], p); m = Vector((0, 0, 0))
            for a, ww in zip(fv, w): m += NS[a] * ww
            m = m.normalized() if m.length > 1e-6 else n
            if m.dot(d) > 0: m = -m if n.dot(d) > 0 or m.dot(n) < 0 else m
            name = MT[idx]; col = COL.get(name, (.4, .4, .4)); rf = d - m * (2 * d.dot(m)); fr = 0.05 + 0.95 * (1 - max(0, -d.dot(m))) ** 5
            sh = max(0, m.dot(Lk))
            if sh > 0 and bvh.ray_cast(p + m * .003, Lk)[0] is not None: sh = 0
            dif = 0.30 + 0.28 * m.z + 0.75 * sh
            if zebra and name == 'paint': e = env(rf); img[j, i, :3] = (e, e, e); continue
            e = env(rf) * fr * (1.2 if name in ('paint', 'glass') else .5) + (0.10 * env(rf) if name == 'paint' else 0)
            img[j, i, :3] = [min(1, cc * dif + e) for cc in col]
    im = bpy.data.images.new(vn, W, H); im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(np.clip(img, 0, 1).ravel() ** np.float32(1 / 1.9)); im.filepath_raw = os.path.dirname(os.path.abspath(__file__)) + '/work/%s_%s.png' % (PRE, vn); im.file_format = 'PNG'; im.save()
    print(vn, round(time.time() - t0, 1), flush=True)
