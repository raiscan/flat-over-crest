import { Surface, type StageSpec } from '../../contracts.ts';
import { lerp, saturate, smoothstep } from '../../shared/mathx.ts';
import type { Noise2 } from '../../shared/noise.ts';
import { sp, stick } from '../kinds.ts';
import type { Later } from '../places.ts';
import type { Kit } from '../props.ts';
import { carpet, slope } from './carpet.ts';
import { boat } from './decor.ts';
import { ship } from './links.ts';
import { Mason, type Piece } from './masonry.ts';

/**
 * Dust Run, 3: The Night Ferry. Down through the dark from the pass to the lights one has seen from above: bends over the hillside, then between the houses of the harbour, round tight corners on
 * cobbles, and along the quay to a ship with its door open. The clock stops on the quay; the car rolls on over the ramp by itself.
 */
const LONG = 4000, SEA = 0, QUAY = 4;
const ground = carpet([[0, 0, 0], [95, 280, 70], [-70, 560, 52], [70, 790, 40], [-90, 980, 26], [95, 1150, 24], [-30, 1370, 46], [70, 1620, 60], [-60, 1870, 60], [44, 2120, 50], [44, 2330, 16], [152, 2342, 15], [160, 2505, 15], [62, 2520, 15], [54, 2690, 15], [190, 2708, 16], [198, 2880, 22], [262, 2990, 40], [262, 3420, 0]], LONG,
  slope([[-90, 128], [0, 123], [1400, 60], [2320, 14], [2520, QUAY + 0.1], [LONG, QUAY + 0.1], [LONG + 12, QUAY + 0.1], [LONG + 46, QUAY + 1.4], [LONG + 220, QUAY + 1.4]]));
/** where the houses begin, and where the quay */
const TOWN = 2500, KAI = 3560;
/** the edge of the quay on the east, and at its northern end */
const EAST = 284, NORTH = 3488;

function land(_: StageSpec, N: Noise2, M: Noise2): (u: number, v: number) => number {
  return (x, z) => {
    const n = -z, { far, high, side } = ground().read(x, z), flat = smoothstep(2150, 2350, n); let h = high + smoothstep(3, 24, far) * (1 - flat) * (1.2 * M.at(x / 22, n / 22) + 1.8 * N.at(x / 63, n / 63));
    h += (1 - flat) * (smoothstep(8, 160, far) * (side < 0 ? 24 : -12) + smoothstep(120, 1300, far) * (side < 0 ? 230 : 60) * (0.7 + 0.6 * N.fbm(x / 420, n / 420, 3)));
    if (flat > 0) h = lerp(h, QUAY + smoothstep(60, -240, x) * 16 + smoothstep(-140, -900, x) * 140 * (0.8 + 0.4 * N.at(x / 300, n / 300)), flat);
    // the sea: east of the quay and beyond its end; farther south it eats into the hillside in small bays
    const shore = n > 2760 ? EAST - 262 : lerp(420 + 60 * M.at(n / 170, 2.2), EAST - 262, smoothstep(2380, 2700, n)), wet = Math.max(smoothstep(0, n > 2760 ? 0.5 : 26, x - 262 - shore), n > NORTH - 2 && far > 9 ? smoothstep(NORTH - 0.5, NORTH, n) : 0, smoothstep(3900, 4300, n + 0.2 * x));
    if (n > 3430 && far < 14) h = lerp(high, h, smoothstep(6.5, 12, far)); /* up the ramp */ if (wet > 0) h = lerp(h, SEA - 0.4, saturate(wet)); return h;
  };
}
const wood = (N: Noise2, x: number, z: number): number => { const n = -z; return saturate((N.at(x / 120, n / 120) + 0.15) * 2.5) * smoothstep(2150, 1950, n); };

function dress(k: Kit, when: 'first' | 'last'): void {
  if (when === 'last') { for (let i = k.props.length - 1; i >= 0; i--) { const p = k.props[i]!; if (p.s > k.L + 50 && (p.type === 'parapet' || p.type === 'barrier')) k.props.splice(i, 1); } return; } /* no walls of stone inside a ship */ const m = new Mason(k), { rng, at, half, L, props } = k;
  // houses on both sides of the streets, wall to wall, two and three floors high, with somebody at home here and there
  const roofs = [{ shape: 'gable', high: 3.2, stuff: 'tile', tone: 0.4 }, { shape: 'gable', high: 3.6, stuff: 'slate', tone: 0.3 }, { shape: 'hip', high: 2.6, stuff: 'tile', tone: 0.6 }] as const, clear = (x: number, n: number, r: number) => k.clearOf(x, -n) > r;
  for (const e of [-1, 1]) for (let s = TOWN; s < KAI - 40;) { const wide = rng.range(7, 11), deep = rng.range(8, 10), gap = 2.1, d = e * (half(s + wide / 2, e) + gap + deep / 2), p = at(s + wide / 2, d), high = rng.pick([6.2, 6.4, 8.8, 9]); if (clear(p.x, -p.z, deep / 2 + gap - 0.7) && Math.abs(k.track.road.k[k.ix(s + wide / 2)]!) < 0.012) m.house(p.x, -p.z, p.psi, deep, high, wide - 0.25, { stuff: 'plaster', tone: rng.next(), windows: 'tall' }, { ...rng.pick(roofs), over: 0.35 }); s += wide; }
  for (const side of [-1, 1]) k.yards.along.push({ s0: TOWN - 40, s1: L + 190, side, wide: 16, paved: false }); // no grass between the houses
  // behind them the next rows, up the slope, with a church in the middle of it all
  const C = [112, 2432] as const, spots: [number, number][] = []; for (let x = -130; x <= 262; x += 17) for (let n = 2262; n <= 2900; n += 15) { const X = x + rng.range(-2.5, 2.5), Nn = n + rng.range(-2, 2); if (!clear(X, Nn, 15.5) || (X - C[0]) ** 2 + (Nn - C[1]) ** 2 < 27 * 27 || rng.chance(0.12)) continue; spots.push([X, Nn]); m.house(X, Nn, rng.pick([0, Math.PI / 2]) + rng.range(-0.08, 0.08), rng.range(8, 10.5), rng.pick([5.6, 6.2, 8.6]), rng.range(9, 12), { stuff: 'plaster', tone: rng.next(), windows: 'tall', solid: false }, { ...rng.pick(roofs), over: 0.35 }); }
  m.house(C[0], C[1], 0, 11, 9.5, 24, { stuff: 'stone', tone: 0.7, windows: 'tall' }, { shape: 'gable', high: 6.5, stuff: 'slate', tone: 0.35 }); m.put(C[0], C[1] - 14.5, 0, 6.4, 23, 6.4, { stuff: 'stone', tone: 0.75, windows: 'tall' }); m.put(C[0], C[1] - 14.5, 0, 7, 13, 7, { shape: 'cone', stuff: 'slate', tone: 0.3, up: 23, solid: false }); for (const [a, b, w, l] of [[0, -3.3, 2.2, 0.1], [3.3, 0, 0.1, 2.2], [-3.3, 0, 0.1, 2.2]] as const) m.put(C[0] + a, C[1] - 14.5 + b, 0, w, 2.2, l, { stuff: 'lamp', tone: 0.8, up: 18.5, solid: false }); // a clock with a light in it
  // shops: a cloth over the window, and a sign
  for (const e of [-1, 1]) for (let s = TOWN + 14; s < KAI - 60; s += rng.range(16, 34)) { if (Math.abs(k.track.road.k[k.ix(s)]!) > 0.004) continue; const d = e * (half(s, e) + 1.75), p = at(s, d), q = at(s + 4, e * (half(s, e) + 1.55)); if (k.clearOf(p.x, p.z) < 1.2) continue; m.put(p.x, -p.z, p.psi + (e > 0 ? Math.PI / 2 : -Math.PI / 2), rng.range(2.6, 4.2), 0.55, 0.9, { shape: 'wedge', stuff: 'cloth', tone: rng.next(), up: 2.55, solid: false }); m.put(p.x, -p.z, p.psi, 0.24, 0.3, 2.4, { stuff: 'lamp', tone: 0.45, up: 2.2, solid: false }); m.put(q.x, -q.z, q.psi, 1, 0.7, 0.08, { stuff: 'paint', tone: rng.next(), up: 3.1, solid: false }); }
  // boats along the quay, a lighthouse on the mole, and farms with a light in the kitchen up on the hillside
  for (let n = 2975, i = 0; n < 3470; n += rng.range(17, 26), i++) boat(m, EAST + 4.6 + (i % 3 === 2 ? 5.4 : 0), n, rng.chance(0.5) ? 0 : Math.PI, rng.range(9, 14), rng.pick([0.05, 0.15, 0.4, 0.62, 0.95]), SEA); m.wall([[EAST + 120, 3180], [EAST + 150, 3420], [EAST + 96, 3640]], 4.2, 7, { stuff: 'stone', tone: 0.4 });
  { const X = EAST + 96, Nn = 3640; m.put(X, Nn, 0, 7, 3, 7, { shape: 'round', stuff: 'stone', tone: 0.6, up: 3 }); m.put(X, Nn, 0, 4.6, 15, 4.6, { shape: 'round', stuff: 'paint', tone: 0.92, up: 6, windows: 'small' }); m.put(X, Nn, 0, 3, 2.4, 3, { shape: 'round', stuff: 'lamp', tone: 0.8, up: 21, solid: false }); m.put(X, Nn, 0, 3.8, 1.8, 3.8, { shape: 'cone', stuff: 'paint', tone: 0.12, up: 23.4, solid: false }); }
  for (const [s, d] of [[210, 34], [520, -40], [980, 38], [1330, -36], [1720, 40], [2060, -38], [2230, 34]] as const) { const p = at(s, d); if (!clear(p.x, -p.z, 18)) continue; m.house(p.x, -p.z, p.psi + 0.5, 7.5, 3.6, 13, { stuff: 'stone', tone: 0.55, windows: 'tall' }, { shape: 'gable', high: 3.6, stuff: 'slate', tone: 0.3 }); m.wall([[p.x - 12, -p.z - 9], [p.x + 12, -p.z - 11], [p.x + 14, -p.z + 8]].map(q => q as [number, number]).filter(q => clear(q[0], q[1], 7)), 1, 0.5, { stuff: 'stone', tone: 0.45 }); }
  // sheds and stacks of boxes along the quay, cranes over the water, lamps
  for (let s = KAI + 30; s < L - 60; s += 46) { const d = -(half(s, -1) + 17), p = at(s, d); m.house(p.x, -p.z, p.psi, 20, 7.5, 40, { stuff: 'crate', tone: rng.range(0.1, 0.9), windows: 'doors' }, { shape: 'gable', high: 3, stuff: 'crate', tone: 0.55, over: 0.4 }); }
  for (let s = KAI + 60; s < L - 20; s += 9) if (rng.chance(0.62)) for (let q = 0, n = rng.int(1, 3); q < n; q++) { const p = at(s, half(s, 1) + 6.2); m.put(p.x, -p.z, p.psi, 2.5, 2.6, 6.2, { stuff: 'crate', tone: rng.next(), up: q * 2.6, solid: q === 0 }); }
  for (const s of [KAI + 130, KAI + 300]) { const p = at(s, half(s, 1) + 11.4), steel: Piece = { stuff: 'steel', tone: 0.75, solid: false }; for (const a of [-3, 3]) for (const b of [-3.4, 3.4]) m.put(p.x + a, -p.z + b, 0, 0.7, 17, 0.7, { ...steel, solid: true }); m.put(p.x, -p.z, 0, 8, 1.2, 8.4, { ...steel, up: 17 }); m.put(p.x, -p.z, 0, 4, 4, 5, { stuff: 'paint', tone: 0.12, windows: 'tall', up: 18.2, solid: false }); m.put(p.x + 9, -p.z, 0, 32, 1, 1.4, { ...steel, up: 24 }); m.put(p.x + 22, -p.z, 0, 0.12, 13, 0.12, { ...steel, up: 11 }); }
  // people who wave, and cars that will not fit on board
  for (const [s, n] of [[L - 62, 20], [L + 8, 40]] as const) { const d = -(half(s, -1) + 7), path: number[] = []; for (let q = 0; q <= n; q += 2) { const p = at(s + q, d); path.push(p.x, p.y, p.z); } const p = at(s + n / 2, d); props.push({ type: 'crowd', ...p, yaw: p.psi - Math.PI / 2, s: s + n / 2, d, path, n, seed: rng.int(0, 65535) }); k.take(s, s + n, -1); }
  for (let i = 0; i < 9; i++) { const p = at(L + 6 + (i % 3) * 7, half(L, 1) + 5 + Math.floor(i / 3) * 3.2); m.put(p.x, -p.z, p.psi, 1.75, 0.75, 4.1, { stuff: 'paint', tone: rng.next(), up: 0.35, solid: true }); m.put(p.x, -p.z, p.psi, 1.5, 0.6, 2, { stuff: 'slate', tone: 0.15, up: 1.1, solid: false }); m.put(p.x, -p.z, p.psi, 1.66, 0.4, 3, { stuff: 'steel', tone: 0, solid: false }); }
  for (let s = KAI + 40; s < L + 60; s += 24) { const p = at(s, half(s, 1) + 15.6); if (p.x < EAST - 1.5) m.put(EAST - 1, -p.z, 0, 0.5, 0.6, 0.5, { shape: 'round', stuff: 'steel', tone: 0.15, solid: false }); }
  { const p = at(L + 74, 0); ship(m, { x: p.x, n: -p.z, yaw: p.psi, up: QUAY + 0.1 }); }
  lamps(k, m, TOWN - 30, L + 64, 30); for (let q = 8; q < 100; q += 15) { const p = at(L + 74 + q, 0); props.push({ type: 'glow', x: p.x, y: QUAY + 5.6, z: p.z, yaw: 0, s: L, d: 0, n: 13, seed: 1 }); } m.done(); lights(k);
}
/** street lamps, on the outside of the bends or by turns: a pole, an arm over the road, and light */
export function lamps(k: Kit, m: Mason, from: number, to: number, every: number): void { const { at, half, props, rng } = k; for (let s = from, i = 0; s < to; s += every, i++) { const c = k.track.road.k[k.ix(s)]!, e = Math.abs(c) > 0.004 ? Math.sign(c) : i % 2 ? 1 : -1, d = e * (half(s, e) + 1.1), p = at(s, d), q = at(s, d - e * 0.8), l = at(s, d - e * 1.5); if (k.clearOf(p.x, p.z) < 0.7) continue; m.put(p.x, -p.z, p.psi, 0.16, 5.6, 0.16, { stuff: 'steel', tone: 0.1, solid: true }); m.put(q.x, -q.z, p.psi, 1.7, 0.1, 0.1, { stuff: 'steel', tone: 0.1, up: 5.5, solid: false }); m.put(l.x, -l.z, p.psi, 0.34, 0.2, 0.34, { stuff: 'lamp', tone: 0.45, up: 5.25, solid: false }); props.push({ type: 'glow', x: l.x, y: l.y + 5.1, z: l.z, yaw: 0, s, d, n: 17, seed: rng.int(0, 65535) }); } }
/** windows of a town on the hillside behind it */
function lights(k: Kit, n0 = 2600): void { const { rng, ground: g, props } = k, path: number[] = []; for (let i = 0; i < 190; i++) { const x = rng.range(-520, -70), n = n0 + rng.range(-260, 700); path.push(x, g.height(x, -n) + rng.range(2, 8), -n); } props.push({ type: 'lights', x: -250, y: 0, z: -n0, yaw: 0, s: 0, d: 0, path, seed: 7 }); }

const LOW = [sp('gorse_01', 1.6, 0.7, 1.35, 0, 0.95, 0.05), sp('heather', 1.6, 0.8, 1.5, 0, 0.53, 0.05)];
export const ferry: Later = {
  params: {
    tarmac: true, snow: false, surface: Surface.Tarmac, half: [3.6, 3.6], grip: 8.4, topSpeed: 50, maxGrade: 0.1, ditch: 0.1, cutSlope: 1.4, fillSlope: 0.9,
    rough: 0.12, wild: 0.5, wet: 0.2, puddles: 0.15, steepest: 0.9, droplets: 0.02, dropStrength: 0.2, forest: 0.35, density: 0.035, jumps: 0,
    like: 'col', sections: () => ({ flow: 1 }), setPieces: ['flow'], lively: 0, steepWant: 0, crests: 0.55, relief: 120, rolling: 0.03, kmh: [90, 90], apart: 14,
    bend: [0, 1, 0, 1], aside: 0, wide: 0, fall: 0, knolls: [0, 1], pull: 0, smooth: 0, fine: [1.4, 150], gullies: 0, bumpy: 0.25, bluff: 2, burns: 0,
    block: 170, edge: [50, 0.25], treeline: () => 1e6, skirts: 0.2, lush: 0.5, stones: 0.5, homes: 0, onward: 0.78,
  },
  species: { spruce: [sp('scots_pine_open_01', 1, 0.62, 1.1, 0.26, 12.6, 0.05)], pine: [sp('scots_pine_open_01', 1, 0.62, 1.1, 0.26, 12.6, 0.05)], broad: [sp('scots_pine_open_01', 1, 0.62, 1.1, 0.26, 12.6, 0.05)], young: [], open: [], skirt: [], bush: LOW, fern: [], heath: LOW, stump: [], log: [], stick, rock: [sp('boulder_granite_01', 1, 0.5, 1.1, 1.0, 1.25, 0.2)] },
  roads: [{ id: 'ferry-1', name: 'The Night Ferry', look: 'ferry_night', seed: 33, length: LONG, difficulty: 0.5 }],
  looks: ['ferry_night'], names: [['The'], ['Night Ferry']], gap: ' ', sheer: 'exact', sea: SEA, land, wood,
  drawn: { route: () => ground().route, leads: true, half: s => (s > KAI ? lerp(3.6, 4.6, smoothstep(KAI, KAI + 60, s)) : 3.6), crests: () => [], splits: () => [Math.round(LONG / 3), TOWN], names: () => [[0, 'The hillside'], [TOWN, 'The harbour'], [KAI, 'The quay']], track: () => false, park: () => false },
  dress,
};
