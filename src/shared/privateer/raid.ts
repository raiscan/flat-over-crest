/**
 * Dust Run in the career for grown-ups: every ten weeks, for whoever drives in the Club class or above. The eight stages of the normal game (src/shared/dust.ts), driven once each. What breaks stays
 * broken until somebody mends it, and in the camp at night there is less time for that than in any service park. Nobody is ever out: whoever is late starts late.
 */
import { hash32 } from '../rng.ts';
import { CLASSES, classOf, small, type Class } from './events.ts';
import { BREAK } from './strip.ts';

export const RAID = 'Dust Run';
/** weeks from one to the next */ export const RAID_EVERY = 10;
/** minutes in the camp, whatever the class */ export const CAMP = 14;
/** what it costs, and what the first eight get, next to a rally of the same class: it is twice as long, and far from home */
const ENTRY = 2.5, PURSE = 3;

export interface Raid { cls: Class; entry: number; prizes: number[] }
const holds = (seed: number, week: number): boolean => (week + (hash32(seed, 211) >>> 0)) % RAID_EVERY === 0;
/** the one of this weekend; null: there is none, or it is still closed */
export function raidOf(seed: number, week: number, open: number): Raid | null { if (open < 2 || !holds(seed, week)) return null; const cls = CLASSES[open - 1]!; return { cls, entry: small(cls.entry * ENTRY), prizes: cls.prizes.map(p => small(p * PURSE)) }; }
/** weeks until the next one */
export const untilRaid = (seed: number, week: number): number => { let n = 0; while (!holds(seed, week + n)) n++; return n; };
/** minutes between two roads of an event */
export const minutesFor = (e: { kind: string; id: string }): number => (e.kind === 'raid' ? CAMP : e.kind === 'strip' ? BREAK : classOf(e.id).minutes);
