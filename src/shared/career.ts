/**
 * The career: five licences. Each has four short tests with one lesson and, once those are passed, a rally of a few short roads against seven
 * others. Nothing but data and rules here; who has done what is kept by src/game/career.ts, the pages are in src/ui/career.ts.
 */
import type { CarId, LookId, PlaceId, StageSpec } from '../contracts.ts';
import { PACE } from './pace.ts';
import type { Grade, Reward } from './prizes.ts';
import { hash01 } from './rng.ts';

export type LevelId = 'l' | 'c' | 'n' | 'i' | 'w';
/** what counts: the clock; standing still between the flags and the arch; as few knocks as possible; metres through the air; metres per second; how many Scandinavian flicks */
export type Goal = 'time' | 'stop' | 'bumps' | 'jump' | 'speed' | 'flicks';
/** where more is better */
export const more = (goal: Goal) => goal === 'jump' || goal === 'speed' || goal === 'flicks';

export interface Test { id: string; word: string; /** the lesson, in words a child can read */ line: string; goal: Goal; road: StageSpec }
export interface Rally { id: string; name: string; roads: StageSpec[]; /** the car that comes with the cup, whatever its colour */ prize?: CarId }
export interface Level { id: LevelId; name: string; /** how much slower than the best the medals and the others are: big for beginners */ ease: number; tests: Test[]; rally: Rally }

// ids that begin with "random-" get the general voice and a place among the ghosts that may be forgotten (src/audio/voice.ts, src/game/records.ts)
const road = (id: string, name: string, look: LookId, seed: number, length: number, difficulty: number, more?: Partial<StageSpec>): StageSpec => ({ id: 'random-career-' + id, name, place: look.slice(0, look.indexOf('_')) as PlaceId, look, seed, length, difficulty, ...more });
const test = (id: string, word: string, line: string, goal: Goal, look: LookId, seed: number, length: number, difficulty: number, more?: Partial<StageSpec>): Test => ({ id, word, line, goal, road: road(id, word, look, seed, length, difficulty, more) });

/** seeds chosen with tools/career.ts, which looks for roads that suit the lesson */
export const LEVELS: readonly Level[] = [
  { id: 'l', name: 'L-plates', ease: 1.3, tests: [
    test('l1', 'Go!', 'Drive to the end. Keep the power on!', 'time', 'terra_low', 34, 520, 0),
    test('l2', 'Stop!', 'Stop between the flags and the arch.', 'stop', 'glen_break', 32, 600, 0),
    test('l3', 'Turn!', 'Left, right, left, right. Stay on the road.', 'time', 'jarvi_evening', 13, 650, 0.15),
    test('l4', 'Slow!', 'A very tight bend is coming. Brake before it!', 'time', 'col_clear', 21, 700, 0.2),
  ], rally: { id: 'lr', name: 'Village Cup', prize: 'bull', roads: [road('lr1', 'Duck Pond', 'glen_break', 19, 1000, 0.1), road('lr2', 'Red Barn', 'jarvi_day', 24, 1100, 0.15), road('lr3', 'Dusty Hill', 'terra_low', 5, 1200, 0.2)] } },
  { id: 'c', name: 'Club', ease: 1.22, tests: [
    test('c1', 'Slide!', 'Pull the handbrake in the bends and slide round.', 'time', 'terra_noon', 24, 800, 0.7),
    test('c2', 'Zigzag!', 'Tight bends, one after the other. Brake, turn, go!', 'time', 'col_clear', 6, 700, 0.4),
    test('c3', 'No bumps!', 'Do not hit anything. Take your time.', 'bumps', 'glen_rain', 5, 800, 0.45),
    test('c4', 'Jump!', 'Fly as far as you can!', 'jump', 'jarvi_evening', 30, 700, 0.4, { leap: 1.3 }),
  ], rally: { id: 'cr', name: 'Club Rally', roads: [road('cr1', 'Goat Road', 'col_clear', 24, 1400, 0.25), road('cr2', 'Olive Farm', 'terra_noon', 3, 1500, 0.3), road('cr3', 'Foggy Wood', 'glen_mist', 5, 1500, 0.3)] } },
  { id: 'n', name: 'National', ease: 1.16, tests: [
    test('n1', 'Snow!', 'Snow is slippery. Be gentle.', 'time', 'fjell_dusk', 20, 800, 0.2),
    test('n2', 'Night!', 'It is dark. Follow your lamps.', 'time', 'fjell_night', 11, 900, 0.3),
    test('n3', 'Rain!', 'A wet road is like soap.', 'time', 'col_storm', 3, 900, 0.35),
    test('n4', 'Fog!', 'You cannot see far. Watch the signs.', 'time', 'glen_mist', 18, 900, 0.4),
  ], rally: { id: 'nr', name: 'Wild Rally', roads: [road('nr1', 'Wet Moor', 'glen_rain', 3, 1800, 0.35), road('nr2', 'Snow Gate', 'fjell_dusk', 12, 1800, 0.35), road('nr3', 'Storm Pass', 'col_storm', 2, 1800, 0.4), road('nr4', 'Big Lake', 'jarvi_day', 8, 2000, 0.4)] } },
  { id: 'i', name: 'International', ease: 1.11, tests: [
    test('i1', 'Fast!', 'How fast can you go?', 'speed', 'jarvi_day', 39, 1300, 0.1),
    test('i2', 'Fly!', 'The biggest jump of all.', 'jump', 'jarvi_evening', 58, 1000, 0.4, { leap: 2 }),
    test('i3', 'Flick!', 'Lift off! Flick out, steer hard in, then hold the handbrake!', 'flicks', 'fjell_dusk', 18, 1200, 0.55),
    test('i4', 'Storm!', 'Up the mountain in a storm.', 'time', 'col_storm', 2, 1300, 0.55),
  ], rally: { id: 'ir', name: 'Long Rally', roads: [road('ir1', 'Eagle Bends', 'col_clear', 22, 2200, 0.5), road('ir2', 'Polar Light', 'fjell_night', 14, 2200, 0.45), road('ir3', 'Dragon Rock', 'terra_noon', 21, 2400, 0.5), road('ir4', 'Long Jumps', 'jarvi_evening', 26, 2600, 0.55)] } },
  { id: 'w', name: 'World', ease: 1.07, tests: [
    test('w1', 'Dust!', 'Rocks, dust and no mercy.', 'time', 'terra_noon', 10, 1500, 0.7),
    test('w2', 'Ice!', 'Ice, and walls of snow. Do not touch them.', 'bumps', 'fjell_night', 2, 1300, 0.6),
    test('w3', 'Lights!', 'Flat out through a winter night.', 'speed', 'fjell_night', 34, 1500, 0.4),
    test('w4', 'Thunder!', 'The highest road in the worst weather.', 'time', 'col_storm', 25, 1500, 0.75),
  ], rally: { id: 'wr', name: 'World Cup', roads: [road('wr1', 'Black Hill', 'glen_rain', 12, 2400, 0.6), road('wr2', 'Sun Jumps', 'jarvi_evening', 6, 2800, 0.6), road('wr3', 'Star Forest', 'fjell_night', 13, 2600, 0.55), road('wr4', 'Lion Pass', 'col_storm', 3, 2800, 0.65), road('wr5', 'Fire Valley', 'terra_low', 24, 3200, 0.7)] } },
];
export const levelOf = (id: string): Level => LEVELS.find(l => id[0] === l.id)!;
export const testOf = (id: string): Test | undefined => levelOf(id)?.tests.find(t => t.id === id);
/** where a car is won, if that is in the career */
export const wonIn = (car: CarId): Level | undefined => LEVELS.find(l => l.rally.prize === car);
export const ROADS: readonly StageSpec[] = LEVELS.flatMap(l => [...l.tests.map(t => t.road), ...l.rally.roads]);

/** what a car is: the banger and the tractor go everywhere, for the others one needs the licence with this number (1: L-plates; 9: there is no such licence) */
export const CLASS: Record<CarId, number> = { pip: 1, bull: 1, cattlegrid: 9, lama: 2, sbuffo: 9, dado: 2, vesper: 3, tarn: 3, rattlebag: 9, fubuki: 3, treeline: 9, oni: 3, tentpeg: 9, bock: 4, luggage: 9, trophee: 4, givre: 9, bousculade: 9, dorata: 4, pietrisco: 9, baram: 5, bogey: 2, citizen: 2, highc: 9, curvy: 9, errand: 2, dripper: 2, teatime: 3, twostep: 4, midge: 9, gale: 9, peregrine: 9, biscuit: 9, shortcrust: 9, flatpack: 9, boxroom: 9, cricket: 9, turnip: 9, ladybird: 9, cabbage: 9, moonster: 9, blur: 9, passe: 9, chaperone: 9, halfstep: 9, brolly: 9, hedgefund: 9, knucklebone: 9, foldaway: 9, soprabito: 9, dressrehearsal: 9, snowbun: 9, quickmarch: 9, feedbag: 9, runnerbean: 9, royal: 9, potato: 9, fishtank: 9, puddle: 9, margherita: 9, billycan: 9, conker: 9, mousetrap: 9, lighthouse: 9, elbows: 9, carryon: 9, organetto: 9, teaspoon: 9, toaster: 9, settee: 9, longweekend: 9, fullenglish: 9, boilwash: 9, kettle: 9, sidekick: 9, piggyback: 9, daft: 9, leek: 9, grandad: 9, millepiedi: 9, tembo: 9, tabby: 9, carousel: 9, kitchensink: 9, dafter: 9, marketday: 9, greatgrandad: 9, centopiedi: 9, soupkitchen: 9, secondwind: 9,
  soletrader: 9, candles: 9, six: 9, bog: 9, collie: 9, buspass: 9, stilts: 9, pogo: 9, sixpence: 9, longstory: 9, flipflop: 9, shedload: 9, earlyriser: 9 };

/** how long the car needs in the hands of the best: our old banger has times of its own, the others are all close to the Vesper */
const SHARE: Partial<Record<CarId, number>> = { lama: 1.025, bock: 0.99, dorata: 0.983, baram: 0.985, bull: 1.033, bogey: 1.11, citizen: 1.1, errand: 1.12, dripper: 1.16 };
export const paceOf = (spec: StageSpec, car: CarId): number => { const p = PACE[spec.id]; return p ? (car === 'pip' ? p[0] : p[1] * (SHARE[car] ?? 1)) : spec.length / 20; };

/** what bronze, silver and gold ask for; whoever gets to the end has bronze */
export function targets(level: Level, t: Test, car: CarId): { gold: number; silver: number } {
  const { ease } = level, p = PACE[t.road.id], pace = paceOf(t.road, car), stand = t.goal === 'stop' ? 4 : 1;
  switch (t.goal) {
    case 'bumps': return { gold: 0, silver: 2 };
    case 'flicks': return { gold: 3, silver: 2 };
    case 'jump': case 'speed': { const best = p?.[car === 'pip' ? 2 : 3] ?? 20; return { gold: best * (2 - ease) ** 0.5, silver: best * (2 - ease) ** 1.8 }; }
    default: return { gold: pace * ease + stand, silver: pace * (1 + (ease - 1) * 2.2) + stand + 2 };
  }
}
/** `value`: seconds, knocks, metres, metres per second or flicks, as the goal has it */
export function gradeFor(level: Level, t: Test, car: CarId, value: number): Exclude<Grade, 0> {
  const { gold, silver } = targets(level, t, car);
  return (more(t.goal) ? value >= gold : value <= gold) ? 3 : (more(t.goal) ? value >= silver : value <= silver) ? 2 : 1;
}

// ------------------------------------------------------------------------------------------------ the others

/** Seven who are always there, quickest first. The grandmother is the one to beat. */
export const RIVALS = ['Gran Torque', 'Sid Ways', 'Lotta Speed', 'Hans Brake', 'Mudwina', 'Axel Grease', 'Dusty Road'] as const;
/** how far behind the best each of them is, as a share of the level's ease; whoever tries again meets them a little slower */
const BEHIND = [0.62, 1.0, 1.4, 1.85, 2.35, 2.9, 3.6], RELAX = 0.45;
export function rivalTime(level: Level, i: number, attempt: number, spec: StageSpec, car: CarId): number {
  const luck = hash01(spec.seed * 31 + i, Math.floor(attempt) * 7 + spec.length) - 0.5; // everybody has better and worse days, but the same ones for the same road and attempt
  return paceOf(spec, car) * (1 + (level.ease - 1) * (BEHIND[i]! + RELAX * attempt + 0.35 * luck)) + 1;
}

/** one road of a rally, driven */
export interface Run { time: number; car: CarId }
export interface Row { name: string; /** number among the rivals; -1: you */ who: number; time: number }
/** who is where after these roads, quickest first; everybody drives a car like yours */
export function standings(level: Level, attempt: number, runs: readonly Run[], you = true): Row[] {
  const { roads } = level.rally, rows: Row[] = RIVALS.map((name, who) => ({ name, who, time: runs.reduce((sum, run, r) => sum + rivalTime(level, who, attempt, roads[r]!, run.car), 0) }));
  if (you) rows.push({ name: 'YOU', who: -1, time: runs.reduce((sum, run) => sum + run.time, 0) });
  return rows.sort((a, b) => a.time - b.time || a.who - b.who);
}

/** place after these roads, 1 to 8 */
export const placeOf = (level: Level, attempt: number, runs: readonly Run[]): number => 1 + standings(level, attempt, runs).findIndex(q => q.who < 0);
/** How far the others let up after a rally: by one step, and if there was no cup by as many as it takes for the same drive to come two places further up. So nobody is ever stuck, however slow. */
export function letUp(level: Level, attempt: number, runs: readonly Run[]): number {
  const place = placeOf(level, attempt, runs), goal = Math.max(3, place - 2); let next = attempt + 1; if (place > 3) while (next < attempt + 200 && placeOf(level, next, runs) > goal) next += 0.5; return Math.min(999, next);
}

/** what a run was like, whatever its goal */
export interface Drive { time: number; bumps: number; jump: number; speed: number; flicks: number }
/** what it has brought, for the page after it */
export interface CareerResults {
  id: string; level: Level;
  /** a test: what counted, how much of it, the medal it gave, and what silver and gold ask for */
  test: { word: string; goal: Goal; value: number; grade: Grade; /** better than ever before */ better: boolean; silver: number; gold: number } | null;
  /** a rally: which road this was (0: the first), the table so far, one's place in it, and whether that was all */
  rally: { road: number; rows: Row[]; place: number; over: boolean } | null;
  reward: Reward;
  /** the last of the four tests has just been passed */ licence: boolean;
  /** the next level has just opened */ opened: Level | null;
  /** what comes next, whatever happened */ next: string;
}

/** coins: for a test the difference to the medal before, for a rally by place, and once more for the first cup of each colour */
export const TEST_PAY = [0, 1, 2, 3] as const, PLACE_PAY = [10, 6, 4, 2] as const;
export const cupFor = (place: number): Grade => (place === 1 ? 3 : place === 2 ? 2 : place === 3 ? 1 : 0);
