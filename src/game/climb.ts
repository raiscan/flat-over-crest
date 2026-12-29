/** Best height on each hill. A full store may cost us a ghost, never one of the roads. */
import { DownBook, type DownResult } from './downhill.ts';
import type { AudioFrame, HelpLevel, VehicleState } from '../contracts.ts';
import { clamp, smoothstep } from '../shared/mathx.ts';
import type { Bike } from '../shared/bikes.ts';
import { HILLS, solo, type Hill } from '../shared/climb.ts';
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
export type HillResult = DownResult | { hill: Hill; ride: Try; round: Round; record: boolean };
export interface Best extends Mark { ghost?: string }
interface Saved extends Best { face?: number; earned?: Medal }
/** A record belongs to one edition of the hill. A medal belongs to the rider. */
const faces: Partial<Record<Hill['hill'], number>> = { sand: 2, grass: 2, rock: 2 };
const better = (a?: Medal | null, b?: Medal | null) => a === 'gold' || b === 'gold' ? 'gold' : a === 'silver' || b === 'silver' ? 'silver' : a === 'bronze' || b === 'bronze' ? 'bronze' : null;
const KEY = 'foc.v1.climb', ASCENT = 'foc.v1.climb.cheese';
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const higher = (a: Mark, b?: Mark | null) => !b || (a.time !== null ? b.time === null || a.time < b.time : b.time === null && a.height > b.height);
export const ribbon = (hill: Hill, m: Mark): Medal | null => m.time !== null ? 'gold' : m.height >= hill.silver ? 'silver' : m.height >= hill.bronze ? 'bronze' : null;

/** Distance along one line can be much longer than up the middle. Only compare the height under the back tyre. */
function valid(hill: Hill, m?: Saved): m is Saved {
  return !!m && inGarage(m.bike) && solo(m.bike) && Number.isFinite(m.x) && Math.abs(m.x) <= hill.width + 1 && Number.isFinite(m.s) && m.s >= 0 && m.s <= hill.length + 1 &&
    Number.isFinite(m.height) && m.height > 0 && m.height <= hill.rise &&
    (m.time === null || Number.isFinite(m.time) && m.time > 0 && m.time < 66 && m.height === hill.rise);
}

export class HillBook {
  /** For this visit only. Change the help on a hill without touching the settings for the roads. */
  help?: HelpLevel;
  private marks: Record<string, Saved> = {};
  private cheese: Saved | null = null;
  readonly down: DownBook;
  constructor(private store: () => Store = () => localStorage) { this.down = new DownBook(store); this.read(); }
  private load(key: string) {
    try { return JSON.parse(this.store().getItem(key) ?? 'null'); }
    catch { return null; } // A damaged book needn't hide the others.
  }
  private read() {
    const saved = this.load(KEY), ascent = this.load(ASCENT);
    for (const h of HILLS) {
      const separate = h.hill === 'cheese' && valid(h, ascent);
      const m = separate ? ascent : saved?.[h.id];
      if (!valid(h, m)) continue;
      const here = this.entry(h), { bike, x, s, height, time, ghost, face, earned } = m;
      const current = face === faces[h.hill], medal = better(this.medal(h), better(ribbon(h, m), earned));
      if (h.hill === 'cheese' && medal === 'gold') this.down.unlock();
      if (here && here.face === faces[h.hill] && (!current || !higher(m, here))) {
        if (medal !== ribbon(h, here)) here.earned = medal ?? undefined;
        continue;
      }
      const mark: Saved = { bike, x, s, height, time, face, ghost: current && typeof ghost === 'string' && ghost.length < 110000 ? ghost : undefined };
      if (medal !== ribbon(h, mark)) mark.earned = medal ?? undefined;
      if (h.hill === 'cheese') {
        this.cheese = mark;
        // Rescue the fourth flag before a page with three hills rewrites its book.
        if (!separate) this.writeAscent(mark);
      } else this.marks[h.id] = mark;
    }
  }
  private writeAscent(mark: Best) {
    for (const saved of [mark, { ...mark, ghost: undefined }])
      try { this.store().setItem(ASCENT, JSON.stringify(saved)); break; } catch { /* Keep the flag in memory. */ }
  }
  private entry(hill: Hill) { return hill.hill === 'cheese' ? this.cheese : this.marks[hill.id] ?? null; }
  best(hill: Hill): Best | null {
    const mark = this.entry(hill);
    return mark && mark.face === faces[hill.hill] ? mark : null;
  }
  medal(hill: Hill): Medal | null {
    const m = this.entry(hill);
    return m && better(ribbon(hill, m), m.earned);
  }
  keep(hill: Hill, run: Mark, pack: () => string | null): boolean {
    this.read(); // the other player may have gone further in another window
    if (!valid(hill, run) || !higher(run, this.best(hill))) return false;
    const { bike, height, x, s, time } = run, mark: Saved = { bike, height, x, s, time, face: faces[hill.hill], ghost: pack() ?? undefined };
    const medal = ribbon(hill, run), earned = better(this.medal(hill), medal);
    if (earned && earned !== medal) mark.earned = earned;
    if (hill.hill === 'cheese') { this.cheese = mark; this.writeAscent(mark); return true; }
    const all = this.marks; all[hill.id] = mark;
    // No room? Leave out this film, then every film. The marks themselves are tiny.
    for (const book of [all, { ...all, [hill.id]: { ...mark, ghost: undefined } }, Object.fromEntries(Object.entries(all).map(([id, m]) => [id, { ...m, ghost: undefined }]))])
      try { this.store().setItem(KEY, JSON.stringify(book)); break; } catch { /* The flag will stand for this visit. */ }
    return true;
  }
  reset() {
    this.down.reset(); this.help = undefined; this.marks = {}; this.cheese = null;
    for (const key of [KEY, ASCENT]) try { this.store().removeItem(key); } catch { /* memory only */ }
  }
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

/** A few voices on the run-up. By the lip the whole bank is shouting. Give them a jump as each sign goes by. */
export function crowd(frame: Pick<AudioFrame, 'crowdDistance' | 'crowd'>, hill: Hill, car: VehicleState, answer: number, feet: boolean) {
  const t = car.shed?.[1] ?? 0, height = Math.max(0, car.pos[1]);
  const at = clamp(height / hill.rise, 0, 1), spacing = feet ? 30 * .3048 : 10;
  const passed = height >= spacing && height % spacing < Math.max(1.25, car.speed * .28);
  const cheer = t < 0 ? t > -3.2 : t > 0 ? t < .86 || t > 2.35 && t < 3.14 : passed || at > .93;
  const swell = t > 0 ? (1 - smoothstep(1, 5.8, t)) * .14 : .32 * at + .27 * at * at;
  frame.crowdDistance = Math.min(frame.crowdDistance, 13 - at * 9);
  frame.crowd = .24 + .13 * clamp(car.speed / 12, 0, 1) + swell + Math.max(cheer ? .15 : 0, .26 * answer);
  return cheer;
}
