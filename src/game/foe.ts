/**
 * Somebody to race for whoever plays alone: a second car on the same road, driven by the computer. It starts beside the player, looks for a gap, makes room,
 * gets stuck and is helped like everybody else, and it can be bumped. It is as quick as the player: in front it takes its time, behind it tries harder,
 * and whoever has just lost gets an easier race the next time, whoever keeps winning a harder one.
 */
import type { CarId, Controls, Ground, HelpLevel, RivalFrame, SimEvent, StageData, Vehicle, VehicleState } from '../contracts.ts';
import type { Foe } from '../shared/foes.ts';
import { fitted, suits } from '../shared/fit.ts';
import { factsOf } from '../shared/places.ts';
import { lapTime, mayEnter } from '../shared/rwc.ts';
import { clamp, lerp, saturate, smoothstep } from '../shared/mathx.ts';
import { createBot, createVehicle } from '../sim/index.ts';
import { TEAM, tuningFor, type Tuning } from '../sim/tuning.ts';
import { Passes } from '../net/rival.ts';
import { copyCar, interpolateCar, recharging, RunTape, vehicleState } from './pose.ts';
import { Crossing } from './crossing.ts';
import { fork, Laps } from './laps.ts';
import { Rescue } from './rescue.ts';

/** metres from the middle of the road at the start: room for the widest cars, and still on the narrowest road */
export const LANE = 1.55;
/** Both cars are at home here, so what one does to the other is known at once (see `meet` in src/sim/collisions.ts) */
export const NEWS = -tuningFor('vesper').crash.carNews - 1 / 480;
/** metres between the middles of two cars that drive side by side; from the edge of the road to the middle of one; from nose to nose when one touches the other's bumper */
const WIDE = 2.25, EDGE = 1.15, LONG = 4.7;
/** what the engines from the shop make of the time for a lap */
const ENGINE = [1, 0.985, 0.973, 0.96] as const;
const idle: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false }, stop: Controls = { ...idle, brake: 0.3 }, ready: Controls = { ...idle, throttle: 0.55 };

/** nothing is known about somebody's speed yet but the help they have asked for */
const FIRST: Record<HelpLevel, number> = { full: 0.62, extra: 0.70, strong: 0.74, medium: 0.74, light: 0.74, off: 0.85, custom: 0.74 };
/** the share of a very quick driver's speed at which a rival is good company for somebody with this best time, which they do not drive every day */
export const paceFor = (gold: number, best: number | null | undefined, help: HelpLevel): number => (best && gold > 0 ? clamp(0.98 * gold / best, 0.45, 1) : FIRST[help]);
/** Its pace when it waits for nobody and is to be home after `time` seconds: measured with all seven drivers, in all five classes of the grown-up career */
export const steadyPace = (gold: number, time: number): number => clamp((0.942 * gold / time) ** 1.1, 0.4, 1);
/** How kind it is, from -3 to 5: more after every race lost in a row, less after every second one won in a row (`lost` is negative then), and a little from the start to somebody with a lot of help */
export const mercyFor = (help: HelpLevel, lost: number): number => clamp((lost < 0 ? Math.ceil(lost / 2) : lost) + Number(help !== 'off' && help !== 'light' && help !== 'medium'), -3, 5);

/** Where somebody stands on the grid of a circuit, in which lap they mean to take the longer way, and how many metres in front of the player they feel at home: not all of them may want the same piece of road */
export interface Seat { s: number; d: number; joker: number; bias: number; /** how much slower they get when they are far in front, 0..1, and the most they do to catch up */ wait: number; spurt: number; /** how much better than anybody else's their tyres hold, for company to somebody very quick */ grip: number; /** a car that is not the one of the normal game */ own?: Tuning }
/** nobody is near */
const NOBODY = { ...vehicleState(), s: 1e6, speed: 99 };

export class FoeDriver {
  /** as the picture and the sound see it */
  readonly frame: RivalFrame;
  /** seconds at the line; null: still on the road */
  time: number | null = null;
  /** since when it has been a ghost, seconds: on a circuit from the line on, as long as the player still races. They stop close behind it, nose to tail, and whoever comes last could not even get across */ private faded = Infinity;
  /** its run, for the film afterwards */
  readonly tape = new RunTape();
  private clock = 0; private ticks = 0; private started = false;
  private readonly vehicle: Vehicle;
  private readonly bot: ReturnType<typeof createBot>; /** and the one that knows the longer way */ private readonly long: ReturnType<typeof createBot> | null = null;
  /** what the race so far has added to its pace: see Field */ nerve = 0;
  /** its laps and its joker */ readonly laps: Laps; private readonly fork: ReturnType<typeof fork>;
  /** where the longer way crosses the road: who has the right of way there, and who stands in it */ private readonly over: Crossing | null; private readonly shade: VehicleState = vehicleState(); /** somebody who is laps behind or in front, as if they were in the same lap */ private readonly lapped: VehicleState = vehicleState(); private readonly all: VehicleState[] = [];
  /** whom it is dealing with just now */ private about: VehicleState | null = null;
  private readonly before = vehicleState();
  private readonly rescue = new Rescue();
  private readonly mine = new Passes();
  private readonly theirs = new Passes();
  private readonly happened: [SimEvent[], SimEvent[]] = [[], []];
  /** where across the road it wants to drive just now, and how fast that moves */ private at = LANE; private slide = 0;
  /** on which side of the player it goes past, for as long as the two are close */ private side = 0;
  private readonly look: { near: number; preview: number };
  /** its share of a very quick driver's speed when the two are level, and the most it does to catch up */ private readonly pace: number; private readonly spurt: number;
  /** how long it has been stuck behind somebody */ private blocked = 0;
  /** nose to tail behind a parked car on a narrow road: seconds left of going backwards with the nose to the free side (above 3), and of creeping past */ private around = 0;
  /** until when it sounds the horn, and before when not again */ private horn = 0; private hush = 6;
  /** metres of head start on a lap: it is out in front and is hunted down */ readonly ahead: number;
  private moved = true; private cut = false; private sample = -1; private told = 0;

  /** `mercy`: see mercyFor; with any at all it does not snatch the race away at the very end. `real`: it has a real car, like the player. `best`: the player's best time here, for a lap. `steady`: for money it neither waits nor catches up, and has no head start */
  constructor(readonly who: Foe, private readonly stage: StageData, private readonly ground: Ground, pace: number, private readonly mercy: number, real = false, best = 0, private readonly seat: Seat | null = null, private readonly steady = false) {
    const { spec, medals } = stage, lap = factsOf(spec.place)?.lap; let fit = TEAM, grip = 1;
    if (lap && mayEnter(who.car)) { // whoever is hunted for a quarter of an hour has to be able to run away: it comes with the set-up for this road, and with as strong an engine as it takes to keep ahead of this player
      const mine = best || 0.98 * medals.gold / pace, plain = lapTime(who.car, real, medals.gold), n = ENGINE.findIndex(k => plain * k < mine - 8), engine = (n < 0 ? 3 : n) as 0 | 1 | 2 | 3, { springs, gears } = suits(spec);
      fit = { tyres: 'team', springs, gears, engine }; pace = steady ? Math.min(1, 0.98 * (plain * ENGINE[engine] / mine) ** 1.3) : Math.min(1, (plain * ENGINE[engine] / mine) ** 1.8 + 0.02); // on the straights it is the engine that decides: a tenth less pace makes the lap only a twentieth longer
      grip = clamp((plain * ENGINE[3] / (mine - 4)) ** 2, 1, 1.08); // and when no engine is enough, tyres that hold a little better than anybody can see
    }
    this.pace = Math.min(1, pace * (1 - 0.05 * mercy)); this.spurt = clamp(1 - 0.07 * mercy, Math.min(1, this.pace * 1.06), 1);
    if (seat) { this.spurt = Math.max(this.pace, seat.spurt); grip = seat.grip; }
    const own = seat?.own ?? tuningFor(who.car, fit, real), tuning = seat ? { ...own, surfaces: own.surfaces.map(([hold, ...rest]) => [hold! * grip, ...rest]) } : lap ? { ...own, driver: own.guard ?? own.driver, surfaces: own.surfaces.map(([hold, ...rest]) => [hold! * grip, ...rest]) } : own, vehicle = this.vehicle = createVehicle(stage, ground, who.car, tuning); this.tape.prepare(Math.min(stage.medals.bronze + 30, 720));
    vehicle.setAutoGears(true); this.bot = createBot(stage, lap || seat ? 1 : 0.92, who.car, tuning); this.look = tuning.driver; this.laps = new Laps(stage); this.fork = seat && fork(stage); this.over = seat && stage.crossing ? new Crossing(stage) : null; if (this.fork) this.long = createBot({ ...stage, road: stage.joker! }, 1, who.car, tuning);
    this.mine.clear(stage.road.length); this.theirs.clear(stage.road.length);
    this.ahead = steady ? 0 : lap?.ahead ?? who.ahead ?? 0; vehicle.place(seat?.s ?? this.ahead, this.at = seat?.d ?? this.fit(this.ahead, LANE)); vehicle.setHeld(true); copyCar(this.before, vehicle.state);
    this.frame = { car: vehicleState(), id: who.car, livery: who.livery, metal: who.metal, tyres: fitted('team', stage.spec), ringed: false, lights: { head: false, brake: false, reverse: false }, horn: false, hornKind: who.horn, events: this.happened[1], jumped: true };
  }

  get car(): VehicleState { return this.vehicle.state; } /** kg */ get mass(): number { return this.vehicle.mass; }
  get stageLength(): number { return this.stage.road.length; }
  /** nobody can run into it any more */ get ghost(): boolean { return this.faded < Infinity; }
  /** the road it is on: on the longer way that one */
  private get road() { return this.vehicle.state.joker && this.stage.joker || this.stage.road; }

  /** the place nearest to `d` that is still on the road */
  private fit(s: number, d: number, verge = 0): number {
    const { road } = this, i = clamp(Math.round(s - road.s0), 0, road.count - 1);
    return clamp(d, Math.min(0, EDGE - verge - road.halfL[i]!), Math.max(0, road.halfR[i]! - EDGE + verge));
  }

  go(): void { this.vehicle.setHeld(false); this.started = true; }

  /** where everybody is before anybody moves; `rest`: the others who are driven by the computer */
  see(me: VehicleState, their: CarId, rest: readonly FoeDriver[] = [], mass?: number): void { const { vehicle, ghost } = this; vehicle.meet(ghost ? null : me, their, NEWS, 0, mass); for (let i = 0; i < rest.length; i++) { const o = rest[i]!; if (o !== this) vehicle.meet(ghost || o.ghost ? null : o.car, o.who.car, NEWS, i + 1, o.mass); } }

  /** one step of the game; `me`: the player's car; `mass`: what it weighs, if not what its kind does */
  step(dt: number, me: VehicleState, their: CarId, rest?: readonly FoeDriver[], mass?: number): void {
    const { vehicle } = this, car = vehicle.state, { road } = this, was = car.s, clock = this.started ? this.clock = ++this.ticks * dt : null, from = this.happened[0].length;
    copyCar(this.before, car); if (!rest) this.see(me, their, undefined, mass);
    const controls = clock === null ? ready : this.time !== null ? car.speed > 0.8 ? stop : idle : clock < 0.25 + 0.7 * (1 - this.pace) ? idle : this.drive(dt, clock, me, rest);
    vehicle.step(dt, controls, this.happened[0]);
    if (clock === null) return;
    for (let i = from; i < this.happened[0].length; i++) this.tape.events.push({ time: clock, event: this.happened[0][i]! });
    if ((this.ticks % 2 === 0 || this.cut) && (this.time === null || car.speed > 0.5)) { this.tape.push(car, clock, this.cut); this.cut = false; } // a parked car needs no film
    this.mine.pass(me.s, clock); this.theirs.pass(car.s, clock);
    if (this.time !== null) { if (car.speed < 0.5) vehicle.setHeld(true); return; }
    this.laps.step(car); if (car.s >= road.length) { const { lap, length } = this.stage.road; this.time = clock - dt + dt * saturate((road.length - was) / Math.max(1e-6, car.s - was)) + this.laps.penalty; if (lap && me.s < length) this.faded = clock; return; }
    if (this.rescue.step(car, controls, road, this.ground, dt) !== 'no') this.put(car.s, me);
  }

  /** back on the road, not into somebody else */
  private put(s: number, me: VehicleState): void {
    const close = Math.abs(me.s - s) < LONG + 2; this.at = this.fit(s, close ? (me.d > 0 ? -WIDE : WIDE) * 0.8 : 0);
    this.vehicle.place(Math.max(0, close && Math.abs(me.d - this.at) < 1.9 ? s - LONG - 3 : s), this.at); this.rescue.clear(); this.side = this.blocked = this.slide = this.around = 0; this.moved = this.cut = true; copyCar(this.before, this.vehicle.state);
  }

  /** metres that are left over between them and the edge when it drives past on this side */
  private room(s: number, me: VehicleState, side: number, verge: number): number { return Math.abs(this.fit(s, me.d + side * WIDE, verge) - me.d) - WIDE; }

  /** whoever matters most: right beside it, or the next one in front. On the longer way only those who are there too */
  private nearest(me: VehicleState, rest: readonly FoeDriver[]): VehicleState {
    const { state: car } = this.vehicle, { lap } = this.stage.road; let best: VehicleState = NOBODY, least = 1e9, laps = 0;
    for (let i = -1; i < rest.length; i++) { let o = i < 0 ? me : rest[i]!.car; if (o === car || i >= 0 && rest[i]!.time !== null) continue; if (!!o.joker !== !!car.joker) { const there = this.over?.inTheWay(car, o, this.shade); if (!there) continue; o = there; } const n = lap ? lap * Math.round((car.s - o.s) / lap) : 0, ahead = o.s + n - car.s, far = ahead < -LONG - 1 ? 1e3 - ahead : Math.abs(ahead); if (far < least) { least = far; best = o; laps = n; } }
    if (!laps) return best; copyCar(this.lapped, best); this.lapped.s += laps; return this.lapped;
  }

  private drive(dt: number, clock: number, player: VehicleState, rest?: readonly FoeDriver[]): Controls {
    const me = rest ? this.nearest(player, rest) : player; if (me !== this.about) { this.about = me; this.side = 0; }
    const car = this.vehicle.state, { road } = this, { cheek } = this.who, gap = car.s - me.s, v = Math.max(0, car.speed), closing = v - Math.max(0, me.speed), d = car.d;
    // in front it takes its time, far in front it nearly waits; behind it tries harder, far behind as hard as it can
    const pace = Math.min(1, this.pace + this.nerve), spurt = Math.min(1, this.spurt + this.nerve), last = this.mercy > 0 && road.length - player.s < 450;
    // with a head start it means to stay ten seconds in front, and a little less with every kilometre
    const lead = car.s - player.s - (this.seat?.bias ?? 0) - (this.ahead && 10 * Math.max(this.ahead / 10, v) * saturate(1 - player.s / (0.75 * road.length)));
    const loose = this.seat ? 0.45 : 1; // on a short lap they stay together
    let haste = this.steady ? pace : lead > 0 ? pace * (1 - (this.seat?.wait ?? 0.6) * smoothstep(5, 160 * loose, lead)) * (last ? 0.9 : 1) : last ? pace : lerp(Math.min(1, pace * 1.06, this.seat ? spurt : 1), spurt, smoothstep(12 * loose, 170 * loose, -lead));

    // whoever is in the way is passed on the side with more room, and it does not change its mind close behind them or in the middle of a bend; who is quicker is let through
    const bend = Math.abs(road.k[clamp(Math.round(car.s + v * 0.5 - road.s0), 0, road.count - 1)]!), calm = bend * v * v < 2.5, near = Math.abs(d - me.d) < 1.9, behind = gap < -LONG * 0.8;
    const verge = this.blocked < 1.5 ? 0 : me.speed < 5 ? 1.3 : 0.5, left = this.room(car.s, me, -1, verge), right = this.room(car.s, me, 1, verge);
    let want = 0, held = false;
    if (gap >= LONG + 1.5 || gap < -(LONG + 9 + Math.max(0, closing) * 1.7)) { this.side = 0; if (gap > 0 && gap < 20 - 11 * cheek && closing < -0.4) want = me.d > 0 ? -9 : 9; }
    else {
      const best = right > left ? 1 : -1, here = Math.sign(d - me.d) || 1, room = (side: number) => (side > 0 ? right : left);
      if (!behind) this.side ||= here;
      else if (!this.side ? closing > 0.4 || gap > -(LONG + 1) : gap < -(LONG + 1.5) && calm && room(this.side) < -0.35 && room(best) > -0.35) this.side = !near && room(here) > -0.35 ? here : best;
      if (this.side) want = me.d + this.side * WIDE;
      held = near && (behind ? gap > -(LONG + 1.2 + Math.max(0, closing) * 0.9) : gap < 1 && room(this.side) < -0.35);
      if (held && behind && room(this.side || best) < -0.35) want = d; // no way past: it stays where it is and waits
    }
    const { fork } = this, lap = road.lap ?? 1, q = car.s % lap, long = !!fork && this.long && (this.laps.lap === this.seat!.joker && q > fork.from - 60 && q < fork.to + 8 || car.joker);
    // where the road divides one has to keep to one's own line, or one ends up between the two, or on the wrong one
    if (fork && q > fork.from - 25 && q < fork.from + 70) want = long ? 0 : fork.side * Math.min(-1, want * fork.side);
    want = this.fit(car.s, want, verge);
    // across the road as a driver would do it: gently in and out, and the more slowly the harder the tyres work in the bend
    const most = Math.min(2.4, 0.4 + v * 0.11) * (1 - 0.6 * smoothstep(2, 6, bend * v * v)), aim = clamp((want - this.at) * 1.6, -most, most);
    this.slide += clamp(aim - this.slide, -4 * dt, 4 * dt); this.at += this.slide * dt;

    // once it has made up its mind to use the verge it does not think again at every step
    this.blocked = held && v < 9 ? (this.blocked < 1.5 ? this.blocked : Math.max(this.blocked, 5)) + dt : Math.max(0, this.blocked - 2 * dt);
    if (this.blocked > 2.6 - 1.6 * cheek && clock > this.hush) { this.horn = clock + 0.35 + 0.5 * cheek; this.hush = clock + 7 - 3 * cheek; }
    this.frame.horn = clock < this.horn;

    // to the driver its own line is the middle of the road,
    // seen where that will be by the time it gets there. Out at the edge it takes more care, for the ground beyond has little hold
    const over = Math.max(0, (d - this.fit(car.s, d)) * Math.sign(d)); haste = Math.min(haste, 1 - 0.06 * Math.abs(this.at)) * (1 - 0.35 * smoothstep(0.15, 1.3, over));
    car.d = (d - this.at) * (1 + smoothstep(0.1, 0.9, over)) - this.slide * (this.look.near + v * this.look.preview) / Math.max(4, v); const c = (long ? this.long! : this.bot).control(car, dt, haste); car.d = d;
    if (this.over && rest && car.joker) { const { all } = this; all.length = 0; all.push(player); for (let i = 0; i < rest.length; i++) if (rest[i] !== this) all.push(rest[i]!.car); this.over.ease(dt, c, car, all); }
    if (held && this.blocked > 6.5 && this.side && me.speed < 1 && v < 1 && !this.around) this.around = 4.8;
    if (this.around) {
      this.around = Math.max(0, this.around - dt); if (this.around > 3) { c.steer = -this.side; c.throttle = 0; c.brake = 0.7; } else if (v > 3) { c.throttle = 0; c.brake = 0.2; }
    } else if (held && closing > -0.3) { c.throttle = Math.min(c.throttle, 0.15); c.brake = Math.max(c.brake, saturate(0.15 + closing * 0.16)); }
    return c;
  }

  /** once per picture, `t` of the way from the step before to the last one */
  show(t: number, head: boolean): RivalFrame {
    const f = this.frame, car = this.vehicle.state, [now, old] = this.happened; interpolateCar(f.car, this.before, car, t);
    this.happened[0] = old; this.happened[1] = now; old.length = 0; f.events = now; f.jumped = this.moved; this.moved = false; f.ghost = this.ghost;
    f.lights.head = head; f.lights.brake = car.brake > 0.08 || recharging(car); f.lights.reverse = car.gear < 0;
    return f;
  }

  /** A step of the flying debris must not move the playhead for lights and sounds. */
  sampleCar(time: number, out: VehicleState): CarId | null {
    if (!this.tape.count || time >= this.faded || time > this.tape.duration) return null;
    this.tape.sample(time, out); return this.who.car;
  }

  /** once per picture of the film */
  film(time: number, head: boolean): RivalFrame | null {
    const f = this.frame, { tape } = this; if (!tape.count) return null;
    const at = tape.sample(Math.min(time, tape.duration), f.car), { events } = tape, happened = this.happened[1]; f.jumped = this.sample < 0 || at < this.sample || at > this.sample + 60 /* a second: somebody has skipped forward */; happened.length = 0; f.events = happened;
    for (let i = this.sample + 1; i <= at && !f.jumped; i++) f.jumped = tape.cutAt(i);
    if (f.jumped) this.told = events.findIndex(e => e.time > time); else for (; this.told >= 0 && this.told < events.length && events[this.told]!.time <= time; this.told++) happened.push(events[this.told]!.event);
    this.sample = at; f.ghost = time >= this.faded; f.horn = false; f.lights.head = head; f.lights.brake = f.car.brake > 0.08 || recharging(f.car); f.lights.reverse = f.car.gear < 0;
    return f;
  }

  /** seconds the player is behind (positive) or ahead; NaN while nobody knows */
  gap(s: number, clock = this.clock): number { const behind = clock - this.theirs.at(s); return behind === behind ? behind : this.mine.at(this.vehicle.state.s) - clock; }

  /** the player is home after so many seconds: by how many they have won; negative: lost. Whoever is still on the road gets a guess */
  lead(time: number): number { const car = this.vehicle.state; return this.time !== null ? this.time - time : Math.max(0.1, (this.stage.road.length - car.s) / Math.max(12, car.speed)); }
}
