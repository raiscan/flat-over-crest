/** One step for every step of the bike, including the six seconds after a fall. */
import { Surface, type SimEvent, type Ground, type GroundHit, type VehicleState } from '../contracts.ts';
import { CHEESES, FLAG, RUNNERS, RACK, Wheel, type Cheese, type CheeseFrame } from '../shared/cheese.ts';
import type { Hill } from '../shared/climb.ts';
import { clamp, smoothstep } from '../shared/mathx.ts';
import { datan, dcos, dsin } from '../stage/dmath.ts';

const empty = new Wheel();
const ready = 156;
// Two people to a station. The first six wheels are already on the skyline. The next pair walk theirs up.
// On top of the rib a finger's breadth decides which gully a wheel will find.
const rows: [number, Cheese][][] = [
  [[0, 'round'], [-6, 'skip'], [6.015, 'skip'], [-11, 'round'], [10.76, 'blue'], [-13.07, 'blue'], [-3, 'round'], [8.5, 'round'], [-8.5, 'soft'], [0, 'giant'], [-6, 'round']],
  [[-6, 'round'], [0, 'round'], [11, 'round'], [6.015, 'skip'], [-11.25, 'round'], [3, 'blue'], [-8.5, 'round'], [8.5, 'round'], [-3, 'round'], [0, 'giant'], [-6, 'soft']],
  [[6.03, 'skip'], [-11, 'round'], [0, 'giant'], [-6, 'round'], [11, 'round'], [-13.07, 'blue'], [8.5, 'skip'], [-3, 'round'], [-8.5, 'skip'], [0, 'soft'], [6, 'blue']],
];

/** The only decisions a replay needs. The gate opens when the rider goes, the last push is called off well before the lip. */
class Race {
  row = 0;
  bearing = 0;
  stop = Infinity;
  // Six to begin with, then one every 118 steps for at most 65 seconds.
  readonly hits = new Int32Array(80);
  help = 0;
  down = false;
  finish = Infinity;
  winner = -1;
  keeper = -9;
  spot = 0;
  side = 1;
}

/** The film has its own wheels so winding it backwards can never change the last frame of the real ride. */
class Field implements CheeseFrame {
  readonly wheels = Array.from({ length: RACK }, () => new Wheel());
  private readonly soil: GroundHit = { nx: 0, ny: 1, nz: 0, y: 0, s: 0, d: 0, surface: Surface.Grass, wet: 0 };
  private next = 0;
  get down() { return this.race.down; }
  get finish() { return this.race.finish; }
  get winner() { return this.tick < this.race.finish ? -1 : this.race.winner; }
  get side() { return this.race.side; }
  get keeper() { return this.tick < this.finish ? -9 : this.race.keeper; }
  tick = 0;
  hit = -1; when = -1; smell = -1;
  x = 0; y = 0; z = 0;
  constructor(private hill: Hill, private ground: Ground, private race: Race) {}

  reset() {
    this.tick = this.next = this.x = this.y = this.z = 0; this.hit = this.when = this.smell = -1;
    for (const w of this.wheels) Object.assign(w, empty);
    this.lineUp();
  }

  private lineUp() {
    if (this.down) {
      if (!this.tick) for (let i = 0; i < RUNNERS.length; i++) {
        const w = this.wheels[i], entry = RUNNERS[i];
        w.number = i; w.kind = entry[1]; w.x = entry[0]; w.age = -FLAG;
        w.z = -this.hill.length; w.y = this.hill.rise + 1.65;
      }
      return;
    }
    const row = rows[this.race.row];
    while (this.next < 6 || 16 + (this.next - 6) * 118 <= this.tick) {
      const n = this.next++, w = this.wheels[n % RACK];
      if (w.number >= 0) continue;
      // In the first six the middle station has number 0, 1 or 2, one for each row.
      const start = row[n % row.length], lead = n === this.race.row;
      // Nobody can be handed a second wheel while still holding the first.
      let busy = false;
      for (let i = 0; i < RACK; i++) {
        const other = this.wheels[i];
        if (other.number >= 0 && other.age < 25 && Math.abs(other.x - start[0]) < 1) { busy = true; break; }
      }
      if (busy) continue;
      const wait = lead ? 0 : 144 + (n < 5 ? 25 * n : 0);
      w.number = n; w.kind = lead ? 'giant' : start[1]; w.age = -ready - wait - Math.round(206 * this.race.help);
      w.x = start[0]; w.z = -this.hill.length - (n < 6 ? 0 : 3.2);
      w.y = this.hill.rise + (n < 6 ? 1.65 : CHEESES[w.kind].radius);
      w.touching = false; w.split = w.caught = -1; w.catcher = -9; w.catchX = 0;
      w.vx = w.vy = w.vz = w.spin = w.lean = w.bounce = w.side = w.home = 0;
    }
  }

  step() {
    this.tick++;
    for (let i = 0; i < RACK; i++) {
      const w = this.wheels[i];
      if (w.number < 0) continue;
      if (w.age < 0 && this.tick >= this.race.stop) {
        // Leave the brow clear. Carry any unthrown wheels back to the table.
        w.z = Math.max(-this.hill.length - 14, w.z - .027);
        w.y += (this.hill.rise + CHEESES[w.kind].radius - w.y) * .04;
        continue;
      }
      w.age++;
      if (w.age <= 0) {
        const r = CHEESES[w.kind].radius, lift = this.down || w.number < 6 ? 1 : smoothstep(-156, -68, w.age);
        w.z = -this.hill.length - 3.2 * (1 - lift);
        w.y = this.hill.rise + r + lift * (1 - smoothstep(-66, 0, w.age)) * (1.65 - r);
        if (!w.age) w.vz = CHEESES[w.kind].push;
      } else if (w.split >= 0) {
        if (this.tick - w.split > 120) w.number = -1;
        else { w.lean += (1.57 - w.lean) * .19; w.y += .13 * (this.ground.height(w.x, w.z) - w.y); }
      } else if (w.caught >= 0) {
        if (++w.caught > 100 && !this.down) { w.number = -1; continue; }
        const lift = smoothstep(0, 52, w.caught);
        w.y = this.ground.height(w.x, w.z) + CHEESES[w.kind].radius + lift * 1.55;
        w.lean *= .93;
        w.x = w.catchX + lift * (w.catcher * 2.35 - w.catchX);
        // The live race is scored after the wheels move. A replay already knows who won.
        if (this.down && this.tick > this.finish) {
          const winner = this.winner === w.number, walk = smoothstep(33, 267, Math.min(this.tick - this.finish, w.caught + 33));
          // Carry it across behind the rider before stepping forward for the picture.
          const out = smoothstep(130, 267, Math.min(this.tick - this.finish, w.caught + 33));
          w.z = 12 + (winner ? -3.25 * out : 3.6 * walk);
          if (winner) {
            w.x += smoothstep(0, .76, walk) * (this.race.spot - w.x);
            w.y -= 1.52 * walk; w.lean = .14 * walk;
          }
        }
      } else this.roll(w);
    }
    for (let i = 0; i < RACK; i++) {
      const a = this.wheels[i];
      if (a.number < 0 || a.age <= 0 || a.caught >= 0 || a.split >= 0) continue;
      for (let j = 0; j < i; j++) {
        const b = this.wheels[j];
        if (b.number >= 0 && b.age > 0 && b.caught < 0 && b.split < 0) collide(a, b);
      }
    }
    if (this.tick < this.race.stop) this.lineUp();
    for (let i = 0; i < RACK; i++) {
      const w = this.wheels[i];
      if (w.number >= 0 && this.race.hits[w.number] === this.tick) this.strike(w);
    }
  }

  strike(w: Wheel) {
    this.x = w.x; this.y = w.y; this.z = w.z;
    if (w.kind === 'soft') { this.smell = w.split = this.tick; return; }
    this.hit = w.number; this.when = this.tick;
    w.vy += 3.4; w.vz *= .51; w.vx += w.x < 0 ? -1.6 : 1.6;
    w.side = w.vx < 0 ? -1 : 1;
  }

  private roll(w: Wheel) {
    const k = CHEESES[w.kind], r = k.radius, dt = (1 - .24 * this.race.help) / 120;
    w.vy -= 9.81 * dt;
    w.x += w.vx * dt; w.y += w.vy * dt; w.z += w.vz * dt;
    // The bank under the side hedge tips a wheel struck square on. A glancing blow turns it back.
    const side = Math.sign(w.x), space = this.hill.width - .65 - k.width;
    if (Math.abs(w.x) > space && side * w.vx > 0) {
      w.x = side * space;
      if (Math.abs(w.vx) > 2.9) w.side = side;
      w.vx *= -.43; w.vz *= .94;
    }
    const h = this.ground.sample(w.x, w.z, this.soil);
    const flat = Math.abs(dsin(w.lean)), reach = r * dcos(w.lean) + k.width * flat;
    const depth = reach - (w.y - h.y) * h.ny;
    w.touching = depth > -.055;
    if (depth > 0) {
      w.x += depth * h.nx; w.y += depth * h.ny; w.z += depth * h.nz;
      const into = -(w.vx * h.nx + w.vy * h.ny + w.vz * h.nz);
      if (into > 0) {
        const skip = w.kind === 'skip' && this.tick - w.bounce > 61 && w.vz > 9 && w.z < -39;
        const hop = skip ? 1.46 + k.bounce * Math.min(1.5, into) : into > 1.15 ? Math.min(2.9, k.bounce * into) : 0;
        if (hop) {
          w.bounce = this.tick;
          if (w.kind === 'skip') { w.vz *= .93; w.vy *= .93; }
        }
        w.vx += h.nx * (into + hop); w.vy += h.ny * (into + hop); w.vz += h.nz * (into + hop);
        // I = mr²/2. A third of the work of gravity goes into spinning a solid disc.
        const push = 9.81 * h.ny * dt * (w.kind === 'giant' ? .085 : 1 / 3);
        w.vx -= push * h.nx; w.vy += push * (1 / h.ny - h.ny); w.vz -= push * h.nz;
      }
      if (w.kind === 'blue') w.vx += 4.1 * dt * dcos(w.spin * .158 + w.number);
      if (w.kind === 'skip' && w.z > -46 && !w.side) w.side = w.vx < 0 ? -1 : 1;
      const drag = 1 - (k.drag + .21 * flat) * dt;
      w.vx *= drag - .9 * dt; w.vy *= drag; w.vz *= drag;
    }
    // The first pair put a bend on the big one. It comes round onto the line chosen at the gate.
    if (!this.down && w.number === this.race.row && !w.side) {
      const across = -w.z * this.race.bearing * (1 - smoothstep(76, this.hill.length, -w.z));
      w.vx += (across - w.x) / dt; w.x = across;
    }
    const speed = Math.sqrt(w.vx * w.vx + w.vy * w.vy + w.vz * w.vz);
    w.spin += dt * speed * (1 - .78 * flat) / r;
    w.lean += dt * 11 * ((w.side ? 1.52 * w.side : .16 * dsin(.69 * w.spin + w.number) + .08 * w.vx) - w.lean);
    if (w.kind === 'soft' && w.z > -31 && depth > 0) w.split = this.tick;
    if (this.down && !w.home && w.z >= 0 && w.vz > 0) w.home = this.tick - clamp(w.z / (w.vz * dt), 0, 1);
    if (w.z > -17 && w.catcher === -9) w.catcher = this.freeShirt(w.x);
    if (w.z >= 12) { w.z = 12; w.catchX = w.x; w.caught = 0; w.vx = w.vy = w.vz = 0; }
  }

  freeShirt(x: number) {
    let busy = this.tick > this.finish ? 1 << (this.keeper + 7) : 0, best = Infinity, shirt = -9;
    for (let i = 0; i < RACK; i++) {
      const other = this.wheels[i];
      if (other.number >= 0 && other.catcher !== -9) busy |= 1 << (other.catcher + 7);
    }
    for (let i = -7; i <= 7; i++) {
      const gap = Math.abs(x - i * 2.35);
      if (gap < best && !(busy & (1 << (i + 7)))) { shirt = i; best = gap; }
    }
    return shirt;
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

/** A slow bike can plod over the grass-covered stonework. A fast one leaves the ground
 * with the speed and slope of the last wheelbase and has to wait for the face to catch up. */
class Jump {
  across = 0;
  up = 0;
  pitch = 0;
  y = 0;
  land(floor: number, slope: number, g: number, car: VehicleState, events: SimEvent[]) {
    const dt = 1 / 120;
    this.up -= g * dt; this.y += this.up * dt;
    car.speed = Math.sqrt(this.up * this.up + this.across * this.across);
    const gap = this.y - floor;
    if (gap <= 0) {
      const speed = this.across * dsin(slope) - this.up * dcos(slope);
      if (speed > 1) events.push({ type: 'land', speed });
      this.across = car.airTime = 0;
      this.pitch = slope;
      return 0;
    }
    this.pitch += (datan(this.up / this.across) - this.pitch) * .15;
    car.airTime += dt;
    return gap;
  }
}

export class CheeseRun {
  readonly jump = new Jump();
  /** Leave the ground if it falls away faster than gravity and the reach of both springs.
   * Look back one wheelbase for the take-off angle and one forward for the landing. */
  takeOff(car: VehicleState, v: number, slope: number) {
    const j = this.jump;
    if (j.across) return j;
    if (v < 6) return;
    const back = car.wheels[2], front = car.wheels[0], dx = front.px - back.px, dz = front.pz - back.pz;
    const span = Math.sqrt(dx * dx + dz * dz), floor = this.ground.height(back.px, back.pz);
    const rise = floor - this.ground.height(back.px - dx, back.pz - dz);
    const time2 = (span * span + rise * rise) / (v * v);
    if (rise - span * dsin(slope) / dcos(slope) < .26 + 4.905 * time2) return;
    const t = Math.sqrt(time2);
    j.across = span / t; j.up = rise / t;
    j.y = floor; j.pitch = slope;
    return j;
  }

  private race = new Race();
  readonly live: Field;
  private film: Field;
  constructor(private hill: Hill, private ground: Ground) {
    this.live = new Field(hill, ground, this.race); this.film = new Field(hill, ground, this.race);
  }
  reset(row: number, down = false) {
    this.race.down = down; this.race.finish = Infinity; this.race.winner = -1; this.race.keeper = -9; this.race.side = 1;
    this.jump.across = 0;
    this.race.row = row % rows.length; this.race.bearing = 0; this.race.stop = Infinity; this.race.hits.fill(-1); this.race.help = 0;
    this.live.reset(); this.film.reset();
  }
  /** One glance at the gate, before the push. Live ride and film share this bearing. */
  aim(line: number) { this.race.bearing = clamp(line, -.138, .138); }
  finish(winner: number, x: number) {
    this.race.finish = this.live.tick; this.race.winner = winner;
    this.race.side = x > 8 ? -1 : 1;
    this.race.spot = x + 2.4 * this.race.side;
    this.race.keeper = this.live.freeShirt(x - this.race.side * 1.32);
  }
  step(s: number, ended: boolean, help = 0) {
    if (!this.live.tick && help !== this.race.help) { this.race.help = help; this.live.reset(); this.film.reset(); }
    if (!this.race.down && (ended || s > this.hill.length - 38) && this.race.stop === Infinity) this.race.stop = this.live.tick + 1;
    this.live.step();
  }
  show(seconds?: number): CheeseFrame {
    if (seconds === undefined) return this.live;
    const frame = Math.min(this.live.tick, Math.round(seconds * 120));
    if (frame < this.film.tick) this.film.reset();
    while (this.film.tick < frame) this.film.step();
    return this.film;
  }
  private readonly turf = { grip: 1, rolling: 1 };
  /** On the steep face the tyres roll more easily where the grass has been trodden flat. */
  turfAt(x: number, s: number) {
    const lane = Math.min(Math.abs(x), Math.abs(Math.abs(x) - 6), Math.abs(Math.abs(x) - 11));
    const tuft = smoothstep(.66, 2.1, lane);
    const rib = Math.max(0, 1 - Math.abs(x - 6) * .65);
    const high = smoothstep(39, 73, s);
    this.turf.grip = 1.46 - high * (.416 * tuft + .35 * rib);
    this.turf.rolling = 1 - .4 * (1 - tuft) * high;
    return this.turf;
  }
  /** A little early steering with full help. The rider can always overrule it. */
  steer(car: VehicleState, request: number, help: number) {
    if (!help || !request) return request;
    let soon = 1.84, turn = 0;
    for (const w of this.live.wheels) {
      if (w.number < 0 || w.age < 0 || w.caught >= 0 || w.split >= 0) continue;
      const t = (car.pos[2] - w.z) / Math.max(4, w.vz * (1 - .24 * this.race.help) - car.vel[2] + 2);
      if (t < 0 || t > soon) continue;
      const miss = car.d + t * car.vel[0] - w.x - t * w.vx * .63;
      const room = .99 + CHEESES[w.kind].width;
      if (Math.abs(miss) > room) continue;
      const side = Math.abs(car.d) > 12 ? -Math.sign(car.d) : miss < 0 ? -1 : 1;
      turn = side * Math.min(.76, (room - Math.abs(miss)) * 1.15); soon = t;
    }
    return clamp(request + turn * help * (1 - .82 * Math.abs(request)), -1, 1);
  }
  /** Take the nearest point on the wheelbase, including a lifted front tyre. */
  meet(car: VehicleState) {
    const front = car.wheels[0], back = car.wheels[2];
    for (const w of this.live.wheels) {
      if (w.number < 0 || this.race.hits[w.number] >= 0 || w.age <= 0 || w.caught >= 0 || w.split >= 0 || Math.abs(w.z - car.pos[2]) > 3) continue;
      const k = CHEESES[w.kind], length = front.pz - back.pz, f = length === 0 ? .5 : clamp((w.z - back.pz) / length, 0, 1);
      const dx = w.x - back.px - f * (front.px - back.px), dy = w.y - back.py - f * (front.py - back.py), dz = w.z - back.pz - f * (front.pz - back.pz);
      if (Math.abs(dx) > .31 + k.width + .55 * k.radius * Math.abs(dsin(w.lean)) || Math.abs(dz) > k.radius + .22 || dy < -k.radius || dy > k.radius + 1.46) continue;
      this.race.hits[w.number] = this.live.tick; this.live.strike(w);
      if (w.kind === 'soft') { car.speed *= .52; continue; }
      return w;
    }
    return null;
  }
}
