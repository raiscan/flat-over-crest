import { afterAll, beforeAll, expect, test } from 'bun:test';
import { BIKES, CARS, CROSS_CARS, RALLY_CARS, type CarId } from '../../src/contracts.ts';
import { CarMedals, carTimes } from '../../src/game/carmedals.ts';
import { knownMedals } from '../../src/game/medals.ts';
import { RunTape, vehicleState } from '../../src/game/pose.ts';
import { Purse } from '../../src/game/purse.ts';
import { DEFAULTS, Ghost, kept, packGhost, Records } from '../../src/game/records.ts';
import { CAR_PACE } from '../../src/shared/carpace.ts';
import { CLASSES, TROPHY_PAY } from '../../src/shared/dust.ts';
import { CAR_PAY, PAY, PRICE } from '../../src/shared/prizes.ts';
import { randomStage, MEASURED } from '../../src/stage/index.ts';
import { fixture } from '../sim/fixture.ts';

// a van that needs a fifth more than the stage's gold, and nearly a third more when it is a real one; what the tool has measured comes back afterwards
const was = structuredClone(CAR_PACE), all = (n: number) => MEASURED.map(() => n), glen = MEASURED[0]!, gold = knownMedals(glen)!.gold;
beforeAll(() => { Object.assign(CAR_PACE.off, { errand: all(200), vesper: all(0) }); Object.assign(CAR_PACE.on, { errand: all(300), vesper: all(10) }); }); afterAll(() => { for (const set of ['off', 'on'] as const) { for (const id of CARS) delete CAR_PACE[set][id]; Object.assign(CAR_PACE[set], was[set]); } });
const store = () => { const kept = new Map<string, string>(); return { kept, getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } }; };

test('a slow van has gold of its own, in either setting, and is paid for the difference once', () => {
  const s = store(), m = new CarMedals(() => s); expect(carTimes(glen, 'errand', false)!.gold).toBeCloseTo(gold * 1.2, 6); expect(carTimes(glen, 'errand', true)!.gold).toBeCloseTo(gold * 1.3, 6);
  const drive = (time: number, real: boolean) => { const r = m.finish('errand', glen, time, real)!; return [r.medal, r.best, r.coins]; };
  expect(drive(gold * 2, false)).toEqual(['bronze', 'bronze', CAR_PAY[1]]); expect(drive(gold * 2, false)).toEqual(['bronze', 'bronze', 0]); expect(drive(gold * 1.25, false)).toEqual(['silver', 'silver', CAR_PAY[2] - CAR_PAY[1]]);
  expect(drive(gold * 1.25, true)).toEqual(['gold', 'gold', CAR_PAY[3] - CAR_PAY[2]]); expect(drive(gold * 1.1, false)).toEqual(['gold', 'gold', 0]); expect(drive(gold * 3, false)[0]).toBe('bronze'); expect(m.grade('errand', glen.id)).toBe(3);
  expect(m.count('errand')).toEqual([1, 0, 0]); expect(m.count('vesper')).toEqual([0, 0, 0]); expect(m.grade('vesper', glen.id)).toBe(0); // a medal belongs to the car
  const again = new CarMedals(() => s); expect(again.count('errand')).toEqual([1, 0, 0]); again.reset(); expect(new CarMedals(() => s).count('errand')).toEqual([0, 0, 0]);
});

test('none on random roads, none for a car nobody has measured', () => {
  const m = new CarMedals(store); expect(m.finish('errand', randomStage('some words'), 60, false)).toBeNull(); const pace = CAR_PACE.off.errand; delete CAR_PACE.off.errand; expect(m.finish('errand', glen, 60, false)).toBeNull(); CAR_PACE.off.errand = pace!;
});

test('gold on every road: that car may wear the golden sticker, no other, and for good', () => {
  const s = store(), m = new CarMedals(() => s), golden = MEASURED.map((spec, i) => m.finish('errand', spec, 60, i % 2 > 0)!.golden); expect(golden.indexOf(true)).toBe(MEASURED.length - 1); expect(m.golden('errand')).toBe(true); expect(m.golden('vesper')).toBe(false); expect(m.finish('errand', glen, 60, false)!.golden).toBe(false);
  const book = JSON.parse(s.kept.get('foc.v1.carmedals')!); delete book.cars.errand[glen.id]; s.kept.set('foc.v1.carmedals', JSON.stringify(book)); expect(new CarMedals(() => s).golden('errand')).toBe(true); // as if there were a new road
  const purse = new Purse([], () => null, store, car => m.golden(car)), x = structuredClone(DEFAULTS); x.cars.errand.wrap = x.cars.vesper.wrap = 'gold'; const out = purse.allowed(x); expect([out.cars.errand.wrap, out.cars.vesper.wrap]).toEqual(['gold', 'none']);
});

test('who has driven before finds what the best times were worth, as far as a ghost says in which car, and no coins', () => {
  const contents = new Map<string, string>(), s = { get length() { return contents.size; }, key: (i: number) => [...contents.keys()][i], getItem: (k: string) => contents.get(k) ?? null, removeItem: (k: string) => contents.delete(k), setItem: (k: string, v: string) => { contents.set(k, v); }, clear() {} } as Storage, records = new Records(() => s), { road } = fixture(undefined, undefined, undefined, 100).stage;
  const ghost = (car: CarId) => { const tape = new RunTape(), c = vehicleState(); for (let i = 0; i < 4; i++) tape.push(c, i / 60); return packGhost(tape, road, glen, car); };
  expect(Ghost.carOf(ghost('errand'))).toBe('errand'); for (const bad of [null, '', 'x', '!!!!', 'AAAA']) expect(Ghost.carOf(bad)).toBeNull();
  records.save(glen.id, { best: gold * 1.1, medal: 'silver', splits: [] }, ghost('errand')); records.save(kept(MEASURED[1]!.id, true), { best: 60, medal: 'gold', splits: [] }, ghost('vesper')); records.save(MEASURED[2]!.id, { best: 60, medal: 'gold', splits: [] }, null);
  const m = new CarMedals(() => s, records); expect(m.count('errand')).toEqual([1, 0, 0]); expect(m.count('vesper')).toEqual([1, 0, 0]); expect(contents.has('foc.v1.purse')).toBe(false); m.reset(); expect(new CarMedals(() => s, records).count('errand')).toEqual([0, 0, 0]); // only the first time
});

test('a broken, a foreign and a full store; two windows', () => {
  for (const text of ['{', 'null', '7', '{"cars":7}', '{"cars":{"errand":{"glen-1":[9,-1,"x"]},"ufo":{}},"all":["ufo",3]}']) { const m = new CarMedals(() => ({ getItem: () => text, setItem() { throw new Error('full'); } })); expect(m.count('errand')).toEqual([0, 0, 0]); expect(m.finish('errand', glen, 60, false)!.best).toBe('gold'); }
  const s = store(), a = new CarMedals(() => s), b = new CarMedals(() => s); a.finish('errand', glen, 60, false); expect(b.finish('errand', glen, 60, false)!.coins).toBe(0); b.finish('vesper', glen, 60, false); a.finish('errand', MEASURED[1]!, 60, false); expect(new CarMedals(() => s).count('vesper')).toEqual([1, 0, 0]);
});

test('all of them in gold, on the cars and on the motorbikes of the garage, come to about what the shop costs, and one is worth less than the stage\'s own', () => {
  const shop = [...PRICE.values()].reduce((a, b) => a + b, 0), most = (RALLY_CARS.length + CROSS_CARS.length + BIKES.length) * MEASURED.length * CAR_PAY[3]; expect(most / shop).toBeWithin(0.9, 1.3); expect((most + CLASSES.length * TROPHY_PAY[3]!) / shop).toBeWithin(0.9, 1.3); /* and with a gold trophy in every class of Dust Run */ CAR_PAY.forEach((n, i) => expect(n).toBeLessThan(PAY[i]!));
});

test('a car with a fan has medals of its own like any other, but they pay nothing: it is a prize itself', () => {
  const was = CAR_PACE.off.midge; CAR_PACE.off.midge = all(-200); const m = new CarMedals(store), r = m.finish('midge', glen, gold * 0.7, false)!; if (was) CAR_PACE.off.midge = was; else delete CAR_PACE.off.midge;
  expect(r.medal).toBe('gold'); expect(r.coins).toBe(0); expect(m.count('midge')).toEqual([1, 0, 0]);
});
