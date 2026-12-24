/** The driving help: eight kinds of it, each in four strengths, and the levels that set them all at once. */
import type { AidStep, Aids, HelpLevel, Settings } from '../contracts.ts';

const all = (n: AidStep, but: Partial<Aids> = {}): Aids => ({ brakes: n, spin: n, slides: n, counter: n, turning: n, bends: n, lane: n, jumps: n, ...but });

/**
 * From one level to the next the car takes over a little more: first what the wheels do, then the turning, then the speed, at last the steering wheel.
 * tools/clumsy.ts sends simulated beginners over all roads. How often a child has to be put back on them, all ten together: 186, 103, 55, 21, 6, 0.
 */
export const LEVELS: Readonly<Record<Exclude<HelpLevel, 'custom'>, Aids>> = {
  off: all(0),
  light: all(1, { turning: 0, bends: 0, lane: 0 }),
  medium: all(2, { lane: 0 }),
  strong: all(3, { lane: 0 }),
  extra: all(3, { lane: 2 }),
  full: all(4),
};

export const aidsOf = (s: Pick<Settings, 'help' | 'aids'>): Aids => (s.help === 'custom' ? s.aids : LEVELS[s.help]);
