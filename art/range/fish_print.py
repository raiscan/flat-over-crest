"""A hand-painted entry number on each bin, with two bands from the same tins as the pennant."""
import json
from pathlib import Path
from shutil import copyfile
from PIL import Image, ImageDraw

here = Path('assets/car/fishtank/tex')
other = Path('assets/car/knucklebone/tex')
copyfile(other / 'digits.png', here / 'digits.png')
old = json.loads((other / 'materials.json').read_text())
materials = {k: v for k, v in old.items() if k.startswith('lamp_') or k in ('trim', 'metal_dark', 'paint', 'glass', 'visor', 'needles')}
materials['paint']['roughness'] = .53
materials['needles']['needle_rpm']['full_value'] = 6000
materials['needles']['needle_speed']['full_value'] = 140
materials['glass']['opacity'] = .086
materials['lamp_glass']['opacity'] = .052
for name, colour, rough in [
    ('metal_bright', 'cccbc3', .26), ('steel', '7c8078', .45), ('rubber', '262627', .77), ('shade', '272b23', .64),
    ('field', '535f40', .55), ('ivory', 'fff5db', .35), ('ink', '111016', .25), ('goldfish', 'ff830a', .28),
    ('lemon', 'ffd464', .33), ('tangerine', 'eb4e0a', .32), ('navy', '14253d', .51),
    ('silver', 'd0e3e6', .27), ('blueback', '31516b', .34), ('fin', '83968b', .49),
    ('aqua', '87edee', .17), ('lagoon', '178caa', .29)]:
    materials[name] = dict(base=[round((x / 255) ** 2.2, 5) for x in bytes.fromhex(colour)], roughness=rough)
(here / 'materials.json').write_text(json.dumps(materials, indent=1))

N = 2048
mask = Image.new('P', (N, N))
mask.putpalette([255, 0, 0, 0, 255, 0, 0, 0, 255])
m = ImageDraw.Draw(mask)
printwork = Image.new('RGBA', (N, N))
d = ImageDraw.Draw(printwork)
numbers = []

def rect(u, v, w, h):
    return tuple(round(k * N) for k in (u - w / 2, v - h / 2, u + w / 2, v + h / 2))

for k in [1, 2]:
    m.rectangle(rect(.04 + k * .08, .965, .066, .06), fill=k)
for s, edge in [(1, .37), (-1, .18)]:
    def here_at(y):
        return edge - (y - .91) * .17
    m.rectangle(rect(.5, here_at(1.218), .673, .015), fill=1)
    m.rectangle(rect(.5, here_at(1.142), .673, .005), fill=2)
    v = here_at(1.174)
    for r, ink in [(.051, '#20251c'), (.048, '#fff6e1')]:
        d.ellipse(rect(.5, v, r, r * .895), fill=ink)
    numbers.append(dict(name='right' if s == 1 else 'left', u=.5, v=v, width=.035, height=.027, angle=0, color=[.008, .014, .022]))
mask.save(here / 'livery_mask.png', bits=2, optimize=True)
printwork.save(here / 'livery_decals.webp', lossless=True)
(here / 'number.json').write_text(json.dumps(numbers, indent=1))
