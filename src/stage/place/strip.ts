import type { Later } from '../places.ts';
import { island } from './island.ts';
import { soggy } from './soggy.ts';

/** Straight Face: a runway nobody has flown from for years. src/stage/strip.ts lays it out by hand, so there is no road here for the dice. */
export const strip: Later = {
  params: { ...soggy.params, wet: 0, puddles: 0 },
  species: island.species,
  roads: [], looks: ['strip_dusk'], names: [['Straight'], ['Face']], gap: ' ',
};
