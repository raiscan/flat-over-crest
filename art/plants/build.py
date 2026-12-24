"""Build the plant catalogue as image-free, Y-up glTF with independent LOD meshes."""
from array import array
from dataclasses import dataclass
import json
from math import atan2, cos, hypot, pi, sin, sqrt, tau
from pathlib import Path
from random import Random
import struct
import sys

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / "assets/plants"
CACHE = ROOT / "cache/plants"
LIMIT = {
    "tree": (16000, 6600, 1800), "sapling": (6000, 2400, 700),
    "bush": (1500, 500, 120), "fern": (1500, 500, 120),
    "cover": (1500, 500, 120), "grass": (450, 140, 36),
    "log": (4000, 1000, 250), "stump": (4000, 1000, 250),
    "debris": (4000, 1000, 250),
}
UP = (0., 0., 1.)


def add(a, b):
    return tuple(x+y for x, y in zip(a,b))


def sub(a, b):
    return tuple(x-y for x, y in zip(a,b))


def mul(v, s):
    return tuple(x*s for x in v)


def dot(a, b):
    return sum(x*y for x, y in zip(a, b))


def cross(a, b):
    x,y,z = a
    u,v,w = b
    return (y*w-z*v, z*u-x*w, x*v-y*u)


def unit(v):
    d = sqrt(dot(v,v))
    return mul(v,1/d) if d > 1e-8 else UP


def mix(a,b,f):
    return add(mul(a,1-f),mul(b,f))


def radial(phi, distance=1, z=0):
    return (cos(phi)*distance,sin(phi)*distance,z)


def at_tile(tile,u,v):
    return ((tile%2 + .024 + .952*u)*.5, (1-tile//2 + .024 + .952*v)*.5)


class Mesh:
    def __init__(self):
        self.pos, self.norm, self.uv, self.color, self.faces = [], [], [], [], []

    def vert(self,p,n,uv,c):
        i=len(self.pos)
        self.pos.append((p[0],p[2],-p[1]))
        self.norm.append((n[0],n[2],-n[1]))
        self.uv.append((uv[0],1-uv[1]))
        self.color.append(tuple(min(255,max(0,round(f*255))) for f in c))
        return i

    def quad(self,a,b,c,d):
        self.faces.extend((a,b,c,a,c,d))

    def tube(self, path, radii, sides, phase, sway=0., bark_scale=1., rotation=0., cap=False, vertical_uv=None):
        start=len(self.pos)
        length=0.
        centres=[]
        for i,(p,r) in enumerate(zip(path,radii)):
            axis=unit(sub(path[min(i+1,len(path)-1)],path[max(0,i-1)]))
            # A stable frame keeps grooves continuous on twisting trunks.
            basis=UP if abs(axis[2]) < .88 else (0.,1.,0.)
            a=unit(cross(basis,axis))
            b=cross(axis,a)
            if i:
                delta=sub(p,path[i-1])
                length+=sqrt(dot(delta,delta))
            for j in range(sides+1):
                t=tau*(j%sides)/sides
                n=add(mul(a,cos(t)),mul(b,sin(t)))
                irregular=1+.11*cos(t*3+rotation)+.055*sin(t*5+rotation*2+i*.78)
                v=length*bark_scale if vertical_uv is None else vertical_uv[i]
                self.vert(add(p,mul(n,r*irregular)),n,(j/sides+rotation*.11,v),
                          (.74+.20*min(1.,max(0.,p[2])*1.7),sway*i/(len(path)-1),0.,phase))
            centres.append((axis,a,b))
            if i:
                k=start+(i-1)*(sides+1)
                for j in range(sides):
                    self.quad(k+j,k+j+1,k+j+sides+2,k+j+sides+1)
        if cap:
            p=path[-1]
            n,a,b=centres[-1]
            c=self.vert(p,n,(.5,.5),(.86,sway,0,phase))
            rim=[]
            for j in range(sides):
                t=tau*j/sides
                offset=add(mul(a,cos(t)),mul(b,sin(t)))
                rim.append(self.vert(add(p,mul(offset,radii[-1])),n,(.5+.42*cos(t),.5+.42*sin(t)),(.91,sway,0,phase)))
            for j in range(sides):
                self.faces.extend((c,rim[j],rim[(j+1)%sides]))

    def card(self,p,end,width,roll,tile,bend,subdiv,ao,sway,flutter,phase,outward=None,blade=False):
        axis=unit(sub(end,p))
        side=unit(cross(axis, (0.,1.,0.) if abs(axis[2])>.93 else UP))
        across=add(mul(side,cos(roll)),mul(cross(axis,side),sin(roll)))
        perpendicular=unit(cross(across,axis))
        start=len(self.pos)
        for i in range(subdiv+1):
            t=i/subdiv
            locus=add(mix(p,end,t),mul(perpendicular,sin(pi*t)*bend))
            silhouette=(.11+.89*sin(pi*min(1,t+.13))**.65)*(1-.82*t) if blade else .65+.35*sin(pi*t)
            for u in (0,1):
                edge=2*u-1
                normal=unit(add(perpendicular,mul(across,.18*edge))) if outward is None else unit(
                    add(add(mul(outward,.67),mul(perpendicular,.36)),add(mul(UP,.32),mul(across,.15*edge)))
                )
                self.vert(add(locus,mul(across,edge*width*silhouette*.5)),normal,at_tile(tile,u,t),
                          (min(1.,ao+t*.18),sway*(.2+.8*t),flutter*(.3+.7*t),phase))
            if i:
                k=start+(i-1)*2
                self.quad(k,k+1,k+3,k+2)

    def load(self,p,end,width,tile,subdiv,phase,phi):
        # Snow on a bough: a little roof of two twig pictures, its ridge along the bough. The shader turns their upper sides white and
        # softens their outline; from below they are twigs.
        for s in (-1,1):
            off=add(radial(phi+pi/2,s*width*.33),(0,0,-width*.20))
            first=len(self.color)
            self.card(add(p,off),add(end,off),width,-s*.66,(tile+(s>0))%2,width*.16,subdiv,.80,.60,.10,phase,add(radial(phi,.62,.62),radial(phi+pi/2,s*.42)))
            for i in range(first,len(self.color)): # bright along the ridge, in its own shade where it hangs over
                self.color[i]=(255 if ((i-first)%2==1)==(s>0) else 92,)+self.color[i][1:]

    def ellipsoid(self,p,scale,angle,segments,rings,phase):
        # Low, uneven lobes used for snow pads and the tissue below moss sprigs.
        count=segments+1
        start=len(self.pos)
        for i in range(rings+1):
            t=pi*i/rings
            for j in range(count):
                phi=tau*j/segments
                d=radial(phi,sin(t),cos(t))
                k=1+.11*sin(3*phi+2*t)+.08*cos(5*phi-3*t)
                local=(d[0]*scale[0]*k,d[1]*scale[1]*k,d[2]*scale[2]*k)
                rotate=lambda q:(q[0]*cos(angle)-q[1]*sin(angle),q[0]*sin(angle)+q[1]*cos(angle),q[2])
                self.vert(add(p,rotate(local)),unit(rotate(tuple(q/s for q,s in zip(d,scale)))),
                          at_tile(2,j/segments,i/rings),(.81+.14*d[2],.52,.02,phase))
                if i and j:
                    a=start+(i-1)*count+j-1
                    if i!=1:
                        self.faces.extend((a,a+count,a+1))
                    if i!=rings:
                        self.faces.extend((a+1,a+count,a+count+1))


@dataclass(frozen=True)
class Plant:
    name: str
    kind: str
    profile: str
    places: tuple
    height: float
    radius: float
    trunk: float
    spacing: float
    seed: int
    bark: str = ""
    leaf: str = ""
    scan: str = ""


def catalogue():
    plants=[]
    specs=[
        ("spruce", "tree", "spruce", ("glen","fjell"), [(17.8,2.55,.207,3.7),(21.5,3.10,.243,4.3),(13.8,2.12,.166,3.3)], "spruce_bark", "spruce"),
        ("scots_pine", "tree", "pine", ("glen","jarvi"), [(18.6,3.70,.226,5.2),(21.1,3.45,.247,5.7)], "scots_bark", "pine"),
        ("glen_birch", "tree", "birch", ("glen",), [(13.5,3.00,.131,5.2),(10.2,2.63,.094,4.3)], "birch_bark", "birch_autumn"),
        ("young_spruce", "sapling", "young", ("glen","fjell"), [(1.64,.62,0,2.1),(2.63,.93,0,2.5)], "spruce_bark", "spruce"),
        ("bracken_rust", "fern", "bracken", ("glen",), [(.74,.80,0,1.20)], "spruce_bark", "fern_rust"),
        ("fern_green", "fern", "fern", ("glen",), [(.48,.51,0,.88)], "spruce_bark", "fern_green"),
        ("wet_tussock", "grass", "grass", ("glen",), [(.32,.27,0,.65),(.39,.30,0,.66),(.25,.25,0,.53)], "", "grass"),
        ("moss_cover", "cover", "moss", ("glen",), [(.105,.32,0,.45),(.148,.40,0,.64)], "roots_scan", "moss"),
        ("heather", "bush", "shrub", ("glen",), [(.47,.46,0,1.)], "spruce_bark", "heather"),
        ("bilberry", "bush", "shrub", ("glen",), [(.37,.40,0,.80)], "spruce_bark", "bilberry"),
        ("bramble", "bush", "shrub", ("glen",), [(.57,.56,0,1.25)], "spruce_bark", "bramble"),
        ("jarvi_birch", "tree", "birch", ("jarvi",), [(14.1,2.91,.121,4.8),(16.7,3.40,.139,5.7),(12.4,2.70,.101,4.4)], "birch_bark", "birch_gold"),
        ("juniper", "bush", "shrub", ("jarvi",), [(.82,.72,0,1.90)], "pine_bark", "pine"),
        ("jarvi_grass", "grass", "grass", ("jarvi",), [(.33,.26,0,.59),(.49,.31,0,.69)], "", "grass_dry"),
        ("roadside_seedheads", "cover", "flowers", ("jarvi",), [(.39,.23,0,.64),(.53,.27,0,.73)], "pine_bark", "flowers"),
        ("blueberry", "bush", "shrub", ("jarvi",), [(.29,.43,0,.78)], "spruce_bark", "bilberry"),
        ("snow_spruce", "tree", "snow", ("fjell",), [(13.2,2.41,.155,3.6),(19.4,3.25,.225,4.8)], "spruce_bark", "snow_spruce"),
        ("bare_birch", "tree", "bare", ("fjell",), [(11.6,2.81,.112,5.3)], "birch_bark", "snow_spruce"),
        ("snow_bush", "bush", "snow_bush", ("fjell",), [(.54,.54,0,1.40)], "spruce_bark", "snow_spruce"),
        ("larch", "tree", "larch", ("col",), [(16.4,2.77,.188,4.6),(20.1,3.44,.229,5.3)], "spruce_bark", "larch"),
        ("dwarf_pine", "sapling", "young", ("col",), [(1.44,1.05,0,2.30)], "pine_bark", "pine"),
        ("alpine_grass", "grass", "grass", ("col",), [(.26,.23,0,.56),(.32,.28,0,.66)], "", "grass"),
        ("alpine_flowers", "cover", "flowers", ("col",), [(.24,.30,0,.65),(.35,.37,0,.77)], "spruce_bark", "flowers"),
        ("olive", "tree", "olive", ("terra",), [(5.6,2.65,.244,5.5),(7.0,3.12,.276,6.5)], "pine_bark", "olive"),
        ("thorn_scrub", "bush", "shrub", ("terra",), [(.59,.58,0,1.70),(.88,.71,0,2.10),(1.13,.90,0,2.70)], "pine_bark", "scrub"),
        ("terra_grass", "grass", "grass", ("terra",), [(.29,.27,0,.67),(.43,.31,0,.81)], "", "grass_dry"),
        ("agave", "bush", "agave", ("terra",), [(.72,.68,0,1.75)], "", "succulent"),
        ("dead_tree", "tree", "bare", ("terra",), [(6.45,2.32,.210,7.20)], "pine_bark", ""),
    ]
    for name,kind,profile,places,dimensions,bark,leaf in specs:
        for i,(h,r,t,s) in enumerate(dimensions):
            variant=f"{name}_{i+1:02d}" if len(dimensions)>1 else name
            plants.append(Plant(variant,kind,profile,places,h,r,t,s,219+len(plants)*337,bark,leaf))
    for name,kind,stem,tex,h,r,s in (
        ("stump_01","stump","tree_stump_01","stump_a",.62,.72,4.5),
        ("stump_02","stump","tree_stump_02","stump_b",.47,.55,4.0),
        ("fallen_log_01","log","dead_tree_trunk","log_scan",.52,1.95,6.0),
        ("fallen_log_02","log","dead_tree_trunk","log_scan",.40,1.58,5.8),
        ("dead_branch_01","debris","dry_branches_medium_01","branch_scan",.17,.79,2.4),
        ("dead_branch_02","debris","dry_branches_medium_01","branch_scan",.12,.54,2.0),
        ("exposed_roots","debris","pine_roots","roots_scan",.18,.83,3.9),
    ):
        plants.append(Plant(name,kind,"scan",("glen",),h,r,0,s,1,tex,"",stem))
    # later additions stand at the end: the seed of a plant is its place in this list
    plants.append(Plant("scots_pine_open_01","tree","openpine",("glen","jarvi","col"),12.4,4.7,.27,9.,4177,"scots_bark","pine"))
    plants.append(Plant("bracken_rust_02","fern","bracken",("glen",),.62,.92,0.,1.4,5303,"spruce_bark","fern_rust"))
    plants.append(Plant("olive_umbrella_01","tree","umbrella",("terra",),4.9,3.7,.19,7.,6121,"pine_bark","olive"))
    return plants


def scan_trunk(mesh, spec, lod, stem):
    """Retarget the scanned shape to the same axis that anchors the live branching."""
    variant="abc"[int(spec.name[-2:])-1]
    path=CACHE/"trunk_forms"/f"{variant}.{lod}.json"
    if not path.exists():
        return False
    raw=json.loads(path.read_text())
    centres=raw["centres"]
    radius_scale=spec.trunk/raw["radius"]
    z_scale=spec.height/raw["height"]
    transformed=[]
    cache={}
    for p,n in zip(raw["vertices"],raw["normals"]):
        t=min(1,max(0,(p[2]-raw["bottom"])/raw["height"]))
        k=t*(len(centres)-1)
        lo=int(k)
        frac=k-lo
        a,b=centres[lo],centres[min(lo+1,len(centres)-1)]
        dx=p[0]-(a[0]*(1-frac)+b[0]*frac)
        dy=p[1]-(a[1]*(1-frac)+b[1]*frac)
        centre=stem(t)
        v=.017+.96*t if "pine" in spec.profile else t*spec.height*.66
        flare=(dx*radius_scale,dy*radius_scale)
        width=hypot(*flare)
        hold=min(1.,spec.trunk*(2.75+8*t)/max(.0001,width))
        buried=-.16*max(0.,1-t/.043)**2
        point=add(centre,(flare[0]*hold,flare[1]*hold,buried))
        normal=unit((n[0]/radius_scale,n[1]/radius_scale,n[2]/z_scale))
        u=(atan2(dy,dx)/tau)%1
        transformed.append((point,normal,u,v,t))
    for face in raw["faces"]:
        us=[transformed[i][2] for i in face]
        wrap=max(us)-min(us)>.57
        for i in face:
            point,normal,u,v,t=transformed[i]
            extra=wrap and u<.5
            key=(i,extra)
            if key not in cache:
                cache[key]=mesh.vert(point,normal,(u+extra,v),(.68+.27*min(1.,t*9.0),0,0,.15))
            mesh.faces.append(cache[key])
    return True


def tree(spec,lod):
    rng=Random(spec.seed)
    wood, leaf=Mesh(),Mesh()
    h,r=spec.height,spec.radius
    profile=spec.profile
    pine=profile=="pine"
    needle=profile in ("spruce","pine","young","larch","snow")
    young=profile=="young"
    birch=spec.bark=="birch_bark"
    snow=profile=="snow"
    bare=profile=="bare"
    olive=profile=="olive"
    gold=spec.leaf=="birch_gold"
    broad=not needle
    trunk=spec.trunk or .018*h
    turn=rng.uniform(0,tau)
    lean=h*rng.uniform(.012,.047)*(3.7 if olive else 1)
    curve=rng.uniform(1.,2.)
    def stem(t):
        return add(radial(turn,lean*t**curve,h*t),
                   radial(turn+1.6,lean*.46*sin(t*pi*1.7)*t))
    samples=(15,9,5)[lod]
    ts=[0.,.012,.029,.052]+[i/samples for i in range(1,samples+1)]
    radii=[trunk*(max(.026,1-t)**.91)*(.99+.70*max(0.,1-t/.052)**2) for t in ts]
    scanned_stem=profile in ("spruce","pine") and scan_trunk(wood,spec,lod,stem)
    if not scanned_stem:
        wood.tube([stem(t) for t in ts],radii,(13,8,6)[lod],.15,bark_scale=.63,rotation=turn,cap=bare,
                  vertical_uv=[.015+t*(.96 if pine else .71) for t in ts] if (pine or birch) else None)
    for i in range(0 if scanned_stem else (6,4,3)[lod]):
        phi=turn+i*tau/(6,4,3)[lod]
        p=radial(phi,trunk*1.1,.04); q=radial(phi,trunk*(3.4+.6*sin(i)), -.002)
        bend=mix(p,q,.55)
        wood.tube([add(p,(0,0,trunk*.72)),bend,q],[trunk*.55,trunk*.28,.006],(5,4,3)[lod],.23,bark_scale=.72)
    num= (76 if not pine else 63) if needle else (46 if not olive else 36)
    if young:
        num=49
    if snow:
        num=84
    start=.079 if young else (.57 if pine else (.26 if broad else (.29 if profile=="larch" else (.13 if snow else .25))))
    # Every bough stays at every distance, or crowns would lose limbs on the way; what goes are the small cards that fill them.
    branch_count=(num,round(num*.70),round(num*.38)) if bare else (num,num,num)
    ordered=[]
    for i in range(num):
        q=(i+rng.uniform(.08,.95))/num
        t=start+(1-start)*q
        phi=turn+i*2.39996+rng.uniform(-.42,.42)
        var=rng.uniform(.62,1.12)
        if pine:
            envelope=(sin(pi*(q*.91+.044))**.61)*(.82+.20*q)
        elif broad:
            envelope=sin(pi*(q*.87+.061))**.78
        else:
            envelope=(1-q)**.66 * (.84+.17*sin(i*.82)) + .044
            if young:
                envelope*=.96+.10*sin(i*.9)
        length=r*var*envelope
        rise=(.22+rng.uniform(-.12,.33))*length if broad else rng.uniform(-.36,-.035)*length
        if pine:
            rise=rng.uniform(-.09,.23)*length
        if snow:
            rise=-.36*length
        root=stem(t)
        reach=add(root,radial(phi,length,rise))
        mid=add(mix(root,reach,.52),radial(phi+.9,length*rng.uniform(-.18,.15),length*(.12 if broad else -.09)))
        width=max(.008,trunk*.35*(1-q)*rng.uniform(.57,1.25))
        phase=rng.random()
        ordered.append((q,phi,length,root,mid,reach,width,phase))
    chosen=set(round((i+.5)*num/branch_count[lod]-.5) for i in range(branch_count[lod]))
    for i,(q,phi,length,root,mid,reach,width,phase) in enumerate(ordered):
        detail=Random(spec.seed+i*1657+513)
        if i not in chosen or length<.07:
            continue
        if lod<2 or length>r*.53 or bare:
            wood.tube([root,mid,reach],[width,width*.53,max(.002,width*.12)],(5,4,3)[lod],phase,
                      sway=.46,bark_scale=1.,rotation=phi,
                      vertical_uv=[.57,.66,.73] if pine else ([.62,.81,.93] if birch else None))
        if (broad or pine) and lod<2:
            for j in range(3 if lod==0 else 2):
                frac=(j+1)/4
                at=mix(root,mid,frac*2) if frac<.5 else mix(mid,reach,(frac-.5)*2)
                ang=phi+(-1 if j%2 else 1)*detail.uniform(.32,.99)
                tip=add(at,radial(ang,length*(1-frac)*detail.uniform(.27,.58),length*(.24 if broad else .14)))
                branch_mid=add(mix(at,tip,.56),(0,0,length*.07))
                wood.tube([at,branch_mid,tip],[width*(1-frac)*.40,width*.13,.002],(4,3)[lod],phase,sway=.75,
                          vertical_uv=[.83,.88,.93] if birch else None)
                if broad and lod==0:
                    for k in range(2):
                        base=mix(branch_mid,tip,.36+k*.37)
                        side_exit=ang+(-1 if k else 1)*.6
                        finish=add(base,radial(side_exit,length*.14,length*detail.uniform(-.18,.08)))
                        wood.tube([base,finish],[width*.11,.0015],3,phase,sway=.85,
                                  vertical_uv=[.89,.97] if birch else None)
        if bare:
            if spec.leaf and length>r*.40 and i%(2+lod)==0:
                centre=add(mix(root,mid,.73),(0,0,width*.42))
                leaf.ellipsoid(centre,(length*.16,width*.94,width*.54),phi,(6,5,4)[lod],2,phase)
            if lod==2 and length>r*.35:
                end=add(mid,radial(phi+.64,length*.39,length*.11))
                wood.tube([mid,end],[width*.25,.002],3,phase,sway=.72,vertical_uv=[.86,.97] if birch else None)
            continue
        if needle:
            # Broad, curved fans carry the bough silhouette; the smaller cards
            # fill depth and give way to wider fans in the distant mesh.
            fans=3 if lod==0 else 2
            for j in range(fans):
                start_pos=mix(root,mid,.34+.12*j)
                sweep=phi+(-.17+.20*j)
                end_pos=add(reach,radial(sweep,length*(.12+.045*j),length*(.12-.09*j)))
                posture=(-.93,.12,.96)[j] if lod==0 else (-.79,.74)[j]
                bough_width=length*(.74 if pine else .83)*(1+.09*lod)
                tile=(i+j)%2 if snow else (i+j)%4
                leaf.card(start_pos,end_pos,bough_width,posture,tile,-length*.13,
                          (3,2,1)[lod],.58,.74,.33,phase,radial(phi,.80,.53))
        if needle and not pine and not young:
            # a skirt of short twigs hangs round the stem, or the bare trunk would shine through the crown
            size=min(1.15,.30+length*.46)
            base=add(root,add(radial(phi,trunk*(1-start)*(1-q)+.02),(0,0,size*.30)))
            leaf.card(base,add(base,radial(phi,size*.42,-size*.86)),size*.95,detail.uniform(-.25,.25),i%(2 if snow else 4),size*.10,
                      (2,1,1)[lod],.36,.50,.25,phase,radial(phi,.80,.35))
        if gold or olive:
            for j in range(2):
                fan_angle=phi+(-.25 if j else .32)
                fan_start=mix(mid,reach,.08+.21*j)
                fan_end=add(reach,radial(fan_angle,length*.28,length*(.15-.31*j)))
                leaf.card(fan_start,fan_end,length*(.73 if gold else .81),(-.78 if j else .66),
                          (i+j)%4,-length*.11,(3,2,1)[lod],.58,.76,.65,phase,radial(phi,.80,.40))
        card_count=(8,4,1)[lod] if profile in ("spruce","pine") else (6,3,1)[lod] if needle else (7,4,2)[lod]
        if gold or olive:
            card_count=(9,4,1)[lod]
        if young:
            card_count=(9,3,1)[lod]
        for k in range(card_count):
            f=.34+.55*(k+.23)/card_count
            at=mix(root,mid,2*f) if f<.5 else mix(mid,reach,2*f-1)
            offset=(-1 if k%2 else 1)*detail.uniform(.39,1.09)
            if lod==2:
                offset=(-1 if k%2 else 1)*(.57+.13*k)
            ang=phi+offset
            extension=length*detail.uniform(.30,.61)*(1-.42*f)*(1+.26*lod)
            if young or gold or olive:
                extension*=1.27
            width_factor=(1.48 if young else 1.0) if needle else (1.26 if olive else .92)
            width_card=extension*detail.uniform(.78,1.19)*width_factor
            dz=extension*detail.uniform(-.37,.11) if needle else extension*detail.uniform(-.59,.43)
            if pine:
                dz=extension*detail.uniform(-.10,.50)
            tip=add(at,radial(ang,extension,dz))
            outward=radial(phi,.85,.37 if not broad else .28)
            leaf.card(at,tip,width_card,detail.uniform(-1.63,1.64) if young else detail.uniform(-1.15,1.16),detail.randrange(2 if snow else 4),
                      -extension*.14,(3,2,1)[lod],.53+.24*f,.56+.31*f,.62 if broad else .28,phase,outward)
        if snow and length>.38 and (lod<2 or i%3==0):
            leaf.load(add(mix(root,mid,.62),(0,0,length*.13)),add(reach,(0,0,length*.075)),length*.62,i%2,(3,2,1)[lod],phase,phi)
            if lod==0:
                side_way=phi+(.62 if i%2 else -.62)
                leaf.load(add(mix(root,mid,.95),(0,0,length*.12)),add(mid,radial(side_way,length*.56,-length*.10)),length*.46,(i+1)%2,3,phase,side_way)
    if needle and not pine and not young:
        # the leading shoot: a slim tip of twigs instead of a bare stick
        for j in range(3):
            leaf.card(stem(.925),add(stem(1.),(0,0,h*.012)),r*.17,j*pi/3,j%(2 if snow else 4),0.,(2,1,1)[lod],.62,.55,.30,.5,(0.,0.,1.))
    # Standing snags retain crooked broken lower branches beneath the live crown.
    dead=(18,12,8)[lod] if needle and not young and not snow else (6,4,2)[lod]
    if bare:
        dead=(22,15,9)[lod]
    for i in range(dead):
        t=(i+1)/(dead+1)*start
        ph=i*2.39996+turn
        p=stem(t)
        l=h*rng.uniform(.012,.046)*(1.43 if bare else 1)
        base_width=trunk*rng.uniform(.115,.218)
        if needle and i%6==2:
            l*=.34
            base_width*=1.24
        q=add(p,radial(ph,l*.34,rng.uniform(-.14,.20)*l))
        q2=add(p,radial(ph+rng.uniform(-.14,.14),l*.73,rng.uniform(-.30,.10)*l))
        tip=add(p,radial(ph+rng.uniform(-.24,.24),l,rng.uniform(-.60,.26)*l))
        wood.tube([p,q,q2,tip],[base_width,base_width*.62,base_width*.28,.002],(5,4,3)[lod],.3,rotation=ph,
                  vertical_uv=[.58,.68,.82,.95] if birch else ([.11,.15,.17,.19] if pine else None))
        if lod==0 and i%2==1:
            for k in range(2):
                at=mix(q,q2,.22+k*.60)
                twig=add(at,radial(ph+(-1 if k else 1)*rng.uniform(.33,.87),l*rng.uniform(.20,.42),l*rng.uniform(-.49,.24)))
                wood.tube([at,twig],[base_width*.34,.0009],3,.4,vertical_uv=[.85,.97] if birch else None)
    return wood,leaf


def open_pine(spec,lod):
    """A Scots pine that always stood alone: crooked stem, live limbs from a third of its height, each limb carrying
    flat plates of twigs with sky between them, and a broad broken top."""
    rng=Random(spec.seed)
    wood,leaf=Mesh(),Mesh()
    h,r,trunk=spec.height,spec.radius,spec.trunk
    turn=rng.uniform(0,tau)
    def stem(t):
        return add(add(radial(turn,h*.085*t**1.5,h*.93*t),radial(turn+1.7,h*.034*sin(t*pi*2.1))),radial(turn+.5,h*.020*t*sin(t*pi*3.9+1.)))
    scan_trunk(wood,spec,lod,stem)
    plates=[]
    def limb(path,widths,phase,first=.35,last=.75):
        wood.tube(path,widths,(6,4,3)[lod],phase,sway=last,bark_scale=1.,rotation=phase*6,vertical_uv=[.60+.34*i/(len(path)-1) for i in range(len(path))])
    count=13
    for i in range(count):
        q=((i+rng.uniform(.1,.9))/count)**.80 # closer together towards the top
        t=.33+.62*q
        phi=turn+2.2+i*2.39996+rng.uniform(-.45,.45)
        length=r*(1.0-.40*q)*rng.uniform(.62,1.08)
        rise=length*(rng.uniform(.06,.30)+.42*q)
        root=stem(t)
        kink=rng.choice((-1,1))*rng.uniform(.16,.40)
        p1=add(root,radial(phi+kink,length*.36,rise*.12))
        p2=add(root,radial(phi-kink*.35,length*.68,rise*.72))
        p3=add(root,radial(phi+kink*.12,length*.95,rise))
        width=trunk*(1-.80*t)*rng.uniform(.42,.60)
        phase=rng.random()
        limb([root,p1,p2,p3],[width,width*.74,width*.44,width*.16],phase)
        plates.append((p3,phi,rng.uniform(1.0,1.55),phase))
        for j in range(2 if q<.75 else 1):
            origin=mix(p1,p2,.20+.70*rng.random()) if j else mix(p2,p3,.15)
            ang=phi+(1 if (j==0)==(kink>0) else -1)*rng.uniform(.65,1.15)
            reach=length*rng.uniform(.30,.48)
            tip=add(origin,radial(ang,reach,reach*rng.uniform(.10,.62)))
            limb([origin,add(mix(origin,tip,.5),(0,0,-reach*.07)),tip],[width*.42,width*.27,width*.09],phase)
            plates.append((tip,ang,rng.uniform(.80,1.30),phase))
    for j in range(3):
        phi=turn+j*tau/3+.4
        tip=add(stem(.97),radial(phi,r*rng.uniform(.10,.24),h*rng.uniform(.02,.055)))
        limb([stem(.88),tip],[trunk*.20,trunk*.05],.5)
        plates.append((tip,phi,rng.uniform(1.0,1.35),rng.random()))
    twig_plates(leaf,spec,lod,plates,(19,8,3.8)[lod],(1.,1.34,1.78)[lod])
    for i in range((9,6,4)[lod]):
        t=.07+.27*(i+.5)/9
        ph=i*2.39996+turn
        p=stem(t)
        l=trunk*rng.uniform(1.4,4.2)
        wood.tube([p,add(p,radial(ph,l*.5,l*.05)),add(p,radial(ph+.2,l,-l*.16))],[trunk*.17,trunk*.11,.006],(5,4,3)[lod],.3,rotation=ph,vertical_uv=[.11,.15,.19])
    return wood,leaf


def twig_plates(leaf,spec,lod,plates,cards,grow,rise=1.):
    """Flat cushions of twigs: domed above, level below, each twig growing outwards and up."""
    for i,(centre,phi,size,phase) in enumerate(plates):
        detail=Random(spec.seed+i*1657+(0,7,13)[lod])
        n=max(2,round(cards*size**1.4))
        for k in range(n):
            f=sqrt((k+.5)/n)
            a=phi+k*2.39996+detail.uniform(-.3,.3)
            up=1-f*f
            extension=detail.uniform(.62,.92)*(1.05-.25*f)*grow
            start=add(centre,radial(a,size*f*.62,size*(.02+.26*up*detail.random())))
            tip=add(start,radial(a+detail.uniform(-.5,.5),extension*(.62+.34*f),extension*rise*(.58*up+detail.uniform(-.06,.22))))
            roll=detail.uniform(-.45,.45) if k%3 else detail.choice((-1,1))*detail.uniform(.8,1.35)
            leaf.card(start,tip,extension*detail.uniform(.86,1.12),roll,detail.randrange(4),-extension*.13,(3,2,1)[lod],
                      .47+.30*up,.70,.28,phase,radial(a,.34+.4*f,.72))


def umbrella(spec,lod):
    """The flat-topped thorn tree of dry hills: forked low down, limbs spread like the ribs of an umbrella, a thin level roof of leaves."""
    rng=Random(spec.seed)
    wood,leaf=Mesh(),Mesh()
    h,r,trunk=spec.height,spec.radius,spec.trunk
    turn=rng.uniform(0,tau)
    sides=(7,5,3)[lod]
    fork=radial(turn,h*.09,h*.27)
    wood.tube([(0,0,-.12),(0,0,.10),mix((0,0,0),fork,.55),fork],[trunk*1.45,trunk*1.08,trunk*.93,trunk*.86],(9,7,5)[lod],.2,bark_scale=.6,rotation=turn)
    ribs=[]
    for i in range(6):
        phi=turn+i*tau/6+rng.uniform(-.32,.32)
        out=r*rng.uniform(.42,.66)
        knee=add(fork,radial(phi+rng.uniform(-.3,.3),out*.42,h*rng.uniform(.18,.30)))
        top=(cos(phi)*out,sin(phi)*out,h*rng.uniform(.76,.84))
        width=trunk*rng.uniform(.40,.56)
        phase=rng.random()
        wood.tube([fork,knee,top],[width,width*.70,width*.34],sides,phase,sway=.35,rotation=phi)
        ribs.append((knee,top,width,phase))
    plates=[]
    count=29
    for i in range(count):
        f=sqrt((i+.45)/count)
        phi=turn+i*2.39996+rng.uniform(-.25,.25)
        reach=r*f*rng.uniform(.80,1.02)
        at=(cos(phi)*reach,sin(phi)*reach,h*(.94-.13*f*f+rng.uniform(-.05,.03)))
        knee,top,width,phase=min(ribs,key=lambda q:hypot(q[1][0]-at[0],q[1][1]-at[1]))
        base=mix(knee,top,rng.uniform(.55,.95))
        wood.tube([base,add(mix(base,at,.6),(0,0,-h*.02)),at],[width*.30,width*.18,.006],(4,3,3)[lod],phase,sway=.6,rotation=phi)
        plates.append((at,phi,rng.uniform(.80,1.25)*r/3.3,phase))
    twig_plates(leaf,spec,lod,plates,(20,8.5,3.6)[lod],(.84,1.18,1.62)[lod],.55)
    return wood,leaf


def ground_plant(spec,lod):
    rng=Random(spec.seed)
    wood,leaf=Mesh(),Mesh()
    r,h=spec.radius,spec.height
    p=spec.profile
    if p in ("grass","agave"):
        count=(43,22,13)[lod] if p=="grass" else (31,18,10)[lod]
        for i in range(count):
            phi=i*2.39996+rng.uniform(-.15,.15)
            stalk=rng.uniform(.39,1.)
            start=radial(phi,r*rng.uniform(.03,.33),-.008)
            if p=="grass":
                reach=rng.uniform(.47,1.10)+(1-stalk)*.33
                end=radial(phi,r*reach,h*(.24+.69*stalk))
            else:
                end=radial(phi,r*rng.uniform(.37,1.01),h*stalk)
            phase=rng.random()
            tile=rng.randrange(4)
            width=r*rng.uniform(.037,.081)*(1+.37*lod) if p=="grass" else r*rng.uniform(.16,.29)
            leaf.card(start,end,width,rng.uniform(-.43,.43),tile,r*(.46-.16*stalk),(4,3,1)[lod],
                      .54,.86,.48,phase,radial(phi,.53,.74),True)
        return wood,leaf
    if p=="bracken":
        # Many stalks from a patch of ground, not one root: each frond leans its own way, arches over and hangs its tip.
        flat=spec.name.endswith("_02") # after the first storms: half of it lies down
        count=(27,17,11)[lod]
        for i in range(27):
            phi=i*2.39996+rng.uniform(-.5,.5)
            foot=radial(phi,r*.62*sqrt((i+.3)/27),0.)
            lean_to=phi+rng.uniform(-1.15,1.15)
            tall=h*rng.uniform(.34,.74)*(1. if not flat else (.42 if i%3 else .9))*(1.12-.45*(i/27))
            length=r*rng.uniform(.62,1.0)
            tip_z=tall*rng.uniform(.18,1.02) if not flat else tall*rng.uniform(.05,.6)
            phase,width,roll,tile=rng.random(),r*rng.uniform(.42,.60),rng.uniform(-.42,.42),rng.randrange(4)
            if i*count%27>=count:
                continue
            start=add(foot,radial(lean_to,length*.05,tall*.30))
            end=add(foot,radial(lean_to,length*1.05,tip_z))
            leaf.card(start,end,width*(1+.24*lod),roll,tile,length*.12+tall*.36,(5,3,2)[lod],.50+.22*min(1.,tall/h),.70,.35,phase,radial(lean_to,.26,.95))
            if lod<2:
                wood.tube([add(foot,(0,0,-.05)),start],[h*.007,h*.005],3,phase,sway=.55)
        return wood,leaf
    if p=="fern":
        count=(19,12,8)[lod]
        for i in range(count):
            phi=i*2.39996+rng.uniform(-.13,.13)
            d=rng.uniform(.42,1.05)
            start=radial(phi,r*rng.uniform(.015,.16),h*rng.uniform(.025,.085))
            end=radial(phi+rng.uniform(-.25,.25),r*d*1.08,h*rng.uniform(.10,.80)*(1.20-.62*d))
            phase=rng.random()
            leaf.card(start,end,r*rng.uniform(.35,.53)*(1+lod*.19),
                      rng.uniform(-.56,.61),rng.randrange(4),r*.44,(5,3,2)[lod],
                      .58,.76,.35,phase,radial(phi,.31,.91))
            ground=radial(phi,r*.029,-.021)
            support=add(mix(start,end,.22),(0,0,r*.167))
            if lod<2:
                wood.tube([ground,mix(start,support,.43),support],[h*.014,h*.011,h*.006],3,phase,sway=.64)
            else:
                wood.tube([ground,support],[h*.014,h*.006],3,phase,sway=.60)
        return wood,leaf
    if p=="moss":
        count=(29,16,9)[lod]
        for i in range(count):
            phi=i*2.39996
            extent=r*sqrt((i+.5)/count)
            at=radial(phi,extent*.77,h*rng.uniform(.15,.44))
            edge=radial(phi,extent*rng.uniform(.78,1.12),h*rng.uniform(.43,1.))
            leaf.card(at,edge,r*rng.uniform(.40,.76)*(1+lod*.25),rng.uniform(-.9,.9),i%(4 if spec.name.endswith("_02") else 2),
                      -h*.36,(3,2,1)[lod],.74,.10,.04,rng.random(),UP)
        for i in range((9,6,3)[lod]):
            phi=i*2.39996
            at=radial(phi,r*sqrt((i+.2)/10)*.81,h*.20)
            wood.ellipsoid(at,(r*.37,r*.34,h*.32),phi,(6,5,4)[lod],2,.21)
        return wood,leaf
    count=(35,20,10)[lod] if p!="flowers" else (22,14,8)[lod]
    for i in range(count):
        phi=i*2.39996+rng.uniform(-.18,.18)
        f=rng.uniform(.38,1.0)
        start=radial(phi,r*rng.uniform(.07,.44),-.01)
        end=radial(phi,r*f,h*rng.uniform(.49,1.0))
        mid=add(mix(start,end,.54),(0,0,h*.12))
        phase=rng.random()
        if lod==0 or i%3==0:
            wood.tube([start,mid,end],[h*.012,h*.007,h*.0025],(4,3,3)[lod],phase,sway=.68,rotation=phi)
        for j in range(2 if lod==0 else 1):
            angle=phi+(-1 if j else 1)*rng.uniform(.25,.77)
            base=mix(mid,end,.15+j*.21)
            tip=add(base,radial(angle,r*rng.uniform(.40,.63)*(1+lod*.17),h*rng.uniform(.12,.31)))
            leaf.card(base,tip,r*rng.uniform(.42,.70)*(1+lod*.26),rng.uniform(-1.2,1.2),i%(2 if p=="snow_bush" else 4),
                      -r*.09,(3,2,1)[lod],.59,.79,.49,phase,radial(phi,.52,.71))
        if p=="shrub" and i%3==0:
            bifurcation=mix(start,mid,.57)
            outer=add(bifurcation,radial(phi+rng.uniform(-.44,.44),r*.44,h*.19))
            leaf.card(bifurcation,outer,r*.47,-.49,i%4,r*.06,(3,2,1)[lod],.62,.66,.39,phase,radial(phi,.68,.59))
        if p=="snow_bush" and i%(2+lod)==0:
            leaf.ellipsoid(end,(r*.32,r*.18,h*.10),phi,(6,5,4)[lod],(3,2,2)[lod],phase)
    return wood,leaf


def load_scan(spec,lod):
    p=CACHE/"decimated"/f"{spec.name}.{lod}.json"
    payload=json.loads(p.read_text())
    mesh=Mesh()
    for xyz,n,uv,ao in zip(payload["p"],payload["n"],payload["uv"],payload["ao"]):
        mesh.vert(xyz,n,uv,(ao,0,0,.29))
    mesh.faces=payload["f"]
    return mesh,Mesh()


class GLB:
    def __init__(self):
        self.blob=bytearray()
        self.views=[]
        self.accessors=[]

    def access(self,values,kind,comp,cast,target,normalized=False,bounds=False):
        while len(self.blob)%4:
            self.blob.append(0)
        offset=len(self.blob)
        if kind=="SCALAR":
            flat=array(cast,values)
        else:
            flat=array(cast,(x for row in values for x in row))
        self.blob.extend(flat.tobytes())
        a={"bufferView":len(self.views),"componentType":comp,"count":len(values),"type":kind}
        self.views.append({"buffer":0,"byteOffset":offset,"byteLength":len(self.blob)-offset,"target":target})
        if normalized:
            a["normalized"]=True
        if bounds:
            a["min"]=[min(series) for series in zip(*values)]
            a["max"]=[max(series) for series in zip(*values)]
        self.accessors.append(a)
        return len(self.accessors)-1

    def primitive(self,mesh,material):
        return {
            "attributes":{
                "POSITION":self.access(mesh.pos,"VEC3",5126,"f",34962,bounds=True),
                "NORMAL":self.access(mesh.norm,"VEC3",5126,"f",34962),
                "TEXCOORD_0":self.access(mesh.uv,"VEC2",5126,"f",34962),
                "COLOR_0":self.access(mesh.color,"VEC4",5121,"B",34962,normalized=True),
            },
            "indices":self.access(mesh.faces,"SCALAR",5123,"H",34963),
            "material":material,
        }

    def write(self,path,nodes,meshes,materials):
        d={"asset":{"version":"2.0","generator":"Flat Over Crest plant builder"},
           "scene":0,"scenes":[{"nodes":[0,1,2]}],"nodes":nodes,"meshes":meshes,
           "materials":materials,"bufferViews":self.views,"accessors":self.accessors,
           "buffers":[{"byteLength":len(self.blob)}]}
        head=json.dumps(d,separators=(",",":")).encode()
        head+=b" "*(-len(head)%4)
        self.blob.extend(bytes(-len(self.blob)%4))
        total=28+len(head)+len(self.blob)
        temp=path.with_suffix(".glb.new")
        with temp.open("wb") as f:
            f.write(struct.pack("<4sIII4s",b"glTF",2,total,len(head),b"JSON"))
            f.write(head)
            f.write(struct.pack("<I4s",len(self.blob),b"BIN\0"))
            f.write(self.blob)
        temp.replace(path)


def texture_maps(name):
    return {"color":f"tex/{name}_col.webp","normal":f"tex/{name}_nrm.jpg","material":f"tex/{name}_mat.jpg"}


def build(spec):
    glb=GLB()
    nodes=[]
    meshes=[]
    tex={}
    materials=[]
    if spec.bark:
        tex["bark"]=texture_maps(spec.bark)
        materials.append({"name":"bark","pbrMetallicRoughness":{"metallicFactor":0,"roughnessFactor":.8}})
    if spec.leaf:
        tex["leaf"]=texture_maps(spec.leaf)
        materials.append({"name":"leaf","alphaMode":"MASK","alphaCutoff":.5,"doubleSided":True,
                          "pbrMetallicRoughness":{"metallicFactor":0,"roughnessFactor":.78}})
    counts=[]
    height=crown=0.
    for lod in range(3):
        parts=load_scan(spec,lod) if spec.scan else open_pine(spec,lod) if spec.profile=="openpine" else umbrella(spec,lod) if spec.profile=="umbrella" else (tree(spec,lod) if spec.kind in ("tree","sapling") else ground_plant(spec,lod))
        triangles=sum(len(mesh.faces)//3 for mesh in parts)
        maximum=LIMIT[spec.kind][lod]
        if triangles>maximum:
            raise ValueError(f"{spec.name} lod{lod} {triangles} > {maximum}")
        axis_height=max(y for mesh in parts for x,y,z in mesh.pos)
        axis_radius=max(hypot(x,z) for mesh in parts for x,y,z in mesh.pos)
        if lod==0:
            height,crown=axis_height,axis_radius
        else:
            # Hold the measured crown width and height as thin branch tips disappear.
            # The ground pivot is unchanged, including for scan-derived props.
            sy,sr=height/axis_height,crown/axis_radius
            for mesh in parts:
                mesh.pos=[(x*sr,y*sy,z*sr) for x,y,z in mesh.pos]
                mesh.norm=[unit((x/sr,y/sy,z/sr)) for x,y,z in mesh.norm]
        material_names=[m["name"] for m in materials]
        meshes.append({"name":f"{spec.name}_lod{lod}",
                       "primitives":[glb.primitive(mesh,material_names.index(k))
                                     for k,mesh in zip(("bark","leaf"),parts) if mesh.faces]})
        nodes.append({"name":f"lod{lod}","mesh":lod})
        counts.append(triangles)
    path=ASSETS/f"{spec.name}.glb"
    glb.write(path,nodes,meshes,materials)
    return {
        "name":spec.name, "file":path.name,"kind":spec.kind,"places":list(spec.places),"materials":tex,
        "height":round(height,3),
        "crownRadius":round(crown,3),
        "trunkRadiusAt1m":spec.trunk,"triangles":dict(zip(("lod0","lod1","lod2"),counts)),
        "spacing":spec.spacing,"scaleRange":[.84,1.15] if spec.kind=="tree" else [.72,1.30],
        "colorVariation":{"hueDegrees":[-6,6],"brightness":[.79,1.16]},
    }


FIRST={"spruce_01","spruce_02","scots_pine_01","glen_birch_01","bracken_rust",
       "wet_tussock_01","wet_tussock_02","moss_cover_01","stump_01","fallen_log_01"}


if __name__=="__main__":
    mode=sys.argv[1] if len(sys.argv)>1 else "all"
    selected=[s for s in catalogue() if (mode=="first" and s.name in FIRST) or mode in s.places or mode in ("all",s.name) or (mode=="trees" and s.kind in ("tree","sapling"))]
    index=ASSETS/"plants.json"
    tmp=index.with_suffix(".json.new")
    variants={v["name"]:v for v in json.loads(index.read_text())["variants"]} if index.exists() else {}
    for spec in selected:
        variant=build(spec)
        variants[spec.name]=variant
        print(spec.name,variant["triangles"],flush=True)
    tmp.write_text(json.dumps({"version":1,"variants":list(variants.values())},indent=2)+"\n")
    tmp.replace(index)
