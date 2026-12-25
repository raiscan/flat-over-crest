import { CAR_SPEC } from '../../src/contracts';
import type { AudioFrame, CarId, SimEvent } from '../../src/contracts';
import { drive } from './demo';

export const pullSeconds = 4.4;
export const engineSeconds = pullSeconds * 2;
const lerp = (from: number, to: number, fraction: number) => from + (to - from) * fraction;

export function enginePull(id: CarId): {
  frame: AudioFrame;
  step: (time: number, stepSeconds: number) => SimEvent | undefined;
} {
  const frame = structuredClone(drive);
  const limit = CAR_SPEC[id].limit;
  const { car, camera } = frame;
  car.gear = 2;
  car.boost = 0;
  car.s = 0;
  frame.wind = 0.1;
  frame.rain = 0.13;
  frame.crowd = 0;
  frame.crowdDistance = 100;
  return {
    frame,
    step(time, dt) {
      const t = time % pullSeconds;
      const inside = time >= pullSeconds;
      const shift = t >= 1.58 && t < 1.69;
      const lift = t >= 2.58 && t < 3.52;
      const limiting = t >= 2.47 && t < 2.58;
      const before = car.gear;
      car.gear = t < 1.58 ? 2 : 3;
      car.shifting = shift;
      car.limiter = limiting;
      car.throttle = t < 0.14 ? 0.17 : shift ? 0.08 : lift ? 0.06 : t < 4.26 ? 0.97 : 0.25;
      const targetBoost = id === 'dorata' ? 0 : car.throttle * (id === 'trophee' ? 0.99 : 0.91);
      const spool = id === 'trophee' ? 3.7 : 5.6;
      car.boost += (targetBoost - car.boost) * Math.min(1, dt * (targetBoost >= car.boost ? spool : 7.4));
      if (t < 0.14) car.rpm = limit * 0.28;
      else if (t < 1.58) car.rpm = lerp(limit * 0.28, limit * 0.965, (t - 0.14) / 1.44);
      else if (shift) car.rpm = lerp(limit * 0.965, limit * 0.63, (t - 1.58) / 0.11);
      else if (t < 2.47) car.rpm = lerp(limit * 0.63, limit, (t - 1.69) / 0.78);
      else if (limiting) car.rpm = limit;
      else if (lift) car.rpm = lerp(limit, limit * 0.46, (t - 2.58) / 0.94);
      else car.rpm = lerp(limit * 0.46, limit * 0.76, (t - 3.52) / 0.88);
      car.speed = 13 + 25 * Math.min(1, t / 2.58) - (t > 2.58 ? (t - 2.58) * 7.8 : 0);
      car.s += car.speed * dt;
      for (const wheel of car.wheels) wheel.spinRate = car.speed / CAR_SPEC[id].radius;
      car.pos[2] = -car.s;
      car.vel[2] = -car.speed;
      camera.mode = inside ? 'cockpit' : 'bonnet';
      camera.pos[0] = inside ? 0.36 : 0;
      camera.pos[2] = car.pos[2] - (inside ? 0.1 : 1.1);
      camera.vel[2] = -car.speed;
      if (car.gear > before) return { type: 'shift', from: before, to: car.gear };
    },
  };
}
