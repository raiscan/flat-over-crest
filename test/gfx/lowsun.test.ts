import { expect, test } from 'bun:test';
import { AIRS } from '../../src/gfx/places.ts';
import { lowSun } from '../../src/gfx/sky.ts';

test('a low sun by day is made up for, night and cloud are left as they are', () => {
  expect(lowSun(AIRS.jarvi_evening, 0.19)).toBeCloseTo(1 / 0.45);
  expect(lowSun(AIRS.jarvi_day, 0.68)).toBeCloseTo(1 / 0.68);
  for (const look of ['glen_mist', 'glen_rain', 'fjell_dusk', 'fjell_night', 'noel_eve', 'noel_night', 'col_storm'] as const) expect(lowSun(AIRS[look], 0.2)).toBe(1);
});
