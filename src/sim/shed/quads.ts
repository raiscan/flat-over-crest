/** The tyres lean out under the rider. The rider goes the other way. */
import { Surface, type SimEvent, type Trick, type VehicleState } from '../../contracts';
import { CALL } from '../../shared/quads';
import { TUMBLE } from '../../shared/bikes';
import { clamp, saturate } from '../../shared/mathx';
import { dsin } from '../../stage/dmath';
import type { Changes } from '../tuning';
import type { Antics, Body, Machine } from './index';

const racer: Changes = {
  chassis: {
    mass: 248, front: .446, cg: .63, belly: .235, yawInertia: 106, pitchInertia: 103, rollInertia: 53,
    spring: 8300, compression: 576, rebound: 846, droop: .109, bump: .153, antiRollFront: 1180, antiRollRear: 1740,
    bumpRate: 58000, fastCompression: 2120, peakLoad: 9900, drag: .49, downforce: 0, probeRoof: .33,
  },
  drive: {
    idle: 1700, launch: 5750, resume: 10100, shiftUp: 9700, shiftDown: 5850, shiftTime: .086, speeds: [16, 51, 74, 95, 117, 141],
    torque: [12, 19, 26, 33, 38, 42, 46, 49, 51, 47, 39, 31], turboShare: 0, revRise: 24300, revFall: 18800, engineBrake: 10, blip: 7900,
    solidRear: true, rearShare: 1, centreLock: 0, axleLock: 0, inertia: .69, brake: 3640, frontBias: .68, handbrake: 1750,
  },
  steering: { rate: 3.8, lock: .54, speedScale: .0053, ratio: 1, liftStart: 19, liftFull: 34, hold: 4.6 },
  tyres: { bite: 1.52, slideRate: .36, rearGrip: 1.035, frontGrip: .99, loadSensitivity: .065, rolling: .74, rough: 16, digging: .023, traction: 1.11 },
  driver: { preview: .38, braking: .56, maintenance: .19, response: .69, paceRange: .34 },
};

function signal(car: VehicleState, events: SimEvent[], what: Trick) {
  events.push({ type: 'trick', what, pos: [...car.pos], size: 1 });
}

/** A spool shares angular momentum exactly, even with one wheel clear of the ground. */
function lock(car: VehicleState, i: number) {
  const a = car.wheels[i], b = car.wheels[i + 1];
  a.spinRate = b.spinRate = (a.spinRate + b.spinRate) * .5;
  a.spin = b.spin = (a.spin + b.spin) * .5;
}

/** Keep close on the planks and under walls. The tape needs the answer too, for a ghost has no ground. */
function room({ car, contacts }: Body) {
  const [x, y, z] = car.pos, near = contacts.near(x, z);
  let r = car.wheels[0].surface === Surface.Wood ? 1.29 : 2.08;
  if (near) for (let i = 0; i < near.length; i++) {
    const o = near[i];
    if (o.gone || o.top < y) continue;
    const dx = x - o.x, dz = z - o.z, t = saturate((dx * o.dx + dz * o.dz) * o.invLengthSq);
    r = Math.min(r, Math.sqrt((dx - t * o.dx) ** 2 + (dz - t * o.dz) ** 2) - o.r - .38);
  }
  return Math.max(1.13, r);
}

function ride(button?: 'fetch' | 'hare'): Antics {
  let pressed = false;
  let reach = 0, loop = 0, from = 0, down = 0, falls = 0, safe = 0, air = 0;
  return {
    reset(car) { pressed = false; car.shed = [1, 0, 0, 0]; reach = loop = down = falls = safe = air = 0; },
    hands({ car, dt, held }, hands, events) {
      from = events.length;
      if (button) {
        const state = car.shed!;
        state[0] = saturate(state[0] + dt / CALL);
        if (hands.aero && !pressed && !down && !held && state[0] === 1) { state[0] = 0; signal(car, events, button); }
        pressed = !!hands.aero;
      }
      if (down) hands.throttle = hands.steer = hands.handbrake = hands.brake = 0;
    },
    push(b) {
      const { car, dt, tuning: { chassis: c, drive }, grounded } = b, w = car.wheels, state = car.shed!;
      const single = drive.solidRear, help = b.aids ? b.aids.slides / 4 : .82;
      if (single || b.ahead < 9) { lock(car, 2); if (!single) lock(car, 0); }
      if (down) return;
      // Ride the pegs. Anticipate the corner from the bars with help, otherwise wait to feel the side force.
      // [2] to the right and [3] forward, both fractions of the rider's reach. A passenger changes neither.
      const corner = b.shove / (9 * c.mass), want = clamp(corner - help * w[0].steer * Math.min(9, Math.abs(b.ahead) * .6), -1, 1);
      state[2] += (want - state[2]) * dt * (4 + help * 10);
      reach += (clamp(b.push / (9 * c.mass) + b.pitch * 1.5, -1, 1) - reach) * dt * 8;
      // For four seconds lend [3] to the dog. The sign remembers which side the tail was sliding to.
      if (button === 'fetch') {
        if (!state[0]) loop = b.aside > 0 ? 1 : -1;
        if (state[0] === 1) loop = 0;
        if (loop) loop = Math.sign(loop) * Math.min(Math.abs(loop) + 5 * dt, room(b));
      }
      state[3] = loop || reach;
      if (!grounded) {
        b.nose += c.pitchInertia * (car.throttle - car.brake) * (1 - .21 * (b.aids?.jumps ?? 2));
        return;
      }
      // The thumb comes off as the front lifts. Left alone it can skim along on the back axle.
      const rise = Math.max(0, w[2].travel + w[3].travel - w[0].travel - w[1].travel);
      b.nose -= c.mass * (Math.max(0, b.push / c.mass - 4.8) * help * .49 + Math.max(0, rise - .24) * (4 + 7 * help));
      if (!w[0].contact && !w[1].contact) b.nose -= c.pitchInertia * (Math.max(0, b.pitchRate) * 9 + 14 * Math.max(0, b.pitch - .22));
      // The dog gathers up a straying tail. No extra speed on the straight.
      if (button === 'fetch' && state[0] * CALL < 1.3) {
        b.shove -= c.mass * clamp(b.aside * 2.8, -5, 5);
        b.turn -= c.yawInertia * 3 * b.yawRate;
      }
      if (button === 'hare' && car.gear > 0 && !car.brake) {
        const extra = 4.5 * saturate((1.65 - state[0] * CALL) * 3) * saturate((39 - b.ahead) * .15) * car.throttle;
        b.push += c.mass * extra; b.nose += c.mass * extra * .21;
      }
      const weight = 81 * c.gravity;
      b.lean -= weight * .236 * state[2]; b.nose -= weight * .147 * reach;
      // A locked axle winds up across the road on dry tar and skips as it releases.
      if (single && w[2].surface === Surface.Tarmac) {
        const scrub = saturate(Math.abs(b.yawRate * b.ahead) / 9) * (1 - saturate(Math.abs(w[2].slipLong) / 3));
        const hop = weight * .32 * scrub * dsin(w[2].spin * 1.7);
        b.lift += hop; b.nose -= hop * c.wheelbase * c.front;
      }
      // With help, brace against an outside peg as the inside springs run out of travel.
      const bank = b.roll + .09 * b.rollRate;
      b.lean -= help * c.mass * (b.shove / c.mass * c.cg * .42 + 28 * (bank - clamp(bank, -.084, .084)));
    },
    after(b, events) {
      const { car, dt } = b, state = car.shed!, help = b.aids ? b.aids.slides / 4 : .82;
      if (down) {
        down += dt; car.airTime = 0;
        if (down >= TUMBLE) { down = 0; state[1] = ++falls; safe = 1.4; b.remount = 6; signal(car, events, 'mount'); }
        else state[1] = falls + down / TUMBLE;
        return;
      }
      let hit = 0;
      for (let i = from; i < events.length; i++) { const e = events[i]; if (e.type === 'impact') hit = Math.max(hit, e.speed); }
      const crooked = air > .12 && !car.airTime && Math.abs(b.aside) > 6 + 10 * help;
      air = car.airTime; safe = Math.max(0, safe - dt);
      if (!safe && (Math.abs(b.roll) > 1.04 || hit > 8 + help * 17 || crooked)) {
        loop = 0; state[3] = reach; down = dt; state[1] = falls + dt / TUMBLE; signal(car, events, 'fall');
      }
    },
  };
}

// Six four-valve cylinders, 1,400 cc, 201 kW at 13,000. Short first gear, then keep it above nine.
const six: Changes = {
  chassis: {
    ...racer.chassis, mass: 532, front: .397, cg: .616, belly: .265, yawInertia: 396, pitchInertia: 385, rollInertia: 144,
    spring: 16800, compression: 1280, rebound: 1790, antiRollFront: 3400, antiRollRear: 2600, bumpRate: 116000,
    fastCompression: 4270, peakLoad: 21400, drag: .651,
  },
  drive: {
    ...racer.drive, solidRear: false, idle: 1800, launch: 9200, resume: 13600, shiftUp: 13400, shiftDown: 9100, shiftTime: .067, bite: .56,
    speeds: [22, 84, 120, 151, 183, 216, 252], torque: [22, 32, 46, 55, 59, 66, 72, 85, 98, 116, 129, 141, 151, 148, 125, 100],
    revRise: 38500, revFall: 23700, engineBrake: 26, blip: 12000, bangs: true, rearShare: .64, centreLock: 18, axleLock: 8,
    inertia: 1.88, brake: 8330, frontBias: .574, handbrake: 3890,
  },
  tyres: { ...racer.tyres, wide: 1.21, frontGrip: 1.035, rearGrip: 1.075, maxSpin: 290 },
  steering: { ...racer.steering, lock: .52, speedScale: .0041, liftStart: 31, liftFull: 49 },
  driver: { ...racer.driver, sprint: 39, braking: .66, paceRange: .385 },
};

// Low bottom gear, soft tyres, both axles locked at a crawl. A kilo of mud is hardly noticed.
const bog: Changes = {
  chassis: {
    ...racer.chassis, mass: 465, front: .502, cg: .676, belly: .317, yawInertia: 238, pitchInertia: 221, rollInertia: 121,
    spring: 11600, compression: 973, rebound: 1440, droop: .147, bump: .185, antiRollFront: 1480, antiRollRear: 1240,
    bumpRate: 84000, fastCompression: 3700, peakLoad: 18600, drag: .664,
  },
  drive: {
    ...racer.drive, solidRear: false, idle: 1160, launch: 3470, resume: 7920, shiftUp: 7380, shiftDown: 3750, shiftTime: .13,
    speeds: [21, 36, 60, 84, 109, 135], torque: [30, 55, 74, 83, 89, 94, 94, 88, 72, 50],
    revRise: 18500, revFall: 12600, engineBrake: 21, blip: 5600, rearShare: .54, centreLock: 32, axleLock: 15,
    inertia: 1.62, brake: 6740, frontBias: .601, handbrake: 3200,
  },
  tyres: { ...racer.tyres, frontGrip: .987, rearGrip: 1.022, traction: 1.16, rough: 27, rolling: .46 },
  steering: { ...racer.steering, lock: .555, speedScale: .0049, rate: 3.12 },
  driver: { ...racer.driver, paceRange: .36 },
};

const farm: Changes = {
  ...bog,
  chassis: { ...bog.chassis, mass: 382, front: .45, cg: .614, spring: 10500, drag: .716, yawInertia: 195, pitchInertia: 185 },
  drive: {
    ...bog.drive, idle: 1120, launch: 3130, resume: 7050, shiftUp: 6670, shiftDown: 3370, speeds: [16, 29, 48, 67, 86, 106],
    torque: [14, 27, 37, 42, 45, 45, 42, 33, 27], engineBrake: 12, inertia: 1.17, brake: 5110, revRise: 12200,
  },
};

const scooter: Changes = {
  ...racer,
  chassis: {
    ...racer.chassis, mass: 211, front: .44, cg: .47, belly: .172, yawInertia: 87, pitchInertia: 84, rollInertia: 48,
    spring: 7500, drag: .731, bump: .112, droop: .08, compression: 533, rebound: 790,
  },
  drive: {
    ...racer.drive, idle: 1660, launch: 5620, resume: 10300, shiftUp: 9840, shiftDown: 5210, speeds: [14, 36, 57, 81, 108, 148],
    torque: [6, 9, 13, 16, 18, 20, 23, 25, 27, 27, 25, 20], engineBrake: 6, inertia: .43, brake: 2950, handbrake: 1320,
  },
  steering: { ...racer.steering, speedScale: .0064, lock: .484, rate: 3.26 },
};

export const quads = {
  buspass: { changes: scooter, antics: () => ride('hare') },
  collie: { changes: farm, antics: () => ride('fetch') },
  bog: { changes: bog, antics: () => ride() },
  candles: { changes: racer, antics: () => ride() },
  six: { changes: six, antics: () => ride() },
} satisfies Record<string, Machine>;
