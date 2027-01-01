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

def rally_plate(maker, edge, ink):
    """A painted edge, enamel header and four rivets outside the field for the number."""
    d.rounded_rectangle((529, 13, 1008, 397), radius=37, fill=edge)
    d.rounded_rectangle((538, 22, 999, 388), radius=30, fill='#faf8ed')
    d.rounded_rectangle((548, 30, 989, 102), radius=17, fill=edge)
    d.line((552, 108, 986, 108), fill=ink, width=5)
    word(769, 65, ' '.join(maker), 49, cream)
    for x in (563, 975):
        for y in (65, 359):
            d.ellipse((x-9, y-9, x+9, y+9), '#393635')
            d.ellipse((x-7, y-8, x+7, y+6), '#d7d7cb')
            d.line((x-4, y+3, x+4, y-4), '#606056', 3)
    d.line((583, 369, 955, 369), ink, 3)

def sponsor(at, y, z, name, size, ground, letters):
    """Small swatches of the paddock colours used on the works cars."""
    x, h = at(y, z)
    half = round(font(CB, size).getlength(name) * .5) + 3
    d.polygon([(x-half, h-size*.62), (x+half+3, h-size*.62), (x+half, h+size*.62), (x-half-3, h+size*.62)], fill=ground)
    word(x, h-1, name, size, letters)

def band(at, points, width, colour, keyline=None):
    """A painted stripe from its upper edge. Coordinates in the same metres as flank()."""
    upper = [at(y, z) for y, z in points]
    lower = [at(y, z - width) for y, z in points]
    m.polygon(upper + lower[::-1], colour)
    if keyline:
        for side in (upper, lower):
            d.line(side, keyline, 2, joint='curve')

def upholstery(style):
    """Shared seat covers, front to back. Creases, piping and the two rows of topstitching travel with the saddle."""
    leather = Image.new('RGB', (256, 512), '#201e20')
    pen = ImageDraw.Draw(leather)
    if style == 'quilt':
        # Warm leather with a puff at the heart of each lozenge.
        for y in range(512):
            for x in range(256):
                h = min(abs((x + s*y*.5) % 20 - 10) for s in (-1, 1))
                light = round(31 * (min(h, 7)/7)**.48)
                leather.putpixel((x, y), (118 + light, 62 + light, 30 + light))
                if h < .75 and y % 9 < 6:
                    leather.putpixel((x, y), (201, 154, 99))
        thread, shadow = '#edc98e', '#522910'
    else:
        # A seam either side and a darker skirt, with a pale welt on the earlier road bikes.
        pen.rectangle((60, 0, 196, 511), '#28282a')
        if style in ('pleat', 'chestnut'):
            for y in range(512):
                v = 22 + round(31 * abs(math.sin(math.pi*y/32))**.53)
                pen.line((68, y, 188, y), (v+16, v-6, v-15) if style == 'chestnut' else (v, v-1, v))
                if y % 32 == 0:
                    pen.line((68, y, 188, y), '#100e0e', 2)
        else:
            for y in range(2, 512, 5):
                for x in range(68 + y//5 % 2 * 2, 189, 5):
                    pen.rectangle((x, y, x+1, y+1), '#101115')
            for s in (-1, 1):
                for y in range(118, 409, 42):
                    pen.line((128, y+19, 128+s*60, y), '#18191a', 7)
                    pen.line((128, y+23, 128+s*60, y+4), '#34363a', 2)
        thread, shadow = ('#c1a98c', '#0f0e0d') if style != 'sport' else ('#9d9793', '#0e1013')
    for s in (-1, 1):
        x = 128 + s * 62
        pen.line((x, 0, x, 511), shadow, 6)
        pen.line((x+s, 0, x+s, 511), thread if style != 'sport' else shadow, 2)
        for t in (-5, 5):
            for y in range(1, 512, 9):
                pen.line((x+t, y, x+t, y+5), thread, 1)
    # The stitch repeats make lossless WebP smaller than a lossy print.
    leather.save(here / 'saddle_col.webp', lossless=True, method=5)

def instruments(face, ink, rim, badge, style='pleat'):
    """Use the actual dial stops and engine limit from cycle(). The lower half is free for maps or a road book."""
    rpm, speed, limit = map(int, sys.argv[2:5])
    maker = sys.argv[5].upper()
    upholstery(style)
    page = Image.new('RGB', (1024, 512), panel.getpixel((0, 0)))
    draw = ImageDraw.Draw(page)
    for cx, end, rpm_face in [(256, rpm, True), (768, speed, False)]:
        def circle(r, fill, edge=None, width=2):
            draw.ellipse((cx-r, 256-r, cx+r, 256+r), fill, edge, width)
        def print_at(at, text, size, colour, weight=CB):
            draw.text(at, text, anchor='mm', font=font(weight, size), fill=colour)
        def mark(number, radius):
            a = -2.27 + 4.54 * number / end
            return cx + math.sin(a) * radius, 256 - math.cos(a) * radius
        circle(253, '#151619', rim, 5)
        circle(237, face, rim, 2)
        circle(117, face, rim)
        redline = round(limit * .93)
        hot = '#ed4632' if face != '#f2f2ee' else '#a4231b'
        def arc(low, high, colour, width):
            draw.line([mark(low + (high - low) * i / 120, 222) for i in range(121)], colour, width)
        if rpm_face:
            arc(redline, limit, hot, 23)
            arc(limit, end, '#782322', 10)
        else:
            arc(0, end, badge, 4)
        # Divide the whole scale, including the last tick on the 13,000 and 260 faces.
        if rpm_face:
            step = 1000 if end <= 10000 or end % 2000 else 2000
            tick, size = step // 5, 44
        else:
            step = 30 if end >= 300 else 40 if end == 240 else 20
            tick, size = 5, min(39, round(375 * step / end))
        for value in range(0, end + 1, tick):
            main = value % step == 0
            colour = hot if rpm_face and value >= redline else ink
            draw.line([mark(value, 215), mark(value, 185 if main else 202)], colour, 8 if main else 4)
            if main:
                print_at(mark(value, 157), str(value // 1000 if rpm_face else value), size, colour)
        print_at((cx, 182), maker, 32, badge)
        draw.line((cx-51, 210, cx+51, 210), badge, 4)
        print_at((cx, 337), '×1000' if rpm_face else 'km/h', 35, ink, CS)
        circle(32, '#121417', rim, 3)
        if rpm_face:
            print_at((cx, 403), 'RPM', 27, ink)
        else:
            for k in (-1, 0, 1):
                x = cx + 40*k
                draw.ellipse((x-10, 399, x+10, 419), ['#134b37', '#483f22', '#442020'][k+1], rim, 2)
    panel.paste(page.resize((512, 256), Image.LANCZOS), (0, 0))

def billycan():
    """Polished shoulders and low cream and vermilion darts on the blue enamel."""
    for at in flank(-.16, .32, 1.01, .91):
        band(at, [(-.135, .785), (.015, .808), (.18, .815), (.296, .862)], .022, ivory)
        band(at, [(-.135, .76), (.015, .782), (.18, .789), (.296, .836)], .008, accent)
        word(*at(.136, .866), 'TANIGAWA', 40, cream)
        for z, reach in [(.9, .071), (.893, .056)]:
            d.line([at(.136-reach, z), at(.136+reach, z)], cream, 3)
        d.polygon([at(.125, .899), at(.136, .915), at(.147, .899)], red)
    rally_plate('TANIGAWA', navy, red)
    word(512, 705, 'BILLYCAN', 118, navy)
    sheet(cream); instruments('#101316', cream, '#c9ccd0', gold)

def conker():
    """Two fine gold lines round a cream inset. The ends rise with the curve of the tank."""
    for at in flank(-.115, .3, .945, .95):
        def oval(a, b):
            return [at(.105+a*math.cos(t), .825+b*math.sin(t)+.006*math.cos(t)) for t in (math.tau*i/80 for i in range(81))]
        m.polygon(oval(.139, .053), ivory)
        d.line(oval(.148, .061), '#e7bd6f', 3, joint='curve')
        d.line(oval(.139, .053), '#ae7026', 5, joint='curve')
        d.line(oval(.13, .046), '#6a3016', 2, joint='curve')
        word(*at(.105, .829), 'KITAMI', 49, '#461e12')
        for s in (-1, 1):
            d.line([at(.105+s*.026, .802), at(.105+s*.069, .802)], '#a06125', 3)
        word(*at(.105, .801), '174', 17, '#6a3016')
    rally_plate('KITAMI', '#4a1d0e', '#4a1d0e')
    word(512, 705, 'CONKER', 118, '#4a1d0e')
    sheet('#d8c19c'); instruments('#101214', '#f2ead8', '#c9ccd0', '#d88a3a', 'chestnut')

def mousetrap():
    """The two slashes lead into the red and graphite number-board colours."""
    for at in flank(-.112, .32, 1.075, .8):
        for a in (-.022, .005):
            d.polygon([at(a, .834), at(.014+a, .834), at(.084+a, 1.035), at(.07+a, 1.035)], '#22272c')
        mark = [(.042, .865), (.091, .973), (.297, .982), (.283, .932), (.241, .878)]
        d.polygon([at(*q) for q in mark], '#22272c')
        m.polygon([at(*q) for q in [(.038, .857), (.248, .871), (.305, .936), (.241, .839), (.018, .824)]], accent)
        word(*at(.181, .931), 'NORRBO', 42, '#f9f7ed')
        for a in (.16, .185, .21):
            d.line([at(a, .894), at(a+.012, .907)], '#f0b426', 4)
    rally_plate('NORRBO', '#2a2f35', red)
    word(512, 705, 'MOUSETRAP', 92, '#2a2f35')
    sheet('#f0b426'); instruments('#14171a', '#f5f2e8', '#9aa2a9', '#f0b426', 'sport')

def lighthouse():
    """One continuous run of stripes. The narrow right strip supplies the standing tower."""
    def y(z):
        return (.01 + (1.4 - z) * .64) * 1024
    m.rectangle((0, 0, 522, 524), ivory)
    for middle, half in [(.775, .052), (.965, .046), (1.15, .046), (1.335, .046)]:
        m.rectangle((395, y(middle+half), 522, y(middle-half)), primary)
        if middle < 1.3:
            for at in flank(-.22, .59, 1.215, .42):
                band(at, [(-.22, middle+half-.022), (.3, middle+half+.03), (.59, middle+half+.03)], half*2, primary)
    for at in flank(-.22, .59, 1.215, .42):
        word(*at(.262, .985), 'HONCHO', 34, cream)
        for i in range(3):
            d.polygon([at(.017+.024*i, .943), at(.047+.024*i, 1.002), at(.063+.024*i, 1.004), at(.033+.024*i, .945)], gold)
        d.line([at(.098, .832), at(.29, .851), at(.41, .851)], navy, 3)
        word(*at(.206, .886), 'R A I D', 20, navy)
        sponsor(at, .215, .79, 'FERNWICK', 15, navy, gold)
    m.rectangle((522, 402, 1024, 524), ivory)
    m.rectangle((835, 402, 890, 524), primary)
    rally_plate('HONCHO', red, navy)
    word(512, 705, 'LIGHTHOUSE', 150, navy)
    sheet(navy); instruments('#14171a', '#f5f2e8', '#9aa2a9', red, 'sport')
    # The road book: distance, what comes, and a hint.
    d.rectangle((0, 256, 511, 511), fill='#f7f3e6')
    for i, (km, turn, note) in enumerate([('212.4', 40, 'DUNES'), ('218.9', -36, 'WELL'), ('231.0', 0, 'KEEP N')]):
        y0 = 300 + 85*i; word(84, y0, km, 46, navy); d.line((0, y0+42, 512, y0+42), navy, 4); d.line((250, y0+28, 250, y0-2, 250+turn, y0-26), navy, 8); d.polygon([(250+turn, y0-38), (234+turn, y0-14), (266+turn, y0-14)], navy); word(414, y0, note, 34, red)
    for x in (168, 330): d.line((x, 256, x, 512), navy, 4)

def elbows():
    """A low ochre tank stripe edged in ivory and the maker's boxer motif."""
    for at in flank(-.14, .39, 1.09, .73):
        edge = [(-.14, .924), (.044, .969), (.21, .98), (.395, 1.014)]
        band(at, edge, .071, ivory, '#f3e6c4')
        band(at, [(y, z-.083) for y, z in edge], .009, accent)
        word(*at(.132, .939), 'HOLLBACH', 37, '#232d24')
        for sign in (-1, 1):
            for z in (.875, .864, .853):
                d.line([at(.14 + sign*.031, z), at(.14 + sign*(.072 + z-.87), z)], '#f3e6c4', 4)
        word(*at(.14, .864), 'H', 28, '#f3e6c4')
    rally_plate('HOLLBACH', '#2c3426', '#2c3426')
    word(512, 705, 'ELBOWS', 118, '#2c3426')
    sheet('#1a1d18'); instruments('#101210', '#f3e6c4', '#b9bcc0', '#c9a66b')

def carryon():
    """Racing colours carried across the tank and the wide shoulders above the fork."""
    for at in flank(-.17, .82, 1.145, .48):
        edge = [(-.17, .875), (.05, .9), (.25, .912), (.47, .951), (.845, .923)]
        band(at, edge, .25, ivory)
        band(at, edge, .014, accent)
        band(at, [(y, z-.025) for y, z in edge], .005, primary)
        # A winged tank badge and the full name on the fairing.
        x, y = at(.151, .952)
        for s in (-1, 1):
            for j, length in enumerate((55, 45, 35)):
                d.line((x+s*18, y-5+j*6, x+s*length, y-9+j*7), cream, 4)
        d.ellipse((x-18, y-18, x+18, y+18), '#1d4d59', cream, 3)
        word(x, y, 'G', 27, cream)
        word(*at(.578, 1.0), 'GRUMBOLD', 30, cream)
        for a in (.447, .484, .521):
            d.polygon([at(a, .847), at(a+.029, .851), at(a+.089, .911), at(a+.062, .909)], '#d9472b')
        word(*at(.157, .851), 'V  •  2100', 21, '#1d4d59')
        sponsor(at, .637, .873, 'TARN', 17, red, cream)
    rally_plate('GRUMBOLD', '#1d4d59', '#d9472b')
    d.rounded_rectangle((40, 551, 984, 853), radius=29, fill='#f9e7be', outline='#1d4d59', width=14)
    word(512, 652, 'CARRY-ON', 146, '#1d4d59')
    d.line((146, 724, 878, 724), '#d9472b', 12)
    word(512, 783, 'G R U M B O L D', 71, '#1d4d59')
    sheet('#17191b'); instruments('#0f1112', '#efe6d0', '#8a9095', '#d9472b', 'sport')

def organetto():
    """Gilt script band and six silver pipes on wine-red enamel."""
    for at in flank(-.14, .375, .985, .85):
        spine = [(-.115, .854), (.015, .902), (.143, .925), (.283, .937), (.371, .958)]
        band(at, spine, .015, ivory)
        d.line([at(y, z+.006) for y, z in spine], '#f0dcae', 2, joint='curve')
        word(*at(.16, .87), 'SAETTA', 49, '#f7e0a9')
        for i in range(6):
            a = .118 + .016*i
            m.polygon([at(a, .839), at(a+.01, .839), at(a+.01, .818-.003*i), at(a, .818-.003*i)], accent)
        for s in (-1, 1):
            d.line([at(.162+s*.059, .83), at(.162+s*.112, .83)], '#d8b25a', 3)
    m.rectangle((522, 402, 1024, 524), primary)
    for y in (450, 467):
        m.rectangle((522, y, 1024, y+8), ivory)
    rally_plate('SAETTA', '#5a0e18', '#5a0e18')
    word(512, 705, 'ORGANETTO', 128, '#5a0e18')
    sheet('#2a1210'); instruments('#101112', '#f4ecd8', '#cfd2d4', '#d8b25a')

def teaspoon():
    """A blue scallop and fine gilt keyline sweep round the bare silver bowl."""
    for at in flank(-.13, 1.0, .84, .34):
        curve = [(-.12, .653), (.105, .691), (.262, .717), (.45, .71), (.64, .667), (.845, .586), (.996, .49)]
        band(at, curve, .076, ivory)
        band(at, [(y, z-.088) for y, z in curve], .011, accent)
        word(*at(.405, .674), 'KITAMI', 25, cream)
        sponsor(at, .491, .34, 'FERNWICK', 15, navy, gold)
        low = [(-.115, .331), (.205, .262), (.475, .24), (.785, .33), (.993, .435)]
        band(at, low, .013, ivory)
        for i in range(3):
            h = .02 * i
            d.line([at(.705+h, .42), at(.738+h, .483)], '#26407a', 3)
    m.rectangle((522, 402, 1024, 524), primary)
    rally_plate('KITAMI', '#26407a', '#26407a')
    word(512, 705, 'TEASPOON', 128, '#26407a')
    sheet('#17191b'); instruments('#f2f2ee', '#22262a', '#9aa0a6', '#26407a')

def tembo():
    """The white and red bands climb out of the black lower fairing."""
    for at in flank(-.12, .65, 1.07, .47):
        path = [(-.085, .782), (.17, .824), (.38, .876), (.639, .984)]
        band(at, path, .078, ivory)
        band(at, [(y, z-.084) for y, z in path], .064, accent)
        band(at, [(y, z-.156) for y, z in path], .012, ivory)
        d.polygon([at(y, z-.169) for y, z in path] + [at(.635, .574), at(-.085, .574)], '#17181a')
        word(*at(.308, .965), 'HONCHO', 38, '#182233')
        for i in range(3):
            a = .217 + .032*i
            d.line([at(a, .916), at(a + .014, .934)], '#bb2923', 6)
        word(*at(.376, .843), 'T W I N', 18, '#121825')
    x = lambda s: (.53 + (s - .25) * .7) * 1024
    m.rectangle((522, 402, 1024, 524), primary)
    m.rectangle((x(.526), 402, x(.594), 524), ivory)
    m.rectangle((x(.606), 402, x(.666), 524), accent)
    rally_plate('HONCHO', '#3a4045', '#c3221d')
    word(512, 705, 'TEMBO TWIN', 140, '#3a4045')
    sheet('#0b0d0f'); instruments('#0b0d0f', '#eef2f4', '#39424a', '#c3221d', 'sport')

def tabby():
    """An ivory flash and the maker's badge ahead of three raised stripes."""
    for at in flank(.08, .67, .995, .47):
        edge = [(.161, .698), (.318, .736), (.47, .807), (.647, .806)]
        band(at, edge, .045, ivory)
        band(at, [(y, z-.051) for y, z in edge], .01, accent)
        word(*at(.431, .868), 'WADE', 36, '#28190e')
        for i in range(3):
            a = .401 + .024*i
            d.line([at(a, .835), at(a+.014, .849)], '#fff6de', 4)
    rally_plate('WADE', '#5d2c12', '#93461a')
    word(512, 705, 'TABBY', 190, '#5d2c12')
    sheet('#0c0c0d'); instruments('#0c0c0d', '#f4efe6', '#4a3a2c', '#e08a34', 'sport')

def carousel():
    """Deep plum with a gold-edged cream drop. A matching pinstripe follows the tail."""
    for at in flank(-.13, .35, .955, .98):
        drop = [at(y, z) for y, z in [(-.10, .812), (.035, .824), (.134, .822), (.205, .829), (.241, .848), (.252, .877), (.237, .894), (.211, .905), (.185, .906), (.067, .874), (-.1, .832)]]
        m.polygon(drop, ivory)
        d.line(drop + drop[:2], '#e0a63a', 5, joint='curve')
        word(*at(.131, .854), 'GRUMBOLD', 32, '#4d1b45')
        d.line([at(-.095, .804), at(.104, .807), at(.193, .813), at(.241, .829)], '#dca849', 2, joint='curve')
        word(*at(.135, .786), '7 5 0', 18, cream)
    x = lambda w: (.53 + (w + .12) * 1.6) * 1024
    m.rectangle((522, 402, 1024, 524), primary)
    m.rectangle((522, 402, x(0), 524), ivory)
    m.rectangle((x(-.005), 402, x(.004), 524), accent)
    rally_plate('GRUMBOLD', '#4d1b45', '#4d1b45')
    word(512, 705, 'CAROUSEL', 150, '#4d1b45')
    sheet('#17121a'); instruments('#101012', '#f3ead2', '#c9ccd0', '#e0a63a')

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
    for f in (a, c):
        word(*f(.689, .74), 'HONCHO', 21, '#2a1130')
        sponsor(f, .521, .819, 'FERNWICK', 13, navy, gold)
        sponsor(f, .016, .488, 'TARN', 16, red, cream)
        word(*f(-.087, .348), 'V4  GP', 19, cream)
        d.line([f(-.173, .304), f(.012, .313), f(.077, .365)], '#f0492a', 3)
        for y in (.381, .414, .447):
            d.line([f(y, .58), f(y+.048, .618)], '#f0492a', 3)
    for at in on(-.13, .355, 1.02, .98, (.01, .51), .525):
        word(*(x/4 for x in at(.185, .92)), 'HONCHO', 40, '#2a1130')
    rally_plate('HONCHO', '#2a1130', '#f0492a')
    sheet('#141416'); instruments('#0f1012', '#f3efe4', '#8a9095', '#f0492a', 'sport')

def settee():
    """Dark blue over warm silver, a thin line of copper, slots for the hot air. Below the clocks the map on the screen."""
    for s, at in zip((1, -1), flank(.02, .81, .83, .42)):
        edge = [(.02, .382), (.46, .567), (.81, .714)]
        m.polygon([at(*q) for q in edge + [(.81, .25), (.02, .25)]], ivory)
        band(at, edge, .011, accent)
        word(*at(.346, .759), 'HONCHO', 25, '#f6e9da')
        for slot in [[(.200, .655), (.420, .690), (.440, .668), (.225, .628)], [(.265, .600), (.430, .636), (.440, .614), (.285, .578)], [(.305, .545), (.440, .578), (.446, .558), (.318, .526)]]:
            d.polygon([at(*q) for q in slot], '#141517')
    rally_plate('HONCHO', '#1d3350', '#b8652c')
    d.rectangle((0, 528, 1024, 880), '#152237')
    word(512, 691, 'H O N C H O', 198, '#ead7af')
    sheet('#101216'); instruments('#0c0e11', '#eef1f4', '#7d858c', '#e07a35', 'quilt')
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
