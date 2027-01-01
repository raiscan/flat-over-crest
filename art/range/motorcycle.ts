/** What the solo bikes share. Parts drawn on the stand with the steering straight and both springs at ride height. */
import { mkdirSync, readFileSync } from 'node:fs';
import { CAR_SPEC } from '../../src/contracts.ts';
import { FRAME, type Bike, type Frame } from '../../src/shared/bikes.ts';
import { type Helmet, helmetMaterials } from './helmets.ts';
import { crew, crewMaterials, notes, type Clothes } from './crew.ts';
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
  /** crossed wires; else a pressed wheel */ wires: boolean;
  /** radius of the brake drums, front and rear; without them: discs */ drums?: [number, number];
  /** tread: height, how many across the wheel, their width and their length along the road */ blocks: [high: number, many: number, wide: number, long: number];
  /** fork: legs from the middle, how high the lower ones reach, their radius, that of the sleeves and what those are made of */
  legs: [apart: number, high: number, radius: number, sleeve: number, sleeves: string];
  /** where the foot of the stand is hinged */ stand: number;
  /** what the rider wears, and the co-driver on the back */ clothes: Clothes; mate: Clothes; helmets: [Helmet, Helmet];
  /** use another part of a pale livery for the band */ band?: 'secondary' | 'accent';
  /** the rider's boots have iron soles of this material, and move by themselves */ iron?: string;
  /** level with the pedals all the way round */ flatBoots?: boolean;
  /** the far-away block that casts the shadow: body, bars (height of middle, height) */ block: [body: number, bars: number];
  rim: { base: V; roughness?: number; metallic?: number };
  /** cast instead of wires: arms, how wide one is, how far it leans round, two and two (a fork) */ cast?: [arms: number, wide: number, sweep?: number, forked?: boolean];
  /** discs in front (one or two), their radius in front and behind; 0: none. Else as on the Jumper */ discs?: { front: number; rear: number; two?: boolean };
  /** the legs and what holds them lie so far behind the line through the axle about which they turn */ lead?: number;
  /** where the fork ends at the top, when that is far below the grips */ top?: number;
  /** the right half of the handlebar, from the middle to the grip; false: this bike draws its own */ bend?: V[] | false;
  /** the clocks are on the body, not on the bars */ still?: boolean;
  /** false: grips and levers are drawn with the bike as well */ grips?: false;
  /** materials that only this bike has */ own?: Record<string, { base: V; roughness?: number; metallic?: number; clearcoat?: number }>;
}
export const crosser: Omit<Make, 'helmets'> = { rims: [21 * .0127, 18 * .0127], wires: true, blocks: [.012, 40, .016, .033], legs: [.093, .82, .024, .034, 'brass'], stand: .392, clothes: 'cross', mate: 'rally', block: [.59, .84], rim: { base: [.091, .108, .134] } };
export const scooter: Omit<Make, 'helmets'> = { rims: [.127, .127], wires: false, blocks: [0, 28, .006, .036], legs: [.079, .48, .017, .023, dark], stand: .238, clothes: 'chef', mate: 'rally', block: [.31, .48], rim: { base: [.767, .716, .602] } };
export const plate = (p: Press, name: string, at: V, across: V, up: V, uv: UV, material = paint) =>
  p.skin(name, material, 1, 1, (u, v) => plus(plus(at, across, u - .5), up, .5 - v),
    [across[1] * up[2] - across[2] * up[1], across[2] * up[0] - across[0] * up[2], across[0] * up[1] - across[1] * up[0]], uv);

/** Rounded pressings running fore and aft. Station, half width, bottom, top and optional offset to the right. A part of the way round: angles from the top, to the right. */
export function shell(p: Press, name: string, m: string, rows: number[][], uv?: UV, power = .62, [from, to] = [-PI, PI]) {
  const n = p.count(24, 14, 6), whole = to - from > 6, round = (x: number) => Math.sign(x) * Math.abs(x) ** power;
  const at = (a: number, i: number): V => {
    const [z, w, low, high, x = 0] = rows[i];
    return [x + w * round(sin(a)), (high + low + (high - low) * round(cos(a))) * .5, z];
  };
  p.skin(name, m, steps(whole ? n : Math.max(2, Math.ceil(n * (to - from) / (2 * PI))), from, to), rows.map((_, i) => i), at, (a, i) => {
    const [x, y] = sub(at(a + .005, i), at(a - .005, i)), [u, v, w] = sub(at(a, Math.min(i + 1, rows.length - 1)), at(a, Math.max(0, i - 1)));
    return [-y * w, x * w, y * u - x * v];
  }, uv, 1, whole);
}

/** Two parts of the same wheel in each pair of slots, so both get the axle's own motion blur. */
function wheel(p: Press, id: Bike, { rims, wires: big, drums, blocks: [tall, many, wide, long], cast, discs }: Make, back: boolean) {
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
  if (cast) return casting(p, hub, back ? arm : fork, o, rim, h, cast, discs ?? { front: .139, rear: .111 }, back);
  if (p.lod === 2) {
    if (big) {
      p.lathe(hub, 'rim', o, X, [[-h, rim - .021], [-h, rim], [h, rim], [h, rim - .021]], n);
      p.tube(hub, 'disc', plus(o, X, -.038), plus(o, X, .038), drums?.[+back] ?? (back ? .094 : .115), 7, true);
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
  if (drums) {
    const r = drums[+back], s = back ? 1 : -1;
    p.lathe(hub, 'disc', o, mul(X, s), [[-.043, .02], [-.036, r * .58], [-.012, r * .66], [.012, r * .95], [.018, r], [.036, r], [.041, r * .93], [.046, r * .62], [.05, .001]], n);
    if (!p.lod) for (const x of [.021, .027, .033]) p.lathe(hub, 'disc', o, mul(X, s), [[x - .0016, r], [x - .0008, r + .004], [x + .0008, r + .004], [x + .0016, r]], n);
    return;
  }
  const d = discs ? back ? discs.rear : discs.front : back ? .111 : .139, f = back ? 1 : -1; if (!d) return;
  if (discs?.two && !back) disc(p, hub, fork, o, d, 1);
  p.lathe(hub, 'disc', o, mul(X, f), [[.05, .043], [.047, d], [.053, d], [.053, .044]], n);
  if (!p.lod) for (const a of steps(24, 0, 2 * PI).slice(1)) {
    const dot = plus(o, [.0535 * f, (d - .014) * cos(a), (d - .014) * sin(a)]);
    p.lathe(hub, dark, dot, mul(X, f), [[0, .005], [0, .0001]], 5);
  }
  p.box(back ? arm : fork, 'caliper', plus(o, [f * .064, .036, d - .024]), [.043, .092, .055], p.lod ? 0 : .009);
}

/** A brake disc with its clamp, on one side of a wheel. */
function disc(p: Press, hub: string, holder: string, o: V, d: number, f: number, x = .05) {
  const n = p.count(52, 24, 12); p.lathe(hub, 'disc', o, mul(X, f), [[x, .043], [x - .003, d], [x + .003, d], [x + .003, .044]], n);
  if (!p.lod) for (const a of steps(24, 0, 2 * PI).slice(1)) p.lathe(hub, dark, plus(o, [(x + .0035) * f, (d - .014) * cos(a), (d - .014) * sin(a)]), mul(X, f), [[0, .005], [0, .0001]], 5);
  p.box(holder, 'caliper', plus(o, [f * (x + .014), .036, d - .024]), [.043, .092, .055], p.lod ? 0 : .009);
}
/** A cast wheel: a ring, a hub and flat arms, straight, leaning or in pairs. */
function casting(p: Press, hub: string, holder: string, o: V, rim: number, h: number, [arms, wide, sweep = 0, forked]: NonNullable<Make['cast']>, discs: NonNullable<Make['discs']>, back: boolean) {
  const n = p.count(52, 24, 12);
  p.lathe(hub, 'rim', o, X, [[-h, rim], [h, rim], [h, rim - .012], [.62 * h, rim - .024], [-.62 * h, rim - .024], [-h, rim - .012], [-h, rim]], n);
  p.lathe(hub, 'rim', o, X, [[-h * .8, .001], [-h * .8, .034], [-h * .5, .046], [h * .5, .046], [h * .8, .034], [h * .8, .001]], p.count(26, 14, 8)); p.tube(hub, dark, plus(o, X, -.058), plus(o, X, .058), .02, p.count(14, 8, 5), true);
  for (let i = 0; i < arms; i++) for (const s of forked ? sides : [0]) {
    const a = i * 2 * PI / arms, far = rim - .016, rows = steps(p.count(6, 3, 1)), way = (t: number) => a + sweep * t + s * PI / arms * .5 * Math.max(0, (t - .3) / .7);
    const at = (u: number, t: number): V => { const r = .036 + (far - .036) * t, b = way(t), y = Math.sign(cos(u)) * Math.abs(cos(u)) ** .5 * (wide * (forked ? .66 : 1) * (1 - .3 * t)), x = Math.sign(sin(u)) * Math.abs(sin(u)) ** .5 * h * (.62 - .16 * t); return plus(o, [x, r * cos(b) - y * sin(b), r * sin(b) + y * cos(b)]); };
    p.skin(hub, 'rim', steps(p.count(12, 6, 4), 0, 2 * PI), rows, at, (u, t) => { const b = way(t), y = cos(u), x = sin(u); return [x * 1.4, -y * sin(b), y * cos(b)]; }, undefined, 1, true);
  }
  const d = back ? discs.rear : discs.front; if (d) for (const f of back ? [1] : discs.two ? sides : [-1]) disc(p, hub, holder, o, d, f, Math.max(.05, h + .014));
}

/** The faces slope towards the rider. Draw the pointers at noon. */
export function clocks(p: Press, at: V, r: number, bars = 'bars') {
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
  const { legs: [apart, high, leg, sleeve, sleeves], lead = 0, bend, top, grips = true } = make;
  const spec = CAR_SPEC[id], dir = 'assets/car/' + id + '/', { grip: [x, y, z], pivot, rake, dials }: Frame = FRAME[id];
  mkdirSync(dir + 'tex', { recursive: true });
  const json = (file: string, data: unknown) => Bun.write(dir + file + '.json', JSON.stringify(data, null, 1));
  const used = new Set<string>();
  for (const lod of [0, 1, 2]) {
    const p = new Press(lod), o: V = [0, spec.radius, -spec.wheelbase / 2], stem = (h: number, s = 0): V => [s, h, o[2] + lead + Math.tan(rake) * (h - o[1])];
    p.node(body); p.node(bars, o); p.node(fork, o); p.node(arm, [0, ...pivot]);
    wheel(p, id, make, false); wheel(p, id, make, true);
    for (const s of sides) {
      const w = apart * s, h = high;
      p.tube(fork, bright, stem(o[1] - .032, w), stem(h + .14, w), leg, p.count(12, 7, 5), true);
      p.tube(bars, sleeves, stem(h - .094, w), stem(top ?? y - .032, w), sleeve, p.count(12, 7, 5), true);
      p.tube(fork, dark, plus(o, X, s * .06), plus(o, X, w + s * .038), .026, lod ? 5 : 8, !lod);
      if (lead) p.box(fork, sleeve > leg ? dark : bright, plus(o, [w, 0, lead / 2]), [2.4 * leg, 2.6 * leg, lead + 3 * leg], lod ? 0 : leg);
      if (bend === undefined) rail(p, bars, bright, .014, [stem(y - .049), [s * .114, y - .04, z - .084], [s * (x - .08), y, z], [s * x, y, z]]);
      else if (bend) pipe(p, bars, bright, [...bend, [x - .09, y, z], [x, y, z]].map(([i, j, k]) => [s * i, j, k]), .0135, p.count(18, 9, 5), p.count(9, 6, 4));
      if (!grips) continue;
      p.tube(bars, rubber, [s * (x - .08), y, z], [s * (x + .067), y, z], .021, lod ? 6 : 10, lod < 2);
      if (lod < 2) p.tube(bars, bright, [s * (x + .068), y, z], [s * (x + .075), y, z], .018, 8, true);
      if (lod < 2) {
        p.box(bars, rubber, [s * (x - .09), y, z], [.047, .061, .058], lod ? 0 : .008);
        p.box(bars, 'caliper', [s * (x - .09), y + .015, z + .031], [.024, .016, .005]);
        rail(p, bars, bright, .006, [[s * (x - .096), y, z], [s * (x - .061), y, z - .081], [s * (x + .043), y, z - .064]]);
      }
    }
    if (top === undefined) p.tube(bars, dark, stem(y - .036, -.113), stem(y - .036, .113), .033, lod ? 5 : 8, !lod);
    const foot: V = [-.33, .059, .27];
    p.tube('stand', dark, [-.111, make.stand, .116], foot, .014, lod ? 4 : 8, !lod);
    p.box('stand', dark, foot, [.072, .014, .085]);
    build(p);
    const stripe: [number, number] = [make.band === 'secondary' ? .5 : make.band === 'accent' ? .84 : .15, .94];
    crew(p, 'rider', make.clothes, { tails: true, helmet: make.helmets[0], stripe, iron: make.iron, flatBoots: make.flatBoots });
    crew(p, 'mate', make.mate, { passenger: true, tails: true, helmet: make.helmets[1], stripe }); notes(p, 'notes');
    for (const node of p.nodes.values()) for (const part of node.parts) used.add(part.material);
    p.write(dir + 'car' + (lod ? '_lod' + lod : '') + '.glb');
    console.log(id, lod, p.nodes.size, 'parts', [...p.nodes.values()].reduce((n, node) => n + node.parts.reduce((m, a) => m + a.index.length / 3, 0), 0), 'triangles');
  }
  const proxy = new Press(2);
  for (const s of sides) proxy.tube(body, rubber, [-.058, spec.radius, s * spec.wheelbase / 2], [.058, spec.radius, s * spec.wheelbase / 2], spec.radius, 12, true);
  proxy.box(body, paint, [0, .662, .012], [.305, make.block[0], 1.24], .085, blue);
  proxy.box(body, paint, [0, .87, -.488], [.26, make.block[1], .25], 0, blue);
  if (id === 'margherita') proxy.box(body, paint, [0, .942, .675], [.57, .36, .48], 0, white);
  proxy.write(dir + 'car_proxy.glb');
  const table = JSON.parse(readFileSync('assets/car/knucklebone/tex/materials.json', 'utf8'));
  table.dash = { base: [1, 1, 1], textures: { color: 'dash_col.webp' }, roughness: .58 };
  const { base, ...finish } = make.rim; table.rim = { base, roughness: .28, metallic: .41, clearcoat: .48, ...finish };
  table.brass = helmetMaterials.brass;
  table.crust = { base: [.83, .331, .064], roughness: .77 };
  table.card = { base: [.82, .62, .33], roughness: .86 }; table.pie = { ...table.dash };
  Object.assign(table, crewMaterials, helmetMaterials, make.own);
  for (const key of Object.keys(table)) if (!used.has(key)) delete table[key];
  for (const key of used) if (!table[key]) throw Error(key);
  table.needles = { rpm: { zero: 2.27, full_scale: -2.27, maximum: dials[0] }, speed: { zero: 2.27, full_scale: -2.27, maximum: dials[1] } };
  const print = Bun.spawnSync(['python3', 'art/range/bike_print.py', id], { stderr: 'inherit' });
  if (print.exitCode) throw Error('paint');
  return Promise.all([json('car', { eye: spec.eye, lamps: { head: [head], drive: [] }, exhaust: spec.pipes, brake: [brake] }), json('tex/materials', table)]);
}

// ------------------------------------------------------------------ for bikes that wear their engine outside
const unit = (a: V) => mul(a, 1 / (Math.hypot(...a) || 1)), cross = ([a, b, c]: V, [d, e, f]: V): V => [b * f - c * e, c * d - a * f, a * e - b * d];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** A soft line through points, n + 1 places on it. */
export function flow(points: V[], n: number): V[] {
  const at = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))];
  return steps(n, 0, points.length - 1).map(t => {
    const i = Math.min(points.length - 2, Math.floor(t)), u = t - i, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    return [0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3)) as V;
  });
}
/** A bent pipe, cable or bar. girth: its radius at parts of the way, [part, radius]. Its section doesn't twist. */
export function pipe(p: Press, name: string, m: string, points: V[], girth: number | number[][], along: number, around: number, uv?: UV) {
  const way = flow(points, along), ways = way.map((_, i) => unit(sub(way[Math.min(i + 1, along)], way[Math.max(0, i - 1)])));
  const r = (t: number) => {
    if (typeof girth === 'number') return girth;
    const j = Math.max(1, girth.findIndex(g => g[0] >= t)), [a, b] = [girth[j - 1], girth[j]]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0] || 1);
  };
  let u = unit(cross(ways[0], Math.abs(ways[0][1]) < .9 ? Y : Z));
  const frames = ways.map(d => { u = unit(plus(u, d, -dot(u, d))); return [u, cross(d, u)]; });
  const out = (a: number, i: number) => plus(mul(frames[i][0], cos(a)), frames[i][1], sin(a));
  p.skin(name, m, steps(around, 0, 2 * PI), way.map((_, i) => i), (a, i) => plus(way[i], out(a, i), r(i / along)), out, uv, 1, true);
}
/** A mudguard round an axle, thin, with a skin on both sides. Angles from the front over the top to the back. */
export function guard(p: Press, name: string, m: string, axle: V, r: number, from: number, to: number, half: number, uv?: UV, drop = .018) {
  const arc = steps(p.count(26, 12, 6), from, to), across = steps(p.count(6, 4, 2), -1, 1), span = to - from;
  const at = (a: number, u: number, d = 0): V => {
    const e = Math.min(1, .42 + 5.2 * Math.min(a - from, to - a) / span), h = r + d - drop * u * u; return [half * u * e, axle[1] + h * sin(a), axle[2] - h * cos(a)];
  };
  for (const [d, f] of [[0, 1], [-.004, -1]]) p.skin(name, m, across, arc, (u, a) => at(a, u, d), (_, a) => [0, f * sin(a), -f * cos(a)], uv);
}
/** A wound spring. */
export function coil(p: Press, name: string, m: string, top: V, foot: V, r: number, wire: number, turns: number) {
  const d = unit(sub(foot, top)), u = unit(cross(d, Math.abs(d[0]) < .9 ? X : Y)), w = cross(d, u), length = Math.hypot(...sub(foot, top)), n = turns * p.count(12, 7, 0);
  if (!n) return p.tube(name, m, top, foot, r * .92, 5);
  const ring = (t: number) => plus(mul(u, cos(t)), w, sin(t));
  p.skin(name, m, steps(n, 0, turns * 2 * PI), steps(p.count(6, 4, 3), 0, 2 * PI), (t, a) => plus(plus(plus(top, d, length * t / (turns * 2 * PI)), ring(t), r + wire * cos(a)), d, wire * sin(a)), (t, a) => plus(mul(ring(t), cos(a)), d, sin(a)));
}
/** A spring leg on each side: the sleeve belongs to the frame, the rod to the arm. When it goes in, the one slides into the other. */
export function legs(p: Press, top: V, foot: V, r = .026) {
  for (const s of sides) {
    const a: V = [s * top[0], top[1], top[2]], b: V = [s * foot[0], foot[1], foot[2]], d = sub(b, a), on = (t: number) => plus(a, d, t);
    p.tube(body, bright, on(.04), on(.46), r * 1.16, p.count(14, 8, 5), p.lod < 2); coil(p, arm, bright, on(.42), on(.90), r, .0048, 6); p.tube(arm, dark, on(.34), on(1), r * .42, p.count(8, 5, 4));
    if (p.lod < 2) { p.tube(body, dark, plus(a, X, -.02), plus(a, X, .02), .016, 8, true); p.tube(arm, dark, plus(b, X, -.02), plus(b, X, .02), .016, 8, true); }
  }
}
/** Rubber bellows between two places on the fork. They go up and down with the wheel. */
export function gaiter(p: Press, foot: V, top: V, r: number) {
  const axis = sub(top, foot), long = Math.hypot(...axis), n = p.count(9, 5, 1);
  p.lathe(fork, rubber, foot, axis, [[0, r * .8], ...Array.from({ length: n }, (_, i) => { const e = 1 - .22 * i / n, t = long / n; return [[(i + .1) * t, r * e], [(i + .32) * t, r * 1.3 * e], [(i + .6) * t, r * 1.3 * e], [(i + .84) * t, r * e]]; }).flat(), [long, r * .7]], p.count(16, 9, 5));
}
/** A finned barrel. Ribs are flat plates with round corners: [height, half width, half depth]. */
export function ribs(p: Press, m: string, foot: V, lean: number, rows: number[][], thick = .0028, core = .78, frame = axes(-lean), name = body) {
  const [X, up, back] = frame, at = (h: number) => plus(foot, up, h), last = rows[rows.length - 1], first = rows[0], keep = rows.filter((_, i) => p.lod === 0 || p.lod === 1 && i % 2 === 0);
  p.box(name, dark, at((first[0] + last[0]) / 2 - .012), [2 * core * first[1], last[0] - first[0] + .036, 2 * core * first[2]], p.lod ? 0 : .02, undefined, [X, up, back]);
  if (p.lod === 2) return p.box(name, m, at((first[0] + last[0]) / 2), [2 * last[1], last[0] - first[0], 2 * last[2]], 0, undefined, [X, up, back]);
  for (const [h, w, d] of keep) {
    const corner = Math.min(w, d) * .34, edge: [number, number][] = [];
    for (const [i, j, a] of [[1, 1, 0], [-1, 1, .5], [-1, -1, 1], [1, -1, 1.5]]) for (const t of steps(p.count(3, 1, 0), 0, .5)) edge.push([i * (w - corner) + corner * cos((a + t) * PI), j * (d - corner) + corner * sin((a + t) * PI)]);
    edge.push(edge[0]);
    const place = (k: number, y: number, f = 1): V => plus(plus(plus(foot, X, edge[k][0] * f), back, edge[k][1] * f), up, y), idx = edge.map((_, i) => i);
    p.skin(name, m, idx, [0, 1], (k, v) => place(k, h + (v - .5) * thick), k => plus(mul(X, edge[k][0] / w), back, edge[k][1] / d), undefined, 1, true);
    for (const f of [-1, 1]) p.skin(name, m, idx, [0, 1], (k, v) => place(k, h + f * thick / 2, v ? 1 : core * .9), mul(up, f), undefined, 1, true);
  }
}
/** Chain and chain wheels on the left. Both places: height, aft. */
export function drive(p: Press, box: [number, number], axle: [number, number], small: number, large: number, x: number) {
  const n = p.count(24, 12, 7), [h, a] = box, [y, z] = axle, long = Math.hypot(z - a, y - h);
  p.lathe('wheel_RR', 'disc', [0, y, z], X, [[x - .003, large * .62], [x - .003, large], [x + .003, large], [x + .003, large * .62]], n); if (p.lod < 2) p.tube(body, dark, [x - .008, h, a], [x + .008, h, a], small, n, true);
  for (const s of sides) {
    const from: V = [x, h + s * small, a], to: V = [x, y + s * large, z], d = sub(to, from), slope = Math.atan2(-d[1], d[2]);
    p.tube(arm, dark, from, to, .0065, p.count(6, 5, 3)); if (p.lod) continue;
    for (const t of steps(Math.round(long / .021), 0, 1).slice(1)) p.box(arm, 'disc', plus(from, d, t), [.013, .012, .0125], 0, undefined, axes(slope));
  }
  if (!p.lod) for (const t of steps(38, 0, 2 * PI).slice(1)) p.box('wheel_RR', 'disc', [x, y + (large + .003) * cos(t), z + (large + .003) * sin(t)], [.006, .010, .009], 0, undefined, axes(t));
}
