/** The small parts every sound path is built from. */
import { Surface } from '../contracts';
import type { AudioFrame, Vec3, VehicleState } from '../contracts';

export const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));

export interface Loop {
  rate: AudioParam;
  level: AudioParam;
}

export function gain(ctx: BaseAudioContext, destination: AudioNode, level = 0): GainNode {
  const node = ctx.createGain();
  node.gain.value = level;
  node.connect(destination);
  return node;
}

export function filter(
  ctx: BaseAudioContext, destination: AudioNode, type: BiquadFilterType, hz: number, db = 0,
): BiquadFilterNode {
  const node = ctx.createBiquadFilter();
  node.type = type;
  node.frequency.value = hz;
  node.Q.value = 0.55;
  node.gain.value = db;
  node.connect(destination);
  return node;
}

export function level(param: AudioParam, value: number, time: number, ease = 0.045): void {
  param.setTargetAtTime(value, time, ease);
}

const targets = new WeakMap<AudioParam, number>();
/** the same, sixty times a second: what hardly changes is left alone */
export function steer(param: AudioParam, value: number, time: number, ease = 0.045, step = 0.003): void {
  const previous = targets.get(param);
  if (previous === value || (previous !== undefined && value !== 0 && Math.abs(previous - value) < step)) return;
  targets.set(param, value);
  level(param, value, time, ease);
}

/** -1 = left, 1 = right, seen from the camera */
export function panAt(pos: Vec3, camera: AudioFrame['camera'], distance: number): number {
  const { forward: f, up: u, pos: p } = camera;
  const rightX = f[1] * u[2] - f[2] * u[1];
  const rightY = f[2] * u[0] - f[0] * u[2];
  const rightZ = f[0] * u[1] - f[1] * u[0];
  return clamp(((pos[0] - p[0]) * rightX + (pos[1] - p[1]) * rightY +
    (pos[2] - p[2]) * rightZ) / Math.max(distance, 2), -1, 1);
}

const surfaceBed = [
  0, 0, 1, 0, 1, 2, 3, 4, 4, 4, 5, 5, 0, 3, 2, 3,
] as const;
/** what the tyres are heard on: fills in the strength of each of the `roadBeds`, returns how loose the ground is */
export function tyreNoise(car: VehicleState, out: Float32Array): number {
  const speed = Math.abs(car.speed);
  const wetSpeed = clamp(speed / 35, 0, 1.5);
  const speedWeight = Math.sqrt(clamp(speed / 40)) * clamp(speed / 3);
  let loose = 0;
  out.fill(0);
  for (let i = 0; i < car.wheels.length; i++) {
    const wheel = car.wheels[i];
    if (!wheel.contact || wheel.load <= 40) continue;
    const bed = surfaceBed[wheel.surface];
    const slip = clamp((Math.abs(wheel.slipLat) + Math.abs(wheel.slipLong) * 0.63) / 10);
    const weight = clamp(wheel.load / 3100, 0.15, 1.36) * 0.25;
    const rolling = speedWeight + slip * 0.65;
    out[bed] += weight * rolling;
    if (bed === 0 || bed === 1) loose += weight * (wheel.surface === Surface.LooseGravel ? 1 : 0.66) * (0.6 + slip);
    if (bed !== 3) out[3] += wetSpeed * weight * wheel.wet * 0.55;
    if (bed === 2 || bed === 3 || bed === 4) {
      const brakeChirp = car.brake * car.brake * clamp(speed / 24) * (bed === 4 ? 0.12 : 0.24);
      out[6] += weight * (slip * slip + brakeChirp) * speedWeight;
    }
  }
  return loose;
}

const meshRatio = [8.6, 0, 13.4, 10.4, 8.6, 7.2, 6.25, 5.55];
export const engineInput = () => ({ rpm: 1020, throttle: 0, boost: 0, gearHz: 0, limiter: 0, doppler: 1 });
/** what an engine is doing, as the engine sound wants it */
export function readEngine(car: VehicleState, revLimit: number, free: boolean, doppler: number, out: ReturnType<typeof engineInput>): void {
  const open = clamp(car.throttle);
  out.rpm = clamp(car.rpm, 650, revLimit * 1.055);
  out.throttle = car.shifting ? open * 0.13 : open;
  out.boost = free ? 0 : clamp(car.boost);
  out.gearHz = (car.shifting ? 0.31 : 1) * Math.abs(car.speed) * (meshRatio[car.gear + 1] ?? 0);
  out.limiter = car.limiter || car.rpm >= revLimit ? 1 : 0;
  out.doppler = doppler;
}
