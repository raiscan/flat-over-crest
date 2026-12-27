/** The sauna crank turns once a bar. A .29 throw pulls the diver's
 * slotted crosshead. Three .088 eccentric discs lift the road by .176. */
import type { Vec3 } from '../../../contracts.ts';
import { catchAt, ease, ramp } from '../motion.ts';
import type { Work } from '../work.ts';
import { BLUE, GOLD, NICKEL, OAK, enamel, felt, glass, glow, steel, tau, wood, type Bench } from './bench.ts';

const { sin, cos, PI, abs, max } = Math;
const x = 4.788, z = -3.405, deck = .407, water = .143, arm = .29;
const red = wood(0xb33120), white = enamel(0xffefce), pine = wood(0xf3bd77), slate = steel(0x385367);
const ink = enamel(0x201b18), blue = enamel(0x066099), ice = glass(0x86e4eb);
const rx = 5.71, rz = -3.127, bearing = .84, c = cos(bearing), s = sin(bearing), span = .603;
const cx = (u: number) => rx+c*u, cz = (u: number) => rz-s*u;
const axle: Vec3 = [s,0,c], shaft = .458, road = .714;
const hump = (u: number) => road+.119*(1+cos(tau*u/span))*.5;

/** Wheelbase centre. From the first lip to the last the car is in the air. */
export function jarviRoad(t: number, p: Vec3) {
  const u = (ramp(t,3.64,5.57)-.5)*span*2.32;
  p[0] = cx(u); p[2] = cz(u);
  p[1] = abs(u)>span ? hump(u) : hump(span)+.296*(1-(u/span)**2);
  return p;
}
function sauna(k: Bench) {
  const a = x-.504;
  k.board(a,.041,z,.671,.329,.715,OAK,.024);
  k.board(a,.368,z,.699,.039,.745,white);
  for (const j of [-1,1]) {
    k.board(a,deck,z+.315*j,.634,.47,.056,red);
    k.board(a+.292,deck,z+.239*j,.05,.471,.178,red);
    k.board(a+.321,deck,z+.153*j,.045,.44,.037,white);
    k.board(a-.295,deck,z+.32*j,.058,.47,.056,white);
    if (!k.small) for (let i=0; i<8; i++) k.box(a,deck+i*.057,z+.343*j,.62,.009,.008,0x83281a);
    k.board(a,deck+.132,z+.349*j,.274,.22,.024,white);
    k.box(a,deck+.145,z+.363*j,.248,.197,.008,glow(0xffaa36));
    k.box(a,deck+.147,z+.37*j,.014,.193,.01,white);
    k.box(a,deck+.23,z+.37*j,.254,.012,.011,white);
    k.at(a,1.097,z,'x',.556*j,()=>{
      k.board(0,-.033,j*.239,.756,.048,.49,slate);
      if (!k.small) for (let i=-4; i<=4; i++) k.box(i*.082,.015,j*.239,.019,.013,.48,BLUE);
      for (const v of [-1,1]) k.board(.373*v,-.037,j*.239,.026,.063,.49,white);
    });
  }
  k.board(a-.289,deck,z,.049,.479,.636,red);
  k.box(a,deck+.452,z,.629,.239,.693,red,0,.02);
  k.board(a+.319,deck+.433,z,.031,.035,.361,white);
  k.cylinder(a-.14,.963,z+.165,.056,.279,slate,12);
  k.cylinder(a-.14,1.241,z+.165,.075,.024,GOLD,12);
  k.cylinder(a-.14,1.265,z+.165,.046,.007,ink,12);
  // Copper pail, and the pair of pale birches at the back.
  k.cylinder(a+.28,deck,z+.259,.048,.092,GOLD,12,.062);
  k.cylinder(a+.28,deck+.092,z+.259,.053,.002,ink,12);
  k.rod([a+.28,deck+.084,z+.26],[a+.31,deck+.171,z+.238],.011,pine);
  for (const j of [-1,1]) {
    const u = a-.29, v = z+j*.461;
    k.cylinder(u,.11,v,.035,.922,white,8,.023);
    k.puff(u,.974,v,.153,.247,felt(j>0?0xf7b924:0xce8316));
    if (!k.small) for (let i=0; i<5; i++) k.box(u,.38+i*.106,v+.029,.033,.021,.009,ink);
  }
}
// Two felt shutters run into the banks while the mirror slides into the gap.
function shutter(k: Bench, side: number) {
  const a = 5.083+.006*side, n = k.small ? 8 : 16, green = felt(0x84a446);
  const pin = k.vertex(a,.179,z,green);
  for (let i=0; i<=n; i++) {
    const u = PI*i/n, b = a+side*.427*sin(u), c = z+.637*cos(u);
    const v = k.vertex(b,.179,c,green);
    k.vertex(b,.153,c,GOLD);
    if (i) { k.face(pin,v-2,v); k.face(v-2,v-1,v+1,v); }
  }
  k.box(a+.01*side,.152,z,.019,.029,1.27,GOLD);
  for (const j of [-1,1]) {
    k.cylinder(a+.063*side,.179,z+.309*j,.032,.01,GOLD,k.small?6:12);
    if (!k.small) k.box(a+.063*side,.189,z+.309*j,.043,.003,.007,ink,j*.72);
  }
}

// A little crown of pressed tin comes through the glass round his hat.
function splash(k: Bench, centre: number) {
  const n = k.small ? 16 : 32, crest = glass(0xf5ffff);
  for (let i=0; i<=n; i++) {
    const a = tau*i/n, tooth = (.5+.5*cos(8*a))*(.8+.2*cos(5*a));
    const u = cos(a), v = sin(a), r = .136+.083*tooth, h = water+.091+.185*tooth;
    const p = k.vertex(centre+.096*u,water-.04,z+.096*v,blue);
    k.vertex(centre+.119*u,water+.072,z+.119*v,ice);
    k.vertex(centre+r*u,h-.024,z+r*v,ice);
    k.vertex(centre+(r+.009)*u,h,z+(r+.009)*v,crest);
    if (i) for (let j=p; j<p+3; j++) k.face(j-4,j-3,j+1,j);
  }
}
function swimmer(k: Bench) {
  const skin = wood(0xf6b87d);
  for (const j of [-1,1]) {
    k.cylinder(0,.023,j*.041,.032,.107,skin,10);
    k.board(.016,0,j*.041,.108,.037,.063,blue);
    k.rod([0,.222,.069*j],[.062,.358,.102*j],.025,skin,undefined,9);
    k.puff(.067,.368,.102*j,.029,.029,skin);
  }
  k.cylinder(0,.116,0,.078,.132,skin,16,.067);
  k.cylinder(0,.096,0,.076,.061,red,16,.086);
  k.cylinder(0,.147,0,.089,.017,white,16);
  k.puff(0,.298,0,.081,.085,skin);
  k.cylinder(0,.336,0,.084,.04,blue,16,.069);
  k.puff(0,.374,0,.066,.034,blue);
  k.puff(.083,.291,0,.024,.02,red);
  for (const j of [-1,1]) k.puff(.067,.315,j*.043,.011,.015,ink);
}
function crest(k: Bench) {
  const n = k.small?10:24;
  for (let i=0; i<=n; i++) {
    const a = span*(i/n-.5), b = hump(a);
    for (let j=0; j<6; j++) {
      const h = !j || j===5 ? road-.056 : b;
      const v = k.vertex(a,h,[-.15,-.15,-.122,.122,.15,.15][j],!j || j===5?OAK:j===1||j===4?white:0xc08a54);
      if (i && j) k.face(v-7,v-6,v,v-1);
    }
  }
  k.board(0,road-.094,0,span-.004,.04,.3,felt(0x40733d));
  k.box(0,road-.103,0,.21,.014,.242,BLUE);
  for (const side of [-1,1]) {
    k.box(.221*side,road-.342,0,.029,.269,.051,NICKEL);
    k.box(.29*side,road-.057,0,.021,.059,.292,OAK);
    k.cylinder(.255*side,road-.047,-.142,.016,.148,white,8);
    k.cylinder(.255*side,road+.065,-.142,.018,.042,red,8);
    if (!k.small) {
      k.bolt(.22*side,road-.076,.15,.012,GOLD);
      k.box(.23*side,road-.076,.15,.11,.016,.007,GOLD);
    }
  }
}
export function jarvi(): Work {
  const shutters: number[] = [], mirrors: number[] = [], ramps: number[] = [], cams: number[] = [], spray: number[] = [];
  let cabin: number, jetty: number, door: number, fly: number, link: number, bather: number, crown: number, drive: number;
  const end = x+arm, sill = x-.186, dip = end+.164;
  return {
    land:'jarvi',length:5.25,
    sounds:[
      {at:.08,kind:'slide',long:.67,weight:.46,pos:[x,water,z]},
      {at:.75,kind:'lift',long:.75,weight:.39,pos:[x-.55,deck,z]},
      {at:1.5,kind:'door',weight:.5,pos:[sill,deck,z]},
      {at:2.25,kind:'splash',weight:.72,pos:[end,deck,z]},
      {at:3,kind:'gear',long:1.5,weight:.54,pos:[rx,shaft,rz]},
      {at:3.75,kind:'splash',weight:.45,pos:[end,deck,z]},
      {at:4.5,kind:'clunk',weight:.37,pos:[cx(span),road,cz(span)]},
      {at:5.25,kind:'splash',weight:.32,pos:[end,deck,z]},
    ],
    build(k,small) {
      for (let i=0; i<2; i++) shutters[i] = k.piece('felt '+i,()=>shutter(k,i?1:-1));
      for (let i=0; i<2; i++) mirrors[i] = k.piece('looking glass '+i,()=>{
        const a = i?4.879:5.19, b = i?-4.096:-3.31, r = i?.449:.63, h = water-i*.025;
        k.cylinder(a,-.11,b,r+.031,h+.086,felt(0x377048),small?16:32);
        k.cylinder(a,h-.024,b,r,.017,GOLD,small?20:40);
        k.cylinder(a,h-.007,b,r-.017,.007,glass(i?0x207285:0x3596ac),small?20:40);
        if (i) {
          k.cylinder(a,h,b,.168,.039,OAK,16);
          k.cylinder(a,h+.039,b,.172,.018,felt(0x70a042),16);
        } else if (!small) for (let j=0; j<9; j++)
          k.box(a+.215*sin(32*j),h+.001,b+.35+j*.019,.11+.067*cos(j),.002,.006,ice);
      });
      cabin = k.piece('sauna',()=>sauna(k));
      door = k.piece('heat',()=>{
        k.board(sill,deck,z,.036,.431,.285,pine);
        for (let j=-2;j<=2;j++) k.box(sill+.019,deck,z+.051*j,.006,.429,.006,OAK);
        k.disc(sill+.028,deck+.193,z+.115,.019,.029,GOLD);
      });
      jetty = k.piece('duckboards',()=>{
        k.at(sill,deck,z,'y',PI/2,()=>k.hinge(0,0,0,.39,.019));
        for (const j of [-1,1]) {
          k.board(x+.052,deck-.061,z+.148*j,.48,.035,.048,BLUE);
          for (let i=0; i<8; i++) {
            const a = sill+.031+i*.059;
            k.box(a,deck-.032,z+.114*j,.056,.029,.173,i%3?pine:OAK);
            if (!small) k.cylinder(a,deck-.003,z+.171*j,.006,.003,BLUE,6);
          }
        }
      });
      fly = k.piece('throw',()=>{
        k.at(x,.252,z,'x',-PI/2,()=>{
          if (small) k.ring(0,0,0,.231,.344,.036,GOLD);
          else k.gear(0,0,0,28,.024,.036,GOLD);
          k.board(0,-.026,.035,.743,.052,.025,red);
          k.disc(-arm,0,.069,.019,.085,NICKEL,10);
        });
      });
      link = k.piece('slot',()=>{
        for (const j of [-1,1]) {
          k.board(end+.034*j,.322,z,.024,.027,.807,BLUE);
          k.board(end,.322,z+.391*j,.093,.027,.031,GOLD);
        }
        k.board(end,.346,z,.087,.061,.048,slate);
        k.disc(end,deck,z,.037,.207,GOLD,12);
      });
      bather = k.piece('cold dip',()=>k.at(end,deck,z,'y',0,()=>swimmer(k)));
      crown = k.piece('splash',()=>splash(k,dip));
      for (let j=0; j<8; j++) spray[j] = k.piece('drop '+j,()=>{
        k.puff(dip,water,z,.028,.048,j%2?ice:white);
        if (!small) k.puff(dip,water+.096,z,.017,.022,white);
      });
      drive = k.piece('camshaft',()=>k.at(rx,0,rz,'y',bearing,()=>{
        k.board(0,.029,0,1.81,.291,.29,OAK);
        k.board(0,.307,0,1.827,.062,.323,slate);
        k.board(0,.351,0,1.827,.018,.339,GOLD);
        for (let i=-1; i<=1; i++) k.disc(span*i,shaft,0,.042,.372,NICKEL,12);
      }));
      for (let i=0; i<3; i++) {
        const u = (i-1)*span;
        cams[i] = k.piece('eccentric '+i,()=>k.at(cx(u),shaft,cz(u),'y',bearing,()=>{
          k.cam(0,0,0,.065,.088,.29,GOLD);
          k.disc(0,0,.19,.102,.027,red,16);
          k.bolt(.066,0,.214,.022,GOLD);
        }));
        ramps[i] = k.piece('crest '+i,()=>k.at(cx(u),0,cz(u),'y',bearing,()=>crest(k)));
      }
    },
    move(t,put) {
      for (let i=0; i<2; i++) {
        const open = ease(t,.23+.04*i,.71+.06*i);
        put(shutters[i]).shift((i?.518:-.496)*open,
          .212*(ease(t,.01+.04*i,.21+.02*i)-1)-.29*ease(open,.58,1),0);
        const slide = ease(t,.06+i*.22,.75+i*.26)-1;
        put(mirrors[i]).shift((i?-.55:.74)*slide,.57*slide,0);
      }
      const house = put(cabin).shift(0,1.26*(catchAt(t,.38,1.29,.014)-1),0).light(.12);
      put(door).turn('y',1.72*catchAt(t,1.17,1.5),sill,deck,z-.143).follow(house);
      put(jetty).turn('z',1.57*(catchAt(t,.84,1.5,.012)-1),sill,deck,z).follow(house);
      const a = tau*max(0,t-1.5)/1.5, stroke = cos(a);
      put(fly).turn('y',a,x,0,z).follow(house);
      put(link).shift(-arm*(1+stroke),0,0).follow(house);
      put(bather).turn('z',-2.585*ease(-stroke,.42,1),end,deck,z).follow(put(link));
      // The crown starts below the lake, a little ahead of the splash on the beat.
      const beat = max(0,t-2.156)%1.5;
      const pop = catchAt(beat,0,.143,.055)-ease(beat,.17,.429);
      put(crown).shift(0,.3*(pop-1),0).follow(house);
      for (let j=0; j<8; j++) {
        const f = ramp(beat,.019,.414+.016*j), d = .083+.284*f, b = j*2.4;
        put(spray[j]).scale(.001+sin(PI*f),dip,water,z).turn('z',f-.5,dip,water,z)
          .shift(d*cos(b),(.39+.17*sin(j*4))*4*f*(1-f),d*sin(b)).follow(house);
      }
      const base = put(drive).shift(0,.962*(catchAt(t,2.67,3.45,.011)-1),0);
      for (let i=0; i<3; i++) {
        const u = (i-1)*span, angle = PI*(catchAt(t,3.23+.36*i,3.78+.36*i)-.5);
        put(cams[i]).turn(axle,angle,cx(u),shaft,cz(u)).follow(base);
        put(ramps[i]).shift(0,.088*(sin(angle)-1),0).follow(base);
      }
    },
  };
}
