import { clamp, lerp, smoothstep } from '../../shared/mathx.ts';
import { dcos, dsin } from '../dmath.ts';
import { way, type Point } from '../lap.ts';
import { RUN_UP, traceRoute, type Line, type Route } from '../route.ts';

/** What the land knows about the road that is to lie on it: metres to it, which side one is on (-1 left .. 1 right, 0 between two parts of it), how high it wants to be there, and whatever else the stage has said metre by metre */
export interface Near { far: number; side: number; high: number; more: number[] }
export interface Carpet { route: Route; line: Line; /** the metre of the road that is nearest to a point on the map */ s(x: number, n: number): number; read(x: number, z: number): Near }

/** a course through points [metre, value]; softly from one to the next, level at both ends */
export const course = (points: readonly (readonly [s: number, v: number])[]) => (s: number): number => { let i = 0; while (i < points.length - 2 && points[i + 1]![0] < s) i++; const [a, b] = [points[i]!, points[i + 1]!]; return lerp(a[1], b[1], smoothstep(a[0], b[0], s)); };
/** the same in straight lines: for a road that climbs steadily */
export const slope = (points: readonly (readonly [s: number, v: number])[]) => (s: number): number => { let i = 0; while (i < points.length - 2 && points[i + 1]![0] < s) i++; const [a, b] = [points[i]!, points[i + 1]!]; return lerp(a[1], b[1], clamp((s - a[0]) / (b[0] - a[0]), 0, 1)); };

const CELL = 8, REACH = 190, WIDE = 128, HALF = 13312;

/**
 * Land for a road that somebody has drawn: first the road, then the hills round it. The map is x to the east and n to the north, the way one goes; `points` are [x, n, radius of the bend there].
 * `high` says how high the road lies, metre by metre, and `more` whatever the stage wants to know beside it (how wide a gorge is, how steep a hillside). Between two parts of a road that
 * comes back above itself the land goes softly from the one to the other, so hairpins lie on one hillside.
 */
export function carpet(points: readonly (readonly [x: number, n: number, radius: number])[], length: number, high: (s: number) => number, more: readonly ((s: number, x: number, n: number) => number)[] = []): () => Carpet {
  let made: Carpet | null = null;
  return () => {
    if (made) return made; const { route } = way(points.map(([x, n, r]): Point => [x, -n, r]), length), line = traceRoute(route), k = 3 + more.length, step = 6, m = Math.floor((line.count - 1) / step) + 1;
    const px = new Float32Array(m), pz = new Float32Array(m), cs = new Float32Array(m), sn = new Float32Array(m), val = new Float32Array(m * k); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < m; i++) { const q = i * step, s = q - RUN_UP; px[i] = line.x[q]!; pz[i] = line.z[q]!; cs[i] = dcos(line.psi[q]!); sn[i] = dsin(line.psi[q]!); val[i * k] = high(s); more.forEach((f, j) => { val[i * k + 3 + j] = f(s, px[i]!, -pz[i]!); }); x0 = Math.min(x0, px[i]!); x1 = Math.max(x1, px[i]!); z0 = Math.min(z0, pz[i]!); z1 = Math.max(z1, pz[i]!); }
    // near the road: squares of eight metres, each of which asks everything within REACH
    const gx = Math.floor(x0 - REACH - 24), gz = Math.floor(z0 - REACH - 24), nx = Math.ceil((x1 - x0 + 2 * REACH + 48) / CELL) + 3, nz = Math.ceil((z1 - z0 + 2 * REACH + 48) / CELL) + 3, near = new Float32Array(nx * nz * k), sum = new Float32Array(nx * nz), best = new Float32Array(nx * nz).fill(1e9), at = new Float32Array(nx * nz);
    for (let i = 0; i < m; i++) {
      const X = px[i]!, Z = pz[i]!, a = Math.max(0, Math.floor((X - REACH - gx) / CELL)), b = Math.min(nx - 1, Math.ceil((X + REACH - gx) / CELL)), c = Math.max(0, Math.floor((Z - REACH - gz) / CELL)), d = Math.min(nz - 1, Math.ceil((Z + REACH - gz) / CELL));
      for (let v = c; v <= d; v++) for (let u = a; u <= b; u++) {
        const dx = gx + u * CELL - X, dz = gz + v * CELL - Z, d2 = dx * dx + dz * dz; if (d2 > REACH * REACH) continue; const o = v * nx + u, w = 1 / ((d2 + 30) * (d2 + 30)); sum[o]! += w; if (d2 < best[o]!) { best[o] = d2; at[o] = i * step - RUN_UP; }
        const across = dx * cs[i]! - dz * sn[i]!; near[o * k]! += w * val[i * k]!; near[o * k + 1]! += w * clamp(across / 12, -1, 1); for (let j = 3; j < k; j++) near[o * k + j]! += w * val[i * k + j]!;
      }
    }
    // far away: squares of 128 metres that ask a point of the road every hundred metres
    const nf = HALF * 2 / WIDE + 1, wide = new Float32Array(nf * nf * k), every = Math.round(96 / step);
    for (let v = 0; v < nf; v++) for (let u = 0; u < nf; u++) {
      const X = -HALF + u * WIDE, Z = -HALF + v * WIDE, o = (v * nf + u) * k; let all = 0, b2 = 1e12;
      for (let i = 0; i < m; i += every) { const dx = X - px[i]!, dz = Z - pz[i]!, d2 = dx * dx + dz * dz, w = 1 / ((d2 + 4000) * (d2 + 4000)) * 1e8; all += w; b2 = Math.min(b2, d2); wide[o]! += w * val[i * k]!; wide[o + 1]! += w * clamp((dx * cs[i]! - dz * sn[i]!) / 60, -1, 1); for (let j = 3; j < k; j++) wide[o + j]! += w * val[i * k + j]!; }
      wide[o]! /= all; wide[o + 1]! /= all; for (let j = 3; j < k; j++) wide[o + j]! /= all; wide[o + 2] = Math.sqrt(b2);
    }
    for (let o = 0; o < nx * nz; o++) { if (!sum[o]) { near[o * k + 2] = 1e6; continue; } near[o * k]! /= sum[o]!; near[o * k + 1]! /= sum[o]!; for (let j = 3; j < k; j++) near[o * k + j]! /= sum[o]!; near[o * k + 2] = Math.sqrt(best[o]!); }
    // a soft surface through the corners of the squares: no edges where they meet
    const out = new Float64Array(k), read = (g: Float32Array, n: number, rows: number, fx: number, fz: number, share: number) => {
      const u = clamp(Math.round(fx), 1, n - 2), v = clamp(Math.round(fz), 1, rows - 2), a = clamp(fx - u, -0.5, 0.5), b = clamp(fz - v, -0.5, 0.5);
      const wx0 = 0.5 * (0.5 - a) * (0.5 - a), wx1 = 0.75 - a * a, wx2 = 0.5 * (0.5 + a) * (0.5 + a), wz0 = 0.5 * (0.5 - b) * (0.5 - b), wz1 = 0.75 - b * b, wz2 = 0.5 * (0.5 + b) * (0.5 + b);
      for (let q = -1; q <= 1; q++) { const wz = (q < 0 ? wz0 : q ? wz2 : wz1) * share, o = ((v + q) * n + u) * k; for (let j = 0; j < k; j++) out[j]! += wz * (wx0 * g[o - k + j]! + wx1 * g[o + j]! + wx2 * g[o + k + j]!); }
    }, answer: Near = { far: 0, side: 0, high: 0, more: more.map(() => 0) };
    return made = {
      route, line,
      s(x, n) { const u = clamp(Math.round((x - gx) / CELL), 0, nx - 1), v = clamp(Math.round((-n - gz) / CELL), 0, nz - 1); const s = at[v * nx + u]!, i = Math.round((s + RUN_UP) / step); return s + clamp(-(x - px[i]!) * sn[i]! - (-n - pz[i]!) * cs[i]!, -9, 9); },
      read(x, z) {
        const fx = (x - gx) / CELL, fz = (z - gz) / CELL, inside = fx > 1.5 && fz > 1.5 && fx < nx - 2.5 && fz < nz - 2.5; out.fill(0); let share = 0;
        if (inside) { const d = Math.sqrt(best[Math.round(fz) * nx + Math.round(fx)]!); share = smoothstep(REACH - 16, REACH - 70, d); if (share > 0) read(near, nx, nz, fx, fz, share); }
        if (share < 1) read(wide, nf, nf, (x + HALF) / WIDE, (z + HALF) / WIDE, 1 - share);
        answer.high = out[0]!; answer.side = out[1]!; answer.far = out[2]!; for (let j = 3; j < k; j++) answer.more[j - 3] = out[j]!; return answer;
      },
    };
  };
}
