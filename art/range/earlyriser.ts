/** Dependable Early Riser. The four posts leave room to get the crates out round the engines. */
import { CAR_SPEC } from '../../src/contracts.ts';
import { type Press, type V, X, Y, Z, mul, plus, steps } from './press.ts';
import { pebble, thread, tau, PI, sin, cos } from './flint.ts';
import { body, black, chrome, dark, sides, tag } from './touring.ts';
import { pipe } from './motorcycle.ts';
import { circle, draw, finish, pitch, roll } from './dairy.ts';

const milk = 'milk', blue = 'blue', navy = 'navy', gold = 'gold', sign = 'print', brass = 'metal_brass', green = 'bottle', steel = 'steel';
const colours = {
  milk: finish([.981,.94,.801],.31,0,.64), blue: finish([.024,.156,.358],.32,0,.78), navy: finish([.009,.038,.107],.34,0,.43),
  print: { ...finish([1,1,1],.37,0,.5), textures: { color: 'print.webp' } }, gold: finish([.996,.534,.048],.37,0,.32),
  metal_brass: finish([.958,.576,.121],.27,1), metal_foil: finish([.791,.862,.877],.37,1), bottle: finish([.461,.723,.668],.18,0,.86),
  wing: finish([.023,.133,.121],.42), ginger: finish([.858,.343,.084],.84), cinnamon: finish([.374,.081,.019],.73),
  pink: finish([.865,.312,.277]), straw: finish([.736,.526,.268],.82), carton: finish([.41,.612,.551],.92),
};
const face: V = [0,.603,-1.942], front = mul(Z,-1);
const beak: V = [0,2.327,-.597];

function sunrise(p: Press, at: V, s: number, r: number) {
  p.lathe(body,sign,at,mul(X,s),[[0,r],[0,.0001]],p.count(28,16,8),([,y,z])=>
    [(910-s*(z-at[2])*102/r)/1024,(584-(y-at[1])*102/r)/1024]);
}

function coachwork(p: Press) {
  // The same destination blind reads outwards at each end of the roof.
  for (const f of sides) {
    const z = -.016+f*1.843;
    p.box(body,chrome,[0,1.947,z+.006*f],[1.154,.142,.025],.011);
    p.skin(body,sign,1,1,(u,v)=>[f*1.125*(u-.5),1.947+.123*(.5-v),z+.021*f],mul(Z,f),
      (_,u,v)=>[(118-108*v)/1024,(485+508*u)/1024]);
    if (p.lod<2) for (const s of sides) {
      const at: V = [s*.68,1.946,z];
      p.lathe(body,chrome,at,mul(Z,f),[[-.018,.042],[.012,.043],[.018,.033]],12);
      p.lathe(body,gold,at,mul(Z,f),[[.016,.034],[.032,.028],[.039,.001]],12);
    }
  }
  if (p.lod===2) return;
  // A single top-mounted wiper clears the bells below the glass.
  const mount: V = [.328,1.836,-1.699], joint: V = [.568,1.605,-1.724];
  p.box(body,navy,[.328,1.839,-1.677],[.158,.095,.069],.017);
  p.tube(body,chrome,mount,plus(mount,Z,-.025),.024,8,true);
  p.tube(body,steel,plus(mount,Z,-.021),joint,.011);
  p.tube(body,black,[.497,1.802,-1.698],[.648,1.382,-1.724],.012,6,true);
  p.tube(body,chrome,joint,plus(joint,Z,.023),.016,8,true);
  for (const s of sides) {
    for (const z of [-1.665,-.552])
      p.box(body,navy,[s*.796,.862,z],[.012,.316,.008]);
    for (const y of [.792,.967]) {
      p.box(body,chrome,[s*.805,y,-1.665],[.016,.037,.076],.005);
      p.tube(body,steel,[s*.819,y-.027,-1.665],[s*.819,y+.027,-1.665],.01,7,true);
    }
    p.box(body,black,[s*.797,.945,-.687],[.009,.056,.181],.004);
    p.box(body,navy,[s*.792,1.026,-1.099],[.021,.016,1.113]);
    sunrise(p,[s*.796,.95,-1.133],s,.058);
    for (const f of sides) for (const y of [.936,.964])
      p.box(body,blue,[s*.795,y,-1.133+f*.191],[.003,.009,.243]);
    if (!p.lod) for (const z of steps(8,-.53,.53))
      p.box(body,steel,[s*.802,.538,z-.014],[.011,.01,.063],.002);
  }
}

function cab(p: Press) {
  p.box(body,blue,[0,.714,-1.112],[1.576,.072,1.313],.026);
  p.box(body,blue,[0,.846,-1.742],[1.576,.401,.091],.036);
  p.box(body,blue,[0,.858,-.484],[1.565,.367,.106],.018);
  p.box(body,black,[0,1.017,-1.617],[1.517,.072,.19],.014);
  p.box(body,milk,[0,1.028,-1.72],[1.551,.046,.066],.012);
  p.box(body,blue,[0,.535,-1.652],[1.571,.43,.225],.053);
  p.box(body,chrome,[0,.328,-1.766],[1.615,.093,.14],.033);
  p.box(body,black,[0,.35,-1.833],[1.454,.026,.01]);
  p.box(body,milk,[0,1.385,-.458],[1.55,1.015,.075],.023);
  p.box(body,black,[0,1.502,-.501],[1.207,.587,.034],.012);
  p.box(body,milk,[0,1.946,-.016],[1.651,.143,3.686],.061);
  p.box(body,navy,[0,1.886,-.016],[1.669,.042,3.704],.014);
  p.box(body,milk,[0,.749,.67],[1.585,.033,2.269],.009);
  p.box(body,navy,[0,.704,.67],[1.152,.062,2.306],.008);
  p.box(body,blue,[0,.547,1.715],[1.585,.283,.179],.026);
  for (const s of sides) {
    p.lathe(body,dark,[s*.347,.518,1.816],Z,[[-.031,.123],[.003,.127],[.009,.094]],24);
    p.box(body,navy,[s*.552,1.733,1.723],[.396,.066,.067],.009);
    p.tube(body,blue,[s*.749,1.569,1.722],[s*.473,1.877,1.722],.03);
  }
  p.box(body,chrome,[0,.413,1.791],[1.591,.034,.031],.008);
  p.box(body,gold,[0,.646,1.81],[1.57,.021,.01]);
  p.skin('glass','glass',1,1,(u,v)=>[1.504*(u-.5),1.027+.858*v,-1.715+.051*v],front);
  for (const s of sides) {
    const x = s*.753;
    p.box(body,milk,[x,1.42,-1.694],[.068,.944,.077],.018,undefined,pitch(.06));
    p.box(body,black,[s*.72,1.448,-1.694],[.016,.852,.047],.006,undefined,pitch(.06));
    p.box(body,milk,[x,1.433,-.516],[.08,.933,.073],.012);
    p.skin('glass','glass',1,1,(u,v)=>[x,1.026+.85*v,-1.706+.046*v+u*(1.2-.046*v)],mul(X,s));
    p.box(body,black,[x,1.422,-1.372],[.037,.879,.033]);
    p.box(body,blue,[x,.841,-1.112],[.07,.276,1.258],.01);
    p.box(body,milk,[x,.95,-1.112],[.082,.139,1.239],.01);
    for (const y of [.811,.853]) p.box(body,gold,[s*.789,y,-1.113],[.008,.017,1.219]);
    p.box(body,chrome,[s*.812,.945,-.687],[.036,.034,.165],.012);
    p.tube(body,chrome,[x,1.135,-1.567],[s*.899,1.319,-1.579],.012);
    p.box(body,navy,[s*.9,1.384,-1.579],[.128,.188,.062],.027);
    p.box(body,'mirror',[s*.9,1.384,-1.546],[.109,.169,.008],.004);
    p.box(body,blue,[s*.77,.827,-.098],[.037,.141,.622],.009);
    for (const z of [-.375,1.723]) {
      p.box(body,blue,[x,1.328,z],[.068,1.179,.072],.016);
      p.box(body,gold,[s*.789,1.327,z],[.009,1.117,.015]);
      for (const h of [.822,1.812]) p.box(body,chrome,[x,h,z],[.083,.093,.086],.006);
    }
    p.box(body,navy,[s*.823,1.948,-.008],[.052,.223,3.638],.018);
    p.skin(body,sign,1,1,(u,v)=>[s*.85,1.946+.216*(.5-v),-.008-3.561*s*(u-.5)],mul(X,s),(_,u,v)=>[u,(2+158*v)/1024]);
    for (const f of sides) {
      const z = f*1.15, angles = steps(p.count(22,12,6),0,PI);
      const rise = f>0 ? .34 : .295;
      const curve = (a:number,r:number): V => [s*.792,rise+r*sin(a),z-r*cos(a)];
      p.skin(body,blue,angles,1,(a,v)=>v?[s*.792,.744,z-.397*cos(a)]:curve(a,.397),mul(X,s));
      p.skin(body,navy,angles,1,(a,v)=>plus(curve(a,.389),X,s*(.021-.247*v)),a=>[0,-sin(a),cos(a)]);
      p.skin(body,milk,angles,1,(a,v)=>plus(curve(a,.389+.031*v),X,s*.022),mul(X,s));
      if (!p.lod) thread(p,body,chrome,angles.map(a=>plus(curve(a,.425),X,s*.016)),.008,X);
    }
    p.box(body,blue,[s*.695,.46,0],[.184,.438,1.503],.025);
    p.box(body,navy,[s*.698,.277,0],[.206,.071,1.493],.012);
    p.box(body,gold,[s*.792,.598,0],[.017,.031,1.481]);
    if (p.lod < 2) for (const z of steps(8,-.53,.53))
      p.box(body,navy,[s*.788,.462,z],[.023,.153,.061],.009,undefined,pitch(.2));
  }
}

function alarm(p: Press) {
  const n = p.count(80,44,24);
  p.lathe(body,navy,face,front,[[-.241,.444],[-.216,.487],[-.019,.487],[.017,.462],[.013,.441]],n);
  if (p.lod<2) for (const z of [-.157,-.119]) p.lathe(body,chrome,face,front,[[z-.006,.486],[z,.495],[z+.008,.487]],n);
  p.lathe(body,brass,face,front,[[-.062,.481],[-.032,.501],[.012,.491],[.026,.471],[.018,.447],[.004,.439]],n);
  p.lathe(body,sign,face,front,[[.004,.452],[.004,.0001]],n,([x,y])=>[.5-x*.598,(740-(y-face[1])*612)/1024]);
  for (const s of sides) {
    const h = s>0?.351:.246;
    p.box(body,navy,plus(face,[0,s*h*.434,-.019]),[s>0?.026:.043,h*.971,.019],.008);
    p.box(body,navy,plus(face,[0,s*h*.878,-.019]),[.063,.063,.019],.006,undefined,roll(.786));
    p.box(body,brass,plus(face,[0,s*h*.878,-.031]),[.028,.028,.009],0,undefined,roll(.786));
    const axis: V = [.436*s,.9,0], pivot: V = [s*.45,1.064,-1.86];
    p.tube(body,dark,plus(pivot,axis,-.248),pivot,.036);
    p.lathe(body,brass,pivot,axis,[[-.014,.004],[-.012,.214],[.001,.231],[.024,.227],[.037,.209],[.102,.187],[.155,.131],[.18,.064],[.181,.001]],p.count(40,20,12));
    p.lathe(body,chrome,pivot,axis,[[.173,.035],[.211,.037],[.219,.004]],10);
    p.lathe(body,navy,pivot,axis,[[.019,.231],[.031,.222]],24);
    for (const y of [.462,.788]) p.box(body,chrome,[s*.619,y,-1.781],[.19,.019,.032],.005);
  }
  p.lathe(body,brass,face,front,[[.017,.051],[.041,.043],[.044,.001]],n);
  p.lathe(body,'red',face,front,[[.044,.023],[.059,.021],[.06,.001]],12);
  const h: V = [0,1.066,-1.86];
  p.node('hammer',h);
  p.tube('hammer',dark,h,plus(h,Y,.204),.014);
  p.lathe('hammer','red',plus(h,Y,.203),X,[[-.074,.001],[-.066,.044],[.066,.044],[.074,.001]],16);
  p.tube(body,chrome,[0,.997,-1.855],h,.034,10,true);
}

function twin(p: Press, s: number) {
  const axis = mul(X,s), centre: V = [s*.536,.989,.135], n = p.count(32,16,8);
  const at = (x:number,y:number,z:number) => plus(centre,[s*x,y,z]);
  p.tube(body,dark,at(-.54,0,0),at(.144,0,0),.221,n,true);
  p.box(body,steel,at(-.041,-.187,0),[.36,.103,.387],.023);
  for (const f of sides) {
    p.tube(body,blue,at(-.186,-.244,f*.396),at(-.149,.24,f*.185),.026);
    p.box(body,steel,at(-.081,-.219,f*.341),[.272,.045,.059],.004);
    if (!p.lod) for (const x of [-.179,.013]) p.tube(body,dark,at(x,-.197,f*.341),at(x,-.181,f*.341),.014,6,true);
    if (!p.lod) {
      p.lathe(body,brass,at(.303,-.473,.329*f),axis,[[-.034,.045],[-.024,.053],[.003,.054]],10);
      p.tube(body,navy,at(-.281,.012,f*.137),at(-.201,.324,f*.181),.027);
      pipe(p,body,black,[at(-.24,.209,f*.169),at(-.191,.331,f*.27),at(.003,.468,f*.188)],.016,12,6);
    }
  }
  p.lathe(body,chrome,centre,axis,[[.107,.201],[.178,.213],[.21,.19],[.227,.103],[.227,.001]],n);
  p.lathe(body,navy,centre,axis,[[.218,.124],[.236,.116],[.241,.002]],n);
  p.lathe(body,brass,centre,axis,[[.232,.091],[.245,.092],[.246,.078]],n);
  if (p.lod<2) sunrise(p,at(.243,0,0),s,.079);
  if (p.lod<2) for (const a of circle(12)) p.tube(body,dark,at(.2,.158*sin(a),.158*cos(a)),at(.224,.158*sin(a),.158*cos(a)),.012,6,true);
  for (const f of sides) {
    const axes = pitch(f*.598), up = axes[1], out = axes[2], h = (y:number,x=0,z=0) => plus(plus(at(x,0,0),up,y),out,z*f);
    p.tube(body,black,h(.091),h(.625),.134,n);
    for (const y of steps(p.count(10,6,2),.211,.561)) p.lathe(body,steel,h(y),up,[[0,.131],[0,.163],[.013,.164],[.015,.131]],n);
    p.box(body,'red',h(.607),[.322,.096,.278],.026,undefined,axes);
    p.box(body,chrome,h(.684),[.342,.091,.293],.03,undefined,axes);
    for (const k of sides) {
      p.tube(body,chrome,h(.138,.143,.073*k),h(.646,.143,.073*k),.016);
      if (!p.lod) for (const x of [-.119,.119]) p.tube(body,dark,h(.723,x,k*.092),h(.747,x,k*.092),.018,6,true);
    }
    if (p.lod<2) {
      pipe(p,body,'red',[h(.731,0,-.04),h(.818,0,-.051),at(-.134,.719,.12*f),at(-.162,.57,0),at(-.215,.17,0)],.013,14,6);
      p.tube(body,milk,h(.72,0,-.04),h(.778,0,-.04),.024);
      p.tube(body,black,h(.761,0,-.04),h(.804,0,-.04),.023,8,true);
      p.lathe(body,dark,h(.56,.151,0),axis,[[0,.07],[.017,.071],[.019,.049]],14);
      p.lathe(body,brass,h(.56,.17,0),axis,[[0,.052],[.016,.052],[.02,.043]],14);
      for (const t of [-.026,.12]) {
        const c = at(.319,t,.233*f);
        p.lathe(body,steel,c,Y,[[0,.048],[.004,.055],[.027,.055],[.03,.049]],12);
        p.tube(body,dark,plus(c,[0,.014,.048]),plus(c,[.02,.014,.048]),.012,6,true);
      }
      pipe(p,body,black,[h(.617,.083,-.132),at(.125,.31,f*.181),at(.177,.273,f*.166),at(.127,.148,.086*f)],.012,9,6);
    }
    pipe(p,body,chrome,[h(.56,.121,0),h(.55,.251,.02),at(.316,.289,.267*f),at(.321,-.126,.223*f),at(.305,-.422,.306*f),at(.128,-.472,.38*f),at(-.189,-.471,.474*f)],.046,p.count(29,15,8),p.count(12,7,4));
  }
  const filter = at(.043,.427,0);
  p.tube(body,dark,at(-.19,.424,-.226),at(-.19,.424,.226),.079,n);
  p.lathe(body,brass,filter,axis,[[-.234,.097],[.121,.119],[.146,.134],[.154,.121],[.117,.108]],n);
  p.lathe(body,black,filter,axis,[[.113,.108],[.113,.001]],n);
  if (!p.lod) for (const a of steps(9,-.089,.089)) {
    const b = Math.sqrt(.0114-a*a), o = plus(filter,axis,.12);
    p.tube(body,steel,plus(o,[0,b,a]),plus(o,[0,-b,a]),.003,4);
    p.tube(body,steel,plus(o,[0,a,b]),plus(o,[0,a,-b]),.003,4);
  }
  const mouth = CAR_SPEC.earlyriser.pipes[+(s>0)];
  p.lathe(body,chrome,mouth,Z,[[-2.34,.049],[-1.16,.068],[-.572,.093],[-.034,.094],[0,.1],[0,.083],[-.18,.082]],n);
  p.lathe(body,black,mouth,Z,[[-.013,.083],[-.106,.081],[-.112,.001]],n);
  for (const z of [-.509,-.252]) p.lathe(body,brass,mouth,Z,[[z,.093],[z+.004,.099],[z+.036,.099],[z+.038,.093]],n);
}

function bottom(p: Press) {
  // From in front the top of the sign is at the front axle. Right on the sign is left on the float.
  p.box(body,milk,[0,.239,-.085],[1.054,.047,3.039],.016);
  for (const s of sides) {
    p.box(body,blue,[s*.499,.212,-.075],[.026,.012,2.971]);
    for (const z of [-1.563,1.387]) p.box(body,gold,[0,.211,z],[.966,.015,.027]);
    if (!p.lod) for (const z of steps(12,-1.513,1.333)) p.tube(body,steel,[s*.476,.221,z],[s*.476,.208,z],.008,6,true);
  }
  for (const [z,w,y,h] of [[-.577,.809,173,120],[.138,.912,307,133]]) {
    p.skin(body,sign,1,1,(u,v)=>[w*(.5-u),.214,z+.541*(v-.5)],mul(Y,-1),(_,u,v)=>[u,(y+h*v)/1024]);
  }
  // The tyres' centres are 30 cm high. A line through the rear contact at full pitch locates the little rollers.
  const roller = .083, z = 2.015, y = .3+(roller-.3+(z-1.15)*sin(.4))/cos(.4);
  for (const s of sides) {
    const x = .569*s;
    p.tube('axle_R',steel,[x,.3,1.15],[x,.498,1.15],.026);
    for (const a of [.3,.498]) p.tube('axle_R',steel,[x,a,1.15],[x,y,z],.024);
    p.tube('axle_R',chrome,[x-.08,y,z],[x+.08,y,z],.023,8,true);
    const name = 'roller'+tag(s), at: V = [x,y,z];
    p.node(name,at);
    p.lathe(name,black,at,X,[[-.049,.024],[-.049,.074],[-.037,roller],[.037,roller],[.049,.074],[.049,.024]],p.count(24,16,16));
    p.lathe(name,brass,at,mul(X,s),[[.043,.052],[.053,.049],[.053,.018]],12);
    if (p.lod<2) p.tube(name,steel,[x+.054*s,y-.039,z],[x+.054*s,y+.039,z],.006,5);
  }
  p.box(body,steel,[0,.342,1.599],[1.049,.044,.361],.012,undefined,pitch(-.248));
  for (const x of [-.504,0,.504]) p.box(body,chrome,[x,.319,1.596],[.03,.021,.352],.006,undefined,pitch(-.248));
  // Six dimples pressed into pulp with a single folded catch.
  p.box(body,navy,[0,.772,1.789],[.59,.067,.367],.011);
  for (const x of [-.162,0,.162]) for (const z of [1.72,1.858])
    p.lathe(body,'carton',[x,.808,z],Y,[[0,.047],[.014,.061],[.092,.078]],8);
  p.box(body,'carton',[0,.935,1.79],[.511,.109,.301],.033);
  for (const x of [-.162,0,.162]) for (const z of [1.72,1.858])
    p.lathe(body,'carton',[x,.974,z],Y,[[0,.072],[.028,.065],[.031,.001]],8);
  p.box(body,'straw',[0,.903,1.79],[.519,.022,.316],.008);
  p.box(body,milk,[0,.932,1.791],[.179,.121,.315],.008);
  p.box(body,brass,[0,.902,1.952],[.074,.047,.015],.007);
}

function crate(p: Press, x: number, y: number, z: number, row: number, cat: boolean) {
  const m = row%3===0 || cat ? 'red' : row%3===1 ? blue : gold;
  p.box(body,m,[x,y+.021,z],[.445,.042,.474],.006);
  for (const s of sides) {
    for (const h of [.076,.194]) {
      p.box(body,m,[x+s*.214,y+h,z],[.022,.054,.464],.005);
      p.box(body,m,[x,y+h,z+s*.222],[.429,.054,.023],.005);
    }
    for (const f of sides) {
      p.box(body,m,[x+s*.209,y+.127,z+f*.22],[.031,.219,.031],.003);
      if (p.lod<2) {
        p.box(body,m,[x+s*.214,y+.129,z+.078*f],[.025,.164,.018]);
        p.box(body,m,[x+.075*f,y+.129,z+s*.224],[.019,.163,.026]);
      }
    }
  }
  if (cat) { tabby(p,x,y,z); return; }
  const n = p.count(12,7,4), full = p.lod===0;
  for (const side of sides) p.node('milk'+tag(side)+row,[x,y+.039,z]);
  for (let i=-1; i<=1; i++) for (let j=-1; j<=1; j++) {
    const c: V = [x+.129*i,y+.042,z+.135*j], name = 'milk'+tag((i+j)%2?1:-1)+row;
    if (p.lod===2 && ((!j && i!==1) || !i)) continue;
    const cap = (row+i+j)%3===0 ? brass : 'metal_foil';
    p.lathe(name,milk,c,Y,full ? [[0,.049],[.008,.056],[.033,.059],[.149,.059],[.169,.056],[.206,.035],[.218,.031],[.245,.031]] :
      [[0,.056],[.156,.058],[.212,.032],[.245,.032]],n);
    if (!p.lod) {
      p.lathe(name,green,c,Y,[[.01,.057],[.015,.06],[.02,.057]],n);
      p.lathe(name,green,c,Y,[[.236,.031],[.24,.037],[.249,.038]],n);
      p.lathe(name,'glass',c,Y,[[.025,.061],[.153,.061],[.169,.058],[.219,.033],[.242,.033]],n);
    }
    p.lathe(name,cap,c,Y,p.lod===2 ? [[.245,.039],[.269,.001]] : [[.245,.038],[.265,.039],[.269,.001]],n);
  }
}

function tabby(p: Press, x:number,y:number,z:number) {
  const at = (a:number,h:number,b:number) => [x+a,y+h,z+b] as V;
  const fur = 'ginger', stripe = 'cinnamon';
  pebble(p,body,fur,at(-.036,.179,-.027),[.163,.139,.152],p.count(21,12,7));
  pebble(p,body,fur,at(.056,.252,.094),[.124,.103,.097],p.count(19,12,7),-.178);
  for (const s of sides) {
    const ear = s===1 ? 'ear' : body, c = at(.054+s*.073,.298,.077);
    if (s===1) p.node(ear,c);
    p.lathe(ear,fur,c,[s*.391,1,0],[[0,.049],[.103,.006],[.104,.001]],9);
    p.lathe(ear,'pink',plus(c,Z,.031),[s*.391,1,-.223],[[.011,.027],[.081,.002]],7);
    pebble(p,body,milk,at(.1+.028*s,.236,.157),[.037,.032,.032]);
    thread(p,body,black,steps(6,-1,1).map(t=>at(.082+.046*s+.021*t,.271+.006*t*t-.007*s,.192-.022*s-.008*s*t)),.004,Z,4);
    pebble(p,body,milk,at(.024+.075*s,.23,.159),[.047,.043,.045]);
    if (!p.lod) for (const h of [.232,.241,.254]) p.tube(body,milk,at(.095,h,.192),at(.091+s*.099,h-.01,.209),.002,4);
  }
  pebble(p,body,'pink',at(.1,.25,.19),[.015,.011,.009]);
  const tail = (a:number): V => at(-.006+.156*cos(a),.219+.033*cos(a),-.014+.156*sin(a));
  thread(p,body,fur,steps(22,-2.09,.374).map(tail),.041,Y);
  for (const a of [-1.71,-1.25,-.77,-.27,.19]) p.tube(body,stripe,tail(a-.081),tail(a+.081),.043);
  pebble(p,body,milk,tail(.374),[.042,.044,.051]);
  if (p.lod<2) for (const a of [-.084,-.045,-.006])
    thread(p,body,stripe,steps(8,-1.2,.85).map(t=>at(a,.18+.136*cos(t),-.027+.148*sin(t))),.012,X);
}

function cock(p: Press) {
  const foot = -.469, feather = 'wing';
  for (const s of sides) {
    const a: V = [.068*s,2.022,foot];
    p.tube(body,gold,a,plus(a,[0,.194,.034]),.019);
    for (const t of [-1,0,1]) p.tube(body,gold,a,plus(a,[.057*t,0,-.104]),.009,6,true);
  }
  pebble(p,body,'cinnamon',[0,2.265,foot],[.149,.169,.247],p.count(22,14,8));
  for (let i=-3; i<=3; i++) {
    const k = i/3;
    const plume = steps(p.count(16,9,5));
    thread(p,body,i%2 ? feather : navy,plume.map(t=>[k*t*.177,2.257+(.241+.077*k)*sin(2.931*t)+.026*t,foot+.144+t*(.309-.043*k*k)]),.037,X,6,1,true);
  }
  const neck = 'crow';
  p.node(neck,beak);
  pebble(p,neck,'ginger',beak,[.116,.121,.117],14);
  const head: V = [0,2.448,-.78];
  thread(p,neck,gold,[beak,[0,2.379,-.709],head],.094,X,12);
  pebble(p,neck,'ginger',head,[.095,.104,.109],16);
  for (let j=0; j<4; j++) pebble(p,neck,'red',[0,2.537+.028*sin(j),-.842+j*.046],[.033,.065,.039]);
  for (const s of sides) {
    pebble(p,neck,'red',[s*.022,2.373,-.865],[.026,.063,.038]);
    pebble(p,neck,black,[s*.078,2.47,-.837],[.016,.019,.019]);
    pebble(p,neck,milk,[s*.089,2.477,-.845],[.006,.006,.006]);
    p.lathe(neck,gold,[0,2.438+.018*s,-.864],[0,.207*s,-1],[[0,.027],[.109,.002]],8);
    const name = 'wing'+tag(s), root: V = [s*.125,2.324,foot-.043];
    p.node(name,root);
    pebble(p,name,'ginger',root,[.067,.091,.101],12);
    for (let j=0; j<8; j++) {
      const u = j/7;
      const tip = (t:number) => plus(root,[s*(.022+.055*sin(PI*t)+.009*t),-(.264-.119*u*u)*t,.031+.304*t*u-.071*(1-u)]);
      thread(p,name,j<3?navy:feather,steps(p.count(9,5,3)).map(tip),.034,X,p.count(7,5,3));
      pebble(p,name,j<3?navy:feather,tip(1),[.034,.034,.034],p.count(8,6,4));
      if (!p.lod) pebble(p,name,j<3?'cinnamon':'ginger',tip(.37),[.044,.058,.036],10);
    }
  }
}

await draw({ id:'earlyriser', head:[.638,.625,-1.83], brake:[.659,.551,1.867], colours,
  build(p) {
    cab(p); coachwork(p); alarm(p); bottom(p); cock(p);
    for (const s of sides) twin(p,s);
    for (let i=0; i<3; i++) for (let j=0; j<2; j++) for (let k=0; k<(j===1 || i===1 ? 2 : 1); k++) {
      const x = (i-1)*.46, z = .957+.496*j, y = .766+.329*k;
      if (k) for (const s of sides) for (const f of sides)
        p.box(body,steel,[x+s*.206,y-.044,z+f*.219],[.028,.113,.028]);
      crate(p,x,y,z,i*4+j*2+k,i===2 && j===1 && k===1);
    }
  },
  shadow(p) {
    p.box(body,blue,[0,.534,.021],[1.568,.481,3.485]);
    p.box(body,milk,[0,1.311,-1.094],[1.53,1.206,1.23]);
    p.box(body,milk,[0,1.949,0],[1.629,.189,3.662]);
    p.box(body,milk,[0,1.041,1.24],[1.383,.586,1.042]);
    for (const s of sides) p.tube(body,black,[s*.496,.798,.138],[s*.496,1.56,.138],.282,8,true);
  },
});
