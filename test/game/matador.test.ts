import { expect, test } from 'bun:test';
import { CAR_SPEC, liveryOf, type SimEvent } from '../../src/contracts.ts';
import { CAR_FLOATS, packCar, RunTape, unpackCar, vehicleState } from '../../src/game/pose.ts';
import { Purse } from '../../src/game/purse.ts';
import { Ghost, packGhost, Records } from '../../src/game/records.ts';
import { Season } from '../../src/game/rwc.ts';
import { CUPS } from '../../src/shared/prizes.ts';
import { RXWC } from '../../src/shared/rwc.ts';
import { STAGES, TRACKS } from '../../src/stage/stages.ts';
import { fixture, gas } from '../sim/fixture.ts';

test('a truck won with the cup keeps its three colours, number, stickers in the drawer, and the season that won it; the cup\'s new prize comes on top', () => {
  const paint = { primary: '#123456', secondary: '#405060', accent: '#789abc' }, last = { car: 'biscuit', time: 403.12 } as const;
  const cups = Object.fromEntries(CUPS.map(id => [id, 0]));
  const saved = new Map([
    ['foc.v1.purse', JSON.stringify({ coins: 3390, cups, things: ['car:moonster'], fresh: [], given: 0 })],
    ['foc.v1.rxwc', JSON.stringify({ on: null, won: 1, count: 1, last })],
    ['foc.v1.settings', JSON.stringify({ car: 'moonster', number: 17, cars: { moonster: { paint, wrap: 'stars' } } })],
    ['foc.v1.records', '{"glen-1":{"best":126.5,"medal":"gold","platinum":127,"splits":[126.5]}}'],
  ]), before = new Map(saved);
  const store = () => ({ getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => saved.set(k, v) } as unknown as Storage);
  const purse = new Purse(STAGES, () => null, store), cross = new Season(TRACKS, purse, store, RXWC);
  const records = new Records(store), settings = records.settings();
  expect(purse.owns('car:moonster')).toBeTrue(); expect(purse.coins).toBe(3390);
  expect(cross.won).toBe(1); expect(cross.last).toEqual(last);
  expect(settings.car).toBe('moonster'); expect(CAR_SPEC[settings.car].cross).toBeTrue();
  expect(liveryOf(settings)).toEqual({ ...paint, number: 17, wrap: 'stars' });
  expect(records.get('glen-1')).toEqual({ best: 126.5, medal: 'gold', platinum: 127, splits: [126.5] });
  expect(purse.owns('car:six')).toBeTrue(); expect(purse.fresh).toEqual(['six']); expect(cross.begin('moonster')).toBeFalse();
  const kept = JSON.parse(saved.get('foc.v1.purse')!); expect(kept.things).toEqual(['car:moonster', 'car:six']); expect(kept.coins).toBe(3390);
  saved.set('foc.v1.purse', before.get('foc.v1.purse')!); expect(saved).toEqual(before);
});

test('the old Moonster keeps its stickers through hand-back, a save and a fresh load', () => {
  const saved = new Map([
    ['foc.v1.purse', JSON.stringify({ things: ['car:moonster'] })],
    ['foc.v1.settings', JSON.stringify({ car: 'moonster', cars: { moonster: { wrap: 'stars' } } })],
  ]);
  const store = () => ({ getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => saved.set(k, v) } as unknown as Storage);
  const records = new Records(store), purse = new Purse(STAGES, () => null, store);
  const settings = records.settings();
  expect(settings.cars.moonster.wrap).toBe('stars');
  records.saveSettings(purse.handBack(settings, false));
  expect(new Records(store).settings().cars.moonster.wrap).toBe('stars');
});

// Four samples made by the old truck before the rear axle and jet were fitted.
const earlier = 'KgAAAJqZmZmZmbk/zQYAABsAAABPAQAAAAAAAAAAAH8AAP8AAP8AAAAAAAAAAFEBAAAAANT/AAAAf5QBAJQB/5cBA5cBAvf3UwEBAAAADAAAAAB/NAMANAP8NgMFNAMB7e1WAQIAAADf/wH/AX/hBP3nBPTaBAvVBAHn5w==';
test('the same road, the same input, the same ghost down to the last byte', () => {
  const f = fixture(), { road, spec } = f.stage, v = f.vehicle('moonster'), old = Ghost.open(earlier, road, spec)!;
  expect(Ghost.carOf(earlier)).toBe('moonster');
  const pose = old.sample(.05);
  expect(pose.pos).toEqual([.005, 0, -7.66]); expect(pose.quat).toEqual([0, 0, 0, 1]);
  expect(pose.shed).toBeUndefined(); expect(pose.wheels[0].steer).toBeCloseTo(-.093333333); expect(pose.wheels[2].steer).toBe(0);
  v.place(7, 0, true, 13);
  const tape = new RunTape();
  for (let i = 0; i < 7; i++) { tape.push(v.state, i / 60); v.step(1 / 60, gas(.63, .44), []); }
  expect(packGhost(tape, road, spec, 'moonster')).toBe(earlier);
});

for (const power of [false, true]) test('rear steer on the film, in a ghost and over the table, ' + (power ? 'under jet power' : 'with the jet off'), () => {
  const f = fixture(), { road, spec } = f.stage, v = f.vehicle('moonster'), events: SimEvent[] = [];
  const tape = new RunTape(), wire = new Float32Array(CAR_FLOATS), other = vehicleState();
  v.place(7, 0, true, 13);
  for (let i = 0; i < 120; i++) {
    tape.push(v.state, i / 60);
    v.step(1 / 60, { ...gas(.62, .12), aero: power && i === 4, rear: i > 10 && i < 31 ? 1 : undefined }, events);
    if (i === 17) {
      packCar(wire, 0, v.state); unpackCar(wire, 0, other);
      expect(other.wheels[2].steer).toBeCloseTo(v.state.wheels[2].steer, 5);
      if (power) expect(other.shed?.[2]).toBeGreaterThan(.25);
      else expect(other.shed).toBeUndefined();
      expect(other.shed?.[3] ?? 0).toBeCloseTo(v.state.shed?.[3] ?? 0, 5);
    }
  }
  const text = packGhost(tape, road, spec, 'moonster')!, ghost = Ghost.open(text, road, spec)!;
  expect(Ghost.carOf(text)).toBe('moonster'); expect(events.filter(e => e.type === 'trick')).toHaveLength(power ? 1 : 0);
  expect(Ghost.open(text.slice(0, -4), road, spec)).toBeNull();
  expect(Ghost.open(text + 'AAAA', road, spec)).toBeNull();
  for (const i of [0, 9, 19, 4, 35, 59, 13]) {
    const t = i / 30, a = ghost.sample(t); tape.sample(t, other);
    expect(a.shed?.[2] ?? 0).toBeCloseTo(other.shed?.[2] ?? 0, 2);
    expect(a.shed?.[3] ?? 0).toBeCloseTo(other.shed?.[3] ?? 0, 2);
    for (const w of [2, 3]) expect(Math.abs(a.wheels[w].steer - other.wheels[w].steer)).toBeLessThan(.001);
  }
  expect(Math.abs(ghost.sample(.3).wheels[2].steer)).toBeGreaterThan(.15);
});
