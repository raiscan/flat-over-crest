import { expect, test } from 'bun:test';
import { TILE_N, type TerrainData } from '../../src/contracts.ts';
import { smoothstep } from '../../src/shared/mathx.ts';
import { tread } from '../../src/stage/yard.ts';

test('the edge of town agrees point for point with walking the wall, including the last short rows', () => {
  for (const cell of [0.25, 1, 4]) {
    const n = TILE_N, mask = new Uint8Array(n * n * 4).fill(173), want = mask.slice();
    const terrain = { levels: [{ cell, ix: new Int32Array(1), iz: new Int32Array(1), mask, count: 1 }] } as TerrainData;
    const town = (x: number, north: number) => Math.hypot(x - 29 * cell, north + 35 * cell) - 31 * cell;
    const wet = (x: number, north: number) => x + north < 2 ? .8 : 0;
    tread(terrain, [], town, wet);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = (i - 1) * cell, north = (1 - j) * cell, d = town(x, north), keep = smoothstep(3, 12, d);
      if (d <= 12) want.set([Math.max(173 * keep, 255 * wet(x, north)), 0, 38 * (1 - keep), 173 * keep], (j * n + i) * 4);
    }
    expect(mask).toEqual(want);
  }
});
