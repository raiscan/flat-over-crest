import { expect, test } from 'bun:test';
import { dt, fixture, gas } from './fixture';
import { LEVELS } from '../../src/shared/help';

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

test('braking hard after a turn can call for all three aids, switching them off leaves the lamps dark', () => {
  for (const on of [true, false]) {
    const v = fixture().vehicle('vesper'), g = v.gauges!;
    v.setAids(on ? LEVELS.strong : LEVELS.off);
    let abs = false, tc = false, stability = false;
    for (let i = 0; i < 330; i++) {
      v.step(dt, i < 240 ? gas(1, i > 170 ? .8 : 0) : gas(0, 0, 1), []);
      abs ||= g.abs; tc ||= g.tc; stability ||= g.stability;
    }
    expect({ abs, tc, stability }).toEqual({ abs: on, tc: on, stability: on });
    v.place(0);
    expect([g.abs, g.tc, g.stability]).toEqual([false, false, false]);
  }
});
