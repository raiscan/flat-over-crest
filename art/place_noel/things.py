"""What stands beside the road and in the village of Santa's Wood. Own geometry on the shared prop pictures (art/props/atlas.py).
Usage: <venv with numpy and OpenCV> art/place_noel/things.py   -> assets/props/noel.glb, noel.webp"""
import sys
import json
from math import cos, floor, hypot, pi, sin, sqrt, tau
from pathlib import Path
from random import Random

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT/"art/props"))
from materials import *
from mesh import Mesh, cross, save_glb, sub, unit
from santa import picture, santa

# materials of our own, painted by src/gfx/noel/things.ts
FLAME, WINDOW, PAINTED, WRAP, NEEDLES, ICE, STAR, YARN, GOLD, TALL, BOARDS, BALL = 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 55
WHITE, COAL, IRON = "f1f3f6", "1d1c1e", "2b2a2c"
PAPERS = ("b81d24", "1f7a3c", "27489e", "d9a13a")
FOOT = 2.4 # how far a wall goes down into the ground: the village stands on a slope


def fill(p):
    """triangles of a flat outline that may have bays (points as pairs, counter-clockwise)"""
    left=list(range(len(p))); out=[]; turn=lambda a,b,c:(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    if sum(p[i-1][0]*p[i][1]-p[i][0]*p[i-1][1] for i in range(len(p)))<0: left.reverse()
    while len(left)>2:
        for i in range(len(left)):
            a,b,c=left[i-1],left[i],left[(i+1)%len(left)]
            if turn(p[a],p[b],p[c])>1e-9 and not any(k not in (a,b,c) and min(turn(p[a],p[b],p[k]),turn(p[b],p[c],p[k]),turn(p[c],p[a],p[k]))>=0 for k in left): out.append((a,b,c)); left.pop(i); break
        else: break
    return out


def hash3(i,j,k):
    n=(i*374761393+j*668265263+k*2147483647)&0xffffffff
    n=((n^(n>>13))*1274126177)&0xffffffff
    return ((n^(n>>16))&0xffff)/65535


def noise(x,y,z):
    i,j,k=floor(x),floor(y),floor(z); u,v,w=x-i,y-j,z-k; u,v,w=(t*t*(3-2*t) for t in (u,v,w))
    r=0
    for a in (0,1):
        for b in (0,1):
            for c in (0,1): r+=hash3(i+a,j+b,k+c)*(u if a else 1-u)*(v if b else 1-v)*(w if c else 1-w)
    return r


def pipe(m,path,radii,sides,mat,col,rep=1.,caps=True):
    """a round rod along any line; col may be a function of (how far along, how far round)"""
    pts,uv,colours=[],[],[]; length=0; frame=None; sums=[0]
    for a,b in zip(path,path[1:]): length+=hypot(*sub(b,a)); sums.append(length)
    for i,p in enumerate(path):
        axis=unit(sub(path[min(i+1,len(path)-1)],path[max(i-1,0)]))
        if frame is None: frame=unit(cross(axis,(0,0,1) if abs(axis[2])<.8 else (0,1,0)))
        d=sum(x*y for x,y in zip(frame,axis)); frame=unit(tuple(x-y*d for x,y in zip(frame,axis))); up=cross(frame,axis) # this way round the outside is outside
        r=radii[i] if isinstance(radii,(list,tuple)) else radii
        for j in range(sides+1):
            t=tau*(j%sides)/sides; pts.append(tuple(p[k]+r*(frame[k]*cos(t)+up[k]*sin(t)) for k in range(3))); uv.append((j/sides,sums[i]*rep)); colours.append(col(sums[i],j/sides) if callable(col) else col)
    m.grid(pts,uv,len(path),sides,mat,colours if callable(col) else col)
    if caps:
        for ring,axis in ((pts[:sides],unit(sub(path[0],path[1]))),(pts[-sides-1:-1][::-1],unit(sub(path[-1],path[-2])))):
            m.poly(ring,mat,col(0,0) if callable(col) else col,normals=[axis]*sides)


def lump(m,c,r,seed,amp,sides,rows,mat=SNOW,col=WHITE,squash=(1,1,1),ridges=0.,low=-1.):
    """a ball rolled by hand: dents, flats and the seams of the rolled layers"""
    pts,uv=[],[]
    for i in range(rows+1):
        a=pi*(i/rows-.5)*.999; y,q=sin(a),cos(a)
        for j in range(sides+1):
            t=tau*(j%sides)/sides; d=(q*cos(t),y,q*sin(t)); k=[v*2.1+seed*7.3 for v in d]
            f=1+amp*(noise(*k)-.5)*2+amp*.45*(noise(*(v*2.3 for v in k))-.5)*2+ridges*sin(d[0]*13+noise(*k)*6)*q
            pts.append((c[0]+d[0]*r*f*squash[0],c[1]+max(low,d[1])*r*f*squash[1],c[2]+d[2]*r*f*squash[2])); uv.append((j/sides*3,i/rows*2))
    m.grid(pts,uv,rows+1,sides,mat,col)


# ------------------------------------------------------------------------------------------------ snowmen
def snowman(lod,seed):
    m,rng=Mesh(),Random(seed); n=(22,13,8)[lod]; k=(15,9,6)[lod]
    lump(m,(0,.40,0),.52,seed,.055,n,k,squash=(1.02,.90,1),ridges=.012)
    lump(m,(.012,1.04,.01),.385,seed+3,.05,n,k,squash=(1,.93,1),ridges=.012)
    lump(m,(-.01,1.53,-.005),.262,seed+5,.045,n,k,squash=(1,.97,1),ridges=.008)
    if lod<2:
        for y,r,s in ((.75,.40,seed+9),): lump(m,(0,y,0),r,s,.07,n-2,5,squash=(1,.22,1)) # snow patted into the joints
        lump(m,(0,.05,0),.70,seed+15,.16,n-2,5,squash=(1.05,.26,1)) # trodden round its foot
    face=1.53
    def on(cx,cy,r,a,e): return (r*sin(a)*cos(e)+cx,cy+r*sin(e),-r*cos(a)*cos(e))
    def coal(p,r): lump(m,p,r,rng.random()*50,.22,(7,5,4)[lod],(5,4,3)[lod],PLAIN,COAL)
    for s in (-1,1): coal(on(-.01,face,.252,s*.36,.24),.030)
    if lod<2:
        for i in range(6): a=(i-2.5)/2.5; coal(on(-.01,face,.252,a*.46,-.36+.17*a*a),.0155)
    for i in range(3): coal(on(.012,1.02,.372,.03*(i-1),.40-i*.36),.027)
    # carrot
    def carrot(t,u): return (.86-.10*(int(t*47)%3==0),.36-.05*(int(t*47)%3==0),.07)
    p=on(-.01,face,.235,.02,-.02); pipe(m,[p,(p[0]+.006,p[1]+.004,p[2]-.09),(p[0]+.012,p[1]-.006,p[2]-.18),(p[0]+.020,p[1]-.024,p[2]-.262)],[.034,.028,.017,.003],(9,6,4)[lod],PLAIN,carrot)
    # arms: two real twigs
    for s in (-1,1):
        a=(s*.33,1.10,-.02); b=(s*.62,1.24+.05*rng.random(),-.06); c=(s*.90,1.34+.16*rng.random(),-.12)
        pipe(m,[a,b,c],[.017,.013,.007],(6,4,3)[lod],BARK,"8a7360",3)
        if lod<2:
            for q in range(3):
                e=rng.uniform(-.5,.9); start=tuple(b[i]+(c[i]-b[i])*(.45+.27*q) for i in range(3)); pipe(m,[start,(start[0]+s*.15*cos(e),start[1]+.15*sin(e),start[2]-.05*rng.random())],[.007,.003],(4,3)[lod],BARK,"8a7360",3)
    # scarf: a loose ring and two ends
    ring=[(cos(t)*(.262+.012*sin(t*3)),1.335+.014*sin(t*2+1),sin(t)*(.262+.010*cos(t*4))) for t in [tau*i/(20,12,8)[lod] for i in range((20,12,8)[lod]+1)]]
    pipe(m,ring,[.056]*len(ring),(8,6,4)[lod],YARN,"ffffff",2.2,False)
    for x,l,z in ((.09,.50,-.335),(.17,.40,-.305)):
        w=.062; ps=[(x-w,1.33,z+.03),(x+w,1.33,z+.03),(x-w+.01,1.33-l*.5,z-.095),(x+w+.01,1.33-l*.5,z-.08),(x-w+.03,1.33-l,z-.105),(x+w+.03,1.33-l+.02,z-.09)]
        uv=[(0,0),(.3,0),(0,.5),(.3,.5),(0,1),(.3,1)]; f=[(0,1,3),(0,3,2),(2,3,5),(2,5,4)]
        for d,o in ((1,0),(-1,.012)): m.poly([(a,b,c+o) for a,b,c in ps],YARN,"ffffff",uv=uv,normals=[(0,.12*d,-d)]*6,faces=f if d<0 else [t[::-1] for t in f])
        # both faces look right from outside: the front one is wound towards the road
    return m


def hat(kind,lod):
    m=Mesh(); n=(18,11,7)[lod]
    if kind==0: # an old felt hat, dented, snow on its brim
        c="2a2624"; rim=[(0,.0,0,.155,.165),(0,-.012,0,.29,.30),(0,-.004,0,.315,.325),(0,.010,0,.312,.322),(0,.022,0,.16,.17),(0,.10,0,.158,.168),(0,.21,0,.150,.160),(0,.245,.01,.125,.135),(0,.225,.01,.05,.05)]
        m.surface(rim,n,CLOTH,c,caps=False); m.surface([(0,.028,0,.170,.180),(0,.032,0,.172,.182),(0,.066,0,.170,.180),(0,.068,0,.164,.174)],n,CLOTH,"6e1f1c",caps=False)
        lump(m,(.02,.225,.01),.125,3,.12,n-3,5,squash=(1,.38,1)); lump(m,(-.21,.012,.06),.10,8,.2,8,4,squash=(.75,.22,1.5))
    elif kind==1: # a knitted hat with a bobble
        m.surface([(0,-.03,0,.248,.252),(0,-.03,0,.268,.272),(0,.045,0,.272,.276),(0,.050,0,.258,.262),(0,.13,0,.238,.242),(0,.21,0,.175,.178),(0,.262,0,.085,.088),(0,.275,0,.01,.01)],n,YARN,"ffffff",caps=False,uv_scale=(3,1.4))
        lump(m,(0,.315,0),.068,4,.16,(10,7,5)[lod],(7,5,4)[lod],YARN,"ffffff")
    else: # a bucket
        m.surface([(0,.0,0,.215,.215),(0,.016,0,.222,.222),(0,.02,0,.212,.212),(0,.15,0,.188,.188),(0,.155,0,.194,.194),(0,.165,0,.186,.186),(0,.29,0,.162,.162),(0,.30,0,.150,.150)],n,ZINC,"a9b0b4",uv_scale=(2,1)); lump(m,(0,.30,0),.15,6,.12,n-3,5,squash=(1,.42,1))
        if lod<2: pipe(m,[(cos(t)*.215,.08,-.10-.20*sin(t)) for t in [pi*i/8 for i in range(9)]],.006,4,ZINC,"6b7074",2)
    return m


# ------------------------------------------------------------------------------------------------ along the road
def cane(lod):
    m=Mesh(); r,h,bend=.052,1.30,.21; path=[(0,-.25,0),(0,.1,0)]+[(0,.1+(h-.1)*i/(8,4,2)[lod],0) for i in range(1,(8,4,2)[lod]+1)]
    k=(11,7,5)[lod]; path+=[(bend-bend*cos(pi*1.08*i/k),h+bend*sin(pi*1.08*i/k),0) for i in range(1,k+1)]
    m_=[r]*(len(path)-1)+[r*.82]; pipe(m,path,m_,(14,9,6)[lod],PAINTED,"ffffff",1.)
    if lod<2: # a bow and a little snow in the bend and round the foot
        for s in (-1,1): pipe(m,[(0,1.02,-.062),(s*.09,1.09,-.10),(s*.155,1.06,-.075),(s*.10,.995,-.085),(0,1.02,-.062)],[.012,.026,.03,.026,.012],5,CLOTH,"1f5b33"); pipe(m,[(0,1.02,-.062),(s*.05,.93,-.085),(s*.09,.83,-.08)],[.013,.021,.024],5,CLOTH,"1f5b33")
        lump(m,(0,1.02,-.068),.030,2,.1,7,5,CLOTH,"1f5b33")
    lump(m,(bend,h+bend+.045,0),.13,5,.12,(10,7,5)[lod],(5,4,3)[lod],squash=(1.05,.30,.42)); lump(m,(0,.0,0),.26,9,.2,(12,8,5)[lod],(5,4,3)[lod],squash=(1,.42,1))
    return m


def lantern(lod):
    """a shepherd's crook of black iron with a storm lantern"""
    m=Mesh(); n=(8,6,4)[lod]; pipe(m,[(0,-.3,0),(0,1.0,0),(0,1.86,0)]+[(.17-.17*cos(t),1.86+.17*sin(t),0) for t in [pi*i/(8,5,3)[lod] for i in range(1,(8,5,3)[lod]+1)]]+[(.34,1.80,0)],[.017,.016,.015]+[.013]*((8,5,3)[lod]+1),n,PLAIN,IRON,1)
    x,y=.34,1.44
    m.box(x,y-.012,0,.185,.024,.185,PLAIN,IRON); m.box(x,y+.262,0,.19,.018,.19,PLAIN,IRON)
    for a in (-1,1):
        for b in (-1,1): m.box(x+a*.080,y+.125,b*.080,.013,.26,.013,PLAIN,IRON)
    m.box(x,y+.125,0,.142,.236,.142,FLAME,"ffffff")
    top=[(x,y+.27,0,.115,.115),(x,y+.33,0,.055,.055),(x,y+.36,0,.05,.05),(x,y+.365,0,.018,.018)]; m.surface(top,4 if lod else 8,PLAIN,IRON); lump(m,(x,y+.315,0),.095,3,.12,(9,7,5)[lod],(5,4,3)[lod],squash=(1,.62,1))
    if lod<2: pipe(m,[(x-.05,y+.36,0),(x-.03,y+.42,0),(x,y+.44,0),(x+.03,y+.42,0),(x+.05,y+.36,0)],.006,4,PLAIN,IRON)
    lump(m,(0,.0,0),.24,12,.2,(12,8,5)[lod],(5,4,3)[lod],squash=(1,.42,1))
    return m


def parcel(kind,lod):
    m=Mesh(); w,h,d=((.62,.46,.52),(.44,.62,.44),(.80,.30,.46))[kind]; b=.012
    m.box(0,h/2,0,w,h,d,WRAP,"ffffff"); band=.07 if kind<2 else .055
    m.box(0,h/2,0,band,h+b,d+b,GOLD,"ffffff"); m.box(0,h/2,0,w+b,h+b,band,GOLD,"ffffff")
    if lod<2:
        for i in range(4 if lod==0 else 2):
            t=tau*i/(4 if lod==0 else 2)+.5; r=.13; c,s=cos(t),sin(t)
            pipe(m,[(0,h,0),(c*r*.6,h+.10,s*r*.6),(c*r*1.2,h+.10,s*r*1.2),(c*r*1.1,h+.025,s*r*1.1),(0,h+.008,0)],[.010,.026,.028,.022,.010],5,GOLD,"ffffff")
        lump(m,(0,h+.015,0),.032,3,.1,6,4,GOLD,"ffffff")
        lump(m,(w*.27,h,d*.24),.13,7+kind,.2,9,4,squash=(1.1,.22,.9))
    return m


def sleigh(lod):
    """painted wood on iron runners; the front curls up, a sack and parcels ride behind the seat. -Z is forward"""
    m=Mesh(); red,dark="8c1a17","4d0f10"; k=(1,2,3)[lod]
    side=[(-1.02,.62),(-1.10,.98),(-.98,1.34),(-.72,1.40),(-.58,1.16),(-.42,.93),(-.12,.86),(.30,.86),(.62,.90),(.82,1.12),(.96,1.48),(1.12,1.66),(1.22,1.58),(1.20,1.18),(1.10,.74),(.98,.54),(.40,.46),(-.40,.46)] # (z, y), front first
    for s in (-1,1):
        for x,n in ((s*.62,s),(s*.585,-s)):
            pts=[(x+(.07*s*max(0,y-.8)),y,z) for z,y in side]; f=fill([(-z,y) for z,y in side]) # counter-clockwise as seen from +x, where -z lies to the right
            m.poly(pts,PAINT,red,uv=[(z*.6,y*.6) for _,y,z in pts],normals=[(n,0,0)]*len(pts),faces=f if n>0 else [t[::-1] for t in f])
        pipe(m,[(s*(.603+.07*max(0,y-.8)),y,z) for z,y in (side+side[:1])[::(1 if lod<2 else 2)]],.024,(7,5,4)[lod],GOLD,"ffffff")
        run=[(1.32,.10),(1.0,.055),(.2,.05),(-.8,.05),(-1.22,.09),(-1.52,.24),(-1.66,.50),(-1.58,.72),(-1.42,.76),(-1.36,.64)]; pipe(m,[(s*.60,y,z) for z,y in run],.026,(7,5,4)[lod],PLAIN,IRON)
        for z in (-.75,0,.75): pipe(m,[(s*.60,.05,z),(s*.56,.30,z+.04),(s*.60,.48,z)],.018,(6,4,3)[lod],PLAIN,IRON)
        if lod==0: pipe(m,[(s*.632,.70+.09*sin(t*3),-.55+t*.33) for t in [i*.25 for i in range(16)]],.011,5,GOLD,"ffffff")
    m.box(0,.50,-.02,1.20,.05,1.9,WOOD,"6d4a30"); m.box(0,.98,-1.03,1.18,.70,.045,PAINT,red); m.box(0,1.10,1.10,1.22,1.0,.045,PAINT,dark)
    m.box(0,.80,.05,1.14,.12,.55,CLOTH,"5b1a1a"); m.box(0,1.08,.36,1.14,.62,.11,CLOTH,"5b1a1a"); m.box(0,.62,.05,1.12,.28,.50,PAINT,dark)
    lump(m,(-.05,1.22,.74),.44,21,.10,(16,10,7)[lod],(11,7,5)[lod],CANVAS,"8a6a45",squash=(1.15,1.15,.72)); pipe(m,[(-.05,1.66,.74),(-.02,1.80,.76),(.05,1.92,.78)],[.13,.075,.15],(9,6,4)[lod],CANVAS,"8a6a45"); pipe(m,[(cos(t)*.085-.03,1.79,.76+sin(t)*.085) for t in [tau*i/8 for i in range(9)]],.013,4,GOLD,"ffffff",1,False)
    for paper,(x,y,z,w,h,d) in zip(PAPERS,((.36,1.42,.72,.30,.26,.28),(-.45,1.34,.62,.24,.32,.24),(.30,.99,-.62,.36,.26,.34),(-.26,.96,-.66,.44,.20,.30))): m.box(x,y,z,w,h,d,WRAP,paper); m.box(x,y,z,.045,h+.01,d+.01,GOLD,"ffffff"); m.box(x,y,z,w+.01,h+.01,.045,GOLD,"ffffff")
    for s in (-1,1):
        x=s*.70; m.box(x,1.22,-.94,.10,.15,.10,FLAME,"ffffff"); m.box(x,1.305,-.94,.13,.02,.13,GOLD,"ffffff"); m.box(x,1.135,-.94,.13,.02,.13,GOLD,"ffffff")
    return m


def deer(lod):
    """a reindeer in harness for the team in the sky; only ever seen far off"""
    m=Mesh(); hide,pale="5a4334","a89a8a"; n=(9,6,4)[lod]
    pipe(m,[(0,1.02,.68),(0,1.08,.52),(0,1.06,.20),(0,1.04,-.20),(0,1.10,-.48),(0,1.18,-.62)],[.10,.20,.215,.225,.20,.13],n,CLOTH,hide)
    pipe(m,[(0,1.12,-.52),(0,1.30,-.78),(0,1.48,-.96)],[.15,.115,.085],n,CLOTH,pale); pipe(m,[(0,1.50,-.90),(0,1.52,-1.06),(0,1.44,-1.25),(0,1.41,-1.33)],[.075,.088,.058,.045],n,CLOTH,hide)
    pipe(m,[(0,1.13,.66),(0,1.10,.78)],[.05,.02],4,CLOTH,pale)
    for i,(x,z) in enumerate(((-.11,-.46),(.11,-.44),(-.12,.52),(.12,.54))):
        pipe(m,[(x,1.0,z),(x,.74,z),(x,.50,z+.05),(x,.26,z-.02),(x,.06,z)],[.085,.055,.040,.030,.034],(6,5,3)[lod],CLOTH,hide) # the shader swings them
    for s in (-1,1):
        pipe(m,[(s*.05,1.58,-.96),(s*.18,1.78,-.86),(s*.30,2.02,-.82),(s*.27,2.24,-.94)],[.018,.016,.013,.006],(5,4,3)[lod],PLAIN,"9c8a72")
        for a,b in (((s*.06,1.61,-.95),(s*.10,1.72,-1.16)),((s*.24,1.90,-.83),(s*.36,2.02,-.98)),((s*.30,2.03,-.82),(s*.40,2.18,-.80))): pipe(m,[a,b],[.012,.005],3,PLAIN,"9c8a72")
        pipe(m,[(s*.05,1.55,-.92),(s*.17,1.55,-.86)],[.03,.01],4,CLOTH,hide)
    for z,r in ((-.30,.235),(-.56,.215)): pipe(m,[(cos(t)*r,1.07+sin(t)*r,z) for t in [tau*i/10 for i in range(11)]],.019,4,CLOTH,"7a1614",1,False)
    return m


# ------------------------------------------------------------------------------------------------ the village
def quad(m,a,b,c,d,mat,col,tile=1.2,uv=None):
    """a flat piece whose picture keeps its size"""
    e=hypot(*sub(b,a)); f=hypot(*sub(d,a)); m.poly([a,b,c,d],mat,col,uv=uv or [(0,0),(e/tile,0),(e/tile,f/tile),(0,f/tile)])


def window(m,x,y,z,w,h,axis,sign,lod,frame="ece8dd",glass=WINDOW,bars=(1,2)):
    """axis 'z': the wall looks along z, sign = which way"""
    def at(u,v,o): return (x+u*sign*-1 if axis=='z' else x+o*sign, y+v, z+o*sign if axis=='z' else z+u*sign)
    q=[at(-w/2,h/2,.03),at(w/2,h/2,.03),at(w/2,-h/2,.03),at(-w/2,-h/2,.03)]
    m.poly(q,glass,"ffffff",uv=[(1,0),(0,0),(0,1),(1,1)],normals=[(0,0,sign) if axis=='z' else (sign,0,0)]*4)
    def bar(u,v,bw,bh,out=.075,col=frame,mat=PAINT):
        c=at(u,v,out/2); m.box(*c,*((bw,bh,out) if axis=='z' else (out,bh,bw)),mat,col)
    t=.085
    for u in (-1,1): bar(u*(w/2+t/2),0,t,h+2*t)
    bar(0,h/2+t/2,w+2*t+.06,t,.11); bar(0,-h/2-t/2,w+2*t+.10,t*.8,.14)
    if lod<2:
        for i in range(1,bars[0]+1): bar(-w/2+w*i/(bars[0]+1),0,.035,h,.055)
        for i in range(1,bars[1]+1): bar(0,-h/2+h*i/(bars[1]+1),w,.03,.055)
        c=at(0,-h/2+.02,.09); lump(m,c,.5,x*3+z,.12,9,4,squash=(w*1.05,.10,.12) if axis=='z' else (.12,.10,w*1.05)) # snow on the sill
        c=at(0,h/2+t+.02,.07); lump(m,c,.5,x*5+z,.12,9,4,squash=(w*1.1,.09,.10) if axis=='z' else (.10,.09,w*1.1))


def snowroof(m,half,low,ridge,z0,z1,thick,lod,seed):
    """snow on a gable roof: thick, soft at its edges, hanging a little over the eaves"""
    cols=(18,10,6)[lod]; rows=(14,8,4)[lod]; pts,uv=[],[]
    for j in range(rows+1):
        v=j/rows; z=z0+(z1-z0)*v; edge=min(1.,min(v,1-v)*rows/1.3)
        for i in range(cols+1):
            u=2*i/cols-1; x=u*half*1.03; y=ridge-(ridge-low)*sqrt(u*u+.004)
            body=(1-max(0.,abs(u)-.93)/.07*.86)*(.30+.70*sqrt(edge)); soft=thick*body*(.86+.28*noise(x*.7+seed,z*.7,seed))
            pts.append((x*(1+.012*body),y+soft-(.10 if abs(u)>.97 else 0),z+(.10*(1-edge) if v>.5 else -.10*(1-edge)))); uv.append((x*.5,z*.5))
    faces,normals=[],[]
    for j in range(rows+1):
        for i in range(cols+1):
            k=lambda a,b: pts[min(rows,max(0,a))*(cols+1)+min(cols,max(0,b))]; n=unit(cross(sub(k(j+1,i),k(j-1,i)),sub(k(j,i+1),k(j,i-1)))); normals.append(n)
            if i<cols and j<rows: a=j*(cols+1)+i; faces+=[(a,a+cols+1,a+1),(a+1,a+cols+1,a+cols+2)]
    m.poly(pts,SNOW,WHITE,uv=uv,normals=normals,faces=faces)
    for s in (0,cols): # the cut edge along the eaves
        for j in range(rows):
            a,b=pts[j*(cols+1)+s],pts[(j+1)*(cols+1)+s]; c,d=(a[0]*.985,low-.05+(ridge-low)*0,a[2]),(b[0]*.985,low-.05,b[2]); q=[a,b,d,c]; q=q if s else q[::-1]; o=1 if s else -1; m.poly(q,SNOW,WHITE,normals=[(o*.8,.6,0),(o*.8,.6,0),(o,-.1,0),(o,-.1,0)])
    for e in (0,rows): # and along the gables
        for i in range(cols):
            a,b=pts[e*(cols+1)+i],pts[e*(cols+1)+i+1]; ya,yb=(ridge-(ridge-low)*abs(q[0])/half-.03 for q in (a,b)); zz=z0 if e==0 else z1; q=[a,b,(b[0],yb,zz),(a[0],ya,zz)]; o=-1 if e==0 else 1; m.poly(q if e==0 else q[::-1],SNOW,WHITE,normals=[(0,.5,o),(0,.5,o),(0,-.1,o),(0,-.1,o)] if e==0 else [(0,-.1,o),(0,-.1,o),(0,.5,o),(0,.5,o)])


def house(kind,lod):
    """a painted wooden house. The front with the door looks along -Z; wall boards in the paint of the house (BOARDS takes it from the seed)"""
    m=Mesh(); w,d,wall,rise=((8.4,6.2,2.9,3.3),(6.2,7.4,2.7,3.4),(10.6,6.4,4.9,3.1))[kind]; rng=Random(kind*7+1); hw,hd=w/2,d/2; trim="ece8dd"; turned=kind==1 # house 1 shows its gable to the street
    boards="ffffff"; base=.45
    m.masonry(0,base/2-FOOT/2,0,w+.12,base+FOOT,d+.12,STONE,"9a9894",tile=1.6)
    def side(a,b): quad(m,(a[0],base,a[1]),(b[0],base,b[1]),(b[0],base+wall,b[1]),(a[0],base+wall,a[1]),BOARDS,boards,1.)
    for a,b in (((hw,-hd),(-hw,-hd)),((-hw,hd),(hw,hd)),((-hw,-hd),(-hw,hd)),((hw,hd),(hw,-hd))): side(a,b)
    top=base+wall; ridge=top+rise; over=.55
    # the ridge runs along x for the broad houses, along z for the narrow one: build it along z and turn the points
    r=Mesh(); half=(hw if turned else hd); long=(hd if turned else hw); slope=rise/half; low=top-over*slope
    for s in (-1,1):
        e=[(s*(half+over),low,-long-over),(s*(half+over),low,long+over),(0,ridge,long+over),(0,ridge,-long-over)]; e=e if s>0 else e[::-1]; quad(r,*e,SLATE,"54504e",2.)
        u=[(s*(half+over),low-.14,-long-over),(s*(half+over),low-.14,long+over),(0,ridge-.14,long+over),(0,ridge-.14,-long-over)]; u=u[::-1] if s>0 else u; quad(r,*u,WOOD,"8d7a66",1.4)
        r.box(s*(half+over),low-.07,0,.06,.20,2*(long+over),PAINT,trim)
        for z in (-long-over,long+over): # barge boards
            a=(s*(half+over+.02),low-.18,z); b=(0,ridge-.18,z); c=(0,ridge+.05,z); e=(s*(half+over+.02),low+.05,z); q=[a,b,c,e]; o=-1 if z<0 else 1
            quad(r,*(q if s*o<0 else q[::-1]),PAINT,trim,1.2); quad(r,*[(p[0],p[1],p[2]-o*.05) for p in (q[::-1] if s*o<0 else q)],PAINT,trim,1.2)
    for z,o in ((-long,-1),(long,1)): # gables
        q=[(-half,top,z),(half,top,z),(0,ridge-.1,z)]; q=q if o>0 else [q[1],q[0],q[2]]; r.poly(q,BOARDS,boards,uv=[(0,0),(2*half,0),(half,rise)])
    snowroof(r,half+over+.06,low+.06,ridge+.05,-long-over-.04,long+over+.04,.42,lod,kind*5+2)
    if lod==0: # icicles
        for s in (-1,1):
            z=-long
            while z<long: h=rng.uniform(.08,.42)*rng.random()+.05; pipe(r,[(s*(half+over+.05),low+.02,z),(s*(half+over+.055),low-h*.5,z+.004),(s*(half+over+.055),low-h,z)],[.020,.012,.002],4,ICE,"dfeaf2",1,False); z+=rng.uniform(.10,.55)
    for bone,(p,n,t,c,ix) in r.groups.items():
        P,N,T,C,I=m.groups[bone]; at=len(P)//3
        if turned: P+=p; N+=n
        else:
            for i in range(0,len(p),3): P+=[p[i+2],p[i+1],-p[i]]; N+=[n[i+2],n[i+1],-n[i]]
        T+=t; C+=c; I+=[i+at for i in ix]
    for x in (-hw,hw):
        for z in (-hd,hd): m.box(x,base+wall/2,z,.17,wall,.17,PAINT,trim)
    m.box(0,base+.02,-hd,w+.1,.12,.10,PAINT,trim)
    floors=(base+1.55,) if kind<2 else (base+1.45,base+3.75)
    door=(-1.0,1.0,-1.2)[kind]
    for y in floors:
        for x in ((-2.9,1.1,2.9),(-1.6,),(-3.9,1.1,2.6,4.1))[kind]: window(m,x,y,-hd,1.0,1.25,'z',-1,lod)
        for x in ((-2.3,0,2.3),(-1.7,1.7),(-3.4,0,3.4))[kind]: window(m,x,y,hd,1.0,1.25,'z',1,lod)
        for s in (-1,1):
            for z in ((-1.4,1.4),(-2.2,0,2.2),(-1.5,1.5))[kind]: window(m,s*hw,y,z,1.0,1.25,'x',s,lod)
    if turned: window(m,0,top+1.05,-hd,.95,1.1,'z',-1,lod); window(m,0,top+1.05,hd,.95,1.1,'z',1,lod)
    else:
        for s in (-1,1): window(m,s*hw,top+1.0,0,.95,1.1,'x',s,lod)
    # porch: steps, two posts, a little roof with snow, the door with its wreath
    z=-hd; m.box(door,base+1.05,z-.03,1.02,2.1,.07,PAINT,("27433a","5a2320","2a3b52")[kind]); m.box(door,base+1.72,z-.075,.62,.42,.02,WINDOW,"ffffff")
    for s in (-1,1): m.box(door+s*.57,base+1.08,z-.04,.12,2.18,.10,PAINT,trim); m.box(door+s*1.02,base+1.18,z-1.25,.11,2.36,.11,PAINT,trim); m.box(door+s*1.02,base+.75,z-.65,.05,.07,1.2,PAINT,trim)
    m.box(door,base+2.2,z-.04,1.26,.13,.12,PAINT,trim)
    for i in range(3): m.box(door,base-.08-.16*i,z-.72-.28*i,2.2-.1*i,.17,1.40,WOOD,"9b8b78")
    m.masonry(door,base-.5-FOOT/2,z-.75,2.0,FOOT,1.3,STONE,"9a9894",tile=1.6)
    a=[(door-1.32,base+2.36,z-1.55),(door+1.32,base+2.36,z-1.55),(door+1.32,base+2.86,z),(door-1.32,base+2.86,z)]; quad(m,*a[::-1],WOOD,"9b8b78"); quad(m,*[(p[0],p[1]+.05,p[2]) for p in a][::-1],PAINT,trim); quad(m,*[(p[0],p[1]-.02,p[2]) for p in a],WOOD,"9b8b78")
    lump(m,(door,base+2.70,z-.80),1.,9+kind,.07,(16,10,6)[lod],(7,5,3)[lod],squash=(1.42,.24,.90)); m.box(door,base+2.40,z-1.55,2.7,.14,.06,PAINT,trim)
    ring=[(door+.25*cos(t),base+1.30+.25*sin(t),z-.12) for t in [tau*i/(14,9,6)[lod] for i in range((14,9,6)[lod]+1)]]; pipe(m,ring,.065,(8,6,4)[lod],NEEDLES,"ffffff",3,False); lump(m,(door,base+1.05,z-.17),.06,4,.2,7,5,CLOTH,"a5201c")
    m.box(door+.80,base+1.78,z-.10,.12,.20,.12,FLAME,"ffffff"); m.box(door+.80,base+1.90,z-.10,.16,.03,.16,PLAIN,IRON)
    # chimney
    cx,cz=(w*.22,.35) if not turned else (.5,d*.18); hgt=ridge-(.5*slope if turned else .35*slope); m.masonry(cx,hgt+.55,cz,.72,1.75,.72,STONE,"8d6a5c",tile=1.1); m.box(cx,hgt+1.47,cz,.86,.12,.86,CONCRETE,"8c8782"); lump(m,(cx-.05,hgt+1.55,cz),.5,17,.1,10,4,squash=(.72,.22,.72))
    # snow drifted against the walls
    for i in range((14,8,0)[lod]):
        s=i%4; q=rng.uniform(-.9,.9)
        if s==0 and abs(q*hw-door)<1.6: continue
        p=(q*hw,0,-hd-.25) if s==0 else (q*hw,0,hd+.25) if s==1 else (-hw-.25,0,q*hd) if s==2 else (hw+.25,0,q*hd); lump(m,p,1.,i,.15,9,4,squash=(1.5,.42,.55) if s<2 else (.55,.42,1.5))
    return m


def church(lod):
    m=Mesh(); white="e9e6dc"; hw,hd,wall,rise=3.6,6.6,4.6,5.2; base=.5
    m.masonry(0,.55/2-FOOT/2,0,2*hw+.2,.55+FOOT,2*hd+.2,STONE,"8f8d89",tile=1.6)
    for a,b in (((hw,-hd),(-hw,-hd)),((-hw,hd),(hw,hd)),((-hw,-hd),(-hw,hd)),((hw,hd),(hw,-hd))): quad(m,(a[0],base,a[1]),(b[0],base,b[1]),(b[0],base+wall,b[1]),(a[0],base+wall,a[1]),BOARDS,white,1.)
    top=base+wall; ridge=top+rise; over=.35; slope=rise/hw; low=top-over*slope
    for s in (-1,1):
        e=[(s*(hw+over),low,-hd-over),(s*(hw+over),low,hd+over),(0,ridge,hd+over),(0,ridge,-hd-over)]; quad(m,*(e if s>0 else e[::-1]),SLATE,"4a4746",2.); u=[(p[0],p[1]-.12,p[2]) for p in (e[::-1] if s>0 else e)]; quad(m,*u,WOOD,"8d7a66",1.4)
    for z,o in ((-hd,-1),(hd,1)): q=[(-hw,top,z),(hw,top,z),(0,ridge-.1,z)]; m.poly(q if o>0 else [q[1],q[0],q[2]],BOARDS,white,uv=[(0,0),(2*hw,0),(hw,rise)])
    snowroof(m,hw+over+.04,low+.05,ridge+.04,-hd-over,hd+over,.30,lod,4)
    for s in (-1,1):
        for z in (-4.4,-1.5,1.5,4.4): window(m,s*hw,base+2.5,z,.95,2.7,'x',s,lod,glass=TALL,bars=(1,4)); pipe(m,[(s*(hw+.05),base+3.85+.50*sin(t),z+.56*cos(t)) for t in [pi*i/8 for i in range(9)]],.05,4,PAINT,white)
    # the tower in front, with a porch, louvres, a clock without a name and a tall spire
    t=1.75; z=-hd-1.2; h=10.2; m.masonry(0,.55/2-FOOT/2,z,2*t+.2,.55+FOOT,2*t+.2,STONE,"8f8d89",tile=1.6)
    for a,b in (((t,z-t),(-t,z-t)),((-t,z+t),(t,z+t)),((-t,z-t),(-t,z+t)),((t,z+t),(t,z-t))): quad(m,(a[0],base,a[1]),(b[0],base,b[1]),(b[0],h,b[1]),(a[0],h,a[1]),BOARDS,white,1.)
    for x in (-t,t):
        for q in (-t,t): m.box(x,(h+base)/2,z+q,.2,h-base,.2,PAINT,"f4f2ec")
    m.box(0,h+.1,z,2*t+.6,.25,2*t+.6,PAINT,"f4f2ec"); m.box(0,h-2.7,z,2*t+.25,.16,2*t+.25,PAINT,"f4f2ec")
    spire=[(0,h+.2,z,t*1.42,t*1.42),(0,h+1.6,z,t*.95,t*.95),(0,h+5,z,t*.50,t*.50),(0,h+9.2,z,.05,.05)]; m.surface(spire,8,SLATE,"4d5a55",uv_scale=(6,6))
    for i in range((10,6,3)[lod]): a=tau*i/(10,6,3)[lod]; r=t*1.12; lump(m,(cos(a)*r,h+.72,z+sin(a)*r),.5,i,.2,8,4,squash=(1.3,.7,1.3))
    pipe(m,[(0,h+9.1,z),(0,h+9.9,z)],.035,5,GOLD,"ffffff"); lump(m,(0,h+9.95,z),.13,2,0,8,6,GOLD,"ffffff")
    for s,ax in ((-1,'z'),(-1,'x'),(1,'x')):
        x=0 if ax=='z' else s*t; zz=z-t if ax=='z' else z; window(m,x,h-1.35,zz,1.1,1.7,ax,s,lod,glass=TALL,bars=(1,3))
    window(m,0,base+5.2,z-t,.9,1.6,'z',-1,lod,glass=TALL,bars=(1,3)); m.box(0,base+1.25,z-t-.04,1.5,2.5,.09,PAINT,"4a2a1f")
    for s in (-1,1): m.box(s*.84,base+1.3,z-t-.06,.17,2.65,.13,PAINT,"f4f2ec"); m.box(s*1.15,base+2.0,z-t-.14,.16,.26,.16,FLAME,"ffffff"); m.box(s*1.15,base+2.15,z-t-.14,.21,.04,.21,PLAIN,IRON)
    m.box(0,base+2.68,z-t-.06,1.9,.18,.15,PAINT,"f4f2ec"); ring=[(.42*cos(a),base+1.75+.42*sin(a),z-t-.14) for a in [tau*i/12 for i in range(13)]]; pipe(m,ring,.085,6,NEEDLES,"ffffff",3,False)
    for i in range(3): m.box(0,base-.10-.16*i,z-t-.4-.3*i,2.6,.18,.9,STONE,"8f8d89")
    m.masonry(0,base-.5-FOOT/2,z-t-.5,2.5,FOOT,.9,STONE,"8f8d89",tile=1.6)
    return m


def chapel(lod):
    """a small wooden chapel alone in the wood: high windows with light in them, and a lit belfry astride the ridge. The door looks along -Z"""
    m=Mesh(); white="e9e6dc"; trim="f4f2ec"; hw,hd,wall,rise=2.3,3.7,2.7,3.3; base=.45
    m.masonry(0,.5/2-FOOT/2,0,2*hw+.2,.5+FOOT,2*hd+.2,STONE,"8f8d89",tile=1.6)
    for a,b in (((hw,-hd),(-hw,-hd)),((-hw,hd),(hw,hd)),((-hw,-hd),(-hw,hd)),((hw,hd),(hw,-hd))): quad(m,(a[0],base,a[1]),(b[0],base,b[1]),(b[0],base+wall,b[1]),(a[0],base+wall,a[1]),BOARDS,white,1.)
    top=base+wall; ridge=top+rise; over=.38; slope=rise/hw; low=top-over*slope
    for s in (-1,1):
        e=[(s*(hw+over),low,-hd-over),(s*(hw+over),low,hd+over),(0,ridge,hd+over),(0,ridge,-hd-over)]; quad(m,*(e if s>0 else e[::-1]),SLATE,"4a4746",2.); u=[(p[0],p[1]-.12,p[2]) for p in (e[::-1] if s>0 else e)]; quad(m,*u,WOOD,"8d7a66",1.4)
        for z in (-hd,hd): m.box(s*hw,base+wall/2,z,.17,wall,.17,PAINT,trim)
    for z,o in ((-hd,-1),(hd,1)): q=[(-hw,top,z),(hw,top,z),(0,ridge-.1,z)]; m.poly(q if o>0 else [q[1],q[0],q[2]],BOARDS,white,uv=[(0,0),(2*hw,0),(hw,rise)])
    snowroof(m,hw+over+.04,low+.05,ridge+.04,-hd-over,hd+over,.28,lod,6)
    for s in (-1,1):
        for z in (-2.3,0,2.3): window(m,s*hw,base+1.55,z,.72,1.75,'x',s,lod,glass=TALL,bars=(1,3)); pipe(m,[(s*(hw+.05),base+2.43+.40*sin(t),z+.42*cos(t)) for t in [pi*i/8 for i in range(9)]],.045,4,PAINT,white)
    window(m,0,top+1.05,-hd,.66,1.05,'z',-1,lod,glass=TALL,bars=(1,2)); window(m,0,base+1.9,hd,.8,1.7,'z',1,lod,glass=TALL,bars=(1,3))
    # the belfry, with light behind its openings: it can be seen from far off through the trees
    t=.62; z=-hd+1.05; y0=ridge-.95; y1=ridge+1.55
    for a,b in (((t,z-t),(-t,z-t)),((-t,z+t),(t,z+t)),((-t,z-t),(-t,z+t)),((t,z+t),(t,z-t))): quad(m,(a[0],y0,a[1]),(b[0],y0,b[1]),(b[0],y1,b[1]),(a[0],y1,a[1]),BOARDS,white,1.)
    for x in (-t,t):
        for q in (-t,t): m.box(x,(y0+y1)/2,z+q,.11,y1-y0,.11,PAINT,trim)
    for s,ax in ((-1,'z'),(1,'z'),(-1,'x'),(1,'x')): window(m,0 if ax=='z' else s*t,ridge+.85,z+s*t if ax=='z' else z,.52,.82,ax,s,lod,glass=TALL,bars=(1,1))
    m.box(0,y1+.06,z,2*t+.36,.14,2*t+.36,PAINT,trim)
    m.surface([(0,y1+.12,z,t*1.42,t*1.42),(0,y1+.75,z,t*.88,t*.88),(0,y1+2.7,z,.04,.04)],8,SLATE,"4d5a55",uv_scale=(4,4))
    for i in range((8,5,3)[lod]): a=tau*i/(8,5,3)[lod]; lump(m,(cos(a)*t*1.08,y1+.34,z+sin(a)*t*1.08),.27,i,.2,8,4,squash=(1.3,.7,1.3))
    pipe(m,[(0,y1+2.6,z),(0,y1+3.1,z)],.025,5,GOLD,"ffffff"); lump(m,(0,y1+3.14,z),.085,2,0,8,6,GOLD,"ffffff")
    # door, wreath, two lanterns, steps
    m.box(0,base+1.08,-hd-.04,1.15,2.16,.09,PAINT,"4a2a1f"); m.box(0,base+2.26,-hd-.06,1.5,.16,.15,PAINT,trim)
    for s in (-1,1): m.box(s*.67,base+1.1,-hd-.06,.15,2.24,.13,PAINT,trim); m.box(s*1.0,base+1.75,-hd-.14,.14,.23,.14,FLAME,"ffffff"); m.box(s*1.0,base+1.89,-hd-.14,.19,.04,.19,PLAIN,IRON)
    ring=[(.30*cos(a),base+1.5+.30*sin(a),-hd-.13) for a in [tau*i/12 for i in range(13)]]; pipe(m,ring,.07,6,NEEDLES,"ffffff",3,False)
    for i in range(3): m.box(0,base-.10-.16*i,-hd-.35-.28*i,1.9,.18,.8,STONE,"8f8d89")
    m.masonry(0,base-.5-FOOT/2,-hd-.45,1.8,FOOT,.8,STONE,"8f8d89",tile=1.6)
    for i in range((10,6,0)[lod]): s=1 if i%2 else -1; lump(m,(s*(hw+.2),0,-hd+.6+i*2*hd/11),1.,i,.15,9,4,squash=(.5,.38,1.0))
    return m


def stall(lod):
    """a booth of the Christmas market"""
    m=Mesh(); post="8c6b4a"; m.box(0,.52,-.62,2.7,1.0,.08,WOOD,"9a7650"); m.box(0,1.06,-.72,2.9,.06,.44,WOOD,"a98660"); m.box(0,1.2,.75,2.7,2.3,.06,WOOD,"7c5d40")
    for s in (-1,1): m.box(s*1.35,1.15,-.66,.09,2.4,.09,WOOD,post); m.box(s*1.35,.85,.05,.05,1.6,1.4,WOOD,"8a6846")
    n=12 if lod<2 else 6
    for i in range(n): # striped cloth over the front and roof
        a,b=-1.55+3.1*i/n,-1.55+3.1*(i+1)/n; c="a3231f" if i%2 else "ece6d8"
        quad(m,(b,2.72,.85),(a,2.72,.85),(a,2.34,-1.12),(b,2.34,-1.12),CANVAS,c); quad(m,(a,2.70,.85),(b,2.70,.85),(b,2.32,-1.12),(a,2.32,-1.12),CANVAS,c); quad(m,(b,2.10,-1.14),(a,2.10,-1.14),(a,2.36,-1.12),(b,2.36,-1.12),CANVAS,c)
    lump(m,(0,2.60,.0),1.,41,.10,(18,11,7)[lod],(6,5,3)[lod],squash=(1.52,.17,.86))
    rng=Random(5)
    for i in range((14,8,0)[lod]): m.box(-1.2+i*2.4/(14,8,1)[lod],1.15+.03*rng.random(),-.72+rng.uniform(-.1,.1),.13,.12+.1*rng.random(),.13,PLAIN if i%3 else WRAP,(PAPERS[i//3%4],"b5763a","c9a064")[i%3])
    for i in range((9,5,0)[lod]): x=-1.2+2.4*i/(9,5,1)[lod]; lump(m,(x,1.95,-.70),.055,i,.1,6,5,GOLD if i%2 else PLAIN,"ffffff" if i%2 else "a3231f")
    m.box(0,2.02,-.45,.15,.22,.15,FLAME,"ffffff"); m.box(0,2.15,-.45,.2,.04,.2,PLAIN,IRON); m.box(0,2.24,-.45,.02,.16,.02,PLAIN,IRON)
    return m


def star(lod):
    m=Mesh(); r,q,d=.62,.25,.15
    for f in (-1,1):
        for i in range(10):
            a,b=(pi/2+tau*(i+k)/10 for k in (0,1)); ra,rb=(r,q) if i%2==0 else (q,r); p=[(0,0,f*d),(cos(a)*ra,sin(a)*ra,0),(cos(b)*rb,sin(b)*rb,0)]; m.poly(p if f>0 else [p[0],p[2],p[1]],STAR,"ffffff")
    pipe(m,[(0,-.9,0),(0,-.2,0)],.03,5,PLAIN,IRON)
    return m


def baubles(lod):
    """glass balls for the big tree on the square, each a hand below one of its lights (strings.json), the larger ones further down"""
    m,rng=Mesh(),Random(24); b=json.loads((ROOT/"assets/noel/strings.json").read_text())["noel_tree"]["bulbs"]; hung=[]
    for i in rng.sample(range(len(b)//3),len(b)//3):
        x,y,z=b[i*3:i*3+3]; r=.175-.0055*y+rng.uniform(-.02,.02); out=hypot(x,z)
        if not 1.6<y<15.8 or any((x-p)**2+(y-q)**2+(z-s)**2<(1.40-.035*y)**2 for p,q,s in hung): continue
        hung.append((x,y,z)); x,z=x*(1+.05/out),z*(1+.05/out); y-=r+.07; m.ellipsoid(x,y,z,r,r,r,BALL,rng.choice(("b3141c","b3141c","c98a1e","c98a1e","d8d9dc","1d5a37")),(11,7,5)[lod],(8,5,4)[lod])
        if lod<1: pipe(m,[(x,y+r*.95,z),(x,y+r+.07,z)],r*.16,(6,4)[lod],GOLD,"8f6a26")
    return m


def chunk(kind):
    m=Mesh(); lump(m,(0,0,0),.15,kind*5+2,.30,8,6,squash=(1,.8,.9)); return m


def post(lod):
    """a mast the garlands hang from"""
    m=Mesh(); pipe(m,[(0,-.4,0),(0,2.2,0),(0,5.1,0)],[.075,.065,.05],(9,6,4)[lod],PLAIN,"30363a"); lump(m,(0,5.12,0),.10,3,.1,7,5,squash=(1,.9,1)); lump(m,(0,.0,0),.34,8,.2,(11,8,5)[lod],4,squash=(1,.4,1))
    if lod<2: pipe(m,[(.12*cos(t*tau),.6+t*.62,.12*sin(t*tau)) for t in [i/8 for i in range(0,(56,40)[lod])]],.055,5,NEEDLES,"ffffff",2)
    return m


def sledge(lod):
    m=Mesh(); wood="b07a45"
    for s in (-1,1): pipe(m,[(s*.19,.03,.45),(s*.19,.02,0),(s*.19,.03,-.42),(s*.19,.12,-.58),(s*.19,.27,-.62),(s*.17,.33,-.54)],.017,(6,5,4)[lod],WOOD,wood,2); [pipe(m,[(s*.19,.03,z),(s*.17,.22,z)],.014,4,WOOD,wood) for z in (-.32,.05,.36)]
    for i in range(5): m.box(-.17+.085*i,.235,-.02,.07,.018,.92,WOOD,wood)
    lump(m,(0,.25,.05),.3,2,.2,8,4,squash=(.6,.14,1.2)); return m


def main():
    models={}
    for lod in range(3):
        for k in range(3): models[f"snowman{k}/{lod}"]=snowman(lod,11+k*17); models[f"hat{k}/{lod}"]=hat(k,lod); models[f"parcel{k}/{lod}"]=parcel(k,lod); models[f"house{k}/{lod}"]=house(k,lod)
        for f in (cane,lantern,sleigh,church,chapel,stall,post,sledge,star,deer,baubles): models[f"{f.__name__}/{lod}"]=f(lod)
        models[f"santa/{lod}"]=santa(lod,Mesh,pipe,lump,noise)
    for k in range(2): models[f"chunk{k}/0"]=chunk(k)
    save_glb(ROOT/"assets/props/noel.glb",models); picture()
    for n in sorted({n.split("/")[0] for n in models}): print(n,[models[f"{n}/{l}"].count() for l in range(3) if f"{n}/{l}" in models])
    print((ROOT/"assets/props/noel.glb").stat().st_size//1024,"KB")


if __name__=="__main__": main()
