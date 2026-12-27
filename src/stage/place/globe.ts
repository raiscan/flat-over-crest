import { Surface, type StageSpec } from '../../contracts.ts';
import { smoothstep } from '../../shared/mathx.ts';
import type { Noise2 } from '../../shared/noise.ts';
import { circuit } from '../circuit.ts';
import type { Later } from '../places.ts';
import { dressCircuit } from './circuit-dress.ts';
import { beside } from './circuit-land.ts';
import { dressGlobe } from './globe-dress.ts';
import { noel } from './noel.ts';

const { DeepSnow, Snow } = Surface;
/** Snow Globe: once round an enormous Christmas tree, at night. What is tar elsewhere is snow pressed hard here, and the loose part is deep. The longer way goes right through a workshop: in at one door, out at the other */
export const GLOBE = circuit({
  length: 960, laps: 4, start: [6, 107], half: 5.9, grid: 6.9,
  bends: [[-125, 107, 33], [-123, 42, 33], [-175, 0, 35], [-149, -85, 39], [-70, -99, 33], [-15, -147, 37], [68, -127, 39], [94, -64, 33], [156, -31, 35], [151, 107, 35]],
  loose: [[204, 382, DeepSnow], [528, 694, DeepSnow]], humps: [[766, 12, 1.35]],
  joker: { from: 440, to: 600, out: -19, ease: 50, half: 4 }, floor: { at: 98, long: 9 }, earth: Snow, damp: 0, ruts: 0.7,
  splits: [320, 640], names: [[0, 'The Big Tree']],
});
const by = beside(GLOBE);

export const globe: Later = {
  params: { ...noel.params, frozen: undefined, maxGrade: 0.1, crests: 0.72, bumpy: 0.2, droplets: 0, dropStrength: 0, gullies: 0, fine: [0.6, 97], jumps: 0, burns: 0, onward: 0.4, block: 160, homes: 0, shoulder: 1.2 },
  species: noel.species,
  roads: [{ id: 'globe-1', name: 'Snow Globe', look: 'globe_night', seed: 65, length: 960, difficulty: 0.5 }],
  looks: ['globe_night'], names: [['Snow'], ['Globe']], gap: ' ',
  // a round clearing, a rim of snow about it like the edge of a bowl, and dark wood on white hills
  land: (_: StageSpec, N: Noise2, M: Noise2) => (u, v) => { const e = by(u, v), far = smoothstep(220, 1700, e); return 30 + 0.45 * M.at(u / 70, v / 70) + 5 * smoothstep(28, 64, e) + 12 * smoothstep(70, 330, e) * (0.45 + 0.7 * N.fbm(u / 260, v / 260, 2)) + 170 * far * (0.35 + 0.9 * N.fbm(u / 1300, v / 1300, 3)); },
  wood: (n, x, z) => { const e = by(x, z), g = n.fbm(x / 66, z / 66, 2); return e < 0 ? 0 : smoothstep(34, 56, e) * (0.4 + 0.6 * smoothstep(-0.25, 0.15, g)); },
  circuit: GLOBE,
  drawn: { route: () => GLOBE.route, half: GLOBE.half, crests: () => GLOBE.plan.humps, splits: () => GLOBE.plan.splits, names: () => GLOBE.plan.names, track: () => false, park: () => false },
  dress: (k, when) => { dressCircuit(k, when, GLOBE, [[32, -1], [768, -1]]); dressGlobe(k, when); },
};
