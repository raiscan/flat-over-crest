/** The clock to the observatory is kept separately for each machine and each set of engines. */
import { expect, test } from 'bun:test';
import { HOUSE_CARS } from '../../src/contracts.ts';
import { knownMedals, platinumOf } from '../../src/game/medals.ts';
import { awardMedal } from '../../src/game/rules.ts';
import { NOSE, noseKey } from '../../src/shared/ascent.ts';
import { noseTable, noseTimes } from '../../src/shared/ascent-clock.ts';
import { classOf, goes, OTHERS } from '../../src/shared/dust.ts';
import { NOSE_TIMES } from '../../src/shared/nose-times.ts';

const garage = HOUSE_CARS.filter(goes);

test('each machine that races for a medal has a clock, in both kinds of engine', () => {
  expect(Object.keys(NOSE_TIMES).sort()).toEqual([...garage].sort());
  expect(new Set(garage.map(noseKey)).size).toBe(garage.length);
  for (const id of HOUSE_CARS) for (const real of [false, true]) {
    const clocks = noseTimes(id, real);
    if (!goes(id)) { expect(clocks).toBeNull(); expect(noseTable(id, real, 425)).toBeNull(); continue; }
    const { gold, silver, bronze, pace } = clocks!;
    expect([id, gold > NOSE.length / 95 && gold < silver && silver < bronze && bronze < 2400]).toEqual([id, true]);
    expect(pace).toBeWithin(gold / 1.021, silver);
    for (const line of ['gold', 'silver', 'bronze'] as const) expect(awardMedal(clocks![line], clocks!)).toBe(line);
    expect(awardMedal(1 + bronze, clocks!)).toBeNull();
  }
  expect(noseTimes('dripper', true)).not.toEqual(noseTimes('dripper', false));
  const { gold, silver, bronze } = noseTimes('vesper', false)!;
  expect(knownMedals(NOSE)).toEqual({ gold, silver, bronze });
  expect(knownMedals({ ...NOSE, seed: NOSE.seed + 1 })).toBeNull();
  expect(platinumOf(NOSE, true)).toBeNull();
});

test('gold beats all seven in the same class, and changing my time leaves theirs alone', () => {
  for (const id of garage) for (const real of [false, true]) {
    const { gold, bronze } = noseTimes(id, real)!;
    const first = noseTable(id, real, gold)!, slow = noseTable(id, real, bronze)!;
    expect(first).toHaveLength(8);
    expect(first[0]).toMatchObject({ who: -1, time: gold });
    expect(first.slice(1)).toEqual(slow.filter(row => row.who !== -1));
    expect(first.slice(1).map(r => r.name).sort()).toEqual([...OTHERS[classOf(id)]].sort());
    expect(first.every((r, i) => !i || r.time >= first[i - 1]!.time)).toBe(true);
  }
});
