/** Short events of their own. None belongs to a rally, a season or a journey. */
import { smoothstep } from './mathx.ts';
import { FRAME, type Bike } from './bikes.ts';
import type { StageSpec } from '../contracts.ts';

export interface Hill extends StageSpec {
  hill: NonNullable<StageSpec['hill']>;
  /** vertical metres from the gate to the top */
  rise: number;
  /** room either side of the middle */
  width: number;
  going: string;
  hint: string;
  /** metres for bronze and silver, seconds for an extra challenge after gold */
  bronze: number; silver: number; beat: number;
}

export const HILLS: readonly Hill[] = [
  { id: 'climb-sand', hill: 'sand', name: 'Mount Sandwich', place: 'dunes', look: 'dunes_low', seed: 804, length: 146, rise: 76, width: 50, difficulty: .5, bronze: 16, silver: 46, beat: 15, going: 'Sand', hint: 'Aim before you go. The dark ridges are firm. The pale sand swallows wheels.' },
];

export const solo = (id: string): id is Bike => Object.hasOwn(FRAME, id);
export const hillById = (id: string) => HILLS.find(h => h.id === id);

/** The leftmost line gains the same height in an extra thirty-eight metres. */
export function summit(hill: Hill, x: number) {
  return hill.hill === 'sand' ? hill.length - 38 * (1 - smoothstep(3, 43, -x)) + 18 * smoothstep(4, 26, x) - 9 * smoothstep(30, 48, x) : hill.length;
}
