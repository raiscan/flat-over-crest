/** Grumbold Shedload. The jet takes the left half from end to end. */
import { Press, type V, type UV, X, Y, Z, mul, plus, steps } from './press.ts';
import { pebble, thread, tau, PI, sin, cos } from './flint.ts';
import { body, black, chrome, dark, sides, tag } from './touring.ts';
import { circle, draw, finish, roll, yaw } from './dairy.ts';

const cream = 'bone', brass = 'metal_brass', copper = 'metal_copper', wood = 'print', rust = 'clay', leaf = 'leaf', steel = 'steel';
const colours = {
  print: { ...finish([1,1,1],.78), textures: { color: 'print.webp' } },
  bone: finish([.93,.835,.62]), clay: finish([.57,.155,.062],.72), leaf: finish([.065,.24,.042],.78),
  metal_brass: finish([.95,.52,.119],.31,1), metal_copper: finish([.597,.218,.085],.33,1), metal_hot: finish([.293,.24,.213],.37,1),
  metal_blue: finish([.124,.145,.223],.27,1), blue: finish([.04,.194,.44]), pink: finish([.99,.127,.204]), skin: finish([.92,.461,.242]),
  spruce: finish([.035,.118,.082],.73), ochre: finish([.92,.504,.081]), felt: finish([.031,.049,.043],.92),
};
const front = -1.505, rear = 1.302, jet: V = [-.405,1.14,0], flap: V = [.794,1.786,1.387];
const board = (i: number): UV => (_,u,v) => [.013+.974*(i<6?u:1-u),((i%6)*123+3+117*(1-v))/1024];
const badge: UV = (_,u,v) => [(555+466*u)/1024,(742+136*v)/1024];
const felt: UV = (_,u,v) => [.02+.96*u,.87+.122*v];
const depth = (s: number) => s < 0 ? front : rear;

function house(p: Press) {
  // The sloped boards overlap the one below. Cut the side windows and the gables out of the courses.
  p.box(body,'spruce',[0,.7,-.102],[1.688,.05,2.86]);
  for (const s of sides) {
    const x = .826*s, z = depth(s);
    for (const f of sides) p.box(body,cream,[x,1.382,depth(f)],[.069,1.392,.08],.006);
    p.box(body,'spruce',[.01,1.375,z],[.043,1.33,.058]);
    for (let i=0; i<12; i++) {
      const y = .72+.112*i;
      for (const [a,b] of i>=5 && i<11 ? [[front,-.504],[.403,rear]] : [[front,rear]]) {
        const face = (u:number,v:number): V => [s*(.844-.023*v),y+.126*v,a+(b-a)*u];
        p.skin(body,wood,1,1,face,mul(X,s),board(i),.885+.094*cos(i*19));
        if (!p.lod) for (const u of [.048,.949]) {
          const at = face(u,.27);
          p.tube(body,dark,at,plus(at,X,.004*s),.006,6,true);
        }
        p.skin(body,'spruce',1,1,(u,v)=>[s*(.838-.028*v),y,a+(b-a)*u],mul(Y,-1));
        p.skin(body,'spruce',1,1,(u,v)=>[s*.807,y+.113*v,a+(b-a)*u],mul(X,-s));
      }
      // The jet goes through a steel bulkhead with an aperture in it.
      if (i>=8) p.skin(body,wood,1,1,(u,v)=>[-.825+.84*u,y+.126*v,z+s*(.023-.023*v)],mul(Z,s),board(i+3));
    }
    for (let i=0; i<4; i++) {
      const y = 2.045+.09*i;
      p.skin(body,wood,1,1,(u,v)=>[(u*2-1)*(.87-.217*(i+v)),y+.095*v,z+s*.017*(1-v)],mul(Z,s),board(i+1));
    }
    const hole = steps(p.count(40,24,12),0,tau);
    p.skin(body,dark,hole,1,(a,t)=>{
      const r = t ? .412/Math.max(Math.abs(sin(a)),Math.abs(cos(a))) : .365;
      return [jet[0]+r*sin(a),jet[1]+r*cos(a),z];
    }, mul(Z,s));
    p.box(body,'spruce',[-.403,1.578,z],[.814,.098,.048]);
    p.box(body,'spruce',[-.402,2.035,z],[.806,.048,.068]);
    p.box(body,cream,[.41,2.016,z],[.802,.1,.064]);
    // Felt, verge boards, the last loose corner and the bent nails that still hold the rest.
    const roof = roll(-s*.369), centre: V = [s*.466,2.222,-.106];
    p.box(body,'felt',centre,[1.012,.05,3.068],0,undefined,roof);
    for (const f of sides) p.box(body,cream,[s*.466,2.19,depth(f)+.118*f],[1.031,.09,.05],.008,undefined,roof);
    p.box(body,'spruce',[s*.924,2.004,-.106],[.051,.101,3.05],.006);
    for (let i=0; i<4; i++) {
      const seam = s<0 && i===3, top = seam ? 1.06 : 1.452;
      const sheet = (u:number,v:number): V => {
        const a = .236*(i+v);
        return [s*a,2.437-.387*a+.008*v,-1.655+u*(top+1.655)];
      };
      p.skin(body,wood,3,1,sheet,Y,felt);
      if (seam) {
        const name = 'felt_corner';
        p.node(name,sheet(1,.5));
        for (const sign of sides) p.skin(name,wood,3,1,(u,v)=>plus(sheet(1,v),[0,.044*u*u+.002*sign,.403*u]),mul(Y,sign),felt);
      }
      if (!p.lod) for (const u of steps(10,.012,.985)) {
        const at = sheet(u,.94);
        p.tube(body,steel,at,plus(at,Y,.004),.008,6,true);
      }
    }
    windowBox(p,s);
  }
  p.tube(body,'felt',[0,2.418,-1.674],[0,2.418,1.46],.038,10,true);
  // Green ceramic plate with round brass screws.
  p.box(body,brass,[-.408,1.777,front-.048],[.737,.149,.033],.013);
  p.skin(body,wood,1,1,(u,v)=>[-.408+.715*(.5-u),1.777+.129*(.5-v),front-.066],mul(Z,-1),(_,u,v)=>[(3+538*u)/1024,(742+136*v)/1024]);
  for (const s of sides) pebble(p,body,brass,[-.408+s*.339,1.777,front-.068],[.009,.009,.006]);
  p.box(body,black,[.41,.955,front+.031],[.804,.483,.042]);
  p.box(body,black,[.402,1.35,.82],[.835,1.28,.048]);
  for (const s of sides) {
    p.tube(body,steel,[.062,1.35+s*.585,1.216],[.782,1.35-s*.585,1.216+s*.09],.022);
    p.box(body,dark,[.407,1.35+s*.566,1.213],[.802,.071,.068]);
    p.box(body,'red',[.406+s*.136,1.281,1.0],[.216,.65,.264],.093);
    if (p.lod<2) for (const y of [1.104,1.452]) {
      p.box(body,dark,[.406+s*.136,y,.961],[.23,.048,.356],.019);
      p.box(body,steel,[.406+s*.136,y,1.139],[.079,.048,.008]);
    }
    p.tube(body,brass,[.406+s*.136,1.584,1.0],[.406+s*.136,1.687,1.0],.038,8,true);
    thread(p,body,copper,[[.406+s*.136,1.68,1.0],[.406+s*.136,1.76,1.0],[.227,1.76,.968],[-.148,1.621,.891],[-.266,1.39,.931]],.019,Z);
  }
  p.box(body,cream,[.407,1.194,front-.02],[.826,.045,.119]);
  door(p,body,[.395,.95,front-.035],.728,.45,0);
  door(p,body,[.759,1.583,front-.06],.71,.726,-1.86,true);
  p.node('loose_door',flap);
  door(p,'loose_door',[flap[0],1.346,flap[2]],.726,1.172,0,true);
  for (const y of [.832,1.084,1.354,1.814,flap[1]]) {
    const back = y===flap[1], z = back ? flap[2] : front-.06;
    p.tube(body,brass,[back ? flap[0] : .759,y-.046,z],[back ? flap[0] : .759,y+.046,z],.026,9,true);
    p.box(body,dark,[.802,y,z+(back ? -.041 : .024)],[.09,.04,.092]);
  }
}

function door(p: Press, name: string, at: V, width: number, height: number, angle: number, hinged = false) {
  const axes = yaw(angle), back = name !== body, f = back ? 1 : -1;
  const c = (x:number,y:number,z:number) => plus(plus(plus(at,axes[0],x-(hinged ? width/2 : 0)),Y,y),axes[2],z);
  for (let j=0; j<6; j++) {
    const x = width*((j+.5)/6-.5);
    p.box(name,'spruce',c(x,0,0),[width/6-.002,height,.043],.004,undefined,axes);
    for (const s of sides) p.skin(name,wood,1,1,(u,v)=>c(x+(v-.5)*(width/6-.007),(u-.5)*(height-.006),s*.022),mul(axes[2],s),board(j));
  }
  for (const s of sides) {
    p.box(name,cream,c(0,s*height*.37,f*.034),[width,.064,.023],0,undefined,axes);
    if (!back || s===1) {
      p.box(name,dark,c(width*.32,s*height*.37,f*.052),[width*.36,.035,.013],.004,undefined,axes);
      if (!p.lod) for (const x of [.18,.3,.428])
        p.tube(name,brass,c(width*x,s*height*.37,f*.058),c(width*x,s*height*.37,f*.066),.009,6,true);
    }
  }
  for (const s of sides) {
    const line = (t:number) => c(t*width*.442,t*height*.351,s*.036);
    if (s===-f || back) p.tube(name,cream,line(-1),line(1),.032,5,true);
  }
  p.tube(name,brass,c(-.273,.03,.017*f),c(-.273,.03,.089*f),.024,10,true);
  p.box(name,brass,c(-.21,.03,.09*f),[.151,.035,.037],.01,undefined,axes);
  if (back) {
    p.box(name,brass,c(-.097,.301,.035),[.455,.113,.028],.009,undefined,axes);
    p.skin(name,wood,1,1,(u,v)=>c(-.097+.44*(u-.5),.301+.099*(.5-v),.051),axes[2],badge);
  }
}

function windowBox(p: Press, s: number) {
  const x = s*.851, z = -.05;
  for (const j of [-1,0,1]) {
    const t = j ? .063 : .029;
    p.box(body,cream,[x,1.613,z+.451*j],[.072,.726,t],.005);
    p.box(body,cream,[x,1.613+.333*j,z],[.073,t,.976],.005);
  }
  p.skin('glass','glass',1,1,(u,v)=>[s*.838,1.281+.66*v,z+.902*(u-.5)],mul(X,s));
  for (const f of sides) {
    const curtain = (u:number,v:number): V => [s*(.768+.023*cos(8*PI*u)),1.28+.66*v,z+f*(.442-u*(.096+.3*(v-.29)**2*2))];
    p.skin(body,cream,p.count(26,14,6),6,curtain,mul(X,s));
    p.skin(body,'red',p.count(26,14,6),1,(u,v)=>plus(curtain(u,.32+.052*v),X,s*.011),mul(X,s));
  }
  p.box(body,rust,[s*.946,1.15,z],[.214,.195,1.031],.014);
  p.box(body,rust,[s*.946,1.23,z],[.243,.066,1.063],.012);
  p.box(body,'spruce',[s*.946,1.266,z],[.201,.015,1.01]);
  p.box(body,brass,[s*1.061,1.137,z],[.018,.1,.474],.007);
  p.skin(body,wood,1,1,(u,v)=>[s*1.072,1.137+.088*(.5-v),z+s*.461*(.5-u)],mul(X,s),badge);
  for (const j of sides) {
    p.box(body,dark,[s*.947,1.049,z+.337*j],[.238,.031,.04]);
    p.box(body,dark,[s*1.056,1.121,z+.337*j],[.023,.17,.04]);
    if (!p.lod) for (const y of [1.082,1.17])
      p.tube(body,brass,[s*1.066,y,z+.337*j],[s*1.076,y,z+.337*j],.01,6,true);
  }
  for (let j=0; j<9; j++) {
    const a = z+.109*(j-4), h = 1.405+.048*sin(j*8), r: V = [s*.963,1.254,a];
    const top: V = [s*(.966+.043*cos(7*j)),h,a+.034*sin(j*2)];
    p.tube(body,leaf,r,top,.007,4);
    for (const f of sides) pebble(p,body,leaf,[s*(.97+.066*f),1.302+.027*sin(5*j),a],[.078,.034,.087],p.count(8,5,4),f*s*.34,.72+.2*cos(j));
    for (const b of circle(p.count(5,3,1))) pebble(p,body,j%4===1?'pink':'red',plus(top,[.028*sin(b),.014*cos(b*2),.027*cos(b)]),[.032,.033,.031],p.count(7,5,4));
  }
}

function turbine(p: Press) {
  const n = p.count(64,36,20), hub = 'compressor';
  const end = (z:number) => plus(jet,Z,z);
  const round = (z:number,a:number,r:number) => plus(end(z),[r*sin(a),r*cos(a),0]);
  const ring = (m:string, profile:number[][]) => p.lathe(body,m,jet,Z,profile,n);
  ring('metal_hot',[[-1.821,.355],[-1.507,.35],[1.321,.35],[1.54,.401],[1.667,.395]]);
  ring(chrome,[[-1.805,.359],[-1.942,.366],[-2.005,.387],[-2.032,.412],[-2.028,.431],[-1.978,.44],[-1.854,.418],[-1.802,.359]]);
  if (p.lod<2) {
    ring('red',[[-1.977,.442],[-1.951,.438]]);
    ring(cream,[[-1.95,.437],[-1.941,.436]]);
    for (const a of circle(16)) p.tube(body,dark,round(-2.024,a,.42),round(-2.035,a,.42),.007,6,true);
  }
  ring(black,[[-1.638,.001],[-1.639,.34],[-1.806,.36]]);
  p.node(hub,end(-1.788));
  const spinner = [[-1.992,.001],[-1.972,.048],[-1.925,.084],[-1.841,.108],[-1.677,.114]];
  p.lathe(hub,'metal_blue',jet,Z,spinner,n);
  p.lathe(hub,brass,jet,Z,[[-1.85,.106],[-1.84,.112],[-1.816,.113]],n);
  if (p.lod<2) {
    // Follow the three slopes of the spinner. The middle row keeps the stripe clear of the cone.
    p.skin(hub,cream,p.count(42,36,10),[-1,0,1],(u,v)=>{
      const r = .008+.092*u, i = spinner.findIndex(([,radius])=>radius>=r);
      const [a,lo] = spinner[i-1], [b,hi] = spinner[i], z = a+(b-a)*(r-lo)/(hi-lo);
      return round(z-.003,7.3*u+(.4-.22*u)*v,r);
    },mul(Z,-1));
  }
  for (const a of circle(19)) {
    const blade = (u:number,v:number): V => round(-1.832+.115*u+.041*v,a+.192*u+.32*v+.076*sin(PI*v),.105+.242*v);
    const rows = p.count(6,3,2);
    p.skin(hub,chrome,[0,.115],rows,blade,mul(Z,-1));
    p.skin(hub,steel,steps(p.count(5,3,1),.115,1),rows,blade,mul(Z,-1));
  }
  // Copper feed lines cranked out over the split flanges. Each clamp has two ears and a through bolt.
  for (const z of [-1.745,-1.585,1.378,1.54,1.666]) {
    const r = z<1.5 ? (z>0?.372:.355) : .4;
    ring(chrome,[[z-.024,r-.011],[z-.02,r+.014],[z+.02,r+.014],[z+.024,r-.009]]);
    if (!p.lod) for (const a of circle(12)) p.tube(body,dark,round(z,a,r+.011),round(z,a,r+.024),.012,6,true);
    for (const a of [.86,5.42]) {
      for (const k of sides) p.box(body,steel,round(z,a+k*.039,r+.023),[.016,.045,.04],0,undefined,roll(-a));
      p.tube(body,brass,round(z,a-.079,r+.034),round(z,a+.079,r+.034),.008,6,true);
    }
  }
  if (p.lod < 2) for (const a of circle(8)) for (const f of sides) {
    const z = f>0?1.344:-1.547;
    thread(p,body,copper,steps(12).map(t=>round(z+f*.279*t,a+.155*t,(f>0?.352+.069*t:.353+.02*t)+.065*sin(PI*t)**.5)),.012,Z,6);
  }
  ring(black,[[1.94,.295],[1.611,.34],[1.601,.001]]);
  if (p.lod<2) {
    // A tapered tail cone and flame holders sit inside the open petals.
    ring('metal_blue',[[1.6,.113],[1.694,.098],[1.801,.02],[1.805,.001]]);
    ring('metal_hot',[[1.615,.223],[1.688,.228],[1.693,.208],[1.615,.21]]);
    for (const a of circle(9)) {
      p.skin(body,steel,1,1,(u,v)=>round(1.62+.054*v,a+.29*u+.14*v,.098+.229*u),Z);
      p.tube(body,copper,round(1.682,a,.095),round(1.676,a+.29,.321),.008,6);
    }
  }
  ring(copper,[[1.91,.294],[1.792,.313]]);
  ring('metal_blue',[[1.625,.379],[1.985,.303],[1.978,.288],[1.865,.306]]);
  for (const a of circle(18)) {
    const petal = (u:number,v:number) => round(1.655+.365*v-.019*u*u,a+.174*u,.399-.086*v+.016*(1-u*u));
    p.skin(body,'metal_hot',[-1,0,1],1,petal,()=>[sin(a),cos(a),.246]);
    p.skin(body,chrome,[-1,0,1],1,(u,v)=>plus(petal(u,1),[sin(a),cos(a),0],-.026*v),Z);
    if (p.lod<2) {
      p.tube(body,steel,petal(0,0),petal(0,.49),.016);
      p.tube(body,chrome,petal(0,.48),petal(0,.927),.009);
      pebble(p,body,brass,petal(0,.49),[.017,.017,.024],7);
    }
  }
}

function allotment(p: Press) {
  for (const s of sides) {
    const name = s>0?'spade':'rake', x = s*.936;
    const at = (y:number,z=0): V => [x,y,z-1.01+.23*(y-1.72)];
    p.node(name,at(1.72));
    p.box(body,dark,[s*.902,1.72,-1.01],[.15,.046,.112],.007);
    p.tube(name,'ochre',at(1.01),at(1.808),.021,9,true);
    if (s>0) {
      thread(p,name,'red',[at(1.79),at(1.86,-.086),at(1.942,-.086),at(1.942,.086),at(1.86,.086),at(1.79)],.018,X);
      p.skin(name,steel,[-1,-.86,0,.86,1],[0,.11,.94,1],(u,v)=>plus(at(.798+.284*v,.125*u*(v?1:.79)),X,.024*(1-u*u)),X);
      p.tube(name,steel,at(.946),at(1.17),.028);
    } else {
      p.tube(name,'red',at(1.05,-.208),at(1.05,.213),.021,8,true);
      p.tube(name,'red',at(1.773),at(1.958),.026,8,true);
      for (const z of steps(p.count(10,10,6),-.203,.203)) p.tube(name,steel,at(1.05,z),plus(at(.879,z),X,-.034),.008,5,true);
    }
    // A cranked steel hook keeps the cans and pots above the running gear.
    if (s<0) p.box(body,dark,[s*.92,1.36,.868],[.206,.042,.16]);
    p.box(body,cream,[s*.958,.842,.868],[.226,.047,.677],.006);
    for (const z of [.603,1.13]) p.tube(body,dark,[s*.83,.727,z],[s*1.028,.841,z],.017);
    const stack = 'pots'+tag(s);
    p.node(stack,[s*.968,.868,.875]);
    for (const z of [.712,1.018]) for (let i=0; i<(z<1?3:2); i++)
      p.lathe(stack,rust,[s*.968,.866+.062*i,z],Y,[[0,.064],[.128,.104],[.131,.115],[.166,.115],[.168,.094],[.054,.068],[.05,.001]],p.count(18,10,6));
  }
  const can = 'can', c: V = [.999,1.348,.819];
  p.node(can,[.999,1.755,.819]);
  p.tube(body,dark,[.825,1.755,.819],[1.04,1.755,.819],.015,6,true);
  p.lathe(can,'blue',c,Y,[[0,.001],[0,.118],[.013,.133],[.242,.127],[.257,.119],[.262,.067],[.226,.067]],p.count(26,14,8));
  for (const y of [.024,.226]) p.lathe(can,chrome,plus(c,Y,y),Y,[[0,.13],[.004,.136],[.013,.13]],16);
  thread(p,can,'blue',steps(14,0,PI).map(a=>plus(c,[0,.23+.181*sin(a),.122*cos(a)])),.017,X);
  thread(p,can,'blue',steps(12,0,PI).map(a=>plus(c,[0,.132+.114*cos(a),-.113-.104*sin(a)])),.017,X);
  const end = plus(c,[0,.335,.377]), axis: V = [0,.75,.66];
  p.tube(can,'blue',plus(c,[0,.039,.091]),end,.031,10);
  p.lathe(can,brass,end,axis,[[-.05,.03],[.03,.069],[.041,.067],[.049,.001]],14);
  const reel = 'reel', o: V = [-.949,1.599,.842];
  p.node(reel,o);
  p.tube(body,dark,plus(o,X,.129),plus(o,X,-.122),.042,10,true);
  for (const a of circle(5)) p.tube(reel,'red',plus(o,X,-.104),plus(o,[-.104,.229*cos(a),.229*sin(a)]),.015);
  p.lathe(reel,'red',o,X,[[-.12,.219],[-.12,.24],[-.086,.24],[-.086,.219]],24);
  for (const r of [.112,.15,.188]) thread(p,reel,'leaf',steps(p.count(99,50,18),0,4*tau).map(a=>plus(o,[-.056+.005*a,r*cos(a),r*sin(a)])),.021,X);
  thread(p,reel,leaf,[[-.99,1.78,.859],[-.985,1.805,.596],[-.98,1.71,.548],[-.979,1.297,.542]],.019,X);
  p.tube(reel,brass,[-.979,1.316,.542],[-.979,1.221,.542],.026,8,true);
}

function ridge(p: Press) {
  const pole: V = [0,2.424,-.328];
  p.tube(body,dark,pole,plus(pole,Y,.784),.017,10,true);
  for (const y of [.04,.614,.775]) pebble(p,body,brass,plus(pole,Y,y),[.041,.039,.041]);
  const arrow = 'vane', o = plus(pole,Y,.69);
  p.node(arrow,o);
  p.tube(arrow,brass,plus(o,X,-.357),plus(o,X,.308),.013);
  p.lathe(arrow,brass,plus(o,X,.261),X,[[0,.001],[0,.068],[.151,.001]],6);
  for (const s of sides) p.box(arrow,brass,plus(o,[-.248,.034*s,0]),[.168,.052,.017],0,undefined,roll(-s*.387));
  const blue = 'blue', skin = 'skin', hat = 'cap';
  pebble(p,body,blue,[0,2.522,-.068],[.15,.196,.137],16);
  pebble(p,body,skin,[0,2.741,-.124],[.129,.128,.119],16);
  pebble(p,body,skin,[0,2.722,-.239],[.043,.037,.042]);
  for (const s of sides) {
    pebble(p,body,black,[s*.052,2.755,-.23],[.014,.019,.013]);
    pebble(p,body,'pink',[s*.088,2.709,-.207],[.029,.02,.026]);
    p.tube(body,'spruce',[s*.074,2.498,-.08],[s*.201,2.407,-.137],.063);
    pebble(p,body,'spruce',[s*.206,2.382,-.116],[.059,.099,.061]);
    pebble(p,body,black,[s*.228,2.363,-.179],[.073,.061,.111]);
    thread(p,body,blue,[[s*.095,2.609,-.11],[s*.173,2.563,-.209],[s*.15,2.573,-.252],[s*.035,2.627+.037*s,-.322]],.048,Y);
    pebble(p,body,skin,[s*.025,2.627+.037*s,-.322],[.049,.041,.048]);
  }
  for (let j=-2; j<=2; j++) pebble(p,body,cream,[j*.042,2.603+.022*Math.abs(j),-.209],[.046,.112,.047],10,j*.186);
  p.node(hat,[0,2.807,-.12]);
  // Take the section around the bend, so the upper side of the point stays outside the crown.
  const normal = (a:number,v:number): V => {
    const t = v*PI/2, bend = Math.atan2(.27*sin(t)+.453*v*v,.27*cos(t));
    return [sin(a),sin(bend)*cos(a),-cos(bend)*cos(a)];
  };
  p.skin(hat,'red',steps(p.count(24,16,8),0,tau),steps(p.count(16,12,9)),(a,v)=>{
    const t = v*PI/2;
    return plus([0,2.781+.172*sin(t),-.122+.172*(1-cos(t))+.151*v*v*v],normal(a,v),.143*(1-v)**1.23+.001);
  },(a,v)=>plus(normal(a,v),Y,.31*(1-v)),undefined,1,true);
  p.lathe(hat,'red',[0,2.788,-.122],Y,[[-.018,.114],[-.014,.148],[.009,.151],[.019,.128]],16);
}

function laundry(p: Press) {
  const o: V = [-.365,1.833,1.343];
  p.box(body,dark,o,[.723,.366,.084],.019);
  p.skin(body,cream,steps(p.count(42,22,10),0,tau),steps(9),(a,t)=>{
    const r = .92+.14*sin(PI*t)-.72*t**5+.035*sin(11*a+2*t);
    return plus(o,[r*.328*cos(a),r*.161*sin(a),.318*t]);
  },a=>[cos(a),sin(a),.33],undefined,1,true);
  for (const s of sides) {
    thread(p,body,'blue',steps(12,-1,1).map(t=>plus(o,[s*(.131+.068*(1-t*t)),.169*t,.286*(1-t*t)])),.015,X);
    const at = plus(o,[s*.122,.017,.303]);
    for (const k of sides) p.box(body,'ochre',plus(at,[.014*k,0,.002*k]),[.023,.138,.029],.004,undefined,roll(s*.313+k*.116));
    pebble(p,body,dark,plus(at,Z,.019),[.015,.015,.012]);
  }
  if (!p.lod) for (const s of sides) {
    thread(p,body,'blue',steps(14,-1,1).map(t=>plus(o,[.272*t,.061*s,.267-.131*t*t])),.01,Y);
    for (const u of steps(6,-1,1)) p.box(body,cream,plus(o,[u*.124,.061*s,.278-.028*u*u]),[.019,.003,.009]);
  }
  p.tube(body,brass,plus(o,Z,.302),plus(o,Z,.327),.046,8,true);
}

await draw({ id:'shedload',head:[.528,.513,-1.631],brake:[.549,.517,1.456],colours,
  build(p) {
    house(p); turbine(p); allotment(p); ridge(p); laundry(p);
    for (const f of sides) {
      const z = depth(f)+f*.025;
      p.box(body,dark,[0,.509,z],[1.239,.21,.087],.018);
      p.tube(body,chrome,[-.61,.378,z],[.61,.378,z],.027,10,true);
      for (const s of sides) {
        p.tube(body,dark,[s*.469,.51,z],[s*.469,.612,1.189*f],.032);
        p.box(body,steel,[s*.373,.51,z+f*.051],[.056,.174,.016]);
        for (const y of [.449,.577]) p.tube(body,brass,[s*.373,y,z+f*.053],[s*.373,y,z+f*.071],.012,6,true);
      }
      for (let i=-4; i<=4; i++) p.box(body,black,[i*.073,.506,z+f*.047],[.042,.122,.015]);
    }
  },
  shadow(p) {
    p.box(body,black,[0,1.358,-.1],[1.708,1.415,2.84]);
    p.box(body,black,[0,.46,0],[1.16,.411,2.868]);
    for (const s of sides) p.box(body,black,[s*.46,2.211,-.1],[1.011,.074,3.084],0,undefined,roll(-s*.369));
    p.tube(body,black,plus(jet,Z,-2.027),plus(jet,Z,2.02),.383,10,true);
  },
});
