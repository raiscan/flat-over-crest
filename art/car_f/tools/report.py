"""out/tris.json, out/car.json and work/check.log -> REPORT.md"""
import json, os, re
H = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'; T = json.load(open(H + 'out/tris.json')); C = json.load(open(H + 'out/car.json')); kb = lambda p: os.path.getsize(H + 'out/' + p)
tex = sum(os.path.getsize(H + 'out/tex/' + f) for f in os.listdir(H + 'out/tex')); glb = ('car.glb', 'car_lod1.glb', 'car_lod2.glb', 'car_proxy.glb'); log = open(H + 'work/check.log').read() if os.path.exists(H + 'work/check.log') else ''
air = {}
for l in re.findall(r'steer +(-?\d+) up 0\.00 (\{.*\})', log):
    for n, (d, _) in eval(l[1]).items():
        k = 'suspension and floor' if n == 'underbody' else 'cabin' if n == 'interior' else 'body'; air[k] = min(air.get(k, 9), float(d))
grab = lambda p: (re.search(p, log) or [''])[0]
INTRO = """# Brenta Dado (car F)

A boxy five-door hatchback with four driven wheels of about 1990, built by scripts. "Dado" is Italian for a die, and that is its badge: a die seen on its corner with one, two and three pips.

**Our own:** the die badge on the tailgate, the rear pillar and the wheel caps, square lettering with clipped corners, eight flat spokes, box blisters with bevelled corners, a bonnet with a raised middle and six louvred openings, a wing on three stands along the edge of the roof, stripes of three widths that run along the sill, break over the rear blister and climb round the tail lamps. In the cabin amber figures on black dials, blue cloth, "No dice, only notes" on the switch panel and a red lucky die glued on the small instruments.

**Rebuild:** `sh rebuild.sh` (textures, Blender build, check, this report; about a minute), `sh rebuild.sh ship` also copies the set to `assets/car/dado`, `sh rebuild.sh renders` also makes the pictures in `out/renders`. It needs Blender 5 and Python with Pillow. A look at the shape without a graphics card: `blender -b --python quick.py -- front34 rear34`.

**Good to know**

- The game lights every `lamp_glass` in front together with the head lamps, so the amber indicators in the bumper have no clear cover (`lamp_glass_uv` in `build.py`), or they would glow white at night.
- The game turns lettering light or dark when it would vanish against the paint a player chose. It takes wide solid areas for stickers, so our own letters are six per cent see-through (`block` in `textures.py`); without that the large name on the tailgate becomes blotchy on a black car.
- For the same reason the black pillar between the side windows is `trim`, not paint (`black_pillar` in `build.py`).
- The `bootlid` is a whole tailgate with the frame of the rear window; its glass is in the node `glass`, the wiper belongs to the gate, the wing (`wing`) stands on the roof edge.
- The game does not draw the back of a surface, so a car on its side would look hollow from below: a black plate closes the floor (`closed_floor` in `parts.py`), another one lies over the back of the bumper. `render_set.py -- --holes 30_below` shows any gap in magenta.
- Two builds from the same scripts look the same but differ in a few triangles, so compare pictures, not checksums.
"""
out = [INTRO, '## Numbers', '', 'Written by `tools/report.py` after a build.', '', '| file | triangles | size |', '| --- | --- | --- |']
for f, k in zip(glb, ('lod0_total', 'lod1_total', 'lod2_total', 'proxy')): out.append('| `%s` | %s | %.2f MB |' % (f, format(T[k], ','), kb(f) / 1e6))
out += ['| `tex/` | | %.2f MB |' % (tex / 1e6), '| all | | %.2f MB |' % ((tex + sum(kb(f) for f in glb)) / 1e6), '', '- Eye (game axes): %s' % C['eye'], '- Tail pipe: %s' % C['exhaust'], '- Head lamps: %s; driving lamps: %s' % (C['lamps']['head'], C['lamps']['drive']), '- Brake lamps: %s' % C['brake'], '- Works colours: white `#ece9df`, dark blue `#1c2f66`, red `#d8352b`',
        '- Smallest air round the tyres at rest, straight and at 33 degrees: ' + ', '.join('%s %.0f mm' % (k, v * 1000) for k, v in sorted(air.items())), '- ' + grab(r'nodes \d+ materials \d+'), '- Painted body: ' + grab(r"paint \[.*\]"), '', '## Triangles per part (full model)', '', ', '.join('%s %s' % (k, format(v, ',')) for k, v in T['lod0'].items()), '']
open(H + 'REPORT.md', 'w').write('\n'.join(out) + '\n'); print('\n'.join(out[:24]))
