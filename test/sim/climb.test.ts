import { expect, test } from 'bun:test';
import { Surface, type GroundHit, type SimEvent } from '../../src/contracts.ts';
import { CLIMBERS, HILLS, summit } from '../../src/shared/climb.ts';
import { PLANKS } from '../../src/shared/ascent.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { tuningFor } from '../../src/sim/tuning.ts';
import { HillBike } from '../../src/sim/climb.ts';
import { createGround, generateStage, EVERY } from '../../src/stage/index.ts';
import { Round } from '../../src/game/climb.ts';
import { rider, trial } from '../../tools/climb.ts';
import { gas } from './fixture.ts';

const hill = HILLS[0], stage = await generateStage(hill), ground = createGround(stage);
const tick = 1 / 120, full = gas();

test('the hill is separate, flat for thirty metres, with a real face and a level summit', () => {
  expect(EVERY.some(s => s.id === hill.id)).toBe(false);
  expect(ground.height(0, -30)).toBe(0);
  expect(summit(hill, -42) - summit(hill, 0)).toBeGreaterThan(35);
  for (let x = -50; x <= 50; x += 2) {
    const s = summit(hill, x);
    expect(ground.height(x, -s)).toBeCloseTo(hill.rise, 1);
    expect(ground.height(x, -s - 6)).toBeCloseTo(hill.rise);
  }
  const tyre: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, s: 0, d: 0, wet: 0, surface: Surface.FirmSand };
  const patches = new Set<number>();
  for (let x = -24; x <= 24; x++) patches.add(ground.sample(x, -64, tyre).surface);
  expect(patches).toEqual(new Set([Surface.FirmSand, Surface.SoftSand]));
  expect(ground.height(0, -96) - ground.height(0, -86)).toBeGreaterThan(10);
  // Even the quickest straight line needs a long crossing of deep sand.
  for (let i = -466; i <= 466; i++) {
    let s = 53, run = 0, longest = 0;
    const side = i / 1000;
    for (; s < summit(hill, side * s) && Math.abs(side * s) <= hill.width; s += .25) {
      ground.sample(side * s, -s, tyre);
      run = tyre.surface === Surface.SoftSand && tyre.y >= 24 ? run + .25 : 0;
      longest = Math.max(longest, run);
    }
    if (Math.abs(side * s) <= hill.width) expect(longest).toBeGreaterThan(10);
  }
});

test('pick a line in your own time, climb, fall once, then ride again from rest', () => {
  const v = new HillBike(stage, ground, 'conker'), events: SimEvent[] = [];
  v.setAids(LEVELS.off);
  for (let i = 0; i < 60; i++) v.step(tick, gas(0, .4), events);
  expect(v.time).toBe(0); expect(v.state.s).toBeCloseTo(0);
  for (let i = 0; i < 340; i++) v.step(tick, full, events);
  expect(v.state.d).toBeGreaterThan(1);
  v.place(0);
  for (let i = 0; i < 3600 && !v.end; i++) v.step(tick, full, events);
  expect(v.end).toBe('stuck'); expect(v.height).toBeGreaterThan(hill.bronze);
  const highest = v.height;
  for (let i = 0; i < 480; i++) v.step(tick, full, events);
  expect(events.filter(e => e.type === 'trick' && e.what === 'fall')).toHaveLength(1);
  expect(v.state.pos[1]).toBeLessThan(highest); expect(v.height).toBe(highest);
  v.place(0);
  expect(v.end).toBeNull(); expect(v.time).toBe(0); expect(v.height).toBe(0);
  expect(v.state).toEqual(new HillBike(stage, ground, 'conker').state);
});

test('steering help holds the line chosen at the gate, even when the thumb comes off the stick', () => {
  const bike = new HillBike(stage, ground, 'conker'), events: SimEvent[] = [];
  bike.setAids(LEVELS.full);
  for (const side of [-1, 1]) {
    bike.place(0);
    const aim = gas(0, side);
    for (let i = 0; i < 120; i++) bike.step(tick, aim, events);
    expect(bike.started).toBe(false);
    for (let i = 0; i < 600 && !bike.end; i++) bike.step(tick, full, events);
    expect(bike.state.d * side).toBeGreaterThan(10);
  }
});

test('the same inputs give the same ride at 30, 60 and 120 pictures a second', () => {
  for (const id of [...CLIMBERS, 'secondwind'] as const) {
    const bike = new HillBike(stage, ground, id);
    bike.setAids(LEVELS.full);
    const trial = (hz: number) => {
      const events: SimEvent[] = []; bike.place(0);
      for (let i = 0; i < hz * 8; i++) bike.step(1 / hz, full, events);
      expect(bike.height).toBeGreaterThan(5);
      return structuredClone({ state: bike.state, events, height: bike.height });
    };
    const reference = trial(120);
    expect(trial(30)).toEqual(reference); expect(trial(60)).toEqual(reference);
  }
});

test('shutting the throttle costs height and full help catches the front', () => {
  const v = new HillBike(stage, ground, 'conker'), events: SimEvent[] = [], shut = gas(0);
  v.setAids(LEVELS.full);
  for (let i = 0; i < 3600 && !v.end; i++) v.step(tick, v.state.s > 43 ? shut : full, events);
  expect(v.end).toBe('stuck');
  const height = v.height; v.place(0);
  for (let i = 0; i < 3600 && !v.end; i++) v.step(tick, full, events);
  expect(v.height).toBeGreaterThan(height + 15); expect(v.end).not.toBe('back');
});

test('every bike has a line round the bowls, and opening up on the lip costs the rider the climb', () => {
  for (const id of CLIMBERS) {
    const v = new HillBike(stage, ground, id);
    expect(trial(v, 'open', 'medium').why, id).not.toBe('top');
    for (const help of ['off', 'medium', 'extra'] as const) expect(trial(v, 'wide', help).why, id).toBe('back');
    const clear = trial(v, 'exact', 'medium');
    expect(clear.why, id).toBe('top');
    expect(clear.time, id).toBeLessThan(hill.beat[id]);
  }
});

test('the front wheel comes up on the planks and there is half a second to let go', async () => {
  for (const { spec, land } of await Promise.all(HILLS.filter(h => h.hill !== 'cheese').map(async spec => ({ spec, land: await generateStage(spec) })))) {
    const soil = createGround(land), planks = PLANKS[spec.hill];
    for (const id of CLIMBERS) for (const [help, shut] of [['off', 0], ['medium', 0], ['light', .5]] as const) for (const late of [.4, Infinity]) {
      const v = new HillBike(land, soil, id), hands = rider(spec, id, 'wide', help), events: SimEvent[] = [];
      v.setAids(LEVELS[help]); v.step(1, hands.gate, events);
      let up = 0, coming = 0, warned = false, control = hands.gate;
      for (let i = 0; i < 120 * 20 && !v.end && v.state.s < planks + 14; i++) {
        if (i % 6 === 0) control = { ...hands.ride(v.state) };
        warned ||= v.ease && v.state.s < planks;
        if (v.rearing) up += tick; else if (up && !v.state.wheels[0].contact) coming += tick;
        v.step(tick, up > late ? { ...control, throttle: shut } : control, events);
      }
      const what = [spec.name, id, help, shut, late].join(' ');
      expect(warned, what).toBeTrue();
      if (late > 1) { expect(v.end, what).toBe('back'); expect(v.rearing, what).toBeTrue(); expect(up, what).toBeGreaterThan(.7); }
      else { expect(v.end, what).not.toBe('back'); expect(v.rearing, what).toBeFalse(); expect(coming, what).toBeLessThan(.8); }
      expect(events.filter(e => e.type === 'land' && e.speed === 4.5).length, what).toBe(1);
    }
  }
});

test('whoever lets go too late is told why, and a soft crossing asks for nothing', () => {
  const planks = PLANKS.sand;
  /** Rides the marked line. `hand` may change the throttle, for each tick with the ticks since the planks threw the wheel up. */
  const ride = (hand: (up: number, v: HillBike) => number, watch?: (v: HillBike, up: number) => void) => {
    const v = new HillBike(stage, ground, 'conker'), hands = rider(hill, 'conker', 'wide', 'medium'); let up = 0, control = hands.gate;
    v.setAids(LEVELS.medium); v.step(1, hands.gate, []);
    for (let i = 0; i < 120 * 20 && !v.end && v.state.s < planks + 14; i++) {
      if (i % 6 === 0) control = { ...hands.ride(v.state) };
      if (v.rearing || up) up++;
      v.step(tick, { ...control, throttle: hand(up, v) }, []); watch?.(v, up);
    }
    return v;
  };
  const late = ride(up => up > 86 ? 0 : 1); // the front is past saving
  expect(late.end).toBe('back'); expect(late.rearing).toBeFalse(); expect(new Round().finish(late).planks).toBeTrue();
  const saved = ride(up => up > 40 && up < 100 ? 0 : 1);
  expect(saved.end).toBeNull(); expect(saved.tipped).toBeFalse(); expect(new Round().finish(saved).planks).toBeFalse();
  const back = PLANKS.sand - .2, rear = (v: HillBike) => v['s'];
  let after = 0;
  const soft = ride((_, v) => rear(v) > back - 1.8 && rear(v) < back + .05 ? .5 : 1, v => { if (rear(v) > back && !v.rearing) { after++; expect(v.ease).toBeFalse(); } });
  expect(after).toBeGreaterThan(20); expect(soft.end).toBeNull();
  const helped = ride(() => 1, (v, up) => { if (up === 12) v.setAids(LEVELS.full); if (up > 13) expect(v.rearing).toBeFalse(); });
  expect(helped.end).toBeNull();
});

test('the steam bike chugs over the planks with the throttle open', async () => {
  const grass = HILLS[1], land = await generateStage(grass), v = new HillBike(land, createGround(land), 'kettle'), hands = rider(grass, 'kettle', 'wide', 'off');
  v.setAids(LEVELS.off); v.step(1, hands.gate, []);
  while (!v.end && v.state.s < PLANKS.grass + 5) { v.step(.05, hands.ride(v.state), []); expect(v.ease).toBeFalse(); }
  expect(v.end).toBeNull();
});

test('a child can earn bronze on any garage bike and steer for silver', () => {
  for (const id of CLIMBERS) {
    const v = new HillBike(stage, ground, id), rides = Array.from({ length: 10 }, (_, i) => trial(v, 'first', 'full', i));
    expect(rides.filter(r => r.height >= hill.bronze).length, id).toBeGreaterThanOrEqual(9);
    expect(rides.some(r => r.height >= hill.silver), id).toBeTrue();
  }
});

test('a drive can start on either trigger, with no engine or gears', () => {
  const bike = new HillBike(stage, ground, 'conker', undefined, {
    automatic: false, brake: 0,
    reset(c) { c.rpm = c.gear = 0; }, starts: k => k.throttle + k.brake > .1,
    pull: (_, k) => (k.throttle + k.brake) * 6, release() {},
  });
  const left = gas(0, 0, 1);
  for (let i = 0; i < 160; i++) bike.step(tick, left, []);
  expect(bike.state.s).toBeGreaterThan(3); expect(bike.time).toBeGreaterThan(1);
  expect(bike.state.rpm).toBe(0); expect(bike.state.gear).toBe(0);
});

test('the push bike starts on the high foot, pumps and spends air without turning a motor', () => {
  const bike = new HillBike(stage, ground, 'secondwind'), c = bike.state, events: SimEvent[] = [];
  const left = gas(0, 0, 1), both = gas(1, 0, 1), horn = { ...gas(0), aero: true };
  bike.setAids(LEVELS.off); bike.setAutoGears(false);
  bike.step(1, both, events); bike.step(.5, horn, events);
  expect(bike.started).toBe(false); expect(c.shed).toEqual([0, 0, 0, 0]);
  bike.step(.6, left, events);
  expect(bike.started).toBe(true); expect(c.speed).toBeGreaterThan(0);
  expect(c.shed![0]).toBeCloseTo(.105); expect(c.shed![2]).toBe(1);
  bike.step(.6, full, events); const speed = c.speed;
  expect(c.shed![2]).toBe(2);
  bike.step(.3, horn, events);
  expect(c.speed).toBeGreaterThan(speed); expect(c.shed![0]).toBeLessThan(.2); expect(c.shed![3]).toBeCloseTo(.3);
  bike.step(tick, both, events);
  expect(c.brake).toBe(1); expect(c.shed![3]).toBe(0);
  expect(c.gear).toBe(0); expect(c.rpm).toBe(0);
  bike.place(0); expect(c.shed).toEqual([0, 0, 0, 0]);
  bike.setAids(LEVELS.full); bike.step(3, full, events);
  expect(c.shed![2]).toBeGreaterThan(3);
});

test('the cushion still pushes when the back tyre has no grip at all', () => {
  const normal = tuningFor('secondwind'), bald = { ...normal, tyres: { ...normal.tyres, traction: 0 } };
  const roll = (tyres: typeof normal) => {
    const bike = new HillBike(stage, ground, 'secondwind', tyres);
    bike.place(0, 0, true, 5); bike.state.shed![0] = 1;
    bike.step(.5, { ...gas(0), aero: true }, []);
    return bike.state.speed;
  };
  expect(roll(bald)).toBeGreaterThan(7);
  expect(roll(bald)).toBe(roll(normal));
});

test('save the wind for the face and leave some in the bag to fill on the way up', async () => {
  for (const h of HILLS) {
    const road = h === hill ? stage : await generateStage(h);
    const v = new HillBike(road, createGround(road), 'secondwind');
    for (const effort of ['legs', 'too soon'] as const) {
      const low = trial(v, effort, 'off');
      expect(low.height, h.name).toBeGreaterThan(h.bronze); expect(low.height, h.name).toBeLessThan(h.silver);
    }
    expect(trial(v, 'one blast', 'off').height, h.name).toBeGreaterThan(h.silver);
    expect(trial(v, 'short toots', 'off').why, h.name).toBe('top');
    expect(trial(v, 'first', 'full').height, h.name).toBeGreaterThan(h.bronze);
  }
  expect(trial(new HillBike(stage, ground, 'secondwind'), 'hold on', 'off').why).toBe('stuck');
}, 30000);
