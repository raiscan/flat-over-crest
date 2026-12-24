import hashlib
import json
import math
import os
import re
import ast
from pathlib import Path

import random
from PIL import Image, ImageDraw, ImageFont, ImageChops, ImageFilter

ROOT=Path(__file__).resolve().parent
PACKAGE=Path(os.environ.get("CORRAN_OUTPUT",ROOT/"out")).resolve()
TEX=PACKAGE/"tex"
CACHE=ROOT.parents[1]/"cache/car_b"
TEX.mkdir(parents=True,exist_ok=True)
def publish(image,path,**options):
    temporary=path.with_name(f".{path.stem}.build{path.suffix}")
    image.save(temporary,**options)
    temporary.replace(path)

source=(ROOT/"build.py").read_text()
rects=ast.literal_eval(re.search(r"RECTS=(\{.*?\n\})",source,re.S)[1])
dash_atlas=ast.literal_eval(re.search(r"DASH_ATLAS=(\{.*?\n\})",source,re.S)[1])
font_dir=Path("/usr/share/fonts/TTF")
fonts={
    "cond":font_dir/"DejaVuSansCondensed-Bold.ttf",
    "italic":font_dir/"DejaVuSansCondensed-BoldOblique.ttf",
    "mono":font_dir/"DejaVuSansMono-Bold.ttf",
    "sans":font_dir/"DejaVuSans.ttf",
}
white=(250,244,225,255)
black=(40,27,36,255)
pink=(94,24,55,255)
gold=(244,161,49,255)
gray=(129,118,112,255)
R=(255,0,0)
G=(0,255,0)
B=(0,0,255)
class AtlasDraw:
    """Supersample the flat artwork independently of the delivery dimensions."""
    def __init__(self,image):
        self.draw=ImageDraw.Draw(image)

    @staticmethod
    def points(values):
        return tuple(tuple(2*n for n in p) if isinstance(p,(tuple,list)) else 2*p for p in values)

    def polygon(self,points,**kw):
        self.draw.polygon(self.points(points),**kw)

    def rectangle(self,bounds,**kw):
        self.draw.rectangle(self.points(bounds),**kw)

    def rounded_rectangle(self,bounds,radius=0,width=1,**kw):
        self.draw.rounded_rectangle(self.points(bounds),radius=2*radius,width=2*width,**kw)

    def line(self,points,width=1,**kw):
        self.draw.line(self.points(points),width=2*width,**kw)

    def text(self,pos,value,font,**kw):
        self.draw.text(self.points(pos),value,font=font.font_variant(size=2*font.size),**kw)

mask=Image.new("RGB",(8192,8192),R)
decals=Image.new("RGBA",mask.size,(0,0,0,0))
dm=AtlasDraw(mask)
dd=AtlasDraw(decals)

def font(n,key):
    return ImageFont.truetype(str(fonts[key]),round(n))

def rect(box):
    x,y,w,h=rects[box]
    return x,y,x+w,y+h

def xy(key,u,v):
    x,y,w,h=rects[key]
    return (round(x+w*u),round(y+h*v))

def polygon(draw,key,points,fill):
    draw.polygon([xy(key,*p) for p in points],fill=fill)

def text(draw,pos,string,sz,col=black,key="cond",anchor="mm"):
    draw.text(pos,string,font=font(sz,key),fill=col,anchor=anchor)

def stroke(draw,key,points,width,fill):
    draw.line([xy(key,*p) for p in points],fill=fill,width=width,joint="curve")

def flag(x,y,width,height):
    dd.rectangle((x,y,x+width,y+height),fill=(44,62,92,255))
    dd.line((x,y,x+width,y+height),fill=white,width=2)
    dd.line((x,y+height,x+width,y),fill=white,width=2)

def mark(draw,x,y,r,col):
    pts=[(x+dx*r,y+dy*r) for dx,dy in ((-.86,-.72),(1.13,-.72),(.89,-.29),(.28,-.29),
                                        (-.05,.72),(-.59,.72),(-.21,-.29),(-1.08,-.29))]
    draw.polygon(pts,fill=col)

def torvane(key,u,v,scale,color=black,background=None):
    x,y=xy(key,u,v)
    if background:
        dd.rounded_rectangle((x-255*scale,y-55*scale,x+255*scale,y+57*scale),radius=9,fill=background)
    mark(dd,x-186*scale,y-6*scale,30*scale,color)
    text(dd,(x+19*scale,y-9*scale),"TORVANE",59*scale,color,"italic")
    text(dd,(x+24*scale,y+35*scale),"C O M P E T I T I O N   F L U I D S",15*scale,color,"mono")

NUMBER_COLOR=[.095,.013,.037]
numbers=[]

def add_number(key,u,v,width,height,angle=0):
    x,y=xy(key,u,v)
    numbers.append({"u":x/4096,"v":y/4096,"width":width/4096,
                    "height":height/4096,"angle":angle,"color":NUMBER_COLOR})

for key in ("left","right"):
    side=key=="right"
    def o(u):
        return 1-u if side else u
    # One sweep through the door and a heavier accent behind the rear wheel.
    cream=[(.178,-.15),(.926,-.15),(.841,.271),(.759,.492),(.630,.616),(.291,.641)]
    accent=[(.167,-.10),(.277,.709),(.652,.690),(.788,.576),(.894,.289),(.975,-.13),
            (.923,-.14),(.829,.251),(.737,.475),(.631,.607),(.297,.623),(.194,-.14)]
    polygon(dm,key,[(o(u),v) for u,v in cream],G)
    polygon(dm,key,[(o(u),v) for u,v in accent],B)
    stroke(dd,key,[(o(u),v) for u,v in ((.167,-.10),(.277,.717),(.652,.698),(.792,.583),(.9,.298),(.981,-.13))],4,white)
    torvane(key,o(.531 if side else .557),.479,.71,pink)
    plate_x,plate_y=xy(key,o(.412),.367)
    dd.rounded_rectangle((plate_x-95,plate_y-66,plate_x+95,plate_y+72),radius=5,
                         fill=white,outline=black,width=3)
    dd.rectangle((plate_x-93,plate_y-64,plate_x+93,plate_y-34),fill=black)
    text(dd,(plate_x,plate_y-48),"NORTH RANGE",17,white,"italic")
    add_number(key,o(.412),.402,147,91)
    x,y=xy(key,o(.680),.228)
    x-=22
    flag(x-38,y-7,19,12)
    text(dd,(x-13,y),"M. STRATH",18,pink,"cond","lm")
    flag(x-38,y+13,19,12)
    text(dd,(x-13,y+19),"N. VEER",18,pink,"cond","lm")
    text(dd,xy(key,o(.464),.803),"CORRAN SPORT",37,white,"italic")
    text(dd,xy(key,o(.666),.790),"ARCVALE",24,white,"italic")
for key in ("left_cabin","right_cabin"):
    dm.rectangle(rect(key),fill=R)
    polygon(dm,key,[(-.04,-.10),(1.04,-.10),(1.04,.23),(.82,.47),(.25,.40),(-.04,.51)],G)
for key in ("rocker_l","rocker_r"):
    dm.rectangle(rect(key),fill=R)
    stroke(dd,key,[(0,.50),(1,.50)],8,gold)
    text(dd,xy(key,.520,.54),"C O R R A N   R A L L Y   E N G I N E E R I N G",33,white,"mono")

dm.rectangle(rect("bonnet"),fill=R)
polygon(dm,"bonnet",[(.096,-.02),(.912,-.02),(.769,.39),(.704,.585),(.376,.802),(.134,.758),(.195,.363)],G)
polygon(dm,"bonnet",[(.122,-.02),(.188,-.02),(.279,.375),(.233,.745),(.134,.758),(.195,.363)],B)
polygon(dm,"bonnet",[(.861,-.03),(.927,-.03),(.785,.421),(.699,.600),(.375,.803),(.279,.790),(.693,.532)],B)
torvane("bonnet",.501,.863,1.0,white)
text(dd,xy("bonnet",.516,.158),"C O R R A N   M O T O R S P O R T",24,pink,"mono")
dm.rectangle(rect("roof"),fill=G)
polygon(dm,"roof",[(0,.105),(1,.105),(1,.414),(.76,.319),(.63,.254),(0,.289)],R)
polygon(dm,"roof",[(0,.287),(.637,.255),(.76,.313),(1,.407),(1,.468),(.756,.366),(.619,.309),(0,.343)],B)
px,py=xy("roof",.50,.334)
dd.rounded_rectangle((px-232,py-113,px+232,py+113),radius=20,fill=white,
                     outline=(111,75,89,255),width=7)
add_number("roof",.50,.334,357,182,3.141593) # read from behind, like the other cars
text(dd,xy("roof",.50,.854),"CORRAN RALLY",30,pink,"italic")

for key in ("bootlid","wing","bumper_F","bumper_R","scoop","mirror_L","mirror_R"):
    dm.rectangle(rect(key),fill=R)
    if key=="bootlid":
        polygon(dm,key,[(0,-.04),(1,-.04),(1,.27),(.86,.51),(.28,.70),(0,.56)],G)
        polygon(dm,key,[(0,.55),(.28,.69),(.86,.50),(1,.26),(1,.348),(.87,.59),(.25,.77),(0,.65)],B)
        torvane(key,.50,.36,1.21,pink)
    if key=="wing":
        text(dd,xy(key,.50,.335),"C O R R A N   S P O R T",24,white,"italic")
        for u in (.07,.93):
            stroke(dd,key,[(u,.01),(u,.53)],20,gold)
    if key.startswith("bumper"):
        stroke(dd,key,[(0,.74),(.5,.85),(1,.74)],9,gold)
    if key.startswith("mirror_"):
        polygon(dm,key,[(0,.13),(1,.2),(1,.49),(0,.79)],B)
    if key=="scoop":
        polygon(dm,key,[(0,.08),(1,.08),(1,.18),(0,.28)],G)
for key in ("front_wrap_l","front_wrap_r","rear_wrap_l","rear_wrap_r"):
    dm.rectangle(rect(key),fill=R)
    stroke(dd,key,[(0,.67),(.94,.70)],6,gold)
dm.rectangle(rect("rear_insert"),fill=R)
text(dd,xy("rear_insert",.52,.45),"C O R R A N",42,white,"italic")
text(dd,xy("rear_insert",.53,.77),"T A R N   4 W D",16,white,"mono")
mask=mask.resize((4096,4096),Image.Resampling.LANCZOS)
decals=decals.resize((4096,4096),Image.Resampling.LANCZOS)
publish(mask,TEX/"livery_mask.png",optimize=True)
publish(decals,TEX/"livery_decals.webp",quality=91,method=6)
colors=[(.109,.011,.037),(.76,.70,.54),(.91,.35,.051)]
def srgb(v):
    return round(255*(12.92*v if v<.0031308 else 1.055*v**(1/2.4)-.055))
small=mask.resize((2048,2048),Image.Resampling.LANCZOS)
preview=Image.new("RGB",small.size,tuple(map(srgb,colors[0])))
for layer,channel in zip(colors[1:],small.split()[1:]):
    preview=Image.composite(Image.new("RGB",small.size,tuple(map(srgb,layer))),preview,channel)
preview=Image.alpha_composite(preview.convert("RGBA"),decals.resize(small.size,Image.Resampling.LANCZOS))
publish(preview.convert("RGB"),CACHE/f"{PACKAGE.name}-paint-preview.jpg",quality=92,subsampling=0,optimize=True)

number_spec=TEX/".number.build.json"
number_spec.write_text(json.dumps(numbers,indent=2)+"\n")
number_spec.replace(TEX/"number.json")
digits=Image.new("RGBA",(2048,256),(0,0,0,0))
for digit in range(10):
    x0=round(digit*digits.width/10)
    x1=round((digit+1)*digits.width/10)
    glyph=Image.new("L",(x1-x0,digits.height),0)
    draw=ImageDraw.Draw(glyph)
    draw.text(((x1-x0)/2,127),str(digit),font=font(229,"italic"),fill=255,anchor="mm")
    fg=Image.new("RGBA",glyph.size,(255,255,255,0))
    fg.putalpha(glyph)
    digits.paste(fg,(x0,0))
publish(digits,TEX/"digits.png",optimize=True)

# The proof scenes demonstrate a race entry using the same two-digit atlas
# that the game will use. Production decals keep the number fields empty.
proof=Image.new("RGBA",(4096,4096),(0,0,0,0))
for place in numbers:
    line=Image.new("L",(410,256),0)
    for index,digit in enumerate((2,7)):
        x0=round(digit*digits.width/10)
        x1=round((digit+1)*digits.width/10)
        line.paste(digits.crop((x0,0,x1,256)).getchannel("A"),(index*205,0))
    line=line.resize((round(place["width"]*4096),round(place["height"]*4096)),Image.Resampling.LANCZOS)
    stamp=Image.new("RGBA",line.size,(*tuple(map(srgb,place["color"])),0))
    stamp.putalpha(line)
    fx=round(place["u"]*4096-line.width/2)
    fy=round(place["v"]*4096-line.height/2)
    proof.alpha_composite(stamp,(fx,fy))
art_key=hashlib.sha256((TEX/"number.json").read_bytes()+(TEX/"digits.png").read_bytes()).hexdigest()[:16]
publish(proof,CACHE/f"number-proof-{art_key}.png",optimize=True)

lic=Image.new("RGB",(1024,1024),(213,191,109))
p=ImageDraw.Draw(lic)
for y0,y1,code in ((22,461,"CV 27 XN"),(546,1005,"CV 27 XN")):
    bg=(238,233,204) if y0<100 else (217,174,61)
    p.rounded_rectangle((3,y0,1020,y1),radius=34,fill=bg,outline=(44,37,35),width=17)
    text(p,(512,(y0+y1)//2),code,179,(38,35,33),"mono")
    text(p,(512,y1-51),"C O R R A N   H O M O L O G A T I O N",26,(58,52,49),"mono")
    for xx in (48,976):
        p.ellipse((xx-10,(y0+y1)//2-10,xx+10,(y0+y1)//2+10),fill=(110,101,89))
publish(lic,TEX/"plate_col.jpg",quality=92,subsampling=0,optimize=True)

def instrument_art(image):
    draw=ImageDraw.Draw(image)
    cream=(229,222,195)
    subtle=(163,164,152)
    amber=(229,156,63)
    for key in ("rpm","speed"):
        x,y,w,h=dash_atlas[key]
        cx=x+w/2
        cy=y+h/2
        radius=w/2
        draw.rounded_rectangle((x,y,x+w,y+h),radius=15,fill=(21,22,22))
        draw.ellipse((cx-radius*.98,cy-radius*.98,cx+radius*.98,cy+radius*.98),
                     fill=(15,17,17),outline=(54,57,56),width=4)
        count=9 if key=="rpm" else 6
        maximum=9 if key=="rpm" else 240
        ticks=count*5 if key=="rpm" else count*4
        cadence=ticks//count
        for i in range(ticks+1):
            t=i/ticks
            a=math.radians(225)-t*1.5*math.pi
            c=math.cos(a)
            g=math.sin(a)
            thick=i%cadence==0
            r0=radius*(.739 if thick else .831)
            r1=radius*.920
            col=amber if key=="rpm" and t>=.766 else cream
            draw.line((cx+c*r0,cy-g*r0,cx+c*r1,cy-g*r1),fill=col,width=4 if thick else 2)
            if thick:
                r=radius*.607
                text(draw,(cx+c*r,cy-g*r),str(round(t*maximum)),17 if key=="rpm" else 14,
                     col,"cond")
        text(draw,(cx,cy+34),"×1000 RPM" if key=="rpm" else "KM/H",14,subtle,"mono")
        text(draw,(cx,cy+56),"CORRAN",10,subtle,"cond")
        draw.arc((cx-radius*.908,cy-radius*.908,cx+radius*.908,cy+radius*.908),
                 start=135,end=405,fill=(87,90,84),width=2)
    labels={
        "switches":("IGN     FUEL     FAN     MAP     FOG     AUX","OFF                                              OFF"),
        "trip":("TRIP A       12.64","INTER   03.18   KM"),
        "radio":("INTERCOM   /   PTT","VOL     MIX     SET"),
    }
    for name,(upper,lower) in labels.items():
        x,y,w,h=dash_atlas[name]
        draw.rounded_rectangle((x+1,y+1,x+w-1,y+h-1),radius=12,fill=(30,33,31),
                               outline=(107,104,93),width=5)
        if name=="trip":
            draw.rounded_rectangle((x+17,y+14,x+w-17,y+h-41),radius=8,fill=(108,121,92))
            text(draw,(x+w/2,y+45),upper,40,(15,23,16),"mono")
            text(draw,(x+w/2,y+80),lower,24,(23,32,21),"mono")
            for j in range(5):
                xx=x+44+j*(w-88)/4
                draw.rounded_rectangle((xx-16,y+h-34,xx+16,y+h-14),radius=4,fill=(67,69,61))
        elif name=="radio":
            text(draw,(x+w/2,y+41),upper,29,cream,"mono")
            text(draw,(x+w/2,y+89),lower,22,subtle,"mono")
        else:
            text(draw,(x+w/2,y+30),upper,22,cream,"cond")
            text(draw,(x+w/2,y+88),lower,16,subtle,"mono")

rng=random.Random(641)
N=1024
size=(N,N)
def noise(res):
    pixels=rng.randbytes(res*res)
    return Image.frombytes("L",(res,res),pixels).resize(size,Image.Resampling.BICUBIC)
broad=noise(29)
grain=noise(450)
fine=noise(1024)
weave=Image.frombytes("L",size,bytes(round(127.5+127*math.sin(x*math.tau/5)*math.sin(y*math.tau/7))
                                    for y in range(N) for x in range(N)))
twill=Image.frombytes("L",size,bytes(round(127.5+127*math.sin((x*.15+y*.40)*math.tau))
                                    for y in range(N) for x in range(N)))
surfaces={
    "tyre":((43,40,37),.74,.41,.12,None),
    "interior":((79,80,77),.62,.23,.44,None),
    "dash":((51,54,55),.64,.17,.51,None),
    "fabric":((67,64,58),.86,.38,.13,weave),
    "suit":((125,48,68),.82,.31,.09,twill),
}
for name,(base,rough,b,g,pattern) in surfaces.items():
    shape=Image.blend(Image.blend(fine,broad,b),grain,g)
    if pattern:
        shape=Image.blend(shape,pattern,.36)
    albedo=Image.merge("RGB",tuple(shape.point(lambda x:max(0,min(255,round(v+(x-128)*.14)))) for v in base))
    if name=="tyre":
        ad=ImageDraw.Draw(albedo)
        for i in range(2):
            x=234+i*505
            text(ad,(x,295),"VELTREX",59,(94,90,80),"italic")
            text(ad,(x,333),"185 / 70 R15  ·  G3",16,(82,79,71),"mono")
            text(ad,(x,364),"WORKS GRAVEL",21,(95,88,76),"cond")
        for i in range(34):
            xx=12+i*30
            ad.line((xx,238,xx+8,251),fill=(75,70,62),width=2)
    if name=="dash":
        instrument_art(albedo)
    publish(albedo,TEX/f"{name}_col.jpg",quality=89,subsampling=0,optimize=True)
    publish(shape.point(lambda x:round(rough*255+(x-128)*.15)),TEX/f"{name}_rough.jpg",quality=89,optimize=True)
    dx=ImageChops.subtract(ImageChops.offset(shape,1,0),ImageChops.offset(shape,-1,0),3,128)
    dy=ImageChops.subtract(ImageChops.offset(shape,0,1),ImageChops.offset(shape,0,-1),3,128)
    normal=Image.merge("RGB",(dx,dy,Image.new("L",size,253)))
    if name=="dash":
        d=ImageDraw.Draw(normal)
        for x,y,w,h in dash_atlas.values():
            d.rectangle((x,y,x+w,y+h),fill=(128,128,255))
    publish(normal,TEX/f"{name}_nrm.jpg",quality=90,subsampling=0,optimize=True)

# Very low relief represents the painted film and edges of the printed
# graphics. Keeping the amplitude small avoids embossing the sponsor artwork.
paint_dim=2048
peel=Image.frombytes("L",(384,384),rng.randbytes(384*384)).resize((paint_dim,paint_dim),Image.Resampling.BICUBIC)
film=decals.getchannel("A").resize((paint_dim,paint_dim),Image.Resampling.LANCZOS)
film=film.filter(ImageFilter.GaussianBlur(.65))
height=Image.blend(peel,film,.16)
px=ImageChops.subtract(ImageChops.offset(height,1,0),ImageChops.offset(height,-1,0),6,128)
py=ImageChops.subtract(ImageChops.offset(height,0,-1),ImageChops.offset(height,0,1),6,128)
paint_nrm=Image.merge("RGB",(px,py,Image.new("L",(paint_dim,paint_dim),255)))
publish(paint_nrm,TEX/"paint_nrm.jpg",quality=90,subsampling=0,optimize=True)

# These copies are embedded only in the fallback versions of the distance
# models. The normal 2K/1K texture files remain the inputs to the game.
full_preview=CACHE/f"{PACKAGE.name}-paint-preview.jpg"
for lod,texture_size,paint_size in ((1,512,1024),(2,256,512)):
    directory=CACHE/f"{PACKAGE.name}-lod{lod}-maps"
    directory.mkdir(parents=True,exist_ok=True)
    for path in [full_preview,*sorted(TEX.glob("*.jpg"))]:
        dim=paint_size if path==full_preview else texture_size
        with Image.open(path) as source:
            image=source.resize((dim,dim),Image.Resampling.LANCZOS)
        publish(image,directory/path.name,quality=90,subsampling=0,optimize=True)
