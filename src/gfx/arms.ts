import { CAR_SPEC, type CarId, type Quat } from '../contracts.ts';
import type { Node, Part } from './glb.ts';

/**
 * Arms that belong to a body, the same for every car. The models bring gloves with stiff sleeves (`hands`) and a driver with painted-on arms (`crew_driver`).
 * When a car is loaded, `giveArms` takes both apart: the gloves stay on the rim, the sleeves become forearms, the painted arms go, and upper arms are made
 * between shoulder and elbow. `hold` then says for every picture where the six pieces are: the hands go with the rim as far as arms can and then let it
 * slide through, the elbow follows from two bones, the shoulder leans with the driver.
 */
type V = [number, number, number];
export type Pose = { q: Quat; at: V };
interface Side { /** 1 right, -1 left */ side: number; /** where it holds the rim while the car goes straight on, radians round the wheel from its right */ angle: number; /** where the sleeve begins, and which way it goes from there; in the frame of the grip: outwards, along the rim, towards the driver */ wrist: V; along: V; /** in the car */ shoulder: V; /** which way the elbow points */ pole: V }
export interface Arms { /** how far from the middle of the seat an elbow may go: there is the door */ door: number; hub: V; /** the wheel's own right, its up, and its column towards the driver, in the car */ frame: [V, V, V]; /** how far from the hub the middle of the rim is, and in which directions it is nearer (a wheel with a flat foot) */ rim: Float32Array; /** what the driver leans about */ hip: V; upper: number; lower: number; sides: Side[] }

/** shoulder to elbow, elbow to wrist, metres: somebody of 1.80 m */
const UPPER = 0.325, LOWER = 0.285, RAD = Math.PI / 180;
/** how far a hand goes along, up and down: as far as the first number all the way, never further than the second. By then the rim slides through the glove */
const UP = [70 * RAD, 102 * RAD], DOWN = [70 * RAD, 102 * RAD];
/** the gloves of our kit: how far above the middle of the wheel they hold it, where their sleeve begins and which way it goes */
const GRIP = 28 * RAD, WRIST: V = [0.002, -0.105, 0.112], ALONG: V = [-0.168, -0.771, 0.614];
/** drivers whose arms are of one piece with the body: shoulder, elbow and hand of the painted right arm, from the driver's own origin; `long`: longer arms than the others */
const ODD: Partial<Record<CarId, { shoulder: V; elbow: V; hand: V; long?: number; /** a stripe in the second colour down the outside of the sleeves */ stripe?: true; /** something to close the hole with that the arm leaves in the body: middle and half its size */ plug?: [V, V]; /** a corner of the belt that only the arm had hidden */ tip?: V }>> = {
  bull: { shoulder: [0.195, 0.335, 0.01], elbow: [0.255, 0.115, -0.245], hand: [0.2, 0.375, -0.62], stripe: true, plug: [[0.085, 0.19, 0.018], [0.076, 0.13, 0.074]], tip: [0.168, 0.07, -0.157] },
  tarn: { shoulder: [0.172, 0.222, -0.012], elbow: [0.19, 0.06, -0.2], hand: [0.15, 0.3, -0.86], long: 1.08 },
};
// Where the elbow can go, measured from the centre of the car. Outboard wheels, wings and scoops make the body look wider than the door beside it is.
const ELBOW_ROOM: Partial<Record<CarId, number>> = {
  bousculade: 0.58, knucklebone: 0.448, hedgefund: 0.516, halfstep: 0.307, ladybird: 0.595, moonster: 0.6,
  rattlebag: 0.54, givre: 0.54, sbuffo: 0.57, highc: 0.57, pietrisco: 0.57, soprabito: 0.57,
};
export const ARM_PARTS = ['hands_upper_R', 'hands_lower_R', 'hands_glove_R', 'hands_upper_L', 'hands_lower_L', 'hands_glove_L'] as const;

const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a: V, b: V): V => add(a, b, -1), dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a: V) => Math.hypot(a[0], a[1], a[2]);
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: V): V => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** a frame is three directions at right angles; `out` turns something given in it into the car, `into` the other way round */
type F = [V, V, V];
const out = (f: F, v: V): V => [f[0][0] * v[0] + f[1][0] * v[1] + f[2][0] * v[2], f[0][1] * v[0] + f[1][1] * v[1] + f[2][1] * v[2], f[0][2] * v[0] + f[1][2] * v[1] + f[2][2] * v[2]], into = (f: F, v: V): V => [dot(f[0], v), dot(f[1], v), dot(f[2], v)];
const turned = (q: ArrayLike<number>, v: V): V => { const u: V = [q[0], q[1], q[2]], t = cross(u, v); return add(add(v, t, 2 * q[3]), cross(u, t), 2); };
/** the vector turned about a unit axis */
const about = (v: V, a: V, angle: number): V => { const c = Math.cos(angle), s = Math.sin(angle), x = cross(a, v), d = dot(a, v) * (1 - c); return [v[0] * c + x[0] * s + a[0] * d, v[1] * c + x[1] * s + a[1] * d, v[2] * c + x[2] * s + a[2] * d]; };
function quat([x, y, z]: F): Quat {
  const t = x[0] + y[1] + z[2]; let q: Quat;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; }
  else if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; q = [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; }
  else if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; q = [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; }
  else { const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; q = [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s]; }
  return q;
}
/** the same as x as far as `free`, then less and less, never more than `most` */
const ease = (x: number, free: number, most: number) => { const a = Math.abs(x); return Math.sign(x) * (a <= free ? a : free + (most - free) * (1 - Math.exp((free - a) / (most - free)))); };

// ------------------------------------------------------------------------------------------------ in every picture
/** how far round the wheel a hand is when the wheel stands at `turn` (positive = left): along with it at first, then the rim slides on alone */
export const follow = (turn: number, side: number): number => { const [free, most] = turn * side > 0 ? UP : DOWN; return ease(turn, free, most); };
const grip = (a: Arms, angle: number): F => { const [X, U, A] = a.frame, c = Math.cos(angle), s = Math.sin(angle), r = add([X[0] * c, X[1] * c, X[2] * c], U, s); return [r, cross(A, r), A]; };
/** the elbow, from shoulder and wrist; who cannot reach brings the shoulder forward */
function bend(a: Arms, side: number, shoulder: V, wrist: V, pole: V): { shoulder: V; elbow: V; hinge: V } {
  const way = sub(wrist, shoulder), far = len(way), x = unit(way), most = (a.upper + a.lower) * 0.975, more = 0.012 * Math.log(1 + Math.exp((far - most) / 0.012)), d = far - more, s = add(shoulder, x, more), n = unit(sub(pole, [x[0] * dot(pole, x), x[1] * dot(pole, x), x[2] * dot(pole, x)]));
  const along = (a.upper ** 2 - a.lower ** 2 + d * d) / (2 * d), off = Math.sqrt(Math.max(1e-6, a.upper ** 2 - along ** 2)), mid = add(s, x, along); let m = n;
  for (let i = 0; i < 3; i++) { const over = (mid[0] + m[0] * off - a.hip[0]) * side - a.door; if (over <= 0) break; m = add(m, [side, 0, 0], -over / off * 1.1); const k = dot(m, x); m = unit([m[0] - x[0] * k, m[1] - x[1] * k, m[2] - x[2] * k]); }
  return { shoulder: s, elbow: add(mid, m, off), hinge: cross(x, m) };
}
/** Where the six pieces of the arms are (in the order of ARM_PARTS). `turn`: of the steering wheel; `lean`: how the driver leans */
export function hold(a: Arms, turn: number, lean: Quat): Pose[] {
  const all: Pose[] = [];
  for (const s of a.sides) {
    const angle = s.angle + follow(turn, s.side), G = grip(a, angle), k = (angle - turn) / (2 * Math.PI) * a.rim.length, n = a.rim.length, i = Math.floor(k), R = a.rim[(i % n + n) % n] * (1 - k + i) + a.rim[((i + 1) % n + n) % n] * (k - i);
    const at = add(a.hub, G[0], R), home = add(a.hip, turned(lean, sub(s.shoulder, a.hip))), high = Math.sin(angle) - Math.sin(s.angle), pole = add(s.pole, [s.side, 0.15, 0], 0.40 * Math.max(0, high) + 0.25 * Math.max(0, -high));
    // the glove rolls round the rim and gives a little sideways, so that the wrist points to the elbow
    let hand: F = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], b = bend(a, s.side, home, add(at, out(G, s.wrist)), pole), wrist = at;
    for (let i = 0; i < 3; i++) {
      wrist = add(at, out(G, out(hand, s.wrist))); b = bend(a, s.side, home, wrist, pole); if (i === 2) break; const to = into(G, unit(sub(b.elbow, wrist)));
      let roll = Math.atan2(to[0], to[2]) - Math.atan2(s.along[0], s.along[2]); if (roll > Math.PI) roll -= 2 * Math.PI; else if (roll < -Math.PI) roll += 2 * Math.PI; roll = ease(roll, 0.75, 1.2);
      const now = about(s.along, [0, 1, 0], roll), c = cross(now, to), l = len(c), way: V = l > 1e-6 ? [c[0] / l, c[1] / l, c[2] / l] : [1, 0, 0], give = ease(Math.atan2(l, dot(now, to)), 0.45, 0.8);
      hand = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(e => about(about(e as V, [0, 1, 0], roll), way, give)) as F;
    }
    const bone = (from: V): F => { const x = unit(sub(b.elbow, from)); return [x, cross(b.hinge, x), b.hinge]; };
    all.push({ q: quat(bone(b.shoulder)), at: b.shoulder }, { q: quat(bone(wrist)), at: wrist }, { q: quat(hand.map(e => out(G, e)) as F), at });
  }
  return all;
}

// ------------------------------------------------------------------------------------------------ once, when a car is loaded
/** what hangs together in a mesh, each piece as a list of its corners; `tag` says for every corner which piece it is in */
function pieces(p: Part): { list: number[][]; tag: Int32Array } {
  const n = p.position.length / 3, up = new Int32Array(n), tag = new Int32Array(n), root = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, met = new Map<string, number>(), list: number[][] = [], names = new Map<number, number>();
  for (let i = 0; i < n; i++) up[i] = i; for (let i = 0; i < n; i++) { const k = `${Math.round(p.position[i * 3] * 2000)},${Math.round(p.position[i * 3 + 1] * 2000)},${Math.round(p.position[i * 3 + 2] * 2000)}`, m = met.get(k); if (m === undefined) met.set(k, i); else up[root(i)] = root(m); }
  for (let t = 0; t < p.index.length; t += 3) { up[root(p.index[t])] = root(p.index[t + 1]); up[root(p.index[t + 1])] = root(p.index[t + 2]); }
  for (let i = 0; i < n; i++) { const r = root(i); let k = names.get(r); if (k === undefined) { names.set(r, k = list.length); list.push([]); } tag[i] = k; list[k].push(i); } return { list, tag };
}
const corner = (p: Part, i: number): V => [p.position[i * 3], p.position[i * 3 + 1], p.position[i * 3 + 2]];
const middle = (p: Part, of: number[]): V => { const m: V = [0, 0, 0]; for (const i of of) for (let k = 0; k < 3; k++) m[k] += p.position[i * 3 + k] / of.length; return m; };
/** the triangles of `p` that are wanted, with corners and normals moved */
export function take(p: Part, want: (a: number, b: number, c: number) => boolean, place?: (v: V) => V, turn?: (v: V) => V): Part {
  const to = new Map<number, number>(), from: number[] = [], index: number[] = []; for (let t = 0; t < p.index.length; t += 3) { const c = [p.index[t], p.index[t + 1], p.index[t + 2]]; if (want(c[0], c[1], c[2])) for (const i of c) { let k = to.get(i); if (k === undefined) { to.set(i, k = from.length); from.push(i); } index.push(k); } }
  const n = from.length, q: Part = { material: p.material, position: new Float32Array(n * 3), normal: new Float32Array(n * 3), uv: p.uv && new Float32Array(n * 2), color: p.color && new Uint8Array(n * 4), index: Uint32Array.from(index) };
  from.forEach((i, k) => { const v = corner(p, i), m: V = [p.normal[i * 3], p.normal[i * 3 + 1], p.normal[i * 3 + 2]]; q.position.set(place ? place(v) : v, k * 3); q.normal.set(turn ? turn(m) : m, k * 3); if (p.uv) { q.uv![k * 2] = p.uv[i * 2]; q.uv![k * 2 + 1] = p.uv[i * 2 + 1]; } if (p.color) for (let c = 0; c < 4; c++) q.color![k * 4 + c] = p.color[i * 4 + c]; }); return q;
}
/** a dye: material and the one place in its picture that most of a piece of cloth has */
interface Dye { material: string; uv: [number, number]; color: [number, number, number, number]; /** most of the cloth has it; if not, the cloth is a picture */ plain?: boolean }
function dyeOf(parts: Part[], fallback: Dye): Dye { const votes = new Map<string, { n: number; dye: Dye }>(); for (const p of parts) for (let t = 0; t < p.index.length; t += 3) { const i = p.index[t], a = corner(p, i), n = len(cross(sub(corner(p, p.index[t + 1]), a), sub(corner(p, p.index[t + 2]), a))), u = p.uv ? p.uv[i * 2] : 0, v = p.uv ? p.uv[i * 2 + 1] : 0, key = `${p.material} ${u.toFixed(2)} ${v.toFixed(2)}`, e = votes.get(key); if (e) e.n += n; else votes.set(key, { n, dye: { material: p.material, uv: [u, v], color: p.color ? [p.color[i * 4], p.color[i * 4 + 1], p.color[i * 4 + 2], 255] : [235, 0, 0, 255] } }); } const first = [...votes.values()].sort((a, b) => b.n - a.n)[0]; return first ? { ...first.dye, plain: first.n > 0.5 * [...votes.values()].reduce((a, e) => a + e.n, 0) } : fallback; }
/** a tube through the given points, closed at both ends if its first and last radius are 0 */
function tube(path: { at: V; r: number; flat?: number }[], sides: number, dye: Dye, start: V = [0, 0, 1]): Part {
  const n = path.length * (sides + 1), p: Part = { material: dye.material, position: new Float32Array(n * 3), normal: new Float32Array(n * 3), uv: new Float32Array(n * 2), color: new Uint8Array(n * 4), index: new Uint32Array((path.length - 1) * sides * 6) }; let k = 0, o = 0, e = start;
  path.forEach(({ at, r, flat = 1 }, i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], x = unit(sub(b.at, a.at)), slope = (a.r - b.r) / (len(sub(b.at, a.at)) || 1); e = unit(sub(e, [x[0] * dot(e, x), x[1] * dot(e, x), x[2] * dot(e, x)])); const f = cross(x, e);
    for (let s = 0; s <= sides; s++, k++) { const w = s / sides * 2 * Math.PI, c = Math.cos(w), d = Math.sin(w); p.position.set(add(add(at, e, r * c * flat), f, r * d), k * 3); p.normal.set(unit(add(add([e[0] * c / flat, e[1] * c / flat, e[2] * c / flat], f, d), x, slope)), k * 3); p.uv!.set(dye.uv, k * 2); p.color!.set(dye.color, k * 4); } });
  for (let i = 0; i + 1 < path.length; i++) for (let s = 0; s < sides; s++) { const a = i * (sides + 1) + s, b = a + sides + 1; p.index.set([a, a + 1, b, a + 1, b + 1, b], o); o += 6; } return p;
}
/** along x from 0 to `long`, rounded at both ends, thicker and thinner on the way, with a few folds near the elbow */
const sleeve = (long: number, from: number, to: number, fine: boolean, dye: Dye, folds: (x: number) => number = () => 0): Part => { const path: { at: V; r: number }[] = [], n = fine ? 13 : 3, m = fine ? 4 : 2; for (let i = 0; i < m; i++) { const w = i / m * Math.PI / 2; path.push({ at: [-from * Math.cos(w), 0, 0], r: from * Math.sin(w) }); } for (let i = 0; i <= n; i++) { const x = i / n; path.push({ at: [long * x, 0, 0], r: from + (to - from) * x + folds(long * x) }); } for (let i = m - 1; i >= 0; i--) { const w = i / m * Math.PI / 2; path.push({ at: [long + to * Math.cos(w), 0, 0], r: to * Math.sin(w) }); } return tube(path, fine ? 16 : 8, dye); };
/** how far a sleeve reaches from a spot inside it in one direction */
function reach(on: Part, o: V, d: V): number {
  let most = 0; for (let t = 0; t < on.index.length; t += 3) { const a = corner(on, on.index[t]), e = sub(corner(on, on.index[t + 1]), a), f = sub(corner(on, on.index[t + 2]), a), h = cross(d, f), k = dot(e, h); if (Math.abs(k) < 1e-10) continue; const s = sub(o, a), u = dot(s, h) / k, q = cross(s, e), v = dot(d, q) / k; if (u > -1e-3 && v > -1e-3 && u + v < 1.002) most = Math.max(most, dot(f, q) / k); }
  return most;
}
/** cloth sewn on a sleeve, lying close on whatever is under it: `m` rows of `n` corners, each looked for from a spot inside the sleeve in a direction */
function sewn(on: Part, m: number, n: number, dye: Dye, from: (i: number, k: number) => [V, V]): Part {
  const p: Part = { material: dye.material, position: new Float32Array(m * n * 3), normal: new Float32Array(m * n * 3), uv: new Float32Array(m * n * 2), color: new Uint8Array(m * n * 4), index: new Uint32Array((m - 1) * (n - 1) * 6) }; let o = 0, last = 0.05;
  for (let i = 0; i < m; i++) for (let k = 0; k < n; k++) { const [a, d] = from(i, k), c = i * n + k; last = reach(on, a, d) || last; const v = add(a, d, last + 0.0016); p.position.set(v, c * 3); p.normal.set(unit([0, v[1], v[2]]), c * 3); p.uv!.set(dye.uv, c * 2); p.color!.set(dye.color, c * 4); if (i && k) { p.index.set([c, c - 1, c - n - 1, c, c - n - 1, c - n], o); o += 6; } }
  const [a, b, c] = [corner(p, p.index[0]), corner(p, p.index[1]), corner(p, p.index[2])]; if (dot(cross(sub(b, a), sub(c, a)), [0, a[1], a[2]]) < 0) p.index.reverse(); return p;
}
/** a strip down the side that `to` points to (1 or -1, along z); a band round the sleeve */
const stripe = (on: Part, to: number, from: number, end: number, dye: Dye) => sewn(on, 25, 3, dye, (i, k) => [[from + (end - from) * i / 24, (k - 1) * 0.013, 0], [0, 0, to]]);
const band = (on: Part, from: number, end: number, dye: Dye) => sewn(on, 2, 33, dye, (i, k) => [[i ? end : from, 0, 0], [0, Math.cos(k / 16 * Math.PI), Math.sin(k / 16 * Math.PI)]]);
/** a simple glove round the rim, for the simpler models: palm, fingers, thumb */
function mitten(side: number, rr: number, wrist: V, dye: Dye): Part[] {
  const w: V = [wrist[0], wrist[1] * side, wrist[2]], ring = (t: number, a: number, r: number): V => [Math.cos(a) * r, t * side, Math.sin(a) * r], R = rr + 0.009, list = [tube([{ at: add(w, [0, 0, 0.01]), r: 0.030 }, { at: w, r: 0.034 }, { at: [w[0] * 0.95, w[1], w[2] * 0.62], r: 0.030, flat: 1.1 }, { at: ring(0.004, 0.7, R + 0.016), r: 0.036, flat: 0.75 }, { at: ring(0.006, 0.1, R + 0.004), r: 0.030, flat: 0.5 }, { at: ring(0.006, -0.3, R), r: 0 }], 8, dye, [0, 1, 0])];
  for (let f = 0; f < 4; f++) { const t = -0.027 + f * 0.0195, path: { at: V; r: number }[] = []; for (let i = 0; i < 6; i++) path.push({ at: ring(t, 0.45 - i * (0.66 - (f === 0 ? 0.08 : 0)), R), r: i === 5 ? 0.004 : 0.0105 }); list.push(tube(path, 5, dye, [0, 1, 0])); }
  list.push(tube([{ at: ring(0.018, 1.2, R + 0.018), r: 0.013 }, { at: ring(0.036, 1.75, R + 0.006), r: 0.012 }, { at: ring(0.058, 2.0, R + 0.001), r: 0.010 }, { at: ring(0.07, 2.05, R), r: 0.003 }], 6, dye, [1, 0, 0])); return list;
}
/**
 * Takes the nodes of a car, in any level of detail, and changes them: `hands` becomes the six pieces of ARM_PARTS, `crew_driver` loses its arms. All levels get the
 * same frames and lengths, so they fit the same poses. Null, and nothing changed, for a car without wheel, hands or driver.
 */
export function giveArms(nodes: Node[], id: CarId): Arms | null {
  const get = (name: string) => nodes.find(n => n.name === name && n.parts.length), wheel = get('steering_wheel'), hands = get('hands'), crew = get('crew_driver'); if (!wheel || !hands || !crew) return null;
  // the wheel: its column is the way it is thin
  const lo: V = [9, 9, 9], hi: V = [-9, -9, -9]; for (const p of wheel.parts) for (let i = 0; i < p.position.length; i++) { const k = i % 3; lo[k] = Math.min(lo[k], p.position[i]); hi[k] = Math.max(hi[k], p.position[i]); }
  const own: V = hi[2] - lo[2] < hi[1] - lo[1] ? [0, 0, 1] : [0, 1, 0], A = unit(turned(wheel.rotation, own)), X = unit(sub([1, 0, 0], [A[0] * A[0], A[1] * A[0], A[2] * A[0]])), frame: F = [X, cross(A, X), A], hub = [...wheel.translation] as V;
  const inWheel = (n: Node, v: V): V => into(frame, sub(add(n.translation, turned(n.rotation, v)), hub)), N = 48, rim = new Float32Array(N); let rr = 0.0165;
  for (const p of wheel.parts) for (let i = 0; i < p.position.length / 3; i++) { const v = inWheel(wheel, corner(p, i)), r = Math.hypot(v[0], v[1]), k = Math.floor((Math.atan2(v[1], v[0]) / (2 * Math.PI) + 1) * N) % N; rim[k] = Math.max(rim[k], r); }
  { const most = Math.max(...rim); let deep = 0; for (const p of wheel.parts) for (let i = 0; i < p.position.length / 3; i++) { const v = inWheel(wheel, corner(p, i)); if (Math.hypot(v[0], v[1]) > most - 0.022) deep = Math.max(deep, Math.abs(v[2])); } rr = Math.min(0.02, Math.max(0.01, deep)); for (let k = 0; k < N; k++) rim[k] = (rim[k] > most * 0.8 ? rim[k] : most) - rr; }
  const R = rim.reduce((a, b) => a + b) / N, fine = hands.parts.reduce((a, p) => a + p.index.length / 3, 0) > 2000;
  // the gloves: what of them is close to the rim says where they hold it; the sleeves: where they begin and which way they go
  let sum: V = [0, 0, 0], angle = GRIP, wrist = WRIST, along = unit(ALONG); const cloth: V[] = [];
  if (fine) {
    for (const p of hands.parts) for (let i = 0; i < p.position.length / 3; i++) { const v = inWheel(hands, corner(p, i)); if (v[0] < 0) continue; if (p.material === 'suit') cloth.push(v); else if (Math.hypot(Math.hypot(v[0], v[1]) - R, v[2]) < rr * 2.2) sum = add(sum, v); }
    angle = Math.atan2(sum[1], sum[0]); const c = cloth.reduce((a, v) => add(a, v, 1 / cloth.length), [0, 0, 0] as V); let d: V = [0.2, -0.5, 0.8]; for (let i = 0; i < 40; i++) { let s: V = [0, 0, 0]; for (const v of cloth) { const q = sub(v, c); s = add(s, q, dot(q, d)); } d = unit(s); }
    let first = 9; for (const v of cloth) first = Math.min(first, dot(sub(v, c), d)); const f: F = [[Math.cos(angle), Math.sin(angle), 0], [-Math.sin(angle), Math.cos(angle), 0], [0, 0, 1]]; wrist = into(f, sub(add(c, d, first), [Math.cos(angle) * R, Math.sin(angle) * R, 0])); along = into(f, d);
  }
  // the painted arms
  const odd = ODD[id], body = (p: Part) => !/helmet|visor|harness|trim|metal/.test(p.material), hip = [...crew.translation] as V, near = (v: V, a: V, b: V) => { const w = sub(b, a), t = Math.max(0, Math.min(1, dot(sub(v, a), w) / dot(w, w))); return len(sub(v, add(a, w, t))); }, gone: Part[] = [], back: V[] = [];
  crew.parts = crew.parts.flatMap(p => {
    if (!body(p)) return [p]; const { list, tag } = pieces(p), arm = list.map(of => { const m = middle(p, of); return Math.abs(m[0]) > 0.08 && m[1] > 0.16 && (!odd || m[2] < -0.1); });
    const cut = (i: number) => { if (arm[tag[i]]) return true; if (!odd) return false; const v = corner(p, i), w: V = [Math.abs(v[0]), v[1], v[2]]; if (p.material !== 'suit') return !!odd.tip && len(sub(w, odd.tip)) < 0.115 && w[2] < -0.05; return len(sub(w, odd.shoulder)) > 0.062 && near(w, odd.shoulder, odd.elbow) < 0.088 && w[0] > 0.155 && v[1] > odd.elbow[1] - 0.075 && v[2] < odd.shoulder[2] + 0.05 || near(w, odd.elbow, odd.hand) < 0.088 && v[1] > odd.elbow[1] - 0.075; };
    const c = Array.from(tag.keys()).map(cut), a = take(p, (i, j, k) => c[i] && c[j] && c[k]); if (a.index.length) gone.push(a); return [take(p, (i, j, k) => !(c[i] && c[j] && c[k]))].filter(q => q.index.length);
  });
  // the shoulder is that end of the painted arm which is farthest from the wheel
  let shoulder: V = odd ? odd.shoulder : [0.183, 0.42, 0.115]; const sleeves = gone.filter(p => p.material === 'suit'); if (!odd) { const to = add(sub(hub, hip), [0.2, 0, 0]); let far = 0; for (const p of sleeves) for (let i = 0; i < p.position.length / 3; i++) { const v = corner(p, i); if (v[0] > 0) { back.push(v); far = Math.max(far, len(sub(v, to))); } } const end = back.filter(v => len(sub(v, to)) > far - 0.1); if (end.length > 3) { const s = end.reduce((a, v) => add(a, v, 1 / end.length), [0, 0, 0] as V); if (Math.abs(s[0] - 0.185) < 0.03 && s[1] > 0.3) shoulder = s; } }
  const room = ELBOW_ROOM[id] ?? CAR_SPEC[id].size[0] / 2 - 0.19;
  const long = odd?.long ?? 1, arms: Arms = { door: room - Math.abs(hip[0]), hub, frame, rim, hip, upper: UPPER * long, lower: LOWER * long, sides: [] }, plain: Dye = { material: 'suit', uv: [0.5, 0.5], color: [235, 0, 0, 255] }, onHands = dyeOf(hands.parts.filter(p => p.material === 'suit'), plain), onBody = dyeOf(sleeves, plain), mine = onBody.plain ? onBody : onHands, skin = dyeOf(hands.parts.filter(p => p.material !== 'suit'), dyeOf(gone.filter(p => p.material !== 'suit'), plain));
  mine.color = [235, mine.color[1], mine.color[2], 255]; const elbow = 0.0565, at = nodes.indexOf(hands), made: Node[] = [], split = hands.parts.map(p => ({ p, ...pieces(p) }));
  for (const side of [1, -1]) {
    const start = side > 0 ? angle : Math.PI - angle, G = grip(arms, start), hold0 = add(hub, G[0], R), w: V = [wrist[0], wrist[1] * side, wrist[2]], d: V = [along[0], along[1] * side, along[2]], W = add(hold0, out(G, w)), D = out(G, d), S = add(hip, [shoulder[0] * side, shoulder[1], shoulder[2]]), E = add(W, D, arms.lower), way = unit(sub(W, S)), off = sub(E, S);
    const pole = unit(sub(off, [way[0] * dot(off, way), way[1] * dot(off, way), way[2] * dot(off, way)])); arms.sides.push({ side, angle: start, wrist: w, along: d, shoulder: S, pole });
    const x = D, z = unit(cross(way, pole)), sleeveFrame: F = [x, unit(cross(z, x)), unit(cross(x, cross(z, x)))], glove: Part[] = [], lower: Part[] = [], bands: [number, number, Dye][] = [], name = side > 0 ? 'R' : 'L';
    if (fine) for (const { p, list, tag } of split) {
      const car = (i: number): V => add(hands.translation, turned(hands.rotation, corner(p, i))), x = list.map(of => { const x = of.map(i => dot(sub(car(i), W), D)); return [x.reduce((a, b) => Math.min(a, b)), x.reduce((a, b) => Math.max(a, b))]; });
      const kind = list.map((of, k) => middle(p, of)[0] * side < 0 ? 0 : p.material !== 'suit' && x[k][0] < 0.03 ? 1 : x[k][1] - x[k][0] < 0.05 ? 3 : 2), moved = (f: F, o: V, k: number, long = 1): Part => take(p, i => kind[tag[i]] === k, v => { const q = into(f, sub(add(hands.translation, turned(hands.rotation, v)), o)); return [Math.min(q[0] * long, arms.lower), q[1], q[2]]; }, v => into(f, turned(hands.rotation, v)));
      const g = moved(G, hold0, 1), arm = moved(sleeveFrame, W, 2, long); if (g.index.length) glove.push(g); if (arm.index.length) lower.unshift(arm);
      for (let i = 0; i < arm.position.length / 3; i++) arm.color![i * 4] += (235 - arm.color![i * 4]) * Math.min(1, 0.4 + arm.position[i * 3] * 4); // the shade that was painted on it belongs to an arm that lies still
      x.forEach(([a, b], k) => { if (kind[k] === 3) bands.push([a * long, b * long, dyeOf([take(p, i => tag[i] === k)], mine)]); });
    } else { glove.push(...mitten(side, rr, wrist, skin)); lower.push(sleeve(arms.lower, 0.037, elbow, false, mine)); }
    for (const [a, b, dye] of bands) lower.push(band(lower[0], a, b, dye));
    { const r = 0.0345, ball: { at: V; r: number }[] = []; for (let i = 0; i <= 6; i++) { const w = i / 6 * Math.PI; ball.push({ at: [-r * Math.cos(w), 0, 0], r: r * Math.sin(w) }); } lower.push(tube(ball, fine ? 12 : 6, skin)); } // the wrist itself, where glove and sleeve gape
    const folds = (x: number) => { const e = (x - arms.upper) / 0.06, s = x / 0.05; return -0.004 * Math.exp(-((x - arms.upper * 0.45) ** 2) / 0.006) + 0.0022 * Math.sin(x * 190 + 0.6) * Math.exp(-e * e) + 0.0016 * Math.sin(x * 150) * Math.exp(-s * s); };
    const node = (part: string, at: V, f: F, parts: Part[]) => made.push({ name: `hands_${part}_${name}`, translation: at, rotation: quat(f), parent: -1, parts }), up = unit(sub(E, S)), h = unit(cross(way, pole));
    const top = [sleeve(arms.upper, 0.064, elbow, fine, mine, folds)];
    if (odd?.stripe) { top.push(stripe(top[0], -side, 0, arms.upper + 0.02, onBody)); lower.push(stripe(lower[0], -side, 0.02, arms.lower, onBody)); }
    node('upper', S, [up, unit(cross(h, up)), h], top); node('lower', W, sleeveFrame, lower); node('glove', hold0, G, glove);
  }
  if (odd?.plug) for (const side of [1, -1]) { const [m, h] = odd.plug, path: { at: V; r: number }[] = []; for (let i = 0; i <= 8; i++) { const w = i / 8 * Math.PI; path.push({ at: [0, -Math.cos(w), 0], r: Math.sin(w) }); } const p = tube(path, 12, mine); for (let i = 0; i < p.position.length; i++) { const k = i % 3; p.position[i] = p.position[i] * h[k] + m[k] * (k ? 1 : side); p.normal[i] /= h[k]; } for (let i = 0; i < p.normal.length; i += 3) p.normal.set(unit([p.normal[i], p.normal[i + 1], p.normal[i + 2]]), i); crew.parts.push(p); }
  nodes.splice(at, 1, ...made); return arms;
}
