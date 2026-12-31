/** A day at the drag strip, around the racing itself (strip.ts): the best runs, who is in the other lane, and what is printed on the slip. */
import { CAR_SPEC, type CarId, type StageSpec } from '../contracts.ts';
import { rack, team } from '../gfx/monsters/rack.ts';
import { DRAG_TIMES } from '../shared/drag-times.ts';
import { aimFor, dragMedals, dragPace, driverOf, expected, fairFoe, HASTE, headStart, rivalPace, soonest, type Pace, type Slip } from '../shared/drag.ts';
import type { Foe } from '../shared/foes.ts';
import { clamp } from '../shared/mathx.ts';
import { monster } from '../shared/monsters.ts';
import type { Medal, StageRecord } from '../ui/types.ts';
import { awardMedal } from './rules.ts';
import type { Plan, StripRace } from './strip.ts';

/** `fair`: somebody who is about as quick, or this machine. `ahead`: whoever is slower may leave first */
export interface Opponent { rival: CarId | 'fair'; ahead: boolean }
export const FAIR: Opponent = { rival: 'fair', ahead: true };

/** What the page after a run shows. The race is still going on behind it: the other one may not be home yet. */
export interface DragCard {
  spec: StageSpec; car: CarId; real: boolean; race: StripRace; against: Opponent;
  medal: Medal | null;
  /** the best run before this one */ before: Slip | null; record: boolean;
}

const KEY = 'foc.v1.drag', FIELDS = ['off', 'start', 'half', 'time', 'speed', 'perfect', 'changes'] as const satisfies readonly (keyof Slip)[], TIME = FIELDS.indexOf('time');
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
type Row = number[];
const valid = (r: unknown): r is Row => Array.isArray(r) && r.length === FIELDS.length && r.every(v => Number.isFinite(v)) && r[TIME] > 2 && r[TIME] < 900;
/** 1, 2 or 4 quarters of a mile, and r for real cars. Where both sets drive the same they share a time. */
const placeOf = (car: CarId, real: boolean, spec: StageSpec): string => spec.id.slice(6) + (real && DRAG_TIMES[car]?.[1] ? 'r' : '');

/** The best run of each machine over each distance. */
export class DragBook {
  private runs: Partial<Record<CarId, Record<string, Row>>> = {}; /** the last run of each, for as long as the page is open */ private readonly late = new Map<string, number>();
  constructor(private readonly store: () => Store = () => localStorage) { this.read(); }
  /** The game may be open in two windows. The faster run stays. */
  private read(): void {
    let old: unknown = null; try { old = JSON.parse(this.store().getItem(KEY) ?? 'null'); } catch { /* A damaged book is an empty one. */ }
    if (old && typeof old === 'object') for (const [car, runs] of Object.entries(old)) {
      if (Object.hasOwn(CAR_SPEC, car) && runs && typeof runs === 'object') for (const [at, row] of Object.entries(runs)) if (/^[124]r?$/.test(at) && valid(row)) this.put(car as CarId, at, row);
    }
  }
  private put(car: CarId, at: string, row: Row): boolean {
    const mine = this.runs[car] ??= {}, now = mine[at]; if (now && now[TIME]! <= row[TIME]!) return false;
    mine[at] = row; return true;
  }
  best(car: CarId, real: boolean, spec: StageSpec): Slip | null {
    const row = this.runs[car]?.[placeOf(car, real, spec)]; return row ? Object.fromEntries(FIELDS.map((f, i) => [f, row[i]])) as unknown as Slip : null;
  }
  /** Seconds somebody has been taking here: as many as the last time, or else a little more than on their best day. Whoever has been lucky once is not measured by that for ever */
  usual(car: CarId, real: boolean, spec: StageSpec): number | undefined { const best = this.best(car, real, spec); return this.late.get(car + placeOf(car, real, spec)) ?? (best ? best.time * 1.015 : undefined); }
  medal(car: CarId, real: boolean, spec: StageSpec): Medal | null { const run = this.best(car, real, spec); return run && awardMedal(run.time, dragMedals(car, real, spec)); }
  /** the same for pages that know nothing but roads */
  record(car: CarId, real: boolean, spec: StageSpec): StageRecord | null { const run = this.best(car, real, spec); return run && { best: run.time, medal: this.medal(car, real, spec), splits: [] }; }
  keep(car: CarId, real: boolean, spec: StageSpec, run: Slip): boolean {
    this.read(); this.late.set(car + placeOf(car, real, spec), run.time); const row = FIELDS.map(f => Math.floor(run[f] * 1000) / 1000) /* never up: the slip has already been read out */; if (!valid(row) || !this.put(car, placeOf(car, real, spec), row)) return false;
    try { this.store().setItem(KEY, JSON.stringify(this.runs)); } catch { /* It stands for this visit. */ }
    return true;
  }
  reset(): void { this.runs = {}; this.late.clear(); try { this.store().removeItem(KEY); } catch { /* memory only */ } }
}

/** Who comes to the other lane. `seen`: the player may know that this machine exists. */
export function opponent(want: Opponent, car: CarId, real: boolean, spec: StageSpec, usual: number | undefined, seen: (id: CarId) => boolean, last: CarId | null, luck = Math.random, now?: Pace): Foe {
  const foe = want.rival !== 'fair' && seen(want.rival) ? driverOf(want.rival, luck) : fairFoe(car, real, spec, expected(car, real, spec, usual, now?.[0]), seen, luck, last);
  if (!monster(foe.car)) return foe;
  const bodies = rack(foe.car).filter(b => b.id !== 'matador' /* nobody is to see that one before they have it */), body = bodies[Math.min(bodies.length - 1, Math.floor(luck() * bodies.length))]!.id;
  return { ...foe, livery: { ...foe.livery, ...team(foe.car, body), body } };
}

/** When they mean to be home, and how much later than ours their light turns green. `lost`: races lost in a row, below zero: won. `now`: what our car does as it is set up today */
export function planFor(want: Opponent, foe: Foe, car: CarId, real: boolean, spec: StageSpec, usual: number | undefined, lost: number, luck = Math.random, now?: Pace): { plan: Plan; wait: number } {
  const own = rivalPace(foe.car, real, spec) ?? 59, react = .2 + .12 * luck(), fair = want.rival === 'fair', aim = Math.max(soonest(now ?? dragPace(car, real, spec) ?? [60, 59]), aimFor(expected(car, real, spec, usual, now?.[0]), lost, luck()));
  // Nobody is anywhere near as slow as a push bike. In a fair race whatever they cannot lose or make up on the way is a head start for one of the two.
  const time = fair ? clamp(aim, react + (own - .1) / HASTE[1], react + (own - .1) / HASTE[0]) : own * 1.02 + react; return { plan: { time, react, best: own }, wait: fair || want.ahead ? headStart(aim, time) : 0 };
}
