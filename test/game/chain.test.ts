import { expect, test } from 'bun:test';
import { Hit, type RingHit, type SimEvent } from '../../src/contracts.ts';
import { vehicleState } from '../../src/shared/pose.ts';
import { Best, Chain, CUPS } from '../../src/game/chain.ts';

function drive() {
  const c = vehicleState(), run = new Chain();
  c.vel[0] = 12;
  for (const w of c.wheels) w.contact = true;
  const trick: SimEvent = { type: 'trick', what: 'rearup', pos: c.pos, size: 1 };
  const tile = (kind: RingHit, direct = true): SimEvent => ({ type: 'smash', kind, direct, target: 1, nth: 1, pos: c.pos, speed: 12 });
  const wait = (n: number, held = false) => { for (let i = 0; i < n; i++) run.step(c, [], 0, held); };
  const tap = (what: RingHit) => run.step(c, [tile(what)], 0, false);
  return { c, run, trick, tile, tap, wait };
}

test('the first tap pays best, new things add a link and one frame can contain several ticks', () => {
  const { c, run, trick, tile, tap } = drive();
  const events = [tile(Hit.Tin)];
  run.step(c, events, 0, false); expect(run.score).toBe(230);
  events.push(tile(Hit.Tin));
  run.step(c, events, 1, false); expect(run.score).toBe(390);
  run.step(c, events, 2, false); expect(run.score).toBe(390);
  tap(Hit.China); expect(run.score).toBe(730); expect(run.roses).toBe(1);
  run.step(c, [trick], 0, false); expect(run.chain).toBe(3);
  for (let i = 0; i < 120; i++) tap(i % 2 ? Hit.Loo : Hit.Domino);
  expect(run.highest).toBe(8); expect(run.roses).toBeGreaterThanOrEqual(CUPS[2]); expect(run.cups).toBe(3);
});

test('a row holds the bar while the driver leaves it, jumps and comes back', () => {
  const { c, run, trick, tile, tap, wait } = drive();
  tap(Hit.Domino); wait(98);
  const bar = run.bar, before = run.score;
  for (let i = 0; i < 37; i++) {
    wait(13, true); run.step(c, [tile(Hit.Domino, false)], 0, true);
  }
  expect(run.bar).toBe(bar); expect(run.held).toBeTrue(); expect(run.score).toBeGreaterThan(before);
  c.airTime = .55; run.step(c, [trick], 0, true); c.airTime = 0; wait(1, true);
  expect(run.chain).toBe(3); expect(run.shout).toBe('ole'); expect(run.bar).toBe(1);
  wait(340); expect(run.bar).toBeCloseTo(1 / 6); tap(Hit.Tin); expect(run.chain).toBe(4);
  wait(408); expect(run.chain).toBe(0); expect(run.bar).toBe(0); expect(run.done).toBeFalse();
});

test('two wheels and a slide both pay. Staying on the roof, a rescue and a stop each cost one step', () => {
  const { c, run, tap, wait } = drive();
  tap(Hit.Domino); tap(Hit.Tin);
  c.wheels[0].contact = c.wheels[1].contact = false; wait(54);
  expect(run.chain).toBe(3);
  for (const w of c.wheels) { w.contact = true; w.slipLat = 7; }
  wait(62); expect(run.chain).toBe(4);
  for (const w of c.wheels) w.slipLat = 0;
  const points = run.score, held = run.roses;
  c.upsideDown = true; c.vel[0] = 0; wait(99); run.mistake(); wait(65);
  expect(run.chain).toBe(3); expect(run.shout).toBe('ooh');
  c.upsideDown = false; c.vel[0] = 9; wait(60, true);
  run.mistake(); expect(run.chain).toBe(2);
  wait(100, true); c.vel[0] = 0; wait(161, true); expect(run.chain).toBe(1);
  expect(run.score).toBe(points); expect(run.roses).toBe(held);
});

test('exactly ninety seconds, plus the chain in hand, including the very last tick', () => {
  const quiet = drive(); quiet.wait(10799); expect(quiet.run.done).toBeFalse();
  quiet.wait(1); expect(quiet.run.done).toBeTrue(); quiet.tap(Hit.Tin); expect(quiet.run.score).toBe(0);
  const { run, tap, wait } = drive();
  wait(10799); tap(Hit.Loo); wait(800, true);
  expect(run.seconds).toBe(0); expect(run.done).toBeFalse(); expect(run.chain).toBe(1);
  wait(365); tap(Hit.China); expect(run.chain).toBe(2);
  wait(407); expect(run.done).toBeTrue();
  const score = run.score; tap(Hit.Tin); expect(run.score).toBe(score);
});

test('the best in the ring has one key, survives a visit and never evicts an old ghost or alters the shed', () => {
  const old: [string, string][] = [['foc.v1.shed', '{"v":1,"cars":["potato"]}'], ['foc.v1.ghost.glen-1', 'yesterday'], ['foc.v1.records', '{}']];
  const data = new Map<string, string>(old);
  const book = () => new Best(() => ({ getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k) }));
  expect(book().score).toBe(0); expect(book().finish(8100)).toBeTrue();
  const visit = book(); expect(visit.score).toBe(8100); expect(visit.finish(7000)).toBeFalse();
  expect(book().finish(8400)).toBeTrue(); expect(visit.score).toBe(8400); expect(data.size).toBe(old.length + 1);
  visit.reset(); expect([...data]).toEqual([...old]);
  data.set('foc.v1.bullring', 'NaN'); expect(book().score).toBe(0);
  const full = new Best(() => { throw new Error('closed'); });
  expect(full.finish(10)).toBeTrue(); expect(full.score).toBe(10);
});

test('relighting a jet can earn one trick every four seconds, even across the end of a chain', () => {
  const { c, run, trick, wait } = drive();
  const light = () => run.step(c, [trick], 0, false);
  light();
  for (let i = 1; i < 8; i++) { wait(59); light(); }
  expect(run.score).toBe(190); expect(run.chain).toBe(0);
  wait(59); light(); expect(run.score).toBeGreaterThan(190);
});

test('a wipe in the other window lets the next score go in the book', () => {
  const data = new Map<string, string>(), store = () => ({ getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k, v), removeItem: (k: string) => data.delete(k) });
  const here = new Best(store); here.finish(8300);
  new Best(store).reset();
  expect(here.score).toBe(0); expect(here.finish(500)).toBeTrue(); expect(new Best(store).score).toBe(500);
});

test('a rescue forgets a flight and its trick until touchdown, then the next jump counts', () => {
  const { run, c, trick, wait } = drive();
  c.airTime = .4; wait(1); run.rescue();
  c.airTime = 0; c.vel[1] = 2; wait(1);
  c.airTime = .3; run.step(c, [trick], 0, false);
  c.airTime = 0; c.vel[1] = -1; wait(1);
  expect(run.score).toBe(0); expect(run.shout).toBe('');
  c.airTime = .5; wait(1); c.airTime = 0; wait(1);
  expect(run.score).toBeGreaterThan(0); expect(run.shout).toBe('');
});

test('a points book can gain trucks and roses and still take a better points score from another window', () => {
  const key = 'foc.v1.bullring', data = new Map([[key, '47000']]);
  const book = () => new Best(() => ({ getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k) }));
  const here = book(), there = book();
  expect(here.score).toBe(47000); expect(there.trucks).toBe(0);
  expect(here.finish(0, 2, 3)).toBeTrue(); expect(there.finish(65000)).toBeTrue();
  expect(here.finish(0, 1, 4)).toBeTrue();
  expect(there.roses).toBe(4); expect(there.trucks).toBe(2); expect(book().score).toBe(65000);
  expect([...data.keys()]).toEqual([key]);
  there.reset(); expect(here.roses).toBe(0); expect(here.trucks).toBe(0); expect(here.score).toBe(0);
  data.set(key, '{"score":7,"trucks":"3","roses":-9}'); expect(here.score).toBe(7); expect(here.trucks).toBe(0); expect(here.roses).toBe(0);
});
