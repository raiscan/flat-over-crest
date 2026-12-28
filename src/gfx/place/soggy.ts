import { grade, ground } from '../roads.ts';
import { LANE } from './coast.ts';
import type { LaterLook } from './index.ts';
import { island } from './island.ts';

const day = island.airs.island_day!;
/** A rallycross track in a bowl of fields: tar like that of the island, and in between it brown earth that has been driven on in the rain */
export const soggy: LaterLook = {
  ...island,
  ground: { ...ground([0.10, 0.14, 0.05], 0.95, island.ground.layers.map((l, i) => i === 7 ? { name: 'mud_track', size: 2.6, bump: 1.15, tint: [1.12, 0.98, 0.82] as [number, number, number], road: true as const } : l), LANE, { TARMAC: 1, SMOOTH: 1, MIXED: 1 }), walls: island.ground.walls },
  airs: { soggy_day: { ...day, wet: 0.22, fog: { ...day.fog, density: 0.00034 }, grade: grade(1.52, 1.2, 0.01) } },
  herds: [], birds: { rest: ['gull', 2, 6] }, sight: undefined, extras: undefined,
  things: { models: 'island', also: 'rallycross', reach: { ...island.things!.reach, tyres: 320, joker: 700, duck: 120 } },
};
