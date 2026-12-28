import { Surface, type RoadData, type StageSpec } from '../../contracts.ts';
import { lerp, saturate, smoothstep } from '../../shared/mathx.ts';
import { Noise2 } from '../../shared/noise.ts';
import { paced, through, type Fork } from '../circuit.ts';
import { dcos } from '../dmath.ts';
import type { Point } from '../lap.ts';
import type { Later } from '../places.ts';
import type { Kit } from '../props.ts';
import { RUN_UP } from '../route.ts';
import { GUM, YOUNG_GUM } from './bush.ts';
import { carpet, course } from './carpet.ts';
import { pump, ship } from './links.ts';
import { Mason } from './masonry.ts';
import { country, one, setter } from './open.ts';
import { sp } from '../kinds.ts';

/**
 * Dust Run, 4: The Gorge. The door of the ship opens, and there it is: red rock, morning, another part of the world. Over the beach and into a gorge that winds between walls sixty metres high, through
 * a ford and past two rocks, each with a smooth way round it and a rough one. At the end the walls fall back, and there stands the last petrol pump.
 */
const LONG = 4909, SEA = 0, KEY = 3.6;
/** how wide the floor of the gorge is, from the track to each wall; and how high the walls are */
const WIDE = course([[0, 90], [330, 70], [520, 25], [1180, 22], [1330, 26], [2363, 22], [2683, 30], [3013, 24], [4080, 24], [4434, 46], [4634, 150]]), WALLS = course([[180, 0], [560, 58], [1500, 74], [2663, 52], [3413, 78], [4132, 52], [4484, 14], [4684, 2]]);
const ground = carpet([[0, 0, 0], [0, 330, 110], [110, 590, 90], [-20, 850, 80], [90, 1090, 95], [-10, 1420, 130], [130, 1720, 80], [-30, 1930, 70], [60, 2190, 85], [-40, 2420, 90], [40, 2700, 120], [-60, 2960, 85], [70, 3190, 90], [-60, 3560, 140], [70, 3900, 110], [-20, 4180, 120], [-20, 4640, 0]], LONG,
  course([[-90, KEY + 1.3], [4, KEY + 1.3], [38, KEY], [120, KEY], [420, 10], [1300, 34], [2063, 44], [2613, 37.2], [2763, 37.2], [3413, 58], [4334, 76], [4909, 80], [5109, 80]]), [WIDE, WALLS]);
const BAND = 21;

/** the rocks between the two ways of a fork: x, n, half as long, half as wide, how high; and how much farther away the wall behind them stands */
const ISLES = [[57, 1412, 72, 22, 25, 112], [10, 3556, 80, 26, 31, 124]] as const;
const streamAt = (x: number, M: Noise2) => 2512 + 0.22 * x + 9 * M.at(x / 40, 3.3);
const edge = new Noise2(0x60f1);

function land(_: StageSpec, N: Noise2, M: Noise2): (u: number, v: number) => number {
  return (x, z) => {
    const n = -z, { far, high, more: [wide, tall] } = ground().read(x, z); let h = high + smoothstep(4, 20, far) * (0.35 * M.at(x / 13, n / 13) + 0.5 * N.at(x / 44, n / 44));
    // the walls: steps of hard rock with rubble at their feet, cut by side valleys; behind them the high plain
    let near = far; for (const [ix, iN, long, broad, , room] of ISLES) { const u = (n - iN) / long, over = Math.max(0, x - ix); if (Math.abs(u) < 4.2 && x > ix - broad - 40 && over < 160) near -= room * smoothstep(4.1, 1.8, Math.abs(u)) * smoothstep(broad + 100, broad + 62, over) * smoothstep(ix - broad - 40, ix - broad + 10, x); }
    const cut = 0.5 + 0.5 * N.at(x / 120 + 0.7, n / 120), e = near - wide! - 7 * M.at(x / 38, n / 38) - 16 * cut * cut, t = tall! * (0.82 + 0.3 * N.at(x / 170, n / 170));
    if (e > -9 && t > 0.5) h += t * (0.16 * smoothstep(-9, 6, e) + 0.30 * smoothstep(1, 7, e) + 0.12 * smoothstep(9, 20, e) + 0.26 * smoothstep(20, 27, e + 3 * M.at(x / 15, n / 15)) + 0.16 * smoothstep(34, 90, e)) + smoothstep(60, 900, e) * 46 * saturate(0.6 + N.fbm(x / 520, n / 520, 3));
    for (const [ix, iN, long, broad, tallest] of ISLES) { const u = (n - iN) / long, v = (x - ix) / broad, r = Math.sqrt(u * u + v * v) + 0.14 * M.at(x / 14, n / 14); if (r < 1.4) h += tallest * (0.22 * smoothstep(1.35, 1.0, r) + 0.5 * smoothstep(1.02, 0.86, r) + 0.28 * smoothstep(0.7, 0.45, r)); }
    { const d = Math.abs(n - streamAt(x, M)); if (d < 26 && far < 70) h -= 0.95 * smoothstep(20, 5, d); }
    if (n < 90) h = lerp(h, KEY, smoothstep(90, 40, n) * smoothstep(60, 20, Math.abs(x)) * (n < 60 ? smoothstep(6.5, 12, far) : 1)); // the quay, and the ramp out of the ship
    // the sea behind us, and a flat shore with the first dunes beside the gorge
    if (n < 220) { const wet = Math.max(smoothstep(-6, -6.6, n) * (far > 9 ? 1 : 0), smoothstep(60, -40, n - 0.1 * Math.abs(x) + 26 * M.at(x / 130, 1.1)) * smoothstep(34, 60, Math.abs(x))); if (wet > 0) h = lerp(h, SEA - 0.4, wet); }
    return h;
  };
}
const wet = (x: number, z: number): number => { const n = -z; if (n < 200) return 0; const d = Math.abs(n - 2512 - 0.22 * x - 9 * edge.at(x / 40, 3.3)); return d < 14 && ground().read(x, z).far < 60 ? (d < 6.5 ? 0.87 : 0.72 * smoothstep(14, 6.5, d)) : 0; };
const tufts = (x: number, z: number): number => { const { far, more } = ground().read(x, z); return saturate(0.8 * smoothstep(0.05, 0.4, edge.at(x / 9 + 50, z / 9)) * smoothstep(8, 16, far) * smoothstep(more[0]! + 4, more[0]! - 6, far)); };

/** the rough way behind each rock: stones and humps, but shorter */
const LANES: { from: number; to: number; points: readonly Point[]; k: number }[] = [{ from: 1160, to: 1808, points: [[103, -1300, 160], [114, -1410, 160], [106, -1520, 160]], k: 1 }, { from: 3418, to: 4150, points: [[66, -3450, 160], [77, -3560, 160], [66, -3670, 160]], k: 1 }];
const forks = (): Fork[] => LANES.map(({ from, to, points }) => ({ from, to, half: 3.1, lane: (road: RoadData) => { const lane = paced(through(road, from + RUN_UP, to + RUN_UP, points, 1, 40, 90)), up = new Float32Array(lane.count); for (let q = 0; q < lane.count; q++) up[q] = 0.3 * smoothstep(60, 95, q) * smoothstep(50, 90, lane.count - q) * (0.5 - 0.5 * dcos(q * 6.2832 / 23)) * (0.7 + 0.6 * edge.at(q / 31, from)); return { ...lane, up }; } }));

const ROCKS = [one('boulder_ochre_04', 1.1, 1.5, 0.12), one('boulder_ochre_01', 0.55, 0.53, 0.25), one('boulder_ochre_03', 0.28, 0.3, 0.3)], BUSH = [sp('thorn_scrub_01', 2, 0.6, 1.2, 0, 0.69, 0.04), sp('terra_grass_02', 1.4, 0.8, 1.5, 0, 0.42, 0.04), sp('thorn_scrub_02', 1, 0.7, 1.3, 0, 0.98, 0.06)];
function dress(k: Kit, when: 'first' | 'last'): void {
  if (when === 'last') return; const m = new Mason(k), { rng, out, zones, at, ground: g, L } = k, { stand, free } = setter(k), w = ground();
  ship(m, { x: 0, n: -8, yaw: Math.PI, up: KEY });
  { const p = at(L - 60, 0); pump(m, { x: p.x, n: -p.z, yaw: p.psi, up: g.height(p.x + 17, p.z) }); } m.done(); for (let q = 6; q < 90; q += 15) k.props.push({ type: 'glow', x: 0, y: KEY + 5.6, z: 8 + q, yaw: 0, s: -q, d: 0, n: 13, seed: 1 });
  // stones that have come down lie at the foot of the walls, never on the track; bushes and a few gums where there is water
  for (let t = 0; t < 900; t++) { const s = rng.range(480, L - 420), e = rng.chance(0.5) ? 1 : -1, d = e * rng.range(11, 24), p = at(s, d), near = w.read(p.x, p.z); if (near.far > near.more[0]! - 1 || !free(p.x, -p.z, 1.2)) continue; if (rng.chance(0.12)) stand(ROCKS[0]!, p.x, -p.z, rng.range(0.5, 1.1), true); else if (rng.chance(0.4)) stand(ROCKS[rng.chance(0.5) ? 1 : 2]!, p.x, -p.z, rng.range(0.6, 1.3), false); else stand(rng.weighted(BUSH, q => q.weight), p.x, -p.z, rng.range(0.7, 1.3), false); }
  for (let t = 0; t < 26; t++) { const x = rng.range(-46, 46), n = 2512 + 0.22 * x + (rng.chance(0.5) ? 1 : -1) * rng.range(9, 19), y = g.height(x, -n); if (k.clearOf(x, -n) < 9) continue; const tree = rng.chance(0.6) ? YOUNG_GUM : GUM, size = rng.range(0.6, 0.95); out.add(tree, x, y - 0.1, -n, rng.next() * 6.2832, size, 0, 0, rng.next()); out.circle(x, -n, tree.radius * size, y + 5, 3 as 2); zones.push({ x, z: -n, r: 2 }); }
}

export const gorge: Later = {
  params: { ...country({ onward: 0.88, half: [3.7, 3.7], grip: 6.8, topSpeed: 50, relief: 80, stones: 0, rough: 0.5, wild: 0.6, cutSlope: 0.5, fillSlope: 0.35, kmh: [110, 110] }) },
  species: { spruce: [], pine: [], broad: [], young: [], open: [], skirt: [], bush: BUSH, fern: [], heath: [], stump: [], log: [], stick: [], rock: ROCKS }, kinds: [GUM.kind, YOUNG_GUM.kind],
  roads: [{ id: 'gorge-1', name: 'The Gorge', look: 'gorge_morning', seed: 44, length: LONG, difficulty: 0.4 }],
  looks: ['gorge_morning'], names: [['The'], ['Gorge']], gap: ' ', sheer: 'exact', sea: SEA, land, wood: () => 0,
  drawn: { route: () => ground().route, half: () => 3.7, crests: () => [], splits: () => [Math.round(LONG / 3), Math.round(LONG * 2 / 3)], names: () => [[0, 'The beach'], [480, 'The gorge'], [2513, 'The ford'], [4484, 'The plain']], track: () => false, park: () => false },
  open: { plan: { earth: Surface.Dirt, damp: 0 }, forks, firm: Surface.Dirt, wide: s => { const w = Math.min(BAND, WIDE(s)); return [s < 60 ? 6 : Math.max(w, s < 420 || s > 4634 ? 40 : BAND), s < 60 ? 6 : Math.max(w, s < 420 || s > 4634 ? 40 : BAND)]; }, soft: () => 0, wet, tufts, jumps: () => [] },
  dress,
};
