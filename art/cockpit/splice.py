"""Put a new cabin into a finished car without touching its outside.
   python3 art/cockpit/splice.py base.glb cabin.glb out.glb
Every node comes from base.glb byte for byte, except the cabin nodes below, which come from cabin.glb.
(A rebuild of a body is never bit-identical: the mesh library walks sets in memory order.)"""
import sys, json, struct
CABIN = ('interior', 'steering_wheel', 'hands', 'needle_rpm', 'needle_speed', 'wiper_L', 'crew_driver', 'crew_codriver')
KEEP_WIPER = '--keep-wiper' in sys.argv
if KEEP_WIPER: CABIN = tuple(n for n in CABIN if n != 'wiper_L')


def load(p):
    d = open(p, 'rb').read(); assert d[:4] == b'glTF'; n = struct.unpack_from('<I', d, 12)[0]; return json.loads(d[20:20 + n]), d[28 + n:]


def splice(base, cabin, out):
    A, B = load(base), load(cabin); short = lambda n: n.split('.')[0]; pick = {}
    order = [short(nd['name']) for nd in A[0]['nodes'] if 'mesh' in nd] + [short(nd['name']) for nd in B[0]['nodes'] if 'mesh' in nd]
    for src in (A, B):
        for nd in src[0]['nodes']:
            if 'mesh' in nd and (short(nd['name']) in CABIN) == (src is B): pick[short(nd['name'])] = (src, nd)
    js = {'asset': A[0]['asset'], 'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'meshes': [], 'materials': [], 'accessors': [], 'bufferViews': []}; blob = bytearray(); mats = {}; seen = set()
    def material(src, i):
        m = src[0]['materials'][i]; k = m['name']
        if k not in mats: mats[k] = len(js['materials']); js['materials'].append(m)
        return mats[k]
    def accessor(src, i):
        a = dict(src[0]['accessors'][i]); v = dict(src[0]['bufferViews'][a['bufferView']]); assert 'byteStride' not in v and not a.get('byteOffset')
        while len(blob) % 4: blob.append(0)
        o = v.get('byteOffset', 0); raw = src[1][o:o + v['byteLength']]; v.update(buffer=0, byteOffset=len(blob)); blob.extend(raw); a['bufferView'] = len(js['bufferViews']); js['bufferViews'].append(v); js['accessors'].append(a); return len(js['accessors']) - 1
    for name in order:
        if name in seen or name not in pick: continue
        seen.add(name); src, nd = pick[name]; mesh = src[0]['meshes'][nd['mesh']]; prims = []
        for p in mesh['primitives']:
            q = {k: v for k, v in p.items() if k not in ('attributes', 'indices', 'material')}; q['attributes'] = {k: accessor(src, v) for k, v in p['attributes'].items()}; q['indices'] = accessor(src, p['indices']); q['material'] = material(src, p['material']); prims.append(q)
        nd = dict(nd); nd['name'] = name; nd['mesh'] = len(js['meshes']); js['meshes'].append({'name': name, 'primitives': prims}); js['scenes'][0]['nodes'].append(len(js['nodes'])); js['nodes'].append(nd)
    while len(blob) % 4: blob.append(0)
    js['buffers'] = [{'byteLength': len(blob)}]; head = json.dumps(js, separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4)
    data = b'glTF' + struct.pack('<II', 2, 28 + len(head) + len(blob)) + struct.pack('<I4s', len(head), b'JSON') + head + struct.pack('<I4s', len(blob), b'BIN\0') + bytes(blob); open(out, 'wb').write(data)
    tri = {n['name']: sum(js['accessors'][p['indices']]['count'] // 3 for p in js['meshes'][n['mesh']]['primitives']) for n in js['nodes']}
    print(out, '%.2f MB' % (len(data) / 1e6), 'triangles', sum(tri.values()), {k: tri[k] for k in CABIN if k in tri}); missing = set(order) - seen; assert not missing, missing


if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if not x.startswith('--')]; splice(*a)
