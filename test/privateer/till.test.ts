import { expect, test } from 'bun:test';
import { Privateer, readMotor, type Toll } from '../../src/game/privateer.ts';
import { Rng } from '../../src/shared/rng.ts';
import { CAR_SPEC, Surface } from '../../src/contracts.ts';
import { priceOf } from '../../tools/price.ts';
import { sound } from '../../src/sim/workshop.ts';
import { GAINS } from '../../src/shared/privateer/gains.ts';
import { ROOM, forSale, lineOf, apart } from '../../src/shared/privateer/cars.ts';
import { CLASSES, ONLY, levelFor, wage } from '../../src/shared/privateer/events.ts';
import { canHave, FAULTS } from '../../src/shared/privateer/faults.ts';
import { ASKED, caller, CHEAP, dealer, GOODWILL, quote } from '../../src/shared/privateer/paper.ts';
import { GROUPS } from '../../src/shared/privateer/parts.ts';
import { EXTRAS } from '../../src/shared/privateer/specials.ts';

function saved(fields: object) {
  let value = JSON.stringify({ begun: true, on: true, ...fields });
  return () => new Privateer(() => ({ getItem: () => value, setItem: (_, s) => { value = s; } }));
}
const finish = { time: 500, speed: 0, bumps: 20, jump: 0, flicks: 0 };
const toll: Toll = { metres: 1000, spilt: 100, side: 1, blame: {}, ills: {} };

test('a dearer Dado stays in its old column at the price that was printed', () => {
  const open = saved({ seed: 2, week: 2, reach: 500, money: 3200, ads: [{}, { ask: 3200, seen: true }, { ask: 230, firm: true }] });
  const p = open();
  expect(p.ads.slice(0, 4).map(a => a.motor.id)).toEqual(['pip', 'dado', 'pip', 'dorata']);
  expect(p.ads[1]).toMatchObject({ ask: 3200, seen: true });
  expect(p.ads[2]).toMatchObject({ ask: 230, firm: true });
  expect(p.buy(1)).toBe(true);
  expect(open().motor).toMatchObject({ id: 'dado', outlay: 3200 });
});

test('a bargain cannot be cashed twice, through the paper, the garage or part exchange', () => {
  const open = saved({ seed: 118, week: 10, reach: 99000, money: 90000 }), p = open();
  const i = p.ads.findIndex(a => a.motor.id === 'trophee');
  expect(p.offer(i, 29000)?.answer).toBe('taken');
  expect(p.buy(i)).toBe(true);
  const m = p.motor!;
  expect(caller(m, p.seed, p.week + 1)?.sum).toBe(29000); // £30,500 without the receipt
  expect(p.fit(m, p.shelf[0])).toBe(true);
  expect(p.change(m, 'big')).toBe(true);
  expect(p.change(m, 'small')).toBe(true);
  expect(p.change(m, 'small')).toBe(true);
  expect(p.strip(m, p.shelf[0])).toBeGreaterThan(0);
  expect(p.repair(m, 'dampers')).toBe(true);
  const q = open(), car = q.motor!, cost = 90000 - q.money;
  expect(car.outlay).toBe(cost);
  for (let n = 1; n <= 20; n++) expect(caller(car, q.seed, q.week + n)?.sum ?? 0).toBeLessThanOrEqual(cost + (n >= ASKED ? GOODWILL : 0));
  const next = quote('pip', false, q.seed, q.week)!;
  expect(q.take(next, car)).toBeTruthy();
  expect(q.money + next.price).toBeLessThanOrEqual(90000);
});

test('the trade marks down a ticket, keeps a handshake and leaves a single line in the book', () => {
  const old = { seed: 118, week: 10, reach: 99000, money: 90000, done: ['l1'], motors: [{ id: 'lama', paid: 18500, parts: { body: 2 } }, { id: 'trophee', paid: 88000 }] };
  const open = saved({ ...old, ads: [{ ask: 78000, seen: true }, {}, { id: 'oni', ask: 4400 }] });
  const p = open();
  expect(p.ads[0]).toMatchObject({ motor: { id: 'trophee' }, ask: 34000, seen: true });
  expect(p.ads[2].ask).toBe(4400);
  expect(p.diary).toHaveLength(1);
  expect(p.diary[0]).toMatchObject({ week: 10, sum: 0, left: 90000 });
  expect(p.diary[0].text).toContain('trade');
  expect(p.offer(0, p.ads[0].floor)?.answer).toBe('taken');
  const q = open(); q.save();
  expect(open().diary).toEqual(p.diary);
  expect(q.ads).toEqual(p.ads);
  expect(q.motors).toMatchObject(old.motors);
  expect(q.has('l1')).toBe(true);
  expect([q.week, q.money]).toEqual([10, 90000]);
  const agreed = saved({ ...old, ads: [{ id: 'trophee', firm: true, ask: 67000 }] });
  const a = agreed(); a.save();
  expect(agreed().ads[0]).toMatchObject({ ask: 67000, firm: true });
  expect(agreed().buy(0)).toBe(true);
  expect(agreed().money).toBe(23000);
  expect(saved({ motors: [{ id: 'pip' }, { id: 'vesper' }, { id: 'oni' }] })().diary).toHaveLength(0);
});

test('an old caller gets the car they asked for, even with two books open', () => {
  const open = saved({ seed: 118, week: 10, reach: 99000, money: 90000,
    motors: [{ id: 'trophee', paid: 67000 }], sale: [{ who: 'The club', sum: 83000 }] });
  const p = open(), stale = open(), old = stale.motor!;
  expect(p.buy(0)).toBe(true);
  expect(p.motor!.id).toBe('trophee');
  expect(p.accept(p.motor!)).toBe(0);
  expect(stale.accept(old)).toBe(0);
  expect(stale.motors).toEqual(p.motors);
  expect(stale.accept(stale.motors[0])).toBe(83000);
  const q = open();
  expect(q.motors).toHaveLength(1);
  expect(q.motor!.paid).toBe(34000);
  expect(q.accept(q.motor!)).toBe(0);
  expect(q.money).toBe(90000 + 83000 - 34000);
  expect(q.sell(q.motor!)).toBeLessThanOrEqual(34000);
});

test('the pricing command covers the whole garage and a new order follows the used list', () => {
  const cars = forSale().sort((a, b) => lineOf(a).price - lineOf(b).price);
  let last = 0;
  for (const id of cars) {
    const { price, dear } = priceOf(id, GAINS[id]!);
    if (apart(id)) continue; // priced by hand, see money.test.ts: nobody buys a fan, a bike or a truck by the mile
    expect(lineOf(id), id).toMatchObject({ price, dear });
    const order = quote(id, false, 7, 2)!;
    expect(order.price).toBeGreaterThanOrEqual(last);
    expect(order.price).toBeLessThan(price * 1.9);
    last = order.price;
  }
});

test('high-speed road tyres earn their keep on tarmac but still need replacing on gravel', () => {
  for (const id of ['dorata', 'trophee']) {
    const m = readMotor({ id })!, road = sound(m);
    const race = sound({ ...m, parts: { tyres: 2 }, fit: { ...m.fit, tyres: 'road' } });
    const gravel = sound({ ...m, parts: { tyres: 1 } });
    for (const ground of [Surface.Tarmac, Surface.WetTarmac])
      expect(road.surfaces[ground][0]).toBeCloseTo(race.surfaces[ground][0], 6);
    expect(road.surfaces[Surface.Gravel][0]).toBeLessThan(gravel.surfaces[Surface.Gravel][0]);
  }
});

test('old cars keep their valuation and callers, until a knock on the way to service', () => {
  const open = saved({ money: 200, motors: [{ id: 'vesper', paid: 400, since: 1 }], sale: [{ who: 'The club', sum: 4200 }], done: ['l1','l2','l3','l4'] });
  const p = open();
  expect(dealer(p.motor!)).toBeGreaterThan(400);
  expect(p.callerFor(p.motor!)?.sum).toBe(4200);
  p.week += p.due(CLASSES[0]);
  expect(p.enter('rally', 'lr')).toBeTruthy();
  p.finish(finish, { ...toll, ills: { body: 1 } });
  const q = open();
  expect(q.event?.service).toBeTruthy();
  q.retire();
  expect(q.accept(q.motor!)).toBe(0);
  expect(q.motor?.ills.body).toBe(1);
});

test('a driven back axle is a change of drive in an As sold sprint', () => {
  const m = readMotor({ id: 'baram', parts: { guard: 1, tyres: 1 } })!;
  expect(ONLY[1].ok(m)).toBe(true);
  m.parts.diffs = 1;
  expect(ONLY[1].ok(m)).toBe(false);
});

test('a thousand bad careers can always get back on the road, even if every cone melts', () => {
  const rng = new Rng(773, 5), ids = forSale(), tests = CLASSES[0].test;
  let swaps = 0, fittings = 0, rescues = 0;
  for (let n = 0; n < 1000; n++) {
    const motors = Array.from({ length: rng.int(0, ROOM) }, () => {
      const id = rng.pick(ids), known = FAULTS.filter(f => canHave(id, f));
      return { id, known, ills: Object.fromEntries(known.map(f => [f, 1])) };
    });
    const open = saved({ seed: n + 1, week: rng.int(1, 99), money: n % 4 ? rng.int(0, 30000) : 0, motors,
      signed: Object.fromEntries(CLASSES.slice(0, n % 5).map(c => [c.id, 2])), done: CLASSES.flatMap(c => levelFor(c).tests.map(t => t.id)) });
    const p = open();
    for (let w = 0; w < 10; w++) {
      const m = p.motor;
      if (m && rng.chance(.25)) p.sell(m);
      else if (rng.chance(.38)) {
        const o = quote(rng.pick(ids), rng.chance(.75), p.seed, p.week);
        if (o && p.take(o, m ?? undefined) && m) swaps++;
      } else if (m) {
        const g = rng.pick(GROUPS);
        if (rng.chance(.5)) p.fit(m, g); else p.strip(m, g);
        if (p.change(m, rng.pick(EXTRAS))) fittings++;
        p.advertise(m);
      } else p.buy(p.ads.findIndex((_, i) => !p.shut(i)));
      p.invite(rng.pick(['glen', 'island', null] as const));
      const kind = rng.pick(['rally', 'sprint', 'cross', 'round'] as const);
      const started = p.enter(kind, 'lr');
      if (!started || 'found' in started) p.enter('round', 'l');
      for (let i = 0; p.event && i < 5; i++) {
        if (!p.drive()) throw new Error('No road');
        if (rng.chance(.1)) p.retire(toll); else p.finish(finish, toll);
      }
      if (p.event || p.money < 0) throw new Error('Lost at ' + n + '/' + w);
    }
    const q = open();
    // Nobody has to sell a favourite or find a caller. Even the worst car can enter Novice tests.
    const target = tests + (q.motor ? 0 : CHEAP);
    let left = Math.ceil(target / wage(0));
    while (q.money < target && left-- > 0) {
      if (!q.enter('round', 'l') || !q.drive() || q.finish(finish, toll)?.earned !== wage(0)) throw new Error('No wages');
      rescues++;
    }
    if (!q.motor) expect(q.buy(q.ads.findIndex(a => !a.gone && a.ask <= CHEAP))).toBe(true);
    expect(q.enter('test', 'l1')).toHaveProperty('id');
    expect(q.drive()).toBeTruthy();
  }
  expect(Math.min(swaps, fittings, rescues)).toBeGreaterThan(100);
}, 30000);
