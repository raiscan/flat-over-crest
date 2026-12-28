/** Everything up to the grips turns about the sloping steering head. The rider's hands follow the grips. */
import { CAR_SPEC, Surface, type GroundHit, type Quat, type ShedCar, type Vec3 as V, type VehicleState } from '../../contracts.ts';
import { BONK, BREW, FLIGHT, FRAME, TOCKS, LID, PIZZAS, type Bike, type Frame } from '../../shared/bikes.ts';
import { clamp, lerp, saturate, smoothstep } from '../../shared/mathx.ts';
import { Figure, offset } from './crew.ts';
import type { Act, Moment, Place } from './index.ts';

const { sin, cos, atan2, PI } = Math;
const pose = (): Place => ({ q: [0, 0, 0, 1], at: [0, 0, 0] });
const set = (o: V, x: number, y: number, z: number) => { o[0] = x; o[1] = y; o[2] = z; };
function axis(q: Quat, x: number, y: number, z: number, a: number) {
  const s = sin(a * .5); q[0] = x * s; q[1] = y * s; q[2] = z * s; q[3] = cos(a * .5);
}
function mul(q: Quat, a: Quat, b: Quat) {
  const x = a[0], y = a[1], z = a[2], w = a[3], i = b[0], j = b[1], k = b[2], l = b[3];
  q[0] = x * l + w * i + y * k - z * j; q[1] = y * l + w * j + z * i - x * k;
  q[2] = z * l + w * k + x * j - y * i; q[3] = w * l - x * i - y * j - z * k;
}
function rotate(out: V, q: Quat, x: number, y: number, z: number) {
  const a = 2 * (q[1] * z - q[2] * y), b = 2 * (q[2] * x - q[0] * z), c = 2 * (q[0] * y - q[1] * x);
  set(out, x + q[3] * a + q[1] * c - q[2] * b, y + q[3] * b + q[2] * a - q[0] * c, z + q[3] * c + q[0] * b - q[1] * a);
}
const copy = (o: V, v: V) => set(o, v[0], v[1], v[2]);

const RELEASE = .082; // the lid is clear of the top box

/** A small rack of models in world space. The delivery event gives the landing height even in the stands.
 * The tape also carries the target in case somebody winds straight to the middle of a throw. */
class Lunch {
  private readonly pies = Array.from({ length: PIZZAS }, () => ({ to: [0, 0, 0] as V, bed: [0, 0, 0, 1] as Quat, used: false, here: pose() }));
  private readonly floor: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, wet: 0, s: 0, d: 0 };
  private release?: VehicleState;
  private cursor = 0;
  private fired = -Infinity;
  private readonly start: V = [0, 0, 0];
  private readonly inverse: Quat = [0, 0, 0, 1];
  private readonly spin = pose();
  private readonly cover = pose();
  private which = -1;
  private age = LID;
  private last = -1;

  reset() {
    for (let i = 0; i < PIZZAS; i++) this.pies[i].used = false;
    this.which = -1; this.age = LID; this.last = -1; this.cursor = 0; this.fired = -Infinity;
  }

  private target(ground: Moment['ground'], x: number, z: number, height?: number) {
    const pie = this.pies[this.which = (this.which + 1) % PIZZAS], bed = pie.bed;
    const h = ground?.sample(x, z, this.floor), y = height ?? (h?.y ?? 0) + .045;
    pie.used = true;
    // A grandstand has a flat floor above the hillside.
    if (h && Math.abs(y - h.y) < .08) {
      const k = 1 / Math.sqrt(2 + 2 * h.ny);
      bed[0] = h.nz * k; bed[1] = 0; bed[2] = -h.nx * k; bed[3] = (1 + h.ny) * k;
    } else axis(bed, 1, 0, 0, 0);
    set(pie.to, x, y - .035, z);
  }

  update(m: Moment) {
    const { car, reel, events, ground } = m, state = car.shed, time = reel?.time ?? -1;
    if (time < this.last || reel && this.last < 0 || m.parked || !state) this.reset();
    const seek = reel && time - this.last > .18;
    if (seek && !reel.events) this.reset();
    this.last = time;
    let age = state && !m.parked ? state[0] * LID : LID;
    if (state && !m.parked && reel?.events) {
      // Usually empty. After winding forwards place only the last few orders.
      const list = reel.events, first = this.cursor;
      while (this.cursor < list.length && list[this.cursor].time <= time) this.cursor++;
      let from = this.cursor, left = PIZZAS;
      while (from > first && left) {
        const e = list[--from].event;
        if (e.type === 'trick' && e.what === 'pizza') left--;
      }
      for (; from < this.cursor; from++) {
        const { time, event } = list[from];
        if (event.type !== 'trick' || event.what !== 'pizza') continue;
        const pos = event.pos;
        this.fired = time; this.target(ground, pos[0], pos[2], pos[1]);
      }
      age = Math.min(LID, time - this.fired);
    } else if (state && !m.parked) {
      let order: V | undefined;
      for (let i = 0; i < events.length; i++) {
        const e = events[i];
        if (e.type === 'trick' && e.what === 'pizza') order = e.pos;
      }
      if (order && age > .09) age = 0;
      if (order && this.age > .12) this.target(ground, order[0], order[2], order[1]);
      else if (this.which < 0 && (state[2] || state[3]) || age < .24 && this.age > .8) this.target(ground, state[2], state[3]);
    }
    if (this.which >= 0 && age < FLIGHT && (seek || age <= RELEASE || this.age <= RELEASE || this.age > age + .12)) {
      // The rack may have travelled two metres before the lid is open.
      const from = this.start;
      let launch = car;
      if (reel) {
        launch = this.release ??= structuredClone(car);
        reel.sample(clamp(time - age + RELEASE, 0, reel.duration), launch);
      }
      rotate(from, launch.quat, 0, 1.109, .685);
      for (let j = 0; j < 3; j++) from[j] += launch.pos[j] + (reel ? 0 : launch.vel[j] * (RELEASE - age));
    }
    this.age = age;
    const open = smoothstep(0, .115, age) * (1 - smoothstep(.27, .54, age));
    const flap = m.parked ? 0 : .18 * saturate(car.airTime * 7) + .12 * saturate((car.wheels[2].travel - .024) * 20);
    axis(this.cover.q, 1, 0, 0, -1.58 * open - flap - .13 * sin(31 * age) * open);
    const q = car.quat, inv = this.inverse;
    inv[0] = -q[0]; inv[1] = -q[1]; inv[2] = -q[2]; inv[3] = q[3];
    for (let i = 0; i < PIZZAS; i++) {
      const pie = this.pies[i]; if (!pie.used) continue;
      const { here, to } = pie, a = this.start, t = i === this.which ? saturate((age - RELEASE) / (FLIGHT - RELEASE)) : 1;
      const u = t * t * (3 - 2 * t), arc = t * (1 - t);
      rotate(here.at, inv, lerp(a[0], to[0], u) - car.pos[0], lerp(a[1], to[1], t) + 7.5 * arc - car.pos[1], lerp(a[2], to[2], u) - car.pos[2]);
      axis(here.q, 0, 1, 0, 22 * t); axis(this.spin.q, 1, 0, 0, 1.42 * arc + .1 * sin(t * 28) * (1 - t));
      mul(here.q, this.spin.q, here.q);
      if (t > .8) {
        const settle = smoothstep(.8, 1, t), q = this.spin.q;
        q[0] = pie.bed[0] * settle; q[1] = 0; q[2] = pie.bed[2] * settle;
        q[3] = Math.sqrt(1 - q[0] * q[0] - q[2] * q[2]);
        mul(here.q, q, here.q);
      }
      mul(here.q, inv, here.q);
    }
  }

  pose(name: string, at: V) {
    if (name === 'topbox') { copy(this.cover.at, at); return this.cover; }
    if (!name.startsWith('pizza')) return undefined;
    const pie = this.pies[name.charCodeAt(5) - 48];
    return pie.used && (pie !== this.pies[this.which] || this.age > RELEASE) ? pie.here : null;
  }
}

/** How somebody sits on it, and where the light is. Metres: height, aft. */
interface Seat {
  /** the lens in front of the bars, for the beam */ lamp: [number, number];
  /** the hip, nine centimetres above the cushion */ hip: [number, number];
  /** half span, height and aft of the soles; how far aft one goes to steady a slow bend */ foot: [number, number, number, number];
  knee: number;
  /** up on two pegs over rough ground; else feet on a board */ pegs: boolean;
}
const SEAT: Record<Bike, Seat> = {
  puddle: { lamp: [1.091, -.789], hip: [1.006, .207], foot: [.19, .38, .056, .46], knee: .27, pegs: true },
  billycan: { lamp: [1.006, -.505], hip: [.94, .262], foot: [.2, .325, .1, .42], knee: .27, pegs: true },
  conker: { lamp: [.94, -.452], hip: [.89, .255], foot: [.19, .308, .095, .40], knee: .27, pegs: true },
  mousetrap: { lamp: [.972, -.49], hip: [1.045, .235], foot: [.195, .437, .15, .5], knee: .27, pegs: true },
  margherita: { lamp: [1.079, -.641], hip: [.847, .186], foot: [.154, .232, -.17, .19], knee: .46, pegs: false },
};

/** Where the co-driver rides. Metres. */
interface Pillion {
  /** the hip: height, aft */ hip: [number, number];
  /** half span, height and aft of the soles */ foot: [number, number, number];
}
/** Behind the rider, squeezed on. The scooter carries lunch there, so on that one they crouch on the footboard in front, as a dog does. */
const PILLION: Record<Bike, Pillion> = {
  puddle: { hip: [1.02, .50], foot: [.205, .50, .43] }, billycan: { hip: [.955, .565], foot: [.205, .43, .47] }, conker: { hip: [.91, .55], foot: [.19, .405, .44] }, mousetrap: { hip: [1.06, .53], foot: [.2, .53, .46] },
  margherita: { hip: [.40, -.10], foot: [.065, .245, -.31] },
};

/** Something loose on it that has a life of its own. t: seconds since the button; lean, tip: how far the bike is from upright and level. */
type Loose = (name: string, at: V, t: number, lean: number, tip: number, car: VehicleState, time: number) => Place | undefined;
const hung = pose();
/** The lid rattles as the revs climb and jumps when it boils. The mug hangs straight down when the bike stands, and leans into bends with it, as anything on a string would. */
const camp: Loose = (name, at, t, lean, tip, car, time) => {
  if (name === 'lid') {
    const boil = smoothstep(0, .07, t) * (1 - smoothstep(.72, 1, t)), work = saturate(car.rpm / 5200 - .3) * .003;
    axis(hung.q, cos(time * 9), 0, sin(time * 9), boil * (.24 + .11 * sin(time * 47)) + work * 9 * sin(time * 61));
    set(hung.at, at[0], at[1] + boil * (.088 + .02 * sin(time * 38)) + work * Math.abs(sin(time * 53)), at[2]); return hung;
  }
  if (name !== 'mug') return undefined;
  const speed = Math.min(1, Math.abs(car.speed) / 14);
  axis(tilt.q, 0, 0, 1, clamp(-lean * (1 - speed), -.8, .8) + .13 * speed * sin(time * 7.3)); axis(hung.q, 1, 0, 0, -tip + speed * (.17 + .09 * sin(time * 5.1))); mul(hung.q, tilt.q, hung.q); copy(hung.at, at); return hung;
};
/** They swing in, knock behind the number plate, fly apart and knock again, a little less each time. Otherwise they trail behind in the wind. */
const strings: Loose = (name, at, t, lean, tip, car, time) => {
  if (!name.startsWith('conker_')) return undefined;
  const s = name === 'conker_L' ? -1 : 1, speed = Math.min(1, Math.abs(car.speed) / 14), beat = TOCKS[1] - TOCKS[0], on = smoothstep(0, TOCKS[0], t) * (1 - smoothstep(TOCKS[2], TOCKS[2] + .6, t));
  const play = .57 * (1 - 1.9 * Math.abs(sin(PI * (t - TOCKS[0]) / beat)) * Math.exp(-.5 * t));
  axis(tilt.q, 0, 0, 1, clamp(-lean * (1 - speed), -.6, .6) * (1 - on) - s * on * play + .1 * speed * (1 - on) * sin(time * 6.7 + s)); axis(hung.q, 1, 0, 0, clamp(-tip, -.7, .7) - speed * (.2 + .08 * sin(time * 5.3 + 2 * s)));
  mul(hung.q, tilt.q, hung.q); copy(hung.at, at); return hung;
};
/** The wire flies over on to the bait as the front comes up, and is pulled back again when the wheel is down. */
const trap: Loose = (name, at, _t, _lean, _tip, car) => {
  if (name !== 'bail') return undefined;
  const up = car.shed?.[2] ?? 0; axis(hung.q, 1, 0, 0, -2.86 * smoothstep(0, .34, up) + .09 * sin(Math.min(1, up / .6) * 21) * (up > .34 ? 1 - Math.min(1, up) : 0)); copy(hung.at, at); return hung;
};
const tilt = pose(), LOOSE: Partial<Record<Bike, { move: Loose; again: number }>> = { billycan: { move: camp, again: BREW }, conker: { move: strings, again: BONK }, mousetrap: { move: trap, again: 1 } };

export function act(id: ShedCar): Act {
  const bike = id as Bike, spec = CAR_SPEC[id], { rake, grip, pivot, dials, wheelie }: Frame = FRAME[bike], { lamp, hip, foot: [fx, fy, fz, fa], knee, pegs } = SEAT[bike];
  const half = spec.wheelbase * .5, r = spec.radius, back = spec.rear?.[0] ?? r, shaft = Math.tan(rake);
  const [px, py, pz] = grip, [height, aft] = pivot, length = Math.hypot(half - aft, height - back), rest = atan2(height - back, half - aft);
  const rider = new Figure('rider'), bar = pose(), slider = pose(), swing = pose(), front = pose(), rear = pose(), loose = pose(), tmp = pose(), stand = pose(), upright = pose();
  const lunch = bike === 'margherita' ? new Lunch() : null, { move: own, again } = LOOSE[bike] ?? { again: 1 };
  const mate = new Figure('mate'), shield: Place = { q: [0, 0, 0, 1], at: [0, .335, -.612] };
  let mated = false, hop = 0, sway = 0;
  /** the co-driver and the page. It is pinned to the rider's back; on the scooter to the inside of the leg shield. */
  const along = (name: string): Place | null => {
    const page = name === 'notes'; if (page && bike === 'margherita') return shield;
    const who = page ? rider.pose('crew_rider_chest') ?? null : mate.pose(name) ?? null; if (!who || !fallen) return who;
    rotate(loose.at, upright.q, who.at[0], who.at[1], who.at[2]); mul(loose.q, upright.q, who.q); return loose;
  };
  let fallen = 0;
  let machine: VehicleState, since = 9, side = 0, tip = 0, now = 0;
  const hand: V = [0, 0, 0], headlamp = { at: [0, 0, 0] as V, turn: 0 };
  let parked = false, inside = false, fall = 0, rpm = 0, speed = 0;
  axis(stand.q, 0, 0, 1, .165);

  function steered(o: V, x: number, y: number, z: number) {
    rotate(o, bar.q, x, y - r, z + half); o[1] += r; o[2] -= half;
  }

  return {
    headlamp,
    reset() { lunch?.reset(); },
    update(m) {
      const { car } = m, f = car.wheels[0], b = car.wheels[2], q = car.quat, state = car.shed;
      lunch?.update(m);
      parked = m.parked; inside = m.inside; rpm = car.rpm; speed = Math.abs(car.speed);
      const steer = parked ? .43 : f.steer, travel = parked ? 0 : f.travel;
      const lean = atan2(2 * (q[0] * q[1] + q[2] * q[3]), 1 - 2 * (q[0] * q[0] + q[2] * q[2]));
      fall = (state?.[1] ?? 0) % 1; machine = car; now = m.time; side = lean; since = (state?.[0] ?? 1) * again; tip = Math.asin(clamp(2 * (q[3] * q[0] - q[1] * q[2]), -1, 1));
      axis(bar.q, 0, cos(rake), sin(rake), steer); set(bar.at, 0, r, -half);
      steered(headlamp.at, 0, lamp[0], lamp[1]);
      headlamp.turn = steer * cos(rake);
      set(slider.at, 0, r + travel, -half + travel * shaft);
      copy(front.at, slider.at);
      axis(front.q, 1, 0, 0, -f.spin); mul(front.q, bar.q, front.q);
      const angle = Math.asin(clamp((height - back - (parked ? 0 : b.travel)) / length, -1, 1));
      axis(swing.q, 1, 0, 0, angle - rest); set(swing.at, 0, height, aft);
      set(rear.at, 0, height - length * sin(angle), aft + length * cos(angle));
      axis(rear.q, 1, 0, 0, -b.spin * r / back);
      const up = wheelie ? state?.[2] ?? 0 : 0, air = wheelie ? state?.[3] ?? 0 : 0, wave = Math.max(0, air), fly = Math.max(0, -air);
      const rough = smoothstep(.03, .105, Math.max(Math.abs(f.travel), Math.abs(b.travel)));
      // Whoever looks out of the helmet keeps to the saddle: standing up in a bend puts a shoulder before the eye.
      const standing = pegs && !inside ? Math.max(rough * (1 - up), smoothstep(.01, .17, car.airTime)) * smoothstep(2, 8, speed) : 0;
      const hang = clamp(-lean * .95, -.64, .64), fast = smoothstep(12, 39, speed);
      if (pegs) rider.pegs(0, hip[0], hip[1], standing * (1 - .86 * fly), hang, up);
      else { rider.seated(.054 * hang, hip[0], hip[1]); rider.lean = .105 + .16 * Math.abs(steer); rider.bank = -.2 * hang; }
      rider.lean += (.34 * fast + .16 * up + .097 * car.brake) * (1 - wave) - .42 * wave;
      rider.nod = -.067 + .24 * up; rider.look = lean * .44;
      const dirt = f.surface !== Surface.Tarmac && f.surface !== Surface.WetTarmac;
      const dab = dirt ? smoothstep(.25, .58, Math.abs(lean)) * (1 - smoothstep(11, 19, speed)) * (1 - standing) : 0;
      for (let s = -1; s <= 1; s += 2) {
        const foot = s * lean < 0 ? dab : 0;
        steered(hand, px * s, py, pz);
        rider.hand(s, lerp(hand[0], .75 * s, wave), lerp(hand[1], 1.99, wave), lerp(hand[2], .16, wave));
        rider.foot(s, s * (fx + .175 * foot), fy - .058 * foot, fz - fa * foot);
        rider.knee(s, s * knee, .35, -1);
      }
      if (fly) rider.hanging(fly);
      if (lunch && state && !fall) rider.kick(state[0] * 2.7);
      if (fall) rider.tumble(fall, Math.floor(state![1]) + Number(!pegs), lean < 0 ? -1 : 1);
      rider.solve(m); mated = !!m.pillion && !m.parked && !m.inside;
      if (mated) {
        const seat = PILLION[bike], front = bike === 'margherita', coat = rider.pose('crew_rider_chest')!;
        // Bumps lift them off the saddle a moment after the rider, and they always come down a little late.
        const late = m.dt ? 1 - Math.exp(-m.dt * 9) : 0, jolt = Math.max(.75 * rough * smoothstep(3, 9, speed), smoothstep(.02, .2, car.airTime));
        hop += (jolt - hop) * (jolt > hop ? 1 : late); sway += (hang - sway) * (m.dt ? late : 1);
        mate.seated(.05 * sway, seat.hip[0] + (front ? .07 : .15) * hop + .1 * standing * +!front, seat.hip[1] + .075 * up + .02 * Math.abs(sway));
        mate.lean = front ? .06 + .05 * rough : .13 + .1 * fast - .04 * up - .1 * hop; mate.bank = (front ? -.12 : -.19) * sway; mate.twist = -.05 * sway;
        // Down at the page, and up again when it jumps about.
        mate.nod = front ? .16 : .34 - .5 * hop - .1 * up; mate.look = .3 * lean + .05 * sin(1.3 * m.time);
        for (let s = -1; s <= 1; s += 2) {
          if (front) { mate.hand(s, .13 * s, .80, -.40).elbow(s, .8 * s, -.3, .1); mate.foot(s, seat.foot[0] * s, seat.foot[1], seat.foot[2]).knee(s, .2 * s, 1, -.4); continue; }
          // Round the waist, and right round when the front comes up.
          offset(hand, coat.at, coat.q, s * lerp(.165, .07, Math.max(up, .6 * hop)), .115, lerp(-.045, -.165, Math.max(up, .6 * hop)));
          mate.hand(s, hand[0], hand[1], hand[2]).elbow(s, .75 * s, -.5, .35);
          mate.foot(s, s * (seat.foot[0] + .12 * up + .06 * hop), seat.foot[1] + .1 * up + .05 * hop, seat.foot[2] + .12 * up).knee(s, .5 * s, .4, -1);
        }
        if (fly) {
          // The rider flies by the bars, and the co-driver by the rider's boots.
          mate.trailing(fly, rider);
        }
        if (fall) mate.tumble(fall, Math.floor(state![1]) + 1 + Number(!pegs), lean < 0 ? 1 : -1);
        mate.solve(m, false);
      }
      fallen = fall; axis(upright.q, 0, 0, 1, -lean * smoothstep(0, .125, fall) * (1 - smoothstep(.86, 1, fall)));
    },
    pose(name, turn, at) {
      if (name === 'notes' || name.startsWith('crew_mate_')) return mated ? along(name) : null;
      if (!parked || name.startsWith('pizza')) { const pizza = lunch?.pose(name, at); if (pizza !== undefined) return pizza; }
      const free = !parked && own?.(name, at, since, side, tip, machine, now); if (free) return free;
      // From the seat only what is on the bars: the upper arms begin beside the eye, and in a bend one of them would fill a quarter of the view.
      if (inside && (name === 'crew_rider_chest' || name === 'crew_rider_arm_L' || name === 'crew_rider_arm_R')) return null;
      const who = rider.pose(name);
      if (who !== undefined) {
        if (!who || !fall) return who;
        rotate(loose.at, upright.q, who.at[0], who.at[1], who.at[2]); mul(loose.q, upright.q, who.q);
        return loose;
      }
      let part: Place;
      if (name === 'wheel_FL' || name === 'wheel_FR') part = front;
      else if (name === 'wheel_RL' || name === 'wheel_RR') part = rear;
      else if (name === 'bars') part = bar;
      else if (name === 'slider') { part = slider; part.q = bar.q; }
      else if (name === 'swingarm') part = swing;
      else if (name === 'needle_rpm' || name === 'needle_speed') {
        const fraction = name === 'needle_rpm' ? rpm / dials[0] : speed * 3.6 / dials[1];
        axis(tmp.q, 0, sin(.77), cos(.77), 2.27 - 4.54 * saturate(fraction));
        mul(tmp.q, bar.q, tmp.q); steered(tmp.at, at[0], at[1], at[2]); part = tmp;
      } else {
        if (!parked) return name === 'stand' ? null : undefined;
        rotate(loose.at, stand.q, at[0], at[1], at[2]); mul(loose.q, stand.q, turn); return loose;
      }
      if (!parked) return part;
      rotate(loose.at, stand.q, part.at[0], part.at[1], part.at[2]); mul(loose.q, stand.q, part.q);
      return loose;
    },
  };
}
