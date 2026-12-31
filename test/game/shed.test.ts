import { expect, test } from 'bun:test';
import { vehicleState } from '../../src/game/pose.ts';
import { MONSTERS } from '../../src/shared/monsters.ts';
import { ALL_CARS, BIKES, CARS, DEALER_ONLY, DRAGSTERS, HOUSE_CARS, Hit, SHED, Surface, TRUCKS, liveryOf, type ShedCar, type SimEvent } from '../../src/contracts.ts';
import { Purse } from '../../src/game/purse.ts';
import { DEFAULTS, Records } from '../../src/game/records.ts';
import { neutral } from '../../src/game/input.ts';
import { Shed } from '../../src/game/shed.ts';
import { STAGES } from '../../src/stage/index.ts';

test('the original house and full lists still come first, with Second Wind in its place', () => {
  const old = ['runnerbean', 'royal', 'potato', 'fishtank', 'puddle', 'margherita', 'longweekend', 'fullenglish', 'boilwash', 'kettle', 'sidekick', 'piggyback', 'dafter', 'marketday', 'greatgrandad', 'centopiedi', 'soupkitchen', 'secondwind'] as const, later = ['soletrader', 'collie', 'buspass'] as const;
  expect(Array.from(ALL_CARS)).toEqual([...CARS, ...DEALER_ONLY, ...old, ...BIKES, ...TRUCKS, ...later, ...MONSTERS, ...DRAGSTERS]);
  expect(HOUSE_CARS).toEqual([...CARS, ...BIKES, ...old, ...TRUCKS, ...later, ...MONSTERS]);
});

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

test('once right round counts, but not just a hairpin', () => {
  const s = new Shed(shelf().store);
  const round = (angle: number, rate: number) => { s.begin(); let got = null; for (let t = 0; t < angle / Math.abs(rate) && !got; t += 1 / 60) got = s.turned(rate / 60, 1 / 60); return got; };
  expect(round(3.5, 2.6)).toBeNull(); expect(round(30, 1.2)).toBeNull(); expect(round(6.1, -4)).toBe('boilwash'); expect(round(9, 5)).toBeNull();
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

test('where no keys are found the results still tell the tricks and what went over', () => {
  const s = new Shed(shelf().store);
  for (const kind of [Hit.Fence, Hit.Bale, Hit.Rock, -1] as const) s.tally({ type: 'impact', kind, pos: [0, 0, 0], normal: [0, 0, 1], speed: 4 });
  s.tally({ type: 'trick', what: 'tipped', size: 1, pos: [0, 0, 0] }); s.tally({ type: 'splash', size: .5, pos: [0, 0, 0] });
  expect([...s.counts]).toEqual([['knocks', 2], ['tipped', 1]]);
  expect([s.knocks, s.splashes, s.has('royal'), s.has('fishtank')]).toEqual([0, 0, false, false]);
});

test('the table lends them, the shop cannot sell them or put parts on them', () => {
  const { store } = shelf(), shed = new Shed(store), purse = new Purse(STAGES, () => null, store, undefined, undefined, shed);
  const s = structuredClone(DEFAULTS); s.car = 'tarn'; const there = purse.borrow(s);
  for (const id of SHED) expect(purse.has(`car:${id}`)).toBe(true);
  there.car = 'potato'; expect(purse.handBack(there, false).car).toBe('tarn'); expect(purse.buy('car:potato')).toBe(false);
  s.car = 'potato'; s.cars.potato.fit = { tyres: 'snow', engine: 3, springs: 1, gears: 1 };
  expect(purse.allowed(s).car).toBe('vesper'); shed.open('potato'); expect(purse.allowed(s).car).toBe('potato'); expect(purse.allowed(s).cars.potato.fit).toEqual(DEFAULTS.cars.potato.fit);
});

test('a motorbike found in the shed before it moved is its owner’s in the garage, with its times, and the rest of the shed stays as it was', () => {
  const { map, store } = shelf(), text = JSON.stringify({ v: 1, cars: ['royal', 'conker', 'potato', 'mousetrap'], last: 'tarn', tried: ['mousetrap', 'royal'], knocks: 12, splashes: 3, times: { 'royal/glen-1': 74, 'conker/glen-1': 131.5, 'mousetrap/terra-1': 118 } });
  map.set('foc.v1.shed', text); const shed = new Shed(store), purse = new Purse(STAGES, () => null, store, undefined, undefined, shed);
  expect(SHED.filter(id => shed.has(id))).toEqual(['runnerbean', 'royal', 'potato']); expect([shed.last, shed.knocks, shed.splashes, shed.tried('royal')]).toEqual(['tarn', 12, 3, true]);
  expect(BIKES.filter(id => purse.owns(`car:${id}`))).toEqual(['conker', 'mousetrap']); expect(BIKES.filter(id => new Purse(STAGES, () => null, shelf().store, undefined, undefined, new Shed(shelf().store)).owns(`car:${id}`))).toEqual(['conker'] /* everybody has that one */); expect([shed.best('conker', 'glen-1'), shed.best('mousetrap', 'terra-1')]).toEqual([131.5, 118]);
  expect(map.get('foc.v1.shed')).toBe(text);
  // nobody pays for it twice, it can be driven, and its book goes on
  const coins = purse.coins; expect(purse.buy('car:mousetrap')).toBe(true); expect(purse.coins).toBe(coins); const s = structuredClone(DEFAULTS); s.car = 'mousetrap'; expect(purse.allowed(s).car).toBe('mousetrap'); s.car = 'billycan'; expect(purse.allowed(s).car).toBe('vesper');
  shed.open('fishtank'); shed.best('conker', 'glen-1', 129); const kept = JSON.parse(map.get('foc.v1.shed')!); expect(kept.cars).toEqual(['royal', 'conker', 'potato', 'mousetrap', 'fishtank']); expect(kept.times).toEqual({ 'royal/glen-1': 74, 'conker/glen-1': 129, 'mousetrap/terra-1': 118 });
  expect(new Shed(store).had('mousetrap')).toBe(true); shed.reset(); expect(new Shed(store).had('conker')).toBe(false);
});

test('a machine this version has never heard of stays in the book, and nonsense still means a new one', () => {
  const { map, store } = shelf(); map.set('foc.v1.shed', JSON.stringify({ v: 1, cars: ['potato', 'hovercraft'], knocks: 1, splashes: 0, times: {} })); const a = new Shed(store);
  expect(a.has('potato')).toBe(true); a.open('royal'); expect(JSON.parse(map.get('foc.v1.shed')!).cars).toEqual(['potato', 'hovercraft', 'royal']);
  for (const cars of [[7], [null], ['<b>']]) { map.set('foc.v1.shed', JSON.stringify({ v: 1, cars, knocks: 0, splashes: 0, times: {} })); expect(new Shed(store).has('potato')).toBe(false); }
});

test('ten seconds rolling in one go opens the push bike without losing a newer key', () => {
  const { map, store } = shelf(), key = 'foc.v1.shed';
  const before = JSON.stringify({ v: 1, cars: ['future', 'royal'], tried: ['future'], last: 'tomorrow', knocks: 3, splashes: 1, times: { 'future:glen-1': 82 } });
  map.set(key, before);
  const s = new Shed(store);
  expect(s.last).toBe('vesper'); expect(s.has('royal')).toBe(true);
  expect(s.coast(9, true)).toBeNull(); s.coast(.1, false);
  expect(s.coast(9, true)).toBeNull(); s.moved();
  expect(s.coast(9, true)).toBeNull(); s.begin();
  for (let n = 0; n < 599; n++) expect(s.coast(1 / 60, true)).toBeNull();
  expect(map.get(key)).toBe(before); expect(s.coast(1 / 60, true)).toBe('secondwind');
  expect(s.coast(10, true)).toBeNull();
  expect(JSON.parse(map.get(key)!)).toEqual({ ...JSON.parse(before), cars: ['future', 'royal', 'secondwind'] });
  expect(s.deed('both')).toBe('soletrader');
  expect(JSON.parse(map.get(key)!)).toEqual({ ...JSON.parse(before), cars: ['future', 'royal', 'secondwind', 'soletrader'] });
});

test('the dog comes after five metres backwards, with every wheel on the grass in the same run', () => {
  const s = new Shed(shelf().store), car = vehicleState();
  for (const w of car.wheels) { w.contact = true; w.surface = Surface.Grass; }
  car.gear = 1; expect(s.drove(car, 5, 1)).toBeNull();
  car.gear = -1; car.wheels[0].contact = false; expect(s.drove(car, 5, 1)).toBeNull();
  car.wheels[0].contact = true; expect(s.drove(car, 4, 1)).toBeNull();
  s.begin(); expect(s.drove(car, 2, 1)).toBeNull(); expect(s.drove(car, 3, 1)).toBe('collie');
});

test('being put back on the road is not a bus stop', () => {
  const s = new Shed(shelf().store), car = vehicleState(), step = (speed: number) => s.drove(car, speed, 1 / 60);
  for (const w of car.wheels) w.contact = true;
  car.gear = 1;
  step(10); step(0); step(10); s.moved(); expect(step(0)).toBeNull();
  step(10); expect(step(0)).toBe('buspass');
});

test('two bus stops in a run with a proper drive in between', () => {
  const s = new Shed(shelf().store), car = vehicleState(), step = (speed: number) => s.drove(car, speed, 1 / 60);
  for (const w of car.wheels) w.contact = true;
  car.gear = 1;
  step(10); step(0); s.begin();
  step(10); expect(step(0)).toBeNull();
  step(1); expect(step(0)).toBeNull(); expect(step(0)).toBeNull();
  step(10); expect(step(0)).toBe('buspass');
});

test('each truck has a deed. A bale can give two keys at once and a bouncy landing still counts once', () => {
  const { store } = shelf(), s = new Shed(store), car = vehicleState();
  s.deed('knocks', 29);
  s.event('tarn', { type: 'impact', kind: Hit.Bale, speed: 6, pos: [0, 0, 0], normal: [0, 0, -1] }, 0);
  expect(s.fresh).toEqual(['fishtank', 'stilts']);
  const land = (t: number) => s.event('tarn', { type: 'land', speed: 4.5 }, t);
  land(1); land(2); s.begin(); land(2); land(2.4); land(2.75); land(3.96);
  expect(s.has('pogo')).toBeFalse(); expect(land(5)).toBe('pogo');
  car.gear = 5; expect(s.drove(car, 35, .01)).toBeNull(); car.gear++;
  expect(s.drove(car, 35, .01)).toBe('sixpence');
  const again = new Shed(store); expect(MONSTERS.every(id => again.has(id))).toBeTrue();
});

test('a frame keeps its own body. Earlier saves get three pickups. Newer names survive a save', () => {
  const { map, store } = shelf(), records = new Records(() => ({ ...store(), clear: () => map.clear(), length: map.size, key: () => null }));
  map.set('foc.v1.settings', JSON.stringify({ car: 'tarn', cars: { tarn: { body: 'overbite', paint: { primary: '#112233' } } } }));
  const s = records.settings(); expect(MONSTERS.map(id => s.cars[id].body)).toEqual(['pickup', 'pickup', 'pickup']);
  expect(liveryOf(s).body).toBeUndefined(); expect(s.cars.tarn.paint.primary).toBe('#112233');
  s.cars.stilts.body = 'triple'; s.cars.pogo.body = 'overbite'; s.cars.sixpence.body = 'fromtomorrow';
  records.saveSettings(s);
  expect(MONSTERS.map(id => liveryOf(records.settings(), id).body)).toEqual(['triple', 'overbite', 'fromtomorrow']);
  s.cars.pogo.body = '../bad'; records.saveSettings(s); expect(liveryOf(records.settings(), 'pogo').body).toBe('pickup');
  map.set('foc.v1.shed', JSON.stringify({ v: 1, cars: ['fromtomorrow', 'pogo'], tried: ['fromtomorrow'], knocks: 8, splashes: 1, times: { 'fromtomorrow:glen-1': 70 } }));
  const shed = new Shed(store); expect(shed.has('pogo')).toBeTrue(); shed.open('stilts');
  const saved = JSON.parse(map.get('foc.v1.shed')!);
  expect(saved.cars).toContain('fromtomorrow'); expect(saved.tried).toContain('fromtomorrow'); expect(saved.times['fromtomorrow:glen-1']).toBe(70);
});

const key = 'foc.v1.shed', cash = 'foc.v1.purse';

test('roses travel with the shed, one per frame and body, even from two simultaneous writes', () => {
  const { map, store } = shelf(), a = new Shed(store), b = new Shed(store);
  a.open('pogo'); a.best('pogo', 'jarvi-1', 100); const first = map.get(key)!;
  expect(a.roses).toBe(0); expect(a.cheatRose()).toBeFalse();
  expect(a.catchRose('pogo', 'pickup')).toBe(1);
  map.set(key, first); // the other window read before the first write landed
  expect(b.catchRose('pogo', 'lordcone')).toBe(1);
  a.look({ key, newValue: map.get(key)! }); b.look();
  expect(a.roses).toBe(2); expect(b.roses).toBe(2);
  expect(b.catchRose('pogo', 'pickup')).toBe('again');
  expect(a.catchRose('sixpence', 'pickup')).toBe(3);
  expect(new Shed(store).pending).toBeTrue();
  b.uncover(); expect(a.look()).toBeTrue(); expect(a.pending).toBeFalse();
  expect(b.best('pogo', 'jarvi-1')).toBe(100);
  // The old reader recognises every key and every time.
  const saved = JSON.parse(map.get(key)!); delete saved.roses;
  expect(JSON.stringify(saved)).toBe(first);
  b.reset(); b.open('potato'); a.look({ key, newValue: null });
  expect(a.roses).toBe(0); expect(a.won).toBeFalse(); expect(a.has('pogo')).toBeFalse();
});

test('a future truck stays in the book and a damaged flower cannot cost a key', () => {
  const { map, store } = shelf(), a = new Shed(store);
  a.open('potato'); a.catchRose('pogo', 'pickup');
  const saved = JSON.parse(map.get(key)!); saved.roses.trucks.push('newframe/body2', 'pogo/pickup', 12, 'bad'); saved.future = 71;
  map.set(key, JSON.stringify(saved));
  const b = new Shed(store); expect(b.roses).toBe(2); expect(b.has('potato')).toBeTrue();
  b.open('stilts'); expect(JSON.parse(map.get(key)!).future).toBe(71);
  saved.roses = 'gone'; map.set(key, JSON.stringify(saved));
  const c = new Shed(store); expect(c.has('potato')).toBeTrue(); expect(c.roses).toBe(0);
  c.trying = true; c.catchRose('stilts', 'pickup'); expect(c.roses).toBe(0); expect(c.cheatRose()).toBeFalse();
});

test('the third flower buys nothing, opens both doors and waits through a closed page', () => {
  const { map, store } = shelf(), a = new Shed(store);
  const purse = (shed: Shed) => new Purse(STAGES, () => null, store, undefined, undefined, shed);
  const p = purse(a), coins = p.coins;
  expect(p.owns('car:moonster')).toBeFalse();
  for (const body of ['pickup', 'lordcone', 'overbite']) a.catchRose('pogo', body);
  p.roses();
  expect(p.owns('car:moonster')).toBeTrue(); expect(a.has('stilts')).toBeTrue();
  expect(p.coins).toBe(coins); expect(p.fresh).toEqual([]); expect(a.pending).toBeTrue();
  map.delete(cash); // closed between the two writes
  const b = new Shed(store); expect(purse(b).owns('car:moonster')).toBeTrue();
  expect(b.pending).toBeTrue(); b.uncover(); expect(new Shed(store).pending).toBeFalse();
  p.reset(); a.reset(); const empty = new Shed(store);
  expect(purse(empty).owns('car:moonster')).toBeFalse(); expect(empty.roses).toBe(0);
});

test('a key from the old cup is enough. Cheat works only after the first flower', () => {
  const { store, map } = shelf(), a = new Shed(store);
  const purse = () => new Purse(STAGES, () => null, store, undefined, undefined, a);
  map.set(cash, JSON.stringify({ coins: 25, things: ['car:moonster'] }));
  const p = purse();
  expect(p.owns('car:moonster')).toBeTrue(); expect(a.has('stilts')).toBeTrue();
  expect(a.roses).toBe(0); expect(a.pending).toBeFalse();
  p.reset(); a.reset(); expect(a.cheatRose()).toBeFalse();
  a.catchRose('sixpence', 'pickup'); expect(a.cheatRose()).toBeTrue();
  expect(purse().owns('car:moonster')).toBeTrue(); expect(a.pending).toBeTrue();
  a.uncover(); expect(a.cheatRose()).toBeFalse(); expect(a.pending).toBeFalse();
});
