/**
 * The arcade: Rival, RWC and RXWC of the normal game, in the grown-up career. They open once somebody has driven the World Cup and a season of rallycross to the end.
 * Here one brings a machine of one's own, pays to enter and is paid for winning, and each start takes a weekend. The championships are World class; the rival drives in the class of the car that comes.
 */
import type { StageSpec } from '../../contracts.ts';
import { STAGES } from '../../stage/stages.ts';
import { foeOf, type Foe } from '../foes.ts';
import { hash32 } from '../rng.ts';
import { RWC } from '../rwc.ts';
import { reverse } from './calendar.ts';
import type { PrivateCar } from './cars.ts';
import { RIVALS, rival, small, type Class, type Row } from './events.ts';

/** the meetings of the RXWC are entered as `cross` with this id; any other id is the meeting of the week */
export const RING = 'wx';
/** first or nothing. A duel is for more in a quicker class */
export const duelMoney = (cls: Class) => ({ entry: small(cls.entry * 0.5), prizes: [small(cls.prizes[0]! * 0.4)] }), GOLD = { entry: 700, prizes: [6000] } as const;

export type Tour = 'rwc' | 'rxwc';
/** what comes with the trophy: the same machine as in the normal game */
export const TOURS: Record<Tour, { name: string; prize: PrivateCar; sum: number; roads: string }> = {
  rwc: { name: 'RWC', prize: 'gale', sum: 50000, roads: 'roads' }, rxwc: { name: 'RXWC', prize: 'six', sum: 25000, roads: 'circuits' },
};
export const tourOf = (kind: string, id: string): Tour | null => (kind === 'gold' ? 'rwc' : id === RING ? 'rxwc' : null);
/** A season: the kind of car it is driven with, from the first road won, and the roads that are done */
export interface Going { car?: PrivateCar; done: string[]; won: number }
export const course = (tour: Tour, tracks: readonly StageSpec[]): readonly StageSpec[] => (tour === 'rwc' ? RWC.order(STAGES) : tracks);

const ROADS = [...STAGES, ...STAGES.map(reverse)];
export interface Challenge { who: number; foe: Foe; road: StageSpec; /** what the two of them are reckoned to take for it */ time: number }
/** Every week somebody else, on another road. They drive as they do in the rallies of this class, and wait for nobody */
export function challengeOf(seed: number, week: number, cls: Class): Challenge {
  const who = ((hash32(seed, 43) >>> 0) + week) % RIVALS.length, road = ROADS[((hash32(seed, 47) >>> 0) + week * 7) % ROADS.length]!;
  for (let n = 0; ; n++) { const run = rival(cls, who, hash32(seed, week) + n, road); if (!run.mishap) return { who, foe: foeOf(RIVALS[who])!, road, time: run.time }; } // a ditch would not show on the road
}
/** the two of them, the first one first */
export const duelTable = (c: Challenge, mine: number, theirs = c.time): Row[] => [{ name: 'YOU', who: -1, time: mine }, { name: RIVALS[c.who]!, who: c.who, time: theirs }].sort((a, b) => a.time - b.time || a.who - b.who);
/** nobody drives against the clock but the clock */
export const CLOCK = RIVALS.length;
export const goldTable = (gold: number, mine: number): Row[] => [{ name: 'YOU', who: -1, time: mine }, { name: 'Gold', who: CLOCK, time: gold }].sort((a, b) => a.time - b.time || a.who - b.who);
