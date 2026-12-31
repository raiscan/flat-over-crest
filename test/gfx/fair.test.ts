import { expect, test } from 'bun:test';
import { updateSpectator } from '../../src/gfx/props/crowd.ts';
import { direct } from '../../src/gfx/props/fair.ts';
import { Grip } from '../../src/gfx/props/grip.ts';
import { layOut } from '../../src/gfx/props/layout.ts';
import { inHand, POSE_STRIDE, writePose } from '../../src/gfx/props/pose.ts';
import { Jostle } from '../../src/gfx/props/room.ts';
import { HILLS } from '../../src/shared/climb.ts';
import { CameraRig, newCamera } from '../../src/game/camera.ts';
import { act, KNOT } from '../../src/gfx/shed/bikes.ts';
import type { Moment } from '../../src/gfx/shed/index.ts';
import { offset } from '../../src/gfx/shed/crew.ts';
import { FRAME } from '../../src/shared/bikes.ts';
import type { SimEvent, Vec3, VehicleState } from '../../src/contracts.ts';
import { CHEESES } from '../../src/shared/cheese.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { HillBike } from '../../src/sim/climb.ts';
import { gas } from '../sim/fixture.ts';
import { CheeseRun } from '../../src/sim/cheese.ts';
import { createGround, generateStage } from '../../src/stage/index.ts';

const hill = HILLS.find(h => h.hill === 'cheese')!, stage = await generateStage(hill), ground = createGround(stage);

test('a flag, four people for the giant and one pair for each ordinary cheese', () => {
  const { people } = layOut(stage, ground), race = new CheeseRun(hill, ground);
  const starter = people.find(p => p.duty?.role === 'starter' && !p.duty.station)!;
  const poses = new Float32Array(people.length * POSE_STRIDE);
  race.reset(2);
  const show = () => {
    for (let i = 0; i < people.length; i++) {
      const p = people[i];
      updateSpectator(p, ground, 1 / 60, null);
      direct(p, race.live, null, ground);
      writePose(poses, i, p, race.live.tick / 120, true);
    }
  };
  show();
  expect(poses.every(Number.isFinite)).toBeTrue();
  expect(inHand(starter)).toBe(2);
  expect(starter.duty!.signal).toBe(1);
  const wheel = race.live.wheels[2];
  expect(wheel.kind).toBe('giant');
  const team = people.filter(p => p.duty?.wheel === wheel);
  expect(team).toHaveLength(4);
  expect(people.filter(p => p.duty?.wheel === race.live.wheels[1])).toHaveLength(2);
  for (let i = 0; i < 360 && wheel.age < 0; i++) race.step(0, false);
  show();
  expect(starter.duty!.signal).toBe(0);
  expect(team.every(p => p.duty!.bend > .94)).toBeTrue();
  for (let i = 0; i < 500; i++) race.step(0, false);
  show();
  expect(Math.abs(starter.x)).toBeGreaterThan(hill.width);
  expect(team.every(p => p.duty!.wheel !== wheel)).toBeTrue();
  expect(poses.every(Number.isFinite)).toBeTrue();
});

test('a smelly cheese: noses are held with the hand that is free', () => {
  const { people } = layOut(stage, ground), race = new CheeseRun(hill, ground), a = new Float32Array(POSE_STRIDE), b = new Float32Array(POSE_STRIDE), seen = new Set<number>();
  race.reset(2);
  const grip = (d: Float32Array, side: number) => { const held = d[4 + (12 + side) * 8 + 7]; return held % 1 < .5 ? held >> 5 : held & 31; };
  for (const p of people) {
    if (p.duty || p.style > 15) continue;
    const has = inHand(p), car = { pos: [0, p.y, p.z], vel: [0, 0, 0] } as unknown as VehicleState; seen.add(has);
    writePose(a, 0, p, 30, true);
    direct(p, { ...race.live, wheels: [], tick: 300, smell: 100 } as unknown as typeof race.live, car, ground);
    expect(p.point).toBe(-1);
    writePose(b, 0, p, 30, true);
    const both = has === 3 || has === 5;
    expect(grip(b, 0) === Grip.Pinch).toBe(!!has && !both);
    expect(grip(b, 1) === Grip.Pinch).toBe(!has);
    if (has) expect(grip(b, 1)).toBe(grip(a, 1)); // what they hold stays in the other one
  }
  expect(seen.size).toBeGreaterThan(4);
});

test('a quick retry and a rewind put the pair who jumped clear back at their wheel', () => {
  const bike = new HillBike(stage, ground, 'conker'), race = new CheeseRun(hill, ground);
  const pair = layOut(stage, ground).people.filter(p => p.duty?.role === 'roller' && !p.duty.station);
  expect(pair).toHaveLength(2);
  for (const rewind of [false, true]) {
    bike.place(hill.length);
    for (let i = 0; i < 310; i++) race.step(hill.length, false);
    for (const p of pair) {
      updateSpectator(p, ground, 1 / 60, bike.state);
      direct(p, race.live, bike.state, ground);
      expect(p.escaping).toBeTrue();
    }
    bike.place(0);
    if (!rewind) { race.reset(1); race.step(0, false); }
    const start = rewind ? race.show(0) : race.live;
    for (const p of pair) {
      updateSpectator(p, ground, 0, bike.state);
      direct(p, start, bike.state, ground, 0);
      expect(p.duty!.wheel?.x).toBe(0);
      expect([p.x, p.z, p.yaw]).toEqual([p.homeX, p.homeZ, p.homeYaw]);
      expect(p.y).toBe(ground.height(p.x, p.z));
      expect([p.jump, p.hold, p.speed, p.stride]).toEqual([0, 0, 0, 0]);
    }
  }
});

test('one shirt comes to the bike and another brings the winner round beside the rider', () => {
  const { people } = layOut(stage, ground), bike = new HillBike(stage, ground, 'conker');
  bike.descend();
  const race = bike.cheese!.live, car = bike.state, hands = gas(), events: SimEvent[] = [];
  bike.setAids(LEVELS.full);
  const catchers = people.filter(p => p.duty?.role === 'catcher');
  const starter = people.find(p => p.duty?.role === 'starter' && p.duty.station === 1)!;
  direct(starter, race, car, ground);
  expect(starter.duty!.signal).toEqual(1);
  for (let i = 0; i < 1200; i++) bike.step(1 / 120, hands, events);
  expect(bike.end).toBe('home');
  expect(race.winner).toBeGreaterThanOrEqual(0);
  for (const p of catchers) direct(p, race, car, ground);
  const keeper = catchers.find(p => p.duty?.station === race.keeper)!;
  const winner = race.wheels[race.winner];
  const escort = catchers.find(p => p.duty?.wheel === winner)!;
  expect(keeper.duty!.wheel).toBeUndefined();
  expect(Math.abs(keeper.x - car.pos[0])).toBeCloseTo(1.32);
  expect(Math.abs(escort.x - winner.x)).toBeGreaterThan(1);
  expect(escort.yaw * race.side).toBeGreaterThan(.9);
  expect(Math.abs(winner.z - car.pos[2])).toBeLessThan(1);
});

test('a bike can finish on the bars without putting them through the hillside', () => {
  const bike = new HillBike(stage, ground, 'conker'), events: SimEvent[] = [];
  const { grip } = FRAME[bike.id], point: Vec3 = [0, 0, 0], car = bike.state;
  const left = gas(1, -1), go = gas();
  bike.setAids(LEVELS.full); bike.descend();
  let depth = 0;
  for (let i = 0; i < 1300 && !bike.end; i++) {
    bike.step(1 / 120, i < 365 ? left : go, events);
    if (bike.down!.fallen < .18) continue;
    for (const side of [-1, 1]) {
      offset(point, car.pos, car.quat, side * grip[0], grip[1], grip[2]);
      depth = Math.max(depth, ground.height(point[0], point[2]) - point[1]);
    }
  }
  expect(bike.end).toBe('home'); expect(bike.down!.fallen).toBeGreaterThan(1);
  expect(depth).toBeLessThan(.01);
});

test('after a slide the whole winning wheel fits beside the rider', () => {
  const bike = new HillBike(stage, ground, 'billycan'), events: SimEvent[] = [];
  const camera = newCamera(), rig = new CameraRig(stage, ground, camera), car = bike.state;
  bike.setAids(LEVELS.off); bike.descend();
  rig.setCar(bike.id); rig.downhill = bike.cheese!.live;
  const stop = gas(0, 0, 1), go = gas();
  let worst = 0, seen = 0;
  for (let i = 0; i < 1300 && bike.after < 5.8; i++) {
    bike.step(1 / 60, car.s < 77 && car.s > 44 ? stop : go, events);
    rig.update(car, 'far', false, 0, 1 / 60);
    if (bike.after < 2.52) continue;
    const w = rig.downhill.wheels[rig.downhill.winner], p = camera.pos;
    const dot = (a: Vec3) => (w.x - p[0]) * a[0] + (w.y - p[1]) * a[1] + (w.z - p[2]) * a[2];
    const y = -dot(camera.back) * Math.tan(camera.fov / 2);
    expect(y).toBeGreaterThan(0);
    const r = CHEESES[w.kind].radius;
    worst = Math.max(worst, (Math.abs(dot(camera.right)) + r) * 9 / (16 * y), (Math.abs(dot(camera.up)) + r) / y);
    seen++;
  }
  expect(seen).toBeGreaterThan(185);
  expect(worst).toBeLessThan(.87);
});

test('the pair holding the giant can stay by the gate and the helpers keep a slide clear of the bales', () => {
  const { people } = layOut(stage, ground), bike = new HillBike(stage, ground, 'margherita');
  bike.setAids(LEVELS.off); bike.descend();
  const race = bike.cheese!.live, car = bike.state, events: SimEvent[] = [], dt = 1 / 60;
  const helpers = people.filter(p => p.duty?.role === 'heaver');
  for (let i = 0; i < 20; i++) for (const p of helpers) {
    updateSpectator(p, ground, dt, car); direct(p, race, car, ground, dt);
    expect(Math.abs(p.x - 3)).toBeCloseTo(.48);
    expect(p.duty?.wheel?.kind).toBe('giant');
  }
  const go = gas(), right = gas(1, 1);
  for (let i = 0; i < 840; i++) bike.step(dt, car.s < 52 ? right : go, events);
  expect(bike.end).toBe('home'); expect(bike.down!.fallen).toBeGreaterThan(0);
  expect(car.pos[2]).toBeGreaterThan(7);
  expect(car.pos[2]).toBeLessThan(9);
});

test('the spare shirts step out of the picture after the giant tips a rider off', () => {
  const { people } = layOut(stage, ground), bike = new HillBike(stage, ground, 'conker');
  bike.setAids(LEVELS.full); bike.descend();
  const car = bike.state, race = bike.cheese!.live, events: SimEvent[] = [];
  const camera = newCamera(), rig = new CameraRig(stage, ground, camera);
  rig.setCar(bike.id); rig.downhill = race;
  const left = gas(1, -1), go = gas();
  for (let i = 0; i < 900 && bike.after < 3.5; i++) {
    bike.step(1 / 60, i < 184 ? left : go, events);
    rig.update(car, 'chase', false, 0, 1 / 60);
  }
  expect(bike.end).toBe('home'); expect(bike.down!.fallen).toBeGreaterThan(0);
  expect(race.wheels[race.winner].kind).toBe('round');
  let clear = Infinity;
  for (const p of people) {
    if (p.duty?.role !== 'catcher') continue;
    direct(p, race, car, ground);
    if (!p.duty.wheel && p.duty.station !== race.keeper) expect(p.z).toBeGreaterThan(15);
    clear = Math.min(clear, Math.hypot(p.x - camera.pos[0], p.z - camera.pos[2]));
  }
  expect(clear).toBeGreaterThan(1);
});

test('the tripods follow the rider down, from the near side of the flag to the green', () => {
  const bike = new HillBike(stage, ground, 'conker'), events: SimEvent[] = [];
  bike.setAids(LEVELS.full); bike.descend();
  const camera = newCamera(), rig = new CameraRig(stage, ground, camera);
  rig.setCar(bike.id); rig.downhill = bike.cheese!.live;
  const car = bike.state, go = gas();
  let furthest = 0, covered = 0;
  for (let i = 0; i < 800 && bike.after < 3; i++) {
    bike.step(1 / 60, go, events);
    rig.update(car, 'replay', false, 0, 1 / 60);
    if (i === 0) expect(camera.pos[2]).toBeGreaterThan(car.pos[2]);
    const [x, y, z] = camera.pos, dx = car.pos[0] - x, dy = car.pos[1] + 1.4 - y, dz = car.pos[2] - z;
    const d2 = dx * dx + dy * dy + dz * dz;
    furthest = Math.max(furthest, Math.sqrt(d2));
    if (car.s > 38 && car.s < 85) for (const w of rig.downhill.wheels) {
      if (w.number < 0) continue;
      const at = ((w.x - x) * dx + (w.y - y) * dy + (w.z - z) * dz) / d2;
      if (at > 0 && at < 1 && Math.hypot(x + at * dx - w.x, y + at * dy - w.y, z + at * dz - w.z) < CHEESES[w.kind].radius) covered++;
    }
  }
  expect(bike.end).toBe('home');
  expect(furthest).toBeLessThan(50);
  expect(covered).toBe(0);
  expect(Math.abs(camera.pos[2] - car.pos[2])).toBeLessThan(30);
});

test('the scarf stays on the rider when the push bike goes down on its side', () => {
  const bike = new HillBike(stage, ground, 'secondwind'), dt = 1 / 120, events: SimEvent[] = [];
  bike.setAids(LEVELS.off); bike.descend();
  const pose = act(bike.id)!, hands = gas(), knot: Vec3 = [0, 0, 0];
  const m: Moment = { car: bike.state, ground, hill: hill.hill, dt, parked: false, inside: false, push: [0, 0, 0], events, time: 0 };
  let loose = 0;
  for (let i = 0; i < 1200; i++) {
    hands.handbrake = Number(i >= 390 && i < 545);
    bike.step(dt, hands, events); m.time += dt; pose.update(m); events.length = 0;
    if (!bike.down!.fallen) continue;
    const coat = pose.pose('crew_rider_chest', [0, 0, 0, 1], [0, 0, 0])!;
    offset(knot, coat.at, coat.q, ...KNOT);
    const scarf = pose.pose('crew_rider_scarf', [0, 0, 0, 1], [0, 0, 0])!;
    loose = Math.max(loose, Math.hypot(knot[0] - scarf.at[0], knot[1] - scarf.at[1], knot[2] - scarf.at[2]));
  }
  expect(bike.down!.fallen).toBeGreaterThan(1);
  expect(loose).toBeLessThan(1e-6);
});

test('two helpers never stand in one place, whichever wheels they are after', () => {
  let least = 9, met = 0;
  for (const [row,down] of [[1,false],[0,true]] as const) {
    const { people } = layOut(stage, ground), race = new CheeseRun(hill, ground), jostle = new Jostle(people), team = people.filter(p => p.duty); race.reset(row, down);
    for (let frame = 0; frame < 1200; frame++) {
      race.step(0, false); race.step(0, false);
      for (const p of people) { updateSpectator(p, ground, 1 / 60, null); direct(p, race.live, null, ground); }
      jostle.step(ground);
      for (const [i, p] of team.entries()) for (const q of team.slice(i + 1)) { const d = Math.hypot(p.x - q.x, p.z - q.z) / (p.scale + q.scale); if (d < .5) met++; least = Math.min(least, d); }
    }
  }
  expect(met).toBeGreaterThan(100);
  expect(least).toBeGreaterThan(.22);
});
