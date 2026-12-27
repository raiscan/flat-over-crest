/** The Couch Potato: a sofa with an engine. It has more springs than any car, and they all work at once. */
import type { Changes } from '../tuning';

export const changes: Changes = {
  chassis: {
    mass: 330, cg: .42, belly: .12, yawInertia: 190, pitchInertia: 150, rollInertia: 170,
    spring: 14500, compression: 900, rebound: 1150, antiRollFront: 1500, antiRollRear: 1500, bumpRate: 62000, fastCompression: 3600, peakLoad: 16000, drag: .62, downforce: .1,
  },
  drive: {
    idle: 1500, launch: 3900, resume: 6100, shiftUp: 5900, shiftDown: 3400, shiftTime: .14, speeds: [28, 40, 70, 104, 136],
    torque: [40, 62, 78, 86, 88, 82, 68, 46], turboShare: 0, revRise: 16500, revFall: 12000, engineBrake: 18, blip: 4600,
    rearShare: 1, centreLock: 0, axleLock: 9, inertia: .7, brake: 5200, frontBias: .55, handbrake: 3600,
  },
  steering: { rate: 5, lock: .55 },
};
