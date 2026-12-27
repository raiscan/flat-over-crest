/** The board still flies while the wings fold on the way down. */
import { lerp, smoothstep } from '../../../shared/mathx.ts';
import { angles, offset } from '../crew.ts';
import type { Fitting } from './habits.ts';

export const aloft = (ride: number) => smoothstep(0, .39, ride);

// Let go of the book. On a tumble the reader has already let go and is running back to the board.
export function reach(f: Fitting, s: number, t: number, x: number, y: number, z: number) {
  const { pig, chest, book, k } = f, loose = smoothstep(.03, .12, k), step = s * .23 * Math.sin(65 * k) * smoothstep(.37, .49, k);
  const a = chest.at, turn = Math.cos(pig.yaw);
  pig.hand(s, lerp(lerp(book.at[0] + s * .178, a[0] + .27 * s * turn, loose), x, t),
    lerp(lerp(book.at[1], a[1] + .29 + step, loose), y, t), lerp(lerp(book.at[2], a[2] - .47 * turn - step * 1.26, loose), z, t));
}

// Move away from the pilot's grip. Come back to it as the tyre touches.
export function lift(f: Fitting, s: number, t: number, x: number, y: number, z: number) {
  const h = f.driver.pose('crew_driver_chest')!.at[1], toe = f.chest.at[2] - .516 + .157 * f.ride;
  f.pig.foot(s, lerp(s * .235, x, t), lerp(h + .253, y, t), lerp(toe, z, t));
}

/** Turn the whole reader into the wind. The pilot catches the hips instead of the boots. */
export function glide(f: Fitting, tilt: number, width: number, wrist: number, feet: number, ankle: number) {
  const { pig, driver, chest, parts, ride, k, spread, roll } = f;
  const t = k ? spread : aloft(ride);
  if (!t) return;
  const { q, at } = parts[7], a = chest.at, pilot = driver.pose('crew_driver_chest')!.at;
  if (!k) a[1] = lerp(a[1], pilot[1] + 1.014, t);
  pig.pitch = -tilt * t; pig.lean *= 1 - t; pig.bank *= 1 - t; pig.roll = -.58 * roll * t;
  pig.nod = lerp(pig.nod, -.58 * tilt, t);
  angles(q, pig.yaw, -tilt, pig.roll);
  for (let s = -1; s <= 1; s += 2) {
    offset(at, a, q, s * width, wrist, -.016);
    reach(f, s, t, at[0], at[1], at[2]); pig.elbow(s, s, -.45, .4);
    offset(at, a, q, s * feet, ankle, -.027);
    if (k) pig.foot(s, lerp(a[0] + s * .169, at[0], t), lerp(a[1] - .75, at[1], t), lerp(a[2] + .41 * s * Math.sin(65 * k), at[2], t));
    else {
      lift(f, s, t, at[0], at[1], at[2]);
      driver.hand(s, lerp(.235, .153, t) * s, lerp(pilot[1] + .322, a[1] - .074, t), lerp(a[2] - .505, a[2] + .041, t));
    }
    pig.knee(s, .29 * s, .61 - 1.55 * t, t - 1);
  }
}
