/** Short events of their own. None belongs to a rally, a season or a journey. */
import { FRAME, type Bike } from './bikes.ts';
import type { StageSpec } from '../contracts.ts';

export interface Hill extends StageSpec {
  hill: NonNullable<StageSpec['hill']>;
  /** vertical metres from the gate to the top */
  rise: number;
  /** room either side of the middle */
  width: number;
}

export const HILLS: readonly Hill[] = [
  { id: 'climb-sand', hill: 'sand', name: 'Mount Sandwich', place: 'glen', look: 'glen_mist', seed: 804, length: 112, rise: 76, width: 50, difficulty: .5 },
];

export const solo = (id: string): id is Bike => Object.hasOwn(FRAME, id);
export const hillById = (id: string) => HILLS.find(h => h.id === id);
