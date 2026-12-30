import type { Part } from '../glb.ts';
import { Grip, SEATS, type Seat, type V3 } from './grip.ts';

/**
 * What people at the road have in their right hand, built round the grips of grip.ts: every part sits where the fingers close.
 * All of it belongs to joint 13. The first number of the uv says which of the colours in PAINTS it has; only the flag has a picture.
 */
export enum Tile { Flag = 20, Gear = 72, Board, Across = 75, Phone, Pole, Camera, Cup = 80 }
/** linear */
export const PAINTS: V3[] = [
  [.62, .50, .36], /* pole */ [.62, .09, .07], /* can */ [.80, .80, .78], /* its cap */ [.86, .30, .10], /* its horn */
  [.60, .48, .34], /* handle */ [.70, .13, .08], /* board */ [.82, .80, .74], /* the middle of it */ [.035, .035, .04], /* telephone */
  [.20, .33, .46], /* its picture */ [.80, .77, .70], /* cup */ [.42, .27, .17], /* its sleeve */ [.10, .08, .075], /* its lid */
  [.045, .045, .05], /* camera */ [.66, .65, .61], /* the long lens */ [.05, .07, .11], /* glass */ [.18, .18, .19], /* buttons */
];
const enum Paint { Pole, Can, Cap, Horn, Handle, Board, Middle, Phone, Screen, Cup, Sleeve, Lid, Camera, Lens, Glass, Button }

const { sin, cos, PI, hypot } = Math;
const mix = (o: V3, ...by: [V3, number][]): V3 => { let [x, y, z] = o; for (const [v, k] of by) { x += v[0] * k; y += v[1] * k; z += v[2] * k; } return [x, y, z]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Flag and board leave their pole that way, in its own axes. Then the same in those of the hand and the way out of the cloth, for the wind (material.ts). */
const HANG: V3 = [0, -.5, -.866];
export const ALONG = (({ a, b }) => mix([0, 0, 0], [b, HANG[1]], [cross(a, b), HANG[2]]))(SEATS[Grip.Pole]!), CLOTH = cross(SEATS[Grip.Pole]!.a, ALONG);
/** How long the cloth is. */
export const LONG = .56;

class Bench {
  private p: number[] = []; private n: number[] = []; private uv: number[] = []; private c: number[] = []; private ix: number[] = [];
  private o: V3; private a: V3; private b: V3; private d: V3;
  constructor(private tile: Tile, seat: Seat) { this.o = seat.o; this.a = seat.a; this.b = seat.b; this.d = cross(seat.a, seat.b); }
  /** other axes at another place, given in the ones it has now */
  at(o: V3, a: V3, b: V3) {
    const way = (v: V3) => mix([0, 0, 0], [this.a, v[0]], [this.b, v[1]], [this.d, v[2]]), next = Object.assign(Object.create(Bench.prototype) as Bench, this);
    const p = way(o); next.o = [this.o[0] + p[0], this.o[1] + p[1], this.o[2] + p[2]]; next.a = way(a); next.b = way(b); next.d = cross(next.a, next.b); return next;
  }
  corner(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v = 0, shade = 1) {
    const l = hypot(nx, ny, nz) || 1; this.p.push(...mix(this.o, [this.a, x], [this.b, y], [this.d, z])); this.n.push(...mix([0, 0, 0], [this.a, nx / l], [this.b, ny / l], [this.d, nz / l]));
    this.uv.push(u, v); this.c.push(Math.round(255 * shade), 13 * 16 + 13, 0, this.tile); return this.p.length / 3 - 1;
  }
  /** the way round that looks outwards */
  face(...i: [number, number, number]) {
    const at = (k: number) => this.p.slice(k * 3, k * 3 + 3) as unknown as V3, [a, b, c] = i.map(at), n = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]), m = this.n.slice(i[0] * 3, i[0] * 3 + 3);
    if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] > 0) this.ix.push(...i); else this.ix.push(i[0], i[2], i[1]);
  }
  /** round about the first axis: height and radius of every ring, and the paint up to the next */
  turned(sides: number, rings: [number, number, Paint][], ends = 3) {
    for (let r = 0; r + 1 < rings.length; r++) {
      const [h, a, paint] = rings[r], [k, b] = rings[r + 1], u = (paint + .5) / 16, first = this.p.length / 3, slope = (a - b) / (hypot(k - h, a - b) || 1), flat = (k - h) / (hypot(k - h, a - b) || 1);
      for (let i = 0; i <= sides; i++) for (const [x, q] of [[h, a], [k, b]]) { const t = i / sides * 2 * PI; this.corner(x, q * cos(t), q * sin(t), slope, flat * cos(t), flat * sin(t), u); }
      for (let i = 0; i < sides; i++) { const j = first + i * 2; if (a) this.face(j, j + 1, j + 2); if (b) this.face(j + 1, j + 3, j + 2); }
    }
    for (const end of [0, 1]) if (ends >> end & 1) {
      const [h, q] = rings[end ? rings.length - 1 : 0], paint = rings[end ? rings.length - 2 : 0][2], first = this.p.length / 3; if (!q) continue;
      for (let i = 0; i < sides; i++) { const t = i / sides * 2 * PI; this.corner(h, q * cos(t), q * sin(t), end ? 1 : -1, 0, 0, (paint + .5) / 16); }
      for (let i = 2; i < sides; i++) this.face(first, first + i - 1, first + i);
    }
    return this;
  }
  /** a box with its corners cut off: half its size along the three axes; the cut goes round the thinnest one */
  box(o: V3, x: number, y: number, z: number, paint: Paint, cut = 0) {
    const u = (paint + .5) / 16, size = [x, y, z], thin = size.indexOf(Math.min(x, y, z)), [i, j] = [0, 1, 2].filter(k => k !== thin), rim: [number, number][] = [];
    for (const [s, t] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) { const a: [number, number] = [s * size[i], t * (size[j] - cut)], b: [number, number] = [s * (size[i] - cut), t * size[j]]; if (!cut) rim.push(a); else rim.push(...(s * t > 0 ? [a, b] : [b, a])); }
    const put = ([a, b]: [number, number], c: number, n: V3) => { const q = [0, 0, 0]; q[i] = a; q[j] = b; q[thin] = c; return this.corner(o[0] + q[0], o[1] + q[1], o[2] + q[2], n[0], n[1], n[2], u); };
    for (const s of [1, -1]) { const n = [0, 0, 0]; n[thin] = s; const all = rim.map(q => put(q, s * size[thin], n as unknown as V3)); for (let k = 2; k < all.length; k++) this.face(all[0], all[k - 1], all[k]); }
    rim.forEach((a, k) => { const b = rim[(k + 1) % rim.length], n = [0, 0, 0]; n[i] = Math.abs(b[1] - a[1]) * Math.sign(a[0] + b[0]); n[j] = Math.abs(b[0] - a[0]) * Math.sign(a[1] + b[1]); const m = n as unknown as V3, q = [put(a, size[thin], m), put(a, -size[thin], m), put(b, size[thin], m), put(b, -size[thin], m)]; this.face(q[0], q[1], q[2]); this.face(q[2], q[1], q[3]); });
    return this;
  }
  /** the cloth on the pole: from the top down and outwards, both sides of it */
  cloth(top: number, long: number, high: number, n: number, m: number) {
    for (const s of [1, -1]) {
      const first = this.p.length / 3;
      for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const u = i / n, v = j / m, bulge = .025 * sin(u * 7) * u, steep = .025 * (sin(u * 7) + 7 * u * cos(u * 7)) / long; this.corner(top - v * high - .05 * u, u * long, bulge + s * .001, 0, -steep * s, s, 1 - u, v); }
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = first + i * (m + 1) + j; this.face(a, a + 1, a + m + 1); this.face(a + 1, a + m + 2, a + m + 1); }
    }
    return this;
  }
  done(size: number): Part {
    return { material: 'things', position: Float32Array.from(this.p, v => v * size), normal: Float32Array.from(this.n), uv: Float32Array.from(this.uv), color: Uint8Array.from(this.c), index: Uint32Array.from(this.ix) };
  }
}

/** Everything one spectator may have in the hand; the shader folds away what is not wanted. lod 0 close, 1 at medium range, 2 far away. */
export function things(what: 'cheer' | 'flag' | 'horn' | 'board' | 'camera', lod: number, size: number): Part[] {
  const near = lod === 0, seat = (g: Grip) => SEATS[g]!, out: Bench[] = [], n = near ? 12 : lod === 1 ? 6 : 4;
  if (what === 'cheer') {
    for (const [tile, grip] of [[Tile.Phone, Grip.Phone], [Tile.Across, Grip.Side]] as const) {
      // Its own axes: along the short edge, along the long one, out of the picture.
      const b = new Bench(tile, seat(grip)), q = grip === Grip.Phone ? b : b.at([0, 0, 0], [1, 0, 0], [0, 0, 1]), up = grip === Grip.Phone ? .026 : 0;
      q.box([0, up, 0], .0365, .0755, .0045, Paint.Phone, near ? .008 : 0);
      if (lod < 2) q.box([0, up, .0046], .0335, .0715, .0003, Paint.Screen, near ? .006 : 0);
      if (near) q.box([.020, .056 + up, -.0052], .010, .013, .0012, Paint.Button, .003);
      out.push(b);
    }
    out.push(new Bench(Tile.Cup, seat(Grip.Cup)).turned(n, near ? [[-.055, .0290, Paint.Cup], [-.034, .0308, Paint.Sleeve], [.016, .0349, Paint.Cup], [.043, .0372, Paint.Lid], [.044, .0395, Paint.Lid], [.050, .0390, Paint.Lid], [.053, .0355, Paint.Lid]] : [[-.055, .029, Paint.Sleeve], [.012, .0345, Paint.Cup], [.043, .038, Paint.Lid], [.053, .036, Paint.Lid]]));
  }
  if (what === 'flag') {
    out.push(new Bench(Tile.Pole, seat(Grip.Pole)).turned(near ? 7 : 4, [[-.16, .0095, Paint.Pole], [.92, .008, Paint.Pole]], near ? 3 : 0));
    out.push(new Bench(Tile.Flag, seat(Grip.Pole)).at([0, 0, 0], [1, 0, 0], HANG).cloth(.905, LONG, .38, near ? 8 : 3, near ? 3 : 1));
  }
  if (what === 'horn') {
    const b = new Bench(Tile.Gear, seat(Grip.Can)); out.push(b);
    b.turned(n, near ? [[-.090, .024, Paint.Can], [-.086, .027, Paint.Can], [.030, .027, Paint.Can], [.036, .021, Paint.Cap], [.048, .016, Paint.Cap]] : [[-.090, .027, Paint.Can], [.036, .021, Paint.Cap], [.048, .016, Paint.Cap]]);
    b.at([.052, .012, 0], [.10, .995, 0], [.995, -.10, 0]).turned(n, near ? [[-.004, .008, Paint.Horn], [.045, .011, Paint.Horn], [.095, .021, Paint.Horn], [.128, .040, Paint.Horn], [.130, .036, Paint.Lid], [.10, .012, Paint.Phone], [.10, 0, Paint.Phone]] : [[0, .009, Paint.Horn], [.128, .040, Paint.Horn]], near ? 1 : 3);
  }
  if (what === 'board') {
    const b = new Bench(Tile.Board, seat(Grip.Pole)); b.turned(near ? 7 : 4, [[-.075, .0095, Paint.Handle], [.13, .0095, Paint.Handle]], near ? 3 : 0);
    const q = b.at([.25, 0, 0], [1, 0, 0], HANG); q.box([0, 0, 0], .125, .110, .006, Paint.Board, near ? .035 : 0); if (lod < 2) q.box([0, 0, 0], .096, .082, .0085, Paint.Middle, near ? .026 : 0); out.push(b);
  }
  if (what === 'camera') {
    const b = new Bench(Tile.Camera, seat(Grip.Shutter)); out.push(b); b.box([0, 0, 0], .043, .0155, .066, Paint.Camera, near ? .008 : 0);
    if (lod < 2) { b.at([0, .019, -.047], [1, 0, 0], [0, 1, 0]).turned(near ? 9 : 5, [[-.042, .0185, Paint.Camera], [.037, .0180, Paint.Camera]]); b.box([.054, -.004, .012], .012, .026, .024, Paint.Camera, near ? .006 : 0); }
    if (near) { b.at([.037, .025, -.047], [1, 0, 0], [0, 1, 0]).turned(7, [[0, .0065, Paint.Button], [.0045, .0060, Paint.Button]], 2); b.box([-.004, -.0185, .010], .026, .0008, .036, Paint.Glass); }
    b.at([-.002, .016, .015], [0, 1, 0], [1, 0, 0]).turned(near ? 14 : 6, near ? [[0, .030, Paint.Camera], [.046, .031, Paint.Camera], [.057, .0438, Paint.Camera], [.105, .0438, Paint.Lens], [.125, .046, Paint.Lens], [.215, .058, Paint.Camera], [.222, .062, Paint.Camera], [.305, .066, Paint.Camera], [.306, .060, Paint.Camera], [.250, .055, Paint.Camera]] : [[0, .041, Paint.Camera], [.105, .044, Paint.Lens], [.215, .058, Paint.Camera], [.305, .066, Paint.Camera]], near ? 1 : 3);
    if (near) b.at([-.002, .266, .015], [0, 1, 0], [1, 0, 0]).turned(14, [[0, .055, Paint.Glass], [.006, 0, Paint.Glass]], 0);  // where the tube's inside ends
  }
  return out.map(b => b.done(size));
}
