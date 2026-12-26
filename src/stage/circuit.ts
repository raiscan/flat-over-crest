import type { SurfaceId } from '../contracts.ts';
import { clamp, lerp, smoothstep } from '../shared/mathx.ts';
import { datan2 } from './dmath.ts';
import { ring, type Point } from './lap.ts';
import type { RoadData } from '../contracts.ts';
import { RUN_UP, type Route } from './route.ts';

/**
 * A rallycross circuit, drawn by hand: a short lap that is driven several times, part tar and part loose, with a second, longer way round one of its corners
 * (the joker), which everybody has to take once in a race. x to the east, z to the south, metres before the whole map is brought to its length.
 */
export interface CircuitPlan {
  length: number; /** the line, on the straight that leads from the last bend to the first */ start: [number, number]; bends: Point[];
  /** half the width of the road, and at the start */ half: number; grid: number;
  /** loose stretches: from, to, metres along the lap */ loose: [number, number, SurfaceId][];
  /** where the car is thrown up: metres along the lap, half as long as the hump, how high */ humps: [number, number, number][];
  /** the longer way: leaves the road at `from`, comes back at `to`, and goes through these points; half its width */
  joker: { from: number; to: number; by: [number, number][]; half: number };
  splits: number[]; names: [number, string][];
}
export interface Lane { x: Float32Array; z: Float32Array; psi: Float32Array; count: number }
export interface Circuit { plan: CircuitPlan; route: Route; /** the scale of the map */ k: number; half(s: number): number; surface(s: number): SurfaceId | null; joker(road: RoadData): Lane }

const round = (s: number, L: number) => ((s % L) + L) % L;
export function circuit(plan: CircuitPlan): Circuit {
  const L = plan.length, { route, k } = ring(plan.bends, plan.start, L);
  return {
    plan, route, k,
    half: s => { const q = round(s, L), near = Math.min(q, L - q); return lerp(plan.grid, plan.half, smoothstep(55, 110, near)); },
    surface: s => plan.loose.find(([a, b]) => { const q = round(s, L); return q >= a && q < b; })?.[2] ?? null,
    joker(road) { // a smooth line through its points, which leaves the road and joins it again in the direction of travel
      const { from, to, by } = plan.joker, on = (s: number): [number, number] => { const i = clamp(Math.round(s) + RUN_UP, 0, road.count - 1); return [road.x[i]!, road.z[i]!]; };
      const P = [on(from - 14), on(from), ...by.map(([x, z]): [number, number] => [x * k, z * k]), on(to), on(to + 14)], raw: [number, number][] = [];
      for (let i = 1; i < P.length - 2; i++) for (let q = 0; q < 60; q++) { const t = q / 60, [a, b, c, d] = [P[i - 1]!, P[i]!, P[i + 1]!, P[i + 2]!], at = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); raw.push([at(0), at(1)]); }
      raw.push(P[P.length - 2]!); const line: [number, number][] = [raw[0]!]; let left = 1;
      for (let i = 1; i < raw.length; i++) { let [x, z] = raw[i - 1]!; const [X, Z] = raw[i]!; let d = Math.sqrt((X - x) ** 2 + (Z - z) ** 2); while (d >= left) { const f = left / d; x += (X - x) * f; z += (Z - z) * f; d -= left; line.push([x, z]); left = 1; } left -= d; }
      const n = line.length, x = Float32Array.from(line, p => p[0]), z = Float32Array.from(line, p => p[1]), psi = new Float32Array(n);
      for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); psi[i] = datan2(-(x[b]! - x[a]!), -(z[b]! - z[a]!)); if (i) psi[i] = psi[i]! - 2 * Math.PI * Math.round((psi[i]! - psi[i - 1]!) / (2 * Math.PI)); }
      return { x, z, psi, count: n };
    },
  };
}
/** how sharply a lane bends at the most, 1/m */
export const sharpest = (l: Lane): number => { let m = 0; for (let i = 4; i < l.count - 4; i++) m = Math.max(m, Math.abs(l.psi[i + 4]! - l.psi[i - 4]!) / 8); return m; };
