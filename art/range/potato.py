"""Small sewn-on patches for the Parlour and the numbers on its television."""
from math import cos, sin, tau
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from random import Random
import json
import sys
sys.dont_write_bytecode = True
from shed_materials import relief

tex = Path('assets/car/potato/tex')
n = 1024
mask = Image.new('RGB', (n, n), 'red')
cloth = Image.new('RGBA', mask.size)
d = ImageDraw.Draw(cloth)
m = ImageDraw.Draw(mask)
paper, ink, gilt = '#f9e7b5', '#3c2128', '#eebc68'
numbers = []
# Faint jacquard diamonds on the back and arms. Leave the velvet and all three dyes visible.
for x0, y0, w, h in [(101, 95, 820, 252), (85, 412, 854, 63), (70, 687, 885, 239)]:
    for y in range(y0+16, y0+h-15, 24):
        for x in range(x0+24+((y-y0)//24%2)*23, x0+w-22, 46):
            d.polygon([(x-21,y), (x,y-11), (x+21,y), (x,y+11)], outline=(48,13,11,45))
            d.polygon([(x-5,y), (x,y-6), (x+5,y), (x,y+6)], (255,203,123,41))
for x in [256, 768]:
    y = 887
    d.rounded_rectangle((x-60, y-40, x+60, y+40), 18, paper, gilt, 4)
    for i in range(-44, 46, 8):
        for j in [-32, 32]:
            d.line((x+i, y+j, x+i+4, y+j), ink, 1)
    numbers.append(dict(u=x/n, v=y/n, width=84/n, height=58/n, angle=0, color=[.04, .013, .02]))

# Check wool on the solitary scatter cushion.
for x in range(94, 303):
    for y in range(634, 675):
        a, b = (x+y*5) % 56, (x-y*5) % 56
        mask.putpixel((x,y), (0, 255, 0) if min(a, b) < 4 else (255,0,0) if max(a,b) < 26 else (0,0,255))
d.text((512, 169), 'Couch Potato', font=ImageFont.truetype('DejaVuSerif-BoldItalic.ttf', 61), anchor='mm', fill=paper, stroke_width=3, stroke_fill=ink)
for sign in (-1, 1):
    x, y = 512 + sign*257, 175
    d.line([(x, y), (x + 54*sign, y)], gilt, 3)
    for i in range(3):
        for s in [-1, 1]:
            u = x + (6 + 18*i)*sign
            d.polygon([(u, y), (u+6*sign, y+s*12), (u+21*sign, y+s*18), (u+12*sign, y+s*6)], fill=gilt)
    d.ellipse((x + 67*sign-6, y-6, x + 67*sign+6, y+6), fill=paper)
for y in [71, 82, 353, 364]:
    m.rectangle((88, y, 936, y+5), '#00ff00')
for x in range(100, 932, 13):
    for y in [78, 360]:
        d.line((x, y, x+7, y+2), paper, 2)
mask.save(tex / 'livery_mask.png', optimize=True)
cloth.save(tex / 'livery_decals.webp', lossless=True)
(tex / 'number.json').write_text(json.dumps(numbers, indent=1))

# The short pile catches the light in alternating directions. A repeat keeps the whole normal map small.
tile = Image.new('RGB', (64, 64))
for y in range(64):
    for x in range(64):
        warp, weft = tau * x / 4, tau * y / 4
        a = 13 * sin(warp + weft / 2) + 6 * cos(tau * (x - 2*y) / 32)
        b = 14 * cos(weft - warp / 2) + 5 * sin(tau * (x + y) / 64)
        tile.putpixel((x, y), (round(127.5+a), round(127.5+b), 254))
nap = Image.new('RGB', mask.size)
for y in range(0, n, 64):
    for x in range(0, n, 64):
        nap.paste(tile, (x, y))
nap.save(tex / 'nap.webp', lossless=True)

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
d.rectangle((235, 261, 510, 342), '#37272a')
d.text((374, 300), 'PARLOUR', font=ImageFont.truetype('DejaVuSerif-BoldItalic.ttf', 37), anchor='mm', fill=paper)
screen.save(tex / 'dash_col.webp', quality=95)

# Each scallop carries one embroidered spray. The pleat ribs follow it round the lamp.
silk = Image.new('RGB', (128,256), '#f4daa1')
d = ImageDraw.Draw(silk)
for x in range(0,128,4):
    d.line((x,0,x,256), '#ebc88c')
for y in [21,27,217,224]:
    d.line((0,y,128,y), '#a75a30', 3)
for x in range(0,129,16):
    d.line([(x-8,200),(x,213),(x+8,200)], '#bd6d3e', 3)
d.line([(64,184), (76,143), (60,112), (65,78)], '#686437', 4)
for x,y,s in [(69,160,-1),(70,136,1),(63,117,-1)]:
    d.polygon([(x,y),(x+s*24,y-11),(x+s*36,y-38),(x+s*11,y-24)], '#74804b')
for i in range(6):
    x, y = 65+22*cos(tau*i/6), 78+19*sin(tau*i/6)
    d.ellipse((x-12,y-15,x+12,y+15), '#b44b30', '#933330', 2)
d.ellipse((53,66,77,90), '#ecab3d', ink, 2)
silk.save(tex / 'silk.webp', quality=90)

# A walnut TV cabinet and the bands of ginger fur either side of the cat's dark stripes.
rng = Random(3619)
veneer = Image.new('RGB', (256,128))
height = Image.new('L', veneer.size)
fur = Image.new('RGB', (128,128))
for y in range(128):
    for x in range(256):
        a, b = tau*x/256, tau*y/128
        ring = 12*b + 1.7*sin(2*a+b) + .94*sin(a-4*b) + .39*cos(6*a+3*b)
        grain = 15*cos(ring) - 27*max(0,sin(ring))**5 + 16*sin(b*2+cos(a)) + rng.randrange(-6,7)
        veneer.putpixel((x,y), (round(129+grain), round(66+.68*grain), round(31+.38*grain)))
        height.putpixel((x,y), round(128+grain))
    for x in range(128):
        a, b = tau*x/128, tau*y/128
        streak = 30*max(0, cos(4*a + sin(2*b) + .4*cos(6*a+3*b)))**3
        grain = rng.randrange(-16,17) - streak + 9*cos(37*b+3*a)
        fur.putpixel((x,y), (round(220+grain), round(121+grain), round(50+.6*grain)))
veneer.save(tex / 'walnut.webp', quality=85)
relief(tex / 'walnut_nrm.jpg', height, .41)
fur.save(tex / 'tabby.webp', quality=85)
