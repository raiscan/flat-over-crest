import { expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import type { VoiceSheet } from '../../src/audio/voice.ts';
import { assemble } from '../../src/shared/book.ts';
import { packets } from '../../src/audio/packets.ts';
import { calls, hasOpus, lace, opus, RADIO_RATE, sameTake } from '../../tools/recordings.ts';

const dir = 'assets/audio/voices/rory/', read = (name: string) => readFileSync(dir + name + '.mp3');
const group = (name: string) => name.includes('glen') ? 'home.mp3' : 'away.mp3';

/** Unroll the MP3 reservoir, including bytes borrowed from more than one earlier frame. Compare
 * the coded audio of each frame independently of its new file position, bitrate and padding. */
function frames(mp3: Buffer) {
  const sound = Buffer.alloc(mp3.length), parts: Buffer[] = [];
  for (let i = 0, n = 0; i < mp3.length;) {
    const rate = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160][mp3[i + 2] >> 4];
    if (!rate || (mp3.readUInt32BE(i) & 0xffff0fff) !== (0xfff308c4 | 0)) throw new Error('not mono at 16 kHz');
    const start = n - mp3[i + 4], bytes = Math.ceil((mp3.readUInt16BE(i + 5) >> 3 & 4095) / 8), end = i + rate * 4.5;
    n += mp3.copy(sound, n, i + 13, end);
    if (end > mp3.length || start < 0 || start + bytes > n) throw new Error('unfinished frame');
    parts.push(Buffer.concat([mp3.subarray(i + 5, i + 13), sound.subarray(start, start + bytes)])); i = end;
  }
  return parts;
}

test('a matching length alone cannot make two readings of a call the same', () => {
  const a = Int16Array.from({ length: 3200 }, (_, i) => Math.round(Math.sin(i) * 12000));
  expect(sameTake(a, a.map((v, i) => v + (i % 2 ? 100 : -100)))).toBe(true);
  expect(sameTake(a, a.map(v => -v))).toBe(false);
  expect(sameTake(a, a.map(v => Math.round(v * 0.9)))).toBe(false);
  expect(sameTake(a, a.map((v, i) => i >= 1600 && i < 1920 ? 0 : v))).toBe(false);
});

test('a different encoder or sample rate keeps its own recording', async () => {
  expect(await calls({ 'voice-glen-1': { crest: [1, 2] } }, () => Buffer.alloc(1024), group)).toBeNull();
});

if (Bun.which('ffmpeg') && existsSync(dir + 'voice-glen-2.mp3')) test('sharing a call between a stage and a random road leaves its coded audio and timing intact', async () => {
  const sheet: VoiceSheet = JSON.parse(readFileSync(dir + 'codriver.json', 'utf8'));
  const stage = 'voice-glen-2', random = 'voice-random', home = sheet[stage];
  const key = Object.keys(home).find(k => sheet[random][k]?.[1] === home[k][1])!;
  const bank = (await calls({ [stage]: home, [random]: sheet[random] }, read, group))!;
  expect(bank.files['shared.mp3'].length).toBeGreaterThan(0);
  expect(Object.values(bank.files).reduce((n, b) => n + b.length, 0)).toBeLessThan(read(stage).length + read(random).length);
  const source = frames(read(random).subarray(200));
  for (const road of [stage, random]) {
    const made = frames(Buffer.from(await assemble(bank.tracks[road], async f => Uint8Array.from(bank.files[f]).buffer)));
    const [start, len] = sheet[random][key], [at, seconds] = bank.sheet[road][key], tick = Math.round((at - start) / 0.036);
    expect(seconds).toBe(len); expect(start + tick * 0.036).toBeCloseTo(at, 6);
    const a = Math.floor(start / 0.036), b = Math.ceil((start + len + 0.069) / 0.036);
    expect(made.slice(a + tick, b + tick)).toEqual(source.slice(a, b));
    expect(made.slice(0, 7)).toEqual(frames(read(road).subarray(200)).slice(0, 7));
  }
  const changed = (await calls({ [stage]: { [key]: home[key] }, [random]: { [key]: [sheet[random][key][0], home[key][1] - 0.1] } }, read, group))!;
  expect(changed.files['shared.mp3']).toBeUndefined();
  // Another cut of exactly the same length, but taken later in the recording.
  const other = (await calls({ [stage]: { [key]: home[key] }, [random]: { [key]: [sheet[random][key][0] + 2, home[key][1]] } }, read, group))!;
  expect(other.files['shared.mp3']).toBeUndefined();
});

if (hasOpus()) test('music keeps both channels and says that its run-in is a whole number of milliseconds, or the tune of the menu would tick where it starts again', async () => {
  const mp3 = readFileSync('assets/audio/results.mp3'), webm = Buffer.from(await opus(mp3, 64, 48000, true)), head = webm.indexOf('OpusHead'), delay = webm.indexOf('56aa83', 0, 'hex');
  expect(webm.length).toBeLessThan(mp3.length * 0.6); expect(webm[head + 9]).toBe(2); expect(webm.readUInt16LE(head + 10)).toBe(7 * 48); expect(webm.readUIntBE(delay + 3, 3)).toBe(7e6);
  const speech = Buffer.from(await opus(readFileSync('assets/audio/voices/rory/hello.mp3'), 24, 24000)); expect(speech[speech.indexOf('OpusHead') + 9]).toBe(1);
});

if (hasOpus()) test('lacing keeps every packet and its time, including the odd first gap and the trim at the end', async () => {
  const original = await opus(read('voice-common'), RADIO_RATE), laced = lace(original);
  expect(laced.length).toBeLessThan(original.length);
  expect(packets(laced)).toEqual(packets(original));
  if (Bun.which('ffprobe')) {
    const times = (data: Uint8Array) => {
      const p = Bun.spawnSync(['ffprobe', '-v', 'warning', '-show_entries', 'packet=pts,duration,size', '-of', 'compact', '-'], { stdin: data });
      expect(p.exitCode).toBe(0); expect(p.stderr.length).toBe(0);
      return p.stdout.toString();
    };
    expect(times(laced)).toBe(times(original));
  }
});

if (hasOpus()) test('a co-driver gets past the engine in the finished game as well as in the studio', async () => {
  const studio = read('voice-common'), packed = await opus(studio, RADIO_RATE);
  const loud = (sound: Uint8Array, band: string) => {
    const p = Bun.spawnSync(['ffmpeg', '-v', 'error', '-i', '-', '-af', band, '-ar', '8000', '-ac', '1', '-f', 's16le', '-'], { stdin: sound });
    const x = new Int16Array(Uint8Array.from(p.stdout).buffer); let sum = 0; for (const v of x) sum += v * v; return 10 * Math.log10(sum / x.length);
  };
  for (const band of ['lowpass=1000', 'highpass=1000,lowpass=3300']) expect(Math.abs(loud(packed, band) - loud(studio, band))).toBeLessThan(0.7);
});
