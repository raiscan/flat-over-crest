"""Coach lines, the two faces and the sheet that never stays clipped down."""
import json
import sys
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

    # The badge reads from the outside on either side of the tank.
    badge = Image.new('RGBA',(274,112))
    draw = ImageDraw.Draw(badge)
    draw.ellipse((0,0,273,111), fill=ink, outline=gold, width=7)
    draw.ellipse((12,8,261,103), outline=ivory, width=2)
    draw.text((137,52),'T W I G G',font=font(CB,51),anchor='mm',fill=ivory)
    badge = badge.transpose(Image.Transpose.FLIP_TOP_BOTTOM if s == -1 else Image.Transpose.FLIP_LEFT_RIGHT)
    printwork.alpha_composite(badge, (round(.172*N)-137,round((.75+s*.087)*N)-56))

m.rectangle(points([(.529,.558),(.567,.562)]), fill=third)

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
face.save(root/'dash_col.webp',quality=94)
