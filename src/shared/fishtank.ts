/** One muzzle and one short gust for the drive, the picture and the tape. Distances in metres. */
import type { Vec3, VehicleState } from '../contracts.ts';
import { clamp } from './mathx.ts';

export const mouth = (back: boolean) => back ? 3.26 : -2.5;
export const height = 2.048, reload = 2.5;
export function muzzle(car: VehicleState, at: Vec3) {
  const q = car.quat, p = car.pos, z = mouth(car.shed![1] > 1.5);
  at[0] = p[0] + z * 2 * (q[0] * q[2] + q[3] * q[1]) + height * 2 * (q[0] * q[1] - q[3] * q[2]);
  at[1] = p[1] + z * 2 * (q[1] * q[2] - q[3] * q[0]) + height * (1 - 2 * (q[0] * q[0] + q[2] * q[2]));
  at[2] = p[2] + z * (1 - 2 * (q[0] * q[0] + q[1] * q[1])) + height * 2 * (q[1] * q[2] + q[3] * q[0]);
}

/** Where along the fence the wind caught it. A negative result means it missed. */
export function caught(at: Vec3, x: number, z: number, dx: number, dz: number, top: number) {
  const u = at[0] - x, v = at[2] - z, t = clamp((u * dx + v * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.abs(at[1] - top) < 2 && (u - t * dx) ** 2 + (v - t * dz) ** 2 < 2.1 * 2.1 ? t : -1;
}
