/** The figures of the trucks, as in tuning.ts. They stand here because each is used twice: in the garage, and in the shed by the same truck in fancy dress (shed/trucks.ts). */
import type { TRUCKS } from '../contracts';
import type { Changes } from './tuning';

export const TRUCK_CHANGES: Record<(typeof TRUCKS)[number], Changes> = {
  // Ten and a half tons, two diesels of 11.6 litres with three turbochargers and a thousand horsepower each, one for the front axle and one for the rear, and a box as tall as a house. All that is heavy lies between the axles, down in the frame.
  daft: {
    chassis: {
      mass: 10500, front: .48, cg: .94, belly: .62, yawInertia: 54500, pitchInertia: 57100, rollInertia: 11500,
      spring: 194500, compression: 14600, rebound: 21500, antiRollFront: -24100, antiRollRear: -24100, droop: .144, bump: .216,
      bumpRate: 2240000, highSpeed: 2, fastCompression: 112000, peakLoad: 551000, drag: 2, downforce: 0,
    },
    drive: {
      idle: 700, launch: 1600, resume: 2330, shiftUp: 2230, shiftDown: 1320, shiftTime: .18, through: .75, // six long gears that change under load: the pressure stays up
      speeds: [20, 60, 88, 126, 174, 234, 312],
      torque: [700, 1200, 1800, 2400, 3500, 5700, 7700, 8900, 8750, 7900, 7120, 6460, 4900, 2400], step: 200, // two stages of turbochargers: all two thousand horses from 1600 to 2250
      turboShare: .5, boostStart: 750, boostFull: 1300, spool: 4, dump: 3, diesel: true, revRise: 3600, revFall: 2300, engineBrake: 900, blip: 1900,
      efficiency: .96, rearShare: .58, centreLock: 5000, axleLock: 220, inertia: 70, brake: 78800, frontBias: .56, handbrake: 51600,
    },
    tyres: { frontGrip: .8, rearGrip: .84, rolling: .5 },
    steering: { rate: 2.6, lock: .58, liftStart: 45, liftFull: 75, liftStick: 1.4 }, // in a long bend its foot stays down: a moment without it, and the pressure is gone
    driver: { minPace: .3, paceRange: .27, sprint: 56, braking: .8 }, // 84 m/s, more than it will ever do; and with that much power a calmer hand
  },
  // The small one: short, light on its feet for six tons, and out of breath as soon as the road is straight.
  leek: {
    chassis: {
      mass: 6400, front: .52, cg: .70, belly: .46, yawInertia: 19333, pitchInertia: 20933, rollInertia: 7040,
      spring: 125000, compression: 9200, rebound: 13500, antiRollFront: -18000, antiRollRear: -18000, droop: .136, bump: .204,
      bumpRate: 1360000, highSpeed: 2, fastCompression: 68000, peakLoad: 340000, drag: 2.5, downforce: 0,
    },
    drive: {
      idle: 650, launch: 1100, resume: 2700, shiftUp: 2330, shiftDown: 1330, shiftTime: .24,
      speeds: [14, 24, 38, 57, 82, 112, 142],
      torque: [165, 290, 410, 485, 535, 700, 840, 960, 985, 980, 960, 925, 890, 830, 660, 260], step: 200,
      turboShare: .4, boostStart: 900, boostFull: 1500, spool: 1.9, dump: 5, diesel: true, revRise: 4400, revFall: 2700, engineBrake: 150, blip: 2200,
      rearShare: .55, centreLock: 120, axleLock: 100, inertia: 30, brake: 48000, frontBias: .58, handbrake: 31000,
    },
    tyres: { frontGrip: .84, rearGrip: .86 },
    steering: { rate: 3.1, lock: .66 },
    driver: { minPace: .34, paceRange: .36, sprint: 26 },
  },
  // An old truck with a newer engine: never in a hurry, and it pulls hardest where others stall
  grandad: {
    chassis: {
      mass: 7600, front: .48, cg: .78, belly: .46, yawInertia: 30558, pitchInertia: 32458, rollInertia: 8360,
      spring: 181000, compression: 12000, rebound: 17600, antiRollFront: -32000, antiRollRear: -32000, droop: .112, bump: .168,
      bumpRate: 1700000, highSpeed: 2, fastCompression: 84000, peakLoad: 400000, drag: 2.9, downforce: 0,
    },
    drive: {
      idle: 600, launch: 1000, resume: 2320, shiftUp: 1990, shiftDown: 1060, shiftTime: .36,
      speeds: [12, 20, 33, 51, 76, 106, 143],
      torque: [205, 410, 710, 980, 1155, 1290, 1385, 1420, 1420, 1375, 1290, 1155, 870, 285], step: 200,
      turboShare: .3, boostStart: 700, boostFull: 1200, spool: 1.5, dump: 4, diesel: true, revRise: 3000, revFall: 2000, engineBrake: 190, blip: 1700,
      rearShare: .5, centreLock: 145, axleLock: 125, inertia: 42, brake: 57000, frontBias: .56, handbrake: 36000,
    },
    tyres: { frontGrip: .79, rearGrip: .82, rolling: .82 },
    steering: { rate: 2.5, lock: .57 },
    driver: { minPace: .32, paceRange: .36, sprint: 26 },
  },
  // Three axles, of which the pair behind counts as one. The quickest of the four where it is straight; to turn round it has to come back.
  millepiedi: {
    chassis: {
      mass: 9600, front: .4, cg: .84, belly: .5, yawInertia: 42888, pitchInertia: 45288, rollInertia: 10560,
      spring: 188000, compression: 13800, rebound: 20200, antiRollFront: -24000, antiRollRear: -24000, droop: .136, bump: .204,
      bumpRate: 2100000, highSpeed: 2, fastCompression: 104000, peakLoad: 510000, drag: 2.7, downforce: 0,
    },
    drive: {
      idle: 650, launch: 1100, resume: 2400, shiftUp: 2070, shiftDown: 1240, shiftTime: .22,
      speeds: [14, 20, 30, 43, 60, 84, 113, 144, 174], // eight of them
      torque: [220, 430, 680, 795, 905, 1255, 1555, 1775, 1805, 1730, 1575, 1370, 1115, 730], step: 200,
      turboShare: .45, boostStart: 850, boostFull: 1400, spool: 2, dump: 5, diesel: true, revRise: 3800, revFall: 2400, engineBrake: 300, blip: 1900,
      rearShare: .6, centreLock: 200, axleLock: 175, inertia: 80, brake: 72000, frontBias: .5, handbrake: 47000,
    },
    tyres: { frontGrip: .78, rearGrip: .83 },
    steering: { rate: 2.5, lock: .46 },
    driver: { minPace: .32, paceRange: .35, sprint: 29 },
  },
  // Tall, heavy and full of tools: it rolls into every corner like a boat into a wave, and comes back up afterwards
  kitchensink: {
    chassis: {
      mass: 10000, front: .47, cg: .78, belly: .5, yawInertia: 43533, pitchInertia: 46033, rollInertia: 11000,
      spring: 208000, compression: 12500, rebound: 18500, antiRollFront: -57000, antiRollRear: -57000, droop: .128, bump: .192,
      bumpRate: 2200000, highSpeed: 2, fastCompression: 108000, peakLoad: 530000, drag: 3.9, downforce: 0,
    },
    drive: {
      idle: 600, launch: 1000, resume: 2200, shiftUp: 1910, shiftDown: 1080, shiftTime: .3,
      speeds: [12, 19, 30, 45, 66, 94, 122, 148], // seven
      torque: [265, 530, 835, 1020, 1355, 1785, 2020, 2120, 2080, 1875, 1645, 1315, 970], step: 200,
      turboShare: .4, boostStart: 800, boostFull: 1300, spool: 1.8, dump: 4, diesel: true, revRise: 3200, revFall: 2100, engineBrake: 310, blip: 1700,
      rearShare: .5, centreLock: 205, axleLock: 180, inertia: 85, brake: 75000, frontBias: .56, handbrake: 49000,
    },
    tyres: { frontGrip: .80, rearGrip: .83, rough: 10 },
    steering: { rate: 2.5, lock: .57 },
    driver: { minPace: .32, paceRange: .35, sprint: 28 },
  },
};

/** The career sells the Daft as the removal van it once was. This is what turns its back wheels as it is sold, with bigger turbochargers, and with one of its two race engines. With the second it has the figures above (`plinth` in workshop.ts). */
const van: Changes['drive'] = { single: true, rearShare: 1, centreLock: 0, idle: 600, launch: 1100, shiftDown: 950, through: 0, revRise: 3000, revFall: 2100, engineBrake: 300, speeds: [14, 22, 34, 51, 74, 104, 140] };
export const VAN_ENGINES: readonly Changes['drive'][] = [
  { ...van, torque: [227, 415, 633, 870, 1118, 1335, 1454, 1483, 1464, 1385, 1236, 1048, 752, 297], turboShare: .35, boostStart: 700, boostFull: 1200, spool: 2.4 },
  { ...van, torque: [230, 420, 640, 880, 1200, 1560, 1860, 2030, 2060, 1980, 1780, 1500, 1060, 420], turboShare: .45, boostStart: 850, boostFull: 1450, spool: 2 },
  { single: true, rearShare: 1, centreLock: 0, shiftDown: 1250, engineBrake: 450, speeds: [18, 36, 55, 82, 118, 164, 224], torque: TRUCK_CHANGES.daft.drive!.torque!.map(nm => nm / 2) },
];

/** The Daft for the shed (shed/trucks.ts): everything thrown out that weighs something but the sofa, everything opened that can be opened. Nobody has counted the horses. Soft springs, so that its nose comes up. */
const { chassis, drive, tyres, steering, driver } = TRUCK_CHANGES.daft;
export const DAFTER: Changes = {
  chassis: {
    ...chassis, mass: 9000, cg: .88, yawInertia: 46700, pitchInertia: 48900, rollInertia: 9900, spring: 125000, compression: 11000, rebound: 16500, antiRollFront: -10000, antiRollRear: -10000,
    bumpRate: 1920000, fastCompression: 96000, peakLoad: 472000,
  },
  drive: { ...drive, speeds: [20, 66, 97, 138, 190, 255, 340], torque: drive!.torque!.map(nm => Math.round(nm * 1.12)), rearShare: .64, spool: 6, brake: 74000, handbrake: 44200 },
  tyres: { ...tyres, frontGrip: .84, rearGrip: .92, traction: 1.2 }, steering, driver,
};
