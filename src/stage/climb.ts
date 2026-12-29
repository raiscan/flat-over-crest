/** A hill has no road to cut into it. The tape runs up -Z and the mark is vertical metres, wherever the rider chooses to go. */
import { Hit, LEVEL_CELL, Surface, TILE_CELLS, TILE_N, type PropPlacement, type RoadData, type StageData } from '../contracts.ts';
import { room, rut, shelf, summit, type Hill } from '../shared/climb.ts';
import { GAP, LIP, SLAB, spine, STEP } from '../shared/ascent.ts';
import { clamp, smoothstep } from '../shared/mathx.ts';
import type { RawTile } from './carve.ts';
import { Rng } from '../shared/rng.ts';
import { boulder, EARLY, sp, WALL_KINDS } from './kinds.ts';
import { CLIFFS } from './species.ts';
import { Collector } from './scatter.ts';
import { datan2, dsin, dcos } from './dmath.ts';
import { fair, green, meadow } from './cheese.ts';
import { assemble } from './tiles.ts';

/** The integral of a grade going from 0 to 1 over a length of ground. */
function ramp(s: number, from: number, to: number) {
  return s < from ? 0 : s > to ? s - (from + to) / 2 : (s - from) * (s - from) / (2 * (to - from));
}

// On the face the tops of three long ribs break to either side. Beyond the tape the wind takes over.
function rib(x: number, s: number) {
  const d = Math.min(Math.abs(x - spine(s)), Math.abs(x - spine(s, 1)), Math.abs(x - spine(s, -1)));
  const wind = .64 * dsin(.36 * x + .19 * s) + .36 * dsin(.51 * x - .23 * s);
  const width = 4.3 - 1.1 * smoothstep(54, 82, s) - 1.75 * smoothstep(84, 98, s);
  return .89 - 1.78 * smoothstep(width - 1.8, width + 1.8, d + .4 * wind) + .16 * wind;
}

function soft(x: number, s: number) {
  return smoothstep(26, 43, s) * (.96 - .91 * smoothstep(-.52, .52, rib(x, s)));
}

function dune(t: number) {
  return .78 * ramp(t, 30, 46) + .45 * ramp(t, 51, 83) + .26 * ramp(t, 91, 106) - 1.49 * ramp(t, 105, 108);
}

function sand(hill: Hill, x: number, s: number) {
  const top = summit(hill, x);
  const t = Math.min(108, 30 + (s - 30) * 78 / (top - 30));
  const side = smoothstep(52, 135, Math.abs(x)), behind = smoothstep(top + 53, top + 157, s);
  const away = Math.max(smoothstep(51, 112, Math.abs(x)), smoothstep(22, 121, -s), behind);
  // A glassy lip smooths out just as the back wheel goes over. No two lines share a contour.
  const flutes = .81 * rib(x, s) * smoothstep(30, 55, t) * (1 - smoothstep(95, 108, t));
  const face = (hill.rise - .78) * dune(t) / dune(108) + flutes + .78 * smoothstep(LIP - .6, LIP + .6, s);
  const wind = x + 45 * dsin(.013 * s), far = 6 * dsin(wind * .033 + .012 * s) + 4 * dsin(.029 * s + .016 * x) + 9 * dsin(.0031 * x - .008 * s);
  return face * (1 - side) * (1 - behind) + away * far;
}

const bank = (t: number) => .71 * ramp(t, 30, 46) + .42 * ramp(t, 52, 76) + .25 * ramp(t, 89, 106) - 1.38 * ramp(t, 108, 112);
const grade = (t: number) => .82 * ramp(t, 30, 40) + .46 * ramp(t, 51, 73) + .24 * ramp(t, 80, 99) - 1.52 * ramp(t, 100, 104);

// A dip for each tyre track with a raised rim, then shelves of exposed stone at the head of the gully.
function hollow(x: number, s: number) {
  return Math.min(Math.abs(x - rut(s, -1)), Math.abs(x - rut(s, 0)), Math.abs(x - rut(s, 1)));
}

function fell(hill: Hill, x: number, s: number, d: number) {
  const t = Math.min(s, hill.length);
  const dip = .28 * smoothstep(1.8, 3.9, d) - .18 * (1 - smoothstep(.08, .76, d)) + .036 * dsin(10 * d + .12 * s) * (1 - smoothstep(1, 2.6, d));
  const shoulder = 3.9 * smoothstep(13, 28, Math.abs(x)) + .32 * dsin(.44 * x + .24 * t) + .22 * dsin(.37 * x - .21 * t);
  const step = (.044 * dsin(.62 * x - 1.5 * t) + .032 * dsin(1.4 * x + 2.1 * t)) * smoothstep(56, 84, t);
  return (hill.rise - .51) * bank(t) / bank(hill.length) + .51 * smoothstep(STEP - .6, STEP + .6, t) + (dip + shoulder + step) * smoothstep(30, 51, t) * (1 - smoothstep(87, 112, t));
}

function scarp(hill: Hill, x: number, s: number) {
  const t = Math.min(s, hill.length), d = x - shelf(t);
  const ledge = room(t), steps = plate(x, t, 49, .18) + .48 * smoothstep(SLAB - .6, SLAB + .6, t) + plate(x, t, 72, .2) + plate(x, t, 83, .36) + plate(x, t, 91, .36) + plate(x, t, 96, .42);
  const face = hill.rise * (grade(t) + steps) / (grade(hill.length) + 2);
  const scar = smoothstep(30, 59, t) * (1 - smoothstep(99, 104, t));
  const joints = .057 * dsin(1.49 * t + .83 * x) + .035 * dsin(.94 * x - .84 * t);
  const cliff = Math.max(0, -d - ledge), edge = Math.max(0, d - ledge);
  // Break the walls into beds that run across the gully. Keep the ledge itself (and thus the steps) exact.
  const bed = .27 * x + .115 * s + 1.77 * dsin(.12 * s - .26 * x) + .98 * dsin(.19 * s + .15 * x);
  const strata = (3.7 + 1.8 * dsin(.26 * s - .08 * x)) * Math.abs(dsin(bed)) + 1.47 * Math.abs(dsin(2.36 * bed + .28 * s)) + .68 * dsin(1.41 * x + .75 * s);
  const spur = 5.2 * dsin(.105 * x + .16 * s) + 6 * dsin(.04 * x - .13 * s);
  const base = smoothstep(24, 52, t), lip = smoothstep(99, 109, s);
  const left = Math.min(16 + .65 * spur, cliff * 1.83) + (strata - 2) * smoothstep(1, 5, cliff);
  const cleft = dsin(.21 * s - .09 * x + .79 * dsin(bed));
  const lips = 4.7 * smoothstep(.2, .76, cleft) + 3.1 * smoothstep(-.65, -.38, cleft);
  const drop = Math.min(66 + spur + .44 * edge, edge * 4.16) + (strata + lips - 4.9) * smoothstep(1.1, 7, edge);
  const abyss = 1 - lip * (1 - smoothstep(9 + 1.1 * cleft, 19 + .3 * spur, x));
  return face + scar * (joints - .09 * clamp(d, -ledge, ledge)) + base * (left * (1 - lip) - drop * abyss);
}

function plate(x: number, s: number, when: number, height: number) {
  return height * smoothstep(when - .46, when + .12, s + .19 * clamp(x, -6, 6));
}

const STANDS = [47, 65, 89];

function height(hill: Hill, x: number, s: number, d = hill.hill === 'grass' ? hollow(x, s) : 0) {
  if (hill.hill === 'cheese') return meadow(hill, x, s);
  if (hill.hill === 'sand') return sand(hill, x, s);
  const rock = hill.hill === 'rock', far = Math.max(smoothstep(28, 100, Math.abs(x)), smoothstep(20, 75, -s), smoothstep(hill.length + 53, hill.length + 136, s));
  const near = rock ? scarp(hill, x, s) : fell(hill, x, s, d);
  if (hill.hill === 'rock' && x < -3 && x > -16 && s > 45 && s < 99) {
    // Cut a little stand into the wall above the loose plates. Nobody has to stand sideways on a cliff.
    for (const at of STANDS) {
      const centre = shelf(at) - room(at) - 6;
      const span = 1 - smoothstep(3.2, 5.1, Math.abs(s - at - 3));
      const depth = 1 - smoothstep(1.38, 3.25, Math.abs(x - centre));
      if (span * depth > 0) return near + (scarp(hill, centre, at + 3) - near) * span * depth;
    }
  }
  const waves = .33 * dsin(.026 * s + .0042 * x) + .26 * dsin(.008 * s - .039 * x) + .4 * dsin(.01 * s - .013 * x) + .11 * dsin(.069 * s + .083 * x);
  const distant = rock ? -35 + 105 * Math.abs(waves) + 4 * dsin(.45 * s + .22 * x) : -3 + 39 * waves;
  return near + far * (distant - near);
}

function groundCover(hill: Hill, mask: Uint8Array, k: number, x: number, s: number, d: number) {
  if (hill.hill === 'cheese') return green(mask, k, x, s);
  if (hill.hill === 'sand') { mask[k + 1] = Math.round(soft(x, s) * 255); return; }
  if (hill.hill === 'rock') {
    const left = Math.abs(x - shelf(s));
    mask[k + 2] = 255;
    mask[k + 1] = Math.round(255 * smoothstep(.33, room(s) + .42, left));
    return;
  }
  const speck = dsin(1.6 * x + 1.25 * s) + dsin(3.4 * x - 1.36 * s);
  const tyre = 1 - smoothstep(.07, .84, d + .035 * speck), rut = 1 - smoothstep(1.1, 2.5, d + .24 * speck);
  const bog = smoothstep(35, 63, s) * (1 - smoothstep(89, 109, s)) * (1 - smoothstep(18, 24, Math.abs(x)));
  const torn = smoothstep(-7, 48, s) * rut * (.35 + .65 * smoothstep(31, 55, s));
  // The turf is flat for the run-up. Three strips of freshly pressed grass show the way into the grooves.
  const flat = smoothstep(3, 16, s) * (1 - smoothstep(30, 44, s)) * (1 - smoothstep(.35, 1.15, d + .032 * speck));
  const wet = .33 + .53 * Math.max(bog * (.88 + .16 * dsin(.57 * x + .54 * s)), torn) + .04 * speck;
  const rock = smoothstep(68, 93, s + 2.5 * speck + 4.5 * dsin(.72 * x)) * (1 - smoothstep(107, 115, s));
  mask[k] = Math.round(Math.min(242, wet * 255));
  mask[k + 1] = Math.round(Math.max(.84 * flat, tyre * smoothstep(4, 36, s)) * 103);
  mask[k + 2] = Math.round(255 * rock);
  mask[k + 3] = Math.round((1 - Math.max(torn, rock, bog, flat)) * (Math.abs(x) > 20 ? 216 : 115));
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
    // Keep the quarter metres under the tyres and a few metres either side. A metre is plenty over the drop.
    const across = level === 0 ? Math.ceil((hill.width + 6) / span) : level === 1 ? 3 : 2;
    const up = level === 0 ? Math.ceil((hill.length + 16) / span) : level === 1 ? 4 : 2;
    for (let ix = -across; ix < across; ix++) for (let iz = -up; iz < (level ? 2 : 1); iz++) {
      const tile: RawTile = { level, ix, iz, height: new Float32Array(n), d: new Float32Array(n), s: new Float32Array(n), mask: new Uint8Array(4 * n) };
      for (let j = 0, i = 0; j < TILE_N; j++) for (let k = 0; k < TILE_N; k++, i++) {
        const x = ix * span + (k - 1) * cell, s = -(iz * span + (j - 1) * cell);
        const d = hill.hill === 'grass' ? hollow(x, s) : 0;
        tile.height[i] = height(hill, x, s, d); tile.s[i] = clamp(s, -40, hill.length + 120); tile.d[i] = 100;
        groundCover(hill, tile.mask, i * 4, x, s, d);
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
    if (hill.hill !== 'grass') queue(side, side * 16, 9, 10, 11);
    put('tent', side * 13, -2, side * 1.25);
    for (let i = 0; i < 5; i++) put('parked', side * (11 + i * 4), -11 - (i % 2), side * .35, (i + 2) % 4);
    if (hill.hill !== 'grass') put('flags', side * 11, 12, -.2, 1);
    if (hill.hill === 'rock') {
      queue(side, side * 7.4, 19, 10, 14);
      for (const s of STANDS) if (side < 0) {
        const x = shelf(s) - room(s) - 5;
        put('flags', x, s, .12, 2); queue(-1, x, s, 6, 7);
      }
      for (let i = 0; i < 3; i++) {
        const x = side * (4.6 + 4.9 * i), s = hill.length + 1 + 2.8 * i;
        put('flags', x, s, .26, i ? 1 : 2); queue(side, x, s, 10, 12);
      }
      continue;
    }
    if (hill.hill === 'grass') {
      if (side < 0) {
        put('parked', -12.9, 16, -.81, 2); put('crowd', -11, 15, -1.21, 5, [-10, 0, -14, -8, 0, -12]);
        put('barn', -24, 8, .6);
      } else {
        for (const [x, s, yaw] of [[10.2, 21.5, .23], [12.4, 22.1, .48], [11.4, 20.1, 1.8], [13.8, 20, -1.5], [15.5, 23.6, -.1]]) put('sheep', x, s, yaw);
      }
      for (const s of [32, 54, 78, 92]) {
        const x = side * (s > 66 ? 23 : 16);
        queue(side, x, s, 10, 10); put('flags', x, s - 1, .18, 2);
      }
    }
    if (hill.hill === 'sand') for (let i = 0; i < 3; i++) {
      const s = 37 + 25 * i + side * 4;
      queue(side, side * (23 + i * 8), s, 8, 6, false);
      queue(side, side * 42, s + 6, 14, 14);
      put('flags', side * 43, s + 4, .24, 2);
    }
    for (let i = 0; i < (hill.hill === 'sand' ? 4 : 2); i++) {
      const x = side * ((hill.hill === 'grass' ? 13.5 : 5) + i * 12), top = summit(hill, x);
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

/** The open gates at the foot, the track pinched by the rocks at the head. */
function pasture(hill: Hill, out: Collector) {
  const rng = new Rng(hill.seed, 318), glen = EARLY.glen;
  const rocks: number[][] = [];
  // Let every rut end at a shoulder of stone. Break out through the gap before the next outcrop.
  for (const [at, centre, width] of GAP) {
    for (const side of [-1, 1]) {
      let x = centre + width * side;
      while (x * side < hill.width) {
        const r = rng.range(1.32, 2.06), s = at + rng.range(-.82, .82) + .85 * dsin(.7 * x);
        rocks.push([x + r * side, s, r]);
        x += side * (2 * r - .28);
      }
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) rocks.push([side * rng.range(15, 21), rng.range(71, 101), rng.range(1.47, 2.25)]);
    const wall = (x0: number, s0: number, x1: number, s1: number) => {
      const dx = x1 - x0, ds = s1 - s0, n = Math.round(Math.sqrt(dx * dx + ds * ds) * .5);
      for (let i = 0; i < n; i++) {
        const x = side * (x0 + dx * (i + .5) / n), s = s0 + ds * (i + .5) / n;
        const yaw = datan2(ds, dx * side), k = sp(rng.pick(WALL_KINDS), 1, 1, 1, 0, 1.1);
        // The model shears by rise over run. On a bank this steep, using the angle leaves daylight between the stones.
        const left = height(hill, x - dcos(yaw), s - dsin(yaw)), right = height(hill, x + dcos(yaw), s + dsin(yaw)), slope = (right - left) / 2;
        out.add(k, x, (left + right) * .5 - .13, -s, yaw, 1.065, dsin(yaw) * slope, dcos(yaw) * slope, rng.next());
      }
    };
    wall(15, 29, 61, 29); wall(25, 29, 25, 99); wall(26, -18, 56, -18);
    for (let j = 0; j < 155; j++) {
      const x = side * rng.range(38, 135), s = rng.range(-98, 120);
      if (s > 33 && s < 112 && Math.abs(x) < 80) continue;
      const k = rng.pick(glen.open);
      out.add(k, x, height(hill, x, s) - .22, -s, rng.range(0, 6.28), rng.range(.58, 1.18), 0, 0, rng.next());
    }
    for (let j = 0; j < 540; j++) {
      const x = side * rng.range(14, 52), s = rng.range(30, 103);
      const k = rng.pick(j % 3 ? glen.heath : glen.fern);
      out.add(k, x, height(hill, x, s) - .09, -s, rng.range(0, 6.28), rng.range(.64, 1.5), 0, 0, rng.next());
    }
  }
  for (const [x, s, r] of rocks) {
    const y = height(hill, x, s), k = rng.pick([boulder[3], boulder[4]]);
    out.add(k, x, y - .24 * r, -s, rng.range(-.38, .38), r / k.radius, .55, rng.range(-.17, .17), rng.next());
    out.circle(x, -s, r, y + r * 1.14, Hit.Rock);
    for (let i = 0; i < 6; i++) {
      const a = rng.range(0, 6.28), p = x + r * 1.25 * dsin(a), q = s + r * 1.25 * dcos(a);
      out.add(rng.pick(glen.rock), p, height(hill, p, q) - .04, -q, a, rng.range(.14, .38), .62, 0, rng.next());
    }
  }
}

function quarry(hill: Hill, out: Collector) {
  const rng = new Rng(hill.seed, 309), stone = EARLY.col.rock;
  for (let s = 30; s < hill.length; s += 3.8) {
    const ledge = room(s), at = shelf(s), wall = at - ledge;
    const scale = rng.range(.8, 1.45), x = wall - 4.4 * scale;
    out.add(rng.pick(CLIFFS), x, height(hill, wall, s) - 3, -s, 1.37, scale, .34, 0, rng.next());
    for (let i = 0; i < 12; i++) {
      const back = rng.range(.67, 3.2), q = s + rng.range(-2, 2), p = shelf(q) - room(q) - back;
      out.add(rng.pick(stone), p, height(hill, p, q) - .48, -q, rng.range(0, 6.28), rng.range(.64, 1.4), .55, 0, rng.next());
    }
    for (let i = 0; i < 48; i++) {
      const edge = (i % 2 ? -1 : 1) * rng.range(.69, 1.08), q = s + rng.range(-2, 2);
      const p = shelf(q) + edge * room(q);
      out.add(stone[2], p, height(hill, p, q) - .057, -q, rng.range(0, 6.28), rng.range(.12, .47), .8, 0, rng.next());
    }
  }
  const crag = new Rng(hill.seed, 89);
  for (let i = 0; i < 180; i++) {
    const s = crag.range(32, 112), x = i % 2 ? crag.range(-29, -14) : crag.range(11, 31);
    const scale = crag.range(.47, 1.55), y = height(hill, x, s) - 3.65 * scale;
    out.add(crag.pick(CLIFFS), x, y, -s, datan2(-x, s * .07) + crag.range(-.28, .28), scale, crag.range(-.6, .6), crag.range(-.21, .21), crag.next());
  }
  for (let i = 0; i < 390; i++) {
    const x = rng.range(-125, 120), s = rng.range(-107, 158);
    if (Math.abs(x) < 32 && s > -26 || Math.abs(x) < 27) continue;
    out.add(rng.pick(CLIFFS), x, height(hill, x, s) - 6, -s, datan2(-x, s), rng.range(.75, 3.1), 0, 0, rng.next());
  }
}

export function makeHill(spec: Hill): StageData {
  const terrain = land(spec), road = hillRoad(spec);
  const cameras: StageData['cameras'] = [];
  for (let n = 0; n < 6; n++) {
    const rock = spec.hill === 'rock', x = rock ? 8 : n % 2 ? 13 : -12, s = 15 + (rock ? 17 : 19) * n;
    cameras.push({ x, y: height(spec, rock ? shelf(s) : x, s) + 2.8, z: -s, s, kind: 'tripod' });
  }
  const out = new Collector();
  if (spec.hill === 'grass') pasture(spec, out);
  if (spec.hill === 'rock') quarry(spec, out);
  const props = spec.hill === 'cheese' ? fair(spec, out) : meeting(spec);
  return { spec, road, terrain, cameras, scatter: out.groups(), props, colliders: { circles: new Float32Array(out.circles), segments: new Float32Array() },
    notes: [], splits: [], medals: { gold: 20, silver: 30, bronze: 45 } };
}
