import { Surface, type FIRST, type LookId, type PlaceId, type StageSpec, type SurfaceId } from '../contracts.ts';
import { chateau } from './place/chateau.ts';
import { coast } from './place/coast.ts';
import { croc } from './place/croc.ts';
import { dunes } from './place/dunes.ts';
import { ferry } from './place/ferry.ts';
import { globe } from './place/globe.ts';
import { gorge } from './place/gorge.ts';
import { island } from './place/island.ts';
import { kettle } from './place/kettle.ts';
import { lava } from './place/lava.ts';
import { medina } from './place/medina.ts';
import { moose } from './place/moose.ts';
import { nose } from './place/nose.ts';
import { noel } from './place/noel.ts';
import { outback } from './place/outback.ts';
import { pass } from './place/pass.ts';
import { sakura } from './place/sakura.ts';
import { salt } from './place/salt.ts';
import { savanna } from './place/savanna.ts';
import { soggy } from './place/soggy.ts';
import { storm } from './place/storm.ts';
import { strip } from './place/strip.ts';
import { turnip } from './place/turnip.ts';
import type { Aside, Circuit, Fork } from './circuit.ts';
import type { PlaceSpecies } from './kinds.ts';
import type { Noise2 } from '../shared/noise.ts';
import type { Pool } from './place/plain.ts';
import type { Land } from './land.ts';
import type { Track } from './profile.ts';
import type { Kit } from './props.ts';
import type { Route, SectionKind } from './route.ts';

export type OldPlace = (typeof FIRST)[number];

/** Everything that makes one place different from another, in one table. */
export interface PlaceParams {
  tarmac: boolean; snow: boolean;
  surface: SurfaceId;
  /** half width of the running surface for difficulty 0 and 1 */
  half: [number, number];
  /** sideways grip used for estimating speed, m/s2 */
  grip: number;
  topSpeed: number;
  /** steepest the road may climb */
  maxGrade: number;
  /** ditch depth, metres (0 = none) */
  ditch: number;
  /** slope of cut banks and of filled sides, rise per metre */
  cutSlope: number; fillSlope: number;
  /** metres of level ground beside the road before it falls away: there a snow bank stands high enough to hold a car */
  shoulder?: number;
  /** how bumpy the running surface is, 0..1 */
  rough: number;
  /** where everybody has driven at the same speed for years the road is a washboard from end to end, 0..1; without it only where one brakes */ washboard?: number;
  /** how rough the untouched ground is, 0..1 */
  wild: number;
  /** wetness of the road when nothing special happens, 0..1, and how many puddles */
  wet: number; puddles: number;
  /** steepest natural slope close to the stage */
  steepest: number;
  droplets: number; dropStrength: number;
  /** forest: share of the land, trees per m2 near the road */
  forest: number; density: number;
  jumps: number;

  /** whose rules hold wherever the code asks "is this the snow place, the pass, the lake land?" */
  like: OldPlace;

  // ---- the road (route.ts, profile.ts, plan.ts)
  /** how often each kind of stretch comes up, for a difficulty 0..1 */
  sections(difficulty: number): Partial<Record<SectionKind, number>>;
  /** what may come at the two moments one remembers */
  setPieces: SectionKind[];
  /** how much the road looks for slopes instead of level ground, 0..1 */
  lively: number;
  /** hillside a road with hairpins wants under it, rise per metre (0 = no matter) */
  steepWant: number;
  /** share of g a natural crest may take off the wheels */
  crests: number;
  /** what a good road has here: metres between its lowest and highest point, how much it rolls, km/h when easy and when hard, metres between two parts of it */
  relief: number; rolling: number; kmh: [number, number]; apart: number;

  // ---- the land (land.ts, carve.ts, water.ts)
  /** how the valley winds: metres to the side and how long one swing is, twice; and how far it lies beside the stage */
  bend: [number, number, number, number]; aside: number;
  /** half width of the level valley floor, and how much it falls per metre */
  wide: number; fall: number;
  /** knolls and hollows: how high, how far apart */
  knolls: [number, number];
  /** how strongly the rivers pull the hills down, and how often the result is smoothed */
  pull: number; smooth: number;
  /** the small shapes near the road: how high, how far apart; how deep water has cut into them */
  fine: [number, number]; gullies: number; bumpy: number;
  /** height of the tallest cuttings beside the road, metres */
  bluff: number;
  /** streams that pass under the road on three kilometres */
  burns: number;
  /** share of the land that lies under lakes frozen over, for looks that have them */
  frozen?: Partial<Record<LookId, number>>;
  /** they run between banks of their own; without, one that follows a slope floods everything below it within eight metres */ banks?: boolean;

  // ---- what stands on it (forest.ts, scatter.ts, props.ts)
  /** size of a block of forest; how its edges swing and climb; the height above which nothing grows, from the lowest and the mean height */
  block: number; edge: [number, number]; treeline(low: number, mean: number): number;
  /** how closely small trees close the edge of the wood; undergrowth; stones */
  skirts: number; lush: number; stones: number;
  homes: number;
  /** a volcanic island: rivers of lava, a cliff with a fall, hot pools, fords instead of bridges, a volcano on the horizon (eldvik.ts, lava.ts) */ fire?: boolean;
  /** how far the land reaches to each side, in lengths of the road (0.36): with more, a road goes somewhere instead of turning back at the edge */ onward?: number;
  /** where the hillside is levelled beside the road, for a village street or a row of old trees: side, from, to, metres */
  terraces?(spec: StageSpec, length: number): [side: number, from: number, to: number, wide: number][];
}

/** a place that came later: everything the generator has to know about it is in one file of its own */
export interface Later {
  params: PlaceParams; species: PlaceSpecies; /** models of plants and stones that only `dress` puts down */ kinds?: string[];
  /** the fixed roads: seeds chosen by looking at many */
  roads: { id: string; name: string; look: LookId; seed: number; length: number; difficulty: number }[];
  looks: LookId[];
  /** the two halves of the names of random roads, and what stands between them */
  names: [string[], string[]]; gap?: string;
  /** the land itself, in metres along (u) and across (v) the way we travel; without it the land is that of `like` */
  land?(spec: StageSpec, N: Noise2, M: Noise2): (u: number, v: number) => number;
  /** it has sides so steep that the wide squares of the map would make slopes of them. 'exact': near the road the land is what `land` says at every single point, without squares, rivers and small folds: a dune has a crest as sharp as a knife */ sheer?: true | 'exact';
  /** with 'exact': so high stands the water, and where the land says less than that lies the sea. Let it say hardly less: the bed is what one sees */ sea?: number;
  /** how densely trees stand, 0..1; without it they grow as in `like` */
  wood?(n: Noise2, x: number, z: number): number;
  /** waterholes, and rivers the road runs through. Called once when the road is chosen; may lower the road to its water */
  water?(spec: StageSpec, land: Land, track: Track): Pool[];
  /**
   * What stands beside the road only here. Called twice by props.ts: 'first' before walls, people and houses look for room, 'last' when all that is there.
   * Take the room you need with kit.free and kit.take, keep trees away with kit.add's last number or kit.zones, make it solid with kit.out
   */
  dress?(kit: Kit, when: 'first' | 'last'): void;
  /** the hills here have steep edges: of all the roads the dice have found the best one without a fault is taken */ picky?: true;
  /** a road drawn by hand, that comes back to where it began: its line; half its width; where a humpback bridge throws the car up; crests on which it goes light (middle, half length, height); where the clock is read on the way; what its parts are called and where they begin */
  drawn?: { route(): Route; /** it goes from here to there, and does not come back */ leads?: true; half(s: number): number;
    /** A surveyed height, a change of surface or extra banking on a particular bend. */
    height?(s: number): number; surface?(s: number): SurfaceId;
    /** a change of going off the road as well */ verge?(x: number, y: number, z: number, usual: SurfaceId): SurfaceId;
    bank?(s: number, usual: number): number;
    bridge?(): number; /** other places where it throws the car up: metre, how hard */ jumps?(): [s: number, size: number][]; crests(): [number, number, number][]; splits(): number[]; names(): [s: number, name: string][]; /** may a side track leave the road here, and may somebody have made room to park? */ track(s: number): boolean; park(s: number): boolean; /** a town: beside the road lies the same trodden earth as on it, as far as the walls */ firm?: true; /** metres outside the town, below zero inside, and how deep water stands somewhere in it, 0..1 */ town?(x: number, n: number): number; water?(x: number, n: number): number };
  /** a rallycross circuit: a short lap that is driven several times, with its loose stretches and the longer way round one corner */ circuit?: Circuit;
  /** open country (docs/DUST-RUN.md): the drawn road leads from here to there and is only a faint track. `wide`: beside it lies a band, so many metres to the left and to the right, in which everybody may go where they like; `soft`: how soft the sand is, 0 firm .. 1 a car ploughs in it; `tufts`: how much grass grows; `jumps`: where the track itself throws the car up, and how hard. And a second track, for part of the way: a fork */
  open?: { plan: Omit<Aside['plan'], 'joker'>; /** the rough ways of its forks: which metres of the track they leave out, half their width, and where they run */ forks?(): readonly Fork[]; /** what the ground is where it is neither soft nor track: sand packed by the wind unless it says so */ firm?: SurfaceId; /** how wet it is, 0..1: over SHORE water stands */ wet?(x: number, z: number): number; wide(s: number): [left: number, right: number]; soft(x: number, z: number): number; tufts(x: number, z: number): number; jumps(): [s: number, size: number][] };
  /** Where a roadside camera should stand for the replay, best first: d metres right of the centre line, `up` above the ground, `look` = where the car comes into view. Only one every 70 m is used */
  film?(kit: Kit): { s: number; d: number; up: number; look: number }[];
}
export const LATER: Record<Exclude<PlaceId, OldPlace>, Later> = { noel, sakura, savanna, coast, lava, outback, island, soggy, moose, croc, turnip, globe, kettle, chateau, pass, ferry, gorge, dunes, salt, storm, medina, nose, strip };


export const PLACE: Record<PlaceId, PlaceParams> = {
  glen: {
    tarmac: false, snow: false, surface: Surface.Gravel, half: [3.9, 3.15], grip: 7.0, topSpeed: 42, maxGrade: 0.13, ditch: 0.5, cutSlope: 1.25, fillSlope: 0.62,
    rough: 0.7, wild: 0.8, wet: 0.42, puddles: 1,
    steepest: 0.62,
    droplets: 0.05, dropStrength: 0.25, forest: 0.62, density: 0.075, jumps: 2,
    like: 'glen',
    sections: D => ({ flow: 3, fast: 1.6 - D * 0.6, tech: 1 + D * 1.6, crest: 0.8, hairpin: 0.35 + D * 0.3 }), setPieces: ['crest', 'lake', 'hairpin'],
    lively: 0.34, steepWant: 0, crests: 0.55, relief: 48, rolling: 0.045, kmh: [102, 80], apart: 28,
    bend: [330, 1900, 110, 640], aside: 0, wide: 95, fall: 0.008, knolls: [11, 330], pull: 0.35, smooth: 3, fine: [2.3, 97], gullies: 0.95, bumpy: 0.5, bluff: 1.9, burns: 3,
    block: 235, edge: [120, 1.3], treeline: low => low + 190, skirts: 0.62, lush: 1, stones: 0.75, homes: 2,
  },
  jarvi: {
    tarmac: false, snow: false, surface: Surface.Gravel, half: [4.2, 3.5], grip: 7.4, topSpeed: 50, maxGrade: 0.12, ditch: 0.35, cutSlope: 0.9, fillSlope: 0.5,
    rough: 0.3, wild: 0.5, wet: 0.05, puddles: 0.08,
    steepest: 0.42,
    droplets: 0.0, dropStrength: 0.3, forest: 0.8, density: 0.07, jumps: 4,
    like: 'jarvi',
    sections: D => ({ flow: 1.5, fast: 3, tech: 0.2 + D * 0.7, crest: 2.4, lake: 0.8 }), setPieces: ['crest', 'lake', 'crest'],
    lively: 0.12, steepWant: 0, crests: 0.8, relief: 17, rolling: 0.035, kmh: [122, 104], apart: 28,
    bend: [0, 1, 0, 1], aside: 0, wide: 0, fall: 0, knolls: [0, 1], pull: 0, smooth: 0, fine: [1.1, 97], gullies: 0.12, bumpy: 0.28, bluff: 0, burns: 1,
    block: 210, edge: [95, 1.6], treeline: () => 1e6, skirts: 0.55, lush: 0.8, stones: 0.5, homes: 4,
  },
  fjell: {
    tarmac: false, snow: true, surface: Surface.Snow, half: [3.9, 3.2], grip: 5.0, topSpeed: 42, maxGrade: 0.1, ditch: 0.1, cutSlope: 0.9, fillSlope: 0.55,
    rough: 0.25, wild: 0.45, wet: 0, puddles: 0,
    steepest: 0.5,
    droplets: 0.05, dropStrength: 0.3, forest: 0.6, density: 0.06, jumps: 2,
    like: 'fjell',
    sections: D => ({ flow: 3, fast: 2, tech: 0.8 + D * 1.4, crest: 0.8, hairpin: 0.1 + D * 0.35 }), setPieces: ['crest', 'hairpin', 'lake'],
    lively: 0.4, steepWant: 0, crests: 0.55, relief: 45, rolling: 0.04, kmh: [92, 74], apart: 28,
    bend: [420, 2600, 90, 800], aside: 0, wide: 170, fall: 0.005, knolls: [14, 420], pull: 0.25, smooth: 5, fine: [1.7, 110], gullies: 0.6, bumpy: 0.35, bluff: 0, burns: 0,
    block: 260, edge: [120, 1.1], treeline: low => low + 190, skirts: 1.15, lush: 0.35, stones: 0.35, homes: 2,
  },
  col: {
    tarmac: true, snow: false, surface: Surface.WetTarmac, half: [3.4, 3.05], grip: 7.6, topSpeed: 46, maxGrade: 0.105, ditch: 0.25, cutSlope: 1.9, fillSlope: 1.15,
    rough: 0.12, wild: 1, wet: 0.5, puddles: 0.35,
    steepest: 0.95,
    droplets: 0.1, dropStrength: 0.35, forest: 0.45, density: 0.045, jumps: 0,
    like: 'col',
    sections: D => ({ flow: 2.2, tech: 1.2 + D, fast: 0.7, stack: 1.4 }), setPieces: ['stack', 'stack'],
    lively: 0.9, steepWant: 0.26, crests: 0.55, relief: 175, rolling: 0.065, kmh: [84, 66], apart: 14,
    bend: [160, 2100, 0, 1], aside: -1150, wide: 130, fall: 0.012, knolls: [11, 260], pull: 0.45, smooth: 2, fine: [4.2, 150], gullies: 1.5, bumpy: 0.9, bluff: 7.5, burns: 2,
    block: 170, edge: [50, 0.25], treeline: (_, mean) => mean + 260, skirts: 0.6, lush: 0.5, stones: 1.5, homes: 1,
  },
  terra: {
    tarmac: false, snow: false, surface: Surface.Dirt, half: [4.0, 3.3], grip: 6.8, topSpeed: 44, maxGrade: 0.13, ditch: 0.25, cutSlope: 1.4, fillSlope: 0.7,
    rough: 0.85, wild: 0.9, wet: 0, puddles: 0,
    steepest: 0.85,
    droplets: 0.3, dropStrength: 0.8, forest: 0.2, density: 0.02, jumps: 2,
    like: 'terra',
    sections: D => ({ flow: 2.6, fast: 1.6, tech: 1 + D * 1.4, crest: 1, hairpin: 0.3 + D * 0.4 }), setPieces: ['crest', 'hairpin'],
    lively: 0.46, steepWant: 0, crests: 0.55, relief: 42, rolling: 0.04, kmh: [102, 82], apart: 28,
    bend: [300, 1100, 120, 470], aside: 0, wide: 30, fall: 0.009, knolls: [23, 190], pull: 0.5, smooth: 1, fine: [2.6, 90], gullies: 1.5, bumpy: 0.7, bluff: 3.2, burns: 0,
    block: 120, edge: [30, 0.3], treeline: () => 1e6, skirts: 0, lush: 0.9, stones: 1.7, homes: 3,
  },
  noel: noel.params, sakura: sakura.params, savanna: savanna.params, coast: coast.params, lava: lava.params, outback: outback.params, island: island.params, soggy: soggy.params, moose: moose.params, croc: croc.params, turnip: turnip.params, globe: globe.params, kettle: kettle.params, chateau: chateau.params, pass: pass.params, ferry: ferry.params, gorge: gorge.params, dunes: dunes.params, salt: salt.params, storm: storm.params, medina: medina.params, nose: nose.params, strip: strip.params,
};
