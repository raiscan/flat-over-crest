import type { Quat } from '../../../contracts.ts';
import { angles, turn } from '../crew.ts';
import type { Fitting } from './habits.ts';

/** Find the vertical in the rider's frame, including the correction the board applies to both people during a fall. */
export function level(q: Quat, f: Fitting) {
  angles(q, 0, -f.pitch * f.off, -f.roll * f.off); turn(q, f.m.car.quat, q);
  const x = 2 * (q[0] * q[1] + q[2] * q[3]), y = 1 - 2 * (q[0] * q[0] + q[2] * q[2]), z = 2 * (q[1] * q[2] - q[0] * q[3]);
  // The shortest rotation taking local up to that vertical. At the antipode use a half turn about X.
  const len = Math.sqrt(z * z + x * x + (1 + y) * (1 + y));
  q[0] = len ? z / len : 1; q[1] = 0; q[2] = len ? -x / len : 0; q[3] = len ? (1 + y) / len : 0;
}
