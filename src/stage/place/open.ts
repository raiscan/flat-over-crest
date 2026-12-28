import { Hit, Surface, type PropPlacement } from '../../contracts.ts';
import { clamp, lerp, smoothstep } from '../../shared/mathx.ts';
import type { Noise2 } from '../../shared/noise.ts';
import { dcos, dsin } from '../dmath.ts';
import type { Species } from '../kinds.ts';
import { way, type Point } from '../lap.ts';
import type { PlaceParams } from '../places.ts';
import type { Kit } from '../props.ts';
import type { Kopje } from './safari.ts';
import { RUN_UP, traceRoute } from '../route.ts';

/**
 * Tools for open country (docs/PLACES.md), drawn by hand on a map: x metres to the east, n metres to the north, which is the way one goes. The stages of Dust Run are made with them.
 */
export interface Trail { route: ReturnType<typeof way>['route']; /** where the track is, so far to the north */ at(n: number): number; /** and which metre of the road that is */ s(n: number): number }
/** the points of a track as [x, n, radius of the bend there]; `length` metres, so many that the map keeps its scale. Worked out when somebody first asks: the files need each other */
export function trail(points: readonly (readonly [x: number, n: number, radius: number])[], length: number): () => Trail {
  let made: Trail | null = null; const from = Math.floor(points[0]![1]) - 400, reach = Math.ceil(points[points.length - 1]![1]) + 400 - from;
  return () => {
    if (made) return made; const { route } = way(points.map(([x, n, r]): Point => [x, -n, r]), length), line = traceRoute(route), x = new Float32Array(reach), s = new Float32Array(reach); let i = 0;
    for (let q = 0; q < reach; q++) { const z = -(from + q); while (i < line.count - 1 && line.z[i]! > z) i++; x[q] = line.x[i]!; s[q] = i - RUN_UP; }
    const read = (a: Float32Array, n: number) => { const q = clamp(n - from, 0, reach - 1.001), i = q | 0; return lerp(a[i]!, a[i + 1]!, q - i); }; return made = { route, at: n => read(x, n), s: n => Math.round(s[clamp(Math.round(n) - from, 0, reach - 1)]!) };
  };
}

/** how hard a track bends there: -1 to the left as hard as anywhere .. 1 to the right */
export const bent = (way: Trail, n: number): number => clamp((way.at(n + 70) - 2 * way.at(n) + way.at(n - 70)) / 34, -1, 1);
/** so many metres to the right for every metre forwards: what lies right across the track has this skew, the other way round */
export const aslant = (way: Trail, n: number): number => (way.at(n + 12) - way.at(n - 12)) / 24;

/** the shape of a dune along the way: a long slope towards the wind, a crest, a short side behind it */
export const across = (t: number, up: number, down: number) => { if (t <= -up || t >= down) return 0; if (t < 0) { const q = 1 + t / up; return q * q * (1.35 - 0.35 * q); } const q = 1 - t / down; return q * q; };
/** round fields [x, n, radius], 0 outside .. 1 inside; `ragged` pushes their edge about */
export const field = (list: readonly (readonly number[])[], x: number, n: number, ragged: number): number => { let most = 0; for (const [a, b, r] of list) { const d = Math.sqrt((x - a!) ** 2 + (n - b!) ** 2) / r!; if (d < 1.3) most = Math.max(most, smoothstep(1.05, 0.5, d + ragged)); } return most; };
/** long patches [x, n, half as long, half as wide] with tongues along the wind: 0 outside .. 1 inside */
export const drift = (list: readonly (readonly number[])[], edge: Noise2, x: number, z: number): number => { let most = 0; for (const [a, b, long, wide] of list) { const u = (x - a!) / wide!, v = (-z - b!) / long!, r = u * u + v * v; if (r < 2.4) most = Math.max(most, smoothstep(1.25, 0.75, Math.sqrt(r) + 0.34 * edge.at(x / 11, z / 34) + 0.10 * edge.at(x / 3.6, z / 9))); } return most; };

export function one(kind: string, radius: number, height: number, sink: number): Species { return { kind, weight: 1, scale: [1, 1], radius, height, lean: 0.02, sink }; }
/** puts things down by x and n. What lies out in the open is solid on purpose: elsewhere things are only so within 25 metres of the road */
export function setter(k: Kit) {
  const { rng, out, ground, zones, props } = k;
  const free = (x: number, n: number, r: number) => k.clearOf(x, -n) > r + 5 && !k.onBranch(x, -n, r + 4);
  const stand = (q: Species, x: number, n: number, scale: number, solid: boolean) => { const y = ground.height(x, -n) - (q.sink ?? 0.04) * scale; out.add(q, x, y, -n, rng.next() * 6.2832, scale, (rng.next() - 0.5) * 2 * q.lean, (rng.next() - 0.5) * 2 * q.lean, rng.next()); if (solid) { out.circle(x, -n, q.radius * scale * 0.88, y + q.height * scale * 0.9, Hit.Rock); zones.push({ x, z: -n, r: q.radius * scale + 1 }); } };
  const put = (type: string, x: number, n: number, yaw: number, more: Partial<PropPlacement> = {}) => { const p: PropPlacement = { type, x, y: ground.height(x, -n), z: -n, yaw, s: 0, d: 0, seed: rng.int(0, 65535), ...more }; props.push(p); return p; };
  /** a heap of stones: one large one, seen from afar, and smaller ones round it */
  const heap = (kinds: readonly Species[], x: number, n: number, many: number, spread: number) => { for (let i = 0, t = 0; i < many && t < 60; t++) { const a = rng.range(0, 6.2832), r = spread * Math.sqrt(rng.next()), X = x + dcos(a) * r, N = n - dsin(a) * r, q = rng.pick(kinds), size = i ? rng.range(0.5, 0.95) : rng.range(1.15, 1.5); if (!free(X, N, q.radius * size)) continue; stand(q, X, N, size, true); i++; } };
  /** something long and solid that lies there, `half` metres to each end */
  const lies = (type: string, x: number, n: number, yaw: number, half: number, thick: number, tall: number, more: Partial<PropPlacement> = {}) => { const p = put(type, x, n, yaw, more), hx = -dsin(yaw) * half, hz = -dcos(yaw) * half; out.segment(x - hx, -n - hz, x + hx, -n + hz, thick, p.y + tall, Hit.Building); zones.push({ x, z: -n, r: half + 2 }); return p; };
  /** one of the great rocks of the savanna, `sink` metres in the ground for its size, solid where it is higher than a sill */
  const rock = (q: Kopje, x: number, n: number, size: number, sink: number) => {
    const yaw = rng.range(0, 6.2832), c = dcos(yaw), s = dsin(yaw), y = ground.height(x, -n) - sink * size; out.add(one(q.kind, 1, q.high, 0), x, y, -n, yaw, size, 0, 0, rng.next()); zones.push({ x, z: -n, r: q.reach * size });
    for (const [bx, bz, r, top] of q.blocks) if (top * size > 0.9) out.circle(x + (bx * c + bz * s) * size, -n + (-bx * s + bz * c) * size, r * size * 0.93, y + top * size, Hit.Rock);
  };
  /** tall posts along the track, on the outside of its bends, where one looks; and along the other way of a fork, on the side away from the track */
  const posts = (every: number, type = 'post', off = 3.6, /** the side it has to be on there: 1 right, -1 left, 0 as it likes */ sided = (_: number): number => 0) => {
    const post = (x: number, z: number, yaw: number, s: number, d: number) => { props.push({ type, x, y: ground.height(x, z), z, yaw, s, d, seed: rng.int(0, 65535) }); out.circle(x, z, 0.05, ground.height(x, z) + 4, Hit.Pole); zones.push({ x, z, r: 1 }); };
    for (let s = every; s < k.L - 30; s += every) { const side = sided(s) || (k.track.road.k[k.ix(s)]! >= 0 ? 1 : -1), d = side * (k.half(s, side) + off), p = k.at(s, d); if (!k.onBranch(p.x, p.z, 1.2)) { post(p.x, p.z, p.psi, s, d); continue; } const q = k.at(s, -d); if (!k.onBranch(q.x, q.z, 1.2)) post(q.x, q.z, q.psi, s, -d); }
    for (const b of k.carver.plan.branches) if (b.to !== undefined) for (let q = Math.round(every * 0.6); q < b.count - 40; q += every) { const d = b.side * (b.half + off), x = b.x[q]! + dcos(b.psi[q]!) * d, z = b.z[q]! - dsin(b.psi[q]!) * d; if (k.clearOf(x, z) > 3) post(x, z, b.psi[q]!, b.s + q, d); }
  };
  return { free, stand, put, heap, lies, rock, posts };
}

/** what all of them have in common: no wood, no water, no dice. (A function, for the files need each other while they are being read) */
export function country(own: Partial<PlaceParams> = {}): PlaceParams { return {
  tarmac: false, snow: false, surface: Surface.Dirt, half: [3.4, 3.4], grip: 6.6, topSpeed: 54, maxGrade: 0.16, ditch: 0, cutSlope: 0.22, fillSlope: 0.18,
  rough: 0.3, wild: 0.14, wet: 0, puddles: 0, steepest: 0.7, droplets: 0, dropStrength: 0, forest: 0, density: 0.001, jumps: 0,
  like: 'terra',
  sections: () => ({ fast: 1 }), setPieces: ['crest'],
  lively: 0, steepWant: 0, crests: 0.9, relief: 14, rolling: 0.03, kmh: [130, 130], apart: 34,
  bend: [0, 1, 0, 1], aside: 0, wide: 0, fall: 0, knolls: [0, 1], pull: 0, smooth: 0, fine: [0, 97], gullies: 0, bumpy: 0, bluff: 0, burns: 0,
  block: 400, edge: [60, 0.2], treeline: () => 1e6, skirts: 0, lush: 0, stones: 0, homes: 0, ...own,
}; }
