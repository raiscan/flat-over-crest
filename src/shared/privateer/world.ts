/**
 * The world of the career for grown-ups, as it stands on the workbench: its lands, and everything in them that somebody may want to go to.
 * The rules stay where they are (calendar.ts, events.ts, paper.ts); here is only where things are, and what they are called there.
 */
import { CIRCUITS, OPEN, type PlaceId } from '../../contracts.ts';

/** a rally land for every place with rallies; the village is home, and the mainland is where one changes ferries */
export type LandId = 'village' | 'mainland' | PlaceId;
export const LANDS: readonly LandId[] = ['village', 'mainland', ...OPEN];
/** the land a circuit lies in */
export const CIRCUIT_IN: Partial<Record<PlaceId, LandId>> = { soggy: 'village', moose: 'jarvi', croc: 'outback', turnip: 'sakura', globe: 'noel', kettle: 'lava' };
export const landOf = (place: PlaceId): LandId => (CIRCUITS.includes(place) ? CIRCUIT_IN[place]! : place);

export type SpotKind = 'garage' | 'tuner' | 'dealer' | 'paper' | 'bank' | 'club' | 'frost' | 'cups' | 'rally' | 'circuit';
export interface Spot { id: string; kind: SpotKind; land: LandId; /** on the model, in metres of the table: to the east, to the south; the village is at 0, 0 */ at: readonly [number, number]; name: string; line?: string }
