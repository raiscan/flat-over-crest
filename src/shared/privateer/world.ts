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

/** Centre and two radii, in the model railway club's rather elastic scale. */
export const ISLES = {
  lava: [-6.85, -4.42, 1.48, 1.27], glen: [-3.55, -3.94, 1.79, 1.72], fjell: [-0.22, -4.7, 1.96, 1.4], noel: [3, -4.3, 1.37, 1.4], jarvi: [6.41, -3.92, 2.13, 1.84],
  coast: [-6.9, -1.21, 1.57, 1.72], mainland: [-4.38, 0.32, 1.3, 1.58], village: [0, 0, 3.06, 2.58], col: [4.08, -0.63, 1.58, 1.53], sakura: [6.85, 0.73, 1.68, 2.02],
  island: [-6.41, 2.65, 1.52, 1.85], savanna: [-3.57, 3.7, 1.88, 1.44], terra: [0.43, 4.01, 2.17, 1.28], outback: [4.52, 3.67, 1.89, 1.47],
} as const;
export type Isle = keyof typeof ISLES;
