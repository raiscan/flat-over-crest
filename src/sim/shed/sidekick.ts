/** The Sidekick: a motorcycle with a chair at its side, and the co-driver in the chair. */
import type { Changes } from '../tuning';

export const changes: Changes = {
  chassis: {
    mass: 390, cg: .5, belly: .15, yawInertia: 150, pitchInertia: 95, rollInertia: 90,
    spring: 12500, compression: 840, rebound: 1080, antiRollFront: 0, antiRollRear: 1400, bumpRate: 52000, fastCompression: 3300, peakLoad: 15000, drag: .5, downforce: 0,
  },
  drive: {
    idle: 1000, launch: 3600, resume: 6100, shiftUp: 5900, shiftDown: 3500, shiftTime: .15, speeds: [20, 48, 76, 105, 138],
    torque: [38, 58, 72, 80, 82, 76, 62, 42], turboShare: 0, revRise: 14500, revFall: 10500, engineBrake: 20, blip: 4700,
    rearShare: 1, centreLock: 0, axleLock: 4, inertia: .8, brake: 5200, frontBias: .5, handbrake: 3000,
  },
  steering: { rate: 4.6, lock: .55 },
};
