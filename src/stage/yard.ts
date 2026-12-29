import { TILE_CELLS, TILE_N, type RoadData, type TerrainData } from '../contracts.ts';
import type { Noise2 } from '../shared/noise.ts';
import { lerp, saturate, smoothstep } from '../shared/mathx.ts';
import { dcos, dsin } from './dmath.ts';

/** How gravel stands in the mask of the ground: nothing grows, and this much "stone", less than bare rock has. Canopy says whether it is paved. Read by coastWeights (src/gfx/place/coast.ts) and by ground.ts */
export const YARD = 0.30;
/** on a circuit: as much canopy over such gravel says that a bridge of planks lies there */
export const PLANKS = 0.36;
/** gravel round a house, in the house's own frame: half as long as that, so far to the front and to the back */
export interface Yard { x: number; z: number; yaw: number; long: number; front: number; back: number }
/** gravel along a street, from the edge of the road outwards; `paved`: next to the road runs a footpath with a kerb */
export interface Strip { s0: number; s1: number; side: number; wide: number; paved: boolean }
export interface Yards { round: Yard[]; along: Strip[] }
/** metres of a footpath */
export const PATH = 1.35;

/** People have walked and parked here for two hundred years: gravel instead of grass, with an uneven edge and a few tufts. Changes only the mask, after the houses have found their places */
export function pave(terrain: TerrainData, road: RoadData, yards: Yards, n1: Noise2, n2: Noise2): void {
  const N = TILE_N, R = yards.round.map(y => ({ ...y, c: dcos(y.yaw), s: dsin(y.yaw), r: Math.sqrt(y.long ** 2 + Math.max(y.front, y.back) ** 2) + 1.5 }));
  for (const l of terrain.levels.slice(0, 3)) for (let t = 0; t < l.count; t++) {
    const { cell } = l, x0 = l.ix[t] * TILE_CELLS * cell, z0 = l.iz[t] * TILE_CELLS * cell, size = TILE_CELLS * cell, base = t * N * N;
    const near = R.filter(y => y.x + y.r > x0 && y.x - y.r < x0 + size && y.z + y.r > z0 && y.z - y.r < z0 + size), strips = new Set<Strip>();
    for (let j = 1; j < N; j += 16) for (let i = 1; i < N; i += 16) { const o = base + j * N + i; if (Math.abs(l.d[o]) < 34 + size) for (const q of yards.along) if (l.s[o] > q.s0 - size && l.s[o] < q.s1 + size) strips.add(q); }
    if (!near.length && !strips.size) continue;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const o = base + j * N + i, D = l.d[o], S = l.s[o], q = Math.round(S - road.s0), half = D < 0 ? road.halfL : road.halfR, e = q >= 0 && q < road.count ? Math.abs(D) - half[q] : 99; if (e < -0.9) continue;
      const x = x0 + (i - 1) * cell, z = z0 + (j - 1) * cell; let far = 9, paved = false; // metres outside the gravel, negative within
      for (const y of near) { const dx = x - y.x, dz = z - y.z, u = dx * y.c - dz * y.s, v = dx * y.s + dz * y.c; far = Math.min(far, Math.max(Math.abs(u) - y.long, v - y.back, -v - y.front)); }
      for (const p of strips) if (D * p.side > 0) { const out = Math.max(p.s0 - S, S - p.s1, e - p.wide); far = Math.min(far, out); if (p.paved && e < PATH && out < 0) paved = true; }
      if (e < -0.05) { if (paved) { l.mask[o * 4 + 1] = 230; if (e > -0.3) { l.mask[o * 4 + 2] = YARD * 255; l.mask[o * 4 + 3] = 0; } } continue; } // here the tar ends at a kerb, in a straight line
      if (far > 1.6) continue;
      const w = smoothstep(0.55, -0.45, far + 0.6 * n1.at(x / 2.3, z / 2.3) + 0.3 * n2.at(x / 0.8, z / 0.8)) * (paved ? 1 : smoothstep(-0.05, 0.2, e)); if (w <= 0) continue;
      const tuft = paved ? 0 : 0.55 * saturate((n2.at(x / 1.3 + 40, z / 1.3) - 0.52) * 5) * lerp(0.25, 1, smoothstep(-3, 0, far)), m = l.mask, k = o * 4;
      m[k + 1] = lerp(m[k + 1], paved ? 230 : 0, w); m[k + 2] = lerp(m[k + 2], YARD * 255, w); m[k + 3] = lerp(m[k + 3], tuft * 255, w);
    }
  }
}

/** A town: nothing grows where everybody walks, and the ground knows how near the next wall is (canopy: 1 at its foot, 0 three metres away): there it is darker, and sand lies there. Rocky is 0.15 inside: too little for stone, enough to say `town`. `wet` says where water stands */
export function tread(terrain: TerrainData, walls: readonly number[], town: (x: number, n: number) => number, wet: (x: number, n: number) => number): void {
  const N = TILE_N, REACH = 3, CELL = 8, near = new Map<number, number[]>(), key = (i: number, j: number) => (i + 4096) * 8192 + j + 4096;
  for (let q = 0; q < walls.length; q += 7) { const x0 = Math.min(walls[q]!, walls[q + 2]!) - REACH, x1 = Math.max(walls[q]!, walls[q + 2]!) + REACH, z0 = Math.min(walls[q + 1]!, walls[q + 3]!) - REACH, z1 = Math.max(walls[q + 1]!, walls[q + 3]!) + REACH; for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) { const k = key(i, j), list = near.get(k); if (list) list.push(q); else near.set(k, [q]); } }
  for (const l of terrain.levels.slice(0, 3)) for (let t = 0; t < l.count; t++) {
    const { cell } = l, x0 = l.ix[t]! * TILE_CELLS * cell, z0 = l.iz[t]! * TILE_CELLS * cell, size = TILE_CELLS * cell, base = t * N * N, middle = town(x0 + size / 2, -z0 - size / 2), inside = middle < -size /* the whole square is */; if (middle > size) continue;
    // Signed distance changes by at most a metre per metre. Only squares straddling
    // the band from 3 to 12 need a walk round the whole town for every point.
    for (let row = 0; row < N; row += 8) for (let col = 0; col < N; col += 8) {
      const centre = inside ? middle : town(x0 + (col + 2.5) * cell, -z0 - (row + 2.5) * cell), radius = 5 * cell;
      if (centre > 12 + radius) continue;
      for (let j = row; j < Math.min(row + 8, N); j++) for (let i = col; i < Math.min(col + 8, N); i++) {
        const x = x0 + (i - 1) * cell, z = z0 + (j - 1) * cell, k = (base + j * N + i) * 4, out = centre < 3 - radius ? -1 : town(x, -z), m = l.mask; if (out > 12) continue; const keep = smoothstep(3, 12, out); let best = REACH * REACH;
        for (const q of near.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) { const dx = walls[q + 2]! - walls[q]!, dz = walls[q + 3]! - walls[q + 1]!, f = Math.max(0, Math.min(1, ((x - walls[q]!) * dx + (z - walls[q + 1]!) * dz) / (dx * dx + dz * dz || 1))), a = walls[q]! + dx * f - x, b = walls[q + 1]! + dz * f - z, d = Math.max(0, Math.sqrt(a * a + b * b) - walls[q + 4]!); if (d * d < best) best = d * d; }
        m[k + 1] = 255 * (1 - Math.sqrt(best) / REACH); m[k + 3] = m[k + 3]! * keep; m[k + 2] = 38 * (1 - keep); const w = wet(x, -z); m[k] = Math.max(m[k]! * keep, 255 * w);
      }
    }
  }
}
