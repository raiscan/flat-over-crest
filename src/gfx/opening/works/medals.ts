/** Three little dies. The drawings are measured in divisions of the die,
 * in the XY plane. Each punch has a flat, a polished shoulder and a dark edge. */
import { GOLD, NICKEL, brass, steel, tau, type Bench } from './bench.ts';

const { sin,cos,PI } = Math;
const old = brass(0x96502a), sun = brass(0xffe5a4), copper = brass(0xd58a47);
const silver = steel(0xffefcf), field = steel(0x254346), ink = steel(0x231f20), hill = brass(0x955630);

class Die {
  constructor(readonly k: Bench, readonly u: number) {}
  punch(z: number, metal: number, xy: number[], bevel = .85) {
    const {u,k} = this, n = xy.length/2;
    let x = 0,y = 0;
    for (let i=0;i<xy.length;i+=2) { x+=xy[i]/n; y+=xy[i+1]/n; }
    const step = k.small ? 1 : 2;
    for (let i=0;i<n;i++) {
      const a = xy[2*i], b = xy[2*i+1], d = Math.hypot(a-x,b-y);
      const p = k.vertex(u*a,u*b,u*z,metal), q = p+(i===n-1?1-n:1)*step;
      if (i>0 && i<n-1) k.face(p-i*step,p,q);
      if (!k.small) {
        const s = bevel/Math.max(1,d);
        k.vertex(u*(a+(a-x)*s),u*(b+(b-y)*s),u*(z-1.5),metal,undefined,.69);
        k.face(p,q,q+1,p+1);
      }
    }
  }
  oval(x: number,y: number,w: number,h: number,z: number,colour: number,n=12) {
    const path: number[] = [];
    if (this.k.small) n = Math.min(8,n);
    for (let i=0;i<n;i++) path.push(x+w*cos(i*tau/n),y+h*sin(i*tau/n));
    this.punch(z,colour,path,Math.min(.84,w*.26,h*.26));
  }
  stroke(x: number,y: number,a: number,b: number,r: number,z: number,colour: number) {
    const f = r/Math.hypot(x-a,y-b), u = (y-b)*f, v = (a-x)*f;
    this.punch(z,colour,[x-u,y-v,a-u,b-v,a+u,b+v,x+u,y+v],.23);
  }
  frame(w: number) {
    const {k,u} = this;
    const die = (d:number,h:number) => [-d+23,-h,d-23,-h,d,-h+23,d,h-23,d-23,h,-d+23,h,-d,h-23,-d,-h+23];
    const p = die(w,48);
    // A thick blank with clipped corners, a sunk field and double gilt rim.
    for (let i=0;i<16;i+=2) {
      const a = k.vertex(p[i]*u,p[i+1]*u,-u*8,old), b = i===14?a-14:a+2;
      k.vertex(p[i]*u,p[i+1]*u,0,GOLD);
      k.face(a,b,b+1,a+1);
      if (i>0 && i<14) k.face(a-i,a,b);
    }
    this.punch(0,GOLD,p);
    this.punch(.5,ink,die(w-2,46));
    this.punch(1,copper,die(w-4,44));
    this.punch(1.5,field,die(w-5,43));
    for (const s of [-1,1]) {
      this.oval(s*(w-9),0,2.6,2.6,3.7,GOLD,8);
      if (!k.small) this.stroke(s*(w-10),-1,s*(w-8),1,.45,4.1,ink);
    }
  }
  ground(w: number) {
    this.punch(2.6,hill,[-w+18,-30,-w+9,-18,-w*.49,9,-w*.25,-4,0,0,w*.43,14,w-9,-18,w-19,-30]);
    this.stroke(-w+16,-28,w-16,-28,1.6,4,GOLD);
    this.stroke(-w+21,-33,w-21,-33,.7,3.1,copper);
    if (!this.k.small) for (let j=-4;j<=4;j++) {
      const a = (w-34)*j/4;
      this.stroke(a-4,-38,a+4,-38,.58,4.2,sun);
    }
  }
  rays(x: number,y: number,r: number) {
    for (let j=0;j<=14;j++) {
      const a = j*PI/14;
      this.stroke(x+cos(a)*10,y+sin(a)*10,x+cos(a)*(r-j%2*5),y+sin(a)*(r-j%2*5),.63,2.7,copper);
    }
    this.oval(x,y,8,8,3,GOLD,16);
  }

  /** Left-facing ewe. Scalloped fleece in pale white metal, bronze face, curled horn. */
  ewe(x: number, y: number, s: number) {
    const dot = (u:number,v:number,r:number,h:number,z:number,c:number,n=10) =>
      this.oval(x+u*s,y+v*s,r*s,h*s,z,c,n);
    for (const a of [-13,-7,9,16]) {
      this.stroke(x+a*s,y+20*s,x+(a+1)*s,y+2*s,s*1.96,5.3,a===9||a===-13?copper:sun);
      this.stroke(x+(a-2)*s,y+1.8*s,x+(a+2)*s,y+1.8*s,s*1.48,5.8,ink);
    }
    dot(22,22,5,5,5.5,GOLD);
    for (let i=0;i<12;i++) {
      const a = i*tau/12;
      dot(15*cos(a),23+9*sin(a),7.4,7,5.62+i*.037,silver);
    }
    dot(0,23,17.8,11.8,6.27,silver,14);
    if (!this.k.small) for (let j=0;j<3;j++) {
      const a = x+(8-j*8)*s,b = y+(26-j%2*5)*s;
      this.stroke(a,b-2*s,a-2*s,b,.62*s,6.73,copper);
      this.stroke(a,b-2*s,a+2*s,b,.62*s,6.73,copper);
    }
    dot(-16,32,9.8,9.8,6.6,sun);
    this.punch(7.3,ink,[x-33*s,y+26*s,x-29*s,y+37*s,x-23*s,y+40*s,x-16*s,y+36*s,x-16*s,y+29*s,x-25*s,y+22*s,x-32*s,y+22*s]);
    dot(-31,24,4,3.2,8.5,copper);
    dot(-20,37,7,5.7,8.1,silver);
    dot(-15,32,6.1,6.1,8.8,copper);
    dot(-14.4,31,4.1,4.8,9.1,ink);
    dot(-14,30,2.8,2.7,9.7,GOLD);
    dot(-25,31.3,1.58,1.58,9.4,sun,8);
  }
  /** A square two-door with a bright headlamp and punched hub caps. */
  car(x: number, y: number, flat: boolean) {
    const line = (u:number,v:number,w:number,h:number,r:number,z:number,c:number) => this.stroke(x+u,y+v,x+w,y+h,r,z,c);
    const cut = (z:number,c:number,p:number[]) => this.punch(z,c,p.map((v,i)=>v+(i%2?y:x)));
    cut(5.2,GOLD,[-39,10,-38,25,-33,39,-27,42,6,42,22,26,37,23,40,18,39,9]);
    cut(6.2,ink,[-32,26,-29,38,-12,38,-12,26]);
    cut(6.2,field,[-8,26,-8,38,5,38,17,26]);
    cut(6.32,copper,[-38,12,-38,18,39,18,39,11]);
    line(38,17,38,22,2,7.4,silver);
    line(-38,20,-38,24,1.4,7.4,copper);
    line(-8,11,-8,25,.54,7.2,old);
    line(-6,22,-1,22,.85,7.2,ink);
    line(22,22,34,22,.64,7.2,sun);
    line(34,11,42,11,1.6,7.8,NICKEL);
    line(-41,11,-33,11,1.6,7.8,NICKEL);
    this.oval(x+3,y+16,6.8,6.8,7.7,silver);
    line(2,19,4,19,1,8.2,ink); line(4,19,4,13,1,8.2,ink);
    for (const a of [-24,25]) {
      const u = x+a,v = y+9.3;
      this.oval(u,v,10.9,10.9,7.2,old,16);
      this.oval(u,v,9.9,flat && a>0?8.5:9.9,7.87,ink,16);
      this.oval(u,v,5.8,5.8,8.57,silver);
      this.oval(u,v,2.9,2.9,9.4,copper,8);
      if (flat && a===25) this.stroke(u-12,v-7.9,u+12,v-7.9,2.1,8.22,ink);
    }
  }
}

export function meeting(k: Bench) {
  const d = new Die(k,.00323);
  d.frame(101);
  d.rays(-4,12,26);
  d.ground(100);
  d.car(-42,-26,false);
  d.ewe(49,-26,1.23);
  // A fingerpost on the crest.
  d.stroke(69,0,69,32,1.6,4.4,old);
  d.punch(5.1,GOLD,[55,25,61,30,78,30,78,20,61,20]);
  if (!k.small) for (let i=0;i<3;i++) d.stroke(63+i*5,22,66+i*5,28,.8,5.8,old);
}
function village(d: Die) {
  for (let i=0;i<9;i++) {
    const x = (i-4)*24, h = [12,24,17,11,17,22,14,22,10][i];
    d.punch(3,copper,[x-10,-1,x-10,h,x,h+10,x+10,h,x+10,-1]);
    d.stroke(x-12,h-1,x,h+10,1.6,3.56,sun); d.stroke(x,h+10,x+12,h-1,1.6,3.56,sun);
    if (!d.k.small) for (const a of [-4,4]) d.stroke(x+a,h-9,x+a,h-4,1.5,3.96,ink);
    if (i===2) d.punch(3.82,GOLD,[x-5,h+6,x,40,x+5,h+6]);
  }
}

function onlooker(d: Die, i: number, x: number) {
  const s = x>0?-1:1, h = -2+i%3*3, coat = i%2 ? GOLD : silver;
  d.stroke(x-2,-15,x-3,-26,1.8,5.3,ink);
  d.stroke(x+2,-15,x+3,-26,1.8,5.3,old);
  d.punch(5.9,coat,[x-4,h-3,x+4,h-3,x+5,-17,x-5,-17]);
  d.oval(x,h+1,3.72,4.2,6.5,copper,8);
  d.stroke(x-4*s,h+4,x+5.2*s,h+4,1.22,7.22,ink);
  const point = [-2,-7,4,-13,-2][i%5];
  d.stroke(x+3*s,h-5,x+10*s,h+point,1.45,7.5,coat);
  d.stroke(x-3*s,h-5,x-6*s,h+(i%3===0?3:-12),1.5,7.1,coat);
}
export function puncture(k: Bench) {
  const d = new Die(k,.00427);
  d.frame(142);
  d.ground(140);
  village(d);
  d.car(-2,-17,true);
  d.stroke(-1,-14,15,-14,1.8,9.1,sun);
  d.stroke(7,-13,7,-6,2,7.2,ink);
  for (let i=0;i<11;i++) onlooker(d,i,i<5?-113+15*i:47+(i-5)*14);
  // The jack, its crank and the culprit below the sagging tyre.
  d.stroke(1,-25,13,-15,1.47,8.31,sun);
  d.stroke(1,-15,13,-25,1.47,8.22,NICKEL);
  d.stroke(-1,-25,15,-25,1.51,9,GOLD);
  d.stroke(5,-21,24,-21,.67,9.5,sun);
  d.stroke(24,-21,24,-25,.93,9.7,ink);
  d.stroke(35,-19,31,-23,.83,8.75,NICKEL);
  d.stroke(33,-17,37,-21,.98,8.9,NICKEL);
  for (let i=0;i<3;i++) d.stroke(34+i,0-i*4,39+i*2,2-i*4,.84,9.1,sun);
}
export function cup(k: Bench) {
  const d = new Die(k,.00447);
  d.frame(114);
  d.rays(-7,9,30);
  d.ground(111);
  // Wreath with a chased vein in each leaf.
  for (const s of [-1,1]) for (let i=0;i<8;i++) {
    const a = i*.211-.23, x = s*(57+25*sin(a)), y = -24+i*7;
    d.stroke(x,y,x+s*6*cos(a),y+7,1.17,4.7,GOLD);
    const j = i%2===0?1:-1;
    d.punch(5.26,sun,[x,y,x+j*s*8,y+2,x+j*s*14,y+9,x+j*s*6,y+8]);
    if (!k.small) d.stroke(x,y+1,x+j*s*10,y+6,.46,5.9,copper);
  }
  d.punch(4.9,copper,[-46,-27,-40,-15,40,-15,46,-27]);
  d.stroke(-42,-14,42,-14,2.4,6.1,sun);
  d.ewe(29,-12,1.07);
  for (const s of [-1,1]) {
    d.oval(-27+s*15,10,7,9,7.4,GOLD);
    d.oval(-27+s*15,11,4.5,6.62,7.8,field);
  }
  d.punch(8.1,GOLD,[-43,21,-11,21,-14,7,-20,0,-27,-2,-34,0,-40,7]);
  d.stroke(-44,21,-10,21,1.87,9.1,sun);
  d.stroke(-27,-1,-27,-9,2.6,9,GOLD);
  d.stroke(-37,-10,-17,-10,1.75,9,sun);
  d.stroke(-34,17,-31,6,1.52,9.08,sun);
  d.stroke(-28,13,-25,13,.84,9.12,old);
  d.stroke(-25,13,-25,6,1.05,9.61,old);
}
