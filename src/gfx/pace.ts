/**
 * Keeps the game smooth by itself: watches how often the graphics card falls behind the screen and draws fewer or more
 * dots. Fewer at once when pictures are being missed; more only at calm moments (menus, pauses, camera cuts), one step at
 * a time, and never again a step that turned out too much. What was found out is remembered for the next visit.
 */
export const LADDER = [0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.77, 0.85, 1];
const WINDOW = 90;

export class Pace {
  private step: number; private ceiling = LADDER.length - 1; private last = 0; private quickest = 1000; private intervals: number[] = [];
  private late = 0; private idle = 0; private seen = 0; private spent = 0; private calmFor = 0; private hold = 0; private before = { late: 1, each: 0 }; private vain = 0; private judge = false; private raisedAt = -1e9;
  constructor(start: number) { this.step = nearest(start); }
  get scale() { return LADDER[this.step]; }
  /** milliseconds between two pictures of the screen itself, as far as we have seen */
  get interval() { return Math.max(6, this.quickest > 100 ? 16.7 : this.quickest); }

  /** frames in which nothing heavy was drawn show how fast the screen really is */
  watch(now: number) { const dt = now - this.last; this.last = now; if (dt < 3.5 || dt > 60) return dt; this.intervals.push(dt); if (this.intervals.length > 48) this.intervals.shift(); if (this.intervals.length >= 24) { const s = [...this.intervals].sort((a, b) => a - b), q = s[Math.floor(s.length * 0.3)]; if (q < this.quickest) this.quickest = q; } return dt; }

  /**
   * Once per picture, before drawing. `waiting` = pictures sent earlier that the card has not finished yet.
   * Returns true when the scale has changed.
   */
  frame(now: number, waiting: number, calm: boolean): boolean {
    const dt = this.watch(now); if (dt > 250 || dt <= 0) { this.fresh(); return false; } // the page was hidden or loading
    this.seen++; this.spent += dt; if (dt > this.interval * 1.45 || waiting >= 2) this.late++; if (waiting === 0 && dt < this.interval * 1.2) this.idle++;
    this.calmFor = calm ? this.calmFor + dt : 0;
    if (this.seen < WINDOW) return false;
    const late = this.late / this.seen, idle = this.idle / this.seen, each = this.spent / this.seen; this.fresh();
    if (this.judge) { // did the last step down help at all? if not, the processor is the slow part and sharpness is not to blame
      this.judge = false; if (late > this.before.late * 0.8 && each > this.before.each * 0.95) { if (++this.vain >= 2) { this.hold = now + 60000; this.vain = 0; } } else this.vain = 0;
    }
    if (late > 0.16 && now > this.hold && this.step > 0) { // too much: down, two steps when it is bad
      if (now - this.raisedAt < 12000) this.ceiling = Math.max(0, this.step - 1);
      this.before = { late, each }; this.judge = true; this.step = Math.max(0, this.step - (late > 0.55 ? 2 : 1)); return true;
    }
    if (idle > 0.93 && late < 0.02 && this.calmFor > 500 && this.step < this.ceiling && now - this.raisedAt > 1500) { this.step++; this.raisedAt = now; return true; }
    return false;
  }
  private fresh() { this.seen = this.late = this.idle = this.spent = 0; }
}
export const nearest = (scale: number) => { let k = 0; LADDER.forEach((s, i) => { if (Math.abs(s - scale) < Math.abs(LADDER[k] - scale)) k = i; }); return k; };
/** a careful first guess: about four million dots, whatever the screen */
export const firstScale = (width: number, height: number) => Math.min(1, Math.sqrt(3.4e6 / Math.max(1, width * height)));

const KEY = 'foc.v1.pace';
export function remembered(id: string): number | null { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '{}')[id]; return typeof v === 'number' && v >= 0.3 && v <= 1 ? v : null; } catch { return null; } }
export function remember(id: string, scale: number) { try { const all = JSON.parse(localStorage.getItem(KEY) ?? '{}'); all[id] = scale; localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* private window */ } }

/** counts pictures the graphics card still has to finish */
export class Backlog {
  private marks: WebGLSync[] = [];
  constructor(private gl: WebGL2RenderingContext) {}
  waiting(): number { const gl = this.gl; while (this.marks.length && gl.getSyncParameter(this.marks[0], gl.SYNC_STATUS) === gl.SIGNALED) gl.deleteSync(this.marks.shift()!); return this.marks.length; }
  mark() { if (this.marks.length > 6) this.gl.deleteSync(this.marks.shift()!); const s = this.gl.fenceSync(this.gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (s) this.marks.push(s); this.gl.flush(); }
}
