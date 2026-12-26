import { Hit, type PropPlacement } from '../../contracts.ts';
import { dcos, dsin } from '../dmath.ts';
import type { Species } from '../kinds.ts';
import type { Kit } from '../props.ts';
import { PLANT } from './sakura-dress.ts';
import { TURNIP } from './turnip.ts';

/** how wide and how deep the houses of the valley are (art/place_sakura/things.py) */
const HOUSE = { house_a: [9.2, 6.2], house_b: [6.6, 6], kura: [5, 4.2], tea_hut: [4, 3.6] } as const;

/** Turnip Market: the square with its stalls, houses round it, lanterns on ropes over the longer way, cherry trees along the start, and paper carp over it */
export function dressTurnip(k: Kit, when: 'first' | 'last'): void {
  if (when === 'last') return;
  const { props, out, zones, rng, ground, at, half } = k, lane = k.carver.plan.branches.find(b => b.to !== undefined)!, { from, to } = TURNIP.plan.joker;
  const put = (type: string, x: number, z: number, yaw: number, more: Partial<PropPlacement> = {}) => { const p: PropPlacement = { type, x, y: ground.height(x, z), z, yaw, s: 0, d: 0, seed: rng.int(0, 65535), ...more }; props.push(p); return p; };
  const post = (type: string, x: number, z: number, yaw: number, r: number, more: Partial<PropPlacement> = {}) => { const p = put(`own:${type}`, x, z, yaw, more); out.circle(x, z, r, p.y + 2.2, Hit.Post); zones.push({ x, z, r: r + 0.9 }); return p; };
  /** its front looks along yaw */
  const house = (kind: keyof typeof HOUSE, x: number, z: number, yaw: number) => { const [wide, deep] = HOUSE[kind], u = (wide - deep) / 2, cs = dcos(yaw), sn = dsin(yaw); let y = -1e9; for (const a of [-0.5, 0, 0.5]) for (const b of [-0.5, 0.5]) y = Math.max(y, ground.height(x + cs * a * wide + sn * b * deep, z - sn * a * wide + cs * b * deep)); const p = put(`own:${kind}`, x, z, yaw, { y: Math.min(y, ground.height(x, z) + 0.4) }); out.segment(x - u * cs, z + u * sn, x + u * cs, z - u * sn, deep / 2 + 0.05, p.y + 5, Hit.Building); for (const w of [-0.3, 0.3]) zones.push({ x: x + w * wide * cs, z: z - w * wide * sn, r: deep * 0.72 + 1.2 }); };
  const tree = (q: Species, x: number, z: number, big: number) => { const y = ground.height(x, z); out.add(q, x, y - 0.08, z, rng.next() * 6.2832, big, 0, 0, rng.next()); zones.push({ x, z, r: 3 }); if (k.clearOf(x, z) < 26 && !k.onBranch(x, z, 1.4)) out.circle(x, z, q.radius * big, y + q.height * big, Hit.Tree); };
  /** a rope from pole to pole with paper lanterns on it */
  const rope = (a: readonly [number, number], b: readonly [number, number], yaw: number) => { const ends = [a, b].map(([x, z]) => post('pole', x, z, yaw, 0.09)); props.push({ type: 'own:lamp_line', x: ends[0]!.x, y: ends[0]!.y, z: ends[0]!.z, yaw, s: 0, d: 0, path: [ends[0]!.x, ends[0]!.y + 5.55, ends[0]!.z, ends[1]!.x, ends[1]!.y + 5.55, ends[1]!.z], seed: rng.int(0, 65535) }); };

  // ---- the longer way: lanterns over it from end to end, houses on its outside, stone lamps
  const by = (q: number, d: number): [number, number] => [lane.x[q]! + dcos(lane.psi[q]!) * d, lane.z[q]! - dsin(lane.psi[q]!) * d], n = lane.count, side = lane.side;
  const gate = 47, wide = (lane.half + 1.25) / 4.88, g = by(gate, 0); put('own:gate', g[0], g[1], lane.psi[gate]! + Math.PI, { n: Math.round(wide * 1000) / 1000, y: lane.y[gate]! - 0.05 }); for (const d of [-1, 1]) { const [x, z] = by(gate, d * 4.88 * wide); out.circle(x, z, 0.36 * wide, lane.y[gate]! + 5, Hit.Post); zones.push({ x, z, r: 2 }); }
  for (let q = 55; q < n - 38; q += 11) rope(by(q, -(lane.half + 1.3)), by(q, lane.half + 1.3), lane.psi[q]!);
  const kinds = ['house_b', 'kura', 'house_a', 'tea_hut', 'house_b', 'house_a', 'kura'] as const; for (let q = 38, i = 0; q < n - 26 && i < kinds.length; i++) { const kind = kinds[i]!, [wide, deep] = HOUSE[kind], m = q + Math.round(wide / 2), [x, z] = by(m, side * (lane.half + 2.7 + deep / 2)); house(kind, x, z, lane.psi[m]! + side * Math.PI / 2); q += Math.round(wide * (0.92 - 0) + (i % 3 === 2 ? 7 : 2.2)); }
  for (const q of [36, n - 30]) for (const d of [-1, 1]) { const [x, z] = by(q, d * (lane.half + 1.9)); if (k.clearOf(x, z) > 2) post('toro', x, z, lane.psi[q]! + Math.PI, 0.32); }

  // ---- the square: stalls in two rows, the largest turnip there ever was, a rope or two over all of it, people who buy
  const X = 0, Z = -34; const big = put('turnip', X, Z, 0.4); out.circle(X, Z, 2.3, big.y + 5, Hit.Rock); zones.push({ x: X, z: Z, r: 30 }); k.yards.round.push({ x: X, z: Z, yaw: 0, long: 34, front: 13, back: 27 });
  for (const [i, x] of [-22, -14.5, 10, 17.5].entries()) for (const row of [-1, 1]) { put(`stall${(i + (row > 0 ? 1 : 0)) % 2}`, X + x, Z + row * 6.4, row > 0 ? 0 : Math.PI); }
  for (const x of [-26, -10, 8, 22]) rope([X + x, Z - 11], [X + x, Z + 11], 0); // across the square
  for (const [x, z, long, yaw, many] of [[-18, 1.6, 6, 0, 7], [14, -1.6, 6, Math.PI, 7], [-5, 6.4, 3, 0, 5], [5, -6, 3, Math.PI, 4], [15, 2.4, 5, 0, 5]] as const) { const path: number[] = []; for (let u = -long; u <= long; u += 2) path.push(X + x + u, ground.height(X + x + u, Z + z), Z + z); props.push({ type: 'crowd', x: X + x, y: path[1]!, z: Z + z, yaw, s: 0, d: 0, path, n: many, seed: rng.int(0, 65535) }); }
  house('house_a', X - 21, Z + 19, 0); house('house_b', X - 9, Z + 20, 0); house('house_a', X + 14, Z + 20, 0); house('house_b', X + 25, Z + 18, 0.3); house('house_b', X - 36, Z + 4, -Math.PI / 2); house('kura', X - 35, Z + 13, -Math.PI / 2); house('tea_hut', X + 36, Z - 2, Math.PI / 2);
  // more of the village, scattered over the fields inside and at the foot of the hills
  for (const [kind, x, z, yaw] of [['house_a', -66, 4, 0.6], ['house_b', -54, 12, 0.6], ['kura', -80, -44, 1.2], ['house_b', 76, -26, -1.4], ['house_a', 88, -40, -1.4], ['kura', 60, -4, 0.2], ['house_a', 4, 128, 0], ['house_b', 16, 130, 0], ['house_a', -164, -76, -0.9], ['house_b', 176, 20, 1.5], ['house_a', 176, 34, 1.5]] as const) if (k.clearOf(x, z) > 8 && !k.onBranch(x, z, 8)) house(kind, x, z, yaw);
  tree(PLANT.spread, X + 2, Z + 20, 1.1); tree(PLANT.weep, X - 31, Z - 11, 1.1); tree(PLANT.spread, X + 31, Z - 13, 1.1); tree(PLANT.round, X - 38, Z + 18, 1.05);

  // ---- an avenue along the start, with lamps between the trees; carp over the road
  for (let s = 58; s < 98; s += 9.6) for (const way of [-1, 1]) if (k.free(s - 1, s + 1, way)) { const p = at(s, way * (half(s, way) + 5 + rng.range(0, 0.8))); tree(rng.chance(0.6) ? PLANT.spread : PLANT.round, p.x, p.z, rng.range(0.95, 1.12)); const q = at(s + 4.8, way * (half(s, way) + 2.2)); post('bonbori', q.x, q.z, q.psi + Math.PI, 0.1); }
  for (const s of [-46, 54]) { const [a, b] = [-1, 1].map(way => { const p = at(s, way * (half(s, way) + 2.4)); return post('mast', p.x, p.z, p.psi, 0.15); }) as [PropPlacement, PropPlacement], top = Math.max(a.y, b.y) + 9.55; props.push({ type: 'own:cable', x: a.x, y: a.y, z: a.z, yaw: a.yaw, s, d: a.d, path: [a.x, top, a.z, b.x, top, b.z], n: 5, seed: rng.int(0, 65535) }); }
  // single cherries everywhere else, where they hide nobody: well inside and well outside
  for (let t = 0, made = 0; t < 400 && made < 46; t++) { const s = rng.range(100, k.L - 60), way = rng.chance(0.65) ? 1 : -1, d = way * (half(s, way) + rng.range(way > 0 ? 9 : 12, way > 0 ? 34 : 20)), p = at(s, d); if (s > from - 30 && s < to + 30 && way > 0 && Math.abs(d) < 40 || k.clearOf(p.x, p.z) < 8 || k.onBranch(p.x, p.z, 7) || !k.free(s - 5, s + 5, way) || zones.some(q => (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < (q.r + 3.5) ** 2)) continue; tree(rng.pick([PLANT.spread, PLANT.round, PLANT.wild, PLANT.spread]), p.x, p.z, rng.range(0.85, 1.12)); made++; }
}
