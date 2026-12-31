/**
 * A road as it goes over the line: numbers only. Each computer finds the road and its name itself (atlas.ts).
 * On a random road the dice may have chosen the place as well. That takes one more throw, so it has to be said, or the road comes out as another one.
 */
import { RANDOM, type PlaceId } from '../contracts.ts';

export type Road = { /** where it stands in STAGES */ stage: number; back: boolean } | { seed: number; /** null: the dice chose it */ place: PlaceId | null; length: number; difficulty: number };

/** how many STAGES there are; the program around the page checks roads as well and does not have them (test/net/road.test.ts) */ export const ROADS = 23;
const whole = (x: unknown, from: number, to: number) => typeof x === 'number' && Number.isInteger(x) && x >= from && x <= to;
export function properRoad(x: unknown): x is Road {
  if (typeof x !== 'object' || x === null) return false; const r = x as Record<string, unknown>, has = Object.keys(r).sort().join();
  return has === 'back,stage' ? whole(r.stage, 0, ROADS - 1) && typeof r.back === 'boolean'
    : has === 'difficulty,length,place,seed' && whole(r.seed, 0, 2 ** 32 - 1) && (r.place === null || RANDOM.includes(r.place as PlaceId)) && whole(r.length, 2000, 12000) && typeof r.difficulty === 'number' && r.difficulty >= 0 && r.difficulty <= 1;
}
