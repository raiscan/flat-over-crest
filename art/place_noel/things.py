"""What stands beside the road and in the village of Santa's Wood. Own geometry on the shared prop pictures (art/props/atlas.py).
Usage: <venv with numpy and OpenCV> art/place_noel/things.py   -> assets/props/noel.glb, noel.webp
To keep the original sleigh rider in a village rebuild, use crowd-snow.glb and people.webp from 831c8a00 in the build tree."""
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

# materials of our own, painted by src/gfx/noel/surface.ts
FLAME, WINDOW, PAINTED, WRAP, NEEDLES, ICE, STAR, YARN, GOLD, TALL, BOARDS, BALL, TRIM, SOOT = 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 55, 56, 57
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


def window(m,x,y,z,w,h,axis,sign,lod,frame="ece8dd",glass=WINDOW,bars=(1,2),*,arch=False,shutters=None):
    """The red vertex channel picks a room and green locates the spring line of the arch."""
    def at(u,v,o): return (x-u*sign if axis=='z' else x+o*sign, y+v, z+o*sign if axis=='z' else z+u*sign)
    a,b=w/2,h/2
    room=hash3(round(20*x),round(20*y),round(20*z))
    def pane(outline):
        tag=(room**(1/2.2),(h/(h+a))**(1/2.2) if arch else 1,1) # mesh.py takes colours to linear
        m.poly([at(u,v,.032) for u,v in outline],glass,tag,
               uv=[(.5-u/w,1-(v+b)/(h+(a if arch else 0))) for u,v in outline])
    pane([(-a,b),(a,b),(a,-b),(-a,-b)])
    def bar(u,v,bw,bh,out=.10,col=frame,back=0.):
        edge=[(u-bw/2,v-bh/2),(u-bw/2,v+bh/2),(u+bw/2,v+bh/2),(u+bw/2,v-bh/2)]
        face=[at(p,q,out) for p,q in edge]
        m.poly(face,TRIM,col,uv=[(q,p) if bh>bw else (p,q) for p,q in edge])
        if lod==0:
            # Return the long edges to the wall, and cap the projecting ends.
            for i in ((0,2) if bh>bw else range(4) if out>.11 else (1,3)):
                j=(i+1)%4
                quad(m,face[j],face[i],at(*edge[i],back),at(*edge[j],back),TRIM,col,1.)
    t=.092
    for s in (-1,1):
        bar(s*(a+t/2),0,t,h)
        if shutters:
            u=s*(a+t+.151)
            bar(u,0,.274,h-.04,.058,shutters)
            if lod<2:
                for k in (-1,1): bar(u,k*h*.31,.274,.074,.081,shutters,.057)
                if not lod: bar(u,0,.016,h-.04,.060,"352b26",.057)
    if arch:
        count=(10,6,4)[lod]
        arc=[(cos(pi*i/count),sin(pi*i/count)) for i in range(count+1)]
        pane([(a*u,b+a*v) for u,v in reversed(arc)])
        for (u,v),(p,q) in zip(arc,arc[1:]):
            edge=[(u*a,b+v*a),(p*a,b+q*a),(p*(a+t),b+q*(a+t)),(u*(a+t),b+v*(a+t))]
            face=[at(*point,.10) for point in edge]
            m.poly(face,TRIM,frame,uv=edge)
            if lod==0:
                for i in (0,2):
                    quad(m,face[i+1],face[i],at(*edge[i],.032 if i==0 else 0),at(*edge[i+1],.032 if i==0 else 0),TRIM,frame,1.)
        if lod<2:
            bar(0,b,w,.042,.062,frame,.032)
            bar(0,b+a*.5,.034,a,.062,frame,.032)
    else:
        bar(0,b+t/2,w+2*t+.075,t,.125)
    bar(0,-b-t*.45,w+2*t+.11,t*.9,.17)
    if lod<2:
        for i in range(1,bars[0]+1): bar(-a+w*i/(bars[0]+1),0,.038,h,.066,frame,.032)
        for i in range(1,bars[1]+1): bar(0,-b+h*i/(bars[1]+1),w,.032,.058,frame,.032)
        if not lod:
            # A narrow bead on the inside of the casing, and a projecting drip-cap.
            for s in (-1,1): bar(s*(a+.015),0,.030,h,.115,"c9bfa9",.099)
            if not arch: bar(0,b+t,w+2*t+.135,.037,.154,frame,.065)
        # A soft, slightly uneven roll of snow lies along each exposed ledge.
        def snow(v,depth):
            n=8 if not lod else 5
            points,normals,faces=[],[],[]
            for i in range(n+1):
                x=2*i/n-1; u=x*(a+t+.045)
                h=(1-x**4)*(.033+.035*noise(u*5,room,v))
                for k,(y,o,ny,no) in enumerate(((.00,.043,1,0),(h,depth-.044,1,.21),(.012,depth+.020,.40,.93),(-.018,depth-.006,-.55,.74))):
                    points.append(at(u,v+y,o))
                    normals.append(unit(sub(at(x**5,ny,no),at(0,0,0))))
                    if i and k:
                        j=len(points)-1
                        faces.extend(((j-5,j-1,j),(j-5,j,j-4)))
            m.poly(points,SNOW,WHITE,normals=normals,faces=faces)
        snow(-b,.17)
        if not arch: snow(b+t+.031,.154)


def snowroof(m,half,low,ridge,z0,z1,thick,lod,seed):
    """snow on a gable roof: thick, soft at its edges, hanging a little over the eaves"""
    cols=(18,10,6)[lod]; rows=(14,8,4)[lod]; pts,uv=[],[]
    for j in range(rows+1):
        v=j/rows; z=z0+(z1-z0)*v; edge=min(1.,min(v,1-v)*rows/1.3)
        for i in range(cols+1):
            u=2*i/cols-1; x=u*half*1.03; y=ridge-(ridge-low)*abs(u)
            body=(1-max(0.,abs(u)-.93)/.07*.86)*(.30+.70*sqrt(edge)); soft=thick*body*(.86+.28*noise(x*.7+seed,z*.7,seed))
            pts.append((x*(1+.012*body),y+soft-(.10 if abs(u)>.97 else 0),z+(.10*(1-edge) if v>.5 else -.10*(1-edge)))); uv.append((x*.5,z*.5))
    faces,normals=[],[]
    for j in range(rows+1):
        for i in range(cols+1):
            k=lambda a,b: pts[min(rows,max(0,a))*(cols+1)+min(cols,max(0,b))]; n=unit(cross(sub(k(j+1,i),k(j-1,i)),sub(k(j,i+1),k(j,i-1)))); normals.append(n)
            if i<cols and j<rows: a=j*(cols+1)+i; faces+=[(a,a+cols+1,a+1),(a+1,a+cols+1,a+cols+2)]
    m.poly(pts,SNOW,WHITE,uv=uv,normals=normals,faces=faces)
    # A single skirt returns to the boards on all four sides. Share the corners so that
    # even the soft ends of the ridge stay closed at the far level.
    rim=[(i,0) for i in range(cols)]+[(cols,j) for j in range(rows)]
    rim+=[(i,rows) for i in range(cols,0,-1)]+[(0,j) for j in range(rows,0,-1)]
    points,normals,faces=[],[],[]
    for k,(i,j) in enumerate(rim):
        u=2*i/cols-1
        points.extend((pts[j*(cols+1)+i],(u*(half-.05),ridge-(ridge-low)*abs(u)-.125,z0+.025+(z1-z0-.05)*j/rows)))
        x=u if i in (0,cols) else 0
        z=2*j/rows-1 if j in (0,rows) else 0
        normals.extend((unit((x,-.16 if x else .60,z)),unit((x,-.60,z))))
        a,b=2*k,2*((k+1)%len(rim))
        faces.extend(((a,b,a+1),(a+1,b,b+1)))
    m.poly(points,SNOW,WHITE,normals=normals,faces=faces)


def snowcap(m,x,z0,z1,y0,y1,half,lod):
    """A single fall of snow follows the pitch of a lean-to and curls down over its fascia."""
    across=(10,6,4)[lod]; rows=(5,4,3)[lod]
    pts=[]; normals=[]; faces=[]
    for j in range(rows+1):
        v=j/rows
        for i in range(across+1):
            u=i/across; a=(2*u-1)*(half+.035); z=z0+(z1-z0)*v
            lip=min(1.,i,across-i,j,rows-j)
            y=y0+(y1-y0)*v-.021+lip*(.14+.085*noise(a*2,z*2,x))
            pts.append((x+a,y,z))
            normals.append(unit((1.8*(u-.5)*(1-lip),1.,(y0-y1)/(z1-z0)+1.3*(v-.5)*(1-lip))))
            if i and j:
                k=len(pts)-1; l=k-across-1
                faces.extend(((l-1,k-1,k),(l-1,k,l)))
    m.poly(pts,SNOW,WHITE,normals=normals,faces=faces)


def wreath(m,x,y,z,r,lod):
    n=(16,10,7)[lod]
    ring=[(x+r*cos(tau*i/n),y+r*sin(tau*i/n),z) for i in range(n+1)]
    pipe(m,ring,.22*r,(6,4,3)[lod],NEEDLES,"ffffff",3,False)
    if lod<2:
        for s in (-1,1):
            m.ellipsoid(x+s*r*.22,y-r,z-r*.24,.245*r,.17*r,.085*r,CLOTH,"bb1922",6,3)
            if not lod:
                m.beam((x,y-r,z-r*.25),(x+s*r*.18,y-1.46*r,z-r*.25),r*.07,r*.11,CLOTH,"9e101a",sides=4,closed=False)


def clock(m,y,z,lod):
    """A gilded rim, twelve studs and two hands. Keep the same time in every replay."""
    n=(28,16,12)[lod]
    def circle(r,o,col):
        m.poly([(r*sin(tau*i/n),y+r*cos(tau*i/n),z-o) for i in range(n)],PLAIN,col)
    if lod<2:
        m.beam((0,y,z),(0,y,z-.075),1.08,1.06,TRIM,"4b524a",sides=n,closed=False)
    circle(1.06,.075,"3d453e")
    circle(.96,.083,"c79244")
    circle(.90,.091,"f6e4be")
    def mark(t,a,b,r,col):
        s,c=sin(t),cos(t)
        m.poly([(s*u+c*v,y+c*u-s*v,z-.100) for u,v in ((a,-r),(b,-r),(b,r),(a,r))],PLAIN,col)
    if lod<2:
        for i in range(12): mark(i*tau/12,.65 if i%3==0 else .74,.84,.035,"48382f")
    mark(-tau/6,-.10,.52,.050,"252830")
    mark(tau/6,-.10,.69,.030,"252830")
    circle(.08,.113,"98712c")


def chimney(m,x,y,z,lod):
    """The flue ends at the smoke origin in gfx/noel/houses.ts. Snow settles around the opening."""
    m.masonry(x,y-1,z,.72,1.75,.72,STONE,"8d6a5c",tile=1.1)
    def ring(r,h):
        return [(x+a*r,y+h,z+b*r) for a,b in ((-1,-1),(-1,1),(1,1),(1,-1))]
    def band(a,b,mat,col):
        for i in range(4): m.poly([a[i-1],a[i],b[i],b[i-1]],mat,col)
    base,lip,flue,inside=ring(.43,-.14),ring(.43,-.025),ring(.17,0),ring(.17,-.115)
    band(ring(.35,-.14),base,CONCRETE,"827970")
    band(base,lip,CONCRETE,"918882")
    band(lip,flue,CONCRETE,"76685f")
    band(flue,inside,SOOT,"392927")
    m.poly(inside,SOOT,"130f0e")
    sides=(8,8,4)[lod]; pts=[]
    for r,h in ((.42,-.04),(.398,.06),(.28,.074),(.21,-.02)):
        for i in range(sides+1):
            a=tau*((i%sides)/sides+.125)
            u,v=cos(a),sin(a)
            k=r/max(abs(u),abs(v))
            drift=.032*v+.016*cos(a*3) if h>0 else 0.
            pts.append((x+k*u,y+h+drift,z+k*v))
    m.grid(pts,[(0.,0.)]*len(pts),4,sides,SNOW,WHITE)


def drift(m,x,z,w,d,seed,lod):
    """The rounded top of the bank gives way to a broad foot, even on a steep hillside."""
    h=.32+.13*hash3(seed,7,1)
    dx=w*(hash3(seed,5,1)-.5)*.45; dz=d*(hash3(seed,5,2)-.5)*.45
    spread=1.7+.44*hash3(seed,4,2)
    m.surface([(x,-FOOT,z,w+spread,d+spread),(x,0,z,w,d),
               (x+dx*.5,h*.72,z+dz*.5,w*.68,d*.68),(x+dx,h,z+dz,w*.22,d*.22)],
              (9,6)[lod],SNOW,WHITE)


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
        e=[(s*(half+over),low,-long-over),(s*(half+over),low,long+over),(0,ridge,long+over),(0,ridge,-long-over)]; quad(r,*(e[::-1] if s>0 else e),SLATE,"54504e",2.)
        u=[(s*(half+over),low-.14,-long-over),(s*(half+over),low-.14,long+over),(0,ridge-.14,long+over),(0,ridge-.14,-long-over)]; quad(r,*(u if s>0 else u[::-1]),WOOD,"8d7a66",1.4)
        r.box(s*(half+over),low-.07,0,.06,.20,2*(long+over),PAINT,trim)
        for z in (-long-over,long+over): # barge boards
            a=(s*(half+over+.02),low-.18,z); b=(0,ridge-.18,z); c=(0,ridge+.05,z); e=(s*(half+over+.02),low+.05,z); q=[a,b,c,e]; o=-1 if z<0 else 1
            quad(r,*(q if s*o<0 else q[::-1]),PAINT,trim,1.2); quad(r,*[(p[0],p[1],p[2]-o*.05) for p in (q[::-1] if s*o<0 else q)],PAINT,trim,1.2)
    for z,o in ((-long,-1),(long,1)): # gables
        q=[(-half,top,z),(half,top,z),(0,ridge-.1,z)]; q=q if o>0 else [q[1],q[0],q[2]]; r.poly(q,BOARDS,boards,uv=[(0,0),(2*half,0),(half,rise)])
        if lod<2:
            # The bottom rail and the pair of braces in each gable stay visible down the street.
            r.box(0,top+.04,z+o*.047,2*half+.08,.15,.10,TRIM,trim)
            for s in (-1,1):
                r.beam((s*half*.40,top+.10,z+o*.05),(s*half*.73,top+rise*.24,z+o*.05),.07,.07,TRIM,trim,sides=4,closed=False)
            if not lod:
                r.box(0,ridge-.76,z+o*.05,.105,.99,.10,TRIM,trim)
                r.box(0,ridge-1.12,z+o*.07,half*.58,.105,.11,TRIM,trim)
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
    if kind==2:
        for s in (-1,1): m.box(0,base+2.65,s*(hd+.03),w,.14,.10,TRIM,trim)
    floors=(base+1.55,) if kind<2 else (base+1.45,base+3.75)
    door=(-1.0,1.0,-1.2)[kind]
    for y in floors:
        for x in ((-2.9,1.1,2.9),(-1.6,),(-3.9,1.1,2.6,4.1))[kind]: window(m,x,y,-hd,1.0,1.25,'z',-1,lod,shutters=('34564e','773633',None)[kind])
        for x in ((-2.3,0,2.3),(-1.7,1.7),(-3.4,0,3.4))[kind]: window(m,x,y,hd,1.0,1.25,'z',1,lod)
        for s in (-1,1):
            for z in ((-1.4,1.4),(-2.2,0,2.2),(-1.5,1.5))[kind]: window(m,s*hw,y,z,1.0,1.25,'x',s,lod)
    if kind==2: window(m,door,base+3.75,-hd,1.,1.25,'z',-1,lod)
    if turned: window(m,0,top+1.05,-hd,.95,1.1,'z',-1,lod); window(m,0,top+1.05,hd,.95,1.1,'z',1,lod)
    else:
        for s in (-1,1): window(m,s*hw,top+1.0,0,.95,1.1,'x',s,lod)
    # The opening, the porch and the little red bow on the wreath.
    z=-hd
    colour=("27433a","5a2320","2a3b52")[kind]
    m.box(door,base+1.05,z-.03,1.02,2.1,.07,TRIM,colour)
    m.poly([(door+u,base+v,z-.073) for u,v in ((-.31,1.93),(.31,1.93),(.31,1.51),(-.31,1.51))],
           WINDOW,"ffffff",uv=[(1,0),(0,0),(0,1),(1,1)])
    for s in (-1,1):
        jamb=door+s*.57
        m.box(jamb,base+1.08,z-.04,.12,2.18,.10,TRIM,trim)
        # Stop the white skirting inside the jamb, clear of the flush door.
        end=s*(hw+.05)
        m.box((jamb+end)/2,base+.06,z-.015,abs(end-jamb),.12,.10,TRIM,trim)
        x=door+s*1.02
        m.box(x,base+1.18,z-1.25,.12,2.40,.12,TRIM,trim)
        m.box(x,base+.80,z-.65,.082,.085,1.2,PAINT,trim)
        if lod<2:
            m.box(x,base+.22,z-1.25,.18,.44,.18,TRIM,trim)
            m.box(x,base+2.26,z-1.25,.20,.11,.20,TRIM,trim)
            m.beam((x,base+1.96,z-1.25),(x-s*.42,base+2.36,z-1.25),.058,.058,TRIM,trim,sides=4,closed=False)
            for j in range(4): m.box(x,base+.39,z-.26-j*.24,.046,.74,.046,TRIM,trim)
            m.box(door+s*.375,base+.97,z-.074,.076,1.80,.032,TRIM,colour)
    if lod<2:
        for y in (.12,.81,1.45,1.99): m.box(door,base+y,z-.074,.72,.082,.032,TRIM,colour)
        m.box(door,base+.46,z-.074,.065,.70,.032,TRIM,colour)
        m.box(door+.41,base+.95,z-.107,.095,.22,.035,PLAIN,IRON)
        m.ellipsoid(door+.41,base+.96,z-.145,.047,.05,.05,GOLD,"987449",6,4)
    m.box(door,base+2.2,z-.04,1.26,.13,.12,TRIM,trim)
    for i in range(3): m.box(door,base-.08-.16*i,z-.72-.22*i,2.2-.1*i,.17,1.40,WOOD,"9b8b78")
    # Away from the hill only the wooden steps show. On the slope, stone steps carry on down to the snow.
    landing=base-.47
    m.masonry(door,(landing-FOOT)/2,z-.94,1.96,landing+FOOT,1.80,STONE,"9a9894")
    stride=(1,2,3)[lod]
    for i in range(0,10,stride):
        y=base-.32-.20*(i+1); run=.20*min(stride,10-i)
        m.masonry(door,(y-FOOT)/2,z-1.84-.20*i-run/2,1.86,y+FOOT,run,STONE,"9a9894")
    # Boarded soffit, side fascias and a continuous blanket of snow.
    lo,hi=(base+2.29,base+2.54) if kind==0 else (base+2.36,base+2.82)
    a=[(door-1.32,lo,z-1.55),(door+1.32,lo,z-1.55),(door+1.32,hi,z),(door-1.32,hi,z)]
    quad(m,*a,WOOD,"9b8b78")
    b=[(x,y+.11,k) for x,y,k in a]
    quad(m,*b[::-1],TRIM,trim)
    for i in (0,1,3):
        j=(i+1)%4
        quad(m,a[j],a[i],b[i],b[j],TRIM,trim)
    snowcap(m,door,z-1.60,z,lo+.096,hi+.10,1.32,lod)
    m.box(door,lo+.025,z-1.26,2.42,.16,.12,TRIM,trim)
    wreath(m,door,base+1.30,z-.17,.25,lod)
    m.box(door+.80,base+1.78,z-.10,.12,.20,.12,FLAME,"ffffff")
    m.box(door+.80,base+1.90,z-.10,.16,.03,.16,PLAIN,IRON)
    if lod<2:
        m.box(door+.80,base+1.67,z-.10,.15,.035,.15,PLAIN,IRON)
        for s in (-1,1): m.box(door+.80+s*.059,base+1.78,z-.16,.014,.22,.014,PLAIN,IRON)
    cx,cz=(w*.22,.35) if not turned else (.5,d*.18)
    chimney(m,cx,ridge-(cx if turned else cz)*slope+1.55,cz,lod)
    # Keep the banks in place when the icicles disappear in the distance.
    for i in range(12 if lod<2 else 0):
        s=i%4; q=(i//4-1)*.66+.28*(hash3(kind,i,3)-.5)
        if s==0 and abs(q*hw-door)<2.4: continue
        if s<2: drift(m,q*hw,(-1 if s==0 else 1)*(hd+.2),1.45,.55,i,lod)
        else: drift(m,(-1 if s==2 else 1)*(hw+.2),q*hd,.55,1.45,i,lod)
    return m


def church_doors(m,z,base,w,h,lod):
    """Paired leaves with black strap hinges."""
    if lod==2: return
    m.box(0,base+h*.50,z-.088,.043,h,.021,TRIM,"281d1c")
    for side in (-1,1):
        m.box(side*w*.90,base+h*.50,z-.095,.087,h,.042,TRIM,"714334")
        for y in (base+.34,base+h-.32):
            m.box(side*w*.72,y,z-.124,w*.62,.074,.026,PLAIN,IRON)
            m.box(side*w*.46,y,z-.126,.065,.145,.033,PLAIN,IRON)
        m.box(side*.10,base+.93,z-.101,.099,.20,.036,PLAIN,IRON)
        if lod==0:
            m.ellipsoid(side*.10,base+.93,z-.15,.047,.05,.05,GOLD,"987449",6,4)


def church(lod):
    m=Mesh(); white="e9e6dc"; hw,hd,wall,rise=3.6,6.6,4.6,5.2; base=.5
    m.masonry(0,.55/2-FOOT/2,0,2*hw+.2,.55+FOOT,2*hd+.2,STONE,"8f8d89",tile=1.6)
    for a,b in (((hw,-hd),(-hw,-hd)),((-hw,hd),(hw,hd)),((-hw,-hd),(-hw,hd)),((hw,hd),(hw,-hd))): quad(m,(a[0],base,a[1]),(b[0],base,b[1]),(b[0],base+wall,b[1]),(a[0],base+wall,a[1]),BOARDS,white,1.)
    top=base+wall; ridge=top+rise; over=.35; slope=rise/hw; low=top-over*slope
    for s in (-1,1):
        e=[(s*(hw+over),low,-hd-over),(s*(hw+over),low,hd+over),(0,ridge,hd+over),(0,ridge,-hd-over)]; quad(m,*(e[::-1] if s>0 else e),SLATE,"4a4746",2.); u=[(p[0],p[1]-.12,p[2]) for p in (e if s>0 else e[::-1])]; quad(m,*u,WOOD,"8d7a66",1.4)
    for z,o in ((-hd,-1),(hd,1)): q=[(-hw,top,z),(hw,top,z),(0,ridge-.1,z)]; m.poly(q if o>0 else [q[1],q[0],q[2]],BOARDS,white,uv=[(0,0),(2*hw,0),(hw,rise)])
    snowroof(m,hw+over+.04,low+.05,ridge+.04,-hd-over,hd+over,.30,lod,4)
    for s in (-1,1):
        for z in (-hd,hd):
            m.box(s*hw,base+wall/2,z,.21,wall,.21,TRIM,"fff9ec")
        if lod<2:
            # A stepped plinth and wooden pilasters between the tall windows.
            m.box(s*hw,base+.16,0,.235,.22,hd*2,TRIM,"c9c3ad")
            m.box(s*hw,top-.30,0,.235,.13,hd*2,TRIM,"f4ecda")
            for z in (-2.95,0,2.95):
                m.box(s*hw,base+wall/2,z,.25,wall-.36,.16,TRIM,"f4ecda")
                m.box(s*hw,base+.43,z,.34,.58,.24,TRIM,"c9c3ad")
                m.box(s*hw,top-.52,z,.34,.16,.24,TRIM,"fff9ee")
        for z in (-4.4,-1.5,1.5,4.4): window(m,s*hw,base+2.27,z,.95,2.7,'x',s,lod,glass=TALL,bars=(1,4),arch=True)
    # The clock tower and tall spire.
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
    clock(m,base+5.2,z-t,lod)
    m.box(0,base+1.25,z-t-.04,1.5,2.5,.09,TRIM,"4a2a1f")
    for s in (-1,1): m.box(s*.84,base+1.3,z-t-.06,.17,2.65,.13,PAINT,"f4f2ec"); m.box(s*1.15,base+2.0,z-t-.14,.16,.26,.16,FLAME,"ffffff"); m.box(s*1.15,base+2.15,z-t-.14,.21,.04,.21,PLAIN,IRON)
    m.box(0,base+2.68,z-t-.06,1.9,.18,.15,TRIM,"f4f2ec")
    church_doors(m,z-t,base,.75,2.5,lod)
    wreath(m,0,base+1.75,z-t-.20,.42,lod)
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
        e=[(s*(hw+over),low,-hd-over),(s*(hw+over),low,hd+over),(0,ridge,hd+over),(0,ridge,-hd-over)]; quad(m,*(e[::-1] if s>0 else e),SLATE,"4a4746",2.); u=[(p[0],p[1]-.12,p[2]) for p in (e if s>0 else e[::-1])]; quad(m,*u,WOOD,"8d7a66",1.4)
        for z in (-hd,hd): m.box(s*hw,base+wall/2,z,.17,wall,.17,PAINT,trim)
    for z,o in ((-hd,-1),(hd,1)): q=[(-hw,top,z),(hw,top,z),(0,ridge-.1,z)]; m.poly(q if o>0 else [q[1],q[0],q[2]],BOARDS,white,uv=[(0,0),(2*hw,0),(hw,rise)])
    snowroof(m,hw+over+.04,low+.05,ridge+.04,-hd-over,hd+over,.28,lod,6)
    for s in (-1,1):
        for z in (-2.3,0,2.3): window(m,s*hw,base+1.27,z,.72,1.4,'x',s,lod,glass=TALL,bars=(1,3),arch=True)
    window(m,0,top+1.05,-hd,.66,1.05,'z',-1,lod,glass=TALL,bars=(1,2)); window(m,0,base+1.9,hd,.8,1.7,'z',1,lod,glass=TALL,bars=(1,3))
    if lod<2:
        for s in (-1,1):
            m.box(s*hw,base+.16,0,.20,.16,hd*2,TRIM,"bbae92")
            m.box(0,top-.04,s*hd,2*hw+.15,.12,.18,TRIM,"bbae92")
            for a in (-1,1):
                m.beam((a*hw*.87,top+.03,s*(hd+.05)),(a*hw*.47,top+.85,s*(hd+.05)),.073,.073,TRIM,"bbae92",sides=4,closed=False)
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
    m.box(0,base+1.08,-hd-.04,1.15,2.16,.09,TRIM,"4a2a1f"); m.box(0,base+2.26,-hd-.06,1.5,.16,.15,PAINT,trim)
    for s in (-1,1): m.box(s*.67,base+1.1,-hd-.06,.15,2.24,.13,PAINT,trim); m.box(s*1.0,base+1.75,-hd-.14,.14,.23,.14,FLAME,"ffffff"); m.box(s*1.0,base+1.89,-hd-.14,.19,.04,.19,PLAIN,IRON)
    church_doors(m,-hd,base,.575,2.16,lod)
    wreath(m,0,base+1.5,-hd-.18,.30,lod)
    for i in range(3): m.box(0,base-.10-.16*i,-hd-.35-.28*i,1.9,.18,.8,STONE,"8f8d89")
    m.masonry(0,base-.5-FOOT/2,-hd-.45,1.8,FOOT,.8,STONE,"8f8d89",tile=1.6)
    for i in range(10 if lod<2 else 0):
        drift(m,(1 if i%2 else -1)*(hw+.2),-hd+.6+i*2*hd/11,.5,1.,i,lod)
    return m


def stall(lod):
    """A Christmas market booth, with a scalloped striped awning and a string of baubles."""
    m=Mesh(); post="926842"
    # On the hillside the snow falls away behind the counter.
    def upright(x,z,w,d,top,colour):
        foot=-.5
        m.box(x,(foot+top)/2,z,w,top-foot,d,WOOD,colour)
    upright(0,-.62,2.7,.08,1.02,"9a7650")
    m.box(0,1.06,-.72,2.9,.06,.44,WOOD,"b99366")
    upright(0,.75,2.7,.06,2.66,"7c5d40")
    for s in (-1,1):
        upright(s*1.35,-.66,.11,.11,2.415,post)
        if lod<2: upright(s*1.35,.74,.105,.105,2.655,post)
        upright(s*1.35,.05,.05,1.4,1.65,"8a6846")
    if lod<2:
        for y in (.17,.91): m.box(0,y,-.675,2.62,.096,.06,TRIM,"335f43")
        for x in (-.66,0,.66): m.box(x,.53,-.68,.055,.68,.045,TRIM,"335f43")
        m.box(0,1.53,.57,2.60,.065,.34,WOOD,post)
        m.box(0,2.32,-.70,2.88,.10,.14,WOOD,post)
    n=12 if lod<2 else 6
    for i in range(n):
        a,b=-1.55+3.1*i/n,-1.55+3.1*(i+1)/n; c="a3231f" if i%2 else "ece6d8"
        roof=[(b,2.72,.85),(b,2.34,-1.12),(a,2.34,-1.12),(a,2.72,.85)]
        quad(m,*roof,CANVAS,c)
        quad(m,*[(x,y-.025,z) for x,y,z in reversed(roof)],CANVAS,c)
        end=[(a,2.12),(a,2.36),(b,2.36),(b,2.12)]
        if lod<2: end.extend(((b-.062,2.065),(a+.062,2.065)))
        m.poly([(x,y,-1.12+(y-2.36)*.14) for x,y in end],CANVAS,c,uv=end)
    snowcap(m,0,-1.15,.88,2.33,2.71,1.55,lod)
    rng=Random(5)
    for i in range((14,8,0)[lod]):
        x=-1.18+2.36*i/(13 if not lod else 7)
        back=not lod and i%3==1
        y=1.56 if back else 1.09
        z=.55 if back else -.72+rng.uniform(-.08,.08)
        h=.14+.14*rng.random()
        m.box(x,y+h/2,z,.155,h,.155,PLAIN if i%3 else WRAP,(PAPERS[i//3%4],"b5763a","c9a064")[i%3])
        if not lod and not i%3: m.box(x,y+h/2,z-.08,.032,h,.015,TRIM,"e7d8a4")
    if lod<2:
        n=(9,5)[lod]
        wire=[(1.36*(2*i/(n+1)-1),1.99+.15*(2*i/(n+1)-1)**2,-.70) for i in range(n+2)]
        pipe(m,wire,.009,3,PLAIN,IRON,caps=False)
        for i,(x,y,z) in enumerate(wire[1:-1]):
            lump(m,(x,y-.068,z),.071,i,.045,6 if not lod else 4,3,GOLD if i%2 else BALL,"ffffff" if i%2 else "b21d21")
    m.box(0,1.92,-.95,.15,.22,.15,FLAME,"ffffff")
    m.box(0,2.05,-.95,.2,.04,.2,PLAIN,IRON)
    m.box(0,2.20,-.95,.02,.30,.02,PLAIN,IRON)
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
