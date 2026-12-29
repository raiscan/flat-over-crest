/**
 * Two players in one house: what they tell each other, and the rules of the table they sit at.
 *
 * One computer serves the game (tools/lan.ts) and keeps the table; both computers, that one too, are guests. A guest sends what it wants
 * (`FromGuest`), the table answers everybody with its whole state (`ToGuest`): there is nothing to get out of step. Where the cars are goes
 * past the table, straight from one guest to the other, as bare numbers (see wire.ts).
 *
 * lobby --both ready, a stage is chosen--> loading --both have the stage--> race (starts at `go`, on the table's clock) --both home--> lobby
 */
import type { CarId, CoDriverId, Fit, HornKind, Livery, Settings, SimEvent, StageSpec } from '../contracts.ts';

/** what the other computer needs to show somebody's car */
export interface Entry { /** can turn a stage round */ ways?: true; car: CarId; livery: Livery; metal: Settings['metal']; tyres: Fit['tyres']; horn: HornKind; /** the option "Real cars"; a page from before it says nothing */ real?: boolean; /** the co-driver, for a machine on which one sees them; the same goes for this */ mate?: CoDriverId }
export interface Seat {
  entry: Entry;
  /** false while the line is broken; the seat is kept for a while */
  here: boolean;
  ready: boolean;
  /** the stage stands on this computer */
  loaded: boolean;
  /** seconds, once over the line in the race that was started last */
  time: number | null;
  /** gave up, or came too late for that race */
  out: boolean;
}
export interface Table {
  seats: [Seat | null, Seat | null];
  stage: StageSpec | null;
  /** who has picked it: their option decides how real the cars are, for both (`realAt`) */ by: Side;
  phase: 'lobby' | 'loading' | 'race';
  /** both cars as they stood when the race that was started last began: whatever is picked after that is for the next one, on both computers */
  cars: [Entry, Entry] | null;
  /** counts the races; what belongs to an older one is ignored */
  race: number;
  /** the moment the lights turn green, milliseconds on the table's clock; 0 = not yet */
  go: number;
  wins: [number, number];
}
export type Side = 0 | 1;
/** both drive real cars: whoever picked the stage has them on, and the other one's page knows what that is */
export const realAt = ({ seats, by }: Table, cars = seats.map(s => s && s.entry)): boolean => !!cars[by]?.real && cars.every(c => !c || c.real !== undefined);

export type FromGuest =
  | { t: 'hello'; key: string; entry: Entry }
  | { t: 'entry'; entry: Entry }
  | { t: 'stage'; spec: StageSpec }
  | { t: 'ready'; on: boolean }
  | { t: 'loaded'; race: number }
  | { t: 'done'; race: number; time: number }
  | { t: 'out'; race: number }
  /** a knock, a gear change, a splash: handed to the other one as it is */
  | { t: 'event'; race: number; event: SimEvent }
  | { t: 'ping'; at: number };
export type ToGuest =
  | { t: 'table'; you: Side; table: Table }
  /** both seats are taken */
  | { t: 'full' }
  | { t: 'event'; race: number; event: SimEvent }
  | { t: 'pong'; at: number; now: number };

/** from "both have the stage" to the green lights, ms: a look round, then five lights */
export const LEAD = 7600;
/** the line is closed because the same guest has come in by another one */
export const TAKEN = 4001;
/** how long a seat waits for somebody whose line broke, ms */
export const PATIENCE = 12000;
/** how long the one who has the stage waits for the other one to have it too, ms */
export const SLOWEST = 90000;

export class TableHost {
  readonly table: Table = { seats: [null, null], stage: null, by: 0, phase: 'lobby', cars: null, race: 0, go: 0, wins: [0, 0] };
  private keys = ['', ''];
  private gone = [0, 0];
  /** since when somebody has the stage and waits; 0 = nobody does */
  private waiting = 0;
  constructor(private readonly now: () => number, private readonly tell: (side: Side, message: ToGuest) => void, private readonly lead = LEAD) {}

  /** a seat for a newcomer, or their old one back; -1 when there is none */
  enter(key: string, entry: Entry): Side | -1 {
    const { seats } = this.table;
    let side = seats.findIndex((s, i) => s && this.keys[i] === key);
    if (side < 0) side = seats.findIndex(s => !s);
    if (side < 0) return -1;
    const old = seats[side];
    if (old) { old.here = true; old.entry = entry; }
    else {
      seats[side] = { entry, here: true, ready: false, loaded: false, time: null, out: true };
      this.table.wins = [0, 0];
    }
    this.keys[side] = key;
    this.tellAll();
    return side as Side;
  }

  hear(side: Side, m: FromGuest): void {
    const t = this.table, seat = t.seats[side];
    if (!seat) return;
    switch (m.t) {
      case 'ping': this.tell(side, { t: 'pong', at: m.at, now: this.now() }); return;
      case 'event': if (m.race === t.race && t.seats[1 - side]?.here) this.tell((1 - side) as Side, m); return;
      case 'entry': seat.entry = m.entry; break;
      case 'stage': if (t.phase !== 'lobby') return; t.stage = m.spec; t.by = side; for (const s of t.seats) if (s && s !== seat) s.ready = false; break;
      case 'ready': if (t.phase !== 'lobby') return; seat.ready = m.on; break;
      case 'loaded': if (m.race !== t.race || t.phase !== 'loading') return; seat.loaded = true; this.waiting ||= this.now(); break;
      case 'done': if (m.race !== t.race || t.phase !== 'race' || seat.out || seat.time !== null || !Number.isFinite(m.time)) return; seat.time = m.time; break;
      case 'out': if (m.race !== t.race || t.phase === 'lobby' || seat.out) return; seat.out = true; break;
      default: return;
    }
    this.settle();
    this.tellAll();
  }

  /** tells everybody how things stand */
  refresh(): void { this.tellAll(); }

  /** the line to this guest broke */
  lost(side: Side): void {
    const seat = this.table.seats[side];
    if (!seat || !seat.here) return;
    seat.here = false; seat.ready = false; this.gone[side] = this.now();
    this.settle();
    this.tellAll();
  }
  /** they said goodbye */
  leave(side: Side): void {
    if (!this.table.seats[side]) return;
    this.clear(side);
    this.settle();
    this.tellAll();
  }
  /** now and then: a seat that stayed empty too long is free again, and nobody waits for ever for a stage that does not get ready */
  tick(): void {
    const { table: t } = this; let changed = false;
    if (t.phase === 'loading' && this.waiting && this.now() - this.waiting > SLOWEST) { for (const s of t.seats) if (s && !s.loaded) s.out = true; changed = true; }
    for (const side of [0, 1] as const) {
      const seat = this.table.seats[side];
      if (seat && !seat.here && this.now() - this.gone[side] > PATIENCE) { this.clear(side); changed = true; }
    }
    if (changed) { this.settle(); this.tellAll(); }
  }

  private clear(side: Side): void {
    this.table.seats[side] = null; this.keys[side] = ''; if (this.table.by === side) this.table.by = (1 - side) as Side;
    if (this.table.seats.every(s => !s)) { this.table.stage = null; this.table.phase = 'lobby'; this.table.go = 0; this.table.wins = [0, 0]; }
  }

  private settle(): void {
    const t = this.table, [a, b] = t.seats;
    if (t.phase === 'lobby' && a?.ready && b?.ready && t.stage) {
      if (t.stage.back && (!a.entry.ways || !b.entry.ways)) { a.ready = b.ready = false; return; }
      t.phase = 'loading'; t.race++; t.go = this.waiting = 0; t.cars = [a.entry, b.entry];
      for (const s of [a, b]) { s.ready = s.loaded = s.out = false; s.time = null; }
    }
    if (t.phase === 'loading') {
      if (!a || !b || a.out || b.out) { t.phase = 'lobby'; for (const s of [a, b]) if (s) s.out = true; }
      else if (a.loaded && b.loaded) { t.phase = 'race'; t.go = this.now() + this.lead; }
    }
    // the race goes on for as long as somebody is still driving
    if (t.phase === 'race' && [a, b].every(s => !s || s.out || s.time !== null)) {
      t.phase = 'lobby';
      const won = winner(t); if (won !== null) t.wins[won]++;
    }
  }

  private tellAll(): void {
    for (const side of [0, 1] as const) if (this.table.seats[side]?.here) this.tell(side, { t: 'table', you: side, table: this.table });
  }
}

/** who won the race that was driven last; null while it is open, for a dead heat, and when nobody got home */
export function winner(t: Table): Side | null {
  const [a, b] = t.seats.map(s => s && !s.out && s.time !== null ? s.time : Infinity);
  const open = t.seats.some(s => s && !s.out && s.time === null);
  return open || a === b ? null : a < b ? 0 : 1;
}
