/** Everything up to the grips turns about the sloping steering head. The rider's hands follow the grips. */
import { CAR_SPEC, Surface, type Quat, type ShedCar, type Vec3 as V, type VehicleState } from '../../contracts.ts';
import { FLIGHT, FRAME, LID, PIZZAS } from '../../shared/bikes.ts';
import { clamp, lerp, saturate, smoothstep } from '../../shared/mathx.ts';
import { Figure } from './crew.ts';
import type { Act, Moment, Place } from './index.ts';

const { sin, cos, atan2 } = Math;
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

/** A small rack of models in world space. The delivery event gives the landing height even in the stands.
 * The tape also carries the target in case somebody winds straight to the middle of a throw. */
class Lunch {
  private readonly pies = Array.from({ length: PIZZAS }, () => ({ to: [0, 0, 0] as V, used: false, here: pose() }));
  private release?: VehicleState;
  private readonly start: V = [0, 0, 0];
  private readonly inverse: Quat = [0, 0, 0, 1];
  private readonly spin = pose();
  private readonly cover = pose();
  private which = -1;
  private age = LID;
  private last = -1;

  reset() {
    for (let i = 0; i < PIZZAS; i++) this.pies[i].used = false;
    this.which = -1; this.age = LID;
  }

  update(m: Moment) {
    const { car, reel, events, ground } = m, state = car.shed, time = reel?.time ?? -1;
    const seek = time < this.last || time - this.last > .18;
    this.last = time;
    if (seek || m.parked || !state) this.reset();
    let age = state && !m.parked ? state[0] * LID : LID;
    let delivered: V | undefined;
    for (let i = 0; i < events.length; i++) {
      const e = events[i];
      if (e.type === 'trick' && e.what === 'pizza') delivered = e.pos;
    }
    // The readiness lamp drops from full to empty between two pictures. Do not run the lid backwards on that one frame.
    if (delivered && age > .09) age = 0;
    const present = state && (state[2] || state[3]);
    if (state && !m.parked && (delivered && this.age > .12 || this.which < 0 && present || age < FLIGHT && age + .12 < this.age)) {
      const x = state[2], z = state[3], pie = this.pies[this.which = (this.which + 1) % PIZZAS];
      if (delivered) copy(pie.to, delivered);
      else set(pie.to, x, (ground?.height(x, z) ?? 0) + .045, z);
      pie.used = true;
      const from = this.start;
      let launch = car;
      if (reel && age < FLIGHT) {
        launch = this.release ??= structuredClone(car);
        reel.sample(Math.max(0, time - age), launch);
      }
      rotate(from, launch.quat, 0, 1.109, .685);
      for (let j = 0; j < 3; j++) from[j] += launch.pos[j] - (reel ? 0 : launch.vel[j] * age);
    }
    this.age = age;
    const open = smoothstep(0, .115, age) * (1 - smoothstep(.27, .54, age));
    const flap = m.parked ? 0 : .18 * saturate(car.airTime * 7) + .12 * saturate((car.wheels[2].travel - .024) * 20);
    axis(this.cover.q, 1, 0, 0, -1.58 * open - flap - .13 * sin(31 * age) * open);
    const q = car.quat, inv = this.inverse;
    inv[0] = -q[0]; inv[1] = -q[1]; inv[2] = -q[2]; inv[3] = q[3];
    for (let i = 0; i < PIZZAS; i++) {
      const pie = this.pies[i]; if (!pie.used) continue;
      const { here, to } = pie, a = this.start, t = i === this.which ? saturate((age - .082) / (FLIGHT - .082)) : 1;
      const u = t * t * (2 - t), arc = t * (1 - t);
      rotate(here.at, inv, lerp(a[0], to[0], u) - car.pos[0], lerp(a[1], to[1], t) + 7.5 * arc - car.pos[1], lerp(a[2], to[2], u) - car.pos[2]);
      axis(here.q, 0, 1, 0, 22 * t); axis(this.spin.q, 1, 0, 0, 1.42 * arc + .1 * sin(t * 28) * (1 - t));
      mul(here.q, this.spin.q, here.q); mul(here.q, inv, here.q);
    }
  }

  pose(name: string, at: V) {
    if (name === 'topbox') { copy(this.cover.at, at); return this.cover; }
    if (!name.startsWith('pizza')) return undefined;
    const pie = this.pies[name.charCodeAt(5) - 48];
    return pie.used && (pie !== this.pies[this.which] || this.age > .082) ? pie.here : null;
  }
}

export function act(id: ShedCar): Act {
  const raid = id === 'puddle', spec = CAR_SPEC[id], { rake, grip, pivot } = raid ? FRAME.puddle : FRAME.margherita;
  const half = spec.wheelbase * .5, r = spec.radius, back = spec.rear?.[0] ?? r, shaft = Math.tan(rake);
  const [px, py, pz] = grip, [height, aft] = pivot, length = Math.hypot(half - aft, height - back), rest = atan2(height - back, half - aft);
  const rider = new Figure('rider'), bar = pose(), slider = pose(), swing = pose(), front = pose(), rear = pose(), loose = pose(), tmp = pose(), stand = pose(), upright = pose();
  const lunch = raid ? null : new Lunch();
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
      fall = (state?.[1] ?? 0) % 1;
      axis(bar.q, 0, cos(rake), sin(rake), steer); set(bar.at, 0, r, -half);
      steered(headlamp.at, 0, raid ? 1.091 : 1.079, raid ? -.789 : -.641);
      headlamp.turn = steer * cos(rake);
      set(slider.at, 0, r + travel, -half + travel * shaft);
      copy(front.at, slider.at);
      axis(front.q, 1, 0, 0, -f.spin); mul(front.q, bar.q, front.q);
      const angle = Math.asin(clamp((height - back - (parked ? 0 : b.travel)) / length, -1, 1));
      axis(swing.q, 1, 0, 0, angle - rest); set(swing.at, 0, height, aft);
      set(rear.at, 0, height - length * sin(angle), aft + length * cos(angle));
      axis(rear.q, 1, 0, 0, -b.spin * r / back);
      const up = raid ? state?.[2] ?? 0 : 0, air = raid ? state?.[3] ?? 0 : 0, wave = Math.max(0, air), fly = Math.max(0, -air);
      const rough = smoothstep(.03, .105, Math.max(Math.abs(f.travel), Math.abs(b.travel)));
      const standing = raid ? Math.max(rough * (1 - up), smoothstep(.01, .17, car.airTime)) * smoothstep(2, 8, speed) : 0;
      const hang = clamp(-lean * .95, -.64, .64), fast = smoothstep(12, 39, speed);
      if (raid) rider.pegs(0, 1.006, .207, standing * (1 - .86 * fly), hang, up);
      else { rider.seated(.054 * hang, .847, .186); rider.lean = .105; rider.bank = -.2 * hang; }
      rider.lean += (.34 * fast + .16 * up + .097 * car.brake) * (1 - wave) - .42 * wave;
      rider.nod = -.067 + .24 * up; rider.look = lean * .44;
      const dirt = f.surface !== Surface.Tarmac && f.surface !== Surface.WetTarmac;
      const dab = dirt ? smoothstep(.25, .58, Math.abs(lean)) * (1 - smoothstep(11, 19, speed)) * (1 - standing) : 0;
      for (let s = -1; s <= 1; s += 2) {
        const foot = s * lean < 0 ? dab : 0;
        steered(hand, px * s, py, pz);
        rider.hand(s, lerp(hand[0], .75 * s, wave), lerp(hand[1], 1.99, wave), lerp(hand[2], .16, wave));
        rider.foot(s, s * ((raid ? .19 : .154) + .175 * foot), (raid ? .38 : .232) - .058 * foot, (raid ? .056 : -.17) - (raid ? .46 : .19) * foot);
        rider.knee(s, s * (raid ? .27 : .46), .35, -1);
      }
      if (fly) rider.hanging(fly);
      if (!raid && state && !fall) rider.kick(state[0] * 2.7);
      if (fall) rider.tumble(fall, Math.floor(state![1]) + Number(!raid), lean < 0 ? -1 : 1);
      rider.solve(m);
      axis(upright.q, 0, 0, 1, -lean * smoothstep(0, .125, fall) * (1 - smoothstep(.86, 1, fall)));
    },
    pose(name, turn, at) {
      if (!parked || name.startsWith('pizza')) { const pizza = lunch?.pose(name, at); if (pizza !== undefined) return pizza; }
      if (inside && name === 'crew_rider_chest') return null;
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
        const fraction = name === 'needle_rpm' ? rpm / (raid ? 12000 : 10000) : speed * 3.6 / (raid ? 200 : 120);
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
