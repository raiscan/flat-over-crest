"""out/tris.json, out/car.json and work/check.log -> REPORT.md"""
import json, os, re
H = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'; T = json.load(open(H + 'out/tris.json')); C = json.load(open(H + 'out/car.json')); kb = lambda p: os.path.getsize(H + 'out/' + p)
tex = sum(os.path.getsize(H + 'out/tex/' + f) for f in os.listdir(H + 'out/tex')); glb = ('car.glb', 'car_lod1.glb', 'car_lod2.glb', 'car_proxy.glb'); log = open(H + 'work/check.log').read() if os.path.exists(H + 'work/check.log') else ''
air, w = {}, ''
for l in log.splitlines():
    m = re.search(r'(wheel_\w\w) radius', l); w = m[1] if m else w; m = re.search(r'steer +(-?\d+) up (\d\.\d+) (\{.*\})', l)
    if m:
        for n, (d, _) in eval(m[3]).items(): k = ('front' if 'F' in w[6:] else 'rear') + (' at rest' if float(m[2]) == 0 else ' pushed up 6 cm'); air[k] = min(air.get(k, 9), float(d))
grab = lambda p: (re.search(p, log) or [''])[0]; lod = lambda k: '%s of them the horse, %s the rope' % (format(T[k]['horse'], ','), format(sum(v for n, v in T[k].items() if n.startswith('rope_')), ','))
out = ['# Lambkin The Bull: report', '', 'Written by `tools/report.py` after a build.', '', '| file | triangles | size | |', '| --- | --- | --- | --- |']
for f, k in zip(glb, ('lod0', 'lod1', 'lod2', 'proxy')): out.append('| `%s` | %s | %.2f MB | %s |' % (f, format(T[k + '_total' if k != 'proxy' else k], ','), kb(f) / 1e6, lod(k) if k != 'proxy' else 'without horse and rope'))
out += ['| `tex/` | | %.2f MB | |' % (tex / 1e6), '| all | | %.2f MB | |' % ((tex + sum(kb(f) for f in glb)) / 1e6), '', '- Check (`tools/check.sh`): %s' % (grab(r'RESULT .*') or 'not run'), '- Eye (game axes): %s' % C['eye'], '- Exhaust mouths: %s' % C['exhaust'], '- Head lamps: %s; driving lamps: %s' % (C['lamps']['head'], C['lamps']['drive']), '- Brake lamps: %s' % C['brake'],
        '- Hook: %s; horse at rest: %s; its ring, from its own origin: %s; rope: %d pieces of %.2f m' % (C['hook'], C['horse'], C['ring'], C['rope']['pieces'], C['rope']['length']), '- Smallest air round the tyres, straight and at 33 degrees (only below 90 mm): ' + ', '.join('%s %.0f mm' % (k, v * 1000) for k, v in sorted(air.items())), '- Works colours: `#1d1b1e`, `#b8321f`, `#f0a21e`', '- Nodes %d, materials with pictures: %s' % (len(T['lod0']), grab(r'with pictures \d+')[14:]), '- Driver: %s; %s' % (grab(r'view: free \d+ %'), grab(r'the road straight ahead is \d+ % free')), '', '## Triangles per part (full model)', '', ', '.join('%s %s' % (k, format(v, ',')) for k, v in T['lod0'].items()), '']
open(H + 'REPORT.md', 'w').write('\n'.join(out) + '\n'); print('\n'.join(out[:22]))
