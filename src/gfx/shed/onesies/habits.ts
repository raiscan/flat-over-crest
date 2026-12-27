/** One set of working parts per board. Adjust targets before solving and attach anything loose afterwards. */
import type { Moment, Place } from '../index.ts';
import { angles, type Figure, offset, turn } from '../crew.ts';
export type { CoDriverId } from '../../../contracts.ts';

export interface Fitting {
  m: Moment;
  pig: Figure; driver: Figure;
  head: Place; chest: Place; book: Place;
  /** Left then right. Five pleats on each side. suit_0..7 begin on the chest. */
  ears: Place[]; wings: Place[]; parts: Place[];
  /** From trick readiness, seconds 0 to 3. Beat is sin(31 * phase). */
  phase: number; beat: number;
  /** How far up, arms out (including falls), landing recoil (negative on visor), absolute recoil, breeze. */
  ride: number; spread: number; recoil: number; land: number; wind: number;
  /** Fraction of the fall, how far off the board. Pitch and roll in radians. */
  k: number; off: number; pitch: number; roll: number;
  /** Standing beside the board, or just the helmet on the pad. */
  standing: boolean; parked: boolean;
}
export interface Habits {
  before?(f: Fitting): void;
  /** Leave spread at or above .67 to keep wing parts showing through a glide. */
  after?(f: Fitting): void;
  /** Extra metres to either side of the visor for wide or webbed feet. */
  toeRoom?: number;
  /** Which suit parts stay with the helmet alone. */
  helmet?: readonly number[];
}

/** Relative to a solved part. Use a different destination. */
export function attach(p: Place, parent: Place, x = 0, y = 0, z = 0, yaw = 0, pitch = 0, roll = 0) {
  offset(p.at, parent.at, parent.q, x, y, z);
  angles(p.q, yaw, pitch, roll); turn(p.q, parent.q, p.q);
}
