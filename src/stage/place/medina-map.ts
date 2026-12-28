import { lerp, smoothstep } from '../../shared/mathx.ts';
import { carpet, course } from './carpet.ts';
import type { Point } from './earth.ts';

/**
 * The road through the Mud City, and how much room there is beside it. x to the east, n to the north, radius of the bend.
 *
 *  0     the forecourt, tents and palms
 *  66    THE GATE
 *  80    THE MARKET      a broad street, fifteen metres from wall to wall, stalls on both sides
 *  505   first alley     eighty-five metres under cloths
 *  595   THE WELL        a square round an old tree; ninety degrees to the left
 *  695   up to the wall
 *  800   THE CITY WALL   houses on the right, on the left a parapet, and behind it the desert and the low sun
 *  1140  the corner tower
 *  1220  THE ARCADES     the sun in the back, arches on both sides
 *  1475  second alley    under rooms that span it
 *  1550  THE PALM GARDEN  water, palms and low walls, long sweeping bends
 *  2050  THE DYERS       vats and wool of every colour
 *  2260  THE POTTERS     kilns and ten thousand bowls
 *  2390  third alley     washed with blue lime
 *  2490  THE ROOFS       up to the highest street of all, over the roofs one sees the great tower
 *  2812  last alley      it is nearly dark
 *  2925  THE GREAT SQUARE
 */
export const LONG = 3169, GATE = 66;
const POINTS: readonly (readonly [x: number, n: number, radius: number])[] = [
  [0, 0, 0], [0, 160, 150], [26, 310, 110], [2, 455, 90], [22, 640, 27], [-95, 634, 90], [-255, 650, 120], [-385, 722, 62], [-392, 862, 34], [-258, 868, 150], [-118, 884, 30], [-106, 1026, 60], [-44, 1124, 62], [-58, 1256, 58], [44, 1356, 58], [196, 1378, 32], [202, 1246, 30], [340, 1236, 30], [348, 1424, 90], [292, 1545, 55], [328, 1650, 46], [508, 1705, 62], [576, 1806, 64], [671, 1822, 0]];
export const ground = carpet(POINTS, LONG, course([[-90, 20], [120, 20.2], [320, 21.4], [505, 22.4], [600, 23.4], [690, 24], [880, 32], [1120, 32], [1215, 31], [1450, 26], [1560, 24.4], [1990, 24], [2200, 25], [2390, 27], [2495, 29], [2690, 37], [2760, 37], [2935, 30], [3060, 28.4], [3500, 28.4]]));

/** what the streets are like: from this metre on, metres from the edge of the road to the walls, left and right. In between it goes softly from the one to the other. In a bend there is more room on the outside */
const ROOM: readonly (readonly [s: number, left: number, right: number])[] = [
  [66, 3.6, 3.6], [100, 4.2, 4.2], [260, 3.6, 5.0], [340, 5.2, 3.6], [470, 4.0, 4.0], [500, 1.25, 1.25], [592, 1.25, 1.25], [612, 6, 9], [636, 15, 13], [662, 7, 11], [690, 3.4, 4.4], [780, 3.2, 3.6], [812, 1.9, 3.8], [900, 1.9, 4.6], [985, 2.0, 3.8], [1045, 5.5, 3.0], [1110, 2.2, 3.6], [1150, 5.0, 2.8], [1180, 8.5, 3.4], [1216, 4.4, 3.0], [1250, 2.6, 2.6],
  [1400, 2.8, 2.8], [1424, 3.2, 6.5], [1448, 3.6, 7.5], [1474, 1.3, 1.6], [1545, 1.25, 1.25], [1562, 6, 5], [1985, 6, 6], [2008, 3.0, 3.0], [2056, 3.4, 3.0], [2085, 9, 4], [2110, 10, 6], [2160, 7, 9], [2205, 5, 10], [2232, 4, 10], [2262, 3.2, 3.6], [2310, 3.4, 4.0], [2350, 3.2, 8.5], [2386, 1.5, 3.0], [2398, 1.25, 1.25], [2482, 1.25, 1.25], [2505, 3.0, 3.4], [2620, 2.4, 3.6],
  [2662, 6, 3.0], [2720, 2.6, 3.4], [2775, 7, 3.0], [2806, 1.6, 1.4], [2822, 1.25, 1.25], [2912, 1.25, 1.25], [2926, 5, 5], [2950, 10, 10], [2985, 13, 13], [3110, 9, 9], [3160, 6.5, 6.5], [3400, 6.5, 6.5]];
export function room(s: number, side: number): number { let i = 0; while (i < ROOM.length - 2 && ROOM[i + 1]![0] < s) i++; const a = ROOM[i]!, b = ROOM[i + 1]!; return lerp(a[side < 0 ? 1 : 2], b[side < 0 ? 1 : 2], smoothstep(a[0], b[0], s)); }
/** half the width of the road itself */
export const half = (s: number): number => { const at = HALF.findIndex(([t]) => t > s), [b, w1] = HALF[at < 0 ? HALF.length - 1 : at]!, [a, w0] = HALF[Math.max(0, (at < 0 ? HALF.length : at) - 1)]!; return lerp(w0, w1, smoothstep(a, b, s)); };
const HALF: readonly (readonly [s: number, half: number])[] = [[-90, 4.6], [30, 4.6], [58, 3.5], [100, 3.7], [480, 3.6], [505, 3.1], [590, 3.1], [620, 3.7], [690, 3.4], [1140, 3.5], [1180, 3.8], [1240, 3.4], [1450, 3.5], [1480, 3.1], [1545, 3.1], [1575, 3.5], [2060, 3.5], [2240, 3.7], [2380, 3.4], [2400, 3.1], [2480, 3.1], [2510, 3.4], [2800, 3.4], [2824, 3.1], [2910, 3.1], [2960, 5.5], [3010, 7.0], [3500, 7.0]];
/** alleys: only here are the walls an arm's length away. From where to where */
export const ALLEYS: readonly (readonly [from: number, to: number])[] = [[502, 592], [1476, 1548], [2396, 2484], [2820, 2914]];
export const PARTS: readonly (readonly [s: number, name: string])[] = [[0, 'The gate'], [100, 'The market'], [600, 'The well'], [800, 'The city wall'], [1220, 'The arcades'], [1560, 'The palm garden'], [2060, 'The dyers'], [2270, 'The potters'], [2500, 'The roofs'], [2925, 'The great square']];

/** where the town wall runs along the road, and the line of the wall round the whole town (its middle), with outside on the right of the way */
export const RAMPART = [812, 1172] as const;
let edge_: Point[] | null = null;
export function edge(): Point[] {
  if (edge_) return edge_; const { line } = ground(), by: Point[] = []; for (let s = RAMPART[1]; s >= RAMPART[0]; s -= 18) { const i = s + 90, d = -(half(s) + room(s, -1) + 0.55), c = Math.cos(line.psi[i]!), n = Math.sin(line.psi[i]!); by.push([line.x[i]! + c * d, -(line.z[i]! - n * d)]); }
  return edge_ = [[-150, GATE], [180, GATE], [196, 520], [300, 740], [410, 1090], [560, 1180], [600, 1540], [905, 1560], [905, 1990], [430, 1990], [250, 1800], [196, 1650], [150, 1490], [-190, 1480], [-240, 1190], [-404, 1010], [-408, 900], ...by, [-150, 606]];
}
/** metres outside the town wall; below zero inside */
export function outside(x: number, n: number): number {
  const p = edge(); let best = 1e12, inside = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [ax, an] = p[j]!, [bx, bn] = p[i]!, ux = bx - ax, un = bn - an, t = Math.max(0, Math.min(1, ((x - ax) * ux + (n - an) * un) / (ux * ux + un * un))), dx = x - ax - ux * t, dn = n - an - un * t, d = dx * dx + dn * dn; if (d < best) best = d; if (an > n !== bn > n && x < ax + ux * (n - an) / un) inside = !inside; }
  return (inside ? -1 : 1) * Math.sqrt(best);
}
/** the great square: its middle, which way it lies (the last straight runs along it), half its length and half its width */
export const SQUARE = { x: 640, n: 1793, yaw: -1.3963, long: 165, wide: 80 } as const;
/** the garden on both sides of the road: how far it reaches beyond the low walls */
export const GARDEN = [1562, 1992] as const;
