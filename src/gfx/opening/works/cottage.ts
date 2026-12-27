/** The post office. A fixed nut lifts the gables on a screw with .09 lead.
 * Two 24-tooth wheels (.0125 module, .30 between centres) fold the walls together in a quarter turn. */
import { catchAt, ease } from '../motion.ts';
import { PAPER } from '../score.ts';
import type { Work } from '../work.ts';
import { BLUE, GOLD, NICKEL, OAK, enamel, felt, glass, glow, steel, tau, type Bench } from './bench.ts';

const [x,z] = PAPER, y = .258, h = .294, rise = .53, lead = .09, roof = y+h+.156;
const cream = 0xffd794, sill = enamel(0xfff5d8), dark = 0x362c22, slate = steel(0x415364), red = enamel(0xb12214);
const { PI } = Math;

function window(k: Bench, a: number, b: number, w: number, small: boolean) {
  k.board(a,b,0,w,.155,.031,sill,.005);
  k.box(a,b+.012,.017,w-.021,.13,.009,glass(0x213d45));
  if (!small) {
    k.box(a,b+.018,.023,w-.03,.115,.006,glow(0xffb450));
    k.box(a,b+.009,.028,.008,.135,.01,sill);
    for (const v of [.054,.101]) k.box(a,b+v,.028,w-.018,.006,.01,sill);
  }
  k.board(a,b-.014,.018,w+.024,.021,.046,sill,.004);
  k.board(a,b+.151,.013,w+.024,.016,.039,0xb25438,.003);
}
function wall(k: Bench, front: boolean, small: boolean) {
  k.board(0,0,0,.615,h,.028,cream);
  k.board(0,.002,.014,.621,.03,.018,0xae6443,.005);
  for (const s of [-1,1]) {
    window(k, s*.184, .076, .119, small);
    if (!small) {
      for (let j = 0; j < 7; j++) k.box(s*(.29-.004*(j%2)), .038+.036*j, .015, .031+.008*(j%2),.031,.013,0xefbd80);
      k.rod([s*.303,.004,.026], [s*.303,h-.005,.026], .009,BLUE);
    }
  }
  if (front) {
    k.board(0,0,.015,.141,.23,.032,sill,.004);
    k.board(0,.006,.034,.117,.213,.014,dark,.004);
    k.board(0,.009,.043,.108,.201,.012,red,.004);
    for (const a of [-.024,.024]) {
      k.board(a,.021,.051,.036,.054,.006,0x8b231f,.002);
      k.box(a,.129,.051,.035,.066,.006,glass(0x243c4a));
    }
    k.board(0,.098,.053,.065,.014,.009,GOLD,.003); k.box(0,.103,.058,.054,.005,.003,dark);
    k.bolt(.038,.08,.058,.008,GOLD);
    k.board(0,.226,.033,.166,.021,.073,slate);
    k.board(0,0,.054,.142,.015,.054,0xb49072);
  } else window(k, 0, .076, .11, small);
}
function gables(k: Bench, small: boolean) {
  const angle = Math.atan2(.156,.159), span = .282;
  for (const s of [-1,1]) {
    k.board(x+s*.283,y,z,.033,h,.272,cream);
    k.box(x+s*.283,y+h-.002,z,.034,.158,.318,cream,0,.015);
    k.at(x+s*.302,y+h+.049,z,'y',s*PI/2, () => {
      k.disc(0,0,0,.035,.008,glass(0x193237),16);
      k.ring(0,0,.004,.026,.036,.01,sill,16);
      k.box(0,-.027,.01,.005,.054,.007,sill);
    });
    k.at(x,roof,z,'x',s*angle, () => {
      k.board(0,-.016,s*span/2,.689,.03,span,slate,.005);
      if (!small) for (let j=0; j<6; j++) {
        for (let i=0; i<10; i++) {
          const edge = j%2 ? .033 : 0, w = (i === 0 ? .067+edge : i === 9 ? .067-edge : .067);
          const a = (i-4.5)*.068 + (i === 0 || i === 9 ? edge/2 : edge);
          k.box(a,.014,s*(.023+.046*j),w,.005,.045,[0x405260,0x536270,0x485663][(i*7+j*4)%3]);
        }
        k.box(0,.018,s*(.045+.046*j),.68,.004,.004,slate);
      }
      for (const a of [-.342,.342]) k.board(a,-.025,s*span/2,.019,.043,span,sill,.004);
    });
    k.rod([x-.35,y+h-.034,z+s*.196],[x+.35,y+h-.034,z+s*.196],.012,BLUE);
  }
  k.rod([x-.355,roof+.009,z],[x+.355,roof+.009,z],.022,0xa94b2e);
  k.board(x-.214,roof-.118,z-.046,.085,.195,.079,0xaa4529);
  for (let i=0; i<5; i++) k.box(x-.214,roof-.014+i*.019,z-.046,.087,.003,.081,0xe29466);
  k.board(x-.214,roof+.073,z-.046,.102,.024,.098,0xefe2c7,.005);
  for (const a of [-.021,.021]) {
    k.cylinder(x-.214+a,roof+.095,z-.046,.017,.047,0xce5732,10,.014);
    k.cylinder(x-.214+a,roof+.137,z-.046,.019,.011,0xb54425,10);
    k.cylinder(x-.214+a,roof+.148,z-.046,.013,.001,dark,10);
  }
  k.board(x,y+h-.036,z,.56,.036,.088,OAK);
  k.cylinder(x,y+h-.059,z,.063,.024,BLUE,12);
}
export function cottage(): Work {
  let front: number, back: number, top: number, spindle: number, shoe: number;
  const wallAt = (k: Bench, sign: number, small: boolean) => k.piece(sign > 0 ? 'post' : 'back wall', () => {
    k.at(x,y,z+sign*.15,'y',sign > 0 ? 0 : PI, () => wall(k, sign>0, small));
    k.at(x+.334,y,z+sign*.15,'y',PI/2, () => k.gear(0,0,0,24,.0125,.034, sign>0 ? GOLD : NICKEL, sign>0 ? 0 : PI/24));
    k.rod([x-.322,y,z+sign*.15],[x+.359,y,z+sign*.15],.012,BLUE);
  });
  return {
    land: 'village', length: 2.25,
    sounds: [
      { at:.32, kind:'lift', long:1.18, weight:.39, pos:[x,y,z] },
      { at:1.5, kind:'clunk', weight:.29, pos:[x,roof,z], piece:'slates' },
      { at:1.53, kind:'gear', long:.69, weight:.31, pos:[x+.33,y,z] },
      { at:2.25, kind:'door', weight:.47, pos:[x,y+.13,z+.16], piece:'post' },
    ],
    build(k, small) {
      shoe = k.piece('foundations', () => {
        k.board(x+.022,.138,z,.766,.074,.445,OAK,.016);
        k.board(x+.022,.21,z,.741,.013,.421,GOLD,.005);
        k.board(x,.221,z,.627,.02,.348,felt(0x204936));
        k.board(x,.239,z,.568,.003,.254,dark);
        k.cylinder(x,.224,z,.069,.039,GOLD,8);
        for (const s of [-1,1]) {
          k.hinge(x,y,z+s*.15,.618,.013);
          k.board(x-.311,.225,z+s*.15,.029,.062,.052,BLUE,.005);
          for (const a of [-.325,.368]) k.cylinder(x+a,.221,z+s*.189,.01,.006,BLUE,6);
        }
      });
      front = wallAt(k,1,small); back = wallAt(k,-1,small);
      spindle = k.piece('jack', () => k.screw(x,y+h-.69,z,.041,.638,lead));
      top = k.piece('slates', () => gables(k,small));
    },
    move(t,put) {
      const down = .24*(catchAt(t,0,.43)-1), lift = rise*(catchAt(t,.31,1.5,.012)-1), a = PI/2*(1-catchAt(t,1.44,2.25,.009));
      put(shoe).shift(0,down,0);
      put(spindle).turn('y', -tau*lift/lead, x,y,z).shift(0,lift,0).follow(put(shoe));
      put(top).shift(0,lift,0).follow(put(shoe));
      put(front).turn('x',a,x,y,z+.15).light(.006+.059*ease(t,2.16,2.25)).follow(put(shoe));
      put(back).turn('x',-a,x,y,z-.15).light(.065).follow(put(shoe));
    },
  };
}
