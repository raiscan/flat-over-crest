import type { Quat, SimEvent, VehicleState } from '../../contracts.ts';
import { knockSpeed } from '../../shared/monster-impact.ts';
import { Bend, knock } from '../../shared/monster-sound.ts';
import { TRAVEL } from '../../shared/monsters.ts';
import { vehicleState } from '../../shared/pose.ts';
import { rotate } from '../mat.ts';
import type { Moment, Place } from '../shed/index.ts';
import type { Hinge, Motion, Monster, V } from './body.ts';
import { add, tau } from './kit.ts';

export function compose(out: Quat, [x, y, z, w]: Quat, [a, b, c, d]: Quat) {
  out[0] = w * a + x * d + y * c - z * b; out[1] = w * b - x * c + y * d + z * a;
  out[2] = w * c + x * b - y * a + z * d; out[3] = w * d - x * a - y * b - z * c;
}

/** Once the pin comes out, work in the frame of the road. A seek samples the car at the instant of the knock. */
function flight(h: Hinge) {
  const { spec } = h, from: V = [0, 0, 0], v: V = [0, 0, 0], inv: Quat = [0, 0, 0, 1], turn: Quat = [0, 0, 0, 1];
  const down = spec.float ? 3.2 : 9.81, drag = spec.float ? 2.7 : 1.16, r = spec.roll ?? .053;
  const distance = (t: number) => (1 - Math.exp(-t * drag)) / drag;
  const start: Quat = [0, 0, 0, 1], heading: Quat = [0, 0, 0, 1];
  let end = 0, floor = 0, sn = 0, cs = 1;
  function release(car: VehicleState, m: Moment, part: Place) {
    // The tooth may be half a metre above its rest position when the jaw takes a knock.
    rotate(car.quat, part.at, from); rotate(car.quat, spec.toss!, v);
    for (let i = 0; i < 3; i++) { from[i] += car.pos[i]; v[i] += car.vel[i]; }
    // Keep the angle on the hinge, then line up with the direction of travel by the first bounce.
    compose(start, car.quat, part.q);
    const yaw = Math.hypot(v[0], v[2]) < .01 ? Math.atan2(start[1], start[3]) : .5 * Math.atan2(-v[0], -v[2]);
    sn = Math.sin(yaw); cs = Math.cos(yaw);
    if (sn * start[1] + cs * start[3] < 0) { sn = -sn; cs = -cs; }
    floor = car.pos[1] + r;
    for (let i = 0; i < 3; i++) {
      end = Math.min(2.5, Math.max(.12, (v[1] + Math.sqrt(Math.max(0, v[1] * v[1] + 2 * down * (from[1] - floor)))) / down));
      if (m.ground) floor = m.ground.height(from[0] + v[0] * distance(end), from[2] + v[2] * distance(end)) + r;
    }
  }
  function draw(age: number, { car }: Moment, { at, q }: Place) {
    const t = Math.min(age, end), next = Math.max(0, age - end);
    const d = distance(t) + (spec.roll ? .38 : .14) * distance(next), bounce = Math.min(.43, next);
    at[0] = from[0] + v[0] * d; at[2] = from[2] + v[2] * d;
    at[1] = from[1] + (floor - from[1]) * t / end + down * .5 * (t * (end - t) + bounce * (.43 - bounce));
    const spin = spec.roll ? Math.hypot(v[0], v[2]) * d / r : (spec.float ? 2 : 8) * (t + bounce);
    const u = t / end, tilt = .5 * (spec.lay ?? 0) * u, s = Math.sin(.5 * spin), c = Math.cos(.5 * spin);
    const a = Math.sin(tilt), b = Math.cos(tilt);
    turn[0] = -s * b; turn[1] = s * a; turn[2] = c * a; turn[3] = c * b;
    for (let i = 0; i < 4; i++) heading[i] = (1 - u) * start[i];
    heading[1] += u * sn; heading[3] += u * cs;
    const norm = Math.hypot(...heading);
    for (let i = 0; i < 4; i++) heading[i] /= norm;
    compose(turn, heading, turn);
    for (let i = 0; i < 3; i++) { at[i] -= car.pos[i]; inv[i] = -car.quat[i]; }
    inv[3] = car.quat[3]; rotate(inv, at, at); compose(q, inv, turn);
  }
  return { release, draw };
}

/** The faster car has drawn level, close enough to see somebody peep out from behind a curtain. */
function alongside(a: VehicleState, b?: VehicleState | null) {
  if (!b || a === b) return 0;
  const dx = b.pos[0] - a.pos[0], dz = b.pos[2] - a.pos[2];
  if (dx * dx + dz * dz > 64 || Math.abs(a.pos[1] - b.pos[1]) > 2.5) return 0;
  const [x, y, z, w] = a.quat, sn = 2 * (x * z + w * y), cs = 1 - 2 * (x * x + y * y);
  const side = dx * cs - dz * sn;
  return Math.abs(side) > 1 && Math.abs(dx * sn + dz * cs) < 2.2 &&
    (a.vel[0] - b.vel[0]) * sn + (a.vel[2] - b.vel[2]) * cs > 1 ? Math.sign(side) : 0;
}
function passing({ car, race, host }: Moment) {
  if (!race) return 0;
  let side = alongside(car, host) || alongside(car, race.rival?.car);
  if (!side && race.others) for (const other of race.others) if ((side = alongside(car, other.car))) break;
  return side;
}

/** Damped hinges take the forces felt in the cabin, with stops at either end. A group may ride on a previous pin.
 * Only a fresh knock counts towards the next broken clip. The tape has the original times, including on rewind. */
export function springs(hinges: readonly Hinge[], id: Monster = 'pogo') {
  const duration = id === 'stilts' ? .61 : id === 'pogo' ? 1.02 : 1.74;
  // Clipped parts (each tooth, each milk bottle) have no spring of their own.
  const clips = new Set(['outside', 'seatOffset', 'parent', 'show', 'hit', 'lose', 'off', 'toss', 'roll', 'float', 'lay']);
  const offsets: (V | undefined)[] = [];
  const pins = hinges.map(({ name, axis, pin, spec }, index) => {
    const out: Place = { at: [...pin], q: [0, 0, 0, 1] };
    const find = (key?: string) => {
      if (!key) return -1;
      const i = hinges.findIndex(h => h.name === 'spring_' + key);
      if (i < 0 || i >= index) throw Error(name + ' needs ' + key + ' to be drawn first.');
      return i;
    };
    const fixed = Object.keys(spec).every(key => clips.has(key));
    const parent = find(spec.parent), base = offsets[parent], shift = spec.seatOffset;
    const offset = base && shift ? add(base, shift) : shift ?? base;
    offsets.push(offset);
    const cab = offset && { at: [0, 0, 0] as V, q: out.q, offset };
    return { name, pin, axis, spec, out, cab, visible: !spec.show, fixed, parent, cover: find(spec.show),
      toss: spec.toss ? flight(hinges[index]) : undefined, gone: Infinity, count: 0, lastHit: -1, hit: -1, broken: false,
      omega: (spec.hz ?? 2.6) * tau, phase: index * 2.4, angle: 0, rate: 0 };
  });
  const bend = new Bend();
  const motion: Motion = { burn: 0, heat: 0, bend: Infinity, bendSpeed: 0, knock: Infinity, knockSpeed: 0, frontLeft: 0, frontRight: 0, side: 0, pitch: 0, landings: 0, pass: 0, toots: 0, time: 0, front: 0, rear: 0, horn: 0, spin: 0, speed: 0, rpm: 0, throttle: 0, air: 0, brake: 0 };
  let when = -1, hitAt = -Infinity, cursor = 0, sample: VehicleState | undefined;
  const byName = new Map(pins.map(p => [p.name, p]));
  function reset() {
    cursor = motion.landings = motion.toots = 0; when = -1; bend.reset(); hitAt = -Infinity; motion.knockSpeed = 0;
    for (const p of pins) {
      p.angle = p.rate = p.count = 0; p.gone = Infinity; p.broken = false; p.lastHit = p.hit = -1;
      if (p.toss) {
        for (let i = 0; i < 3; i++) { p.out.at[i] = p.pin[i]; p.out.q[i] = 0; }
        p.out.q[3] = 1;
      }
      p.visible = !p.spec.show;
    }
  }
  function impact(m: Moment, at: number, speed: number) {
    if (speed > 0 && (at > hitAt || speed > motion.knockSpeed)) { hitAt = at; motion.knockSpeed = speed; }
    for (const p of pins) {
      if (speed >= (p.spec.hang ?? Infinity)) p.broken = true;
      if (p.gone < Infinity || speed < (p.spec.lose ?? Infinity) || at - p.lastHit < .16) continue;
      p.lastHit = at;
      if (++p.count < (p.spec.hit ?? 1)) continue;
      p.gone = at;
      if (p.spec.off && motion.time - at < .06) knock(m.car, p.spec.off);
      if (p.toss && motion.time - at < 4) {
        let car = m.car;
        if (m.reel) { car = sample ??= vehicleState(); m.reel.sample(at, car); }
        p.toss.release(car, m, p.out);
      }
    }
  }
  function event(m: Moment, e: SimEvent, t: number) {
    if (e.type === 'impact') impact(m, t, knockSpeed(e));
    else if (e.type === 'land' && e.speed >= 3) motion.landings++;
    else if (e.type === 'trick' && (e.what === 'jack' || e.what === 'rearup' || e.what === 'crab')) motion.toots++;
  }
  function update(m: Moment) {
    const time = motion.time = m.reel?.time ?? m.time, tape = m.reel?.events, { car } = m;
    const still = m.parked && !(m.race?.shed?.red && car.shed?.[2]);
    if (time < when || still || m.reel && (time > when + .24 || !m.dt && time !== when)) reset();
    const seek = m.reel && when < 0;
    if (seek && m.reel?.repairs) for (const repair of m.reel.repairs) {
      if (repair.time > time) break;
      cursor = repair.first;
    }
    bend.start(car, time, when >= 0 && time > when && time - when < .16);
    motion.bend = time - bend.when; motion.bendSpeed = bend.speed;
    when = time;
    if (tape) {
      while (cursor < tape.length && tape[cursor].time <= time) {
        const e = tape[cursor++];
        event(m, e.event, e.time);
      }
    } else if (!still) for (const e of m.events) event(m, e, time);
    motion.knock = time - hitAt;
    const dt = Math.min(.1, Math.max(0, m.dt)), n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
    const speed = Math.min(1.35, Math.max(-.54, car.speed / 25)), [x, y, z] = m.push;
    const q = car.quat;
    motion.pitch = Math.asin(Math.max(-1, Math.min(1, 2 * (q[0] * q[3] - q[1] * q[2]))));
    motion.pass = passing(m);
    const [a, b, c, w] = q;
    motion.side = (1 - 2 * (b * b + c * c)) * car.vel[0] + 2 * ((a * b + w * c) * car.vel[1] + (a * c - w * b) * car.vel[2]);
    motion.frontLeft = car.wheels[0].travel; motion.frontRight = car.wheels[1].travel;
    motion.front = Math.max(-1, Math.min(1, car.wheels[0].steer / TRAVEL[id].lock));
    motion.rear = Math.max(-1, Math.min(1, car.wheels[2].steer / TRAVEL[id].rear)); motion.spin = car.wheels[2].spin;
    motion.burn = id === 'stilts' ? car.shed?.[2] ?? 0 : 0;
    motion.heat = id === 'stilts' ? car.shed?.[3] ?? 0 : 0;
    motion.speed = car.speed; motion.rpm = car.rpm; motion.throttle = car.throttle; motion.brake = car.brake; motion.air = car.airTime;
    for (const p of pins) {
      const { pin, spec, omega, axis, out } = p;
      if (p.gone <= time) {
        if (p.toss && time - p.gone < 4) { p.toss.draw(time - p.gone, m, out); p.visible = true; }
        else p.visible = false;
        continue;
      }
      const parent = pins[p.parent];
      if (p.cover >= 0 && pins[p.cover].gone > time || parent && !parent.visible) { p.visible = false; continue; }
      // Keep the hinge moving while the big red sheet is on its way down.
      p.visible = !(p.name === 'spring_cape' && m.race?.shed?.red && !m.race.shed.caught && motion.burn);
      if (p.fixed) {
        if (parent) {
          for (let i = 0; i < 3; i++) out.at[i] = pin[i] - parent.pin[i];
          rotate(parent.out.q, out.at, out.at);
          for (let i = 0; i < 3; i++) out.at[i] += parent.out.at[i];
          for (let i = 0; i < 4; i++) out.q[i] = parent.out.q[i];
        }
        continue;
      }
      const f = spec.force, swing = f ? .102 * (x * f[0] + y * f[1] + z * f[2]) : 0;
      const limit = spec.limit ?? 1, low = spec.low ?? -limit;
      const t = ((car.shed?.[1] ?? 0) - (spec.delay ?? 0)) / (spec.duration ?? duration);
      motion.horn = t > 0 && t < 1 ? t : 0;
      const up = spec.exhaust ? spec.exhaust(motion) : Math.sin(motion.horn * Math.PI);
      if (spec.exhaust && (still || !up)) { p.visible = false; continue; }
      const target = (spec.throttle ?? 0) * car.throttle + (spec.wind ?? 0) * speed + swing + (spec.rear ?? 0) * motion.rear
        + (spec.horn ?? 0) * up + (spec.move?.(motion) ?? 0)
        + (spec.flutter ? spec.flutter * speed * (Math.sin(time * omega + p.phase) + .38 * Math.cos(time * omega * 1.63)) : 0);
      const goal = still && !spec.idle ? 0 : Math.max(low, Math.min(limit, p.broken ? limit * .91 + .52 * swing : target));
      // The first picture after winding the film can stay on screen for ever.
      if (seek || still) p.angle = goal;
      for (let i = 0; i < n; i++) {
        p.rate += (omega * omega * (goal - p.angle) - 2 * (spec.damping ?? .32) * omega * p.rate) * h;
        p.angle = Math.max(low, Math.min(limit, p.angle + h * p.rate));
        if (p.angle === limit || p.angle === low) {
          if (spec.stop && Math.abs(p.rate) > 1.2 && time - p.hit > .085) { p.hit = time; knock(car, spec.stop); }
          p.rate *= -.18;
        }
      }
      const half = (p.angle + (spec.spin ?? 0) * motion.spin + (spec.motor ?? 0) * time) * .5, sine = Math.sin(half);
      const { at, q } = out;
      for (let i = 0; i < 3; i++) {
        q[i] = axis[i] * sine;
        at[i] = pin[i] + (spec.hop?.[i] ?? 0) * up - (parent?.pin[i] ?? 0);
      }
      q[3] = Math.cos(half);
      if (spec.frontHub) {
        const { droop, bump } = TRAVEL[id];
        at[1] += Math.min(bump, Math.max(-droop, spec.frontHub < 0 ? motion.frontLeft : motion.frontRight)) - bump;
      }
      if (spec.drift) {
        const t = (time + p.phase) % 1.42;
        if (m.parked || t > 1 || Math.abs(speed) < .12) { p.visible = false; continue; }
        at[0] += spec.drift[0] * t + .126 * Math.sin(12 * t);
        at[1] += spec.drift[1] * t - 1.65 * t * t;
        at[2] += spec.drift[2] * t + .49 * car.speed * t * t;
      }
      if (parent) {
        rotate(parent.out.q, at, at); compose(q, parent.out.q, q);
        for (let i = 0; i < 3; i++) at[i] += parent.out.at[i];
      }
    }
  }
  function pose(name: string, seat = false) {
    const p = byName.get(name);
    if (!p) return undefined;
    if (!p.visible || seat && p.spec.outside) return null;
    // A flying panel must leave from the same place whichever way the driver was looking.
    if (!seat || !p.cab || p.gone < Infinity) return p.out;
    for (let i = 0; i < 3; i++) p.cab.at[i] = p.out.at[i] + p.cab.offset[i];
    return p.cab;
  }
  return { reset, update, pose };
}
