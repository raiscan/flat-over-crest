import { expect, test } from 'bun:test';
import type { SimEvent } from '../../src/contracts.ts';
import { ArenaRun } from '../../src/game/arena.ts';
import { neutral } from '../../src/game/input.ts';
import { STEP } from '../../src/game/rules.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { BULLS, yaw } from '../../src/game/bull.ts';
import { newCamera } from '../../src/game/camera.ts';
import { DODGERS, SECONDS, wheelOn } from '../../src/game/survive.ts';
import { SURVIVE } from '../../src/shared/arena-set.ts';
import { START } from '../../src/shared/bullring.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { createVehicle } from '../../src/sim/vehicle.ts';
import { bullring } from '../../src/stage/bullring.ts';
import { createGround } from '../../src/stage/ground.ts';

const stage = bullring(SURVIVE), floor = createGround(stage);
function tryIt(n = 1, aids = LEVELS.medium) {
  const car = createVehicle(stage, floor, 'fubuki'), run = new ArenaRun(floor, 'fubuki', car, stage, n, aids);
  const game = run.survive!, bull = game.bulls[0], events: SimEvent[] = [];
  car.setAids(aids); car.setHeld(false);
  const hands = { ...neutral };
  const step = () => { events.length = 0; car.step(STEP, hands, events); run.step(STEP, hands, events); };
  return { player: car, car: car.state, bull, run, game, step, hands, events };
}

test('a rally car with a roof faces a different body in every colour', () => {
  expect(DODGERS).toContain('vesper');
  expect(DODGERS).not.toContain('potato');
  expect(new Set(BULLS.map(b => b.id)).size).toBe(3);
  expect(new Set(BULLS.map(b => b.livery.body)).size).toBe(BULLS.length);
  expect(new Set(BULLS.map(b => b.livery.primary)).size).toBe(BULLS.length);
});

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
  const { car, game, run, bull, step, events } = tryIt();
  const pops: boolean[] = [];
  expect(run.smash.drivers).toHaveLength(2);
  const initial = bull.truck.state.rpm;
  let lit = false, lamps = 0, paw = 0, sand = 0, revs = 0, dip = 0, runUp = 0, high = 0, popped = 0, flat = 0;
  for (let i = 0; i < 7 / STEP; i++) {
    step();
    for (const e of events) if (e.type === 'pancake') pops.push(e.pop);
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
  expect(pops).toEqual([false, true]);
  expect(game.again).toBe(1);
  expect(paw).toBeCloseTo(1.25, 1); expect(lamps).toBe(2);
  expect(sand).toBeGreaterThan(4); expect(revs).toBeGreaterThan(initial * 2); expect(dip).toBeGreaterThan(.23);
  expect(runUp).toBeGreaterThan(.88); expect(high).toBeGreaterThan(.4);
  expect(flat).toBeGreaterThan(.85); expect(popped).toBeGreaterThan(.3);
  expect(game.done).toBeTrue(); expect(game.won).toBeFalse(); expect(game.flat).toBe(0);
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

test('a whole 25 seconds adds one truck, up to the last one. A squash keeps the same round', () => {
  for (let n = 1; n <= BULLS.length; n++) {
    const { game } = tryIt(n);
    for (let i = 1; i < SECONDS / STEP; i++) game.step(STEP, []);
    expect(game.done).toBeFalse(); expect(game.seconds).toBe(STEP);
    game.step(STEP, []);
    expect(game.done).toBeTrue(); expect(game.seconds).toBe(0);
    expect(game.won).toBeTrue(); expect(game.again).toBe(Math.min(BULLS.length, n + 1));
  }
  const { game, step } = tryIt(3);
  for (let i = 0; i < 8 / STEP; i++) step();
  expect(game.won).toBeFalse(); expect(game.done).toBeTrue(); expect(game.again).toBe(3);
});

test('anything out of sight gets an arrow, even when looking back', () => {
  const { game, bull } = tryIt(), camera = newCamera(), arrow = game.arrows[0];
  const p = bull.frame.car.pos;
  for (let deg = -180; deg <= 180; deg++) {
    const a = deg * Math.PI / 180;
    p[0] = 38 * Math.sin(a); p[1] = -2; p[2] = -38 * Math.cos(a);
    game.point(camera, 16 / 9);
    if (Math.abs(deg) >= 49) {
      expect(arrow.show && arrow.edge).toBeTrue();
      expect(Math.max(Math.abs(arrow.x), Math.abs(arrow.y))).toBeCloseTo(1);
      if (Math.abs(deg) > 90) expect(arrow.y).toBeGreaterThan(0);
    }
  }
  camera.back[2] = -1; camera.right[0] = -1; game.point(camera, 16 / 9);
  expect(arrow.show).toBeFalse();
  bull.paw(2); game.point(camera, 16 / 9);
  expect(arrow.show).toBeTrue(); expect(arrow.edge).toBeFalse();
});

test('strong help warns longer and leaves only one set of wheels coming our way', () => {
  for (const help of [LEVELS.off, LEVELS.strong]) {
    const { game, step, hands, bull } = tryIt(4, help);
    let paw = 0, together = 0;
    hands.throttle = 1;
    for (let i = 0; i < SECONDS / STEP && !game.done; i++) {
      step(); if (!bull.launches) paw += STEP;
      together = Math.max(together, game.bulls.filter(b => b.busy).length);
    }
    expect(paw).toBeCloseTo(help.jumps ? 1.44 : .87, 1);
    expect(together).toBe(help.jumps ? 1 : 2);
  }
});

test('a truck leaves room for a run up when the car comes right under its nose', () => {
  const { player, step, game, bull } = tryIt();
  const p = bull.truck.state.pos;
  player.place(START + p[0], p[2] + 7);
  for (let i = 0; i < 1.3 / STEP; i++) step();
  expect(bull.launches).toBe(0); expect(bull.phase).toBe('turn');
  for (let i = 0; i < 10 / STEP && !game.squashed; i++) step();
  expect(bull.launches).toBe(1); expect(bull.time).toBeGreaterThanOrEqual(.88);
  expect(game.squashed).toBeTrue();
});

test('a row of loos takes the first charge only, even if two trucks reach it together', () => {
  const { game, run, events } = tryIt(2);
  const [a, b] = game.bulls;
  for (const truck of [a, b]) {
    truck.phase = 'go'; truck.truck.setHeld(false);
    truck.truck.place(START + 9, truck === a ? -17 : -13, false, 8);
  }
  run.smash.step(STEP, events); game.step(STEP, events);
  expect(a.phase).toBe('turn'); expect(b.phase).toBe('go');
  expect(game.contacts.map(c => c.covered)).toEqual([true, false]);
  for (let i = 0; i < 10 / STEP; i++) run.smash.step(STEP, events);
  b.truck.place(START + 9, -15, false, 8);
  run.smash.step(STEP, events); game.step(STEP, events);
  expect(game.contacts[1].covered).toBeFalse();
  expect(b.phase).toBe('go');
});

test('even a wheel already over the car cannot squash it inside the warning time', () => {
  const { game, bull, car, events } = tryIt(), tyre = bull.truck.state.wheels[0];
  tyre.px = car.pos[0]; tyre.pz = car.pos[2]; tyre.py = car.pos[1] + .5;
  bull.phase = 'go'; bull.time = .875;
  bull.truck.state.airTime = .2;
  game.step(STEP, events); expect(game.squashed).toBeFalse();
  bull.time += STEP; game.step(STEP, events);
  expect(game.squashed).toBeTrue();
});

test('one narrow escape earns one rose. Being pushed away by a truck earns none', () => {
  const go = tryIt();
  let cheers = 0;
  for (let i = 0; i < 5 / STEP; i++) {
    if (i * STEP > 2.1) go.hands.throttle = 1;
    go.step();
    if (go.game.shout) { cheers++; go.game.shout = ''; }
  }
  expect(go.game.squashed).toBeFalse(); expect(cheers).toBe(1); expect(go.game.roses).toBe(1);
  const idle = tryIt(2);
  idle.player.place(START - 17, 8);
  for (let i = 0; i < SECONDS / STEP && !idle.game.done; i++) idle.step();
  expect(idle.game.roses).toBe(0);
  expect(idle.game.won).toBeFalse();
});

test('a truck takes the ramp and comes back for the parked car behind it', () => {
  const { player, step, bull, game } = tryIt(1, LEVELS.off);
  player.place(START - 17, 8);
  let ramp = 0, air = 0;
  for (let i = 0; i < SECONDS / STEP && !game.squashed; i++) {
    step();
    const { pos, airTime } = bull.truck.state;
    if (bull.phase === 'go' && bull.launches === 1) {
      ramp = Math.max(ramp, floor.height(pos[0], pos[2]));
      air = Math.max(air, airTime);
    }
  }
  expect(ramp).toBeGreaterThan(3); expect(air).toBeGreaterThan(.4);
  expect(bull.launches).toBeGreaterThan(1);
  expect(game.squashed).toBeTrue(); expect(game.roses).toBe(0);
});

test('hitting another truck stops a charge', () => {
  const { step, bull, game } = tryIt(2);
  for (let i = 0; i < 2.5 / STEP; i++) step();
  const other = game.bulls[1].truck, p = bull.truck.state.pos, a = yaw(bull.truck.state);
  other.place(START + p[0] - Math.sin(a) * 7, p[2] - Math.cos(a) * 7, false, 0, a);
  other.state.vel.fill(0);
  expect(bull.phase).toBe('go');
  for (let i = 0; i < .2 / STEP && bull.busy; i++) step();
  expect(bull.phase).toBe('turn'); expect(game.squashed).toBeFalse();
  expect(Math.hypot(p[0] - other.state.pos[0], p[2] - other.state.pos[2])).toBeGreaterThan(5);
});

test('the fifth truck makes a third warning possible and strong help takes one away', () => {
  expect(BULLS).toHaveLength(5);
  for (const aids of [LEVELS.off, LEVELS.medium, LEVELS.strong, LEVELS.full]) {
    const { game, step } = tryIt(5, aids);
    expect(game.limit).toBe(aids.jumps >= 3 ? 2 : 3);
    const calls: number[] = [];
    for (let i = 0; i < 3 / STEP && !game.squashed; i++) {
      step();
      for (const b of game.bulls) if (b.phase === 'paw' && b.time === STEP) calls.push(i);
      expect(game.bulls.filter(b => b.busy).length).toBeLessThanOrEqual(game.limit);
    }
    expect(calls.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < calls.length; i++) expect((calls[i] - calls[i - 1]) * STEP).toBeGreaterThanOrEqual(1.37);
  }
});

test('the trucks take turns in the middle. At the boards the nearer one gets first go', () => {
  const start = tryIt(4);
  start.step();
  expect(start.game.bulls.map(b => b.phase)).toEqual(['paw', 'wait', 'wait', 'wait']);
  const bank = tryIt(4);
  bank.player.place(START, 46);
  bank.step();
  expect(bank.game.bulls.map(b => b.phase)).toEqual(['wait', 'wait', 'wait', 'paw']);
});
