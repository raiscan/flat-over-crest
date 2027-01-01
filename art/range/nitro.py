"""The two faces and the print on the rail and the sandal."""
import math
import sys
from random import Random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

tex = Path('assets/car') / sys.argv[1] / 'tex'
def font(n, face='FiraSansCondensed-Bold'):
    return ImageFont.truetype('/usr/share/fonts/TTF/' + face + '.ttf', n)

ink = '#131625'
rail = sys.argv[1]=='longstory'
trim = '#f1b63d' if rail else '#48dacc'
dial = Image.new('RGB', (512,512), ink)
d = ImageDraw.Draw(dial)
d.ellipse((19,19,493,493),outline=trim,width=3)
d.arc((21,21,491,491), 270*6.9/8-225, 45, '#ee3925', 36)
for i in range(41):
    a = (i/40-.5)*math.pi*1.5
    def pt(r): return (256+math.sin(a)*r,256-math.cos(a)*r)
    d.line([pt(193 if i%5==0 else 211),pt(235)],'#fff7e3',8 if i%5==0 else 4)
    if i%5==0: d.text(pt(161),str(i//5),'#fff7e3',font(60),anchor='mm')
d.text((256,196),'CORRAN' if rail else 'PARLOUR',trim,font(31,'FiraSans-HeavyItalic'),anchor='mm')
d.text((256,329),'×1000','#fff7e3',font(30),anchor='mm')
d.text((256,364),'RPM',trim,font(23),anchor='mm')
# The wheel boss takes the unused corner outside the dial.
d.ellipse((4,4,68,68),'#701e1f' if rail else '#073566',trim,4)
if rail:
    d.text((36,35),'2B','#fff7e3',font(34),anchor='mm')
else:
    d.ellipse((17,17,55,55),'#ffca30')
    for y in [35,41,47,53]:
        d.line((15,y,57,y),'#073566',3)

def label(page, box, word, colour, face='FiraSansCondensed-Bold'):
    x,y,w,h = box
    f = font(160, face)
    l,t,r,b = f.getbbox(word)
    letters = Image.new('L',(r-l,b-t))
    ImageDraw.Draw(letters).text((-l,-t),word,255,f)
    page.paste(colour,(x,y,x+w,y+h),letters.resize((w,h), Image.Resampling.LANCZOS))

paper, scarlet, gilt = '#fff7e2','#bf1521','#eca52b'

# The other two corners outside the dial hold the legends above the switches.
for x, names in [(4,('AIR','OIL','CUT')), (408,('IGN','FUEL','FAN'))]:
    for i,word in enumerate(names):
        at = x+34*i
        d.rectangle((at,478,at+30,500),scarlet if word in ('CUT','IGN') else '#2c3a49')
        label(dial,(at+3,482,25,15),word,paper)
dial.save(tex/'dial.webp',quality=96)

# A strip round the whole slick. The upper half is the inside wall, the middle is scrubbed by the runway.
rubber = Image.new('RGB',(1024,256),'#29292d')
d = ImageDraw.Draw(rubber)
for y in range(24,232):
    light = round(40-9*math.exp(-((y-128)/28)**2)+1.7*math.sin(y*2.4))
    d.line((0,y,1024,y),(light,light,light+3))
for y in [24,32,94,101,155,162,220,230,237]:
    d.line((0,y,1024,y),'#17181c',3)
    d.line((0,y+2,1024,y+2),'#3f3e42',2)
for x in range(-8,1024,8):
    d.line((x,165,x+9,216),'#343438',2)
for x, name, w in [(256,'TARN',192),(768,'NITRO',215)]:
    label(rubber,(x-w//2,170,w,41),name,'#e5d7ac','FiraSans-HeavyItalic')
    for side in [-1,1]:
        a = x+side*(w//2+14)
        for h in [179,190,201]:
            d.polygon([(a,h-3),(a+side*(64-abs(h-190)*2),h),(a,h+3)],'#cca45d')
for x in [0,512]:
    d.ellipse((x+36,185,x+45,204),'#e9ad34')
    d.line((x+53,175,x+58,206),'#ede0ba',4)
rng = Random(21)
for _ in range(1750):
    x,y = rng.randrange(1024),rng.randrange(167,215)
    d.line((x,y,x+rng.randrange(1,4),y),'#363435')
rubber.save(tex/'slick.webp',quality=86,method=6)

def makers_plate(sheet, name, paint):
    d = ImageDraw.Draw(sheet)
    y = sheet.height-102
    d.rectangle((0,y-7,511,y+95),paint)
    for x in [25,414]:
        for j in [-1,0,1]:
            d.line((x,y+44+13*j,x+73,y+44+13*j),gilt,6)
    label(sheet,(113,y+14,286,60),name,paper,'FiraSans-HeavyItalic')

if sys.argv[1] == 'longstory':
    # Two halves on separate lines of the sheet so the close view gets two thousand dots per side.
    page = Image.new('RGB',(1024,1024),paper)
    d = ImageDraw.Draw(page)
    for row, text in enumerate(['ONCE UPON A TIME THERE WAS', 'A CORNER. NOBODY TOOK IT.',
                                'IT WAS A DARK AND STORMY NIGHT.', 'IT ONLY LASTED SIX SECONDS.']):
        y = row*176
        for a in [12,164]:
            d.line((0,y+a,1024,y+a),gilt,4)
            d.line((0,y+a+(-6 if a>100 else 6),1024,y+a+(-6 if a>100 else 6)),scarlet,2)
        if row%2 == 0:
            d.rounded_rectangle((16,y+25,139,y+151),9,scarlet,ink,3)
            d.rounded_rectangle((22,y+31,133,y+145),6,outline=gilt,width=3)
            for a in [35,119]:
                for b in [42,134]:
                    d.polygon([(a,y+b-6),(a+5,y+b),(a,y+b+6),(a-5,y+b)],paper)
            label(page,(33 if row==0 else 50,y+43,88 if row==0 else 55,91),text[0],gilt,'DejaVuSerif-Bold')
            label(page,(148,y+46,861,84),text[1:],ink)
        else:
            label(page,(14,y+46,984,84),text,ink)
    # Rolled gilt stamp in the yellow lacquer on the two upper flats.
    claret = '#701e1f'
    d.rectangle((0,708,1024,909),'#ffb810')
    for y in [726,890]:
        d.line((0,y,1024,y),scarlet,8)
        d.line((0,y,1024,y),claret,2)
    d.rounded_rectangle((39,754,242,862),24,claret)
    label(page,(53,779,175,58),'CORRAN',paper,'FiraSans-HeavyItalic')
    label(page,(307,768,483,84),'LONG STORY','#ffe979','DejaVuSerif-Bold')
    label(page,(307,764,483,84),'LONG STORY',claret,'DejaVuSerif-Bold')
    for x in [275,822]:
        d.polygon([(x,772),(x+14,808),(x,844),(x-14,808)],scarlet)
    d.ellipse((855,748,985,868),claret)
    label(page,(877,773,86,70),'2B',paper)
    makers_plate(page,'CORRAN',claret)
    page.save(tex/'story.webp',quality=95,method=6)

    # A two-colour woodcut across the gutter, from moonrise to dawn.
    page = Image.new('RGB',(1024,512),paper)
    d = ImageDraw.Draw(page)
    for x in range(60):
        k = round(48*(1-x/60)**2)
        for at in [511-x,512+x]:
            d.line((at,0,at,512),(255-k,247-k,226-k))
    for i, (title, lines) in enumerate([
            ('LONG STORY',['It was a dark and stormy night.', 'A pencil set off down the road.', 'It drew a long, straight line.']),
            ('THE END',['The sun was up when it stopped.', 'It had used up all its lead.', 'The trip took six seconds.'])]):
        x = i*512
        for gap, colour in [(22,claret),(28,gilt)]:
            d.rectangle((x+gap,gap,x+511-gap,511-gap),outline=colour,width=3)
        label(page,(x+77,53,358,51),title,claret,'DejaVuSerif-Bold')
        d.rectangle((x+52,130,x+460,298),gilt if i else ink)
        d.ellipse((x+298,145,x+380,227),paper)
        if not i:
            d.ellipse((x+322,139,x+389,208),ink)
            for j in range(23):
                a,b = x+73+(j*59)%203,140+(j*23)%70
                d.line((a-3,b,a+3,b),gilt,2)
                d.line((a,b-4,a,b+4),gilt,2)
        d.polygon([(x+52,210),(x+127,167),(x+226,242),(x+381,198),(x+460,230),(x+460,298),(x+52,298)],claret)
        d.polygon([(x+52,227),(x+248,246),(x+460,219),(x+460,298),(x+52,298)],ink)
        d.polygon([(x+245,245),(x+259,245),(x+352,298),(x+130,298)],paper)
        for j in range(11):
            a = x+68+j*37
            h = 34+round(35*math.cos(j)**2)
            if abs(a-x-240)>76:
                d.polygon([(a-16,258),(a,258-h),(a+16,258)],ink)
        for j,text in enumerate(lines):
            d.text((x+256,336+j*35),text,ink,font(23,'DejaVuSerif'),anchor='mm')
        d.text((x+256,458),str(i+1),claret,font(23,'DejaVuSerif-Bold'),anchor='mm')
        for u in [x+126,x+283]:
            d.line((u,458,u+103,458),gilt,3)
    page.save(tex/'page.webp',quality=90,method=6)

if sys.argv[1] == 'flipflop':
    # Metres across and along the sandal. The print has rubbed the little cups nearly flat.
    from PIL import ImageFilter
    rng = Random(187)
    mask = Image.new('L',(512,1024))
    d = ImageDraw.Draw(mask)
    def cup(x,z,r,h,v):
        a,b = 256+216*x,512+200*z
        d.ellipse((a-r*216,b-h*200,a+r*216,b+h*200),v)
    cup(-.04,1.53,.566,.766,249)
    cup(.26,.51,.378,1.145,225)
    cup(.351,-.38,.365,1.047,233)
    cup(-.054,-1.079,.834,.558,255)
    for x,z,r,h in [(-.442,-1.99,.246,.288),(.006,-2.029,.148,.21),(.333,-1.975,.128,.183),(.603,-1.839,.104,.16),(.812,-1.677,.077,.135)]:
        cup(x,z,r,h,255)
    mask = mask.filter(ImageFilter.GaussianBlur(3.5))
    sea = Image.new('RGB',mask.size,'#36c7c3')
    d = ImageDraw.Draw(sea)
    for j in range(110):
        for i in range(46):
            x,y = 12*i+6*(j%2),10*j
            d.ellipse((x-4,y-3,x+4,y+5),'#82ded7')
            d.ellipse((x-4,y-4,x+4,y+3),'#189dad')
            d.ellipse((x-3,y-2,x+3,y+3),'#36bfb9')
    sea = Image.composite(Image.blend(sea, Image.new('RGB',mask.size,'#005769'),.946),sea,mask)
    d = ImageDraw.Draw(sea)
    for i in range(2000):
        x,y = rng.gauss(203,129),rng.gauss(52,18)
        r = rng.uniform(.24,1.3)
        d.ellipse((x-r,y-r,x+r,y+r),rng.choice(['#deb674','#fff1c1','#f7d697','#846338']))
    sea.save(tex/'bed.webp',quality=82)
    ticket = Image.new('RGB',(512,512),paper)
    d = ImageDraw.Draw(ticket)
    d.rounded_rectangle((10,10,501,216),18,outline=scarlet,width=7)
    label(ticket,(156,24,200,36),'PARLOUR','#036474','FiraSans-HeavyItalic')
    label(ticket,(34,77,444,110),'SIZE 187',ink)
    # The inset along the moulded strap carries a setting sun and the same colours as the layers of foam.
    sea, rose, sun = '#073566','#ed265e','#ffca30'
    d.rectangle((0,231,512,400),sea)
    for y in [247,383]:
        d.line((0,y,512,y),rose,8)
        d.line((0,y,512,y),sun,2)
    d.ellipse((24,266,122,364),sun)
    for y in range(311,366,12):
        d.line((20,y,125,y),sea,5)
    label(ticket,(148,280,340,84),'LONG THONG',rose,'FiraSans-HeavyItalic')
    label(ticket,(144,273,340,84),'LONG THONG',paper,'FiraSans-HeavyItalic')
    makers_plate(ticket,'PARLOUR',sea)
    ticket.save(tex/'ticket.webp',quality=95,method=6)
