/** Two pull-along elephants. Each runs in .19 on .08 wheels while a windlass
 * takes up the wire in seven .091 beads. At full stretch the two noses just meet. */
import { catchAt, ease } from '../motion.ts';
import type { Work } from '../work.ts';
import { BLUE, GOLD, NICKEL, OAK, enamel, felt, tau, wood, type Bench } from './bench.ts';

const { sin, cos, PI } = Math;
const x = -2.275, z = 3.47, axle = .583, nose = 1.09, pitch = .091;
const grey = wood(0x78869b), pale = wood(0xa8b1bd), navy = enamel(0x1d4050);
const black = enamel(0x201918), milk = 0xffefc7, rust = wood(0x9e4626), yellow = wood(0xf2ad40);
const curl = [-1.49,-1.55,-1.42,-1.1,-.45,.19,.78];
const up = (i: number) => 1.15 - .19*i;
const reach = curl.reduce((v,_,i) => v + pitch*cos(up(i)), 0);

// Each ring on the lathe has its own depth. Keep the grain continuous over the cheeks.
function oval(k: Bench, a: number, b: number, c: number, w: number, h: number, d: number, colour: number) {
  const n = k.small ? 6 : w > .15 ? 16 : 10, rows = n/2;
  for (let i=0; i<=rows; i++) {
    const u = PI*(i/rows-.5);
    for (let j=0; j<n; j++) {
      const v = tau*j/n, p = k.vertex(a+w*cos(u)*cos(v),b+h*sin(u),c+d*cos(u)*sin(v),colour);
      const q = j+1 === n ? p-n+1 : p+1;
      if (i) k.face(p-n,p,q,q-n);
    }
  }
}
function elephant(k: Bench, s: number) {
  const red = enamel(s < 0 ? 0xc73825 : 0x038088);
  k.rod([.913,.9,.248],[.749,1.056,.214],.009,GOLD);
  k.rod([.913,.9,-.248],[.749,1.056,-.214],.009,GOLD);
  k.board(.957,.569,0,.922,.079,.459,navy,.016);
  k.board(.957,.633,0,.929,.026,.464,GOLD);
  for (const side of [-1,1]) for (const a of [.79,1.208]) {
    const c = side*.123;
    k.cylinder(a,.66,c,.09,.284,grey,k.small?8:16,.114);
    k.cylinder(a,.659,c,.099,.042,pale,12,.094);
    if (!k.small) for (let i=-1; i<=1; i++)
      k.disc(a+.044*i,.679,c+side*(.093-.013*i*i),.017,.013,milk,6);
  }
  oval(k,1.012,.974,0,.377,.278,.252,grey);
  k.rod([1.337,1.048,0],[1.434,.842,0],.014,navy);
  k.puff(1.439,.831,0,.026,.045,navy);
  // A fringed saddlecloth with a flat place for the passenger.
  k.board(1.075,1.209,0,.297,.049,.313,red,.017);
  for (const side of [-1,1]) {
    k.at(1.075,1.248,.146*side,'x',side*.995,()=>{
      k.board(0,-.021,side*.092,.287,.029,.2,red);
      k.box(0,.008,side*.164,.28,.008,.023,GOLD);
      if (!k.small) for (let i=-3; i<4; i++) k.box(.039*i,-.012,.197*side,.021,.021,.029,GOLD);
    });
  }
  oval(k,.713,1.111,0,.23,.238,.208,pale);
  for (const j of [-1,1]) {
    const c = .147*j;
    k.disc(.57,1.151,c,.046,.04,milk,14);
    k.disc(.563,1.154,c+.023*j,.034,.022,black,14);
    if (!k.small) k.puff(.552,1.168,c+.035*j,.009,.009,0xffffff);
    k.rod([.606,1.036,c*.75],[.464,.961,c],.032,milk,undefined,10);
    k.at(.464,.961,c,'z',1.224,()=>k.cylinder(0,0,0,.032,.107,milk,10,.003));
  }
}
function ear(k: Bench) {
  for (const j of [-1,1]) {
    const c = j*.207;
    k.at(.756,1.16,c,'y',-.29*j,()=>{
      oval(k,.067,-.013,0,.164,.193,.041,wood(0x566479));
      oval(k,.065,-.009,.025*j,.137,.163,.024,felt(0xcc8579));
      k.disc(-.023,0,j*.044,.032,.019,GOLD,10);
      if (!k.small) {
        k.bolt(-.023,0,j*.053,.021,BLUE);
        for (let i=-4; i<=5; i++) {
          const a = i*.36;
          k.rod([.066+.146*cos(a),-.011+.173*sin(a),.026*j],[.066+.146*cos(a+.18),-.011+.173*sin(a+.18),.026*j],.004,milk);
        }
      }
    });
  }
}

const gx = -.753, gz = 2.888, gy = .942, step = .237;
function giraffe(k: Bench) {
  for (const u of [-.134,.134]) for (const v of [-.062,.062]) {
    k.cylinder(gx+u,.372,gz+v,.027,.396,yellow,7,.036);
    k.cylinder(gx+u,.345,gz+v,.04,.067,black,7);
  }
  oval(k,gx,.783,gz,.242,.14,.129,yellow);
  for (let j=-1; j<=1; j++) for (const v of [-1,1])
    k.disc(gx+.115*j,.79+.035*j,gz+v*(.123-.02*j*j),.042,.016,rust,7);
  k.cylinder(gx,.148,gz,.253,.206,OAK,10);
  k.cylinder(gx-.12,.81,gz,.108,.144,yellow,12,.081);
  k.cylinder(gx-.12,gy-.023,gz,.093,.048,black,12);
}
function head(k: Bench) {
  oval(k,.013,0,0,.122,.115,.105,yellow);
  oval(k,-.103,-.043,0,.12,.073,.085,wood(0xffd894));
  for (const v of [-1,1]) {
    k.puff(-.184,-.016,.053*v,.014,.012,black);
    k.puff(-.023,.026,.096*v,.025,.028,black);
    k.rod([.038,.065,.045*v],[.051,.164,.061*v],.013,yellow);
    k.puff(.051,.164,.061*v,.026,.027,rust);
    oval(k,.086,.063,.08*v,.058,.033,.03,rust);
  }
}
export function savanna(): Work {
  const bases: number[] = [], carts: number[] = [], ears: number[] = [], wheels: number[] = [];
  const drums: number[] = [];
  const beads: number[][] = [[],[]], neck: number[] = [];
  let feet: number, muzzle: number;
  return {
    land: 'savanna', length: 2.25,
    sounds: [
      { at:.12, kind:'lift', long:.63, weight:.47, pos:[x,axle,z] },
      { at:.75, kind:'clunk', weight:.46, pos:[x+1,axle,z] },
      { at:.87, kind:'ratchet', long:.63, weight:.39, pos:[x-1,axle,z] },
      { at:1.5, kind:'elephant', weight:.84, pos:[x,1.41,z] },
      { at:1.84, kind:'spring', weight:.37, pos:[gx,gy,gz] },
      { at:2.25, kind:'click', weight:.41, pos:[gx,gy+3*step,gz] },
    ],
    build(k,small) {
      for (let i=0; i<2; i++) {
        const s = i*2-1, mid = x+s*1.066;
        bases[i] = k.piece('tracks '+i,()=>{
          k.board(mid,.164,z,1.139,.301,.545,OAK,.026);
          k.board(mid,.451,z,1.152,.034,.56,navy);
          for (const a of [-1,1]) k.board(mid,.485,z+.218*a,1.144,.018,.05,GOLD);
        });
        carts[i] = k.piece('elephant '+i,()=>k.at(x,0,z,'y',i?0:PI,()=>elephant(k,s)));
        ears[i] = k.piece('leather '+i,()=>k.at(x,0,z,'y',i?0:PI,()=>ear(k)));
        // The pull cord passes over a pawl between the legs into the cheek.
        drums[i] = k.piece('windlass '+i,()=>{
          const a = x+.995*s;
          k.disc(a,.902,z+.25,.09,.026,navy,small?8:16);
          k.disc(a,.902,z+.268,.072,.021,GOLD,small?8:16);
          if (!small) for (let j=0; j<6; j++) k.disc(a+.051*cos(j*tau/6),.902+.051*sin(j*tau/6),z+.279,.013,.006,navy,6);
          k.bolt(a,.902,z+.289,.026);
          k.bolt(a+.051,.902,z+.3,.014,navy);
        });
        for (let j=0; j<2; j++) {
          const a = x+s*(.726+.49*j);
          wheels[i*2+j] = k.piece('reel '+i+j,()=>{
            for (const v of [-1,1]) {
              const c = z+.222*v;
              k.disc(a,axle,c,.08,.047,navy,small?10:20);
              k.disc(a,axle,c+.023*v,.065,.012,GOLD,small?8:16);
            }
            k.bolt(a,axle,z+.263,.025,BLUE);
            k.bolt(a+.043,axle,z+.256,.012,NICKEL);
          });
        }
        let a = x+s*reach, b = nose;
        for (let j=0; j<7; j++) {
          const r = .082-.007*j, angle = up(j);
          beads[i][j] = k.piece('bead '+i+j,()=>k.at(a,b,z,'z',s*(PI/2-angle),()=>{
            const n = small?6:11;
            k.rod([0,-.009,0],[0,pitch+.01,0],r*.44,GOLD);
            if (!small) k.lathe(0,.005,0,r*.85,.023,r,pale,undefined,n);
            k.cylinder(0,small?.005:.028,0,r,small?.078:.055,grey,n,r*.84);
            if (j===6) k.cylinder(0,.075,0,.043,.016,GOLD,n);
          }));
          a -= s*pitch*cos(angle); b += pitch*sin(angle);
        }
      }
      feet = k.piece('receiver',()=>giraffe(k));
      for (let j=0; j<3; j++) neck[j] = k.piece('aerial '+j,()=>{
        const r = .066-.014*j, y = gy+step*j;
        k.cylinder(gx-.12,y,gz,r,step,NICKEL,small?8:16);
        k.cylinder(gx-.12,y+step-.036,gz,r+.009,.036,GOLD,12);
      });
      muzzle = k.piece('listener',()=>k.at(gx-.12,gy+step*3,gz,'y',.46,()=>head(k)));
    },
    move(t,put) {
      for (let i=0; i<2; i++) {
        const s = i*2-1, u = catchAt(t,.65+i*.105,1.5,.014), dx = .19*s*(1-ease(t,1.21,1.54));
        put(bases[i]).shift(0,1.12*(catchAt(t,i*.112,.68+i*.07,.012)-1),0);
        const cart = put(carts[i]).shift(dx,0,0).follow(put(bases[i]));
        put(drums[i]).turn('z',s*3.72*u,x+.995*s,.902,z).follow(cart);
        put(ears[i]).turn('z',s*(.05+.25*ease(t,.5,1.3))*sin(t*9+i),x+.756*s,1.16,z).follow(cart);
        for (let j=0; j<2; j++)
          put(wheels[i*2+j]).turn('z',-dx/.08,x+s*(.726+.49*j),axle,z).follow(cart);
        let a = x+s*reach, b = nose, p = a, q = b;
        for (let j=0; j<7; j++) {
          const v = up(j), w = curl[j]+u*(v-curl[j])+.4*(3-j)*sin(PI*u);
          put(beads[i][j]).turn('z',s*(v-w),a,b,z).shift(p-a,q-b,0).follow(cart);
          p -= s*pitch*cos(w); q += pitch*sin(w);
          a -= s*pitch*cos(v); b += pitch*sin(v);
        }
      }
      put(feet).shift(0,.91*(catchAt(t,1.21,1.86)-1),0);
      const rise = step*3*(catchAt(t,1.72,2.25,.04)-1);
      for (let j=0; j<3; j++) put(neck[j]).shift(0,Math.max(-j*step,rise),0).follow(put(feet));
      put(muzzle).turn('z',-.14*sin(12*t)*ease(t,2,2.25),gx-.12,gy+step*3,gz).shift(0,rise,0).follow(put(feet));
    },
  };
}
