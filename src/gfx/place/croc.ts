import { Outback } from '../outback/index.ts';
import { COMMON_HEAD, grade, ground } from '../roads.ts';
import { SEEN, layCircuit, tarred } from './circuit.ts';
import type { LaterLook } from './index.ts';
import { outback } from './outback.ts';
import { RED_GROUND, RED_LAYERS } from './red.ts';

/** A rallycross track at the bottom of a red pit, in the heat of the day: the ground of the outback, with tar where its gums drop their leaves */
export const croc: LaterLook = {
  ...outback,
  ground: ground([0.26, 0.085, 0.036], 0.95, RED_LAYERS.map((l, i) => i === 4 ? { name: 'coast_tarmac', size: 4, bump: 1, tint: [0.62, 0.55, 0.52] as [number, number, number], road: true as const } : l),
    tarred(COMMON_HEAD + RED_GROUND, { layer: 4, over: 7, dust: [0.40, 0.175, 0.085], dusty: 0.6 }), { SINK: '0.12', SILT: 'vec3(0.045, 0.034, 0.016)', TARMAC: 1 }),
  airs: { croc_noon: { sky: 'terra_noon', sunSide: 2.2, skyGain: 1.1, sunGain: 3.9, sun: [1.16, 1, 0.80], sunSize: 0.55, fog: { density: 0.0007, falloff: 0.03, haze: 0.00012, tint: [1.12, 0.94, 0.80], extinction: [0.88, 1, 1.14], g: 0.7, sun: 0.7, banks: 0.35 }, wet: 0, rain: 0, snow: 0, wind: 0.5, exposure: 1.3, adapt: 0.4, grade: grade(1.48, 1.12, 0.01), lamps: 0, motes: 0.7 } },
  palette: { ...outback.palette, dust: [0.62, 0.37, 0.23], clodMist: [0.62, 0.40, 0.27] },
  herds: [], birds: { soar: ['eagle', 1.4, 1], rest: ['cockatoo', 4, 12] }, veils: 0.5,
  things: { models: 'outback', also: ['island', 'rallycross'], reach: { ...SEEN, windmill: 1800, roadhouse: 1600, tank: 1300, planks: 400 } }, lay: layCircuit,
  extras: r => [new Outback(r, [0.60, 0.40, 0.28], 0)],
};
