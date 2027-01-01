import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { packets, select } from '../../src/audio/packets.ts';
import { trim } from '../../src/audio/reel.ts';
import { VOICE_WORDS, VoiceBanks, WordBook, type VoiceSheet } from '../../src/audio/voice.ts';
import { encodeRadio, hasLame, radio, RADIO_RATE, READER_TOP } from '../../tools/recordings.ts';

function track(rate = 24, frames = 40) {
  const size = rate * 4.5, bytes = new Uint8Array(frames * size);
  for (let i = 0; i < bytes.length; i += size) bytes.set([0xff, 0xf3, rate / 8 << 4 | 8, 0xc4], i);
  return bytes;
}

test('a short file, mixed rates, borrowed sound and impossible cuts are refused', () => {
  const bytes = track();
  for (const data of [new Uint8Array(), bytes.subarray(1), bytes.with(110, 0x28), bytes.with(112, 1), bytes.with(3, 0x44)]) {
    expect(() => packets(data)).toThrow();
  }
  for (const rate of [16, 24, 32]) expect(packets(track(rate)).size).toBe(rate * 4.5);
  const all = packets(bytes);
  for (const c of [undefined, [], [1], [-1, 1], [1, 1], [0.5, 3], [0, 39]]) expect(() => select(all, c)).toThrow();
});

const paper = { createBuffer: (_sides: number, length: number, sampleRate: number) => { const data = new Float32Array(length); return { length, sampleRate, getChannelData: () => data }; } } as unknown as BaseAudioContext;
async function gather(data: Float32Array, sampleRate: number, spans: number[]) {
  const input = { sampleRate, length: data.length, copyFromChannel(out: Float32Array, _channel: number, at: number) { out.set(data.subarray(at, at + out.length)); } };
  const output = await trim(paper, input as unknown as AudioBuffer, spans);
  expect(output.shift).toBe(1105 / 16000);
  return output.buffer.getChannelData(0);
}

test('the raw tick corrects every join, and a decoder that stops early only loses the end', async () => {
  for (const sampleRate of [24000, 44100, 48000]) for (const late of [0, 1]) {
    const chosen = select(packets(track()), [7, 15, 0, 3, 4, 9]), scale = sampleRate / 16000;
    expect(chosen.bytes.byteLength).toBe(22 * 108);
    const raw = Float32Array.from({ length: sampleRate }, (_, i) => i / 1e6), offset = Math.round(late * 0.036 * sampleRate);
    raw[Math.round(1105 * scale) + Math.round(2705 * scale) + offset] = 1;
    const data = await gather(raw, sampleRate, chosen.spans!);
    expect(data.length).toBe(Math.round(16 * 0.036 * sampleRate));
    let elapsed = 0, frames = 0;
    for (const n of [8, 3, 5]) {
      expect(data[Math.round(frames * 0.036 * sampleRate)]).toBe(raw[Math.round((elapsed * 576 + 1105) * scale) + offset]);
      frames += n; elapsed += n + 2;
    }
    const short = await gather(raw.subarray(0, Math.round((19 * 576 + 1105) * scale)), sampleRate, chosen.spans!), whole = Math.round(15 * 0.036 * sampleRate) - offset - 2;
    expect(short.subarray(0, whole)).toEqual(data.subarray(0, whole)); expect(short.length).toBe(data.length); expect(short.at(-1)).toBe(0);
  }
});

const root = 'assets/audio/voices/rory/', read = (name: string) => readFileSync(root + name + '.mp3');
const decode = (data: Uint8Array) => {
  const p = Bun.spawnSync(['ffmpeg', '-v', 'error', '-threads', '1', '-filter_threads', '1', '-f', 'mp3', '-i', '-', '-ar', '24000', '-f', 'f32le', '-'], { stdin: data, maxBuffer: 128e6 });
  expect(p.exitCode).toBe(0);
  return new Float32Array(p.stdout.buffer, p.stdout.byteOffset, p.stdout.byteLength / 4);
};
/** how alike two sounds are from `from` to `to` seconds after x in one and y in the other: 1 is the same */
const alike = (one: Float32Array, x: number, two: Float32Array, y: number, from: number, to: number) => {
  let xx = 0, yy = 0, xy = 0;
  for (let i = Math.round(from * 24000); i < Math.round(to * 24000); i++) { const l = one[x + i], r = two[y + i]; xx += l * l; yy += r * r; xy += l * r; }
  return xy / Math.sqrt(xx * yy);
};
if (hasLame()) test('a road added in the middle leaves the other cuts pointing at the same calls, each to its last syllable', async () => {
  const sheet: VoiceSheet = JSON.parse(readFileSync(root + 'codriver.json', 'utf8'));
  const [a, b, c] = ['voice-glen-1', 'voice-glen-2', 'voice-jarvi-1'];
  const make = (names: string[]) => radio(Object.fromEntries(names.map(n => [n, sheet[n]])), read);
  const before = (await make([a, c]))!, after = (await make([c, b, a]))!;
  expect((await make([a, b, c]))!.bytes).toEqual(after.bytes);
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
        const fits = (from: number) => alike(original, x, data, y, from, seconds);
        expect(fits(0), name + ' ' + key).toBeGreaterThan(0.9);
        expect(fits(seconds - 0.06), name + ' the end of ' + key).toBeGreaterThan(0.8); // another build of the encoder comes to .82 for a whole call; the same one with its last 30 ms gone to .72
      }
    }
  }
}, 30000);

if (hasLame()) test('the menu reader decodes only the lines of a page, each from its first sound to its last', async () => {
  const g = globalThis as any, saved = [g.__PACKS__, g.__FILES__, g.OfflineAudioContext], sizes: number[] = [];
  const words = (JSON.parse(readFileSync(root + 'codriver.json', 'utf8')) as VoiceSheet)[VOICE_WORDS], studio = read(VOICE_WORDS), small = await encodeRadio(studio, RADIO_RATE, READER_TOP), original = decode(studio);
  expect(small.length).toBeLessThan(studio.length * 0.76);
  try {
    g.__PACKS__ = { 'audio/voices/rory/radio.json': 'index.txt' };
    g.__FILES__ = { 'audio/voices/rory/codriver.json': '=' + JSON.stringify({ [VOICE_WORDS]: words }), [`audio/voices/rory/${VOICE_WORDS}.mp3`]: Buffer.from(small).toString('base64') };
    g.OfflineAudioContext = class { async decodeAudioData(b: ArrayBuffer) { sizes.push(b.byteLength); const data = decode(new Uint8Array(b)); return { sampleRate: 24000, length: data.length, copyFromChannel(out: Float32Array, _: number, at: number) { out.set(data.subarray(at, at + out.length)); } }; } };
    let tick = 0; for (let i = 0; i < 6000; i++) if (Math.abs(original[i]) > Math.abs(original[tick])) tick = i;
    const soft = (x: Float32Array) => x.map((_, i) => i < 4 ? 0 : x[i] + x[i - 1] + x[i - 2] + x[i - 3] + x[i - 4]), studioSoft = soft(original); // an s has most of its strength above what the smaller file keeps
    const reader = new WordBook(), keys = Object.keys(words), some = keys.filter((_, i) => i % 9 === 0 || i === keys.length - 1);
    const said = await reader.say(paper, [...some, 'nobody has ever said this']);
    expect(said.length).toBe(some.length); expect(sizes.length).toBe(1); expect(sizes[0]).toBeLessThan(small.length / 5);
    const data = soft(said[0].buffer.getChannelData(0));
    let sum = 0;
    some.forEach((key, i) => {
      const [at, seconds] = words[key], { buffer, from } = said[i], x = Math.round(at * 24000) + tick - 2400, y = Math.round(from * 24000);
      expect(buffer).toBe(said[0].buffer); expect(said[i].seconds).toBe(seconds); expect(y + seconds * 24000).toBeLessThanOrEqual(data.length + 1);
      // another rate, so up to one sample beside it; an s is half noise
      const like = Math.max(...[-1, 0, 1].map(d => alike(studioSoft, x, data, y + d, 0.001, seconds - 0.001))); expect(like, key).toBeGreaterThan(0.75); sum += like;
      const loud = (sound: Float32Array, at: number) => Math.sqrt(sound.subarray(at, at + 2400).reduce((n, v) => n + v * v, 0)), last = Math.round(seconds * 24000) - 2400;
      for (const at of [0, last]) { const ratio = loud(data, y + at) / loud(studioSoft, x + at); expect(ratio, `${key} at ${at}`).toBeGreaterThan(0.6); expect(ratio, `${key} at ${at}`).toBeLessThan(1.6); }
    });
    expect(sum / some.length).toBeGreaterThan(0.95);
    expect(await reader.say(paper, ['nobody has ever said this'])).toEqual([]);
  } finally { [g.__PACKS__, g.__FILES__, g.OfflineAudioContext] = saved; }
}, 30000);

/** what a browser makes of these frames: silence, and the tick where it belongs */
const heard = (bytes: ArrayBuffer) => ({ sampleRate: 24000, length: bytes.byteLength / 108 * 864, copyFromChannel(out: Float32Array, _channel: number, at: number) { out.fill(0); const tick = 5715 - at; if (tick >= 0 && tick < out.length) out[tick] = 1; } });
const book = (name: string, cuts: number[], sound: Uint8Array) => {
  const dir = `audio/voices/${name}/`;
  return { [dir + 'codriver.json']: '={"voice-common":{},"voice-glen-1":{"left":[1,1]}}', [dir + 'radio.json']: '=' + JSON.stringify({ 'voice-common': [20, 28], 'voice-glen-1': cuts }), [dir + 'radio.mp3']: Buffer.from(sound).toString('base64') };
};

test('a voice that fails does not hold up the road, and is back on the next one', async () => {
  const globals = globalThis as any, saved = [globals.__PACKS__, globals.__FILES__, globals.OfflineAudioContext];
  const warn = console.warn; let warnings = 0;
  try {
    globals.__PACKS__ = { 'audio/voices/rory/radio.json': 'index.txt' };
    globals.__FILES__ = book('rory', [3, 11], new Uint8Array([1, 2, 3]));
    globals.OfflineAudioContext = class { async decodeAudioData(b: ArrayBuffer) { return heard(b); } };
    console.warn = () => warnings++;
    const voice = new VoiceBanks();
    await voice.prefetch('glen-1');
    await Bun.sleep(5);
    await voice.prepare(paper, 'glen-1');
    await Bun.sleep(5);
    expect(voice.plan(['left'])).toEqual([]);
    expect(warnings).toBe(2);
    Object.assign(globals.__FILES__, book('rory', [3, 11], track()));
    await voice.prepare(paper, 'glen-1');
    await Bun.sleep(20);
    expect(voice.get(voice.plan(['left'])[0])?.buffer.length).toBe(8 * 864);
    expect(warnings).toBe(2);
  } finally {
    [globals.__PACKS__, globals.__FILES__, globals.OfflineAudioContext] = saved; console.warn = warn;
  }
});

test('two listeners keep their own co-drivers, and one who answers late cannot take the seat back', async () => {
  const g = globalThis as any, saved = [g.__PACKS__, g.__FILES__, g.OfflineAudioContext], waiting: (() => void)[] = [];
  const first = new VoiceBanks(), second = new VoiceBanks();
  try {
    g.__PACKS__ = { 'audio/voices/rory/radio.json': 'index.txt', 'audio/voices/veikko/radio.json': 'index.txt' };
    g.__FILES__ = { ...book('rory', [3, 11], track()), ...book('veikko', [4, 15], track()) };
    g.OfflineAudioContext = class { decodeAudioData(b: ArrayBuffer) { return new Promise(done => waiting.push(() => done(heard(b)))); } };
    second.use('veikko');
    await Promise.all([first.prepare(paper, 'glen-1'), second.prepare(paper, 'glen-1')]); // The grid is open while they are still being decoded.
    await Bun.sleep(5);
    expect(waiting.length).toBe(4);
    expect(first.use('veikko')).toBe(true);
    await first.prepare(paper, 'glen-1');
    await Bun.sleep(5);
    expect(waiting.length).toBe(6);
    for (const send of waiting.reverse()) send(); // Rory's come last.
    await Bun.sleep(20);
    for (const v of [first, second]) expect(v.get(v.plan(['left'])[0])?.buffer.length).toBe(11 * 864);
  } finally {
    [g.__PACKS__, g.__FILES__, g.OfflineAudioContext] = saved;
  }
});
