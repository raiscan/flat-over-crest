import { Surface, type StageSpec } from '../../contracts.ts';
import { smoothstep } from '../../shared/mathx.ts';
import type { Noise2 } from '../../shared/noise.ts';
import { circuit } from '../circuit.ts';
import type { Later } from '../places.ts';
import { dressCircuit } from './circuit-dress.ts';
import { island } from './island.ts';

const { Gravel } = Surface;
/** Soggy Bottom: a bowl in the fields. A short straight into a corner that is too tight for five, a hump, and mud round the back; the longer way goes past the duck pond */
export const SOGGY = circuit({
  length: 1000, laps: 4, start: [-28, 100], half: 5.8, grid: 6.8,
  bends: [[146, 100, 32], [146, -4, 38], [22, 6, 32], [72, -84, 34], [-10, -122, 64], [-128, -100, 46], [-134, -22, 46], [-94, 20, 30], [-160, 52, 30], [-152, 100, 30]],
  loose: [[190, 470, Gravel], [670, 900, Gravel]], humps: [[584, 13, 1.05]],
  joker: { from: 78, to: 330, out: 17, ease: 62, half: 4.4 }, pond: { at: 172, long: 24, wide: 9, off: 5 },
  splits: [330, 660], names: [[0, 'The Bowl']],
});
/** metres from the middle of the bowl, longer than wide like the track */
const out = (x: number, z: number) => Math.sqrt((x * 0.86) ** 2 + (z * 1.22) ** 2);

export const soggy: Later = {
  params: { ...island.params, topSpeed: 46, maxGrade: 0.1, relief: 20, kmh: [90, 90], apart: 30, wet: 0.12, wild: 0.4, forest: 0.35, density: 0.03, skirts: 0.2, stones: 0.1, bumpy: 0.12, burns: 0, onward: 0.4, block: 160, terraces: undefined },
  species: island.species,
  roads: [{ id: 'soggy-1', name: 'Soggy Bottom', look: 'soggy_day', seed: 61, length: 1000, difficulty: 0.5 }],
  looks: ['soggy_day'], names: [['Soggy'], ['Bottom']], gap: ' ',
  // flat where one drives, a grassy bank all round from which everybody sees everything, fields and low hills behind
  land: (_: StageSpec, N: Noise2, M: Noise2) => (u, v) => { const r = out(u, v), far = smoothstep(420, 2600, r); return 24 + 1.1 * M.at(u / 74, v / 74) + 10 * smoothstep(196, 300, r) + 9 * smoothstep(240, 700, r) * N.fbm(u / 420, v / 420, 3) + 120 * far * (0.35 + N.fbm(u / 1500, v / 1500, 3)); },
  wood: (n, x, z) => smoothstep(255, 330, out(x, z)) * smoothstep(0.02, 0.30, n.fbm(x / 210, z / 210, 2)),
  circuit: SOGGY,
  drawn: { route: () => SOGGY.route, half: SOGGY.half, crests: () => SOGGY.plan.humps, splits: () => SOGGY.plan.splits, names: () => SOGGY.plan.names, track: () => false, park: () => false },
  dress: (k, when) => dressCircuit(k, when, SOGGY, [[32, 1], [584, 1]], 'inside'),
};
