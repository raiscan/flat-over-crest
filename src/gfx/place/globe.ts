import { grade, ground, LOOSE_ROAD } from '../roads.ts';
import { SEEN, layCircuit, loosened } from './circuit.ts';
import type { LaterLook } from './index.ts';
import { noel } from './noel.ts';

/** A rallycross track in the snow round a tree in lights, at night: pressed snow, and deep snow with ruts in it */
export const globe: LaterLook = {
  ...noel,
  ground: ground([0.56, 0.60, 0.66], 0.75, noel.ground.layers.map((l, i) => i === 3 ? { ...l, road: true as const } : l), loosened(LOOSE_ROAD, { layers: [3, 1] }), { SNOWY: 1, FROZEN: 1, TRACK: '0.14', GROOVE: '0.055' }),
  airs: { globe_night: { ...noel.airs.noel_eve!, sunGain: 0.9, snow: 0.42, exposure: 1.42, fog: { ...noel.airs.noel_eve!.fog, density: 0.0008 }, grade: grade(1.48, 1.18, 0) } },
  herds: [], things: { models: 'island', also: 'rallycross', reach: { ...SEEN, workshop: 1500 } },
  lay(p, ...rest) { if (/^(stand|tyres|joker_.|workshop|shut|block.)$/.test(p.type)) layCircuit(p, ...rest); }, // everything else is drawn by gfx/noel
};
