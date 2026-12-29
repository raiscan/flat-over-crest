/** One visit to the ring. All the times here run with the wheels, including when a row is out of sight.
 * A struck domino schedules two waves. A truck overtaking one can bring those times forward, never backwards. */
import { CAR_SPEC, type CarId, type SimEvent, type VehicleState } from '../contracts';
import { HIGH } from '../shared/arena-set';
import { clamp, saturate } from '../shared/mathx';
import type { ArenaGround, Line, Tile } from '../stage/arena-ground';
import { datan2, dcos, dsin } from '../stage/dmath';

const FALL = .52;
const duration = (t: Tile) => t.direct ? clamp(2.2 / (t.speed + 1), .083, .29) : FALL;
export type Look = { lookBack: boolean; lookAside: number };
export class Smash {
  falling = false;
  time = 0;
  private sin = 0; private cos = 1;
  private eyeX = 0; private eyeZ = 1;
  private readonly width: number; private readonly length: number;
  constructor(readonly floor: ArenaGround, id: CarId) {
    const s = CAR_SPEC[id].size;
    this.width = s[0] / 2; this.length = s[2] / 2;
    floor.reset();
  }

  private hit(events: SimEvent[], target: number, speed: number, direct = true, rank = 0) {
    const { kind, pos, nth } = this.floor.targets[target];
    events.push({ type: 'smash', kind, pos, target, nth, rank, speed, direct });
  }

  /** Touching the rectangle on the floor, rather than a circle round the whole machine. */
  private near(c: VehicleState, x: number, z: number, r: number) {
    const dx = x - c.pos[0], dz = z - c.pos[2];
    return Math.abs(dx) < 7 && Math.abs(dz) < 7 && Math.abs(dx * this.cos - dz * this.sin) < this.width + r && Math.abs(dx * this.sin + dz * this.cos) < this.length + r;
  }

  private away(c: VehicleState, x: number, z: number, reach: number) {
    // Beyond even the long chase arm. Turn back with the button, but never use the last picture to change the ground.
    return !c.airTime && (x - c.pos[0]) * this.eyeX + (z - c.pos[2]) * this.eyeZ > reach + 16;
  }

  strike(row: Line, i: number, speed: number, forwards: boolean) {
    const tiles = row.tiles, tile = tiles[i], time = this.time;
    if (tile.direct) return;
    tile.direct = true;
    // Each time the bumper catches the wave the next one goes a little earlier.
    if (tile.start > time) { tile.start = time; tile.direction = forwards ? 1 : -1; }
    tile.speed = speed;
    const delay = row.loo ? .188 : .112, first = Math.min(delay, (row.loo ? 1.7 : 1.26) / speed);
    for (let way = -1; way <= 1; way += 2) {
      for (let j = i + way; j >= 0 && j < tiles.length; j += way) {
        const t = tiles[j], when = time + first + (Math.abs(j - i) - 1) * delay;
        if (t.start <= when) break;
        t.start = when; t.direction = way; t.speed = 3.6;
      }
    }
    row.last = Math.max(0, row.last);
  }

  /** The leading edge of the top just reaches the back of the next one. Measuring the gap perpendicular to that face
   * works both while the next one stands still and as it tips away. Only the very last one goes flat. */
  private tip(t: Tile, next: Tile | undefined, loo: boolean) {
    if (!next) {
      const p = saturate((this.time - t.start) / duration(t));
      t.tilt = t.direction * Math.PI / 2 * Math.min(1, p * (.68 + p * 1.24)); return;
    }
    const x = t.x - next.x, z = t.z - next.z, a = Math.abs(next.tilt);
    const apart = Math.sqrt(x*x + z*z), depth = loo ? 1.15 : .34, height = loo ? 2.4 : 2.5;
    if (next.direction !== t.direction) {
      // Two approaching faces meet halfway between their hinges, even if one gets there first.
      const half = saturate((apart - depth) / (2 * height));
      t.tilt = t.direction * datan2(half, Math.sqrt(1 - half * half)) * saturate((this.time - t.start) / (duration(t) * .28));
      return;
    }
    const gap = saturate((apart * dcos(a) - depth) / height);
    const angle = a + datan2(gap, Math.sqrt(1 - gap * gap));
    const p = this.time >= next.start ? 1 : (this.time - t.start) / (next.start - t.start);
    t.tilt = t.direction * Math.min(loo ? .991 : 1.336, angle * p * (.62 + p * .38));
  }

  private row(row: Line, c: VehicleState, speed: number, events: SimEvent[]) {
    const tiles = row.tiles, n = tiles.length;
    if (row.last > 0 && this.time > row.till + .05) {
      if (this.time < row.till + 7) return;
      let unseen = true;
      for (let i = 0; i < n && unseen; i++) unseen = this.away(c, tiles[i].x, tiles[i].z, 3);
      if (!unseen) return;
      this.floor.stand(row);
    }
    // All direct contacts first. The result is the same whichever end of the row has number zero.
    if (speed > .45) for (let i = 0; i < n; i++) {
      const t = tiles[i];
      if (t.direct || this.time - t.start > FALL || !this.near(c, t.x, t.z, row.loo ? .64 : .49)) continue;
      if (c.pos[1] > this.floor.targets[t.hit].pos[1] + (row.loo ? 2.4 : 2.5)) continue;
      this.strike(row, i, speed, -(c.vel[0] * t.sin + c.vel[2] * t.cos) >= 0);
    }
    if (row.last < 0) return;
    row.till = 0;
    for (let i = 0; i < n; i++) {
      const t = tiles[i]; row.till = Math.max(row.till, t.start + duration(t));
      if (t.start > this.time) continue;
      if (!t.tipped) { t.tipped = true; this.hit(events, t.hit, t.speed, t.direct, row.fallen++); row.last = this.time; }
    }
    for (let i = 0; i < n; i++) if (tiles[i].tipped && tiles[i].direction < 0) this.tip(tiles[i], tiles[i - 1], row.loo);
    for (let i = n - 1; i >= 0; i--) if (tiles[i].tipped && tiles[i].direction > 0) this.tip(tiles[i], tiles[i + 1], row.loo);
    this.falling ||= this.time < row.till;
  }

  step(c: VehicleState, dt: number, events: SimEvent[], look?: Look) {
    this.time += dt; this.falling = false;
    const q = c.quat, a = datan2(2 * (q[0] * q[2] + q[1] * q[3]), 1 - 2 * (q[0] * q[0] + q[1] * q[1]));
    this.sin = dsin(a); this.cos = dcos(a);
    const eye = a - (look?.lookAside ?? 0) * Math.PI / 6, side = look?.lookBack ? -1 : 1;
    this.eyeX = side * dsin(eye); this.eyeZ = side * dcos(eye);
    const speed = Math.sqrt(c.vel[0] * c.vel[0] + c.vel[2] * c.vel[2] + c.vel[1] * c.vel[1]);
    for (const row of this.floor.rows) this.row(row, c, speed, events);
    for (const p of this.floor.stock) {
      if (p.broken < 0) {
        if (speed > .55 && c.pos[1] < HIGH + p.high && this.near(c, p.x, p.z, p.r)) {
          p.broken = this.time; this.hit(events, p.hit, speed);
        }
      } else if (this.time - p.broken > 11 && this.away(c, p.x, p.z, p.r + 1)) p.broken = -1;
    }
    for (const p of this.floor.cars) {
      if (p.touched > 0 && this.time - p.touched > 13 && this.away(c, p.x, p.z, p.length)) {
        p.flat = p.pressure = 0; p.touched = -1;
      }
      if (p.flat >= 1) continue;
      let load = 0;
      if (Math.abs(c.pos[0] - p.x) < 8 && Math.abs(c.pos[2] - p.z) < 8) for (let i = 0; i < 4; i++) {
        const w = c.wheels[i], x = w.px - p.x, z = w.pz - p.z;
        if (!w.contact || Math.abs(x * p.sin + z * p.cos) > p.length + .35) continue;
        const overlap = saturate((p.half + .73 - Math.abs(x * p.cos - z * p.sin)) * 1.5);
        load += overlap * w.load;
      }
      if (load > 900) {
        if (p.touched < 0) this.hit(events, p.hit, speed);
        p.touched = this.time;
        p.pressure = Math.min(1, p.pressure + dt * clamp(load / 3700, 1.6, 13));
      }
      // Once the pillars have buckled, the top folds down a little further under its own weight.
      if (p.pressure > .36) p.pressure = Math.min(1, p.pressure + 1.25 * dt);
      p.flat = Math.min(p.pressure, p.flat + dt * (3.3 + 3 * saturate(load / 32000)));
    }
  }
}
