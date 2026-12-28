/**
 * Shapes that are formulas, as in the clay (truckkit.py, ../shell/skin.py), cut into sheets for the game: how far a place lies outside a thing, in the clay's axes (to the right, forwards, up).
 * `sheet` looks at such a thing from one side and lays a skin over what lies between two outlines, so a window or a door is a clean hole with round corners.
 */
import { Press, type UV, type V, mul, plus, steps } from '../range/press.ts';
import { at, pipe, unit } from './kit.ts';

export type Solid = (x: number, y: number, z: number) => number;
/** the same in a plane: below nought inside */
export type Flat = (a: number, b: number) => number;
const { abs, max, min, sqrt, hypot, sin, cos, PI } = Math;

export const join = (a: number, b: number, k: number) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * h * k / 6; };
export const meet = (a: number, b: number, k: number) => -join(-a, -b, k);
export const carve = (a: number, b: number, k: number) => meet(a, -b, k);
/** a box round nought with half sides a, b, c and round edges */
export const block = (x: number, y: number, z: number, a: number, b: number, c: number, r: number) => { const p = abs(x) - a + r, q = abs(y) - b + r, s = abs(z) - c + r; return hypot(max(p, 0), max(q, 0), max(s, 0)) + min(max(p, q, s), 0) - r; };
/** any formula, divided by its slope, so that it tells metres */
export const metres = (f: Solid, e = 2e-3): Solid => (x, y, z) => f(x, y, z) / max(.3, hypot(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)) / (2 * e));
export const ball = (cx: number, cy: number, cz: number, a: number, b: number, c: number) => metres((x, y, z) => (hypot((x - cx) / a, (y - cy) / b, (z - cz) / c) - 1) * min(a, b, c));
/** a natural spline through (place, value), straight on at both ends */
export function curve(...points: [number, number][]) {
  const p = points.toSorted((a, b) => a[0] - b[0]), n = p.length, h = steps(n - 2).map((_, i) => p[i + 1]![0] - p[i]![0]), slope = h.map((d, i) => (p[i + 1]![1] - p[i]![1]) / d), c = new Array<number>(n).fill(0), l = new Array<number>(n).fill(1), u = new Array<number>(n).fill(0);
  for (let i = 1; i < n - 1; i++) { l[i] = 2 * (h[i - 1]! + h[i]!) - h[i - 1]! * u[i - 1]!; u[i] = h[i]! / l[i]!; c[i] = (3 * (slope[i]! - slope[i - 1]!) - h[i - 1]! * c[i - 1]!) / l[i]!; }
  for (let i = n - 2; i > 0; i--) c[i] = c[i]! - u[i]! * c[i + 1]!;
  const at = (i: number, d: number) => p[i]![1] + (slope[i]! - h[i]! * (2 * c[i]! + c[i + 1]!) / 3) * d + c[i]! * d * d + (c[i + 1]! - c[i]!) / (3 * h[i]!) * d ** 3;
  return (v: number) => { const w = max(p[0]![0], min(p[n - 1]![0], v)); let i = 0; while (i < n - 2 && w > p[i + 1]![0]) i++; const y = at(i, w - p[i]![0]); return v === w ? y : y + (v - w) * (v < w ? (at(0, 1e-4) - at(0, 0)) / 1e-4 : (at(n - 2, h[n - 2]!) - at(n - 2, h[n - 2]! - 1e-4)) / 1e-4); };
}
type Along = number | ((y: number) => number);
/** sections along the truck from y0 to y1: half width, heights of its top, its widest line and its foot, how square above and below, how long the round ends are */
export function loft(y0: number, y1: number, wide: Along, top: Along, mid: Along, foot: Along, nt: number, nb: number, cap: [number, number]): Solid {
  const of = (f: Along, y: number) => typeof f === 'number' ? f : f(y);
  return metres((x, y, z) => {
    const q = max(y0 + 1e-4, min(y1 - 1e-4, y)), m = of(mid, q), t0 = min(1, (q - y0) / cap[0]), t1 = min(1, (y1 - q) / cap[1]), e = sqrt(1 - (1 - t0) ** 2) * sqrt(1 - (1 - t1) ** 2);
    const w = max(1e-3, of(wide, q) * e), up = max(1e-3, (of(top, q) - m) * e), down = max(1e-3, (m - of(foot, q)) * e), n = z > m ? nt : nb, r = ((abs(x) / w) ** n + (abs(z - m) / (z > m ? up : down)) ** n + 1e-12) ** (1 / n);
    return (r - 1) * min(w, max(up, down)) + max(y - y1, y0 - y, 0);
  });
}

/** a rounded rectangle round (ca, cb): half sides and radius, as `pane` in the clay */
export const pane = (a: number, b: number, r: number, [ca, cb]: [number, number] = [0, 0]): Flat => (p, q) => { const i = abs(p - ca) - a + r, j = abs(q - cb) - b + r; return hypot(max(i, 0), max(j, 0)) + min(max(i, j), 0) - r; };
export const round = (r: number, [ca, cb]: [number, number]): Flat => (p, q) => hypot(p - ca, q - cb) - r;
export const both = (...f: Flat[]): Flat => (a, b) => max(...f.map(g => g(a, b)));
/** f without g */
export const less = (f: Flat, g: Flat): Flat => (a, b) => max(f(a, b), -g(a, b));
export const grown = (f: Flat, d: number): Flat => (a, b) => f(a, b) - d;
export const above = (h: number): Flat => (_, b) => h - b, below = (h: number): Flat => (_, b) => b - h, after = (h: number): Flat => a => h - a, before = (h: number): Flat => a => a - h;

/** From where one looks. R and L: (forwards, up). F and B: (right, up). T and U, from above and from below: (right, forwards) */
export type Side = 'R' | 'L' | 'F' | 'B' | 'T' | 'U';
const LOOK: Record<Side, [0 | 1 | 2, 1 | -1]> = { R: [0, 1], L: [0, -1], F: [1, 1], B: [1, -1], T: [2, 1], U: [2, -1] };
const place = (axis: 0 | 1 | 2, a: number, b: number, d: number): [number, number, number] => axis === 0 ? [d, a, b] : axis === 1 ? [a, d, b] : [a, b, d];
/** the way out of a thing at a place on its skin, in the game's axes */
export function outward(f: Solid, [x, y, z]: [number, number, number], e = 1.5e-3): V { return unit([f(x + e, y, z) - f(x - e, y, z), f(x, y, z + e) - f(x, y, z - e), f(x, y - e, z) - f(x, y + e, z)]); }
/** Where one who looks from `side` at (a, b) meets the skin: how far along that axis. From `far` inwards, no deeper than `deep`: from behind and from below the search goes on past the middle of the truck, for a cab lies wholly in front of it and above it */
export function onto(f: Solid, side: Side, a: number, b: number, far = 4.6, deep = side === 'B' || side === 'U' ? -4 : 0): number {
  const [axis, s] = LOOK[side], g = (d: number) => f(...place(axis, a, b, s * d)); let d = far, step = .04;
  while (d > deep) { const v = g(d); if (v <= 0) break; d -= max(4e-4, min(.25, v * .7)); if (v < 6e-4) break; }
  for (let i = 0; i < 30 && step > 1e-5; i++) { if (g(d) > 0) d -= step; else d += step; step *= .62; }
  return s * d;
}
export const spot = (f: Solid, side: Side, a: number, b: number, far?: number, deep?: number): [number, number, number] => place(LOOK[side][0], a, b, onto(f, side, a, b, far, deep));

/** how far the outline of f is from a place inside it, in the direction q */
function reach(f: Flat, [a, b]: [number, number], q: number, most: number): number {
  let r = 0; const c = cos(q), s = sin(q); while (r < most && f(a + r * c, b + r * s) < 0) r += .012; let lo = max(0, r - .012), hi = min(most, r);
  for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (f(a + m * c, b + m * s) < 0) lo = m; else hi = m; } return lo;
}
/** numbers from a to b, close enough together that the way between two of them is nearly straight */
function fine(a: number, b: number, tol: number, first: number, least: number, off: (x: number, y: number, m: number) => number): number[] {
  const out = [a], go = (x: number, y: number) => { const m = (x + y) / 2; if (y - x > least && off(x, y, m) > tol) { go(x, m); go(m, y); } else out.push(y); };
  for (let i = 0; i < first; i++) go(a + (b - a) * i / first, a + (b - a) * (i + 1) / first); return out;
}
export interface Cut { /** a place from which one sees the whole of the edge: the middle of the window, mostly */ from: [number, number]; to: Flat; /** the hole */ hole?: Flat; uv?: UV; /** so far below the skin; its other side is shown with `inside` */ under?: number; inside?: boolean; most?: number; shade?: number; tol?: number; far?: number; deep?: number }
/** a skin over the solid f, as one sees it from `side`, from the edge of the hole to the outline `to` */
export function sheet(p: Press, name: string, m: string, f: Solid, side: Side, o: Cut) {
  const [axis, turn] = LOOK[side], solid: Solid = o.under ? (x, y, z) => f(x, y, z) + o.under! : f, most = o.most ?? 4, tol = o.tol ?? p.count(.0022, .007, .026)!, known = new Map<number, [number, number]>();
  const edge = (q: number) => { const k = Math.round(q * 1e7); let e = known.get(k); if (!e) known.set(k, e = [o.hole ? reach(o.hole, o.from, q, most) : 0, reach(o.to, o.from, q, most)]); return e; };
  const flat = (q: number, t: number): [number, number] => { const [i, j] = edge(q), r = i + (j - i) * t; return [o.from[0] + r * cos(q), o.from[1] + r * sin(q)]; };
  const cache = new Map<string, [number, number, number]>(), where = (q: number, t: number) => { const k = q.toFixed(7) + ' ' + t.toFixed(6); let v = cache.get(k); if (!v) { const [a, b] = flat(q, t); v = place(axis, a, b, onto(solid, side, a, b, o.far, o.deep)); if (o.under) { const skin = onto(f, side, a, b, o.far, o.deep); if (Math.abs(solid(...v)) > 4e-3 || turn * (skin - v[axis]) > .3) { v[axis] = skin - turn * o.under; } } /* past the edge of the lining, or along it: as deep as elsewhere */ cache.set(k, v); } return v; };
  const bend = (a: number[], b: number[], c: number[]) => hypot(...c.map((v, i) => v - (a[i]! + b[i]!) / 2));
  const Q = fine(0, 2 * PI, tol, p.count(16, 12, 8)!, p.count(.006, .03, .11)!, (x, y, c) => max(...(o.hole ? [0, 1] : [1]).map(t => bend(where(x, t), where(y, t), where(c, t)))));
  const some = Q.filter((_, i) => i % max(1, Math.floor(Q.length / 24)) === 0), T = fine(o.hole ? 0 : 1e-4, 1, tol, 1, p.count(.03, .09, .3)!, (x, y, c) => max(...some.map(q => bend(where(q, x), where(q, y), where(q, c)))));
  p.skin(name, m, Q, T, (q, t) => at(...where(q, t)), (q, t) => mul(outward(solid, where(q, t)), o.inside ? -1 : 1), o.uv, o.shade ?? 1, true);
}
/** points round the outline g on the skin of f */
export function outline(f: Solid, side: Side, g: Flat, from: [number, number], n: number, lift = 0, o: { most?: number; far?: number; deep?: number } = {}): V[] {
  const all = steps(720, 0, 2 * PI).map(q => { const r = reach(g, from, q, o.most ?? 4); return [from[0] + r * cos(q), from[1] + r * sin(q)] as [number, number]; }), way = [0]; for (let i = 1; i < all.length; i++) way.push(way[i - 1]! + hypot(all[i]![0] - all[i - 1]![0], all[i]![1] - all[i - 1]![1]));
  return steps(n, 0, way.at(-1)!).map(s => { let i = 1; while (i < way.length - 1 && way[i]! < s) i++; const t = (s - way[i - 1]!) / max(1e-9, way[i]! - way[i - 1]!), a = all[i - 1]![0] + (all[i]![0] - all[i - 1]![0]) * t, b = all[i - 1]![1] + (all[i]![1] - all[i - 1]![1]) * t, w = spot(f, side, a, b, o.far, o.deep); return plus(at(...w), outward(f, w), lift); });
}
/** a rubber, a bead or a wire along such an outline */
export function seal(p: Press, name: string, m: string, f: Solid, side: Side, g: Flat, from: [number, number], r = .014, lift = 0, n = p.count(56, 30, 14)!, o: { far?: number; deep?: number } = {}) {
  if (p.lod === 2 && r < .013) return; const points = outline(f, side, g, from, n, lift, o); pipe(p, name, m, points, r, n, p.count(7, 5, 3)!);
}
/** the depth of a hole: from the outer skin so far inwards */
export function reveal(p: Press, name: string, m: string, f: Solid, side: Side, g: Flat, from: [number, number], deep: number, o: { far?: number; deep?: number } = {}) {
  if (p.lod === 2) return; const n = p.count(48, 26, 12)!, line = outline(f, side, g, from, n, 0, o), [axis, s] = LOOK[side], into: V = axis === 0 ? [-s, 0, 0] : axis === 1 ? [0, 0, s] : [0, -s, 0], mid = at(...spot(f, side, ...from, o.far, o.deep));
  p.skin(name, m, line.map((_, i) => i), [0, 1], (i, t) => plus(line[i]!, into, deep * t), i => { const d = plus(mid, line[i]!, -1), k = d[0] * into[0] + d[1] * into[1] + d[2] * into[2]; return unit(plus(d, into, -k)); }, undefined, .7, true);
}
/** What of the skin looks to this side more than to any other: the whole of a round thing falls into six such sheets. They lap over one another by a hair, so that no gap shows */
export function facing(f: Solid, side: Side, o: { far?: number; deep?: number; lap?: number } = {}): Flat {
  const [axis, s] = LOOK[side], known = new Map<string, number>(), k = [0, 2, 1][axis]!, up = axis === 1 ? -s : s;
  return (a, b) => {
    const key = `${Math.round(a * 2e4)},${Math.round(b * 2e4)}`, have = known.get(key); if (have !== undefined) return have;
    const w = spot(f, side, a, b, o.far, o.deep); let v = 1; if (abs(f(...w)) < 4e-3) { const n = outward(f, w); v = max(...n.map((c, i) => i === k ? -9 : abs(c))) - n[k]! * up - (o.lap ?? .03); } known.set(key, v); return v;
  };
}
