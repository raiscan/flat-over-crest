import math
from math import cos, sin

from mathutils import Matrix, Vector

def build(a):
    exterior(a)
    lamps(a)
    wheels(a)
    cockpit(a)
    crew(a)
    chassis(a)

def exterior(a):
    sin,cos,sqrt=a.sin,a.cos,a.sqrt
    tube,box,pod,sheet,patch=a.tube,a.box,a.pod,a.sheet,a.patch
    uv=a.paint_uv
    for s,L in ((-1,"L"),(1,"R")):
        for R,y in (("F",-.310),("R",- .779)):
            z=.821 if R=="F" else .83
            x=s*a.side_x(y,z)
            rot=Matrix.Rotation(s*.055,3,"Z")
            key=f"door_{R}{L}"
            box(key,"trim",(x+s*.001,y,z),(.019,.141,.035),.013,rot)
            box(key,"trim",(x+s*.012,y+.028,z+.003),(.019,.089,.017),.006,rot)
            a.lathe(key,"metal_bright",(x+s*.019,y-.049,z),(s,0,0),
                    [(0,.010),(.002,.009),(.003,.001)],14)
        for y in (.643,1.022):
            z=a.profile(a.BELT,y)-.066
            x=s*a.side_x(y,z)
            if y>1:
                pod("body","lamp_indicator",(x+s*.001,y,z),(.008,.043,.014),24,9)
        if s>0:
            cy=-1.646
            cz=.793
            seam=[]
            for i in range(53):
                t=a.TAU*i/52
                y=cy+.062*cos(t)
                z=cz+.054*sin(t)
                seam.append((a.side_x(y,z)+.002,y,z))
            tube("body","trim",seam,.0015,6,False)

        key="mirror_"+L
        tube(key,"trim",[(s*.742,.655,.965),(s*.786,.638,.986),(s*.843,.601,1.013)],(.032,.030,.024),10)
        def mirror_shell(u,v):
            theta=a.TAU*u
            r=sin(a.PI*v)
            return s*(.842+.099*r*cos(theta)),.573+.071*cos(a.PI*v)-s*.008*r*cos(theta),1.013+.054*r*sin(theta)
        sheet(key,"paint",mirror_shell,30,20,lambda u,v:uv(key,u,v),flip=s<0)
        pod(key,"trim",(s*.847,.514,1.015),(.095,.017,.049),32,12)
        pod(key,"mirror",(s*.847,.500,1.015),(.082,.007,.039),34,10)

        x,y,z=a.PIVOTS["wiper_"+L]
        key="wiper_"+L
        a.lathe(key,"trim",(x,y,z),(0,-.13,1),[(-.005,.012),(.007,.012),(.013,.010),(.016,.001)],18)
        end=(.008 if s>0 else -.405,.800 if s>0 else .813,.965)
        tube(key,"metal_dark",[(x,y,z+.014),(x-.037,y-.035,z+.022),end],(.007,.005,.0035),8)
        tube(key,"trim",[(end[0]-.206,end[1]-.053,end[2]+.045),end,(end[0]+.208,end[1]+.033,end[2]-.018)],
             (.003,.006,.004),7)
        tube(key,"metal_dark",[(end[0]-.163,end[1]-.091,end[2]+.040),(end[0],end[1]-.013,end[2]+.008),
                                (end[0]+.149,end[1]+.052,end[2]-.026)],.0038,6)
        for bx in (s*.59,):
            xx,yy,zz=a.deck(bx,1.962,"bonnet")
            a.lathe("bonnet","metal_bright",(xx,yy,zz),(0,.08,1),[(0,.024),(.005,.024),(.007,.016),(.008,.001)],27)
            tube("bonnet","metal_bright",[(xx-.010,yy-.007,zz+.009),(xx+.012,yy+.001,zz+.011)],.0024,6)
        xx,yy,zz=a.deck(s*.33,.993,"bonnet")
        box("bonnet","trim",(xx,yy,zz+.005),(.023,.025,.012),.003)
        for j in range(5):
            yy=1.26+j*.078
            xx,yy,zz=a.deck(s*.66,yy,"bonnet")
            rot=Matrix.Rotation(.11*s,3,"Y")@Matrix.Rotation(-.12*s,3,"Z")
            box("bonnet","trim",(xx,yy,zz+.001),(.185,.041,.009),.007,rot)
            box("bonnet","metal_dark",(xx,yy-.017,zz+.008),(.175,.013,.014),.004,rot)
        for ay in (-.83,.83):
            box("underbody","metal_dark",(s*.797,ay,.222),(.04,.066,.026),.003)

    for key,ylo,yhi,span,maxheight in (("bonnet",1.071,1.635,.273,.084),("body",-.408,-.037,.183,.047)):
        ishood=key=="bonnet"
        def zbase(x,y):
            return a.deck(x/.81,y,"bonnet")[2] if ishood else a.roof_height(x,y)+.0024
        def scoop(u,v):
            y=a.mix(ylo,yhi,v)
            x=a.mix(-1,1,u)*span*(.81+.19*v)
            h=maxheight*a.smooth(0,.88,v)*(.75+.25*(1-(2*u-1)**4))
            edge=max(0,1-abs(2*u-1)**(5 if ishood else 4))
            return x,y,zbase(x,y)+h*edge**(.37 if ishood else .64)
        sheet(key,"paint",scoop,39,26,lambda u,v:uv("scoop",u,v*.62 if ishood else .66+v*.30))
        yf=yhi-.006
        def duct(u,v):
            x,y,z=scoop(u,1)
            bottom=zbase(x,yf)+.001
            depth=.093 if ishood else .032
            return x,yf-depth-.012*v,a.mix(bottom,z-.006,v)
        sheet(key,"trim",duct,24,7)
        if ishood:
            def inner_roof(u,v):
                x,y,z=scoop(u,1)
                return x,y-.093*v,z-.004-.014*v
            sheet(key,"metal_dark",inner_roof,27,6,flip=True)
            for s in (0,1):
                sheet(key,"trim",lambda u,v:(inner_roof(s,u)[0],inner_roof(s,u)[1],
                      a.mix(zbase(inner_roof(s,u)[0],inner_roof(s,u)[1]),inner_roof(s,u)[2],v)),
                      12,3,flip=s>0)
        for j in range(1,6):
            pt=duct(j/6,.71)
            tube(key,"metal_dark",[(pt[0],pt[1]-.003,zbase(pt[0],yf)+.006),pt],.0040,6)
        points=[scoop(i/34,1) for i in range(35)]
        tube(key,"trim",points,.0043 if ishood else .0022,7)
        if not ishood:
            for u in (0,1):
                tube(key,"trim",[scoop(u,i/29) for i in range(30)],.0019,5)
    for x,y,length in ((-.268,-.847,.385),(.187,-1.024,.259)):
        z=a.roof_height(x,y)+.0015
        a.lathe("body","trim",(x,y,z),(0,0,1),[(0,.014),(.012,.013),(.023,.007),(.024,.002)],18)
        tube("body","metal_dark",[(x,y,z+.021),(x-.019,y-.078,z+length*.55),(x-.034,y-.126,z+length)],
             (.004,.0029,.0012),7)
    for s in (-1,1):
        def endplate(u,v,inner=False):
            y=a.mix(-2.105,-1.640,u)
            z=a.mix(1.167+.016*sin(a.PI*u),1.241+.011*sin(a.PI*u),v)-.037*u*u
            x=s*(.685+.009*sin(a.PI*u)-(.016 if inner else 0))
            return x,y,z
        sheet("wing","paint",endplate,20,8,lambda u,v:uv("wing",u,.77+.10*v+.11*(s>0)),flip=s<0)
        sheet("wing","paint",lambda u,v:endplate(u,v,True),20,8,
              lambda u,v:uv("wing",u,.59+.08*v+.086*(s>0)),flip=s>0)
        for v in (0,1):
            tube("wing","trim",[endplate(i/25,v) for i in range(26)],.0039,7)
        for u in (0,1):
            tube("wing","trim",[endplate(u,0),endplate(u,.50),endplate(u,1)],.0039,7)
        x=s*.421
        feet=[]
        for y in (-1.988,-1.722):
            xx,yy,zz=a.boot_loft(x,y)
            feet.append((yy,zz))
            box("wing","trim",(xx,yy,zz+.004),(.104,.119,.010),.003)
            box("wing","metal_dark",(xx,yy,zz+.012),(.094,.108,.014),.005)
            for dx,t in ((-.033,-.038),(.033,.038)):
                a.lathe("wing","metal_bright",(xx+dx,yy+t,zz+.019),(0,0,1),
                        [(0,.0052),(.005,.0052),(.005,.001)],8)
        re,fr=feet
        pts=[(x,re[0]-.043,re[1]+.015),(x,fr[0]+.038,fr[1]+.015),
             (x,-1.737,1.172),(x,-1.811,1.209),(x,-1.962,1.194),(x,-2.001,1.153)]
        patch("wing","metal_dark",pts,(-s*.019,0,0))
        tube("wing","metal_dark",pts+[pts[0]],.0044,7)
    def foil(u,v):
        x=a.mix(-.683,.683,u)
        theta=a.TAU*v
        y=-1.880+.195*cos(theta)
        z=1.202+.023*sin(theta)-.030*cos(theta)+.009*(x/.683)**2
        return x,y,z
    sheet("wing","paint",foil,40,26,lambda u,v:uv("wing",1-u,.53*v),flip=True)
    for s,y in ((1,1.996),(1,-2.165)):
        x=s*.48
        sign=1 if y>0 else -1
        node="bumper_F" if y>0 else "bumper_R"
        tube(node,"lamp_indicator",[(x+.035,y,.30),(x+.058,y+sign*.064,.274),
                 (x+.026,y+sign*.089,.244),(x-.006,y+sign*.078,.252),(x-.011,y+sign*.039,.281),
                 (x+.030,y,.30)],.008,8)
    for key,(x,y,z) in a.PIVOTS.items():
        if not key.startswith("flap_"):
            continue
        def sk(u,v):
            return x+a.mix(-.116,.116,u),y-.048*(1-v)**2-.013*sin(a.PI*u),a.mix(.067,.366,v)
        sheet(key,"flap",sk,17,11,flip=x<0,wear=.45)
        sheet(key,"flap",lambda u,v:(sk(u,v)[0],sk(u,v)[1]-.006,sk(u,v)[2]),13,10,flip=x>0)
        for d in (-.084,0,.084):
            a.lathe(key,"metal_bright",(x+d,y-.014,.335),(0,-1,0),[(0,.006),(.004,.006),(.004,.001)],10)

def lamps(a):
    box,pod,lathe,sheet,tube=a.box,a.pod,a.lathe,a.sheet,a.tube
    def rear_closeout(u,v):
        x=a.mix(-.771,.771,u)
        return x,a.tail_plan(x)+.028,a.mix(.641,a.tail_edge_height(x)-.003,v)
    sheet("body","trim",rear_closeout,48,12)
    def front_closeout(u,v):
        x=a.mix(-.762,.762,u)
        return x,a.front_plan(x)-.031,a.mix(.675,a.nose_edge_height(x)-.003,v)
    sheet("body","trim",front_closeout,39,8,flip=True)

    for s in (-1,1):
        def head(u,v,d):
            t=a.mix(0,1,u)
            shape=(math.sin(math.pi*u)*math.sin(math.pi*v))**.48
            x=s*a.mix(.385,.756,t)
            y=a.front_plan(x)+d+.0035*shape
            z=a.mix(.682,a.nose_edge_height(x)-.004,v)
            return x,y,z
        sheet("body","trim",lambda u,v:head(u,v,-.024),24,12,flip=s>0)
        bounds=[head(i/32,0,-.002) for i in range(33)]+[head(1,i/10,-.002) for i in range(1,11)]
        bounds+=[head(i/32,1,-.002) for i in reversed(range(32))]+[head(0,i/10,-.002) for i in reversed(range(10))]
        tube("lamps","trim",bounds,.0035,7)
        for lo,hi,mat in ((.028,.405,"lamp_head"),(.419,.725,"lamp_head"),(.748,.981,"lamp_indicator")):
            if mat=="lamp_head":
                sheet("lamps","lamp_reflector",lambda u,v:head(a.mix(lo,hi,u),a.mix(.11,.90,v),-.040),
                      9,5,flip=s>0)
                x,y,z=head((lo+hi)/2,.48,-.046)
                ax=(s*.32,1,0)
                lathe("lamps","lamp_reflector",(x,y,z),ax,[(-.021,.003),(-.015,.023),(-.001,.041),
                                                          (.018,.051),(.021,.056)],29)
                lathe("lamps","lamp_head",(x,y,z),ax,[(-.010,.004),(.004,.006),(.017,.006),
                                                     (.022,.003),(.023,.001)],15)
                for n in range(7):
                    u=a.mix(lo+.009,hi-.009,n/6)
                    tube("lamps","lamp_reflector",
                         [head(u,a.mix(.14,.86,k/4),-.016) for k in range(5)],.00064,4)
            else:
                sheet("lamps",mat,lambda u,v:head(a.mix(lo,hi,u),a.mix(.10,.89,v),-.018),12,7,flip=s>0)
                for n in range(8):
                    u=a.mix(lo+.007,hi-.007,n/7)
                    tube("lamps",mat,[head(u,.112,-.012),head(u,.88,-.011)],.0012,5)
        sheet("lamps_glass","lamp_glass",lambda u,v:head(u,v,.002),30,12,flip=s>0)

        def tail(u,v,d):
            x=s*a.mix(.254,.760,u)
            y=a.tail_plan(x)-d
            z=a.mix(.657,a.tail_edge_height(x)-.004,v)
            return x,y,z
        sheet("lamps","trim",lambda u,v:tail(u,v,0),32,12,flip=s<0)
        for lo,hi,low,high,mat in ((.011,.34,.095,.89,"lamp_tail"),(.35,.68,.10,.91,"lamp_brake"),
                                    (.69,.967,.11,.44,"lamp_reverse"),(.69,.983,.47,.91,"lamp_indicator")):
            sheet("lamps",mat,lambda u,v:tail(a.mix(lo,hi,u),a.mix(low,high,v),.006),16,10,flip=s<0)
            for n in range(13):
                u=a.mix(lo+.003,hi-.003,n/12)
                tube("lamps",mat,[tail(u,low,.009),tail(u,high,.009)],.0019,6)
        sheet("lamps_glass","lamp_glass",lambda u,v:tail(u,v,.018),31,11,flip=s<0)
    sheet("body","paint",lambda u,v:((u-.5)*.509,a.tail_plan((u-.5)*.509)-.002,
                                                     a.mix(.657,a.tail_edge_height((u-.5)*.509)-.004,v)),22,10,
          lambda u,v:a.paint_uv("rear_insert",u,v),flip=False)
    tube("body","trim",[(x,a.tail_plan(x)-.004,.656) for x in (-.253,-.126,0,.126,.253)],.0031,7)
    def upper_grille(u,v,d):
        x=a.mix(-.384,.384,u)
        return x,a.front_plan(x)+d,a.mix(.681,a.nose_edge_height(x)-.005,v)
    sheet("body","trim",lambda u,v:upper_grille(u,v,-.009),33,9,flip=True)
    for j in range(7):
        v=.131+j*.118
        sheet("body","metal_dark",lambda u,t:upper_grille(u,v+(t-.5)*.035,
                                                          -.006+.006*math.sin(math.pi*t)),
              24,2,flip=True)
    stamp=[(-.025,2.137,.747),(-.012,2.139,.769),(.018,2.139,.769),(.028,2.137,.755),
           (.015,2.139,.755),(.010,2.140,.761),(-.007,2.140,.761),(-.015,2.140,.747),
           (-.007,2.140,.733),(.012,2.140,.733),(.016,2.139,.741),(.028,2.137,.741),
           (.020,2.139,.725),(-.012,2.139,.725)]
    patch=a.patch
    patch("body","metal_bright",stamp,(0,-.005,0))

    for x in (-.467,-.156,.156,.467):
        outer=abs(x)>.3
        z=.575 if outer else .553
        y=2.173 if outer else 2.177
        r=.123 if outer else .135
        ax=(.082*x,1,.04)
        tube("bumper_F","metal_dark",[(x,y-.114,.384),(x,y-.051,.468),(x,y-.022,z)],(.018,.015,.013),8)
        lathe("lamps","trim",(x,y,z),ax,[(-.082,.032),(-.078,.072),(-.060,r*.77),(-.034,r*.94),
                                       (.035,r),(.047,r),(.056,r*.935),(.037,r*.902)],53)
        lathe("lamps","lamp_reflector",(x,y,z),ax,[(-.039,.011),(-.037,r*.19),(-.026,r*.43),
                                                 (-.010,r*.65),(.018,r*.83),(.043,r*.920)],47)
        for j in range(18):
            t=a.TAU*j/18
            tube("lamps","metal_bright",[(x-r*.35*cos(t),y-.03,z+r*.35*sin(t)),
                                    (x-r*.67*cos(t),y-.002,z+r*.67*sin(t)),
                                    (x-r*.891*cos(t),y+.042,z+r*.891*sin(t)) ],.0009,4)
        lathe("lamps","lamp_drive",(x,y,z),ax,[(-.039,.006),(-.001,.011),(.017,.010),(.028,.005),(.030,.001)],21)
        lathe("lamps_glass","lamp_glass",(x,y,z),ax,[(.046,r*.937),(.051,r*.84),(.058,r*.70),
                                                   (.065,r*.42),(.068,.001)],49)
        tube("lamps","metal_bright",[(x-.031,y+.047,z-r*.91),(x+.017,y+.046,z-r*.914)],.0024,5)
    def plate(node,y,z,w,h):
        front=y>0
        box(node,"trim",(0,y-(.009 if front else -.009),z),(w+.01,.017,h+.012),.005)
        sheet(node,"plate",lambda u,v:((u-.5)*w,y,(v-.5)*h+z),6,4,
              lambda u,v:(1-u if front else u,a.mix(.54,.99,v) if front else a.mix(.02,.47,v)),flip=front)
    plate("bumper_F",2.150,.253,.378,.083)
    plate("bumper_R",-2.238,.543,.400,.095)


def wheels(a):
    box,lathe,tube,patch=a.box,a.lathe,a.tube,a.patch
    for name,(x,y,z) in a.PIVOTS.items():
        if not name.startswith("wheel_"):
            continue
        c=(x,y,z)
        s=1 if x>0 else -1
        axis=(s,0,0)
        brake=name.replace("wheel_","caliper_")
        for k in range(5):
            t=a.TAU*k/5+.17
            c2=(x+s*.058,y+.048*a.cos(t),z+.048*a.sin(t))
            lathe(name,"metal_dark",c2,axis,[(0,.015),(.009,.015),(.014,.012),(.014,.001)],16)
            lathe(name,"metal_bright",c2,axis,[(.012,.011),(.021,.011),(.025,.008),(.025,.001)],6)
        lathe(name,"metal_bright",c,axis,[(.071,.026),(.077,.027),(.084,.023),(.086,.001)],22)
        lathe(name,"metal_dark",c,axis,[(.085,.017),(.088,.015),(.089,.001)],21)
        lathe(name,"disc",c,axis,[(.006,.047),(.012,.120),(.016,.138),(.018,.174),(.014,.185),
                               (-.011,.185),(-.017,.174),(-.021,.088),(.006,.047)],52)
        lathe(name,"metal_bright",c,axis,[(.021,.132),(.025,.137),(.026,.170),(.020,.183)],52)
        for k in range(23):
            theta=a.TAU*k/23
            c2=(x+s*.018,y+.154*a.cos(theta),z+.154*a.sin(theta))
            lathe(name,"metal_dark",c2,axis,[(0,.0036),(.002,.0038),(.003,.0008)],6)
            t=theta+.049
            c3=(x+s*.020,y+.171*a.cos(t),z+.171*a.sin(t))
            lathe(name,"metal_dark",c3,axis,[(0,.0036),(.002,.0038),(.003,.0008)],6)
        theta=.42
        valve=[(x+s*d,y+r*a.cos(theta),z+r*a.sin(theta)) for d,r in
               ((.084,.203),(.079,.193),(.076,.178))]
        tube(name,"metal_bright",valve,(.006,.004,.004),8)
        tube(name,"trim",valve[1:],.0045,8)
        for i in range(50):
            t=i*a.TAU/50
            for j,(v,w,rr) in enumerate(((-.065,.038,.319),(-.025,.033,.324),(.019,.036,.324),(.063,.041,.319))):
                theta=t+.020*(j-1.5)+.010*(i%2)
                dt=.041 if j in (1,2) else .045
                def pt(wx,ang,root=False):
                    r=rr-(.008 if root else 0)-.006*(abs(v+wx)/.089)**3
                    return (x+v+wx,y+r*a.cos(ang),z+r*a.sin(ang))
                # Angled grooves and alternating central bridges break up the shoulder.
                pts=[pt(-w/2,theta-dt,True),pt(w/2,theta-dt*.70,True),pt(w/2,theta+dt*.84,True),
                     pt(w*.15,theta+dt,True),pt(-w/2,theta+dt*.61,True),
                     pt(-w*.46,theta-dt*.83),pt(w*.46,theta-dt*.55),pt(w*.46,theta+dt*.71),
                     pt(w*.15,theta+dt*.85),pt(-w*.46,theta+dt*.49)]
                fs=[(5,6,7,8,9)]
                fs.extend((k,(k+1)%5,(k+1)%5+5,k+5) for k in range(5))
                a.mesh(name,"tyre",pts,[f[::-1] for f in fs],wear=.34,smooth_faces=False)
        cy=y+(.138 if y<0 else -.139)
        rot=Matrix.Rotation(-.39 if y<0 else .35,3,"X")
        box(brake,"caliper",(x+s*.009,cy,z+.101),(.086,.097,.112),.015,rot)
        box(brake,"caliper",(x+s*.044,cy,z+.111),(.026,.063,.091),.008,rot)
        for rz in (.069,.122):
            lathe(brake,"metal_bright",(x+s*.057,cy,z+rz),axis,[(0,.010),(.006,.010),(.009,.001)],12)
        tube(brake,"metal_dark",[(x-s*.059,y,.265),(x-s*.065,y,.382),(x-s*.141,y-.015,.512)],(.046,.047,.026),12)
        dx=x-s*.147
        tube(brake,"metal_dark",[(dx,y-.015,.367),(dx-s*.031,y-.055,.573),(dx-s*.051,y-.074,.698)],
             (.032,.031,.022),14)
        tube(brake,"metal_bright",[(dx-s*.026,y-.05,.555),(dx-s*.055,y-.080,.753)],.012,11)
        helix=[]
        for i in range(129):
            t=i/128
            ang=a.TAU*7*t
            helix.append((dx-s*a.mix(.025,.048,t)+.047*a.cos(ang),y-.059+.047*a.sin(ang),a.mix(.541,.731,t)))
        tube(brake,"caliper",helix,.007,7)
        h=(x-s*.061,y,.272)
        for dy in (-.168,.159):
            tube("underbody","metal_dark",[h,(x-s*.210,y+dy*.71,.251),(x-s*.416,y+dy,.264)],(.020,.024,.026),9)
        tube("underbody","metal_bright",[(x-s*.094,y,.340),(x-s*.438,y-.079,.329)],.018,11)

def chassis(a):
    box,tube,lathe,sheet=a.box,a.tube,a.lathe,a.sheet
    box("underbody","underbody",(0,.010,.233),(1.34,3.41,.105),.048)
    box("underbody","metal_dark",(0,1.636,.208),(1.035,.739,.094),.034)
    box("underbody","metal_bright",(0,1.590,.190),(.901,.674,.035),.015)
    for s in (-1,1):
        for y in (-1.275,1.275):
            def wheelhouse(u,v):
                theta=math.pi*a.mix(-.12,1.12,u)
                return s*a.mix(.537,.784,v),y+.367*a.cos(theta),.324+.381*a.sin(theta)
            sheet("underbody","trim",wheelhouse,31,5,flip=s>0)
            def well_wall(u,v):
                theta=math.pi*a.mix(-.12,1.12,u)
                r=.36*v
                return s*.535,y+r*a.cos(theta),.323+r*a.sin(theta)
            sheet("underbody","underbody",well_wall,22,5,flip=s<0)
    tube("underbody","metal_dark",[(.181,1.389,.287),(.21,.49,.241),(.009,-.32,.236),
                                   (-.218,-1.182,.24),(-.418,-1.814,.277)],(.032,.037,.037,.036,.041),12)
    box("underbody","metal_dark",(-.445,-1.855,.268),(.241,.431,.151),.057)
    lathe("underbody","metal_bright",(-.487,-2.16,.252),(.13,-1,.027),
          [(-.17,.040),(-.111,.043),(.040,.044),(.056,.043),(.059,.038),(.038,.034),(-.121,.034)],39)
    lathe("underbody","trim",(-.487,-2.16,.252),(.13,-1,.027),[(-.128,.005),(-.127,.035),(.042,.035)],30)


def cockpit(a):
    box,pod,tube,lathe,sheet,patch=a.box,a.pod,a.tube,a.lathe,a.sheet,a.patch
    # Flocked top, padded edge above the footwells and a separate driver binnacle.
    def dash(u,v):
        t=2*u-1
        x=.725*t
        y=a.mix(.291,.854,v)-.029*abs(t)**3
        z=a.profile([(0,.896),(.18,.953),(.41,.969),(.72,.940),(1,.911)],v)-.041*abs(t)**6
        return x,y,z
    sheet("interior","dash",dash,47,23)
    def scuttle(u,v):
        x=.730*(2*u-1)
        y=a.mix(.809,.896,v)-.015*abs(2*u-1)**5
        z=.912+.013*sin(math.pi*v)+.005*(1-(2*u-1)**2)
        return x,y,z
    sheet("interior","trim",scuttle,36,9)
    def dashboard_face(u,v):
        x,y,z=dash(u,0)
        return x,y+.069*(1-v)**2,a.mix(.664,z,v)-.025*abs(u-.5)
    sheet("interior","dash",dashboard_face,42,15)
    tube("interior","trim",[dash(i/60,1) for i in range(61)],.008,9)
    def seam(u):
        x,y,z=dash(u,.139)
        return x,y,z+.0019
    tube("interior","suede",[seam(i/68) for i in range(69)],.0018,6)
    for j in range(62):
        u=.023+j*.0156
        x,y,z=seam(u)
        tube("interior","fabric",[(x-.0036,y+.003,z),(x+.0023,y+.007,z+.0003)],.00057,4)
    box("interior","dash",(0,.382,.723),(1.23,.156,.154),.037)
    box("interior","dash",(0,-.142,.475),(.244,1.044,.308),.026)
    box("interior","interior",(0,-.112,.634),(.186,.862,.043),.010)
    box("interior","dash",(-.290,.286,.788),(.425,.040,.121),.016)
    box("interior","trim",(-.278,.263,.789),(.102,.015,.022),.005)

    def cowl(u,v):
        x=.352+.194*(2*u-1)
        shoulder=max(0,1-abs(2*u-1)**5)
        y=a.mix(.264,.458,v)-.015*shoulder*sin(math.pi*v)
        z=.969+.125*shoulder*(1-.66*v)+.019*sin(math.pi*v)
        return x,y,z
    sheet("interior","dash",cowl,32,18)
    for s in (0,1):
        sheet("interior","dash",lambda u,v:(cowl(s,u)[0],cowl(s,u)[1],a.mix(.907,cowl(s,u)[2],v)),
              15,6,flip=s>0)
    tube("interior","suede",[cowl(i/45,0) for i in range(46)],.0054,9)
    box("interior","trim",(.352,.332,.998),(.352,.047,.180),.023)

    def dial(name,key,r):
        center=Vector(a.PIVOTS[name])
        up=a.DIAL_ROT@Vector((0,0,1))
        right=Vector((1,0,0))
        axis=a.DIAL_ROT@Vector((0,-1,0))
        lathe("interior","metal_dark",center,axis,[(-.011,r*1.11),(.001,r*1.10),(.005,r*1.03),
                                                  (.004,r*.95),(-.008,r*.91)],42)
        def face(u,v):
            t=a.TAU*u
            return center+right*(v*r*a.cos(t))+up*(v*r*a.sin(t))-axis*.005
        sheet("interior","dash",face,44,7,
              lambda u,v:a.dash_uv(key,.5+.489*v*a.cos(a.TAU*u),.5+.489*v*a.sin(a.TAU*u)),flip=True)
        theta=math.radians(225)
        tip=right*a.cos(theta)+up*a.sin(theta)
        wing=right*-a.sin(theta)+up*a.cos(theta)
        points=[center+tip*(r*.89)+axis*.006,
                center+tip*(r*.24)+wing*.00145+axis*.006,
                center-tip*(r*.26)+wing*.00245+axis*.008,
                center-tip*(r*.26)-wing*.00245+axis*.008,
                center+tip*(r*.24)-wing*.00145+axis*.006]
        patch(name,"harness",points,axis*.0012)
        lathe(name,"metal_dark",center,axis,[(.005,.0052),(.009,.0055),(.012,.0038),(.012,.001)],17)

    dial("needle_rpm","rpm",.050)
    dial("needle_speed","speed",.044)
    for j in range(9):
        x=.278+.018*j
        mat="caliper" if j>=6 else ("harness" if j>=3 else "metal_bright")
        lathe("interior",mat,(x,.260,1.081),(0,-1,0),[(0,.0034),(.002,.0034),(.003,.001)],9)

    def applique(key,x,y,z,w,h):
        sheet("interior","dash",lambda u,v:(x+(u-.5)*w,y,z+(v-.5)*h),8,4,
              lambda u,v:a.dash_uv(key,u,v))
    for x in (-.68,-.487,-.10,.032,.674):
        box("interior","trim",(x,.273,.850),(.104,.039,.055),.008)
        for j in range(5):
            xx=x-.039+j*.0195
            tube("interior","metal_dark",[(xx,.251,.829),(xx,.251,.872)],.0018,6)
        for j in range(3):
            z=.833+j*.015
            tube("interior","trim",[(x-.049,.249,z),(x+.049,.249,z)],.0023,6)
        box("interior","metal_dark",(x,.244,.848),(.023,.008,.007),.002)

    switch_x=.051
    box("interior","metal_dark",(switch_x,.302,.892),(.222,.066,.098),.011)
    applique("switches",switch_x,.267,.894,.202,.073)
    for i in range(6):
        x=switch_x-.0875+i*.035
        box("interior","trim",(x,.263,.881),(.017,.007,.013),.002)
        tube("interior","metal_bright",[(x,.257,.880),(x,.234,.892)],.0028,7)
        if i in (0,2,5):
            lathe("interior","caliper",(x,.263,.916),(0,-1,0),[(0,.0034),(.002,.0034),(.002,.001)],9)
    for key,x,y,z,w,h in (("trip",.036,.403,1.003,.206,.077),("radio",-.380,.298,.939,.164,.070)):
        box("interior","trim",(x,y+.023,z),(w+.014,.052,h+.015),.011)
        applique(key,x,y-.004,z,w,h)
        for j in range(5):
            box("interior","metal_dark",(x-.061+.031*j,y-.009,z-h*.34),(.018,.009,.011),.002)

    tube("interior","cage",[(-.620,.642,.439),(.620,.642,.439)],.018,10)
    for x in (.226,.362,.468):
        tube("interior","metal_dark",[(x,.578,.663),(x,.561,.499),(x,.505,.437)],(.009,.011,.010),9)
        box("interior","metal_bright",(x,.495,.440),(.063,.028,.092),.007,Matrix.Rotation(-.38,3,"X"))
        for j in range(4):
            tube("interior","trim",[(x-.023,.478,.410+j*.017),(x+.023,.478,.410+j*.017)],.0018,5)
    for x,y,b,h in ((.019,.063,.608,.801),(.104,-.177,.589,.769)):
        tube("interior","metal_bright",[(x,y,b),(x+.006,y-.023,b+.06),(x+.012,y-.055,h)],(.010,.009,.008),10)
        if x<.03:
            pod("interior","suede",(x+.012,y-.055,h),(.028,.027,.031),16,10)
        else:
            tube("interior","suede",[(x+.011,y-.050,h-.037),(x+.012,y-.055,h+.006)],.011,10)
    for s in (-1,1):
        x=s*.366
        box("interior","metal_dark",(x,-.486,.337),(.391,.567,.100),.019)
        def seat(u,v):
            t=a.mix(-1,1,u)
            hh=(1-abs(t)**5)*math.sin(math.pi*v)
            return x+.207*t,a.mix(-.205,-.731,v),.399+.076*abs(t)**5+.043*hh
        sheet("interior","fabric",seat,25,24,flip=True)
        def seatback(u,v):
            t=a.mix(-1,1,u)
            w=a.profile([(0,.218),(.39,.172),(.63,.211),(.85,.182),(1,.127)],v)
            xx=x+w*t
            y=a.mix(-.704,-.935,v)+.073*abs(t)**3-.025*math.sin(math.pi*v)
            z=a.mix(.427,1.137,v)-.035*abs(t)**4
            return xx,y,z
        sheet("interior","fabric",seatback,30,31,flip=True)
        sheet("interior","interior",lambda u,v:(seatback(u,v)[0],seatback(u,v)[1]-.04,seatback(u,v)[2]),28,25)
        for side in (-1,1):
            tube("interior","fabric",[(x+side*.186,-.674,.435),(x+side*.209,-.539,.488),
                                      (x+side*.193,-.308,.472),(x+side*.164,-.217,.443)],.025,10)
            tube("interior","fabric",[seatback(.05 if side<0 else .95,i/25) for i in range(26)],.019,9)
            sy=x+side*.091
            pts=[(sy,-.970,1.027),(sy,-.864,.998),(sy,-.785,.896),(sy,-.707,.780),(sy,-.640,.578)]
            strap(a,"interior","harness",pts,.045)
            box("interior","metal_dark",(sy,-.706,.768),(.054,.018,.038),.004)
            strap(a,"interior","harness",[(x+side*.167,-.499,.480),(x+side*.107,-.525,.513),
                                           (x+side*.011,-.551,.508)],.051)
        pod("interior","metal_bright",(x,-.551,.514),(.025,.019,.027),16,9)
        island="doorcard_l" if s<0 else "doorcard_r"
        def door_card(u,v):
            y=a.mix(-.671,.560,u)
            z=a.mix(.421,.845,v)+.022*(1-u)*v
            x=s*(.728-.043*sin(math.pi*u)*sin(math.pi*v)-.015*v**6)
            return x,y,z
        sheet("interior","paint",door_card,41,18,lambda u,v:a.paint_uv(island,u,v),flip=s>0)
        for v in (.11,.88):
            tube("interior","metal_dark",[door_card(i/36,v) for i in range(37)],.0036,6)
        for t in (.068,.261,.53,.77,.94):
            x0,y0,z0=door_card(t,.79)
            lathe("interior","metal_bright",(x0-s*.006,y0,z0),(-s,0,0),
                  [(0,.006),(.002,.006),(.002,.001)],9)
        strap(a,"interior","harness",[(s*.704,.118,.750),(s*.664,.072,.719),
                                       (s*.658,-.006,.699),(s*.695,-.066,.679)],.023)
        for y,z in ((.118,.75),(-.066,.679)):
            box("interior","metal_dark",(s*.696,y,z),(.014,.043,.041),.005)
            lathe("interior","metal_bright",(s*.686,y,z),(-s,0,0),[(0,.0055),(.004,.0053),(.004,.001)],9)
        tube("interior","cage",[(s*.661,.688,.348),(s*.639,.750,.799),(s*.576,.641,1.037),
                                (s*.532,.269,1.291),(s*.547,-.387,1.312),(s*.553,-.644,1.290)],
             .022,12)
        upright=Vector((s*.576,.641,1.037))
        header=Vector((s*.532,.269,1.291))
        padded=[upright.lerp(header,u) for u in (.015,.06,.50,.93,.97)]
        tube("interior","suede",padded,(.0245,.033,.033,.033,.0245),14)
        for u in (.18,.51,.84):
            base=upright.lerp(header,u)
            axis=header-upright
            lathe("interior","trim",base,axis,[(-.003,.0339),(.003,.0339)],16)
        tube("interior","cage",[(s*.553,-.644,1.290),(s*.624,-.676,1.074),(s*.681,-.663,.551),
                                (s*.685,-.649,.330)],.024,12)
        tube("interior","cage",[(s*.553,-.653,1.294),(s*.549,-1.067,1.274),(s*.649,-1.548,.428)],.022,11)
        tube("interior","cage",[(s*.652,.549,.432),(s*.659,.065,.570),(s*.672,-.612,.733)],.022,10)
        tube("interior","cage",[(s*.673,.543,.615),(s*.664,-.079,.534),(s*.679,-.648,.411)],.019,10)
    for y,z in ((-.651,1.293),(.268,1.292),(-.692,.748)):
        tube("interior","cage",[(-.552,y,z),(0,y,z+.016),(.552,y,z)],.023,12)
    tube("interior","cage",[(-.552,-.649,1.276),(.020,-.674,.842),(.667,-.697,.360)],.023,12)
    box("interior","dash",(0,.341,1.262),(.204,.043,.061),.014)
    box("interior","mirror",(0,.317,1.263),(.181,.008,.044),.008)
    tube("interior","trim",[(0,.362,1.32),(0,.346,1.269)],.011,9)
    box("interior","trim",(0,-1.564,.942),(.238,.038,.032),.004)
    box("lamps","lamp_brake",(0,-1.585,.942),(.204,.005,.012),.002)
    for j in range(9):
        v=.15+j*.073
        def filament(u,k):
            u=a.mix(.057,.943,u)
            edge=a.side_cabin(1,1,v)
            t=2*u-1
            return (t*edge[0],edge[1]-(.043+.022*v)*(1-t*t)+.0009,
                    edge[2]+(.015+.009*v)*(1-t*t)+.0045+(k-.5)*.0013)
        sheet("interior","metal_dark",filament,25,1,flip=False)
    bottle=(0,-1.278,.397)
    lathe("interior","lamp_brake",bottle,(1,0,0),[(-.208,.009),(-.184,.048),(-.147,.072),(.159,.072),
                                                (.188,.061),(.202,.029),(.205,.001)],36)
    for x in (-.124,.123):
        lathe("interior","metal_dark",(x,bottle[1],bottle[2]),(1,0,0),[(-.013,.074),(.013,.074)],27)
    tube("interior","metal_bright",[(-.246,-1.276,.407),(-.198,-1.267,.415)],.012,9)

    hub=Vector(a.PIVOTS["steering_wheel"])
    axis=Vector((-.018,-.925,.38)).normalized()
    side=Vector((1,0,0))
    up=axis.cross(side)
    if up.z<0:
        up=-up
    def rim(t,r=.160):
        return hub+side*r*a.cos(t)+up*r*a.sin(t)
    ring=[rim(i*a.TAU/90) for i in range(91)]
    tube("steering_wheel","suede",ring,.0145,11,False)
    for t in (math.pi*.055,math.pi*.945,math.pi*1.5):
        pts=[rim(t-.27,.042),rim(t-.057,.145),rim(t+.053,.152),rim(t+.27,.045)]
        patch("steering_wheel","metal_dark",pts,axis*.011)
        for r in (.084,.125):
            lathe("steering_wheel","trim",rim(t,r)+axis*.013,axis,[(0,.0048),(0,.001)],13)
    lathe("steering_wheel","metal_dark",hub,axis,[(-.129,.050),(-.024,.062),(.012,.056)],33)
    lathe("steering_wheel","trim",hub,axis,[(.004,.057),(.027,.054),(.031,.044),(.033,.001)],37)
    lathe("steering_wheel","metal_bright",hub,axis,[(.034,.020),(.037,.017),(.039,.001)],30)
    tube("steering_wheel","caliper",[rim(t) for t in (1.52,1.57,1.62)],.0152,10)
    for side_sign in (-1,1):
        angle=0 if side_sign>0 else math.pi
        grip=rim(angle)
        wrist=grip+Vector((side_sign*.024,-.074,-.024))
        sleeve_end=wrist+Vector((side_sign*.004,-.013,-.004))
        elbow=grip+Vector((side_sign*.086,-.314,-.112))
        forearm=[elbow,elbow.lerp(sleeve_end,.34),elbow.lerp(sleeve_end,.66),
                 elbow.lerp(sleeve_end,.85),sleeve_end]
        tube("hands","suit",forearm,(.049,.047,.042,.036,.031),15)
        sleeve_axis=(wrist-sleeve_end).normalized()
        lathe("hands","trim",wrist,sleeve_axis,[(-.021,.033),(-.017,.037),(-.007,.037),
                                               (.006,.034),(.009,.030),(.008,.027)],19)
        lathe("hands","fabric",wrist,sleeve_axis,[(-.0175,.0372),(-.015,.0372)],19)
        def glove(u,v,inset=0):
            angle=a.TAU*u
            x=side_sign*a.profile([(0,.024),(.31,.030),(.66,.018),(1,.003)],v)
            y=a.mix(-.074,.009,v)
            z=a.profile([(0,-.024),(.45,-.005),(.85,.006),(1,.008)],v)
            rx=a.profile([(0,.031),(.32,.033),(.61,.031),(.8,.025),(1,.008)],v)
            rz=a.profile([(0,.028),(.36,.037),(.67,.035),(.86,.026),(1,.005)],v)
            return grip+Vector((x+(rx+inset)*a.cos(angle),y,
                                z+(rz+inset)*a.sin(angle)))
        a.sheet("hands","suede",glove,28,20,flip=True)
        for j in range(3):
            k=.35+j*.145
            marks=[glove(a.mix(.17,.43,i/11) if side_sign>0 else a.mix(.08,.35,i/11),k,.0008)
                   for i in range(12)]
            tube("hands","fabric",marks,.00087,5)
        palm=grip+Vector((side_sign*.015,-.023,.004))
        for j in range(4):
            z=-.026+j*.016
            row=grip+Vector((side_sign*.008,.000,z))
            tube("hands","suede",[row+Vector((side_sign*.023,-.024,0)),
                  row+Vector((side_sign*.016,.014,.004)),row+Vector((-side_sign*.014,.019,.004)),
                  row+Vector((-side_sign*.025,.008,.000))],(.0075,.0080,.007,.0062),8)
            tube("hands","fabric",[row+Vector((side_sign*.027,-.020,.006)),
                                     row+Vector((side_sign*.024,.003,.009))],.0011,5)
        tube("hands","suede",[palm+Vector((-side_sign*.020,-.018,.012)),
                              grip+Vector((-side_sign*.026,-.012,.034)),
                              grip+Vector((-side_sign*.032,.007,.028))],(.012,.011,.009),9)


def strap(a,node,mat,pts,width):
    vs=[]
    for x,y,z in pts:
        vs.extend(((x-width/2,y,z),(x+width/2,y,z)))
    faces=[(i,i+1,i+3,i+2) for i in range(0,len(vs)-2,2)]
    a.mesh(node,mat,vs,faces,smooth_faces=True)

def crew(a):
    for name in ("crew_driver","crew_codriver"):
        x,y,z=a.PIVOTS[name]
        s=1 if x>0 else -1
        a.pod(name,"suit",(x,y+.005,.748),(.171,.106,.235),26,16)
        a.pod(name,"suit",(x,y+.008,.859),(.221,.105,.119),26,14)
        a.pod(name,"suit",(x,y+.02,.557),(.179,.114,.108),22,14)
        a.tube(name,"suit",[(x,y+.014,.896),(x,y+.022,1.030)],(.074,.071),15)
        head=(x,y+.063,1.085)
        def shell(theta,v,offset=0):
            p=math.pi*a.mix(.012,.986,v)
            crown=math.sin(p)**.85
            xf=math.sin(theta)
            yf=math.cos(theta)
            chin=.015*max(0,yf)**5*math.exp(-((v-.674)/.125)**2)
            return (head[0]+(.112+offset)*crown*xf,
                    head[1]+(.142+offset)*crown*yf+chin,
                    head[2]+(.131+offset)*math.cos(p)-.009*yf**3*math.sin(p))
        a.sheet(name,"helmet",lambda u,v:shell(a.TAU*u,v),46,32,flip=False)
        def face(u,v,scale,off):
            t=2*u-1
            theta=t*scale
            edge=abs(t)**2.8
            lo=.393+.020*edge
            hi=.620-.093*edge
            return shell(theta,a.mix(lo,hi,v),off)
        a.sheet(name,"trim",lambda u,v:face(u,v,1.39,.003),32,15,flip=False)
        a.sheet(name,"visor",lambda u,v:face(u,a.mix(.06,.937,v),1.32,.007),38,17,flip=False)
        for j in (-1,1):
            a.tube(name,"metal_dark",[shell(a.mix(.17,.56,i/15)*j,.729-.055*i/15,.006)
                                     for i in range(16)],.0039,6)
            a.tube(name,"trim",[shell(a.mix(.60,.87,i/15)*j,.173+.032*i/15,.0025)
                               for i in range(16)],.0023,6)
        for j in (-1,1):
            a.lathe(name,"metal_dark",(x+j*.115,y+.075,1.079),(j,0,0),[(0,.020),(.007,.019),(.010,.001)],17)
            ax=x+j*.168
            ex=x+j*.152
            ey=y+.178
            ez=.696
            hx=x+j*.124
            hy=.118 if s>0 else y+.296
            hz=1.094 if s>0 else .603
            pts=[(ax,y+.038,.895),(ax+j*.020,y+.112,.799),(ex,ey,ez),
                 (a.mix(ex,hx,.40),a.mix(ey,hy,.48),a.mix(ez,hz,.52)),(hx,hy,hz)]
            a.tube(name,"suit",pts,(.065,.058,.048,.044,.037),16)
            a.pod(name,"suede",(hx,hy+.015,hz),(.038,.050,.035),16,10)
            if s>0:
                for finger in range(4):
                    fz=hz-.028+finger*.014
                    a.tube(name,"suede",[(hx+j*.027,hy+.031,fz),(hx+j*.036,hy+.048,fz),
                                          (hx+j*.015,hy+.060,fz)],.007,7)
            seam=[(px+j*r*.78,py-.013,pz) for (px,py,pz),r in zip(pts,(.065,.058,.048,.044,.037))]
            a.tube(name,"fabric",seam,.0027,5)
            a.tube(name,"suit",[(x+j*.090,y+.056,.568),(x+j*.100,y+.211,.537),
                                (x+j*.112,y+.385,.495),(x+j*.117,y+.535,.381)],(.077,.078,.069,.050),16)
            a.pod(name,"suede",(x+j*.119,y+.59,.356),(.052,.102,.037),20,12)
            strap(a,name,"harness",[(x+j*.096,y+.012,.971),(x+j*.089,y+.095,.927),
                                     (x+j*.080,y+.112,.825),(x+j*.038,y+.106,.683)],.044)
            strap(a,name,"harness",[(x+j*.157,y+.065,.575),(x+j*.094,y+.132,.614),
                                     (x+j*.010,y+.130,.626)],.046)
        a.pod(name,"metal_dark",(x,y+.133,.627),(.034,.022,.035),16,10)
        a.tube(name,"trim",[(x-.104,y+.084,1.051),(x-.058,y+.178,1.039),(x+.005,y+.192,1.043)],.003,7)
        if s<0:
            a.box(name,"plate",(x,y+.344,.633),(.257,.187,.009),.003,Matrix.Rotation(.25,3,"X"))

