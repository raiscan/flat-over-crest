/** The torii drops the last .24 into two brass sockets. The two falls
 * run opposite ways over .074 pulleys. Each parasol has eight hinged ribs. */
import type { Vec3 } from '../../../contracts.ts';
import { catchAt, ease } from '../motion.ts';
import type { Work } from '../work.ts';
import { BLUE, GOLD, NICKEL, OAK, enamel, glow, steel, tau, wood, type Bench } from './bench.ts';

const { PI, sin, cos } = Math;
const x = 6.98, z = -.304, foot = .457, roof = 1.653, pulley = .074;
const red = enamel(0xd52a10), ink = steel(0x202536), cream = enamel(0xffecd2), bark = wood(0x55372e);
const trees = [[6.176,1.096,-.13,.44],[8.023,1.229,-.863,.518],[7.889,1.053,.267,.419]];
const paper = [0xffadb3,0xffe0da,0xff8ea3];
const ribs = 8;
function beam(k: Bench) {
  for (const j of [-1,1]) {
    const a = x+j*.53;
    k.cylinder(a,foot-.112,z,.088,1.244,red,k.small?10:18,.072);
    k.cylinder(a,foot+.173,z,.096,.031,ink,12);
    k.cylinder(a,roof-.356,z,.083,.021,GOLD,12);
    k.cylinder(a,roof-.127,z,.112,.066,GOLD,12);
    k.board(a,roof-.201,z,.181,.092,.216,red);
    k.board(a,roof-.099,z,.221,.064,.257,cream);
  }
  k.board(x,roof-.336,z,1.495,.075,.117,red,.013);
  k.board(x,roof-.268,z,.093,.21,.117,red);
  k.board(x,roof-.272,z+.074,.144,.203,.055,GOLD);
  k.disc(x,roof-.177,z+.11,.055,.03,ink,12);
  for (let j=0; j<5; j++) k.disc(x+.026*sin(tau*j/5),roof-.177+.026*cos(tau*j/5),z+.128,.018,.009,cream,7);
  // Straw rope, with the little folded slips of paper over the road.
  if (!k.small) for (let j=-10; j<10; j++) {
    const u = j*.05, v = u+.05, y = roof-.452+.307*u*u;
    k.rod([x+u,y,z+.097],[x+v,roof-.452+.307*v*v,z+.097],.016,j%2?GOLD:OAK);
    if (j%4===0) for (let i=0; i<3; i++)
      k.box(x+u+.026*(i%2),y-.043*(i+1),z+.097,.052,.045,.011,cream);
  }
  for (let i=-6; i<=6; i++) {
    const d = i/6;
    k.at(x+.139*i,roof+.071*d*d,z,'z',.17*d,()=>{
      k.box(0,-.075,0,.144,.079,.215,red);
      k.box(0,.003,0,.145,.013,.241,cream);
      k.board(0,.014,0,.147,.079,.272,ink,k.small?0:.008);
    });
  }
  for (const j of [-1,1]) k.at(x+j*.963,roof+.103,z,'z',j*.42,()=>{
    k.board(0,.006,0,.109,.082,.276,ink);
    k.bolt(.026*j,.046,.146,.027,GOLD);
  });
}
function lantern(k: Bench, a: number) {
  k.cylinder(a,roof-.255,z,.009,.233,ink,6);
  k.cylinder(a,roof-.213,z,.058,.029,GOLD,10);
  k.cylinder(a,roof-.184,z,.059,.12,glow(0xffa53a),10,.079);
  k.cylinder(a,roof-.065,z,.081,.023,ink,10);
  if (!k.small) for (let j=0; j<4; j++) k.cylinder(a,roof-.175+j*.027,z,.065+j*.005,.007,red,10);
  k.cylinder(a,roof-.283,z,.01,.064,red,8,.023);
}
function blossom(k: Bench, i: number, j: number, r: number) {
  const n = k.small?2:4;
  for (let m=0; m<=n; m++) {
    const a = (m/n-.5)*tau/ribs, tip = r*(m===n/2?1.04:1), h = m%2?.018:0;
    const v = k.vertex(0,0,0,paper[i]);
    k.vertex(.68*r*sin(a),-.154*r+h,.68*r*cos(a),m%2?paper[i]:0xffc5c9);
    k.vertex(tip*sin(a),-.39*r+h,tip*cos(a),j%2?paper[i]:0xffbdc6);
    k.vertex(tip*sin(a),-.433*r+h,tip*cos(a),0xd3425c);
    if (m) {
      k.face(v,v-3,v+1); k.face(v-3,v-2,v+2,v+1); k.face(v-2,v-1,v+3,v+2);
    }
  }
  if (!k.small) k.rod([0,-.01,0],[0,-.17*r,r*.68],.009,bark);
  k.rod([0,-.17*r,r*.68],[0,-.426*r,r*1.04],.008,OAK);
  if (!k.small) for (let h=0; h<5; h++) {
    const a = tau*h/5;
    const flower = j%2?cream:0xd14863;
    const u = .028*sin(a), v = .028*cos(a);
    const p = k.vertex(0,-.247*r,.811*r,flower);
    k.vertex(u-.54*v,-.248*r+.46*v,.811*r+v+.54*u,flower);
    k.vertex(1.57*u,-.244*r+.68*v,.811*r+1.57*v,flower);
    k.vertex(u+.54*v,-.248*r+.46*v,.811*r+v-.54*u,flower);
    k.face(p,p+1,p+2,p+3);
  }
}
export function sakura(): Work {
  const feet: number[] = [], wheels: number[] = [], weights: number[] = [], lights: number[] = [];
  const branches: number[] = [], fans: number[] = [], axes: Vec3[] = [], petals: number[] = [];
  let gate: number;
  return {
    land:'sakura',length:2.25,
    sounds:[
      {at:.1,kind:'chain',weight:.6,long:.65,pos:[x,foot,z]},
      {at:.75,kind:'clunk',weight:.63,pos:[x,foot,z]},
      {at:1.17,kind:'paper',weight:.5,long:.33,pos:[6.176,1.096,-.13]},
      {at:1.51,kind:'paper',weight:.5,long:.36,pos:[8.023,1.229,-.863]},
      {at:1.88,kind:'paper',weight:.6,long:.37,pos:[7.889,1.053,.267]},
      {at:2.25,kind:'bell',weight:.3,pos:[x,roof,z]},
    ],
    build(k,small) {
      gate = k.piece('gate',()=>beam(k));
      for (let i=0; i<2; i++) {
        const s = i*2-1, a = x+.53*s, b = a+.133*s;
        lights[i] = k.piece('lantern '+i,()=>lantern(k,x+.839*s));
        feet[i] = k.piece('socket '+i,()=>{
          k.cylinder(a,foot-.381,z,.2,.405,ink,12,.144);
          k.cylinder(a,foot+.024,z,.137,.113,BLUE,12);
          k.cylinder(a,foot+.137,z,.14,.033,GOLD,12);
          k.board(b,foot-.105,z-.022,.059,.584,.076,ink);
          k.disc(b,foot+.446,z+.061,.027,.185,NICKEL);
          for (const side of [-1,1]) k.cylinder(b+side*pulley,foot,z+.103,.008,.446,ink,6);
        });
        wheels[i] = k.piece('pulley '+i,()=>{
          k.disc(b,foot+.446,z+.103,pulley,.035,GOLD);
          k.bolt(b,foot+.446,z+.135,.023);
          k.bolt(b+.049,foot+.446,z+.135,.011,red);
        });
        weights[i] = k.piece('plumb bob '+i,()=>{
          k.cylinder(b+s*pulley,foot+.196,z+.103,.047,.117,GOLD,10,.036);
          k.cylinder(b+s*pulley,foot+.307,z+.103,.041,.021,red,8);
        });
      }
      for (let j=0; j<ribs; j++) axes[j] = [cos(tau*j/ribs),0,-sin(tau*j/ribs)];
      for (let i=0; i<trees.length; i++) {
        const [a,b,d,r] = trees[i];
        branches[i] = k.piece('cherry '+i,()=>{
          k.cylinder(a,-.066,d,.241,.265,0x605043,8,.186);
          k.cylinder(a,.196,d,.191,.033,0x517842,8,.173);
          k.cylinder(a,.218,d,.096,.284,ink,8,.08);
          k.cylinder(a,.497,d,.127,.026,GOLD,12);
          k.cylinder(a,.511,d,.059,b-.49,bark,10,.027);
          k.cylinder(a,b-.266,d,.057,.085,GOLD,10);
          k.cylinder(a,b-.004,d,.069,.047,red,12,.041);
          k.puff(a,b+.059,d,.034,.034,GOLD);
        });
        if (!small) petals[i] = k.piece('blossom '+i,()=>{
          for (let j=0; j<13; j++) {
            const u = 2.4*j, v = r*(.78+.193*sin(j*8));
            k.at(a+sin(u)*v,b-.22-.144*cos(j*3.88),d+cos(u)*v,'x',u,()=>{
              k.box(0,0,0,.048,.007,.029,j%2?0xff7795:0xffdbda,u);
            });
          }
        });
        for (let j=0; j<ribs; j++) fans.push(k.piece('fold '+i+j,()=>{
          k.at(a,b,d,'y',tau*j/ribs,()=>blossom(k,i,j,r));
        }));
      }
    },
    move(t,put) {
      const rise = 2.122*(catchAt(t,0,.594,.009)-1), fall = .24*(1-catchAt(t,.536,.75,.041));
      put(gate).shift(0,rise+fall,0);
      for (let i=0; i<2; i++) {
        const s = 2*i-1, b = x+.663*s;
        const post = put(feet[i]).shift(0,rise,0);
        put(wheels[i]).turn('z',-s*fall/pulley,b,foot+.446,z).follow(post);
        put(weights[i]).shift(0,-fall,0).follow(post);
        const u = Math.max(0,t-.69);
        put(lights[i]).turn('z',s*.41*sin(13*u)*Math.exp(-1.13*u),x+.839*s,roof,z)
          .light(.027+.28*ease(t,.62,.75)).follow(put(gate));
      }
      for (let i=0; i<trees.length; i++) {
        const tree = trees[i], u = t-i*.375;
        const post = put(branches[i]).shift(0,1.68*(catchAt(u,.565,1.27,.012)-1),0);
        if (petals.length) {
          const v = ease(u,1.29,2.58);
          put(petals[i]).turn('y',v*2.4,tree[0],tree[1],tree[2])
            .scale(.002+sin(PI*v)**.43,tree[0],tree[1],tree[2]).shift(-.324*v,-.871*v,.255*v).follow(post);
        }
        for (let j=0; j<ribs; j++) {
          const a = 1.135*(1-catchAt(u,1.092+j*.014,1.5,.086));
          put(fans[i*ribs+j]).turn(axes[j],a,tree[0],tree[1],tree[2]).follow(post);
        }
      }
    },
  };
}
