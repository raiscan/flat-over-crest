import { LOOSE_ROAD, grade, ground } from '../roads.ts';
import { SEEN, layCircuit, tarred } from './circuit.ts';
import type { LaterLook } from './index.ts';

/** A rallycross track among birches and lakes, with the sun low over the water: the ground of the lake land, and tar on part of it */
export const moose: LaterLook = {
  ground: ground([0.20, 0.165, 0.10], 0.6, [
    { name: 'gravel_pale', size: 2, bump: 1, tint: [1.12, 1.06, 0.98] }, { name: 'gravel_loose', size: 2.0, bump: 1, tint: [1.50, 1.30, 0.99] }, { name: 'coast_tarmac', size: 4, bump: 1, tint: [0.50, 0.51, 0.54] }, { name: 'grass_short_wet', size: 2.2, bump: 1 },
    { name: 'forest_floor_needles', size: 2.4, bump: 1 }, { name: 'forest_floor_leaves', size: 2, bump: 1 }, { name: 'rock_grey', size: 4, bump: 1 }, { name: 'grass_dry', size: 2.4, bump: 1, tint: [0.90, 0.94, 0.60] }],
    tarred(LOOSE_ROAD, { layer: 2, over: 1, dust: [0.42, 0.37, 0.29], dusty: 0.30 }), { TRACK: '0.30', TARMAC: 1 }),
  airs: { moose_sun: { sky: 'jarvi_evening', sunSide: -2.5, skyGain: 0.95, sunGain: 4, sun: [1.46, 0.99, 0.54], sunElevation: 0.24, sunSize: 0.8, fog: { density: 0.00055, falloff: 0.02, haze: 0.0002, tint: [1.08, 1, 0.86], extinction: [0.9, 1, 1.12], g: 0.78, sun: 0.9, banks: 0.25 }, wet: 0.05, rain: 0, snow: 0, wind: 0.2, exposure: 1.32, adapt: 0.4, grade: grade(1.42, 1.12, 0.04), lamps: 0, motes: 0.6 } },
  palette: { clodMist: [0.50, 0.43, 0.32], dust: [0.62, 0.54, 0.42], mist: [0.60, 0.55, 0.46], clod: [0.24, 0.19, 0.13], water: [0.62, 0.60, 0.54], tuft: [0.26, 0.28, 0.09], leaf: [0.55, 0.45, 0.10], stone: [0.36, 0.32, 0.26] },
  dirt: [0.30, 0.245, 0.17],
  herds: [{ who: [['swan', 2, 4]], off: [11.5, 80], room: 2.6, kind: 'lake', want: 1.6 }], birds: { pass: ['crane', 1.6, 9], rest: ['crow', 2, 6] },
  crowd: 'warm', homes: 'jarvi',
  things: { models: 'island', also: 'rallycross', reach: SEEN }, lay: layCircuit,
};
