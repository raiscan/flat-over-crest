import { expect, test } from 'bun:test';
import { CAR_SPEC } from '../../src/contracts.ts';
import { newCamera } from '../../src/game/camera.ts';
import { RunTape, vehicleState } from '../../src/game/pose.ts';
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
    for (const name of ['barrel', 'admiral', 'cap', 'water', 'soleL', 'soleR', 'load_fish', 'needle_rpm', 'needle_speed', 'haddockC']) expect(model.index.has(name)).toBe(true);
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
  expect(pose('load_fish')).toBeNull();
  m.inside = true; car.shed[0] = .04; a.update(m);
  const short = pose('load_fish').q[2]; expect(pose('cap').at[1]).toBeGreaterThan(pose('admiral').at[1] + .08);
  car.shed[0] = .6; a.update(m); expect(pose('load_fish').q[2]).toBeLessThan(short - .5);
  m.inside = false; m.parked = true; a.update(m); expect(pose('crew_track')).toBeNull(); expect(pose('admiral').at[0]).toBeCloseTo(bowl);
});

test('one haddock hits the chase lens, slides off, and stays where it landed while the tank turns', () => {
  const car = vehicleState(), a = act(), pose = () => a.pose('haddockA', [0, 0, 0, 1], [0, 0, 0]);
  const camera = newCamera(), m = { car, camera, events: [], time: 1, dt: 0, push: [0, 0, 0], parked: false, inside: false };
  camera.pos = [0, 3.5, 7]; car.shed = [0, Math.PI, 3, 6]; a.update(m);
  expect(pose()!.at[2]).toBeCloseTo(3.26);
  car.shed[3] = 6.22; a.update(m); expect(pose()!.at[2]).toBeWithin(5.8, 6.1); expect(pose()!.at[1]).toBeGreaterThan(3.4);
  camera.mode = 'cockpit'; a.update(m); expect(pose()!.at[1]).toBeLessThan(2.5);
  camera.mode = 'chase'; car.shed[3] = 6.7; a.update(m); expect(pose()!.at[1]).toBeLessThan(3);
  car.shed[3] = 12; a.update(m); const [x, y, z] = pose()!.at;
  expect(y).toBeWithin(.05, .15); expect(z).toBeGreaterThan(15);
  car.quat = [0, 1, 0, 0]; car.pos[2] = -10; a.update(m);
  expect(pose()!.at[0]).toBeCloseTo(-x); expect(pose()!.at[2]).toBeCloseTo(-10 - z);
  car.shed = [1, 0, 0, 0]; a.update(m); expect(pose()).toBeNull();
});

test('a seek through four shots leaves the right three on the ground, including one from the front', () => {
  const tape = new RunTape(), a = act(), car = vehicleState(), pose = (n: string) => a.pose('haddock' + n, [0, 0, 0, 1], [0, 0, 0]);
  for (let i = 0; i <= 16; i++) {
    const k = Math.min(4, Math.floor(i / 3));
    car.shed = [k === 0 ? 1 : Math.min(1, (i - k * 3) / 2.5), k === 2 ? 0 : Math.PI, k, i];
    tape.push(car, i);
  }
  const reel = { time: 16, duration: tape.duration, sample: tape.sample.bind(tape) };
  const m = { car, reel, events: [], time: 1, dt: 0, push: [0, 0, 0], parked: false, inside: false };
  a.update(m); expect(pose('A')!.at[2]).toBeGreaterThan(10); expect(pose('B')!.at[2]).toBeGreaterThan(10); expect(pose('C')!.at[2]).toBeLessThan(-10);
  tape.sample(reel.time = 5, car); a.update(m); expect(pose('A')).toBeNull(); expect(pose('C')).toBeNull(); expect(pose('B')!.at[2]).toBeGreaterThan(10);
  tape.sample(reel.time = 2.9, car); a.update(m); expect(pose('B')).toBeNull();
});
