import type { Aids, CarId, Ground, Vec3 } from '../contracts';
import { fromEdge, type Island } from '../shared/arena-set';
import { ArenaGround } from '../stage/arena-ground';
import { BANK, EAST, outside, RAMPS, SOUTH } from '../shared/bullring';
import { clamp, saturate } from '../shared/mathx';
import { monsterFrame, type Monster } from '../shared/monsters';
import type { Tuning } from './tuning';

// There are only 120 metres to run through the gears here.
const SHORT: Record<Monster | 'moonster', number[]> = { stilts: [28, 46, 68, 94], pogo: [36, 64, 103], sixpence: [31, 44, 63, 80, 102], moonster: [25, 40, 52, 65, 76, 91, 109] };
export function arenaTuning(id: CarId, t: Tuning): Tuning {
  if (!monsterFrame(id)) return t;
  return { ...t, drive: { ...t.drive, speeds: SHORT[id], brake: t.drive.brake * 1.18, reverseDelay: .19 },
    steering: { ...t.steering, lock: t.steering.lock * 1.08, speedScale: .0023, rate: t.steering.rate * 1.15 } };
}

/** Most of the turn is the slope itself. Save the last bit for a spring just inside the boards.
 * Going straight at them we have to pick a side, and keep it until the nose is round. */
export class Bank {
  private side = 0;
  private kerbs: Island[] | undefined;
  constructor(private radius: number, ground: Ground, id: CarId) {
    if (ground instanceof ArenaGround) {
      if (monsterFrame(id)) this.floor = ground;
      else if (ground.islands.length) this.kerbs = ground.islands;
    }
  }
  private floor: ArenaGround | undefined;
  private auto = false;
  steady = false;
  setAids(aids: Aids | null) {
    this.steady = (aids?.jumps ?? 0) >= 3;
    this.auto = aids?.lane === 4;
  }
  private best = Infinity;
  private want = 0;
  private aim(x: number, z: number, bonus: number, p: Vec3, sy: number, cy: number) {
    const dx = x - p[0], dz = z - p[2], ahead = -dx * sy - dz * cy, aside = dx * cy - dz * sy;
    if (ahead < 5 || ahead > 52 || Math.abs(aside) > ahead * .82) return;
    const cost = ahead + 1.8 * Math.abs(aside) - bonus;
    if (cost >= this.best) return;
    this.best = cost; this.want = aside / ahead;
  }
  /** Guide a shallow approach to a ramp, then get out of the way. Full help can also pick a new target when the stick is let go. */
  guide(p: Vec3, sy: number, cy: number, rate: number, stick: number) {
    const off = Math.abs(stick);
    if ((!this.steady && !this.auto) || off > .48) return stick;
    this.best = Infinity; this.want = 0;
    for (const r of RAMPS) {
      const heading = -r.fx * sy - r.fz * cy;
      if (heading < .79) continue;
      const dx = p[0] - r.x, dz = p[2] - r.z;
      const along = dx * r.fx + dz * r.fz, side = dz * r.fx - dx * r.fz;
      if (along > r.length) continue;
      if (this.steady && along >= -12 && Math.abs(side) < r.width * .7) {
        const square = r.fz * sy - r.fx * cy, middle = saturate((r.length - along) / 7);
        const to = -.183 * side * middle - 1.36 * square + .28 * rate;
        return stick + clamp(to, -.6, .6) * saturate((.48 - off) * 3);
      }
      if (this.auto && along < 0) this.aim(r.x, r.z, 5, p, sy, cy);
    }
    if (!this.auto || off > .08) return stick;
    const floor = this.floor;
    if (floor) {
      for (const car of floor.cars) if (car.flat < .66) this.aim(car.x, car.z, 0, p, sy, cy);
      for (const row of floor.rows) for (const t of row.tiles) if (!t.tipped) this.aim(t.x, t.z, 4, p, sy, cy);
      for (const s of floor.stock) if (s.broken < 0) this.aim(s.x, s.z, 1, p, sy, cy);
    }
    return this.best === Infinity ? stick : stick + clamp(this.want * .94 + .38 * rate, -.45, .45);
  }
  turn(p: Vec3, v: Vec3, sy: number, cy: number, yawRate: number, reversing: boolean, dt: number) {
    let room = BANK - this.radius - outside(p[0], p[2]), x = p[0] / (EAST * EAST), z = p[2] / (SOUTH * SOUTH);
    // Short wheels meet the buried tyres as a wall. Turn back off them in the same way as off the boards.
    if (this.kerbs) for (const hill of this.kerbs) {
      const u = p[0], v = p[2], gap = fromEdge(hill, u, v) - this.radius - .44;
      if (gap >= room || gap > 3) continue;
      room = gap; x = fromEdge(hill, u - .05, v) - fromEdge(hill, u + .05, v); z = fromEdge(hill, u, v - .05) - fromEdge(hill, u, v + .05);
    }
    if (room > 3) { this.side = 0; return yawRate; }
    const k = 1 / (Math.sqrt(x * x + z * z) || 1), nx = x * k, nz = z * k;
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
