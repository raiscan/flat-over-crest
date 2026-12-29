"""Print the hide of the Plinth, the slate for the number and a little grain on bark and stone."""
from math import cos, sin, tau
from pathlib import Path
from random import Random
from PIL import Image, ImageDraw
import json

tex = Path('assets/car/soletrader/tex')
rng = Random(2814)
n = 1024
mask = Image.new('RGB', (n, n), 'red')
decal = Image.new('RGBA', mask.size)
d, m = ImageDraw.Draw(decal), ImageDraw.Draw(mask)
ink, cream, coal = '#532012', '#ffebbb', '#392632'
gold, pale = '#00ff00', '#0000ff'
m.rectangle((0,0,1024,82), gold)
m.rectangle((0,47,1024,62), pale)
for side in [-1, 1]:
    def point(x, y):
        return 512 + x*side, y
    def fill(pen, pts, colour):
        pen.polygon([point(x,y) for x,y in pts], colour)
    # Running stitches in two long rows, with the points of a saw between them.
    for x in range(5, 491, 48):
        fill(m, [(x,82), (x+23,120), (x+48,82)], gold)
        fill(m, [(x+12,82), (x+23,100), (x+36,82)], pale)
    fill(m, [(430,0), (510,0), (510,797), (390,797), (430,561)], gold)
    for j in range(19):
        y = 112+j*24
        fill(m, [(429,y), (429,y+25), (384,y+13)], gold)
        fill(m, [(444,y), (488,y+13), (444,y+22)], pale)
        d.line((point(467,y), point(467,y+12)),ink,3)
    for j in range(5):
        x=36+72*j
        fill(m, [(x,642),(x+32,737),(x+64,642),(x+32,695)], gold)
    fill(m,[(0,778),(252,730),(510,778),(510,821),(0,821)],gold)
    fill(m,[(0,788),(252,755),(510,788),(510,797),(252,770),(0,797)],pale)
    # Two hand-stamped soles. The left is already a stride ahead.
    def print_foot(x, y, scale):
        def toe(cx,cy,r):
            for k,colour in [(r+2.5,gold),(r,pale)]:
                a,b=point(x+scale*cx, y+scale*cy)
                m.ellipse((a-k*scale,b-k*scale,a+k*scale,b+k*scale),colour)
        pts=[(-46,-22),(-51,-54),(-36,-70),(-5,-79),(26,-68),(44,-51),(42,-12),
             (29,32),(27,76),(11,94),(-16,94),(-28,74),(-24,51),(-16,31),(-21,6)]
        fill(m,[(x+a*scale,y+b*scale) for a,b in pts],gold)
        fill(m,[(x+a*scale*.83,y+b*scale*.89) for a,b in pts],pale)
        for t in [(-46,-103,20),(-8,-114,15),(22,-107,12),(46,-90,10),(62,-66,8)]:
            toe(*t)
    print_foot(159, 375+side*48, 1.16)
    for k in range(3):
        x=269+k*27
        fill(m,[(x-18,381),(x+4,226+k*29),(x+5,334),(x-6,451)], gold if k else pale)
    for j in range(260):
        x,y=rng.randrange(10,482),rng.randrange(84,783)
        d.line((point(x,y),point(x+rng.randrange(-8,9),y+3)),(70,25,7,53),rng.randrange(1,4))
# Reserve the foot of the picture for a chipped strip of pale slate.
d.rectangle((284,817,740,1024),'#dbc5a1')
for _ in range(380):
    x,y=rng.randint(300,724),rng.randint(822,1019)
    grey=rng.randint(155,230)
    d.line((x,y,x+rng.randint(2,12),y-3),(grey,grey-11,grey-28),rng.randint(1,3))
d.rounded_rectangle((355,853,669,985),13,'#e8d5b7',ink,5)
d.rounded_rectangle((362,860,662,978),11,None,'#ab906e',2)
mask.save(tex / 'livery_mask.png', optimize=True)
decal.save(tex / 'livery_decals.webp', lossless=True)
(tex / 'number.json').write_text(json.dumps([dict(u=.5, v=.898, width=.247, height=.103, angle=0, color=[.055,.024,.012])], indent=1))

# Tile both ways. The bark is cut in the direction of the trunk.
for name in ['grain','bark']:
    w=256
    f=Image.new('L',(w,w))
    for x in range(w):
        for y in range(w):
            u,v=x*tau/w,y*tau/w
            if name=='grain':
                c=203+11*sin(7*u+3*v+cos(5*v))+7*cos(6*u-8*v)+rng.randrange(-20,21)
            else:
                a=19*v+.9*sin(u+5*v)+.8*cos(3*u-v)+.39*sin(6*u+12*v)
                c=204+12*sin(4*v-2*u)-62*max(0,sin(a))**7+24*cos(a)+rng.randrange(-11,12)
            f.putpixel((x,y),round(c))
    # The game takes the whole colour from the picture. Leave the material itself white.
    tint = (.568, .605, .658) if name == 'grain' else (.654, .385, .223)
    coloured = Image.merge('RGB', tuple(f.point([round(i*k) for i in range(256)]) for k in tint))
    coloured.save(tex / (name+'.webp'),quality=76,method=6)
