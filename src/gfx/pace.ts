/**
 * Keeps the game smooth by itself: watches how often the graphics card falls behind the screen and draws fewer or more
 * dots. Fewer at once when pictures are being missed; more at calm moments (menus, pauses, camera cuts), one step at a time,
 * and for a few minutes not again a step that turned out too much. What was found out is remembered for the next visit.
 *
 * With fewer dots everything that rushes past goes soft, and only the car, which stands still in the picture, stays sharp.
 * So a quick screen (100, 144 pictures a second) takes the sharpness down to SHARP and no farther: below that only a machine
 * pays that can't hold 60, and as soon as it shows more it gets a step back, on the road too. Three steps down and still too slow?
 * Then a look from the very bottom and one at SHARP tell whether it is the dots at all. If it is the processor, SHARP stays.
 * And whoever has ended up at the bottom, and is too slow even there, gets a look at SHARP in the menu now and then. On the road
 * only when the bottom turns out as slow as the picture the verdict came from: then it was a moment that deceived.
 */
export const LADDER = [0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.77, 0.85, 1];
const TOP = LADDER.length - 1;
/** from this step up the world looks sharp too */ const SHARP = LADDER.indexOf(0.85);
/** milliseconds from picture to picture, on average, with which nobody has to go below SHARP: 60 a second, with a little room for a clock that wobbles */ const SMOOTH = 17.2;
/** a verdict takes ninety pictures, or a second and a half */ const WINDOW = 90, LONG = 1500;

/** how it went at one step */ interface Went { step: number; late: number; each: number }

export class Pace {
  private step: number; private last = 0; private quickest = 1000; private intervals: number[] = [];
  private late = 0; private idle = 0; private seen = 0; private spent = 0; private calmFor = 0; private calm = false; private left = false;
  /** the sharpest step for now: the one above it was too much, right after it was raised, and stays shut for a while */ private ceiling = TOP; private shut = 0; private raisedAt = -1e9;
  /** until when fewer dots are known to be no use: on the road, and at calm moments */ private hold = [0, 0];
  /** the last step we were sure of: three below it comes a look from the bottom, and at once if the last one did not blame the dots. When one did */ private known = TOP; private doubt = false; private blamed = -1e9; private movedAt = 0;
  /** 1: at the very bottom, 2: at SHARP. A few seconds that nobody has to remember. How it went before, how at the bottom, and the step to go back to */ looking = 0; private before: Went | null = null; private floor: Went | null = null; private back = 0;
  constructor(start: number) { this.step = this.known = nearest(start); }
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
    const dt = this.watch(now); if (dt > 250 || dt <= 0 || calm !== this.calm || this.left) { this.calm = calm; this.left = false; return this.again(now); } // the page was hidden or loading, or it is another scene
    this.seen++; this.spent += dt; if (dt > this.interval * 1.45 || waiting >= 2) this.late++; if (waiting === 0 && dt < this.interval * 1.2) this.idle++;
    this.calmFor = calm ? this.calmFor + dt : 0;
    if (this.seen < WINDOW && this.spent < LONG) return false;
    const { step, looking, before, floor } = this, kind = calm ? 1 : 0, idle = this.idle / this.seen, late = this.late / this.seen, each = this.spent / this.seen, went = { step, late, each }, behind = late > 0.16 && (step > SHARP || each > SMOOTH);
    const go = (to: number, looking = 0) => { this.step = to; this.looking = looking; this.movedAt = now; return true; }; this.fresh(); this.looking = 0;
    if (looking === 1) { // from the bottom: was the picture before as quick? Then SHARP may be too. If not, the dots are to blame, and it goes on one step at a time
      if (same(before!, this.floor = went)) return go(SHARP, 2);
      this.doubt = false; this.known = before!.step; this.blamed = now; return !behind && this.known - 1 > step && go(this.known - 1);
    }
    if (looking === 2) { // from SHARP: just as quick? Then it stays, and what was said about the dots before was wrong. Otherwise back to where it began. The next look comes without three steps before it, but not soon
      this.doubt = true; this.hold[kind] = now + (this.hold[kind] ? 300000 : 30000); if (!same(went, floor!)) return go(this.back); this.blamed = -1e9; return false;
    }
    if (behind && now > this.hold[kind]) { // too much: down
      if (!step) { this.floor = went; this.back = 0; return (calm || !!before && before.step > 3 && same(before, went)) && go(SHARP, 2); } // a verdict that fell below .6 is no measure: too few dots lie between
      if (now - this.raisedAt < 30000) { this.ceiling = step - 1; this.shut = now + 180000; }
      if ((this.doubt || this.known - step > 2) && now - this.blamed > 60000) { this.before = went; this.back = step; return go(0, 1); }
      return go(step - 1);
    }
    if (now > this.shut) this.ceiling = TOP;
    const spare = step < SHARP && each < (calm && this.interval < 12 ? SMOOTH : 16.5) /* more than 60, so the screen is a quick one. On one that is known to be quick 60 will do in the menu: some browsers take every second beat and never show more */, room = calm ? this.calmFor > 500 && now - this.raisedAt > 1500 && (spare || idle > 0.93 && late < 0.02) : spare && now - this.movedAt > 10000;
    if (room && step < this.ceiling) { this.raisedAt = now; this.known = Math.max(this.known, step + 1); return go(step + 1); }
    return false;
  }
  /** Nobody looks at the world for a while, because a road is being made. What was too much on the last one says nothing about the next. */
  leave() { this.left = true; this.doubt = false; this.before = null; this.hold = [0, 0]; this.ceiling = TOP; this.raisedAt = this.blamed = -1e9; }
  private fresh() { this.seen = this.late = this.idle = this.spent = 0; }
  /** Another scene: how quick the last one was says nothing about this one. A look that was cut short ends where it began. */
  private again(now: number) { const short = this.looking > 0; if (short) this.step = this.back; this.fresh(); this.looking = 0; this.known = Math.max(this.step, SHARP); this.movedAt = now; return short; }
}
/** Was the sharper step about as quick as the softer one? Part of the share of dots given away has to come back as time, and more of it when even the softer one falls behind. */
const same = (a: Went, b: Went) => b.each > a.each * (1 - (b.late > 0.16 && b.each > SMOOTH ? 0.2 : 0.08) * (1 - (LADDER[b.step] / LADDER[a.step]) ** 2));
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
