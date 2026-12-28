import { Surface, type StageSpec } from '../../contracts.ts';
import { clamp, lerp, saturate, smoothstep } from '../../shared/mathx.ts';
import type { Noise2 } from '../../shared/noise.ts';
import { log, lowSpruce, sp, spruce, stick, stump } from '../kinds.ts';
import type { Later } from '../places.ts';
import type { Kit } from '../props.ts';
import { carpet, slope } from './carpet.ts';
import { ship } from './links.ts';
import { Mason } from './masonry.ts';

/**
 * Dust Run, 2: The Pass. Five kilometres of tar over the mountains one has seen from the château: up the valley, five hairpins one above the other, between walls of snow over the top, and down
 * the other side with the sun in one's eyes. It ends above a harbour, whose lights are just coming on far below. These are the only hairpins of the whole journey.
 */
const LONG = 4731;
const ground = carpet([[0, 0, 0], [70, 300, 95], [-60, 560, 80], [30, 800, 60], [330, 935, 15], [55, 1040, 15], [345, 1150, 15], [70, 1262, 15], [350, 1378, 15], [120, 1545, 48], [170, 1800, 60], [40, 2010, 55], [90, 2300, 90], [-60, 2560, 60], [40, 2800, 45], [-90, 3010, 50], [-56, 3196, 38], [400, 3370, 0]], LONG,
  slope([[-90, 60], [0, 62], [800, 110], [2203, 229], [2560, 250], [2800, 254], [3000, 250], [4000, 164], [4370, 132], [4734, 124], [4960, 120]]));
/** the bay behind the finish. The last piece of the road runs along the edge of the mountain, and on its left all of it falls away */
const SEA = 0, EDGE = (x: number): number => 3196 + 0.38 * (x + 56) + 0.5 * Math.max(0, -70 - x);

function land(_: StageSpec, N: Noise2, M: Noise2): (u: number, v: number) => number {
  return (x, z) => {
    const n = -z, { far, high, side } = ground().read(x, z), rock = 1 - Math.abs(N.fbm(x / 340, n / 340, 4)) * 2; let h = high + smoothstep(3, 24, far) * (1.4 * M.at(x / 22, n / 22) + 2.2 * N.at(x / 63, n / 63));
    // the hillside goes on above and below the road, and the mountains stand on both sides of the valley
    h += smoothstep(8, 150, far) * (side > 0 ? 26 : 10) * (0.7 + 0.6 * N.at(x / 210, n / 210)) + smoothstep(120, 1500, far) * (330 + 420 * saturate(rock)) * lerp(0.75, 1.15, saturate(0.5 + 0.8 * M.at(x / 1900, n / 1900)));
    // behind the last bend all of it falls away: to a bay with a harbour, and beyond it the open sea
    { const lip = clamp((n - EDGE(x) - 9 - 10 * M.at(x / 60, n / 60)) / 640, 0, 1), down = lip * (2 - lip); if (down > 0) h = lerp(h, SEA - 0.4 + 9 * smoothstep(5250, 4300, n) * (1 + 0.5 * N.at(x / 160, n / 160)) + smoothstep(2200, 5200, Math.abs(x)) * smoothstep(9500, 5200, n) * 240 * saturate(rock), down); }
    return h;
  };
}
/** dark spruces in the valley, thinner and thinner up to the top, none above it, and none that would hide the bay */
const wood = (N: Noise2, x: number, z: number): number => { const n = -z, { high } = ground().read(x, z); return saturate((N.at(x / 160, n / 160) + 0.35) * 2.4) * smoothstep(236, 150, high) * smoothstep(4, -14, n - EDGE(x)); };

function dress(k: Kit, when: 'first' | 'last'): void {
  if (when === 'last') return; const { props, rng, at, half } = k;
  // poles that show the plough where the road is, high up where the snow lies
  for (let s = 1680; s < 3420; s += 26) for (const e of [-1, 1]) { const p = at(s, e * (half(s, e) + 1.3)); props.push({ type: 'snowpole', ...p, yaw: p.psi, s, d: e * (half(s, e) + 1.3), seed: rng.int(0, 65535) }); }
  // the lights of the harbour, far below
  const path: number[] = []; for (let i = 0; i < 260; i++) { const x = rng.range(-900, 700) * (0.4 + 0.6 * rng.next()), n = 4560 + 420 * rng.next() ** 1.5 + 0.12 * Math.abs(x); path.push(x, SEA + rng.range(4, 26), -n); } for (let i = 0; i < 46; i++) path.push(-260 + i * 11, SEA + 7, -(4990 + 24 * Math.sqrt(i % 9))); props.push({ type: 'lights', x: 0, y: 0, z: -4600, yaw: 0, s: LONG, d: 0, path, seed: rng.int(0, 65535) });
  { const m = new Mason(k); ship(m, { x: 60, n: 4985, yaw: -Math.PI / 2, up: SEA + 4 }); m.done(); }
}

export const pass: Later = {
  params: {
    tarmac: true, snow: false, surface: Surface.Tarmac, half: [3.5, 3.5], grip: 8.4, topSpeed: 50, maxGrade: 0.115, ditch: 0.2, cutSlope: 1.8, fillSlope: 1.05,
    rough: 0.12, wild: 0.9, wet: 0.15, puddles: 0.1, steepest: 0.95, droplets: 0.05, dropStrength: 0.3, forest: 0.45, density: 0.04, jumps: 0,
    like: 'col', sections: () => ({ flow: 1 }), setPieces: ['flow'], lively: 0, steepWant: 0, crests: 0.55, relief: 200, rolling: 0.03, kmh: [90, 90], apart: 14,
    bend: [0, 1, 0, 1], aside: 0, wide: 0, fall: 0, knolls: [0, 1], pull: 0, smooth: 0, fine: [2, 150], gullies: 0, bumpy: 0.4, bluff: 5, burns: 0,
    block: 170, edge: [50, 0.25], treeline: () => 1e6, skirts: 0.4, lush: 0.4, stones: 1.1, homes: 0, onward: 0.62,
  },
  species: { spruce: [...spruce, ...lowSpruce(1)], pine: spruce, broad: spruce, young: lowSpruce(1), open: [], skirt: lowSpruce(1), bush: [], fern: [], heath: [], stump, log, stick, rock: [sp('boulder_granite_01', 1, 0.6, 1.3, 1.0, 1.25, 0.2), sp('boulder_granite_02', 1.4, 0.6, 1.3, 0.7, 0.78, 0.2)] },
  roads: [{ id: 'pass-1', name: 'The Pass', look: 'pass_dusk', seed: 21, length: LONG, difficulty: 0.5 }],
  looks: ['pass_dusk'], names: [['The'], ['Pass']], gap: ' ', sheer: 'exact', sea: SEA, land, wood,
  drawn: { route: () => ground().route, leads: true, half: () => 3.5, crests: () => [], splits: () => [1500, 2980], names: () => [[0, 'The valley'], [900, 'The hairpins'], [2330, 'The top'], [3050, 'The way down'], [4245, 'Above the harbour']], track: () => false, park: () => false },
  dress,
};
