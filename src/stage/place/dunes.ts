import { Hit, Surface, type PropPlacement, type RoadData, type StageSpec } from '../../contracts.ts';
import { clamp, lerp, saturate, smoothstep } from '../../shared/mathx.ts';
import { Noise2 } from '../../shared/noise.ts';
import { paced, through } from '../circuit.ts';
import { dcos, dsin } from '../dmath.ts';
import { sp, type Species } from '../kinds.ts';
import { way, type Point } from '../lap.ts';
import type { Later } from '../places.ts';
import type { Kit } from '../props.ts';
import { RUN_UP, traceRoute } from '../route.ts';
import { KOPJES } from './safari.ts';

/**
 * A TRIAL PIECE, step 1 of docs/DUST-RUN.md: two kilometres of open desert with one fork, to find out whether that is fun. In no menu, no list, no cup (`UNFINISHED`).
 * Everything here is drawn by hand on a map: x metres to the east, n metres to the north, which is the way we go. A faint track swings from side to side through the low places
 * between the heads of the dunes and is always clear; the straight line across is shorter, and in it lie the crests, soft sand, stones and an old lorry.
 */
/** metres of track: so many that the map keeps its scale (`way`), for the dunes lie where it says */
const LONG = 2161;
/** the track: x, n, radius of the bend there */
const TRACK: Point[] = [[0, -1010, 0], [86, -790, 215], [-88, -490, 215], [126, -90, 215], [-88, 310, 215], [76, 610, 215], [-22, 1010, 0]].map(([x, n, r]) => [x!, -n!, r!]);

/** A dune that lies across the way we go. `n`: its crest, there where the track goes over it (`x`); skew and bow: how the crest runs from there; low and high: how tall it is at the track and away from it; up and down: how long its two sides are */
interface Dune { n: number; x: number; skew: number; bow: number; low: number; high: number; from: number; to: number; up: number; down: number }
const dune = (n: number, x: number, low: number, high: number, up: number, down: number, skew = 0, bow = 0, from = 14, to = 52): Dune => ({ n, x, low, high, up, down, skew, bow, from, to });
const DUNES: Dune[] = [
  dune(-775, 50, 1.2, 4.0, 95, 58, 0.16, 10), dune(-668, 16, 0.9, 1.5, 60, 48, -0.3), dune(-470, -52, 1.4, 5.2, 110, 60, -0.18, 12), dune(-300, 10, 1.0, 0.7, 60, 46, 0.25),
  dune(-120, 97, 1.5, 2.6, 100, 60, 0.1, 2), dune(60, 40, 0.8, 1.2, 62, 46, -0.2), dune(305, -52, 1.4, 5.0, 105, 58, -0.15, 10), dune(450, -11, 0.9, 1.6, 60, 46, 0.3), dune(615, 50, 1.6, 6.2, 125, 66, 0.14, 12), dune(850, 12, 2.2, 2.8, 90, 60, 0.05),
];
/** where the track goes over the edge of a dune and everybody flies: n, how hard. Each on the straight between two bends, or on the last one, and behind it one sees where one comes down */
const JUMPS: [n: number, size: number][] = [[-668, 1.25], [450, 1.25], [853, 1.5]];
/** soft sand: x, n, half its length along the way, half its width */
const SOFT: [x: number, n: number, long: number, wide: number][] = [
  [-16, -706, 34, 20], [36, -556, 32, 13], [4, -392, 34, 15], [-46, -290, 58, 10], [-31, -110, 58, 10], [-46, 72, 58, 10], [32, 225, 32, 15], [4, 392, 38, 23], [2, 714, 42, 27], [-30, 838, 38, 15], [44, 905, 30, 13],
];
/** stones: x, n, how many, how far apart they lie. Never close behind a crest, where somebody comes down: they lie on the side from which one comes, and are seen from afar */
const STONES: [x: number, n: number, many: number, spread: number][] = [[20, -553, 6, 10], [38, -512, 5, 9], [-44, 520, 5, 9], [36, 532, 6, 11], [-34, 566, 5, 8], [30, 806, 6, 10], [-28, -152, 3, 2.5], [-49, 78, 3, 2.5]];
/** tufts of hard grass, each on a little heap of sand: x, n, radius of the field */
const GRASS: [x: number, n: number, r: number][] = [[48, -640, 24], [-78, -330, 20], [66, 90, 28], [36, 440, 22], [-52, 700, 30], [30, 800, 22], [70, -930, 30], [-50, -900, 26], [-60, 930, 30]];
/** the hill between the two ways of the fork: x, n, half its length, half its width, how high */
const ISLE = [30, -90, 130, 29, 10] as const;
/** where the two divide and come together again, n: inside the bends before and behind it, where the track points nearly north. So the rough way goes straight on, and the smooth one round the hill */
const PARTED = [-438, 262] as const;
/** the rough way winds round three drifts of soft sand: whoever goes straight on is stuck in each of them. x, z, radius */
const SLALOM: Point[] = [[-29, 290, 900], [-47, 110, 900], [-29, -70, 900]];
const FORK = { from: 0, to: 0 };
/** the old lorry: x, n, which way it looks */
const LORRY = [-14, 512, 0.5] as const;
/** a single tall rock, far ahead, to aim for */
const THUMB = [-190, 2950] as const;

interface Trail { route: ReturnType<typeof way>['route']; x: Float32Array; z: Float32Array; /** x of the track at every metre to the north, from FROM on */ at: Float32Array; /** and the metre of the road */ s: Float32Array }
const FROM = -1400, REACH = 2800;
let made: Trail | null = null;
function trail(): Trail {
  if (made) return made; const { route } = way(TRACK, LONG), line = traceRoute(route), at = new Float32Array(REACH), s = new Float32Array(REACH); let i = 0;
  for (let q = 0; q < REACH; q++) { const z = -(FROM + q); while (i < line.count - 1 && line.z[i]! > z) i++; at[q] = line.x[i]!; s[q] = i - RUN_UP; }
  FORK.from = Math.round(s[PARTED[0] - FROM]!); FORK.to = Math.round(s[PARTED[1] - FROM]!); return made = { route, x: line.x, z: line.z, at, s };
}
const trackAt = (n: number): number => { const { at } = trail(), q = clamp(n - FROM, 0, REACH - 1.001), i = q | 0; return lerp(at[i]!, at[i + 1]!, q - i); };
/** how far one may stray, on each side */
const BAND = 88;
/** and how far away the dunes begin to rise: where the track swings out, farther on the inside than on the outside, so that the floor between them lies nearly straight */
const floorAt = (x: number): [number, number] => { const t = clamp(x / 50, -1, 1); return [75 + 13 * t, 75 - 13 * t]; };
/** metres beyond the floor, below zero on it */
function beyond(x: number, n: number): number {
  const t = trackAt(n), [l, r] = floorAt(t), left = Math.min(t - l, lerp(-34, -106, smoothstep(-480, -400, n) * smoothstep(300, 220, n))); return Math.max(left - x, x - t - r);
}

/** the shape of a dune along the way: a long slope towards the wind, a crest, a short side behind it */
const across = (t: number, up: number, down: number) => { if (t <= -up || t >= down) return 0; if (t < 0) { const q = 1 + t / up; return q * q * (1.35 - 0.35 * q); } const q = 1 - t / down; return q * q; };
const field = (list: readonly (readonly number[])[], x: number, n: number, ragged: number): number => { let most = 0; for (const [a, b, r] of list) { const d = Math.sqrt((x - a!) ** 2 + (n - b!) ** 2) / r!; if (d < 1.3) most = Math.max(most, smoothstep(1.05, 0.5, d + ragged)); } return most; };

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
      const tower = (a: number, b: number, wide: number, tall: number) => { const d = Math.sqrt((x - a) ** 2 + (n - b) ** 2) + 0.34 * wide * M.at(x / 75, n / 75); return 0.2 * tall * smoothstep(4.2 * wide, wide, d) + tall * (0.62 * smoothstep(1.28 * wide, 0.98 * wide, d) + 0.38 * smoothstep(0.86 * wide, 0.5 * wide, d)); };
      h += Math.max(tower(THUMB[0], THUMB[1], 70, 262), tower(THUMB[0] - 74, THUMB[1] - 20, 62, 158), tower(THUMB[0] + 150, THUMB[1] + 40, 46, 118), tower(THUMB[0] + 236, THUMB[1], 30, 62)); // the Thumb with its shoulder, and two smaller ones: feet of rubble, shafts of bare rock
      h += smoothstep(3000, 5200, far) * 120 * smoothstep(0.10, 0.17, N.fbm(x / 3300 + 4, n / 3300, 2) + 0.02 * M.at(x / 300, n / 300));
    }
    return h;
  };
}
const edge = new Noise2(0x5a4d);
const soft = (x: number, z: number): number => { let most = 0; for (const [a, b, long, wide] of SOFT) { const u = (x - a) / wide, v = (-z - b) / long, r = u * u + v * v; if (r < 2.4) most = Math.max(most, smoothstep(1.25, 0.75, Math.sqrt(r) + 0.34 * edge.at(x / 11, z / 34) + 0.10 * edge.at(x / 3.6, z / 9))); } return most; };
const tufts = (x: number, z: number): number => { const n = -z; return saturate(0.95 * field(GRASS, x, n, 0.3 * edge.at(x / 11, n / 11)) * smoothstep(-0.1, 0.35, edge.at(x / 3.6 + 50, n / 3.6)) + 0.35 * smoothstep(-4, 30, beyond(x, n)) * smoothstep(0.25, 0.6, edge.at(x / 26, n / 26))); };

/** The rough side of the fork: from drift to drift, over one hump after the other */
function short(road: RoadData) {
  trail(); const lane = paced(through(road, FORK.from + RUN_UP, FORK.to + RUN_UP, SLALOM, 1, 62, 330)), up = new Float32Array(lane.count);
  for (let q = 0; q < lane.count; q++) up[q] = 0.2 * smoothstep(70, 110, q) * smoothstep(60, 100, lane.count - q) * (0.5 - 0.5 * dcos(q * 6.2832 / 26)) * (0.75 + 0.5 * edge.at(q / 37, 2.2)); return { ...lane, up };
}

const one = (kind: string, radius: number, height: number, sink: number): Species => ({ ...sp(kind, 1, 1, 1, radius, height), sink });
const ROCKS = [one('boulder_granite_01', 1.0, 1.25, 0.25), one('boulder_granite_02', 0.7, 0.78, 0.16)];
const BUSH = [sp('thorn_scrub_01', 1, 0.6, 1.2, 0, 0.69, 0.04), sp('terra_grass_02', 2, 0.9, 1.7, 0, 0.42, 0.04), sp('oatgrass_02', 1, 0.6, 0.95, 0, 1.3, 0.05)];

/** What lies out in the open is put down on purpose, and out there it is solid: elsewhere things are only so within 25 metres of the road */
function dress(k: Kit, when: 'first' | 'last'): void {
  if (when === 'last') return; const { rng, out, ground, zones, props } = k;
  const free = (x: number, n: number, r: number) => k.clearOf(x, -n) > r + 5 && !k.onBranch(x, -n, r + 4), stand = (q: Species, x: number, z: number, scale: number, solid: boolean) => { const y = ground.height(x, z) - (q.sink ?? 0.04) * scale; out.add(q, x, y, z, rng.next() * 6.2832, scale, (rng.next() - 0.5) * 2 * q.lean, (rng.next() - 0.5) * 2 * q.lean, rng.next()); if (solid) { out.circle(x, z, q.radius * scale * 0.88, y + q.height * scale * 0.9, Hit.Rock); zones.push({ x, z, r: q.radius * scale + 1 }); } };
  const put = (type: string, x: number, n: number, yaw: number, more: Partial<PropPlacement> = {}) => { const p: PropPlacement = { type, x, y: ground.height(x, -n), z: -n, yaw, s: 0, d: 0, seed: rng.int(0, 65535), ...more }; props.push(p); return p; };
  for (const [x, n, many, spread] of STONES) for (let i = 0, t = 0; i < many && t < 60; t++) { const a = rng.range(0, 6.2832), r = spread * Math.sqrt(rng.next()), X = x + dcos(a) * r, Z = -n + dsin(a) * r, q = rng.pick(ROCKS), size = i ? rng.range(0.5, 0.95) : rng.range(1.15, 1.5); if (!free(X, -Z, q.radius * size)) continue; stand(q, X, Z, size, true); i++; }
  for (const [x, n, r] of GRASS) for (let t = 0; t < r * 5; t++) { const a = rng.range(0, 6.2832), q = r * Math.sqrt(rng.next()), X = x + dcos(a) * q, Z = -n + dsin(a) * q; if (tufts(X, Z) > 0.5 && free(X, -Z, 0)) stand(rng.weighted(BUSH, s => s.weight), X, Z, rng.range(0.7, 1.3), false); }
  // bare rock on the back of the hill in the fork
  for (const [n, size, i] of [[-190, 0.9, 2], [-118, 1.35, 1], [-62, 1.1, 0], [8, 0.95, 2]] as const) {
    const q = KOPJES[i]!, x = ISLE[0] + rng.range(-4, 4), yaw = rng.range(0, 6.2832), c = dcos(yaw), s = dsin(yaw), y = ground.height(x, -n) - 0.9 * size; out.add(one(q.kind, 1, q.high, 0), x, y, -n, yaw, size, 0, 0, rng.next()); zones.push({ x, z: -n, r: q.reach * size });
    for (const [bx, bz, r, top] of q.blocks) if (top * size > 0.9) out.circle(x + (bx * c + bz * s) * size, -n + (-bx * s + bz * c) * size, r * size * 0.93, y + top * size, Hit.Rock);
  }
  { const [x, n, yaw] = LORRY, p = put('lorry', x, n, yaw), hx = -dsin(yaw) * 2.6, hz = -dcos(yaw) * 2.6; out.segment(x - hx, -n - hz, x + hx, -n + hz, 1.15, p.y + 1.9, Hit.Building); zones.push({ x, z: -n, r: 5 }); }
  // tall posts with flags along the track, on the outside of its bends, where one looks; and one on each side where it divides
  const post = (s: number, d: number) => { const p = k.at(s, d); props.push({ type: 'post', x: p.x, y: p.y, z: p.z, yaw: p.psi, s, d, seed: rng.int(0, 65535) }); out.circle(p.x, p.z, 0.05, p.y + 4, Hit.Pole); zones.push({ x: p.x, z: p.z, r: 1 }); };
  for (let s = 100; s < k.L - 40; s += 100) { const side = k.track.road.k[k.ix(s)]! >= 0 ? 1 : -1; post(s, side * (k.half(s, side) + 3.6)); }
  const lane = k.carver.plan.branches.find(b => b.to !== undefined); if (lane) for (let q = 60; q < lane.count - 40; q += 100) { const x = lane.x[q]! - dcos(lane.psi[q]!) * (lane.half + 3.6), z = lane.z[q]! + dsin(lane.psi[q]!) * (lane.half + 3.6); put('post', x, -z, lane.psi[q]!); out.circle(x, z, 0.05, ground.height(x, z) + 4, Hit.Pole); }
}

export const dunes: Later = {
  params: {
    tarmac: false, snow: false, surface: Surface.Dirt, half: [3.4, 3.4], grip: 7, topSpeed: 54, maxGrade: 0.16, ditch: 0, cutSlope: 0.42, fillSlope: 0.34,
    rough: 0.3, wild: 0.14, wet: 0, puddles: 0, steepest: 0.7, droplets: 0, dropStrength: 0, forest: 0, density: 0.001, jumps: 0,
    like: 'terra',
    sections: () => ({ fast: 1 }), setPieces: ['crest'],
    lively: 0, steepWant: 0, crests: 0.9, relief: 14, rolling: 0.03, kmh: [130, 130], apart: 34,
    bend: [0, 1, 0, 1], aside: 0, wide: 0, fall: 0, knolls: [0, 1], pull: 0, smooth: 0, fine: [0, 97], gullies: 0, bumpy: 0, bluff: 0, burns: 0,
    block: 400, edge: [60, 0.2], treeline: () => 1e6, skirts: 0, lush: 0, stones: 0, homes: 0,
  },
  species: { spruce: [], pine: [], broad: [], young: [], open: [], skirt: [], bush: BUSH, fern: [], heath: [], stump: [], log: [], stick: [], rock: ROCKS }, kinds: KOPJES.map(q => q.kind),
  roads: [{ id: 'dunes-1', name: 'Dust Run trial', look: 'dunes_low', seed: 27, length: LONG, difficulty: 0.3 }],
  looks: ['dunes_low'], names: [['First'], ['Dunes']], gap: ' ',
  sheer: 'exact', land, wood: () => 0,
  drawn: { route: () => trail().route, half: () => 3.4, crests: () => [], splits: () => [Math.round(LONG / 3), Math.round(LONG * 2 / 3)], names: () => [[0, 'The dunes']], track: () => false, park: () => false },
  open: { plan: { get joker() { trail(); return { ...FORK, out: -1, ease: 80, half: 3.2 }; }, earth: Surface.Dirt, damp: 0 }, joker: short, jumps: () => JUMPS.map(([n, size]) => [trail().s[n - FROM]!, size]), wide: () => [BAND, BAND], soft, tufts },
  dress,
};
