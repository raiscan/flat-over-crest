import { CAR_SPEC, type CarId, type Quat } from '../contracts.ts';
import type { Node, Part } from './glb.ts';

/** The rim, shoulder and cuff are measured in the original drawing. At the packing bench the clothes
 * come off but those three marks stay. In the game hold() still solves the two bones, including the
 * give in the wrist and the door beside the elbow, however many turns the wheel makes. */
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
/** Two suits have no armhole to measure. */
const ODD: Partial<Record<CarId, { shoulder: V; long?: number }>> = {
  bull: { shoulder: [.195, .335, .01] }, tarn: { shoulder: [.172, .222, -.012], long: 1.08 },
};
// Where the elbow can go, measured from the centre of the car. Outboard wheels, wings and scoops make the body look wider than the door beside it is.
const ELBOW_ROOM: Partial<Record<CarId, number>> = {
  bousculade: 0.58, knucklebone: 0.448, hedgefund: 0.516, halfstep: 0.307, ladybird: 0.595, moonster: 0.6,
  rattlebag: 0.54, givre: 0.54, sbuffo: 0.57, highc: 0.57, pietrisco: 0.57, soprabito: 0.57,
};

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
/** Shoulder, wrist and glove, first right then left. `turn`: of the steering wheel; `lean`: how the driver leans */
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
export function pieces(p: Part): { list: number[][]; tag: Int32Array } {
  const n = p.position.length / 3, up = new Int32Array(n), tag = new Int32Array(n), root = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, met = new Map<string, number>(), list: number[][] = [], names = new Map<number, number>();
  for (let i = 0; i < n; i++) up[i] = i; for (let i = 0; i < n; i++) { const k = `${Math.round(p.position[i * 3] * 2000)},${Math.round(p.position[i * 3 + 1] * 2000)},${Math.round(p.position[i * 3 + 2] * 2000)}`, m = met.get(k); if (m === undefined) met.set(k, i); else up[root(i)] = root(m); }
  for (let t = 0; t < p.index.length; t += 3) { up[root(p.index[t])] = root(p.index[t + 1]); up[root(p.index[t + 1])] = root(p.index[t + 2]); }
  for (let i = 0; i < n; i++) { const r = root(i); let k = names.get(r); if (k === undefined) { names.set(r, k = list.length); list.push([]); } tag[i] = k; list[k].push(i); } return { list, tag };
}
export const corner = (p: Part, i: number): V => [p.position[i * 3], p.position[i * 3 + 1], p.position[i * 3 + 2]];
export const middle = (p: Part, of: number[]): V => { const m: V = [0, 0, 0]; for (const i of of) for (let k = 0; k < 3; k++) m[k] += p.position[i * 3 + k] / of.length; return m; };
/** Only the wanted triangles of `p`, leaving their unused corners out too */
export function take(p: Part, want: (a: number, b: number, c: number) => boolean): Part {
  const to = new Map<number, number>(), from: number[] = [], index: number[] = []; for (let t = 0; t < p.index.length; t += 3) { const c = [p.index[t], p.index[t + 1], p.index[t + 2]]; if (want(c[0], c[1], c[2])) for (const i of c) { let k = to.get(i); if (k === undefined) { to.set(i, k = from.length); from.push(i); } index.push(k); } }
  const n = from.length, q: Part = { material: p.material, position: new Float32Array(n * 3), normal: new Float32Array(n * 3), uv: p.uv && new Float32Array(n * 2), color: p.color && new Uint8Array(n * 4), index: Uint32Array.from(index) };
  from.forEach((i, k) => { const v = corner(p, i), m: V = [p.normal[i * 3], p.normal[i * 3 + 1], p.normal[i * 3 + 2]]; q.position.set(v, k * 3); q.normal.set(m, k * 3); if (p.uv) { q.uv![k * 2] = p.uv[i * 2]; q.uv![k * 2 + 1] = p.uv[i * 2 + 1]; } if (p.color) for (let c = 0; c < 4; c++) q.color![k * 4 + c] = p.color[i * 4 + c]; }); return q;
}

const sectors = 48;
function column(wheel: Node) {
  // the wheel: its column is the way it is thin
  const lo: V = [9, 9, 9], hi: V = [-9, -9, -9]; for (const p of wheel.parts) for (let i = 0; i < p.position.length; i++) { const k = i % 3; lo[k] = Math.min(lo[k], p.position[i]); hi[k] = Math.max(hi[k], p.position[i]); }
  const own: V = hi[2] - lo[2] < hi[1] - lo[1] ? [0, 0, 1] : [0, 1, 0], A = unit(turned(wheel.rotation, own)), X = unit(sub([1, 0, 0], [A[0] * A[0], A[1] * A[0], A[2] * A[0]])), frame: F = [X, cross(A, X), A], hub = [...wheel.translation] as V;
  return { frame, hub };
}
function steering(wheel: Node) {
  const { frame, hub } = column(wheel);
  const inWheel = (n: Node, v: V): V => into(frame, sub(add(n.translation, turned(n.rotation, v)), hub)), N = sectors, rim = new Float32Array(N); let rr = 0.0165;
  for (const p of wheel.parts) for (let i = 0; i < p.position.length / 3; i++) { const v = inWheel(wheel, corner(p, i)), r = Math.hypot(v[0], v[1]), k = Math.floor((Math.atan2(v[1], v[0]) / (2 * Math.PI) + 1) * N) % N; rim[k] = Math.max(rim[k], r); }
  { const most = Math.max(...rim); let deep = 0; for (const p of wheel.parts) for (let i = 0; i < p.position.length / 3; i++) { const v = inWheel(wheel, corner(p, i)); if (Math.hypot(v[0], v[1]) > most - 0.022) deep = Math.max(deep, Math.abs(v[2])); } rr = Math.min(0.02, Math.max(0.01, deep)); for (let k = 0; k < N; k++) rim[k] = (rim[k] > most * 0.8 ? rim[k] : most) - rr; }
  const R = rim.reduce((a, b) => a + b) / N;
  return { hub, rim, inWheel, R, rr };
}

/** An empty marker takes a few numbers in the same pack as the wheel. Never remove or renumber
 * a parent. The right-hand measurements are in the frame of the grip, the shoulder in the seat. */
export function mark(name: string, translation: V): Node {
  return { name: 'fit_' + name, parent: -1, translation, rotation: [0, 0, 0, 1], parts: [] };
}
export function measureArms(nodes: Node[], id: CarId, hands: Node, crew: Node, wheel: Node) {
  const { hub, rim, inWheel, R, rr } = steering(wheel), hip = crew.translation;
  const fine = hands.parts.reduce((a, p) => a + p.index.length / 3, 0) > 2000;
  // the gloves: what of them is close to the rim says where they hold it; the sleeves: where they begin and which way they go
  let sum: V = [0, 0, 0], angle = GRIP, wrist = WRIST, along = unit(ALONG); const cloth: V[] = [];
  if (fine) {
    for (const p of hands.parts) for (let i = 0; i < p.position.length / 3; i++) { const v = inWheel(hands, corner(p, i)); if (v[0] < 0) continue; if (p.material === 'suit') cloth.push(v); else if (Math.hypot(Math.hypot(v[0], v[1]) - R, v[2]) < rr * 2.2) sum = add(sum, v); }
    angle = Math.atan2(sum[1], sum[0]); const c = cloth.reduce((a, v) => add(a, v, 1 / cloth.length), [0, 0, 0] as V); let d: V = [0.2, -0.5, 0.8]; for (let i = 0; i < 40; i++) { let s: V = [0, 0, 0]; for (const v of cloth) { const q = sub(v, c); s = add(s, q, dot(q, d)); } d = unit(s); }
    let first = 9; for (const v of cloth) first = Math.min(first, dot(sub(v, c), d)); const f: F = [[Math.cos(angle), Math.sin(angle), 0], [-Math.sin(angle), Math.cos(angle), 0], [0, 0, 1]]; wrist = into(f, sub(add(c, d, first), [Math.cos(angle) * R, Math.sin(angle) * R, 0])); along = into(f, d);
  }
  let shoulder: V = ODD[id]?.shoulder ?? [.183, .42, .115];
  if (!ODD[id]) {
    // Average the last ten centimetres of the old sleeve at the shoulder end.
    const to = add(sub(hub, hip), [.2, 0, 0]), back: V[] = [];
    let far = 0;
    for (const p of crew.parts) if (p.material === 'suit') {
      const { list } = pieces(p);
      for (const piece of list) {
        const m = middle(p, piece);
        if (m[0] <= .08 || m[1] <= .16) continue;
        for (const i of piece) {
          const v = corner(p, i);
          if (v[0] > 0) { back.push(v); far = Math.max(far, len(sub(v, to))); }
        }
      }
    }
    const end = back.filter(v => len(sub(v, to)) > far - .1);
    if (end.length > 3) {
      const s = end.reduce((a, v) => add(a, v, 1 / end.length), [0, 0, 0] as V);
      if (Math.abs(s[0] - .185) < .03 && s[1] > .3) shoulder = s;
    }
  }
  nodes[nodes.indexOf(hands)] = mark('wrist', wrist);
  // Flat-bottomed wheels change radius as they turn. The simpler drawings can lose whole
  // sectors of the rim. Keep the radii in threes, in the same empty marks as the other measurements.
  for (let i = 0; i < rim.length; i += 3) nodes.push(mark('rim_' + i, [rim[i], rim[i+1], rim[i+2]]));
  nodes.push(mark('along', along), mark('shoulder', shoulder), mark('grip', [Math.cos(angle) * R, Math.sin(angle) * R, 0]));
}

export function giveArms(nodes: Node[], id: CarId): Arms | null {
  const get = (name: string) => nodes.find(n => n.name === name), wheel = get('steering_wheel'), crew = get('crew_driver'), mark = get('fit_grip');
  if (!wheel || !crew || !mark) return null;
  const { hub, frame } = column(wheel), hip = crew.translation, odd = ODD[id], rim = new Float32Array(sectors);
  for (let i = 0; i < rim.length; i += 3) rim.set(get('fit_rim_' + i)!.translation, i);
  const R = rim.reduce((a, b) => a + b) / sectors;
  const angle = Math.atan2(mark.translation[1], mark.translation[0]), wrist = get('fit_wrist')!.translation, along = get('fit_along')!.translation, shoulder = get('fit_shoulder')!.translation;
  const room = ELBOW_ROOM[id] ?? CAR_SPEC[id].size[0] / 2 - 0.19;
  const long = odd?.long ?? 1, arms: Arms = { door: room - Math.abs(hip[0]), hub, frame, rim, hip, upper: UPPER * long, lower: LOWER * long, sides: [] };
  for (const side of [1, -1]) {
    const start = side > 0 ? angle : Math.PI - angle, G = grip(arms, start), hold0 = add(hub, G[0], R), w: V = [wrist[0], wrist[1] * side, wrist[2]], d: V = [along[0], along[1] * side, along[2]], W = add(hold0, out(G, w)), D = out(G, d), S = add(hip, [shoulder[0] * side, shoulder[1], shoulder[2]]), E = add(W, D, arms.lower), way = unit(sub(W, S)), off = sub(E, S);
    const pole = unit(sub(off, [way[0] * dot(off, way), way[1] * dot(off, way), way[2] * dot(off, way)])); arms.sides.push({ side, angle: start, wrist: w, along: d, shoulder: S, pole });
  }
  return arms;
}
