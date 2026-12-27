"""The numbers, coach lines and the old chair's repeating flower print."""
import json
import math
from pathlib import Path
import sys
from PIL import Image, ImageDraw
sys.dont_write_bytecode = True
sys.path.insert(0, 'art/cockpit')
import paint as clocks

van = sys.argv[1] == 'royal'
here = Path('assets/car') / sys.argv[1] / 'tex'
size = 2048
mask = Image.new('P', (size, size))
mask.putpalette([255, 0, 0, 0, 255, 0, 0, 0, 255])
printwork = Image.new('RGBA', mask.size)
m, d = ImageDraw.Draw(mask), ImageDraw.Draw(printwork)
numbers = []
navy, ivory = '#202428', '#fff8dc'
for side in (1, -1):
    def door(z, y):
        return tuple(round(size * a) for a in (.5 - side * z * .157, (.263 if side > 0 else .524) - y * .166))

    for y, w, ink in [(.63 if van else .66, 10 if van else 4, 1), (.599 if van else .641, 4 if van else 3, 2)]:
        m.line([door(-1.44, y), door(1.8, y)], fill=ink, width=w)
    x, y = door(-.056, .452)
    for r, fill in [(57, navy), (54, ivory)]:
        d.ellipse((x - r, y - r, x + r, y + r), fill)
    numbers.append(dict(name='door_' + ('left' if side < 0 else 'right'), u=x / size, v=y / size, width=.034, height=.028, angle=0, color=[.008,.014,.022]))
    if van:
        # A parcel firm with a single wheel. A small wing on each side of the parcel.
        x, y = door(1.025, 1.106)
        for s in (-1, 1):
            for i in range(3):
                x1, x2 = x + 53*s, x + s*(139-i*24)
                d.polygon([(x1,y-34+i*21),(x2,y-34+i*21),(x2-s*13,y-19+i*21),(x1,y-19+i*21)], '#355268')
        d.rounded_rectangle((x-46,y-41,x+46,y+29), 6, '#355268')
        d.rectangle((x-39,y-34,x+39,y+22), ivory)
        d.rectangle((x-7,y-34,x+7,y+24), '#b53521')
        d.rectangle((x-39,y-16,x+39,y-6), '#b53521')
        d.ellipse((x-24,y+16,x+24,y+64),navy)
        d.ellipse((x-11,y+29,x+11,y+51),ivory)
if van:
    m.rectangle((650, 1450, 1840, 2034), 1)
d.text((round(.7 * size), round((.704 - (.703 if van else .68) * .114) * size)), 'ROYAL' if van else 'Runner Bean',
       font=clocks.font('FiraSansCondensed-ExtraBoldItalic', 31 if van else 25), fill=navy, anchor='mm', stroke_width=1, stroke_fill=ivory)
mask.save(here / 'livery_mask.png', optimize=True)
printwork.save(here / 'livery_decals.webp', lossless=True)
(here / 'number.json').write_text(json.dumps(numbers, indent=1))
if not van:
    cloth = Image.new('RGB', (128,128), '#863634')
    d = ImageDraw.Draw(cloth)
    for i in range(0,128,3):
        d.line((0,i,127,i), '#883d38')
        d.line((i,0,i,127), '#752c2a')
    for x,y in [(32,32),(96,96)]:
        for a in range(6):
            t = math.pi * a / 3
            u,v = x + round(14*math.cos(t)), y + round(14*math.sin(t))
            d.ellipse((u-6,v-6,u+6,v+6), '#bc7454', outline='#e1a571')
        d.ellipse((x-6,y-6,x+6,y+6), '#e5ac6a')
    for x,y in [(32,96),(96,32)]:
        d.polygon([(x,y-13),(x+7,y),(x,y+13),(x-7,y)], '#ca8a58')
    cloth.save(here / 'damask.webp', quality=85)
