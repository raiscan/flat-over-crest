import type { Spectator } from './crowd.ts';
import { duty } from './fair.ts';
import { along, Grip, SEATS } from './grip.ts';
import { agree, ahead, armLength, before, carry, face, grasp, half, handSize, put, reach, relax, shared, shoulder, spot, V, way, wrist } from './hands.ts';

/** How somebody is just now. Written by pose.ts: everything between 0 and 1, but for the swings. */
export const mood = {
  /** what is in the right hand, see inHand() */ has: 0,
  own: 0, own2: 0, own3: 0, swing: 0, wave: 0, sway: 0, step: 0,
  /** how far the head is turned on the shoulders */ head: 0, level: 0, idle: 0, still: 0, walk: 0, run: 0, leap: 0, joy: 0, thrill: 0,
  film: 0, clap: 0, point: 0, one: 0, both: 0,
};
/** The left hand supports the long lens this far ahead of the right hand's grip, and this far beside it. The same point in the right hand's own terms. */
const FRONT = .083, ASIDE = .015, LENS = along(SEATS[Grip.Shutter]!, 0, FRONT, ASIDE);
const HOLDS = [Grip.Rest, Grip.Phone, Grip.Pole, Grip.Shutter, Grip.Cup, Grip.Side, Grip.Can, Grip.Pole];
const { sin, cos, max, min, abs } = Math;
const late = (w: number) => { w = max(0, w * 3 - 2); return w * w * (3 - 2 * w); };
/** Folded hands, a second hand at a camera, and how far the long lens points to the ground: then the left hand comes to it more from below. */
let folded = 0, filming = 0, low = 0;

/** The camera with the long lens: where its grip is, its own way up and the way it looks (x to the right), then the elbow. */
function lens(w: number, style: number, x: number, y: number, z: number, ux: number, uy: number, uz: number, lx: number, ly: number, lz: number, ex: number, ey: number, ez: number) {
  const H = handSize(style), a = FRONT * H, c = ASIDE * H; half(1, style, Grip.Shutter, 0, 0, 0, ux, uy, uz, lx, ly, lz);
  half(0, style, Grip.Cradle, -(a * lx + c * (uy * lz - uz * ly)), a * ly + c * (uz * lx - ux * lz), a * lz + c * (ux * ly - uy * lx), -lx, ly, lz, -.80, .55 - .30 * low, .35 * low);
  shared(style, x, y, z); carry(1, w, style, Grip.Shutter, V[0], V[1], V[2], ux, uy, uz, lx, ly, lz, ex, ey, ez);
}

/**
 * What both hands do. Metres in the resting trunk, x outwards for either hand (see hands.ts). From `f` on the figures (pose.ts) say how far
 * this one reaches in the clothes of the day, so that hands lie on the coat and not in it.
 */
export function gestures(p: Spectator, style: number, figures: ArrayLike<number>, f: number, hipY: number, neckY: number) {
  const m = mood, { has, own, own2, own3, sway, wave, swing, idle } = m, L = armLength(style), H = handSize(style), k = L / .52;
  const sx = shoulder(style, 0), sy = shoulder(style, 1), sz = shoulder(style, 2);
  const hips = figures[f], waist = figures[f + 1], belly = figures[f + 2], chest = figures[f + 3], pocketX = figures[f + 4], pocketY = figures[f + 5], pocketZ = figures[f + 6];
  folded = filming = 0;
  for (let side = 0; side < 2; side++) {
    // Hanging loosely first, each arm a little differently, and clear of coat and trousers.
    const mine = side ? own : own3, busy = side === 1 && has > 0, out = max(sx + L * (.10 + .05 * mine), hips + .092 * H + .02 * mine);
    relax(side); grasp(side, 1, busy ? HOLDS[has] : mine > .45 ? Grip.Loose : Grip.Rest);
    reach(side, 1, out, sy - L * (.965 - .035 * mine), sz - L * (.05 + .09 * own2) + .008 * sway, .3, -.05, 1);
    wrist(side, 1, .20 + .30 * mine, .06 + .12 * own2);
    const habit = (own2 * 7 + side * (own3 > .45 ? 0 : 2.6)) % 7;
    if (own3 > .84 && !has) {
      // One hand over the other before the belly. The upper one follows in together().
      folded = idle;
      if (!side) { reach(0, idle, .055 * k, hipY + .095 * k, -belly - .038 * H, .9, -.35, .7); face(0, idle, -.84, -.53, .02, 0, .12, 1); grasp(0, idle, Grip.Rest); grasp(0, .3 * idle, Grip.Flat); }
    } else if (habit < 3.2 && !busy) {
      if (pocketX) { reach(side, idle, pocketX, pocketY, pocketZ, 1, .1, .9); wrist(side, idle, .1, .1); grasp(side, late(idle), Grip.Pocket); }
      else if (habit < 1.9) { // on the hip, elbow out and back
        put(side, idle, style, 0, .070, .030, waist, hipY + .19 * (neckY - hipY), -.02, .06, -.58, -.81, -1, -.15, 0, .8, 0, .8); grasp(side, idle, Grip.Rest); grasp(side, .35 * idle, Grip.Flat);
      }
    }
    const forth = (side ? 1 : -1) * m.step;
    reach(side, m.walk, out + .01, sy - L * .90, sz - L * (.10 + .22 * forth), .3, 0, 1); wrist(side, m.walk, .3, .12);
    reach(side, m.run, max(sx + L * .12, waist + .078 * H) - L * .22 * max(0, forth), sy - L * (.52 - .10 * forth), sz - L * (.18 + .42 * forth), .35, -.3, 1); wrist(side, m.run, .15, .1);
    if (!busy) grasp(side, max(m.walk, m.run), m.run > .5 ? Grip.Fist : Grip.Loose);
  }
  const w = m.one, look = p.look;
  if (has === 4) {
    // A cup of something warm, upright before the chest. Nobody is thrilled all the time, so now and then a sip.
    const sip = max(0, min(1, (sin(swing * .21 + own * 30) - .72) * 6)) * (1 - m.level) * idle;
    carry(1, 1, style, Grip.Cup, (.035 + .05 * own) * k, sy - (.175 + .05 * own2) * k + .006 * sway, -chest - .125 * k, .02, 1, .03 * sway, -.62, 0, -.78, .30, -1, .35);
    if (sip > 0) {
      before(0, .050, -.143); const x = V[0], y = V[1], z = V[2]; ahead(0, .84, .54); const ax = V[0], ay = V[1], az = V[2]; ahead(0, -.54, .84);
      carry(1, sip, style, Grip.Cup, x - H * (.050 * ax + .036 * V[0]), y - H * (.050 * ay + .036 * V[1]), z - H * (.050 * az + .036 * V[2]), ax, ay, az, -.80, 0, -.60, .75, -1, .1);
    }
  }
  if (m.clap > 0) {
    // Palms meet before the chest, one hand a little across the other.
    const beat = abs(sin(swing * 3.2 + p.phase * 5)), open = beat * (.085 + .03 * own) * k, high = sy - (.17 - .20 * own2) * k, far = -chest - .165 * k;
    for (let side = 0; side < 2; side++) put(side, m.clap, style, .004, .080, .027, open, high, far, -.16 - .24 * beat * (side ? 1 : .8), side ? .80 : .52, side ? -.60 : -.85, -1, 0, 0, .75, -1, .25), grasp(side, m.clap, Grip.Flat);
  }
  if (has === 3) { // on the move the photographer has both hands at the camera, with the lens to the ground
    filming = low = 1; lens(1, style, .09 * k, sy - .24 * k, -chest - .15 * k, -.54, .66, -.53, -.21, -.71, -.67, .8, -1, .1); low = 1 - m.film;
  }
  if (m.film > 0) {
    if (has !== 3) filming = m.film * (1 - m.run);
    if (has === 3) {
      // the photographer: eye, eyepiece, and a finger on the button
      before(.024, .104, -.148); const x = V[0], y = V[1], z = V[2]; ahead(0, 1, 0); const ax = V[0], ay = V[1], az = V[2]; ahead(0, 0, -1);
      lens(m.film, style, x + H * (.036 * V[0] - .052 * ax), y + H * (.036 * V[1] - .052 * ay), z + H * (.036 * V[2] - .052 * az), ax, ay, az, V[0], V[1], V[2], .55, -1, .15);
    } else {
      // Held low while nothing comes, up before the face for the car, and always turned to the eyes.
      const up = .2 + .8 * m.level * m.still, across = has === 5; before(0, .104, -.125); const ex = V[0], ey = V[1], ez = V[2];
      before(across ? 0 : .02, .055 + .02 * own - .30 * (1 - up), -.135 - (across ? .30 : .27) * k + .05 * (1 - up));
      const x = V[0], y = V[1], z = V[2], nx = ex - x, ny = ey - y, nz = ez - z, l = nx * nx + ny * ny + nz * nz, d = ny / l;
      if (across) {
        for (let side = 0; side < 2; side++) { const s = side ? 1 : -1; half(side, style, Grip.Side, 0, 0, 0, -s * nx * d, 1 - ny * d, -nz * d, -s * nx, -ny, -nz); }
        shared(style, x, y, z); carry(1, m.film, style, Grip.Side, V[0], V[1], V[2], -nx * d, 1 - ny * d, -nz * d, -nx, -ny, -nz, .7, -1, .2);
      }
      else carry(1, m.film, style, Grip.Phone, x, y, z, nz, 0, -nx, -nx * d, 1 - ny * d, -nz * d, .45, -1, .3);
    }
  }
  if (m.point > 0) { // at the car, with the arm on its side; when it has gone by the other arm takes over
    const right = min(1, max(0, .5 - m.head * 2.5)), c = -cos(m.head), y = .04 + .05 * wave * own;
    for (let side = 0; side < 2; side++) {
      const w = m.point * (side ? right : 1 - right), x = (side ? -1 : 1) * sin(m.head);
      reach(side, w, sx + L * .985 * x, sy + L * y, sz + L * .985 * c, .5, -1, .2); face(side, w, x, y - .02, c, -.45, -.9, 0); grasp(side, w, Grip.Point);
    }
  }
  if (m.both > 0) for (let side = 0; side < 2; side++) {
    const mine = side ? own : own3, pump = sin(swing * 3.1 + mine * 2.4 + side * .5) * (1 - m.joy * .6), kind = (own2 * 3 + side * own) % 1;
    reach(side, m.both, sx + L * (.28 + .28 * mine + .06 * pump), sy + L * (.76 - .22 * mine + .12 * pump * mine + .05 * m.joy), sz - L * (.24 - .12 * own2), 1, -.35, .05 + .3 * mine);
    face(side, m.both, .12 + .20 * mine + .22 * pump, 1, -.08 - .15 * own2, -.30, 0, -1); grasp(side, m.both, kind < .36 ? Grip.Fist : kind < .72 ? Grip.Wave : Grip.Flat);
  }
  if (has === 2) { // the pole stays upright whatever the arm does
    const w = max(.75, m.one) * (1 - .5 * m.run), lean = .34 * wave * m.one;
    carry(1, w, style, Grip.Pole, sx + L * (.27 + .5 * lean), sy + L * (.14 + .34 * m.one), sz - L * .52, .10 + lean, 1, -.14 - .1 * m.one, -.6, 0, -.8, .75, -1, .25);
  } else if (has === 6) carry(1, 1, style, Grip.Can, sx + L * (.02 + (.32 + .10 * own) * w), sy - L * (.46 + .06 * own2 - (1.28 + .04 * wave) * w), sz - L * (.52 - .24 * w), .06, 1, -.16, -.15, 0, -1, 1, -.5 - .5 * (1 - w), .1); // the air horn: ready at the belt, up for the car and well away from the ears
  else if (has === 7) carry(1, 1 - .4 * m.run, style, Grip.Pole, sx + L * (.02 + .22 * w + .05 * sway * w), sy - L * (.52 - .44 * w), sz - L * (.60 + .12 * w), .05, 1, -.10, -.6, 0, -.8, .6, -1, .35); // the board, held out for the car
  else if (w > 0) {
    const side = own2 > .35 ? 1 : 0;
    if (own3 > .5) { // waving, palm to the car
      const x = (side ? -1 : 1) * sin(m.head);
      reach(side, w, sx + L * (.40 + .16 * wave), sy + L * .72, sz - L * .26, 1, -.5, .1); face(side, w, .10 + .42 * wave, 1, -.10, x * .8 - .1, 0, -1); grasp(side, w, Grip.Wave);
    } else { reach(side, w, sx + L * .20, sy + L * (.54 + .24 * wave), sz - L * .42, .8, -.8, .1); face(side, w, .05, 1, -.25 - .15 * wave, -.75, 0, -.66); grasp(side, w, Grip.Fist); } // a fist in the air
  }
  if (p.duty || p.point) duty(p, style, has);
  if (p.point) folded *= 1 - abs(p.point); // one of the folded hands is needed
  if (m.leap > 0) for (let side = 0; side < 2; side++) {
    reach(side, m.leap, sx + L * (side ? .66 : .72), sy + L * (side ? .24 : .12), sz - L * (side ? .30 : .38), .4, -1, .3);
    if (!(side && has)) { wrist(side, m.leap, 1.0, -.35); grasp(side, m.leap, Grip.Wave); }
  }
  agree((has === 3 || has === 5) && filming * (1 - m.leap) > .99);
}

/** The second hand joins the first one, which has just been placed: x is outwards for the second. */
gestures.together = (style: number) => {
  const m = mood;
  folded = late(folded * (1 - max(m.clap, m.both, m.one, m.point, m.leap))); filming *= 1 - m.leap;
  if (folded > 0) {
    way(0, 0, 1, 0); const ax = -V[0], ay = -V[1], az = -V[2]; way(0, 1, 0, 0); const bx = -V[0], by = -V[1], bz = -V[2];
    spot(0, 0, .128, .006); carry(1, folded, style, Grip.Clasp, V[0], V[1], V[2], ax, ay, az, bx, by, bz, .9, -.35, .7);
  } else if (filming > 0 && (m.has === 3 || m.has === 5)) {
    const seat = SEATS[m.has === 3 ? Grip.Shutter : Grip.Side]!, [ox, oy, oz] = seat.o;
    if (m.has === 5) { way(1, ...seat.a); const ax = V[0], ay = V[1], az = V[2]; way(1, ...seat.b); const bx = V[0], by = V[1], bz = V[2]; spot(1, ox, oy, oz); carry(0, filming, style, Grip.Side, V[0], V[1], V[2], ax, ay, az, bx, by, bz, .7, -1, .2); }
    else { way(1, ...seat.b); const ax = V[0], ay = V[1], az = V[2], [x, y, z] = LENS; spot(1, x, y, z); carry(0, filming, style, Grip.Cradle, V[0], V[1], V[2], ax, ay, az, -.80, .55 - .30 * low, .35 * low, .25, -1, .1); }
  }
};
