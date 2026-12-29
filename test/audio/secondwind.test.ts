import { expect, test } from 'bun:test';
import { RATE } from '../../src/audio/foley';
import { blow } from '../../src/audio/secondwind';
import { EMPTY, flaps } from '../../src/shared/secondwind';

test('the rubber lips speed up as the cushion empties and the last few splutters are quiet', () => {
  const a = new Float32Array(EMPTY * RATE), b = new Float32Array(a.length);
  blow(a, 1, 0, 714); blow(b, 1, 0, 583);
  expect(Math.abs(a[0]) + Math.abs(a[a.length - 1])).toBe(0);
  expect(a[2890]).not.toBe(b[2890]);
  const level = (x: Float32Array) => Math.sqrt(x.reduce((sum, n) => sum + n * n, 0) / x.length);
  expect(a.reduce((peak, x) => Math.max(peak, Math.abs(x)), 0)).toBeLessThan(1);
  expect(level(a.slice(0, 6000))).toBeGreaterThan(.11);
  expect(level(a.slice(-6000))).toBeLessThan(.095);
  expect(level(a.slice(-6000))).toBeGreaterThan(.005);
  for (const t of [.1, 1, 2.2]) {
    const i = Math.floor(t * RATE), hz = 48 + 109 * t / EMPTY;
    const power = (freq: number) => {
      let x = 0, y = 0;
      for (let n = i - 1440; n < i + 1440; n++) { const p = 2 * Math.PI * freq * n / RATE; x += a[n] * Math.sin(p); y += a[n] * Math.cos(p); }
      return x * x + y * y;
    };
    expect(power(hz)).toBeGreaterThan(3 * power(hz - 22));
    expect(flaps(t + .001, 1 - (t + .001) / EMPTY) - flaps(t, 1 - t / EMPTY)).toBeCloseTo(.001 * hz, 4);
  }
});
