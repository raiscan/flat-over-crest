/** The people get a flat green for the start and a shelf above the brow. In between are five old ways through the grass. */
import type { PropPlacement } from '../contracts.ts';
import { GAP, HEDGE } from '../shared/cheese.ts';
import { Rng } from '../shared/rng.ts';
import type { Hill } from '../shared/climb.ts';
import { smoothstep } from '../shared/mathx.ts';
import { datan, datan2, dcos, dsin } from './dmath.ts';
import { sp, WALL_KINDS } from './kinds.ts';
import type { Collector } from './scatter.ts';
import { SPECIES } from './species.ts';

function ramp(s: number, a: number, b: number) {
  return s < a ? 0 : s < b ? (s - a) * (s - a) / (2 * (b - a)) : s - (a + b) / 2;
}
const grade = (s: number) => .83 * ramp(s, 30, 42) + .31 * ramp(s, 66, 82) - 1.14 * ramp(s, 99, 108);
const lump = (x: number, w: number) => 1 - smoothstep(0, w, Math.abs(x));

function hummocks(x: number, s: number) {
  if (s < 30 || s >= 108 || Math.abs(x) > 42) return 0;
  const bank = smoothstep(30, 52, s) * (1 - smoothstep(94, 108, s));
  const fold = .81 * lump(x + 11, 3.8) - 1.26 * lump(x + 6, 3.8) + .57 * lump(x, 4.1) +
    (1.58 - .65 * lump(s - 75, 22)) * lump(x - 6, 4) - .65 * lump(x - 11, 3.2);
  // A dip behind the little wall. From above it looks as if the ground has gone away.
  // The turf has grown up over the wall. A slow bike can ride it in either direction.
  const sill = .54 * smoothstep(-14.85, -13.6, x) * (1 - smoothstep(-9.8, -8.67, x)) * lump(s - 65, 1.74);
  const jump = .61 * lump(x + 11, 2.7) * lump(s - 71, 3.35);
  const track = .13 * dcos(.44 * s) * dcos(1.14 * x) + .052 * dsin(s * 1.12 + x * .13) * dcos(.57 * x);
  const side = smoothstep(12, 26, Math.abs(x));
  return bank * (fold + sill + jump + track + side * (1.12 * dsin(.29 * x + s * .14) + 1.67 * dcos(.17 * s - .2 * x))) * lump(Math.max(0, Math.abs(x) - 31), 11);
}

export function meadow(hill: Hill, x: number, s: number) {
  const side = smoothstep(29, 84, Math.abs(x)), away = Math.max(side, smoothstep(124, 229, s), smoothstep(45, 131, -s));
  // The two hedges sit on low banks, with a little folded grass in front.
  const verge = .78 * smoothstep(13.8, 16.62, Math.abs(x)) * smoothstep(-22, 6, s) * (1 - smoothstep(97, 108, s));
  const face = verge + hill.rise * grade(Math.min(s, hill.length)) / grade(hill.length) + hummocks(x, s);
  if (!away) return face;
  const bent = s + 31 * dsin(x * .019 - s * .003) - 14 * dcos(x * .044);
  const fields = 6 + 4.1 * dsin(x * .037 + bent * .012) + 2.6 * dcos(bent * .042 - x * .028) +
    13 * dsin(.013 * x + .009 * bent) + 6 * dcos(.014 * s + .024 * x);
  return face + away * (fields - face);
}

export function green(mask: Uint8Array, i: number, x: number, s: number) {
  const fleck = dsin(1.52 * x + 1.13 * s) + .55 * dsin(1.9 * x - 2.17 * s);
  const path = x + .44 * dsin(s * .214 + x * .4) - .23 * dsin(.13 * x + s * .367);
  const d = Math.min(Math.abs(path), Math.abs(Math.abs(path) - 6), Math.abs(Math.abs(path) - 11));
  const race = smoothstep(-6, 36, s) * (1 - smoothstep(98, 119, s));
  const scuff = race * (1 - smoothstep(.12, 2.1, d + .25 * fleck));
  const damp = race * (lump(x + 6, 3) + .7 * lump(x - 11, 4) + .69 * lump(x, 3.9));
  const tuft = .41 + .53 * smoothstep(14, 30, Math.abs(x)) - .26 * scuff + .067 * fleck;
  mask[i] = Math.round(92 + 74 * damp + 10 * fleck);
  mask[i + 1] = Math.round(106 * scuff);
  // On this island .198 and above in the blue channel means a gravel yard.
  mask[i + 2] = Math.round(49 * damp);
  mask[i + 3] = Math.round(Math.max(0, tuft) * 250);
}

/** Apart from the church and the cow, the whole village is on the ropes. */
export function fair(hill: Hill, out: Collector) {
  const props: PropPlacement[] = [], land = (x: number, s: number) => meadow(hill, x, s);
  const rng = new Rng(hill.seed, 92), garden = SPECIES.island;
  const put = (type: string, x: number, s: number, yaw = 0, n?: number, path?: number[]) => {
    props.push({ type, x, y: land(x, s), z: -s, yaw, n, s, d: x, path, seed: hill.seed + 67 * props.length });
  };
  const line = (x: number, s: number, ex: number, end: number, n: number, tape = true) => {
    const path: number[] = [], rail: number[] = [], steps = Math.max(2, Math.ceil(Math.abs(end - s)));
    const dx = end === s ? 0 : -Math.sign(x), yaw = end === s ? Math.PI : Math.sign(x) * Math.PI / 2;
    for (let i = 0; i <= steps; i++) {
      const a = x + (ex - x) * i / steps, b = s + (end - s) * i / steps;
      path.push(a, land(a, b), -b);
      rail.push(a + dx, land(a + dx, b), -b);
    }
    put('crowd', x, s, yaw, n, path);
    if (tape) put('tape', x + dx, s, yaw, 0, rail);
  };
  const wall = (x: number, s: number, ex: number, end: number, size = 1, sink = .12) => {
    const dx = ex - x, ds = end - s, pieces = Math.max(1, Math.round(Math.sqrt(dx * dx + ds * ds) / (size * 2)));
    const yaw = datan2(ds, dx);
    for (let i = 0; i < pieces; i++) {
      const a = x + (i + .5) * dx / pieces, b = s + (i + .5) * ds / pieces;
      const tilt = datan(.5 * (land(a + dcos(yaw), b + dsin(yaw)) - land(a - dcos(yaw), b - dsin(yaw))));
      out.add(sp(rng.pick(WALL_KINDS), 1, 1, 1, 0, 1.1), a, land(a, b) - sink, -b, yaw, size * 1.03, dsin(yaw) * tilt, dcos(yaw) * tilt, rng.next());
    }
  };
  // Bunting on the green, the two lines of houses facing each other and the pub behind the catching party.
  put('church', -22.2, 22.3, -2.55);
  put('cow', 17.35, 22.1, .22);
  put('cottage2', 24.3, 21, 1.78);
  put('pub', 0, -32);
  put('terrace0', -15, -34, -.32); put('terrace1', 15, -34, .32);
  put('bunting', 0, -19, 0, 34);
  put('bunting', 0, 1.8, Math.PI, 34);
  for (const side of [-1, 1]) {
    const yaw = side * Math.PI / 2;
    put('cottage1', 24 * side, 3, yaw); put('terrace0', 25 * side, -13.1, yaw);
    put('bunting', side * 24.1, 14, side * .36, 15);
    put('tent', side * 20.4, 6.3, yaw);
    put('flags', side * 16.85, 11.6, -.15, 2);
    line(18.1 * side, -5, 18 * side, 9, 16);
    line(18 * side, 29, 18 * side, 43, 15);
    line(18.6 * side, 54, 18.7 * side, 67, 12);
    line(18 * side, 81, 18 * side, 98, 18);
    line(20 * side, 108, 30 * side, 108, 17, false);
    put('flags', side * 16.8, 38, .18, 1);
    put('flags', side * 16.8, 79, .18, 1);
    put('flags', side * 20, 111.6, -.12, 2);
    put('bunting', side * 24, 109.7, 0, 11);
    put('tent', side * 22.5, 115, 2.97);
    put('photographer', side * 16.9, 64, yaw);
    put('fieldgate', side * 19, 28);
    wall(side * 21, 28, side * 57, 28);
    wall(side * 24, 28, side * 24, 100);
    wall(side * 18, -22, side * 57, -22);
    for (let j = 0; j < 4; j++) put('parked', side * (10 + j * 3.3), -24.8 + rng.range(-1, 1), -.32 * side, (j + 2) % 4);
    for (let j = -9; j < 105; j += 1.31) {
      if (j < 27 && j > 7) continue;
      const x = side * rng.range(16.12, 16.54);
      out.add(garden.young[0], x, land(x, j) - .33, -j, rng.range(0, 6.28), rng.range(.14, .23), 0, 0, rng.next());
    }
    for (let j = 0; j < 124; j++) {
      const a = side * rng.range(30, 139), s = rng.range(-102, 152), k = rng.pick(garden.broad);
      if (s > 30 && s < 108 && Math.abs(a) < 38 && j % 3) continue;
      out.add(k, a, land(a, s) - .2, -s, rng.range(0, 6.28), rng.range(.52, 1.25), 0, 0, rng.next());
    }
    for (let j = 0; j < 480; j++) {
      const a = side * rng.range(15, 37), s = rng.range(29, 105), k = rng.pick(j % 4 ? garden.fern : garden.heath);
      if (Math.abs(a) > 17 && Math.abs(a) < 21) continue;
      out.add(k, a, land(a, s) - .08, -s, rng.range(0, 6.28), rng.range(.37, 1.09), 0, 0, rng.next());
    }
  }
  // Two copses beyond the green, and an old orchard behind the tents.
  for (const [x, s] of [[-24, -59], [28, -69], [-31, 136], [1, 149], [35, 129]]) {
    for (let i = 0; i < 14; i++) {
      const a = x + rng.range(-20, 20), b = s + rng.range(-11, 11);
      out.add(rng.pick(garden.broad), a, land(a, b) - .2, -b, rng.range(0, 6.28), rng.range(.76, 1.18), 0, 0, rng.next());
    }
  }
  wall(-13.8, 65, -9.6, 65, .55, .54);
  for (const x of [-13.1, -11, -8.5, -6, -3, 0, 3, 6, 8.5, 11]) for (const side of [-1, 1]) put('roller', x + side * .8, hill.length + .32, side * 2.04, x);
  for (const side of [-1, 1]) put('heaver', side * .48, hill.length + 1.27, side * 2.87);
  put('starter', -3.85, 1.1, -1.12);
  put('starter', -1.72, hill.length - .65, -2.32, 1);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) put('bale', side * (3.6 + 2.08 * i), -18.35, .12);
    for (let i = 0; i < 5; i++) put('bale', side * 18, -15.7 + 2.16 * i, side * 1.57);
  }
  for (let i = -7; i <= 7; i++) put('catcher', i * 2.35, -13.6, 0, i);
  // A short, soft hedge on either side of the field gate. Keep the centre clear all the way down.
  for (const side of [-1, 1]) for (let x = GAP; x < hill.width; x += .63) {
    const s = HEDGE + rng.range(-.1, .1);
    out.add(garden.heath[0], side * x, land(side * x, s) - .06, -s, rng.range(0, 6.28), rng.range(.47, .65), 0, 0, rng.next());
  }
  return props;
}
