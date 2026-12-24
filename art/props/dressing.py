"""Road furniture, buildings and plain 1990s road cars."""
from math import cos, sin, tau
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
    for x in (-2.31,2.31):
        for z in (-1.47,1.47):
            m.box(x,1.04,z,.048,2.13,.051,ZINC,'938d82')
            m.box(x,.024,z,.16,.05,.11,RUBBER,'565552')
            if lod==0:
                m.beam((x,2.01,z),(x*.70,1.71,z),.014,.014,ZINC,'8f8e88',sides=4)
    roof=[(-2.43,2.16,-1.55),(2.43,2.16,-1.55),(2.43,2.16,1.55),(-2.43,2.16,1.55)]
    top=[(-1.44,2.91,0),(-1.44,2.91,0),(1.44,2.91,0),(1.44,2.91,0)]
    for ps in (
        [roof[0],top[0],top[2],roof[1]],
        [roof[2],top[2],top[0],roof[3]],
        [roof[1],top[2],roof[2]],
        [roof[3],top[0],roof[0]],
    ):
        m.patch(ps,CANVAS,'465767')
    for x in (-2.39,2.39):
        ps=[(x,.44,-1.49),(x,2.18,-1.49),(x,2.18,1.49),(x,.44,1.49)]
        m.patch(ps if x>0 else ps[::-1],CANVAS,'596873')
        m.patch(ps[::-1] if x>0 else ps,CANVAS,'3c4b54')
    for z in (-1.55,1.55):
        m.box(0,2.05,z,4.79,.27,.025,CANVAS,'3b4858')
    front(m,0,2.046,-1.572,1.89,.239,SERVICE)
    if lod==0:
        m.box(-.37,.87,.6,2.13,.086,.69,WOOD,'948b74')
        for x in (-1.1,.42):
            for z in (.36,.85):
                m.box(x,.45,z,.04,.86,.04,ZINC,'87857b')
        m.box(.31,.994,.66,.44,.18,.28,PLAIN,'575b58')
    return m


def house(place,barn,lod):
    m=Mesh()
    w,d,e,h= (8.0,6.5,2.8,4.95) if barn else (6.45,4.85,2.62,4.47)
    wall, tone, roof, rtone, trim = {
        'glen':(STONE,'a19887',SLATE,'656971','a09b87'),
        'jarvi':(WOOD_RED,'a35848',SLATE,'535750','cec2a7'),
        'fjell':(WOOD,'997c5e',SNOW,'e0e0d9','847364'),
        'col':(STONE,'ac9e86',SLATE,'66636b','856e57'),
        'terra':(PLASTER,'e1d1b1',TILE,'995e47','988269'),
    }[place]
    x,z=w/2,d/2
    m.masonry(0,-.58,0,w+.08,1.56,d+.08,STONE,'8b8474')
    dw=1.70 if barn else .83
    for s in (-1,1):
        ps=[(-x,.2,s*z),(-x,e,s*z),(x,e,s*z),(x,.2,s*z)]
        m.patch(ps if s<0 else ps[::-1],wall,tone,((0,1),(0,0),(4,0),(4,1)) if wall==STONE else ((0,1),(0,0),(2,0),(2,1)))
        ps=[(s*x,.2,-z),(s*x,.2,z),(s*x,e,z),(s*x,h,0),(s*x,e,-z)]
        across,up=(3,2.6) if wall==STONE else (3,4.75) # courses of stone as high as on the front, not stretched to the ridge
        m.poly(ps if s<0 else ps[::-1],wall,tone,uv=((0,(h-.2)/up),(across,(h-.2)/up),(across,(h-e)/up),(across/2,0),(0,(h-e)/up)))
        if lod<2 and place in ('glen','col'):
            for corner in (-1,1):
                for i in range(8):
                    m.box(s*(x-.066),.33+i*.32,corner*(z-.049),.22 if i%2 else .37,.277,.35 if i%2 else .24,CONCRETE,'a79f92')
    if place in ('jarvi','fjell') and lod<2:
        for f in range(1,12):
            for s in (-1,1):
                if place=='jarvi':
                    for i in range(4):
                        m.box((f-6)*w/12,.27+i*.57,s*(z+.006),.026,.57,.025,WOOD_RED,'995043')
                else:
                    y=.22+f*.205
                    excluded=[]
                    if s<0 and y<2.11:
                        excluded.append((-dw/2-.13,dw/2+.13))
                    if 1.01<y<1.98:
                        for wx in (-w*.30,w*.30):
                            excluded.append((wx-.46,wx+.46))
                    begin=-x
                    for low,high in sorted(excluded):
                        if low>begin:
                            m.beam((begin,y,s*z),(low,y,s*z),.112,.112,WOOD,'9a785b',sides=7,cap=END)
                        begin=high
                    m.beam((begin,y,s*z),(x,y,s*z),.112,.112,WOOD,'9a785b',sides=7,cap=END)
    over=.31 if place!='col' else .59
    for side in (-1,1):
        edge, ridge = side*(z+over),0.
        ps=[(-x-over,e-.13,edge),(-x-over,h+.12,ridge),(x+over,h+.12,ridge),(x+over,e-.13,edge)]
        m.patch(ps if side<0 else ps[::-1],roof,rtone,((0,2.1),(0,0),(4,0),(4,2.1)))
        m.box(0,e-.14,edge,w+over*2,.16,.11,WOOD,trim)
        if lod==0:
            m.beam((-x-over,e-.19,edge),(x+over,e-.19,edge),.040,.040,ZINC,'807b71',sides=7)
    m.beam((-x-over,h+.127,0),(x+over,h+.127,0),.074,.074,roof,rtone,sides=8)
    m.masonry(x*.58,h-.25,.49,.49,1.51,.62,STONE if place!='terra' else PLASTER,trim,tile=1.3)
    m.box(x*.58,h+.52,.49,.57,.18,.69,SLATE,'6e6b65')
    m.box(0,1.02,-z-.02,dw,1.97,.095,WOOD,'625646')
    for p in (-1,1):
        m.box(p*(dw*.5+.051),1.02,-z-.06,.12,2.08,.12,WOOD,trim)
    m.box(0,2.05,-z-.06,dw+.16,.14,.12,WOOD,trim)
    m.box(0,.08,-z-.125,dw+.24,.15,.32,CONCRETE,'928778')
    if lod==0:
        for offset in (-.29,.35):
            m.box(-dw*.36,1.02+offset,-z-.074,dw*.29,.037,.029,ZINC,'6a6255')
        m.box(dw*.27,1.01,-z-.086,.092,.040,.039,ZINC,'86745d')
        if barn:
            m.box(0,1.04,-z-.071,.022,1.88,.014,WOOD,'433d33')
            m.box(0,2.41,-z-.034,.39,.22,.025,WOOD,'675c4b')
            for i in range(4):
                m.box(0,2.341+i*.046,-z-.059,.36,.018,.030,WOOD,'918177')
        if place in ('glen','col','terra'):
            for side in (-1,1):
                down=side*(z+.33)
                m.beam((x-.19,e-.19,down),(x-.19,.21,down),.038,.037,ZINC,'80766d',sides=7)
                m.beam((x-.19,.21,down),(x-.19,.14,down+side*.12),.037,.044,ZINC,'777269',sides=7)
        if place=='col':
            m.box(0,1.2,-z-.64,w*.82,.13,1.24,WOOD,'907965')
            for k in range(14):
                m.box((k-6.5)*w*.054,1.65,-z-1.20,.059,.88,.053,WOOD,'a08873')
            m.box(0,2.071,-z-1.20,w*.81,.083,.11,WOOD,'98806b')
            for k in (-1,1):
                m.beam((k*w*.31,.56,-z-.032),(k*w*.31,1.20,-z-1.10),.078,.062,WOOD,'827161',sides=4)
        if place=='terra':
            for side in (-1,1):
                for i in range(int(w/.22)):
                    xx=(i+.5)*.22-w/2
                    m.beam((xx,e-.084,side*(z+.350)),(xx,e-.022,side*(z+.195)),.064,.055,TILE,'ac7052',sides=6)

    if lod<2:
        for at in (-w*.30,w*.30):
            for side in (-1,1):
                wy=1.49
                m.box(at,wy,side*(z+.035),.83,.92,.12,WOOD,trim)
                pane=[(at-.325,wy-.37,side*(z+.112)),(at-.325,wy+.37,side*(z+.112)),(at+.325,wy+.37,side*(z+.112)),(at+.325,wy-.37,side*(z+.112))]
                m.patch(pane if side<0 else pane[::-1],PANE,'363a3c',((0,1),(0,0),(1,0),(1,1)) if side<0 else ((1,1),(1,0),(0,0),(0,1)))
                m.box(at,wy,side*(z+.125),.03,.75,.041,WOOD,trim)
                m.box(at,wy+.02,side*(z+.125),.65,.028,.041,WOOD,trim)
                m.box(at,wy-.47,side*(z+.085),.96,.11,.24,CONCRETE,trim)
                if place=='terra' and lod==0:
                    for inner in (-1,1):
                        m.box(at+inner*.58,wy,side*(z+.077),.31,.87,.065,WOOD,'786d56')
                        for iy in range(8):
                            m.box(at+inner*.58,wy+.075*(iy-3.5),side*(z+.110),.26,.021,.021,WOOD,'94836b')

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
