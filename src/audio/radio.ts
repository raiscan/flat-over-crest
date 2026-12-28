import { fetchBytes, fetchJSON, spawnWorker } from '../shared/files';
import type { Bank } from './packets';

/** One helper per listener, replaced when somebody else gets in. The worker
 * reads the WebM once and answers in order. */
export class Radio {
  private worker = spawnWorker('audio');
  private waiting: { done: (bank: Bank) => void; fail: (why: Error) => void }[] = [];
  private first?: ArrayBuffer;
  private ready: Promise<Record<string, number[]>>;

  constructor(dir: string) {
    const w = this.worker;
    if (!w) throw Error('no radio worker');
    w.onmessage = e => this.waiting.shift()?.done(e.data);
    w.onerror = e => { e.preventDefault(); this.close(); };
    w.onmessageerror = () => this.close();
    this.ready = Promise.all([fetchBytes(dir + 'radio.webm'), fetchJSON<Record<string, number[]>>(dir + 'radio.json')])
      .then(([bytes, cuts]) => { if (this.worker) this.first = bytes; return cuts; });
  }

  async read(name: string): Promise<Bank> {
    const cuts = (await this.ready)[name], w = this.worker;
    if (!w) throw Error('radio unavailable');
    return new Promise<Bank>((done, fail) => {
      this.waiting.push({ done, fail });
      const bytes = this.first; this.first = undefined;
      // The file cache may still be checking the original buffer's print.
      w.postMessage({ bytes, cuts });
    });
  }

  close() {
    this.worker?.terminate(); this.worker = null; this.first = undefined;
    for (const entry of this.waiting.splice(0)) entry.fail(Error('radio closed'));
  }
}

/** Copy only the samples after each lead-in. Asking for the whole decoded
 * channel in one go can stall the page even if we only read its first tick. */
export async function trim(ctx: BaseAudioContext, buffer: AudioBuffer, spans: number[]): Promise<AudioBuffer> {
  const scale = buffer.sampleRate / 48000;
  let total = 0;
  for (let i = 1; i < spans.length; i += 2) total += spans[i];
  let since = performance.now(), copies = 0;
  const sound = ctx.createBuffer(1, Math.round(total * scale), buffer.sampleRate), data = sound.getChannelData(0);
  let target = 0, elapsed = 0;
  for (let i = 0; i < spans.length; i += 2) {
    let from = Math.round(spans[i] * scale);
    elapsed += spans[i + 1];
    const end = Math.round(elapsed * scale);
    if (from + end - target > buffer.length) throw Error('short radio decode');
    while (target < end) {
      const n = Math.min(65536, end - target);
      buffer.copyFromChannel(data.subarray(target, target + n), 0, from); from += n; target += n;
      // A low-resolution clock can stay on the same tick for a whole bank.
      if (target < data.length && (++copies === 8 || performance.now() - since >= 1)) {
        await new Promise(done => setTimeout(done, 0)); since = performance.now(); copies = 0;
      }
    }
  }
  return sound;
}
