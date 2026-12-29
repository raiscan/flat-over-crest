import { expect, test } from 'bun:test';
import { RunTape, vehicleState } from '../../src/game/pose.ts';
import { assemble } from '../../src/gfx/monsters/coach.ts';
import fullfat from '../../src/gfx/monsters/bodies/fullfat.ts';
import { springs } from '../../src/gfx/monsters/springs.ts';
import type { Moment } from '../../src/gfx/shed/index.ts';

test('a film of Full Fat puts the bottles back at the last reset, even after winding both ways', () => {
  const rig = springs(assemble('stilts', 1, fullfat).hinges, 'stilts');
  const reel = Object.assign(new RunTape(), { time: 0 }), car = vehicleState();
  const m: Moment = { car, reel, dt: 0, time: 0, events: [], parked: false, inside: false, push: [0, 0, 0] };
  const bottle = (time: number) => { reel.time = time; rig.update(m); return rig.pose('spring_pint4'); };
  reel.push(car, 0);
  for (const time of [1, 11]) {
    reel.events.push({ time, event: { type: 'impact', speed: 18, kind: -1, pos: car.pos, normal: car.vel } });
    reel.push(car, time); reel.push(car, time + 5, true);
  }
  reel.push(car, 20);
  expect(bottle(5.5)).toBeNull();
  expect(bottle(6)).toBeTruthy();
  expect(bottle(15.5)).toBeNull();
  expect(bottle(18)).toBeTruthy();
  expect(bottle(8)).toBeTruthy();
  expect(bottle(5.5)).toBeNull();
  reel.clear(); reel.push(car, 0); rig.reset();
  expect(bottle(8)).toBeTruthy();
});

test('a paused seek into the burn opens the nozzle and lifts the cape as in a running film', () => {
  const rig = springs(assemble('moonster', 1).hinges, 'stilts'), car = vehicleState();
  const reel = { time: 0, duration: 3, sample() {}, events: [] };
  const m: Moment = { car, reel, dt: 1 / 60, time: 0, events: [], parked: false, inside: false, push: [0, 0, 0] };
  const pose = () => [rig.pose('spring_cape')!.q[0], rig.pose('spring_petal0')!.q[1]];
  rig.update(m);
  car.shed = [0, 0, 1, 1];
  for (let i = 1; i <= 52; i++) { reel.time = i / 60; rig.update(m); }
  const [cape, nozzle] = pose();
  expect(cape).toBeLessThan(-.65); expect(nozzle).toBeGreaterThan(.14);
  rig.reset(); m.dt = 0; rig.update(m);
  expect(pose()[0]).toBeCloseTo(cape, 2); expect(pose()[1]).toBeCloseTo(nozzle, 2);
  car.shed[2] = 0; reel.time = .1; rig.update(m);
  expect(pose().map(Math.abs)).toEqual([0, 0]);
});
