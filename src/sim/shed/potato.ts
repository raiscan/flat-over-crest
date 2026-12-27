/** The Couch Potato: a sofa with an engine. It has more springs than any car, and they all work at once. */
import { Surface } from '../../contracts';
import { clamp, saturate, wrapPi } from '../../shared/mathx';
import { dcos, dsin } from '../../stage/dmath';
import type { Changes, Tuning } from '../tuning';
import type { Antics } from './index';

export const changes: Changes = {
  chassis: {
    mass: 330, cg: .42, belly: .12, yawInertia: 190, pitchInertia: 150, rollInertia: 170,
    spring: 14500, compression: 900, rebound: 1150, antiRollFront: 1500, antiRollRear: 1500, bumpRate: 62000, fastCompression: 3600, peakLoad: 16000, drag: .62, downforce: .1,
  },
  drive: {
    idle: 1500, launch: 3900, resume: 6100, shiftUp: 5900, shiftDown: 3400, shiftTime: .14, speeds: [28, 40, 70, 104, 136],
    torque: [40, 62, 78, 86, 88, 82, 68, 46], turboShare: 0, revRise: 16500, revFall: 12000, engineBrake: 18, blip: 4600,
    rearShare: 1, centreLock: 0, axleLock: 9, inertia: .7, brake: 5200, frontBias: .55, handbrake: 3600,
  },
  tyres: { rearGrip: 1.12, depth: .39 },
  steering: { rate: 4, lock: .55, speedScale: .006, ratio: 6.1 },
  driver: { cruise: 22, sprint: 13, preview: .4, response: .6 },
};

// shed: ready, height of the right cushion above rest in metres, how far the footrest is out, height of the left one.
// Two different springs. Both people push down, the driver a fraction before the passenger.
export function antics({ chassis: c }: Tuning): Antics {
  const wind = .16, again = 2;
  let down = false, waiting = false, open = false, load = 0, rest = 0, right = 0, left = 0, first = 0;
  return {
    reset(car) {
      down = waiting = open = false; load = rest = right = left = 0;
      car.shed = [1, 0, 0, 0];
    },
    hands({ car }, hands) {
      if (hands.aero && !down) {
        if (car.airTime > .045 || rest > again - .12) open = true;
        else waiting = true;
      }
      down = !!hands.aero;
    },
    push(b, events) {
      const { dt, car } = b, s = car.shed!;
      rest = Math.max(0, rest - dt);
      if (!load && !rest && (waiting || down) && b.grounded) { waiting = false; load = wind; }
      if (load) {
        load = Math.max(0, load - dt);
        if (!load) {
          // Kick relative to the hill, so a fence on the way up is as easy as one on the way down.
          const up = clamp(b.ahead * dsin(b.pitch), -3, 3);
          b.lift = (5.95 + up - car.vel[1]) * c.mass / dt;
          b.pitchRate = .38; b.rollRate *= .25;
          rest = again;
          events.push({ type: 'trick', what: 'bounce', size: 1, pos: [...car.pos] });
        } else b.lift -= c.mass * 3.8;
      }
      if (b.grounded && rest < again - .1) open = false;
      s[0] = load ? 0 : 1 - rest / again;
      s[2] = saturate(s[2] + dt * (open ? 5 : -4));
      if (!b.grounded) {
        b.lift += c.mass * 2.45 * s[2] * saturate(Math.abs(b.ahead) / 12);
        b.nose += c.pitchInertia * (.9 * s[2] - b.pitch * 3 - b.pitchRate * 1.8);
        b.lean -= c.rollInertia * (b.roll * 4 + b.rollRate * 2);
        b.turn -= c.yawInertia * b.yawRate * 1.8;
      }
      const jar = clamp(b.lift / c.mass, -10, 110), sway = clamp(b.shove / c.mass, -20, 20);
      right += dt * (-520 * s[1] - 14 * right - jar * .68 - sway * .45 - (load ? 50 : 0));
      left += dt * (-370 * s[3] - 10 * left - jar * .7 + sway * .45 - (load && load < .12 ? 48 : 0));
      if (rest === again) { right = 3.3; left = 3.5; }
      s[1] = clamp(s[1] + dt * right, -.095, .14);
      s[3] = clamp(s[3] + dt * left, -.105, .16);
      first = events.length;
    },
    after(b, events) {
      // The capsule is nearly round. A sideways shove from a much heavier machine catches a wooden foot.
      for (let i = first; i < events.length; i++) {
        const e = events[i];
        if (e.type === 'impact' && e.car !== undefined && e.speed > 4) {
          b.yawRate += clamp((dcos(b.yaw) * e.normal[0] - dsin(b.yaw) * e.normal[2]) * e.speed * .24, -4, 4);
        }
      }
      if (Math.abs(b.roll) > .7 || Math.abs(b.pitch) > .7) {
        b.rollRate = -4 * b.roll; b.pitchRate = -4 * b.pitch;
        const road = b.stage.road, i = clamp(Math.round(b.car.s - road.s0), 0, road.count - 1);
        b.yawRate = 3 * wrapPi(road.psi[i] - b.yaw);
      }
    },
  };
}
