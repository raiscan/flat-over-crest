import { expect, test } from 'bun:test';
import { CAR_SPEC } from '../../src/contracts.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { CarModel } from '../../src/gfx/carmodel.ts';
import { Device } from '../../src/gfx/gl.ts';
import { act } from '../../src/gfx/shed/fishtank.ts';
import { plugIn, unplug } from './fakecard.ts';

test('all three shapes fit on the card, with a belt on either side and the commander on top', async () => {
  const g = new Device(plugIn());
  try {
    const model = await CarModel.load(g, 'fishtank');
    await model.firstCoat({ ...CAR_SPEC.fishtank.works, number: 45, wrap: 'stripes' }, 0);
    await model.whole;
    expect(model.names.length).toBeLessThanOrEqual(40); expect(model.parts.length).toBeLessThanOrEqual(57);
    for (const name of ['barrel', 'admiral', 'water', 'soleL', 'soleR']) expect(model.index.has(name)).toBe(true);
    for (const lod of model.lods) { expect(lod.solid.count).toBeGreaterThan(1000); expect(lod.glass.count).toBeGreaterThan(10); }
    model.dispose();
  } finally { unplug(); }
});

test('the belt travels with the ground run, the return run goes the other way and the middle roller shares the bump', () => {
  const car = vehicleState(), a = act(), pose = (name: string) => a.pose(name, [0, 0, 0, 1], [0, 0, 0])!;
  const m = { car, events: [], time: 1, dt: 0, push: [0, 0, 0], parked: false, inside: false };
  car.shed = [1, 0, 0, 1]; a.update(m); const level = pose('rollerL3').at[1], bowl = pose('admiral').at[0];
  for (const w of car.wheels) w.spin = .1;
  a.update(m); expect(pose('soleL').at[2]).toBeCloseTo(.03); expect(pose('returnL').at[2]).toBeCloseTo(-.03);
  car.wheels[0].travel = .11; car.wheels[2].travel = -.05; car.shed[1] = Math.PI; a.update(m);
  expect(pose('rollerL3').at[1] - level).toBeCloseTo(.03); expect(pose('rollerR3').at[1]).toBeCloseTo(level);
  expect(pose('admiral').at[0]).toBeCloseTo(-bowl);
  m.parked = true; a.update(m); expect(pose('crew_track')).toBeNull(); expect(pose('admiral').at[0]).toBeCloseTo(bowl);
});
