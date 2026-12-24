/** The line from this browser to the table: a WebSocket, the common clock, and coming back when it breaks. */
import type { SimEvent } from '../contracts.ts';
import { TAKEN, type Entry, type FromGuest, type Side, type Table, type ToGuest } from './table.ts';

export type LinkState = 'off' | 'calling' | 'on' | 'full';
export interface LinkEvents { state(state: LinkState): void; table(table: Table, you: Side): void; pose(bytes: ArrayBuffer): void; event(race: number, event: SimEvent): void }

/** ms by which two honest clocks may drift apart in a few answers */
const DRIFT = 5;
/** the clock of the table, found by asking what time it is: the quickest answer of the last few is the best one */
export class Clock {
  private asks: { round: number; ahead: number }[] = [];
  /** ms to add to this computer's clock */ ahead = 0;
  /** ms there and back */ round = 0;
  get known(): boolean { return this.asks.length > 0; }
  answer(sent: number, got: number, theirs: number): void {
    const round = got - sent, ahead = theirs - (sent + got) / 2;
    // An answer is wrong by half its way at most. Two that cannot both be right: one of the computers has slept in between, and the older ones are worth nothing.
    if (this.asks.some(a => Math.abs(a.ahead - ahead) > (a.round + round) / 2 + DRIFT)) this.asks.length = 0;
    this.asks.push({ round, ahead }); if (this.asks.length > 24) this.asks.shift();
    const best = this.asks.reduce((a, b) => b.round < a.round ? b : a); this.ahead = best.ahead; this.round = best.round;
  }
  /** another line: ask anew. Until there is an answer the time stays what it was */
  clear(): void { this.asks.length = 0; }
}

const KEY = 'foc.two.key';
/** tells the table that it is us again, after a broken line and after loading the page again */
function key(fresh = false): string {
  try { const old = sessionStorage.getItem(KEY); if (old && !fresh) return old; } catch { /* no storage: a new seat after loading the page again */ }
  const made = Array.from({ length: 4 }, () => Math.floor(Math.random() * 2 ** 32).toString(36)).join('');
  try { sessionStorage.setItem(KEY, made); } catch { /* as above */ }
  return made;
}

export class Link {
  readonly clock = new Clock();
  state: LinkState = 'off';
  private socket: WebSocket | null = null;
  private timer = 0;
  private asked = 0;
  private key = key();
  /** `time` is this computer's clock, ms */
  constructor(private readonly url: string, private readonly on: LinkEvents, private readonly time = () => performance.now()) {}

  now(): number { return this.time() + this.clock.ahead; }

  open(entry: () => Entry): void {
    if (this.socket) return;
    if (this.state !== 'full') this.set('calling');
    const socket = this.socket = new WebSocket(this.url); socket.binaryType = 'arraybuffer';
    socket.onopen = () => { this.asked = 0; this.clock.clear(); this.send({ t: 'hello', key: this.key, entry: entry() }); this.ask(); };
    socket.onmessage = e => {
      if (typeof e.data !== 'string') { this.on.pose(e.data as ArrayBuffer); return; }
      const m = JSON.parse(e.data) as ToGuest;
      if (m.t === 'pong') this.clock.answer(m.at, this.time(), m.now);
      else if (m.t === 'table') { this.set('on'); this.on.table(m.table, m.you); }
      else if (m.t === 'event') this.on.event(m.race, m.event);
      else if (m.t === 'full') this.set('full');
    };
    socket.onclose = e => {
      if (this.socket !== socket) return;
      if (e.code === TAKEN) this.key = key(true); // a copy of this very tab sat down in our place: then we are somebody else
      this.socket = null; clearTimeout(this.timer);
      if (this.state !== 'full') this.set('calling');
      this.timer = window.setTimeout(() => this.open(entry), this.state === 'full' ? 2500 : 700);
    };
  }
  close(): void {
    clearTimeout(this.timer);
    const socket = this.socket; this.socket = null; this.set('off');
    if (socket) { try { if (socket.readyState === 1) socket.send('{"t":"bye"}'); socket.close(); } catch { /* it was gone already */ } }
  }
  send(m: FromGuest): void { if (this.socket?.readyState === 1) this.socket.send(JSON.stringify(m)); }
  /** a car; when the line is so slow that the last ones still wait, this one is not worth sending */
  sendPose(bytes: ArrayBuffer): void { if (this.socket?.readyState === 1 && this.socket.bufferedAmount < 8192) this.socket.send(bytes); }

  private ask(): void {
    clearTimeout(this.timer);
    this.send({ t: 'ping', at: this.time() });
    this.timer = window.setTimeout(() => this.ask(), ++this.asked < 10 ? 120 : 1000);
  }
  private set(state: LinkState): void { if (this.state !== state) { this.state = state; this.on.state(state); } }
}
