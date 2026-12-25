"""out/tris.json, out/car.json and work/check.log -> REPORT.md"""
import json, os, re
H = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'; T = json.load(open(H + 'out/tris.json')); C = json.load(open(H + 'out/car.json')); kb = lambda p: os.path.getsize(H + 'out/' + p)
tex = sum(os.path.getsize(H + 'out/tex/' + f) for f in os.listdir(H + 'out/tex')); glb = ('car.glb', 'car_lod1.glb', 'car_lod2.glb', 'car_proxy.glb'); log = open(H + 'work/check.log').read() if os.path.exists(H + 'work/check.log') else ''
air, w = {}, ''
for l in log.splitlines():
    m = re.search(r'(wheel_\w\w) radius', l); w = m[1] if m else w; m = re.search(r'steer +(-?\d+) up (\d\.\d+) (\{.*\})', l)
    if m:
        for n, (d, _) in eval(m[3]).items(): k = ('front' if 'F' in w[6:] else 'rear') + (' at rest' if float(m[2]) == 0 else ' pushed up'); air[k] = min(air.get(k, 9), float(d))
grab = lambda p: (re.search(p, log) or [''])[0]; extra = ('pods', 'vent', 'cage', 'flap_FL', 'flap_FR', 'flap_RL', 'flap_RR', 'crew_driver', 'crew_codriver', 'lplate_F', 'lplate_R')
out = ['# Hollbach Teatime: report', '', 'Written by `tools/report.py` after a build.', '', '| file | triangles | size |', '| --- | --- | --- |']
for f, k in zip(glb, ('lod0_total', 'lod1_total', 'lod2_total', 'proxy')): out.append('| `%s` | %s | %.2f MB |' % (f, format(T[k], ','), kb(f) / 1e6))
out += ['| `tex/` | | %.2f MB |' % (tex / 1e6), '| all | | %.2f MB |' % ((tex + sum(kb(f) for f in glb)) / 1e6), '', '- Check (`tools/check.sh`): %s' % (grab(r'RESULT .*') or 'not run'), '- Eye (game axes): %s' % C['eye'], '- Exhaust: %s' % C['exhaust'], '- Head lamps: %s; driving lamps (in `pods`): %s' % (C['lamps']['head'], C['lamps']['drive']), '- Brake lamps: %s' % C['brake'], '- Works colours: `#f1efe8`, `#c8201e`, `#2a2c31`', '- Spoiler: node `%s`, rises %.0f mm and turns %.1f degrees; the game does it (`src/gfx/popup.ts`)' % (C['popup']['node'], C['popup']['rise'] * 1000, C['popup']['tilt'] * 57.2958),
        '- Smallest air round the tyres, straight and at 33 degrees (only below 90 mm; the 19 mm in front is the steering rod, which moves with the wheel): ' + ', '.join('%s %.0f mm' % (k, v * 1000) for k, v in sorted(air.items())), '- Nodes that make a rally car of it and can each be left off (nothing else is shaded by them): %s; %s triangles together' % (', '.join('`%s`' % n for n in extra), format(sum(T['lod0'].get(n, 0) for n in extra), ',')), '- %s; materials with pictures: %s' % (grab(r'nodes \d+'), grab(r'with pictures \d+')[14:]), '- Driver: %s; %s' % (grab(r'view: free \d+ %'), grab(r'the road straight ahead is \d+ % free')),
        '', '## Triangles per part (full model)', '', ', '.join('%s %s' % (k, format(v, ',')) for k, v in T['lod0'].items()), '']
open(H + 'REPORT.md', 'w', newline='\n').write('\n'.join(out) + '\n'); print('\n'.join(out[:24]))
