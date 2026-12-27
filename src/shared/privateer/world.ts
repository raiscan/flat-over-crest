/**
 * The world of the career for grown-ups, as it stands on the workbench: its lands, and everything in them that somebody may want to go to.
 * The rules stay where they are (calendar.ts, events.ts, paper.ts); here is only where things are, and what they are called there.
 */
import { richer, type Weekend } from './calendar.ts';
import { CUPS, levelFor, region, type Class, type Region } from './events.ts';
import { MAKERS } from './makers.ts';
import { CIRCUITS, OPEN, type PlaceId, type StageSpec } from '../../contracts.ts';

/** a rally land for every place with rallies; the village is home, and the mainland is where one changes ferries */
export type LandId = 'village' | 'mainland' | Region;
export const LANDS: readonly LandId[] = ['village', 'mainland', ...OPEN.filter(region)];
/** the land a circuit lies in */
export const CIRCUIT_IN: Partial<Record<PlaceId, LandId>> = { soggy: 'village', moose: 'jarvi', croc: 'outback', turnip: 'sakura', globe: 'noel', kettle: 'lava' };
export const landOf = (place: PlaceId): LandId => (region(place) ? place : CIRCUIT_IN[place]!);

/** Centre and two radii, in the model railway club's rather elastic scale. */
export const ISLES = {
  lava: [-6.85, -4.42, 1.48, 1.27], glen: [-3.55, -3.94, 1.79, 1.72], fjell: [-0.22, -4.7, 1.96, 1.4], noel: [3, -4.3, 1.37, 1.4], jarvi: [6.41, -3.92, 2.13, 1.84],
  coast: [-6.9, -1.21, 1.57, 1.72], mainland: [-4.38, 0.32, 1.3, 1.58], village: [0, 0, 3.06, 2.58], col: [4.08, -0.63, 1.58, 1.53], sakura: [6.85, 0.73, 1.68, 2.02],
  island: [-6.41, 2.65, 1.52, 1.85], savanna: [-3.57, 3.7, 1.88, 1.44], terra: [0.43, 4.01, 2.17, 1.28], outback: [4.52, 3.67, 1.89, 1.47],
} as const;
export type Isle = keyof typeof ISLES;

/** Doors on the green and across the road. The drawing and the controls use the very same survey. */
export const GREEN = {
  paper: [-1.42, -0.49], club: [-0.18, -0.76], bank: [1.08, -0.65],
  garage: [-1.68, 0.63], tuner: [-0.52, 1.04], frost: [0.56, 0.48], cups: [1.64, 0.28],
} as const;
export type Point = readonly [number, number];
export type Direction = 'left' | 'right' | 'up' | 'down';
const WORKS: Partial<Record<Isle, Point[]>> = {
  village: [[-1.22, -1.41], [0.09, -1.78], [1.36, -1.42]], mainland: [[-0.39, -0.52], [0.38, 0.36]],
  glen: [[-0.88, 0.16]], coast: [[0.65, -0.34]], col: [[-0.73, 0.22]], fjell: [[-0.98, 0.17]], jarvi: [[-1.12, -0.33]],
  terra: [[-0.95, -0.15], [0.91, -0.14]], sakura: [[-0.71, -0.76], [0.42, -0.94], [-0.77, 0.34], [0.64, 0.03]],
};
export const offset = (land: Isle, x: number, z: number): Point => [ISLES[land][0] + x, ISLES[land][1] + z];
export const works = (land: Isle, i: number): Point => {
  const [x, z] = WORKS[land]?.[i] ?? [(i % 3 - 1) * 0.68, -0.62 + Math.floor(i / 3) * 0.71];
  return offset(land, x, z);
};
export const trackAt = (land: Isle): Point => land === 'village' ? [0.84, 1.58] : offset(land, 0.55 * ISLES[land][2], 0.39 * ISLES[land][3]);
export const clubAt = (land: Isle): Point => offset(land, land === 'sakura' ? -0.2 : 0, ISLES[land][3] * 0.67);

/** Nearest in a cone about the chosen direction. A small step across a street beats a large step straight on. */
export function neighbour<T extends { at: Point }>(all: readonly T[], from: T, key: Direction): T {
  let next = from, least = Infinity;
  for (const spot of all) {
    const x = spot.at[0] - from.at[0], z = (spot.at[1] - from.at[1]) * 0.87;
    const along = key === 'up' ? -z : key === 'down' ? z : key === 'left' ? -x : x, across = Math.abs(key === 'up' || key === 'down' ? x : z);
    if (along <= 0 || along < 0.78 * across) continue;
    const score = along * along + 2.4 * across * across;
    if (score < least) { next = spot; least = score; }
  }
  return next;
}

export interface Flag {
  kind: 'rally' | 'sprint' | 'cross'; name: string; cls: Class; entry: number; first: number;
  roads: readonly StageSpec[];
}
export interface Spot {
  id: string; kind: keyof typeof GREEN | 'dealer' | 'race' | 'region' | 'circuit'; land: Isle; at: Point; flag?: Flag;
}
/** A race starts at its first road. Put the pins a little apart even when two clubs choose the same land. */
export function sites(w: Weekend): Spot[] {
  const spots: Spot[] = [], pins: Partial<Record<Isle, number>> = {};
  function meeting(id: string, flag: Flag) {
    const land = landOf(flag.roads[0]!.place), i = pins[land] ?? 0; pins[land] = i + 1;
    const at = flag.kind === 'cross' ? trackAt(land) : (land === 'glen' || land === 'jarvi') && !i ? offset(land, 0.76, 0.04) : offset(land, [-0.31, 0.51, -0.78, 0.85][i]!, [-0.15, -0.52, -0.84, 0.12][i]!);
    spots.push({ id, kind: 'race', land, at, flag });
  }
  const first = (cls: Class, n: number) => w.clash && cls === w.cross?.cls ? richer([n])[0]! : n;
  for (const cls of w.rallies.slice().reverse()) {
    const { id, roads, name } = levelFor(cls).rally;
    meeting(id, { kind: 'rally', name, cls, roads, entry: cls.entry, first: first(cls, cls.prizes[0]!) });
  }
  if (w.cross) {
    const { cls, entry, road, prizes } = w.cross;
    meeting('cross', { kind: 'cross', name: road.name + ' rallycross', cls, roads: [road], entry, first: first(cls, prizes[0]!) });
  }
  const { road, cls, entry, prizes } = w.sprint;
  meeting('sprint', { kind: 'sprint', name: road.name + ' sprint', cls, roads: [road], entry, first: prizes[0]! });
  for (const id of Object.keys(GREEN) as (keyof typeof GREEN)[]) spots.push({ id, kind: id, land: 'village', at: GREEN[id] });
  for (const land of CUPS.filter(region)) spots.push({ id: land, kind: 'region', land, at: clubAt(land) });
  for (const id of CIRCUITS) if (w.cross?.road.place !== id) {
    const land = landOf(id); spots.push({ id, kind: 'circuit', land, at: trackAt(land) });
  }
  const count: Partial<Record<Isle, number>> = {};
  for (const { name, home } of MAKERS) {
    const i = count[home] ?? 0; count[home] = i + 1;
    spots.push({ id: name, kind: 'dealer', land: home, at: works(home, i) });
  }
  return spots;
}
