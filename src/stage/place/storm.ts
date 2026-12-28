import { Hit, Surface, type RoadData, type StageSpec } from '../../contracts.ts';
import { lerp, saturate, smoothstep } from '../../shared/mathx.ts';
import { Noise2 } from '../../shared/noise.ts';
import { paced, through } from '../circuit.ts';
import { dcos } from '../dmath.ts';
import { sp } from '../kinds.ts';
import type { Later } from '../places.ts';
import type { Kit } from '../props.ts';
import { RUN_UP } from '../route.ts';
import { across, country, drift, one, setter, trail } from './open.ts';

/**
 * A TRIAL PIECE, step 2 of docs/DUST-RUN.md: The Storm. Five kilometres in which one can hardly see, from the wall of sand at which The Big Nothing ends to the towers of a city. In no menu (`UNFINISHED`).
 * Tense, but fair: every 45 metres stands a post with a lamp, on the outside of the bends, and from each one sees the next. Nothing but the thin posts stands nearer to the track than twelve metres, the valley
 * leads everybody back, and now and then the air thins and lets one breathe. Orange lamps lead along the rough side of the fork.
 */
const LONG = 5135, BAND = 62;
const way = trail([[0, 0, 0], [70, 640, 240], [-105, 1080, 230], [70, 1510, 240], [-80, 1950, 230], [105, 2380, 230], [-80, 2810, 230], [80, 3240, 240], [-70, 3680, 230], [60, 4120, 260], [0, 4950, 0]], LONG);
const beside = (x: number, n: number) => x - way().at(n);
/** where the two ways of the fork part and meet, inside the bends before and behind it */
const PARTED = [2000, 2765] as const, ISLE = [2382, 235, 30, 9] as const;
/** dunes right across: n, how high beside the track, skew. Over some of them the track flies */
const DUNES: [n: number, high: number, skew: number][] = [[860, 2.2, 0.2], [1300, 2.6, -0.35], [1740, 1.8, 0.15], [2560, 2, 0.2], [3030, 2.8, -0.15], [3470, 2.2, 0.31], [3900, 2.4, -0.2], [4480, 3, 0.07]];
const JUMPS: [n: number, size: number][] = [[1300, 0.95], [3470, 0.95], [4480, 1.4]];
const SOFT: [off: number, n: number, long: number, wide: number][] = [[-24, 700, 40, 13], [26, 1010, 44, 14], [-26, 1430, 40, 14], [24, 1860, 40, 13], [26, 2720, 40, 13], [-26, 3130, 44, 14], [24, 3580, 40, 13], [-24, 4030, 44, 14]];
const STONES: [off: number, n: number, many: number][] = [[-31, 790, 4], [30, 1180, 4], [-32, 1620, 4], [30, 2900, 4], [-32, 3330, 4], [31, 3800, 4]]; // on the inside of the way out of a bend: whoever cannot see and runs wide does not meet them
/** the huge van that came past in the Nothing: metres beside the track, n, which way it lies */
const TIPPED = [21, 175, 2.2] as const;
/** how thick the air is: n, and how much of the thickest */
const AIR: [n: number, thick: number][] = [[0, 0.015], [330, 0.03], [470, 0.95], [1150, 1], [1290, 0.45], [1440, 1], [1980, 0.8], [2090, 0.6], [2250, 1.1], [2790, 1], [2940, 0.4], [3110, 1.15], [3760, 1.1], [3890, 0.5], [4010, 1], [4330, 0.8], [4560, 0.16], [4800, 0.03]];

const edge = new Noise2(0x77c3);
const soft = (x: number, z: number): number => drift(SOFT, edge, beside(x, -z), z);
/** metres beyond the floor of the valley, below zero on it; round the hill in the fork it is twice as wide */
const beyond = (x: number, n: number): number => { const d = beside(x, n), more = 88 * smoothstep(1990, 2110, n) * smoothstep(2790, 2660, n); return Math.max(d, -d - more) - 40; };
function land(_: StageSpec, N: Noise2, M: Noise2): (u: number, v: number) => number {
  return (x, z) => {
    const n = -z, d = beside(x, n), e = beyond(x, n), side = Math.abs(d); let h = 30 + 0.9 * N.at((n + 0.3 * x) / 74, x / 240) + 2.5 * N.fbm(x / 650, n / 650, 2);
    for (const [at, high, skew] of DUNES) { const t = n - at - skew * d - 5 * N.at(x / 62, at); if (t > -90 && t < 56) h += smoothstep(260, 90, side) * across(t, 90, 56) * lerp(1.1, high, smoothstep(12, 44, side)) * (1 + 0.18 * M.at(x / 55, at)); }
    { const u = (n - ISLE[0]) / ISLE[1], v = (d + 42) / ISLE[2], r = Math.sqrt(u * u * u * u + v * v) + 0.12 * M.at(x / 19, n / 19); if (r < 1.4) h += ISLE[3] * smoothstep(1.25, 0.05, r); }
    if (e > -22 && n > 230) { const from = smoothstep(230, 520, n), long = Math.sqrt(N.at(x / 170 + 0.6 * M.at(x / 420, n / 420) + 20, n / 480) ** 2 + 0.008); h += from * ((11 + 4 * M.at(n / 120, x > 0 ? 3.3 : 8.8)) * smoothstep(-22, 44, e) + smoothstep(18, 150, e) * 13 * (1 - saturate(long * 1.5)) ** 2); }
    return h + smoothstep(230, -60, n) * smoothstep(60, 260, side) * 4 * (1 + N.at(x / 90, n / 70)); // before the wall it is open and nearly level: from here one sees how large it is
  };
}
/** The rough way: nearly straight, over one hump after the other */
function short(road: RoadData) {
  const lane = paced(through(road, way().s(PARTED[0]) + RUN_UP, way().s(PARTED[1]) + RUN_UP, [], 1, 62, 330)), up = new Float32Array(lane.count);
  for (let q = 0; q < lane.count; q++) up[q] = 0.3 * smoothstep(70, 110, q) * smoothstep(60, 100, lane.count - q) * (0.5 - 0.5 * dcos(q * 6.2832 / 26)) * (0.75 + 0.5 * edge.at(q / 37, 2.2)); return { ...lane, up };
}

const ROCKS = [one('boulder_granite_01', 1.0, 1.25, 0.25), one('boulder_granite_02', 0.7, 0.78, 0.16)], BUSH = [sp('thorn_scrub_01', 1, 0.6, 1.2, 0, 0.69, 0.04)];
function dress(k: Kit, when: 'first' | 'last'): void {
  if (when === 'last') return; const { heap, lies, put, posts } = setter(k), at = (off: number, n: number) => way().at(n) + off;
  for (const [off, n, many] of STONES) heap(ROCKS, at(off, n), n, many, 8);
  lies('tipped', at(TIPPED[0], TIPPED[1]), TIPPED[1], TIPPED[2], 2.4, 2.0, 3.2, { s: way().s(TIPPED[1]), d: TIPPED[0] }); k.out.circle(at(TIPPED[0], TIPPED[1]), -TIPPED[1], 2.6, k.ground.height(at(TIPPED[0], TIPPED[1]), -TIPPED[1]) + 3.2, Hit.Building);
  posts(45, 'lamppost'); const rough = k.carver.plan.branches.find(b => b.to !== undefined); if (rough) for (const p of k.props) if (p.type === 'lamppost' && Math.abs(p.d) < 9 && p.s >= rough.s && Math.abs(beside(p.x, -p.z)) > 12) p.n = 1; // orange
  put('wall', 0, 520, Math.PI, { path: [3600, -1500], n: 520 }); put('towers', 40, 5560, 0); put('murk', 0, 0, 0, { path: AIR.flatMap(([n, thick]) => [way().s(n), thick]) });
}

export const storm: Later = {
  params: country({ half: [3.5, 3.5], relief: 12 }),
  species: { spruce: [], pine: [], broad: [], young: [], open: [], skirt: [], bush: BUSH, fern: [], heath: [], stump: [], log: [], stick: [], rock: ROCKS },
  roads: [{ id: 'storm-1', name: 'The Storm', look: 'storm_dust', seed: 88, length: LONG, difficulty: 0.4 }],
  looks: ['storm_dust'], names: [['The'], ['Storm']], gap: ' ',
  sheer: 'exact', land, wood: () => 0,
  drawn: { route: () => way().route, half: () => 3.5, crests: () => [], splits: () => [1, 2].map(q => Math.round(LONG * q / 3)), names: () => [[0, 'The Storm']], track: () => false, park: () => false },
  open: { plan: { get joker() { return { from: way().s(PARTED[0]), to: way().s(PARTED[1]), out: -1, ease: 80, half: 3.2 }; }, earth: Surface.Dirt, damp: 0 }, joker: short, wide: () => [BAND, BAND], soft, tufts: () => 0, jumps: () => JUMPS.map(([n, size]) => [way().s(n), size]) },
  dress,
};
