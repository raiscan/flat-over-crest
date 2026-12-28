/** The Runner Bean: the smallest car there is, and the best seat is on its roof. */
import { clamp, saturate } from '../../shared/mathx';
import type { Antics } from './index';
import type { Changes } from '../tuning';

export const changes: Changes = {
  chassis: {
    mass: 775, front: .57, cg: .56, belly: .14, yawInertia: 660, pitchInertia: 640, rollInertia: 260,
    spring: 25500, compression: 1650, rebound: 2300, antiRollFront: 2600, antiRollRear: 9400,
    bumpRate: 118000, highSpeed: 2.2, fastCompression: 7400, peakLoad: 30000, drag: .5, downforce: .06,
  },
  drive: {
    idle: 1000, launch: 3900, resume: 6000, shiftUp: 5800, shiftDown: 3500, shiftTime: .16, speeds: [36, 48, 72, 101, 138],
    torque: [58, 88, 110, 124, 131, 126, 108, 80], turboShare: 0, revRise: 15500, revFall: 11500, engineBrake: 28, blip: 5000,
    rearShare: 0, centreLock: 0, axleLock: 8, inertia: 1.7, brake: 10200, frontBias: .6, handbrake: 7600,
  },
  tyres: { traction: 1.2, frontGrip: 1.05, rearGrip: .97 }, steering: { rate: 4.7, lock: .6 },
};

// shed: the mop comes up a third of the way round the dial. Metres the chair has slid across and back, and how high the shopping has jumped.
export function antics(): Antics {
  let down = false, waiting = false, left = 0, across = 0, back = 0, up = 0;
  return {
    // A rescue resets the machine. The driver may still have the button down.
    reset(car) { waiting = false; left = across = back = up = 0; car.shed = [1, 0, 0, 0]; },
    hands(b, hands, events) {
      const { car, dt } = b, state = car.shed!;
      if (hands.aero && !down) waiting = true;
      down = !!hands.aero;
      if (b.held) return; // save a tap at the lights for the first tick of the run
      if (waiting && !left) {
        left = 6; events.push({ type: 'trick', what: 'mop', size: 1, pos: [...car.pos] });
      }
      waiting = false;
      if (left > 4 && !hands.brake && !hands.handbrake) hands.throttle = 1;
      if (left) {
        const before = left; left = Math.max(0, left - dt);
        if (before > 4 && left <= 4) events.push({ type: 'trick', what: 'twang', size: 1, pos: [...car.pos] });
      }
      state[0] = 1 - left / 6;
    },
    push(b) {
      const { car, dt, tuning: { chassis: c } } = b, state = car.shed!;
      if (left > 4 && car.gear > 0 && !car.brake && !car.handbrake && (car.wheels[0].contact || car.wheels[1].contact)) {
        const extra = 2650 * saturate((42 - b.ahead) / 9);
        b.push += extra; b.nose += extra * c.cg;
      }
      // Give the ropes some slack. They catch the chair before it can get past the gutter.
      across += (clamp(-b.shove / c.mass * .008, -.073, .073) - state[1] - .085 * across) * 177 * dt;
      back += (clamp(b.push / c.mass * .009, -.085, .055) + (left > 4 ? .125 : 0) - state[2] - .057 * back) * 190 * dt;
      state[1] += across * dt; state[2] += back * dt;
      // The bucket comes off the roof as the springs reach the end of their travel.
      if (!b.grounded && !state[3] && car.airTime < dt * 1.5) up = clamp(.48 + .25 * car.vel[1], .35, 1.7);
      up -= (b.grounded ? clamp(c.gravity + b.lift / c.mass, 4, 40) : 4.5) * dt;
      state[3] = Math.max(0, state[3] + up * dt);
      if (!state[3]) up = 0;
      // Catch it on the outside springs. The van has the monopoly on falling over.
      if (Math.abs(b.roll) > .2) b.lean -= c.rollInertia * (105 * (b.roll - clamp(b.roll, -.2, .2)) + 10 * b.rollRate);
    },
  };
}
