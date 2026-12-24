import { CAR_SPEC, type CarId } from '../contracts';

const standard = CAR_SPEC.vesper;

// SI except engine speed (rpm) and gearbox redline speeds (km/h).
// Wheel coordinates match the Vesper model. Spring and damper rates
// are per wheel. Positive roll raises the right side of the body.
export const chassis = {
  hz: 240, gravity: 9.81, mass: 1230, wheelbase: standard.wheelbase, track: standard.track, radius: standard.radius,
  cg: .49, yawInertia: 1750, pitchInertia: 1580, rollInertia: 585,
  spring: 34500, compression: 2900, rebound: 4100, antiRollFront: 8200, antiRollRear: 6800,
  droop: .115, bump: .11, bumpRate: 185000, damperSpeed: 4.5, damperFilter: 45,
  // Extra compression damping above shaft speed, before the bump stops.
  highSpeed: 2.6, fastCompression: 12000, peakLoad: 49000, slopeFilter: 18, maxSlope: .8,
  drag: .54, downforce: .48, // N / (m/s)^2
  airAlign: [1.2, 3, 4.5, 6], airDamping: 1.8, landingSpeed: 1.25,
  belly: .17, roof: standard.size[1], roofWidth: .64, roofLength: 1.03,
  minUpright: .25, probeRoof: .65, skidPlateFriction: .23, bodyFriction: .6, scrapeSpeed: 1, impactSpeed: 2, scrapeDelay: .15,
  maxPitch: 1.42, maxTiltRate: 6, maxYawRate: 4.5, maxSpeed: 85,
};

// The gear table sets overall reduction including the final drive.
// Cutoff and resume rpm give the limiter hysteresis.
export const drive = {
  idle: 1050, launch: 3550, limit: standard.limit, resume: 7300, shiftUp: 7000,
  shiftDown: 4100, shiftTime: .115, reverseDelay: .38, reverseThreshold: .65,
  speeds: [46, 62, 92, 122, 149, 172, 193], // reverse, 1..6 at limit
  torque: [130, 200, 306, 399, 432, 416, 360, 300, 220], // Nm at 1000 rpm intervals, full boost
  efficiency: .9, turboShare: .37, spool: 4.3, dump: 8, limiterSpool: .65, boostStart: 1450, boostFull: 3400,
  revRise: 15500, revFall: 10400, engineBrake: 48, blip: 5700, blipThrottle: .55,
  rearShare: .56, axleLock: 9, centreLock: 11, // Nm / (rad/s) viscous LSDs
  inertia: 3.6, brake: 18400, frontBias: .61, handbrake: 12000, // total equivalent N at tyres
  abs: .965, tc: [Infinity, 1.04, .97, .88], tcCut: 2.1,
};

// Peak friction, lateral and longitudinal slip at the shoulder of the curve,
// sliding loss, rolling resistance, speed-dependent drag, fine relief (metres).
export const surfaces = [
  [.84, .155, .13, .12, .030, .0003, .003], // gravel
  [.72, .19, .16, .10, .055, .0007, .005], // loose gravel
  [.57, .21, .18, .14, .09, .0015, .004], // mud
  [.86, .16, .13, .14, .032, .0004, .003], // dirt
  [.67, .21, .18, .12, .085, .0013, .006], // sand
  [1.12, .088, .09, .21, .013, .0001, .0003], // tarmac
  [.79, .105, .11, .19, .016, .0002, .0005], // wet
  [.64, .17, .14, .115, .036, .0004, .003], // snow
  [.48, .24, .21, .08, .18, .003, .009], // deep snow
  [.29, .13, .12, .18, .014, .0001, .001], // ice
  [.55, .18, .16, .19, .09, .0013, .007], // grass
  [.5, .22, .2, .12, .16, .002, .012], // forest
  [.74, .12, .12, .16, .055, .0006, .009], // rock
  [.47, .2, .17, .1, .072, .004, .002], // water
  [.63, .125, .12, .2, .024, .0003, .002], // wood
  [.3, .24, .2, .1, .5, .045, .002], // a lake
] as const;

export const tyres = {
  loadSensitivity: .10, gripFloor: .72, wetLoss: .085, lowSpeed: 3.7,
  bite: 1.85, slideRate: .62, digging: .055, rollingSpeed: .8,
  /** a lake: metres per second down, and how deep at most */ sinking: .75, depth: .95,
  chatterX: 13.9, chatterZ: 18.3, splashFull: 30, splashSpeed: 4, splashDelay: .22,
  maxSpin: 225, rearHandGrip: .35, frontGrip: 1, rearGrip: 1, traction: 1,
};

// Entries in counter, yawHelp and slipLimit correspond to assists 0, 1, 2, 3.
// Larger speedScale gives less lock at speed. Larger rate gives faster turn-in.
export const steering = {
  lock: .565, speedScale: .0037, rate: 3.6, rateSpeed: .085, returnRate: 1.5, ratio: 11.5,
  counter: [0, .46, .5, .66], yawHelp: [0, 3.8, 4.4, 6], slipLimit: [0, .18, .16, .115],
  // Assist 2: how fast the car takes up the turn asked for (1/s), and the most it asks of the grip.
  hold: 6, holdGrip: 1.3,
  // It eases off from this share of the best driver's speed, over so many m/s, then brakes.
  easeFrom: .9, easeOver: 4, brakeFrom: 1.05, brakeOver: 6, brakeMost: .6,
  // Ease power on a large stick deflection at speed to leave grip for turning.
  liftStart: 27, liftFull: 40, liftStick: .44, spinGain: 3, yawDamping: .12, easySkill: .55, maxCorrection: .32, helpSpeed: 6, easyOverride: .38,
};

// A capsule extends "end" metres either side of centre, plus its radius.
// spin and trip couple the normal impulse to yaw and roll respectively.
export const crash = {
  cell: 10, restitution: .08, wallFriction: .17,
  spin: .21, trip: .19, snowCrush: .38, snowSpring: 330, snowDamping: 34, snowFriction: .27,
  postLoss: .055, bushLoss: .022, baleLoss: .19, eventDelay: .12, eventSpeed: .65,
};

// Pace is the usable fraction of lateral grip, interpolated by skill.
// Steering preview is near (m) plus preview (s) times forward speed.
export const driver = {
  minPace: .4, paceRange: .39, cruise: 28, sprint: 23, braking: .64,
  jumpBend: .0018, jumpCrest: .004, minSpeed: 4, jumpSpeed: 23, jumpSprint: 16, crestAllowance: .72, preview: .34, near: 3,
  maxDemand: .81, brakePreview: .24, maintenance: .16, lineLoss: .085, lineTolerance: 1.25, angleLoss: .35,
  response: .8, yawDamping: .09, throttleGain: .55, brakeGain: .33,
};

type Changes = {
  chassis?: Partial<Omit<typeof chassis, "wheelbase" | "track" | "radius" | "roof">>;
  drive?: Partial<Omit<typeof drive, "limit">>;
  tyres?: Partial<typeof tyres>;
  steering?: Partial<typeof steering>;
  driver?: Partial<typeof driver>;
};

// Only changes from the Vesper belong here. The larger tyres have more
// longitudinal bite under power. Axle grip changes also affect braking.
const changes: Record<CarId, Changes> = {
  vesper: {},
  tarn: {
    chassis: { yawInertia: 1690, antiRollRear: 8100 },
    drive: { rearShare: .61 },
    tyres: { rearGrip: .985 },
  },
  trophee: {
    chassis: {
      mass: 1650, cg: .435, belly: .16, yawInertia: 2730, pitchInertia: 2410, rollInertia: 850,
      spring: 47800, compression: 4100, rebound: 5900, antiRollFront: 12200, antiRollRear: 9000,
      bumpRate: 245000, highSpeed: 1.65, fastCompression: 16000, peakLoad: 65000, drag: .5, downforce: .63,
    },
    drive: {
      idle: 900, launch: 2800, resume: 6660, shiftUp: 6300, shiftDown: 3100, shiftTime: .095,
      speeds: [48, 82, 126, 166, 202, 237, 270],
      torque: [350, 720, 1070, 1230, 1260, 1220, 1110, 920],
      turboShare: .46, boostStart: 950, boostFull: 2350, spool: 5.6,
      revRise: 14200, engineBrake: 74, blip: 4900, rearShare: .54, centreLock: 18,
      inertia: 4.8, brake: 22300, handbrake: 15800, tc: [Infinity, 1.025, .97, .9], tcCut: 1.55,
    },
    tyres: { maxSpin: 265, traction: 1.085, frontGrip: .96, rearGrip: .985 },
    steering: { rate: 3.2, speedScale: .0041, liftStart: 23, liftFull: 35, liftStick: .38,
      counter: [0, .5, .55, .72], yawHelp: [0, 5, 5.6, 7] },
    driver: { braking: .58, throttleGain: .28, maintenance: .095, brakePreview: .29 },
  },
  dorata: {
    chassis: {
      mass: 1400, cg: .405, belly: .15, yawInertia: 1740, pitchInertia: 1870, rollInertia: 665,
      spring: 41800, compression: 3550, rebound: 4850, antiRollFront: 9800, antiRollRear: 10800,
      bumpRate: 219000, highSpeed: 1.65, fastCompression: 14100, peakLoad: 57000, drag: .47, downforce: .62,
    },
    drive: {
      idle: 1150, launch: 4500, resume: 8400, shiftUp: 8100, shiftDown: 5050, shiftTime: .08,
      speeds: [48, 74, 111, 147, 181, 214, 244],
      torque: [120, 210, 290, 375, 455, 520, 565, 575, 550, 480],
      turboShare: 0, revRise: 23200, revFall: 15600, engineBrake: 56, blip: 6800,
      rearShare: .69, centreLock: 17, axleLock: 11, inertia: 4.1, brake: 21000, handbrake: 13900,
      tc: [Infinity, .99, .94, .88], tcCut: 1.35,
    },
    tyres: { traction: 1.06, frontGrip: 1.02, rearGrip: .985 },
    steering: { rate: 4.7, lock: .59, speedScale: .00335, liftStart: 25, liftFull: 37, liftStick: .4,
      counter: [0, .56, .62, .76], yawHelp: [0, 5.4, 6, 7.4] },
    driver: { throttleGain: .4, maintenance: .115, brakePreview: .27 },
  },
  // Light, short, driven by the rear wheels alone: slow away from a corner, quick into it.
  lama: {
    chassis: {
      mass: 960, cg: .41, belly: .16, yawInertia: 1190, pitchInertia: 1080, rollInertia: 420,
      spring: 27500, compression: 2300, rebound: 3250, antiRollFront: 7100, antiRollRear: 5600,
      bumpRate: 150000, highSpeed: 2.2, fastCompression: 9600, peakLoad: 40000, drag: .43, downforce: .46,
    },
    drive: {
      idle: 1200, launch: 5000, resume: 8500, shiftUp: 8200, shiftDown: 5200, shiftTime: .1,
      speeds: [44, 62, 88, 115, 142, 167, 192],
      torque: [70, 120, 178, 232, 272, 298, 314, 318, 304, 262],
      turboShare: 0, revRise: 22000, revFall: 14800, engineBrake: 38, blip: 6600,
      rearShare: 1, centreLock: 0, axleLock: 15, inertia: 2.7, brake: 14400, frontBias: .55, handbrake: 9600,
      tc: [Infinity, .98, .92, .84], tcCut: 1.7,
    },
    tyres: { traction: 1.12, frontGrip: 1.03, rearGrip: 1.05 },
    steering: { rate: 4.6, speedScale: .0035, counter: [0, .6, .68, .8], yawHelp: [0, 5.2, 6, 7.4] },
    driver: { throttleGain: .4, maintenance: .13 },
  },
  // The all-rounder: short overhangs, even balance, pull from low down.
  dado: {
    chassis: {
      mass: 1130, cg: .495, yawInertia: 1470, pitchInertia: 1390, rollInertia: 545,
      spring: 32000, compression: 2700, rebound: 3800, antiRollFront: 7600, antiRollRear: 7200, drag: .58, downforce: .42,
    },
    drive: {
      resume: 7100, shiftUp: 6750, shiftDown: 3900, speeds: [45, 60, 88, 116, 142, 165, 187],
      torque: [120, 190, 298, 398, 432, 414, 354, 282, 200],
      rearShare: .53, spool: 4.6, brake: 17000, inertia: 3.3, handbrake: 11200,
    },
    steering: { rate: 3.9 },
  },
  // The strongest of the rally cars. The boost comes late and all at once; the wings hold it down when it is fast.
  bock: {
    chassis: {
      mass: 1100, cg: .47, yawInertia: 1620, pitchInertia: 1420, rollInertia: 560,
      spring: 32500, compression: 2750, rebound: 3900, antiRollFront: 8700, antiRollRear: 7700, drag: .66, downforce: 1.02,
    },
    drive: {
      idle: 1100, launch: 4300, resume: 7900, shiftUp: 7600, shiftDown: 4600, speeds: [46, 66, 98, 130, 160, 188, 212],
      torque: [110, 165, 260, 400, 520, 560, 545, 490, 405, 300],
      turboShare: .5, spool: 3.2, boostStart: 1900, boostFull: 3900, revRise: 16500,
      rearShare: .5, centreLock: 14, brake: 17300, handbrake: 11600, tc: [Infinity, 1.02, .96, .87], tcCut: 1.8,
    },
    tyres: { frontGrip: .99, traction: 1.03 },
    steering: { rate: 3.9, yawHelp: [0, 4.6, 5.2, 6.8] },
    driver: { throttleGain: .45, brakePreview: .26 },
  },
  // A flat engine sits low: little roll, an easy slide.
  fubuki: {
    chassis: { cg: .455, yawInertia: 1710, rollInertia: 560, antiRollRear: 7900, downforce: .56 },
    drive: {
      resume: 7500, shiftUp: 7200, speeds: [46, 63, 93, 123, 151, 175, 197],
      torque: [130, 205, 312, 416, 452, 436, 380, 310, 232], rearShare: .6, spool: 4.5,
    },
    steering: { rate: 3.75 },
  },
  // Clever differentials turn it in; petrol burnt in the exhaust keeps the turbo awake.
  oni: {
    chassis: { yawInertia: 1660, spring: 36000, compression: 3050, rebound: 4300, antiRollFront: 8800, antiRollRear: 9200, drag: .57, downforce: .62 },
    drive: {
      resume: 7300, shiftUp: 6800, shiftDown: 3850, torque: [140, 225, 360, 470, 480, 432, 358, 280, 200],
      rearShare: .56, centreLock: 15, spool: 7, dump: 3.5, boostStart: 1200, boostFull: 2950, tc: [Infinity, 1.02, .96, .87],
    },
    tyres: { frontGrip: 1.015, rearGrip: .985 },
    steering: { rate: 4.4, lock: .58, counter: [0, .5, .55, .7] },
  },
  // Thirty years younger than the others: long springs, big wings, an electric motor that fills every hole in the torque.
  baram: {
    chassis: {
      mass: 1260, cg: .455, yawInertia: 1790, pitchInertia: 1600, rollInertia: 610,
      spring: 35500, compression: 3150, rebound: 4400, antiRollFront: 8600, antiRollRear: 8200, droop: .13, bump: .125, drag: .66, downforce: 1.3,
    },
    drive: {
      idle: 1300, launch: 4400, resume: 8200, shiftUp: 7900, shiftDown: 4700, shiftTime: .07, speeds: [46, 70, 102, 134, 163, 188, 208],
      torque: [230, 300, 390, 446, 456, 446, 424, 388, 330, 260],
      turboShare: .12, spool: 8, revRise: 17500, revFall: 12500, rearShare: .52, centreLock: 14, brake: 20000, handbrake: 12800, tc: [Infinity, 1.02, .97, .89],
    },
    tyres: { frontGrip: 1.012, rearGrip: 1.012, traction: 1.03 },
    steering: { rate: 4.3 },
    driver: { throttleGain: .45 },
  },
};

export function tuningFor(id: CarId) {
  const spec = CAR_SPEC[id], delta = changes[id];
  // CAR_SPEC stores size in game-axis order (width, height, length).
  const [width, roof, length] = spec.size;
  const { wheelbase, track, radius, limit } = spec;
  return {
    chassis: {
      ...chassis, ...delta.chassis, wheelbase, track, radius, roof,
      roofWidth: chassis.roofWidth*(width/standard.size[0]),
      roofLength: chassis.roofLength*(length/standard.size[2]),
    },
    drive: { ...drive, ...delta.drive, limit },
    // Keep the Vesper capsule exactly 1.29 m to either side of centre.
    crash: { ...crash, radius: width/2, end: Math.round((length-width)*500)/1000 },
    tyres: { ...tyres, ...delta.tyres },
    steering: { ...steering, ...delta.steering },
    driver: { ...driver, ...delta.driver },
  };
}

export type Tuning = ReturnType<typeof tuningFor>;
