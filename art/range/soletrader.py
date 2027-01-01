"""Print the hide of the Plinth, the slate for the number and a little grain on bark and stone."""
from math import atan2, cos, hypot, sin, tau
from pathlib import Path
from random import Random
from PIL import Image, ImageDraw, ImageFilter, ImageOps
import json
import sys
sys.dont_write_bytecode = True
from shed_materials import relief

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
# The two scalloped sides share this piece of the skin. Eight diamonds between
# two lines of ochre line up with the stone toggles at the bottom of the folds.
for y in (870, 972):
    m.rectangle((20, y-7, 271, y+7), gold)
    m.rectangle((20, y-2, 271, y+2), pale)
for j in range(8):
    x = 28 + (j+.5) * 29.44
    m.polygon([(x-14,914),(x,879),(x+14,914),(x,958)], gold)
    m.polygon([(x-7,914),(x,899),(x+7,914),(x,942)], pale)
    d.line((x-2, 890, x+2, 890), ink, 7)
    d.line((x-5, 980, x+5, 980), cream, 3)
mask.save(tex / 'livery_mask.png', optimize=True)
decal.save(tex / 'livery_decals.webp', lossless=True)
(tex / 'number.json').write_text(json.dumps([dict(u=.5, v=.898, width=.247, height=.103, angle=0, color=[.055,.024,.012])], indent=1))

def print_tile(name, height, low, high, strength):
    tile = ImageOps.colorize(height, low, high)
    tile.save(tex / (name + '.webp'), quality=82, method=6)
    relief(tex / (name + '_nrm.jpg'), height.filter(ImageFilter.GaussianBlur(.58)), strength)


# Cross the darker seams with thin quartz veins. The two long limbs are cut
# with the grain, with the splits and saw marks on their ends on another tile.
w = 256
stone, bark, rings = (Image.new('L', (w, w)) for i in range(3))
for x in range(w):
    for y in range(w):
        u, v = x*tau/w, y*tau/w
        fault = 3*u + 2*v + .42*sin(2*u+4*v) + .2*cos(10*u+3*v)
        vein = u - 2*v + .31*cos(7*u) + .104*sin(21*v) + .14*sin(u-11*v)
        flake = 12*cos(6*u-8*v) + 8*sin(11*u-13*v) + rng.randint(-21, 21)
        stone.putpixel((x, y), round(128 + flake + 17*sin(fault) - 45*max(0,sin(fault))**9
                                      + 70*max(0,cos(vein))**67 + 19*sin(7*u+3*v+cos(5*v))))
        knot = 14*v + 1.1*sin(u+5*v) + .73*cos(3*u-v) + .37*sin(6*u+12*v)
        grain = 12*sin(4*v-2*u) + 11*sin(3*knot+.51*cos(7*u)) + rng.randint(-10,10)
        bark.putpixel((x, y), round(139 + grain - 78*max(0,sin(knot))**7 + 37*cos(knot)))
        dx, dy = x-137, y-111
        a = atan2(dy, dx)
        distance = hypot(dx, dy) * (1 + .028*sin(5*a) + .014*sin(9*a))
        growth = .596*distance + .69*sin(.19*distance+a) + .33*cos(5*a)
        rings.putpixel((x, y), round(168 + 19*sin(growth) - 66*max(0,cos(growth))**7
                                    + rng.randint(-12, 12) - max(0, 47-distance)))
for i in range(190):
    x, y = rng.randrange(w), rng.randrange(w)
    radius = rng.choice([1, 1, 2, 3])
    ImageDraw.Draw(stone).ellipse((x, y, x+radius, y+radius), rng.choice([38, 64, 203]))
for a in [.45, 1.76, 3.2, 4.79, 5.68]:
    crack = [(128 + r*cos(a+rng.uniform(-.02, .02)), 128 + r*sin(a+rng.uniform(-.01,.01)))
             for r in range(rng.randrange(40, 94), 140, 9)]
    ImageDraw.Draw(rings).line(crack, 32, 3)
print_tile('grain', stone, '#25313c', '#c2c6c2', .77)
print_tile('bark', bark, '#301916', '#ce8351', 1)
print_tile('rings', rings, '#703419', '#ffd58c', .6)

# Strands run diagonally round each turn of the rope.
rope = Image.new('L', (64, 128))
for x in range(64):
    for y in range(128):
        a = tau * (3*x/64 + 4*y/128)
        rope.putpixel((x,y), round(138 + 41*sin(a) - 44*max(0,cos(a))**5 + 9*cos(4*a)))
relief(tex / 'cord_nrm.jpg', rope, .83)

hide = Image.frombytes('L', (128, 128), rng.randbytes(128*128)).filter(ImageFilter.GaussianBlur(.96))
g = ImageDraw.Draw(hide)
g.rounded_rectangle((9, 11, 119, 117), radius=15, outline=56, width=3)
for i in range(20, 112, 8):
    for j in [10, 117]:
        g.line((i, j, i+4, j), 241, 2)
        g.line((j, i, j, i+4), 241, 2)
print_tile('seat', hide, '#31150e', '#b16639', .65)

# Light passes through radial tool marks on the back of each honey-coloured lens.
eye = Image.new('RGB', (128, 128))
for x in range(128):
    for y in range(128):
        dx, dy = x - 63.5, y - 63.5
        r, a = hypot(dx, dy) / 64, atan2(dy, dx)
        spokes = 22*sin(51*a+3*r) + 16*sin(89*a-r) + 12*cos(22*a)
        light = .54 + .39*cos(8.6*(r-.72)) + spokes/136
        eye.putpixel((x,y), (255, round(142+97*light), round(60+97*light)))
eye.save(tex / 'amber.webp', quality=91)
