/** The clock to the observatory is kept separately for each machine and each set of engines. */
import { expect, test } from 'bun:test';
import { HOUSE_CARS } from '../../src/contracts.ts';
import { carTimes, openWay } from '../../src/game/carmedals.ts';
import { EVERY, STAGES, TRACKS, otherWay, stageById } from '../../src/stage/index.ts';
import { Records, kept } from '../../src/game/records.ts';
import { knownMedals, platinumOf } from '../../src/game/medals.ts';
import { awardMedal } from '../../src/game/rules.ts';
import { NOSE, noseKey } from '../../src/shared/ascent.ts';
import { noseTable, noseTimes } from '../../src/shared/ascent-clock.ts';
import { classOf, goes, OTHERS } from '../../src/shared/dust.ts';
import { NOSE_TIMES } from '../../src/shared/nose-times.ts';

const garage = HOUSE_CARS.filter(goes);

test('the observatory road is uphill only, even with gold', () => {
  expect(stageById(NOSE.id)).toEqual(NOSE);
  expect(stageById(NOSE.id + '-back')).toBeUndefined();
  expect(otherWay(NOSE)).toEqual(NOSE);
  for (const list of [EVERY, STAGES, TRACKS]) expect(list.some(s => s.id === NOSE.id)).toBe(false);
  const record = { shown: () => ({ best: 300, splits: [300], medal: 'gold' as const }) };
  expect(openWay(NOSE, record, { grade: () => 3 }, { roads: [], roadsOpen: true, marks: { car: [], bike: [], truck: [] } })).toBeNull();
  expect(carTimes(NOSE, 'vesper', false)).toBeNull();
});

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

test('a time on the mountain leaves the old roads and the four hills untouched', () => {
  const marks = new Map([['foc.v1.climb', '{"sand":{"height":65}}'], ['foc.v1.climb.cheese', '{"height":64}'], ['foc.v1.cheese', '{"open":true}'], ['foc.v1.carmedals', '{"vesper":{"glen-1":[3,143,140]}}'], ['foc.v1.records', '{"glen-1":{"best":145,"medal":"silver","splits":[145]}}']]);
  const original = new Map(marks);
  const storage = {
    get length() { return marks.size; }, key: (n: number) => [...marks.keys()][n] ?? null,
    getItem: (k: string) => marks.get(k) ?? null, setItem: (k: string, v: string) => { marks.set(k, v); },
    removeItem: (k: string) => { marks.delete(k); }, clear: () => marks.clear(),
  };
  const a = new Records(() => storage), b = new Records(() => storage);
  const id = noseKey('vesper'), real = kept(id, true), film = 'foc.v1.ghost.' + id;
  const save = (r: Records, at: string, best: number) => r.save(at, { best, medal: 'silver', splits: [best] }, 'film ' + best);
  save(a, id, 345); b.save(id, { best: 351, splits: [351], medal: 'gold' }, 'film 351'); save(b, real, 380);
  expect(b.get(id)).toEqual({ best: 345, splits: [345], medal: 'gold' });
  for (const [key, val] of original) expect(marks.get(key)).toBe(val);
  expect(Object.keys(JSON.parse(marks.get('foc.v1.ascent')!)).sort()).toEqual([id, real]);
  const saved = marks.get('foc.v1.ascent');
  expect(marks.get(film)).toBe('film 345');
  save(b, 'glen-1', 144); marks.set('foc.v1.climb', '{}');
  expect(marks.get('foc.v1.ascent')).toBe(saved);
  const c = new Records(() => storage);
  expect([c.get(id)?.best, c.get(real)?.best, c.get('glen-1')?.best]).toEqual([345, 380, 144]);
  c.trying = true; save(c, id, 335); c.trying = false;
  expect(c.get(id)?.best).toBe(345); expect(marks.get(film)).toBe('film 345'); expect(marks.get('foc.v1.ascent')).toBe(saved);
  marks.set('foc.v1.ascent', '{bad');
  expect(new Records(() => storage).get('glen-1')?.best).toBe(144);
  c.reset(); expect(c.get(id)).toBeNull(); expect(marks.has('foc.v1.ascent')).toBe(false);
  expect(marks.has(film)).toBe(false); expect(marks.get('foc.v1.climb')).toBe('{}');
});
