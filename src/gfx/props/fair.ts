/** The same volunteers greet every rider. The hands follow the cheese in the film too. */
import type { Ground, VehicleState } from '../../contracts.ts';
import { CHEESES, FLAG, presentation, type CheeseFrame, type Wheel } from '../../shared/cheese.ts';
import { landing, slide } from '../../shared/climb.ts';
import { clamp, smoothstep } from '../../shared/mathx.ts';
import type { Spectator } from './crowd.ts';
import type { PropInstance } from './layout.ts';
import { Grip } from './grip.ts';
import { armLength, before, carry, face, grasp, handSize, put, reach, shoulder, sunk, V, wrist } from './hands.ts';

export interface Duty {
  role: string;
  station: number;
  side: number;
  bend: number;
  signal: number;
  lastTick: number;
  wheel?: Wheel;
}

export function appoint(p: Spectator, instance: PropInstance, role: string, station: number) {
  p.duty = { role, station, side: Math.sign(p.x - station), signal: 0, bend: 0, lastTick: 0 };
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
  // Again with the throttle held can already be a few steps into the new run at the first picture.
  const fresh = !race.tick || race.tick < job.lastTick && !p.escaping;
  job.lastTick = race.tick;
  if (race.down || fresh) {
    p.jump = p.hold = p.speed = p.stride = p.head = 0; p.escaping = false;
    p.x = p.homeX; p.z = p.homeZ; p.yaw = p.homeYaw;
    if (fresh) { p.y = ground.height(p.x, p.z); p.look = p.duck = 0; }
  }
  if (job.role === 'starter') {
    const top = job.station === 1;
    job.signal = top !== race.down ? 0 : top ? 1 - smoothstep(FLAG - 45, FLAG, race.tick) : 1 - smoothstep(0, 52, race.tick);
    // Fold the flag and clear the green before the first cheeses arrive.
    const leave = top !== race.down ? 1 : top ? smoothstep(FLAG - 24, FLAG + 66, race.tick) : smoothstep(69, 590, race.tick);
    p.x = top ? race.down ? p.homeX : -16.6 : p.homeX - 12.8 * leave;
    p.z = top ? p.homeZ - 3.65 * leave : p.homeZ;
    p.y = ground.height(p.x, p.z);
    p.stride = (top ? 3.65 : 12.8) * 5.5 * leave; p.speed = 4 * (1 - Math.abs(2 * leave - 1));
    p.yaw = p.homeYaw + ((top ? 0 : 1.57) - p.homeYaw) * smoothstep(0, .08, leave) * (1 - smoothstep(.93, 1, leave));
    return;
  }
  const bottom = job.role === 'catcher', help = job.role === 'heaver';
  if (bottom && job.station === race.keeper && car) {
    // One spare pair of hands for the rider, even if some wheels have yet to call.
    const t = presentation(race), move = smoothstep(0, 125, t);
    const fall = Math.max(0, car.shed?.[1] ?? 0);
    const x = landing('cheese', car.pos[0], car.pos[2], fall), z = slide(car.pos[2], fall);
    p.x = p.homeX + (x - race.side * 1.32 - p.homeX) * move;
    p.z = p.homeZ + (z + .62 - p.homeZ) * move;
    p.yaw = -race.side * 1.16 * move; p.head = 0;
    p.stride = 24 * move; p.speed = 4 * (1 - Math.abs(2 * move - 1));
    p.y = ground.height(p.x, p.z);
    job.signal = smoothstep(8, 55, t) * (1 - smoothstep(194, 257, t));
    job.bend = smoothstep(14, 85, t) * (1 - smoothstep(116, 211, t));
    return;
  }
  const station = race.down && help ? 3 : job.station;
  if (race.down && !bottom) {
    if (help) p.x = 3 + p.homeX;
    else if (!station) { p.x = job.side * 1.65; p.z = p.homeZ - 2.35; }
    p.y = ground.height(p.x, p.z);
  }
  for (let i = 0; i < race.wheels.length; i++) {
    const w = race.wheels[i];
    if (w.number < 0 || w.split >= 0) continue;
    if (bottom) {
      if (w.catcher !== job.station) continue;
    } else if (w.age > 34 || Math.abs(w.x - station) > .5 || help && w.kind !== 'giant') continue;
    job.wheel = w; break;
  }
  const w = job.wheel;
  if (bottom) {
    const ready = w ? smoothstep(-17, 10, w.z) : 0;
    p.x = p.homeX + (w ? w.x - p.homeX : 0) * ready;
    p.z = p.homeZ - .7 * ready; p.yaw = p.homeYaw;
    if (race.down && !w && race.keeper !== -9) {
      // The spare hands step back beside the others, out of the way of the finish picture.
      const clear = smoothstep(36, 190, race.tick - race.finish);
      p.z += 2.96 * clear; p.stride = -10 * clear; p.speed = 9 * clear * (1 - clear);
    }
    if (w && w.caught >= 0) {
      p.z = w.z + .9;
      if (race.down) {
        const won = w.number === race.winner, walk = smoothstep(50, 267, Math.min(race.tick - race.finish, w.caught + 33));
        p.stride = (won ? 17 : -12) * walk; p.speed = 10 * walk * (1 - walk);
        if (won) {
          p.x += walk * race.side * (CHEESES[w.kind].radius + 0.33); p.z -= smoothstep(.55, 1, walk) * 1.25;
          p.yaw = race.side * walk * 1.72;
        }
      }
    }
    p.y = ground.height(p.x, p.z);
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

/** What the hands of a volunteer do, and of everybody who sees a cheese go by or smells one. Metres in the resting trunk, see hands.ts. */
export function duty(p: Spectator, style: number, has: number) {
  const job = p.duty, L = armLength(style), H = handSize(style), sx = shoulder(style, 0), sy = shoulder(style, 1), sz = shoulder(style, 2);
  if (!job) {
    if (p.point && p.point < 0) { // thumb and forefinger on the nose, if there is a hand to spare
      const hand = has ? 0 : 1; before(0, .082, -.158);
      if (has !== 3 && has !== 5) carry(hand, -p.point, style, Grip.Pinch, hand ? V[0] : -V[0], V[1], V[2], .86, 0, .51, -.12, 1, .10, .7, -1, .1);
    } else if (p.point) { reach(0, p.point, sx + L * .38, sy + L * .46, sz - L * .80, .7, -.6, 0); face(0, p.point, .38, .48, -.80, -.5, -.8, 0); grasp(0, p.point, Grip.Point); }
    return;
  }
  if (job.role === 'starter') {
    const up = job.signal; carry(1, 1, style, Grip.Pole, sx + L * (.16 + .20 * up), sy + L * (-.42 + 1.26 * up), sz - L * (.50 - .16 * up), .15, 1, -.25 + .15 * up, -.6, 0, -.8, .8, -.7, .2);
    return;
  }
  if (job.signal) {
    for (let hand = 0; hand < 2; hand++) { reach(hand, job.signal, sx + L * .12, sy + L * (.61 - .85 * job.bend), sz - L * .72, .93, -.76, .1); wrist(hand, job.signal, .2, -.2); grasp(hand, job.signal, Grip.Flat); }
    return;
  }
  const w = job.wheel;
  if (!w) return;
  const catchIt = job.role === 'catcher', power = catchIt ? smoothstep(-17, 10, w.z) : 1 - smoothstep(0, 34, w.age);
  const dx = (w.x - p.x) / p.scale, dz = (w.z - p.z) / p.scale, r = CHEESES[w.kind].radius / p.scale;
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
  const x = c * dx - s * dz, z = c * dz + s * dx, y = (w.y - p.y) / p.scale + sunk(style, job.bend);
  // Both hands lie on the rim, on the near half of it, each on its own side of the middle.
  const up = clamp(sy + L * .1 - y, -r * .75, r * .75), back = Math.sqrt(Math.max(.04 * r * r, r * r - up * up));
  for (let hand = 0; hand < 2; hand++) {
    const ny = up / r, nz = back / r;
    put(hand, power, style, 0, .085, .018 * H, (hand ? x : -x) + .055, y + up, z + back, -.25, nz, -ny, 0, -ny, -nz, 1, -.8, .16); grasp(hand, power, Grip.Hold);
  }
}
