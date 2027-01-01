"""Finishing the Shed bikes after bike_print. Use blank parts of the sheet for enamel, transfers and small lettering."""
from math import cos, pi, sin
from pathlib import Path
from random import Random
import sys
from PIL import Image, ImageDraw

sys.dont_write_bytecode = True
sys.path.insert(0, 'art/cockpit')
from paint import font, CB

bike = sys.argv[1]
here = Path('assets/car') / bike / 'tex'
mask = Image.open(here / 'livery_mask.png').convert('RGB')
film = Image.open(here / 'livery_decals.webp').convert('RGBA')
m, d = ImageDraw.Draw(mask), ImageDraw.Draw(film)
body, second, accent = '#ff0000', '#00ff00', '#0000ff'

def word(x,y,text,size,ink):
    d.text((x,y),text,anchor='mm',font=font(CB,size),fill=ink)

if bike in ('longweekend', 'kettle'):
    # Lines of the grain curve round the knots. Only the colour goes on the vehicle.
    oak = Image.new('RGB', (192, 64))
    rng = Random(1912)
    for y in range(oak.height):
        for x in range(oak.width):
            a = y*.84 + .67*sin(.046*x + .084*y) + .81*sin(.014*x + .33*y)
            knot = ((x-135)**2/21 + (y-31)**2)**.5
            a += (1 if y > 31 else -1)*27 / (knot+5)
            v = int(16*sin(a) + 7*sin(3*a) + rng.randrange(-6, 6) - 63 / (1+knot))
            oak.putpixel((x, y), (164 + v, 97 + v, 43 + v//2))
    oak.save(here / 'oak.webp', quality=82, method=5)

if bike == 'puddle':
    # Leave room either side for the seat nose and the raked fork.
    d.rectangle((0, 73, 507, 209), fill=(0, 0, 0, 0))
    word(249, 150, 'NORRBO', 74, '#fff2d6')
    for x in (45, 459):
        d.polygon([(x-9, 166), (x+2, 134), (x+10, 134), (x, 166)], '#ffcf33')
elif bike == 'longweekend':
    # Edge binding. Two rows of small running stitches on the striped canvas.
    for x in (536, 999):
        d.line((x, 404, x, 522), '#cb3629', 5)
        for y in range(408, 520, 9):
            d.line((x, y, x, y+4), '#fff7d9', 2)
elif bike == 'fullenglish':
    # A little maker's stamp under the dinner plate.
    d.rectangle((614, 403, 917, 522), fill='#f6f4e8')
    d.ellipse((644, 409, 884, 516), outline='#166048', width=5)
    d.ellipse((654, 415, 874, 510), outline='#bb9418', width=3)
    word(764, 453, 'WADE', 43, '#166048')
    word(764, 487, 'Nº  3', 21, '#166048')
elif bike == 'boilwash':
    # Paint follows both sides of the fairing right round the nose. As in bodywork.flank.
    for face in (True,False):
        def at(a,h):
            return (1024*(.01 + (a+.5 if face else .97-a)*.27), 1024*((.006 if face else .258) + (1.03-h)*.27))
        for low,high,col in ((.0,.032,second),(.046,.056,accent)):
            edge = [(-.24,.367),(.02,.64),(.24,.774),(.64,.766),(.97,.745)]
            m.polygon([at(x,y+low) for x,y in edge] + [at(x,y+high) for x,y in edge[::-1]], col)
        for x,ink in ((.21,second),(.175,second),(.14,accent)):
            m.polygon([at(x,.816),at(x+.019,.816),at(x+.051,.891),at(x+.031,.891)],ink)
        word(*at(.714,.854),'90°',21,'#235788')
        word(*at(.316,.532),'S P I N',12,'#324860')
    # The curved sections either side of the dashboard leave this strip for the powder drawer.
    navy, red, blue = '#233644', '#cf3727', '#2876a4'
    d.rounded_rectangle((534,406,1013,516),radius=9,fill='#e0e5e5',outline='#738087',width=5)
    for x,degree in [(578,'30'),(673,'60'),(768,'90')]:
        d.line([(x-35,430),(x-23,493),(x+23,493),(x+35,430)],navy,5)
        for i in range(3): d.arc((x-32+i*20,426,x-11+i*20,440),0,180,blue,5)
        word(x,467,degree,31,navy if degree != '90' else red)
    for x in (854,944): d.ellipse((x-31,429,x+31,491),outline=blue,width=5)
    d.line([(854+cos(i*.1)*i*.187,460+sin(i*.1)*i*.187) for i in range(123)],blue,5)
    d.line((944,439,944,463),red,8)
    d.arc((925,444,963,482),-58,238,red,6)
    # Selector legend seen from behind. Leave a clean gap for the actual knob.
    d.ellipse((434,14,515,95),fill='#eef3f5',outline=navy,width=2)
    for i in range(12):
        a = 2*pi*i/12
        d.line([(474+r*sin(a),54-r*cos(a)) for r in (28,37)], red if 4<i<8 else blue, 3)
elif bike == 'kettle':
    # The signwriter at Tuppence only had three colours.
    cream, gilt, enamel = '#fff2ca', '#f9b749', '#3d2518'
    d.ellipse((10,9,502,240),fill=enamel,outline=gilt,width=13)
    d.ellipse((27,25,485,224),outline=cream,width=3)
    word(256,118,'TUPPENCE',78,cream)
    word(256,181,'S T E A M',32,gilt)
    d.polygon([(212,52),(246,49),(256,39),(266,49),(300,52),(266,56),(256,67),(246,56)],gilt)
    d.rounded_rectangle((6,259,115,511),radius=6,fill='#ebd9af',outline=enamel,width=4)
    for i in range(15):
        y = 273 + i*16
        d.line((15,y,64 if i%2 else 96,y), '#b42b1d' if i<3 else enamel, 5 if not i%2 else 3)
    # Two fine warm lines on the black enamel wings.
    m.rectangle((185,269,493,498),body)
    for x in (212,460):
        m.rectangle((x,272,x+6,496),second)
        m.rectangle((x+9,272,x+17,496),accent)
else:
    raise ValueError(bike)
mask.save(here / 'livery_mask.png', optimize=True)
film.save(here / 'livery_decals.webp', lossless=True, method=5)
