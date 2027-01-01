/**
 * Stickers on a car. They are drawn once, when the car is painted, into a picture in the car's own texture space that `paint` in carmodel.ts lays between the colours
 * and the lettering: driving costs nothing, and dirt, dents and reflections come by themselves.
 */
import type { WrapId } from '../contracts.ts';
import { EYE, HERO, LONG, OUTLINE, SCATTERED, SHEET, isScattered, sheet, type Draw, type RGB, type Scattered, type Tone } from '../shared/stickers.ts';
import type { Device, Mesh, Program, Tex } from './gl.ts';
import type { Node, Part } from './glb.ts';
import { HEAD } from './glsl.ts';

// ------------------------------------------------------------------------------------------------ where they go

/** a place for one sticker: its middle, the way the panel faces, which way is up, how wide (metres) */
export interface Spot { at: RGB; out: RGB; up: RGB; size: number }
/** the giants of a set (bonnet, roof, rear sides, tail), the few between them, and the sponsors' signs that had to come off for a giant: boxes in the car's own texture space, from and to */
export interface Places { heroes: Spot[]; spots: Spot[]; off: [number, number, number, number][] }
/** the painted body: where it begins and ends (z), half its width, how high the front wings are over the wheel; the places a set gets on it, for the shark those of its eyes */
export interface Body { nose: number; tail: number; half: number; wing: number; places(set: Scattered | 'shark'): Places }

const CELL = 0.02;
/** the car seen from five sides: across, up, towards the one who looks (axis, and which way) */
const VIEWS = [[2, 1, 0, -1], [2, 1, 0, 1], [0, 2, 1, 1], [0, 1, 2, -1], [0, 1, 2, 1]] as const;
/** where the chase camera is, seen from the tail: what lies towards it is what the player looks at all day */
const CHASE: RGB = [0, 0.36, 0.93];
/** and from where a child looks at the car in front of it */
const AHEAD: RGB = [0, 0.36, -0.93];
const hash = (n: number) => { let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); x = Math.imul(x ^ x >>> 13, 0xc2b2ae35); return ((x ^ x >>> 16) >>> 0) / 2 ** 32; };
const unit = (v: number[]): RGB => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const dot = (a: readonly number[], b: readonly number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: readonly number[], b: readonly number[]): RGB => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const reflected = (v: RGB): RGB => [-v[0], v[1], v[2]], apart = (a: RGB, b: RGB) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** the digits of a start number, `more` times as large */
export const onPlate = (plates: readonly { u: number; v: number; width: number; height: number; angle: number }[], u: number, v: number, more = 1): boolean => plates.some(q => { const c = Math.cos(q.angle), s = Math.sin(q.angle), x = u - q.u, y = v - q.v; return Math.abs(c * x + s * y) < q.width * 0.5 * more && Math.abs(c * y - s * x) < q.height * 0.5 * more; });

/** what one sees of the car from one side: how near, which way it faces, and what it is: 0 free paint, 1 lettering, 2 a start number with the panel it stands on, -1 no paint */
interface View { W: number; H: number; axes: (typeof VIEWS)[number]; depth: Float32Array; face: Float32Array; kind: Int8Array; /** 1 where the paint makes a step: a scoop, a lip */ step: Uint8Array; /** and where it has a fold: a scoop's flank, a haunch */ fold: Uint8Array; /** which sign is here, and the cells of each */ sign: Int16Array; signs: number[][]; print: Float32Array }
function look(corners: { p: Part; at: Float32Array; wing: boolean }[], lo: number[], hi: number[], axes: View['axes'], taken: (u: number, v: number) => number): View {
  const [a, b, c, way] = axes, W = Math.ceil((hi[a] - lo[a]) / CELL), H = Math.ceil((hi[b] - lo[b]) / CELL), depth = new Float32Array(W * H).fill(-99), face = new Float32Array(W * H * 3), print = new Float32Array(W * H * 2), kind = new Int8Array(W * H).fill(-1);
  for (const { p, at, wing } of corners) if (!wing || b !== 2) for (let i = 0; i < p.index.length; i += 3) {
    const [i0, i1, i2] = [p.index[i], p.index[i + 1], p.index[i + 2]], x0 = (at[i0 * 3 + a] - lo[a]) / CELL, y0 = (at[i0 * 3 + b] - lo[b]) / CELL, x1 = (at[i1 * 3 + a] - lo[a]) / CELL - x0, y1 = (at[i1 * 3 + b] - lo[b]) / CELL - y0, x2 = (at[i2 * 3 + a] - lo[a]) / CELL - x0, y2 = (at[i2 * 3 + b] - lo[b]) / CELL - y0, area = x1 * y2 - x2 * y1; if (Math.abs(area) < 1e-6) continue;
    const left = Math.max(0, Math.ceil(x0 + Math.min(0, x1, x2) - 0.5)), right = Math.min(W - 1, Math.floor(x0 + Math.max(0, x1, x2) - 0.5)), low = Math.max(0, Math.ceil(y0 + Math.min(0, y1, y2) - 0.5)), high = Math.min(H - 1, Math.floor(y0 + Math.max(0, y1, y2) - 0.5)), z0 = at[i0 * 3 + c], z1 = at[i1 * 3 + c] - z0, z2 = at[i2 * 3 + c] - z0, u = p.material === 'paint' ? p.uv : null, none = /^lamp_/.test(p.material) ? -2 : -1; let N: RGB | null = null;
    for (let r = low; r <= high; r++) for (let q = left; q <= right; q++) {
      const s = ((q + 0.5 - x0) * y2 - x2 * (r + 0.5 - y0)) / area, t = (x1 * (r + 0.5 - y0) - (q + 0.5 - x0) * y1) / area; if (s < 0 || t < 0 || s + t > 1) continue;
      const d = way * (z0 + z1 * s + z2 * t), o = r * W + q; if (d <= depth[o]) continue; depth[o] = d;
      if (!N) { const e = (j: number, k: number) => at[j * 3 + k] - at[i0 * 3 + k]; N = unit(cross([e(i1, 0), e(i1, 1), e(i1, 2)], [e(i2, 0), e(i2, 1), e(i2, 2)])); if (N[c] * way < 0) N = [-N[0], -N[1], -N[2]]; }
      for (let k = 0; k < 3; k++) face[o * 3 + k] = N[k]; kind[o] = u ? 0 : none; if (u) for (let k = 0; k < 2; k++) print[o * 2 + k] = u[i0 * 2 + k] + (u[i1 * 2 + k] - u[i0 * 2 + k]) * s + (u[i2 * 2 + k] - u[i0 * 2 + k]) * t;
    }
  }
  // from above one looks through the rear wing: whoever drives behind it sees the boot lid under it. Only where its feet stand is no room
  if (b === 2) for (const { p, at, wing } of corners) if (wing) for (let i = 0; i < p.index.length; i++) { const k = p.index[i] * 3, n = p.index[i % 3 < 2 ? i + 1 : i - 2] * 3; for (let t = 0; t < 1; t += 0.1) { const P = [0, 1, 2].map(m => at[k + m] + (at[n + m] - at[k + m]) * t), q = Math.floor((P[a] - lo[a]) / CELL), o = Math.floor((P[b] - lo[b]) / CELL) * W + q; if (q > 0 && q < W - 1 && o >= W && o < W * H - W && P[c] < depth[o] + 0.08) for (const j of [-W, 0, W]) for (let m = -1; m < 2; m++) kind[o + j + m] = -1; } }
  // the panel of a number is printed like the lettering: all of it that hangs together with the digits belongs to them
  const panel: number[] = []; for (let o = 0; o < W * H; o++) if (!kind[o] && (kind[o] = taken(print[o * 2], print[o * 2 + 1])) === 2) panel.push(o);
  for (let i = 0; i < panel.length; i++) for (const k of [-1, 1, -W, W]) { const o = panel[i] + k; if (kind[o] === 1) { kind[o] = 2; panel.push(o); } }
  const step = new Uint8Array(W * H), sign = new Int16Array(W * H).fill(-1), signs: number[][] = [];
  // a step is a jump of 3.5 cm and more, at least 12 cm long: the simple shape has shorter ones where there is none
  for (const [next, along, m, A, B] of [[1, W, a, W, H], [W, 1, b, H, W]] as const) for (let p = 0; p < A - 1; p++) for (let q = 0, run = 0; q <= B; q++) {
    const o = p * next + q * along, k = o + next, slope = q < B && kind[o] >= 0 && kind[k] >= 0 ? -(face[o * 3 + m] / face[o * 3 + c] + face[k * 3 + m] / face[k * 3 + c]) / 2 * way * CELL : NaN;
    if (Math.abs(depth[k] - depth[o] - slope) > 0.034 + Math.abs(slope) * 0.6) { run++; continue; } if (run > 5) for (let n = 1; n <= run; n++) for (let t = -1; t < 3; t++) step[Math.min(W * H - 1, Math.max(0, o - n * along + t * next))] = 1; run = 0; }
  const even = face.slice(); for (let r = 1; r < H - 1; r++) for (let q = 1; q < W - 1; q++) { const o = r * W + q; if (kind[o] >= 0) for (let m = 0; m < 3; m++) { let sum = 0; for (const i of [-W, 0, W]) for (let j = -1; j < 2; j++) sum += kind[o + i + j] < 0 ? face[o * 3 + m] : face[(o + i + j) * 3 + m]; even[o * 3 + m] = sum / 9; } } // a rib a finger wide does not stop a sticker
  for (let o = 0; o < W * H; o++) if (kind[o] === 1 && sign[o] < 0) { // letters in one line are one sign, also those that stand well apart
    const list = [o]; sign[o] = signs.length; for (let i = 0; i < list.length; i++) for (let j = -2; j <= 2; j++) for (let m = -5; m <= 5; m++) { const k = list[i] + j * W + m; if (k >= 0 && k < W * H && kind[k] === 1 && sign[k] < 0 && Math.abs(k % W - list[i] % W) < 6 /* not round the end of a row */ && Math.abs(depth[k] - depth[list[i]]) < 0.2) { sign[k] = signs.length; list.push(k); } } signs.push(list.sort((x, y) => x - y)); }
  // a fold bends within 8 cm and does not come back: a scoop's flank does, a rib or a round bonnet does not
  const fold = new Uint8Array(W * H); for (let r = 6; r < H - 6; r++) for (let q = 6; q < W - 6; q++) { const o = r * W + q; if (kind[o] < 0) continue; for (const [k, m] of [[1, a], [W, b]] as const) {
    const n = (o - 2 * k) * 3, e = (o + 2 * k) * 3, one = o - 6 * k, two = o + 6 * k; if (kind[n / 3] < 0 || kind[e / 3] < 0 || even[n] * even[e] + even[n + 1] * even[e + 1] + even[n + 2] * even[e + 2] > 0.94) continue;
    if (kind[one] < 0 || kind[two] < 0 || Math.abs(depth[two] - depth[one] + even[one * 3 + m] / even[one * 3 + c] * way * 12 * CELL) > 0.025) fold[o] = 1; } }
  return { W, H, axes, depth, face: even, kind, step, fold, sign, signs, print };
}
/** points all over a sticker, a sixteenth apart and closer, in parts of its width: to the right and up; its white edge may be nibbled at */
const points = (rows: (typeof OUTLINE)[Scattered]) => Array.from({ length: 21 }, (_, i) => i / 2).flatMap(k => {
  const one = rows[Math.floor(k)], two = rows[Math.ceil(k)]; if (!one || !two) return []; const l = (one[0] + two[0]) / 2 + 5, w = Math.max(1, (one[1] + two[1]) / 2 - 5 - l), n = Math.ceil(w / 13); return Array.from({ length: n + 1 }, (_, i): [number, number] => [(l + w * i / n) / 218, (100 - 20 * k) / 218]);
}).sort((p, q) => Math.hypot(...q) - Math.hypot(...p)); // what is wrong shows at the rim first
const DISC = Array.from({ length: 11 }, (_, k): [number, number] => { const x = Math.sqrt(108 ** 2 - (100 - 20 * k) ** 2); return [-x, x]; });

/**
 * Looks at the simplest shape from five sides and finds places for stickers the way a sign writer would: first one giant each for the bonnet, the roof, both rear sides
 * and the tail, as large as its outline finds smooth paint for, then a few in pairs between them. The same car always gets the same places. `taken`: 2 = the digits of
 * a start number, no sticker may touch them or their panel; 1 = lettering.
 */
export function measure(nodes: Node[], taken: (u: number, v: number) => number): Body {
  const outside = nodes.filter(n => !/interior|crew|steering|hands|needle/.test(n.name)), lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const n of outside) if (!/mirror/.test(n.name)) for (const p of n.parts) if (p.material === 'paint') for (let i = 0; i < p.position.length; i++) { const k = i % 3, v = p.position[i] + n.translation[k]; lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); }
  // With a sidecar the front wheel is off centre. A good place on the bike
  // says nothing about the panel on the other side, so find each separately.
  const wheel = (name: string) => outside.find(n => n.name === name)?.translation;
  const left = wheel('wheel_FL'), right = wheel('wheel_FR');
  const paired = !left || !right || Math.abs(left[0] + right[0]) < .1;
  const front = left?.[2] ?? lo[2] + .87, rear = wheel('wheel_RL')?.[2] ?? hi[2] - .95;
  const corners = outside.flatMap(n => n.parts.map(p => ({ p, at: p.position.map((v, i) => v + n.translation[i % 3]), wing: n.name === 'wing' }))), views = VIEWS.map(axes => look(corners, lo, hi, axes, taken));
  let wing = 0;
  const { W, H, depth, kind } = views[0], axle = Math.floor((front - lo[2]) / CELL);
  if (axle >= 0 && axle < W) for (let r = 0; r < H; r++) {
    const cell = r * W + axle;
    if (kind[cell] >= 0 && depth[cell] > hi[0] * .72) wing = lo[1] + r * CELL;
  }
  // On an open frame there can be no wing above the tyre. Flames and
  // teeth still need a height to scale the artwork by.
  if (wing <= 0) wing = (lo[1] + hi[1]) * .5;
  const middleOf = (view: number, o: number): RGB => { const { W, depth, axes: [a, b, c, way] } = views[view], at: RGB = [0, 0, 0]; at[a] = lo[a] + (o % W + 0.5) * CELL; at[b] = lo[b] + (Math.floor(o / W) + 0.5) * CELL; at[c] = depth[o] * way; return at; };
  // on the bonnet they stand upright for whoever is in front of the car, on roof and boot for whoever comes from behind
  const upright = (at: RGB, out: RGB, flat = out[1] > 0.72): RGB => { const want = flat ? [0, 0, at[2] < front + 0.7 ? 1 : -1] : [0, 1, 0], k = dot(want, out); return unit([want[0] - out[0] * k, want[1] - out[1] * k, want[2] - out[2] * k]); };

  /** what is under this point of a sticker that faces `out`: 0 paint, 1 lettering, 2 a start number, -1 a gap, an edge or no paint at all, -2 a fold, -3 a lamp or something else that stands on the paint, -4 a step, which one sees from everywhere */
  const under = (view: number, P: RGB, out: RGB, deep: number, smooth: boolean) => {
    const { W, H, axes: [a, b, c, way], depth, face, kind, step, fold } = views[view], q = Math.floor((P[a] - lo[a]) / CELL), r = Math.floor((P[b] - lo[b]) / CELL), k = r * W + q; if (q < 0 || r < 0 || q >= W || r >= H) return -1; if (kind[k] === 2) return 2;
    const over = (depth[k] - way * P[c]) * Math.abs(out[c]); return step[k] ? -4 : kind[k] < 0 && (over > 0.03 || over > -0.02 && kind[k] === -2) && over < 0.3 ? -3 : kind[k] < 0 || Math.abs(over) > deep || face[k * 3] * out[0] + face[k * 3 + 1] * out[1] + face[k * 3 + 2] * out[2] < 0.78 ? -1 : smooth && fold[k] ? -2 : kind[k];
  };
  type Lie = { at: RGB; out: RGB; up: RGB; pair: boolean; over: [view: number, sign: number][] };
  /** a sticker with its middle over this cell, when all of it lies on smooth paint, and its reflection does so, too, if there is to be a pair. `signs`: a sponsor may have to make room. `smooth`: no fold either; whoever looks along the panel sees every one */
  const lie = (view: number, o: number, size: number, shape: readonly (readonly [number, number])[], { signs = false, miss = 0.03, smooth = (_out: RGB): boolean => false, stand = false } = {}): Lie | null => {
    const v = views[view], { W, H, axes: [a, b, c, way], depth, face, kind, step } = v, q = o % W, r = Math.floor(o / W), far = Math.max(1, Math.round(size * 0.12 / CELL)), sum = [0, 0, 0]; let deep = 0, across = 0, along = 0, many = 0;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const x = q + i * far, y = r + j * far, k = y * W + x; if (x < 0 || y < 0 || x >= W || y >= H || kind[k] < 0 || step[k] || face[k * 3 + c] * way < 0.5) continue; for (let m = 0; m < 3; m++) sum[m] += face[k * 3 + m]; deep += depth[k]; across += i * far; along += j * far; many++; }
    if (many < 13) return null; const out = unit(sum), at = middleOf(view, o); at[c] = (deep + (out[a] * across + out[b] * along) / out[c] * way * CELL) / many * way;
    const middle = paired && view > 1 && Math.abs(at[0]) < CELL, pair = paired && !middle; if (middle) { at[0] = 0; out.splice(0, 3, ...unit([0, out[1], out[2]])); }
    const up = stand ? upright(at, out, false) : upright(at, out), right = cross(up, out), other = view < 2 ? 1 - view : view, away = reflected(out), touched = new Map<string, [number, number]>(), most = Math.max(0.045, size * 0.12), even = smooth(out), P: RGB = [0, 0, 0]; let left = Math.floor(shape.length * miss), bent = Math.floor(shape.length * 0.08);
    for (const [x, y] of shape) {
      for (let m = 0; m < 3; m++) P[m] = at[m] + (right[m] * x + up[m] * y) * size; const here = under(view, P, out, most, even), Q = pair ? reflected(P) : P, there = pair ? under(other, Q, away, most, even) : 0;
      if (here > 1 || there > 1 || !signs && (here > 0 || there > 0)) return null; const least = Math.min(here, there); if (stand && least === -3) return null; if (least === -2) bent--; else if (least < 0) left += least; if (left < 0 || bent < 0) return null;
      for (const [w, p] of [[here > 0 ? view : -1, P], [there > 0 ? other : -1, Q]] as const) if (w >= 0) { const n = views[w].sign[Math.floor((p[b] - lo[b]) / CELL) * W + Math.floor((p[a] - lo[a]) / CELL)]; touched.set(`${w} ${n}`, [w, n]); }
    }
    return { at, out, up, pair, over: [...touched.values()] };
  };
  /** how much of it somebody in front of the car sees over scoops and lamps */
  const ahead = (() => { const { W, H, depth } = views[2], hidden = new Uint8Array(W * H); for (let q = 0; q < W; q++) for (let r = 0, top = -9; r < H; r++) { const o = r * W + q; top = Math.max(top - 0.35 * CELL, depth[o]); if (top > depth[o] + 0.015) hidden[o] = 1; } return hidden; })();
  const shown = ({ at, out, up }: Lie, size: number, shape: readonly (readonly [number, number])[]) => { const right = cross(up, out), W = views[2].W; let free = 0; for (const [x, y] of shape) free += 1 - (ahead[Math.floor((at[2] + (right[2] * x + up[2] * y) * size - lo[2]) / CELL) * W + Math.floor((at[0] + (right[0] * x + up[0] * y) * size - lo[0]) / CELL)] ?? 0); return (free / shape.length) ** 2; };
  const put = (list: Spot[], { at, out, up, pair }: Omit<Lie, 'over'>, size: number) => { list.push({ at, out, up, size }); if (pair) list.push({ at: reflected(at), out: reflected(out), up: reflected(up), size }); };

  /** the signs under a sticker come off */
  const clear = ({ over }: Pick<Lie, 'over'>, wide: number, off: Places['off']) => {
    for (const [w, n] of over) { const { signs, print, W } = views[w], cells = signs[n], from = cells[0], long = Math.floor((cells[cells.length - 1] - from) / W), xs = cells.map(k => k % W), across = Math.max(...xs) - Math.min(...xs); if (Math.max(long, across) * CELL > wide && Math.min(long, across) * CELL < wide * 0.12) continue; // a stripe goes on under it
      const boxes: Places['off'] = []; // one for each patch of the texture the sign runs over: a single one round all of them would take other signs along
      for (const k of cells) { let q: Places['off'][number] = [print[k * 2] - 0.006, print[k * 2 + 1] - 0.006, print[k * 2] + 0.006, print[k * 2 + 1] + 0.006]; for (let i = boxes.length; i--;) { const o = boxes[i]; if (o[0] < q[2] + 0.015 && o[2] > q[0] - 0.015 && o[1] < q[3] + 0.015 && o[3] > q[1] - 0.015) { q = [Math.min(o[0], q[0]), Math.min(o[1], q[1]), Math.max(o[2], q[2]), Math.max(o[3], q[3])]; boxes.splice(i, 1); } } boxes.push(q); }
      for (const q of boxes) if (!off.some(o => o[0] <= q[0] + 0.004 && o[1] <= q[1] + 0.004 && o[2] >= q[2] - 0.004 && o[3] >= q[3] - 0.004)) off.push(q); }
  };

  // Try smaller prints only when necessary. All sets use the same gaps in the lettering.
  const round = points(DISC), seen = new Map<number, Lie[]>();
  const gaps = (size: number) => {
    const old = seen.get(size);
    if (old) return old;
    const list: Lie[] = [];
    for (const view of paired ? [1, 2, 3, 4] : [0, 1, 2, 3, 4]) {
      const { W, H, kind } = views[view];
      for (let r = 1; r < H; r += 3) for (let q = 1; q < W; q += 3) {
        const o = r * W + q;
        if (kind[o] || paired && view > 1 && lo[0] + q * CELL < size * .55) continue;
        const s = lie(view, o, size, round, { smooth: out => out[1] > .7 });
        if (s) list.push(s);
      }
    }
    seen.set(size, list);
    return list;
  };
  const high = lo[1] + (hi[1] - lo[1]) * 0.8, known = new Map<Scattered | 'shark', Places>();
  // On the bike and sidecar the two eyes need different pieces of paint.
  const eyes = (): Places => {
    const heroes: Spot[] = [], off: Places['off'] = [], lid = points(EYE);
    const place = (side: number) => {
      let eye: Lie | null = null, wide = 0;
      const x = .94 * (side > 0 ? hi[0] : lo[0]);
      // Round wings can take a little bend. Only a very narrow mudguard needs a smaller eye further back.
      for (const [miss, min, back] of [[.10, .28, 0], [.22, .28, 0], [.13, .145, .45]]) {
        if (wide > .44 || back && eye) break;
        let least = 9;
        for (const view of [side > 0 ? 1 : 0, 2]) {
          const { W, H, kind } = views[view];
          for (let r = 1; r < H; r += 3) for (let q = view < 2 || side < 0 ? 1 : W >> 1; q < W; q += 3) {
            const o = r * W + q;
            if (kind[o]) continue;
            const at = middleOf(view, o);
            if (at[2] > Math.min(-.05, Math.max(front, lo[2]) + back) || !paired && at[0] * side < .07) continue;
            for (let size = .49; size > min; size -= .04) {
              const s = lie(view, o, size, lid, { miss, stand: true, signs: true });
              if (!s) continue;
              if ((!paired || s.pair) && s.out[1] < .96) {
                const d = Math.hypot((s.at[0] - x) * 1.6, (s.at[1] - wing + .05) * 1.6, s.at[2] - front + .5)
                  + Math.max(0, .6 - side * s.out[0]) * .8 + (.49 - size) * 1.5 + s.over.length * .12;
                if (d < least) { least = d; eye = s; wide = size; }
              }
              break;
            }
          }
        }
      }
      if (eye) { put(heroes, eye, wide); clear(eye, wide, off); }
    };
    place(1);
    if (!paired) place(-1);
    // and nobody advertises between its teeth
    const over: Lie['over'] = []; for (const w of [0, 1, 3]) views[w].signs.forEach((cells, n) => { const at = middleOf(w, cells[cells.length >> 1]); if (at[2] < front && at[1] < wing * 0.85) over.push([w, n]); }); clear({ over }, 0.45, off);
    return { heroes, spots: [], off };
  };
  const places = (set: Scattered | 'shark'): Places => {
    const old = known.get(set); if (old) return old; if (set === 'shark') { known.set(set, eyes()); return known.get(set)!; } const shape = points(OUTLINE[set]), heroes: Spot[] = [], spots: Spot[] = [], off: Places['off'] = [], near = (at: RGB) => { let d = 9; for (const list of [heroes, spots]) for (const s of list) d = Math.min(d, apart(s.at, at) - s.size / 2); return d; };
    /** the largest one these cells have room for. `two`: a pair beside the middle will do as well */
    const giant = (from: number[], most: number, least: number, here: (z: number, y: number) => boolean, { signs = false, centre = false, two = false, miss = 0.03, smooth = (_out: RGB): boolean => false, worth = (_s: Lie, _size: number) => 1 }) => {
      let best: Lie | null = null, wide = 0, top = 0;
      for (const view of from) { const { W, H, kind } = views[view], middle = Math.round(-lo[0] / CELL - 0.5);
        for (let r = 1; r < H; r += 2) for (let q = !paired || view < 2 ? 1 : middle; q < (!paired || view < 2 || two ? W : middle + 1); q += 2) {
          const o = r * W + q, cell = middleOf(view, o), beside = paired && view > 1 && q !== middle; if (kind[o] < 0 || kind[o] > 1 || centre && kind[o] !== 0 || !here(cell[2], cell[1])) continue;
          for (let size = most; size >= least && size > top; size -= 0.04) { if (beside && cell[0] < size * 0.56 || near(cell) < size / 2) continue; const s = lie(view, o, size, shape, { signs, miss, smooth }); if (!s) continue; const far = size * worth(s, size); if (far > top) { top = far; best = s; wide = size; } } } }
      if (!best) return 0; put(heroes, best, wide);
      clear(best, wide, off);
      return wide;
    };
    const bonnet = (miss: number) => giant([2], 1.04, 0.4, z => z < front + 0.7, { signs: true, miss, smooth: () => true, worth: (s, size) => shown(s, size, shape) * Math.max(0, dot(s.out, AHEAD)) * (1 - 0.1 * Math.abs(s.at[2] - front + 0.2)) });
    if (!bonnet(0.015)) bonnet(0.08); // a bonnet full of louvres: over the line between two panels then
    giant([2], 1, 0.24, (z, y) => z > front + 0.7 && z < rear && y > high, { signs: true });
    const flank = (least: number, miss: number, from = -0.6, signs = false, centre = false) => giant([1], 0.8, least, z => z > from, { miss, signs, centre, worth: s => (s.at[2] > 0.6 ? 1 : 0.7) });
    // the shield of Dust Run has words on it: no edge may take a letter, and rather than be tiny it takes a sponsor's place
    if (set !== 'dust' || !flank(0.5, 0, 0.22) && !flank(0.5, 0, 0.22, true) && !flank(0.4, 0, 0.22) && !flank(0.28, 0)) {
      // If there is no clear patch, let the rim of a sticker displace a sign.
      if (!flank(.28, .06)) flank(.24, .06, -.6, true, true);
    }
    const tail = (from: number[], least: number) => giant(from, 0.88, least, z => z > rear + 0.2, { signs: true, two: true, smooth: out => dot(out, CHASE) < 0.7, worth: s => Math.sqrt(Math.max(0, dot(s.out, CHASE))) });
    if (tail([4], 0.24) < 0.46) tail([2], 0.34); // where there was only room for small ones the boot lid gets another
    if (!paired) giant([0], .56, .2, () => true, { signs: true, miss: .04 });
    // A tractor or a kart may have only two narrow mudguards.
    if (!heroes.length && !giant([1], .4, .16, () => true, { signs: true, miss: .06 }))
      giant([2, 4, 3], .4, .16, () => true, { signs: true, two: true, miss: .06 });
    let n = 0;
    const scatter = (size: number, count: number, room: number) => {
      if (count <= 0) return;
      const choices = gaps(size);
      for (let i = 0; i < count; i++) {
        let best: Lie | null = null, most = 0;
        for (let j = 0; j < choices.length; j++) {
          const s = choices[j], free = near(s.at) - size / 2;
          if (free < room) continue;
          const far = Math.min(free, .5) * (.6 + .8 * Math.max(0, dot(s.out, CHASE))) + hash(n * 7919 + j) * .08;
          if (far > most) { most = far; best = s; }
        }
        if (!best) break;
        const { up, out } = best, turn = (hash(n++ * 31 + 5) * 2 - 1) * .35, right = cross(up, out);
        put(spots, { ...best, up: unit([0, 1, 2].map(m => up[m] * Math.cos(turn) + right[m] * Math.sin(turn))) }, size);
      }
    };
    scatter(.30, 3, .08);
    scatter(.20, 4, .10);
    scatter(.16, 6 - n, .08);
    scatter(.12, (paired ? 3 : 6) - n, .04);
    const found = { heroes, spots, off }; known.set(set, found); return found;
  };
  return { nose: lo[2], tail: hi[2], half: hi[0], wing, places };
}
/** which of `many` pictures goes where: never the same one twice side by side, and not the one that is the giant (`hero`) */
export function deal(spots: Spot[], many: number, hero: number): number[] {
  const out: number[] = [], used = new Array<number>(many).fill(0);
  spots.forEach((s, i) => { let best = 0, most = -1e9; for (let p = 0; p < many; p++) { if (p === hero) continue; let near = 1.2; for (let k = 0; k < i; k++) if (out[k] === p) near = Math.min(near, apart(s.at, spots[k].at)); const q = near - used[p] * 0.12 + hash(i * 53 + p) * 0.1; if (q > most) { most = q; best = p; } } out.push(best); used[best]++; });
  return out;
}

// ------------------------------------------------------------------------------------------------ on it goes

const MOST = 24, PARTS = 48;
const VERTEX = `${HEAD}layout(location = 0) in vec3 aPosition; layout(location = 1) in vec3 aNormal; layout(location = 3) in vec2 aUv; layout(location = 5) in uvec4 aExtra; uniform vec4 uRest[${PARTS}]; uniform int uPaint; out vec3 vAt, vOut;
void main() { vAt = aPosition + uRest[min(int(aExtra.x), ${PARTS - 1})].xyz; vOut = aNormal; gl_Position = int(aExtra.y) == uPaint ? vec4(aUv * 2.0 - 1.0, 0.0, 1.0) : vec4(2.0, 2.0, 0.0, 1.0); }`;
/** `uSet`: the place of a set in WRAPS */
const FRAGMENT = `${HEAD}in vec3 vAt, vOut; layout(location = 0) out vec4 o; uniform int uSet, uSpots, uAgain; uniform sampler2D uSheet; uniform vec4 uSpot[${MOST * 3}], uBody, uWheel, uCell; uniform vec3 uA, uB, uC, uShine;
float edge; // half a pixel of the car's texture, metres
float over(float d) { return smoothstep(-edge, edge, d); }
float band(float x, float a, float b) { return over(x - a) * over(b - x); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
vec3 ink(float r, float g, float b) { return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }
void main() {
  vec3 p = vAt, n = normalize(vOut), a = abs(n), c = uA; float cover = 0.0, shine = 0.0, x = abs(p.x), nose = uBody.x, len = uBody.y - nose; edge = max(length(dFdx(p)), length(dFdy(p))) * 0.6 + 1e-5;
  /* the skin of the car laid out flat: along it, and from the sill up the flank and over to the middle */
  float along = p.z - nose, up = p.y - x + uBody.z; bool flank = a.x > 0.5 || a.y < 0.55 && a.z < 0.7;
  if (uSet == 1) { /* two wide stripes from nose to tail, each with a thin line beside it, and one low on the flank */
    cover = 1.0; shine = uShine.x; float wide = band(x, 0.07, 0.31), thin = max(band(x, 0.335, 0.352), flank ? band(p.y, 0.372, 0.388) * step(uWheel.x, p.z) * step(p.z, uWheel.y) : 0.0);
    if (flank && x > 0.45) wide = max(wide, band(p.y, 0.285, 0.355) * step(uWheel.x, p.z) * step(p.z, uWheel.y));
    c = mix(c, uB, wide); c = mix(c, uC, thin); shine = wide > 0.5 ? uShine.y : thin > 0.5 ? uShine.z : shine;
  } else if (uSet == 2) { /* works bands: low behind the front wheel, up over the rear wing and the tail; the third is halfway back to the paint */
    cover = 1.0; shine = uShine.x; float t = clamp((along / len - 0.10) / 0.86, 0.0, 1.0), rise = t * t * (3.0 - 2.0 * t), lean = 6.0 * t * (1.0 - t) / 0.86 / len, high = uBody.w * 1.30;
    float d = (up - 0.24 - rise * high) / sqrt(1.0 + lean * lean * high * high), w = 0.105 + 0.03 * t;
    if (!flank && along < len * 0.42 && a.y > 0.5) { float s = along / 1.45; d = x - 0.10 - 0.38 * s * s; w = 0.085; } /* the same three fan out over the bonnet */
    float one = band(d, 0.0, w), two = band(d, w + 0.018, 2.0 * w + 0.018), three = band(d, 2.0 * w + 0.036, 3.0 * w + 0.036);
    c = mix(c, uB, one); c = mix(c, uC, two); c = mix(c, pow(mix(pow(uA, vec3(0.4545)), pow(uC, vec3(0.4545)), 0.58), vec3(2.2)), three); shine = one > 0.5 ? uShine.y : two > 0.5 ? uShine.z : three > 0.5 ? min(uShine.x, uShine.z) : shine;
  } else if (uSet == 3) { /* a flag in the wind: whole at the front, and square by square it flies away */
    cover = 1.0; shine = uShine.x; vec2 q = flank || a.y > 0.5 ? vec2(along, up) : vec2(p.x, p.y); q += vec2(-0.22 * q.y, 0.045 * sin(along * 3.1 + 0.6)); q /= 0.118; vec2 id = floor(q), f = abs(fract(q) - 0.5);
    float gone = clamp((id.x * 0.118 + 0.05) / len * 1.38 - 0.30, 0.0, 1.0), h = hash(id + 3.0), size = 0.5 * (1.0 - 0.55 * smoothstep(0.15, 0.9, gone)); bool odd = mod(id.x + id.y, 2.0) > 0.5;
    float on = odd && h > gone * 1.06 ? over((size - max(f.x, f.y)) * 0.118) : 0.0; bool other = hash(id + 41.0) < gone * 0.55; c = mix(c, other ? uC : uB, on); if (on > 0.5) shine = other ? uShine.z : uShine.y;
  } else if (uSet == 4) { /* tartan: two sets of threads, over two and under two */
    cover = 1.0; shine = 0.0; vec2 q = flank || a.y > 0.5 ? vec2(along, up) : vec2(p.x, p.y), t = floor(q / 0.007); bool warp = mod(t.x + t.y, 4.0) < 2.0; float fine = 1.0 - smoothstep(0.0012, 0.003, edge); vec3 two[2]; vec2 bold;
    for (int k = 0; k < 2; k++) { float s = k == 0 ? q.x : q.y; s = abs(fract(s / 0.5) - 0.5) * 0.5; /* the same from both sides of a line; few and broad, or they vanish at the distance one drives at */ float wide = band(s, 0.078, 0.188), line = over(0.025 - s); two[k] = mix(mix(mix(uA, uB, wide), uB * 0.45, band(s, 0.122, 0.144)), uC, line); bold[k] = 1.0 + 1.2 * max(wide, line); }
    c = mix((two[0] * bold.x + two[1] * bold.y) / (bold.x + bold.y), mix(two[1], two[0], warp ? 0.94 : 0.06), 0.3 + 0.35 * fine);
  } else if (uSet == 11) { /* zebra: every stripe its own way, all of them leaning back, and over the nose and the tail down to the bumper */
    cover = 1.0; float s = along + 0.24 * up + smoothstep(len - 0.45, len, along) * (0.95 - p.y + 0.35 * x) * 0.8 - smoothstep(0.45, 0.0, along) * (0.95 - p.y + 0.35 * x) * 0.8, wob = noise(vec2(s * 2.1, up * 2.6 + 4.0)) - 0.5, fine = noise(vec2(s * 6.0 + 9.0, up * 5.0)) - 0.5, r = s * 6.4 + wob * 2.6 + fine * 0.55, k = abs(fract(r) - 0.5) * 2.0, id = floor(r);
    float thick = 0.50 + 0.16 * sin(id * 2.4) + 0.20 * (noise(vec2(id * 3.7, up * 3.4)) - 0.5) - 0.42 * smoothstep(0.34, 0.12, up) * hash(vec2(id, 5.0)) - 0.26 * smoothstep(0.92, 1.25, up); float slope = max(length(vec2(dFdx(r), dFdy(r))) * 1.2, 1e-4);
    c = mix(ink(248.0, 245.0, 236.0), ink(24.0, 21.0, 20.0), smoothstep(-slope, slope, thick - k));
  } else if (uSet == 12) { /* rainbow: red at the nose, violet at the tail, every band leaning like something fast */
    cover = 1.0; float s = clamp((along + 0.32 * (up - 0.6) + 0.02) / (len + 0.10), 0.0, 0.9999) * 7.0, k = floor(s), f = fract(s), px = edge * 7.0 / len; vec3 hue[8]; hue[0] = ink(222.0, 42.0, 38.0); hue[1] = ink(246.0, 126.0, 28.0); hue[2] = ink(252.0, 204.0, 40.0); hue[3] = ink(70.0, 172.0, 70.0); hue[4] = ink(40.0, 160.0, 214.0); hue[5] = ink(48.0, 78.0, 190.0); hue[6] = ink(128.0, 58.0, 168.0); hue[7] = hue[6];
    c = mix(hue[int(k)], hue[int(k) + 1], smoothstep(1.0 - px, 1.0, f));
  } else if (uSet == 5 || uSet == 10) { /* flames and shark: a sheet that is folded round the nose */
    float k = ${LONG.wheel.toFixed(2)} / (uBody.z + uWheel.x - nose), high = 0.72 / uBody.w; vec2 q = vec2((x + along) * k, ${LONG.top.toFixed(2)} - p.y * high); bool top = a.y > 0.62 && p.y > uBody.w * 0.7;
    if (uSet == 10 && !top) { float low = over(0.355 + 0.025 * sin(along * 2.2 + 1.0) - p.y); c = ink(244.0, 243.0, 238.0); cover = low; }
    if (top) q = vec2(along, x * 0.84 / uBody.z) + vec2(0.0, 512.0 / ${LONG.perMetre.toFixed(1)}); vec2 size = vec2(${LONG.width.toFixed(1)}, ${LONG.height.toFixed(1)}) / ${LONG.perMetre.toFixed(1)}; bool there = q.x < size.x - 0.03 && q.y > (top ? 512.0 / ${LONG.perMetre.toFixed(1)} : 0.004) && q.y < (top ? size.y : 508.0 / ${LONG.perMetre.toFixed(1)}) && (!top || p.y < uBody.w * 1.5) && !(top && uSet == 10);
    if (there) { vec4 s = textureLod(uSheet, q / size, max(0.0, log2(edge * 1.6 * ${LONG.perMetre.toFixed(1)}))); c = mix(mix(c, s.rgb, s.a), s.rgb, step(cover, 0.001)); cover = max(cover, s.a); }
  }
  for (int i = 0; i < uSpots; i++) { /* stickers, each pressed on the way its panel faces, and folded into the gaps between the panels; a large one also follows a panel that curves away. A negative size: the reflection */
    vec4 at = uSpot[i * 3], r = uSpot[i * 3 + 1], u = uSpot[i * 3 + 2]; vec3 d = p - at.xyz; float size = abs(at.w); if (dot(d, d) > size * size * 2.2) continue; vec3 out1 = cross(r.xyz, u.xyz); float same = dot(n, out1), high = dot(d, out1); if (same < -0.3 && abs(high) > 0.015 /* a strip put on inside out */ || high > max(0.09, 0.12 * size) || -high > (same > 0.5 ? max(0.09, 0.44 * size) : 0.09)) continue; /* nothing on the wing above the boot lid */
    vec2 q = vec2(dot(d, r.xyz) / at.w, -dot(d, u.xyz) / size) * 0.5 + 0.5; float cells = r.w < uCell.z ? uCell.z : 1.0; /* the giant's picture is that many cells wide */ if (any(lessThan(q, vec2(0.003))) || any(greaterThan(q, vec2(0.997)))) continue;
    vec4 s = textureLod(uSheet, (q * cells + vec2(r.w, u.w)) * uCell.xy, max(0.0, log2(edge * 0.8 * uCell.w * cells / size))); c = mix(mix(c, s.rgb, s.a), s.rgb, step(cover, 0.001)); cover = max(cover, s.a); }
  if (uAgain == 1 && cover < 0.01) discard; /* nothing at all only stays where there is no car: paint widens the edges by that */
  o = vec4(c, (shine > 0.5 ? 128.0 + 127.0 * cover : 1.0 + 126.0 * cover) / 255.0);
}`;
const WRAP: { p: Program | null } = { p: null };
/** asks for the program, so that it is ready when somebody opens the page */
export const wrapProgram = (g: Device): Program => (WRAP.p ??= g.program('car:wrap', VERTEX, FRAGMENT));

export interface Job { set: number; id: WrapId; mesh: Mesh; parts: readonly { at: RGB }[]; paint: number; body: Body; axles: [number, number]; tones: [Tone, Tone, Tone]; sheet: Tex | null }
/** draws a set into `skin`; its alpha: 0 = no car here, up to a half = how much of the paint it covers, above that the same in metal */
export function wrap(g: Device, skin: Tex, job: Job): void {
  const p = wrapProgram(g).use(), { body, tones: [a, b, c] } = job, rest = new Float32Array(PARTS * 4), t = g.target([skin], null); job.parts.slice(0, PARTS).forEach((q, i) => rest.set(q.at, i * 4));
  g.setTarget(t); g.blend('none'); g.depth(false, false); g.cull('none'); g.clearColor(0); p.v('uRest', rest).i('uPaint', job.paint).i('uSet', job.set).f('uBody', body.nose, body.tail, body.half, body.wing).f('uWheel', job.axles[0], job.axles[1], 0, 0).f('uA', ...a.rgb).f('uB', ...b.rgb).f('uC', ...c.rgb).f('uShine', a.shine, b.shine, c.shine);
  const { cell, big, cols } = SHEET, set = isScattered(job.id) ? job.id : null, { heroes, spots: small } = set || job.id === 'shark' ? body.places(set ?? 'shark') : { heroes: [], spots: [] }, spots = [...heroes, ...small].slice(0, MOST); p.i('uSpots', spots.length);
  if (spots.length) {
    const S = new Float32Array(MOST * 12), pick = set ? deal(small, SCATTERED[set].length, HERO[set]) : [];
    // what looks forward does so on both sides of the car: on the left everything is a reflection; the shark's eye is drawn for the left
    spots.forEach((s, i) => { const k = i - heroes.length, own = !set || k < 0; S.set([...s.at, s.size / 2 * (set !== 'dust' /* there are words on it */ && (s.at[0] < 0) === !!set ? -1 : 1), ...cross(s.up, s.out), own ? 0 : big + pick[k] % cols, ...s.up, set ? own ? 0 : Math.floor(pick[k] / cols) : LONG.height / 2 / LONG.eye], i * 12); });
    p.v('uSpot', S); if (set) p.f('uCell', 1 / (big + cols), 1 / big, big, cell); else p.f('uCell', LONG.eye / LONG.width, LONG.eye / LONG.height, 1, LONG.eye);
  }
  if (job.sheet) p.t('uSheet', job.sheet); p.i('uAgain', 0); g.draw(job.mesh);
  if (spots.length) { p.i('uAgain', 1); g.draw(job.mesh); } // two parts of a car may share a bit of its texture: there the sticker wins, whichever comes last
  g.freeTarget(t, false);
}
/** the pictures of a set on the card; null: it needs none */
export function sheetTex(g: Device, id: WrapId, giant?: Draw): Tex | null {
  const s = sheet(id, giant); if (!s) return null; const t = g.texture({ width: s.width, height: s.height, format: 'srgb8a', levels: 0, filter: 'mip', name: 'stickers' }); g.upload(t, s.pixels); g.mips(t); return t;
}
