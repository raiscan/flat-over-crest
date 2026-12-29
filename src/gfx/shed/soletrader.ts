/** Both runners sit quite still. Only the road knows where their feet go. */
import { Surface, type CoDriverId, type GroundHit, type Quat, type Vec3 as V } from '../../contracts.ts';
import { clamp, lerp, saturate, smoothstep } from '../../shared/mathx.ts';
import { CREEP, paceOf, partner, stride } from '../../shared/soletrader.ts';
import { angles, Figure, offset, THIGH, turn } from './crew.ts';
import type { Act, Moment, Place } from './index.ts';

const { abs, sin, cos, PI } = Math, tau = PI * 2;
const pose = (): Place => ({ at: [0, 0, 0], q: [0, 0, 0, 1] });
const put = (a: V, x: number, y: number, z: number) => { a[0] = x; a[1] = y; a[2] = z; };
const zero: V = [0, 0, 0];
const HIP = .855, SEAT = .36, ANKLE = .095;

/** Linear colours for the one material shared by all of a reader's exposed skin,
 * including the spare feet. The driver wears a different material. */
export const complexion: Record<CoDriverId, V> = {
  rory: [.926, .521, .365], declan: [.265, .091, .044], veikko: [.8, .411, .271],
  gran: [.439, .195, .078], arthur: [.148, .055, .032], dai: [.446, .203, .119],
  fabian: [.889, .496, .292], ravi: [.334, .123, .049], gravel: [.672, .378, .214],
  monty: [.122, .041, .023], hamish: [.611, .248, .141], isla: [.96, .584, .463],
  penny: [.21, .077, .041], nigel: [.507, .267, .119],
};

class Foot {
  private readonly planted = pose();
  private readonly floor = pose();
  private readonly hit: GroundHit = { nx: 0, ny: 1, nz: 0, y: 0, s: 0, d: 0, surface: 0, wet: 0 };
  private readonly axis: V = [0, 0, 0];
  private stamp = -1;
  private readonly drift: V = [0, 0, 0];
  readonly here = pose();

  release() { this.stamp = -1; put(this.drift, 0, 0, 0); }

  /** Remember the whole footprint in world space, including which way the toes point. As the
   * car tips and turns above it, take the ankle back to the hip's frame to solve the knee. */
  reach(m: Moment, inverse: Quat, who: Figure, side: number, centre: number, beat: number, pace: number, hill: number) {
    const { car, ground } = m, { quat: q, pos, speed, airTime } = car, way = speed <= -CREEP ? -1 : 1;
    const p = this.here, spot = this.planted, flat = this.floor, up = this.axis;
    const moving = smoothstep(0, .12, pace), run = smoothstep(2, 11, pace), back = way < 0;
    const surface = car.wheels[+(centre > 0)].surface, cold = surface === Surface.Water || surface === Surface.DeepWater;
    const hop = surface === Surface.Snow || surface === Surface.DeepSnow;
    const hot = surface === Surface.Rock, light = cold || back ? 1 : hot ? .63 : 0;
    const air = smoothstep(.01, .22, airTime), heels = Math.max(0, -(car.shed?.[3] ?? 0)) * (1 - air);
    const ouch = heels * (1 - smoothstep(.06, .65, abs(speed)));
    const number = Math.floor(beat), u = beat - number, stance = lerp(.52, .236, run) * (hop || hot ? .72 : 1);
    const lift = saturate((u - stance) / (1 - stance)), kick = .77 * sin(tau * lift) * (1 - cos(tau * lift));
    // Travel at road speed throughout the plant. The same derivative at both ends of the return
    // stroke gives a rolling heel strike, even on the very first step.
    const reach = stride(way * pace) * (u - stance * .5 - smoothstep(0, 1, lift)) + .155 * run * kick;
    const tap = Math.max(0, sin(13 * m.time + side * 2 + centre * 5)) ** 3 * (1 - smoothstep(0, CREEP, pace));
    const bend = (.135 + run * .27 + (hop || hot ? .15 : 0)) * sin(PI * lift) ** 2;
    const out = car.wheels[0].steer * centre * .22, action = moving * (1 - heels);
    const x = centre + side * (.12 + .031 * heels + .044 * air);
    const z = .04 + lerp(-.035, way * reach * (1 + out), moving) * (1 - heels) - .37 * heels - .13 * ouch;
    const pitch = .22 * tap - light * .43 * (1 - heels) + action * (-.47 * kick - .62 * run * Math.max(0, kick)) + .56 * heels;
    const y = Math.max(ANKLE * cos(pitch) + .048 * sin(pitch), .067 * cos(pitch) - .28 * sin(pitch), .089 * cos(pitch) - .26 * sin(pitch)) + action * bend + .17 * air + .27 * ouch;
    angles(p.q, -.075 * side + .22 * car.wheels[0].steer, pitch, -.035 * side * air);
    put(p.at, x, y, z);
    const hold = pace >= CREEP && !heels && (car.shed?.[3] ?? 0) <= 0;
    if (!ground || m.parked || airTime || car.upsideDown) { this.release(); }
    else {
      offset(flat.at, pos, q, x, 0, z);
      const h = ground.sample(flat.at[0], flat.at[2], this.hit);
      // Tilt the sole onto the tangent plane. Even during a step the car's floor can be well below the ground.
      offset(up, zero, inverse, h.nx, h.ny, h.nz);
      const k = 1 / Math.sqrt(Math.max(.01, 2 + 2 * up[1]));
      if (up[1] > .45) {
        flat.q[0] = up[2] * k; flat.q[1] = 0; flat.q[2] = -up[0] * k; flat.q[3] = (1 + up[1]) * k;
        turn(p.q, flat.q, p.q);
        p.at[1] += clamp((h.y - flat.at[1]) * h.ny / up[1], -.105, .2);
      }
      if (!hold) this.release();
      else if (u >= stance) {
        // On a bend one leg travels farther than the other. Carry that difference into the lift.
        if (this.stamp === number) {
          const t = 1 - smoothstep(0, .38, lift);
          for (let i = 0; i < 3; i++) p.at[i] += this.drift[i] * t;
        }
      } else {
        offset(flat.at, pos, q, ...p.at);
        const a = flat.at[0] - spot.at[0], b = flat.at[2] - spot.at[2];
        // Allow the first short step to grow into a walk. A larger jump means a cut in the replay.
        if (this.stamp !== number || a * a + b * b > .16) {
          this.stamp = number; put(spot.at, ...flat.at); turn(spot.q, q, p.q);
        }
        const high = p.at[1];
        offset(p.at, zero, inverse, spot.at[0] - pos[0], spot.at[1] - pos[1], spot.at[2] - pos[2]);
        turn(p.q, inverse, spot.q);
        put(this.drift, p.at[0] - x, p.at[1] - high, p.at[2] - z);
      }
    }
    who.foot(side, ...p.at).knee(side, side * (.14 + .14 * run), .12 + .31 * hill, -1);
  }
}

class Runner {
  readonly body: Figure;
  private readonly feet = [new Foot(), new Foot()];
  readonly streak = pose();
  readonly wheel = pose();
  readonly cheeks = pose();
  readonly mouth = pose();
  readonly head: Place;
  puffing = false;
  pace = 0;
  private readonly hubs: Place[];

  constructor(private readonly side: number) {
    const who = side > 0 ? 'pilot' : 'scribe';
    this.body = new Figure(who, true);
    this.head = this.body.pose('crew_' + who + '_head')!;
    this.hubs = ['L', 'R'].map(k => this.body.pose('crew_' + who + '_thigh_' + k)!);
  }
  reset() { this.feet[0].release(); this.feet[1].release(); }
  update(m: Moment, inv: Quat, yoke: Place, notes: Place, point: Place) {
    const { car, time } = m, s = this.side, driver = s > 0, state = car.shed;
    const pace = paceOf(car), on = state?.[3] ?? 0, tired = 1 - smoothstep(.02, .35, state?.[2] ?? 1);
    const air = car.airTime, wait = 1 - smoothstep(.1, .45, air), heels = Math.max(0, -on);
    const hot = heels * (1 - smoothstep(.06, .65, abs(car.speed)));
    const beat = (state?.[1] ?? 0) + (driver ? 0 : partner(pace)), x = SEAT * s;
    const q = car.quat, hill = smoothstep(.07, .18, 2 * (q[3] * q[0] - q[1] * q[2])) * (1 - smoothstep(5, 14, pace));
    const glance = smoothstep(.65, 1.8, car.speed) * (1 - smoothstep(3, 5, pace));
    const look = smoothstep(.33, .58, air), back = smoothstep(.15, 1.85, -car.speed);
    const brace = driver ? 0 : hill * (1 - heels);
    const f = this.body.seated(x - .117 * brace, HIP + .018 * tired * sin(10 * time + s) + .05 * brace, .04 + .028 * brace);
    f.bank = .29 * brace;
    f.lean = .1 + hill * .31 + .4 * hot + .08 * tired - heels * .19 + .08 * Math.max(0, on);
    f.look = s * (.85 * glance + look - back * 1.36);
    f.twist = -.43 * s * back;
    f.nod = .55 * hot + .76 * smoothstep(.04, .21, air) * (1 - look) + .094 * tired;
    if (driver) {
      for (let k = -1; k <= 1; k += 2) offset(f.handTarget(k), yoke.at, yoke.q, k * .205, .046, 0);
    } else {
      const chip = Math.max(0, sin(12 * time)) ** 3;
      f.nod += .29 * wait * (1 - glance) * (1 - back) * (1 - smoothstep(9, 22, pace));
      put(notes.at, x - .089 * brace, 1.198 + .055 * brace, -.36);
      angles(notes.q, 0, -.62, .19 * brace);
      offset(f.handTarget(-1), notes.at, notes.q, -.174, -.045, .012);
      // Work backwards from the mark on the slab to the fingers that hold the chisel.
      offset(point.at, notes.at, notes.q, .067 + .03 * sin(2 * time), -.039, .024 + .084 * chip);
      angles(point.q, 0, .84 + .36 * chip, -.33);
      offset(point.at, point.at, point.q, 0, .124, 0);
      f.hand(1, ...point.at);
    }
    for (let i = 0; i < 2; i++) this.feet[i].reach(m, inv, f, i * 2 - 1, x, beat + i * .5, pace, hill);
    // The crew stay in the car when the sheet comes off. The garage floor is already at zero.
    f.solve(m.parked ? undefined : m, driver);
    for (let i = 0; i < 2; i++) {
      const a = f.boots[i].q, b = this.feet[i].here.q;
      for (let j = 0; j < 4; j++) a[j] = b[j];
    }
    const wind = smoothstep(14, 33, pace);
    this.puffing = tired > .55 || hot > .42;
    const puff = .5 + .5 * sin(15 * time + s);
    const head = this.head;
    offset(this.cheeks.at, head.at, head.q, 0, wind * .009 * sin(47 * time + s), wind * (.018 + .015 * sin(36 * time + s)));
    offset(this.mouth.at, head.at, head.q, 0, -.006 * puff, .004 * sin(25 * time + s));
    for (let i = 0; i < 4; i++) this.cheeks.q[i] = this.mouth.q[i] = head.q[i];
    this.pace = (1 - heels) * wait * pace;
    // The first after-image has its own heel and toes. Above it, a whole turning fan of them.
    const angle = beat * tau;
    put(this.streak.at, x + .173 * s, .382 - .236 * cos(angle + 2), .04 + .422 * sin(angle + 2));
    angles(this.streak.q, 0, -.72 * sin(angle + 2), 0);
    if (this.pace > 23) {
      // For this one exposure the two stationary knees are the axle. Hide everything below them.
      for (let i = 0; i < 2; i++) angles(this.hubs[i].q, 0, .31, 0);
      const hub = this.hubs[0]; offset(this.wheel.at, hub.at, hub.q, .092, -THIGH, 0);
      angles(this.wheel.q, 0, -angle * .236, 0);
    }
  }
}

export function act(): Act {
  const one = new Runner(1), two = new Runner(-1), inv: Quat = [0, 0, 0, 1];
  const yoke = pose(), notes = pose(), point = pose();
  const hides = [pose(), pose()], rollers = [pose(), pose(), pose(), pose()];
  const travel = [0, 0, 0, 0], names = ['wheel_FL', 'wheel_FR', 'wheel_RL', 'wheel_RR'];
  let parked = true, inside = false, mate: CoDriverId = 'rory', face = 'face_rory', own: Float32Array | undefined;
  const marks: NonNullable<Act['marks']> = {
    quat: [0, 0, 0, 1], vel: [0, 0, 0], way: 0, knock: 0,
    wheels: [0, 1].map(() => ({ contact: false, surface: Surface.Gravel, wet: 0, px: 0, py: 0, pz: 0, slipLong: 0, slipLat: 0, load: 0 })),
  };
  const heel: V = [0, 0, 0], hit: GroundHit = { nx: 0, ny: 1, nz: 0, y: 0, s: 0, d: 0, surface: 0, wet: 0 };
  return {
    marks,
    // A second car may share the timber but carry a different reader. Leave the model's copy alone.
    materials(names, shared) {
      const slot = names.indexOf('nut');
      if (slot < 0) return shared;
      own ??= new Float32Array(shared.length);
      own.set(shared); own.set(complexion[mate], 8 * slot);
      return own;
    },
    reset() { one.reset(); two.reset(); marks.way = 0; },
    update(m) {
      parked = m.parked && !m.standing; inside = m.inside;
      const who = m.mate ?? 'rory';
      if (who !== mate) { mate = who; face = 'face_' + who; }
      put(yoke.at, SEAT, 1.193, -.408); angles(yoke.q, 0, -.31, parked ? 0 : m.car.handwheel);
      const { car, ground, dt } = m, speed = abs(car.speed), spin = car.shed?.[3] ?? 0;
      const flap = parked ? 0 : smoothstep(4, 24, paceOf(car));
      for (let i = 0; i < 4; i++) {
        const w = car.wheels[i]; travel[i] = w.travel;
        angles(rollers[i].q, w.steer, -(w.spin % tau), .024 * sin(w.spin + i * 2));
        if (i < 2) angles(hides[i].q, 0, -flap * (.12 + .114 * sin(22 * m.time + i * 2) + .08 * sin(13 * m.time + i)), 0);
      }
      marks.quat = car.quat; marks.vel = car.vel; marks.way += speed * dt;
      for (let i = 0; i < 2; i++) {
        const w = marks.wheels[i], braking = spin < -.25 && speed > .6;
        w.contact = !parked && !car.airTime && !car.upsideDown && (braking || spin > .26 || speed > 22);
        if (!w.contact) continue;
        offset(heel, car.pos, car.quat, (i ? 1 : -1) * SEAT, 0, braking ? -.31 : .04);
        const patch = ground ? ground.sample(heel[0], heel[2], hit) : car.wheels[i];
        w.surface = patch.surface; w.wet = patch.wet; w.px = heel[0]; w.py = ground ? hit.y : heel[1]; w.pz = heel[2];
        w.slipLong = braking ? -Math.min(8, speed * .62) : 1.8 + 9 * Math.max(0, spin);
        w.load = braking || spin > .26 ? 1840 : 640;
      }
      if (parked) return;
      const q = m.car.quat; inv[0] = -q[0]; inv[1] = -q[1]; inv[2] = -q[2]; inv[3] = q[3];
      one.update(m, inv, yoke, notes, point); two.update(m, inv, yoke, notes, point);
    },
    pose(name, _, at) {
      if (name === 'yoke') return yoke;
      if (name.startsWith('wheel_')) {
        const i = names.indexOf(name), roller = rollers[i];
        put(roller.at, at[0], at[1] + travel[i], at[2]); return roller;
      }
      if (name.startsWith('hide_')) {
        const tail = hides[+(name === 'hide_R')]; tail.at = at; return tail;
      }
      if (name.startsWith('face_')) return !parked && name === face ? two.head : null;
      if (name.startsWith('wind_') || name.startsWith('pant_')) {
        const runner = name.endsWith('_R') ? one : two;
        if (parked || inside && runner === one) return null;
        return name.startsWith('wind_') ? runner.cheeks : runner.puffing ? runner.mouth : null;
      }
      if (parked) return name.startsWith('crew_') || name === 'notes' || name === 'chisel' || name.startsWith('rush_') ? null : undefined;
      if (name === 'notes') return notes;
      if (name === 'chisel') return point;
      if (name.startsWith('rush_')) {
        const runner = name.endsWith('_R') ? one : two;
        return name.startsWith('rush_fan') ? runner.pace > 23 ? runner.wheel : null :
          runner.pace > 14 && runner.pace <= 23 ? runner.streak : null;
      }
      if (!name.startsWith('crew_')) return;
      const runner = name.startsWith('crew_pilot_') ? one : two;
      if (runner.pace > 23 && (name.includes('_boot_') || name.includes('_shin_'))) return null;
      return runner.body.pose(name);
    },
  };
}
