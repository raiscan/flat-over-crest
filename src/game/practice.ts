/** The timekeeper's notebook. None of it goes into the career book. */
import { Hit, type FlickReading, type SimEvent, type VehicleState } from '../contracts.ts';
import type { Test } from '../shared/career.ts';
import { classOf, passMark, passed } from '../shared/privateer/events.ts';
import type { Motor } from '../shared/privateer/motor.ts';
import { ARCH, LINE, LOOPS, loopAt, type Loop } from '../shared/privateer/track.ts';
import { Lesson } from './lesson.ts';
import { STEP, lineTime } from './rules.ts';

export type Adjustment = Pick<Motor, 'fit' | 'knobs' | 'set'>;
const copy = (m: Adjustment): Adjustment => ({ fit: { ...m.fit }, set: { ...m.set }, ...(m.knobs && { knobs: { ...m.knobs } }) });
export interface Lap { loop: Loop; time: number; setup: Adjustment }
interface Clock { last?: Lap; best?: Lap }
const SHOW_FLICK = 3.5;
export const course = (t?: Test): Loop => t?.road.place === 'fjell' ? LOOPS[2] : t?.road.place === 'col' ? LOOPS[1] : LOOPS[0];

export class Practice {
  readonly home: Loop; loop: Loop; readonly original: Adjustment;
  private readonly clocks = new Map<Loop, Clock>(LOOPS.map(l => [l, {}]));
  readonly laps: Lap[] = [];
  private start = -1; private next = 1; lap = 0;
  /** The examiner's time, and the same pace for a whole lap. */
  readonly mark: number; readonly fine: number; readonly target: number;
  private lesson?: Lesson; private marked = 0; value = 0; result: 'pass' | 'fine' | 'again' | '' = ''; hint = '';
  private now = 0; private until = 0; private finished = false; private serial = 0; private fade = 0;
  private waiting?: FlickReading;
  reason: FlickReading['reason'] = null; speed = 0; angle = 0;
  dirty = false;
  /** The car has begun the next lap while the board still shows the last one. */
  get score() { return this.result ? this.marked : this.value; }
  get pull() { return this.reason === 'swing' && this.fade - this.now < SHOW_FLICK - .19; }

  constructor(readonly motor: Motor, readonly test?: Test) {
    this.original = copy(motor); this.loop = this.home = course(test);
    this.mark = test ? passMark(classOf(test.id), test) : 0;
    this.fine = test ? passMark(classOf(test.id), test, true) : 0;
    this.target = test?.goal === 'time' ? this.mark * this.home.length / test.road.length : this.mark;
    this.reset(this.home);
  }

  /** Only keys that were on this car on arrival. A lap note is a copy, never the live settings. */
  use(then: Adjustment) {
    const { fit, knobs, set } = copy(then);
    this.motor.fit = fit; this.motor.set = set;
    if (knobs) this.motor.knobs = knobs; else delete this.motor.knobs;
    this.dirty = true;
  }
  get altered() { return JSON.stringify(copy(this.motor)) !== JSON.stringify(this.original); }
  get clock() { return this.clocks.get(this.loop)!; }
  best(lap: Lap) { return this.clocks.get(lap.loop)!.best === lap; }
  reset(loop: Loop) {
    this.loop = loop; this.start = -1; this.next = 1; this.lap = this.serial = 0;
    this.dirty = false; this.again();
  }
  private again(showLast = false) {
    if (!showLast) { this.hint = this.result = ''; this.reason = null; this.waiting = undefined; }
    this.lesson = this.test && new Lesson(this.test.goal);
    this.value = 0; this.finished = false;
  }

  private cross(at: number) {
    const test = this.loop === this.home && this.test, complete = this.start >= 0 && this.next === 8;
    if (complete) {
      const lap: Lap = { time: at - this.start, loop: this.loop, setup: copy(this.motor) };
      this.laps.unshift(lap);
      const clock = this.clock; clock.last = lap;
      if (!clock.best || lap.time < clock.best.time) clock.best = lap;
      // Keep the last six, plus any best times that would otherwise disappear.
      for (let i = this.laps.length - 1; i >= 6; i--) if (!this.best(this.laps[i])) this.laps.splice(i, 1);
      if (test && !this.finished) {
        if (test.goal === 'time') this.value = lap.time * test.road.length / this.home.length;
        this.judge(at, true);
      }
    }
    // The next exercise starts from scratch even when the driver abandoned the last lap.
    if (test) this.again(complete && !this.finished);
    this.next = 1; this.start = at;
  }
  private judge(now: number, over = false) {
    const { goal } = this.test!;
    this.result = passed(goal, this.value, this.fine) ? 'fine' : passed(goal, this.value, this.mark) ? 'pass' : over ? 'again' : '';
    this.marked = this.value; this.until = now + 5;
  }
  private tell = (text: string) => { this.hint = text; this.until = this.now + 2; };

  /** Count at the painted line. Return the arch's position if the driver needs another run at it. */
  step(now: number, beforeZ: number, car: VehicleState, speed: number, landing: number, events: SimEvent[], from: number, pencil?: FlickReading) {
    this.now = now;
    const loop = loopAt(car.s), s = car.s - loop.base, d = Math.abs(car.d), z = car.pos[2];
    if (loop !== this.loop || d > loop.half + 10) { this.start = -1; this.loop = loop; }
    if (beforeZ > LINE && z <= LINE && Math.abs(car.pos[0] - loop.x) <= loop.half + 1)
      this.cross(lineTime(-beforeZ, -z, -LINE, now - STEP, STEP));
    if (this.start >= 0 && this.next < 8 && Math.abs(s - loop.length * this.next / 8) < 3) this.next++;
    this.lap = this.start < 0 ? 0 : now - this.start;
    if (now > this.until && !this.finished) this.result = this.hint = '';
    if (now > this.fade) this.reason = null;
    const lesson = loop === this.home && !this.finished ? this.lesson : undefined;
    if (pencil && this.serial !== pencil.serial) {
      this.serial = pencil.serial;
      // Even without a test, teach between the snow line and the fifty board. Leave the bends to the driver.
      const coach = this.test ? this.test.goal === 'flicks' && loop === this.home : loop === LOOPS[2] && s < loop.bend - 50;
      this.waiting = coach ? pencil : undefined;
    }
    // Keep a count up for a second and a half. The newest reading gets its turn afterwards.
    const note = this.waiting;
    if (note && (note.reason === 'count' || this.reason !== 'count' || this.fade - now <= SHOW_FLICK - 1.5)) {
      this.reason = note.reason; this.speed = note.speed; this.angle = note.angle; this.fade = now + SHOW_FLICK;
      this.waiting = undefined;
    }
    let changed = false;
    for (let i = from; i < events.length; i++) {
      const e = events[i];
      if (e.type === 'impact' && e.kind !== Hit.Pole && lesson?.knock(e.speed)) this.value = lesson.bumps;
      if (e.type === 'flick') {
        // Count first, even if the driver has begun to steer back on this very tick.
        this.waiting = undefined; this.reason = 'count'; this.fade = now + SHOW_FLICK;
        if (lesson?.goal === 'flicks') { this.value = ++lesson.flicks; changed = true; }
      }
    }
    if (!lesson) return;
    if (lesson.goal === 'speed' && speed > this.value) { this.value = speed; changed = speed >= this.mark; }
    if (lesson.goal === 'jump' && landing > this.value) { this.value = landing; changed = true; }
    if (changed) this.judge(now);
    if (lesson.goal === 'stop' && this.start < 0) return;
    const stopped = lesson.step(STEP, s - ARCH, speed, this.tell);
    if (lesson.goal === 'stop') {
      this.value = this.lap;
      if (stopped === 'again') { this.hint = ''; return loop.base + ARCH; }
      if (stopped === 'there') { this.finished = true; this.hint = ''; this.judge(now, true); }
    }
  }
}
