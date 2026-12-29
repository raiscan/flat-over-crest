import { expect, test } from 'bun:test';
import { LADDER, Pace, firstScale } from '../../src/gfx/pace.ts';

/** a pretend screen and graphics card: card time = fixed + dots * share; code runs beside it */
function play(opts: { hz: number; fixed: number; full: number; code?: number; start: number; seconds: number; calm: (t: number) => boolean; load?: (t: number) => number; wobble?: number }) {
  const p = new Pace(opts.start), tick = 1000 / opts.hz; let now = 0, cardFree = 0; const done: number[] = [], seen: number[] = []; let late = 0, n = 0, soft = 0;
  for (let i = 0; i < 60; i++) { now += tick; p.watch(now); } // empty pages while loading
  const begin = now; while (now - begin < opts.seconds * 1000) {
    const t = (now - begin) / 1000; while (done.length && done[0] <= now) done.shift(); if (p.frame(now, done.length, opts.calm(t))) seen.push(p.scale);
    const cost = (opts.fixed + opts.full * p.scale ** 2) * (opts.load?.(t) ?? 1) * (1 + (opts.wobble ?? 0) * Math.sin(i7(now))), from = Math.max(now + (opts.code ?? 2), cardFree); cardFree = from + cost; done.push(cardFree);
    let next = now + tick; if (done.length > 2) next = Math.max(next, Math.ceil((done[done.length - 3] - begin) / tick) * tick + begin); if (next > now + tick * 1.4) late++; if (p.scale < 0.85) soft += next - now; n++; now = next;
  }
  return { scale: p.scale, changes: seen, late: late / n, interval: p.interval, soft: soft / (now - begin), rate: n / (now - begin) * 1000 };
}
const i7 = (x: number) => (x * 0.7139) % 6.28;

test('a strong card on a 120 Hz 4K screen settles high and stays there', () => { // .77 would give all 120, .85 gives 115: nobody sees those five, but everybody the dots
  const r = play({ hz: 120, fixed: 2.2, full: 9, start: firstScale(3840, 2160), seconds: 60, calm: t => t < 20 });
  expect(r.interval).toBeCloseTo(8.33, 1); expect(r.scale).toBe(0.85); expect(r.rate).toBeGreaterThan(110); expect(r.late).toBeLessThan(0.1);
});
test('a weak card goes down quickly', () => {
  const r = play({ hz: 60, fixed: 3, full: 45, start: 1, seconds: 30, calm: () => false });
  expect(3 + 45 * r.scale ** 2).toBeLessThan(18); expect(r.changes.length).toBeLessThan(8); expect(r.late).toBeLessThan(0.45);
});
test('no seesaw: once a step was too much it is not tried again', () => {
  const r = play({ hz: 120, fixed: 2, full: 13, start: 0.5, seconds: 90, calm: () => true, wobble: 0.05 });
  expect(r.changes.length).toBeLessThan(9);
});
test('during a race the picture never gets sharper, only at calm moments', () => {
  const r = play({ hz: 60, fixed: 1, full: 4, start: 0.5, seconds: 20, calm: () => false }); expect(r.changes).toEqual([]);
  expect(play({ hz: 60, fixed: 1, full: 4, start: 0.5, seconds: 60, calm: () => true }).scale).toBe(LADDER[LADDER.length - 1]);
});
test('a slow processor is not blamed on the dots for ever', () => {
  const r = play({ hz: 60, fixed: 24, full: 0.2, start: 1, seconds: 40, calm: () => false }); expect(r.changes.length).toBeLessThan(6);
});
test('a 144 Hz screen does not cost the world its sharpness', () => { // 3440 x 1440, a strong card: full dots 14 ms, .85 of them 11.5 ms, .4 of them 6.4 ms
  const r = play({ hz: 144, fixed: 5, full: 9, start: firstScale(3440, 1440), seconds: 120, calm: t => t < 5, wobble: 0.1 });
  expect(r.interval).toBeCloseTo(6.94, 1); expect(r.scale).toBe(0.85); expect(r.soft).toBe(0); expect(r.rate).toBeGreaterThan(80);
  const full = play({ hz: 144, fixed: 5, full: 9, start: 1, seconds: 60, calm: () => false }); expect(full.changes).toEqual([0.85]);
});
test('a quick screen with a card that needs help gets 64 pictures a second, not 144 at any price', () => {
  const r = play({ hz: 144, fixed: 5, full: 18, start: 0.85, seconds: 60, calm: () => false }); expect(r.scale).toBeGreaterThanOrEqual(0.65); expect(r.scale).toBeLessThan(0.85); expect(r.rate).toBeGreaterThan(62);
});
test('somebody with a quick screen gets the sharpness back in the menu', () => {
  expect(play({ hz: 144, fixed: 5, full: 9, start: 0.4, seconds: 40, calm: () => true }).scale).toBe(0.85);
  expect(play({ hz: 144, fixed: 5, full: 9, start: 0.4, seconds: 40, calm: () => false }).changes).toEqual([]);
});
test('when the dots are not to blame they come back', () => {
  for (const hz of [60, 144]) { const r = play({ hz, fixed: 26, full: 1, start: 1, seconds: 60, calm: () => false }); expect(r.scale).toBe(1); expect(r.soft).toBeLessThan(0.2); expect(Math.min(...r.changes)).toBe(0.4); }
});
test('the look from the bottom does not leave a weak card down there', () => { // the road gets heavier and heavier and hides what the first steps have brought
  const r = play({ hz: 144, fixed: 4, full: 26, start: 0.85, seconds: 60, calm: () => false, load: t => t < 8 ? 1 + t * 0.2 : 1 }); expect(r.changes).toContain(0.4); expect(r.scale).toBeGreaterThan(0.4); expect(r.rate).toBeGreaterThan(64);
});
test('how quick the menu was says nothing about the race', () => { // the garage takes the full dots with ease, the road needs fewer: that is no reason to go back to all of them
  for (const hz of [60, 144]) { const r = play({ hz, fixed: 5, full: 22, start: 1, seconds: 60, calm: t => t < 10, load: t => t < 10 ? 0.4 : 1 }); expect(r.scale).toBeLessThan(0.85); expect(r.rate).toBeGreaterThan(55); expect(r.changes).not.toContain(0.4); }
});
