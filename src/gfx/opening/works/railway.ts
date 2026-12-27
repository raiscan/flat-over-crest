/** Eleven hinged spans over the burn. The road goes under the sixth.
 * The rail is measured in 512 chords. Each coupling pays out .322 of that
 * length, irrespective of the changing radius and the grade on the west end. */
import type { Vec3 } from '../../../contracts.ts';
import { catchAt } from '../motion.ts';
import type { Work } from '../work.ts';
import { BLUE, GOLD, NICKEL, OAK, enamel, glass, glow, steel, tau, type Bench } from './bench.ts';

const { sin,cos,PI,max,hypot,atan2 } = Math;
const west = (a: number) => max(0,-cos(a));
const east = (a: number) => 2.32*cos(a)-1.06*west(a)**5;
const south = (a: number) => 1.91*sin(a);
const level = (a: number) => .25+.462*west(a)**4;
const point = (a: number, r: number, h: number): Vec3 => [east(a)+r*cos(a),level(a)+h,south(a)+r*.8233*sin(a)];
const black = steel(0x242e35), milk = 0xffe3a2, red = enamel(0xb52a1b), green = enamel(0x105b48);
const step = .154, start = PI-.033-5.5*step, end = start+11*step;
const tape = new Float64Array(513);
for (let j=1;j<tape.length;j++) {
  const a = (j-1)*tau/512, b = j*tau/512;
  tape[j] = tape[j-1]+hypot(east(b)-east(a),south(b)-south(a),level(b)-level(a));
}
function angle(d: number) {
  d %= tape[512];
  if (d<0) d+=tape[512];
  let i = 0;
  for (let bit=256;bit;bit>>=1) if (tape[i+bit]<=d) i+=bit;
  return (i+(d-tape[i])/(tape[i+1]-tape[i]))*tau/512;
}

function line(k: Bench, a: number, b: number, count: number) {
  for (let i=0;i<count;i++) {
    const u = a+(b-a)*i/count, v = a+(b-a)*(i+1)/count;
    const l = k.vertex(...point(u,-.077,-.031),0x624633);
    k.vertex(...point(u,.077,-.031),0x624633);
    k.vertex(...point(v,.077,-.031),0x624633);
    k.vertex(...point(v,-.077,-.031),0x624633);
    k.face(l,l+1,l+2,l+3);
    for (const s of [-.048,.048]) {
      if (!k.small) k.rod(point(u,s,-.009),point(v,s,-.009),.01,NICKEL,undefined,5);
      else {
        const p = k.vertex(...point(u,s-.011,-.009),NICKEL);
        k.vertex(...point(u,s+.011,-.009),NICKEL); k.vertex(...point(v,s+.011,-.009),NICKEL);
        k.vertex(...point(v,s-.011,-.009),NICKEL); k.face(p,p+1,p+2,p+3);
      }
    }
    if (!k.small) k.rod(point(u,-.081,-.025),point(u,.081,-.025),.013,OAK,undefined,4);
  }
}

function span(k: Bench,a: number,b: number) {
  // The bottom edges of the two plywood cheeks describe the arch. A rim of wedge-shaped blocks.
  const n = k.small?5:9;
  for (let i=0;i<n;i++) {
    const u = a+(b-a)*i/n, v = a+(b-a)*(i+1)/n;
    const h = -.226+.16*sin(PI*i/n), g = -.226+.16*sin(PI*(i+1)/n);
    const p = k.vertex(...point(u,-.082,h),0xae6948);
    k.vertex(...point(u,.082,h),0xae6948); k.vertex(...point(v,.082,g),0xae6948);
    k.vertex(...point(v,-.082,g),0xae6948); k.face(p,p+1,p+2,p+3);
    for (const s of [-1,1]) {
      const brick = 0xb17150, rim = i%2?0xffdb9e:0xeebd85;
      const j = k.vertex(...point(u,s*.082,h),brick);
      k.vertex(...point(u,s*.082,-.029),brick); k.vertex(...point(v,s*.082,-.029),brick);
      k.vertex(...point(v,s*.082,g),brick); k.face(j,j+1,j+2,j+3);
      const r = k.vertex(...point(u,s*.085,h),rim);
      k.vertex(...point(u,s*.085,h+.037),rim); k.vertex(...point(v,s*.085,g+.037),rim);
      k.vertex(...point(v,s*.085,g),rim); k.face(r,r+1,r+2,r+3);
    }
  }
  const x = east(a), y = level(a), z = south(a);
  k.cylinder(x,.033,z,.046,y-.24,0xb58157,6,.042);
  k.cylinder(x,y-.234,z,.05,.042,milk,6);
  if (!k.small) for (const s of [-1,1]) k.rod(point(a,s*.082,-.043),point(b,s*.082,-.043),.014,GOLD,undefined,4);
  line(k,a,b,4);
}

function coach(k: Bench,i: number) {
  const goods = i===2;
  k.box(0,.05,0,.149,.032,.292,black);
  k.box(0,.075,0,.166,.015,.291,goods?OAK:red);
  for (const s of [-1,1]) for (const u of [-.096,.096]) k.at(s*.054,.039,u,'y',s*PI/2,()=>{
    k.disc(0,0,0,.039,.023,black,k.small?6:12);
    if (!k.small) k.disc(0,0,.012,.026,.009,red,10);
  });
  if (!i) {
    k.disc(0,.139,.04,.064,.199,green,14);
    k.disc(0,.139,.14,.061,.013,black,14);
    k.disc(0,.139,.15,.024,.009,glow(0xffca53),10);
    k.cylinder(0,.186,.092,.023,.082,black,10,.032);
    k.cylinder(0,.256,.092,.038,.019,GOLD,10);
    k.cylinder(0,.19,.009,.027,.035,GOLD,10);
    k.box(0,.089,-.089,.161,.151,.114,green);
    k.board(0,.235,-.087,.19,.026,.148,black);
    for (const s of [-1,1]) {
      k.box(s*.081,.158,-.09,.008,.063,.064,milk);
      k.box(s*.086,.165,-.09,.005,.052,.052,glass(0x19374a));
      k.box(s*.077,.093,.041,.008,.009,.203,GOLD);
    }
  } else if (goods) {
    for (const s of [-1,1]) k.box(0,.089,s*.136,.172,.037,.014,green);
  } else {
    k.box(0,.086,0,.162,.059,.282,red);
    k.box(0,.145,0,.158,.073,.279,milk);
    for (const s of [-1,1]) for (let j=-2;j<=2;j++)
      k.box(s*.08,.156,j*.053,.007,.054,.038,glass(0x203743));
    k.board(0,.216,0,.186,.031,.309,black);
  }
}

export function railway(): Work {
  let plain: number, rods: number;
  const spans: number[] = [], cars: number[] = [], pins: Vec3[] = [];
  return {
    land:'village', length:11.25,
    sounds:[
      {at:9,kind:'chain',long:2.23,weight:.41,pos:[-3.38,.44,0]},
      {at:9.75,kind:'clunk',weight:.34,pos:[-2.35,.32,.98]},
      {at:10.5,kind:'clunk',weight:.43,pos:[-3.38,.59,.06]},
      {at:11.25,kind:'train',weight:.8,pos:[2.32,.52,.092],piece:'engine'},
    ],
    build(k) {
      plain = k.piece('sleepers',()=>line(k,end,start+tau,k.small?56:108));
      for (let i=0;i<11;i++) {
        const a = start+i*step,b = a+step, dx = east(b)-east(a), dz = south(b)-south(a), l = hypot(dx,dz);
        pins[i] = [dx/l,0,dz/l];
        spans[i] = k.piece('arch '+i,()=>span(k,a,b));
      }
      rods = k.piece('connecting rods',()=>{
        for (const s of [-1,1]) {
          k.box(2.32+s*.077,.281,0,.012,.016,.214,GOLD);
          for (const u of [-.096,.096]) k.at(2.32+s*.081,.289,u,'y',s*PI/2,()=>k.bolt(0,0,0,.014,NICKEL));
        }
      });
      for (let i=0;i<4;i++) cars[i] = k.piece(['engine','carriage','goods wagon','brake'][i],()=>
        k.at(2.32,.25,0,'y',0,()=>coach(k,i)));
    },
    move(t,put) {
      put(plain).shift(0,.49*(catchAt(t,8,9,.008)-1),0);
      for (let i=0;i<11;i++) {
        const a = start+step*(i+.5), stop = 9.38+i*.181;
        put(spans[i]).turn(pins[i],1.47*(1-catchAt(t,stop-.55,stop,.022)),east(a),.105,south(a))
          .shift(0,.29*(catchAt(t,stop-.61,stop-.25,.01)-1),0);
      }
      const d = tape[256]+1.89*(t-11.25);
      for (let i=0;i<4;i++) {
        const s = d-i*.322,a = angle(s), u = angle(s-.102),v = angle(s+.102);
        const dx = east(v)-east(u), dz = south(v)-south(u), dy = level(v)-level(u);
        put(cars[i]).shift(-2.32,-.25,0).turn('x',-atan2(dy,hypot(dx,dz))).turn('y',atan2(dx,dz))
          .shift(east(a),level(a)+.95*(catchAt(t,8.55,9.14,.004)-1),south(a)).light(.51);
      }
      put(rods).shift(0,.018*cos(d/.039),.018*sin(d/.039)).follow(put(cars[0]));
    },
  };
}
