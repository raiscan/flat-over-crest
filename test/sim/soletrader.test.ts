import { expect, test } from 'bun:test';
import { Surface, type SimEvent } from '../../src/contracts';
import { createBot } from '../../src/sim';
import { LEVELS } from '../../src/shared/help';
import { paceOf, sprinting } from '../../src/shared/soletrader';
import { dt, fixture, gas, run, winding } from './fixture';

const road = () => fixture(Surface.Tarmac).vehicle('soletrader');

test('two small steps, a blur on the spot, then away on four free rollers', () => {
  const v = road(), c = v.state, s = c.shed!, events: SimEvent[] = [];
  run(v, 120, gas(0)); expect(s).toEqual([1, 0, 1, 0]);
  run(v, 26, gas()); expect(Math.abs(c.speed)).toBeLessThan(.02); expect(s[3]).toBe(1); expect(s[1]).toBeGreaterThan(2);
  run(v, 34, gas(), events); expect(c.speed).toBeWithin(4, 5);
  run(v, 420, gas(), events); expect(c.speed * 3.6).toBeWithin(107, 113);
  expect(c.wheels.every(w => Math.abs(w.spinRate * .387 - c.speed) < .4)).toBe(true);
  expect([c.rpm, c.boost, c.gear, c.shifting, c.limiter]).toEqual([0, 0, 1, false, false]);
  expect(events.some(e => e.type === 'shift')).toBe(false);
  v.place(0); run(v, 18, gas(.19)); expect(c.speed).toBeWithin(.2, .7); expect(c.shed![3]).toBe(0);
});

test('the heels stop it, cool off and tiptoe backwards until the other pedal brings it round', () => {
  const v = road(), c = v.state;
  v.place(0, 0, true, 30); run(v, 162, gas(0, 0, 1));
  expect(c.s).toBeWithin(36, 42); expect(c.shed![3]).toBe(-1); expect(Math.abs(c.speed)).toBeLessThan(.05);
  run(v, 60, gas(0)); expect(c.gear).toBe(1); run(v, 180, gas(0, 0, 1));
  expect(c.gear).toBe(-1); expect(c.speed * 3.6).toBeWithin(-14, -11);
  run(v, 80, gas()); expect(c.speed).toBeGreaterThan(2); expect(c.gear).toBe(1);
});

test('a long pull leaves both runners out of puff, a lift gives it back and a hill can carry them away', () => {
  const v = road(), c = v.state; run(v, 1260, gas());
  expect(c.shed![2]).toBe(0); expect(c.speed * 3.6).toBeWithin(92, 99);
  run(v, 120, gas(0)); expect(c.shed![2]).toBe(1);
  run(v, 180, gas()); expect(c.speed * 3.6).toBeGreaterThan(107);
  const downhill = fixture(Surface.Tarmac, s => -.22 * s).vehicle('soletrader');
  run(downhill, 720, gas()); expect(downhill.state.speed * 3.6).toBeGreaterThan(115);
});

test('a tap on the horn is enough to go, and either brake takes back the pedals', () => {
  for (const stop of [gas(0, 0, 1), gas(0, 0, 0, 1)]) {
    const v = road(), c = v.state, tap = { ...gas(0), aero: true };
    run(v, 1, tap); run(v, 59, gas(0));
    expect(c.speed).toBeGreaterThan(10); expect(tap.throttle).toBe(0);
    run(v, 5, stop); const slow = c.speed;
    run(v, 40, gas(0)); expect(c.throttle).toBe(0); expect(c.speed).toBeLessThan(slow);
    expect(c.shed![0]).toBeLessThan(.2);
  }
});

test('no whirr or wheel of feet when the heels hold a dash on the spot', () => {
  for (const heels of [gas(1, 0, 1), gas(1, 0, 0, 1)]) {
    const v = road(), c = v.state;
    run(v, 1, { ...heels, aero: true }); run(v, 119, heels);
    expect(sprinting(c)).toBe(true); expect(c.shed![1]).toBe(0); expect(paceOf(c)).toBeLessThan(.1);
    run(v, 1, gas()); expect(c.shed![1]).toBeGreaterThan(0); expect(paceOf(c)).toBe(35);
  }
});

test('one three-second dash for a press. The sign fills even while they catch their breath', () => {
  const v = road(), c = v.state, events: SimEvent[] = [], down = { ...gas(), aero: true };
  v.place(0, 0, true, 26); run(v, 177, down, events);
  expect(sprinting(c)).toBe(true); expect(c.speed * 3.6).toBeGreaterThan(135);
  run(v, 5, down, events); expect(sprinting(c)).toBe(false); expect(c.shed![2]).toBeLessThan(.01);
  run(v, 60, gas()); run(v, 550, down, events); expect(c.shed![0]).toBe(1);
  expect(events.filter(e => e.type === 'trick' && e.what === 'dash')).toHaveLength(1);
  run(v, 2, gas()); run(v, 1, down, events); expect(sprinting(c)).toBe(true);
});

test('both the computer and a small child holding Go with full help get round the bends', () => {
  for (const full of [false, true]) {
    const { vehicle, stage } = fixture(Surface.Gravel, undefined, winding), v = vehicle('soletrader'), c = v.state;
    const bot = createBot(stage, .85, 'soletrader'), go = gas();
    if (full) v.setAids(LEVELS.full);
    let far = 0;
    for (let i = 0; i < 160 * 60 && c.s < 1100; i++) {
      v.step(dt, full ? go : bot.control(c, dt), []); far = Math.max(far, Math.abs(c.d));
    }
    expect(c.s).toBeGreaterThanOrEqual(1100); expect(far).toBeLessThan(3.4);
  }
});
