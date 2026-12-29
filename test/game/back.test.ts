import { expect, test } from 'bun:test';
import { CarMedals, openWay, otherMedal } from '../../src/game/carmedals.ts';
import { Records, kept } from '../../src/game/records.ts';
import { Stages } from '../../src/game/stages.ts';
import { journey } from '../../src/shared/dust.ts';
import { EVERY, STAGES, TRACKS, otherWay, randomStage } from '../../src/stage/index.ts';

const dust = { roads: journey(EVERY), roadsOpen: false, marks: { car: [0 as const], bike: [2 as const], truck: [0 as const] } };
const empty = { getItem: () => null, setItem() {} };

test('one bronze, in either setting or with a single machine, opens only that road', () => {
  const records = new Records(() => ({ ...empty, removeItem() {} }) as unknown as Storage), car = new CarMedals(() => empty);
  const a = STAGES[0]!, b = STAGES[1]!, circuit = TRACKS[0]!, sand = dust.roads[0]!;
  const way = (s: typeof a) => openWay(s, records, car, dust);
  expect(way(a)).toBeNull(); expect(way(randomStage('glen'))).toBeNull();
  records.save(kept(a.id, true), { best: 190, splits: [190], medal: 'bronze' }, null);
  expect(way(a)).toEqual(otherWay(a)); expect(way(b)).toBeNull();
  expect(openWay(b, records, { grade: (c, id) => c === 'errand' && id === b.id ? 1 : 0 }, dust)).toEqual(otherWay(b));
  records.save(circuit.id, { best: 200, splits: [200], medal: null }, null); expect(way(circuit)).toBeNull();
  records.save(circuit.id, { best: 190, splits: [190], medal: 'silver' }, null); expect(way(circuit)).toEqual(otherWay(circuit));
  expect(otherMedal(sand.id, car, dust)).toBe('silver');
  expect(otherMedal(b.id, { grade: c => c === 'errand' ? 1 : 0 }, dust)).toBe('bronze');
  expect(way(sand)).toBeNull(); expect(openWay(sand, records, car, { ...dust, roadsOpen: true })).toEqual(otherWay(sand));
  records.save(otherWay(b).id, { best: 100, splits: [100], medal: 'gold' }, null); expect(way(b)).toBeNull();
});

test('the map begins where the road used to end, also after looking at the first one again', async () => {
  const stages = new Stages(), spec = STAGES[0]!, a = await stages.preview(spec), b = await stages.preview(otherWay(spec));
  expect(a.length).toEqual(b.length); expect(await stages.preview(spec)).toBe(a);
  expect(a.y).toEqual(b.y.slice().reverse());
  for (let i = 0; i < a.xz.length; i += 2) expect(a.xz.slice(i, i + 2)).toEqual(b.xz.slice(b.xz.length - i - 2, b.xz.length - i));
}, 30000);
