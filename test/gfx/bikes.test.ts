import { expect, test } from 'bun:test';
import { CameraRig, newCamera } from '../../src/game/camera.ts';
import { fixture } from '../sim/fixture.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { CarModel } from '../../src/gfx/carmodel.ts';
import { paired } from '../../src/gfx/fx/tyres.ts';
import { Device } from '../../src/gfx/gl.ts';
import { add, rotate } from '../../src/gfx/mat.ts';
import { actOf, type Moment } from '../../src/gfx/shed/index.ts';
import { LID } from '../../src/shared/bikes.ts';
import { plugIn, unplug } from './fakecard.ts';

const picture = (): Moment => ({ car: vehicleState(), dt: 1 / 60, events: [], push: [0, 0, 0], time: 0, inside: false, parked: false });

test('the pizza flies from the rack and stays by the crowd as the rider goes on, even on the tape', () => {
  const act = actOf('margherita')!, m = picture(), { car } = m;
  const world = () => {
    act.update(m);
    const dish = act.pose('pizza0', [0, 0, 0, 1], [0, 0, 0]);
    return dish && add(car.pos, rotate(car.quat, dish.at));
  };
  car.shed = [1, 0, 0, 0]; expect(world()).toBeNull();
  car.shed = [0, 0, -5, -7]; m.events = [{ type: 'trick', what: 'pizza', size: 1, pos: [-5, 1.4, -7] }];
  expect(world()).toBeNull();
  car.shed[0] = .1 / LID; m.events = []; car.pos[2] = -2; car.vel[2] = -20;
  expect(world()![2]).toBeCloseTo(-.955, 1);
  car.shed[0] = .44 / LID; car.pos[2] = -9;
  const middle = world()!;
  expect(middle[1]).toBeGreaterThan(2.5); expect(middle[2]).toBeGreaterThan(-6);
  car.shed[0] = 1; car.pos[2] = -22; car.quat = [0, 1, 0, 0];
  expect(world()!).toEqual([-5, 1.365, -7]);
  m.reel = { time: 3.44, duration: 10, sample(t, out) { expect(t).toBeCloseTo(3.082); out.pos = [0, 0, -1.64]; out.quat = [0, 0, 0, 1]; } };
  car.shed[0] = .44 / LID;
  const again = world()!;
  expect(again[0]).toBeCloseTo(middle[0]); expect(again[2]).toBeCloseTo(middle[2]);
  m.parked = true; expect(world()).toBeNull();
});

for (const id of ['puddle', 'margherita'] as const) test(id + ' stands on its foot and rides on two wheels with working suspension', async () => {
  const g = new Device(plugIn());
  try {
    const model = await CarModel.load(g, id); await model.whole;
    expect(model.fine).toBe(true); expect(model.parts.length).toBeLessThanOrEqual(57); expect(model.names.length).toBeLessThanOrEqual(40);
    const act = actOf(id)!, m = picture(), part = (name: string) => {
      const p = model.parts[model.index.get(name)!];
      return act.pose(name, p.turn, p.at);
    };
    m.parked = true; act.update(m); expect(part('stand')!.q[2]).toBeGreaterThan(.05);
    expect(part('crew_rider_head')).toBeNull();
    m.parked = false; act.update(m); expect(part('stand')).toBeNull();
    expect(part('crew_rider_head')).toBeTruthy();
    const up = part('wheel_FL')!.at[1];
    m.inside = true; m.car.wheels[0].travel = .06; m.car.wheels[2].travel = .04; m.car.wheels[0].steer = .2;
    act.update(m); expect(part('crew_rider_head')).toBeNull(); expect(part('crew_rider_chest')).toBeNull();
    expect(part('crew_rider_sleeve_L')).toBeTruthy(); expect(act.headlamp!.turn).toBeGreaterThan(.15);
    expect(part('wheel_FL')!.at[1]).toBeCloseTo(up + .06); expect(part('wheel_FL')!.at).toEqual(part('wheel_FR')!.at);
    expect(part('slider')!.q).toEqual(part('bars')!.q); expect(part('swingarm')!.q[0]).toBeLessThan(0);
    m.inside = false; m.car.shed = [1, .27, 0, 0]; m.car.quat = [0, 0, Math.sin(.62), Math.cos(.62)];
    act.update(m);
    const off = rotate(m.car.quat, part('crew_rider_chest')!.at);
    expect(off[0]).toBeGreaterThan(1); expect(off[1]).toBeGreaterThan(1.6); expect(off[2]).toBeLessThan(-1);
    m.car.shed[1] = 1; m.car.quat = [0, 0, 0, 1]; act.update(m);
    expect(Math.abs(part('crew_rider_chest')!.at[0])).toBeLessThan(.1);
    model.dispose();
  } finally { unplug(); }
});

test('two contact patches on a single tyre make one track, a sidecar makes a third', () => {
  const { wheels } = vehicleState();
  for (const w of wheels) w.contact = true;
  const count = () => wheels.filter((w, i) => w.contact && (!(i & 1) || !paired(wheels, i))).length;
  expect(count()).toBe(2);
  wheels[2].px = -1.2; expect(count()).toBe(3);
  wheels[0].contact = false; expect(count()).toBe(3);
  wheels[0].contact = true; wheels[0].px = -1.2; expect(count()).toBe(4);
});

test('the rider keeps the horizon in sight in a bend, on one wheel and after falling off', () => {
  const { stage, ground } = fixture(), view = newCamera(), camera = new CameraRig(stage, ground, view), car = vehicleState();
  camera.setCar('puddle');
  car.quat = [0, 0, Math.sin(.43), Math.cos(.43)];
  camera.update(car, 'cockpit', false, 0, .02);
  expect(view.right[1]).toBeGreaterThan(.06); expect(view.right[1]).toBeLessThan(.14);
  car.quat = [Math.sin(.305), 0, 0, Math.cos(.305)]; car.shed = [1, 0, 1, 0];
  camera.cut(); camera.update(car, 'cockpit', false, 0, .02);
  expect(Math.abs(view.back[1])).toBeLessThan(.13);
  car.quat = [0, 0, Math.sin(.625), Math.cos(.625)]; car.shed = [1, .5, 0, 0];
  camera.update(car, 'cockpit', false, 0, .02);
  expect(view.mode).toBe('chase'); expect(view.up[1]).toBeGreaterThan(.95); expect(view.pos[2]).toBeGreaterThan(4);
});

test('winding the film back restores the right deliveries to a hillside and a flat stand', () => {
  const m = picture(), act = actOf('margherita')!;
  m.car.shed = [1, 0, 2, 3]; m.ground = fixture(undefined, s => s * .3).ground;
  m.reel = { time: 8, duration: 10, sample() {}, events: [
    { time: 1, event: { type: 'trick', what: 'pizza', pos: [-3, .945, -3], size: 1 } },
    { time: 5, event: { type: 'trick', what: 'pizza', pos: [2, 3.045, 3], size: 1 } },
  ] };
  const pie = (n: number) => act.pose('pizza' + n, [0, 0, 0, 1], [0, 0, 0]);
  act.update(m);
  expect(rotate(pie(0)!.q, [0, 1, 0])[2]).toBeGreaterThan(.24);
  expect(pie(1)!.at[1]).toBeCloseTo(3.01); expect(rotate(pie(1)!.q, [0, 1, 0])[2]).toBeCloseTo(0);
  m.reel.time = 3; act.update(m);
  expect(pie(0)!.at[0]).toBe(-3); expect(pie(1)).toBeNull();
  m.reel.time = .5; act.update(m); expect(pie(0)).toBeNull();
});
