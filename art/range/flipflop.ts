/** Parlour Long Thong. Run with bun art/range/flipflop.ts. */
import { Press, type V, type UV, X, Y, Z, mix, plus, mul, steps } from './press.ts';
import { sin, cos, PI, thread, pebble } from './flint.ts';
import { body, sides } from './touring.ts';
import { black, bright, build, dark, finish, gold, red } from './nitro.ts';
import { hinge } from '../../src/gfx/shed/flipflop.ts';

const shell = 'sandal', blue = 'lagoon', sun = 'sun', pink = 'rose', navy = 'navy', white = 'cream';
const materials = {
  sole: finish([.021,.071,.152],.75), lagoon: finish([.013,.56,.58],.75), sun: finish([1,.575,.028],.405,0,.34), rose: finish([.94,.029,.166],.44),
  navy: finish([.009,.034,.089],.58), cream: finish([1,.925,.761]), sand: finish([.883,.624,.294],.84),
  bed: { ...finish([1,1,1],.74), textures: { color:'bed.webp' } }, ticket: { ...finish([1,1,1]), textures: { color:'ticket.webp' } },
  shell: finish([.955,.098,.022],.34,0,.43), joint: finish([.412,.029,.024],.45), belly: finish([1,.486,.212],.56),
};
const bed = (z:number) => 1.052+.067*z+.026*cos(3*z)+.024*Math.max(0,-z-1.86);
const width = (z:number) => (.885-.055*z-.095*cos((z-.38)*2.47))*Math.sqrt(Math.max(0,1-(z/2.5)**6));
const path = (z:number) => .037*sin(z*2.07);
function sole(p: Press) {
  p.node(shell,hinge);
  const around = (from:number,to:number,n:number) => steps(n,from,to).slice(1);
  const zs = [-2.5,-2.495,-2.472,...around(-2.472,-1.78,p.count(14,10,6)),-1.714,-1.693,
    ...around(-1.693,-.799,p.count(11,7,4)),-.73,-.641,-.46,-.389,-.317,-.21,
    ...around(-.21,1.093,p.count(16,10,5)),1.176,1.239,1.312,...around(1.312,2.472,p.count(20,12,7)),2.495,2.5];
  const chart: UV = ([x,,z])=>[.5+x*216/512,.5+z*200/1024];
  // Follow the camber even at the toe and heel, where the two edges meet at a point.
  const normal = (z:number): V => [0,1,(bed(z-.001)-bed(z+.001))/.002];
  const opening = (z:number) => z>=-1.78 && z<=-.64 ? z<=-1.75 || z>=-.68 ? 0 : .269
    : z>=-.46 && z<1.31 ? z<-.395 || z>1.25 ? 0 : z<-.33 || z>1.19 ? .295 : .392 : 0;
  for (const s of sides) {
    const panel = (z:number,u:number,h=0): V => {
      const gap = opening(z), edge = path(z)+s*width(z), start = gap ? s*gap : path(z);
      return [start+u*(edge-start),bed(z)+h,z];
    };
    const count = p.count(7,4,1);
    p.skin(shell,'bed',zs,count,(z,u)=>panel(z,u),normal,chart);
    p.skin(shell,navy,zs,1,(z,u)=>panel(z,u,-.165),z=>mul(normal(z),-1));
    for (const [m,high,low] of [[blue,0,-.047],[white,-.047,-.061],[pink,-.061,-.109],[sun,-.109,-.128],[navy,-.128,-.165]] as const)
      p.skin(shell,m,zs,[high,low],(z,h)=>panel(z,1,h),mul(X,s));
    for (const [a,b] of [[-1.78,-.64],[-.46,1.312]])
      p.skin(shell,navy,zs.filter(z=>z>=a-.0001 && z<=b),[0,-.165],(z,h)=>panel(z,0,h),mul(X,-s));
    if (p.lod < 2) {
      thread(p,shell,blue,zs.map(z=>panel(z,1,-.007)),.011,Y);
      thread(p,shell,navy,zs.map(z=>panel(z,1,-.147)),.019,Y);
    }
  }
  if (!p.lod) for (let i=1;i<72;i++) {
    const x = .711*sin(i*.721), z = -2.045+.276*sin(i*3.271);
    if (Math.abs(x)>width(z)-.07) continue;
    const r = .005+.006*cos(i*.39)**2;
    pebble(p,shell,i%5 ? 'sand' : white,[x,bed(z)+.002,z],[r,.006,r*.83],5);
  }
  // The underside is exposed when the heel rises. Mould the tread round both openings.
  if (p.lod<2) for (const z of zs.slice(2,-2)) for (const s of sides) {
    const inner = opening(z)+.064, outer = width(z)-.044;
    if (outer < inner+.013) continue;
    const tread = (r:number,t:number): V => [s*r,bed(t)-.169,t];
    thread(p,shell,'sole',[tread(inner,z),tread((inner+outer)/2,z+.044),tread(outer,z)],.013,Y,5);
  }
  p.tube(shell,sun,plus(hinge,X,-.544),plus(hinge,X,.544),.043,12,true);
  for (const s of sides) {
    p.box(shell,navy,plus(hinge,[s*.391,.042,0]),[.158,.115,.143],p.lod ? 0 : .02);
    p.tube(shell,bright,plus(hinge,X,s*.545),plus(hinge,X,s*.561),.034,6,true);
  }
}

function straps(p: Press) {
  for (const s of sides) {
    // Centre, tilt and width of each station across the moulding.
    const band = (u:number,t:number,h=0): V => {
      const a = 1.35*sin(t*PI*.81), w = .105+.064*sin(PI*t), z = -.693+2.065*t;
      const x = .047+.66*(1-(1-t)**2.4), y = .962+.187*t+.431*sin(PI*t)**1.83;
      return [s*(x+u*w*cos(a)+h*sin(a)),y-u*w*sin(a)+h*cos(a),z];
    };
    const t = steps(p.count(27,18,7)), u = [-1,-.81,-.4,0,.4,.81,1];
    for (const k of sides) {
      p.skin(shell,k>0 ? sun : pink,u,t,(v,z)=>band(v,z,k*(.034+.017*(1-v*v))),[s*k,k,0]);
      p.skin(shell,pink,t,[-.034,.034],(z,r)=>band(k,z,r),[k*s,-k,0]);
      thread(p,shell,pink,t.map(z=>band(k,z)),.035,Z,p.count(10,6,4));
      if (p.lod<2) thread(p,shell,white,t.map(z=>band(.832*k,z,.039)),.006,Z,5);
    }
    // Follow the same stations as the strap. The hanging ticket clears the print even with the heel up.
    const n = t.length-1, bandRows = t.slice(Math.round(.11*n),1+Math.round(.38*n)), length = bandRows.at(-1)!-bandRows[0];
    p.skin(shell,'ticket',[-.58,-.4,0,.4,.58],bandRows,(v,z)=>band(v,z,.054-.017*v*v),[s,1,0],
      (_,v,z)=>[.5+s*(.5-(z-bandRows[0])/length)*.99,(315+132*v)/512]);
    if (!p.lod) for (let i=12;i<25;i++) {
      const z = i/27;
      thread(p,shell,pink,[band(-.52,z,.048),band(0,z-.023,.051),band(.52,z,.048)],.007,Z,4);
    }
    const plug = band(0,1);
    p.lathe(shell,pink,plug,Y,[[-.117,.108],[-.04,.139],[.048,.137],[.062,.109],[.062,.001]],p.count(22,13,8));
    p.tube(shell,sun,plus(plug,Y,.061),plus(plug,Y,.082),.071,12,true);
  }
  p.box(shell,pink,[0,.946,-.63],[.274,.17,.193],p.lod ? 0 : .065);
  p.box(shell,sun,[0,.981,-.634],[.252,.108,.151],p.lod ? 0 : .046);
  const knot: V = [.798,1.548,.353], card: V = [.907,1.359,.357];
  thread(p,shell,white,[[.661,1.307,.346],[.549,1.506,.353],[.626,1.671,.353],[.743,1.652,.353],knot,[.661,1.307,.346]],.009,Z);
  p.node('ticket',knot);
  for (const s of sides) {
    const hole = plus(card,[0,.085,s*.139]);
    thread(p,'ticket',white,[knot,hole],.008,Z);
    if (!p.lod) p.lathe('ticket',gold,hole,X,[[-.011,.01],[-.011,.021],[.011,.021],[.011,.01]],12);
  }
  p.box('ticket',white,card,[.014,.228,.423],p.lod ? 0 : .006);
  for (const s of sides) p.skin('ticket','ticket',1,1,(u,v)=>plus(card,[.008*s,.11-.22*v,s*(.205-.41*u)]),mul(X,s),(_,u,v)=>[.002+.996*u,(2+221*v)/512]);
}

function chassis(p: Press) {
  p.box(body,navy,[0,.165,.111],[.898,.112,4.326],p.lod ? 0 : .052);
  p.box(body,blue,[0,.23,.111],[.869,.057,4.265],p.lod ? 0 : .02);
  p.box(body,dark,[0,.32,.372],[.639,.122,1.936],p.lod ? 0 : .039);
  if (p.lod<2) for (let i=0;i<6;i++) {
    const z = 1.329+.131*i;
    p.box(body,navy,[0,.892,z],[.475,.039,.105],p.lod ? 0 : .01);
  }
  for (const s of sides) {
    p.tube(body,dark,[s*.246,.853,1.109],[s*.246,.895,2.233],.032);
    p.tube(body,blue,[s*.246,.869,1.121],[s*.246,.314,1.268],.028);
    p.tube(body,bright,[s*.246,.901,2.039],[s*.373,.868,2.063],.031);
  }
  p.tube(body,dark,[0,.377,-.843],[0,.438,1.558],.105,12,true);
  pebble(p,body,dark,[0,.448,1.563],[.241,.211,.234],p.count(18,11,7));
  for (const s of sides) {
    const at = (y:number,z:number): V => [s*.375,y,z], low = .278;
    const stations = [-2.016,-1.74,-1.034,-.626,-.23,.23,.701,1.123,1.558,2.044,2.237];
    const high = (z:number) => bed(z)-.238;
    for (let i=0;i<stations.length;i++) {
      const z = stations[i], a = at(low,z), b = at(high(z),z), last = stations[i-1];
      if (i) {
        p.tube(body,blue,at(low,last),a,.035);
        p.tube(body,blue,at(high(last),last),b,.032);
        if (i!==2) p.tube(body,bright,i%2 ? at(low,last) : at(high(last),last),i%2 ? b : a,.023);
      }
      if (i%2===0 || i===7) {
        p.tube(body,navy,a,b,.031);
        p.tube(body,bright,b,plus(b,X,s*.055),.022,6,true);
        p.tube(body,blue,a,[-a[0],a[1],a[2]],.028);
      }
      if (i===0 || i===7 || i===10) p.tube(body,dark,b,[-b[0],b[1],b[2]],.036);
    }
    p.tube(body,blue,at(.274,-2.01),plus(hinge,X,s*.36),.036);
    p.tube(body,dark,at(high(-2.01),-2.01),plus(hinge,X,s*.36),.038);
    for (const z of [.182,.89]) p.tube(body,dark,at(.298,z),[s*.234,.668,z],.036);
    const a = at(.315,1.51), b = at(.852,1.13);
    p.tube(body,bright,a,b,.052);
    if (p.lod<2) thread(p,body,sun,steps(p.count(71,38,18),0,1).map(t=>plus(mix(a,b,t),[.074*sin(t*PI*14),.043*cos(t*PI*14),.062*cos(t*PI*14)])),.012,X,5);
    p.tube(body,dark,at(.306,2.202),[s*.125,.548,2.207],.03);
    p.tube(body,dark,at(.901,2.154),[s*.132,.582,2.193],.025);
  }
  const bucket: V = [0,.57,2.041], n = p.count(36,18,8);
  p.lathe(body,sun,bucket,Z,[[0,.001],[0,.153],[.422,.229],[.441,.239],[.452,.23],[.45,.211],[.32,.18]],n);
  p.lathe(body,pink,bucket,Z,[[.355,.221],[.365,.229],[.383,.229],[.39,.221]],n);
  p.lathe(body,navy,bucket,Z,[[.345,.215],[.4,.196],[.445,.147],[.459,.001]],n);
  for (const s of sides) {
    p.tube(body,pink,plus(bucket,[s*.186,0,.336]),plus(bucket,[s*.269,0,.336]),.033,8,true);
    thread(p,body,pink,[plus(bucket,[s*.214,0,.397]),plus(bucket,[s*.096,0,.456]),plus(bucket,[0,0,.462])],.018,Y);
  }
  thread(p,body,pink,steps(n,0,PI).map(a=>plus(bucket,[.256*cos(a),-.268*sin(a),.336])),.014,Z);
}

function passenger(p: Press) {
  const name = 'crab', hold: V = [-.229,1.349,2.351], n = p.count(18,12,5);
  const c: V = [0,1.412,1.999], at = (x:number,y:number,z:number) => plus(c,[x,y,z]);
  p.node(name,hold);
  // A claw round the cross pin, and a much larger claw in the air.
  for (const s of sides) {
    const foot = plus(hold,X,s*.086);
    p.tube(shell,bright,foot,plus(foot,Y,-.152),.016,8,true);
  }
  p.tube(shell,bright,plus(hold,X,-.098),plus(hold,X,.098),.017,10,true);
  pebble(p,name,'belly',at(0,-.028,0),[.246,.109,.184],n);
  pebble(p,name,'shell',c,[.27,.132,.207],n);
  if (!p.lod) {
    // A pale lip on the lower edge of the shell and two ridges along its back.
    const lip = steps(32,0,2*PI).map(a=>at(.268*cos(a),-.018+.008*cos(6*a),.205*sin(a)));
    thread(p,name,'belly',lip,.007,Y,5);
    for (const s of sides) thread(p,name,red,steps(14,-.92,.92).map(a=>
      at(s*.115*cos(a),.12*cos(a),.208*sin(a))),.008,X,5);
  }
  for (const s of sides) {
    for (let i=0;i<4;i++) {
      const b = -.152+.082*i, reach = .383+.097*sin(PI*(i+.22)/4);
      const leg = [at(s*.153,-.044,b),at(s*.313,-.07,b*1.34),at(s*reach,.01,b*1.62),at(s*(reach+.05),-.115,b*1.85),at(s*reach,bed(c[2]+b*1.89)-c[1]+.004,b*1.89)];
      thread(p,name,'shell',leg,.024,Z,p.count(9,6,3),1,true);
      if (p.lod<2) for (const i of [1,2,3]) pebble(p,name,i===1 ? 'joint' : red,leg[i],[.03,.031,.027],p.count(9,6,4));
    }
    const eye = at(s*.095,.182,.105);
    p.tube(name,'shell',at(s*.078,.035,.088),eye,.037,n);
    pebble(p,name,'joint',eye,[.061,.065,.058],n);
    pebble(p,name,black,plus(eye,Z,.019),[.055,.058,.053],n);
    if (p.lod<2) pebble(p,name,white,plus(eye,[.017,.026,.059]),[.012,.014,.013],7);
    const elbow = at(s*.31,-.014,.173), claw = s<0 ? hold : at(.363,.161,.216);
    thread(p,name,red,[at(s*.136,-.05,.109),elbow,claw],.039,X);
    pebble(p,name,'shell',elbow,[.058,.063,.056],n);
    if (s<0) {
      thread(p,name,'shell',steps(n,.21,PI*1.9).map(a=>plus(hold,[0,.057*sin(a),.058*cos(a)])),.035,X);
    } else {
      pebble(p,name,'shell',claw,[.127,.106,.087],n,.637);
      for (const t of sides) thread(p,name,'shell',[plus(claw,[t*.079,.014,0]),plus(claw,[.071+t*.08,.113,0]),plus(claw,[.129+t*.036,.195,0])],.043,Z,p.count(8,6,4),1,true);
    }
  }
  if (!p.lod) for (let i=0;i<15;i++) {
    const a = i*2.4;
    pebble(p,name,'belly',at(.199*cos(a),.089+.016*sin(i),.13*sin(a)),[.015,.011,.014],6);
  }
}

function proxy(p: Press) {
  p.box(body,blue,[0,.375,0],[.884,.483,4.434]);
  p.box(body,blue,[0,1.058,0],[1.604,.181,4.64],.08,undefined,[X,[0,.998,-.067],[0,.067,.998]]);
  for (const s of sides) {
    p.tube(body,sun,[0,.986,-.69],[s*.634,1.48,.412],.098,6,true);
    p.tube(body,sun,[s*.634,1.48,.412],[s*.711,1.133,1.423],.107,6,true);
    p.tube(body,black,[s*.48,.44,1.55],[s*.9,.44,1.55],.44,10,true);
    p.tube(body,black,[s*.62,.31,-1.55],[s*.76,.31,-1.55],.31,8,true);
  }
}
await build('flipflop',materials,p=>{ chassis(p); sole(p); straps(p); passenger(p); },proxy);
