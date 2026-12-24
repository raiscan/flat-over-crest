import { Surface } from '../../contracts.ts';
import { bloom, dressCoast } from '../coastprops.ts';
import { boulder, sp, type Species } from '../kinds.ts';
import type { Later } from '../places.ts';

/** the tree of this coast: the wind has combed it, so all of them stream inland */
const thorn = (n: number, weight: number, lo: number, hi: number, radius: number, height: number): Species => ({ ...sp(`sea_thorn_0${n}`, weight, lo, hi, radius, height, 0.04), bent: true });
const thorns = [thorn(1, 1.4, 0.75, 1.2, 0.17, 3.9), thorn(2, 1, 0.75, 1.15, 0.22, 4.9), thorn(3, 0.9, 0.8, 1.3, 0.13, 2.3)], low = [thorn(3, 1, 0.7, 1.15, 0.13, 2.3)];
const gorse = [sp('gorse_01', 1.6, 0.7, 1.35, 0, 0.95, 0.05), sp('gorse_02', 1, 0.7, 1.25, 0, 1.45, 0.05)];

/** The outer edge of Europe: a bumpy old tarmac lane along high cliffs, stone walls, sheep, and the open sea. Where the land ends stands in ../coast.ts, what the road wants there in ../coastroad.ts, what people built in ../coastprops.ts */
export const coast: Later = {
  params: {
    tarmac: true, snow: false, surface: Surface.Tarmac, half: [3.35, 3.0], grip: 7.3, topSpeed: 44, maxGrade: 0.13, ditch: 0.12, cutSlope: 1.25, fillSlope: 0.7,
    rough: 0.38, wild: 0.8, wet: 0.15, puddles: 0.25,
    steepest: 0.62,
    droplets: 0.05, dropStrength: 0.25, forest: 0.05, density: 0.0042, jumps: 4,
    like: 'glen',
    sections: D => ({ flow: 3, fast: 2, tech: 0.5 + D * 1.5, crest: 2, hairpin: 0.1 + D * 0.4 }), setPieces: ['crest', 'hairpin', 'crest'],
    lively: 0.42, steepWant: 0, crests: 0.8, relief: 40, rolling: 0.045, kmh: [106, 86], apart: 28,
    bend: [0, 1, 0, 1], aside: 0, wide: 0, fall: 0, knolls: [12, 260], pull: 0.35, smooth: 3, fine: [2.0, 90], gullies: 0.9, bumpy: 0.45, bluff: 1.4, burns: 2,
    block: 190, edge: [60, 0.3], treeline: () => 1e6, skirts: 0.1, lush: 1, stones: 0.9, homes: 0,
  },
  species: {
    spruce: thorns, pine: thorns, broad: thorns, open: thorns, young: gorse, skirt: [...low, gorse[1]], bush: gorse,
    fern: [sp('bracken_green_01', 2.2, 0.7, 1.25, 0, 0.86, 0.10), sp('foxglove_01', 0.5, 0.75, 1.2, 0, 1.12, 0.05), sp('sea_grass_01', 1, 0.8, 1.5, 0, 0.24)],
    heath: [gorse[0], sp('thrift_01', 1.6, 0.8, 1.5, 0, 0.19, 0.11), sp('thrift_02', 1.4, 0.8, 1.5, 0, 0.15, 0.11), sp('sea_daisy_01', 1.2, 0.8, 1.3, 0, 0.30, 0.05), sp('marram_01', 0.4, 0.7, 1.2, 0, 0.78, 0.05)],
    stump: [], log: [], stick: [], rock: boulder,
  },
  roads: [
    { id: 'coast-1', name: 'Carrick Head', look: 'coast_sun', seed: 48, length: 2600, difficulty: 0.3 },
    { id: 'coast-2', name: 'Storm Bay', look: 'coast_gale', seed: 5, length: 3600, difficulty: 0.65 },
  ],
  looks: ['coast_sun', 'coast_gale'],
  names: [['Carrick', 'Gull', 'Storm', 'Seal', 'Puffin', 'Lantern', 'Rocky', 'Windy'], ['Head', 'Bay', 'Point', 'Cove', 'Strand', 'Cliffs']], gap: ' ',
  dress(kit, when) { if (kit.land.coast) (when === 'first' ? dressCoast : bloom)(kit, kit.land.coast); },
};
