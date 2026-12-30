import { expect, test } from 'bun:test';
import { TYRES } from '../../src/contracts.ts';
import { oneSet, suits } from '../../src/shared/fit.ts';
import { Powertrain } from '../../src/sim/powertrain.ts';
import { TEAM, tuningFor, tuningOf } from '../../src/sim/tuning.ts';
import { createVehicle } from '../../src/sim/index.ts';
import { stageById } from '../../src/stage/index.ts';
import { fixture, dt, gas } from './fixture.ts';

test('the team fits one set at the quay and leaves a choice alone', () => {
  const nose = stageById('nose-1')!;
  expect(oneSet(nose, TEAM)).toEqual({ ...TEAM, tyres: 'gravel' });
  for (const tyres of TYRES) {
    const fit = { ...TEAM, tyres };
    expect(oneSet(nose, fit)).toBe(fit); expect(tuningOf('vesper', fit, nose)).toEqual(tuningFor('vesper', fit));
  }
  expect(tuningOf('vesper', undefined, nose)).toEqual(tuningFor('vesper', { ...TEAM, tyres: suits(nose).tyres }));
  expect(oneSet(stageById('pass-1')!, TEAM)).toBe(TEAM);
});

test('at 600 metres above the lake there is six per cent less power, two with a turbo', () => {
  const car = fixture().vehicle().state;
  for (const id of ['dripper', 'vesper'] as const) {
    const tune = tuningFor(id, TEAM, true), d = tune.drive;
    const pull = (rise: number, lake?: number) => {
      const box = new Powertrain(tune, lake); box.automatic = false;
      car.pos[1] = 4 + rise; car.gear = 3; car.rpm = d.limit * .7; car.boost = 1;
      car.speed = d.speeds[3]! * .7 / 3.6;
      for (const w of car.wheels) w.spinRate = car.speed / tune.chassis.radius;
      box.update(car, false, 1, 0, 0, 0, []);
      return [0, 1, 2, 3].reduce((sum, i) => sum + box.torque(i, 0), 0);
    };
    expect(pull(600)).toBe(pull(0, 4));
    expect(pull(600, 4) / pull(0, 4)).toBeCloseTo(id === 'dripper' ? .94 : .98, 6);
  }
});

test('only a fuel engine on this road knows the height', () => {
  const run = (id: 'dripper' | 'secondwind' | 'midge', on: boolean, rise: number) => {
    const { stage, ground } = fixture(undefined, () => 600);
    if (on) stage.spec = stageById('nose-1')!;
    stage.road.y[-stage.road.s0] = 600 - rise;
    const v = createVehicle(stage, ground, id, tuningFor(id, TEAM, true));
    v.place(20); for (let i = 0; i < 720; i++) v.step(dt, gas(), []);
    return v.state.s;
  };
  for (const id of ['secondwind', 'midge', 'dripper'] as const) {
    const plain = run(id, false, 600);
    expect(run(id, false, 0)).toBe(plain);
    const here = run(id, true, 600);
    if (id === 'dripper') expect(here).toBeLessThan(plain - 2);
    else expect(here).toBe(plain);
  }
});
