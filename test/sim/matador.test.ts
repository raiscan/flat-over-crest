import { expect, test } from 'bun:test';
import { CAR_SPEC, Surface, type SimEvent } from '../../src/contracts.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { dt, fixture, gas } from './fixture.ts';

test('the Matador stands in the tracks of the old truck. Lifting a foot cannot light its jet', () => {
  expect(CAR_SPEC.moonster).toMatchObject({ wheelbase: 3, track: 2.28, size: [2.89, 2.57, 4.57], radius: .725, tyre: .3, limit: 6000 });
  for (const ground of [Surface.Gravel, Surface.Snow, Surface.Tarmac]) for (const aids of [LEVELS.off, LEVELS.full]) {
    const v = fixture(ground).vehicle('moonster'), events: SimEvent[] = [];
    v.setAids(aids); v.place(5, 0, true, 16);
    for (let i = 0; i < 300; i++) v.step(dt, gas(i < 170 ? .84 : 0, i < 40 ? .21 : 0, i >= 170 ? .62 : 0), events);
    expect(events.some(e => e.type === 'trick')).toBeFalse();
    expect(v.state.shed).toBeUndefined(); expect(v.state.wheels[2].steer).toBe(0);
  }
});

test('a shove at a tap, then one charge spent however long the switch is held', () => {
  const f = fixture(Surface.Tarmac), jet = f.vehicle('moonster'), twin = f.vehicle('moonster'), events: SimEvent[] = [];
  for (const v of [jet, twin]) { v.setAids(LEVELS.off); v.place(3, 0, true, 12); }
  let spent = 0, first = 0, next = 0;
  for (let i = 0; i < 1800; i++) {
    const before = jet.state.speed;
    jet.step(dt, { ...gas(0), aero: i === 0 || i >= 4 }, events);
    if (i < 15) twin.step(dt, gas(0), []);
    if (i === 0) first = (jet.state.speed - before) / dt;
    if (i === 14) next = jet.state.speed - twin.state.speed;
    if (jet.state.shed?.[2]) spent++;
  }
  expect(first).toBeGreaterThan(6); expect(next).toBeGreaterThan(1);
  expect(spent).toBeGreaterThan(15); expect(spent).toBeLessThan(120);
  expect(events.filter(e => e.type === 'trick')).toHaveLength(1);
  expect(jet.state.shed?.[3]).toBe(0);
  jet.step(dt, gas(0), events); jet.step(dt, { ...gas(0), aero: true }, events);
  expect(events.filter(e => e.type === 'trick')).toHaveLength(2);
  jet.place(5, 0, true, 0); expect(jet.state.shed).toBeUndefined();
});

test('the Matador jet stops pushing at 42 m/s along a one-in-four climb', () => {
  const hill = fixture(Surface.Tarmac, s => s / 4), jet = hill.vehicle('moonster'), twin = hill.vehicle('moonster');
  for (const v of [jet, twin]) { v.setAids(LEVELS.off); v.place(5, 0, true, 42.8); }
  expect(jet.state.speed).toBeGreaterThan(42);
  expect(-jet.state.vel[2]).toBeLessThan(42);
  jet.step(dt, { ...gas(0), aero: true }, []); twin.step(dt, gas(0), []);
  expect(jet.state.shed?.[2]).toBe(1);
  expect(jet.state.vel).toEqual(twin.state.vel);
});
