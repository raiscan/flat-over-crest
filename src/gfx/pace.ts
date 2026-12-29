/**
 * Keeps the game smooth by itself: watches how often the graphics card falls behind the screen and draws fewer or more
 * dots. Fewer at once when pictures are being missed; more only at calm moments (menus, pauses, camera cuts), one step at
 * a time, and never again a step that turned out too much. What was found out is remembered for the next visit.
 *
 * With fewer dots everything that rushes past goes soft, and only the car, which stands still in the picture, stays sharp.
 * So a quick screen (100, 144 pictures a second) takes the sharpness down to SHARP and no farther: below that only a machine
 * pays that falls behind SMOOTH. And when fewer dots don't bring quicker pictures, because the processor is the slow part,
 * the sharpness comes back.
 */
export const LADDER = [0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.77, 0.85, 1];
/** from this step up the world looks sharp too */ const SHARP = LADDER.indexOf(0.85);
/** milliseconds from picture to picture, on average, with which nobody has to go below SHARP: 64 a second */ const SMOOTH = 1000 / 64;
const WINDOW = 90;

export class Pace {
  private step: number; private ceiling = LADDER.length - 1; private last = 0; private quickest = 1000; private intervals: number[] = [];
  private late = 0; private idle = 0; private seen = 0; private spent = 0; private calmFor = 0; private hold = 0; private raisedAt = -1e9; private calm = false;
  /** how each step went when it was last tried, and the step we have just come down from */ private tried: { late: number; each: number; at: number }[] = LADDER.map(() => ({ late: 0, each: 0, at: -1e9 })); private from = -1;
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
    const dt = this.watch(now); if (dt > 250 || dt <= 0 || calm !== this.calm) { this.calm = calm; return this.again(); } // the page was hidden or loading, or it is another scene
    this.seen++; this.spent += dt; if (dt > this.interval * 1.45 || waiting >= 2) this.late++; if (waiting === 0 && dt < this.interval * 1.2) this.idle++;
    this.calmFor = calm ? this.calmFor + dt : 0;
    if (this.seen < WINDOW) return false;
    const { step, from, tried } = this, late = this.late / this.seen, idle = this.idle / this.seen, each = this.spent / this.seen, top = LADDER.length - 1; this.fresh(); this.from = -1; tried[step] = { late, each, at: now };
    if (late > 0.16 && (step > SHARP || each > SMOOTH) && now > this.hold && step > 0) { // too much: down, two steps when it is bad
      if (now - this.raisedAt < 12000) this.ceiling = Math.max(0, step - 1);
      this.from = step; this.step = Math.max(0, step - (late > 0.55 && each > SMOOTH * 1.35 ? 2 : 1));
      for (let k = step + 3; k <= top; k++) if (this.same(k, step)) this.step = 0; // three steps for nothing: a look from the very bottom tells whether it's the dots at all
      return true;
    }
    if (from >= 0) { // here the way down ends
      let to = step; for (let k = step + 1; k <= top; k++) if ((k > step + 1 || k >= SHARP) && this.same(k, step)) to = k; // a sharper one was just as quick: the dots are not to blame
      if (to > step) this.hold = now + 120000;
      else if (from - step > 2) { // that was the look from the bottom, and it is the dots: as many as should just do
        const want = Math.max(SMOOTH, this.interval * 1.05), low = LADDER[step] ** 2, dots = low + (LADDER[from] ** 2 - low) * (want - each) / Math.max(0.1, tried[from].each - each);
        for (let k = step + 1; k < from; k++) if (LADDER[k] ** 2 <= dots) to = k;
      }
      if (to > step) { this.step = to; return true; }
    }
    const room = idle > 0.93 && late < 0.02 || step < SHARP && each < SMOOTH * 0.8;
    if (room && this.calmFor > 500 && step < this.ceiling && now - this.raisedAt > 1500) { this.step++; this.raisedAt = now; return true; }
    return false;
  }
  /** Was the sharper step about as quick as the softer one, a moment ago? Of the share of dots given away, nearly a third has to come back as time. */
  private same(sharp: number, soft: number) { const a = this.tried[sharp], b = this.tried[soft]; return b.at - a.at < 40000 && b.each > a.each * (1 - 0.3 * (1 - (LADDER[soft] / LADDER[sharp]) ** 2)) && a.late <= b.late * 1.25 + 0.03; }
  private fresh() { this.seen = this.late = this.idle = this.spent = 0; }
  /** Another scene: how quick the last one was says nothing about this one. A look from the bottom that was cut short ends where it began. */
  private again() { this.fresh(); for (const t of this.tried) t.at = -1e9; const back = this.from - this.step > 2; if (back) this.step = this.from; this.from = -1; return back; }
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
