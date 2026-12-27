import type { CarPose, Quat, SimEvent, SurfaceId, VehicleState, WheelState } from '../contracts.ts';
import { SETTINGS } from '../sim/aero.ts';
import { clamp, lerp } from '../shared/mathx.ts';

const wheel = (): WheelState => ({ steer: 0, spin: 0, spinRate: 0, travel: 0, contact: false, surface: 0, wet: 0, load: 0, slipLong: 0, slipLat: 0, px: 0, py: 0, pz: 0 });
export function vehicleState(): VehicleState {
  return {
    pos: [0, 0, 0], quat: [0, 0, 0, 1], vel: [0, 0, 0], angVel: [0, 0, 0],
    wheels: [wheel(), wheel(), wheel(), wheel()], speed: 0, rpm: 0, throttle: 0, brake: 0, handbrake: 0,
    boost: 0, limiter: false, gear: 1, shifting: false, airTime: 0, upsideDown: false, handwheel: 0, s: 0, d: 0,
  };
}

const values = ['speed', 'rpm', 'throttle', 'brake', 'handbrake', 'boost', 'airTime', 'handwheel', 's', 'd'] as const;
const wheelValues = ['steer', 'spin', 'spinRate', 'travel', 'wet', 'load', 'slipLong', 'slipLat', 'px', 'py', 'pz'] as const;
const vectors = ['pos', 'vel', 'angVel'] as const;

export function blendRotation(out: Quat, a: Quat, b: Quat, t: number): void {
  const sign = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
  const x = lerp(a[0], b[0] * sign, t), y = lerp(a[1], b[1] * sign, t);
  const z = lerp(a[2], b[2] * sign, t), w = lerp(a[3], b[3] * sign, t);
  const inv = 1 / (Math.hypot(x, y, z, w) || 1);
  out[0] = x * inv; out[1] = y * inv; out[2] = z * inv; out[3] = w * inv;
}

/** an electric car that lets go of the pedal slows down as if it braked: whoever is behind must see it */
export const recharging = (car: VehicleState): boolean => (car.power ?? 0) < -0.35;

function shedFrom(out: VehicleState, from: VehicleState): void { if (!from.shed) out.shed = undefined; else { const own = out.shed ??= [0, 0, 0, 0]; for (let i = 0; i < 4; i++) own[i] = from.shed[i]!; } }

export function interpolateCar(out: VehicleState, a: VehicleState, b: VehicleState, t: number): void {
  const discrete = t < 0.5 ? a : b;
  for (const v of vectors) for (let i = 0; i < 3; i++) out[v][i] = lerp(a[v][i], b[v][i], t);
  blendRotation(out.quat, a.quat, b.quat, t);
  for (const key of values) out[key] = lerp(a[key], b[key], t);
  out.gear = discrete.gear; out.limiter = discrete.limiter; out.shifting = discrete.shifting;
  out.upsideDown = discrete.upsideDown; out.blade = discrete.blade; out.fan = discrete.fan; out.power = a.power === undefined || b.power === undefined ? discrete.power : lerp(a.power, b.power, t);
  if (!a.shed || !b.shed) shedFrom(out, discrete); else { const own = out.shed ??= [0, 0, 0, 0]; for (let i = 0; i < 4; i++) own[i] = lerp(a.shed[i]!, b.shed[i]!, t); }
  for (let i = 0; i < 4; i++) {
    const o = out.wheels[i], wa = a.wheels[i], wb = b.wheels[i], wd = discrete.wheels[i];
    for (const key of wheelValues) o[key] = lerp(wa[key], wb[key], t);
    o.surface = wd.surface; o.contact = wd.contact;
  }
}

export function copyCar(out: VehicleState, from: VehicleState): void {
  for (const v of vectors) for (let i = 0; i < 3; i++) out[v][i] = from[v][i];
  for (let i = 0; i < 4; i++) out.quat[i] = from.quat[i];
  for (const key of values) out[key] = from[key];
  out.gear = from.gear; out.limiter = from.limiter; out.shifting = from.shifting; out.upsideDown = from.upsideDown; out.joker = from.joker; out.blade = from.blade; out.fan = from.fan; out.power = from.power; shedFrom(out, from);
  for (let i = 0; i < 4; i++) {
    const o = out.wheels[i], w = from.wheels[i];
    for (const key of wheelValues) o[key] = w[key];
    o.surface = w.surface; o.contact = w.contact;
  }
}

/** all that VehicleState.fan can be, by its number on the tape */
const FANS: readonly (number | undefined)[] = [undefined, 0, ...SETTINGS];
/** a car's state as plain numbers */
export const CAR_FLOATS = 13 + values.length + 2 + 4 + (wheelValues.length + 2) * 4;
export function packCar(out: Float32Array, at: number, car: VehicleState): void {
  for (const v of vectors) for (let i = 0; i < 3; i++) out[at++] = car[v][i];
  for (let i = 0; i < 4; i++) out[at++] = car.quat[i];
  for (const key of values) out[at++] = car[key];
  out[at++] = car.gear; out[at++] = Number(car.limiter) | (Number(car.shifting) << 1) | (Number(car.upsideDown) << 2) | (car.power === undefined ? 0 : 8 | Math.round((clamp(car.power, -1, 1) + 1) * 1000) << 4) | (car.blade === undefined ? 0 : car.blade ? 3 << 15 : 1 << 15) | FANS.indexOf(car.fan) << 17 | (car.shed ? 1 << 20 : 0); // an electric car's power rides along with the flags, and above it the blade and the fans
  for (let i = 0; i < 4; i++) out[at++] = car.shed?.[i] ?? 0;
  for (let i = 0; i < 4; i++) {
    const w = car.wheels[i];
    for (const key of wheelValues) out[at++] = w[key];
    out[at++] = w.surface; out[at++] = Number(w.contact);
  }
}
export function unpackCar(data: Float32Array, at: number, out: VehicleState): void {
  for (const v of vectors) for (let i = 0; i < 3; i++) out[v][i] = data[at++];
  for (let i = 0; i < 4; i++) out.quat[i] = data[at++];
  for (const key of values) out[key] = data[at++];
  out.gear = data[at++];
  const flags = data[at++];
  out.limiter = !!(flags & 1); out.shifting = !!(flags & 2); out.upsideDown = !!(flags & 4); out.power = flags & 8 ? (flags >> 4 & 2047) / 1000 - 1 : undefined; out.blade = flags & 1 << 15 ? !!(flags & 1 << 16) : undefined; out.fan = FANS[flags >> 17 & 7];
  if (!(flags & 1 << 20)) out.shed = undefined; else { const own = out.shed ??= [0, 0, 0, 0]; for (let i = 0; i < 4; i++) own[i] = data[at + i]!; } at += 4;
  for (let i = 0; i < 4; i++) {
    const w = out.wheels[i];
    for (const key of wheelValues) w[key] = data[at++];
    w.surface = data[at++] as SurfaceId; w.contact = data[at++] !== 0;
  }
}
const stride = CAR_FLOATS;
export const REPLAY_HZ = 60;
const CHUNK_FRAMES = REPLAY_HZ * 60;

export class RunTape {
  private readonly frames: Float32Array[] = [];
  private readonly times: Float64Array[] = [];
  private readonly cuts: Uint8Array[] = [];
  private readonly a = vehicleState();
  private readonly b = vehicleState();
  readonly events: { time: number; event: SimEvent }[] = [];
  count = 0;
  duration = 0;

  clear(release = false): void {
    this.count = this.duration = 0;
    this.events.length = 0;
    if (release) this.frames.length = this.times.length = this.cuts.length = 0;
  }

  prepare(seconds: number): void {
    this.clear();
    const chunks = Math.max(1, Math.ceil(seconds * REPLAY_HZ / CHUNK_FRAMES));
    while (this.frames.length < chunks) this.allocate();
  }

  private allocate(): void {
    this.frames.push(new Float32Array(CHUNK_FRAMES * stride));
    this.times.push(new Float64Array(CHUNK_FRAMES));
    this.cuts.push(new Uint8Array(CHUNK_FRAMES));
  }

  push(car: VehicleState, time: number, cut = false): void {
    const chunk = Math.floor(this.count / CHUNK_FRAMES), slot = this.count % CHUNK_FRAMES;
    if (chunk === this.frames.length) this.allocate();
    const out = this.frames[chunk];
    this.times[chunk][slot] = this.duration = time;
    this.cuts[chunk][slot] = Number(cut);
    packCar(out, slot * stride, car);
    this.count++;
  }

  timeAt(frame: number): number {
    return this.times[Math.floor(frame / CHUNK_FRAMES)][frame % CHUNK_FRAMES];
  }

  read(index: number, out: VehicleState): void {
    unpackCar(this.frames[Math.floor(index / CHUNK_FRAMES)], (index % CHUNK_FRAMES) * stride, out);
  }

  sample(time: number, out: VehicleState): number {
    let a = 0, b = this.count - 1;
    while (a < b) {
      const mid = (a + b + 1) >>> 1;
      if (this.timeAt(mid) <= time) a = mid; else b = mid - 1;
    }
    this.read(a, this.a);
    b = Math.min(this.count - 1, a + 1);
    if (a === b || this.cuts[Math.floor(b / CHUNK_FRAMES)][b % CHUNK_FRAMES]) copyCar(out, this.a);
    else {
      this.read(b, this.b);
      interpolateCar(out, this.a, this.b, clamp((time - this.timeAt(a)) / (this.timeAt(b) - this.timeAt(a)), 0, 1));
    }
    return a;
  }

  cutAt(index: number): boolean {
    return !!this.cuts[Math.floor(index / CHUNK_FRAMES)][index % CHUNK_FRAMES];
  }
}

export function carPose(): CarPose {
  return { pos: [0, 0, 0], quat: [0, 0, 0, 1], wheels: [wheel(), wheel(), wheel(), wheel()] };
}
