"""Coach lines, the two faces and the sheet that never stays clipped down."""
import json
import sys
import subprocess
from io import BytesIO
from math import sin, cos, pi
from pathlib import Path
from PIL import Image, ImageDraw

sys.dont_write_bytecode = True
sys.path.insert(0, 'art/cockpit')
from paint import font, CS, CB

root = Path('assets/car/sidekick/tex')
green, cream, third = '#ff0000', '#00ff00', '#0000ff'
gold, ivory, ink, claret = '#e4b969', '#fff4cc', '#132922', '#a52213'
N = 2048
mask = Image.new('RGB', (N, N), green)
printwork = Image.new('RGBA', mask.size)
m, d = ImageDraw.Draw(mask), ImageDraw.Draw(printwork)


def points(row):
    return [(round(x*N), round(y*N)) for x, y in row]


def line(row, colour, width):
    d.line(points(row), fill=colour, width=width, joint='curve')


# The maker's cut-out comes from the same block as the works sign.
cut = f'<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 64 64"><path fill="{ink}" fill-rule="evenodd" d="{sys.argv[1]}"/></svg>'
sign = subprocess.run(['magick','-limit','thread','1','-background','none','svg:-','png32:-'],input=cut.encode(),stdout=subprocess.PIPE,check=True)
twig = Image.open(BytesIO(sign.stdout)).convert('RGBA')

# A long teardrop, the fine line bent back on itself at both ends.
for s in [-1, 1]:
    for x, y, w, h, offset in [(.502, .26, .433, .027, .115), (.201, .75, .158, .049, .087)]:
        edge = [(x + w*cos(a*pi/120), y + s*(offset + h*sin(a*pi/120)*(1-.55*cos(a*pi/120)))) for a in range(241)]
        m.polygon(points(edge), fill=cream)
        line(edge, gold, 5)
        line([(x+.948*(u-x), y+s*offset+.858*(v-y-s*offset)) for u,v in edge], ink, 3)
    for v in [.56, .64, .72]:
        line([(.522, v+s*.019), (.978, v+s*.019)], gold, 4)
        m.rectangle(points([(.522, v-.006), (.978, v+.006)]), fill=cream)
    for v in [.255, .745]:
        line([(.034, v+s*.009), (.34, v+s*.009)], gold, 4)

    # Read from the outside on either side of the tank.
    badge = Image.new('RGBA',(274,112))
    badge.alpha_composite(twig,(0,8))
    draw = ImageDraw.Draw(badge)
    draw.text((178,47),'Twigg',font=font('FiraSansCondensed-ExtraBoldItalic',78),anchor='mm',fill=gold,stroke_width=5,stroke_fill=ink)
    badge = badge.transpose(Image.Transpose.FLIP_TOP_BOTTOM if s == -1 else Image.Transpose.FLIP_LEFT_RIGHT)
    printwork.alpha_composite(badge, (round(.172*N)-137,round((.75+s*.087)*N)-56))

for v in [.56,.64,.72]:
    m.rectangle(points([(.53,v-.002),(.97,v+.002)]), fill=third)
m.rectangle(points([(.038,.742),(.423,.758)]),fill=third)
for s in [-1,1]:
    line([(.04,.75+s*.009),(.416,.75+s*.009)],gold,4)

# The nose is rolled across the machine. The number reads from in front.
x, y = .513-.42*.764, .26
d.ellipse(points([(x-.055,y-.043),(x+.055,y+.043)]),fill=ivory,outline=gold,width=8)
d.ellipse(points([(x-.05,y-.039),(x+.05,y+.039)]),outline=ink,width=4)
number = dict(name='bonnet', u=x, v=y, width=.056, height=.058, angle=pi/2, color=[.008,.025,.021])
(root/'number.json').write_text(json.dumps([number], indent=1))
mask.save(root/'livery_mask.png', optimize=True)
printwork.save(root/'livery_decals.webp',lossless=True,method=5)

S = 512
face = Image.new('RGB',(S,S),'#f6eed9')
d = ImageDraw.Draw(face)
for x, step, title in [(128,1,'RPM   ×   1000'),(384,20,'km/h')]:
    d.ellipse((x-128,0,x+128,256),fill='#142123')
    d.ellipse((x-118,10,x+118,246),outline=gold,width=2)
    for k in range(41):
        a = (k/40-.5)*pi*1.5
        def at(r):
            return x+r*sin(a),128-r*cos(a)
        d.line([at(90 if k%5==0 else 102),at(113)],fill=claret if step==1 and k>=32 else ivory,width=4 if k%5==0 else 2)
        if k%5==0:
            d.text(at(76),str(step*k//5),font=font(CB,19),anchor='mm',fill=ivory)
    d.text((x,170),title,font=font(CS,16),anchor='mm',fill=ivory)
    d.text((x,98),'TWIGG',font=font(CB,18),anchor='mm',fill=gold)

d.text((111,293),'4    /    12',fill=ink,font=font(CB,20),anchor='mm')
for i, (way, grade, distance) in enumerate([(-1,3,80),(1,5,40),(-1,2,150),(1,4,60)]):
    y = 316+i*47
    d.line((14,y,212,y),fill='#a89f88',width=2)
    x = 46-12*way
    d.line([(x,y+40),(x,y+26),(x+14*way,y+12),(x+29*way,y+12)],fill=ink,width=6)
    d.polygon([(x+35*way,y+12),(x+22*way,y+2),(x+22*way,y+22)],fill=ink)
    for col, num in [(109,grade),(172,distance)]:
        d.text((col,y+22),str(num),font=font(CB,34),anchor='mm',fill=claret if col==109 else ink)
d.ellipse((85,406,132,454),outline=claret,width=3)
# One brass-edged name strip and a folded road map share the gap beside the pace notes.
d.rounded_rectangle((238,266,506,323),8,fill=ink,outline=gold,width=4)
d.text((372,293),'S I D E K I C K',font=font(CB,31),anchor='mm',fill=ivory)
for x in [248,496]:
    d.ellipse((x-3,292,x+3,298),fill=gold)
d.rectangle((238,332,506,506),fill='#eee1b2')
for x in range(244,506,24):
    d.line((x,332,x,506),fill='#d7cb9b')
for y in range(340,506,24):
    d.line((238,y,506,y),fill='#d7cb9b')
for x,y in [(239,398),(326,335),(383,445),(475,371)]:
    d.polygon([(x,y+7),(x+20,y),(x+28,y+14),(x+23,y+33),(x+5,y+35)],fill='#b3cb88')
d.line([(256,332),(301,372),(306,398),(346,412),(354,451),(350,474),(361,506)],fill='#6cacbd',width=9)
for road in [[(269,332),(271,407),(251,452),(274,506)],[(460,506),(443,470),(476,417),(461,342)],[(248,369),(295,386),(383,362),(416,385),(505,380)],[(238,463),(294,448),(393,475),(457,442),(506,459)]]:
    d.line(road,fill='#9a8f73',width=4)
    d.line(road,fill=ivory,width=2)
route = [(261,482),(290,449),(315,460),(321,427),(362,418),(381,437),(415,439),(401,402),(432,392),(465,352)]
d.line(route,fill=claret,width=6,joint='curve')
for x,y in route[::3]:
    d.ellipse((x-7,y-7,x+7,y+7),fill=ivory,outline=claret,width=4)
for x in [327,416]:
    d.line((x,332,x,506),fill='#ae9d7b',width=2)
    d.line((x+2,332,x+2,506),fill=ivory,width=2)
face.save(root/'dash_col.webp',quality=94)

# The hamper is a cane skein woven over and under vertical stakes.
# Eight courses tile both ways. A fine highlight follows each strand up over a stake.
weave = Image.new('RGB', (128, 128))
for y in range(128):
    for x in range(128):
        v = (y % 8 - 3.5) / 4
        angle = pi * (x / 16 + (y // 8 % 2))
        height = cos(angle)
        if height < -.65 and abs(v) > .57:
            col = (184, 130, 65)
            light = .68 + .23 * cos(angle - .64 + pi)
        else:
            col = (206, 149, 82) if (y // 8) % 3 else (231, 173, 94)
            light = .8 + .16 * height - .28 * abs(v)**2 - .16 * v + .035*sin(x*.6+y*2)
        weave.putpixel((x,y), tuple(min(255,round(c*light)) for c in col))
weave.save(root/'willow.webp',quality=89,method=5)
