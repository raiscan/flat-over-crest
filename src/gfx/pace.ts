/**
 * Keeps the game smooth by itself: watches how often the graphics card falls behind the screen and draws fewer or more
 * dots. Fewer at once when pictures are being missed; more at calm moments (menus, pauses, camera cuts), one step at a time,
 * and for a few minutes not again a step that turned out too much. What was found out is remembered for the next visit.
 *
 * With fewer dots everything that rushes past goes soft, and only the car, which stands still in the picture, stays sharp.
 * So a quick screen (100, 144 pictures a second) takes the sharpness down to SHARP and no farther: below that only a machine
 * pays that falls behind SMOOTH, and with plenty of time to spare it gets a step back every ten seconds. Three steps down and still
 * too slow? Then a look from the very bottom tells whether it is the dots at all. If it is the processor, the sharpness comes back.
 * And whoever has ended up at the bottom, and is too slow even there, gets a look at the sharp picture in the menu now and then.
 */
export const LADDER = [0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.77, 0.85, 1];
const TOP = LADDER.length - 1;
/** from this step up the world looks sharp too */ const SHARP = LADDER.indexOf(0.85);
/** milliseconds from picture to picture, on average, with which nobody has to go below SHARP: 60 a second */ const SMOOTH = 1000 / 60;
const WINDOW = 90;

/** how ninety pictures went at one step */ interface Went { step: number; late: number; each: number }

export class Pace {
  private step: number; private last = 0; private quickest = 1000; private intervals: number[] = [];
  private late = 0; private idle = 0; private seen = 0; private spent = 0; private calmFor = 0; private calm = false; private left = false;
  /** the sharpest step for now: the one above it was too much, right after it was raised, and stays shut for a while */ private ceiling = TOP; private shut = 0; private raisedAt = -1e9;
  /** until when fewer dots are known to be no use: on the road, and at calm moments */ private hold = [0, 0];
  /** the last step we were sure of: three below it comes a look from the bottom. When the last one blamed the dots */ private known = TOP; private blamed = -1e9; private movedAt = 0;
  /** 1: at the very bottom, 2: back where it began, 3: as sharp as it was once. A few seconds that nobody has to remember. How it went before, and at the bottom */ looking = 0; private before: Went | null = null; private floor: Went | null = null;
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
    if (this.seen < WINDOW) return false;
    const { step, looking, before, floor } = this, kind = calm ? 1 : 0, idle = this.idle / this.seen, late = this.late / this.seen, each = this.spent / this.seen, went = { step, late, each }, behind = late > 0.16 && (step > SHARP || each > SMOOTH);
    const go = (to: number, looking = 0) => { this.step = to; this.looking = looking; this.movedAt = now; return true; }; this.fresh(); this.looking = 0;
    if (looking && before) { // seen from the bottom: the picture before was no slower, and twice so? Or the dots are to blame, and it goes on one step at a time
      const no = looking === 1 ? same(before, this.floor = went) : same(went, floor!), up = Math.max(this.known, SHARP);
      if (no && looking === 1) return go(before.step, 2);
      if (no && looking === 2 && up > step) return go(up, 3);
      this.known = no ? step : before.step;
      if (no) { this.hold[kind] = now + (floor!.each > before.each * 0.92 ? 300000 : 60000); return false; }
      this.blamed = now; if (step > before.step) return go(before.step);
      if (looking === 1) return !behind && before.step - 1 > step && go(before.step - 1);
    }
    if (behind && !step && calm && now - this.blamed > 300000) { this.before = this.floor = went; return go(SHARP, 2); }
    if (behind && step > 0 && now > this.hold[kind]) { // too much: down, two steps when it is bad
      if (now - this.raisedAt < 30000) { this.ceiling = step - 1; this.shut = now + 180000; }
      if (this.known - step > 2 && now - this.blamed > 60000) { this.before = went; return go(0, 1); }
      return go(Math.max(0, step - (late > 0.55 && each > SMOOTH * 1.35 ? 2 : 1)));
    }
    if (now > this.shut) this.ceiling = TOP;
    const room = calm ? this.calmFor > 500 && now - this.raisedAt > 1500 && (idle > 0.93 && late < 0.02 || step < SHARP && each < SMOOTH * 0.95) : step < SHARP && each < SMOOTH * 0.75 && now - this.movedAt > 10000;
    if (room && step < this.ceiling) { this.raisedAt = now; this.known = Math.max(this.known, step + 1); return go(step + 1); }
    return false;
  }
  /** Nobody looks at the world for a while, because a road is being made. What comes next is another scene. */
  leave() { this.left = true; }
  private fresh() { this.seen = this.late = this.idle = this.spent = 0; }
  /** Another scene: how quick the last one was says nothing about this one. A look that was cut short ends where it began, or as sharp as it was once if the dots seemed to be no trouble. */
  private again(now: number) { const short = this.looking > 0, from = this.before?.step ?? 0; if (short) this.step = from && this.looking > 1 ? this.known : from; this.fresh(); this.looking = 0; this.known = Math.max(this.step, SHARP); this.movedAt = now; return short; }
}
/** Was the sharper step about as quick as the softer one? Part of the share of dots given away has to come back as time, and more of it when even the softer one falls behind. */
const same = (a: Went, b: Went) => b.each > a.each * (1 - (b.late > 0.16 && b.each > SMOOTH ? 0.3 : 0.12) * (1 - (LADDER[b.step] / LADDER[a.step]) ** 2)) && a.late <= b.late * 1.25 + 0.05;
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
