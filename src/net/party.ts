/**
 * The table at which those meet who drive together: what they tell each other, and the rules.
 *
 * The host's own game keeps it (host.ts), and the host sits at it like everybody else, on the first seat. A guest sends what it wants (`FromGuest`), the
 * table answers everybody with its whole state (`ToGuest`): there is nothing to get out of step. Where the cars are goes past the table, as bare numbers (wire.ts).
 * Nothing here is ever words for the screen: names, roads and cars travel as numbers and short names out of our own lists (proper.ts looks at all of it).
 *
 * lobby --all ready, a road is chosen--> loading --all have the road--> race (starts at `go`, on the host's clock) --all home--> lobby
 */
import type { CarId, CoDriverId, Fit, HornKind, Livery, Settings, SimEvent } from '../contracts.ts';
import { NAMES } from '../shared/names.ts';
import type { Road } from './road.ts';

/** open for now; what goes over the line has room for `MOST` */
export const SEATS = 2, MOST = 10;
/** what the other computers need to show somebody's car */
export interface Entry { car: CarId; livery: Livery; metal: Settings['metal']; tyres: Fit['tyres']; horn: HornKind; /** the co-driver, for a machine on which one sees them */ mate?: CoDriverId }
export interface Seat {
  name: number;
  entry: Entry;
  /** false while the line is broken; the seat is kept for a while */
  here: boolean;
  ready: boolean;
  /** the road stands on this computer */
  loaded: boolean;
  /** seconds, once over the line in the race that was started last */
  time: number | null;
  /** gave up, came too late, or was not there yet */
  out: boolean;
  wins: number;
}
export interface Party {
  /** the host first; null: free */
  seats: (Seat | null)[];
  road: Road | null;
  /** the host's "Real cars" counts for all */ real: boolean;
  phase: 'lobby' | 'loading' | 'race';
  /** all cars as they stood when the race that was started last began: whatever is picked after that is for the next one, on every computer */
  cars: (Entry | null)[] | null;
  /** counts the races; what belongs to an older one is ignored */
  race: number;
  /** the moment the lights turn green, milliseconds on the host's clock; 0 = not yet */
  go: number;
}

export interface Hello { t: 'hello'; key: string; /** see shared/build.ts */ build: string; name: number; entry: Entry }
export type FromGuest =
  | Hello
  | { t: 'entry'; entry: Entry }
  /** these two only from the host */
  | { t: 'road'; road: Road }
  | { t: 'real'; on: boolean }
  | { t: 'ready'; on: boolean }
  | { t: 'loaded'; race: number }
  | { t: 'done'; race: number; time: number }
  | { t: 'out'; race: number }
  /** a knock, a gear change, a splash: handed to the others as it is */
  | { t: 'event'; race: number; event: SimEvent }
  | { t: 'ping'; at: number }
  | { t: 'bye' };
export type ToGuest =
  | { t: 'party'; you: number; party: Party }
  /** no seat: another build (theirs is told), or all are taken */
  | { t: 'no'; why: 'build' | 'full'; build: string }
  | { t: 'event'; race: number; from: number; event: SimEvent }
  | { t: 'pong'; at: number; now: number }
  /** the same guest has come in by another line */
  | { t: 'taken' }
  /** the host closes the table */
  | { t: 'gone' };

/** from "all have the road" to the green lights, ms: a look round, then five lights */
export const LEAD = 7600;
/** how long a seat waits for somebody whose line broke, ms */
export const PATIENCE = 12000;
/** how long those who have the road wait for the others to have it too, ms */
export const SLOWEST = 90000;

export class PartyHost {
  readonly party: Party;
  private readonly keys: string[];
  private readonly gone: number[];
  /** what the host wants; it counts from the next race on */
  private real = false;
  /** since when somebody has the road and waits; 0 = nobody does */
  private waiting = 0;
  constructor(private readonly now: () => number, private readonly tell: (seat: number, message: ToGuest) => void, private readonly build: string, seats = SEATS, private readonly lead = LEAD) {
    this.party = { seats: Array(seats).fill(null), road: null, real: false, phase: 'lobby', cars: null, race: 0, go: 0 }; this.keys = Array(seats).fill(''); this.gone = Array(seats).fill(0);
  }

  /** a seat for a newcomer, or their old one back; the first to come is the host. `sit`: is told which, before everybody hears of it */
  enter({ key, build, name, entry }: Hello, sit: (at: number) => void = () => {}): number | 'build' | 'full' {
    if (!build || build !== this.build) return 'build';
    const { seats } = this.party; let at = seats.findIndex((s, i) => s && this.keys[i] === key); if (at < 0) at = seats.findIndex(s => !s); if (at < 0) return 'full';
    const old = seats[at];
    if (old) { old.here = true; old.entry = entry; }
    else {
      while (seats.some(s => s?.name === name)) name = (name + 1) % NAMES;
      seats[at] = { name, entry, here: true, ready: false, loaded: false, time: null, out: true, wins: 0 }; for (const s of seats) if (s) s.wins = 0;
    }
    this.keys[at] = key; sit(at); this.tellAll(); return at;
  }

  hear(at: number, m: FromGuest): void {
    const p = this.party, seat = p.seats[at]; if (!seat) return;
    switch (m.t) {
      case 'ping': this.tell(at, { t: 'pong', at: m.at, now: this.now() }); return;
      case 'event': if (m.race === p.race) p.seats.forEach((s, i) => { if (s?.here && i !== at) this.tell(i, { ...m, from: at }); }); return;
      case 'bye': this.leave(at); return;
      case 'entry': seat.entry = m.entry; break;
      case 'road': if (at || p.phase !== 'lobby') return; p.road = m.road; for (const s of p.seats) if (s && s !== seat) s.ready = false; break;
      case 'real': if (at) return; this.real = m.on; break;
      case 'ready': if (p.phase !== 'lobby') return; seat.ready = m.on; break;
      case 'loaded': if (m.race !== p.race || p.phase !== 'loading') return; seat.loaded = true; this.waiting ||= this.now(); break;
      case 'done': if (m.race !== p.race || p.phase !== 'race' || seat.out || seat.time !== null || !Number.isFinite(m.time)) return; seat.time = m.time; break;
      case 'out': if (m.race !== p.race || p.phase === 'lobby' || seat.out) return; seat.out = true; break;
      default: return;
    }
    this.settle(); this.tellAll();
  }

  /** the line to this guest broke. The host's own cannot */
  lost(at: number): void {
    const seat = this.party.seats[at]; if (!at || !seat?.here) return;
    seat.here = seat.ready = false; this.gone[at] = this.now(); this.settle(); this.tellAll();
  }
  /** they said goodbye; without the host there is no table */
  leave(at: number): void {
    if (!at) { this.party.seats.forEach((s, i) => { if (s?.here && i) this.tell(i, { t: 'gone' }); }); return; }
    if (!this.party.seats[at]) return; this.clear(at); this.settle(); this.tellAll();
  }
  /** now and then: a seat that stayed empty too long is free again, and nobody waits for ever for a road that does not get ready */
  tick(): void {
    const p = this.party; let changed = false;
    if (p.phase === 'loading' && this.waiting && this.now() - this.waiting > SLOWEST) { for (const s of p.seats) if (s && !s.loaded) s.out = true; changed = true; }
    p.seats.forEach((s, i) => { if (s && !s.here && this.now() - this.gone[i]! > PATIENCE) { this.clear(i); changed = true; } });
    if (changed) { this.settle(); this.tellAll(); }
  }

  private clear(at: number): void { const { seats, cars } = this.party; seats[at] = null; this.keys[at] = ''; if (cars) cars[at] = null; /* whoever comes next was not in that race */ }

  private settle(): void {
    const p = this.party, all = p.seats.filter(s => s !== null);
    if (p.phase === 'lobby') p.real = this.real;
    if (p.phase === 'lobby' && all.length > 1 && all.every(s => s.ready) && p.road) {
      p.phase = 'loading'; p.race++; p.go = this.waiting = 0; p.cars = p.seats.map(s => s && s.entry);
      for (const s of all) { s.ready = s.loaded = s.out = false; s.time = null; }
    }
    if (p.phase === 'loading') {
      const on = all.filter(s => !s.out);
      if (on.length < 2) { p.phase = 'lobby'; p.real = this.real; for (const s of all) s.out = true; }
      else if (on.every(s => s.loaded)) { p.phase = 'race'; p.go = this.now() + this.lead; }
    }
    // the race goes on for as long as somebody is still driving
    if (p.phase === 'race' && all.every(s => s.out || s.time !== null)) { p.phase = 'lobby'; p.real = this.real; const won = first(p); if (won !== null) p.seats[won]!.wins++; }
  }

  private tellAll(): void { this.party.seats.forEach((s, i) => { if (s?.here) this.tell(i, { t: 'party', you: i, party: this.party }); }); }
}

/** who won the race that was driven last; null while it is open, for a dead heat, and when nobody got home */
export function first({ seats }: Party): number | null {
  if (seats.some(s => s && !s.out && s.time === null)) return null;
  const times = seats.map(s => s && !s.out && s.time !== null ? s.time : Infinity), best = Math.min(...times);
  return best < Infinity && times.filter(t => t === best).length === 1 ? times.indexOf(best) : null;
}
