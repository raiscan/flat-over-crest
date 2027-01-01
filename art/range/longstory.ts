/** Corran Long Story. Run with bun art/range/longstory.ts. */
import { Press, type V, X, Y, Z, plus, mul, steps } from './press.ts';
import { sin, cos, PI, thread, tau } from './flint.ts';
import { body, sides, tag } from './touring.ts';
import { black, bright, build, dark, finish, gold, red } from './nitro.ts';

const materials = {
  paper: finish([1,.925,.76],.72), cedar: finish([.82,.51,.269],.69), grain: finish([.529,.236,.083],.68),
  rubber: finish([.925,.165,.294],.79), yellow: finish([1,.478,.006],.31,0,.69), hide: finish([.192,.012,.016],.41),
  silk: finish([.852,.009,.025],.44), graphite: finish([.043,.046,.054],.35),
  story: { ...finish([1,1,1],.34,0,.66), textures: { color: 'story.webp' } }, page: { ...finish([1,1,1],.71), textures: { color: 'page.webp' } },
};

function pencil(p: Press) {
  const end = .737, start = -2.943, centre: V = [0,.415,0];
  // A round cutter leaves an arc on each of the six flats.
  for (let j = 0; j < 6; j++) {
    const a = j*PI/3, out: V = [cos(a),sin(a),0], sign = out[0];
    const face = (u: number,r: number,z: number): V => plus(centre,[r*(out[0]-u*out[1]/Math.sqrt(3)),r*(out[1]+u*out[0]/Math.sqrt(3)),z]);
    const edge = (u:number) => -3.28+.132*u*u, row = steps(p.count(16,10,5),-1,1);
    const cone = (u:number,t:number) => face(u,.004+.235*t,-4.05+t*(edge(u)+4.05));
    p.skin(body,'graphite',row,[0,.201],cone,out);
    p.skin(body,'cedar',row,[.201,1],cone,out);
    if (!p.lod) for (let i=1;i<16;i++) {
      const u = .123*i-1, l = .23+.39*(1+sin(17*j+i*3.7))*.5;
      p.skin(body,'grain',1,[0,.48,1],(w,t)=>plus(cone(u+w*(.003+.025*sin(PI*t)),l+.32*t),out,.001),out);
    }
    p.skin(body,'yellow',row,1,(u,t)=>face(u,.239,edge(u)+(start-edge(u))*t),out);
    const wall = (u:number,z:number) => face(u,.239+.04*(z-start)/(end-start),z);
    if (j===1 || j===2) {
      const s = Math.sign(sign);
      p.skin(body,'story',[-1,1],[start,end],wall,out,(_,u,z)=>[.5+s*(.5-(z-start)/(end-start))*.996,(808-s*u*93)/1024]);
    } else if (j%3) {
      p.skin(body,'hide',[-1,1],[start,end],wall,out);
      p.skin(body,red,[-.87,-.75],[start,end],(u,z)=>plus(wall(u,z),out,.0015),out);
    } else for (const k of [0,1]) {
      const z = (v:number) => (start+end)/2 - sign*(v+k-1)*(end-start)/2;
      p.skin(body,'story',[-1,1],1,(u,v)=>wall(u,z(v)),out,(_,u,v)=>[.002+.996*v,((j===0?2:0)*176+k*176+88-86*sign*u)/1024]);
    }
    for (const z of [start,end-.028]) p.skin(body,gold,[-1,1],[z-.012,z+.012],(u,v)=>plus(wall(u,v),out,.002),out);
    p.skin(body,'graphite',[-1,1],1,(u,t)=>face(u,.279*t,end),()=>Z);
    p.skin(body,'yellow',[-1,1],1,(u,t)=>face(u,.282,end-.022*t),out);
  }
  p.tube(body,'graphite',[0,.415,-4.05],[0,.415,-4.025],.006,7,true);
}

function frame(p: Press) {
  p.box(body,dark,[0,.18,1.657],[.615,.071,2.096],.022);
  p.box(body,'hide',[0,.428,1.795],[.64,.556,.049],.016);
  p.tube(body,dark,[0,.445,2.772],[0,.445,3.47],.125,14,true);
  p.tube(body,dark,[0,.41,3.28],[0,.66,3.507],.146,12,true);
  for (const s of sides) {
    const a = (y:number,z:number): V => [s*.318,y,z], top: V = [s*.489,1.977,3.2], heel: V = [s*.489,2.079,3.796];
    for (const y of [.235,.562]) p.tube(body,red,a(y,.68),a(y,3.565),.03);
    const rail = [.724,1.112,1.47,1.784,2.21,2.672,3.055,3.565];
    for (const [i,z] of rail.entries()) {
      const h = i%2 ? .235 : .562, point = a(h,z);
      if (i) p.tube(body,red,a(.797-h,rail[i-1]),point,.021);
      if (i===3 || i===7) p.tube(body,dark,a(.235,z),a(.562,z),.029);
      if (p.lod<2) p.tube(body,bright,point,plus(point,X,s*.041),.017,6,true);
    }
    p.skin(body,'hide',[.742,1.78],[.235,.534],(z,y)=>[s*.304,y,z],mul(X,s));
    p.tube(body,gold,a(.54,.739),a(.54,1.793),.012);
    p.tube(body,dark,a(.53,2.85),top,.033);
    p.tube(body,dark,a(.43,3.51),heel,.033);
    p.tube(body,bright,a(.53,3.51),top,.019);
    p.tube(body,bright,heel,a(.555,2.928),.016);
    p.tube(body,dark,plus(top,Z,-.294),plus(heel,Z,.21),.04);
    p.tube(body,dark,a(.555,3.51),[-heel[0],heel[1],heel[2]],.014);
    for (const point of [top,heel]) {
      p.box(body,gold,point,[.105,.076,.111],p.lod?0:.013);
      p.tube(body,bright,point,plus(point,X,s*.065),.019,6,true);
    }
    const roller: V = [s*.229,.088,3.985];
    for (const y of [.235,.562]) p.tube(body,dark,a(y,3.3),roller,.022);
    p.tube(body,bright,roller,[-s*.318,.235,3.398],.013);
    p.tube(body,black,plus(roller,X,-.03),plus(roller,X,.03),.065,12,true);
    p.tube(body,gold,plus(roller,X,-.036),plus(roller,X,.036),.028,8,true);
  }
  const ferrule: V = [0,.741,3.31], n = p.count(48,24,14);
  p.lathe(body,gold,ferrule,Z,[[0,.001],[0,.227],[.018,.24],[.504,.24],[.522,.235],[.522,.199]],n);
  for (const k of [.022,.081,.109,.395,.422,.481])
    p.lathe(body,gold,ferrule,Z,[[k-.011,.239],[k,.25],[k+.011,.239]],n);
  p.lathe(body,'rubber',ferrule,Z,[[.51,.229],[.696,.229],[.73,.215],[.74,.198],[.74,.001]],n);
  p.lathe(body,'hide',ferrule,Z,[[.74,.107],[.741,.1]],n);
  if (!p.lod) for (const a of steps(24,0,tau).slice(1))
    p.tube(body,'hide',plus(ferrule,[.24*sin(a),.24*cos(a),.173]),plus(ferrule,[.24*sin(a),.24*cos(a),.34]),.004,5);
}

function book(p: Press) {
  const U = steps(p.count(22,13,7));
  for (const s of sides) {
    const page = (u:number,v:number,h=0): V => [s*(.012+u*1.005),1.869+.225*v+.164*sin(PI*u)+.039*u+h,2.84+1.18*v];
    const skin = (m:string,h:number,n:V) => p.skin(body,m,U,1,(u,v)=>page(u,v,h),n);
    // The loose corners must carry the same lines as the fixed leaves below them.
    const print = (u:number,v:number): [number,number] => [.5+s*(.001+.498*u),.002+.996*v];
    p.skin(body,'page',U,1,(u,v)=>page(u,v),Y,(_,u,v)=>print(u,v));
    skin('hide',-.131,mul(Y,-1));
    for (const [h,t,m] of [[-.131,-.097,'hide'],[-.097,0,'paper']] as const) {
      for (const v of [0,1]) p.skin(body,m,U,[h,t],(u,y)=>page(u,v,y),mul(Z,2*v-1));
      p.skin(body,m,1,[h,t],(v,y)=>page(1,v,y),mul(X,s));
    }
    if (p.lod<2) for (const h of [-.09,-.069,-.044,-.021]) {
      for (const v of [0,1]) thread(p,body,'cedar',U.map(u=>page(u,v,h)),.0027,Z,4);
      p.tube(body,'cedar',page(1,0,h),page(1,1,h),.003,4);
    }
    for (const v of [0,1]) thread(p,body,gold,U.map(u=>page(u,v,-.109)),.007,Z,5);
    p.box(body,'hide',page(1,.5,-.105),[.079,.062,1.227],.015,undefined,[X,[0,.982,-.187],[0,.187,.982]]);
    if (p.lod<2) for (const v of [.036,.964]) {
      p.box(body,gold,page(1,v,-.105),[.087,.069,.126],.009,undefined,[X,[0,.982,-.187],[0,.187,.982]]);
      const stud = page(1,v,-.105);
      p.tube(body,'hide',plus(stud,X,.042*s),plus(stud,X,.048*s),.011,6,true);
    }
    // The free edges rise from straight folds parallel to the trailing edge.
    for (const k of [0,1]) {
      const name = (k ? 'leaf_' : 'corner_')+tag(s), v = .615;
      p.node(name,page(0,v,.18));
      const min = k ? .274 : .58;
      const sheet = (u:number,t:number): V => page(u,v+t*(1-v),.006+.012*k+t*t*(.038+.068*k)*(.35+u*.76));
      p.skin(name,'page',steps(p.count(12,8,4),min,1),4,sheet,Y,(_,u,t)=>print(u,v+t*(1-v)));
      p.skin(name,'paper',steps(p.count(12,8,4),min,1),4,(u,t)=>plus(sheet(u,t),Y,-.002),mul(Y,-1));
    }
  }
  p.tube(body,'hide',[0,1.81,2.811],[0,2.047,4.05],.082,p.count(22,14,9),true);
  p.tube(body,'silk',[0,1.891,2.92],[0,2.108,4.046],.016,7);
  for (let i=0;i<3;i++) {
    const name = ['ribbon','fold','tail'][i], centre: V = [0,2.106,4.057+i*.233];
    p.node(name,centre);
    const ribbon = (u:number,t:number): V => plus(centre,[u*.069,.007*sin(u*PI)*sin(t*PI),.233*t-(i===2?.069*t*(1-Math.abs(u)):0)]);
    for (const s of sides) {
      p.skin(name,'silk',6,3,ribbon,mul(Y,s));
      thread(p,name,gold,steps(3).map(t=>ribbon(s,t)),.0026,X,4);
    }
  }
}

function proxy(p: Press) {
  p.box(body,'paper',[0,.412,-1.168],[.49,.485,4.345]);
  p.tube(body,'cedar',[0,.415,-4.05],[0,.415,-3.295],.122,6,true);
  p.box(body,'hide',[0,.583,2.433],[.675,.74,2.983]);
  p.box(body,'paper',[0,2.029,3.434],[2.07,.158,1.187]);
  for (const s of sides) {
    p.tube(body,dark,[s*.31,.41,3.47],[s*.484,2,3.42],.062,5,true);
    p.tube(body,black,[s*.476,.46,3.3],[s*.923,.46,3.3],.46,12,true);
    p.tube(body,black,[s*.37,.28,-3.3],[s*.47,.28,-3.3],.28,8,true);
  }
}
await build('longstory',materials,p=>{ pencil(p); frame(p); book(p); },proxy);
