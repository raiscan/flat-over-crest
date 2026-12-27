/** Two wheels: the Puddle Jumper, which is made for this, and the Margherita, which is made for pizza. */
import { datan } from '../../stage/dmath';
import type { Changes, Tuning } from '../tuning';
import type { Antics, Machine } from './index';

const both: Changes = {
  chassis: {
    feet: [0, 0, 0, 0], mass: 200, cg: .62, belly: .22, yawInertia: 42, pitchInertia: 38, rollInertia: 22,
    spring: 7200, compression: 520, rebound: 700, antiRollFront: 0, antiRollRear: 0, bumpRate: 30000, fastCompression: 2000, peakLoad: 9500, drag: .38, downforce: 0,
  },
  drive: {
    idle: 1600, launch: 5200, resume: 10200, shiftUp: 9800, shiftDown: 6200, shiftTime: .09, speeds: [12, 58, 82, 106, 131, 158],
    torque: [16, 24, 32, 39, 44, 47, 48, 47, 44, 39, 32, 25], turboShare: 0, revRise: 26000, revFall: 19000, engineBrake: 12, blip: 8000,
    rearShare: 1, centreLock: 0, axleLock: 0, inertia: .55, brake: 3300, frontBias: .6, handbrake: 1500,
  },
  steering: { rate: 5, lock: .5 },
};

/** A beginning: somebody who never loses their balance, and leans into a bend as far as it asks for */
const antics = ({ chassis: { rollInertia, gravity } }: Tuning): Antics => ({
  reset(car) { car.shed = [1, 0, 0, 0]; },
  push(b) { b.lean = rollInertia*(90*(datan(b.yawRate*b.ahead/gravity)-b.roll)-16*b.rollRate); },
});

export const puddle: Machine = { changes: both, antics };
export const margherita: Machine = {
  antics, changes: {
    ...both, chassis: { ...both.chassis, mass: 190, cg: .56, belly: .13 },
    drive: { ...both.drive, launch: 4600, resume: 8000, shiftUp: 7800, shiftDown: 4300, speeds: [10, 44, 72, 101], torque: [6, 10, 14, 17, 18.5, 19, 18, 15, 11, 7] },
  },
};
