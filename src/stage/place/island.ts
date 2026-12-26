import { Surface, type StageSpec } from '../../contracts.ts';
import { coastOf } from '../coast.ts';
import { boulder, log, sp, spruce, stick, stump, type Species } from '../kinds.ts';
import { Isle, glade, lap, stretchAt } from '../lap.ts';
import type { Later } from '../places.ts';
import { dressIsland } from './island-dress.ts';

/** how far each of them goes to the side below the top of a wall, measured on the models (test/stage/island.test.ts does it again) */
const REACH: Record<string, number> = { elm_01: 1.6, ash_01: 0.6, ash_02: 0.55, gorse_01: 0.96, gorse_02: 1.39, bracken_green_01: 1.42, fern_green: 0.58, heather: 0.64, sea_grass_01: 0.37, spruce_01: 0.9, spruce_02: 1.0, spruce_03: 0.7, stump_01: 0.92, stump_02: 0.81, exposed_roots: 0.92, fallen_log_01: 1.91, fallen_log_02: 1.52, dead_branch_01: 0.67, dead_branch_02: 0.47, boulder_a: 0.34, boulder_b: 0.89, boulder_c: 1.73, boulder_d: 1.17, boulder_e: 0.81 };
const clear = (list: Species[]) => list.map(s => ({ ...s, reach: REACH[s.kind] }));
/** green trees of the lanes: birches and olives of other places with their leaves turned to summer (assets/plants/plants.json: the same files, another hue) */
export const [ELM, ASH, ASH2] = clear([sp('elm_01', 1.4, 0.95, 1.3, 0.30, 7.8, 0.03), sp('ash_01', 1.6, 0.8, 1.1, 0.14, 17.5, 0.03), sp('ash_02', 1, 0.8, 1.1, 0.10, 13, 0.05)]);
/** the same tree, clipped and kept small: its whole crown is as high as the wall */
export const HEDGE: Species = { ...sp('elm_01', 1, 0.30, 0.42, 0.30, 7.8, 0.04), reach: 4.03 };
const gorse = clear([sp('gorse_01', 1.6, 0.7, 1.35, 0, 0.95, 0.05), sp('gorse_02', 1, 0.7, 1.25, 0, 1.45, 0.05)]), fern = clear([sp('bracken_green_01', 2.4, 0.7, 1.25, 0, 0.86, 0.10), sp('fern_green', 1, 0.8, 1.4, 0, 0.41, 0.12)]), [heather, grass] = clear([sp('heather', 1.6, 0.8, 1.5, 0, 0.53, 0.05), sp('sea_grass_01', 1, 0.8, 1.5, 0, 0.24)]);
const isle = (spec: StageSpec) => coastOf(spec) as Isle;

/** One lap of a green island in the sea, 25 kilometres on closed roads: between stone walls, through villages and a dark glen, along the water and over a bare mountain. The road is drawn in ../lap.ts */
export const island: Later = {
  params: {
    tarmac: true, snow: false, surface: Surface.Tarmac, half: [4, 4], grip: 9.2, topSpeed: 70, maxGrade: 0.125, ditch: 0, cutSlope: 1.2, fillSlope: 0.6,
    rough: 0.06, wild: 0.55, wet: 0, puddles: 0,
    steepest: 0.7,
    droplets: 0.02, dropStrength: 0.2, forest: 0.3, density: 0.03, jumps: 0,
    like: 'glen',
    sections: () => ({ flow: 1 }), setPieces: ['flow'],
    lively: 0, steepWant: 0, crests: 0.72, relief: 300, rolling: 0.05, kmh: [160, 160], apart: 14,
    bend: [0, 1, 0, 1], aside: 0, wide: 0, fall: 0, knolls: [0, 1], pull: 0, smooth: 0, fine: [0.9, 97], gullies: 0.5, bumpy: 0.3, bluff: 0, burns: 3,
    block: 200, edge: [60, 0.3], treeline: () => 1e6, skirts: 0.35, lush: 0.8, stones: 0.25, homes: 0, onward: 0.196,
    // level ground beside the road: for the foot of a wall, and in the towns for a row of houses
    terraces: () => lap().stretches.flatMap(p => [-1, 1].map((side): [number, number, number, number] => [side, p.s0, p.s1, p.sides === 'town' || p.sides === 'village' ? 11 : p.sides === 'bare' ? 1 : 2.4])),
  },
  species: {
    spruce: [ELM, ASH, { ...clear(spruce)[0], weight: 0.35 }], pine: [ASH, ASH2, ELM], broad: [ASH, ASH2, ELM], young: [HEDGE], open: [], skirt: [HEDGE, { ...sp('ash_02', 1, 0.25, 0.5, 0.1, 13, 0.08), reach: 3.84 }],
    bush: gorse, fern, heath: [gorse[0], heather, grass], stump: clear(stump), log: clear(log), stick: clear(stick), rock: clear(boulder),
  },
  roads: [{ id: 'island-1', name: 'Tarrick Island', look: 'island_day', seed: 25, length: 25000 /* LAP; said here because the files need each other */, difficulty: 0.5 }],
  looks: ['island_day', 'island_gold'],
  names: [['Tarrick'], ['Island']], gap: ' ',
  land: spec => (u, v) => isle(spec).hills(u, v),
  wood: glade,
  drawn: { route: () => lap().route, half: s => stretchAt(s).half, bridge: () => lap().bridge, crests: () => lap().crests, splits: () => lap().stretches.filter(p => ['Fern Glen', 'Kirk Sands', 'Northport', 'The Tops'].includes(p.name)).map(p => Math.round(p.s1)), names: () => lap().stretches.map(p => [p.s0, p.name]), track: s => !['town', 'walls', 'avenue', 'shore'].includes(stretchAt(s).sides) || stretchAt(s).name === 'Home Fields', park: s => stretchAt(s).sides === 'bare' },
  dress: dressIsland,
};
