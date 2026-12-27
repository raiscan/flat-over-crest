import { cup, meeting, puncture } from './medals.ts';
import { BLUE, GOLD, NICKEL, brass, enamel, steel, tau, type Bench } from './bench.ts';
import { copper, green, iron, spun } from './fixture.ts';
import { LAMP } from '../score.ts';
import { catchAt, ease, type Put } from '../motion.ts';

const { PI, cos, sin, abs } = Math;
const hot = enamel(0xd72c12), pearl = enamel(0xffefc6), rim = brass(0xffd88d);
const [x,y,z] = LAMP;
const tick = (i: number) => (1-i/40)*2.31;

function scale(k: Bench) {
  for (let i=0;i<=80;i+=k.small?2:1) {
    const angle = tick(i), major = i%10===0, long = i%5===0;
    k.at(0,0,0,'z',angle,()=>{
      k.box(0,1.63-(long?.034:0),.055,long?.023:.009,long?.075:.035,.009,i>=65?hot:pearl);
    });
    if (!major) continue;
    const digit = ['012345','12','01643','01623','5612','05623','056234','012','0123456'][i/10];
    k.at(-1.512*sin(angle),1.512*cos(angle),.057,'z',angle*.24,()=>{
      for (const d of digit) {
        const v = +d, up = v===0||v===6||v===3;
        const h = v===6 ? 0 : v===0?.055:v===3?-.055:v===1||v===5?.0275:-.0275;
        k.box(up?0:v<4?.034:-.034,h-(up?.007:.0275),0,up?.067:.015,up?.014:.055,.009,i>=70?hot:pearl);
      }
    });
  }
}
function bezel(k: Bench) {
  const n = k.small?40:96;
  spun(k,[[1.419,-.042],[1.666,-.042,copper],[1.706,-.014,GOLD],[1.706,.036,GOLD],
    [1.675,.069,rim],[1.657,.053,GOLD],[1.454,.053,iron],[1.433,.07,rim],[1.419,.059,GOLD],[1.419,-.042,copper]],n,true);
  scale(k);
  for (const s of [-1,1]) {
    k.rod([s*1.308,0,0],[s*1.43,0,0],.044,NICKEL);
    k.rod([s*1.373,0,0],[s*1.447,0,0],.069,copper);
    k.bolt(s*1.391,0,.066,.033,GOLD);
    k.bolt(s*.785,-1.35,.062,.054,NICKEL);
  }
  // The two dovetails under the dial catch the cross pins of the rotor.
  for (const s of [-1,1]) k.at(0,0,0,'z',PI+s*.298,()=>{
    k.board(0,1.397,.035,.152,.212,.082,green);
    k.bolt(0,1.529,.083,.046,GOLD);
  });
}

function needle(k: Bench) {
  k.disc(0,1.4,.086,.063,.034,hot,10);
  const a = k.vertex(-.047,1.397,.106,hot);
  k.vertex(.047,1.397,.106,hot); k.vertex(0,1.656,.106,hot);
  k.face(a,a+1,a+2);
  k.bolt(0,1.4,.115,.038,GOLD);
}

/** Eight patches per drilling, front and back joined by a blackened bore.
 * The inside row is staggered to leave metal between the holes. */
function rotor(k: Bench) {
  const n = k.small?20:39, h = PI/n, bands = k.small?1:2;
  for (let b=0;b<bands;b++) for (let i=0; i<n; i++) {
    const a = (2*i+b*.65)*h, v = 1.139+.207*(b+.5)/bands, d = .1035/bands, r = k.small?.049:.026;
    for (let m=0;m<8;m++) {
      const t = m*PI/4, c = cos(t), s = sin(t), u = v+d*Math.round(c), w = h*Math.round(s);
      const x = cos(a)*(v+c*r)-sin(a)*s*r, y = sin(a)*(v+c*r)+cos(a)*s*r;
      const p = k.vertex(u*cos(a+w),u*sin(a+w),.039,NICKEL);
      k.vertex(x,y,.039,NICKEL); k.vertex(x,y,-.039,BLUE);
      k.vertex(u*cos(a+w),u*sin(a+w),-.039,NICKEL);
      const q = p+(m===7?-28:4);
      k.face(p,p+1,q+1,q); k.face(p+1,p+2,q+2,q+1); k.face(p+2,p+3,q+3,q+2);
    }
  }
  spun(k,[[1.139,.039],[1.139,-.039,GOLD],[1.102,-.039,GOLD],[1.102,.039,copper],[1.139,.039,rim]],n*2,true);
  spun(k,[[1.346,-.039],[1.346,.039,GOLD],[1.324,.0395,GOLD]],n*2,true);
  for (let i=0;i<12;i++) k.at(0,0,0,'z',tau*i/12,()=>{
    if (i%6===0) k.cylinder(0,1.019,0,.046,.135,GOLD,10);
    if (!k.small) k.bolt(0,1.128,.049,.031,copper,i);
  });
}
function steering(k: Bench) {
  const n = k.small?32:78;
  const leather = enamel(0x4a251e), hide = enamel(0x7c4326);
  spun(k,[[1.026,-.056],[1.058,-.022,leather],[1.058,.022,hide],[1.026,.063,hide],
    [.967,.063,leather],[.925,.023,leather],[.925,-.023,leather],[.967,-.056,hide],[1.026,-.056,leather]],n,true);
  if (!k.small) for (let i=0;i<104;i++) k.at(0,0,0,'z',tau*i/104,()=>{
    k.at(0,.976,.064,'z',.46,()=>k.face(k.vertex(-.004,-.012,0,GOLD),k.vertex(.004,-.012,0,GOLD),
      k.vertex(.004,.013,0,GOLD),k.vertex(-.004,.013,0,GOLD)));
  });
  k.box(0,.936,0,.095,.128,.135,pearl);
  spun(k,[[.411,-.036],[.48,-.036,iron],[.48,.025,GOLD],[.46,.051,rim],[.417,.051,GOLD],[.411,-.036,iron]],n,true);
  // A pair either side leaves the dial clear below the hub.
  for (const a of [-2.37,-1.33,1.33,2.37]) k.at(0,0,0,'z',a,()=>{
    k.board(0,.466,0,.141,.503,.056,steel(0xe3d8bc));
    for (let i=0;i<3;i++) k.disc(0,.558+i*.131,.029,.047-i*.006,.004,iron,10);
    k.board(0,.891,0,.22,.089,.137,copper);
    k.bolt(0,.93,.074,.032,GOLD);
  });
}

// Outside yoke, inside trunnions, then the hub. Each pair of bearings stays
// on its parent's axis even during the overrun at the end of a swing.
function angles(t: number, out: number[]) {
  const early = ease(t,1.5,5), lock = 1-catchAt(t,86.92,88.5,.033);
  const first = ease(t,5.75,6.91)-ease(t,7.26,7.98), second = ease(t,48.2,49.83)-ease(t,50.96,52.65);
  const exit = ease(t,7.47,8.21)-ease(t,8.84,10);
  const east = ease(t,51.82,53.04)-ease(t,53.52,54.86);
  const a = (.69*sin(1.02*(t-1.5)+.38)+.47*(1-early))*(1-first-second)+.14*first+.2*second;
  const b = (.98*sin(1.53*(t-1.5)-.83))*(1-first-second)-.586*second;
  const c = 1.22*sin(1.83*(t-1.5)+.47)*(1-first-second)+.489*first+.016*second;
  const free = lock*(1-exit-east);
  out[0] = a*free-.37*east; out[1] = b*free-.27*east; out[2] = c*free-.42*east;
}
const lockHand = (t: number) => 1-ease(t,87.36,88.45);
export function rings(k: Bench) {
  const a = k.piece('tachometer',()=>bezel(k)), b = k.piece('brake disc',()=>rotor(k));
  const c = k.piece('steering wheel',()=>steering(k)), hand = k.piece('needle',()=>needle(k));
  const pins = k.piece('locking pins',()=>{
    for (const s of [-1,1]) k.at(0,0,0,'z',PI+s*.298,()=>{
      k.board(0,1.26,.066,.069,.237,.056,rim);
      k.bolt(0,1.316,.095,.024,BLUE);
    });
  });
  const meet = k.piece('first car',()=>k.at(-.8,-.22,.108,'z',0,()=>meeting(k)));
  const flat = k.piece('great puncture',()=>k.at(0,-1.162,.117,'z',0,()=>puncture(k)));
  const win = k.piece('presentation',()=>k.at(0,1.269,.148,'z',0,()=>cup(k)));
  const spin = [0,0,0];
  return (t: number, put: Put) => {
    if (t < 88.5) {
      angles(t,spin);
      put(a).turn('y',spin[0],x,y,z);
      put(b).turn('x',spin[1],x,y,z).follow(put(a));
      put(c).turn('y',spin[2],x,y,z).follow(put(b));
    }
    put(meet).follow(put(c));
    put(flat).follow(put(b));
    put(win).follow(put(a));
    const sweep = 5.55*ease(t,1.5,3.05) + 1.07*abs(sin(2.2*t))*ease(t,2.99,3.92)*lockHand(t);
    put(hand).turn('z',tick(10*sweep),x,y,z).follow(put(a));
    put(pins).shift(0,.18*(1-catchAt(t,88.3,88.5)),0).follow(put(a));
    return put(c);
  };
}
