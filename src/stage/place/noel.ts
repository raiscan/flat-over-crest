import { Surface } from '../../contracts.ts';
import { EARLY, inSnow, sp } from '../kinds.ts';
import { dressNoel } from '../noel.ts';
import type { Later } from '../places.ts';

/** the spruce of this wood: slender, its boughs pressed down by the snow, and tall enough only seldom to hide the sky */
const spruce = (w: number, lo: number, hi: number) => [inSnow(sp('snow_spruce_03', w, lo, hi, 0.15, 8.7), 0.12), inSnow(sp('snow_spruce_04', 1.2 * w, lo, hi, 0.2, 13.6), 0.12), inSnow(sp('snow_spruce_05', 0.5 * w, lo, hi, 0.15, 10.2, 0.03), 0.12)];

/** Christmas night in a deep northern forest: packed snow, fairy lights in the spruces, a village with its windows lit. */
export const noel: Later = {
  params: {
    tarmac: false, snow: true, surface: Surface.Snow, half: [4.6, 3.5], grip: 5.0, topSpeed: 42, maxGrade: 0.1, ditch: 0.1, cutSlope: 0.9, fillSlope: 0.55, shoulder: 2.4,
    rough: 0.2, wild: 0.45, wet: 0, puddles: 0,
    steepest: 0.5,
    frozen: { noel_night: 0.09 },
    droplets: 0.05, dropStrength: 0.3, forest: 0.74, density: 0.062, jumps: 2,
    like: 'fjell',
    sections: D => ({ flow: 3.4, fast: 1.8, tech: 0.4 + D * 1.6, crest: 0.8, hairpin: D * 0.4 }), setPieces: ['crest', 'lake'],
    lively: 0.4, steepWant: 0, crests: 0.5, relief: 34, rolling: 0.04, kmh: [92, 74], apart: 28,
    bend: [420, 2600, 90, 800], aside: 0, wide: 170, fall: 0.005, knolls: [12, 420], pull: 0.25, smooth: 5, fine: [1.5, 110], gullies: 0.5, bumpy: 0.3, bluff: 0, burns: 0,
    block: 260, edge: [120, 1.1], treeline: low => low + 190, skirts: 1.15, lush: 0.35, stones: 0.2, homes: 0,
  },
  species: {
    ...EARLY.fjell,
    spruce: [sp('noel_tree', 0, 1, 1, 0.45, 17.2) /* stands only in the village */, ...spruce(2.4, 0.8, 1.15), inSnow(sp('snow_spruce_01', 2.6, 0.84, 1.2, 0.16, 13.2), 1.1), inSnow(sp('snow_spruce_02', 2.6, 0.84, 1.12, 0.23, 19.4), 1.5)],
    open: spruce(1, 0.6, 1.05), skirt: [...spruce(1, 0.32, 0.66), inSnow(sp('snow_spruce_01', 0.8, 0.2, 0.62, 0.16, 13.2, 0.03), 3)],
  },
  roads: [
    { id: 'noel-1', name: "Santa's Wood", look: 'noel_eve', seed: 3, length: 2500, difficulty: 0.15 },
    { id: 'noel-2', name: 'Silent Night', look: 'noel_night', seed: 18, length: 3500, difficulty: 0.6 },
  ],
  looks: ['noel_eve', 'noel_night'],
  names: [['Holly', 'Candle', 'Robin', 'Silver', 'Jingle', 'Mistletoe', 'Starry', 'Snowy'], ['Wood', 'Hill', 'Lane', 'Hollow', 'Lake', 'Bridge']], gap: ' ',
  dress(kit, when) { if (when === 'first') dressNoel(kit); },
};
