/** The Dependable Royal: one wheel in front, two behind, and a corner decides how many of them are used. */
import type { Changes } from '../tuning';

export const changes: Changes = {
  chassis: {
    feet: [0, 0, -.61, .61], mass: 520, front: .4, cg: .55, belly: .15, yawInertia: 520, pitchInertia: 520, rollInertia: 190,
    spring: 15500, compression: 1150, rebound: 1550, antiRollFront: 0, antiRollRear: 5200, bumpRate: 90000, fastCompression: 5200, peakLoad: 22000, drag: .5, downforce: .04,
  },
  drive: {
    idle: 900, launch: 3200, resume: 5100, shiftUp: 4900, shiftDown: 2900, shiftTime: .2, speeds: [30, 38, 62, 92, 124],
    torque: [48, 74, 92, 98, 96, 84, 60], turboShare: 0, revRise: 12500, revFall: 9500, engineBrake: 24, blip: 4200,
    rearShare: 1, centreLock: 0, axleLock: 5, inertia: 1.6, brake: 6800, frontBias: .45, handbrake: 5200,
  },
  steering: { rate: 4, lock: .6 },
};
