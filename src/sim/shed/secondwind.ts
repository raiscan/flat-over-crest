/** The freewheel lets the bike run ahead of the pedals. Only the back wheel gets the work of the rider;
 * the wind on the other hand goes on pushing over the top of a jump. */
import type { Controls, SimEvent, Trick, VehicleState } from '../../contracts';
import { EMPTY } from '../../shared/secondwind';
import { FRAME } from '../../shared/bikes';
import { saturate } from '../../shared/mathx';
import type { Changes, Tuning } from '../tuning';
import { puddle, solo } from './bikes';
import type { Antics } from './index';

const cycle = solo(FRAME.secondwind, { bank: .76, mercy: 1.45, quick: .8 });
export const lean = cycle.lean;
const base = puddle.changes;
export const changes: Changes = {
  ...base,
  chassis: { ...base.chassis, mass: 122, front: .47, cg: .63, belly: .19, yawInertia: 30, pitchInertia: 42, rollInertia: 16,
    spring: 9400, compression: 435, rebound: 690, droop: .036, bump: .067, drag: .32 },
  // The hub keeps the same cadence. Pull dies away above 40 km/h. No engine braking and no reverse, even on the back-pedal brake.
  drive: { ...base.drive, idle: 100, launch: 300, speeds: [10, 60], torque: [26, 26, 25, 21, 14, 4, 0, 0], flywheel: 0, engineBrake: 0, reverseThreshold: 0,
    pull: [1.55, 1, 1, 3], // bottom gear, fading out from walking pace
    inertia: .26, brake: 1490, frontBias: .66, resume: 5950 },
  steering: { ...base.steering, lock: .56 },
};

const STROKE = .6, PRESS = .28, FILL = .105;
function sound(events: SimEvent[], what: Trick, car: VehicleState, size: number) {
  events.push({ type: 'trick', what, pos: [...car.pos], size });
}

/** On the tape: air, falls, half turns since the start (even: left up), how long the mouth has been open. */
export function crank(onHill = false) {
  let steps = 0, time = 0, foot = 0, load = 0, held = 0, last = 0, stray = 0, creak = 0;
  let waiting = false, helped = false, pressing = false;
  return {
    prop: false, brake: 0, power: 0,
    get easy() { return helped; },
    get stray() { return stray; },
    reset(car: VehicleState) {
      this.power = this.brake = car.shed![0] = 0; this.prop = false;
      steps = time = foot = load = held = last = stray = creak = 0;
      waiting = helped = pressing = false;
    },
    press(car: VehicleState, hands: Controls, dt: number, help: number, waitingAtStart: boolean, events: SimEvent[]) {
      const state = car.shed!;
      const left = hands.brake, right = hands.throttle, down = (left > .08 ? 1 : 0) | (right > .08 ? 2 : 0);
      this.brake = Math.max(hands.handbrake, down === 3 ? Math.min(left, right) : 0);
      this.prop = !hands.aero && !this.brake && !state[3] && !(state[1] % 1);
      this.power = 0;
      if (waitingAtStart || state[1] % 1) {
        state[3] = held = stray = last = 0; waiting = false;
      } else {
        const up = steps % 2 ? 2 : 1, next = foot ? 3 - foot : up, fresh = down && down !== 3 && !(last & down);
        last = down; held = down === 2 ? held + dt : 0; creak = Math.max(0, creak - dt);
        if (this.brake) { waiting = pressing = false; load = held = 0; }
        else if (fresh) {
          // Take one slightly early squeeze. A tap at the bottom of the stroke can't be saved for later.
          if (down === next && (!foot || time >= STROKE - .09 - .03 * help)) waiting = true;
          else if (!creak && (down !== 2 || help < 2)) { sound(events, 'creak', car, .4); creak = .52; }
        }
        if (down !== next) waiting = false;
        if (!foot && (waiting || help >= 2 && held > .95 - .12 * help)) {
          foot = up; helped = !waiting; waiting = false; pressing = true; load = 0;
        }
        if (foot) {
          // Only the first squeeze counts. Spread its work over the turn, with time to ease off and change feet.
          const force = helped ? held && right * (.28 + .11 * help) : foot === 1 ? left : right;
          if (force <= .08) pressing = false;
          const work = pressing ? force * Math.min(dt, Math.max(0, PRESS - time)) / PRESS : 0;
          load += work;
          // A relief valve on the hill lets the rider keep pedalling with a full bag.
          // On the road the easy rider knows when to stop pumping.
          if (!onHill && state[0] >= 1 && work && !helped && !state[3] && !hands.aero) stray = steps % 2 ? 1 : -1;
          if (!helped || state[0] < .89) state[0] = Math.min(1, state[0] + work * FILL * (state[3] ? .1 : 1));
          this.power = load * (.72 + .28 * saturate((STROKE - time) * 6));
          time += dt;
          if (time >= STROKE - 1e-8) {
            if (!helped && foot === 2) held = 0; // give the left foot time before the easy rider takes over
            steps++; foot = time = 0;
          }
          state[2] = steps + time / STROKE;
        }
        if ((hands.aero || stray) && state[0] > (state[3] ? .001 : .025) && !this.brake) {
          if (!state[3]) sound(events, 'parp', car, state[0]);
          state[3] += dt;
        } else state[3] = stray = 0;
      }
    },
    blow(car: VehicleState, dt: number, speed: number) {
      const state = car.shed!, air = state[0];
      if (!state[3]) return 0;
      state[0] = Math.max(0, air - dt / EMPTY);
      return car.brake ? 0 : saturate((state[3] - .07) * 14) * (3 + air * 14) * saturate((40 - speed) * .2);
    },
  };
}

export function antics(tuning: Tuning): Antics {
  const rider = cycle.antics(tuning), feet = crank();
  return {
    reset(car) { rider.reset(car); feet.reset(car); },
    bars: rider.bars, after: rider.after,
    hands(b, hands, events) {
      feet.press(b.car, hands, b.dt, b.aids?.spin ?? 0, b.held, events);
      hands.throttle = feet.power; hands.brake = feet.brake; hands.handbrake = 0;
      rider.hands!(b, hands, events);
    },
    push(b, events) {
      rider.push!(b, events);
      const { car, dt, tuning: { chassis: c } } = b, state = car.shed!;
      if (feet.prop && !state[3] && Math.abs(b.ahead) < .35 && Math.abs(b.aside) < .18) {
        // One shoe on the ground until the driven tyre takes the load. On ice even the boot slides.
        // Tyres creep downhill under the brake: the shoe is quick enough for that when the lever is let go.
        const front = car.wheels[0], rear = car.wheels[2], rise = front.py - rear.py;
        if (front.contact && rear.contact && rise > 0 && rise < c.wheelbase * Math.min(.42, .6 * tuning.surfaces[rear.surface][0]))
          b.push = Math.max(b.push, -b.ahead * c.mass / dt);
      }
      if (state[3]) {
        const thrust = feet.blow(car, dt, b.ahead);
        b.push += c.mass * thrust;
        if (b.grounded) b.nose += c.pitchInertia * 1.52 * thrust;
        if (feet.stray) b.turn += c.yawInertia * feet.stray * thrust * .18;
      }
    },
  };
}
