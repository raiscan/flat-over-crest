/**
 * A road as it goes over the line: numbers only. Each computer builds the road itself and finds its name itself.
 * On a random road the dice may have chosen the place as well. That takes one more throw, so it has to be said, or the road comes out as another one.
 */
import { RANDOM, type PlaceId, type StageSpec } from '../contracts.ts';
import { STAGES, otherWay, randomFrom } from '../stage/stages.ts';

export type Road = { /** where it stands in STAGES */ stage: number; back: boolean } | { seed: number; /** null: the dice chose it */ place: PlaceId | null; length: number; difficulty: number };

export const specOf = (road: Road): StageSpec => 'stage' in road ? road.back ? otherWay(STAGES[road.stage]!) : STAGES[road.stage]! : randomFrom(road.seed, road.place ?? undefined, road.length, road.difficulty);
export function roadOf(spec: StageSpec): Road {
  const stage = STAGES.findIndex(s => s.id === spec.id.replace(/-back$/, '')); if (stage >= 0) return { stage, back: !!spec.back };
  const { seed, length, difficulty } = spec;
  for (const place of [spec.place, null]) { const s = randomFrom(seed, place ?? undefined, length, difficulty); if (s.id === spec.id && s.name === spec.name && s.look === spec.look) return { seed, place, length, difficulty }; }
  throw new Error(`${spec.id} is no road for two`);
}

const whole = (x: unknown, from: number, to: number) => typeof x === 'number' && Number.isInteger(x) && x >= from && x <= to;
export function properRoad(x: unknown): x is Road {
  if (typeof x !== 'object' || x === null) return false; const r = x as Record<string, unknown>, has = Object.keys(r).sort().join();
  return has === 'back,stage' ? whole(r.stage, 0, STAGES.length - 1) && typeof r.back === 'boolean'
    : has === 'difficulty,length,place,seed' && whole(r.seed, 0, 2 ** 32 - 1) && (r.place === null || RANDOM.includes(r.place as PlaceId)) && whole(r.length, 2000, 12000) && typeof r.difficulty === 'number' && r.difficulty >= 0 && r.difficulty <= 1;
}
