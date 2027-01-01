/**
 * Four machines for the top fuel evening at the strip: a car as long as a bus, a beach sandal, a garden shed with a jet engine, and a milk float that would rather
 * stand up. None of them can turn a corner, and none of them has to.
 */
import type { Dragster } from '../../contracts';
import { clamp, saturate } from '../../shared/mathx';
import { dcos, dsin } from '../../stage/dmath';
import type { Changes } from '../tuning';
import type { Antics, Body, Machine } from './index';

/** what is odd about each of them */
interface Odd {
  /** N / (m/s)^2 that its parachute holds */ chute: number;
  /** how far it wanders when nobody helps, rad/s, and how often a second */ sway: number; often: number;
  /** little wheels behind the big ones catch it when the nose has come up so far, radians */ bars?: number;
  /** a jet: newtons at each stage of the burner. The wheels only roll */ jet?: readonly number[];
  /** it drives on its back wheels, the nose so high, radians */ stand?: number;
  /** the upper half is only hinged on: it slaps so often a second at full speed */ flap?: number;
}

/** `car.shed`: 1 (there is no trick to wait for), how fiercely it burns, how far the parachute is open, and how far the nose, the lid or the door is up: 0 to 1 */
function antics({ chute, sway, often, bars, jet, stand, flap }: Odd): Antics {
  let open = false, phase = 0, slap = 0;
  /** what the feet did in this step */ let foot = 0;
  return {
    reset(car) { open = false; phase = foot = slap = 0; car.shed = [1, 0, 0, 0]; },
    // The race pulls the ring (src/game/strip.ts). It has asked nobody to do that before the line.
    hands({ car, dt, held }, hands) {
      const s = car.shed!; foot = hands.throttle;
      if (hands.aero && !held) open = true;
      const burn = (held ? .26 : car.shifting ? .5 : .82 + .06 * Math.max(0, car.gear)) * foot;
      s[1] += (burn - s[1]) * Math.min(1, dt * (burn > s[1] ? 26 : 9));
      s[2] = open ? Math.min(1, s[2] + dt * (.6 + 5 * s[2])) : 0; // first the little one, then all of it at once
    },
    push(b) {
      const { car, dt, tuning: { chassis: c }, ahead, pitch, pitchRate, roll, rollRate } = b, s = car.shed!, help = (b.aids?.counter ?? 3) / 3;
      if (jet && car.gear > 0) {
        const thrust = jet[Math.min(jet.length, car.gear) - 1]! * foot * (car.shifting ? .6 : 1);
        b.push += thrust * dcos(pitch); b.lift += thrust * dsin(pitch); s[3] += (saturate(thrust / 30000) - s[3]) * dt * 5;
      }
      // The front wheels are little more than a bicycle's. They hang still while the nose is up, and a moment after it comes down they turn as fast as the road goes by.
      for (let i = 0; i < 2; i++) { const w = car.wheels[i]!, due = ahead / c.radius * (car.brake > .05 ? .85 : 1); if (w.contact && w.spinRate < due) w.spinRate += (due - w.spinRate) * dt * 30; }
      // It goes where its two back wheels push it, and they never push quite the same.
      phase += dt * often * (1 + .013 * Math.abs(ahead)) * 6.2832; if (phase > 6.2832) phase -= 6.2832;
      if (foot > .5 && !s[2] && ahead > 4) b.turn += c.yawInertia * Math.max(0, 1 - help) * sway * often * 6.2832 * dcos(phase) * saturate(ahead / 40);
      if (s[2]) { // it hangs on a rope at the tail: that pulls it straight, and the nose up a little
        const pull = chute * s[2] * Math.abs(ahead) * ahead; b.push -= pull; b.shove -= chute * s[2] * Math.abs(ahead) * b.aside;
        b.turn -= c.yawInertia * 3 * s[2] * b.yawRate; b.nose += .1 * pull;
      }
      if (flap) { // behind the parachute it stands wide open, like the one in front of the bath
        const fast = saturate(Math.abs(ahead) / 90); slap += dt * flap * (.25 + .75 * fast) * 6.2832; if (slap > 6.2832) slap -= 6.2832;
        const want = s[2] > .6 ? saturate(Math.abs(ahead) / 25) : .3 * saturate(Math.abs(ahead) / 12) * (.5 - .5 * dcos(slap)); s[3] += (want - s[3]) * Math.min(1, dt * 16);
      }
      if (stand) {
        const up = foot > .4 && !s[2] ? stand * saturate(ahead / 5) : 0; s[3] = saturate(pitch / stand);
        b.nose = c.pitchInertia * clamp((up ? 46 : 20) * (up - pitch) - (up ? 11 : 8) * pitchRate, -9, 11);
        b.lean -= c.rollInertia * (30 * roll + 9 * rollRate);
      } else if (bars && pitch > bars) b.nose -= c.pitchInertia * (240 * (pitch - bars) + 22 * pitchRate);
    },
    after(b) { steerAloft(b, stand ? 40 : 7); },
  };
}

/** With its front wheels in the air it is steered with the brakes at the back, one for each foot: `firm` says how well. */
function steerAloft(b: Body, firm: number): void {
  const { car, dt } = b, [left, right] = car.wheels; if (left.contact || right.contact || !b.grounded) return;
  const want = clamp(left.steer * car.speed / b.tuning.chassis.wheelbase, -.5, .5);
  b.yawRate += (want - b.yawRate) * Math.min(1, dt * firm);
}

/** Under all that power the tyres turn a tenth faster than the road goes by, so the best moment to change comes well before the limiter. */
const race = { idle: 2300, launch: 5600, resume: 7850, shiftUp: 6900, shiftDown: 2600, shiftTime: .11, turboShare: 0, bangs: true, efficiency: .92, solidRear: true, axleLock: 900, inertia: 9, revRise: 42000, revFall: 17000, engineBrake: 420, blip: 6000, handbrake: 9000, frontBias: .42, tc: [Infinity, 1.5, 1.2, 1.06] } satisfies Changes['drive'];
const firm = { belly: .1, droop: .05, bump: .06, maxSpeed: 178, minUpright: .3, airAlign: [3, 4, 5, 6] } satisfies Changes['chassis'];
const glue = { loadSensitivity: .03, gripFloor: .9, maxSpin: 900, wide: 1.5, traction: 1.05, rolling: 1.1 } satisfies Changes['tyres'];
/** nobody turns a corner with these */
const bars = { lock: .3, rate: 3, hold: 5, liftStick: 0 } satisfies Changes['steering'];

export const DRAGSTER_MACHINES: Record<Dragster, Machine> = {
  longstory: {
    changes: {
      chassis: { ...firm, mass: 1040, front: .27, cg: .42, feet: [-.42, .42, -.7, .7], yawInertia: 5700, pitchInertia: 5400, rollInertia: 260, spring: 64000, compression: 3600, rebound: 4700, antiRollFront: 4000, antiRollRear: 9000, drag: 1.02, downforce: 2.1, balance: -.08 },
      drive: { ...race, speeds: [30, 200, 318, 430, 540], torque: [3200, 3500, 4000, 4500, 4800, 5000, 5100, 5000, 4700, 4300], brake: 21000 },
      tyres: { ...glue, frontGrip: 1.4, rearGrip: 3.7 }, steering: bars,
    },
    antics: () => antics({ chute: 1.9, sway: .035, often: .42, bars: .03 }),
  },
  flipflop: {
    changes: {
      chassis: { ...firm, mass: 1150, front: .36, cg: .46, yawInertia: 2300, pitchInertia: 2100, rollInertia: 380, spring: 62000, compression: 3600, rebound: 4700, antiRollFront: 6000, antiRollRear: 9000, drag: .98, downforce: 1.7, balance: -.05 },
      drive: { ...race, speeds: [30, 190, 305, 415, 525], torque: [3100, 3400, 3900, 4400, 4700, 4900, 5000, 4900, 4600, 4200], brake: 21000 },
      tyres: { ...glue, frontGrip: 1.4, rearGrip: 3.4 }, steering: bars,
    },
    antics: () => antics({ chute: 1.9, sway: .036, often: .7, bars: .05, flap: 4 }),
  },
  shedload: {
    changes: {
      chassis: { ...firm, mass: 1350, front: .5, cg: .62, belly: .2, yawInertia: 1750, pitchInertia: 1900, rollInertia: 900, spring: 54000, compression: 3600, rebound: 4700, antiRollFront: 9000, antiRollRear: 9000, drag: 1.3, downforce: 1.1 },
      drive: { ...race, speeds: [20, 180, 295, 410, 525], torque: Array.from({ length: 10 }, () => 0), solidRear: false, rearShare: .5, axleLock: 9, centreLock: 9, inertia: 3.2, engineBrake: 0, brake: 24000, shiftTime: .16, bangs: false },
      tyres: { ...glue, wide: 1, frontGrip: 1.4, rearGrip: 2.8, rolling: .8 }, steering: { ...bars, lock: .2 }, // more at the back than in front, or a touch of the wheel turns it round
    },
    antics: () => antics({ chute: 2.3, sway: .05, often: .55, jet: [27000, 31000, 36000, 41000] }),
  },
  earlyriser: {
    changes: {
      chassis: { ...firm, mass: 1180, front: .42, cg: .5, belly: .24, yawInertia: 1500, pitchInertia: 1650, rollInertia: 560, spring: 58000, compression: 3600, rebound: 4700, antiRollFront: 6000, antiRollRear: 12000, drag: .95, downforce: .9 },
      drive: { ...race, idle: 900, launch: 5200, speeds: [18, 178, 290, 395, 505], torque: [3600, 3900, 4100, 4300, 4400, 4500, 4500, 4400, 4100, 3800], bangs: false, brake: 21000 },
      tyres: { ...glue, frontGrip: 1.4, rearGrip: 3.5 }, steering: bars,
    },
    antics: () => antics({ chute: 2, sway: .05, often: .5, stand: .4 }),
  },
};
