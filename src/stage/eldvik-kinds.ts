import { sp, type Species } from './kinds.ts';

/** The stones and walls of the volcanic island (art/lava/models.py). In a file of their own, because the table of places and the generator both need them and need each other. */
const kind = (name: string, height: number, radius = 0): Species => ({ kind: name, weight: 1, scale: [1, 1], radius, height, lean: 0 });
/** walls of columns, their face along +z: width at scale 1 */
export const WALLS = [{ ...kind('basalt_wall_01', 8), wide: 9 }, { ...kind('basalt_wall_02', 8.6), wide: 8 }, { ...kind('basalt_wall_03', 6.4), wide: 7 }];
export const STEPS = [kind('basalt_steps_01', 1.7, 2.1), kind('basalt_steps_02', 1.1, 1.5)], BLOCKS = [kind('lava_block_01', 0.85, 0.75), kind('lava_block_02', 0.5, 0.5)], FARM = kind('lava_farm', 4.7);
/** hummocks of old lava under moss, and what lies about raw; for `dressLast` and for the table of stones */
export const HUMMOCKS = [sp('lava_moss_01', 1.2, 0.5, 1.3, 1.5, 1.15, 0.1), sp('lava_moss_02', 1.4, 0.5, 1.4, 1.2, 0.95, 0.12), sp('lava_moss_03', 0.8, 0.5, 1.15, 2.1, 1.5, 0.08)];
export const KINDS = [...WALLS, ...STEPS, ...BLOCKS, FARM, ...HUMMOCKS].map(k => k.kind);
