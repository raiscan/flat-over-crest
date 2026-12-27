/** The roller door runs over a .061 drum and along the underside of the roof.
 * Two .382 bars carry the Pip. The other jack makes five turns of .116,
 * then a .067 lead screw inside the wafer takes over. */
import { GREEN } from '../../../shared/privateer/world.ts';
import { catchAt } from '../motion.ts';
import type { Work } from '../work.ts';
import { BLUE, GOLD, NICKEL, OAK, enamel, glass, glow, steel, tau, type Bench } from './bench.ts';

const { sin,cos,PI,min,max } = Math;
const [x,z] = GREEN.garage, [a,v] = GREEN.frost, f = v+.06, g = 1;
const y = .262, deck = .273, cone = a-.04667, roof = deck+.20019;
const ivory = 0xfff7d0, milk = enamel(0xfff8dc), red = enamel(0xc02918), ink = steel(0x202b37), teal = enamel(0x166457);
const custard = 0xffdf92, lamp = glow(0xffc058), wafer = enamel(0xd28b42);
const corner = .493, drum = .061, front = z+.177, bay = x-.095;

function shop(k: Bench,u: number,w: number,colour: number,open: boolean) {
  k.board(u,.181,w,.762,.058,.414,OAK);
  k.box(u,.232,w-.17,.734,.347,.042,custard);
  for (const s of [-1,1]) {
    k.board(u+s*.347,.228,w,.041,.333,.379,custard);
    k.board(u+s*.34,.228,w+.185,.051,.319,.034,colour);
    if (k.small) continue;
    k.box(u+s*.367,.366,w,.009,.147,.308,milk);
    k.box(u+s*.374,.376,w,.009,.126,.293,glass(0x345361));
    for (let i=-1;i<=1;i++) k.box(u+s*.382,.372,w+i*.075,.009,.138,.009,milk);
  }
  k.board(u,.551,w,.789,.082,.43,colour);
  k.box(u,.627,w,.821,.021,.457,ink);
  k.box(u,.648,w,.81,.014,.432,NICKEL);
  k.box(u,.559,w+.218,.764,.01,.006,milk);
  k.box(u,.61,w+.218,.764,.01,.006,milk);
  k.board(u+.23,.232,w+.161,.19,.333,.042,custard);
  k.board(u+.233,.234,w+.187,.133,.264,.021,milk);
  k.box(u+.233,.24,w+.201,.114,.243,.011,teal);
  k.box(u+.233,.369,w+.208,.087,.097,.005,lamp);
  k.box(u+.233,.37,w+.214,.007,.098,.006,ivory);
  k.box(u+.233,.418,w+.214,.09,.007,.006,ivory);
  k.bolt(u+.267,.324,w+.208,.009,GOLD);
  k.board(u+.124,.23,w+.176,.041,.345,.038,colour);
  if (!open) {
    k.box(u-.095,.229,w+.178,.416,.326,.023,ink);
    for (let i=0;i<6;i++) k.box(u-.095,.239+i*.05,w+.192,.409,.046,.013,teal);
  } else {
    k.box(u-.101,.236,w-.146,.455,.277,.016,ink);
    k.box(u-.104,.311,w-.081,.432,.022,.158,OAK);
    if (!k.small) for (let i=0;i<4;i++) {
      k.box(u-.268+.076*i,.335,w-.067,.057,.078,.053,i%2?red:teal);
      k.box(u-.268+.076*i,.356,w-.038,.054,.023,.012,milk);
    }
    if (!k.small) for (let i=0;i<3;i++) k.cylinder(u+.024,.234+.051*i,w+.07,.078,.049,ink,12);
    k.box(u-.095,.51,w-.141,.374,.019,.026,lamp);
  }
  // The wheel over the door is hung from the centre of the lintel.
  k.disc(u,.596,w+.235,.087,.043,ink,16);
  if (!k.small) k.disc(u,.596,w+.259,.059,.009,milk,16);
  if (!k.small) k.disc(u,.596,w+.267,.046,.009,colour,16);
  if (!k.small) for (let i=0;i<3;i++) k.at(u,.596,w+.273,'z',i*PI/3,()=>k.box(0,-.004,0,.104,.008,.006,NICKEL));
  k.bolt(u,.596,w+.281,.017,GOLD);
}

function cornets(k: Bench) {
  k.cylinder(cone,roof,f,.024,.118,wafer,14,.071);
  if (!k.small) for (let j=0; j<10; j++) {
    const v = j*tau/10;
    for (const s of [-1,1]) for (let i=0;i<4;i++) {
      const u = v+i*.314*s, w = u+.314*s, r = .024+.0118*i;
      k.rod([cone+r*cos(u),roof+.0295*i,f+r*sin(u)],
        [cone+(r+.0118)*cos(w),roof+.0295*(i+1),f+(r+.0118)*sin(w)],.0025,custard,undefined,3);
    }
  }
  k.cylinder(cone,roof+.104,f,.075,.02,custard,14);
}
function swirl(k: Bench,j: number) {
  const h = roof+.14+.034*j, r = .067-.014*j;
  k.cylinder(cone,h-.026,f,r,.026,milk,k.small?8:16,r+.009);
  k.cylinder(cone,h,f,r+.009,.031,milk,k.small?8:16,r-.006);
  if (!k.small) for (let i=0; i<8; i++) {
    const v = i*tau/8+j*.35;
    k.cylinder(cone+.84*r*cos(v),h-.013,f+.84*r*sin(v),.019,.027,milk,6,.013);
  }
  if (j===2) {
    k.cylinder(cone,h+.023,f,.036,.042,milk,14,.008);
    k.puff(cone,h+.06,f,.021,.021,red);
    if (!k.small) k.at(cone+.031,h-.017,f,'z',-.406,()=>k.board(0,0,0,.022,.112,.022,0x67311b));
  }
}

export function lifts(): Work {
  let garage: number, fitter: number, base: number, ice: number, jack: number, pip: number, roller: number, biscuit: number;
  const bars: number[] = [], door: number[] = [], scoops: number[] = [];
  return {
    land:'village', length:9,
    sounds:[
      {at:4.49,kind:'door',weight:.5,long:.76,pos:[bay,corner,front]},
      {at:5.15,kind:'lift',weight:.46,long:.85,pos:[x,y,g]},
      {at:6,kind:'clunk',weight:.63,pos:[x,y,g]},
      {at:6.51,kind:'gear',long:.99,weight:.44,pos:[a,deck,f]},
      {at:7.5,kind:'click',weight:.36,pos:[a,deck,f]},
      {at:7.52,kind:'wind',long:1.4,weight:.39,pos:[cone,roof,f]},
      {at:9,kind:'bell',weight:.49,pos:[cone,roof+.25,f]},
    ],
    build(k) {
      garage = k.piece('garage',()=>shop(k,x,z,red,true));
      const [u,w] = GREEN.tuner;
      fitter = k.piece('tuning shop',()=>shop(k,u,w,teal,false));
      roller = k.piece('roller',()=>k.rod([bay-.217,corner,front-drum],[bay+.217,corner,front-drum],.046,GOLD));
      for (let i=0;i<7;i++) door[i] = k.piece('shutter '+i,()=>{
        k.board(bay,.236+.039*i,front,.422,.038,.024,i?red:ink,.005);
        k.box(bay,.237+.039*i,front+.014,.417,.005,.006,NICKEL);
      });
      base = k.piece('pit',()=>{
        k.board(x,.18,g,.452,.048,.226,ink);
        k.at(x+.35,.238,g,'z',-Math.atan(.029/.3),()=>k.box(0,-.018,0,.304,.026,.182,BLUE));
        for (const s of [-1,1]) {
          k.box(x,.222,g+s*.093,.425,.009,.019,GOLD);
          k.at(x+.35,.248,g+s*.084,'z',-Math.atan(.029/.3),()=>k.box(0,-.009,0,.304,.008,.012,milk));
        }
      });
      for (let i=0; i<2; i++) bars[i] = k.piece('scissors '+i,()=>{
        for (const s of [-1,1]) {
          const v = g+.074*s+.009*(2*i-1);
          k.board(x,.219,v,.399,.026,.013,i?red:BLUE);
          for (const x0 of [-.191,0,.191]) k.bolt(x+x0,.232,v+.009,.012,GOLD);
        }
      });
      pip = k.piece('car lift',()=>{
        k.board(x,y-.021,g,.4,.021,.204,NICKEL);
        for (const s of [-1,1]) {
          k.box(x,y-.021,g+s*.103,.4,.021,.009,ink);
          if (!k.small) for (let j=0;j<12;j++) k.box(x-.18+.032*j,y-.02,g+s*.109,.019,.017,.006,custard,.13);
        }
      });
      ice = k.piece('ice lift',()=>{
        k.board(a,deck-.176,f,.488,.15,.254,teal);
        k.board(a,deck-.044,f,.505,.044,.271,red);
        for (let j=0; j<8;j++) k.box(a-.213+.061*j,deck-.039,f+.136,.03,.033,.007,milk);
      });
      jack = k.piece('wafer screw',()=>k.screw(a,deck-.765,f,.042,.611,.116));
      biscuit = k.piece('cornet',()=>cornets(k));
      for (let j=0;j<3;j++) scoops[j] = k.piece('vanilla '+j,()=>swirl(k,j));
    },
    move(t,put) {
      put(garage).shift(0,.57*(catchAt(t,3.47,4.54)-1),0).light(.083);
      put(fitter).shift(0,.556*(catchAt(t,5.23,6.34)-1),0).light(.072);
      const roll = .275*catchAt(t,4.47,5.25);
      put(roller).turn('x',-roll/drum,bay,corner,front-drum).follow(put(garage));
      for (let i=0;i<door.length;i++) {
        const h = .255+.039*i, over = h+roll-corner, r = min(PI/2,max(0,over/drum));
        put(door[i]).turn('x',-r,bay,h,front)
          .shift(0,min(h+roll,corner)-h+drum*sin(r),drum*(cos(r)-1)-max(0,over-PI*drum/2)).follow(put(garage));
      }
      const lift = .29*(1-catchAt(t,5.15,6,.014));
      put(base).shift(0,.655*(catchAt(t,4.25,5.13,.012)-1),0);
      for (let i=0;i<2;i++) put(bars[i]).turn('z',(i?1:-1)*Math.asin((lift+.009)/.382),x,.232,g)
        .shift(0,(lift+.009)/2,0).follow(put(base));
      put(pip).shift(0,lift,0).follow(put(base));
      const down = .58*(catchAt(t,6.39,7.5,.014)-1);
      put(ice).shift(0,down,0);
      put(jack).turn('y',-tau*down/.116,a,deck,f).follow(put(ice));
      const h = .21*(catchAt(t,7.62,8.26)-1);
      put(biscuit).turn('y',-tau*h/.067,cone,roof,f).shift(0,h,0).follow(put(ice));
      for (let j=0;j<3;j++) {
        const v = (.038+.049*j)*(catchAt(t,7.95+.217*j,8.466+.267*j,.067)-1);
        put(scoops[j]).turn('y',-tau*v/.067,cone,roof,f).shift(0,v,0).follow(put(biscuit));
      }
    },
  };
}
