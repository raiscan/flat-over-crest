"""A numbered bib, a pair of rails and the next three corners."""
import json, shutil, sys
from random import Random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
sys.dont_write_bytecode = True
from shed_materials import relief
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
for x in range(18, 288, 11):
    d.line((x, 238, x+6, 238), fill=red, width=3)
for s in (-1, 1):
    for j in range(3):
        x = 150 + s * 115
        d.line((x, 42+j*7, x + (16-4*j)*s, 35+j*7), fill=red, width=4)
(here / 'number.json').write_text(json.dumps([dict(name='boot', u=150/512, v=146/512, width=.465, height=.319, angle=0, color=[.006, .013, .026])], indent=1))
d.rectangle((303, 0, 511, 254), cream)
for i, word in enumerate(('L4', '80', 'R2')):
    y = 46+82*i
    d.text((460, y), word, font=font(CB, 53), fill=red if i==2 else navy, anchor='mm')
    d.line([(368, y+32), (368, y), (368+(i-1)*27, y-27)], fill=navy, width=7)
    d.line([(310, y+38), (511, y+38)], fill=navy, width=2)
d.text((306, 313), 'ONESIE', font=font(CB, 111), anchor='mm', fill=cream, stroke_width=4, stroke_fill=navy)
for s in (-1,1):
    x = 62 + 29*s
    d.polygon([(x-14,305),(x+8*s,267),(x+17,308)], fill=red, outline=navy, width=4)
d.ellipse((8, 282, 116, 363), fill='#ff87a0', outline=navy, width=5)
d.ellipse((26, 311, 98, 351), fill=red, outline=navy, width=4)
for s in (-1,1):
    x = 62 + 16*s
    d.ellipse((x-5, 322, x+5, 340), fill=navy)
for i in range(18):
    for j in range(2):
        d.rectangle((i*29, 381+j*29, i*29+29, 410+j*29), [navy, cream][(i+j)%2])

# A name above every number, and a knitted band in the colours of its owner.
# Leave a gap between the two rows of names for all three paint swatches.
bands = Image.new('RGB', (512, 512), navy)
nap = Image.new('L', bands.size, 128)
b, h = ImageDraw.Draw(bands), ImageDraw.Draw(nap)
swatches = {
    'rory': ('#702140', '#ff9da7'), 'declan': ('#103f31', '#caef61'), 'veikko': ('#8f1919', cream),
    'gran': ('#74242e', '#ffba27'), 'arthur': ('#462a22', '#c79854'), 'dai': ('#551b24', '#ffa31f'),
    'fabian': ('#5f2a79', '#ff9eac'), 'ravi': ('#422919', '#ffc54e'), 'gravel': ('#102647', '#59dacb'),
    'monty': ('#4f2541', '#9eef70'), 'hamish': ('#1a4e3d', '#ffa146'), 'isla': ('#773124', '#eab45c'),
    'penny': (navy, '#fe7f2a'), 'nigel': ('#143767', '#ffd764'),
}
emblems = {
    'rory': [(-22,6),(-28,-10),(-12,-6),(0,-9),(12,-6),(28,-10),(22,6),(0,11)],
    'declan': [(-20,8),(-29,-5),(-19,-11),(-10,-4),(10,-4),(19,-11),(29,-5),(20,8),(0,10)],
    'veikko': [(-3,-4),(-24,-10),(-18,0),(-26,9),(-4,4),(0,11),(4,4),(26,9),(18,0),(24,-10),(3,-4),(0,-11)],
    'gran': [(-14,9),(-17,0),(-8,-8),(0,-11),(8,-8),(17,0),(14,9)],
    'arthur': [(-28,-4),(-24,-10),(-16,-3),(16,-3),(24,-10),(28,-4),(24,0),(28,5),(24,10),(16,3),(-16,3),(-24,10),(-28,5),(-24,0)],
    'dai': [(-23,9),(-19,-4),(-9,1),(-8,-10),(5,1),(15,-6),(22,9)],
    'fabian': [(-26,-9),(-4,-3),(4,-3),(26,-9),(26,9),(4,3),(-4,3),(-26,9)],
    'ravi': [(-21,-1),(-21,-7),(-11,-7),(-11,-10),(6,-10),(6,-5),(19,-5),(19,8),(-9,10),(-9,2)],
    'gravel': [(-26,-9),(0,3),(26,-9),(26,10),(-26,10)],
    'monty': [(-32,6),(-16,-10),(0,1),(17,-10),(32,6),(29,9),(17,-2),(0,10),(-16,-2),(-28,9)],
    'hamish': [(-28,-11),(-18,0),(-6,-2),(6,-2),(18,0),(28,-11),(25,3),(9,7),(0,11),(-9,7),(-25,3)],
    'isla': [(-21,-2),(-14,-8),(0,-8),(4,-11),(9,-10),(6,-8),(15,-8),(21,-2),(15,-1),(10,6),(0,11),(-10,6),(-15,-1)],
    'penny': [(-27,-9),(-14,-3),(1,-9),(16,-8),(27,0),(16,8),(1,9),(-14,3),(-27,9)],
    'nigel': [(-30,-2),(-25,-7),(-20,0),(-4,4),(-4,-4),(-11,-4),(-11,-8),(11,-8),(11,-4),(4,-4),(4,4),(20,0),(25,-7),(30,-2),(24,3),(0,11),(-24,3)],
}
for i, who in enumerate(sys.argv[1:] or swatches):
    ground, thread = swatches[who]
    x, y = 73*(i%7), 445 if i < 7 else 491
    d.rectangle((x, y-1, x+72, y+20), fill=ground)
    d.text((x+36, y+9), who.upper(), anchor='mm', font=font(CB, 15), fill=cream)
    y = 32*i
    b.rectangle((0, y, 511, y+31), ground)
    for k in (4, 27):
        for x in range(0, 512, 10):
            b.line((x, y+k, x+5, y+k), thread, 2)
            h.line((x, y+k, x+5, y+k), 191, 2)
    for x in range(28, 510, 38):
        if abs(x-256) < 53:
            continue
        diamond = [(x-14, y+16),(x, y+8),(x+14,y+16),(x,y+24)]
        b.polygon(diamond, thread)
        h.polygon(diamond, 162)
        b.ellipse((x-4, y+12, x+4, y+20), ground)
    # A stitched emblem between the two adjusters, just above the name tape.
    for x in (211, 301):
        b.rounded_rectangle((x-4, y+2, x+4, y+29), radius=2, fill='#aa906b', outline='#1e2024', width=2)
        h.rectangle((x-3, y+3, x+3, y+28), 219)
    path = [(256+x, y+16+v) for x,v in emblems[who]]
    b.polygon(path, thread, outline=cream)
    h.polygon(path, 193)
    if who in ('rory','declan','hamish'):
        for x in [248,264]:
            b.ellipse((x-3, y+14, x+3, y+20), ground)
for x in range(0, 512, 4):
    h.line((x, 0, x, 511), fill=102)
bands.save(here / 'webbing.webp', lossless=True)
relief(here / 'webbing_nrm.jpg', nap.filter(ImageFilter.GaussianBlur(.62)), .55)
felt = Image.frombytes('L', (128,128), Random(2114).randbytes(128*128))
relief(here / 'felt_nrm.jpg', felt.filter(ImageFilter.GaussianBlur(.62)), .38)
film.save(here / 'livery_decals.webp', lossless=True, method=5)

# Pads are moulded with offset ribs, a perimeter ridge and a pair of hoof prints.
grip = Image.new('L', (256, 256), 21)
g = ImageDraw.Draw(grip)
g.rounded_rectangle((6, 6, 250, 250), radius=14, outline=69, width=5)
for y in range(25, 245, 18):
    for x in range(25, 246, 16):
        g.line((x-4, y-4, x+4, y+4), fill=53, width=5)
g.ellipse((77, 77, 179, 179), 33, outline=69, width=5)
for s in (-1, 1):
    x = 128 + 17*s
    g.ellipse((x-12, 102, x+12, 154), 88)
grip.convert('RGB').save(here / 'grip.webp', quality=80)
relief(here / 'grip_nrm.jpg', grip.filter(ImageFilter.GaussianBlur(1.2)), 1.38)
