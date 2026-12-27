import { expect, test } from 'bun:test';
import { SHED } from '../../src/contracts.ts';
import { Purse } from '../../src/game/purse.ts';
import { DEFAULTS } from '../../src/game/records.ts';
import { Shed } from '../../src/game/shed.ts';
import { STAGES } from '../../src/stage/index.ts';

function shelf() {
  const map = new Map<string, string>(), store = () => ({ getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v); }, removeItem: (k: string) => map.delete(k) });
  return { map, store };
}

test('two windows share the keys, the fence posts and the fastest time of each machine', () => {
  const { map, store } = shelf(), a = new Shed(store), b = new Shed(store);
  expect(SHED.filter(c => a.has(c))).toEqual(['runnerbean']); expect(map.size).toBe(0);
  expect(a.deed('knocks', 26)).toBeNull(); expect(b.deed('knocks', 3)).toBeNull();
  expect(a.deed('knocks')).toBe('fishtank'); expect(b.deed('knocks')).toBeNull();
  expect(b.open('potato')).toBe(true); expect(a.deed('tipped')).toBe('royal');
  expect(a.fresh).toEqual(['fishtank', 'royal']); expect(b.fresh).toEqual([]);
  expect(b.best('potato', 'glen-1', 82)).toBeNull(); expect(a.best('potato', 'glen-1', 90)).toBe(82);
  expect(a.best('royal', 'glen-1', 54)).toBeNull(); expect(b.best('potato', 'glen-2', 123)).toBeNull();
  const c = new Shed(store); expect(c.best('potato', 'glen-1')).toBe(82); expect(c.best('royal', 'glen-1')).toBe(54);
  expect(SHED.filter(id => c.has(id))).toEqual(['runnerbean', 'royal', 'potato', 'fishtank']);
  expect(c.open('all')).toBe(true); expect(a.open('all')).toBe(false);
  expect(SHED.every(id => a.has(id))).toBe(true); expect([...map.keys()]).toEqual(['foc.v1.shed']);
  b.reset(); a.deed('nap'); expect(SHED.filter(id => a.has(id))).toEqual(['runnerbean', 'potato']);
});

test('a torn book, a book from the future and a browser that keeps nothing', () => {
  const { map, store } = shelf();
  for (const text of ['{', '5', 'null', '{"v":2,"cars":["potato"],"knocks":30,"splashes":0,"times":{}}', '{"v":1,"cars":["potato"],"knocks":30,"splashes":0,"times":{"bad":"oops"}}']) {
    map.set('foc.v1.shed', text); const s = new Shed(store); expect(SHED.filter(c => s.has(c))).toEqual(['runnerbean']);
  }
  const s = new Shed(() => { throw new Error('blocked'); }); s.deed('splashes', 5); s.open('royal'); s.count('tip'); s.begin();
  expect(s.has('puddle')).toBe(true); expect(s.has('royal')).toBe(true); expect(s.fresh).toEqual([]); expect(s.count('tip')).toBe(1); s.reset(); expect(s.has('royal')).toBe(false);
});

test('the table lends them, the shop cannot sell them or put parts on them', () => {
  const { store } = shelf(), shed = new Shed(store), purse = new Purse(STAGES, () => null, store, undefined, undefined, shed);
  const s = structuredClone(DEFAULTS); s.car = 'tarn'; const there = purse.borrow(s);
  for (const id of SHED) expect(purse.has(`car:${id}`)).toBe(true);
  there.car = 'potato'; expect(purse.handBack(there, false).car).toBe('tarn'); expect(purse.buy('car:potato')).toBe(false);
  s.car = 'potato'; s.cars.potato.fit = { tyres: 'snow', engine: 3, springs: 1, gears: 1 };
  expect(purse.allowed(s).car).toBe('vesper'); shed.open('potato'); expect(purse.allowed(s).car).toBe('potato'); expect(purse.allowed(s).cars.potato.fit).toEqual(DEFAULTS.cars.potato.fit);
});
