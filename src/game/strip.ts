/**
 * A drag race: two lanes, each with lights and a clock of its own. One has to be quick off the line and change gear on the light.
 * No pages and no pictures in here, because tools/drag.ts times every machine with the same code.
 */
import { Surface, isDragster, type Aids, type CarId, type Controls, type Ground, type RivalFrame, type SimEvent, type StageData, type StageSpec, type StripView, type Vehicle, type VehicleState } from '../contracts.ts';
import { HASTE, type Change, type Slip } from '../shared/drag.ts';
import { stripFit } from '../shared/fit.ts';
import type { Foe } from '../shared/foes.ts';
import { clamp, saturate } from '../shared/mathx.ts';
import { LEVELS } from '../shared/help.ts';
import { APART, MID, STRIPS, distanceOf } from '../shared/strip.ts';
import { createVehicle } from '../sim/index.ts';
import type { PrivateCar } from '../shared/privateer/cars.ts';
import { bodyOf, TEAM, tuningFor, type Tuning } from '../sim/tuning.ts';
import { rig } from '../sim/workshop.ts';
import { NEWS } from './foe.ts';
import { copyCar, interpolateCar, recharging, RunTape, vehicleState } from './pose.ts';

/** seconds from lamp to lamp, and until the first small one comes on */
export const BEAT = .5, STAGED = .5;
/** With the foot down all along a car leaves by itself, so long after green. Whoever holds the brake as well can beat that. */
export const LAG = .27;
/** The light for the gears turns green so long before the best moment. So close to it, a change takes half the time. If nobody presses, the gearbox does it so long after. */
const EARLY = .15, PERFECT = .2, LATE = .7;
/** Twenty metres is where a start shows. */
export const FIRST = 20;
/** So many seconds behind the line the computer pulls its parachute. The player may do it at once, and whoever forgets gets it all the same. */
export const CORD = 1.1, FORGOTTEN = 2.4;

export interface Rules { /** who lets go of the brake too soon has lost */ strict: boolean; /** every gear by hand */ byHand: boolean; /** the stick only says how quickly to move over, and the machine stays in its lane */ hold?: boolean }
/** Whoever lets the car catch its own slides, or steer along the road, need not hold it in its lane here either. */
export const holdOf = (a: Aids): boolean => a.lane > 0 || a.counter > 1;
const EASY: Rules = { strict: false, byHand: false };

/** The longer the race, the longer the final drive. What a gear change takes depends on the driver, so every car here has a tuning of its own. */
export function stripTuning(t: Tuning, spec: StageSpec): Tuning {
  const k = [1.1, 1.2, 1.3][STRIPS.findIndex(s => s.id === spec.id)] ?? 1;
  return { ...t, drive: { ...t.drive, speeds: t.drive.speeds.map(v => v * k) } };
}
/** The help that slows down for bends would hold a car at a hundred miles an hour. There are no bends here. */
export const stripAids = (a: Aids): Aids => ({ ...a, bends: 0 });

export class Lane {
  readonly car: VehicleState;
  /** on the race's clock: its green light */ green = Infinity;
  away = false;
  /** seconds from green until it left, below zero if that was too soon */ off = 0;
  soon = false; /** over the line in the middle */ wide = false;
  /** seconds from green to the first twenty metres, halfway and the end; 0: not there yet */ start = 0; half = 0; time = 0;
  /** m/s over the line */ speed = 0;
  /** for the gears: 0 dark, 1 to 3 amber, 4 green: now! */ light = 0;
  /** how the last change went, and when */ word: Change | null = null; wordAt = -9;
  perfect = 0; changes = 0;
  /** how much faster than ours its time runs */ haste = 1;
  readonly length: number;
  /** where its middle stands when its nose is at the line */ readonly from: number;
  private readonly c: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false };
  private readonly slow: number; private readonly top: number; /** its two pedals are those of a push bike */ readonly feet: boolean; /** too fast for brakes: it has a parachute */ readonly chute: boolean;
  private braked = false; private keen = false; private hand = false;
  private gear = 1; private was = 0; private rate = 0; private late = 0;

  constructor(readonly vehicle: Vehicle, private readonly tuning: Tuning, stage: Pick<StageData, 'spec'>, id: CarId, readonly d = 0, /** the player may change their mind while the race stands still */ public rules = EASY) {
    this.car = vehicle.state; this.length = distanceOf(stage.spec); this.from = -bodyOf(id).end;
    const { drive } = tuning; this.feet = id === 'secondwind'; this.chute = isDragster(id); this.slow = drive.shiftTime; this.top = tuning.electric ? 1 : drive.speeds.length - 1;
    vehicle.setAutoGears(false); vehicle.place(this.from, d); vehicle.setHeld(true);
  }

  /** metres from the line */
  get at(): number { return this.car.s - this.from; }
  get slip(): Slip { const { off, start, half, time, speed, perfect, changes } = this; return { off, start, half, time, speed, perfect, changes }; }
  /** there is more than one gear */
  get geared(): boolean { return this.top > 1; }
  /** 1 at the best moment to change up */
  get revs(): number { const { drive: d } = this.tuning, { car } = this; return car.speed * 3.6 / d.speeds[Math.max(1, car.gear)]! * d.limit / d.shiftUp; }

  /** One step; `now` is the race's clock at its end. */
  step(dt: number, now: number, hands: Controls, events: SimEvent[]): void {
    const { car, c } = this, clock = now - this.green, before = car.s;
    c.steer = hands.steer; c.throttle = hands.throttle; c.brake = hands.brake; c.aero = !!hands.aero && this.chute === !!this.time; c.rear = hands.rear;
    c.handbrake = this.time && this.feet ? hands.brake : 0; // otherwise there is none: that button changes gear
    if (!this.away) this.wait(clock, hands);
    this.gears(dt * this.haste, now, hands, events);
    this.vehicle.step(dt * this.haste, c, events);
    if (!this.away || this.time) return;
    const at = car.s - this.from, was = before - this.from, when = (m: number) => clock - dt + dt * saturate((m - was) / Math.max(1e-6, at - was));
    if ((car.d - MID) * (this.d - MID) < 0) this.wide = true;
    if (!this.start && at >= FIRST) this.start = when(FIRST);
    if (!this.half && at >= this.length / 2) this.half = when(this.length / 2);
    if (at >= this.length) { this.time = when(this.length); this.speed = Math.abs(car.speed); this.light = 0; }
  }

  private leave(clock: number): void { this.away = true; this.off = clock; this.soon = clock < 0; this.vehicle.setHeld(false); }

  /** On the line. Just the foot down: it goes by itself, a little after green. Foot and brake: it goes when the brake is let go, and that can be too soon. */
  private wait(clock: number, { throttle, brake }: Controls): void {
    const foot = throttle > .15, held = !this.feet && brake > .1, ready = this.feet ? foot || brake > .15 : foot && !held;
    if (clock < 0) {
      if (ready && this.braked && this.rules.strict && clock > -3 * BEAT) this.leave(clock);
      this.braked = held; this.keen = ready;
    } else if (!ready) this.keen = false;
    else if (!this.keen || clock >= LAG) this.leave(clock);
  }

  private gears(dt: number, now: number, hands: Controls, events: SimEvent[]): void {
    const { car, c, tuning: { drive: d } } = this, hand = hands.handbrake > .5, press = hands.shiftUp || hand && !this.hand;
    this.hand = hand; c.shiftUp = c.shiftDown = false;
    if (this.top < 2 || !this.away || this.time) { this.light = 0; return; }
    if (car.shifting) { this.light = 0; return; }
    const k = this.revs, { byHand } = this.rules;
    if (car.gear !== this.gear) { this.gear = car.gear; this.was = k; this.rate = this.late = 0; }
    this.rate += ((k - this.was) / dt - this.rate) * Math.min(1, dt * 10); this.was = k;
    if (car.gear < 1) { c.shiftUp = true; return; }
    if (byHand ? hands.shiftDown : car.gear > 1 && k * d.shiftUp < d.shiftDown) c.shiftDown = true;
    if (car.gear >= this.top) { this.light = 0; return; }
    const near = k >= 1 ? 0 : (1 - k) / Math.max(.01, this.rate); this.late = k >= 1 ? this.late + dt : 0;
    this.light = near < EARLY ? 4 : near < .5 ? 3 : near < .85 ? 2 : near < 1.2 ? 1 : 0;
    if (press) {
      if (near < .4) {
        const perfect = Math.max(near, this.late) < PERFECT; d.shiftTime = this.slow * (perfect ? .5 : 1);
        this.say(perfect ? 'perfect' : 'good', now); if (perfect) { this.perfect++; events.push({ type: 'backfire' }); }
        this.changes++; c.shiftUp = true;
      } else { this.say('soon', now); if (byHand) { d.shiftTime = this.slow; this.changes++; c.shiftUp = true; } }
    } else if (!byHand && this.late > LATE) { d.shiftTime = this.slow; this.say('late', now); this.changes++; c.shiftUp = true; }
  }

  private say(word: Change, now: number): void { this.word = word; this.wordAt = now; }
}

/** One run with nobody there. The driver has the foot down and does nothing else, or, as an ace, leaves a tenth of a second after green, off the brake, and changes gear in the best moment. `rider`: whoever pedals. Without end is the `time` of a car that does not get there in its own lane */
export function timed(car: Vehicle, tuning: Tuning, spec: StageSpec, id: CarId, ace: boolean, rider?: (dt: number) => Controls): Slip {
  const lane = new Lane(car, tuning, { spec }, id, 0, { strict: ace, byHand: false }), hands: Controls = { ...still, throttle: 1 }, quiet: SimEvent[] = [], dt = 1 / 120;
  lane.green = 2;
  for (let now = dt; !lane.time; now += dt) {
    if (now > 240 || Math.abs(car.state.d) > MID) return { ...lane.slip, time: Infinity }; // it has not got there, or not in its own lane
    straight(car.state, 0, hands); hands.brake = Number(ace && now < 2.1); hands.shiftUp = ace && lane.light === 4 && lane.revs >= 1;
    lane.step(dt, now, rider ? now > 2.1 ? rider(dt) : still : hands, quiet); quiet.length = 0;
  }
  return lane.slip;
}
/** What a car can do that somebody has set up or built themselves, in seconds from the green light: with the foot down and nothing else, or with everything right. It is driven for that on an empty runway, which takes some hundredths of a second */
export function paceOf(id: CarId, t: Tuning, spec: StageSpec, aids: Aids, ace: boolean): number {
  const tuning = stripTuning(t, spec), car = rig(id as PrivateCar, tuning, Surface.Tarmac); car.setAids(stripAids(aids)); return timed(car, tuning, spec, id, ace).time;
}

/** Straight ahead down the middle of a lane, or with the nose so many radians to the right of that. `keen`: how much more of the stick it takes than in an ordinary car */
export function straight(car: VehicleState, d: number, out: Controls, right = 0, keen = 1): Controls {
  const { quat: q } = car, yaw = 2 * (q[3] * q[1] + q[0] * q[2]);
  out.steer = clamp(((yaw + right) * 2.2 + car.angVel[1] * .35) * keen - (car.d - d) * .05, -1, 1); return out;
}
const still: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false };
/** past the line: off the gas, on the brakes without a fuss, and out with the parachute */
export const rollOut = (car: VehicleState, d: number, since: number, out: Controls, cord = since > CORD): Controls => Object.assign(straight(car, d, out), { throttle: 0, brake: Math.abs(car.speed) < .5 ? .3 : .6 * saturate(since), shiftUp: false, shiftDown: false, handbrake: 0, aero: cord });

/** What they mean to do: be home so many seconds after their green light, and be off the line so long after it. */
export interface Plan { time: number; react: number; /** what this machine takes when everything goes right */ best: number }

/** Whoever is in the other lane. They change gear on the light and drive dead straight; their clock is set so that they come home when they mean to. */
export class StripFoe {
  readonly frame: RivalFrame; readonly lane: Lane; readonly tape = new RunTape();
  private readonly vehicle: Vehicle; private readonly before = vehicleState();
  private readonly happened: [SimEvent[], SimEvent[]] = [[], []];
  private readonly c: Controls = { ...still };
  private moved = true; private sample = -1; private told = 0; private ticks = 0; private since = 0;

  /** `real`: the driving is set to real cars; or the car as its owner has built it */
  constructor(readonly who: Foe, stage: StageData, ground: Ground, private readonly plan: Plan, real: boolean | Tuning) {
    const tuning = stripTuning(typeof real === 'object' ? real : tuningFor(who.car, stripFit(stage.spec, TEAM, who.car, real), real), stage.spec);
    this.vehicle = createVehicle(stage, ground, who.car, tuning); this.vehicle.setAids(stripAids(LEVELS.strong)); this.lane = new Lane(this.vehicle, tuning, stage, who.car, APART);
    this.lane.haste = clamp((plan.best - .1) / Math.max(1, plan.time - plan.react), HASTE[0], HASTE[1]);
    this.tape.prepare(120); copyCar(this.before, this.vehicle.state);
    this.frame = { car: vehicleState(), id: who.car, livery: who.livery, metal: who.metal, tyres: 'road', ringed: false, lights: { head: false, brake: false, reverse: false }, horn: false, hornKind: who.horn, events: this.happened[1], jumped: true };
  }

  get car(): VehicleState { return this.vehicle.state; } get mass(): number { return this.vehicle.mass; }

  /** `clock`: that of the film; below zero while everybody is still on the line */
  step(dt: number, now: number, clock: number, me: VehicleState, their: CarId, mass: number): void {
    const { lane, vehicle, c, plan } = this, car = vehicle.state, since = now - lane.green, from = this.happened[0].length;
    copyCar(this.before, car); vehicle.meet(me, their, NEWS, 0, mass);
    if (lane.time) rollOut(car, APART, this.since += dt, c);
    else { straight(car, APART, c); c.throttle = 1; c.brake = Number(since < plan.react); c.shiftUp = lane.light === 4 && lane.revs >= 1; }
    lane.step(dt, now, c, this.happened[0]);
    if (lane.time && Math.abs(car.speed) < .5) vehicle.setHeld(true);
    if (clock < 0) return;
    for (let i = from; i < this.happened[0].length; i++) this.tape.events.push({ time: clock, event: this.happened[0][i]! });
    if (this.ticks++ % 2 === 0 && (!lane.time || car.speed > .5)) this.tape.push(car, clock, false);
  }

  /** once per picture, `t` of the way from the step before to the last one */
  show(t: number, head: boolean): RivalFrame {
    const f = this.frame, { car } = this, [now, old] = this.happened; interpolateCar(f.car, this.before, car, t);
    this.happened[0] = old; this.happened[1] = now; old.length = 0; f.events = now; f.jumped = this.moved; this.moved = false;
    return this.lit(head);
  }

  /** once per picture of the film */
  film(time: number, head: boolean): RivalFrame | null {
    const f = this.frame, { tape } = this; if (!tape.count) return null;
    const at = tape.sample(Math.min(time, tape.duration), f.car), { events } = tape, happened = this.happened[1];
    f.jumped = this.sample < 0 || at < this.sample || at > this.sample + 60; happened.length = 0; f.events = happened;
    if (f.jumped) this.told = events.findIndex(e => e.time > time); else for (; this.told >= 0 && this.told < events.length && events[this.told]!.time <= time; this.told++) happened.push(events[this.told]!.event);
    this.sample = at; return this.lit(head);
  }

  private lit(head: boolean): RivalFrame { const f = this.frame, { car, lights } = f; lights.head = head; lights.brake = car.brake > .08 || recharging(car); lights.reverse = car.gear < 0; return f; }
}

/** Both lanes and the lights between them. */
export class StripRace {
  /** seconds since the lights were switched on */ now = 0;
  /** when the film began: with the first green light of the two, or with whoever left before it */ zero = Infinity; /** and the player's clock */ private own = Infinity;
  /** seconds since the player came home */ over = 0;
  readonly mine: Lane;
  /** the parachute is out */ cord = false; private pressed = false;
  private readonly c: Controls = { ...still };
  /** so far from the middle of its lane the whole machine is still in it */ private readonly room: number;
  private readonly shows: StripView;

  /** `wait`: how much later than the player's the rival's green light comes. `luck`: 0..1, how long everybody has to wait for it */
  constructor(stage: StageData, vehicle: Vehicle, private readonly tuning: Tuning, private readonly id: CarId, rules: Rules, readonly rival: StripFoe | null, wait: number, luck: number) {
    this.mine = new Lane(vehicle, tuning, stage, id, 0, rules); this.room = Math.max(.9, MID - bodyOf(id).radius - .3);
    const first = STAGED + .9 + luck * 1.3 + 3 * BEAT;
    this.mine.green = first + Math.max(0, -wait); if (rival) rival.lane.green = first + Math.max(0, wait);
    this.shows = { car: id, line: STRIPS.findIndex(s => s.id === stage.spec.id), lamp: [0, 0], clock: [-1, -1], speed: [0, 0], won: 0 };
  }

  /** the player's clock; below zero until it runs */
  get clock(): number { return this.now - this.own; }
  /** that of the film. It starts earlier, if the other one leaves first */
  get film(): number { return this.now - this.zero; }
  get lanes(): readonly Lane[] { return this.rival ? [this.mine, this.rival.lane] : [this.mine]; }

  /** 0 dark, 1 in place, 2 to 4 amber, 5 green, 6 red. `now`: in the film an earlier moment */
  lamps(lane: Lane, now = this.now): number {
    const c = now - lane.green; if (lane.soon && c >= lane.off) return 6;
    return c >= 0 ? 5 : c >= -3 * BEAT ? 5 + Math.floor(c / BEAT) : now >= STAGED ? 1 : 0;
  }

  /** What the lamps and the boards show. `now`: in the film an earlier moment. `fast`: from m/s to what the player reads */
  view(fast: number, now = this.now): StripView {
    const { shows: v, mine, rival } = this; let first = Infinity; v.won = 0;
    for (let i = 0; i < 2; i++) {
      const lane = i ? rival?.lane : mine; if (!lane) continue;
      const at = lane.green + lane.time, home = !!lane.time && now >= at; v.lamp[i] = this.lamps(lane, now);
      v.clock[i] = home ? lane.time : now >= lane.green ? now - lane.green : -1; v.speed[i] = home ? Math.round(lane.speed * fast) : 0; // the same figures as on the slip
      if (home && !lane.soon && !lane.wide && at < first) { first = at; v.won = i ? -1 : 1; }
    }
    return v;
  }

  /** 1 the player, -1 the rival, 0 nobody yet: whoever is first over the line, in their own lane and not too soon */
  get winner(): 1 | -1 | 0 {
    const { mine, rival } = this; if (!rival) return 0;
    const lost = mine.soon || mine.wide, them = rival.lane, home = them.time ? them.green + them.time : Infinity, us = mine.time && !lost ? mine.green + mine.time : Infinity;
    return us < home && us < Infinity ? 1 : home < Infinity ? -1 : lost && mine.time ? -1 : 0;
  }
  /** by how many seconds; whoever is still on the way gets a guess */
  get lead(): number {
    const { mine, rival } = this; if (!rival) return 0;
    const home = (l: Lane) => l.green + (l.time || Math.max(this.now - l.green, 0) + (l.length - l.at) / Math.max(5, Math.abs(l.car.speed)));
    return Math.abs(home(rival.lane) - home(mine));
  }

  /** what the hands on the stick come to */
  private guide(hands: Controls): Controls {
    const { mine, mine: { car, rules }, c, room } = this; if (hands === c) return hands; // the ace needs no help
    if (!rules.hold) { // By hand: there are no bends here, so with the stick hard over it moves over with a third of its weight, at any speed. On the road that would be far too little, and here anything more ends in the wall.
      if (mine.chute) return hands; // their front wheels turn little enough as it is
      const { steering: s, chassis: { wheelbase } } = this.tuning, v2 = Math.max(.01, car.speed * car.speed); Object.assign(c, hands); c.steer *= Math.min(1, 3.3 * wheelbase * (1 + s.speedScale * v2) / (s.lock * v2)); return c;
    }
    const soon = car.d + 1.2 * car.vel[0]; // where it will be in a second or so: two wheels must lean before they turn
    const v = Math.abs(car.speed); let keen = 1, fast = Math.max(36, v);
    if (mine.chute) { // three seconds from now it goes 300 km/h, and the faster it goes the less its front wheels turn
      const { steering: s, chassis } = this.tuning; fast = Math.max(90, v); keen = Math.max(1, 2 * chassis.wheelbase * (1 + s.speedScale * v * v) / (s.lock * Math.max(1, v)));
    }
    return straight(car, car.d, Object.assign(c, hands), clamp(hands.steer * 3, -room - soon, room - soon) / fast, keen);
  }

  /** somebody who makes no mistakes, for demonstrations and our own tools */
  ace(): Controls {
    const { mine, c } = this; straight(mine.car, 0, c);
    c.throttle = 1; c.brake = Number(this.now < mine.green + .1); c.handbrake = 0; c.shiftUp = mine.light === 4 && mine.revs >= 1; return c;
  }

  step(dt: number, hands: Controls, events: SimEvent[]): void {
    const { mine, rival } = this, { car } = mine; this.now += dt;
    if (rival) { mine.vehicle.meet(rival.car, rival.who.car, NEWS, 0, rival.mass); rival.step(dt, this.now, this.film, car, this.id, mine.vehicle.mass); }
    const press = hands.handbrake > .5 || hands.shiftUp, fresh = press && !this.pressed; this.pressed = press; // the button for the gears, but not the change that was still going on
    if (mine.time) { this.over += dt; if (mine.chute && (fresh || this.over > FORGOTTEN)) this.cord = true; hands = rollOut(car, clamp(car.d, -3, 1.5), this.over, this.c, this.cord); }
    else hands = this.guide(hands);
    mine.step(dt, this.now, hands, events);
    if (mine.time && Math.abs(car.speed) < .5) mine.vehicle.setHeld(true);
    if (this.own === Infinity && (mine.away || this.now >= mine.green)) this.own = this.now;
    if (this.zero === Infinity && (this.own < Infinity || rival && this.now >= rival.lane.green)) this.zero = this.now;
  }
}
