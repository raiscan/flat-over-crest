import type { Coast } from '../../stage/coast.ts';

/** The picture of the shore, `n` x `n` places on a square: how much the way of the swell differs from a straight one, how much of it arrives, metres to the shore, sand. */
export interface ShoreMap { n: number; x0: number; z0: number; size: number; data: Float32Array }

const START = 1e9;
/**
 * How the swell finds its way in. Over shallow ground waves run more slowly: that is why their crests turn until they lie along the beach, bend round
 * capes and grow weak behind them. The time to every place is found by sweeping over the picture until nothing changes (Zhao's fast sweeping).
 */
export function traceSwell(coast: Coast, half: number, n: number, k: number): ShoreMap {
  const size = half * 2, cell = size / (n - 1), x0 = -half, z0 = -half, slow = new Float32Array(n * n), T = new Float64Array(n * n).fill(START), data = new Float32Array(n * n * 4), { swellX: dx, swellZ: dz } = coast;
  for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++, o++) {
    const x = x0 + i * cell, z = z0 + j * cell, e = coast.edge(x, z), sand = coast.isle < 0 && e > -900 ? coast.shore(coast.along(x, z), [0, 0, 0])[2] : 0, off = -e - 8 * sand;
    const deep = coast.isle >= 0 && coast.isles[coast.isle].far ? 99 /* what far islands do to the waves nobody could tell from here */ : off <= 0 ? 0.55 : sand * Math.max(0.6, 0.034 * off + 0.00016 * off * off) + (1 - sand) * (2.5 + 0.12 * off); slow[o] = 1 / Math.sqrt(Math.tanh(Math.min(6, k * deep)));
    data[o * 4 + 2] = Math.min(400, off); data[o * 4 + 3] = sand; if (i === 0 || j === 0 || i === n - 1 || j === n - 1) T[o] = x * dx + z * dz;
  }
  // from the open sea alone: on the other three sides the straight way would run through the land
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (i === 0 || j === 0 || i === n - 1 || j === n - 1) { const o = j * n + i, inward = (i === 0 ? dx : i === n - 1 ? -dx : 0) + (j === 0 ? dz : j === n - 1 ? -dz : 0); if (inward <= 0 || data[o * 4 + 2] < 60) T[o] = START; }
  for (let round = 0; round < 8; round++) {
    const right = round & 1, down = round & 2;
    for (let jj = 0; jj < n; jj++) { const j = down ? jj : n - 1 - jj; for (let ii = 0; ii < n; ii++) {
      const i = right ? ii : n - 1 - ii, o = j * n + i, a = Math.min(i > 0 ? T[o - 1] : START * 9, i < n - 1 ? T[o + 1] : START * 9), b = Math.min(j > 0 ? T[o - n] : START * 9, j < n - 1 ? T[o + n] : START * 9), f = slow[o] * cell;
      const lo = Math.min(a, b), hi = Math.max(a, b), t = hi - lo >= f ? lo + f : (a + b + Math.sqrt(2 * f * f - (a - b) * (a - b))) / 2; if (t < T[o]) T[o] = t;
    } }
  }
  for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++, o++) {
    const l = i > 0 ? o - 1 : o, r = i < n - 1 ? o + 1 : o, u = j > 0 ? o - n : o, d = j < n - 1 ? o + n : o, gx = T[r] - T[l], gz = T[d] - T[u], g = Math.hypot(gx, gz) || 1, straight = (gx * dx + gz * dz) / g, t = Math.max(0, Math.min(1, (straight + 0.25) / 1.05));
    data[o * 4] = T[o] - (x0 + i * cell) * dx - (z0 + j * cell) * dz; data[o * 4 + 1] = 0.12 + 0.88 * t * t * (3 - 2 * t);
  }
  const tmp = new Float32Array(n * n); for (let round = 0; round < 2; round++) { for (let o = 0; o < tmp.length; o++) tmp[o] = data[o * 4 + 1]; for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const o = j * n + i; data[o * 4 + 1] = (tmp[o] * 2 + tmp[o - 1] + tmp[o + 1] + tmp[o - n] + tmp[o + n]) / 6; } }
  return { n, x0, z0, size, data };
}

/** Where there is sea at all, in squares that double in size: nobody draws water under the hills. */
export class Waters {
  private sets: { half: number; levels: Uint8Array[] }[] = [];
  constructor(coast: Coast) {
    for (const half of [8192, 32768]) { const n = 256, cell = half * 2 / n, a = new Uint8Array(n * n), reach = cell * 0.75 + 30; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) a[j * n + i] = coast.edge(-half + (i + 0.5) * cell, -half + (j + 0.5) * cell) < reach ? 1 : 0;
      const levels = [a]; for (let m = n / 2; m >= 1; m /= 2) { const p = levels[levels.length - 1], q = new Uint8Array(m * m); for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) q[j * m + i] = p[j * 4 * m + i * 2] | p[j * 4 * m + i * 2 + 1] | p[j * 4 * m + 2 * m + i * 2] | p[j * 4 * m + 2 * m + i * 2 + 1]; levels.push(q); }
      this.sets.push({ half, levels }); }
  }
  /** is there water on the square from (x, z), `size` metres wide? Squares lie on multiples of their size */
  wet(x: number, z: number, size: number): boolean {
    const s = Math.max(Math.abs(x), Math.abs(z), Math.abs(x + size), Math.abs(z + size)) <= 8192 ? this.sets[0] : this.sets[1], cell = s.half * 2 / 256; let l = 0; while (cell * 2 ** (l + 1) <= size) l++; const n = 256 >> l, w = cell * 2 ** l;
    const i = Math.floor((x + s.half) / w), j = Math.floor((z + s.half) / w); return i < 0 || j < 0 || i >= n || j >= n ? true : s.levels[l][j * n + i] === 1;
  }
}
