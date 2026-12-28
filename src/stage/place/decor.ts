import { dcos, dsin } from '../dmath.ts';
import type { Mason, Piece } from './masonry.ts';

/** Small things made of plain pieces that make a place out of a road. Each stands at x, n on the map and looks along `yaw` */
const about = (m: Mason, x: number, n: number, yaw: number) => { const c = dcos(yaw), s = dsin(yaw); return (a: number, b: number, wide: number, high: number, long: number, p: Piece, turn = 0) => m.put(x + a * c - b * s, n + a * s + b * c, yaw + turn, wide, high, long, p); };

/** a fishing boat, `long` metres, on water that stands at `y` */
export function boat(m: Mason, x: number, n: number, yaw: number, long: number, tone: number, y: number): void {
  const put = (a: number, b: number, wide: number, high: number, l: number, p: Piece, turn = 0) => about(m, x, n, yaw)(a, b, wide, high, l, { ...p, up: y + (p.up ?? 0), level: true, solid: false }, turn), w = long * 0.3; put(0, -long * 0.12, w, 1.25, long * 0.72, { stuff: 'paint', tone, up: -0.3 }); put(0, long * 0.36, w * 0.72, 1.55, long * 0.3, { stuff: 'paint', tone, up: -0.3 }); put(0, long * 0.52, w * 0.34, 1.85, long * 0.14, { stuff: 'paint', tone, up: -0.3 });
  put(0, -long * 0.1, w * 1.04, 0.14, long * 0.7, { stuff: 'wood', tone: 0.7, up: 0.95 }); put(0, -long * 0.2, w * 0.6, 1.7, long * 0.24, { stuff: 'paint', tone: 0.92, windows: 'tall', up: 1.0 }); put(0, -long * 0.2, w * 0.7, 0.14, long * 0.3, { stuff: 'paint', tone, up: 2.7 }); put(0, long * 0.08, 0.12, 4.6, 0.12, { stuff: 'wood', tone: 0.5, up: 1 }); put(0, long * 0.08, 0.2, 0.2, 0.2, { stuff: 'lamp', tone: 0.8, up: 5.6 });
}
