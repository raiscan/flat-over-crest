"""The numbers, coach lines and the old chair's repeating flower print."""
import json
import math
from pathlib import Path
import sys
from PIL import Image, ImageDraw
sys.dont_write_bytecode = True
from shed_materials import relief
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

    # The Royal wears a travelling trunk's two straps. A string of little chequers
    # on the Bean goes right round the wheel arches without crossing the number.
    if van:
        path = [(-1.48, .657), (.31, .657), (.81, .773), (1.78, .773)]
        for dy, w, channel in [(0, 23, 1), (-.047, 5, 2)]:
            m.line([door(z, y + dy) for z, y in path], channel, w, joint='curve')
        m.polygon([door(z, y) for z, y in [(-.6, .246), (.17, .246), (.62, .342), (.62, .192), (-.6, .192)]], 2)
        d.text(door(.294, .468), 'ROYAL', anchor='mm', fill='#203548',
               font=clocks.font('FiraSansCondensed-ExtraBoldItalic', 29), stroke_width=1, stroke_fill=ivory)
    else:
        for y, w, ink in [(.666, 24, 1), (.621, 4, 2)]:
            m.line([door(-1.41, y), door(1.44, y)], fill=ink, width=w)
        for i in range(80):
            z = -1.41 + .035 * i
            y = .654 + .024 * (i % 2)
            m.polygon([door(z+u, y+v) for u, v in [(0, 0), (.035, 0), (.035, .024), (0, .024)]], 2)
        m.line([door(-.69, .264), door(.7, .264)], 1, 19)
        d.text(door(-.45, .471), 'Tuppence', anchor='mm', fill=navy,
               font=clocks.font('FiraSansCondensed-ExtraBoldItalic', 32), stroke_width=1, stroke_fill=ivory)
    x, y = door(-.056, .452)
    for r, fill in [(59, navy), (56, ivory), (53, navy), (51, ivory)]:
        d.ellipse((x - r, y - r, x + r, y + r), fill)
    numbers.append(dict(name='door_' + ('left' if side < 0 else 'right'), u=x / size, v=y / size, width=.034, height=.028, angle=0, color=[.008,.014,.022]))
    if van:
        # A crooked crown on three small wheels. The front one has already left the ground.
        x, y = door(1.083, 1.106)
        ink, gold = '#213c50', '#f4b640'

        def tilt(u, v):
            return x + round(.91 * side * (u - v * .15)), y + round(.91 * (v + u * .15))

        for u, v in [(-81, 39), (0, 41), (72, 41)]:
            a, b = tilt(u, v)
            d.ellipse((a-20,b-20,a+20,b+20), ink)
            d.rectangle((a-4,b-4,a+4,b+4), ivory)
        for edge, high, low, fill in [(117,-57,24,ink), (102,-34,14,gold)]:
            d.polygon([tilt(u,v) for u,v in [(-edge,high),(-46,-10),(1,high-14),(48,-10),(edge,high),
                                               (edge-19,low),(19-edge,low)]], fill)
        d.line([tilt(-96, 7),tilt(96, 7)], ink, 7)
        d.polygon([tilt(0,-42),tilt(13,-27),tilt(0,-12),tilt(-13,-27)], '#ad3e28')

if van:
    m.rectangle((824, 1450, 1840, 2034), 1)
    for side in [-1, 1]:
        for w, ink in [(28, 2), (19, 1)]:
            y = round((.853 + side * .061) * size)
            m.line([(362, y), (748, y)], ink, w)
else:
    m.rectangle((315, 1450, 776, 2034), 1)
    for y, w, ink in [(1770, 50, 0), (1810, 9, 2)]:
        m.line([(315, y), (776, y)], ink, w)
d.text((round(.7 * size), round((.704 - (.703 if van else .68) * .114) * size)), 'ROYAL' if van else 'Runner Bean',
       font=clocks.font('FiraSansCondensed-ExtraBoldItalic', 31 if van else 25), fill=navy, anchor='mm', stroke_width=1, stroke_fill=ivory)
mask.save(here / 'livery_mask.png', optimize=True)
printwork.save(here / 'livery_decals.webp', lossless=True)
(here / 'number.json').write_text(json.dumps(numbers, indent=1))
if not van:
    cloth = Image.new('RGB', (128,128), '#722431')
    d = ImageDraw.Draw(cloth)
    for i in range(0,128,4):
        d.line((0,i,127,i), '#88303a')
        d.line((i,0,i,127), '#963b3f')
    for x,y in [(32,32),(96,96)]:
        d.polygon([(x-32, y), (x, y-32), (x+32, y), (x, y+32)], outline='#c98354', width=2)
        for a in range(6):
            t = math.pi * a / 3
            u,v = x + round(14*math.cos(t)), y + round(14*math.sin(t))
            d.ellipse((u-6,v-6,u+6,v+6), '#bc7454', outline='#e1a571')
        d.ellipse((x-6,y-6,x+6,y+6), '#e5ac6a')
    for x,y in [(32,96),(96,32)]:
        d.polygon([(x,y-13),(x+7,y),(x,y+13),(x-7,y)], '#ca8a58')
    cloth.save(here / 'damask.webp', quality=93)
    relief(here / 'damask_nrm.jpg', cloth.convert('L'), .31)
    rug = Image.new('RGB', (256, 128), '#314834')
    d = ImageDraw.Draw(rug)
    for x in range(12, 246, 29):
        for y in range(16, 128, 32):
            d.polygon([(x-11,y), (x,y-14), (x+11,y), (x,y+14)], '#883e28', '#d0b36a', 2)
            d.ellipse((x-3,y-3,x+3,y+3), '#ffe0a7')
    for x in [7, 248]:
        d.line((x,0,x,128), '#d48b5f', 10)
        d.line((x,0,x,128), '#48251b', 3)
    rug.save(here / 'rug.webp', quality=89)
else:
    # Four enamelled prints. The owner's travels, and the badge on the radiator.
    stamps = Image.new('RGB', (256,256), '#efdfa8')
    d = ImageDraw.Draw(stamps)
    for i, colour in enumerate(['#406d8c', '#cb5234', '#296765', '#182f43']):
        x, y = i % 2 * 128, i // 2 * 128
        d.rounded_rectangle((x+9,y+9,x+119,y+119), radius=9, fill=colour, outline=navy, width=3)
    d.ellipse((73, 24, 98, 62), '#f7b237')
    d.polygon([(14,108), (51,30), (74,76), (91,58), (114,108)], ivory)
    d.polygon([(22,111), (51,56), (58,82), (72,90), (89,77), (111,111)], navy)
    d.polygon([(144,89), (239,89), (220,108), (162,108)], navy)
    d.polygon([(190,21), (190,83), (153,83)], ivory)
    d.polygon([(196,36), (229,83), (196,83)], '#ffd863')
    for i in range(4):
        d.line([(20,172+11*i), (49,172+11*i)], '#ffb652', 5)
    for x in [58, 99]:
        d.ellipse((x-9,196,x+9,221), navy, ivory, 3)
    d.polygon([(47,201), (47,164), (94,164), (109,185), (109,201)], ivory)
    d.polygon([(80,170), (92,170), (102,185), (80,185)], '#659cae')
    d.polygon([(150,170), (174,189), (192,156), (210,189), (234,170), (225,220), (159,220)], '#e9ac35')
    d.line([(160,208),(224,208)], navy, 5)
    d.ellipse((185,181,199,198), '#af2e19')
    stamps.save(here / 'souvenirs.webp', quality=91)

# A silvered bowl broken up by vertical prisms. The two lens cuts match the lamps.
glass = Image.new('RGB', (128,128))
height = Image.new('L', glass.size)
for y in range(128):
    for x in range(128):
        a, b = (x-63.5)/64, (y-63.5)/64
        r = math.hypot(a,b) if not van else (a**4+b**4)**.25
        rib = math.sin((x + (y // 32 % 2)*2) * math.pi / 4)
        intensity = 138 + 39*math.sin(16*r+.8) + 45*b + 22*rib + 55*math.exp(-19*r*r)
        if r > .92:
            intensity *= .53
        glass.putpixel((x,y), (round(intensity*.96), round(intensity*.99), round(intensity*1.04)))
        height.putpixel((x,y), round(128+31*rib+25*math.cos(22*r)))
glass.save(here / 'reflector.webp', quality=86)
relief(here / 'reflector_nrm.jpg', height, .58)
