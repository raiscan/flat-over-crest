import { catchAt, ease } from '../motion.ts';
import { BEAT, LAMP } from '../score.ts';
import type { Work } from '../work.ts';
import { BLUE, GOLD, NICKEL, brass, enamel, steel, tau, type Bench } from './bench.ts';
import { letter, width } from './letter.ts';

export type Title = 'throttles' | 'cones';
const [u,v,w] = LAMP, z = w + .88, ink = enamel(0x103032);
const { PI } = Math;

// A rubber O, with a rolled brass rim. A little overrun after the rest of the badge has stopped.
function tyre(k: Bench, r: number) {
  k.ring(0,0,0,.65*r,r,.093,0x231f1c);
  k.ring(0,0,.039,.55*r,.73*r,.048,GOLD);
  k.ring(0,0,.052,.86*r,.93*r,.013,brass(0xffd785));
  for (let i=0; i<32; i++) k.at(0,0,0,'z',tau*i/32, () => {
    k.box(0,r*.947,0,r*.124,.075*r,.096,0x3b3431,.13);
    if (!(i%4)) k.bolt(0,.639*r,.063,r*.042,NICKEL);
  });
}
function cone(k: Bench, r: number) {
  k.ring(0,0,0,r*.73,r,.067,GOLD);
  k.cylinder(0,-r*1.08,.05,.004,r*1.14,enamel(0xe59834),14,.45*r);
  for (let i=0; i<4; i++) k.cylinder(0,(-.08+.19*i)*r,.05,(.56-.09*i)*r,.23*r,
    enamel(0xffefbd),20,(.48-.11*i)*r);
  k.cylinder(0,.65*r,.05,r*.21,.3*r,enamel(0xffefbd),14,.002);
  k.rod([r*.22,r*.4,.05],[r*.49,r*1.13,.05],r*.068,0x512410);
}

// Two turned bearings hold the spindle. The motto hangs from its own strip.
function plate(k: Bench, half: number) {
  k.board(0,-.158,-.06,2*half,.56,.094,ink,.033);
  for (const sign of [-1,1]) {
    const edge = sign*half;
    k.at(edge,.121,-.062,'z',-sign*PI/2, () => {
      k.cylinder(0,0,0,.081,.25,NICKEL,12);
      k.cylinder(0,.046,0,.143,.13,GOLD,12);
      k.cylinder(0,.083,0,.147,.042,BLUE,12);
      k.cylinder(0,.21,0,.111,.066,GOLD,8);
    });
    for (const y of [-.064,.296]) k.bolt(edge-sign*.047,y,.001,.027,GOLD);
    k.board(0,sign*.278+.115,-.003,2*half+.02,.017,.029,GOLD,.004);
  }
  k.hinge(0,-.18,-.021,1.46,.027,BLUE);
}
function motto(k: Bench) {
  const song = 'A SONG OF ICE AND TYRE', step = .00138;
  let x = -([...song].reduce((s,c) => s+width(c)+21,0)-21)*step/2;
  k.board(0,-.51,0,3.04,.293,.075,steel(0x313f48),.024);
  k.board(0,-.485,.039,2.988,.245,.032,brass(0xffcd75),.014);
  for (const s of [-1,1]) k.bolt(s*1.409,-.362,.061,.031,BLUE);
  for (const c of song) {
    if (c !== ' ') letter(k,c,x,-.431,.056,step,true);
    x += (width(c)+21)*step;
  }
}

/** A row of sprung type on a common spindle. The last S sticks for one beat. */
export function badge(title: Title): Work {
  const name = title === 'cones' ? 'GAME OF CONES' : 'GAME OF THROTTLES';
  const unit = title === 'cones' ? .00465 : .00424;
  const letters: { id: number; x: number; end: number; wheel: boolean }[] = [];
  let frame: number, strip: number;
  return {
    land: 'lamp', length: 90, sounds: [],
    build(k) {
      const profile = [...name].map((ch,i) => {
        const bigO = ch === 'O' && i>6, size = i===5 || i===6 ? unit*.68 : unit;
        return { ch, bigO, size, advance: (bigO ? 105 : width(ch))*size };
      });
      const pitch = unit*16, span = profile.reduce((a,p) => a+p.advance+pitch,0)-pitch;
      let x = -span/2;
      k.at(u,v,z,'z',0, () => {
        frame = k.piece('badge', () => plate(k,span/2+.114));
        strip = k.piece('motto', () => motto(k));
        for (const { ch, bigO, size, advance } of profile) {
          if (ch !== ' ') {
            const centre = x+advance/2, wheel = bigO && title === 'throttles';
            const id = k.piece('type '+letters.length+' '+ch, () => {
              if (bigO) k.at(centre,.123,.056,'z',0, () => (wheel ? tyre : cone)(k,advance/2));
              else letter(k,ch,x,.123-50*size,.016,size);
              if (!bigO) k.disc(centre,.123,0,.026,.061,BLUE,8);
            });
            const end = ch === 'S' ? 88.5+BEAT : 88.5-.48*(.5-centre/span);
            letters.push({id,x:u+centre,end,wheel});
          }
          x += advance+pitch;
        }
      });
    },
    move(t,put) {
      const lift = catchAt(t,87.18,87.98), fold = ease(t,90.28,90.87);
      const parent = put(frame).turn('x',(lift-1+fold)*PI*.52,u,v,z)
        .shift(0,0,(lift-1-fold)*.5).scale(ease(t,87.2,87.86)-ease(t,90.32,90.8),u,v,z);
      put(strip).turn('x',PI*.94*(catchAt(t,88.03,88.5)-1),u,v-.18,z).follow(parent);
      for (let i=0; i<letters.length; i++) {
        const {id,x,end,wheel} = letters[i], on = catchAt(t,end-.41,end,.038);
        const p = put(id).turn('x',(1-on)*PI*.83,x,v+.123,z-.059);
        if (wheel) p.turn('z',(ease(t,end-.31,end+.58)-1)*tau,x,v+.123,z);
        p.follow(parent);
      }
    },
  };
}
