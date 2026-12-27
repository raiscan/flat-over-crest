/** A run of links advances one pitch, then the next link takes its place. Both lengths travel on the tape in wheel.spin. */
import { CAR_SPEC, type Quat, type Vec3 } from '../../contracts.ts';
import { clamp, lerp, saturate } from '../../shared/mathx.ts';
import type { Act, Moment, Place } from './index.ts';

const { sin, cos, PI } = Math, pitch = .14, radius = .287;
// Name, height and station at each end, links, direction. Also used by the drawing.
export const runs = [
  ['sole', .039, -1.4, .039, 1.4, 20, 1], ['return', .713, -.98, .713, .98, 14, -1],
  ['climb', .37, -2.145, .039, -1.4, 6, 1], ['fall', .039, 1.4, .37, 2.145, 6, 1],
  ['feed', .91, -1.955, .713, -.98, 7, -1], ['slack', .713, .98, .91, 1.955, 7, -1],
] as const;

function place(): Place { return { q: [0, 0, 0, 1], at: [0, 0, 0] }; }
function put(p: Place, x: number, y: number, z: number, yaw = 0, tilt = 0, roll = 0) {
  const a = sin(yaw / 2), b = cos(yaw / 2), c = sin(tilt / 2), d = cos(tilt / 2), e = sin(roll / 2), f = cos(roll / 2), q = p.q;
  p.at[0] = x; p.at[1] = y; p.at[2] = z;
  q[0] = b * c * f + a * d * e; q[1] = a * d * f - b * c * e; q[2] = b * d * e - a * c * f; q[3] = b * d * f + a * c * e;
}

function belt(parts: Record<string, Place>, side: number) {
  const tag = side ? 'R' : 'L', x = (side - .5) * CAR_SPEC.fishtank.track;
  const rollers = Array.from({ length: 7 }, (_, i) => parts['roller' + tag + i] = place());
  const drive = parts['drive' + tag] = place(), idler = parts['idler' + tag] = place();
  const strips = runs.map(([name]) => parts[name + tag] = place());
  return ({ car, parked }: Moment) => {
    const a = car.wheels[side], b = car.wheels[side + 2], dist = parked ? 0 : (a.spin + b.spin) * .5 * CAR_SPEC.fishtank.radius;
    const step = dist - pitch * Math.round(dist / pitch), front = parked ? 0 : a.travel, back = parked ? 0 : b.travel;
    for (let i = 0; i < 7; i++) {
      const end = i === 0 || i === 6;
      put(rollers[i], x, end ? .63 : .348 + lerp(front, back, (i - 1) / 4), end ? (i === 0 ? -2.02 : 2.02) : (i - 3) * .675, 0, -dist / (end ? radius : .31));
    }
    put(drive, x, .63, -2.02, 0, -step / radius); put(idler, x, .63, 2.02, 0, -step / radius);
    for (let i = 0; i < runs.length; i++) {
      const line = runs[i], y = line[1], z = line[2], h = line[3], end = line[4], advance = step * line[6];
      const u = Math.abs(z) > 1.5 ? 0 : lerp(front, back, .5 + z / 2.8), v = Math.abs(end) > 1.5 ? 0 : lerp(front, back, .5 + end / 2.8);
      const slope = Math.atan2(h + v - y - u, end - z);
      put(strips[i], x, (y + u + h + v) / 2 + sin(slope) * advance, (z + end) / 2 + cos(slope) * advance, 0, Math.atan2(h - y, end - z) - slope);
    }
  };
}

export function act(): Act {
  const parts: Record<string, Place> = Object.create(null), left = belt(parts, 0), right = belt(parts, 1);
  const turret = parts.turret = place(), barrel = parts.barrel = place(), water = parts.water = place(), fish = parts.admiral = place(), head = parts.crew_track = place();
  let parked = false;
  return {
    update(m) {
      left(m); right(m); parked = m.parked;
      const s = m.car.shed, yaw = parked ? 0 : s?.[1] ?? 0, elapsed = (s?.[0] ?? 1) * 2.5, t = s?.[3] || m.time;
      const recoil = parked ? 0 : .37 * saturate(elapsed * 24) * (1 - saturate((elapsed - .05) * 3.4)) ** 2;
      const wave = parked ? 0 : Math.exp(-3.7 * elapsed) * sin(19 * elapsed), x = .433 * cos(yaw), z = .38 - .433 * sin(yaw);
      put(turret, 0, 1.38, .38, yaw);
      put(barrel, recoil * sin(yaw), 1.38 - .069 * recoil, .38 + recoil * cos(yaw), yaw);
      put(head, -.409, 1.52 - .12 * saturate(sin(yaw) * 1.8), -.93, .25 * m.car.handwheel, m.push[2] * .008);
      // The bowl turns with the turret. Its free surface answers to the hull and even after the kick it rings for a second.
      const tilt = clamp(.033 * m.push[2] + .63 * cos(yaw) * wave, -.47, .47), roll = clamp(-.034 * m.push[0] + .13 * sin(2 * yaw), -.42, .42);
      put(water, x, 2.365, z, 0, tilt, roll);
      const startle = saturate(elapsed * 6) * (1 - saturate((elapsed - .62) * 2));
      put(fish, x + .075 * roll, 2.303 + .015 * sin(t * 3) + .09 * wave, z + .07 * tilt, yaw - .95 + .21 * sin(t * 2.6) + PI * startle, -.12 + .34 * wave, -.14 * sin(t * 4));
    },
    pose(name: string, _q: Quat, _at: Vec3) {
      if (parked && name === 'crew_track') return null;
      return parts[name];
    },
  };
}
