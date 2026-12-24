import { Grid } from './grid.ts';
import { Rng, hash01 } from '../shared/rng.ts';

/**
 * Water running over a height field. `order` lists the cells from the outlets upwards, `recv` is where each cell drains to,
 * `area` how much land (m2) drains through it. Hollows are routed over their lowest rim, so every cell reaches the edge.
 */
export class Flow {
  order: Int32Array; recv: Int32Array; area: Float32Array; filled: Float32Array;
  private next: Int32Array; private head: Int32Array; private seen: Uint8Array;
  private static LEVELS = 4096;
  constructor(public n: number) {
    const c = n * n; this.order = new Int32Array(c); this.recv = new Int32Array(c); this.area = new Float32Array(c); this.filled = new Float32Array(c);
    this.next = new Int32Array(c); this.head = new Int32Array(Flow.LEVELS); this.seen = new Uint8Array(c);
  }
  /** priority flood with height buckets instead of a heap: linear time, and the small rounding does no harm */
  route(h: Float32Array, cell: number, jx?: Float32Array, jz?: Float32Array): void {
    const { n, order, recv, area, filled, next, head, seen } = this, c = n * n, L = Flow.LEVELS;
    let lo = Infinity, hi = -Infinity; for (let i = 0; i < c; i++) { const v = h[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
    const k = (L - 1) / Math.max(1e-3, hi - lo); head.fill(-1); seen.fill(0);
    const push = (i: number, f: number, r: number, cur: number) => {
      seen[i] = 1; filled[i] = f; recv[i] = r; let b = ((f - lo) * k) | 0; if (b < cur) b = cur; next[i] = head[b]; head[b] = i;
    };
    for (let i = 0; i < n; i++) for (const e of [i, (n - 1) * n + i, i * n, i * n + n - 1]) if (!seen[e]) push(e, h[e], e, 0);
    let m = 0;
    for (let b = 0; b < L; b++) while (head[b] >= 0) {
      const i = head[b]; head[b] = next[i]; order[m++] = i; const f = filled[i], x = i % n, z = (i / n) | 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if ((dx | dz) === 0) continue; const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= n || Z >= n) continue;
        const q = Z * n + X; if (seen[q]) continue;
        const v = h[q]; push(q, v > f ? v : f, i, b);
      }
    }
    // where the ground really falls, follow the steepest way down instead of the order the flood arrived in
    for (let i = 0; i < c; i++) {
      const x = i % n, z = (i / n) | 0; if (x === 0 || z === 0 || x === n - 1 || z === n - 1 || filled[i] > h[i]) continue;
      let best = 0, at = -1;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if ((dx | dz) === 0) continue; const q = i + dz * n + dx; let s = h[i] - h[q]; if (s <= 0) continue;
        if (jx && jz) { const u = dx + jx[q] - jx[i], v = dz + jz[q] - jz[i]; s /= Math.sqrt(u * u + v * v); } else if (dx !== 0 && dz !== 0) s *= 0.70710678;
        if (s > best && filled[q] < filled[i]) { best = s; at = q; }
      }
      if (at >= 0) recv[i] = at;
    }
    area.fill(cell * cell);
    for (let m2 = c - 1; m2 >= 0; m2--) { const i = order[m2], r = recv[i]; if (r !== i) area[r] += area[i]; }
  }
}

/**
 * Mountains shaped by their rivers. Every cell drains into a neighbour; its height is its neighbour's height plus the slope a
 * river of that size keeps (steep little gullies, gentle main rivers). Doing this again and again lets valleys branch and
 * ridges form between them. `slope1` = slope where one square kilometre drains through; `talus` = steepest hillside.
 * `fixed` cells (valley floors, the outer edge) never move.
 * The cells are treated as points shaken off their grid (`shake`), otherwise water only knows eight directions and valleys come out ruler-straight.
 */
export function riverHills(g: Grid, slope1: Float32Array, talus: Float32Array, fixed: Uint8Array, iterations: number, pull: number, creep: number, rough: Float32Array, shake: number): Flow {
  const { n, cell, h } = g, flow = new Flow(n), tmp = new Float32Array(n * n), jx = new Float32Array(n * n), jz = new Float32Array(n * n);
  for (let i = 0; i < jx.length; i++) { jx[i] = (hash01(i, n, shake) - 0.5) * 0.84; jz[i] = (hash01(i, n, shake + 1) - 0.5) * 0.84; }
  for (let it = 0; it < iterations; it++) {
    flow.route(h, cell, jx, jz); const { order, recv, area } = flow;
    for (let m = 0; m < order.length; m++) {
      const i = order[m], r = recv[i]; if (r === i || fixed[i]) continue;
      const ddx = (r % n) - (i % n) + jx[r] - jx[i], ddz = ((r / n) | 0) - ((i / n) | 0) + jz[r] - jz[i], dist = cell * Math.sqrt(ddx * ddx + ddz * ddz);
      // steep at the top, easing off smoothly as the stream grows: hollow lower slopes instead of flat facets
      const s = 1 / (1 / talus[i] + Math.sqrt(area[i] * 1e-6) / slope1[i]), want = h[r] + dist * s * rough[i];
      h[i] += (want - h[i]) * pull;
    }
    // soil creep rounds the tops
    tmp.set(h); for (let z = 1; z < n - 1; z++) for (let x = 1; x < n - 1; x++) { const i = z * n + x; if (!fixed[i]) h[i] += ((tmp[i - 1] + tmp[i + 1] + tmp[i - n] + tmp[i + n]) * 0.25 - tmp[i]) * creep; }
  }
  return flow;
}

/** soil creep plus slopes that slip when they are too steep */
export function relax(h: Float32Array, tmp: Float32Array, n: number, cell: number, creep: number, talus: number): void {
  const lim = talus * cell, lim2 = lim * 1.41421356;
  tmp.set(h);
  for (let z = 1; z < n - 1; z++) for (let x = 1; x < n - 1; x++) {
    const i = z * n + x, v = tmp[i], a = tmp[i - 1], b = tmp[i + 1], c = tmp[i - n], d = tmp[i + n];
    let move = (a + b + c + d - 4 * v) * 0.25 * creep, slip = 0;
    const e1 = a - v, e2 = b - v, e3 = c - v, e4 = d - v;
    if (e1 > lim) slip += e1 - lim; else if (e1 < -lim) slip += e1 + lim;
    if (e2 > lim) slip += e2 - lim; else if (e2 < -lim) slip += e2 + lim;
    if (e3 > lim) slip += e3 - lim; else if (e3 < -lim) slip += e3 + lim;
    if (e4 > lim) slip += e4 - lim; else if (e4 < -lim) slip += e4 + lim;
    const f1 = tmp[i - n - 1] - v, f2 = tmp[i + n + 1] - v; if (f1 > lim2) slip += f1 - lim2; else if (f1 < -lim2) slip += f1 + lim2;
    if (f2 > lim2) slip += f2 - lim2; else if (f2 < -lim2) slip += f2 + lim2;
    h[i] = v + move + slip * 0.12;
  }
}

/** Rain drops that run down, pick up soil where they are fast and drop it where they slow: gullies and little fans. */
export function droplets(g: Grid, rng: Rng, count: number, strength: number, keep: Float32Array): void {
  const { n, cell, h } = g, inv = 1 / cell, lim = n - 4;
  // work on a copy in cell units so that slopes are plain differences
  const m = new Float32Array(n * n); for (let i = 0; i < m.length; i++) m[i] = h[i] * inv;
  for (let c = 0; c < count; c++) {
    let x = 3 + rng.next() * (n - 7), z = 3 + rng.next() * (n - 7), dx = 0, dz = 0, speed = 1, water = 1, load = 0;
    for (let step = 0; step < 48; step++) {
      const i = x | 0, j = z | 0, u = x - i, v = z - j, o = j * n + i;
      const a = m[o], b = m[o + 1], cc = m[o + n], d = m[o + n + 1];
      const gx = (b - a) * (1 - v) + (d - cc) * v, gz = (cc - a) * (1 - u) + (d - b) * u, y = (a * (1 - u) + b * u) * (1 - v) + (cc * (1 - u) + d * u) * v;
      dx = dx * 0.25 - gx * 0.75; dz = dz * 0.25 - gz * 0.75;
      const len = Math.sqrt(dx * dx + dz * dz); if (len < 1e-7) break; dx /= len; dz /= len;
      const X = x + dx, Z = z + dz; if (X < 3 || Z < 3 || X > lim || Z > lim) break;
      const I = X | 0, J = Z | 0, U = X - I, V = Z - J, O = J * n + I;
      const y2 = (m[O] * (1 - U) + m[O + 1] * U) * (1 - V) + (m[O + n] * (1 - U) + m[O + n + 1] * U) * V, dy = y2 - y;
      const cap = Math.max(-dy, 0.01) * speed * water * 5 * strength;
      if (dy > 0 || load > cap) {
        const put = dy > 0 ? Math.min(dy, load) : (load - cap) * 0.3; load -= put;
        m[o] += put * (1 - u) * (1 - v); m[o + 1] += put * u * (1 - v); m[o + n] += put * (1 - u) * v; m[o + n + 1] += put * u * v;
      } else {
        const take = Math.min((cap - load) * 0.3, -dy); load += take;
        // spread over the neighbours too, otherwise the drops dig trenches one cell wide
        const t = take * 0.6, w = take * 0.4 / 8;
        m[o] -= t * (1 - u) * (1 - v); m[o + 1] -= t * u * (1 - v); m[o + n] -= t * (1 - u) * v; m[o + n + 1] -= t * u * v;
        m[o - 1] -= w; m[o + 2] -= w; m[o - n] -= w; m[o - n + 1] -= w; m[o + n - 1] -= w; m[o + n + 2] -= w; m[o + 2 * n] -= w; m[o + 2 * n + 1] -= w;
      }
      const s2 = speed * speed - dy * 8; speed = s2 > 0.04 ? Math.sqrt(s2) : 0.2; if (speed > 4) speed = 4; water *= 0.97; x = X; z = Z;
    }
  }
  for (let i = 0; i < m.length; i++) h[i] += (m[i] * cell - h[i]) * keep[i];
}
