"""Checks the delivered files against the brief: <python with numpy> audit.py [folder]"""
import json, struct, sys, os, numpy as np
R = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else 'out'
os.chdir(os.path.dirname(os.path.abspath(__file__)))
CT = {5120:'i1',5121:'u1',5122:'i2',5123:'u2',5125:'u4',5126:'f4'}; NC = dict(SCALAR=1,VEC2=2,VEC3=3,VEC4=4)
def load(p):
    d = open(p,'rb').read(); n = struct.unpack('<I', d[12:16])[0]; return json.loads(d[20:20+n]), d[20+n+8:]
def acc(J, B, i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; o = v.get('byteOffset',0)+a.get('byteOffset',0); t = np.dtype('<'+CT[a['componentType']]); c = NC[a['type']]; st = v.get('byteStride') or t.itemsize*c
    raw = np.frombuffer(B, 'u1', count=st*(a['count']-1)+t.itemsize*c, offset=o); return np.ascontiguousarray(np.lib.stride_tricks.as_strided(raw, (a['count'], t.itemsize*c), (st, 1))).view(t).reshape(a['count'], c)
ref = {n['name'] for n in load('../../assets/car/vesper/car.glb')[0]['nodes']}; ok = True
def say(good, text):
    global ok; ok &= bool(good); print('ok  ' if good else 'BAD ', text)
M = json.load(open(R + '/tex/materials.json')); LIM = {'car.glb': 260000, 'car_lod1.glb': 70000, 'car_lod2.glb': 14000, 'car_proxy.glb': 600}
for f, lim in LIM.items():
    J, B = load(R + '/' + f); tris = 0; bad = []; used = set(); lo = np.full(3, 9e9); hi = -lo
    for nd in J['nodes']:
        if 'mesh' not in nd: continue
        t = np.array(nd.get('translation', (0, 0, 0)))
        for pr in J['meshes'][nd['mesh']]['primitives']:
            I = acc(J, B, pr['indices']).reshape(-1, 3); tris += len(I); A = pr['attributes']; P = acc(J, B, A['POSITION']).astype(float)
            if f == 'car_proxy.glb': continue
            m = J['materials'][pr['material']]['name']; used.add(m); N = acc(J, B, A['NORMAL']); U = acc(J, B, A['TEXCOORD_0']) if 'TEXCOORD_0' in A else None
            if not np.isfinite(P).all() or not np.isfinite(N).all(): bad.append((nd['name'], m, 'not a number'))
            L = np.linalg.norm(N, axis=1)
            if (abs(L - 1) > .02).any(): bad.append((nd['name'], m, 'normals', int((abs(L - 1) > .02).sum())))
            if 'COLOR_0' not in A: bad.append((nd['name'], m, 'no vertex colours'))
            if m == 'paint' and (U.min() < -1e-4 or U.max() > 1.0001): bad.append((nd['name'], m, 'uv outside', float(U.min()), float(U.max())))
            if 'rotation' not in nd and not nd['name'].startswith(('steering', 'needle', 'hands')): lo = np.minimum(lo, (P + t).min(0)); hi = np.maximum(hi, (P + t).max(0))
    say(tris <= lim, '%s %d triangles (limit %d), %.2f MB' % (f, tris, lim, os.path.getsize(R + '/' + f) / 1e6))
    if f == 'car_proxy.glb': continue
    names = {n['name'] for n in J['nodes']}
    say(lo[1] > -.02 and hi[1] < 1.85 and hi[0] - lo[0] < 2.1, 'nothing sticks out')
    print('     materials', len(used), ' size x %.3f y %.3f z %.3f' % tuple(hi - lo), ' lowest %.3f highest %.3f front %.3f back %.3f' % (lo[1], hi[1], lo[2], hi[2]))
    say(len(used) <= 40 and used <= set(M), 'materials known: %s' % sorted(used - set(M))); say(not bad, 'data %s' % bad[:6])
    if f == 'car.glb': print('     not in the Vesper:', sorted(names - ref), ' missing:', sorted(ref - names)); say(not (ref - names), 'nodes')
tex = [k for k, v in M.items() if isinstance(v, dict) and v.get('textures') and k != 'paint']; say(len(tex) <= 8, 'materials with pictures besides the paint: %d %s' % (len(tex), tex))
S = sum(os.path.getsize(os.path.join(d, x)) for d, _, fs in os.walk(R) for x in fs if 'renders' not in d and x.endswith(('.glb', '.json', '.webp', '.png', '.jpg')) and x not in ('shape.jpg', 'tris.json'))
say(S <= 16e6, 'everything together %.2f MB (limit 16)' % (S / 1e6)); print('ALL GOOD' if ok else 'SOMETHING IS WRONG'); sys.exit(0 if ok else 1)
