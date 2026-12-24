import { hash32 } from './rng.ts';

const G2 = [1, 0, -1, 0, 0, 1, 0, -1, 0.7071, 0.7071, -0.7071, 0.7071, 0.7071, -0.7071, -0.7071, -0.7071];

/** Seeded gradient noise in two dimensions, about -1..1, with a table so it is quick. */
export class Noise2 {
  private p = new Uint8Array(512);
  constructor(seed: number) {
    const t = new Uint8Array(256); for (let i = 0; i < 256; i++) t[i] = i;
    for (let i = 255; i > 0; i--) { const j = (hash32(seed, i) >>> 0) % (i + 1); const v = t[i]; t[i] = t[j]; t[j] = v; }
    for (let i = 0; i < 512; i++) this.p[i] = t[i & 255];
  }
  at(x: number, y: number): number {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, X = xi & 255, Y = yi & 255, p = this.p;
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    const g = (h: number, dx: number, dy: number) => { const k = (h & 7) * 2; return G2[k] * dx + G2[k + 1] * dy; };
    const a = g(p[p[X] + Y], xf, yf), b = g(p[p[X + 1] + Y], xf - 1, yf), c = g(p[p[X] + Y + 1], xf, yf - 1), d = g(p[p[X + 1] + Y + 1], xf - 1, yf - 1);
    const ab = a + (b - a) * u, cd = c + (d - c) * u;
    return (ab + (cd - ab) * v) * 1.55;
  }
  /** several octaves, about -1..1 */
  fbm(x: number, y: number, octaves: number, gain = 0.5, lacunarity = 2.03): number {
    let sum = 0, amp = 1, norm = 0;
    for (let i = 0; i < octaves; i++) { sum += this.at(x + i * 17.13, y - i * 9.71) * amp; norm += amp; amp *= gain; x *= lacunarity; y *= lacunarity; }
    return sum / norm;
  }
  /** sharp ridges, 0..1 */
  ridged(x: number, y: number, octaves: number, gain = 0.5, lacunarity = 2.03): number {
    let sum = 0, amp = 1, norm = 0, prev = 1;
    for (let i = 0; i < octaves; i++) {
      const n = 1 - Math.abs(this.at(x + i * 31.7, y + i * 11.3)); const r = n * n * prev;
      sum += r * amp; norm += amp; prev = Math.min(1, r * 1.6); amp *= gain; x *= lacunarity; y *= lacunarity;
    }
    return sum / norm;
  }
}
