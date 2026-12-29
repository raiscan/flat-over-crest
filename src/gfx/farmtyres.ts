/**
 * The tractor's other tyres. A road or a snow tyre is a change of the picture on every other car (`TREAD` in car.ts); on wheels of two sizes with bars like garden steps
 * nobody would see that, so here they are shapes of their own, made while the car loads: smooth ones for the road, as on a hot rod, and chains to go round the farm tyres
 * in the snow. The rings on the side walls are shapes too. Metres, in the wheel's own frame: x across, turning about it.
 */
import type { Node, Part } from './glb.ts';

export type V3 = [number, number, number]; /** how far out, how far across */ export type At = [r: number, x: number];
interface Size {
  /** half of the road tyre from the bead to the middle; the first five as on the farm tyre, so its lettering fits */ road: At[]; /** where that lettering lies in the picture */ v: number[];
  /** the middle of each groove, half its width, its depth */ grooves: number[]; groove: [number, number];
  /** the farm tyre's side wall at the ring, and a string over its bars from the middle to the side: there lies the chain */ wall: [At, At]; over: At[];
  /** how many ladders go across; length, half width and thickness of a link */ rungs: number; link: [number, number, number];
}
const BACK: Size = {
  road: [[0.391, 0.133], [0.405, 0.152], [0.429, 0.171], [0.509, 0.187], [0.572, 0.1905], [0.612, 0.1915], [0.642, 0.188], [0.662, 0.179], [0.674, 0.165], [0.679, 0.148], [0.680, 0.128], [0.680, 0]], v: [0, 0.027, 0.062, 0.156, 0.229],
  grooves: [0.040, 0.104], groove: [0.0070, 0.012], wall: [[0.528, 0.1862], [0.556, 0.1848]], over: [[0.6800, 0], [0.6775, 0.120], [0.6755, 0.146], [0.662, 0.168], [0.632, 0.184], [0.590, 0.188]], rungs: 18, link: [0.070, 0.0265, 0.0092],
};
const FRONT: Size = {
  road: [[0.264, 0.060], [0.278, 0.068], [0.302, 0.076], [0.326, 0.084], [0.359, 0.087], [0.384, 0.0875], [0.401, 0.083], [0.412, 0.074], [0.418, 0.061], [0.420, 0.046], [0.420, 0]], v: [0, 0.039, 0.100, 0.161, 0.238],
  grooves: [0.021], groove: [0.0045, 0.008], wall: [[0.329, 0.0840], [0.347, 0.0830]], over: [[0.422, 0], [0.4215, 0.014], [0.4136, 0.058], [0.404, 0.077], [0.382, 0.086], [0.362, 0.088]], rungs: 14, link: [0.050, 0.0190, 0.0066],
};

export class Shape {
  private p: number[] = []; private n: number[] = []; private t: number[] = []; private c: number[] = []; private i: number[] = [];
  constructor(readonly material: string) {}
  /** a corner: place, direction, place in the picture, (light, how dirty it gets) */
  add(p: V3, n: V3, u: number, v: number, light: number, dirt: number): number { this.p.push(...p); this.n.push(...n); this.t.push(u, v); this.c.push(light, dirt, 40, 255); return this.p.length / 3 - 1; }
  /** wound so that it faces the way its corners point */
  tri(a: number, b: number, c: number) {
    const { p, n } = this, e = (i: number, k: number) => p[i * 3 + k]! - p[a * 3 + k]!, s = (k: number) => n[a * 3 + k]! + n[b * 3 + k]! + n[c * 3 + k]!;
    const d = (e(b, 1) * e(c, 2) - e(b, 2) * e(c, 1)) * s(0) + (e(b, 2) * e(c, 0) - e(b, 0) * e(c, 2)) * s(1) + (e(b, 0) * e(c, 1) - e(b, 1) * e(c, 0)) * s(2); if (d < 0) this.i.push(a, c, b); else this.i.push(a, b, c);
  }
  quad(a: number, b: number, c: number, d: number) { this.tri(a, b, c); this.tri(a, c, d); }
  get part(): Part { return { material: this.material, position: Float32Array.from(this.p), normal: Float32Array.from(this.n), uv: Float32Array.from(this.t), color: Uint8Array.from(this.c), index: Uint32Array.from(this.i) }; }
}
const TURN = Math.PI * 2, unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** a point at angle a, or the direction (r, x) there */ const round = (r: number, x: number, a: number): V3 => [x, r * Math.sin(a), r * Math.cos(a)];

/** turns a line about the axle. Edges sharper than about 40 degrees stay sharp. `side`: 1 for wheels on the right, -1 on the left, where the picture runs the other way */
function lathe(s: Shape, line: At[], steps: number, side: number, light: (i: number) => number, v?: (i: number) => number) {
  const dir = line.slice(1).map(([r, x], i): At => { const dr = r - line[i]![0], dx = x - line[i]![1], l = Math.hypot(dr, dx) || 1; return [dx / l, -dr / l]; });
  dir.forEach((d, i) => {
    const soft = (o: At | undefined): At => { if (!o || o[0] * d[0] + o[1] * d[1] < 0.77) return d; const r = o[0] + d[0], x = o[1] + d[1], l = Math.hypot(r, x); return [r / l, x / l]; };
    const rows = [[i, soft(dir[i - 1])], [i + 1, soft(dir[i + 1])]].map(([k, n]) => Array.from({ length: steps + 1 }, (_, j) => { const a = j / steps, at = line[k as number]!, m = n as At; return s.add(round(at[0], at[1], a * TURN), round(m[0], m[1], a * TURN), side < 0 ? a + 0.25 : 0.75 - a, v?.(k as number) ?? 0, light(k as number), 150); }));
    for (let j = 0; j < steps; j++) s.quad(rows[0]![j]!, rows[1]![j]!, rows[1]![j + 1]!, rows[0]![j + 1]!);
  });
}
export function roadTyre(z: Pick<Size, 'road' | 'v' | 'grooves' | 'groove'>, side: number, level: number): Part[] {
  const steps = [72, 36, 18][level]!, wall = new Shape('tyre'), tread = new Shape('slick'), end = z.v.length - 1, half = z.road.slice(0, end + 1);
  for (const o of [-1, 1]) { const line = half.map(([r, x]): At => [r, x * o]); if (o > 0) line.reverse(); const from = (i: number) => (o > 0 ? end - i : i); lathe(wall, line, steps, side, i => (from(i) ? 225 : 90), i => (o === side ? z.v[from(i)]! : 1 - z.v[from(i)]!)); }
  const top = z.road.at(-1)![0], [w, deep] = z.groove, over = z.road.slice(end, -1).map(([r, x]) => [r, x, 235]); // bead to middle, then the same backwards
  if (level < 2) for (const g of [...z.grooves].reverse()) { over.push([top, g + w, 215], [top - deep, g + w * 0.7, 70]); if (g) over.push([top - deep, g - w * 0.7, 70], [top, g - w, 215]); } // the groove down the middle needs only half
  const all = [...over.map(q => [q[0]!, -q[1]!, q[2]!]), ...over.reverse()]; lathe(tread, all.map((q): At => [q[0]!, q[1]!]), steps, side, i => all[i]![2]!); return [wall.part, tread.part];
}
/** the ring that says which tyres somebody has picked, on both walls */
export function ring(material: string, [a, b]: [At, At], side: number, level: number): Part {
  const s = new Shape(material), off = [0.0018, 0.005, 0.010][level]!; for (const o of [-1, 1]) { const line: At[] = [[a[0], (a[1] + off) * o], [b[0], (b[1] + off) * o]]; if (o > 0) line.reverse(); lathe(s, line, [72, 36, 18][level]!, side, () => 245); } return s.part;
}
/** one link: a bent wire that closes in itself; from further away a long stone. `t` along the chain, `w` across the link */
export function link(s: Shape, c: V3, t: V3, w: V3, [long, wide, wire]: Size['link'], light: number, dirt: number, coarse: boolean) {
  const n = cross(t, w), at = (u: number, v: number, h: number): V3 => [0, 1, 2].map(k => c[k]! + t[k]! * u + w[k]! * v + n[k]! * h) as V3, way = (u: number, v: number, h: number): V3 => [0, 1, 2].map(k => t[k]! * u + w[k]! * v + n[k]! * h) as V3;
  if (coarse) { const [a, b, d, e, f, g] = ([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as V3[]).map(q => s.add(at(q[0] * long * 0.6, q[1] * wide, q[2] * wire * 1.5), way(...q), 0, 0, light, dirt)) as [number, number, number, number, number, number]; for (const x of [a, b]) for (const [p, q] of [[d, f], [f, e], [e, g], [g, d]] as const) s.tri(x, p, q); return; }
  const h = long / 2 + wire - wide, rows = Array.from({ length: 8 }, (_, k) => { const a = (k + 0.5) / 8 * TURN, x = Math.cos(a), y = Math.sin(a), u = x * wide + Math.sign(x) * h, v = y * wide; return [0, 1, 2].map(j => { const b = (j + 0.25) / 3 * TURN, o = Math.cos(b), i = Math.sin(b); return s.add(at(u + x * o * wire, v + y * o * wire, i * wire), way(x * o, y * o, i), 0, 0, light, dirt); }); });
  rows.forEach((r, k) => { const q = rows[(k + 1) % 8]!; for (let j = 0; j < 3; j++) s.quad(r[j]!, q[j]!, q[(j + 1) % 3]!, r[(j + 1) % 3]!); });
}
/** a ladder of chains round the farm tyre. The steel that runs on the road is polished, the chains along the sides are not */
function chains(z: Size, level: number): Part[] {
  const worn = new Shape('steel_worn'), dull = new Shape('chain'), [long, wide, wire] = z.link, half = z.over, line: At[] = [...half.slice(1).reverse().map(([r, x]): At => [r, -x]), ...half], far = [0]; line.slice(1).forEach(([r, x], i) => far.push(far[i]! + Math.hypot(r - line[i]![0], x - line[i]![1])));
  const whole = far.at(-1)!, count = Math.round(whole / long), lift = wire + wide * 0.25, end = half.at(-1)!;
  /** the string at a length: place, direction along it */ const along = (d: number): [At, At] => { let i = 1; while (i < far.length - 1 && far[i]! < d) i++; const a = line[i - 1]!, b = line[i]!, l = far[i]! - far[i - 1]!, k = (d - far[i - 1]!) / l; return [[a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], [(b[0] - a[0]) / l, (b[1] - a[1]) / l]]; };
  for (let k = 0; k < z.rungs; k++) { const a = (k + 0.5) / z.rungs * TURN, sidewards: V3 = [0, Math.cos(a), -Math.sin(a)];
    if (level > 1) { const row = [0, 0.25, 0.5, 0.75, 1].map(f => { const [p, d] = along(f * whole), out = round(d[1], -d[0], a); return [-1, 1].map(o => { const q = round(p[0], p[1], a); return worn.add([0, 1, 2].map(j => q[j]! + out[j]! * lift * 1.6 + sidewards[j]! * o * wide * 0.8) as V3, out, 0, 0, 235, 30); }); }); for (let i = 0; i < 4; i++) worn.quad(row[i]![0]!, row[i]![1]!, row[i + 1]![1]!, row[i + 1]![0]!); continue; }
    for (let i = 0; i < count; i++) { const [p, d] = along((i + 0.5) / count * whole), out = round(d[1], -d[0], a), t = round(d[0], d[1], a), q = round(p[0], p[1], a), tilt = i % 2 ? 0.55 : -0.55; link(worn, [0, 1, 2].map(j => q[j]! + out[j]! * lift) as V3, t, unit([0, 1, 2].map(j => sidewards[j]! * Math.cos(tilt) + out[j]! * Math.sin(tilt)) as V3), z.link, 240, 20, level > 0); } }
  for (const o of [-1, 1]) { const n = level > 1 ? 18 : Math.round(end[0] * TURN / long / 2) * 2, x = (end[1] + lift) * o;
    if (level > 1) { lathe(dull, o > 0 ? [[end[0] + wide, x], [end[0] - wide, x]] : [[end[0] - wide, x], [end[0] + wide, x]], n, 1, () => 220); continue; }
    for (let i = 0; i < n; i++) { const a = i / n * TURN, tilt = i % 2 ? 0.55 : -0.55, up = round(1, 0, a); link(dull, round(end[0], x, a), [0, Math.cos(a), -Math.sin(a)], unit([Math.sin(tilt), up[1] * Math.cos(tilt), up[2] * Math.cos(tilt)]), z.link, 215, 90, level > 0); } }
  return [worn.part, dull.part];
}

/** the parts of `tyreSets`, in this order: which of them a set needs is always one piece without a gap */
const PIECES = { ringRoad: 0, road: 1, ringFarm: 2, farm: 3, chain: 4, ringSnow: 5, end: 6 } as const, P = PIECES;
/** from and to in those pieces: gravel, road, snow; the second pair with the ring */
export const PIECE_OF: readonly (readonly [plain: readonly [number, number], ringed: readonly [number, number]])[] = [[[P.farm, P.chain], [P.ringFarm, P.chain]], [[P.road, P.ringFarm], [P.ringRoad, P.ringFarm]], [[P.farm, P.ringSnow], [P.farm, P.end]]];
/** six groups of nodes (see `PIECES`) for the wheels of a tractor; `level` 0 from close by to 2 far away */
export function tyreSets(wheels: Node[], level: number): Node[][] {
  const groups: Node[][] = [[], [], [], [], [], []];
  for (const w of wheels) {
    const z = w.name[6] === 'F' ? FRONT : BACK, side = w.name[7] === 'L' ? -1 : 1, on = z.road.slice(0, z.v.length), k = (r: number): At => { let i = 1; while (i < on.length - 1 && on[i]![0] < r) i++; const a = on[i - 1]!, b = on[i]!; return [r, a[1] + (b[1] - a[1]) * (r - a[0]) / (b[0] - a[0])]; };
    const all: Part[][] = [[ring('ring_road', [k(z.wall[0][0]), k(z.wall[1][0])], side, level)], roadTyre(z, side, level), [ring('ring_gravel', z.wall, side, level)], w.parts.filter(p => p.material === 'tyre'), chains(z, level), [ring('ring_snow', z.wall, side, level)]];
    all.forEach((parts, i) => groups[i]!.push({ ...w, parts }));
  }
  return groups;
}
