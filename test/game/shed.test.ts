import { expect, test } from 'bun:test';
import { Hit, SHED, type ShedCar, type SimEvent } from '../../src/contracts.ts';
import { Purse } from '../../src/game/purse.ts';
import { DEFAULTS, Records } from '../../src/game/records.ts';
import { neutral } from '../../src/game/input.ts';
import { Shed } from '../../src/game/shed.ts';
import { STAGES } from '../../src/stage/index.ts';

function shelf() {
  const map = new Map<string, string>(), store = () => ({ getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v); }, removeItem: (k: string) => map.delete(k) });
  return { map, store };
}

test('an older save keeps every key and time and leaves only the newer machines covered', () => {
  const { map, store } = shelf(), old: ShedCar[] = ['royal', 'potato', 'fishtank', 'puddle', 'margherita', 'sidekick'];
  const text = JSON.stringify({ v: 1, cars: old, last: 'vesper', tried: ['royal'], knocks: 30, splashes: 5, times: { 'royal:glen-1': 74 } });
  map.set('foc.v1.shed', text);
  const a = new Shed(store);
  expect(SHED.filter(id => !a.has(id))).toEqual(SHED.filter(id => id !== 'runnerbean' && !old.includes(id))); expect(a.tried('royal')).toBe(true);
  expect(map.get('foc.v1.shed')).toBe(text); expect(a.open('all')).toBe(true);
  expect(JSON.parse(map.get('foc.v1.shed')!).times).toEqual({ 'royal:glen-1': 74 });
  expect(new Shed(store).has('piggyback')).toBe(true);
});

test('toots last one run and never go into storage as unfinished business', () => {
  const { map, store } = shelf(), a = new Shed(store);
  expect(a.deed('toots', 9)).toBeNull(); expect(map.size).toBe(0);
  a.begin(); expect(a.deed('toots')).toBeNull(); expect(a.deed('toots', 9)).toBe('piggyback');
  expect(new Shed(store).has('piggyback')).toBe(true);
});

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

test('two windows writing on the same tick keep both machines and the quicker time, but a wipe really wipes both', () => {
  const { map, store } = shelf(), key = 'foc.v1.shed', a = new Shed(store), b = new Shed(store);
  a.open('potato'); a.used('potato'); a.best('runnerbean', 'glen-1', 31);
  map.clear(); // the second window had not seen the first write
  b.open('royal'); b.best('runnerbean', 'glen-1', 49);
  a.look({ key, newValue: map.get(key)! }); b.look();
  expect(b.has('potato') && b.tried('potato') && a.has('royal')).toBe(true);
  expect(b.best('runnerbean', 'glen-1')).toBe(31);
  b.reset(); b.open('fishtank'); a.look({ key, newValue: null });
  expect(a.has('potato') || a.has('royal')).toBe(false); expect(a.has('fishtank')).toBe(true);
});

test('even when space runs out the shed leaves every random ghost in place', () => {
  const { map, store } = shelf(), ghost = 'foc.v1.ghost.random-storm';
  map.set(ghost, 'an old run');
  const full = () => ({ ...store(), clear: () => map.clear(), get length() { return map.size; }, key: (i: number) => [...map.keys()][i], setItem: () => { throw new Error('full'); } });
  const shed = new Shed(full); shed.open('potato'); shed.best('potato', 'random-storm', 1);
  new Records(full).saveSettings({ ...DEFAULTS, car: 'potato' });
  expect(shed.has('potato')).toBe(true); expect(shed.best('potato', 'random-storm')).toBe(1);
  expect([...map.entries()]).toEqual([[ghost, 'an old run']]);
});

test('a torn book, a book from the future and a browser that keeps nothing', () => {
  const { map, store } = shelf();
  for (const text of ['{', '5', 'null', '{"v":2,"cars":["potato"],"knocks":30,"splashes":0,"times":{}}', '{"v":1,"cars":["potato"],"knocks":30,"splashes":0,"times":{"bad":"oops"}}']) {
    map.set('foc.v1.shed', text); const s = new Shed(store); expect(SHED.filter(c => s.has(c))).toEqual(['runnerbean']);
  }
  const s = new Shed(() => { throw new Error('blocked'); }); s.deed('splashes', 5); s.open('royal'); s.count('tip'); s.begin();
  expect(s.has('puddle')).toBe(true); expect(s.has('royal')).toBe(true); expect(s.fresh).toEqual([]); expect(s.count('tip')).toBe(1); s.reset(); expect(s.has('royal')).toBe(false);
});

test('the driver must do nothing for ten seconds in a row', () => {
  const s = new Shed(shelf().store);
  for (const hands of [{ ...neutral, steer: 1 }, { ...neutral, throttle: 1 }, { ...neutral, aero: true }]) {
    expect(s.rest(9, true, neutral)).toBeNull(); s.rest(.1, true, hands);
  }
  s.rest(9, true, neutral); s.rest(.1, false, neutral); s.rest(9, true, neutral); s.moved();
  for (let i = 0; i < 1199; i++) expect(s.rest(1 / 120, true, neutral)).toBeNull();
  expect(s.rest(1 / 120, true, neutral)).toBe('potato'); expect(s.rest(10, true, neutral)).toBeNull();
});

test('the water in one ford counts once, and hard things stay standing', () => {
  const s = new Shed(shelf().store), splash: SimEvent = { type: 'splash', size: .5, pos: [0, 0, 0] };
  for (let i = 0; i < 10; i++) s.event('vesper', splash, i * .22);
  expect(s.splashes).toBe(1);
  for (let i = 0; i < 4; i++) s.event('vesper', splash, 3 + i);
  expect(s.has('puddle')).toBe(true);
  for (let i = 0; i < 6; i++) for (const kind of [Hit.Post, Hit.Pole, Hit.Fence, Hit.Bush, Hit.Bale, -1] as const)
    s.event('vesper', { type: 'impact', kind, pos: [0, 0, 0], normal: [0, 0, 1], speed: 4 }, 10);
  expect(s.has('fishtank')).toBe(true); expect(s.counts.get('knocks')).toBe(30);
  const tip: SimEvent = { type: 'trick', what: 'tipped', size: 1, pos: [0, 0, 0] };
  expect(s.event('vesper', tip, 20)).toBeNull(); expect(s.event('runnerbean', tip, 21)).toBe('royal');
  s.begin(); s.event('royal', { ...tip, what: 'tip' }, 1); expect([...s.counts]).toEqual([['tip', 1]]);
});

test('the table lends them, the shop cannot sell them or put parts on them', () => {
  const { store } = shelf(), shed = new Shed(store), purse = new Purse(STAGES, () => null, store, undefined, undefined, shed);
  const s = structuredClone(DEFAULTS); s.car = 'tarn'; const there = purse.borrow(s);
  for (const id of SHED) expect(purse.has(`car:${id}`)).toBe(true);
  there.car = 'potato'; expect(purse.handBack(there, false).car).toBe('tarn'); expect(purse.buy('car:potato')).toBe(false);
  s.car = 'potato'; s.cars.potato.fit = { tyres: 'snow', engine: 3, springs: 1, gears: 1 };
  expect(purse.allowed(s).car).toBe('vesper'); shed.open('potato'); expect(purse.allowed(s).car).toBe('potato'); expect(purse.allowed(s).cars.potato.fit).toEqual(DEFAULTS.cars.potato.fit);
});

test('a fall uncovers the Conker and a landed stunt the Mousetrap, on a motorbike only and only once', () => {
  const { store } = shelf(), a = new Shed(store), did = (what: 'fall' | 'bravo'): SimEvent => ({ type: 'trick', what, pos: [0, 0, 0], size: 1 });
  for (const car of ['potato', 'fishtank', 'vesper', 'sidekick'] as const) for (const what of ['fall', 'bravo'] as const) expect(a.event(car, did(what), 1), car + ' ' + what).toBeNull();
  expect(a.event('margherita', did('bravo'), 2)).toBeNull();
  expect(a.event('margherita', did('fall'), 3)).toBe('conker'); expect(a.event('puddle', did('fall'), 4)).toBeNull();
  expect(a.event('puddle', did('bravo'), 5)).toBe('mousetrap'); expect(a.event('puddle', did('bravo'), 6)).toBeNull(); expect(a.fresh).toEqual(['conker', 'mousetrap']);
});
