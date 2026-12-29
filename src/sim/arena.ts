import type { CarId, Vec3 } from '../contracts';
import { BANK, EAST, outside, SOUTH } from '../shared/bullring';
import { clamp, saturate } from '../shared/mathx';
import { monster, type Monster } from '../shared/monsters';
import type { Tuning } from './tuning';

// There are only 120 metres to run through the gears here.
const SHORT: Record<Monster, number[]> = { stilts: [28, 46, 68, 94], pogo: [36, 64, 103], sixpence: [31, 44, 63, 80, 102] };
export function arenaTuning(id: CarId, t: Tuning): Tuning {
  if (!monster(id)) return t;
  return { ...t, drive: { ...t.drive, speeds: SHORT[id], brake: t.drive.brake * 1.18, reverseDelay: .19 },
    steering: { ...t.steering, lock: t.steering.lock * 1.08, speedScale: .0023, rate: t.steering.rate * 1.15 } };
}

/** Most of the turn is the slope itself. Save the last bit for a spring just inside the boards.
 * Going straight at them we have to pick a side, and keep it until the nose is round. */
export class Bank {
  private side = 0;
  constructor(private radius: number) {}
  turn(p: Vec3, v: Vec3, sy: number, cy: number, yawRate: number, reversing: boolean, dt: number) {
    const edge = outside(p[0], p[2]), room = BANK - this.radius - edge;
    if (room > 3) { this.side = 0; return yawRate; }
    const x = p[0] / (EAST * EAST), z = p[2] / (SOUTH * SOUTH), k = 1 / Math.sqrt(x * x + z * z), nx = x * k, nz = z * k;
    const dir = reversing ? -1 : 1, face = -dir * (sy * nx + cy * nz), towards = v[0] * nx + v[2] * nz;
    if (room < 0) {
      p[0] += nx * room; p[2] += nz * room;
      if (towards > 0) { const kick = towards * 1.26; v[0] -= kick * nx; v[2] -= kick * nz; }
    }
    if (face < -.35) { this.side = 0; return yawRate; }
    const along = dir * (cy * nx - sy * nz);
    if (!this.side || Math.abs(along) > .37) this.side = along >= 0 ? 1 : -1;
    const press = saturate((3 - room) / 2.3), speed = clamp(Math.abs(v[0] * nz - v[2] * nx) / 19, 0, 1);
    return yawRate + (this.side * (1.65 + .46 * speed) - yawRate) * saturate((face + .35) * 2.8) * press * dt * 9;
  }
}
