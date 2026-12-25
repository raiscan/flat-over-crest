"""out/tris.json, out/car.json and work/check.log -> REPORT.md"""
import json, os, re
H = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'; T = json.load(open(H + 'out/tris.json')); C = json.load(open(H + 'out/car.json')); kb = lambda p: os.path.getsize(H + 'out/' + p)
tex = sum(os.path.getsize(H + 'out/tex/' + f) for f in os.listdir(H + 'out/tex')); glb = ('car.glb', 'car_lod1.glb', 'car_lod2.glb', 'car_proxy.glb'); log = open(H + 'work/check.log').read() if os.path.exists(H + 'work/check.log') else ''
air = {}
for l in re.findall(r'steer +(-?\d+) up 0\.00 (\{.*\})', log):
    for n, (d, _) in eval(l[1]).items():
        k = 'suspension and floor' if n == 'underbody' else 'cabin' if n == 'interior' else 'body'; air[k] = min(air.get(k, 9), float(d))
grab = lambda p: (re.search(p, log) or [''])[0]
out = ['# Folk Bogey: report', '', 'Written by `tools/report.py` after a build.', '', '| file | triangles | size |', '| --- | --- | --- |']
for f, k in zip(glb, ('lod0_total', 'lod1_total', 'lod2_total', 'proxy')): out.append('| `%s` | %s | %.2f MB |' % (f, format(T[k], ','), kb(f) / 1e6))
out += ['| `tex/` | | %.2f MB |' % (tex / 1e6), '| all | | %.2f MB |' % ((tex + sum(kb(f) for f in glb)) / 1e6), '', '- Eye (game axes): %s' % C['eye'], '- Exhaust: %s' % C['exhaust'], '- Head lamps: %s; driving lamps: %s' % (C['lamps']['head'], C['lamps']['drive']), '- Brake lamps: %s' % C['brake'], '- Works colours: body `#2c7a3f`, lower flank, roof edge `#1f2123`, grille line, pinstripe, calipers, flaps `#d8352b`', '- Parts that come off for the plain road car, each a node of its own: `wing`, `lamp_pod`, `roof_vent`, `pins`, `guard`, `flap_*`, `cage`, `crew_*`, `lplate_*`',
        '- Smallest air round the tyres at rest, straight and at 33 degrees: ' + ', '.join('%s %.0f mm' % (k, v * 1000) for k, v in sorted(air.items())), '- ' + grab(r'nodes \d+ materials \d+'), '- Painted body: ' + grab(r"paint \[.*\]"), '', '## Triangles per part (full model)', '', ', '.join('%s %s' % (k, format(v, ',')) for k, v in T['lod0'].items()), '']
open(H + 'REPORT.md', 'w').write('\n'.join(out) + '\n'); print('\n'.join(out[:24]))
