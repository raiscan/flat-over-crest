/** Roads and names go over the line as numbers: nobody can put words of their own on somebody else's screen. */
import { afterAll, beforeEach, expect, test } from 'bun:test';
import { CAR_SPEC, RANDOM } from '../../src/contracts.ts';
import { roadOf, specOf } from '../../src/net/atlas.ts';
import { ROADS, properRoad } from '../../src/net/road.ts';
import { NAMES, keepName, myName, nameOf, rollName } from '../../src/shared/names.ts';
import { STAGES, otherWay, randomStage } from '../../src/stage/stages.ts';

const before = globalThis.localStorage, kept = new Map<string, string>();
beforeEach(() => { kept.clear(); (globalThis as { localStorage: unknown }).localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } }; });
afterAll(() => { (globalThis as { localStorage: unknown }).localStorage = before; });
/** as it comes out at the other end */
const over = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

test('every rally road travels, both ways', () => {
  expect(ROADS).toBe(STAGES.length);
  for (const s of STAGES) for (const way of [s, otherWay(s)]) { const road = over(roadOf(way)); expect(properRoad(road)).toBe(true); expect(specOf(road)).toEqual(way); }
});

test('a random road is the same on the other computer, wherever its place came from', () => {
  for (let i = 0; i < 20; i++) for (const place of [undefined, ...RANDOM]) for (const [length, difficulty] of [[undefined, undefined], [12000, 0.9]] as const) {
    const s = randomStage(`words ${i}`, place, length, difficulty), road = over(roadOf(s)); expect(properRoad(road)).toBe(true); expect(specOf(road)).toEqual(s);
  }
});

test('random roads are still the ones they were', () => {
  expect(randomStage('muddy fox 12')).toEqual({ id: 'random-outback-1924335261', name: 'Snappy Tank', place: 'outback', look: 'outback_low', seed: 1924335261, length: 2900, difficulty: 0.7 });
  expect(randomStage('brave owl 44', 'col')).toEqual({ id: 'random-col-3919892909', name: 'Col du Vieux Pont', place: 'col', look: 'col_storm', seed: 3919892909, length: 3800, difficulty: 0.5 });
  expect(randomStage('Wet crest 31 ', 'outback', 8000, 0.5)).toEqual({ id: 'random-outback-3742134675', name: 'Wobbly Tank', place: 'outback', look: 'outback_low', seed: 3742134675, length: 8000, difficulty: 0.5 });
});

test('nothing else is a road', () => {
  const dice = { seed: 5, place: null, length: 3000, difficulty: 0.5 }; expect(properRoad(dice)).toBe(true); expect(properRoad({ ...dice, place: 'glen' })).toBe(true);
  for (const x of [null, 7, 'glen-1', [], {}, { stage: 23, back: false }, { stage: -1, back: false }, { stage: 0.5, back: false }, { stage: 0 }, { stage: 0, back: 1 }, { stage: 0, back: false, name: 'words' },
    { ...dice, length: 1999 }, { ...dice, length: 12001 }, { ...dice, length: 3000.5 }, { ...dice, difficulty: 1.1 }, { ...dice, difficulty: NaN }, { ...dice, seed: -1 }, { ...dice, seed: 2 ** 32 }, { ...dice, place: 'island' }, { ...dice, place: 'nowhere' }, { ...dice, place: undefined }, { ...dice, name: 'words' }, { ...dice, stage: 1, back: false }]) expect(properRoad(x)).toBe(false);
  expect(() => roadOf({ ...STAGES[0]!, id: 'somewhere' })).toThrow();
});

test('names are two easy words, and no car is called that', () => {
  const all = Array.from({ length: NAMES }, (_, i) => nameOf(i)); expect(NAMES).toBe(1600); expect(new Set(all).size).toBe(NAMES);
  for (const name of all) { expect(name).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+$/); expect(name.length).toBeLessThanOrEqual(18); }
  const cars = new Set(Object.values(CAR_SPEC).map(c => c.name.toLowerCase())); for (const word of new Set(all.flatMap(n => n.split(' ')))) expect(cars.has(word.toLowerCase())).toBe(false);
  for (let i = 0; i < 300; i++) { const n = rollName(i); expect(n).not.toBe(i); expect(Number.isInteger(n) && n >= 0 && n < NAMES).toBe(true); }
});

test('one keeps one\u2019s name, and a broken one is rolled anew', () => {
  const mine = myName(); expect(myName()).toBe(mine); expect(kept.get('foc.v1.name')).toBe(String(mine)); keepName(77); expect(myName()).toBe(77);
  for (const bad of ['1600', '-1', '3.5', 'Rude Word', '']) { kept.set('foc.v1.name', bad); const n = myName(); expect(Number.isInteger(n) && n >= 0 && n < NAMES).toBe(true); expect(kept.get('foc.v1.name')).toBe(String(n)); }
  (globalThis as { localStorage: unknown }).localStorage = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } }; expect(nameOf(myName())).toMatch(/ /);
});
