import type { PropPlacement, StageSpec } from '../contracts.ts';
import { Noise2 } from '../shared/noise.ts';
import { clamp, lerp, saturate, smoothstep } from '../shared/mathx.ts';
import { dcos, dexp, dsin } from './dmath.ts';
import type { Grid } from './grid.ts';
import { landHeight, type Land } from './land.ts';
import type { Track } from './profile.ts';
import { RUN_UP } from './route.ts';

/**
 * A river of lava that comes down from the hill, goes along beside the road for a while and turns away again. It never crosses the road.
 * Points two metres apart, downhill. `half` its half width, `y` the level of the crust, `heat` 0 at the ends, where it comes out of the rock and stiffens into it .. 1.
 */
export interface Run { s0: number; s1: number; side: number; count: number; x: Float32Array; z: Float32Array; y: Float32Array; half: Float32Array; heat: Float32Array; box: [number, number, number, number] }
/** stretches of roadside that something else needs */
export interface Taken { s0: number; s1: number; side: number }

/** the lava keeps this many metres from the edge of the road, and from every other piece of it */
const GAP = 4.6, CLEAR = 9;

/** Lays the lava rivers: the first one where the road starts, the last one towards the finish, the others where the land leaves room for them. */
export function findRuns(spec: StageSpec, land: Land, track: Track, taken: Taken[], burns: readonly { count: number; x: Float32Array; z: Float32Array }[]): Run[] {
  const r = track.road, N = new Noise2(spec.seed ^ 0x1a7a), out: Run[] = [], want = clamp(Math.round(spec.length / 760), 2, 6), list: { a: number; b: number; side: number; score: number }[] = [];
  const free = (s0: number, s1: number, side: number) => taken.every(t => t.side !== side && t.side !== 0 || s1 < t.s0 || s0 > t.s1);
  const spread = (a: number, b: number, i: number) => smoothstep(0, 42, Math.min(i - a, b - i)); // the ends draw away from the road
  const halfAt = (i: number, side: number) => 5.4 + 1.9 * N.at(i / 46, side * 7.7) + 0.7 * N.at(i / 15, side * 3.1);
  /** metres from the middle of the road to the middle of the lava */
  const offset = (a: number, b: number, i: number, side: number) => (side < 0 ? r.halfL[i] : r.halfR[i]) + GAP + 1.8 + 1.8 * N.at(i / 33, side * 11.9) + halfAt(i, side) + 13 * (1 - spread(a, b, i));
  const point = (i: number, d: number): [number, number] => [r.x[i] + dcos(r.psi[i]) * d, r.z[i] - dsin(r.psi[i]) * d];
  const roomy = (x: number, z: number, i: number, need: number) => { for (let m = 0; m < r.count; m += 4) if (Math.abs(m - i) > 36 && (r.x[m] - x) ** 2 + (r.z[m] - z) ** 2 < need * need) return false; return true; };
  /** other lava and running water stay well away: where they met there would be nothing but steam */
  let apart = 34; const alone = (x: number, z: number) => { for (const [list, need] of [[out, apart], [burns, 26]] as const) for (const o of list) for (let m = 0; m < o.count; m += 4) if ((o.x[m] - x) ** 2 + (o.z[m] - z) ** 2 < need * need) return false; return true; };
  const natural = (x: number, z: number, i: number, d: number) => landHeight(land, x, z) + track.raise[i] * smoothstep(62, 9, Math.abs(d));

  for (const side of [-1, 1]) for (let a = RUN_UP + 22; a < RUN_UP + r.length - 90; a += 14) {
    // how far can it go on from here? As long as possible, but longer than 420 m is no longer an event
    let b = a, sum = 0, high = -1e9, low = 1e9, rise = 0, fall = 0;
    for (let i = a; i < Math.min(a + 420, RUN_UP + r.length + 40); i += 7) {
      const s = i - RUN_UP; if (!free(s, s + 7, side) || r.k[i] * side < -0.026) break; // on the inside of a tight bend there is no room for it
      const d = side * offset(a - 200, a + 900, i, side), [x, z] = point(i, d); if (!roomy(x, z, i, 6 + CLEAR + 5)) break;
      const n = natural(x, z, i, d) - r.y[i]; if (n > 5.5 || n < -4.5) break;
      high = Math.max(high, r.y[i]); low = Math.min(low, r.y[i]); rise = Math.max(rise, r.y[i] - low); fall = Math.max(fall, high - r.y[i]); if (Math.min(rise, fall) > 2.6) break; // it flows down: a road that dips and climbs again leaves it in a ditch
      sum += Math.abs(n + 0.7) + 0.8 * Math.min(rise, fall); b = i;
    }
    const len = b - a; if (len < 110) continue;
    list.push({ a, b, side, score: Math.min(len, 330) / 100 - sum / (len / 7) * 0.55 + 0.5 * N.at(a / 19, side * 5) + (a < RUN_UP + 60 ? 3.5 : 0) + (b > RUN_UP + r.length - 230 ? 1.2 : 0) });
  }
  list.sort((p, q) => q.score - p.score || p.a - q.a || p.side - q.side);
  for (const q of list) {
    if (out.length >= want) break; if (out.some(o => q.b - RUN_UP > o.s0 - 150 && q.a - RUN_UP < o.s1 + 150)) continue;
    const run = lay(q.a, q.b, q.side); if (run) out.push(run);
  }
  // the harder roads get a gate of fire: for once it runs on both sides at the same time, and the road goes through between them
  if (spec.difficulty > 0.5) { apart = 21; for (const q of list) {
    const twin = out.find(o => o.side !== q.side && o.s0 > 300 && Math.min(q.b - RUN_UP, o.s1) - Math.max(q.a - RUN_UP, o.s0) > 90); if (!twin || out.some(o => o !== twin && q.b - RUN_UP > o.s0 - 100 && q.a - RUN_UP < o.s1 + 100)) continue;
    const run = lay(q.a, q.b, q.side); if (run) { out.push(run); break; }
  } }
  return out.sort((p, q) => p.s0 - q.s0);

  function lay(a: number, b: number, side: number): Run | null {
    const down = r.y[a] - r.y[b] + 0.4 * (natural(...point(a, side * 20), a, 20) - natural(...point(b, side * 20), b, 20)) >= 0, px: number[] = [], pz: number[] = [], top: number[] = [], wide: number[] = [];
    const put = (x: number, z: number, level: number, half: number) => { px.push(x); pz.push(z); top.push(level); wide.push(half); };
    // beside the road
    for (let i = a; i <= b; i++) { const d = side * offset(a, b, i, side), [x, z] = point(i, d); if ((i - a) % 6 === 0 && !alone(x, z)) return null; put(x, z, r.y[i] + r.bank[i] * side * 4 - 0.75 - 0.25 * N.at(i / 40, 9.3), halfAt(i, side)); }
    if (!down) { px.reverse(); pz.reverse(); top.reverse(); wide.reverse(); }
    // it comes from the hill and goes off into the open land, turning away from the road as it does
    const beyond = (way: 1 | -1) => {
      const n = px.length, e = way < 0 ? 0 : n - 1, f = way < 0 ? Math.min(9, n - 1) : Math.max(0, n - 10); let x = px[e], z = pz[e], ux = x - px[f], uz = z - pz[f]; const l = Math.sqrt(ux * ux + uz * uz); ux /= l; uz /= l;
      const i = (way < 0) === down ? a : b, nx = dcos(r.psi[i]) * side, nz = -dsin(r.psi[i]) * side, got: [number, number, number, number][] = [], h0 = wide[e];
      for (let q = 1; q <= 150; q++) {
        // turn towards "away from the road", and a little towards the way the land wants
        const gx = landHeight(land, x + 9, z) - landHeight(land, x - 9, z), gz = landHeight(land, x, z + 9) - landHeight(land, x, z - 9), g = Math.sqrt(gx * gx + gz * gz) + 0.4;
        const tx = nx * 0.8 - (way * gx) / g * 0.7 + 0.5 * N.at(q / 24, i), tz = nz * 0.8 - (way * gz) / g * 0.7 + 0.5 * N.at(q / 24, i + 40), pull = 0.028; ux += tx * pull; uz += tz * pull; const m = Math.sqrt(ux * ux + uz * uz); ux /= m; uz /= m; x += ux; z += uz;
        if (!roomy(x, z, -999, CLEAR + 8) || (q % 5 === 0 && !alone(x, z)) || got.some((p, k) => q - k > 24 && (p[0] - x) ** 2 + (p[1] - z) ** 2 < 400)) break;
        got.push([x, z, landHeight(land, x, z) - 0.5, h0 * lerp(1, 0.55, q / 150)]);
      }
      if (way < 0) got.reverse(); if (way < 0) { px.unshift(...got.map(p => p[0])); pz.unshift(...got.map(p => p[1])); top.unshift(...got.map(p => p[2])); wide.unshift(...got.map(p => p[3])); } else for (const p of got) put(...p);
      return got.length;
    };
    const before = beyond(-1), after = beyond(1); if (before < 26 || after < 26) return null;
    let m = px.length; const y = new Array<number>(m);
    // downhill all the way, never above what stands beside it; where it leaves the road's side the step in level is spread out
    y[before] = top[before]; for (let i = before + 1; i < m; i++) y[i] = Math.min(y[i - 1] - 0.0016, lerp(y[i - 1], top[i], 0.16), i < m - after ? top[i] : 1e9);
    for (let i = before - 1; i >= 0; i--) y[i] = Math.max(y[i + 1] + 0.002, Math.min(y[i + 1] + 0.75, lerp(y[i + 1], top[i], 0.22)));
    let deep = 0; for (let i = before; i < m - after; i++) deep = Math.max(deep, top[i] - y[i]); if (deep > 3.4) return null;
    // it ends before it would have to dig a canyon, and begins after it would have to stand on a dam
    let last = m - after; while (last < m - 1 && top[last + 1] - y[last + 1] < 4) last++; let first = before; while (first > 0 && y[first - 1] - top[first - 1] < 2.6) first--;
    if (last - (m - after) < 26 || before - first < 26) return null; for (const v of [px, pz, y, wide]) { v.length = last + 1; v.splice(0, first); } m = px.length;
    for (let round = 0; round < 3; round++) for (const v of [px, pz, y, wide]) { const o = v.slice(); for (let i = 2; i < m - 2; i++) v[i] = (o[i - 2] + 2 * o[i - 1] + 2 * o[i] + 2 * o[i + 1] + o[i + 2]) / 8; }
    const count = Math.floor((m + 1) / 2), X = new Float32Array(count), Z = new Float32Array(count), Y = new Float32Array(count), H = new Float32Array(count), T = new Float32Array(count); let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (let i = 0; i < count; i++) {
      const q = i * 2, end = Math.min(smoothstep(0, 34, q), smoothstep(0, 46, m - 1 - q)); X[i] = px[q]; Z[i] = pz[q]; Y[i] = y[q]; H[i] = wide[q] * lerp(0.24, 1, end); T[i] = Math.min(smoothstep(2, 22, q), smoothstep(4, 60, m - 1 - q));
      x0 = Math.min(x0, X[i]); x1 = Math.max(x1, X[i]); z0 = Math.min(z0, Z[i]); z1 = Math.max(z1, Z[i]);
    }
    return { s0: a - RUN_UP, s1: b - RUN_UP, side, count, x: X, z: Z, y: Y, half: H, heat: T, box: [x0, z0, x1, z1] };
  }
}

export interface RunHit { /** metres beyond the edge of the lava, negative in it */ e: number; y: number; half: number; heat: number }
/** nearest lava; false when none is within `far` metres */
export function nearRun(runs: readonly Run[], x: number, z: number, far: number, out: RunHit): boolean {
  let found = false; out.e = far; const reach = far + 12;
  for (const b of runs) {
    if (x < b.box[0] - reach || z < b.box[1] - reach || x > b.box[2] + reach || z > b.box[3] + reach) continue;
    let best = 1e18, at = 0; const last = b.count - 1; for (let i = 0; i <= last; i += 5) { const dx = x - b.x[i], dz = z - b.z[i], dd = dx * dx + dz * dz; if (dd < best) { best = dd; at = i; } }
    if (best > (reach + 6) ** 2) continue; const mid = at; for (let i = Math.max(0, mid - 4); i <= Math.min(last, mid + 4); i++) { const dx = x - b.x[i], dz = z - b.z[i], dd = dx * dx + dz * dz; if (dd < best) { best = dd; at = i; } }
    let dist = Math.sqrt(best), y = b.y[at], half = b.half[at], heat = b.heat[at];
    for (const i of [at - 1, at]) { // between the points
      if (i < 0 || i >= last) continue; const ux = b.x[i + 1] - b.x[i], uz = b.z[i + 1] - b.z[i], t = ((x - b.x[i]) * ux + (z - b.z[i]) * uz) / (ux * ux + uz * uz); if (t < 0 || t > 1) continue;
      const dx = x - b.x[i] - ux * t, dz = z - b.z[i] - uz * t, d = Math.sqrt(dx * dx + dz * dz); if (d <= dist) { dist = d; y = lerp(b.y[i], b.y[i + 1], t); half = lerp(b.half[i], b.half[i + 1], t); heat = lerp(b.heat[i], b.heat[i + 1], t); }
    }
    if (dist - half < out.e) { out.e = dist - half; out.y = y; out.half = half; out.heat = heat; found = true; }
  }
  return found;
}

const smin = (a: number, b: number, k: number) => { const h = saturate(0.5 + (b - a) / (2 * k)); return b + (a - b) * h - k * h * (1 - h); };
/**
 * The bed of a lava river in the land: steep black banks inside, and the wall it has built itself from what cooled at its sides.
 * `e` metres beyond the edge, `rough` two noises -1..1 of the place, `cell` how fine the ground is here.
 */
export function lavaBank(h: number, hit: RunHit, e: number, rough: number, fine: number, cell: number): number {
  if (e <= 0) return Math.min(h, hit.y);
  const steep = hit.y + 0.1 + (0.95 + 0.35 * rough) * e + 0.05 * e * e + 0.1 * fine, wall = hit.y + (0.62 + 0.34 * rough) * smoothstep(0, 1.7, e) * (0.4 + 0.6 * hit.heat) + 0.08 * fine - 0.5 * Math.max(0, e - 3.1), k = 0.35 + cell * 0.2;
  return -smin(-smin(h, steep, k), -wall, k);
}

// ------------------------------------------------------------------------------------------------ the mountain on the horizon

/** the volcano: a black cone that stands ahead of the road, far outside anything one can drive to */
export interface Cone { x: number; z: number; r: number; tall: number; /** height of the crater's floor and rim */ y: number }
export const coneAt = (land: Pick<Land, 'dirX' | 'dirZ' | 'reach'>): { x: number; z: number } => ({ x: land.dirX * (land.reach + 2150), z: land.dirZ * (land.reach + 2150) });
const CONE_R = 1250, CONE_TALL = 620;
/** what the cone adds to the land at (x, z) */
export function coneHeight(x: number, z: number, cx: number, cz: number, N: Noise2): number {
  const dx = x - cx, dz = z - cz, d = Math.sqrt(dx * dx + dz * dz); if (d > CONE_R * 1.35) return 0;
  const w = d + 46 * N.fbm(x / 420, z / 420, 3) * smoothstep(60, 400, d), t = clamp(1 - w / CONE_R, 0, 1);
  // loose slag lies at one angle; the foot runs out flat; the rim is broken where the lava leaves, on the side of the road
  const flank = CONE_TALL * t * (0.52 + 0.48 * t), rim = 105, crater = d < rim ? 46 * (1 - (d / rim) ** 2) : 0, open = d < 1 ? 0 : saturate(-(dx * cx + dz * cz) / (d * Math.sqrt(cx * cx + cz * cz)));
  return Math.max(0, flank - crater - 44 * smoothstep(0.72, 0.98, open) * dexp(-(((d - rim) / 95) ** 2)));
}
/** puts it on the coarsest map first, then on the finer ones; the hills it buried no longer show through */
export function raiseCone(maps: readonly Grid[], land: Pick<Land, 'dirX' | 'dirZ' | 'reach'>, seed: number): void {
  const N = new Noise2(seed ^ 0xc04e), { x: cx, z: cz } = coneAt(land); let sum = 0, count = 0;
  const under = (g: Grid, visit: (at: number, x: number, z: number, d: number) => void) => { for (let j = 0; j < g.n; j++) for (let i = 0; i < g.n; i++) { const x = g.x0 + i * g.cell, z = g.z0 + j * g.cell, dx = x - cx, dz = z - cz; if (Math.abs(dx) < CONE_R * 1.35 && Math.abs(dz) < CONE_R * 1.35) visit(j * g.n + i, x, z, Math.sqrt(dx * dx + dz * dz)); } };
  under(maps[0], (at, _x, _z, d) => { if (d < CONE_R) { sum += maps[0].h[at]; count++; } });
  for (const g of maps) under(g, (at, x, z, d) => { g.h[at] = lerp(g.h[at], sum / Math.max(1, count), 0.9 * smoothstep(CONE_R * 1.15, CONE_R * 0.55, d)) + coneHeight(x, z, cx, cz, N); });
}

/** what the picture needs to know of all this, handed on as things beside the road */
export function lavaProps(land: Land, runs: readonly Run[], height: (x: number, z: number) => number): PropPlacement[] {
  const out: PropPlacement[] = [];
  for (const b of runs) {
    const path: number[] = [], wide: number[] = []; for (let i = 0; i < b.count; i++) { path.push(b.x[i], b.y[i], b.z[i]); wide.push(b.half[i], b.heat[i]); }
    const m = b.count >> 1; out.push({ type: 'lava', x: b.x[m], y: b.y[m], z: b.z[m], yaw: 0, s: (b.s0 + b.s1) / 2, d: b.side * 14, path, wide });
  }
  const c = coneAt(land); out.push({ type: 'volcano', x: c.x, y: height(c.x, c.z), z: c.z, yaw: 0, s: 0, d: 0, n: CONE_TALL });
  return out;
}
