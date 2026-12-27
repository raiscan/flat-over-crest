/**
 * What lies loose on a car: parcels on a roof rack that come off one by one the more it is knocked about, and turnips behind a cab that hop over every bump and get lost now and then. For the eye only: the
 * car weighs the same with and without them, and the air does not mind them either.
 *
 * They are parts of the car's model (`parcel_1`, `turnip_1`, docs/CARS.md). One that has come off flies and rolls in the world for a while and is drawn from there as long as it is near.
 */
import { Surface, type Ground, type GroundHit, type SimEvent, type Vec3, type VehicleState } from '../contracts.ts';
import type { Pose } from './tow.ts';

type Quat = [number, number, number, number];
interface Piece { name: string; at: Vec3; turn: Quat; turnip: boolean; /** where it is: in its place, in the air or on the road, or lost */ state: 'on' | 'off' | 'gone'; hop: number; up: number; pos: Vec3; vel: Vec3; quat: Quat; spin: Vec3; age: number; pose: Pose }

const GRAVITY = 9.81, /** the middle of a piece lies this high when it lies on the road */ LOW = 0.12, /** seconds until nobody looks any more */ LONG = 5, FAR = 60;
/** m/s of all knocks together that cost the first parcel, and every further one; what a turnip needs to go overboard */
const FIRST = 4, EACH = 6, OVER = 5.5;
const isCargo = (name: string): boolean => name.startsWith('parcel_') || name.startsWith('turnip_');

export class Cargo {
  private pieces: Piece[]; private knocks = 0; private wasUp = 0; private fresh = true; private lost = 0; private readonly hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: Surface.Gravel, wet: 0, s: 0, d: 0 };
  constructor(parts: readonly { name: string; at: ArrayLike<number>; turn: ArrayLike<number> }[]) {
    this.pieces = parts.filter(p => isCargo(p.name)).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })).map(p => { const at: Vec3 = [p.at[0]!, p.at[1]!, p.at[2]!], turn: Quat = [p.turn[0]!, p.turn[1]!, p.turn[2]!, p.turn[3]!]; return { name: p.name, at, turn, turnip: p.name[0] === 't', state: 'on' as const, hop: 0, up: 0, pos: [0, 0, 0] as Vec3, vel: [0, 0, 0] as Vec3, quat: [...turn] as Quat, spin: [0, 0, 0] as Vec3, age: 0, pose: { q: [...turn] as Quat, at: [...at] as Vec3 } }; });
  }
  static of(parts: readonly { name: string; at: ArrayLike<number>; turn: ArrayLike<number> }[]): Cargo | null { return parts.some(p => isCargo(p.name)) ? new Cargo(parts) : null; }
  /** how many are still in their place */
  get left(): number { return this.pieces.filter(p => p.state === 'on').length; }
  /** everything is loaded again */
  reset(): void { this.knocks = this.lost = 0; this.fresh = true; for (const p of this.pieces) { p.state = 'on'; p.hop = p.up = 0; this.rest(p); } }

  update(car: VehicleState, events: readonly SimEvent[], ground: Ground | null, dt: number): void {
    let jolt = 0; for (const e of events) if (e.type === 'impact') { this.knocks += e.speed; jolt = Math.max(jolt, e.speed); } else if (e.type === 'land') jolt = Math.max(jolt, e.speed * 0.8);
    if (dt <= 0) return; const pushed = this.fresh ? 0 : Math.max(-40, Math.min(40, (car.vel[1] - this.wasUp) / dt)); this.wasUp = car.vel[1]; this.fresh = false; let over = jolt > OVER;
    for (const p of this.pieces) {
      if (p.state === 'on' && !p.turnip && this.knocks > FIRST + EACH * this.lost) { this.lost++; this.release(p, car, 2.2); }
      if (p.state === 'on' && p.turnip && over && p.hop < 0.02 && (p.name.charCodeAt(7) + Math.floor(jolt * 10)) % 3 === 0) { over = false; this.release(p, car, 3.4); }
      if (p.state === 'on' && p.turnip) { // it is thrown up by whatever the car stops doing; every one a little differently
        const own = 1.5 + 0.3 * (p.name.charCodeAt(7) % 4); p.up += (-GRAVITY - own * pushed) * dt; if (jolt > 1.5 && p.hop <= 0) p.up = Math.max(p.up, Math.min(2.4, jolt * 0.22 * own)); p.hop += p.up * dt;
        if (p.hop <= 0) { p.hop = 0; p.up = p.up < -0.7 ? -0.34 * p.up : 0; } if (p.hop > 0.3) { p.hop = 0.3; p.up = Math.min(0, p.up); } this.rest(p);
      }
      if (p.state === 'off') this.fly(p, car, ground, dt);
    }
  }
  /** where it is, in the frame of the car; null: nothing to see */
  pose(name: string): Pose | null { for (const p of this.pieces) if (p.name === name) return p.state === 'gone' ? null : p.pose; return null; }

  private rest(p: Piece): void { const { at, q } = p.pose; at[0] = p.at[0]; at[1] = p.at[1] + p.hop; at[2] = p.at[2]; for (let i = 0; i < 4; i++) q[i] = p.turn[i]!; }
  /** off it goes: with the speed of the car, up and to one side */
  private release(p: Piece, car: VehicleState, up: number): void {
    const n = p.name.charCodeAt(7), side = n % 2 ? 1 : -1; rotate(car.quat, p.pose.at, p.pos); p.pos[0] += car.pos[0]; p.pos[1] += car.pos[1]; p.pos[2] += car.pos[2]; p.vel[0] = side * (0.7 + 0.3 * (n % 3)); p.vel[1] = up; p.vel[2] = 1.2; rotate(car.quat, p.vel, p.vel); for (let i = 0; i < 3; i++) p.vel[i] = p.vel[i]! + car.vel[i]!;
    multiply(car.quat, p.pose.q, p.quat); p.spin[0] = 3 + n % 4; p.spin[1] = side * 2; p.spin[2] = side * 4; p.age = 0; p.state = 'off';
  }
  private fly(p: Piece, car: VehicleState, ground: Ground | null, dt: number): void {
    const n = Math.max(1, Math.ceil(dt / 0.02)), h = Math.min(dt, 0.2) / n; p.age += dt;
    for (let i = 0; i < n; i++) {
      p.vel[1] -= GRAVITY * h; for (let k = 0; k < 3; k++) p.pos[k] = p.pos[k]! + p.vel[k]! * h; spin(p.quat, p.spin, h); if (!ground) continue; ground.sample(p.pos[0], p.pos[2], this.hit); const floor = this.hit.y + LOW; if (p.pos[1] >= floor) continue;
      p.pos[1] = floor; const keep = p.turnip ? 0.82 : 0.58; p.vel[1] = p.vel[1] < -0.8 ? -0.36 * p.vel[1] : 0; p.vel[0] *= keep; p.vel[2] *= keep; for (let k = 0; k < 3; k++) p.spin[k] = p.spin[k]! * (p.turnip ? 0.9 : 0.55);
    }
    const x = p.pos[0] - car.pos[0], y = p.pos[1] - car.pos[1], z = p.pos[2] - car.pos[2]; if (p.age > LONG || x * x + y * y + z * z > FAR * FAR || !ground && p.age > 1.2) { p.state = 'gone'; return; }
    const { at, q } = p.pose; at[0] = x; at[1] = y; at[2] = z; back(car.quat, INVERSE); rotate(INVERSE, at, at); multiply(INVERSE, p.quat, q);
  }
}

const INVERSE: Quat = [0, 0, 0, 1];
const back = (q: ArrayLike<number>, out: Quat): void => { out[0] = -q[0]!; out[1] = -q[1]!; out[2] = -q[2]!; out[3] = q[3]!; };
function rotate(q: ArrayLike<number>, v: ArrayLike<number>, out: Vec3): void {
  const x = q[0]!, y = q[1]!, z = q[2]!, w = q[3]!, a = v[0]!, b = v[1]!, c = v[2]!, tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a); out[0] = a + w * tx + y * tz - z * ty; out[1] = b + w * ty + z * tx - x * tz; out[2] = c + w * tz + x * ty - y * tx;
}
function multiply(a: ArrayLike<number>, b: ArrayLike<number>, out: Quat): void {
  const ax = a[0]!, ay = a[1]!, az = a[2]!, aw = a[3]!, bx = b[0]!, by = b[1]!, bz = b[2]!, bw = b[3]!; out[0] = aw * bx + bw * ax + ay * bz - az * by; out[1] = aw * by + bw * ay + az * bx - ax * bz; out[2] = aw * bz + bw * az + ax * by - ay * bx; out[3] = aw * bw - ax * bx - ay * by - az * bz;
}
/** turns on for a moment, about axes of the world */
function spin(q: Quat, s: Vec3, h: number): void {
  const x = q[0], y = q[1], z = q[2], w = q[3], a = s[0] * h * 0.5, b = s[1] * h * 0.5, c = s[2] * h * 0.5; q[0] = x + a * w + b * z - c * y; q[1] = y + b * w + c * x - a * z; q[2] = z + c * w + a * y - b * x; q[3] = w - a * x - b * y - c * z; const l = 1 / Math.hypot(q[0], q[1], q[2], q[3]); for (let i = 0; i < 4; i++) q[i]! *= l;
}
