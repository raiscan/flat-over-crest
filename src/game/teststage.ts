/** A quick make-believe stage with the same shape of data as the real generator, for working on the renderer. */
import { LEVEL_CELL, TILE_N, type RoadData, type ScatterGroup, type StageData, type TerrainLevel } from '../contracts.ts';
import { Noise2 } from '../shared/noise.ts';
import { Rng } from '../shared/rng.ts';
import { clamp, lerp, smoothstep } from '../shared/mathx.ts';

export function testStage(): StageData {
  const noise = new Noise2(5), rng = new Rng(5), s0 = -80, count = 1000, L = 740;
  const f = () => new Float32Array(count);
  const road: RoadData = { count, s0, length: L, x: f(), y: f(), z: f(), psi: f(), k: f(), grade: f(), bank: f(), halfL: f().fill(3.5), halfR: f().fill(3.5), surface: new Uint8Array(count) };
  let x = 0, z = 380, psi = 0;
  for (let i = 0; i < count; i++) {
    const s = s0 + i, k = s < 20 ? 0 : 0.016 * Math.sin(s / 34) * smoothstep(20, 80, s) + 0.006 * Math.sin(s / 13);
    road.x[i] = x; road.z[i] = z; road.psi[i] = psi; road.k[i] = k; road.bank[i] = -k * 1.2; x -= Math.sin(psi); z -= Math.cos(psi); psi += k;
  }
  const land = (x: number, z: number) => noise.fbm(x / 420, z / 420, 5) * 46 + noise.fbm(x / 90, z / 90, 4) * 7 + Math.max(0, Math.hypot(x, z) - 700) * 0.12 * (0.7 + 0.6 * noise.fbm(x / 1500, z / 1500, 3));
  const raw = Array.from({ length: count }, (_, i) => land(road.x[i], road.z[i]));
  for (let i = 0; i < count; i++) { let a = 0, w = 0; for (let j = -45; j <= 45; j++) { const g = Math.exp(-j * j / 700), q = clamp(i + j, 0, count - 1); a += raw[q] * g; w += g; } road.y[i] = a / w + 0.5 * Math.sin((s0 + i) / 21); }
  for (let i = 0; i < count; i++) road.grade[i] = road.y[Math.min(count - 1, i + 1)] - road.y[Math.max(0, i - 1)];
  const near = (x: number, z: number) => {
    let best = 1e9, bi = 0;
    for (let i = 0; i < count; i += 8) { const q = (x - road.x[i]) ** 2 + (z - road.z[i]) ** 2; if (q < best) { best = q; bi = i; } }
    for (let i = Math.max(0, bi - 8); i <= Math.min(count - 1, bi + 8); i++) { const q = (x - road.x[i]) ** 2 + (z - road.z[i]) ** 2; if (q < best) { best = q; bi = i; } }
    const p = road.psi[bi], dx = x - road.x[bi], dz = z - road.z[bi];
    return { d: dx * Math.cos(p) - dz * Math.sin(p), along: -dx * Math.sin(p) - dz * Math.cos(p), i: bi, r: Math.sqrt(best) };
  };
  const at = (x: number, z: number, cell: number) => {
    const n = near(x, z), h = land(x, z), a = Math.abs(n.d);
    let y = h, wet = 0, growth = 200, rock = 0;
    if (n.r < 60) {
      const i = clamp(n.i + n.along, 0, count - 2), i0 = Math.floor(i), base = lerp(road.y[i0], road.y[i0 + 1], i - i0), s = s0 + i;
      const crown = -0.012 * a, rut = (q: number) => Math.exp(-(((a - q) / 0.33) ** 2));
      const wob = 0.12 * noise.at(s / 9, 3.3);
      let surf = base + road.bank[i0] * n.d + crown - 0.045 * rut(0.82 + wob) * (0.6 + 0.6 * noise.at(s / 5, n.d > 0 ? 9 : 4)) + 0.02 * noise.fbm(x / 1.7, z / 1.7, 3);
      const hole = smoothstep(0.42, 0.75, noise.at(x / 3.1 + 40, z / 3.1)) * smoothstep(3.4, 2.4, a); surf -= hole * 0.06;
      wet = clamp(hole * 1.3 + 0.55 * rut(0.82 + wob) * smoothstep(0, 0.5, noise.at(s / 14, 77)), 0, 1);
      const ditch = -0.45 * Math.exp(-(((a - 4.9) / 0.7) ** 2)), edge = smoothstep(3.4, 4.6, a), out = smoothstep(4.6, 26, a);
      if (cell > 1.5) y = lerp(surf, h, out); else y = lerp(surf + ditch + edge * 0.15 * noise.fbm(x / 1.3, z / 1.3, 3), h, out);
      growth = 255 * smoothstep(3.3, 4.4, a) * (0.55 + 0.45 * noise.at(x / 11, z / 11)); rock = 160 * smoothstep(0.5, 0.9, Math.abs(h - surf) / 6) * smoothstep(5, 8, a) * (1 - smoothstep(14, 24, a));
    }
    return { y, d: n.r < 100 ? clamp(n.d, -100, 100) : 100, s: s0 + n.i, wet, growth, rock, canopy: 255 * smoothstep(8, 20, n.r) };
  };
  const levels: TerrainLevel[] = [], reach = [13, 70, 420, 1500, 9000];
  let minY = 1e9, maxY = -1e9;
  for (let level = 4; level >= 0; level--) {
    const cell = LEVEL_CELL[level], span = cell * 64, keys = new Set<string>();
    if (level === 4) for (let i = -2; i < 2; i++) for (let j = -2; j < 2; j++) keys.add(`${i},${j}`);
    else for (let i = 0; i < count; i += 4) { const R = reach[level]; for (let a = Math.floor((road.x[i] - R) / span); a <= Math.floor((road.x[i] + R) / span); a++) for (let b = Math.floor((road.z[i] - R) / span); b <= Math.floor((road.z[i] + R) / span); b++) keys.add(`${a},${b}`); }
    const list = [...keys].map(k => k.split(',').map(Number)), n = list.length, N2 = TILE_N * TILE_N;
    const L: TerrainLevel = { level, cell, count: n, ix: new Int32Array(n), iz: new Int32Array(n), height: new Float32Array(n * N2), coarse: new Float32Array(n * N2), d: new Float32Array(n * N2), s: new Float32Array(n * N2), mask: new Uint8Array(n * N2 * 4) };
    const parent = levels[0];
    const parentIndex = new Map<string, number>(); if (parent) for (let i = 0; i < parent.count; i++) parentIndex.set(`${parent.ix[i]},${parent.iz[i]}`, i);
    list.forEach(([ix, iz], t) => {
      L.ix[t] = ix; L.iz[t] = iz;
      for (let j = 0; j < TILE_N; j++) for (let i = 0; i < TILE_N; i++) {
        const wx = (ix * 64 + i - 1) * cell, wz = (iz * 64 + j - 1) * cell, q = at(wx, wz, cell), o = t * N2 + j * TILE_N + i;
        let coarse = q.y;
        if (parent) {
          const pc = parent.cell, px = clamp(Math.floor(ix / 4), -1e6, 1e6), pz = Math.floor(iz / 4), pt = parentIndex.get(`${px},${pz}`)!;
          const u = wx / pc - px * 64 + 1, v = wz / pc - pz * 64 + 1, u0 = clamp(Math.floor(u), 0, 65), v0 = clamp(Math.floor(v), 0, 65), fu = u - u0, fv = v - v0;
          const H = (a: number, b: number) => parent.height[pt * N2 + b * TILE_N + a], h00 = H(u0, v0), h11 = H(u0 + 1, v0 + 1);
          coarse = fu > fv ? h00 + (H(u0 + 1, v0) - h00) * fu + (h11 - H(u0 + 1, v0)) * fv : h00 + (H(u0, v0 + 1) - h00) * fv + (h11 - H(u0, v0 + 1)) * fu;
          const edge = (i <= 1 && !keys.has(`${ix - 1},${iz}`)) || (i >= 65 && !keys.has(`${ix + 1},${iz}`)) || (j <= 1 && !keys.has(`${ix},${iz - 1}`)) || (j >= 65 && !keys.has(`${ix},${iz + 1}`));
          if (edge) q.y = coarse;
        }
        L.height[o] = q.y; L.coarse[o] = coarse; L.d[o] = q.d; L.s[o] = q.s; minY = Math.min(minY, q.y); maxY = Math.max(maxY, q.y);
        L.mask[o * 4] = q.wet * 255; L.mask[o * 4 + 1] = q.canopy; L.mask[o * 4 + 2] = q.rock; L.mask[o * 4 + 3] = q.growth;
      }
    });
    levels.unshift(L);
  }
  const groups: ScatterGroup[] = [];
  for (const [kind, n, lo, hi] of [['spruce_01', 5200, 7, 260], ['spruce_02', 4200, 8, 260], ['spruce_03', 4200, 7, 260], ['scots_pine_01', 1600, 8, 260], ['glen_birch_01', 500, 6.5, 60], ['bracken_rust', 1800, 4.6, 30], ['fern_green', 900, 4.6, 30], ['young_spruce_01', 600, 6, 50], ['fallen_log_01', 60, 7, 30], ['stump_01', 120, 6, 40], ['heather', 700, 5, 30]] as const) {
    const data: number[] = [];
    for (let i = 0; i < n; i++) {
      const c = rng.int(0, count - 1), a = (rng.chance(0.5) ? 1 : -1) * lerp(lo, hi, rng.next() ** 1.7), p = road.psi[c], x = road.x[c] + Math.cos(p) * a, z = road.z[c] - Math.sin(p) * a, q = at(x, z, 1);
      if (Math.abs(q.d) < lo) continue;
      data.push(x, q.y, z, rng.range(0, 6.283), rng.range(0.8, 1.2), rng.range(-0.03, 0.03), rng.range(-0.03, 0.03), rng.next());
    }
    groups.push({ kind, count: data.length / 8, data: new Float32Array(data) });
  }
  return {
    spec: { id: 'test', name: 'Test', place: 'glen', look: 'glen_mist', seed: 5, length: L, difficulty: 0.4 }, road,
    terrain: { levels, minY, maxY, lakes: [], bounds: { x0: -1024, z0: -1024, x1: 1024, z1: 1024 } }, scatter: groups, props: [], colliders: { circles: new Float32Array(0), segments: new Float32Array(0) },
    notes: [], splits: [], medals: { gold: 0, silver: 0, bronze: 0 }, cameras: [],
  };
}
