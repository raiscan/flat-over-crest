import type { Hill } from '../shared/climb.ts';

const ramp = (s: number, a: number, b: number) => s < a ? 0 : s < b ? (s - a) * (s - a) / (2 * (b - a)) : s - (a + b) / 2;
const grade = (s: number) => .79 * ramp(s, 30, 42) + .33 * ramp(s, 57, 81) - 1.12 * ramp(s, 98, 108);

export function meadow(hill: Hill, x: number, s: number) {
  return hill.rise * grade(Math.min(s, hill.length)) / grade(hill.length);
}
