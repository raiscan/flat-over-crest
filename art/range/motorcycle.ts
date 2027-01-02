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
/** Seam below the seat. Project along its real length so a pleat keeps its width over every change of profile. */
export const saddle = (front: number, back: number): UV => ([, , z], a) => [.5 + .49 * a / Math.PI, .01 + .98 * (z - front) / (back - front)];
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
  /** discs in front (one or two), their radius in front and behind; 0: none. Else as on the Jumper */ discs?: { front: number; rear: number; two?: boolean; solid?: boolean };
  /** the legs and what holds them lie so far behind the line through the axle about which they turn */ lead?: number;
  /** where the fork ends at the top, when that is far below the grips */ top?: number;
  /** the right half of the handlebar, from the middle to the grip; false: this bike draws its own */ bend?: V[] | false;
  /** the clocks are on the body, not on the bars */ still?: boolean;
  /** false: grips and levers are drawn with the bike as well */ grips?: false;
  /** Bulky parts that shade what faces them: ahead, up, radius, optionally the distance off centre of a pair. */
  shade?: [number, number, number, number?][];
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

/** The garage models also use the close-up fittings in this kit. */
class GarageBike extends Press {}

/** Raised hex head in a dark washer. The point is on the metal face, the axis points out. */
export function screw(p: Press, node: string, at: V, axis: V, r = .0055) {
  if (p.lod) return;
  p.lathe(node, dark, at, axis, [[r * .22, r * 1.44], [r * .22, .55 * r]], 8);
  p.lathe(node, bright, at, axis, [[-.001, r], [.68 * r, r], [.86 * r, .77 * r], [.86 * r, .0001]], 6);
}

/** Spokes from the boss to the chain ring or the brake track. Keep the daylight between them. */
function spider(p: Press, node: string, o: V, s: number, x: number, r: number, count: number, chain = false) {
  const axis = mul(X, s), n = p.count(18, 10, 6), outer = r * (chain ? .76 : .69);
  p.lathe(node, dark, o, axis, [[.032, .024], [x - .009, .037], [x + .005, .036], [x + .009, .028], [x + .009, .014]], n);
  p.lathe(node, bright, o, axis, [[x + .006, .026], [x + .011, .025], [x + .011, .016]], n);
  for (const a of steps(count, 0, 2 * PI).slice(1)) {
    const frame = axes(a), at = (d: number, depth = 0) => plus(plus(o, axis, x + depth), frame[1], d);
    p.box(node, dark, at((outer + .02) / 2), [.008, outer - .019, .023], 0, undefined, frame);
    if (!p.lod) {
      const boss = at(outer - .008, .003);
      p.lathe(node, chain ? bright : 'brass', boss, axis, [[-.006, .011], [.003, .011], [.005, .009], [.005, .004]], 10);
      p.lathe(node, dark, boss, axis, [[.0045, .005], [.0045, .0001]], 6);
    }
  }
}

/** Thin drilled steel track on a separate carrier. The calliper and its hanger stay with the leg. */
export function rotor(p: Press, node: string, holder: string, o: V, r: number, s: number, x: number, solid = false) {
  const axis = mul(X, s), n = p.count(48, 24, 12), paint = solid ? dark : 'caliper';
  p.lathe(node, 'disc', o, axis, [[x + .003, r * .64], [x - .003, r * .64], [x - .003, r], [x + .003, r], [x + .003, r * .64]], n);
  spider(p, node, o, s, x, r, 6);
  if (!p.lod) {
    if (!solid) for (const a of steps(18, 0, 2 * PI).slice(1)) for (const [d, b] of [[.78, a], [.91, a + .1]]) {
      const hole = plus(o, [s * (x + .0036), r * d * cos(b), r * d * sin(b)]);
      p.lathe(node, rubber, hole, axis, [[0, .0042], [0, .0001]], 5);
    }
    p.lathe(node, bright, o, axis, [[x + .0035, r], [x + .0035, r - .002]], n);
  }
  const rear = holder === arm, angle = rear ? -.74 : 1.2, frame = axes(angle);
  const at = (d: number, h: number, depth: number) => plus(plus(plus(o, axis, x + depth), frame[1], d), frame[2], h);
  p.box(holder, dark, at(.56 * r, 0, .022), [.012, .86 * r, .038], p.lod ? 0 : .004, undefined, frame);
  p.box(holder, paint, at(r - .012, 0, .012), [.038, .055, solid ? .067 : .085], p.lod ? 0 : .012, undefined, frame);
  if (!p.lod) for (const t of solid ? [0] : sides) {
    const q = at(r - .014, t * .019, .03);
    p.lathe(holder, paint, q, axis, [[-.006, .019], [.004, .019], [.008, .014], [.008, .001]], 12);
    screw(p, holder, plus(q, axis, .008), axis, .0047);
  }
}

/** The brake plate, arm and cable don't rotate with the finned drum. */
function drum(p: Press, holder: string, o: V, s: number, r: number) {
  const axis = mul(X, s), rear = holder === arm, n = p.count(24, 14, 7);
  p.lathe(holder, dark, o, axis, [[.043, .86 * r], [.049, .86 * r], [.051, .68 * r], [.054, .024]], n);
  p.lathe(holder, 'alloy', o, axis, [[.049, .79 * r], [.053, .73 * r], [.056, .029], [.056, .017]], n);
  if (p.lod) return;
  const foot = plus(o, [s * .058, -r * .41, r * .36]), end = plus(foot, [s * .006, -r * .66, -.009]);
  p.tube(holder, bright, foot, end, .005, 6);
  screw(p, holder, foot, axis, .006);
  p.tube(holder, dark, end, plus(o, [s * .076, rear ? .028 : .132, rear ? -.236 : .05]), .003, 5);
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
  if (spec.bike && !p.lod) for (const s of sides) {
    const axis = mul(X, s);
    if (cast) p.lathe(hub, bright, o, axis, [[h - .002, rim + .002], [h + .001, rim], [h + .001, rim - .004]], n);
    p.lathe(hub, 'disc', o, axis, [[.045, .024], [.061, .024], [.064, .019], [.064, .009]], 14);
  }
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
    if (spec.bike) drum(p, back ? arm : fork, o, s, r);
    p.lathe(hub, 'disc', o, mul(X, s), [[-.043, .02], [-.036, r * .58], [-.012, r * .66], [.012, r * .95], [.018, r], [.036, r], [.041, r * .93], [.046, r * .62], [.05, .001]], n);
    if (!p.lod) for (const x of [.021, .027, .033]) p.lathe(hub, 'disc', o, mul(X, s), [[x - .0016, r], [x - .0008, r + .004], [x + .0008, r + .004], [x + .0016, r]], n);
    return;
  }
  const d = discs ? back ? discs.rear : discs.front : back ? .111 : .139, f = back ? 1 : -1; if (!d) return;
  if (spec.bike) {
    for (const s of discs?.two && !back ? sides : [f]) rotor(p, hub, back ? arm : fork, o, d, s, .05, discs?.solid);
    return;
  }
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
  const d = back ? discs.rear : discs.front; if (d) for (const f of back ? [1] : discs.two ? sides : [-1]) {
    const x = Math.max(.05, h + .014);
    if (p instanceof GarageBike && p.lod < 2) rotor(p, hub, holder, o, d, f, x, discs.solid);
    else disc(p, hub, holder, o, d, f, x);
  }
}

/** A casting with a parting line, turned lip, recessed face and replaceable inspection cap. */
export function casing(p: Press, at: V, r: number, depth: number, bolts: number, lid: 'plug' | 'fins' | 'plain', finish = 'alloy') {
  const axis = mul(X, Math.sign(at[0])), n = p.count(24, 14, 7), face = plus(at, axis, depth);
  p.lathe(body, finish, at, axis, [[0, r], [depth * .68, r], [depth, .84 * r], [depth, .0001]], n);
  if (p.lod === 2) return;
  p.lathe(body, dark, face, axis, [[-depth * .28, r * .996], [-depth * .24, r * 1.005], [-depth * .15, r * .95]], n);
  p.lathe(body, bright, face, axis, [[-depth * .14, r * .935], [.001, r * .84], [.001, r * .795]], n);
  p.lathe(body, dark, face, axis, [[.0008, .65 * r], [.003, .60 * r], [.003, .0001]], n);
  if (lid === 'plug') {
    p.lathe(body, bright, face, axis, [[.002, r * .54], [.006, r * .5], [.008, r * .4], [.008, .0001]], n);
    if (!p.lod) {
      p.lathe(body, dark, face, axis, [[.008, r * .24], [.009, r * .22], [.009, .0001]], 12);
      p.lathe(body, 'alloy', face, axis, [[.009, .17 * r], [.011, .16 * r], [.011, .0001]], 8);
      p.box(body, rubber, plus(face, axis, .011), [.002, .004, .22 * r], 0, undefined, axes(-.27));
    }
  }
  if (lid === 'fins') for (const t of [-1, 0, 1]) {
    p.box(body, bright, plus(plus(face, axis, .003), Y, t * r * .193), [.007, .08 * r, r * (t ? .782 : .98)]);
  }
  if (!p.lod) for (const a of steps(bolts, .22, .22 + 2 * PI).slice(1)) {
    screw(p, body, plus(face, [0, .735 * r * cos(a), .735 * r * sin(a)]), axis, .068 * r);
  }
}

/** Tank filler with its black seal, polished rim and a folding tab over the lock. */
export function filler(p: Press, at: V, tilt: number, r: number, m = bright) {
  const frame = axes(tilt), [, axis, back] = frame, n = p.count(24, 12, 7);
  const point = (h: number, z = 0) => plus(plus(at, axis, h), back, z);
  p.lathe(body, rubber, at, axis, [[-.009, r], [.004, 1.08 * r], [.009, r]], n);
  p.lathe(body, m, at, axis, [[.007, r], [.015, r], [.018, .83 * r], [.018, .0001]], n);
  if (p.lod) return;
  p.lathe(body, dark, at, axis, [[.0185, r * .64], [.0185, r * .001]], 18);
  p.lathe(body, m, at, axis, [[.018, r * .56], [.02, r * .52], [.02, r * .001]], 18);
  p.box(body, dark, point(.0205, -.003), [.013, .002, .004], 0, undefined, frame);
  p.tube(body, bright, plus(point(.021, r * .44), X, -.012), plus(point(.021, r * .44), X, .012), .003, 6, true);
}

/** A sealed beam. The lens closes over a stepped silver reflector, bulb and retaining ring. */
export function headlight(p: Press, name: string, at: V, r: number, axis: V = [0, 0, -1]) {
  const n = p.count(32, 16, 8);
  const ring = (m: string, profile: number[][]) => p.lathe(name, m, at, axis, profile.map(([x, y]) => [r * x, r * y]), n);
  ring(rubber, [[-1.29, .035], [-.95, .8], [-.46, 1], [.07, 1], [.11, .77]]);
  ring(bright, [[-.16, .99], [-.11, 1.032], [.055, 1.032], [.128, .94], [.13, .877], [.105, .845]]);
  if (p.lod) return ring('lamp_head', [[.045, .86], [.134, .55], [.155, .002]]);
  ring('lamp_reflector', [[.136, .829], [.097, .782], [.058, .713], [.05, .62], [.013, .44], [.003, .31]]);
  ring('lamp_head', [[.055, .7], [.06, .64], [.045, .585]]);
  ring(dark, [[.035, .488], [.064, .453], [.062, .395]]);
  ring('lamp_head', [[.033, .42], [.103, .35], [.155, .25], [.169, .002]]);
  ring('lamp_glass', [[.116, .85], [.175, .67], [.208, .45], [.225, .001]]);
}

/** The steering animation turns every hand about this axis. Keep all faces square to it. */
export const dialTilt = .77, dialFrame = axes(-dialTilt);
export function pointer(p: Press, name: string, a: V, r: number, frame = dialFrame) {
  const [, up, out] = frame;
  p.node(name, a);
  const at = (h: number, depth: number) => plus(plus(a, up, r * h), out, r * depth);
  p.box(name, 'caliper', at(.32, .061), [.071 * r, 1.115 * r, .035 * r], 0, undefined, frame);
  if (p.lod) return;
  p.box(name, dark, at(-.186, .065), [.117 * r, .14 * r, .045 * r], 0, undefined, frame);
  p.lathe(name, dark, a, out, [[0, .122 * r], [.11 * r, .122 * r], [.124 * r, .077 * r]], 12);
  p.lathe(name, bright, a, out, [[.12 * r, .078 * r], [.135 * r, .067 * r], [.145 * r, .0001]], 12);
}

/** The faces slope towards the rider. Draw the pointers at noon. */
export function clocks(p: Press, at: V, r: number, bars = 'bars') {
  const [, up, out] = dialFrame;
  if (p instanceof GarageBike && !p.lod) {
    const bridge = plus(plus(at, up, -.82 * r), out, -.018);
    p.box(bars, dark, bridge, [r * 2.65, r * .52, .024], .006, undefined, dialFrame);
    p.lathe(bars, bright, bridge, out, [[.012, .009], [.015, .008], [.015, .001]], 10);
    p.box(bars, rubber, plus(bridge, out, .015), [.0023, .011, .002], 0, undefined, dialFrame);
  }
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
    if (p instanceof GarageBike) {
      pointer(p, name, a, r);
      if (!p.lod) {
        p.lathe(bars, dark, a, out, [[.005, r * .976], [.001, r * .915]], n);
        const tab = plus(plus(a, up, -r * .67), X, -s * r * .19);
        p.lathe(bars, bright, tab, out, [[.0006, .0017], [.0006, .0001]], 6);
      }
      continue;
    }
    p.node(name, a);
    p.box(name, 'caliper', plus(plus(a, up, r * .34), out, .004), [.0036, .985 * r, .002], 0, undefined, [X, up, out]);
    p.tube(name, dark, plus(a, out, .001), plus(a, out, .006), .006, 8, true);
  }
}

/** Diffuse shade from the tank, seat and engine. Bake into the stationary body only, before adding the crew. */
function shelter(p: Press, masses: NonNullable<Make['shade']>) {
  for (const { material, position, normal, color } of p.node(body).parts) {
    if (!color || /^(lamp|glass|mirror|dash)/.test(material)) continue;
    for (let i = 0, j = 0; i < position.length; i += 3, j += 4) {
      let light = 1;
      for (const [ahead, up, radius, off = 0] of masses) {
        const x = (position[i] < 0 ? -off : off) - position[i], y = up - position[i + 1], z = -ahead - position[i + 2];
        const d = x * x + y * y + z * z, r = radius * radius;
        if (d > 12 * r) continue;
        const facing = x * normal[i] + y * normal[i + 1] + z * normal[i + 2];
        const sky = Math.max(0, (facing + .3 * radius) / Math.sqrt(d + r));
        light *= 1 - .78 * sky * Math.max(0, Math.min(1, r / (d || r)) - 1 / 12);
      }
      color[j] = Math.round(color[j] * Math.max(.4, light));
    }
  }
}

export function cycle(id: Bike, make: Make, head: V, brake: V, build: (p: Press) => void) {
  const { legs: [apart, high, leg, sleeve, sleeves], lead = 0, bend, top, grips = true } = make;
  const spec = CAR_SPEC[id], dir = 'assets/car/' + id + '/', { grip: [x, y, z], pivot, rake, dials }: Frame = FRAME[id];
  mkdirSync(dir + 'tex', { recursive: true });
  const json = (file: string, data: unknown) => Bun.write(dir + file + '.json', JSON.stringify(data, null, 1));
  const used = new Set<string>();
  for (const lod of [0, 1, 2]) {
    const p = spec.bike ? new GarageBike(lod) : new Press(lod), o: V = [0, spec.radius, -spec.wheelbase / 2], stem = (h: number, s = 0): V => [s, h, o[2] + lead + Math.tan(rake) * (h - o[1])];
    p.node(body); p.node(bars, o); p.node(fork, o); p.node(arm, [0, ...pivot]);
    wheel(p, id, make, false); wheel(p, id, make, true);
    for (const s of sides) {
      const w = apart * s, h = high;
      p.tube(fork, bright, stem(o[1] - .032, w), stem(h + .14, w), leg, p.count(12, 7, 5), true);
      p.tube(bars, sleeves, stem(h - .094, w), stem(top ?? y - .032, w), sleeve, p.count(12, 7, 5), true);
      p.tube(fork, dark, plus(o, X, s * .06), plus(o, X, w + s * .038), .026, lod ? 5 : 8, !lod);
      if (lead) p.box(fork, sleeve > leg ? dark : bright, plus(o, [w, 0, lead / 2]), [2.4 * leg, 2.6 * leg, lead + 3 * leg], lod ? 0 : leg);
      if (spec.bike && !lod) {
        const axis = mul(X, s), end = plus(o, axis, apart + .038), dir = sub(stem(h + 1), stem(h));
        screw(p, fork, end, axis, .014);
        p.lathe(bars, rubber, stem(h - .094, w), dir, [[-.009, sleeve], [-.005, sleeve + .004], [.009, sleeve + .004], [.012, sleeve]], 14);
        const cap = stem(top ?? y - .032, w);
        p.lathe(bars, 'alloy', cap, dir, [[-.011, sleeve + .002], [.004, sleeve + .002], [.006, .007]], 12);
        screw(p, bars, plus(cap, dir, .006), dir, .009);
        if (make.discs?.front && (s < 0 || make.discs.two)) {
          const depth = make.cast ? Math.max(.05, spec.tyre * .69 + .014) : .05, d = make.discs.front - .012;
          const union = plus(o, [(depth + .019) * s, d * cos(1.2) + .031, d * sin(1.2) - .01]);
          const rise = Math.max(o[1] + .22, h - .04), clamp = stem(rise, w);
          pipe(p, fork, rubber, [union, plus(union, [s * .01, .034, 0]), plus(stem(o[1] + .16, w), Z, leg + .023), plus(clamp, Z, leg)], .0038, 13, 6);
          p.lathe(fork, dark, clamp, dir, [[-.006, leg], [-.004, leg + .005], [.004, leg + .005], [.006, leg]], 12);
        }
      }
      if (bend === undefined) rail(p, bars, bright, .014, [stem(y - .049), [s * .114, y - .04, z - .084], [s * (x - .08), y, z], [s * x, y, z]]);
      else if (bend) pipe(p, bars, bright, [...bend, [x - .09, y, z], [x, y, z]].map(([i, j, k]) => [s * i, j, k]), .0135, p.count(18, 9, 5), p.count(9, 6, 4));
      if (!grips) continue;
      p.tube(bars, rubber, [s * (x - .08), y, z], [s * (x + .067), y, z], .021, lod ? 6 : 10, lod < 2);
      if (lod < 2) p.tube(bars, bright, [s * (x + .068), y, z], [s * (x + .075), y, z], .018, 8, true);
      if (lod < 2) {
        p.box(bars, rubber, [s * (x - .09), y, z], [.047, .061, .058], lod ? 0 : .008);
        p.box(bars, 'caliper', [s * (x - .09), y + .015, z + .031], [.024, .016, .005]);
        if (spec.bike && !lod) {
          const axis = mul(X, s);
          for (const end of [-.071, .061]) p.lathe(bars, rubber, [s * (x + end), y, z], axis, [[-.005, .02], [-.004, .025], [.002, .025], [.004, .02]], 12);
          for (const u of [-.05, -.03, -.01, .01, .03, .05]) p.lathe(bars, dark, [s * (x + u), y, z], axis, [[-.001, .0218], [.001, .0218]], 10);
          p.box(bars, dark, [s * (x - .09), y - .009, z + .029], [.032, .018, .01], .003);
          p.box(bars, bright, [s * (x - .09), y - .009, z + .035], [.012, .012, .004]);
          screw(p, bars, [s * (x + .075), y, z], axis, .006);
          p.lathe(bars, bright, [s * (x + .043), y, z - .064], axis, [[-.009, .0001], [-.006, .007], [0, .009], [.006, .007], [.009, .0001]], 8);
        }
        rail(p, bars, bright, .006, [[s * (x - .096), y, z], [s * (x - .061), y, z - .081], [s * (x + .043), y, z - .064]]);
      }
    }
    if (top === undefined) p.tube(bars, dark, stem(y - .036, -.113), stem(y - .036, .113), .033, lod ? 5 : 8, !lod);
    else if (spec.bike && grips && lod < 2) {
      // A low top yoke, with collars for clip-ons or the two risers of a high bar.
      const frame = axes(rake), axis = frame[1], r = sleeve + .007, centre = stem(top - .018);
      p.box(bars, dark, centre, [2 * apart, .021, 2 * r], lod ? 0 : .006, undefined, frame);
      screw(p, bars, plus(centre, axis, .0105), axis, .013);
      for (const s of sides) {
        const at = plus(centre, X, s * apart);
        p.lathe(bars, dark, at, axis, [[-.033, sleeve], [-.032, r], [.01, r], [.013, sleeve]], lod ? 8 : 14);
        if (!lod) p.lathe(bars, 'alloy', at, axis, [[-.029, r + .001], [-.023, r + .001]], 14);
      }
    }
    const foot: V = [-.33, .059, .27];
    p.tube('stand', dark, [-.111, make.stand, .116], foot, .014, lod ? 4 : 8, !lod);
    p.box('stand', dark, foot, [.072, .014, .085]);
    build(p);
    if (make.shade) shelter(p, make.shade);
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
  table.saddle = { base: [1, 1, 1], textures: { color: 'saddle_col.webp' }, roughness: .59 };
  table.brass = helmetMaterials.brass;
  table.crust = { base: [.83, .331, .064], roughness: .77 };
  table.card = { base: [.82, .62, .33], roughness: .86 }; table.pie = { ...table.dash };
  Object.assign(table, crewMaterials, helmetMaterials, make.own);
  for (const key of Object.keys(table)) if (!used.has(key)) delete table[key];
  for (const key of used) if (!table[key]) throw Error(key);
  table.needles = { rpm: { zero: 2.27, full_scale: -2.27, maximum: dials[0] }, speed: { zero: 2.27, full_scale: -2.27, maximum: dials[1] } };
  const instruments = spec.bike ? [...dials.map(String), String(spec.limit), spec.maker] : [];
  const print = Bun.spawnSync(['python3', 'art/range/bike_print.py', id, ...instruments], { stderr: 'inherit' });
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
/** Rubber bellows between two places on the fork. They go up and down with the wheel. core: how thick the tube inside them is, where that is nearly as thick as they are */
export function gaiter(p: Press, foot: V, top: V, r: number, core = 0) {
  const axis = sub(top, foot), long = Math.hypot(...axis), n = p.count(9, 5, 1);
  p.lathe(fork, rubber, foot, axis, [[0, r * .8], ...Array.from({ length: n }, (_, i) => { const e = 1 - .22 * i / n, t = long / n, low = core ? Math.max(r * e, core + .0015) : r * e, high = core ? Math.max(r * 1.3 * e, low * 1.22) : r * 1.3 * e; return [[(i + .1) * t, low], [(i + .32) * t, high], [(i + .6) * t, high], [(i + .84) * t, low]]; }).flat(), [long, r * .7]], p.count(16, 9, 5));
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
    for (const f of [-1, 1]) p.skin(name, m, idx, [0, 1], (k, v) => place(k, h + f * thick / 2, v ? 1 : core * .9), mul(up, f), undefined, p instanceof GarageBike ? .43 : 1, true);
  }
}
/** Chain and chain wheels on the left. Both places: height, aft. */
export function drive(p: Press, box: [number, number], axle: [number, number], small: number, large: number, x: number) {
  const n = p.count(24, 12, 7), [h, a] = box, [y, z] = axle, long = Math.hypot(z - a, y - h);
  p.lathe('wheel_RR', 'disc', [0, y, z], X, [[x - .003, large * .62], [x - .003, large], [x + .003, large], [x + .003, large * .62]], n); if (p.lod < 2) p.tube(body, dark, [x - .008, h, a], [x + .008, h, a], small, n, true);
  if (p instanceof GarageBike && p.lod < 2) spider(p, 'wheel_RR', [0, y, z], Math.sign(x), Math.abs(x), large, 5, true);
  for (const s of sides) {
    const from: V = [x, h + s * small, a], to: V = [x, y + s * large, z], d = sub(to, from), slope = Math.atan2(-d[1], d[2]);
    p.tube(arm, dark, from, to, .0065, p.count(6, 5, 3)); if (p.lod) continue;
    for (const t of steps(Math.round(long / .021), 0, 1).slice(1)) p.box(arm, 'disc', plus(from, d, t), [.013, .012, .0125], 0, undefined, axes(slope));
  }
  if (!p.lod) for (const t of steps(38, 0, 2 * PI).slice(1)) p.box('wheel_RR', 'disc', [x, y + (large + .003) * cos(t), z + (large + .003) * sin(t)], [.006, .010, .009], 0, undefined, axes(t));
}
