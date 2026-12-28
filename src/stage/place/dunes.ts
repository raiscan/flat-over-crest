import { Hit, Surface, type RoadData, type StageSpec } from '../../contracts.ts';
import { jars, palm } from './decor.ts';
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
import { across, aslant, bent, country, drift, field, one, setter, trail } from './open.ts';
import { KOPJES } from './safari.ts';

/**
 * Dust Run, 5: First Dunes. From the last petrol pump over the first rise, and there they are: six kilometres of open desert with two forks, past the Thumb, a rock one has been able to see since the
 * start, and over the last great dunes down to the shore of a white lake.
 * Everything here is drawn by hand on a map: x metres to the east, n metres to the north, which is the way we go. A faint track swings from side to side through the low places
 * between the heads of the dunes and is always clear; the straight line across is shorter, and in it lie the crests, soft sand, stones and an old lorry.
 */
/** metres of track: so many that the map keeps its scale (`way`), for the dunes lie where it says */
const LONG = 5563;
/** the track: x, n, radius of the bend there. No bend is a hairpin, but one is hardly ever without one */
const way = trail([[0, -60, 0], [0, 330, 150], [128, 560, 130], [-78, 800, 120], [96, 1050, 125], [62, 1300, 150], [-112, 1510, 130], [-46, 1750, 190], [99, 2010, 170], [-24, 2290, 150], [-62, 2476, 95], [96, 2628, 85], [142, 2810, 105], [22, 3020, 160], [-52, 3240, 210], [22, 3470, 200], [150, 3790, 170], [12, 4080, 140], [-96, 4290, 130], [74, 4510, 130], [-30, 4750, 160], [0, 5060, 0]], LONG);

/** Dunes that lie across the track, each on the straight between two bends: `n` of the crest there; how high it is on the track and away from it; how long its two sides are; how hard it throws the car up, 0 = one only feels it */
const DUNES: readonly (readonly [n: number, low: number, high: number, up: number, down: number, size: number])[] = [
  [215, 1.7, 4.5, 100, 62, 1.3], [445, 1.2, 3.2, 70, 50, 0], [685, 1.9, 4.0, 95, 60, 1.35], [925, 1.7, 3.6, 90, 58, 1.3], [1175, 1.4, 3.2, 80, 54, 0], [1408, 2.0, 4.6, 100, 60, 1.4], [1640, 1.2, 3.0, 80, 54, 0],
  [2390, 1.6, 3.6, 85, 54, 0], [2918, 2.0, 4.2, 95, 60, 1.35], [3580, 1.6, 4.0, 90, 58, 1.3], [4180, 2.1, 5.4, 105, 62, 1.4], [4400, 2.5, 6.0, 115, 64, 1.5], [4630, 2.9, 6.6, 125, 68, 1.6],
];
/** the great dune inside each bend: whoever cuts it goes over the top of it. x, n, half as long, half as wide, how high */
const HEADS: readonly (readonly [x: number, n: number, long: number, wide: number, tall: number])[] = [
  [30, 575, 100, 56, 5.2], [22, 808, 96, 58, 5.8], [-8, 1062, 98, 58, 6], [-10, 1500, 104, 64, 7], [150, 1700, 96, 62, 9], [76, 2300, 80, 54, 6.5], [150, 3240, 90, 60, 8], [4, 4292, 96, 58, 7.2], [-34, 4500, 88, 54, 7.6], [98, 4775, 88, 54, 7.5], [220, 900, 90, 60, 14], [-200, 1130, 90, 60, 15], [210, 4300, 90, 60, 17], [-190, 4560, 90, 60, 18],
];
/** soft sand: x, n, half its length along the way, half its width */
const SOFT: [x: number, n: number, long: number, wide: number][] = [
  [62, 470, 34, 14], [10, 640, 30, 16], [58, 760, 34, 14], [-24, 940, 34, 15], [40, 960, 26, 12], [36, 1160, 36, 14], [-40, 1330, 36, 16], [22, 1590, 40, 16], [-31, 1862, 62, 11], [-46, 2012, 62, 11], [-31, 2168, 62, 11], [40, 2400, 34, 14], [90, 2940, 40, 15], [-10, 3120, 44, 13], [40, 3330, 44, 14], [90, 3520, 40, 15], [-30, 3650, 34, 11], [-78, 3960, 40, 10], [60, 4200, 40, 17], [-40, 4400, 40, 16], [20, 4620, 44, 17], [-80, 4680, 40, 15],
];
/** stones: x, n, how many, how far apart they lie. Never close behind a crest, where somebody comes down: they lie on the side from which one comes, and are seen from afar */
const STONES: [x: number, n: number, many: number, spread: number][] = [[40, 640, 5, 9], [10, 880, 6, 10], [70, 1120, 5, 9], [-30, 1420, 6, 10], [40, 1640, 6, 10], [12, 1950, 3, 2.5], [18, 2090, 4, 3], [30, 2350, 5, 9], [80, 3060, 6, 10], [-90, 3420, 5, 9], [-96, 3700, 5, 7], [-30, 3900, 5, 6], [70, 4110, 6, 10], [30, 4380, 6, 11], [-20, 4640, 6, 10]];
/** tufts of hard grass, each on a little heap of sand: x, n, radius of the field */
const GRASS: [x: number, n: number, r: number][] = [[60, 60, 30], [-56, 120, 26], [-70, 420, 26], [170, 640, 28], [-130, 860, 28], [160, 1120, 28], [-160, 1420, 26], [30, 1450, 24], [-110, 1800, 28], [160, 2100, 28], [-120, 2420, 30], [30, 2560, 26], [180, 2720, 30], [190, 2900, 28], [-100, 3060, 26], [100, 3420, 28], [210, 3700, 28], [90, 4060, 28], [-150, 4200, 30], [130, 4580, 30], [-90, 4860, 32], [80, 4900, 30]];
/** the hills between the two ways of each fork: x, n, half its length, half its width, how high */
const ISLES = [[30, 2010, 118, 23, 10]] as const;
/** where the two divide and come together again, n: inside the bends before and behind it */
const PARTED = [[1700, 2352], [3400, 4262]] as const;
/** The first rough way winds round three drifts of soft sand: whoever goes straight on is stuck in each of them. The second goes through the eye of the needle, between the rocks at the foot of the Thumb. x, z, radius */
const SLALOM: Point[][] = [[[-50, -1860, 400], [-26, -2010, 330], [-52, -2170, 400]], [[-48, -3700, 420], [-66, -3830, 420], [-62, -4060, 420]]];
/** the dry river: it comes from the left behind and goes away to the right in front; one drives down into it, a good way along its bed, and up again. Its middle at x, how deep it is, half as wide as its bed */
const bedAt = (x: number): number => 2556 + 0.78 * x + 13 * dsin(x / 47), DEEP = 3.4, BED = 15;
/** the long dune one drives along on: from there to there, and so high. On its left the wind has blown it up slowly, on its right it falls away */
const RIDGE = [2950, 3080, 3350, 3500, 12] as const;
/** the table mountains one has just come past: x, n, half as long, half as wide, how high */
const BEHIND = [[-330, -760, 120, 75, 46], [330, -1130, 190, 90, 74], [-420, -1780, 150, 95, 62], [-760, -930, 260, 150, 96], [900, -1500, 330, 170, 120], [150, -2300, 300, 260, 110]] as const;
/** how high the lake lies */
const LAKE = 24;
/** the old lorry: x, n, which way it looks */
const LORRY = [-24, 1236, 0.5] as const;
/** tall rocks, far ahead, to aim for: the Thumb with its shoulder, and two smaller ones. x, n, how high, which way they look */
const THUMB = [-258, 3800] as const;
const CRAGS: [x: number, n: number, high: number, yaw: number][] = [[THUMB[0], THUMB[1], 285, 0.4], [THUMB[0] - 78, THUMB[1] - 16, 165, 2.1], [THUMB[0] + 140, THUMB[1] + 26, 122, 3.6], [THUMB[0] + 244, THUMB[1] - 6, 66, 5.2]];

/** how far one may stray, on each side */
const BAND = 125;
/** metres beyond the floor, below zero on it. On the outside of a bend the dunes begin to rise close by, so that it lies in a bowl of sand; on the inside farther away */
function beyond(x: number, n: number): number {
  const t = way().at(n), b = bent(way(), n), open = smoothstep(3380, 3520, n) * smoothstep(4180, 4060, n), left = lerp(76 - 34 * Math.max(0, b), 330, open), right = 76 - 34 * Math.max(0, -b), fork = smoothstep(1700, 1800, n) * smoothstep(2340, 2240, n);
  return Math.max(Math.min(t - left, lerp(1e3, -112, fork)) - x, x - (t + right));
}

function land(spec: StageSpec, N: Noise2, M: Noise2): (u: number, v: number) => number {
  void spec; const all = DUNES.map(([n, low, high, up, down]) => ({ n, low, high, up, down, x: way().at(n), skew: -aslant(way(), n), bow: 6 })); return (x, z) => {
    const n = -z, e = beyond(x, n), side = Math.abs(x);
    let h = 34 + 1.1 * N.at((n + 0.3 * x) / 78, x / 260) + 3 * N.fbm(x / 700, n / 700, 2) + 9 * smoothstep(330, 60, n) * smoothstep(-420, -60, n) - 6 * smoothstep(4560, 4960, n); // one starts from a rise, and sees all of it
    if (side < 520) { const fade = smoothstep(520, 300, side); for (const d of all) { if (Math.abs(n - d.n) > 420) continue; const o = x - d.x, t = n - d.n - d.skew * o - d.bow * (o / 100) ** 2 - 5 * N.at(x / 62, d.n); if (t > -d.up && t < d.down) h += fade * across(t, d.up, d.down) * lerp(d.low, d.high, smoothstep(14, 52, Math.abs(x - way().at(n)) + 5 * M.at(x / 40, d.n))) * (1 + 0.18 * M.at(x / 55, d.n + 9)); } }
    // the great dunes inside the bends: a long back, and a crest that has moved over to the side away from the wind
    for (const [ax, an, long, wide, tall] of HEADS) { const u = (n - an) / long, v = (x - ax) / wide; if (u * u + v * v < 1.9) { const q = Math.sqrt(u * u + v * v) + 0.10 * M.at(x / 31, n / 31), lee = v * (ax < way().at(an) ? 1 : -1) - 0.12 + 0.45 * u * u, k = smoothstep(1.22, 0.06, q); h += tall * k * (lee > 0 ? 1 - 0.5 * smoothstep(0, 0.6, lee) : 1); } }
    // the long dune one drives along on
    { const up = smoothstep(RIDGE[0], RIDGE[1], n) * smoothstep(RIDGE[3], RIDGE[2], n); if (up > 0) { const a = (x - way().at(n)) * 0.95; h += RIDGE[4] * up * (a < 0 ? smoothstep(-100, -5, a) : smoothstep(38, 5, a)); } }
    // the dry river
    { const d = Math.abs(n - bedAt(x)) * 0.77, near = smoothstep(30, 9, Math.abs(x - way().at(n)) * 0.8), bank = lerp(9, 30, near); if (d < BED + bank) h -= DEEP * smoothstep(BED + bank, BED, d) * (1 + 0.12 * N.at(x / 40, 7.7)) - 0.35 * smoothstep(6, 11, d) * smoothstep(17, 11, d); }
    // the hill in the fork: no way over it for anybody in a hurry, but nobody who strays onto its foot is thrown over
    for (const [ix, iN, along, wide, tall] of ISLES) { const u = (n - iN) / along, v = (x - ix) / wide, r = Math.sqrt(u * u + v * v) + 0.12 * M.at(x / 19, n / 19); if (r < 1.4) h += tall * smoothstep(1.25, 0.05, r) * (1 + 0.25 * N.at(n / 60, 4.4)); }
    // soft sand lies as a low drift, knee-high in its middle
    for (const [a, b, along, wide] of SOFT) { const r = ((x - a) / wide) ** 2 + ((n - b) / along) ** 2; if (r < 1.96) h += 0.28 * smoothstep(1.4, 0.0, Math.sqrt(r)); }
    // little heaps under the grass
    const tuft = field(GRASS, x, n, 0.25 * M.at(x / 11, n / 11)); if (tuft > 0) h += 0.42 * tuft * smoothstep(0.12, 0.5, M.at(x / 3.6 + 50, n / 3.6));
    // at the edges of the floor the dunes rise and lead everybody back; behind them they go on, one row after the other, higher and higher
    if (e > -34 && n < 5100 /* by then the lake has begun everywhere */) {
      const round = (v: number) => Math.sqrt(v * v + 0.008) /* out there the squares of the map are four metres wide: a sharper edge would get teeth */, long = round(N.at(x / 190 + 0.6 * M.at(x / 420, n / 420) + 20, n / 560)), ridge = 1 - saturate(long * 1.5); h += (14 + 5 * M.at(n / 130, x > way().at(n) ? 3.3 : 8.8)) * smoothstep(-34, 42, e) + smoothstep(18, 150, e) * 17 * ridge * ridge + smoothstep(150, 700, e) * (22 * (1 - saturate(round(M.at(x / 310, n / 640 + 40)) * 2.2)) + 8);
    }
    if (n > 2900 && n < 4800) {
      const tower = (a: number, b: number, wide: number, tall: number) => { const d = Math.sqrt((x - a) ** 2 + (n - b) ** 2) + 0.34 * wide * M.at(x / 75, n / 75); return 0.24 * tall * smoothstep(4.2 * wide, 0.7 * wide, d); };
      h += Math.max(tower(THUMB[0], THUMB[1], 46, 200), tower(THUMB[0] - 74, THUMB[1] - 20, 44, 130), tower(THUMB[0] + 140, THUMB[1] + 26, 17, 44), tower(THUMB[0] + 244, THUMB[1] - 6, 10, 26)); // the Thumb with its shoulder, and two smaller ones: their feet of rubble; the rock itself is drawn by src/gfx/desert
    } for (const [ax, an, long, wide, tall] of n < -300 ? BEHIND : []) { const u = (n - an) / long, v = (x - ax) / wide, q = Math.sqrt(u * u + v * v) + 0.13 * M.at(x / 60, n / 60); if (q < 1.8) h += tall * (0.28 * smoothstep(1.75, 1.0, q) + 0.42 * smoothstep(1.03, 0.90, q) + 0.30 * smoothstep(0.84, 0.72, q)); }
    const far = Math.sqrt(x * x + (n - 2200) ** 2); if (far > 3600 && n < 5000) {
      h += smoothstep(3600, 5600, far) * smoothstep(5000, 4000, n) * 120 * smoothstep(0.10, 0.17, N.fbm(x / 3300 + 4, n / 3300, 2) + 0.02 * M.at(x / 300, n / 300));
    }
    if (n > 4760) h = lerp(h, LAKE, smoothstep(5010 + 26 * M.at(x / 120, 4.4), 5065 + 26 * M.at(x / 120, 4.4), n)); // the lake of salt, white and flat to the end of the world
    return h;
  };
}
const edge = new Noise2(0x5a4d);
const soft = (x: number, z: number): number => drift(SOFT, edge, x, z);
const tufts = (x: number, z: number): number => { const n = -z; return saturate(0.95 * field(GRASS, x, n, 0.3 * edge.at(x / 11, n / 11)) * smoothstep(-0.1, 0.35, edge.at(x / 3.6 + 50, n / 3.6)) + 0.35 * smoothstep(-4, 30, beyond(x, n)) * smoothstep(0.25, 0.6, edge.at(x / 26, n / 26))); };

/** The rough side of a fork: from drift to drift, over one hump after the other */
const short = (i: 0 | 1) => (road: RoadData) => {
  const lane = paced(through(road, way().s(PARTED[i][0]) + RUN_UP, way().s(PARTED[i][1]) + RUN_UP, SLALOM[i]!, 1, 62, 200)), up = new Float32Array(lane.count);
  for (let q = 0; q < lane.count; q++) up[q] = [0.13, 0.2][i]! * smoothstep(70, 110, q) * smoothstep(60, 100, lane.count - q) * (0.5 - 0.5 * dcos(q * 6.2832 / 26)) * (0.75 + 0.5 * edge.at(q / 37, 2.2 + i)); return { ...lane, up };
};

const ROCKS = [one('boulder_granite_01', 1.0, 1.25, 0.25), one('boulder_granite_02', 0.7, 0.78, 0.16)];
const BUSH = [sp('thorn_scrub_01', 1, 0.6, 1.2, 0, 0.69, 0.04), sp('terra_grass_02', 2, 0.9, 1.7, 0, 0.42, 0.04), sp('oatgrass_02', 1, 0.6, 0.95, 0, 1.3, 0.05)];

/** What lies out in the open is put down on purpose, and out there it is solid: elsewhere things are only so within 25 metres of the road */
function dress(k: Kit, when: 'first' | 'last'): void {
  if (when === 'last') return; const { rng } = k, { free, stand, put, heap, lies, rock, posts } = setter(k);
  // nothing solid hides behind a crest: whoever comes sees it seventy metres before
  const seen = (x: number, n: number, side: number) => { const g = k.ground, eye = g.height(x + side, -n + 70) + 1.25, top = g.height(x, -n) + 1; for (let q = 1; q < 68; q++) if (g.height(x + side * (1 - q / 70), -n + 70 - q) > eye + (top - 0.35 - eye) * q / 70) return false; return true; };
  for (const [x, n, many, spread] of STONES) if ([-18, 0, 18].every(side => seen(x, n, side))) heap(ROCKS, x, n, many, spread);
  for (const [x, n, r] of GRASS) for (let t = 0; t < r * 5; t++) { const a = rng.range(0, 6.2832), q = r * Math.sqrt(rng.next()), X = x + dcos(a) * q, N = n - dsin(a) * q; if (tufts(X, -N) > 0.5 && free(X, N, 0)) stand(rng.weighted(BUSH, s => s.weight), X, N, rng.range(0.7, 1.25), false); }
  for (const [a, b] of ISLES) for (const [n, size, i] of [[-100, 0.9, 2], [-28, 1.35, 1], [28, 1.1, 0], [98, 0.95, 2]] as const) rock(KOPJES[i]!, a + rng.range(-4, 4), b + n, size, 0.9); // bare rock on the back of the hill in the fork
  lies('lorry', ...LORRY, 2.6, 1.15, 1.9); posts(100); for (const [x, n, high, yaw] of CRAGS) { put('crag', x, n, yaw, { n: high }); k.out.circle(x, -n, high * 0.2, 400, Hit.Rock); }
  { const p = k.at(-6, 0), m = new Mason(k); pump(m, { x: p.x, n: -p.z, yaw: p.psi, up: k.ground.height(p.x + 17, p.z) });
    // at the foot of the Thumb, between the two ways, somebody has pitched black tents under palms, and lights a fire for tea
    for (const [x, n, yaw, size] of [[56, 3766, 0.4, 1], [42, 3799, 1.2, 0.9], [69, 3823, -0.3, 1.1], [36, 3841, 0.7, 0.8]] as const) { m.put(x, n, yaw, 7 * size, 1.3, 9 * size, { stuff: 'cloth', tone: 0.12, solid: true }); m.put(x, n, yaw, 8.4 * size, 1.5, 10 * size, { shape: 'hip', stuff: 'wood', tone: 0.05, up: 1.25, solid: false }); m.put(x, n, yaw, 0.12, 3.4, 0.12, { stuff: 'wood', tone: 0.6, solid: false }); }
    for (let t = 0; t < 17; t++) { const x = rng.range(14, 84), n = rng.range(3741, 3861); if (free(x, n, 14)) palm(m, x, n, rng.range(6, 11), rng); } jars(m, 62, 3791, rng, 4); m.put(60, 3807, 0, 1, 0.3, 1, { shape: 'cone', stuff: 'wood', tone: 0.1, solid: false }); m.put(60, 3807, 0, 0.5, 0.5, 0.5, { shape: 'cone', stuff: 'lamp', tone: 0.45, up: 0.15, solid: false });
    { const path: number[] = []; for (let q = 0; q <= 18; q += 2) path.push(88, k.ground.height(88, -(3776 + q)), -(3776 + q)); k.props.push({ type: 'crowd', x: 88, y: k.ground.height(88, -3785), z: -3785, yaw: -Math.PI / 2, s: way().s(3785), d: -62, path, n: 11, seed: 4 }); } m.done(); }
}

export const dunes: Later = {
  params: country({ onward: 0.84, grip: 7 }),
  species: { spruce: [], pine: [], broad: [], young: [], open: [], skirt: [], bush: BUSH, fern: [], heath: [], stump: [], log: [], stick: [], rock: ROCKS }, kinds: KOPJES.map(q => q.kind),
  roads: [{ id: 'dunes-1', name: 'First Dunes', look: 'dunes_low', seed: 27, length: LONG, difficulty: 0.3 }],
  looks: ['dunes_low'], names: [['First'], ['Dunes']], gap: ' ',
  sheer: 'exact', land, wood: () => 0,
  drawn: { route: () => way().route, half: () => 3.4, crests: () => [], splits: () => [Math.round(LONG / 3), Math.round(LONG * 2 / 3)], names: () => [[0, 'The dunes'], [way().s(480), 'The great dunes'], [way().s(2380), 'The dry river'], [way().s(2960), 'The long ridge'], [way().s(3560), 'The Thumb'], [way().s(4120), 'The last dunes']], track: () => false, park: () => false },
  open: { plan: { earth: Surface.Dirt, damp: 0 }, forks: () => ([0, 1] as const).map(i => ({ from: way().s(PARTED[i][0]), to: way().s(PARTED[i][1]), half: 3.2, lane: short(i) })), jumps: () => DUNES.filter(d => d[5]).map(d => [way().s(d[0]), d[5]]), wide: () => [BAND, BAND], soft, tufts },
  dress,
};
