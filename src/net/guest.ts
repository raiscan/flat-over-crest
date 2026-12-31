/** One player's end of a race together: sits down at a host's table, keeps the common clock, and comes back when the line breaks. The host has one of these as well, on a line inside the own computer. */
import type { SimEvent } from '../contracts.ts';
import { Clock } from './clock.ts';
import type { Line } from './line.ts';
import { PATIENCE, type FromGuest, type Hello, type Party } from './party.ts';
import { properFromHost } from './proper.ts';

/** `full` goes on asking, `build`, `left` and `silent` do not. `silent`: the host has never said a word, so there may be something between the two computers */
export type GuestState = 'off' | 'calling' | 'on' | 'full' | 'build' | 'left' | 'silent';
export interface GuestEvents { state(state: GuestState): void; party(party: Party, you: number): void; pose(bytes: ArrayBuffer, from: number): void; event(race: number, from: number, event: SimEvent): void }

/** ms: after a broken line, and while all places are taken */ const AGAIN = 700, LATER = 2500;
/** so many wrong words in a row are no game of ours */ export const RUBBISH = 100;
const KEY = 'foc.party.key';
/** tells the host that it is us again, after a broken line and after loading the page again */
function key(fresh = false): string {
  try { const old = sessionStorage.getItem(KEY); if (old && !fresh) return old; } catch { /* no storage: a new seat after loading the page again */ }
  const made = Array.from({ length: 4 }, () => Math.floor(Math.random() * 2 ** 32).toString(36)).join('');
  try { sessionStorage.setItem(KEY, made); } catch { /* as above */ }
  return made;
}

export class Guest {
  readonly clock = new Clock();
  state: GuestState = 'off';
  /** what the host plays, when it is not what we play */ theirBuild = '';
  private line: Line | null = null;
  private again: ReturnType<typeof setTimeout> | undefined;
  private asking: ReturnType<typeof setTimeout> | undefined;
  /** runs while nobody answers */ private waiting: ReturnType<typeof setTimeout> | undefined;
  /** the host has said something */ private met = false;
  private asked = 0;
  private wrong = 0;
  private you = -1;
  private others: number[] = [];
  private key = key();
  /** `time` is this computer's clock, ms; `patience`: how long to try to reach a host that does not answer */
  constructor(private readonly on: GuestEvents, private readonly time = () => performance.now(), private readonly patience = PATIENCE) {}

  /** the host's clock */
  now(): number { return this.time() + this.clock.ahead; }

  open(dial: () => Line, hello: () => Omit<Hello, 't' | 'key'>): void {
    if (this.line) return; if (this.state !== 'full') this.set('calling'); this.waiting ??= setTimeout(() => this.end(this.met ? 'left' : 'silent'), this.patience);
    const line = this.line = dial(), mine = () => this.line === line;
    line.hear({
      open: () => { if (!mine()) return; this.asked = this.wrong = 0; this.clock.clear(); this.say({ t: 'hello', key: this.key, ...hello() }); this.ask(); },
      word: text => { if (mine()) this.word(text); },
      pose: bytes => { if (mine() && this.others.length === 1) this.on.pose(bytes, this.others[0]!); },
      gone: () => { if (!mine()) return; this.line = null; clearTimeout(this.asking); if (this.state !== 'full') this.set('calling'); this.waiting ??= setTimeout(() => this.end(this.met ? 'left' : 'silent'), this.patience); this.again = setTimeout(() => this.open(dial, hello), this.state === 'full' ? LATER : AGAIN); },
    });
  }
  close(): void { this.say({ t: 'bye' }); this.end('off'); }
  send(m: FromGuest): void { if (this.state === 'on') this.say(m); }
  /** a car. The bytes may be used again */
  sendPose(bytes: ArrayBuffer): void { if (this.state === 'on') this.line?.pose(bytes); }

  private say(m: FromGuest): void { this.line?.say(JSON.stringify(m)); }
  private word(text: string): void {
    let m: unknown; try { m = JSON.parse(text); } catch { /* not proper either */ }
    if (!properFromHost(m)) { if (++this.wrong >= RUBBISH) this.line?.close(); return; } this.wrong = 0; this.met = true;
    if (m.t === 'pong') this.clock.answer(m.at, this.time(), m.now);
    else if (m.t === 'party') { this.answered(); this.you = m.you; this.others = m.party.seats.flatMap((s, i) => s && i !== m.you ? [i] : []); this.set('on'); this.on.party(m.party, m.you); }
    else if (m.t === 'event') this.on.event(m.race, m.from, m.event);
    else if (m.t === 'no') { this.answered(); this.theirBuild = m.build; if (m.why === 'build') this.end('build'); else this.set('full'); }
    else if (m.t === 'taken') this.key = key(true); // a copy of this very page sat down in our place: then we are somebody else
    else this.end('left');
  }
  private answered(): void { clearTimeout(this.waiting); this.waiting = undefined; }
  private end(state: GuestState): void { this.met = false; this.answered(); clearTimeout(this.again); clearTimeout(this.asking); const { line } = this; this.line = null; line?.close(); this.set(state); }
  private ask(): void { this.say({ t: 'ping', at: this.time() }); this.asking = setTimeout(() => this.ask(), ++this.asked < 10 ? 120 : 1000); }
  private set(state: GuestState): void { if (this.state !== state) { this.state = state; this.on.state(state); } }
}
