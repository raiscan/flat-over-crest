import { expect, test } from 'bun:test';
import { LADDER, Pace, firstScale } from '../../src/gfx/pace.ts';

/** a pretend screen and graphics card: card time = fixed + dots * share; code runs beside it. lock: the browser waits for the card and then for the screen's next beat. loading: when three seconds begin in which nobody draws */
function play(opts: { hz: number; fixed: number; full: number; code?: number; start: number; seconds: number; calm: (t: number) => boolean; load?: (t: number) => number; wobble?: number; cost?: (t: number, dots: number) => number; lock?: boolean; loading?: (scale: number, t: number) => boolean }) {
  const p = new Pace(opts.start), tick = 1000 / opts.hz; let now = 0, cardFree = 0, loaded = false; const done: number[] = [], seen: number[] = [], kept: number[] = []; let late = 0, n = 0, soft = 0;
  for (let i = 0; i < 60; i++) { now += tick; p.watch(now); } // empty pages while loading
  const begin = now; while (now - begin < opts.seconds * 1000) {
    const t = (now - begin) / 1000, looked = p.looking; while (done.length && done[0] <= now) done.shift(); const other = p.frame(now, done.length, opts.calm(t)); if (other) seen.push(p.scale); if ((other || looked) && !p.looking) kept.push(p.scale);
    if (!loaded && opts.loading?.(p.scale, t)) { loaded = true; done.length = 0; for (const end = now + 3000; now < end; now += tick) { p.watch(now); p.leave(); } now += tick; continue; }
    const cost = (opts.cost?.(t, p.scale ** 2) ?? opts.fixed + opts.full * p.scale ** 2) * (opts.load?.(t) ?? 1) * (1 + (opts.wobble ?? 0) * Math.sin(i7(now))), from = Math.max(now + (opts.code ?? 2), cardFree); cardFree = from + cost; done.push(cardFree);
    let next = now + tick; if (opts.lock) next = Math.max(next, Math.ceil((cardFree - begin) / tick - 1e-6) * tick + begin); else if (done.length > 2) next = Math.max(next, Math.ceil((done[done.length - 3] - begin) / tick) * tick + begin); if (next > now + tick * 1.4) late++; if (p.scale < 0.85) soft += next - now; n++; now = next;
  }
  return { scale: p.scale, changes: seen, kept, late: late / n, interval: p.interval, soft: soft / (now - begin), rate: n / (now - begin) * 1000 };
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
  const r = play({ hz: 60, fixed: 24, full: 0.2, start: 1, seconds: 40, calm: () => false }); expect(r.changes.length).toBeLessThan(8);
});
test('a 144 Hz screen does not cost the world its sharpness', () => { // 3440 x 1440, a strong card: full dots 14 ms, .85 of them 11.5 ms, .4 of them 6.4 ms
  const r = play({ hz: 144, fixed: 5, full: 9, start: firstScale(3440, 1440), seconds: 120, calm: t => t < 5, wobble: 0.1 });
  expect(r.interval).toBeCloseTo(6.94, 1); expect(r.scale).toBe(0.85); expect(r.soft).toBe(0); expect(r.rate).toBeGreaterThan(80);
  const full = play({ hz: 144, fixed: 5, full: 9, start: 1, seconds: 60, calm: () => false }); expect(full.changes).toEqual([0.85]);
});
test('a quick screen with a card that needs help gets 60 pictures a second, not 144 at any price', () => {
  const r = play({ hz: 144, fixed: 5, full: 18, start: 0.85, seconds: 60, calm: () => false }); expect(r.scale).toBeGreaterThanOrEqual(0.65); expect(r.scale).toBeLessThan(0.85); expect(r.rate).toBeGreaterThan(58);
});
test('somebody with a quick screen gets the sharpness back in the menu', () => {
  expect(play({ hz: 144, fixed: 5, full: 9, start: 0.4, seconds: 40, calm: () => true }).scale).toBe(0.85);
});
test('during a race a quick screen gets it back too, but one step in ten seconds', () => {
  expect(play({ hz: 144, fixed: 5, full: 9, start: 0.55, seconds: 38, calm: () => false }).changes).toEqual([0.6, 0.65, 0.7]);
});
test('when the dots are not to blame they come back', () => {
  for (const hz of [60, 144]) { const r = play({ hz, fixed: 26, full: 1, start: 1, seconds: 60, calm: () => false }); expect(r.scale).toBe(0.85); expect(r.soft).toBeLessThan(0.2); expect(Math.min(...r.changes)).toBe(0.4); }
});
test('the look from the bottom does not leave a weak card down there', () => { // the road gets heavier and heavier and hides what the first steps have brought
  const r = play({ hz: 144, fixed: 4, full: 26, start: 0.85, seconds: 60, calm: () => false, load: t => t < 8 ? 1 + t * 0.2 : 1 }); expect(r.changes).toContain(0.4); expect(r.scale).toBeGreaterThan(0.4); expect(r.rate).toBeGreaterThan(58);
});
test('how quick the menu was says nothing about the race', () => { // the garage takes the full dots with ease, the road needs fewer: that is no reason to go back to all of them
  for (const hz of [60, 144]) { const r = play({ hz, fixed: 5, full: 22, start: 1, seconds: 60, calm: t => t < 10, load: t => t < 10 ? 0.4 : 1 }); expect(r.scale).toBeLessThan(0.85); expect(r.rate).toBeGreaterThan(55); expect(r.changes).not.toContain(0.4); }
});
test('the look from the bottom is never remembered', () => { // whoever closes the game in those two seconds would start at 40 % the next time
  const r = play({ hz: 60, fixed: 26, full: 1, start: 1, seconds: 60, calm: () => false }); expect(r.changes).toContain(0.4); expect(r.kept).not.toContain(0.4); expect(r.kept.at(-1)).toBe(0.85);
});
test('the look from the bottom ends where it began when a road is loaded meanwhile', () => {
  const r = play({ hz: 60, fixed: 26, full: 1, start: 1, seconds: 20, calm: () => false, loading: scale => scale === 0.4 }), at = r.changes.indexOf(0.4); expect(at).toBeGreaterThan(0); expect(r.changes[at + 1]).toBe(r.changes[at - 1]!);
  let was = 0; const second = play({ hz: 60, fixed: 16, full: 21, code: 0, lock: true, start: 1, seconds: 11, calm: () => false, loading: scale => { const back = was === 0.4 && scale > 0.4; was = scale; return back; } }); expect(second.changes).toEqual([0.85, 0.77, 0.7, 0.4, 0.85, 0.7]); expect(second.kept.at(-1)).toBe(0.7);
});
test('when the dots are half to blame it is 60 pictures a second that count', () => { // 52 a second at .85, 66 at .4
  const r = play({ hz: 144, fixed: 14, full: 7.5, start: 0.85, seconds: 400, calm: () => false }); expect(r.rate).toBeGreaterThan(58); expect(r.scale).toBeGreaterThanOrEqual(0.5); expect(r.changes.length).toBeLessThan(10);
});
test('a slow menu says nothing about the dots on the road', () => { // the menu has 30 a second whatever is drawn, the road needs .77 for 60
  const r = play({ hz: 60, fixed: 0, full: 0, start: 1, seconds: 40, calm: t => t < 14, lock: true, cost: (t, dots) => t < 14 ? 28 : 5 + 16 * dots }); expect(r.scale).toBeGreaterThanOrEqual(0.7); expect(r.scale).toBeLessThan(0.86); expect(r.late).toBeLessThan(0.6); expect(r.changes.at(-1)).toBe(r.scale);
});
test('a slow moment in the menu does not keep the picture soft for the whole evening', () => {
  const r = play({ hz: 60, fixed: 2, full: 8, start: 0.5, seconds: 420, calm: () => true, load: t => t > 6 && t < 14 ? 4 : 1 }); expect(r.scale).toBe(1);
});
test('a quick screen gets its sharpness back wherever 60 pictures a second are safe', () => {
  const r = play({ hz: 144, fixed: 12, full: 3, start: 0.65, seconds: 60, calm: () => true }); expect(r.scale).toBe(0.85); expect(r.rate).toBeGreaterThan(65);
});
test('whoever is stuck at the bottom gets a look at the sharp picture in the menu', () => {
  const menu = { hz: 60, start: 0.4, seconds: 25, calm: () => true }; expect(play({ ...menu, fixed: 26, full: 1 }).scale).toBe(0.85); // the processor was to blame
  const weak = { ...menu, fixed: 9, full: 70 }; expect(play(weak).changes).toEqual([0.85, 0.4]); expect(play({ ...weak, calm: t => t < 4, loading: scale => scale === 0.85 }).changes).toEqual([0.85, 0.4]); // the card is, and a road that is loaded meanwhile does not begin with the look
  expect(play({ ...weak, calm: () => false }).changes).toEqual([]); // never during a race
});
test('60 pictures a second are enough, and not one step more is paid for them', () => {
  const race = { seconds: 60, start: 0.85, calm: () => false }; expect(play({ ...race, hz: 120, fixed: 5, full: 13, code: 0, lock: true }).changes).toEqual([]); // exactly 60
  expect(play({ ...race, hz: 60, fixed: 5, full: 18, code: 0, lock: true }).scale).toBe(0.77); // .7 has all 60 as well
  const r = play({ ...race, hz: 144, fixed: 15.5, full: 3 }); expect(r.rate).toBeGreaterThan(58); expect(r.scale).toBeGreaterThanOrEqual(0.65); // 57 at .85, 62 at .4
  expect(play({ hz: 144, fixed: 16.2, full: 0.4, start: 0.4, seconds: 30, calm: () => true }).scale).toBe(0.85); // 61 at .4, and at .85 too
});
test('what the last step costs is not paid with all the others', () => { // all the dots give 20 a second, everything below them 30
  expect(play({ hz: 60, fixed: 16, full: 21, code: 0, lock: true, start: 1, seconds: 60, calm: () => false }).scale).toBe(0.85);
});
test('a slow road says nothing about the next one', () => { // 30 a second whatever is drawn, and then .77 is needed for 60
  const r = play({ hz: 60, fixed: 0, full: 0, code: 0, lock: true, start: 1, seconds: 100, calm: () => false, cost: (t, dots) => t < 60 ? 30 : 7 + 16 * dots, loading: (_, t) => t >= 60 }); expect(r.scale).toBe(0.77);
  const heavy = play({ hz: 60, fixed: 0, full: 0, lock: true, start: 1, seconds: 180, calm: () => false, cost: (t, dots) => t < 60 ? 26 : 15 + 26 * dots, loading: (_, t) => t >= 60 }); expect(heavy.scale).toBeGreaterThanOrEqual(0.65); // 30 a second there too, down to .4
});
test('a browser that waits for the next beat does not end up with fewer dots than it needs', () => { // .55 is the sharpest that makes all 60, and .4 makes them too
  const r = play({ hz: 60, fixed: 7, full: 28, start: 0.85, seconds: 60, calm: () => false, lock: true, code: 0 }); expect(r.scale).toBe(0.55); expect(r.changes.length).toBeLessThan(9);
});
test('a weak card is not left with 43 pictures a second when 54 are to be had', () => {
  for (const hz of [60, 144]) expect(play({ hz, fixed: 17, full: 9, start: 1, seconds: 180, calm: () => false, wobble: 0.05 }).rate).toBeGreaterThan(50);
});
test('a moment that deceived does not keep the picture soft for a whole race', () => { // the processor has less to do just while the bottom is looked at
  const r = play({ hz: 60, fixed: 19, full: 0, code: 0, lock: true, start: 0.85, seconds: 60, calm: () => false, load: t => 1 - 0.2 * Math.exp(-(((t - 7) / 2) ** 2)) }); expect(r.kept).toContain(0.6); expect(r.scale).toBe(0.85);
});
test('a browser that takes every second beat of a quick screen gets its sharpness back in the menu', () => {
  const r = play({ hz: 120, fixed: 8, full: 9, code: 0, lock: true, start: firstScale(3840, 2160), seconds: 60, calm: t => t < 15 }); expect(r.scale).toBe(0.85); expect(r.rate).toBeGreaterThan(59);
});
