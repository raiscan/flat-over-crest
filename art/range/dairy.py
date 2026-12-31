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

def set_type(box, text, ink, face='FiraSansCondensed-Bold'):
    x, y, w, h = box
    cut = Image.new('L', (4096, 360))
    ImageDraw.Draw(cut).text((4,2), text, fill=255, font=font(face, 262), anchor='lt')
    paper.paste(ink, (x,y,x+w,y+h), cut.crop(cut.getbbox()).resize((w,h), Image.Resampling.LANCZOS))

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
            for a in range(12,0,-2):
                pen.ellipse((x-a*3,v-a,x+a*3,v+a),stain(-29 if a<5 else -12+a),stain(-22))
        for j in range(117):
            x, v = rng.randrange(1024), y+121-int(121*rng.random()**4)
            pen.line((x,v,x+rng.randrange(2,28),v),'#b19a68' if j%4 else '#534933',1+j%2)
        for j in range(17):
            pen.line((0,y+j,1024,y+j),stain(-38+2*j))
    pen.rectangle((0,739,1024,881),'#18352b')
    pen.rounded_rectangle((6,745,1017,873),20,None,'#e2c28a',4)
    set_type((55,764,914,89),'DUNSLOWIN',cream,'DejaVuSerif-Bold')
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
    for i in range(60):
        a = tau*i/60
        def at(r):
            return (512+r*sin(a),740-r*cos(a))
        pen.line((at(260),at(234 if i%5==0 else 249)), navy, 8 if i%5==0 else 4)
        if not i%5:
            pen.text(at(197),str(i//5 or 12),fill=navy,font=font('DejaVuSerif-Bold',58),anchor='mm')
    pen.ellipse((253,481,771,999),None,navy,3)
    pen.ellipse((373,601,651,879),None,'#c9a15c',3)

# Keep the common needle, screws and grip swatches. Only one dial, with the red at 6,900.
dash = Image.open('assets/car/flatpack/tex/dash_col.webp').convert('RGB')
dash.paste(face(384, 8, 1, 4, red=6.9, zone=[(6.9,8,(239,49,29))]), (0,0))
dash.save(tex/'dash_col.webp', quality=94, method=6)
Image.new('RGB',(16,16),'red').save(tex/'livery_mask.png')
Image.new('RGBA',(16,16)).save(tex/'livery_decals.webp',lossless=True)
paper.save(tex/'print.webp',quality=90,method=6)
