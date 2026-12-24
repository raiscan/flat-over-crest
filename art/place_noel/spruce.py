"""The spruces of Santa's Wood: full from the ground, boughs bent under solid snow, and the places where their strings of lights hang.
Usage: python art/place_noel/spruce.py [name]   -> assets/plants/noel_*.glb, their entries in plants.json, assets/noel/strings.json"""
import json, sys
from math import atan2, cos, hypot, pi, sin, sqrt, tau
from pathlib import Path
from random import Random

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT/"art/plants"))
import build as B
from build import Mesh, Plant, add, mix, radial, unit, sub, cross, dot, UP, at_tile

#                        height radius trunk spacing  boughs, droop, bow of the top, width of the string's turns, metres between bulbs
SPECS = {
    "snow_spruce_03": (8.6, 2.05, .13, 4.2, 78, .42, .0, .74, .27),
    "snow_spruce_04": (13.6, 2.75, .18, 5.0, 96, .46, .03, 1.02, .34),
    "snow_spruce_05": (10.8, 1.35, .13, 3.4, 92, .74, .17, .82, .27),
    "noel_tree": (17.0, 4.70, .30, 12., 150, .34, .0, .98, .30),
}


def cushion(mesh, path, width, high, along, around, phase, ao=.95):
    """snow lying on a bough: a lumpy half roll that follows it and hangs over at the end"""
    start=len(mesh.pos)
    for i in range(along+1):
        t=i/along
        k=t*(len(path)-1); lo=min(int(k),len(path)-2)
        p=mix(path[lo],path[lo+1],k-lo)
        axis=unit(sub(path[lo+1],path[lo]))
        side=unit(cross(axis,UP)); up=unit(cross(side,axis))
        swell=(sin(pi*min(1.,.14+.78*t))**.42)*(1+.16*sin(t*9+phase*40)) if 0<i<along else .34
        for j in range(around+1):
            a=pi*(-.10+1.20*j/around)
            lump=1+.10*sin(a*3+phase*31+t*7)
            x,z=cos(a)*width*.5*swell*lump,sin(a)*high*swell*lump
            n=unit(add(add(B.mul(side,cos(a)/width),B.mul(up,max(0.,sin(a))/high*.8)),B.mul(axis,(t-.5)*.9/width)))
            mesh.vert(add(p,add(B.mul(side,x),B.mul(up,z))),n,at_tile(2,.1+.8*j/around,.1+.8*t),(ao*(.62+.38*max(0.,sin(a))),.50,.03,phase))
        if i:
            for j in range(around):
                q=start+(i-1)*(around+1)+j
                mesh.quad(q,q+around+1,q+around+2,q+1)


def tree(name, lod):
    h,r,trunk,_,num,droop,bow,_,_=SPECS[name]
    rng=Random(sum(map(ord,name))*977); wood,leaf=Mesh(),Mesh(); turn=rng.uniform(0,tau); side=rng.uniform(0,tau)
    lean=h*.012
    def stem(t):
        k=max(0.,(t-.55)/.45)
        return add(radial(turn,lean*t**1.6,h*t-h*bow*.42*k**2.6),radial(side,h*bow*k**1.9))
    ts=[0.,.014,.035]+[i/(14,9,6)[lod] for i in range(1,(14,9,6)[lod]+1)]
    wood.tube([stem(t) for t in ts],[trunk*(max(.03,1-t)**.9)*(1+.6*max(0.,1-t/.05)**2) for t in ts],(10,7,5)[lod],.15,bark_scale=.63,rotation=turn)
    big=name=="noel_tree"; crown=.028 if not big else .045
    for i in range(num):
        q=(i+rng.uniform(.10,.90))/num; t=crown+(1-crown)*q**.94
        phi=turn+i*2.39996+rng.uniform(-.30,.30); phase=rng.random(); var=rng.uniform(.84,1.10)
        env=((1-q)**(.80 if not bow>.1 else .56))*(.95+.07*sin(i*.82))+.035
        length=r*var*env; detail=Random(i*1657+513+num)
        if length<.06: continue
        if q<.10: length*=.80+2*q # the lowest boughs lie half buried
        root=stem(t)
        # the lower a bough the older and heavier: it leaves the stem flat and hangs at its end
        fall=droop*(1.05-.35*q)
        mid=add(root,radial(phi+detail.uniform(-.08,.08),length*.56,-length*fall*.26))
        reach=add(root,radial(phi,length,-length*fall*1.02))
        if reach[2]<.10: reach=(reach[0],reach[1],.10+.05*phase)
        if mid[2]<.16: mid=(mid[0],mid[1],.16)
        if lod<2: wood.tube([root,mid,reach],[max(.007,trunk*.26*(1-q)),max(.005,trunk*.14*(1-q)),.002],(4,3)[lod],phase,sway=.4,rotation=phi)
        out=radial(phi,.80,.42)
        # needles: fans to both sides and one that hangs below, dark under the white
        for j in range(3 if lod==0 else 2):
            sweep=phi+(-.34,.34,0)[j]
            leaf.card(mix(root,mid,.22+.12*j),add(reach,radial(sweep,length*(.09+.02*j),-length*(.02,.02,.16)[j])),length*(.80,.80,.62)[j]*(1+.10*lod),(-.42,.42,1.35)[j] if lod==0 else (-.55,.55)[j],
                      (i+j)%2,-length*.10,(3,2,1)[lod],.50,.55,.22,phase,out)
        for k in range((5,2,0)[lod]):
            f=.30+.62*(k+.3)/(5,2,1)[lod]; at=mix(root,mid,f/.56) if f<.56 else mix(mid,reach,(f-.56)/.44)
            ang=phi+(-1 if k%2 else 1)*detail.uniform(.45,1.05); ext=length*detail.uniform(.34,.56)*(1-.36*f)
            leaf.card(at,add(at,radial(ang,ext,-ext*detail.uniform(.25,.75))),ext*detail.uniform(.85,1.15),detail.uniform(-.8,.8),(i+k)%2,-ext*.12,(2,1,1)[lod],.44+.26*f,.55,.24,phase,radial(phi,.85,.35))
        # a skirt of twigs round the stem
        size=min(.95,.24+length*.42)
        if lod<2 or i%2==0: leaf.card(add(root,radial(phi,trunk*.5,size*.2)),add(root,radial(phi,size*.55,-size*.70)),size,detail.uniform(-.25,.25),i%2,size*.1,1,.34,.4,.2,phase,out)
        # the load: one long cushion, and on big boughs two that lie on the side twigs
        up=lambda p,k: add(p,(0,0,k))
        if length>.20:
            thick=min(.23,.075+length*.10)*(1.25 if bow>.1 else 1)*(.72 if big else 1)
            cushion(leaf,[up(mix(root,mid,.30),thick*.35),up(mid,thick*.42),up(mix(mid,reach,.62),thick*.18),up(add(reach,radial(phi,length*.05)),-thick*.45)],
                    min(.62,length*.40)*(1.15 if bow>.1 else 1),thick,(5,3,2)[lod],(5,3,2)[lod],phase)
            if lod<2 and length>.75:
                for s in (-1,1):
                    a=phi+s*detail.uniform(.42,.66); base=mix(root,mid,detail.uniform(.62,.95)); e=length*detail.uniform(.42,.56); tip=add(base,radial(a,e,-e*fall*1.1))
                    if tip[2]<.12: tip=(tip[0],tip[1],.12)
                    cushion(leaf,[up(base,thick*.2),up(mix(base,tip,.55),thick*.42),up(tip,-thick*.25)],min(.44,length*.27),thick*.78,(3,2)[lod],(4,2)[lod],phase+.3)
    tip=stem(1.); before=stem(.93)
    for j in range(3): leaf.card(before,add(tip,B.mul(unit(sub(tip,before)),h*.012)),r*.15,j*pi/3,j%2,0.,(2,1,1)[lod],.62,.4,.2,.5,(0.,0.,1.))
    if not big: cushion(leaf,[stem(.90),stem(.96),add(tip,(0,0,.05))],.15,.13,(3,2,2)[lod],(5,4,3)[lod],.5)
    return wood,leaf


def string(name, leaf):
    """where the bulbs hang: turns of one height round the crown as it really is, a little outside the twigs"""
    h,r,_,_,_,_,bow,pitch,gap=SPECS[name]; N,M=24,int(h/.35)
    shell=[[[] for _ in range(N)] for _ in range(M+1)]; axis=[[0.,0.,0] for _ in range(M+1)]
    pts=[(x,-z,y) for x,y,z in leaf.pos]
    for x,y,z in pts:
        k=min(M,max(0,int(z/.35))); axis[k][0]+=x; axis[k][1]+=y; axis[k][2]+=1
    mean=[(a/max(1,n),b/max(1,n)) for a,b,n in axis]
    if bow<.02: mean=[(0,0)]*(M+1)
    for x,y,z in pts:
        k=min(M,max(0,int(z/.35))); a=atan2(y-mean[k][1],x-mean[k][0])%tau; shell[k][int(a/tau*N)%N].append(hypot(x-mean[k][0],y-mean[k][1]))
    def reach(z,a):
        k=min(M,max(0,z/.35-.5)); lo=int(k); out=[]
        for kk in (lo,min(M,lo+1)):
            for da in (-1,0,1):
                s=sorted(shell[kk][(int(a/tau*N)+da)%N])
                if s: out.append(s[int(len(s)*.92)])
        return sum(out)/len(out) if out else .1
    bulbs=[]; a=0.; z=.42; radius=None; top=h*(1-bow*.42)-.25
    while z<top:
        k=min(M,int(z/.35)); want=reach(z,a%tau); radius=want if radius is None else radius+(want-radius)*.35
        cx=mean[k][0]*(1-(z/.35)%1)+mean[min(M,k+1)][0]*((z/.35)%1); cy=mean[k][1]*(1-(z/.35)%1)+mean[min(M,k+1)][1]*((z/.35)%1)
        # between two boughs the string sags
        x,y=cx+cos(a)*(radius+.07),cy+sin(a)*(radius+.07); bulbs.append((round(x,3),round(z+.05*sin(a*5.3),3),round(-y,3)))
        step=gap/max(.12,hypot(radius,pitch/tau)); a+=min(step,1.1); z+=pitch*min(step,1.1)/tau
    return bulbs


def main(only):
    index=ROOT/"assets/plants/plants.json"; variants={v["name"]:v for v in json.loads(index.read_text())["variants"]}
    out=ROOT/"assets/noel/strings.json"; out.parent.mkdir(exist_ok=True); strings=json.loads(out.read_text()) if out.exists() else {}
    B.LIMIT["tree"]=(26000,10000,3000)
    for name,s in SPECS.items():
        if only and name not in only: continue
        made=[tree(name,l) for l in range(3)]; old=B.tree; B.tree=lambda spec,lod: made[lod]
        shape=string(name,made[0][1])
        entry=B.build(Plant(name,"tree","noel",("noel",),s[0],s[1],s[2],s[3],1,"spruce_bark","snow_spruce")); B.tree=old
        entry["colorVariation"]={"hueDegrees":[-4,4],"brightness":[.85,1.1]}; variants[name]=entry
        strings[name]={"height":entry["height"],"pitch":s[7],"bulbs":[v for b in shape for v in b]}
        print(name,entry["triangles"],"height",entry["height"],"crown",entry["crownRadius"],"bulbs",len(shape),(ROOT/"assets/plants"/entry["file"]).stat().st_size//1024,"KB",flush=True)
    index.write_text(json.dumps({"version":1,"variants":list(variants.values())},indent=2)+"\n"); out.write_text(json.dumps(strings,separators=(",",":"))+"\n")


if __name__=="__main__": main(sys.argv[1:])
