import { Hit, type PropPlacement } from '../../contracts.ts';
import { clamp } from '../../shared/mathx.ts';
import { Rng } from '../../shared/rng.ts';
import type { Coast } from '../coast.ts';
import { datan2, dcos, dsin } from '../dmath.ts';
import { WALL_KINDS, reachOf, type Species } from '../kinds.ts';
import { lap, stretchAt, type Stretch } from '../lap.ts';
import type { Kit } from '../props.ts';
import { Built } from '../built.ts';
import { ASH, ASH2, ELM, HEDGE } from './island.ts';

/** half length and half depth of the houses (art/place_coast/props.py); their front looks along -z */
const HOUSE: Record<string, [half: number, deep: number]> = { quayhouse0: [3.85, 3.6], quayhouse1: [3.15, 3.6], quayhouse2: [4.45, 3.7], cottage1: [6.3, 3.1], cottage2: [6.7, 3.0], cabin: [5.6, 3.0], barn: [4.8, 3.3], terrace0: [7.15, 3.95], terrace1: [7.15, 3.95], pub: [6.35, 3.8], church: [9.9, 3.9] };
const TOWN = ['terrace0', 'quayhouse0', 'terrace1', 'quayhouse1', 'terrace0', 'quayhouse2', 'terrace1'], VILLAGE = ['cottage1', 'cottage2', 'cabin', 'quayhouse1', 'cottage1'];
const post = (kind: string, height: number): Species => ({ kind, weight: 1, scale: [1, 1], radius: 0, height, lean: 0 });

/** What a town has once, and what looks for its place before the houses do: how far along the stretch, on which side, how far back from the road */
const LANDMARKS: [stretch: string, type: string, along: number, side: -1 | 1, off: number][] = [
  ['Station Road', 'church', 0.34, -1, 9], ['Station Road', 'pub', 0.2, 1, 5.6], ['The Drop', 'pub', 0.3, 1, 1.7], ['Hollybank', 'church', 0.3, 1, 8], ['Hollybank', 'pub', 0.55, -1, 3.2], ['Duck Bridge', 'pub', 0.72, 1, 3], ['Northport', 'pub', 0.12, 1, 1.7], ['Northport', 'church', 0.8, -1, 7]];
/** rows of the grandstand, metres from one to the next and up (art/place_island/props.py) */
const ROWS = 5, STEP = 0.82, RISE = 0.46;

/**
 * What makes the lap: stone walls an arm's length from the road, hedges, rows of houses with their steps on the kerb, trees that meet overhead; and then nothing at all, so that
 * one sees the whole island. The walls come first and leave no room; people, tents and boards find theirs behind them.
 */
export function dressIsland(k: Kit, when: 'first' | 'last'): void {
  const { rng, L, props, zones, out, ground, track, at, half } = k, road = track.road, { stretches, bridge, route } = lap(), coast = k.land.coast!; if (when === 'last') { afloat(k, coast); return; }
  /** where the sea gets to nothing is put up */ const wet = (p: { y: number }) => p.y < coast.level + coast.dry;
  /** stretches of roadside that need no wall: a house stands there, or a track goes off */
  const built: { s0: number; s1: number; side: number }[] = [], open = (s0: number, s1: number, side: number) => built.every(b => b.side !== side || s1 < b.s0 || s0 > b.s1);
  for (const b of k.carver.plan.laybys) built.push({ s0: b.s - b.len - 3, s1: b.s + b.len + 3, side: b.side }); for (const side of [-1, 1]) for (const [a, b] of [[-3, 3], [L - 3, L + 3]]) built.push({ s0: a, s1: b, side });
  built.push({ s0: -72, s1: -10, side: k.carver.calm }, { s0: L - 72, s1: L - 10, side: k.carver.calm }); // the service area before the start
  for (const b of k.carver.plan.burns) for (const side of [-1, 1]) built.push({ s0: b.s - 8, s1: b.s + 8, side });
  /** a field gate between two stones, shut today, where the wall would be: four metres, as long as two pieces of it. Nobody gets out through it, and nobody back in */
  const gates: (() => void)[] = [], gate = (at0: number, side: number) => {
    const s = 2 * Math.round(at0 / 2), near = stretchAt(s).near[side < 0 ? 0 : 1]; if (!near) { built.push({ s0: s - 4.9, s1: s + 4.9, side }); return; } if (!open(s - 1.9, s + 1.9, side)) return; built.push({ s0: s - 1.9, s1: s + 1.9, side });
    gates.push(() => {
      const put = (type: string, q: number) => { const d = side * (half(q, side) + near + 0.06), p = at(q, d); props.push({ type, x: p.x, y: p.y, z: p.z, yaw: p.psi + Math.PI / 2, s: q, d, seed: rng.int(0, 65535) }); return p; }; const a = put('pillar', s - 1.95), b = put('pillar', s + 1.95); put('fieldgate', s);
      for (const p of [a, b]) { out.circle(p.x, p.z, 0.3, p.y + 1.6, Hit.Rock); zones.push({ x: p.x, z: p.z, r: 1.5 }); } out.segment(a.x, a.z, b.x, b.z, 0.12, Math.max(a.y, b.y) + 1.15, Hit.Wall);
    });
  };
  /** 0..1 along the lap, slow: here stone, there a hedge */
  const mood = (s: number, side: number) => k.carver.n1.at(s / 210, side * 9 + 0.5);

  // ---------------------------------------------------------------- houses, with their front to the road
  const house = (type: string, s: number, side: number, off: number): boolean => {
    const [a, b] = HOUSE[type], d = side * (half(s, side) + off + b), p = at(s, d), yaw = p.psi + side * Math.PI / 2, cs = dcos(yaw), sn = dsin(yaw); let low = 1e9, high = -1e9;
    for (const u of [-a, 0, a]) for (const v of [-b, b]) { const x = p.x + cs * u + sn * v, z = p.z - sn * u + cs * v; if (k.clearOf(x, z) < Math.min(off - 0.45, 4) || k.onBranch(x, z, 1.5) || coast.edge(x, z) < 7) return false; const y = ground.height(x, z); if (y < coast.level + coast.dry) return false; low = Math.min(low, y); high = Math.max(high, y); }
    if (high - low > 3.2 || props.some(q => HOUSE[q.type] && (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < (a + HOUSE[q.type][0]) ** 2 * 0.8 && Math.abs(q.s - s) > 40)) return false;
    const front = at(s, side * (half(s, side) + off)).y, y = Math.min(p.y + 0.45, Math.max(front - 0.05, p.y - 0.3)); props.push({ type, x: p.x, y, z: p.z, yaw, s, d, seed: rng.int(0, 65535) }); out.segment(p.x - cs * (a - b * 0.5), p.z + sn * (a - b * 0.5), p.x + cs * (a - b * 0.5), p.z - sn * (a - b * 0.5), b, y + 5, Hit.Building);
    for (const u of [-a * 0.6, 0, a * 0.6]) zones.push({ x: p.x + cs * u, z: p.z - sn * u, r: b + 1.6 }); k.yards.round.push({ x: p.x, z: p.z, yaw, long: a + 2.4, front: b + off + 1, back: b + 1.7 }); return true;
  };
  /** a landmark that stands back from the road has a wall in front of it like everything else, but no second house */
  const taken: { s0: number; s1: number; side: number }[] = [], vacant = (s0: number, s1: number, side: number) => open(s0, s1, side) && taken.every(b => b.side !== side || s1 < b.s0 || s0 > b.s1);
  const settle = (type: string, mid: number, side: number, off: number): boolean => { const a = HOUSE[type][0]; if (!vacant(mid - a - 0.4, mid + a + 0.4, side) || Math.abs(mid - bridge) < 34 || !house(type, mid, side, off)) return false; (off < 2.4 ? built : taken).push({ s0: mid - a - 0.2, s1: mid + a + 0.2, side }); return true; };
  // the grandstand, across the road from the service area, just after the line; every row has its people
  { const side = -k.carver.calm, off = 5.4, mid = 26, long = 8, D = side * (half(mid, side) + off + 2.7), p = at(mid, D), yaw = p.psi + side * Math.PI / 2, cs = dcos(yaw), sn = dsin(yaw); let y = 1e9; for (const u of [-long, 0, long]) for (const v of [-2.6, 2]) y = Math.min(y, ground.height(p.x + cs * u + sn * v, p.z - sn * u + cs * v)); taken.push({ s0: mid - long - 1.5, s1: mid + long + 1.5, side });
    props.push({ type: 'stand', x: p.x, y, z: p.z, yaw, s: mid, d: D, seed: 3 }); out.segment(p.x - cs * long, p.z + sn * long, p.x + cs * long, p.z - sn * long, 2.5, y + 4.5, Hit.Building); for (const u of [-6, 0, 6]) zones.push({ x: p.x + cs * u, z: p.z - sn * u, r: 5 });
    for (let i = 0; i < ROWS; i++) { const v = -2.15 + i * STEP, floor = y + 0.335 + i * RISE, path: number[] = []; for (const u of [-long + 0.5, 0, long - 0.5]) path.push(p.x + cs * u + sn * v, floor, p.z - sn * u + cs * v); props.push({ type: 'crowd', x: path[3], y: floor, z: path[5], yaw, s: mid, d: D, path, floor, n: 12 + (i * 5) % 4, seed: rng.int(0, 65535) }); } }
  for (const [name, type, f, side, off] of LANDMARKS) { const p = stretches.find(q => q.name === name)!; for (const q of [0, 12, -12, 24, -24, 38, -38, 54, -54, 72, -72]) if (settle(type, p.s0 + (p.s1 - p.s0) * f + q, side, off) || settle(type, p.s0 + (p.s1 - p.s0) * f + q, -side, off)) break; }
  for (const p of stretches) if (p.sides === 'town' || p.sides === 'village' || p.sides === 'shore') for (const side of [-1, 1]) {
    if (p.sides === 'shore' && side < 0) continue; const town = p.sides === 'town', list = town ? TOWN : VILLAGE, first = p.name === 'Station Road';
    for (let s = p.s0 + 14; s < p.s1 - 12;) {
      const want = rng.pick(list), off = first ? rng.range(5.5, 7) : town ? 1.35 + rng.range(0, 0.5) : rng.chance(0.55) ? 1.3 : rng.range(3.4, 5.5), fits = (t: string) => s + 2 * HOUSE[t][0] < p.s1 - 4 && settle(t, s + HOUSE[t][0], side, off), share = first ? 0.8 : town ? 0.96 : p.sides === 'shore' ? 0.34 : 0.62;
      // a long row does not follow a bend: there the narrow house stands
      const type = !rng.chance(share) ? null : fits(want) ? want : want !== 'quayhouse1' && fits('quayhouse1') ? 'quayhouse1' : null;
      s += type ? 2 * HOUSE[type][0] + (town ? rng.range(0.1, 0.7) : rng.range(1.5, 14)) : town ? rng.range(4, 9) : HOUSE[want][0] * 2 + rng.range(0, 5);
    }
  }

  // streets are gravel from the houses to the road, with a footpath along it; so is the place before the start. The lap goes on where it began, so what lies there is named twice
  const street = (s0: number, s1: number, side: number, wide: number, paved: boolean) => { for (const q of [0, L, -L]) if (s1 + q > road.s0 && s0 + q < road.s0 + road.count) k.yards.along.push({ s0: s0 + q, s1: s1 + q, side, wide, paved }); };
  for (const p of stretches) if (p.sides === 'town') for (const side of [-1, 1]) street(p.s0, p.s1, side, p.name === 'Station Road' ? 15 : 11, true);
  street(-78, 2, k.carver.calm, 14, false); street(-78, 2, -k.carver.calm, 1.2, false);

  // ---------------------------------------------------------------- what flies past at the edge of sight: gates, a line of poles with its wires, trees close to the wall, people behind it
  for (const b of k.carver.plan.branches) gate(b.s, b.side);
  for (const p of stretches) if (p.sides === 'walls' || p.sides === 'avenue') for (const side of [-1, 1]) for (let s = p.s0 + 40 + 30 * (side + 1); s < p.s1 - 30; s += rng.range(95, 170)) gate(s, side);
  const poles = (name: string, side: number) => { const p = stretches.find(q => q.name === name)!; let last: { x: number; y: number; z: number } | null = null;
    for (let s = p.s0 + 12; s < p.s1 - 8; s += 34) { const d = side * (half(s, side) + p.near[side < 0 ? 0 : 1] + 0.95), q = at(s, d); if (wet(q) || k.clearOf(q.x, q.z) < 1 || k.onBranch(q.x, q.z, 0.6)) { last = null; continue; }
      const y = q.y - 0.1; props.push({ type: 'telegraph', x: q.x, y, z: q.z, yaw: q.psi, s, d, seed: rng.int(0, 65535) }); out.circle(q.x, q.z, 0.15, y + 7, Hit.Tree); zones.push({ x: q.x, z: q.z, r: 1.3 });
      if (last) props.push({ type: 'wire', x: (last.x + q.x) / 2, y: ground.height((last.x + q.x) / 2, (last.z + q.z) / 2), z: (last.z + q.z) / 2, yaw: q.psi, s: s - 17, d, path: [last.x, last.y, last.z, q.x, y, q.z], seed: 1 }); last = { x: q.x, y, z: q.z }; } };
  poles('The Long Mile', 1); poles('Long Meadow', -1); poles('Home Fields', 1);
  const folk = (p: Stretch, every: [number, number]) => { for (let s = p.s0 + rng.range(60, 140); s < p.s1 - 60; s += rng.range(...every)) { const side = rng.chance(0.5) ? 1 : -1, long = rng.range(5, 10), d = (q: number) => side * (half(q, side) + 4.8), m = at(s, d(s)); if (k.clearOf(m.x, m.z) < 4.4 || k.onBranch(m.x, m.z, 6) || k.wetAt(m.x, m.z) > 0.5) continue;
    const path = k.run(s - long / 2, s + long / 2, d, 1.5); if (path.some((_, i) => i % 3 === 0 && (k.clearOf(path[i], path[i + 2]) < 4.3 || path[i + 1] < coast.level + coast.dry || homes.touches(path[i], path[i + 2], 0.5)))) continue; props.push({ type: 'crowd', x: m.x, y: m.y, z: m.z, yaw: m.psi + side * Math.PI / 2, s, d: d(s), path, n: Math.round(long * 0.8), seed: rng.int(0, 65535) }); k.clearRun(path, 1.7); } };
  const homes = new Built(out.segments); for (const p of stretches) if (p.sides !== 'wood' && p.sides !== 'mountain') folk(p, p.sides === 'town' ? [42, 80] : p.sides === 'village' ? [60, 120] : p.sides === 'shore' ? [260, 420] : p.sides === 'bare' ? [420, 700] : [150, 280]);

  // ---------------------------------------------------------------- walls and hedges
  const rail = new Rng(k.spec.seed, 6);
  const wall = (s: number, side: number, off: number, tall: number, long = 2) => { // two metres of dry stone, along the road and as steep as it
    const a = at(s, side * (half(s, side) + off)), b = at(s + long, side * (half(s + long, side) + off)), dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, flat = Math.sqrt(dx * dx + dz * dz), yaw = datan2(-dz, dx), tilt = datan2(dy, flat), size = Math.max(flat / 2, tall / 1.1) * 1.02; if (k.clearOf((a.x + b.x) / 2, (a.z + b.z) / 2) < 0.35) return;
    out.add(post(rail.pick(WALL_KINDS), 1.1), (a.x + b.x) / 2, (a.y + b.y) / 2 - 0.09, (a.z + b.z) / 2, yaw, size, dsin(yaw) * tilt, dcos(yaw) * tilt, rail.next()); out.segment(a.x, a.z, b.x, b.z, 0.3, Math.max(a.y, b.y) + tall - 0.05, Hit.Wall);
  };
  /** what is planted has to wait until every wall stands, so that none of it reaches into one */
  const wishes: (() => void)[] = []; let stone: Built;
  const plant = (q: Species, s: number, d: number, size: number, solid: boolean) => { const p = at(s, d); if (wet(p) || k.clearOf(p.x, p.z) < 0.7 || stone.touches(p.x, p.z, reachOf(q, size))) return; out.add(q, p.x, p.y - 0.08, p.z, rail.next() * 6.283, size, (rail.next() - 0.5) * 0.1, (rail.next() - 0.5) * 0.1, rail.next()); if (solid) { out.circle(p.x, p.z, q.radius * size, p.y + q.height * size, Hit.Tree); zones.push({ x: p.x, z: p.z, r: 1.6 }); } };
  /** near a bend that nobody takes flat out the wall goes on: there it would pay to leave the road */
  const turning = (s: number) => route.features.some(f => f.radius < 190 && s > f.s0 - 60 && s < f.s1 + 60);
  const row = (p: Stretch, side: number) => { const near = p.near[side < 0 ? 0 : 1]; if (!near) return; for (let s = Math.ceil(p.s0 / 2) * 2; s < p.s1; s += 2) {
    if (!open(s, s + 2, side)) { if (p.sides !== 'mountain') for (const q of [s, s + 1]) if (open(q, q + 1, side) && !open(q - 1, q, side) !== !open(q + 1, q + 2, side)) wall(q, side, near, p.tall, 1); continue; } // beside a house the last metre is filled as well
    const m = mood(s, side), hedge = (p.sides === 'walls' || p.sides === 'avenue') && m > 0.02;
    if (p.sides === 'mountain' && side > 0 && m > 0.05 && !turning(s)) { if (s % 8 === 0) stake(s, side, 1.5); continue; } // above the last fields there is only wire on this side
    if (Math.abs(s - bridge) < 26) { wall(s, side, 0.66, 1); continue; } // the parapets of the bridge
    wall(s, side, near, p.tall); const q = at(s + 1, side * (half(s + 1, side) + near)); zones.push({ x: q.x, z: q.z, r: 1.05 }); if (hedge) wishes.push(() => { const size = rail.range(0.31, 0.42); plant(HEDGE, s + rail.range(0.5, 1.5), side * (half(s, side) + near + 0.5 + reachOf(HEDGE, size)), size, false); });
  } };
  function stake(s: number, side: number, off: number) { const p = at(s, side * (half(s, side) + off)); if (wet(p)) return; props.push({ type: 'snowpole', x: p.x, y: p.y, z: p.z, yaw: p.psi, s, d: side * (half(s, side) + off), seed: rng.int(0, 65535) }); out.circle(p.x, p.z, 0.03, p.y + 1.7, Hit.Pole); }
  for (const g of gates) g();
  for (const p of stretches) for (const side of [-1, 1]) {
    row(p, side);
    if (p.sides === 'walls' && p.name !== 'The Long Mile') for (let s = p.s0 + 20 + 17 * (side + 1); s < p.s1 - 15; s += rng.range(36, 64)) if (open(s - 1, s + 1, side)) { const near = p.near[side < 0 ? 0 : 1], q = rng.chance(0.5) ? ELM : ASH, size = rng.range(0.9, 1.2), S = s; wishes.push(() => plant(q, S, side * (half(S, side) + near + 0.5 + Math.max(0.9, reachOf(q, size))), size, true)); }
    if (p.sides === 'bare') for (let s = Math.ceil(p.s0 / 25) * 25; s < p.s1; s += 25) stake(s, side, 1.3);
    // trees that meet over the road, in rows somebody planted two hundred years ago
    if (p.sides === 'avenue' || p.sides === 'wood') for (let s = p.s0 + 6; s < p.s1 - 6; s += rng.range(p.sides === 'avenue' ? 8 : 11, p.sides === 'avenue' ? 11 : 22)) if (open(s - 1, s + 1, side)) { const near = p.near[side < 0 ? 0 : 1], q = p.sides === 'avenue' ? rng.chance(0.6) ? ELM : ASH : rng.chance(0.5) ? ASH2 : ASH, size = rng.range(0.9, 1.15), more = rng.range(0, 0.6), S = s; wishes.push(() => plant(q, S, side * (half(S, side) + near + 0.5 + Math.max(0.9, reachOf(q, size)) + more), size, true)); }
  }

  stone = new Built(out.segments); for (const wish of wishes) wish();

  // ---------------------------------------------------------------- where one would hit a house at the end of a straight: straw
  for (const b of k.bends) { const p = stretches.find(q => b.apex >= q.s0 && b.apex < q.s1); if (!p || p.sides !== 'town' && p.sides !== 'village' || b.grade > 4 || b.angle < 0.6 || b.s0 < 40 || b.s1 > L - 40) continue;
    for (let s = b.s0 + (b.apex - b.s0) * 0.35; s < b.apex + 6; s += 1.55) { const d = b.dir * (half(s, b.dir) + 1.0), q = at(s, d); if (k.clearOf(q.x, q.z) < 0.35) continue; props.push({ type: 'bale', x: q.x, y: q.y, z: q.z, yaw: q.psi + Math.PI / 2, s, d, seed: rng.int(0, 65535) }); out.circle(q.x, q.z, 0.55, q.y + 0.95, Hit.Bale); } }
  // lamps, and beside every pub the two red boxes, wherever nothing else stands
  const iron = (type: string, s: number, side: number, off: number, r: number) => { const d = side * (half(s, side) + off), q = at(s, d); if (stone.touches(q.x, q.z, r + 0.05) || k.clearOf(q.x, q.z) < 0.9 || k.onBranch(q.x, q.z, 1)) return; props.push({ type, x: q.x, y: q.y, z: q.z, yaw: q.psi + side * Math.PI / 2, s, d, seed: rng.int(0, 65535) }); out.circle(q.x, q.z, r, q.y + 2.4, Hit.Tree); zones.push({ x: q.x, z: q.z, r: r + 0.9 }); };
  for (const p of stretches) if (p.sides === 'town' || p.sides === 'village') for (const side of [-1, 1]) for (let s = p.s0 + 18 + 14 * side; s < p.s1 - 10; s += 34) iron('streetlamp', s, side, p.name === 'Station Road' ? 2.5 : p.near[side < 0 ? 0 : 1] + 0.62, 0.1);
  for (const q of props.filter(q => q.type === 'pub')) { const side = Math.sign(q.d), off = Math.max(1.75, Math.abs(q.d) - half(q.s, side) - HOUSE.pub[1] - 0.4); iron('phone', q.s + 7.6, side, off, 0.5); iron('letters', q.s + 9.2, side, off, 0.26); }
  // flags in the villages, in the towns every other time small ones across the whole street
  for (const p of stretches) if (p.sides === 'town' || p.sides === 'village') for (let s = p.s0 + 30, i = 0; s < p.s1 - 20; s += 46, i++) if (p.sides === 'town' && i % 2 === 0) { const q = at(s, (half(s, 1) - half(s, -1)) / 2), wide = half(s, 1) + half(s, -1) + 1.5; props.push({ type: 'bunting', x: q.x, y: q.y, z: q.z, yaw: q.psi, s, d: 0, n: wide, seed: rng.int(0, 65535) }); for (const side of [-1, 1]) { const e = at(s, side * (half(s, side) + 0.75)); out.circle(e.x, e.z, 0.03, e.y + 1.7, Hit.Pole); } } else for (const side of [-1, 1]) if (Math.abs(s - bridge) > 30) { const d = side * (half(s, side) + 0.62), q = at(s, d); props.push({ type: 'flags', x: q.x, y: q.y, z: q.z, yaw: q.psi, s, d, n: 1, seed: rng.int(0, 65535) }); }
  // the lighthouse on its cape, white, seen from the mountain and from the harbour
  { const { x, z } = coast.light; let y = 1e9; for (let q = 0; q < 8; q++) y = Math.min(y, ground.height(x + 3.4 * dcos(q * 0.7854), z + 3.4 * dsin(q * 0.7854))); if (k.clearOf(x, z) > 9 && y > 2) { props.push({ type: 'lighthouse', x, y, z, yaw: 0, s: L - 1200, d: 0, seed: 1 }); out.circle(x, z, 4.4, y + 22, Hit.Building); zones.push({ x, z, r: 9 }); } }
}

/** sails off the beaches, where the road looks at the water */
function afloat({ rng, props, at }: Kit, coast: Coast): void {
  const { stretches } = lap(), sands = stretches.find(p => p.name === 'Kirk Sands')!, port = stretches.find(p => p.name === 'Northport')!, home = stretches.find(p => p.name === 'Home Fields')!;
  const sail = (type: string, s: number, out: number) => { // straight away from the island, `out` metres
    const p = at(s, 0), e = 40, gx = coast.rough(p.x + e, p.z) - coast.rough(p.x - e, p.z), gz = coast.rough(p.x, p.z + e) - coast.rough(p.x, p.z - e), l = Math.sqrt(gx * gx + gz * gz) || 1, x = p.x - gx / l * out + rng.range(-60, 60), z = p.z - gz / l * out + rng.range(-60, 60); if (coast.rough(x, z) > -60) return;
    props.push({ type, x, y: coast.level, z, yaw: rng.range(0, 6.283), s, d: 0, n: 1, seed: rng.int(0, 65535) } as PropPlacement); };
  for (const f of [0.25, 0.5, 0.8]) sail('sailer', sands.s0 + (sands.s1 - sands.s0) * f, rng.range(180, 420)); sail('trawler', sands.s0 + 500, 620); sail('sailer', port.s1 - 80, 260); sail('sailer', clamp(home.s1 - 500, 0, 1e9), 420); sail('sailer', port.s1 - 200, 420);
}
