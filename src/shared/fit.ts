/** What a stage asks of the car: the thumbs-up in the garage. Checked against the clock by test/sim/setup.test.ts. */
import type { Fit, StageSpec, TyreId } from '../contracts.ts';
import { everywhere, factsOf } from './places.ts';

export interface Want { tyres: TyreId; springs: -1 | 1; gears: -1 | 1 }

const TYRE = everywhere<TyreId>({ glen: 'gravel', jarvi: 'gravel', fjell: 'snow', col: 'road', terra: 'gravel' }, f => f.tyres);
/** long straights, or hardly a bend: short gears run out of breath there */
const fast = ({ place, difficulty }: StageSpec) => place === 'jarvi' || (place === 'terra' && difficulty <= 0.5) || (place === 'noel' && difficulty <= 0.35);

export const suits = (spec: StageSpec): Want => {
  const later = factsOf(spec.place);
  return { tyres: TYRE[spec.place], springs: later?.springs ?? (spec.place === 'col' ? 1 : -1), gears: fast(spec) ? 1 : later?.gears ?? -1 };
};
/** the tyres that are on the car: the player's choice, or what the team fits */
export const fitted = (tyres: Fit['tyres'], spec: StageSpec): TyreId => (tyres === 'team' ? TYRE[spec.place] : tyres);
