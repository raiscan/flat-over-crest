/** A square height field and smooth ways to read it. Sample (i, j) is at world (x0 + i*cell, z0 + j*cell). */
export class Grid {
  constructor(public n: number, public cell: number, public x0: number, public z0: number, public h: Float32Array = new Float32Array(n * n)) {}
  get x1() { return this.x0 + (this.n - 1) * this.cell; }
  get z1() { return this.z0 + (this.n - 1) * this.cell; }
  /** inside with room for the 4 x 4 samples that smooth reading needs */
  covers(x: number, z: number, margin = 0): boolean {
    const m = this.cell * 2 + margin; return x > this.x0 + m && z > this.z0 + m && x < this.x1 - m && z < this.z1 - m;
  }
  bilinear(x: number, z: number): number {
    const n = this.n, m = n - 1.001;
    let gx = (x - this.x0) / this.cell, gz = (z - this.z0) / this.cell;
    gx = gx < 0 ? 0 : gx > m ? m : gx; gz = gz < 0 ? 0 : gz > m ? m : gz;
    const i = gx | 0, j = gz | 0, fx = gx - i, fz = gz - j, h = this.h, o = j * n + i;
    const a = h[o] + (h[o + 1] - h[o]) * fx, b = h[o + n] + (h[o + n + 1] - h[o + n]) * fx;
    return a + (b - a) * fz;
  }
  /** cubic B-spline: smooth slope and curvature, so no trace of the grid is left in the light on the hills */
  smooth(x: number, z: number): number {
    const n = this.n, h = this.h;
    let gx = (x - this.x0) / this.cell, gz = (z - this.z0) / this.cell;
    const hi = n - 2.001; gx = gx < 1 ? 1 : gx > hi ? hi : gx; gz = gz < 1 ? 1 : gz > hi ? hi : gz;
    const i = gx | 0, j = gz | 0, t = gx - i, u = gz - j;
    const t2 = t * t, t3 = t2 * t, u2 = u * u, u3 = u2 * u;
    const w0 = (1 - 3 * t + 3 * t2 - t3) / 6, w1 = (4 - 6 * t2 + 3 * t3) / 6, w2 = (1 + 3 * t + 3 * t2 - 3 * t3) / 6, w3 = t3 / 6;
    const v0 = (1 - 3 * u + 3 * u2 - u3) / 6, v1 = (4 - 6 * u2 + 3 * u3) / 6, v2 = (1 + 3 * u + 3 * u2 - 3 * u3) / 6, v3 = u3 / 6;
    let o = (j - 1) * n + i - 1;
    const a = h[o] * w0 + h[o + 1] * w1 + h[o + 2] * w2 + h[o + 3] * w3; o += n;
    const b = h[o] * w0 + h[o + 1] * w1 + h[o + 2] * w2 + h[o + 3] * w3; o += n;
    const c = h[o] * w0 + h[o + 1] * w1 + h[o + 2] * w2 + h[o + 3] * w3; o += n;
    const d = h[o] * w0 + h[o + 1] * w1 + h[o + 2] * w2 + h[o + 3] * w3;
    return a * v0 + b * v1 + c * v2 + d * v3;
  }
  /** the same for a whole block of evenly spaced points, about five times quicker: out[j*nx+i] at (x + i*step, z + j*step) */
  smoothBlock(x: number, z: number, step: number, nx: number, nz: number, out: Float32Array): void {
    const n = this.n, h = this.h, hi = n - 2.001;
    const wx = new Float64Array(nx * 4), ix = new Int32Array(nx);
    let iMin = n, iMax = 0;
    for (let i = 0; i < nx; i++) {
      let g = (x + i * step - this.x0) / this.cell; g = g < 1 ? 1 : g > hi ? hi : g; const k = g | 0, t = g - k, t2 = t * t, t3 = t2 * t;
      ix[i] = k - 1; if (k - 1 < iMin) iMin = k - 1; if (k + 2 > iMax) iMax = k + 2;
      wx[i * 4] = (1 - 3 * t + 3 * t2 - t3) / 6; wx[i * 4 + 1] = (4 - 6 * t2 + 3 * t3) / 6; wx[i * 4 + 2] = (1 + 3 * t + 3 * t2 - 3 * t3) / 6; wx[i * 4 + 3] = t3 / 6;
    }
    const col = new Float64Array(iMax - iMin + 1);
    for (let j = 0; j < nz; j++) {
      let g = (z + j * step - this.z0) / this.cell; g = g < 1 ? 1 : g > hi ? hi : g; const k = g | 0, t = g - k, t2 = t * t, t3 = t2 * t;
      const v0 = (1 - 3 * t + 3 * t2 - t3) / 6, v1 = (4 - 6 * t2 + 3 * t3) / 6, v2 = (1 + 3 * t + 3 * t2 - 3 * t3) / 6, v3 = t3 / 6;
      let o = (k - 1) * n + iMin;
      for (let i = 0; i < col.length; i++, o++) col[i] = h[o] * v0 + h[o + n] * v1 + h[o + 2 * n] * v2 + h[o + 3 * n] * v3;
      for (let i = 0; i < nx; i++) { const c = ix[i] - iMin, w = i * 4; out[j * nx + i] = col[c] * wx[w] + col[c + 1] * wx[w + 1] + col[c + 2] * wx[w + 2] + col[c + 3] * wx[w + 3]; }
    }
  }
}
