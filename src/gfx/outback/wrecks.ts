import type { Part } from '../glb.ts';
import { Build } from './shapes.ts';

/** What lies about in the desert of Dust Run, and who drives through it: made of numbers alone, nothing has to be downloaded. The front looks along -Z, y = 0 is the ground */
const DARK = [0.045, 0.045, 0.045], RUST = [0.20, 0.105, 0.060], RIM = [0.23, 0.235, 0.235], TIN = [0.36, 0.37, 0.37], GLASS = [0.035, 0.05, 0.06];
type At = (x: number, y: number, z: number) => number[];
/** a box, turned and moved by `at` */
function box(b: Build, at: At, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, col: readonly number[], /** metres by which the top stands back at the front */ rake = 0): void {
  const t = z0 + rake; b.sheet([at(x0, y1, t), at(x0, y1, z1), at(x1, y1, z1), at(x1, y1, t)], col); b.sheet([at(x0, y0, z0), at(x0, y1, t), at(x1, y1, t), at(x1, y0, z0)], col); b.sheet([at(x1, y0, z1), at(x1, y1, z1), at(x0, y1, z1), at(x0, y0, z1)], col);
  b.sheet([at(x0, y0, z1), at(x0, y1, z1), at(x0, y1, t), at(x0, y0, z0)], col); b.sheet([at(x1, y0, z0), at(x1, y1, t), at(x1, y1, z1), at(x1, y0, z1)], col); b.sheet([at(x0, y0, z0), at(x1, y0, z0), at(x1, y0, z1), at(x0, y0, z1)], col);
}
const plain: At = (x, y, z) => [x, y, z];

/** An old lorry that the sand has half swallowed: a cab, a bonnet, bare hoops over a bed that goes down into the ground, one front wheel in the air */
export function lorryPart(): Part {
  const b = new Build(), lean = 0.14, nose = -0.13, c = Math.cos(lean), s = Math.sin(lean), at: At = (x, y, z) => { const Y = y + z * nose; return [x * c - Y * s, x * s + Y * c, z]; }, PAINT = [0.19, 0.225, 0.20];
  box(b, at, -0.72, 0.72, -1.2, 1.02, -3.3, -1.9, RUST); box(b, at, -1.0, 1.0, -1.2, 1.22, -1.9, -0.4, PAINT); box(b, at, -0.94, 0.94, 1.22, 1.86, -1.72, -0.5, PAINT); box(b, at, -0.82, 0.82, 1.30, 1.76, -1.735, -1.72, DARK); for (const x of [-0.955, 0.94]) box(b, at, x, x + 0.015, 1.30, 1.74, -1.55, -0.72, DARK); // windows
  box(b, at, -1.08, 1.08, 0.38, 0.52, -0.3, 3.4, RUST); for (const x of [-1.08, 1.02]) box(b, at, x, x + 0.06, 0.52, 0.92, -0.3, 3.4, PAINT); box(b, at, -1.08, 1.08, 0.52, 0.92, -0.32, -0.26, PAINT);
  for (const z of [0.2, 1.2, 2.2, 3.2]) { let was = at(-1.05, 0.9, z); for (let i = 1; i <= 8; i++) { const a = Math.PI * i / 8, p = at(-1.05 * Math.cos(a), 1.5 + 0.55 * Math.sin(a) - (i === 8 ? 0.6 : 0), z); b.rod(was, p, 0.028, RIM, 5); was = p; } }
  b.rod(at(1.02, 0.18, -2.5), at(1.30, 0.18, -2.5), 0.46, DARK, 14); b.rod(at(1.29, 0.18, -2.5), at(1.32, 0.18, -2.5), 0.24, RUST, 10); b.sheet([0, 1, 2, 3].map(i => at(1.305, 0.18 + 0.46 * Math.sin(i * 1.5708), -2.5 + 0.46 * Math.cos(i * 1.5708))), DARK);
  return b.done();
}

/** A small ship, fifteen metres long, far from any water. It lies a little on its side; its keel is under the salt */
export function shipPart(): Part {
  const b = new Build(), lean = -0.24, c = Math.cos(lean), s = Math.sin(lean), at: At = (x, y, z) => [x * c - (y - 0.5) * s, x * s + (y - 0.5) * c, z], HULL = [0.075, 0.13, 0.17], LOW = [0.23, 0.075, 0.045], WHITE = [0.62, 0.61, 0.57], WOOD = [0.30, 0.19, 0.10];
  // half as wide at the deck, half as wide at the water, height of the deck
  const ribs = [[-7.6, 0.06, 0.02, 3.5], [-6.4, 0.95, 0.35, 3.1], [-4.6, 1.75, 1.0, 2.7], [-2.0, 2.15, 1.55, 2.4], [1.5, 2.2, 1.65, 2.3], [4.6, 2.0, 1.4, 2.4], [6.9, 1.5, 0.8, 2.7]] as const;
  for (let i = 0; i + 1 < ribs.length; i++) for (const e of [-1, 1]) { const [z0, d0, w0, h0] = ribs[i]!, [z1, d1, w1, h1] = ribs[i + 1]!; b.sheet([at(e * d0, h0, z0), at(e * d1, h1, z1), at(e * w1, 0.9, z1), at(e * w0, 0.9, z0)], HULL); b.sheet([at(e * w0, 0.9, z0), at(e * w1, 0.9, z1), at(0, -0.5, z1), at(0, -0.5, z0)], LOW); if (e > 0) b.sheet([at(-d0, h0 - 0.35, z0), at(d0, h0 - 0.35, z0), at(d1, h1 - 0.35, z1), at(-d1, h1 - 0.35, z1)], WOOD); }
  b.sheet([at(-1.5, 2.7, 6.9), at(1.5, 2.7, 6.9), at(0.8, 0.9, 6.9), at(-0.8, 0.9, 6.9)], HULL);
  box(b, at, -1.15, 1.15, 2.0, 4.1, 1.2, 4.2, WHITE); box(b, at, -1.3, 1.3, 4.1, 4.25, 0.9, 4.5, HULL); for (const x of [-0.75, 0, 0.75]) box(b, at, x - 0.28, x + 0.28, 3.1, 3.75, 1.185, 1.2, GLASS); for (const e of [-1.165, 1.15]) for (const z of [1.7, 2.9]) box(b, at, e, e + 0.015, 3.1, 3.75, z, z + 0.8, GLASS);
  b.rod(at(0, 2.0, -2.2), at(0, 8.6, -2.0), 0.085, WOOD, 7); b.rod(at(0, 3.2, -2.2), at(0, 6.2, 1.4), 0.055, WOOD, 6); b.rod(at(0, 8.4, -2.0), at(0, 3.4, -7.4), 0.016, DARK, 4); b.rod(at(0, 8.4, -2.0), at(0, 4.2, 4.4), 0.016, DARK, 4); b.rod(at(0, 4.2, 3.2), at(0, 5.6, 3.4), 0.24, RUST, 9);
  return b.done();
}

/** The body of the huge van, 7.5 metres long, 3.2 wide, 4.7 high (src/game/passer.ts, VAN), without its wheels. Exchange it for the real one when that is there */
export function vanPart(): Part {
  const b = new Build(), CREAM = [0.62, 0.56, 0.42], TEAL = [0.04, 0.20, 0.21], SUN = [0.60, 0.24, 0.05];
  box(b, plain, -1.25, 1.25, 0.85, 1.25, -3.6, 3.6, DARK); // the frame
  box(b, plain, -1.55, 1.55, 1.2, 2.55, -3.72, -1.85, CREAM); box(b, plain, -1.5, 1.5, 2.55, 3.85, -3.62, -1.85, CREAM, 0.42); b.sheet([[-1.36, 2.66, -3.61], [-1.36, 3.62, -3.285], [1.36, 3.62, -3.285], [1.36, 2.66, -3.61]].map(p => [p[0]!, p[1]!, p[2]! - 0.03]), GLASS); // the cab leans back
  for (const e of [-1, 1]) { b.sheet([[e * 1.515, 2.7, -3.3], [e * 1.515, 3.55, -3.05], [e * 1.515, 3.55, -2.1], [e * 1.515, 2.7, -2.1]], GLASS); box(b, plain, e * 1.05 - 0.24, e * 1.05 + 0.24, 1.75, 2.2, -3.76, -3.72, [0.85, 0.80, 0.62]); b.rod([e * 1.7, 2.7, -3.3], [e * 1.7, 3.45, -3.3], 0.11, DARK, 6); b.rod([e * 1.5, 3.1, -3.25], [e * 1.7, 3.1, -3.3], 0.03, DARK, 4); }
  box(b, plain, -1.6, 1.6, 1.3, 4.45, -1.75, 3.72, CREAM); for (const e of [-1.612, 1.6]) { box(b, plain, e, e + 0.012, 1.55, 2.25, -1.7, 3.68, TEAL); box(b, plain, e, e + 0.012, 2.25, 2.55, -1.7, 3.68, SUN); } box(b, plain, -1.56, 1.56, 1.25, 1.62, -3.8, -3.72, DARK);
  for (const z of [-1.2, 0.4, 2.0, 3.4]) b.rod([-1.5, 4.55, z], [1.5, 4.55, z], 0.045, DARK, 5); for (const x of [-1.45, 1.45]) b.rod([x, 4.55, -1.5], [x, 4.55, 3.6], 0.045, DARK, 5); b.rod([0.3, 4.62, 0.6], [0.3, 4.92, 0.6], 0.72, DARK, 14); b.rod([-0.7, 4.6, 2.4], [0.7, 4.6, 2.4], 0.2, SUN, 8); // a roof rack with a spare wheel
  b.rod([1.72, 1.6, -1.8], [1.72, 5.1, -1.8], 0.09, TIN, 8); b.rod([-1.35, 3.95, -2.6], [-1.35, 3.95, -3.1], 0.10, TIN, 8); b.rod([1.35, 3.95, -2.6], [1.35, 3.95, -3.1], 0.10, TIN, 8); // exhaust, and the two horns
  for (const [x, y] of [[-0.95, 2.1], [0.95, 2.1]] as const) box(b, plain, x - 0.16, x + 0.16, y - 0.12, y + 0.12, 3.72, 3.75, [0.45, 0.03, 0.02]); return b.done();
}
/** one of its wheels, turning about its x; they stand in three rows */
export const VAN_WHEELS: readonly (readonly [x: number, z: number])[] = [-1, 1].flatMap(e => [-2.55, 1.35, 2.95].map(z => [e * 1.28, z] as const));
export function vanWheelPart(): Part {
  const b = new Build(), R = 0.75, W = 0.26; b.rod([-W, 0, 0], [W, 0, 0], R, DARK, 18);
  for (const x of [-W, W]) { for (let i = 0; i < 18; i++) { const p = (r: number, k: number) => [x, Math.cos(k / 18 * 6.2832) * r, Math.sin(k / 18 * 6.2832) * r]; b.sheet([p(0.42, i), p(R, i), p(R, i + 1), p(0.42, i + 1)], DARK); } for (let i = 0; i < 8; i++) { const p = (r: number, k: number) => [x * 1.03, Math.cos(k / 8 * 6.2832) * r, Math.sin(k / 8 * 6.2832) * r]; b.sheet([p(0.04, i), p(0.43, i), p(0.43, i + 1), p(0.04, i + 1)], i % 2 ? [0.50, 0.46, 0.36] : RIM); } }
  return b.done();
}
/** a skin over a net of points that is closed all round, with soft light on it: `at` says where each point lies, `tone` its colour. For rocks: flat sides would glint like glass */
function skin(b: Build, rows: number, around: number, at: (row: number, i: number) => number[], tone: (p: readonly number[], n: readonly number[]) => number[]): void {
  const net = Array.from({ length: rows + 1 }, (_, r) => Array.from({ length: around }, (_, i) => at(r, i))); let first = -1; for (let r = 0; r <= rows; r++) for (let i = 0; i < around; i++) {
    const p = net[r]![i]!, a = net[Math.max(0, r - 1)]![i]!, c = net[Math.min(rows, r + 1)]![i]!, d = net[r]![(i + around - 1) % around]!, e = net[r]![(i + 1) % around]!, u = [c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!], v = [e[0]! - d[0]!, e[1]! - d[1]!, e[2]! - d[2]!], n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!], l = Math.hypot(...n) || 1, m = n.map(q => q / l), o = b.at(p[0]!, p[1]!, p[2]!, m[0]!, m[1]!, m[2]!, tone(p, m)); if (first < 0) first = o;
  } for (let r = 0; r < rows; r++) for (let i = 0; i < around; i++) { const q = (x: number, y: number) => first + x * around + y % around; b.tri(q(r, i), q(r + 1, i), q(r + 1, i + 1)); b.tri(q(r, i), q(r + 1, i + 1), q(r, i + 1)); }
}
/** A bare rock one metre high, to be drawn hundreds of times as large: a foot of rubble, a shaft with deep clefts, layers of which the soft ones have been blown out, a flat top that leans a little */
export function cragPart(): Part {
  // nothing in it may repeat: layers of one thickness, crossed by clefts of one width, are a tartan from afar
  const b = new Build(), { sin, cos, abs, max, min, floor } = Math, UP = 110, hash = (i: number, j: number, k: number): number => { const s = sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - floor(s); }, ease = (f: number): number => f * f * (3 - 2 * f);
  /** soft noise, -1 to 1 */
  const cloud = (x: number, y: number, z: number): number => { const i = floor(x), j = floor(y), k = floor(z), u = ease(x - i), v = ease(y - j), w = ease(z - k); let sum = 0; for (let n = 0; n < 8; n++) { const p = n & 1, q = n >> 1 & 1, r = n >> 2; sum += hash(i + p, j + q, k + r) * (p ? u : 1 - u) * (q ? v : 1 - v) * (r ? w : 1 - w); } return sum * 2 - 1; };
  /** the layers: thick and thin ones, and none of them quite level */
  const bed = (x: number, y: number, z: number): number => { const t = y + 0.022 * cloud(x * 5, y * 2, z * 5); return cloud(3.5, t * 15, 8.5) * 0.75 + cloud(7.5, t * 41, 2.5) * 0.45; };
  skin(b, UP + 6, 120, (r, i) => {
    const t = min(1, r / UP), lid = max(0, r - UP) / 6, a = i / 120 * 6.2832, c = cos(a), d = sin(a), deep = 0.65 + 0.35 * cloud(c * 2 + 5, t * 4, d * 2), cleft = abs(sin(a * 2.5 + 0.9 * cloud(c * 1.5, t * 3, d * 1.5) + 0.3 * sin(a * 3))) ** 0.45, fine = cloud(c * 5.5, t * 2.2, d * 5.5), shaft = 0.264 - 0.075 * t + 0.15 * max(0, 1 - t / (0.25 + 0.07 * cloud(c * 2.5, 6.5, d * 2.5))) ** 1.7;
    const wide = shaft * (0.80 + 0.21 * (1 - (1 - cleft) * deep) + 0.075 * fine + 0.09 * sin(a * 3 + 1.3) + 0.045 * cloud(c * 13, t * 9, d * 13) + 0.085 * bed(c * 0.25, t, d * 0.25)) * (1 - 0.16 * max(0, (t - 0.90) / 0.10) ** 2) * (1 - lid);
    return [c * wide * 1.12 + 0.05 * t * t, t * (1 - 0.05 * sin(a * 2 + 0.7) * max(0, (t - 0.75) / 0.25)) + 0.012 * lid, d * wide * 0.86];
  }, ([x, y, z], [, up]) => { // dark water has run down from some ledges, not from all
    const stain = max(0, cloud(x! * 34, y! * 2.6, z! * 34) - 0.1) * max(0, 0.35 + cloud(x! * 7 + 9, y! * 5, z! * 7)), k = 0.86 + 0.19 * bed(x!, y!, z!) + 0.07 * cloud(x! * 9, y! * 9, z! * 9) - 0.22 * stain + 0.10 * max(0, up!), pale = 0.5 + 0.5 * cloud(1.5, y! * 7 + 0.3 * cloud(x! * 6, 4, z! * 6), 6.5);
    return [(0.44 + 0.07 * pale) * k, (0.275 + 0.055 * pale) * k, (0.170 + 0.045 * pale) * k];
  });
  return b.done();
}
/** A bridge that the wind has made: an arch of red rock, 42 metres from foot to foot inside and 27 high, across x. Its layers lie flat, and the softer ones have been blown out deeper */
export function archPart(): Part {
  const b = new Build(), ALONG = 150, AROUND = 56, { sin, cos, hypot } = Math, wave = (x: number, y: number, z: number): number => sin(x * 0.31 + 1.3 * sin(y * 0.23 + z * 0.17)) * 0.5 + sin(y * 0.52 + 1.1 * sin(z * 0.41 + x * 0.13) + 2) * 0.3 + sin(x * 0.9 + z * 1.1 + 1.6 * sin(y * 0.7)) * 0.2, bed = (y: number): number => sin(y * 1.25 + 0.8 * sin(y * 0.37)) * 0.6 + sin(y * 3.1 + 1) * 0.4;
  const at = (i: number, j: number): number[] => {
    const t = i / ALONG, a = -0.32 + t * (Math.PI + 0.64), w = j / AROUND * 6.2832, foot = Math.abs(t - 0.5) * 2, r = 4.5 + 4.8 * foot ** 3 + 0.6 * sin(t * 11 + 0.6), c = cos(w), d = sin(w), X = cos(a) * (25.5 + 1.8 * sin(t * 9)), Y = sin(a) * (26 + 1.5 * sin(t * 7 + 1)) + 0.5;
    const x = X + cos(a) * c * r, y = Y + sin(a) * c * r * (1 + 0.35 * (1 - foot)), z = d * r * 0.78, more = 1 + 0.17 * wave(x, y, z) + 0.055 * bed(y) + 0.03 * sin(x * 2.3 + z * 1.9 + 2 * sin(y * 1.7)); return [X + (x - X) * more, Y + (y - Y) * more, z * more];
  };
  const p: number[][][] = []; for (let i = 0; i <= ALONG; i++) { p.push([]); for (let j = 0; j < AROUND; j++) p[i]!.push(at(i, j)); }
  const first: number[] = []; for (let i = 0; i <= ALONG; i++) for (let j = 0; j < AROUND; j++) {
    const [u0, u1, v0, v1, [x, y, z]] = [p[Math.max(0, i - 1)]![j]!, p[Math.min(ALONG, i + 1)]![j]!, p[i]![(j + AROUND - 1) % AROUND]!, p[i]![(j + 1) % AROUND]!, p[i]![j]! as [number, number, number]], u = u1.map((q, k) => q - u0[k]!), v = v1.map((q, k) => q - v0[k]!), n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!], l = hypot(...n) || 1;
    const k = 0.86 + 0.15 * bed(y + 0.5 * wave(x, y * 0.3, z)) + 0.10 * wave(x * 2.1, y * 2.7, z * 2.3) - 0.10 * Math.max(0, sin(x * 1.7 + 2 * sin(z)) - 0.6) /* water has run down here */, pale = 0.5 + 0.5 * sin(y * 0.55 + 0.4 * wave(x, y, z)); const o = b.at(x, y, z, n[0]! / l, n[1]! / l, n[2]! / l, [(0.38 + 0.08 * pale) * k, (0.150 + 0.070 * pale) * k, (0.075 + 0.045 * pale) * k]); if (!i && !j) first.push(o);
  }
  for (let i = 0; i < ALONG; i++) for (let j = 0; j < AROUND; j++) { const o = first[0]!, q = (n: number, m: number) => o + n * AROUND + m % AROUND; b.tri(q(i, j), q(i + 1, j), q(i + 1, j + 1)); b.tri(q(i, j), q(i + 1, j + 1), q(i, j + 1)); } return b.done();
}
/** its driver, sitting on what is now the top, with the legs over the edge; and the arm with the cup of tea, which moves: it turns about its shoulder */
export function driverPart(): Part { const b = new Build(), BLUE = [0.06, 0.12, 0.24], SKIN = [0.42, 0.24, 0.15]; box(b, plain, -0.24, 0.24, 0.05, 0.68, -0.13, 0.13, [0.62, 0.24, 0.06]); for (const x of [-0.13, 0.13]) { b.rod([x, 0.1, -0.05], [x, 0.12, -0.52], 0.085, BLUE, 7); b.rod([x, 0.12, -0.52], [x, -0.36, -0.60], 0.075, BLUE, 7); box(b, plain, x - 0.06, x + 0.06, -0.46, -0.36, -0.78, -0.52, DARK); } b.rod([0, 0.68, 0], [0, 0.78, 0], 0.06, SKIN, 7); b.rod([0, 0.78, -0.01], [0, 1.02, -0.01], 0.115, SKIN, 9); b.rod([0, 0.98, -0.01], [0, 1.08, -0.01], 0.135, TIN, 9); b.rod([-0.27, 0.6, 0], [-0.34, 0.2, -0.16], 0.055, [0.62, 0.24, 0.06], 6); return b.done(); }
export function teaPart(): Part { const b = new Build(), CUP = [0.75, 0.74, 0.70]; b.rod([0, 0, 0], [0.10, -0.22, -0.16], 0.055, [0.62, 0.24, 0.06], 6); b.rod([0.10, -0.22, -0.16], [0.02, 0.02, -0.40], 0.045, [0.42, 0.24, 0.15], 6); b.rod([0.02, 0.0, -0.44], [0.02, 0.11, -0.44], 0.055, CUP, 9); b.rod([0.02, -0.01, -0.44], [0.02, 0.005, -0.44], 0.10, CUP, 9); return b.done(); }
