/**
 * The privateer: the career for grown-ups. Money, weeks, the cars somebody owns, the event that is under way, and a bank statement that reads like a diary.
 * The rules are in src/shared/privateer/. Kept under a key of its own: the child's career, its purse and its times never hear of any of this.
 */
import { CAR_SPEC, TYRES, type Aids, type AidStep, type Fit, type Paint, type StageSpec, type WrapId } from '../contracts.ts';
import { LEVELS, ROADS, cupFor, type LevelId } from '../shared/career.ts';
import type { Grade } from '../shared/prizes.ts';
import { hash32 } from '../shared/rng.ts';
import { PRIVATE_CARS, type PrivateCar, PINK, ROOM, known, lineOf } from '../shared/privateer/cars.ts';
import { entries, prizeBike, prizeCar, prizeParts, regulars, riders, trim } from '../shared/privateer/field.ts';
import { RAID, minutesFor, raidOf, type Raid } from '../shared/privateer/raid.ts';
import { OPEN_DAY, RACES, against, dayIn, facing, openDay, order, placeAfter, type Day, type Pace } from '../shared/privateer/strip.ts';
import { climbName, climbOf, course, reverse, crossTable, due, meetingIn, meetingOf, richer, untilRally, weekendOf, type Ascent, type Meeting, type Weekend } from '../shared/privateer/calendar.ts';
import { duelMoney, GOLD, RING, TOURS, challengeOf, course as tourCourse, duelTable, goldTable, tourOf, type Challenge, type Going, type Tour } from '../shared/privateer/arcade.ts';
import { foeOf } from '../shared/foes.ts';
import { knownMedals } from './medals.ts';
import { HILLS, solo, type Hill } from '../shared/climb.ts';
import { CUPS, SILVER, climbTable, downTable, readCabinet, region, score, type Cabinet, type Region, CLASSES, CONES, EXAM, PURIST, RIVALS, SIGNATURES, checks, classOf, delivered, levelFor, passMark, passed, roundOf, sprintOf, table, valueOf, wage, type Class, type Leaving, type Row, type Sprint } from '../shared/privateer/events.ts';
import { FAULT, FAULTS, TROUBLE, canHave, repairPrice, type Blame, type FaultId, type Ills } from '../shared/privateer/faults.ts';
import { MILE, recordDrive, called, cost, felt, ill, learn, mend, nameOf, newFit, secret, withPart, withoutPart, worth, type Motor } from '../shared/privateer/motor.ts';
import { DECALS, asSold, colourOf, suggest } from '../shared/privateer/paint.ts';
import { COVER, EXCESS, covered, quote, rebuilt, type Offer, REPLY, caller, dealer, haggle, look, lookFee, markedDown, printPaper, printShelf, type Ad, type Answer, type Caller, type Paper } from '../shared/privateer/paper.ts';
import { GROUPS, fits, cures, groupOf, partPrice, partWorth, steps, type GroupId } from '../shared/privateer/parts.ts';
import { EXTRA, readKit, readKnobs, type Extra, type Dial } from '../shared/privateer/specials.ts';
import { CEILINGS, bargain, beforeStripping, rating, sound, tuned } from '../sim/workshop.ts';
import { adjustable } from '../sim/adjust.ts';
import { MOST_LATE, asIs, penalty, sameJob, setupMinutes, tasks, work, type Arrival, type Job, type Task } from '../shared/privateer/service.ts';
import { SYSTEM, SYSTEMS, aidsFor, has, missing, purist, range, type SystemId } from '../shared/privateer/tech.ts';
import type { Goal } from '../shared/career.ts';
import { HEAT } from '../stage/circuit.ts';
import { EVERY, STAGES, TRACKS } from '../stage/stages.ts';
import { journey } from '../shared/dust.ts';
import { NOSE } from '../shared/nose.ts';
import { LEVELS as HELP } from '../shared/help.ts';
import { STRIPS, distanceOf } from '../shared/strip.ts';
import type { Tuning } from '../sim/tuning.ts';
import { paceOf, type Plan } from './strip.ts';

const KEY = 'foc.v1.privateer', BEFORE = KEY + '.before-atlas', POSTCARD = KEY + '.raids';
export const START = 500;
/** an hour on the ramp for one's own car */
export const RAMP = 15;
const PAGE = 220;
/** the eight stages of Dust Run */
const RAID_ROADS = journey(EVERY);
/** A familiar 650 metres with the examiner at home. */
export const LANE: StageSpec = { ...LEVELS[0]!.tests[2]!.road, name: 'Birch Lane' };

/** `cross`: a rallycross meeting, a heat and a final on one circuit; `raid`: Dust Run, eight stages with a camp after each */
/** `climb`: a motorbike on a hill, three tries; `duel`: one challenger, first or nothing; `gold`: a road of the RWC, against its gold time. Both of these, and `cross` with the id RING, belong to the arcade. `strip`: the drag strip, one race after the other until one is lost, three at the most */
export type Kind = 'trial' | 'test' | 'rally' | 'sprint' | 'round' | 'cross' | 'raid' | 'climb' | 'strip' | 'duel' | 'gold';
export interface Event {
  /** New entries run with the club's restrictor. Leave a rally in progress alone. */ limited?: true;
  kind: Kind; /** 'l1', 'cr'; for sprint and round the class it is in */ id: string; seed: number; week: number;
  /** what is driven; the ice-cream van belongs to somebody else */ motor: Motor;
  /** seconds, road by road, with everything the officials have added */ times: number[];
  /** nothing has helped so far */ pure: boolean;
  /** in the heat of a rallycross meeting: who has come home at which place, 1 to 5 */ heat?: number;
  /** between two roads: minutes gone, and what for */ service: { spent: number; done: string[]; arrival?: Arrival } | null;
}
/** where the money came from and where it went, from the first week on: the bank statement forgets, this does not */
export const PURPOSE = ['prizes', 'wages', 'cars', 'parts', 'mending', 'fees'] as const;
export type Purpose = (typeof PURPOSE)[number];
export interface Entry { week: number; text: string; sum: number; left: number }
/** one thing a drive has done to the car */
export interface Damage { fault: FaultId; was: number; is: number; blame?: Blame; /** pounds, to put it right */ price: number; covered?: true }
export interface PrivateerResults {
  cup?: ReturnType<typeof score>; /** the car that came with a cup, the first time */ gift?: PrivateCar; /** a season of the arcade, after this road; `sum`: it is won, and that is what there is for it */ tour?: { tour: Tour; done: number; of: number; sum?: number };
  kind: Kind; id: string; name: string; cls: Class; motor: Motor; /** the hill was raced down, against the cheese */ down?: true;
  test: { goal: Goal; value: number; mark: number; passed: boolean; /** all four are done, just now */ licence: boolean; /** and it was a very good one: the mark for that, and whether it was reached */ best: number; fine: boolean; /** pounds from the club, for the fourth of these */ honours: number } | null;
  rally: { cars: PrivateCar[]; road: number; roads: number; rows: Row[]; place: number; /** on the strip: seconds between the two of them at the line */ by?: number; /** and what we did that is not allowed: left too soon, or came into the other lane */ foul?: Foul; over: boolean; prize: number; purist: number; /** rallies of this class finished, when this was the end of one */ signatures: number; /** pounds from the patron of the class, for the first time among the first three */ patron: number } | null;
  round: { arrived: number; dropped: number; melted: number; wage: number } | null;
  bill: Damage[]; hot?: number;
  /** seconds added for being late out of the service park */ late: number;
  /** a class has just opened */ opened: Class | null;
  /** the farmer has just given his tractor away, to the garage of the normal game */ tractor?: boolean;
  /** what this has cost to enter, and what it has brought */ paid: number; earned: number;
  /** the quickest time so far on this road, before this one; null: never been here */ before: number | null;
}
/** a full garage, and a car from every cup and tour */ const MOST = ROOM + CLASSES.length + CUPS.length + Object.keys(TOURS).length;
export type Foul = 'soon' | 'wide';
/** how a race on a circuit has ended: everybody, the first one first */
export interface Finish extends Leaving { /** down the cheese hill */ place?: number; /** seconds the challenger took, or will take */ foe?: number; /** on the strip: we were first, and by how many seconds one of the two was. Without it nobody has driven, and the plan of the other one counts */ won?: boolean; by?: number; /** lost, and no time for the book */ foul?: Foul; table?: readonly { name: string; time: number; you: boolean }[] }
/** what the drive has done, as src/sim/workshop.ts tells it */
export interface Toll { ills: Ills; side: -1 | 1; metres: number; seconds?: number; hot?: number; spilt: number; blame: Partial<Record<FaultId, Blame>> }

/** what the paper says about winning, about trees, and about coming last; never the same two weeks running */
const CHEERS = ['The marquee was too small for all of the relatives.', 'The cup is in the window of the bakery, behind the buns.', 'The brass band has learned a second song.', 'Hats were thrown. Two are still in the oak.'];
const SPLINTERS = ['Found by the road: one wing mirror, some glass, and a great many apologies.', 'Farmer seeks owner of a bumper. The gate sends its regards.', 'The tree is doing well, thank you for asking.'];
const PATIENCE = ['and got the longest applause.', 'and found the cake finished.', 'and turned the lights off.'];
const SMOKE = ['Somebody was back from the airfield in time for lunch. Nobody has asked.', 'Two black lines have appeared outside the post office. Both are quite straight.', 'Next year the airfield will have earplugs for the sheep.'];
/** Starting with everything the engine has takes more out of clutch and tyres than a whole road does */
const BURNT: Ills = { clutch: 0.02, tyres: 0.012 };
/** Who is in the other lane, in what, and what they mean to do. `mine`: what our own car can do on a good day */
export interface OtherLane { race: number; foe: ReturnType<typeof regulars>[number]; tuning: Tuning; plan: Plan; /** so many seconds after ours comes their green light; below zero: before it */ wait: number; mine: Pace }
/** Worn as it is, but with nothing really broken, on the right tyres and in its quickest gears: the club reckons with that. Whatever is broken or badly set is the driver's own affair, and a steering that pulls costs their hands some work but no time */
const goodDay = (m: Motor, gears: Fit['gears']) => ({ id: m.id, parts: m.parts, kit: m.kit, side: m.side, ...(m.kit?.controller && { knobs: { boost: 1 as const } }), fit: { ...newFit(), tyres: 'road' as const, gears }, ills: Object.fromEntries(FAULTS.filter(f => f !== 'steering' && ill(m, f)).map(f => [f, Math.min(TROUBLE, ill(m, f))])) as Ills });
/** Mr Frost lends it, and says a short prayer */
export const van = (): Motor => ({ id: 'dripper', year: 1979, miles: 121337, paint: { primary: '#fff0d8', secondary: PINK, accent: '#78cbbb' }, paid: 0, ills: { dampers: 0.2, engine: 0.15 }, known: [], side: 1, parts: {}, fitted: [], set: {}, fit: newFit() });

const num = (x: unknown, lo: number, hi: number, or: number): number => (typeof x === 'number' && x >= lo && x <= hi ? x : or);
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const obj = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' ? x as Record<string, unknown> : {});
const text = (x: unknown, most = 160): string => (typeof x === 'string' ? x.slice(0, most) : '');
const hex = (x: unknown, or: string): string => (typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x) ? x : or);
function readFit(f: Record<string, unknown>): Fit {
  const step = (v: unknown) => v === -1 || v === 1 ? v : 0;
  return { tyres: TYRES.includes(f.tyres as never) ? f.tyres as Fit['tyres'] : 'team', springs: step(f.springs), gears: step(f.gears), engine: 0 };
}
/** a car from the store, or nothing */
export function readMotor(x: unknown): Motor | null {
  const k = obj(x), { id } = k; if (!known(id)) return null; const { years } = lineOf(id), p = obj(k.paint), first = id === 'daft' && num(k.year, 0, 1e4, 0) > years[1] /* the Daft once came with both engines and ABS, and only then was it this young: it keeps them */, parts: Record<string, unknown> = { ...obj(k.parts), ...(first && { engine: 3 }) }, ills = obj(k.ills), set = obj(k.set), f = obj(k.fit), year = first ? years[1] : Math.round(num(k.year, years[0], years[1], years[0]));
  const m: Motor = { id, year, miles: Math.round(num(k.miles, 0, 1e7, 60000)), paid: Math.round(num(k.paid, 0, 1e6, 0)), ...(num(k.since, 1, 1e5, 0) && { since: Math.floor(k.since as number) }), side: k.side === -1 ? -1 : 1, ills: {}, known: [...new Set(list(k.known))].filter((q): q is FaultId => FAULTS.includes(q as FaultId)), parts: {}, fitted: SYSTEMS.filter(s => list(k.fitted).includes(s) || first && s === 'abs'), set: {},
    paint: { primary: hex(p.primary, '#8a6a45'), secondary: hex(p.secondary, '#8a6a45'), accent: hex(p.accent, '#8a6a45') },
    fit: readFit(f) };
  // No receipts in an old book. Never cut an existing offer back to the purchase price.
  if (num(k.outlay, m.paid || 1, 1e9, 0)) m.outlay = Math.round(k.outlay as number);
  // The first log books only held whole miles. There is no way to tell how long the old engine ran.
  const part = num(k.partMile, 0, MILE, 0), running = num(k.running, 0, 1e10, 0);
  if (k.partMile === 0 || part && part < MILE) m.partMile = part;
  if ((k.running === 0 || running) && id === 'bull') m.running = running;
  const kit = readKit(id, obj(k.kit)), knobs = readKnobs(obj(k.knobs));
  if (Object.keys(kit).length) m.kit = kit;
  if (Object.keys(knobs).length) m.knobs = knobs;
  for (const name of ['A', 'B'] as const) {
    const note = obj(obj(k.notes)[name]);
    if (note.fit) (m.notes ??= {})[name] = { fit: readFit(obj(note.fit)), knobs: readKnobs(obj(note.knobs)) };
  }
  if (m.since) {
    const weeks = num(k.guarantee, 1, 1e5 + COVER.new, 0) - m.since + 1;
    if (weeks === COVER.new || weeks === COVER.used) m.guarantee = m.since + weeks - 1;
  }
  if (m.paint.secondary === m.paint.primary && m.paint.accent === m.paint.primary) m.paint = asSold(id, m.paint.primary); /* bought before golden cars were called golden */ if (k.door === true && !lineOf(id).doorless) m.door = true; const wrap = DECALS.find(d => d[0] === k.wrap)?.[0]; if (wrap) m.wrap = wrap;
  for (const q of FAULTS) { const v = Math.min(1, num(ills[q], 0, 1.2, 0)); /* the paper once sold cars with faults of 1.1, and vans with sparks */ if (v && canHave(id, q)) m.ills[q] = v; }
  for (const g of GROUPS) { const n = Math.floor(num(parts[g], 0, steps(g), 0)); if (n && fits(id, g)) m.parts[g] = n; }
  const old = list(k.old).flatMap(o => { const [q, s, worn] = list(o) as [FaultId | 'door', number, number], g = GROUPS.find(e => (q === 'door' ? !lineOf(id).doorless && e === 'body' && s === 2 : cures(e, s).includes(q))); return g && (m.parts[g] ?? 0) >= s && num(worn, 0, 1, 0) ? [[q, s, worn] as [FaultId | 'door', number, number]] : []; }); if (old.length) m.old = old.slice(0, 60);
  for (const s of SYSTEMS) { const n = set[s]; if (n === 0 || n === 1 || n === 2 || n === 3) m.set[s] = n; }
  return m;
}
/** what tells one car from another, also from one of the same model */
const papers = (m: Motor): string => [m.id, m.year, m.since, m.paid, m.miles, m.partMile].join(' ');
// An advert is a snapshot. In particular, fitting parts to a car after buying it must not change the paper.
function readAd(x: unknown): Ad | null {
  const c = obj(x), motor = readMotor(c.motor), ask = Math.round(num(c.ask, 1, 1e6, 0)), floor = Math.round(num(c.floor, 1, ask, 0));
  const owner = text(c.owner), lines = list(c.lines);
  if (!motor || !floor || !owner || !text(lines[0]) || !text(lines[1])) return null;
  const ad: Ad = { motor, ask, floor, owner, lines: [text(lines[0]), text(lines[1])] };
  if (c.seen === true) ad.seen = true;
  if (c.firm === true) ad.firm = true;
  if (c.gone === 'sold' || c.gone === 'insulted') ad.gone = c.gone;
  return ad;
}
/** 'an orange car' */ const an = (word: string): string => `${/^[aeiou]/i.test(word) ? 'an' : 'a'} ${word}`;
const ordinal = (n: number): string => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;

export class Privateer {
  /** this is the career behind the door in the main menu */
  on = false;
  seed = 1; week = 1; money = START;
  motors: Motor[] = [];
  /** the one that stands in front */ chosen = 0;
  ads: Ad[] = []; shelf: GroupId[] = [];
  /** tests passed, those passed with distinction, and rallies finished in each class */ private done = new Set<string>(); private fine = new Set<string>(); private signed: Partial<Record<LevelId, number>> = {};
  /** best place in each rally */ best: Partial<Record<LevelId, number>> = {};
  /** the Village Cup as the normal career counts its own: the colour of the cup, 0 for none */ get village(): Grade { return this.best.l ? cupFor(this.best.l) : 0; }
  /** the quickest time on every road, and with which car */ marks: Record<string, { time: number; id: PrivateCar }> = {};
  /** rallies won in each class, pounds by purpose, and the miles driven in every kind of car that has stood in this garage */ won: Partial<Record<LevelId, number>> = {}; /** Dust Run: how often somebody has arrived, and the best place */ raids: { runs: number; best: number } = { runs: 0, best: 0 }; sums: Partial<Record<Purpose, number>> = {}; album: Partial<Record<PrivateCar, number>> = {};
  /** what the village talks about: at the top of the next paper */ news = '';
  event: Event | null = null;
  /** A test may be abandoned and entered again with the same car in the same week. */
  private entries = 0;
  diary: Entry[] = [];
  /** an advertisement of our own: no answer yet, or a caller */ private sale = new Map<Motor, Caller | null>();
  begun = false;
  /** what did it, on the last road. Not kept: a page that is opened again has forgotten the rock */ blame: Partial<Record<FaultId, Blame>> | null = null;

  constructor(private readonly storage: () => Pick<Storage, 'getItem' | 'setItem'> = () => localStorage, private readonly chance: () => number = Math.random, private readonly tracks: readonly StageSpec[] = TRACKS, private readonly hasMatador = () => false) {
    this.look();
  }
  /** what lay in the store when we last wrote or read it */ private known: string | null = null;
  private older = false;
  /** the copy beside the book holds a journey under way, and has to hear when it is over */ private away = false;
  /** The game may be open twice. What has been bought, sold or driven in the other window counts here as well, or the older one of the two would write over it. True: there was something new */
  look(): boolean {
    let text: string | null = null; try { text = this.storage().getItem(KEY); } catch { /* No store: a new one, then. */ } if (text === null || text === this.known) return false;
    this.known = text; this.older = false; this.blank(); try { this.read(JSON.parse(text)); } catch { /* The same. */ } this.away = this.event?.kind === 'raid'; return true;
  }
  private blank(): void { this.on = this.begun = false; this.blame = this.event = null; this.week = 1; this.entries = 0; this.money = START; this.motors = []; this.chosen = 0; this.done.clear(); this.fine.clear(); this.marks = {}; this.signed = {}; this.best = {}; this.won = {}; this.raids = { runs: 0, best: 0 }; this.club = null; this.request = undefined; this.cabinet = {}; this.tours = { rwc: { done: [], won: 0 }, rxwc: { done: [], won: 0 } }; this.gifts.clear(); this.sums = {}; this.album = {}; this.news = ''; this.diary = []; this.sale.clear(); this.sold.clear(); }

  private read(x: unknown): void {
    const k = obj(x); this.on = k.on === true; if (k.begun !== true) return; this.begun = true; this.older = !k.writer;
    this.entries = Math.floor(num(k.entries, 0, 1e9, 0));
    this.seed = Math.floor(num(k.seed, 1, 2 ** 31, 1)); this.week = Math.floor(num(k.week, 1, 1e5, 1)); this.money = Math.floor(num(k.money, 0, 1e8, 0));
    const kept = list(k.motors).slice(0, MOST).map(readMotor); this.motors = kept.filter(m => m !== null); this.chosen = Math.floor(num(k.chosen, 0, this.motors.length - 1, 0));
    const tests = LEVELS.flatMap(l => l.tests.map(t => t.id)); this.done = new Set(list(k.done).filter((t): t is string => tests.includes(t as string))); this.fine = new Set(list(k.fine).filter((t): t is string => this.done.has(t as string)));
    this.cabinet = readCabinet(k.cabinet); for (const id of list(k.gifts)) if (CLASSES.some(c => c.id === id) || CUPS.includes(id as never) || Object.hasOwn(TOURS, id as string)) this.gifts.add(id as string);
    this.tours = { rwc: this.going(k.tours, 'rwc'), rxwc: this.going(k.tours, 'rxwc') }; this.club = region(k.club) ? k.club : null; this.request = CLASSES.find(c => c.id === k.request);
    // A game from before Dust Run leaves out what it doesn't know when it writes, and signs with the old name. The copy brings that back
    // for the same career. The journey under way as well, as long as nothing else was entered and its car is still there, wherever it stands now.
    if (k.writer !== 'dust') try {
      const copy = obj(JSON.parse(this.storage().getItem(POSTCARD) ?? 'null')), at = obj(copy.event).motor, same = kept.flatMap((m, i) => (m && papers(m) === copy.car ? [i] : [])), motor = same.find(i => i === at) ?? same[0];
      if (copy.seed === this.seed && typeof copy.entries === 'number' && copy.entries <= this.entries) {
        k.raids = copy.raids;
        k.marks = { ...obj(k.marks), ...Object.fromEntries(RAID_ROADS.map(({ id }) => [id, obj(copy.marks)[id]])) };
        if (!k.event && copy.entries === this.entries && copy.week === this.week && motor !== undefined) k.event = { ...obj(copy.event), motor };
      }
    } catch { /* No copy. */ }
    { const r = obj(k.raids); this.raids = { runs: Math.floor(num(r.runs, 0, 9999, 0)), best: Math.floor(num(r.best, 0, 8, 0)) }; }
    for (const { id } of [...ROADS, ...this.tracks, ...STAGES, ...STAGES.map(reverse), NOSE, ...HILLS, ...RAID_ROADS, ...STRIPS]) { const x = obj(obj(k.marks)[id]), time = num(x.time, 1, 9999, 0); if (time && known(x.id)) this.marks[id] = { time, id: x.id }; }
    for (const { id } of CLASSES) { const n = Math.floor(num(obj(k.signed)[id], 1, 9999, 0)), b = Math.floor(num(obj(k.best)[id], 1, 8, 0)); if (n) this.signed[id] = n; if (b) this.best[id] = b; const w = Math.floor(num(obj(k.won)[id], 1, 9999, 0)); if (w) this.won[id] = w; }
    for (const p of PURPOSE) { const n = num(obj(k.sums)[p], -1e9, 1e9, 0); if (n) this.sums[p] = Math.round(n); } for (const id of PRIVATE_CARS) { const n = num(obj(k.album)[id], 0, 1e7, -1); if (n >= 0) this.album[id] = n; } for (const m of this.motors) this.album[m.id] ??= 0; this.news = text(k.news, 200);
    this.diary = list(k.diary).slice(-PAGE).map(obj).map(e => ({ week: Math.floor(num(e.week, 1, 1e5, 1)), text: text(e.text), sum: Math.round(num(e.sum, -1e7, 1e7, 0)), left: Math.round(num(e.left, 0, 1e8, 0)) }));
    list(k.sale).forEach((s, i) => { const m = kept[i]; if (!m || !s) return; const c = obj(s), sum = Math.round(num(c.sum, 1, 1e6, 0)); this.sale.set(m, sum ? { who: text(c.who, 40), sum } : null); });
    if (k.edition === undefined && this.motors.some(markedDown)) this.note('Prices have come down in the trade, ours included.');
    this.readPaper(k);
    // Old papers may have printed the prize. Keep every other column and honour a car already in this garage.
    const last = this.ads.length - 1, model = this.ads[last].motor.id;
    if (!this.offered(model) && !this.motors.some(m => m.id === model)) {
      // At the old prices there could be a spare column in a week when today's paper has none.
      const spare = printPaper(this.seed, this.week, this.reach, 'current', 'cabbage').at(-1)!;
      this.ads[last] = spare.motor.id === 'cabbage' ? spare : printPaper(this.seed, this.week, this.reach, 'trade', 'cabbage').at(-1)!;
    }
    for (const id of list(k.sold)) if (known(id)) this.sold.add(id);
    const e = obj(k.event), kind = e.kind as Kind, id = text(e.id, 4); if (!['test', 'rally', 'sprint', 'round', 'cross', 'raid', 'climb', 'strip', 'duel', 'gold'].includes(kind) || !CLASSES.some(c => id.startsWith(c.id))) return;
    const motor = kind === 'round' ? van() : kept[Math.floor(num(e.motor, 0, MOST, 99))], times = list(e.times).filter((t): t is number => typeof t === 'number' && t > 0), s = obj(e.service);
    if (motor) this.event = { kind, id, ...(e.limited === true && { limited: true }), seed: Math.floor(num(e.seed, -(2 ** 31), 2 ** 31, 1)), week: this.week, motor, times, pure: e.pure === true, ...(kind === 'cross' && times.length ? { heat: Math.floor(num(e.heat, 1, 5, 5)) } : {}), service: e.service ? { spent: num(s.spent, 0, 99, 0), done: list(s.done).map(t => text(t, 60)).slice(0, 30) } : null };
    const park = this.event?.service, start = obj(s.arrival);
    if (park && motor && start.fit) {
      const arrival: Arrival = { fit: readFit(obj(start.fit)), knobs: readKnobs(obj(start.knobs)) };
      if (start.fresh === true && !ill(motor,'tyres') && park.spent >= FAULT.tyres.minutes) arrival.fresh = true;
      if (setupMinutes(arrival,asIs(motor)) <= park.spent) park.arrival = arrival;
    }
    if (this.event && (times.length >= this.roads(this.event).length || kind === 'strip' && !openDay(this.seed, this.week))) this.event = null;
  }
  save(): void {
    const { on, begun, seed, week, money, motors, chosen, signed, best, diary } = this, event = this.event && this.event.kind !== 'trial' ? { ...this.event, motor: motors.indexOf(this.event.motor) } : null;
    const data = !begun ? { on } : { on, begun, seed, week, money, entries: this.entries, motors, chosen, done: [...this.done], fine: [...this.fine], marks: this.marks, signed, best, won: this.won, ...(this.raids.runs && { raids: this.raids }), cabinet: this.cabinet, ...(Object.values(this.tours).some(t => t.won || t.done.length) && { tours: this.tours }), ...(this.gifts.size && { gifts: [...this.gifts] }), club: this.club, request: this.request?.id, sums: this.sums, album: this.album, news: this.news, diary, reach: this.reach, sale: motors.map(m => (this.sale.has(m) ? this.sale.get(m) ?? { sum: 0 } : null)),
      sold: [...this.sold], edition: 3, ads: this.ads, event };
    const text = JSON.stringify({ writer: 'dust', ...data });
    try {
      const store = this.storage();
      try { if (this.older && this.known && store.getItem(BEFORE) === null) store.setItem(BEFORE, this.known); } catch { /* No room for a copy. The career itself comes first. */ }
      store.setItem(KEY, text); this.known = text; this.older = false;
      const away = this.event?.kind === 'raid' ? this.event.motor : null;
      if (away || this.away) store.setItem(POSTCARD, JSON.stringify({ seed, week, entries: this.entries, raids: this.raids, marks: Object.fromEntries(RAID_ROADS.map(({ id }) => [id, this.marks[id]])), ...(away && { event, car: papers(away) }) })); this.away = !!away;
    } catch { /* Then it lasts until the page is closed. */ }
  }

  /** what the paper thinks its reader can pay: fixed when the week begins, or a sale would shuffle the ads */
  private reach = START;
  private print(reach: number): void {
    this.sold.clear(); this.reach = reach; this.ads = printPaper(this.seed, this.week, reach); this.shelf = printShelf(this.seed, this.week);
    // It can only turn up in the extra column. Keep the draw intact, including every other car and its price.
    if (!this.secondHand(this.ads.at(-1)!.motor.id)) this.ads = printPaper(this.seed, this.week, reach, 'current', 'cabbage');
  }
  private readPaper(k: Record<string, unknown>): void {
    const columns = list(k.ads).slice(0, 6).map(obj), last = columns.at(-1)?.id;
    this.reach = num(k.reach, 0, 1e8, START);
    this.shelf = printShelf(this.seed, this.week);
    const issue = (edition: Paper) => printPaper(this.seed, this.week, this.reach, edition, known(last) ? last : undefined);
    if (k.edition === 3) {
      const saved = columns.map(readAd);
      if (saved.length >= 4 && saved.every(a => a !== null)) this.ads = saved;
      else {
        this.ads = issue('current');
        saved.forEach((ad, i) => { if (ad && i <= this.ads.length) this.ads[i] = ad; });
      }
      return;
    }
    // The first dealer kept a list of sold cars. The next writer signed the book and
    // added the last two digits to the clock. The trade then numbered its price lists.
    // Two village papers look alike in the book. In the later one every price is still the same. Only a handshake is lower, as far as
    // its owner would go, and an open car that used to pay for an odd door. The diary has the name of every car that was looked at.
    const fair = issue('garage'), later = columns.length === fair.length && columns.every(({ ask, firm, seen }, i) => {
      const ad = fair[i]; if (seen) look(ad);
      return (!seen || this.diary.some(e => e.week === this.week && e.text.includes(nameOf(ad.motor.id)))) && num(ask, lineOf(ad.motor.id).doorless ? ad.ask / 2 : firm ? ad.floor : ad.ask, ad.ask, 0);
    });
    this.ads = issue(k.edition === 2 ? 'current' : k.edition === 1 ? 'trade' :
      k.writer || k.entries !== undefined ? 'four' : Array.isArray(k.sold) ? 'first' : later ? 'garage' : 'village');
    if (columns.length < this.ads.length && !k.writer && !k.sold && columns.some(c => c.firm && !c.id) && !columns.some(c => !c.firm && c.ask)) {
      this.note('The paper was torn. The seller kept the price agreed.');
    }
    if (columns.length > this.ads.length) {
      // A spare column but no dealer records. Honour a named car, otherwise give the
      // reader the better of the two possible cars and return any inspection fee.
      const i = this.ads.length, c = columns[i], a = issue('first')[i], b = issue('four')[i];
      if (a && b) {
        const unknown = !known(c.id) && a.motor.id !== b.motor.id;
        const better = worth(a.motor) > worth(b.motor) ? a : b;
        this.ads.push(c.id === a.motor.id ? a : c.id === b.motor.id ? b : better);
        if (unknown && c.seen === true && !c.firm) this.book('A muddle at the paper. The inspection money came back.', lookFee(num(c.ask, 1, 1e6, this.ads[i].ask)), 'cars');
        else if (unknown && c.firm === true) this.note('A muddle at the paper. The better car for the price agreed.');
      }
    }
    columns.slice(0, this.ads.length).forEach((c, i) => {
      const ad = this.ads[i], ask = Math.round(num(c.ask, 1, 1e6, 0));
      if (c.seen === true) look(ad);
      if (ask && (c.id === undefined || c.id === ad.motor.id)) {
        if (c.firm === true) ad.firm = true;
        ad.ask = ad.firm ? ask : Math.min(ask, ad.ask);
        ad.floor = Math.min(ad.floor, ad.ask);
      }
      if (c.gone === 'sold' || c.gone === 'insulted') ad.gone = c.gone;
    });
  }
  /** all of it: money and metal */
  get wealth(): number { return this.money + this.motors.reduce((n, m) => n + dealer(m), 0); }

  /** no car, and none in the paper for what is left: only Mr Frost can help */
  get broke(): boolean { return !this.motors.length && !this.event && !this.ads.some(a => !a.gone && a.ask <= this.money); }

  toggle(on: boolean): void { this.on = on; if (on && !this.begun) this.begin(); this.save(); }
  /** the first week, for the first time or once more */
  begin(): void {
    const { on } = this; this.blank(); this.on = on; this.begun = true; this.money = 0; this.seed = 1 + Math.floor(this.chance() * 2e9);
    this.book('Five hundred pounds, found in a biscuit tin. Told nobody.', START); this.print(START); this.save();
  }

  /** only for the page where new things are tried first (`lend` in purse.ts): one can look at dear cars and parts without weeks of work */
  tin(sum = 5000): void { this.book('Another biscuit tin, a bigger one. Somebody is testing.', sum); this.save(); }
  /** every penny comes through here */
  private book(what: string, sum: number, to?: Purpose, car?: Motor): void {
    if (car?.outlay !== undefined) car.outlay -= sum;
    this.money += sum; if (to) this.sums[to] = (this.sums[to] ?? 0) + sum; this.diary.push({ week: this.week, text: what, sum, left: this.money }); if (this.diary.length > PAGE) this.diary.shift(); }
  /** Only what has been driven to its end takes a week. If giving up did, somebody would turn the weeks like pages until the right car is in the paper */
  private turn(): void {
    if (this.request && !this.due(this.request)) this.request = undefined;
    this.week++; this.club = null; this.blame = null; this.event = null; this.print(this.wealth);
    for (const m of this.sale.keys()) this.sale.set(m, caller(m, this.seed, this.week));
  }

  // ---------------------------------------------------------------------------------------------- what is open

  get motor(): Motor | null { return this.motors[this.chosen] ?? null; }
  choose(i: number): void { if (this.motors[i]) { this.chosen = i; this.save(); } }
  has(test: string): boolean { return this.done.has(test); }
  /** passed with distinction */ shines(test: string): boolean { return this.fine.has(test); }
  honoured(cls: Class): boolean { return levelFor(cls).tests.every(t => this.fine.has(t.id)); }
  signatures(cls: Class): number { return this.signed[cls.id] ?? 0; }
  /** how many classes let one in */
  get open(): number { let n = 1; while (n < CLASSES.length && this.signatures(CLASSES[n - 1]!) >= SIGNATURES) n++; return n; }
  licensed(cls: Class): boolean { return levelFor(cls).tests.every(t => this.done.has(t.id)); }
  /** A lost graphics context leaves the books open, but the starter must take no money. Never saved. */
  noPicture = false;
  /** A middle class that would otherwise be left out when three rallies fall on one date. */
  request?: Class;
  due(cls: Class): number { return due(this.seed, this.week, cls); }
  askFor(cls?: Class): void { if (!this.event && (!cls || CLASSES.indexOf(cls) < this.open)) { this.request = cls; this.save(); } }
  /** Which club has offered a road for this weekend. Until somebody pays, the invitation can be changed or handed back. */
  club: Region | null = null;
  cabinet: Cabinet = {};
  /** the cups that have brought a car home. A prize always finds a place, even beside a full garage; only buying needs room */ readonly gifts = new Set<string>();
  private present(r: PrivateerResults, cup: string, name: string): void {
    if (this.gifts.has(cup)) return; this.gifts.add(cup);
    const mine = this.motors.map(m => m.id), id = r.gift = r.tour ? TOURS[r.tour.tour].prize : cup === 'climb' ? prizeBike(r.cls, mine) : prizeCar(r.cls, cup, this.seed, mine, c => this.offered(c)), m = quote(id, false, this.seed, this.week)!.motor;
    m.parts = prizeParts(r.cls, id); m.since = this.week; m.guarantee = this.week + COVER.new - 1; this.motors.push(m); this.album[id] ??= 0;
    this.book(`${name} came with ${cup === 'climb' ? 'a bike' : cup === 'rxwc' ? 'a quad' : 'a car'}: a new ${nameOf(id)}. The keys were in the cup.`, 0, 'cars');
  }
  invite(club: Region | null): void { if (!this.event) { this.club = club; this.save(); } }
  course(club: Region) { return course(STAGES, club, this.cabinet[club]); }
  get sprint(): Sprint { const s = sprintOf(this.seed, this.week, this.open); if (this.club) s.road = this.course(this.club); return s; }
  private points(r: PrivateerResults): void {
    const club = r.id === RING ? null : r.kind === 'cross' || r.kind === 'climb' || r.kind === 'strip' ? r.kind : r.kind === 'sprint' ? this.club : null;
    if (!club) return;
    const { round, place, points } = r.cup = score(this.cabinet, club, r.kind === 'strip' ? order(this.seed, this.week, r.rally!.road + Number(r.rally!.place === 1)).map(who => ({ name: '', who, time: 0 })) : r.rally!.rows);
    this.book(`${SILVER[club][0]}, round ${round}. ${points} point${points === 1 ? '' : 's'}. ${ordinal(place)} ${round === 3 ? 'in the end' : 'so far'}.`, 0);
    if (round === 3 && place === 1) this.present(r, club, SILVER[club][0]);
  }
  /** the two championships of the arcade, and how far they are */ tours: Record<Tour, Going> = { rwc: { done: [], won: 0 }, rxwc: { done: [], won: 0 } };
  private going(all: unknown, tour: Tour): Going {
    const k = obj(obj(all)[tour]), roads = this.tourRoads(tour).map(r => r.id), done = [...new Set(list(k.done).filter((id): id is string => roads.includes(id as string)))];
    return { ...(done.length && known(k.car) && { car: k.car }), done, won: Math.floor(num(k.won, 0, 9999, 0)) };
  }
  tourRoads(tour: Tour): readonly StageSpec[] { return tourCourse(tour, this.tracks); }
  /** the road that comes now in this championship */
  ahead(tour: Tour): StageSpec { const all = this.tourRoads(tour), { done } = this.tours[tour]; return all.find(r => !done.includes(r.id)) ?? all[0]!; }
  /** from nought again, with another car */
  afresh(tour: Tour): void { if (this.look() || this.event) return; this.tours[tour] = { done: [], won: this.tours[tour].won }; this.save(); }
  /** the class a car belongs to by what it can do, tuning and all: the first one whose restrictor would leave it alone */
  leagueOf(m: Motor | null | undefined): Class { return CLASSES[m ? CEILINGS.findIndex(most => rating(m) <= most) : 0]!; }
  /** the class of the duel: that of the car, until somebody has paid */
  get league(): Class { return this.event?.kind === 'duel' ? classOf(this.event.id) : this.leagueOf(this.motor); }
  /** who wants to race this week */ get challenge(): Challenge { return challengeOf(this.seed, this.week, this.league); }
  goldTime(road: StageSpec): number { return knownMedals(road)?.gold ?? 0; }
  /** the meeting of the week, or the next one of the RXWC */
  meeting(id: string): Meeting { return id === RING ? meetingIn(CLASSES.at(-1)!, this.ahead('rxwc')) : this.cross; }
  /** a road of a championship is won */
  private advance(r: PrivateerResults, tour: Tour, road: StageSpec, won: boolean): void {
    const t = this.tours[tour], of = this.tourRoads(tour).length; if (won) { t.car ??= r.motor.id; t.done.push(road.id); } r.tour = { tour, done: t.done.length, of }; if (t.done.length < of) return;
    const { name, sum } = TOURS[tour]; r.tour.sum = sum; this.tours[tour] = { done: [], won: t.won + 1 }; r.earned += sum; this.book(`The ${name} is mine, all ${of} of it.`, sum, 'prizes'); this.present(r, tour, `The ${name}`);
  }
  get round(): StageSpec { return roundOf(this.week); }
  /** Dust Run, if it sets off this weekend */ get raid(): Raid | null { return raidOf(this.seed, this.week, this.open); }
  /** the motorbikes, if they meet this weekend */ get climb(): Ascent | null { return climbOf(this.seed, this.week, this.open); }
  /** The drag strip, if it is open this weekend. The car sets the class, as far as that one is open */
  get day(): Day | null { const road = openDay(this.seed, this.week); return road && this.dayOn(road); }
  dayOn(road: StageSpec): Day { const e = this.event; return dayIn(e?.kind === 'strip' ? classOf(e.id) : CLASSES[Math.min(this.open - 1, CLASSES.indexOf(this.leagueOf(this.motor)))]!, road); }
  private paces = new Map<string, Pace>();
  /** Driven once for each car, and then known. Without end: with these gears it spins on the way. */
  private pace(road: StageSpec, m: Parameters<typeof tuned>[0], aids = HELP.strong): Pace {
    const key = JSON.stringify([road.id, m, aids]), known = this.paces.get(key); if (known) return known;
    if (this.paces.size > 60) this.paces.clear(); const t = tuned(m), hold = paceOf(m.id, t, road, aids, false), best = paceOf(m.id, t, road, aids, true), pace: Pace = hold + best < Infinity ? [hold, best] : [Infinity, Infinity]; this.paces.set(key, pace); return pace;
  }
  /** The gears a car is quickest with down the strip, if its box leaves a choice. If its own help cannot hold it, somebody better drives; and nobody is slower than a van */
  private quickest(road: StageSpec, boxed: boolean, built: (gears: Fit['gears']) => Parameters<typeof tuned>[0], own: Aids): { gears: Fit['gears']; pace: Pace } {
    for (const aids of [own, HELP.strong]) {
      const best = ([0, -1, 1] as const).slice(0, boxed ? 3 : 1).map(gears => ({ gears, pace: this.pace(road, built(gears), aids) })).reduce((a, b) => b.pace[1] < a.pace[1] - .02 ? b : a);
      if (best.pace[1] < Infinity) return best;
    }
    const limp = distanceOf(road) / 25 + 5; return { gears: 0, pace: [limp, limp - .2] };
  }
  /** our own ones, and what the car can do with them on a good day */
  gearing(road: StageSpec, m: Motor) { return this.quickest(road, !!m.parts.gearbox, gears => goodDay(m, gears), aidsFor(m)); }
  /** The race that comes now on the strip; before the entry it is the first one */
  get lane(): OtherLane | null {
    const { day, event: e } = this, m = e?.kind === 'strip' ? e.motor : this.motor; if (!day || !m) return null;
    const race = e?.kind === 'strip' ? Math.min(e.times.length, RACES.length - 1) : 0, foe = this.regulars(day.cls, this.week, [facing(this.seed, this.week, race)])[0]!, parts = trim(day.cls, foe.car);
    const built = (gears: Fit['gears']) => ({ id: foe.car, parts, fit: { ...newFit(), tyres: 'road' as const, gears }, ills: {}, side: 1 as const }), theirs = this.quickest(day.road, !!parts.gearbox, built, HELP.strong);
    const mine = this.gearing(day.road, m).pace, { wait, ...plan } = against(day.cls, race, mine, theirs.pace[1], this.seed, this.week); return { race, foe, tuning: sound(built(theirs.gears)), plan, wait, mine };
  }
  /** what is on, this weekend and later */
  weekend(later = 0): Weekend { const w = weekendOf(this.seed, this.week + later, this.open, this.tracks, this.request && later === this.due(this.request) ? this.request : undefined); if (!later && this.club) w.sprint.road = this.course(this.club); return w; }
  get cross(): Meeting { return meetingOf(this.seed, this.week, this.open, this.tracks); }
  /** The draw and the times stay the same. Until the prize is won Mudwina brings a plain pickup, in the film too. */
  regulars(cls: Class, week = this.week, who?: readonly number[]) {
    const e = this.event, mine = (e?.kind === 'cross' || e?.kind === 'strip') && e.week === week ? e.motor : this.motor;
    const four = regulars(cls, this.seed, week, mine?.id, who);
    for (const f of four) if (!this.offered(f.car)) f.livery = { ...f.livery, body: 'pickup' };
    return four;
  }
  /** weeks until this class has a rally again */
  until(cls: Class): number { return untilRally(this.seed, this.week, this.open, cls, this.tracks); }
  /** what the places bring */
  prizes(kind: Kind, id: string): readonly number[] {
    if (kind === 'duel') return duelMoney(this.league).prizes; if (kind === 'gold') return GOLD.prizes; if (id === RING) return this.meeting(id).prizes; if (kind === 'sprint') return this.sprint.prizes; if (kind === 'raid') return this.raid?.prizes ?? []; if (kind === 'climb') return this.climb?.prizes ?? []; if (kind === 'strip') return this.day?.prizes ?? []; const { clash } = this.weekend(), all = kind === 'cross' ? this.cross.prizes : classOf(id).prizes, more = clash && (kind === 'cross' || classOf(id) === this.cross.cls);
    return more ? richer(all) : all;
  }

  /** what it costs to start there */
  fee(kind: Kind, id: string): number { return kind === 'test' ? classOf(id).test : kind === 'rally' ? classOf(id).entry : kind === 'sprint' ? this.sprint.entry : kind === 'duel' ? duelMoney(this.league).entry : kind === 'gold' ? GOLD.entry : kind === 'cross' ? this.meeting(id).entry : kind === 'raid' ? this.raid?.entry ?? 0 : kind === 'climb' ? this.climb?.entry ?? 0 : kind === 'strip' ? this.day?.entry ?? 0 : 0; }
  /** why not, in a word for the page; null: go */
  bar(kind: Kind, id: string): 'graphics' | 'busy' | 'closed' | 'licence' | 'date' | 'car' | 'bike' | 'only' | 'season' | 'scrutineer' | 'money' | null {
    if (this.noPicture) return 'graphics'; if (this.event) return 'busy'; if (kind === 'trial') return 'closed'; if (kind === 'round') return null; if (kind === 'raid' && !this.raid || kind === 'climb' && !this.climb || kind === 'strip' && !this.day) return 'date'; const cls = this.classFor(kind, id), tour = tourOf(kind, id); if ((tour || kind === 'duel') && !this.arcade || tour && !this.tourRoads(tour).length) return 'closed';
    if (CLASSES.indexOf(cls) >= this.open) return 'closed'; if (kind === 'rally' && !this.licensed(cls)) return 'licence'; if (kind === 'rally' && !this.weekend().rallies.includes(cls) || kind === 'cross' && !tour && !this.weekend().cross) return 'date'; if (!this.motor) return 'car'; if (tour && (this.tours[tour].car ?? this.motor.id) !== this.motor.id) return 'season'; if (kind === 'climb' && !solo(this.motor.id)) return 'bike'; if (kind === 'sprint' && this.sprint.only && !this.sprint.only.ok(this.motor)) return 'only';
    if (kind !== 'test' && kind !== 'strip' && checks(cls, this.motor).some(c => !c.ok && !c.unsure)) return 'scrutineer'; return this.money < this.fee(kind, id) ? 'money' : null;
  }
  classFor(kind: Kind, id: string): Class { return kind === 'duel' ? this.league : kind === 'sprint' ? this.sprint.cls : kind === 'cross' ? this.meeting(id).cls : kind === 'raid' ? this.raid?.cls ?? classOf(id) : kind === 'climb' ? this.climb?.cls ?? classOf(id) : kind === 'strip' ? this.day?.cls ?? classOf(id) : classOf(id); }
  roads(e: Pick<Event, 'kind' | 'id'>): readonly StageSpec[] {
    if (e.kind === 'trial') return [LANE];
    if (e.kind === 'cross') { const { road } = this.meeting(e.id); return [road, road]; } // the heat, and the final
    if (e.kind === 'strip') { const road = this.day?.road ?? STRIPS[0]!; return RACES.map(() => road); }
    if (e.kind === 'climb') return [this.climb?.hill ?? HILLS[0]!]; if (e.kind === 'duel') return [this.challenge.road]; if (e.kind === 'gold') return [this.ahead('rwc')];
    if (e.kind === 'raid') return RAID_ROADS; if (e.kind === 'round') return [this.round]; if (e.kind === 'sprint') return [this.sprint.road]; const level = levelFor(classOf(e.id));
    return e.kind === 'rally' ? level.rally.roads : level.tests.filter(t => t.id === e.id).map(t => t.road);
  }
  nameOf(e: Pick<Event, 'kind' | 'id'>): string { return e.kind === 'trial' ? 'Test drive' : e.kind === 'raid' ? RAID : e.kind === 'round' ? 'Ice-cream round' : e.kind === 'sprint' ? `${this.sprint.road.name} sprint` : e.kind === 'duel' ? `Duel with ${this.challenge.foe.name}` : e.kind === 'gold' ? `RWC, ${this.ahead('rwc').name}` : e.id === RING ? `RXWC, ${this.ahead('rxwc').name}` : e.kind === 'cross' ? `${this.cross.road.name} rallycross` : e.kind === 'climb' ? this.climb ? climbName(this.climb) : 'Hill climb' : e.kind === 'strip' ? OPEN_DAY : e.kind === 'test' ? EXAM[e.id]![0] : levelFor(classOf(e.id)).rally.name; }

  /** Pays and goes. When the scrutineer finds something its owner did not know, nobody pays and the faults are named */
  enter(kind: Kind, id: string): StageSpec | { found: FaultId[] } | null {
    // The other window may have paid, finished or spent the last minutes before its storage event reaches us.
    if ((kind === 'raid' || kind === 'test' || kind === 'strip') && this.look()) return null;
    if (this.bar(kind, id)) return null; const cls = kind === 'round' ? CLASSES[0]! : this.classFor(kind, id), m = kind === 'round' ? van() : this.motor!;
    if (kind !== 'test' && kind !== 'round' && kind !== 'strip') { const found = checks(cls, m).filter(c => !c.ok).map(c => (c.id === 'sills' ? 'sills' : 'exhaust') as FaultId); if (found.length) { learn(m, ...found); this.save(); return { found }; } }
    const e: Event = { kind, ...((kind === 'rally' || kind === 'cross' || kind === 'sprint' || kind === 'raid') && { limited: true }), id: kind === 'rally' || kind === 'test' || id === RING ? id : cls.id, seed: hash32(this.seed, this.week), week: this.week, motor: m, times: [], pure: true, service: null }, fee = this.fee(kind, id);
    this.entries++; this.event = e; if (fee) this.book(`${this.nameOf(e)}: ${kind === 'test' ? 'the examiner\'s fee' : 'the entry'}.`, -fee, 'fees'); this.save(); return this.roads(e)[0]!;
  }
  /** the road that comes now */
  get road(): StageSpec | null { const e = this.event; return e ? this.roads(e)[e.times.length] ?? null : null; }
  /** out of the service park: what it has cost in seconds is on the clock of the next road */
  drive(): StageSpec | null { const e = this.event; if (!e || (e.service || e.kind === 'raid' || e.kind === 'strip') && this.look()) return null; if (e.kind === 'trial') return this.road; e.pure &&= purist(e.motor); this.save(); return this.road; }
  get late(): number { const e = this.event; return e?.service ? penalty(e.service.spent, minutesFor(e)) : 0; }

  /** Where one stands on the grid of the final: the place in the heat, or behind everybody when the car was not ready. Null: this is the heat, or no race at all */
  get grid(): number | null { const e = this.event; return e?.kind !== 'cross' || !e.times.length ? null : this.late ? 5 : e.heat ?? 5; }
  /** place among the eight at this point of the road, `share` 0..1 along it */
  placeAt(time: number, share: number): number {
    const e = this.event, spec = this.road; if (!e || !spec || e.kind === 'trial' || e.kind === 'test' || e.kind === 'round' || e.kind === 'cross' || e.kind === 'climb' || e.kind === 'strip' || e.kind === 'duel' || e.kind === 'gold') return 0; const cls = classOf(e.id), roads = this.roads(e), all = table(cls, e.seed, [...roads], [...e.times, 0]), before = table(cls, e.seed, roads, e.times);
    const mine = e.times.reduce((a, b) => a + b, 0) + this.late + time; return 1 + all.filter(r => r.who >= 0).filter(r => { const was = before.find(b => b.who === r.who)!.time; return was + (r.time - was) * share < mine; }).length;
  }

  // ---------------------------------------------------------------------------------------------- after a road

  /** Read the book again at the finish. A loan lives only in this window. A paid entry
   * must still be on the same road, even if selling another car moved it along the row. */
  private home(): Event | null {
    const { event: was, seed, entries } = this;
    if (!was || !this.look()) return was;
    if (!this.begun || this.seed !== seed) return null;
    if (was.kind === 'trial') return was;
    const e = this.event;
    if (!e || this.entries !== entries || e.week !== was.week || e.kind !== was.kind || e.id !== was.id ||
        e.motor.id !== was.motor.id || e.times.length !== was.times.length) return null;
    e.pure &&= was.pure;
    return e;
  }
  finish(d: Finish, toll: Toll): PrivateerResults | null {
    // Another window can still undo a job in the park. We left with the minutes on our own clock.
    const drove = this.event?.motor, late = this.event?.kind === 'cross' ? 0 : this.late;
    const e = this.home(); if (!e) return null; const beside = e.kind === 'strip' ? this.lane : null; if (e.kind === 'strip' && !beside) return null; toll = this.burnt(e, toll);
    const cls = classOf(e.id), level = levelFor(cls), roads = this.roads(e), spec = roads[e.times.length]!, m = e.motor, heat = e.kind === 'cross' && !e.times.length, name = this.nameOf(e), opened = this.open;
    const out: PrivateerResults = { kind: e.kind, id: e.id, name, cls, motor: m, hot: toll.hot, test: null, rally: null, round: null, bill: e.kind === 'round' || e.kind === 'trial' ? [] : this.toll(m, toll, drove), late, opened: null, paid: this.fee(e.kind, e.id), earned: 0, before: this.marks[spec.id]?.time ?? null };
    if (e.kind === 'climb' && this.climb?.down) { out.down = true; out.before = null; }
    if (e.kind === 'trial') { const before = this.money; out.before = null; out.bill = this.handBack(m, toll); out.paid = before - this.money; return out; }
    if (e.kind !== 'round' && !heat && !out.down && !d.foul && d.time < (out.before ?? Infinity)) this.marks[spec.id] = { time: Math.round(d.time * 100) / 100, id: m.id };
    if (e.kind === 'round') {
      const r = delivered(toll.spilt, d.bumps, d.time, spec), pay = wage(r.arrived); out.round = { ...r, wage: pay }; out.earned = pay;
      this.book(r.arrived === CONES ? 'Ice-cream round: all 24 arrived. Mr Frost shook my hand.' : `Ice-cream round: ${r.arrived} of ${CONES} cones arrived.`, pay, 'wages'); this.talk(out); this.turn();
    } else if (e.kind === 'test') {
      const t = level.tests.find(q => q.id === e.id)!, value = valueOf(t.goal, d), mark = passMark(cls, t), best = passMark(cls, t, true), ok = passed(t.goal, value, mark), fine = passed(t.goal, value, best), had = this.licensed(cls), shone = this.honoured(cls); if (ok) this.done.add(t.id); if (fine) this.fine.add(t.id);
      out.test = { goal: t.goal, value, mark, passed: ok, licence: !had && this.licensed(cls), best, fine, honours: !shone && this.honoured(cls) ? cls.honours : 0 }; this.note(ok ? `Passed${fine ? ' with distinction' : ''}: ${name}.${out.test.licence ? ` That makes ${an(cls.name)} licence.` : ''}` : `Failed: ${name}. The examiner was kind about it.`);
      if (out.test.honours) { out.earned = cls.honours; this.book(`My name on the ${cls.name} board of honour, in gold paint. Spelt right.`, cls.honours, 'prizes'); } this.talk(out); this.turn();
    } else {
      const prizes = this.prizes(e.kind, e.id), first = !beside || !d.foul && (d.won ?? d.time < beside.plan.time + beside.wait); e.times.push(d.time + late); e.service = null; const rows: Row[] = beside ? this.pair(beside, d, first) : e.kind === 'duel' ? duelTable(this.challenge, d.time, d.foe) : e.kind === 'gold' ? goldTable(this.goldTime(spec), d.time) : out.down ? downTable(e.seed, d.place ?? 8, d.time) : e.kind === 'climb' ? climbTable(cls, e.seed, spec as Hill, d.time) : e.kind !== 'cross' ? table(cls, e.seed, roads, e.times) : d.table?.map(r => ({ name: r.you ? 'YOU' : r.name, who: r.you ? -1 : RIVALS.indexOf(r.name as never), time: r.time })) ?? crossTable(cls, this.seed, this.week, spec, heat ? HEAT : 4, d.time), over = !first || e.times.length === roads.length, place = beside && !first ? placeAfter(e.times.length - 1) : 1 + rows.findIndex(r => r.who < 0), r = out.rally = { cars: e.kind === 'duel' ? RIVALS.map(n => foeOf(n)!.car as PrivateCar) : e.kind === 'climb' ? riders(e.seed) : entries(cls, this.seed, e.week, m.id), road: e.times.length - 1, roads: roads.length, rows, place, ...(beside && d.by !== undefined && { by: d.by }), ...(beside && d.foul && { foul: d.foul }), over, prize: 0, purist: 0, signatures: this.signatures(cls), patron: 0 };
      if (heat) e.heat = place; if (!over) { e.service = { spent: 0, done: [] }; this.save(); return out; }
      r.prize = prizes[place - 1] ?? 0; if (e.pure) r.purist = Math.max(1, Math.round(r.prize * PURIST)); out.earned = r.prize + r.purist;
      if (e.kind === 'rally') { if (place <= 3 && (this.best[cls.id] ?? 8) > 3) r.patron = cls.patron.sum; this.signed[cls.id] = r.signatures += 1; this.best[cls.id] = Math.min(place, this.best[cls.id] ?? 8); if (place === 1) { this.won[cls.id] = (this.won[cls.id] ?? 0) + 1; this.present(out, cls.id, name); } }
      if (e.kind === 'raid') { this.raids.runs++; this.raids.best = Math.min(place, this.raids.best || 8); }
      this.points(out);
      this.book(`${name}: ${e.kind === 'gold' ? place === 1 ? 'gold' : 'not quick enough' : e.kind === 'duel' ? place === 1 ? 'won' : 'lost' : `${ordinal(place)} of ${beside ? 'eight' : ['one', 'two', 'three', 'four', 'five'][rows.length - 1] ?? 'eight'}`}.${r.purist ? ' And a tenth more for driving it myself.' : ''}`, out.earned, 'prizes'); if (r.patron) { out.earned += r.patron; this.book(`${cls.patron.who} shook my hand. There was something in it.`, r.patron, 'prizes'); } const tour = tourOf(e.kind, e.id); if (tour) this.advance(out, tour, spec, place === 1); this.talk(out); this.turn();
    }
    if (this.open > opened) out.opened = CLASSES[this.open - 1]!; this.save(); return out;
  }
  /** the two of them on the strip, the first one first. Each has a clock of their own: the time of whoever came second may be the better one */
  private pair({ foe, plan }: OtherLane, d: Finish, first: boolean): Row[] {
    const all: Row[] = [{ name: 'YOU', who: -1, time: d.time }, { name: foe.name, who: RIVALS.indexOf(foe.name as never), time: d.foe ?? plan.time }]; return first ? all : all.reverse();
  }
  /** what the village makes of it, for the top of the next paper. Quiet weeks have news of their own */
  private talk(r: PrivateerResults): void {
    const m = r.motor, it = `${colourOf(m.paint)} ${nameOf(m.id)}`, dear = r.bill.reduce((n, b) => n + b.price, 0) > worth(m) * 0.35, n = r.kind === 'rally' ? Object.values(this.signed).reduce((a, b) => a + b, 0) : this.week, pick = (all: readonly string[]) => all[n % all.length]!; // rallies come every so many weeks: by the week it would be the same line every time
    this.news = r.kind === 'raid' ? pick(['Postcard from the desert: "Arrived. Sand everywhere. Please feed the cat."', 'Somebody from this village has been to the desert and back. The bath is still running brown.', 'A shoe has been found with a desert in it. The owner may collect both.']) : r.rally?.over && r.rally.place === 1 ? (r.cls.id === 'w' && r.kind === 'rally' ? 'Local driver wins World Cup. Cat back up tree.' : `${r.name} won by ${an(it)} from this village. ${pick(CHEERS)}`)
      : dear ? pick(SPLINTERS) : r.kind === 'strip' ? pick(SMOKE) : r.kind !== 'gold' && r.rally?.over && r.rally.place === r.rally.rows.length ? `${r.name}: the last one home was from here, ${pick(PATIENCE)}` : r.opened ? `Seen leaving the village early, with sandwiches: ${an(it)}.`
        : r.test?.fine ? 'Examiner seen smiling. He says that it was the wind.' : r.test?.licence ? `Hedges, gateposts and hens, take note: ${an(r.cls.name)} licence has been handed out.` : r.test && !r.test.passed ? 'The examiner is resting, and sees no visitors.' : r.round && r.round.arrived === CONES ? 'Every cone arrived. The dogs of the village are asking questions.' : r.round && r.round.arrived < 10 ? 'The dogs of the village report an excellent week.' : '';
  }
  private note(what: string): void { const last = this.diary.at(-1); if (last && last.week === this.week && last.text === what) return; this.book(what, 0); }
  /** what leaving the line of the strip has cost, however far one got after that */
  private burnt(e: Event, t: Toll): Toll {
    return e.kind !== 'strip' || t.metres < 1 ? t : { ...t, ills: { ...t.ills, ...Object.fromEntries(FAULTS.filter(f => BURNT[f] && canHave(e.motor.id, f)).map(f => [f, Math.min(1, Math.max(t.ills[f] ?? 0, ill(e.motor, f)) + BURNT[f]!)])) } };
  }
  /** the car gets back what the road has done to it */
  private toll(m: Motor, t: Toll, drove = m): Damage[] {
    // A job in the other window may have put some of the old wear right.
    this.changed(m); // the caller must not keep yesterday's price through a crash and retirement in service
    const bill: Damage[] = [];
    for (const f of FAULTS) { const was = ill(m, f), is = Math.min(1, (t.ills[f] ?? 0) + (was - ill(drove, f))); if (is <= was) continue; m.ills[f] = Math.round(is * 1e6) / 1e6; // a short road takes less than a thousandth of an engine
      const blame = t.blame[f];
      if (!blame && covered(m, this.week, f, was, is)) {
        this.note(`${nameOf(m.id)}: ${called(m, f).toLowerCase()} put right under guarantee.`); mend(m, f); bill.push({ fault: f, was, is, price: 0, covered: true });
      } else if (blame || (is >= TROUBLE && was < TROUBLE)) bill.push({ fault: f, was, is, ...(blame ? { blame } : {}), price: repairPrice(m.id, f, is) }); }
    this.blame = { ...t.blame }; /* as it is now: the car rolls on behind the finish, and finds another tree */ if (t.side !== drove.side) m.side = t.side; recordDrive(m, t.metres, t.seconds);
    this.album[m.id] = (this.album[m.id] ?? 0) + t.metres / MILE; learn(m, ...felt(m)); return bill.sort((a, b) => b.price - a.price);
  }
  /** goes home in the middle. The entry is gone and the car keeps what it has, but it is still the same week */
  retire(toll?: Toll): boolean {
    const drove = this.event?.motor, e = this.home(); if (!e) return false;
    if (e.kind === 'trial') { this.handBack(e.motor, toll); return true; }
    if (toll && e.kind !== 'round') this.toll(e.motor, this.burnt(e, toll), drove);
    this.note(e.kind === 'round' ? 'Ice-cream round: turned back. The children were brave.' : `${this.nameOf(e)}: went home early.`); this.blame = this.event = null; this.save(); return true;
  }

  // ---------------------------------------------------------------------------------------------- the service park

  get tasks(): Task[] { const e = this.event; return e?.service ? tasks(e.motor, e.service.arrival) : []; }
  /** can this still be done? Late is allowed, very late is not */
  can(t: Task): boolean { const e = this.event; return !!e?.service && t.price <= this.money && e.service.spent + t.minutes <= minutesFor(e) + (e.kind === 'strip' ? 0 : MOST_LATE); }
  service(job: Job): boolean {
    if (this.look()) return false;
    const e = this.event, t = this.tasks.find(q => sameJob(q.job,job)); if (!e?.service || !t || !this.can(t)) return false;
    if (job.kind === 'tyres' || job.kind === 'page' || job.kind === 'adjust') e.service.arrival ??= asIs(e.motor);
    else {
      if (job.kind === 'mend' && job.fault === 'tyres') e.service.arrival = { ...(e.service.arrival ?? asIs(e.motor)), fresh: true }; // four wheels come off only once
      e.service.done.push(job.kind === 'mend' && job.fault === 'tyres' ? 'New tyres' : t.name);
    }
    work(e.motor, job); e.service.spent += t.minutes; if (t.price) this.book(`${job.kind === 'mend' ? `${t.name}, put right in a field` : t.name}.`, -t.price, 'mending', e.motor); this.save(); return true;
  }

  // ---------------------------------------------------------------------------------------------- the paper

  inspect(i: number): FaultId[] | null { const ad = this.ads[i]; if (!ad || ad.gone || ad.seen || this.money < lookFee(ad.ask)) return null; this.book(`An hour under ${ad.owner === 'The vicar' ? 'the vicar\'s' : `a ${ad.motor.year}`} ${nameOf(ad.motor.id)}, with a torch.`, -lookFee(ad.ask), 'cars'); const news = look(ad); this.save(); return news; }
  offer(i: number, sum: number): { answer: Answer; said: string } | null { const ad = this.ads[i]; if (!ad || ad.gone || ad.firm) return null; const answer = haggle(ad, sum), all = REPLY[answer]; this.save(); return { answer, said: all[(this.week + i * 3) % all.length]! }; }
  /** why not */
  shut(i: number): 'gone' | 'money' | 'room' | null { const ad = this.ads[i]; return !ad || ad.gone ? 'gone' : this.motors.length >= ROOM ? 'room' : ad.ask > this.money ? 'money' : null; }
  buy(i: number): boolean {
    if (this.look() || this.shut(i)) return false; const ad = this.ads[i]!, m = structuredClone(ad.motor); ad.gone = 'sold'; m.outlay = m.paid = ad.ask; m.since = this.week; this.motors.push(m); this.chosen = this.motors.length - 1;
    this.book(`Bought ${an(colourOf(m.paint))} ${nameOf(m.id)}, ${m.year}, from ${ad.owner.replace(/^(The|A) /, w => w.toLowerCase())}.`, -ad.ask, 'cars'); this.album[m.id] ??= 0; this.save(); return true;
  }

  /** the car somebody rallies just now stays */
  free(m: Motor): boolean { return this.motors.includes(m) && this.event?.motor !== m; }
  private part(m: Motor): void { const was = this.motor; this.sale.delete(m); this.motors = this.motors.filter(x => x !== m); this.chosen = Math.max(0, was && was !== m ? this.motors.indexOf(was) : Math.min(this.chosen, this.motors.length - 1)); }
  /** to the dealer, now */
  sell(m: Motor): number { if (!this.free(m)) return 0; const sum = dealer(m); this.part(m); this.book(`Sold the ${nameOf(m.id)} to the dealer. He did not look up.`, sum, 'cars'); this.save(); return sum; }
  /** into the paper: somebody may ring next week */
  advertise(m: Motor, on = true): void { if (!this.free(m)) return; if (on) this.sale.set(m, null); else this.sale.delete(m); this.save(); }
  /** whoever has rung wants the car that was in the paper, and not what is left of it */
  private changed(m: Motor): void { if (this.sale.get(m)) this.sale.set(m, null); }
  /** undefined: not for sale; null: nobody has rung */
  callerFor(m: Motor): Caller | null | undefined { return this.sale.get(m); }
  accept(m: Motor): number { if (this.look()) return 0; const c = this.sale.get(m); if (!c || !this.free(m)) return 0; this.part(m); this.book(`Sold the ${nameOf(m.id)} to ${c.who.replace(/^(The|A) /, w => w.toLowerCase())}. ${m.miles > 100000 ? 'It waved, I think.' : 'Waved.'}`, c.sum, 'cars'); this.save(); return c.sum; }

  // ---------------------------------------------------------------------------------------------- the dealers

  /** What may come to market this week. A car already in the book stays there. */
  offered(id: PrivateCar): boolean { return id !== 'moonster' || this.hasMatador(); }
  /** the same for a used one: nobody hands a Gale on to a driver whose class has no place for it */
  secondHand(id: PrivateCar): boolean { return this.offered(id) && (!CAR_SPEC[id].fan || this.open >= CLASSES.length); }
  /** The World Cup and a season of rallycross driven to the end, in whatever place: then the races of the normal game open here too */
  get arcade(): boolean { return !!this.best.w && this.cabinet.cross?.best !== undefined; }
  /** Sold tickets stay in the window until Saturday, even if the car has been sold on. */
  private sold = new Set<PrivateCar>();
  gone(o: Offer): boolean { return o.week !== this.week || o.seed !== this.seed || o.used && this.sold.has(o.motor.id); }
  /** The desk quotes afresh: no offer, stale price or enquiry in a second window may take a car away. */
  private ticket(o: Offer): Offer | null {
    if (this.event || this.gone(o)) return null;
    const { id, paint } = o.motor;
    const fresh = known(id) && (o.used ? this.secondHand(id) : this.offered(id)) && quote(id, o.used, this.seed, this.week, paint.primary);
    return fresh && fresh.price === o.price ? fresh : null;
  }
  /** A loan lasts until we leave the road. It is never in the garage or in the save. */
  borrow(o: Offer): boolean {
    if (this.noPicture || this.look() || this.money < EXCESS) return false;
    const t = this.ticket(o); if (!t) return false;
    for (const key of SYSTEMS) {
      const n = o.motor.set[key]; if (n !== undefined && range(t.motor,key).includes(n)) t.motor.set[key] = n;
    }
    for (const key of Object.keys(readKnobs(o.motor.knobs ?? {})) as Dial[]) if (adjustable(t.motor,key)) (t.motor.knobs ??= {})[key] = o.motor.knobs![key]!;
    this.event = { kind: 'trial', id: 'l', seed: this.seed, week: this.week, motor: t.motor, pure: false, times: [], service: null };
    return true;
  }
  private handBack(m: Motor, toll?: Toll): Damage[] {
    if (this.event?.kind === 'trial') this.event = null; const bill: Damage[] = [];
    // No charge for honest wear, or for the dent marked on the ticket before the drive.
    if (toll) for (const f of FAULTS) {
      const blame = toll.blame[f], was = ill(m, f), is = Math.min(1, toll.ills[f] ?? 0);
      if (!blame || is <= was) continue;
      const price = repairPrice(m.id, f, is) - repairPrice(m.id, f, was);
      if (price > 0) bill.push({ fault: f, was, is, price, blame });
    }
    const sum = Math.min(this.money, EXCESS, bill.reduce((n, item) => n + item.price, 0));
    if (sum) { this.book(`On the test drive, damage to the ${nameOf(m.id)}.`, -sum, 'mending'); this.save(); }
    return bill.sort((a, b) => b.price - a.price);
  }
  take(o: Offer, exchange?: Motor): Motor | null {
    if (this.look()) return null;
    const sale = this.ticket(o);
    if (!sale || (exchange ? !this.free(exchange) : this.motors.length >= ROOM)) return null;
    const { price, motor: m, used } = sale, given = exchange ? dealer(exchange) : 0;
    if (this.money + given < price) return null;
    if (exchange) { this.part(exchange); this.book(`In part exchange, the ${nameOf(exchange.id)}.`, given, 'cars'); }
    m.paid = price; m.since = this.week; m.guarantee = this.week + (used ? COVER.used : COVER.new) - 1;
    if (used) this.sold.add(m.id);
    this.motors.push(m); this.chosen = this.motors.length - 1; this.album[m.id] ??= 0;
    this.book(`${nameOf(m.id)}, ${used ? 'second-hand' : rebuilt(m.id) ? 'rebuilt by the works' : 'new'}. Guaranteed through week ${m.guarantee}.`, -price, 'cars');
    this.save(); return m;
  }

  // ---------------------------------------------------------------------------------------------- the workshop

  private pays(what: string, sum: number, to: Purpose, car?: Motor): boolean { if (sum > this.money) return false; this.book(what, -sum, to, car); return true; }
  repair(m: Motor, f: FaultId): boolean { if (!this.free(m) || !ill(m, f) || !this.pays(`${nameOf(m.id)}: ${called(m, f).toLowerCase()} ${ill(m, f) >= TROUBLE ? 'put right' : 'made new'}.`, cost(m, f), 'mending', m)) return false; mend(m, f); this.save(); return true; }
  /** every fault that is known, as far as the money goes; the cheap ones first, so that most of them get done */
  repairAll(m: Motor): number { let n = 0; for (const f of FAULTS.filter(q => ill(m, q) >= TROUBLE && m.known.includes(q)).sort((a, b) => cost(m, a) - cost(m, b))) if (this.repair(m, f)) n++; return n; }
  /** looks for what cannot be felt */
  ramp(m: Motor): FaultId[] | null { if (!this.free(m) || !this.pays(`An hour under my own ${nameOf(m.id)}.`, RAMP, 'mending')) return null; const news = secret(m); learn(m, ...news); this.save(); return news; }
  /** the price of a step, by default the next one: half when somebody has one second-hand this week */
  priceOf(m: Motor, g: GroupId, n = (m.parts[g] ?? 0) + 1): number { return n > steps(g) ? 0 : this.shelf.includes(g) ? partWorth(m.id, g, n) : partPrice(m.id, g, n); }
  fit(m: Motor, g: GroupId): boolean {
    const n = (m.parts[g] ?? 0) + 1; if (n > steps(g) || !this.free(m) || !this.pays(`${groupOf(m.id, g).steps[n - 1]!.name}${this.shelf.includes(g) ? ', second-hand,' : ''} for the ${nameOf(m.id)}.`, this.priceOf(m, g), 'parts', m)) return false;
    this.become(m, withPart(m, g));
    if (g === 'body' && n === 2 && !m.wrap && !lineOf(m.id).trim) { const [secondary, accent] = suggest(m.paint.primary); m.paint = { ...m.paint, secondary, accent }; m.wrap = 'stripes'; } this.save(); return true;
  }
  /** once it has been to the paint shop, they go on trying until one likes it */
  respray(m: Motor, paint: Partial<Paint>, wrap?: WrapId): void { if (!this.free(m) || (m.parts.body ?? 0) < 2) return; m.paint = { ...m.paint, ...paint }; if (wrap) m.wrap = wrap; this.save(); }
  /** the same car, only changed: the lists know it by itself */
  private become(m: Motor, then: Motor): void { for (const k of Object.keys(m) as (keyof Motor)[]) if (!(k in then)) delete (m as Partial<Motor>)[k]; Object.assign(m, then); }
  /** off again, and sold for a little less than half. What was there before goes back on */
  strip(m: Motor, g: GroupId): number { const n = m.parts[g] ?? 0; if (!n || !this.free(m)) return 0; const then = withoutPart(m, g); if (beforeStripping(then)) return 0; const sum = Math.round(partWorth(m.id, g, n) * 0.8); this.become(m, then); this.changed(m); this.book(`Took off and sold: ${groupOf(m.id, g).steps[n - 1]!.name.toLowerCase()}.`, sum, 'parts', m); this.save(); return sum; }
  /** has a system fitted */
  wire(m: Motor, s: SystemId): boolean { if (!this.free(m) || has(m, s) || missing(m, s).length || !this.pays(`${SYSTEM[s].name} for the ${nameOf(m.id)}.`, SYSTEM[s].price, 'parts', m)) return false; m.fitted.push(s); this.save(); return true; }
  /** turns the knob; that may be done anywhere, also in the service park */
  tune(m: Motor, s: SystemId, step: AidStep): void { if (!this.look() && range(m, s).includes(step)) { m.set[s] = step; this.save(); } }
  setup(m: Motor, change: Partial<Fit>): void { if (!this.free(m)) return; Object.assign(m.fit, change); this.save(); }

  /** Buy, exchange or sell the part being looked at, in one entry on the statement. */
  change(m: Motor, x: Extra): boolean {
    if (!this.free(m) || !Object.hasOwn(EXTRA, x)) return false;
    const { need, price, then, remove, was } = bargain(m, x);
    if (need || price > this.money) return false;
    const what = remove ? 'Sold ' : was ? 'Traded '+EXTRA[was].name.toLowerCase()+' for ' : 'Fitted ';
    this.book(what+EXTRA[x].name.toLowerCase()+' on the '+nameOf(m.id)+'.', -price, 'parts', then);
    this.become(m, then); this.changed(m); this.save(); return true;
  }
  adjust(m: Motor, key: Dial, value: -1 | 0 | 1): void {
    if (!this.free(m) || !adjustable(m, key)) return;
    if (value) (m.knobs ??= {})[key] = value; else if (m.knobs) delete m.knobs[key];
    if (m.knobs && !Object.keys(m.knobs).length) delete m.knobs;
    this.save();
  }
  settings(m: Motor, name: 'A' | 'B', save: boolean): void {
    if (!this.free(m)) return;
    if (save) (m.notes ??= {})[name] = { fit: { ...m.fit }, knobs: { ...m.knobs } };
    else { const n = m.notes?.[name]; if (!n) return; m.fit = { ...n.fit }; m.knobs = { ...n.knobs }; }
    this.save();
  }

  worth(m: Motor): number { return worth(m); }
  /** what it costs to put this right */
  price(m: Motor, f: FaultId): number { return cost(m, f); }
}
