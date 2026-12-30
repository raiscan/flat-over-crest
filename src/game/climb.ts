/** Best height on each hill. A full store may cost us a ghost, never one of the roads. */
import { DownBook, type DownResult } from './downhill.ts';
import type { AudioFrame, HelpLevel, VehicleState } from '../contracts.ts';
import { clamp, smoothstep } from '../shared/mathx.ts';
import type { Bike } from '../shared/bikes.ts';
import { HILLS, room, shelf, solo, type Hill } from '../shared/climb.ts';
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
export interface Try extends Mark { end: End; /** Thrown off by the planks with the throttle open. */ planks?: boolean }
export type HillResult = DownResult | { hill: Hill; ride: Try; round: Round; record: boolean };
export interface Best extends Mark { ghost?: string }
interface Saved extends Best { earned?: Medal } // The preview kept medals beside the new mark.
const better = (a?: Medal | null, b?: Medal | null) => a === 'gold' || b === 'gold' ? 'gold' : a === 'silver' || b === 'silver' ? 'silver' : a === 'bronze' || b === 'bronze' ? 'bronze' : null;
const KEY = 'foc.v1.climb.2', OLD = 'foc.v1.climb', ASCENT = 'foc.v1.climb.cheese';
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const higher = (a: Mark, b?: Mark | null) => !b || (a.time !== null ? b.time === null || a.time < b.time : b.time === null && a.height > b.height);
export const ribbon = (hill: Hill, m: Mark): Medal | null => m.time !== null ? 'gold' : m.height >= hill.silver ? 'silver' : m.height >= hill.bronze ? 'bronze' : null;

/** Distance along one line can be much longer than up the middle. Only compare the height under the back tyre. */
function valid(hill: Hill, m?: Saved): m is Saved {
  if (!m || !Number.isFinite(m.s) || m.s < 0 || m.s > hill.length + 1 || !Number.isFinite(m.x)) return false;
  // Keep marks inside the old bounds too. The shelf now reaches further left at the top.
  const across = Math.abs(m.x) <= hill.width + 1 || hill.hill === 'rock' && Math.abs(m.x - shelf(m.s)) <= room(m.s) + 1;
  return across && inGarage(m.bike) && solo(m.bike) && Number.isFinite(m.height) && m.height > 0 && m.height <= hill.rise &&
    (m.time === null || Number.isFinite(m.time) && m.time > 0 && m.time < 66 && m.height === hill.rise);
}

export class HillBook {
  /** For this visit only. Change the help on a hill without touching the settings for the roads. */
  help?: HelpLevel;
  private marks: Record<string, Best> = {};
  private prizes: Record<string, Medal | null> = {};
  readonly down: DownBook;
  constructor(private store: () => Store = () => localStorage) { this.down = new DownBook(store); this.read(); }
  private load(key: string) {
    try { return JSON.parse(this.store().getItem(key) ?? 'null'); }
    catch { return null; } // A damaged book needn't hide the others.
  }
  private read() {
    const saved = this.load(KEY), old = this.load(OLD), ascent = this.load(ASCENT);
    for (const h of HILLS) {
      // The old page can still write both books. Take only the medals, never a flag or film.
      for (const past of [old?.[h.id], h.hill === 'cheese' ? ascent : null]) {
        if (valid(h, past)) this.prizes[h.id] = better(this.prizes[h.id], better(ribbon(h, past), past.earned));
      }
      const m = saved?.[h.id];
      if (valid(h, m) && higher(m, this.best(h))) {
        const { bike, x, s, height, time, ghost } = m;
        this.marks[h.id] = { bike, x, s, height, time, ghost: typeof ghost === 'string' && ghost.length < 110000 ? ghost : undefined };
      }
      if (h.hill === 'cheese' && this.medal(h) === 'gold') this.down.unlock();
    }
  }
  best(hill: Hill): Best | null { return this.marks[hill.id] ?? null; }
  medal(hill: Hill): Medal | null {
    const m = this.best(hill);
    return better(this.prizes[hill.id], m && ribbon(hill, m));
  }
  keep(hill: Hill, run: Mark, pack: () => string | null): boolean {
    this.read(); // the other player may have gone further in another window
    if (!valid(hill, run) || !higher(run, this.best(hill))) return false;
    const { bike, height, x, s, time } = run, mark: Best = { bike, height, x, s, time, ghost: pack() ?? undefined };
    if (hill.hill === 'cheese' && time !== null) this.down.unlock();
    const all = this.marks; all[hill.id] = mark;
    // No room? Leave out this film, then every film. The marks themselves are tiny.
    for (const book of [all, { ...all, [hill.id]: { ...mark, ghost: undefined } }, Object.fromEntries(Object.entries(all).map(([id, m]) => [id, { ...m, ghost: undefined }]))])
      try { this.store().setItem(KEY, JSON.stringify(book)); break; } catch { /* The flag will stand for this visit. */ }
    return true;
  }
  reset() {
    this.down.reset(); this.help = undefined; this.marks = {}; this.prizes = {};
    for (const key of [KEY, OLD, ASCENT]) try { this.store().removeItem(key); } catch { /* memory only */ }
  }
}

export class Round {
  readonly tries: Try[] = [];
  best: Try | null = null;
  next() { if (this.tries.length >= 3) { this.tries.length = 0; this.best = null; } }
  finish(bike: HillBike): Try {
    const { end, height, markX: x, markS: s } = bike;
    const ride: Try = { bike: bike.id, end: end ?? 'stuck', height, x, s, time: end === 'top' ? bike.time : null, planks: end === 'back' && bike.rearing };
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
