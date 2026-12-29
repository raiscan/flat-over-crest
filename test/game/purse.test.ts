import { describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { BIKES, CARS, CAR_SPEC, FIRST, METAL_PAINT, OPEN, type CarId, type PlaceId } from '../../src/contracts';
import { Purse } from '../../src/game/purse';
import { DEFAULTS, Records, kept } from '../../src/game/records';
import { CIRCUIT_PRIZE, CUPS, CUP_PAY, GIFT, PAY, PRICE, PRIZE, ROW, SECRET, START, WON, cupOf, secrets, slowness, sold, type Thing } from '../../src/shared/prizes';
import { STAGES } from '../../src/stage/stages';
import type { Medal } from '../../src/ui/types';

const shelf = () => { const kept = new Map<string, string>(); return { kept, storage: () => ({ getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } }) as unknown as Storage }; };
/** a whole store with so much room */
const store = (room = Infinity) => {
  const map = new Map<string, string>(), size = () => [...map].reduce((n, [k, v]) => n + k.length + v.length, 0);
  const storage = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { const old = map.get(k); map.delete(k); if (size() + k.length + v.length > room) { if (old !== undefined) map.set(k, old); throw new Error('full'); } map.set(k, v); }, removeItem: (k: string) => { map.delete(k); }, key: (i: number) => [...map.keys()][i] ?? null, get length() { return map.size; }, clear() { map.clear(); } } as Storage;
  return { storage, size };
};
/** a player with these medals, and what is in the browser of theirs */
const player = (medals: Record<string, Medal> = {}, at = shelf()) => ({ medals, at, purse: new Purse(STAGES, id => medals[id], at.storage) });
const all = (place: PlaceId, medal: Medal) => Object.fromEntries(STAGES.filter(s => s.place === place).map(s => [s.id, medal]));
/** as if every car were built already, or one of them were not */
const soon = async (cars: readonly CarId[], fn: () => void | Promise<void>) => {
  const before = CARS.map(id => CAR_SPEC[id].soon); CARS.forEach(id => { CAR_SPEC[id].soon = cars.includes(id) || undefined; });
  try { await fn(); } finally { CARS.forEach((id, i) => { CAR_SPEC[id].soon = before[i]; }); }
};

describe('coins and cups', () => {
  test('there is one present a Christmas, and it waits until Twelfth Night', () => {
    const p = player(), eve = new Date(2026, 11, 24), later = new Date(2027, 0, 6, 23), had = p.purse.coins;
    for (const none of [new Date(2026, 11, 23, 23), new Date(2027, 0, 7), new Date(2027, 6, 1)]) { expect(p.purse.gift(none)).toBe(0); expect(p.purse.unwrapGift(none)).toBe(0); }
    expect(p.purse.gift(eve)).toBe(GIFT); expect(p.purse.gift(later)).toBe(GIFT); expect(p.purse.coins).toBe(had);
    expect(p.purse.unwrapGift(later)).toBe(GIFT); expect(p.purse.coins).toBe(had + GIFT); expect(p.purse.gift(eve)).toBe(0); expect(p.purse.unwrapGift(eve)).toBe(0);
    const again = player({}, p.at); expect(again.purse.coins).toBe(had + GIFT); expect(again.purse.gift(later)).toBe(0); expect(again.purse.gift(new Date(2027, 11, 25))).toBe(GIFT);
  });
  test('coins for the asking are to be had only where new things are tried first', async () => {
    expect(player().purse.lend).toBeUndefined(); expect(player().purse.spoil).toBeUndefined();
    // what the upload does to that page: another name for everything it keeps
    const dir = mkdtempSync(join(tmpdir(), 'purse-')), text = (await Bun.file('src/game/purse.ts').text()).replaceAll('foc.v1', 'foc.preview1').replaceAll("'../", `'${resolve('src').replaceAll('\\', '/')}/`);
    try { await Bun.write(join(dir, 'purse.ts'), text); const { Purse: Trying } = await import(join(dir, 'purse.ts')) as { Purse: typeof Purse }, at = shelf(), p = new Trying(STAGES, () => null, at.storage), had = p.coins; p.lend!(); p.lend!(); expect(p.coins).toBe(had + 200); expect([...at.kept.keys()]).toEqual(['foc.preview1.purse']); expect(new Trying(STAGES, () => null, at.storage).coins).toBe(had + 200);
      const secret: CarId[] = [...CARS.filter(id => WON.has(`car:${id}`)), 'six']; expect(secret.length).toBe(5); expect(secret.some(id => p.owns(`car:${id}`))).toBe(false); p.spoil!(); p.spoil!(); for (const q of [p, new Trying(STAGES, () => null, at.storage)]) { expect(secret.every(id => q.owns(`car:${id}`))).toBe(true); expect(q.fresh).toEqual(secret); expect(q.coins).toBe(had + 200); } } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  test('four cars belong to everybody, every other one comes with a cup', () => {
    const { purse } = player();
    expect(purse.coins).toBe(START);
    for (const id of ['vesper', 'tarn', 'trophee', 'dorata'] as const) { expect(purse.has(`car:${id}`)).toBe(true); expect(cupOf(id)).toBeNull(); }
    const cars = Object.entries(PRIZE); for (const [cup, car] of cars) { expect(purse.has(`car:${car}`)).toBe(false); expect(cupOf(car) as string).toBe(cup); }
    expect(cars.map(([cup]) => cup)).toEqual([...FIRST, 'all']); expect(new Set(cars.map(([, car]) => car)).size).toBe(cars.length); expect(CUPS).toEqual([...OPEN, 'all']);
  });
  test('every finish pays, a medal more, a new best time one on top', () => {
    const { purse, medals } = player();
    expect(purse.finish(null, true)).toEqual({ run: PAY[0], best: 1, cups: [] }); expect(purse.coins).toBe(START + 2);
    medals['glen-1'] = 'gold'; expect(purse.finish('gold', false)).toEqual({ run: 5, best: 0, cups: [] }); expect(purse.coins).toBe(START + 7);
  });
  test('a medal on both stages wins the cup and its car; the weakest medal is its colour, a better one brings the difference', () => soon([], () => {
    const { purse, medals } = player(all('glen', 'gold')); // these two are from before there were coins
    expect(purse.cups.glen).toBe(3); expect(purse.has('car:fubuki')).toBe(true); expect(purse.fresh).toEqual(['fubuki']);
    expect(purse.coins).toBe(START + 2 * PAY[3] + CUP_PAY[3]);
    medals['col-1'] = 'gold'; expect(purse.finish('gold', false).cups).toEqual([]);
    medals['col-2'] = 'bronze'; expect(purse.finish('bronze', false).cups).toEqual([{ id: 'col', grade: 1, coins: 5, car: 'lama' }]);
    medals['col-2'] = 'silver'; expect(purse.finish('silver', true).cups).toEqual([{ id: 'col', grade: 2, coins: 5, car: null }]);
    expect(purse.finish('silver', true).cups).toEqual([]);
    expect(purse.fresh).toEqual(['fubuki', 'lama']); purse.unwrapped('fubuki'); expect(purse.fresh).toEqual(['lama']);
  }));
  test('all five cups make the big one', () => soon([], () => {
    const { purse, medals } = player();
    FIRST.forEach((place, i) => { Object.assign(medals, all(place, i ? 'gold' : 'silver')); const { cups } = purse.finish('gold', false); expect(cups.map(c => c.id)).toEqual(i < 4 ? [place] : [place, 'all']); });
    expect(purse.cups.all).toBe(2); expect(purse.has('car:baram')).toBe(true);
    Object.assign(medals, all('glen', 'gold')); expect(purse.finish('gold', true).cups).toEqual([{ id: 'glen', grade: 3, coins: 10, car: null }, { id: 'all', grade: 3, coins: 10, car: null }]);
  }));
  test('a car that is still being built is handed over once it is finished', async () => {
    const p = player(); Object.assign(p.medals, all('terra', 'bronze'));
    await soon(['dado'], () => { expect(p.purse.finish('bronze', true).cups).toEqual([{ id: 'terra', grade: 1, coins: 5, car: null }]); expect(p.purse.fresh).toEqual([]); });
    const coins = p.purse.coins;
    await soon(['dado'], () => { const later = player(p.medals, p.at).purse; expect(later.has('car:dado')).toBe(false); expect(later.coins).toBe(coins); });
    await soon([], () => { const later = player(p.medals, p.at).purse; expect(later.fresh).toEqual(['dado']); expect(later.has('car:dado')).toBe(true); expect(later.coins).toBe(coins); });
  });
  test('whoever has bought the car already gets the money back with the cup', () => soon([], () => {
    const { purse, medals } = player(); purse.coins = 20;
    expect(purse.buy('car:bock')).toBe(true); expect(purse.coins).toBe(0); expect(purse.fresh).toEqual([]);
    Object.assign(medals, all('fjell', 'bronze')); expect(purse.finish('bronze', false).cups).toEqual([{ id: 'fjell', grade: 1, coins: 25, car: null }]);
    Object.assign(medals, all('fjell', 'silver')); expect(purse.finish('silver', false).cups).toEqual([{ id: 'fjell', grade: 2, coins: 5, car: null }]);
  }));
});

describe('the shop', () => {
  test('nothing goes out without the money, and nothing is paid for twice', () => {
    const { purse } = player(); purse.coins = 9;
    expect(purse.buy('horn:bells')).toBe(false); expect(purse.coins).toBe(9);
    expect(purse.buy('horn:duck')).toBe(true); expect(purse.buy('horn:duck')).toBe(true); expect(purse.coins).toBe(4); expect(purse.has('horn:duck')).toBe(true);
  });
  test('what is bought is still there tomorrow; medals are paid out only once', () => {
    const one = player(all('glen', 'gold')); one.purse.coins = 30; one.purse.buy('paint:0'); one.purse.buy('engine:vesper:1');
    const two = player(one.medals, one.at).purse;
    expect(two.coins).toBe(5); expect(two.cups.glen).toBe(3); for (const t of ['paint:0', 'engine:vesper:1'] as Thing[]) expect(two.has(t)).toBe(true); expect(two.has('engine:tarn:1')).toBe(false);
  });
  test('settings keep only what belongs to the player', () => {
    const { purse } = player(), x = new Records(shelf().storage).settings(); purse.coins = 100;
    x.car = 'lama'; x.horn = 'cow'; x.cars.vesper.fit.engine = 3; x.cars.vesper.paint.primary = METAL_PAINT[0]; x.cars.tarn.paint.accent = METAL_PAINT[1]; x.cars.vesper.wrap = 'poo'; x.cars.tarn.wrap = 'bananas'; x.cars.dorata.wrap = 'flames'; purse.buy('wrap:flames');
    purse.buy('engine:vesper:1'); purse.buy('paint:1');
    const y = purse.allowed(x);
    expect([y.car, y.horn, y.cars.vesper.fit.engine]).toEqual(['vesper', 'own', 1]); expect(y.cars.vesper.paint.primary).toBe(CAR_SPEC.vesper.works.primary); expect(y.cars.tarn.paint.accent).toBe(METAL_PAINT[1]); expect([y.cars.vesper.wrap, y.cars.tarn.wrap, y.cars.dorata.wrap]).toEqual(['none', 'bananas', 'flames']);
    expect(x.car).toBe('lama'); // the original is left alone
    for (const t of PRICE.keys()) purse.buy(t as Thing);
  });
  test('at the table of two every car is lent, with stickers and metals, and stays there', () => {
    const { purse, at, medals } = player(), alone = new Records(shelf().storage).settings(); alone.car = 'tarn'; alone.cars.tarn.wrap = 'bananas'; alone.cars.vesper.paint.primary = '#112233';
    const there = structuredClone(purse.borrow(alone)); expect(there).toEqual(alone); expect(purse.borrow(there)).toBe(there); // a second time nothing happens
    for (const t of PRICE.keys()) expect(purse.has(t as Thing), t).toBe(/^(car|wrap|paint):/.test(t) && !WON.has(t) /* a truck has a price and is lent to nobody all the same */); for (const t of PRICE.keys()) expect(purse.owns(t as Thing)).toBe(false);
    there.car = 'baram'; there.cars.baram.wrap = 'poo'; there.cars.tarn.wrap = 'shark'; there.cars.vesper.wrap = 'stars'; there.cars.vesper.paint.primary = METAL_PAINT[0]; there.cars.vesper.plain = '#112233'; there.cars.tarn.paint.accent = '#445566'; there.cars.baram.fit.springs = 1;
    expect(purse.allowed(there)).toEqual(there);
    // a cup won there still brings its car, and nobody is paid for one that was only lent
    for (const [id, m] of Object.entries(all('glen', 'gold'))) medals[id] = m; expect(purse.finish('gold', false).cups).toEqual([{ id: 'glen', grade: 3, coins: CUP_PAY[3], car: 'fubuki' }]); expect(purse.owns('car:fubuki')).toBe(true); expect(purse.owns('car:oni')).toBe(false);
    // back in the normal game: what they came with, and whatever they chose that is theirs
    const home = purse.handBack(there, false); expect(purse.has('car:baram')).toBe(false); expect(purse.allowed(home)).toEqual(home);
    expect([home.car, home.cars.tarn.wrap, home.cars.baram.wrap, home.cars.vesper.wrap, home.cars.vesper.paint.primary, home.cars.tarn.paint.accent, home.cars.baram.fit.springs]).toEqual(['tarn', 'bananas', 'none', 'stars', '#112233', '#445566', 1]);
    expect(purse.handBack(home, false)).toBe(home); // whoever was not there has nothing to give back
    // the next time it all lies there again, but for what was chosen anew in between
    home.cars.tarn.wrap = 'flames'; purse.buy('wrap:flames'); const again = purse.borrow(home);
    expect([again.car, again.cars.baram.wrap, again.cars.vesper.paint.primary, again.cars.tarn.wrap]).toEqual(['baram', 'poo', METAL_PAINT[0], 'flames']);
    // closed at the table: the next day begins with a car of their own, and at the table stands the other one
    const next = player(medals, at).purse, morning = next.handBack(again, false); expect(morning.car).toBe('vesper'); expect(next.allowed(morning)).toEqual(morning); expect(next.borrow(morning).car).toBe('baram');
    // the old banger belongs to whoever has begun the career
    for (const begun of [true, false]) { const q = player().purse, x = structuredClone(q.borrow(alone)); x.car = 'pip'; expect(q.handBack(x, begun).car).toBe(begun ? 'pip' : 'tarn'); }
  });
  test('wiped means from the beginning, and a browser that keeps nothing still lets them play', () => {
    const p = player(all('glen', 'gold')); p.purse.buy('horn:cow'); for (const k of Object.keys(p.medals)) delete p.medals[k]; p.purse.reset();
    expect(p.purse.coins).toBe(START); expect(p.purse.has('horn:cow')).toBe(false); expect(p.purse.cups.glen).toBe(0); expect(player({}, p.at).purse.coins).toBe(START);
    const none = new Purse(STAGES, () => null, () => { throw new Error('blocked'); }); expect(none.finish('gold', true).run).toBe(5); expect(none.coins).toBe(START + 6);
    const odd = shelf(); for (const junk of ['{', '7', '[]', '{"coins":-4,"cups":{"glen":9},"things":["car:lama","car:moon",3],"fresh":["lama","moon"]}']) { odd.kept.set('foc.v1.purse', junk); const q = player({}, odd).purse; expect(q.coins).toBeGreaterThanOrEqual(0); expect(q.cups.glen).toBeLessThanOrEqual(3); expect(q.has('car:moon' as Thing)).toBe(true); }
  });
});

test('open twice: nothing bought or won in one is lost by the other', () => {
  const { storage } = store(), one = { r: new Records(() => storage), p: null as unknown as Purse }, two = { r: new Records(() => storage), p: null as unknown as Purse };
  for (const t of [one, two]) t.p = new Purse(STAGES, id => t.r.get(id)?.medal, () => t.r.store);
  one.r.save('glen-1', { best: 100, medal: 'gold', splits: [] }, 'ghost of one'); one.p.finish('gold', true); expect(one.p.buy('engine:vesper:1')).toBe(true); const left = one.p.coins;
  two.r.save('jarvi-1', { best: 150, medal: 'silver', splits: [] }, null); two.p.finish('silver', false);
  expect(two.p.coins).toBe(left + PAY[2]); expect(two.p.has('engine:vesper:1')).toBe(true); expect(two.p.buy('engine:vesper:1')).toBe(true); expect(two.p.coins).toBe(left + PAY[2]);
  // the slower run of the second one does not push out the faster one it has not heard of, nor its ghost
  const late = new Records(() => storage); one.r.save('col-1', { best: 90, medal: 'gold', splits: [] }, 'fast'); late.save('col-1', { best: 95, medal: 'silver', splits: [] }, 'slow');
  const again = new Records(() => storage); expect(again.get('col-1')).toEqual({ best: 90, medal: 'gold', splits: [] }); expect(again.ghost('col-1')).toBe('fast'); expect(again.get('glen-1')?.medal).toBe('gold'); expect(again.get('jarvi-1')?.medal).toBe('silver');
});

test('a full store: ghosts of random roads make room, and what is bought stays bought', () => {
  const room = 4000, { storage, size } = store(room), r = new Records(() => storage), p = new Purse(STAGES, id => r.get(id)?.medal, () => r.store);
  for (let i = 0; i < 5; i++) r.save(`random-x-${i}.8000.0.5.glen_mist`, { best: 100, medal: 'gold', splits: [] }, 'g'.repeat(700)); p.coins = 50;
  for (const what of ['horn:duck', 'horn:cow', 'engine:vesper:1', 'engine:vesper:2', 'paint:1'] as const) expect(p.buy(what)).toBe(true);
  expect(new Purse(STAGES, () => null, () => storage).has('paint:1')).toBe(true); expect(size()).toBeLessThanOrEqual(room);
});

test('under a metal nobody has paid for lies the owner\u2019s own colour', () => {
  const { storage } = store(), r = new Records(() => storage), p = new Purse(STAGES, () => null, () => r.store), s = r.settings();
  s.cars.vesper.paint.primary = '#c8231d'; s.cars.vesper.plain = '#c8231d'; const kept = structuredClone(s); kept.cars.vesper.paint.primary = METAL_PAINT[0];
  expect(p.allowed(kept).cars.vesper.paint.primary).toBe('#c8231d');
});

test('two of them are for platinum: once round the island without fans under the car, and on every road in whatever one likes', async () => {
  const real: Record<string, { platinum?: number; fair?: boolean }> = {}, at = shelf(), make = () => new Purse(STAGES, () => null, at.storage, () => false, () => secrets(STAGES, id => real[id] ?? null)), prizes = (p: Purse) => p.finish('gold', true).cups;
  await soon([], () => {
    const p = make(); expect(prizes(p)).toEqual([]); real['island-1'] = { platinum: 560, fair: false }; expect(prizes(p)).toEqual([]); // with fans it does not count
    real['island-1'] = { platinum: 560, fair: true }; expect(prizes(p)).toEqual([{ id: SECRET, grade: 3, coins: 0, car: 'midge' }]); expect(p.fresh).toEqual(['midge']); expect(prizes(p)).toEqual([]);
    for (const s of STAGES) real[s.id] ??= { platinum: 1, fair: false }; const last = STAGES.at(-1)!.id, kept = real[last]!; delete real[last]; expect(prizes(p)).toEqual([]); real[last] = kept; expect(prizes(p).map(c => c.car)).toEqual(['peregrine']);
    const again = make(); expect(again.fresh).toEqual(['midge', 'peregrine']); expect(again.owns('car:peregrine')).toBe(true); expect(again.owns('car:gale')).toBe(false); expect(prizes(again)).toEqual([]);
  });
  // earned while it was still being built: it comes when it is there
  const later = shelf(), purse = () => new Purse(STAGES, () => null, later.storage, () => false, () => ['midge']); await soon(['midge'], () => { expect(purse().owns('car:midge')).toBe(false); }); await soon([], () => { expect(purse().fresh).toEqual(['midge']); });
  // a record from before there were cars with fans says nothing of any car: it was an ordinary one, and the prize is there as soon as it is built
  const box = store(), old = new Records(() => box.storage); old.save('island-1.real', { best: 546, medal: 'gold', platinum: 560, splits: [546] }, null); const start = () => { const r = new Records(() => box.storage); return new Purse(STAGES, id => r.shown(id, false)?.medal, () => r.store, () => false, () => secrets(STAGES, id => r.get(kept(id, true)))); };
  await soon(['midge'], () => { expect(start().owns('car:midge')).toBe(false); }); await soon([], () => { const p = start(); expect(p.fresh).toContain('midge'); expect(p.owns('car:midge')).toBe(true); expect(p.owns('car:peregrine')).toBe(false); });
});

test('the cars with the fans are won: nobody has them at first, nobody can buy or borrow one, and once given they stay', () => {
  const kept = new Map<string, string>(), store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } }, p = new Purse(STAGES, () => null, () => store), fans = CARS.filter(id => CAR_SPEC[id].fan); expect(fans).toEqual(['midge', 'gale', 'peregrine']); p.earn(1000);
  for (const id of fans) { for (const thing of [`car:${id}`, `engine:${id}:1`, `engine:${id}:3`] as const) { expect(PRICE.has(thing)).toBe(false); expect(p.owns(thing)).toBe(false); expect(p.buy(thing)).toBe(false); } } expect(p.coins).toBe(START + 1000);
  const s = structuredClone(DEFAULTS); s.car = 'gale'; s.cars.gale.fit.engine = 3; expect(p.allowed(s).car).toBe('vesper'); expect(p.borrow(s).car).toBe('gale'); expect(p.has('car:dorata')).toBe(true); expect(p.has('car:gale')).toBe(false); p.handBack(s, true);
  p.give('gale'); expect(p.fresh).toContain('gale'); for (const q of [p, new Purse(STAGES, () => null, () => store)]) { expect(q.owns('car:gale')).toBe(true); expect(q.allowed(s).car).toBe('gale'); expect(q.allowed(s).cars.gale.fit.engine).toBe(0); expect(q.owns('car:midge')).toBe(false); }
});

test('the garage is a ladder: what everybody has, what is for sale, the motorbikes, what comes with a cup, what can only be won, and the golden ones at the end; in each the slowest first', () => {
  expect([...ROW].sort()).toEqual([...CARS, ...BIKES].sort()); const bike = (c: CarId) => !!CAR_SPEC[c].bike, golden = (c: CarId) => CAR_SPEC[c].paint !== 'colours', prize = (c: CarId) => PRICE.has(`car:${c}`) && !sold(c), part = (from: CarId, to: CarId) => ROW.slice(ROW.indexOf(from), ROW.indexOf(to) + 1);
  const parts = [ROW.filter(c => !PRICE.has(`car:${c}`) && !WON.has(`car:${c}`) && !golden(c) && !bike(c)), ROW.filter(c => sold(c) && !bike(c)), ROW.filter(bike), ROW.filter(prize), ROW.filter(c => WON.has(`car:${c}`) && !bike(c)), ROW.filter(golden)]; expect(parts.flat()).toEqual([...ROW]);
  for (const p of parts) { expect(part(p[0]!, p.at(-1)!)).toEqual(p); for (let i = 1; i < p.length; i++) expect(slowness(p[i]!)).toBeLessThanOrEqual(slowness(p[i - 1]!)); } expect(slowness('vesper')).toBe(1);
  expect(parts[0]).toContain('vesper'); expect([...parts[1]!].sort()).toEqual(['bogey', 'bull', 'citizen', 'dripper', 'errand', 'teatime', 'twostep']); for (const c of [...Object.values(PRIZE), ...Object.values(CIRCUIT_PRIZE)]) expect(parts[3]).toContain(c); expect(parts[2]!.filter(c => !PRICE.has(`car:${c}`) && !WON.has(`car:${c}`))).toEqual(['conker']); expect(parts[5]).toEqual(['trophee', 'dorata']);
});
