import { expect, test } from 'bun:test';
import { BIKES, type SimEvent } from '../../src/contracts.ts';
import { HILLS } from '../../src/shared/climb.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { HillBike } from '../../src/sim/climb.ts';
import { createGround, generateStage, EVERY } from '../../src/stage/index.ts';
import { gas } from './fixture.ts';

const hill = HILLS[0], stage = await generateStage(hill), ground = createGround(stage);
const tick = 1 / 120, full = gas();

test('the hill is separate, flat for thirty metres, with a real face and a level summit', () => {
  expect(EVERY.some(s => s.id === hill.id)).toBe(false);
  expect(ground.height(0, -30)).toBe(0);
  expect(ground.height(0, -hill.length)).toBeCloseTo(hill.rise);
  expect(ground.height(0, -96) - ground.height(0, -86)).toBeGreaterThan(10);
});

test('pick a line in your own time, climb, fall once, then ride again from rest', () => {
  const v = new HillBike(stage, ground, 'conker'), events: SimEvent[] = [];
  v.setAids(LEVELS.off);
  for (let i = 0; i < 60; i++) v.step(tick, gas(0, .4), events);
  expect(v.time).toBe(0); expect(v.state.s).toBeCloseTo(0);
  for (let i = 0; i < 340; i++) v.step(tick, full, events);
  expect(v.state.d).toBeGreaterThan(1);
  v.place(0);
  for (let i = 0; i < 3600 && !v.end; i++) v.step(tick, full, events);
  expect(v.end).toBe('back'); expect(v.height).toBeGreaterThan(8);
  const highest = v.height;
  for (let i = 0; i < 480; i++) v.step(tick, full, events);
  expect(events.filter(e => e.type === 'trick' && e.what === 'fall')).toHaveLength(1);
  expect(v.state.pos[1]).toBeLessThan(highest); expect(v.height).toBe(highest);
  v.place(0);
  expect(v.end).toBeNull(); expect(v.time).toBe(0); expect(v.height).toBe(0);
  expect(v.state).toEqual(new HillBike(stage, ground, 'conker').state);
});

test('the same inputs give the same ride at 30, 60 and 120 pictures a second', () => {
  for (const id of BIKES) {
    const bike = new HillBike(stage, ground, id);
    bike.setAids(LEVELS.full);
    const trial = (hz: number) => {
      const events: SimEvent[] = []; bike.place(0);
      for (let i = 0; i < hz * 8; i++) bike.step(1 / hz, full, events);
      expect(bike.height).toBeGreaterThan(5);
      return structuredClone({ state: bike.state, events, height: bike.height });
    };
    const reference = trial(120);
    expect(trial(30)).toEqual(reference); expect(trial(60)).toEqual(reference);
  }
});

test('shutting the throttle costs height and full help catches the front', () => {
  const v = new HillBike(stage, ground, 'conker'), events: SimEvent[] = [], shut = gas(0);
  v.setAids(LEVELS.full);
  for (let i = 0; i < 3600 && !v.end; i++) v.step(tick, v.state.s > 43 ? shut : full, events);
  expect(v.end).toBe('stuck');
  const height = v.height; v.place(0);
  for (let i = 0; i < 3600 && !v.end; i++) v.step(tick, full, events);
  expect(v.height).toBeGreaterThan(height + 15); expect(v.end).not.toBe('back');
});

test('a drive can start on either trigger, with no engine or gears', () => {
  const bike = new HillBike(stage, ground, 'conker', undefined, {
    automatic: false, brake: 0,
    reset(c) { c.rpm = c.gear = 0; }, starts: k => k.throttle + k.brake > .1,
    pull: (_, k) => (k.throttle + k.brake) * 6, release() {},
  });
  const left = gas(0, 0, 1);
  for (let i = 0; i < 160; i++) bike.step(tick, left, []);
  expect(bike.state.s).toBeGreaterThan(3); expect(bike.time).toBeGreaterThan(1);
  expect(bike.state.rpm).toBe(0); expect(bike.state.gear).toBe(0);
});
