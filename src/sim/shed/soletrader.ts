/** Four free rollers. All the push, and most of the braking, is between the axles. */
import type { VehicleState } from '../../contracts';
import { clamp, lerp, saturate, smoothstep } from '../../shared/mathx';
import { AGAIN, CREEP, DASH, sprinting, stride } from '../../shared/soletrader';
import { dsin } from '../../stage/dmath';
import { Powertrain } from '../powertrain';
import type { Changes, Tuning } from '../tuning';
import type { Antics } from './index';

export const changes: Changes = {
  chassis: {
    mass: 570, cg: .55, yawInertia: 780, pitchInertia: 745, rollInertia: 312, belly: .28, drag: .81, downforce: 0,
    spring: 18400, compression: 1410, rebound: 1840, antiRollFront: 3900, antiRollRear: 3500,
    droop: .092, bump: .098, bumpRate: 92000, fastCompression: 5700, peakLoad: 22600,
  },
  drive: {
    idle: 0, speeds: [12, 110], torque: [0, 0, 0, 0, 0], turboShare: 0, engineBrake: 0,
    axleLock: 0, centreLock: 0, inertia: 2.8, brake: 0, handbrake: 2650, reverseDelay: .72,
  },
  tyres: { frontGrip: .84, rearGrip: .93, rearHandGrip: .64, traction: 1.05 },
  steering: { ratio: 1, speedScale: .0049, holdGrip: 1, liftStart: 14, liftFull: 30 },
  driver: { minPace: .35, paceRange: .31, braking: .72, preview: .37, maintenance: .21 },
};

/** The brake held down means turn round and tiptoe. Ignore the gear lever altogether. */
export class Feet extends Powertrain {
  private waiting = 0;
  private readonly delay: number;
  constructor(t: Tuning) { super(t); this.delay = t.drive.reverseDelay * t.chassis.hz; }
  override reset() { this.waiting = 0; }
  override update(car: VehicleState, held: boolean, pedal: number, brake: number) {
    const slow = Math.abs(car.speed) < .5;
    this.waiting = !held && slow && brake > 0 && !pedal && !car.handbrake ? this.waiting + 1 : 0;
    if (this.waiting > this.delay) car.gear = -1;
    if (slow && pedal > 0) car.gear = 1;
    car.throttle = car.gear > 0 ? pedal : brake;
    car.brake = car.gear > 0 ? brake : pedal;
  }
}

const START = .54;
export function antics({ chassis: c, surfaces }: Tuning): Antics {
  let down = false, dashing = false, start = 0, armed = true, cool = 0;
  return {
    reset(car) {
      down = dashing = false; start = cool = 0; armed = true;
      // Ready, running count, breath left, spinning on the spot (+) or digging the heels in (−).
      car.shed = [1, 0, 1, 0];
    },
    hands({ car, held }, hands, events) {
      const s = car.shed!;
      if (!held && hands.aero && !down && s[0] === 1 && car.gear > 0) {
        s[0] = 0; dashing = true;
        events.push({ type: 'trick', what: 'dash', size: 1, pos: [...car.pos] });
      }
      down = !!hands.aero;
      // A single finger on the horn will do. The usual help can still slow them for a bend.
      if (hands.brake > .05 || hands.handbrake || !sprinting(car)) dashing = false;
      if (dashing) hands.throttle = 1;
    },
    push(b) {
      const { car, ahead, grounded, dt } = b, s = car.shed!, back = car.gear < 0, speed = Math.abs(car.speed);
      const stop = Math.max(car.brake, car.handbrake), foot = car.throttle * (1 - stop), dash = sprinting(car);
      s[0] = Math.min(1, s[0] + dt / AGAIN);
      // A gentle start goes straight into a walk. Only wind up once, even against a wall.
      if (speed > .65 || back || dash) armed = false;
      if (speed < .22 && foot < .05 && grounded) armed = true;
      if (armed && foot > .78 && grounded) {
        start += dt;
        if (start >= START) armed = false;
      } else start = 0;
      if (start) s[3] = smoothstep(.06, .33, start);
      else if (grounded && stop > .12 && speed > .6) {
        s[3] = Math.max(-1, Math.min(0, s[3]) - dt * 9); cool = 1.1;
      } else {
        cool = foot ? 0 : Math.max(0, cool - dt);
        if (!cool || speed > .6) s[3] -= clamp(s[3], -dt * 5, dt * 7);
      }
      if (dash) s[2] = Math.min(s[2], saturate(1 - s[0] * AGAIN / DASH));
      else if (foot < .65 || speed < 18) s[2] = Math.min(1, s[2] + dt * (foot < .4 ? .51 : .12));
      else if (speed > 23 && foot > .8) s[2] = Math.max(0, s[2] - dt / 14);
      const spin = Math.max(0, s[3]), rate = speed < CREEP ? 0 : speed / stride(car.speed);
      const cadence = Math.max(rate, 13 * spin, dash && foot > .1 ? 16 : 0);
      s[1] += dt * cadence * (1 - .86 * smoothstep(.06, .83, car.airTime));
      if (!grounded) return;
      if (start) {
        b.push = -c.mass * ahead * 20;
        b.nose += c.pitchInertia * (dsin(23 * start) * 4 + 2 * spin);
        return;
      }
      // Fastest on the flat. A downhill can still carry them away. On the way up the passenger lends a shoulder.
      const top = back ? 3.6 : dash ? 39 : 27.1 + 4.45 * smoothstep(0, .32, s[2]);
      const grip = surfaces[car.wheels[0].surface][0];
      const heave = smoothstep(.075, .15, b.pitch) * (1 - smoothstep(4, 11, speed));
      const strength = (back ? 4 : dash ? 14 : lerp(11.6, 6.6, saturate(speed / 26)) + heave * 2)
        * saturate((top - car.speed * car.gear) / (back ? 1 : 3.6));
      const push = car.gear * foot * Math.min(strength, (dash ? 18 : 14) * grip + 1.4);
      const drag = ahead / dt, heels = 12 * stop + (1 - foot) * .48;
      const pull = push - clamp(drag, -heels, heels);
      b.push += c.mass * pull;
      b.nose += c.mass * c.cg * pull;
      // The outside feet push a little harder. Their stones have very little sideways bite.
      b.turn += c.mass * .26 * push * clamp(car.wheels[0].steer * 2.5, -.8, .8);
    },
  };
}
