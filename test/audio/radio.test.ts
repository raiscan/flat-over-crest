import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { packets, select } from '../../src/audio/packets.ts';
import { trim } from '../../src/audio/radio.ts';
import { VoiceBanks, type VoiceSheet } from '../../src/audio/voice.ts';
import { hasLame, radio } from '../../tools/recordings.ts';

function track(stride: number) {
  const bytes = new Uint8Array(20 * 72);
  for (let i = 0; i < bytes.length; i += 72) bytes.set(stride === 2 ? [255, 0xe3, 0x18, 0xc4] : [255, 0xf3, 0x28, 0xc4], i);
  return bytes;
}

test('the worker refuses a short file, mixed rates, borrowed sound and impossible cuts', () => {
  const bytes = track(2);
  for (const data of [new Uint8Array(), bytes.subarray(1), bytes.with(73, 0xf3), bytes.with(76, 1)]) {
    expect(() => packets(data)).toThrow();
  }
  const all = packets(bytes);
  for (const c of [[], [1], [-1, 1], [1, 1], [0.5, 3], [0, 37]]) expect(() => select(all, c)).toThrow();
});

async function gather(data: Float32Array, sampleRate: number, spans: number[]) {
  const input = { sampleRate, length: data.length, copyFromChannel(out: Float32Array, _channel: number, at: number) { out.set(data.subarray(at, at + out.length)); } };
  const ctx = { createBuffer: (_channels: number, n: number) => { const out = new Float32Array(n); return { getChannelData: () => out }; } };
  const output = await trim(ctx as unknown as BaseAudioContext, input as unknown as AudioBuffer, spans);
  expect(output.shift).toBe(1105 / 16000);
  return output.buffer.getChannelData(0);
}

test('the raw tick corrects every join, including a cut halfway through a frame', async () => {
  for (const stride of [1, 2]) for (const sampleRate of [24000, 44100, 48000]) for (const late of [0, 1]) {
    const chosen = select(packets(track(stride)), [7, 15, 0, 3, 4, 9]);
    const raw = Float32Array.from({ length: sampleRate * 2 }, (_, i) => i / 1e6);
    const offset = Math.round(late * 0.036 * stride * sampleRate);
    const tick = Math.round((7 % stride * 576 + 1105 * stride) * sampleRate / 16000) + Math.round(2705 * sampleRate / 16000);
    raw[tick + offset] = 1;
    const data = await gather(raw, sampleRate, chosen.spans!);
    expect(data.length).toBe(Math.round(16 * 0.036 * sampleRate));
    let elapsed = 0, frames = 0;
    for (const [a, n] of [[7, 8], [0, 3], [4, 5]]) {
      const wanted = Math.round(((a % stride + elapsed * stride) * 576 + 1105 * stride) * sampleRate / 16000);
      const at = Math.round(frames * 0.036 * sampleRate); frames += n;
      expect(data[at]).toBe(raw[wanted + offset]);
      elapsed += Math.ceil((a + n) / stride) + 2 - Math.floor(a / stride);
    }
  }
});

const root = 'assets/audio/voices/rory/', read = (name: string) => readFileSync(root + name + '.mp3');
if (hasLame()) for (const rate of [8, 16] as const) test(`a road added in the middle leaves the other cuts pointing at the same calls at ${rate} kHz`, async () => {
  const sheet: VoiceSheet = JSON.parse(readFileSync(root + 'codriver.json', 'utf8'));
  const [a, b, c] = ['voice-glen-1', 'voice-glen-2', 'voice-jarvi-1'];
  const make = (names: string[]) => radio(Object.fromEntries(names.map(n => [n, sheet[n]])), read, rate);
  const before = (await make([a, c]))!, after = (await make([c, b, a]))!;
  expect((await make([a, b, c]))!.bytes).toEqual(after.bytes);
  const decode = (data: Uint8Array) => {
    const p = Bun.spawnSync(['ffmpeg', '-v', 'error', '-threads', '1', '-filter_threads', '1', '-f', 'mp3', '-i', '-', '-ar', '24000', '-f', 'f32le', '-'], { stdin: data, maxBuffer: 32e6 });
    expect(p.exitCode).toBe(0);
    return new Float32Array(p.stdout.buffer, p.stdout.byteOffset, p.stdout.byteLength / 4);
  };
  for (const book of [before, after]) {
    const all = packets(book.bytes);
    for (const name of Object.keys(book.cuts)) {
      const bank = select(all, book.cuts[name]);
      const data = await gather(decode(new Uint8Array(bank.bytes)), 24000, bank.spans!);
      let tick = 0;
      for (let i = 0; i < 6000; i++) if (Math.abs(data[i]) > Math.abs(data[tick])) tick = i;
      expect(Math.abs(tick - 4058)).toBeLessThanOrEqual(24);
      if (name === 'voice-common') continue;
      const original = decode(read(name));
      for (const [key, [at, seconds]] of Object.entries(sheet[name])) {
        const [to, length] = book.sheet[name][key];
        expect(length).toBe(seconds);
        const x = Math.round(at * 24000), y = Math.round(to * 24000) + tick - 2400;
        let xx = 0, yy = 0, xy = 0;
        for (let i = 0; i < Math.round(seconds * 24000); i++) {
          const l = original[x + i], r = data[y + i];
          xx += l * l; yy += r * r; xy += l * r;
        }
        expect(xy / Math.sqrt(xx * yy), name + ' ' + key).toBeGreaterThan(0.3);
      }
    }
  }
}, 30000);

test('a voice that fails does not hold up the road, and is back on the next one', async () => {
  const globals = globalThis as any, saved = [globals.__PACKS__, globals.__FILES__, globals.__WORKERS__, globals.Worker, globals.OfflineAudioContext], dir = 'audio/voices/rory/';
  const warn = console.warn; let warnings = 0;
  try {
    globals.__PACKS__ = { [dir + 'radio.json']: 'index.txt' };
    globals.__FILES__ = { [dir + 'codriver.json']: '={"voice-common":{},"voice-glen-1":{"left":[1,1]}}', [dir + 'radio.json']: '={"voice-common":[1,2],"voice-glen-1":[3,7]}', [dir + 'radio.mp3']: 'AQID' };
    globals.__WORKERS__ = undefined; console.warn = () => warnings++;
    const voice = new VoiceBanks();
    await voice.prefetch('glen-1');
    await Bun.sleep(0);
    await voice.prepare({} as BaseAudioContext, 'glen-1');
    await Bun.sleep(0);
    expect(voice.plan(['left'])).toEqual([]);
    expect(warnings).toBe(2);
    globals.__WORKERS__ = { audio: 'onmessage = () => {}' };
    globals.Worker = class { onmessage?: (e: unknown) => void; terminate() {} postMessage({ cuts }: { cuts: number[] }) { queueMicrotask(() => this.onmessage?.({ data: { bytes: new Uint8Array(cuts).buffer } })); } };
    globals.OfflineAudioContext = class { async decodeAudioData(b: ArrayBuffer) { return { sampleRate: 24000, length: new Uint8Array(b)[0], copyFromChannel() {} }; } };
    await voice.prepare({} as BaseAudioContext, 'glen-1');
    await Bun.sleep(5);
    expect(voice.get(voice.plan(['left'])[0])?.buffer.length).toBe(3);
    expect(warnings).toBe(2);
    voice.use('veikko');
  } finally {
    [globals.__PACKS__, globals.__FILES__, globals.__WORKERS__, globals.Worker, globals.OfflineAudioContext] = saved; console.warn = warn;
  }
});

test('two listeners keep separate tracks and a late reply cannot change the new co-driver', async () => {
  const g = globalThis as any, saved = [g.__PACKS__, g.__FILES__, g.__WORKERS__, g.Worker, g.OfflineAudioContext];
  const workers: Stub[] = [];
  class Stub {
    stopped = false;
    requests: { bytes?: ArrayBuffer; cuts: number[] }[] = [];
    onmessage?: (event: { data: { bytes: ArrayBuffer } }) => void;
    constructor() { workers.push(this); }
    terminate() { this.stopped = true; }
    postMessage(message: { bytes?: ArrayBuffer; cuts: number[] }) { this.requests.push(message); }
    send() { for (const q of this.requests) this.onmessage?.({ data: { bytes: new Uint8Array(q.cuts).buffer } }); }
  }
  const files: Record<string, string> = {}, packs: Record<string, string> = {};
  for (const [i, name] of ['rory', 'veikko'].entries()) {
    const dir = 'audio/voices/' + name + '/';
    files[dir + 'codriver.json'] = '={"voice-common":{},"voice-glen-1":{"left":[1,1]}}';
    files[dir + 'radio.json'] = '=' + JSON.stringify({ 'voice-common': [1, 2], 'voice-glen-1': [3 + i, 7] });
    packs[dir + 'radio.json'] = 'index.txt';
    files[dir + 'radio.mp3'] = 'AQID';
  }
  const first = new VoiceBanks(), second = new VoiceBanks(), ctx = {} as BaseAudioContext;
  try {
    g.__PACKS__ = packs; g.__FILES__ = files; g.__WORKERS__ = { audio: 'onmessage = () => {}' }; g.Worker = Stub;
    g.OfflineAudioContext = class {
      async decodeAudioData(b: ArrayBuffer) { return { sampleRate: 24000, length: new Uint8Array(b)[0], copyFromChannel() {} }; }
    };
    second.use('veikko');
    const old = first.prepare(ctx, 'glen-1'), other = second.prepare(ctx, 'glen-1');
    await Promise.all([old, other]); // The grid is open while the workers are waiting.
    await Bun.sleep(0);
    expect(workers.length).toBe(2);
    for (const w of workers) expect(w.requests.map(q => q.bytes?.byteLength)).toEqual([3, undefined]);
    first.use('veikko'); expect(workers[0].stopped).toBe(true);
    const current = first.prepare(ctx, 'glen-1');
    await Bun.sleep(0);
    workers[1].send(); workers[2].send(); workers[0].send();
    await current; await Bun.sleep(0);
    for (const v of [first, second]) expect(v.get(v.plan(['left'])[0])?.buffer.length).toBe(4);
  } finally {
    first.use('rory'); second.use('rory');
    [g.__PACKS__, g.__FILES__, g.__WORKERS__, g.Worker, g.OfflineAudioContext] = saved;
  }
});
