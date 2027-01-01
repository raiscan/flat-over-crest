import { prizeScale, onPrize } from '../../shared/monsters.ts';
/** A drawing is in metres, in the frame of the car. Only the finished buffers are in the frame of each moving part.
 * Each primitive closes its own edges. Share vertices where the light must run smoothly round a corner, split them at a crease. */
import { clamp } from '../../shared/mathx.ts';
import type { Vec3 as V } from '../../contracts.ts';
import { MONSTER_SPEC, type Monster, TRAVEL } from '../../shared/monsters.ts';
import type { Node, Part } from '../glb.ts';

export type { V, Monster };
export type Section = [z: number, bottom: number, top: number, halfWidth: number, corner?: number, x?: number];
export type Pair = [number, number];
export const tau = 2 * Math.PI;
export const normal = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a: V, b: V, scale = 1): V => [a[0] + scale * b[0], a[1] + scale * b[1], a[2] + scale * b[2]];
export function both(draw: (side: number) => void) { draw(-1); draw(1); }

class Batch {
  p: number[] = []; n: number[] = []; u: number[] = []; c: number[] = []; i: number[] = [];
  constructor(readonly material: string) {}
  tri(a: number, b: number, c: number) { this.i.push(a, b, c); }
  quad(a: number, b: number, c: number, d: number) { this.i.push(a, b, c, a, c, d); }
  finish(): Part {
    return { material: this.material, position: new Float32Array(this.p), normal: new Float32Array(this.n),
      uv: new Float32Array(this.u), color: new Uint8Array(this.c), index: new Uint32Array(this.i) };
  }
}

type Group = { name: string; at: V; batches: Map<string, Batch> };
const group = (name: string, at: V): Group => ({ name, at, batches: new Map() });
const zero: V = [0, 0, 0];
type Turn = (a: V) => V;
export class Kit {
  readonly spec;
  readonly travel;
  readonly front: number;
  readonly tail: number;
  readonly cab: number;
  readonly floor: number;
  readonly both = both;
  private here = group('body', zero);
  private groups = [this.here];
  private exterior?: Group;
  private turn?: Turn;
  private shift: V = zero;
  private shade = 1;
  private paint = 0;
  constructor(readonly id: Monster, readonly lod: number, spec = MONSTER_SPEC[id]) {
    const s = this.spec = spec;
    this.travel = TRAVEL[id];
    this.tail = s.size[2] / 2 - .09; this.front = -this.tail;
    this.cab = s.eye[2]; this.floor = s.eye[1] - .77;
  }

  pick(near: number, middle: number, far: number) { return this.lod === 0 ? near : this.lod === 1 ? middle : far; }
  finish(): Node[] {
    return this.groups.filter(g => g !== this.exterior || g.batches.size).map(g => ({ name: g.name, parent: -1, translation: g.at, rotation: [0, 0, 0, 1],
      parts: Array.from(g.batches.values(), b => b.finish()) }));
  }
  protected get onPin() { return this.here !== this.groups[0] && !this.onOutside; }
  protected get onOutside() { return this.here === this.exterior; }
  /** Keep all the fixed pieces hidden from the driver's seat on one pin. */
  outside(draw: () => void) {
    const save = this.here;
    if (this.onPin) throw Error('Set outside on the hinge itself.');
    if (!this.exterior) this.groups.push(this.exterior = group('outside', zero));
    this.here = this.exterior; draw(); this.here = save;
  }
  part(name: string, pivot: V, draw: () => void) {
    const save = this.here;
    this.here = group(name, pivot); this.groups.push(this.here); draw(); this.here = save;
  }
  /** Rotate the drawing around a pin, radians about X then Y then Z. */
  rotate(pin: V, [x, y, z]: V, draw: () => void) {
    const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z);
    const old = this.turn, shift = this.shift;
    const turn = ([u, v, w]: V): V => {
      const h = v * a - w * b, j = w * a + v * b, k = u * c + j * d;
      const t: V = [k * e - h * f, h * e + k * f, j * c - u * d];
      return old ? old(t) : t;
    };
    this.turn = turn; this.shift = add(shift, sub(old ? old(pin) : pin, turn(pin)));
    draw(); this.shift = shift; this.turn = old;
  }
  /** Shade under an overhang, or deepen a recess. */
  dark(value: number, draw: () => void) { const old = this.shade; this.shade *= value; draw(); this.shade = old; }

  private batch(mat: string) {
    this.paint = mat === 'primary' ? 1 : mat === 'secondary' ? 2 : mat === 'accent' ? 3 : 0;
    if (this.paint) mat = 'paint';
    let b = this.here.batches.get(mat);
    if (!b) this.here.batches.set(mat, b = new Batch(mat));
    return b;
  }
  private put(b: Batch, p: V, n: V, light = 1, u = 0, v = 0) {
    if (this.turn) { p = add(this.shift, this.turn(p)); n = this.turn(n); }
    const at = this.here.at, i = b.p.length / 3;
    b.p.push(p[0] - at[0], p[1] - at[1], p[2] - at[2]); b.n.push(...n);
    if (this.paint) b.u.push((this.paint - .5) / 3, .99);
    else b.u.push(u, v);
    const shadow = light * this.shade * (1 - .16 * Math.max(0, -n[1]));
    // The paint at the lower edge and on the front lip catches stones. Keep them off the signwriting.
    const wear = this.paint ? Math.max(0, Math.min(1, (this.floor + .131 - p[1]) * 3 + Math.max(0, -n[2] - .55))) : 0;
    b.c.push(Math.min(255, 255 * shadow), Math.max(36, Math.min(240, 196 - 44 * p[1] + 94 * (1 - shadow))), 71 + wear * 114, 255);
    return i;
  }
  /** Indexed surface with a continuous normal across neighbouring patches. */
  mesh(mat: string, points: V[], normals: V[], indices: number[], shade: number[], uv: Pair[]) {
    const m = this.batch(mat), start = m.p.length / 3;
    for (let i = 0; i < points.length; i++) this.put(m, points[i], normals[i], shade[i], uv[i][0], uv[i][1]);
    for (const i of indices) m.i.push(start + i);
  }
  private face(b: Batch, a: V, c: V, d: V, e: V) {
    const n = normal(cross(sub(c, a), sub(d, a)));
    b.quad(this.put(b, a, n), this.put(b, c, n), this.put(b, d, n), this.put(b, e, n));
  }
  private projection?: (point: V) => Pair;
  /** Carry one print across several overlapping pieces. Map a point in metres to fractions from the top left. */
  project(to: (point: V) => Pair, draw: () => void) {
    const old = this.projection; this.projection = to;
    try { draw(); } finally { this.projection = old; }
  }
  /** A grid of points from the top left of a sheet of print. The back follows the folds, the four edges are sewn up. */
  protected cloth(rows: V[][], depth: number, u: number, v: number, w: number, h: number, cut?: number[][]) {
    const end = rows[0]?.length - 1, last = rows.length - 1;
    if (!(end > 0 && last > 0 && depth > 0) || rows.some(row => row.length !== end + 1)) throw Error('Give the cloth a rectangular grid at least two points across and two deep.');
    const plain = cut || this.projection, step = plain ? 3 : 2, stride = step * (end + 1);
    const m = this.batch('paint'), start = m.p.length / 3;
    for (let j = 0; j <= last; j++) for (let i = 0; i <= end; i++) {
      const p = rows[j][i], across = sub(rows[j][Math.min(i + 1, end)], rows[j][Math.max(i - 1, 0)]);
      const down = sub(rows[Math.min(j + 1, last)][i], rows[Math.max(j - 1, 0)][i]), n = normal(cross(down, across));
      const uv = this.projection?.(p), s = u + (uv ? clamp(uv[0], 0, 1) * w : i * w / end);
      const t = v + (uv ? clamp(uv[1], 0, 1) : cut ? cut[j][i] : j / last) * h;
      const a = this.put(m, p, n, 1, s, t);
      this.put(m, add(p, n, -depth), [-n[0], -n[1], -n[2]], .72, plain ? u : s, plain ? v : t);
      if (plain) this.put(m, p, n, .72, u, v); // Carry the ground colour round the edge.
      if (i && j) {
        m.quad(a - stride - step, a - step, a, a - stride);
        m.quad(a - stride - step + 1, a - stride + 1, a + 1, a - step + 1);
      }
    }
    const edge = plain ? 2 : 0, seam = (a: number, b: number) => m.quad(a + edge, b + edge, b + 1, a + 1);
    for (let i = start; i < start + step * end; i += step) {
      seam(i, i + step); seam(i + last * stride + step, i + last * stride);
    }
    for (let i = start; i < start + last * stride; i += stride) {
      seam(i + stride, i); seam(i + step * end, i + step * end + stride);
    }
  }
  /** A square-ended solid. Small bevels are cut on all twelve edges. */
  box(mat: string, [x, y, z]: V, [w, h, l]: V, bevel = 0) {
    const b = Math.min(.43 * Math.min(w, h, l), bevel);
    w *= .5; h *= .5; l *= .5;
    if (b > .0001 && this.lod < 2) {
      this.loft(mat, [
        [z - l, y - h + b, y + h - b, w - b, .18 * b, x],
        [z - l + b, y - h, y + h, w, b, x],
        [z + l - b, y - h, y + h, w, b, x],
        [z + l, y - h + b, y + h - b, w - b, .18 * b, x],
      ], 1); return;
    }
    const m = this.batch(mat);
    for (let sign = -1; sign <= 1; sign += 2) {
      const i = w * sign, j = h * sign, k = l * sign;
      this.face(m, [x + i, y - h, z - k], [x + i, y + h, z - k], [x + i, y + h, z + k], [x + i, y - h, z + k]);
      this.face(m, [x - i, y + j, z - l], [x - i, y + j, z + l], [x + i, y + j, z + l], [x + i, y + j, z - l]);
      this.face(m, [x - i, y - h, z + k], [x + i, y - h, z + k], [x + i, y + h, z + k], [x - i, y + h, z + k]);
    }
  }
  /** Join rounded rectangles in order from nose to tail. The tangent along the shell gives the slope of each normal. */
  loft(mat: string, stations: Section[], cuts = this.pick(3, 2, 1)) {
    const m = this.batch(mat), count = 4 * (cuts + 1), last = stations.length - 1;
    const ring = stations.map(([z, lo, hi, half, r = .02, x = 0]) => {
      const row: V[] = [];
      r = Math.max(.0001, Math.min(r, half * .995, (hi - lo) * .4975));
      for (let q = 0; q < 4; q++) for (let j = 0; j <= cuts; j++) {
        const a = tau * .25 * (q + j / cuts);
        row.push([x + (q === 0 || q === 3 ? half - r : r - half) + r * Math.cos(a), (q < 2 ? hi - r : lo + r) + r * Math.sin(a), z]);
      }
      return row;
    });
    for (let j = 0; j <= last; j++) {
      const row = ring[j], before = ring[Math.max(0, j - 1)], after = ring[Math.min(last, j + 1)];
      for (let i = 0; i < count; i++) {
        const a = tau * .25 * (Math.floor(i / (cuts + 1)) + i % (cuts + 1) / cuts);
        const n = normal(cross([-Math.sin(a), Math.cos(a), 0], sub(after[i], before[i])));
        const p = this.put(m, row[i], n), q = i + 1 === count ? p + 1 - count : p + 1;
        if (j) m.quad(p - count, q - count, q, p);
      }
    }
    for (const j of [0, last]) {
      const n: V = [0, 0, j ? 1 : -1], [z, lo, hi, , , x = 0] = stations[j];
      const c = this.put(m, [x, (lo + hi) / 2, z], n);
      for (let i = 0; i < count; i++) {
        const p = this.put(m, ring[j][i], n), q = i + 1 === count ? c + 1 : p + 1;
        if (j) m.tri(c, p, q); else m.tri(c, q, p);
      }
    }
  }
  /** Sheared bristles packed tightly against a shaped backing, following its local grain. */
  nap(colour: string, across: V, draw: (mat: string) => void) {
    const mat = 'bristle_' + colour.slice(1), group = this.batch(mat), first = group.p.length / 3;
    draw(mat);
    let bottom = Infinity, top = -Infinity;
    for (let i = first; i < group.p.length / 3; i++) {
      bottom = Math.min(bottom, group.p[3 * i + 1]); top = Math.max(top, group.p[3 * i + 1]);
    }
    for (let i = first; i < group.p.length / 3; i++) {
      group.u[2 * i] = across[0] * group.p[3 * i] + across[1] * group.p[3 * i + 1] + across[2] * group.p[3 * i + 2];
      group.u[2 * i + 1] = .138 + .152 * (group.p[3 * i + 1] - bottom) / (top - bottom || 1);
    }
  }
  /** Both ends lie parallel to the drilled face, even when the stalk leans.
   * The first 48 rows of the tile run up the fibres. The rest cover the cut. */
  bundle(colour: string, root: V, cut: V, axis: V, neck: number, rim: number, n: number, stray = 0, hole = false) {
    const m = this.batch('bristle_' + colour.slice(1)), d = sub(cut, root), z = normal(axis);
    const x = normal(cross(Math.abs(z[1]) < .9 ? [0, 1, 0] : [0, 0, 1], z)), y = cross(z, x);
    const phase = tau * Math.sin(root[0] * 413 + root[1] * 817 + root[2] * 1061);
    const direction = (a: number) => add(add(zero, x, Math.cos(a)), y, Math.sin(a));
    // Two points on the side, one on the cut, optionally one on the lip.
    // Only the side needs a second copy of the first edge to wrap the grain.
    const start = m.p.length / 3, step = hole ? 4 : 3, repeat = n <= 5 ? 1 : 2;
    for (let i = 0; i <= n; i++) {
      const u = repeat * i / n + phase, a = tau * (i % n) / n + phase, dir = direction(a);
      const r = rim * (1 + .047 * Math.sin(a * 5 + phase));
      const v = add(root, dir, neck), w = add(cut, dir, r);
      const side = normal(cross(cross(z, dir), sub(w, v)));
      const p = this.put(m, v, side, .44, u, .016);
      this.put(m, w, side, 1, u, .332);
      if (i < n) this.put(m, w, z, 1, .5 + .272 * Math.cos(a), .69 + .272 * Math.sin(a));
      if (hole && i < n) this.put(m, add(add(root, z, -.005), dir, neck * 1.28), z, .103, u, .016);
      if (i) {
        m.quad(p - step, p, p + 1, p + 1 - step);
        if (hole) m.quad(p - step + 3, i === n ? start + 3 : p + 3, p, p - step);
        if (i > 1 && i < n) {
          const k = hole ? 3 : 0;
          m.tri(start + k, p + k, p + k - step);
          m.tri(start + 2, p + 2 - step, p + 2);
        }
      }
    }
    // One bend in each loose strand. On a worn tuft a few stand proud of the cut too.
    for (let i = 0; i < stray; i++) {
      const a = phase + i * 2.39996, v = direction(a), w = cross(z, v);
      const seed = Math.sin(717 * i + phase * 521) * 535.9, split = Math.cos(seed * 32.19);
      const width = rim * (stray > 25 ? .032 : .056) * (1 + .211 * Math.sin(seed * 8 + 1));
      const bend = Math.sin(seed * 7.4), broken = Math.cos(seed * 48.1), lean = Math.sin(seed * 3.7);
      const core = stray > 25 && i % 3 === 2, extent = core ? .501 + .431 * bend : 1.031 + .105 * bend;
      const f = add(root, v, neck * extent * .876);
      const g = add(add(cut, v, rim * extent), d, .016 * lean);
      const join = add(add(g, sub(f, g), (core ? .082 : .247) + .061 * broken), w, rim * .071 * lean);
      const length = core ? .036 + .022 * split : .053 + .064 * split + .041 * Math.sin(seed * 48);
      const tip = add(add(add(g, d, length), w, rim * .115 * lean), v, rim * (core ? .037 * bend : .056 + .176 * broken));
      const u = (1.51 + (i * 19 % 32) * 4) / 128, p = this.put(m, f, v, .54, u, .022);
      for (let j = 0; j < 3; j++) {
        const dir = direction(a + j * tau / 3);
        const l = this.put(m, add(join, dir, width), dir, .89, u, .271);
        this.put(m, add(tip, dir, width * .779), normal(add(dir, z, .36)), 1, u, .332);
        const r = j === 2 ? p + 1 : l + 2;
        m.tri(p, r, l);
        m.quad(l, r, r + 1, l + 1);
      }
      m.tri(p + 2, p + 4, p + 6);
    }
  }
  /** A capped round or tapered bar, from one end to the other. */
  tube(mat: string, a: V, b: V, r: number, end = r, sides = this.pick(9, 6, 4)) {
    const m = this.batch(mat), d = sub(b, a), length = Math.hypot(...d);
    if (length < .00001) return;
    const z = normal(d), x = normal(cross(Math.abs(z[1]) < .9 ? [0, 1, 0] : [0, 0, 1], z)), y = cross(z, x);
    const first = m.p.length / 3;
    for (let i = 0; i < sides; i++) {
      const t = tau * i / sides, c = Math.cos(t), s = Math.sin(t);
      const ray: V = [c * x[0] + s * y[0], c * x[1] + s * y[1], c * x[2] + s * y[2]];
      const n = r === end ? ray : normal(add(ray, z, (r - end) / length));
      const u = add(a, ray, r), v = add(b, ray, end);
      const p = this.put(m, u, n), q = i + 1 === sides ? first : p + 4;
      this.put(m, v, n); this.put(m, u, [-z[0], -z[1], -z[2]]); this.put(m, v, z);
      m.quad(p, q, q + 1, p + 1);
      if (i && i + 1 < sides) { m.tri(first + 2, q + 2, p + 2); m.tri(first + 3, p + 3, q + 3); }
    }
  }
  path(mat: string, points: V[], radius: number, sides = this.pick(7, 5, 4), end = radius) {
    // Transport the section around the bend. A string of separate cylinders leaves a crack on the outside of every elbow.
    const m = this.batch(mat), last = points.length - 1;
    if (!last) return;
    const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    let old = normal(sub(points[1], points[0])), x = normal(cross(Math.abs(old[1]) < .9 ? [0, 1, 0] : [0, 0, 1], old));
    const caps: V[][] = [[], []];
    for (let j = 0; j <= last; j++) {
      const p = points[j], prev = j ? normal(sub(p, points[j - 1])) : old, next = j === last ? prev : normal(sub(points[j + 1], p));
      const axis = normal(add(prev, next)), bend = normal(sub(next, prev)), factor = 1 / Math.max(.35, dot(prev, axis)) - 1;
      const spin = cross(old, axis), around = cross(spin, x);
      x = normal(add(add(x, around), cross(spin, around), 1 / Math.max(.001, 1 + dot(old, axis))));
      old = axis;
      const y = cross(axis, x), r = radius + (end - radius) * j / last;
      for (let i = 0; i < sides; i++) {
        const t = tau * i / sides, c = Math.cos(t), s = Math.sin(t);
        const n: V = [c * x[0] + s * y[0], c * x[1] + s * y[1], c * x[2] + s * y[2]];
        const v = add(p, add(n, bend, factor * dot(n, bend)), r);
        const a = this.put(m, v, n), b = i + 1 === sides ? a + 1 - sides : a + 1;
        if (j) m.quad(a - sides, b - sides, b, a);
        if (j === 0 || j === last) caps[j ? 1 : 0].push(v);
      }
    }
    for (let j = 0; j < 2; j++) {
      const n = normal(j ? sub(points[last], points[last - 1]) : sub(points[0], points[1]));
      const a = m.p.length / 3;
      for (const p of caps[j]) this.put(m, p, n);
      for (let i = 1; i + 1 < sides; i++) {
        if (j) m.tri(a, a + i, a + i + 1); else m.tri(a, a + i + 1, a + i);
      }
    }
  }
  /** A solid with a sharp fold at each corner of its section. Go round each ring anticlockwise looking back from the far end.
   * Keep the same corners at every station. Adjacent sections share the normals along each face. */
  rail(mat: string, rows: V[][], light?: number[]) {
    const m = this.batch(mat), n = rows[0].length, last = rows.length - 1;
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n;
      for (let i = 0; i <= last; i++) {
        const a = rows[i][j], b = rows[i][k], e = sub(b, a), before = rows[Math.max(i - 1, 0)], after = rows[Math.min(last, i + 1)];
        const p = this.put(m, a, normal(cross(e, sub(after[j], before[j]))), light?.[j]);
        this.put(m, b, normal(cross(e, sub(after[k], before[k]))), light?.[k]);
        if (i) m.quad(p - 2, p - 1, p + 1, p);
      }
    }
    this.close(m, rows);
  }
  /** A curved surface around the same sections as rail. Share the seam too, then cut both ends square. */
  skin(mat: string, rows: V[][], shade?: number[]) {
    const m = this.batch(mat), n = rows[0].length;
    for (let i = 0; i < rows.length; i++) {
      const ring = rows[i], before = rows[i - 1] ?? ring, after = rows[i + 1] ?? ring;
      for (let j = 0; j < n; j++) {
        const edge = sub(ring[(j + 1) % n], ring[(j + n - 1) % n]);
        const p = this.put(m, ring[j], normal(cross(edge, sub(after[j], before[j]))), shade?.[i]);
        const q = j + 1 === n ? p + 1 - n : p + 1;
        if (i) m.quad(p - n, q - n, q, p);
      }
    }
    this.close(m, rows);
  }
  private close(m: Batch, rows: V[][]) {
    const n = rows[0].length, last = rows.length - 1;
    for (const i of [0, last]) {
      const ring = rows[i], a = m.p.length / 3, e = sub(ring[1], ring[0]), f = sub(ring[2], ring[0]), face = normal(i ? cross(e, f) : cross(f, e));
      for (const p of ring) this.put(m, p, face);
      for (let j = 1; j + 1 < n; j++) {
        if (i) m.tri(a, a + j, a + j + 1); else m.tri(a, a + j + 1, a + j);
      }
    }
  }
  protected point(p: V) { return this.turn ? add(this.shift, this.turn(p)) : p; }
  protected direction(v: V) { return this.turn ? this.turn(v) : v; }
  /** The three sizes are radii. */
  oval(mat: string, [x, y, z]: V, [w, h, l]: V, sides = this.pick(14, 10, 6), bands = Math.ceil(sides * .5)) {
    const m = this.batch(mat), bottom = this.put(m, [x, y - h, z], [0, -1, 0]), top = this.put(m, [x, y + h, z], [0, 1, 0]);
    for (let j = 1; j < bands; j++) {
      const a = Math.PI * (j / bands - .5), t = Math.cos(a), v = Math.sin(a);
      for (let i = 0; i < sides; i++) {
        const u = t * Math.cos(tau * i / sides), f = t * Math.sin(tau * i / sides);
        const p = this.put(m, [x + w * u, y + h * v, z + l * f], normal([u / w, v / h, f / l]));
        const q = i + 1 === sides ? p + 1 - sides : p + 1;
        if (j === 1) m.tri(bottom, p, q); else m.quad(p - sides, p, q, q - sides);
        if (j === bands - 1) m.tri(p, top, q);
      }
    }
  }
  /** Turn a closed section about X. For a tyre, give the bead and tread radii to wrap the print twice. */
  lathe(mat: string, [x, y, z]: V, profile: Pair[], sides: number, wall?: Pair) {
    const m = this.batch(mat), count = profile.length, first = m.p.length / 3, stride = sides + (wall ? 1 : 0);
    for (let j = 0; j < count; j++) {
      const [a, r] = profile[j], prev = profile[(j + count - 1) % count], next = profile[(j + 1) % count];
      const d = normal([prev[1] - next[1], next[0] - prev[0], 0]);
      const rise = wall ? clamp((r - wall[0]) / (wall[1] - wall[0]) * .48, .01, .49) : 0;
      const v = !wall ? j / count : a < 0 ? rise : 1 - rise;
      for (let i = 0; i < stride; i++) {
        const angle = tau * (i % sides) / sides, c = Math.cos(angle), s = Math.sin(angle);
        const p = this.put(m, [x + a, y + r * c, z + r * s], [d[0], d[1] * c, d[1] * s], r < .4 ? .72 : 1, wall ? .5 - 2 * i / sides : i / sides, v);
        if (i === sides) continue;
        const q = i + 1 === stride ? p + 1 - stride : p + 1, skip = j + 1 < count ? stride : first - p + i;
        m.quad(p, q, q + skip, p + skip);
      }
    }
  }
}

export function scaleForPrize(nodes: readonly Node[]) {
  for (const node of nodes) {
    node.translation = onPrize(node.translation);
    for (const { position } of node.parts) for (let i = 0; i < position.length; i++) position[i] *= prizeScale;
  }
}
