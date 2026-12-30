import { expect, test } from 'bun:test';
import { Privateer, type Toll } from '../../src/game/privateer.ts';
import { CAR_SPEC } from '../../src/contracts.ts';
import { ROOM, forSale, lineOf, odd, saddled } from '../../src/shared/privateer/cars.ts';
import { MAKERS, carsOf } from '../../src/shared/privateer/makers.ts';
import { MILE, secret, troubles } from '../../src/shared/privateer/motor.ts';
import { COLOURS, shownIn } from '../../src/shared/privateer/paint.ts';
import { GROUPS, fits } from '../../src/shared/privateer/parts.ts';
import { listPrice, printPaper, forecourt, quote, caller, dealer } from '../../src/shared/privateer/paper.ts';

const KEY = 'foc.v1.privateer';
function saved(data: object, hasMatador?: () => boolean) {
  const text = JSON.stringify({ on: true, begun: true, seed: 7, week: 3, money: 20000, ...data });
  const all = new Map([[KEY, text]]);
  const open = () => new Privateer(() => ({ getItem: k => all.get(k) ?? null, setItem: (k, v) => { all.set(k, v); } }), undefined, undefined, hasMatador);
  return { open, book: open() };
}

test('an old reader keeps the very car that was inspected, sold or bid for in each column', () => {
  const { book, open } = saved({ reach: 20000, ads: [{}, { gone: 'sold' }, { seen: true }, { firm: true, ask: 3900 }, {}],
    motors: [{ id: 'pip', year: 1984, parts: { brakes: 1 }, since: 2 }], done: ['l1'], won: { l: 1 } });
  book.save();
  for (const p of [book, open()]) {
    expect(p.ads.slice(0, 5).map(a => a.motor.id)).toEqual(['twostep', 'pip', 'fubuki', 'citizen', 'pip']);
    expect(p.ads[1].gone).toBe('sold'); expect(p.ads[2].seen).toBe(true); expect(p.ads[3].ask).toBe(3900);
    expect(p.motor?.parts.brakes).toBe(1); expect(p.has('l1')).toBe(true); expect(p.won.l).toBe(1); expect([p.week, p.money]).toEqual([3, 20000]);
  }
});
test('every car in the window can turn up in a private sale, and belongs to just one maker', () => {
  const all = forSale().sort(), ads = new Set<string>();
  for (let w = 1; w <= 600; w++) for (const a of printPaper(7, w, 80000)) ads.add(a.motor.id);
  expect([...ads].sort()).toEqual(all.filter(id => !lineOf(id).newOnly)); expect(all.filter(id => lineOf(id).newOnly)).toEqual(['midge', 'peregrine']); expect(MAKERS.flatMap(carsOf).sort()).toEqual(all);
});

test('Saturday stock turns over, is repeatable and declares all its faults, including what the last owner kept quiet', () => {
  const offered = new Set<string>(); let dents = 0, changes = 0;
  for (const m of MAKERS) for (let w = 1; w <= 24; w++) {
    const ids = forecourt(m, 1, w); expect([1, 2, 3].includes(ids.length) && ids.filter(odd).length < 2 || !ids.length && carsOf(m).every(id => lineOf(id).newOnly)).toBe(true);
    for (const id of ids) {
      const o = quote(id, true, 1, w)!; offered.add(id);
      expect(quote(id, true, 1, w)).toEqual(o);
      if (quote(id, true, 1, w + 1)?.motor.miles !== o.motor.miles) changes++;
      expect(secret(o.motor)).toEqual([]); expect(o.motor.miles).toBeGreaterThan(0);
      for (const f of troubles(o.motor)) { expect(['body', 'synchros', 'exhaust']).toContain(f); expect(o.motor.ills[f]).toBeLessThan(0.5); dents++; }
    }
  }
  expect(changes).toBeGreaterThan(300); expect(dents).toBeGreaterThan(5); expect([...offered].sort()).toEqual(forSale().filter(id => !lineOf(id).newOnly).sort());
  for (const id of ['midge', 'peregrine'] as const) for (let w = 1; w <= 300; w++) expect(quote(id, true, w * 31, w)).toBeNull(); // never second-hand
});

test('no model pays for itself even after a free overhaul and eight weeks waiting for a generous caller', () => {
  for (const m of MAKERS) for (const id of carsOf(m)) {
    const fresh = quote(id, false, 7, 1)!;
    expect(fresh.motor.ills).toEqual({}); expect(fresh.motor.miles).toBe(0);
    expect(dealer(fresh.motor)).toBeLessThan(fresh.price * 0.6);
    for (let w = 1; w < 32; w++) {
      const o = quote(id, true, 7, w); if (!o) continue;
      expect(o.price).toBeLessThan(fresh.price); expect(o.price).toBeGreaterThan(dealer(o.motor));
      const sound = { ...o.motor, ills: {}, since: w };
      for (let i = 1; i <= 9; i++) expect(caller(sound, 7, w + i)?.sum ?? 0).toBeLessThan(o.price);
    }
  }
});

test('a part exchange settles both sides once, including in a full garage, and nobody still rings about the old car', () => {
  const { open, book: p } = saved({ motors: Array.from({ length: ROOM }, () => ({ id: 'pip' })) });
  const o = quote('turnip', false, 7, p.week, '#7fb0b5')!, old = p.motor!, part = dealer(old);
  p.advertise(old); expect(p.take(o)).toBeNull(); p.money = o.price - part - 1;
  expect(p.take(o, old)).toBeNull(); expect(p.motor).toBe(old); expect(p.diary).toHaveLength(0);
  p.money++; const m = p.take(o, old)!; expect(m).toBe(p.motor!); expect(m.paint.primary).toBe('#7fb0b5'); expect(p.callerFor(old)).toBeUndefined();
  expect(p.money).toBe(0); expect(p.week).toBe(3); expect(p.motors).toHaveLength(ROOM); expect(p.diary.map(x => x.sum)).toEqual([part, -o.price]);
  const q = open(); expect(q.motors).toEqual(p.motors); expect(q.chosen).toBe(p.chosen); expect(q.album.turnip).toBe(0); expect(q.sums.cars).toBe(part - o.price);
});

test('a used ticket, unlike a new order, cannot be spent again, even after selling straight back, reloading or opening two windows', () => {
  const { book: p, open } = saved({ money: 1e6 }), q = open(), o = quote(forecourt(MAKERS[0], 7, 3)[0], true, 7, 3)!;
  expect(p.take({ ...o, price: 1 })).toBeNull();
  const m = p.take(o)!; expect(m.guarantee).toBe(6); expect(q.take(o)).toBeNull(); expect(q.money).toBe(p.money);
  expect(p.sell(m)).toBeLessThan(o.price); expect(p.take(o)).toBeNull(); expect(open().take(o)).toBeNull();
  p.enter('round', 'l'); p.finish(run, nothing); expect(p.week).toBe(4); expect(p.take(o)).toBeNull();
  expect(p.take(quote(forecourt(MAKERS[0], 7, 4)[0], true, 7, 4)!)).toBeTruthy();
});

const run = { time: 22, bumps: 0, speed: 12, jump: 0, flicks: 0 }, nothing: Toll = { ills: {}, side: 1, metres: 0, spilt: 0, blame: {} };
test('cover mends only fresh mechanical faults, on the last covered road too, and never a blow or a tyre', () => {
  const { book, open } = saved({}); const car = book.take(quote('vesper', false, 7, 3)!)!;
  expect(car.guarantee).toBe(10); book.week = 10; car.ills.synchros = 0.3; car.known.push('synchros'); book.save();
  const p = open(); p.enter('test', 'l1');
  const r = p.finish(run, { ...nothing, ills: { engine: 0.3, dampers: 0.4, tyres: 0.5, synchros: 0.4 }, blame: { dampers: { by: 'the road', at: 90, much: 0.4 } } })!;
  expect(r.bill.find(b => b.fault === 'engine')?.price).toBe(0); expect(p.motor!.ills).toEqual({ dampers: 0.4, tyres: 0.5, synchros: 0.4 });
  p.enter('test', 'l1'); p.finish(run, { ...nothing, ills: { engine: 0.3 } }); expect(p.motor!.ills.engine).toBe(0.3);
});

test('a loan is the car on the ticket for one quiet road, without wear, wages or a mark against our own car', () => {
  const { book: p, open } = saved({ motors: [{ id: 'pip', miles: 100000 }] }), o = quote('cabbage', false, 7, p.week, '#2f5d8c')!;
  const before = JSON.stringify([p.motors, p.money, p.week, p.album, p.marks, p.diary]);
  expect(p.enter('trial', 'l')).toBeNull(); expect(p.borrow(o)).toBe(true); expect(p.borrow(o)).toBe(false);
  expect(p.event!.motor).toEqual(o.motor); expect(p.event!.motor).not.toBe(o.motor);
  expect(p.drive()!.length).toBeLessThan(1000); expect(p.placeAt(20, 0.5)).toBe(0); expect(open().event).toBeNull();
  const r = p.finish(run, { ...nothing, ills: { engine: 0.01, tyres: 0.02 }, metres: 650 })!;
  expect([r.kind, r.paid, r.earned, r.rally, r.test, r.bill]).toEqual(['trial', 0, 0, null, null, []]);
  expect(JSON.stringify([p.motors, p.money, p.week, p.album, p.marks, p.diary])).toBe(before);
  expect(p.event).toBeNull(); expect(p.take(o)).toBeTruthy();
});
test('insurance takes the rest on a loan, even on the way back, with no charge for the old dent', () => {
  const { book: p, open } = saved({ money: 500 }), o = quote('trophee', false, 7, p.week)!;
  const crash: Toll = { ...nothing, ills: { engine: 0.9, body: 0.2 }, blame: { engine: { by: 'a rock', at: 48, much: 0.9 } } };
  expect(p.borrow(o)).toBe(true); p.drive(); const r = p.finish(run, crash)!;
  expect(r.bill.map(x => x.fault)).toEqual(['engine']); expect(p.money).toBe(250); expect(p.motors).toHaveLength(0);
  expect(p.borrow(o)).toBe(true); p.drive(); p.retire(crash); expect(p.event).toBeNull();
  expect(p.borrow(o)).toBe(false); expect(open().money).toBe(0); expect(p.week).toBe(3); expect(p.enter('round', 'l')).toBeTruthy();
});

test('a part never pays for a dealer car in the same week, including a discounted part and a tuning extra', () => {
  for (const maker of MAKERS) for (const id of carsOf(maker)) for (const used of lineOf(id).newOnly ? [false] : [false, true]) {
    let week = 1; while (week < 60 && !quote(id, used, 7, week)) week++;
    const ticket = quote(id, used, 7, week)!;
    for (const group of [...GROUPS, 'rack'] as const) {
      if (group === 'rack' ? saddled(id) : !fits(id, group)) continue;
      const { book: p } = saved({ week, money: 1e6, signed: { l: 9, c: 9, n: 9, i: 9 } }, () => true); // this reader has won every car, and drives in the World class
      const m = p.take(ticket)!;
      if (group === 'rack') expect(p.change(m, 'rack')).toBe(true);
      else { p.shelf = [group]; expect(p.fit(m, group)).toBe(true); }
      const spent = 1e6 - p.money, credit = dealer(m);
      expect(credit).toBeLessThan(spent);
      const next = quote('pip', false, p.seed, week)!;
      expect(p.take(next, m)).toBeTruthy(); expect(p.money).toBe(1e6 - spent + credit - next.price);
      expect(p.week).toBe(week); expect(p.motors).toHaveLength(1); p.sell(p.motor!); expect(p.money).toBeLessThan(1e6);
    }
  }
});

test('two windows keep the later sale and add just this road to the car that ran it', () => {
  const { book: a, open } = saved({ motors: [{ id: 'vesper' }, { id: 'pip', miles: 12000 }], chosen: 1 });
  a.enter('test', 'l1'); a.drive();
  const b = open(); b.sell(b.motors[0]!);
  const result = a.finish(run, { ...nothing, metres: MILE, ills: { tyres: 0.6 } });
  const c = open();
  expect(c.money).toBe(b.money); expect(c.week).toBe(4); expect(c.motors).toHaveLength(1);
  expect(result?.motor.id).toBe('pip'); expect(c.motor).toMatchObject({ id: 'pip', miles: 12001, ills: { tyres: 0.6 } });
  expect(c.album.pip).toBe(1); expect(c.diary).toContainEqual(b.diary.at(-1)!);
  expect(b.finish(run, nothing)).toBeNull(); expect(open().motor!.miles).toBe(12001);
});

test('a second entry for the same test is not the one that has gone home', () => {
  const { book: a, open } = saved({ motors: [{ id: 'pip' }] });
  a.enter('test', 'l1'); a.drive();
  const b = open(); b.retire(); b.enter('test', 'l1');
  a.retire({ ...nothing, metres: MILE });
  expect(open().money).toBe(b.money); expect(open().event?.id).toBe('l1'); expect(open().album.pip).toBe(0);
});

test('a loan changes only the bill in the latest book, never the next career', () => {
  const { book: a, open } = saved({ money: listPrice('pip') + 14 }), loan = quote('trophee', false, 7, 3)!;
  const crash: Toll = { ...nothing, ills: { engine: 0.9 }, blame: { engine: { by: 'a rock', at: 48, much: 0.9 } } };
  a.borrow(loan); a.drive();
  const b = open(); b.take(quote('pip', false, 7, 3)!); b.enter('test', 'l1');
  expect(b.money).toBe(2); expect(a.finish(run, crash)?.paid).toBe(2);
  expect(open().money).toBe(0); expect(open().event?.motor.id).toBe('pip');
  expect(open().diary.at(-1)?.sum).toBe(-2);
  b.look(); b.begin(); const c = open(); c.borrow(quote('pip', false, c.seed, 1)!); c.drive();
  b.begin(); c.retire(crash);
  expect(open().seed).toBe(b.seed); expect(open().money).toBe(b.money);
});

test('a torn early agreement keeps its price without giving the reader a resale profit', () => {
  // No other prices or name survive to tell which of the early papers the reader saw.
  const { book, open } = saved({ seed: 2, week: 1, money: 500, reach: 500, ads: [{}, {}, { seen: true, firm: true, ask: 230 }] });
  expect(book.ads[2]).toMatchObject({ seen: true, firm: true, ask: 230 });
  expect(book.diary.at(-1)?.text).toContain('agreed');
  book.save();
  const q = open();
  expect(q.diary).toEqual(book.diary);
  expect(q.buy(2)).toBe(true);
  expect(q.money).toBe(270);
  expect(q.sell(q.motor!)).toBeLessThanOrEqual(230);
  expect(open().money).toBeLessThanOrEqual(500);
});

test('no maker shows two new cars in the same colour, and the chart opens on the one the car wears', () => {
  for (const m of MAKERS) {
    const painted = carsOf(m).filter(id => CAR_SPEC[id].paint === 'colours'), words = painted.map(id => COLOURS[shownIn(id)]![1]);
    expect(new Set(words).size, `${m.name}: ${painted.map((id, i) => `${id} ${words[i]}`).join(', ')}`).toBe(words.length);
    for (const id of painted) expect(quote(id, false, 7, 3)!.motor.paint.primary).toBe(COLOURS[shownIn(id)]![0]);
  }
});
