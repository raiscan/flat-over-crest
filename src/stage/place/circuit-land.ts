import { clamp } from '../../shared/mathx.ts';
import type { Circuit } from '../circuit.ts';
import { Grid } from '../grid.ts';
import { RUN_UP, traceRoute } from '../route.ts';
import type { Pool } from './plain.ts';

/** half the side of the square in which it is known exactly, and of its cells */
const HALF = 640, CELL = 8;

/** How far a place is from the middle of the road of a circuit: metres, below zero inside the lap. The land of a circuit is drawn with it: a bank all round, woods from there on */
export function beside(c: Circuit): (x: number, z: number) => number {
  let made: Grid | null = null;
  const make = (): Grid => {
    const g = new Grid(HALF * 2 / CELL + 1, CELL, -HALF, -HALF), line = traceRoute(c.route), L = c.plan.length, n = Math.floor(L / 6), x = new Float64Array(n), z = new Float64Array(n); for (let i = 0; i < n; i++) { x[i] = line.x[RUN_UP + i * 6]; z[i] = line.z[RUN_UP + i * 6]; }
    for (let j = 0; j < g.n; j++) for (let i = 0; i < g.n; i++) { const px = -HALF + i * CELL, pz = -HALF + j * CELL; let best = 1e18, inside = false;
      for (let q = 0; q < n; q++) { const w = (q + 1) % n, ax = x[q], az = z[q], ux = x[w] - ax, uz = z[w] - az, t = clamp(((px - ax) * ux + (pz - az) * uz) / (ux * ux + uz * uz), 0, 1), dx = px - ax - ux * t, dz = pz - az - uz * t, d = dx * dx + dz * dz; if (d < best) best = d; if (az > pz !== z[w] > pz && px < ax + ux * (pz - az) / uz) inside = !inside; }
      g.h[j * g.n + i] = (inside ? -1 : 1) * Math.sqrt(best); }
    return g;
  };
  return (x, z) => { const g = made ??= make(), a = clamp(x, -HALF + 16, HALF - 16), b = clamp(z, -HALF + 16, HALF - 16), ox = x - a, oz = z - b; return g.smooth(a, b) + Math.sqrt(ox * ox + oz * oz); };
}

/** still water: the points of its middle, half as wide as that there, and how high it stands */
export function still(y: number, points: readonly (readonly [x: number, z: number, half: number])[]): Pool {
  const x: number[] = [], z: number[] = [], half: number[] = []; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
  for (let i = 0; i + 1 < points.length; i++) { const [ax, az, ah] = points[i]!, [bx, bz, bh] = points[i + 1]!, n = Math.max(1, Math.round(Math.sqrt((bx - ax) ** 2 + (bz - az) ** 2) / 4)); for (let q = 0; q < n + (i + 2 === points.length ? 1 : 0); q++) { const t = q / n, e = t * t * (3 - 2 * t); x.push(ax + (bx - ax) * t); z.push(az + (bz - az) * t); half.push(ah + (bh - ah) * e); } }
  for (let i = 0; i < x.length; i++) { x0 = Math.min(x0, x[i]! - half[i]!); x1 = Math.max(x1, x[i]! + half[i]!); z0 = Math.min(z0, z[i]! - half[i]!); z1 = Math.max(z1, z[i]! + half[i]!); }
  return { s: -999 /* not beside any one part of the road */, side: 1, ford: false, y, count: x.length, x: Float32Array.from(x), z: Float32Array.from(z), half: Float32Array.from(half), box: [x0, z0, x1, z1] };
}
