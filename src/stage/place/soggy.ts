import { Surface, type StageSpec } from '../../contracts.ts';
import { smoothstep } from '../../shared/mathx.ts';
import type { Noise2 } from '../../shared/noise.ts';
import { circuit } from '../circuit.ts';
import type { Later } from '../places.ts';
import { island } from './island.ts';

const { Gravel } = Surface;
/** Soggy Bottom: a bowl in the fields. A short straight into a corner that is too tight for five, a hump, and mud round the back; the longer way goes past the duck pond */
export const SOGGY = circuit({
  length: 1000, start: [-15, 97], half: 5.4, grid: 6.6,
  bends: [[143, 97, 24], [143, 1, 26], [12, 9, 22], [63, -73, 20], [-5, -111, 38], [-125, -95, 34], [-132, -28, 24], [-74, 14, 22], [-153, 47, 18], [-146, 97, 18]],
  loose: [[190, 480, Gravel], [670, 900, Gravel]], humps: [[560, 13, 1.15]],
  joker: { from: 84, to: 312, by: [[142, 119], [166, 104], [174, 48], [166, -6], [140, -21], [100, -14]], half: 4.2 },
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
};
