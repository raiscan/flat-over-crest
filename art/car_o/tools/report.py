"""python3 tools/report.py --van dripper: tris.json, car.json and check.log -> <van>/REPORT.md"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/common'); import van
O, W = van.OUT, van.WORK; NAME = dict(errand='Wade Errand', dripper='Wade Big Dripper')[van.VAN]; T = json.load(open(O + 'tris.json')); C = json.load(open(O + 'car.json')); kb = lambda p: os.path.getsize(O + p)
tex = sum(os.path.getsize(O + 'tex/' + f) for f in os.listdir(O + 'tex')); glb = ('car.glb', 'car_lod1.glb', 'car_lod2.glb', 'car_proxy.glb'); log = open(W + 'check.log').read() if os.path.exists(W + 'check.log') else ''
air = {}
for l in re.findall(r'steer +(-?\d+) up 0\.00 (\{.*\})', log):
    for n, (d, _) in eval(l[1]).items():
        k = 'suspension and floor' if n == 'underbody' else 'cabin' if n == 'interior' else 'body'; air[k] = min(air.get(k, 9), float(d))
grab = lambda p: (re.search(p, log) or [''])[0]
out = ['# %s: report' % NAME, '', 'Written by `tools/report.py` after a build.', '', '| file | triangles | size |', '| --- | --- | --- |']
for f, k in zip(glb, ('lod0_total', 'lod1_total', 'lod2_total', 'proxy')): out.append('| `%s` | %s | %.2f MB |' % (f, format(T[k], ','), kb(f) / 1e6))
out += ['| `tex/` | | %.2f MB |' % (tex / 1e6), '| all | | %.2f MB |' % ((tex + sum(kb(f) for f in glb)) / 1e6), '', '- Eye (game axes): %s' % C['eye'], '- Tail pipe: %s' % C['exhaust'], '- Head lamps: %s; driving lamps: %s' % (C['lamps']['head'], C['lamps']['drive']), '- Brake lamps: %s' % C['brake'], '- Works colours: first `%s`, second `%s`, third `%s`' % van.WORKS,
        '- Smallest air round the tyres at rest, straight and at 33 degrees: ' + ', '.join('%s %.0f mm' % (k, v * 1000) for k, v in sorted(air.items())), '- ' + grab(r'nodes \d+ materials \d+'), '- Painted body: ' + grab(r"paint \[.*\]"), '', '## Triangles per part (full model)', '', ', '.join('%s %s' % (k, format(v, ',')) for k, v in T['lod0'].items()), '']
open(van.ROOT + '/' + van.VAN + '/REPORT.md', 'w').write('\n'.join(out) + '\n'); print('\n'.join(out[:24]))
