import { expect, test } from 'bun:test';
import { CARS, TRUCKS } from '../../src/contracts.ts';
import { CarMedals, carTimes, otherMedal } from '../../src/game/carmedals.ts';
import { knownMedals, platinumOf } from '../../src/game/medals.ts';
import { DUST_LINE, DUST_PACE } from '../../src/shared/backdust.ts';
import { dustTimes, goes, journey } from '../../src/shared/dust.ts';
import { MOTORBIKES } from '../../src/shared/shed.ts';
import { EVERY, STAGES, otherWay } from '../../src/stage/index.ts';

const check = (t: { gold: number; silver: number; bronze: number } | null) => {
  expect(t).not.toBeNull(); expect(t!.gold).toBeGreaterThan(0); expect(t!.silver).toBeGreaterThan(t!.gold); expect(t!.bronze).toBeGreaterThan(t!.silver);
};

test('only a fixed rally road has platinum on the way home', () => {
  for (const s of EVERY) {
    const home = otherWay(s), here = knownMedals(home); check(here); expect(here).not.toEqual(knownMedals(s));
    expect(platinumOf(home, false)).toBeNull();
    if (STAGES.includes(s)) expect(platinumOf(home, true)!).toBeWithin(1, here!.gold); else expect(platinumOf(home, true)).toBeNull();
  }
});

test('a time of its own for each machine, with and without real cars', () => {
  for (const car of [...CARS, ...MOTORBIKES, ...TRUCKS]) for (const real of [false, true]) {
    for (const s of STAGES) check(carTimes(otherWay(s), car, real));
    if (goes(car)) {
      const sand = journey(EVERY), setting = real ? 'on' : 'off';
      for (const table of [DUST_LINE, DUST_PACE]) expect(table[setting][car]).toHaveLength(sand.length);
      for (const s of sand) check(dustTimes(otherWay(s).id, car, real));
    }
  }
});

test('a second coin book keeps the old medals and does not earn a sticker', () => {
  const data = new Map<string, string>(), storage = () => ({ getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k, v) });
  const first = new CarMedals(storage), road = STAGES[0]!, home = otherWay(road);
  first.finish('errand', road, 10, false); const before = data.get('foc.v1.carmedals');
  for (const s of STAGES) expect(first.finish('errand', otherWay(s), 10, true)!.coins).toBeGreaterThan(0);
  expect(data.get('foc.v1.carmedals')).toBe(before);
  const next = new CarMedals(storage); expect(next.count('errand')).toEqual([1, 0, 0]); expect(next.golden('errand')).toBeFalse();
  expect(next.grade('errand', home.id)).toBe(3); expect(next.finish('errand', home, 12, false)!.coins).toBe(0);
  const roads = journey(EVERY), sand = roads[0]!, dust = { roads, marks: { car: [], bike: [], truck: [] } };
  expect(next.finish('vesper', sand, 80, false)).toBeNull();
  expect(otherMedal(sand.id, new CarMedals(storage), dust)).toBe('gold');
  expect(data.get('foc.v1.carmedals')).toBe(before);
  next.reset(); expect(new CarMedals(storage).grade('errand', home.id)).toBe(0);
});
