import { BACK_MEDALS, BACK_PLATINUM } from '../shared/backpace.ts';
import { DUST_MEDALS as HOME } from '../shared/backdust.ts';
import { NOSE_TIMES } from '../shared/nose-times.ts';
import { DUST_MEDALS } from '../shared/dustpace.ts';
import type { StageData, StageSpec } from '../contracts.ts';
import { PACE } from '../shared/pace.ts';
import { factsOf } from '../shared/places.ts';
import { stageById } from '../stage/stages.ts';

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
  'noel-1': [97.79, 121.65, 400.95],
  'noel-2': [156.33, 194.14, 552.22],
  'sakura-1': [131.72, 162.35, 421.03],
  'sakura-2': [184.74, 225.9, 601.31],
  'savanna-1': [108.39, 133.81, 506.96],
  'savanna-2': [144.3, 178.5, 643.41],
  'coast-1': [94.8, 117.23, 414.72],
  'coast-2': [135.78, 167.61, 563.14],
  'lava-1': [119.83, 148.27, 449.28],
  'lava-2': [166.56, 205.67, 572.57],
  'outback-1': [128.13, 158.62, 536.3],
  'outback-2': [169.44, 209.15, 645.18],
  'soggy-1': [227.14, 281.1, 616.43],
  'moose-1': [212.37, 263.05, 650.71],
  'croc-1': [235.63, 291.09, 627.86],
  'turnip-1': [239.18, 295.32, 593.57],
  'globe-1': [259.94, 321.95, 593.57],
  'kettle-1': [223.97, 276.45, 622.14],
};

/** seconds for platinum, which is there with "Real cars" only: three quarters of the way from gold to a nearly perfect drive in the best of the rally cars. No page speaks of it before somebody has been that quick. Written by tools/medals.ts */
export const PLATINUM: Record<string, number> = {
  'glen-1': 107.61,
  'glen-2': 144.12,
  'jarvi-1': 99.03,
  'jarvi-2': 134.81,
  'fjell-1': 101.02,
  'fjell-2': 163.73,
  'col-1': 135.52,
  'col-2': 215.51,
  'terra-1': 107.5,
  'terra-2': 161.48,
  'noel-1': 92.46,
  'noel-2': 148.37,
  'sakura-1': 124.42,
  'sakura-2': 173.26,
  'savanna-1': 102.03,
  'savanna-2': 135.81,
  'coast-1': 88.89,
  'coast-2': 127.41,
  'lava-1': 113.1,
  'lava-2': 157.52,
  'outback-1': 120.7,
  'outback-2': 159.99,
};

/** known without driving; null for random stages. The roads of the career have rules of their own (src/shared/career.ts): here they only say how long a run may take */
export function knownMedals(spec: StageSpec): StageData['medals'] | null {
  const p = PACE[spec.id]; if (p) return { gold: p[0], silver: p[0] * 2, bronze: 600 };
  const m = spec.back ? BACK_MEDALS[spec.id] ?? HOME[spec.id] : factsOf(spec.place)?.lap?.medals ?? MEDALS[spec.id] ?? DUST_MEDALS[spec.id] ?? (spec.place === 'nose' ? NOSE_TIMES.vesper?.[0] : undefined), s = stageById(spec.id); if (!m || !s || s.seed !== spec.seed || s.length !== spec.length || s.difficulty !== spec.difficulty || s.look !== spec.look && factsOf(spec.place)?.lap?.dusk !== spec.look) return null; // in the evening a lap is the same road
  return { gold: m[0], silver: m[1], bronze: m[2] };
}
/** null: none here, or the cars are not real ones */
export const platinumOf = (spec: StageSpec, real: boolean): number | null => (real && knownMedals(spec) && (spec.back ? BACK_PLATINUM[spec.id] : factsOf(spec.place)?.lap?.platinum ?? PLATINUM[spec.id])) || null;
