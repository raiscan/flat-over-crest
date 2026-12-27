import { Surface, type StageSpec } from '../../contracts.ts';
import { smoothstep } from '../../shared/mathx.ts';
import type { Noise2 } from '../../shared/noise.ts';
import { circuit } from '../circuit.ts';
import { EARLY } from '../kinds.ts';
import type { Later } from '../places.ts';
import { dressCircuit } from './circuit-dress.ts';
import { beside, still } from './circuit-land.ts';
import { nearPool, type PoolHit } from './plain.ts';
import { dressMoose } from './moose-dress.ts';
import { soggy } from './soggy.ts';

const { Gravel } = Surface;
/** Moose Loop: the fastest of them. Out of a quick corner over the hump, and then one long bend to the left that is taken flat out, with a lake in the middle. The longer way goes round the back of a red barn */
export const MOOSE = circuit({
  length: 1060, laps: 4, start: [2, 94], half: 5.9, grid: 6.8,
  bends: [[134, 94, 28], [126, 18, 28], [190, -36, 32], [148, -134, 32], [-55, -168, 116], [-176, -102, 111], [-132, 6, 42], [-194, 94, 28]],
  loose: [[178, 402, Gravel], [650, 908, Gravel]], humps: [[472, 14, 1.15]],
  joker: { from: 214, to: 424, out: 21, ease: 58, half: 4.4 }, damp: 0.08, ruts: 0.45,
  splits: [350, 700], names: [[0, 'The Long Left']],
});
/** a pond inside the lap, and the end of a large lake outside the long bend: there the bank and the wood leave the view open */
const by = beside(MOOSE), WATER = 23.3, POND = still(WATER, [[-80, 2, 11], [-60, -32, 32], [-4, -64, 40], [46, -62, 28], [78, -34, 12]]), LAKE = still(WATER, [[96, -290, 34], [30, -282, 50], [-60, -262, 60], [-150, -246, 62], [-240, -200, 58], [-300, -130, 48], [-318, -50, 26]]), hit: PoolHit = { e: 0, pool: null };
const shore = (x: number, z: number) => nearPool([LAKE], x, z, 120, hit).e;

export const moose: Later = {
  params: { ...soggy.params, like: 'jarvi', wet: 0.03, wild: 0.5, forest: 0.6, density: 0.045, skirts: 0.35, lush: 0.8, stones: 0.4, topSpeed: 50 },
  species: { ...EARLY.jarvi, spruce: [{ ...EARLY.jarvi.broad[0], weight: 1.6 }, ...EARLY.jarvi.spruce.map(s => ({ ...s, weight: s.weight * 0.3 }))] },
  roads: [{ id: 'moose-1', name: 'Moose Loop', look: 'moose_sun', seed: 62, length: 1060, difficulty: 0.4 }],
  looks: ['moose_sun'], names: [['Moose'], ['Loop']], gap: ' ',
  // level where one drives, a low bank round it, long waves of forest behind
  land: (_: StageSpec, N: Noise2, M: Noise2) => (u, v) => { const e = by(u, v), far = smoothstep(260, 2400, e), open = smoothstep(18, 70, shore(u, v)); return 24.6 + 0.7 * M.at(u / 81, v / 81) + open * 4 * smoothstep(20, 62, e) + (0.3 + 0.7 * open) * 7 * smoothstep(60, 420, e) * (0.4 + N.fbm(u / 380, v / 380, 3)) + 60 * far * (0.35 + N.fbm(u / 1700, v / 1700, 3)); },
  wood: (n, x, z) => { const e = by(x, z), g = n.fbm(x / 64, z / 64, 2); return e < 0 ? 0.5 * smoothstep(-34, -46, e) * smoothstep(0.22, 0.42, g) : smoothstep(30, 58, e + 14 * n.at(x / 90, z / 90)) * (0.35 + 0.65 * smoothstep(-0.25, 0.15, g)); },
  water: () => [POND, LAKE],
  circuit: MOOSE,
  drawn: { route: () => MOOSE.route, half: MOOSE.half, crests: () => MOOSE.plan.humps, splits: () => MOOSE.plan.splits, names: () => MOOSE.plan.names, track: () => false, park: () => false },
  dress: (k, when) => { dressCircuit(k, when, MOOSE, [[34, 1], [476, 1]]); dressMoose(k, when); },
};
