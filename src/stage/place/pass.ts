import { Surface, type StageSpec } from '../../contracts.ts';
import { clamp, lerp, saturate, smoothstep } from '../../shared/mathx.ts';
import type { Noise2 } from '../../shared/noise.ts';
import { dcos, dsin } from '../dmath.ts';
import { log, lowSpruce, sp, spruce, stick, stump } from '../kinds.ts';
import type { Later } from '../places.ts';
import type { Kit } from '../props.ts';
import { carpet, slope } from './carpet.ts';
import { ship } from './links.ts';
import { Mason } from './masonry.ts';

/**
 * Dust Run, 2: The Pass. Five kilometres of tar over the mountains one has seen from the château: up the valley, five hairpins one above the other, between walls of snow over the top, and down
 * the other side with the sun in one's eyes. It ends above a harbour, whose lights are just coming on far below. These are the only hairpins of the whole journey.
 */
const LONG = 4731;
const ground = carpet([[0, 0, 0], [70, 300, 95], [-60, 560, 80], [30, 800, 60], [330, 935, 15], [55, 1040, 15], [345, 1150, 15], [70, 1262, 15], [350, 1378, 15], [120, 1545, 48], [170, 1800, 60], [40, 2010, 55], [90, 2300, 90], [-60, 2560, 60], [40, 2800, 45], [-90, 3010, 50], [-56, 3196, 38], [400, 3370, 0]], LONG,
  slope([[-90, 60], [0, 62], [800, 110], [2203, 229], [2560, 250], [2800, 254], [3000, 250], [4000, 164], [4370, 132], [4734, 124], [4960, 120]]));
/** the bay behind the finish. The last piece of the road runs along the edge of the mountain, and on its left all of it falls away */
const SEA = 0, EDGE = (x: number): number => 3196 + 0.38 * (x + 56) + 0.5 * Math.max(0, -70 - x);

function land(_: StageSpec, N: Noise2, M: Noise2): (u: number, v: number) => number {
  return (x, z) => {
    const n = -z, { far, high, side } = ground().read(x, z), rock = 1 - Math.abs(N.fbm(x / 340, n / 340, 4)) * 2; let h = high + smoothstep(3, 24, far) * (1.4 * M.at(x / 22, n / 22) + 2.2 * N.at(x / 63, n / 63));
    // the hillside goes on above and below the road, and the mountains stand on both sides of the valley
    h += smoothstep(8, 150, far) * (side > 0 ? 26 : 10) * (0.7 + 0.6 * N.at(x / 210, n / 210)) + smoothstep(120, 1500, far) * (330 + 420 * saturate(rock)) * lerp(0.75, 1.15, saturate(0.5 + 0.8 * M.at(x / 1900, n / 1900)));
    // behind the last bend all of it falls away: to a bay with a harbour, and beyond it the open sea
    { const lip = clamp((n - EDGE(x) - 9 - 10 * M.at(x / 60, n / 60)) / 640, 0, 1), down = lip * (2 - lip); if (down > 0) h = lerp(h, SEA - 0.4 + 9 * smoothstep(5250, 4300, n) * (1 + 0.5 * N.at(x / 160, n / 160)) + smoothstep(2200, 5200, Math.abs(x)) * smoothstep(9500, 5200, n) * 240 * saturate(rock), down); }
    return h;
  };
}
/** dark spruces in the valley, thinner and thinner up to the top, none above it, and none that would hide the bay */
const wood = (N: Noise2, x: number, z: number): number => { const n = -z, { high } = ground().read(x, z); return saturate((N.at(x / 160, n / 160) + 0.35) * 2.4) * smoothstep(236, 150, high) * smoothstep(4, -14, n - EDGE(x)); };

function dress(k: Kit, when: 'first' | 'last'): void {
  if (when === 'last') return; const { props, rng, at, half } = k;
  // poles that show the plough where the road is, high up where the snow lies
  for (let s = 1680; s < 3420; s += 26) if (s < 2780 || s > 2900) for (const e of [-1, 1]) { const p = at(s, e * (half(s, e) + 1.3)); props.push({ type: 'snowpole', ...p, yaw: p.psi, s, d: e * (half(s, e) + 1.3), seed: rng.int(0, 65535) }); }
  // the lights of the harbour, far below
  const path: number[] = []; for (let i = 0; i < 260; i++) { const x = rng.range(-900, 700) * (0.4 + 0.6 * rng.next()), n = 4560 + 420 * rng.next() ** 1.5 + 0.12 * Math.abs(x); path.push(x, SEA + rng.range(4, 26), -n); } for (let i = 0; i < 46; i++) path.push(-260 + i * 11, SEA + 7, -(4990 + 24 * Math.sqrt(i % 9))); props.push({ type: 'lights', x: 0, y: 0, z: -4600, yaw: 0, s: LONG, d: 0, path, seed: rng.int(0, 65535) });
  const m = new Mason(k); ship(m, { x: 60, n: 4985, yaw: -Math.PI / 2, up: SEA + 4 }); const wood = (tone: number) => ({ stuff: 'wood', tone, windows: 'tall' } as const), road = k.track.road;
  // in the valley: farms with wide roofs, a chapel, hay in long rows of posts
  for (const [s, d, turn] of [[95, 30, 0.2], [180, -34, -0.3], [265, -30, 0.1], [410, 33, 0.4], [520, -40, 0.2], [700, 36, -0.2], [745, -32, 0.5]] as const) { const p = at(s, d); if (k.clearOf(p.x, p.z) < 12) continue; const yaw = p.psi + turn; m.house(p.x, -p.z, yaw, 9.5, 3, 12, { stuff: 'plaster', tone: 0.75, windows: 'tall' }, { shape: 'box', high: 0.2, stuff: 'wood', tone: 0.3, over: 0.2 }); m.put(p.x, -p.z, yaw, 9.9, 2.6, 12.4, { ...wood(0.35), up: 3.1, solid: false }); m.put(p.x, -p.z, yaw, 13, 3.1, 15.5, { shape: 'gable', stuff: 'slate', tone: 0.45, up: 5.7, solid: false }); m.put(p.x + 1.5, -p.z + 2, yaw, 0.8, 1.6, 0.8, { stuff: 'stone', tone: 0.6, up: 8.1, solid: false }); }
  { const p = at(600, 27); m.house(p.x, -p.z, p.psi, 5, 3.8, 8.5, { stuff: 'plaster', tone: 0.8, windows: 'tall' }, { shape: 'gable', high: 3.6, stuff: 'slate', tone: 0.3 }); const q = at(605.4, 27); m.put(q.x, -q.z, q.psi, 2.4, 7.4, 2.4, { stuff: 'plaster', tone: 0.8, windows: 'tall' }); m.put(q.x, -q.z, q.psi, 2.8, 4.2, 2.8, { shape: 'cone', stuff: 'slate', tone: 0.3, up: 7.4, solid: false }); }
  // walls of snow on both sides of the top, as high as the winter was long; and a roof over the road where avalanches come down
  const ROOF = [2790, 2892] as const, HUT = 3060, deep = (s: number, e: number) => 0.5 + 2.4 * smoothstep(2330, 2560, s) * smoothstep(3560, 3330, s) * (0.8 + 0.35 * dcos(s * 0.043 + e));
  for (const e of [-1, 1]) for (let s = 2330; s < 3560; s += 5) { if (s > ROOF[0] - 6 && s < ROOF[1] + 6 || Math.abs(s - HUT) < 34 && e > 0) continue; const d = e * (half(s, e) + 1.55), p = at(s + 2.5, d), high = deep(s, e); m.put(p.x, -p.z, p.psi, 1.3, high - 0.4, 5.6 + 9 * Math.abs(road.k[k.ix(s)]!), { stuff: 'snow', unseen: true }); }
  snowbanks(k, [[-1, 2290, ROOF[0] - 1, 60, 4], [-1, ROOF[1] + 3, 3600, 4, 60], [1, 2290, ROOF[0] - 1, 60, 4], [1, ROOF[1] + 3, HUT - 26, 4, 4], [1, HUT + 30, 3600, 5, 60]] as const, deep);
  for (let s = ROOF[0]; s < ROOF[1]; s += 6) { const p = at(s + 3, 0), w = half(s, 1), i = at(s + 3, w + 1.5), o = at(s + 3, -(w + 1.6)); m.put(p.x, -p.z, p.psi, 2 * w + 4.6, 0.7, 6.5, { stuff: 'concrete', tone: 0.6, up: 5.6, solid: false }); m.put(p.x, -p.z, p.psi, 2 * w + 5.4, 0.7, 6.5, { stuff: 'snow', tone: 0.8, up: 6.3, solid: false }); m.put(i.x, -i.z, i.psi, 0.7, 5.7, 6.5, { stuff: 'concrete', tone: 0.5 }); m.put(o.x, -o.z, o.psi, 0.6, 5.7, 0.9, { stuff: 'concrete', tone: 0.65 }); }
  // the hut at the top, with a light in the window and a board that says how high one is
  { const p = at(HUT, 17), q = at(HUT - 17, 6.4); m.house(p.x, -p.z, p.psi, 9, 4.6, 15, { stuff: 'stone', tone: 0.6, windows: 'tall' }, { shape: 'gable', high: 5, stuff: 'slate', tone: 0.3 }); m.put(p.x, -p.z, p.psi, 10.1, 5.1, 15.7, { stuff: 'snow', tone: 0.9, up: 4.8, solid: false, shape: 'gable' }); m.put(q.x, -q.z, q.psi, 3, 1.5, 0.12, { stuff: 'paint', tone: 0.92, up: 1.3, solid: false }); for (const e of [-1, 1]) m.put(q.x + dcos(q.psi) * e * 1.3, -q.z + dsin(q.psi) * e * 1.3, 0, 0.12, 2.8, 0.12, { stuff: 'steel', tone: 0.6, solid: true }); props.push({ type: 'post', ...at(HUT - 14, 9), yaw: p.psi, s: HUT, d: 9, seed: 5 }); }
  // stones that say how far it is
  for (let s = 500; s < LONG; s += 500) { const p = at(s, half(s, 1) + 1.5); m.put(p.x, -p.z, p.psi, 0.34, 0.7, 0.26, { stuff: 'stone', tone: 0.95, solid: false }); m.put(p.x, -p.z, p.psi, 0.36, 0.2, 0.28, { stuff: 'paint', tone: 0.15, up: 0.7, solid: false }); }
  m.done();
}

/** what one sees of them goes on without a step, however steep the road is. It begins as loose heaps long before anything is solid, and runs out behind the last solid piece */
export function snowbanks(k: Kit, spans: readonly (readonly [number, number, number, number, number])[], deep: (s: number, e: number) => number) {
  const { props, at, half } = k;
  for (const [e, from, to, rise, fall] of spans) for (let a: number = from; a < to; a += 120) {
    const end = Math.min(to, a + 120), n = Math.ceil((end - a) / 2.5), path: number[] = [], zero = at(a, e * (half(a, e) + 1.55)); for (let i = 0; i <= n; i++) {
      const s = a + (end - a) * i / n, d = e * (half(s, e) + 1.55), p = at(s, d), q = at(s, d + e), foot = at(s, d - e * 0.75), back = at(s, d + e * 3.4); let lies = 0; for (let t = -3; t <= 3; t++) { const o = at(s + 2.5 * t, d); lies += k.ground.height(o.x, o.z) / 7; }
      const high = deep(s, e) * (1 + 0.045 * dcos(s * 0.31 + e) + 0.03 * dcos(s * 0.83 + 2 * e)) * smoothstep(from, from + rise, s) * smoothstep(to, to - fall, s), low = k.ground.height(foot.x, foot.z); path.push(p.x - zero.x, p.z - zero.z, q.x - p.x, q.z - p.z, low - 0.4 - zero.y, lies + (low - lies) * smoothstep(1.2, 0.4, high) + high - zero.y, k.ground.height(back.x, back.z) - 0.3 - zero.y); }
    props.push({ type: 'snowbank', x: zero.x, y: zero.y, z: zero.z, yaw: 0, s: a, d: e * 5, path, seed: 7 });
  }
}

export const pass: Later = {
  params: {
    tarmac: true, snow: false, surface: Surface.Tarmac, half: [3.5, 3.5], grip: 8.4, topSpeed: 50, maxGrade: 0.115, ditch: 0.2, cutSlope: 1.8, fillSlope: 1.05,
    rough: 0.12, wild: 0.9, wet: 0.15, puddles: 0.1, steepest: 0.95, droplets: 0.05, dropStrength: 0.3, forest: 0.45, density: 0.04, jumps: 0,
    like: 'col', sections: () => ({ flow: 1 }), setPieces: ['flow'], lively: 0, steepWant: 0, crests: 0.55, relief: 200, rolling: 0.03, kmh: [90, 90], apart: 14,
    bend: [0, 1, 0, 1], aside: 0, wide: 0, fall: 0, knolls: [0, 1], pull: 0, smooth: 0, fine: [2, 150], gullies: 0, bumpy: 0.4, bluff: 5, burns: 0,
    block: 170, edge: [50, 0.25], treeline: () => 1e6, skirts: 0.4, lush: 0.4, stones: 1.1, homes: 0, onward: 0.62,
  },
  species: { spruce: [...spruce, ...lowSpruce(1)], pine: spruce, broad: spruce, young: lowSpruce(1), open: [], skirt: lowSpruce(1), bush: [], fern: [], heath: [], stump, log, stick, rock: [sp('boulder_granite_01', 1, 0.6, 1.3, 1.0, 1.25, 0.2), sp('boulder_granite_02', 1.4, 0.6, 1.3, 0.7, 0.78, 0.2)] },
  roads: [{ id: 'pass-1', name: 'The Pass', look: 'pass_dusk', seed: 21, length: LONG, difficulty: 0.5 }],
  looks: ['pass_dusk'], names: [['The'], ['Pass']], gap: ' ', sheer: 'exact', sea: SEA, land, wood,
  drawn: { route: () => ground().route, leads: true, half: () => 3.5, crests: () => [], splits: () => [1500, 2980], names: () => [[0, 'The valley'], [900, 'The hairpins'], [2330, 'The top'], [3050, 'The way down'], [4245, 'Above the harbour']], track: () => false, park: () => false },
  dress,
};
