/** A vertical twin and a slipper of a chair. The front hub and the rim sit on the same axle. */
import { copyFileSync, mkdirSync } from 'node:fs';
import { CAR_SPEC } from '../../src/contracts.ts';
import { makerOf } from '../../src/shared/privateer/makers.ts';
import { Press, type V, type UV, type Surface, X, Y, Z, O, plus, mul, sub, mix, steps } from './press.ts';
import { bolt, headlight } from './shed_fittings.ts';
import { rail, front } from './open.ts';
import { body, black, chrome, dark, sides, paint } from './touring.ts';
import { crew, crewMaterials } from './crew.ts';
import { helmetMaterials } from './helmets.ts';

const { PI, sin, cos, max, abs } = Math, spec = CAR_SPEC.sidekick, base = 'assets/car/sidekick/';
const bike = .36, tub = -.392, fork: V = [bike, .33, -.725], rear: V = [bike, .33, .725], third: V = [-.84, .33, .445];
const beam: V = [bike, .902, -.715], pilot: V = [-.84, .69, .174], stop: V = [bike, .535, 1.061], tail: V = [-.84, .531, .781];
const gold = 'metal_brass', hide = 'saddle', alloy = 'metal_alloy', enamel = 'enamel', bars = 'bars';
const chart: UV = (_,u,v) => [.467+.519*u,.65+.336*v];
const leather: UV = ([x,y,z]) => [.48+.42*x+.127*z, .044+.21*y];
const saddlery: UV = ([x, y, z]) => [.48 + .445 * x + .203 * z, .675 + .083 * y + .009 * z];
const trim: UV = () => [.991,.994];
const latch = (p: Press, name: string, at: V, size: V, m = gold) => p.box(name,m,at,size,p.lod ? 0 : .003);
const bevel = (a: number) => Math.sign(a)*abs(a)**.79;

// Each station gives z, centre, half width and half height. Tangent along a station crossed with the slope through it.
function skin(p: Press, name: string, rows: number[][], x: number, uv: UV, opening = false) {
  const at = (a: number, j: number): V => {
    const [z,y,w,h] = rows[j];
    return [x+w*bevel(sin(a)),y+h*bevel(cos(a)),z];
  };
  const normal = (a: number, j: number): V => {
    const [u,v] = sub(at(a+.003,j),at(a-.003,j)), [dx,dy,dz] = sub(at(a,Math.min(rows.length-1,j+1)),at(a,max(0,j-1)));
    return [-v*dz,u*dz,v*dx-u*dy];
  };
  const span = (a: number, b: number, n: number, lo = -9, hi = 9) => {
    const js = rows.map((_,i) => i).filter(i => rows[i][0] >= lo && rows[i][0] <= hi);
    p.skin(name,paint,steps(n,a,b),js,at,normal,uv);
  };
  const n = p.count(12,7,4);
  if (opening) {
    const cut = 1.075;
    span(-PI,-cut,n); span(cut,PI,n); span(-cut,cut,n,-9,-.35); span(-cut,cut,n,.35,9);
    const rim = rows.map((_,i) => i).filter(i => abs(rows[i][0]) <= .35);
    for (const s of sides) {
      rail(p,body,hide,.018,rim.map(i => at(s*cut,i)));
      rail(p,body,chrome,.011,steps(n,-cut,cut).map(a => at(a,s < 0 ? rim[0] : rim.at(-1)!)));
      p.skin(name,hide,rim,[0,1],(j,t) => mix(at(s*cut,j),[x+s*.235,.268,rows[j][0]],t),mul(X,-s),leather,.73);
    }
  } else span(-PI,PI,3*n);
  for (const s of sides) {
    const i = s < 0 ? 0 : rows.length-1;
    p.skin(name,paint,steps(n,-PI/2,PI/2),1,(a,b) => at(b ? PI-a : a,i),mul(Z,s),trim);
  }
  return at;
}

function wheel(p: Press, name: string, at: V, spare = false) {
  const hub = name === 'wheel_FR' ? 'wheel_FL' : name, axis: V = spare ? [0,.98,.199] : X;
  const n = p.lod ? 16 : 40, r = p.lod ? 8 : 16, width = spec.tyre;
  p.node(name,at); p.node(hub,at);
  const tyre = p.lod ? [[-.033,.236],[-width,.277],[-.03,.32],[0,.327],[.03,.32],[width,.277],[.033,.236]] :
    [[-.033,.236],[-.047,.251],[-width,.277],[-.049,.301],[-.03,.32],[0,.327],[.03,.32],[.049,.301],[width,.277],[.047,.251],[.033,.236]];
  p.lathe(name,'tyre',at,axis,tyre,n,(_,u,v) => [1-u,v/(tyre.length-1)]);
  const radial = (a: number): V => spare ? [cos(a),.199*sin(a),-.98*sin(a)] : [0,cos(a),sin(a)];
  const on = (along: number, a: number, radius: number) => plus(plus(at,axis,along),radial(a),radius);
  if (!p.lod) for (const s of sides) for (const a of steps(32, 0, 2 * PI).slice(1)) {
    const t = a+.022*s, u = radial(t), v = radial(t+PI/2);
    p.box(name,'tyre',on(.019*s,t,.323),[.037,.011,.036],0,() => [.52,.5],[plus(axis,u,-.19*s),plus(u,axis,.19*s),v]);
  }
  p.lathe(name,chrome,at,axis,p.lod ? [[-.035,.245],[-.035,.226],[.035,.226],[.035,.245]] :
    [[-.035,.243],[-.036,.235],[-.024,.231],[-.014,.219],[.014,.219],[.024,.231],[.036,.235],[.035,.243]],n);
  if (!p.lod) p.lathe(name,enamel,at,axis,[[-.013,.218],[.013,.218]],n);
  p.lathe(hub,alloy,at,axis,[[-.059,.001],[-.058,.068],[-.042,.084],[.042,.084],[.058,.068],[.059,.001]],r);
  for (const s of sides) {
    p.lathe(hub,chrome,at,mul(axis,s),[[.05,.029],[.068,.022],[.068,.001]],r);
    if (!p.lod) {
      p.lathe(hub, dark, at, mul(axis, s), [[.058, .061], [.059, .053]], r);
      p.lathe(hub, gold, at, mul(axis, s), [[.061, .026], [.066, .026], [.067, .018]], 12);
      for (const a of steps(6, 0, 2 * PI).slice(1))
        p.lathe(hub, chrome, on(s * .059, a, .041), mul(axis, s), [[0, .006], [.004, .006], [.004, .001]], 6);
    }
  }
  for (let i = 0, spokes = p.count(36,20,10); i < spokes; i++) {
    const a = i*2*PI/spokes, s = i%2 ? 1 : -1, b = a+(i%4 < 2 ? -.47 : .47);
    p.tube(hub,chrome,on(s*.041,b,.077),on(s*.008,a,.23),p.count(.0029,.004,.006),p.count(4,3,3));
  }
}

function guard(p: Press, name: string, at: V, row: number, lo: number, hi: number) {
  const arc = (a: number, t: number) => plus(at,[.078*t,cos(a)*(.381-.038*t**4),sin(a)*(.381-.038*t**4)]);
  const u = steps(p.count(20,9,7),lo,hi), v = p.lod === 2 ? [-1,0,1] : p.lod ? [-1,-.71,0,.71,1] : [-1,-.93,-.71,0,.71,.93,1];
  p.skin(name,paint,u,v,arc,(a,t) => [2*t**3,cos(a),sin(a)],(_,a,t) => [.53+.44*(a-lo)/(hi-lo),row+t*.031]);
  if (!p.lod) for (const s of sides) {
    rail(p,name,chrome,.0045,u.map(a => arc(a,s)));
    for (const a of [lo+.27,hi-.26]) p.tube(name,dark,arc(a,s),plus(at,X,.068*s),.007);
  }
}

function lights(p: Press) {
  const r = 'caliper_RR', c = 'caliper_RL', fine = !p.lod;
  headlight(p, bars, beam, .113);
  headlight(p, c, pilot, .041, gold);
  if (fine) {
    p.lathe(bars, enamel, beam, front, [[-.112, .047], [-.084, .093], [-.049, .119], [-.024, .12], [-.019, .113]], 24);
    p.lathe(bars, gold, beam, front, [[-.03, .121], [-.024, .121]], 24);
    for (const s of sides) bolt(p, bars, plus(beam, [.116 * s, 0, .049]), mul(X, s), .01, gold);
  }
  // Each ruby lamp has a continuous tail ring round a brighter stop light.
  const rim = fine ? 18 : 10;
  for (const [name,light] of [[r,stop],[c,tail]] as const) {
    p.lathe(name,enamel,light,Z,[[-.084,.024],[-.045,.054],[0,.058]],rim);
    p.lathe(name,chrome,light,Z,[[-.009,.058],[.003,.058],[.006,.05]],rim);
    p.lathe(name,'lamp_tail',light,Z,[[.005,.05],[.018,.045],[.022,.034]],rim);
    p.lathe(name,'lamp_brake',light,Z,[[.022,.034],[.025,.001]],rim);
    if (fine) p.lathe(name,'lamp_glass',light,Z,[[.007,.05],[.024,.046],[.031,.001]],rim);
  }
  latch(p,c,[-.84,.442,.843],[.253,.064,.017],enamel);
  p.skin(c,'paper',1,1,(u,v) => [-.84+.24*(u-.5),.442+.053*(.5-v),.853],Z,(_,u,v) => [.466+.521*u,.52+.11*v]);
}

function cycle(p: Press) {
  const fine = !p.lod, n = p.count(16,9,6), f = 'caliper_FR', r = 'caliper_RR', c = 'caliper_RL';
  wheel(p,'wheel_FR',fork); wheel(p,'wheel_RR',rear); wheel(p,'wheel_RL',third);
  p.node(f,fork); p.node(r,rear); p.node(c,third); p.node(bars,[bike,.952,-.478]);
  guard(p,f,fork,.56,-1.12,1.74); guard(p,r,rear,.64,-1.45,1.86); guard(p,c,third,.72,-1.67,1.85);
  const at = (s: number, w: number, y: number, z: number): V => [bike+s*w,y,z];
  for (const s of sides) {
    const point = (w: number, y: number, z: number) => at(s,w,y,z);
    const spindle = point(.098,.323,-.725), yoke = point(.098,.964,-.47);
    p.tube(f,alloy,spindle,mix(spindle,yoke,.47),.032,n,true);
    p.tube(bars,chrome,mix(spindle,yoke,.25),yoke,.023,n);
    p.tube(bars,enamel,mix(spindle,yoke,.67),yoke,.036,n,true);
    p.tube(bars,chrome,mix(spindle,yoke,.68),mix(spindle,yoke,.72),.037,n);
    if (fine) {
      for (const a of [.056, .416]) p.tube(f, gold, mix(spindle, yoke, a), mix(spindle, yoke, a + .018), .033, 16);
      bolt(p, f, plus(spindle, X, s * .034), mul(X, s), .015);
      p.tube(bars, gold, mix(spindle, yoke, .74), mix(spindle, yoke, .752), .037, 16);
      p.tube(bars, enamel, point(.239, 1.044, -.296), point(.257, 1.044, -.291), .027, 10);
    }
    p.tube(bars,dark,point(.097,.868,-.505),point(.086,.901,-.66),.014);
    const grip = point(.316,1.044,-.272);
    rail(p,bars,chrome,.014,[[bike,.964,-.437],point(.107,.964,-.437),point(.177,1.044,-.339),grip]);
    p.tube(bars,black,point(.241,1.044,-.296),point(.378,1.044,-.254),.019,n,true);
    p.tube(bars,chrome,point(.371,1.044,-.257),point(.383,1.044,-.253),.02,n,true);
    rail(p,bars,alloy,.007,[point(.232,1.044,-.301),point(.25,1.036,-.361),point(.362,1.029,-.332)]);
    if (fine) rail(p,bars,black,.004,[point(.228,1.044,-.302),point(.192,1.064,-.435),point(.129,.917,-.537),point(.085,.73,-.403)]);
    if (!p.lod) rail(p,body,chrome,.006,[point(.1,.27,.291),point(.158,.326,.323),point(.178,.34,.292)]);
    // Two cradles run under the crankcase. A narrow swinging arm inside each spring.
    rail(p,body,enamel,.023,[point(.044,.88,-.475),point(.09,.489,-.371),point(.096,.203,-.239),point(.102,.193,.197),point(.112,.31,.288),point(.095,.691,.492),point(.074,.694,.06),point(.044,.88,-.475)]);
    p.tube(body,enamel,point(.098,.205,.2),point(.082,.69,.062),.022);
    p.tube(r,enamel,point(.103,.34,.255),point(.102,.33,.726),.026);
    const foot = point(.115,.326,.694), top = point(.115,.694,.488);
    p.tube(r,chrome,foot,mix(foot,top,.73),.019);
    p.tube(body,enamel,mix(foot,top,.45),top,.033,n,true);
    if (!p.lod) for (let i=0; i<10; i++) p.tube(r,alloy,mix(foot,top,.06+i*.041),mix(foot,top,.079+i*.041),.031);
    p.tube(body,black,point(.096,.246,.068),point(.253,.246,.068),.021,n,true);
    p.tube(body,dark,point(.097,.693,.459),point(.122,.771,.335),.018);
    rail(p,body,chrome,.011,[point(.109,.679,.494),point(.143,.764,.617),point(.144,.767,.893)]);
  }
  p.tube(bars,alloy,at(-1,.109,.949,-.476),at(1,.109,.949,-.476),.031,n,true);
  lights(p);
  const wing: V = [.744,1.188,-.356], stalk = [bike+.219,1.038,-.302] as V;
  p.tube(bars,chrome,stalk,wing,.008);
  p.lathe(bars,chrome,wing,Z,[[-.026,.009],[-.014,.057],[.003,.066],[.009,.06]],n);
  p.lathe(bars,'mirror',wing,Z,[[.006,.06],[.006,.0001]],n);
  p.box(r,enamel,[.269,.414,.497],[.046,.072,.51],fine ? .014 : 0);
  p.tube(r,dark,[.272,.242,.733],[.272,.248,.181],.012,5);
  for (const z of [.623,.736,.867]) p.tube(body,chrome,[.213,.763,z],[.507,.763,z],.009);
}

function twin(p: Press) {
  const n = p.count(24,12,7), fine = !p.lod, crank: V = [bike,.353,-.09];
  // Black iron barrels with the fins showing silver at the edges. The two pipes turn out past the frame.
  p.lathe(body,alloy,crank,X,[[-.176,.001],[-.173,.121],[-.141,.155],[.143,.155],[.17,.122],[.176,.001]],n);
  p.box(body,dark,[bike,.324,.113],[.268,.206,.228],fine ? .037 : 0);
  for (const s of sides) {
    const x = bike+s*.083, m = mul(X,s), z = -.142;
    const pot: V = [x,.446,z];
    p.lathe(body,dark,pot,Y,[[0,.074],[.224,.077],[.224,.002]],n);
    if (fine) for (let j=0; j<10; j++) {
      const h = j*.02;
      p.lathe(body,alloy,pot,Y,[[h,.074],[h+.003,.092],[h+.008,.092],[h+.01,.074]],p.count(14,8,5));
    }
    p.box(body,alloy,[x,.651,z],[.164,.072,.18],fine ? .027 : 0);
    if (fine) for (const j of sides) {
      p.tube(body,chrome,[x+.045*j,.674,z],[x+.045*j,.694,z],.017,6,true);
      p.tube(body,chrome,[x+.037*j,.484,z+.085],[x+.037*j,.666,z+.097],.012);
    }
    p.lathe(body,alloy,crank,m,[[.161,.125],[.187,.107],[.195,.045],[.196,.001]],n);
    p.lathe(body,chrome,crank,m,[[.183,.113],[.193,.1],[.194,.091]],n);
    if (fine) for (const a of steps(8,0,2*PI).slice(1)) p.tube(body,dark,[bike+.183*s,.353+.104*sin(a),-.09+.104*cos(a)],[bike+.193*s,.353+.104*sin(a),-.09+.104*cos(a)],.006,6,true);
    if (fine) {
      p.lathe(body, enamel, crank, m, [[.194, .069], [.2, .063], [.201, .001]], n);
      p.lathe(body, gold, crank, m, [[.199, .055], [.203, .052], [.203, .049]], n);
      bolt(p, body, plus(crank, m, .203), m, .014, gold);
      rail(p, body, black, .006, [[x + s * .082, .625, z], [x + s * .114, .653, z + .036], [x + s * .093, .724, z - .024], [x, .752, z + .032]]);
    }
    const side = (x: number,y: number,z: number): V => [bike+x*s,y,z];
    p.tube(body,alloy,side(.087,.552,-.069),side(.092,.55,.092),.038,n);
    p.box(body,enamel,side(.104,.544,.197),[.085,.208,.216],p.lod ? 0 : .039);
    const pipe = [side(.078,.594,-.205),side(.105,.59,-.302),side(.138,.559,-.36),side(.151,.512,-.383),side(.155,.319,-.372),side(.153,.234,-.339),side(.151,.196,-.29),side(.149,.185,-.211),side(.146,.185,.182)];
    rail(p,body,chrome,.025,pipe);
    p.lathe(body,chrome,pipe.at(-1)!,Z,[[0,.025],[.08,.028],[.25,.052],[.667,.053],[.76,.039],[.833,.039],[.834,.033]],n);
    p.lathe(body,black,pipe.at(-1)!,Z,[[.833,.034],[.831,.001]],n);
  }
  skin(p,body,[[-.501,.821,.009,.033],[-.483,.818,.095,.086],[-.432,.82,.147,.113],[-.342,.817,.174,.124],[-.234,.809,.172,.12],
    [-.103,.796,.151,.103],[.008,.765,.109,.067],[.051,.751,.076,.04],[.067,.746,.026,.022]],bike,([,,z],a) => [.414+z*.758,.75+.185*a/PI]);
  const cap: V = [bike,.934,-.305];
  p.lathe(body,chrome,cap,Y,[[0,.042],[.014,.043],[.021,.031],[.021,.001]],n);
  if (fine) latch(p,body,plus(cap,Y,.023),[.049,.009,.013],dark);
  p.box(body,hide,[bike,.762,.212],[.309,.1,.433],.049,leather);
  p.box(body,hide,[bike,.767,.483],[.249,.079,.203],p.lod ? 0 : .036,leather);
  p.box(body,black,[bike,.736,.255],[.299,.056,.496],p.lod ? 0 : .026);
  if (fine) for (const s of sides) {
    rail(p,body,'wool',.003,[[bike+.121*s,.784,.007],[bike+.154*s,.784,.034],[bike+.154*s,.784,.378],[bike+.123*s,.784,.411]]);
    for (let i=0;i<5;i++) latch(p,body,[bike+.154*s,.75,.064+i*.071],[.006,.01,.011]);
  }
}

function chair(p: Press) {
  const fine = !p.lod;
  const rows = [[-1.133,.431,.018,.024],[-1.112,.433,.09,.087],[-1.057,.436,.158,.148],[-.969,.441,.221,.196],[-.85,.447,.262,.229],
    [-.667,.454,.289,.257],[-.48,.461,.305,.28],[-.35,.463,.313,.292],[-.218,.447,.315,.263],[-.057,.436,.317,.252],[.173,.441,.317,.253],
    [.287,.46,.316,.282],[.35,.464,.316,.303],[.421,.463,.315,.3],[.565,.458,.311,.277],[.673,.448,.302,.259],
    [.797,.436,.285,.229],[.894,.427,.244,.193],[.958,.416,.173,.138],[1.003,.415,.094,.081],[1.018,.414,.024,.029]];
  const outer = skin(p,body,rows,tub,([,,z],a) => [.513+.42*z,.26-.24*a/PI],true);
  for (const z of [-.374,.346]) {
    p.tube(body,dark,[tub-.182,.212,z],[bike-.071,.212,z],.026);
    p.tube(body,enamel,[tub+.15,.215,z],[bike-.088,.636,z*.83],.021);
    p.tube(body,chrome,[tub+.258,.217,z],[tub+.35,.217,z],.033);
  }
  p.tube('caliper_RL',dark,third,[tub,.324,.445],.034);
  p.box(body,hide,[tub,.332,.106],[.495,.13,.458],fine ? .048 : 0,leather);
  p.box(body,hide,[tub,.567,.29],[.492,.435,.1],fine ? .045 : 0,leather,[X,[0,.986,.166],[0,-.166,.986]]);
  p.box(body,black,[tub,.272,-.223],[.454,.036,.745]);
  if (fine) for (let j=-3; j <= 3; j++) {
    const x = tub + j * .058;
    p.lathe(body, hide, [x, .4, .207], [0, .986, .166], [[0, .026], [.328, .028], [.353, .023], [.36, .001]], 10, saddlery);
    for (const y of [.489, .657]) p.lathe(body, hide, [x, y, .196 + (y - .49) * .166], front, [[0, .009], [.005, .008], [.006, .001]], 7, leather);
  }
  // The screen rolls round at both ends, with a rubber foot and a wire bead.
  const lip: Surface = (u,v) => [tub+.293*u*(1-.103*v), .748-.137*u**2+v*(.256-.114*u**4),-.419+.087*u**2+v*.135];
  const us = steps(p.count(22,9,7),-1,1);
  p.skin('glass','glass',us,2,lip,front);
  rail(p,body,black,.014,us.map(u=>lip(u,0)));
  rail(p,body,chrome,.006,us.map(u=>lip(u,1)));
  for (const s of sides) {
    p.tube(body,chrome,lip(s,0),lip(s,1),.009);
    if (fine) {
      // Brass catches and a pair of windscreen stays.
      for (const u of [.33, .721, .948]) bolt(p, body, plus(lip(s * u, 0), front, .014), front, .006, gold);
      p.tube(body, chrome, lip(s, .53), [tub + s * .253, .616, -.112], .006);
      bolt(p, body, plus(lip(s, .53), X, s * .009), mul(X, s), .008, gold);
    }
    if (fine) rail(p,body,chrome,.008,rows.map((_,i) => outer(s*1.82,i)));
    rail(p,body,chrome,.012,[[tub+s*.19,.716,.47],[tub+s*.19,.775,.532],[tub+s*.19,.71,.829],[tub+s*.19,.605,.824]]);
  }
  const belt = (a: number,j: number): V => plus(outer(a,j),[sin(a),cos(a),0],.008);
  for (const j of [13,17]) {
    const arc = steps(p.count(26,10,8),-2.04,2.04);
    p.skin(body, hide, arc, [-.021, .021], (a, d) => plus(belt(a, j), Z, d), a => [sin(a), cos(a), 0], saddlery);
    for (const s of sides) latch(p,body,plus(belt(1.39*s,j),X,.006*s),[.013,.052,.054]);
  }
  wheel(p,'spare',[tub,.802,.661],true);
  p.lathe('spare',gold,[tub,.802,.661],[0,.98,.199],[[.052,.027],[.083,.029],[.089,.002]],10);
  if (fine) {
    const axle: V = [0, .98, .199], base: V = [tub, .802, .661];
    p.lathe('spare', chrome, base, axle, [[.065, .045], [.071, .046], [.076, .021]], 20);
    for (const s of sides) {
      const wing = plus(base, [s * .062, .103, .021]);
      p.tube('spare', gold, plus(base, axle, .084), wing, .009);
      p.lathe('spare', gold, wing, axle, [[-.01, .003], [.001, .014], [.009, .012], [.011, .001]], 10);
      p.box('spare', hide, [tub + s * .275, .806, .669], [.102, .11, .045], .014, saddlery, [X, axle, [0, -.199, .98]]);
      latch(p, 'spare', [tub + s * .276, .862, .68], [.055, .008, .045]);
    }
  }
  // The wicker hamper rides on the rack. The map pouch is buckled to the chair.
  p.box(body, 'cane', [bike, .874, .749], [.391, .207, .288], p.lod ? 0 : .021);
  p.box(body, 'cane', [bike, .98, .749], [.411, .047, .303], p.lod ? 0 : .014);
  if (p.lod < 2) {
    const weave: UV = (_, u, v) => [u * 1.94, v * 1.16];
    p.skin(body, 'wicker', 1, 1, (u, v) => [bike + .383 * (u - .5), 1.005, .749 + .275 * (v - .5)], Y, weave);
    for (const s of sides) {
      p.skin(body, 'wicker', 1, 1, (u, v) => [bike + .359 * (u - .5), .873 + .171 * (v - .5), .749 + s * .145], mul(Z, s), weave);
      p.skin(body, 'wicker', 1, 1, (u, v) => [bike + s * .197, .873 + .171 * (v - .5), .749 + .26 * (u - .5)], mul(X, s), weave);
      if (fine) for (const y of [.789, .955, .978]) {
        p.tube(body, 'cane', [bike - .191, y, .749 + s * .144], [bike + .191, y, .749 + s * .144], .007, 6);
        p.tube(body, 'cane', [bike + s * .195, y, .609], [bike + s * .195, y, .889], .007, 6);
      }
      const x = bike+s*.137;
      p.box(body, hide, [x, .887, .749], [.027, .246, .31], 0, saddlery);
      if (fine) {
        for (const d of sides) bolt(p, body, [x, 1.012, .749 + d * .115], Y, .005, gold);
        p.tube(body, gold, [x - .02, .895, .904], [x + .02, .895, .904], .004);
        for (const y of [.818, .85, .882]) p.tube(body, black, [x, y, .904], [x, y, .906], .0025, 5, true);
      }
      latch(p,body,[x,.945,.906],[.041,.036,.009]);
    }
    rail(p,body,hide,.012,[[.283,1,.741],[.302,1.056,.741],[.418,1.056,.741],[.437,1,.741]]);
  }
  p.box(body, hide, [-.71, .476, -.231], [.074, .227, .335], fine ? .019 : 0, saddlery);
  p.box(body, 'cane', [-.749, .453, -.231], [.006, .16, .285]);
  p.skin(body,'paper',1,1,(u,v) => [-.753,.449+.124*(.5-v),-.231+.264*(u-.5)],mul(X,-1),chart);
  p.box(body, hide, [-.755, .548, -.231], [.011, .085, .323], 0, saddlery);
  if (fine) {
    for (const t of steps(22, -.377, -.086)) p.box(body, 'wool', [-.762, .577, t], [.002, .002, .007]);
    p.skin(body, 'paper', 1, 1, (u, v) => [-.762, .541 + .038 * (.5 - v), -.231 + .169 * (u - .5)], mul(X, -1), (_, u, v) => [.466 + .521 * u, .52 + .11 * v]);
  }
  for (const s of sides) latch(p,body,[-.761,.514,-.231+.11*s],[.012,.034,.031]);
}

function papers(p: Press) {
  // Clip at the top, two sheets in the wind. Both faces of a page carry the bend arrows.
  const page = (name: string, curl: number, back = false) => p.skin(name,'paper',2,5,
    (u,v) => [.235*(u-.5),.304*(.5-v),(back ? .010 : .012)+curl*(v*v+.28*u*u)],back ? front : Z,(_,u,v) => [.015+.418*(back ? 1-u : u),.52+.467*v]);
  p.box('board',hide,O,[.252,.332,.019],0,leather); page('board',.002);
  p.skin('board','paper',1,1,(u,v) => [.215*(v-.5),.295*(.5-u),-.01],front,chart);
  p.box('board',chrome,[0,.15,-.012],[.101,.026,.011]);
  p.box('board',chrome,[0,.148,.021],[.101,.039,.023],p.lod ? 0 : .009);
  p.tube('board','scarlet',[.115,-.092,.021],[.115,.112,.021],.006,6,true);
  if (!p.lod) p.lathe('board','wool',[.115,-.092,.021],Y,[[-.019,.001],[0,.006]],6);
  page('leaf',.047); page('leaf',.047,true);
  for (const [name,m,hem] of [['silk','worsted','wool'],['woolly','wool','worsted']] as const) {
    const end = (n: number, bend: Surface) => {
      const path = steps(n), run = (ink: string, v: number[]) => p.skin(name,ink,[-1,0,1],v,bend,Y);
      if (p.lod) return run(m,path);
      run(m,path.slice(0,-3)); run(hem,path.slice(-4,-2)); run(m,path.slice(-3));
    };
    end(p.count(14,7,4),(v,t) => [.038*v+.069*sin(t*6)*t,-.035*t+.039*sin(t*9)+v*t*.018,.58*t-.032*v*v*t]);
    end(p.count(11,6,3),(v,t) => [.031*v+.098*t,-.049*t+.037*sin(t*9)-t*.043,.384*t]);
  }
  const stripe: [number, number] = [.991,.994];
  crew(p,'rider','wax',{ helmet:'basin',stripe }); crew(p,'reader','wax',{ passenger:true,helmet:'jet',stripe });
}

function clocks(p: Press) {
  const normal: V = [0,.746,.666], up: V = [0,.666,-.746];
  for (const s of sides) {
    const centre: V = [bike+.066*s,1.034,-.51], n = p.count(32,16,8);
    p.lathe(bars,black,centre,normal,[[-.085,.001],[-.08,.052],[0,.058]],n);
    p.lathe(bars,chrome,centre,normal,[[-.014,.058],[.006,.058],[.007,.052],[.001,.05]],n);
    p.lathe(bars,'dash',centre,normal,[[.001,.052],[.001,.0001]],n,([x,y,z]) =>
      [.5+.25*s+.245*(x-centre[0])/.052,.25-.245*((y-centre[1])*up[1]+(z-centre[2])*up[2])/.052]);
    const hand = s < 0 ? 'revs' : 'speed';
    p.box(hand,'scarlet',[0,.014,.004],[.003,.052,.002]);
    p.tube(hand,chrome,[0,0,.001],[0,0,.009],.005,8,true);
  }
}


/** From the other end of the yard keep the silhouette, daylight between the spokes and the colours of the two riders. */
function far(p: Press) {
  const n = 14;
  for (const [name,at,plate] of [['wheel_FR',fork,'caliper_FR'],['wheel_RL',third,'caliper_RL'],['wheel_RR',rear,'caliper_RR'],['spare',[tub,.802,.661],'']] as const) {
    const axis: V = plate ? X : [0,.98,.199], hub = name === 'wheel_FR' ? 'wheel_FL' : name;
    p.node(name,[...at]); p.node(hub,[...at]);
    p.lathe(name,'tyre',[...at],axis,[[-.04,.23],[-.05,.33],[.05,.33],[.04,.23]],n,(_,u,v) => [u,v/3]);
    p.lathe(name,alloy,[...at],axis,[[-.04,.235],[.04,.235]],n);
    p.lathe(hub,alloy,[...at],axis,[[-.068,.001],[0,.114],[.068,.001]],6);
    for (const a of steps(12,0,PI*2).slice(1)) {
      const spoke: V = plate ? [0,cos(a),sin(a)] : [sin(a),.199*cos(a),-.98*cos(a)];
      p.tube(hub,chrome,[...at],plus([...at],spoke,.238),.009,3);
    }
    if (!plate) continue;
    p.node(plate,[...at]);
    guard(p,plate,[...at],plate === 'caliper_FR' ? .56 : plate === 'caliper_RL' ? .72 : .64,-1.46,1.72);
  }
  p.node(bars,[bike,.952,-.478]);
  p.tube(bars,chrome,[.01,1.046,-.272],[.71,1.046,-.272],.025,4);
  p.tube(bars,dark,[bike,.935,-.494],[bike,1.046,-.272],.034);
  lights(p);
  p.tube(bars,chrome,[bike+.219,1.038,-.302],[.744,1.188,-.356],.01,4);
  p.lathe(bars,chrome,[.744,1.188,-.356],Z,[[-.021,.007],[0,.062],[0,.001]],8);
  p.lathe(body,alloy,[bike,.353,-.09],X,[[-.179,.001],[-.172,.144],[.172,.144],[.179,.001]],8);
  p.box(body,alloy,[bike,.534,-.108],[.338,.271,.199]);
  p.box(body,enamel,[bike,.544,.197],[.267,.208,.216]);
  p.box(body,hide,[bike,.731,.329],[.282,.162,.603]);
  for (const side of sides) {
    const x = bike+.112*side;
    p.tube(bars,chrome,[x,.33,-.725],[x,.951,-.469],.032);
    p.tube(body,dark,[x,.33,.725],[x,.763,.492],.027);
    rail(p,body,chrome,.033,[[x,.59,-.198],[x,.528,-.365],[x,.223,-.31],[x,.19,.115]]);
    p.tube(body,chrome,[x,.19,.115],[x,.187,.998],.047);
    p.tube(body,dark,[x,.33,.722],[x,.33,.223],.019,4);
    p.tube(body,chrome,[x,.676,.453],[x,.778,.87],.022,4);
    p.box(body,hide,[x,.887,.749],[.032,.248,.313],0,leather);
  }
  skin(p,body,[[-.5,.821,.082,.068],[-.337,.81,.176,.127],[.051,.751,.103,.044]],bike,([,,z],a) => [.414+z*.758,.75+.185*a/PI]);
  p.box(body,'wicker',[bike,.875,.749],[.4,.25,.296]);
  p.box(body,hide,[-.71,.476,-.231],[.074,.227,.335],0,leather);
  rail(p,body,hide,.016,[[.283,1,.741],[.302,1.056,.741],[.418,1.056,.741],[.437,1,.741]]);
  skin(p,body,[[-1.133,.435,.028,.034],[-1.04,.44,.166,.163],[-.857,.449,.263,.231],[-.35,.46,.314,.293],[.35,.46,.314,.293],[.818,.439,.284,.21],[.967,.416,.136,.128],[1.018,.414,.037,.055]],
    tub,([,,z],a) => [.513+.42*z,.26-.24*a/PI],true);
  p.box(body,hide,[tub,.41,.117],[.448,.1,.41]);
  p.tube(body,dark,[third[0],.311,.445],[bike,.313,.445],.042);
  p.skin('glass','glass',3,1,(u,v) => [tub+(u-.5)*.53,.713+v*.27,-.389+.101*v],front);
}

mkdirSync(base+'tex',{ recursive:true });
for (const lod of [0,1,2]) {
  const p = new Press(lod);
  // Motion blur indexes these four consecutively from FL. Both front parts get the same travel and spin.
  p.node('wheel_FL',fork); p.node('wheel_FR',fork); p.node('wheel_RL',third); p.node('wheel_RR',rear);
  if (lod === 2) far(p);
  else { cycle(p); twin(p); chair(p); clocks(p); }
  papers(p);
  p.write(base+(lod ? 'car_lod'+lod : 'car')+'.glb');
  const tris = [...p.nodes.values()].flatMap(n => n.parts).reduce((a,b) => a+b.index.length/3,0);
  console.log(lod,tris,p.nodes.size,'parts',new Set([...p.nodes.values()].flatMap(n => n.parts.map(t => t.material))).size,'materials');
}
const shadow = new Press(2);
shadow.box(body,paint,[tub,.442,-.03],[.587,.518,2.021],.164,trim);
shadow.box(body,paint,[bike,.532,-.036],[.34,.651,.951],.092,trim);
for (const at of [fork,rear,third]) shadow.lathe(body,'tyre',at,X,[[-.069,.0001],[-.069,.34],[.069,.34],[.069,.0001]],10);
shadow.write(base+'car_proxy.glb');
await Bun.write(base+'car.json',JSON.stringify({ eye:spec.eye,lamps:{ head:[beam,pilot],drive:[] },exhaust:spec.pipes,brake:[stop,tail] },null,1));

const tex = base+'tex/', other = 'assets/car/knucklebone/tex/', kit = await Bun.file(other+'materials.json').json();
const { brass, calf, worsted } = helmetMaterials;
const materials: Record<string,unknown> = { ...crewMaterials, brass, calf, worsted: { ...worsted, base:[.025,.079,.214], roughness:.66 } };
for (const m of ['paint','trim','metal_bright','metal_dark','glass','lamp_glass','lamp_reflector','mirror','lamp_head','lamp_tail','lamp_brake','tyre']) {
  materials[m] = kit[m];
  if (m !== paint) for (const file of Object.values(kit[m].textures ?? {})) copyFileSync(other+file,tex+file);
}
copyFileSync(other+'digits.png',tex+'digits.png');
const sheet = { color:'dash_col.webp' };
Object.assign(materials,{
  needles:{ needle_rpm:kit.needles.needle_rpm, needle_speed:{ ...kit.needles.needle_speed, full_value:160 } },
  saddle:{ base:[1,1,1], roughness:.56, textures:kit.interior.textures },
  enamel:{ base:[.015,.029,.026], roughness:.29, clearcoat:.7 },
  metal_alloy:{ base:[.48,.46,.429], metallic:.9, roughness:.38 },
  metal_brass:{ base:[.87,.49,.112], metallic:.85, roughness:.3 },
  wicker: { base: [1, 1, 1], textures: { color:'willow.webp' }, roughness: .78 }, cane: { base: [.512, .249, .09], roughness: .63 },
  paper:{ base:[1,1,1], roughness:.83, textures:sheet }, dash:{ base:[1,1,1], roughness:.46, textures:sheet },
});
// The seats, straps and map case use the same black and tan hide charts as bike_print.
for (const file of Object.values(kit.interior.textures) as string[]) copyFileSync('assets/car/flatpack/tex/' + file, tex + file);
await Bun.write(tex+'materials.json',JSON.stringify(materials,null,1));
if (Bun.spawnSync(['python3','art/range/sidekick.py',makerOf('sidekick')!.sign],{ stderr:'inherit' }).exitCode) throw Error('paint');
