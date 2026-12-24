# quick GLB query without numpy: what geometry lies inside a box (Blender axes)
import sys, json, struct, array
def load(path):
    d = open(path, 'rb').read()
    n = struct.unpack_from('<I', d, 12)[0]
    js = json.loads(d[20:20 + n]); bin0 = 20 + n + 8
    return js, d, bin0
def acc(js, d, bin0, i):
    a = js['accessors'][i]; bv = js['bufferViews'][a['bufferView']]
    off = bin0 + bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    nc = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    code = {5126: 'f', 5123: 'H', 5125: 'I', 5121: 'B'}[a['componentType']]
    arr = array.array(code); arr.frombytes(d[off:off + a['count'] * nc * arr.itemsize])
    return arr, nc
if __name__ == '__main__':
    path = sys.argv[1]; x0, x1, y0, y1, z0, z1 = map(float, sys.argv[2:8])
    js, d, bin0 = load(path)
    mats = [m['name'] for m in js['materials']]
    for nd in js['nodes']:
        if 'mesh' not in nd: continue
        t = nd.get('translation', [0, 0, 0])
        for pr in js['meshes'][nd['mesh']]['primitives']:
            P, _ = acc(js, d, bin0, pr['attributes']['POSITION'])
            cnt = 0; bb = [9, -9, 9, -9, 9, -9]
            for i in range(0, len(P), 3):
                x = P[i] + t[0]; z = P[i + 1] + t[1]; y = -(P[i + 2] + t[2])
                if x0 <= x <= x1 and y0 <= y <= y1 and z0 <= z <= z1:
                    cnt += 1
                    bb = [min(bb[0], x), max(bb[1], x), min(bb[2], y), max(bb[3], y), min(bb[4], z), max(bb[5], z)]
            if cnt:
                print('%-16s %-14s %6d  x %.3f..%.3f  y %.3f..%.3f  z %.3f..%.3f' % (nd['name'], mats[pr['material']], cnt, *bb))
