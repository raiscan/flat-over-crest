/** Two wheels. The rider balances the bike, the player chooses the line. */
import { Hit, type SimEvent, type Trick, type Vec3 } from '../../contracts';
import { BONK, BREW, FLIGHT, LID, TUMBLE } from '../../shared/bikes';
import { clamp, saturate } from '../../shared/mathx';
import { datan, dcos, dsin } from '../../stage/dmath';
import type { Changes, Tuning } from '../tuning';
import type { Antics, Body, Machine } from './index';

const both: Changes = {
  chassis: {
    feet: [0, 0, 0, 0], mass: 225, front: .48, cg: .63, belly: .28, yawInertia: 75, pitchInertia: 93, rollInertia: 32,
    spring: 6300, compression: 510, rebound: 770, droop: .095, bump: .164, antiRollFront: 0, antiRollRear: 0, bumpRate: 34000,
    fastCompression: 1650, peakLoad: 8300, drag: .36, downforce: 0, probeRoof: .24, maxPitch: 1.05, maxYawRate: 2.5,
  },
  drive: {
    idle: 1600, launch: 5200, resume: 10200, shiftUp: 9500, shiftDown: 5900, shiftTime: .09, speeds: [17, 55, 76, 99, 122, 145, 171],
    torque: [16, 24, 32, 39, 44, 47, 48, 47, 44, 39, 33, 25], turboShare: 0, revRise: 26000, revFall: 19000, engineBrake: 7, blip: 8000,
    rearShare: 1, centreLock: 0, axleLock: 0, inertia: .57, brake: 3550, frontBias: .73, handbrake: 1400,
  },
  steering: { rate: 3.3, lock: .49, speedScale: .0058, ratio: 1, liftStart: 18, liftFull: 30, hold: 4 },
  tyres: { rearGrip: 1.08, frontGrip: 1.05, wide: 1.12, loadSensitivity: .065, rearHandGrip: .48 },
  driver: { preview: .39, braking: .57, maintenance: .21, response: .69 },
};

/** What the rider of this one does differently. Everything else about balancing is the same for all. */
interface Style {
  /** radians: no bend is worth more than this */ bank: number;
  /** what the button does */ trick: 'wheelie' | 'snap' | 'pizza' | 'brew' | 'bonk';
  /** how much later than the others it throws anybody off */ mercy?: number;
  /** how firmly the rider leans on the front when it gets light and nobody asked for a wheelie; more with help. A wheel in the air doesn't steer */ keep?: number;
}
/** Seconds until it can be done again. The Jumper is always ready. */
const AGAIN: Record<Style['trick'], number> = { wheelie: 0, snap: 0, pizza: LID, brew: BREW, bonk: BONK };

// A trick is an event on the tape, even if the same button is still down at the next landing.
function trick(events: SimEvent[], what: Trick, at: Vec3, size = 1) {
  events.push({ type: 'trick', what, pos: [...at], size: saturate(size) });
}

/** Aim at the nearest point on a row, not at the people (who move about). Out in the wilds it goes over the hedge. */
function pizza(b: Body, to: Vec3, side: number) {
  const { pos, speed } = b.car, x = pos[0], z = pos[2], way = 5 + Math.max(0, speed) * .75;
  to[0] = x + side * 8 * dcos(b.yaw) - way * dsin(b.yaw); to[2] = z - side * 8 * dsin(b.yaw) - way * dcos(b.yaw);
  const reach = 34 * 34;
  let best = reach, floor = -Infinity;
  for (const p of b.stage.props) {
    if (p.type !== 'crowd' || p.n === 0) continue;
    const line = p.path;
    let ax = line?.[0] ?? p.x, az = line?.[2] ?? p.z;
    for (let j = 0; j < (line?.length ?? 3); j += 3) {
      const dx = (line?.[j] ?? p.x) - ax, dz = (line?.[j + 2] ?? p.z) - az;
      const k = saturate(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1));
      const tx = ax + k * dx, tz = az + k * dz, d = (tx - x) ** 2 + (tz - z) ** 2;
      if (d < best) { best = d; to[0] = tx; to[2] = tz; floor = p.floor ?? -Infinity; }
      ax += dx; az += dz;
    }
  }
  to[1] = Math.max(floor, b.ground.height(to[0], to[2])) + .045;
  return best < reach;
}

// shed[1] counts falls, including the fraction of the current one. The tape can blend two pictures
// across a remount without playing the whole fall backwards. On the rally bike [2] and [3] are wheelie and stunt (+ no hands, - no feet).
// On the scooter [0] is the lid's clock and [2] and [3] say where the pizza will land.
function rider({ chassis: c, surfaces }: Tuning, { bank: most, trick: does, mercy = 1, keep = 0 }: Style): Antics {
  const { mass, rollInertia, pitchInertia, yawInertia, gravity } = c, to: Vec3 = [0, 0, 0], snap = does === 'snap', wheelie = snap || does === 'wheelie', pizzas = does === 'pizza', again = AGAIN[does];
  let pressed = false, waiting = false, from = 0, throttle = 0, brake = 0, air = 0, slide = 0, safe = 0, wedged = 0;
  let jumps = 0, falls = 0, down = 0, lift = 0, up = false, stunt = false, spill = false, side = 1, order = false, delivery = 0, over = 0, tilted = 0;
  return {
    reset(car) {
      car.shed = [1, 0, 0, 0];
      pressed = up = stunt = spill = order = false; side = 1;
      waiting = false; jumps = falls = down = air = slide = safe = wedged = lift = delivery = over = tilted = 0;
    },
    hands(b, hands, events) {
      from = events.length;
      if (hands.aero && !pressed) waiting = true; // one press is kept, not every one of them
      pressed = !!hands.aero;
      throttle = hands.throttle; brake = hands.brake;
      if (down) hands.throttle = hands.steer = hands.handbrake = hands.brake = 0;
    },
    push(b, events) {
      const { car, dt, ahead, aside, roll, pitch, yawRate, grounded } = b, state = car.shed!, front = car.wheels[0], rear = car.wheels[2];
      const speed = Math.abs(ahead), slip = datan(aside / Math.max(4, speed)), help = (b.aids?.slides ?? 2) * .25;
      // Balance about the local slope. Holding the nose level on a steep climb would lift the driven tyre off the road.
      const road = car.joker && b.stage.joker || b.stage.road, here = clamp(Math.round(car.s - road.s0), 0, road.count - 1);
      const slope = datan(road.grade[here] * dcos(b.yaw - road.psi[here])), tilt = pitch - slope;
      safe = Math.max(0, safe - dt); air = car.airTime;
      if (delivery > 0 && (delivery -= dt) <= 0 && order) trick(events, 'delivered', to);
      if (again) state[0] = Math.min(1, state[0] + dt / again);
      if (down) {
        // On its side it slides along its old line, with the engine disconnected.
        b.push = -mass * ahead * 2.6; b.shove = -mass * aside * 2.6;
        b.turn = -yawInertia * yawRate * 6;
        const lay = Math.sign(down) * 1.28 * saturate((TUMBLE - .16 - Math.abs(down)) / .30);
        b.lean = rollInertia * (176 * (lay - roll) - 22 * b.rollRate);
        b.nose = pitchInertia * (-68 * tilt - 14 * b.pitchRate);
        return;
      }
      if (pizzas) {
        if (!spill && air > .26) { spill = true; waiting ||= state[0] === 1; }
        if (waiting && state[0] === 1) {
          waiting = false; side = -side; order = pizza(b, to, side); delivery = FLIGHT;
          state[0] = 0; state[2] = to[0]; state[3] = to[2];
          trick(events, 'pizza', to, order ? 1 : .65);
          b.push += mass * 2.7 / dt;
          if (grounded) b.lift += mass * 1.35 / dt;
        }
      } else if (does === 'brew') {
        if (waiting && state[0] === 1) { waiting = false; state[0] = 0; trick(events, 'brew', car.pos); }
        // The lid is up for a second, and the steam gives a push for as long.
        if (state[0] * BREW < 1 && car.gear > 0) b.push += mass * 2.7 * saturate((41 - ahead) * .2);
      } else if (does === 'bonk') {
        // A nudge, and for as long as the conkers swing nothing throws the rider off.
        if (waiting && state[0] === 1) { waiting = false; state[0] = 0; safe = Math.max(safe, 1.7); trick(events, 'bonk', car.pos); }
        if (state[0] * BONK < .9 && car.gear > 0) b.push += mass * 1.9 * saturate((32 - ahead) * .2);
      } else {
        if (waiting && !lift) {
          waiting = false; lift = .54;
          if (grounded) trick(events, does, car.pos);
        }
        const balance = (pressed || lift > 0) && brake < .6 && car.gear > 0;
        lift = Math.max(0, lift - dt);
        state[2] = clamp(state[2] + dt * (balance ? snap ? 9 : 3.4 : -3.9), 0, 1);
        // This one doesn't stop at the top. Ease off the gas or let go in time, or it goes over backwards. Help holds it back.
        over = snap && balance && grounded ? clamp(over + dt * (throttle > .55 ? .34 * (1 - .85 * Math.min(1, help)) : -.9), 0, .7) : Math.max(0, over - dt * 2);
        tilted = over ? tilt : 0;
        if (!stunt && !grounded && air > .075 && balance && rear.py > b.ground.height(rear.px, rear.pz) + .19) { stunt = true; jumps++; }
        const show = stunt ? (jumps % 2 ? 1 : -1) : 0;
        state[3] += clamp(show - state[3], -dt * (stunt ? 5 : 7), dt * (stunt ? 5 : 7));
        if (state[2] && grounded) {
          // Keep the back wheel loaded. With no front contact the rider steers by shifting weight.
          const want = (snap ? .7 + over : .61) * state[2] + slope;
          b.nose = pitchInertia * (120 * (want - pitch) - 18 * b.pitchRate);
          if (balance && !car.brake) b.push += mass * state[2] * saturate((49 - ahead) * .2) * (snap ? 1.2 : 1) * (2.5 + 4.1 * car.throttle);
          if (rear.contact) {
            // Support the rider on the rear spring. When winding the bars through a bend the centre of mass
            // rises and falls about the rear axle. Damping about the centre instead can kick both wheels clear.
            const cp = dcos(pitch), sp = dsin(pitch), cr = dcos(roll);
            const rise = b.pitchRate * (cp * c.front * c.wheelbase - sp * cr * c.cg) - b.rollRate * cp * dsin(roll) * c.cg;
            const rate = rise + ahead * dsin(slope) - car.vel[1];
            const force = mass * (85 * (rear.travel - .028) + 13 * rate);
            b.lift += (Math.max(-mass * gravity, force) - b.lift) * saturate(state[2] * 3);
          }
          up ||= !front.contact && tilt > .24;
        }
        if (up && front.contact && !balance) { up = false; trick(events, 'thump', car.pos, .5 - .25 * b.pitchRate); }
      }
      if (grounded) {
        const grip = surfaces[rear.surface][0] * gravity, turn = clamp(front.steer * ahead / c.wheelbase, -1.2, 1.2);
        const limit = grip / Math.max(speed, 5);
        if (!front.contact && wheelie && state[2]) {
          const yaw = clamp(turn, -limit, limit);
          b.turn = yawInertia * (7 * (yaw - yawRate) - 5 * slip);
          b.push -= mass * car.brake * grip * .55;
          b.shove = -mass * clamp(yawRate * ahead + 3 * aside, -grip, grip);
        } else {
          // Catch a slide with the bars. Leave room for the tail to come round on a loose surface.
          const excess = slip - clamp(slip, -.11, .11);
          b.turn -= yawInertia * ((10 + 30 * help) * excess + 2.4 * yawRate);
          if (keep && tilt > .055 && !state[2]) b.nose -= pitchInertia * keep * (.12 + help) * (74 * (tilt - .055) + 11 * Math.max(0, b.pitchRate));
          if (Math.abs(tilt) > .23 && (!wheelie || !state[2])) b.nose -= pitchInertia * (62 * tilt + 9 * b.pitchRate);
        }
        const bank = clamp(datan(yawRate * ahead / gravity), -most, most);
        b.lean = rollInertia * (clamp(118 * (bank - roll), -43, 43) - 17 * b.rollRate);
        slide = speed + Math.abs(aside) > 7 && (Math.abs(slip) > .45 + .36 * help || ahead < -6 && car.gear > 0) ? slide + dt : Math.max(0, slide - 2 * dt);
      } else {
        // Throttle spins the back wheel up, the nose comes up. Look a little way down the landing slope.
        const i = clamp(Math.round(car.s - road.s0 + speed * .28), 0, road.count - 1);
        const level = datan(road.grade[i]), catchIt = (b.aids?.jumps ?? 2) * .25;
        const aim = level + (throttle - brake) * (.31 - .21 * catchIt);
        b.nose = pitchInertia * ((16 + 16 * catchIt) * (aim - pitch) - 6 * b.pitchRate);
        b.lean = rollInertia * (-16 * roll - 6 * b.rollRate); b.turn = -yawInertia * 3 * yawRate;
      }
      wedged = throttle > .5 && speed < .95 && car.gear > 0 && Math.abs(car.d) > 2 ? wedged + dt : 0;
    },
    after(b, events) {
      const { car, dt } = b, state = car.shed!, help = (b.aids?.slides ?? 2) * .25;
      if (down) {
        car.airTime = 0; // sliding on the bars is not a jump
        down += Math.sign(down) * dt;
        if (Math.abs(down) >= TUMBLE) {
          down = 0; state[1] = ++falls; safe = 1.4; b.remount = 6; trick(events, 'mount', car.pos);
        } else state[1] = falls + Math.abs(down) / TUMBLE;
        return;
      }
      const landed = air > .1 && !car.airTime;
      let hit = 0;
      for (let i = from; i < events.length; i++) {
        const e = events[i];
        if (e.type === 'impact' && (e.kind === Hit.Tree || e.kind === Hit.Rock || e.kind === Hit.Wall || e.kind === Hit.Barrier || e.kind === Hit.Building || e.car !== undefined)) hit = Math.max(hit, e.speed);
      }
      if (!safe && (tilted > 1.1 || hit > mercy * (6 + 7 * help) || slide > mercy * (.22 + .37 * help) || wedged > 1.1 || landed && Math.abs(b.aside) > mercy * (4 + 8 * help))) {
        down = (b.roll || b.aside || 1) > 0 ? dt : -dt; state[1] = falls + dt / TUMBLE;
        if (wheelie) { state[2] = state[3] = 0; }
        lift = wedged = slide = over = tilted = 0; up = stunt = false;
        trick(events, 'fall', car.pos, Math.max(.5, hit / 16));
      } else if (landed && stunt && Math.abs(b.aside) < 4 + 8 * help && Math.abs(b.pitch) < .42 + .3 * help) {
        car.vel[0] -= 3.4 * dsin(b.yaw); car.vel[2] -= 3.4 * dcos(b.yaw);
        trick(events, 'bravo', car.pos);
      }
      if (!car.airTime) stunt = spill = false;
    },
  };
}

export const puddle: Machine = { changes: both, antics: tuning => rider(tuning, { bank: .87, trick: 'wheelie' }) };
/** A long slow single. It pulls from walking pace and has said what it has to say by six thousand. */
export const billycan: Machine = {
  antics: tuning => rider(tuning, { bank: .79, trick: 'brew' }), changes: {
    ...both, chassis: { ...both.chassis, mass: 230, front: .46, cg: .58, belly: .2, yawInertia: 71, pitchInertia: 89, rollInertia: 27, spring: 9600, compression: 640, rebound: 960, droop: .062, bump: .115, bumpRate: 41000 },
    drive: { ...both.drive, idle: 1200, launch: 3300, resume: 6650, shiftUp: 6350, shiftDown: 3500, shiftTime: .14, speeds: [14, 50, 75, 101, 126, 148], torque: [16, 23, 30, 35, 37.3, 39, 37, 28, 15],
      revRise: 15500, revFall: 12500, engineBrake: 10, blip: 5000, inertia: .8, brake: 2700, frontBias: .68, handbrake: 1300 },
    steering: { ...both.steering, lock: .5, rate: 3.1 },
  },
};
/** The first bike for anybody. Light, slow and friendly: it slides early, slowly, and comes back by itself. */
export const conker: Machine = {
  antics: tuning => rider(tuning, { bank: .79, trick: 'bonk', mercy: 1.8 }), changes: {
    ...both, chassis: { ...both.chassis, mass: 183, front: .45, cg: .55, belly: .19, yawInertia: 50, pitchInertia: 63, rollInertia: 19, spring: 9800, compression: 560, rebound: 850, droop: .05, bump: .09, drag: .34 },
    drive: { ...both.drive, idle: 1300, launch: 4500, resume: 7900, shiftUp: 7600, shiftDown: 4700, shiftTime: .12, speeds: [10, 36, 55, 75, 96, 116], torque: [3.7, 4.9, 6.4, 9, 11.4, 13.6, 15.4, 15.4, 11.5, 8],
      revRise: 24000, revFall: 14000, engineBrake: 3.4, blip: 6500, inertia: .26, brake: 1900, frontBias: .65, handbrake: 950 },
    steering: { ...both.steering, lock: .55, rate: 3.1, speedScale: .0063 },
  },
};
/** Asleep up to four and a half thousand, then everything within a thousand turns. Not for the first day. */
export const mousetrap: Machine = {
  antics: tuning => rider(tuning, { bank: .84, trick: 'snap', keep: 1 }), changes: {
    ...both, chassis: { ...both.chassis, mass: 188, front: .47, cg: .64, belly: .3, yawInertia: 64, pitchInertia: 80, rollInertia: 27, spring: 4900, compression: 410, rebound: 640, droop: .104, bump: .2, maxPitch: 1.45 },
    drive: { ...both.drive, idle: 1500, launch: 4800, resume: 6950, shiftUp: 6750, shiftDown: 4300, speeds: [14, 62, 85, 110, 140], torque: [15, 19, 22, 28, 41, 61, 63, 47, 30],
      revRise: 30000, revFall: 16000, engineBrake: 3, blip: 6000, inertia: .38, brake: 2700, frontBias: .72, handbrake: 1150 },
    steering: { ...both.steering, rate: 3.5 },
  },
};
export const margherita: Machine = {
  antics: tuning => rider(tuning, { bank: .68, trick: 'pizza' }), changes: {
    ...both, chassis: { ...both.chassis, mass: 180, front: .43, cg: .505, belly: .155, yawInertia: 53, pitchInertia: 61, spring: 8400, droop: .062, bump: .085, drag: .39 },
    drive: { ...both.drive, launch: 4600, resume: 8000, shiftUp: 7550, shiftDown: 4200, speeds: [14, 40, 60, 81, 106], torque: [6, 10, 14, 17, 18.5, 19, 18, 15, 11, 7], inertia: .23, brake: 2600, engineBrake: 4 },
    steering: { ...both.steering, lock: .57, speedScale: .0068 },
  },
};
