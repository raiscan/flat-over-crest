/** A .23 treadwheel, open belt on .148 and .074 pulleys. On the
 * faster shaft the round cams have .077 throw and are a third of a turn
 * apart. A flat shoe on top of each gets exactly the sine of its throw. */
import { offset } from '../../../shared/privateer/world.ts';
import { catchAt, ease } from '../motion.ts';
import type { Work } from '../work.ts';
import { BLUE, GOLD, NICKEL, OAK, enamel, felt, steel, tau, wood, type Bench } from './bench.ts';
import { turned } from './carving.ts';

const { PI,cos,sin } = Math;
const [x,z] = offset('glen',0,.093), table = .538, shaft = .311, cam = .094, eccentric = .077;
const tread = x-.756, spindle = .627, pulley = x-.584, side = .23;
const legs = [x-.267,x+.113,x+.472];
const malachite = enamel(0x147252), apple = enamel(0x62ae56), belly = enamel(0xffdf84);
const white = enamel(0xfff7d1), night = steel(0x1f272b), red = enamel(0xb33422);
const water = enamel(0x176578), rim = enamel(0x6ab6af);

function frame(k: Bench) {
  for (const u of [x-.38,x+.51]) k.cylinder(u,-.182,z,.113,.263,malachite,8,.087);
  k.board(x+.103,.067,z,1.176,.069,.44,OAK,.018);
  k.board(x+.103,.125,z,1.193,.017,.458,GOLD);
  for (const u of [x-.466,x+.671]) {
    k.board(u,.134,z,.064,.397,.405,malachite);
    k.box(u,.152,z+.207,.038,.343,.013,GOLD);
    for (const h of [.191,.442]) k.bolt(u,h,z+.22,.013);
  }
  k.rod([pulley-.042,shaft,z],[x+.749,shaft,z],.027,BLUE,undefined,10);
  k.board(x+.096,table-.056,z,1.18,.037,.514,GOLD);
  k.board(x+.096,table-.022,z,1.19,.022,.521,water);
  k.board(x+.096,.122,z+.229,1.202,.045,.042,malachite);
  if (!k.small) for (const u of [-.469,-.066,.291,.672]) {
    k.board(x+u,.149,z+.205,.024,.346,.019,GOLD);
    k.bolt(x+u,.147,z+.25,.014);
  }
  for (let i=0;i<3;i++) {
    k.at(legs[i],table,z,'x',PI/2,()=>k.ring(0,0,0,.107,.129,.006,rim,14));
    k.cylinder(legs[i],table-.067,z,.067,.071,BLUE,10);
  }
  k.board(tread,.09,z,.221,.26,.555,OAK,.019);
  k.board(tread,.349,z,.238,.02,.535,GOLD);
  for (const s of [-1,1]) k.rod([tread+.137,.36,z+s*.186],[tread+.137,spindle,z],.033,malachite);
  k.rod([tread-.126,spindle,z],[x-.499,spindle,z],.024,BLUE);
  // External tangents. The sloping return is as taut as the pull.
  const tilt = (.148-.074)/(spindle-shaft), across = Math.sqrt(1-tilt*tilt);
  for (const s of [-1,1]) k.rod([pulley,shaft-.074*tilt,z+s*.074*across],
    [pulley,spindle-.148*tilt,z+s*.148*across],.011,night);
  if (!k.small) for (let i=0;i<7;i++) {
    const u=x-.587+.204*i, w=z-.765-.048*sin(27*i), h=.231+.169*sin(i*8)**2;
    k.cylinder(u,.14,w,.034,.32,OAK,6);
    k.cylinder(u,.351,w,.152,h,felt(0x214f41),7,.015);
    k.cylinder(u,.351+h*.32,w,.127,h*.95,felt(i%2?0x487444:0x295952),7,.007);
  }
}
function pulleyAt(k: Bench,y: number,r: number) {
  k.at(pulley,y,z,'y',-PI/2,()=>{
    k.disc(0,0,0,r,.024,night,14);
    for (const s of [-1,1]) k.disc(0,0,s*.017,r+.009,.009,GOLD,16);
    k.bolt(r*.71,0,.024,r*.104,red);
  });
}
function wheel(k: Bench) {
  pulleyAt(k,spindle,.148);
  k.at(tread,spindle,z,'y',-PI/2,()=>{
    for (const s of [-1,1]) k.ring(0,0,s*.115,side,side+.032,.023,s<0?OAK:GOLD,k.small?16:28);
    for (let i=0;i<20;i++) k.at(0,0,0,'z',i*tau/20,()=>{
      k.box(0,side,0,.042,.018,.236,wood(i%2?0xc0773e:0xab5c2a));
      if (!(i%5)) k.box(0,0,-.119,.034,side,.026,red);
      if (!k.small && !(i%2)) k.bolt(0,side+.017,.131,.011);
    });
    k.bolt(0,0,.137,.034);
  });
}

const chin = table+.492, neck = legs[0]-.026;
function dragon(k: Bench) {
  k.rod([legs[0],table-.17,z],[legs[0],table+.31,z],.087,malachite,undefined,14);
  k.rod([legs[0],table+.29,z],[neck,chin+.04,z],.089,malachite,undefined,14);
  k.puff(legs[0],table+.29,z,.091,.102,malachite);
  for (let j=0;j<7;j++) {
    const h = table+.048+j*.058;
    k.puff(legs[0]-.073-.009*Math.max(0,j-4),h,z+.023,.037,.045,belly);
    if (!k.small) k.puff(legs[0]+.084,h,z,.031,.055,j%2?apple:malachite);
  }
}
function muzzle(k: Bench) {
  turned(k,-.041,.063,0,apple,[[-.065,.186,.117],[-.01,.214,.144],[.057,.18,.134],[.102,.112,.081]],14);
  k.puff(-.166,.061,0,.133,.067,apple);
  for (const s of [-1,1]) {
    k.puff(-.245,.101,s*.058,.019,.017,night);
    k.puff(-.062,.164,s*.082,.069,.085,white);
    k.puff(-.108,.155,s*.117,.035,.04,night);
    if (!k.small) k.puff(-.125,.17,s*.142,.009,.01,white);
    k.puff(.044,.168,s*.073,.024,.067,belly);
    k.bolt(.049,.045,s*.132,.032,GOLD);
    for (let j=0;j<3;j++) k.cylinder(-.21+j*.048,-.021,s*.077,.002,.059,white,6,.018);
  }
}
function hump(k: Bench,u: number) {
  const n = k.small?6:11;
  for (let j=0;j<n;j++) {
    const a = PI*j/n,b = PI*(j+1)/n;
    const y = table-.117;
    k.rod([u+.119*cos(a),y+.299*sin(a),z],[u+.119*cos(b),y+.299*sin(b),z],.061,malachite,undefined,10);
    if (!k.small) k.puff(u+.119*cos(b),y+.299*sin(b),z,.061,.061,malachite);
    if (!k.small && j>1 && j<n-2) k.puff(u+.164*cos(b),y+.35*sin(b),z,.029,.043,apple);
  }
}
export function loch(): Work {
  let bench: number, blind: number, lid: number, foot: number, drum: number, lobes: number, skull: number, jaw: number;
  const shoes: number[] = [], features: number[] = [];
  return {
    land:'glen', length:2.25,
    sounds:[
      {at:.09,kind:'slide',long:.66,weight:.54,pos:[x,table,z]},
      {at:.48,kind:'roll',long:2.51,weight:.43,pos:[tread,spindle,z]},
      {at:1.5,kind:'splash',weight:.55,pos:[neck,chin,z],piece:'snout'},
      {at:2.25,kind:'clunk',weight:.39,pos:[neck,chin,z],piece:'chin'},
    ],
    build(k) {
      bench = k.piece('loch',()=>frame(k));
      blind = k.piece('inspection hatch',()=>{
        k.board(x+.1,.13,z+.201,1.108,.379,.019,malachite);
        for (const u of [-.312,.061,.449]) k.bolt(x+u,.425,z+.219,.019,GOLD);
        k.box(x+.1,.486,z+.214,1.1,.009,.01,GOLD);
      });
      lid = k.piece('lid',()=>{
        k.board(x+.083,table+.003,z,1.203,.036,.417,OAK);
        k.board(x+.083,table+.036,z,1.18,.017,.395,water);
        for (let j=0;j<9;j++) k.box(x-.365+j*.111,table+.052,z+.128*sin(j*41),.084,.004,.013,rim,.04);
        k.board(x+.077,table+.052,z-.119,.198,.036,.046,GOLD);
      });
      drum = k.piece('wheel',()=>wheel(k));
      foot = k.piece('tread',()=>k.box(tread,.388,z,.182,.009,.144,0x986036));
      lobes = k.piece('camshaft',()=>{
        pulleyAt(k,shaft,.074);
        for (let i=0;i<3;i++) k.at(legs[i],shaft,z,'y',PI/2,()=>{
          k.at(0,0,0,'z',i*tau/3,()=>k.cam(0,0,0,cam,eccentric,.074,i===1?NICKEL:GOLD));
        });
      });
      for (let i=0;i<3;i++) {
        const u = legs[i];
        shoes[i] = k.piece('follower '+i,()=>{
          k.board(u,shaft+cam,z,.112,.014,.217,red);
          k.cylinder(u,shaft+cam+.01,z,.026,.094,NICKEL,10);
        });
        features[i] = k.piece(i?'hump '+i:'neck',()=>i?hump(k,u):dragon(k));
      }
      skull = k.piece('snout',()=>k.at(neck,chin,z,'y',0,()=>muzzle(k)));
      jaw = k.piece('chin',()=>k.at(neck,chin,z,'y',0,()=>{
        turned(k,-.085,0,0,belly,[[-.058,.144,.076],[-.025,.187,.111],[0,.183,.106]],14);
        k.puff(-.143,.001,0,.084,.015,red);
      }));
    },
    move(t,put) {
      const wheelAngle = .49*t/side, a = 2*wheelAngle;
      // Turn the entire cradle towards the road so the near bank clears the second hump.
      put(bench).turn('y',.38,x,0,z).shift(.066,.141+1.117*(catchAt(t,0,.73,.008)-1),-.291);
      put(blind).shift(0,-.48*catchAt(t,1.37,1.95),0).follow(put(bench));
      put(lid).shift(0,0,-.441*catchAt(t,.3,.835)).follow(put(bench));
      put(drum).turn('x',wheelAngle,tread,spindle,z).follow(put(bench));
      put(foot).follow(put(bench));
      put(lobes).turn('x',a,x,shaft,z).follow(put(bench));
      for (let i=0;i<3;i++) {
        const h = eccentric*sin(a+i*tau/3), end = 1.46+i*.18;
        put(shoes[i]).shift(0,h,0).follow(put(bench));
        put(features[i]).shift(0,(i?.412:.907)*(catchAt(t,.7+i*.181,end,.032)-1),0).follow(put(shoes[i]));
      }
      put(skull).turn('y',.92-.51*ease(t,1.5,2.27)+.1*sin(a),neck,chin,z)
        .turn('z',.066*sin(a),neck,chin,z).follow(put(features[0]));
      put(jaw).turn('z',.469*(ease(t,1.374,1.91)-catchAt(t,2.054,2.25,.046)),neck+.046,chin,z).follow(put(skull));
    },
  };
}
