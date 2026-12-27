/** The paired .036 throws carry a blue plywood flat round without rolling
 * the boat. The next flat rides opposite throws on the same two shafts.
 * The brass wire is pinned to the lantern spindle, one flight in three seconds. */
import { HEAD } from '../score.ts';
import { catchAt } from '../motion.ts';
import type { Work } from '../work.ts';
import { BLUE, GOLD, NICKEL, enamel, steel, tau, wood, type Bench } from './bench.ts';
import { turned } from './carving.ts';
import { bearing, flame, lampHeight } from './lighthouse.ts';

const [x,z] = HEAD, { sin,cos,PI } = Math;
const chalk = enamel(0xfffae1), red = enamel(0xc63a1c), coal = steel(0x253341);
const sea = enamel(0x176487), foam = enamel(0x4cb5be);
const crank = .036, axle = .684, bow = .561, port = .232;
const mast = lampHeight+.433, reach = .829, bird = mast-.287;

function rocks(k: Bench) {
  for (let i=0;i<16;i++) {
    const a = tau*i/16, r = .36+.042*sin(i*31), h = .493+.083*sin(8*i);
    const u = x+r*cos(a), w = z+.91*r*sin(a);
    k.cylinder(u,.157,w,.169,h-.156,[0x6c6261,0x827570,0x9b8774][i%3],5,.094);
    if (!k.small) k.cylinder(u,h,w,.094,.026,wood(0xc5ae8a),5,.066);
  }
  for (let i=0;i<7;i++) {
    const a = x-.103-i*.096, b = z+.399+.076*sin(i*7.7), y = .547+.069*sin(i*2);
    k.cylinder(a,.178,b,.119,y-.178,0x746862,5,.081);
    k.cylinder(a,y,b,.081,.047,wood(0xa99a86),5,.041);
  }
  for (const s of [-1,1]) {
    const a = x+(s<0?-.883:bow);
    k.board(a,.308,z+port,.537,.341,.228,wood(0x765335),.032);
    k.board(a,.567,z+port-.062,.532,.178,.064,coal);
    k.board(a,.611,z+port,.548,.022,.258,GOLD);
    for (const j of [-1,1]) k.disc(a+j*.165,axle,z+port+.098,.022,.277,BLUE,10);
  }
}

function flat(k: Bench,a: number,b: number,paint: number) {
  // Four fret-sawn crests. Leave the brown cut edge on view.
  const n = k.small?32:64;
  for (let i=0; i<=n; i++) {
    const t = i/n, u = a+(t-.5)*.511;
    const phase = tau*4*t, wave = phase+.64*cos(phase);
    const h = axle+.085+.032*sin(wave)+.01*cos(2*wave)-.006*sin(2*phase);
    const p = k.vertex(u,axle-.094,b+.011,paint);
    k.vertex(u,h-.019,b+.011,paint); k.vertex(u,h-.019,b+.012,chalk);
    k.vertex(u,h,b+.012,chalk); k.vertex(u,h,b+.011,0xf5c979);
    k.vertex(u,h,b-.012,0xf5c979); k.vertex(u,h,b-.012,paint); k.vertex(u,axle-.094,b-.012,paint);
    if (i) for (let j=0;j<8;j+=2) k.face(p+j-8,p+j,p+j+1,p+j-7);
  }
  if (!k.small) for (let i=0;i<4;i++) {
    const u = a+((i+.22)/4-.5)*.511;
    k.disc(u,axle+.097,b+.009,.013,.007,chalk,7);
    k.disc(u-.024,axle+.082,b+.01,.006,.008,chalk,6);
  }
}
function boat(k: Bench) {
  const a = x+bow, b = z+port;
  turned(k,a,.763,b,red,[[0,.121,.061],[.084,.197,.097],[.119,.208,.106]],14);
  turned(k,a,.88,b,chalk,[[0,.208,.106],[.022,.208,.106]],14);
  turned(k,a,.902,b,coal,[[0,.208,.106],[.014,.199,.101]],14);
  for (const s of [-1,1]) k.ring(a+s*.104,.867,b+.091,.022,.034,.012,coal,10);
  k.cylinder(a+.142,.904,b,.006,.172,GOLD,6);
  k.box(a+.191,1.02,b,.092,.048,.006,red);
}
function gull(k: Bench) {
  const white = 0xffffef, orange = enamel(0xffa125);
  k.rod([x,mast-.077,z],[x,mast,z],.007,GOLD);
  k.rod([x+.273,mast,z],[x-reach,mast,z],.005,GOLD);
  k.puff(x+.259,mast,z,.032,.032,GOLD);
  k.rod([x-reach,mast,z],[x-reach,bird,z],.004,NICKEL);
  k.at(x-reach,bird,z,'y',-.44,()=>{
    turned(k,0,0,0,white,[[-.046,.025,.081],[0,.061,.159],[.037,.034,.094]],10);
    k.puff(0,.039,.119,.054,.059,white);
    for (const s of [-1,1]) {
      k.puff(s*.035,.049,.155,.009,.009,coal);
      k.at(s*.11,.062,0,'z',s*.489,()=>k.board(0,-.019,0,.212,.029,.104,white));
      k.at(s*.245,.086,0,'z',-s*.336,()=>{
        k.box(0,-.011,0,.129,.022,.101,0xc0cdd3);
        k.box(s*.087,-.01,0,.05,.02,.081,coal);
      });
    }
    k.at(0,.03,.157,'x',PI/2,()=>k.cylinder(0,0,0,.023,.081,orange,8,.005));
    k.box(0,.008,-.158,.109,.016,.116,white);
  });
}

export function breakers(): Work {
  let reef: number, boatman: number, wire: number;
  const drives: number[] = [], waves: number[] = [];
  return {
    land:'coast', length:2.25,
    sounds:[
      {at:.47,kind:'clunk',weight:.2,pos:[x+bow,axle,z+port]},
      {at:1.5,kind:'splash',weight:.31,pos:[x+bow,.9,z+port],piece:'lifeboat'},
    ],
    build(k) {
      reef = k.piece('reef',()=>rocks(k));
      wire = k.piece('gull',()=>gull(k));
      boatman = k.piece('lifeboat',()=>boat(k));
      for (let i=0;i<2;i++) {
        const a = x+(i?bow:-.883);
        for (let j=0;j<2;j++) {
          const u = a+(j?1:-1)*.165, b = z+port+.156;
          drives[2*i+j] = k.piece('throw '+(2*i+j),()=>{
            k.disc(u,axle,b,.061,.022,GOLD,14);
            k.disc(u+crank,axle,b-.029,.013,.073,BLUE,8);
            k.disc(u,axle,b-.089,.054,.016,GOLD,10);
            k.disc(u-crank,axle,b-.102,.012,.061,BLUE,8);
            k.bolt(u+crank,axle,b+.015,.011);
            k.bolt(u,axle,b+.015,.015,coal);
          });
          waves[2*i+j] = k.piece('breaker '+(2*i+j),()=>flat(k,a,z+port+(j?.105:.032),j?sea:foam));
        }
      }
    },
    move(t,put) {
      put(reef).shift(0,.87*(catchAt(t,.016,.64,.012)-1),0);
      put(wire).turn('y',bearing(t),x,mast,z).shift(0,flame(t)-lampHeight,0);
      for (let i=0;i<2;i++) {
        const a = x+(i?bow:-.883), angle = t*tau/1.5+i*PI*.5;
        for (let j=0;j<2;j++) {
          const r = j?crank:-crank;
          put(drives[2*i+j]).turn('z',angle,a+(j?1:-1)*.165,axle,z).follow(put(reef));
          put(waves[2*i+j]).shift(r*cos(angle),r*sin(angle),0).follow(put(reef));
        }
      }
      put(boatman).follow(put(waves[2]));
    },
  };
}
