"""How large the leaf cards of each plant are and which squares of the sheet they use:  python cards.py name ..."""
import json, struct, sys
import numpy as np
CT = {5126: ('f4', 4), 5125: ('u4', 4), 5123: ('u2', 2), 5121: ('u1', 1)}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
for name in sys.argv[1:]:
    b = open(f'assets/plants/{name}.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); st = 28 + n
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t, s = CT[a['componentType']]; c = NC[a['type']]
        return np.frombuffer(b, dtype='<' + t, count=a['count'] * c, offset=st + v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
    for p in j['meshes'][0]['primitives']:
        if j['materials'][p['material']]['name'] != 'leaf': continue
        P, U, I = acc(p['attributes']['POSITION']), acc(p['attributes']['TEXCOORD_0']), acc(p['indices']).reshape(-1, 3).astype(int); par = np.arange(len(P))
        def f(x):
            while par[x] != x: par[x] = par[par[x]]; x = par[x]
            return x
        for t in I: a = f(t[0]); par[f(t[1])] = a; par[f(t[2])] = a
        r = np.array([f(i) for i in range(len(P))]); w, h, cells = [], [], {}
        for q in np.unique(r):
            k = np.where(r == q)[0]; u, x = U[k], P[k]; lo, hi = u.min(0), u.max(0); c = tuple(np.round(np.r_[lo, hi], 2).tolist()); cells[c] = cells.get(c, 0) + 1
            s = np.linalg.lstsq(np.c_[u, np.ones(len(u))], x, rcond=None)[0]; w.append(np.linalg.norm(s[0]) * (hi[0] - lo[0])); h.append(np.linalg.norm(s[1]) * (hi[1] - lo[1]))
        print(f'{name:22s} cards {len(w):4d}  {np.median(w):.2f} x {np.median(h):.2f} m', dict(sorted(cells.items(), key=lambda kv: -kv[1])[:4]))
