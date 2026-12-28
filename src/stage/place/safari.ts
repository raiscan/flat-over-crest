import { Hit, type PropPlacement } from '../../contracts.ts';
import { clamp } from '../../shared/mathx.ts';
import type { Rng } from '../../shared/rng.ts';
import { dcos, dsin, datan2 } from '../dmath.ts';
import type { Species } from '../kinds.ts';
import type { Kit } from '../props.ts';
import type { Pool } from './plain.ts';

/** An outcrop as art/place_savanna/rocks.py prints it. blocks: x, z, reach, top of each stone; rest: x, height, z, which way a lion lies there, slope along x and along z */
export interface Kopje { kind: string; reach: number; high: number; blocks: [number, number, number, number][]; rest: [number, number, number, number, number, number][] }
export const KOPJES: Kopje[] = [
  { kind: 'kopje_01', reach: 7.5, high: 5.36,
    blocks: [[-2.99, 0.17, 3.7, 2.36], [-0.6, 0, 3.7, 2.6], [1.79, -0.17, 3.7, 2.36], [3.68, -0.75, 2, 3.76], [4.32, -1.05, 2, 3.76], [3.15, 1.6, 1.35, 2.26], [3.85, 2, 1.35, 2.26], [6.3, 0.73, 1.05, 1.45], [6.7, 0.67, 1.05, 1.45], [-6.09, -2.07, 0.85, 0.9], [-5.71, -2.53, 0.85, 0.9], [1.01, -3.75, 0.8, 0.86], [1.39, -3.65, 0.8, 0.86]],
    rest: [[-1.6, 2.414, 0.5, 3.491, 0.122, -0.049], [-3.4, 2.208, -0.7, 2.88, 0.139, 0.019], [0.7, 2.538, -0.9, 3.752, -0.007, 0.109]] },
  { kind: 'kopje_02', reach: 4.8, high: 5.66,
    blocks: [[-0.39, 0.07, 2.7, 3.32], [0.39, -0.07, 2.7, 3.32], [2.69, -0.57, 0.75, 2.25], [3.1, -0.86, 0.75, 2.42], [3.5, -1.14, 0.75, 2.42], [3.91, -1.43, 0.75, 2.25], [-3.34, -1.99, 1.15, 1.47], [-2.66, -1.41, 1.15, 1.47], [-2.39, 2.75, 0.85, 0.96], [-2.01, 2.65, 0.85, 0.96], [2.37, 2.99, 0.65, 0.73], [2.43, 2.81, 0.65, 0.73]],
    rest: [] },
  { kind: 'kopje_03', reach: 4.9, high: 1.99,
    blocks: [[-1.39, -0.15, 2.7, 1.07], [0, 0, 2.7, 1.17], [1.39, 0.15, 2.7, 1.07], [-3.52, -1.07, 1.1, 1.89], [-3.08, -1.32, 1.1, 1.89], [3.5, 1.54, 0.8, 0.88], [3.9, 1.46, 0.8, 0.88], [3.18, -2.1, 0.55, 0.6], [3.22, -2.3, 0.55, 0.6]],
    rest: [[0.9, 1.096, 0.2, 3.316, -0.06, -0.052], [-1, 1.105, -0.3, 2.793, 0.09, 0.048]] },
];
const stone = (kind: string, height: number): Species => ({ kind, weight: 1, scale: [1, 1], radius: 1, height, lean: 0 });
const MOUNDS: [string, number, number][] = [['termite_01', 2.55, 0.62], ['termite_02', 1.45, 0.45], ['termite_03', 3.45, 0.85]]; // height, radius of the foot

/** an animal in a place of its own; src/gfx/animals/rest.ts reads these. y = the rock it lies on, or the water it lies in; path = how that rock slopes, along x and along z */
export const BEAST = 'beast:';
const beast = (props: PropPlacement[], rng: Rng, name: string, x: number, y: number, z: number, yaw: number, s: number, d: number, path = [0, 0]) => props.push({ type: BEAST + name, x, y, z, yaw, s, d, seed: rng.int(0, 999999), path });

/** everything that stands on the plain because somebody, or something, put it there */
export function dressPlain(k: Kit, pools: readonly Pool[], when: 'first' | 'last'): void {
  const { rng, L, props, zones, out, ground } = k;
  /** puts an outcrop down, turned by yaw, as deep as its lowest edge asks for; false when the road, a track or water is too near */
  const outcrop = (q: Kopje, s: number, d: number, yaw: number, lions: number, scale = 1): boolean => {
    const p = k.at(s, d), c = dcos(yaw), n = dsin(yaw), turned = (x: number, z: number): [number, number] => [p.x + (x * c + z * n) * scale, p.z + (-x * n + z * c) * scale]; let low = 1e9;
    if (k.onBranch(p.x, p.z, q.reach * scale + 1.5)) return false;
    for (let a = 0; a < 12; a++) { const x = p.x + dcos(a * 0.5236) * q.reach * scale, z = p.z + dsin(a * 0.5236) * q.reach * scale; if (k.clearOf(x, z) < 5.5 || k.wetAt(x, z) > 0.6) return false; low = Math.min(low, ground.height(x, z)); }
    if (p.y - low > 1.1) return false; const y = Math.min(p.y, low + 0.5) - 0.1;
    out.add(stone(q.kind, q.high), p.x, y, p.z, yaw, scale, 0, 0, rng.next()); zones.push({ x: p.x, z: p.z, r: q.reach * scale * 0.86 });
    for (const [bx, bz, r, top] of q.blocks) { const [x, z] = turned(bx, bz); if (top > 0.25) out.circle(x, z, r * scale * 0.93, y + top * scale, Hit.Rock); }
    // lions lie on top of it: far too high to be reached, and on the far side of solid rock
    for (const [bx, by, bz, turn, gx, gz] of q.rest.slice(0, lions)) { const [x, z] = turned(bx, bz); beast(props, rng, rng.chance(0.38) ? 'lion' : 'lioness', x, y + by * scale, z, yaw + turn, s, d, [gx * c + gz * n, -gx * n + gz * c]); }
    props.push({ type: 'kopje', x: p.x, y, z: p.z, yaw, s, d, seed: rng.int(0, 65535), n: q.reach * scale }); return true;
  };
  const roomy = (s: number, side: number, off: number, r: number) => { const p = k.at(s, side * (k.half(s, side) + off)); return k.clearOf(p.x, p.z) > off - 1.5 && k.wetAt(p.x, p.z) < 0.6 && !k.onBranch(p.x, p.z, r + 1) && zones.every(z => (z.x - p.x) ** 2 + (z.z - p.z) ** 2 > (z.r + r) ** 2); };

  if (when === 'first') {
    for (const p of pools) if (!p.ford) for (const side of [p.side]) k.take(p.s - 34, p.s + 34, side); else for (const side of [-1, 1]) k.take(p.s - 26, p.s + 26, side);
    // ---- outcrops: one where it closes the view through a long bend, others at a distance, none within the first view of the plain
    if (KOPJES.length) {
      const spots: [number, number, number, number][] = [[0.30, 11, 24, 3], [0.80, 12, 30, 2], [0.55, 32, 60, 2], [0.16, 48, 90, 0], [0.92, 60, 110, 0]]; // share of the road, nearest, farthest, lions
      spots.forEach(([share, lo, hi, lions], i) => {
        for (let t = 0; t < 90; t++) {
          const s = L * clamp(share + rng.range(-0.07, 0.07), 0.08, 0.97), i0 = k.ix(s), inside = k.track.road.k[i0], side = Math.abs(inside) > 0.004 && lo < 20 ? (inside > 0 ? 1 : -1) : rng.chance(0.5) ? 1 : -1, q = KOPJES[lo < 20 ? (i === 0 ? 0 : 2 % KOPJES.length) : rng.int(0, KOPJES.length - 1)];
          if (lo < 20 && !k.free(s - q.reach, s + q.reach, side)) continue; const d = side * (k.half(s, side) + q.reach + rng.range(lo, hi)); // on the outside of the bend, where one looks as one drives into it
          if (outcrop(q, s, d, rng.range(0, 6.283), lions, rng.range(0.9, 1.15))) { if (lo < 20) k.take(s - q.reach, s + q.reach, side); break; }
        }
      });
    }
    // ---- the tree of the weaver birds, near enough to see every nest
    for (let t = 0; t < 160; t++) { const s = L * rng.range(0.18, 0.46), side = rng.chance(0.5) ? 1 : -1, off = rng.range(6.5, 10); if (!k.free(s - 5, s + 5, side) || !roomy(s, side, off, 4)) continue; const v = k.add('weavers', s, side * (k.half(s, side) + off), rng.range(0, 6.283), {}, 4.6); out.circle(v.x, v.z, 0.34, v.y + 4.5, Hit.Tree); k.take(s - 5, s + 5, side); break; }
    // ---- huts beside the finish, in a ring round a trodden yard
    for (let t = 0; t < 200; t++) {
      const s = L - rng.range(70, 210), side = rng.chance(0.5) ? 1 : -1, off = rng.range(30, 46), m = k.at(s, side * (k.half(s, side) + off)); if (k.clearOf(m.x, m.z) < 27 || k.wetAt(m.x, m.z) > 0.5) continue;
      const n = 6, first = rng.range(0, 6.283), list: { x: number; z: number; yaw: number; big: boolean }[] = []; let bad = false;
      for (let i = 0; i < n; i++) { const a = first + i * 6.283 / (n + 0.8), r = 13.5 + rng.range(-1, 1.6), x = m.x + dcos(a) * r, z = m.z + dsin(a) * r; if (k.clearOf(x, z) < 9 || k.onBranch(x, z, 5) || k.wetAt(x, z) > 0.5 || Math.abs(ground.height(x, z) - m.y) > 1.6) { bad = true; break; } list.push({ x, z, yaw: datan2(-(m.x - x), -(m.z - z)) + rng.range(-0.3, 0.3), big: i % 3 === 0 }); } // the doors look into the yard
      if (bad) continue;
      for (const h of list) { const r = h.big ? 4.1 : 3; props.push({ type: h.big ? 'barn' : 'cabin', x: h.x, y: ground.height(h.x, h.z), z: h.z, yaw: h.yaw, s, d: side * (k.half(s, side) + off), seed: rng.int(0, 65535) }); zones.push({ x: h.x, z: h.z, r: r + 0.8 }); out.circle(h.x, h.z, r - 0.7, ground.height(h.x, h.z) + 4, Hit.Building); }
      zones.push({ x: m.x, z: m.z, r: 9 }); k.take(s - 16, s + 16, side); break;
    }
    // ---- at the waterhole: a hide on stilts, a boat drawn up, an open car whose people have climbed the hide
    for (const p of pools) if (!p.ford) {
      const mid = p.count >> 1, away = datan2(p.x[p.count - 1] - p.x[0], p.z[p.count - 1] - p.z[0]);
      for (let t = 0; t < 90; t++) { const a = rng.range(0, 6.283), x = p.x[mid] + dcos(a) * rng.range(30, 40), z = p.z[mid] + dsin(a) * rng.range(30, 40), e = k.clearOf(x, z); if (e < 7 || e > 26 || k.wetAt(x, z) > 0.35 || k.onBranch(x, z, 4)) continue; const y = ground.height(x, z), yaw = datan2(-(p.x[mid] - x), -(p.z[mid] - z)); props.push({ type: 'lookout', x, y: y - 0.1, z, yaw, s: p.s, d: 0, seed: 1 }); zones.push({ x, z, r: 4 }); for (const u of [-1.5, 1.5]) for (const v of [-1.5, 1.5]) out.circle(x + u * dcos(yaw) + v * dsin(yaw), z - u * dsin(yaw) + v * dcos(yaw), 0.13, y + 5, Hit.Post); break; }
      for (let t = 0; t < 60; t++) { const i = rng.int(1, p.count - 2), a = away + (rng.chance(0.5) ? 1.571 : -1.571), x = p.x[i] + dsin(a) * (p.half[i] + 1.2), z = p.z[i] + dcos(a) * (p.half[i] + 1.2); if (k.clearOf(x, z) < 6) continue; props.push({ type: 'canoe', x, y: ground.height(x, z) - 0.02, z, yaw: a + rng.range(-0.4, 0.4), s: p.s, d: 0, seed: 2 }); zones.push({ x, z, r: 2.6 }); break; }
    }
    return;
  }

  // ---------------------------------------------------------------- when people, tape and boards have their places
  // termite mounds: in loose groups, as they stand on real plains, some of them near enough to the road to be respected
  const mounds = Math.round(L / 62); let made = 0;
  for (let t = 0; t < 1500 && made < mounds; t++) {
    const s = rng.range(40, L + 60), side = rng.chance(0.5) ? 1 : -1; if (k.carver.n2.at(s / 130, side * 9 + 4) < 0.02) continue; const off = 2.4 + 34 * rng.next() ** 2 * 1, p = k.at(s, side * (k.half(s, side) + off)), kind = MOUNDS[off < 6 ? (rng.chance(0.7) ? 1 : 0) : rng.int(0, 2)], size = rng.range(0.7, 1.12), r = kind[2] * size;
    if (off < 9 && !k.free(s - 2, s + 2, side) || !roomy(s, side, off, r + 0.6)) continue; let low = p.y; for (let a = 0; a < 6; a++) low = Math.min(low, ground.height(p.x + dcos(a * 1.047) * r, p.z + dsin(a * 1.047) * r)); if (p.y - low > 0.5) continue;
    out.add(stone(kind[0], kind[1]), p.x, low - 0.05, p.z, rng.range(0, 6.283), size, (rng.next() - 0.5) * 0.12, (rng.next() - 0.5) * 0.12, rng.next()); zones.push({ x: p.x, z: p.z, r: r + 0.5 }); out.circle(p.x, p.z, r * 0.9, low + kind[1] * size * 0.85, Hit.Rock); made++;
  }
  // the open car stands where one sees far
  for (let t = 0; t < 120; t++) { const s = L * rng.range(0.08, 0.5), side = rng.chance(0.5) ? 1 : -1, off = rng.range(9, 17), p = k.at(s, side * (k.half(s, side) + off)); if (!k.free(s - 5, s + 5, side) || !roomy(s, side, off, 3.4) || !k.level(p.x, p.z, p.psi)) continue; const v = k.add('truck', s, side * (k.half(s, side) + off), p.psi + side * rng.range(0.4, 1.1), {}, 3.6); out.circle(v.x, v.z, 1.35, v.y + 2, Hit.Building); k.take(s - 5, s + 5, side); break; }
  // hippos lie together in the deep end; only backs, eyes and ears stand out of the water
  for (const p of pools) {
    const far = p.half.indexOf(Math.max(...p.half)), n = rng.int(4, 6); let there = 0; const taken: [number, number][] = [];
    for (let t = 0; t < 200 && there < n; t++) { const i = clamp(far + rng.int(-4, 4), 1, p.count - 2), a = rng.range(0, 6.283), q = rng.next() * (p.half[i] - 4.2), x = p.x[i] + dcos(a) * q, z = p.z[i] + dsin(a) * q; if (p.half[i] < 8 || k.clearOf(x, z) < 11 || k.wetAt(x, z) < 0.99 || taken.some(o => (o[0] - x) ** 2 + (o[1] - z) ** 2 < 12)) continue; taken.push([x, z]); beast(props, rng, 'hippo', x, p.y, z, rng.range(0, 6.283), p.s, 0); there++; }
  }
  // balloons went up with the sun: one far off beside the road, two ahead of everybody who comes to the finish, low enough to be seen from inside the car
  const last = k.at(L, 0), fx = -dsin(last.psi), fz = -dcos(last.psi), hand = rng.chance(0.5) ? 1 : -1, by = k.at(L * 0.42, 260 * hand);
  const sky: [number, number, number, number][] = [[by.x, by.z, 62, L * 0.42], [last.x + fx * 330 - fz * 62 * hand, last.z + fz * 330 + fx * 62 * hand, 40, L], [last.x + fx * 640 + fz * 95 * hand, last.z + fz * 640 - fx * 95 * hand, 84, L]];
  sky.forEach(([x, z, up, s], i) => props.push({ type: 'balloon' + (i & 1), x, y: ground.height(x, z) + up * rng.range(0.9, 1.15), z, yaw: rng.range(0, 6.283), s, d: 0, seed: i }));
}
