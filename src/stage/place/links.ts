import { dcos, dsin } from '../dmath.ts';
import type { Mason, Piece } from './masonry.ts';

/** What links two stages of Dust Run and stands in both: the ship, the last petrol pump, the wall of the mud city. Each at x, n on the map, looking along `yaw` */
type Spot = { x: number; n: number; yaw: number; /** height of the ground it stands on */ up: number };
const placer = (m: Mason, { x, n, yaw, up }: Spot) => { const c = dcos(yaw), s = dsin(yaw); return (a: number, b: number, wide: number, high: number, long: number, p: Piece & { at?: number }, turn = 0) => m.put(x + a * c - b * s, n + a * s + b * c, yaw + turn, wide, high, long, { ...p, up: up + (p.at ?? 0), level: true }); };

/** half as wide as the deck on which one drives, how long the ship is, and how high the deck lies over the quay */
export const DECK = 5.4, SHIP = 104, STEP = 1.3;
/** The ferry. `x`, `n`: the middle of the open door; it lies ahead of there, along `yaw`. One drives in between two walls of steel, under a low ceiling with lamps */
export function ship(m: Mason, spot: Spot): void {
  const put = placer(m, spot), hull: Piece = { stuff: 'steel', tone: 0.12, solid: true }, white: Piece = { stuff: 'paint', tone: 0.92, windows: 'round', solid: false }, L = SHIP, W = 11.5;
  for (const e of [-1, 1]) { put(e * (DECK + 0.5), L / 2, 1, 6.2, L, { stuff: 'paint', tone: 0.55, at: STEP - 0.6, solid: true }); put(e * W, L / 2 + 1, 1.4, 12.2, L - 2, { ...hull, at: -4.4, solid: false }); put(e * (W + DECK + 0.06) / 2, 0.6, W - DECK - 0.06, 12.2, 1.2, { ...hull, at: -4.4 }); }
  put(0, L / 2, 2 * W, 0.5, L, { stuff: 'steel', tone: 0.3, at: STEP + 5.6, solid: false }); put(0, L / 2, 2 * W + 1.4, 1.1, L, { ...hull, at: 7.8, solid: false }); put(0, L, 2 * W, 13, 1.4, { ...hull, at: -4.4 });
  put(0, L / 2 + 6, 2 * W - 3, 3, L - 26, { ...white, at: 8.9 }); put(0, L / 2 + 10, 2 * W - 6, 3, L - 44, { ...white, at: 11.9 }); put(0, L - 24, 2 * W - 2, 3.4, 10, { ...white, at: 14.9 }); put(0, L / 2, 6, 7, 9, { stuff: 'paint', tone: 0.05, at: 14.9, solid: false }); put(0, L / 2, 6.2, 1.6, 9.2, { stuff: 'paint', tone: 0.92, at: 18.6, solid: false });
  put(0, L - 22, 0.35, 11, 0.35, { stuff: 'steel', tone: 0.6, at: 18.3, solid: false }); for (const e of [-1, 1]) for (let q = 0; q < 6; q++) put(e * (W - 0.4), 22 + q * 11, 1.9, 1.7, 7, { stuff: 'paint', tone: 0.35, at: 10.6, solid: false });
  for (let q = 6; q < L; q += 12) for (const e of [-1, 1]) put(e * 3.2, q, 0.24, 0.12, 2.4, { stuff: 'lamp', tone: 0.8, at: STEP + 5.4, solid: false });
  put(0, L / 2, 2 * DECK, 0.3, L, { stuff: 'steel', tone: 0.35, at: STEP - 0.285, solid: false }); // the deck
  // the door has come down, and stripes show where one drives in
  for (const e of [-1, 1]) { put(e * (DECK + 0.6), -0.3, 0.8, 6.7, 0.8, { stuff: 'cloth', tone: 0.12, at: STEP - 0.8 }); put(e * (DECK + 0.6), -0.35, 0.5, 0.5, 0.5, { stuff: 'lamp', tone: 0.1, at: STEP + 5.75, solid: false }); }
}

/** The last petrol pump: a roof on four posts, two pumps, a hut, an old tank on legs, and a sign one sees from far away. It stands on the right of the road, which looks along `yaw` */
export function pump(m: Mason, spot: Spot): void {
  const put = placer(m, spot); put(17, 0, 9, 0.35, 13, { stuff: 'paint', tone: 0.8, at: 4.3, solid: false }); put(17, 0, 9.3, 0.7, 13.3, { stuff: 'cloth', tone: 0.12, at: 4.5, solid: false }); for (const a of [13.6, 20.4]) for (const b of [-5, 5]) put(a, b, 0.32, 4.3, 0.32, { stuff: 'steel', tone: 0.6 });
  for (const b of [-2.6, 2.6]) { put(16.4, b, 0.8, 1.9, 1.1, { stuff: 'paint', tone: 0.12 }); put(16.4, b, 0.6, 0.7, 0.8, { stuff: 'lamp', tone: 0.8, at: 1.9, solid: false }); } put(16.4, 0, 2, 0.25, 8, { stuff: 'concrete', tone: 0.6, solid: false });
  put(28, 1, 7, 3.3, 10, { stuff: 'mud', tone: 0.7, windows: 'small' }); put(28, 1, 7.8, 0.4, 10.8, { stuff: 'crate', tone: 0.2, at: 3.3, solid: false }); for (const [a, b] of [[26, 13], [28.6, 13], [26, 15.6], [28.6, 15.6]] as const) put(a, b, 0.25, 4.4, 0.25, { stuff: 'steel', tone: 0.4 }); put(27.3, 14.3, 3.6, 2.6, 3.6, { shape: 'round', stuff: 'steel', tone: 0.45, at: 4.4, solid: false });
  put(10.5, -11, 0.4, 9.5, 0.4, { stuff: 'steel', tone: 0.6 }); put(10.5, -11, 0.3, 2.6, 3.8, { stuff: 'cloth', tone: 0.12, at: 7.6, solid: false }, Math.PI / 2); for (const [a, b] of [[22, -9], [23.4, -9.6], [22.6, -7.8]] as const) put(a, b, 0.62, 0.9, 0.62, { shape: 'round', stuff: 'paint', tone: 0.12 });
}

/** The wall of the mud city with its gate, right across the way; the road goes through the middle. `long`: metres of wall to each side */
export function gate(m: Mason, spot: Spot, long = 110): void {
  const put = placer(m, spot), mud: Piece = { stuff: 'mud', tone: 0.6 }; for (const e of [-1, 1]) {
    put(e * (long / 2 + 4.6), 1.5, long, 9, 3, mud); for (let q = 0; q < long / 5.5; q++) put(e * (7.4 + q * 5.5), 0.4, 2.6, 1.6, 0.9, { ...mud, at: 9, solid: false });
    for (const [w, h, u] of [[8, 7, 0], [7, 7, 7], [6.1, 6, 14]] as const) put(e * 8.8, 0, w, h, w, { ...mud, at: u, windows: u ? 'small' : 'none', solid: u === 0 }); for (const a of [-1, 1]) for (const b of [-1, 1]) put(e * 8.8 + a * 2.4, b * 2.4, 0.8, 2.4, 0.8, { ...mud, at: 20, solid: false }); for (let r = 0; r < 3; r++) for (let q = -1; q <= 1; q++) put(e * 8.8 + q * 1.8, 0, 0.26, 0.26, 9 - r * 0.7, { stuff: 'wood', tone: 0.2, at: 9 + r * 4, solid: false });
  }
  put(0, 0, 12.6, 10.8, 5, { ...mud, shape: 'arch', solid: false }); put(0, 0, 10.6, 1.2, 1, { ...mud, at: 10.8, solid: false }); for (let q = -2; q <= 2; q++) put(q * 2.1, 2.2, 1.1, 1.3, 0.8, { ...mud, at: 10.8, solid: false });
}

/** the city behind that wall, as one sees it from outside: towers and domes over flat roofs */
export function skyline(m: Mason, spot: Spot): void {
  const put = placer(m, spot), mud: Piece = { stuff: 'mud', windows: 'small', solid: false }; for (const [a, b, w, h] of [[-62, 24, 8, 33], [-34, 46, 6, 26], [30, 40, 9, 41], [64, 20, 6, 25], [-98, 36, 7, 28], [96, 50, 7, 31], [12, 90, 8, 46], [-120, 70, 6, 24], [128, 30, 6, 22]] as const) { put(a, b, w, h * 0.6, w, { ...mud, tone: 0.55 }); put(a, b, w * 0.84, h * 0.28, w * 0.84, { ...mud, tone: 0.7, at: h * 0.6 }); put(a, b, w * 0.6, h * 0.12, w * 0.6, { ...mud, tone: 0.6, at: h * 0.88 }); put(a, b, w * 0.56, w * 0.36, w * 0.56, { shape: 'dome', stuff: 'mud', tone: 0.9, at: h, solid: false }); }
  for (let i = 0; i < 26; i++) { const a = -140 + i * 11.2, high = 7 + 5 * ((i * 0.618) % 1); put(a, 14 + 8 * ((i * 0.37) % 1), 11, high, 14, { ...mud, tone: 0.4 + 0.4 * ((i * 0.77) % 1) }); } put(-14, 30, 17, 15, 17, { ...mud, tone: 0.6 }); put(-14, 30, 16, 9.5, 16, { shape: 'dome', stuff: 'mud', tone: 0.9, at: 15, solid: false });
}
