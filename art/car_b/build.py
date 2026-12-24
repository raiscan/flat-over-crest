import array
import json
import math
import os
import sys
from collections import defaultdict
from pathlib import Path

import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT))
sys.dont_write_bytecode=True
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
DRAFT = "shape" in args
PACKAGE = Path(os.environ.get("CORRAN_OUTPUT",ROOT/"out")).resolve()
OUT = PACKAGE/"draft" if DRAFT else PACKAGE
TEX = PACKAGE/"tex"
OUT.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
PI = math.pi
TAU = math.tau
sin, cos, sqrt = math.sin, math.cos, math.sqrt

# Each numbered RGB triplet below is material data in scene-linear space.
SPECS = {
    "paint": ((.20,.026,.053), .23, .26, .64),
    "trim": ((.023,.023,.026), .46, .04, 0),
    "metal_bright": ((.56,.59,.62), .23, .87, 0),
    "metal_dark": ((.081,.091,.103), .36, .74, 0),
    "rim": ((.68,.63,.50), .28, .55, .15),
    "tyre": ((.026,.024,.022), .72, 0, 0),
    "disc": ((.27,.23,.19), .39, .85, 0),
    "caliper": ((.36,.16,.052), .42, .58, 0),
    "glass": ((.49,.61,.62), .10, .02, .25),
    "lamp_glass": ((.86,.88,.86), .065, .01, .32),
    "mirror": ((.61,.65,.66), .065, .98, 0),
    "lamp_reflector": ((.76,.73,.67), .17, .95, 0),
    "lamp_head": ((.86,.80,.64), .23, .17, 0),
    "lamp_drive": ((.88,.85,.72), .20, .12, 0),
    "lamp_tail": ((.36,.021,.017), .27, .12, .3),
    "lamp_brake": ((.53,.013,.019), .20, .14, .38),
    "lamp_reverse": ((.68,.56,.39), .28, .25, .35),
    "lamp_indicator": ((.77,.235,.012), .27, .16, .32),
    "interior": ((.082,.085,.081), .64, .12, 0),
    "dash": ((.035,.039,.041), .78, 0, 0),
    "fabric": ((.082,.078,.069), .85, 0, 0),
    "suede": ((.034,.031,.029), .88, 0, 0),
    "harness": ((.37,.050,.029), .74, 0, 0),
    "cage": ((.55,.56,.51), .35, .32, .15),
    "suit": ((.012,.045,.061), .79, 0, 0),
    "helmet": ((.60,.50,.34), .29, .20, .26),
    "visor": ((.062,.077,.083), .20, .34, .35),
    "mesh": ((.046,.050,.054), .40, .62, 0),
    "plate": ((.72,.67,.50), .34, .15, .24),
    "flap": ((.055,.047,.042), .72, 0, 0),
    "underbody": ((.085,.082,.074), .70, .17, 0),
}
SLOTS = {name:i for i,name in enumerate(SPECS)}
PIVOTS = {
    "body": (0,0,0), "bonnet": (0,.85,.925), "bootlid": (0,-1.65,.918),
    "bumper_F": (0,1.93,.43), "bumper_R": (0,-1.96,.43), "wing": (0,-1.81,.91),
    "glass": (0,0,0), "lamps": (0,0,0), "lamps_glass": (0,0,0),
    "interior": (0,0,0), "steering_wheel": (.354,.166,.942),
    "needle_rpm": (.297,.291,1.024), "needle_speed": (.409,.291,1.024),
    "crew_driver": (.365,-.60,.68), "crew_codriver": (-.365,-.63,.67),
    "underbody": (0,0,0),
}
for side, sx in (("L",-1), ("R",1)):
    PIVOTS[f"door_F{side}"] = (sx*.718,.695,.69)
    PIVOTS[f"door_R{side}"] = (sx*.734,-.488,.68)
    PIVOTS[f"mirror_{side}"] = (sx*.76,.647,.995)
    PIVOTS[f"wiper_{side}"] = (sx*.455,.829,.934)
    for axle, y in (("F",1.275), ("R",-1.275)):
        PIVOTS[f"wheel_{axle}{side}"] = (sx*.765,y,.325)
        PIVOTS[f"caliper_{axle}{side}"] = (sx*.765,y,.325)
        PIVOTS[f"flap_{axle}{side}"] = (sx*.77,y-.375,.32)
STEER = Vector((.018,.925,-.38)).normalized().to_track_quat("Y","Z").to_matrix()
PIVOTS["hands"]=PIVOTS["steering_wheel"]
DIAL_ROT=Matrix.Rotation(-.16,3,"X")
ROT = {"steering_wheel": STEER,"hands": STEER,"needle_rpm":DIAL_ROT,"needle_speed":DIAL_ROT}

def mix(a,b,t):
    return a+(b-a)*t

def clamp(v,lo=0,hi=1):
    return max(lo,min(hi,v))

def smooth(a,b,x):
    t=clamp((x-a)/(b-a))
    return t*t*(3-2*t)

def profile(table,x):
    """Cubic Hermite with monotone tangents through the authored stations."""
    if x <= table[0][0]:
        return table[0][1]
    for i in range(len(table)-1):
        x0,v0=table[i]
        x1,v1=table[i+1]
        if x > x1:
            continue
        d=(v1-v0)/(x1-x0)
        m0=m1=d
        if i:
            xp,vp=table[i-1]
            a=(v0-vp)/(x0-xp)
            m0=2*a*d/(a+d) if a*d>0 else 0
        if i+2 < len(table):
            xn,vn=table[i+2]
            a=(vn-v1)/(xn-x1)
            m1=2*a*d/(a+d) if a*d>0 else 0
        t=(x-x0)/(x1-x0)
        return mix(v0,v1,t*t*(3-2*t))+(x1-x0)*t*(1-t)*((1-t)*m0-t*m1)
    return table[-1][1]

class Geometry:
    def __init__(self):
        self.vertices=[]
        self.faces=[]
        self.attrs=[]

geo=defaultdict(Geometry)

def mesh(node, mat, vs, fs, uv=None, smooth_faces=True, wear=.14):
    g=geo[node]
    offset=len(g.vertices)
    g.vertices.extend(tuple(v) for v in vs)
    g.attrs.extend([wear]*len(vs))
    for f in fs:
        if uv is None:
            tex=[(vs[j][0]*.50+vs[j][1]*.32,vs[j][2]*.91+vs[j][1]*.32) for j in f]
            if mat=="dash":
                tex=[(.024+.449*(u%1),.048+.907*(v%1)) for u,v in tex]
        else:
            tex=[uv[j] for j in f]
        g.faces.append((tuple(offset+j for j in f), mat, tex,smooth_faces))

def sheet(node, mat, shape, nu, nv, uv=None, flip=False, wear=.14):
    vs, ts, fs = [], [], []
    for j in range(nv+1):
        v=j/nv
        for i in range(nu+1):
            u=i/nu
            vs.append(shape(u,v))
            if uv:
                ts.append(uv(u,v))
    for j in range(nv):
        for i in range(nu):
            a=j*(nu+1)+i
            f=(a,a+1,a+nu+2,a+nu+1)
            fs.append(f[::-1] if flip else f)
    mesh(node,mat,vs,fs,ts if uv else None,wear=wear)

def tube(node,mat,points,radius,segments=9,ends=True):
    centers=[Vector(p) for p in points]
    unwrap=mat in {"suit","fabric"}
    ring=segments+int(unwrap)
    vs,fs,uv=[],[],[]
    tangent=None
    a=None
    distance=0
    for i,p in enumerate(centers):
        direction=(centers[min(i+1,len(centers)-1)]-centers[max(i-1,0)]).normalized()
        if tangent is None:
            reference=Vector((0,0,1)) if abs(direction.z)<.90 else Vector((0,1,0))
            a=direction.cross(reference).normalized()
        else:
            a=tangent.rotation_difference(direction) @ a
            distance+=(p-centers[i-1]).length
        tangent=direction
        b=direction.cross(a)
        r=radius[i] if isinstance(radius,(tuple,list)) else radius
        for k in range(ring):
            angle=TAU*k/segments
            vs.append(p+r*(a*cos(angle)+b*sin(angle)))
            if unwrap:
                uv.append((k/segments,distance/.32))
    for i in range(len(centers)-1):
        for k in range(segments):
            j=k+1 if unwrap else (k+1)%segments
            fs.append((i*ring+k,i*ring+j,(i+1)*ring+j,(i+1)*ring+k))
    if ends:
        fs.extend((tuple(reversed(range(segments))),tuple(range(len(vs)-ring,len(vs)-ring+segments))))
    mesh(node,mat,vs,fs,uv if unwrap else None,wear=.43)

def lathe(node,mat,center,axis,section,segments=48,phase=0):
    direction=Vector(axis).normalized()
    reference=Vector((0,0,1)) if abs(direction.z)<.92 else Vector((0,1,0))
    a=direction.cross(reference).normalized()
    b=direction.cross(a)
    pos=Vector(center)
    vs,ts,fs=[],[],[]
    for j,(d,r) in enumerate(section):
        for k in range(segments+1):
            t=k/segments
            theta=t*TAU+phase
            v=a*cos(theta)+b*sin(theta)
            vs.append(pos+direction*d+v*r)
            ts.append((t,j/(len(section)-1)))
    for j in range(len(section)-1):
        for k in range(segments):
            i=j*(segments+1)+k
            fs.append((i,i+1,i+segments+2,i+segments+1))
    mesh(node,mat,vs,fs,ts,wear=.32)

def pod(node,mat,center,radii,steps=24,rings=12,rotation=None):
    p=Vector(center)
    rotation=rotation or Matrix.Identity(3)
    def shape(u,v):
        a=TAU*u
        b=PI*(.0001+.9998*v)
        r=Vector((radii[0]*sin(b)*cos(a),radii[1]*sin(b)*sin(a),radii[2]*cos(b)))
        return p+rotation@r
    sheet(node,mat,shape,steps,rings,(lambda u,v:(u,v)) if mat in {"suit","fabric"} else None,flip=True)

def patch(node,mat,points,offset):
    n=len(points)
    vs=[Vector(p) for p in points]
    vs.extend(v+Vector(offset) for v in vs[:n])
    faces=[tuple(range(n)),tuple(reversed(range(n,n*2)))]
    faces.extend((j,(j+1)%n,(j+1)%n+n,j+n) for j in range(n))
    mesh(node,mat,vs,faces,smooth_faces=False,wear=.38)

def box(node,mat,center,size,bevel=.008,rot=None):
    """Bevelled cuboid with independent surface normals."""
    rot=rot or Matrix.Identity(3)
    half=Vector(size)*.5
    b=min(bevel,min(half)*.8)
    c=Vector(center)
    coords=[-1,-.00001,.00001,1]
    for axis in range(3):
        for sign in (-1,1):
            u=(axis+1)%3
            v=(axis+2)%3
            def shape(s,t):
                p=Vector((0,0,0))
                p[axis]=sign*half[axis]
                vals=[coords[round(s*3)],coords[round(t*3)]]
                for k,a in enumerate((u,v)):
                    p[a]=(half[a]-b)* (1 if vals[k]>=0 else -1)+b*vals[k] if vals[k] else 0
                inner=Vector([clamp(p[i],-half[i]+b,half[i]-b) for i in range(3)])
                return c+rot@(inner+(p-inner).normalized()*b)
            sheet(node,mat,shape,3,3,flip=sign<0,wear=.44)

def atlas(rect,u,v):
    x,y,w,h=rect
    return ((x+w*u)/4096,1-(y+h*(1-v))/4096)

RECTS={
    "left":(118,185,1770,326), "right":(2208,185,1770,326),
    "bonnet":(121,820,870,820), "roof":(1151,819,720,929),
    "bootlid":(2050,885,900,490), "wing":(3091,842,900,208),
    "bumper_F":(116,1874,1760,410), "bumper_R":(2215,1874,1760,410),
    "scoop":(123,2646,480,238), "rocker_l":(150,3122,1550,124),
    "rocker_r":(2280,3122,1550,124), "misc":(82,3660,3910,370),
    "left_cabin":(118,566,1770,179), "right_cabin":(2208,566,1770,179),
    "mirror_L":(716,2650,342,200), "mirror_R":(1194,2650,342,200),
    "front_wrap_l":(1854,2450,431,376), "front_wrap_r":(2347,2450,431,376),
    "rear_wrap_l":(2840,2450,431,376), "rear_wrap_r":(3333,2450,431,376),
    "rear_insert":(1904,2942,397,125),
    "doorcard_l":(118,3320,1590,124), "doorcard_r":(2208,3320,1590,124),
    "bonnet_wing_l":(126,3503,1230,98), "bonnet_wing_r":(2201,3503,1230,98),
    "tail_wing_l":(126,3632,1090,104), "tail_wing_r":(2201,3632,1090,104),
}
def paint_uv(key,u,v):
    return atlas(RECTS[key],u,v)

DASH_ATLAS={
    "rpm":(534,21,224,224), "speed":(785,21,224,224),
    "switches":(537,279,461,113), "trip":(537,424,460,145), "radio":(537,601,454,139),
}

def dash_uv(key,u,v):
    x,y,w,h=DASH_ATLAS[key]
    return ((x+w*u)/1024,1-(y+h*(1-v))/1024)

BODY_WIDTH=[(-2.23,.682),(-2.00,.763),(-1.68,.803),(-1.1,.810),(-.35,.813),(.35,.818),
            (.83,.825),(1.35,.824),(1.73,.807),(1.98,.777),(2.15,.689)]
BELT=[(-2.23,.820),(-2.04,.862),(-1.74,.902),(-1.39,.917),(-.65,.921),(.25,.913),
      (.77,.910),(1.25,.880),(1.66,.851),(1.93,.818),(2.15,.783)]

def opening(y):
    d=min(abs(y-1.275),abs(y+1.275))
    if d<.332:
        return .325+.374*sqrt(1-(d/.386)**2)
    return profile([(.332,.516),(.350,.482),(.372,.401),(.389,.275),(.405,.205),(.430,.205)],d)

FRONT_STATIONS=[
    (0,2.134),(.28,2.131),(.49,2.119),(.59,2.098),(.66,2.074),
    (.711,2.033),(.752,1.981),(.780,1.912),(.800,1.794),(.819,1.652),
]

def front_plan(x):
    return profile(FRONT_STATIONS,abs(x))

def nose_edge_height(x):
    t=clamp(abs(x)/.775)
    return .806-.018*t*t+.007*t**5

TAIL_STATIONS=[
    (0,-2.214),(.25,-2.210),(.45,-2.192),(.57,-2.159),(.66,-2.119),
    (.723,-2.065),(.762,-1.990),(.792,-1.890),(.810,-1.767),(.821,-1.651),
]

def tail_plan(x):
    return profile(TAIL_STATIONS,abs(x))

def tail_edge_height(x):
    f=clamp(abs(x)/.77)
    return .841-.020*f*f+.004*f**5

def shoulder_height(y):
    height=profile(BELT,y)
    if y>1.66:
        return mix(height,nose_edge_height(.761),smooth(1.66,1.974,y))
    if y<-1.64:
        return mix(height,tail_edge_height(.762),smooth(1.64,1.989,-y))
    return height

def side_x(y,z):
    belt=profile(BELT,y)
    t=clamp((z-.18)/(belt-.18))
    # The shoulder rolls into the deck with a narrow highlight. The lower door
    # folds in below its character line. Wheel blister dies into both features.
    section=profile([(0,-.072),(.16,-.041),(.29,-.014),(.50,-.010),(.73,.002),(.89,.003),(1,-.020)],t)
    dz=z-.325
    dy=min(abs(y-1.275),abs(y+1.275))
    r=sqrt(dy*dy+(dz*1.01)**2)
    rear=1-smooth(-.92,-.64,y)
    crease=math.exp(-((r-.381)/mix(.062,.079,rear))**2)
    field=math.exp(-((r-.415)/mix(.145,.182,rear))**2)
    flare=(mix(.040,.036,rear)*crease+mix(.024,.028,rear)*field)*(1-smooth(.73,.94,z))
    return profile(BODY_WIDTH,y)+section+flare

def lower_edge(y):
    return min(opening(y),profile(BELT,y)-.043)

def bumper_split(y):
    z=.677 if y>0 else .653
    return mix(.211,z,smooth(1.651,1.823,abs(y)))


def side_tex(s,y,z):
    # The two door graphics read left to right as viewed from outside the car.
    u=(y+2.12)/4.25
    return paint_uv("right" if s>0 else "left",u if s>0 else 1-u,(z-.19)/.744)

def side_panel(s,node,yl,yh,n,tail_sweep=0,nose_sweep=0):
    def coordinates(u,v):
        y=mix(yl+tail_sweep*(1-v)**2,yh+nose_sweep*(1-v)**2,u)
        low=max(lower_edge(y),bumper_split(y)+.004) if abs(y)>1.65 else lower_edge(y)
        high=shoulder_height(y)
        z=mix(low,high,v)
        return y,z
    def shape(u,v):
        y,z=coordinates(u,v)
        # Local edge roll precedes the real open gap, with a dark return inside.
        dist=min((yh-yl)*u,(yh-yl)*(1-u),.65*v,.65*(1-v))
        ease=.0038*(1-smooth(0,.012,dist))
        return s*(side_x(y,z)-ease),y,z
    def uv(u,v):
        return side_tex(s,*coordinates(u,v))
    sheet(node,"paint",shape,n,20,uv,flip=s<0)
    for axis,end in ((0,0),(0,1),(1,0),(1,1)):
        def lip(u,v):
            p=Vector(shape(end,u) if axis==0 else shape(u,end))
            p.x-=s*.018*v
            return p
        sheet(node,"trim",lip,27 if axis==0 else n,1,flip=(s<0) ^ (end==1))

def bonnet_width(station):
    return profile([(.855,.706),(1.06,.717),(1.52,.717),(1.92,.708),(2.134,.685)],station)

def bonnet_loft(x,station):
    follow=smooth(1.50,2.134,station)
    y=station+(front_plan(x)-2.134)*follow
    u=abs(x)/.77
    center=profile([(.855,.943),(1.10,.925),(1.43,.900),(1.70,.873),(1.98,.837),(2.134,.806)],station)
    z=center-.025*u*u+.006*sin(PI*smooth(.86,2.1,station))*(1-u*u)
    z=mix(z,nose_edge_height(x),smooth(1.85,2.134,station))
    return x,y,z

def boot_width(station):
    return profile([(-2.214,.646),(-2.07,.673),(-1.82,.689),(-1.603,.688)],station)

def boot_loft(x,station):
    follow=smooth(1.73,2.214,-station)
    y=station+(tail_plan(x)+2.214)*follow
    center=profile([(-2.214,.841),(-2.07,.887),(-1.84,.917),(-1.603,.943)],station)
    z=center-.021*(x/.77)**2
    z=mix(z,tail_edge_height(x),smooth(1.93,2.214,-station))
    return x,y,z

def deck(sx,y,kind):
    if kind=="bonnet":
        return bonnet_loft(sx*bonnet_width(y),y)
    return boot_loft(sx*boot_width(y),y)

def shoulder_caps():
    for side in (-1,1):
        island="bonnet_wing_l" if side<0 else "bonnet_wing_r"
        def cap(u,v):
            station=mix(.856,2.134,v)
            x0=bonnet_width(station)+.004
            edge_y=mix(station,front_plan(.757),smooth(1.50,2.134,station))
            edge_z=shoulder_height(edge_y)
            x1=side_x(edge_y,edge_z)
            x=mix(x0,x1,u)
            _,inner_y,inner_z=bonnet_loft(side*x,station)
            _,rail_y,rail_z=bonnet_loft(side*x1,station)
            y=inner_y+(edge_y-rail_y)*u*u
            z=inner_z+(edge_z-rail_z)*u*u
            return side*x,y,z
        sheet("body","paint",cap,9,43,lambda u,v:paint_uv(island,v,u),flip=side<0)
        sheet("body","trim",lambda u,v:(cap(0,u)[0],cap(0,u)[1],cap(0,u)[2]-.010*v),
              43,2,flip=side>0)

def rear_quarter_caps():
    for side in (-1,1):
        island="tail_wing_l" if side<0 else "tail_wing_r"
        def cap(u,v):
            station=mix(-2.214,-1.603,v)
            inner=boot_width(station)+.004
            edge_y=mix(station,tail_plan(.762),smooth(1.73,2.214,-station))
            edge_z=shoulder_height(edge_y)
            outer=side_x(edge_y,edge_z)
            x=mix(inner,outer,u)
            _,y0,z0=boot_loft(side*x,station)
            _,y1,z1=boot_loft(side*outer,station)
            return side*x,y0+(edge_y-y1)*u*u,z0+(edge_z-z1)*u*u
        sheet("body","paint",cap,7,31,lambda u,v:paint_uv(island,v,u),flip=side<0)
        sheet("body","trim",lambda u,v:(cap(0,u)[0],cap(0,u)[1],cap(0,u)[2]-.008*v),
              31,1,flip=side>0)

def panel_deck(node,y0,y1):
    def skin(u,v):
        sx=mix(-1,1,u)
        y=mix(y0,y1,v)
        x,yy,z=deck(sx,y,node)
        roll=.0021*(1-smooth(0,.013,min((y1-y0)*v,(y1-y0)*(1-v),1.54*u,1.54*(1-u))))
        return x,yy,z-roll
    sheet(node,"paint",skin,46,52,lambda u,v:paint_uv(node,1-u,1-v) if node=="bonnet" else paint_uv(node,u,v))
    for axis,end in ((0,0),(0,1),(1,0),(1,1)):
        def lip(u,v):
            p=Vector(skin(end,u) if axis==0 else skin(u,end))
            p.z-=.010*v
            return p
        sheet(node,"trim",lip,48,1,flip=(axis==0)^(end==0))


def side_cabin(s,u,v,inset=0):
    yf=mix(.849,.361,v)+.025*sin(PI*v)
    yr=mix(-1.668,-1.146,v)-.005*sin(PI*v)
    y=mix(yf,yr,u)
    bottom=profile(BELT,y)-.004
    rz=profile([(-1.18,1.321),(-.78,1.357),(-.26,1.365),(.05,1.355),(.40,1.328)],y)
    z=mix(bottom,rz,v)
    x=mix(side_x(y,bottom)-.022, .595-.027*(2*u-1)**2,v)+.016*sin(PI*v)
    return s*(x-inset),y,z

def roof_skin(u,v):
    edge=side_cabin(1,v,1)
    x=mix(-edge[0],edge[0],u)
    a=(2*u-1)**2
    y=edge[1]+(.025*(1-v)-.025*v)*(1-a)
    z=edge[2]+.025*(1-a)
    return x,y,z

def roof_height(x,y):
    low,high=0,1
    for _ in range(15):
        v=(low+high)/2
        width=side_cabin(1,v,1)[0]
        _,yy,z=roof_skin(.5+.5*x/width,v)
        if yy>y:
            low=v
        else:
            high=v
    return z

def cabin():
    sheet("body","paint",roof_skin,42,48,lambda u,v:paint_uv("roof",1-u,v),flip=True)
    for s, label in ((-1,"left_cabin"),(1,"right_cabin")):
        def section(node,mat,u0,u1,v0,v1,inset,n,m,rounding=0):
            def surface(u,v):
                bulge=rounding*sin(PI*u)
                return side_cabin(s,mix(u0,u1,u),mix(v0,v1,v),inset-bulge)
            sheet(node,mat,surface,n,m,
                  lambda u,v:paint_uv(label,(1-mix(u0,u1,u)) if s>0 else mix(u0,u1,u),mix(v0,v1,v)),
                  flip=s>0)
        section("body","paint",0,.036,0,1,0,7,21,.005)
        section("body","paint",.867,1,0,1,0,11,22,.002)
        section("body","paint",.036,.867,.963,1,0,54,5,.001)
        section("body","trim",.035,.868,.005,.048,.001,51,5,.003)
        section("body","trim",.473,.505,.039,.965,.001,9,22,.008)
        section("body","trim",.752,.764,.043,.965,.001,5,20,.003)
        for lo,hi in ((.037,.472),(.506,.751),(.765,.866)):
            section("glass","glass",lo+.005,hi-.005,.043,.964,.0031,24,19)
            for offset in (lo,hi):
                path=[side_cabin(s,offset,mix(.044,.966,j/22),.0003) for j in range(23)]
                tube("body","trim",path,.0041,7)
        for v,r in ((.968,.0029),(.044,.0036)):
            pts=[side_cabin(s,mix(.035,.868,u/47),v,-.0018) for u in range(48)]
            tube("body","trim",pts,r,7)
    for end in (0,1):
        def wind(u,v,raise_z=0):
            a=2*u-1
            x,y,z=side_cabin(1,end,v)
            y+=(1 if end==0 else -1)*(.043+.022*v)*(1-a*a)
            return a*x,y,z+(.015+.009*v)*(1-a*a)+raise_z
        for s0,s1,t0,t1,n,m in ((0,1,0,.037,34,4),(0,1,.962,1,34,4),
                                (0,.016,.033,.966,3,22),(.984,1,.033,.966,3,22)):
            sheet("body","trim",lambda u,v:wind(mix(s0,s1,u),mix(t0,t1,v)),n,m,flip=end==0)
        sheet("glass","glass",lambda u,v:wind(mix(.012,.988,u),mix(.033,.964,v),.0033),31,23,flip=end==0)

def fascia(sfront):
    front=sfront==1
    node="bumper_F" if front else "bumper_R"
    nose=2.134 if front else 2.214
    corner=1.665
    def point(u,v):
        f=sin(PI*(u-.5))
        if front:
            x=.819*f
            y=front_plan(x)
            top=bumper_split(y)
            z=mix(.193+.025*abs(f)**11,top,v)
            blend=smooth(.79,1,abs(f))
            x=mix(x,math.copysign(side_x(y,z)+.003,f),blend)
            return x,y,z
        x=.821*f
        y=tail_plan(x)
        z=mix(.216+.016*abs(f)**11,bumper_split(y),v)
        blend=smooth(.79,1,abs(f))
        x=mix(x,math.copysign(side_x(y,z)+.003,f),blend)
        return x,y,z
    def surface(u,v):
        x,y,z=point(u,v)
        # The one continuous grid avoids cracks between the upper and lower
        # rails and the two bumper corners where they meet the intake cut.
        depth=(.011*sin(PI*v)-.007*(1-smooth(0,.07,v)))*sin(PI*u)**.56
        return x,y+sfront*depth,z
    if front:
        def sections(bands):
            seq=[]
            for lo,hi,n in bands:
                seq.extend(mix(lo,hi,j/n) for j in range(n))
            return seq+[bands[-1][1]]
        us=sections(((0,.286,23),(.286,.714,27),(.714,1,23)))
        vs=sections(((0,.19,10),(.19,.815,21),(.815,1,11)))
        verts=[surface(u,v) for v in vs for u in us]
        uvs=[paint_uv(node,1-u,v) for v in vs for u in us]
        n=len(us)
        faces=[]
        for j in range(len(vs)-1):
            for i in range(n-1):
                if 10<=j<31 and 23<=i<50:
                    continue
                k=j*n+i
                faces.append((k+n,k+n+1,k+1,k))
        mesh(node,"paint",verts,faces,uvs)
        frame=[]
        for i in range(64):
            a=TAU*i/64
            power=.26
            u=.5+.214*math.copysign(abs(cos(a))**power,cos(a))
            v=.503+.314*math.copysign(abs(sin(a))**power,sin(a))
            x,y,z=point(u,v)
            frame.append((x,y+.009,z))
        tube(node,"trim",frame+[frame[0]],.011,9,False)
        box(node,"trim",(0,2.049,.440),(1.040,.057,.314),.035)
        box(node,"metal_dark",(0,2.078,.444),(.948,.035,.258),.024)
        for k in range(17):
            z=.328+.0143*k
            tube(node,"metal_bright",[(-.462,2.097,z),(0,2.101,z),(.462,2.097,z)],.0014,5)
        for k in range(43):
            x=-.458+.0218*k
            tube(node,"mesh",[(x,2.105,.321),(x,2.105,.570)],.0011,4)
        for center in (.211,.789):
            def fog(u,v,d=0):
                t=center+(2*u-1)*.041*(.84+.16*sin(PI*v)**.6)
                altitude=.365+.163*v
                x,y,z=point(t,altitude)
                depth=.011*sin(PI*altitude)*sin(PI*t)**.56
                return x,y+depth+d,z
            sheet(node,"trim",lambda u,v:fog(u,v,.003),14,9,flip=True)
            sheet("lamps","lamp_head",lambda u,v:fog(mix(.055,.945,u),mix(.14,.85,v),.0055),
                  12,7,flip=True)
            for j in range(11):
                tube("lamps","lamp_reflector",[fog(.09+.081*j,mix(.17,.82,i/4),.007) for i in range(5)],
                     .0010,4)
            sheet("lamps_glass","lamp_glass",lambda u,v:fog(mix(.055,.945,u),mix(.14,.85,v),.009),
                  15,8,flip=True)
        band=[point(i/90,.108) for i in range(91)]
        tube(node,"trim",band,.0045,7)
    else:
        sheet(node,"paint",surface,96,26,lambda u,v:paint_uv(node,u,v))
        rub_strip=[]
        for i in range(63):
            x,y,z=point(mix(.165,.835,i/62),.306)
            rub_strip.append((x,y-.017,z))
        tube(node,"trim",rub_strip,.013,8)
        box(node,"trim",(0,-2.222,.543),(.465,.030,.126),.017)

def wheel_arches():
    for s in (-1,1):
        key="left" if s<0 else "right"
        for cy in (-1.275,1.275):
            def rim(u,v):
                y=cy+mix(-.401,.382 if cy>0 else .401,u)
                z=lower_edge(y)-.006
                return s*(side_x(y,z)-mix(.004,.079,v)),y,z-.010*sin(v*PI/2)
            sheet("body","trim",rim,56,3,flip=s>0)
        def sill(u,v):
            y=mix(-.89,.881,u)
            z=mix(.19,.265,v)+.009*abs(2*u-1)**6
            x=side_x(y,z)+.006+.024*sin(PI*v)**.7
            return s*x,y,z
        sheet("body","paint",sill,55,12,lambda u,v:paint_uv("rocker_l" if s<0 else "rocker_r",1-u if s<0 else u,v),flip=s<0)
        pts=[sill(i/34,.12) for i in range(35)]
        tube("body","trim",pts,.006,7)

def basic_wheels():
    for key,(x,y,z) in PIVOTS.items():
        if not key.startswith("wheel_"):
            continue
        s=1 if x>0 else -1
        axis=(s,0,0)
        center=(x,y,z)
        lathe(key,"tyre",center,axis,[(-.092,.232),(-.094,.271),(-.093,.295),(-.079,.313),
             (-.056,.321),(0,.322),(.057,.321),(.080,.313),(.093,.296),(.096,.272),(.088,.230),
             (.077,.211),(-.078,.211),(-.092,.232)],64)
        lathe(key,"rim",center,axis,[(-.082,.218),(-.080,.229),(.083,.229),(.096,.225),(.099,.215),
             (.081,.207),(.065,.201),(-.077,.205),(-.082,.218)],52)
        lathe(key,"rim",center,axis,[(.007,.001),(.005,.069),(.034,.077),(.061,.064),(.070,.040),(.073,.001)],42)
        for i in range(11):
            a=i*TAU/11
            section=[(.052,.023,.056),(.071,.022,.061),(.101,.015,.062),
                     (.148,.013,.069),(.183,.011,.085),(.208,.012,.091),(.224,.013,.092)]
            corners=[(-.82,0),(.82,0),(1,-.003),(.99,-.013),(.67,-.017),
                     (-.67,-.017),(-.99,-.013),(-1,-.003)]
            vs=[]
            for r,w,d in section:
                for t,b in corners:
                    theta=a+t*w/r+.061*(r-.052)/.172
                    vs.append((x+s*(d+b),y+r*cos(theta),z+r*sin(theta)))
            fs=[]
            n=len(corners)
            for j in range(len(section)-1):
                for k in range(n):
                    m=(k+1)%n
                    f=(j*n+k,(j+1)*n+k,(j+1)*n+m,j*n+m)
                    fs.append(f if s>0 else f[::-1])
            mesh(key,"rim",vs,fs,wear=.42)

def build_shape():
    for s,label in ((-1,"L"),(1,"R")):
        side_panel(s,"body",-1.990,-.999,62,0,-.016)
        side_panel(s,"door_R"+label,-.994,-.509,42,-.016,-.029)
        side_panel(s,"door_F"+label,-.504,.690,58,-.029,.027)
        side_panel(s,"body",.695,1.981,75,.027,-.006)
    panel_deck("bonnet",.855,2.130)
    shoulder_caps()
    panel_deck("bootlid",-2.210,-1.603)
    rear_quarter_caps()
    cabin()
    wheel_arches()
    fascia(1)
    fascia(-1)
    basic_wheels()


def materials():
    metadata={}
    preview=ROOT.parents[1]/"cache/car_b"/f"{PACKAGE.name}-paint-preview.jpg"
    for name,(rgb,rough,metal,coat) in SPECS.items():
        mat=bpy.data.materials.new(name)
        mat.diffuse_color=(*rgb,1)
        mat.use_nodes=True
        nt=mat.node_tree
        shader=nt.nodes.get("Principled BSDF")
        shader.inputs["Base Color"].default_value=(*rgb,1)
        shader.inputs["Roughness"].default_value=rough
        shader.inputs["Metallic"].default_value=metal
        shader.inputs["Coat Weight"].default_value=coat
        files={}
        if name=="paint":
            for purpose,file in (("livery_mask","livery_mask.png"),("decals","livery_decals.webp")):
                if (TEX/file).exists():
                    files[purpose]=file
            if preview.exists() and not DRAFT:
                tex=nt.nodes.new("ShaderNodeTexImage")
                tex.image=bpy.data.images.load(str(preview),check_existing=True)
                nt.links.new(tex.outputs["Color"],shader.inputs["Base Color"])
        if name in {"glass","lamp_glass"}:
            shader.inputs["Alpha"].default_value=.22 if name=="glass" else .16
            mat.diffuse_color=(*rgb,.22 if name=="glass" else .16)
        for suffix,purpose in (("col.jpg","base_color"),("nrm.jpg","normal"),("rough.jpg","roughness")):
            file=TEX/(name+"_"+suffix)
            if not file.exists():
                continue
            files[purpose]=file.name
            tex=nt.nodes.new("ShaderNodeTexImage")
            tex.image=bpy.data.images.load(str(file),check_existing=True)
            if purpose=="normal":
                tex.image.colorspace_settings.name="Non-Color"
                nm=nt.nodes.new("ShaderNodeNormalMap")
                nm.inputs["Strength"].default_value=.22 if name=="tyre" else .37
                nt.links.new(tex.outputs["Color"],nm.inputs["Color"])
                nt.links.new(nm.outputs["Normal"],shader.inputs["Normal"])
            else:
                if purpose=="roughness":
                    tex.image.colorspace_settings.name="Non-Color"
                nt.links.new(tex.outputs["Color"],shader.inputs["Base Color" if purpose=="base_color" else "Roughness"])
        metadata[name]={"base_color":list(rgb),"roughness":rough,"metallic":metal,"clearcoat":coat,"textures":files}
    if not DRAFT:
        temp=TEX/".materials.build.json"
        metadata["needles"]={
            "needle_rpm":{"zero":0.0,"full_scale":-1.5*PI,"maximum":9000,"unit":"rpm"},
            "needle_speed":{"zero":0.0,"full_scale":-1.5*PI,"maximum":240,"unit":"km/h"},
        }
        temp.write_text(json.dumps(metadata,indent=2)+"\n")
        temp.replace(TEX/"materials.json")

def objects():
    built={}
    for name,g in geo.items():
        if not g.faces:
            continue
        me=bpy.data.meshes.new(name+"_geometry")
        origin=Vector(PIVOTS[name])
        rot=ROT.get(name,Matrix.Identity(3))
        inv=rot.transposed()
        me.from_pydata([inv@(Vector(v)-origin) for v in g.vertices],[],[f[0] for f in g.faces])
        me.update()
        uv=me.uv_layers.new(name="UVMap")
        colors=me.color_attributes.new(name="COLOR_0",type="BYTE_COLOR",domain="POINT")
        uv_values=[]
        for poly,(_,mat,tex,smoothing) in zip(me.polygons,g.faces):
            poly.material_index=SLOTS[mat]
            poly.use_smooth=smoothing
            uv_values.extend(x for pair in tex for x in pair)
        uv.uv.foreach_set("vector",array.array("f",uv_values))
        for mat in SPECS:
            me.materials.append(bpy.data.materials[mat])
        me.polygons.foreach_set("material_index",array.array("i",(SLOTS[f[1]] for f in g.faces)))
        obj=bpy.data.objects.new(name,me)
        bpy.context.collection.objects.link(obj)
        obj.location=origin
        obj.rotation_mode="QUATERNION"
        obj.rotation_quaternion=rot.to_quaternion()
        built[name]=obj
    bpy.context.view_layer.update()
    assemble_colors(built)
    return built

def assemble_colors(built):
    tree=None
    if not DRAFT:
        vs,fs=[],[]
        for name,g in geo.items():
            if name in {"glass","lamps_glass","crew_driver","crew_codriver"}:
                continue
            start=len(vs)
            vs.extend(g.vertices)
            fs.extend(tuple(start+j for j in face) for face,_,_,_ in g.faces)
        tree=BVHTree.FromPolygons(vs,fs)
    rays=[(.226,.0,.974),(-.429,.393,.815),(.058,-.659,.75),(.475,.619,.625),
          (-.835,-.148,.53),(.732,-.465,.50),(-.279,.907,.32),(-.409,-.888,.21)]
    for name,obj in built.items():
        g=geo[name]
        rot=ROT.get(name,Matrix.Identity(3))
        edges=defaultdict(list)
        for face in obj.data.polygons:
            for edge in face.edge_keys:
                edges[edge].append(face.index)
        convexity=[0.0]*len(g.vertices)
        for (left,right),adjacent in edges.items():
            if len(adjacent)!=2:
                continue
            p,q=(obj.data.polygons[i] for i in adjacent)
            # On convex edges the face normals diverge across the shared edge.
            change=(q.normal-p.normal).dot(q.center-p.center)
            if change>0:
                angle=1-clamp(p.normal.dot(q.normal),-1,1)
                convexity[left]=max(convexity[left],angle)
                convexity[right]=max(convexity[right],angle)
        color=[]
        for index,vertex in enumerate(obj.data.vertices):
            x,y,z=g.vertices[index]
            dirt=clamp(.90*(1-smooth(.20,.90,z))+.24*(1-smooth(-2.1,-1.35,y))*(1-smooth(.5,1.16,z)))
            if name in {"glass","lamps_glass","interior","crew_driver","crew_codriver","steering_wheel","hands","needle_rpm","needle_speed"}:
                dirt*=.11
            nor=rot@vertex.normal
            visible=1
            if tree and name not in {"glass","lamps_glass"} and nor.length>.1:
                up=Vector((0,0,1)).rotation_difference(nor)
                p=Vector((x,y,z))+nor*.009
                misses=sum(tree.ray_cast(p,up@Vector(d),.65)[0] is None for d in rays)
                visible=.28+.72*misses/len(rays)
            color.extend((visible,dirt,clamp(g.attrs[index]*.48+convexity[index]*.92),1))
        obj.data.color_attributes["COLOR_0"].data.foreach_set("color",array.array("f",color))
        obj.data.color_attributes.active_color_index=0
        obj.data.color_attributes.render_color_index=0

def export(path):
    target=path.with_name("."+path.stem+".build.glb")
    bpy.ops.export_scene.gltf(filepath=str(target),export_format="GLB",export_yup=True,
                              export_vertex_color="ACTIVE",export_all_vertex_colors=True,export_normals=True,export_texcoords=True,
                              export_animations=False,export_cameras=False,export_lights=False,
                              export_image_format="JPEG",export_jpeg_quality=90)
    target.replace(path)

if __name__=="__main__":
    build_shape()
    if not DRAFT:
        import detail
        detail.build(sys.modules[__name__])
    materials()
    built=objects()
    for obj in built.values():
        obj.data.calc_loop_triangles()
    triangles=sum(len(obj.data.loop_triangles) for obj in built.values())
    print("LOD 0",triangles)
    if not DRAFT and triangles>260000:
        raise RuntimeError(f"Hero car exceeds LOD0 triangle budget: {triangles}")
    export(OUT/"car.glb")
    if not DRAFT and "lods" in args:
        import levels
        levels.build(sys.modules[__name__],built)

