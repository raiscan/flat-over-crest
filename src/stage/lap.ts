import { dcos, dsin, datan2, dlog, wrap } from './dmath.ts';
import type { StageSpec } from '../contracts.ts';
import { clamp, lerp, saturate, smoothstep } from '../shared/mathx.ts';
import { Noise2 } from '../shared/noise.ts';
import { Rng } from '../shared/rng.ts';
import { Coast, ISLANDS } from './coast.ts';
import { Grid } from './grid.ts';
import { RUN_OUT, RUN_UP, corner, type Feature, type Route, type Seg } from './route.ts';

/**
 * Once round the island: the only road that no dice have found. It is drawn here by hand, as engineers draw one: points where two straights meet, and how wide the bend
 * between them is. Everything else follows from it. x to the east, z to the south, metres before the whole map is brought to exactly 25 kilometres.
 */
export const LAP = 25000;
/** x, z, radius of the bend there; the rest is told by `wind` */ export type Point = [x: number, z: number, radius: number];
/** what a stretch of the lap is like: walls and hedges, houses, wood; metres from the edge of the road to its wall, left and right (0 = none), and how high; half the width of the road */
export interface Stretch { name: string; /** what stands beside the road */ sides: 'town' | 'walls' | 'village' | 'wood' | 'bank' | 'shore' | 'avenue' | 'mountain' | 'bare'; near: [left: number, right: number]; tall: number; half: number; /** how closely trees stand in the land round it, 0..1 */ trees: number; s0: number; s1: number }
type Plan = Omit<Stretch, 's0' | 's1'> & { points: Point[]; /** a road that winds on its way from the point before to the first of these: metres between two bends, how far they swing, their radius */ wind?: [every: number, swing: number, low: number, high: number, seed: number] };

const START: [number, number] = [1900, 3500];
const PLAN: Plan[] = [
  { name: 'Station Road', sides: 'town', near: [0.9, 0.9], tall: 1.1, half: 4, trees: 0.12, points: [[1000, 3490, 260]] },
  { name: 'The Drop', sides: 'town', near: [1.1, 1.1], tall: 1.1, half: 3.6, trees: 0.05, points: [[420, 3330, 55], [330, 3080, 70]] },
  { name: 'Long Meadow', sides: 'walls', near: [0.68, 0.68], tall: 1.4, half: 2.9, trees: 0.16, wind: [225, 26, 260, 500, 3], points: [[-100, 2990, 90], [-1950, 3080, 130]] },
  { name: 'Hollybank', sides: 'village', near: [0.72, 0.72], tall: 1.25, half: 3, trees: 0.14, points: [[-2250, 2930, 95], [-2480, 2960, 62], [-2620, 2700, 95]] },
  { name: 'Fern Glen', sides: 'wood', near: [0.68, 0.68], tall: 1.25, half: 2.85, trees: 0.95, wind: [142, 21, 85, 210, 8], points: [[-2480, 560, 170]] },
  { name: 'Lark Hill', sides: 'bank', near: [0.75, 0.75], tall: 0.95, half: 3.15, trees: 0.04, points: [[-2800, 300, 200], [-3180, -60, 260]] },
  { name: 'The Long Mile', sides: 'walls', near: [0.74, 0.74], tall: 1.25, half: 3.0, trees: 0.02, wind: [340, 10, 800, 1300, 5], points: [[-3420, -2420, 170]] },
  { name: 'Kirk Sands', sides: 'shore', near: [0.68, 0.75], tall: 0.8, half: 3.1, trees: 0.02, points: [[-3130, -3010, 420], [-2760, -3370, 700], [-2350, -3830, 260]] },
  { name: 'Duck Bridge', sides: 'village', near: [0.66, 0.66], tall: 1.1, half: 2.9, trees: 0.12, points: [[-2080, -3980, 62], [-1870, -3900, 52], [-1640, -4010, 95]] },
  { name: 'Elm Avenue', sides: 'avenue', near: [0.68, 0.68], tall: 1.35, half: 2.9, trees: 0.35, wind: [290, 18, 480, 860, 12], points: [[330, -3930, 220]] },
  { name: 'Northport', sides: 'town', near: [1, 1], tall: 1.1, half: 3.4, trees: 0.03, points: [[700, -4010, 47], [760, -3800, 27], [1010, -3760, 23], [1060, -3960, 29], [1380, -3870, 54], [1520, -3600, 88]] },
  { name: "Shepherd's Climb", sides: 'mountain', near: [0.8, 1.4], tall: 1.1, half: 3.1, trees: 0.05, wind: [205, 30, 75, 190, 21], points: [[1640, -3130, 17], [1290, -3330, 75], [980, -3120, 90], [900, -1300, 260]] },
  { name: 'The Tops', sides: 'bare', near: [0, 0], tall: 0, half: 3.6, trees: 0, wind: [390, 34, 330, 720, 30], points: [[420, 1350, 300]] },
  { name: 'The Plunge', sides: 'mountain', near: [0.85, 0.85], tall: 1.1, half: 3.5, trees: 0.0, wind: [430, 25, 420, 900, 41], points: [[1900, 2720, 72]] },
  { name: 'Home Fields', sides: 'walls', near: [0.72, 0.72], tall: 1.4, half: 3, trees: 0.30, points: [[2080, 3000, 130], [2480, 3080, 70], [2640, 3420, 18], [2330, 3500, 160]] },
];
/** which of the points in a winding stretch the winding leads to: the longest way of each */
const straightest = (list: Point[], from: [number, number]) => { let best = 0, far = 0, [x, z] = from; list.forEach((p, i) => { const d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d > far) { far = d; best = i; } [x, z] = p; }); return best; };

export interface Lap { route: Route; stretches: Stretch[]; /** the scale of the map */ k: number; /** the middle of the road every 16 m, for whoever wants to know how far away it is */ x: Float64Array; z: Float64Array; /** where the bridge is */ bridge: number; /** crests on which the car goes light: middle, half length, height */ crests: [number, number, number][] }

/** one bend between two straights: how much of them it takes, for the bend as `corner` makes it */
export function tangent(segs: Seg[], angle: number): number {
  let x = 0, z = 0, a = 0; for (const g of segs) { const n = Math.max(1, Math.round(g.len / 0.5)), d = g.len / n; for (let i = 0; i < n; i++) { const k = g.k0 + (g.k1 - g.k0) * (i + 0.5) / n, m = a + k * d * 0.5; x += dsin(m) * d; z += dcos(m) * d; a += k * d; } }
  return z - Math.abs(x) * dcos(angle) / dsin(angle);
}

/** A road that comes back to where it began: every point is a bend, `start` lies on the straight from the last point to the first, at least 90 m after that bend. The map is made larger or smaller until the lap is as long as it should be (`k`); `ends` = the middle of every bend, before that */
export function ring(all: readonly Point[], start: readonly [number, number], length: number): { n: number; k: number; round: Seg[]; psi: number; ends: number[]; route: Route } {
  // every point is a bend; what is too wide for the straights beside it becomes narrower
  const n = all.length, P = (i: number) => all[(i + n) % n], gap = (i: number) => { const a = P(i), b = P(i + 1); return Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2); }, head = (i: number) => { const a = P(i), b = P(i + 1); return datan2(-(b[0] - a[0]), -(b[1] - a[1])); };
  const bends = all.map((q, i) => { const turn = wrap(head(i) - head(i - 1)), angle = Math.abs(turn), room = 0.485 * Math.min(gap(i - 1), gap(i)); let R = q[2], segs = corner(R, angle, turn > 0 ? 1 : -1), t = tangent(segs, angle); for (let k = 0; k < 40 && t > room; k++) { R *= 0.93; segs = corner(R, angle, turn > 0 ? 1 : -1); t = tangent(segs, angle); } return { segs, t, R, turn }; });
  // from the starting line, which lies on the straight from the last point to the first
  const lead = Math.sqrt((all[0][0] - start[0]) ** 2 + (all[0][1] - start[1]) ** 2), segs: Seg[] = [], features: Feature[] = [], ends: number[] = []; let s = 0; const put = (g: Seg) => { if (g.len > 1e-6) { segs.push(g); s += g.len; } };
  all.forEach((_, i) => { put({ len: (i ? gap(i - 1) - bends[i - 1].t : lead) - bends[i].t, k0: 0, k1: 0 }); const a = s; for (const g of bends[i].segs) put(g); features.push({ section: 'flow', s0: a, s1: s, dir: Math.sign(bends[i].turn), radius: bends[i].R, angle: Math.abs(bends[i].turn) }); ends.push((a + s) / 2); });
  put({ len: gap(n - 1) - lead - bends[n - 1].t, k0: 0, k1: 0 });
  // the whole map a little larger or smaller, so that the lap is as long as it says
  const k = length / s, big = (g: Seg): Seg => ({ len: g.len * k, k0: g.k0 / k, k1: g.k1 / k }), round = segs.map(big), before: Seg[] = [], after: Seg[] = []; let need = RUN_UP;
  for (let i = round.length - 1; need > 1e-6; i--) { const g = round[i], len = Math.min(need, g.len), from = (g.len - len) / g.len; before.unshift({ len, k0: g.k0 + (g.k1 - g.k0) * from, k1: g.k1 }); need -= len; } need = RUN_OUT + 20;
  for (let i = 0; need > 1e-6; i++) { const g = round[i], len = Math.min(need, g.len); after.push({ len, k0: g.k0, k1: g.k0 + (g.k1 - g.k0) * len / g.len }); need -= len; }
  // where the road is 90 m before the line: back along the last straight, which is longer than that
  const psi = head(n - 1), x0 = start[0] * k + dsin(psi) * RUN_UP, z0 = start[1] * k + dcos(psi) * RUN_UP;
  return { n, k, round, psi, ends, route: { x: x0, z: z0, psi, segs: [...before, ...round, ...after], features: features.map(f => ({ ...f, s0: f.s0 * k, s1: f.s1 * k, radius: f.radius * k })), cost: 0, length } };
}

/** A road in open country, from the first of these points to the last, with a bend at each of the others; before the start and behind the finish it goes straight on. The map is made a little larger or smaller, as in `ring` */
export function way(all: readonly Point[], length: number): { k: number; route: Route } {
  const n = all.length, gap = (i: number) => Math.sqrt((all[i + 1][0] - all[i][0]) ** 2 + (all[i + 1][1] - all[i][1]) ** 2), head = (i: number) => datan2(-(all[i + 1][0] - all[i][0]), -(all[i + 1][1] - all[i][1])), segs: Seg[] = [], features: Feature[] = []; let s = 0, left = gap(0);
  const put = (g: Seg) => { segs.push(g); s += g.len; };
  for (let i = 1; i < n - 1; i++) { const turn = wrap(head(i) - head(i - 1)), bend = corner(all[i][2], Math.abs(turn), turn > 0 ? 1 : -1), t = tangent(bend, Math.abs(turn)); if (left < t || gap(i) < t) throw new Error(`no room for the bend at ${all[i]}`); put({ len: left - t, k0: 0, k1: 0 }); const a = s; for (const g of bend) put(g); features.push({ section: 'flow', s0: a, s1: s, dir: Math.sign(turn), radius: all[i][2], angle: Math.abs(turn) }); left = gap(i) - t; }
  put({ len: left, k0: 0, k1: 0 }); const k = length / s, psi = head(0), straight = (len: number): Seg => ({ len, k0: 0, k1: 0 });
  return { k, route: { x: all[0][0] * k + dsin(psi) * RUN_UP, z: all[0][1] * k + dcos(psi) * RUN_UP, psi, segs: [straight(RUN_UP), ...segs.map(g => ({ len: g.len * k, k0: g.k0 / k, k1: g.k1 / k })), straight(RUN_OUT + 20)], features: features.map(f => ({ ...f, s0: f.s0 * k, s1: f.s1 * k, radius: f.radius * k })), cost: 0, length } };
}

let made: Lap | null = null;
export function lap(): Lap {
  if (made) return made; const all: (Point & { stretch?: number })[] = [], owner: number[] = []; let last: [number, number] = START;
  PLAN.forEach((p, i) => {
    const long = p.wind ? straightest(p.points, last) : -1; p.points.forEach((q, j) => {
      if (j === long) { const [every, swing, low, high, seed] = p.wind!, rng = new Rng(seed, 25), dx = q[0] - last[0], dz = q[1] - last[1], far = Math.sqrt(dx * dx + dz * dz), n = Math.round(far / every); let hand = rng.chance(0.5) ? 1 : -1;
        for (let t = 1; t < n; t++) { const f = (t + rng.range(-0.16, 0.16)) / n, o = hand * swing * rng.range(0.55, 1.35); all.push([last[0] + dx * f - dz / far * o, last[1] + dz * f + dx / far * o, rng.range(low, high)]); owner.push(i); hand = rng.chance(0.84) ? -hand : hand; } }
      all.push(q); owner.push(i); last = [q[0], q[1]];
    });
  });
  const { n, k, round, psi, ends, route } = ring(all, START, LAP);
  const stretches: Stretch[] = PLAN.map(({ points: _, wind: __, ...p }, i) => { const a = owner.indexOf(i), b = owner.lastIndexOf(i); return { ...p, s0: a ? ends[a - 1] * k : 0, s1: b === n - 1 ? LAP : ends[b] * k }; });
  const count = Math.floor(LAP / 16), x = new Float64Array(count), z = new Float64Array(count); { let X = START[0] * k, Z = START[1] * k, A = psi, q = 0, at = 0; for (let i = 0; i < LAP; i++) { if (i % 16 === 0 && i / 16 < count) { x[i / 16] = X; z[i / 16] = Z; } while (q < round.length - 1 && at + 0.5 >= round[q].len) { at -= round[q].len; q++; } const g = round[q], c = g.k0 + (g.k1 - g.k0) * saturate((at + 0.5) / g.len), m = A + c * 0.5; X -= dsin(m); Z -= dcos(m); A += c; at += 1; } }
  const duck = PLAN.findIndex(p => p.name === 'Duck Bridge'), first = owner.indexOf(duck);
  return made = { route, stretches, k, x, z, bridge: (ends[first] + ends[first + 1]) / 2 * k, crests: ([
    // where in the stretch, half its length, how high; below zero a dip, which has to be longer: its far edge throws the car up twice as hard. On the Long Mile the car goes light three times, in the lanes the road only breathes
    ['The Long Mile', [[0.13, 80, -0.45], [0.26, 80, 2.3], [0.39, 78, -0.4], [0.52, 78, 2.4], [0.65, 78, -0.4], [0.78, 84, 2.6]]], ['Long Meadow', [[0.16, 46, 0.75], [0.30, 66, -0.5], [0.45, 48, 0.8], [0.62, 46, 0.75], [0.82, 66, -0.5]]],
    ['Elm Avenue', [[0.18, 56, 0.8], [0.36, 74, -0.5], [0.55, 56, 0.8], [0.78, 56, 0.75]]], ['The Tops', [[0.5, 95, 2.4]]],
  ] as [string, [number, number, number][]][]).flatMap(([name, list]) => { const p = stretches.find(q => q.name === name)!; return list.map(([f, w, h]) => [lerp(p.s0, p.s1, f), w, h] as [number, number, number]); }) };
}
export const stretchAt = (s: number): Stretch => { const all = lap().stretches, q = ((s % LAP) + LAP) % LAP; return all.find(p => q >= p.s0 && q < p.s1) ?? all[all.length - 1]; };

/** for every 64 m of the island: metres to the road, and how closely trees stand there, as the nearest stretch of the lap wants it */
let round_: { road: Grid; trees: Grid } | null = null;
export function around(): { road: Grid; trees: Grid } {
  if (round_) return round_; const { x: rx, z: rz } = lap(), n = HALF * 2 / CELL + 1, road = new Grid(n, CELL, -HALF, -HALF), trees = new Grid(n, CELL, -HALF, -HALF), want = Array.from(rx, (_, i) => stretchAt(i * 16).trees);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = -HALF + i * CELL, z = -HALF + j * CELL; let best = 1e18, at = 0; for (let q = 0; q < rx.length; q += 2) { const d = (rx[q] - x) ** 2 + (rz[q] - z) ** 2; if (d < best) { best = d; at = q; } } const far = Math.sqrt(best); road.h[j * n + i] = far; trees.h[j * n + i] = want[at] * smoothstep(1500, 700, far); }
  return round_ = { road, trees };
}
/** How densely trees stand, 0..1: a dark wood where the lap wants one, hedgerow trees and small groves in the fields, none on the moor */
export function glade(n: Noise2, x: number, z: number): number {
  const t = around().trees.bilinear(x, z); return t < 0.015 ? 0 : saturate(t * smoothstep(0.5, 0.9, t) + 0.05 * smoothstep(0.02, 0.1, t) + 0.8 * smoothstep(0.62 - t, 0.85 - t, 0.5 + n.fbm(x / 170, z / 170, 2)) * smoothstep(0.02, 0.12, t));
}

// ------------------------------------------------------------------------------------------------ the island
/** the shore, going round with the sun: x, z, and how sandy it is there */
const SHORE: [number, number, number][] = [
  [-3600, -2360, 0.2], [-3485, -2500, 0.8], [-3172, -3052, 1], [-2795, -3410, 1], [-2392, -3866, 1], [-2090, -4090, 0.5], [-1700, -4330, 0], [-900, -4500, 0], [0, -4440, 0], [600, -4260, 0], [840, -4120, 0.3], [1110, -4070, 0.2], [1430, -3960, 0.2], [1640, -3760, 0.3],
  [1950, -3300, 0], [2250, -2700, 0], [2520, -1900, 0], [2360, -1100, 0], [2620, -300, 0], [2920, 600, 0], [2760, 1500, 0], [3100, 2300, 0], [3260, 3000, 0], [3080, 3620, 0.2], [2620, 3860, 1], [1900, 3830, 1], [1100, 3960, 0.6], [250, 4230, 0], [-800, 4150, 0], [-1700, 4320, 0], [-2700, 4060, 0], [-3480, 3520, 0],
  [-3900, 2650, 0], [-3700, 1800, 0], [-3960, 900, 0], [-3830, 100, 0], [-3960, -800, 0], [-3790, -1650, 0],
];
/** what somebody with a level has measured: x, z, metres above the sea */
const LEVELS: [number, number, number][] = [
  // along the road
  [1900, 3500, 36], [1450, 3500, 40], [1000, 3490, 43], [700, 3410, 28], [420, 3330, 13], [330, 3080, 17], [-100, 2990, 24], [-900, 3030, 36], [-1450, 3070, 27], [-1950, 3080, 44], [-2250, 2930, 52], [-2480, 2960, 54], [-2620, 2700, 57], [-2600, 2100, 66], [-2560, 1500, 80], [-2500, 1000, 95], [-2480, 560, 112],
  [-2800, 300, 138], [-3180, -60, 157], [-3250, -700, 118], [-3320, -1400, 88], [-3390, -2000, 48], [-3420, -2420, 22], [-3130, -3010, 4.6], [-2760, -3370, 4.4], [-2350, -3830, 5.2], [-2080, -3980, 8], [-1870, -3900, 9], [-1640, -4010, 15], [-1000, -3980, 31], [-300, -3950, 26], [330, -3930, 14], [700, -4010, 5.5], [760, -3800, 6], [1010, -3760, 6], [1060, -3960, 4.8], [1380, -3870, 5.2], [1520, -3600, 9],
  [1640, -3130, 27], [1290, -3330, 49], [980, -3120, 76], [950, -2500, 126], [930, -1900, 180], [900, -1300, 234], [800, -650, 268], [650, 0, 296], [530, 700, 288], [420, 1350, 258], [800, 1720, 206], [1250, 2130, 138], [1600, 2460, 82], [1900, 2720, 44], [2080, 3000, 35], [2480, 3080, 27], [2640, 3420, 11], [2330, 3500, 24],
  // the mountain, its shoulders, and what lies between it and the sea
  [-250, -200, 392], [100, 900, 342], [-700, -1100, 322], [1500, -300, 205], [1750, 700, 160], [-1300, 300, 238], [-1500, 1500, 186], [-800, 2100, 128], [1500, 1400, 150], [1450, -1500, 150], [300, -2600, 112], [-1800, -2200, 108], [-2600, -1500, 128], [-1300, -1700, 190], [-200, -1900, 210],
  [-500, -3300, 42], [-1500, -3300, 44], [-2300, -2800, 52], [200, -3350, 46], [1900, -2500, 92], [2200, -1500, 88], [2150, -400, 104], [2500, 400, 78], [2450, 1500, 72], [2700, 2300, 46], [3000, 2900, 30], [1200, 3050, 30], [600, 2650, 62], [-100, 2500, 84], [1500, 3750, 9], [600, 3850, 22], [-300, 3700, 34], [-1200, 3750, 46], [-2100, 3650, 52], [-3000, 3300, 62], [-3500, 2650, 70], [-3450, 1700, 96],
  // the two sides of the glen
  [-2960, 1700, 150], [-2190, 1600, 168], [-2960, 2250, 122], [-2200, 2250, 132], [-2900, 1050, 160], [-2120, 900, 188], [-3550, 700, 88], [-3620, -100, 78], [-3700, -900, 60], [-3620, -1600, 40], [-900, -4330, 36], [0, -4270, 30],
];
/** half the side of the square in which the shore is known exactly, and of its cells */
const HALF = 6144, CELL = 64;

/** An island: the sea is all round it. Everything a coast can do (cliffs, sand, waves that come in and break) holds here too, only the line of the shore is another one. */
export class Isle extends Coast {
  private shoreGrid: Grid; private sandGrid: Grid; private roadGrid = around().road; private base: Grid; private n1: Noise2; private n2: Noise2;
  constructor(spec: StageSpec) {
    super(spec, 1, 0); const { k } = lap(); this.half = 5376; this.lane = false; this.isles.length = 0; this.swellX = 0.94; this.swellZ = 0.34; this.windX = 0.90; this.windZ = 0.43; this.lee = datan2(-this.windZ, this.windX); this.light = { x: 3120 * k, z: 3440 * k }; this.n1 = new Noise2(spec.seed ^ 0x15e1); this.n2 = new Noise2(spec.seed ^ 0x2a7d);
    // the line of the shore, smooth through its points
    const m = SHORE.length, line: number[] = []; for (let i = 0; i < m; i++) for (let q = 0; q < 6; q++) { const t = q / 6, [a, b, c, d] = [-1, 0, 1, 2].map(o => SHORE[(i + o + m) % m]), at = (j: 0 | 1 | 2) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); line.push(at(0) * k, at(1) * k, saturate(b[2] + (c[2] - b[2]) * t)); }
    const n = HALF * 2 / CELL + 1; this.shoreGrid = new Grid(n, CELL, -HALF, -HALF); this.sandGrid = new Grid(n, CELL, -HALF, -HALF); const L = line.length;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = -HALF + i * CELL, z = -HALF + j * CELL; let best = 1e18, sand = 0, inside = false;
      for (let q = 0; q < L; q += 3) { const w = (q + 3) % L, ax = line[q], az = line[q + 1], ux = line[w] - ax, uz = line[w + 1] - az, t = clamp(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz), 0, 1), dx = x - ax - ux * t, dz = z - az - uz * t, d = dx * dx + dz * dz; if (d < best) { best = d; sand = line[q + 2] + (line[w + 2] - line[q + 2]) * t; } if (az > z !== line[w + 1] > z && x < ax + ux * (z - az) / uz) inside = !inside; }
      const o = j * n + i; this.shoreGrid.h[o] = (inside ? 1 : -1) * Math.sqrt(best); this.sandGrid.h[o] = sand;
    }
    this.base = levels(k);
  }
  /** the way round the island, in metres */
  override along(x: number, z: number) { return datan2(z, x) * 3400; }
  override rough(x: number, z: number): number {
    const a = clamp(x, -HALF, HALF), b = clamp(z, -HALF, HALF), ox = x - a, oz = z - b; this.s[0] = 0; this.s[1] = 0.5; this.s[2] = saturate(this.sandGrid.bilinear(a, b));
    return this.shoreGrid.smooth(a, b) - Math.sqrt(ox * ox + oz * oz) + (1 - 0.7 * this.s[2]) * (24 * this.a.at(x / 260, z / 260) + 12 * this.b.at(x / 118, z / 118)) * smoothstep(26, 150, this.roadGrid.bilinear(a, b)); // where the road runs beside the water, the shore keeps its distance
  }
  override sandAt(x: number, z: number) { this.rough(x, z); return this.s[2]; }
  /** the hills are drawn as they are (`hills`) */
  override lift() { return 0; }
  override raise() {}
  /** the land without its edge */
  hills(x: number, z: number): number {
    const base = this.base.smooth(clamp(x, -HALF, HALF), clamp(z, -HALF, HALF)), road = this.roadGrid.bilinear(clamp(x, -HALF, HALF), clamp(z, -HALF, HALF)), wild = smoothstep(70, 290, base), away = 0.22 + 0.78 * smoothstep(60, 420, road);
    // rounded hills below, long ribs and wet hollows above; near the road hardly anything of it, or the road would not lie where it was drawn
    const rib = 1 - 2 * Math.abs(this.n1.at(x / 610, z / 610)), h = base + away * ((6 + 20 * wild) * this.n1.fbm(x / 520, z / 520, 3) + 17 * wild * rib * smoothstep(60, 500, road) + 2.2 * this.n2.at(x / 143, z / 143)); return Math.max(2.4, h);
  }
}

/** A smooth sheet through everything that was measured: the shape a thin plate takes that is held at these points and nowhere else */
function levels(k: number): Grid {
  const pts = LEVELS.map(([x, z, h]) => [x * k / 1000, z * k / 1000, h]), n = pts.length, m = n + 3, U = (dd: number) => dd < 1e-9 ? 0 : 0.5 * dd * dlog(dd), A = Array.from({ length: m }, () => new Float64Array(m + 1));
  for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i][j] = i === j ? 0.0012 : U((pts[i][0] - pts[j][0]) ** 2 + (pts[i][1] - pts[j][1]) ** 2); A[i][n] = A[n][i] = 1; A[i][n + 1] = A[n + 1][i] = pts[i][0]; A[i][n + 2] = A[n + 2][i] = pts[i][1]; A[i][m] = pts[i][2]; }
  for (let c = 0; c < m; c++) { let p = c; for (let r = c + 1; r < m; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; const t = A[c]; A[c] = A[p]; A[p] = t; const row = A[c], v = row[c]; for (let q = c; q <= m; q++) row[q] /= v; for (let r = 0; r < m; r++) if (r !== c) { const f = A[r][c]; if (f) { const o = A[r]; for (let q = c; q <= m; q++) o[q] -= f * row[q]; } } }
  const g = new Grid(HALF * 2 / 96 + 1, 96, -HALF, -HALF); for (let j = 0; j < g.n; j++) for (let i = 0; i < g.n; i++) { const x = (g.x0 + i * 96) / 1000, z = (g.z0 + j * 96) / 1000; let h = A[n][m] + A[n + 1][m] * x + A[n + 2][m] * z; for (let q = 0; q < n; q++) h += A[q][m] * U((pts[q][0] - x) ** 2 + (pts[q][1] - z) ** 2); g.h[j * g.n + i] = h; }
  return g;
}
ISLANDS.island = spec => new Isle(spec);
