/** The sand ends at this ellipse. Outside it are the bank, the boards and the steps, in that order. */
import type { StageSpec } from '../contracts.ts';
import { dcos, dsin } from '../stage/dmath.ts';

export const EAST = 62, SOUTH = 45, BANK = 5.4, START = 49, ROWS = 9, FIRST = 8.2, TREAD = 1.15, RISE = .62, LOW = 3.4;
export const BULLRING: StageSpec = { id: 'bullring', name: 'The Bullring', place: 'dunes', look: 'salt_noon', seed: 261, length: 2 * START, difficulty: 0, arena: 'drive' };
/** A metre out from the ellipse is a metre at either end of either axis. */
export function outside(x: number, z: number): number {
  const u = x / EAST, v = z / SOUTH, r = Math.sqrt(u * u + v * v);
  return r > .1 ? (r - 1) * r / Math.sqrt((u / EAST) ** 2 + (v / SOUTH) ** 2) : -SOUTH;
}

const ramp = (x: number, z: number, yaw: number, length: number, width: number, height: number, curve = .48) =>
  ({ x, z, yaw, length, width, height, curve, fx: -dsin(yaw), fz: -dcos(yaw) });
export const RAMPS = [
  ramp(-25, 0, -Math.PI / 2, 13, 9, 3.4), ramp(27, 0, Math.PI / 2, 15, 9.6, 3, .32),
  ramp(46, -4, .1, 8, 7, 2.3), ramp(-3.5, 16.5, Math.PI / 2 + .25, 8, 7, 2.2), ramp(-29, -33, -1.1, 7, 6, 2),
];
