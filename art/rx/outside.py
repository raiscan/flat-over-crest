"""Does anything of the cabin or of the wheel housings come out through the paint? python3 art/rx/outside.py car_u: reads the finished out/car.glb and says what lies outside the skin, by material and place"""
import json, os, struct, sys
import numpy as np
H = os.path.dirname(os.path.abspath(__file__)); C = os.path.join(H, '..', sys.argv[1]); sys.path.insert(0, C); import design as D
if D.CAB is D.F: sys.exit('%s is open: nothing to come out of' % sys.argv[1])
d = open(C + '/out/car.glb', 'rb').read(); n = struct.unpack_from('<I', d, 12)[0]; J = json.loads(d[20:20 + n]); raw = d[20 + n + 8:]; TY = {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}
def get(i, k): a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; return np.frombuffer(raw, TY[a['componentType']], a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k)
for node in J['nodes']:
    if node['name'].split('.')[0] not in ('interior', 'steering_wheel', 'crew_driver', 'underbody') or 'mesh' not in node: continue
    x, y, z, w = node.get('rotation', (0, 0, 0, 1)); R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    for p in J['meshes'][node['mesh']]['primitives']:
        P = get(p['attributes']['POSITION'], 3).astype(float) @ R.T + node.get('translation', (0, 0, 0)); T = get(p['indices'], 1).reshape(-1, 3); P = np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1); m = J['materials'][p['material']]['name']
        if node['name'].startswith('underbody') and m != 'underbody': continue
        S = np.concatenate([P[T].mean(1), *[(P[T[:, a]] * .6 + P[T[:, b]] * .4) for a, b in ((0, 1), (1, 2), (2, 0))]]); f = D.CAB(np.abs(S[:, 0]), S[:, 1], S[:, 2]) if node['name'].startswith('interior') else getattr(D, 'whole', D.F)(np.abs(S[:, 0]), S[:, 1], S[:, 2]); k = f > (.001 if m != 'underbody' else .0025); g = D.GLASS(np.abs(S[:, 0]), S[:, 1], S[:, 2]); k &= g > 0
        if k.any(): q = S[k].round(1); u, c = np.unique(q, axis=0, return_counts=True); o = np.argsort(-c)[:8]; print('%-14s %-12s %5d of %d outside, up to %.0f mm; most at' % (node['name'], m, k.sum(), len(S), 1000 * f[k].max()), *[tuple(float(v) for v in u[i]) for i in o])
print('checked', sys.argv[1])
