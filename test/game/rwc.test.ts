import { expect, test } from 'bun:test';
import { CARS, GARAGE, CAR_SPEC, CROSS_CARS, RALLY_CARS, type CarId } from '../../src/contracts.ts';
import { PRIVATE_CARS, odd } from '../../src/shared/privateer/cars.ts';
import { Purse } from '../../src/game/purse.ts';
import { circuitFoes } from '../../src/shared/foes.ts';
import { CIRCUIT_PRIZE, circuitPrizes } from '../../src/shared/prizes.ts';
import { Season } from '../../src/game/rwc.ts';
import { knownMedals } from '../../src/game/medals.ts';
import { PLACE_SURFACE } from '../../src/ui/format.ts';
import { PRIZE_CAR, RWC, RXWC, instead, mayEnter, mayRace, season, tooSlow } from '../../src/shared/rwc.ts';
import { STAGES, TRACKS } from '../../src/stage/stages.ts';

/** The RWC: every road once, one car, gold on all of them, and nothing is ever lost */
const shop = () => { const has = new Set<string>(), given: CarId[] = []; return { given, has: (t: string) => has.has(t), give: (car: CarId) => { given.push(car); has.add(`car:${car}`); } }; };
const store = () => { const kept = new Map<string, string>(); return { kept, getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } }; };
const roads = season(STAGES), gold = (i: number) => knownMedals(roads[i]!)!.gold;

test('a car sold only to privateers stays out of both championships, even with both cups won', () => {
  const doors = { rwc: true, rxwc: true };
  for (const id of PRIVATE_CARS.filter(id => !CARS.includes(id) && !odd(id))) {
    expect(GARAGE).not.toContain(id); expect(mayEnter(id)).toBe(false);
    for (const spec of [STAGES[0]!, TRACKS[0]!]) expect(mayRace(id, spec, doors)).toBe(false);
  }
});

test('every road is in it once, the lap comes last, and the ground changes', () => {
  expect(roads.map(r => r.id).sort()).toEqual(STAGES.map(r => r.id).sort()); expect(roads.at(-1)!.id).toBe('island-1'); expect(new Set(roads.slice(0, 11).map(r => r.place)).size).toBe(11);
  let same = 0; for (let i = 1; i < roads.length; i++) if (PLACE_SURFACE[roads[i]!.place] === PLACE_SURFACE[roads[i - 1]!.place]) same++; expect(same).toBeLessThan(5);
  const all = roads.reduce((sum, _, i) => sum + gold(i), 0) / 60; expect(all).toBeGreaterThan(50); expect(all).toBeLessThan(75);
});

test('only gold opens the next road; the last one brings the trophy', () => {
  const s = new Season(STAGES, shop() as never, store); expect(s.next).toBeNull(); expect(s.finish(0, roads[0]!, 'vesper', 1, 99)).toBeNull(); expect(s.begin('vesper')).toBe(true); expect(s.begin('tarn')).toBe(false);
  expect(s.finish(s.count, roads[0]!, 'vesper', gold(0) + 2, gold(0))).toEqual({ road: 1, of: roads.length, gold: false, short: 2, next: roads[0]! }); expect(s.next).toBe(roads[0]!);
  expect(s.finish(s.count, roads[1]!, 'vesper', 1, gold(1))).toBeNull(); expect(s.finish(s.count, roads[0]!, 'tarn', 1, gold(0))).toBeNull(); expect(s.next).toBe(roads[0]!); // not its turn, not the car
  roads.forEach((r, i) => { const q = s.finish(s.count, r, 'vesper', gold(i), gold(i))!; expect(q.gold).toBe(true); expect(q.next).toBe(roads[i + 1] ?? null); });
  expect(s.on).toBeNull(); expect(s.won).toBe(1); expect(s.last!.car).toBe('vesper'); expect(s.last!.time).toBeCloseTo(roads.reduce((sum, _, i) => sum + gold(i), 0), 6);
});

test('it is there again after the page was closed, and a road that was driven again keeps the better time', () => {
  const box = store(), a = new Season(STAGES, shop() as never, () => box); a.begin('tarn'); a.finish(a.count, roads[0]!, 'tarn', 100, gold(0)); a.finish(a.count, roads[0]!, 'tarn', 104, gold(0));
  const b = new Season(STAGES, shop() as never, () => box); expect(b.on).toEqual({ car: 'tarn', times: { [roads[0]!.id]: 100 } }); expect(b.next).toBe(roads[1]!); expect([...box.kept.keys()]).toEqual(['foc.v1.rwc']);
});

test('two windows: both count, and what was given up in one is over in the other', () => {
  const box = store(), a = new Season(STAGES, shop() as never, () => box), b = new Season(STAGES, shop() as never, () => box); a.begin('vesper'); b.look(); const n = b.count;
  a.finish(a.count, roads[0]!, 'vesper', 90, gold(0)); expect(b.finish(n, roads[1]!, 'vesper', 80, gold(1))!.gold).toBe(true); a.look(); expect(a.next).toBe(roads[2]!);
  b.giveUp(); b.begin('oni'); expect(a.finish(n, roads[2]!, 'vesper', 50, gold(2))).toBeNull(); expect(a.on).toEqual({ car: 'oni', times: {} });
});

test('rubbish in the store does no harm, and without a store it lasts as long as the page', () => {
  for (const text of ['', 'null', '7', '{"on":{"car":"cart","times":{}}}', '{"on":{"car":"vesper","times":{"glen-1":"fast","x":-3}},"won":"many"}']) { const s = new Season(STAGES, shop() as never, () => ({ getItem: () => text, setItem() {} })); expect(s.won).toBe(0); expect(s.on === null || s.next === roads[0]!).toBe(true); }
  const s = new Season(STAGES, shop() as never, () => { throw new Error('private window'); }); s.begin('vesper'); s.finish(s.count, roads[0]!, 'vesper', 9, gold(0)); expect(s.next).toBe(roads[1]!);
});

test('the prize is handed over once, as soon as there is one', () => {
  const box = store(), purse = shop(); box.kept.set('foc.v1.rwc', JSON.stringify({ on: null, won: 1, last: null, count: 1 })); const s = new Season(STAGES, purse as never, () => box); s.prize(); expect(purse.given).toEqual(CAR_SPEC[PRIZE_CAR].soon ? [] : [PRIZE_CAR]); expect(mayEnter(PRIZE_CAR)).toBe(false);
});

test('a car that is too slow is told before, and most are not', () => {
  for (const real of [false, true]) { const slow = CARS.filter(id => !CAR_SPEC[id].soon && tooSlow(id, real) > 1); expect(slow).toContain('pip'); expect(slow).not.toContain('vesper'); expect(tooSlow('pip', real)).toBe(roads.length); expect(slow.length).toBeLessThan(7); expect(tooSlow('vesper', real)).toBe(0); }
});

test('the RXWC goes the same way over the circuits: only the winner of a final goes on, and it does not get mixed up with the RWC', () => {
  const kept = store(), bag = shop(), three = STAGES.slice(0, 3), cross = new Season(three, bag, () => kept, RXWC), rally = new Season(STAGES, bag, () => kept);
  expect(cross.roads).toEqual(three); expect(cross.begin('gale')).toBe(false); expect(cross.begin('vesper')).toBe(false); expect(cross.begin('biscuit')).toBe(true); expect(rally.on).toBeNull(); const go = (i: number, mine: number, winner: number) => cross.finish(cross.count, three[i]!, 'biscuit', mine, winner);
  expect(go(0, 231.2, 228)).toMatchObject({ road: 1, of: 3, gold: false, next: three[0] }); expect(go(0, 226.8, 226.8)).toMatchObject({ gold: true, next: three[1] }); // whoever wins has the time of the winner
  expect(new Season(three, bag, () => kept, RXWC).next).toEqual(three[1]!); expect(new Season(STAGES, bag, () => kept).on).toBeNull(); expect(go(2, 200, 200)).toBeNull(); // not its turn yet
  go(1, 220, 220); expect(go(2, 210, 210)).toMatchObject({ gold: true, next: null }); expect(cross.won).toBe(1); expect(cross.last!.time).toBeCloseTo(226.8 + 220 + 210, 5); expect(rally.won).toBe(0); expect(bag.given).toEqual(['six']);
});

/** as if these were finished */
const finished = <T>(cars: readonly CarId[], then: () => T): T => { const was = cars.map(c => CAR_SPEC[c].soon); for (const c of cars) delete CAR_SPEC[c].soon; try { return then(); } finally { cars.forEach((c, i) => { if (was[i]) CAR_SPEC[c].soon = true; }); } };
test('gold opens the door both ways: rally cars onto the circuits after the RXWC, rallycross cars onto the roads after the RWC, and fans never onto a circuit', () => {
  const lap = TRACKS[0]!, road = STAGES[0]!, none = { rwc: false, rxwc: false }, all = { rwc: true, rxwc: true }; finished(CROSS_CARS, () => {
    for (const c of RALLY_CARS) { expect(mayRace(c, road, none)).toBe(true); expect(mayRace(c, lap, none)).toBe(false); expect(mayRace(c, lap, { ...none, rxwc: true })).toBe(true); expect(RXWC.may(c)).toBe(false); expect(RXWC.may(c, true)).toBe(true); expect(RWC.may(c)).toBe(true); }
    for (const c of CROSS_CARS) { expect(mayRace(c, lap, none)).toBe(true); expect(mayRace(c, road, none)).toBe(false); expect(mayRace(c, road, { ...none, rwc: true })).toBe(true); expect(RWC.may(c, true)).toBe(false); expect(RXWC.may(c)).toBe(c !== 'moonster'); }
    expect(mayRace('gale', road, none)).toBe(true); expect(mayRace('gale', lap, all)).toBe(false); expect(instead('flatpack', lap, none)).toBe('flatpack'); expect(instead('lama', lap, none)).toBe('biscuit'); expect(instead(undefined, road, none)).toBe('vesper');
    const bag = shop(), s = new Season(TRACKS, bag, store, RXWC); expect(s.begin('vesper')).toBe(false); expect(s.begin('turnip')).toBe(true); for (const r of TRACKS) s.finish(s.count, r, 'turnip', 200, 200); expect(bag.given).toEqual(['six']); expect(s.begin('vesper')).toBe(true);
  });
});
test('every circuit has somebody who is at home there, and whoever comes in a rally car meets rally cars', () => {
  finished(CROSS_CARS, () => { for (const t of TRACKS) { const four = circuitFoes(t.place, 'biscuit'); expect(new Set(four.map(f => f.name)).size).toBe(4); expect(four.every(f => CAR_SPEC[f.car].cross)).toBe(true); if (CIRCUIT_PRIZE[t.place]) expect(four[0]!.car).toBe(CIRCUIT_PRIZE[t.place]!); expect(circuitFoes(t.place, 'vesper').some(f => CAR_SPEC[f.car].cross)).toBe(false); } });
  finished(['biscuit'], () => { const four = circuitFoes('soggy', 'biscuit'); expect(four[0]!.car).toBe('biscuit'); expect(four.every(f => !CAR_SPEC[f.car].soon)).toBe(true); }); // the others still wait for theirs
});
test('a won final brings the car of that circuit, once it is finished', () => {
  const gold = (id: string) => (id === 'moose-1' ? 'gold' as const : id === 'croc-1' ? 'silver' as const : null); expect(circuitPrizes(TRACKS, gold)).toEqual(['flatpack']); const kept = store(), purse = () => new Purse(STAGES, () => null, () => kept as never, () => false, () => circuitPrizes(TRACKS, gold));
  const had = CAR_SPEC.flatpack.soon; try { CAR_SPEC.flatpack.soon = true; expect(purse().owns('car:flatpack')).toBe(false); delete CAR_SPEC.flatpack.soon; expect(purse().owns('car:flatpack')).toBe(true); expect(purse().fresh).toContain('flatpack'); expect(purse().owns('car:cricket')).toBe(false); expect(purse().owns('car:biscuit')).toBe(true); expect(purse().buy('car:moonster')).toBe(false); } finally { if (had) CAR_SPEC.flatpack.soon = true; }
});
