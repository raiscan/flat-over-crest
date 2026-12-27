/** The Dependable Royal: one wheel in front, two behind, and a corner decides how many of them are used. */
import { clamp, wrapPi } from '../../shared/mathx';
import { dsin } from '../../stage/dmath';
import type { Antics } from './index';
import type { Changes } from '../tuning';

export const changes: Changes = {
  chassis: {
    feet: [0, 0, -.61, .61], mass: 450, front: .4, cg: .55, belly: .15, yawInertia: 520, pitchInertia: 520, rollInertia: 190,
    spring: 15500, compression: 1150, rebound: 1550, antiRollFront: 0, antiRollRear: 5200, bumpRate: 90000, fastCompression: 5200, peakLoad: 22000, bodyFriction: .22, drag: .5, downforce: .04,
  },
  drive: {
    idle: 900, launch: 3200, resume: 5100, shiftUp: 4900, shiftDown: 2900, shiftTime: .2, speeds: [30, 38, 62, 92, 124],
    torque: [48, 74, 92, 98, 96, 84, 60], turboShare: 0, revRise: 12500, revFall: 9500, engineBrake: 24, blip: 4200,
    rearShare: 1, centreLock: 0, axleLock: 5, inertia: 1.6, brake: 6800, frontBias: .45, handbrake: 5200,
  },
  real: { drive: { torque: [27, 41, 48, 51, 50, 41, 30], speeds: [27, 34, 53, 79, 110] } },
  // Two broad back tyres have to carry the load when one is clear of the road.
  tyres: { traction: 1.15, frontGrip: 1.02, rearGrip: 1.21 },
  steering: { rate: 4, lock: .6 },
};

// shed: readiness, how far the crew are hanging out (+ right), their two heaves, which side is high.
export function antics(): Antics {
  let down = false, waiting = false, left = 0, side = 0, door = 0, heave = 0, rest = 0, stick = 0;
  return {
    // A rescue resets the machine. The driver may still have the button down.
    reset(car) { waiting = false; left = side = door = heave = rest = stick = 0; car.shed = [1, 0, 0, 0]; },
    hands(b, hands, events) {
      const { car, dt } = b, state = car.shed!;
      stick = hands.steer;
      if (hands.aero && !down) waiting = true;
      down = !!hands.aero;
      if (b.held) return; // save a tap at the lights for the first tick of the run
      if (waiting && ((!left && !side) || (side && !heave))) {
        left = 4.5;
        if (side) heave = dt;
        else events.push({ type: 'trick', what: 'lean', size: 1, pos: [...car.pos] });
      }
      waiting = false;
      left = Math.max(0, left - dt); rest = Math.max(0, rest - dt);
      state[0] = side && !heave ? 1 : 1 - left / 4.5;
      const lean = left > 3 ? Math.sign(stick || -car.handwheel || b.roll || 1) : 0;
      state[1] += clamp(lean - state[1], -8 * dt, 8 * dt);
    },
    push(b, events) {
      const { car, dt, tuning: { chassis: c } } = b, state = car.shed!, angle = Math.abs(b.roll);
      if (!side) {
        // One front spring, in effect. Let the inside rear come clear before deciding whether to catch it.
        const safe = left > 3 || rest > 0, bold = Math.abs(stick) > .27 + (b.aids?.turning ?? 1) * .105 && Math.abs(b.ahead) > 6;
        const limit = safe ? .065 : bold ? .3 : .155;
        if (safe) b.lean -= b.shove * .32;
        else if (bold && b.grounded) b.lean += c.mass * stick * clamp((Math.abs(stick) - .72) * 5, 0, 1.4);
        if (angle > limit) b.lean -= c.rollInertia * ((b.roll - Math.sign(b.roll) * limit) * 185 + 12 * b.rollRate);
        if (!safe && (angle > .49 || (bold && angle > .24 && !car.wheels[b.roll > 0 ? 3 : 2].contact))) {
          state[3] = side = Math.sign(b.roll);
          door = heave = 0;
        }
        if (!side) return;
      }
      // The crew have a first try, settle back onto the door, then give it everything together.
      if (!door && angle > 1.42 && !heave) {
        door = dt;
        events.push({ type: 'trick', what: 'tip', size: 1, pos: [...car.pos] });
      }
      if (door) door += dt;
      if (door > .56 && !heave) heave = dt;
      if (heave) {
        if (heave === dt) {
          events.push({ type: 'trick', what: 'right', size: 1, pos: [...car.pos] });
          if (door) car.vel[1] += 1.65;
        }
        heave += dt;
      }
      const first = door > .12 && door < .45 ? dsin((door - .12) * 9.52) : 0;
      state[2] = side * (heave ? Math.max(0, 1 - heave * 2) : first * .72);
      const want = heave ? 0 : side * (1.56 - .22 * first);
      b.lean = c.rollInertia * ((want - b.roll) * 210 - b.rollRate * 19);
      // It can still slide round the bend on its door. Keep its nose in the direction it was going.
      const r = car.joker && b.stage.joker || b.stage.road, i = clamp(Math.round(car.s - r.s0 + 5), 0, r.count - 1);
      const turn = clamp(wrapPi(r.psi[i] - b.yaw) * 3 + car.d * .12, -.9, .9);
      b.turn = (turn - b.yawRate) * 9 * c.yawInertia;
      b.shove = clamp(-b.aside * 5 - b.ahead * b.yawRate, -10, 10) * c.mass;
      b.nose = c.pitchInertia * ((r.grade[i] - b.pitch) * 60 - b.pitchRate * 11);
    },
    after(b) {
      if (!side) return;
      // A sill striking a rut mustn't carry it right over the roof, nor keep it on the door for ever.
      if (b.roll * side > 1.57) { b.roll = side * 1.57; b.rollRate = 0; }
      if (!heave && !door) b.rollRate = side * Math.max(2.8, b.rollRate * side);
      if (heave) {
        b.rollRate = side * Math.min(-1.8, b.rollRate * side);
        if (b.roll * side < .085) {
          const state = b.car.shed!;
          state[2] = state[3] = side = door = heave = 0; rest = 1.4 + (b.aids?.turning ?? 0) * 1.2; // the joke needs a pause: more of one for whoever has help
          b.rollRate *= .34;
        }
      }
    },
  };
}
