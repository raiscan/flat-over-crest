/** An airfield as flat as a table, with two lanes down the middle of its runway. */
import { Hit, LEVEL_CELL, Surface, TILE_CELLS, TILE_N, type PropPlacement, type RoadData, type StageData, type StageSpec } from '../contracts.ts';
import { clamp, smoothstep } from '../shared/mathx.ts';
import { Noise2 } from '../shared/noise.ts';
import { Rng } from '../shared/rng.ts';
import { GATE, LINES, MID, RUN_OFF, RUN_UP, STRIPS, WALL, WALL_TOP, hard } from '../shared/strip.ts';
import type { RawTile } from './carve.ts';
import { createGround } from './ground.ts';
import { ASH, ASH2, ELM } from './place/island.ts';
import { Collector } from './scatter.ts';
import { assemble, listTiles, type TileId } from './tiles.ts';

const LAST = Math.ceil(LINES[2]) + RUN_OFF;
const TREES = [ASH, ASH2, ELM, ELM];

/** Only our own lane. Whoever steers for us keeps to its middle. */
export function stripRoad(spec: StageSpec): RoadData {
  const count = RUN_UP + LAST + 1, f = (v = 0) => new Float32Array(count).fill(v);
  return { s0: -RUN_UP, length: spec.length, count, x: f(), y: f(), z: f().map((_, i) => RUN_UP - i), psi: f(), k: f(), grade: f(), bank: f(),
    halfL: f(WALL - MID - .2), halfR: f(MID), surface: new Uint8Array(count).fill(Surface.Tarmac) };
}

function cut(noise: Noise2) {
  return ({ level, ix, iz }: TileId): RawTile => {
    const cell = LEVEL_CELL[level], n = TILE_N * TILE_N, height = new Float32Array(n), d = new Float32Array(n), s = new Float32Array(n), mask = new Uint8Array(n * 4);
    for (let j = 0, o = 0; j < TILE_N; j++) for (let i = 0; i < TILE_N; i++, o++) {
      const x = (ix * TILE_CELLS + i - 1) * cell, z = (iz * TILE_CELLS + j - 1) * cell;
      const beyond = Math.max(0, -z - LAST, z - RUN_UP), aside = Math.abs(x - MID), away = Math.max(aside - 230, beyond - 120);
      d[o] = clamp(x, -100, 100); s[o] = clamp(-z, -RUN_UP, LAST);
      let y = 0;
      if (away > 0) {
        y = smoothstep(0, 240, away) * (1.6 * noise.at(x / 120, z / 120) + 3.4 * noise.at(x / 390, z / 390));
        // low downs all round, far enough off that the sky begins just above the hedges
        const down = smoothstep(500, 3400, away);
        y += down * (34 + 96 * noise.ridged(x / 2300, z / 2300, 4) + 22 * noise.fbm(x / 720, z / 720, 3));
      }
      const grass = smoothstep(-.4, .9, -hard(x, -z)) , rough = noise.at(x / 17, z / 17);
      height[o] = y - .05 * grass * smoothstep(0, 3, -hard(x, -z)) * (1 + rough);
      mask[4 * o + 1] = 255 * smoothstep(.10, .34, grove(noise, x, z));
      mask[4 * o + 2] = hard(x, -z) > .7 ? 255 : 0; // bare: nothing grows here and no stones lie about
      mask[4 * o + 3] = 255 * grass * (aside < 70 ? .55 + .2 * rough : .8 + .2 * rough);
    }
    return { level, ix, iz, height, d, s, mask };
  };
}

/** woods on the far side of the grass */
const grove = (noise: Noise2, x: number, z: number) => noise.fbm(x / 170, z / 170, 2) * smoothstep(200, 290, Math.max(Math.abs(x - MID), -z - LAST + 100, z - RUN_UP + 130)) - .04;

function plant(out: Collector, h: (x: number, z: number) => number, noise: Noise2) {
  const rng = new Rng(STRIPS[0].seed, 7);
  for (let i = 0; i < 5200; i++) {
    const x = rng.range(-620, 620), z = rng.range(-LAST - 420, RUN_UP + 420), g = grove(noise, x, z);
    if (g < .1 && !(g > .02 && rng.chance(.16))) continue;
    const sp = rng.pick(TREES), scale = rng.range(...sp.scale);
    out.add(sp, x, h(x, z) - (sp.sink ?? .1) * scale, z, rng.next() * 6.28, scale, rng.range(-sp.lean, sp.lean), rng.range(-sp.lean, sp.lean), rng.next());
  }
}

function furnish(out: Collector): PropPlacement[] {
  const props: PropPlacement[] = [], rng = new Rng(STRIPS[0].seed, 8);
  const put = (type: string, x: number, s: number, yaw: number, more: Partial<PropPlacement> = {}) => { const p = { type, x, y: 0, z: -s, yaw, s, d: x, seed: rng.int(0, 65535), ...more }; props.push(p); return p; };
  for (const side of [-1, 1]) {
    out.segment(MID + side * (WALL + .14), -GATE, MID + side * (WALL + .14), -LAST, .14, WALL_TOP, Hit.Barrier);
    for (let i = 0; i < 9; i++) seats(put, out, MID + side * 14.4, 20 + i * 17.6, side, rng);
  }
  return props;
}

/** a grandstand and the people in it. They look across the lanes. */
function seats(put: (type: string, x: number, s: number, yaw: number, more?: Partial<PropPlacement>) => PropPlacement, out: Collector, x: number, s: number, side: number, rng: Rng) {
  const yaw = side * Math.PI / 2, ax = Math.sin(yaw), az = Math.cos(yaw), rx = az, rz = -ax;
  put('stand', x, s, yaw);
  out.segment(x - rx * 8.3, -s - rz * 8.3, x + rx * 8.3, -s + rz * 8.3, 2.5, 4.5, Hit.Building);
  for (let i = 0; i < 5; i++) {
    const back = -2.15 + i * .82, floor = .335 + i * .46;
    put('crowd', x + ax * back, s - az * back, yaw, { path: [-7.5, 0, 7.5].flatMap(u => [x + rx * u + ax * back, floor, -s + rz * u + az * back]), floor, n: rng.int(8, 13) });
  }
}

export function makeStrip(spec: StageSpec): StageData {
  const road = stripRoad(spec), noise = new Noise2(spec.seed), out = new Collector();
  const terrain = assemble(listTiles({ spec, track: { road }, branches: [] }).flat().map(cut(noise)));
  const stage: StageData = { spec, road, terrain, scatter: [], props: [], colliders: { circles: new Float32Array(), segments: new Float32Array() }, cameras: [], notes: [], splits: [], medals: { gold: 0, silver: 0, bronze: 0 } };
  plant(out, createGround(stage).height, noise); stage.scatter = out.groups(); stage.props = furnish(out);
  stage.colliders = { circles: new Float32Array(out.circles), segments: new Float32Array(out.segments) };
  return stage;
}
