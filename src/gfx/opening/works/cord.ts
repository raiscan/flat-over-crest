import { endOfCord, finale, perch, rise } from '../actor.ts';
import { CORD } from '../score.ts';
import { BLUE, GOLD, NICKEL, OAK, enamel, felt, glass, glow, tau, type Bench } from './bench.ts';
import { Pose, type Put } from '../motion.ts';

const { cos, sin, atan2, hypot } = Math;
const green = enamel(0x12504a), garnet = enamel(0x9d291b), milk = 0xf3deaf;
export const fork = [CORD[0],6.68,CORD[2]] as const;

function braid(k: Bench) {
  const h = fork[1]-CORD[1];
  if (k.small) { k.cylinder(0,0,0,.011,h,milk,8); return; }
  // Two colours of thread in three strands.
  for (let i=0; i<3; i++) {
    let prev = 0;
    for (let j=0; j<=115; j++) {
      const y = j<61 ? j*.013 : .78+(h-.78)*(j-60)/55;
      const a = tau*(i/3+Math.min(y,.78)*11+Math.max(0,y-.78)*3.8);
      let v = 0;
      for (let m=0; m<4; m++) {
        const b = a+tau*m/4;
        v = k.vertex(.005*cos(a)+.006*cos(b),y,.005*sin(a)+.006*sin(b),i===1?0xbe823e:milk);
        if (j && m) k.face(prev+m-1,v-1,v,prev+m);
      }
      if (j) k.face(prev+3,v,v-3,prev);
      prev = v-3;
    }
  }
}
function toggle(k: Bench) {
  // A turned brass acorn and a small knot that catches between the teeth.
  k.cylinder(0,-.082,0,.05,.039,GOLD,k.small?10:20,.024);
  k.cylinder(0,-.105,0,.054,.024,green,k.small?10:20,.05);
  k.cylinder(0,-.11,0,.056,.008,GOLD);
  k.cylinder(0,-.124,0,.026,.015,GOLD,k.small?10:20,.05);
  k.cylinder(0,-.045,0,.03,.014,GOLD,k.small?10:20,.022);
  k.cylinder(0,-.06,0,.009,.062,milk,8);
  k.cylinder(0,-.009,0,.014,.016,milk,10);
  k.cylinder(0,-.136,0,.008,.013,garnet,16,.021);
  if (!k.small) for (let i=0; i<16; i++) {
    const a = tau*i/16;
    k.rod([.049*cos(a),-.082,.049*sin(a)],[.025*cos(a),-.045,.025*sin(a)],.0025,0xbc732e);
  }
}
function pan(k: Bench) {
  const [x,y,z] = perch;
  const n = k.small?12:28;
  k.at(x,y,z,'y',0,()=>{
    k.cylinder(0,-.075,0,.172,.038,OAK,n,.276);
    k.cylinder(0,-.049,0,.279,.031,green,n);
    k.cylinder(0,-.023,0,.285,.013,GOLD,n);
    k.cylinder(0,-.01,0,.265,.011,felt(0x49694b),n);
    k.cylinder(0,-.124,0,.048,.051,GOLD,20,.085);
    k.rod([0,-.097,0],[.37,-.097,0],.032,BLUE);
    k.cylinder(.375,-.122,0,.052,.23,GOLD);
    k.cylinder(.375,-.13,0,.03,4.14,BLUE);
    k.bolt(.375,-.033,.056,.037,NICKEL);
    if (!k.small) for (let i=0; i<40; i++)
      k.at(0,0,0,'y',i*tau/40,()=>k.box(0,-.045,.279,.011,.019,.002,GOLD));
  });
}

// Boot buttons, each set into a little brass cup. A white dot of paint catches the window.
function face(k: Bench) {
  for (const s of [-1,1]) {
    k.at(s*.047,.822,-.615,'y',s*2.31,()=>{
      k.disc(0,0,.005,.018,.009,GOLD,16);
      k.disc(0,0,.01,.016,.009,glass(0x231b12),16);
      k.puff(0,0,.014,.013,.014,glass(0x090908));
      k.disc(-s*.005,.006,.024,.0035,.001,glow(0xfff9df),8);
    });
    k.at(.014*s,.7,-.762,'y',s*2.83,()=> k.disc(0,0,0,.006,.007,0x322521,10));
  }
}
function tag(k: Bench) {
  k.ring(-.102,.84,-.538,.012,.014,.008,GOLD,16);
  k.board(-.102,.8,-.54,.031,.032,.005,enamel(0xf6b520),.004);
  k.disc(-.102,.826,-.544,.003,.004,BLUE,8);
  k.box(-.102,.804,-.543,.019,.003,.001,0x422419);
  k.box(-.102,.811,-.543,.019,.002,.001,0x422419);
}
function chin(k: Bench) {
  k.rod([0,.711,-.669],[0,.664,-.73],.021,0xc4b198,undefined,12);
  k.puff(0,.658,-.734,.024,.016,0xdecbb1);
  k.rod([0,.708,-.684],[0,.671,-.743],.018,0x3e3027,undefined,12);
}

export function cord(k: Bench) {
  const string = k.piece('braid',()=>braid(k));
  const end = k.piece('acorn',()=>toggle(k));
  const weight = k.piece('counterpoise',()=>pan(k));
  const eyes = k.piece('buttons',()=>face(k)), lip = k.piece('chin',()=>chin(k)), mark = k.piece('tag',()=>tag(k));
  const point = endOfCord(), head = Array.from({length:7},()=>new Pose());
  return (t: number, put: Put) => {
    const v = point(t), a = fork[0]-v[0], b = fork[1]-v[1], c = fork[2]-v[2];
    const swing = -atan2(a,b), tilt = atan2(c,hypot(a,b));
    put(string).scale(hypot(a,b,c)/(fork[1]-CORD[1])).turn('x',tilt).turn('z',swing).shift(v[0],v[1],v[2]);
    put(end).turn('x',tilt).turn('z',swing*1.37).shift(v[0],v[1],v[2]);
    const hide = t < 89.93 ? -12 : 0;
    put(weight).shift(0,hide+rise(t),0);
    finale(t,head);
    put(eyes).follow(head[3]).light(.076).shift(0,hide,0);
    put(lip).follow(head[4]).shift(0,hide,0);
    put(mark).follow(head[5]).shift(0,hide,0);
  };
}
