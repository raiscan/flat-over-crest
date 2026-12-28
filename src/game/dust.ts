/** How far somebody has come in Dust Run (rules: src/shared/dust.ts). Kept in the browser beside the times and the purse, after every stage. */
import { ALL_CARS, DUST, type CarId, type StageSpec } from '../contracts.ts';
import { CLASSES, TROPHY_PAY, all, classOf, dustTimes, goes, journey, letUp, mishap, ordinary, OTHERS, placeOf, prizeOf, standings, type DustClass, type DustResults, type DustRow } from '../shared/dust.ts';
import { cupFor } from '../shared/career.ts';
import { FIRST_TRUCK, gradeOf, type Grade } from '../shared/prizes.ts';
import type { Purse } from './purse.ts';
import { awardMedal } from './rules.ts';

const KEY = 'foc.v1.dust', N = DUST.length;
/** a stage that is done: the time that counts, what was gold for this machine then, and the pace by which the others drive */
interface Run { time: number; gold: number; pace: number }
interface On { car: CarId; /** number of the journey: it decides who has bad luck, and where */ no: number; /** how much the others let up */ ease: number; runs: Run[] }
const each = <T>(make: () => T): Record<DustClass, T> => ({ car: make(), bike: make(), truck: make() });
const whole = (x: unknown, most: number): number => (typeof x === 'number' && x > 0 ? Math.min(most, Math.floor(x)) : 0), positive = (x: unknown): x is number => typeof x === 'number' && x > 0 && x < 1e5;

export class DustRun {
  readonly roads: readonly StageSpec[];
  /** the journey under way, or one whose eight stages are done and that nobody has put away yet */ on: On | null = null;
  /** the best medal of each class on every stage, from all journeys */ marks = each<Grade[]>(() => new Array<Grade>(N).fill(0));
  /** the best trophy of each class */ best = each<Grade>(() => 0);
  /** how often somebody has arrived */ arrived = each<number>(() => 0);
  /** how much the others let up next time */ private ease = each<number>(() => 0);
  /** journeys begun so far: by this number a run knows whether it still belongs to the one under way */ count = 0;
  /** what lay in the store when we last looked: as long as it still does, we know better */ private known: string | null = null;

  constructor(every: readonly StageSpec[], private readonly purse: Pick<Purse, 'has' | 'give' | 'earn'>, private readonly storage: () => Pick<Storage, 'getItem' | 'setItem'> = () => localStorage) { this.roads = journey(every); this.look(); this.prize(); }

  /** What lies in the store. The game may be open in two windows: what the other one has written counts, for both save after every stage */
  look(): void {
    try {
      const text = this.storage().getItem(KEY); if (text === this.known || text === null) return; const k = JSON.parse(text) as { on?: { car?: unknown; no?: unknown; ease?: unknown; runs?: unknown } | null; count?: unknown } & Partial<Record<'marks' | 'best' | 'arrived' | 'ease', Record<string, unknown>>> | null; if (!k || typeof k !== 'object') return; this.known = text;
      for (const c of CLASSES) { const m = k.marks?.[c]; this.marks[c] = Array.from({ length: N }, (_, i) => whole(Array.isArray(m) ? m[i] : 0, 3) as Grade); this.best[c] = whole(k.best?.[c], 3) as Grade; this.arrived[c] = whole(k.arrived?.[c], 1e6); const e = k.ease?.[c]; this.ease[c] = typeof e === 'number' && e > 0 ? Math.min(400, e) : 0; }
      this.count = whole(k.count, 1e6); const { on } = k, runs = Array.isArray(on?.runs) ? on.runs as Run[] : []; const ease = on?.ease;
      this.on = on && ALL_CARS.includes(on.car as CarId) && goes(on.car as CarId) && runs.length <= N && runs.every(r => positive(r?.time) && positive(r.gold) && positive(r.pace)) ? { car: on.car as CarId, no: whole(on.no, 1e6), ease: typeof ease === 'number' && ease > 0 ? Math.min(400, ease) : 0, runs: runs.map(r => ({ time: r.time, gold: r.gold, pace: r.pace })) } : null;
    } catch { /* What we know stays. */ }
  }
  private save(): void { try { const text = JSON.stringify({ on: this.on, marks: this.marks, best: this.best, arrived: this.arrived, ease: this.ease, count: this.count }); this.storage().setItem(KEY, text); this.known = text; } catch { /* Then it lasts until the page is closed. */ } }

  /** the stage that comes now; null: none is under way, or all eight are done */
  get next(): StageSpec | null { return this.on ? this.roads[this.on.runs.length] ?? null : null; }
  /** the stage that has just been done: before going on it may be driven again, and the better time counts */
  get again(): StageSpec | null { return this.on?.runs.length ? this.roads[this.on.runs.length - 1]! : null; }
  may(road: Pick<StageSpec, 'id'>): boolean { return road.id === this.next?.id || road.id === this.again?.id; }
  /** all eight are done, and one can look at the table for as long as one likes */
  get over(): boolean { return this.on?.runs.length === N; }

  /** any trophy at all: from now on the eight stand among the roads of the rallies */
  get roadsOpen(): boolean { return CLASSES.some(c => this.best[c] > 0); }
  /** a medal of any colour on all eight, all with bikes or all with cars */
  get trucksEarned(): boolean { return all(this.marks.car, 1) || all(this.marks.bike, 1); }
  /** whether a class may be entered. As long as there is no ordinary truck that door stays shut */
  opens(c: DustClass): boolean { return c !== 'truck' || this.trucksEarned && ordinary().length > 0; }

  /** a new journey, from the first stage. Not while one is under way, unless that one has arrived */
  begin(car: CarId): boolean {
    this.look(); if (this.on && !this.over || !goes(car) || !this.opens(classOf(car))) return false;
    this.count++; this.on = { car, no: this.count, ease: this.ease[classOf(car)], runs: [] }; this.save(); return true;
  }
  giveUp(): void { this.look(); this.on = null; this.save(); }

  rows(on = this.on): DustRow[] { return on ? standings(classOf(on.car), on.no, on.ease, on.runs.map(r => r.time), on.runs) : []; }

  /** Somebody is over the line on a stage of journey number `count`. null: that journey is over, or this is not its machine or its road: another window has gone on */
  finish(count: number, road: StageSpec, car: CarId, time: number, real: boolean): DustResults | null {
    this.look(); const { on } = this, at = this.roads.findIndex(r => r.id === road.id); if (!on || count !== this.count || car !== on.car || at < 0 || !this.may(road)) return null;
    const c = classOf(car), medals = dustTimes(road.id, car, real)!, run: Run = { time, gold: medals.gold, pace: medals.pace }, before = on.runs[at], first = !before, better = !!before && time / run.gold < before.time / before.gold;
    if (first || better) on.runs[at] = run; const trucks = this.trucksEarned, roads = this.roadsOpen, medal = gradeOf(awardMedal(time, medals)); this.marks[c][at] = Math.max(this.marks[c][at]!, medal) as Grade;
    const rows = this.rows(), place = placeOf(rows), bad = mishap(on.no, at); let over: Grade | null = null, sticker = false;
    if (this.over) {
      over = cupFor(place); if (over > this.best[c]) { this.purse.earn(TROPHY_PAY[over]! - TROPHY_PAY[this.best[c]]!); this.best[c] = over; } if (first) sticker = !this.arrived[c]++;
      this.ease[c] = letUp(c, on.no, on.ease, on.runs.map(r => r.time), on.runs);
    }
    this.save(); this.prize();
    return { stage: at + 1, class: c, medal, best: this.marks[c][at]!, medals, better, rows, place, mishap: bad && `${OTHERS[c][bad.who]} ${bad.what}.`, over, sticker, trucks: !trucks && this.trucksEarned && ordinary().length > 0, roads: !roads && this.roadsOpen, next: this.next };
  }
  /** hands out what the medals have earned, once; also later, if it was still being built */
  prize(): void {
    const got = (id: CarId | null) => { if (id && !this.purse.has(`car:${id}`)) this.purse.give(id); };
    if (this.trucksEarned) got(FIRST_TRUCK); /* the others can be bought from now on */ for (const c of CLASSES) if (all(this.marks[c], 3)) got(prizeOf(c));
  }

  reset(): void { this.on = null; this.marks = each(() => new Array<Grade>(N).fill(0)); this.best = each(() => 0); this.arrived = each(() => 0); this.ease = each(() => 0); this.count++; this.save(); }
}
