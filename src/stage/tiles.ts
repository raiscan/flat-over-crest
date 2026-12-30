import { LEVEL_CELL, TILE_CELLS, TILE_N, type TerrainData, type TerrainLevel } from '../contracts.ts';
import { smoothstep } from '../shared/mathx.ts';
import { factsOf } from '../shared/places.ts';
import type { Plan, RawTile } from './carve.ts';

/** how far from the road each level reaches, metres */
export const REACH = [13, 90, 500, 2500, 8200];
/** on a long lap between walls the finest squares end sooner: nobody sees them behind a wall, and there are thousands of them */
const LAP_REACH = 6;
/** The mountain is nearly seven kilometres long. Keep the fine mesh and its nine-cell fade clear of the tyres. */
const NOSE_REACH = [7.75, 32, 256, 1900, 8200];
export interface TileId { level: number; ix: number; iz: number }
const key = (ix: number, iz: number) => (ix + 32768) * 65536 + (iz + 32768);

/** which tiles exist: everything within reach of the road, plus every parent */
export function listTiles(plan: Pick<Plan, 'spec' | 'branches'> & { track: Pick<Plan['track'], 'road'> }): TileId[][] {
  const r = plan.track.road, reach = plan.spec.place === 'nose' ? NOSE_REACH : REACH, out: TileId[][] = []; let need = new Map<number, TileId>();
  for (let level = 0; level < 5; level++) {
    const span = LEVEL_CELL[level] * TILE_CELLS, R = level === 1 && r.wide ? Math.max(reach[1], r.wide[0].reduce((a, b) => Math.max(a, b)) + 4, r.wide[1].reduce((a, b) => Math.max(a, b)) + 4) : level || !factsOf(plan.spec.place)?.lap ? reach[level] : LAP_REACH, step = Math.max(1, Math.floor(Math.min(span / 8, 64))), have = need; need = new Map();
    const near = (x: number, z: number, reach: number) => {
      const a = Math.floor((x - reach) / span), b = Math.floor((x + reach) / span), c = Math.floor((z - reach) / span), d = Math.floor((z + reach) / span);
      for (let iz = c; iz <= d; iz++) for (let ix = a; ix <= b; ix++) {
        const k = key(ix, iz); if (have.has(k)) continue;
        const dx = Math.max(ix * span - x, 0, x - (ix + 1) * span), dz = Math.max(iz * span - z, 0, z - (iz + 1) * span); if (dx * dx + dz * dz < reach * reach) have.set(k, { level, ix, iz });
      }
    };
    for (let i = 0; i < r.count; i += step) near(r.x[i], r.z[i], R);
    near(r.x[r.count - 1], r.z[r.count - 1], R);
    if (level === 0) for (const b of plan.branches) for (let i = 0; i < (b.to !== undefined ? b.count : Math.min(b.count, 26)); i++) near(b.x[i], b.z[i], 5);
    if (level === 1 && r.wide) for (const b of plan.branches) if (b.to !== undefined) for (let i = 0; i < b.count; i += step) near(b.x[i], b.z[i], R); // in open country the other way of a fork lies in a valley of its own
    const list = [...have.values()].sort((a, b) => a.iz - b.iz || a.ix - b.ix); out.push(list);
    if (level < 4) for (const t of list) { const ix = Math.floor(t.ix / 4), iz = Math.floor(t.iz / 4); need.set(key(ix, iz), { level: level + 1, ix, iz }); }
  }
  return out;
}

export class TileIndex {
  ix0 = 0; iz0 = 0; nx = 0; nz = 0; table: Int32Array;
  constructor(l: { count: number; ix: Int32Array; iz: Int32Array }) {
    let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < l.count; i++) { a = Math.min(a, l.ix[i]); b = Math.max(b, l.ix[i]); c = Math.min(c, l.iz[i]); d = Math.max(d, l.iz[i]); }
    this.ix0 = a; this.iz0 = c; this.nx = b - a + 1; this.nz = d - c + 1; this.table = new Int32Array(Math.max(1, this.nx * this.nz)).fill(-1);
    for (let i = 0; i < l.count; i++) this.table[(l.iz[i] - c) * this.nx + l.ix[i] - a] = i;
  }
  find(ix: number, iz: number): number { const x = ix - this.ix0, z = iz - this.iz0; return x < 0 || z < 0 || x >= this.nx || z >= this.nz ? -1 : this.table[z * this.nx + x]; }
}

/** height of a parent tile's surface at grid position (gx, gz), following its triangles */
function onTriangles(h: Float32Array, o: number, gx: number, gz: number): number {
  let i = Math.floor(gx), j = Math.floor(gz); if (i > TILE_N - 2) i = TILE_N - 2; if (j > TILE_N - 2) j = TILE_N - 2;
  const u = gx - i, v = gz - j, p = o + j * TILE_N + i, a = h[p], d = h[p + TILE_N + 1];
  if (u >= v) { const b = h[p + 1]; return a + (b - a) * u + (d - b) * v; }
  const c = h[p + TILE_N]; return a + (c - a) * v + (d - c) * u;
}

/** put the raw tiles together, make shared edges identical, and melt each level into the next one where it ends */
export function assemble(raw: RawTile[]): TerrainData {
  const N = TILE_N, c = N * N, levels: TerrainLevel[] = [], index: TileIndex[] = [];
  for (let level = 0; level < 5; level++) {
    const list = raw.filter(t => t.level === level).sort((a, b) => a.iz - b.iz || a.ix - b.ix), n = list.length;
    const l: TerrainLevel = { level, cell: LEVEL_CELL[level], count: n, ix: new Int32Array(n), iz: new Int32Array(n), height: new Float32Array(n * c), coarse: new Float32Array(n * c), d: new Float32Array(n * c), s: new Float32Array(n * c), mask: new Uint8Array(n * c * 4) };
    list.forEach((t, i) => { l.ix[i] = t.ix; l.iz[i] = t.iz; l.height.set(t.height, i * c); l.d.set(t.d, i * c); l.s.set(t.s, i * c); l.mask.set(t.mask, i * c * 4); });
    const dex = new TileIndex(l), M = new Uint32Array(l.mask.buffer);
    const copy = (to: number, from: number) => { l.height[to] = l.height[from]; l.d[to] = l.d[from]; l.s[to] = l.s[from]; M[to] = M[from]; };
    // twice: a corner whose direct neighbour is missing gets its value round the other way
    for (let round = 0; round < 2; round++) {
      for (let i = 0; i < n; i++) { // the tile to the west owns the shared line; the outer ring comes from the neighbour
        const w = dex.find(l.ix[i] - 1, l.iz[i]); if (w < 0) continue;
        for (let j = 0; j < N; j++) { copy(i * c + j * N, w * c + j * N + N - 3); copy(i * c + j * N + 1, w * c + j * N + N - 2); }
      }
      for (let i = 0; i < n; i++) { const e = dex.find(l.ix[i] + 1, l.iz[i]); if (e >= 0) for (let j = 0; j < N; j++) copy(i * c + j * N + N - 1, e * c + j * N + 2); }
      for (let i = 0; i < n; i++) { const w = dex.find(l.ix[i], l.iz[i] - 1); if (w >= 0) for (let j = 0; j < N; j++) { copy(i * c + j, w * c + (N - 3) * N + j); copy(i * c + N + j, w * c + (N - 2) * N + j); } }
      for (let i = 0; i < n; i++) { const e = dex.find(l.ix[i], l.iz[i] + 1); if (e >= 0) for (let j = 0; j < N; j++) copy(i * c + (N - 1) * N + j, e * c + 2 * N + j); }
    }
    levels.push(l); index.push(dex);
  }
  // coarse to fine: each level needs its parent's finished heights
  const fade = [9, 14, 16, 16, 0];
  for (let level = 4; level >= 0; level--) {
    const l = levels[level]; if (level === 4) { l.coarse.set(l.height); continue; }
    const up = levels[level + 1], ui = index[level + 1], me = index[level], F = fade[level];
    for (let t = 0; t < l.count; t++) {
      const ix = l.ix[t], iz = l.iz[t], px = Math.floor(ix / 4), pz = Math.floor(iz / 4), p = ui.find(px, pz), po = p * c, ox = (ix - px * 4) * 16 + 1, oz = (iz - pz * 4) * 16 + 1, o0 = t * c;
      const gap = (a: number, b: number) => me.find(ix + a, iz + b) < 0;
      const W = gap(-1, 0), E = gap(1, 0), A = gap(0, -1), B = gap(0, 1), WA = gap(-1, -1), EA = gap(1, -1), WB = gap(-1, 1), EB = gap(1, 1), any = W || E || A || B || WA || EA || WB || EB;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const o = o0 + j * N + i, q = onTriangles(up.height, po, ox + (i - 1) / 4, oz + (j - 1) / 4); l.coarse[o] = q;
        if (!any) continue;
        const a = i - 1, b = 65 - i, e = j - 1, f = 65 - j; let near = F;
        // distance to each missing square, so that a point in the shared ring gets the same answer from both tiles
        const ox1 = a < 0 ? -a : b < 0 ? -b : 0, oz1 = e < 0 ? -e : f < 0 ? -f : 0;
        if (W) near = Math.min(near, Math.max(a, oz1)); if (E) near = Math.min(near, Math.max(b, oz1)); if (A) near = Math.min(near, Math.max(e, ox1)); if (B) near = Math.min(near, Math.max(f, ox1));
        if (WA) near = Math.min(near, Math.max(a, e)); if (EA) near = Math.min(near, Math.max(b, e)); if (WB) near = Math.min(near, Math.max(a, f)); if (EB) near = Math.min(near, Math.max(b, f));
        if (near < F) { const k = near <= 0 ? 0 : smoothstep(0, F, near); l.height[o] = k === 0 ? q : q + (l.height[o] - q) * k; }
      }
    }
  }
  let minY = 1e9, maxY = -1e9; for (const l of levels) for (let i = 0; i < l.height.length; i++) { const h = l.height[i]; if (h < minY) minY = h; if (h > maxY) maxY = h; }
  const m = levels[2], span = 256; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < m.count; i++) { x0 = Math.min(x0, m.ix[i] * span); x1 = Math.max(x1, (m.ix[i] + 1) * span); z0 = Math.min(z0, m.iz[i] * span); z1 = Math.max(z1, (m.iz[i] + 1) * span); }
  return { levels, minY, maxY, lakes: [], bounds: { x0, z0, x1, z1 } };
}
