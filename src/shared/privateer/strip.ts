/**
 * Run what you brung: on the weekends without a hill climb the old airfield opens its gate. Eight cars, two at a time, and whoever loses goes home.
 * No licence, no scrutineer, no restrictor. The club has a stopwatch: of two cars the slower one leaves first, by as much as it is slower, so it is the driving that counts.
 * How a drag race is driven stands in src/game/strip.ts, and the book of it all in src/game/privateer.ts.
 */
import type { StageSpec } from '../../contracts.ts';
import { headStart } from '../drag.ts';
import { hash01, hash32 } from '../rng.ts';
import { STRIPS } from '../strip.ts';
import { RIVALS, small, type Class } from './events.ts';

export const OPEN_DAY = 'Run what you brung';
export const RACES = ['First race', 'Semi-final', 'Final'] as const;
/** minutes between two of them, and nobody waits for anybody */
export const BREAK = 10;
/** what it costs, and what the places bring, as a share of the rally of the class. Whoever goes out in the same race gets the same */
const ENTRY = 0.2, PURSE = 0.35, SHARE = [0, 1, 3, 3, 7, 7, 7, 7] as const;

export interface Day { cls: Class; road: StageSpec; entry: number; prizes: number[] }
export const dayIn = (cls: Class, road: StageSpec): Day => ({ cls, road, entry: small(cls.entry * ENTRY), prizes: SHARE.map(i => small(cls.prizes[i]! * PURSE)) });
/** the distance of this weekend: a quarter of a mile, half a mile and a mile in turn. null: the gate is shut */
export const openDay = (seed: number, week: number): StageSpec | null => ((week + (seed & 1)) & 1 ? STRIPS[((hash32(seed, 53) >>> 0) + (week >> 1)) % STRIPS.length]! : null);

/** All seven of the others, the strongest of this weekend first */
export const draw = (seed: number, week: number): number[] => RIVALS.map((_, who) => ({ who, luck: hash01(week, 61 + who, seed) })).sort((a, b) => a.luck - b.luck || a.who - b.who).map(r => r.who);
/** one meets the fourth of them first, then the second, and in the final the first */
const MEET = [3, 1, 0] as const;
export const facing = (seed: number, week: number, race: number): number => draw(seed, week)[MEET[race]!]!;
/** where somebody ends up after so many races won: four have gone out in the first round and two in the second */
const PLACES = [5, 3, 2, 1] as const;
export const placeAfter = (won: number): number => PLACES[won]!;
/** all eight in the end, for the cup; -1 is the player */
export function order(seed: number, week: number, won: number): number[] { const all = draw(seed, week); all.splice(placeAfter(won) - 1, 0, -1); return all; }

/** seconds from the green light: with the foot down and nothing else, and with everything right */
export type Pace = readonly [hold: number, best: number];
/** How far behind a faultless run they stay, in shares of what is lost by only keeping the foot down: less from race to race, and less in a better class. A foot is enough for the first race, and hardly ever for the final */
const GIVES = [1.25, 0.85, 0.45], MORE = [2, 1.5, 1.2], LEAST = 0.22, MOOD = 0.24;
/**
 * What the other one means to do. `mine` is what our car can do on a good day, `theirs` what theirs can do. `wait`: so many seconds after ours comes their green light, below zero before it.
 * Nobody stands there for more than twenty; what is missing then they take longer on the way. For a hundredth or two nobody sets a clock.
 */
export function against(cls: Class, race: number, mine: Pace, theirs: number, seed: number, week: number): { time: number; react: number; best: number; wait: number } {
  const luck = (n: number) => hash01(week * 3 + race, n, seed), aim = mine[1] + Math.max(LEAST, mine[0] - mine[1]) * (GIVES[race]! + cls.ease * MORE[race]! + MOOD * (luck(71) - 0.5)), gap = headStart(mine[1], theirs), wait = Math.abs(gap) < .05 ? 0 : gap;
  return { time: aim - wait, react: 0.2 + 0.12 * luck(73), best: theirs, wait };
}
