/**
 * What is on: licence tests, rallies, a sprint every week, and the ice-cream round for hard times. The roads are those of the child's career
 * (src/shared/career.ts); fees, prizes, rivals and scrutineers are its elder brother's.
 */
import { CAR_SPEC, DUST, type StageSpec } from '../../contracts.ts';
import { saddled, type PrivateCar } from './cars.ts';
import { LEVELS, RIVALS, more, type Goal, type Level, type LevelId, type Test } from '../career.ts';
import { factsOf } from '../places.ts';
import { Rng, hash01, hash32 } from '../rng.ts';
import { TROUBLE, canHave, type FaultId, type Ills } from './faults.ts';
import { ill, type Motor } from './motor.ts';
import { clamp } from '../mathx.ts';
import type { Hill } from '../climb.ts';
import { GROUPS, fits, steps, type GroupId, type Parts } from './parts.ts';
import { REF, BEST } from './pace.ts';
import { purist } from './tech.ts';

export interface Class {
  id: LevelId; name: string;
  /** how far behind the best the others drive: the slowest of them more than twice this */ ease: number;
  /** pounds to try a test, and how much longer than the best one may take */ test: number; patience: number; /** pounds from the club for whoever has passed all four with distinction */ honours: number;
  /** pounds to start in the rally, and what the first eight get */ entry: number; prizes: readonly number[];
  /** who gives something, once, to a driver who is among the first three here for the first time, and why */ patron: { who: string; sum: number; line: string };
  /** in the service park, between two roads */ minutes: number;
  /** what the scrutineer wants to see */ needs: readonly NeedId[];
  /** the car this class is meant for. Its times (pace.ts) are what the others are measured against */ ref: { id: PrivateCar; parts: Parts; ills: Ills };
  /** the rally in one line */ line: string;
}
export type NeedId = 'sills' | 'guard' | 'exhaust' | 'cage' | 'harness' | 'extinguisher';

export const CLASSES: readonly Class[] = [
  { id: 'l', name: 'Novice', ease: 0.28, test: 12, patience: 1.4, honours: 120, entry: 25, prizes: [500, 360, 260, 200, 150, 110, 85, 65], patron: { who: 'The butcher', sum: 600, line: 'He likes to see his sausages in good company.' }, minutes: 15, needs: [], ref: { id: 'pip', parts: {}, ills: { dampers: 0.3, tyres: 0.25, engine: 0.2 } },
    line: 'Three short roads, a marquee, and a cake that has won more prizes than most drivers.' },
  { id: 'c', name: 'Club', ease: 0.16, test: 30, patience: 1.3, honours: 400, entry: 80, prizes: [1500, 1080, 820, 640, 490, 380, 290, 210], patron: { who: 'The driving school', sum: 1500, line: 'They ask you not to say who taught you.' }, minutes: 20, needs: ['sills', 'guard'], ref: { id: 'vesper', parts: { suspension: 1, tyres: 1, guard: 1 }, ills: {} },
    line: 'Three roads. The timekeeper is somebody\'s uncle, and he has a new pencil.' },
  { id: 'n', name: 'National', ease: 0.12, test: 75, patience: 1.24, honours: 1200, entry: 280, prizes: [3600, 2500, 1850, 1400, 1050, 800, 600, 450], patron: { who: 'A maker of garden sheds', sum: 3000, line: 'Your car and his sheds have stood up to the same weather.' }, minutes: 20, needs: ['sills', 'guard', 'exhaust', 'cage', 'harness', 'extinguisher'],
    ref: { id: 'vesper', parts: { engine: 1, gearbox: 1, diffs: 1, suspension: 2, brakes: 1, body: 1, tyres: 1, guard: 1, cage: 1, harness: 1, extinguisher: 1 }, ills: {} }, line: 'Four roads, in weather that other sports are called off for.' },
  { id: 'i', name: 'International', ease: 0.08, test: 180, patience: 1.18, honours: 3000, entry: 750, prizes: [7200, 4900, 3600, 2650, 1950, 1450, 1100, 800], patron: { who: 'The ferry company', sum: 8000, line: 'You have paid for most of the ship, after all.' }, minutes: 25, needs: ['sills', 'guard', 'exhaust', 'cage', 'harness', 'extinguisher'],
    ref: { id: 'vesper', parts: { engine: 2, gearbox: 1, diffs: 2, suspension: 3, brakes: 2, body: 2, tyres: 2, lamps: 1, guard: 1, cage: 1, harness: 1, extinguisher: 1 }, ills: {} }, line: 'Four long roads, two ferries, and a customs officer who likes cars.' },
  { id: 'w', name: 'World', ease: 0.05, test: 400, patience: 1.13, honours: 7500, entry: 2000, prizes: [15000, 10000, 7200, 5400, 4000, 3000, 2300, 1700], patron: { who: 'The biscuit factory', sum: 20000, line: 'Somebody has told them about the tin.' }, minutes: 30, needs: ['sills', 'guard', 'exhaust', 'cage', 'harness', 'extinguisher'],
    ref: { id: 'vesper', parts: Object.fromEntries(GROUPS.map(g => [g, steps(g)])), ills: {} }, line: 'Five roads. The others have lorries with kitchens in them. You have a flask.' },
];
export const classOf = (id: string): Class => CLASSES.find(c => c.id === id[0])!;
/** rallies one has to finish before the next class lets one in */
export const SIGNATURES = 2;

/** the same twenty lessons, for people with a driving licence and a mortgage. The second line is what the examiner says */
export const EXAM: Record<string, readonly [string, string]> = {
  l1: ['Moving off', 'Drive to the far end. We shall be there already.'], l2: ['Stopping', 'Between the flags and the arch. Not near them. Between.'],
  l3: ['Steering', 'The road bends. We expect you to bend with it.'], l4: ['Braking', 'There is one tight corner. You will know it when you meet it.'],
  c1: ['Handbrake turns', 'You may now do what you were thrown out of the car park for.'], c2: ['Hairpins', 'One after the other. Brake, turn, regret nothing.'],
  c3: ['Car control', 'Two bumps are allowed. The trees are on loan.'], c4: ['The jump', 'All four wheels off the ground, please. Then back on it.'],
  n1: ['Snow', 'Gently. It has only just fallen, and so will you.'], n2: ['Night', 'It is dark. That is the whole test.'],
  n3: ['Rain', 'We have towels. We shall not say where.'], n4: ['Fog', 'The road is still there. Probably.'],
  i1: ['Top speed', 'As fast as it goes. We have measured the straight; it is long enough.'], i2: ['The long jump', 'Bring your own sandwiches.'],
  i3: ['The Scandinavian flick', 'Lift off. Quick jab away, full lock across. Let it swing, then hold the handbrake for a second. Twice, on snow.'], i4: ['Storm', 'Uphill. The examiner will be watching from indoors.'],
  w1: ['Rough ground', 'It eats tyres. Do not feed it.'], w2: ['Ice', 'Walls of snow on both sides. Two bumps, no more.'],
  w3: ['Flat out at night', 'You will see about as far as you can stop. Not quite, in fact.'], w4: ['The pass', 'The highest road, in the worst weather. Afterwards there is soup.'],
};

/** what has to be reached to pass; `fine`: to pass with distinction */
export function passMark(cls: Class, t: Test, fine = false): number {
  switch (t.goal) {
    case 'bumps': return fine ? 0 : 2; case 'flicks': return fine ? 3 : 2;
    case 'jump': return (BEST[t.id] ?? 20) * (fine ? 0.82 : 0.62);
    case 'speed': return (BEST[t.id] ?? 40) * (fine ? 0.94 : 0.86);
    default: return Math.ceil((paceFor(cls, t.road) * (fine ? 1 + (cls.patience - 1) * 0.4 : cls.patience) + (t.goal === 'stop' ? fine ? 2 : 4 : fine ? 0 : 1)) * 2) / 2;
  }
}
export const passed = (goal: Goal, value: number, mark: number): boolean => (more(goal) ? value >= mark : value <= mark);

/** seconds the best need on this road in a car of this class */
export function paceFor(cls: Class, spec: StageSpec): number {
  const i = CLASSES.indexOf(cls);
  // The island club sets its own scratch time. Allow for the road cars on a lap with long flat-out sections.
  if (spec.place === 'island') return factsOf('island')!.lap!.medals[0] * [1.55, 1.23, 1.14, 1.06, 1][i]!;
  return REF[spec.id]?.[i] ?? spec.length / 18;
}

// ------------------------------------------------------------------------------------------------ the others

export { RIVALS };
/** they do not slow down for anybody */
const BEHIND = [0.5, 0.8, 1.1, 1.4, 1.75, 2.1, 2.6];
const MISHAPS = ['found a ditch', 'is looking for a wheel', 'took a farm gate along', 'stopped for a sheep', 'chose the scenic road', 'is waiting for a tractor', 'landed on the roof, and is fine', 'has a hedge in the radiator'] as const;
/** and on the way through the desert */
const DESERT = ['is digging', 'followed a camel', 'has sand in the tea', 'took the wrong ship', 'is waiting for the wind to stop', 'asked for the way, and got a carpet', 'is looking for a wheel', 'went round the same dune twice'] as const;
/** What one of them does on one road; `seed` belongs to the entry, so the next rally is another day. Everybody has a better or a worse one, and sometimes a very bad one */
export function rival(cls: Class, who: number, seed: number, spec: StageSpec): { time: number; mishap?: string } {
  const local = !who && !spec.id.startsWith('random-') && region(spec.place), desert = DUST.indexOf(spec.place), words = desert < 0 ? MISHAPS : DESERT;
  const luck = hash01(spec.seed * 31 + who, spec.length, seed) - 0.5, bad = hash01(spec.seed * 17 + who, spec.length + 1, seed), time = paceFor(cls, spec) * (1 + cls.ease * ((local ? 0.32 : BEHIND[who]!) + 0.9 * luck)) + 1;
  return bad < 0.055 ? { time: time + 14 + 640 * bad, mishap: words[Math.floor(hash01(who, spec.length + 2, seed) * words.length)]! } : { time };
}
export interface Row { name: string; /** number among the rivals; -1: you */ who: number; time: number; /** on the last of these roads */ mishap?: string }
/** the table after so many roads; `times` are yours with everything added that the officials have found */
export function table(cls: Class, seed: number, roads: readonly StageSpec[], times: readonly number[], you = 'YOU'): Row[] {
  const rows: Row[] = RIVALS.map((name, who) => { const all = times.map((_, i) => rival(cls, who, seed, roads[i]!)), last = all[all.length - 1]?.mishap; const first = roads[0]; return { name: !who && first && !first.id.startsWith('random-') && region(first.place) ? SILVER[first.place][1] : name, who, time: all.reduce((s, r) => s + r.time, 0), ...(last ? { mishap: last } : {}) }; });
  rows.push({ name: you, who: -1, time: times.reduce((s, x) => s + x, 0) });
  return rows.sort((a, b) => a.time - b.time || a.who - b.who);
}
/** On a hill the highest is first, and of those who come over the top the quickest. One number for both, the smaller the better: seconds for whoever got over, and for all the others a thousand less the metres */
export const reached = (m: { height: number; time: number | null }): number => m.time ?? 1000 - m.height;
export const height = (value: number): number | null => value > 500 ? 1000 - value : null;
export function climbTable(cls: Class, seed: number, hill: Hill, mine: number, you = 'YOU'): Row[] {
  const rows: Row[] = RIVALS.map((name, who) => {
    const luck = hash01(hill.seed * 31 + who, 77, seed) - 0.5, far = 1.14 - cls.ease * BEHIND[who]! * 1.1 + 0.3 * luck;
    return { name, who, time: reached({ height: Math.round(hill.rise * clamp(far, 0.12, 0.97) * 10) / 10, time: far < 1 ? null : hill.beat.billycan * (1.02 + cls.ease * BEHIND[who]! * 1.6 - 0.14 * luck) }) };
  });
  rows.push({ name: you, who: -1, time: mine });
  return rows.sort((a, b) => a.time - b.time || a.who - b.who);
}
/** Down the hill it is a real race, and the place is what it was on the road: only who was where is drawn here. Without a time one is still up there, and last */
export const STUCK = 60;
export function downTable(seed: number, place: number, time: number, you = 'YOU'): Row[] {
  const all = RIVALS.map((name, who) => ({ name, who, draw: hash01(seed, who, 83) })).sort((a, b) => a.draw - b.draw || a.who - b.who), at = time >= STUCK ? RIVALS.length : place - 1, base = time >= STUCK ? 17 : time;
  const rows: Row[] = all.map(({ name, who, draw }, i) => { const k = i < at ? i - at : i - at + 1; return { name, who, time: base + .38 * k + .12 * draw * Math.sign(k) }; });
  rows.splice(at, 0, { name: you, who: -1, time }); return rows;
}
/** nothing on the car has helped its driver: the old hands pay a tenth more for that */
export const PURIST = 0.1;

// ------------------------------------------------------------------------------------------------ the scrutineer

export const NEED: Record<NeedId, { name: string; /** what the scrutineer says when it is not there */ no: string; part?: GroupId; fault?: FaultId }> = {
  sills: { name: 'No rust in the sills', no: 'I have put my thumb through it. And my other thumb.', fault: 'sills' },
  guard: { name: 'Sump guard', no: 'There are stones here. They look forward to meeting your engine.', part: 'guard' },
  exhaust: { name: 'A quiet exhaust', no: 'I heard you arrive. So did my mother, in Wales.', fault: 'exhaust' },
  cage: { name: 'Roll cage', no: 'The roof is made of tin. So are biscuit boxes.', part: 'cage' },
  harness: { name: 'Seat and harness', no: 'That is a sofa with a strap.', part: 'harness' },
  extinguisher: { name: 'Extinguisher', no: 'And what do you do if it burns? Blow?', part: 'extinguisher' },
};
/** the same in front of this car */
export const needOf = (id: NeedId, car: PrivateCar): { name: string; no: string } => (id === 'guard' && CAR_SPEC[car].electric ? { name: 'Battery guard', no: 'There are stones here. They look forward to meeting your battery.' } : id === 'guard' && saddled(car) ? { ...NEED[id], name: 'Bash plate' } : NEED[id]);
/** 'unsure': something is wrong with it that its owner has not noticed; the page says "as far as you know" */
export interface Check { id: NeedId; ok: boolean; unsure: boolean }
export const checks = (cls: Class, m: Motor): Check[] => cls.needs.filter(id => { const { fault, part } = NEED[id]; return part ? fits(m.id, part) : !fault || canHave(m.id, fault); }).map(id => { const { part, fault } = NEED[id], loud = id === 'exhaust' && m.kit?.tail === 'open', ok = part ? !!m.parts[part] : !loud && ill(m, fault!) < TROUBLE; return { id, ok, unsure: !ok && !loud && !!fault && !m.known.includes(fault) }; });

// ------------------------------------------------------------------------------------------------ every week something small

/** Some sprints are for some cars only, which is a reason to keep more than one. The old and the plain ones drive in the Club class at the most, whatever the purse */
export interface Only { name: string; line: string; ok: (m: Motor) => boolean; /** the best class it can be held in */ top: number }
export const ONLY: readonly Only[] = [
  { name: 'Old crocks', line: 'Only cars built before 1990. Most of the drivers were, too.', ok: m => m.year < 1990, top: 1 },
  { name: 'As sold', line: 'Power, drive and body as the dealer sold them. The scrutineer has brought his glasses.', ok: m => !Object.keys(m.kit ?? {}).length && !m.parts.engine && !m.parts.gearbox && !m.parts.diffs && (m.parts.body ?? 0) < 2, top: 1 },
  { name: 'Nothing plugged in', line: 'Whatever helps the driver is switched off, or was never there.', ok: m => purist(m), top: 4 },
];
export interface Sprint { cls: Class; road: StageSpec; entry: number; prizes: number[]; only?: Only }
export const small = (x: number) => (x < 100 ? Math.round(x / 5) * 5 : Math.round(x / 10) * 10);
/** One road, one morning, somewhere in the classes that are open: whoever wants to earn something between two rallies */
export function sprintOf(seed: number, week: number, open: number): Sprint {
  const rng = new Rng(hash32(seed, week), 17), only = week > 3 && rng.chance(0.4) ? rng.pick(ONLY) : undefined, purse = Math.max(0, open - 1 - (rng.chance(0.35) ? 1 : 0)), i = Math.min(purse, only?.top ?? 9), cls = CLASSES[i]!, level = levelFor(cls), { entry, prizes } = CLASSES[purse]!, roads = [...level.tests.filter(t => t.goal === 'time' || t.goal === 'speed').map(t => t.road), ...level.rally.roads];
  return { cls, road: rng.pick(roads), entry: small(entry * 0.35), prizes: prizes.map(p => small(p * (only ? 0.4 : 0.3))), ...(only ? { only } : {}) };
}

/** the round goes along easy roads, and never the same one twice running */
const ROUND = ['lr1', 'l3', 'lr3', 'c2', 'lr2', 'cr1', 'lr1', 'cr2'];
const roadOf = (id: string): StageSpec => { const level = OURS.get(id[0] as LevelId)!; return level.tests.find(t => t.id === id)?.road ?? level.rally.roads.find(r => r.id.endsWith('-' + id))!; };
export const roundOf = (week: number): StageSpec => roadOf(ROUND[week % ROUND.length]!);
export const CONES = 24;
/** Cones that arrive. `spilt`: how much the car has shaken; after `time` over what a calm driver needs, the first ones have melted */
export function delivered(spilt: number, bumps: number, time: number, spec: StageSpec): { arrived: number; dropped: number; melted: number } {
  const dropped = Math.min(CONES, Math.floor(spilt * 0.55) + bumps * 2), melted = Math.min(CONES - dropped, Math.max(0, Math.floor((time - calm(spec)) / 6)));
  return { arrived: CONES - dropped - melted, dropped, melted };
}
export const calm = (spec: StageSpec): number => Math.round(paceFor(CLASSES[0]!, spec) * 1.45 + 5);
/** a wage, and something for every child that got what it ordered */
export const wage = (arrived: number): number => 10 + Math.floor(arrived * 1.5);

/** how a driver leaves a road */
export interface Leaving { time: number; bumps: number; jump: number; speed: number; flicks: number }
export const valueOf = (goal: Goal, d: Leaving): number => ({ time: d.time, stop: d.time, bumps: d.bumps, jump: d.jump, speed: d.speed, flicks: d.flicks })[goal];
/** the roads of the tests are called after the lesson, with an exclamation mark, for somebody who is six. On the club's own map they have names */
const MAP: Record<string, string> = {
  l1: 'Quarry Lane', l2: 'Cattle Grid', l3: 'Birch Lane', l4: 'Chapel Bend', c1: 'Lemon Terrace', c2: 'Nine Bends', c3: 'Stone Walls', c4: 'Church Crest', n1: 'Fresh Snow', n2: 'Owl Wood', n3: 'Wet Slate', n4: 'Grey Loch',
  i1: 'Timber Mile', i2: 'Yellow House', i3: 'Elk Fence', i4: 'Weather Station', w1: 'Dry River', w2: 'Frozen Lake', w3: 'Northern Mile', w4: 'Top of the Pass',
};
const OURS = new Map(LEVELS.map(l => [l.id, { ...l, tests: l.tests.map(t => ({ ...t, road: { ...t.road, name: MAP[t.id] ?? t.word } })) }]));
/** tests and rally of a class: the same roads as in the normal career */
export const levelFor = (cls: Class): Level => OURS.get(cls.id)!;

/** The clubs lend one good driver each, usually the one who sweeps the road. */
export const SILVER = {
  glen: ['The Stuffed Trout', 'Kip Wade', 'It was bigger in the minutes of the meeting.'],
  jarvi: ['The Birch Paddle', 'Oar Lind', 'For crossing the lake. By the road, please.'],
  fjell: ['The Silver Mitten', 'Liv Drift', 'They had a pair until the thaw.'],
  col: ['The Hairpin', 'Belle Cloche', 'Made from the last bit of straight rail on the pass.'],
  terra: ['The Olive Press', 'Pip Stone', 'A drop of oil keeps the hinge quiet.'],
  noel: ['The Brass Bell', 'Nick Snow', 'It has to be back by December.'],
  sakura: ['The Cherry Bowl', 'Hana Hill', 'Half a turn of the lid lets the petals out.'],
  savanna: ['The Watering Can', 'Kit Reed', 'To lay the dust. A larger one is on order.'],
  coast: ['The Lantern', 'Gail Force', 'The light goes round once every eight seconds.'],
  lava: ['The Brass Kettle', 'Ash Green', 'The hot water comes out of the ground.'],
  outback: ['The Red Shovel', 'Sandy Banks', 'Most of the paint is still on the handle.'],
  island: ['The Ferry Cup', 'Miles Quay', 'It comes home on the last boat.'],
  nose: ['The Handkerchief', 'Al Pine', 'Clean when it was presented.'],
  climb: ['The Tall Ladder', '', 'It leans on the club house. Nobody has asked what it is for.'],
  cross: ['The Joker', '', 'The five clubs asked for a cup. The sixth sent a tyre.'],
  strip: ['The Tape Measure', '', 'A quarter of a mile of it. Nobody has got it back into its case.'],
} as const;
export type Cup = keyof typeof SILVER;
export type Region = Exclude<Cup, 'cross' | 'climb' | 'strip'>;
export const CUPS = Object.keys(SILVER) as Cup[];
export const region = (p: unknown): p is Region => typeof p === 'string' && p !== 'cross' && p !== 'climb' && p !== 'strip' && Object.hasOwn(SILVER, p);
/** Each result is an order at the line. -1 is the player. A driver who missed a meeting scores nothing. */
export interface Season { rounds: number[][]; won: number; best?: number }
export type Cabinet = Partial<Record<Cup, Season>>;
export const POINTS = [10, 7, 5, 4, 3, 2, 1, 0] as const;
/** On the drag strip two go out in the second race and four in the first: they share a place. */
const SHARED = [0, 1, 2, 2, 4, 4, 4, 4] as const;
export const nextRound = (s?: Season) => (s?.rounds.length ?? 0) % 3;
export function standings(cup: Cup, s?: Season) {
  const rounds = s?.rounds ?? [], field = [...new Set(rounds.flat())];
  return field.map(who => {
    const places = rounds.map(r => { const i = r.indexOf(who); return cup === 'strip' ? SHARED[i] ?? i : i; });
    return { who, name: who < 0 ? 'You' : !who && region(cup) ? SILVER[cup][1] : RIVALS[who]!,
      points: places.reduce((n, i) => n + (POINTS[i] ?? 0), 0), places };
  }).sort((a, b) => {
    if (a.points !== b.points) return b.points - a.points;
    for (let i = rounds.length - 1; i >= 0; i--) { const d = (a.places[i] >>> 0) - (b.places[i] >>> 0); if (d) return d; }
    return 0;
  });
}
/** The third result stays on the board until the first of the next season arrives. */
export function score(cabinet: Cabinet, cup: Cup, rows: readonly Row[]) {
  const s = cabinet[cup] ??= { rounds: [], won: 0 } as Season;
  if (!nextRound(s)) s.rounds.length = 0;
  s.rounds.push(rows.map(r => r.who));
  const place = 1 + standings(cup, s).findIndex(r => r.who < 0), round = s.rounds.length;
  if (round === 3) { s.best = Math.min(s.best ?? 8, place); if (place === 1) s.won++; }
  return { cup, round, place, points: POINTS[rows.findIndex(r => r.who < 0)]! };
}
/** Nothing here in an older save. Discard a spoilt score sheet without losing the cup. On a circuit fewer than five may have started: a car can fail to load. */
export function readCabinet(value: unknown): Cabinet {
  const out: Cabinet = {};
  if (!value || typeof value !== 'object') return out;
  for (const id of CUPS) {
    const s = (value as Cabinet)[id]; if (!s || typeof s !== 'object') continue;
    const rounds = Array.isArray(s.rounds) && s.rounds.length <= 3 && s.rounds.every(r => Array.isArray(r) && (id === 'cross' ? r.length <= 5 : r.length === 8) && r.includes(-1) && new Set(r).size === r.length && r.every(i => Number.isInteger(i) && i >= -1 && i < RIVALS.length)) ? s.rounds : [];
    const won = Number.isInteger(s.won) && s.won > 0 && s.won <= 1e5 ? s.won : 0;
    out[id] = { rounds, won, ...(won ? { best: 1 } : s.best && Number.isInteger(s.best) && s.best > 1 && s.best <= 8 ? { best: s.best } : {}) };
  }
  return out;
}
