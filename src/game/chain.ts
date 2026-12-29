/** Ninety seconds then the rest of this chain. Pay as things happen, so a spill can never cost a rose. */
import { Hit, type RingHit, type SimEvent, type VehicleState } from '../contracts.ts';
import { STEP } from './rules.ts';

export const ROUND = 90, CUPS = [2, 20, 31] as const;
const HZ = 1 / STEP, BELL = ROUND * HZ, WINDOW = 3.4 * HZ;
const REPEAT = [1, .7, .49, .34, .25];
const JUMP = 1, TRICK = 2, WHEELS = 3, SLIDE = 4;
type Move = typeof JUMP | typeof TRICK | typeof WHEELS | typeof SLIDE | RingHit;
export type Tally = Pick<Chain, 'score' | 'roses' | 'cups' | 'highest'>;
export type Board = Tally & Pick<Chain, 'seconds' | 'chain' | 'bar' | 'gain' | 'held'>;

export class Chain {
  score = 0; roses = 0; cups = 0; highest = 0;
  seconds = ROUND; chain = 0; bar = 0; gain = 0; held = false; done = false;
  shout: 'ole' | 'ooh' | '' = '';
  private tick = 0; private left = 0; private span = WINDOW;
  private last = -1; private again = 0; private at = -1000; private bumped = -1000;
  private recovering = false; private ready = 0;
  private air = 0; private trick = false; private two = 0; private slide = 0; private still = 0; private roof = 0;

  private add(what: Move, value: number, direct = true) {
    // The next tile is worth points but doesn't turn an unbroken slide into a new trick.
    if (direct) {
      const same = this.last === what;
      if (!this.chain) this.chain = 1;
      else if (!same) this.chain = Math.min(8, this.chain + 1);
      this.again = same ? Math.min(REPEAT.length - 1, this.again + 1) : 0;
      if (!same || this.tick - this.at >= .8 * HZ) this.gain = 0;
      this.last = what; this.at = this.tick; this.highest = Math.max(this.highest, this.chain);
      // Shorter after the bell. A falling row still holds the bar for you.
      this.left = this.span = Math.round(Math.max(1.2 * HZ, WINDOW - Math.max(0, this.tick - BELL) * .17));
    }
    const extra = 10 * Math.max(1, Math.round(value * (direct ? REPEAT[this.again] : .4) / 10));
    this.gain += extra; this.score += this.chain * extra;
    // Give a first rose for a good jump. From there, another every 3,100 points.
    this.roses = Math.floor((this.score + 2570) / 3100);
    while (this.cups < CUPS.length && this.roses >= CUPS[this.cups]) { this.cups++; this.shout = 'ole'; }
  }

  rescue() {
    this.mistake();
    this.air = this.two = this.slide = 0; this.trick = false; this.recovering = true;
  }

  mistake() {
    // A roof, the hop back and a button tap can all be the same mishap.
    if (this.done || !this.chain || this.tick - this.bumped < 1.7 * HZ) return;
    this.bumped = this.tick; this.chain = Math.max(1, this.chain - 1);
    this.shout = 'ooh'; this.gain = 0;
  }

  step(c: VehicleState, events: readonly SimEvent[], start: number, falling: boolean) {
    if (this.done) return;
    this.tick++; this.seconds = Math.max(0, (BELL - this.tick) * STEP);
    const speed = Math.hypot(c.vel[0], c.vel[2]), w = c.wheels;
    let wheels = 0, side = 0;
    for (let j = 0; j < w.length; j++) if (w[j].contact) { wheels++; side += w[j].slipLat; }
    for (let i = start; i < events.length; i++) {
      const e = events[i];
      if (e.type === 'smash') this.add(e.kind, e.kind === Hit.Tin ? 230 : e.kind === Hit.Loo ? 145 : e.kind === Hit.Domino ? e.direct ? 110 : 55 : 170, e.direct);
      // The jet can relight as often as you like. The crowd gives it the same four seconds as the jack.
      if (e.type === 'trick' && !this.recovering && this.tick >= this.ready && speed > 1.5) {
        this.ready = this.tick + 4 * HZ;
        if (this.air || c.airTime) this.trick = true;
        this.add(TRICK, this.trick ? 420 : 190);
      }
    }
    if (this.air && !c.airTime) {
      if (this.air > .22 && !c.upsideDown) {
        this.add(JUMP, 65 + Math.min(1.85, this.air) * 385);
        if (this.trick || this.air > 1.15) this.shout = 'ole';
        else if (wheels === 1 && this.air > .65) this.shout ||= 'ooh';
      }
      this.trick = false;
    }
    // Long springs can still touch on the way up. Wait for the way down.
    this.air = this.recovering ? 0 : c.airTime;
    if (this.recovering && wheels && !c.airTime && c.vel[1] <= 0) this.recovering = false;
    this.two = wheels === 2 && !c.upsideDown && speed > 3 ? this.two + STEP : 0;
    if (this.two > .42) { this.add(WHEELS, 175); this.two = -.68; }
    this.slide = wheels >= 2 && speed > 6 && Math.abs(side) > Math.max(3, speed * .29) * wheels ? this.slide + STEP : 0;
    if (this.slide > .46) { this.add(SLIDE, 145); this.slide = -.81; }
    this.still = speed < 1 && !c.airTime ? this.still + 1 : 0;
    this.roof = c.upsideDown && Math.abs(c.vel[1]) < 2.2 ? this.roof + 1 : 0;
    if (this.still === 156 || this.roof === 18) this.mistake();
    this.held = falling && this.chain > 0;
    if (!this.held && this.left && this.tick !== this.at) this.left--;
    this.bar = this.left / this.span;
    if (!this.left) {
      this.chain = this.gain = 0;
      this.done = !this.seconds;
    }
  }
}

/** No other book should have to give up a ghost or a key to fit this one in. */
const KEY = 'foc.v1.bullring';
const kept = (n: unknown) => typeof n === 'number' && Number.isSafeInteger(n) && n > 0 ? n : 0;
export class Best {
  private high = 0; private beaten = 0; private flowers = 0;
  private seen: string | null = null;
  constructor(private readonly storage: () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = () => localStorage) {}
  private read() {
    try {
      const value = this.storage().getItem(KEY);
      // Keep a score we couldn't write, unless another window has changed or wiped the book.
      if (value === this.seen) return;
      this.seen = value;
      this.high = this.beaten = this.flowers = 0;
      const book = value && JSON.parse(value);
      // The first book had only a number in it.
      this.high = kept(typeof book === 'number' ? book : book?.score);
      this.beaten = kept(book?.trucks); this.flowers = kept(book?.roses);
    } catch { /* Keep it for the visit. */ }
  }
  get score() { this.read(); return this.high; }
  get trucks() { this.read(); return this.beaten; }
  get roses() { this.read(); return this.flowers; }
  finish(score: number, trucks = 0, roses = 0) {
    this.read();
    if (kept(score) <= this.high && kept(trucks) <= this.beaten && kept(roses) <= this.flowers) return false;
    this.high = Math.max(this.high, kept(score)); this.beaten = Math.max(this.beaten, kept(trucks)); this.flowers = Math.max(this.flowers, kept(roses));
    const value = this.beaten || this.flowers ? JSON.stringify({ score: this.high, trucks: this.beaten, roses: this.flowers }) : String(this.high);
    try { this.storage().setItem(KEY, value); this.seen = value; } catch { /* As above. */ }
    return true;
  }
  reset() {
    this.high = this.beaten = this.flowers = 0;
    try { this.storage().removeItem(KEY); this.seen = null; } catch { /* Storage switched off. */ }
  }
}
