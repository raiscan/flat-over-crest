/** Thirsty Downs. The lid swings back on its rear knuckle. The pump's
 * .054 crank runs a slotted yoke. One snap of each clip per turn. */
import { catchAt, ease } from '../motion.ts';
import type { Work } from '../work.ts';
import { BLUE, GOLD, NICKEL, OAK, enamel, glass, steel, tau, wood, type Bench } from './bench.ts';

const { sin, cos, PI } = Math;
const x = 6.305, z = 3.957, rim = .886, hinge = z-.39;
const iron = steel(0x394853), red = enamel(0xd23219), black = enamel(0x211d21);
const brass = enamel(0xf9b43c), white = enamel(0xffedcd), green = enamel(0x428455);
const mx = x+.324, my = 1.593, mz = z+.012, tx = x-.355;
const spring = .054, pit = z+.736, jaw = .759;

function rock(k: Bench, lid: boolean) {
  // Plywood strata cut to the same nine-sided template above and below the lip.
  const section = lid ? [[rim,.997,0xa1321a],[.941,1,0xd45a23],[1.109,.812,0xc4491b],[1.146,.751,0xf1843d]]
    : [[.112,1.31,0x782519],[.533,1.19,0x982619],[.554,1.17,0xd05822],[.754,1.046,0xb4371a],[.848,1.017,0xf47433],[rim,1,0x722a20]];
  const n = 12;
  for (let j=0; j<section.length; j++) {
    const [y,r,colour] = section[j];
    for (let i=0; i<n; i++) {
      const a = (i+.5)*tau/n, d = r*(1+.059*sin(i*12.11)), v = k.vertex(x+.814*d*sin(a),y,z+.444*d*cos(a),wood(colour));
      const q = i===n-1?v+1-n:v+1;
      if (j) k.face(v-n,q-n,q,v);
      if (i>1 && (j===section.length-1 || !j)) k.face(v-i,v-1,v);
    }
  }
}
function waterTank(k: Bench) {
  const n = k.small?14:28;
  for (const a of [-1,1]) for (const b of [-1,1]) {
    k.rod([tx+.182*a,rim-.04,z+.167*b],[tx+.141*a,1.143,z+.133*b],.02,iron);
    k.rod([tx+.182*a,rim,z+.167*b],[tx-.141*a,1.143,z+.133*b],.012,GOLD);
  }
  k.cylinder(tx,1.121,z,.268,.042,iron,n);
  k.cylinder(tx,1.163,z,.24,.325,NICKEL,n);
  for (let i=0; i<=10; i+=k.small?5:1) k.cylinder(tx,1.162+i*.031,z,.251,.019,i%5?NICKEL:BLUE,n,.244);
  k.cylinder(tx,1.489,z,.273,.107,green,n,.136);
  k.cylinder(tx,1.596,z,.14,.024,GOLD,n);
  k.disc(tx,1.271,z+.29,.031,.164,GOLD,12);
  k.cylinder(tx,1.214,z+.354,.029,.071,GOLD,10);
  k.cylinder(tx,1.284,z+.334,.012,.045,BLUE,8);
  k.board(tx,1.323,z+.334,.115,.024,.034,red);
  k.puff(tx,1.171,z+.354,.018,.029,glass(0x80ddff));
}
function mill(k: Bench) {
  for (const s of [-1,1]) for (const u of [-1,1]) {
    k.rod([mx+.184*s,.837,mz+.154*u],[mx+.038*s,my,mz+.034*u],.019,iron);
    k.rod([mx+.184*s,.861,mz+.154*u],[mx-.095*s,1.287,mz+.089*u],.011,NICKEL);
    k.rod([mx-.095*s,1.287,mz+.089*u],[mx+.038*s,my,mz+.034*u],.011,BLUE);
  }
  k.disc(mx,my,mz+.047,.054,.268,GOLD);
  k.cylinder(mx,.876,mz+.233,.059,.216,iron,10);
  k.cylinder(mx,1.087,mz+.233,.068,.029,GOLD,12);
}
function fan(k: Bench) {
  for (let i=0; i<14; i++) k.at(mx,my,mz+.187,'z',i*tau/14,()=>{
    k.rod([0,.044,0],[0,.387,0],.009,GOLD);
    k.at(0,.23,0,'y',.421,()=>{
      k.box(0,0,0,.112,.178,.012,NICKEL);
      k.box(0,.178,0,.119,.036,.014,red);
    });
  });
  k.ring(mx,my,mz+.183,.364,.376,.016,iron,k.small?20:42);
  k.disc(mx,my,mz+.176,.092,.096,red);
  k.disc(mx+spring,my,mz+.253,.017,.107,GOLD,10);
  k.bolt(mx+spring,my,mz+.309,.018);
}
function crocodile(k: Bench, upper: boolean, colour: number) {
  const sign = upper?1:-1;
  k.board(.058,sign*.051-.024,0,.528,.048,.143,colour,.01);
  k.board(-.204,sign*.044-.026,0,.24,.052,.165,iron);
  for (let i=0; i<7; i++) k.at(.083+.036*i,.029*sign,0,'z',upper?PI:0,()=>{
    k.box(0,0,0,.023,.028,.111,white,PI/2,.05);
  });
  if (upper) {
    for (const v of [-1,1]) {
      k.puff(.052,.078,v*.061,.047,.048,brass);
      k.disc(.069,.082,v*.099,.024,.023,black,9);
      k.puff(.288,.081,v*.03,.012,.011,black);
    }
    for (let i=0; i<4; i++) k.box(-.035-.041*i,.069,0,.096,.04,.038,colour,PI/2,.07);
  } else {
    k.board(0,-.14,0,.086,.141,.107,BLUE);
    k.disc(0,0,0,.062,.174,NICKEL,12);
    for (const v of [-1,1]) k.disc(0,0,v*.093,.041,.016,GOLD,10);
    k.bolt(0,0,.109,.024,BLUE);
    k.rod([-.31,-.048,0],[-.411,-.049,0],.022,colour);
    k.rod([-.411,-.049,0],[-.528,-.19,0],.022,colour);
  }
}
export function outback(): Work {
  const heads: number[] = [], mouths: number[] = [];
  let box: number, lid: number, frame: number, blades: number, pump: number, tank: number, pool: number;
  return {
    land:'outback',length:2.25,
    sounds:[
      {at:0,kind:'lift',long:.56,weight:.4,pos:[x,rim,z]},
      {at:.75,kind:'door',weight:.59,pos:[x,rim,hinge]},
      {at:1.11,kind:'chain',long:.39,weight:.38,pos:[tx,1.22,z]},
      {at:1.5,kind:'wind',long:1.5,weight:.49,pos:[mx,my,mz]},
      {at:1.875,kind:'click',weight:.36,pos:[x-.46,jaw,pit]},
      {at:2.25,kind:'clunk',weight:.52,pos:[x+.46,jaw,pit]},
    ],
    build(k,small) {
      box = k.piece('bread bin',()=>{
        rock(k,false);
        k.hinge(x,rim,hinge,.893,.054);
        k.board(x,rim-.138,z+.441,.271,.12,.048,GOLD);
        k.bolt(x,rim-.089,z+.481,.043,iron);
        k.board(x,rim-.022,z,1.174,.036,.467,iron);
        k.board(mx,rim+.011,mz+.191,.779,.012,.096,black);
        k.board(x,rim-.078,z+.39,.264,.031,.056,iron);
      });
      lid = k.piece('loaf',()=>{
        rock(k,true);
        k.rod([x-.157,1.236,z],[x+.157,1.236,z],.038,OAK);
        for (const a of [-1,1]) k.cylinder(x+.134*a,1.141,z,.029,.115,GOLD,10);
        k.board(x,rim-.078,z+.477,.111,.244,.028,GOLD);
      });
      tank = k.piece('rainwater',()=>waterTank(k));
      frame = k.piece('derrick',()=>mill(k));
      blades = k.piece('wind pump',()=>fan(k));
      pump = k.piece('yoke',()=>{
        k.cylinder(mx,.935,mz+.233,.019,.634,NICKEL,8);
        for (const side of [-1,1]) k.box(mx,my+.028*side-.009,mz+.269,.157,.018,.028,GOLD);
      });
      pool = k.piece('croc pit',()=>{
        k.board(x,.184,pit,1.936,.406,.448,iron,.034);
        k.board(x,.478,pit+.221,1.82,.067,.027,OAK);
        for (let i=-4; i<=4; i++) k.bolt(x+.198*i,.513,pit+.24,.02,GOLD);
        k.board(x,.586,pit,1.944,.026,.451,GOLD);
        k.board(x,.612,pit,1.91,.014,.429,glass(0x187786));
      });
      for (let i=0; i<2; i++) {
        const a = x+(2*i-1)*.448, angle = i?PI:0, colour = i?red:green;
        heads[i] = k.piece('clip '+i,()=>k.at(a,jaw,pit,'y',angle,()=>crocodile(k,false,colour)));
        mouths[i] = k.piece('teeth '+i,()=>k.at(a,jaw,pit,'y',angle,()=>crocodile(k,true,colour)));
      }
    },
    move(t,put) {
      const rock = put(box).shift(0,1.26*(catchAt(t,0,.59)-1),0);
      put(lid).turn('x',-2.25*catchAt(t,.38,.86,.043),x,rim,hinge).follow(rock);
      put(tank).shift(0,.817*(catchAt(t,.742,1.5)-1),0).follow(rock);
      const post = put(frame).shift(0,1.19*(catchAt(t,.63,1.275)-1),0).follow(rock);
      const a = tau*(t-1.5)/.75;
      put(blades).turn('z',a,mx,my,mz).follow(post);
      put(pump).shift(0,spring*sin(a),0).follow(post);
      const pond = put(pool).shift(0,.754*(catchAt(t,1.19,1.722)-1),0);
      for (let i=0; i<2; i++) {
        const s = 2*i-1, h = put(heads[i]).follow(pond);
        const gape = .625*ease(t,1.39,1.69)*ease(1-s*cos(a),0,1.53);
        put(mouths[i]).turn('z',-s*gape,x+s*.448,jaw,pit).follow(h);
      }
    },
  };
}
