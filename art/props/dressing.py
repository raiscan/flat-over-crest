"""Road furniture, buildings and plain 1990s road cars."""
from math import cos, hypot, sin, tau
from random import Random
from mesh import Mesh, rgb, unit, cross, sub
from materials import *
from vehicles import vehicle


def front(m,x,y,z,w,h,mat,col='ffffff',both=False):
    points=[(x-w/2,y-h/2,z),(x-w/2,y+h/2,z),(x+w/2,y+h/2,z),(x+w/2,y-h/2,z)]
    m.patch(points,mat,col,((1,1),(1,0),(0,0),(0,1)))
    if both:
        m.patch([(xx,yy,zz+.001) for xx,yy,zz in points[::-1]],mat,col)


def front_box(m,x,y,z,w,h,d,mat,col, face):
    m.box(x,y,z,w,h,d,mat,col)
    front(m,x,y,z-d*.5-.001,w*.965,h*.925,face)


def arch(end, lod):
    m=Mesh()
    # Unit width. Road placement supplies the span. Feet align with the generator's posts.
    for side in (-1,1):
        x=side*.5
        m.box(x,.075,0,.092,.15,.67,RUBBER,'323336')
        m.surface([(x,.045,0,.030,.207),(x,.28,0,.033,.226),(x,1.07,0,.031,.218),
                   (x,1.65,0,.030,.215),(x,2.46,0,.031,.217),(x,3.33,0,.034,.232),
                   (x,3.90,0,.038,.262)],12 if lod==0 else 8,CANVAS,'293c4a')
        if lod==0:
            for y in (.35,1.12,2.78,3.43):
                m.surface([(x,y,0,.031,.221),(x,y+.015,0,.031,.221)],12,CLOTH,'434b50')
            for z in (-.23,.23):
                m.beam((x,3.48,z),(x,4.34,z),.017,.017,ZINC,'8b8b85',sides=5)
                m.beam((x,3.38,z),(x+side*.067,.19,z+z*.8),.0026,.0026,WOOD,'776f60',sides=4)
            m.box(x+side*.066,.038,0,.017,.076,.69,CONCRETE,'67665b')
        front(m,x,1.45,-.22,.040,.45,FLAG)
    m.box(0,3.95,0,1.06,.73,.52,CANVAS,'30404d')
    m.box(0,4.319,0,1.04,.035,.49,CLOTH,'38434a')
    front(m,0,3.964,-.263,1.035,.666,FINISH if end else START, both=False)
    m.patch([(.517,3.631,.263),(.517,4.297,.263),(-.517,4.297,.263),(-.517,3.631,.263)],FINISH if end else START,'ffffff',((1,1),(1,0),(0,0),(0,1)))
    return m


def board(tile, lod):
    m=Mesh()
    w,h,cy = (1.07,.58,1.00) if tile in (LEFT,RIGHT) else (.79,.68,1.22)
    metal = '777f7c'
    for x in (-w*.34,w*.34):
        m.box(x,cy*.43-.26,0,.041,cy*1.23+.52,.054,ZINC,metal) # long enough for uneven ground
        if lod==0:
            m.box(x,cy+.13,.023,.044,.068,.041,ZINC,'777b78')
            m.box(x,cy-.13,.023,.044,.068,.041,ZINC,'777b78')
    front_box(m,0,cy,-.055,w,h,.032,ZINC,'666965',tile)
    if lod==0:
        for x in (-w*.44,w*.44):
            for y in (cy-h*.37,cy+h*.37):
                m.beam((x,y,-.073),(x,y,-.080),.009,.009,ALLOY,'969a94',sides=6)
    return m


def tape(lod):
    m=Mesh()
    count=18 if lod==0 else 8
    for j in range(count):
        x=j/count-.5
        nxt=(j+1)/count-.5
        # Along-run UV holds independent red/white stripe repeats.
        u,v=j/count*4,(j+1)/count*4
        points=[(x,.89,0),(x,.953,0),(nxt,.953,0),(nxt,.89,0)]
        m.patch(points,TAPE,'ffffff',((u,1),(u,0),(v,0),(v,1)))
        m.patch([(xx,yy,zz+.001) for xx,yy,zz in points[::-1]],TAPE,'ffffff',((v,1),(v,0),(u,0),(u,1)))
    return m


def stake(lod):
    m=Mesh()
    m.box(0,.475,0,.041,.99,.036,WOOD,'927756')
    m.box(0,.925,0,.047,.067,.042,TAPE,'eee9dd')
    if lod==0:
        m.beam((0,.97,0),(0,1.012,0),.026,.004,WOOD,'ac916a',sides=4)
    return m


def flag(lod, hand=False):
    m=Mesh()
    h=1 if hand else 3.05
    span=.38 if hand else .86
    m.beam((0,0,0),(0,h,0),.008 if hand else .023,.006 if hand else .012,ZINC,'979a92',sides=6)
    count=8 if lod==0 else 4
    for j in range(count):
        u,v=j/count,(j+1)/count
        x,b=u*span,v*span
        t=h-.05
        p=[(x,t-.56*span,0),(x,t,0),(b,t,0),(b,t-.56*span,0)]
        m.patch(p,FLAG,'ffffff',((u,1),(u,0),(v,0),(v,1)))
        m.patch([(xx,yy,zz+.001) for xx,yy,zz in p[::-1]],FLAG,'ffffff',((v,1),(v,0),(u,0),(u,1)))
    return m


def stalks(m,rng,at,along,count,*,long=(.05,.15),wide=.0045,spread=.7):
    """Loose straw: each stalk a sliver that stands off the surface. at() gives (point, outward direction)."""
    for _ in range(count):
        p,out=at()
        d=unit(tuple(o+rng.uniform(-spread,spread)+a*rng.uniform(-1,1) for o,a in zip(out,along)))
        size=rng.uniform(*long)
        tip=[p[i]+d[i]*size for i in range(3)]
        tip[1]-=size*rng.uniform(.1,.9) # they hang
        side=unit(cross(d,(rng.uniform(-1,1),rng.uniform(-1,1),rng.uniform(-1,1))))
        w=wide*rng.uniform(.6,1.4)
        a,b=tuple(p[i]-side[i]*w for i in range(3)),tuple(p[i]+side[i]*w for i in range(3))
        col=rng.choice(('d9c08a','c8ac74','e6d3a4','b89c68'))
        m.poly((a,b,tuple(tip)),PLAIN,col,normals=[out]*3) # lit like the straw they grow out of
        m.poly((b,a,tuple(tip)),PLAIN,col,normals=[out]*3)


def straw_skirt(m,rng,hx,hz,count):
    """What has fallen off lies round the foot and hides the line where bale and grass meet."""
    for _ in range(count):
        th=rng.uniform(0,tau)
        r=rng.uniform(.92,1.22)
        x,z=hx*r*max(-1,min(1,1.3*cos(th))),hz*r*max(-1,min(1,1.3*sin(th)))
        a=rng.uniform(0,tau)
        q=rng.uniform(.05,.13)
        y=rng.uniform(.0,.05)
        w=rng.uniform(.004,.008)
        ps=[(x-cos(a)*q-sin(a)*w,y,z-sin(a)*q+cos(a)*w),(x+cos(a)*q,y+rng.uniform(-.02,.05),z+sin(a)*q),(x-cos(a)*q+sin(a)*w,y,z-sin(a)*q-cos(a)*w)]
        for f in (ps,ps[::-1]):
            m.poly(f,PLAIN,rng.choice(('cdb47e','bda26c','ddc896')),normals=[(0,1,0)]*3)


def round_bale(lod):
    m=Mesh()
    rng=Random(128)
    n=[30,16,9][lod]
    rows=[(-.585,.90),(-.55,.985),(-.30,1.012),(.02,.992),(.33,1.015),(.555,.98),(.59,.89)]
    if lod:
        rows=[(-.585,.93),(-.52,1.),(.52,1.),(.59,.92)]
    if lod==2:
        rows=[(-.585,1.),(.59,1.)]
    lumps=[rng.uniform(-.022,.022) for _ in range(n)]
    cy,R=.515,.575
    def point(th,x,f,push=0.):
        k=int(round(th/tau*n))%n
        r=R*(f+lumps[k]*(1 if lod<2 else 0))+push
        y,z=cy+r*sin(th),r*cos(th)
        floor=-.045 # it rests on a flat it has pressed for itself, and swells a little beside it
        if y<floor+.10:
            z*=1.0+.10*(floor+.10-y)/.2
            y=max(floor,y)
        return (x,y,z)
    points,uvs,colors=[],[],[]
    for x,f in rows:
        for k in range(n+1):
            th=tau*k/n
            q=point(th,x+rng.uniform(-.008,.008)*(lod==0),f)
            points.append(q)
            uvs.append((k/n*5,(x+.59)/1.18*1.7))
            v=.58+.42*min(1,max(0,q[1]/.42)) # little sky reaches the underside
            v*=rng.uniform(.93,1.03) if lod==0 else .98
            colors.append((v,v*.985,v*.95))
    faces,normals=[],[]
    for r in range(len(rows)):
        for k in range(n+1):
            here=r*(n+1)+k
            low,high=max(r-1,0)*(n+1)+k,min(r+1,len(rows)-1)*(n+1)+k
            left,right=r*(n+1)+(k-1)%n,r*(n+1)+(k+1)%n
            normals.append(unit(cross(sub(points[right],points[left]),sub(points[high],points[low]))))
            if r<len(rows)-1 and k<n:
                a,b,c,e=here,here+1,here+n+1,here+n+2
                faces.extend(((a,c,b),(b,c,e)))
    if normals[n//4][1]<0: # outwards is towards the sky at the top, whatever way round the ring was walked
        normals=[tuple(-q for q in v) for v in normals]
    a,b,c=faces[2*(n//4)]
    if cross(sub(points[b],points[a]),sub(points[c],points[a]))[1]<0:
        faces=[(a,c,b) for a,b,c in faces]
    m.poly(points,STRAW,colors,uv=uvs,normals=normals,faces=faces)
    for end,(x,f) in ((-1,rows[0]),(1,rows[-1])):
        rings=[1,.62,.25] if lod==0 else [1]
        grid,uv,nor,col,fs=[],[],[],[],[]
        for j,q in enumerate(rings):
            for k in range(n):
                th=tau*k/n
                base=point(th,x,f)
                y,z=cy+(base[1]-cy)*q,base[2]*q
                deep=end*((1-q)*.030+(rng.uniform(-.010,.010) if lod==0 and j else 0)) # the middle stands a little proud, wound tighter
                grid.append((x+deep,y,z))
                uv.append((.5+(z/R)*.49*end,.5-((y-cy)/R)*.49))
                nor.append(unit((end,.28*q*sin(th),.28*q*cos(th))))
                v=(.66+.34*min(1,max(0,y/.42)))*(1 if j else .93)
                col.append((v,v*.985,v*.95))
        for j in range(len(rings)-1):
            for k in range(n):
                a,b,c,e=j*n+k,j*n+(k+1)%n,(j+1)*n+k,(j+1)*n+(k+1)%n
                fs.extend(((a,b,c),(b,e,c)))
        last=(len(rings)-1)*n
        fs.extend((last,last+k,last+k+1) for k in range(1,n-1))
        g=grid
        a,b,c=fs[0]
        if cross(sub(g[b],g[a]),sub(g[c],g[a]))[0]*end<0:
            fs=[(a,c,b) for a,b,c in fs]
        m.poly(grid,STRAW_END,col,uv=uv,normals=nor,faces=fs)
    if lod==0:
        for x in (-.47,-.33,-.17,-.02,.13,.30,.46): # sisal, wound round it a little crooked
            lean=rng.uniform(-.03,.03)
            f=1.004
            for k in range(20):
                a,b=tau*k/20,tau*(k+1)/20
                if sin((a+b)/2)<-.80:
                    continue
                p=[point(t,x+w+lean*sin(t*1.0),f,.006) for t,w in ((a,-.0035),(a,.0035),(b,.0035),(b,-.0035))]
                g=unit(cross(sub(p[1],p[0]),sub(p[2],p[0])))
                if g[1]*sin((a+b)/2)+g[2]*cos((a+b)/2)<0:
                    p=p[::-1]
                m.poly(p,CLOTH,'8d7448')
        def rim():
            end=rng.choice((-1,1))
            th=rng.uniform(-.55,3.7)
            q=point(th,end*.572,rng.uniform(.90,.975))
            return q,(end*.9,sin(th)*.65,cos(th)*.65)
        stalks(m,rng,rim,(0,0,0),190,long=(.03,.11),wide=.0038,spread=.8)
        def skin():
            th=rng.uniform(-.2,3.34)
            return point(th,rng.uniform(-.55,.55),.99),(0,sin(th)*.45,cos(th)*.45)
        stalks(m,rng,skin,(1.2,0,0),70,long=(.04,.10),wide=.0035)
        straw_skirt(m,rng,.60,.42,60)
    elif lod==1:
        def rim():
            end=rng.choice((-1,1))
            th=rng.uniform(-.3,3.4)
            return point(th,end*.57,.95),(end*.9,sin(th)*.7,cos(th)*.7)
        stalks(m,rng,rim,(0,0,0),40,long=(.07,.17),wide=.011,spread=.5)
    return m


def square_bale(m,rng,x,y,z,yaw,lod,tone=1.,size=(1.02,.36,.47)):
    """One small bale, tied twice: straw swells between the strings."""
    l,h,w=size
    c,s=cos(yaw),sin(yaw)
    def place(a,b,d):
        return (x+a*c+d*s,y+b,z-a*s+d*c)
    ties=(-.19*l,.21*l)
    along=[-.5,-.47,-.34,-.19,-.02,.21,.36,.475,.5] if lod==0 else [-.5,-.19,0,.21,.5] if lod==1 else [-.5,.5]
    sec=[(-.5,-.42),(-.5,.38),(-.43,.5),(.02,.515),(.43,.5),(.5,.40),(.5,-.42),(.42,-.5),(-.42,-.5)] if lod<2 else [(-.5,-.5),(-.5,.5),(.5,.5),(.5,-.5)]
    n=len(sec)
    points,uvs,cols=[],[],[]
    walk=[0.]
    for j in range(n):
        u,v=sec[j],sec[(j+1)%n]
        walk.append(walk[-1]+((u[0]-v[0])**2*w*w+(u[1]-v[1])**2*h*h)**.5)
    for i,a in enumerate(along):
        near=min(abs(a*l-t) for t in ties)
        f=1.03-.06*max(0,1-near/.07) if lod<2 else 1
        if abs(a)>.49 and lod==0:
            f=.95
        for j in range(n+1):
            d,b=sec[j%n]
            jit=(lambda: rng.uniform(-.011,.011)) if lod==0 and j<n else (lambda: 0)
            q=place(a*l+jit(),h/2+b*h*f+jit(),d*w*f+jit()) if j<n else points[i*(n+1)]
            points.append(q)
            uvs.append((walk[j]/.60,a*l/.60)) # stalks lie across the bale, in flakes
            v=tone*(.80+.20*(b+.5))*(rng.uniform(.93,1.04) if lod==0 else 1)
            cols.append((v,v*.985,v*.95))
    faces,normals=[],[]
    for i in range(len(along)):
        for j in range(n+1):
            here=i*(n+1)+j
            d,b=sec[j%n]
            nd,nb=d*2/ max(abs(d*2),abs(b*2)),b*2/max(abs(d*2),abs(b*2))
            normals.append(unit((nd*abs(nd)*s,nb*abs(nb),nd*abs(nd)*c)))
            if i<len(along)-1 and j<n:
                a,b2,e,f=here,here+1,here+n+1,here+n+2
                faces.extend(((a,e,b2),(b2,e,f)))
    a,b,c2=faces[2*3]
    g=cross(sub(points[b],points[a]),sub(points[c2],points[a]))
    if sum(g[i]*normals[a][i] for i in range(3))<0:
        faces=[(a,c3,b) for a,b,c3 in faces]
    m.poly(points,STRAW,cols,uv=uvs,normals=normals,faces=faces)
    for e in (-1,1):
        at=0 if e<0 else (len(along)-1)*(n+1)
        ring=points[at:at+n]
        g=cross(sub(ring[1],ring[0]),sub(ring[3],ring[0]))
        want=(e*c,0,-e*s)
        flip=sum(g[i]*want[i] for i in range(3))<0
        uv=[(.5+sec[j][0]*w/.60,.5-sec[j][1]*h/.60) for j in range(n)]
        v=tone*.90
        m.poly(ring[::-1] if flip else ring,STRAW,(v,v*.98,v*.94),uv=uv[::-1] if flip else uv)
    if lod==0:
        for t in ties:
            for j in range(n):
                (d0,b0),(d1,b1)=sec[j],sec[(j+1)%n]
                if b0<-.45 and b1<-.45:
                    continue
                ps=[place(t+q,h/2+b*h*.985+(.004 if b>0 else 0),d*w*.99) for d,b,q in ((d0,b0,-.0035),(d0,b0,.0035),(d1,b1,.0035),(d1,b1,-.0035))]
                m.poly(ps,CLOTH,'5f7d96')
                m.poly(ps[::-1],CLOTH,'5f7d96')
        def edge():
            a=rng.choice((-1,1))
            if rng.random()<.62:
                d,b=rng.uniform(-.5,.5),rng.uniform(-.4,.5)
                return place(a*l*.495,h/2+b*h,d*w),(a*c,.15,-a*s)
            d=rng.choice((-1,1))
            return place(rng.uniform(-.5,.5)*l,h/2+rng.uniform(.1,.5)*h,d*w*.5),(d*s,.35,d*c)
        stalks(m,rng,edge,(0,0,0),52,long=(.035,.10),spread=.6)
    return m


def bale(kind,lod):
    if kind==0:
        return round_bale(lod)
    m=Mesh()
    rng=Random(77)
    square_bale(m,rng,-.02,-.05,-.245,.03,lod,.84)
    square_bale(m,rng,.05,-.05,.250,-.04,lod,.86)
    square_bale(m,rng,-.265,.305,.02,1.5708+.06,lod,1.)
    square_bale(m,rng,.25,.305,-.03,1.5708-.10,lod,.97)
    if lod==0:
        straw_skirt(m,rng,.60,.56,70)
    return m


def timber(lod):
    m=Mesh()
    rng=Random(496)
    for row, count in enumerate((6,5,5,4,2)):
        for i in range(count):
            x=(i-(count-1)/2)*.405+rng.uniform(-.045,.055)
            y=.145+row*.343+rng.uniform(-.03,.03)
            r=rng.uniform(.182,.235)
            z=rng.uniform(-.026,.027)
            half=rng.uniform(.47,.51)
            # Unit length along Z. Uneven cut faces keep the pile legible at a glance.
            m.beam((x,y,z-half),(x+rng.uniform(-.07,.07),y+rng.uniform(-.027,.037),z+half),
                   r,r*rng.uniform(.83,.98),BARK,rng.choice(('d8d0c4','f0e8dc','c9bfb2','e6d9c8')),
                   sides=[15,10,6][lod],cap=END,ripples=.065,rng=rng,repeat=5)
            if lod==0 and rng.random()<.4:
                sx=x+rng.uniform(-.1,.1)
                m.beam((sx,y+r*.7,z-half*.37),(sx+.06,y+r*1.23,z-half*.25),.055,.019,BARK,'846f58',sides=6,cap=END)
    return m


def fence_post(lod):
    m=Mesh()
    m.box(0,.47,0,.116,1.16,.112,WOOD,'8e8b70')
    if lod==0:
        m.beam((0,1.047,0),(.011,1.095,0),.08,.027,WOOD,'a69a7a',sides=4)
    return m


def fence(lod):
    m=Mesh()
    for y in (.39,.76):
        m.box(0,y,0,1.015,.09,.044,WOOD,'9d9681')
    if lod==0:
        m.beam((-.5,.16,0),(.5,.16,0),.006,.006,ZINC,'6e706c',sides=4)
    return m


def gate(lod):
    m=Mesh()
    for x in (-1.69,1.69):
        m.box(x,.56,0,.16,1.35,.17,WOOD,'827962')
        m.box(x,.59,-.09,.18,.035,.035,ZINC,'6c706b')
    for y in (.23,.44,.66,.88,1.12):
        m.box(0,y,-.038,3.24,.066,.085,WOOD,'a59777')
    m.beam((-1.51,.23,-.10),(1.51,1.1,-.10),.038,.038,WOOD,'8c846d',sides=4)
    return m


def steel_post(lod):
    """Rolled steel, galvanised and gone dull: web and two flanges, a spacer in front that carries the rail (the rail is at -z)."""
    m=Mesh()
    zinc='a9aca9'
    for z,d in ((.062,.008),(.142,.008)):
        m.masonry(0,.24,z,.086,.80,d,ZINC,zinc,tile=.55)
    m.masonry(0,.24,.102,.008,.80,.080,ZINC,'8a8d8a',tile=.55)
    m.masonry(0,.455,.024,.120,.22,.070,ZINC,'9a9d9a',tile=.55)
    if lod==0:
        m.masonry(0,.655,.102,.100,.012,.104,ZINC,'b4b6b2',tile=.55)
        m.box(0,.700,.102,.070,.085,.014,PLAIN,'34363a') # reflector on its little plate
        m.box(0,.712,.092,.052,.046,.008,REFLECTOR,'f0b45e')
    return m


def barrier(lod):
    """Two waves of sheet steel, rolled round, lapped at the post and bolted. The road is at -z."""
    from math import pi
    m=Mesh()
    n=[16,8][lod]
    def wave(t): # t from the lower edge to the upper one
        y=.300+.312*t
        z=-.012-.078*(.5-.5*cos(t*2*tau))**.8
        return y,z
    for front in (1,-1):
        pts,nor,uv,col,faces=[],[],[],[],[]
        ts=[k/n for k in range(n+1)]
        for x in (-.505,.505):
            for t in ts:
                y,z=wave(t)
                (y0,z0),(y1,z1)=wave(max(0,t-.02)),wave(min(1,t+.02))
                g=unit((0,z1-z0,-(y1-y0)))
                pts.append((x,y,z+(0 if front>0 else .004)))
                nor.append(tuple(front*q for q in g))
                uv.append((x*2.1,t*.55))
                hollow=.70+.30*min(1,(-.012-z)/.06) # rain has left its dirt where the sheet turns in
                v=.74*hollow
                col.append((v,v*1.005,v*.99))
        w=n+1
        for k in range(n):
            for f in ((k,w+k,k+1),(k+1,w+k,w+k+1)):
                g=cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]]))
                faces.append(f if sum(g[q]*(nor[f[0]][q]+nor[f[2]][q]) for q in range(3))>0 else (f[0],f[2],f[1]))
        m.poly(pts,ZINC,col,uv=uv,normals=nor,faces=faces)
    for t in (0,1):
        y,z=wave(t)
        m.box(0,y,z+.004,1.01,.012,.016,ZINC,'8f928f')
    if lod==0:
        for x in (-.475,.475): # where one length lies over the next
            for t in (.13,.37,.63,.87):
                y,z=wave(t)
                m.beam((x,y,z-.001),(x,y,z-.013),.0075,.011,ZINC,'8b8e8a',sides=6)
        ps=[(-.4562+q,)+tuple(wave(t)) for t in [k/8 for k in range(9)] for q in (0,.004)]
        for k in range(8):
            a,b,c,d=ps[2*k],ps[2*k+1],ps[2*k+3],ps[2*k+2]
            m.poly([(x,y,z-.006) for x,y,z in (a,d,c,b)],PLAIN,'5a5c5b',normals=[(0,0,-1)]*4)
    return m


COURSES=(-.16,.05,.235,.375,.545,.69) # bed joints of the parapet; the lowest course stands in the ground
STEP=(.055,-.035,.075,-.05,.03) # how far each course reaches into the next piece, metres: no straight joint every two metres


def stone_course(rng):
    """Stones of one face of a two-metre piece: (course from, to, left, right) in metres, x from -1 to 1. Some reach through two courses."""
    out,taken=[],[]
    for c in range(len(COURSES)-1):
        x,end=-1+STEP[c],1+STEP[c]
        holes=sorted(q[1:] for q in taken if q[0]==c)
        while x<end-.02:
            here=next((h for h in holes if h[0]-.001<=x<h[1]),None)
            if here:
                x=here[1]
                continue
            limit=min([h[0] for h in holes if h[0]>x]+[end])
            w=rng.uniform(.17,.52) if c else rng.uniform(.3,.6)
            if limit-x-w<.15:
                w=limit-x if limit-x<.62 else (limit-x)*rng.uniform(.42,.58)
            tall=c+1<len(COURSES)-1 and w<.36 and rng.random()<.20 and x>-.80 and x+w<.80 and not any(h[0]<x+w and h[1]>x for h in (q[1:] for q in taken if q[0]==c+1))
            if tall:
                taken.append((c+1,x,x+w))
            out.append((c,c+(2 if tall else 1),x,x+w))
            x+=w
    return out


STONES=('c9c5bb','b3b0a8','d6cfbf','a5a49f','c2b8a4','bcbcb8','99968e','cdc3b1')


def parapet(lod):
    """Mortared masonry, stone by stone. One piece is two metres long in the game and one unit here."""
    m=Mesh()
    rng=Random(51)
    half=.215
    mortar=half-.020
    # what lies behind the stones: mortar in the shade of the joints
    m.box(0,.27,0,1.0,.86,mortar*2,CONCRETE,'857f73')
    for turned in (1,-1): # the far side is another face, turned about: a piece can stand either way round
        for low,high,left,right in stone_course(rng):
            y0,y1=COURSES[low],COURSES[high]
            joint=rng.uniform(.002,.008)
            x0,x1,y0,y1=left+joint,right-joint,y0+joint,y1-joint
            out=half+rng.uniform(-.012,.020)
            col=rgb(rng.choice(STONES))
            f=rng.uniform(.84,1.06)
            u,v=rng.random(),rng.random()
            def corner(x,y,inset):
                sx,sy=(1 if x==x1 else -1),(1 if y==y1 else -1)
                return x-sx*inset,y-sy*inset
            wob=[(rng.uniform(-.022,.022),rng.uniform(-.018,.018)) for _ in range(4)] if lod==0 else [(0,0)]*4
            quad=[(x0,y0),(x0,y1),(x1,y1),(x1,y0)]
            def put(points,shade,normals):
                p=[(turned*x/2,y,-turned*z) for x,y,z in points]
                n=[unit((turned*a,b,-turned*c)) for a,b,c in normals]
                m.poly(p,STONE_FACE,[tuple(q*f*s for q in col) for s in shade],uv=[(u+x*1.05,v-y*1.05) for x,y,_ in points],normals=n)
            if lod:
                put([(x,y,out) for x,y in quad],(.86,.94,.94,.86),[(0,0,1)]*4)
                continue
            bevel=rng.uniform(.016,.028)
            inner=[]
            for (x,y),(wx,wy) in zip(quad,wob):
                a,b=corner(x,y,bevel)
                inner.append((a+wx*.7,b+wy*.7,out+rng.uniform(-.009,.009)))
            outer=[(x+wx*.4,y+wy*.4,mortar-.004) for (x,y),(wx,wy) in zip(quad,wob)]
            mid=(sum(q[0] for q in inner)/4+rng.uniform(-.03,.03),sum(q[1] for q in inner)/4+rng.uniform(-.02,.02),out+rng.uniform(.004,.022))
            tilt=lambda q,k: (((1 if q[0]>mid[0] else -1)*k),((1 if q[1]>mid[1] else -1)*k),1)
            for k in range(4):
                a,b=inner[k],inner[(k+1)%4]
                put([a,b,mid],(.95,.95,1.0),[tilt(a,.30),tilt(b,.30),(0,0,1)])
                c,d=outer[k],outer[(k+1)%4]
                put([c,d,b,a],(.50,.50,.95,.95),[tilt(c,1.5),tilt(d,1.5),tilt(b,.45),tilt(a,.45)])
    # cap stones, laid across, none like its neighbour
    x=-1.
    widths=[.47,.33,.52,.27,.41]
    for w in widths:
        x0,x1=x+.007,x+w-.007
        x+=w
        low,top=.688,.688+rng.uniform(.095,.150)
        d0,d1=.250+rng.uniform(-.020,.018),.250+rng.uniform(-.020,.018)
        col=rgb(rng.choice(STONES))
        f=rng.uniform(.86,1.10)
        u,v=rng.random(),rng.random()
        r=.022 if lod==0 else 0
        slope=rng.uniform(-.012,.012)
        rings=[(0,low),(0,top-r),(r,top)] if lod==0 else [(0,low),(0,top)]
        loop=[]
        for inset,y in rings:
            loop.append([((a),y+(slope*(1 if a>x0+w/2 else -1) if y>low else 0),z) for a,z in ((x0+inset,-d0+inset),(x1-inset,-d0+inset),(x1-inset,d1-inset),(x0+inset,d1-inset))])
        def cap(points,shade,normals,flat=False):
            uv=[(u+(z if abs(normals[0][0])>.5 else a)*1.05,v+(z if flat else -y)*1.05) for a,y,z in points]
            g=cross(sub(points[1],points[0]),sub(points[2],points[0]))
            if sum(g[i]*normals[0][i] for i in range(3))<0:
                points,shade,normals,uv=points[::-1],shade[::-1],normals[::-1],uv[::-1]
            m.poly([(a/2,y,z) for a,y,z in points],STONE_FACE,[tuple(q*f*s for q in col) for s in shade],uv=uv,normals=[unit((a*.5,b,c)) for a,b,c in normals])
        sides=((0,0,-1),(1,0,0),(0,0,1),(-1,0,0))
        for lower,upper in zip(loop,loop[1:]):
            for k,n in enumerate(sides):
                up=.9 if upper is loop[-1] and lod==0 else .1
                if n[0] and abs((x1 if n[0]>0 else x0))<.98 and lod:
                    continue
                e=(k+1)%4
                cap([lower[k],lower[e],upper[e],upper[k]],(.62,.62,.95,.95) if lower is loop[0] else (.95,.95,1,1),[(n[0],.05,n[2])]*2+[(n[0],up,n[2])]*2)
        cap(loop[-1],(1,1,1,1),[(0,1,0)]*4,True)
        if lod==0: # it lies over the face a little: a shadow line under it
            for z,n in ((-1,-1),(1,1)):
                q=d0 if z<0 else d1
                ps=[(x0,low,z*q),(x1,low,z*q),(x1,low,z*mortar),(x0,low,z*mortar)]
                cap(ps,(.4,.4,.3,.3),[(0,-1,0)]*4,True)
    return m


def block(m,rng,x,y,z,w,h,d,lod,*,bevel=.018):
    """One dressed stone, its edges knocked off."""
    col=rgb(rng.choice(STONES))
    f=rng.uniform(.86,1.06)
    u,v=rng.random(),rng.random()
    half=(w/2,h/2,d/2)
    r=bevel if lod==0 else 0
    faces=[]
    for axis in range(3):
        for s in (-1,1):
            if axis==1 and s<0:
                continue
            i,j=(axis+1)%3,(axis+2)%3
            def at(a,b,deep):
                q=[0,0,0]
                q[axis]=s*(half[axis]-deep)
                q[i],q[j]=a,b
                return (x+q[0],y+q[1],z+q[2])
            n=[0,0,0]
            n[axis]=s
            ring=[(-1,-1),(1,-1),(1,1),(-1,1)]
            inner=[at(a*(half[i]-r),b*(half[j]-r),0) for a,b in ring]
            sets=[(inner,[tuple(n)]*4,(.96,)*4)]
            if lod==0: # each face brings half of its rounded edges
                outer=[at(a*(half[i]-r*.3),b*(half[j]-r*.3),r*.3) for a,b in ring]
                for k in range(4):
                    e=(k+1)%4
                    tip=lambda q,c: tuple(unit([n[g]+c*((q[0] if g==i else q[1] if g==j else 0)) for g in range(3)]))
                    sets.append(([outer[k],outer[e],inner[e],inner[k]],[tip(ring[k],.8),tip(ring[e],.8),tip(ring[e],.25),tip(ring[k],.25)],(.72,.72,.96,.96)))
            for ps,ns,shade in sets:
                g=cross(sub(ps[1],ps[0]),sub(ps[2],ps[0]))
                order=range(4) if sum(g[q]*n[q] for q in range(3))>0 else range(3,-1,-1)
                ps,ns,shade=[ps[q] for q in order],[ns[q] for q in order],[shade[q] for q in order]
                m.poly(ps,STONE_FACE,[tuple(c*f*q for c in col) for q in shade],uv=[(u+(q[2] if axis==0 else q[0])*1.05,v-(q[2] if axis==1 else q[1])*1.05) for q in ps],normals=ns)


def bridge(lod):
    m=Mesh()
    rng=Random(83)
    m.box(0,-.30,0,6.6,.50,8.0,CONCRETE,'868478')
    piece=parapet(lod).groups[0]
    for side in (-1,1):
        x=side*3.31
        for k in range(4): # four pieces of the parapet, every other one turned about
            z,turn=(k-1.5)*1.86,1 if (k+(side>0))%2 else -1
            p,n,t,c,ix=piece
            count=len(p)//3
            m.poly([(x-turn*p[q*3+2],p[q*3+1],z+turn*p[q*3]*1.86) for q in range(count)],STONE_FACE,'ffffff',uv=[(t[q*2]+k*.37+side*.21,t[q*2+1]) for q in range(count)],
                   normals=[(-turn*n[q*3+2],n[q*3+1],turn*n[q*3]) for q in range(count)],faces=[tuple(ix[q:q+3]) for q in range(0,len(ix),3)])
            stored=m.groups[0][3]
            stored[-count*4:]=c
        # a pillar at each end, a little higher than the wall
        for end in (-1,1):
            z=end*3.93
            y=-1.30
            row=0
            while y<.80:
                h=min(rng.uniform(.19,.27),.86-y)
                cut=rng.uniform(-.09,.09)
                along=row%2
                for a,b in ((-.30,cut),(cut,.30)):
                    mid,wide=(a+b)/2,b-a-.008
                    jut=rng.uniform(-.010,.014)
                    block(m,rng,side*3.385+(0 if along else mid),y+h/2,z+(mid if along else 0),(.60+jut) if along else wide,h-.008,wide if along else .60+jut,lod if y>-.45 else 1)
                y+=h
                row+=1
            m.box(side*3.385,-.25,z,.55,2.08,.55,CONCRETE,'857f73')
            block(m,rng,side*3.385,.925,z,.72,.125,.72,lod,bevel=.028)
    return m


def snowpole(lod):
    m=Mesh()
    m.beam((0,0,0),(0,1.87,0),.023,.019,PAINT,'a44c37',sides=8 if lod==0 else 4)
    for y in (.69,1.27,1.70):
        m.beam((0,y-.071,0),(0,y+.071,0),.024,.024,REFLECTOR,'e8d1a5',sides=8 if lod==0 else 4)
    return m


def tent(lod):
    m=Mesh()
    blue,slate,ink,cream,red='49617a','34495d','26394a','ece6ce','b24432'
    steel='b7b6aa'

    # The centre bay carries the service sign. Two batten seams run down
    # each pitch. The overhangs close the triangular ends of the flysheet.
    for e in (-1,1):
        def slope(x,t):
            return (x,2.16+.75*t,e*1.55*(1-t))
        spans=[-1,-.60,.60,1] if lod else [-1,-.69,-.665,-.637,-.39,.39,.637,.665,.69,1]
        colours=[blue,slate,blue] if lod else [blue,cream,red,blue,slate,blue,red,cream,blue]
        for a,b,col in zip(spans,spans[1:],colours):
            ps=[slope(a*2.43,0),slope(a*1.44,1),slope(b*1.44,1),slope(b*2.43,0)]
            if e>0: ps.reverse()
            m.poly(ps,CANVAS,col,uv=[(p[0]*.8,p[2]*.8) for p in ps])
            if not lod: m.patch(ps[::-1],CANVAS,ink)
        ps=[(e*2.43,2.16,-1.55),(e*1.44,2.91,0),(e*2.43,2.16,1.55)]
        if e<0: ps.reverse()
        m.patch(ps,CANVAS,blue)
        if not lod: m.patch(ps[::-1],CANVAS,ink)
        # The badge follows the pitch and reads from outside on either side.
        m.patch([(x*e,y+.004,z+e*.008) for x,y,z in
                 [slope(.64,.14),slope(.64,.65),slope(-.64,.65),slope(-.64,.14)]],SERVICE,
                'ffffff',((1,1),(1,0),(0,0),(0,1)))
        m.box(0,2.05,e*1.55,4.79,.27,.025,CANVAS,slate)
        if not lod:
            m.box(0,1.953,e*1.55,4.79,.025,.033,CLOTH,cream)
            for x in (-2.22,2.22):
                m.box(x,2.05,e*1.55,.24,.272,.035,CANVAS,red)
            m.beam((e*2.31,2.09,-1.47),(e*2.31,2.09,1.47),.022,.022,ZINC,steel,sides=5,closed=False)
            for side in (-1,1):
                m.beam((e*2.31,2.09,side*1.47),(e*1.44,2.86,0),.023,.023,ZINC,steel,sides=5,closed=False)

        # A gathered windbreak with a doubled lower hem and ties at the posts.
        n=1 if lod else 12
        def edge(i,h):
            z=(i/n-.5)*2.98
            fold=.044*(i%2)+.016*sin(i*2.4) if i and i<n else 0
            drop=1.72+.065*sin(i*1.8) if fold else 1.72
            return (e*(2.39-fold*h),2.16-h*drop,z)
        bands=[(1,0,blue)] if lod else [(1,.93,ink),(.93,.90,red),(.90,0,'627782')]
        for k in range(n):
            for a,b,col in bands:
                ps=[edge(k,a),edge(k,b),edge(k+1,b),edge(k+1,a)]
                if e<0: ps.reverse()
                m.poly(ps,CANVAS,col,uv=[(p[2]*.52,p[1]*.52) for p in ps])
                m.patch(ps[::-1],CANVAS,slate)
        for s in (-1,1):
            x,z=e*2.31,s*1.47
            m.box(x,1.04,z,.048,2.13,.051,ZINC,'938d82')
            if not lod:
                m.box(x,.024,z,.16,.05,.11,RUBBER,'565552')
                for y in (.58,1.75):
                    m.box(e*2.35,y,z,.13,.072,.11,CANVAS,cream)
                m.beam((x,1.61,z),(x*.78,2.075,z),.018,.018,ZINC,steel,sides=4,closed=False)
                m.beam((x,2.09,z),(0,2.09,z),.023,.023,ZINC,steel,sides=5,closed=False)
    if lod: return m

    # Workbench, two tool chests and a pair of wheels ready to go on.
    m.box(-.37,.87,.6,2.13,.086,.69,WOOD,'aa906c')
    for x in (-1.25,.5):
        for z in (.36,.85):
            m.box(x,.43,z,.04,.88,.04,ZINC,steel)
        m.box(x,.32,.605,.045,.044,.53,ZINC,steel)
    for x,y,z in ((.26,.92,.61),(-1.86,.04,-.36)):
        m.box(x,y+.16,z,.65,.32,.37,PAINT,'a73626')
        m.box(x,y+.305,z,.67,.064,.395,RUBBER,'27292e')
        m.box(x,y+.36,z,.24,.046,.06,ZINC,steel)
        for h in (.105,.225):
            m.box(x,y+h,z-.19,.57,.022,.027,ZINC,steel)
    m.box(-.81,.953,.60,.78,.08,.33,PAINT,ink)
    for i in range(5):
        m.box(-1.10+i*.145,1.005,.6,.04,.026,.16+i*.026,ZINC,steel)
    for y in (.05,.29):
        x,z=1.57,-.24
        m.beam((x,y,z),(x,y+.226,z),.36,.36,RUBBER,'363638',sides=16,cap=RUBBER)
        m.beam((x,y+.22,z),(x,y+.239,z),.26,.255,ALLOY,'a3a6a4',sides=16)
    m.beam((1.57,.529,-.24),(1.57,.536,-.24),.13,.13,RUBBER,'32373c',sides=10)
    return m


def shade(col,f):
    return tuple(c*f for c in rgb(col))


class HouseFace:
    """One elevation. u runs along the wall, out is positive towards the street."""
    def __init__(self,m,nx,nz,distance=0,anchor=(0,0,0)):
        self.m,self.nx,self.nz=m,nx,nz
        self.x,self.z=anchor[0]+nx*distance,anchor[2]+nz*distance

    def at(self,u,y,out=0):
        return self.x+self.nx*out-self.nz*u,y,self.z+self.nz*out+self.nx*u

    def hinged(self,u,out,angle):
        a,b=cos(angle),sin(angle)
        return HouseFace(self.m,self.nx*a+self.nz*b,self.nz*a-self.nx*b,anchor=self.at(u,0,out))

    def panel(self,points,mat,col,uv=None):
        ps=[self.at(*p) for p in points]
        if uv is None:
            uv=[(u/1.4,-y/1.4) for u,y,*_ in points]
        self.m.poly(ps,mat,col,uv=uv)

    def strip(self,a,b,mat,col,light=(1,1)):
        """Join two contours. The grain follows each piece round the opening."""
        for i in range(len(a)-1):
            p,q=a[i],a[i+1]
            length=hypot(*sub(p,q))/1.4
            width=hypot(*sub(p,b[i]))/1.4
            self.panel([p,q,b[i+1],b[i]],mat,[shade(col,f) for f in (light[0],light[0],light[1],light[1])],
                       [(0,0),(length,0),(length,width),(0,width)])

    def board(self,u,y,out,w,h,mat,col,depth=0,*,free=False):
        """Planks stand against something unless they are free, like the porch rail."""
        a,b=u-w/2,u+w/2
        l,t=y-h/2,y+h/2
        ps=[(a,l,out),(a,t,out),(b,t,out),(b,l,out)]
        uv=[((-q,p) if h>w and mat in (WOOD,WOOD_RED) else (p,-q)) for p,q,_ in ps]
        if mat==END: uv=[(0,1),(0,0),(1,0),(1,1)]
        if depth or free:
            back=[(p,q,out-depth) for p,q,_ in ps]
            if depth: self.strip(back+back[:1],ps+ps[:1],WOOD if mat==END else mat,col,(.66,.94))
            if free: self.panel(back[::-1],mat,shade(col,.76),uv[::-1])
        self.panel(ps,mat,col,uv)

    def louvre(self,u,y,out,w,h,col):
        """Slats tip down to shed rain. The lower edge catches the light."""
        a,b=u-w/2,u+w/2
        v=out+h*.5
        points=[(a,y-h/2,v),(a,y+h/2,out),(b,y+h/2,out),(b,y-h/2,v)]
        self.panel(points,WOOD,[shade(col,f) for f in (1.16,.82,.82,1.16)])

    def brace(self,a,l,b,t,out,w,col,depth=0):
        """A diagonal plank between two rails. Run the grain along its length."""
        length=hypot(b-a,t-l)
        dx,dy=(t-l)*w/(2*length),(b-a)*w/(2*length)
        ps=[(a-dx,l+dy,out),(b-dx,t+dy,out),(b+dx,t-dy,out),(a+dx,l-dy,out)]
        if depth:
            for edge in (ps[:2],ps[2:]):
                self.strip([(u,y,out-depth) for u,y,_ in edge],edge,WOOD,col,(.65,.86))
        self.panel(ps,WOOD,col,[(0,0),(length,0),(length,w),(0,w)])

    def beam(self,a,b,r,mat,col,sides=5):
        self.m.beam(self.at(*a),self.at(*b),r,r,mat,col,sides=sides,closed=False)


def house(place,barn,lod):
    """Long walls face the roads, including the joker behind the red barn on Moose Loop."""
    m=Mesh()
    near,far=lod==0,lod==2
    x,z,e,h=(4,3.25,2.8,4.95) if barn else (3.225,2.425,2.62,4.47)
    wall,tone,roof,slates,trim,paint={
        'glen': (STONE,'b7b2a3',SLATE,'666c76','ded4b9','455e62' if barn else '29604f'),
        'jarvi':(WOOD_RED,'bc5141',SLATE,'595958','f4ecd6','743637' if barn else 'd19945'),
        'fjell':(WOOD,'a8805f',SNOW,'e6ebee','dec39b','456573' if barn else 'ad4234'),
        'col':  (STONE,'c2b497',SLATE,'6e6b74','a57750','813f31' if barn else '405f52'),
        'terra':(PLASTER,'dbaf79' if barn else 'ebd4ac',TILE,'b46847','f5e2c0','458080' if barn else '657947'),
    }[place]
    glen,jarvi,fjell,col,terra=(place==name for name in ('glen','jarvi','fjell','col','terra'))
    iron='413c37'
    over=.59 if col else .31
    if col: e+=.14
    slope=(h-e)/z
    # The downhill corner of the high pass barn needs another half metre of stone.
    foot,base=.20,-1.90 if col else -1.36
    m.masonry(0,(foot+base)/2,0,2*x+.08,foot-base,2*z+.08,STONE,'938a7a',tile=1.9)

    # One grid for window heads and sills, so the logs in Fjell end on whole courses.
    course=(e-foot)/11

    def cladding(f,r,gable,holes):
        # Cut actual holes at close range. Keep the scale and phase of the courses
        # through every cut and round onto the gables. Darken damp feet and sheltered heads.
        def intervals(lo,hi,gaps):
            for a,b in sorted(gaps):
                if a>lo: yield lo,a
                lo=b
            if lo<hi: yield lo,hi

        def light(u,y):
            top=h-slope*abs(u) if gable else e
            return 1-.22*max(0,1-(y-foot)/.63)-.33*max(0,1-(top-y)/(.77 if col else .48))

        if fjell and not far:
            # One curved face per course. The ends interlock with the logs of the next wall.
            for j in range(11):
                low=foot+course*j
                high=low+course
                if not near:
                    ps=[(-r,low),(-r,high),(r,high),(r,low)]
                    f.panel(ps,wall,[shade(tone,k) for k in (.78,1.07,1.07,.78)],[(u/1.65,-y/1.25) for u,y in ps])
                    continue
                gaps=[(a,b) for a,b,l,t in holes if l<high-.0001 and t>low+.0001]
                reach=r+(.14 if (j%2)==gable else 0)
                for a,b in intervals(-reach,reach,gaps):
                    pts,uv,colors,normals=[],[],[],[]
                    for u in (a,b):
                        for k in range(4):
                            y=low+k*course/3
                            pts.append(f.at(u,y,.056 if k in (1,2) else 0))
                            uv.append((u/1.65,-y/1.25))
                            colors.append(shade(tone,light(u,y)*(.67,1.03,1.06,.81)[k]*(1+.06*sin(j*7.1))))
                            normals.append(unit((f.nx,(k-1.5)*.74,f.nz)))
                    faces=[tri for k in range(3) for tri in ((k,k+1,k+5),(k,k+5,k+4))]
                    m.poly(pts,WOOD,colors,uv=uv,normals=normals,faces=faces)
                if reach>r:
                    for side in (-1,1):
                        profile=[(0,0),(.056,1/3),(.056,2/3),(0,1),(-.14,1),(-.19,.67),(-.19,.33),(-.14,0)]
                        ps=[(reach*side,low+y*course,out) for out,y in profile[::side]]
                        f.panel(ps,END,'bc926a',[(.77+out*3.85,1-q) for out,q in profile[::side]])
                        back=ps[3:]+ps[:1] if side>0 else ps[7:]+ps[:5]
                        f.strip([(r*side,y,out) for _,y,out in back],back,WOOD,tone,(.72,1))
            return

        rows={foot,e}
        if not far: rows.update((foot+.58,e-.45))
        if near:
            for a,b,l,t in holes: rows.update((l,t))
        rows=sorted(rows)
        for low,high in zip(rows,rows[1:]):
            gaps=[(a,b) for a,b,l,t in holes if near and l<high and t>low]
            for a,b in intervals(-r,r,gaps):
                cuts=(a,0,b) if gable and high==e and not far else (a,b)
                for l,t in zip(cuts,cuts[1:]):
                    ps=[(l,low),(l,high),(t,high),(t,low)]
                    colors=[shade(tone,light(u,y) if not far else .90) for u,y in ps]
                    uv=[(-y/1.55,u/1.55) if jarvi else (u/2.1,-y/2.1) for u,y in ps]
                    f.panel(ps,wall,colors,uv)

        if jarvi and not far:
            # Upright battens across the joints, stopping at the head and foot of a window.
            n=round(r/.29)
            for i in range(1-n,n):
                u=i*r/n
                if not near:
                    f.board(u,(foot+e)/2,.009,.038,e-foot,WOOD_RED,shade(tone,.79))
                    continue
                gaps=[(l,t) for left,right,l,t in holes if left-.02<=u<=right+.02]
                for a,b in intervals(foot,e,gaps):
                    for side in (-1,1):
                        coords=[(u+side*.028,a,0),(u+side*.028,b,0),(u,b,.038),(u,a,.038)][::-side]
                        f.panel(coords,wall,[shade(tone,(.77 if out==0 else 1.13)*(1+.05*sin(7.3*i))*light(s,y)) for s,y,out in coords],
                                [(-y/1.55,s/1.55) for s,y,_ in coords])

    def surround(f,u,low,w,high,door=False):
        """Turn the trim over into the wall, down to the sill and back to the sash."""
        depth=(-.16 if glen or col or terra else -.085) if near else .035
        casing=CONCRETE if glen or terra else WOOD
        spread=.14 if door else .10
        out=(.105 if fjell else .069) if near else depth
        arch=terra and door
        def line(grow,d):
            a=w/2+grow
            y=low if door else low-grow
            top=high+grow
            if arch:
                rise=.40 if barn else .34
                n=10 if near else 6
                crown=[(u-a*cos(tau*k/(2*n)),high-rise+(rise+grow)*sin(tau*k/(2*n)),d) for k in range(n+1)]
            else: crown=[(u-a,top,d),(u+a,top,d)]
            return [(u-a,y,d),*crown,(u+a,y,d)]+([] if door else [(u-a,y,d)])
        if far:
            f.board(u,(low+high)/2,.018,w+2*spread,high-low+spread,casing,shade(trim,.85))
            return depth
        if near:
            if arch: # fill the corners above the curve, then vary the stones around it
                arc=line(0,0)[1:-1]
                for k in range(len(arc)-1):
                    a,b=arc[k:k+2]
                    ps=[a,(a[0],high,0),(b[0],high,0),b]
                    if abs(b[1]-high)<1e-6: ps.pop(2)
                    if abs(a[1]-high)<1e-6: ps.pop(1)
                    f.panel(ps,wall,tone)
            f.strip(line(spread,-.008),line(spread-.018,out),casing,trim,(.69,.97))
            f.strip(line(0,out),line(0,depth),casing,trim,(.87,.52))
        if arch:
            outer,inner=line(spread-.018,out),line(0,out)
            for i in range(len(outer)-1):
                f.strip(outer[i:i+2],inner[i:i+2],casing,shade(trim,(.97,.87,.91,1.02)[i%4]))
        else:
            f.strip(line(spread-.018,out),line(0,out),casing,trim,(1,.91))
        return depth

    def window(f,u,low,w,high):
        d=surround(f,u,low,w,high)
        hh=high-low
        y=(low+high)/2
        f.panel([(u-w/2,low,d),(u-w/2,high,d),(u+w/2,high,d),(u+w/2,low,d)],PANE,'374249',
                ((0,1),(0,0),(1,0),(1,1)))
        if col or terra:
            for s in (-1,1):
                # Hinged shutters. The slatted green ones keep the heat out in Terra Rossa.
                angle=.32 if s*f.nz*u<0 else .079
                leaf=f.hinged(u+s*(w*.5+.12),.10,s*angle if near else 0)
                a=s*w*.235
                leaf.board(a,y+.02,0,w*.47,hh+.06,WOOD,paint,.079 if near else 0,free=near)
                if near:
                    if terra:
                        for k in range(-3,4):
                            leaf.louvre(a,y+.018+k*hh*.121,.005,w*.385,hh*.108,shade(paint,1.15))
                    else:
                        for k in (-1,1): leaf.board(a,y+k*hh*.33,.027,w*.41,.085,WOOD,shade(paint,1.24),.03)
                        leaf.brace(a-s*.16,y-.38,a+s*.16,y+.38,.033,.079,shade(paint,1.16),.036)
                    for k in (-1,1): leaf.board(s*.068,y+k*hh*.39,.039,.164,.044,ZINC,iron)
        if far: return
        sash='f1e6cc' if not fjell else trim
        if near:
            f.board(u,y,d+.014,.049,hh,WOOD,sash,.014)
            for k in ((-.17,.17) if glen or jarvi else (.08,)):
                f.board(u,y+hh*k,d+.018,w,.036,WOOD,sash,.014)
        else:
            f.board(u,y,d+.014,.045,hh,WOOD,sash)
        f.board(u,low-.053,.182,w+.34,.11,CONCRETE if glen or terra else WOOD,
                trim,.25 if near else 0)
        if near:
            f.board(u,high+.094,.125,w+.31,.107,CONCRETE if glen or terra else WOOD,trim,.13)
            if fjell:
                f.board(u,low+.017,.194,w+.29,.061,SNOW,'e3e9ee',.12)

    sill,rise=foot+.025,.18

    def stone_step(f,u,w,top,out):
        # Continue the courses of the foundation under the projecting stone flags.
        bottom,cap=base+.01,top-.06
        m.masonry(*f.at(u,(bottom+cap)/2,(out-.03)/2),w,cap-bottom,out-.01,STONE,'938a7a',tile=1.9)
        f.board(u,top-.03,out,w,.06,CONCRETE,'ab9f8e',out+.18)

    def along_wall(f,u,level,out,count,stone=False):
        # The last steps turn under the window without reaching further into the road.
        bottom=base+.01
        for i in range(count):
            centre=u-.23*(i+.5)
            top=level-(i+1)*rise
            if stone: stone_step(f,centre,.23,top,out)
            else: f.board(centre,(top+bottom)/2,out,.23,top-bottom,CONCRETE,'a1947c',out+.01)

    def steps(f,u,w,count,run):
        # The sill sits on solid steps. The hillside hides the lower treads on level plots.
        f.board(u,sill-rise/2,.12,w,rise,WOOD if jarvi else CONCRETE,'a2927a',.14)
        if fjell and not barn: u,w=u+.23,w+.46 # a place to rest the skis
        for i in range(count):
            top=sill-(i+1)*rise
            out=.12+(i+1)*run
            f.board(u,(top+base)/2,out,w,top-base,CONCRETE,'a39885',run+(.08 if i==0 else 0))
        if count<3: along_wall(f,u-w/2,top,out,3-count)

    def yard_steps(f,u,w,low):
        # Recess the loading sill into the doorway and stand it above the uphill bank.
        out=.60 if col else .35 if jarvi else .45
        landing=low+.025
        if col:
            stone_step(f,u,w,landing,out)
        elif far:
            f.board(u,(landing+base)/2,out,w,landing-base,CONCRETE,'a1947c',out-.04)
        else:
            f.board(u,landing-rise/2,out,w,rise,WOOD if jarvi else CONCRETE,'a2927a',out+.18)
            top,bottom=landing-rise,base+.01
            f.board(u,(top+bottom)/2,out,w,top-bottom,CONCRETE,'a1947c',out+.01)
        if far: return
        along_wall(f,u-w/2,landing,out,10,stone=col)
        if col:
            # A low iron handrail on the exposed flight, leaving the landing clear.
            def rail(step,height):
                return f.at(u-w/2-.23*(step+.5),landing-rise*(step+1)+height,out-.05)
            for i in (0,4,9):
                m.beam(rail(i,-.025),rail(i,.94),.022,.022,ZINC,iron,sides=5,closed=False)
            m.beam(rail(-.23,.94),rail(9.23,.94),.029,.029,ZINC,iron,sides=6)
            if near: m.beam(rail(0,.44),rail(9,.44),.014,.014,ZINC,iron,sides=5,closed=False)

    def entrance(f,u,low,w,high,front):
        d=surround(f,u,low,w,high,True)
        top=high-(.40 if barn else .34) if terra and not far else high
        if terra and not far:
            n=10 if near else 6
            arc=[(u-w/2*cos(tau*k/(2*n)),top+(high-top)*sin(tau*k/(2*n)),d) for k in range(n+1)]
            f.panel(arc,GLASS,'322c23')
            if near:
                for k in (2,4,6,8):
                    a,y,_=arc[k]
                    f.beam((u,top,d+.014),(a,y,d+.014),.017,WOOD,trim,4)
        hh=top-low
        y=(low+top)/2
        door=paint if front else shade(paint,.84)
        f.board(u,y,d,w,hh,WOOD,shade(door,.64) if near else door)
        if far and not (barn and jarvi): return
        if not front: yard_steps(f,u,w+.36,low)
        elif not far and (barn or not col): # the chalet has a deck and steps of its own
            if fjell or jarvi: steps(f,u,w+.36,1,.23)
            else: steps(f,u,w+.36,2,.17)
        if near and not barn:
            # A sheet-metal lamp over a gold glass shade beside the door.
            v=-.777
            f.board(v,1.91,.099,.11,.296,ZINC,iron,.11)
            f.beam((v,2.0,.087),(v,2.0,.248),.019,ZINC,iron)
            m.surface([(*f.at(v,1.745,.218),.055,.055),(*f.at(v,1.929,.218),.087,.087)],6,LAMP,'eab16a',caps=False)
            m.surface([(*f.at(v,1.921,.218),.12,.12),(*f.at(v,2.011,.218),.028,.028)],6,ZINC,iron)
            m.beam(f.at(v,1.73,.218),f.at(v,1.766,.218),.052,.072,ZINC,iron,sides=6)
        for s in ((-1,1) if barn else (1,)):
            a,b=(u+s*w*.25,w*.5) if barn else (u,w)
            if near:
                for i in range(6):
                    f.board(a+b*((i+.5)/6-.5),y,d+.009,b/6-.009,hh-.018,WOOD,shade(door,.94+.11*sin(i*7+s)))
                for at in (low+.26,top-.26):
                    f.board(a,at,d+.054,b-.04,.144,WOOD,shade(door,1.15),.044)
                    f.board(a+s*b*.32,at,d+.073,b*.35,.056,ZINC,iron,.017)
                f.board(a-s*b*.39,y+.023,d+.053,.064,.195,ZINC,iron,.04)
                f.board(a-s*b*.34,y+.054,d+.088,.134,.038,ALLOY,'bc925d',.05)
            if barn:
                brace=trim if jarvi else shade(door,1.24)
                for k in ((-1,1) if jarvi else (1,)):
                    span=k*s*b*.427
                    f.brace(a+span,low+.28,a-span,top-.28,d+.066+.009*k,.13,brace,.052 if near else 0)
            elif near:
                f.board(a,y+.405,d+.024,b*.57,.39,WOOD,shade(door,1.25),.016)
                f.board(a,y+.405,d+.03,b*.49,.30,GLASS,'394141')
                f.board(a,y+.405,d+.04,.034,.30,WOOD,trim)
        if barn and not far:
            f.board(u,y,d+.08,.041,hh,WOOD,iron)
            if not terra:
                f.board(u,high+.147,.125,w+.57,.095,ZINC,iron,.135 if near else 0)
                if near:
                    for v in (-.42,-.12,.12,.42):
                        f.board(u+w*v,high+.074,.142,.074,.21,ZINC,'625b4e',.035)

    # Roof edges and the things that break the skyline.
    def verge(f):
        # The fascia follows the pitch all the way round the end of the roof.
        r=z+over
        peak=h+.225 if fjell else h+.12
        line=[(-r,peak-slope*r,over-.02),(0,peak,over-.02),(r,peak-slope*r,over-.02)]
        board=CONCRETE if glen else WOOD
        under=[(u,y-(.29 if fjell else .17),out) for u,y,out in line]
        f.strip(line,under,board,trim,(1,.83))
        if far: return
        f.strip(under,[(u,y,out-.085) for u,y,out in under],board,trim,(.71,.48))
        if near:
            f.strip([(u,y+.018,out+.01) for u,y,out in line],
                    [(u,y-.045,out+.01) for u,y,out in line],SNOW if fjell else board,
                    'eef3f7' if fjell else shade(trim,1.09))
            if jarvi:
                f.board(0,h-.17,over-.001,.085,.69,WOOD,trim,.055)
                f.board(0,h-.31,over,.92,.068,WOOD,trim,.055)
            if fjell:
                # The bargeboards cross at the ridge and end in two upturned tips.
                for s in (-1,1):
                    pts=[(-.91,h-.91*slope-.034),(-.91,h-.91*slope+.12),(.36,h+.36*slope+.18),(.26,h+.26*slope-.026)]
                    f.panel([(u*s,y,over-(.005 if s==1 else 0)) for u,y in pts[::s]],WOOD,trim)

    def roof_half(f):
        r=x+over
        edge=e-slope*over
        thick=.225 if fjell else .12
        points=[(-r,edge,over),(-r,h,-z),(r,h,-z),(r,edge,over)]
        uv=[(u/2.05,(out+z)*hypot(1,slope)/2.05) for u,_,out in points]
        top=uv
        if fjell:
            top=[(.50+.46*u/r,.08+.84*(out+z)/(z+over)) for u,_,out in points]
        if terra:
            # Ten pans per repeat. The half-round covers below sit over the joints.
            pans=round(2*r/.216)
            rows=round(hypot(z+over,h-edge)/.23)
            top=[(((u+r)*pans/(2*r)-.5)/10,(out+z)*rows/(9*(z+over))) for u,_,out in points]
        f.panel([(u,y+thick,out) for u,y,out in points],roof,[shade(slates,k) for k in (.91,1,1,.92)],top)
        f.panel(points[::-1],WOOD,'645141',uv[::-1])
        f.board(0,edge+.035,over,r*2,.17,WOOD,trim,.073 if near else 0,free=near)
        if fjell:
            # A lip of snow, thinner where the wind has caught it.
            count=(22,9,1)[lod]
            for i in range(count):
                a,b=r*(2*i/count-1),r*(2*(i+1)/count-1)
                f.panel([(a,edge+.081+.035*sin(i*5),over+.027),(a,edge+thick,over),
                         (b,edge+thick,over),(b,edge+.081+.035*sin((i+1)*5),over+.027)],
                        SNOW,['b8cad5','f0f4fa','f0f4fa','b8cad5'])
                if near and i%4==1:
                    for k in range(i%3+1):
                        at=a+.05+.068*k
                        m.beam(f.at(at,edge+.075,over+.02),f.at(at,edge-.08-.095*sin(i+2*k),over+.018),
                               .029,.002,SNOW,'c3dce3',sides=4,closed=False)
        if far: return
        if near and terra:
            # Ends of the half-round clay tiles. Only the last course breaks the silhouette.
            for i in range(pans):
                u=r*((2*i+1)/pans-1)
                end=[(u-.080*cos(tau*k/8),edge+.105+.075*sin(tau*k/8),over+.048) for k in range(5)]
                f.strip([(v,y+.152*slope-.066,d-.20) for v,y,d in end],end,TILE,shade(slates,1+.08*sin(i*4)))
                f.panel(end,TILE,'794331')
        elif not (fjell or terra):
            metal='54595a'
            f.beam((-r,edge-.02,over+.007),(r,edge-.02,over+.007),.046,ZINC,metal,6 if near else 4)
            if near:
                u=x-.21
                path=[(u,edge,over+.007),(u,edge-.13,over+.007),(u,edge-.29,.089),(u,.21,.089),(u,.12,.21)]
                for a,b in zip(path,path[1:]): f.beam(a,b,.041,ZINC,metal,6)
                for y in (.42,1.90): f.board(u,y,.136,.106,.057,ZINC,'838076',.105)
        if near and (terra or col):
            half=4 if barn else 3
            for i in range(-half,half+1):
                u=i*x/(half+.15)
                f.beam((u,e-.056,0),(u,edge-.016,over-.043),.096,WOOD,'7c593e',4)
                f.board(u,edge-.025,over-.025,.122,.129,END,'977658')

    def dormer(f,u):
        # The two little upstairs rooms of the croft have slate cheeks and their own ridges.
        out=-.48
        base=e+.12-slope*out
        top=base+.71
        peak=top+.32
        back=-(peak-e-.10)/slope
        f.panel([(u-.48,base,out),(u-.48,top,out),(u,peak,out),(u+.48,top,out),(u+.48,base,out)],PLASTER,trim)
        for s in (-1,1):
            cheek=[(u+s*.48,base,out),(u+s*.48,top,out),(u+s*.48,top,back)][::s]
            f.panel(cheek,SLATE,slates,[(d/2,-y/2) for _,y,d in cheek])
            cap=[(u+s*.57,top-.06,out+.095),(u,peak,out+.095),(u,peak,back),(u+s*.57,top-.06,back)][::s]
            f.panel(cap,SLATE,slates,[(d/2,abs(a-u)*.60) for a,y,d in cap])
        f.board(u,base+.37,out+.021,.66,.52,GLASS,'434d52')
        if not far:
            f.board(u,base+.37,out+.036,.042,.52,WOOD,trim)
            f.board(u,base+.37,out+.039,.66,.043,WOOD,trim)
            f.board(u,base+.065,out+.079,.87,.089,CONCRETE,trim,.081)
            for s in (-1,1):
                f.beam((u,peak+.038,out+.091),(u+s*.575,top-.02,out+.091),.05,WOOD,trim,4)

    def ridge_vent():
        # The red barn ventilates the hay through a little four-sided lantern on the ridge.
        if not far:
            for u in (-.39,.39):
                for v in (-.39,.39): m.masonry(u,h+.251,v,.129,.36,.129,WOOD,trim)
        for nx,nz in ((0,-1),(0,1),(1,0),(-1,0)):
            f=HouseFace(m,nx,nz,.41)
            f.board(0,h+.086,0,.82,.693,WOOD_RED,tone)
            f.board(0,h+.318,.014,.65,.204,WOOD,'402e26')
            if not far:
                for i in range(3): f.board(0,h+.267+.055*i,.025,.65,.026,WOOD,trim)
                f.board(0,h+.424,.088,.995,.076,WOOD,trim)
            f.panel([(-.499,h+.453,.089),(0,h+.607,-.41),(.499,h+.453,.089)],SLATE,slates,
                    [(0,.29),(.31,0),(.62,.29)])

    def chimney(u):
        # Match the smoke positions in src/gfx/props/layout.ts, including at a distance.
        top=5.5 if barn else 5
        c=.49-.146 if glen else .49
        body=PLASTER if terra or jarvi else STONE
        m.masonry(u,top-(.74 if far else .93),c,.498,1.48 if far else 1.22,.56,body,'e5cbb0' if terra else 'aaa392',tile=1.3)
        if far: return
        m.masonry(u,top-.296,c,.592,.105,.66,SLATE,'787572',tile=1.6)
        if glen:
            sides=8 if near else 5
            rim=[(cos(tau*i/sides),-sin(tau*i/sides)) for i in range(sides)]
            for v in (-.146,.146):
                m.beam((u,top-.25,c+v),(u,top-.004 if near else top,c+v),.098,.078,TILE,'aa6547',sides=sides,closed=False)
                if near:
                    m.beam((u,top-.058,c+v),(u,top,c+v),.096,.10,TILE,'ae714e',sides=8,closed=False)
                m.poly([(u+.08*a,top-.003,c+v+.08*b) for a,b in rim],PLAIN,'332723',uv=rim)
        elif terra:
            m.box(u,top-.178,c,.4,.15,.44,PLAIN,'4d352b')
            if near:
                for a in (-.19,.19):
                    for b in (-.226,.226):
                        m.box(u+a,top-.174,c+b,.092,.148,.098,PLASTER,trim)
            m.masonry(u,top-.054,c,.594,.108,.66,TILE,slates)
        else:
            m.box(u,top-.165,c,.32,.17,.39,ZINC,'46464a')
            m.box(u,top-.046,c,.57,.092,.59,SNOW if fjell else ZINC,'e7eaf3' if fjell else '6d6d66')

    # Things left outside the house.
    def flower_box(f,u,y):
        f.board(u,y,.283,1.08,.18,WOOD,'895238',.258 if near else 0)
        if not near:
            f.board(u,y+.14,.242,1,.16,WOOD,'6f793b')
            for j in (-.29,0,.29): f.board(u+j,y+.21,.257,.141,.078,PLAIN,'ba4734')
            return
        f.board(u,y+.068,.295,1.11,.055,WOOD,'b77947',.077)
        rng=Random(481 if u>0 else 967)
        for i in range(13):
            v=u+rng.uniform(-.47,.47)
            a=rng.uniform(.115,.18)
            high=y+rng.uniform(.14,.32)
            for _ in range(2):
                tilt=rng.uniform(-.077,.077)
                leaf=[(v,y+.075,a),(v+tilt-.044,high,a+.036),(v+tilt*1.21,high+.045,a+.055),
                      (v+tilt+.055,high,a+.036)]
                f.panel(leaf,PLAIN,['34411f','697731','8d9d44','455d23'])
            if i%2:
                hue=rng.choice(('bb2d32','f35d49','e4ad37'))
                f.panel([(v-.045,high,a+.113),(v-.04,high+.06,a+.096),(v+.027,high+.083,a+.078),
                         (v+.065,high+.017,a+.105),(v,high-.03,a+.118)],PLAIN,hue)

    def gallery(f):
        # A low covered porch. The rail turns along each side and leaves room for the front steps.
        span=x-.39
        edge=e-.52
        width=span+.15
        back=e-slope*over+.029
        awning=[(-width,edge,1.20),(-width,back,over-.03),(width,back,over-.03),(width,edge,1.20)]
        f.panel(awning,SLATE,slates,[(u/1.95,v/1.95) for u,_,v in awning])
        if far:
            m.masonry(0,(base+.14)/2,-z-.57,span*2+.10,.14-base,1.06,STONE,'9c907c',tile=1.9)
            f.board(0,.074,1.13,span*2+.14,.29,WOOD,trim)
            f.board(0,edge-.05,1.19,span*2+.32,.19,WOOD,trim)
            for s in (-1,1):
                f.board(s*span,edge/2,1.07,.15,edge,WOOD,trim)
                f.board(s*(span+.78)/2,.84,1.08,span-.74,.32,WOOD,trim)
                f.panel([(s*span,.84,.0),(s*span,1,.0),(s*span,1,1.1),(s*span,.84,1.1)][::-s],WOOD,trim,[(0,0),(0,1),(1,1),(1,0)])
            return
        # Recess the stairs between two stone footings, inside the canopy.
        gap,outer,deck=.71,span+.05,sill-.088
        steps(f,0,2*gap,6,.187)
        under=[(u,y-.078,d) for u,y,d in awning]
        f.panel(under[::-1],WOOD,'6d4f36',[(u/1.95,v/1.95) for u,_,v in under[::-1]])
        f.strip(under,awning,WOOD,trim,(.75,.93))
        f.board(0,edge-.054,1.21,span*2+.33,.158,WOOD,trim,.121,free=True)
        for side in (-1,1):
            m.masonry(side*(outer+gap)/2,(base+deck)/2,-z-.57,outer-gap,deck-base,1.06,STONE,'9c907c',tile=1.9)
            f.board(side*(outer+gap+.04)/2,(deck+sill)/2,1.14,outer-gap+.04,sill-deck,WOOD,trim,1.17)
            mid=side*(span+.78)/2
            for u in (span,.78):
                f.board(side*u,edge/2+.10,1.083,.125,edge-.18,WOOD,trim,.148,free=True)
                if near: f.beam((side*u,edge-.61,1),(side*(u+(.51 if u==.78 else -.51)),edge-.096,1),.067,WOOD,trim,4)
            for y in (.33,.96):
                f.board(mid,y,1.097,span-.74,.089,WOOD,'bf9265',.13,free=True)
                f.beam((side*span,y,0),(side*span,y,1.05),.07,WOOD,trim,4)
            flower_box(HouseFace(m,0,-1,z+.953),mid,1.09)
            n=9 if near else 5
            for k in range(n):
                u=side*(.81+(span-.84)*(k+.5)/n)
                f.board(u,.64,1.051,.114 if near else .18,.61,WOOD,trim,.057 if near else 0,free=True)
                if near: f.board(u,.65,1.063,.163,.29,WOOD,'b48a61')

    def woodpile(f):
        # Short lengths of firewood, end grain out, sheltered by the gable.
        f.board(0,(base+.204)/2,.238,1.02,.204-base,CONCRETE,'8a847a',.198)
        for j in range(3):
            for k in range(5-j):
                v=(k-(4-j)/2)*.17
                y=.286+j*.143
                a=.236+.032*cos(k*3+j)
                if k==0 or k==4-j or j==2: f.beam((v,y,0),(v,y,a),.086,BARK,'745b46',6)
                f.panel([(v+.085*sin(tau*i/6),y+.085*cos(tau*i/6),a) for i in range(6)],END,
                        shade('c49b6a',1+.12*sin(k-j*3)),[(.5+.48*sin(tau*i/6),.5-.48*cos(tau*i/6)) for i in range(6)])

    def skis(f):
        # Two painted runners propped up by the door. Flat blades curl up at the tips.
        for i in (0,1):
            left,right=[],[]
            for y,out,w in ((sill-rise,.286,.059),(.89,.18,.047),(1.71,.073,.065),(1.85,.11,.073),(1.93,.181,.018)):
                u=.838+.155*i+.153*y
                left.append((u-w,y,out))
                right.append((u+w,y,out))
            f.strip(left,right,WOOD,paint if i else 'd7a55d')
            f.strip([(u+.043,y,out+.005) for u,y,out in left[2:4]],[(u-.043,y,out+.005) for u,y,out in right[2:4]],WOOD,trim)
            edge=left+right[::-1]+left[:1]
            f.strip([(u,y,out-.025) for u,y,out in edge],edge,WOOD,trim,(.65,.96))
            u=.975+.155*i
            f.board(u,.891,.239,.107,.245,ZINC,iron,.074)
            for y in (.81,.95): f.board(u,y,.263,.126,.048,ALLOY,'988a6e',.044)

    def vine(f):
        # A vine trained on wires at the warm end of the house.
        bark='795537'
        for j in range(3): f.board(0,.72+j*.61,.07,1.37,.023,ZINC,iron)
        f.brace(.09,base+.05,-.1,.43,.121,.077,bark,.037)
        for s in (-1,1):
            f.board(s*.68,(2.025+base)/2,.067,.057,2.025-base,WOOD,bark,.027)
            f.brace(-.09,.36,s*.53,1.93,.104+s*.01,.047,bark)
        f.brace(.26,1.28,-.43,1.94,.118,.038,bark)
        rng=Random(6 if barn else 29)
        for j in range(12):
            t=.48+.138*j
            u=(t-.3)*(.31 if j%2 else -.33)-.07+.092*sin(3.7*j)
            if j>=8:
                u=(-.54,.4,-.22,.07)[j-8]
                t=1.8+.18*sin(j)
            for _ in range(4 if near else 1):
                a=u+rng.uniform(-.16,.16)
                y=t+rng.uniform(-.137,.137)
                d=rng.uniform(.13,.26)
                w=rng.uniform(.083,.153) if near else .218
                theta=rng.uniform(-1.47,1.47)
                p,q=w*cos(theta),w*sin(theta)
                leaf=[(a+p*l-q*b,y+q*l+p*b,d+v) for l,b,v in
                      ((-.26,-1.29,0),(-1,.12,.042),(-.24,.51,.017),(.67,.48,.034),(.93,-.11,.033))]
                f.panel(leaf,PLAIN,['445329','586a28','8c963c','787e32','54602f'])

    def store_windows(f,centres,low,w,high):
        # Unlit stores under the loft. Narrow slits in the byre, ventilated shutters
        # on the drying barn, and solid shutters on the room where tools are kept.
        for u in centres:
            d=surround(f,u,low,w,high)
            y,hh=(low+high)/2,high-low
            f.board(u,y,d,w,hh,WOOD,'302c29')
            if barn and glen:
                if not far: f.board(u,high+.069,.135,w+.24,.124,CONCRETE,trim,.144 if near else 0)
                continue
            if not barn:
                for s in (-1,1):
                    v=u+s*w*.248
                    f.board(v,y,d+.017,w*.465,hh-.042,WOOD,paint)
                    if near:
                        for k in (-1,1):
                            f.board(v,y+k*hh*.34,d+.046,w*.442,.085,WOOD,shade(paint,1.23),.03)
                            f.board(v+s*.139,y+k*hh*.34,d+.065,.191,.041,ZINC,iron)
                        if not terra:
                            f.brace(v+s*.17,low+.17,v-s*.17,high-.17,d+.05,.084,shade(paint,1.2),.031)
                        else:
                            for k in range(5):
                                f.louvre(v,y+(k-2)*.073,d+.02,.39,.062,shade(paint,1.19))
            elif not far:
                for i in range(4):
                    v=(i-1.5)*.194
                    if terra or fjell or jarvi:
                        f.louvre(u,y+v*hh,d+.021,w,.104,trim if jarvi else paint)
                    else:
                        f.board(u+v*w,y,d+.05,.072,hh,WOOD,trim,.04 if near else 0)
            if near:
                f.board(u,low-.061,.152,w+.28,.096,CONCRETE if glen or terra else WOOD,trim,.211)

    # Under the ridge.
    def end_wall(f,side):
        low,high=foot+course*(6 if barn else 4),foot+course*9
        w=.205 if glen and barn else .72 if barn else 1.04
        centres=(-z*.52,z*.52) if barn else (side*.37,)
        holes=[(u-w/2,u+w/2,low,high) for u in centres]
        cladding(f,z,True,holes)
        store_windows(f,centres,low,w,high)
        if not barn and side<0 and not far and (col or terra):
            flower_box(f,centres[0],low-.132)

    def oculus(f):
        # A ring of clay brick round the little vent in the plaster.
        y=e+.639
        n=(16,10,6)[lod]
        def ring(r,d):
            return [(r*sin(tau*j/n),y+r*cos(tau*j/n),d) for j in range(n+1)]
        f.panel(ring(.321,.021)[:-1],WOOD,'332b25')
        outer,inner=ring(.455,.092),ring(.32,.092)
        if near:
            f.strip(ring(.455,-.012),outer,TILE,slates,(.75,.92))
            f.strip(inner,ring(.32,.018),TILE,slates,(.92,.61))
        f.strip(outer,inner,TILE,'bc7552')
        if not far:
            for j in (-1,0,1):
                hh=.315 if j==0 else .263
                f.board(j*.18,y,.047,.044,2*hh,ZINC,iron)
            f.board(0,y,.061,.66,.041,ZINC,iron)

    def loft(f,side):
        """At the ends the gable is all timber in the mountains, stone down to the eaves in Glen."""
        timber=col or fjell or jarvi
        mat=WOOD if col else wall
        colour='8b5e41' if col else tone
        for s in (-1,1):
            ps=[(0,e),(0,h),(s*z,e)][::s]
            uv=[(-y/1.55,u/1.55) if jarvi or col else (u/2.1,-y/2.1) for u,y in ps]
            f.panel(ps,mat,[shade(colour,k) for k in ((1,.70,.67) if not far else (.90,.81,.90))[::s]],uv)
        if not far and timber:
            f.board(0,e-.07,.116,z*2+.16,.17,WOOD,trim,.14)
            if near and not fjell:
                for j in range(-7,8):
                    u=j*z/8
                    if abs(u)<(.67 if barn else .41): continue
                    hh=h-e-slope*abs(u)-.02
                    f.board(u,e+hh/2,.032,.038,hh,mat,shade(colour,1.16),.032)
            if col:
                for u in (-z*.69,0,z*.69):
                    y=h-slope*abs(u)-.13
                    f.board(u,y-.051,.55,.23,.23,END,'a87951',.57)
        verge(f)
        if terra and (not barn or side>0):
            oculus(f)
            return
        width,height=(1.26,1.12) if barn else (.71,.62)
        y=e+height/2+(.18 if barn else .36)
        f.board(0,y,.06,width+.16,height+.16,WOOD,trim,.09 if near else 0)
        f.board(0,y,.072,width,height,WOOD,'342b26')
        if barn:
            for s in (-1,1):
                a=s*width*.252
                f.board(a,y,.096,width*.46,height-.045,WOOD,paint,.028 if near else 0)
                if not far:
                    f.brace(a+s*.234,y-.4,a-s*.234,y+.4,.134,.102,trim,.04 if near else 0)
                    for b in (-.4,.4): f.board(a,b+y,.14,width*.462,.086,WOOD,trim)
        elif not far:
            for k in range(5):
                f.louvre(0,y+(k-2)*.109,.079,width,.076,trim)
        if col and barn and side<0 and not far:
            # A pulley on the projecting centre beam for lifting hay to the loft.
            f.beam((-.046,h-.352,.411),(.046,h-.352,.411),.105,ZINC,iron,7)
            if near:
                for u in (-.05,.05): f.board(u,h-.272,.442,.025,.233,ZINC,iron,.073)
                f.beam((0,h-.35,.512),(0,e+.52,.517),.016,WOOD,'bfa076',4)
                f.beam((0,h-.35,.31),(0,e+.28,.312),.016,WOOD,'987447',4)
        if near and glen and side>0: woodpile(f)
        if near and barn and side<0:
            # The ladder leans against the sill of the hay door.
            bottom=base+.04
            for s in (-1,1): f.beam((s*.286,bottom,.268),(s*.286,e+.25,.149),.047,WOOD,'ae845b',5)
            for j in range(-5 if col else -3,10):
                at=.24+j*.298
                out=.149+.119*(e+.25-at)/(e+.25-bottom)
                f.beam((-.30,at,out),(.30,at,out),.035,WOOD,'c9a477',5)

    # Two windows flank each entrance. The red barn opens onto a raised loading dock at the back.
    low=foot+3*course
    high=foot+(8 if barn else 9)*course
    w=(.92 if jarvi else .85) if barn else (.98 if col else .84)
    at=x*.585 if barn else x*.596
    dw=2.31 if barn else .99
    top=foot+9*course if fjell else (2.36 if barn else 2.21)
    for side in (-1,1):
        f=HouseFace(m,0,side,z)
        front=side<0
        holes=[(v-w/2,v+w/2,low,high) for v in (-at,at)]
        if front or (jarvi and barn):
            threshold,head=(foot,top) if front else (.76,2.49)
            holes.append((-dw/2,dw/2,threshold,head))
            entrance(f,0,threshold,dw,head,front)
        elif barn and (glen or col):
            # A smaller ledged door to the yard, just beside the centre.
            a=.22 if glen else -.15
            threshold=.52
            y=threshold+.96
            holes.append((a-.443,a+.443,threshold,threshold+1.92))
            d=surround(f,a,threshold,.886,threshold+1.92,True)
            f.board(a,y,d,.886,1.92,WOOD,shade(paint,.84))
            if near:
                f.brace(a-.35,y-.63,a+.35,y+.63,d+.055,.11,paint,.048)
                for k in (-1,1):
                    f.board(a,y+.675*k,d+.059,.87,.127,WOOD,paint,.07)
                    f.board(a-.31,y+.675*k,d+.073,.33,.036,ZINC,iron)
                f.board(a+.35,y-.04,d+.064,.08,.16,ZINC,iron,.06)
            yard_steps(f,a,1.11,threshold)
        elif glen or col:
            # On the small houses the bank can reach almost a metre up the back.
            bottom=foot+4*course
            holes.append((-.52,.52,bottom,high))
            store_windows(f,(0,),bottom,1.04,high)
        elif terra and not far: vine(f)
        elif fjell and near: woodpile(f)
        cladding(f,x,False,holes)
        for u in (-at,at):
            window(f,u,low,w,high)
            if not far and not barn and ((terra and front) or (jarvi and (front or u>0))):
                flower_box(f,u,low-.129)
        roof_half(f)
        if front and not barn:
            if glen:
                for u in (-at,at): dormer(f,u)
            if col: gallery(f)
            if near and fjell: skis(f)
        g=HouseFace(m,side,0,x)
        end_wall(g,side)
        loft(g,side)
        if not far:
            if jarvi:
                for end in (-1,1):
                    f.board(end*(x-.065),(foot+e-.064)/2,.04,.21,e-foot-.064,WOOD,trim,.21,free=True)
            if glen:
                courses=8 if near else 1
                height=(e-foot-.103)/courses
                for end in (-1,1):
                    for j in range(courses):
                        m.masonry(side*(x-.127),foot+height*(j+.5),end*(z-.127),
                                  .36 if j%2 else .49,height-.017,.49 if j%2 else .36,
                                  CONCRETE,shade('c9bfaa',1+.08*sin(7*j+side)))
    if not fjell:
        m.beam((-x-over,h+.117,0),(x+over,h+.117,0),.091,.091,roof,slates,sides=(8,5,4)[lod])
    chimney(2.32 if barn else 1.87)
    if glen and not barn: chimney(-1.87)
    if jarvi and barn: ridge_vent()
    return m


def common_models():
    models={}
    def put(name, fn, levels=1):
        for lod in range(levels):
            models[f'{name}/{lod}']=fn(lod)
    for name,end in [('start',False),('finish',True)]:
        put(name,lambda lod: arch(end,lod),2)
    for name,tile in [('arrow_L',LEFT),('arrow_R',RIGHT),('split',SPLIT),('sign',SIGN)]:
        put(name,lambda lod: board(tile,lod),2)
    for name,fn,levels in [
        ('tape',tape,2),('stake',stake,2),('flags',flag,2),('timber',timber,3),
        ('fence',fence,2),('fence_post',fence_post,2),('gate',gate,1),
        ('barrier',barrier,2),('steel_post',steel_post,2),('parapet',parapet,2),
        ('bridge',bridge,2),('snowpole',snowpole,2),('tent',tent,2),
    ]:
        put(name,fn,levels)
    for k in range(2):
        put(f'bale{k}',lambda lod: bale(k,lod),3)
    for k in range(4):
        put(f'parked{k}',lambda lod: vehicle(k,lod),3)
    return models
