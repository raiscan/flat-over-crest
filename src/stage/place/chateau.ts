import { Surface, type StageSpec } from '../../contracts.ts';
import { lerp, saturate, smoothstep } from '../../shared/mathx.ts';
import type { Noise2 } from '../../shared/noise.ts';
import { birch, log, lowSpruce, sp, spruce, stick, stump } from '../kinds.ts';
import type { Later } from '../places.ts';
import type { Kit } from '../props.ts';
import { carpet, course } from './carpet.ts';
import { Mason } from './masonry.ts';

/**
 * Dust Run, 1: The Château. Two and a half kilometres of frozen gravel at first light: away from the lawn before the house, between thousands of people, down the avenue, round the lake, through the
 * wood and out over the fields, until the snowy mountains stand straight ahead. The road is drawn by hand on a map: x metres to the east, n metres to the north, the way we go.
 */
const LONG = 2474;
const ground = carpet([[0, 0, 0], [0, 395, 62], [128, 512, 52], [96, 690, 46], [-92, 742, 44], [-172, 930, 60], [-40, 1085, 48], [70, 1160, 60], [40, 1420, 120], [-46, 1640, 95], [18, 1850, 130], [18, 2160, 0]], LONG,
  course([[-90, 42], [260, 40], [560, 34], [900, 36], [1250, 47], [1600, 44], [1900, 51], [2200, 47], [2700, 49]]));
/** the lake in the park: x, n, half its length, half its width */
const LAKE = [10, 610, 74, 46] as const, WATER = 32.6;

function land(_: StageSpec, N: Noise2, M: Noise2): (u: number, v: number) => number {
  return (x, z) => {
    const n = -z, { far, high } = ground().read(x, z), off = smoothstep(4, 60, far); let h = high + off * (1.6 * N.at(x / 130, n / 130) + 0.5 * M.at(x / 31, n / 31)) + smoothstep(60, 700, far) * 9 * N.fbm(x / 620, n / 620, 3);
    { const r = Math.sqrt(((x - LAKE[0]) / LAKE[2]) ** 2 + ((n - LAKE[1]) / LAKE[3]) ** 2) + 0.08 * M.at(x / 24, n / 24); if (r < 1.7) h = lerp(WATER - 0.4 * smoothstep(1.0, 0.85, r), h, smoothstep(0.96, 1.6, r)); }
    // far in the north, right across the way we go: the mountains
    if (n > 4200) { const up = smoothstep(4600, 9800, n), rib = 1 - Math.abs(N.fbm(x / 1500 + 3, n / 1500, 4)) * 2.1; h += up * (420 + 1150 * saturate(rib)) * lerp(0.72, 1, saturate(0.5 + M.at(x / 2600, n / 5200))); }
    return h;
  };
}
/** woods in blocks with fields between them, never on the lawn, the avenue or the lake */
const wood = (N: Noise2, x: number, z: number): number => { const n = -z, inPark = smoothstep(520, 430, n) * smoothstep(190, 150, Math.abs(x)), lake = smoothstep(1.7, 1.3, Math.sqrt(((x - LAKE[0]) / LAKE[2]) ** 2 + ((n - LAKE[1]) / LAKE[3]) ** 2)); return saturate((N.at(x / 210 + 0.3, n / 190) + 0.12 + 0.55 * smoothstep(620, 760, n) * smoothstep(1330, 1180, n)) * 3) * (1 - Math.max(inPark, lake)) * smoothstep(1330, 1500, n > 1500 ? 1500 - 0.12 * (n - 1500) : 1500); };

function dress(k: Kit, when: 'first' | 'last'): void {
  if (when === 'last') return; const m = new Mason(k), { out, zones, props, rng, at, half } = k;
  // the house: a long front, two wings, round towers, a steep roof of slate
  const wall = { stuff: 'stone', tone: 0.78, windows: 'tall' } as const, roof = { shape: 'hip', high: 9, stuff: 'slate', tone: 0.35 } as const, Y = -146;
  m.house(0, Y, 0, 58, 13, 16, wall, roof); for (const e of [-1, 1]) { m.house(e * 40, Y + 9, 0, 22, 11.5, 34, wall, { ...roof, high: 8 }); m.put(e * 30, Y + 25, 0, 7.5, 17, 7.5, { ...wall, shape: 'round' }); m.put(e * 30, Y + 25, 0, 8.6, 9, 8.6, { shape: 'cone', stuff: 'slate', tone: 0.35, up: 17, solid: false }); m.wall([[e * 51, Y + 26], [e * 51, Y + 70]], 1.1, 0.5, { stuff: 'stone', tone: 0.7 }); }
  m.house(0, Y + 6, 0, 15, 17, 16, wall, { ...roof, high: 11 }); zones.push({ x: 0, z: -Y - 40, r: 60 });
  // the gate at the far end of the avenue, and lodges beside it
  for (const e of [-1, 1]) { const p = at(312, e * (half(312, e) + 3.4)); m.put(p.x, -p.z, p.psi, 1.5, 4.6, 1.5, { stuff: 'stone', tone: 0.8 }); m.put(p.x, -p.z, p.psi, 2, 0.5, 2, { stuff: 'stone', tone: 0.9, up: 4.6, solid: false }); const q = at(318, e * 17); m.house(q.x, -q.z, q.psi, 7, 3.6, 9, { stuff: 'plaster', tone: 0.8, windows: 'tall' }, { shape: 'hip', high: 3.4, stuff: 'slate', tone: 0.35 }); }
  m.done();
  // old trees in two rows
  const tree = birch[0]!; for (let s = 34; s < 296; s += 15) for (const e of [-1, 1]) { const d = e * (half(s, e) + 6.2 + rng.range(-0.3, 0.3)), p = at(s, d), size = rng.range(0.95, 1.15); out.add(tree, p.x, p.y - 0.1, p.z, rng.next() * 6.2832, size, 0, 0, rng.next()); out.circle(p.x, p.z, 0.2, p.y + 6, 3 as 2); zones.push({ x: p.x, z: p.z, r: 3 }); }
  // people, and people, and people: behind ropes on both sides of the lawn and the avenue
  for (const e of [-1, 1]) for (let s = -58; s < 290; s += 24) { const d = e * (half(s, e) + (s < 30 ? 7.5 : 9.6)), path: number[] = []; for (let q = 0; q <= 20; q += 2) { const p = at(s + q, d + e * 1.5); path.push(p.x, p.y, p.z); } const p = at(s + 10, d), a = at(s + 10, d + e * 1.5); props.push({ type: 'crowd', ...a, yaw: a.psi + e * Math.PI / 2, s: s + 10, d: d + e * 1.5, path, n: 34, seed: rng.int(0, 65535) }); const rope: number[] = []; for (let q = 0; q <= 24; q += 4) { const r = at(s + q, d); rope.push(r.x, r.y, r.z); } props.push({ type: 'tape', x: p.x, y: p.y, z: p.z, yaw: p.psi, s: s + 10, d, path: rope, seed: rng.int(0, 65535) }); k.take(s, s + 24, e); }
}

const BROAD = [...birch, sp('scots_pine_open_01', 0.3, 0.62, 1.0, 0.26, 12.6, 0.05)];
export const chateau: Later = {
  params: {
    tarmac: false, snow: false, surface: Surface.Gravel, half: [3.9, 3.9], grip: 7, topSpeed: 44, maxGrade: 0.12, ditch: 0.1, cutSlope: 0.7, fillSlope: 0.45,
    rough: 0.45, wild: 0.35, wet: 0.12, puddles: 0.1, steepest: 0.6, droplets: 0.02, dropStrength: 0.2, forest: 0.5, density: 0.05, jumps: 0,
    like: 'glen', sections: () => ({ flow: 1 }), setPieces: ['flow'], lively: 0, steepWant: 0, crests: 0.6, relief: 30, rolling: 0.03, kmh: [100, 100], apart: 26,
    bend: [0, 1, 0, 1], aside: 0, wide: 0, fall: 0, knolls: [0, 1], pull: 0, smooth: 0, fine: [0.8, 97], gullies: 0, bumpy: 0.2, bluff: 0, burns: 0,
    block: 200, edge: [60, 0.6], treeline: () => 1e6, skirts: 0.5, lush: 0.5, stones: 0.15, homes: 0, onward: 0.64,
  },
  species: { spruce: [...spruce, ...lowSpruce(0.4)], pine: BROAD, broad: BROAD, young: lowSpruce(1), open: [], skirt: lowSpruce(1), bush: [], fern: [sp('bracken_rust', 1, 0.7, 1.2, 0, 0.8, 0.1)], heath: [], stump, log, stick, rock: [sp('boulder_a', 1, 0.5, 1, 0.3, 0.4)] },
  roads: [{ id: 'chateau-1', name: 'The Château', look: 'chateau_frost', seed: 11, length: LONG, difficulty: 0.3 }],
  looks: ['chateau_frost'], names: [['The'], ['Château']], gap: ' ', sheer: 'exact', sea: WATER, land, wood,
  drawn: { route: () => ground().route, leads: true, half: () => 3.9, jumps: () => [[2292, 1.2]], crests: () => [], splits: () => [Math.round(LONG / 2)], names: () => [[0, 'The avenue'], [420, 'The lake'], [1050, 'The wood'], [1700, 'The fields']], track: () => false, park: () => false },
  dress,
};
