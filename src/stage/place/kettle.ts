import { Surface, type StageSpec } from '../../contracts.ts';
import { smoothstep } from '../../shared/mathx.ts';
import type { Noise2 } from '../../shared/noise.ts';
import { circuit } from '../circuit.ts';
import { dcos, dsin } from '../dmath.ts';
import { coneHeight } from '../lava.ts';
import type { Later } from '../places.ts';
import { dressCircuit } from './circuit-dress.ts';
import { beside, still } from './circuit-land.ts';
import { dressKettle } from './kettle-dress.ts';
import { lava } from './lava.ts';
import { soggy } from './soggy.ts';

const { Gravel } = Surface;
/** The Kettle: round the rim of a crater with lava in it, just before dark. The longer way leaves to the left, crosses the road where that turns, goes round a geyser and comes back from the right: whoever takes it had better look */
export const KETTLE = circuit({
  length: 1010, laps: 4, start: [-10, 125], half: 5.8, grid: 6.8,
  bends: [[124, 125, 32], [117, 64, 30], [163, 22, 32], [161, -109, 35], [-38, -120, 48], [-103, -69, 30], [-91, -10, 28], [-155, 26, 32], [-131, 71, 28], [-176, 125, 30]],
  loose: [[98, 236, Gravel], [340, 470, Gravel], [600, 740, Gravel]], humps: [[918, 13, 1.1]],
  joker: { from: 262, to: 490, out: -22, ease: 60, half: 4.4, through: [[139, -54, 80], [138, -150, 34]] }, damp: 0.12, ruts: 0.6,
  splits: [340, 680], names: [[0, 'The Rim']],
});
/** the middle of the crater; how far out the lava comes, and the cone it has built itself; where the rim begins */
export const CRATER = { x: 22, z: 5, melt: 54, cone: 15, foot: 62, rim: 76, y: 39.5 };
const RING = (CRATER.melt + CRATER.cone) / 2;
/** the mountain on the horizon */ export const PEAK = { x: -1500, z: -2350 };
const by = beside(KETTLE);

export const kettle: Later = {
  params: { ...soggy.params, like: 'terra', wet: 0.1, wild: 0.9, forest: 0.02, density: 0.004, skirts: 0, lush: 0.45, stones: 1, bumpy: 0.25, steepest: 1.4, rough: 0.07 },
  species: lava.species, kinds: lava.kinds, sheer: true,
  roads: [{ id: 'kettle-1', name: 'The Kettle', look: 'kettle_dusk', seed: 66, length: 1010, difficulty: 0.6 }],
  looks: ['kettle_dusk'], names: [['The'], ['Kettle']], gap: ' ',
  // the ground leans a little towards the crater, so that one looks into it; outside a low wall of ash, old flows, and the mountain that has made all this
  land: (_: StageSpec, N: Noise2, M: Noise2) => (u, v) => {
    const e = by(u, v), dx = u - CRATER.x, dz = v - CRATER.z, r = Math.sqrt(dx * dx + dz * dz), w = r + 5 * N.at(u / 34, v / 34) + 2 * M.at(u / 13, v / 13), hole = smoothstep(CRATER.rim, CRATER.foot, w), cone = smoothstep(CRATER.cone + 5, 4, w), far = smoothstep(300, 2000, e);
    const land = 48 + 0.5 * M.at(u / 70, v / 70) - 1.8 * smoothstep(-9, -32, e) + 5 * smoothstep(30, 60, e) + 9 * smoothstep(60, 380, e) * (0.45 + N.fbm(u / 230, v / 230, 3)) + 90 * far * (0.3 + N.fbm(u / 1400, v / 1400, 3)) + coneHeight(u, v, PEAK.x, PEAK.z, N);
    return land + (CRATER.y - 0.6 + 8 * cone - land) * hole;
  },
  wood: () => 0,
  water: () => [{ ...still(CRATER.y, Array.from({ length: 25 }, (_, i) => [CRATER.x + RING * dcos(i * Math.PI / 12), CRATER.z + RING * dsin(i * Math.PI / 12), (CRATER.melt - CRATER.cone) / 2] as const)), lava: true }],
  circuit: KETTLE,
  drawn: { route: () => KETTLE.route, half: KETTLE.half, crests: () => KETTLE.plan.humps, splits: () => KETTLE.plan.splits, names: () => KETTLE.plan.names, track: () => false, park: () => false },
  dress: (k, when) => { dressCircuit(k, when, KETTLE, [[32, 1], [438, -1]]); dressKettle(k, when); },
};
