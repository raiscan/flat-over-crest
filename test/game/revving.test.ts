import { expect, test } from 'bun:test';
import { CAR_SPEC, CARS, type CarId } from '../../src/contracts.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { Revving } from '../../src/game/revving.ts';
import { tuningFor } from '../../src/sim/tuning.ts';

/** somebody in front of the car: how far the pedal is down, for how long */
function stand(id: CarId = 'vesper') {
  const engine = new Revving(), car = vehicleState(), seen = { starts: 0, top: 0, cuts: 0 };
  engine.update(1 / 60, 0, id, car); // it is there before anybody touches it
  return { engine, car, seen, hold(foot: number, seconds: number, who: CarId | null = id, dt = 1 / 60) {
    for (let t = 0; t < seconds; t += dt) { const cut = car.limiter; if (engine.update(dt, foot, who, car)) seen.starts++; seen.top = Math.max(seen.top, car.rpm); if (car.limiter && !cut) seen.cuts++; if (!Number.isFinite(car.rpm + car.boost + engine.twist)) throw new Error('not a number'); }
    return car.rpm;
  } };
}

test('nothing is heard until somebody touches the pedal; then the starter turns, it catches and idles', () => {
  const { engine, car, hold, seen } = stand(); hold(0, 3); expect([engine.running, car.rpm, seen.starts]).toEqual([false, 0, 0]);
  hold(0.5, 0.2); expect(seen.starts).toBe(1); expect(engine.loud).toBe(0); hold(0, 2); expect(engine.loud).toBe(1); expect(Math.abs(car.rpm - tuningFor('vesper').drive.idle)).toBeLessThan(80); expect(seen.starts).toBe(1);
});

test('every engine: a little pedal gives a little, all of it reaches the limit and bangs against it, and it comes down again', () => {
  for (const id of CARS) if (!CAR_SPEC[id].electric) {
    const { drive } = tuningFor(id), { car, hold, seen } = stand(id); hold(1, 0.1); hold(0, 1.6);
    const little = hold(0.25, 1.5), half = hold(0.5, 1.5); expect(little).toBeGreaterThan(drive.idle + 400); expect(half).toBeGreaterThan(little + 700); expect(seen.cuts).toBe(0); expect(half).toBeLessThan(drive.limit * 0.86);
    const started = seen.top; let up = 0; while (car.rpm < drive.limit * 0.97 && up < 3) { hold(1, 1 / 60); up += 1 / 60; } expect(up).toBeLessThan(1.4); expect(started).toBeLessThan(drive.limit);
    hold(1, 1); expect(seen.cuts).toBeGreaterThan(3); expect(seen.top).toBeLessThanOrEqual(drive.limit); hold(0, 1.6); expect(car.rpm).toBeLessThan(drive.idle + 600);
    if (drive.turboShare) { hold(1, 1); expect(car.boost).toBeGreaterThan(0.4); } else expect(car.boost).toBe(0);
  }
});

test('some seconds after the last touch it is switched off, and the next touch starts it again', () => {
  const { engine, car, hold, seen } = stand(); hold(1, 1.2); hold(0, 4); expect(engine.loud).toBe(1); hold(0, 1.5); expect([engine.running, engine.loud, car.rpm]).toEqual([false, 0, 0]);
  hold(1, 0.1); expect(seen.starts).toBe(2);
});

test('whoever leaves the garage or changes the car leaves silence behind, and a pedal still held down does not start the next one', () => {
  const { engine, car, hold, seen } = stand(); hold(1, 1.5); expect(engine.loud).toBe(1); hold(1, 0.01, null); expect([engine.running, engine.loud, car.rpm]).toEqual([false, 0, 0]);
  hold(1, 1); expect(engine.running).toBe(false); hold(0, 0.1); hold(1, 1.5); expect(engine.loud).toBe(1); hold(1, 1, 'dorata'); expect(engine.running).toBe(false); hold(0, 0.1, 'dorata'); hold(1, 1, 'dorata'); expect(engine.loud).toBe(1); expect(seen.starts).toBe(3);
});

test('few pictures a second change little', () => {
  const fine = stand(), rough = stand(); for (const s of [fine, rough]) { const dt = s === fine ? 1 / 144 : 1 / 15; s.hold(1, 0.4, 'vesper', dt); s.hold(0, 2, 'vesper', dt); s.hold(0.4, 2, 'vesper', dt); }
  expect(Math.abs(fine.car.rpm - rough.car.rpm)).toBeLessThan(250);
});

test('electric motors need no starter: they whirr up at once, stay at the top without banging, run down slowly and are switched off', () => {
  for (const id of CARS) if (CAR_SPEC[id].electric) {
    const { limit } = tuningFor(id).drive, { engine, car, hold, seen } = stand(id); hold(0, 1); expect([engine.running, car.rpm]).toEqual([false, 0]);
    hold(1, 0.1); expect(engine.loud).toBe(1); expect(car.rpm).toBeGreaterThan(300); hold(1, 1); expect(car.rpm).toBeCloseTo(limit); expect(seen.cuts).toBe(0); const pushing = car.throttle; expect(pushing).toBeWithin(0.1, 0.5); expect(car.power).toBe(pushing);
    hold(0, 0.5); expect(car.rpm).toBeGreaterThan(limit * 0.4); expect(car.power).toBeLessThan(0); hold(0, 3.4); expect(car.rpm).toBe(0); expect(engine.loud).toBe(1); hold(0, 1.6); expect([engine.running, engine.loud, car.power]).toEqual([false, 0, 0]);
    hold(0.4, 2); expect(car.rpm).toBeCloseTo(limit * 0.4); expect(seen.starts).toBe(0);
    engine.update(1 / 60, 0, 'vesper', car); expect(car.power).toBeUndefined(); // the next car on the same spot burns petrol
  }
});

test('revving the Plinth works up from a walk to a wheel of feet with the rollers still', () => {
  const { car, engine, hold, seen } = stand('soletrader');
  hold(1, .2);
  expect(car.shed![3]).toBeWithin(.2, .5);
  hold(1, .6);
  expect([seen.starts, car.rpm, car.speed]).toEqual([0, 0, 0]);
  expect(car.shed![3]).toBe(1); expect(car.shed![1]).toBeGreaterThan(5);
  hold(0, .7); expect(engine.running).toBe(false); expect(car.shed![3]).toBe(0);
  hold(0, .1, 'vesper'); expect(car.shed).toBeUndefined();
});

test('on the limiter the throttle is shut exactly as long as the spark is cut, or the foot would seem to have come off', () => {
  const { car, hold } = stand('peregrine'); hold(1, 1.5); let cut = 0;
  for (let n = 0; n < 240; n++) { hold(1, 1 / 144, 'peregrine', 1 / 144); expect(car.throttle).toBe(car.limiter ? 0 : 1); if (car.limiter) cut++; }
  expect(cut).toBeWithin(20, 220);
});
