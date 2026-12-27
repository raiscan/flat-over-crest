/** Two rows of saw cuts rise on .236 lead screws. The wall carries a
 * 16-tooth sprocket with .12 pitch radius. Eight pitches go round it,
 * thirty hang straight. The snowflake winds at half speed. */
import { offset } from '../../../shared/privateer/world.ts';
import { catchAt, ease } from '../motion.ts';
import type { Work } from '../work.ts';
import { BLUE, GOLD, NICKEL, OAK, enamel, glow, steel, tau, wood, type Bench } from './bench.ts';
import { signwrite } from './carving.ts';

const { PI,cos,sin,max,min } = Math;
const [x,z] = offset('fjell',0,.23), top = 1.865, low = 1.065, travel = top-low;
const r = .12, pitch = tau*r/16, axle = (top+low+30*pitch)/2, centre = x-.367, face = z+.152;
const sky = enamel(0x155282), red = enamel(0xc92d1d), cream = enamel(0xfff3cb);
const ice = 0x9fcae1, powder = 0xf7fcff, black = steel(0x162d41), yellow = enamel(0xffc123);
const peaks = [[1.63,2.427,1.982,2.61,2.29,2.82,2.046],[1.99,2.179,1.884,2.32,2.03,2.496]];
const depth = (row: number) => z-.832+.36*row;

function mountain(k: Bench,u: number,w: number,h: number,width: number,colour: number,i: number) {
  const l = u-width*.5, e = u+width*.5, m = u+.061*sin(7*i), foot = .748;
  // Two facets above a blade of birch showing at both cut edges.
  for (const side of [-1,1]) {
    const brim = side<0?l:e, shade = side<0?0x7596b1:colour, frost = side<0?0xc2dbed:powder;
    const cap = (q: number,f: number) => {
      const a = q*(1-f), b = q*f;
      return k.vertex(m+(brim-m)*a+(u-m)*b,h+(foot-h)*q,w+.003+.141*b,frost);
    };
    const s = .261+.038*sin(i), v = k.vertex(m,h,w,shade);
    k.vertex(brim,foot,w,shade); k.vertex(u,foot,w+.141,shade);
    k.face(v,v+1,v+2);
    const snow = cap(0,0);
    cap(s,0); cap(.43,.51); cap(.235,.74); cap(.38,1);
    k.face(snow,snow+1,snow+2); k.face(snow,snow+2,snow+3); k.face(snow,snow+3,snow+4);
    for (let j=0;j<3;j++) {
      const b = w-.033*j, c = j===1?OAK:wood(0xebbf81), p = k.vertex(m,h,b,c);
      k.vertex(brim,foot,b,c); k.vertex(brim,foot,b-.033,c); k.vertex(m,h,b-.033,c);
      k.face(p,p+1,p+2,p+3);
    }
  }
  const back = k.vertex(m,h,w-.099,colour);
  k.vertex(l,foot,w-.099,colour); k.vertex(e,foot,w-.099,colour);
  k.face(back,back+1,back+2);
}
function range(k: Bench,row: number) {
  const w = depth(row), colours = [0x456887,0x426e85,0x334f6a];
  peaks[row].forEach((h,i)=>mountain(k,x+(i-(peaks[row].length-1)/2)*.462,w+.054*(i%2),h,.706,colours[(i+row)%3],i));
  k.board(x,.709,w,3.043,.221,.195,sky);
  for (const s of [-1,1]) k.cylinder(x+s*1.186,.6,w,.116,.164,GOLD,8);
}
const dial = x+.631, mid = 1.318;
function snowflake(k: Bench) {
  k.disc(dial,mid,z+.104,.195,.051,sky,24);
  k.ring(dial,mid,z+.128,.177,.199,.018,GOLD,k.small?16:32);
  for (let j=0;j<6;j++) k.at(dial,mid,z+.142,'z',j*tau/6,()=>{
    k.box(0,0,0,.022,.145,.018,powder);
    for (const s of [-1,1]) k.at(0,.082,0,'z',s*.78,()=>k.box(0,0,0,.016,.07,.014,powder));
    if (!k.small) k.bolt(0,.147,.001,.014,GOLD);
  });
  k.disc(dial,mid,z+.152,.046,.034,red,12);
  k.bolt(dial,mid,z+.173,.024,GOLD);
}
function drift(k: Bench) {
  k.disc(dial,mid,z+.071,.244,.036,black,24);
  if (!k.small) for (let j=0;j<24;j++) k.at(dial,mid,z+.095,'z',j*tau/24,()=>{
    k.box(0,.214,0,.013,.019,.015,j%3?NICKEL:GOLD);
  });
  // The flag at the top of the pass lives on the map too.
  k.cylinder(x-.88,1.757,z,.014,.571,BLUE,9);
  k.cylinder(x-.88,2.313,z,.023,.031,GOLD,9,.017);
  k.board(x-1.01,2.112,z,.258,.18,.026,red);
  k.box(x-1.01,2.182,z+.014,.257,.043,.003,cream);
  k.board(x,.161,z-.268,2.337,1.622,.24,ice,.029);
  k.board(x,.512,z-.134,2.226,1.289,.04,black);
  for (const s of [-1,1]) {
    const u = x+(s<0?-.898:.713), width = s<0?.491:.895;
    for (let j=0;j<6;j++) {
      const h = .653+j*.201;
      const cut = width*(j%2?.32:.63), shade = j%2?0xdeeff7:powder;
      const l = u-width/2, tall = s>0 && j===5 ? .137 : .2;
      k.board(l+cut*.5,h,z-.081,cut,tall,.314,shade,k.small?0:.02);
      k.board(l+cut+(width-cut)*.5,h,z-.081,width-cut,tall,.305,shade,k.small?0:.014);
    }
    if (!k.small) for (let j=0;j<7;j++) {
      const h = .093+.062*sin(j*5);
      k.cylinder(u-width*.445+width*.143*j,(s>0?1.791:1.84)-h,z+.075,.004,h,ice,5,.025);
    }
    for (let j=0;j<5;j++) k.puff(u+width*(j-2)/5,1.842,z-(s>0?.265:.123),.135,.074+.043*sin(j*2),powder);
  }
  for (let j=0;j<4;j++) {
    const u = x+1.35-.091*j, w = z+.037+j*.077;
    const h = 1.071+.174*cos(j*2.53);
    k.cylinder(u,.292,w,.04,h-.28,OAK,7);
    for (let a=0;a<3;a++) {
      const size = (.115+.027*cos(j*2))*(1-.157*a), y = h+a*.119;
      k.lathe(u,y,w,size,.227,0,0x135647);
      k.lathe(u,y+.041,w,size*.85,.215,0,powder);
    }
    k.puff(u,.572,w,.205,.407,powder);
  }
  k.board(x-.197,.815,z-.111,.923,.099,.494,sky);
  for (const a of [x-.643,x-.287,x+.266]) {
    k.board(a,.859,z-.056,.044,1.187,.143,red);
    k.box(a,.881,z+.02,.024,1.138,.017,GOLD);
    k.board(a,2.014,z-.056,.069,.046,.161,powder);
  }
  k.board(centre,.812,z-.143,.143,1.424,.103,sky);
  k.disc(centre,axle,z,.041,.415,NICKEL,12);
  k.disc(centre,axle,z-.107,.109,.061,black,16);
  // Keep the last course of ice and the snow behind the four landing marks.
  k.board(x+1.021,1.793,z-.081,.265,.068,.296,powder,.013);
  k.board(x+.581,1.796,z,.581,.058,.26,red);
  k.box(x+.581,1.851,z,.582,.005,.243,sky);
  for (const mark of [.35,.431,.583,.7,.824]) k.box(x+mark,1.851,z,.006,.0057,.225,cream);
  for (let i=0;i<7;i++) k.box(x+.322+i*.084,1.801,z+.133,.039,.042,.008,cream);
  k.board(x+.88,1.793,z,.039,.137,.253,sky);
  k.board(x+.574,1.805,z-.127,.613,.111,.016,BLUE);
  if (!k.small) for (const u of [x+.355,x+.805]) {
    k.rod([u,1.705,z+.076],[u,1.802,z+.118],.012,BLUE);
    k.bolt(u,1.706,z+.081,.019,GOLD);
  }
  for (const u of [x-.273,x+.269]) k.cylinder(u,2.06,z-.06,.031,.058,glow(0xff9933),10);
}

function platform(k: Bench,u: number,h: number,width: number,paint: number) {
  k.board(u,h-.054,z,width,.053,.252,paint);
  k.box(u,h-.007,z,width,.007,.238,black);
  for (let j=0;j<width/.052;j++) k.box(u-width/2+.022+j*.052,h-.044,z+.128,.022,.034,.007,cream);
  for (const s of [-1,1]) k.box(u,h,z+s*.089,width,.003,.017,NICKEL);
  const q = u===x?centre+r:centre-r;
  k.board(q,h-.072,z+.123,.041,.085,.079,GOLD);
  k.bolt(q,h-.026,face+.021,.016);
}
function warning(k: Bench) {
  k.board(0,-.176,0,1.004,.352,.044,cream,.021);
  k.board(0,-.16,.018,.971,.32,.024,sky,.018);
  for (const s of [-1,1]) {
    k.board(s*.37,-1.428,-.032,.039,1.446,.036,BLUE);
    k.bolt(s*.453,0,.032,.013);
  }
  signwrite(k,'WINTER TYRES',0,.072,.033,.847,.091,cream);
  signwrite(k,'ARE COMING',0,-.067,.033,.721,.09,cream);
}

export function fjell(): Work {
  let base: number, lift: number, weight: number, pinion: number, dialId: number, sign: number;
  const hills: number[] = [], shafts: number[] = [], links: number[] = [];
  const post = x-1.125, near = z+.425, plate = 1.37;
  return {
    land:'fjell',length:5.25,
    sounds:[
      {at:.09,kind:'gear',long:2.11,weight:.48,pos:[x,1.3,z-.64]},
      {at:1.5,kind:'clunk',weight:.43,pos:[x,1.21,z]},
      {at:2.25,kind:'chain',long:2.12,weight:.63,pos:[centre,axle,face]},
      {at:3.75,kind:'click',weight:.53,pos:[post,plate,near]},
      {at:4.5,kind:'slam',weight:.7,pos:[x,top,z]},
      {at:5.25,kind:'clunk',weight:.32,pos:[x+.65,top,z]},
    ],
    build(k) {
      for (let i=0;i<2;i++) {
        hills[i] = k.piece('range '+i,()=>range(k,i));
        for (let j=0;j<2;j++) shafts[2*i+j] = k.piece('peak '+(2*i+j),()=>{
          k.screw(x+(j?1:-1)*1.186,-.251,depth(i),.063,.965,.236);
        });
      }
      base = k.piece('snow wall',()=>drift(k));
      lift = k.piece('snow lift',()=>platform(k,x,top,.506,yellow));
      weight = k.piece('return',()=>{
        const u = centre-r;
        platform(k,u,low,.213,sky);
        k.cylinder(u,low-.183,z,.074,.134,GOLD,12,.095);
        k.cylinder(u,low-.168,z,.077,.017,black,12);
      });
      dialId = k.piece('winch',()=>snowflake(k));
      sign = k.piece('winter',()=>k.at(post,plate,near,'y',.424,()=>warning(k)));
      pinion = k.piece('sprocket',()=>{
        k.gear(centre,axle,face,16,.015,.04,GOLD);
        k.bolt(centre+.065,axle,face+.027,.015,red);
      });
      for (let j=0;j<38;j++) links[j] = k.piece('link '+j,()=>{
        for (const side of [-1,1]) k.box(0,-pitch/2,side*.028,.018,pitch+.007,.009,j%2?BLUE:NICKEL);
        if (!k.small) k.disc(0,pitch/2,0,.009,.074,black,7);
      });
    },
    move(t,put) {
      for (let i=0;i<2;i++) {
        const h = 2.237*(catchAt(t,.03+i*.456,1.547+i*.564,.018)-1);
        put(hills[i]).shift(0,h,0);
        for (let j=0;j<2;j++) put(shafts[2*i+j]).turn('y',-tau*h/.236,x+(j?1:-1)*1.186,0,depth(i)).follow(put(hills[i]));
      }
      put(base).shift(0,2.13*(catchAt(t,.75,2.25,.01)-1),0).light(.03+.42*ease(t,4.14,4.38));
      const d = travel*(catchAt(t,2.23,4.5,.024)-1);
      put(lift).shift(0,d,0).follow(put(base));
      put(dialId).turn('z',d/(2*r),dial,mid,0).follow(put(base));
      put(weight).shift(0,-d,0).follow(put(base));
      const rise = axle-top-d;
      put(pinion).turn('z',-rise/r-PI/16,centre,axle,face).follow(put(base));
      for (let j=0;j<38;j++) {
        const s = (j+.5)*pitch-rise, angle = max(0,min(PI,s/r));
        const h = axle+r*sin(angle)+min(0,s)-max(0,s-PI*r);
        put(links[j]).turn('z',angle).shift(centre+r*cos(angle),h,face).follow(put(base));
      }
      put(sign).turn('y',-PI*.56*(1-catchAt(t,3.08,3.75,.039)),post,plate,near)
        .shift(0,1.41*(catchAt(t,2.69,3.39,.012)-1),0);
    },
  };
}
