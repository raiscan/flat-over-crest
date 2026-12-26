import { Surface, type StageSpec } from '../../contracts.ts';
import { saturate, smoothstep } from '../../shared/mathx.ts';
import type { Noise2 } from '../../shared/noise.ts';
import { Rng } from '../../shared/rng.ts';
import type { Land } from '../land.ts';
import type { Track } from '../profile.ts';
import { findWater, type Pool } from './plain.ts';

/** this easy, and the creek has dried up; the harder roads go through water, and somebody lives in it */
export const parched = (spec: StageSpec): boolean => spec.difficulty < 0.4;

/**
 * The land of red sand: dunes that lie right across the way we travel, one behind the other, each with a long side towards the wind and a short one behind; hard flats
 * between them; low hills with flat tops and broken edges; and more of those on the horizon. u = metres along the way we travel, v = across.
 */
export function redLand(spec: StageSpec, N: Noise2, M: Noise2): (u: number, v: number) => number {
  const rng = new Rng(spec.seed, 717), lean = rng.range(0.2, 0.42) * (rng.chance(0.5) ? 1 : -1), apart = rng.range(235, 290), shift = rng.range(0, apart);
  return (u, v) => {
    const k = (u + lean * v + 46 * N.at(u / 640, v / 640) + shift) / apart, i = Math.floor(k), f = k - i, up = f < 0.62 ? f / 0.62 : (1 - f) / 0.38;
    const sand = smoothstep(-0.30, 0.12, N.fbm(u / 1700 + 9, v / 1700, 2)), tall = 7.6 * (0.35 + 0.65 * saturate(0.5 + 0.9 * M.at(v / 520 + i * 3.7, 8.1)));
    let h = tall * sand * smoothstep(0.22, 1, up) + 3.4 * N.fbm(u / 1500, v / 1500, 2) + 0.7 * M.fbm(u / 90, v / 90, 2);
    // hard red beds that wind and rare rain have eaten away from the edges
    const b = M.fbm(u / 1250 + 20, v / 1250, 2) + 0.018 * N.at(u / 61, v / 61), low = smoothstep(0.18, 0.27, b), high = smoothstep(0.36, 0.42, b); h += 24 * low + 13 * high + 6 * low * (1 - low) * M.at(u / 33, v / 33);
    const far = Math.sqrt(u * u + v * v); if (far > 2600) h += smoothstep(2600, 4400, far) * (92 * smoothstep(0.14, 0.21, N.fbm(u / 3500 + 4, v / 3500, 2) + 0.02 * M.at(u / 300, v / 300)) + 5 * M.fbm(u / 420, v / 420, 2));
    return h;
  };
}

/** How densely trees stand, 0..1: a line of gums wherever water runs once in ten years, thin scrub in patches, and a great deal of nothing */
export function creekWood(n: Noise2, x: number, z: number): number {
  const vein = saturate(1 - Math.abs(n.at(x / 430 + 11, z / 430)) * 10), patch = n.fbm(x / 78, z / 78 + 7, 2);
  return saturate(0.035 + 0.7 * smoothstep(0, 0.7, vein) * smoothstep(-0.25, 0.2, n.at(x / 190, z / 190 + 5)) + 0.32 * smoothstep(0.22, 0.5, patch));
}

/** A billabong beside the road and a creek across it. In the dry season only its sand is left. And holes in the road that dust as fine as flour has filled to the brim */
export function thirstyWater(spec: StageSpec, land: Land, track: Track): Pool[] {
  const pools = findWater(spec, track, true, (x, z) => land.near.bilinear(x, z), true); if (parched(spec)) for (const p of pools) if (p.ford) p.dry = true;
  const r = track.road, up = -r.s0, L = r.length, rng = new Rng(spec.seed, 8282), holes: number[] = [], want = Math.round(L / 700);
  for (let t = 0; t < 400 && holes.length < want; t++) {
    const s = Math.round(L * rng.range(0.07, 0.94)), long = rng.int(13, 26); let bend = 0; for (let q = -20; q <= long + 40; q += 4) bend = Math.max(bend, Math.abs(r.k[s + up + q]));
    if (bend > 0.007 || Math.abs(r.grade[s + up]) > 0.05 || holes.some(h => Math.abs(h - s) < 260) || track.jumps.some(j => Math.abs(j.s - s) < 90) || pools.some(p => p.ford && Math.abs(p.s - s) < 110)) continue;
    holes.push(s); for (let q = 0; q < long; q++) r.surface[s + up + q] = Surface.Sand;
  }
  return pools;
}
