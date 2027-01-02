/** One cutting pattern, in metres, standing with the arms down. The joints keep the names and pivots of Figure. */
import type { Vec3 as V } from '../../contracts.ts';
import { LOWER, SHIN, THIGH, UPPER } from '../shed/crew.ts';

export const bones = ['chest', 'arm_L', 'sleeve_L', 'thigh_L', 'shin_L', 'boot_L', 'arm_R', 'sleeve_R', 'thigh_R', 'shin_R', 'boot_R', 'scarf', 'glove_L', 'glove_R'];
export const bind: V[] = [[0, 0, 0]];
for (const s of [-1, 1]) bind.push([s * .19, .45, 0], [s * .19, .45 - UPPER, 0], [s * .092, 0, 0], [s * .092, -THIGH, 0], [s * .092, -THIGH - SHIN, 0]);
bind.push([0, 0, 0]);
// The last ring of the driving sleeve lies .586 m down from the shoulder.
export const CUFF = .586 - UPPER;
export const grip = .45 - UPPER - LOWER, sole = -THIGH - SHIN;
bind.push([-.19, grip, 0], [.19, grip, 0]);
export const tau = 2 * Math.PI;
export const stride = 32;

export enum Suit { Wax, Rally, Leather, Jersey, Gown, Chef, Tweed, Hide, Animal, Overall, Knit, Plain, Bright, Day }
export enum Panel {
  Back, Sleeve, Trouser, Seat, Neck, Facing, Edge, Belt, Buckle, Pocket, Tape, Glove, Palm, Boot, Sole, Heel, Sock, Bib, Eye, Beak, Yoke, Collar, ShirtEdge, Button, Scarf, Knot, Tail, Stripe, Thread, Team, Piping, Pad, Armour, Hump, Lapel, Tie, Skin, Holder, Webbing, Clasp, Driving, Finger, Thumb, Wristband, Count,
}
// Adjacent pieces share a draw. Wheel through Shoes is the driver, Harness (or Rally) through
// Hands the reader. Riders start at Arms and can carry on through Wax and Riding.
export enum Piece { Wheel, Rally, Harness, Coat, Upper, Arms, Legs, ShinL, ShinR, Shoes, Hands, Wax, Riding, Scarf, Tails, Gown, Rabbit, Duck, Pads, Hump, Armour, Tweed, Chef, LongTails, Runner, Calf, Belly, Hatch, Holder, Count }
export interface Pattern {
  vertices: Uint8Array; index: Uint16Array;
  /** first index of each piece. A drawing may take just the hands and forearms, e.g. from the saddle. */
  starts: number[];
}
export interface Stitch {
  p: V; u: number; v: number; a: number; b: number; weight: number;
  shade: number; wear: number; wrinkle: number; wind: number;
  /** which way the cloth faces, if the shape knows better than its neighbours */ n?: V;
}
export const stitch = (p: V, u: number, v: number, a = 0, b = a, weight = 0, shade = 1, wear = 0, wrinkle = 0, wind = 0): Stitch =>
  ({ p, u, v, a, b, weight, shade, wear, wrinkle, wind });
export const samples = (n: number, from = 0, to = 1) => Array.from({ length: n + 1 }, (_, i) => from + (to - from) * i / n);
export const unit = (x: number) => Math.min(1, Math.max(0, x));
export const hill = (x: number) => Math.exp(-x * x);
const value = (x: number) => Math.round(unit(x) * 255);

export class Cut {
  private bytes = new Uint8Array(16384 * stride);
  private count = 0;
  private pieces = Array.from({ length: Piece.Count }, () => [] as number[]);
  constructor(readonly level: number) {}
  pick(near: number, middle: number, far: number) { return this.level === 0 ? near : this.level === 1 ? middle : far; }
  /** Join the rows across a panel. At the join of a rolled piece keep two sets of coordinates but one normal. */
  sew(piece: Piece | ((end: number) => Piece), panel: Panel, across: number[], along: number[], point: (u: number, v: number) => Stitch, reverse = false, round = true) {
    const w = across.length, h = along.length, base = this.count;
    const cloth = along.flatMap(v => across.map(u => point(u, v)));
    if (panel === Panel.Sleeve && cloth[0].a === 0) {
      // Measure the grain up to the armhole over the actual curve of the shoulder.
      // A linear ordinate crowds the quilting above the deltoid.
      const edge = along.findIndex((_v, i) => cloth[w*i].a !== 0);
      for (let j = w*edge-1; j >= 0; j--) {
        const p = cloth[j], next = cloth[j+w], q = next.p;
        p.v = next.v - Math.hypot(q[0]-p.p[0], q[1]-p.p[1], q[2]-p.p[2]);
      }
    }
    if (this.count + cloth.length > this.bytes.length / stride) {
      const larger = new Uint8Array(this.bytes.length * 2); larger.set(this.bytes); this.bytes = larger;
    }
    const bytes = this.bytes, f = new Float32Array(bytes.buffer), signed = new Int8Array(bytes.buffer);
    for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) {
      const k = i * w + j, { p, u, v, a, b, weight, shade, wear, wrinkle, wind } = cloth[k];
      const l = cloth[j ? k - 1 : round ? k + w - 2 : k].p, r = cloth[j < w - 1 ? k + 1 : round ? k - w + 2 : k].p;
      const d = cloth[i ? k - w : k].p, t = cloth[i < h - 1 ? k + w : k].p;
      const x = r[0] - l[0], y = r[1] - l[1], z = r[2] - l[2], X = t[0] - d[0], Y = t[1] - d[1], Z = t[2] - d[2];
      const own = cloth[k].n, [nx, ny, nz] = own ?? [y * Z - z * Y, z * X - x * Z, x * Y - y * X];
      const scale = (reverse && !own ? -127 : 127) / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
      const o = (base + k) * stride, q = o >> 2;
      f[q] = p[0]; f[q + 1] = p[1]; f[q + 2] = p[2];
      signed[o + 12] = Math.round(nx * scale); signed[o + 13] = Math.round(ny * scale); signed[o + 14] = Math.round(nz * scale);
      f[q + 4] = u; f[q + 5] = v;
      bytes[o + 24] = value(shade); bytes[o + 25] = value(wear); bytes[o + 26] = value(wrinkle); bytes[o + 27] = value(wind);
      bytes[o + 28] = a; bytes[o + 29] = b; bytes[o + 30] = value(weight); bytes[o + 31] = panel;
      if (!i || !j) continue;
      const list = this.pieces[typeof piece === 'number' ? piece : piece(along[i])];
      const c = base + k, left = c - 1, below = c - w, first = below - 1;
      if (reverse) list.push(first, left, below, left, c, below);
      else list.push(first, below, left, left, below, c);
    }
    this.count += cloth.length;
  }
  /** Buttons, press studs and the round parts of slippers. */
  oval(piece: Piece, panel: Panel, bone: number, at: V, r: V, n: number, slant = 0) {
    this.sew(piece, panel, samples(n, 0, tau), samples(Math.max(3, n >> 1), -1.54, 1.54), (u, v) => {
      const h = Math.sin(v), w = Math.cos(v);
      return stitch([at[0] + w * r[0] * Math.sin(u) + slant * h, at[1] + h * r[1], at[2] - w * r[2] * Math.cos(u)], u * r[0], v * r[1], bone);
    }, true);
  }
  /** Some seams need two sets of coordinates. Give the two sides of the armhole and elbow one direction. */
  private press() {
    const f = new Float32Array(this.bytes.buffer), v = new Int8Array(this.bytes.buffer), seam = new Map<number, number>();
    for (let i = 0; i < this.count; i++) {
      const o = i * stride, j = o / 4, panel = this.bytes[o + 31];
      if (panel !== Panel.Back && panel !== Panel.Sleeve) continue;
      const key = (Math.round(f[j] * 1e5) * 131072 + Math.round(f[j + 1] * 1e5)) * 131072 + Math.round(f[j + 2] * 1e5);
      const m = seam.get(key), k = o + 12;
      if (m === undefined) { seam.set(key, k); continue; }
      const x = v[m] + v[k], y = v[m+1] + v[k+1], z = v[m+2] + v[k+2], s = 127 / (Math.hypot(x, y, z) || 1);
      v[m] = v[k] = Math.round(x * s); v[m+1] = v[k+1] = Math.round(y * s); v[m+2] = v[k+2] = Math.round(z * s);
    }
  }
  finish(): Pattern {
    this.press();
    if (this.count >= 65536) throw new Error('Too many stitches');
    const starts = [0]; for (const part of this.pieces) starts.push(starts.at(-1)! + part.length);
    return { vertices: this.bytes.slice(0, this.count * stride), index: Uint16Array.from(this.pieces.flat()), starts };
  }
}
