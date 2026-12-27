/** A 22-tooth wheel drives a 14-tooth pinion. Twenty teeth of rack, five to each sleeve.
 * The lantern pulls the narrowest one first. Each collar then catches the lip of the next. */
import { height } from '../../atlas/relief.ts';
import { HEAD } from '../score.ts';
import { catchAt, ease } from '../motion.ts';
import type { Work } from '../work.ts';
import { BLUE, GOLD, NICKEL, OAK, brass, enamel, glass, glow, mesh, radius, steel, tau, type Bench } from './bench.ts';

const { sin, cos, PI, max } = Math;
const [x,z] = HEAD, y = height('coast', x, z) + .114;
const m = .0125, pitch = PI*m, step = 5*pitch, travel = 4*step, deck = y + 5*step;
const rack = x - .168, right = rack - radius(14,m), left = right - radius(14,m) - radius(22,m);
const axle = y + .143, face = z + .241;
const milk = enamel(0xfff1d0), red = enamel(0xcc301c), black = steel(0x273339), green = enamel(0x20635b);
export const lampHeight = deck + .154;
export const bearing = (t: number) => -.28 + (t - 2.25) * tau / 3;
const pop = (t: number) => .87 * (catchAt(t, 0, .53, .012) - 1);
const wind = (t: number) => {
  const u = ease(t, .32, 2.12);
  return travel * (u + .005 * sin(u * 8 * PI)) + .009 * (ease(t, 2, 2.12) - ease(t, 2.12, 2.25));
};

export const flame = (t: number) => lampHeight + pop(t) + wind(t) - travel;

function footing(k: Bench, small: boolean) {
  k.cylinder(x, y-.4, z, .409, .345, 0x67544a, 16, .362);
  k.cylinder(x, y-.08, z, .377, .068, OAK, 32, .361);
  k.cylinder(x, y-.02, z, .368, .019, GOLD);
  k.cylinder(x, y-.001, z, .347, .023, green);
  k.board(x-.316, y-.15, face-.089, .584, .163, .219, OAK, .019);
  k.board(x-.306, y+.008, face-.09, .546, .022, .202, GOLD);
  k.board(x-.357, y+.018, face-.055, .324, .15, .038, green);
  for (const a of [left,right]) k.disc(a, axle, face-.037, .034, .087, NICKEL);
  k.board(rack+.026, y+.023, face-.013, .027, .252, .106, BLUE);
  k.board(rack+.038, y+.033, face+.033, .017, .23, .019, GOLD);
  for (const v of [.046, .238]) k.bolt(rack+.035, y+v, face+.048, .013);
  if (!small) for (let i=0; i<20; i++) {
    const a = i*tau/20;
    k.cylinder(x+.314*cos(a),y+.02,z+.314*sin(a),.01,.009,GOLD,6);
  }
}
function course(k: Bench, i: number, small: boolean) {
  const r = .254 - i*.027, v = y + i*step, colour = i%2 ? red : milk, n = small ? 20 : 48;
  k.cylinder(x,v,z,r,step,colour,n,r-.008);
  k.cylinder(x,v+step-.023,z,r-.004,.022,colour,n);
  k.cylinder(x,v+step-.008,z,r,.008,GOLD,n);
  if (!i) {
    k.board(x,v+.011,z+r,.106,.145,.024,black);
    k.board(x,v+.012,z+r+.014,.085,.131,.014,green);
    k.bolt(x+.026,v+.07,z+r+.026,.009,GOLD);
    k.board(x,v+.154,z+r,.135,.014,.049,milk);
    k.board(x,v+.009,z+r+.02,.14,.018,.051,0xc4a694);
  } else for (let j=0; j<(small?1:4); j++) {
    k.at(x,v+.091,z,'y',j*PI/2+.15*(i%2),()=>{
      k.disc(0,0,r-.004,.039,.014,black,16);
      k.disc(0,0,r+.004,.028,.01,glass(0x305365),16);
      k.ring(0,0,r+.012,.026,.035,.01,GOLD,small?10:20);
      if (!small) k.box(0,-.025,r+.012,.004,.05,.005,NICKEL);
    });
  }
}
function gallery(k: Bench, small: boolean) {
  k.rack(rack, axle - 4*pitch, face, 25, m, .036, GOLD);
  k.board(rack+.018, deck-.056, face-.044, .061,.073,.13, BLUE);
  k.cylinder(x,deck-.022,z,.173,.048,black,32,.296);
  k.cylinder(x,deck+.026,z,.301,.014,GOLD);
  k.cylinder(x,deck+.04,z,.292,.013,green);
  k.cylinder(x,deck+.053,z,.142,.024,black);
  const posts = small ? 8 : 16;
  for (let i = 0; i < posts; i++) {
    const a = tau*i/posts, u = x+.27*sin(a), w = z+.27*cos(a);
    k.cylinder(u,deck+.047,w,.007,.102,black,6);
    if (!small) k.cylinder(u,deck+.142,w,.009,.013,GOLD,6);
  }
  k.at(x,deck+.142,z,'x',-PI/2, () => k.ring(0,0,0,.263,.277,.012,GOLD,posts*2));
  if (!small) k.at(x,deck+.096,z,'x',-PI/2, () => k.ring(0,0,0,.266,.274,.006,black,posts*2));
  for (let j = 0; j < 8; j++) k.cylinder(x+.153*sin(j*PI/4+.39),deck+.052,z+.153*cos(j*PI/4+.39),.009,.204,black,6);
  k.cylinder(x,deck+.249,z,.187,.027,black);
  k.cylinder(x,deck+.276,z,.201,.016,GOLD);
  k.cylinder(x,deck+.292,z,.201,.115,red,32,.044);
  k.cylinder(x,deck+.403,z,.051,.037,black,12,.033);
  k.cylinder(x,deck+.44,z,.015,.077,GOLD,10,.007);
  k.puff(x,deck+.524,z,.025,.025,GOLD);
}
export function lighthouse(): Work {
  let base: number, lantern: number, lens: number, wheel: number, pinion: number;
  const sleeves: number[] = [];
  return {
    land: 'coast', length: 2.25,
    sounds: [
      { at: .31, kind: 'gear', weight: .47, long: 1.94, pos: [left,axle,face], piece: 'winder' },
      { at: .51, kind: 'clunk', weight: .36, pos: [x,y,z] },
      { at: 1.5, kind: 'ratchet', weight: .3, long: .63, pos: [right,axle,face] },
      { at: 2.25, kind: 'lighthouse', weight: .73, pos: [x,lampHeight,z] },
    ],
    build(k, small) {
      base = k.piece('rock', () => footing(k, small));
      for (let i=0; i<5; i++) sleeves[i] = k.piece('course ' + i, () => course(k, i, small));
      wheel = k.piece('winder', () => {
        k.gear(left,axle,face,22,m,.039,brass(0xd59139));
        k.bolt(left+.103,axle,face+.023,.013,red);
      });
      pinion = k.piece('pinion', () => k.gear(right,axle,face,14,m,.039,NICKEL));
      lantern = k.piece('gallery', () => gallery(k,small));
      lens = k.piece('prism', () => {
        k.disc(x,lampHeight,z-.017,.096,.094,GOLD);
        k.disc(x,lampHeight,z+.033,.084,.027,glow(0xffdf88));
        for (let i=0; i<5; i++) k.disc(x,lampHeight,z+.047+.01*i,.076-.009*i,.011,glow(0xfff1bc));
        k.ring(x,lampHeight,z+.046,.079,.09,.02,black,24);
      });
    },
    move(t, put) {
      const rise = wind(t), a = rise / radius(14,m), down = pop(t);
      put(base).shift(0,down,0);
      for (let i=0; i<5; i++) put(sleeves[i]).shift(0, max(-i*step, rise-travel), 0).follow(put(base));
      put(wheel).turn('z', mesh(14,22,a), left,axle,face).follow(put(base));
      put(pinion).turn('z', a, right,axle,face).follow(put(base));
      put(lantern).shift(0,rise-travel,0).follow(put(base));
      put(lens).turn('y', bearing(t),x,lampHeight,z).light(.012 + .88 * ease(t,1.91,2.18)).follow(put(lantern));
    },
  };
}
