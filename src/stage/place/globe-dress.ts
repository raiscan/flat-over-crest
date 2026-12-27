import { Hit, type PropPlacement } from '../../contracts.ts';
import { dcos, dsin } from '../dmath.ts';
import { sp, type Species } from '../kinds.ts';
import type { Kit } from '../props.ts';
import { GLOBE } from './globe.ts';

/** the big tree of the village (assets/plants/noel_tree.glb), and how many times as large it stands here; spruces that can be dressed in lights */
const BIG = { ...sp('noel_tree', 1, 1, 1, 0.45, 17.2, 0), crown: 5.4 }, TALL = 2.8, SPRUCE: (Species & { crown: number })[] = [{ ...sp('snow_spruce_03', 1, 1, 1, 0.15, 8.7, 0), crown: 2.3 }, { ...sp('snow_spruce_04', 1, 1, 1, 0.2, 13.6, 0), crown: 3.1 }];
/** half the length and width of the workshop, and how far its benches stand into the room (art/rallycross/props.py) */
const SHOP = { long: 8, wide: 5.3, bench: 4.8 };

/** Snow Globe: one enormous tree in the middle, a workshop over the longer way, houses, lanterns and lights on ropes, and everything that lies under a tree */
export function dressGlobe(k: Kit, when: 'first' | 'last'): void {
  if (when === 'last') return;
  const { props, out, zones, rng, ground, at, half } = k, lane = k.carver.plan.branches.find(b => b.to !== undefined)!, floor = GLOBE.plan.floor!, side = lane.side;
  const put = (type: string, x: number, z: number, yaw: number, more: Partial<PropPlacement> = {}, clear = 1) => { const p: PropPlacement = { type, x, y: ground.height(x, z), z, yaw, s: 0, d: 0, seed: rng.int(0, 65535), ...more }; props.push(p); zones.push({ x, z, r: clear }); return p; };
  const soft = (type: string, x: number, z: number, yaw: number, r: number, tall: number, kind: 4 | 5 = Hit.Bush) => { const p = put(type, x, z, yaw, {}, r + 0.5); out.circle(x, z, r, p.y + tall, kind); return p; };
  /** a tree in lights; `gay`: in all colours */
  const lit = (q: Species & { crown: number }, x0: number, z0: number, big: number, gay: number) => { const x = Math.fround(x0), z = Math.fround(z0), y = ground.height(x, z) - 0.12 * big, yaw = Math.fround(rng.next() * 6.2832); if (k.clearOf(x, z) < q.crown * big + 0.5 || k.onBranch(x, z, q.crown * big + 0.6)) return; out.add(q, x, y, z, yaw, big, 0, 0, rng.next()); out.circle(x, z, q.radius * big, y + q.height * big, Hit.Tree); props.push({ type: 'lit', x, y, z, yaw, s: 0, d: 0, n: gay, seed: rng.int(0, 65535) }); zones.push({ x, z, r: q.crown * big * 0.8 }); return { x, y, z, yaw }; };
  const beside = (s: number, d: number): [number, number, number] => { const p = at(s, d); return [p.x, p.z, p.psi]; };
  /** lights from mast to mast */
  const garland = (a: readonly [number, number], b: readonly [number, number], gay: number, high = 5.05) => { const [p, q] = [a, b].map(([x, z]) => { const m = put('mast', x, z, 0, {}, 0.8); out.circle(x, z, 0.12, m.y + 5, Hit.Post); return m; }) as [PropPlacement, PropPlacement]; props.push({ type: 'garland', x: p.x, y: p.y, z: p.z, yaw: 0, s: 0, d: 0, n: gay, path: [p.x, p.y + high, p.z, q.x, q.y + high, q.z], seed: rng.int(0, 65535) }); };

  // ---- the tree, a star on it, a ring of lanterns, parcels, and children's things all about it
  const X = -8, Z = -12, R = BIG.crown * TALL, tree = lit(BIG, X, Z, TALL, 1)!; props.push({ type: 'star', ...tree, yaw: 0, s: 0, d: 0, n: TALL, seed: 5 }); zones.push({ x: X, z: Z, r: R + 14 });
  for (let i = 0; i < 20; i++) { const a = i * 0.31416; soft('lantern', X + dcos(a) * (R + 3.5), Z + dsin(a) * (R + 3.5), a, 0.12, 1.7, Hit.Post); }
  for (let i = 0; i < 44; i++) { const a = i * 2.39996, r = R * 0.6 + 6 * rng.next(); soft('gift', X + dcos(a) * r, Z + dsin(a) * r, rng.next() * 6.28, 0.3, 0.45); }
  for (let i = 0; i < 7; i++) { const a = 0.4 + i * 0.9; soft('snowman', X + dcos(a) * (R + 6.5), Z + dsin(a) * (R + 6.5), Math.PI / 2 - a + Math.PI, 0.42, 1.5); }
  for (let i = 0; i < 14; i++) { const a = i * 0.4488 + 0.13, b = a + 0.4488; garland([X + dcos(a) * (R + 11), Z + dsin(a) * (R + 11)], [X + dcos(b) * (R + 11), Z + dsin(b) * (R + 11)], i % 2); }
  { const s = put('sleigh', X + 12, Z + 22, 2.6, { n: 1 }, 3); out.circle(s.x, s.z, 1.3, s.y + 1.4, Hit.Building); for (const [x, z, yaw] of [[18, 26, 1], [23, 24, -0.6], [21, 30, 2.2], [27, 28, 0.4]] as const) put('reindeer', X + x, Z + z, yaw, {}, 2); }
  for (const [x, z, yaw, n] of [[-28, 18, -1.0, 7], [31, 4, 1.5, 6], [-24, -24, -2.3, 6]] as const) { const path: number[] = [], c = dcos(yaw), s = dsin(yaw); for (let u = -5; u <= 5; u += 2.5) path.push(X + x + c * u, ground.height(X + x + c * u, Z + z - s * u), Z + z - s * u); props.push({ type: 'crowd', x: X + x, y: path[7]!, z: Z + z, yaw: yaw + 0, s: 0, d: 0, path, n, seed: rng.int(0, 65535) }); }
  for (const [kind, x, z, yaw] of [[0, -56, 18, -1.2], [2, 48, 30, 1.0], [1, 54, -12, 1.6], [1, -60, -40, -1.9]] as const) { const q = put('house', X + x, Z + z, yaw, { n: kind }, 8); q.y -= 0.05; const [w, d] = ([[8.4, 6.2], [6.2, 7.4], [10.6, 6.4]] as const)[kind]!, u = Math.max(0, w - d) / 2; out.segment(q.x - dcos(yaw) * u, q.z + dsin(yaw) * u, q.x + dcos(yaw) * u, q.z - dsin(yaw) * u, Math.min(w, d) / 2, q.y + 5, Hit.Building); }

  // ---- the workshop: only its walls and benches are solid, and it is as long as its floor of boards
  const q = floor.at, psi = lane.psi[q]!, cx = lane.x[q]!, cz = lane.z[q]!, cs = dcos(psi), sn = dsin(psi), y = lane.y[q]!, on = (u: number, v: number): [number, number] => [cx + cs * u + sn * v, cz - sn * u + cs * v]; // u to the right, v backwards
  props.push({ type: 'workshop', x: cx, y: y + 0.02, z: cz, yaw: psi, s: lane.s + q, d: side * 19, seed: 9 }); for (const v of [-9, -4.5, 0, 4.5, 9]) { const [x, z] = on(0, v); zones.push({ x, z, r: 9 }); }
  for (const u of [-1, 1]) { const a = on(u * SHOP.bench, -SHOP.long), b = on(u * SHOP.bench, SHOP.long); out.segment(a[0], a[1], b[0], b[1], 0.34, y + 4, Hit.Building); }
  for (const v of [-4, 0, 4]) { const [x, z] = on(0, v); props.push({ type: 'glow', x, y: y + 3.4, z, yaw: 0, s: 0, d: 0, n: 3.2 }); } for (const v of [-9.6, 9.6]) { const [x, z] = on(0, v); props.push({ type: 'glow', x, y: y + 3.6, z, yaw: 0, s: 0, d: 0, n: 2.4 }); }
  for (const v of [-10.8, 10.8]) for (const u of [-1, 1]) { const [x, z] = on(u * 5.6, v); soft('cane', x, z, psi, 0.12, 1.4, Hit.Post); const [a, b] = on(u * 7.4, v * 0.92); soft('snowman', a, b, psi + (v > 0 ? Math.PI : 0), 0.42, 1.5); }

  /** in front of a board that says where the longer way goes: there nothing may stand */
  const hides = (x: number, z: number) => props.some(p => p.type.startsWith('joker') && Math.abs((x - p.x) * dcos(p.yaw) - (z - p.z) * dsin(p.yaw)) < 4 && (x - p.x) * dsin(p.yaw) + (z - p.z) * dcos(p.yaw) < 0 && (x - p.x) ** 2 + (z - p.z) ** 2 < 900);
  // ---- along the road: lanterns outside the bends, lights over the start, spruces in lights all round, at the foot of the wood
  for (const s of [-44, 58, 78]) garland(beside(s, -(half(s, -1) + 2.6)).slice(0, 2) as [number, number], beside(s, half(s, 1) + 2.6).slice(0, 2) as [number, number], s === 58 ? 1 : 0);
  for (const b of k.bends) { const o = b.dir; if (o === side && b.s1 > lane.s && b.s0 < lane.to!) continue; for (let s = b.s0; s <= b.s1; s += 9) { const d = o * (half(s, o) + 7.4), [x, z, w] = beside(s, d); if (k.clearOf(x, z) > 5 && !k.onBranch(x, z, 2) && !hides(x, z)) soft('lantern', x, z, w, 0.12, 1.7, Hit.Post); } }
  for (let i = 14; i < lane.count - 14; i += 12) if (Math.abs(i - q) > 14) for (const e of [-1, 1]) { const x = lane.x[i]! + dcos(lane.psi[i]!) * e * (lane.half + 1.7), z = lane.z[i]! - dsin(lane.psi[i]!) * e * (lane.half + 1.7); if (k.clearOf(x, z) > 2 && !hides(x, z)) soft('lantern', x, z, lane.psi[i]!, 0.12, 1.7, Hit.Post); }
  for (let s = 8, i = 0; s < k.L; s += 32, i++) for (const way of [-1, 1] as const) { const d = way * (half(s, way) + (way === side ? 27 : 17) + rng.range(-2, 3)), [x, z] = beside(s + rng.range(-4, 4), d); if ((x - X) ** 2 + (z - Z) ** 2 < 2500 || zones.some(o => o.r > 1.5 && (o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + 2) ** 2) || way !== side && i % 3) continue; lit(SPRUCE[i % 2]!, x, z, rng.range(0.7, 1), i % 4 === 1 ? 1 : 0); }
}
