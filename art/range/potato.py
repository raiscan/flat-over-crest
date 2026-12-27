"""Small sewn-on patches for the Parlour and the numbers on its television."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json

tex = Path('assets/car/potato/tex')
n = 1024
mask = Image.new('RGB', (n, n), 'red')
cloth = Image.new('RGBA', mask.size)
d = ImageDraw.Draw(cloth)
m = ImageDraw.Draw(mask)
paper, ink, gilt = '#f9e7b5', '#3c2128', '#eebc68'
numbers = []
for x in [256, 768]:
    y = 887
    d.rounded_rectangle((x-60, y-40, x+60, y+40), 18, paper, gilt, 4)
    for i in range(-44, 46, 8):
        for j in [-32, 32]:
            d.line((x+i, y+j, x+i+4, y+j), ink, 1)
    numbers.append(dict(u=x/n, v=y/n, width=84/n, height=58/n, angle=0, color=[.04, .013, .02]))

m.rectangle((0, 610, 40, 640), '#0000ff')
d.text((512, 169), 'Couch Potato', font=ImageFont.truetype('DejaVuSerif-BoldItalic.ttf', 61), anchor='mm', fill=paper, stroke_width=3, stroke_fill=ink)
for y in [71, 82, 353, 364]:
    m.rectangle((88, y, 936, y+5), '#00ff00')
mask.save(tex / 'livery_mask.png', optimize=True)
cloth.save(tex / 'livery_decals.webp', lossless=True)
(tex / 'number.json').write_text(json.dumps(numbers, indent=1))
