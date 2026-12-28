import { CAR_SPEC, limitOf, type Aids, type CarId, type Fit, type TyreId } from '../contracts';
import { lerp } from '../shared/mathx';
import { SHED_CHANGES } from './shed';

const standard = CAR_SPEC.vesper;

// SI except engine speed (rpm) and gearbox redline speeds (km/h).
// Wheel coordinates match the Vesper model. Spring and damper rates
// are per wheel. Positive roll raises the right side of the body.
export const chassis = {
  hz: 240, gravity: 9.81, mass: 1230, wheelbase: standard.wheelbase, track: standard.track, radius: standard.radius,
  front: .5, // share of the weight on the front wheels
  cg: .49, yawInertia: 1750, pitchInertia: 1580, rollInertia: 585,
  spring: 34500, compression: 2900, rebound: 4100, antiRollFront: 8200, antiRollRear: 6800,
  droop: .115, bump: .11, bumpRate: 185000, damperSpeed: 4.5, damperFilter: 45,
  lift: 0, // the body stands this much higher than it was drawn
  // Extra compression damping above shaft speed, before the bump stops.
  highSpeed: 2.6, fastCompression: 12000, peakLoad: 49000, slopeFilter: 18, maxSlope: .8,
  drag: .54, downforce: .48, // N / (m/s)^2
  balance: 0, // where that presses: 0 at the centre of mass, .1 with a tenth more of it on the front wheels than they have of the weight
  airAlign: [1.2, 3, 4.5, 6], airDamping: 1.8, landingSpeed: 1.25,
  belly: .17, roof: standard.size[1], roofWidth: .64, roofLength: 1.03,
  feet: null as null | readonly [number, number, number, number], // where the four wheels stand across, metres to the right of the middle: one in front is two in the same place. null: half the track to either side
  lead: 0, // metres the wheel of a sidecar stands ahead of the one beside it
  minUpright: .25, probeRoof: .65, skidPlateFriction: .23, bodyFriction: .6, scrapeSpeed: 1, impactSpeed: 2, scrapeDelay: .15,
  maxPitch: 1.42, maxTiltRate: 6, maxYawRate: 4.5, maxSpeed: 85,
};

// The gear table sets overall reduction including the final drive.
// Cutoff and resume rpm give the limiter hysteresis.
export const drive = {
  idle: 1050, launch: 3550, limit: standard.limit, resume: 7300, shiftUp: 7000,
  shiftDown: 4100, shiftTime: .115, reverseDelay: .38, reverseThreshold: .65,
  speeds: [46, 62, 92, 122, 149, 172, 193], // reverse, 1..6 at limit
  torque: [130, 200, 306, 399, 432, 416, 360, 300, 220], // Nm at 1000 rpm intervals (or `step` rpm), full boost; it goes on for one more beyond the limit
  efficiency: .9, turboShare: .37, spool: 4.3, dump: 8, limiterSpool: .65, boostStart: 1450, boostFull: 3400,
  revRise: 15500, revFall: 10400, engineBrake: 48, blip: 5700, blipThrottle: .55,
  chain: false, // the rear wheel on the right alone drives
  rearShare: .56, axleLock: 9, centreLock: 11, // Nm / (rad/s) viscous LSDs
  flywheel: 0, // kg m2: what the engine's own weight is worth when the clutch bites at the start
  inertia: 3.6, brake: 18400, frontBias: .61, handbrake: 12000, // total equivalent N at tyres
  clutch: Infinity, // the most it holds, Nm at the engine; a worn one lets the revs climb instead
  bangs: false, // petrol burns in the exhaust at every upshift, turbocharger or not
  diesel: false, // nothing burns in the exhaust, whatever the turbocharger does
  pull: [1, 1, 0, 1], // a set of gears scales the torque: when slow, when fast, from which speed on it changes, over how many m/s
  abs: .965, tc: [Infinity, 1.04, .97, .88], tcCut: 2.1,
};

// Motors instead of an engine (motors.ts); `speeds`, `torque` and `pull` above say how fast and how strong. Charging is in newtons at the tyres:
// with both feet off, with a foot on the brake; watts the battery takes; gone at this speed (m/s); eased out over the first part of the pedal's way;
// how much a wheel may drag before it lets go, with the feet off and on the brake; how quickly the motors answer (1/s); what they show of themselves at standstill.
export const motors = { coast: 5000, charge: 7000, chargePower: 180000, fade: 1.2, ease: .22, slip: .06, grip: .13, quick: 30, eager: .55 };

// What moves in the wind (aero.ts), for the few cars that have it. A blade goes up with speed or by hand, a wing on the brakes and in bends of so many m/s^2, and it lies
// down again so many seconds later: up, they press so much more, N per (m/s)^2, at so many metres ahead of the centre of mass, and hold the car back. Fans suck, in newtons
// at any speed and N per (m/s)^2 on top, take power from the motors, and need a smooth road: `leak` is what is left on a loose one. Altogether no more than `most` from the wind.
// How quickly (1/s) they follow the button, and how quickly the suction breaks and comes back.
export const aero = { mode: 'blade' as 'blade' | 'wing' | 'fan', down: 0, drag: 0, at: 0, turn: 9, lazy: .4, fan: 0, fanAir: 0, watts: 0, leak: .08, most: Infinity, spool: 4, breaks: 12, returns: 4 };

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
  [.78, .17, .145, .12, .042, .0006, .004], // firm sand
  [.60, .23, .2, .09, .11, .017, .003], // soft sand: the faster, the more it holds back
] as const;

export const tyres = {
  loadSensitivity: .10, gripFloor: .72, wetLoss: .085, lowSpeed: 3.7,
  bite: 1.85, slideRate: .62, digging: .055, rollingSpeed: .8,
  /** a lake: metres per second down, and how deep at most */ sinking: .75, depth: .95,
  chatterX: 13.9, chatterZ: 18.3, splashFull: 30, splashSpeed: 4, splashDelay: .22,
  maxSpin: 225, rearHandGrip: .35, frontGrip: 1, rearGrip: 1, traction: 1,
  wide: 1, // how much of the load the rear tyres are made for, against the front ones: wider tyres mind it less
  rolling: 1, // how hard they roll, against an ordinary tyre: with less air in them a truck's stay on top of soft ground
  rough: 0, // how much better they hold for every metre that the ground is rough: long soft springs keep the wheels down
};

// The driving help. counter, yawHelp and slipLimit, and tc and airAlign above, have four marks: nothing, what the
// computer drives with, strong, full. feelOf() finds the places between them.
// Larger speedScale gives less lock at speed. Larger rate gives faster turn-in.
export const steering = {
  pull: 0, // a bent track rod: the wheels stand so far to the left (radians) when the driver holds them straight
  lock: .565, speedScale: .0037, rate: 3.6, rateSpeed: .085, returnRate: 1.5, ratio: 11.5,
  counter: [0, .46, .5, .66], yawHelp: [0, 3.8, 4.4, 6], slipLimit: [0, .18, .16, .115],
  // How fast the car takes up the turn asked for (1/s), and the most it asks of the grip.
  hold: 6, holdGrip: 1.3,
  // Ease power on a large stick deflection at speed to leave grip for turning.
  liftStart: 27, liftFull: 40, liftStick: .44, spinGain: 3, yawDamping: .12, easySkill: .55, maxCorrection: .32, helpSpeed: 6, easyOverride: .38, crawlEnd: 13, crawlFade: 6,
  // A Scandinavian flick: the stick hard to one side for no longer than flickSwing seconds, then within flickGap hard to the other,
  // with less than flickPedal of the throttle. The help lets go for flickTime and is back flickFade before that is over.
  flickStick: .6, flickSwing: .9, flickGap: .45, flickPedal: .35, flickSpeed: 11, flickTime: 1.6, flickFade: .5, flickAngle: .38,
};

// A capsule extends "end" metres either side of centre, plus its radius.
// spin and trip couple the normal impulse to yaw and roll respectively.
export const crash = {
  cell: 10, restitution: .08, wallFriction: .17,
  spin: .21, trip: .19, snowCrush: .38, snowSpring: 330, snowDamping: 34, snowFriction: .27,
  postLoss: .055, bushLoss: .022, baleLoss: .19, fenceLoss: .02, poleLoss: .005, eventDelay: .12, eventSpeed: .65,
  // Two cars. Each takes its share of a knock: this one when both weigh the same, more against a heavier
  // one (Contacts.meet). carPush (m/s) is how fast they slide apart when they stand inside one another.
  carShare: .5, carBounce: .2, carFriction: .22, carPush: 2.5, carHeight: 1.1, carNews: .02,
};

// Pace is the usable fraction of lateral grip, interpolated by skill.
// Steering preview is near (m) plus preview (s) times forward speed.
export const driver = {
  minPace: .4, paceRange: .39, cruise: 28, sprint: 23, braking: .64,
  jumpBend: .0018, jumpCrest: .004, minSpeed: 4, jumpSpeed: 23, jumpSprint: 16, crestAllowance: .72, preview: .34, near: 3,
  maxDemand: .81, brakePreview: .24, maintenance: .16, lineLoss: .085, lineTolerance: 1.25, angleLoss: .35,
  response: .8, yawDamping: .09, throttleGain: .55, brakeGain: .33,
  air: 0, // how much it relies on what wind and fans press; nothing: it has never heard of them
};

export type Changes = {
  chassis?: Partial<Omit<typeof chassis, "wheelbase" | "track" | "radius" | "roof">>;
  drive?: Partial<Omit<typeof drive, "limit">> & { /** rpm from one torque to the next, for an engine whose whole life lies below 2500 */ step?: number;
    /** how far the throttle has to be open for the clutch hand to hold the launch revs, for an engine with nothing below them; else the revs follow the throttle */ bite?: number };
  tyres?: Partial<typeof tyres>;
  steering?: Partial<typeof steering>;
  driver?: Partial<typeof driver>;
  electric?: Partial<typeof motors> & {
    /** Cut drive at the road speed quoted for the reduction, even when the wheels can turn faster downhill. */
    governed?: boolean;
    /** Seconds of full current, rest needed to recover, and the fractions of torque and power available continuously. */
    surge?: { seconds: number; recovery: number; torque: number; power: number; launch?: boolean };
    /** Extra reduction on the rear motor, and change points as fractions of top speed. */
    rearBox?: { low: number; up: number; down: number };
    /** A simulated change under power. Early, off or late. */
    steps?: -1 | 0 | 1;
  };
  aero?: Partial<typeof aero>;
  /** what is different with "Real cars" on: engine, gearbox (as many gears as it had), weight and balance of the rally car of its kind, or of the road car where there was none */
  real?: {
    chassis?: Partial<Omit<typeof chassis, "wheelbase" | "track" | "radius" | "roof">>;
    drive: Partial<Omit<typeof drive, "limit">>;
    tyres?: Partial<typeof tyres>;
    aero?: Partial<typeof aero>;
    /** how much longer the top gear of the long set is than the team's: so long that the car gets as fast as its engine would take the real one */ long?: number;
  };
  /** and of that with everything the career for grown-ups can bolt on, where the works never made a rally car or its engine would hardly be stronger than the dealer's */
  career?: Partial<typeof drive>;
};

// Only changes from the Vesper belong here. The larger tyres have more
// longitudinal bite under power. Axle grip changes also affect braking.
// `real` comes on top of all that when the player wants real cars; a car without it drives the same either way.
/** the three with the fans: what an electric motor of so many kilowatts gives at every 1000 rpm, tyres like glue, and a computer driver that dares to */
const curve = (n: number, most: number, kw: number, top: number) => Array.from({ length: n }, (_, i) => Math.min(most, i ? kw*30/(i*Math.PI) : most)*(i*1000 > top ? .6 : 1));
const slick = { frontGrip: 1.13, rearGrip: 1.17, loadSensitivity: .1, maxSpin: 420 }, sharp = { cruise: 28, sprint: 90, air: .9 };
const changes: Record<CarId, Changes> = {
  ...SHED_CHANGES,
  vesper: {
    // a turbo so big that nothing comes for a second, and then everything
    real: { long: 1.31,
      chassis: { front: .56 }, tyres: { loadSensitivity: .18, frontGrip: 1.06, rearGrip: 1.035 },
      drive: { launch: 3300, resume: 6700, shiftUp: 6450, shiftDown: 4300, speeds: [46, 62, 80, 102, 130, 165, 208], torque: [80, 130, 190, 330, 450, 420, 345, 240, 100], turboShare: .55, boostStart: 2600, boostFull: 3900, spool: 2.8, rearShare: .66, flywheel: .1 },
    },
  },
  tarn: {
    chassis: { yawInertia: 1690, antiRollRear: 8100 },
    drive: { rearShare: .61 },
    // the same engine, wide awake
    real: { long: 1.39,
      chassis: { front: .54 }, tyres: { loadSensitivity: .18, frontGrip: 1.055, rearGrip: 1.02 },
      drive: { launch: 3300, resume: 6700, shiftUp: 6450, shiftDown: 4300, speeds: [46, 60, 77, 99, 126, 159, 200], torque: [100, 170, 280, 440, 490, 430, 330, 220, 100], turboShare: .4, boostStart: 1700, boostFull: 3000, spool: 6, rearShare: .6, flywheel: .1 },
    },
    tyres: { rearGrip: .985 },
  },
  // Six short pipes just behind the seats. Very little car beyond either axle, two thirds of the drive behind.
  rattlebag: {
    chassis: {
      mass: 1080, front: .435, cg: .448, belly: .171, yawInertia: 1120, pitchInertia: 1160, rollInertia: 436,
      spring: 33400, compression: 2630, rebound: 3670, antiRollFront: 7950, antiRollRear: 7460,
      fastCompression: 11200, peakLoad: 47300, drag: .65, downforce: .59,
    },
    drive: {
      idle: 1420, launch: 5050, resume: 8720, shiftUp: 8490, shiftDown: 5190, shiftTime: .125,
      speeds: [55, 78, 108, 139, 171, 207], torque: [98, 143, 192, 234, 258, 284, 318, 347, 354, 307, 202],
      turboShare: 0, revRise: 22900, revFall: 14800, engineBrake: 49, blip: 7160, bangs: true, flywheel: .094,
      rearShare: .66, centreLock: 14, axleLock: 12, inertia: 3.08, brake: 17900, frontBias: .553, handbrake: 11400,
    },
    tyres: { traction: 1.14, frontGrip: 1.065, rearGrip: 1.072, loadSensitivity: .17 },
    steering: { rate: 4.6, lock: .613 }, driver: { throttleGain: .46, yawDamping: .11, braking: .65 },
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
    // all of it from two thousand on, flat as a table: it never has to hurry
    real: {
      chassis: { front: .45, mass: 2040 }, tyres: { loadSensitivity: .18, wide: 1.1, frontGrip: 1.01, rearGrip: 1.01 },
      drive: { launch: 2700, resume: 6300, shiftUp: 6050, shiftDown: 4050, speeds: [48, 100, 128, 164, 208, 263, 330], torque: [420, 700, 1250, 1250, 1250, 1250, 1170, 700, 230], turboShare: .5, boostStart: 900, boostFull: 2200, spool: 3.6, rearShare: .57, flywheel: .2 },
    },
  },
  // A very low seat between the axles, with the four and its flywheel out beyond the rear one.
  givre: {
    chassis: {
      mass: 738, front: .374, cg: .366, belly: .154, yawInertia: 798, pitchInertia: 756, rollInertia: 234,
      spring: 20900, compression: 1710, rebound: 2390, antiRollFront: 4830, antiRollRear: 2760,
      bumpRate: 108000, fastCompression: 6900, peakLoad: 31200, drag: .37, downforce: .105,
    },
    drive: {
      idle: 1260, launch: 4310, resume: 7640, shiftUp: 7490, shiftDown: 4490, shiftTime: .16,
      speeds: [47, 64, 93, 124, 157, 196], torque: [47, 69, 90, 112, 135, 157, 169, 176, 147],
      turboShare: 0, revRise: 19700, revFall: 13400, engineBrake: 32, blip: 5950, flywheel: .084,
      rearShare: 1, centreLock: 0, axleLock: 8, inertia: 1.93, brake: 10800, frontBias: .51, handbrake: 6880,
    },
    tyres: { traction: 1.075, frontGrip: 1.045, rearGrip: 1.076, loadSensitivity: .18 },
    steering: { rate: 4.15, lock: .605 }, driver: { throttleGain: .45, yawDamping: .127, braking: .64 },
  },
  // A narrow nose, a short inlet and one big wheel. The shove arrives with a wait and all of it goes to the back.
  bousculade: {
    chassis: {
      mass: 1018, front: .405, cg: .459, belly: .163, yawInertia: 1070, pitchInertia: 1120, rollInertia: 417,
      spring: 27350, compression: 2130, rebound: 3150, antiRollFront: 6860, antiRollRear: 6260,
      fastCompression: 9550, peakLoad: 45400, drag: .61, downforce: .394,
    },
    drive: {
      idle: 1160, launch: 4810, resume: 7310, shiftUp: 7190, shiftDown: 4470, shiftTime: .162,
      speeds: [46, 65, 98, 128, 162, 202], torque: [66, 111, 151, 197, 286, 331, 321, 281, 178],
      turboShare: .54, boostStart: 2580, boostFull: 4130, spool: 3.61, dump: 7.43, bangs: true,
      revRise: 16600, revFall: 12100, engineBrake: 32, flywheel: .088, blip: 5760,
      rearShare: 1, centreLock: 0, axleLock: 12, inertia: 2.41, brake: 14750, frontBias: .531, handbrake: 9600,
    },
    tyres: { traction: 1.097, frontGrip: 1.036, rearGrip: 1.096, loadSensitivity: .175, wide: 1.16 },
    steering: { rate: 4.27, lock: .603 }, driver: { throttleGain: .389, yawDamping: .157, braking: .655 },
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
    real: { long: 1.25,
      chassis: { front: .43, mass: 1600 }, tyres: { loadSensitivity: .18, wide: 1.09, frontGrip: 1.05, rearGrip: 1.045 },
      drive: { launch: 4400, resume: 8200, shiftUp: 7950, shiftDown: 5250, speeds: [48, 74, 96, 125, 161, 206, 262], torque: [155, 260, 370, 430, 480, 520, 545, 555, 535, 420, 305], rearShare: .7, flywheel: .12 },
    },
  },
  // Long legs under a short belly. A ten with two clutches keeps pulling over the crest. Leave enough of the torque at the back to help it turn.
  pietrisco: {
    chassis: {
      mass: 1565, front: .437, cg: .464, belly: .194, yawInertia: 1936, pitchInertia: 2210, rollInertia: 708,
      spring: 39200, compression: 3350, rebound: 4700, antiRollFront: 9120, antiRollRear: 8830, droop: .171, bump: .176,
      fastCompression: 13700, peakLoad: 63100, drag: .566, downforce: .866,
    },
    drive: {
      idle: 1130, launch: 5340, resume: 8710, shiftUp: 8480, shiftDown: 5520, shiftTime: .052,
      speeds: [52, 83, 119, 152, 181, 209, 244, 288], torque: [251, 346, 406, 486, 526, 572, 601, 623, 606, 504],
      turboShare: 0, engineBrake: 77, revRise: 19200, revFall: 13900, flywheel: .157, blip: 7150, bangs: true,
      rearShare: .679, centreLock: 14, axleLock: 16, inertia: 3.9, brake: 24100, frontBias: .551, handbrake: 15200,
    },
    tyres: { traction: 1.012, frontGrip: 1.013, rearGrip: 1.032, loadSensitivity: .172, wide: 1.16 },
    steering: { rate: 4.27, lock: .568 }, driver: { throttleGain: .392, yawDamping: .153, braking: .69 },
  },
  // Front twelve, four engaged. The long springs and very wide tyres carry the weight on loose ground. Leave a long way to stop it.
  soprabito: {
    chassis: {
      mass: 2520, front: .543, cg: .744, belly: .283, yawInertia: 5290, pitchInertia: 5620, rollInertia: 1585,
      spring: 55300, compression: 4910, rebound: 7380, antiRollFront: 17420, antiRollRear: 13470, droop: .213, bump: .212,
      fastCompression: 21800, peakLoad: 97300, drag: 1.01, downforce: .221, bumpRate: 315000,
    },
    drive: {
      idle: 940, launch: 4380, resume: 7350, shiftUp: 7170, shiftDown: 4390, shiftTime: .226,
      speeds: [46, 61, 91, 129, 167, 205], torque: [208, 304, 391, 474, 526, 571, 578, 548, 429],
      turboShare: 0, engineBrake: 86, revRise: 13700, revFall: 9280, flywheel: .228, blip: 5490, bangs: true,
      rearShare: .527, centreLock: 31, axleLock: 24, inertia: 7.88, brake: 32600, frontBias: .619, handbrake: 19400,
    },
    tyres: { traction: 1.12, frontGrip: 1.035, rearGrip: 1.037, loadSensitivity: .132 },
    steering: { rate: 3.07, lock: .532 }, driver: { throttleGain: .478, yawDamping: .226, braking: .585 },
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
    // little of anything below five thousand
    real: { long: 1.28,
      chassis: { front: .43, yawInertia: 1040 }, tyres: { loadSensitivity: .18, wide: 1.06, frontGrip: 1.08, rearGrip: 1.09 }, // a big tank and a spare wheel in the nose
      drive: { launch: 4800, resume: 8200, shiftUp: 7950, shiftDown: 5350, speeds: [44, 66, 84, 106, 134, 167, 208], torque: [55, 90, 140, 185, 225, 255, 275, 268, 244, 170, 100], flywheel: .1 },
    },
  },
  // Belt-driven blower. Its net torque is there on the first stroke and tails away at the very top.
  sbuffo: {
    chassis: {
      mass: 1142, front: .439, cg: .421, belly: .159, yawInertia: 1320, pitchInertia: 1490, rollInertia: 487,
      spring: 33300, compression: 2740, rebound: 3720, antiRollFront: 8210, antiRollRear: 6860,
      fastCompression: 12100, peakLoad: 51500, drag: .523, downforce: .684,
    },
    drive: {
      idle: 1130, launch: 4060, resume: 8150, shiftUp: 7980, shiftDown: 4580, shiftTime: .144,
      speeds: [52, 76, 106, 139, 171, 211], torque: [161, 208, 248, 288, 307, 322, 325, 318, 286, 195],
      turboShare: 0, engineBrake: 49, revRise: 17900, revFall: 13000, flywheel: .117, blip: 6200, bangs: true,
      rearShare: 1, centreLock: 0, axleLock: 13, inertia: 2.82, brake: 17800, frontBias: .565, handbrake: 10700,
    },
    tyres: { traction: 1.123, frontGrip: 1.041, rearGrip: 1.088, loadSensitivity: .16 },
    steering: { rate: 4.09, lock: .578 }, driver: { throttleGain: .41, yawDamping: .146, braking: .67 },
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
    real: { long: 1.39,
      chassis: { front: .6 }, tyres: { loadSensitivity: .18, frontGrip: 1.075, rearGrip: 1.04 },
      drive: { launch: 3400, resume: 6700, shiftUp: 6450, shiftDown: 4350, speeds: [45, 60, 77, 98, 124, 156, 196], torque: [85, 140, 260, 400, 430, 412, 338, 230, 100], turboShare: .42, boostStart: 1800, boostFull: 3000, rearShare: .53, flywheel: .1 },
    },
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
    // asleep up to four thousand
    real: { long: 1.38,
      chassis: { front: .55 }, tyres: { loadSensitivity: .18, frontGrip: 1.04, rearGrip: .995 },
      drive: { shiftUp: 7650, shiftDown: 5100, speeds: [46, 64, 82, 105, 134, 169, 212], torque: [65, 110, 150, 230, 350, 460, 478, 462, 425, 270, 120], turboShare: .6, boostStart: 2600, boostFull: 4400, spool: 2.6, rearShare: .5, flywheel: .1 },
    },
  },
  // A long five in front of the axle. It will run wide under brakes and pull hard once the blower has caught up.
  luggage: {
    chassis: {
      mass: 1470, front: .606, cg: .467, belly: .163, yawInertia: 2118, pitchInertia: 1944, rollInertia: 652,
      spring: 41300, compression: 3600, rebound: 5180, antiRollFront: 13200, antiRollRear: 9810, droop: .12, bump: .11,
      bumpRate: 205000, highSpeed: 2, fastCompression: 11100, peakLoad: 52000, drag: .526, downforce: .336,
    },
    drive: {
      idle: 1030, launch: 4650, resume: 7350, shiftUp: 7110, shiftDown: 4160, shiftTime: .125,
      speeds: [48, 67, 98, 125, 155, 188, 231], torque: [121, 196, 253, 399, 506, 513, 462, 385, 298],
      turboShare: .552, boostStart: 2170, boostFull: 3450, spool: 3.86, engineBrake: 58, blip: 5200,
      rearShare: .5, centreLock: 22, axleLock: 13, inertia: 3.32, brake: 21200, frontBias: .637, handbrake: 13500,
    },
    tyres: { traction: 1.13, frontGrip: 1.024, rearGrip: 1.039 },
    steering: { rate: 3.76, lock: .583 }, driver: { throttleGain: .416, braking: .605, brakePreview: .347 },
    real: {
      chassis: { front: .617 }, tyres: { loadSensitivity: .18, frontGrip: 1.043, rearGrip: 1.02 },
      drive: { torque: [100, 163, 244, 396, 474, 475, 435, 362, 262], flywheel: .124 },
    },
  },
  // A flat engine sits low: little roll, an easy slide.
  fubuki: {
    chassis: { cg: .455, yawInertia: 1710, rollInertia: 560, antiRollRear: 7900, downforce: .56 },
    drive: {
      resume: 7500, shiftUp: 7200, speeds: [46, 63, 93, 123, 151, 175, 197],
      torque: [130, 205, 312, 416, 452, 436, 380, 310, 232], rearShare: .6, spool: 4.5,
    },
    steering: { rate: 3.75 },
    real: { long: 1.48,
      chassis: { front: .55 }, tyres: { loadSensitivity: .18, frontGrip: 1.05, rearGrip: 1.01 },
      drive: { launch: 3400, resume: 7100, shiftUp: 6850, shiftDown: 4600, speeds: [46, 62, 79, 101, 128, 161, 202], torque: [80, 130, 250, 420, 470, 425, 335, 250, 150], turboShare: .45, boostStart: 2000, boostFull: 3300, spool: 4, rearShare: .5, flywheel: .1 },
    },
  },
  // A low, flat engine and a high estate body. More travel than the saloon, with the front tyres giving in first.
  treeline: {
    chassis: {
      mass: 1380, front: .573, cg: .538, belly: .207, yawInertia: 1930, pitchInertia: 1775, rollInertia: 692,
      spring: 32600, compression: 2880, rebound: 4020, antiRollFront: 9650, antiRollRear: 7400, droop: .157, bump: .148,
      bumpRate: 169000, highSpeed: 2, fastCompression: 11000, peakLoad: 52600, drag: .61, downforce: .265,
    },
    drive: {
      idle: 1020, launch: 4270, resume: 6940, shiftUp: 6670, shiftDown: 3880, shiftTime: .131,
      speeds: [49, 64, 96, 129, 162, 202], torque: [98, 154, 241, 341, 383, 371, 327, 259, 158],
      turboShare: .44, boostStart: 1840, boostFull: 3240, spool: 4.8, engineBrake: 48, blip: 4820,
      rearShare: .5, centreLock: 18, axleLock: 13, inertia: 3.08, brake: 19000, frontBias: .597, handbrake: 13200,
    },
    tyres: { traction: 1.105, frontGrip: 1.015, rearGrip: 1.039 },
    steering: { rate: 3.73, lock: .601 }, driver: { throttleGain: .433, braking: .61, brakePreview: .319 },
    real: {
      chassis: { front: .585 }, tyres: { loadSensitivity: .18, frontGrip: 1.04, rearGrip: 1.025 },
      drive: { torque: [90, 142, 219, 323, 362, 343, 309, 248, 160], flywheel: .135 },
    },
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
    real: { long: 1.44,
      chassis: { front: .59 }, tyres: { loadSensitivity: .18, frontGrip: 1.09, rearGrip: 1 },
      drive: { launch: 3600, shiftUp: 7050, shiftDown: 4700, speeds: [46, 58, 75, 96, 122, 154, 194], torque: [120, 200, 360, 510, 500, 425, 340, 230, 120], boostFull: 2500, spool: 7.5, rearShare: .5, flywheel: .1 },
    },
  },
  // A long iron four pushes the nose on. Once the boost arrives the short wheelbase lets the back round in a hurry.
  foldaway: {
    chassis: {
      mass: 1300, front: .555, cg: .439, belly: .161, yawInertia: 1752, pitchInertia: 1663, rollInertia: 549,
      spring: 34650, compression: 3020, rebound: 4420, antiRollFront: 10350, antiRollRear: 8490, droop: .115, bump: .122,
      bumpRate: 179000, highSpeed: 2, fastCompression: 11100, peakLoad: 52000, drag: .52, downforce: .35,
    },
    drive: {
      idle: 990, launch: 3710, resume: 6500, shiftUp: 6230, shiftDown: 3370, shiftTime: .157,
      speeds: [51, 62, 96, 128, 168, 209], torque: [93, 162, 255, 356, 388, 375, 304, 202],
      turboShare: .449, boostStart: 1910, boostFull: 3100, spool: 4.06, engineBrake: 53, blip: 4730,
      rearShare: 1, centreLock: 0, axleLock: 17, inertia: 2.97, brake: 18200, frontBias: .589, handbrake: 12600,
    },
    tyres: { traction: 1.097, frontGrip: 1.03, rearGrip: 1.047 },
    steering: { rate: 3.615, lock: .546 }, driver: { throttleGain: .407, braking: .591, brakePreview: .358 },
    real: {
      chassis: { front: .571 }, tyres: { loadSensitivity: .18, frontGrip: 1.03, rearGrip: 1.05 },
      drive: { torque: [90, 151, 248, 343, 371, 356, 288, 195], flywheel: .17 },
    },
  },
  // Five ratios in high range, both axles pulling. The short wheelbase and long travel make it pitch over a crest.
  tentpeg: {
    chassis: {
      mass: 1865, front: .534, cg: .687, belly: .254, yawInertia: 2380, pitchInertia: 2250, rollInertia: 1060,
      spring: 43400, compression: 3790, rebound: 5840, antiRollFront: 14400, antiRollRear: 11150, droop: .187, bump: .183,
      bumpRate: 213000, highSpeed: 2, fastCompression: 14800, peakLoad: 71500, drag: .827, downforce: .207,
    },
    drive: {
      idle: 995, launch: 3660, resume: 7250, shiftUp: 7140, shiftDown: 3730, shiftTime: .148,
      speeds: [46, 66, 102, 137, 171, 213], torque: [146, 225, 295, 347, 396, 417, 398, 351, 280],
      turboShare: 0, engineBrake: 64, blip: 4930,
      rearShare: .5, centreLock: 27, axleLock: 21, inertia: 4.34, brake: 26400, frontBias: .581, handbrake: 16900,
    },
    tyres: { traction: 1.119, frontGrip: 1.035, rearGrip: 1.062 },
    steering: { rate: 3.36, lock: .601 }, driver: { throttleGain: .403, braking: .56, brakePreview: .39 },
    real: {
      chassis: { front: .548 }, tyres: { loadSensitivity: .18, frontGrip: 1.049, rearGrip: 1.064 },
      drive: { torque: [133, 208, 283, 324, 377, 401, 383, 339, 255], flywheel: .202 },
    },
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
    real: { long: 1.45,
      chassis: { front: .56 }, tyres: { loadSensitivity: .18, frontGrip: 1.065, rearGrip: 1.035 },
      drive: { shiftUp: 7950, shiftDown: 5400, speeds: [46, 66, 84, 106, 132, 165, 205], torque: [170, 280, 400, 450, 480, 480, 440, 388, 310, 220], boostFull: 3000, rearShare: .5, flywheel: .08 },
    },
  },
  dressrehearsal: {
    chassis: {
      mass: 2110, front: .486, cg: .475, belly: .166, yawInertia: 3760, pitchInertia: 3520, rollInertia: 1070,
      spring: 60600, compression: 5110, rebound: 7290, antiRollFront: 14200, antiRollRear: 16400, bump: .141, droop: .153,
      bumpRate: 332000, highSpeed: 2.26, fastCompression: 20900, peakLoad: 83600, drag: .534, downforce: .611,
    },
    drive: {
      idle: 0, launch: 0, resume: 20600, shiftUp: 20200, shiftDown: 0, shiftTime: 0,
      speeds: [48, 59, 95, 134, 171, 210, 247],
      torque: [888, 888, 888, 888, 888, 888, 853, 720, 620, 546, 480, 425, 373, 330, 292, 255, 224, 197, 173, 151, 130, 108, 85],
      turboShare: 0, engineBrake: 0, rearShare: .615, centreLock: 14, axleLock: 19, inertia: 5.7, brake: 31200,
      frontBias: .581, handbrake: 17200, tc: [Infinity, 1.02, .97, .89], tcCut: 1.74,
    },
    electric: { coast: 4190, charge: 9040, chargePower: 243000, fade: 1.4, ease: .25, quick: 34, eager: .55,
      surge: { seconds: 10, recovery: 40, torque: 740/770, power: 448/478 } },
    tyres: { traction: 1.157, maxSpin: 254, frontGrip: 1.017, rearGrip: .998 },
    steering: { rate: 3.79, lock: .54 },
    driver: { throttleGain: .417, braking: .624 },
    real: { tyres: { loadSensitivity: .184 }, drive: {} },
  },  // A narrow car with a live back axle. Let it keep what speed it has.
  feedbag: {
    chassis: {
      mass: 965, front: .53, cg: .47, belly: .167, yawInertia: 1218, pitchInertia: 1161, rollInertia: 413,
      spring: 23100, compression: 2070, rebound: 3060, antiRollFront: 6550, antiRollRear: 4760, droop: .136, bump: .12,
      bumpRate: 123000, highSpeed: 2, fastCompression: 11100, peakLoad: 52000, drag: .471, downforce: .122,
    },
    drive: {
      idle: 988, launch: 4270, resume: 6650, shiftUp: 6430, shiftDown: 3110, shiftTime: .216,
      speeds: [45, 54, 89, 132, 175], torque: [49, 78, 95, 113, 122, 131, 126, 103],
      turboShare: 0, engineBrake: 29, blip: 5050,
      rearShare: 1, centreLock: 0, axleLock: 10, inertia: 2.07, brake: 13200, frontBias: .594, handbrake: 9100,
    },
    tyres: { traction: 1.043, frontGrip: 1.014, rearGrip: 1.019 },
    steering: { rate: 3.455, lock: .663 }, driver: { throttleGain: .524, braking: .58, brakePreview: .335 },
    real: {
      chassis: { front: .546 }, tyres: { loadSensitivity: .18, frontGrip: 1.03, rearGrip: .993 },
      drive: { torque: [45, 72, 89, 106, 119, 126, 119, 95], flywheel: .117 },
    },
  },
  // Eighty-five horses, all of them in front, no wings and tired springs: slow, light, and it forgives nearly everything.
  pip: {
    chassis: {
      mass: 880, cg: .5, belly: .175, yawInertia: 1010, pitchInertia: 930, rollInertia: 340,
      spring: 23000, compression: 1750, rebound: 2500, antiRollFront: 3600, antiRollRear: 5200,
      bumpRate: 132000, highSpeed: 2.3, fastCompression: 8600, peakLoad: 36000, drag: .47, downforce: .04,
    },
    drive: {
      idle: 850, launch: 3200, resume: 6150, shiftUp: 5800, shiftDown: 3250, shiftTime: .2, reverseDelay: .38,
      speeds: [36, 42, 64, 88, 112, 134, 156],
      torque: [58, 84, 106, 119, 124, 118, 102, 74],
      efficiency: .89, turboShare: 0, revRise: 9800, revFall: 7200, engineBrake: 27, blip: 3900,
      rearShare: 0, centreLock: 0, axleLock: 7, inertia: 2.1, brake: 12600, frontBias: .58, handbrake: 9400,
      tc: [Infinity, 1.02, .95, .86], tcCut: 1.8,
    },
    tyres: { traction: 1.12, rearGrip: .94 }, // off the power the tail comes round: that is how a car pulled by its front wheels gets into a bend
    steering: { rate: 3.4, lock: .6 },
    driver: { throttleGain: .5, braking: .6 },
    // four gears, and a hole after each of them
    real: {
      chassis: { front: .62 }, tyres: { loadSensitivity: .18, frontGrip: 1.08, rearGrip: .965 },
      drive: { resume: 6100, shiftUp: 5850, shiftDown: 3350, speeds: [36, 50, 76, 113, 165], torque: [35, 62, 85, 96, 100, 95, 86, 55], flywheel: .08 },
    },
  },
  // Short, tall and far too strong. The tail swings out whenever one asks for it, and the driver sits on top of it all.
  bull: {
    chassis: {
      mass: 1480, cg: .56, belly: .3, yawInertia: 1650, pitchInertia: 1500, rollInertia: 620,
      spring: 37000, compression: 3000, rebound: 4200, antiRollFront: 6500, antiRollRear: 7500,
      bumpRate: 210000, highSpeed: 2, fastCompression: 13500, peakLoad: 56000, drag: .95, downforce: .05,
    },
    drive: {
      idle: 620, launch: 2200, resume: 5550, shiftUp: 5150, shiftDown: 2500, shiftTime: .16,
      speeds: [34, 46, 72, 100, 128, 152, 172],
      torque: [420, 610, 690, 720, 705, 650, 540],
      turboShare: 0, bangs: true, revRise: 10500, revFall: 7800, engineBrake: 60, blip: 3400,
      rearShare: 1, centreLock: 0, axleLock: 14, inertia: 6, brake: 19500, frontBias: .56, handbrake: 13000, tc: [Infinity, 1, .94, .86],
    },
    tyres: { traction: 1.15, rearGrip: 1.06 },
    steering: { rate: 3.6, lock: .6 },
  },
  // The first gear is low enough to climb a wet bank. A narrow track and long springs let the little body roll.
  cattlegrid: {
    chassis: {
      mass: 1070, front: .567, cg: .555, belly: .203, yawInertia: 1208, pitchInertia: 1157, rollInertia: 502,
      spring: 23300, compression: 2190, rebound: 3130, antiRollFront: 6400, antiRollRear: 5210, droop: .159, bump: .14,
      bumpRate: 144000, highSpeed: 2, fastCompression: 11100, peakLoad: 52000, drag: .512, downforce: .138,
    },
    drive: {
      idle: 971, launch: 3530, resume: 6500, shiftUp: 6350, shiftDown: 3120, shiftTime: .156,
      speeds: [40, 46, 71, 94, 117, 143, 173], torque: [49, 91, 161, 183, 193, 179, 138, 105],
      turboShare: .536, boostStart: 1310, boostFull: 2230, spool: 6.62, engineBrake: 31, blip: 4180,
      rearShare: .27, centreLock: 18, axleLock: 11, inertia: 2.33, brake: 15400, frontBias: .588, handbrake: 10600,
    },
    tyres: { traction: 1.063, frontGrip: 1.024, rearGrip: 1.037 },
    steering: { rate: 3.96, lock: .664 }, driver: { throttleGain: .464, braking: .601, brakePreview: .326 },
    real: {
      chassis: { front: .591 }, tyres: { loadSensitivity: .18, frontGrip: 1.041, rearGrip: 1.034 },
      drive: { torque: [47, 87, 158, 177, 187, 169, 137, 94], flywheel: .098 },
    },
  },
  // Square, light and eager: a hundred and seventy horses in front, and a tail that comes round as soon as the foot comes off.
  bogey: {
    chassis: {
      mass: 1010, cg: .47, belly: .185, yawInertia: 1290, pitchInertia: 1190, rollInertia: 400,
      spring: 29000, compression: 2350, rebound: 3300, antiRollFront: 4600, antiRollRear: 9200,
      bumpRate: 155000, highSpeed: 2.2, fastCompression: 10200, peakLoad: 42000, drag: .5, downforce: .16,
    },
    drive: {
      idle: 1000, launch: 4200, resume: 7100, shiftUp: 6800, shiftDown: 4100, shiftTime: .11,
      speeds: [46, 56, 84, 112, 138, 160, 181],
      torque: [90, 136, 168, 192, 206, 210, 200, 176, 140],
      turboShare: 0, revRise: 15500, revFall: 11000, engineBrake: 34, blip: 5400,
      rearShare: 0, centreLock: 0, axleLock: 10, inertia: 2.4, brake: 14800, frontBias: .59, handbrake: 10600,
      tc: [Infinity, 1.02, .95, .87], tcCut: 1.7,
    },
    tyres: { traction: 1.14, rearGrip: .95 },
    steering: { rate: 4.1, lock: .59 },
    driver: { throttleGain: .48, braking: .62 },
    real: {
      chassis: { front: .63 }, tyres: { loadSensitivity: .18, frontGrip: 1.1, rearGrip: .97 },
      drive: { launch: 4000, resume: 6900, shiftUp: 6650, shiftDown: 4150, speeds: [46, 56, 77, 105, 142, 190], torque: [55, 95, 130, 155, 172, 182, 178, 160, 110], flywheel: .1 },
    },
  },
  // There is little below six thousand, and then a second engine seems to wake up. Whoever lifts has lost it again.
  citizen: {
    chassis: {
      mass: 1060, cg: .455, belly: .175, yawInertia: 1420, pitchInertia: 1290, rollInertia: 440,
      spring: 31000, compression: 2550, rebound: 3600, antiRollFront: 5000, antiRollRear: 10200,
      bumpRate: 165000, highSpeed: 2.1, fastCompression: 10900, peakLoad: 45000, drag: .46, downforce: .2,
    },
    drive: {
      idle: 1050, launch: 5200, resume: 8300, shiftUp: 8000, shiftDown: 5300, shiftTime: .09,
      speeds: [48, 62, 90, 118, 145, 170, 194],
      torque: [74, 108, 130, 144, 152, 162, 188, 194, 182, 150],
      turboShare: 0, revRise: 21000, revFall: 14500, engineBrake: 33, blip: 6700,
      rearShare: 0, centreLock: 0, axleLock: 11, inertia: 2.3, brake: 15600, frontBias: .59, handbrake: 11000,
      tc: [Infinity, 1.02, .95, .87], tcCut: 1.6,
    },
    tyres: { traction: 1.16, frontGrip: 1.02, rearGrip: .96 },
    steering: { rate: 4.5, lock: .58 },
    driver: { throttleGain: .45, braking: .62, brakePreview: .25 },
    real: {
      chassis: { front: .62 }, tyres: { loadSensitivity: .18, frontGrip: 1.095, rearGrip: .98 },
      drive: { launch: 6300, shiftUp: 8050, shiftDown: 5100, speeds: [48, 62, 84, 113, 150, 198], torque: [40, 70, 105, 122, 130, 136, 152, 168, 167, 130], flywheel: .1 },
    },
    career: { torque: [43, 76, 114, 132, 141, 148, 165, 182, 181, 141] },
  },
  // The four sits behind the front axle. Close ratios keep it on the high cam. The rear bar helps it tuck in on a trailing throttle.
  highc: {
    chassis: {
      mass: 1256, front: .495, cg: .44, belly: .155, yawInertia: 1450, pitchInertia: 1594, rollInertia: 522,
      spring: 35200, compression: 2840, rebound: 3890, antiRollFront: 6980, antiRollRear: 8810,
      fastCompression: 12900, peakLoad: 53000, drag: .421, downforce: .448,
    },
    drive: {
      idle: 1150, launch: 6270, resume: 8830, shiftUp: 8690, shiftDown: 5560, shiftTime: .125,
      speeds: [53, 72, 103, 134, 164, 196, 232], torque: [68, 94, 116, 137, 161, 184, 193, 226, 248, 233, 153],
      turboShare: 0, engineBrake: 47, revRise: 23400, revFall: 15500, flywheel: .094, blip: 6990, bangs: true,
      rearShare: 1, centreLock: 0, axleLock: 14, inertia: 2.65, brake: 18920, frontBias: .595, handbrake: 11100,
    },
    tyres: { traction: 1.128, frontGrip: 1.048, rearGrip: 1.063, loadSensitivity: .182 },
    steering: { rate: 4.32, lock: .565 }, driver: { throttleGain: .429, yawDamping: .139, braking: .684 },
  },
  // The front wheels lead. The greater their slip, the harder the coupling pulls the rear wheels along.
  curvy: {
    chassis: {
      mass: 1420, front: .558, cg: .6, belly: .218, yawInertia: 2070, pitchInertia: 1930, rollInertia: 758,
      spring: 35600, compression: 2940, rebound: 4320, antiRollFront: 10700, antiRollRear: 8100, droop: .16, bump: .149,
      bumpRate: 181000, fastCompression: 12500, peakLoad: 55800, drag: .675, downforce: .1,
    },
    drive: {
      idle: 980, launch: 3960, resume: 7270, shiftUp: 7030, shiftDown: 3920, shiftTime: .145,
      speeds: [46, 63, 94, 127, 158, 193], torque: [104, 135, 171, 192, 211, 223, 231, 222, 149],
      turboShare: 0, revRise: 15400, revFall: 10900, engineBrake: 42, blip: 5350,
      rearShare: 0, centreLock: 14, axleLock: 10, inertia: 3.24, brake: 19400, frontBias: .583, handbrake: 12200, tc: [Infinity, 1.03, .95, .86],
    },
    tyres: { traction: 1.1, frontGrip: 1.01, rearGrip: 1.03 },
    steering: { rate: 3.71, lock: .631 }, driver: { throttleGain: .41, braking: .58, brakePreview: .36 },
    real: {
      chassis: { front: .571 }, tyres: { loadSensitivity: .18, frontGrip: 1.045, rearGrip: 1.027 },
      drive: { torque: [85, 118, 158, 181, 198, 215, 221, 204, 143], flywheel: .142 },
    },
  },
  // Three litres in front, nothing but air behind, and the back wheels push: long, lazy slides, and it leans like a boat.
  errand: {
    chassis: {
      mass: 1290, cg: .56, belly: .23, yawInertia: 2150, pitchInertia: 2050, rollInertia: 640,
      spring: 26500, compression: 2150, rebound: 3100, antiRollFront: 2600, antiRollRear: 1200,
      bumpRate: 178000, highSpeed: 2.2, fastCompression: 11200, peakLoad: 49000, drag: .8, downforce: .04,
    },
    drive: {
      idle: 780, launch: 3100, resume: 5850, shiftUp: 5450, shiftDown: 2950, shiftTime: .15,
      speeds: [36, 45, 69, 95, 121, 146, 168],
      torque: [140, 198, 243, 268, 272, 254, 215, 158],
      turboShare: 0, revRise: 11500, revFall: 8200, engineBrake: 42, blip: 3900,
      rearShare: 1, centreLock: 0, axleLock: 11, inertia: 3.4, brake: 17600, frontBias: .6, handbrake: 11800, tc: [Infinity, 1, .94, .86],
    },
    tyres: { traction: 1.12, rearGrip: 1.03 },
    steering: { rate: 3.4, lock: .61 },
    real: { long: 1.36,
      chassis: { front: .58, mass: 1400 }, tyres: { loadSensitivity: .18, frontGrip: 1.065, rearGrip: 1.06 },
      drive: { launch: 2800, resume: 5300, shiftUp: 5050, shiftDown: 2850, speeds: [36, 44, 67, 101, 150], torque: [95, 160, 195, 208, 196, 155, 80], flywheel: .18 },
    },
    // an old diesel with a turbocharger off something larger
    career: { diesel: true, limit: 4400, idle: 800, launch: 2200, resume: 4250, shiftUp: 3950, shiftDown: 1700, speeds: [30, 34, 54, 82, 122], torque: [85, 145, 270, 280, 225, 120], turboShare: .5, boostStart: 1200, boostFull: 2300, spool: 3.2, revRise: 7500, revFall: 5200, blip: 2600 },
  },
  // Freezers low down in the floor, a cone on the roof: it heels over, takes its time, and then goes surprisingly well.
  dripper: {
    chassis: {
      mass: 1560, cg: .6, belly: .23, yawInertia: 2600, pitchInertia: 2450, rollInertia: 880,
      spring: 29500, compression: 2300, rebound: 3300, antiRollFront: 1500, antiRollRear: 700,
      bumpRate: 205000, highSpeed: 2.2, fastCompression: 12800, peakLoad: 56000, drag: .98, downforce: .02,
    },
    drive: {
      idle: 780, launch: 3100, resume: 6050, shiftUp: 5650, shiftDown: 3050, shiftTime: .16,
      speeds: [34, 43, 66, 90, 114, 138, 158],
      torque: [164, 232, 286, 316, 321, 304, 263, 195],
      turboShare: 0, revRise: 11500, revFall: 8200, engineBrake: 44, blip: 3900,
      rearShare: 1, centreLock: 0, axleLock: 11, inertia: 3.6, brake: 20500, frontBias: .59, handbrake: 13400, tc: [Infinity, 1, .94, .86],
    },
    tyres: { traction: 1.12, rearGrip: 1.05 },
    steering: { rate: 3.3, lock: .61 },
    real: { long: 1.4,
      chassis: { front: .48, mass: 1830 }, tyres: { loadSensitivity: .18, frontGrip: 1.03, rearGrip: 1.05 },
      drive: { launch: 2600, resume: 5100, shiftUp: 4850, shiftDown: 2750, speeds: [34, 38, 58, 87, 128], torque: [100, 165, 200, 213, 200, 158, 80], flywheel: .18 },
    },
    career: { diesel: true, limit: 4700, idle: 800, launch: 2300, resume: 4550, shiftUp: 4250, shiftDown: 1800, speeds: [28, 32, 50, 77, 114], torque: [80, 135, 255, 270, 225, 135], turboShare: .5, boostStart: 1250, boostFull: 2400, spool: 3.2, revRise: 7500, revFall: 5200, blip: 2700 },
  },
  // Six cylinders squeezed into one narrow block across the nose, no turbocharger, all four wheels pull: it waits for nobody and bites into corners.
  teatime: {
    chassis: {
      mass: 1290, cg: .455, yawInertia: 1690, pitchInertia: 1580, rollInertia: 570,
      spring: 36000, compression: 3050, rebound: 4300, antiRollFront: 8000, antiRollRear: 8300, drag: .5, downforce: .5,
    },
    drive: {
      idle: 900, launch: 4300, resume: 7500, shiftUp: 7250, shiftDown: 4500, shiftTime: .06,
      speeds: [46, 60, 90, 121, 150, 177, 204],
      torque: [185, 255, 304, 331, 347, 357, 355, 339, 290],
      turboShare: 0, revRise: 17000, revFall: 12000, engineBrake: 52, rearShare: .5, centreLock: 14, tc: [Infinity, 1.03, .97, .88],
    },
    tyres: { frontGrip: 1.015 },
    steering: { rate: 4.35, lock: .575 },
    aero: { mode: 'blade' }, // before there were real cars it was only for show
    real: {
      chassis: { front: .59, mass: 1450 }, tyres: { loadSensitivity: .18, frontGrip: 1.085, rearGrip: 1 },
      drive: { launch: 3600, resume: 6300, shiftUp: 6050, shiftDown: 3950, speeds: [46, 62, 82, 107, 139, 180, 232], torque: [125, 210, 295, 320, 312, 302, 288, 250], rearShare: .3, flywheel: .12 },
      // the blade: some twenty-five pounds at 50 mph, and as much as a child at 100
      aero: { down: .25, drag: .03, at: -1.75 },
    },
    career: { torque: [135, 230, 330, 375, 390, 400, 395, 340] },
  },
  // Heavy, and all of the weight lies in the floor. All its push from the first metre, less and less of it above 110 km/h. The table is
  // both motors together, at the motors; of the speeds only the first (backwards) and the last are used: there they stop turning any faster.
  twostep: {
    chassis: {
      mass: 1750, cg: .4, yawInertia: 2650, pitchInertia: 2450, rollInertia: 760,
      spring: 50500, compression: 4300, rebound: 6100, antiRollFront: 11500, antiRollRear: 11200,
      bumpRate: 260000, highSpeed: 1.7, fastCompression: 17000, peakLoad: 69000, drag: .5, downforce: .5,
    },
    drive: {
      idle: 0, launch: 0, resume: 14000, shiftUp: 14000, shiftDown: 0, shiftTime: 0,
      speeds: [46, 60, 90, 121, 152, 183, 214],
      torque: [860, 860, 860, 860, 780, 630, 525, 450, 366, 298, 240, 191, 150, 116, 88, 60],
      turboShare: 0, engineBrake: 0, rearShare: .56, inertia: 5, brake: 24500, handbrake: 16200, tc: [Infinity, 1.03, .97, .89],
    },
    tyres: { maxSpin: 240, traction: 1.1, frontGrip: .97 },
    steering: { rate: 3.6 },
    real: {
      chassis: { front: .5, mass: 2200 }, tyres: { loadSensitivity: .18, frontGrip: 1, rearGrip: 1.03 },
      drive: { speeds: [46, 60, 90, 121, 152, 183, 209], torque: [775, 775, 775, 775, 703, 568, 473, 405, 330, 268, 216, 172, 135, 105, 79, 54], rearShare: .45 },
    },
    career: { torque: [860, 860, 860, 860, 780, 630, 525, 450, 366, 298, 240, 191, 150, 117, 88, 60] },
  },
  halfstep: {
    chassis: {
      mass: 589, front: .44, cg: .426, belly: .143, yawInertia: 313, pitchInertia: 342, rollInertia: 146,
      spring: 20600, compression: 1490, rebound: 2170, antiRollFront: 3720, antiRollRear: 1830, bump: .088, droop: .091,
      bumpRate: 96000, fastCompression: 5650, peakLoad: 24300, drag: .482, downforce: .021,
    },
    drive: {
      idle: 0, launch: 0, resume: 10100, shiftUp: 10200, shiftDown: 0, shiftTime: 0,
      speeds: [29, 34, 51, 67, 83, 99, 113], torque: [84, 84, 84, 82, 73, 59, 47, 38, 32, 27, 22, 16],
      turboShare: 0, engineBrake: 0, rearShare: 1, centreLock: 0, axleLock: 5, inertia: 1.25,
      brake: 7040, frontBias: .55, handbrake: 3900, tc: [Infinity, 1, .94, .86],
    },
    electric: { coast: 472, charge: 986, chargePower: 7200, fade: .94, ease: .19, quick: 24, eager: .42, governed: true },
    tyres: { traction: 1.062, frontGrip: 1.012, rearGrip: 1.025, maxSpin: 175 },
    steering: { rate: 4.56, lock: .607, counter: [0, .5, .63, .77], yawHelp: [0, 4.7, 5.6, 6.9] },
    driver: { throttleGain: .462, braking: .655 },
    real: { tyres: { loadSensitivity: .17 }, drive: {} },
  },
  quickmarch: {
    chassis: {
      mass: 2225, front: .49, cg: .389, belly: .141, yawInertia: 4120, pitchInertia: 3890, rollInertia: 1010,
      spring: 68700, compression: 5590, rebound: 7840, antiRollFront: 17300, antiRollRear: 14900, bump: .114, droop: .134,
      bumpRate: 382000, highSpeed: 1.82, fastCompression: 23200, peakLoad: 88500, drag: .384, downforce: .684,
    },
    drive: {
      idle: 0, launch: 0, resume: 15600, shiftUp: 15100, shiftDown: 0, shiftTime: .052,
      speeds: [51, 63, 107, 148, 186, 223, 254],
      torque: [1164, 1164, 1164, 1164, 1164, 1164, 974, 824, 709, 594, 506, 440, 380, 325, 281, 240, 205, 158],
      turboShare: 0, engineBrake: 0, rearShare: .559, centreLock: 12, axleLock: 17, inertia: 5.85, brake: 33600,
      frontBias: .57, handbrake: 17700, tc: [Infinity, 1.015, .954, .87], tcCut: 1.8,
    },
    electric: { coast: 1640, charge: 8250, chargePower: 260000, fade: 1.19, ease: .205, quick: 41, eager: .56,
      surge: { seconds: 2.5, recovery: 12, torque: .83, power: 460/560, launch: true }, rearBox: { low: 1.91, up: .308, down: .223 } },
    tyres: { traction: 1.185, maxSpin: 263, frontGrip: .991, rearGrip: 1.045 },
    steering: { rate: 3.66, lock: .52 },
    driver: { throttleGain: .394, braking: .637 },
    real: { tyres: { loadSensitivity: .19 }, drive: {} },
  },
  // Three that have nothing to do with rallying. The option "Real cars" means nothing to them.
  // Electric, tiny, and heavier than it looks: two motors with a thousand horses between them, and fans that press it down with more than its own weight.
  midge: {
    chassis: {
      mass: 1430, front: .45, cg: .34, belly: .09, yawInertia: 1500, pitchInertia: 1350, rollInertia: 420,
      spring: 165000, compression: 8000, rebound: 10400, antiRollFront: 49500, antiRollRear: 42900, bump: .08, bumpRate: 495000, highSpeed: 2, fastCompression: 14000, peakLoad: 110000, drag: .75, downforce: .6,
    },
    drive: {
      idle: 0, launch: 1, resume: 14000, shiftUp: 14000, shiftDown: 0, speeds: [46, 60, 90, 121, 152, 183, 306], torque: curve(16,2100,745,14000),
      turboShare: 0, rearShare: .7, axleLock: 7, centreLock: 10, brake: 52000, frontBias: .56, handbrake: 20000, tc: [Infinity, 1.05, .97, .88], tcCut: 1.7,
    },
    tyres: { ...slick }, steering: { rate: 4.4, lock: .48 /* at more a front tyre comes through its wing */ }, driver: { ...sharp, air: 1 },
    aero: { mode: 'fan', fan: 2000*9.81, watts: 75000 },
  },
  // A V12 that lives above eight thousand, and hardly any car around it.
  gale: {
    chassis: {
      mass: 950, front: .42, cg: .37, belly: .09, yawInertia: 1250, pitchInertia: 1150, rollInertia: 330,
      spring: 90000, compression: 4800, rebound: 6300, antiRollFront: 27000, antiRollRear: 23400, bump: .08, bumpRate: 270000, highSpeed: 2, fastCompression: 14000, peakLoad: 110000, drag: .66, downforce: 1.1, balance: -.05, maxSpeed: 110,
    },
    drive: {
      idle: 1200, launch: 5200, resume: 11700, shiftUp: 10900, shiftDown: 7000, shiftTime: .06, speeds: [46, 105, 145, 188, 232, 278, 325],
      torque: [150, 210, 280, 340, 385, 420, 455, 480, 497, 490, 482, 471, 400, 300, 200], turboShare: 0, revRise: 28000, revFall: 21000, engineBrake: 70, blip: 8500, bangs: true,
      rearShare: 1, axleLock: 14, centreLock: 0, brake: 34000, frontBias: .56, handbrake: 14000, tc: [Infinity, 1.03, .95, .86],
    },
    tyres: { ...slick }, steering: { rate: 4.4 }, driver: sharp,
    // the fan does nothing for a car that stands: it pulls at the air that rushes through underneath
    aero: { mode: 'fan', fanAir: .94, at: -.2, most: 1200*9.81 },
  },
  // Two turbochargers on ten cylinders, eighteen thousand revolutions, and less weight than a horse and its rider.
  peregrine: {
    chassis: {
      mass: 625, front: .43, cg: .3, belly: .07, yawInertia: 950, pitchInertia: 900, rollInertia: 200,
      spring: 240000, compression: 6000, rebound: 7900, antiRollFront: 72000, antiRollRear: 62400, bump: .06, bumpRate: 720000, highSpeed: 2, fastCompression: 14000, peakLoad: 110000, drag: .655, downforce: 2.2, maxSpeed: 116,
    },
    drive: {
      idle: 2600, launch: 8000, resume: 17500, shiftUp: 16200, shiftDown: 10400, shiftTime: .04, speeds: [46, 120, 172, 226, 284, 346, 415],
      torque: [180, 220, 260, 300, 340, 380, 420, 455, 485, 510, 535, 555, 570, 580, 590, 594, 596, 596, 590, 450, 300], turboShare: .35, boostStart: 4500, boostFull: 9000, spool: 7, revRise: 45000, revFall: 34000, engineBrake: 90, blip: 13000, bangs: true,
      rearShare: 1, axleLock: 14, centreLock: 0, brake: 42000, frontBias: .56, handbrake: 14000, tc: [Infinity, 1.03, .95, .86],
    },
    tyres: { ...slick, loadSensitivity: .06 }, steering: { rate: 4.6 }, driver: sharp,
    aero: { mode: 'wing', down: 1.58, drag: .205, at: -.1, fan: 700*9.81 },
  },
  // A short hatch with a great deal of pull through the steering. Both shafts drive the front wheels.
  blur: {
    chassis: {
      mass: 1180, front: .615, cg: .465, belly: .178, yawInertia: 1620, pitchInertia: 1460, rollInertia: 494,
      spring: 33900, compression: 2780, rebound: 3940, antiRollFront: 6900, antiRollRear: 10200,
      fastCompression: 11500, peakLoad: 51000, drag: .54, downforce: .44,
    },
    drive: {
      idle: 1150, launch: 3900, resume: 7350, shiftUp: 7170, shiftDown: 4310, shiftTime: .095,
      speeds: [51, 73, 99, 128, 155, 182, 208], torque: [105, 162, 247, 340, 401, 394, 361, 319, 237],
      turboShare: .41, boostStart: 2100, boostFull: 3560, spool: 6.3, revRise: 18200, revFall: 13300, engineBrake: 38, blip: 5400, bangs: true,
      rearShare: 0, centreLock: 0, axleLock: 19, inertia: 2.6, brake: 17800, frontBias: .615, handbrake: 10800, tc: [Infinity, 1.02, .95, .86],
    },
    tyres: { traction: 1.16, frontGrip: 1.04, rearGrip: .985 }, steering: { rate: 4.25, lock: .599 },
    driver: { throttleGain: .45, braking: .66, brakePreview: .25 },
    real: {
      chassis: { front: .625 }, tyres: { loadSensitivity: .18, frontGrip: 1.075, rearGrip: .993 },
      drive: { torque: [75, 123, 223, 311, 369, 362, 333, 302, 216], flywheel: .12 },
    },
  },
  // A long estate with the engine well forward. Time to change up when the needle passes four.
  passe: {
    chassis: {
      mass: 1360, front: .614, cg: .489, belly: .181, yawInertia: 2020, pitchInertia: 1980, rollInertia: 611,
      spring: 35100, compression: 2850, rebound: 3990, antiRollFront: 8700, antiRollRear: 9300,
      bumpRate: 182000, fastCompression: 12200, peakLoad: 54000, drag: .47, downforce: .17,
    },
    drive: {
      diesel: true, idle: 840, launch: 2420, resume: 4970, shiftUp: 4660, shiftDown: 2280, shiftTime: .135,
      speeds: [38, 54, 83, 109, 138, 169, 205], torque: [108, 182, 365, 425, 395, 291, 154],
      turboShare: .53, boostStart: 1450, boostFull: 2310, spool: 5.2, revRise: 11600, revFall: 8500, engineBrake: 49, blip: 3290,
      rearShare: 0, centreLock: 0, axleLock: 11, inertia: 2.84, brake: 18700, frontBias: .612, handbrake: 11600, tc: [Infinity, 1.01, .94, .86],
    },
    tyres: { traction: 1.11, frontGrip: 1.01, rearGrip: .993 },
    steering: { rate: 3.95, lock: .593 }, driver: { throttleGain: .428, braking: .62, brakePreview: .31 },
    real: {
      chassis: { front: .633 }, tyres: { loadSensitivity: .18, frontGrip: 1.045, rearGrip: .999 },
      drive: { torque: [91, 157, 340, 395, 361, 267, 158], flywheel: .17 },
    },
  },
  // Short, light, a live axle at the back. The sixteen-valve works engine comes alive above five thousand.
  chaperone: {
    chassis: {
      mass: 1025, front: .53, cg: .46, belly: .165, yawInertia: 1230, pitchInertia: 1180, rollInertia: 395,
      spring: 28700, compression: 2340, rebound: 3280, antiRollFront: 6950, antiRollRear: 3900,
      bumpRate: 153000, fastCompression: 9600, peakLoad: 40900, drag: .51, downforce: .1,
    },
    drive: {
      idle: 1180, launch: 4900, resume: 8250, shiftUp: 8000, shiftDown: 4920, shiftTime: .135,
      speeds: [52, 72, 102, 131, 159, 192], torque: [88, 113, 141, 168, 190, 224, 245, 246, 233, 189],
      turboShare: 0, revRise: 18300, revFall: 12400, engineBrake: 32, blip: 6650, bangs: true,
      rearShare: 1, centreLock: 0, axleLock: 13, inertia: 2.65, brake: 15400, frontBias: .59, handbrake: 9600, tc: [Infinity, 1, .94, .86],
    },
    tyres: { traction: 1.12, frontGrip: 1.02, rearGrip: 1.04 },
    steering: { rate: 4, lock: .645, counter: [0, .55, .62, .77], yawHelp: [0, 4.6, 5.3, 6.8] },
    driver: { throttleGain: .44 },
    real: {
      chassis: { front: .53 }, tyres: { loadSensitivity: .18, frontGrip: 1.06, rearGrip: 1.06 },
      drive: { torque: [72, 95, 122, 144, 169, 197, 216, 222, 217, 169], flywheel: .095 },
    },
  },
  // Seven for rallycross. As the team sends them out they are about as quick as the others there; with "Real cars" on each has what a car of its kind had.
  // Tiny wheels, no weight, everything at the front: it goes round corners on three legs.
  biscuit: {
    chassis: {
      mass: 690, cg: .44, belly: .14, yawInertia: 640, pitchInertia: 590, rollInertia: 215,
      spring: 25500, compression: 1650, rebound: 2300, antiRollFront: 2200, antiRollRear: 9400,
      bumpRate: 118000, highSpeed: 2.2, fastCompression: 7400, peakLoad: 30000, drag: .42, downforce: .08,
    },
    drive: {
      idle: 1100, launch: 4300, resume: 7150, shiftUp: 6900, shiftDown: 4300, shiftTime: .12,
      speeds: [36, 50, 74, 99, 124, 146, 166],
      torque: [64, 97, 124, 146, 160, 166, 159, 141, 106],
      turboShare: 0, revRise: 17500, revFall: 12500, engineBrake: 28, blip: 5600, bangs: true,
      rearShare: 0, centreLock: 0, axleLock: 11, inertia: 1.7, brake: 10200, frontBias: .6, handbrake: 7600,
      tc: [Infinity, 1.02, .95, .87], tcCut: 1.7,
    },
    tyres: { traction: 1.27, frontGrip: 1.05, rearGrip: .97 },
    steering: { rate: 4.7, lock: .6 },
    driver: { throttleGain: .47, braking: .62 },
    real: {
      chassis: { front: .64, mass: 650 }, tyres: { loadSensitivity: .16, frontGrip: 1.1, rearGrip: .97 },
      drive: { launch: 4400, resume: 7000, shiftUp: 6750, shiftDown: 4250, speeds: [36, 50, 75, 104, 142], torque: [38, 66, 92, 110, 121, 126, 123, 112, 76], flywheel: .05 },
    },
  },
  brolly: {
    chassis: {
      mass: 723, front: .604, cg: .484, belly: .159, yawInertia: 634, pitchInertia: 592, rollInertia: 215,
      spring: 23600, compression: 1560, rebound: 2090, antiRollFront: 2800, antiRollRear: 6150, bump: .095, droop: .105,
      bumpRate: 124000, highSpeed: 2.1, fastCompression: 6720, peakLoad: 29900, drag: .501, downforce: .022,
    },
    drive: {
      idle: 990, launch: 3820, resume: 6560, shiftUp: 6420, shiftDown: 3390, shiftTime: .171,
      speeds: [34, 48, 76, 106, 145], torque: [28, 49, 74, 88, 99, 101, 96, 73],
      turboShare: 0, revRise: 17100, revFall: 10300, engineBrake: 17, blip: 4900,
      rearShare: 0, centreLock: 0, axleLock: 8, inertia: 1.16, brake: 8630, frontBias: .635, handbrake: 5680,
      tc: [Infinity, 1.02, .95, .87], tcCut: 1.7,
    },
    tyres: { traction: 1.064, frontGrip: 1.026, rearGrip: .986 },
    steering: { rate: 4.35, lock: .607 },
    driver: { throttleGain: .44, braking: .64 },
    real: { tyres: { loadSensitivity: .162 }, drive: { flywheel: .066 } },
  },
  // A short nose with a lot in it. The little turbo wakes up early and the rear coupling helps out of tight corners.
  shortcrust: {
    chassis: {
      mass: 1345, front: .591, cg: .531, belly: .178, yawInertia: 1715, pitchInertia: 1614, rollInertia: 662,
      spring: 36900, compression: 3100, rebound: 4310, antiRollFront: 10800, antiRollRear: 9600, droop: .133, bump: .122,
      bumpRate: 184000, highSpeed: 2, fastCompression: 11100, peakLoad: 52000, drag: .586, downforce: .391,
    },
    drive: {
      idle: 1020, launch: 3850, resume: 6800, shiftUp: 6630, shiftDown: 3810, shiftTime: .116,
      speeds: [47, 63, 92, 121, 149, 176, 206], torque: [82, 125, 265, 323, 350, 344, 306, 246, 145],
      turboShare: .469, boostStart: 1350, boostFull: 2280, spool: 6.8, engineBrake: 42, blip: 4670,
      rearShare: .145, centreLock: 21, axleLock: 12, inertia: 3.115, brake: 19200, frontBias: .62, handbrake: 12800,
    },
    tyres: { traction: 1.11, frontGrip: 1.025, rearGrip: 1.027 },
    steering: { rate: 3.85, lock: .62 }, driver: { throttleGain: .439, braking: .612, brakePreview: .31 },
    real: {
      chassis: { front: .598 }, tyres: { loadSensitivity: .18, frontGrip: 1.058, rearGrip: 1.015 },
      drive: { torque: [77, 117, 243, 307, 335, 327, 283, 239, 138], flywheel: .119 },
    },
  },
  // A sideboard with a turbocharger: long, soft and steady, and the tail goes out so slowly that anybody can hold it.
  flatpack: {
    chassis: {
      mass: 1260, cg: .5, belly: .19, yawInertia: 1950, pitchInertia: 1830, rollInertia: 560,
      spring: 32500, compression: 2650, rebound: 3700, antiRollFront: 7600, antiRollRear: 4300,
      bumpRate: 178000, highSpeed: 2.2, fastCompression: 11600, peakLoad: 50000, drag: .6, downforce: .16,
    },
    drive: {
      idle: 900, launch: 3700, resume: 6150, shiftUp: 5850, shiftDown: 3400, shiftTime: .12,
      speeds: [42, 58, 84, 112, 140, 164, 188],
      torque: [130, 210, 300, 372, 402, 398, 360, 280],
      turboShare: .4, boostStart: 1900, boostFull: 3300, revRise: 13500, revFall: 9600, engineBrake: 38, blip: 4500, bangs: true,
      rearShare: 1, centreLock: 0, axleLock: 15, inertia: 3.1, brake: 18200, frontBias: .57, handbrake: 11800, tc: [Infinity, 1, .94, .86],
    },
    tyres: { traction: 1.17, frontGrip: 1.02, rearGrip: 1.06 },
    steering: { rate: 3.8, lock: .64, counter: [0, .56, .64, .78], yawHelp: [0, 4.8, 5.6, 7] },
    driver: { throttleGain: .42 },
    real: {
      chassis: { front: .53 }, tyres: { loadSensitivity: .18, frontGrip: 1.08, rearGrip: 1.08 },
      drive: { launch: 3500, speeds: [42, 60, 94, 134, 190], torque: [90, 150, 240, 318, 340, 326, 284, 170], turboShare: .5, boostStart: 2200, boostFull: 3500, spool: 2.6, flywheel: .12 },
    },
  },
  // High waist, a long stroke on the springs and little rubber under the rear axle. Let it take a set before it slides.
  snowbun: {
    chassis: {
      mass: 1013, front: .543, cg: .572, belly: .183, yawInertia: 1532, pitchInertia: 1590, rollInertia: 541,
      spring: 21100, compression: 1730, rebound: 2670, antiRollFront: 3930, antiRollRear: 2980, droop: .155, bump: .17,
      fastCompression: 9120, peakLoad: 41200, drag: .534, downforce: .157,
    },
    drive: {
      idle: 920, launch: 3640, resume: 6320, shiftUp: 6160, shiftDown: 3410, shiftTime: .22,
      speeds: [41, 59, 91, 127, 171], torque: [56, 92, 122, 146, 171, 174, 153, 111],
      turboShare: 0, engineBrake: 31, revRise: 12370, revFall: 8850, flywheel: .146, blip: 4380,
      rearShare: 1, centreLock: 0, axleLock: 9, inertia: 2.32, brake: 12950, frontBias: .606, handbrake: 7610,
    },
    tyres: { traction: 1.054, frontGrip: 1.039, rearGrip: 1.008, loadSensitivity: .211 },
    steering: { rate: 3.63, lock: .619 }, driver: { throttleGain: .494, yawDamping: .174, braking: .644 },
  },
  // Overdrive on fourth. The long, soft tail gives warning before the back steps out.
  boxroom: {
    chassis: {
      mass: 1340, front: .536, cg: .502, belly: .183, yawInertia: 2180, pitchInertia: 2010, rollInertia: 667,
      spring: 33500, compression: 2800, rebound: 4070, antiRollFront: 9050, antiRollRear: 7460, droop: .141, bump: .125,
      bumpRate: 164000, highSpeed: 2, fastCompression: 11100, peakLoad: 52000, drag: .556, downforce: .194,
    },
    drive: {
      idle: 1020, launch: 4010, resume: 6650, shiftUp: 6410, shiftDown: 3520, shiftTime: .17,
      speeds: [47, 64, 101, 141, 177, 211], torque: [88, 152, 248, 344, 379, 372, 322, 238],
      turboShare: .424, boostStart: 1960, boostFull: 3290, spool: 3.81, engineBrake: 51, blip: 5000,
      rearShare: 1, centreLock: 0, axleLock: 16, inertia: 2.79, brake: 18100, frontBias: .595, handbrake: 11600,
    },
    tyres: { traction: 1.09, frontGrip: 1.032, rearGrip: 1.043 },
    steering: { rate: 3.44, lock: .613 }, driver: { throttleGain: .408, braking: .581, brakePreview: .356 },
    real: {
      chassis: { front: .541 }, tyres: { loadSensitivity: .18, frontGrip: 1.033, rearGrip: 1.034 },
      drive: { torque: [81, 144, 221, 331, 352, 348, 305, 229], flywheel: .165 },
    },
  },
  // Hardly there at all. It is thrown out of every bend and hops over whatever lies in it.
  cricket: {
    chassis: {
      mass: 470, cg: .4, belly: .2, yawInertia: 330, pitchInertia: 310, rollInertia: 130,
      spring: 14500, compression: 1180, rebound: 1650, antiRollFront: 3100, antiRollRear: 1500, bump: .15,
      bumpRate: 82000, highSpeed: 2.3, fastCompression: 5200, peakLoad: 22000, drag: .5, downforce: .1,
    },
    drive: {
      idle: 1500, launch: 7500, resume: 12500, shiftUp: 12000, shiftDown: 7600, shiftTime: .05,
      speeds: [30, 56, 78, 100, 122, 144, 166],
      torque: [22, 36, 50, 62, 73, 82, 90, 97, 103, 107, 107, 102, 92, 72, 40],
      turboShare: 0, revRise: 33000, revFall: 24000, engineBrake: 20, blip: 9500, bangs: true,
      rearShare: 1, centreLock: 0, axleLock: 12, inertia: 1.3, brake: 7000, frontBias: .5, handbrake: 5400, tc: [Infinity, 1, .93, .85], tcCut: 1.7,
    },
    tyres: { traction: 1.16, frontGrip: 1.01, rearGrip: 1.07 },
    steering: { rate: 4.7, lock: .6, counter: [0, .6, .68, .8], yawHelp: [0, 5.2, 6, 7.4] },
    driver: { throttleGain: .4 },
    real: {
      chassis: { front: .4, mass: 440 }, tyres: { loadSensitivity: .14, wide: 1.1, frontGrip: 1.05, rearGrip: 1.09 },
      drive: { torque: [18, 30, 42, 52, 62, 72, 82, 92, 100, 106, 108, 104, 94, 70, 38], flywheel: .03 },
    },
  },
  knucklebone: {
    chassis: {
      mass: 578, front: .48, cg: .35, belly: .125, yawInertia: 492, pitchInertia: 461, rollInertia: 162,
      spring: 19100, compression: 1490, rebound: 2180, antiRollFront: 4260, antiRollRear: 1850, bump: .092, droop: .098,
      bumpRate: 102000, fastCompression: 6300, peakLoad: 26100, drag: .49, downforce: .055,
    },
    drive: {
      idle: 1060, launch: 3950, resume: 7300, shiftUp: 7040, shiftDown: 3950, shiftTime: .125,
      speeds: [37, 54, 82, 112, 145, 183], torque: [26, 54, 94, 139, 155, 158, 156, 142, 105],
      turboShare: .41, boostStart: 1750, boostFull: 3430, spool: 6.4, revRise: 21100, revFall: 14200, engineBrake: 16, blip: 5400,
      rearShare: 1, centreLock: 0, axleLock: 9, inertia: 1.38, brake: 8550, frontBias: .565, handbrake: 5200,
      tc: [Infinity, 1, .94, .86], tcCut: 1.7,
    },
    tyres: { traction: 1.12, frontGrip: 1.04, rearGrip: 1.02 },
    steering: { rate: 4.6, lock: .581, counter: [0, .5, .63, .77], yawHelp: [0, 4.7, 5.6, 6.9] },
    driver: { throttleGain: .41 },
    real: { tyres: { loadSensitivity: .165 }, drive: { flywheel: .045 } },
  },
  hedgefund: {
    chassis: {
      mass: 779, front: .396, cg: .566, belly: .276, yawInertia: 692, pitchInertia: 714, rollInertia: 331,
      spring: 18100, compression: 1770, rebound: 3030, antiRollFront: 4420, antiRollRear: 3730, bump: .179, droop: .178,
      bumpRate: 91500, highSpeed: 2.76, fastCompression: 7420, peakLoad: 34800, drag: .669, downforce: .089,
    },
    drive: {
      idle: 1180, launch: 4100, resume: 7960, shiftUp: 7720, shiftDown: 4360, shiftTime: .086,
      speeds: [42, 65, 96, 123, 151, 181, 214], torque: [59, 126, 197, 254, 304, 342, 337, 297, 266, 203],
      turboShare: 0, revRise: 23400, revFall: 16400, engineBrake: 39, blip: 6230,
      rearShare: 1, centreLock: 0, axleLock: 17, inertia: 2.38, brake: 12600, frontBias: .54, handbrake: 8420,
      tc: [Infinity, .99, .91, .83], tcCut: 1.8,
    },
    tyres: { traction: 1.24, frontGrip: 1.005, rearGrip: 1.042 },
    steering: { rate: 4.15, lock: .555, counter: [0, .53, .67, .78], yawHelp: [0, 4.65, 5.6, 6.85] },
    driver: { throttleGain: .355, braking: .61 },
    real: { tyres: { loadSensitivity: .145 }, drive: { flywheel: .089 } },
  },
  // Three small cylinders under the seat, and all four wheels pull. The load wants to go straight on.
  turnip: {
    chassis: {
      mass: 800, cg: .54, belly: .19, yawInertia: 790, pitchInertia: 760, rollInertia: 330,
      spring: 28500, compression: 2000, rebound: 2850, antiRollFront: 6100, antiRollRear: 5700,
      bumpRate: 138000, highSpeed: 2.2, fastCompression: 8800, peakLoad: 36000, drag: .58, downforce: .06,
    },
    drive: {
      idle: 1100, launch: 5200, resume: 8600, shiftUp: 8250, shiftDown: 5000, shiftTime: .1,
      speeds: [36, 46, 68, 91, 114, 136, 156],
      torque: [50, 78, 112, 140, 155, 160, 156, 146, 130, 98, 55],
      turboShare: .35, boostStart: 2600, boostFull: 4300, revRise: 19500, revFall: 13800, engineBrake: 28, blip: 6200,
      rearShare: .56, centreLock: 8, axleLock: 10, inertia: 1.8, brake: 11800, frontBias: .57, handbrake: 8600,
    },
    tyres: { traction: 1.06 },
    steering: { rate: 4.3, lock: .64 },
    real: {
      chassis: { front: .56, mass: 720 }, tyres: { loadSensitivity: .16, frontGrip: 1.03, rearGrip: 1.03 },
      drive: { speeds: [30, 40, 60, 84, 112, 144], torque: [30, 45, 72, 98, 108, 110, 107, 100, 88, 60, 34], turboShare: .5, boostStart: 3000, boostFull: 4600, spool: 3.4, flywheel: .05 },
    },
  },
  // The engine hangs out behind the back axle. Brake too late, and the back arrives first.
  ladybird: {
    chassis: {
      mass: 830, front: .43, cg: .43, belly: .19, yawInertia: 1060, pitchInertia: 980, rollInertia: 350,
      spring: 25500, compression: 2050, rebound: 2900, antiRollFront: 7000, antiRollRear: 2900, bump: .15,
      bumpRate: 134000, highSpeed: 2.3, fastCompression: 8800, peakLoad: 37000, drag: .5, downforce: .1,
    },
    drive: {
      idle: 1000, launch: 4300, resume: 6700, shiftUp: 6400, shiftDown: 3850, shiftTime: .11,
      speeds: [38, 56, 81, 107, 133, 156, 178],
      torque: [90, 138, 180, 212, 232, 236, 222, 184, 110],
      turboShare: 0, revRise: 16500, revFall: 11800, engineBrake: 34, blip: 5200, bangs: true,
      rearShare: 1, centreLock: 0, axleLock: 13, inertia: 2.3, brake: 12200, frontBias: .53, handbrake: 9000, tc: [Infinity, .99, .93, .85], tcCut: 1.7,
    },
    tyres: { traction: 1.17, frontGrip: 1.03, rearGrip: 1.06 },
    steering: { rate: 4.2, lock: .62, counter: [0, .58, .66, .8], yawHelp: [0, 5, 5.8, 7.2] },
    driver: { throttleGain: .4, maintenance: .14 },
    real: {
      chassis: { front: .39, mass: 800 }, tyres: { loadSensitivity: .18, wide: 1.12, frontGrip: 1.1, rearGrip: 1.11 },
      drive: { speeds: [38, 58, 92, 132, 178], torque: [70, 112, 148, 174, 190, 194, 182, 140, 85], flywheel: .09 },
    },
  },
  // A big old diesel: nothing above four thousand, everything below it, and front wheels that turn almost sideways.
  cabbage: {
    chassis: {
      mass: 1660, cg: .58, belly: .2, yawInertia: 2450, pitchInertia: 2300, rollInertia: 800,
      spring: 42000, compression: 3400, rebound: 4800, antiRollFront: 11500, antiRollRear: 6200,
      bumpRate: 232000, highSpeed: 2.1, fastCompression: 15000, peakLoad: 65000, drag: .72, downforce: .06,
    },
    drive: {
      idle: 700, launch: 2000, resume: 4000, shiftUp: 3750, shiftDown: 1950, shiftTime: .13,
      speeds: [36, 52, 76, 102, 128, 152, 174],
      torque: [360, 640, 820, 800, 690, 460],
      turboShare: .3, boostStart: 1100, boostFull: 1900, revRise: 8200, revFall: 5800, engineBrake: 62, blip: 2700,
      rearShare: 1, centreLock: 0, axleLock: 15, inertia: 4.4, brake: 24000, frontBias: .57, handbrake: 15500, tc: [Infinity, 1, .94, .86],
    },
    tyres: { traction: 1.18, frontGrip: 1.04, rearGrip: 1.07 },
    steering: { rate: 3.7, lock: .86, counter: [0, .56, .64, .78], yawHelp: [0, 4.8, 5.6, 7] },
    driver: { throttleGain: .42 },
    real: {
      chassis: { front: .54, mass: 1700 }, tyres: { loadSensitivity: .18, frontGrip: 1.07, rearGrip: 1.07 },
      drive: { speeds: [30, 40, 66, 100, 145], torque: [170, 330, 420, 405, 340, 190], turboShare: .45, boostStart: 1200, boostFull: 2200, spool: 3, flywheel: .2 },
    },
    career: { diesel: true },
  },
  // Four and a half tons on tyres as tall as a child. It does not go round things.
  moonster: {
    chassis: {
      mass: 4500, cg: 1.02, belly: .8, yawInertia: 8600, pitchInertia: 8200, rollInertia: 4300,
      spring: 98000, compression: 9200, rebound: 12800, antiRollFront: 52000, antiRollRear: 46000, bump: .16, /* more, and the tyres come through the wings */
      bumpRate: 1100000, highSpeed: 2, fastCompression: 52000, peakLoad: 260000, drag: 1.7, downforce: 0,
    },
    drive: {
      idle: 700, launch: 2600, resume: 5700, shiftUp: 5300, shiftDown: 2700, shiftTime: .14,
      speeds: [34, 50, 75, 102, 128, 150, 168],
      torque: [1500, 2150, 2550, 2750, 2750, 2560, 2150, 1300],
      turboShare: 0, bangs: true, revRise: 11500, revFall: 8400, engineBrake: 170, blip: 3700,
      rearShare: .55, centreLock: 40, axleLock: 38, inertia: 44, brake: 64000, frontBias: .56, handbrake: 42000,
    },
    tyres: { traction: 1.12, frontGrip: 1.12, rearGrip: 1.12 },
    steering: { rate: 4, lock: .62 },
  },
  // Twelve tons, two diesels of a thousand horsepower each, and a box as tall as a house. All that is heavy lies between the axles, down in the frame.
  daft: {
    chassis: {
      mass: 12200, front: .48, cg: 1, belly: .62, yawInertia: 63300, pitchInertia: 66300, rollInertia: 13400,
      spring: 226000, compression: 17000, rebound: 25000, antiRollFront: -28000, antiRollRear: -28000, droop: .144, bump: .216,
      bumpRate: 2600000, highSpeed: 2, fastCompression: 130000, peakLoad: 640000, drag: 5.3, downforce: 0,
    },
    drive: {
      idle: 700, launch: 1300, resume: 2330, shiftUp: 1980, shiftDown: 1280, shiftTime: .22,
      speeds: [20, 40, 56, 76, 102, 136, 180, 236], // seven of them
      torque: [700, 1200, 1700, 2100, 2600, 4330, 6000, 7600, 7900, 7500, 7120, 6460, 4900, 2400], step: 200,
      turboShare: .5, boostStart: 850, boostFull: 1450, spool: 2.2, dump: 5, diesel: true, revRise: 3600, revFall: 2300, engineBrake: 900, blip: 1900,
      rearShare: .5, centreLock: 260, axleLock: 220, inertia: 130, brake: 91500, frontBias: .56, handbrake: 60000,
    },
    tyres: { frontGrip: .77, rearGrip: .81 },
    steering: { rate: 2.6, lock: .58 },
    driver: { minPace: .3, paceRange: .31, sprint: 32 },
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

// What the player bolts on. As the team sends the car out, everything is a factor of one: the medals were driven like that.
export const TEAM: Fit = { tyres: 'team', springs: 0, gears: 0, engine: 0 };

// The grip a tyre leaves of the table above, surface by surface. One picked by hand is a little better on
// its own ground than the team's, and worse everywhere else. Road tyres forgive the grass beside the road: with
// .70 there, beginners who follow the thumbs-up need more than twice as many rescues.
const tread: Record<TyreId, readonly number[]> = {
  //        gravel loose  mud  dirt  sand tarmac wet  snow  deep   ice grass forest rock water wood lake  firm soft
  gravel: [1.03, 1.03, 1.03, 1.03, 1.03, .86, .88, .80, .90, .62, 1.03, 1.00, 1.02, 1.00, .95, 1, 1.03, 1.03],
  road:   [ .80,  .76,  .60,  .84,  .74, 1.03, 1.03, .58, .55, .50,  .95,  .95,  .95,  .95, 1.00, 1,  .82,  .74],
  snow:   [ .90,  .92,  .95,  .90,  .95, .80, .82, 1.03, 1.03, 1.03,  .98,  .98,  .90, 1.00, .90, 1,  .92,  .95],
};

// Soft springs keep the wheels on rough ground, stand higher and let the car lean; stiff ones the other way round.
const soft = { rate: .72, damping: .86, bar: .8, lift: .028, steer: .92, rough: 1.015, smooth: .985 };
const stiff = { rate: 1.38, damping: 1.17, bar: 1.25, lift: -.026, steer: 1.1, rough: .985, smooth: 1.015 };

// Short gears drive the car out of every bend and run out of breath at 130 km/h. Long ones are lazy at first and then go on pulling.
// With power alone nobody would notice: below 80 km/h it is the tyres that give up, so the short set comes with a tighter differential.
const short = { top: 131, pull: [1, 1.28, 14, 6], traction: 1.08 };
const long = { stretch: 1.15, pull: [.88, 1.25, 24, 8] };

// Engines from the shop: more pull, a higher top speed, and a differential that brings it to the road.
const tuned = [null, { pull: 1.16, top: 1.05, traction: 1.07 }, { pull: 1.34, top: 1.10, traction: 1.14 }, { pull: 1.65, top: 1.18, traction: 1.24 }] as const;

const withWeight = ['yawInertia', 'pitchInertia', 'rollInertia', 'spring', 'compression', 'rebound', 'antiRollFront', 'antiRollRear', 'bumpRate', 'fastCompression', 'peakLoad'] as const;

export const liftOf = (fit: Fit) => fit.springs < 0 ? soft.lift : fit.springs ? stiff.lift : 0;

/** `real`: with "Real cars" on; `career`: the finished car of the career for grown-ups, a real one too */
export function tuningFor(id: CarId, fit: Fit = TEAM, real = false, career = false) {
  const spec = CAR_SPEC[id], delta = changes[id];
  // CAR_SPEC stores size in game-axis order (width, height, length).
  const [width, roof, length] = spec.size;
  const { wheelbase, track, radius } = spec, limit = career && delta.career?.limit || limitOf(id,real);
  const body = { ...chassis, ...delta.chassis }, gears = { ...drive, ...delta.drive }, wheel = { ...steering, ...delta.steering }, rubber = { ...tyres, ...delta.tyres };
  if (real && delta.real) {
    // A heavier car has springs, dampers and brakes to match, and is as hard to turn as its weight says.
    const more = (delta.real.chassis?.mass ?? body.mass)/body.mass; for (const k of withWeight) body[k] *= more; gears.brake *= more;
    Object.assign(body,delta.real.chassis); Object.assign(gears,delta.real.drive); Object.assign(rubber,delta.real.tyres);
    if (career) Object.assign(gears,delta.career);
  }
  let ground: readonly (readonly number[])[] = surfaces;
  if (fit.springs) {
    const k = fit.springs < 0 ? soft : stiff;
    body.spring *= k.rate; body.compression *= k.damping; body.rebound *= k.damping;
    body.antiRollFront *= k.bar; body.antiRollRear *= k.bar; wheel.rate *= k.steer;
    body.lift = k.lift; body.bump += Math.min(0, k.lift); // a lowered body leaves the wheels less room
  }
  const v = gears.speeds, last = v.length-1;
  if (fit.gears < 0) {
    // First gear stays, the others move up close behind it. A faster car keeps a little of its lead.
    const top = spec.fan || spec.bike /* most of them never see 130 as it is */ || delta.electric?.governed ? v[last]/long.stretch : short.top+.09*(v[last]-drive.speeds[6]); // at eighty miles an hour the three fast ones have hardly begun
    gears.speeds = v.map((x, i) => i < 2 ? x : v[1]+(x-v[1])*(top-v[1])/(v[last]-v[1]));
    gears.pull = short.pull; rubber.traction *= short.traction;
  } else if (fit.gears) {
    const far = real && !career && delta.real?.long || long.stretch;
    gears.speeds = v.map((x, i) => i ? x*lerp(long.stretch,far,last > 1 ? (i-1)/(last-1) : 1) : x); // the Kettle has only two
    gears.pull = long.pull;
  }
  // 160 mph is not the end for them any more, 213 is; as the team sends them out, only the largest gets that far
  if (real && !career && delta.real && (fit.gears > 0 || fit.engine)) { body.maxSpeed = 95.2; rubber.maxSpin = 330; }
  const engine = tuned[fit.engine];
  if (engine) {
    gears.speeds = gears.speeds.map((x, i) => i > 1 ? x*(1+(engine.top-1)*(i-1)/(last-1)) : x); // first gear stays, the last one gains most
    gears.pull = [gears.pull[0]*engine.pull, gears.pull[1]*engine.pull, gears.pull[2], gears.pull[3]]; rubber.traction *= engine.traction;
  }
  if (fit.springs || fit.tyres !== 'team') {
    const grip = fit.tyres === 'team' ? null : tread[fit.tyres], k = !fit.springs ? null : fit.springs < 0 ? soft : stiff;
    ground = surfaces.map((row, i) => [row[0]*(grip?.[i] ?? 1)*(k ? row[6] >= .003 ? k.rough : row[6] < .001 ? k.smooth : 1 : 1), ...row.slice(1)]);
  }
  return {
    chassis: {
      ...body, wheelbase, track, radius, roof,
      roofWidth: chassis.roofWidth*(width/standard.size[0]),
      roofLength: chassis.roofLength*(length/standard.size[2]),
    },
    drive: { ...gears, limit },
    surfaces: ground,
    // Keep the Vesper capsule exactly 1.29 m to either side of centre.
    crash: { ...crash, radius: width/2, end: Math.round((length-width)*500)/1000 },
    tyres: rubber,
    steering: wheel,
    driver: { ...driver, ...delta.driver },
    // Whoever helps in the bends goes by the best driver. That one never plans for more than cruise+sprint, not on a straight either; a real car is quicker than that, and there the help has no business.
    guard: (real && delta.real) || spec.fan ? { ...driver, ...delta.driver, sprint: 200 } : undefined,
    electric: spec.electric ? { ...motors, ...delta.electric } : null,
    aero: delta.aero ? { ...aero, ...delta.aero, ...(real && delta.real?.aero) } : null,
  };
}

/** what another car on the road needs to know about this one: its shape and its weight. Asked for all the time, so worked out once */
export const bodyOf = (id: CarId): { end: number; radius: number; mass: number } => bodies[id] ??= (({ crash: { end, radius }, chassis: { mass } }) => ({ end, radius, mass }))(tuningFor(id));
const bodies: Partial<Record<CarId, { end: number; radius: number; mass: number }>> = {};

export type Tuning = ReturnType<typeof tuningFor>;
/** either what is bolted on, or a whole car from the workshop (workshop.ts) */
export const tuningOf = (id: CarId, fit?: Fit | Tuning): Tuning => fit && 'chassis' in fit ? fit : tuningFor(id, fit);

// Where the strengths none, light, medium, strong and full lie between the marks. The last two hit theirs.
const marks = [0, .6, 1.3, 2, 3];
// Bends. The car eases off from this share of the best driver's speed, over so many m/s, and brakes from that share on, over so many, at most so hard.
// Light and medium are for emergencies only. With full help somebody careful works the pedals, so there is nothing here.
export const eases = [null, { from: 1.3, over: 6, brakeFrom: 1.5, brakeOver: 8, most: .35 }, { from: 1.02, over: 5, brakeFrom: 1.18, brakeOver: 7, most: .55 }, { from: .9, over: 4, brakeFrom: 1.05, brakeOver: 6, most: .6 }, null];

/** What the helps come to in this car. Without any said, what the computer drives with */
export function feelOf({ chassis: b, drive: d, steering: s }: Tuning, aids: Aids | null) {
  const at = (list: readonly number[], step: number | undefined) => {
    const x = step === undefined ? 1 : marks[step], i = Math.floor(x);
    return x === i ? list[i] : lerp(list[i],list[i+1],x-i);
  };
  const lane = [0,.2,.45,.7,1][aids?.lane ?? 0];
  return {
    /** the brakes let go at this share of the slip where the tyre holds best; 0: never */
    abs: d.abs*(aids ? [0,1.6,1.25,1,1][aids.brakes] : 1),
    /** Front wheels that pull and are turned far slide sideways when the car is slow. Taking the power away then keeps it slow for ever, uphill at least: so there they may spin. Not for the computer: the medal times are its own. */
    crawl: !!aids && !d.rearShare,
    tc: aids?.spin === 1 ? d.tc[1]+.4 : at(d.tc,aids?.spin), // from nothing to the first mark there is no line: nothing is endless wheelspin
    yaw: at(s.yawHelp,aids?.slides), slip: aids?.slides === 1 ? s.slipLimit[1]+.1 : at(s.slipLimit,aids?.slides),
    counter: at(s.counter,aids?.counter),
    /** a car that steers by itself does its own turning in */
    hold: s.hold*(aids ? [0,.25,.6,1,1.5][aids.turning] : 0)*(1-lane),
    ease: aids ? eases[aids.bends] : null,
    /** less power while the wheels are turned far at speed */
    lift: aids ? [0,0,.6,1,0][aids.bends] : 1,
    /** the careful driver has the pedals */
    pedals: aids?.bends === 4, lane,
    air: at(b.airAlign,aids?.jumps),
  };
}
