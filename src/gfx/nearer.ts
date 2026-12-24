import type { VehicleState } from '../contracts.ts';

/** how close a car comes to a place within the next second or so, squared */
function pass(x: number, z: number, car: VehicleState): number {
  const vx = car.vel[0] * 1.2, vz = car.vel[2] * 1.2, dx = x - car.pos[0], dz = z - car.pos[2];
  const t = Math.max(0, Math.min(1, (dx * vx + dz * vz) / Math.max(1e-6, vx * vx + vz * vz)));
  return (dx - t * vx) ** 2 + (dz - t * vz) ** 2;
}
/** of two cars the one to look out for: spectators and animals run from that one */
export const nearer = (x: number, z: number, car: VehicleState, other: VehicleState): VehicleState => pass(x, z, other) < pass(x, z, car) ? other : car;
