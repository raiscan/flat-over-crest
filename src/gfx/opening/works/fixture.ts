import type { Vec3 } from '../../../contracts.ts';
import { BLUE, GOLD, NICKEL, brass, enamel, glass, glow, tau, type Bench } from './bench.ts';
import { fork } from './cord.ts';
import { LAMP } from '../score.ts';

const { sin,cos } = Math;
export const green = enamel(0x07524f), iron = enamel(0x19242c), copper = brass(0xb6652d);
const cream = enamel(0xffedb8), wire = 0x35241d;

/** The spun shade is hollow. Each band runs to the next point on the profile. */
export function spun(k: Bench, profile: number[][], n: number, flat = false) {
  for (let i=1; i<profile.length; i++) {
    const [r0,y0] = profile[i-1], [r,y,ink] = profile[i];
    for (let j=0; j<n; j++) {
      const c = cos(tau*j/n), s = sin(tau*j/n);
      const p = flat ? k.vertex(r0*c,r0*s,y0,ink) : k.vertex(r0*c,y0,r0*s,ink);
      if (flat) k.vertex(r*c,r*s,y,ink); else k.vertex(r*c,y,r*s,ink);
      const q = p+2*(j===n-1?1-n:1);
      k.face(p,p+1,q+1,q);
    }
  }
}

/** One loose carbon coil. Lean the axis towards the opening in the shade,
 * and let the turns grow from the glass bead to the longer of the two posts. */
function coil(t: number, radial = 0, rise = 0): Vec3 {
  const a = tau*(.5+2.5*t), r = .096+.087*t+.027*sin(Math.PI*t)+radial;
  const x = r*cos(a), y = .159-.317*t+rise, z = r*sin(a);
  // Give the two posts different reaches so the turns also open out in profile.
  const lean = .54, tilt = .32, h = y*cos(lean)-z*sin(lean);
  return [x*cos(tilt)+h*sin(tilt),-.054+h*cos(tilt)-x*sin(tilt),y*sin(lean)+z*cos(lean)];
}
export function filament(k: Bench) {
  const steps = k.small ? 40 : 100, sides = k.small ? 4 : 6, gauge = k.small ? .0068 : .00535;
  for (let i=0; i<=steps; i++) {
    const t = i/steps, colour = glow(k.small?0xffbe56:i%3===0?0xff7826:0xffc660);
    for (let j=0; j<sides; j++) {
      const angle = j*tau/sides;
      const p = k.vertex(...coil(t,gauge*cos(angle),gauge*sin(angle)),colour);
      const q = p+(j===sides-1?1-sides:1);
      if (i) k.face(p-sides,p,q,q-sides);
    }
  }
}
export function shade(k: Bench) {
  const n = k.small?18:48;
  const profile = [[.14,.562],[.278,.513,cream],[.583,.285,cream],[.62,.285,GOLD],[.62,.317,GOLD],
    [.6,.325,green],[.317,.55,green],[.238,.594,green],[.136,.594,green]];
  spun(k,profile,n);
  if (!k.small) {
    spun(k,[[.586,.335],[.57,.349,GOLD],[.558,.359,green],[.551,.365,GOLD]],n);
    for (let i=0;i<18;i++) k.at(0,0,0,'y',tau*i/18,()=>k.box(0,.539,.303,.013,.039,.042,iron));
  }
  k.cylinder(0,.283,0,.165,.055,GOLD,n);
  k.cylinder(0,.331,0,.161,.183,cream,n,.196);
  k.cylinder(0,.503,0,.202,.135,green,n,.124);
  k.cylinder(0,.607,0,.16,.045,GOLD,n,.157);
  k.cylinder(0,.647,0,.115,.067,iron,n,.088);
  k.cylinder(0,.707,0,.064,.29,GOLD,n,.049);
  for (let i=0;i<5;i++) k.cylinder(0,.749+i*.031,0,.077,.014,BLUE,14);
  k.cylinder(0,.167,0,.024,.12,glass(0xc98141),10,.015);
  k.puff(0,.171,0,.037,.031,GOLD);
  for (const i of [0,1]) {
    const foot = coil(i), shoulder: Vec3 = [i?.224:-.105,.186,foot[2]];
    k.rod([i?.09:-.09,.30,0],shoulder,.005,wire);
    k.rod(shoulder,foot,.0048,wire);
    if (!k.small) k.puff(...foot,.011,.009,copper);
  }
}
export function suspension(k: Bench) {
  const [x,y,z] = LAMP, [a,b,c] = fork;
  k.cylinder(x,y+1.586,z,.047,2.28,wire,10);
  k.cylinder(x,y+1.66,z,.102,.174,green,18,.063);
  k.cylinder(x,y+1.722,z,.099,.036,GOLD,18);
  for (let i=0;i<5;i++) k.cylinder(x,y+1.82+i*.04,z,.085-i*.005,.023,BLUE,10);
  // Offset pull switch. The elbow sits outside the sweep of the bezel.
  k.rod([x,y+1.806,z],[a,y+1.806,c],.046,green,undefined,10);
  k.rod([x+.28,y+1.813,z+.116],[a,y+1.35,c],.019,GOLD);
  k.cylinder(a,b,c,.045,y+1.843-b,green,12);
  k.cylinder(a,b-.021,c,.041,.156,GOLD,12,.081);
  k.cylinder(a,b+.102,c,.084,.039,iron,12);
  k.puff(a,y+1.806,c,.073,.07,GOLD);
  k.bolt(a,b+.073,c+.069,.033,NICKEL);
}
