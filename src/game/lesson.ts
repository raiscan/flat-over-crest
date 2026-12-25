/** Watches one run for what its test in the career asks: how often something was hit, and whether the car stands where it should. */
import type { Goal } from '../shared/career.ts';

/** the flags stand this far before the arch (src/stage/props.ts) */
const FLAGS = 12;

export class Lesson {
  /** knocks so far, and rescues */
  bumps = 0;
  /** how often the tail came round after a swing away from the bend */
  flicks = 0;
  private calm = 0; private stood = 0; private hint = '';
  constructor(readonly goal: Goal) {}

  /** something was hit, metres per second. True when it counts: a scrape along a fence is one knock, not ten */
  knock(speed: number): boolean {
    if (this.goal !== 'bumps' || speed < 2.5 || this.calm > 0) return false;
    this.calm = 0.7; this.bumps++; return true;
  }

  /** `past`: metres beyond the arch. 'there' = it stands still between flags and arch; 'again' = much too far, so it may have another go */
  step(dt: number, past: number, speed: number, tell: (text: string) => void): 'drive' | 'there' | 'again' {
    this.calm = Math.max(0, this.calm - dt); if (this.goal !== 'stop') return 'drive';
    if (past > 45) { this.stood = 0; this.hint = ''; return 'again'; }
    const still = speed < 0.25; this.stood = still ? this.stood + dt : 0;
    const hint = past > 1 ? 'Too far! Go back a bit.' : this.stood > 0.6 && past < -FLAGS - 0.5 && past > -90 ? 'A bit further!' : '';
    if (hint !== this.hint) { this.hint = hint; if (hint) tell(hint); }
    return this.stood >= 0.4 && past <= 1 && past >= -FLAGS - 0.5 ? 'there' : 'drive';
  }
}
