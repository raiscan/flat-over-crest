/** How far somebody is in the RWC or the RXWC (rules: src/shared/rwc.ts). Kept in the browser beside the times and the purse, after every road. */
import { CARS, CAR_SPEC, type CarId, type StageSpec } from '../contracts.ts';
import { RWC, type Championship, type RwcResults } from '../shared/rwc.ts';
import type { Purse } from './purse.ts';

interface On { /** the car of the whole season */ car: CarId; /** seconds, by road: those that are done */ times: Record<string, number> }

export class Season {
  readonly roads: readonly StageSpec[];
  /** the season under way */ on: On | null = null;
  /** seasons won */ won = 0;
  /** all the times of the last season that was won, and its car */ last: { car: CarId; time: number } | null = null;
  /** seasons begun so far: by this number a run knows whether it still belongs to the one under way */ count = 0;
  /** what lay in the store when we last looked: as long as it still does, we know better */ private known: string | null = null;

  constructor(stages: readonly StageSpec[], private readonly purse: Pick<Purse, 'has' | 'give'>, private readonly storage: () => Pick<Storage, 'getItem' | 'setItem'> = () => localStorage, private readonly cup: Championship = RWC) { this.roads = cup.order(stages); this.look(); this.prize(); }

  /** What lies in the store. The game may be open in two windows: what the other one has written counts, for both save after every road */
  look(): void {
    try {
      const text = this.storage().getItem(this.cup.key); if (text === this.known || text === null) return; const k = JSON.parse(text) as { on?: { car?: unknown; times?: Record<string, unknown> } | null; won?: unknown; last?: { car?: unknown; time?: unknown } | null; count?: unknown } | null; if (!k || typeof k !== 'object') return; this.known = text;
      const whole = (x: unknown) => (typeof x === 'number' && x > 0 ? Math.min(1e6, Math.floor(x)) : 0), car = (x: unknown): x is CarId => CARS.includes(x as CarId), time = (x: unknown): x is number => typeof x === 'number' && x > 0 && x < 1e6;
      this.won = whole(k.won); this.count = whole(k.count); this.last = car(k.last?.car) && time(k.last?.time) ? { car: k.last!.car as CarId, time: k.last!.time as number } : null;
      this.on = car(k.on?.car) ? { car: k.on!.car as CarId, times: Object.fromEntries(Object.entries(k.on!.times ?? {}).filter((e): e is [string, number] => time(e[1]))) } : null;
    } catch { /* What we know stays. */ }
  }
  private save(): void { try { const text = JSON.stringify({ on: this.on, won: this.won, last: this.last, count: this.count }); this.storage().setItem(this.cup.key, text); this.known = text; } catch { /* Then it lasts until the page is closed. */ } }

  done(road: StageSpec): boolean { return !!this.on?.times[road.id]; }
  /** the road that comes now; null: there is no season */
  get next(): StageSpec | null { return this.on ? this.roads.find(r => !this.done(r)) ?? null : null; }

  /** a new season, from nought. Not while one is under way */
  begin(car: CarId): boolean { this.look(); if (this.on || !this.cup.may(car, !!this.won) || CAR_SPEC[car].soon) return false; this.count++; this.on = { car, times: {} }; this.save(); return true; }
  giveUp(): void { this.look(); this.on = null; this.save(); }

  /** Somebody is over the line on a road of season number `count`. null: that season is over, or this is not its car or its road: another window has gone on */
  finish(count: number, road: StageSpec, car: CarId, time: number, gold: number): RwcResults | null {
    this.look(); const { on } = this, at = this.roads.findIndex(r => r.id === road.id); if (!on || count !== this.count || car !== on.car || at < 0 || !this.done(road) && road.id !== this.next?.id) return null;
    if (time <= gold) { on.times[road.id] = Math.min(on.times[road.id] ?? Infinity, time); if (!this.next) { this.won++; this.last = { car, time: this.roads.reduce((sum, r) => sum + on.times[r.id]!, 0) }; this.on = null; } this.save(); this.prize(); }
    return { road: at + 1, of: this.roads.length, gold: time <= gold, short: Math.max(0, time - gold), next: this.next };
  }
  /** hands out the car that comes with the trophy, once; also later, if it was still being built */
  prize(): void { const { prize } = this.cup; if (this.won && !CAR_SPEC[prize].soon && !this.purse.has(`car:${prize}`)) this.purse.give(prize); }

  reset(): void { this.on = this.last = null; this.won = 0; this.count++; this.save(); }
}
