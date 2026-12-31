"""The two faces and the print on the rail and the sandal."""
import math
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

tex = Path('assets/car') / sys.argv[1] / 'tex'
def font(n, face='FiraSansCondensed-Bold'):
    return ImageFont.truetype('/usr/share/fonts/TTF/' + face + '.ttf', n)

ink = '#131625'
dial = Image.new('RGB', (512,512), ink)
d = ImageDraw.Draw(dial)
d.arc((21,21,491,491), 0, 45, '#ee3925', 36)
for i in range(41):
    a = (i/40-.5)*math.pi*1.5
    def pt(r): return (256+math.sin(a)*r,256-math.cos(a)*r)
    d.line([pt(193 if i%5==0 else 211),pt(235)],'#fff7e3',8 if i%5==0 else 4)
    if i%5==0: d.text(pt(161),str(i//5),'#fff7e3',font(60),anchor='mm')
d.text((256,329),'×1000','#fff7e3',font(30),anchor='mm')
dial.save(tex/'dial.webp',quality=96)

def label(page, box, word, colour, face='FiraSansCondensed-Bold'):
    x,y,w,h = box
    f = font(160, face)
    l,t,r,b = f.getbbox(word)
    letters = Image.new('L',(r-l,b-t))
    ImageDraw.Draw(letters).text((-l,-t),word,255,f)
    page.paste(colour,(x,y,x+w,y+h),letters.resize((w,h), Image.Resampling.LANCZOS))

paper, scarlet, gilt = '#fff7e2','#bf1521','#eca52b'
if sys.argv[1] == 'longstory':
    # Two halves on separate lines of the sheet so the close view gets two thousand dots per side.
    page = Image.new('RGB',(1024,1024),paper)
    d = ImageDraw.Draw(page)
    for row, text in enumerate(['ONCE UPON A TIME THERE WAS', 'A CORNER. NOBODY TOOK IT.',
                                'IT WAS A DARK AND STORMY NIGHT.', 'IT ONLY LASTED SIX SECONDS.']):
        y = row*256
        for a in [24,232]:
            d.line((0,y+a,1024,y+a),gilt,5)
            d.line((0,y+a+(-7 if a>100 else 7),1024,y+a+(-7 if a>100 else 7)),scarlet,3)
        if row%2 == 0:
            d.rounded_rectangle((11,y+39,140,y+217),9,scarlet,ink,4)
            d.rounded_rectangle((18,y+46,133,y+210),6,outline=gilt,width=4)
            for a in [33,118]:
                for b in [62,194]:
                    d.polygon([(a,y+b-9),(a+7,y+b),(a,y+b+9),(a-7,y+b)],paper)
            label(page,(28 if row==0 else 48,y+61,97 if row==0 else 58,134),text[0],gilt,'DejaVuSerif-Bold')
            label(page,(149,y+67,860,122),text[1:],ink)
        else:
            label(page,(14,y+67,984,122),text,ink)
    page.save(tex/'story.webp',quality=98)
    page = Image.new('RGB',(512,512),paper)
    d = ImageDraw.Draw(page)
    for i in range(21):
        x = 66 if i%7==0 else 44
        y = 58+19*i
        while x<456-(102 if i%7==6 else 0):
            w = 13+round(14*(1+math.sin(x*19+i)))
            d.rectangle((x,y,min(x+w,467),y+6),'#594949')
            x += w+9
    d.line((44,40,467,40),scarlet,4)
    d.line((44,468,467,468),gilt,5)
    page.save(tex/'page.webp',quality=89)

if sys.argv[1] == 'flipflop':
    # Metres across and along the sandal. The print has rubbed the little cups nearly flat.
    from PIL import ImageFilter
    import random
    rng = random.Random(187)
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
    ticket = Image.new('RGB',(512,256),paper)
    d = ImageDraw.Draw(ticket)
    d.rounded_rectangle((12,12,500,244),18,outline=scarlet,width=8)
    label(ticket,(32,64,448,128),'SIZE 187',ink)
    ticket.save(tex/'ticket.webp',quality=98)
