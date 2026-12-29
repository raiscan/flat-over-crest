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
def clocks(face, ink, rim, badge, letter, revs, speed, what='x 1000'):
    """Speed and revs. Draw each face about its spindle. Angles match the two moving pointers."""
    for cx, end, label in [(128, revs, what), (384, speed, 'km/h')]:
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

def flank(back, front, top, k):
    """Where a place on the side of a tank lies on the page, ahead and up: first the right side, then the left. The same as in bodywork.ts."""
    return (lambda y, z: ((.01 + (y - back) * k) * 1024, (.006 + (top - z) * k) * 1024)), (lambda y, z: ((.01 + (front - y) * k) * 1024, (.258 + (top - z) * k) * 1024))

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
    """Blue, and the maker's name on each side of the tank."""
    for x, y in ((317, 134), (194, 441)): word(x, y, 'TANIGAWA', 23, cream)
    board('TANIGAWA', navy, red)
    word(512, 705, 'BILLYCAN', 118, navy)
    sheet(cream); clocks('#101316', cream, '#c9ccd0', gold, 'T', 8, 160)

def conker():
    """Deep brown gloss, a cream panel with a fine gold line on each side of the tank."""
    for at in flank(-.115, .3, .945, .95):
        oval = [at(.1 + .125*math.cos(a), .826 + .047*math.sin(a) + .05*math.cos(a)*.125) for a in [math.tau*i/80 for i in range(80)]]
        m.polygon(oval, ivory); d.line(oval + oval[:2], gold, 5, joint='curve'); word(*at(.1, .827), 'KITAMI', 46, '#4a1d0e')
    board('KITAMI', '#4a1d0e', '#4a1d0e')
    word(512, 705, 'CONKER', 118, '#4a1d0e')
    sheet('#d8c19c'); clocks('#101214', '#f2ead8', '#c9ccd0', '#d88a3a', 'K', 10, 140)

def mousetrap():
    """Yellow plastic with two black slashes and the maker's name, as on anything that raced in those years."""
    for at in flank(-.112, .32, 1.075, .8):
        for a in (.0, .034): d.polygon([at(-.005 + a, .84), at(.012 + a, .84), at(.082 + a, 1.05), at(.065 + a, 1.05)], '#22272c')
        word(*at(.196, .935), 'NORRBO', 45, '#22272c')
    board('NORRBO', '#2a2f35', red)
    word(512, 705, 'MOUSETRAP', 92, '#2a2f35')
    sheet('#f0b426'); clocks('#14171a', '#f5f2e8', '#9aa2a9', '#f0b426', 'N', 13, 140)

def lighthouse():
    """Bands by height, for the tank and the fairing. The strip beside them is the tail."""
    y = lambda up: (.01 + (1.4 - up) * .64) * 1024
    m.rectangle((0, 0, 522, 524), ivory)
    for middle, half in [(.775, .052), (.965, .046), (1.150, .046), (1.335, .046)]:
        m.rectangle((0, y(middle + half), 522, y(middle - half)), primary)
    m.rectangle((522, 402, 1024, 524), ivory); m.rectangle((835, 402, 890, 524), primary)
    board('HONCHO', red, navy)
    word(512, 705, 'LIGHTHOUSE', 150, navy)
    sheet(navy); clocks('#14171a', '#f5f2e8', '#9aa2a9', red, 'H', 10, 200)
    # The road book: distance, what comes, and a hint.
    d.rectangle((0, 256, 511, 511), fill='#f7f3e6')
    for i, (km, turn, note) in enumerate([('212.4', 40, 'DUNES'), ('218.9', -36, 'WELL'), ('231.0', 0, 'KEEP N')]):
        y0 = 300 + 85*i; word(84, y0, km, 46, navy); d.line((0, y0+42, 512, y0+42), navy, 4); d.line((250, y0+28, 250, y0-2, 250+turn, y0-26), navy, 8); d.polygon([(250+turn, y0-38), (234+turn, y0-14), (266+turn, y0-14)], navy); word(414, y0, note, 34, red)
    for x in (168, 330): d.line((x, 256, x, 512), navy, 4)

def elbows():
    """A pinstriped band along the tank, rising to the front."""
    for s, at in zip((1, -1), flank(-.14, .39, 1.09, .73)):
        m.polygon([at(*q) for q in [(-.2, .908), (.10, .958), (.45, 1.003), (.45, .955), (.10, .905), (-.2, .868)]], ivory)
        for up in (.0115, -.062):
            d.line([at(y, z + up) for y, z in [(-.2, .908), (.10, .958), (.45, 1.003)]], '#f3e6c4', 3)
        word(*at(.13, .935), 'HOLLBACH', 27, '#2c3426')
    board('HOLLBACH', '#2c3426', '#2c3426')
    word(512, 705, 'ELBOWS', 118, '#2c3426')
    sheet('#1a1d18'); clocks('#101210', '#f3e6c4', '#b9bcc0', '#c9a66b', 'H', 10, 180)

def carryon():
    """Two-tone: teal above, cream below, a red line between. The nose uses the same page as the tank, a little higher up in the air."""
    for s, at in zip((1, -1), flank(-.17, .82, 1.145, .48)):
        edge = [(-.3, .885), (.05, .912), (.25, .938), (.45, .958), (.9, .925)]
        m.polygon([at(*q) for q in edge + [(.9, .645), (-.3, .645)]], ivory); d.line([at(*q) for q in edge], '#d9472b', 5, joint='curve')
        word(*at(.17, .975), 'GRUMBOLD', 26, cream)
    board('GRUMBOLD', '#1d4d59', '#d9472b')
    word(512, 705, 'CARRY-ON', 140, '#1d4d59')
    sheet('#17191b'); clocks('#0f1112', '#efe6d0', '#8a9095', '#d9472b', 'G', 8, 300)

def organetto():
    """A gold line along the tank with the maker's name below it, as thin as a hair on both edges."""
    for s, at in zip((1, -1), flank(-.14, .375, .985, .85)):
        m.polygon([at(*q) for q in [(.03, .899), (.4, .936), (.4, .954), (.03, .917)]], ivory)
        word(*at(.17, .872), 'SAETTA', 40, '#f0dcae')
    m.rectangle((522, 402, 1024, 524), primary); m.rectangle((522, 455, 1024, 470), ivory)
    board('SAETTA', '#5a0e18', '#5a0e18')
    word(512, 705, 'ORGANETTO', 128, '#5a0e18')
    sheet('#2a1210'); clocks('#101112', '#f4ecd8', '#cfd2d4', '#d8b25a', 'S', 10, 260)

def teaspoon():
    """Bare metal with one thin blue line from the nose to the tail end."""
    for s, at in zip((1, -1), flank(-.13, 1.0, .84, .34)):
        d.line([at(*q) for q in [(-.13, .655), (.2, .70), (.5, .66), (.8, .565), (1.0, .47)]], '#26407a', 5, joint='curve')
        word(*at(.33, .735), 'KITAMI', 25, '#26407a')
    m.rectangle((522, 402, 1024, 524), primary)
    board('KITAMI', '#26407a', '#26407a')
    word(512, 705, 'TEASPOON', 128, '#26407a')
    sheet('#17191b'); clocks('#f2f2ee', '#22262a', '#9aa0a6', '#26407a', 'K', 18, 180)

def tembo():
    """Grey, with two narrow bands that climb towards the front, a white one and a red one, and black below them. The strip beside it is the panel under the seat."""
    for at in flank(-.12, .65, 1.07, .47):
        band = lambda low, high: [at(y, b + .3 * (y - .1)) for y, b in ((-.15, low), (.7, low), (.7, high), (-.15, high))]
        m.polygon(band(.766, .834), ivory); m.polygon(band(.698, .758), accent); d.polygon([at(*q) for q in ((-.15, .615), (.7, .87), (.7, .555), (-.15, .555))], '#17181a')
        word(*at(.405, .985), 'HONCHO', 34, '#eceae4')
    x = lambda s: (.53 + (s - .25) * .7) * 1024
    m.rectangle((522, 402, 1024, 524), primary); m.rectangle((x(.526), 402, x(.594), 524), ivory); m.rectangle((x(.606), 402, x(.666), 524), accent)
    board('HONCHO', '#3a4045', '#c3221d')
    word(512, 705, 'TEMBO TWIN', 140, '#3a4045')
    sheet('#0b0d0f'); clocks('#0b0d0f', '#eef2f4', '#39424a', '#c3221d', 'H', 10, 240)

def tabby():
    """Ginger. The stripes are drawn on the bike itself (tabby.ts), where they stay sharp."""
    board('WADE', '#5d2c12', '#93461a')
    word(512, 705, 'TABBY', 190, '#5d2c12')
    sheet('#0c0c0d'); clocks('#0c0c0d', '#f4efe6', '#4a3a2c', '#e08a34', 'W', 12, 260)

def carousel():
    """Deep plum. On the tank a cream drop with a gold line round it, on the tail the same gold line with cream below."""
    for at in flank(-.13, .35, .955, .98):
        drop = [at(y, z) for y, z in [(-.2, .812), (.04, .824), (.165, .848), (.225, .874), (.238, .888), (.224, .9), (.19, .903), (.06, .873), (-.2, .832)]]
        m.polygon(drop, ivory); d.line(drop + drop[:2], gold, 7, joint='curve'); word(*at(.12, .864), 'GRUMBOLD', 22, '#4d1b45')
    x = lambda w: (.53 + (w + .12) * 1.6) * 1024
    m.rectangle((522, 402, 1024, 524), primary); m.rectangle((522, 402, x(0), 524), ivory); m.rectangle((x(-.005), 402, x(.004), 524), accent)
    board('GRUMBOLD', '#4d1b45', '#4d1b45')
    word(512, 705, 'CAROUSEL', 150, '#4d1b45')
    sheet('#17121a'); clocks('#101012', '#f3ead2', '#c9ccd0', '#e0a63a', 'G', 10, 220)

def longweekend():
    """A teardrop on the tank, which lies along the frame. The strip beside it is the canvas of the chair, seen from the left to the right."""
    m.rectangle((522, 402, 1024, 524), ivory)
    for i in range(1, 11, 2): m.rectangle((.52*1024 + 471*i/11, 402, .52*1024 + 471*(i+1)/11, 524), accent)
    for s, at in zip((1, -1), flank(-.37, .02, 1.2, .69)):
        place = lambda a, b: at(-.17 + .87*a, .985 + .492*a + 1.1*b)
        drop = [place(-.02 + .15*math.cos(t) - .03*math.cos(2*t), .012 + (.036 + .014*math.cos(t))*math.sin(t)) for t in [math.tau*i/60 for i in range(60)]]
        m.polygon(drop, ivory); d.line(drop + drop[:1], '#d9472b', 5, joint='curve')
        text = Image.new('RGBA', (260, 60)); ImageDraw.Draw(text).text((130, 30), 'Weekend', fill='#d9472b', anchor='mm', font=font(CB, 34))
        turned = text.rotate(math.degrees(math.atan(.566)) * s, expand=True, resample=Image.BICUBIC); x, y = place(0, .012); film.alpha_composite(turned, (round(x - turned.width/2), round(y - turned.height/2)))
    board('GRUMBOLD', '#2c6f86', '#d9472b')
    word(512, 705, 'LONG  WEEKEND', 118, '#2c6f86')
    sheet('#f6e7c1'); clocks('#fff6dc', '#2c4a55', '#c9ccd0', '#d9472b', 'G', 7, 180)

def fullenglish():
    """The label of a tin of beans: it goes round the tank, so it is squashed here. First the right side, from the top to the bottom, then the left."""
    for y0 in (.006, .258):
        def tin(wide, high, paint):
            """draws at one and a half pixels a millimetre and squashes it"""
            page = Image.new('RGBA', (722, 792)); paint(ImageDraw.Draw(page)); film.alpha_composite(page.resize((481, 250), Image.LANCZOS), (10, round(y0*1024)))
        def art(e):
            e.ellipse((361-200, 396-165, 361+200, 396+165), fill='#f4ead2', outline='#e8b43a', width=9)
            for x in (10, 672): e.rectangle((x, 0, x+40, 792), fill='#f4ead2')
            for x in (62, 654): e.rectangle((x, 0, x+6, 792), fill='#e8b43a')
            e.text((361, 160), 'BEANS', fill='#ffe9a8', anchor='mm', font=font(CB, 118)); e.text((361, 640), 'WADE  No. 3', fill='#f4ead2', anchor='mm', font=font(CB, 62))
        tin(722, 792, art)
    board('WADE', '#24513a', '#24513a')
    word(512, 705, 'FULL  ENGLISH', 118, '#24513a')
    sheet('#f4ead2'); clocks('#fbf6ea', '#24513a', '#24513a', '#c8501e', 'W', 7, 220)

def boilwash():
    """White goods: a seam, a blue strip along the bottom, and what every machine says on its front."""
    for s, at in zip((1, -1), flank(-.5, .97, 1.03, .27)):
        m.polygon([at(*q) for q in [(-.5, .186), (.42, .204), (.42, .248), (-.5, .23)]], ivory)
        d.line([at(*q) for q in [(-.02, .70), (.75, .73)]], '#9aa3a8', 3); word(*at(.28, .615), 'NORRBO', 30, '#3b444b')
    board('NORRBO', '#3f7fb0', '#2a2f35')
    word(512, 705, 'BOIL  WASH', 128, '#3f7fb0')
    sheet('#e8ebec'); clocks('#f7f8f8', '#2a2f35', '#9aa3a8', '#3f7fb0', 'N', 13, 320)

def candles():
    board('KITAMI', navy, navy)
    word(512, 705, "FOUR CANDLES", 115, navy)
    sheet('#11161a'); clocks('#12171c', cream, '#929ca2', red, 'K', 12, 160)

def six():
    board('SAETTA', navy, navy)
    m.polygon([(0, 527), (280, 527), (76, 879), (0, 879)], accent)
    m.polygon([(1024, 527), (1024, 879), (798, 879), (978, 527)], primary)
    word(523, 709, "HIT FOR SIX", 154, navy)
    word(252, 315, "SAETTA", 109, cream)
    word(250, 431, "1400   •   24V", 64, gold)
    sheet('#11161a'); clocks('#12171c', cream, '#929ca2', red, 'S', 16, 280)

def bog():
    board('HONCHO', navy, navy)
    word(512, 705, "BOG STANDARD", 115, navy)
    sheet('#11161a'); clocks('#12171c', cream, '#929ca2', red, 'H', 9, 160)

def collie():
    board('WADE', navy, navy)
    word(512, 705, "THAT'LL DO", 115, navy)
    sheet('#11161a'); clocks('#12171c', cream, '#929ca2', red, 'W', 8, 120)

def buspass():
    # The same dyed wool going each way. Half the warp shows through the weft.
    cloth = Image.new('RGB', (256, 256))
    def yarn(t):
        u = t % 48
        return (235, 194, 96) if u == 18 else (252, 229, 207) if 39 <= u < 41 else (18, 42, 54) if u < 12 or 15 <= u < 21 else (172, 27, 41)
    cloth.putdata([tuple((x + y) // 2 for x, y in zip(yarn(a), yarn(b))) for a in range(256) for b in range(256)])
    cloth.save(here / 'rug.webp', quality=96)

    board('TUPPENCE', navy, navy)
    word(512, 705, "BUS PASS", 115, navy)
    sheet('#11161a'); clocks('#12171c', cream, '#929ca2', red, 'T', 12, 160)

def kettle():
    """Hardly any paint on it: the frame, and brass clocks for the steam and the speed."""
    board('TUPPENCE', '#5a3214', '#5a3214')
    word(512, 705, 'KETTLE', 128, '#5a3214')
    sheet('#b8803a'); clocks('#f6efdc', '#2a1a10', '#8a5a20', '#a8321c', 'T', 14, 100, 'bar')

def toaster():
    """Aubergine and bone with a thin line of vermilion between them. Drawn four times too large, so that the slanting edges come out smooth."""
    big = Image.new('RGB', (4096, 4096), primary); b = ImageDraw.Draw(big)
    def on(back, front, top, k, u, v):
        return (lambda y, z: ((u[0] + (y-back)*k)*4096, (v + (top-z)*k)*4096)), (lambda y, z: ((u[1] + (front-y)*k)*4096, (v + (top-z)*k)*4096))
    def edged(at, shape, k, inside=ivory):
        way = [at(*q) for q in shape]; b.line(way + way[:2], accent, round(.024*k*4096), joint='curve'); b.polygon(way, inside)
    a, c = flank(-.49, .98, .99, .28); big_flank = [lambda y, z, f=f: tuple(4*x for x in f(y, z)) for f in (a, c)]
    for at in big_flank:
        edged(at, [(-.60, .060), (.080, .120), (.300, .330), (.420, .360), (.800, .620), (1.05, .620), (1.05, .800), (.560, .790), (.250, .520), (0, .300), (-.60, .175)], .28)
    b.rectangle((0, 4*516, 4096, 4*882), primary)
    for at in on(-.13, .355, 1.02, .98, (.01, .51), .525):
        edged(at, [(-.20, .800), (.05, .800), (.20, .880), (.42, .930), (.42, .990), (.16, .965), (.02, .875), (-.20, .860)], .5)
    b.rectangle((4*1010, 4*516, 4096, 4*882), primary); b.rectangle((4*522, 4*402, 4096, 4*518), primary)
    for at in on(-.97, -.435, 1.07, .43, (.52, .76), .397):
        b.line([at(-.77, .979), at(-1.0, 1.025)], accent, round(.012*.43*4096))
    mask.paste(big.resize((1024, 1024), Image.LANCZOS)); m.rectangle((0, 906, 338, 1024), primary); m.rectangle((340, 906, 668, 1024), ivory); m.rectangle((680, 906, 1024, 1024), accent)
    for at in on(-.97, -.435, 1.07, .43, (.52, .76), .397):
        d.polygon([tuple(x/4 for x in at(*q)) for q in [(-.560, .858), (-.560, .930), (-.755, 1.000), (-.755, .945)]], '#f4f2ea')
    for f in (a, c): word(*f(.70, .757), 'HONCHO', 17, '#2a1130')
    board('HONCHO', '#2a1130', '#f0492a')
    sheet('#141416'); clocks('#0f1012', '#f3efe4', '#8a9095', '#f0492a', 'H', 14, 330)

def settee():
    """Dark blue over warm silver, a thin line of copper, slots for the hot air. Below the clocks the map on the screen."""
    for s, at in zip((1, -1), flank(.02, .81, .83, .42)):
        m.polygon([at(*q) for q in [(-.1, .332), (.9, .752), (.9, .254), (-.1, .254)]], ivory)
        for slot in [[(.200, .655), (.420, .690), (.440, .668), (.225, .628)], [(.265, .600), (.430, .636), (.440, .614), (.285, .578)], [(.305, .545), (.440, .578), (.446, .558), (.318, .526)]]:
            d.polygon([at(*q) for q in slot], '#141517')
    board('HONCHO', '#1d3350', '#b8652c')
    sheet('#101216'); clocks('#0c0e11', '#eef1f4', '#7d858c', '#e07a35', 'H', 7, 240)
    d.rectangle((0, 256, 511, 511), fill='#18222c')
    for land in [[(0, 256), (190, 256), (150, 340), (60, 370), (0, 350)], [(330, 511), (360, 430), (450, 400), (511, 420), (511, 511)]]: d.polygon(land, '#22402f')
    d.line([(0, 430), (120, 420), (210, 455), (330, 360), (511, 330)], '#2f6d9a', 16, joint='curve')
    for road in [[(40, 256), (90, 330), (80, 430), (150, 511)], [(300, 256), (330, 320), (420, 340), (470, 511)]]: d.line(road, '#6d7881', 7, joint='curve')
    way = [(256, 511), (250, 452), (214, 410), (226, 356), (292, 326), (300, 256)]; d.line(way, '#0c0e11', 26, joint='curve'); d.line(way, '#f08a3c', 17, joint='curve')
    d.polygon([(250, 424), (228, 474), (250, 462), (272, 474)], '#ffffff'); d.rounded_rectangle((372, 270, 498, 322), radius=10, fill='#0c0e11'); word(435, 296, 'A 7', 34, '#ffffff')

def secondwind():
    board('TUPPENCE', '#30261d', '#663014')
    sheet('#202020')

{'secondwind': secondwind, 'puddle': puddle, 'margherita': margherita, 'billycan': billycan, 'conker': conker, 'mousetrap': mousetrap, 'lighthouse': lighthouse, 'elbows': elbows, 'carryon': carryon, 'organetto': organetto, 'teaspoon': teaspoon, 'longweekend': longweekend, 'fullenglish': fullenglish, 'boilwash': boilwash, 'kettle': kettle, 'toaster': toaster, 'settee': settee, 'tembo': tembo, 'tabby': tabby, 'carousel': carousel, 'buspass': buspass, 'collie': collie, 'bog': bog, 'candles': candles, 'six': six}[bike]()
mask.save(here / 'livery_mask.png', optimize=True)
film.save(here / 'livery_decals.webp', lossless=True, method=5)
panel.save(here / 'dash_col.webp', quality=94, method=5)
(here / 'number.json').write_text(json.dumps([dict(name='bonnet', u=769/1024, v=234/1024, width=.362, height=.231, angle=0, color=[.008, .014, .022])], indent=1), newline='\n')
