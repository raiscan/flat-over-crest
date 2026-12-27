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

# Phosphor green numerals, and both sides of a pace card.
screen = Image.new('RGB', (512, 512), '#0d2829')
d = ImageDraw.Draw(screen)
for i in range(10):
    d.text((48 + i % 5 * 96, 46 + i // 5 * 96), str(i), font=ImageFont.truetype('DejaVuSansMono-Bold.ttf', 85),
           anchor='mm', fill='#aeffaf', stroke_width=1)
d.text((108, 218), 'km/h', font=ImageFont.truetype('DejaVuSansMono-Bold.ttf', 40), anchor='mm', fill=paper)
for y in range(0, 248, 4):
    d.line((0, y, 512, y), '#214742')
d.rectangle((0, 256, 218, 512), '#fff6e1')
for y in range(282, 510, 36):
    d.line((4, y, 206, y), '#8db3c4', 2)
for i, word in enumerate(['  120', '4 R', '  60', '3 L', '  100', '6 R']):
    d.text((17, 269 + 36 * i), word, font=ImageFont.truetype('DejaVuSans-BoldOblique.ttf', 33), fill='#243542')
for y, s in [(324, 1), (396, -1), (468, 1)]:
    d.line([(148, y+17), (148, y+4), (148+21*s, y-9)], '#b83125', 6)
    d.polygon([(148+28*s, y-15), (148+22*s, y+3), (148+9*s, y-16)], '#b83125')
screen.save(tex / 'dash_col.webp', quality=95)
