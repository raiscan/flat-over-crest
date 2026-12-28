"""Enamel, number boards, the clocks and whatever else is printed on a solo bike. One function each, at the end; the rest is the same for all of them."""
import json, math, shutil, sys
from pathlib import Path
from PIL import Image, ImageDraw
sys.dont_write_bytecode = True
sys.path.insert(0, 'art/cockpit')
from paint import font, CB, CS

bike = sys.argv[1]
here = Path('assets/car') / bike / 'tex'
other = Path('assets/car/flatpack/tex')
for file in other.iterdir():
    if file.name.startswith(('interior_', 'tyre_', 'metal_', 'digits')):
        shutil.copyfile(file, here / file.name)
primary, ivory, accent = '#ff0000', '#00ff00', '#0000ff'
cream, navy, red, green, gold = '#fff2d6', '#102239', '#bd2e1f', '#117852', '#ffb61a'
mask = Image.new('RGB', (1024, 1024), primary)
m = ImageDraw.Draw(mask)
m.rectangle((340, 906, 668, 1024), ivory)
m.rectangle((680, 906, 1024, 1024), accent)
m.rectangle((0, 527, 1024, 880), ivory)
film = Image.new('RGBA', mask.size)
d = ImageDraw.Draw(film)
def word(x, y, text, size, ink, face=CB):
    d.text((x, y), text, fill=ink, anchor='mm', font=font(face, size))
def board(maker, edge, ink):
    """All number boards take the same print, including the player's number."""
    d.rounded_rectangle((529, 13, 1008, 397), radius=38, fill=edge)
    d.rounded_rectangle((542, 26, 995, 384), radius=27, fill='#faf9ed')
    word(769, 72, ' '.join(maker), 53, ink)
def clocks(face, ink, rim, badge, letter, revs, speed):
    """Speed and revs. Draw each face about its spindle. Angles match the two moving pointers."""
    for cx, end, label in [(128, revs, 'x 1000'), (384, speed, 'km/h')]:
        d.ellipse((cx-123, 5, cx+123, 251), fill=face, outline=rim, width=4)
        div = end if end < 100 else end // 20
        for i in range(5 * div + 1):
            angle = -2.27 + 4.54 * i / (5 * div)
            def tick(r):
                return (cx + math.sin(angle)*r, 128 - math.cos(angle)*r)
            col = red if end < 100 and i >= div * 4.3 else ink
            d.line((tick(114), tick(104 if i % 5 else 96)), fill=col, width=3 if i % 5 else 5)
            if not i % 5 and (end >= 100 or i % 10 == 0):
                word(*tick(79), str(round(end*i/(5*div))), 22, col)
        word(cx, 182, label, 22, ink)
        word(cx, 101, letter, 26, badge)
def sheet(colour):
    """the page for the clocks above and one more print below"""
    global panel, d
    panel = Image.new('RGB', (512, 512), colour)
    d = ImageDraw.Draw(panel)

def puddle():
    for dy, colour in [(0, accent), (54, primary), (70, ivory), (215, primary)]:
        m.polygon([(x, y + dy) for x, y in [(-5, 310), (279, 193), (332, 206), (512, 66), (512, 530), (-5, 530)]], colour)
    board('NORRBO', navy, navy)
    word(249, 150, 'NORRBO', 96, cream)
    word(480, 702, 'PUDDLE  JUMPER', 115, navy)
    for i in range(3):
        d.polygon([(64+i*120, 790), (168+i*120, 790), (143+i*120, 818), (39+i*120, 818)], gold)
    word(715, 803, '4 5 0    /    R A I D', 45, navy)
    sheet(navy); clocks(navy, cream, gold, gold, 'N', 12, 200)
    d.rectangle((0, 256, 511, 511), fill='#fff6d2')
    for i, km in enumerate(['81.4', '85.0', '86.7']):
        y = 300 + 83*i
        word(79, y, km, 49, navy)
        d.line((0, y+40, 512, y+40), navy, 4)
        d.ellipse((229, y+21, 244, y+36), navy)
        dx = [39, -43, 0][i]
        d.line((236, y+26, 236, y, 236+dx, y-24), navy, 9)
        d.polygon([(236+dx, y-36), (219+dx, y-12), (253+dx, y-12)], navy)
        word(419, y, ['4 R', '2 L', 'FORD'][i], 40, red)
    for x in [153, 322]:
        d.line((x, 256, x, 512), navy, 4)

def margherita():
    m.rectangle((0, 265, 520, 364), ivory)
    m.rectangle((0, 321, 520, 355), accent)
    board('BRENTA', green, red)
    word(250, 167, 'Brenta', 97, cream)
    for j in [0, 1]:
        for i in range(17):
            x = i * 61
            for y in [542, 806]:
                d.rectangle((x, y+30*j, x+61, y+30*j+30), fill=[red, cream][(i+j)%2])
    word(506, 705, 'P I Z Z A', 185, red)
    for x in [144, 876]:
        d.ellipse((x-68, 642, x+68, 778), red, green, 10)
        d.polygon([(x, 669), (x-60, 640), (x-17, 648), (x-7, 621), (x+9, 647), (x+50, 631), (x+21, 674)], green)
        d.arc((x-46, 665, x+41, 753), 120, 173, cream, 10)
    sheet(cream); clocks(cream, navy, green, red, 'B', 10, 120)
    d.ellipse((2, 258, 254, 510), '#de8d36')
    d.ellipse((12, 268, 244, 500), '#cf4628')
    d.ellipse((19, 275, 237, 493), '#ffce69')
    for i in range(16):
        a, r = i*2.4, 25 * math.sqrt(i)
        x, y = 128 + r*math.cos(a), 384 + r*math.sin(a)
        d.ellipse((x-17, y-17, x+17, y+17), [cream, red, '#fce3a2', red][i%4])
        d.ellipse((x+15, y+6, x+23, y+22), green)
    word(385, 382, 'Margherita', 48, red)

def billycan():
    """Camping enamel: white specks all over the colour, a dark rim, and the maker on the side."""
    seed = 7
    def chance():
        nonlocal seed
        seed = (seed * 16807) % 2147483647
        return seed / 2147483647
    for i in range(1500):
        x, y, r = chance() * 512, chance() * 512, .7 + 2.3 * chance() ** 3
        d.ellipse((x-r, y-r, x+r, y+r), fill=(250, 247, 236, 235))
    board('TANIGAWA', navy, red)
    for x in [170, 860]:
        d.ellipse((x-128, 590, x+128, 820), navy)
        d.ellipse((x-118, 600, x+118, 810), cream)
        for i in range(3):
            d.line([(x-50+50*i+9*math.sin(j*.9+i), 688-j*7) for j in range(10)], red, 9, joint='curve')
        d.rounded_rectangle((x-62, 700, x+46, 782), 14, red)
        d.arc((x+22, 708, x+82, 768), 270, 90, red, 11)
    word(512, 705, 'BILLYCAN', 78, navy)
    sheet(cream); clocks('#101316', cream, '#c9ccd0', gold, 'T', 8, 160)

def conker():
    """Seen from above: a pale patch in the middle of the page, and the grain of the nut running round it.
    Light swirls, not dark ones: the game turns dark ink on dark paint pale, so that lettering can be read."""
    for i in range(34):
        r, light = 104 + 7.4 * i + 3 * math.sin(i * 2.1), 16 + 11 * ((i * 7) % 5)
        edge = [(256 + r*(1 + .05*math.sin(3*a + i*.31))*math.cos(a), 256 + 1.18*r*(1 + .04*math.sin(2*a - i*.23))*math.sin(a)) for a in [math.tau*k/90 for k in range(91)]]
        d.line(edge, fill=(214, 148, 92, light), width=2 + (i * 5) % 4, joint='curve')
    patch = lambda k: [(256 + k*92*(1 + .07*math.sin(5*a))*math.cos(a), 262 + k*108*(1 + .05*math.sin(3*a + 1))*math.sin(a)) for a in [math.tau*i/72 for i in range(72)]]
    d.polygon(patch(1.06), (214, 148, 92, 90)); d.polygon(patch(1), (0, 0, 0, 0)); m.polygon(patch(1), ivory)
    for i in range(26):
        a, r = i * 2.4, 15 * math.sqrt(i)
        d.ellipse((256+r*math.cos(a)-2, 262+1.15*r*math.sin(a)-2, 256+r*math.cos(a)+2, 262+1.15*r*math.sin(a)+2), fill=(120, 84, 48, 120))
    board('KITAMI', '#5b2412', green)
    for x in [150, 874]:
        d.ellipse((x-92, 616, x+92, 800), '#5b2412'); d.ellipse((x-46, 632, x+46, 712), cream)
    word(512, 705, 'CONKER', 118, '#5b2412')
    sheet('#d8c19c'); clocks('#efe4cc', '#2a1208', '#8a5a34', red, 'K', 10, 140)

def mousetrap():
    """Cheese from the side: darker inside the holes, a pale rim where the light catches the edge. The same list of holes is in mousetrap.ts."""
    for high, aft, r in [(.935, -.215, .046), (.888, -.112, .033), (.982, -.126, .027), (.848, -.248, .025), (.925, -.036, .023), (1.014, -.272, .02), (1.016, -.182, .015), (.838, -.17, .017), (.97, -.058, .014)]:
        x, y, k = (.02 + (aft + .32) * 1.05) * 1024, (.02 + (1.08 - high) * 1.05) * 1024, r * 1.05 * 1024
        d.ellipse((x-k*1.08, y-k*1.08, x+k*1.08, y+k*1.08), fill=(255, 226, 130, 255))
        d.ellipse((x-k*.96, y-k*.96, x+k*.96, y+k*.96), fill=(176, 104, 14, 255))
        d.ellipse((x-k*.78, y-k*.7, x+k*.86, y+k*.94), fill=(206, 132, 24, 255))
    board('NORRBO', '#2a2f35', red)
    for x in [150, 874]:
        d.polygon([(x-104, 790), (x+104, 790), (x+104, 640)], '#f0b426')
        for a, b, r in [(50, 742, 21), (-22, 768, 13), (78, 688, 12)]:
            d.ellipse((x+a-r, b-r, x+a+r, b+r), '#a8640e')
    word(512, 705, 'MOUSETRAP', 92, '#2a2f35')
    sheet('#f0b426'); clocks('#14171a', '#f5f2e8', '#9aa2a9', '#f0b426', 'N', 10, 160)

{'puddle': puddle, 'margherita': margherita, 'billycan': billycan, 'conker': conker, 'mousetrap': mousetrap}[bike]()
mask.save(here / 'livery_mask.png', optimize=True)
film.save(here / 'livery_decals.webp', lossless=True, method=5)
panel.save(here / 'dash_col.webp', quality=94, method=5)
(here / 'number.json').write_text(json.dumps([dict(name='bonnet', u=769/1024, v=234/1024, width=.362, height=.231, angle=0, color=[.008, .014, .022])], indent=1), newline='\n')
