import { fireExtras } from '../lava/index.ts';
import { grade, ground } from '../roads.ts';
import { SEEN, layCircuit, tarred } from './circuit.ts';
import type { LaterLook } from './index.ts';
import { BLACK_ROAD, lava } from './lava.ts';

/** A rallycross track round a crater, just before dark: black gravel, tar, and everything lit from the middle */
export const kettle: LaterLook = {
  ...lava,
  ground: ground([0.07, 0.085, 0.035], 0.9, lava.ground.layers.map((l, i) => i === 3 ? { name: 'coast_tarmac', size: 4, bump: 1, tint: [0.52, 0.52, 0.55] as [number, number, number], road: true as const } : l), tarred(BLACK_ROAD, { layer: 3, over: 7, dust: [0.030, 0.029, 0.029], dusty: 0.55, stony: 0.75 }), { TRACK: '0.10', TARMAC: 1 }),
  airs: { kettle_dusk: { ...lava.airs.lava_dusk!, sunSide: -1.9, exposure: 1.5, fog: { ...lava.airs.lava_dusk!.fog, density: 0.0006 }, grade: grade(1.52, 1.24, 0.0), motes: 0.2 } },
  herds: [], birds: { loop: ['crow', 1.4, 5] },
  things: { models: 'lava', also: ['island', 'rallycross'], reach: { ...SEEN, crossing: 500, stripes: 300 } },
  lay(p, add, land, rng) { if (p.type === 'geyser') add('rope', p.x, p.y, p.z, p.yaw, rng.next()); else if (!/^(lava|volcano|vent|fall|turf)$/.test(p.type)) layCircuit(p, add, land, rng); }, // what flows, falls and glows is drawn by the extras
  extras: fireExtras,
};
