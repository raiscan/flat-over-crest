import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { packets, select, webm } from '../../src/audio/packets.ts';
import { trim } from '../../src/audio/reel.ts';
import { VOICE_WORDS, VoiceBanks, WordBook, type VoiceSheet } from '../../src/audio/voice.ts';
import { encodeReader, hasOpus, radio } from '../../tools/recordings.ts';

/** a recording with so many packets of nothing, of `size` bytes each, the last one of a block a little shorter */
const nothing = (count: number, size = 30) => Array.from({ length: count }, (_, i) => new Uint8Array(i % 50 === 49 && size > 1 ? size - 1 : size).fill(i));
const track = (count = 40, size = 30, lace = 50) => webm(nothing(count, size), 104, lace);

test('a packet is found wherever it lies, and a short file, another one and impossible cuts are refused', () => {
  for (const size of [1, 30, 255, 300, 510]) for (const count of [1, 40, 50, 1203]) {
    const t = packets(track(count, size)); expect(t.late).toBe(104); expect(t.at.length).toBe(count + 1);
    nothing(count, size).forEach((p, i) => { expect(t.sound.subarray(t.at[i], t.at[i + 1])).toEqual(p); });
  }
  const file = track();
  for (const data of [new Uint8Array(), file.subarray(1), file.subarray(0, -1), file.subarray(0, 60), file.subarray(0, 300), webm([], 104, 50), Uint8Array.of(1, 2, 3), new Uint8Array(500)]) expect(() => packets(data)).toThrow();
  const all = packets(file);
  for (const c of [undefined, [], [1], [-1, 1], [1, 1], [0.5, 3], [0, 69]]) expect(() => select(all, c)).toThrow();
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
    const { spans } = select(packets(track()), [47, 55, 0, 3, 24, 29]), scale = sampleRate / 16000;
    // 120 ms before each stretch, or whatever there is
    expect(spans).toEqual([47 * 576 + 104 - 26 * 960, 8 * 576, 8 * 960 + 104, 3 * 576, 10 * 960 + 24 * 576 + 104 - 12 * 960, 5 * 576]);
    const raw = Float32Array.from({ length: sampleRate * 1.2 }, (_, i) => i / 1e6), offset = Math.round(late * 0.036 * sampleRate);
    raw[Math.round(spans![0] * scale) + Math.round(2705 * scale) + offset] = 1;
    const data = await gather(raw, sampleRate, spans!);
    expect(data.length).toBe(Math.round(16 * 0.036 * sampleRate));
    let frames = 0;
    for (const [i, n] of [8, 3, 5].entries()) {
      expect(data[Math.round(frames * 0.036 * sampleRate)]).toBe(raw[Math.round(spans![i * 2] * scale) + offset]);
      frames += n;
    }
    const short = await gather(raw.subarray(0, Math.round((spans![4] + 4 * 576) * scale)), sampleRate, spans!), whole = Math.round(15 * 0.036 * sampleRate) - offset - 2;
    expect(short.subarray(0, whole)).toEqual(data.subarray(0, whole)); expect(short.length).toBe(data.length); expect(short.at(-1)).toBe(0);
  }
});

const root = 'assets/audio/voices/rory/', read = (name: string) => readFileSync(root + name + '.mp3');
/** Opus by the decoder that browsers have, too: ffmpeg's own fills in other noise each time */
const decode = (data: Uint8Array) => {
  const p = Bun.spawnSync(['ffmpeg', '-v', 'error', '-threads', '1', '-filter_threads', '1', ...data[0] === 0x1a ? ['-c:a', 'libopus'] : [], '-i', '-', '-ar', '24000', '-f', 'f32le', '-'], { stdin: data, maxBuffer: 128e6 });
  expect(p.exitCode).toBe(0);
  return new Float32Array(p.stdout.buffer, p.stdout.byteOffset, p.stdout.byteLength / 4);
};
/** how alike two sounds are from `from` to `to` seconds after x in one and y in the other: 1 is the same */
const alike = (one: Float32Array, x: number, two: Float32Array, y: number, from: number, to: number) => {
  let xx = 0, yy = 0, xy = 0;
  for (let i = Math.round(from * 24000); i < Math.round(to * 24000); i++) { const l = one[x + i], r = two[y + i]; xx += l * l; yy += r * r; xy += l * r; }
  return xy / Math.sqrt(xx * yy);
};
/** without what lies above 5 kHz: an s is noise, and another noise sounds the same */
const soft = (x: Float32Array) => x.map((_, i) => i < 4 ? 0 : x[i] + x[i - 1] + x[i - 2] + x[i - 3] + x[i - 4]);
const loud = (x: Float32Array, from: number, to: number) => Math.sqrt(x.subarray(Math.round(from), Math.round(to)).reduce((n, v) => n + v * v, 0));
/** Opus keeps the sound of a voice and not its very curve. So: much the same all the way, and as loud at both ends, for nobody may lose a syllable */
function sameWords(studio: Float32Array, x: number, made: Float32Array, y: number, seconds: number, what: string) {
  const like = Math.max(...[-1, 0, 1].map(d => alike(studio, x, made, y + d, 0.001, seconds - 0.001))); expect(like, what).toBeGreaterThan(0.5); // "yes" is mostly its s
  for (const at of [0, seconds - 0.1]) { const a = x + at * 24000, b = y + at * 24000, ratio = loud(made, b, b + 2400) / loud(studio, a, a + 2400); expect(ratio, `${what} at ${at}`).toBeGreaterThan(0.5); expect(ratio, `${what} at ${at}`).toBeLessThan(2); }
  return like;
}
if (hasOpus()) test('a road added in the middle leaves the other cuts pointing at the same calls, each to its last syllable', async () => {
  const sheet: VoiceSheet = JSON.parse(readFileSync(root + 'codriver.json', 'utf8'));
  const [a, b, c] = ['voice-glen-1', 'voice-glen-2', 'voice-jarvi-1'];
  const make = (names: string[]) => radio(Object.fromEntries(names.map(n => [n, sheet[n]])), read);
  const before = (await make([a, c]))!, after = (await make([c, b, a]))!;
  expect((await make([a, b, c]))!.bytes).toEqual(after.bytes);
  for (const book of [before, after]) {
    const all = packets(book.bytes), through = decode(book.bytes), early = 156; // the whole file says how late it is, and the decoder cuts that off
    for (const name of Object.keys(book.cuts)) {
      const cuts = book.cuts[name], bank = select(all, cuts), raw = decode(new Uint8Array(bank.bytes));
      // taken out of the middle it is the same as played from the beginning
      for (let i = 0; i < cuts.length; i += 2) expect(alike(through, cuts[i] * 864, raw, Math.round(bank.spans![i] * 1.5), 0, bank.spans![i + 1] / 16000 - early / 24000), `${name} from ${cuts[i]}`).toBeGreaterThan(0.9999);
      const data = await gather(raw, 24000, bank.spans!);
      let tick = 0;
      for (let i = 0; i < 6000; i++) if (Math.abs(data[i]) > Math.abs(data[tick])) tick = i;
      expect(Math.abs(tick - 4058)).toBeLessThanOrEqual(24);
      if (name === 'voice-common') continue;
      const original = soft(decode(read(name))), made = soft(data);
      for (const [key, [at, seconds]] of Object.entries(sheet[name])) {
        const [to, length] = book.sheet[name][key];
        expect(length).toBe(seconds);
        sameWords(original, Math.round(at * 24000), made, Math.round(to * 24000) + tick - 2400, seconds, name + ' ' + key);
      }
    }
  }
}, 30000);

if (hasOpus()) test('the menu reader decodes only the lines of a page, each from its first sound to its last', async () => {
  const g = globalThis as any, saved = [g.__PACKS__, g.__FILES__, g.OfflineAudioContext], sizes: number[] = [];
  const words = (JSON.parse(readFileSync(root + 'codriver.json', 'utf8')) as VoiceSheet)[VOICE_WORDS], studio = read(VOICE_WORDS), small = await encodeReader(studio), original = decode(studio);
  expect(small.length).toBeLessThan(studio.length * 0.56);
  try {
    g.__PACKS__ = { 'audio/voices/rory/radio.json': 'index.txt' };
    g.__FILES__ = { 'audio/voices/rory/codriver.json': '=' + JSON.stringify({ [VOICE_WORDS]: words }), [`audio/voices/rory/${VOICE_WORDS}.webm`]: Buffer.from(small).toString('base64') };
    g.OfflineAudioContext = class { async decodeAudioData(b: ArrayBuffer) { sizes.push(b.byteLength); const data = decode(new Uint8Array(b)); return { sampleRate: 24000, length: data.length, copyFromChannel(out: Float32Array, _: number, at: number) { out.set(data.subarray(at, at + out.length)); } }; } };
    let tick = 0; for (let i = 0; i < 6000; i++) if (Math.abs(original[i]) > Math.abs(original[tick])) tick = i;
    const studioSoft = soft(original);
    const reader = new WordBook(), keys = Object.keys(words), some = keys.filter((_, i) => i % 9 === 0 || i === keys.length - 1);
    const said = await reader.say(paper, [...some, 'nobody has ever said this']);
    expect(said.length).toBe(some.length); expect(sizes.length).toBe(1); expect(sizes[0]).toBeLessThan(small.length / 5);
    const data = soft(said[0].buffer.getChannelData(0));
    let sum = 0;
    some.forEach((key, i) => {
      const [at, seconds] = words[key], { buffer, from } = said[i], x = Math.round(at * 24000) + tick - 2400, y = Math.round(from * 24000);
      expect(buffer).toBe(said[0].buffer); expect(said[i].seconds).toBe(seconds); expect(y + seconds * 24000).toBeLessThanOrEqual(data.length + 1);
      sum += sameWords(studioSoft, x, data, y, seconds, key);
    });
    expect(sum / some.length).toBeGreaterThan(0.9);
    expect(await reader.say(paper, ['nobody has ever said this'])).toEqual([]);
  } finally { [g.__PACKS__, g.__FILES__, g.OfflineAudioContext] = saved; }
}, 30000);

/** what a browser makes of them: silence, and the tick wherever somebody looks for it, in the first quarter of a second */
const heard = () => ({ sampleRate: 24000, length: 1e6, copyFromChannel(out: Float32Array) { out.fill(0); if (out.length === 6000) out[4058] = 1; } });
const book = (name: string, cuts: number[], sound: Uint8Array) => {
  const dir = `audio/voices/${name}/`;
  return { [dir + 'codriver.json']: '={"voice-common":{},"voice-glen-1":{"left":[1,1]}}', [dir + 'radio.json']: '=' + JSON.stringify({ 'voice-common': [20, 28], 'voice-glen-1': cuts }), [dir + 'radio.webm']: Buffer.from(sound).toString('base64') };
};

test('a voice that fails does not hold up the road, and is back on the next one', async () => {
  const globals = globalThis as any, saved = [globals.__PACKS__, globals.__FILES__, globals.OfflineAudioContext];
  const warn = console.warn; let warnings = 0;
  try {
    globals.__PACKS__ = { 'audio/voices/rory/radio.json': 'index.txt' };
    globals.__FILES__ = book('rory', [3, 11], new Uint8Array([1, 2, 3]));
    globals.OfflineAudioContext = class { async decodeAudioData(b: ArrayBuffer) { return heard(); } };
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
    g.OfflineAudioContext = class { decodeAudioData(b: ArrayBuffer) { return new Promise(done => waiting.push(() => done(heard()))); } };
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
