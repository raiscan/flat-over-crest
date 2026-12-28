/** Who has done what in the career (src/shared/career.ts has the roads and the rules). Kept in the browser beside the times and the purse. */
import { CARS, CAR_SPEC, type CarId, type StageSpec } from '../contracts.ts';
import { CLASS, LEVELS, PLACE_PAY, TEST_PAY, cupFor, gradeFor, letUp, levelOf, rivalTime, standings, targets, testOf, type CareerResults, type Drive, type Level, type Run } from '../shared/career.ts';
import { CUP_PAY, PRICE, type Grade, type Reward } from '../shared/prizes.ts';
import type { Purse } from './purse.ts';

const KEY = 'foc.v1.career', IDS = LEVELS.flatMap(l => [...l.tests.map(t => t.id), l.rally.id]);
const grade = (x: unknown): Grade => (x === 1 || x === 2 || x === 3 ? x : 0);
const known = (x: unknown): x is CarId => CARS.includes(x as CarId);

/**
 * There are two Village Cups, one in each career, and one farmer. Whoever was on the box in the grown-ups' (`village`) gets his tractor as well, into the garage of the normal game; once,
 * and also when that was before this rule was there. True when it has just changed hands.
 */
export function tractor(purse: Purse, village: Grade): boolean {
  const car = LEVELS[0]!.rally.prize; if (!car || !village || CAR_SPEC[car].soon || purse.has(`car:${car}`)) return false; purse.give(car); return true;
}

export class Career {
  /** medals of the tests, colours of the cups */
  private done: Record<string, Grade> = {};
  /** how far the others have let up in each rally, because it has been tried before (`letUp`) */
  private tries: Record<string, number> = {};
  /** the rally that is under way */
  on: { id: string; runs: Run[] } | null = null;
  car: CarId = 'pip';
  /** the car for the normal rally, waiting outside; null: its owner is not in the career just now */
  away: CarId | null = null;
  begun = false;

  constructor(private readonly purse: Purse, private readonly storage: () => Pick<Storage, 'getItem' | 'setItem'> = () => localStorage) {
    const k = this.look(); if (!k) return; // a new career, then
    this.on = k.on; if (known(k.car)) this.car = k.car; if (known(k.away)) this.away = k.away; this.begun = k.begun === true;
  }
  /** What lies in the store. The game may be open in two windows: a medal or a cup won in the other one counts here as well */
  private look(): { on: { id: string; runs: Run[] } | null; car?: unknown; away?: unknown; begun?: unknown } | null {
    try {
      const k = JSON.parse(this.storage().getItem(KEY) ?? 'null') as Partial<Record<'done' | 'tries' | 'on' | 'car' | 'away' | 'begun', unknown>> | null; if (!k || typeof k !== 'object') return null;
      const { done, tries, on } = k as { done?: Record<string, unknown>; tries?: Record<string, unknown>; on?: { id?: string; runs?: unknown } };
      for (const id of IDS) { this.done[id] = Math.max(this.grade(id), grade(done?.[id])) as Grade; const n = tries?.[id]; if (typeof n === 'number' && n > 0) this.tries[id] = Math.max(this.tries[id] ?? 0, Math.min(999, n)); }
      const roads = LEVELS.find(l => l.rally.id === on?.id)?.rally.roads.length ?? 0, runs = Array.isArray(on?.runs) ? on.runs as Run[] : [];
      return { ...k, on: roads && runs.length < roads && runs.every(r => typeof r?.time === 'number' && r.time > 0 && known(r.car)) ? { id: on!.id!, runs } : null };
    } catch { return null; }
  }
  private save(): void { try { this.storage().setItem(KEY, JSON.stringify({ done: this.done, tries: this.tries, on: this.on, car: this.car, away: this.away, begun: this.begun })); } catch { /* Then it lasts until the page is closed. */ } }

  grade(id: string): Grade { return this.done[id] ?? 0; }
  /** all four tests passed */
  licensed(level: Level): boolean { return level.tests.every(t => this.grade(t.id)); }
  /** may be driven now */
  open(id: string): boolean {
    const i = LEVELS.indexOf(levelOf(id)), before = LEVELS[i - 1];
    return i >= 0 && (!before || this.grade(before.rally.id) > 0) && (id !== LEVELS[i]!.rally.id || this.licensed(LEVELS[i]!));
  }
  /** the first thing that has not been done; when there is none, the first that can still be done better */
  get next(): string { return this.on?.id ?? IDS.find(id => !this.grade(id) && this.open(id)) ?? IDS.find(id => this.grade(id) < 3) ?? IDS[0]!; }
  /** the cars that may be taken: the banger always, the others with the right licence, if they belong to the player */
  cars(): CarId[] { const top = LEVELS.filter(l => this.open(l.tests[0]!.id)).length; return CARS.filter(id => id === 'pip' || CLASS[id] <= top && this.purse.has(`car:${id}`)); }

  /** through the door: the car of the normal rally waits outside. Answers with the one that is driven here */
  enter(from: CarId): CarId {
    if (this.away === null) this.away = from; else this.car = from;
    if (!this.cars().includes(this.car)) this.car = 'pip';
    if (!this.begun) { this.begun = true; this.purse.give('pip'); }
    for (const l of LEVELS) this.prize(l); // one that was still being built when its cup was won
    this.save(); return this.car;
  }
  leave(from: CarId): CarId | null { const { away } = this; if (away === null) return null; if (this.cars().includes(from)) this.car = from; this.away = null; this.save(); return away; }

  /** hands out the car that comes with a cup, once */
  private prize(level: Level): CarId | null { const car = level.rally.prize; if (!car || !this.grade(level.rally.id) || CAR_SPEC[car].soon || this.purse.has(`car:${car}`)) return null; this.purse.give(car); return car; }

  /** the road that is driven for this now */
  begin(id: string): StageSpec | null {
    const there = this.look()?.on; if (there && (there.id !== this.on?.id || there.runs.length > this.on.runs.length)) this.on = there; // driven on in another window
    if (!this.open(id)) return null; const test = testOf(id); if (test) return test.road;
    if (this.on?.id !== id) { this.on = { id, runs: [] }; this.save(); }
    return levelOf(id).rally.roads[this.on.runs.length]!;
  }

  /** place among the eight at a point of the road the rally is on: `share` 0..1 of it, after so many seconds */
  placeAt(id: string, time: number, share: number, car: CarId): number {
    const level = levelOf(id), runs = this.on?.runs ?? [], spec = level.rally.roads[runs.length]; if (!spec) return 0; const mine = time + runs.reduce((sum, r) => sum + r.time, 0), tries = this.tries[id] ?? 0;
    return 1 + standings(level, tries, runs, false).filter(r => r.time + rivalTime(level, r.who, tries, spec, car) * share < mine).length;
  }

  finish(id: string, drive: Drive, car: CarId): CareerResults {
    this.look(); const level = levelOf(id), test = testOf(id), had = this.grade(id), before = LEVELS.map(l => this.open(l.tests[0]!.id)), licensed = this.licensed(level), reward: Reward = { run: 0, best: 0, cups: [] }; let t: CareerResults['test'] = null, r: CareerResults['rally'] = null;
    if (test) {
      const value = { time: drive.time, stop: drive.time, bumps: drive.bumps, jump: drive.jump, speed: drive.speed, flicks: drive.flicks }[test.goal], now = gradeFor(level, test, car, value);
      this.done[id] = Math.max(had, now) as Grade; reward.run = TEST_PAY[this.done[id]!] - TEST_PAY[had]; t = { word: test.word, goal: test.goal, value, grade: now, better: now > had, ...targets(level, test, car) };
    } else {
      const on = this.on?.id === id ? this.on : this.on = { id, runs: [] }, tries = this.tries[id] ?? 0; on.runs.push({ time: drive.time, car });
      const rows = standings(level, tries, on.runs), place = 1 + rows.findIndex(q => q.who < 0), over = on.runs.length === level.rally.roads.length; r = { road: on.runs.length - 1, rows, place, over };
      if (over) {
        const cup = cupFor(place), better = cup > had; this.on = null; this.tries[id] = letUp(level, tries, on.runs); this.done[id] = Math.max(had, cup) as Grade;
        reward.run = PLACE_PAY[Math.min(place, PLACE_PAY.length) - 1]!; const car = level.rally.prize, bought = !had && car && this.purse.has(`car:${car}`) ? PRICE.get(`car:${car}`)! : 0; // whoever has bought the car before gets the money back
        if (better) reward.cups.push({ id: level.rally.name, grade: cup, coins: CUP_PAY[cup] - CUP_PAY[had] + bought, car: this.prize(level) });
      }
    }
    this.purse.earn(reward.run + reward.cups.reduce((n, c) => n + c.coins, 0)); this.save();
    return { id, level, test: t, rally: r, reward, licence: !licensed && this.licensed(level), opened: LEVELS.find((l, i) => !before[i] && this.open(l.tests[0]!.id)) ?? null, next: this.next };
  }

  reset(): void { this.done = {}; this.tries = {}; this.on = null; this.car = 'pip'; this.begun = false; this.save(); }
}
