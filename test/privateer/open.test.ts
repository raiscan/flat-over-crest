import { expect, test } from 'bun:test';
import { Surface } from '../../src/contracts.ts';
import { fixture, gas, run } from '../sim/fixture.ts';
import { readMotor } from '../../src/game/privateer.ts';
import { offered } from '../../src/shared/privateer/specials.ts';
import { FULL } from '../../src/shared/privateer/parts.ts';
import { gears } from '../../src/sim/instruments.ts';
import { Motors } from '../../src/sim/motors.ts';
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

// Hold the axles at road speed so that a dip in torque can be distinguished from wheelspin.
function rollers(car: NonNullable<ReturnType<typeof readMotor>>) {
  const t = tuned(car), motor = new Motors(t, t.electric!), c = fixture(Surface.Tarmac).vehicle(car.id, t).state;
  c.gear = 1;
  c.handbrake = 0;
  function spin(speed: number, seconds = 1 / t.chassis.hz, gas = 1) {
    c.speed = speed;
    for (const w of c.wheels) w.spinRate = speed / t.chassis.radius;
    for (let i = Math.round(seconds * t.chassis.hz); i > 0; i--) motor.update(c, false, gas, 0, 0, 0, []);
    return motor.torque(0, 0) + motor.torque(2, 0);
  }
  return { t, c, motor, spin };
}

test('the eight steps are seven short cuts, with a choice of timing and one physical gear', () => {
  for (const steps of [-1, 0, 1] as const) {
    const { t, c, spin } = rollers(readMotor({ id: 'dressrehearsal', knobs: { steps } })!);
    let shifts = 0, first = 0, previous = 0, biggestDip = 1;
    for (let tick = 1; tick < 9 * t.chassis.hz; tick++) {
      const v = 8 * tick / t.chassis.hz, changing = c.shifting;
      const torque = spin(v);
      if (c.shifting && !changing) {
        shifts++;
        if (!first) first = v;
        previous = torque;
      }
      if (c.shifting) biggestDip = Math.min(biggestDip, torque / previous);
      expect(c.gear).toBe(1);
    }
    expect(shifts).toBe(steps ? 7 : 0);
    if (steps) {
      expect(biggestDip).toBeLessThan(.48);
      expect(first).toBeCloseTo(steps < 0 ? 7 : 8.5, 0);
    }
  }
});

test('the motor map and axle split survive reloading, and the short extra push runs out', () => {
  for (const split of [-1, 0, 1] as const) {
    const m = readMotor({ id: 'dressrehearsal', knobs: { split, steps: -1 } })!;
    const t = tuned(readMotor(JSON.parse(JSON.stringify(m)))!);
    expect(t.electric?.steps).toBe(-1);
    expect(t.drive.rearShare).toBe([.32, .615, .83][split + 1]!);
  }
  const other = tuned(readMotor({ id: 'twostep', knobs: { steps: 1, split: -1 } })!);
  expect(other.electric?.steps).toBeUndefined();
  expect(other.drive.rearShare).toBe(tuned(readMotor({ id: 'twostep' })!).drive.rearShare);
  const { spin } = rollers(readMotor({ id: 'dressrehearsal' })!);
  const peak = spin(10, .5);
  expect(spin(10, 9)).toBeCloseTo(peak, 2);
  expect(spin(10, 1) / peak).toBeCloseTo(740 / 770, 3);
  spin(10, 4, 0);
  expect(spin(10, .5)).toBeCloseTo(peak, 2);
});

test('changing the split turns the car more sharply under power in the same gravel bend', () => {
  const road = fixture(Surface.Gravel);
  const turn = (split: -1 | 0 | 1) => {
    const m = readMotor({ id: 'dressrehearsal', knobs: { split } })!;
    const v = road.vehicle(m.id, tuned(m));
    v.place(0, 0, true, 15);
    run(v, 12, gas(.075));
    run(v, 27, gas(.66, .52));
    return Math.abs(v.state.angVel[1]);
  };
  const normal = turn(0);
  expect(turn(-1)).toBeLessThan(.9 * normal);
  expect(turn(1)).toBeGreaterThan(1.1 * normal);
});

test('only the rear ratio changes, with drive still reaching the front tyres', () => {
  const car = readMotor({ id: 'quickmarch' })!;
  for (const parts of [{}, FULL]) {
    const { t, spin, motor, c } = rollers({ ...car, parts });
    const points = gears(t);
    expect(points).toHaveLength(4);
    const up = points[1]![0]! / 3.6;
    spin(up - .15, .4);
    const rpm = c.rpm, front = motor.torque(0, 0), rear = motor.torque(2, 0);
    expect(c.gear).toBe(1);
    spin(up + .04, .049);
    expect(c.shifting).toBe(true);
    expect(c.gear).toBe(2);
    expect(c.rpm).toBeLessThan(.56 * rpm);
    expect(c.rpm).toBeCloseTo(points[2]![1]! * (up + .04) / up, 1);
    expect(motor.torque(0, 0) / front).toBeWithin(.97, 1.03);
    expect(motor.torque(2, 0)).toBeLessThan(rear / 4);
    spin(up * .92, .4);
    expect(c.gear).toBe(2);
    expect(motor.torque(2, 0)).toBeGreaterThan(rear / 2);
    spin(up * .67, .4);
    expect(c.gear).toBe(1);
  }
});

test('a standing start borrows extra current briefly, a rolling start cannot', () => {
  const car = readMotor({ id: 'quickmarch' })!;
  const { spin } = rollers(car), normal = rollers(car).spin(8, .5);
  spin(0, .2);
  const launch = spin(8, .5);
  expect(launch).toBeGreaterThan(1.17 * normal);
  expect(spin(8, 1.5)).toBeCloseTo(launch, 2);
  expect(spin(8, .8)).toBeCloseTo(normal, 2);
});
