import { expect, test } from 'bun:test';
import { Surface, type SimEvent } from '../../src/contracts.ts';
import { stickCurve } from '../../src/game/input.ts';
import { steering } from '../../src/sim/tuning.ts';
import { fixture, gas, run } from '../sim/fixture.ts';

function attempt({ practice = true, kmh = 50, away = 12, across = 0, pedal = 0, hand = 12, hold = 60, stick = 1, sign = 1 } = {}) {
  const road = fixture(Surface.Snow);
  if (practice) road.stage.spec.practice = true;
  const v = road.vehicle(), events: SimEvent[] = [];
  v.place(100, 0, true, kmh / 3.6);
  run(v, 10, gas(0), events); run(v, away, gas(0, stick * sign), events); run(v, across, gas(0), events);
  for (let i = 0; i < 120; i++) v.step(1 / 60, gas(pedal, i < 67 ? -stick * sign : 0, 0, i >= hand && i < hand + hold ? 1 : 0), events);
  return { v, events, meter: v.gauges!.flick };
}

test('the instructor sees the same swing the examiner counted and the car drives the same', () => {
  for (const sign of [-1, 1]) for (const hand of [0, 12]) {
    const plain = attempt({ sign, hand, practice: false }), trial = attempt({ sign, hand });
    expect(plain.meter).toBeUndefined();
    expect(trial.events).toEqual(plain.events);
    expect(trial.v.state).toEqual(plain.v.state);
    expect(trial.events.some(e => e.type === 'flick')).toBe(hand === 12);
    expect(trial.meter?.reason).toBe(hand === 12 ? 'count' : 'early');
  }
});

test('the instructor can say which part went wrong, even on a partial stick movement', () => {
  const slow = attempt({ kmh: 32 }).meter!;
  expect(slow.reason).toBe('slow'); expect(slow.speed).toBeLessThan(steering.flickSpeed);
  expect(attempt({ pedal: .35 }).meter!.reason).toBe('power');
  expect(attempt({ away: 58 }).meter!.reason).toBe('long');
  expect(attempt({ across: 30 }).meter!.reason).toBe('gap');
  expect(attempt({ stick: stickCurve(.65) }).meter!.reason).toBe('weak');
  expect(attempt({ stick: stickCurve(.66) }).meter!.reason).not.toBe('weak');
  expect(attempt({ hold: 20 }).meter!.reason).toBe('short');
  const tail = attempt({ hold: 0 }).meter!;
  expect(tail.reason).toBe('angle'); expect(tail.angle).toBeGreaterThan(.1); expect(tail.angle).toBeLessThan(steering.flickAngle);
  const { v, meter } = attempt(); v.place(0); expect(meter!.reason).toBeNull();
});

test('the bend before does not count towards the swing once the stick has been let go', () => {
  for (const sign of [-1, 1]) for (const bend of [-1, 0, 1]) for (const pause of [30, 180]) {
    const v = fixture(Surface.Snow).vehicle(), events: SimEvent[] = [];
    v.place(100, 0, true, 60 / 3.6);
    run(v, 72, gas(.5, .8 * bend), events); run(v, pause, gas(.5), events); expect(events.some(e => e.type === 'flick')).toBe(false);
    run(v, 12, gas(0, sign), events);
    for (let i = 0; i < 120; i++) v.step(1 / 60, gas(0, i < 67 ? -sign : 0, 0, i >= 12 && i < 72 ? 1 : 0), events);
    expect(events.filter(e => e.type === 'flick').length, `${bend} ${sign} ${pause}`).toBe(1);
  }
});

test('the change of lock must be on the ground', () => {
  const f = fixture(Surface.Snow, s => s < 105 ? 0 : -5);
  f.stage.spec.practice = true;
  const car = f.vehicle(); car.place(100, 0, true, 17);
  run(car, 28, gas(0, 1)); expect(car.state.airTime).toBeGreaterThan(0);
  run(car, 1, gas(0, -1)); expect(car.gauges!.flick!.reason).toBe('air');
});
