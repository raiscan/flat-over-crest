import { Hit, Surface, type RoadData, type StageSpec } from '../../contracts.ts';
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
 * A TRIAL PIECE, step 1 of docs/DUST-RUN.md: two kilometres of open desert with one fork, to find out whether that is fun. In no menu, no list, no cup (`UNFINISHED`).
 * Everything here is drawn by hand on a map: x metres to the east, n metres to the north, which is the way we go. A faint track swings from side to side through the low places
 * between the heads of the dunes and is always clear; the straight line across is shorter, and in it lie the crests, soft sand, stones and an old lorry.
 */
/** metres of track: so many that the map keeps its scale (`way`), for the dunes lie where it says */
const LONG = 2161;
/** the track: x, n, radius of the bend there */
const way = trail([[0, -1010, 0], [86, -790, 215], [-88, -490, 215], [126, -90, 215], [-88, 310, 215], [76, 610, 215], [-22, 1010, 0]], LONG);

/** A dune that lies across the way we go. `n`: its crest, there where the track goes over it (`x`); skew and bow: how the crest runs from there; low and high: how tall it is at the track and away from it; up and down: how long its two sides are */
interface Dune { n: number; x: number; skew: number; bow: number; low: number; high: number; from: number; to: number; up: number; down: number }
const dune = (n: number, x: number, low: number, high: number, up: number, down: number, skew = 0, bow = 0, from = 14, to = 52): Dune => ({ n, x, low, high, up, down, skew, bow, from, to });
const DUNES: Dune[] = [
  dune(-775, 50, 1.2, 4.0, 95, 58, 0.16, 10), dune(-668, 16, 0.9, 1.5, 60, 48, 0.55), dune(-470, -52, 1.4, 5.2, 110, 60, -0.18, 12), dune(-300, 10, 1.0, 0.7, 60, 46, 0.25),
  dune(-120, 97, 1.5, 2.6, 100, 60, 0.1, 2), dune(60, 40, 0.5, 0.6, 62, 46, -0.2), dune(305, -52, 1.4, 5.0, 105, 58, -0.15, 10), dune(450, -11, 0.9, 1.6, 60, 46, -0.52), dune(615, 50, 1.6, 6.2, 125, 66, 0.14, 12), dune(850, 12, 2.2, 2.8, 90, 60, 0.24),
];
/** where the track goes over the edge of a dune and everybody flies: n, how hard. Each on the straight between two bends, or on the last one, and behind it one sees where one comes down */
const JUMPS: [n: number, size: number][] = [[-668, 1.25], [450, 1.25], [853, 1.5]];
/** soft sand: x, n, half its length along the way, half its width */
const SOFT: [x: number, n: number, long: number, wide: number][] = [
  [-16, -706, 34, 20], [36, -556, 32, 13], [4, -392, 34, 15], [-46, -290, 58, 10], [-31.5, -112, 70, 12], [-47, 66, 80, 13], [32, 225, 32, 15], [4, 392, 38, 23], [2, 714, 42, 27], [-30, 838, 38, 15], [44, 905, 30, 13],
];
/** stones: x, n, how many, how far apart they lie. Never close behind a crest, where somebody comes down: they lie on the side from which one comes, and are seen from afar */
const STONES: [x: number, n: number, many: number, spread: number][] = [[20, -553, 6, 10], [38, -512, 5, 9], [-44, 520, 5, 9], [36, 532, 6, 11], [-34, 566, 5, 8], [30, 806, 6, 10], [-28, -152, 3, 2.5], [-46, 58, 5, 3.2]];
/** tufts of hard grass, each on a little heap of sand: x, n, radius of the field */
const GRASS: [x: number, n: number, r: number][] = [[48, -640, 24], [-78, -330, 20], [66, 90, 28], [36, 440, 22], [-52, 700, 30], [30, 800, 22], [70, -930, 30], [-50, -900, 26], [-60, 930, 30]];
/** the hill between the two ways of the fork: x, n, half its length, half its width, how high */
const ISLE = [30, -90, 130, 29, 10] as const;
/** where the two divide and come together again, n: inside the bends before and behind it, where the track points nearly north. So the rough way goes straight on, and the smooth one round the hill */
const PARTED = [-438, 262] as const;
/** the rough way winds round three drifts of soft sand: whoever goes straight on is stuck in each of them. x, z, radius */
const SLALOM: Point[] = [[-28, 290, 800], [-51, 110, 600], [-28, -70, 800]];
/** the old lorry: x, n, which way it looks */
const LORRY = [-14, 512, 0.5] as const;
/** tall rocks, far ahead, to aim for: the Thumb with its shoulder, and two smaller ones. x, n, how high, which way they look */
const THUMB = [-190, 2950] as const;
const CRAGS: [x: number, n: number, high: number, yaw: number][] = [[THUMB[0], THUMB[1], 285, 0.4], [THUMB[0] - 78, THUMB[1] - 16, 165, 2.1], [THUMB[0] + 150, THUMB[1] + 40, 122, 3.6], [THUMB[0] + 236, THUMB[1], 66, 5.2]];

/** how far one may stray, on each side */
const BAND = 88;
/** and how far away the dunes begin to rise: where the track swings out, farther on the inside than on the outside, so that the floor between them lies nearly straight */
const floorAt = (x: number): [number, number] => { const t = clamp(x / 50, -1, 1); return [75 + 13 * t, 75 - 13 * t]; };
/** metres beyond the floor, below zero on it */
function beyond(x: number, n: number): number {
  const t = way().at(n), [l, r] = floorAt(t), left = Math.min(t - l, lerp(-34, -106, smoothstep(-480, -400, n) * smoothstep(300, 220, n))); return Math.max(left - x, x - t - r);
}

function land(spec: StageSpec, N: Noise2, M: Noise2): (u: number, v: number) => number {
  void spec; return (x, z) => {
    const n = -z, e = beyond(x, n), side = Math.abs(x);
    let h = 34 + 1.1 * N.at((n + 0.3 * x) / 78, x / 260) + 3 * N.fbm(x / 700, n / 700, 2) + 9 * smoothstep(-660, -960, n); // one starts from a rise, and sees all of it
    if (side < 420) { const fade = smoothstep(420, 170, side); for (const d of DUNES) { const o = x - d.x, t = n - d.n - d.skew * o - d.bow * (o / 100) ** 2 - 5 * N.at(x / 62, d.n); if (t > -d.up && t < d.down) h += fade * across(t, d.up, d.down) * lerp(d.low, d.high, smoothstep(d.from, d.to, Math.abs(o) + 5 * M.at(x / 40, d.n))) * (1 + 0.18 * M.at(x / 55, d.n + 9)); } }
    // the hill in the fork: no way over it for anybody in a hurry, but nobody who strays onto its foot is thrown over
    { const u = (n - ISLE[1]) / ISLE[2], v = (x - ISLE[0]) / ISLE[3], r = Math.sqrt(u * u + v * v) + 0.12 * M.at(x / 19, n / 19); if (r < 1.4) h += ISLE[4] * smoothstep(1.25, 0.05, r) * (1 + 0.25 * N.at(n / 60, 4.4)); }
    // soft sand lies as a low drift, knee-high in its middle
    for (const [a, b, along, wide] of SOFT) { const r = ((x - a) / wide) ** 2 + ((n - b) / along) ** 2; if (r < 1.96) h += 0.28 * smoothstep(1.4, 0.0, Math.sqrt(r)); }
    // little heaps under the grass
    const tuft = field(GRASS, x, n, 0.25 * M.at(x / 11, n / 11)); if (tuft > 0) h += 0.42 * tuft * smoothstep(0.12, 0.5, M.at(x / 3.6 + 50, n / 3.6));
    // at the edges of the floor the dunes rise and lead everybody back; behind them they go on, one row after the other, higher and higher
    if (e > -34) {
      const round = (v: number) => Math.sqrt(v * v + 0.008) /* out there the squares of the map are four metres wide: a sharper edge would get teeth */, long = round(N.at(x / 190 + 0.6 * M.at(x / 420, n / 420) + 20, n / 560)), ridge = 1 - saturate(long * 1.5); h += (14 + 5 * M.at(n / 130, x > 0 ? 3.3 : 8.8)) * smoothstep(-34, 42, e) + smoothstep(18, 150, e) * 15 * ridge * ridge + smoothstep(150, 700, e) * (22 * (1 - saturate(round(M.at(x / 310, n / 640 + 40)) * 2.2)) + 8);
    }
    const far = Math.sqrt(x * x + n * n); if (far > 1700) {
      const tower = (a: number, b: number, wide: number, tall: number) => { const d = Math.sqrt((x - a) ** 2 + (n - b) ** 2) + 0.34 * wide * M.at(x / 75, n / 75); return 0.24 * tall * smoothstep(4.2 * wide, 0.7 * wide, d); };
      h += Math.max(tower(THUMB[0], THUMB[1], 70, 262), tower(THUMB[0] - 74, THUMB[1] - 20, 62, 158), tower(THUMB[0] + 150, THUMB[1] + 40, 46, 118), tower(THUMB[0] + 236, THUMB[1], 30, 62)); // the Thumb with its shoulder, and two smaller ones: their feet of rubble; the rock itself is drawn by src/gfx/desert
      h += smoothstep(3000, 5200, far) * 120 * smoothstep(0.10, 0.17, N.fbm(x / 3300 + 4, n / 3300, 2) + 0.02 * M.at(x / 300, n / 300));
    }
    return h;
  };
}
const edge = new Noise2(0x5a4d);
const soft = (x: number, z: number): number => drift(SOFT, edge, x, z);
const tufts = (x: number, z: number): number => { const n = -z; return saturate(0.95 * field(GRASS, x, n, 0.3 * edge.at(x / 11, n / 11)) * smoothstep(-0.1, 0.35, edge.at(x / 3.6 + 50, n / 3.6)) + 0.35 * smoothstep(-4, 30, beyond(x, n)) * smoothstep(0.25, 0.6, edge.at(x / 26, n / 26))); };

/** The rough side of the fork: from drift to drift, over one hump after the other */
function short(road: RoadData) {
  const lane = paced(through(road, way().s(PARTED[0]) + RUN_UP, way().s(PARTED[1]) + RUN_UP, SLALOM, 1, 62, 330)), up = new Float32Array(lane.count);
  for (let q = 0; q < lane.count; q++) up[q] = 0.2 * smoothstep(70, 110, q) * smoothstep(60, 100, lane.count - q) * (0.5 - 0.5 * dcos(q * 6.2832 / 26)) * (0.75 + 0.5 * edge.at(q / 37, 2.2)); return { ...lane, up };
}

const ROCKS = [one('boulder_granite_01', 1.0, 1.25, 0.25), one('boulder_granite_02', 0.7, 0.78, 0.16)];
const BUSH = [sp('thorn_scrub_01', 1, 0.6, 1.2, 0, 0.69, 0.04), sp('terra_grass_02', 2, 0.9, 1.7, 0, 0.42, 0.04), sp('oatgrass_02', 1, 0.6, 0.95, 0, 1.3, 0.05)];

/** What lies out in the open is put down on purpose, and out there it is solid: elsewhere things are only so within 25 metres of the road */
function dress(k: Kit, when: 'first' | 'last'): void {
  if (when === 'last') return; const { rng } = k, { free, stand, put, heap, lies, rock, posts } = setter(k);
  for (const [x, n, many, spread] of STONES) heap(ROCKS, x, n, many, spread);
  for (const [x, n, r] of GRASS) for (let t = 0; t < r * 5; t++) { const a = rng.range(0, 6.2832), q = r * Math.sqrt(rng.next()), X = x + dcos(a) * q, N = n - dsin(a) * q; if (tufts(X, -N) > 0.5 && free(X, N, 0)) stand(rng.weighted(BUSH, s => s.weight), X, N, rng.range(0.7, 1.3), false); }
  for (const [n, size, i] of [[-190, 0.9, 2], [-118, 1.35, 1], [-62, 1.1, 0], [8, 0.95, 2]] as const) rock(KOPJES[i]!, ISLE[0] + rng.range(-4, 4), n, size, 0.9); // bare rock on the back of the hill in the fork
  lies('lorry', ...LORRY, 2.6, 1.15, 1.9); posts(100); for (const [x, n, high, yaw] of CRAGS) put('crag', x, n, yaw, { n: high });
}

export const dunes: Later = {
  params: country({ grip: 7 }),
  species: { spruce: [], pine: [], broad: [], young: [], open: [], skirt: [], bush: BUSH, fern: [], heath: [], stump: [], log: [], stick: [], rock: ROCKS }, kinds: KOPJES.map(q => q.kind),
  roads: [{ id: 'dunes-1', name: 'Dust Run trial', look: 'dunes_low', seed: 27, length: LONG, difficulty: 0.3 }],
  looks: ['dunes_low'], names: [['First'], ['Dunes']], gap: ' ',
  sheer: 'exact', land, wood: () => 0,
  drawn: { route: () => way().route, half: () => 3.4, crests: () => [], splits: () => [Math.round(LONG / 3), Math.round(LONG * 2 / 3)], names: () => [[0, 'The dunes']], track: () => false, park: () => false },
  open: { plan: { get joker() { return { from: way().s(PARTED[0]), to: way().s(PARTED[1]), out: -1, ease: 80, half: 3.2 }; }, earth: Surface.Dirt, damp: 0 }, joker: short, jumps: () => JUMPS.map(([n, size]) => [way().s(n), size]), wide: () => [BAND, BAND], soft, tufts },
  dress,
};
