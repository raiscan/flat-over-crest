/** What a stage asks of the car: the thumbs-up in the garage. Checked against the clock by test/sim/setup.test.ts. */
import type { CarId, Fit, StageSpec, TyreId } from '../contracts.ts';
import { everywhere, factsOf } from './places.ts';

export interface Want { tyres: TyreId; springs: -1 | 1; gears: -1 | 1 }

const TYRE = everywhere<TyreId>({ glen: 'gravel', jarvi: 'gravel', fjell: 'snow', col: 'road', terra: 'gravel' }, f => f.tyres);
/** long straights, or hardly a bend: short gears run out of breath there */
const fast = ({ place, difficulty }: StageSpec) => place === 'jarvi' || (place === 'terra' && difficulty <= 0.5) || (place === 'noel' && difficulty <= 0.35);

/** real cars with so little power that short gears alone get them going, one to five per cent quicker on every road but the long lap */
const WEAK: readonly CarId[] = ['pip', 'errand', 'dripper'];

/** The usual setup for this road. The search for gold tries it as well as the team's. */
export const roadFit = (spec: StageSpec, car?: CarId, real = false): Want => {
  const later = factsOf(spec.place), weak = real && !!car && WEAK.includes(car) && !later?.lap;
  return { tyres: TYRE[spec.place], springs: later?.springs ?? (spec.place === 'col' ? 1 : -1), gears: weak ? -1 : fast(spec) ? 1 : later?.gears ?? -1 };
};
/**
 * With the Daft's new gearbox short gears win even in Finland. Timed on all 31 fixed roads and two seeds per place for random roads.
 * Only Storm Bay still wants long gears on the way back along the coast. Kiboko Ford takes short gears both ways.
 */
export const suits = (spec: StageSpec, car?: CarId, real = false): Want => {
  const want = roadFit(spec, car, real);
  if (car === 'daft') {
    const { id, place } = spec;
    const long = place === 'island' || place === 'dunes' || place === 'salt' || place === 'storm' ||
      id === 'coast-1' || id === 'coast-2' || id === 'coast-2-back' || (place === 'savanna' && id !== 'savanna-2' && id !== 'savanna-2-back');
    want.gears = long ? 1 : -1;
  }
  return want;
};
/** Up the mountain one set has to last from the first cobbles to the last snow. The team fits what it recommends. */
export const oneSet = (spec: StageSpec | undefined, fit: Fit): Fit => spec?.place === 'nose' && fit.tyres === 'team' ? { ...fit, tyres: TYRE.nose } : fit;
/** the tyres that are on the car: the player's choice, or what the team fits */
export const fitted = (tyres: Fit['tyres'], spec: StageSpec): TyreId => (tyres === 'team' ? TYRE[spec.place] : tyres);
