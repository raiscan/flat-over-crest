import { expect, test } from 'bun:test';
import { dt, fixture, gas } from './fixture';

test('mechanical power needs turning wheels, and runs backwards on the overrun', () => {
  const v = fixture().vehicle('twostep'), g = v.gauges!;
  v.setHeld(true); v.step(dt, gas(), []);
  expect(g.kw).toBe(0);
  v.setHeld(false);
  for (let i = 0; i < 300 && v.state.speed < 25; i++) v.step(dt, gas(), []);
  expect(g.kw).toBeGreaterThan(100);
  for (let i = 0; i < 20; i++) v.step(dt, gas(0, 0, .5), []);
  expect(g.kw).toBeWithin(-180, -1);
  v.place(0); expect(g.kw).toBe(0);
});
