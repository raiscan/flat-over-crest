/**
 * Playing together: this computer's side of a race against the others. Only there where the house can be heard (src/net/home.ts).
 *
 * It hosts a game or joins one, knows what the table said last, and keeps the other car; the game asks it when to start and tells it when it is home.
 * Whatever happens to the line or to the other computers, the race that has begun goes on here until the driver is home or gives up.
 */
import type { CarId, CoDriverId, SimEvent, StageSpec, VehicleState } from '../contracts.ts';
import { roadOf, specOf } from '../net/atlas.ts';
import { Guest, type GuestState } from '../net/guest.ts';
import { homeHere, type Game, type Home } from '../net/home.ts';
import { Host } from '../net/host.ts';
import { direct, type Exchange } from '../net/line.ts';
import { first, SEATS, type Entry, type Party } from '../net/party.ts';
import { Passes, Rival } from '../net/rival.ts';
import type { Road } from '../net/road.ts';
import { POSE_BYTES, writePose } from '../net/wire.ts';
import { buildWords, thisBuild } from '../shared/build.ts';
import { keepName, myName, nameOf, rollName } from '../shared/names.ts';
import { STAGES } from '../stage/stages.ts';
import type { PartySide, PartyView } from '../ui/types.ts';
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
  /** the pages about it have something new to show */ changed(): void;
}
export interface DuelNeeds { home: Home; exchange: Exchange; /** which build this is (shared/build.ts); empty: nobody can know whether theirs is the same */ build: string; /** this computer's clock, the one the pictures are stamped with */ time?: () => number; /** see net/party.ts */ lead?: number }

export class Duel {
  readonly rival = new Rival();
  party: Party | null = null;
  /** where we sit; 0 is the host */ private you = 0;
  /** the race we drive, from loading it until we leave its result; 0 = none */ racing = 0; /** and with real cars */ real = false;
  /** who we race against */ rivalName = '';
  private readonly guest: Guest;
  private readonly time: () => number;
  private hosting: Host | null = null;
  private entry: Entry | null = null;
  /** the host wants real cars */ private wants = false;
  private line: GuestState = 'off';
  /** what the host plays, when it is something else */ private theirBuild = '';
  private name = myName();
  private games: Game[] = [];
  /** the green light: on the host's clock and on ours; 0 = not known yet */
  private go = 0;
  private green = 0;
  /** they are green, and stay so */
  private lit = false;
  /** our stage stands */
  private built = false;
  private home: number | null = null;
  /** the host has left, and the table with them: we drive home by ourselves */
  private alone = false;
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
  /** the road that was looked up last */ private known: { text: string; spec: StageSpec } | null = null;

  static find(on: DuelEvents): Duel | null { const home = homeHere(); return home && new Duel(on, { home, exchange: direct, build: buildWords(thisBuild()) }); }
  constructor(private readonly on: DuelEvents, private readonly o: DuelNeeds) {
    this.time = o.time ?? (() => performance.now());
    this.guest = new Guest({
      state: state => { this.line = state; if (state === 'left') this.gone(); on.changed(); },
      party: (party, you) => this.heard(party, you),
      pose: bytes => { if (this.racing && !this.alone) this.rival.take(bytes, this.racing, this.go); },
      event: (race, _, event) => { if (race === this.racing && !this.alone) this.rival.hear(event); },
    }, this.time);
    globalThis.addEventListener?.('pagehide', () => this.hosting?.close()); // whoever closes the game does not leave the others waiting
  }

  // ---- finding each other
  /** the games in the house, for as long as somebody looks at the list */
  watch(on: boolean): void { this.o.home.look(on ? games => { this.games = games; this.on.changed(); } : null); if (!on) this.games = []; }
  /** another name, of those the dice know */
  rename(): void { this.name = rollName(this.name); keepName(this.name); this.on.changed(); }
  host(entry: Entry, real: boolean): void {
    if (!this.o.build || this.line !== 'off') return; this.wants = real; const { home, exchange, build, lead } = this.o, host = this.hosting = new Host({ home, exchange, build, time: this.time, lead }); this.sit(entry, () => host.own);
  }
  join(id: string, entry: Entry): void {
    if (this.line !== 'off') return; const game = this.games.find(g => g.id === id); if (!this.o.build || game && game.build !== this.o.build) { this.theirBuild = game?.build ?? ''; this.line = 'build'; this.on.changed(); return; }
    this.sit(entry, () => this.o.exchange.call(note => this.o.home.knock(id, note)));
  }
  private sit(entry: Entry, dial: Parameters<Guest['open']>[0]): void { this.entry = entry; this.guest.open(dial, () => ({ build: this.o.build, name: this.name, entry: this.entry! })); }

  // ---- at the table
  leave(): void { this.guest.close(); this.hosting?.close(); this.hosting = this.party = null; this.you = this.left = 0; this.theirBuild = ''; this.line = 'off'; this.drop(); }
  /** our car looks different now, or the host has changed their mind about real cars */
  look(entry: Entry, real = false): void {
    if (this.hosting && real !== this.wants) this.guest.send({ t: 'real', on: this.wants = real });
    if (JSON.stringify(entry) !== JSON.stringify(this.entry)) { this.entry = entry; this.guest.send({ t: 'entry', entry }); }
  }
  ready(on: boolean): void { this.guest.send({ t: 'ready', on }); }
  /** only the host's word counts */
  pick(spec: StageSpec): void { if (this.hosting) this.guest.send({ t: 'road', road: roadOf(spec) }); }
  /** the race and its result are over for us: back to the table */
  drop(): void { this.cars = null; this.racing = this.go = this.green = 0; this.home = null; this.built = this.alone = this.lit = false; this.rival.clear(); }

  /** the other one's seat, for as long as there are two; -1: nobody there */
  private get they(): number { return this.party?.seats.findIndex((s, i) => s && i !== this.you) ?? -1; }
  private heard(party: Party, you: number): void {
    const seat = party.seats[you]!; this.party = party; this.you = you; const other = party.seats[this.they];
    if (this.hosting && !party.road) { this.guest.send({ t: 'real', on: this.wants }); this.pick(STAGES[0]!); }
    if (!this.racing || party.race !== this.racing || this.alone) {
      if (party.phase === 'loading' && !seat.loaded && !seat.out && party.road && party.race !== this.left) this.begin(party);
      else if (party.phase === 'loading' && !seat.out || party.phase === 'race' && !seat.out && seat.time === null) this.guest.send({ t: 'out', race: party.race }); // we missed the start
    } else if (party.phase === 'lobby') { if (!this.go) this.cancel(); } // it never began
    else {
      if (party.go) this.go = party.go;
      // said while the line was broken: once more
      if (this.built && party.phase === 'loading' && !seat.loaded) this.guest.send({ t: 'loaded', race: this.racing });
      if (this.home !== null && seat.time === null && !seat.out) this.guest.send({ t: 'done', race: this.racing, time: this.home });
    }
    if (!other || other.out) this.rival.clear();
    this.on.changed();
  }
  private begin(party: Party): void {
    const { they, you } = this, cars = party.cars!; this.drop();
    this.racing = party.race; this.real = party.real; this.cars = [cars[you]!, cars[they] ?? null]; this.rivalName = nameOf(party.seats[they]?.name ?? 0); this.on.start(this.spec(party.road!));
  }
  private cancel(): void { this.drop(); this.on.off(); }
  /** the host has gone: a race that has begun is driven to its end, by the clock as we know it */
  private gone(): void { if (!this.racing) return; if (!this.go) { this.cancel(); return; } this.until(); this.alone = this.lit = true; this.rival.clear(); }
  private spec(road: Road): StageSpec { const text = JSON.stringify(road); if (this.known?.text !== text) this.known = { text, spec: specOf(road) }; return this.known.spec; }

  // ---- in the race
  /** the stage stands: so many metres of road */
  loaded(metres: number): void {
    this.passes.clear(metres); this.rival.clear(metres); this.built = true;
    if (this.racing) this.guest.send({ t: 'loaded', race: this.racing });
  }
  done(time: number): void { this.home = time; if (!this.alone) this.guest.send({ t: 'done', race: this.racing, time }); this.on.changed(); }
  out(): void { const race = this.left = this.racing; this.drop(); this.guest.send({ t: 'out', race }); this.on.changed(); }
  /** both have the stage and the lights are set */
  get called(): boolean { return this.go > 0; }
  /** Seconds to the green light at a moment of our own clock, negative after it. Every answer of the host tells us better when that is; once the
   *  lights are green nothing moves them any more, but for a computer that has slept: it has lost that time. */
  until(at = this.time()): number {
    if (!this.go) return Infinity;
    const { clock } = this.guest, green = this.go - clock.ahead;
    if (!this.lit || !this.alone && Math.abs(green - this.green) > 250) this.green = green;
    if (clock.known && at >= this.green) this.lit = true;
    return (this.green - at) / 1000;
  }
  /** where our car stands across the road */
  get lane(): number { return this.you ? LANE : -LANE; }

  /** our car was put somewhere else */
  jump(): void { this.jumps++; }
  event(event: SimEvent): void { if (!this.alone) this.guest.send({ t: 'event', race: this.racing, event }); }
  /** our car as it was at this moment of our clock */
  send(car: VehicleState, at: number, signals: number): void {
    if (this.alone || at < this.sentAt + BEAT - 2) return;
    this.sentAt = Math.max(this.sentAt + BEAT, at - BEAT);
    this.guest.sendPose(writePose({ at: at + this.guest.clock.ahead, race: this.racing, signals, jump: this.jumps, no: this.sent++ }, car, this.pose));
  }

  /** once per picture: the other car as it is at this moment of our clock */
  update(at: number, height?: (x: number, z: number) => number): void { this.rival.update(at + this.guest.clock.ahead, height); }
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
    const [me, entry] = this.cars ?? [this.entry, this.party?.seats[this.they]?.entry ?? null]; if (!entry || !me) return entry;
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

  // ---- for the pages
  view(): PartyView {
    const { party: p, you, o: { build } } = this, all = p?.seats.map((s, i): PartySide | null => s && { name: nameOf(s.name), me: i === you, host: !i, car: s.entry.car, body: s.entry.livery.body, here: s.here, ready: s.ready, time: s.time, out: s.out, stopped: s.out && !!p.cars?.[i], wins: s.wins }) ?? [];
    const me = all[you] ?? null; if (me && this.home !== null) { me.time = this.home; me.out = false; }
    // nobody has won anything yet, or our line was away for so long that the table gave us up, though we are home now
    const open = !p || this.alone || p.phase !== 'lobby' || !all.some(s => s?.wins) || this.home !== null && p.seats[you]!.time === null, won = open ? null : first(p);
    return {
      line: this.line, hosting: !!this.hosting, me, others: all.filter(s => s !== null && !s.me) as PartySide[], seats: p?.seats.length ?? SEATS, road: p?.road ? this.spec(p.road) : null, real: !!p?.real, phase: p?.phase ?? 'lobby', won: won === null ? null : all[won]!,
      name: nameOf(this.name), build, theirBuild: this.theirBuild || this.guest.theirBuild, games: this.games.map(g => ({ id: g.id, name: nameOf(g.name), road: g.road ? this.spec(g.road).name : '', players: g.players, seats: g.seats, build: g.build, same: g.build === build, driving: g.driving })),
    };
  }
}
