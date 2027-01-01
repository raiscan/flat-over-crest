import { dcos, dsin } from '../dmath.ts';
import type { Rng } from '../../shared/rng.ts';
import type { Mason, Piece } from './masonry.ts';

/** Small things made of plain pieces that make a place out of a road: fountains and hedges, boats, stalls, palms, tents. Each stands at x, n on the map and looks along `yaw` */
const about = (m: Mason, x: number, n: number, yaw: number) => { const c = dcos(yaw), s = dsin(yaw); return (a: number, b: number, wide: number, high: number, long: number, p: Piece, turn = 0) => m.put(x + a * c - b * s, n + a * s + b * c, yaw + turn, wide, high, long, p); };
const STONE: Piece = { stuff: 'stone', tone: 0.85 };

/** a round basin, a pillar in it, a smaller basin on that */
export function fountain(m: Mason, x: number, n: number, size = 1): void {
  m.put(x, n, 0, 9 * size, 0.7, 9 * size, { ...STONE, shape: 'round', solid: true }); m.put(x, n, 0, 8.2 * size, 0.06, 8.2 * size, { shape: 'round', stuff: 'slate', tone: 0.7, up: 0.69, solid: false }); m.put(x, n, 0, 1.1 * size, 2.6 * size, 1.1 * size, { ...STONE, shape: 'round' });
  m.put(x, n, 0, 3.6 * size, 0.35, 3.6 * size, { ...STONE, shape: 'round', up: 2.2 * size, solid: false }); m.put(x, n, 0, 0.7 * size, 1.5 * size, 0.7 * size, { ...STONE, shape: 'round', up: 2.5 * size, solid: false }); m.put(x, n, 0, 1.2 * size, 0.7 * size, 1.2 * size, { ...STONE, shape: 'dome', up: 4 * size, solid: false });
}
/** somebody important, long ago, on a block of stone, with one arm in the air */
export function statue(m: Mason, x: number, n: number, yaw: number): void {
  const put = about(m, x, n, yaw), up = 1.9; put(0, 0, 1.5, up, 1.5, STONE); put(0, 0, 1.8, 0.18, 1.8, { ...STONE, up, solid: false }); put(0, 0, 0.75, 1.15, 0.6, { ...STONE, shape: 'cone', up: up + 0.1, solid: false }); put(0, 0, 0.5, 0.9, 0.34, { ...STONE, up: up + 0.75, solid: false }); put(0, 0, 0.3, 0.32, 0.3, { ...STONE, shape: 'dome', up: up + 1.68, solid: false }); put(0.34, 0, 0.13, 0.8, 0.13, { ...STONE, up: up + 1.4, solid: false });
}
/** a yew that somebody has cut into a cone, a ball or a box for three hundred years */
export function yew(m: Mason, x: number, n: number, high: number, kind: number): void {
  const p: Piece = { stuff: 'leaf', tone: 0.3 }; if (kind < 0.55) m.put(x, n, 0, high * 0.52, high, high * 0.52, { ...p, shape: 'cone' }); else if (kind < 0.8) { m.put(x, n, 0, 0.25, high * 0.5, 0.25, { stuff: 'wood', tone: 0.3, solid: false }); m.put(x, n, 0, high * 0.7, high * 0.6, high * 0.7, { ...p, shape: 'dome', up: high * 0.4 }); } else m.put(x, n, 0, high * 0.45, high, high * 0.45, p);
}
/** a hedge along points [x, n] */
export const hedge = (m: Mason, points: readonly (readonly [number, number])[], high = 1.1, thick = 0.9): void => m.wall(points, high, thick, { stuff: 'leaf', tone: 0.35, solid: true });
/** a white tent with a pointed roof, open to the front */
export function tent(m: Mason, x: number, n: number, yaw: number, wide: number, long: number, tone = 0.9): void {
  const put = about(m, x, n, yaw); for (const a of [-1, 1]) for (const b of [-1, 1]) put(a * wide / 2, b * long / 2, 0.12, 2.7, 0.12, { stuff: 'steel', tone: 0.8, solid: false }); put(0, 0, wide + 0.5, 0.35, long + 0.5, { stuff: 'paint', tone, up: 2.55, solid: false }); put(0, 0, wide + 0.5, 1.7, long + 0.5, { shape: 'hip', stuff: 'paint', tone, up: 2.9, solid: false });
  put(0, -long / 2, wide, 2.6, 0.08, { stuff: 'paint', tone, solid: true }); put(0, 0.2, wide * 0.7, 0.9, 0.9, { stuff: 'cloth', tone: 0.3 });
}
/** a lorry that carries spare parts and a kitchen: cab, box, wheels */
export function lorry(m: Mason, x: number, n: number, yaw: number, tone: number): void {
  const put = about(m, x, n, yaw); put(0, -1.6, 2.5, 2.9, 7.6, { stuff: 'paint', tone, up: 1.0, solid: true }); put(0, 3.4, 2.4, 2.3, 2.1, { stuff: 'paint', tone: 0.92, up: 0.75, solid: true }); put(0, 4.3, 2.2, 0.85, 0.36, { stuff: 'slate', tone: 0.1, up: 1.9, solid: false }); put(0, 0, 2.2, 0.5, 9, { stuff: 'steel', tone: 0.1, up: 0.55, solid: false });
  for (const b of [3.3, -2.6, -3.9]) for (const e of [-1, 1]) put(e * 1.0, b, 0.36, 1.0, 1.0, { stuff: 'steel', tone: 0.02, solid: false }); put(0, 3.4, 2.0, 0.2, 0.3, { stuff: 'lamp', tone: 0.45, up: 3.05, solid: false });
}
/** a balloon in the morning air: `up` metres to its basket, `size` metres across */
export function balloon(m: Mason, x: number, n: number, up: number, size: number, tone: number): void {
  const p: Piece = { stuff: 'cloth', tone, solid: false }, mid = up + size * 0.95; m.put(x, n, 0, size, size * 0.56, size, { ...p, shape: 'dome', up: mid }); m.put(x, n, 0, size, -size * 0.36, size, { ...p, shape: 'dome', up: mid + 0.01 }); m.put(x, n, 0, size * 0.62, -size * 0.62, size * 0.62, { ...p, shape: 'cone', up: mid - size * 0.24 });
  m.put(x, n, 0, 1.5, 1.1, 1.5, { stuff: 'wood', tone: 0.7, up, solid: false }); m.put(x, n, 0, 0.3, 0.5, 0.3, { stuff: 'lamp', tone: 0.45, up: up + 2.4, solid: false });
}
/** a fishing boat in the water: `y` is the level of the sea */
export function boat(m: Mason, x: number, n: number, yaw: number, long: number, tone: number, y: number): void {
  const put = (a: number, b: number, wide: number, high: number, l: number, p: Piece, turn = 0) => about(m, x, n, yaw)(a, b, wide, high, l, { ...p, up: y + (p.up ?? 0), level: true, solid: false }, turn), w = long * 0.3; put(0, -long * 0.12, w, 1.25, long * 0.72, { stuff: 'paint', tone, up: -0.3 }); put(0, long * 0.36, w * 0.72, 1.55, long * 0.3, { stuff: 'paint', tone, up: -0.3 }); put(0, long * 0.52, w * 0.34, 1.85, long * 0.14, { stuff: 'paint', tone, up: -0.3 });
  put(0, -long * 0.1, w * 1.04, 0.14, long * 0.7, { stuff: 'wood', tone: 0.7, up: 0.95 }); put(0, -long * 0.2, w * 0.6, 1.7, long * 0.24, { stuff: 'paint', tone: 0.92, windows: 'tall', up: 1.0 }); put(0, -long * 0.2, w * 0.7, 0.14, long * 0.3, { stuff: 'paint', tone, up: 2.7 }); put(0, long * 0.08, 0.12, 4.6, 0.12, { stuff: 'wood', tone: 0.5, up: 1 }); put(0, long * 0.08, 0.2, 0.2, 0.2, { stuff: 'lamp', tone: 0.8, up: 5.6 });
}
/** a stall in the market: four poles, a cloth over them, a table with something on it */
export function stall(m: Mason, x: number, n: number, yaw: number, rng: Rng): void {
  const put = about(m, x, n, yaw), tone = rng.next(), w = rng.range(2.4, 3.2); for (const a of [-1, 1]) for (const b of [-1, 1]) put(a * w / 2, b * 0.8, 0.09, b < 0 ? 2.5 : 2.1, 0.09, { stuff: 'wood', tone: 0.5, solid: false }); put(0, 0, w + 0.4, 0.42, 2.1, { shape: 'wedge', stuff: 'cloth', tone, up: 2.1, solid: false }, Math.PI); put(0, 0.25, w * 0.92, 0.8, 0.9, { stuff: 'wood', tone: 0.6, solid: true });
  for (let i = -1; i <= 1; i++) put(i * w * 0.28, 0.25, w * 0.24, rng.range(0.16, 0.34), 0.7, { shape: 'dome', stuff: rng.chance(0.6) ? 'crate' : 'tile', tone: rng.pick([0.05, 0.4, 0.95, 0.75]), up: 0.8, solid: false });
}
/** jars of clay, as tall as a child, in a group */
export function jars(m: Mason, x: number, n: number, rng: Rng, many = 3): void { for (let i = 0; i < many; i++) { const a = i * 2.3 + rng.next(), r = i ? 0.55 : 0, h = rng.range(0.6, 1.15), X = x + dcos(a) * r, N = n + dsin(a) * r; m.put(X, N, 0, h * 0.62, h * 0.7, h * 0.62, { shape: 'round', stuff: 'tile', tone: rng.next(), solid: false }); m.put(X, N, 0, h * 0.62, h * 0.24, h * 0.62, { shape: 'dome', stuff: 'tile', tone: rng.next(), up: h * 0.7, solid: false }); m.put(X, N, 0, h * 0.3, h * 0.3, h * 0.3, { shape: 'round', stuff: 'tile', tone: 0.3, up: h * 0.8, solid: false }); } }
/** a date palm: a trunk that has grown towards the light, a crown of long leaves, and dates */
export function palm(m: Mason, x: number, n: number, high: number, rng: Rng): void {
  const lean = rng.range(0, 6.2832), far = high * rng.range(0.04, 0.13), parts = 5; for (let i = 0; i < parts; i++) { const t = (i + 0.5) / parts, off = far * t * t; m.put(x + dcos(lean) * off, n + dsin(lean) * off, 0, 0.46 - 0.12 * t, high / parts + 0.1, 0.46 - 0.12 * t, { shape: 'round', stuff: 'wood', tone: 0.75, up: high * i / parts, solid: i === 0 }); }
  const X = x + dcos(lean) * far, N = n + dsin(lean) * far; m.put(X, N, 0, 0.9, 0.7, 0.9, { shape: 'dome', stuff: 'tile', tone: 0.9, up: high - 0.5, solid: false }); for (let ring = 0; ring < 3; ring++) for (let i = 0, k = 8 - ring; i < k; i++) m.put(X, N, (i + ring * 0.5) / k * 6.2832 + rng.range(-0.2, 0.2), 0.95, [1.5, 3.4, 5.4][ring]! * rng.range(0.85, 1.15), [3.2, 3.1, 2.3][ring]! * rng.range(0.9, 1.1), { shape: 'frond', stuff: 'leaf', tone: 0.7, up: high - 0.15 + 0.12 * ring, solid: false });
}
