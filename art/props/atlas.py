"""Original textures and print artwork; builds a 2048 px shared atlas."""
from math import atan2, cos, hypot, sin
from pathlib import Path
from random import Random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from materials import *

SIZE = 256
BORDER = 6
FONTS = Path('/usr/share/fonts/TTF')


def font(size, bold=True):
    choices = (
        FONTS / ('DejaVuSansCondensed-Bold.ttf' if bold else 'DejaVuSans.ttf'),
        Path('/usr/share/fonts/truetype/dejavu') / ('DejaVuSans-Bold.ttf' if bold else 'DejaVuSans.ttf'),
    )
    return next((ImageFont.truetype(str(p), size) for p in choices if p.exists()), ImageFont.load_default(size=size))


def label(d, at, words, size, fill, bold=True):
    d.text(at, words, font=font(size,bold), fill=fill, anchor='mm', stroke_width=0)


def noise(g, x, y):
    i,j = int(x),int(y)
    u,v = x-i,y-j
    u,v = u*u*(3-2*u),v*v*(3-2*v)
    a,b,c,d = g[j%32][i%32],g[j%32][(i+1)%32],g[(j+1)%32][i%32],g[(j+1)%32][(i+1)%32]
    return (a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v


def exp_border(distance):
    return max(0., 1 - max(distance,0.)/6.)


def natural(tile, seed):
    rng=Random(seed)
    a=[[rng.random() for _ in range(32)] for _ in range(32)]
    b=[[rng.random() for _ in range(32)] for _ in range(32)]
    px=[]
    courses=[0,22,48,67,94,118,141,163,187,207,232,256]
    masonry=[]
    for i in range(len(courses)-1):
        start=rng.randint(-44,4)
        boundaries=[start]
        while boundaries[-1]<306:
            boundaries.append(boundaries[-1]+rng.randint(24,75))
        masonry.append((boundaries,[rng.uniform(-.17,.22) for _ in boundaries]))
    for y in range(SIZE):
        for x in range(SIZE):
            low = noise(a,x/33,y/28)-.5
            hi = noise(b,x/8,y/7)-.5
            grain = rng.uniform(-1,1)
            if tile == END:
                dx,dy=x-129,y-124
                r=hypot(dx*1.03,dy*.97)+sin(atan2(dy,dx)*3)*2.2+low*5
                ring = (0.5+0.5*cos(r*(.83+0.0018*r)))**4
                crack = abs(sin(atan2(dy,dx)*3.5+.11)) < .026 and r>58+hi*33
                f = .90-low*.15-hi*.13-.26*ring-.24*(r>117)-.36*crack+.035*grain
                col = (f*1.01,f*.82,f*.61)
            elif tile in (WOOD, WOOD_RED):
                grainline=abs(sin(y*.41+noise(a,x/54,y/7)*2+sin(x*.035+y*.14)*.6))
                knot=hypot((x-153)*.32,(y-142)*1.2)+3*low
                f=.82+.13*low-.19*grainline**9+.07*hi+.024*grain
                if knot<18:
                    f-=.16*(.5+.5*cos(knot*1.4))**4
                if tile == WOOD_RED:
                    f-=.25*(grainline**12)*max(0,hi+.2)
                col=(f,f*.95,f*.88)
            elif tile == BARK:
                ravine=abs(sin(x*.28+low*2.5+hi*1.3))
                f=.64+.25*hi+.20*low-.24*ravine**7+.10*grain
                col=(f,f*.92,f*.81)
            elif tile == STRAW:
                thread=(.5+.5*sin(1.9*y+.29*x+hi*23))**8
                stem=(.5+.5*sin(y*.67-x*.095+low*15))**18
                f=.83+.18*hi+.15*low-.26*thread+.09*stem+.07*grain
                col=(f,f*.88,f*.63)
            elif tile in (STONE,SLATE,TILE,PLASTER,CONCRETE,SNOW,ZINC):
                f=.90+low*.23+hi*.17+grain*(.065 if tile != SNOW else .025)
                if tile == STONE:
                    yy=(y + hi*3.1 + low*3.9 + sin(x*.038)*2.2)%256
                    course=next(i for i in range(len(courses)-1) if yy<courses[i+1])
                    cuts,tones=masonry[course]
                    xx=x + hi*5.1 + low*7.3 + sin(yy*.16)*1.6
                    stone=next((i for i in range(len(cuts)-1) if xx<cuts[i+1]),len(cuts)-2)
                    dist=min(xx-cuts[stone],cuts[stone+1]-xx,yy-courses[course],courses[course+1]-yy)
                    wear=max(0,min(1,(dist-.2)*.27))
                    f=(.52+.28*low+.10*hi)*(1-wear)+(f+tones[stone]-.13*exp_border(dist))*wear
                if tile in (SLATE,TILE):
                    course=(y+low*1.7)%23
                    seam=(x+14*(int(y/23)%2)+low*2)%28
                    f-=.23*(course<2.4)+.12*(seam<1.3)
                    f+=.04*cos(seam*.27)
                if tile == ZINC:
                    f-=.07*cos(x*.39+hi*1.6)*cos(y*.4+low*1.8)
                col=(f,f*.99,f*.96)
            elif tile in (CLOTH,DENIM,KNIT,CHECK,CANVAS,JACKET,BIB):
                block=(.5+.5*cos(y*.9+sin(x*1.6)))**5
                twill=sin((y+x)*2.48)*.026
                f=.91+.12*low+.09*hi+.038*grain
                f+= (-.13*block if tile==KNIT else twill)
                if tile==CHECK:
                    f-=.20*(x//21%2)+.14*(y//18%2)
                    f+=.16*(x%21<2 or y%18<2)
                col=(f,f,f)
            elif tile in (RUBBER,GRILLE):
                zig=3*cos(x*.39)
                grooves=(y+zig)%18<2 or (x+4*(y//18%2))%24<1.8
                f=.75+.11*low+.15*hi+.045*grain-.35*grooves
                col=(f,f,f)
            elif tile in (LAMP,RED_LAMP,REFLECTOR):
                f=.85+.08*sin(x*1.3)+.06*sin(y*.3)+.037*grain
                col=(f,f,f)
            elif tile == SKIN:
                f=.98+.030*low+.021*hi+.020*grain
                col=(f,f*.995,f*.988)
            elif tile == HAIR:
                f=.86+.12*hi+.09*grain+.08*sin(x*1.6+hi*2+y*.07)
                col=(f,f,f)
            elif tile == GLASS:
                f=.93 + .05*low + .02*hi
                col=(f*.96,f*.99,f)
            else:
                f = .96 + low*.049 + hi*.04 + grain*.023
                col=(f,f,f)
            px.append(tuple(int(max(0,min(1,c))*255) for c in col))
    img=Image.new('RGB',(SIZE,SIZE))
    img.putdata(px)
    return img


def straw(tile, seed):
    """Real stalks, drawn one by one from the dark gaps up to the pale ones on top. Repeats without a seam; the wound face does not."""
    rng=Random(seed)
    big=SIZE*4
    img=Image.new('RGB',(big,big),(74,58,34))
    d=ImageDraw.Draw(img)
    tones=((112,90,54),(146,121,76),(178,152,100),(201,176,122),(219,197,146),(231,214,170))
    def stalk(points,width,tone):
        f=rng.uniform(.90,1.09)
        col=tuple(int(min(255,c*f*w)) for c,w in zip(tone,(1,rng.uniform(.97,1.02),rng.uniform(.88,1.06))))
        shade=tuple(int(c*.58) for c in col)
        for ox in ((-big,0,big) if tile==STRAW else (0,)):
            for oy in ((-big,0,big) if tile==STRAW else (0,)):
                ps=[(x+ox,y+oy) for x,y in points]
                if max(x for x,_ in ps)<0 or min(x for x,_ in ps)>big or max(y for _,y in ps)<0 or min(y for _,y in ps)>big:
                    continue
                d.line([(x,y+width*.55) for x,y in ps],fill=shade,width=width)
                d.line(ps,fill=col,width=width)
    if tile==STRAW:
        for layer,tone in enumerate(tones):
            for _ in range((620,560,470,360,230,90)[layer]):
                x,y=rng.uniform(0,big),rng.uniform(0,big)
                th=rng.gauss(0,.24) if rng.random()<.8 else rng.uniform(-1.5,1.5)
                long=rng.uniform(90,330)
                bend=rng.uniform(-.13,.13)
                mid=(x+cos(th)*long/2,y+sin(th)*long/2)
                stalk([(x,y),mid,(mid[0]+cos(th+bend)*long/2,mid[1]+sin(th+bend)*long/2)],rng.choice((5,6,7,8,10)),tone)
    else:
        c=big/2
        turns=15
        gap=big*.5/turns
        for layer,tone in enumerate(tones):
            for _ in range((900,900,820,620,380,150)[layer]):
                a=rng.uniform(0,turns*6.2832)
                r=(a/6.2832)*gap
                r+=rng.gauss(0,gap*(.34-.05*layer)) # the pale ones stay on the ridge of their winding, the dark ones fill the gaps
                if r<4:
                    continue
                span=min(2.2,rng.uniform(60,210)/r)
                drift=rng.uniform(-.10,.16)*gap*3 if rng.random()<.25 else rng.uniform(-.2,.2)*gap
                pts=[(c+cos(a+span*k/4)*(r+drift*k/4),c+sin(a+span*k/4)*(r+drift*k/4)) for k in range(5)]
                stalk(pts,rng.choice((5,6,7,8,9)),tone)
        for _ in range(420): # cut ends that look straight at us
            a,r=rng.uniform(0,6.2832),c*rng.uniform(.03,1)
            x,y=c+cos(a)*r,c+sin(a)*r
            w=rng.uniform(4,8)
            d.ellipse((x-w,y-w,x+w,y+w),fill=(226,206,158))
            d.ellipse((x-w*.45,y-w*.45,x+w*.45,y+w*.45),fill=(92,72,42))
    return img.resize((SIZE,SIZE),Image.Resampling.LANCZOS)


def bark(seed):
    """Spruce and pine: grey-brown scales in long rows, dark red gaps, here and there rubbed down to the wood by the grapple. Repeats without a seam."""
    rng=Random(seed)
    big=SIZE*3
    img=Image.new('RGB',(big,big),(46,33,25))
    d=ImageDraw.Draw(img)
    for layer,count in enumerate((520,460,300)):
        for _ in range(count):
            x,y=rng.uniform(0,big),rng.uniform(0,big)
            w,h=rng.uniform(16,38)*(1-.18*layer),rng.uniform(34,96)*(1-.15*layer) # taller than wide: v runs along the log
            t=rng.uniform(.78,1.12)*(1+.13*layer)
            base=rng.choice(((112,96,80),(126,108,90),(98,84,72),(134,112,88),(120,108,97)))
            col=tuple(int(min(255,q*t)) for q in base)
            dark=tuple(int(q*.55) for q in col)
            shape=[(x+w*.5*cos(a)*rng.uniform(.75,1.1),y+h*.5*sin(a)*rng.uniform(.8,1.1)) for a in (k*6.2832/9 for k in range(9))]
            for ox in (-big,0,big):
                for oy in (-big,0,big):
                    ps=[(a+ox,b+oy) for a,b in shape]
                    if max(a for a,_ in ps)<0 or min(a for a,_ in ps)>big or max(b for _,b in ps)<0 or min(b for _,b in ps)>big:
                        continue
                    d.polygon([(a+3,b+4) for a,b in ps],fill=dark)
                    d.polygon(ps,fill=col)
    for _ in range(5): # rubbed bare
        x,y=rng.uniform(90,big-90),rng.uniform(190,big-190)
        d.polygon([(x+rng.uniform(8,22)*cos(a),y+rng.uniform(80,170)*sin(a)) for a in (k*6.2832/14 for k in range(14))],fill=(186,146,98))
    img=img.resize((SIZE,SIZE),Image.Resampling.LANCZOS)
    px=img.load()
    for y in range(SIZE):
        for x in range(SIZE):
            f=rng.uniform(.88,1.12)
            px[x,y]=tuple(int(min(255,q*f)) for q in px[x,y])
    return img


def stone_face(seed):
    """Split granite: broad stains, hard little facets, speckle, lichen. Repeats without a seam."""
    rng=Random(seed)
    def field(n):
        g=[[rng.random() for _ in range(n)] for _ in range(n)]
        def at(x,y):
            u,v=x*n/SIZE,y*n/SIZE
            i,j=int(u),int(v)
            u,v=u-i,v-j
            u,v=u*u*(3-2*u),v*v*(3-2*v)
            a,b,c,d=g[j%n][i%n],g[j%n][(i+1)%n],g[(j+1)%n][i%n],g[(j+1)%n][(i+1)%n]
            return (a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v
        return at
    broad,mid,fine,tiny,warm,grey=field(4),field(11),field(29),field(83),field(6),field(17)
    cells=[(rng.uniform(0,SIZE),rng.uniform(0,SIZE),rng.uniform(-1,1),rng.uniform(-1,1),rng.uniform(-.09,.09)) for _ in range(46)]
    px=[]
    for y in range(SIZE):
        for x in range(SIZE):
            best=second=1e9
            face=None
            wx,wy=x+(mid(x,y)-.5)*26,y+(mid(y,x)-.5)*26
            for c in cells:
                dx=(wx-c[0]+SIZE/2)%SIZE-SIZE/2
                dy=(wy-c[1]+SIZE/2)%SIZE-SIZE/2
                q=dx*dx+dy*dy
                if q<best:
                    best,second,face=q,best,(dx,dy,c)
                elif q<second:
                    second=q
            dx,dy,c=face
            edge=second**.5-best**.5
            f=.68+.20*(broad(x,y)-.5)+.17*(mid(x,y)-.5)+.22*(fine(x,y)-.5)+.26*(tiny(x,y)-.5)+rng.uniform(-.07,.07)
            f+=c[4]*.55+(dx*c[2]+dy*c[3])*.0026-.05*max(0,1-edge/2.2)
            if rng.random()<.018:
                f+=rng.choice((-.17,.14))
            w=(warm(x,y)-.5)*.16
            r,g,b=f*(1.0+w),f*(.985+w*.35),f*(.955-w*.75)
            l=max(0,grey(x,y)+.35*(tiny(x,y)-.5)-.74)*3.2 # pale lichen
            if l>0:
                l=min(.75,l)
                r,g,b=r+(.78-r)*l,g+(.79-g)*l,b+(.70-b)*l
            px.append(tuple(int(max(0,min(1,q))*255) for q in (r,g,b)))
    img=Image.new('RGB',(SIZE,SIZE))
    img.putdata(px)
    return img


def car_part(tile):
    """Pictures for the parked cars, drawn at four times the size."""
    big=SIZE*4
    rng=Random(tile)
    img=Image.new('RGB',(big,big),(20,21,22))
    d=ImageDraw.Draw(img)
    if tile==CAR_PAINT:
        img=Image.new('RGB',(big,big),(246,246,246))
    elif tile==HEADLAMP: # grille side left, indicator right
        d.rectangle((0,0,big,big),fill=(28,28,30))
        d.rounded_rectangle((20,60,760,964),90,fill=(150,156,160))
        for r,c in ((390,(120,126,130)),(350,(196,201,204)),(270,(224,227,228)),(190,(170,175,178)),(105,(238,239,235)),(60,(255,253,240))):
            d.ellipse((400-r,512-r,400+r,512+r),fill=c)
        for x in range(30,760,26):
            d.line((x,70,x,954),fill=(205,209,211) if x//26%2 else (128,133,137),width=5)
        d.rounded_rectangle((784,60,1004,964),60,fill=(206,122,38))
        for y in range(80,950,34):
            d.line((790,y,1000,y),fill=(232,158,70),width=9)
    elif tile==TAILLAMP: # from top: indicator, red, reversing lamp, red
        for a,b,c,l in ((0,250,(196,106,34),(226,142,62)),(262,640,(150,22,20),(196,44,36)),(652,800,(196,194,186),(228,226,218)),(812,1024,(132,18,17),(176,36,30))):
            d.rectangle((14,a+12,big-14,b-6),fill=c)
            for y in range(a+22,b-10,22):
                d.line((18,y,big-18,y),fill=l,width=6)
            d.rectangle((14,a+12,big-14,a+26),fill=tuple(min(255,int(q*1.35)) for q in c))
    elif tile==CAR_SIDE: # the far windows, seats and heads of the seats in front of them; nose on the left
        for y in range(big):
            t=y/big
            d.line((0,y,big,y),fill=(int(46-22*t),int(50-24*t),int(53-26*t)))
        for a,b in ((60,360),(420,640),(690,930)): # daylight through the other side
            d.polygon([(a+int(60*(a<100)),110),(b,110),(b,600),(a,600)],fill=(104,113,118))
        d.rectangle((0,560,big,big),fill=(19,19,20))
        for x,w in ((365,120),(640,110)): # backrests, headrests
            d.polygon([(x,1024),(x+20,430),(x+w,410),(x+w+40,1024)],fill=(30,29,30))
            d.rounded_rectangle((x+26,250,x+w,400),34,fill=(25,25,26))
            d.rectangle((x+50,390,x+62,440),fill=(18,18,18))
        d.arc((130,420,250,720),150,330,fill=(14,14,15),width=20)
        img=img.filter(ImageFilter.GaussianBlur(9))
    elif tile==CAR_FRONT: # through the screen: dashboard, wheel, two seats, the rear window behind them
        for y in range(big):
            t=y/big
            d.line((0,y,big,y),fill=(int(40-18*t),int(44-20*t),int(47-22*t)))
        d.rounded_rectangle((250,190,774,560),60,fill=(98,107,113))
        for x in (190,600):
            d.rounded_rectangle((x,430,x+235,1024),50,fill=(27,27,28))
            d.rounded_rectangle((x+48,250,x+187,420),40,fill=(23,23,24))
        d.rounded_rectangle((430,60,600,130),24,fill=(12,12,13))
        d.ellipse((610,650,880,960),outline=(12,12,13),width=24)
        d.rectangle((0,880,big,big),fill=(16,16,17))
        img=img.filter(ImageFilter.GaussianBlur(9))
    elif tile==HUBCAP: # plastic trim on a steel wheel, eight slots, a season of brake dust
        c=big/2
        for r,col in ((512,(92,90,86)),(496,(150,149,145)),(470,(176,175,171)),(440,(186,185,181))):
            d.ellipse((c-r,c-r,c+r,c+r),fill=col)
        for k in range(8):
            th=6.2832*k/8
            for spread,col in ((.235,(120,118,114)),(.20,(26,25,25))):
                ps=[(c+cos(th+a)*q,c+sin(th+a)*q) for a,q in ((-spread,400),(-spread*.4,415),(spread*.4,415),(spread,400),(spread*.75,258),(0,238),(-spread*.75,258))]
                d.polygon(ps,fill=col)
        for r,col in ((190,(140,139,135)),(176,(190,189,185)),(96,(120,119,116)),(84,(170,169,165))):
            d.ellipse((c-r,c-r,c+r,c+r),fill=col)
        img=img.filter(ImageFilter.GaussianBlur(3))
        grime=Image.new('L',(big,big),0)
        g=ImageDraw.Draw(grime)
        g.ellipse((0,0,big,big),fill=120)
        g.ellipse((150,150,874,874),fill=45)
        for _ in range(500):
            x,y,q=rng.uniform(0,big),rng.uniform(0,big),rng.uniform(4,26)
            g.ellipse((x-q,y-q,x+q,y+q),fill=rng.randrange(20,170))
        img.paste(Image.new('RGB',(big,big),(92,80,64)),(0,0),grime.filter(ImageFilter.GaussianBlur(14)))
    return img.resize((SIZE,SIZE),Image.Resampling.LANCZOS)


def artwork(tile):
    white, yellow, graphite = '#e8e7de', '#edc961', '#171b21'
    img=Image.new('RGB',(SIZE,SIZE),graphite)
    d=ImageDraw.Draw(img)
    if tile in (START,FINISH):
        # Draw at the installed shape so the wide banner preserves the letterforms.
        img=Image.new('RGB',(4096,256),'#23313d')
        d=ImageDraw.Draw(img)
        d.rectangle((0,4,4095,250),fill='#283643',outline='#66737b',width=3)
        d.rectangle((0,18,4095,30),fill='#854236')
        d.rectangle((0,226,4095,237),fill='#854236')
        d.rectangle((1070,42,3026,214),fill='#202e3b')
        d.rectangle((2575,58,2968,198),fill='#b3924b')
        label(d,(1810,123),'C O R R A N   R A L L Y',121,white)
        label(d,(2771,126),'START' if tile==START else 'FINISH',67,graphite)
        label(d,(710,125),'ARCVALE',76,white)
        label(d,(3390,125),'VELTREX',76,white)
        for side in (136,3904):
            for j in range(4):
                for i in range(4):
                    if (i+j)%2==0:
                        d.rectangle((side+i*21,85+j*21,side+(i+1)*21,85+(j+1)*21),fill='#b7b7ad')
        return img
    elif tile in (LEFT,RIGHT,SPLIT,SIGN,NUMBER):
        d.rounded_rectangle((5,5,250,250),radius=13,fill='#161820',outline='#c2bfaf',width=5)
        if tile in (LEFT,RIGHT):
            d.rectangle((16,15,239,240),fill='#c9a64e')
            points=[(45,128),(139,42),(151,73),(111,109),(219,109),(219,147),(111,147),(151,183),(139,214)]
            if tile==RIGHT:
                points=[(256-x,y) for x,y in points]
            d.polygon(points,fill='#202020')
        elif tile==SPLIT:
            d.rectangle((15,20,240,235),fill='#d0caba')
            label(d,(128,68),'CORRAN RALLY',24,'#292727')
            label(d,(128,137),'SPLIT',57,'#272b32')
            d.rectangle((30,175,225,204),fill='#752c2a')
            label(d,(128,187),'INTERMEDIATE',15,white)
        elif tile==SIGN:
            d.rectangle((15,19,240,238),fill='#cab461')
            label(d,(128,62),'CORRAN RALLY',25,graphite)
            label(d,(128,128),'NO ACCESS',32,graphite)
            label(d,(128,197),'STAGE IN USE',21,graphite)
        else:
            d.rectangle((18,55,237,200),fill='#d6d1c5')
            label(d,(128,128),'R 89 C',44,graphite)
    elif tile==FLAG:
        d.rectangle((0,0,255,255),fill='#25394b')
        d.polygon([(0,180),(100,61),(142,123),(226,30),(255,65),(255,255),(0,255)],fill='#a64a3e')
        d.line([(0,176),(100,60),(142,120),(226,30),(255,65)],fill='#e2d3a7',width=10)
        label(d,(128,205),'CORRAN RALLY',24,'#e7ddc9')
    elif tile==TAPE:
        d.rectangle((0,0,255,255),fill='#e3ded2')
        for i in (-256,0,256):
            d.polygon([(i+38,0),(i+165,0),(i+247,256),(i+120,256)],fill='#ab3428')
        label(d,(128,128),'CORRAN',28,'#27252a')
    elif tile==SERVICE:
        d.rectangle((0,0,255,255),fill='#e2dcd0')
        d.rectangle((0,40,255,210),fill='#3c5061')
        d.line((0,192,255,192),fill='#b85843',width=9)
        label(d,(128,99),'CORRAN RALLY',29,white)
        label(d,(128,156),'STAGE SERVICE',20,white)
    return img


def gutter(img, w, h):
    inside=img.resize((w-BORDER*2,h-BORDER*2),Image.Resampling.LANCZOS)
    full=Image.new('RGB',(w,h))
    sw,sh=inside.size
    full.paste(inside,(BORDER,BORDER))
    full.paste(inside.crop((0,0,sw,1)).resize((sw,BORDER)),(BORDER,0))
    full.paste(inside.crop((0,sh-1,sw,sh)).resize((sw,BORDER)),(BORDER,h-BORDER))
    full.paste(full.crop((BORDER,0,BORDER+1,h)).resize((BORDER,h)),(0,0))
    full.paste(full.crop((w-BORDER-1,0,w-BORDER,h)).resize((BORDER,h)),(w-BORDER,0))
    return full


def build(path):
    rng=Random(802)
    out=Image.new('RGB',(SIZE*8,SIZE*8),(221,221,220))
    artwork_tiles={SPLIT,LEFT,RIGHT,SIGN,NUMBER,FLAG,TAPE,SERVICE}
    for tile in range(CONCRETE+1):
        if tile in (START,FINISH):
            continue
        img=artwork(tile) if tile in artwork_tiles else natural(tile,rng.randrange(65536))
        if tile in artwork_tiles:
            scratches=Image.new('RGBA',img.size)
            pen=ImageDraw.Draw(scratches)
            for _ in range(170):
                x,y=rng.randrange(256),rng.randrange(256)
                n=rng.choices((1,2,6),(.68,.26,.06))[0]
                pen.line((x,y,x+n,y+1),fill=(134,115,84,rng.randrange(15,90)))
            grime=scratches.filter(ImageFilter.GaussianBlur(.38))
            img=Image.alpha_composite(img.convert('RGBA'),grime).convert('RGB')
        out.paste(gutter(img,SIZE,SIZE),(tile%8*SIZE,tile//8*SIZE))
    for tile in (STRAW,STRAW_END):
        out.paste(gutter(straw(tile,4100+tile),SIZE,SIZE),(tile%8*SIZE,tile//8*SIZE))
    for tile in range(CAR_PAINT,HUBCAP+1):
        out.paste(gutter(car_part(tile),SIZE,SIZE),(tile%8*SIZE,tile//8*SIZE))
    out.paste(gutter(bark(377),SIZE,SIZE),(BARK%8*SIZE,BARK//8*SIZE))
    out.paste(gutter(stone_face(911),SIZE,SIZE),(STONE_FACE%8*SIZE,STONE_FACE//8*SIZE))
    for row,tile in ((5,START),(6,FINISH)):
        out.paste(gutter(artwork(tile),SIZE*8,SIZE),(0,row*SIZE))
    pending=path.with_suffix('.pending')
    out.save(pending,format='WEBP',quality=89,method=5)
    pending.replace(path)
