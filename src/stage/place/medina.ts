import { Surface, type StageSpec } from '../../contracts.ts';
import { lerp, saturate, smoothstep } from '../../shared/mathx.ts';
import type { Noise2 } from '../../shared/noise.ts';
import { datan2, dcos, dsin } from '../dmath.ts';
import { sp } from '../kinds.ts';
import type { Later } from '../places.ts';
import type { Kit } from '../props.ts';
import { carpet, course } from './carpet.ts';
import { fountain, jars, palm, stall } from './decor.ts';
import { gate } from './links.ts';
import { Mason, type Piece } from './masonry.ts';

/**
 * Dust Run, 8: The Mud City. Through the gate and into the alleys: walls an arm's length away on both sides, round one corner after the other, under arches and past the market, up to the roofs and
 * down again. Then the last corner, and all that room: the great square, the tower, and everybody who has been waiting. Evening, and the walls are gold.
 */
const LONG = 3337;
const ground = carpet([[0, 0, 0], [0, 250, 22], [-105, 275, 15], [-122, 420, 15], [-20, 455, 18], [0, 600, 14], [130, 622, 14], [150, 790, 20], [45, 850, 15], [30, 1010, 14], [165, 1045, 15], [190, 1210, 22], [80, 1290, 18], [62, 1450, 15], [-85, 1478, 15], [-108, 1640, 17], [12, 1690, 15], [30, 1860, 18], [165, 1900, 15], [180, 2090, 20], [70, 2160, 26], [60, 2540, 0]], LONG,
  course([[-90, 20], [140, 20], [700, 23], [1250, 32], [1750, 27], [2300, 35], [2800, 29], [3250, 27], [3540, 27]]));
/** the wall of the city stands here, and the great square begins here (metres of the road) */
const WALL = 66, SQUARE = 3272;
/** the great square on the map: middle, and half its size */
const PLAZA = { x: 60, n: 2582, w: 74, l: 102 } as const;

function land(_: StageSpec, N: Noise2, M: Noise2): (u: number, v: number) => number {
  return (x, z) => {
    const n = -z, { far, high } = ground().read(x, z), out = Math.max(smoothstep(320, 520, Math.abs(x - 30)), smoothstep(40, -120, n), smoothstep(2760, 2940, n)); let h = high + 0.25 * smoothstep(4, 20, far) * M.at(x / 21, n / 21);
    if (out > 0) { const long = Math.sqrt(N.at(x / 190 + 0.6 * M.at(x / 420, n / 420) + 20, n / 480) ** 2 + 0.008); h = lerp(h, 20 + 13 * (1 - saturate(long * 1.5)) ** 2 * smoothstep(20, 160, far) + 3 * N.at(x / 300, n / 300), out); }
    return h;
  };
}

/** a front of houses along both sides of the road from one metre to another: every house stands where the last one ended, so nobody gets out between them */
export function front(k: Kit, m: Mason, from: number, to: number, gap: (s: number) => number, house: (x: number, n: number, yaw: number, deep: number, wide: number, e: number, s: number) => void, deep = 8): void {
  const { at, half, rng } = k; for (const e of [-1, 1]) { let s = from, a = at(s, e * (half(s, e) + gap(s))); while (s < to) {
    const bend = Math.abs(k.track.road.k[k.ix(s + 4)]!), step = bend > 0.02 ? 3.2 : rng.range(7, 12), s1 = Math.min(to, s + step), b = at(s1, e * (half(s1, e) + gap(s1))), dx = b.x - a.x, dz = b.z - a.z, wide = Math.sqrt(dx * dx + dz * dz); s = s1; if (wide < 0.4) { a = b; continue; }
    const yaw = datan2(-dx, -dz), ox = e * dcos(yaw), oz = -e * dsin(yaw), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2; let d = deep; const fits = (q: number) => [-0.45, 0, 0.45].every(t => k.clearOf(mx + ox * q + dx * t, mz + oz * q + dz * t) > gap(s) - 0.35); while (d > 1 && !(fits(d) && fits(d / 2))) d -= 1; d = Math.max(0.8, d);
    house(mx + ox * d / 2, -(mz + oz * d / 2), yaw, d, wide + 0.25, e, s); a = b;
  } }
}

function dress(k: Kit, when: 'first' | 'last'): void {
  if (when === 'last') return; const m = new Mason(k), { rng, at, half, props } = k, mud: Piece = { stuff: 'mud', tone: 0.6 };
  { const p = at(WALL, 0); gate(m, { x: p.x, n: -p.z, yaw: p.psi, up: p.y }, 170); }
  front(k, m, WALL + 14, SQUARE - 12, () => 1.25, (x, n, yaw, deep, wide, e) => {
    const high = deep < 3 ? 3.4 : rng.pick([4.2, 5.4, 6.8, 8.2]), tone = rng.range(0.35, 0.85); m.put(x, n, yaw, deep, high, wide, { ...mud, tone, windows: high > 5 && deep > 3 ? 'small' : 'none', solid: true }); if (deep > 3 && rng.chance(0.55)) m.put(x, n, yaw, deep + 0.2, 0.5, wide, { ...mud, tone: tone - 0.15, up: high, solid: false });
    if (wide > 6 && rng.chance(0.22)) { const c = dcos(yaw), si = dsin(yaw), out = -e * (deep / 2 + 0.55); m.put(x + c * out, n + si * out, yaw, 1.3, 0.1, wide * 0.6, { stuff: 'cloth', tone: rng.next(), up: 2.7, solid: false }); }
  });
  // rooms over the alley, on beams, arches from wall to wall, cloths that keep the sun out, and lamps under them
  const road = k.track.road, straight = (s: number) => Math.abs(road.k[k.ix(s)]!) < 0.01, over = (s: number) => half(s, 1) + half(s, -1) + 4.6;
  for (const s of [430, 800, 1230, 1540, 1990, 2420, 2900]) { const p = at(s, 0), w = over(s); if (!straight(s)) continue; m.put(p.x, -p.z, p.psi, w, 3, 6, { ...mud, windows: 'small', up: 5.2, solid: false }); for (let q = -2; q <= 2; q++) { const b = at(s + q * 1.3, 0); m.put(b.x, -b.z, b.psi, w, 0.22, 0.22, { stuff: 'wood', tone: 0.2, up: 4.98, solid: false }); } }
  for (const s of [250, 545, 1050, 1390, 1840, 2210, 2560, 2760, 3110]) { if (!straight(s)) continue; const p = at(s, 0), w = over(s) + 1.6; m.put(p.x, -p.z, p.psi, w, 6.6, 1.5, { ...mud, tone: 0.75, shape: 'arch', solid: false }); m.put(p.x, -p.z, p.psi, w, 0.5, 1.9, { ...mud, tone: 0.6, up: 6.6, solid: false }); }
  for (let s = 640; s < SQUARE - 60; s += rng.range(46, 120)) for (let q = 0, n = rng.int(2, 5); q < n; q++) { const t = s + q * 5.2; if (!straight(t)) break; const p = at(t, 0); m.put(p.x, -p.z, p.psi, over(t) - 0.6, rng.range(0.7, 1.3), 3.8, { shape: 'sag', stuff: 'cloth', tone: rng.next(), up: rng.range(4.9, 5.6), solid: false }); }
  // the market: stalls and jars against the walls, carpets that hang out to air. None of it nearer to the wheels than a hand and a half
  for (let s = 120; s < SQUARE - 30; s += rng.range(5, 16)) { const e = rng.chance(0.5) ? 1 : -1, d = e * (half(s, e) + 1.02), p = at(s, d); if (k.clearOf(p.x, p.z) < 0.85) continue; const what = rng.next();
    if (what < 0.34) jars(m, p.x, -p.z, rng, 1); else if (what < 0.62) { const c = at(s, e * (half(s, e) + 1.16)); m.put(c.x, -c.z, c.psi, 0.06, rng.range(1.6, 2.4), rng.range(1.1, 1.9), { stuff: 'cloth', tone: rng.next(), up: rng.range(1.0, 1.7), solid: false }); } else if (what < 0.8) m.put(p.x, -p.z, p.psi + rng.range(-0.2, 0.2), 0.5, rng.range(0.4, 0.9), rng.range(0.5, 1.1), { stuff: 'wood', tone: rng.next(), solid: false }); else { const c = at(s, e * (half(s, e) + 0.95)); m.put(c.x, -c.z, 0, 0.16, 0.3, 0.16, { stuff: 'lamp', tone: 0.45, up: 2.7, solid: false }); props.push({ type: 'glow', x: c.x, y: c.y + 2.7, z: c.z, yaw: 0, s, d, n: 7, seed: 1 }); } }
  // two small squares on the way with room for a tree, a well and a cup of tea; and towers behind the roofs, so that one always knows how far it still is
  for (const [x, n, h] of [[-62, 350, 26], [78, 700, 22], [98, 1130, 30], [130, 1370, 24], [-40, 1570, 28], [95, 1790, 25], [112, 2010, 32], [-20, 2120, 27]] as const) if (k.clearOf(x, -n) > 6) { for (const [w, hi, u] of [[6.4, h * 0.62, 0], [5.2, h * 0.28, h * 0.62], [3.4, h * 0.14, h * 0.9]] as const) m.put(x, n, 0, w, hi, w, { ...mud, tone: 0.7, up: u, windows: 'small', solid: false }); m.put(x, n, 0, 3.2, 2, 3.2, { shape: 'dome', stuff: 'mud', tone: 0.85, up: h * 1.04, solid: false }); }
  // and the rest of the city: roof after roof, as far as the wall
  for (let x = -196; x < 262; x += 15.5) for (let n = 92; n < 2470; n += 15.5) { const X = x + rng.range(-1.5, 1.5), Nn = n + rng.range(-1.5, 1.5), far = k.clearOf(X, -Nn); if (far < 17.5 || rng.chance(0.08)) continue; const w = rng.range(11, 15.5), h = rng.pick([3.6, 4.4, 5.4, 6.6, 7.6]); m.put(X, Nn, 0, w, h, rng.range(11, 15.5), { ...mud, tone: rng.range(0.35, 0.85), windows: far < 60 ? 'small' : 'none', solid: false }); if (rng.chance(0.3)) m.put(X + rng.range(-3, 3), Nn + rng.range(-3, 3), 0, w * 0.45, 2.6, w * 0.5, { ...mud, tone: rng.range(0.4, 0.9), up: h, solid: false }); if (rng.chance(0.025)) palm(m, X + 8, Nn + 8, h + rng.range(3, 6), rng); }
  // the great square: arcades all round, one opening where the road comes in, and the tower behind the finish
  const { x: X, n: Y, w: W, l: H } = PLAZA; for (const e of [-1, 1]) { for (let q = -H + 6; q < H; q += 12) { m.put(X + e * (W + 5), Y + q, 0, 10, rng.pick([7, 8.4, 10]), 12.2, { ...mud, tone: rng.range(0.45, 0.8), windows: 'small' }); m.put(X + e * (W - 2.2), Y + q, Math.PI / 2, 12.2, 4.8, 0.8, { ...mud, tone: 0.75, shape: 'arch' }); m.put(X + e * (W - 1.2), Y + q, 0, 2.8, 0.4, 12.2, { ...mud, tone: 0.7, up: 4.8, solid: false }); } }
  for (let q = -W; q <= W; q += 12) { m.put(X + q, Y + H + 5, 0, 12.2, rng.pick([8, 9.4, 11]), 10, { ...mud, tone: rng.range(0.45, 0.8), windows: 'small' }); if (Math.abs(q) > 11) m.put(X + q, Y - H - 5, 0, 12.2, rng.pick([6, 7.4, 9]), 10, { ...mud, tone: rng.range(0.45, 0.8), windows: 'small' }); }
  for (const [w, h, u] of [[13, 11, 0], [11.4, 10, 11], [9.8, 9, 21], [8.2, 8, 30]] as const) m.put(X - 30, Y + H - 16, 0, w, h, w, { ...mud, tone: 0.72, up: u, windows: u ? 'small' : 'none', solid: u === 0 }); m.put(X - 30, Y + H - 16, 0, 5, 5, 5, { ...mud, tone: 0.8, shape: 'cone', up: 38, solid: false });
  // the market on the square, palms, a fountain that has water in it, and domes over the roofs
  for (const e of [-1, 1]) for (let i = 0; i < 11; i++) { const x = X + e * rng.range(36, W - 9), n = Y - H + 22 + i * 15.5; if (k.clearOf(x, -n) > 22) stall(m, x, n, e * -Math.PI / 2 + rng.range(-0.3, 0.3), rng); } for (const [a, b] of [[-46, -62], [46, -62], [-50, 26], [50, 30], [-24, 62], [30, 66], [54, 72], [-58, 74]] as const) palm(m, X + a, Y + b, rng.range(7, 12), rng);
  fountain(m, X + 34, Y + H - 30, 1.3); for (const [a, b, r] of [[-W - 10, -30, 12], [W + 12, 10, 14], [W + 8, 62, 9], [20, H + 9, 13]] as const) { m.put(X + a, Y + b, 0, r, 11.5, r, { ...mud, tone: 0.75, windows: 'small', solid: false }); m.put(X + a, Y + b, 0, r, r * 0.62, r, { shape: 'dome', stuff: 'mud', tone: 0.9, up: 11.5, solid: false }); m.put(X + a, Y + b, 0, 0.3, 2.4, 0.3, { stuff: 'steel', tone: 0.8, up: 11.5 + r * 0.6, solid: false }); }
  m.done();
  for (const e of [-1, 1]) for (let s = SQUARE + 24; s < LONG + 60; s += 26) { const d = e * (half(s, e) + 12), path: number[] = []; for (let q = 0; q <= 20; q += 2) { const p = at(s + q, d); path.push(p.x, p.y, p.z); } const p = at(s + 10, d); props.push({ type: 'crowd', ...p, yaw: p.psi + e * Math.PI / 2, s: s + 10, d, path, n: 34, seed: rng.int(0, 65535) }); k.take(s, s + 24, e); }
}

const PALM = [sp('thorn_scrub_01', 1, 0.6, 1.2, 0, 0.69, 0.04)];
export const medina: Later = {
  params: {
    tarmac: false, snow: false, surface: Surface.Dirt, half: [3.1, 3.1], grip: 7.2, topSpeed: 40, maxGrade: 0.1, ditch: 0, cutSlope: 0.6, fillSlope: 0.5,
    rough: 0.18, wild: 0.1, wet: 0, puddles: 0, steepest: 0.7, droplets: 0, dropStrength: 0, forest: 0, density: 0.001, jumps: 0,
    like: 'terra', sections: () => ({ tech: 1 }), setPieces: ['tech'], lively: 0, steepWant: 0, crests: 0.6, relief: 20, rolling: 0.02, kmh: [70, 70], apart: 14,
    bend: [0, 1, 0, 1], aside: 0, wide: 0, fall: 0, knolls: [0, 1], pull: 0, smooth: 0, fine: [0, 97], gullies: 0, bumpy: 0, bluff: 0, burns: 0,
    block: 400, edge: [60, 0.2], treeline: () => 1e6, skirts: 0, lush: 0, stones: 0, homes: 0, onward: 0.68,
  },
  species: { spruce: [], pine: [], broad: [], young: [], open: [], skirt: [], bush: PALM, fern: [], heath: [], stump: [], log: [], stick: [], rock: [sp('boulder_ochre_01', 1, 0.4, 1, 0.55, 0.53, 0.25)] },
  roads: [{ id: 'medina-1', name: 'The Mud City', look: 'medina_gold', seed: 71, length: LONG, difficulty: 0.5 }],
  looks: ['medina_gold'], names: [['The'], ['Mud City']], gap: ' ', sheer: 'exact', land, wood: () => 0,
  drawn: { route: () => ground().route, leads: true, half: s => (s < WALL + 20 ? lerp(4.4, 3.2, smoothstep(WALL - 40, WALL, s)) : lerp(3.1, 7.2, smoothstep(SQUARE - 4, SQUARE + 26, s))), crests: () => [], splits: () => [Math.round(LONG / 3), Math.round(LONG * 2 / 3)], names: () => [[0, 'The gate'], [110, 'The alleys'], [SQUARE, 'The great square']], track: () => false, park: () => false },
  dress,
};
