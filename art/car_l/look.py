"""Small one-thread ray caster to judge shape, paint and cabin without the graphics card. It mixes the paint exactly as the game's shader does.
blender -b -t 1 --python look.py -- [--glb out/car.glb | --only node,node] [--zebra | --clay] [--w 800] [--pre name] [--paint a,b,c] [--number 7] [--hide crew] view ...
views: names below, or eye/look/left/right/dash for the seat; --atlas writes the painted atlas instead"""
import bpy, sys, os, math, time, zlib, struct, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
bpy.ops.wm.read_factory_settings(use_empty=True)
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def opt(n, d=None):
    if n in A:
        i = A.index(n); v = A[i + 1]; del A[i:i + 2]; return v
    return d
def flag(n):
    if n in A: A.remove(n); return True
    return False
W = int(opt('--w', 800)); PRE = opt('--pre', 'l'); GLB = opt('--glb'); PAINT = opt('--paint', '#1d1b1e,#b8321f,#f0a21e').split(','); NUMBER = int(opt('--number', 7)); HIDE = opt('--hide', ''); HT = opt('--h'); ONLY = opt('--only', '')
TEXD = opt('--tex', HERE + '/out/tex/'); ZEB, CLAY, ATLAS, NOTEX = flag('--zebra'), flag('--clay'), flag('--atlas'), flag('--notex')
H = int(HT) if HT else W * 9 // 16
f32 = np.float32


def png(path, im):
    im = np.asarray(np.clip(im, 0, 1) * 255 + .5, np.uint8); h, w, _ = im.shape; raw = np.concatenate([np.zeros((h, 1), np.uint8), im.reshape(h, -1)], 1).tobytes()
    ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw, 5)) + ch(b'IEND', b''))


def srgb(c): c = np.clip(c, 0, 1); return np.where(c <= .0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4, dtype=np.float32) - .055)
LUT = np.array([(v / 255 / 12.92 if v <= 10 else ((v / 255 + .055) / 1.055) ** 2.4) for v in range(256)], f32)
def lin(h): n = int(h.strip('#'), 16); return LUT[[n >> 16 & 255, n >> 8 & 255, n & 255]]


RAW = HERE + '/work/raw/'
def load(name):                                                             # row 0 = bottom, as v runs; mapped, not loaded
    f = [q for q in os.listdir(RAW) if q.startswith(name + '.')] if os.path.isdir(RAW) else []
    if not f: return None
    w, h = map(int, f[0].rsplit('.', 1)[1].split('x')); return np.memmap(RAW + f[0], np.uint8, 'r', shape=(h, w, 4))


def tap(t, uv, wrap=True):
    h, w = t.shape[:2]; x = uv[:, 0] * w - .5; y = uv[:, 1] * h - .5; x0 = np.floor(x).astype(np.int64); y0 = np.floor(y).astype(np.int64); fx = (x - x0)[:, None].astype(f32); fy = (y - y0)[:, None].astype(f32)
    ix = (lambda q: q % w) if wrap else (lambda q: np.clip(q, 0, w - 1)); iy = (lambda q: q % h) if wrap else (lambda q: np.clip(q, 0, h - 1)); G = lambda i, j: t[iy(j), ix(i)].astype(f32) / 255
    return (G(x0, y0) * (1 - fx) + G(x0 + 1, y0) * fx) * (1 - fy) + (G(x0, y0 + 1) * (1 - fx) + G(x0 + 1, y0 + 1) * fx) * fy


def tapl(t, uv):                                                            # sRGB picture -> linear, alpha as it is
    c = tap(t, uv); s = np.clip(c[:, :3], 0, 1); return np.concatenate([np.where(s <= .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4), c[:, 3:4]], 1).astype(f32)


class Paint:
    """the shader car:paint of src/gfx/carmodel.ts, point by point"""
    def __init__(s):
        s.mask = load('livery_mask.png'); s.dec = load('livery_decals.webp'); s.dig = load('digits.png'); s.nrm = load('paint_nrm.jpg'); s.col = [lin(c) for c in PAINT]; s.places = json.load(open(TEXD + 'number.json')) if os.path.exists(TEXD + 'number.json') else []
        s.lod4 = load('lod4')
    def at(s, uv):
        W3 = np.array([.2126, .7152, .0722], f32); c = np.tile(s.col[0], (len(uv), 1))
        if s.mask is not None: m = tap(s.mask, uv)[:, :3]; q = m.sum(1, keepdims=True); c = np.where(q > .02, (m @ np.stack(s.col)) / np.maximum(q, 1e-6), c)
        if s.dec is not None:
            d = tapl(s.dec, uv); base = np.sqrt(c @ W3); ink = np.sqrt(d[:, :3] @ W3); near = np.where((d[:, 3] > .02) & (np.abs(ink - base) < .24))[0]; s.flipped = 0
            if len(near):
                solid = np.zeros(len(near), f32); other = np.zeros(len(near), f32); u = uv[near]
                for i in range(24):
                    a = i * 2.399963; way = np.array([math.cos(a), math.sin(a)])
                    if i < 12: solid = np.maximum(solid, tap(s.lod4, u + way * .0034)[:, 3])
                    q = tapl(s.dec, u + way * (.0006 + .0001 * i)); other += (q[:, 3] > .6) & (np.abs(np.sqrt(q[:, :3] @ W3) - ink[near]) > .14)
                k = near[(solid < .95) & (other < 2)]; s.flipped = len(k); d[k, :3] = np.where(base[k, None] > .52, np.array([.015, .016, .018], f32), np.array([.82, .81, .78], f32))
            c = c * (1 - d[:, 3:4]) + d[:, :3] * d[:, 3:4]
        if s.dig is not None:
            for p in s.places:
                q = uv - np.array([p['u'], p['v']]); a = p['angle']; k, l = math.cos(a), math.sin(a); q = np.stack([k * q[:, 0] + l * q[:, 1], -l * q[:, 0] + k * q[:, 1]], 1) / np.array([p['width'], p['height']]) + .5; two = NUMBER >= 10; x = q[:, 0] * 2 if two else q[:, 0] * 2 - .5
                ok = (q > 0).all(1) & (q < 1).all(1) & (x >= 0) & (x < (2 if two else 1)); g = np.where(x < 1, NUMBER // 10, NUMBER % 10) if two else np.full(len(x), NUMBER); a = np.where(ok, tap(s.dig, np.stack([(g + x % 1) / 10, q[:, 1]], 1))[:, 3], 0)[:, None]; c = c * (1 - a) + np.array(p['color'], f32) * a
        return c.astype(f32)


if ATLAS:
    P = Paint(); n = int(opt('--size', 2048)); out = np.empty((n, n, 3), f32); g = (np.arange(n) + .5) / n; tot = 0
    for j in range(0, n, 64): u, v = np.meshgrid(g, g[j:j + 64]); out[j:j + 64] = P.at(np.stack([u.ravel(), v.ravel()], 1)).reshape(-1, n, 3); tot += P.flipped
    print('texels whose ink the game would turn over: %.3f %%' % (100 * tot / n / n)); png(HERE + '/work/%s_atlas.png' % PRE, srgb(out[::-1])); sys.exit()

t0 = time.time(); SEAT = any(v in ('eye', 'left', 'right', 'dash', 'down', 'up') for v in A)
import hashlib
KEY = hashlib.md5(b''.join(open(HERE + '/' + n, 'rb').read() for n in sorted(os.listdir(HERE)) if n.endswith('.py') and n[:-3] in ('design', 'body', 'builder', 'layout', 'chassis', 'wheels', 'engine', 'sheet', 'cabin', 'crew', 'horse', 'assembly')) + repr((GLB, ONLY, SEAT, HIDE, os.path.getmtime(os.path.join(HERE, GLB)) if GLB else 0)).encode()).hexdigest()[:12]
CACHE = HERE + '/work/cache/'; os.makedirs(CACHE, exist_ok=True); CF = CACHE + KEY + '.npz'
if os.path.exists(CF): Z = np.load(CF); V, NR, UV, CO, MI = (Z[k] for k in ('V', 'NR', 'UV', 'CO', 'MI')); names = [str(n) for n in Z['names']]
else:
    if GLB:
        bpy.ops.import_scene.gltf(filepath=os.path.join(HERE, GLB)); OBS = [o for o in bpy.data.objects if o.type == 'MESH']
    else:
        import assembly; objs = assembly.make(('horse',) if ONLY and all(k in ('horse', 'rope') for k in ONLY.split(',')) else assembly.MODULES); OBS = [o for o in objs.values() if not ONLY or any(o.name.startswith(k) for k in ONLY.split(','))]
    V, NR, UV, CO, MI, names = [], [], [], [], [], []
    for o in OBS:
        nm = o.name.split('.')[0]
        if any(h and nm.startswith(h) for h in HIDE.split(',')) or SEAT and nm == 'crew_driver' : continue
        if not SEAT and nm == 'hands': continue
        me = o.data; me.calc_loop_triangles(); n = len(me.loop_triangles); M = np.array(o.matrix_world, f32)
        if not n: continue
        co = np.empty(len(me.vertices) * 3, f32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]; lv = np.empty(n * 3, np.int32); me.loop_triangles.foreach_get('vertices', lv); ll = np.empty(n * 3, np.int32); me.loop_triangles.foreach_get('loops', ll); mi = np.empty(n, np.int32); me.loop_triangles.foreach_get('material_index', mi)
        cn = np.empty(len(me.loops) * 3, f32); me.corner_normals.foreach_get('vector', cn); cn = cn.reshape(-1, 3) @ np.linalg.inv(M[:3, :3]); V.append(co[lv].reshape(-1, 3, 3)); NR.append(cn[ll].reshape(-1, 3, 3))
        u = me.uv_layers.active; uv = np.zeros(len(me.loops) * 2, f32)
        if u: u.uv.foreach_get('vector', uv)
        UV.append(uv.reshape(-1, 2)[ll].reshape(-1, 3, 2)); ca = me.color_attributes.active_color; c = np.ones(len(me.loops) * 4, f32)
        if ca and ca.domain == 'CORNER': ca.data.foreach_get('color', c)
        CO.append(c.reshape(-1, 4)[ll].reshape(-1, 3, 4)[:, :, 0]); mp = []
        for m in me.materials:
            k = m.name.split('.')[0]
            if k not in names: names.append(k)
            mp.append(names.index(k))
        MI.append(np.array(mp, np.int32)[mi])
    V = np.concatenate(V); NR = np.concatenate(NR); UV = np.concatenate(UV); CO = np.concatenate(CO); MI = np.concatenate(MI)
    for f in sorted((CACHE + n for n in os.listdir(CACHE)), key=os.path.getmtime)[:-5]: os.remove(f)
    np.savez(CF, V=V, NR=NR, UV=UV, CO=CO, MI=MI, names=np.array(names))
print('triangles', len(V), 'loaded', round(time.time() - t0, 1), flush=True)
clear = np.isin(MI, [i for i, n in enumerate(names) if n in ('glass', 'lamp_glass', 'visor')])
def tree(sel): q = V[sel]; return BVHTree.FromPolygons([tuple(p) for p in q.reshape(-1, 3).tolist()], [(3 * i, 3 * i + 1, 3 * i + 2) for i in range(len(q))], all_triangles=True), np.where(sel)[0]
solid, sid = tree(~clear); pane, pid = tree(clear) if clear.any() else (None, None)
TAB = json.load(open(TEXD + 'materials.json')) if os.path.exists(TEXD + 'materials.json') else {}
BASE = dict(paint=(.62, .62, .63), trim=(.03, .03, .03), tyre=(.03, .03, .03), rim=(.62, .63, .64), metal_dark=(.10, .10, .11), underbody=(.03, .03, .03), mesh=(.03, .03, .03), lamp_reflector=(.8, .8, .8), lamp_tail=(.4, .015, .015), lamp_brake=(.5, .015, .015), lamp_indicator=(.75, .28, .02), lamp_head=(1, 1, .9), lamp_drive=(1, 1, .9), lamp_reverse=(.6, .6, .6), caliper=(.12, .12, .12), disc=(.4, .4, .4), metal_bright=(.7, .7, .7), plate=(.9, .9, .85), mirror=(.8, .8, .8), lplate=(.9, .9, .9), interior=(.2, .17, .15), horse=(.55, .54, .52), suit=(.62, .60, .56), helmet=(.75, .73, .68), dash=(.8, .78, .7), visor=(.3, .3, .3), horn=(.75, .68, .52))
PT = None if NOTEX or CLAY or ZEB else Paint(); TX = {}
if not (NOTEX or CLAY or ZEB):
    for n in names:
        t = TAB.get(n, {}).get('textures', {}).get('color')
        if t and n != 'paint': q = load(t); TX[n] = q
SEATEYE = (0, -.62, 1.77)
if os.path.exists(HERE + '/out/car.json'): e = json.load(open(HERE + '/out/car.json'))['eye']; SEATEYE = (e[0], -e[2], e[1] + .05)
def ahead(yaw, pitch): return tuple(np.array(SEATEYE) + np.array([math.sin(math.radians(yaw)), math.cos(math.radians(yaw)), math.tan(math.radians(pitch))]))
C = (0, .05, 1.0)
VIEWS = {'side': ((16, .035, 1.0), (0, .0, 1.0), 118), 'sidel': ((-16, .035, 1.0), (0, .0, 1.0), 118), 'front': ((0, 16, 1.2), (0, 0, 1.06), 135), 'rear': ((0, -16, 1.2), (0, 0, 1.06), 135), 'top': ((.0001, .03, 16), (0, .03, 0), 130),
         'front34': ((-3.9, 6.9, 1.9), (0, .06, .98), 60), 'front34r': ((3.9, 6.9, 1.9), (0, .06, .98), 60), 'rear34': ((4.1, -6.7, 2.2), (0, -.1, .98), 60), 'rear34l': ((-4.1, -6.7, 2.2), (0, -.1, .98), 60), 'garage': ((-3.6, 3.95, 1.5), (.05, 0, .92), 34), 'low34': ((-2.9, 4.7, .5), (0, .1, .98), 44), 'chase': ((0, -5.6, 2.3), (0, 0, 1.0), 32),
         'train': ((5.5, -6.2, 2.3), (0, -1.6, .75), 40), 'trains': ((14, -1.2, 1.0), (0, -1.2, .95), 80),
         'nose': ((-1.5, 3.7, 1.35), (-.04, 1.40, 1.02), 58), 'face': ((0, 4.6, 1.10), (0, 1.4, 1.02), 72), 'corner': ((-2.2, 3.0, 1.0), (-.62, 1.1, .62), 62), 'tail': ((1.3, -3.9, 1.7), (.05, -1.4, 1.15), 48), 'tailc': ((0, -4.6, 1.5), (0, -1.4, 1.1), 58), 'wheel': ((-2.4, 1.9, .62), (-.70, 1.05, .42), 68), 'wheelr': ((-3.0, -1.7, .85), (-.70, -1.05, .70), 58), 'wheelrr': ((3.0, -1.7, .85), (.70, -1.05, .70), 58),
         'engine': ((-2.3, 1.7, 1.45), (-.10, .72, .98), 56), 'enginer': ((2.3, 1.7, 1.45), (.10, .72, .98), 56), 'engtop': ((-.9, 2.3, 2.4), (0, .75, 1.2), 58), 'flank': ((3.6, .3, 1.35), (.4, -.1, 1.0), 42), 'flankl': ((-3.6, .3, 1.35), (-.4, -.1, 1.0), 42), 'stacks': ((-1.9, 2.1, 2.15), (0, .42, 1.6), 52), 'mirror': ((1.7, -1.3, 1.75), (.50, .10, 1.50), 90), 'under': ((-2.4, 3.6, .15), (0, .4, .5), 40), 'crew': ((-1.7, 1.8, 2.0), (-.32, -.60, 1.45), 50), 'crewl': ((-2.8, -.3, 1.7), (-.35, -.62, 1.35), 55), 'crewr': ((2.3, 1.1, 1.9), (0, -.6, 1.40), 52),
         'horse': ((-1.75, -1.85, 1.0), (0, -3.62, .54), 48), 'horses': ((4.2, -3.66, .65), (0, -3.66, .54), 88), 'horseb': ((1.5, -5.6, 1.1), (0, -3.70, .50), 58), 'horsef': ((.35, -1.3, .80), (0, -3.60, .60), 66), 'horseh': ((-.75, -2.35, .98), (0, -3.38, .80), 72), 'rope': ((1.6, -1.6, 1.0), (0, -2.55, .42), 42),
         'eye': (SEATEYE, ahead(0, -3), None), 'left': (SEATEYE, ahead(-42, -14), None), 'right': (SEATEYE, ahead(38, -14), None), 'dash': (SEATEYE, ahead(0, -30), 40), 'down': (SEATEYE, ahead(0, -48), None), 'up': (SEATEYE, ahead(0, 12), None)}
Lk = np.array([-.42, .46, .80]) if not SEAT else np.array([.55, .30, .72]); Lk = Lk / np.linalg.norm(Lk)


def env(d):
    z = d[:, 2]; a = np.abs(d[:, 0]); y = d[:, 1]
    if ZEB: return np.repeat((np.sin(np.arctan2(z, d[:, 0]) * 40) > 0).astype(f32)[:, None], 3, 1)
    sky = np.array([.42, .52, .68], f32) * (.55 + .55 * np.clip(z, 0, 1))[:, None] + np.array([.55, .52, .47], f32) * np.exp(-np.clip(z, 0, 1) * 7)[:, None]; g = np.array([.20, .185, .165], f32) * (1 + .3 * z)[:, None]
    e = np.where((z > 0)[:, None], sky, g); s = np.clip(d @ Lk, 0, 1); return e + (np.clip((s - .985) / .015, 0, 1) * 7)[:, None] * np.array([1, .93, .82], f32)


def shoot(tr, ids, O, D_):
    n = len(D_); hit = np.full(n, -1, np.int64); dist = np.full(n, 1e9, f32); rc = tr.ray_cast; one = O.ndim == 1; o0 = Vector(O.tolist()) if one else None
    Dl = D_.tolist(); Ol = None if one else O.tolist()
    for i in range(n):
        q = rc(o0 if one else Ol[i], Dl[i])
        if q[2] is not None: hit[i] = q[2]; dist[i] = q[3]
    k = hit >= 0; hit[k] = ids[hit[k]]; return hit, dist


def bump(pic, s, uv, tr, e1, e2, n):
    tn = tap(pic, uv[s])[:, :2] * 2 - 1; j = np.where(s)[0]; tt = tr[j]; du1 = UV[tt, 1] - UV[tt, 0]; du2 = UV[tt, 2] - UV[tt, 0]; det = du1[:, 0] * du2[:, 1] - du1[:, 1] * du2[:, 0]; ok = np.abs(det) > 1e-14; r_ = 1 / np.where(ok, det, 1); T1 = (e1[j] * du2[:, 1:2] - e2[j] * du1[:, 1:2]) * r_[:, None]; B1 = (e2[j] * du1[:, 0:1] - e1[j] * du2[:, 0:1]) * r_[:, None]
    T1 /= np.maximum(np.linalg.norm(T1, axis=1, keepdims=True), 1e-9); B1 /= np.maximum(np.linalg.norm(B1, axis=1, keepdims=True), 1e-9); nn = n[j] + (T1 * tn[:, 0:1] + B1 * tn[:, 1:2]) * .8 * ok[:, None]; n[j] = nn / np.linalg.norm(nn, axis=1, keepdims=True)


def shade(O, D_, first=True):
    h, t = shoot(solid, sid, O, D_); out = env(D_).astype(f32) * (.9 if first else 1); dn = D_[:, 2] < -.002; oz = O[2] if O.ndim == 1 else O[:, 2]; tg = np.where(dn, -oz / np.where(dn, D_[:, 2], -1), 1e9); gr = (h < 0) & (tg < 80)
    P = O + D_ * np.where(h >= 0, t, tg)[:, None]
    if gr.any():
        idx = np.where(gr)[0]; p = P[idx]; s, _ = shoot(solid, sid, p + [0, 0, .002], np.tile(Lk, (len(p), 1))); a = np.zeros(len(p), f32)
        ao = np.where((np.abs(p[:, 0]) < 1.2) & (np.abs(p[:, 1]) < 2.2), .55 + .45 * np.clip(np.maximum(np.abs(p[:, 0]) - .70, np.abs(p[:, 1]) - 1.3) / .45, 0, 1), 1); out[idx] = np.array([.21, .195, .175], f32) * (.55 * ao + 1.9 * Lk[2] * .55 * (s < 0))[:, None]
    k = np.where(h >= 0)[0]
    if not len(k): return out, t
    tr = h[k]; p = P[k]; a, b, c = V[tr, 0], V[tr, 1], V[tr, 2]; e1, e2, q = b - a, c - a, p - a; d00 = (e1 * e1).sum(1); d01 = (e1 * e2).sum(1); d11 = (e2 * e2).sum(1); d20 = (q * e1).sum(1); d21 = (q * e2).sum(1); dn_ = np.maximum(d00 * d11 - d01 * d01, 1e-20); v = np.clip((d11 * d20 - d01 * d21) / dn_, 0, 1); w = np.clip((d00 * d21 - d01 * d20) / dn_, 0, 1); B = np.stack([1 - v - w, v, w], 1).astype(f32)
    ng = np.cross(e1, e2); ng /= np.maximum(np.linalg.norm(ng, axis=1, keepdims=True), 1e-20); n = (NR[tr] * B[:, :, None]).sum(1); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); uv = (UV[tr] * B[:, :, None]).sum(1); ao = (CO[tr] * B).sum(1); d = D_[k]; back = (ng * d).sum(1) > 0; n = np.where(back[:, None], -n, n); ngf = np.where(back[:, None], -ng, ng); bad = (n * d).sum(1) > 0; n = np.where(bad[:, None], ngf, n)
    m = MI[tr]; alb = np.zeros((len(k), 3), f32); rough = np.full(len(k), .6, f32); metal = np.zeros(len(k), f32); coat = np.zeros(len(k), f32)
    for i, nm in enumerate(names):
        s = m == i
        if not s.any(): continue
        T_ = TAB.get(nm, {}); alb[s] = (.42, .42, .43) if CLAY and nm not in ('trim', 'tyre', 'underbody') else T_.get('base', BASE.get(nm, (.3, .3, .3))); rough[s] = T_.get('roughness', .6); metal[s] = 1.0 if nm.startswith('metal_') or nm in ('disc', 'mirror', 'lamp_reflector') else 0.0
        if CLAY: metal[s] = 0
        if nm in TX and TX[nm] is not None: q = tapl(TX[nm], uv[s]); alb[s] = q[:, :3]
        if nm == 'suit' and PT is not None and load('suit_nrm.jpg') is not None: bump(load('suit_nrm.jpg'), s, uv, tr, e1, e2, n)
        if nm == 'paint':
            coat[s] = 1.0
            if PT and PT.mask is not None:
                alb[s] = PT.at(uv[s]); rough[s] = .42
                if PT.nrm is not None:
                    bump(PT.nrm, s, uv, tr, e1, e2, n)
            alb[np.where(s)[0][back[s]]] = (.04, .042, .045)
            if back.any(): coat[np.where(s)[0][back[s]]] = 0
        if nm in ('rim',): coat[s] = .5
    if CLAY: coat[:] = .5
    if ZEB: coat[:] = 0; metal[:] = (np.isin(m, [i for i, x in enumerate(names) if x == 'paint'])).astype(f32); alb[:] = np.where(metal[:, None] > 0, .9, .05); rough[:] = .02
    sh, _ = shoot(solid, sid, p + ngf * .0012 + 0, np.tile(Lk, (len(k), 1))); nl = np.clip(n @ Lk, 0, 1) * (sh < 0)
    if SEAT and pane is not None: nl = nl * .8
    amb = (.42 + .38 * n[:, 2:3]) * np.array([.92, 1.0, 1.12], f32) + (.5 - .5 * n[:, 2:3]) * np.array([.16, .145, .12], f32)
    if SEAT: amb = amb * .62 + .10
    ao = np.clip(ao, .05, 1) ** 1.0; dif = alb * (amb * ao[:, None] * .85 + nl[:, None] * np.array([1.9, 1.76, 1.55], f32)) * (1 - metal[:, None] * .75)
    r = d - n * (2 * (d * n).sum(1, keepdims=True)); cs = np.clip(-(d * n).sum(1), 0, 1); fr = .04 + .96 * (1 - cs) ** 5; e = env(r); occ = ao[:, None]
    blur = np.clip(rough, 0, 1)[:, None]; soft = np.array([.42, .46, .50], f32) * (.5 + .5 * np.clip(r[:, 2:3], -1, 1)) + .08; eb = e * (1 - blur) ** 2 + soft * (1 - (1 - blur) ** 2)
    col = dif + (e * fr[:, None] * coat[:, None] + eb * (np.where(metal[:, None] > 0, alb, fr[:, None] * .35 * (1 - blur * .7)))) * (.25 + .75 * occ); em = np.isin(m, [i for i, x in enumerate(names) if x in ('lamp_head', 'lamp_drive')]); col[em] = col[em] * .5 + .45
    if ZEB: col = np.where(metal[:, None] > 0, e, .04)
    if first and not ZEB:                                                    # one bounce for polished things
        j = np.where((np.isin(m, [i for i, x in enumerate(names) if x in ('mirror', 'lamp_reflector')])))[0]
        if len(j): c2, _ = shade(p[j] + n[j] * .002, r[j], False); col[j] = c2 * .85
    out[k] = col; return out, t


for vn in (A or ['side', 'front34', 'rear34', 'front', 'rear', 'top']):
    loc, tgt, lens = VIEWS[vn]; t0 = time.time(); o = np.array(loc, float); f = np.array(tgt, float) - o; f /= np.linalg.norm(f); up = np.array([0, 0, 1.]) if abs(f[2]) < .99 else np.array([1., 0, 0]); r = np.cross(f, up); r /= np.linalg.norm(r); u = np.cross(r, f); k = 18 / lens if lens else math.tan(math.radians(30)) * W / H
    X, Y = np.meshgrid((2 * (np.arange(W) + .5) / W - 1) * k, (1 - 2 * (np.arange(H) + .5) / H) * k * H / W); D_ = f + X.reshape(-1, 1) * r + Y.reshape(-1, 1) * u; D_ /= np.linalg.norm(D_, axis=1, keepdims=True); col = np.empty((W * H, 3), f32)
    for i in range(0, W * H, 30000):
        d = D_[i:i + 30000]; c, t = shade(o, d)
        if pane is not None and not ZEB:
            h, tp = shoot(pane, pid, o, d); g = (h >= 0) & (tp < t); j = np.where(g)[0]
            if len(j):
                tr = h[j]; n = np.cross(V[tr, 1] - V[tr, 0], V[tr, 2] - V[tr, 0]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-20); n = np.where(((n * d[j]).sum(1) > 0)[:, None], -n, n); cs = np.clip(-(n * d[j]).sum(1), 0, 1); fr = (.06 + .94 * (1 - cs) ** 5)[:, None]; e = env(d[j] - n * (2 * (d[j] * n).sum(1, keepdims=True)))
                c[j] = c[j] * np.array([.80, .86, .84], f32) * (1 - fr) + e * fr * (0.25 if SEAT else 1)
        col[i:i + 30000] = c
    ex = 1.0 if ZEB else (1.25 if SEAT else .95); im = col * ex; im = im if ZEB else im * (1 + im / 9) / (1 + im * .55) ; png(HERE + '/work/%s_%s.png' % (PRE, vn), srgb(im).reshape(H, W, 3)); print(vn, round(time.time() - t0, 1), flush=True)
