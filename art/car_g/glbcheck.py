"""Reads the exported files without Blender: triangles, nodes, materials, size, broken numbers, stray text.   python3 glbcheck.py [folder]"""
import json, os, struct, sys
H = os.path.dirname(os.path.abspath(__file__)); D = sys.argv[1] if len(sys.argv) > 1 else H + '/out'
LIMIT = {'car.glb': 260000, 'car_lod1.glb': 70000, 'car_lod2.glb': 14000, 'car_proxy.glb': 600}; names = None; bad = 0
for f, top in LIMIT.items():
    b = open(os.path.join(D, f), 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); acc = j['accessors']; tris = 0; lo, hi = [9e9] * 3, [-9e9] * 3
    for node in j['nodes']:
        if 'mesh' not in node: continue
        t = node.get('translation', [0, 0, 0]); turned = 'rotation' in node
        for p in j['meshes'][node['mesh']]['primitives']:
            tris += acc[p['indices']]['count'] // 3; a = acc[p['attributes']['POSITION']]
            if any(v != v or abs(v) > 5 for v in a['min'] + a['max']): bad += 1; print('  broken position in', node['name'])
            if not turned:
                for i in range(3): lo[i] = min(lo[i], a['min'][i] + t[i]); hi[i] = max(hi[i], a['max'][i] + t[i])
    ns = sorted(x['name'] for x in j['nodes']); mats = [m['name'] for m in j.get('materials', [])]
    if f != 'car_proxy.glb':
        if names is None: names = ns
        elif names != ns: bad += 1; print('  other nodes than car.glb:', set(names) ^ set(ns))
    if tris > top or len(mats) > 40: bad += 1
    print(f"{f}: {tris} triangles (limit {top}), {len(ns)} nodes, {len(mats)} materials, {len(b) / 1e6:.2f} MB, x {lo[0]:.3f}..{hi[0]:.3f}  y {lo[1]:.3f}..{hi[1]:.3f}  z {lo[2]:.3f}..{hi[2]:.3f}")
    if any(w in b for w in (b'/home/', b'/Users/', b'\\Users\\')): bad += 1; print('  a private path in the file')
tex = os.path.join(D, 'tex'); num = json.load(open(tex + '/number.json')); mat = json.load(open(tex + '/materials.json')); need = {v for m in mat.values() if isinstance(m, dict) for v in (m.get('textures') or {}).values() if isinstance(v, str)}
miss = [v for v in need if not os.path.exists(os.path.join(tex, v))]; print('textures named', len(need), 'missing', miss, '; number places', [x['name'] for x in num], '; needles', list(mat.get('needles', {}))); bad += len(miss)
total = sum(os.path.getsize(os.path.join(r, x)) for r, _, fs in os.walk(D) if 'renders' not in r for x in fs if not x.endswith(('.md', '.txt', '.blend', '.jpg')) or 'tex' in r); print(f'all together {total / 1e6:.2f} MB (limit 16)'); print('ALL RIGHT' if not bad and total < 16e6 else 'FAULTS')
sys.exit(1 if bad else 0)
