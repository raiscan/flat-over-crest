"""The paint under the eaves and the enamel signs. One sheet per machine."""
import sys
from math import sin, cos, tau
from pathlib import Path
from random import Random
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, 'art/cockpit')
from paint import face

id = sys.argv[1]
tex = Path('assets/car') / id / 'tex'
rng = Random(37)
paper = Image.new('RGB', (1024, 1024), '#fff4cd')
pen = ImageDraw.Draw(paper)
cream, navy, gold = '#fff2d1', '#103963', '#edac35'

def font(name, h):
    return ImageFont.truetype('/usr/share/fonts/TTF/'+name+'.ttf', h)

def set_type(box, text, ink, face='FiraSansCondensed-Bold', sheet=paper):
    x, y, w, h = box
    cut = Image.new('L', (4096, 360))
    ImageDraw.Draw(cut).text((4,2), text, fill=255, font=font(face, 262), anchor='lt')
    sheet.paste(ink, (x,y,x+w,y+h), cut.crop(cut.getbbox()).resize((w,h), Image.Resampling.LANCZOS))

if id == 'shedload':
    # Six lengths of shiplap. Broken strokes become bare timber along the drips.
    for i in range(6):
        y = i*123
        light = rng.randrange(-12,12)
        def stain(k):
            return tuple(n+light+k for n in (83,126,94))
        pen.rectangle((0,y,1024,y+122),stain(0))
        for j in range(830):
            x, v = rng.randrange(-256,1024), y+rng.randrange(123)
            pen.line((x,v,x+rng.randrange(6,291),v+rng.choice([0,0,1])),stain(rng.randrange(-17,16)),rng.randrange(1,4))
        for j in range(5):
            x, v = rng.randrange(1024), y+rng.randrange(22,106)
            # The grain sweeps round a knot and runs into splinters where the paint has cracked.
            for a in range(15,0,-2):
                pen.ellipse((x-a*3,v-a,x+a*3,v+a),stain(-31 if a<5 else -15+a),stain(-23))
            for s in [-1,1]:
                for h in [14,18]:
                    pen.line([(x+k,v+s*(5+(h-5)/(1+(k/48)**2))) for k in range(-155,156,5)],stain(-22))
            pen.line([(x,v),(x+25,v+1),(x+38,v-2),(x+76,v-2)],'#4c4129',2)
        for j in range(117):
            x, v = rng.randrange(1024), y+121-int(121*rng.random()**4)
            pen.line((x,v,x+rng.randrange(2,28),v),'#b19a68' if j%4 else '#534933',1+j%2)
        for j in range(17):
            pen.line((0,y+j,1024,y+j),stain(-38+2*j))
    pen.rectangle((0,739,1024,881),'#18352b')
    for x,w,word in [(0,544,'DUNSLOWIN'),(552,472,'SHEDLOAD')]:
        pen.rounded_rectangle((x+8,747,x+w-8,873),17,None,'#e2c28a',5)
        pen.rounded_rectangle((x+15,755,x+w-15,865),12,None,'#ad8442',2)
        set_type((x+33,773,w-66,77),word,cream,'DejaVuSerif-Bold')
    for y in range(882,1024):
        for x in range(1024):
            c = rng.randrange(29,97)
            paper.putpixel((x,y),(c-11,c,c-1))

else:
    # The two sides share the same coach line. The clock has its own raised hands.
    pen.rectangle((0,0,1024,165),navy)
    for y in [8,147]:
        pen.rectangle((0,y,1024,y+5),gold)
    set_type((46,30,932,96),'DEPENDABLE DAIRY',cream,'DejaVuSerif-Bold')
    pen.rectangle((0,167,1024,454),'#fffbed')
    set_type((28,183,968,100),'GOOD',navy)
    set_type((28,320,968,116),'MORNING!',navy)
    pen.rectangle((0,456,1024,1024),cream)
    # The front and rear destination boards fit sideways beside the clock.
    route = Image.new('RGB',(512,112),navy)
    d = ImageDraw.Draw(route)
    d.rectangle((4,5,507,106),outline=gold,width=4)
    d.rectangle((427,6,505,105),gold)
    set_type((19,24,389,64),'EARLY RISER',cream,'DejaVuSerif-Bold',route)
    set_type((436,23,62,66),'06',navy,sheet=route)
    paper.paste(route.transpose(Image.Transpose.ROTATE_270),(8,483))
    def sunrise(x,y,r,colour):
        for j in range(-6,7):
            a = j*tau/28
            pen.line([(x+s*r*sin(a),y-s*r*cos(a)) for s in [.67,1]],colour,5)
        pen.pieslice((x-.56*r,y-.56*r,x+.56*r,y+.56*r),180,360,colour)
        for j in range(3):
            w = r*(.91-j*.19)
            pen.line((x-w,y+8+10*j,x+w,y+8+10*j),colour,5)
    pen.ellipse((806,480,1014,688),navy,gold,7)
    sunrise(910,594,85,gold)
    set_type((875,633,70,29),'06',cream)
    # Enamel dial, gilt minute track and the dairy's sunrise under the hands.
    for r,colour in [(269,'#aa7031'),(264,gold),(260,navy),(147,gold),(139,'#ae7e38')]:
        pen.ellipse((512-r,740-r,512+r,740+r),outline=colour,width=3)
    sunrise(512,740,121,'#d9a044')
    for i in range(60):
        a = tau*i/60
        def at(r):
            return (512+r*sin(a),740-r*cos(a))
        pen.line((at(260),at(234 if i%5==0 else 249)), navy, 8 if i%5==0 else 4)
        if not i%5:
            pen.text(at(194),str(i//5 or 12),fill=navy,font=font('DejaVuSerif-Bold',53),anchor='mm')
            x,y = at(243)
            pen.ellipse((x-3,y-3,x+3,y+3),gold)

# Keep the cabin kit's needle swatches, but give the wheel its own enamel instead of the van's.
dash = Image.new('RGB',(1024,1024),'#0d0d0d')
d = ImageDraw.Draw(dash)
d.rectangle((128,960,191,1023),'#d6281e')
for y, names in [(16,('IGN','FUEL','OIL')), (124,('FAN','BELL' if id=='earlyriser' else 'JET','CUT'))]:
    for i,word in enumerate(names):
        x = 432+162*i
        d.rectangle((x,y,x+157,y+91),'#b21f19' if word in ('IGN','CUT') else navy)
        set_type((x+19,y+15,120,62),word,cream,sheet=dash)
if id == 'earlyriser':
    dash.paste(paper.crop((806,480,1015,689)).resize((256,256),Image.Resampling.LANCZOS),(768,768))
else:
    d.ellipse((768,768,1023,1023),'#18352b',gold,11)
    d.line([(808,883),(896,821),(984,883)],cream,16,joint='curve')
    d.rectangle((832,887,960,956),cream)
    d.rectangle((879,901,912,956),'#18352b')
    d.ellipse((887,925,893,931),gold)
dash.paste(face(384, 8, 1, 4, red=6.9, zone=[(6.9,8,(239,49,29))],
                title='GRUMBOLD' if id=='shedload' else 'DEPENDABLE',unit='×1000'), (0,0))
dash.save(tex/'dash_col.webp', quality=94, method=6)
Image.new('RGB',(16,16),'red').save(tex/'livery_mask.png')
Image.new('RGBA',(16,16)).save(tex/'livery_decals.webp',lossless=True)
paper.save(tex/'print.webp',quality=90,method=6)
