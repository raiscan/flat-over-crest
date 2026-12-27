/** Four courses, two turns of the .096 lead screw for each. The four
 * sails share a spindle but lock on to it a quarter turn apart. */
import { catchAt, ease } from '../motion.ts';
import type { Work } from '../work.ts';
import { BLUE, GOLD, OAK, enamel, felt, glass, steel, tau, wood, type Bench } from './bench.ts';

const { PI, sin, min, max } = Math;
const x = 2.52, y = .467, z = 2.844, lead = .096, step = 2*lead, hub = y+4*step, face = z+.411;
const chalk = 0xffefd0, sea = enamel(0x116579), scarlet = enamel(0xc12d1e), beam = wood(0x6d3a26);
const black = steel(0x252932), linen = felt(0xfff2c6);
function course(k: Bench, i: number) {
  const r = .363-.028*i, b = y+step*i, n = k.small?16:36;
  k.cylinder(x,b,z,r,step,chalk,n,r-.028);
  k.cylinder(x,b,z,r+.006,.019,i===0?sea:0xebc086,n);
  for (let j=0; j<(k.small?1:3); j++) {
    const a = (j-1)*tau/3+(i%2?.58:-.39);
    k.at(x,b,z,'y',k.small?a+tau/3:a,()=>{
      if (!i && j===(k.small?0:1)) {
        k.board(0,.009,r-.012,.144,.177,.033,beam);
        k.board(0,.018,r+.006,.117,.162,.022,sea);
        k.bolt(.038,.089,r+.024,.009,GOLD);
        return;
      }
      k.board(0,.02,r-.011,.137,.15,.027,sea);
      k.box(0,.031,r+.006,.106,.125,.012,glass(0x27414b));
      k.box(0,.079,r+.018,.115,.009,.01,chalk);
      k.box(0,.032,r+.017,.009,.123,.01,chalk);
      k.box(0,.014,r+.011,.162,.024,.086,scarlet);
      if (!k.small) for (const s of [-1,1]) {
        k.box(s*.095,.032,r-.013,.047,.13,.019,sea);
        for (let j=0; j<4; j++) k.box(s*.095,.044+.025*j,r,.039,.009,.009,BLUE);
      }
    });
  }
}
function sail(k: Bench) {
  k.board(0,.04,0,.037,.738,.026,beam,.006);
  k.board(.169,.226,0,.019,.516,.02,OAK,.004);
  for (let j=0; j<7; j++) {
    const v = .239+j*.084;
    k.box(.089,v,0,.209,.014,.025,beam);
    if (j===6 || j===2) continue;
    // A little belly in the canvas between spars.
    for (let i=0; i<=4; i++) {
      const h = .012+.018*sin(i*PI/4), u = .016+i*.037, cloth = j===5?scarlet:linen;
      const p = k.vertex(u,v+.006,h,cloth);
      k.vertex(u,v+.078,h,cloth);
      if (i) k.face(p-2,p,p+1,p-1);
    }
  }
  for (const a of [.095,.202,.768]) k.box(0,a,0,.044,.024,.032,GOLD);
}
function orchard(k: Bench) {
  for (let i=0; i<3; i++) {
    const a = x+[.671,.875,.461][i], b = z+[.19,-.16,-.424][i], v = .693+.174*(i%2);
    k.cylinder(a,.104,b,.234,.257,0xa74224,9,.149);
    k.cylinder(a,.304,b,.042,v-.304,beam,7,.026);
    for (const s of [-1,1]) {
      k.rod([a,v-.168,b],[a+.106*s,v,b+.056*s],.019,beam);
      k.puff(a+.119*s,v,b+.056*s,.14,.127,felt(i%2?0x708032:0x4b6b31));
    }
    k.puff(a,v+.076,b,.157,.144,felt(0x647830));
  }
}
export function terra(): Work {
  const slices: number[] = [], sails: number[] = [];
  let base: number, cap: number, drive: number, trees: number, nut: number, vane: number;
  return {
    land:'terra',length:2.25,
    sounds:[
      {at:.16,kind:'gear',long:1.34,weight:.48,pos:[x,y,z]},
      {at:.75,kind:'ratchet',long:.75,weight:.37,pos:[x,hub,z]},
      {at:1.5,kind:'clunk',weight:.52,pos:[x,hub,face]},
      {at:1.53,kind:'paper',long:.72,weight:.41,pos:[x,hub,face]},
      {at:2.25,kind:'wind',long:.75,weight:.48,pos:[x,hub,face]},
    ],
    build(k,small) {
      base = k.piece('millstone',()=>{
        k.cylinder(x,.139,z,.557,.257,OAK,24,.532);
        k.cylinder(x,.394,z,.528,.045,GOLD,24);
        k.cylinder(x,.438,z,.511,.03,0xb34d25,24);
        if (small) k.cylinder(2.169,y,3.099,.082,.022,OAK,10);
        if (!small) for (let i=0; i<20; i++) k.at(x,y,z,'y',tau*i/20,()=>{
          k.board(0,0,.433,.128,.022,.11,i%3?0xc97038:0xe89d53,.004);
        });
      });
      trees = k.piece('olives',()=>orchard(k));
      for (let i=0; i<4; i++) slices[i] = k.piece('limewash '+i,()=>course(k,i));
      drive = k.piece('flour screw',()=>k.screw(x,hub-.935,z,.122,.97,lead));
      cap = k.piece('mill cap',()=>{
        k.cylinder(x,hub-.054,z,.309,.082,sea,24);
        k.cylinder(x,hub+.027,z,.33,.034,beam,24);
        k.cylinder(x,hub+.06,z,.345,.281,scarlet,small?16:32,.054);
        k.cylinder(x,hub+.331,z,.058,.058,black,12,.042);
        if (!small) for (let i=0; i<16; i++) k.at(x,hub+.062,z,'y',tau*i/16,()=>{
          k.rod([0,0,.344],[0,.269,.065],.009,0xea5328);
        });
        k.cylinder(x,hub+.378,z,.014,.153,black,8);
        k.puff(x,hub+.407,z,.044,.046,GOLD);
        k.disc(x,hub,z+.292,.067,.364,BLUE,12);
        k.disc(x,hub,z+.281,.111,.034,GOLD,16);
      });
      for (let j=0; j<4; j++) sails[j] = k.piece('canvas '+j,()=>k.at(x,hub,face+.042*j,'z',j*PI/2,()=>sail(k)));
      vane = k.piece('weather vane',()=>{
        k.at(x,hub+.49,z,'y',0,()=>{
          k.board(0,0,0,.413,.017,.031,black);
          k.at(.172,.008,0,'z',-PI/2,()=>k.cylinder(0,0,0,.056,.089,GOLD,4,0));
          k.board(0,.046,0,.271,.064,.039,GOLD);
          k.board(-.019,.107,0,.137,.056,.038,GOLD);
          for (const j of [-1,1]) k.disc(.085*j,.045,0,.035,.044,black,12);
        });
      });
      nut = k.piece('mill spindle',()=>{
        k.disc(x,hub,face+.057,.075,.232,beam,12);
        k.disc(x,hub,face+.178,.097,.034,scarlet,16);
        k.bolt(x,hub,face+.199,.05,GOLD);
      });
    },
    move(t,put) {
      const stand = put(base).shift(0,1.171*(catchAt(t,0,.587,.012)-1),0);
      put(trees).shift(0,1.09*(catchAt(t,.43,1.48)-1),0);
      const travel = step*4*(catchAt(t,.212,1.5,.008)-1);
      for (let i=0; i<4; i++) {
        const left = max(-step,min(0,travel+i*step));
        put(slices[i]).turn('y',-tau*left/lead,x,y,z).shift(0,max(travel,-(i+1)*step),0).follow(stand);
      }
      put(drive).turn('y',-tau*travel/lead,x,y,z).shift(0,travel,0).follow(stand);
      const tower = put(cap).shift(0,travel,0).follow(stand);
      const a = 1.31-2.07*ease(t,1.31,2.25)-1.36*max(0,t-2.25);
      put(vane).turn('y',PI*catchAt(t,1.19,2,.041)+.179*sin(t*5),x,hub,z).follow(tower);
      put(nut).turn('z',a,x,hub,face).follow(tower);
      for (let j=0; j<4; j++) {
        const open = catchAt(t,1.11+j*.164,1.72+j*.177,.007);
        put(sails[j]).turn('z',a-j*PI/2*(1-open),x,hub,face).follow(tower);
      }
    },
  };
}
