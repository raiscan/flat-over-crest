import type { Vec3 } from '../../../contracts.ts';
import { lerp, smoothstep } from '../../../shared/mathx.ts';
import { angles, offset } from '../crew.ts';
import type { Fitting } from './habits.ts';

/** The rider crouches to .39 on the way down. Keep the arms in flight until the tyre touches. */
export const glide = ({ phase, ride }: Fitting) => smoothstep(0, phase < .2 ? 1 : .39, ride);

/** Ease from the board's usual hand or foot target into the new one. */
export function reach(to: Vec3, t: number, p: Vec3, x: number, y: number, z: number) {
  to[0] = lerp(to[0], p[0] + x, t); to[1] = lerp(to[1], p[1] + y, t); to[2] = lerp(to[2], p[2] + z, t);
}

/** A hand on the cap or across the chest. Use a spare part as scratch until the joints have been solved. */
export function touch({ parts, pig, chest }: Fitting, s: number, t: number, x: number, y: number, z: number) {
  const tmp = parts[7];
  angles(tmp.q, pig.yaw, -pig.lean, pig.bank);
  offset(tmp.at, chest.at, tmp.q, x, y, z);
  reach(pig.handTarget(s), t, tmp.at, 0, 0, 0);
}
