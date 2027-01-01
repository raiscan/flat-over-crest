"""Top tube transfers, a picnic lining and a factory stamp printed on the rubber before inflation."""
import math
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

sys.dont_write_bytecode = True
from shed_materials import relief
sys.path.insert(0, 'art/cockpit')
from paint import CB, font

here = Path('assets/car/secondwind/tex')
cream, navy, red, gold = '#ffefc9', '#162132', '#b12524', '#e9ac45'
mask = Image.open(here / 'livery_mask.png').convert('RGB')
m = ImageDraw.Draw(mask)
for x, w, paint in [(256, 33, '#00ff00'), (197, 10, '#0000ff'), (315, 10, '#0000ff')]:
    m.rectangle((x-w, 431, x+w, 492), fill=paint)
for y in [557, 847]:
    m.rectangle((0, y-9, 1023, y+9), fill='#0000ff')
mask.save(here / 'livery_mask.png', optimize=True)
film = Image.open(here / 'livery_decals.webp').convert('RGBA')
letters = Image.new('RGBA', (968, 144))
ImageDraw.Draw(letters).text((484, 67), 'S E C O N D   W I N D', font=font(CB, 101), fill=navy, anchor='mm')
film.alpha_composite(letters.resize((922, 247), Image.Resampling.LANCZOS), (51, 580))
film.save(here / 'livery_decals.webp', lossless=True)

# The little dial, tooled leather and gingham all fit the bike's spare instrument sheet.
sheet = Image.new('RGB', (512, 512), '#863e23')
d = ImageDraw.Draw(sheet)
nap = Image.new('L', sheet.size, 128)
h = ImageDraw.Draw(nap)
for x in range(0, 512, 4):
    h.line((x, 168, x, 511), 105)
for y in range(168, 512, 4):
    h.line((0, y, 511, y), 116)
for i in range(16):
    for j in range(11):
        x, y = 32*i, 168 + 32*j
        d.rectangle((x, y, x+31, y+31), [cream, '#e38167', '#ad2823'][i%2+j%2])
for x in range(0, 512, 13):
    d.line((x, 484, x+7, 484), navy, 3)
    h.line((x, 484, x+7, 484), 195, 3)
for y in (16, 139):
    d.line((179, y, 511, y), '#512418', 6)
    h.line((179, y, 511, y), 90, 6)
    for x in range(185, 510, 17):
        d.line((x, y, x+10, y), '#ffcd88', 3)
        h.line((x, y, x+10, y), 168, 3)
relief(here / 'picnic_nrm.jpg', nap.filter(ImageFilter.GaussianBlur(.52)), .67)
d.ellipse((1, 1, 159, 159), cream, navy, 6)
for i in range(31):
    a = -.75 * math.pi + .05 * i * math.pi
    def point(r):
        return (80 + r * math.sin(a), 80 - r * math.cos(a))
    d.line([point(63), point(48 if i % 5 == 0 else 55)], red if i > 24 else navy, 3)
d.text((80, 111), 'AIR', font=font(CB, 23), fill=navy, anchor='mm')
d.line((78, 82, 112, 49), red, 6)
d.ellipse((72, 72, 88, 88), navy)
sheet.save(here / 'dash_col.webp', quality=90)

# The stamp is above the seam. The welts themselves are a separate moulding.
bag = Image.new('RGB', (512, 256), '#ee4f73')
height = Image.new('L', bag.size, 107)
d, h = ImageDraw.Draw(bag), ImageDraw.Draw(height)
for i in range(24):
    x = round(i * 512 / 24)
    for y in [109, 147]:
        d.ellipse((x-3, y-2, x+3, y+2), '#ab2244')
        h.ellipse((x-3, y-2, x+3, y+2), 44)
for i in (-1, 1):
    for j in range(3):
        x = 256 + i * (109 - 5 * j)
        y = 44 + 16 * j
        wing = [(x, y+5), (x+i*(68-14*j), y-7), (x+i*(55-13*j), y+6), (x,y+13)]
        d.polygon(wing, cream)
        h.polygon(wing, 167)
for b, colour in [(0, '#a8173e'), (5, cream), (8, '#a8173e')]:
    box = (139+b, 27+b, 373-b, 101-b)
    d.ellipse(box, colour)
    h.ellipse(box, 141 if b == 5 else 104)
d.text((256, 62), 'PARP!', font=font(CB, 58), fill=cream, anchor='mm')
h.text((256, 62), 'PARP!', font=font(CB, 58), fill=155, anchor='mm')
bag.save(here / 'cushion.webp', quality=94)
relief(here / 'cushion_nrm.jpg', height.filter(ImageFilter.GaussianBlur(1.3)), .54)
