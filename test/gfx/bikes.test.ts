import { expect, spyOn, test } from 'bun:test';
import { ALL_CARS, CAR_SPEC, Surface, type Ground, type GroundHit, type SceneFrame, type SurfaceId } from '../../src/contracts.ts';
import { CameraRig, newCamera } from '../../src/game/camera.ts';
import { whole } from '../../src/game/showroom.ts';
import { fixture } from '../sim/fixture.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { CarModel } from '../../src/gfx/carmodel.ts';
import { FrameBlock } from '../../src/gfx/frame.ts';
import { createEffects } from '../../src/gfx/fx/index.ts';
import { Renderer } from '../../src/gfx/renderer.ts';
import { Device } from '../../src/gfx/gl.ts';
import { add, rotate } from '../../src/gfx/mat.ts';
import { actOf, type Moment } from '../../src/gfx/shed/index.ts';
import { LOWER } from '../../src/gfx/shed/crew.ts';
import { monster } from '../../src/shared/monsters.ts';
import { FRAME, LID, frameOf, type Bike } from '../../src/shared/bikes.ts';
import { special, stickers } from '../../src/shared/shed.ts';
import { QUADS, quad, type Quad } from '../../src/shared/quads.ts';
import { plugIn, unplug } from './fakecard.ts';

const picture = (): Moment => ({ car: vehicleState(), dt: 1 / 60, events: [], push: [0, 0, 0], time: 0, inside: false, parked: false });

test('one table knows the solo bikes, and whoever asks it gets the same answer', () => {
  for (const id of ALL_CARS) {
    const bike = id in FRAME;
    expect(frameOf(id), id).toBe(bike ? FRAME[id as Bike] : undefined);
    expect(stickers(id), id).toBe(!bike && !quad(id) && id !== 'piggyback' && id !== 'moonster' && !monster(id));
    if (bike || quad(id)) expect([whole(id).top, special(id)], id).toEqual([CAR_SPEC[id].size[1], true]); // the rider gets off in the garage
  }
});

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

for (const id of Object.keys(FRAME) as Bike[]) test(id + ' stands on its foot and rides on two wheels with working suspension', async () => {
  const g = new Device(plugIn());
  try {
    const model = await CarModel.load(g, id); await model.whole;
    expect(model.fine).toBe(true); expect(model.parts.length).toBeLessThanOrEqual(57); expect(model.names.length).toBeLessThanOrEqual(40);
    const act = actOf(id)!, m = picture(), part = (name: string) => {
      const p = model.parts[model.index.get(name)!];
      return act.pose(name, p.turn, p.at);
    };
    m.parked = true; act.update(m); expect(part('stand')!.q[2]).toBeGreaterThan(.05);
    if (id === 'teaspoon') expect(Math.abs(part('wheel_FL')!.q[1])).toBeLessThan(.08); // the parked wheel turns inside the nose
    expect(part('crew_rider_head')).toBeNull();
    m.parked = false; act.update(m); expect(part('stand')).toBeNull();
    expect(part('crew_rider_head')).toBeTruthy();
    const up = part('wheel_FL')!.at[1];
    m.inside = true; m.car.wheels[0].travel = .06; m.car.wheels[2].travel = .04; m.car.wheels[0].steer = .2;
    act.update(m); expect(part('crew_rider_head')).toBeNull(); expect(part('crew_rider_chest')).toBeNull();
    expect(part('crew_rider_sleeve_L')).toBeTruthy(); if (frameOf(id)?.still) expect(act.headlamp!.turn).toBe(0); else expect(act.headlamp!.turn).toBeGreaterThan(.19 * Math.cos(FRAME[id].rake) - .01);
    expect(part('wheel_FL')!.at[1]).toBeCloseTo(up + .06); expect(part('wheel_FL')!.at).toEqual(part('wheel_FR')!.at);
    expect(part('slider')!.q).toEqual(part('bars')!.q); if (id !== 'kettle') expect(part('swingarm')!.q[0]).toBeLessThan(0); // 1912: no such thing yet
    m.inside = false; m.car.shed = [1, .27, 0, 0]; m.car.quat = [0, 0, Math.sin(.62), Math.cos(.62)];
    act.update(m);
    const off = rotate(m.car.quat, part('crew_rider_chest')!.at);
    expect(off[0]).toBeGreaterThan(1); expect(off[1]).toBeGreaterThan(1.6); expect(off[2]).toBeLessThan(-.9);
    m.car.shed[1] = 1; m.car.quat = [0, 0, 0, 1]; act.update(m);
    expect(Math.abs(part('crew_rider_chest')!.at[0])).toBeLessThan(.1);
    model.dispose();
  } finally { unplug(); }
});

test('the cook can reach both handles at full bank and lock', () => {
  const act = actOf('margherita')!, m = picture(), { car } = m, { grip } = FRAME.margherita;
  car.speed = 4.5; car.shed = [1, 0, 0, 0];
  for (const sign of [-1, 1]) {
    car.quat = [0, 0, sign * Math.sin(.34), Math.cos(.34)];
    for (const steer of [-.501, .501]) {
      car.wheels[0].steer = steer; act.update(m);
      const bar = act.pose('bars', [0, 0, 0, 1], [0, 0, 0])!;
      for (const side of [-1, 1]) {
        const arm = act.pose(side < 0 ? 'crew_rider_sleeve_L' : 'crew_rider_sleeve_R', [0, 0, 0, 1], [0, 0, 0])!;
        const glove = add(arm.at, rotate(arm.q, [0, -LOWER, 0]));
        const target = add(bar.at, rotate(bar.q, [side * grip[0], grip[1] - bar.at[1], grip[2] - bar.at[2]]));
        expect(Math.hypot(glove[0] - target[0], glove[1] - target[1], glove[2] - target[2])).toBeLessThan(.001);
      }
    }
  }
});

test('from the seat there are gloves and sleeves and no shoulders. Everybody else sees the rider stand up over rough ground', () => {
  for (const bike of Object.keys(FRAME) as Bike[]) {
    const act = actOf(bike)!, m = picture(), { car } = m, eye = CAR_SPEC[bike].eye[1], part = (name: string) => act.pose('crew_rider_' + name, [0, 0, 0, 1], [0, 0, 0]);
    car.speed = 34; car.shed = [1, 0, 0, 0]; for (const w of car.wheels) w.travel = .12;
    for (const lean of [-.62, 0, .62]) {
      car.quat = [0, 0, Math.sin(lean / 2), Math.cos(lean / 2)];
      m.inside = true; act.update(m);
      for (const name of ['head', 'chest', 'arm_L', 'arm_R']) expect(part(name), `${bike} ${name} ${lean}`).toBeNull();
      for (const name of ['sleeve_L', 'sleeve_R']) expect(part(name), `${bike} ${name} ${lean}`).toBeTruthy();
      m.inside = false; act.update(m);
      if (bike === 'puddle') expect(Math.max(part('arm_L')!.at[1], part('arm_R')!.at[1])).toBeGreaterThan(eye - .05);
    }
  }
});

test('the rider of the Carousel puts the inside boot down in a bend: flat on the ground, never in it, and back on its peg on the way straight on', () => {
  const act = actOf('carousel')!, m = picture(), { car } = m, boot = (s: string) => act.pose('crew_rider_boot_' + s, [0, 0, 0, 1], [0, 0, 0])!; let slope = 0, now = 0; car.pos[1] = 3; car.speed = 18;
  const ground = { sample(x: number, _z: number, out: GroundHit) { const k = 1 / Math.hypot(1, slope); return Object.assign(out, { y: 3 + slope * x, nx: -slope * k, ny: k, nz: 0, surface }); } }; let surface: SurfaceId = Surface.Gravel; m.ground = ground as unknown as Ground;
  /** heights of the four corners of the iron above the ground, and how far the boot has moved in the frame of the bike, at most in one picture */
  const ride = (lean: number, pictures = 75) => { let step = 0; const was = { L: [...boot('L').at], R: [...boot('R').at] }; for (let i = 0; i < pictures; i++) { now += Math.max(-.035, Math.min(.035, lean - now)); /* two radians a second, quicker than it can */ car.quat = [0, 0, Math.sin(now / 2), Math.cos(now / 2)]; act.update(m); for (const s of ['L', 'R'] as const) { const at = boot(s).at; step = Math.max(step, Math.hypot(at[0] - was[s][0]!, at[1] - was[s][1]!, at[2] - was[s][2]!)); was[s] = [...at]; for (const h of corners(s)) expect(h, `${s} at ${lean}`).toBeGreaterThan(-.001); } } return step; };
  const corners = (s: string) => [-.055, .055].flatMap(x => [-.19, .075].map(z => { const { q, at } = boot(s), p = rotate(car.quat, add(at, rotate(q, [x, -.006, z]))); return p[1]! - slope * p[0]!; }));
  act.update(m); ride(0); const peg = { L: [...boot('L').at], R: [...boot('R').at] };
  for (const s of ['L', 'R'] as const) for (const across of [0, .08, -.08]) for (const lean of [.38, .6, .8]) {
    slope = across; ride(0); expect(boot(s).at).toEqual(peg[s] as [number, number, number]); const to = s === 'L' ? lean : -lean, other = s === 'L' ? 'R' : 'L';
    expect(ride(to)).toBeLessThan(.08); expect(Math.max(...corners(s))).toBeLessThan(.01); expect(Math.min(...corners(other))).toBeGreaterThan(.2); expect(boot(s).at[2]).toBeLessThan(peg[s][2]! - .1); expect(act.marks!.wheels.map(w => w.contact)).toEqual([s === 'L', s === 'R']);
    expect(ride(-to)).toBeLessThan(.08); expect(Math.max(...corners(other))).toBeLessThan(.01); // the legs swap without a jerk
  }
  const up = () => act.marks!.wheels.every(w => !w.contact) && Math.min(...corners('L')) > .1; slope = 0; ride(.6); expect(up()).toBe(false);
  car.airTime = .5; ride(.6); expect(up()).toBe(true); car.airTime = 0; car.speed = 2; ride(.6); expect(up()).toBe(true); car.speed = 18; surface = Surface.Tarmac; ride(.6); expect(up()).toBe(true); surface = Surface.Sand; ride(.6); expect(up()).toBe(false);
  for (const id of ['conker', 'tabby', 'puddle'] as const) { const other = actOf(id)!; m.pillion = true; other.update(m); expect(other.marks).toBeUndefined(); expect(other.pose('crew_rider_boot_L', [0, 0, 0, 1], [0, 0, 0])).toBeUndefined(); }
  act.update(m); for (const s of ['L', 'R']) expect(act.pose('crew_mate_shin_' + s, [0, 0, 0, 1], [0, 0, 0])!.at[1]).toBeGreaterThan(.6); // whoever sits behind keeps both feet up
});

test('only tyres touching the road make marks, a wheelie leaves just one', () => {
  const canvas = plugIn();
  try {
    const fx = createEffects(new Renderer(canvas)), mark = spyOn(fx.tracks, 'mark'), f = fixture();
    const scene: SceneFrame = { dt: 1 / 60, camera: newCamera(), car: null, ghost: null, lights: { head: false, brake: false, reverse: false },
      horn: false, events: [], lens: null, exposure: 0, filter: 'none', doors: false, tyres: 'gravel', ringed: false };
    for (const id of [...Object.keys(FRAME) as Bike[], 'sidekick', 'royal', 'vesper', 'piggyback'] as const) {
      fx.car = CAR_SPEC[id]; scene.car = f.vehicle(id).state;
      mark.mockClear(); fx.update(scene);
      const expected = id === 'piggyback' ? [0] : id === 'vesper' ? [0, 1, 2, 3] : id === 'sidekick' || id === 'royal' ? [0, 2, 3] : [0, 2];
      expect(mark.mock.calls.map(call => call[0]), id).toEqual(expected);
      if (id === 'piggyback') {
        expect(mark.mock.calls[0]![2]).toBeCloseTo(scene.car.pos[2]);
        for (const w of scene.car.wheels) w.contact = false;
        mark.mockClear(); fx.update(scene); expect(mark).not.toHaveBeenCalled();
      }
      if (id === 'puddle') {
        scene.car.wheels[0].contact = scene.car.wheels[1].contact = false;
        mark.mockClear(); fx.update(scene); expect(mark.mock.calls.map(call => call[0])).toEqual([2]);
      }
    }
    mark.mockRestore();
  } finally { unplug(); }
});

test('the beam and the eye that casts its shadow turn together about the steering head', () => {
  const canvas = plugIn();
  try {
    const r = new Renderer(canvas), frame = new FrameBlock(r.g), set = spyOn(frame, 'set4');
    const m = picture(), act = actOf('puddle')!, { pos, quat } = m.car;
    for (const steer of [-.4, .4]) {
      m.car.wheels[0].steer = steer; act.update(m); set.mockClear();
      r.lamps.update(frame, [0, 0, 0], { pos, quat, spec: CAR_SPEC.puddle, headlamp: act.headlamp }, [1, 1, 1], 1, 0, 0);
      const beam = set.mock.calls.find(call => call[0] === 'Lamp1')!;
      expect(beam[4]).toBeCloseTo(r.lamps.view.back[0]); expect(Math.sign(beam[4]!)).toBe(Math.sign(steer));
      expect(beam.slice(1, 4)).toEqual(r.lamps.view.pos);
    }
    set.mockRestore();
  } finally { unplug(); }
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
  const screen = add(car.pos, rotate(car.quat, [0, 1.454, -.555]));
  expect(view.pos[1] - view.back[1] * (view.pos[2] - screen[2]) / view.back[2]).toBeGreaterThan(screen[1] + .06);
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

test('from every quad saddle both gloves are on the grips and in the picture', () => {
  const { stage, ground } = fixture(), view = newCamera(), camera = new CameraRig(stage, ground, view);
  for (const id of Object.keys(QUADS) as Quad[]) {
    const m = picture(), { car } = m, act = actOf(id)!, { grip } = QUADS[id];
    m.inside = true; m.pillion = true; car.shed = [1, 0, 0, 0]; car.speed = 7;
    const pose = (n: string) => act.pose(n, [0, 0, 0, 1], [0, 0, 0]);
    camera.setCar(id); camera.update(car, 'cockpit', false, 0, .02); act.update(m);
    for (const name of ['crew_rider_head', 'crew_rider_chest', 'crew_mate_head', 'notes']) expect(pose(name), id).toBeNull();
    for (const side of [-1, 1]) {
      const arm = pose(side < 0 ? 'crew_rider_sleeve_L' : 'crew_rider_sleeve_R')!;
      const [x, y, z] = add(arm.at, rotate(arm.q, [0, -LOWER, 0]));
      expect(Math.hypot(x - side * grip[0], y - grip[1], z - grip[2]), id).toBeLessThan(.001);
      const angle = Math.atan2(view.pos[1] - y, view.pos[2] - z);
      expect(angle - Math.asin(view.back[1]), id).toBeLessThan(view.fov * .49);
    }
    m.inside = false; act.update(m); expect(pose('notes'), id).toBeTruthy();
    if (id === 'collie') expect(pose('lamb')).toBeTruthy();
    m.pillion = false; act.update(m); expect(pose('notes'), id).toBeNull();
    if (id === 'collie') expect(pose('lamb')).toBeNull();
  }
});
