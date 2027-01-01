/** Everything up to the grips turns about the sloping steering head. The rider's hands follow the grips. */
import { CAR_SPEC, Surface, type CarId, type GroundHit, type Quat, type Vec3 as V, type VehicleState } from '../../contracts.ts';
import { FLIGHT, FRAME, LID, PAN, RECLINE, RINSE, SPIN, SPIT, STEAM, WHISTLE, CRANK, PIZZAS, type Bike, type Frame } from '../../shared/bikes.ts';
import { clamp, lerp, saturate, smoothstep } from '../../shared/mathx.ts';
import { Bicycle } from './secondwind.ts';
import { ARCH, Figure, KNOT, offset } from './crew.ts';
import { Dismount } from './descent.ts';
import type { Act, Moment, Place } from './index.ts';
import type { Tow } from '../tow.ts';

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

export { KNOT };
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
      else if (!m.hill && (this.which < 0 && (state[2] || state[3]) || age < .24 && this.age > .8)) this.target(ground, state[2], state[3]);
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
  /** how far out the elbows go, when that isn't the usual: below nothing is inside the knees */ elbow?: number;
  /** the seat tips back with car.shed[2], about this place: height, aft */ hinge?: [number, number];
  /** radians further forward than somebody who sits up, or back */ tuck?: number;
  /** up on two pegs over rough ground; else feet on a board */ pegs: boolean;
  /** in a bend on loose ground the inside boot comes off its peg and skims over the ground: how far out from the middle of the bike, and how far aft, once it leans well over; less before. The model needs boots of their own for it (`iron` in art/range) */ skim?: [number, number];
}
const SEAT: Record<Bike, Seat> = {
  puddle: { lamp: [1.091, -.789], hip: [1.006, .207], foot: [.19, .38, .056, .46], knee: .27, pegs: true },
  billycan: { lamp: [1.006, -.505], hip: [.94, .262], foot: [.2, .325, .1, .42], knee: .27, pegs: true },
  conker: { lamp: [.94, -.452], hip: [.89, .255], foot: [.19, .308, .095, .40], knee: .27, pegs: true },
  mousetrap: { lamp: [.972, -.47], hip: [1.045, .235], foot: [.195, .437, .15, .5], knee: .27, pegs: true },
  lighthouse: { lamp: [1.195, -.774], hip: [1.05, .335], foot: [.168, .432, .17, .5], knee: .27, pegs: true },
  elbows: { lamp: [1.04, -.487], hip: [.945, .285], foot: [.158, .318, .125, .42], knee: .27, pegs: true },
  carryon: { lamp: [.895, -.87], hip: [.965, .405], foot: [.193, .418, .268, .32], knee: .3, tuck: .6, pegs: false },
  organetto: { lamp: [.941, -.575], hip: [.895, .27], foot: [.18, .335, .14, .3], knee: .42, tuck: .2, pegs: false },
  teaspoon: { lamp: [.425, -.99], hip: [.728, .485], foot: [.172, .34, .5, .2], knee: .43, elbow: -.1, tuck: 1.12, pegs: false },
  toaster: { lamp: [.784, -.94], hip: [.905, .345], foot: [.18, .462, .33, .25], knee: .5, tuck: .92, pegs: false },
  settee: { lamp: [.885, -.98], hip: [.84, .33], foot: [.235, .318, .12, .2], knee: .4, pegs: false },
  tembo: { lamp: [1.028, -.74], hip: [.96, .33], foot: [.18, .418, .17, .48], knee: .29, pegs: true },
  tabby: { lamp: [.895, -.79], hip: [.925, .305], foot: [.19, .408, .245, .3], knee: .36, tuck: .16, pegs: false },
  carousel: { lamp: [.748, -.55], hip: [.89, .30], foot: [.16, .342, .19, .5], knee: .27, tuck: .2, pegs: true, skim: [.63, -.16] },
  longweekend: { lamp: [1.205, -.3], hip: [.7, .68], foot: [.235, .372, -.095, .3], knee: .5, hinge: [.52, .62], tuck: -.42, pegs: false },
  fullenglish: { lamp: [.971, -.67], hip: [.835, .35], foot: [.285, .262, -.232, .3], knee: .5, pegs: false },
  boilwash: { lamp: [.768, -.93], hip: [.925, .355], foot: [.18, .462, .33, .25], knee: .5, tuck: .92, pegs: false },
  secondwind: { lamp: [.93, -.958], hip: [1.035, .198], foot: [.155, .32, .09, 0], knee: .145, pegs: false },
  kettle: { lamp: [.97, -.665], hip: [.985, .345], foot: [.232, .196, -.135, .3], knee: .5, tuck: .06, pegs: false },
  margherita: { lamp: [1.079, -.641], hip: [.847, .186], foot: [.154, .232, -.17, .19], knee: .46, pegs: false },
};

/** The boot of a flat tracker. It goes out as the bike tips in and comes back as it comes up, and its sole lies on the ground however that lies: what the sole wants to know is asked of the ground itself, so a ghost and a replay show the same. */
class Skim {
  /** 0 on the peg, 1 on the ground: left, right. Where it is on its way, and that drawn with a soft start and end */ private readonly way = [0, 0]; readonly out = [0, 0];
  /** the rider has made up their mind to put it down */ private readonly down = [false, false]; private was = 0;
  /** where the middle of the sole is then, in the frame of the bike, and which way the sole lies */ private readonly spots = [pose(), pose()];
  private readonly hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, wet: 0, s: 0, d: 0 };
  private readonly at: V = [0, 0, 0]; private readonly up: V = [0, 1, 0]; private readonly inverse: Quat = [0, 0, 0, 1];
  readonly marks: Tow['marks'] = { quat: [0, 0, 0, 1], vel: [0, 0, 0], way: 0, knock: 0, wheels: [0, 1].map(() => ({ contact: false, surface: 0 as const, wet: 0, px: 0, py: 0, pz: 0, slipLong: 0, slipLat: 0, load: 420 })) };

  constructor(private readonly wide: number, private readonly aft: number) {}

  /** early: how far it leans, and will in a moment, to the left. can: whether there is a foot to spare */
  update(m: Moment, lean: number, early: number, can: boolean) {
    const { car, dt } = m, q = car.quat, inv = this.inverse, marks = this.marks, speed = Math.abs(car.speed), jumped = !dt && Math.abs(lean - this.was) > .1 /* somebody winds the tape */; let most = 0; this.was = lean;
    inv[0] = -q[0]; inv[1] = -q[1]; inv[2] = -q[2]; inv[3] = q[3];
    marks.quat = q; marks.vel = car.vel; marks.way += speed * dt;
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, spot = this.spots[i], w = marks.wheels[i], h = this.hit;
      let there = can && -s * early > (this.down[i] ? .17 : .27); // once out it stays out a little longer: no dithering on the way straight on
      if (there || this.way[i]) {
        // Straight up and down in the frame of the bike, to where the ground is. It leans, so that is well above the foot of the wheels.
        const far = smoothstep(.2, .6, -s * lean), x = s * this.wide * lerp(.72, 1, far), z = lerp(.02, this.aft, far), up = this.up; rotate(up, inv, 0, 1, 0);
        const y = -(up[0] * x + up[2] * z) / Math.max(.3, up[1]); rotate(this.at, q, x, y, z);
        const px = car.pos[0] + this.at[0], pz = car.pos[2] + this.at[2];
        if (m.ground) m.ground.sample(px, pz, h); else { h.y = car.pos[1]; h.nx = h.nz = 0; h.ny = 1; h.surface = car.wheels[0].surface; }
        if (h.surface === Surface.Tarmac || h.surface === Surface.WetTarmac || h.surface === Surface.Water || h.surface === Surface.DeepWater) there = false;
        rotate(up, inv, h.nx, h.ny, h.nz); const k = 1 / Math.sqrt(Math.max(.2, 2 + 2 * up[1])), turn = spot.q;
        turn[0] = up[2] * k; turn[1] = 0; turn[2] = -up[0] * k; turn[3] = (1 + up[1]) * k; // the short way from upright to square on the ground
        w.surface = h.surface; w.wet = h.wet; w.px = px; w.py = h.y; w.pz = pz; let high = h.y + SOLE - car.pos[1] - this.at[1]; const rise = h.nz / h.ny, side = h.nx / h.ny, straight = h.ny / Math.max(.3, up[1]);
        rotate(this.at, turn, 0, 0, -TOE); rotate(this.at, q, this.at[0], this.at[1], this.at[2]); // a stone or the edge of a rut under the toe lifts the whole boot
        if (m.ground) high += Math.max(0, m.ground.sample(px + this.at[0], pz + this.at[2], h).y - w.py + side * this.at[0] + rise * this.at[2]);
        set(spot.at, x, y + high * straight, z);
      }
      this.down[i] = there; this.way[i] = m.parked ? 0 : jumped ? +there : clamp(this.way[i] + (there ? dt / .24 : -dt / .3), 0, 1);
      most = Math.max(most, this.out[i] = smoothstep(0, 1, this.way[i])); w.contact = this.out[i] > .97;
    }
    return most;
  }

  /** before solving: the foot on its way from the peg to the ground, the knee bent and ahead */
  reach(who: Figure, i: number) {
    const t = this.out[i], s = i ? 1 : -1, w = who.footTarget(s), a = this.spots[i].at; if (!t) return;
    who.foot(s, lerp(w[0], a[0], t), lerp(w[1], a[1], t), lerp(w[2], a[2], t)).knee(s, s * lerp(.27, .62, t), lerp(.35, .55, t), -1);
  }

  /** after solving: the ankle gives until the sole lies flat */
  settle(who: Figure, i: number) {
    const t = this.out[i], boot = who.boots[i], g = this.spots[i].q, q = boot.q; if (!t) return;
    axis(this.inverse, 1, 0, 0, -ARCH); mul(this.inverse, q, this.inverse); rotate(this.at, this.inverse, 0, 1, 0); rotate(this.up, g, 0, 1, 0); // which way the shin goes up, and which way the ground
    const c = this.at[0] * this.up[0] + this.at[1] * this.up[1] + this.at[2] * this.up[2], near = q[0] * g[0] + q[1] * g[1] + q[2] * g[2] + q[3] * g[3] < 0 ? -t : t; let n = 0;
    for (let j = 0; j < 3; j++) boot.at[j] += .1 * t * (this.at[j] - c * this.up[j]);
    for (let j = 0; j < 4; j++) { q[j] = q[j] * (1 - t) + g[j] * near; n += q[j] * q[j]; }
    n = 1 / Math.sqrt(n); for (let j = 0; j < 4; j++) q[j] *= n;
  }
}
/** how high the middle of the boot is above the ground when its iron skims, and how far ahead of it the toe is */ const SOLE = .009, TOE = .19;

/** Where the co-driver rides. Metres. */
interface Pillion {
  /** the hip: height, aft */ hip: [number, number];
  /** half span, height and aft of the soles */ foot: [number, number, number];
  /** radians further forward than usual */ lean?: number;
  /** half span, height and aft of what the hands rest on, when that isn't the rider */ arms?: [number, number, number];
  /** the page is not on the rider's back but here: height, aft, and how far it leans back */ page?: [number, number, number];
}
/** Behind the rider, squeezed on. The scooter carries lunch there, so on that one they crouch on the footboard in front, as a dog does. */
const PILLION: Record<Bike, Pillion> = {
  puddle: { hip: [1.02, .50], foot: [.205, .50, .43] }, billycan: { hip: [.955, .565], foot: [.205, .43, .47] }, conker: { hip: [.91, .55], foot: [.19, .405, .44] }, mousetrap: { hip: [1.06, .53], foot: [.2, .53, .46] },
  lighthouse: { hip: [1.075, .645], foot: [.17, .57, .5] },
  elbows: { hip: [.97, .60], foot: [.16, .47, .44] },
  carryon: { hip: [1.0, .83], foot: [.17, .53, .5] },
  organetto: { hip: [.945, .60], foot: [.16, .455, .44] },
  teaspoon: { hip: [.83, .875], foot: [.142, .398, .716], lean: .62 },
  longweekend: { hip: [1.2, 1.53], foot: [.17, .42, 1.27], lean: .34, arms: [.2, 1.45, 1.36], page: [1.06, 1.16, .6] },
  fullenglish: { hip: [.9, .82], foot: [.245, .488, .555] },
  boilwash: { hip: [1.17, .70], foot: [.205, .6, .47], lean: .5 },
  secondwind: { hip: [.927, -.556], foot: [.106, .866, -.718], page: [1.348, -1.02, .48] },
  kettle: { hip: [1.0, .92], foot: [.13, .42, .70] },
  toaster: { hip: [1.12, .69], foot: [.196, .6, .485], lean: .6 },
  settee: { hip: [.975, .85], foot: [.262, .373, .545], arms: [.262, 1.128, .69], lean: -.06 },
  tembo: { hip: [1.045, .70], foot: [.19, .55, .495] },
  tabby: { hip: [1.06, .66], foot: [.19, .572, .515], lean: .1 },
  carousel: { hip: [1.035, .66], foot: [.232, .52, .44], lean: .2 },
  margherita: { hip: [.40, -.10], foot: [.065, .245, -.31] },
};

/** Something loose on it that has a life of its own. t: seconds since the button; lean, tip: how far the bike is from upright and level; crank: turns with the engine, slowly enough to be seen. */
type Loose = (name: string, at: V, t: number, lean: number, tip: number, car: VehicleState, time: number, crank: number) => Place | undefined;
const hung = pose();
/** Sausages in a hot pan. They tremble with the engine and jump when it spits. */
const pan: Loose = (name, at, t, _lean, _tip, car, time) => {
  if (!name.startsWith('sausage_')) return undefined; const i = name.charCodeAt(8) - 48, hot = smoothstep(0, .08, t) * (1 - smoothstep(SPIT - .5, SPIT, t));
  axis(hung.q, i === 2 ? 1 : 0, 0, i === 2 ? 0 : 1, hot * .05 * sin(time * (31 + 7 * i))); set(hung.at, at[0] + hot * .008 * Math.abs(sin(time * (23 + 5 * i))), at[1] + hot * .024 * Math.abs(sin(time * (17 + 4 * i))) + .0014 * sin(car.rpm * .021 * (1 + i * .07) + i), at[2]); return hung;
};
/** The rotor tumbles behind its window, the programme moves on a notch, and the sock flaps as long as the bike goes. */
const laundry: Loose = (name, at, t, _lean, _tip, car, time, crank) => {
  if (name.startsWith('rotor_')) { axis(hung.q, 1, 0, 0, -crank - 34 * Math.min(t, SPIN) ** 2 * Number(t < SPIN)); copy(hung.at, at); return hung; }
  if (name === 'dial') { axis(hung.q, 0, 0, 1, -2 * PI * smoothstep(0, SPIN, t)); copy(hung.at, at); return hung; }
  if (!name.startsWith('sock_')) return undefined; const s = name === 'sock_L' ? -1 : 1, wind = Math.min(1, Math.abs(car.speed) / 24);
  axis(tilt.q, 1, 0, 0, wind * (.5 + .16 * sin(time * 17 + s))); axis(hung.q, 0, 1, 0, s * wind * (.1 + .14 * sin(time * 13.3 + 2 * s))); mul(hung.q, tilt.q, hung.q); copy(hung.at, at); return hung;
};
/** The rods go in and out with the back wheel. The lid rattles harder the more steam there is, and lifts when it whistles. */
const boiler: Loose = (name, at, t, _lean, _tip, car, time) => {
  if (name === 'lid') {
    const on = smoothstep(.1, .5, t) * (1 - smoothstep(WHISTLE - .3, WHISTLE, t)), work = .0016 * saturate(.25 + car.throttle);
    axis(hung.q, cos(time * 9), 0, sin(time * 9), on * (.12 + .07 * sin(time * 41)) + work * 7 * sin(time * 53)); set(hung.at, at[0], at[1] + on * (.045 + .014 * sin(time * 37)) + work * Math.abs(sin(time * 47)), at[2]); return hung;
  }
  if (!name.startsWith('cross_') && !name.startsWith('rod_')) return undefined;
  const { r, rod, phase, from, to, rest } = CRANK, long = Math.hypot(to[0] - from[0], to[1] - from[1]), uy = (to[0] - from[0]) / long, uz = (to[1] - from[1]) / long;
  const a = phase + (name.endsWith('L') ? PI / 2 : 0) - car.wheels[2].spin, y = to[0] + r * sin(a) - from[0], z = to[1] - r * cos(a) - from[1], along = y * uy + z * uz, across = y * uz - z * uy, slid = along - Math.sqrt(rod * rod - across * across) - rest;
  set(hung.at, at[0], at[1] + uy * slid, at[2] + uz * slid); if (name.startsWith('cross_')) axis(hung.q, 1, 0, 0, 0); else axis(hung.q, 1, 0, 0, -atan2(y - uy * (rest + slid), z - uz * (rest + slid))); return hung;
};
const tilt = pose(), LOOSE: Partial<Record<Bike, { move: Loose; again: number }>> = { fullenglish: { move: pan, again: PAN }, boilwash: { move: laundry, again: RINSE }, kettle: { move: boiler, again: STEAM } };

export function act(id: CarId): Act {
  const bike = id as Bike, spec = CAR_SPEC[id], { rake, grip, pivot, dials, wheelie, still }: Frame = FRAME[bike], { lamp, hip, foot: [fx, fy, fz, fa], knee, elbow, pegs, tuck = 0, hinge, skim } = SEAT[bike];
  const half = spec.wheelbase * .5, r = spec.radius, back = spec.rear?.[0] ?? r, shaft = Math.tan(rake);
  const [px, py, pz] = grip, [height, aft] = pivot, length = Math.hypot(half - aft, height - back), rest = atan2(height - back, half - aft);
  const bicycle = bike === 'secondwind' ? new Bicycle() : null;
  const rider = new Figure('rider', !!skim || !!bicycle), boot = skim ? new Skim(skim[0], skim[1]) : null, bar = pose(), slider = pose(), swing = pose(), front = pose(), rear = pose(), loose = pose(), tmp = pose(), stand = pose(), upright = pose();
  const lunch = bike === 'margherita' ? new Lunch() : null, { move: own, again } = LOOSE[bike] ?? { again: 1 };
  const mate = new Figure('mate'), shield: Place = { q: [0, 0, 0, 1], at: [0, .335, -.612] };
  let mated = false, hop = 0, sway = 0;
  /** the co-driver and the page. It is pinned to the rider's back; on the scooter to the inside of the leg shield. */
  const along = (name: string): Place | null => {
    const page = name === 'notes'; if (page && (bike === 'margherita' || pinned)) return shield;
    const who = page ? rider.pose('crew_rider_chest') ?? null : mate.pose(name) ?? null; if (!who || !fallen) return who;
    rotate(loose.at, upright.q, who.at[0], who.at[1], who.at[2]); mul(loose.q, upright.q, who.q); return loose;
  };
  const pinned = PILLION[bike].page, chair = pose(), spot: V = [0, 0, 0]; let laid = 0, fallen = 0, machine: VehicleState, since = 9, side = 0, tip = 0, now = 0, crank = 0;
  /** where a place on the seat has gone, now that it is tipped back */
  const tipped = (o: V, x: number, y: number, z: number) => { if (!hinge || !laid) return set(o, x, y, z); const s = sin(laid), k = cos(laid), u = y - hinge[0], w = z - hinge[1]; set(o, x, hinge[0] + u * k - w * s, hinge[1] + w * k + u * s); };
  const hand: V = [0, 0, 0], headlamp = { at: [0, 0, 0] as V, turn: 0 };
  let parked = false, inside = false, fall = 0, rpm = 0, speed = 0, away = false;
  let landing: Dismount | undefined;
  axis(stand.q, 0, 0, 1, .165);

  function steered(o: V, x: number, y: number, z: number) {
    rotate(o, bar.q, x, y - r, z + half); o[1] += r; o[2] -= half;
  }

  return {
    headlamp, marks: boot?.marks,
    reset() { lunch?.reset(); },
    update(m) {
      const { car } = m, f = car.wheels[0], b = car.wheels[2], q = car.quat, state = car.shed;
      lunch?.update(m);
      parked = m.parked; inside = m.inside; rpm = car.rpm; speed = Math.abs(car.speed);
      const steer = parked ? bike === 'teaspoon' ? .12 /* the tyre stays inside the fairing */ : .43 : f.steer, travel = parked ? 0 : f.travel;
      const lean = atan2(2 * (q[0] * q[1] + q[2] * q[3]), 1 - 2 * (q[0] * q[0] + q[2] * q[2]));
      const sinceMark = m.hill ? state?.[1] ?? 0 : 0, won = smoothstep(0, .53, -sinceMark);
      away = !!m.ground && sinceMark > 0;
      fall = m.hill ? 0 : (state?.[1] ?? 0) % 1; machine = car; now = m.time; crank = (crank + m.dt * car.rpm * .0021) % (2 * PI); side = lean; since = (state?.[0] ?? 1) * again; tip = Math.asin(clamp(2 * (q[3] * q[0] - q[1] * q[2]), -1, 1));
      axis(bar.q, 0, cos(rake), sin(rake), steer); set(bar.at, 0, r, -half);
      if (still) set(headlamp.at, 0, lamp[0], lamp[1]); else steered(headlamp.at, 0, lamp[0], lamp[1]);
      headlamp.turn = still ? 0 : steer * cos(rake);
      set(slider.at, 0, r + travel, -half + travel * shaft);
      copy(front.at, slider.at);
      axis(front.q, 1, 0, 0, -f.spin); mul(front.q, bar.q, front.q);
      const angle = Math.asin(clamp((height - back - (parked ? 0 : b.travel)) / length, -1, 1));
      axis(swing.q, 1, 0, 0, angle - rest); set(swing.at, 0, height, aft);
      set(rear.at, 0, height - length * sin(angle), aft + length * cos(angle));
      axis(rear.q, 1, 0, 0, -b.spin * r / back);
      const up = wheelie && !m.hill ? state?.[2] ?? 0 : 0, air = wheelie && !m.hill ? state?.[3] ?? 0 : 0, wave = Math.max(won, air), fly = Math.max(0, -air);
      const rough = smoothstep(.03, .105, Math.max(Math.abs(f.travel), Math.abs(b.travel)));
      // Whoever tips a bike in goes ahead of it with their body, and comes up again before it does: so much the more, the quicker it rolls.
      const rolls = parked || fall ? 0 : 2 * (q[0] * q[2] + q[3] * q[1]) * car.angVel[0] + (1 - 2 * (q[0] * q[0] + q[1] * q[1])) * car.angVel[2];
      const hang = clamp(-(lean + .17 * rolls) * .95, -.64, .64), fast = smoothstep(12, 39, speed);
      const iron = boot ? boot.update(m, lean, lean + .2 * rolls, !parked && !fall && speed > 4 && car.airTime < .08) : 0;
      // Whoever looks out of the helmet keeps to the saddle: standing up in a bend puts a shoulder before the eye. So does whoever has a boot on the ground.
      // With somebody behind, stay on the pegs until both hands come down, even on landing.
      const standing = pegs && !inside ? Math.max(rough * (1 - up), smoothstep(.01, .17, car.airTime), m.pillion ? wave : 0) * smoothstep(2, 8, speed) * (1 - iron) : 0;
      if (hinge) laid = parked || m.hill ? 0 : RECLINE * (state?.[2] ?? 0);
      if (pegs) rider.pegs(0, hip[0], hip[1], standing * (1 - .86 * fly), hang * (1 - 1.4 * iron) /* the bike goes down, the body stays up */, up);
      else { tipped(spot, .054 * hang, hip[0], hip[1]); rider.seated(spot[0], spot[1], spot[2]); rider.lean = .105 + .16 * Math.abs(steer); rider.bank = -.2 * hang; }
      bicycle?.ride(m, rider, tip);
      rider.lean += ((bicycle ? .07 : .34) * fast + .16 * up + .097 * car.brake) * (1 - wave) - .42 * wave;
      if (laid) rider.lean -= laid;
      if (tuck) rider.lean += tuck * (1 - standing) * (1 - wave);
      rider.nod = -.067 + .24 * up - (tuck ? .62 * tuck * (1 - standing) : 0); rider.look = lean * .44;
      if (m.hill && !inside) {
        const forward = smoothstep(.15, 1.1, tip) * (1 - won);
        rider.lean += .44 * forward; rider.nod -= .17 * forward;
        rider.look += won * .69 * sin(3.9 * sinceMark);
      }
      const dirt = f.surface !== Surface.Tarmac && f.surface !== Surface.WetTarmac;
      const out = m.hill === 'cheese' && q[0] * q[0] + q[1] * q[1] > .5 && !away && !won ? smoothstep(7, 18, speed) : 0;
      const dab = dirt && !boot ? smoothstep(.25, .58, Math.abs(lean)) * (1 - smoothstep(11, 19, speed)) * (1 - standing) : 0;
      for (let s = -1; s <= 1; s += 2) {
        const foot = s * lean < 0 ? dab : 0;
        steered(hand, px * s, py, pz);
        rider.hand(s, lerp(hand[0], .75 * s, wave), lerp(hand[1], 1.99, wave), lerp(hand[2], .16, wave));
        if (!bicycle) rider.foot(s, s * (fx + .175 * foot + .29 * out), fy - .058 * foot + .08 * out, fz - fa * foot - .36 * out).knee(s, s * knee, .35, -1);
        if (elbow !== undefined) rider.elbow(s, s * elbow, -1, .42);
        if (iron) { boot!.reach(rider, +(s > 0)); if (s * lean > 0) rider.elbow(s, s * .9, lerp(-.62, .3, iron), lerp(.47, .2, iron)); }
      }
      if (fly) rider.hanging(fly);
      if (lunch && state && !fall) rider.kick(state[0] * 2.7);
      if (fall) rider.tumble(fall, Math.floor(state![1]) + Number(!pegs), lean < 0 ? -1 : 1, bike === 'toaster' ? state![2] : 0);
      rider.solve(m); if (iron) for (let i = 0; i < 2; i++) boot!.settle(rider, i);
      if (bicycle && !fall) for (let i = 0; i < 2; i++) axis(rider.boots[i].q, 1, 0, 0, 0);
      if (away) (landing ??= new Dismount(!!skim, !!bicycle)).update(m, sinceMark);
      mated = !!m.pillion && !m.parked && !m.inside;
      if (mated) {
        const seat = PILLION[bike], front = bike === 'margherita' || bike === 'secondwind', coat = rider.pose('crew_rider_chest')!;
        // Bumps lift them off the saddle a moment after the rider, and they always come down a little late.
        const late = m.dt ? 1 - Math.exp(-m.dt * 9) : 0, jolt = Math.max(.75 * rough * smoothstep(3, 9, speed), smoothstep(.02, .2, car.airTime));
        hop += (jolt - hop) * (jolt > hop ? 1 : late); sway += (hang * (1 - iron) - sway) * (m.dt ? late : 1);
        mate.seated(.05 * sway, seat.hip[0] + (front ? .07 : .15) * hop + .1 * standing * +!front, seat.hip[1] + .075 * up + .02 * wave + .02 * Math.abs(sway) + (hinge ? .5 * laid : 0));
        mate.lean = front ? .06 + .05 * rough : .13 + .1 * fast - .04 * up - .1 * hop; mate.bank = (front ? -.12 : -.19) * sway; mate.twist = -.05 * sway;
        // Give the rider room to throw both hands up over a crest.
        mate.lean -= .19 * wave;
        // Down at the page, and up again when it jumps about.
        mate.nod = bicycle ? .39 : front ? .16 : .34 - .5 * hop - .1 * up; mate.look = .3 * lean + .05 * sin(1.3 * m.time);
        // With arms fully stretched in the wave, hold the sides of the belt or the sleeves go through the coat.
        const tight = Math.max(up, .6 * hop) * (1 - wave);
        for (let s = -1; s <= 1; s += 2) {
          if (bicycle) {
            mate.hand(s, .104 * s, 1.328, -1.014).elbow(s, .6 * s, -.9, .18);
            mate.foot(s, s * seat.foot[0], seat.foot[1], seat.foot[2]).knee(s, .23 * s, 1, -.26);
            continue;
          }
          if (front) { mate.hand(s, .13 * s, .80, -.40).elbow(s, .8 * s, -.3, .1); mate.foot(s, seat.foot[0] * s, seat.foot[1], seat.foot[2]).knee(s, .2 * s, 1, -.4); continue; }
          // Round the waist, and right round when the front comes up.
          offset(hand, coat.at, coat.q, s * lerp(.165, .07, tight), .115, lerp(-.045, -.165, tight));
          if (seat.arms && !hop) tipped(hand, s * seat.arms[0], seat.arms[1], seat.arms[2]); else if (seat.arms) for (let i = 0; i < 3; i++) hand[i] = lerp(i ? seat.arms[i] : s * seat.arms[0], hand[i], Math.min(1, hop * 1.4));
          mate.hand(s, hand[0], hand[1], hand[2]).elbow(s, (seat.arms ? .3 : .75) * s, -.5, seat.arms ? 1 : .35);
          mate.foot(s, s * (seat.foot[0] + .12 * up + .06 * hop), seat.foot[1] + .1 * up + .05 * hop, seat.foot[2] + .12 * up).knee(s, .5 * s, .4, -1);
        }
        if (seat.lean) { mate.lean += seat.lean; mate.nod -= .6 * seat.lean; }
        if (fly) {
          // The rider flies by the bars, and the co-driver by the rider's boots.
          mate.trailing(fly, rider);
        }
        if (pinned) { axis(shield.q, 1, 0, 0, pinned[2] + laid); tipped(shield.at, 0, pinned[0], pinned[1]); rotate(spot, shield.q, 0, .315, .163); for (let i = 0; i < 3; i++) shield.at[i] -= spot[i]; }
        if (fall) mate.tumble(fall, Math.floor(state![1]) + 1 + Number(!pegs), lean < 0 ? 1 : -1, bike === 'toaster' ? .8 * state![2] : 0);
        mate.solve(m, false);
      }
      fallen = fall; axis(upright.q, 0, 0, 1, -lean * smoothstep(0, .125, fall) * (1 - smoothstep(.86, 1, fall)));
    },
    pose(name, turn, at) {
      if (name === 'crew_rider_scarf' || name === 'crew_mate_scarf') {
        if (parked || inside || name === 'crew_mate_scarf' && !mated) return null;
        const back = name === 'crew_mate_scarf', chest = back ? mate.pose('crew_mate_chest')! : rider.pose('crew_rider_chest')!;
        const coat = away && !back ? landing!.pose('crew_rider_chest', chest) : chest;
        const wind = saturate(speed / 19), t = now * 17 + (back ? 2 : 0);
        offset(tmp.at, coat.at, coat.q, KNOT[0], KNOT[1], KNOT[2]);
        // On the way off and on again the reader passes the rider's shoulder. The ends spill out sideways.
        const free = fall ? smoothstep(0, .046, fall) * (1 - smoothstep(.94, 1, fall)) : 0;
        axis(tmp.q, 1, 0, 0, lerp(.92 - wind * (1.05 + .14 * sin(t) + .08 * sin(1.41 * t)), -.8, free));
        if (free) {
          const pass = 1 - smoothstep(.092, .15, fall) + smoothstep(.82, .91, fall);
          axis(loose.q, 0, 1, 0, .73 * free * pass); mul(tmp.q, loose.q, tmp.q);
        }
        mul(tmp.q, coat.q, tmp.q);
        if (!fall) return tmp;
        rotate(loose.at, upright.q, tmp.at[0], tmp.at[1], tmp.at[2]); mul(loose.q, upright.q, tmp.q); return loose;
      }
      if (name === 'notes' || name.startsWith('crew_mate_')) return mated ? along(name) : null;
      if (!parked || name.startsWith('pizza')) { const pizza = lunch?.pose(name, at); if (pizza !== undefined) return pizza; }
      if (name === 'chair' && laid) { axis(chair.q, 1, 0, 0, laid); tipped(chair.at, at[0], at[1], at[2]); return chair; }
      const free = !parked && own?.(name, at, since, side, tip, machine, now, crank); if (free) return free;
      // From the seat only what is on the bars: the upper arms begin beside the eye, and in a bend one of them would fill a quarter of the view.
      if (inside && (name === 'crew_rider_chest' || name === 'crew_rider_arm_L' || name === 'crew_rider_arm_R')) return null;
      const who = rider.pose(name);
      if (who !== undefined) {
        if (away && who) return landing!.pose(name, who);
        if (!who || !fall) return who;
        rotate(loose.at, upright.q, who.at[0], who.at[1], who.at[2]); mul(loose.q, upright.q, who.q);
        return loose;
      }
      let part: Place;
      const piece = bicycle?.part(name);
      if (piece === null) return null;
      if (piece) part = piece;
      else if (name === 'wheel_FL' || name === 'wheel_FR') part = front;
      else if (name === 'wheel_RL' || name === 'wheel_RR') part = rear;
      else if (name === 'bars') part = bar;
      else if (name === 'slider') { part = slider; part.q = bar.q; }
      else if (name === 'swingarm') part = swing;
      else if (name === 'needle_rpm' || name === 'needle_speed') {
        const fraction = name === 'needle_rpm' ? rpm / dials[0] : speed * 3.6 / dials[1];
        axis(tmp.q, 0, sin(.77), cos(.77), 2.27 - 4.54 * saturate(fraction));
        if (still) copy(tmp.at, at); else { mul(tmp.q, bar.q, tmp.q); steered(tmp.at, at[0], at[1], at[2]); } part = tmp;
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
