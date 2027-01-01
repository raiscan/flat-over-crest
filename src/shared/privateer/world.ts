/**
 * The world of the career for grown-ups, as it stands on the workbench: its lands, and everything in them that somebody may want to go to.
 * The rules stay where they are (calendar.ts, events.ts, paper.ts); here is only where things are, and what they are called there.
 */
import { climbName, richer, type Weekend } from './calendar.ts';
import { CUPS, levelFor, region, type Class, type Region } from './events.ts';
import { MAKERS } from './makers.ts';
import { OPEN_DAY, type Day } from './strip.ts';
import { CIRCUITS, OPEN, type PlaceId, type StageSpec } from '../../contracts.ts';

/** a rally land for every place with rallies; the village is home, and the mainland is where one changes ferries */
export type LandId = 'village' | 'mainland' | Exclude<Region, 'nose'>;
export const LANDS: readonly LandId[] = ['village', 'mainland', ...OPEN.filter(region).filter(p => p !== 'nose')];
/** the land a circuit lies in */
export const CIRCUIT_IN: Partial<Record<PlaceId, LandId>> = { soggy: 'village', moose: 'jarvi', croc: 'outback', turnip: 'sakura', globe: 'noel', kettle: 'lava', dunes: 'savanna' };
export const landOf = (place: PlaceId): LandId => (place === 'nose' ? 'col' : place === 'strip' ? 'mainland' : region(place) ? place : CIRCUIT_IN[place]!);

/** Landmarks and the reach of their names. The waterline belongs to the model. */
export const SURVEY = {
  lava: [-7.24, -4.68, 1.43, 1.41], glen: [-3.53, -3.28, 1.77, 1.65], fjell: [-0.55, -4.87, 1.86, 1.38], noel: [2.59, -4.78, 1.45, 1.53], jarvi: [5.02, -3.4, 1.72, 1.69],
  coast: [-7.24, -0.77, 1.57, 1.73], mainland: [-3.61, -0.02, 1.33, 1.55], village: [0, 0, 3.06, 2.56], col: [3.17, -1.53, 1.66, 1.5], sakura: [7.07, -0.36, 1.56, 1.79],
  island: [-6.14, 2.48, 1.38, 1.82], savanna: [-2.16, 3.53, 2.02, 1.69], terra: [2.76, 3.18, 1.81, 1.64], outback: [6.39, 4.17, 2.05, 1.43],
} as const;
export type Isle = keyof typeof SURVEY;

/** Doors on the green and across the road. The drawing and the controls use the very same survey. */
export const GREEN = {
  paper: [-1.42, -0.49], club: [-0.18, -0.76], bank: [1.08, -0.65],
  garage: [-1.68, 0.63], tuner: [-0.52, 1.04], frost: [0.56, 0.48], cups: [1.64, 0.28],
} as const;
export type Point = readonly [number, number];
export type Direction = 'left' | 'right' | 'up' | 'down';
const WORKS: Partial<Record<Isle, Point[]>> = {
  village: [[-1.22, -1.41], [0.09, -1.78], [1.36, -1.42]], mainland: [[-0.39, -0.52], [0.38, 0.36], [0.36, -0.5]],
  glen: [[-0.88, 0.16]], coast: [[0.65, -0.34], [-0.62, 0.12]], col: [[-0.73, 0.22]], fjell: [[-0.98, 0.17]], jarvi: [[-0.98, 0.25]],
  terra: [[-0.83, -0.02], [0.64, -0.21]], sakura: [[-0.62, -0.56], [0.43, -0.94], [-0.42, 0.69], [0.71, -0.04]],
};
export const offset = (land: Isle, x: number, z: number): Point => [SURVEY[land][0] + x, SURVEY[land][1] + z];
export const works = (land: Isle, i: number): Point => {
  const [x, z] = WORKS[land]?.[i] ?? [(i % 3 - 1) * 0.68, -0.62 + Math.floor(i / 3) * 0.71];
  return offset(land, x, z);
};
export const trackAt = (land: Isle): Point => land === 'village' ? [0.84, 1.58] : land === 'jarvi' ? [5.74, -3.37] : land === 'sakura' ? [7.53, 0.49] : offset(land, 0.55 * SURVEY[land][2], 0.39 * SURVEY[land][3]);
export const clubAt = (land: Isle): Point => land === 'island' ? [-6.11, 3.31] : land === 'jarvi' ? [4.55, -2.32] : land === 'glen' ? [-3.88, -2.26] : land === 'outback' ? [6.24, 4.7] : offset(land, land === 'sakura' ? -0.2 : 0, SURVEY[land][3] * 0.67);

/** the middle of the old runway, on the plain behind the port. The flag stands beside it, between the hangar and the tower */
export const RUNWAY: Point = offset('mainland', -0.36, 0.84);
const AIRFIELD: Point = offset('mainland', -0.36, 0.66);

/** where a club has its door; that of the mountain is high above the hairpins */
export const doorOf = (club: Region): Point => club === 'nose' ? offset('col', 0.86, -0.5) : clubAt(club);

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
  kind: 'rally' | 'sprint' | 'cross' | 'climb' | 'strip'; name: string; cls: Class; entry: number; first: number;
  roads: readonly StageSpec[];
}
export interface Spot {
  id: string; kind: keyof typeof GREEN | 'track' | 'dealer' | 'race' | 'region' | 'circuit'; land: Isle; at: Point; flag?: Flag;
}
/** A race starts at its first road. Put the pins a little apart even when two clubs choose the same land. `day`: the drag strip is open, for a car of this class. */
export function sites(w: Weekend, practice = false, day: Day | null = null): Spot[] {
  const spots: Spot[] = [], pins: Partial<Record<Isle, number>> = {};
  function meeting(id: string, flag: Flag) {
    const land = landOf(flag.roads[0]!.place), i = pins[land] ?? 0; pins[land] = i + 1;
    const change = land === 'fjell' && !i ? 0.44 : land === 'glen' && i === 2 ? 0.49 : 0;
    const at = flag.kind === 'cross' ? trackAt(land) : flag.kind === 'strip' ? AIRFIELD : (land === 'glen' || land === 'jarvi') && !i ? offset(land, 0.76, 0.04) : offset(land, [-0.31, 0.51, -0.78, 0.85][i]! + change, [-0.15, -0.46, -0.72, 0.12][i]! + (land === 'noel' ? 0.24 : 0));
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
  if (w.climb) meeting('climb', { kind: 'climb', name: climbName(w.climb), cls: w.climb.cls, roads: [w.climb.hill], entry: w.climb.entry, first: w.climb.prizes[0]! });
  if (day) meeting('strip', { kind: 'strip', name: OPEN_DAY, cls: day.cls, roads: [day.road], entry: day.entry, first: day.prizes[0]! });
  const { road, cls, entry, prizes } = w.sprint;
  meeting('sprint', { kind: 'sprint', name: road.name + ' sprint', cls, roads: [road], entry, first: prizes[0]! });
  for (const id of Object.keys(GREEN) as (keyof typeof GREEN)[]) spots.push({ id, kind: id, land: 'village', at: GREEN[id] });
  if (practice) spots.push({ id: 'track', kind: 'track', land: 'village', at: [-1.4, 1.52] });
  for (const club of CUPS.filter(region)) spots.push({ id: club, kind: 'region', land: landOf(club), at: doorOf(club) });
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
