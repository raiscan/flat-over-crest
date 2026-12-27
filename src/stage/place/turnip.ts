import { Surface, type StageSpec } from '../../contracts.ts';
import { smoothstep } from '../../shared/mathx.ts';
import type { Noise2 } from '../../shared/noise.ts';
import { circuit } from '../circuit.ts';
import type { Later } from '../places.ts';
import { dressCircuit } from './circuit-dress.ts';
import { beside } from './circuit-land.ts';
import { sakura } from './sakura.ts';
import { soggy } from './soggy.ts';
import { dressTurnip } from './turnip-dress.ts';

const { Gravel } = Surface;
/** Turnip Market: one corner after the other round a village square under cherry trees. The longer way goes down a lane with paper lanterns over it */
export const TURNIP = circuit({
  length: 960, laps: 4, start: [0, -92], half: 5.5, grid: 6.7,
  bends: [[-124, -92, 26], [-120, -28, 24], [-178, 8, 24], [-154, 74, 26], [-78, 52, 24], [-34, 106, 24], [36, 92, 24], [44, 30, 20], [84, 26, 18], [100, 74, 18], [148, 62, 22], [140, -92, 26]],
  loose: [[106, 272, Gravel], [490, 712, Gravel]], humps: [[748, 12, 1.15]],
  joker: { from: 208, to: 344, out: 19, ease: 46, half: 4.2 }, damp: 0.06, ruts: 0.4,
  splits: [320, 640], names: [[0, 'The Market']],
});
const by = beside(TURNIP);

export const turnip: Later = {
  params: { ...soggy.params, like: 'col', wet: 0.04, wild: 0.4, forest: 0.6, density: 0.045, skirts: 0.5, lush: 0.95, stones: 0.2, bluff: 0 },
  species: sakura.species,
  roads: [{ id: 'turnip-1', name: 'Turnip Market', look: 'turnip_spring', seed: 64, length: 960, difficulty: 0.6 }],
  looks: ['turnip_spring'], names: [['Turnip'], ['Market']], gap: ' ',
  // the floor of a valley, terraced fields round it, and wooded mountains on all sides
  land: (_: StageSpec, N: Noise2, M: Noise2) => (u, v) => { const e = by(u, v), far = smoothstep(170, 1500, e); return 30 + 0.5 * M.at(u / 66, v / 66) + 3 * smoothstep(34, 58, e) + 14 * smoothstep(70, 260, e) * (0.5 + 0.6 * N.fbm(u / 210, v / 210, 2)) + 330 * far * (0.42 + 0.9 * N.fbm(u / 1150, v / 1150, 3)); },
  wood: (n, x, z) => { const e = by(x, z), g = n.fbm(x / 70, z / 70, 2); return e < 0 ? 0 : smoothstep(46, 80, e) * (0.25 + 0.75 * smoothstep(-0.2, 0.2, g)); },
  circuit: TURNIP,
  drawn: { route: () => TURNIP.route, half: TURNIP.half, crests: () => TURNIP.plan.humps, splits: () => TURNIP.plan.splits, names: () => TURNIP.plan.names, track: () => false, park: () => false },
  dress: (k, when) => { dressCircuit(k, when, TURNIP, [[32, 1], [750, 1]]); dressTurnip(k, when); },
};
