/** From a road to the numbers that go over the line, and back (road.ts) */
import type { StageSpec } from '../contracts.ts';
import { STAGES, otherWay, randomFrom } from '../stage/stages.ts';
import type { Road } from './road.ts';

export const specOf = (road: Road): StageSpec => 'stage' in road ? road.back ? otherWay(STAGES[road.stage]!) : STAGES[road.stage]! : randomFrom(road.seed, road.place ?? undefined, road.length, road.difficulty);
export function roadOf(spec: StageSpec): Road {
  const stage = STAGES.findIndex(s => s.id === spec.id.replace(/-back$/, '')); if (stage >= 0) return { stage, back: !!spec.back };
  const { seed, length, difficulty } = spec;
  for (const place of [spec.place, null]) { const s = randomFrom(seed, place ?? undefined, length, difficulty); if (s.id === spec.id && s.name === spec.name && s.look === spec.look) return { seed, place, length, difficulty }; }
  throw new Error(`${spec.id} is no road for two`);
}
