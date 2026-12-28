import { expect, test } from 'bun:test';
import { Hit, type SimEvent } from '../../src/contracts.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { Shed } from '../../src/game/shed.ts';
import { Verge } from '../../src/game/verge.ts';
import { fixture } from '../sim/fixture.ts';

test('every attempt has its own parking places, shared by both players and outside the clean line', () => {
  const { stage, ground } = fixture(), trials = new Set<string>(), car = vehicleState(), events: SimEvent[] = [];
  let prone = 0;
  for (let run = 0; run < 40; run++) {
    const a = new Verge(stage, ground, run), b = new Verge(stage, ground, run);
    expect(a.bays).toEqual(b.bays); trials.add(JSON.stringify(a.bays));
    expect([2, 3]).toContain(a.bays.length);
    for (const bay of a.bays) {
      expect(Math.abs(bay.d)).toBeGreaterThan(3.3);
      car.pos[2] = bay.z; car.pos[0] = Math.sign(bay.d) * 1.2;
      const van = a.show(car, 0)!;
      expect(van.id).toBe('royal');
      if (Math.abs(van.car.quat[2]) > .6) prone++;
      a.step(car, 1, events);
    }
    expect(events).toHaveLength(0);
  }
  expect(trials.size).toBe(40); expect(prone).toBeGreaterThan(0); expect(prone).toBeLessThan(10);
});

test('a light brush earns one key, gives the van pause and leaves the high wheel turning. Seeking the tape gives the same fall', () => {
  const { stage, ground } = fixture(), a = new Verge(stage, ground, 14), b = new Verge(stage, ground, 14);
  const car = vehicleState(), events: SimEvent[] = [], bay = a.bays[0], side = Math.sign(bay.d);
  const shed = new Shed(() => ({ getItem: () => null, setItem() {}, removeItem() {} }));
  const sample = (time: number) => a.show(car, time)!.car;
  car.pos[2] = bay.z; car.pos[0] = bay.x - side * 1.49;
  a.step(car, 9.9, events); expect(events).toHaveLength(0);
  car.pos[0] += side * .025; const before = structuredClone(car);
  a.step(car, 10, events); a.step(car, 10.01, events); expect(events).toHaveLength(1);
  expect(events[0]).toMatchObject({ type: 'trick', what: 'tipped' });
  expect(shed.event('runnerbean', events[0], 10)).toBe('royal'); expect(car).toEqual(before);
  expect(sample(10).quat[2]).toBeCloseTo(0);
  const pause = sample(10.15).quat[2]; expect(Math.abs(pause)).toBeGreaterThan(.1); expect(sample(10.21).quat[2]).toEqual(pause);
  const middle = structuredClone(sample(10.36));
  const v = sample(11), wheel = side > 0 ? 2 : 3, first = v.wheels[wheel].spin;
  expect(v.quat[2] * side).toBeCloseTo(-Math.SQRT1_2); expect(v.d * side).toBeGreaterThan(Math.abs(bay.d));
  expect(sample(12).wheels[wheel].spin).toBeGreaterThan(first);
  const stopped = sample(14).wheels[wheel].spin; expect(sample(20).wheels[wheel].spin).toBe(stopped);
  expect(sample(9).quat[2]).toBeCloseTo(0); expect(sample(10.36)).toEqual(middle);
  b.hear(events, 10); expect(b.show(car, 10.36)!.car).toEqual(middle);
  b.step(car, 11, events); expect(events).toHaveLength(1);
  car.pos[0] += 500; expect(a.show(car, 12)).toBeNull();
});

test('a barrier, tree or crowd sends the van elsewhere. A circuit uses only the first lap', () => {
  const { stage, ground } = fixture(), run = 54;
  stage.road.lap = 500;
  const bay = new Verge(stage, ground, run).bays[0];
  const { x, z } = bay;
  const look = () => {
    const { bays } = new Verge(stage, ground, run);
    expect(bays.length).toBe(2);
    expect(bays.every(v => v.s < 500 && (Math.abs(v.x - x) > 2 || Math.abs(v.z - z) > 2))).toBe(true);
  };
  stage.colliders.circles = new Float32Array([x, z, 1, 2, Hit.Tree]); look();
  stage.colliders.circles = new Float32Array(); stage.colliders.segments = new Float32Array([x, z - 8, x, z + 8, .25, 1, Hit.Wall]); look();
  stage.colliders.segments = new Float32Array();
  stage.props.push({ type: 'crowd', x, y: 0, z, s: bay.s, d: bay.d, yaw: 0 }); look();
});

test('if the approach is walled in, both vans wait on separate clear stretches beyond the walls', () => {
  const { stage, ground } = fixture();
  stage.road.lap = 500;
  stage.colliders.segments = new Float32Array([-4, 0, -4, -230, .25, 1, Hit.Wall, 4, 0, 4, -230, .25, 1, Hit.Wall]);
  for (let run = 1; run <= 24; run++) {
    const { bays } = new Verge(stage, ground, run);
    expect(bays).toHaveLength(2);
    expect(bays.every(v => v.s > 230 && v.s < 500 && Math.abs(v.d) > 3)).toBe(true);
    expect(Math.abs(bays[0].s - bays[1].s)).toBeGreaterThan(60);
  }
});
