import { expect, test } from 'bun:test';
import { coverMask } from '../../src/gfx/cover/index.ts';

// The slab crosses all four tiles. Near and far roots are drawn from different sheets.
const levels = [.25, 1].map(cell => ({ cell, count: 4, ix: Int32Array.of(-1, 0, -1, 0), iz: Int32Array.of(-1, -1, 0, 0) }));
function covered(mask: Uint8Array, level: number, x: number, z: number) {
  const cell = levels[level]!.cell;
  return mask[level * 16384 + (64 + Math.floor(z / cell)) * 128 + 64 + Math.floor(x / cell)] === 255;
}

test('grass stops at the concrete veranda and pump bases, whichever way the roadhouse faces', () => {
  for (const yaw of [0, .63, -1.28, Math.PI]) {
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    const at = (a: number, b: number) => ({ x: c * a - sn * b, z: -sn * a - c * b, y: 0, yaw, s: 0, d: 0, seed: 0 });
    const props = [{ type: 'roadhouse', ...at(0, 0) }, ...[-1.3, 1.3].map(a => ({ type: 'bowser', ...at(a, 7.6) }))];
    const mask = coverMask(levels, new Float32Array(), props);
    for (const level of [0, 1]) {
      const blocked = (a: number, b: number) => { const { x, z } = at(a, b); return covered(mask, level, x, z); };
      for (const a of [-6.55, -3, 0, 3, 6.55]) for (const b of [-3.7, 0, 3.2, 5.5]) expect(blocked(a, b)).toBe(true);
      expect(blocked(-1.3, 7.6)).toBe(true); expect(blocked(1.3, 7.6)).toBe(true);
      expect(blocked(8.5, 2)).toBe(false); expect(blocked(0, -5.4)).toBe(false);
      if (!level) expect(blocked(0, 7.6)).toBe(false);
    }
  }
});

test('the bus shelter bench and the tea machine stand on separate pads of bare concrete', () => {
  for (const yaw of [-2.3, .13, Math.PI / 2]) {
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    const at = (x: number, z: number) => ({ x: c * x + sn * z, z: -sn * x + c * z, yaw, y: 0, s: 0, d: 0, seed: 0 });
    const mask = coverMask(levels, new Float32Array(), [
      { type: 'own:bus_stop', ...at(0, 0) }, { type: 'own:vending', ...at(3.4, -.3) },
    ]);
    for (const level of [0, 1]) {
      const blocked = (a: number, b: number) => { const { x, z } = at(a, b); return covered(mask, level, x, z); };
      for (const x of [-1.85, 0, 1.85]) for (const z of [-1.15, .6, .95]) expect(blocked(x, z)).toBe(true);
      for (const x of [2.82, 3.98]) for (const z of [-.74, .14]) expect(blocked(x, z)).toBe(true);
      expect(blocked(-3.5, 0)).toBe(false);
      if (!level) expect(blocked(2.35, 0)).toBe(false);
    }
  }
});

test('a wall still clears grass in the next tile and stops at its rounded end', () => {
  const mask = coverMask(levels, Float32Array.of(-.1, -4, -.1, 2, .6, 1.5, 0), []);
  expect(covered(mask, 0, .32, -2)).toBe(true);
  expect(covered(mask, 0, -.1, 2.52)).toBe(true);
  expect(covered(mask, 0, .9, -2)).toBe(false);
  expect(covered(mask, 0, -.1, 3.1)).toBe(false);
});
