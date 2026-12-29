import { expect, test } from 'bun:test';
import { type SimEvent } from '../../src/contracts.ts';
import { HILLS } from '../../src/shared/climb.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { CheeseRun } from '../../src/sim/cheese.ts';
import { HillBike } from '../../src/sim/climb.ts';
import { createGround, EVERY, generateStage } from '../../src/stage/index.ts';
import { gas } from './fixture.ts';

const hill = HILLS.find(h => h.hill === 'cheese')!, stage = await generateStage(hill), ground = createGround(stage);
const dt = 1 / 120, go = gas();

test('the flag waits for the rider, three rows come round in turn and the rack never grows', () => {
  expect(EVERY.some(h => h.id === hill.id)).toBe(false);
  const bike = new HillBike(stage, ground, 'conker'), ev: SimEvent[] = [], wait = gas(0);
  for (let i = 0; i < 480; i++) bike.step(dt, wait, ev);
  const race = bike.cheese!, live = race.live;
  expect(live.tick).toBe(0); expect(live.wheels[0].age).toBeLessThan(0);
  const rows = [];
  for (let row = 0; row < 4; row++) {
    race.reset(row); rows.push(live.wheels[0].x);
    for (let i = 0; i < 1200; i++) race.step(0, false);
  }
  expect(new Set(rows).size).toBe(3); expect(rows[0]).toBe(rows[3]); expect(live.wheels.length).toBeLessThanOrEqual(12);
});

test('gravity spins a wheel up, with narrower gaps between turns as it goes, until somebody catches it', () => {
  const race = new CheeseRun(hill, ground); race.reset(0);
  const wheel = race.live.wheels[0];
  let early = 0, late = 0;
  for (let i = 0; i < 1500 && wheel.caught < 0; i++) {
    const spin = wheel.spin; race.step(0, false);
    if (wheel.age === 60) early = (wheel.spin - spin) / dt;
    if (wheel.age > 120) late = Math.max(late, (wheel.spin - spin) / dt);
  }
  expect(early).toBeGreaterThan(4); expect(late).toBeGreaterThan(early * 2);
  expect(wheel.caught).toBe(0); expect(wheel.vz).toBe(0);
  for (let i = 0; i < 60; i++) race.step(0, false);
  expect(wheel.y).toBeGreaterThan(1.8);
});

test('a wheel takes you off once, freezes the mark and follows the same path on a rewind', () => {
  const ride = (hz: number) => {
    const bike = new HillBike(stage, ground, 'conker'), ev: SimEvent[] = [];
    bike.setAids(LEVELS.off);
    for (let i = 0; i < hz * 10; i++) bike.step(1 / hz, go, ev);
    expect(bike.end).toBe('cheese'); expect(bike.height).toBeGreaterThan(5);
    expect(ev.filter(e => e.type === 'trick' && e.what === 'fall')).toHaveLength(1);
    const race = bike.cheese!, live = race.show();
    const snapshot = (time?: number) => JSON.stringify(race.show(time).wheels);
    const then = snapshot(4), now = snapshot();
    expect(snapshot(10)).toEqual(now); expect(snapshot(4)).toEqual(then);
    expect(snapshot()).toEqual(now); expect(live.hit).toBeGreaterThanOrEqual(0);
    const height = bike.height;
    bike.step(.1, go, ev); expect(bike.height).toBe(height);
    bike.place(0); expect(live.tick).toBe(0); expect(live.hit).toBe(-1);
    return { height, now, then };
  };
  const ride120 = ride(120);
  expect(ride(30)).toEqual(ride120); expect(ride(60)).toEqual(ride120);
});
