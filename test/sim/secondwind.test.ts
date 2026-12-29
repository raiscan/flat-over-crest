import { expect, test } from 'bun:test';
import { Surface, type SimEvent } from '../../src/contracts';
import { LEVELS } from '../../src/shared/help';
import { createBot } from '../../src/sim';
import { dt, fixture, gas, run, winding } from './fixture';

const left = gas(0, 0, 1), right = gas(), horn = { ...gas(0), aero: true };
function ride(pace: number, force = 1, help = LEVELS.off) {
  const v = fixture(Surface.Tarmac).vehicle('secondwind');
  v.setAids(help);
  for (let i = 0; i < 330; i++) {
    const press = i % pace < Math.ceil(.6 * pace) ? force : 0;
    v.step(dt, !pace ? right : i % (2 * pace) < pace ? gas(0, 0, press) : gas(press), []);
  }
  return v;
}

test('a calm squeeze every six tenths beats ten a second, even spending all the wind', () => {
  const calm = ride(36), rush = ride(6), soft = ride(36, .5), easy = ride(0, 1, LEVELS.full);
  expect(calm.state.speed * 3.6).toBeWithin(46, 53);
  expect(calm.state.shed![0]).toBeWithin(.95, 1);
  expect(soft.state.shed![0]).toBeCloseTo(calm.state.shed![0] / 2, 5);
  expect(soft.state.s).toBeLessThan(calm.state.s);
  expect(easy.state.s).toBeWithin(24, calm.state.s * .88);
  expect(rush.state.s).toBeLessThan(calm.state.s * .5);
  let top = 0, light = 0;
  for (let i = 0; i < 180; i++) {
    calm.step(dt, horn, []); rush.step(dt, horn, []);
    if (!calm.state.wheels[0].contact) light++;
    top = Math.max(top, calm.state.speed);
  }
  expect(top * 3.6).toBeWithin(110, 140); expect(light).toBeGreaterThan(5);
  expect(rush.state.s).toBeLessThan(calm.state.s * .5);
});

test('a foot has to come up again, and neither brake can ask for reverse', () => {
  const v = ride(0), e: SimEvent[] = [];
  expect(v.state.shed![2]).toBe(0); expect(v.state.speed).toBeCloseTo(0);
  run(v, 10, gas(0)); run(v, 120, right, e);
  expect(e.map(x => x.type === 'trick' && x.what)).toContain('creak');
  run(v, 180, left); expect(v.state.shed![2]).toBe(1);
  for (const stop of [gas(1, 0, 1), gas(0, 0, 0, 1)]) {
    v.setAutoGears(false); v.place(0, 0, true, 10);
    run(v, 240, { ...stop, shiftDown: true });
    expect(v.state.speed).toBeCloseTo(0, 1); expect(v.state.gear).toBe(1); expect(v.state.shed![0]).toBe(0);
  }
});

test('the valve shuts straight away and too many strokes let it all out without asking', () => {
  const v = ride(36), e: SimEvent[] = [];
  run(v, 24, horn, e); const kept = v.state.shed![0];
  expect(kept).toBeWithin(.75, .9); run(v, 90, gas(0), e); expect(v.state.shed![0]).toBe(kept);
  run(v, 36, left, e); run(v, 36, right, e); run(v, 240, gas(0), e);
  expect(e.filter(x => x.type === 'trick' && x.what === 'parp').length).toBe(2);
  expect(v.state.shed![0]).toBeCloseTo(0); expect(Math.abs(v.state.d)).toBeGreaterThan(.1);
});

test('the rider waits for the start and the computer changes feet all the way to the finish', () => {
  const f = fixture(Surface.Gravel, undefined, winding, 620), v = f.vehicle('secondwind'), bot = createBot(f.stage, .9, 'secondwind'), e: SimEvent[] = [];
  v.setHeld(true); run(v, 90, left); run(v, 90, right); expect(v.state.shed).toEqual([0, 0, 0, 0]);
  v.setHeld(false);
  for (let i = 0; i < 3600 && v.state.s < 615; i++) v.step(dt, bot.control(v.state, dt), e);
  expect(v.state.s).toBeGreaterThanOrEqual(615);
  expect(e.some(x => x.type === 'trick' && x.what === 'parp')).toBe(true);
  expect(v.state.shed![1]).toBe(0);
});
