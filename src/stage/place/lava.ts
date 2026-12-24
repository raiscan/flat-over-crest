import { Surface } from '../../contracts.ts';
import { HUMMOCKS, KINDS } from '../eldvik-kinds.ts';
import { dressFirst, dressLast } from '../eldvik.ts';
import { sp } from '../kinds.ts';
import type { Later } from '../places.ts';

/** nothing of wood taller than one's knee stands up to the wind here */
const scrub = [sp('juniper', 1, 0.4, 0.8, 0, 0.97, 0.04)];

/** A young volcanic island in the far north: black sand, green moss, glowing lava beside the road, steam. */
export const lava: Later = {
  params: {
    tarmac: false, snow: false, surface: Surface.Gravel, half: [4.3, 3.4], grip: 7.0, topSpeed: 46, maxGrade: 0.12, ditch: 0.12, cutSlope: 1.7, fillSlope: 0.55,
    rough: 0.5, wild: 1.7, wet: 0.16, puddles: 0.12,
    steepest: 0.8,
    droplets: 0.12, dropStrength: 0.5, forest: 0.02, density: 0.004, jumps: 2,
    like: 'terra',
    sections: D => ({ flow: 2.8, fast: 2, tech: 0.8 + D * 1.5, crest: 1.1, hairpin: 0.15 + D * 0.5 }), setPieces: ['crest', 'hairpin'],
    lively: 0.42, steepWant: 0, crests: 0.55, relief: 38, rolling: 0.04, kmh: [104, 82], apart: 30,
    bend: [260, 1500, 90, 560], aside: 0, wide: 105, fall: 0.009, knolls: [15, 170], pull: 0.4, smooth: 2, fine: [2.4, 80], gullies: 0.9, bumpy: 0.42, bluff: 4.6, burns: 3,
    block: 120, edge: [30, 0.3], treeline: () => 1e6, skirts: 0, lush: 0.45, stones: 1.3, homes: 0, fire: true, onward: 0.46,
  },
  species: {
    spruce: scrub, pine: scrub, broad: scrub, young: scrub, open: [], skirt: [], stump: [], log: [], stick: [],
    bush: scrub, fern: [sp('bilberry', 1, 0.6, 1.1, 0, 0.43, 0.05)], heath: [sp('heather', 1.6, 0.6, 1.1, 0, 0.53, 0.05), sp('bilberry', 1, 0.6, 1.1, 0, 0.43, 0.05)],
    rock: [sp('lava_block_01', 1.2, 0.35, 1.25, 0.75, 0.85, 0.25), sp('lava_block_02', 2.4, 0.35, 1.3, 0.5, 0.5, 0.3), { ...HUMMOCKS[1], weight: 0.8, scale: [0.4, 0.9] }],
  },
  kinds: KINDS,
  roads: [
    { id: 'lava-1', name: 'Eldvik', look: 'lava_dusk', seed: 43, length: 2800, difficulty: 0.3 },
    { id: 'lava-2', name: 'Svartidal', look: 'lava_ash', seed: 5, length: 3700, difficulty: 0.65 },
  ],
  looks: ['lava_dusk', 'lava_ash'],
  names: [['Eld', 'Svart', 'Hraun', 'Reyk', 'Glod', 'Aska', 'Sand', 'Mosa'], ['vik', 'dal', 'fell', 'nes', 'berg', 'hver', 'foss', 'heidi']],
  dress: (kit, when) => (when === 'first' ? dressFirst : dressLast)(kit),
};
