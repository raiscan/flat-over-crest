import type { PlaceId } from '../../contracts.ts';
import type { OldPlace } from '../../stage/places.ts';
import { lateLook } from '../place/index.ts';

/** what assets/animals/animals.json holds for each animal: measurements in the game's axes (nose towards -Z), written by art/animals */
export interface RigFile { height: number; legs: [number, number]; eye: [number, number, number]; /** feet: in front, behind, to the side */ base: [number, number, number]; mouth: [number, number, number]; joints: number[] }

/** how an animal behaves. Speeds in metres per second */
export interface Species {
  name: string;
  /** metres an animal keeps clear of the road's edge */ clear: number;
  /** half its length: space it needs */ body: number;
  walk: number; run: number;
  /** what it does with its head when nothing happens */ feed: 'graze' | 'browse' | 'trunk' | 'swim' | /** these two stay where the generator put them (rest.ts) */ 'doze' | 'wallow' | 'bask';
  /** order in which the legs move when it walks, and when it hurries; whoever hops does it at any speed (hop.ts) */ gait: 'walk' | 'pace'; hurry: 'gallop' | 'trot' | 'amble' | 'hop';
  /** steepest ground it stands on, rise per metre */ slope: number;
  /** how far to the side the head turns, radians */ turn: number;
  /** fuzz of the coat, 0..1 */ fuzz: number;
  /** share of its time with the head down; the rest it stands and looks about */ hungry: number;
  scale: [number, number];
}
const kind = (name: string, o: Partial<Species>): Species => ({ name, clear: 16, body: 1.3, walk: 1.05, run: 7.5, feed: 'graze', gait: 'walk', hurry: 'gallop', slope: 0.3, turn: 1.7, fuzz: 0.12, hungry: 0.72, scale: [0.94, 1.06], ...o });
export const SPECIES: Record<string, Species> = Object.fromEntries([
  kind('giraffe', { fuzz: 0.05, body: 1.6, walk: 1.5, run: 8.5, feed: 'browse', gait: 'pace', slope: 0.24, scale: [0.84, 1.07] }),
  kind('elephant', { body: 2.3, walk: 1.2, run: 6.5, feed: 'trunk', gait: 'pace', hurry: 'amble', slope: 0.2, turn: 0.75, fuzz: 0, scale: [0.9, 1.16] }),
  kind('calf', { body: 1.1, walk: 0.9, run: 5.5, feed: 'trunk', gait: 'pace', hurry: 'amble', slope: 0.22, turn: 0.8, fuzz: 0.05, scale: [0.88, 1.12] }),
  kind('zebra', { fuzz: 0.05, body: 1.2, slope: 0.32, scale: [0.95, 1.05] }),
  kind('sheep', { hungry: 0.65, clear: 11, body: 0.75, walk: 0.7, run: 6.2, slope: 0.5, turn: 1.6, fuzz: 0.16, scale: [0.9, 1.08] }),
  kind('stag', { hungry: 0.3, body: 1.2, run: 8.5, slope: 0.4, fuzz: 0.06 }),
  kind('hind', { hungry: 0.6, body: 1.1, run: 8.5, slope: 0.4, fuzz: 0.06 }),
  kind('reindeer', { clear: 11, body: 1.05, walk: 0.9, run: 7.5, hurry: 'trot', slope: 0.36, fuzz: 0.14, scale: [0.9, 1.08] }),
  kind('moose', { hungry: 0.4, body: 1.5, walk: 1.2, run: 7.5, hurry: 'trot', slope: 0.3, fuzz: 0.08, scale: [0.95, 1.06] }),
  kind('swan', { clear: 11, body: 0.9, walk: 0.35, run: 4.2, feed: 'swim', slope: 0.05, fuzz: 0.1, scale: [0.95, 1.05] }),
  kind('cow', { hungry: 0.65, body: 1.35, walk: 0.85, run: 6.2, slope: 0.36, turn: 1.45, fuzz: 0.04, scale: [0.95, 1.05] }),
  kind('lioness', { feed: 'doze', clear: 5, turn: 1.1, fuzz: 0.05, hungry: 0.6, scale: [0.96, 1.06] }),
  kind('lion', { feed: 'doze', clear: 5, turn: 1.0, fuzz: 0.09, hungry: 0.5, scale: [0.98, 1.08] }),
  kind('hippo', { feed: 'wallow', clear: 5, body: 1.7, turn: 0.7, fuzz: 0, hungry: 0.5, scale: [0.9, 1.1] }),
  kind('kangaroo', { clear: 8.5, body: 0.85, walk: 1.5, run: 12.5, hurry: 'hop', slope: 0.34, turn: 1.3, fuzz: 0.1, hungry: 0.45, scale: [0.94, 1.12] }),
  kind('roo_mum', { clear: 8.5, body: 0.75, walk: 1.4, run: 12, hurry: 'hop', slope: 0.34, turn: 1.3, fuzz: 0.12, hungry: 0.55, scale: [0.9, 1.06] }),
  kind('croc', { feed: 'bask', clear: 9, body: 2, turn: 0.3, fuzz: 0, hungry: 0.5, scale: [0.82, 1.2] }),
  kind('ibex', { hungry: 0.25, clear: 12, body: 0.85, walk: 0.8, run: 6.5, slope: 0.75, fuzz: 0.08 }),
].map(s => [s.name, s]));

/** who lives where: group = first name leads; n = how many of each; far = metres beyond the road's edge they like; share = how often this group comes up */
export interface Herd { who: [string, number, number][]; /** nearest and farthest from the road's edge */ off: [number, number]; /** metres between neighbours */ room: number; kind: 'open' | 'tree' | 'wood' | 'shore' | 'lake' | 'rock'; /** wanted number on a stage of 3.5 km */ want: number; /** the first herd of the stage is one of these and stands between these metres: what one sees from the start line */ opens?: [number, number] }
const EARLY: Record<OldPlace, Herd[]> = {
  terra: [
    { who: [['giraffe', 2, 4]], off: [16.5, 42], room: 5.5, kind: 'tree', want: 3.6 },
    { who: [['elephant', 2, 4], ['calf', 1, 1]], off: [17.5, 42], room: 6, kind: 'open', want: 3.2 },
    { who: [['zebra', 5, 9]], off: [16.2, 32], room: 2.7, kind: 'open', want: 2.6 },
  ],
  glen: [
    { who: [['sheep', 6, 12]], off: [11.5, 42], room: 2.4, kind: 'open', want: 4.6 },
    { who: [['stag', 1, 1], ['hind', 0, 3]], off: [17, 50], room: 4, kind: 'wood', want: 2.2 },
  ],
  fjell: [{ who: [['reindeer', 4, 9]], off: [11.5, 34], room: 2.8, kind: 'open', want: 6 }],
  jarvi: [
    { who: [['moose', 1, 2]], off: [17, 55], room: 6, kind: 'wood', want: 3.4 },
    { who: [['swan', 2, 5]], off: [11.5, 80], room: 2.6, kind: 'lake', want: 2.6 },
  ],
  col: [
    { who: [['cow', 4, 7]], off: [16, 48], room: 3.4, kind: 'open', want: 4 },
    { who: [['ibex', 1, 3]], off: [12.5, 45], room: 3, kind: 'rock', want: 2.2 },
  ],
};
export const herdsOf = (place: PlaceId): Herd[] => lateLook(place)?.herds ?? EARLY[place as OldPlace];
