import type { PropPlacement } from '../../contracts.ts';
import { smoothstep } from '../../shared/mathx.ts';

/** The whale and the boats that are under way: where they are at any moment, worked out from the clock alone. */

/** points along the back of the whale, from the tips of its tail to its nose, and the piece of its model between them (tail at +z) */
export const GROWN = 1.3 /* it is that much larger than its model */, SPINE = 8, TAIL = 7.2, NOSE = -6.4;
export const STEP = (TAIL - NOSE) / (SPINE - 1);
/** seconds: the leap, the first and the second time it comes up to breathe, and when it begins again if somebody is still there */
const UP = 1.5, FALL = 2.17, SWIM = 2.9;
export const AGAIN = 3.9, FURTHER = 13, FIRST = 10.4, SECOND = 21;
export const SHOW = 36;

/** The whale t seconds after it was called. out: for every point of the spine metres ahead, metres above the water, how steeply it points upwards, how far it has rolled. Returns whether one sees anything of it. */
export function whaleAt(t: number, out: Float32Array): boolean {
  const twice = t >= AGAIN; if (twice && t < AGAIN + 3.35) t -= AGAIN;
  if (t > 0 && t < 3.35) { // a leap, and another: up out of the deep, over on its side, and down with all its weight
    const y = 2.5 - 4.905 * (t - UP) ** 2, f = 4.4 * (t - UP) + (twice ? FURTHER : 0), pitch = 1.18 - 0.42 * smoothstep(0.85, UP, t) - 0.62 * smoothstep(UP, FALL, t) - 0.34 * smoothstep(FALL, 3.15, t), roll = (twice ? -1.5 : 1.75) * smoothstep(0.75, 2.2, t), bend = 0.055 * smoothstep(0.55, 1.55, t);
    let a = 0, b = 0; for (let i = 0; i < SPINE; i++) { const q = pitch + (i - 3.5) * bend; if (i) { const m = q - bend / 2; a += Math.cos(m) * STEP; b += Math.sin(m) * STEP; } out[i * 4] = a; out[i * 4 + 1] = b; out[i * 4 + 2] = q; out[i * 4 + 3] = roll; }
    const ca = (out[12] + out[16]) / 2, cb = (out[13] + out[17]) / 2; for (let i = 0; i < SPINE; i++) { out[i * 4] += f - ca; out[i * 4 + 1] += y - cb; } return true;
  }
  const last = t >= SECOND, u = (t - (last ? SECOND : FIRST)) * SWIM - 8; if (t < FIRST || u > (last ? 23 : 21)) { for (let i = 0; i < SPINE; i++) { out[i * 4] = 0; out[i * 4 + 1] = -30; out[i * 4 + 2] = out[i * 4 + 3] = 0; } return false; }
  // it follows its own nose over an arch; before it goes down for good it lifts its tail
  const lift = last ? smoothstep(9, 13, u) : 0, sink = last ? 5.5 * smoothstep(14.5, 21, u) : 0, base = last ? 47 : 24;
  for (let i = 0; i < SPINE; i++) { const v = u - (SPINE - 1 - i) * STEP, wide = v < 0 ? 5.4 : last ? 3.7 : 4.8, k = 1 - i / 3.2; out[i * 4] = base + v + (k > 0 ? lift * 1.1 * k * k : 0); out[i * 4 + 1] = 0.22 - 3.9 * (1 - Math.exp(-((v / wide) ** 2))) + (k > 0 ? lift * 5 * k ** 1.35 : 0) - sink; out[i * 4 + 3] = 0; }
  // a back does not stretch: from the chest to both ends every piece is as long as it was built, whatever way it points
  for (const way of [-1, 1]) { let rx = out[20], ry = out[21]; for (let i = 5 + way; i >= 0 && i < SPINE; i += way) { const x = out[i * 4], y = out[i * 4 + 1], l = STEP / (Math.hypot(x - rx, y - ry) || 1), o = (i - way) * 4; out[i * 4] = out[o] + (x - rx) * l; out[i * 4 + 1] = out[o + 1] + (y - ry) * l; rx = x; ry = y; } }
  for (let i = 0; i < SPINE; i++) { const p = Math.max(0, i - 1), q = Math.min(SPINE - 1, i + 1); out[i * 4 + 2] = Math.atan2(out[q * 4 + 1] - out[p * 4 + 1], out[q * 4] - out[p * 4]); }
  return true;
}

/** what it throws up: seconds after it was called, metres ahead, kind (1 = its breath, 2 = water), how strong */
export const BURSTS: readonly (readonly [at: number, ahead: number, kind: number, power: number])[] = [[0.37, -2, 2, 0.35], [FALL - 0.05, 3.4, 2, 1], [AGAIN + 0.37, FURTHER - 2, 2, 0.35], [AGAIN + FALL - 0.05, FURTHER + 3.4, 2, 1], [FIRST + 2.85, 22, 1, 1], [SECOND + 2.85, 45, 1, 1], [SECOND + 8.6, 50, 2, 0.25]];
/** and how long one sees it */
export const LASTS = [0, 3.4, 3.1];

/** A boat that goes round and round where the fish are. Returns its heading (yaw); out: x, z. */
export function boatAt(p: Pick<PropPlacement, 'x' | 'z' | 'yaw' | 'type'>, time: number, out: number[]): number {
  const [long, wide, speed] = p.type === 'trawler' ? [46, 27, 3.1] : [150, 34, 1.7], a = time * speed / ((long + wide) / 2) + (p.x * 0.7 + p.z) % 6.283, c = Math.cos(p.yaw), s = Math.sin(p.yaw), f = Math.cos(a) * long, r = Math.sin(a) * wide, vf = -Math.sin(a) * long, vr = Math.cos(a) * wide;
  out[0] = p.x - s * f + c * r; out[1] = p.z - c * f - s * r; const vx = -s * vf + c * vr, vz = -c * vf - s * vr; return Math.atan2(-vx, -vz);
}
