/** What the solo bikes share. Parts drawn on the stand with the steering straight and both springs at ride height. */
import { mkdirSync, readFileSync } from 'node:fs';
import { CAR_SPEC } from '../../src/contracts.ts';
import { FRAME, type Bike, type Frame } from '../../src/shared/bikes.ts';
import { crew, crewMaterials, type Clothes } from './crew.ts';
import { Press, type UV, type V, X, Y, Z, mul, plus, sub, steps } from './press.ts';
import { rail } from './open.ts';

export const body = 'body', bars = 'bars', fork = 'slider', arm = 'swingarm', bright = 'metal_bright', dark = 'metal_dark', rubber = 'trim', paint = 'paint';
export const blue: UV = () => [.15, .94], white: UV = () => [.5, .94], gold: UV = () => [.84, .94];
export const label: UV = (_, u, v) => [.02 + .96 * u, .52 + .34 * v];
export const board: UV = (_, u, v) => [.515 + .471 * u, .012 + .377 * v];
export const hide: UV = ([x, y, z]) => [.48 + x, .12 + .19 * z + .07 * (y - .7)];
const { sin, cos, PI } = Math;
export const axes = (a: number): V[] => [X, [0, cos(a), sin(a)], [0, -sin(a), cos(a)]];
export const sides = [-1, 1];

/** The parts that all of them share, as they look on this one. Metres. */
export interface Make {
  /** radius of the rims under the tyres: front, rear */ rims: [number, number];
  /** crossed wires and a disc brake; else a pressed wheel */ wires: boolean;
  /** tread: height, how many across the wheel, their width and their length along the road */ blocks: [high: number, many: number, wide: number, long: number];
  /** fork: legs from the middle, how high the lower ones reach, their radius, that of the sleeves and what those are made of */
  legs: [apart: number, high: number, radius: number, sleeve: number, sleeves: string];
  /** where the foot of the stand is hinged */ stand: number;
  clothes: Clothes;
  /** the far-away block that casts the shadow: body, bars (height of middle, height) */ block: [body: number, bars: number];
  rim: { base: V; roughness?: number; metallic?: number };
}
export const crosser: Make = { rims: [21 * .0127, 18 * .0127], wires: true, blocks: [.012, 40, .016, .033], legs: [.093, .82, .024, .034, 'brass'], stand: .392, clothes: 'cross', block: [.59, .84], rim: { base: [.091, .108, .134] } };
export const scooter: Make = { rims: [.127, .127], wires: false, blocks: [0, 28, .006, .036], legs: [.079, .48, .017, .023, dark], stand: .238, clothes: 'chef', block: [.31, .48], rim: { base: [.767, .716, .602] } };
export const plate = (p: Press, name: string, at: V, across: V, up: V, uv: UV, material = paint) =>
  p.skin(name, material, 1, 1, (u, v) => plus(plus(at, across, u - .5), up, .5 - v),
    [across[1] * up[2] - across[2] * up[1], across[2] * up[0] - across[0] * up[2], across[0] * up[1] - across[1] * up[0]], uv);

/** Rounded pressings running fore and aft. Station, half width, bottom, top and optional offset to the right. */
export function shell(p: Press, name: string, m: string, rows: number[][], uv?: UV, power = .62) {
  const n = p.count(24, 14, 6), round = (x: number) => Math.sign(x) * Math.abs(x) ** power;
  const at = (a: number, i: number): V => {
    const [z, w, low, high, x = 0] = rows[i];
    return [x + w * round(sin(a)), (high + low + (high - low) * round(cos(a))) * .5, z];
  };
  p.skin(name, m, steps(n, -PI, PI), rows.map((_, i) => i), at, (a, i) => {
    const [x, y] = sub(at(a + .005, i), at(a - .005, i)), [u, v, w] = sub(at(a, Math.min(i + 1, rows.length - 1)), at(a, Math.max(0, i - 1)));
    return [-y * w, x * w, y * u - x * v];
  }, uv, 1, true);
}

/** Two parts of the same wheel in each pair of slots, so both get the axle's own motion blur. */
function wheel(p: Press, id: Bike, { rims, wires: big, blocks: [tall, many, wide, long] }: Make, back: boolean) {
  const spec = CAR_SPEC[id], axle = back ? 'R' : 'F', tyre = 'wheel_' + axle + 'L', hub = 'wheel_' + axle + 'R';
  const [r, w] = back && spec.rear || [spec.radius, spec.tyre], rim = rims[+back], n = p.count(52, 24, 12);
  const o: V = [0, r, spec.wheelbase * (back ? .5 : -.5)];
  p.node(tyre, o); p.node(hub, o);
  const t = p.lod ? 0 : tall;
  const profile = [[-.68, rim - .005], [-.9, rim + .012], [-1, rim + .033], [-.86, r - t - .017], [-.56, r - t - .006],
    [0, r - t], [.56, r - t - .006], [.86, r - t - .017], [1, rim + .033], [.9, rim + .012], [.68, rim - .005]];
  const rubber = p.lod === 2 ? profile.filter((_, i) => [0, 3, 5, 7, 10].includes(i)) : profile;
  p.lathe(tyre, 'tyre', o, X, rubber.map(([x, y]) => [x * w, y]), n, (_, u, i) => [u, i / (rubber.length - 1)]);
  if (!p.lod) for (const row of [-1, 0, 1]) for (let j = 0; j < many; j++) {
    const a = (j + (row ? 0 : .52)) * PI / (many / 2), rad: V = [0, cos(a), sin(a)], angle = -.36 * row;
    const centre = plus(plus(o, X, row * w * .63), rad, r - (row ? .015 : .006));
    p.box(tyre, 'tyre', centre, [w * .55, wide, long], 0, () => [.5, .55],
      [plus(mul(X, cos(angle)), rad, sin(angle)), plus(mul(rad, cos(angle)), X, -sin(angle)), [0, -sin(a), cos(a)]]);
  }
  const h = w * .69;
  if (p.lod === 2) {
    if (big) {
      p.lathe(hub, 'rim', o, X, [[-h, rim - .021], [-h, rim], [h, rim], [h, rim - .021]], n);
      p.tube(hub, 'disc', plus(o, X, -.038), plus(o, X, .038), back ? .094 : .115, 7, true);
      for (const a of steps(10, 0, 2 * PI).slice(1)) p.tube(hub, bright, o, plus(o, [0, rim * cos(a), rim * sin(a)]), .005, 3);
    } else p.lathe(hub, 'rim', o, X, [[-.04, .001], [-.03, rim], [.03, rim], [.04, .001]], n);
    return;
  }
  p.lathe(hub, 'rim', o, X, [[-h, rim], [h, rim], [h, rim - .013], [.6 * h, rim - .023], [-.6 * h, rim - .023], [-h, rim - .013], [-h, rim]], n);
  for (const s of sides) {
    p.lathe(hub, big ? 'brass' : bright, o, mul(X, s), [[h, rim + .004], [h + .002, rim], [h + .002, rim - .005]], n);
    if (!big) p.lathe(hub, 'rim', o, mul(X, s), [[0, rim - .007], [.023, rim - .014], [.029, .079], [.046, .064], [.05, .001]], n);
  }
  p.tube(hub, dark, plus(o, X, -.058), plus(o, X, .058), big ? .042 : .046, p.count(22, 12, 6), true);
  const count = big ? p.count(36, 24, 12) : 5;
  for (let i = 0; i < count; i++) {
    const s = i % 2 ? 1 : -1, a = i * 2 * PI / count, b = a + (i % 4 < 2 ? .51 : -.51);
    const at = (x: number, d: number, t = a): V => plus(o, [x, d * cos(t), d * sin(t)]);
    if (big) {
      p.tube(hub, bright, at(s * .034, .038, b), at(s * .012, rim - .02), p.count(.0023, .0032, .0048), p.count(5, 4, 3));
      if (!p.lod) p.tube(hub, 'brass', at(s * .012, rim - .032), at(s * .012, rim - .019), .004, 5);
    } else if (!p.lod) for (const side of sides) {
      p.tube(hub, dark, at(side * .026, .092), at(side * .03, .092), .013, 9, true);
      p.tube(hub, bright, at(side * .048, .056), at(side * .056, .056), .007, 6, true);
    }
  }
  if (!big) return;
  const d = back ? .111 : .139, f = back ? 1 : -1;
  p.lathe(hub, 'disc', o, mul(X, f), [[.05, .043], [.047, d], [.053, d], [.053, .044]], n);
  if (!p.lod) for (const a of steps(24, 0, 2 * PI).slice(1)) {
    const dot = plus(o, [.0535 * f, (d - .014) * cos(a), (d - .014) * sin(a)]);
    p.lathe(hub, dark, dot, mul(X, f), [[0, .005], [0, .0001]], 5);
  }
  p.box(back ? arm : fork, 'caliper', plus(o, [f * .064, .036, d - .024]), [.043, .092, .055], p.lod ? 0 : .009);
}

/** The faces slope towards the rider. Draw the pointers at noon. */
export function clocks(p: Press, at: V, r: number) {
  const [, up, out] = axes(-.77);
  for (const s of sides) {
    const a = plus(at, X, s * 1.14 * r), n = p.count(30, 16, 8), name = s < 0 ? 'needle_rpm' : 'needle_speed';
    if (p.lod === 2) {
      p.box(bars, rubber, a, [.108, .095, .076]);
      p.node(name, a); p.box(name, 'caliper', a, [.004, .04, .002]);
      continue;
    }
    p.lathe(bars, rubber, a, out, [[-.071, .01], [-.057, r * 1.14], [.002, r * 1.14], [.008, r]], n);
    p.lathe(bars, bright, a, out, [[.007, 1.09 * r], [.009, r], [.005, r * .96]], n);
    p.lathe(bars, 'dash', a, out, [[0, r], [0, .00001]], n, ([x, y, z]) => [s * .25 + .5 + .25 * (x - a[0]) / r,
      .25 - .25 * ((y - a[1]) * up[1] + (z - a[2]) * up[2]) / r]);
    p.node(name, a);
    p.box(name, 'caliper', plus(plus(a, up, r * .34), out, .004), [.0036, .985 * r, .002], 0, undefined, [X, up, out]);
    p.tube(name, dark, plus(a, out, .001), plus(a, out, .006), .006, 8, true);
  }
}

export function cycle(id: Bike, make: Make, head: V, brake: V, build: (p: Press) => void) {
  const { legs: [apart, high, leg, sleeve, sleeves] } = make;
  const spec = CAR_SPEC[id], dir = 'assets/car/' + id + '/', { grip: [x, y, z], pivot, rake, dials }: Frame = FRAME[id];
  mkdirSync(dir + 'tex', { recursive: true });
  const json = (file: string, data: unknown) => Bun.write(dir + file + '.json', JSON.stringify(data, null, 1));
  const used = new Set<string>();
  for (const lod of [0, 1, 2]) {
    const p = new Press(lod), o: V = [0, spec.radius, -spec.wheelbase / 2], stem = (h: number, s = 0): V => [s, h, o[2] + Math.tan(rake) * (h - o[1])];
    p.node(body); p.node(bars, o); p.node(fork, o); p.node(arm, [0, ...pivot]);
    wheel(p, id, make, false); wheel(p, id, make, true);
    for (const s of sides) {
      const w = apart * s, h = high;
      p.tube(fork, bright, stem(o[1] - .032, w), stem(h + .14, w), leg, p.count(12, 7, 5), true);
      p.tube(bars, sleeves, stem(h - .094, w), stem(y - .032, w), sleeve, p.count(12, 7, 5), true);
      p.tube(fork, dark, plus(o, X, s * .06), plus(o, X, w + s * .038), .026, lod ? 5 : 8, !lod);
      rail(p, bars, bright, .014, [stem(y - .049), [s * .114, y - .04, z - .084], [s * (x - .08), y, z], [s * x, y, z]]);
      p.tube(bars, rubber, [s * (x - .08), y, z], [s * (x + .067), y, z], .021, lod ? 6 : 10, lod < 2);
      if (lod < 2) p.tube(bars, bright, [s * (x + .068), y, z], [s * (x + .075), y, z], .018, 8, true);
      if (lod < 2) {
        p.box(bars, rubber, [s * (x - .09), y, z], [.047, .061, .058], lod ? 0 : .008);
        p.box(bars, 'caliper', [s * (x - .09), y + .015, z + .031], [.024, .016, .005]);
        rail(p, bars, bright, .006, [[s * (x - .096), y, z], [s * (x - .061), y, z - .081], [s * (x + .043), y, z - .064]]);
      }
    }
    p.tube(bars, dark, stem(y - .036, -.113), stem(y - .036, .113), .033, lod ? 5 : 8, !lod);
    const foot: V = [-.33, .059, .27];
    p.tube('stand', dark, [-.111, make.stand, .116], foot, .014, lod ? 4 : 8, !lod);
    p.box('stand', dark, foot, [.072, .014, .085]);
    build(p);
    crew(p, 'rider', make.clothes, { stripe: [.84, .94] });
    for (const node of p.nodes.values()) for (const part of node.parts) used.add(part.material);
    p.write(dir + 'car' + (lod ? '_lod' + lod : '') + '.glb');
    console.log(id, lod, p.nodes.size, 'parts', [...p.nodes.values()].reduce((n, node) => n + node.parts.reduce((m, a) => m + a.index.length / 3, 0), 0), 'triangles');
  }
  const proxy = new Press(2);
  for (const s of sides) proxy.tube(body, rubber, [-.058, spec.radius, s * spec.wheelbase / 2], [.058, spec.radius, s * spec.wheelbase / 2], spec.radius, 12, true);
  proxy.box(body, paint, [0, .662, .012], [.305, make.block[0], 1.24], .085, blue);
  proxy.box(body, paint, [0, .87, -.488], [.26, make.block[1], .25], 0, blue);
  if (make === scooter) proxy.box(body, paint, [0, .942, .675], [.57, .36, .48], 0, white);
  proxy.write(dir + 'car_proxy.glb');
  const table = JSON.parse(readFileSync('assets/car/knucklebone/tex/materials.json', 'utf8'));
  table.dash = { base: [1, 1, 1], textures: { color: 'dash_col.webp' }, roughness: .58 };
  table.rim = { base: make.rim.base, roughness: .28, metallic: .41, clearcoat: .48, ...make.rim };
  table.brass = { base: [.81, .406, .082], metallic: .74, roughness: .32 };
  table.crust = { base: [.83, .331, .064], roughness: .77 };
  table.card = { base: [.82, .62, .33], roughness: .86 }; table.pie = { ...table.dash };
  Object.assign(table, crewMaterials);
  for (const key of Object.keys(table)) if (!used.has(key)) delete table[key];
  for (const key of used) if (!table[key]) throw Error(key);
  table.needles = { rpm: { zero: 2.27, full_scale: -2.27, maximum: dials[0] }, speed: { zero: 2.27, full_scale: -2.27, maximum: dials[1] } };
  const print = Bun.spawnSync(['python3', 'art/range/bike_print.py', id], { stderr: 'inherit' });
  if (print.exitCode) throw Error('paint');
  return Promise.all([json('car', { eye: spec.eye, lamps: { head: [head], drive: [] }, exhaust: spec.pipes, brake: [brake] }), json('tex/materials', table)]);
}
