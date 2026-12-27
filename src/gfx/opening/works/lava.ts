/** Eldvik. A .15 lead screw lifts the boiler 6 turns. Twelve hinged
 * basalt leaves close round it. The handle bows out of the way of the lid. */
import type { Vec3 } from '../../../contracts.ts';
import { catchAt, ease, ramp } from '../motion.ts';
import type { Work } from '../work.ts';
import { BLUE, GOLD, NICKEL, OAK, brass, enamel, glow, steel, tau, wood, type Bench } from './bench.ts';

const { sin, cos, PI, max, min } = Math;
const x = -7.24, z = -4.96, foot = .99, top = 2.026, radius = .926, leaves = 12, lead = .15;
const iron = steel(0x2f353e), copper = brass(0xd4713c), milk = enamel(0xfff3d4), red = enamel(0xb52418);
const black = wood(0x361e19), fire = glow(0xff5913), hot = glow(0xffcb45);
const axle = 1.666, hinge = z-.432, tray = z+1.031;
const twist = (i: number) => i*tau/leaves;
const cobalt = enamel(0x19506e);

function stove(k: Bench) {
  const n = k.small?24:60;
  k.cylinder(x,.34,z,.63,.456,iron,24,.836);
  k.cylinder(x,.79,z,.956,.125,black,n,.995);
  k.cylinder(x,.912,z,1,.048,copper,n);
  k.cylinder(x,.96,z,.957,.044,iron,n);
  k.cylinder(x,1,z,.298,.238,GOLD,8,.17);
  for (let i=0; i<leaves; i++) k.at(x,foot,z,'y',twist(i),()=>{
    k.hinge(0,0,radius,.246,.03,GOLD);
    if (!k.small) k.box(0,-.146,.974,.248,.052,.041,fire);
  });
}
function plate(k: Bench, i: number) {
  // Broken edges of a casting, each with a paler fresh face and a vein of fire.
  const n = k.small ? 2 : 5, rows = k.small ? 4 : 7;
  let prev = 0;
  for (let j=0; j<=rows; j++) {
    const t = j/rows, h = (top-foot)*t;
    const r = radius-.496*t+.075*sin(t*PI);
    for (let a=0; a<=n; a++) {
      const angle = (2*a/n-1)*.259, lip = .04*sin(33*i+a*5+j*13)*sin(PI*t);
      const d = r + (a && a<n ? lip : -.009);
      const v = k.vertex(d*sin(angle),h,d*cos(angle),[0x34343c,0x363942,0x46434a,0x272834][i%4],undefined,1+lip*5);
      if (a && j) k.face(v-(a===1?2:1),v,v-n-2,v-n-(a===1?4:3));
      if (!a) {
        const p = k.vertex(r*sin(angle)-.011,h,r*cos(angle)+.002,fire);
        if (j) k.face(prev,prev+1,p,v);
        prev = v;
      }
    }
  }
  if (!k.small) for (const j of [1,rows-1]) {
    const t = j/rows, r = radius-.496*t+.075*sin(t*PI);
    for (const s of [-1,1]) k.disc(.163*s*r,(top-foot)*t,.991*r,.022,.066,copper,8);
  }
}
const dial = 1.494;
function gauge(k: Bench) {
  const n = k.small?20:48;
  k.disc(x,dial,z+.732,.221,.231,iron,n);
  k.disc(x,dial,z+.846,.209,.024,milk,n);
  k.ring(x,dial,z+.856,.19,.217,.036,GOLD,n);
  for (let i=-8; i<=8; i++) k.at(x,dial,z+.862,'z',i*.245,()=>{
    k.box(0,i%2?.151:.127,0,i< -3?.03:.013,i%2?.032:.056,.008,i< -3?red:iron);
  });
  k.bolt(x,dial,z+.896,.033,iron);
}
function bail(k: Bench) {
  const n = k.small?12:24;
  for (let i=0; i<n; i++) {
    const a = PI*i/n, b = PI*(i+1)/n, grip = i>=n/3 && i<2*n/3;
    k.rod([x+.692*cos(a),axle+.985*sin(a),z],[x+.692*cos(b),axle+.985*sin(b),z],
      grip?.089:.045,grip?black:copper,undefined,k.small?7:12);
    if (grip && !k.small) k.at(x+.692*cos(a),axle+.985*sin(a),z,'z',a,()=>{
      k.cylinder(0,-.007,0,.094,.014,i===n/3?GOLD:OAK,12);
    });
  }
  for (const s of [-1,1]) k.at(x+.647*s,axle,z,'y',s*PI/2,()=>{
    k.disc(0,0,0,.108,.148,iron,16);
    k.bolt(0,0,.084,.071,GOLD);
  });
}
const path: Vec3[] = [[.559,1.388,.033],[.831,1.464,.033],[1.001,1.711,.033],[1.214,1.91,.033],[1.339,2.014,.033]];
function spout(k: Bench) {
  const n = k.small?10:22;
  for (let i=0; i<path.length; i++) {
    const [a,b,c] = path[i], prev = path[max(0,i-1)], next = path[min(path.length-1,i+1)];
    const turn = Math.atan2(next[1]-prev[1],next[0]-prev[0]), r = [.232,.183,.124,.098,.133][i];
    for (let j=0; j<n; j++) {
      const h = tau*j/n, v = k.vertex(x+a-r*sin(turn)*cos(h),b+r*cos(turn)*cos(h),z+c+r*sin(h),copper);
      const w = j===n-1?v+1-n:v+1;
      if (i) k.face(v,w,w-n,v-n);
    }
  }
  k.at(x+1.339,2.014,z+.033,'z',-.877,()=>{
    k.cylinder(0,-.035,0,.146,.042,GOLD,n);
    k.cylinder(0,.007,0,.116,.007,iron,n);
  });
}
function cup(k: Bench, a: number, j: number) {
  const n = k.small?10:20;
  k.at(a,1.03,tray,'y',j*.41-.62,()=>{
    k.cylinder(0,0,0,.101,.04,milk,n,.115);
    k.cylinder(0,.038,0,.115,.112,milk,n,.147);
    k.cylinder(0,.122,0,.144,.022,j%2?red:cobalt,n,.15);
    k.cylinder(0,.148,0,.15,.009,GOLD,n);
    k.cylinder(0,.157,0,.132,.002,0x763511,n);
    k.ring(.14,.083,0,.041,.06,.03,milk,k.small?8:16);
    if (!k.small) k.disc(0,.081,.13,.028,.014,j%2?red:cobalt,12);
  });
}
function streamer(k: Bench, i: number) {
  const h = 1.02+.34*sin(i*7.8), n = k.small?6:12;
  for (let j=0; j<=n; j++) {
    const u = j/n, a = .073*sin(13*u+5*i), b = h*(1.48*u-.57*u*u), d = .087+.76*u*u;
    const w = (.04+.064*sin(PI*u))*(1-.98*u**4);
    const v = k.vertex(a-w,b,d+.055*sin(23*u),i%3?glow(0xff1d06):fire);
    k.vertex(a,b,d+.048,i%3?fire:hot);
    k.vertex(a+w,b,d-.054*cos(21*u),i%2?red:fire);
    if (j) { k.face(v-3,v-2,v+1,v); k.face(v-2,v-1,v+2,v+1); }
  }
}
export function lava(): Work {
  const plates: number[] = [], axes: Vec3[] = [], cups: number[] = [], flames: number[] = [], sparks: number[] = [];
  let hearth: number, jack: number, body: number, handle: number, pipe: number, cap: number, lid: number, shelf: number, hand: number;
  return {
    land:'lava', length:5.25,
    sounds:[
      {at:.14,kind:'lift',weight:.73,long:1.36,pos:[x,foot,z]},
      {at:.54,kind:'chain',weight:.49,long:.96,pos:[x,foot,z+.81]},
      {at:1.5,kind:'clunk',weight:.89,pos:[x,top,z]},
      {at:1.5,kind:'kettle',weight:1,long:3,pos:[x+1.34,2.014,z]},
      {at:2.25,kind:'click',weight:.55,pos:[x,axle+.985,z]},
      {at:3.75,kind:'ratchet',weight:.57,long:.75,pos:[x,top,z]},
      {at:4.5,kind:'slam',weight:.91,pos:[x,top,z]},
      {at:4.5,kind:'cups',weight:.86,pos:[x,1.17,tray]},
    ],
    build(k,small) {
      hearth = k.piece('hotplate',()=>stove(k));
      jack = k.piece('boiler screw',()=>k.screw(x,.77,z,.152,1.23,lead,GOLD));
      body = k.piece('boiler',()=>{
        k.cylinder(x,top-.192,z,.27,.149,iron,20,.426);
        k.cylinder(x,top-.049,z,.446,.047,copper,36);
        k.cylinder(x,top-.003,z,.463,.021,GOLD,36);
        k.cylinder(x,top+.017,z,.404,.005,hot,32);
      });
      for (let i=0; i<leaves; i++) {
        const a = twist(i);
        plates[i] = k.piece('basalt '+i,()=>k.at(x,foot,z,'y',a,()=>plate(k,i)));
        axes[i] = [cos(a),0,-sin(a)];
      }
      hand = k.piece('pressure',()=>{
        k.board(x,dial-.057,z+.879,.025,.219,.016,red);
        k.disc(x,dial-.053,z+.879,.025,.023,GOLD,12);
      });
      handle = k.piece('bail',()=>bail(k));
      pipe = k.piece('spout',()=>spout(k));
      cap = k.piece('whistle',()=>k.at(x+1.339,2.014,z+.033,'z',-.877,()=>{
        k.rod([-.131,-.017,0],[-.131,.043,0],.021,iron);
        k.cylinder(0,.015,0,.141,.064,red,20,.134);
        k.cylinder(0,.079,0,.134,.062,red,20,.068);
        k.cylinder(0,.139,0,.075,.017,GOLD,16);
        k.cylinder(0,.156,0,.042,.007,iron,16);
      }));
      lid = k.piece('kettle lid',()=>{
        k.hinge(x,top,hinge,.224,.042,iron);
        k.cylinder(x,top+.023,z,.475,.049,copper,small?18:48);
        k.cylinder(x,top+.07,z,.459,.095,red,small?18:48,.284);
        k.cylinder(x,top+.159,z,.294,.032,red,24,.157);
        k.cylinder(x,top+.184,z,.157,.044,GOLD,18,.079);
        k.cylinder(x,top+.228,z,.08,.094,black,16,.15);
        k.cylinder(x,top+.32,z,.151,.022,black,16,.127);
      });
      shelf = k.piece('tea tray',()=>{
        gauge(k);
        k.board(x,.917,tray-.097,1.886,.079,.626,OAK,.025);
        k.board(x,.993,tray-.097,1.91,.023,.639,GOLD);
        for (let i=-2; i<=2; i++) k.cylinder(x+i*.377,1.016,tray,.182,.016,milk,small?12:24);
      });
      for (let i=0; i<5; i++) if (i!==2) cups[i] = k.piece('tea '+i,()=>cup(k,x+(i-2)*.377,i));
      for (let i=0; i<(small?7:14); i++) flames[i] = k.piece('foil '+i,()=>
        k.at(x,top,z,'y',i*2.4,()=>streamer(k,i)));
      for (let i=0; i<(small?8:18); i++) sparks[i] = k.piece('sparks '+i,()=>{
        for (let j=0; j<5; j++) k.box(x+.09*sin(i+j),top+.083*j,z+.081*cos(j*4),.025,.04+.016*sin(i*3),.018,j%2?hot:fire,i+j);
      });
    },
    move(t,put) {
      const rise = .9*(catchAt(t,.32,1.5,.009)-1), heat = ease(t,1.2,4.5), burst = ease(t,4.39,4.56);
      const stand = put(hearth).shift(0,1.13*(catchAt(t,0,.64,.015)-1),0).light(.07+.5*heat);
      put(jack).turn('y',-tau*rise/lead,x,0,z).shift(0,rise,0).follow(stand);
      const pot = put(body).light(.08+.92*heat).shift(0,rise,0).follow(stand);
      for (let i=0; i<leaves; i++) {
        const a = twist(i), j = (i*5)%leaves;
        put(plates[i]).turn(axes[i],1.91*(1-catchAt(t,.33+j*.036,1.17+j*.03,.003)),
          x+radius*sin(a),foot,z+radius*cos(a)).light(.012+heat*(.43+.16*sin(18*t+i))).follow(stand);
      }
      put(handle).turn('x',-1.91*(1-catchAt(t,1.27,2.25,.03))-1.65*ease(t,4.06,4.43),x,axle,z).follow(pot);
      put(pipe).turn('z',-.99*(1-catchAt(t,.74,1.5)),x+.559,1.388,z).follow(pot);
      put(cap).turn('z',.043*heat*sin(48*t)+1.98*catchAt(t,4.38,4.68),x+1.25,2.1,z).follow(put(pipe));
      put(lid).turn('x',-.072*heat*(1+sin(35*t))*(1-burst)-2.09*catchAt(t,4.39,4.72,.09),x,top,hinge).follow(pot);
      put(shelf).shift(0,.97*(catchAt(t,1.45,2.25,.013)-1),0).follow(stand);
      put(hand).turn('z',1.88-3.87*heat+.079*heat*sin(t*60)+3.87*catchAt(t,4.5,4.96,.08),x,dial,z).follow(put(shelf));
      for (let i=0; i<5; i++) if (i!==2) {
        const u = max(0,t-4.5-i*.011), rattle = max(0,1-u/.78)**2;
        put(cups[i]).turn('z',.3*sin(u*47)*rattle,x+(i-2)*.377,1.03,tray)
          .shift(0,.128*Math.abs(sin(u*23))*rattle,0).follow(put(shelf));
      }
      for (let i=0; i<flames.length; i++) {
        const u = t-.009*i, pull = catchAt(u,4.41,4.74,.23);
        put(flames[i]).scale(.001+pull*(1-.57*ease(u,4.87,5.85)+.117*sin(u*17+i)),x,top,z)
          .turn('y',.21*sin(13*t+i),x,top,z).light(.09+.075*sin(17*t+i)).follow(pot);
      }
      for (let i=0; i<sparks.length; i++) {
        const u = ramp(t,4.5+i*.012,5.36+i*.024), a = i*2.4, r = u*(1.48+.46*sin(i*7));
        put(sparks[i]).turn('z',8*u,x,top,z).scale(.001+sin(PI*u)**.4,x,top,z)
          .shift(r*sin(a),u*(6.1+1.8*sin(i*4)-8*u),r*cos(a)).light(1).follow(pot);
      }
    },
  };
}
