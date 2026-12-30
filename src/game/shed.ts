/** The shed keeps its own times and its own keys. Even a full shed must never evict a ghost from the record book. */
import { CARS, Hit, SHED, Surface, type CarId, type Controls, type GarageBike, type ShedCar, type SimEvent, type VehicleState } from '../contracts.ts';
import { BACKWARDS, DEEDS, FIELD, FLAT, KNOCKS, SPLASHES, TOOTS, type Deed } from '../shared/shed.ts';
import type { Monster } from '../shared/monsters.ts';
import { Flight } from './roses.ts';

const KEY = 'foc.v1.shed';
export type Rose = 1 | 2 | 3 | 'again' | 'cheer';
type Roses = { trucks: string[]; cheat?: true; seen?: true };
/** `cars` and `tried` may name machines that are not in the shed (any more): the motorbikes that moved to the garage, or one from a newer version. They stay in the book, and whoever had such a bike still has it. */
type Book = { v: 1; cars: string[]; last?: CarId; tried?: string[]; roses?: Roses; knocks: number; splashes: number; times: Record<string, number> };
const empty = (): Book => ({ v: 1, cars: [], knocks: 0, splashes: 0, times: {} });
const whole = (n: number, max: number) => Number.isInteger(n) && n >= 0 && n <= max;
const name = (c: unknown) => typeof c === 'string' && /^[a-z]{2,24}$/.test(c);
function read(text: string | null): Book | null {
  if (text) try {
    const b: Book = JSON.parse(text);
    if (b?.v === 1 && (b.last === undefined || CARS.includes(b.last) || name(b.last)) && Array.isArray(b.cars) && b.cars.every(name) &&
      (!('tried' in b) || Array.isArray(b.tried) && b.tried.every(name)) && whole(b.knocks, KNOCKS) && whole(b.splashes, SPLASHES) &&
      b.times && typeof b.times === 'object' && !Array.isArray(b.times) && Object.values(b.times).every(t => t > 0 && Number.isFinite(t))) {
      // The new leaf is optional. A torn corner must never cost anyone their old keys.
      const r = b.roses;
      if (!Array.isArray(r?.trucks)) delete b.roses;
      else {
        r.trucks = [...new Set(r.trucks.filter(t => typeof t === 'string' && /^[a-z][a-z0-9-]{1,31}\/[a-z][a-z0-9-]{1,31}$/.test(t)))];
        if (r.cheat !== true || !r.trucks.length) delete r.cheat;
        if (r.seen !== true || !(r.cheat || r.trucks.length >= 3)) delete r.seen;
      }
      return b;
    }
  } catch { /* Start again. */ }
  return null;
}

/** Things that go over when a car drives into them. */
const LIGHT = new Set<number>([Hit.Fence, Hit.Post, Hit.Bale, Hit.Pole, Hit.Bush, Hit.Block]);
const planted = (w: VehicleState['wheels'][number]) => w.contact;
const grass = (w: VehicleState['wheels'][number]): boolean => w.contact && w.surface === Surface.Grass;
export class Shed {
  private book = empty();
  private known: string | null = null;
  /** What happened on this run, for the figures and the pulling off of sheets at the finish. */
  readonly counts = new Map<string, number>();
  readonly fresh: ShedCar[] = [];
  readonly flight = new Flight();
  constructor(private readonly storage: () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = () => localStorage) { this.look(); }

  /** Also before each write, in case somebody has the game open twice. */
  look(change?: Pick<StorageEvent, 'key' | 'newValue'>): boolean {
    if (change?.key && change.key !== KEY) return false;
    const wiped = change?.newValue === null;
    if (wiped) { this.known = null; this.book = empty(); this.begin(); }
    try {
      const text = this.storage().getItem(KEY); if (text === this.known) return wiped;
      const local = this.book, from = read(text);
      this.known = text; this.book = from ?? empty();
      if (!from) return true;
      // Two simultaneous writers can both have read the same book. Put any missing keys and better times back.
      let missing = false;
      for (const id of local.cars) if (!from.cars.includes(id)) { from.cars.push(id); missing = true; }
      for (const id of local.tried ?? []) if (!from.tried?.includes(id)) { (from.tried ??= []).push(id); missing = true; }
      if (local.roses) {
        const r = from.roses ??= { trucks: [] };
        for (const id of local.roses.trucks) if (!r.trucks.includes(id)) { r.trucks.push(id); missing = true; }
        for (const k of ['cheat', 'seen'] as const) if (local.roses[k] && !r[k]) { r[k] = true; missing = true; }
      }
      for (const k of ['knocks', 'splashes'] as const) if (from[k] < local[k]) { from[k] = local[k]; missing = true; }
      for (const [key, time] of Object.entries(local.times)) if (time < (from.times[key] ?? Infinity)) { from.times[key] = time; missing = true; }
      if (missing) this.save();
      return true;
    } catch { return wiped; } // keep playing with the book in memory
  }
  /** somebody only tries a car (`lend` in index.ts): the book stays as it is */ trying = false;
  private save(): void {
    if (this.trying) return;
    try { const text = JSON.stringify(this.book); this.storage().setItem(KEY, text); this.known = text; } catch { /* For this visit only, then. */ }
  }
  reset(): void {
    this.book = empty(); this.begin();
    try { this.storage().removeItem(KEY); this.known = null; } catch { /* as above */ }
  }
  private still = 0; private rolling = 0;
  private wet = -1; private landed = -1;
  begin(): void { this.rose = undefined; this.counts.clear(); this.fresh.length = 0; this.wet = this.landed = -1; this.stops = this.rounding = this.whirl = this.back = this.field = 0; this.moved(); }
  moved(): void { this.offAgain = false; this.still = this.rolling = 0; this.flight.reset(); }

  /** One line for this drive. The flowers themselves are kept even if the run is abandoned. */
  rose?: Rose;
  get roses(): number { return Math.min(3, this.book.roses?.trucks.length ?? 0); }
  get won(): boolean { return this.roses === 3 || !!this.book.roses?.cheat; }
  get pending(): boolean { return this.won && !this.book.roses?.seen; }
  catchRose(frame: Monster, body: string): Rose {
    this.look(); if (this.trying || this.won) return 'cheer';
    const id = frame + '/' + body, { trucks } = this.book.roses ??= { trucks: [] };
    if (trucks.includes(id)) return 'again';
    trucks.push(id); this.save();
    return trucks.length === 1 ? 1 : trucks.length === 2 ? 2 : 3;
  }
  cheatRose(): boolean {
    this.look(); if (this.trying || !this.roses || this.won) return false;
    this.book.roses!.cheat = true; this.save(); return true;
  }
  uncover(): void {
    this.look(); if (this.trying || !this.pending) return;
    this.book.roses!.seen = true; this.save();
  }

  coast(dt: number, rolling: boolean): ShedCar | null {
    if (this.has('secondwind')) return null;
    this.rolling = rolling ? this.rolling + dt : 0;
    return this.rolling >= 10 - 1e-8 ? this.deed('coast') : null;
  }

  /** In driving time. A pause, a replay and the wait for the lights cannot help. */
  rest(dt: number, stopped: boolean, hands: Controls): ShedCar | null {
    if (this.has('potato')) return null;
    this.still = stopped && hands.throttle < .05 && hands.brake < .05 && !hands.handbrake && !hands.aero && Math.abs(hands.steer) < .1 ? this.still + dt : 0;
    return this.still >= 10 ? this.deed('nap') : null;
  }

  /** Radians turned lately. A hairpin is forgotten before the next one comes; a spin is not. */
  private whirl = 0;
  turned(angle: number, dt: number): ShedCar | null { this.whirl += angle - this.whirl * .35 * dt; return Math.abs(this.whirl) < 4.6 || this.has('boilwash') ? null : this.deed('whirl'); }

  private offAgain = false; private stops = 0; private rounding = 0; private back = 0; private field = 0;
  /** For the scooter count stops after moving off. For the farm quad count metres backed up on the grass. */
  drove({ gear, wheels }: VehicleState, speed: number, dt: number): ShedCar | null {
    if (gear > 0 && speed >= 8) this.offAgain = true;
    if (this.offAgain && speed < .2 && wheels.every(planted)) {
      this.offAgain = false;
      if (++this.stops === 2) return this.deed('stops');
    }
    if (gear < 0 && !this.has('collie') && wheels.every(grass) && (this.rounding += speed * dt) >= 5) return this.deed('rounding');
    if (speed > FLAT && !this.has('dafter')) return this.deed('flat');
    if (gear === 6 && !this.has('sixpence')) return this.deed('sixth');
    if (gear < 0 && !this.has('centopiedi') && (this.back += speed * dt) >= BACKWARDS) return this.deed('backwards');
    return speed > 3 && !this.has('marketday') && wheels.every(grass) && (this.field += dt) >= FIELD ? this.deed('field') : null;
  }

  /** What the results say about a machine, also on a road where no keys are found. */
  tally(event: SimEvent): void {
    if (event.type === 'trick') this.count(event.what);
    else if (event.type === 'impact' && LIGHT.has(event.kind)) this.count('knocks');
  }

  /** Only the driver's own events. A whole ford throws up a series of splashes. */
  event(car: CarId, event: SimEvent, time: number): ShedCar | null {
    this.tally(event);
    if (event.type === 'trick') {
      if (car === 'runnerbean' && event.what === 'tipped') return this.deed('tipped');
    } else if (event.type === 'splash') {
      const dry = time - this.wet >= .8; this.wet = time;
      if (dry && !this.has('puddle')) return this.deed('splashes');
    } else if (event.type === 'land') {
      if (time - this.landed >= .8 && !this.has('pogo') && this.count('landings') === 3) return this.deed('landings');
      this.landed = time;
    } else if (event.type === 'impact') {
      if (LIGHT.has(event.kind)) {
        const knocks = this.has('fishtank') ? null : this.deed('knocks');
        const bale = event.kind === Hit.Bale && !this.has('stilts') ? this.deed('bale') : null;
        return knocks ?? bale;
      }
    }
    return null;
  }
  has(id: ShedCar): boolean { return id === 'runnerbean' || this.book.cars.includes(id); }
  /** a motorbike that was in here before it moved to the garage */
  had(id: GarageBike): boolean { this.look(); return this.book.cars.includes(id); }
  tried(id: ShedCar): boolean { return !!this.book.tried?.includes(id); }
  used(id: ShedCar): void {
    if (this.tried(id)) return;
    this.look(); if (this.tried(id)) return;
    (this.book.tried ??= []).push(id); this.save();
  }
  /** Leave an ordinary car by the door for places the machines cannot go, even after closing the game. */
  get last(): CarId { const id = this.book.last; return id && CARS.includes(id) ? id : 'vesper'; }
  remember(id: CarId): void {
    if (!CARS.includes(id)) return;
    this.look(); if (id !== this.last) { this.book.last = id; this.save(); }
  }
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
    // Toots last for one run. begin() clears the count on a retry, a roadside reset keeps it.
    if (what === 'toots' && this.count(what, n) < TOOTS) return null;
    this.look(); if (this.has(id)) return null;
    if (what === 'knocks' || what === 'splashes') {
      const goal = what === 'knocks' ? KNOCKS : SPLASHES;
      this.book[what] = Math.min(goal, this.book[what] + n);
      if (this.book[what] < goal) { this.save(); return null; }
    }
    this.book.cars.push(id); this.fresh.push(id); this.save(); return id;
  }
  count(word: string, by = 1): number {
    const n = (this.counts.get(word) ?? 0) + by; this.counts.set(word, n); return n;
  }
  /** Seconds for this machine alone. With a time, keep it if it is better and tell what stood there before. */
  best(id: ShedCar | GarageBike, road: string, time?: number): number | null {
    this.look();
    const key = id + '/' + road, old = this.book.times[key] ?? null;
    if (time !== undefined && time > 0 && Number.isFinite(time) && (old === null || time < old)) { this.book.times[key] = time; this.save(); }
    return old;
  }
}
