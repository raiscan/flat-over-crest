/** Tanks, fairings, bent sheet, square tube and cylinders that lie down: what the larger bikes need on top of motorcycle.ts. The outlines come from the clay in art/bikes, which counts right, ahead, up. */
import { type V, type UV, type Corner, type Press, X, Y, plus, mul, sub, steps } from './press.ts';
import type { Part } from '../../src/gfx/glb.ts';
import { axes, blue, body, bright, dark, flow, pipe, pointer, ribs, sides, white } from './motorcycle.ts';

const { sin, cos, PI, abs, min, max, sign, sqrt, hypot } = Math;
const unit = (a: V) => mul(a, 1 / (hypot(...a) || 1)), cross = ([a, b, c]: V, [d, e, f]: V): V => [b * f - c * e, c * d - a * f, a * e - b * d];
/** paint without a print of its own: the first colour */
const plain = (m: string, uv?: UV) => uv ?? (m === 'paint' ? blue : undefined);
/** a place in the clay */
export const c = (x: number, ahead: number, up: number): V => [x, up, -ahead];
export const all = (...points: number[][]): V[] => points.map(([x, y, z]) => c(x, y, z));

export type Line = (at: number) => number;
/** A soft line through [place, value], places rising. It never swings out further than its points. */
export function line(...points: number[][]): Line {
  const n = points.length, d = points.slice(1).map((p, i) => (p[1] - points[i][1]) / (p[0] - points[i][0]));
  const m = points.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return x => {
    if (n < 2 || x <= points[0][0]) return points[0][1]; if (x >= points[n - 1][0]) return points[n - 1][1];
    const i = points.findIndex(p => p[0] > x) - 1, [a, u] = points[i], [b, v] = points[i + 1], h = b - a, t = (x - a) / h;
    return u * (2 * t ** 3 - 3 * t * t + 1) + h * m[i] * (t ** 3 - 2 * t * t + t) + v * (3 * t * t - 2 * t ** 3) + h * m[i + 1] * (t ** 3 - t * t);
  };
}
export interface Hull {
  /** half width */ wide: Line; /** the line along the top, where it is widest, along the bottom. With `up`: front, widest, back */ top: Line; belt: Line; low: Line;
  /** how square it is above and below the belt; 2 is an ellipse */ nt?: number; nb?: number;
  /** length of the round ends: back, front; 0: open */ cap?: [number, number];
}
interface Cut { uv?: UV; /** a print of its own for each side: see `flank` */ sided?: (s: number) => UV; /** rings along it, points round it, at full detail */ n?: [number, number]; /** a part of the way round, from the top (or front), to the right */ part?: [number, number];
  /** another skin inside, of this */ lining?: string; /** thicker by */ grow?: number; /** beside the middle */ x?: number; /** it doesn't begin at its back end but, by the angle from the top, here: a fairing that is cut out for knees and hands */ starts?: Line }
/** A body from its outlines, from the back to the front. `up`: it stands instead, and is given from its foot to its top. Returns a point on the surface by angle and distance along it. */
export function hull(p: Press, name: string, m: string, [from, to]: [number, number], { wide, top, belt, low, nt = 2.6, nb = 2.6, cap = [.03, .03] }: Hull, { uv, sided, n = [26, 32], part, lining, grow = 0, x: mid = 0, starts }: Cut = {}, up = false) {
  const ends = (t: number) => { const a = cap[0] ? min(1, (t - from) / cap[0]) : 1, b = cap[1] ? min(1, (to - t) / cap[1]) : 1, q = (k: number) => sqrt(max(0, 1 - (1 - k) ** 2)); return max(.002, q(a) * q(b)); };
  const at = (a: number, t: number, off = grow): V => {
    const e = ends(t), b = belt(t), s = sin(a), k = cos(a), over = k > 0, q = 2 / (over ? nt : nb), h = over ? top(t) - b : b - low(t);
    const side = mid + sign(s) * abs(s) ** q * (wide(t) + off) * e, high = b + sign(k) * abs(k) ** q * (h + off) * e; return up ? [side, t, -high] : [side, high, -t];
  };
  if (sided) {
    sides.forEach(s => hull(p, name, m, [from, to], { wide, top, belt, low, nt, nb, cap }, { uv: sided(s), n: [n[0], n[1] >> 1], part: s > 0 ? [0, PI] : [-PI, 0], lining, grow, x: mid, starts }, up));
    return at;
  }
  const whole = !part, bits = max(6, p.lod === 2 ? min(8, n[1]) : p.lod ? Math.round(n[1] * .5) : n[1]), rings = p.lod === 2 ? 5 : p.lod ? Math.round(n[0] * .5) : n[0], [a, b] = part ?? [-PI, PI];
  // The steepest part of a flattened ring is where the sine is small: more places there.
  const round = steps(bits, 0, 1).map(t => { const v = a + (b - a) * t; return v - .1 * sin(4 * v); }), along = steps(rings, 0, 1).map(t => from + (to - from) * (.35 * t + .65 * (.5 - .5 * cos(PI * t))));
  const out = (u: number, t: number, off: number) => { const o = min(max(t, from + .002), to - .002); return cross(sub(at(u + .02, o, off), at(u - .02, o, off)), sub(at(u, min(to, o + .004), off), at(u, max(from, o - .004), off))); };
  const run = (u: number, t: number) => { if (!starts) return t; const s = starts(abs(u)); return s + (to - s) * (t - from) / (to - from); };
  const facing = up ? -1 : 1, skin = (mat: string, off: number, f: number) => p.skin(name, mat, round, along, (u, t) => at(u, run(u, t), off), (u, t) => mul(out(u, run(u, t), off), f * facing), plain(mat, uv && starts ? (q, u, t) => uv(q, u, run(u, t)) : uv), 1, whole);
  skin(m, grow, 1); if (lining) skin(lining, grow - .005, -1);
  return at;
}

/** Bent sheet along a line in the middle plane, both sides of it: half width, how far the edges drop, one value or one for each part of the way. */
export function sheet(p: Press, name: string, m: string, way: V[], wide: number | Line, crown: number | Line, uv?: UV, { n = 30, power = 2, thick = .004, inside = m, cap = .1 } = {}) {
  const N = p.count(n, Math.ceil(n / 2), Math.ceil(n / 5)), path = flow(way, N), across = steps(p.count(8, 4, 2), -1, 1), on = (v: number | Line, t: number) => typeof v === 'number' ? v : v(t);
  const up = (i: number): V => { const d = sub(path[min(N, i + 1)], path[max(0, i - 1)]), l = hypot(d[1], d[2]) || 1, s = sign(d[2]) || 1; return [0, s * d[2] / l, -s * d[1] / l]; };
  const flip = up(Math.floor(N / 2))[1] < 0 ? -1 : 1;
  const at = (u: number, i: number, t = 0): V => { const f = i / N, e = min(f, 1 - f) / cap, k = cap && e < 1 ? .35 + .65 * sqrt(e * (2 - e)) : 1; return plus(plus(path[i], X, on(wide, f) * k * u), up(i), flip * (t - on(crown, f) * abs(u) ** power)); };
  const idx = path.map((_, i) => i);
  for (const [t, f] of [[0, 1], [-thick, -1]]) p.skin(name, f > 0 ? m : inside, across, idx, (u, i) => at(u, i, t), (u, i) => mul(plus(mul(up(i), flip), X, on(crown, i / N) / on(wide, i / N) * power * abs(u) ** (power - 1) * sign(u)), f), plain(m, uv));
}
/** The print on the two sides of a tank, seen from the side: the right one in the upper quarter of the page, the left one below it. `flank` in bike_print.py is the same. From how far back to how far ahead, the top, page widths a metre. */
export const flank = (back: number, front: number, top: number, k: number) => (s: number): UV => ([, y, z]) => [.01 + (s > 0 ? -z - back : front + z) * k, (s > 0 ? .006 : .258) + (top - y) * k];
/** A guard round a wheel, as a line for `sheet`: middle ahead and up, radius, degrees from ahead over the top. */
export const arch = (ahead: number, up: number, r: number, from: number, to: number, n = 9): V[] => steps(n, from, to).map(a => c(0, ahead + r * cos(a * PI / 180), up + r * sin(a * PI / 180)));

/** A bent screen, rows from its foot to its top: ahead and up in the middle, half width, how far back its edges lie, how much higher they are. */
export function visor(p: Press, name: string, m: string, rows: number[][], uv?: UV, { power = 2.2, twice = true } = {}) {
  uv = plain(m, uv); const n = p.count(16, 9, 5), k = p.count(8, 5, 2), l = rows.map((_, i) => i / (rows.length - 1)), f = [0, 1, 2, 3, 4].map(j => line(...rows.map((r, i) => [l[i], r[j]])));
  const at = (u: number, t: number): V => c(f[2](t) * u, f[0](t) - f[3](t) * abs(u) ** power, f[1](t) + f[4](t) * abs(u) ** power);
  const out = (s: number) => (u: number, t: number) => mul(cross(sub(at(u + .01, t), at(u - .01, t)), sub(at(u, min(1, t + .01)), at(u, max(0, t - .01)))), s);
  p.skin(name, m, steps(n, -1, 1), steps(k), at, out(1), uv); if (twice) p.skin(name, m, steps(n, -1, 1), steps(k), (u, t) => plus(at(u, t), [0, 0, .003]), out(-1), uv);
}
/** Square tube along a line: half height and half width, one value or several along the way. `flat`: the way its width points. */
export function beam(p: Press, name: string, m: string, way: V[], high: number | Line, wide: number | Line, { n = 10, flat = X as V, uv = undefined as UV | undefined, power = .34, closed = true } = {}) {
  uv = plain(m, uv); const N = p.count(n, Math.ceil(n / 2), 2), path = flow(way, N), bits = p.count(16, 8, 4), on = (v: number | Line, t: number) => typeof v === 'number' ? v : v(t);
  const frame = path.map((_, i) => { const d = unit(sub(path[min(N, i + 1)], path[max(0, i - 1)])), v = unit(cross(d, flat)); return [unit(cross(v, d)), v]; }), r = (x: number) => sign(x) * abs(x) ** power;
  const at = (a: number, i: number): V => plus(plus(path[i], frame[i][0], on(wide, i / N) * r(cos(a))), frame[i][1], on(high, i / N) * r(sin(a))), ring = steps(bits, 0, 2 * PI).map(a => a - .17 * sin(4 * a) * +(bits > 4) + (bits > 4 ? 0 : PI / 4));
  p.skin(name, m, ring, path.map((_, i) => i), at, (a, i) => plus(mul(frame[i][0], r(cos(a)) ** 3 / on(wide, i / N)), frame[i][1], r(sin(a)) ** 3 / on(high, i / N)), uv, 1, true);
  if (closed && p.lod < 2) for (const i of [0, N]) p.skin(name, m, ring, [1, .001], (a, k) => plus(path[i], sub(at(a, i), path[i]), k), unit(sub(path[i], path[i ? N - 1 : 1])), uv, 1, true);
}
/** An engine housing: an outline seen from the side, [ahead, up], as wide as 2 half, with its edges rounded off. */
export function block(p: Press, name: string, m: string, outline: number[][], half: number, { r = .016, x = 0, uv = undefined as UV | undefined } = {}) {
  const n = p.count(5, 2, 1), my = outline.reduce((a, q) => a + q[0], 0) / outline.length, mz = outline.reduce((a, q) => a + q[1], 0) / outline.length, N = outline.length;
  const ring: number[][] = outline.flatMap((q, i) => { const a = outline[(i + N - 1) % N], b = outline[(i + 1) % N], k = p.lod === 2 ? 0 : .28; return steps(n).map(t => { const u = [q[0] + (a[0] - q[0]) * k, q[1] + (a[1] - q[1]) * k], v = [q[0] + (b[0] - q[0]) * k, q[1] + (b[1] - q[1]) * k], s = 1 - t; return [s * s * u[0] + 2 * s * t * q[0] + t * t * v[0], s * s * u[1] + 2 * s * t * q[1] + t * t * v[1]]; }); }); ring.push(ring[0]);
  const idx = ring.map((_, i) => i), rows = p.lod === 2 ? [[-half, 0], [half, 0]] : [[-half, r], [-half + r * .3, r * .3], [-half + r, 0], [half - r, 0], [half - r * .3, r * .3], [half, r]];
  const at = (i: number, j: number): V => { const [y, z] = ring[i], [s, k] = rows[j], d = hypot(y - my, z - mz) || 1, f = 1 - k / d; return c(x + s, my + (y - my) * f, mz + (z - mz) * f); };
  const out = (i: number, j: number): V => { const a = ring[(i + idx.length - 2) % (idx.length - 1)], b = ring[(i + 1) % (idx.length - 1)], e: V = [0, -(b[0] - a[0]), -(b[1] - a[1])], w = (ring[i][0] - my) * -(b[1] - a[1]) + (ring[i][1] - mz) * (b[0] - a[0]), v = unit(mul(e, w < 0 ? -1 : 1)), f = rows.length === 2 ? 0 : [-1, -.6, 0, 0, .6, 1][j]; return plus(mul([0, v[1], v[2]], 1 - abs(f) * .8), X, f); };
  p.skin(name, m, idx, rows.map((_, j) => j), at, (i, j) => { const q = at(i, j), d: V = [0, q[1] - mz, q[2] + my]; const o = out(i, j); return o[1] * d[1] + o[2] * d[2] < 0 ? [o[0], -o[1], -o[2]] : o; }, uv, 1, true);
  for (const j of [0, rows.length - 1]) p.skin(name, m, idx, [1, .001], (i, k) => { const q = at(i, j); return [q[0], mz + (q[1] - mz) * k, -my + (q[2] + my) * k]; }, j ? X : mul(X, -1), uv, 1, true);
}
/** A round cover on the side of an engine: middle ahead and up, radius, from which width to which. */
export function cover(p: Press, name: string, m: string, ahead: number, up: number, r: number, from: number, to: number, bolts = 0, s = sign(to)) {
  const o = c(0, ahead, up), axis = mul(X, s), a = abs(from), b = abs(to);
  p.lathe(name, m, o, axis, [[a, r], [b - .3 * (b - a), r * .98], [b - .05 * (b - a), r * .88], [b, r * .72], [b + .001, .001]], p.count(30, 16, 8));
  if (!p.lod) for (const t of steps(bolts, 0, 2 * PI).slice(1)) { const q = plus(o, [s * (b - .3 * (b - a)), r * .9 * cos(t), r * .9 * sin(t)]); p.tube(name, dark, plus(q, axis, -.004), plus(q, axis, .006), .0042, 6, true); }
}
interface Cylinder {
  a?: number; b?: number; n?: number; pitch?: number; thick?: number; head?: number; lid?: number; shape?: number; cap?: string; name?: string;
}
/** One cylinder with round ribs, head and lid. foot: middle of its foot, up: the way it stands, across: the way it is wide. Returns places on it: along, across, and the third way. */
export function pot(p: Press, m: string, foot: V, up: V, across: V, { a = .076, b = a, n = 8, pitch = .011, thick = .0026, head = 4, lid = .03, shape = .8, cap = m, name = body }: Cylinder = {}) {
  up = unit(up); across = unit(across); const third = cross(across, up), frame: V[] = [across, up, third], at = (h: number, x = 0, z = 0): V => plus(plus(plus(foot, up, h), across, x), third, z), h1 = pitch * n;
  ribs(p, m, foot, 0, Array.from({ length: n }, (_, i) => [i * pitch, a, b]), thick, shape, frame, name);
  if (head) ribs(p, m, at(h1 + .006), 0, Array.from({ length: head }, (_, i) => [i * pitch, a * (1.08 - .02 * i), b * (1.04 - .02 * i)]), thick * 1.1, shape, frame, name);
  const h2 = h1 + .006 + pitch * head; if (lid) { p.box(name, cap, at(h2 + lid / 2), [1.75 * a, lid, 1.55 * b], p.lod === 2 ? 0 : lid * .42, undefined, frame); if (!p.lod) for (const i of sides) for (const j of sides) p.tube(name, dark, at(h2 + lid * .5, i * a * .78, j * b * .68), at(h2 + lid + .004, i * a * .78, j * b * .68), .0048, 6, true); }
  return { at, top: h2 + lid, head: h1 + .006 + pitch * head * .5 };
}
/** The big V: two cylinders that lean apart on a round case, rods in bright tubes on the right, a round cover below them. Middle of the crank: ahead, up. Returns the cylinders, front and rear. */
export function vee(p: Press, ahead: number, up: number, { a = .08, n = 9, pitch = .0125, reach = .14, lean = 22.5, half = .07, cover: lidded = .1, lid = bright, tube = bright } = {}) {
  block(p, body, 'alloy', [[ahead + .02, up + .135], [ahead + .15, up + .02], [ahead + .11, up - .11], [ahead - .19, up - .125], [ahead - .245, up - .03], [ahead - .215, up + .085], [ahead - .1, up + .11]], half * .92, { r: .024 });
  for (const s of sides) cover(p, body, 'alloy', ahead, up, .135, s * half * .8, s * half * 1.25); p.lathe(body, bright, c(half * 1.2, ahead, up), X, [[0, lidded], [.012, lidded], [.024, lidded * .92], [.036, lidded * .6], [.05, lidded * .3], [.054, .001]], p.count(32, 16, 8));
  if (!p.lod) for (const t of steps(6, .3, .3 + 2 * PI).slice(1)) { const q = c(half * 1.2 + .02, ahead + lidded * .82 * cos(t), up + lidded * .82 * sin(t)); p.tube(body, dark, q, plus(q, X, .009), .0055, 6, true); }
  return [1, -1].map(s => {
    const t = lean * PI / 180, d: V = [0, cos(t), -s * sin(t)], q = pot(p, 'alloy', plus(c(0, ahead, up), d, reach), d, X, { a, n, pitch, head: 4, lid: .046, shape: .84, cap: lid });
    for (const k of p.lod === 2 ? [.026] : [.012, .04]) { const from = c(half + .032, ahead + s * k, up + .08), to = plus(q.at(q.top - reach * 0 - .05), [a * .9, 0, s * .03 - s * k * .4]); p.tube(body, tube, from, to, .0078, p.count(10, 6, 4)); if (!p.lod) for (const f of [.03, .5, .92]) p.tube(body, tube, plus(from, sub(to, from), f - .02), plus(from, sub(to, from), f + .02), .0115, 10, true); }
    return q;
  });
}
/** A silencer: from, which way, length, radius. Ends round, with an open mouth. */
export function silencer(p: Press, m: string, from: V, way: V, long: number, r: number, { mouth = r * .4, bands = [.12, .88], neck = r * .55, band = bright, lip = .03, name = body, uv = undefined as UV | undefined } = {}) {
  const n = p.count(24, 13, 7); way = unit(way);
  p.lathe(name, m, from, way, [[-.02, neck], [.012, r * .86], [.028, r], [long - .022, r], [long - .006, r * .88], [long, mouth * 1.05]], n, uv);
  p.tube(name, m, plus(from, way, long - .004), plus(from, way, long + lip), mouth, p.count(14, 8, 5)); p.lathe(name, 'soot', plus(from, way, long + lip - .004), way, [[0, mouth * .97], [0, .0001]], p.count(14, 8, 5));
  if (p.lod < 2) for (const f of bands) p.lathe(name, band, plus(from, way, long * f), way, [[-.007, r * 1.01], [-.006, r * 1.045], [.006, r * 1.045], [.007, r * 1.01]], n);
}
/** A foot peg, and what holds it. */
export function peg(p: Press, x: number, ahead: number, up: number, long = .08, from?: V) {
  for (const s of sides) { p.box(body, 'trim', c(s * (x + long * .1), ahead, up - .012), [long, .02, .034], p.lod ? 0 : .007); if (from && p.lod < 2) p.tube(body, dark, [s * from[0], from[1], from[2]], c(s * (x - long * .4), ahead, up - .012), .0095, p.count(8, 5, 4)); }
}
/** A closed shaft in one thick arm, on the right or (x below zero) on the left, with its gears at the axle. */
export function shaft(p: Press, arm: string, m: string, from: V, axle: V, x: number, r = .034) {
  const o: V = [x, axle[1], axle[2]], a: V = [x * .92, from[1], from[2]]; beam(p, arm, m, [a, plus(a, sub(o, a), .5), plus(o, unit(sub(a, o)), .06)], line([0, r], [.25, r * .92], [1, r * 1.1]), line([0, r], [1, r * 1.05]), { power: .7 });
  const s = sign(x); p.lathe(arm, m, [x - s * .045, o[1], o[2]], mul(X, s), [[0, .06], [.012, .078], [.05, .08], [.074, .066], [.084, .034], [.086, .001]], p.count(26, 14, 7)); if (!p.lod) for (const t of steps(8, 0, 2 * PI).slice(1)) { const q: V = [x + s * .012, o[1] + .066 * cos(t), o[2] + .066 * sin(t)]; p.tube(arm, dark, q, plus(q, X, s * .012), .0046, 6, true); }
}
/** What the two road racers share: spars round the engine, a strong back arm, stubs for bars, high pegs, chain. Half the wheelbase, radius behind, rake; where the arm turns: ahead, up. */
export function racer(p: Press, half: number, rear: number, rake: number, front: number, [py, pz]: [number, number], grip: readonly [number, number, number], bar = 'bars', arm = 'swingarm') {
  const far = p.lod === 2, neck = (l: number) => [half - .0275 - sin(rake) * l, front - .012 + cos(rake) * l];
  for (const s of sides) {
    beam(p, body, 'alloy', all([s * .04, neck(.58)[0] - .02, neck(.58)[1]], [s * .14, .27, .715], [s * .142, -.08, .56], [s * .128, py + .01, pz + .02]), line([0, .034], [.3, .044], [.8, .044], [1, .05]), .015, { n: 16 }); p.box(body, 'alloy', c(s * .126, py, pz + .005), [.024, .19, .1], far ? 0 : .008);
    beam(p, arm, 'alloy', all([s * .112, py, pz], [s * .122, py - .2, pz + .005], [s * .124, .03 - half, rear + .008]), line([0, .034], [.4, .046], [1, .026]), .014, { n: 12 }); beam(p, arm, 'alloy', all([s * .124, .05 - half, rear], [s * .124, -.045 - half, rear]), .024, .016, { n: 1 });
    if (!far) { p.tube(arm, dark, [s * .11, rear, half], [s * .15, rear, half], .02, 10, true); for (const [a, b, e] of [[.1, .74, .86], [.06, .72, .82]]) pipe(p, body, dark, all([s * .11, py + .02, pz + a], [s * (.08 + .15 * a), -.45, b], [s * .08, e === .86 ? -.74 : -.66, e]), .01, p.count(10, 5, 2), 7);
      p.box(body, 'alloy', c(s * .142, -.31, .425), [.01, .13, .07], .003); pipe(p, body, 'alloy', all([s * .158, -.325, .43], [s * .164, -.24, .42], [s * .166, -.18, .43]), .005, p.count(8, 4, 2), 6); p.box(body, 'trim', c(s * .166, -.17, .432), [.02, .014, .03], .004); }
    p.tube(bar, dark, [s * (grip[0] - .085), grip[1], grip[2]], [s * .1, grip[1] - .012, grip[2] - .05], .0115, p.count(10, 7, 4), true);
  }
  peg(p, .15, -.33, .452, .07);
}
export interface Cowl {
  from: number; to: number; /** the lines along its top, its foot and where it is widest */ top: Line; low: Line; wide: Line;
  /** two edges along each side: the height of the lower one and how quickly it draws in below, then the upper one and above it */ edges: [number, number, number, number];
  /** below this height it has the second colour */ split: Line; /** beside the middle; else over it */ x?: number; /** how much the top falls towards its sides */ crown?: number; round?: number; /** where its top is open: from how far ahead there is a middle, a corner, an upper edge */ open?: [number, number, number];
}
/** Where a skin is, looked for from ahead (1) or from behind (-1), and the sheets it was pressed from. */
export type Skin = ((x: number, z: number, way?: number) => number) & { pressed: Part[] };
/** A fairing or a case of today: flat sides that meet in crisp edges, soft lines along it. Returns its skin. */
export function cowl(p: Press, name: string, m: string, { from, to, top, low, wide, edges: [z1, k1, z2, k2], split, x: aside = 0, crown = .03, round = .022, open }: Cowl, { n = 26, lining = '', foot = white } = {}): Skin {
  const pressed: Part[] = [], keep = () => pressed.push(p.node(name).parts.at(-1)!);
  const W = (y: number, z: number) => max(.004, wide(y) - k2 * max(0, z - z2) - k1 * max(0, z1 - z));
  /** one half of its cut at y, from the middle of the top round to the middle of the foot: place and the way it looks */
  const cut = (y: number): number[][] => {
    // Towards its tip it gets flat. Keep the upper edge below the rounded top all the same, or the skin folds back on itself and its lining looks out.
    const zt = top(y), zb = min(low(y), zt - .012), h = zt - zb, drop = min(crown, .3 * h), a = min(z2, zt - max(.12 * h, drop + .04 * h)), b = max(min(z1, a - .1 * h), zb + .1 * h), wt = W(y, zt), key: number[][] = [[0, zt], [wt, zt - drop], [W(y, a), a], [W(y, b), b], [W(y, zb), zb], [0, zb]], out: number[][] = [];
    const go = (i: number) => { const u = key[i + 1][0] - key[i][0], v = key[i + 1][1] - key[i][1], l = hypot(u, v) || 1; return [u / l, v / l, l]; }, dir = key.slice(1).map((_, i) => go(i)), look = ([u, v]: number[]) => [-v, u];
    for (const t of [0, .3, .6, .82]) out.push([wt * t, zt - drop * t * t, .5 * drop * t / wt * 2, 1]);
    for (let i = 1; i < 5; i++) { const r = min(i === 1 || i === 4 ? round : .009, .4 * dir[i - 1][2], .4 * dir[i][2]), [q, z] = key[i], [a1, a2] = dir[i - 1], [b1, b2] = dir[i], s = [q - a1 * r, z - a2 * r], e = [q + b1 * r, z + b2 * r], na = look(dir[i - 1]), nb = look(dir[i]);
      out.push([...s, ...na], [.25 * s[0] + .5 * q + .25 * e[0], .25 * s[1] + .5 * z + .25 * e[1], na[0] + nb[0], na[1] + nb[1]], [...e, ...nb]);
      if (i === 3) { const at = min(e[1] - .004, max(zb + round + .004, split(y))), on = [W(y, at), at, ...nb]; out.push(on, on); } }
    out.push([0, zb, 0, -1]); return out;
  };
  const N = 19, SEAM = 14, first = (i: number) => !open ? from : i < 4 ? open[0] + (open[1] - open[0]) * i / 4 : i < 7 ? open[1] : i < 10 ? open[2] : from, rows = steps(p.count(n, Math.ceil(n / 2), 4), 0, 1).map(t => .3 * t + .7 * (.5 - .5 * cos(PI * t)));
  // Ahead of the opening all the rows run straight across. Askew they would fold over at the edges, where the nose falls away fast.
  const whole = open ? max(...open) + .012 : from, k0 = open ? rows[Math.round(rows.length * .36)] : 0, along = (i: number, t: number) => t < k0 ? first(i) + (whole - first(i)) * t / k0 : whole + (to - whole) * (t - k0) / (1 - k0);
  const end = (y: number) => { const e = min(1, (to - y) / .016, open ? 1 : (y - from) / .016); return .93 + .07 * sqrt(max(0, e * (2 - e))); };
  const place = (i: number, y: number, h: number, s: number, off = 0): V => { const q = cut(y), k = end(y), mid = .5 * (q[0][1] + q[N - 1][1]), l = hypot(q[i][2], q[i][3]) || 1; return c(s * aside + h * (q[i][0] + off * q[i][2] / l) * k, y, mid + (q[i][1] + off * q[i][3] / l - mid) * k); };
  const points = p.lod === 2 ? [0, 5, 8, 11, 13, 14, 16, 18] : p.lod ? [0, 2, 5, 8, 11, 13, 14, 16, 18] : Array.from({ length: N }, (_, i) => i), halves = [[points.filter(i => i < SEAM), blue], [points.filter(i => i >= SEAM), foot]] as [number[], UV][];
  for (const s of aside ? sides : [1]) for (const h of sides) {
    const out = (f: number) => (i: number, t: number): V => { const y = min(to - .001, max(from + .001, along(i, t))), q = cut(y)[i], a = cut(min(to, y + .006))[i], b = cut(max(from, y - .006))[i], l = hypot(q[2], q[3]) || 1, u = q[2] / l, v = q[3] / l; return unit([f * h * u, f * v, f * (u * (a[0] - b[0]) + v * (a[1] - b[1])) / .012]); };
    const at = (off: number) => (i: number, t: number) => place(i, off < 0 ? min(to - .006, along(i, t)) : along(i, t), h, s, off);
    for (const [list, uv] of halves) { p.skin(name, m, list, rows, at(0), out(1), uv); keep(); }
    if (lining) p.skin(name, lining, points, rows, at(-.005), out(-1));
    for (const [y, f] of open ? [[to, 1]] : [[to, 1], [from, -1]]) for (const [list, uv] of halves) { p.skin(name, m, list, [1, .001], (i, k) => { const o = c(s * aside, y, place(SEAM, y, h, s)[1]); return plus(o, sub(place(i, y, h, s), o), k); }, [0, 0, -f], uv); keep(); }
  }
  const inside = (x: number, y: number, z: number) => y <= to && y >= from && z >= low(y) && z <= top(y) - crown * min(1, (x / W(y, top(y))) ** 2) && x <= W(y, z);
  return Object.assign((x: number, z: number, way = 1): number => { let a = way > 0 ? to : from, b = way > 0 ? max(from, to - .6) : min(to, from + .5); for (let i = 0; i < 22; i++) { const q = (a + b) / 2; if (inside(abs(x), q, z)) b = q; else a = q; } return b; }, { pressed });
}
/** A flat strip on such a skin, seen from ahead or behind: its lower and its upper line in [aside, up], from the middle outwards. It is cut from the very triangles of the skin and stands
 *  `off` above them everywhere, so that neither the skin nor another strip with a different `off` can come through it, however steeply the skin falls away. */
export function inlay(p: Press, name: string, m: string, skin: Skin, low: number[][], high: number[][], { way = 1, off = .0008, x = 0, both = true, uv = undefined as UV | undefined, n = 12 } = {}) {
  const f = (l: number[][]) => [line(...l.map((q, i) => [i / (l.length - 1), q[0]])), line(...l.map((q, i) => [i / (l.length - 1), q[1]]))], [lx, lz] = f(low), [hx, hz] = f(high), rows = steps(p.count(n, 6, 2)), base = p.node(name).translation;
  // The same two corners always in the same order: the triangles on both sides of an edge meet in the very same place.
  const before = (a: V, b: V) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2], between = (a: Corner, b: Corner, da: number, db: number): Corner => { if (before(a.at, b.at) > 0) return between(b, a, db, da); const t = da / (da - db); return { at: plus(a.at, sub(b.at, a.at), t), out: unit(plus(a.out, sub(b.out, a.out), t)) }; };
  for (const s of both ? sides : [1]) {
    const edge = rows.map(u => [[s * (x + lx(u)), lz(u)], [s * (x + hx(u)), hz(u)]]), cut: Corner[] = [];
    for (const { position: q, normal: o, index } of skin.pressed) for (let t = 0; t < index.length; t += 3) {
      const tri = [0, 1, 2].map((k): Corner => { const i = index[t + k] * 3; return { at: [q[i] + base[0], q[i + 1] + base[1], q[i + 2] + base[2]], out: [o[i], o[i + 1], o[i + 2]] }; }), look = cross(sub(tri[1].at, tri[0].at), sub(tri[2].at, tri[0].at)); if (-way * look[2] <= 1e-9) continue;
      for (let i = 1; i < edge.length; i++) {
        const frame = [edge[i - 1][0], edge[i][0], edge[i][1], edge[i - 1][1]], turn = sign(frame.reduce((a, [x, z], k) => { const [X, Z] = frame[(k + 1) % 4]; return a + x * Z - X * z; }, 0)); let piece = tri;
        for (let k = 0; k < 4 && piece.length; k++) { const [x0, z0] = frame[k], [x1, z1] = frame[(k + 1) % 4], side = ({ at }: Corner) => turn * ((x1 - x0) * (at[1] - z0) - (z1 - z0) * (at[0] - x0)); if (hypot(x1 - x0, z1 - z0) < 1e-7) continue;
          piece = piece.flatMap((a, j) => { const b = piece[(j + 1) % piece.length], da = side(a), db = side(b); return [...da >= 0 ? [a] : [], ...da * db < 0 ? [between(a, b, da, db)] : []]; }); }
        for (let j = 2; j < piece.length; j++) cut.push(piece[0], piece[j - 1], piece[j]);
      }
    }
    // Which way a place is lifted: towards the eye where the skin faces it, so that straight lines stay straight, and off the skin where it falls away. Where two sheets meet in a crease
    // both halves go the same way, far enough for either. Each along its own they would part there and show the paint.
    const key = ({ at }: Corner) => at.map(x => Math.round(x * 1e6)).join(), met = Map.groupBy(cut, key), lift = new Map([...met].map(([k, all]): [string, V] => { const look = unit(all.reduce((a, { out }) => plus(a, out), [0, 0, 0] as V)), d = plus(look, [0, 0, -way], 4 * max(0, -way * look[2])), lean = min(...all.map(({ out }) => out[0] * d[0] + out[1] * d[1] + out[2] * d[2])); return [k, mul(d, off / max(.5, lean))]; }));
    // where a place is on the strip: along it and across it
    const spot = ([a, b]: V): [number, number] => { a = a * s - x; let u = .5, v = .5; for (let i = 0; i < 12; i++) { const X = lx(u) + (hx(u) - lx(u)) * v - a, Z = lz(u) + (hz(u) - lz(u)) * v - b, e = 1e-4, w = min(1 - e, max(e, u)), au = (lx(w + e) - lx(w - e)) / (2 * e) * (1 - v) + (hx(w + e) - hx(w - e)) / (2 * e) * v, bu = (lz(w + e) - lz(w - e)) / (2 * e) * (1 - v) + (hz(w + e) - hz(w - e)) / (2 * e) * v, av = hx(u) - lx(u), bv = hz(u) - lz(u), d = au * bv - av * bu || 1; u = min(1, max(0, u - (X * bv - Z * av) / d)); v = min(1, max(0, v - (Z * au - X * bu) / d)); } return [u, v]; };
    p.patch(name, m, cut.map(q => ({ at: plus(q.at, lift.get(key(q))!), out: q.out })), uv ? q => uv(q, ...spot(q)) : undefined);
  }
}
export { axes, Y };
/** A sheet with an outline seen from the side, [ahead, up], bent as `aside` says and closed at its edges: a side panel. The outline goes round a middle from which all of it can be seen; its corners come out rounded. */
export function panel(p: Press, name: string, m: string, outline: number[][], aside: (ahead: number, up: number) => number, thick = .014, sided?: (s: number) => UV, { inside = m, corner = .3, only = sides } = {}) {
  const N = outline.length, my = outline.reduce((a, q) => a + q[0], 0) / N, mz = outline.reduce((a, q) => a + q[1], 0) / N, k = p.count(5, 2, 1);
  const ring = outline.flatMap((q, i) => { const a = outline[(i + N - 1) % N], b = outline[(i + 1) % N]; return steps(k).map(t => { const s = 1 - t, w = [q[0] + (a[0] - q[0]) * corner, q[1] + (a[1] - q[1]) * corner], v = [q[0] + (b[0] - q[0]) * corner, q[1] + (b[1] - q[1]) * corner]; return [s * s * w[0] + 2 * s * t * q[0] + t * t * v[0], s * s * w[1] + 2 * s * t * q[1] + t * t * v[1]]; }); }); ring.push(ring[0]);
  const idx = ring.map((_, i) => i), rows = p.lod === 2 ? [1, .5, .001] : p.lod ? [1, .97, .75, .5, .25, .001] : [1, .985, .96, .85, .7, .55, .4, .25, .12, .001];
  for (const s of only) {
    const at = (i: number, r: number, d = 0): V => { const y = my + (ring[i][0] - my) * r, z = mz + (ring[i][1] - mz) * r; return c(s * (aside(y, z) - d - (r > .99 ? thick * .3 : 0)), y, z); };
    const out = (f: number) => (i: number, r: number): V => { const y = my + (ring[i][0] - my) * r, z = mz + (ring[i][1] - mz) * r, e = .004, u = (aside(y + e, z) - aside(y - e, z)) / (2 * e), w = (aside(y, z + e) - aside(y, z - e)) / (2 * e); return unit([f * s, -f * w, f * u]); };
    p.skin(name, m, idx, rows, (i, r) => at(i, r), out(1), plain(m, sided?.(s)), 1, true); p.skin(name, inside, idx, rows, (i, r) => at(i, r, thick), out(-1), plain(inside, inside === m ? sided?.(s) : undefined), 1, true);
    p.skin(name, m, idx, [0, thick * .7], (i, d) => { const q = at(i, 1); return [q[0] - s * d, q[1], q[2]]; }, (i) => unit([0, ring[i][1] - mz, -(ring[i][0] - my)]), plain(m, sided?.(s)), 1, true);
  }
}
/** A louvred vent following a curved fairing. A dark reveal below the raised leading lip. */
export function louvre(p: Press, s: number, aside: (ahead: number, up: number) => number, from: number[], to: number[], width: number, lip = bright) {
  if (p.lod === 2) return;
  const y = to[0] - from[0], z = to[1] - from[1], half = width / (2 * hypot(y, z));
  const at = (u: number, t: number, depth: number) => {
    const v = t * half * (.78 + .22 * sin(PI * u)), a = from[0] + u * y - v * z, h = from[1] + u * z + v * y;
    return c(s * (aside(a, h) + depth), a, h);
  };
  const n = p.count(8, 4, 1), normal = mul(X, s);
  p.skin(body, 'soot', n, [-1, 1], (u, t) => at(u, t, .003), normal);
  p.skin(body, lip, n, [0, .25, 1], (u, t) => at(u, .66 + t * .4, .009 - .009 * t * t),
    (_, t) => unit([s, t * y * 12, t * z * 12]));
  if (!p.lod) p.skin(body, dark, n, [0, 1], (u, v) => at(u, .66, .003 + .006 * v), [s * .1, -y, -z]);
}

/** A dashboard of today: one flat screen that shows two dials. Its middle, how far it leans back, how wide. */
export function tablet(p: Press, at: V, tilt: number, wide: number, name = body) {
  const frame = axes(-tilt), [, up, out] = frame, high = wide / 2; p.box(name, 'soot', plus(at, out, -.009), [wide + .016, high + .018, .018], p.lod === 2 ? 0 : .006, undefined, [X, up, out]);
  p.skin(name, 'dash', 1, 1, (u, v) => plus(plus(plus(at, out, .0006), X, wide * (u - .5)), up, high * (.5 - v)), out, (_, u, v) => [u, .5 * v]);
  for (const s of sides) { const a = plus(plus(at, X, s * wide / 4), out, .001), hand = s < 0 ? 'needle_rpm' : 'needle_speed'; pointer(p, hand, a, high / 2, frame); }
}
/** A pad laid on a hull: from how far back to how far ahead, half its width there, how far it stands up. */
export function pad(p: Press, name: string, m: string, { wide, top, belt, nt = 2.6 }: Hull, from: number, to: number, half: Line, lift = .004, uv?: UV) {
  const high = (y: number, x: number) => belt(y) + (top(y) - belt(y)) * (1 - min(1, abs(x) / wide(y)) ** nt) ** (1 / nt), e = .004;
  p.skin(name, m, steps(p.count(12, 7, 2), -1, 1), steps(p.count(20, 10, 4), from, to), (u, y) => c(u * half(y), y, high(y, u * half(y)) + lift * (1 - u ** 6)), (u, y) => { const x = u * half(y); return unit([-(high(y, x + e) - high(y, x - e)) / (2 * e), 1, (high(y + e, x) - high(y - e, x)) / (2 * e)]); }, uv);
}
