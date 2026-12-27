/** A keyed 24 tooth collar turns at half the handle speed. Two turns of the
 * .902 screw draw the tree out. Six hinged ribs per collar, each with a
 * folding wing on either side so the whole skirt can pass through the hole. */
import { offset } from '../../../shared/privateer/world.ts';
import { catchAt, ease } from '../motion.ts';
import type { Work } from '../work.ts';
import { BLUE, GOLD, NICKEL, OAK, enamel, felt, glow, mesh, tau, wood, type Bench } from './bench.ts';
import { turned } from './carving.ts';

const { cos,sin,PI,hypot,atan2 } = Math;
const [x,z] = offset('noel',.32,-.1);
const red = enamel(0xb32921), spruce = felt(0x0b583d), pine = felt(0x147556), snow = 0xfafcff;
const lamps = [glow(0xff2636),glow(0xffb425),glow(0x17a9ff),glow(0xff318d)];
const hub = .071, lead = .902, step = .253, start = 1.032, cap = 2.046, wheel = x-.288;
const radius = (i: number) => .509-.076*i, drop = (i: number) => .32-.01*i;
function foot(k: Bench) {
  turned(k,x,0,z,wood(0x823a1c),[[.142,.31],[.39,.31],[.424,.32],[.44,.308],[.476,.302]]);
  k.cylinder(x,.468,z,.302,.02,GOLD);
  k.cylinder(x,.485,z,.292,.012,spruce);
  k.cylinder(wheel,.184,z,.136,.302,OAK,12);
  k.cylinder(wheel,.484,z,.136,.014,GOLD,12);
  for (let j=0;j<12;j++) k.at(x,.497,z,'y',j*tau/12,()=>{
    if (j!==9) {
      k.box(0,0,.265,.033,.011,.037,red);
      if (!k.small) k.cylinder(0,0,.265,.01,.016,GOLD,7);
    }
  });
}
function trunk(k: Bench) {
  k.screw(x,-1.5,z,.071,3.368,lead);
  for (let i=0;i<4;i++) {
    const y = start+i*step;
    k.cylinder(x,y-.039,z,.084,.069,spruce,12);
    k.cylinder(x,y-.028,z,.089,.014,GOLD,12);
    if (!k.small) for (let j=0;j<6;j++) k.at(x,y,z,'y',j*PI/3+i*PI/6,()=>{
      k.rod([-.035,0,hub],[.035,0,hub],.013,GOLD);
    });
  }
  k.cylinder(x,1.779,z,.076,.128,spruce,12,.009);
  k.cylinder(x,1.898,z,.02,.118,GOLD,8);
}

// Work flat along +Z. Leave three long tips poking out below the snow.
function wing(k: Bench,i: number,j: number,side: number) {
  const reach = radius(i)-hub, length = hypot(reach,drop(i)), leaf = (i+j)%2?pine:spruce;
  const point = (u: number,h: number,w: number,paint: number) =>
    k.vertex(side*(hub+reach*u)*.566*w,h,length*u,paint);
  const skin = (paint: number,y: number,full: boolean,bottom=false) => {
    const lip = full?1:.745+.041*sin(j*4+i);
    const first = point(0,y,0,paint);
    point(0,y,.73,paint);
    point(.36*lip,y,1,paint);
    point(.485*lip,y,.767,paint);
    point(.702*lip,y,.98,paint);
    point(.68*lip,y,.62,paint);
    point(.885*lip,y,.711,paint);
    point(.82*lip,y,.265,paint);
    point(lip,y,0,paint);
    if (bottom) return first;
    const c = point(.482*lip,y+.008,.22,paint);
    for (let n=0;n<9;n++) k.face(c,first+n,first+(n+1)%9);
    return first;
  };
  const a = skin(leaf,0,true), b = skin(leaf,-.021,true);
  for (let n=0;n<9;n++) {
    const m = (n+1)%9;
    k.face(a+n,b+n,b+m,a+m);
  }
  const f = skin(snow,.018,false);
  if (!k.small) {
    const q = skin(snow,-.002,false,true);
    for (let n=1;n<8;n++) k.face(f+n,f+n+1,q+n+1,q+n);
  }
  if (side>0 && !k.small) k.rod([0,-.022,0],[0,-.022,length*.94],.009,GOLD);
  const w = .048*side*(1-.12*i), u = length*.89;
  if (!k.small) {
    k.rod([w,.001,u-.069],[w,.005,u],.012,GOLD);
    const edge = side*(hub+reach*.645)*.413;
    k.rod([w,.012,u-.014],[edge,.012,length*.654],.004,GOLD);
  }
  const lamp = lamps[(2*j+i+(side>0?1:0))%4];
  if (!k.small) k.puff(w,.005,u,.033-i*.002,.039-i*.002,lamp);
  else k.cylinder(w,-.021,u,.031,.053,lamp,5,.025);
}
function star(k: Bench) {
  let rear = 0;
  for (const s of [-1,1]) {
    const side = (r: number,h: number,tin: number) => {
      const i = k.vertex(x,cap,z+s*(h+.039),tin);
      for (let j=0;j<10;j++) {
        const q = j%2?r*.456:r, a = j*PI/5;
        k.vertex(x+q*sin(a),cap+q*cos(a),z+s*h,tin);
      }
      for (let j=0;j<10;j++) k.face(i,i+1+j,i+1+(j+1)%10);
      return i+1;
    };
    const a = side(.193,.018,GOLD), b = side(.155,.031,glow(0xffb620));
    for (let j=0;j<10;j++) {
      const m = (j+1)%10;
      k.face(a+j,a+m,b+m,b+j);
      if (s>0) k.face(a+j,a+m,rear+m,rear+j);
    }
    rear = a;
    k.disc(x,cap,z+.07*s,.019,.008,glow(0xfff6b2),10);
  }
}
export function fir(): Work {
  let plate: number, pinion: number, collar: number, stem: number, light: number;
  const leaves: number[] = [], angles = Array.from({length:4},(_,i)=>atan2(drop(i),radius(i)-hub));
  return {
    land:'noel', length:4.5,
    sounds:[
      {at:.095,kind:'clunk',weight:.46,pos:[wheel,.54,z]},
      {at:.32,kind:'gear',weight:.56,long:2.07,pos:[x,.546,z]},
      ...angles.map((_,i)=>({at:1.5+.44*i,kind:'spring' as const,weight:.34,pos:[x,start+i*step,z] as [number,number,number],piece:'fir screw'})),
      {at:3.75,kind:'click',weight:.42,pos:[x,1.36,z]},
      {at:4.5,kind:'bell',weight:.79,pos:[x,cap,z]},
    ],
    build(k) {
      plate = k.piece('wood',()=>foot(k));
      pinion = k.piece('winder',()=>k.at(wheel,.531,z,'x',-PI/2,()=>{
        k.gear(0,0,0,12,.016,.044,NICKEL);
        k.disc(0,0,.037,.042,.029,BLUE);
        k.board(.032,-.018,.062,.096,.036,.026,GOLD);
        k.disc(.065,0,.1,.021,.093,red,9);
      }));
      collar = k.piece('key',()=>k.at(x,.531,z,'x',-PI/2,()=>{
        k.gear(0,0,0,24,.016,.043,GOLD);
        k.ring(0,0,.028,.074,.095,.052,red);
      }));
      stem = k.piece('fir screw',()=>trunk(k));
      light = k.piece('star',()=>star(k));
      for (let n=0;n<48;n++) leaves[n] = k.piece('bough '+n,()=>wing(k,Math.floor(n/12),(n%12)>>1,n%2?1:-1));
    },
    move(t,put) {
      const up = 2*lead*(catchAt(t,.32,2.48,.009)-1), a = -tau*up/lead;
      put(plate).shift(0,.954*(catchAt(t,0,.751)-1),0);
      put(collar).turn('y',a,x,0,z).follow(put(plate));
      put(pinion).turn('y',mesh(24,12,a),wheel,0,z).follow(put(plate));
      put(stem).shift(0,up,0).follow(put(collar));
      put(light).turn('y',.45,x,cap,z).follow(put(stem)).light(.011+.249*ease(t,4.397,4.5));
      for (let n=0;n<48;n++) {
        const i = Math.floor(n/12), j = (n%12)>>1, side = n%2?1:-1, delay = .44*i+.026*(j%3);
        const open = catchAt(t,1.32+delay,2.207+delay,.057);
        const spread = catchAt(t,1.54+delay,2.331+delay,.03);
        const on = 3.44+i*.25+j*.019;
        put(leaves[n]).turn('z',side*(1.367-1.473*spread))
          .turn('x',angles[i]+(1.32-.058*i-angles[i])*(1-open))
          .shift(0,0,hub).turn('y',j*PI/3+i*PI/6).shift(x,start+step*i,z)
          .follow(put(stem)).light(.007+.146*ease(t,on,on+.094));
      }
    },
  };
}
