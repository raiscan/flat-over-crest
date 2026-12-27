/** The Runner Bean: the smallest car there is, and the best seat is on its roof. */
import type { Changes } from '../tuning';

export const changes: Changes = {
  chassis: {
    mass: 720, cg: .5, belly: .14, yawInertia: 660, pitchInertia: 640, rollInertia: 260,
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
