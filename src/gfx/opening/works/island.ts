/** Tarrick's steel rule. Thirty spans of ten marks, equally spaced by
 * distance, fed by a .221 radius drum. The hook runs along the survey lap. */
import type { Vec3 } from '../../../contracts.ts';
import { catchAt, ease } from '../motion.ts';
import type { Work } from '../work.ts';
import { BLUE, GOLD, NICKEL, OAK, enamel, steel, tau, type Bench } from './bench.ts';

const { sin, cos, atan2, floor } = Math;
const x = -6.14, z = 2.38, y = .57, drum = .221, centre = z+.33, spans = 30;
const yellow = enamel(0xffc933), dark = steel(0x232732), vermilion = enamel(0xbb311c);
const ivory = enamel(0xfff1cc);
const east = (a: number) => x+.776*sin(a)-.067*sin(3*a);
const south = (a: number) => z+.91*cos(a);
const tangent = (a: number) => atan2(.91*sin(a),.776*cos(a)-.201*cos(3*a));
const samples = spans*10, lengths = new Float64Array(samples+1);
for (let i=1; i<=samples; i++) {
  const a = i*tau/samples, b = (i-1)*tau/samples;
  lengths[i] = lengths[i-1]+Math.hypot(east(a)-east(b),south(a)-south(b));
}
const length = lengths[samples];
function lap(t: number) {
  const d = (t-floor(t))*length;
  let a = 0, b = samples;
  while (a+1<b) {
    const i = (a+b)>>1;
    if (lengths[i]<=d) a=i; else b=i;
  }
  return tau*(a+(d-lengths[a])/(lengths[b]-lengths[a]))/samples;
}
export function islandRoad(t: number, p: Vec3) {
  const a = lap((t-.89)/2.53);
  p[0] = east(a); p[1] = y; p[2] = south(a);
  return p;
}

function strip(k: Bench, i: number) {
  const n = k.small?4:10;
  for (let j=0; j<=n; j++) {
    const a = lap((i+j/n)/spans), dir = tangent(a), u = east(a), v = south(a);
    for (let m=0; m<6; m++) {
      const d = [-.154,-.154,-.14,.14,.154,.154][m], b = m===0||m===5?y-.038:y;
      const p = k.vertex(u+sin(dir)*d,b,v+cos(dir)*d,m===2||m===3?yellow:dark);
      if (m && j) k.face(p-7,p-6,p,p-1);
    }
  }
  for (let j=0; j<n; j++) {
    const a = lap((i+j/n)/spans), dir = tangent(a);
    k.at(east(a),y,south(a),'y',dir,()=>{
      const w = !j?.094:j===5?.067:.037;
      const ink = j?dark:vermilion, l = j?.0035:.007;
      const v = k.vertex(-l,.004,-.141,ink);
      k.vertex(l,.004,-.141,ink);
      k.vertex(l,.004,w-.141,ink);
      k.vertex(-l,.004,w-.141,ink);
      k.face(v,v+1,v+2,v+3);
      if (!j) k.box(0,.001,.119,.014,.005,.048,dark);
      if (!i && !j) for (let a=0; a<2; a++) for (let b=0; b<8; b++)
        k.box(-.032+a*.036,.005,(b-3.5)*.036,.036,.004,.036,(a+b)%2?dark:ivory);
    });
  }
  // Each third span has its number in red on the longer side.
  if (i%3 || k.small) return;
  const a = lap((i+.54)/spans);
  k.at(east(a),y+.003,south(a),'y',tangent(a),()=>{
    const bits = [63,6,91,79,102,109,125,7,127,111][i/3];
    for (let j=0; j<7; j++) if (bits & 1<<j) {
      const h = j%3===0;
      k.box(h?0:j<3?.029:-.029,.001,.031+[-.056,-.028,.028,.056,.028,-.028,0][j],
        h?.065:.013,.005,h?.013:.054,vermilion);
    }
  });
}
function housing(k: Bench) {
  const n = k.small?12:36;
  k.cylinder(x,.136,centre,.359,.263,OAK,n,.352);
  k.cylinder(x,.399,centre,.368,.049,GOLD,n);
  k.cylinder(x,.448,centre,.367,.093,dark,n);
  k.cylinder(x,.541,centre,.347,.189,yellow,n,.331);
  k.cylinder(x,.73,centre,.329,.034,dark,n);
  k.cylinder(x,.764,centre,.301,.025,GOLD,n);
  k.board(x,.461,centre+.238,.447,.267,.204,yellow,.033);
  k.board(x,.523,centre+.334,.466,.093,.029,dark);
  k.board(x,.718,centre+.227,.252,.054,.126,vermilion);
  for (const j of [-1,1]) {
    k.bolt(x+j*.185,.655,centre+.346,.018);
    for (let i=0; i<5; i++) k.at(x,.56,centre,'y',j*(1.19+.22*i),()=>{
      k.box(0,0,.34,.028,.126,.023,dark);
    });
  }
  // A pair of cheeks lead the tape out to the zero stop.
  for (const side of [-1,1]) k.board(x+.174*side,.445,centre+.446,.057,.094,.326,BLUE);
  k.board(x,.461,centre+.453,.358,.056,.319,GOLD);
  // The pegs are waiting for the rule when the catch comes off.
  for (let i=0; i<15; i++) {
    const a = lap(i/15), u = east(a), v = south(a);
    k.cylinder(u,.109,v,.056,k.small?.406:.381,OAK,k.small?6:8,.047);
    if (!k.small) k.cylinder(u,.491,v,.066,.046,BLUE,8);
    k.at(u,.503,v,'y',tangent(a),()=>{
      k.box(0,0,0,.06,.029,.353,NICKEL);
      k.box(0,.005,.166,.036,.094,.025,vermilion);
    });
  }
}
export function island(): Work {
  let casework: number, rule: number, brake: number, hook: number;
  const marks: number[] = [], bearings: number[] = [], us: number[] = [], vs: number[] = [];
  return {
    land:'island',length:2.25,
    sounds:[
      {at:.05,kind:'lift',long:.52,weight:.41,pos:[x,y,centre]},
      {at:.58,kind:'click',weight:.33,pos:[x,y,centre]},
      {at:.62,kind:'tape',long:1.63,weight:.82,pos:[x,y,centre]},
      {at:2.25,kind:'click',weight:.74,pos:[x,y,z+.91]},
    ],
    build(k,small) {
      casework = k.piece('tape measure',()=>housing(k));
      rule = k.piece('reel',()=>{
        k.at(x,.8,centre,'x',-tau/4,()=>{
          k.disc(0,0,0,.275,.024,dark);
          k.ring(0,0,.018,.212,.233,.025,NICKEL,small?18:48);
          k.gear(0,0,.034,small?12:20,small?.03:.018,.03,GOLD);
          k.bolt(.191,0,.05,.024,vermilion);
        });
      });
      brake = k.piece('thumb',()=>{
        k.cylinder(x,.845,centre,.099,.078,vermilion,16);
        k.cylinder(x,.915,centre,.108,.024,vermilion,16,.097);
      });
      hook = k.piece('hook',()=>{
        k.board(x,y-.027,z+.91,.079,.058,.34,BLUE);
        k.board(x+.035,y-.094,z+.91,.034,.119,.341,NICKEL);
        for (const side of [-1,1]) k.cylinder(x,y+.03,z+.91+.081*side,.022,.009,GOLD,8);
      });
      for (let i=0; i<spans; i++) {
        marks[i] = k.piece('rule '+i,()=>strip(k,i));
        const a = lap(i/spans);
        bearings[i] = tangent(a); us[i] = east(a); vs[i] = south(a);
      }
    },
    move(t,put) {
      const base = put(casework).shift(0,1.02*(catchAt(t,0,.654,.015)-1),0);
      const amount = .91*ease(t,.55,2.25)+.09*ease(t,1.85,2.25), a = lap(amount);
      put(rule).turn('y',amount*length/drum,x,y,centre).follow(base);
      put(brake).shift(0,.032*(1-ease(t,.39,.58)+ease(t,2.18,2.25)),0).follow(base);
      put(hook).turn('y',tangent(a),x,y,z+.91).shift(east(a)-x,-.072*ease(t,2.215,2.26),south(a)-z-.91).follow(base);
      for (let i=0; i<spans; i++) {
        const part = put(marks[i]), f = amount*spans-i;
        if (f<=0) part.shift(0,-1,0);
        else if (f<1) {
          // Only the few marks just behind the moving hook have yet to run out.
          part.shift(-us[i],0,-vs[i]).turn('y',-bearings[i]);
          for (let j=0; j<4; j++) part.row[j]*=f;
          part.turn('y',bearings[i]).shift(us[i],0,vs[i]);
        }
        part.follow(base);
      }
    },
  };
}
