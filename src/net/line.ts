/**
 * The line between two games. Two things go over it: words, which all arrive and in order, and poses, of which a lost one is not sent again and one may overtake the other.
 *
 * `direct` is the real one: WebRTC, which every browser has built in, from one computer straight to the other. It needs one note each way before it stands; how those
 * travel is somebody else's business (home.ts). Nobody outside is ever asked for help. `inside` has both ends in one computer: the host sits at the own table like that, and the tests need no network.
 */
export interface Heard { open(): void; word(text: string): void; pose(bytes: ArrayBuffer): void; /** once, and nothing after it */ gone(): void }
export interface Line { /** whatever has come before that was kept */ hear(on: Heard): void; say(text: string): void; /** the bytes may be used again afterwards */ pose(bytes: ArrayBuffer): void; close(): void }
export interface Exchange {
  /** our end; `carry` takes our note there and brings back theirs */ call(carry: (note: string) => Promise<string>): Line;
  /** the other end, for a note that has come */ answer(note: string): Promise<{ note: string; line: Line }>;
}

/** a bad line, for tests: ms each way, and the share of poses that get lost */
export const trouble = { delay: 0, jitter: 0, loss: 0 };
/** longer than anything a game of ours says */ const LONG = 65536;

abstract class End implements Line {
  private on: Heard | null = null;
  private readonly early: (() => void)[] = [];
  private last = 0;
  protected state: 'calling' | 'open' | 'gone' = 'calling';
  /** `rough`: trouble counts here */
  constructor(private readonly rough: boolean) {}
  hear(on: Heard): void { this.on = on; for (const f of this.early.splice(0)) f(); }
  abstract say(text: string): void;
  abstract pose(bytes: ArrayBuffer): void;
  abstract close(): void;

  private tell(what: () => void): void { if (this.on) what(); else this.early.push(what); }
  protected opened(): void { if (this.state !== 'calling') return; this.state = 'open'; this.tell(() => this.on!.open()); }
  protected ended(): void { if (this.state === 'gone') return; this.state = 'gone'; this.tell(() => this.on!.gone()); }
  protected heard(what: string | ArrayBuffer): void {
    const tell = () => { if (this.state === 'open') this.tell(() => { if (typeof what === 'string') this.on!.word(what); else this.on!.pose(what); }); };
    if (!this.rough || !(trouble.delay || trouble.jitter || trouble.loss)) { tell(); return; }
    if (typeof what !== 'string') { if (Math.random() >= trouble.loss) setTimeout(tell, trouble.delay + Math.random() * trouble.jitter); return; }
    this.after(tell);
  }
  /** now, or on a bad line when its turn comes */
  protected after(tell: () => void): void {
    if (!this.rough || !(trouble.delay || trouble.jitter || this.queue.length)) { tell(); return; }
    this.last = Math.max(this.last + 0.01, performance.now() + trouble.delay + Math.random() * trouble.jitter); this.queue.push({ at: this.last, tell }); this.wake();
  }
  /** one queue and one timer, so that no word overtakes another: timers of their own are rounded and swap places */
  private readonly queue: { at: number; tell: () => void }[] = []; private awake = false;
  private wake(): void {
    if (this.awake || !this.queue.length) return; this.awake = true;
    setTimeout(() => { this.awake = false; while (this.queue.length && this.queue[0]!.at <= performance.now() + 0.5) this.queue.shift()!.tell(); this.wake(); }, Math.max(0, this.queue[0]!.at - performance.now()));
  }
}

class Inside extends End {
  other!: Inside;
  /** never in the middle of what the other end is just doing */
  start(): void { queueMicrotask(() => this.opened()); }
  say(text: string): void { if (this.state !== 'gone') queueMicrotask(() => this.other.heard(text)); }
  pose(bytes: ArrayBuffer): void { if (this.state === 'gone') return; const sent = trouble.delay || trouble.jitter ? bytes.slice(0) : bytes; queueMicrotask(() => this.other.heard(sent)); }
  close(): void {
    if (this.state === 'gone') return; const { other } = this; this.ended(); queueMicrotask(() => other.after(() => other.ended()));
  }
}
/** both ends in one computer; `rough`: with what `trouble` says */
export function inside(rough = false): [Line, Line] { const a = new Inside(rough), b = new Inside(rough); a.other = b; b.other = a; a.start(); b.start(); return [a, b]; }

/** ms: a note is complete when nothing more is found, or after so long; a line that does not stand after `STAND` never will */
const GATHER = 3000, STAND = 12000;
/** a pose is not worth sending while so many bytes still wait */ const FULL = 8192;
class Direct extends End {
  private readonly words: Partial<Record<'word' | 'pose', RTCDataChannel>> = {};
  private readonly never: ReturnType<typeof setTimeout>;
  constructor(readonly pc = new RTCPeerConnection({ iceServers: [] })) {
    super(true); this.never = setTimeout(() => { if (this.state === 'calling') this.close(); }, STAND);
    // silence is no sign: a page that builds a road says nothing for seconds. The connection itself knows, whatever the page is doing
    pc.addEventListener('connectionstatechange', () => { if (['disconnected', 'failed', 'closed'].includes(pc.connectionState)) this.close(); });
  }
  take(channel: RTCDataChannel): void {
    const kind = channel.label; if (kind !== 'word' && kind !== 'pose' || this.words[kind]) { channel.close(); return; }
    this.words[kind] = channel; channel.binaryType = 'arraybuffer'; const stands = () => { if (kind === 'word' && channel.readyState === 'open') { clearTimeout(this.never); this.opened(); } };
    channel.addEventListener('open', stands); channel.addEventListener('close', () => this.after(() => this.close())); stands();
    channel.addEventListener('message', ({ data }: MessageEvent<unknown>) => {
      if (kind === 'word' ? typeof data !== 'string' || data.length > LONG : !(data instanceof ArrayBuffer) || data.byteLength > LONG) { this.close(); return; }
      stands(); this.heard(data as string | ArrayBuffer);
    });
  }
  say(text: string): void { const c = this.words.word; if (this.state === 'open' && c?.readyState === 'open') c.send(text); }
  pose(bytes: ArrayBuffer): void { const c = this.words.pose; if (this.state === 'open' && c?.readyState === 'open' && c.bufferedAmount < FULL) c.send(bytes); }
  close(): void {
    if (this.state === 'gone') return; clearTimeout(this.never); this.ended();
    for (const c of [this.words.word, this.words.pose]) try { c?.close(); } catch { /* it was gone already */ }
    setTimeout(() => this.pc.close(), 500); // the last words still have to go out
  }
  /** what we are like and all the ways to us, once they are found */
  async note(): Promise<string> {
    const { pc } = this, found = new Promise<void>(done => { const t = setTimeout(done, GATHER); pc.addEventListener('icecandidate', e => { if (!e.candidate) { clearTimeout(t); done(); } }); });
    await pc.setLocalDescription(); await found; return pc.localDescription!.sdp;
  }
  async read(type: 'offer' | 'answer', sdp: string): Promise<void> { if (!properNote(sdp)) throw new Error('that is no note'); await this.pc.setRemoteDescription({ type, sdp }); }
}
export const direct: Exchange = {
  call(carry) {
    const line = new Direct(); line.take(line.pc.createDataChannel('word')); line.take(line.pc.createDataChannel('pose', { ordered: false, maxRetransmits: 0 }));
    void (async () => { await line.read('answer', await carry(await line.note())); })().catch(() => line.close()); return line;
  },
  async answer(note) {
    const line = new Direct(); line.pc.addEventListener('datachannel', e => line.take(e.channel));
    try { await line.read('offer', note); return { note: await line.note(), line }; } catch (e) { line.close(); throw e; }
  },
};

/** Only lines that such a note has: the browser reads it, and it comes from another computer */
const LINE = /^(v=0|o=[\w.-]+ \d+ \d+ IN IP[46] [\w.:]+|s=[-\w.]*|t=0 0|c=IN IP[46] [\w.:]+|m=application \d+ UDP\/DTLS\/SCTP webrtc-datachannel|a=(sendrecv|extmap-allow-mixed|end-of-candidates|(group|msid-semantic|candidate|ice-ufrag|ice-pwd|ice-options|fingerprint|setup|mid|sctp-port|max-message-size):[\w +/*.:=-]*))$/;
export const properNote = (x: unknown): x is string => typeof x === 'string' && x.length <= 7000 && x.startsWith('v=0') && x.split(/\r?\n/).every((l, i, all) => LINE.test(l) || !l && i === all.length - 1);
