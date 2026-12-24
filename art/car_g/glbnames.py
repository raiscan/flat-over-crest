"""Blender numbers a second object of the same name (body.001). This gives the parts of an exported file their plain names back; the shapes stay untouched.   python3 glbnames.py file.glb ..."""
import json, re, struct, sys


def plain(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); rest = b[20 + n:]; c = 0
    for k in ('nodes', 'meshes'):
        for x in j.get(k, []):
            q = re.sub(r'\.\d{3}$', '', x.get('name', '')); c += q != x.get('name', ''); x['name'] = q
    if not c: return 0
    assert len({x['name'] for x in j['nodes']}) == len(j['nodes']), 'two parts would get the same name'
    t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
    open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 20 + len(t) + len(rest)) + struct.pack('<I4s', len(t), b'JSON') + t + rest); return c


if __name__ == '__main__':
    for f in sys.argv[1:]: print(f, plain(f), 'names')
