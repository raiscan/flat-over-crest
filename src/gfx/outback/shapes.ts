import type { Part } from '../glb.ts';

/** Shapes made of numbers alone: nothing has to be downloaded for them. The same axes as every model: metres, Y up, the front looks along -Z. */
class Build {
  private p: number[] = []; private n: number[] = []; private c: number[] = []; private i: number[] = [];
  /** a corner; the colour in linear light, 0..1 */
  at(x: number, y: number, z: number, nx: number, ny: number, nz: number, [r, g, b]: readonly number[]): number { const l = Math.hypot(nx, ny, nz) || 1; this.p.push(x, y, z); this.n.push(nx / l, ny / l, nz / l); this.c.push(Math.round(r * 255), Math.round(g * 255), Math.round(b * 255), 255); return this.p.length / 3 - 1; }
  tri(a: number, b: number, c: number) { this.i.push(a, b, c); }
  /** four corners in a plane, drawn once; both sides are lit (the shader turns them to the eye) */
  sheet(q: number[][], col: readonly number[]) { const u = q[1].map((v, k) => v - q[0][k]), w = q[3].map((v, k) => v - q[0][k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], v = q.map(([x, y, z]) => this.at(x, y, z, n[0], n[1], n[2], col)); this.tri(v[0], v[1], v[2]); this.tri(v[0], v[2], v[3]); }
  /** a round rod from a to b */
  rod(a: number[], b: number[], r: number, col: readonly number[], sides = 6) {
    const d = b.map((v, k) => v - a[k]), l = Math.hypot(d[0], d[1], d[2]) || 1, u = d.map(v => v / l), up = Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], s = [u[1] * up[2] - u[2] * up[1], u[2] * up[0] - u[0] * up[2], u[0] * up[1] - u[1] * up[0]], m = Math.hypot(s[0], s[1], s[2]), x = s.map(v => v / m), y = [u[1] * x[2] - u[2] * x[1], u[2] * x[0] - u[0] * x[2], u[0] * x[1] - u[1] * x[0]], first: number[] = [];
    for (let k = 0; k <= sides; k++) { const t = k / sides * 6.2832, n = [0, 1, 2].map(j => x[j] * Math.cos(t) + y[j] * Math.sin(t)); for (const e of [a, b]) { const v = this.at(e[0] + n[0] * r, e[1] + n[1] * r, e[2] + n[2] * r, n[0], n[1], n[2], col); if (e === a) first.push(v); } }
    for (let k = 0; k < sides; k++) { const o = first[k], q = first[k + 1]; this.tri(o, o + 1, q); this.tri(q, o + 1, q + 1); }
  }
  done(): Part { return { material: '', position: new Float32Array(this.p), normal: new Float32Array(this.n), uv: new Float32Array(this.p.length / 3 * 2), color: new Uint8Array(this.c), index: new Uint32Array(this.i) }; }
}

/** A plain wooden stick with a bend in it, flat below and round above, lying in the plane y = 0; half a metre from tip to tip. A toy: nothing is painted on it. */
export function boomerangPart(): Part {
  const b = new Build(), N = 20, wood = [0.62, 0.37, 0.155], dark = [0.42, 0.21, 0.08], row: number[][] = [];
  const line = (t: number): [number, number] => [0.255 * t, 0.17 * Math.sqrt(t * t + 0.035) - 0.09];
  for (let i = 0; i <= N; i++) {
    const t = i / N * 2 - 1, [x, z] = line(t), [xa, za] = line(t - 0.01), [xb, zb] = line(t + 0.01), l = Math.hypot(xb - xa, zb - za), sx = -(zb - za) / l, sz = (xb - xa) / l, tip = Math.sqrt(Math.max(0, 1 - ((Math.abs(t) - 0.86) / 0.14) ** 2 * (Math.abs(t) > 0.86 ? 1 : 0))), w = (0.042 + 0.010 * (1 - Math.abs(t))) * tip + 0.0004, h = 0.007 * tip + 0.0004, col = Math.abs(t) > 0.9 ? dark : wood;
    row.push([b.at(x - sx * w, 0, z - sz * w, -sx, 0.25, -sz, col), b.at(x, h, z, 0, 1, 0, col), b.at(x + sx * w, 0, z + sz * w, sx, 0.25, sz, col), b.at(x - sx * w, 0, z - sz * w, 0, -1, 0, col), b.at(x + sx * w, 0, z + sz * w, 0, -1, 0, col)]);
  }
  for (let i = 0; i < N; i++) { const p = row[i], q = row[i + 1]; for (const [a, c] of [[0, 1], [1, 2], [4, 3]]) { b.tri(p[a], q[a], p[c]); b.tri(p[c], q[a], q[c]); } } return b.done();
}

/** metres above the foot of the tower (art/place_outback/props.py) at which the wheel turns */
export const HUB = 9.3;
const TIN = [0.36, 0.37, 0.37], RUST = [0.20, 0.105, 0.060], RIM = [0.23, 0.235, 0.235];
/** the wheel of a windmill that pumps water: eighteen blades of tin, two rings, turning about its z */
export function millWheelPart(): Part {
  const b = new Build(), n = 18; for (let i = 0; i < n; i++) {
    const a = i / n * 6.2832, half = 0.135, p = (r: number, t: number, z: number) => [Math.cos(a + t) * r, Math.sin(a + t) * r, z]; if (i === 11) continue; // one blade was lost in some storm
    b.sheet([p(0.52, -half * 0.75, -0.07), p(1.62, -half * 0.98, -0.12), p(1.62, half * 0.98, 0.10), p(0.52, half * 0.75, 0.05)], i % 5 === 3 ? RUST : TIN);
  }
  for (const [r, z] of [[0.62, 0.02], [1.38, 0.03]]) for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832, c = (i + 1) / 24 * 6.2832; b.rod([Math.cos(a) * r, Math.sin(a) * r, z], [Math.cos(c) * r, Math.sin(c) * r, z], 0.014, RIM, 4); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832 + 0.1; b.rod([Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0.04], [Math.cos(a) * 1.4, Math.sin(a) * 1.4, 0.03], 0.016, RIM, 4); } b.rod([0, 0, -0.12], [0, 0, 0.5], 0.075, RUST, 8); return b.done();
}
/** An old lorry that the sand has half swallowed: a cab, a bonnet, bare hoops over a bed that goes down into the ground, one front wheel in the air. It leans, and looks along -Z; y = 0 is the sand round it */
export function lorryPart(): Part {
  const b = new Build(), lean = 0.14, nose = -0.13, c = Math.cos(lean), s = Math.sin(lean), at = (x: number, y: number, z: number) => { const Y = y + z * nose; return [x * c - Y * s, x * s + Y * c, z]; };
  const PAINT = [0.19, 0.225, 0.20], DARK = [0.05, 0.05, 0.048], box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, col: readonly number[]) => { const p = (x: number, y: number, z: number) => at(x, y, z);
    b.sheet([p(x0, y1, z0), p(x0, y1, z1), p(x1, y1, z1), p(x1, y1, z0)], col); b.sheet([p(x0, y0, z0), p(x0, y1, z0), p(x1, y1, z0), p(x1, y0, z0)], col); b.sheet([p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1), p(x0, y0, z1)], col); b.sheet([p(x0, y0, z1), p(x0, y1, z1), p(x0, y1, z0), p(x0, y0, z0)], col); b.sheet([p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1), p(x1, y0, z1)], col); };
  box(-0.72, 0.72, -1.2, 1.02, -3.3, -1.9, RUST); box(-1.0, 1.0, -1.2, 1.22, -1.9, -0.4, PAINT); box(-0.94, 0.94, 1.22, 1.86, -1.72, -0.5, PAINT); box(-0.82, 0.82, 1.30, 1.76, -1.735, -1.72, DARK); for (const x of [-0.955, 0.94]) box(x, x + 0.015, 1.30, 1.74, -1.55, -0.72, DARK); // windows
  box(-1.08, 1.08, 0.38, 0.52, -0.3, 3.4, RUST); for (const x of [-1.08, 1.02]) box(x, x + 0.06, 0.52, 0.92, -0.3, 3.4, PAINT); box(-1.08, 1.08, 0.52, 0.92, -0.32, -0.26, PAINT);
  for (const z of [0.2, 1.2, 2.2, 3.2]) { let was = at(-1.05, 0.9, z); for (let i = 1; i <= 8; i++) { const a = Math.PI * i / 8, p = at(-1.05 * Math.cos(a), 1.5 + 0.55 * Math.sin(a) - (i === 8 ? 0.6 : 0), z); b.rod(was, p, 0.028, RIM, 5); was = p; } }
  b.rod(at(1.02, 0.18, -2.5), at(1.30, 0.18, -2.5), 0.46, DARK, 14); b.rod(at(1.29, 0.18, -2.5), at(1.32, 0.18, -2.5), 0.24, RUST, 10); b.sheet([[0, 1, 2, 3].map(i => at(1.305, 0.18 + 0.46 * Math.sin(i * 1.5708), -2.5 + 0.46 * Math.cos(i * 1.5708)))].flat(), DARK);
  return b.done();
}
/** what turns with the wind: the gearbox and the tail that keeps the wheel in it */
export function millHeadPart(): Part {
  const b = new Build(); b.rod([0, -0.35, 0], [0, 0.18, 0], 0.13, RUST, 8); b.rod([0, 0, -0.5], [0, 0, 0.45], 0.10, RIM, 8); b.rod([0, 0.02, 0.3], [0, 0.10, 2.3], 0.022, RIM, 5); b.sheet([[0, -0.32, 1.55], [0, 0.42, 1.55], [0, 0.62, 2.55], [0, -0.40, 2.55]], TIN); return b.done();
}
