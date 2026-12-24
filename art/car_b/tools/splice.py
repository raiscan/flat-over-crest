"""New cabin into the finished Tarn; every other node stays as it is, byte for byte, except that the driver's arms (seen from outside) reach for the new wheel.
   python3 art/car_b/tools/splice.py base.glb cabin.glb out.glb"""
import sys, os, json, struct
sys.dont_write_bytecode = True; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'cockpit'))
import splice as S
S.CABIN = ('interior', 'steering_wheel', 'hands', 'needle_rpm', 'needle_speed')
OLD_GRIP, MOVE = (.124, .118, 1.094), (.028, .118, -.118)        # Blender axes, from the middle of the seat: where the hands were, how far they go


def reach(path):
    d = open(path, 'rb').read(); n = struct.unpack_from('<I', d, 12)[0]; js = json.loads(d[20:20 + n]); o0 = 28 + n; data = bytearray(d); nd = next(x for x in js['nodes'] if x['name'] == 'crew_driver'); t = nd['translation']; moved = 0; seen = set()
    for p in js['meshes'][nd['mesh']]['primitives']:
        i = p['attributes']['POSITION']
        if i in seen: continue
        seen.add(i); a = js['accessors'][i]; pts = []; o = o0 + js['bufferViews'][a['bufferView']].get('byteOffset', 0)
        for k in range(a['count']):
            x, y, z = struct.unpack_from('<3f', data, o + 12 * k); X, Y, Z = x + t[0], -(z + t[2]), y + t[1]; side = 1 if X > t[0] else -1
            if Z < .62 or abs(X - t[0]) < .055 or Y < -.42: continue
            w = min(1, max(0, (Y + .42) / (.10 + .42))); w = w * w * (3 - 2 * w); struct.pack_into('<3f', data, o + 12 * k, x + side * MOVE[0] * w, y + MOVE[2] * w, z - MOVE[1] * w); moved += 1
        for k in range(a['count']): pts.append(struct.unpack_from('<3f', data, o + 12 * k))
        a['min'], a['max'] = [min(q[c] for q in pts) for c in range(3)], [max(q[c] for q in pts) for c in range(3)]
    head = json.dumps(js, separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4); rest = bytes(data[20 + n:])
    open(path, 'wb').write(b'glTF' + struct.pack('<II', 2, 20 + len(head) + len(rest)) + struct.pack('<I4s', len(head), b'JSON') + head + rest); print('arms:', moved, 'points moved')


if __name__ == '__main__': S.splice(*sys.argv[1:4]); reach(sys.argv[3])
