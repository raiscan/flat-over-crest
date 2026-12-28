"""A numbered bib, a pair of rails and the next three corners."""
import json, shutil, sys
from pathlib import Path
from PIL import Image, ImageDraw
sys.dont_write_bytecode = True
sys.path.insert(0, 'art/cockpit')
from paint import font, CB

here = Path('assets/car/piggyback/tex')
for file in Path('assets/car/flatpack/tex').iterdir():
    if file.name.startswith(('metal_', 'tyre_', 'digits')):
        shutil.copyfile(file, here / file.name)
mask = Image.new('RGB', (512, 512), '#ff0000')
m = ImageDraw.Draw(mask)
m.rectangle((166, 455, 338, 512), '#00ff00')
m.rectangle((340, 455, 512, 512), '#0000ff')
mask.save(here / 'livery_mask.png', optimize=True)
film = Image.new('RGBA', mask.size)
d = ImageDraw.Draw(film)
navy, cream, red = '#0a1a2b', '#fff9e7', '#bf2251'
d.rounded_rectangle((2, 2, 299, 254), radius=19, fill=navy)
d.rounded_rectangle((9, 9, 292, 247), radius=13, fill=cream)
d.text((150, 34), 'O N E S I E', font=font(CB, 36), fill=navy, anchor='mm')
(here / 'number.json').write_text(json.dumps([dict(name='boot', u=150/512, v=146/512, width=.465, height=.319, angle=0, color=[.006, .013, .026])], indent=1))
d.rectangle((303, 0, 511, 254), cream)
for i, word in enumerate(('L4', '80', 'R2')):
    y = 46+82*i
    d.text((460, y), word, font=font(CB, 53), fill=red if i==2 else navy, anchor='mm')
    d.line([(368, y+32), (368, y), (368+(i-1)*27, y-27)], fill=navy, width=7)
    d.line([(310, y+38), (511, y+38)], fill=navy, width=2)
d.text((253, 313), 'ONESIE', font=font(CB, 124), anchor='mm', fill=cream, stroke_width=4, stroke_fill=navy)
for i in range(18):
    for j in range(2):
        d.rectangle((i*29, 381+j*29, i*29+29, 410+j*29), [navy, cream][(i+j)%2])
film.save(here / 'livery_decals.webp', lossless=True, method=5)
