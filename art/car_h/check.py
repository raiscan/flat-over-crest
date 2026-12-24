"""Checks a built car without Blender: python3 check.py [dir]   (needs numpy, run through check.sh)"""
import sys, json, struct, math, os
import numpy as np
D = sys.argv[1].rstrip('/') + '/'; YW = float(sys.argv[2]) if len(sys.argv) > 2 else 1.26; XW = float(sys.argv[3]) if len(sys.argv) > 3 else 0.77; R, HW = 0.325, 0.105
WANT = 'body bonnet bootlid door_FL door_FR bumper_F bumper_R wing mirror_L mirror_R glass lamps lamps_glass interior steering_wheel hands needle_rpm needle_speed wheel_FL wheel_FR wheel_RL wheel_RR caliper_FL caliper_FR caliper_RL caliper_RR wiper_L wiper_R flap_FL flap_FR flap_RL flap_RR crew_driver crew_codriver underbody'.split()
def load(p):
    b = open(p, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); bin_ = b[28 + n:]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; dt = {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}[a['componentType']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        return np.frombuffer(bin_, dt, a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(a['count'], c)
    return j, acc
bad = 0
for f in ('car.glb', 'car_lod1.glb', 'car_lod2.glb', 'car_proxy.glb'):
    j, acc = load(D + f); names = [n['name'] for n in j['nodes'] if 'mesh' in n]; tris = sum(j['accessors'][p['indices']]['count'] // 3 for m in j['meshes'] for p in m['primitives']); mats = sorted({m['name'] for m in j.get('materials', [])})
    if f != 'car_proxy.glb':
        miss = [w for w in WANT if w not in names]; extra = [n for n in names if n not in WANT]
        nan = [n['name'] for n in j['nodes'] if 'mesh' in n for p in j['meshes'][n['mesh']]['primitives'] if not np.isfinite(acc(p['attributes']['POSITION'])).all() or 'COLOR_0' not in p['attributes'] or 'TEXCOORD_0' not in p['attributes']]
        flat = sum(int((np.abs(np.linalg.norm(acc(p['attributes']['NORMAL']), axis=1) - 1) > .05).sum()) for m in j['meshes'] for p in m['primitives'])
        print(f, '%.2f MB' % (os.path.getsize(D + f) / 1e6), 'tris', tris, 'materials', len(mats), 'missing', miss, 'extra', extra, 'no colour/uv/finite', sorted(set(nan)), 'bad normals', flat); bad += len(miss) + len(set(nan))
        if f == 'car.glb': print('  ', ' '.join(mats))
    else: print(f, 'tris', tris)
j, acc = load(D + 'car.glb'); lo, hi = np.full(3, 9.), np.full(3, -9.); P = {}
for n in j['nodes']:
    if 'mesh' not in n: continue
    t = np.array(n.get('translation', (0, 0, 0))); q = n.get('rotation', (0, 0, 0, 1)); x, y, z, w = q; M = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    P[n['name']] = [(j['materials'][p['material']]['name'], acc(p['attributes']['POSITION']) @ M.T + t, acc(p['indices']).ravel()) for p in j['meshes'][n['mesh']]['primitives']]
shell = np.concatenate([v for k in ('body', 'bonnet', 'bootlid', 'door_FL', 'door_FR', 'bumper_F', 'bumper_R') for m, v, i in P[k] if m == 'paint'])
print('body: width %.3f, length %.3f (z %.3f..%.3f), top %.3f, lowest %.3f' % (np.ptp(shell[:, 0]), np.ptp(shell[:, 2]), shell[:, 2].min(), shell[:, 2].max(), shell[:, 1].max(), shell[:, 1].min()))
ty = np.concatenate([v for m, v, i in P['wheel_FR'] if m == 'tyre']); c = np.array([XW, R, -YW]); r = np.hypot(ty[:, 1] - c[1], ty[:, 2] - c[2]); print('tyre radius %.4f, width %.3f' % (r.max(), np.ptp(ty[:, 0])))
def air(parts, front, deg, up=0.0):
    c = np.array([XW, R + up, -YW if front else YW]); a = math.radians(deg); out = (9, None, None)
    for k in parts:
        for m, v, idx in P[k]:
            t = v[idx].reshape(-1, 3, 3); q = np.concatenate([t.reshape(-1, 3), t.mean(1), (t[:, 0] + t[:, 1]) / 2, (t[:, 1] + t[:, 2]) / 2, (t[:, 2] + t[:, 0]) / 2]) - c; q = q[np.abs(q).max(1) < .6]
            if not len(q): continue
            x = q[:, 0] * math.cos(a) - q[:, 2] * math.sin(a); z = q[:, 0] * math.sin(a) + q[:, 2] * math.cos(a); d = np.hypot(np.maximum(np.hypot(q[:, 1], z) - R, 0), np.maximum(np.abs(x) - HW, 0)); i = int(d.argmin())
            if d[i] < out[0]: out = (float(d[i]), k + '/' + m, tuple(round(float(s), 2) for s in q[i] + c))
    return out
for what, parts in (('skin', ('body', 'bonnet', 'bumper_F', 'bumper_R', 'door_FR')), ('flap', ('flap_FR', 'flap_RR')), ('underneath', ('underbody',)), ('cabin', ('interior',))):
    print('air', what, '| front', *('%+d: %.3f %s %s;' % (g, *air(parts, True, g)) for g in (-33, 0, 33)), '| rear %.3f %s %s' % air(parts, False, 0))
sys.exit(bad > 0)
