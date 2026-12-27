/** The board still flies while the wings fold on the way down. */
import type { Vec3 } from '../../../contracts.ts';
import { lerp, smoothstep } from '../../../shared/mathx.ts';
import { angles, offset } from '../crew.ts';
import type { Fitting } from './habits.ts';

export const aloft = (ride: number) => smoothstep(0, .39, ride);

// Start at the actual grip or stride, including the first and last steps of a tumble.
export function towards(p: Vec3, t: number, x: number, y: number, z: number) {
  p[0] = lerp(p[0], x, t); p[1] = lerp(p[1], y, t); p[2] = lerp(p[2], z, t);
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
    towards(pig.handTarget(s), t, at[0], at[1], at[2]); pig.elbow(s, s, -.45, .4);
    offset(at, a, q, s * feet, ankle, -.027);
    towards(pig.footTarget(s), t, at[0], at[1], at[2]);
    if (!k) towards(driver.handTarget(s), t, .153 * s, a[1] - .074, a[2] + .041);
    pig.knee(s, .29 * s, .61 - 1.55 * t, t - 1);
  }
}
