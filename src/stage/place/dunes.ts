import { Hit, Surface, type RoadData, type StageSpec } from '../../contracts.ts';
import { pump } from './links.ts';
import { Mason } from './masonry.ts';
import { clamp, lerp, saturate, smoothstep } from '../../shared/mathx.ts';
import { Noise2 } from '../../shared/noise.ts';
import { paced, through } from '../circuit.ts';
import { dcos, dsin } from '../dmath.ts';
import { sp } from '../kinds.ts';
import type { Point } from '../lap.ts';
import type { Later } from '../places.ts';
import type { Kit } from '../props.ts';
import { RUN_UP } from '../route.ts';
import { across, country, drift, field, one, setter, trail } from './open.ts';
import { KOPJES } from './safari.ts';

/**
 * Dust Run, 5: First Dunes. From the last petrol pump over the first rise, and there they are: six kilometres of open desert with two forks, past the Thumb, a rock one has been able to see since the
 * start, and over the last great dunes down to the shore of a white lake.
 * Everything here is drawn by hand on a map: x metres to the east, n metres to the north, which is the way we go. A faint track swings from side to side through the low places
 * between the heads of the dunes and is always clear; the straight line across is shorter, and in it lie the crests, soft sand, stones and an old lorry.
 */
/** metres of track: so many that the map keeps its scale (`way`), for the dunes lie where it says */
const LONG = 6649;
/** the track: x, n, radius of the bend there */
const way = trail([[-30, -1500, 0], [0, -1060, 400], [86, -790, 215], [-88, -490, 215], [126, -90, 215], [-88, 310, 215], [76, 610, 215], [-22, 1010, 300], [80, 1300, 215], [-76, 1600, 215], [88, 1900, 215], [-126, 2300, 215], [88, 2700, 215], [212, 3060, 260], [212, 3470, 300], [50, 3800, 260], [-74, 4130, 260], [30, 4450, 260], [0, 4790, 0]], LONG);

/** A dune that lies across the way we go. `n`: its crest, there where the track goes over it (`x`); skew and bow: how the crest runs from there; low and high: how tall it is at the track and away from it; up and down: how long its two sides are */
interface Dune { n: number; x: number; skew: number; bow: number; low: number; high: number; from: number; to: number; up: number; down: number }
const dune = (n: number, x: number, low: number, high: number, up: number, down: number, skew = 0, bow = 0, from = 14, to = 52): Dune => ({ n, x, low, high, up, down, skew, bow, from, to });
const DUNES: Dune[] = [
  dune(-775, 50, 1.2, 4.0, 95, 58, 0.16, 10), dune(-668, 16, 0.9, 1.5, 60, 48, 0.55), dune(-470, -52, 1.4, 5.2, 110, 60, -0.18, 12), dune(-300, 10, 1.0, 0.7, 60, 46, 0.25),
  dune(-120, 97, 1.5, 2.6, 100, 60, 0.1, 2), dune(60, 40, 0.5, 0.6, 62, 46, -0.2), dune(305, -52, 1.4, 5.0, 105, 58, -0.15, 10), dune(450, -11, 0.9, 1.6, 60, 46, -0.52), dune(615, 50, 1.6, 6.2, 125, 66, 0.14, 12), dune(850, 12, 2.2, 2.8, 90, 60, 0.24),
];
/** and those of the second half, each where the track is: the long swell, the fork, the hard ground at the foot of the Thumb, and the last great ones, each a little higher */
const LATER_ON: [n: number, low: number, high: number, up: number, down: number, skew: number, bow: number][] = [
  [1160, 1.4, 4.4, 95, 58, -0.2, 10], [1450, 1.6, 3.4, 105, 62, 0.5, 4], [1745, 1.3, 2.6, 90, 58, -0.5, 4], [1900, 1.2, 4.8, 95, 56, 0.1, 10], [2110, 1.0, 1.6, 62, 46, 0.5, 0], [2300, 1.4, 2.4, 95, 58, 0, 2], [2500, 0.8, 1.2, 62, 46, -0.5, 0], [2700, 1.4, 4.6, 100, 58, 0.12, 10],
  [3640, 1.9, 5.0, 110, 62, 0.45, 8], [3800, 1.6, 5.4, 100, 60, 0, 10], [3965, 2.2, 6.0, 120, 64, 0.35, 8], [4130, 1.8, 6.0, 110, 62, 0, 10], [4290, 2.6, 7.0, 130, 66, -0.3, 8],
];
/** where the track goes over the edge of a dune and everybody flies: n, how hard. Each on the straight between two bends, or on the last one, and behind it one sees where one comes down */
const JUMPS: [n: number, size: number][] = [[-668, 1.25], [450, 1.25], [853, 1.5], [1160, 1.3], [1450, 1.4], [1745, 1.3], [2505, 1.2], [3640, 1.4], [3965, 1.5], [4290, 1.6]];
/** soft sand: x, n, half its length along the way, half its width */
const SOFT: [x: number, n: number, long: number, wide: number][] = [
  [-16, -706, 34, 20], [36, -556, 32, 13], [4, -392, 34, 15], [-46, -290, 58, 10], [-31.5, -112, 70, 12], [-47, 66, 80, 13], [32, 225, 32, 15], [4, 392, 38, 23], [2, 714, 42, 27], [-30, 838, 38, 15], [44, 905, 30, 13],
  [36, 1120, 34, 15], [-10, 1350, 40, 16], [30, 1540, 44, 18], [-40, 1700, 36, 15], [16, 1960, 32, 14], [48, 2130, 58, 12], [28, 2300, 70, 12], [48, 2470, 70, 13], [10, 2640, 34, 15], [110, 2790, 36, 15], [120, 3620, 44, 18], [0, 3740, 40, 16], [70, 3900, 44, 20], [-10, 4010, 38, 16], [20, 4200, 48, 20], [-50, 4330, 40, 18], [60, 4600, 46, 18],
];
/** stones: x, n, how many, how far apart they lie. Never close behind a crest, where somebody comes down: they lie on the side from which one comes, and are seen from afar */
const STONES: [x: number, n: number, many: number, spread: number][] = [[20, -553, 6, 10], [38, -512, 5, 9], [-44, 520, 5, 9], [36, 532, 6, 11], [-34, 566, 5, 8], [30, 806, 6, 10], [-28, -152, 3, 2.5], [-46, 58, 5, 3.2], [-34, 1260, 6, 10], [30, 1400, 6, 10], [-10, 1660, 5, 9], [40, 1790, 6, 10], [30, 2215, 3, 2.5], [48, 2390, 5, 3.2], [60, 2590, 6, 10], [30, 3730, 6, 10], [-60, 3930, 6, 11], [40, 4090, 6, 11], [-30, 4240, 6, 10], [70, 4400, 6, 10]];
/** tufts of hard grass, each on a little heap of sand: x, n, radius of the field */
const GRASS: [x: number, n: number, r: number][] = [[48, -640, 24], [-78, -330, 20], [66, 90, 28], [36, 440, 22], [-52, 700, 30], [30, 800, 22], [70, -930, 30], [-50, -900, 26], [-60, 930, 30], [-60, 1130, 28], [70, 1480, 26], [-20, 1830, 26], [70, 2180, 30], [20, 2440, 26], [130, 2880, 30], [280, 3090, 26], [290, 3420, 28], [140, 3730, 26], [-120, 3980, 30], [80, 4260, 30], [-70, 4560, 34], [80, 4690, 30]];
/** the hills between the two ways of each fork: x, n, half its length, half its width, how high */
const ISLES = [[30, -90, 130, 29, 10], [-30, 2300, 130, 29, 13]] as const;
/** where the two divide and come together again, n: inside the bends before and behind it, where the track points nearly north. So the rough way goes straight on, and the smooth one round the hill */
const PARTED = [[-438, 262], [1952, 2652]] as const;
/** the rough way winds round three drifts of soft sand: whoever goes straight on is stuck in each of them. x, z, radius */
const SLALOM: Point[][] = [[[-28, 290, 800], [-51, 110, 600], [-28, -70, 800]], [[28, -2120, 800], [51, -2300, 600], [28, -2480, 800]]];
/** how high the lake lies */
const LAKE = 24;
/** the old lorry: x, n, which way it looks */
const LORRY = [-14, 512, 0.5] as const;
/** tall rocks, far ahead, to aim for: the Thumb with its shoulder, and two smaller ones. x, n, how high, which way they look */
const THUMB = [-190, 3290] as const;
const CRAGS: [x: number, n: number, high: number, yaw: number][] = [[THUMB[0], THUMB[1], 285, 0.4], [THUMB[0] - 78, THUMB[1] - 16, 165, 2.1], [THUMB[0] + 150, THUMB[1] + 40, 122, 3.6], [THUMB[0] + 236, THUMB[1], 66, 5.2]];

/** how far one may stray, on each side */
const BAND = 88;
/** and how far away the dunes begin to rise: where the track swings out, farther on the inside than on the outside, so that the floor between them lies nearly straight */
const floorAt = (x: number): [number, number] => { const t = clamp(x / 50, -1, 1); return [75 + 13 * t, 75 - 13 * t]; };
/** metres beyond the floor, below zero on it */
function beyond(x: number, n: number): number {
  const t = way().at(n), [l, r] = floorAt(t), left = Math.min(t - l, lerp(-34, -106, smoothstep(-480, -400, n) * smoothstep(300, 220, n))), right = Math.max(t + r, lerp(34, 106, smoothstep(1910, 1990, n) * smoothstep(2690, 2610, n))); return Math.max(left - x, x - right);
}

function land(spec: StageSpec, N: Noise2, M: Noise2): (u: number, v: number) => number {
  void spec; const all = [...DUNES, ...LATER_ON.map(([n, low, high, up, down, skew, bow]) => dune(n, way().at(n), low, high, up, down, skew, bow))]; return (x, z) => {
    const n = -z, e = beyond(x, n), side = Math.abs(x);
    let h = 34 + 1.1 * N.at((n + 0.3 * x) / 78, x / 260) + 3 * N.fbm(x / 700, n / 700, 2) + 9 * smoothstep(-660, -960, n) * smoothstep(-1420, -1080, n) - 6 * smoothstep(4300, 4700, n); // one starts from a rise, and sees all of it
    if (side < 520) { const fade = smoothstep(520, 300, side); for (const d of all) { if (Math.abs(n - d.n) > 420) continue; const o = x - d.x, t = n - d.n - d.skew * o - d.bow * (o / 100) ** 2 - 5 * N.at(x / 62, d.n); if (t > -d.up && t < d.down) h += fade * across(t, d.up, d.down) * lerp(d.low, d.high, smoothstep(d.from, d.to, Math.abs(o) + 5 * M.at(x / 40, d.n))) * (1 + 0.18 * M.at(x / 55, d.n + 9)); } }
    // the hill in the fork: no way over it for anybody in a hurry, but nobody who strays onto its foot is thrown over
    for (const [ix, iN, along, wide, tall] of ISLES) { const u = (n - iN) / along, v = (x - ix) / wide, r = Math.sqrt(u * u + v * v) + 0.12 * M.at(x / 19, n / 19); if (r < 1.4) h += tall * smoothstep(1.25, 0.05, r) * (1 + 0.25 * N.at(n / 60, 4.4)); }
    // soft sand lies as a low drift, knee-high in its middle
    for (const [a, b, along, wide] of SOFT) { const r = ((x - a) / wide) ** 2 + ((n - b) / along) ** 2; if (r < 1.96) h += 0.28 * smoothstep(1.4, 0.0, Math.sqrt(r)); }
    // little heaps under the grass
    const tuft = field(GRASS, x, n, 0.25 * M.at(x / 11, n / 11)); if (tuft > 0) h += 0.42 * tuft * smoothstep(0.12, 0.5, M.at(x / 3.6 + 50, n / 3.6));
    // at the edges of the floor the dunes rise and lead everybody back; behind them they go on, one row after the other, higher and higher
    if (e > -34 && n < 4900) {
      const round = (v: number) => Math.sqrt(v * v + 0.008) /* out there the squares of the map are four metres wide: a sharper edge would get teeth */, long = round(N.at(x / 190 + 0.6 * M.at(x / 420, n / 420) + 20, n / 560)), ridge = 1 - saturate(long * 1.5); h += (14 + 5 * M.at(n / 130, x > 0 ? 3.3 : 8.8)) * smoothstep(-34, 42, e) + smoothstep(18, 150, e) * 15 * ridge * ridge + smoothstep(150, 700, e) * (22 * (1 - saturate(round(M.at(x / 310, n / 640 + 40)) * 2.2)) + 8);
    }
    if (n > 2300 && n < 4300) {
      const tower = (a: number, b: number, wide: number, tall: number) => { const d = Math.sqrt((x - a) ** 2 + (n - b) ** 2) + 0.34 * wide * M.at(x / 75, n / 75); return 0.24 * tall * smoothstep(4.2 * wide, 0.7 * wide, d); };
      h += Math.max(tower(THUMB[0], THUMB[1], 70, 262), tower(THUMB[0] - 74, THUMB[1] - 20, 62, 158), tower(THUMB[0] + 150, THUMB[1] + 40, 46, 118), tower(THUMB[0] + 236, THUMB[1], 30, 62)); // the Thumb with its shoulder, and two smaller ones: their feet of rubble; the rock itself is drawn by src/gfx/desert
    } const far = Math.sqrt(x * x + (n - 1600) ** 2); if (far > 3600 && n < 4600) {
      h += smoothstep(3600, 5600, far) * smoothstep(4600, 3600, n) * 120 * smoothstep(0.10, 0.17, N.fbm(x / 3300 + 4, n / 3300, 2) + 0.02 * M.at(x / 300, n / 300));
    }
    if (n > 4600) h = lerp(h, LAKE, smoothstep(4850 + 26 * M.at(x / 120, 4.4), 4905 + 26 * M.at(x / 120, 4.4), n)); // the lake of salt, white and flat to the end of the world
    return h;
  };
}
const edge = new Noise2(0x5a4d);
const soft = (x: number, z: number): number => drift(SOFT, edge, x, z);
const tufts = (x: number, z: number): number => { const n = -z; return saturate(0.95 * field(GRASS, x, n, 0.3 * edge.at(x / 11, n / 11)) * smoothstep(-0.1, 0.35, edge.at(x / 3.6 + 50, n / 3.6)) + 0.35 * smoothstep(-4, 30, beyond(x, n)) * smoothstep(0.25, 0.6, edge.at(x / 26, n / 26))); };

/** The rough side of a fork: from drift to drift, over one hump after the other */
const short = (i: 0 | 1) => (road: RoadData) => {
  const lane = paced(through(road, way().s(PARTED[i][0]) + RUN_UP, way().s(PARTED[i][1]) + RUN_UP, SLALOM[i]!, 1, 62, 330)), up = new Float32Array(lane.count);
  for (let q = 0; q < lane.count; q++) up[q] = 0.2 * smoothstep(70, 110, q) * smoothstep(60, 100, lane.count - q) * (0.5 - 0.5 * dcos(q * 6.2832 / 26)) * (0.75 + 0.5 * edge.at(q / 37, 2.2 + i)); return { ...lane, up };
};

const ROCKS = [one('boulder_granite_01', 1.0, 1.25, 0.25), one('boulder_granite_02', 0.7, 0.78, 0.16)];
const BUSH = [sp('thorn_scrub_01', 1, 0.6, 1.2, 0, 0.69, 0.04), sp('terra_grass_02', 2, 0.9, 1.7, 0, 0.42, 0.04), sp('oatgrass_02', 1, 0.6, 0.95, 0, 1.3, 0.05)];

/** What lies out in the open is put down on purpose, and out there it is solid: elsewhere things are only so within 25 metres of the road */
function dress(k: Kit, when: 'first' | 'last'): void {
  if (when === 'last') return; const { rng } = k, { free, stand, put, heap, lies, rock, posts } = setter(k);
  for (const [x, n, many, spread] of STONES) heap(ROCKS, x, n, many, spread);
  for (const [x, n, r] of GRASS) for (let t = 0; t < r * 5; t++) { const a = rng.range(0, 6.2832), q = r * Math.sqrt(rng.next()), X = x + dcos(a) * q, N = n - dsin(a) * q; if (tufts(X, -N) > 0.5 && free(X, N, 0)) stand(rng.weighted(BUSH, s => s.weight), X, N, rng.range(0.7, 1.25), false); }
  for (const [a, b] of ISLES) for (const [n, size, i] of [[-100, 0.9, 2], [-28, 1.35, 1], [28, 1.1, 0], [98, 0.95, 2]] as const) rock(KOPJES[i]!, a + rng.range(-4, 4), b + n, size, 0.9); // bare rock on the back of the hill in the fork
  lies('lorry', ...LORRY, 2.6, 1.15, 1.9); posts(100); for (const [x, n, high, yaw] of CRAGS) { put('crag', x, n, yaw, { n: high }); k.out.circle(x, -n, high * 0.2, 400, Hit.Rock); }
  { const p = k.at(-6, 0), m = new Mason(k); pump(m, { x: p.x, n: -p.z, yaw: p.psi, up: k.ground.height(p.x + 17, p.z) }); m.done(); }
}

export const dunes: Later = {
  params: country({ onward: 0.66, grip: 7 }),
  species: { spruce: [], pine: [], broad: [], young: [], open: [], skirt: [], bush: BUSH, fern: [], heath: [], stump: [], log: [], stick: [], rock: ROCKS }, kinds: KOPJES.map(q => q.kind),
  roads: [{ id: 'dunes-1', name: 'First Dunes', look: 'dunes_low', seed: 27, length: LONG, difficulty: 0.3 }],
  looks: ['dunes_low'], names: [['First'], ['Dunes']], gap: ' ',
  sheer: 'exact', land, wood: () => 0,
  drawn: { route: () => way().route, half: () => 3.4, crests: () => [], splits: () => [Math.round(LONG / 3), Math.round(LONG * 2 / 3)], names: () => [[0, 'The dunes'], [way().s(1010), 'The long swell'], [way().s(2760), 'The Thumb'], [way().s(3560), 'The last dunes']], track: () => false, park: () => false },
  open: { plan: { earth: Surface.Dirt, damp: 0 }, forks: () => ([0, 1] as const).map(i => ({ from: way().s(PARTED[i][0]), to: way().s(PARTED[i][1]), half: 3.2, lane: short(i) })), jumps: () => JUMPS.map(([n, size]) => [way().s(n), size]), wide: () => [BAND, BAND], soft, tufts },
  dress,
};
