import { COMMON_HEAD, grade, ground } from '../roads.ts';
import { SEEN, layCircuit, loosened } from './circuit.ts';
import type { LaterLook } from './index.ts';
import { SAKURA_ROAD } from './sakura-ground.ts';
import { Spring } from './sakura-spring.ts';
import { sakura } from './sakura.ts';

/** A rallycross track round a village square in cherry blossom: tar and pale earth, and petals on both */
export const turnip: LaterLook = {
  ...sakura,
  ground: ground([0.17, 0.16, 0.10], 0.8, sakura.ground.layers.map((l, i) => i === 2 ? { name: 'gravel_pale', size: 1.9, bump: 1.1, tint: [1.02, 0.90, 0.72] as [number, number, number] } : l),
    loosened(COMMON_HEAD + SAKURA_ROAD, { layers: [2, 2], curb: 0.55, after: 'float fell = fallenAt(xz, 0.0); petalsOn(c, r, xz, saturate(fell * 0.35 * sq(vnoise(xz * 1.9) * 0.6 + 0.4)), dist, max(fwidth(xz.x), fwidth(xz.y)));' }), { TARMAC: 1 }),
  airs: { turnip_spring: { ...sakura.airs.sakura_morning!, sunSide: 2.4, sunGain: 3.4, fog: { ...sakura.airs.sakura_morning!.fog, density: 0.00042 }, grade: grade(1.44, 1.16, 0.012), motes: 0.3 } },
  palette: { ...sakura.palette, dust: [0.60, 0.53, 0.42], clodMist: [0.48, 0.42, 0.33], clod: [0.24, 0.19, 0.13] },
  herds: [], birds: { loop: ['crow', 1.2, 6] }, things: { models: 'island', also: 'rallycross', reach: { ...SEEN, turnip: 700, stall0: 420, stall1: 420 } }, lay: layCircuit,
  extras: r => [new Spring(r, 'sakura')],
};
