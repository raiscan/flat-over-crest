import { expect, test } from 'bun:test';
import { Surface, type GroundHit, type SimEvent } from '../../src/contracts.ts';
import { CLIMBERS, HILLS, room, rut, shelf } from '../../src/shared/climb.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { HillBike } from '../../src/sim/climb.ts';
import { createGround, EVERY, generateStage } from '../../src/stage/index.ts';
import { ride, trial } from '../../tools/climb.ts';
import { gas } from './fixture.ts';

const tyre: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, s: 0, d: 0, wet: 0, surface: Surface.Grass };
const [grass, rock] = await Promise.all(HILLS.slice(1).map(h => generateStage(h)));

test('a level run, a wet grass bank, three wheel ruts in the mud and different ways between the boulders', () => {
  const g = createGround(grass);
  for (const x of [-6, 0, 6]) for (let s = -1; s <= 30; s += 2) {
    expect(g.height(x, -s)).toBe(0);
    expect(g.sample(x, -s, tyre).surface).toBe(Surface.Grass);
  }
  const reach = (s: number) => rut(s, 1) - rut(s, -1);
  expect(reach(58)).toBeGreaterThan(reach(85) + 8);
  for (const side of [-1, 0, 1]) {
    const x = rut(58, side);
    expect(g.sample(x, -58, tyre).surface).toBe(Surface.Mud);
    expect(tyre.wet).toBeGreaterThan(.72);
    expect(g.height(x, -58)).toBeLessThan(.5 * (g.height(x + .83, -58) + g.height(x - .83, -58)));
    expect(g.sample(rut(99, side), -99, tyre).surface).toBe(Surface.Rock);
  }
  expect(grass.props.some(p => p.type === 'sheep')).toBe(true);
  expect(grass.scatter.some(g => g.kind.startsWith('wall_'))).toBe(true);
  expect(grass.colliders.circles.length).toBeGreaterThan(75);
  const v = new HillBike(grass, g, 'conker'), events: SimEvent[] = [], full = gas();
  const [x, z] = grass.colliders.circles;
  v.place(-z - 3, x, true, 8);
  for (let i = 0; i < 180 && !v.end; i++) v.step(1 / 120, full, events);
  expect(v.end).toBe('rock');
  expect(events.some(e => e.type === 'trick' && e.what === 'fall')).toBe(true);
});

test('rock shelves narrow towards the top with a wall on the left and a drop on the right', () => {
  const g = createGround(rock), x = shelf(87), across = room(87);
  expect(across).toBeLessThan(.5 * room(32));
  expect(g.height(x - across - 4, -87)).toBeGreaterThan(g.height(x, -87) + 4);
  expect(g.height(x + across + 4, -87)).toBeLessThan(g.height(x, -87) - 9);
  for (const s of [0, 30, 49, 70, 88, 91, 96, 104]) {
    const ground = g.sample(shelf(s), -s, tyre);
    expect(ground.surface).toBe(Surface.Rock); expect(ground.wet).toBe(0);
  }
  for (const side of [-1, 1]) {
    const v = new HillBike(rock, g, 'conker');
    v.place(87, x + side * (across + .16), true, 6); v.step(1 / 120, gas(), []);
    expect(v.end).toBe(side < 0 ? 'rock' : 'out');
  }
});

test('a level perch for the spectators above each rock face', () => {
  const ground = createGround(rock);
  const fans = rock.props.filter(p => p.type === 'crowd' && p.s > 40 && p.s < 100);
  expect(fans.length).toBeGreaterThanOrEqual(3);
  for (const { x, y, z, path } of fans) {
    expect(x).toBeLessThan(shelf(-z) - room(-z) - 4);
    expect(ground.height(x, z)).toBeCloseTo(y, 1);
    for (let i = 1; i < path!.length; i += 3) expect(path![i]).toBeCloseTo(y, 1);
  }
});

test('a clear line with the loan bike on either hill, and a chance of gold with late steering', () => {
  for (const stage of [grass, rock]) {
    const hill = HILLS.find(h => h.id === stage.spec.id)!;
    expect(EVERY.some(s => s.id === hill.id)).toBe(false);
    const ground = createGround(stage);
    expect(ground.height(0, -hill.length)).toBeCloseTo(hill.rise, 2);
    const bike = new HillBike(stage, ground, 'conker');
    if (hill.hill === 'grass') {
      const first = Array.from({ length: 20 }, (_, i) => trial(bike, 'first', 'full', i));
      expect(first.filter(r => r.height >= hill.bronze).length).toBeGreaterThanOrEqual(18);
      expect(first.some(r => r.height >= hill.silver)).toBeTrue();
      expect(first.filter(r => r.why === 'top').length).toBeLessThanOrEqual(3);
    } else {
      const go = [-.78, -.1, 0, .1, .7].some(d => ride(bike, hill.width * d, 'nine tenths').why === 'top');
      expect(go, hill.name).toBe(true);
      const children = Array.from({ length: 10 }, (_, i) => ride(bike, hill.width * (i / 9 - .5) * 1.6, 'child', i));
      expect(children.filter(r => r.height >= hill.bronze).length).toBeGreaterThanOrEqual(9);
      expect(children.filter(r => r.why === 'top').length).toBeWithin(1, 3);
    }
    const events: SimEvent[] = [], full = gas();
    for (const id of CLIMBERS) {
      const p = new HillBike(stage, ground, id);
      if (hill.hill === 'grass') {
        for (const way of ['open', 'nine tenths', 'feather'] as const) expect(trial(p, way, 'full').why, id).toBe('rock');
        for (const help of ['off', 'medium', 'extra'] as const) expect(trial(p, 'wide', help).why, id).toBe('back');
        const good = trial(p, 'exact', 'medium');
        expect(good.why, id).toBe('top'); expect(good.time, id).toBeLessThan(hill.beat[id]);
        p.place(0);
      }
      p.setAids(LEVELS.full);
      for (let i = 0; i < 950; i++) { p.step(1 / 60, full, events); events.length = 0; }
      p.place(0); expect(p.state).toEqual(new HillBike(stage, ground, id).state);
    }
  }
});

test('the forks come out under power and take the steps without moving the contact patches', () => {
  const g = createGround(rock), bike = new HillBike(rock, g, 'conker'), events: SimEvent[] = [];
  const { chassis } = bike.tuning, full = gas(), car = bike.state, [front, , rear] = car.wheels;
  bike.setAids(LEVELS.full);
  let low = 0, high = 0, squat = 0, error = 0, light = 0;
  for (let i = 0; i < 120 * 40 && !bike.end; i++) {
    bike.step(1 / 120, full, events);
    if (car.s < 30) squat = Math.max(squat, rear.travel - front.travel);
    if (car.s > 45) {
      low = Math.min(low, front.travel); high = Math.max(high, front.travel);
      if (front.load < 1 && rear.load > 80) light++;
    }
    if (rear.contact) error = Math.max(error, Math.abs(rear.py - g.height(rear.px, rear.pz)));
  }
  expect(bike.end).toBe('top');
  expect(squat).toBeGreaterThan(.03); expect(high - low).toBeGreaterThan(.04);
  expect(high).toBeLessThanOrEqual(chassis.bump); expect(low).toBeGreaterThanOrEqual(-chassis.droop);
  expect(error).toBeLessThan(.003); expect(light).toBeGreaterThan(1);
  bike.place(0);
  expect([front.travel, rear.travel]).toEqual([0, 0]);
});


test('a quick finish leaves room to stop on top and a fall leaves no spinning wheels when the film ends', () => {
  const g = createGround(grass), ev: SimEvent[] = [];
  for (const id of ['carryon', 'conker'] as const) {
    const bike = new HillBike(grass, g, id), full = gas(), car = bike.state;
    trial(bike, id === 'carryon' ? 'exact' : 'wide', 'off');
    expect(bike.end).toBe(id === 'carryon' ? 'top' : 'back');
    const result = [bike.height, bike.time, bike.markX, bike.markS];
    for (let i = 0; i < 735; i++) bike.step(1 / 120, full, ev);
    expect([bike.height, bike.time, bike.markX, bike.markS]).toEqual(result);
    expect(car.speed).toBe(0);
    expect(Math.hypot(...car.vel)).toBeLessThan(.001);
    for (const tyre of car.wheels) expect(tyre.spinRate).toBeCloseTo(0);
    if (bike.end === 'top') expect(car.pos[1]).toBeCloseTo(bike.height, 1);
    else expect(car.pos[1]).toBeLessThan(bike.height - 20);
  }
});
