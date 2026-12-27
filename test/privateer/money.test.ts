import { expect, test } from 'bun:test';
import { Privateer, readMotor, type Toll } from '../../src/game/privateer.ts';
import { Rng } from '../../src/shared/rng.ts';
import { ROOM, forSale } from '../../src/shared/privateer/cars.ts';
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
  expect(p.offer(i, 67000)?.answer).toBe('taken');
  expect(p.buy(i)).toBe(true);
  const m = p.motor!;
  expect(caller(m, p.seed, p.week + 1)?.sum).toBe(67000); // £83,000 before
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
