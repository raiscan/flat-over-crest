import { Surface } from '../../contracts.ts';
import { sp, stick } from '../kinds.ts';
import type { Later } from '../places.ts';
import { GUM, YOUNG_GUM, dressBush } from './bush.ts';
import { creekWood, redLand, thirstyWater } from './dust.ts';

/**
 * The generator deals trees out by the names of the northern woods: `broad` along the creeks, `pine` and `spruce` in the open.
 * STAND-INS until art/place_outback/plants.py has been run (test/stage wants a model for every name): gum_01, gum_02 (in bush.ts), mulga_01 → olive_umbrella_01, spinifex_01 / _02 → terra_grass_02 / thorn_scrub_01
 */
const mulga = sp('olive_umbrella_01', 2, 0.5, 0.95, 0.14, 5.2, 0.07), dead = sp('dead_tree', 0.5, 0.6, 1.05, 0.21, 6.8, 0.06), scrub = sp('thorn_scrub_02', 1, 0.7, 1.3, 0, 0.98, 0.06);
const spinifex = [sp('thorn_scrub_01', 2, 0.6, 1.2, 0, 0.69, 0.04), sp('terra_grass_02', 1.4, 0.8, 1.5, 0, 0.42, 0.04)];

/** Red sand and spinifex in the middle of nowhere: dead straight, a washboard from end to end, over one dune after the other. */
export const outback: Later = {
  params: {
    tarmac: false, snow: false, surface: Surface.Dirt, half: [4.9, 3.9], grip: 6.8, topSpeed: 54, maxGrade: 0.13, ditch: 0.12, cutSlope: 1.5, fillSlope: 0.4,
    rough: 0.6, washboard: 0.75, wild: 0.6, wet: 0, puddles: 0,
    steepest: 0.8,
    droplets: 0, dropStrength: 0, forest: 0.2, density: 0.0105, jumps: 5,
    like: 'terra',
    sections: D => ({ fast: 3.4 - D * 1.2, flow: 1.6 + D, crest: 2.6, tech: D * 1.7, hairpin: D > 0.5 ? 0.35 : 0 }), setPieces: ['crest', 'flow'],
    lively: 0.10, steepWant: 0, crests: 0.85, relief: 22, rolling: 0.03, kmh: [140, 108], apart: 34,
    bend: [0, 1, 0, 1], aside: 0, wide: 0, fall: 0, knolls: [0, 1], pull: 0, smooth: 0, fine: [0.8, 97], gullies: 0.12, bumpy: 0.3, bluff: 2.6, burns: 0,
    block: 400, edge: [60, 0.2], treeline: () => 1e6, skirts: 0, lush: 1, stones: 0.45, homes: 0,
  },
  species: {
    spruce: [mulga, scrub], pine: [mulga, dead], broad: [GUM, YOUNG_GUM], young: [scrub], open: [], skirt: [],
    bush: [...spinifex, scrub], fern: spinifex, heath: spinifex, stump: [], log: [], stick,
    rock: [sp('boulder_ochre_01', 1.2, 0.4, 1.2, 0.55, 0.53, 0.25), sp('boulder_ochre_03', 2, 0.5, 1.5, 0.28, 0.3, 0.3), sp('boulder_ochre_04', 0.5, 0.4, 1.1, 1.1, 1.5, 0.12)],
  },
  // seeds not chosen yet: to be picked by looking at forty (tools/stage-map.ts)
  roads: [
    { id: 'outback-1', name: 'Thirsty Downs', look: 'outback_low', seed: 7, length: 3400, difficulty: 0.25 },
    { id: 'outback-2', name: 'Snappy Crossing', look: 'outback_dust', seed: 11, length: 4200, difficulty: 0.6 },
  ],
  looks: ['outback_low', 'outback_dust'],
  kinds: ['redrock_01', 'redrock_02', 'redrock_03', 'redcliff_01', 'redcliff_02', 'termite_01', 'termite_02', 'termite_03'],
  names: [['Thirsty', 'Snappy', 'Dusty', 'Lonely', 'Boomer', 'Wobbly', 'Two Hat', 'Lost Boot'], ['Downs', 'Crossing', 'Flat', 'Track', 'Gap', 'Tank']], gap: ' ',
  land: redLand, wood: creekWood, water: thirstyWater, dress: dressBush,
};
