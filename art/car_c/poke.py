# screening test (system python, no numpy): which hidden parts stick out through the skin?
# skin = paint + glass; a vertex "pokes" when it is above the skin's top map or outboard of its side map
import sys, collections
from glbq import load, acc
path = sys.argv[1] if len(sys.argv) > 1 else 'out/car.glb'
js, d, b0 = load(path)
mats = [m['name'] for m in js['materials']]
C = 0.02
top = {}; side = {}
parts = []
for nd in js['nodes']:
    if 'mesh' not in nd: continue
    t = nd.get('translation', [0, 0, 0])
    for pr in js['meshes'][nd['mesh']]['primitives']:
        P, _ = acc(js, d, b0, pr['attributes']['POSITION'])
        m = mats[pr['material']]
        pts = [(P[i] + t[0], -(P[i + 2] + t[2]), P[i + 1] + t[1]) for i in range(0, len(P), 3)]
        skin = nd['name'] in ('body', 'bonnet', 'bootlid', 'door_FL', 'door_FR', 'glass') and m in ('paint', 'glass')
        if skin:
            I, _ = acc(js, d, b0, pr['indices'])
            # sample the triangles too, so the maps have no holes
            for k in range(0, len(I), 3):
                a, b, c = pts[I[k]], pts[I[k + 1]], pts[I[k + 2]]
                for u, v in ((1, 0), (0, 1), (0, 0), (.5, .5), (.5, 0), (0, .5), (.34, .33)):
                    w = 1 - u - v
                    x = a[0] * u + b[0] * v + c[0] * w; y = a[1] * u + b[1] * v + c[1] * w; z = a[2] * u + b[2] * v + c[2] * w
                    k1 = (round(x / C), round(y / C))
                    if top.get(k1, -9) < z: top[k1] = z
                    k2 = (round(y / C), round(z / C))
                    if side.get(k2, -9) < abs(x): side[k2] = abs(x)
        else:
            parts.append((nd['name'], m, pts))
def nb(g, k, r=1):
    return max(g.get((k[0] + i, k[1] + j), -9) for i in range(-r, r + 1) for j in range(-r, r + 1))
want = sys.argv[2:] or ['interior', 'crew_driver', 'crew_codriver', 'steering_wheel', 'hands', 'body']
for name, m, pts in parts:
    if name not in want: continue
    if name == 'body' and m not in ('metal_bright', 'metal_dark', 'underbody', 'paint_x'): continue
    bad = []
    for x, y, z in pts:
        if name == 'body' and not (-1.80 < y < -0.80 and z > 0.70 and abs(x) < 0.75): continue
        tz = nb(top, (round(x / C), round(y / C))); sxm = nb(side, (round(y / C), round(z / C)))
        if z > tz + 0.004 or abs(x) > sxm + 0.004:
            bad.append((x, y, z, z - tz, abs(x) - sxm))
    if bad:
        xs = [p[0] for p in bad]; ys = [p[1] for p in bad]; zs = [p[2] for p in bad]
        print('%-14s %-13s %4d out  x %.2f..%.2f  y %.2f..%.2f  z %.2f..%.2f  worst up %.3f side %.3f' % (
            name, m, len(bad), min(xs), max(xs), min(ys), max(ys), min(zs), max(zs), max(p[3] for p in bad), max(p[4] for p in bad)))
        cl = collections.Counter((round(p[1], 1), round(p[2], 1)) for p in bad)
        print('      clusters (y,z):', sorted(cl.items(), key=lambda kv: -kv[1])[:8])
