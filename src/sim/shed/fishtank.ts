/** The Fish Tank: tracks, a turret and a gun that is pointed backwards, because that way it goes forwards. */
import type { Changes } from '../tuning';

export const changes: Changes = {
  chassis: {
    mass: 5200, cg: .72, belly: .32, yawInertia: 9800, pitchInertia: 12500, rollInertia: 4300,
    spring: 168000, compression: 15500, rebound: 20500, antiRollFront: 21000, antiRollRear: 21000, bumpRate: 760000, fastCompression: 52000, peakLoad: 210000, drag: 1.5, downforce: 0,
  },
  drive: {
    idle: 750, launch: 2300, resume: 4650, shiftUp: 4400, shiftDown: 2500, shiftTime: .16, speeds: [26, 24, 42, 64, 90],
    torque: [900, 1300, 1550, 1600, 1450, 1050, 700], turboShare: 0, revRise: 8500, revFall: 6500, engineBrake: 190, blip: 3500,
    rearShare: .5, centreLock: 60, axleLock: 60, inertia: 32, brake: 66000, frontBias: .5, handbrake: 42000,
  },
  tyres: { traction: 1.15, frontGrip: 1.1, rearGrip: 1.1 }, steering: { rate: 4, lock: .5 },
};
