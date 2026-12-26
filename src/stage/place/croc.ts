import { Surface, type StageSpec } from '../../contracts.ts';
import { smoothstep } from '../../shared/mathx.ts';
import type { Noise2 } from '../../shared/noise.ts';
import { circuit } from '../circuit.ts';
import type { Later } from '../places.ts';
import { beside } from './circuit-land.ts';
import { dressCircuit } from './circuit-dress.ts';
import { dressCroc } from './croc-dress.ts';
import { outback } from './outback.ts';
import { soggy } from './soggy.ts';

const { Dirt } = Surface;
/** Croc Pit: red earth at the bottom of an old pit, the other way round, with a hairpin in the middle of it. The longer way goes over a bridge of planks, and under the bridge somebody yawns */
export const CROC = circuit({
  length: 1020, laps: 4, start: [19, 92], half: 5.7, grid: 6.8,
  bends: [[-107, 92, 26], [-107, 21, 28], [-169, -17, 28], [-149, -100, 30], [-66, -113, 30], [-34, 0, 15], [30, -102, 30], [90, -88, 38], [153, -109, 28], [155, 92, 26]],
  loose: [[104, 356, Dirt], [684, 905, Dirt]], humps: [[820, 13, 1.1]],
  joker: { from: 200, to: 368, out: -21, ease: 52, half: 4.4 }, pond: { at: 110, long: 13, wide: 14, off: 4, bridge: true }, earth: Dirt, damp: 0, ruts: 0.6,
  splits: [340, 680], names: [[0, 'The Pit']],
});
const pit = beside(CROC);

export const croc: Later = {
  params: { ...soggy.params, like: 'terra', wet: 0, wild: 0.5, forest: 0.2, density: 0.0105, skirts: 0, lush: 1, stones: 0.5, bumpy: 0.2, steepest: 1.6 },
  species: outback.species, kinds: outback.kinds,
  roads: [{ id: 'croc-1', name: 'Croc Pit', look: 'croc_noon', seed: 63, length: 1020, difficulty: 0.55 }],
  looks: ['croc_noon'], names: [['Croc'], ['Pit']], gap: ' ',
  sheer: true,
  // a pit with a flat floor and steep red sides, in a wide red land with table hills far off
  land: (_: StageSpec, N: Noise2, M: Noise2) => (u, v) => { const e = pit(u, v), edge = e + 7 * N.at(u / 46, v / 46) + 3 * M.at(u / 19, v / 19), far = smoothstep(500, 1500, e), b = N.fbm(u / 1100 + 7, v / 1100, 2); return 40 + 0.5 * M.at(u / 63, v / 63) + (13 + 2.5 * N.at(u / 130 + 5, v / 130)) * smoothstep(38, 44, edge) + 2.4 * smoothstep(70, 300, e) * M.fbm(u / 210, v / 210, 2) + far * 70 * smoothstep(0.10, 0.17, b + 0.02 * M.at(u / 90, v / 90)); },
  wood: (n, x, z) => { const e = pit(x, z); return e < 50 ? 0 : 0.05 + 0.5 * smoothstep(0.1, 0.4, n.fbm(x / 78, z / 78 + 7, 2)); },
  circuit: CROC,
  drawn: { route: () => CROC.route, half: CROC.half, crests: () => CROC.plan.humps, splits: () => CROC.plan.splits, names: () => CROC.plan.names, track: () => false, park: () => false },
  dress: (k, when) => { dressCircuit(k, when, CROC, [[32, -1], [822, -1]]); dressCroc(k, when); },
};
