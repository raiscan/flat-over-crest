import { expect, test } from 'bun:test';
import { CAR_SPEC, type SimEvent, type Vec3 } from '../../src/contracts.ts';
import { CameraRig, newCamera } from '../../src/game/camera.ts';
import { RunTape } from '../../src/game/pose.ts';
import { act, KNOT } from '../../src/gfx/shed/bikes.ts';
import { offset } from '../../src/gfx/shed/crew.ts';
import type { Moment } from '../../src/gfx/shed/index.ts';
import { LIP, spine } from '../../src/shared/ascent.ts';
import { FRAME } from '../../src/shared/bikes.ts';
import { HILLS } from '../../src/shared/climb.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { vehicleState } from '../../src/shared/pose.ts';
import { HillBike } from '../../src/sim/climb.ts';
import { createGround, generateStage } from '../../src/stage/index.ts';
import { gas } from '../sim/fixture.ts';

const dt = 1 / 120, hill = HILLS[0], stage = await generateStage(hill), ground = createGround(stage);

// Include the first turn in the air. When a biker meets a rock the bike can be several metres lower already.
function pictureHeight(camera: ReturnType<typeof newCamera>, p: Vec3) {
  const axis = (v: Vec3) => v.reduce((a, b, j) => a + (p[j] - camera.pos[j]) * b, 0);
  return axis(camera.up) / (-axis(camera.back) * Math.tan(camera.fov / 2));
}

function follow(bike: HillBike, bank = stage, floor = ground) {
  const who = act(bike.id);
  const m: Moment = { car: bike.state, ground: floor, hill: bank.spec.hill, dt, parked: false, inside: false, push: [0, 0, 0], events: [], time: 0 };
  const camera = newCamera(), rig = new CameraRig(bank, floor, camera);
  rig.setCar(bike.id);
  const update = (car = bike.state) => {
    m.car = car; m.time += dt; who.update(m);
    rig.update(car, 'chase', false, 0, dt);
  };
  const point = (part: string) => {
    const { car } = m, p = who.pose(part === 'wheel_FL' ? part : 'crew_rider_' + part, [0, 0, 0, 1], [0, 0, 0])!;
    const out: Vec3 = [0, 0, 0];
    offset(out, car.pos, car.quat, p.at[0], p.at[1], p.at[2]);
    expect(Math.hypot(...p.q)).toBeCloseTo(1, 4);
    return out;
  };
  return { point, update, camera };
}

test('the rider lands on the face and gets to their feet as the bike goes on down, even after winding the film back', () => {
  const bike = new HillBike(stage, ground, 'conker'), events: SimEvent[] = [], full = gas(), tape = new RunTape();
  const { point, update, camera } = follow(bike);
  bike.place(LIP - 4, spine(LIP), true, 9); bike.setAids(LEVELS.off);
  for (let i = 0; !bike.end && i < 4000; i++) bike.step(dt, full, events);
  expect(bike.end).toBe('back');
  const chest: Vec3[] = [];
  for (let i = 0; i <= 720; i++) {
    if (i) bike.step(dt, full, events);
    update();
    if (i % 2) continue;
    tape.push(bike.state, i * dt);
    if (i <= 126) {
      expect(Math.abs(pictureHeight(camera, bike.state.pos))).toBeLessThan(.91);
      const [x, y, z] = point('head'), tyre = point('wheel_FL');
      expect(Math.hypot(x - tyre[0], y - tyre[1], z - tyre[2])).toBeGreaterThan(CAR_SPEC.conker.radius);
    }
    const hip = point('chest'), [x, y, z] = hip;
    chest.push(hip);
    expect(y).toBeGreaterThan(ground.height(x, z) + .1);
    // The ends of the scarf go down with the rider, not with the bike.
    expect(Math.hypot(...point('scarf').map((n, j) => n - hip[j]))).toBeCloseTo(Math.hypot(...KNOT), 4);
    if (i > 155) {
      expect(Math.abs(pictureHeight(camera, hip))).toBeLessThan(.94);
    }
  }
  const [x, y, z] = chest[360], atRest = chest[158];
  atRest.forEach((n, j) => expect(n).toBeCloseTo(chest[360][j], 6));
  expect(y - ground.height(x, z)).toBeCloseTo(.87);
  expect(y - chest[90][1]).toBeGreaterThan(.5);
  expect(y - bike.state.pos[1]).toBeGreaterThan(27);
  const frame = vehicleState();
  for (const i of [340, 93, 276, 54]) {
    tape.sample(i / 60, frame); update(frame);
    point('chest').forEach((n, j) => expect(n).toBeCloseTo(chest[i][j], 4));
  }
  bike.place(0); update();
  expect(point('chest')[1]).toBeLessThan(1.25);
});

test('a bike can land on a handlebar or the side of a tyre without burying either in the dune', () => {
  const bike = new HillBike(stage, ground, 'conker'), car = bike.state, events: SimEvent[] = [], full = gas();
  const [width, height, fore] = FRAME.conker.grip, half = bike.tuning.chassis.wheelbase / 2;
  const p: Vec3 = [0, 0, 0];
  const space = (x: number, y: number, z: number) => {
    offset(p, car.pos, car.quat, x, y, z);
    return p[1] - ground.height(p[0], p[2]);
  };
  bike.place(LIP - 4, spine(LIP), true, 9); bike.setAids(LEVELS.off);
  for (let i = 0; !bike.end && i < 4000; i++) bike.step(dt, full, events);
  expect(bike.end).toBe('back');
  let bars = Infinity, tyres = Infinity;
  for (let i = 0; i < 216; i++) {
    bike.step(dt, full, events);
    for (const side of [-1, 1]) {
      bars = Math.min(bars, space(width * side, height, fore));
      const radius = side < 0 ? CAR_SPEC.conker.radius : CAR_SPEC.conker.rear?.[0] ?? CAR_SPEC.conker.radius;
      tyres = Math.min(tyres, space(0, radius, (half + radius) * side));
    }
  }
  expect(bars).toBeWithin(-.01, .03);
  expect(tyres).toBeWithin(-.08, .1);
});

test('the rider throws both hands up on top and has the bars back at the start', () => {
  const bike = new HillBike(stage, ground, 'conker'), full = gas(), events: SimEvent[] = [];
  const { update, point } = follow(bike);
  bike.place(103, spine(103), true, 9); bike.setAids(LEVELS.full);
  for (let i = 0; i < 360; i++) bike.step(dt, full, events);
  expect(bike.end).toBe('top'); update();
  const head = point('head');
  for (const side of ['L', 'R']) expect(point('sleeve_' + side)[1]).toBeGreaterThan(head[1] - .13);
  bike.place(0); update();
  for (const side of ['L', 'R']) expect(point('sleeve_' + side)[1]).toBeLessThan(point('head')[1] - .18);
});

test('the bike can step over the edge without pulling the rider over with it', async () => {
  const bank = await generateStage(HILLS[2]), floor = createGround(bank);
  const bike = new HillBike(bank, floor, 'organetto'), events: SimEvent[] = [];
  const { point, update } = follow(bike, bank, floor);
  bike.setAids(LEVELS.off);
  const full = gas(), aim = { ...full, steer: .14, throttle: 0 };
  for (let i = 0; i < 60; i++) bike.step(1 / 60, aim, events);
  for (let i = 0; i < 1600 && !bike.end; i++) bike.step(1 / 60, full, events);
  expect(bike.end).toBe('out');
  for (let i = 0; i < 300; i++) {
    bike.step(1 / 60, full, events); update();
    if (i !== 2 && i % 11) continue;
    for (const part of ['chest', 'head', 'shin_L', 'shin_R']) {
      const [x, y, z] = point(part);
      expect(y).toBeGreaterThan(floor.height(x, z));
    }
  }
});

test('the camera looks over the boulders to see the rider get up', async () => {
  const bank = await generateStage(HILLS[1]), floor = createGround(bank), rocks = bank.colliders.circles;
  const bike = new HillBike(bank, floor, 'conker'), events: SimEvent[] = [];
  const { point, update, camera } = follow(bike, bank, floor);
  const full = gas(), aim = { ...full, steer: .405, throttle: 0 };
  bike.setAids(LEVELS.off);
  for (let i = 0; i < 120; i++) bike.step(dt, aim, events);
  for (let i = 0; i < 4000 && !bike.end; i++) { bike.step(dt, full, events); update(); }
  expect(bike.end).toBe('rock');
  expect(events.some(e => e.type === 'land')).toBe(true);
  for (let i = 1; i <= 620; i++) {
    bike.step(dt, full, events); update();
    if (i < 48 || i % 6) continue;
    const head = point('head'), p = camera.pos;
    expect(Math.abs(pictureHeight(camera, head))).toBeLessThan(.84);
    let hit = false;
    for (let j = 1; j < 12; j++) {
      const t = j / 12, x = p[0] + (head[0] - p[0]) * t, y = p[1] + (head[1] - p[1]) * t, z = p[2] + (head[2] - p[2]) * t;
      for (let k = 0; k < rocks.length; k += 5) if (Math.hypot(rocks[k] - x, rocks[k + 1] - z) < rocks[k + 2] - .17 && y < rocks[k + 3] - .17) hit = true;
    }
    expect(hit).toBe(false);
  }
});

test('the lunch on the back of the scooter comes out of the box and lands in the same place on film', () => {
  const bike = new HillBike(stage, ground, 'margherita'), who = act(bike.id), events: SimEvent[] = [];
  const m: Moment = { car: bike.state, ground, hill: hill.hill, dt, parked: false, inside: false, push: [0, 0, 0], events, time: 0 };
  const dish = () => {
    who.update(m);
    const pie = who.pose('pizza0', [0, 0, 0, 1], [0, 0, 0]);
    if (!pie) return null;
    const v: Vec3 = [0, 0, 0]; offset(v, m.car.pos, m.car.quat, pie.at[0], pie.at[1], pie.at[2]);
    return v;
  };
  bike.place(43, 0); const hands = gas(0);
  for (let i = 0; i < 120 && !bike.end; i++) bike.step(dt, hands, events);
  expect(bike.end).toBe('stuck'); expect(dish()).toBeNull();
  const flight = events.find(e => e.type === 'trick' && e.what === 'pizza')!;
  expect(flight).toBeDefined(); events.length = 0;
  for (let i = 0; i < 14; i++) bike.step(dt, hands, events);
  expect(dish()).not.toBeNull();
  for (let i = 0; i < 150; i++) bike.step(dt, hands, events);
  const down = dish()!;
  expect(down[1]).toBeCloseTo(ground.height(down[0], down[2]) + .01);
  expect(down[2]).toBeGreaterThan(m.car.shed![3] + 2);
  m.reel = { time: 3, duration: 6, events: [{ time: 1, event: flight }], sample() {} };
  expect(dish()).toEqual(down);
});
