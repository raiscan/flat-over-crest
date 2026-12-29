/** The clock to the observatory is kept separately for each machine and each set of engines. */
import { expect, test } from 'bun:test';
import { HOUSE_CARS } from '../../src/contracts.ts';
import { carTimes, openWay } from '../../src/game/carmedals.ts';
import { EVERY, STAGES, TRACKS, otherWay, stageById } from '../../src/stage/index.ts';
import { HillBook } from '../../src/game/climb.ts';
import { Records, kept } from '../../src/game/records.ts';
import { Shed } from '../../src/game/shed.ts';
import { HILLS } from '../../src/shared/climb.ts';
import { knownMedals, platinumOf } from '../../src/game/medals.ts';
import { awardMedal } from '../../src/game/rules.ts';
import { NOSE, noseKey } from '../../src/shared/nose.ts';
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

function shelf(marks: Map<string, string>, room = 5 * 1024 * 1024): Storage {
  return {
    get length() { return marks.size; }, key: (n: number) => [...marks.keys()][n] ?? null,
    getItem: (k: string) => marks.get(k) ?? null, removeItem: (k: string) => { marks.delete(k); }, clear: () => marks.clear(),
    setItem(k: string, v: string) {
      let size = k.length + v.length;
      for (const [key, value] of marks) if (key !== k) size += key.length + value.length;
      if (size > room) throw new Error('QuotaExceeded');
      marks.set(k, v);
    },
  };
}

test('in five MiB the last five mountain films fit beside the other roads, and every machine keeps its medal', () => {
  const storage = shelf(new Map()), records = new Records(() => storage), run = { best: 386, splits: [386], medal: 'silver' as const };
  const road = 'glen-1', random = 'random-glen-8.8000.0.5.glen_mist', ids = garage.map(noseKey);
  for (const id of [road, random]) records.save(id, run, 'r'.repeat(240_000));
  for (const id of ids) records.save(id, run, 'm'.repeat(350_000));
  const next = new Records(() => storage);
  for (const id of [road, random]) expect(next.ghost(id)?.length).toBe(240_000);
  for (const id of ids) expect(next.get(id)).toEqual(run);
  expect(ids.filter(id => next.ghost(id))).toEqual(ids.slice(-5));
  const again = ids.at(-5)!, real = kept(again, true);
  next.save(again, { ...run, best: 385 }, 'better'); next.save(real, run, 'real');
  expect(next.ghost(again)).toBe('better'); expect(next.ghost(real)).toBe('real'); expect(next.ghost(ids.at(-4)!)).toBeNull();
});

test('a mountain film can only displace another mountain film, and those make room for a career first', () => {
  const storage = shelf(new Map(), 5000), records = new Records(() => storage), run = { best: 320, splits: [320], medal: null };
  const road = 'glen-1', random = 'random-glen-1', a = noseKey('vesper'), b = noseKey('conker');
  const film = (id: string, size: number) => records.save(id, run, 'x'.repeat(size));
  film(road, 1200); film(random, 1000); film(a, 1500); film(b, 1800);
  expect(records.ghost(a)).toBeNull(); expect(records.ghost(b)?.length).toBe(1800);
  film(noseKey('six'), 250); expect(records.ghost(b)?.length).toBe(1800);
  records.store.setItem('foc.v1.privateer', 'x'.repeat(2000));
  expect(records.ghost(b)).toBeNull(); expect(records.ghost(random)?.length).toBe(1000);
  film(a, 900); expect(records.ghost(a)).toBeNull(); expect(records.ghost(random)?.length).toBe(1000);
  records.store.setItem('foc.v1.privateer', 'x'.repeat(3000));
  expect(records.ghost(random)).toBeNull(); expect(records.ghost(road)?.length).toBe(1200);
  const next = new Records(() => storage);
  for (const id of [road, random, a, b]) expect(next.get(id)).toEqual(run);
});

test('a full store gives up its mountain films before a medal on a hill, a key in the shed or the film of a random road', () => {
  const marks = new Map<string, string>(), storage = shelf(marks), records = new Records(() => storage), run = { best: 405, splits: [405], medal: null };
  const mountain = noseKey('vesper'), roads = Array.from({ length: 22 }, (_, i) => 'road-' + i), cheese = HILLS.find(h => h.hill === 'cheese')!;
  const fill = () => {
    marks.delete('foc.v1.ghost.last'); records.save(mountain, run, 'm'.repeat(420_000));
    let used = 0; for (const [k, v] of marks) used += k.length + v.length;
    storage.setItem('foc.v1.ghost.last', 'r'.repeat(5 * 1024 * 1024 - used - 40)); expect(records.ghost(mountain)).not.toBeNull();
  };
  for (const id of roads) records.save(id, run, 'r'.repeat(195_000));
  fill();
  expect(new HillBook(() => records.nook).keep(cheese, { bike: 'conker', height: cheese.rise, x: 0, s: cheese.length, time: 23 }, () => 'f'.repeat(18_000))).toBe(true);
  expect(records.ghost(mountain)).toBeNull(); fill(); new Shed(() => records.nook).open('fishtank'); fill();
  const book = new HillBook(() => records.nook);
  expect(book.medal(cheese)).toBe('gold'); expect(book.best(cheese)?.ghost).toHaveLength(18_000); expect(book.down.open).toBe(true);
  expect(new Shed(() => records.nook).has('fishtank')).toBe(true);
  for (const id of [...roads, 'last']) expect(records.ghost(id)).not.toBeNull();
});

test('a new random road takes the place of a mountain film and not of an older random road', () => {
  const storage = shelf(new Map(), 5000), records = new Records(() => storage), run = { best: 320, splits: [320], medal: null };
  const film = (id: string, size: number) => records.save(id, run, 'x'.repeat(size));
  film('glen-1', 1200); film('random-glen-1', 1000); film(noseKey('vesper'), 1500); film('random-glen-2', 1100);
  expect(records.ghost(noseKey('vesper'))).toBeNull();
  for (const [id, size] of [['glen-1', 1200], ['random-glen-1', 1000], ['random-glen-2', 1100]] as const) expect(records.ghost(id)).toHaveLength(size);
  // Even the list of their names must not cost one of them. Leave room for the time and not for the list.
  for (let spare = 60; spare < 420; spare += 4) {
    const marks = new Map<string, string>(), store = shelf(marks, 9000), r = new Records(() => store);
    r.save('random-a', run, 'r'.repeat(2000)); r.save(noseKey('vesper'), run, 'm'.repeat(3000));
    let used = 0; for (const [k, v] of marks) used += k.length + v.length;
    store.setItem('other', 'o'.repeat(9000 - used - 5 - spare));
    r.save('random-b', run, 'r'.repeat(1000)); expect([spare, r.ghost('random-a')?.length, r.ghost('random-b')?.length]).toEqual([spare, 2000, 1000]);
  }
});

test('a time on the mountain leaves the old roads and the four hills untouched', () => {
  const marks = new Map([['foc.v1.climb', '{"sand":{"height":65}}'], ['foc.v1.climb.cheese', '{"height":64}'], ['foc.v1.cheese', '{"open":true}'], ['foc.v1.carmedals', '{"vesper":{"glen-1":[3,143,140]}}'], ['foc.v1.records', '{"glen-1":{"best":145,"medal":"silver","splits":[145]}}']]);
  const original = new Map(marks);
  const storage = shelf(marks);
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
