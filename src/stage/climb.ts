/** A hill has no road to cut into it. The tape runs up -Z and the mark is vertical metres, wherever the rider chooses to go. */
import { LEVEL_CELL, Surface, TILE_CELLS, TILE_N, type RoadData, type StageData } from '../contracts.ts';
import type { Hill } from '../shared/climb.ts';
import { clamp, smoothstep } from '../shared/mathx.ts';
import type { RawTile } from './carve.ts';
import { assemble } from './tiles.ts';

/** The integral of a grade going from 0 to 1 over a length of ground. */
function ramp(s: number, from: number, to: number) {
  return s < from ? 0 : s > to ? s - (from + to) / 2 : (s - from) * (s - from) / (2 * (to - from));
}

function height(hill: Hill, x: number, s: number) {
  const top = hill.length;
  const line = (t: number) => .82 * ramp(t, 30, 46) + .50 * ramp(t, 52, 91) - 1.32 * ramp(t, top - 5, top);
  return hill.rise * line(Math.min(top, s)) / line(top) * (1 - smoothstep(55, 175, Math.abs(x))) * (1 - smoothstep(top + 45, top + 245, s));
}

export function hillRoad(hill: Hill): RoadData {
  const s0 = -40, length = hill.length, count = length - s0 + 121, array = () => new Float32Array(count);
  const road: RoadData = { count, s0, length, x: array(), y: array(), z: array(), k: array(), psi: array(), grade: array(), bank: array(), halfL: array().fill(2), halfR: array().fill(2),
    surface: new Uint8Array(count).fill(Surface.Rock), wide: [array().fill(hill.width), array().fill(hill.width)] };
  for (let i = 0; i < count; i++) {
    const s = s0 + i;
    road.z[i] = -s; road.y[i] = height(hill, 0, s);
    road.grade[i] = height(hill, 0, s + .5) - height(hill, 0, s - .5);
  }
  return road;
}

function land(hill: Hill) {
  const tiles: RawTile[] = [], n = TILE_N * TILE_N;
  for (let level = 0; level < LEVEL_CELL.length; level++) {
    const cell = LEVEL_CELL[level], span = TILE_CELLS * cell;
    const across = [2, 3, 2, 2, 2][level], up = level === 0 ? Math.ceil((hill.length + 16) / span) : level === 1 ? 4 : 2;
    for (let ix = -across; ix < across; ix++) for (let iz = -up; iz < (level ? 2 : 1); iz++) {
      const tile: RawTile = { level, ix, iz, height: new Float32Array(n), d: new Float32Array(n), s: new Float32Array(n), mask: new Uint8Array(4 * n) };
      for (let j = 0, i = 0; j < TILE_N; j++) for (let k = 0; k < TILE_N; k++, i++) {
        const x = ix * span + (k - 1) * cell, s = -(iz * span + (j - 1) * cell);
        tile.height[i] = height(hill, x, s); tile.s[i] = clamp(s, -40, hill.length + 120); tile.d[i] = 100;
        tile.mask[4 * i + 2] = 255;
      }
      tiles.push(tile);
    }
  }
  return assemble(tiles);
}

export function makeHill(spec: Hill): StageData {
  const terrain = land(spec), road = hillRoad(spec);
  const cameras: StageData['cameras'] = [];
  for (let n = 0; n < 6; n++) {
    const x = n % 2 ? 13 : -12, s = 15 + 19 * n;
    cameras.push({ x, y: height(spec, x, s) + 2.8, z: -s, s, kind: 'tripod' });
  }
  return { spec, road, terrain, cameras, scatter: [], props: [], colliders: { circles: new Float32Array(), segments: new Float32Array() },
    notes: [], splits: [], medals: { gold: 20, silver: 30, bronze: 45 } };
}
