/** The steering ram at the back, and what to do with a few tons that has got away from you. */
import type { Trick } from '../../contracts';
import { clamp, saturate } from '../../shared/mathx';
import { type Monster, TRAVEL } from '../../shared/monsters';
import type { Antics, Machine } from './index';

function antics(id: Monster, what: Trick): Antics {
  const { rear, lock, beam } = TRAVEL[id];
  let down = false, waiting = false, stand = false;
  return {
    // Charge, seconds since a trick, and the two walking beams (height of the front end above the pivot).
    reset(car) { waiting = stand = false; car.shed = [1, 0, 0, 0]; },
    hands({ car, dt, held, aids }, hands, events) {
      const s = car.shed!, w = car.wheels;
      if (hands.aero && !down) waiting = true;
      down = !!hands.aero;
      if (!held) {
        if (s[1]) { s[1] += dt; if (s[1] >= 4) s[1] = 0; s[0] = s[1] ? s[1] * .25 : 1; }
        if (waiting && !s[1]) { s[0] = 0; s[1] = dt; events.push({ type: 'trick', what, size: 1, pos: [...car.pos] }); }
        waiting = false;
      }
      const crab = beam && s[1] && s[1] < 1.75;
      if (crab && Math.abs(hands.steer) < .05) hands.steer = .26;
      // Same sign on the two sticks is sideways. Let go and it counter-steers below 54 km/h.
      const steer = w[0].steer, ask = hands.rear ? -hands.rear : crab ? clamp(steer / rear, -1, 1) : -steer / lock * saturate((15 - car.speed) / 9);
      const diff = ask * rear - w[2].steer, stroke = rear * 6.2 * dt;
      w[2].steer = w[3].steer = w[2].steer + clamp(12 * dt * diff, -stroke, stroke);
      stand = id === 'pogo' && !aids?.jumps && hands.handbrake > .5 && hands.brake > .75 && car.speed > 4;
      if (id === 'pogo' && s[1] && s[1] < .77 && !stand) hands.throttle = 1;
    },
    push(b) {
      const { car, tuning: { chassis: c }, dt, pitch, pitchRate, roll, rollRate, grounded, aids } = b;
      const t = car.shed![1], help = (aids?.jumps ?? 2) * .25;
      if (id === 'stilts' && t === dt && grounded) {
        b.lift += 3.9 * c.mass / dt;
        b.nose += .65 * c.pitchInertia / dt;
      }
      // The throttle catches the weight as the rear axle takes it. Brake and handbrake do the reverse.
      // Ease either off, and the springs and gravity take over.
      if (id === 'pogo' && (stand || t && t < 1.05) && Math.abs(roll) < .65) {
        const aim = stand ? -1.1 : (.83 - .19 * help) * saturate((1.05 - t) / .33);
        b.nose = c.pitchInertia * clamp(55 * (aim - pitch) - 14 * pitchRate, -12, 12);
      }
      // Wind the wheels down towards the road in flight. Under power, steering down the hill can save a tip.
      if (!grounded) b.nose += c.pitchInertia * (1 - help) * (car.throttle - car.brake) * 3.2;
      const catchIt = Math.max(help, saturate(-car.wheels[0].steer * roll * 5) * car.throttle);
      b.lean -= c.rollInertia * catchIt * (clamp(roll, -.85, .85) * 13 + rollRate * 3);
    },
    after(b) {
      if (b.aids?.jumps === 4 && Math.abs(b.roll) > .38 && b.roll * b.rollRate > 0) {
        b.rollRate *= Math.max(0, 1 - (Math.abs(b.roll) - .38) * 4);
      }
    },
  };
}

const crush = { postLoss: .009, bushLoss: .003, baleLoss: .034, fenceLoss: .004, poleLoss: .001, blockLoss: .023, trip: .1 };
const rubber = { rolling: .61, rough: .76, loadSensitivity: .06, rearGrip: 1.03, traction: 1.07 };
const blower = {
  turboShare: 0, bangs: true, efficiency: .91, rearShare: .57, centreLock: 1400, axleLock: 350,
  revRise: 13500, revFall: 8400, engineBrake: 155, frontBias: .57, shiftTime: .16, through: .47,
};
export const MONSTER_MACHINES: Record<Monster, Machine> = {
  stilts: {
    antics: () => antics('stilts', 'jack'),
    changes: {
      chassis: {
        mass: 7240, front: .56, cg: 1.48, belly: .54, yawInertia: 23600, pitchInertia: 23500, rollInertia: 10600,
        spring: 113000, compression: 5500, rebound: 8150, antiRollFront: -18500, antiRollRear: -19000,
        droop: TRAVEL.stilts.droop, bump: TRAVEL.stilts.bump, bumpRate: 1160000, highSpeed: 2.5, fastCompression: 54200, peakLoad: 323000, drag: 4.1, downforce: 0,
      },
      drive: {
        ...blower, idle: 860, launch: 2680, resume: 6010, shiftUp: 5790, shiftDown: 2650, speeds: [28, 48, 82, 112],
        torque: [540, 840, 1130, 1310, 1380, 1260, 1080, 870], inertia: 124, brake: 71000, handbrake: 47000,
      },
      tyres: rubber, crash: crush, steering: { lock: TRAVEL.stilts.lock, rate: 1.95 }, driver: { minPace: .33, paceRange: .31, sprint: 21 },
    },
  },
  pogo: {
    antics: () => antics('pogo', 'rearup'),
    changes: {
      chassis: {
        mass: 5360, front: .46, cg: 1.18, belly: .52, yawInertia: 13100, pitchInertia: 14400, rollInertia: 7850,
        spring: 56200, compression: 4570, rebound: 5520, antiRollFront: 3500, antiRollRear: 2300,
        droop: TRAVEL.pogo.droop, bump: TRAVEL.pogo.bump, bumpRate: 960000, highSpeed: 3.6, fastCompression: 38600, peakLoad: 261000, drag: 3.2, downforce: 0,
      },
      drive: {
        ...blower, idle: 1160, launch: 3770, resume: 7470, shiftUp: 7300, shiftDown: 3600, speeds: [36, 78, 143],
        torque: [610, 880, 1240, 1430, 1560, 1680, 1640, 1540, 1340], inertia: 106, brake: 64800, handbrake: 41300,
      },
      tyres: rubber, crash: crush, steering: { lock: TRAVEL.pogo.lock, rate: 2.8 }, driver: { minPace: .35, paceRange: .36, sprint: 29 },
    },
  },
  sixpence: {
    antics: () => antics('sixpence', 'crab'),
    changes: {
      chassis: {
        mass: 8460, front: .39, cg: 1.29, belly: .53, yawInertia: 39700, pitchInertia: 41800, rollInertia: 13300,
        spring: 115000, compression: 8700, rebound: 12300, antiRollFront: -11500, antiRollRear: -16300,
        beam: TRAVEL.sixpence.beam, droop: TRAVEL.sixpence.droop, bump: TRAVEL.sixpence.bump, bumpRate: 1340000,
        highSpeed: 2.6, fastCompression: 57200, peakLoad: 382000, drag: 4.9, downforce: 0,
      },
      drive: {
        ...blower, idle: 970, launch: 2980, resume: 6490, shiftUp: 6080, shiftDown: 3250, speeds: [31, 44, 69, 98, 134],
        torque: [720, 1020, 1300, 1430, 1520, 1550, 1450, 1320], rearShare: .67, inertia: 168, brake: 82900, handbrake: 62000,
      },
      tyres: { ...rubber, wide: 1.6 }, crash: crush, steering: { lock: TRAVEL.sixpence.lock, rate: 2.2 }, driver: { minPace: .32, paceRange: .34, sprint: 23 },
    },
  },
};
