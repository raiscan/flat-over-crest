import { expect, test } from 'bun:test';
import { Surface } from '../../src/contracts.ts';
import { fixture, gas, run } from '../sim/fixture.ts';
import { readMotor } from '../../src/game/privateer.ts';
import { offered } from '../../src/shared/privateer/specials.ts';
import { FULL } from '../../src/shared/privateer/parts.ts';
import { bench, tuned } from '../../src/sim/workshop.ts';

test('the little three pulls early and keeps its five gears and rear axle as it gets quicker', () => {
  const road = readMotor({ id: 'knucklebone' })!, works = { ...road, parts: FULL };
  for (const car of [road, works]) {
    const { chassis, drive } = tuned(car);
    expect(drive.speeds).toHaveLength(6);
    expect(drive.rearShare).toBe(1);
    expect(drive.boostFull).toBeLessThan(drive.limit / 2);
    expect(chassis.cg).toBeLessThan(.42);
    expect(chassis.mass).toBeLessThan(640);
  }
  expect(offered('knucklebone', 'seam')).toBe(false);
  expect(Math.max(...tuned(road).drive.torque)).toBeWithin(115, 117);
  expect(bench(works).sprint).toBeLessThan(.8 * bench(road).sprint);
});

test('the little four has to carry speed through a bend even after the works have shortened the gears', () => {
  const road = readMotor({ id: 'brolly' })!, works = { ...road, parts: FULL };
  for (const car of [road, works]) {
    const { chassis, drive } = tuned(car);
    expect(drive.speeds).toHaveLength(5);
    expect(drive.rearShare).toBe(0);
    expect(drive.turboShare).toBe(0);
    expect(chassis.front).toBeGreaterThan(.58);
    expect(chassis.droop).toBeLessThan(.15);
  }
  const d = tuned(road).drive, e = tuned(works).drive;
  expect(Math.max(...d.torque)).toBeWithin(67, 69);
  expect(e.limit / e.speeds[4]!).toBeGreaterThan(d.limit / d.speeds[4]!);
  expect(bench(road).sprint).toBeGreaterThan(bench(works).sprint * 1.35);
});

test('behind two seats the big four puts its weight on the driven axle and still has room to travel', () => {
  const car = readMotor({ id: 'hedgefund' })!, low = readMotor({ id: 'knucklebone' })!;
  for (const parts of [{}, FULL]) {
    const { chassis, drive } = tuned({ ...car, parts });
    expect(chassis.front).toBeLessThan(.43);
    expect(chassis.bump + chassis.droop).toBeGreaterThan(1.65 * (tuned({ ...low, parts }).chassis.bump + tuned({ ...low, parts }).chassis.droop));
    expect(drive.rearShare).toBe(1);
    expect(drive.turboShare).toBe(0);
    expect(drive.speeds).toHaveLength(7);
  }
  expect(Math.max(...tuned(car).drive.torque)).toBeWithin(298, 302);
  expect(offered('hedgefund', 'seam')).toBe(false);
  expect(bench(car).sprint).toBeLessThan(bench(low).sprint * .8);
});

test('a tandem single reduction pulls away, holds at eighty, then returns power on the overrun', () => {
  const road = readMotor({ id: 'halfstep' })!, t = tuned(road);
  expect(t.drive.rearShare).toBe(1);
  expect(t.drive.torque[0]).toBeWithin(56, 58);
  const works = { ...road, parts: FULL };
  const short = tuned({ ...works, fit: { ...road.fit, gears: -1 } });
  expect(short.drive.speeds[6]).toBeLessThan(tuned(works).drive.speeds[6]!);
  const v = fixture(Surface.Tarmac).vehicle(road.id, t);
  v.place(0);
  run(v, 240, gas());
  expect(v.state.speed * 3.6).toBeWithin(31, 57);
  run(v, 1980, gas());
  expect(v.state.speed * 3.6).toBeWithin(78, 80.1);
  expect(v.state.gear).toBe(1);
  const fast = v.state.speed;
  run(v, 90, gas(0));
  expect(v.state.power).toBeLessThan(0);
  expect(v.state.speed).toBeLessThan(fast - .55);
});
