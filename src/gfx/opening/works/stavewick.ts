/** Two .307 links at each knee fold in opposite directions. A 12-tooth pinion
 * behind each boot drives the 16-tooth ankle wheel, .014 module. The arms
 * swing clear on parallel links. At the foot a full turn of either winch
 * lifts the quays by the circumference of its .079 barrel. */
import { offset } from '../../../shared/privateer/world.ts';
import { catchAt, ease } from '../motion.ts';
import type { Work } from '../work.ts';
import { BLUE, GOLD, NICKEL, OAK, enamel, glass, mesh, steel, tau, wood, type Bench } from './bench.ts';
import { signwrite, turned } from './carving.ts';

const [x,z] = offset('mainland',0,1.55), { PI, sin, cos } = Math;
const foot = .54, ankle = .33, link = .307, knee = ankle+link, hip = knee+link, shoulder = hip+.48;
const hand = .764, grip = shoulder-.057, pole = .129, lamp = grip+.389;
const lime = wood(0xffc991), coat = enamel(0xffc612), band = enamel(0xfffce0), navy = enamel(0x172837);
const boot = enamel(0x11453f), red = enamel(0xd42b1c), silver = wood(0xd2c5b2), coal = steel(0x201e1c);

function face(k: Bench) {
  const h = shoulder + .194;
  turned(k,0,h,0,lime,[[-.166,.063],[-.14,.132],[-.076,.181],[.026,.189],[.127,.159],[.164,.083]]);
  k.puff(0,h-.016,.188,.04,.034,lime);
  k.puff(0,h+.04,-.121,.198,.172,silver);
  k.puff(0,h+.055,-.295,.111,.103,silver);
  for (const s of [-1,1]) {
    k.puff(s*.184,h-.016,0,.036,.054,lime);
    if (!k.small) k.puff(s*.194,h-.067,.006,.016,.019,GOLD);
    k.puff(s*.16,h+.047,.061,.045,.085,silver);
    k.at(s*.11,h-.054,.136,'y',s*.709,()=>{
      k.disc(0,0,0,.029,.011,0xf07c57,12);
    });
    k.at(s*.079,h+.014,.175,'y',s*.23,()=>{
      k.disc(0,0,.002,.018,.014,coal,12);
      if (!k.small) k.disc(-.004,.006,.011,.005,.003,band,6);
      k.ring(0,0,.021,.051,.061,.012,navy,k.small?12:24);
      k.rod([s*.057,0,.02],[s*.106,-.005,-.112],.006,navy);
    });
    k.rod([0,h-.083,.176],[s*.04,h-.076,.171],.006,0x9e3e30);
    k.rod([s*.04,h-.076,.171],[s*.061,h-.062,.166],.006,0x9e3e30);
  }
  k.rod([-.028,h+.017,.207],[.028,h+.017,.207],.007,GOLD);
  // A soft crown, a stiff peak and a diced band just above it.
  k.at(0,h+.107,0,'z',-.073,()=>{
    turned(k,0,0,0,coat,[[0,.198],[.063,.209],[.103,.248],[.13,.229],[.151,.16],[.16,.043]]);
    turned(k,0,0,.134,navy,[[-.018,.178,.139,0],[0,.19,.15],[.012,.18,.14]]);
    k.cylinder(0,.012,0,.21,.048,navy);
    if (!k.small) for (let i=0; i<24; i++) k.at(0,0,0,'y',tau*i/24,()=>k.box(0,.012+(i%2)*.024,.21,.055,.024,.006,band));
    k.disc(0,.088,.24,.039,.015,GOLD,14);
    k.disc(0,.089,.249,.026,.006,red,12);
    k.box(0,.084,.254,.038,.009,.005,band);
  });
}

function mac(k: Bench) {
  turned(k,0,hip,0,coat,[[-.091,.31,.226],[-.07,.323,.239],[.17,.234,.186],[.365,.244,.19],
    [.466,.259,.168],[.506,.187,.116],[.512,.099]]);
  for (const [v,r,d,r2,d2] of [[-.048,.319,.237,.3,.227],[.039,.287,.219,.267,.207],[.28,.245,.193,.248,.194]])
    turned(k,0,hip+v,0,band,[[0,r,d],[.05,r2,d2]]);
  k.cylinder(0,shoulder,0,.102,.123,lime);
  k.cylinder(0,shoulder+.002,0,.145,.067,red,18,.159);
  for (const s of [-1,1]) k.at(s*.091,shoulder-.029,.142,'z',s*.47,()=>k.board(0,-.048,0,.098,.145,.046,coat));
  for (let i=0;i<4;i++) k.bolt(0,hip+.023+.108*i,i ? .194 : .217,.019,navy);
  if (!k.small) for (const s of [-1,1]) k.at(s*.168,hip+.133,.155,'y',s*.51,()=>{
    k.board(0,0,0,.124,.08,.021,coat);
    k.board(0,.066,.012,.137,.027,.018,navy);
  });
}

function wellington(k: Bench, s: number) {
  const a = foot*s;
  k.at(a,.194,0,'y',s*.26,()=>{
    turned(k,0,0,0,coal,[[0,.106,.174,.063],[.032,.114,.182,.063],[.045,.11,.176,.063]]);
    turned(k,0,.043,0,boot,[[0,.108,.174,.063],[.049,.104,.164,.057],[.079,.091,.105,.014],[.102,.086,.091]]);
    k.cylinder(0,.104,0,.087,.061,GOLD,12);
  });
  k.at(a,ankle,0,'y',s*PI/2,()=>k.bolt(0,0,.103,.035));
}

function staff(k: Bench) {
  k.cylinder(hand,grip-.52,pole,.019,.76,navy,10);
  for (let i=0;i<5;i++) k.cylinder(hand,grip-.45+.141*i,pole,.02,.069,band,10);
  k.cylinder(hand,grip-.53,pole,.025,.038,GOLD,10);
  k.disc(hand,lamp,pole,.253,.042,GOLD);
  for (const s of [-1,1]) k.at(hand,lamp,pole,'y',s===1?0:PI,()=>{
    k.disc(0,0,.021,.244,.014,band);
    k.disc(0,0,.029,.221,.007,s===1?red:enamel(0x007957));
    signwrite(k,s===1?'STOP':'GO',0,0,.035,s===1?.365:.268,s===1?.12:.169,band);
    for (const b of [-.19,.19]) k.bolt(0,b,.034,.011);
  });
}

function sleeve(k: Bench, s: number) {
  const a = s*.265;
  k.puff(a,shoulder,0,.11,.108,coat);
  k.rod([a,shoulder,0],[s*.49,grip,.067],.091,coat,undefined,k.small?8:16);
  k.puff(s*.49,grip,.067,.092,.092,lime);
  k.bolt(s*.49,grip,.156,.038,GOLD);
  k.rod([s*.351,shoulder-.022,.026],[s*.413,shoulder-.038,.045],.098,band,undefined,k.small?8:16);
  k.rod([s*.49,grip,.067],[s*.707,grip,pole],.083,coat,undefined,k.small?8:16);
  k.rod([s*.591,grip,.095],[s*.647,grip,.112],.09,band,undefined,k.small?8:16);
  k.rod([s*.667,grip,.118],[s*.709,grip,pole],.085,navy);
  k.puff(s*hand,grip,pole,.083,.075,band);
  k.puff(s*.74,grip+.052,pole+.041,.04,.043,band);
  if (s<0 && !k.small) for (let i=0; i<4; i++)
    k.puff(-hand-.061,grip+(i-1.5)*.032,pole,.056-.005*i,.019,band);
}

function pier(k: Bench,s: number) {
  const a = foot*s;
  k.board(a,-.086,-.13,.296,.244,1.075,OAK,.022);
  k.board(a,.138,-.13,.338,.045,1.083,GOLD);
  const n = k.small?1:14;
  for (let j=0;j<n;j++) k.box(a,.18,-.13+1.078*((j+.5)/n-.5),.33,.014,1.07/n,wood(j%2?0xc78950:0xd6a065));
  for (const side of [-1,1]) for (const v of [-.52,.342]) {
    k.cylinder(a+side*.151,-.02,v,.032,.289,navy,8);
    k.cylinder(a+side*.151,.253,v,.044,.024,GOLD,8);
  }
  k.board(a,.186,-.23,.239,.156,.141,boot);
  k.rod([a-.159,ankle,-.196],[a+.159,ankle,-.196],.034,BLUE);
  k.rod([a-.138,ankle,0],[a+.138,ankle,0],.036,BLUE);
  k.board(a,.026,.413,.289,.123,.026,boot);
  k.disc(a,.096,.422,.042,.044,NICKEL,12);
  // A plank back to the crane stage.
  k.board(a+s*.211,.164,-.424,.13,.028,.283,OAK);
  wellington(k,s);
}


const crane = .96, jib = .67, rear = -.424;
function derrick(k: Bench, s: number) {
  const a = s*crane;
  k.board(a,-.08,rear,.326,.395,.513,OAK,.025);
  k.board(a,.298,rear,.351,.041,.54,GOLD);
  k.cylinder(a,.333,rear,.144,.04,boot,14,.124);
  for (const i of [-1,1]) {
    k.rod([a+.089*i,.359,rear],[a+.037*i,jib,rear],.032,red);
    k.rod([a+.089*i,.359,rear],[a-.04*i,.567,rear],.012,navy);
  }
  k.board(a,.592,rear,.249,.052,.186,navy);
  k.board(a,.644,rear-.026,.154,.158,.126,red);
  k.box(a,.689,rear+.041,.14,.088,.012,glass(0x284354));
  k.board(a,.795,rear-.023,.192,.024,.156,band);
  if (!k.small) for (const i of [-1,1]) {
    k.ring(a+i*.087,.21,rear+.266,.042,.069,.037,navy,12);
    k.box(a+i*.087,.269,rear+.264,.022,.071,.032,BLUE);
  }
}
function boom(k: Bench,s: number) {
  const a = s*crane, f = rear+.117;
  for (const side of [-1,1]) k.rod([a,jib+side*.051,f],[a+s*.49,jib+side*.017,f],.016,red);
  for (let j=0; j<8; j++) {
    const h = j%2?1:-1, u = .05-j*.004;
    k.rod([a+s*.061*j,jib+h*u,f],[a+s*.061*(j+1),jib-h*(u-.004),f],.009,band);
  }
  k.board(a-s*.108,jib-.065,f,.132,.13,.08,boot);
  k.disc(a,jib,f,.071,.043,GOLD,12);
  k.bolt(a,jib,f+.024,.031);
  k.disc(a+s*.49,jib,f,.034,.046,navy,10);
  k.bolt(a+s*.49,jib,f+.022,.016,GOLD);
}
function ferry(k: Bench) {
  turned(k,0,0,0,red,[[-.061,.083,.183],[.033,.113,.24],[.051,.124,.253]]);
  turned(k,0,0,0,navy,[[.05,.124,.253],[.093,.134,.264],[.107,.131,.262]]);
  turned(k,0,0,0,band,[[.103,.136,.266],[.125,.136,.266]]);
  k.board(0,.124,-.047,.211,.079,.236,band);
  k.board(0,.178,-.047,.213,.063,.238,glass(0x20404a));
  k.board(0,.232,-.047,.23,.022,.257,red);
  for (let i=-2; i<=2; i++) k.box(i*.052,.17,.073,.01,.062,.01,band);
  for (const s of [-1,1]) {
    k.cylinder(s*.066,.245,-.08,.031,.091,coat,10);
    k.cylinder(s*.066,.325,-.08,.034,.034,navy,10);
    if (!k.small) {
      for (let i=0; i<=4; i++) k.box(s*.106,.168,.067-.056*i,.011,.072,.012,band);
      k.ring(s*.066,.147,.08,.019,.03,.013,red,12);
    }
  }
  k.rod([0,.25,0],[0,.372,0],.006,GOLD);
  k.box(.031,.332,0,.065,.035,.006,red);
}

export function stavewick(): Work {
  let piers: number, body: number, head: number, sign: number, boat: number;
  const drums: number[] = [], yards: number[] = [], booms: number[] = [], falls: number[] = [];
  const boots: number[] = [], legs: number[] = [], arms: number[] = [], drives: number[] = [];
  return {
    land:'mainland', length:5.25,
    sounds:[
      {at:0, kind:'chain', long:1.5, weight:.46, pos:[x,ankle,z]},
      {at:1.5, kind:'clunk', weight:.52, pos:[x,ankle,z]},
      {at:1.45, kind:'gear', long:1.55, weight:.63, pos:[x-foot,ankle,z]},
      {at:3, kind:'clunk', weight:.54, pos:[x,hip,z]},
      {at:3.75, kind:'click', weight:.44, pos:[x+hand,grip,z+pole]},
      {at:4.5, kind:'slam', weight:.58, pos:[x+hand,lamp,z+pole]},
      {at:5.25, kind:'ferry', weight:.68, pos:[x,.185,z]},
    ],
    build(k) {
      k.at(x,0,z,'y',0,()=>{
        boat = k.piece('ferry',()=>ferry(k));
        piers = k.piece('quays',()=>{pier(k,-1); pier(k,1);});
        body = k.piece('mackintosh',()=>mac(k));
        head = k.piece('peak',()=>face(k));
        sign = k.piece('paddle',()=>staff(k));
        for (let i=0; i<2; i++) {
          const s = i*2-1, a = s*foot;
          drums[i] = k.piece('windlass '+i,()=>{
            k.disc(a,.096,.448,.079,.048,navy,12);
            k.ring(a,.096,.481,.074,.094,.019,GOLD,k.small?12:24);
            for (let j=0;j<3;j++) k.at(a,.096,.484,'z',j*PI/3,()=>k.box(0,-.008,0,.171,.016,.014,red));
            k.bolt(a,.096,.49,.025);
            k.bolt(a+.082,.096,.499,.014,band);
          });
          yards[i] = k.piece('crane '+i,()=>derrick(k,s));
          booms[i] = k.piece('jib '+i,()=>boom(k,s));
          falls[i] = k.piece('hook '+i,()=>{
            const u = s*(crane+.49), v = rear+.117;
            k.rod([u,jib,v],[u,jib-.279,v],.006,navy);
            k.disc(u,jib-.263,v,.036,.042,coat,10);
            k.ring(u,jib-.32,v,.022,.034,.012,GOLD,10);
          });
          boots[i] = k.piece('boot '+i,()=>{
            k.rod([a,ankle,0],[s*.37,knee,0],.082,boot,undefined,k.small?8:18);
            k.rod([s*.406,knee-.065,0],[s*.38,knee-.018,0],.096,navy);
            k.rod([s*.409,knee-.07,0],[s*.401,knee-.055,0],.102,GOLD,undefined,k.small?8:16);
            k.disc(s*.37,knee,0,.081,.168,lime,14);
            k.at(a+s*.123,ankle,0,'y',s*PI/2,()=>k.gear(0,0,0,16,.014,.033,GOLD));
          });
          drives[i] = k.piece('heel '+i,()=>{
            k.at(a+s*.123,ankle,-.196,'y',s*PI/2,()=>k.gear(0,0,0,12,.014,.033,NICKEL));
          });
          legs[i] = k.piece('knee '+i,()=>{
            k.rod([s*.37,knee,0],[s*.156,hip,0],.083,navy,undefined,k.small?8:16);
            k.rod([s*.37,knee,0],[s*.322,knee+.069,0],.089,red,undefined,k.small?8:16);
            k.bolt(s*.37,knee,.085,.031,GOLD);
          });
          arms[i] = k.piece('sleeve '+i,()=>sleeve(k,s));
        }
      });
    },
    move(t,put) {
      const a = 1.18*(1-catchAt(t,1.46,3,.049)), stoop = .38*(1-catchAt(t,1.94,3.19,.061));
      const lift = 1.56*(catchAt(t,.22,1.67,.009)-1);
      put(piers).shift(0,lift,0);
      put(body).turn('x',stoop,x,hip,z).shift(0,2*link*(cos(a)-1),0).follow(put(piers));
      put(head).turn('x',.22*(1-catchAt(t,2.55,3.34,.15))+.12*ease(t,4.34,4.83),x,shoulder,z)
        .turn('y',.31*(ease(t,3.05,3.76)-ease(t,4.51,5.21))-.19*ease(t,4.53,5.36),x,shoulder,z).follow(put(body));
      const arm = -1.02*(1-catchAt(t,2.6,3.75,.052));
      for (let i=0;i<2;i++) {
        const s = i*2-1, u = x+s*foot;
        const wind = s*(1.31*catchAt(t,.35+.19*i,1.36+.25*i)-.68), b = x+s*crane;
        put(yards[i]).shift(0,.927*(catchAt(t,.11*i,.73+.12*i)-1),0);
        put(booms[i]).turn('z',wind,b,jib,z).follow(put(yards[i]));
        put(falls[i]).turn('z',-wind+.064*sin(6*t+i),b+s*.49,jib,z).follow(put(booms[i]));
        put(drums[i]).turn('z',s*lift/.079,u,.096,z).follow(put(piers));
        put(boots[i]).turn('x',a,u,ankle,z).follow(put(piers));
        put(drives[i]).turn('x',s*mesh(16,12,s*a),u,ankle,z-.196).follow(put(piers));
        put(legs[i]).turn('x',-2*a,u,knee,z).follow(put(boots[i]));
        const wave = 1.57*(1-catchAt(t,2.28,3.33,.054))-.53+(.33+.14*sin(t*tau/1.5))*ease(t,4.25,4.68);
        put(arms[i]).turn('z',i?arm:wave,x+s*.265,shoulder,z).follow(put(body));
      }
      const off = ease(t,4.43,5.93), yaw = .37-.88*off+.036*sin(t*2);
      put(boat).turn('y',yaw,x,0,z).turn('x',.022*sin(t*5),x,0,z)
        .shift(-.133+.121*sin(PI*off),.39*(catchAt(t,3.21,3.82,.032)-1)+.008*sin(t*4),-.076+.335*off);
      put(sign).turn('y',PI*catchAt(t,4.03,4.5,.044),x+hand,grip,z+pole)
        .turn('z',-arm,x+hand,grip,z+pole).follow(put(arms[1]));
    },
  };
}
