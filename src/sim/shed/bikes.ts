/** Two wheels. The rider balances the bike, the player chooses the line. */
import { Hit, type SimEvent, type Trick, type Vec3 } from '../../contracts';
import { FLIGHT, FRAME, LID, PAN, RINSE, SPIN, SPIT, STEAM, TUMBLE, WHISTLE, type Frame } from '../../shared/bikes';
import { clamp, lerp, saturate } from '../../shared/mathx';
import { datan, dcos, dlog, dsin } from '../../stage/dmath';
import type { Changes, Tuning } from '../tuning';
import type { Antics, Body, Machine } from './index';
import { leanOf, type Lean } from './lean';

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

/** so far winds itself up a tail that only wags; at 1 it throws the rider. And how hard it shakes meanwhile: three or four degrees on gravel */
const WAG = .38, SHAKE = 40;
/** What the rider of this one does differently. Everything else about balancing is the same for all. */
interface Style {
  /** radians: no bend is worth more than this */ bank: number;
  /** tips in more readily than its weight, wheels and bars alone would have it (above 1), or less */ quick?: number;
  /** how hastily it goes to the angle: 1 settles without swinging past, more is quicker and a bit nervous */ nerves?: number;
  /** what the button does; a bike from the garage has none */ trick?: 'wheelie' | 'pizza' | keyof typeof GUSTS;
  /** how much later than the others it throws anybody off */ mercy?: number;
  /** how firmly the rider leans on the front when it gets light and nobody asked for a wheelie; more with help. A wheel in the air doesn't steer */ keep?: number;
  /** opened too early in a bend its tail wags: how quickly it comes to that. With any help it stays at that. Without, whoever holds it open all the same is thrown over the top in the end */ fling?: number;
  /** how far its tail may hang out on loose ground beyond what the lean needs, as long as it is fed by the throttle: 1 not at all. Help makes it gentler */ tail?: number;
}

/** Tricks that help for a while. Seconds until it can be done again; how long it helps; how hard it pushes, m/s², and up to about which speed. */
interface Gust { again: number; lasts: number; push: number; most: number; /** seconds from flame to flame */ fire?: number }
const GUSTS = {
  /* one notch further back, a second one, and upright again */ notch: { again: 1.3, lasts: .7, push: 2.1, most: 33 },
  /* two seconds of all there is */ sizzle: { again: PAN, lasts: SPIT, push: 2.4, most: 44 },
  /* the drum screams up, and flames come out of both hoses */ spin: { again: RINSE, lasts: SPIN, push: 2, most: 60, fire: .19 },
  /* all the steam there is */ whistle: { again: STEAM, lasts: WHISTLE, push: 2.3, most: 29 },
} satisfies Record<string, Gust>;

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
// On the Toaster [2] says whether it threw its rider or only lay down.
// On the scooter [0] is the lid's clock and [2] and [3] say where the pizza will land.
function rider({ chassis: c, drive: d, steering: s, tyres, surfaces }: Tuning, { bank: most, trick: does, mercy = 1, keep = 0, fling = 0, tail = 1 }: Style, tips: Lean): Antics {
  const { mass, rollInertia, pitchInertia, yawInertia, gravity } = c, to: Vec3 = [0, 0, 0], wheelie = does === 'wheelie', pizzas = does === 'pizza', gust: Gust | undefined = does && does in GUSTS ? GUSTS[does as keyof typeof GUSTS] : undefined, again = pizzas ? LID : gust?.again ?? 0;
  let pressed = false, waiting = false, from = 0, throttle = 0, brake = 0, air = 0, slide = 0, safe = 0, wedged = 0;
  let jumps = 0, falls = 0, down = 0, lift = 0, up = false, stunt = false, spill = false, side = 1, order = false, delivery = 0, wanted = 0, wound = 0, corner = 0, heave = 0, hold = 8;
  /** the angle the rider goes for; how hard the bike is being rolled over to it, rad/s²; by how much it turns more slowly than it ought to for its lean, rad/s, without the shaking of the road */
  let goal = 0, tip = 0, behind = 0;
  /** how far the tail is meant to hang out beyond what the lean needs, and how far of that it does, radians to the right; and how far it was meant to a moment ago: nobody falls off for that */
  let hang = 0, out = 0, meant = 0;
  /** 0 to 1: how much it slides instead of rolling round the bend, and how much it is still so slow that one steers it like a pushbike */
  let loose = 0, slow = 1, beat = 0;
  /** the handbrake, and a moment longer: the back wheel stands still and the tail may come round */
  let skid = 0;
  /** what the engine could push with just now, m/s² */
  const shove = (rpm: number, gear: number) => { const at = rpm / 1000, i = Math.floor(at); return gear > 0 ? lerp(d.torque[i], d.torque[i + 1] ?? d.torque[i], at - i) * d.limit * .377 / (d.speeds[gear] * mass) : 0; };
  return {
    reset(car) {
      car.shed = [1, 0, 0, 0];
      pressed = up = stunt = spill = order = false; side = 1;
      waiting = false; jumps = falls = down = air = slide = safe = wedged = lift = delivery = wanted = wound = corner = heave = goal = loose = tip = behind = skid = hang = out = meant = 0; slow = 1;
    },
    hands(b, hands, events) {
      from = events.length;
      if (fling && corner > .3) { // what the tyre has left beside the bend. The computer rides like somebody who knows
        const left = Math.sqrt(Math.max(.01, 1 - corner * corner)) * hold / Math.max(.1, shove(b.car.rpm, b.car.gear)), help = b.aids ? b.aids.slides * .25 : .85;
        if (help) hands.throttle = Math.min(hands.throttle, left * (1 + 5.6 * (1 - help) ** 2) + .04);
      }
      if (does && hands.aero && !pressed) waiting = true; // one press is kept, not every one of them
      pressed = !!hands.aero;
      throttle = hands.throttle; brake = hands.brake;
      if (down) hands.throttle = hands.steer = hands.handbrake = hands.brake = 0;
    },
    bars(b, stick, slip, counter) {
      // The stick says how far to lean. The front wheel goes where the lean carries the bike, and for a moment the other way whenever it is to be rolled over.
      const v = b.car.speed, front = b.car.wheels[0], lat = surfaces[front.surface][1], grip = surfaces[front.surface][0] * tyres.frontGrip * (1 - tyres.wetLoss * front.wet), plain = -stick * s.lock / (1 + s.speedScale * v * v);
      slow = 1 - saturate((v - 2.5) / 3.5); loose = saturate((Math.abs(slip) - 1.2 * lat - Math.abs(hang)) / (1.5 * lat)); // once it slides the bars are there to catch it, and the lean goes by where the bike turns
      goal = datan(clamp(lerp(-stick * tips.top(Math.max(0, v), grip), clamp(b.yawRate * v, -grip * c.gravity, grip * c.gravity), loose) / c.gravity, -9, 9));
      skid = b.car.handbrake > .3 ? 1 : Math.max(0, skid - 2 * b.dt); if (slow === 1) return plain - counter;
      const push = c.gravity * dsin(b.roll) / Math.max(.3, dcos(b.roll)), rear = surfaces[b.car.wheels[2].surface], full = clamp(push / (rear[0] * tyres.rearGrip * c.gravity), -.85, .85);
      const roll = rear[1] / tyres.bite * .5 * dlog((1 + full) / (1 - full)) - (1 - c.front) * c.wheelbase * push / (v * v); // so far must it slide for the tyres to hold what the lean carries
      if (tail > 1) { // and so far on top of that for the fun of it: the more gas the further, a dab of the brake starts it, the stick against it takes it back
        const to = Math.sign(push), feed = Math.max(1.25 * b.car.throttle - .25, .7 * b.car.brake) * clamp(.3 - .9 * stick * to, .1, 1.1) * saturate(2.5 * Math.abs(push) / (rear[0] * c.gravity)) * (1 - slow) * (1 - .75 * (b.aids?.slides ?? 2) * .25);
        const want = to * feed * Math.min(.7, .58 / rear[0], (tail - 1) * Math.max(0, rear[1] - .06)); hang += (want - hang) * Math.min(1, (want * hang < 0 || Math.abs(want) < Math.abs(hang) ? 2.4 : b.car.brake > .2 ? 7 : 3.2) * b.dt);
        out = to * clamp((slip - roll) * to, 0, .7); meant = Math.max(Math.abs(hang), meant - .25 * b.dt);
      }
      const need = roll + hang;
      behind += (push / v - 2 * (slip - need) - b.yawRate - behind) * Math.min(1, 12 * b.dt); // the front wheel falls into the bend until it turns as quickly as the lean carries, and the tail trails behind like a weathercock
      const free = Math.max(slow, loose, skid); return lerp(datan(c.wheelbase * (push / v + 3 * behind - .35 * tips.step * tip / v) / v) - .5 * (slip - need) - .9 * out, plain * lerp(1, .4, loose), free) - free * lerp(counter, slip * .8, loose); // the front wheel runs where the bike slides to, which is against the bend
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
      } else if (gust) {
        if (waiting && state[0] === 1) {
          waiting = false; state[0] = 0; trick(events, does as Trick, car.pos);
          if (does === 'notch') wanted = wanted > .9 ? 0 : wanted + .5;
        }
        if (does === 'notch') state[2] += clamp(wanted - state[2], -3.5 * dt, 3.5 * dt);
        const since = state[0] * again; if (gust.fire && since < gust.lasts && Math.floor(since / gust.fire) !== Math.floor((since - dt) / gust.fire)) events.push({ type: 'backfire' });
        if (since < gust.lasts && car.gear > 0) b.push += mass * gust.push * saturate((gust.most - ahead) * .2);
      } else if (wheelie) {
        if (waiting && !lift) {
          waiting = false; lift = .54;
          if (grounded) trick(events, 'wheelie', car.pos);
        }
        const balance = (pressed || lift > 0) && brake < .6 && car.gear > 0;
        lift = Math.max(0, lift - dt);
        state[2] = clamp(state[2] + dt * (balance ? 3.4 : -3.9), 0, 1);
        if (!stunt && !grounded && air > .075 && balance && rear.py > b.ground.height(rear.px, rear.pz) + .19) { stunt = true; jumps++; }
        const show = stunt ? (jumps % 2 ? 1 : -1) : 0;
        state[3] += clamp(show - state[3], -dt * (stunt ? 5 : 7), dt * (stunt ? 5 : 7));
        if (state[2] && grounded) {
          // Keep the back wheel loaded. With no front contact the rider steers by shifting weight.
          const want = .61 * state[2] + slope;
          b.nose = pitchInertia * (120 * (want - pitch) - 18 * b.pitchRate);
          if (balance && !car.brake) b.push += mass * state[2] * saturate((49 - ahead) * .2) * (2.5 + 4.1 * car.throttle);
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
        const grip = surfaces[rear.surface][0] * gravity, turn = clamp((front.steer + .9 * out) * ahead / c.wheelbase, -1.2, 1.2);
        const limit = grip / Math.max(speed, 5);
        if (!front.contact && wheelie && state[2]) {
          const yaw = clamp(lerp(gravity * dsin(roll) / Math.max(.3, dcos(roll)) / Math.max(speed, 3), turn, slow), -limit, limit);
          b.turn = yawInertia * (7 * (yaw - yawRate) - 5 * slip);
          b.push -= mass * car.brake * grip * .55;
          b.shove = -mass * clamp(yawRate * ahead + 3 * aside, -grip, grip);
        } else {
          // Catch a slide with the bars. Leave room for the tail to come round on a loose surface.
          const room = .11 + Math.abs(hang), excess = slip - clamp(slip, -room, room), follow = front.contact ? (1 - slow) * (1 - loose) * (1 - skid) : 0; // where the front wheel points, there it goes
          b.turn -= yawInertia * ((10 + 30 * help) * excess + 2.4 * yawRate * (1 - follow) + 6 * follow * (yawRate - turn));
          if (hang) { b.turn += yawInertia * (Math.abs(out) > Math.abs(hang) ? 30 : 16) * (hang - out); const dig = mass * 4 * out; b.shove -= dig * dcos(slip); b.push += dig * dsin(slip); } // the knobs dig in: the further out, the tighter
          if (keep && tilt > .055 && !state[2]) b.nose -= pitchInertia * keep * (.12 + help) * (74 * (tilt - .055) + 11 * Math.max(0, b.pitchRate));
          if (Math.abs(tilt) > .23 && (!wheelie || !state[2])) b.nose -= pitchInertia * (62 * tilt + 9 * b.pitchRate);
        }
        if (fling) {
          corner = Math.min(1, Math.abs(dsin(roll)) / Math.max(.3, dcos(roll)) * gravity / grip); hold = grip; heave += (shove(car.rpm, car.gear) * (car.limiter ? throttle : car.throttle) / grip - heave) * saturate(5 * dt);
          const over = corner > .5 && speed > 6 ? Math.sqrt(corner * corner + heave * heave) - 1.3 : -1;
          wound = clamp(wound + dt * (over > 0 ? fling * Math.min(1, over) : -2.2), 0, b.aids?.slides ? WAG : 1);
          beat = wound > .2 ? beat + 15 * dt : 0; b.turn += yawInertia * Math.sign(yawRate) * Math.max(0, wound - .2) * (11 + SHAKE * dsin(beat)); // from side to side, a little over twice a second
        }
        const rate = tips.rate(speed, surfaces[front.surface][0]), to = ahead > 0 ? clamp(goal, -most, most) : 0;
        tip = (clamp(tips.pull * (to - roll), -rate, rate) - b.rollRate) / tips.lag; b.lean = rollInertia * tip;
        slide = speed + Math.abs(aside) > 7 && (Math.abs(slip) > .45 + .36 * help + meant || ahead < -6 && car.gear > 0) ? slide + dt : Math.max(0, slide - 2 * dt);
      } else {
        wound = corner = 0;
        // Throttle spins the back wheel up, the nose comes up. Look a little way down the landing slope.
        const i = clamp(Math.round(car.s - road.s0 + speed * .28), 0, road.count - 1);
        const level = datan(road.grade[i]), catchIt = (b.aids?.jumps ?? 2) * .25;
        const aim = level + (throttle - brake) * (.31 - .21 * catchIt);
        b.nose = pitchInertia * ((16 + 16 * catchIt) * (aim - pitch) - 6 * b.pitchRate);
        const right = saturate(air * 3); // over a hop it keeps its lean, over a jump it comes upright
        b.lean = rollInertia * right * (-16 * roll - 6 * b.rollRate); b.turn = -yawInertia * (3 + 20 * meant) * yawRate; tip = 0;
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
      const gone = slide > mercy * (.22 + .37 * help), thrown = wound >= (gone ? .4 : 1);
      if (!safe && (thrown || hit > mercy * (6 + 7 * help) || gone || wedged > 1.1 || landed && Math.abs(b.aside) > mercy * (4 + 8 * help) + car.speed * meant)) { // whoever slides on purpose may come down sideways too
        down = (b.roll || b.aside || 1) > 0 !== thrown ? dt : -dt; if (fling) { state[2] = Number(thrown); if (thrown) car.vel[1] += 2.4; } state[1] = falls + dt / TUMBLE;
        if (wheelie) { state[2] = state[3] = 0; }
        lift = wedged = slide = wound = corner = 0; up = stunt = false;
        trick(events, 'fall', car.pos, Math.max(.5, hit / 16));
      } else if (landed && stunt && Math.abs(b.aside) < 4 + 8 * help && Math.abs(b.pitch) < .42 + .3 * help) {
        car.vel[0] -= 3.4 * dsin(b.yaw); car.vel[2] -= 3.4 * dcos(b.yaw);
        trick(events, 'bravo', car.pos);
      }
      if (!car.airTime) stunt = spill = false;
    },
  };
}

/** the rider of a solo bike, and how it leans */
export const solo = (frame: Frame, style: Style) => { const lean = (tuning: Tuning) => leanOf(tuning, frame, style); return { lean, antics: (tuning: Tuning) => rider(tuning, style, lean(tuning)) }; };

export const puddle: Machine = { ...solo(FRAME.puddle, { bank: .87, quick: .85, trick: 'wheelie' }), changes: both };
/** A long slow single. It pulls from walking pace and has said what it has to say by six thousand. */
export const billycan: Machine = {
  ...solo(FRAME.billycan, { bank: .79 }), changes: {
    ...both, chassis: { ...both.chassis, mass: 230, front: .46, cg: .58, belly: .2, yawInertia: 71, pitchInertia: 89, rollInertia: 27, spring: 9600, compression: 640, rebound: 960, droop: .062, bump: .115, bumpRate: 41000 },
    drive: { ...both.drive, idle: 1200, launch: 3300, resume: 6650, shiftUp: 6350, shiftDown: 3500, shiftTime: .14, speeds: [14, 50, 75, 101, 126, 148], torque: [16, 23, 30, 35, 37.3, 39, 37, 28, 15],
      revRise: 15500, revFall: 12500, engineBrake: 14, blip: 5000, inertia: .8, brake: 2700, frontBias: .68, handbrake: 1300 },
    steering: { ...both.steering, lock: .5, rate: 3.1 },
  },
};
/** The first bike for anybody. Light, slow and friendly: it slides early, slowly, and comes back by itself. */
export const conker: Machine = {
  ...solo(FRAME.conker, { bank: .79, quick: .75, mercy: 1.8 }), changes: {
    ...both, chassis: { ...both.chassis, mass: 183, front: .45, cg: .55, belly: .19, yawInertia: 50, pitchInertia: 63, rollInertia: 19, spring: 9800, compression: 560, rebound: 850, droop: .05, bump: .09, drag: .34 },
    drive: { ...both.drive, idle: 1300, launch: 4500, resume: 7900, shiftUp: 7600, shiftDown: 4700, shiftTime: .12, speeds: [10, 36, 55, 75, 96, 116], torque: [3.7, 4.9, 6.4, 9, 11.4, 13.6, 15.4, 15.4, 11.5, 8],
      revRise: 24000, revFall: 14000, engineBrake: .3, blip: 6500, inertia: .26, brake: 1900, frontBias: .65, handbrake: 950 },
    steering: { ...both.steering, lock: .55, rate: 3.1, speedScale: .0063 },
  },
};
/** Ninety kilos and a hundred and fifty of two-stroke, for motocross. Next to nothing up to seven and a half thousand turns, then all of it at once, and soon after eleven thousand it is over: it wants to be kept screaming. */
export const mousetrap: Machine = {
  ...solo(FRAME.mousetrap, { bank: .84, keep: 1 }), changes: {
    ...both, chassis: { ...both.chassis, mass: 165, front: .47, cg: .62, belly: .3, yawInertia: 52, pitchInertia: 66, rollInertia: 22, spring: 4300, compression: 370, rebound: 570, droop: .104, bump: .2, maxPitch: 1.45 },
    drive: { ...both.drive, idle: 1800, launch: 9900, bite: .4, resume: 11800, shiftUp: 11550, shiftDown: 8700, shiftTime: .06, speeds: [12, 48, 62, 77, 92, 107, 121], torque: [2, 2.4, 2.9, 3.4, 4, 4.7, 5.6, 7.6, 12.4, 17.8, 20.2, 19.7, 14, 6],
      revRise: 46000, revFall: 24000, engineBrake: .4, blip: 10200, inertia: .22, brake: 2350, frontBias: .71, handbrake: 1050 },
    steering: { ...both.steering, rate: 3.8 },
  },
};
/** A works twin for the desert: tall, heavy at the top, calm over holes that stop the others. */
export const lighthouse: Machine = {
  ...solo(FRAME.lighthouse, { bank: .79, mercy: 1.15, keep: .6 }), changes: {
    ...both, chassis: { ...both.chassis, mass: 315, front: .47, cg: .66, belly: .3, yawInertia: 120, pitchInertia: 149, rollInertia: 49, spring: 8820, compression: 714, rebound: 1078, droop: .095, bump: .185, bumpRate: 46000, drag: .35 },
    drive: { ...both.drive, idle: 1300, launch: 3900, resume: 7800, shiftUp: 7550, shiftDown: 4300, shiftTime: .12, speeds: [15, 70, 104, 138, 170, 200], torque: [34, 45, 55, 66, 74, 78, 78, 75, 62, 30],
      revRise: 19000, revFall: 14500, engineBrake: 20, blip: 6200, inertia: .95, brake: 4300, frontBias: .72, handbrake: 1800 },
    steering: { ...both.steering, lock: .48, rate: 2.9 },
  },
};
/** A flat twin: low weight in spite of its size, even and patient. The cylinders set down first in a deep lean. */
export const elbows: Machine = {
  ...solo(FRAME.elbows, { bank: .75, mercy: 1.2 }), changes: {
    ...both, chassis: { ...both.chassis, mass: 280, front: .47, cg: .56, belly: .19, yawInertia: 93, pitchInertia: 115, rollInertia: 31, spring: 11000, compression: 760, rebound: 1140, droop: .063, bump: .122, bumpRate: 43000, drag: .37 },
    drive: { ...both.drive, idle: 950, launch: 3200, resume: 6950, shiftUp: 6650, shiftDown: 3400, shiftTime: .15, speeds: [14, 62, 95, 131, 163, 189], torque: [26, 36.7, 46, 52.5, 55.7, 57, 55.5, 47.7, 24],
      revRise: 15000, revFall: 11500, engineBrake: 18, blip: 5000, inertia: .95, brake: 3500, frontBias: .7, handbrake: 1550 },
    steering: { ...both.steering, lock: .48, rate: 3 },
  },
};
/** Everything a race bike has, only twice as heavy. It leans to fifty degrees and drinks its brakes. */
export const carryon: Machine = {
  ...solo(FRAME.carryon, { bank: .87, keep: .8 }), changes: {
    ...both, chassis: { ...both.chassis, mass: 356, front: .5, cg: .58, belly: .165, yawInertia: 152, pitchInertia: 188, rollInertia: 43, spring: 20500, compression: 1160, rebound: 1740, droop: .046, bump: .085, bumpRate: 56000, peakLoad: 9200, drag: .27 },
    drive: { ...both.drive, idle: 1200, launch: 3000, resume: 7000, shiftUp: 6750, shiftDown: 4300, shiftTime: .07, speeds: [14, 110, 150, 188, 224, 258, 290], torque: [102, 134, 165, 190, 210, 210, 193, 159, 80],
      revRise: 17000, revFall: 12500, engineBrake: 52, blip: 5200, inertia: 1.7, brake: 5900, frontBias: .74, handbrake: 2000 },
    tyres: { ...both.tyres, maxSpin: 290 },
    steering: { ...both.steering, lock: .42, rate: 3.2 },
  },
};
/** Smooth as a sewing machine and as wide as a wardrobe. It pulls hard in any gear, turns in slowly, then stays. */
export const organetto: Machine = {
  ...solo(FRAME.organetto, { bank: .70, quick: 1.1, mercy: 1.05 }), changes: {
    ...both, chassis: { ...both.chassis, mass: 360, front: .47, cg: .55, belly: .17, yawInertia: 118, pitchInertia: 147, rollInertia: 39, spring: 22000, compression: 1200, rebound: 1800, droop: .043, bump: .078, bumpRate: 54000, peakLoad: 9000, drag: .31 },
    drive: { ...both.drive, idle: 1000, launch: 3000, resume: 8500, shiftUp: 8150, shiftDown: 4200, shiftTime: .12, speeds: [14, 92, 137, 178, 214, 246], torque: [48, 68, 87, 102, 110, 115, 118, 115, 106, 50],
      revRise: 19000, revFall: 13000, engineBrake: 25, blip: 5200, inertia: 1.5, brake: 4900, frontBias: .72, handbrake: 2100 },
    steering: { ...both.steering, lock: .5, rate: 2.8 },
  },
};
/** Sixty-four kilos. Below fourteen thousand turns there is nothing, above eighteen thousand there is nothing any more, and in between it needs a gear a second. */
export const teaspoon: Machine = {
  ...solo(FRAME.teaspoon, { bank: .79, mercy: 1.1 }), changes: {
    ...both, chassis: { ...both.chassis, mass: 139, front: .5, cg: .44, belly: .19, yawInertia: 30, pitchInertia: 37, rollInertia: 9, spring: 9200, compression: 470, rebound: 710, droop: .032, bump: .06, bumpRate: 30000, peakLoad: 5200, drag: .092 },
    drive: { ...both.drive, idle: 6500, launch: 16400, bite: .22, resume: 17700, shiftUp: 17500, shiftDown: 14500, shiftTime: .05, speeds: [6, 42, 50, 58, 66, 74, 83, 92, 101, 111, 121, 132, 145, 160, 177], torque: [1.2, 1.3, 1.4, 1.5, 1.5, 1.6, 1.7, 1.8, 1.9, 2, 2.2, 2.5, 3, 3.6, 4.7, 5.8, 6.8, 7.2, 5.6, 3],
      revRise: 62000, revFall: 46000, engineBrake: .1, blip: 16800, inertia: .07, brake: 1750, frontBias: .7, handbrake: 700 },
    steering: { ...both.steering, lock: .32, rate: 3.4 },
  },
};
/** Straight on it is a sofa. Hairpins are booked in advance, and there is no brake in front. */
export const longweekend: Machine = {
  ...solo(FRAME.longweekend, { bank: .49, quick: 1.1, trick: 'notch', mercy: 1.25 }), changes: {
    ...both, chassis: { ...both.chassis, mass: 330, front: .36, cg: .43, belly: .19, yawInertia: 260, pitchInertia: 330, rollInertia: 22, spring: 24000, compression: 1300, rebound: 1900, droop: .035, bump: .06, bumpRate: 60000, drag: .5 },
    drive: { ...both.drive, idle: 750, launch: 1900, resume: 5400, shiftUp: 5050, shiftDown: 2200, shiftTime: .18, speeds: [12, 72, 104, 142, 172], torque: [43, 70, 88, 95, 90, 81, 40],
      revRise: 11000, revFall: 8500, engineBrake: 32, blip: 3200, inertia: 1.6, brake: 3300, frontBias: .12, handbrake: 1900 },
    steering: { ...both.steering, lock: .62, rate: 3, speedScale: .005 },
  },
};
/** Three pistons of three quarters of a litre. It pulls from walking pace in any gear, and scrapes its pegs early. */
export const fullenglish: Machine = {
  ...solo(FRAME.fullenglish, { bank: .66, trick: 'sizzle' }), changes: {
    ...both, chassis: { ...both.chassis, mass: 410, front: .49, cg: .5, belly: .165, yawInertia: 182, pitchInertia: 226, rollInertia: 36, spring: 20500, compression: 1310, rebound: 1960, droop: .045, bump: .08, bumpRate: 58000, peakLoad: 9500, drag: .42 },
    drive: { ...both.drive, idle: 850, launch: 1900, resume: 6300, shiftUp: 6050, shiftDown: 2200, shiftTime: .15, speeds: [14, 80, 118, 156, 190, 225], torque: [102, 165, 192, 198, 193, 183, 164, 70],
      revRise: 12500, revFall: 9500, engineBrake: 44, blip: 3600, inertia: 2.3, brake: 5400, frontBias: .68, handbrake: 2500 },
    steering: { ...both.steering, lock: .5, rate: 2.8, speedScale: .0062 },
  },
};
/** Two rotors: smooth as nothing else, no engine braking to speak of, quick to turn and quick at everything. */
export const boilwash: Machine = {
  ...solo(FRAME.boilwash, { bank: .9, quick: 1.15, trick: 'spin', keep: .9 }), changes: {
    ...both, chassis: { ...both.chassis, mass: 220, front: .51, cg: .56, belly: .2, yawInertia: 66, pitchInertia: 82, rollInertia: 24, spring: 9000, compression: 720, rebound: 1080, droop: .06, bump: .1, bumpRate: 45000, drag: .136, maxSpeed: 95 },
    drive: { ...both.drive, idle: 2500, launch: 6800, resume: 12200, shiftUp: 11850, shiftDown: 7900, shiftTime: .06, speeds: [14, 106, 146, 186, 226, 268, 321], torque: [25, 28, 32, 36, 40, 49, 57, 66, 76, 83, 88, 87, 78, 41],
      revRise: 42000, revFall: 21000, engineBrake: 2.4, blip: 9500, inertia: .62, brake: 3900, frontBias: .75, handbrake: 1500 },
    tyres: { ...both.tyres, maxSpin: 330 },
    steering: { ...both.steering, lock: .4, rate: 3.4 },
  },
};
/** Steam. No gears and no clutch: it is strongest from a standstill and runs out of breath by forty-five miles an hour. The table has an entry every hundred turns of the wheel. */
export const kettle: Machine = {
  ...solo(FRAME.kettle, { bank: .56, quick: .4, trick: 'whistle', mercy: 1.4 }), changes: {
    ...both, chassis: { ...both.chassis, mass: 240, front: .45, cg: .58, belly: .15, yawInertia: 83, pitchInertia: 103, rollInertia: 31, spring: 17500, compression: 960, rebound: 1440, droop: .036, bump: .062, bumpRate: 52000, drag: .4 },
    drive: { ...both.drive, idle: 1, launch: 2, resume: 830, shiftUp: 2000, shiftDown: 0, shiftTime: .1, speeds: [12, 114], torque: [330, 312, 276, 232, 186, 146, 112, 84, 60, 42, 28], step: 100,
      revRise: 900, revFall: 1300, engineBrake: 9, blip: 0, inertia: .4, brake: 2500, frontBias: .12, handbrake: 1300 },
    steering: { ...both.steering, lock: .6, rate: 2.9 },
  },
};
/** Hardly anything below nine thousand turns, then everything at once. Open it too early in a bend and its tail wags. Only without any help, and wide open for seconds on end, does it throw its rider over the top. */
export const toaster: Machine = {
  ...solo(FRAME.toaster, { bank: .93, keep: .9, fling: .4 }), changes: {
    ...both, chassis: { ...both.chassis, mass: 215, front: .52, cg: .55, belly: .2, yawInertia: 64, pitchInertia: 79, rollInertia: 23, spring: 9000, compression: 720, rebound: 1080, droop: .06, bump: .1, bumpRate: 45000, drag: .155, maxSpeed: 95 },
    drive: { ...both.drive, idle: 3000, launch: 9800, bite: .5, resume: 13150, shiftUp: 12850, shiftDown: 8600, shiftTime: .045, speeds: [14, 80, 112, 150, 198, 258, 336], torque: [9, 11, 13, 15, 17, 20, 25, 34, 50, 76, 100, 109, 108, 94, 46],
      revRise: 52000, revFall: 30000, engineBrake: 1.6, blip: 10500, inertia: .5, brake: 4100, frontBias: .77, handbrake: 1450 },
    tyres: { ...both.tyres, rearGrip: 1.25, frontGrip: 1.27, maxSpin: 330 }, driver: { ...both.driver, paceRange: .44 /* it trusts such tyres */ },
    steering: { ...both.steering, lock: .47, rate: 3.9 },
  },
};
/** A big, soft tourer: 380 kilos that vanish at walking pace. Six cylinders pull from nowhere without a sound, and it touches down early. */
export const settee: Machine = {
  ...solo(FRAME.settee, { bank: .68, mercy: 1.25 }), changes: {
    ...both, chassis: { ...both.chassis, mass: 455, front: .47, cg: .52, belly: .19, yawInertia: 203, pitchInertia: 252, rollInertia: 44, spring: 21000, compression: 1430, rebound: 2150, droop: .053, bump: .096, bumpRate: 62000, peakLoad: 9800, drag: .42 },
    drive: { ...both.drive, idle: 700, launch: 1900, resume: 6100, shiftUp: 5850, shiftDown: 2400, shiftTime: .09, speeds: [8, 72, 106, 140, 172, 206, 240], torque: [79, 128, 150, 164, 168, 166, 148, 70],
      revRise: 12500, revFall: 9200, engineBrake: 48, blip: 3700, inertia: 1.9, brake: 6600, frontBias: .66, handbrake: 2800 },
    steering: { ...both.steering, lock: .52, rate: 2.8, speedScale: .006 },
  },
};
/** The big brother of the Lighthouse: strong from the middle, calm over holes and jumps, heavy at the top. It goes anywhere and needs room to turn. */
export const tembo: Machine = {
  ...solo(FRAME.tembo, { bank: .79, quick: .95, mercy: 1.2, keep: .9 }), changes: {
    ...both, chassis: { ...both.chassis, mass: 305, front: .49, cg: .62, belly: .25, yawInertia: 117, pitchInertia: 144, rollInertia: 43, spring: 10200, compression: 770, rebound: 1160, droop: .08, bump: .155, bumpRate: 47000, drag: .39 },
    drive: { ...both.drive, idle: 1250, launch: 3500, resume: 7950, shiftUp: 7600, shiftDown: 3900, shiftTime: .09, speeds: [15, 90, 124, 156, 186, 214, 240], torque: [42, 58, 78, 92, 99, 103, 105, 102, 88, 40],
      revRise: 19500, revFall: 14000, engineBrake: 27, blip: 5800, inertia: 1.05, brake: 4500, frontBias: .71, handbrake: 1900 },
    steering: { ...both.steering, lock: .47, rate: 2.9 },
  },
};
/** Three cylinders side by side that pull evenly and sing at the top. It turns in by itself, is happiest on tarmac, and gets nervous where the ground is loose. */
export const tabby: Machine = {
  ...solo(FRAME.tabby, { bank: .87, quick: .85, mercy: .95, keep: .85 }), changes: {
    ...both, chassis: { ...both.chassis, mass: 289, front: .5, cg: .57, belly: .19, yawInertia: 97, pitchInertia: 120, rollInertia: 34, spring: 21500, compression: 1200, rebound: 1800, droop: .038, bump: .075, bumpRate: 54000, peakLoad: 8800, drag: .33 },
    drive: { ...both.drive, idle: 1300, launch: 4300, resume: 11250, shiftUp: 10500, shiftDown: 5900, shiftTime: .06, speeds: [15, 92, 128, 162, 194, 222, 250], torque: [28, 44, 56, 66, 73, 77, 79.5, 81.5, 83.5, 83.5, 79.5, 73, 38],
      revRise: 30000, revFall: 19000, engineBrake: 21, blip: 8200, inertia: .62, brake: 5000, frontBias: .73, handbrake: 1700 },
    tyres: { ...both.tyres, rearGrip: 1.13, frontGrip: 1.14, traction: .96, maxSpin: 290 }, driver: { ...both.driver, braking: .62 },
    steering: { ...both.steering, lock: .46, rate: 3.5 },
  },
};
/** A dirt-track racer. It pulls hard from low down, and nobody has ever given it a brake in front: one turns it with the back wheel. A dab of that brake or a hand full of gas in a bend, and its tail comes round and stays out as long as it is fed. */
export const carousel: Machine = {
  ...solo(FRAME.carousel, { bank: .84, quick: .81, mercy: 2.2, keep: .7, tail: 8.2 }), changes: {
    ...both, chassis: { ...both.chassis, mass: 215, front: .49, cg: .52, belly: .23, yawInertia: 67, pitchInertia: 83, rollInertia: 21, spring: 9400, compression: 600, rebound: 900, droop: .06, bump: .1, bumpRate: 42000, drag: .37 },
    drive: { ...both.drive, idle: 1300, launch: 3700, resume: 8950, shiftUp: 8300, shiftDown: 4600, shiftTime: .1, speeds: [14, 92, 132, 172, 212], torque: [36, 46, 57, 67, 75, 80, 82, 82, 79, 70, 32],
      revRise: 25000, revFall: 16500, engineBrake: 22, blip: 6200, inertia: .6, brake: 1200, frontBias: 0, handbrake: 1300 },
    tyres: { ...both.tyres, rearGrip: .96, frontGrip: 1.44, traction: 1.2 }, driver: { ...both.driver, braking: .43 },
    steering: { ...both.steering, lock: .6, rate: 3.6 },
  },
};
export const margherita: Machine = {
  ...solo(FRAME.margherita, { bank: .68, quick: .95, nerves: 1.5, trick: 'pizza' }), changes: {
    ...both, chassis: { ...both.chassis, mass: 180, front: .43, cg: .505, belly: .155, yawInertia: 53, pitchInertia: 61, spring: 8400, droop: .062, bump: .085, drag: .39 },
    drive: { ...both.drive, launch: 4600, resume: 8000, shiftUp: 7550, shiftDown: 4200, speeds: [14, 40, 60, 81, 106], torque: [6, 10, 14, 17, 18.5, 19, 18, 15, 11, 7], inertia: .23, brake: 2600, engineBrake: .4 },
    steering: { ...both.steering, lock: .57, speedScale: .0068 },
  },
};
