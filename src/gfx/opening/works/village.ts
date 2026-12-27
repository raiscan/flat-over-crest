/** The green is the lid of a music box. A 14-tooth pinion drives 16
 * pitches of the tower rack (.015 module). The minute shaft goes round
 * 24 times for two turns of the hour pipe. Both stop at five to ten. */
import { GREEN, works, type Point } from '../../../shared/privateer/world.ts';
import { catchAt, ease } from '../motion.ts';
import type { Work } from '../work.ts';
import { BLUE, GOLD, NICKEL, OAK, enamel, felt, glass, glow, radius, steel, tau, type Bench } from './bench.ts';

const { cos,sin,PI } = Math;
const red = enamel(0xba3922), cream = 0xffdfa2, ivory = enamel(0xfff4d1), slate = steel(0x405562);
const green = enamel(0x18625c), window = glass(0x24414b), ink = steel(0x162838);
const floor = .219, [x,v] = GREEN.club, z = v+.134, dial = 1.004, pane = z+.224;
const rack = x+.368, axle = .415, pitch = PI*.015, travel = 16*pitch, wheel = rack-radius(14,.015);

function lawn(k: Bench) {
  const n = k.small?24:64;
  if (!k.small) k.cylinder(0,.172,0,1.762,.029,OAK,n);
  k.cylinder(0,.199,0,1.74,.009,GOLD,n);
  k.cylinder(0,.205,0,1.701,.008,felt(0x7a9b4b),n);
  for (let j=0; j<32; j+=k.small?2:1) k.at(0,0,0,'y',j*tau/32,()=>{
    k.box(0,.205,1.759,.113,.009,.087,GOLD);
    if (!(j%4) && !k.small) {
      k.box(0,.213,1.543,.044,.003,.23,felt(0x697f42));
      k.cylinder(0,.213,1.656,.024,.006,BLUE,6);
    }
  });
}
function house(k: Bench,w: number,paint: number,roof: number) {
  const h = w*.482, d = w*.524;
  k.box(0,0,0,w,h,d,paint);
  k.box(0,h,0,w*1.113,w*.274,d*1.26,roof,0,.025);
  k.box(-w*.298,h+w*.12,-.016,w*.124,h*.49,w*.105,red);
  if (!k.small) k.box(-w*.298,h+w*.325,-.016,w*.139,.018,w*.128,ivory);
  k.box(0,h-.019,0,w*1.08,.024,d*1.18,ivory);
  for (const s of [-1,0,1]) {
    const u = s*w*.31;
    k.box(u,s?h*.269:0,d*.5,w*.19,h*(s?.503:.79),.026,ivory);
    k.box(u,s?h*.32:0,d*.5+.016,w*.144,h*(s?.39:.72),.017,s?window:red);
    if (!k.small && s) k.box(u,h*.32,d*.5+.026,.009,h*.39,.009,ivory);
  }
}
function clock(k: Bench) {
  k.board(x,.207,z,.401,.982,.358,cream,k.small?0:.016);
  for (const h of [.29,.733,.766,1.204]) k.board(x,h,z,.443,.032,.417,h>.75?green:red,k.small?0:.008);
  for (const s of [-1,1]) {
    k.board(x+s*.17,.286,z+.181,.044,.447,.037,ivory);
    k.box(x+s*.12,.803,z+.179,.028,.407,.014,0xd89a54);
  }
  k.board(x,.24,z+.186,.169,.286,.041,OAK);
  k.disc(x,.531,z+.19,.087,.039,OAK,12);
  k.bolt(x+.047,.382,z+.212,.016,GOLD);
  k.box(x,.243,z+.211,.009,.33,.009,ink);
  k.box(x,.465,z+.215,.16,.019,.011,GOLD);
  for (const s of [-1,1]) k.box(x+s*.061,.52,z+.211,.038,.054,.009,window);
  k.disc(x,dial,pane-.03,.222,.064,green);
  k.disc(x,dial,pane,.197,.024,glow(0xffe3a0));
  k.ring(x,dial,pane+.012,.186,.214,.026,GOLD,k.small?16:36);
  for (let j=0;j<60;j++) {
    const hour = j%5===0;
    if (hour || !k.small) k.at(x,dial,pane+.014,'z',j*tau/60,()=>
      k.box(0,hour?.136:.164,0,hour?.018:.005,hour?.041:.012,.007,ink));
  }
  if (!k.small) for (const s of [-1,1]) k.at(x+s*.205,dial,z,'y',s*PI/2,()=>{
    k.disc(0,0,0,.165,.016,green,12);
    k.disc(0,0,.012,.132,.014,slate,12);
    k.bolt(0,0,.021,.057,GOLD);
  });
  // The flared copper roof is octagonal, with a brass weathercock.
  k.cylinder(x,1.235,z,.304,.042,green,8,.26);
  k.cylinder(x,1.277,z,.261,.237,green,8,.056);
  k.cylinder(x,1.514,z,.059,.029,GOLD,8,.024);
  k.cylinder(x,1.54,z,.011,.125,GOLD,8);
  k.puff(x,1.656,z,.022,.022,GOLD);
  k.rack(rack,axle-3*pitch,pane+.011,20,.015,.042,GOLD);
  k.board(x+.283,1.133,pane-.014,.239,.066,.081,green);
  k.bolt(rack+.028,1.165,pane+.037,.019);
}
function hand(k: Bench,h: number,a: number,f: number) {
  k.at(x,dial,pane+f,'z',a,()=>{
    k.box(0,-.037,0,.018,h+.037,.01,ink);
    k.disc(0,h-.024,0,.021,.011,ink,10);
    k.bolt(0,0,.009,.021,GOLD);
  });
}
function club(k: Bench) {
  k.board(x,.16,v,.977,.091,.57,OAK,.019);
  k.at(x,.239,v-.116,'y',0,()=>house(k,.903,0xe8a35e,red));
  k.board(x,.217,z+.128,.948,.058,.264,0xc27845);
  k.board(x,.218,z+.284,.291,.027,.076,ivory);
  k.board(x+.316,.308,pane-.087,.227,.207,.084,green);
  k.disc(wheel,axle,pane-.046,.036,.119,BLUE,10);
  k.board(rack+.058,.295,pane,.032,.398,.113,BLUE);
  for (const y of [.349,.647]) k.bolt(rack+.057,y,pane+.06,.016,GOLD);
}

function fete(k: Bench) {
  const line = (t: number) => .527-.079*sin(PI*t);
  for (const s of [-1,1]) k.cylinder(-.07+s*.31,.21,.666,.011,.344,BLUE,6);
  for (let i=0;i<9;i++) {
    const u = -.38+.62*i/9, a = line(i/9), b = line((i+1)/9);
    k.rod([u,a,.666],[u+.069,b,.666],.004,ivory,undefined,3);
    const c = [red,ivory,green,GOLD][i%4];
    k.face(k.vertex(u+.009,a,.666,c),k.vertex(u+.063,b,.666,c),k.vertex(u+.045,(a+b)/2-.094,.666,c));
  }
  if (!k.small) for (const [u,w] of [[-1.969,-.363],[.416,-.246],[1.38,.95],[1.737,.91],[1.842,-.37],[-.828,.369]]) {
    k.cylinder(u,.166,w,.034,.258,OAK,6);
    k.puff(u,.458,w,.145,.201,felt(0x488040));
    k.puff(u+.071,.398,w+.045,.112,.119,felt(0x80a644));
  }
}

export function greenWorks(): Work {
  let bunting: number, lid: number, hall: number, shaft: number, tower: number, hours: number, minutes: number, vane: number;
  const row: number[] = [], sites: Point[] = [GREEN.bank,GREEN.cups,[-.788,-.511],[.488,-.62], [1.829,-.776]];
  // The works at the north of the green fold up about their front doorsteps.
  for (let j=0;j<3;j++) sites.push(works('village',j));
  return {
    land:'village',length:4.5,
    sounds:[
      {at:0,kind:'roll',long:.75,weight:.35,pos:[0,.2,0]},
      {at:2.17,kind:'ratchet',long:1.57,weight:.52,pos:[wheel,axle,pane]},
      {at:2.25,kind:'clock',long:1.5,weight:.47,pos:[x,dial,pane]},
      {at:3.75,kind:'clunk',weight:.37,pos:[x,dial,pane]},
      {at:3.75,kind:'bell',weight:.56,pos:[x,1.54,z]},
    ],
    build(k) {
      bunting = k.piece('fete',()=>fete(k));
      lid = k.piece('green',()=>lawn(k));
      hall = k.piece('hall',()=>club(k));
      shaft = k.piece('pinion of the clock',()=>k.gear(wheel,axle,pane+.011,14,.015,.045,NICKEL));
      tower = k.piece('clock',()=>clock(k));
      hours = k.piece('hour',()=>hand(k,.096,tau*25/144,.029));
      minutes = k.piece('minute',()=>hand(k,.153,PI/6,.043));
      vane = k.piece('weathercock',()=>{
        k.box(x,1.571,z,.206,.032,.024,GOLD);
        k.box(x-.012,1.603,z,.096,.036,.023,GOLD);
        for (const s of [-1,1]) k.disc(x+s*.061,1.568,z,.026,.026,ink,8);
      });
      sites.forEach(([u,w],i)=>{
        row[i] = k.piece('street '+i,()=>k.at(u,floor,w,'y',0,()=>{
          if (i<5) house(k,i<2?.595:.334,i===1?0xffca64:cream,i===0?slate:red);
          else {
            const paint = [red,green,slate][i-5];
            k.box(0,0,.084,.61,.203,.152,paint);
            for (const s of [-1,1]) {
              k.box(s*.151,.196,.084,.299,.1,.178,slate,0,.032);
              k.box(s*.15,.058,.164,.251,.109,.012,window);
              k.box(s*.15,.054,.172,.014,.12,.009,ivory);
            }
            k.box(-.227,.19,.082,.057,.24,.049,red);
            k.box(-.227,.372,.082,.058,.031,.051,ivory);
          }
          if (i===1 && !k.small) {
            for (let j=-4;j<=4;j++) k.at(j*.061,.244,.16,'x',.39,()=>{
              k.box(0,0,.048,.061,.016,.115,j%2?red:ivory);
              k.box(0,-.044,.099,.061,.051,.01,j%2?red:ivory);
            });
            k.cylinder(0,.446,0,.058,.026,GOLD,10);
            k.cylinder(0,.468,0,.026,.064,GOLD,10);
            k.cylinder(0,.53,0,.049,.104,GOLD,12,.093);
            for (const s of [-1,1]) k.ring(s*.085,.589,0,.03,.043,.013,GOLD,10);
          }
          if (!k.small) k.hinge(0,0,0,i<2?.55:.287);
        }));
      });
    },
    move(t,put) {
      put(bunting).shift(0,.581*(catchAt(t,6.66,7.44,.037)-1),0);
      put(lid).turn('y',PI*.5*(catchAt(t,0,.75,.013)-1)).shift(0,.061*(ease(t,0,.18)-1),0);
      const h = travel*(catchAt(t,2.176,3.75,.013)-1);
      put(hall).shift(0,.97*(catchAt(t,1.52,2.39,.01)-1),0);
      put(tower).shift(0,h,0).light(.005+.075*ease(t,3.19,3.49)).follow(put(hall));
      put(shaft).turn('z',h/radius(14,.015),wheel,axle,pane).follow(put(hall));
      const clock = tau*2*(1-ease(t,2.32,3.72))+.003*(ease(t,3.72,3.75)-ease(t,3.669,3.72));
      put(hours).turn('z',clock,x,dial,pane).follow(put(tower));
      put(minutes).turn('z',12*clock,x,dial,pane).follow(put(tower));
      put(vane).turn('y',-PI+2.4*catchAt(t,3,4.42,.17)+.26*sin(2.8*t),x,1.58,z).follow(put(tower));
      for (let i=0;i<row.length;i++) {
        const stop = i<2?3.54+i*.48:1.87+i*.235;
        put(row[i]).turn('x',-1.42*(1-catchAt(t,stop-.59,stop,.033)),sites[i][0],floor,sites[i][1])
          .shift(0,.46*(catchAt(t,stop-.94,stop-.31,.012)-1),0);
      }
    },
  };
}
