/** The pass winds out like a corkscrew. The carriageway is itself the
 * thread, with a lead of 1.46. The car runs up the last few teeth. */
import type { Vec3 } from '../../../contracts.ts';
import { catchAt, ease } from '../motion.ts';
import type { Work } from '../work.ts';
import { BLUE, GOLD, NICKEL, OAK, enamel, felt, steel, tau, type Bench } from './bench.ts';

const { sin, cos } = Math;
const x = 2.755, z = -1.313, bottom = .302, start = -2.06, travel = 8.34, r = .728, pitch = 1.46/tau;
const flag = 2.549, red = enamel(0xd7311b), white = enamel(0xfff5d8), black = steel(0x253843);
const snow = felt(0xf4f8ff);
const wind = (t: number) => travel*(ease(t,.09,2.18)-1) + 2.28*(ease(t,0,.56)-1);
const level = (a: number) => bottom+pitch*(a-start);

/** Follow the moving thread from the left cutting to the barrier. */
export function colRoad(t: number, p: Vec3) {
  const a = start+travel+wind(t)-1.36+.96*ease(t,.54,2.38);
  p[0] = x+r*sin(a); p[1] = level(a); p[2] = z+r*cos(a);
  return p;
}
function crag(k: Bench, a: number, b: number, w: number, h: number) {
  const n = k.small?7:13;
  for (let j=0; j<=5; j++) {
    for (let i=0; i<n; i++) {
      const u = tau*i/n, d = w*(1+.159*cos(i*24.1)+.103*sin(i*7.9+j*3.3))*[1,.926,.647,.59,.43,.198][j];
      const t = [0,.34,.61,.774,.89,1][j]+(j && j<5?.074*sin(7*i+j):0);
      const v = k.vertex(a+d*sin(u)+.06*w*t,h*t,b+d*cos(u),
        j>=3?snow:j===2?0x847d7d:j===1?0x80726a:0x56644c,undefined,1+.219*sin(i*33+2*j));
      const q = i===n-1?v+1-n:v+1;
      if (j) k.face(v-n,v,q,q-n);
      if (j===5 && i>=2) k.face(v-i,v-1,v);
    }
  }
}
function ribbon(k: Bench) {
  const n = k.small?56:112;
  for (let i=0; i<=n; i++) {
    const a = start+travel*i/n, y = level(a);
    for (let j=0; j<8; j++) {
      const d = r+[-.155,-.155,-.126,-.119,.119,.126,.155,.155][j];
      const h = j===0 || j===7?-.056:0;
      const v = k.vertex(x+d*sin(a),y+h,z+d*cos(a),h?GOLD:j===3||j===4?black:white);
      if (j && i) k.face(v-9,v-8,v,v-1);
      if (j===7 && i) k.face(v-15,v-8,v,v-7);
    }
    if (i%(n/28)===0) k.at(x,y,z,'y',a,()=>{
      k.box(0,-.075,.503,.046,.041,.695,BLUE);
      k.rod([0,-.09,r+.127],[0,.074,r+.127],.014,NICKEL);
      k.box(0,.022,r+.127,.042,.06,.034,i%(n/14)?white:red);
      if (!k.small) {
        k.at(0,0,r,'z',.306,()=>k.box(0,.003,0,.117,.004,.014,white));
        k.rod([0,-.355,.309],[0,-.076,r],.012,GOLD);
      }
    });
  }
  k.at(x,level(start+travel),z,'y',start+travel,()=>{
    for (const j of [-1,1]) k.cylinder(0,-.057,j*.124+r,.02,.239,BLUE,8);
    k.board(.007,.095,r,.048,.069,.306,white);
    for (let i=-2; i<=2; i++) k.box(.007,.095,r+.061*i,.052,.069,.03,red);
  });
}
export function col(): Work {
  let root: number, pass: number, summit: number, pole: number;
  return {
    land:'col',length:2.25,
    sounds:[
      {at:.09,kind:'ratchet',long:2.09,weight:.54,pos:[x,1.11,z]},
      {at:.75,kind:'clunk',weight:.37,pos:[x,1.23,z]},
      {at:1.5,kind:'lift',long:.67,weight:.4,pos:[x,flag,z]},
      {at:2.25,kind:'bell',weight:.52,pos:[x,flag,z]},
    ],
    build(k) {
      root = k.piece('cutting',()=>{
        k.cylinder(x,.084,z,.628,.344,OAK,28,.558);
        k.cylinder(x,.416,z,.588,.074,GOLD,24);
        k.cylinder(x,.489,z,.552,.324,black,16,.516);
        for (let i=0; i<10; i++) k.at(x,.498,z,'y',i*tau/10,()=>{
          k.box(0,0,.526,.116,.26,.066,BLUE);
          k.bolt(0,.196,.564,.03,GOLD);
        });
      });
      pass = k.piece('ribbon',()=>{
        ribbon(k);
        k.cylinder(x,.12,z,.328,1.537,OAK,16,.252);
        k.screw(x,.266,z,.357,1.36,1.46,GOLD);
      });
      summit = k.piece('eagles nest',()=>{
        k.at(x,.397,z,'y',0,()=>{
          crag(k,0,0,.513,2.089);
          crag(k,-.245,.148,.253,1.653);
          crag(k,.177,.262,.228,1.532);
          crag(k,-.07,.325,.144,1.121);
          crag(k,.216,-.184,.247,1.89);
          for (let i=0; i<12; i++) {
            const a = i*tau/12, u = .407*sin(a), v = .407*cos(a), h = .57+.269*cos(i*3.8);
            k.cylinder(u,h,v,.102,.351,felt(i%2?0x134939:0x386036),7,0);
            if (!k.small) k.cylinder(u,h+.173,v,.074,.244,snow,7,0);
          }
        });
        k.cylinder(x,flag-.09,z,.145,.061,GOLD,14);
        k.cylinder(x,flag-.03,z,.142,.03,snow,14);
      });
      pole = k.piece('chequer',()=>{
        k.cylinder(x+.107,flag-.319,z,.013,.593,GOLD,8);
        k.puff(x+.107,flag+.281,z,.026,.029,red);
        for (let i=0; i<6; i++) for (let j=0; j<3; j++)
          k.box(x+.13+.041*i,flag+.125+.041*j,z+.021*sin(i*1.37),.045,.041,.019,(i+j)%2?white:black,.47*cos(i*1.37));
      });
    },
    move(t,put) {
      const a = wind(t);
      put(root).shift(0,.88*(catchAt(t,0,.65)-1),0);
      put(pass).turn('y',a,x,0,z).shift(0,a*pitch,0);
      put(summit).turn('y',a,x,0,z).shift(0,a*pitch,0);
      put(pole).shift(0,.29*(catchAt(t,1.81,2.25)-1),0).follow(put(summit));
    },
  };
}
