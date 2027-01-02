/** A small press shop. All measurements in the game's axes, in metres. The GLBs it writes have no special loader. */
import { writeFileSync } from 'node:fs';
import { mergeParts, type Node, type Part } from '../../src/gfx/glb.ts';

export type V = [number, number, number];
export type UV = (p: V, u: number, v: number) => [number, number];
export type Surface = (u: number, v: number) => V;
export const X: V = [1, 0, 0], Y: V = [0, 1, 0], Z: V = [0, 0, 1], O: V = [0, 0, 0];
export const plus = (a: V, b: V, t = 1): V => [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t];
export const mul = (a: V, t: number) => plus(O, a, t);
export const sub = (a: V, b: V) => plus(a, b, -1);
export const mix = (a: V, b: V, t: number) => plus(a, sub(b, a), t);
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V) => mul(a, 1 / (Math.hypot(...a) || 1));
const cross = ([a, b, c]: V, [d, e, f]: V): V => [b * f - c * e, c * d - a * f, a * e - b * d];
const clamp = (x: number, r: number) => Math.max(-r, Math.min(x, r));
export const steps = (n: number, a = 0, b = 1) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
// The chrome chip at the bottom of the cabin kit's metal sheet. Untextured parts need no chart.
const chrome: UV = () => [.0625, .875];
/** shade of a place by its height */
const byte = (x: number) => Math.round(255 * Math.min(1, Math.max(0, x)));
const tint = (y: number, shade: number) => { const low = 1 - y / 1.25; return [byte(shade * (1 - .14 * Math.max(0, low))), byte(.1 + .9 * low), byte(.14 + .14 * low), 255]; };
/** a corner of a triangle: where it is and where it looks */
export interface Corner { at: V; out: V }
export class Press {
  nodes = new Map<string, Node>();
  constructor(public lod: number) {}
  count(a: number, b: number, c: number) { return [a, b, c][this.lod]; }
  node(name: string, translation: V = O) {
    if (!this.nodes.has(name)) this.nodes.set(name, { name, translation, parent: -1, rotation: [0, 0, 0, 1], parts: [] });
    return this.nodes.get(name)!;
  }
  /** Rows sampled at the creases, smooth between. At a tube seam both copies of a point take the same normal. */
  skin(name: string, material: string, across: number | number[], along: number | number[], at: Surface,
       out: V | Surface, uv: UV | undefined = material === 'metal_bright' ? chrome : undefined, shade = 1, closed = false) {
    const node = this.node(name), U = typeof across === 'number' ? steps(across) : across, V = typeof along === 'number' ? steps(along) : along;
    const w = U.length, h = V.length, points = V.flatMap(v => U.map(u => at(u, v)));
    const pos: number[] = [], normal: number[] = [], tex: number[] = [], col: number[] = [], index: number[] = [];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const k = j * w + i, a = points[k], u = U[i], v = V[j];
      const du = sub(points[i === w - 1 ? closed ? k - w + 2 : k : k + 1], points[i === 0 ? closed ? k + w - 2 : k : k - 1]);
      const dv = sub(points[j === h - 1 ? k : k + w], points[j === 0 ? k : k - w]);
      const n = cross(du, dv), face = typeof out === 'function' ? out(u, v) : out, reverse = dot(n, face) < 0;
      pos.push(...sub(a, node.translation)); if (uv) tex.push(...uv(a, u, v));
      normal.push(...unit(typeof out === 'function' ? face : reverse ? mul(n, -1) : n));
      col.push(...tint(a[1], shade));
      if (i + 1 < w && j + 1 < h) {
        const b = k + (reverse ? w : 1), c = k + (reverse ? 1 : w);
        index.push(k, b, c, c, b, k + w + 1);
      }
    }
    node.parts.push({ material, position: new Float32Array(pos), normal: new Float32Array(normal), uv: uv ? new Float32Array(tex) : null, color: new Uint8Array(col), index: new Uint32Array(index) });
  }
  /** Triangles of somebody else's making, three corners each. Corners in the same place that look the same way become one. */
  patch(name: string, material: string, corners: Corner[], uv?: (p: V) => [number, number], shade = 1) {
    const node = this.node(name), pos: number[] = [], normal: number[] = [], tex: number[] = [], col: number[] = [], known = new Map<string, number>();
    const index = corners.map(({ at, out }) => {
      const key = [...at.map(x => Math.round(x * 1e6)), ...out.map(x => Math.round(x * 500))].join(), old = known.get(key); if (old !== undefined) return old;
      pos.push(...sub(at, node.translation)); normal.push(...unit(out)); col.push(...tint(at[1], shade)); if (uv) tex.push(...uv(at));
      known.set(key, known.size); return known.size - 1;
    }), whole: number[] = []; for (let i = 0; i < index.length; i += 3) { const [a, b, c] = index.slice(i, i + 3); if (a !== b && b !== c && c !== a) whole.push(a, b, c); }
    if (whole.length) node.parts.push({ material, position: new Float32Array(pos), normal: new Float32Array(normal), uv: uv ? new Float32Array(tex) : null, color: new Uint8Array(col), index: new Uint32Array(whole) });
  }
  box(name: string, m: string, centre: V, size: V, radius = 0, uv?: UV, axes = [X, Y, Z], shade = 1) {
    const half = mul(size, .5), r = Math.min(radius, Math.min(...half) * .96);
    const world = ([x, y, z]: V) => plus(plus(mul(axes[0], x), axes[1], y), axes[2], z);
    const row = (h: number) => r ? [-h, r - h, h - r, h] : [-h, h];
    for (const i of [0, 1, 2]) for (const s of [-1, 1]) {
      const j = (i + 1) % 3, k = (i + 2) % 3;
      const part = (u: number, v: number, normal = false): V => {
        const a: V = [0, 0, 0]; a[i] = half[i] * s; a[j] = u; a[k] = v;
        const inner = a.map((x, l) => clamp(x, half[l] - r)) as V, n = r ? unit(sub(a, inner)) : mul([X, Y, Z][i], s);
        return normal ? world(n) : plus(centre, world(plus(inner, n, r)));
      };
      this.skin(name, m, row(half[j]), row(half[k]), part, (u, v) => part(u, v, true), uv, shade);
    }
  }
  /** A turned part. Each station is (distance along the spindle, radius). Repeat stations at a sharp corner, in a new call. */
  lathe(name: string, m: string, at: V, axis: V, profile: number[][], sides: number, uv?: UV, shade = 1) {
    const d = unit(axis), p = unit(cross(Math.abs(d[0]) < .8 ? X : Y, d)), q = cross(d, p);
    const radial = (u: number) => plus(mul(p, Math.cos(u * 2 * Math.PI)), q, Math.sin(u * 2 * Math.PI));
    const point = (u: number, v: number) => plus(plus(at, d, profile[v][0]), radial(u), profile[v][1]);
    const facing = (u: number, v: number) => {
      const a = profile[Math.max(0, v - 1)], b = profile[Math.min(profile.length - 1, v + 1)];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return plus(mul(radial(u), (b[0] - a[0]) / len), d, (a[1] - b[1]) / len);
    };
    this.skin(name, m, sides, profile.map((_, i) => i), point, facing, uv, shade, true);
  }
  tube(name: string, m: string, start: V, end: V, r: number, n = this.count(8, 6, 4), caps = false) {
    const axis = sub(end, start), h = Math.hypot(...axis);
    this.lathe(name, m, start, axis, [[0, r], [h, r]], n);
    if (caps) for (const [a, b] of [[0, -1], [h, 1]]) this.lathe(name, m, plus(start, unit(axis), a), mul(axis, b), [[0, r], [0, .0001]], n);
  }
  /** One bent tube through the points. At a bend both halves are cut on the same slant and share that edge,
   * so nothing shows through the joint. Only a bend too tight for the slant leaves two separate tubes. */
  run(name: string, m: string, r: number, points: V[], n = this.count(8, 6, 4)) {
    const dots = points.filter((a, i) => !i || Math.hypot(...sub(a, points[i - 1])) > 1e-5), last = dots.length - 1;
    if (last < 1) return;
    const long = dots.slice(1).map((a, i) => Math.hypot(...sub(a, dots[i]))), way = dots.slice(1).map((a, i) => unit(sub(a, dots[i])));
    // Half the angle of the bend between two lengths: how far the slant reaches along the tube, for a radius of one.
    const slant = (a: number, b: number) => { const c = dot(way[a], way[b]); return c < -.6 ? 9 : Math.sqrt((1 - c) / (1 + c)); };
    const fits = (a: number, b: number) => r * slant(a, b) < .45 * Math.min(long[a], long[b]);
    const loop = last > 2 && Math.hypot(...sub(dots[0], dots[last])) < 1e-5 && fits(last - 1, 0);
    type Ring = { at: V; cut: V; way: V; u: V; v: V; next?: [V, V] };
    let u = unit(Math.abs(way[0][0]) < .8 ? [0, way[0][2], -way[0][1]] : [-way[0][2], 0, way[0][0]]);
    let v: V = [way[0][1] * u[2] - way[0][2] * u[1], way[0][2] * u[0] - way[0][0] * u[2], way[0][0] * u[1] - way[0][1] * u[0]];
    const flip = (a: V, cut: V) => plus(a, cut, -2 * dot(a, cut));
    const end = (i: number, k: number, u: V, v: V): Ring => {
      if (!loop) return { at: dots[i], cut: way[k], way: way[k], u, v };
      const cut = unit(plus(way[last - 1], way[0]));
      return { at: dots[i], cut, way: way[k], u, v, next: [flip(u, cut), flip(v, cut)] };
    };
    let rings: Ring[] = [end(0, 0, u, v)];
    const done = () => {
      const ring = rings;
      const look = (k: number, a: number): V => {
        const q = ring[k], [c, s] = [Math.cos(a * 2 * Math.PI), Math.sin(a * 2 * Math.PI)], one = plus(mul(q.u, c), q.v, s);
        return q.next ? unit(plus(one, plus(mul(q.next[0], c), q.next[1], s))) : one;
      };
      this.skin(name, m, n, ring.map((_, k) => k), (a, k) => {
        const q = ring[k], from = plus(mul(q.u, r * Math.cos(a * 2 * Math.PI)), q.v, r * Math.sin(a * 2 * Math.PI));
        return plus(plus(q.at, from), q.way, -dot(from, q.cut) / dot(q.way, q.cut));
      }, (a, k) => look(k, a), undefined, 1, true);
    };
    for (let i = 1; i < last; i++) {
      const a = way[i - 1], b = way[i], lean = slant(i - 1, i);
      if (!fits(i - 1, i)) {
        rings.push({ at: dots[i], cut: a, way: a, u, v }); done();
        u = unit(plus(u, b, -dot(u, b))); v = [b[1] * u[2] - b[2] * u[1], b[2] * u[0] - b[0] * u[2], b[0] * u[1] - b[1] * u[0]];
        rings = [{ at: dots[i], cut: b, way: b, u, v }];
        continue;
      }
      // A bend between two straights keeps them straight in the light: one more ring on either side of it.
      const cut = unit(plus(a, b)), clear = !this.lod && lean > .25 && Math.min(long[i - 1], long[i]) > 5 * r, off = Math.min(r * (lean + .4), .45 * Math.min(long[i - 1], long[i]));
      const nu = unit(flip(u, cut)), nv = unit(flip(v, cut));
      if (clear) rings.push({ at: plus(dots[i], a, -off), cut: a, way: a, u, v });
      rings.push({ at: dots[i], cut, way: a, u, v, next: [nu, nv] });
      [u, v] = [nu, nv];
      if (clear) rings.push({ at: plus(dots[i], b, off), cut: b, way: b, u, v });
    }
    rings.push(end(last, last - 1, u, v));
    done();
  }
  write(file: string) {
    const nodes = [...this.nodes.values()].filter(n => n.parts.length);
    for (const n of nodes) n.parts = [...Map.groupBy(n.parts, p => p.material).values()].map(group => {
      if (group.length === 1) return group[0];
      const part = mergeParts(group);
      if (!group.some(p => p.uv)) part.uv = null;
      return part;
    });
    writeGLB(file, nodes);
  }
}

function writeGLB(file: string, nodes: Node[]) {
  const data: Buffer[] = [], materials: string[] = [];
  const bufferViews: { buffer: number; byteOffset: number; byteLength: number }[] = [];
  const accessors: { bufferView: number; componentType: number; normalized?: boolean; count: number; type: string; min?: number[]; max?: number[] }[] = [];
  let size = 0;
  function put(a: Uint8Array | Float32Array | Uint32Array, count: number, bounds = false) {
    const buf = Buffer.from(a.buffer, a.byteOffset, a.byteLength), index = bufferViews.length;
    bufferViews.push({ buffer: 0, byteOffset: size, byteLength: buf.length }); size += buf.length; data.push(buf);
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    if (bounds) a.forEach((x, i) => { const j = i % 3; min[j] = Math.min(min[j], x); max[j] = Math.max(max[j], x); });
    accessors.push({ bufferView: index, componentType: a instanceof Float32Array ? 5126 : a instanceof Uint32Array ? 5125 : 5121,
      normalized: a instanceof Uint8Array || undefined, count: a.length / count, type: ['', 'SCALAR', 'VEC2', 'VEC3', 'VEC4'][count], ...bounds && { min, max } });
    return index;
  }
  const primitive = (p: Part) => {
    if (!materials.includes(p.material)) materials.push(p.material);
    return { material: materials.indexOf(p.material), indices: put(p.index, 1), attributes: {
      POSITION: put(p.position, 3, true), NORMAL: put(p.normal, 3), TEXCOORD_0: p.uv ? put(p.uv, 2) : undefined, COLOR_0: p.color ? put(p.color, 4) : undefined,
    } };
  };
  const meshes = nodes.map(n => ({ primitives: n.parts.map(primitive) }));
  const json = JSON.stringify({ asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }],
    nodes: nodes.map(({ name, translation, rotation }, mesh) => ({ name, translation, rotation, mesh })), meshes, materials: materials.map(name => ({ name })),
    accessors, bufferViews, buffers: [{ byteLength: size }] });
  const buf = Buffer.from(json + ' '.repeat(-Buffer.byteLength(json) & 3));
  const header = new Uint32Array([0x46546c67, 2, buf.length + size + 28, buf.length, 0x4e4f534a]), bin = new Uint32Array([size, 0x004e4942]);
  writeFileSync(file, Buffer.concat([Buffer.from(header.buffer), buf, Buffer.from(bin.buffer), ...data]));
}
