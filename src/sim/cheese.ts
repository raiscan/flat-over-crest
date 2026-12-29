/** The downhill race. One step for every step of the bike, including the six seconds after a fall. */
import { Surface, type Ground, type GroundHit, type VehicleState } from '../contracts.ts';
import { CHEESES, RACK, Wheel, type CheeseFrame } from '../shared/cheese.ts';
import type { Hill } from '../shared/climb.ts';
import { clamp, smoothstep } from '../shared/mathx.ts';
import { dcos, dsin } from '../stage/dmath.ts';

const empty = new Wheel();
const dt = 1 / 120, ready = 156;
const rows = [[0, -6, 6, -11, 11, 0, -6, 6], [-6, 0, 11, 6, -11, -6, 0, 6], [6, -11, 0, -6, 11, 6, 0, -6]];

/** The only decisions a replay needs. The gate opens when the rider goes, the last push is called off well before the lip. */
class Race {
  row = 0;
  stop = Infinity;
  hit = -1;
  when = -1;
}

/** The film has its own wheels so winding it backwards can never change the last frame of the real ride. */
class Field implements CheeseFrame {
  readonly wheels = Array.from({ length: RACK }, () => new Wheel());
  private readonly soil: GroundHit = { nx: 0, ny: 1, nz: 0, y: 0, s: 0, d: 0, surface: Surface.Grass, wet: 0 };
  private next = 0;
  tick = 0;
  hit = -1;
  constructor(private hill: Hill, private ground: Ground, private race: Race) {}

  reset() {
    this.tick = this.next = 0; this.hit = -1;
    for (const w of this.wheels) Object.assign(w, empty);
    this.lineUp();
  }

  private lineUp() {
    const row = rows[this.race.row];
    while (this.next < 5 || 100 + (this.next - 4) * 112 <= this.tick) {
      const n = this.next++, w = this.wheels[n % RACK];
      if (w.number >= 0) continue;
      w.number = n; w.age = -ready - (n < 5 ? 25 * n : 0); w.caught = -1;
      w.x = row[n % row.length]; w.z = -this.hill.length;
      w.y = this.hill.rise + 1.65;
      w.vx = w.vy = w.vz = w.spin = w.lean = w.bounce = w.side = 0;
    }
  }

  step() {
    this.tick++;
    for (let i = 0; i < RACK; i++) {
      const w = this.wheels[i];
      if (w.number < 0) continue;
      w.age++;
      if (w.age <= 0) {
        if (this.tick >= this.race.stop) { w.number = -1; continue; }
        const drop = smoothstep(-66, 0, w.age);
        w.y = this.hill.rise + 1.65 - drop * (1.65 - CHEESES[w.kind].radius);
        if (!w.age) w.vz = 5.6;
      } else if (w.caught >= 0) {
        if (++w.caught > 100) { w.number = -1; continue; }
        const lift = smoothstep(0, 52, w.caught);
        w.y = this.ground.height(w.x, w.z) + CHEESES[w.kind].radius + lift * 1.55;
        w.lean *= .93;
      } else this.roll(w);
    }
    for (let i = 0; i < RACK; i++) {
      const a = this.wheels[i];
      if (a.number < 0 || a.age <= 0 || a.caught >= 0) continue;
      for (let j = 0; j < i; j++) {
        const b = this.wheels[j];
        if (b.number >= 0 && b.age > 0 && b.caught < 0) collide(a, b);
      }
    }
    if (this.tick < this.race.stop) this.lineUp();
    if (this.tick === this.race.when) this.strike(this.wheels[this.race.hit % RACK]);
  }

  strike(w: Wheel) {
    this.hit = w.number;
    w.vy += 3.4; w.vz *= .51; w.vx += w.x < 0 ? -1.6 : 1.6;
    w.side = w.vx < 0 ? -1 : 1;
  }

  private roll(w: Wheel) {
    const k = CHEESES[w.kind], r = k.radius;
    w.vy -= 9.81 * dt;
    w.x += w.vx * dt; w.y += w.vy * dt; w.z += w.vz * dt;
    // Soft hedge inside the two ropes. A heavy wheel punches through the leaves
    // and comes out listing. A glancing blow turns it back into the field.
    const side = Math.sign(w.x), space = this.hill.width - .65 - k.width;
    if (Math.abs(w.x) > space && side * w.vx > 0) {
      w.x = side * space;
      if (Math.abs(w.vx) > 2.9) w.side = side;
      w.vx *= -.43; w.vz *= .94;
    }
    const h = this.ground.sample(w.x, w.z, this.soil);
    const flat = Math.abs(dsin(w.lean)), reach = r * dcos(w.lean) + k.width * flat;
    const depth = reach - (w.y - h.y) * h.ny;
    if (depth > 0) {
      w.x += depth * h.nx; w.y += depth * h.ny; w.z += depth * h.nz;
      const into = -(w.vx * h.nx + w.vy * h.ny + w.vz * h.nz);
      if (into > 0) {
        const hop = into > 1.15 ? k.bounce * into : 0;
        if (hop) w.bounce = this.tick;
        w.vx += h.nx * (into + hop); w.vy += h.ny * (into + hop); w.vz += h.nz * (into + hop);
        // I = mr²/2. A third of the work of gravity goes into spinning a solid disc.
        const push = 9.81 * h.ny * dt / 3;
        w.vx -= push * h.nx; w.vy += push * (1 / h.ny - h.ny); w.vz -= push * h.nz;
      }
      const drag = 1 - (.026 + .11 * flat) * dt;
      w.vx *= drag - .9 * dt; w.vy *= drag; w.vz *= drag;
    }
    const speed = Math.sqrt(w.vx * w.vx + w.vy * w.vy + w.vz * w.vz);
    w.spin += dt * speed * (1 - .78 * flat) / r;
    w.lean += dt * 11 * ((w.side ? 1.52 * w.side : .16 * dsin(.69 * w.spin + w.number) + .08 * w.vx) - w.lean);
    if (w.z >= 12) { w.z = 12; w.caught = 0; w.vx = w.vy = w.vz = 0; }
  }
}

function collide(a: Wheel, b: Wheel) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d2 = dx * dx + dy * dy + dz * dz;
  const ka = CHEESES[a.kind], kb = CHEESES[b.kind], r = ka.radius + kb.radius;
  if (d2 >= r * r || d2 < 1e-8) return;
  const closing = (a.vx - b.vx) * dx + (a.vy - b.vy) * dy + (a.vz - b.vz) * dz;
  if (closing <= 0) return;
  const hit = 1.54 * closing / (d2 * (ka.kg + kb.kg)), pa = hit * kb.kg, pb = hit * ka.kg;
  a.vx -= pa * dx; a.vy -= pa * dy; a.vz -= pa * dz;
  b.vx += pb * dx; b.vy += pb * dy; b.vz += pb * dz;
  if (Math.abs(pa * dx) > 2.1) a.side = Math.sign(-dx);
  if (Math.abs(pb * dx) > 2.1) b.side = Math.sign(dx);
}

export class CheeseRun {
  private race = new Race();
  readonly live: Field;
  private film: Field;
  constructor(private hill: Hill, ground: Ground) {
    this.live = new Field(hill, ground, this.race); this.film = new Field(hill, ground, this.race);
  }
  reset(row: number) {
    this.race.row = row % rows.length; this.race.stop = Infinity; this.race.hit = this.race.when = -1;
    this.live.reset(); this.film.reset();
  }
  step(s: number, ended: boolean) {
    if ((ended || s > this.hill.length - 38) && this.race.stop === Infinity) this.race.stop = this.live.tick + 1;
    this.live.step();
  }
  show(seconds?: number): CheeseFrame {
    if (seconds === undefined) return this.live;
    const frame = Math.min(this.live.tick, Math.round(seconds * 120));
    if (frame < this.film.tick) this.film.reset();
    while (this.film.tick < frame) this.film.step();
    return this.film;
  }
  /** Take the nearest point on the wheelbase, including a lifted front tyre. */
  meet(car: VehicleState) {
    const front = car.wheels[0], back = car.wheels[2];
    for (const w of this.live.wheels) {
      if (w.number < 0 || w.age <= 0 || w.caught >= 0 || Math.abs(w.z - car.pos[2]) > 3) continue;
      const k = CHEESES[w.kind], length = front.pz - back.pz, f = length === 0 ? .5 : clamp((w.z - back.pz) / length, 0, 1);
      const dx = w.x - back.px - f * (front.px - back.px), dy = w.y - back.py - f * (front.py - back.py), dz = w.z - back.pz - f * (front.pz - back.pz);
      if (Math.abs(dx) > .31 + k.width + .55 * k.radius * Math.abs(dsin(w.lean)) || Math.abs(dz) > k.radius + .22 || dy < -k.radius || dy > k.radius + 1.46) continue;
      this.race.when = this.live.tick; this.race.hit = w.number; this.live.strike(w);
      return w;
    }
    return null;
  }
}
