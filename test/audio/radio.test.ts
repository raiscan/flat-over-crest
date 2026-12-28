import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { packets, select } from '../../src/audio/packets.ts';
import { trim } from '../../src/audio/radio.ts';
import { VoiceBanks, type VoiceSheet } from '../../src/audio/voice.ts';
import { hasOpus, radio } from '../../tools/recordings.ts';

test('a malformed block or a cut beyond the recording cannot keep the worker looking', () => {
  for (const b of [[], [0], [0x81, 0], [0xa3, 0x85, 0x81, 0, 0, 2, 1], [0xa3, 0x85, 0x81]]) {
    expect(() => packets(Uint8Array.from(b))).toThrow();
  }
  for (const c of [[], [1], [-1, 1], [1, 1], [0, 2]]) expect(() => select([new Uint8Array(5)], c)).toThrow();
});

test('cuts reach inside a Xiph lace, including the two packets before the word', () => {
  const single = (n: number) => [0xa3, 0x85, 0x81, n * 60 >> 8, n * 60 & 255, 0x80, n];
  const laced = packets(Uint8Array.from([...single(0), 0xa3, 0x90, 0x81, 0, 60, 0x82, 5, 1, 1, 1, 1, 1, 1, 2, 3, 4, 5, 6, ...single(7)]));
  const plain = packets(Uint8Array.from(Array.from({ length: 8 }, (_, i) => single(i)).flat()));
  expect(laced).toEqual(plain);
  const cuts = [7, 9, 11, 13]; // first range needs packets 2 to 5, second crosses the end of the lace
  expect(select(laced, cuts)).toEqual(select(plain, cuts));
  for (const tail of [[0, 1], [2, 1], [1, 0, 2], [1, 1, 2], [1, 255, 0, 1], [1, 4, 1, 2]]) {
    expect(() => packets(Uint8Array.from([0xa3, 0x84 + tail.length, 0x81, 0, 0, 0x82, ...tail, ...single(1)]))).toThrow();
  }
});

async function gather(data: Float32Array, sampleRate: number, spans: number[]) {
  const input = { sampleRate, length: data.length, copyFromChannel(out: Float32Array, _channel: number, at: number) { out.set(data.subarray(at, at + out.length)); } };
  const ctx = { createBuffer: (_channels: number, n: number) => { const out = new Float32Array(n); return { getChannelData: () => out }; } };
  const output = await trim(ctx as unknown as BaseAudioContext, input as unknown as AudioBuffer, spans);
  return output.getChannelData(0);
}

test('the lead-in disappears even in the middle of a word, without accumulating rounding errors', async () => {
  const chosen = select(Array.from({ length: 9 }, () => new Uint8Array(50)), [7, 11, 0, 3, 4, 9]);
  for (const sampleRate of [24000, 44100, 48000]) {
    const data = await gather(Float32Array.from({ length: sampleRate }, (_, i) => i), sampleRate, chosen.spans!);
    expect(data.length).toBe(Math.round(12 * 0.036 * sampleRate));
    let elapsed = 0, frames = 0;
    for (const [a, n] of [[7, 4], [0, 3], [4, 5]]) {
      const first = Math.max(0, Math.floor((a * 36 + 6.5) / 60) - 2);
      const wanted = Math.round(((a * 36 + 6.5) + (elapsed - first) * 60) * sampleRate / 1000);
      const at = Math.round(frames * 0.036 * sampleRate); frames += n;
      expect(data[at]).toBe(wanted);
      elapsed += Math.ceil(((a + n) * 36 + 6.5) / 60) - first;
    }
  }
});

const root = 'assets/audio/voices/rory/', read = (name: string) => readFileSync(root + name + '.mp3');
if (hasOpus()) test('a road added in the middle leaves the other cuts pointing at the same calls', async () => {
  const sheet: VoiceSheet = JSON.parse(readFileSync(root + 'codriver.json', 'utf8'));
  const [a, b, c] = ['voice-glen-1', 'voice-glen-2', 'voice-jarvi-1'];
  const make = (names: string[]) => radio(Object.fromEntries(names.map(n => [n, sheet[n]])), read);
  const before = (await make([a, c]))!, after = (await make([c, b, a]))!;
  expect((await make([a, b, c]))!.bytes).toEqual(after.bytes);
  const decode = (data: Uint8Array, fmt: string) => {
    const p = Bun.spawnSync(['ffmpeg', '-v', 'error', '-threads', '1', '-filter_threads', '1', '-f', fmt, '-i', '-', '-ar', '24000', '-f', 'f32le', '-'], { stdin: data, maxBuffer: 32e6 });
    expect(p.exitCode).toBe(0);
    return new Float32Array(p.stdout.buffer, p.stdout.byteOffset, p.stdout.byteLength / 4);
  };
  for (const book of [before, after]) {
    const all = packets(book.bytes);
    for (const name of Object.keys(book.cuts)) {
      const bank = select(all, book.cuts[name]);
      const data = await gather(decode(new Uint8Array(bank.bytes), 'ogg'), 24000, bank.spans!);
      let tick = 0;
      for (let i = 0; i < 6000; i++) if (Math.abs(data[i]) > Math.abs(data[tick])) tick = i;
      expect(Math.abs(tick - 4058)).toBeLessThanOrEqual(24);
      if (name === 'voice-common') continue;
      const original = decode(read(name), 'mp3');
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
    globals.__FILES__ = { [dir + 'codriver.json']: '={"voice-common":{},"voice-glen-1":{"left":[1,1]}}', [dir + 'radio.json']: '={"voice-common":[1,2],"voice-glen-1":[3,7]}', [dir + 'radio.webm']: 'AQID' };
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
    files[dir + 'radio.webm'] = 'AQID';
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
