/** Tanks and panels from their outlines, for what motorcycle.ts has no word for. The outlines come from the clay in art/bikes, which counts right, ahead, up. */
import { type V, type UV, type Press, X, plus, mul, sub, steps } from './press.ts';
import { blue, sides } from './motorcycle.ts';

const { sin, cos, PI, abs, min, max, sign, sqrt, hypot } = Math;
const unit = (a: V) => mul(a, 1 / (hypot(...a) || 1)), cross = ([a, b, c]: V, [d, e, f]: V): V => [b * f - c * e, c * d - a * f, a * e - b * d];
/** paint without a print of its own: the first colour */
const plain = (m: string, uv?: UV) => uv ?? (m === 'paint' ? blue : undefined);
/** a place in the clay */
export const c = (x: number, ahead: number, up: number): V => [x, up, -ahead];
export const all = (...points: number[][]): V[] => points.map(([x, y, z]) => c(x, y, z));

export type Line = (at: number) => number;
/** A soft line through [place, value], places rising. It never swings out further than its points. */
export function line(...points: number[][]): Line {
  const n = points.length, d = points.slice(1).map((p, i) => (p[1] - points[i][1]) / (p[0] - points[i][0]));
  const m = points.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return x => {
    if (n < 2 || x <= points[0][0]) return points[0][1]; if (x >= points[n - 1][0]) return points[n - 1][1];
    const i = points.findIndex(p => p[0] > x) - 1, [a, u] = points[i], [b, v] = points[i + 1], h = b - a, t = (x - a) / h;
    return u * (2 * t ** 3 - 3 * t * t + 1) + h * m[i] * (t ** 3 - 2 * t * t + t) + v * (3 * t * t - 2 * t ** 3) + h * m[i + 1] * (t ** 3 - t * t);
  };
}
export interface Hull {
  /** half width */ wide: Line; /** the line along the top, where it is widest, along the bottom. With `up`: front, widest, back */ top: Line; belt: Line; low: Line;
  /** how square it is above and below the belt; 2 is an ellipse */ nt?: number; nb?: number;
  /** length of the round ends: back, front */ cap?: [number, number];
}
interface Cut { uv?: UV; /** a print of its own for each side: see `flank` */ sided?: (s: number) => UV; /** rings along it, points round it, at full detail */ n?: [number, number]; /** a part of the way round, from the top (or front), to the right */ part?: [number, number];
  /** another skin inside, of this */ lining?: string; /** thicker by */ grow?: number; /** beside the middle */ x?: number }
/** A body from its outlines, from the back to the front. `up`: it stands instead, and is given from its foot to its top. */
export function hull(p: Press, name: string, m: string, [from, to]: [number, number], { wide, top, belt, low, nt = 2.6, nb = 2.6, cap = [.03, .03] }: Hull, { uv, sided, n = [26, 32], part, lining, grow = 0, x: mid = 0 }: Cut = {}, up = false) {
  const ends = (t: number) => { const a = min(1, (t - from) / cap[0]), b = min(1, (to - t) / cap[1]), q = (k: number) => sqrt(max(0, 1 - (1 - k) ** 2)); return max(.002, q(a) * q(b)); };
  const at = (a: number, t: number, off = grow): V => {
    const e = ends(t), b = belt(t), s = sin(a), k = cos(a), over = k > 0, q = 2 / (over ? nt : nb), h = over ? top(t) - b : b - low(t);
    const side = mid + sign(s) * abs(s) ** q * (wide(t) + off) * e, high = b + sign(k) * abs(k) ** q * (h + off) * e; return up ? [side, t, -high] : [side, high, -t];
  };
  if (sided) return sides.forEach(s => hull(p, name, m, [from, to], { wide, top, belt, low, nt, nb, cap }, { uv: sided(s), n: [n[0], n[1] >> 1], part: s > 0 ? [0, PI] : [-PI, 0], lining, grow, x: mid }, up));
  const whole = !part, bits = max(6, p.lod === 2 ? min(8, n[1]) : p.lod ? Math.round(n[1] * .5) : n[1]), rings = p.lod === 2 ? 5 : p.lod ? Math.round(n[0] * .5) : n[0], [a, b] = part ?? [-PI, PI];
  // The steepest part of a flattened ring is where the sine is small: more places there.
  const round = steps(bits, 0, 1).map(t => { const v = a + (b - a) * t; return v - .1 * sin(4 * v); }), along = steps(rings, 0, 1).map(t => from + (to - from) * (.35 * t + .65 * (.5 - .5 * cos(PI * t))));
  const out = (u: number, t: number, off: number) => { const o = min(max(t, from + .002), to - .002); return cross(sub(at(u + .02, o, off), at(u - .02, o, off)), sub(at(u, min(to, o + .004), off), at(u, max(from, o - .004), off))); };
  const facing = up ? -1 : 1, skin = (mat: string, off: number, f: number) => p.skin(name, mat, round, along, (u, t) => at(u, t, off), (u, t) => mul(out(u, t, off), f * facing), plain(mat, uv), 1, whole);
  skin(m, grow, 1); if (lining) skin(lining, grow - .005, -1);
}

/** The print on the two sides of a tank, seen from the side: the right one in the upper quarter of the page, the left one below it. `flank` in bike_print.py is the same. From how far back to how far ahead, the top, page widths a metre. */
export const flank = (back: number, front: number, top: number, k: number) => (s: number): UV => ([, y, z]) => [.01 + (s > 0 ? -z - back : front + z) * k, (s > 0 ? .006 : .258) + (top - y) * k];
/** An engine housing: an outline seen from the side, [ahead, up], as wide as 2 half, with its edges rounded off. */
export function block(p: Press, name: string, m: string, outline: number[][], half: number, { r = .016, x = 0, uv = undefined as UV | undefined } = {}) {
  const n = p.count(5, 2, 1), my = outline.reduce((a, q) => a + q[0], 0) / outline.length, mz = outline.reduce((a, q) => a + q[1], 0) / outline.length, N = outline.length;
  const ring: number[][] = outline.flatMap((q, i) => { const a = outline[(i + N - 1) % N], b = outline[(i + 1) % N], k = p.lod === 2 ? 0 : .28; return steps(n).map(t => { const u = [q[0] + (a[0] - q[0]) * k, q[1] + (a[1] - q[1]) * k], v = [q[0] + (b[0] - q[0]) * k, q[1] + (b[1] - q[1]) * k], s = 1 - t; return [s * s * u[0] + 2 * s * t * q[0] + t * t * v[0], s * s * u[1] + 2 * s * t * q[1] + t * t * v[1]]; }); }); ring.push(ring[0]);
  const idx = ring.map((_, i) => i), rows = p.lod === 2 ? [[-half, 0], [half, 0]] : [[-half, r], [-half + r * .3, r * .3], [-half + r, 0], [half - r, 0], [half - r * .3, r * .3], [half, r]];
  const at = (i: number, j: number): V => { const [y, z] = ring[i], [s, k] = rows[j], d = hypot(y - my, z - mz) || 1, f = 1 - k / d; return c(x + s, my + (y - my) * f, mz + (z - mz) * f); };
  const out = (i: number, j: number): V => { const a = ring[(i + idx.length - 2) % (idx.length - 1)], b = ring[(i + 1) % (idx.length - 1)], e: V = [0, -(b[0] - a[0]), -(b[1] - a[1])], w = (ring[i][0] - my) * -(b[1] - a[1]) + (ring[i][1] - mz) * (b[0] - a[0]), v = unit(mul(e, w < 0 ? -1 : 1)), f = rows.length === 2 ? 0 : [-1, -.6, 0, 0, .6, 1][j]; return plus(mul([0, v[1], v[2]], 1 - abs(f) * .8), X, f); };
  p.skin(name, m, idx, rows.map((_, j) => j), at, (i, j) => { const q = at(i, j), d: V = [0, q[1] - mz, q[2] + my]; const o = out(i, j); return o[1] * d[1] + o[2] * d[2] < 0 ? [o[0], -o[1], -o[2]] : o; }, uv, 1, true);
  for (const j of [0, rows.length - 1]) p.skin(name, m, idx, [1, .001], (i, k) => { const q = at(i, j); return [q[0], mz + (q[1] - mz) * k, -my + (q[2] + my) * k]; }, j ? X : mul(X, -1), uv, 1, true);
}
