/**
 * Two players: this computer's side of a race against the other one in the house. Only there when the page came from tools/lan.ts.
 *
 * It keeps the line to the table, what the table said last, and the other car; the game asks it when to start and tells it when it is home.
 * Whatever happens to the line or to the other computer, the race that has begun goes on here until the driver is home or gives up.
 */
import type { CarId, CoDriverId, SimEvent, StageSpec, VehicleState } from '../contracts.ts';
import { Link, type LinkState } from '../net/link.ts';
import { Passes, Rival } from '../net/rival.ts';
import { realAt, winner, type Entry, type Side, type Table } from '../net/table.ts';
import { POSE_BYTES, writePose } from '../net/wire.ts';
import { STAGES } from '../stage/stages.ts';
import type { TwoSide, TwoView } from '../ui/types.ts';
import { copyCar, vehicleState } from './pose.ts';

/** metres from the middle of the road at the start: room for the widest cars, and still on the narrowest road */
const LANE = 1.55;
/** a car we have heard nothing of for this long is no longer solid, and after a while not shown either, ms */
const SOLID = 150, GONE = 1500;
/** ms between two poses */
const BEAT = 1000 / 60;

export interface DuelEvents {
  /** a race: build this stage, then say `loaded` and wait for `go` */ start(spec: StageSpec): void;
  /** the other one left before the start */ off(): void;
  /** the page about it has something new to show */ changed(): void;
}

export class Duel {
  /** what to type on the other computer */ readonly addresses: string[];
  readonly rival = new Rival();
  table: Table | null = null;
  side: Side = 0;
  /** the race we drive, from loading it until we leave its result; 0 = none */ racing = 0; /** and with real cars */ real = false;
  private link: Link;
  private entry: Entry | null = null;
  private line: LinkState = 'off';
  /** the green light: on the table's clock and on ours; 0 = not known yet */
  private go = 0;
  private green = 0;
  /** they are green, and stay so */
  private lit = false;
  /** our stage stands */
  private built = false;
  private home: number | null = null;
  /** the table no longer knows our race: its server was started again */
  private alone = false;
  private newest = 0;
  /** the race we gave up last: the table may still talk about it */
  private left = 0;
  private jumps = 0;
  /** counts what we send: on some lines one message overtakes the other */ private sent = 0;
  /** both cars as they stood on the table when this race began: whatever is chosen, wiped or bought meanwhile is for the next one */
  private cars: [mine: Entry | null, theirs: Entry | null] | null = null;
  private sentAt = 0;
  private readonly passes = new Passes();
  private readonly pose = new ArrayBuffer(POSE_BYTES);
  private readonly solid = vehicleState();

  static find(on: DuelEvents): Duel | null {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="foc-table"]');
    return meta ? new Duel(meta.content.split(' ').filter(Boolean), `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/table`, on) : null;
  }
  /** `time` is this computer's clock, the one the pictures are stamped with */
  constructor(addresses: string[], url: string, private readonly on: DuelEvents, private readonly time = () => performance.now()) {
    this.addresses = addresses;
    this.link = new Link(url, {
      state: state => { this.line = state; on.changed(); },
      table: (table, you) => this.heard(table, you),
      pose: bytes => { if (this.racing && !this.alone) this.rival.take(bytes, this.racing, this.go); },
      event: (race, event) => { if (race === this.racing && !this.alone) this.rival.hear(event); },
    }, time);
  }

  // ---- at the table
  join(entry: Entry): void { this.entry = entry; this.link.open(() => this.entry!); }
  leave(): void { this.link.close(); this.table = null; this.drop(); }
  /** our car looks different now */
  look(entry: Entry): void { if (JSON.stringify(entry) === JSON.stringify(this.entry)) return; this.entry = entry; if (this.line === 'on') this.link.send({ t: 'entry', entry }); }
  ready(on: boolean): void { this.link.send({ t: 'ready', on }); }
  pick(spec: StageSpec): void { this.link.send({ t: 'stage', spec }); }
  /** the race and its result are over for us: back to the table */
  drop(): void { this.cars = null; this.racing = this.go = this.green = 0; this.home = null; this.built = this.alone = this.lit = false; this.rival.clear(); }

  private heard(table: Table, you: Side): void {
    const seat = table.seats[you]!, other = table.seats[1 - you];
    if (table.race < this.newest) this.left = 0;
    if (table.race < this.newest && this.racing) { this.until(); this.alone = this.lit = true; /* before the new server's clock is known */ this.rival.clear(); if (!this.go) this.cancel(); }
    this.newest = table.race; this.table = table; this.side = you;
    if (!table.stage) this.pick(STAGES[0]);
    if (!this.racing || table.race !== this.racing || this.alone) {
      if (table.phase === 'loading' && !seat.loaded && table.stage && table.race !== this.left) this.begin(table.race, table.stage);
      else if (table.phase === 'loading' || table.phase === 'race' && !seat.out && seat.time === null) this.link.send({ t: 'out', race: table.race }); // we missed the start
    } else if (table.phase === 'lobby') { if (!this.go) this.cancel(); } // it never began
    else {
      if (table.go) this.go = table.go;
      // said while the line was broken: once more
      if (this.built && table.phase === 'loading' && !seat.loaded) this.link.send({ t: 'loaded', race: this.racing });
      if (this.home !== null && seat.time === null && !seat.out) this.link.send({ t: 'done', race: this.racing, time: this.home });
    }
    if (!other || other.out) this.rival.clear();
    this.on.changed();
  }
  private begin(race: number, spec: StageSpec): void {
    const { seats, cars } = this.table!, both = cars ?? seats.map(s => s && s.entry); // a server that has been running since before the table kept them
    this.drop(); this.racing = race; this.real = realAt(this.table!, both); this.cars = [both[this.side]!, both[1 - this.side]!]; this.on.start(spec);
  }
  private cancel(): void { this.drop(); this.on.off(); }

  // ---- in the race
  /** the stage stands: so many metres of road */
  loaded(metres: number): void {
    this.passes.clear(metres); this.rival.clear(metres); this.built = true;
    if (this.racing) this.link.send({ t: 'loaded', race: this.racing });
  }
  done(time: number): void { this.home = time; if (!this.alone) this.link.send({ t: 'done', race: this.racing, time }); this.on.changed(); }
  out(): void { const race = this.left = this.racing; this.drop(); this.link.send({ t: 'out', race }); this.on.changed(); }
  /** both have the stage and the lights are set */
  get called(): boolean { return this.go > 0; }
  /** Seconds to the green light at a moment of our own clock, negative after it. Every answer of the table tells us better when that is; once the
   *  lights are green nothing moves them any more, but for a computer that has slept: it has lost that time. */
  until(at = this.time()): number {
    if (!this.go) return Infinity;
    const { clock } = this.link, green = this.go - clock.ahead;
    if (!this.lit || !this.alone && Math.abs(green - this.green) > 250) this.green = green;
    if (clock.known && at >= this.green) this.lit = true;
    return (this.green - at) / 1000;
  }
  /** where our car stands across the road */
  get lane(): number { return this.side ? LANE : -LANE; }

  /** our car was put somewhere else */
  jump(): void { this.jumps++; }
  event(event: SimEvent): void { if (!this.alone) this.link.send({ t: 'event', race: this.racing, event }); }
  /** our car as it was at this moment of our clock */
  send(car: VehicleState, at: number, signals: number): void {
    if (this.alone || at < this.sentAt + BEAT - 2) return;
    this.sentAt = Math.max(this.sentAt + BEAT, at - BEAT);
    this.link.sendPose(writePose({ at: at + this.link.clock.ahead, race: this.racing, signals, jump: this.jumps, no: this.sent++ }, car, this.pose));
  }

  /** once per picture: the other car as it is at this moment of our clock */
  update(at: number, height?: (x: number, z: number) => number): void { this.rival.update(at + this.link.clock.ahead, height); }
  get shown(): boolean { return this.rival.seen && this.rival.age < GONE; }
  /** how old the speed of that car was then, seconds */ lag = 0;
  /** the other car to bump into, `late` seconds before the moment of the last `update` */
  body(late: number): VehicleState | null {
    if (!this.rival.seen || this.rival.age > SOLID) return null; this.lag = this.rival.lag / 1000 - late;
    const { solid } = this, { car } = this.rival; copyCar(solid, car);
    for (let i = 0; i < 3; i++) solid.pos[i] -= car.vel[i] * late;
    return solid;
  }
  /** what the other one drives; painted the other way round when nobody could tell the two cars apart */
  get theirs(): Entry | null {
    const [me, entry] = this.cars ?? [this.entry, this.table?.seats[1 - this.side]?.entry ?? null]; if (!entry || !me) return entry;
    const { primary, secondary, accent } = entry.livery, mine = me.livery;
    return entry.car === me.car && entry.livery.body === mine.body && primary === mine.primary && secondary === mine.secondary ? { ...entry, livery: { ...entry.livery, primary: secondary, secondary: primary, accent } } : entry;
  }
  get theirCar(): CarId { return this.theirs?.car ?? 'vesper'; }
  /** what we drive in this race, whatever has been looked at in the garage while its start was on the way */
  get mine(): CarId | undefined { return this.cars?.[0]?.car; }
  get livery() { return this.cars?.[0]?.livery; }
  /** and who rides on it, as the other computer has dressed them */
  get mate(): CoDriverId | undefined { return this.cars?.[0]?.mate; }

  /** we are here now */
  pass(s: number, time: number): void { this.passes.pass(s, time); }
  /** seconds we are behind (positive) or ahead; NaN while nobody knows */
  gap(s: number, time: number): number {
    if (!this.shown) return NaN;
    const behind = time - this.rival.at(s); return behind === behind ? behind : this.passes.at(this.rival.car.s) - time;
  }

  // ---- for the page
  view(): TwoView {
    const t = this.table, side = (i: number): TwoSide | null => { const s = t?.seats[i]; return s ? { car: s.entry.car, body: s.entry.livery.body, here: s.here, ready: s.ready, time: s.time, out: s.out, wins: t!.wins[i] } : null; };
    const me = side(this.side), other = side(1 - this.side); if (me && this.home !== null) { me.time = this.home; me.out = false; } if (other && this.alone) other.out = false; // this table never saw our race, so it cannot say who gave up
    // nobody has won anything yet, or our line was away for so long that the table gave us up, though we are home now
    const open = !t || this.alone || t.phase !== 'lobby' || !(t.wins[0] + t.wins[1]) || this.home !== null && t.seats[this.side]!.time === null, won = open ? null : winner(t!);
    return { old: !!other && !t?.seats[1 - this.side]?.entry.ways, line: this.line, addresses: this.addresses, me, other, stage: t?.stage ?? null, real: !!t && realAt(t), phase: t?.phase ?? 'lobby', won: won === null ? null : won === this.side ? 'me' : 'other' };
  }
}
