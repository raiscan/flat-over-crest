/** The shed keeps its own times and its own keys. Even a full shed must never evict a ghost from the record book. */
import { SHED, type ShedCar } from '../contracts.ts';
import { DEEDS, type Deed } from '../shared/shed.ts';

const KEY = 'foc.v1.shed';
type Book = { v: 1; cars: ShedCar[]; knocks: number; splashes: number; times: Record<string, number> };
const empty = (): Book => ({ v: 1, cars: [], knocks: 0, splashes: 0, times: {} });
const whole = (n: number, max: number) => Number.isInteger(n) && n >= 0 && n <= max;
function read(text: string | null): Book {
  if (text) try {
    const b: Book = JSON.parse(text);
    if (b?.v === 1 && Array.isArray(b.cars) && b.cars.every(c => SHED.includes(c)) && whole(b.knocks, 30) && whole(b.splashes, 5) &&
      b.times && typeof b.times === 'object' && !Array.isArray(b.times) && Object.values(b.times).every(t => t > 0 && Number.isFinite(t))) return b;
  } catch { /* Start again. */ }
  return empty();
}

export class Shed {
  private book = empty();
  private known: string | null = null;
  /** What happened on this run, for the figures and the pulling off of sheets at the finish. */
  readonly counts = new Map<string, number>();
  readonly fresh: ShedCar[] = [];
  constructor(private readonly storage: () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = () => localStorage) { this.look(); }

  /** Also before each write, in case somebody has the game open twice. */
  look(): void {
    try {
      const text = this.storage().getItem(KEY); if (text === this.known) return;
      this.book = read(text); this.known = text;
    } catch { /* Keep playing with the book in memory. */ }
  }
  private save(): void {
    try { const text = JSON.stringify(this.book); this.storage().setItem(KEY, text); this.known = text; } catch { /* For this visit only, then. */ }
  }
  reset(): void {
    this.book = empty(); this.begin();
    try { this.storage().removeItem(KEY); this.known = null; } catch { /* as above */ }
  }
  begin(): void { this.counts.clear(); this.fresh.length = 0; }
  has(id: ShedCar): boolean { return id === 'runnerbean' || this.book.cars.includes(id); }
  get knocks(): number { return this.book.knocks; }
  get splashes(): number { return this.book.splashes; }

  /** The Cheat button. Once a machine is yours, how you got it is nobody's business. */
  open(id: ShedCar | 'all'): boolean {
    this.look();
    const more = SHED.filter(c => (id === 'all' || c === id) && !this.has(c));
    if (!more.length) return false;
    this.book.cars.push(...more); this.save(); return true;
  }

  /** A deed done on the road. A row of fence posts can all go at once. */
  deed(what: Deed, n = 1): ShedCar | null {
    const id = DEEDS[what]; if (!Number.isSafeInteger(n) || n < 1) return null;
    this.look(); if (this.has(id)) return null;
    if (what === 'knocks' || what === 'splashes') {
      const goal = what === 'knocks' ? 30 : 5;
      this.book[what] = Math.min(goal, this.book[what] + n);
      if (this.book[what] < goal) { this.save(); return null; }
    }
    this.book.cars.push(id); this.fresh.push(id); this.save(); return id;
  }
  count(word: string, by = 1): number {
    const n = (this.counts.get(word) ?? 0) + by; this.counts.set(word, n); return n;
  }
  /** Seconds for this machine alone. With a time, keep it if it is better and tell what stood there before. */
  best(id: ShedCar, road: string, time?: number): number | null {
    this.look();
    const key = id + '/' + road, old = this.book.times[key] ?? null;
    if (time !== undefined && time > 0 && Number.isFinite(time) && (old === null || time < old)) { this.book.times[key] = time; this.save(); }
    return old;
  }
}
