/**
 * The other player's car, as smooth as one's own.
 *
 * Its poses arrive some forty to a hundred times a second, each stamped with the moment it was true on the common clock. Between two of them we
 * blend, a little in the past so that there nearly always is a next one; from there the car is carried forward to now with its own speed and turn.
 * In 45 milliseconds a car changes its speed very little, so the guess is a centimetre or two out, while showing the past would put a fast car a
 * metre and a half behind where it really is: too much for driving side by side.
 */
import type { Quat, SimEvent, VehicleState } from '../contracts.ts';
import { clamp } from '../shared/mathx.ts';
import { copyCar, interpolateCar, vehicleState } from '../game/pose.ts';
import { readPose, Signal, type PoseHead } from './wire.ts';

const KEPT = 48, /** one more, so that what comes can be read before it is taken */ SLOTS = KEPT + 1;
/** how far in the past we blend, ms */
const PAST = 45;
/** a car we have heard nothing of for this long stands still, ms */
const LOST = 400;
interface Slot { head: PoseHead; car: VehicleState }

/** seconds of the race at which a car first reached each metre of the road */
export class Passes {
  private times = new Float32Array(0);
  private front = -1;
  clear(metres: number): void { this.times = new Float32Array(Math.max(0, Math.ceil(metres) + 1)); this.front = -1; }
  pass(s: number, time: number): void { while (this.front < Math.floor(s) && this.front + 1 < this.times.length) this.times[++this.front] = time; }
  /** NaN if it has not been there */
  at(s: number): number { const i = Math.floor(s); return i < 0 || i >= this.front ? NaN : this.times[i] + (this.times[i + 1] - this.times[i]) * (s - i); }
}

export class Rival {
  /** as it is now; valid while `seen` */
  readonly car = vehicleState();
  seen = false;
  /** it was put somewhere else since the last picture */
  jumped = false;
  /** ms since the newest news */
  age = Infinity;
  /** ms since the moment its speed was measured: a guess carries the place on, not the speed */
  lag = 0;
  signals = 0;
  /** what happened to it since the last picture */
  readonly events: SimEvent[] = [];
  private readonly heard: SimEvent[] = [];
  private readonly ring: Slot[] = Array.from({ length: SLOTS }, () => ({ head: { at: 0, race: 0, signals: 0, jump: 0, no: 0 }, car: vehicleState() }));
  /** slots in order of time: `count` of them, the newest at `last` */
  private last = -1;
  private count = 0;
  private shown = -1;
  private readonly passes = new Passes();

  /** forget everything: a new race over so many metres */
  clear(metres = 0): void {
    this.last = this.shown = -1; this.count = 0; this.seen = this.jumped = false; this.age = Infinity; this.signals = 0;
    this.events.length = this.heard.length = 0;
    this.passes.clear(metres);
  }

  hear(event: SimEvent): void { if (this.heard.length < 64) this.heard.push(event); }

  /** bytes from the line; `race` is the one we are driving, `go` its start on the common clock */
  take(bytes: ArrayBuffer, race: number, go: number): boolean {
    const { ring, last } = this, free = (last + 1) % SLOTS, slot = ring[free]; let k = 0;
    if (!readPose(bytes, slot.head, slot.car) || slot.head.race !== (race & 0xffff)) return false;
    if (this.count) {
      const newest = ring[last].head, newer = (slot.head.no - newest.no) << 16 >> 16 > 0, back = newest.at - slot.head.at;
      if (newer) { if (back > 250) this.count = 0; /* the other computer has set its clock right, and what it said before was wrong */ else if (back >= 0) return false; }
      else { // overtaken on the way, or twice: it goes where it belongs in time
        if (back <= 0) return false; const at = (n: number) => ring[(last + SLOTS - n) % SLOTS].head.at;
        while (k < this.count && at(k) > slot.head.at) k++;
        if (k === this.count ? k === KEPT : at(k) === slot.head.at) return false;
        for (let n = 0; n < k; n++) ring[(free + SLOTS - n) % SLOTS] = ring[(last + SLOTS - n) % SLOTS]; ring[(free + SLOTS - k) % SLOTS] = slot;
      }
    }
    this.last = free; this.count = Math.min(KEPT, this.count + 1);
    if (go && slot.head.at >= go) this.passes.pass(slot.car.s, (slot.head.at - go) / 1000);
    return true;
  }

  /** seconds of the race at which it was there; NaN if it has not been */
  at(s: number): number { return this.passes.at(s); }

  /** once per picture. `height` gives the ground, so that the guess follows the road over a crest */
  update(now: number, height?: (x: number, z: number) => number): void {
    this.events.length = 0; this.jumped = false;
    if (!this.count) { this.seen = false; return; }
    const newest = this.ring[this.last]; this.age = now - newest.head.at; this.signals = newest.head.signals;
    for (const e of this.heard) this.events.push(e); this.heard.length = 0;
    const want = now - PAST; let b = this.last, k = 0;
    while (k < this.count - 1 && this.ring[(b + SLOTS - 1) % SLOTS].head.at > want) { b = (b + SLOTS - 1) % SLOTS; k++; }
    const B = this.ring[b], A = this.ring[(b + SLOTS - 1) % SLOTS];
    let from: number;
    if (k >= this.count - 1 || B.head.at <= want || A.head.jump !== B.head.jump) { // nothing before it, nothing after it, or it was lifted from one place to the other in between
      const S = A.head.jump !== B.head.jump && k < this.count - 1 && B.head.at > want ? A : B; copyCar(this.car, S.car); from = S.head.at;
    } else { interpolateCar(this.car, A.car, B.car, clamp((want - A.head.at) / (B.head.at - A.head.at), 0, 1)); from = want; }
    const jump = from === A.head.at && this.count > 1 ? A.head.jump : B.head.jump;
    this.jumped = !this.seen || jump !== this.shown; this.shown = jump; this.seen = true;
    this.lag = now - from; if (this.age > LOST) { still(this.car); return; }
    ahead(this.car, Math.min(now - from, 200) / 1000, height);
  }
  get horn(): boolean { return this.seen && this.age < LOST && !!(this.signals & Signal.Horn); }
}

/** carries a car on by its own speed and turn */
export function ahead(car: VehicleState, dt: number, height?: (x: number, z: number) => number): void {
  if (dt <= 0) return;
  const { pos, vel, angVel, quat } = car, dx = vel[0] * dt, dz = vel[2] * dt, down = car.wheels.some(w => w.contact);
  // on its wheels it follows the ground; in the air it falls
  const dy = down && height ? height(pos[0] + dx, pos[2] + dz) - height(pos[0], pos[2]) : vel[1] * dt - (down ? 0 : 4.9 * dt * dt);
  pos[0] += dx; pos[1] += dy; pos[2] += dz;
  const wx = angVel[0] * dt / 2, wy = angVel[1] * dt / 2, wz = angVel[2] * dt / 2, [x, y, z, w] = quat;
  const q: Quat = [x + wx * w + wy * z - wz * y, y + wy * w + wz * x - wx * z, z + wz * w + wx * y - wy * x, w - wx * x - wy * y - wz * z];
  const n = 1 / Math.hypot(...q); for (let i = 0; i < 4; i++) quat[i] = q[i] * n;
  for (const o of car.wheels) { o.spin += o.spinRate * dt; o.px += dx; o.py += dy; o.pz += dz; }
}
function still(car: VehicleState): void {
  car.vel.fill(0); car.angVel.fill(0); car.speed = car.throttle = 0;
  for (const w of car.wheels) w.spinRate = w.slipLong = w.slipLat = 0;
}
