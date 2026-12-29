import { expect, test } from 'bun:test';
import type { SimEvent } from '../../src/contracts.ts';
import { ArenaRun } from '../../src/game/arena.ts';
import { neutral } from '../../src/game/input.ts';
import { STEP } from '../../src/game/rules.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { wheelOn } from '../../src/game/survive.ts';
import { SURVIVE } from '../../src/shared/arena-set.ts';
import { START } from '../../src/shared/bullring.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { createVehicle } from '../../src/sim/vehicle.ts';
import { bullring } from '../../src/stage/bullring.ts';
import { createGround } from '../../src/stage/ground.ts';

const stage = bullring(SURVIVE), floor = createGround(stage);
function tryIt() {
  const car = createVehicle(stage, floor, 'fubuki'), run = new ArenaRun(floor, 'fubuki', car, stage);
  const game = run.survive!, { bull } = game, events: SimEvent[] = [];
  car.setAids(LEVELS.medium); car.setHeld(false);
  const hands = { ...neutral };
  const step = () => { events.length = 0; car.step(STEP, hands, events); run.step(STEP, hands, events); };
  return { player: car, car: car.state, bull, run, game, step, hands };
}

test('a wheel on the car counts, a nudge at the door or a jump clean over it does not', () => {
  const truck = vehicleState(), car = vehicleState();
  for (const w of truck.wheels) w.px = 1.4;
  const tyre = truck.wheels[0];
  expect(wheelOn(truck, car, 'fubuki')).toBeFalse();
  tyre.px = .8; tyre.py = 2.1;
  expect(wheelOn(truck, car, 'fubuki')).toBeFalse();
  tyre.py = .63;
  expect(wheelOn(truck, car, 'fubuki')).toBeTrue();
  tyre.px = 1.52;
  car.quat[1] = car.quat[3] = Math.SQRT1_2;
  expect(wheelOn(truck, car, 'fubuki')).toBeTrue();
});

test('two flashes and a rev, a run up, a hop, a flat car and a pop', () => {
  const { car, game, run, bull, step } = tryIt();
  expect(run.smash.drivers).toHaveLength(2);
  const initial = bull.truck.state.rpm;
  let lit = false, lamps = 0, paw = 0, sand = 0, revs = 0, dip = 0, runUp = 0, high = 0, popped = 0, flat = 0;
  for (let i = 0; i < 6 / STEP; i++) {
    step();
    if (bull.phase === 'paw') {
      const f = bull.show(1);
      if (f.lights.head && !lit) lamps++;
      lit = f.lights.head; revs = Math.max(revs, f.car.rpm);
      sand = Math.max(sand, f.car.wheels[2].slipLong);
      dip = Math.max(dip, f.car.wheels[0].travel - bull.truck.state.wheels[0].travel);
      paw += STEP;
    }
    if (!game.squashed && !flat && bull.phase === 'go') runUp += STEP;
    high = Math.max(high, bull.truck.state.wheels[0].py);
    if (game.flat === 1) {
      if (!flat) run.right();
      flat += STEP;
      expect(car.vel[1]).toBe(0);
    }
    if (flat) popped = Math.max(popped, car.pos[1]);
  }
  expect(paw).toBeCloseTo(1.25, 1); expect(lamps).toBe(2);
  expect(sand).toBeGreaterThan(4); expect(revs).toBeGreaterThan(initial * 2); expect(dip).toBeGreaterThan(.23);
  expect(runUp).toBeGreaterThan(.88); expect(high).toBeGreaterThan(.4);
  expect(flat).toBeGreaterThan(.85); expect(popped).toBeGreaterThan(.3);
  expect(game.squashed).toBeFalse(); expect(game.flat).toBe(0);
});

test('there is time to wait for the charge and then turn clear', () => {
  const { game, bull, step, hands } = tryIt();
  let charging = false, away = false;
  for (let i = 0; i < 15 / STEP; i++) {
    step();
    if (bull.phase === 'go' && bull.time >= 1 && !charging) {
      charging = true; hands.throttle = 1; hands.steer = .65;
    }
    if (i * STEP > 3.08) hands.steer = 0;
    if (i * STEP > 4.33) hands.throttle = 0;
    if (charging && bull.phase === 'turn') away = true;
    if (away && bull.phase === 'paw') break;
    expect(game.squashed).toBeFalse();
  }
  expect(charging && away).toBeTrue();
  expect(bull.phase).toBe('paw');
  expect(bull.truck.state.upsideDown).toBeFalse();
  expect(bull.truck.state.pos[1]).toBeLessThan(.4);
});

test('running alongside the truck brushes the car away even during a charge', () => {
  const { car, game, bull, player, step } = tryIt();
  for (let i = 0; i < 274; i++) step();
  expect(bull.phase).toBe('go');
  const { pos, quat: q } = bull.truck.state;
  const a = Math.atan2(2 * (q[0] * q[2] + q[1] * q[3]), 1 - 2 * (q[0] * q[0] + q[1] * q[1]));
  const x = pos[0] + Math.cos(a) * 2.25, z = pos[2] - Math.sin(a) * 2.25;
  player.place(START + x, z, false, 0, a); car.vel[1] = 0;
  for (let i = 0; i < 30; i++) step();
  expect(game.squashed).toBeFalse();
  expect(Math.hypot(car.pos[0] - x, car.pos[2] - z)).toBeGreaterThan(.1);
});
