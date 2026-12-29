/** No route to follow. The diameter gives us a start line and a pair of coordinates for putting a wheel back where it was. */
import { LEVEL_CELL, Surface, TILE_CELLS, TILE_N, type PropPlacement, type RoadData, type StageData, type StageSpec } from '../contracts.ts';
import { fromEdge, HIGH, SETS, type Island } from '../shared/arena-set.ts';
import { BANK, BULLRING, EAST, FIRST, LOW, outside, RAMPS, RISE, ROWS, SOUTH, START, TREAD } from '../shared/bullring.ts';
import { clamp, saturate } from '../shared/mathx.ts';
import { hash01, hash32 } from '../shared/rng.ts';
import type { RawTile } from './carve.ts';
import { datan2, dcos, dsin } from './dmath.ts';
import { assemble } from './tiles.ts';

function diameter(): RoadData {
  const count = 2 * 96 + 1, row = (n = 0) => new Float32Array(count).fill(n);
  return { count, s0: START - 96, length: 2 * START, x: row().map((_, i) => i - 96), z: row(), y: row(), psi: row(-Math.PI / 2),
    grade: row(), k: row(), bank: row(), halfL: row(3), halfR: row(3), surface: new Uint8Array(count).fill(Surface.FirmSand) };
}

/** Shoulders on the ramps, so there is a way off to either side even at walking pace. */
function sand(x: number, z: number, islands: Island[]): number {
  const edge = outside(x, z);
  const rim = saturate((edge - 3.75) / .84);
  let y = 2.3 * ((1 - rim) * saturate(edge / BANK) ** 2 + rim) * saturate((20 - edge) / 9);
  for (const p of islands) y = Math.max(y, HIGH * saturate((1.25 - fromEdge(p, x, z)) / 2.36));
  for (const r of RAMPS) {
    const dx = x - r.x, dz = z - r.z, s = dx * r.fx + dz * r.fz;
    if (s < 0 || s > r.length + 4) continue;
    const d = Math.abs(dz * r.fx - dx * r.fz) - r.width / 2, t = Math.min(1, s / r.length);
    const h = r.height * t * (1 - r.curve + r.curve * t);
    y = Math.max(y, h - Math.max(0, .88 * d, (s - r.length) * (r.width >= 9 ? 1.4 : .88)));
  }
  return y;
}

function tile(level: number, ix: number, iz: number, islands: Island[]): RawTile {
  const cell = LEVEL_CELL[level], n = TILE_N * TILE_N, height = new Float32Array(n), d = new Float32Array(n), s = new Float32Array(n), mask = new Uint8Array(n * 4);
  for (let j = 0, o = 0; j < TILE_N; j++) for (let i = 0; i < TILE_N; i++, o++) {
    const x = (ix * TILE_CELLS + i - 1) * cell, z = (iz * TILE_CELLS + j - 1) * cell;
    s[o] = clamp(x, -96, 96) + START; d[o] = clamp(z, -100, 100);
    if (Math.abs(x) > 88 || Math.abs(z) > 72) continue;
    const u = (x + 41) / 10.5, v = (z - 14) / 7, mud = saturate((1 - u * u - v * v + .11 * dsin(1.6 * x + z) + .13 * dsin(.83 * z)) * 3);
    let rut = 0;
    if (mud > 0) {
      const a = Math.abs(z - 14 - 1.2 * dsin(x * .21) - .41 * u), b = Math.abs(.47 * x + z + 3.5 + .68 * dsin(.36 * z));
      rut = .084 * saturate(1 - Math.min(Math.abs(a - 1.2), Math.abs(b - 1.1)) * 1.55) + .022 * dsin(1.2 * x - .53 * z);
    }
    height[o] = sand(x, z, islands) - (.061 + rut) * mud;
    mask[4 * o] = 240 * mud;
    mask[4 * o + 1] = (1 - mud) * (92 + 34 * dsin(.32 * x - .41 * z)) * saturate((25 - outside(x, z)) / 12);
  }
  return { level, ix, iz, height, d, s, mask };
}

function stands() {
  const props: PropPlacement[] = [], blocks = 48, step = 2 * Math.PI / blocks;
  for (let i = 0; i < blocks; i++) for (let row = 0; row < ROWS; row++) {
    if (row < 7 && (i === 23 || i === 24)) continue; // the way in
    const seed = hash32(i, row + 261), gap = hash01(i, row, 2), shift = (hash01(i, row, 3) - .5) * .10;
    const r = FIRST + (row + .49 + .15 * hash01(i, row, 4)) * TREAD, y = LOW + row * RISE, a = (i + .5 + shift) * step;
    const x = (EAST + r) * dcos(a), z = (SOUTH + r) * dsin(a), path: number[] = [];
    const span = .32 + .14 * Math.sqrt(gap);
    for (let k = -1; k <= 1; k++) path.push((EAST + r) * dcos(a + span * k * step), y, (SOUTH + r) * dsin(a + span * k * step));
    const n = Math.floor(5.46 + gap * 2.7 + 2.1 * hash01(i, row, 5));
    props.push({ type: 'crowd', seed, x, y, z, s: x + START, d: z, yaw: datan2(x, z), floor: y, path, n });
  }
  return props;
}

export function bullring(spec = BULLRING): StageData {
  const raw: RawTile[] = [], islands = SETS[spec.arena!].filter(p => p.kind === 'island');
  for (let l = 0; l < LEVEL_CELL.length; l++) {
    const w = l === 0 ? 5 : l === 1 ? 2 : 1, h = l === 0 ? 4 : l === 1 ? 2 : 1;
    for (let z = -h; z < h; z++) for (let x = -w; x < w; x++) raw.push(tile(l, x, z, islands));
  }
  return { spec, road: diameter(), terrain: assemble(raw), scatter: [], props: stands(), notes: [], cameras: [], splits: [],
    medals: { bronze: 0, silver: 0, gold: 0 }, colliders: { circles: new Float32Array(), segments: new Float32Array() } };
}
