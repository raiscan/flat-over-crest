/** The same volunteers greet every rider. The hands follow the cheese in the film too. */
import type { Ground, VehicleState } from '../../contracts.ts';
import { CHEESES, type CheeseFrame, type Wheel } from '../../shared/cheese.ts';
import { clamp, smoothstep } from '../../shared/mathx.ts';
import type { Spectator } from './crowd.ts';
import type { PropInstance } from './layout.ts';

export interface Duty {
  role: string;
  station: number;
  side: number;
  bend: number;
  signal: number;
  wheel?: Wheel;
}

export function appoint(p: Spectator, instance: PropInstance, role: string, station: number) {
  p.duty = { role, station, side: Math.sign(p.x - station), signal: 0, bend: 0 };
  const big = role === 'catcher';
  instance.seed += (big ? 4 : 2) + (big ? Math.abs(station % 2) : +(p.x > station));
  p.scale = instance.sx = instance.sy = instance.sz = (big ? 1.08 : 1) + .047 * p.phase;
}

export function direct(p: Spectator, race: CheeseFrame, car: VehicleState | null, ground: Ground, dt = 1 / 60) {
  const job = p.duty;
  if (!job) {
    p.point = 0;
    if (p.style < 16 && !p.escaping && car && Math.abs(car.pos[2] - p.z) < 42) {
      if (race.smell >= 0 && Math.abs(car.pos[2] - p.z) < 17 && race.tick - race.smell < 530) {
        const t = race.tick - race.smell;
        p.point = -smoothstep(0, 32, t) * (1 - smoothstep(425, 530, t));
      } else for (let i = 0; i < race.wheels.length; i++) {
        const w = race.wheels[i];
        if (w.number >= 0 && w.age > -15 && w.age < 68) {
          p.point = smoothstep(-15, 6, w.age) * (1 - smoothstep(30, 68, w.age));
          break;
        }
      }
    }
    return;
  }
  job.wheel = undefined; job.bend = job.signal = 0;
  if (job.role === 'starter') {
    // Fold the flag and clear the green before the first cheeses arrive.
    const leave = smoothstep(69, 590, race.tick);
    p.x = p.homeX - 12.8 * leave;
    p.y = ground.height(p.x, p.z);
    p.stride = 12.8 * 5.5 * leave; p.speed = 4 * (1 - Math.abs(2 * leave - 1));
    p.yaw = p.homeYaw + (1.57 - p.homeYaw) * smoothstep(69, 127, race.tick) * (1 - smoothstep(530, 590, race.tick));
    job.signal = 1 - smoothstep(0, 52, race.tick);
    return;
  }
  const bottom = job.role === 'catcher', help = job.role === 'heaver';
  for (let i = 0; i < race.wheels.length; i++) {
    const w = race.wheels[i];
    if (w.number < 0 || w.split >= 0) continue;
    if (bottom) {
      if (w.catcher !== job.station) continue;
    } else if (w.age > 34 || Math.abs(w.x - job.station) > .5 || help && w.kind !== 'giant') continue;
    job.wheel = w; break;
  }
  const w = job.wheel;
  if (bottom) {
    const ready = w ? smoothstep(-17, 10, w.z) : 0;
    p.x = p.homeX + (w ? w.x - p.homeX : 0) * ready;
    p.yaw = p.homeYaw;
    p.head = 0;
    job.bend = ready * (1 - smoothstep(0, 45, w?.caught ?? 0));
  } else if (w && !p.escaping) {
    p.yaw = p.homeYaw; p.head = 0;
    if (w.age < 0 && !p.hold) {
      // A pair coming back from a leap must walk to their wheel, even if it is halfway back to the table.
      p.z += clamp(w.z - (help ? 1.27 : .32) - p.z, -7 * dt, 7 * dt);
      p.y = ground.height(p.x, p.z);
    }
    job.bend = smoothstep(-66, -6, w.age) * (1 - smoothstep(3, 34, w.age));
  }
}

type Reach = (hand: number, weight: number, x: number, y: number, z: number, ex: number, ey: number, ez: number, roll?: number) => void;
export function gesture(p: Spectator, reach: Reach) {
  const job = p.duty;
  if (!job) {
    if (p.point && p.point < 0) reach(1, -p.point, -.29, .2, -.37, .6, -.9, .8, .8);
    else if (p.point) reach(0, p.point, .43, .52, -.93, .7, -.6, 0);
    return;
  }
  if (job.role === 'starter') {
    reach(1, 1, .42, -.78 + 1.68 * job.signal, -.45, .8, -.5, .1);
    return;
  }
  const w = job.wheel;
  if (!w) return;
  const catchIt = job.role === 'catcher', power = catchIt ? smoothstep(-17, 10, w.z) : 1 - smoothstep(0, 34, w.age);
  const dx = (w.x - p.x) / p.scale, dz = (w.z - p.z) / p.scale, r = CHEESES[w.kind].radius;
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
  const x = c * dx - s * dz, z = c * dz + s * dx;
  const y = (w.y - p.y) / p.scale - 1.43 + .43 * job.bend;
  const up = clamp(y - r * (.46 - .76 * job.bend), -.56, .54);
  for (let hand = 0; hand < 2; hand++) reach(hand, power, (x * (hand ? 1 : -1) + .06) * 1.86, up * 1.86, (z + r * (catchIt ? .83 : .53)) * 1.86, 1, -.8, .16, .6);
}
