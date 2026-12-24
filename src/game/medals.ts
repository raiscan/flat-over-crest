import type { StageData, StageSpec } from '../contracts.ts';
import { STAGES } from '../stage/stages.ts';

/** seconds for gold, silver and bronze on the fixed stages; written by tools/medals.ts */
export const MEDALS: Record<string, readonly [number, number, number]> = {
  'glen-1': [114.01, 141.26, 420.7],
  'glen-2': [152.26, 187.77, 562.86],
  'jarvi-1': [105.08, 130.41, 440.16],
  'jarvi-2': [142.98, 176.75, 602.55],
  'fjell-1': [106.8, 132.71, 401.93],
  'fjell-2': [172.37, 214.27, 549.79],
  'col-1': [142.99, 177.35, 414.32],
  'col-2': [229.34, 279.41, 590.66],
  'terra-1': [113.77, 140.96, 419.82],
  'terra-2': [170.56, 211.29, 575.25],
};

/** known without driving; null for random stages */
export function knownMedals(spec: StageSpec): StageData['medals'] | null {
  const m = MEDALS[spec.id], s = STAGES.find(q => q.id === spec.id); if (!m || !s || s.seed !== spec.seed || s.length !== spec.length || s.difficulty !== spec.difficulty || s.look !== spec.look) return null;
  return { gold: m[0], silver: m[1], bronze: m[2] };
}
