/** One visit to the ring. All the times here run with the wheels, including when a row is out of sight.
 * A struck domino schedules two waves. A truck overtaking one can bring those times forward, never backwards. */
import { CAR_SPEC, type CarId, type SimEvent, type VehicleState } from '../contracts';
import { HIGH } from '../shared/arena-set';
import { clamp, saturate } from '../shared/mathx';
import type { ArenaGround, Line, Parked, Tile } from '../stage/arena-ground';
import { datan2, dcos, dsin } from '../stage/dmath';

const FALL = .52;
const duration = (t: Tile) => t.direct ? clamp(2.2 / (t.speed + 1), .083, .29) : FALL;
export type Look = { lookBack: boolean; lookAside: number };

/** A vehicle has a footprint. The clock and everything the tyres run over belong to the floor. */
export class Contact {
  private sin = 0; private cos = 1;
  private readonly width: number; private readonly length: number;
  speed = 0;
  covered = false;
  yaw = 0;
  constructor(id: CarId, readonly car: VehicleState) {
    const s = CAR_SPEC[id].size;
    this.width = s[0] / 2; this.length = s[2] / 2;
  }
  update() {
    this.covered = false;
    const { quat: q, vel: v } = this.car;
    this.yaw = datan2(2 * (q[0] * q[2] + q[1] * q[3]), 1 - 2 * (q[0] * q[0] + q[1] * q[1]));
    this.sin = dsin(this.yaw); this.cos = dcos(this.yaw);
    this.speed = Math.sqrt(v[0] * v[0] + v[2] * v[2] + v[1] * v[1]);
  }
  near(x: number, z: number, r: number) {
    const dx = x - this.car.pos[0], dz = z - this.car.pos[2];
    return Math.abs(dx) < 7 && Math.abs(dz) < 7 && Math.abs(dx * this.cos - dz * this.sin) < this.width + r && Math.abs(dx * this.sin + dz * this.cos) < this.length + r;
  }
  load(p: Parked) {
    const c = this.car;
    if (Math.abs(c.pos[0] - p.x) >= 8 || Math.abs(c.pos[2] - p.z) >= 8) return 0;
    let load = 0;
    for (let i = 0; i < 4; i++) {
      const w = c.wheels[i], x = w.px - p.x, z = w.pz - p.z;
      if (!w.contact || Math.abs(x * p.sin + z * p.cos) > p.length + .35) continue;
      const overlap = saturate((p.half + .73 - Math.abs(x * p.cos - z * p.sin)) * 1.5);
      load += overlap * w.load;
    }
    return load;
  }
}

export class Smash {
  falling = false;
  time = 0;
  private eyeX = 0; private eyeZ = 1;
  constructor(readonly floor: ArenaGround, readonly drivers: [Contact, ...Contact[]]) {}

  private hit(events: SimEvent[], target: number, speed: number, direct = true, rank = 0) {
    const { kind, pos, nth } = this.floor.targets[target];
    events.push({ type: 'smash', kind, pos, target, nth, rank, speed, direct });
  }

  private away(x: number, z: number, reach: number) {
    const c = this.drivers[0].car;
    // Beyond even the long chase arm. Turn back with the button, but never use the last picture to change the ground.
    if (c.airTime || (x - c.pos[0]) * this.eyeX + (z - c.pos[2]) * this.eyeZ <= reach + 16) return false;
    for (let i = 1; i < this.drivers.length; i++) if (this.drivers[i].near(x, z, reach + 2)) return false;
    return true;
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

  private row(row: Line, events: SimEvent[]) {
    const tiles = row.tiles, n = tiles.length;
    if (row.last > 0 && this.time > row.till + .05) {
      if (row.cover || this.time < row.till + 7) return;
      let unseen = true;
      for (let i = 0; i < n && unseen; i++) unseen = this.away(tiles[i].x, tiles[i].z, 3);
      if (!unseen) return;
      this.floor.stand(row);
    }
    // All direct contacts first. The result is the same whichever end of the row has number zero.
    for (const driver of this.drivers) {
      const { car: c, speed } = driver;
      if (speed > .45) for (let i = 0; i < n; i++) {
        const t = tiles[i];
        if (t.direct || this.time - t.start > FALL || !driver.near(t.x, t.z, row.loo ? .64 : .49)) continue;
        if (c.pos[1] > this.floor.targets[t.hit].pos[1] + (row.loo ? 2.4 : 2.5)) continue;
        if (row.cover && row.last < 0) driver.covered = true;
        this.strike(row, i, speed, -(c.vel[0] * t.sin + c.vel[2] * t.cos) >= 0);
      }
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

  step(dt: number, events: SimEvent[], look?: Look) {
    this.time += dt; this.falling = false;
    for (const driver of this.drivers) driver.update();
    const eye = this.drivers[0].yaw - (look?.lookAside ?? 0) * Math.PI / 6, side = look?.lookBack ? -1 : 1;
    this.eyeX = side * dsin(eye); this.eyeZ = side * dcos(eye);
    for (const row of this.floor.rows) this.row(row, events);
    for (const p of this.floor.stock) {
      if (p.broken < 0) {
        for (const d of this.drivers) if (d.speed > .55 && d.car.pos[1] < HIGH + p.high && d.near(p.x, p.z, p.r)) {
          p.broken = this.time; this.hit(events, p.hit, d.speed); break;
        }
      } else if (this.time - p.broken > 11 && this.away(p.x, p.z, p.r + 1)) p.broken = -1;
    }
    for (const p of this.floor.cars) {
      if (p.touched > 0 && this.time - p.touched > 13 && this.away(p.x, p.z, p.length)) {
        p.flat = p.pressure = 0; p.touched = -1;
      }
      if (p.flat >= 1) continue;
      let load = 0, speed = 0;
      for (const d of this.drivers) {
        const weight = d.load(p);
        if (weight > 0) { load += weight; speed = Math.max(speed, d.speed); }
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
