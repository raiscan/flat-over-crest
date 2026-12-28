import { fetchBytes, fetchJSON, spawnWorker } from '../shared/files';
import type { Bank } from './packets';

/** One helper per listener, replaced when somebody else gets in. The worker
 * reads the MP3 once and answers in order. */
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
    this.ready = Promise.all([fetchBytes(dir + 'radio.mp3'), fetchJSON<Record<string, number[]>>(dir + 'radio.json')])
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

/** A tick at 0.1 s in the first cut tells us how much silence the decoder kept. */
export function shiftOf(buffer: AudioBuffer, start = 0): number {
  const from = Math.round(start * buffer.sampleRate);
  const data = new Float32Array(Math.min(buffer.length - from, Math.round(buffer.sampleRate * 0.25)));
  buffer.copyFromChannel(data, 0, from);
  let peak = 0, at = 0;
  for (let i = 0; i < data.length; i++) if (Math.abs(data[i]) > peak) { peak = Math.abs(data[i]); at = i; }
  if (start && peak <= 0.2) throw Error('missing radio tick');
  return peak > 0.2 ? at / buffer.sampleRate - 0.1 : 0;
}

/** Copy only the samples after each lead-in. Asking for the whole decoded
 * channel in one go can stall the page even if we only read its first tick. */
export async function trim(ctx: BaseAudioContext, buffer: AudioBuffer, spans: number[]) {
  // Keep the original untagged MP3's delay in the assembled bank. Measure
  // any extra decoder shift once, before copying even the first cut.
  const shift = 1105 / 16000, scale = buffer.sampleRate / 16000;
  const extra = Math.round(shiftOf(buffer, spans[0] / 16000) * buffer.sampleRate) - Math.round(shift * buffer.sampleRate);
  let total = 0;
  for (let i = 1; i < spans.length; i += 2) total += spans[i];
  let since = performance.now(), copies = 0;
  const sound = ctx.createBuffer(1, Math.round(total * scale), buffer.sampleRate), data = sound.getChannelData(0);
  let target = 0, elapsed = 0;
  for (let i = 0; i < spans.length; i += 2) {
    let from = Math.round(spans[i] * scale) + extra;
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
  return { buffer: sound, shift };
}
