import { expect, test } from 'bun:test';
import { DOWN, Lever, Popup, UP } from '../../src/gfx/popup.ts';

/** a drive along a straight road: `speed` at every moment, one picture after the other */
function drive(p: Popup, seconds: number, hz: number, speed: (t: number) => number, known = true, z = { at: 0 }) {
  const seen: number[] = []; for (let t = 0; t < seconds; t += 1 / hz) { const v = speed(t); z.at -= v / hz; p.update(1 / hz, [0, 0, z.at], known ? v : null); seen.push(p.out); } return seen;
}

test('it comes up at 75 miles an hour, stays until 30, takes about a second each way and goes a hair too far', () => {
  expect(UP * 2.236936).toBeCloseTo(75, 0); expect(DOWN * 2.236936).toBeCloseTo(30, 0);
  for (const hz of [20, 30, 60, 144]) {
    const p = new Popup(), z = { at: 0 }; expect(Math.max(...drive(p, 2, hz, () => UP - 0.5, true, z))).toBe(0); const up = drive(p, 2, hz, () => UP + 0.5, true, z);
    const there = up.findIndex(v => v > 0.95) / hz; expect(there).toBeGreaterThan(0.4); expect(there).toBeLessThan(1.1); expect(Math.max(...up)).toBeGreaterThan(1.005); expect(Math.max(...up)).toBeLessThan(1.09); expect(up.at(-1)!).toBeCloseTo(1, 2);
    expect(Math.min(...drive(p, 2, hz, () => DOWN + 0.5, true, z))).toBeGreaterThan(0.98); const down = drive(p, 2, hz, () => DOWN - 0.5, true, z); expect(down.at(-1)!).toBeCloseTo(0, 2); expect(Math.min(...down)).toBeGreaterThanOrEqual(0); expect(down.findIndex(v => v < 0.05) / hz).toBeLessThan(1.1);
    for (const list of [up, down]) for (let i = 1; i < list.length; i++) expect(Math.abs(list[i]! - list[i - 1]!)).toBeLessThan(3.2 / hz); // never a jump
  }
});

test('a ghost has one too, although nobody knows its speed', () => {
  const p = new Popup(); expect(drive(p, 2, 60, () => 8, false).at(-1)).toBe(0); expect(drive(p, 2, 60, () => 20, false, { at: -20 }).at(-1)).toBe(0); expect(drive(p, 2, 60, () => 40, false, { at: -80 }).at(-1)!).toBeCloseTo(1, 1);
});

test('after a new start, a reset or a jump in the replay it is where it belongs, without a move; standing time moves nothing', () => {
  const p = new Popup(); drive(p, 3, 60, () => 40); expect(p.out).toBeCloseTo(1, 2);
  p.update(1 / 60, [500, 3, 900], 0); expect(p.out).toBe(0); p.update(1 / 60, [-500, 3, 900], 45); expect(p.out).toBe(1);
  p.update(1 / 60, [-500, 3, 899.8], 5); const half = p.out; for (let i = 0; i < 100; i++) p.update(0, [-500, 3, 899.8], 5); expect(p.out).toBe(half);
  p.update(0, [100, 0, 0], 0); p.update(1 / 60, [100, 0, 0], 0); expect(p.out).toBe(0); // jumped while time stood still
  const g = new Popup(); drive(g, 3, 60, () => 40, false); g.update(1 / 60, [900, 0, 0], null); g.update(1 / 60, [900, 0, -0.6], null); expect(g.out).toBe(1);
});

test('in the garage it answers the pedal', () => {
  const p = new Popup(), at = [0, 0, 0]; const run = (s: number, foot: boolean) => { for (let t = 0; t < s; t += 1 / 60) p.update(1 / 60, at, 0, foot); return p.out; };
  expect(run(1, false)).toBe(0); expect(run(2, true)).toBeCloseTo(1, 2); expect(run(2, false)).toBeCloseTo(0, 2);
  const way = (s: number, foot: boolean) => { run(s, foot); return p.way; }; expect([way(0.1, false), way(0.1, true), way(1.5, true), way(0.1, false), way(1.5, false)]).toEqual([0, 1, 0, -1, 0]); // what its motor sounds like
});

test('the button: up by hand and up until the next press, down again what came up by itself, and nothing at all above 75', () => {
  const l = new Lever(), at = (...speeds: number[]) => speeds.map(v => l.at(v)); expect(at(0, 10, UP - 1)).toEqual([false, false, false]);
  l.press(5); expect(at(5, 0, 20, UP + 5, 20, 5, 0)).toEqual([true, true, true, true, true, true, true]); l.press(0); expect(at(0, 20)).toEqual([false, false]); // slow or fast, it stays until somebody presses again
  expect(at(UP + 1, UP - 5, DOWN + 1, DOWN - 1, UP - 1)).toEqual([true, true, true, false, false]); // by itself
  l.at(UP + 1); l.press(UP + 1); expect(at(UP + 1, DOWN + 1, DOWN - 1)).toEqual([true, true, false]); // up there the button does nothing, now or later
  l.at(UP + 1); l.at(25); l.press(25); expect(at(25, UP - 1, UP + 1, DOWN - 1)).toEqual([false, false, true, false]); // on the way back it can be sent down early, and then it minds itself again
  l.press(5); l.clear(); expect(at(5)).toEqual([false]);
});

test('it does as it is told, whatever the speed; a jump puts it there at once', () => {
  const p = new Popup(), go = (s: number, v: number, told: boolean) => { let z = 0; for (let t = 0; t < s; t += 1 / 60) { z -= v / 60; p.update(1 / 60, [0, 0, z], v, told); } return p.out; };
  expect(go(2, 5, false)).toBe(0); expect(go(2, 5, true)).toBeCloseTo(1, 2); expect(go(2, 25, false)).toBeCloseTo(0, 2); p.update(1 / 60, [900, 0, 0], 0, true); expect(p.out).toBe(1);
});
