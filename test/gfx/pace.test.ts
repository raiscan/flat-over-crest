import { expect, test } from 'bun:test';
import { LADDER, Pace, firstScale } from '../../src/gfx/pace.ts';

/** a pretend screen and graphics card: card time = fixed + dots * share; code runs beside it */
function play(opts: { hz: number; fixed: number; full: number; code?: number; start: number; seconds: number; calm: (t: number) => boolean; load?: (t: number) => number; wobble?: number }) {
  const p = new Pace(opts.start), tick = 1000 / opts.hz; let now = 0, cardFree = 0; const done: number[] = [], seen: number[] = []; let late = 0, n = 0;
  for (let i = 0; i < 60; i++) { now += tick; p.watch(now); } // empty pages while loading
  const begin = now; while (now - begin < opts.seconds * 1000) {
    const t = (now - begin) / 1000; while (done.length && done[0] <= now) done.shift(); if (p.frame(now, done.length, opts.calm(t))) seen.push(p.scale);
    const cost = (opts.fixed + opts.full * p.scale ** 2) * (opts.load?.(t) ?? 1) * (1 + (opts.wobble ?? 0) * Math.sin(i7(now))), from = Math.max(now + (opts.code ?? 2), cardFree); cardFree = from + cost; done.push(cardFree);
    let next = now + tick; if (done.length > 2) next = Math.max(next, Math.ceil((done[done.length - 3] - begin) / tick) * tick + begin); if (next > now + tick * 1.4) late++; n++; now = next;
  }
  return { scale: p.scale, changes: seen, late: late / n, interval: p.interval };
}
const i7 = (x: number) => (x * 0.7139) % 6.28;

test('a strong card on a 120 Hz 4K screen settles high and stays there', () => {
  const r = play({ hz: 120, fixed: 2.2, full: 9, start: firstScale(3840, 2160), seconds: 60, calm: t => t < 20 });
  expect(r.interval).toBeCloseTo(8.33, 1); expect(r.scale).toBeGreaterThanOrEqual(0.55); expect(2.2 + 9 * r.scale ** 2).toBeLessThan(8.33); expect(r.late).toBeLessThan(0.05);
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
