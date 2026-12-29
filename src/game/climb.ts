/** Best height on each hill. A full store may cost us a ghost, never one of the roads. */
import type { HelpLevel } from '../contracts.ts';
import type { Bike } from '../shared/bikes.ts';
import { HILLS, type Hill } from '../shared/climb.ts';
import { inGarage } from '../shared/shed.ts';
import type { End, HillBike } from '../sim/climb.ts';
import type { Medal } from '../ui/types.ts';

export interface Mark {
  bike: Bike;
  height: number;
  x: number;
  s: number;
  /** Only a ride over the top has a time. */
  time: number | null;
}
export interface Try extends Mark { end: End }
export interface HillResult { hill: Hill; ride: Try; round: Round; record: boolean }
export interface Best extends Mark { ghost?: string }
const KEY = 'foc.v1.climb';
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const higher = (a: Mark, b?: Mark | null) => !b || (a.time !== null ? b.time === null || a.time < b.time : b.time === null && a.height > b.height);
export const ribbon = (hill: Hill, m: Mark): Medal | null => m.time !== null ? 'gold' : m.height >= hill.silver ? 'silver' : m.height >= hill.bronze ? 'bronze' : null;

/** Distance along one line can be much longer than up the middle. Only compare the height under the back tyre. */
function valid(hill: Hill, m?: Best): m is Best {
  return !!m && inGarage(m.bike) && Number.isFinite(m.x) && Math.abs(m.x) <= hill.width + 1 && Number.isFinite(m.s) && m.s >= 0 && m.s <= hill.length + 1 &&
    Number.isFinite(m.height) && m.height > 0 && m.height <= hill.rise &&
    (m.time === null || Number.isFinite(m.time) && m.time > 0 && m.time < 66 && m.height === hill.rise);
}

export class HillBook {
  /** For this visit only. Change the help on a hill without touching the settings for the roads. */
  help?: HelpLevel;
  private marks: Record<string, Best> = {};
  constructor(private store: () => Store = () => localStorage) { this.read(); }
  private read() {
    try {
      const saved = JSON.parse(this.store().getItem(KEY) ?? '{}');
      for (const h of HILLS) {
        const m = saved?.[h.id] as Best | undefined;
        if (!valid(h, m) || !higher(m, this.best(h))) continue;
        const { bike, x, s, height, time, ghost } = m;
        this.marks[h.id] = { bike, x, s, height, time, ghost: typeof ghost === 'string' && ghost.length < 110000 ? ghost : undefined };
      }
    } catch { /* A blocked or damaged book still works until this tab closes. */ }
  }
  best(hill: Hill): Best | null { return this.marks[hill.id] ?? null; }
  keep(hill: Hill, run: Mark, pack: () => string | null): boolean {
    this.read(); // the other player may have gone further in another window
    if (!valid(hill, run) || !higher(run, this.best(hill))) return false;
    const { bike, height, x, s, time } = run, mark: Best = { bike, height, x, s, time, ghost: pack() ?? undefined };
    this.marks[hill.id] = mark;
    try { this.store().setItem(KEY, JSON.stringify(this.marks)); }
    catch {
      try { this.store().setItem(KEY, JSON.stringify({ ...this.marks, [hill.id]: { ...mark, ghost: undefined } })); }
      catch { /* The flag will stand for this visit. */ }
    }
    return true;
  }
  reset() { this.help = undefined; this.marks = {}; try { this.store().removeItem(KEY); } catch { /* memory only */ } }
}

export class Round {
  readonly tries: Try[] = [];
  best: Try | null = null;
  next() { if (this.tries.length >= 3) { this.tries.length = 0; this.best = null; } }
  finish(bike: HillBike): Try {
    const { end, height, markX: x, markS: s } = bike;
    const ride: Try = { bike: bike.id, end: end ?? 'stuck', height, x, s, time: end === 'top' ? bike.time : null };
    this.tries.push(ride);
    if (higher(ride, this.best)) this.best = ride;
    return ride;
  }
}
