/** The steering ram at the back, and what to do with a few tons that has got away from you. */
import type { Trick } from '../../contracts';
import { clamp, saturate } from '../../shared/mathx';
import { dcos, dsin } from '../../stage/dmath';
import { type Monster, TRAVEL } from '../../shared/monsters';
import type { Antics, Body, Machine } from './index';

function steering(id: Monster): NonNullable<Antics['rear']> {
  const { rear } = TRAVEL[id];
  return ({ car, dt }, stick) => {
    // The return spring follows the front wheels as soon as the other thumb leaves the stick.
    const w = car.wheels;
    if (stick === undefined) w[2].steer = w[3].steer = 0;
    else {
      // A half-second turn at 90 km/h could send Pogo round 47 degrees. Keep a fifth of its help there.
      const ratio = TRAVEL[id].automatic * (id === 'pogo' ? clamp(1 - (Math.abs(car.speed) * 3.6 - 60) / 37.5, .2, 1) : 1);
      const ask = stick ? -clamp(stick, -1, 1) * rear : -w[0].steer * ratio;
      const diff = ask - w[2].steer, stroke = (stick ? 90 : 110) * Math.PI / 180 * dt;
      w[2].steer = w[3].steer = Math.abs(diff) <= stroke ? ask : w[2].steer + clamp(diff, -stroke, stroke);
    }
  };
}

// The rear springs take the weight. In the air the jet can only push along the truck's own axis.
function nozzle(b: Body, thrust: number, arm: number) {
  b.push += thrust * dcos(b.pitch);
  b.lift += thrust * dsin(b.pitch);
  if (b.car.wheels[0].contact && b.car.wheels[1].contact) b.nose += thrust * arm;
}

/** The Matador gets one charge at a time. No extra state on an ordinary run or a computer driver's car. */
export function matador(): Antics {
  const duration = 1.2, cool = 9;
  let down = false;
  return {
    reset(car) { down = false; car.shed = undefined; },
    rear: steering('stilts'),
    hands({ car, dt, held }, input, events) {
      if (held) return;
      if (input.aero && !down && !car.shed?.[3]) {
        car.shed = [0, 0, 0, 1];
        events.push({ type: 'trick', what: 'jack', size: 1, pos: [...car.pos] });
      }
      down = !!input.aero;
      const s = car.shed;
      if (!s) return;
      s[1] = Math.min(4, s[1] + dt);
      s[2] = saturate((duration - s[1]) * 5);
      s[3] -= dt / cool;
      if (s[3] < 1e-8) s[3] = 0;
      s[0] = 1 - s[3];
    },
    push(b) {
      const { car, dt, tuning } = b, s = car.shed;
      if (!s?.[2]) return;
      const u = Math.max(0, 1 - (s[1] - dt) / duration);
      const thrust = tuning.chassis.mass * 8.6 * u * u * saturate((42 - car.speed) / 14); // along the jet, even on a climb
      nozzle(b, thrust, .53 - .31 * car.throttle);
    },
  };
}

function antics(id: Monster, what: Trick, jet = false): Antics {
  const { beam } = TRAVEL[id];
  let hot = false, down = false, waiting = false, stand = false, side = 1;
  return {
    // Charge, seconds since a trick, and the two walking beams (height of the front end above the pivot).
    reset(car) { hot = waiting = stand = false; car.shed = [1, 0, 0, 0]; },
    hands({ car, dt, held, aids }, hands, events) {
      const s = car.shed!;
      // Stilts has no walking beams. Its last two numbers can carry the flame and heat to the film and the other driver.
      if (jet) {
        if (held) return;
        const lit = !!hands.aero && !hot;
        if (lit && !s[2]) { s[1] = 0; events.push({ type: 'trick', what, size: 1, pos: [...car.pos] }); }
        s[1] = lit || s[1] && s[1] < 4 ? s[1] + dt : 0;
        s[2] = lit ? Math.min(1, Math.max(.6, s[2] + 3 * dt)) : 0;
        s[3] = saturate(s[3] + (lit ? dt : -dt) / 4);
        if (s[3] > 1 - 1e-8) { s[3] = 1; hot = true; }
        if (s[3] < 1e-8) { s[3] = 0; if (!hands.aero) hot = false; }
        s[0] = 1 - s[3];
        return;
      }
      if (hands.aero && !down) waiting = true;
      down = !!hands.aero;
      if (!held) {
        if (s[1]) { s[1] += dt; if (s[1] >= 4) s[1] = 0; s[0] = s[1] ? s[1] * .25 : 1; }
        if (waiting && !s[1]) { s[0] = 0; s[1] = dt; events.push({ type: 'trick', what, size: 1, pos: [...car.pos] }); }
        waiting = false;
      }
      if (beam && s[1] === dt) side = hands.steer < 0 ? -1 : 1;
      stand = id === 'pogo' && !aids?.jumps && hands.handbrake > .5 && hands.brake > .75 && car.speed > 4;
      if (id === 'pogo' && s[1] && s[1] < .77 && !stand) hands.throttle = 1;
    },
    rear: steering(id),
    push(b) {
      const { car, tuning: { chassis: c }, dt, pitch, pitchRate, roll, rollRate, grounded, aids } = b;
      const t = car.shed![1], help = (aids?.jumps ?? 2) * .25;
      if (jet) {
        const thrust = car.shed![2] * c.mass * 8.6 * saturate((46 - b.ahead) / 15);
        nozzle(b, thrust, .89 - .55 * car.throttle);
      } else if (id === 'stilts' && t === dt && grounded) {
        b.lift += 3.9 * c.mass / dt;
        b.nose += .65 * c.pitchInertia / dt;
      }
      // Four legs at the back give one sideways kick. It works even with the steering pump switched off.
      if (beam && t === dt && grounded) {
        b.shove += side * 4.55 * c.mass / dt;
        b.lift += 2.18 * c.mass / dt;
        b.lean += side * .66 * c.rollInertia / dt;
      }
      // The throttle catches the weight as the rear axle takes it. Brake and handbrake do the reverse.
      // Ease either off, and the springs and gravity take over.
      if (id === 'pogo' && (stand || t && t < 1.05) && Math.abs(roll) < .65) {
        const aim = stand ? -1.1 : (.83 - .19 * help) * saturate((1.05 - t) / .33);
        b.nose = c.pitchInertia * clamp(55 * (aim - pitch) - 14 * pitchRate, -12, 12);
      }
      // Wind the wheels down towards the road in flight. Under power, steering down the hill can save a tip.
      if (!grounded) b.nose += c.pitchInertia * (1 - help) * (car.throttle - car.brake) * 3.2;
      // At positive roll the left wheel is low. Positive steer puts it back under the driver.
      const catchIt = Math.max(help, grounded ? saturate(car.wheels[0].steer * roll * 13) * car.throttle : 0);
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
// A narrow strip of tread on the outside of a rolled tyre cannot carry the whole cornering load.
const rubber = { rolling: .61, rough: .76, loadSensitivity: .22, gripFloor: .52, slideRate: 1.16, frontGrip: .94, rearGrip: 1.008, traction: 1.07 };
const blower = {
  turboShare: 0, bangs: true, efficiency: .91, rearShare: .57, centreLock: 1400, axleLock: 350,
  revRise: 13500, revFall: 8400, engineBrake: 155, frontBias: .57, shiftTime: .16, through: .47,
};
export const MONSTER_MACHINES: Record<Monster, Machine> = {
  stilts: {
    antics: (_, __, jet) => antics('stilts', 'jack', jet),
    changes: {
      chassis: {
        mass: 7240, front: .56, cg: 1.427, belly: .54, yawInertia: 23600, pitchInertia: 23500, rollInertia: 10600,
        spring: 113000, compression: 5500, rebound: 8150, antiRollFront: 1500, antiRollRear: 1000,
        droop: TRAVEL.stilts.droop, bump: TRAVEL.stilts.bump, bumpRate: 1160000, highSpeed: 2.5, fastCompression: 54200, peakLoad: 323000, drag: 4.1, downforce: 0,
      },
      drive: {
        ...blower, idle: 860, launch: 2680, resume: 6010, shiftUp: 5790, shiftDown: 2650, speeds: [28, 48, 82, 112],
        torque: [540, 840, 1130, 1310, 1380, 1260, 1080, 870], inertia: 124, brake: 71000, handbrake: 47000,
      },
      tyres: { ...rubber, frontGrip: .842, rearGrip: .887, traction: 1.18 }, crash: crush, steering: { lock: TRAVEL.stilts.lock, rate: 1.95 }, driver: { minPace: .33, paceRange: .31, sprint: 21 },
    },
  },
  pogo: {
    antics: () => antics('pogo', 'rearup'),
    changes: {
      chassis: {
        mass: 5360, front: .46, cg: 1.18, belly: .52, yawInertia: 13100, pitchInertia: 14400, rollInertia: 7850,
        spring: 56200, compression: 4570, rebound: 5520, antiRollFront: 16500, antiRollRear: 15300,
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
        mass: 8460, front: .39, cg: 1.235, belly: .53, yawInertia: 39700, pitchInertia: 41800, rollInertia: 13300,
        spring: 115000, compression: 8700, rebound: 14100, antiRollFront: 18500, antiRollRear: 14300,
        beam: TRAVEL.sixpence.beam, droop: TRAVEL.sixpence.droop, bump: TRAVEL.sixpence.bump, bumpRate: 1340000,
        highSpeed: 2.6, fastCompression: 57200, peakLoad: 382000, drag: 4.9, downforce: 0,
      },
      drive: {
        ...blower, idle: 970, launch: 2980, resume: 6490, shiftUp: 6080, shiftDown: 3250, speeds: [31, 44, 69, 98, 134],
        torque: [720, 1020, 1300, 1430, 1520, 1550, 1450, 1320], rearShare: .67, inertia: 168, brake: 82900, handbrake: 62000,
      },
      // Each rear pair is rated for twice what one front tyre carries. The four shares must still add up to four.
      tyres: { ...rubber, frontGrip: .838, rearGrip: .88, traction: 1.195, wide: 4 / 3 }, crash: crush, steering: { lock: TRAVEL.sixpence.lock, rate: 2.2 }, driver: { minPace: .32, paceRange: .34, sprint: 23 },
    },
  },
};
