import { Surface } from '../../contracts.ts';
import { boulder, log, sp, stick, stump } from '../kinds.ts';
import type { Later } from '../places.ts';
import { PLANT, dress, film, terraces } from './sakura-dress.ts';

const { spread, round, wild, weep, cedar, cedar2, bamboo, bamboo2, sasa, nanohana, azalea } = PLANT;

/** Early spring in Japanese mountains: a narrow road with hairpins, cherry trees in blossom, cedars and bamboo. */
export const sakura: Later = {
  params: {
    tarmac: true, snow: false, surface: Surface.Tarmac, half: [3.3, 3], grip: 7.6, topSpeed: 44, maxGrade: 0.105, ditch: 0, cutSlope: 2.6, fillSlope: 1.15,
    rough: 0.1, wild: 0.8, wet: 0.05, puddles: 0, steepest: 0.9, droplets: 0.1, dropStrength: 0.35, forest: 0.62, density: 0.045, jumps: 0,
    like: 'col',
    sections: D => ({ flow: 2.4, tech: 1.2 + D, fast: 0.5, stack: 1.1 + 0.5 * D }), setPieces: ['stack', 'stack'],
    lively: 0.85, steepWant: 0.26, crests: 0.5, relief: 140, rolling: 0.06, kmh: [80, 62], apart: 14,
    // the walls beside the road are the place's own; bare cliffs like those of the pass begin at a bluff of 2.2
    bend: [160, 1900, 0, 1], aside: -900, wide: 90, fall: 0.014, knolls: [15, 230], pull: 0.45, smooth: 2, fine: [4.2, 130], gullies: 1.6, bumpy: 0.9, bluff: 2.1, burns: 2.4, banks: true,
    block: 135, edge: [60, 0.3], treeline: (_, mean) => mean + 420, skirts: 0.7, lush: 0.95, stones: 0.7, homes: 0, terraces,
  },
  species: {
    spruce: [cedar, cedar2, { ...wild, weight: 0.42 }], pine: [bamboo, bamboo2], broad: [{ ...wild, weight: 2 }, { ...round, weight: 1 }], young: [azalea], open: [spread, round, wild, { ...weep, weight: 0 } /* only where somebody planted one: it would hang over the road */],
    skirt: [sp('sasa', 2, 1.3, 2.2, 0, 0.62, 0.05), sp('azalea', 1.6, 1.3, 2.4, 0, 0.72, 0.03), sp('bamboo_02', 0.8, 0.22, 0.42, 0, 10.5, 0.08)],
    bush: [sasa, azalea], fern: [sp('fern_green', 1.6, 0.8, 1.4, 0, 0.41, 0.12), { ...sasa, weight: 1.2 }], heath: [{ ...PLANT.tea, weight: 0 }, /* only where somebody planted it, but its model has to be known */ { ...sasa, weight: 1.4 }, { ...nanohana, weight: 0.5 }, sp('fern_green', 1, 0.8, 1.3, 0, 0.41, 0.12)],
    stump, log, stick, rock: boulder,
  },
  roads: [
    { id: 'sakura-1', name: 'Hanamori', look: 'sakura_morning', seed: 16, length: 2600, difficulty: 0.35 },
    { id: 'sakura-2', name: 'Kitsune Pass', look: 'sakura_lantern', seed: 23, length: 3800, difficulty: 0.65 },
  ],
  looks: ['sakura_morning', 'sakura_lantern'],
  names: [['Hana', 'Kitsune', 'Take', 'Tsuki', 'Kaze', 'Matsu', 'Tori', 'Yuki'], ['mori', 'yama', 'zaka', 'tani', 'kawa', 'mine']],
  dress, film,
};
