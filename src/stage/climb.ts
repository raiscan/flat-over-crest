/** A hill has no road to cut into it. The tape runs up -Z and the mark is vertical metres, wherever the rider chooses to go. */
import { LEVEL_CELL, Surface, TILE_CELLS, TILE_N, type PropPlacement, type RoadData, type StageData } from '../contracts.ts';
import { summit, type Hill } from '../shared/climb.ts';
import { clamp, smoothstep } from '../shared/mathx.ts';
import type { RawTile } from './carve.ts';
import { dsin, dcos } from './dmath.ts';
import { assemble } from './tiles.ts';

/** The integral of a grade going from 0 to 1 over a length of ground. */
function ramp(s: number, from: number, to: number) {
  return s < from ? 0 : s > to ? s - (from + to) / 2 : (s - from) * (s - from) / (2 * (to - from));
}

// Wind scours long fingers of hard sand. Two smaller tongues join the main rib on the way up.
function rib(x: number, s: number) {
  const f = x * 100 / (62 + clamp(s, 0, 170) * .49);
  const comb = .398 * f + .85 * dsin(s * .068 + .083 * f) + .54 * dsin(.15 * s - .043 * f);
  const waves = .68 * dcos(comb) + .21 * dsin(comb * 1.82 + .067 * s) + .11 * dsin(.23 * x + .17 * s);
  // On the right the wind has left one narrow spine all the way to the top.
  const spine = x - .198 * s - 1.78 * dsin(.11 * s);
  return Math.max(waves, .8 - 1.5 * smoothstep(0, 3.15, Math.abs(spine)));
}

function soft(x: number, s: number) {
  return smoothstep(26, 41, s) * (.96 - .91 * smoothstep(-.5, .3, rib(x, s)));
}

function dune(t: number) {
  return .78 * ramp(t, 30, 46) + .45 * ramp(t, 51, 83) + .26 * ramp(t, 91, 106) - 1.49 * ramp(t, 105, 108);
}

function height(hill: Hill, x: number, s: number) {
  const top = summit(hill, x);
  const t = Math.min(108, 30 + (s - 30) * 78 / (top - 30));
  const side = smoothstep(52, 135, Math.abs(x)), behind = smoothstep(top + 28, top + 145, s);
  const away = Math.max(smoothstep(51, 112, Math.abs(x)), smoothstep(22, 121, -s), behind);
  // A glassy lip smooths out just as the back wheel goes over. No two lines share a contour.
  const flutes = 1.53 * rib(x, s) * smoothstep(30, 55, t) * (1 - smoothstep(88, 108, t));
  const face = hill.rise * dune(t) / dune(108) + flutes;
  const wind = x + 45 * dsin(.013 * s), far = 6 * dsin(wind * .033 + .012 * s) + 4 * dsin(.029 * s + .016 * x) + 9 * dsin(.0031 * x - .008 * s);
  return face * (1 - side) * (1 - behind) + away * far;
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
    const across = [4, 3, 2, 2, 2][level], up = level === 0 ? Math.ceil((hill.length + 16) / span) : level === 1 ? 4 : 2;
    for (let ix = -across; ix < across; ix++) for (let iz = -up; iz < (level ? 2 : 1); iz++) {
      const tile: RawTile = { level, ix, iz, height: new Float32Array(n), d: new Float32Array(n), s: new Float32Array(n), mask: new Uint8Array(4 * n) };
      for (let j = 0, i = 0; j < TILE_N; j++) for (let k = 0; k < TILE_N; k++, i++) {
        const x = ix * span + (k - 1) * cell, s = -(iz * span + (j - 1) * cell);
        tile.height[i] = height(hill, x, s); tile.s[i] = clamp(s, -40, hill.length + 120); tile.d[i] = 100;
        tile.mask[4 * i + 1] = Math.round(soft(x, s) * 255);
      }
      tiles.push(tile);
    }
  }
  return assemble(tiles);
}

/** The lines of people thin out on the steep ground and gather again at the top. */
function meeting(hill: Hill) {
  const all: PropPlacement[] = [];
  const put = (type: string, x: number, s: number, yaw = 0, n?: number, path?: number[]) => {
    all.push({ type, x, y: height(hill, x, s), z: -s, yaw, s, d: x, n, path, seed: hill.seed + 71 * all.length });
  };
  const queue = (side: number, x: number, s: number, length: number, n: number, tape = true) => {
    const run = (a: number) => {
      const path: number[] = [];
      for (let i = 0; i <= length; i += 2) path.push(a, height(hill, a, s + i), -s - i);
      return path;
    };
    put('crowd', x + side, s, side * Math.PI / 2, n, run(x + side));
    if (tape) put('tape', x, s, 0, 0, run(x));
  };
  for (const side of [-1, 1]) {
    put('flags', side * 3.8, 1, -.13, 2); put('marshal', side * 4.7, -.4, side * Math.PI / 2);
    queue(side, side * 6.5, -9, 14, 20);
    queue(side, side * 16, 9, 10, 11);
    put('tent', side * 13, -2, side * 1.25);
    for (let i = 0; i < 5; i++) put('parked', side * (11 + i * 4), -11 - (i % 2), side * .35, (i + 2) % 4);
    put('flags', side * 11, 12, -.2, 1);
    for (let i = 0; i < 3; i++) {
      const s = 37 + 25 * i + side * 4;
      queue(side, side * (13 + i % 2 * 5), s, 8, 6, false);
      queue(side, side * 42, s + 6, 14, 14);
      put('flags', side * 43, s + 4, .24, 2);
    }
    for (let i = 0; i < 4; i++) {
      const x = side * (5 + i * 12), top = summit(hill, x);
      put('flags', x, top + .7, .16, i ? 1 : 2);
      const line: number[] = [];
      for (let j = 0; j < 9; j++) {
        const a = x + side * j;
        line.push(a, hill.rise, -summit(hill, a) - .5);
      }
      put('crowd', x, top + .5, Math.PI, 10, line);
    }
  }
  return all;
}

export function makeHill(spec: Hill): StageData {
  const terrain = land(spec), road = hillRoad(spec);
  const cameras: StageData['cameras'] = [];
  for (let n = 0; n < 6; n++) {
    const x = n % 2 ? 13 : -12, s = 15 + 19 * n;
    cameras.push({ x, y: height(spec, x, s) + 2.8, z: -s, s, kind: 'tripod' });
  }
  return { spec, road, terrain, cameras, scatter: [], props: meeting(spec), colliders: { circles: new Float32Array(), segments: new Float32Array() },
    notes: [], splits: [], medals: { gold: 20, silver: 30, bronze: 45 } };
}
