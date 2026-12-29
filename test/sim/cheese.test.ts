import { expect, test } from 'bun:test';
import { type SimEvent } from '../../src/contracts.ts';
import { HILLS } from '../../src/shared/climb.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { CheeseRun } from '../../src/sim/cheese.ts';
import { HillBike } from '../../src/sim/climb.ts';
import { createGround, EVERY, generateStage } from '../../src/stage/index.ts';
import { rider, trial } from '../../tools/climb.ts';
import { gas } from './fixture.ts';

const hill = HILLS.find(h => h.hill === 'cheese')!, stage = await generateStage(hill), ground = createGround(stage);
const dt = 1 / 120, go = gas();

test('the flag waits for the rider, three rows come round in turn and the rack never grows', () => {
  expect(EVERY.some(h => h.id === hill.id)).toBe(false);
  const bike = new HillBike(stage, ground, 'conker'), ev: SimEvent[] = [], wait = gas(0);
  for (let i = 0; i < 480; i++) bike.step(dt, wait, ev);
  const race = bike.cheese!, live = race.live;
  expect(live.tick).toBe(0); expect(live.wheels[0].age).toBeLessThan(0);
  const rows = [];
  for (let row = 0; row < 4; row++) {
    race.reset(row); rows.push(live.wheels[0].x);
    for (let i = 0; i < 1200; i++) race.step(0, false);
  }
  expect(new Set(rows).size).toBe(3); expect(rows[0]).toBe(rows[3]); expect(live.wheels.length).toBeLessThanOrEqual(12);
});

test('gravity spins a wheel up, with narrower gaps between turns as it goes, until somebody catches it', () => {
  const race = new CheeseRun(hill, ground); race.reset(0);
  const wheel = race.live.wheels[0];
  let early = 0, late = 0;
  for (let i = 0; i < 1500 && wheel.caught < 0; i++) {
    const spin = wheel.spin; race.step(0, false);
    if (wheel.age === 60) early = (wheel.spin - spin) / dt;
    if (wheel.age > 120) late = Math.max(late, (wheel.spin - spin) / dt);
  }
  expect(early).toBeGreaterThan(4); expect(late).toBeGreaterThan(early * 2);
  expect(wheel.caught).toBe(0); expect(wheel.vz).toBe(0);
  for (let i = 0; i < 60; i++) race.step(0, false);
  expect(wheel.y).toBeGreaterThan(1.8);
});

test('a wheel takes you off once, freezes the mark and follows the same path on a rewind', () => {
  const ride = (hz: number) => {
    const bike = new HillBike(stage, ground, 'conker'), ev: SimEvent[] = [];
    bike.setAids(LEVELS.off);
    for (let i = 0; i < hz * 10; i++) bike.step(1 / hz, go, ev);
    expect(bike.end).toBe('cheese'); expect(bike.height).toBeGreaterThan(5);
    expect(ev.filter(e => e.type === 'trick' && e.what === 'fall')).toHaveLength(1);
    const race = bike.cheese!, live = race.show();
    const snapshot = (time?: number) => JSON.stringify(race.show(time).wheels);
    const then = snapshot(4), now = snapshot();
    expect(snapshot(10)).toEqual(now); expect(snapshot(4)).toEqual(then);
    expect(snapshot()).toEqual(now); expect(live.hit).toBeGreaterThanOrEqual(0);
    const height = bike.height;
    bike.step(.1, go, ev); expect(bike.height).toBe(height);
    bike.place(0); expect(live.tick).toBe(0); expect(live.hit).toBe(-1);
    return { height, now, then };
  };
  const ride120 = ride(120);
  expect(ride(30)).toEqual(ride120); expect(ride(60)).toEqual(ride120);
});


test('the little ones skip and then slide, a blue steers and the soft one stays in the hollow', () => {
  const race = new CheeseRun(hill, ground); race.reset(0);
  const { wheels } = race.live;
  let jumps = 0, tilt = 0, wander = 0, peak = 0, pudding = false;
  for (let i = 0; i < 1650; i++) {
    race.step(0, false);
    for (const w of wheels) {
      if (w.number < 0) continue;
      if (w.kind === 'skip') {
        if (w.bounce === i + 1) jumps++;
        tilt = Math.max(tilt, Math.abs(w.lean));
      }
      if (w.number === 4) wander = Math.max(wander, Math.abs(w.x - 10.76));
      if (w.kind === 'giant') peak = Math.max(peak, Math.hypot(w.vx, w.vy, w.vz));
      if (w.kind === 'soft' && w.split >= 0 && w.caught < 0) pudding = true;
    }
    if (wheels.some(w => w.number >= 0 && !w.caught)) {
      const lifted = wheels.filter(w => w.number >= 0 && w.caught >= 0);
      expect(new Set(lifted.map(w => w.catcher)).size).toBe(lifted.length);
    }
  }
  expect(jumps).toBeGreaterThan(4); expect(tilt).toBeGreaterThan(1.3);
  expect(wander).toBeGreaterThan(.55); expect(peak).toBeGreaterThan(32);
  expect(pudding).toBeTrue();
});

test('a soft wheel costs speed but leaves the rider on the bike, including in the film', () => {
  const v = new HillBike(stage, ground, 'conker'), race = v.cheese!, events: SimEvent[] = [];
  v.setAids(LEVELS.off);
  // Go straight off the line, then cross left into the gully as the soft one comes through.
  for (let i = 0; i < 44; i++) v.step(dt, gas(1, -1), events);
  let speed = 0;
  for (let i = 0; i < 1200 && !v.end && race.live.smell < 0; i++) {
    speed = v.state.speed; v.step(dt, go, events);
  }
  const t = race.live.smell;
  expect(t).toBeGreaterThan(0); expect(v.end).toBeNull(); expect(v.state.speed).toBeLessThan(.6 * speed);
  expect(race.show(t / 120).wheels).toEqual(race.live.wheels);
  expect(race.show((t - 1) / 120).smell).toBe(-1);
  expect(race.show(t / 120).smell).toBe(t);
  v.place(0); expect(race.live.smell).toBe(-1);
});

test('the same shove sends the little one back and hardly moves the giant', () => {
  const race = new CheeseRun(hill, ground); race.reset(2);
  const small = race.live.wheels[0], big = race.live.wheels[2];
  for (const w of [small, big]) { w.age = 1; w.y = 3.5; w.z = -8; }
  small.x = -1; small.vx = 7; big.x = 0;
  race.step(0, false);
  expect(small.vx).toBeLessThan(-1); expect(big.vx).toBeGreaterThan(0);
  expect(big.vx).toBeLessThan(1); expect(small.side).toBe(-1);
});

test('one sweep of the bars at a steady throttle cannot win Hard Cheese', () => {
  const bike = new HillBike(stage, ground, 'carryon');
  for (const help of Object.keys(LEVELS) as (keyof typeof LEVELS)[]) for (let row = 0; row < 3; row++) {
    expect(trial(bike, 'once', help, row).why).not.toBe('top');
    expect(trial(bike, 'once', help, row + 3).why).not.toBe('top');
  }
  expect(trial(new HillBike(stage, ground, 'toaster'), 'once', 'strong', 6).why).not.toBe('top');
  expect(trial(new HillBike(stage, ground, 'carousel'), 'once', 'extra', 11).why).toBe('back');
});

test('the giant takes the line chosen at the gate on every row, even with full help', () => {
  const v = new HillBike(stage, ground, 'conker'), events: SimEvent[] = [], race = v.cheese!;
  for (const row of [0, 1, 2]) {
    expect(trial(v, 'open', 'full', row, .11).why).toBe('cheese');
    expect(race.live.hit).toBe(row);
    expect(race.show(race.live.tick / 120).wheels).toEqual(race.live.wheels);
    // A change of line dodges the cheese, a lift keeps the front down on the steep grass.
    expect(trial(v, 'wide', 'medium', row).why).toBe('back');
    expect(trial(v, 'exact', 'medium', row).why).toBe('top');
    expect(race.show(race.live.tick / 120).wheels).toEqual(race.live.wheels);
  }
  v.setAids(LEVELS.full);
  v.place(0);
  for (let i = 0; i < 1200 && !v.end; i++) v.step(dt, gas(1, 1), events);
  expect(v.end).not.toBe('top'); expect(v.state.d).toBeGreaterThan(4);
});


test('a fast run across the little wall lifts both tyres and lands back on the grass', () => {
  const v = new HillBike(stage, ground, 'carryon'), e: SimEvent[] = [];
  v.setAids(LEVELS.off); v.place(59, -11, true, 24);
  let air = 0;
  for (let i = 0; i < 340; i++) {
    v.step(dt, go, e);
    if (v.state.wheels.every(w => !w.contact)) air = Math.max(air, v.state.airTime);
  }
  expect(air).toBeGreaterThan(.2);
  expect(v.state.airTime).toBe(0);
  expect(e.some(x => x.type === 'land' && x.speed > 1)).toBeTrue();
});

test('cheese clears the little wall, stays inside the hedges and gets caught or goes soft', () => {
  const race = new CheeseRun(hill, ground);
  for (let row = 0; row < 3; row++) {
    race.reset(row);
    let wide = 0, over = 0, missed = false;
    const loose = new Set<number>();
    for (let i = 0; i < 3400; i++) {
      race.step(0, i > 1850, row / 2);
      for (const w of race.live.wheels) if (w.number >= 0) {
        if (w.age === 1) loose.add(w.number);
        if (!w.caught || w.split >= 0) loose.delete(w.number);
        if (!w.caught && w.catcher === -9) missed = true;
        if (w.caught >= 0) continue;
        if (w.x < -9.6 && w.x > -13.8 && Math.abs(w.z + 65) < .13) over = Math.max(over, w.y - ground.height(w.x, w.z));
        wide = Math.max(wide, Math.abs(w.x));
      }
    }
    expect(wide).toBeLessThan(hill.width);
    expect(missed).toBeFalse(); expect(loose.size).toBe(0);
    if (row === 0) expect(over).toBeGreaterThan(1.4);
  }
});

test('both tyres come back to earth after clearing the brow in the air', () => {
  const v = new HillBike(stage, ground, 'carryon'), e: SimEvent[] = [];
  v.setAids(LEVELS.off); v.place(99, 0, true, 26);
  for (let i = 0; i < 120 && !v.end; i++) v.step(dt, go, e);
  expect(v.end).toBe('top'); expect(v.state.airTime).toBeGreaterThan(0);
  for (let i = 0; i < 640; i++) v.step(dt, go, e);
  expect(v.state.airTime).toBe(0);
  expect(v.state.wheels.every(w => w.contact)).toBeTrue();
});

test('hold a brake and wait for a gap without stopping the cheese', () => {
  const bike = new HillBike(stage, ground, 'conker'), events: SimEvent[] = [], brake = gas(0, 0, 1);
  const route = rider(hill, bike.id, 'exact', 'medium');
  bike.setAids(LEVELS.medium); bike.step(1, route.gate, events);
  for (let i = 0; i < 150 && bike.state.s < 42; i++) bike.step(.05, route.ride(bike.state), events);
  expect(bike.state.s).toBeGreaterThanOrEqual(42);
  for (let i = 0; i < 300 && bike.state.speed >= .35; i++) bike.step(dt, brake, events);
  const race = bike.cheese!.live, then = race.tick, at = bike.state.s;
  for (let i = 0; i < 139; i++) bike.step(dt, brake, events);
  expect(race.tick - then).toBe(139);
  expect(bike.state.s - at).toBeLessThan(.05);
  expect(bike.end).toBeNull();
  for (let i = 0; i < 900 && !bike.end; i++) bike.step(.05, route.ride(bike.state), events);
  expect(bike.end).toBe('top');
});
