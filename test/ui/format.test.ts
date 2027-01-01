import { expect, test } from 'bun:test';
import { delta, distance, farIn, speedValue, stageTime, stageTimeWhole } from '../../src/ui/format.ts';
import { css } from '../../src/ui/css.ts';
import { cornerArrow, gradeTone, noteTone, noteWords } from '../../src/ui/glyphs.ts';
import type { PaceNote } from '../../src/contracts.ts';

const note = (over: Partial<PaceNote>): PaceNote => ({ s: 0, apex: 0, kind: 'corner', mods: [], gap: 0, into: false, text: '', voice: [], ...over });

test('stage clock cuts hundredths and never rounds up', () => {
  expect(stageTime(0)).toBe('0:00.00');
  expect(stageTime(83.456)).toBe('1:23.45');
  expect(stageTime(59.999)).toBe('0:59.99');
  expect(stageTime(600)).toBe('10:00.00');
  expect(stageTime(NaN)).toBe('-:--.--');
  expect(stageTimeWhole(125.9)).toBe('2:05');
});

test('a knock near the start is so many yards or metres in, further on it is miles or kilometres', () => {
  expect(farIn(37, 'mph')).toBe(', 40 yards in'); expect(farIn(37, 'kmh')).toBe(', 40 m in'); expect(farIn(2, 'mph')).toBe(', 10 yards in');
  expect(farIn(2100, 'mph')).toBe(', 1.3 miles in'); expect(farIn(1300, 'kmh')).toBe(', 1.3 km in'); expect(farIn(0, 'mph')).toBe('');
});

test('differences carry a sign and a real minus', () => {
  expect(delta(-1.234)).toBe('\u22121.23');
  expect(delta(0.5)).toBe('+0.50');
  expect(delta(75.2)).toBe('+1:15.20');
  expect(delta(NaN)).toBe('');
});

test('units', () => {
  expect(distance(4830, 'kmh')).toBe('4.8 km');
  expect(distance(1609.344 * 3, 'mph')).toBe('3.0 miles');
  expect(speedValue(27.78, 'kmh')).toBe(100);
  expect(speedValue(-10, 'mph')).toBe(22);
});

test('the u unit becomes calc(), also inside font shorthands and negative numbers', () => {
  expect(css`a { width: 24u; }`).toBe('a { width: calc(var(--u)*24); }');
  expect(css`a { font: 600 74u/96u 'X'; }`).toBe("a { font: 600 calc(var(--u)*74)/calc(var(--u)*96) 'X'; }");
  expect(css`a { margin: -4u 0 .5u; }`).toBe('a { margin: calc(var(--u)*-4) 0 calc(var(--u)*.5); }');
  expect(css`a { color: #12au; b: url(u); transition: opacity .2s; }`).toContain('#12au');
  expect(css`a { inset: max(40u, env(x)); }`).toBe('a { inset: max(calc(var(--u)*40), env(x)); }');
});

test('pace-note colours: green fast, yellow, orange, red slow', () => {
  expect(gradeTone(6)).toBe(gradeTone(5));
  const tones = new Set([gradeTone(5), gradeTone(4), gradeTone(3), gradeTone(2)]);
  expect(tones.size).toBe(4);
  expect(gradeTone(1)).toBe(gradeTone(0));
  expect(noteTone(note({ kind: 'caution' }))).toBe(gradeTone(1));
});

test('the arrow bends more for every slower grade', () => {
  // direction of the arrowhead: angle between the base centre and the tip
  const heading = (grade: number) => {
    const nums = cornerArrow(grade, []).head.match(/-?\d+(\.\d+)?/g)!.map(Number);
    const [tx, ty, ax, ay, bx, by] = nums;
    const dx = tx - (ax + bx) / 2, dy = ty - (ay + by) / 2;
    return (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360; // 0 = straight up, 90 = right, 180 = back down
  };
  let last = 0;
  for (let grade = 6; grade >= 0; grade--) {
    const h = heading(grade);
    expect(h).toBeGreaterThan(last + 10);
    last = h;
  }
  expect(Math.round(heading(0))).toBe(180);
  // "tightens" hooks further round than the plain corner
  const tight = cornerArrow(3, ['tightens']).d, plain = cornerArrow(3, []).d;
  expect(tight.length).toBeGreaterThan(plain.length);
});

test('words for notes', () => {
  expect(noteWords(note({ dir: 'L', grade: 4, mods: ['tightens', 'dontcut'] }))).toEqual({ main: 'Left 4', extra: 'Tightens \u00b7 Don\u2019t cut' });
  expect(noteWords(note({ dir: 'R', grade: 0 })).main).toBe('Hairpin');
  expect(noteWords(note({ kind: 'fork', dir: 'L' }))).toEqual({ main: 'Fork', extra: 'Rough left' });
  expect(noteWords(note({ kind: 'jump' })).main).toBe('Jump');
});
