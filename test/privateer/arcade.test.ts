/** Rival, RWC and RXWC in the grown-up career: one's own machine, one's own money. */
import { expect, test } from 'bun:test';
import { Privateer, readMotor } from '../../src/game/privateer.ts';
import { CAR_SPEC, type StageSpec } from '../../src/contracts.ts';
import { GOLD, RING, TOURS, challengeOf, duelMoney, type Tour } from '../../src/shared/privateer/arcade.ts';
import { PRIVATE_CARS, lineOf } from '../../src/shared/privateer/cars.ts';
import { CLASSES, RIVALS } from '../../src/shared/privateer/events.ts';
import { prizeParts } from '../../src/shared/privateer/field.ts';
import { STAGES, TRACKS } from '../../src/stage/stages.ts';

const nothing = { ills: {}, side: 1 as const, metres: 300, spilt: 0, blame: {} }, run = { bumps: 0, jump: 0, speed: 0, flicks: 0 }, W = CLASSES.at(-1)!;
const car = (id: string) => { const m = readMotor({ id, year: lineOf(id as 'pip').years[0] })!; m.parts = prizeParts(W, m.id); return m; };
const store = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };
function career(...ids: string[]) {
  const s = store(), open = () => new Privateer(() => s, () => 0.4, TRACKS, () => true), p = open(); p.toggle(true); p.motors = ids.map(car); p.chosen = 0; p.money = 50000;
  for (const c of CLASSES) (p as unknown as { signed: Record<string, number> }).signed[c.id] = 9; p.best.w = 5; p.cabinet.cross = { rounds: [], won: 0, best: 4 }; p.save(); return { p, open };
}
const fresh = (p: Privateer) => p.motors.forEach(m => { m.ills = {}; });
const table = (place: number) => { const all = RIVALS.slice(0, 4).map((name, i) => ({ name: name as string, time: 100 + i, you: false })); all.splice(place - 1, 0, { name: 'You', time: 99.5 + place - 1, you: true }); return all; };

test('it opens after the World Cup and a season of rallycross, in any place', () => {
  const { p } = career('vesper'), ways = [['duel', 'w'], ['gold', 'w'], ['cross', RING]] as const;
  for (const [kind, id] of ways) expect([kind, p.bar(kind, id)]).toEqual([kind, null]);
  delete p.best.w; for (const [kind, id] of ways) expect(p.bar(kind, id)).toBe('closed'); p.best.w = 8; delete p.cabinet.cross; for (const [kind, id] of ways) { expect(p.bar(kind, id)).toBe('closed'); expect(p.enter(kind, id)).toBeNull(); }
});

test('cars, bikes and trucks alike, as long as the World scrutineer is happy and the money is there', () => {
  for (const id of PRIVATE_CARS) { const { p } = career(id); expect([id, p.bar('duel', 'w'), p.bar('gold', 'w'), p.bar('cross', RING)]).toEqual([id, null, null, null]); p.money = 10; expect(p.bar('duel', 'w')).toBe('money'); }
});

test('a duel costs money, wears the car, takes a week, and only the winner is paid', () => {
  const { p } = career('vesper'), { who, foe, road, time } = p.challenge; expect(foe.name).toBe(RIVALS[who]!); expect(time).toBeGreaterThan(20);
  for (const [mine, theirs, place] of [[100, 101, 1], [100, 99, 2]] as const) {
    fresh(p); p.motors[0]!.kit = undefined; const had = p.money, { week } = p, now = p.challenge.road; expect((p.enter('duel', 'w') as StageSpec | null)?.id).toBe(now.id); const { league } = p, { entry, prizes } = duelMoney(league); expect(p.money).toBe(had - entry); p.drive();
    const r = p.finish({ ...run, time: mine, foe: theirs }, { ...nothing, ills: { engine: 0.05 } })!; expect(r.rally).toMatchObject({ place, over: true }); expect(r.rally!.rows).toHaveLength(2); expect(CAR_SPEC[r.rally!.cars[r.rally!.rows.find(q => q.who >= 0)!.who]!].name).toBeTruthy();
    expect(r.rally!.prize).toBe(place === 1 ? prizes[0]! : 0); expect(r.cls).toBe(league); expect(p.money).toBe(had - entry + r.earned); expect(p.week).toBe(week + 1); expect(p.motors[0]!.ills.engine).toBeCloseTo(0.05); expect(r.tour).toBeUndefined(); expect(r.cup).toBeUndefined();
  }
  expect(road).toBeTruthy(); const seen = Array.from({ length: 46 }, (_, w) => challengeOf(11, w + 1, W)); expect(new Set(seen.map(c => c.who)).size).toBe(7); expect(new Set(seen.map(c => c.road.id)).size).toBe(46);
});

test('the car sets the pace of the rival and the size of the purse, and tuning moves it up', () => {
  for (const [i, cls] of CLASSES.entries()) if (i) { const below = CLASSES[i - 1]!; expect(duelMoney(cls).prizes[0]!).toBeGreaterThan(duelMoney(below).prizes[0]!); expect(duelMoney(cls).entry).toBeGreaterThan(duelMoney(below).entry); for (let w = 1; w < 47; w++) { const slow = challengeOf(5, w, below), quick = challengeOf(5, w, cls); expect([quick.who, quick.road.id]).toEqual([slow.who, slow.road.id]); expect(quick.time).toBeLessThan(slow.time); } }
  const { p } = career('pip', 'peregrine'); expect(p.league).toBe(CLASSES[0]!); const calm = p.challenge.time, cheap = p.fee('duel', 'w'); p.chosen = 1; expect(p.league).toBe(W); expect(p.challenge.time).toBeLessThan(calm); expect(p.fee('duel', 'w')).toBeGreaterThan(cheap);
  p.chosen = 0; p.motors[0]!.parts = { ...p.motors[0]!.parts, engine: 3 }; expect(CLASSES.indexOf(p.league)).toBeGreaterThan(0);
  // what is agreed at the start holds until the end
  const { league } = p; expect(p.enter('duel', 'w')).toBeTruthy(); p.chosen = 1; expect(p.league).toBe(league);
});

test('the RWC: every road for gold with one car, then the big money and a Gale, once', () => {
  const { p, open } = career('vesper', 'tembo'), of = STAGES.length;
  const go = (q: Privateer, k: number) => { fresh(q); const road = q.ahead('rwc'), had = q.money; expect((q.enter('gold', 'w') as StageSpec | null)?.id).toBe(road.id); q.drive(); const r = q.finish({ ...run, time: q.goldTime(road) * k }, nothing)!; expect(q.money).toBe(had - GOLD.entry + r.earned); return { r, road }; };
  for (const s of STAGES) expect(p.goldTime(s)).toBeGreaterThan(10);
  const slow = go(p, 1.01); expect(slow.r.rally).toMatchObject({ place: 2, prize: 0 }); expect(slow.r.tour).toEqual({ tour: 'rwc', done: 0, of }); expect(p.ahead('rwc').id).toBe(slow.road.id);
  const { r } = go(p, 0.99); expect(r.rally!.prize).toBe(GOLD.prizes[0]); expect(r.tour).toEqual({ tour: 'rwc', done: 1, of }); expect(p.ahead('rwc').id).not.toBe(slow.road.id);
  // another car may not go on with it, only begin again
  p.chosen = 1; expect(p.bar('gold', 'w')).toBe('season'); expect(p.bar('duel', 'w')).toBeNull(); p.chosen = 0; expect(p.bar('gold', 'w')).toBeNull();
  const q = open(); expect(q.tours.rwc).toEqual({ car: 'vesper', done: [slow.road.id], won: 0 });
  for (let n = 1; n < of; n++) { const { r } = go(q, 1), last = n === of - 1; expect(r.tour!.done).toBe(n + 1); expect(r.tour!.sum).toBe(last ? TOURS.rwc.sum : undefined); expect(r.gift).toBe(last ? 'gale' : undefined); }
  expect(q.tours.rwc).toEqual({ done: [], won: 1 }); expect(q.motors.map(m => m.id)).toEqual(['vesper', 'tembo', 'gale']); expect(open().gifts.has('rwc')).toBe(true); expect(open().tours.rwc.won).toBe(1);
  q.chosen = 1; go(q, 1); expect(q.tours.rwc.car).toBe('tembo'); q.chosen = 0; expect(q.bar('gold', 'w')).toBe('season'); q.afresh('rwc'); expect(q.bar('gold', 'w')).toBeNull(); expect(q.tours.rwc).toEqual({ done: [], won: 1 });
});

test('the RXWC: a heat and a final on every circuit, all to be won, then a Six, and the Joker is left alone', () => {
  const { p } = career('daft'); let rounds = 0;
  const go = (place: number) => { fresh(p); const road = p.ahead('rxwc'); expect((p.enter('cross', RING) as StageSpec | null)?.id).toBe(road.id); p.drive(); const heat = p.finish({ ...run, time: 40, table: table(2) }, nothing)!; expect([heat.rally!.over, heat.tour]).toEqual([false, undefined]); expect(p.road!.id).toBe(road.id); p.drive(); rounds++; return p.finish({ ...run, time: 160, table: table(place) }, nothing)!; };
  expect(p.meeting(RING).cls).toBe(W); const second = go(2); expect(second.rally!.prize).toBe(p.meeting(RING).prizes[1]!); expect(second.tour!.done).toBe(0);
  for (let n = 1; n <= TRACKS.length; n++) { const r = go(1), last = n === TRACKS.length; expect(r.tour!.done).toBe(n); expect(r.gift).toBe(last ? 'six' : undefined); expect(r.cup).toBeUndefined(); }
  expect(p.tours.rxwc.won).toBe(1); expect(p.cabinet.cross).toEqual({ rounds: [], won: 0, best: 4 }); expect(rounds).toBe(TRACKS.length + 1);
});

test('nonsense in the store does no harm', () => {
  const s = store(), at = (tours: unknown) => { s.setItem('foc.v1.privateer', JSON.stringify({ on: true, begun: true, seed: 5, week: 4, money: 10, motors: [], tours })); return new Privateer(() => s, () => 0.4, TRACKS).tours; }, none: Record<Tour, object> = { rwc: { done: [], won: 0 }, rxwc: { done: [], won: 0 } };
  for (const x of [undefined, null, 7, [], { rwc: 3 }, { rwc: { done: 'x', car: 'nobody', won: -2 } }, { rwc: { car: 'vesper', done: ['nowhere'] } }]) expect(at(x)).toEqual(none as never);
  expect(at({ rwc: { car: 'vesper', done: [STAGES[0]!.id, STAGES[0]!.id], won: 2 } }).rwc).toEqual({ car: 'vesper', done: [STAGES[0]!.id], won: 2 });
});
