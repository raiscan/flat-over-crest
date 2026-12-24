import { Surface } from '../../contracts.ts';
import { sp, stick } from '../kinds.ts';
import type { Later } from '../places.ts';
import { findWater, grove, plainLand } from './plain.ts';
import { dressPlain } from './safari.ts';

/** the four trees of the plain. The generator deals them out by the names of the northern woods: what comes first there is what stands everywhere here */
const flat = sp('acacia_01', 3, 0.72, 1.12, 0.30, 8.6, 0.03), old = sp('acacia_02', 1, 0.80, 1.10, 0.42, 11.2, 0.02), young = sp('acacia_03', 1, 0.70, 1.15, 0.17, 6.3, 0.05), thorn = sp('thorn_scrub_03', 1, 0.7, 1.5, 0, 1.29, 0.06), low = sp('thorn_scrub_02', 1, 0.7, 1.4, 0, 0.98, 0.06);
const oats = [sp('oatgrass_01', 2, 0.75, 1.3, 0, 0.98, 0.06), sp('oatgrass_02', 1.2, 0.7, 1.15, 0, 1.3, 0.06)];

/** A huge golden plain in East Africa: fast, wide, long crests, acacias, big animals, dust in the light. */
export const savanna: Later = {
  params: {
    tarmac: false, snow: false, surface: Surface.Dirt, half: [4.7, 4.1], grip: 7.0, topSpeed: 52, maxGrade: 0.09, ditch: 0.1, cutSlope: 0.6, fillSlope: 0.34,
    rough: 0.5, wild: 0.5, wet: 0, puddles: 0,
    steepest: 0.3,
    droplets: 0, dropStrength: 0, forest: 0.2, density: 0.007, jumps: 4,
    like: 'terra',
    sections: D => ({ fast: 4, flow: 1.3, tech: D * 0.5, crest: 2.2 }), setPieces: ['crest', 'flow'],
    lively: 0.05, steepWant: 0, crests: 0.8, relief: 14, rolling: 0.02, kmh: [144, 124], apart: 34,
    bend: [0, 1, 0, 1], aside: 0, wide: 0, fall: 0, knolls: [0, 1], pull: 0, smooth: 0, fine: [0.7, 97], gullies: 0.04, bumpy: 0.2, bluff: 0, burns: 0,
    block: 400, edge: [60, 0.2], treeline: () => 1e6, skirts: 0, lush: 1, stones: 0.16, homes: 0,
  },
  species: {
    spruce: [flat, { ...young, weight: 0.8 }], pine: [flat, { ...old, weight: 0.9 }], broad: [{ ...old, weight: 1.4 }, flat, young], young: [{ ...young, scale: [0.4, 0.8], radius: 0.1 }, thorn], open: [], skirt: [],
    bush: [thorn, low, { ...oats[1], weight: 1.4 }], fern: oats, heath: [{ ...low, weight: 0.8 }, ...oats], stump: [], log: [], stick,
    rock: [sp('boulder_granite_01', 1, 0.35, 1.1, 1.0, 1.25, 0.12), sp('boulder_granite_02', 1.6, 0.4, 1.2, 0.7, 0.78, 0.15)],
  },
  roads: [
    { id: 'savanna-1', name: 'Tembo Plains', look: 'savanna_gold', seed: 28, length: 3200, difficulty: 0.25 },
    { id: 'savanna-2', name: 'Kiboko Ford', look: 'savanna_storm', seed: 24, length: 4200, difficulty: 0.55 },
  ],
  looks: ['savanna_gold', 'savanna_storm'],
  kinds: ['kopje_01', 'kopje_02', 'kopje_03', 'termite_01', 'termite_02', 'termite_03'],
  names: [['Tembo', 'Kiboko', 'Simba', 'Twiga', 'Punda', 'Duma', 'Kifaru', 'Mbuni'], ['Plains', 'Ford', 'Hill', 'Track', 'Rocks', 'Crossing']], gap: ' ',
  land: plainLand, wood: grove,
  // the harder half of the roads goes through a river
  water: (spec, land, track) => findWater(spec, track, spec.difficulty >= 0.4, (x, z) => land.near.bilinear(x, z)),
  dress: (kit, when) => dressPlain(kit, kit.carver.plan.pools, when),
};
