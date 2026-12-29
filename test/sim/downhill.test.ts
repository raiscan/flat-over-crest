import { expect, test } from 'bun:test';
import type { SimEvent } from '../../src/contracts.ts';
import { RunTape } from '../../src/game/pose.ts';
import { Ghost, packGhost } from '../../src/game/records.ts';
import { FLAG, RUNNERS, slideWithBike, tremor } from '../../src/shared/cheese.ts';
import { HILLS } from '../../src/shared/climb.ts';
import { pedalState } from '../../src/shared/secondwind.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { HillBike } from '../../src/sim/climb.ts';
import { createGround, generateStage } from '../../src/stage/index.ts';
import { gas } from './fixture.ts';

const hill = HILLS.find(h => h.hill === 'cheese')!, stage = await generateStage(hill), ground = createGround(stage);
const dt = 1 / 120, go = gas();

test('one flag releases the whole field and the clock, even after a long wait', () => {
  const v = new HillBike(stage, ground, 'conker'), e: SimEvent[] = [];
  v.descend();
  const race = v.cheese!.live;
  for (let i = 0; i < 720; i++) v.step(dt, gas(0), e);
  expect(v.state.s).toBeCloseTo(hill.length, 2);
  expect(race.tick).toBe(0); expect(race.down).toBeTrue();
  expect(tremor(race, v.state)).toBe(0);
  for (let i = 0; i < FLAG; i++) v.step(dt, go, e);
  expect(v.time).toBe(0);
  expect(tremor(race, v.state)).toBeGreaterThan(.4);
  expect(v.state.s).toBeCloseTo(hill.length, 2);
  expect(race.wheels.filter(w => w.number >= 0 && w.age === 0 && w.vz > 0)).toHaveLength(RUNNERS.length);
  v.step(dt, go, e);
  expect(v.time).toBeCloseTo(dt);
  expect(v.state.vel[2]).toBeGreaterThan(0); expect(v.state.s).toBeLessThan(hill.length);
  v.place(0);
  expect(v.down).toBeUndefined(); expect(race.down).toBeFalse(); expect(race.tick).toBe(0);
});

test('there is a winner between steps, a soft wheel short of the line and a catch for every other finisher', () => {
  const v = new HillBike(stage, ground, 'conker'), e: SimEvent[] = [];
  v.setAids(LEVELS.full); v.descend();
  for (let i = 0; i < 40; i++) v.step(dt, gas(0, 1), e);
  const d = v.down!, race = v.cheese!;
  for (let i = 0; i < 1440; i++) v.step(dt, go, e);
  expect(v.end).toBe('home'); expect(d.fallen).toBe(0); expect(d.place).toBe(1);
  expect(v.state.speed).toBe(0); expect(v.time).toBeGreaterThan(5);
  const winners = race.live.wheels.filter(w => w.home).sort((a, b) => a.home - b.home);
  expect(winners).toHaveLength(RUNNERS.length - 1);
  expect(winners[0].kind).toBe('giant');
  expect(winners.every(w => w.caught >= 0 && (w.home - FLAG) * dt > v.time)).toBeTrue();
  const shirts = new Set(winners.map(w => w.catcher));
  expect(shirts.size).toBe(winners.length);
  expect(race.live.keeper).toBeGreaterThanOrEqual(-7);
  expect(shirts.has(race.live.keeper)).toBeFalse();
  expect(race.show(4).keeper).toBe(-9);
  expect(race.show(12).keeper).toBe(race.live.keeper);
  expect(race.live.wheels.find(w => w.kind === 'soft')!.home).toBe(0);
  expect(tremor(race.live, v.state)).toBe(0);
});

test('the Kettle changes back to its old gearing and dives under braking on the way down', () => {
  const v = new HillBike(stage, ground, 'kettle'), events: SimEvent[] = [], brake = gas(0, 0, 1);
  v.setAids(LEVELS.medium); v.place(0); v.descend();
  for (let i = 0; i < 300; i++) v.step(dt, go, events);
  for (let i = 0; i < 16; i++) v.step(dt, brake, events);
  // This is the run made before the climb changed. Both the motor and the fork use the downhill drive.
  expect(v.state.rpm).toBeCloseTo(795.69, 2);
  expect(v.state.wheels[0].travel).toBeCloseTo(-.02714913, 7);
  for (let i = 0; i < 4; i++) v.step(dt, brake, events);
  for (let i = 0; i < 1000 && !v.end; i++) v.step(dt, go, events);
  expect(v.end).toBe('home'); expect(v.time).toBeCloseTo(6.25276017, 6);
});

test('lock the brakes, roll over the line and see the same winning wheel after a rewind', () => {
  function slide(hz: number) {
    const v = new HillBike(stage, ground, 'conker'), e: SimEvent[] = [];
    v.setAids(LEVELS.off); v.descend();
    const brakes = gas(0, 0, 1), race = v.cheese!;
    let i = 0;
    for (; i < 12 * hz && !v.end; i++) v.step(1 / hz, i >= 3 * hz && i < 4 * hz ? brakes : go, e);
    expect(race.show(race.live.tick * dt).wheels).toEqual(race.live.wheels);
    for (; i < 12 * hz; i++) v.step(1 / hz, go, e);
    expect(v.end).toBe('home'); expect(v.down!.place).toBeGreaterThan(1);
    expect(v.down!.fallen).toBeGreaterThan(1);
    expect(e.filter(x => x.type === 'trick' && x.what === 'fall')).toHaveLength(1);
    const live = race.live;
    expect(live.wheels[live.winner].kind).toBe('giant');
    const first = JSON.stringify(race.show(3).wheels);
    expect(race.show(12).wheels).toEqual(live.wheels);
    expect(JSON.stringify(race.show(3).wheels)).toBe(first);
    expect(race.show(12).wheels).toEqual(live.wheels);
    return [v.time, v.down!.place, v.state.pos, live.wheels];
  }
  const fast = slide(120);
  expect(slide(60)).toEqual(fast); expect(slide(30)).toEqual(fast);
});

test('holding Go with help keeps the loan bike upright in a pack, with or without a head start on the bars', () => {
  const v = new HillBike(stage, ground, 'conker'), e: SimEvent[] = [];
  v.setAids(LEVELS.full);
  for (const aim of [0, -1, 1]) {
    v.place(0); v.descend();
    for (let i = 0; i < 90; i++) v.step(dt, gas(0, aim), e);
    for (let i = 0; i < 1200 && !v.end; i++) v.step(dt, go, e);
    expect(v.end).toBe('home'); expect(v.down!.fallen).toBe(0);
    expect(v.down!.place).toBeLessThanOrEqual(4);
    if (!aim) expect(v.down!.place).toBeGreaterThan(1);
  }
});

test('a ghost that slides home stays beside its own bike in the dip', () => {
  const bike = new HillBike(stage, ground, 'conker'), e: SimEvent[] = [], tape = new RunTape();
  bike.setAids(LEVELS.off); bike.descend(); tape.push(bike.state, 0);
  const brake = gas(0, 0, 1);
  for (let i = 0; i < 120 * 14 && !bike.end; i++) {
    bike.step(dt, i >= 360 && i < 480 ? brake : go, e);
    if (i % 2 || bike.end) tape.push(bike.state, (i + 1) * dt);
  }
  expect(bike.end).toBe('home');
  const film = Ghost.open(packGhost(tape, stage.road, hill, bike.id), stage.road, hill)!;
  expect(film.sample(.25).pos[2]).toBeCloseTo(-hill.length, 1);
  const slide = film.sample(4);
  slideWithBike(slide);
  expect(slide.shed![1]).toBeGreaterThan(.1);
  expect(slide.shed![3]).toBeLessThan(-20);
  expect(slide.shed![3]).toBe(slide.pos[2]);
  expect(film.sample(film.duration).pos[2]).toBeCloseTo(bike.state.pos[2], 1);
});

test('one pedal stroke runs out, and the horn stops as soon as the rider tumbles or crosses the line', () => {
  const v = new HillBike(stage, ground, 'secondwind'), car = v.state, events: SimEvent[] = [];
  v.setAids(LEVELS.off);
  const left = gas(0, 0, 1);
  for (let i = 0; i < 720 && !v.end; i++) v.step(dt, left, events);
  expect(v.end).toBe('stuck'); expect(v.time).toBeLessThan(6);
  for (const brake of [false, true]) {
    v.place(0); v.descend();
    const hands = gas();
    for (let i = 0; i < 1440 && !v.end; i++) {
      const t = Math.max(0, i - FLAG), [air, , , open] = car.shed!;
      hands.brake = Number(t % 144 < 72); hands.throttle = 1 - hands.brake;
      hands.aero = air >= .99 || open > 0 && air > .01;
      hands.handbrake = Number(brake && t >= 300 && t < 445);
      v.step(dt, hands, events);
      if (v.down!.fallen && car.shed![3] !== car.pos[2]) throw new Error('The rider left the bike behind');
    }
    expect(v.end).toBe('home');
    expect(!!v.down!.fallen).toBe(brake);
    expect(pedalState(car.shed, hill.hill)).toBeUndefined();
    if (!brake) expect(v.down!.place).toBeLessThanOrEqual(4);
  }
  v.place(0); v.setAids(LEVELS.full); v.descend();
  for (let i = 0; i < 1440 && !v.end; i++) v.step(dt, go, events);
  expect(v.end).toBe('home'); expect(v.down!.fallen).toBe(0); expect(v.down!.place).toBeLessThanOrEqual(4);
});
