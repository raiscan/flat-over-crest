import type { VoiceSheet } from '../src/audio/voice.ts';
import type { Recording } from '../src/shared/book.ts';
import { once } from './lighter.ts';

/**
 * The studio puts the same take on every road that calls for it, including the bank for random stages.
 * Give each take one place in an ordinary MP3. A stage's entry in the index says which stretches of
 * which recordings to play, so we still only decode one stage's worth of calls.
 *
 * Each frame of our MPEG-2 Layer III mono files is 36 ms (576 samples at 16 kHz), 144 bytes at 32 kbit/s.
 * After the four-byte header come nine bytes about its sound, then the sound itself. A loud frame can
 * borrow space from earlier quiet ones. Copy the coded sound untouched, moving it just enough that
 * the first frame of a cut never needs bytes from the previous call. No second encoding.
 */
const FRAME = 0.036, HEAD = 13, SIZE = 144, DATA = SIZE - HEAD;
const sizes = [0, 36, 72, 108, 144, 180, 216, 252, 288, 360, 432, 504, 576, 648, 720];
function recording(b: Buffer) {
  // 20 bytes of ID3, one Info frame at 40 kbit/s, encoder delay 576. Leave another format alone.
  if (b.length < 200 || b.toString('ascii', 33, 37) !== 'Info' || (b.readUInt16BE(174) >> 4) !== 576 || (b.length - 200) % SIZE) return null;
  const frames = b.subarray(200), count = frames.length / SIZE, sound = Buffer.alloc(count * DATA);
  for (let i = 0; i < count; i++) {
    const p = i * SIZE; if (frames.readUInt32BE(p) !== 0xfff348c4) return null;
    sound.set(frames.subarray(p + HEAD, p + SIZE), i * DATA);
  }
  return (first: number, end: number, join = end) => {
    if (first < 0 || end > count || end <= first) throw new Error('call outside its recording');
    // At most 131 bytes of sound per frame on average, an initial loan of 255 bytes,
    // and up to 71 unused bytes after rounding a frame up to a legal rate.
    const out = Buffer.alloc((end - first) * 216 + 576); let at = 0, spare = 0, tail = 0;
    for (let i = first; i < end; i++) {
      if (i === join) tail = at;
      const p = i * SIZE, from = i * DATA - frames[p + 4], bits = frames.readUInt16BE(p + 5) >> 3 & 4095, n = (bits + 7) >> 3;
      if (from < 0 || from + n > (i + 1) * DATA) throw new Error('broken MP3 frame');
      let rate = 1; while (sizes[rate] + spare < n + HEAD) rate++;
      out.set(frames.subarray(p, p + HEAD), at); out[at + 2] = rate << 4 | 8; out[at + 4] = spare;
      const back = Math.min(n, spare); out.set(sound.subarray(from, from + back), at - spare);
      out.set(sound.subarray(from + back, from + n), at + HEAD);
      spare = sizes[rate] - HEAD - (n - back); at += sizes[rate];
    }
    return { data: out.subarray(0, at), overlap: tail ? at - tail : 0 };
  };
}

/** A different reading can have the same words and even the same length. Compare the sound
 * sample for sample and also its level every 20 ms. Allow for the same take having landed at
 * different places in the MP3 frames. A doubtful match keeps its own recording. */
export function sameTake(a: Int16Array, b: Int16Array): boolean {
  if (a.length !== b.length || !a.length) return false;
  let aa = 0, bb = 0, diff = 0, levels = 0;
  for (let i = 0; i < a.length;) {
    let x = 0, y = 0;
    for (const end = Math.min(i + 320, a.length); i < end; i++) {
      x += a[i] * a[i]; y += b[i] * b[i]; diff += (a[i] - b[i]) ** 2;
    }
    aa += x; bb += y; levels += (Math.sqrt(x) - Math.sqrt(y)) ** 2;
  }
  const quiet = Math.min(aa, bb);
  return quiet > 0 && diff <= quiet / 8 && levels <= quiet * 0.08 ** 2 && Math.max(aa, bb) <= quiet * 1.12;
}

const idOf = (key: string, seconds: number) => key + ':' + seconds;
/** One trip through the decoder per voice, cached by the recordings and their timings. The
 * first 200 bytes of each file are its tags. Without them each frame gives exactly 576 samples
 * and the tick is 1105 samples late. Every new bank starts in silence. */
async function different(sheet: VoiceSheet, names: string[], raw: Buffer[]) {
  const result = await once(['compare calls', 1, names.map(n => [n, sheet[n]])], raw, () => {
    const input = Buffer.concat(raw.map(b => b.subarray(200))), length = input.length / SIZE * 576;
    const p = Bun.spawnSync(['ffmpeg', '-v', 'error', '-threads', '1', '-filter_threads', '1', '-f', 'mp3', '-i', '-', '-f', 's16le', '-'], { stdin: input, maxBuffer: length * 2 + 4096 });
    if (p.exitCode || p.stdout.length !== length * 2) throw new Error('could not check co-driver recordings: ' + p.stderr.toString().slice(0, 240));
    const samples = new Int16Array(p.stdout.buffer, p.stdout.byteOffset, length), first = new Map<string, Int16Array>(), own: string[] = [];
    let start = 1105;
    names.forEach((name, i) => {
      if (Math.abs(samples[start + 1600]) < 6000) throw new Error('missing tick in ' + name);
      for (const [key, [at, seconds]] of Object.entries(sheet[name])) {
        const id = idOf(key, seconds), offset = start + Math.round(at * 16000), sound = samples.subarray(offset, offset + Math.round(seconds * 16000));
        const other = first.get(id);
        if (!other) first.set(id, sound); else if (!sameTake(other, sound)) own.push(name + ':' + key);
      }
      start += (raw[i].length - 200) / SIZE * 576;
    });
    return Buffer.from(JSON.stringify(own));
  });
  return new Set<string>(JSON.parse(new TextDecoder().decode(result)));
}

interface Cut { file: string; start: number; end: number; frames: number; offset: number }
export async function calls(sheet: VoiceSheet, read: (name: string) => Buffer, group: (name: string) => string) {
  const names = Object.keys(sheet).filter(n => /^voice-[a-z]+-\d+$/.test(n)).sort();
  // Start with the longest bank. All its calls can stay in one continuous run when played.
  if (sheet['voice-random']) names.unshift('voice-random');
  if (!names.length || !Bun.which('ffmpeg')) return null;
  const raw = names.map(read), recordings = raw.map(recording);
  if (recordings.some(r => !r)) return null;
  const own = await different(sheet, names, raw);
  const take = (name: string, key: string) => own.has(name + ':' + key) ? name + ':' + key : idOf(key, sheet[name][key][1]);
  const takes = new Map<string, string[]>(), cuts = new Map<string, Cut>(), tracks: Record<string, Recording> = {}, files = new Map<string, { size: number; parts: Buffer[] }>();
  for (const name of names) for (const key of Object.keys(sheet[name])) {
    const id = take(name, key);
    takes.set(id, [...takes.get(id) ?? [], name]);
  }
  const write = (file: string, data: Buffer, frames: number, offset: number): Cut => {
    const r = files.get(file) ?? { size: 0, parts: [] };
    files.set(file, r); r.parts.push(data); return { file, start: r.size, end: r.size += data.length, frames, offset };
  };
  const times: VoiceSheet = {};
  for (const [index, name] of names.entries()) {
    const cut = recordings[index]!;
    const track: Recording = tracks[name] = [], bank: VoiceSheet[string] = times[name] = {};
    let time = 0;
    const add = (c: Cut) => {
      let last = track.at(-1); if (!last || last[0] !== c.file) track.push(last = [c.file]);
      if (last.at(-1) === c.start) last[last.length - 1] = c.end; else last.push(c.start, c.end);
      time += c.frames * FRAME;
    };
    // Keep the tick at 0.1 s, which measures how much delay this browser's decoder leaves in front.
    const file = group(name); add(write(file, cut(0, 7).data, 7, 0));
    const list = Object.entries(sheet[name]).sort((a, b) => a[1][0] - b[1][0]);
    for (let i = 0; i < list.length;) {
      const [key, [at]] = list[i], id = take(name, key), used = takes.get(id)!;
      let c = cuts.get(id), j = i + 1;
      if (!c) {
        // Keep neighbouring single-use calls together. Start two decoder windows early (the
        // encoder and synthesis delay is 1105 samples), end after the last sample and its filter.
        if (used.length === 1) while (j < list.length && takes.get(take(name, list[j][0]))!.length === 1) j++;
        const [last, duration] = list[j - 1][1], from = Math.floor(at / FRAME), to = Math.ceil((last + duration + 0.071) / FRAME);
        // In the original run the end of one cut can overlap the start of the next.
        // Play those frames only once here. A road that takes just the first call still needs them.
        const next = list[j], join = next && !cuts.has(take(name, next[0])) ? Math.min(to, Math.floor(next[1][0] / FRAME)) : to;
        const end = used.length === 1 ? join : to, { data, overlap } = cut(from, end, join);
        c = write(used.every(b => group(b) === file) ? file : 'shared.mp3', data, end - from, at - from * FRAME);
        cuts.set(id, c);
        if (overlap) c = { ...c, end: c.end - overlap, frames: join - from };
      }
      for (; i < j; i++) { const [word, [start, length]] = list[i]; bank[word] = [Number((time + c.offset + start - at).toFixed(4)), length]; }
      add(c);
    }
  }
  return { sheet: { ...sheet, ...times }, tracks, files: Object.fromEntries([...files].map(([file, r]) => [file, Buffer.concat(r.parts)])) };
}

/** A finished page can carry one recording per co-driver. Keep the MP3 path for the
 * studio, for --mp3 and for builds without the Opus encoder. */
export const RADIO_RATE = 8;
export function hasOpus(): boolean {
  return !!Bun.which('ffmpeg') && /\blibopus\b/.test(Bun.spawnSync(['ffmpeg', '-v', 'error', '-encoders']).stdout.toString());
}

/** With so few bits Opus takes about 1.5 dB off everything above 1 kHz, and that is the part of a
 * call that has to get past the engine. Put on beforehand, it comes out as it went in. */
const LIFT = 'volume=0.4dB,treble=g=1.7:f=1100';

/** Speech as a WebM at so many kbit/s, or music, which keeps both its channels.
 * The encoder needs a run-in of 6.5 ms that every player leaves out. Chromium counts it in whole milliseconds, and where the tune of
 * the menu starts again, the missing half would tick. So music gets half a millisecond of silence in front and says that its run-in is 7. */
export function opus(mp3: Uint8Array, rate: number, hz = 8000, music = false) {
  const first = music ? 'adelay=24S:all=1' : hz === 8000 ? LIFT : '', command = ['ffmpeg', '-v', 'error', '-threads', '1', '-filter_threads', '1', '-f', 'mp3', '-i', '-',
    '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', ...(first ? ['-af', first] : []), '-c:a', 'libopus', '-application', music ? 'audio' : 'voip',
    '-ar', String(hz), '-ac', music ? '2' : '1', '-frame_duration', '60', '-b:a', rate + 'k', '-f', 'webm', '-'];
  return once(command, [mp3], () => {
    const p = Bun.spawnSync(command, { stdin: mp3, maxBuffer: mp3.length * 2 });
    if (p.exitCode || !p.stdout.length) throw Error('could not encode a sound: ' + p.stderr.toString().slice(0, 240));
    if (music) for (const [from, to] of [['4f707573486561640102' + '3801', '4f707573486561640102' + '5001'], ['56aa83632ea0', '56aa836acfc0']]) { // 312 samples, 6,500,000 ns
      const at = p.stdout.indexOf(from, 0, 'hex'); if (at < 0) throw Error('the run-in of the music has changed'); p.stdout.write(to, at, 'hex');
    }
    return p.stdout;
  });
}

/** ffmpeg writes a streaming WebM. Keep its first cluster (the first gap is 61 ms)
 * and its last (the end trim). In between, put up to 256 consecutive packets in
 * one SimpleBlock. Xiph lacing needs one byte per size here and omits the last. */
export function lace(webm: Uint8Array): Uint8Array {
  const b = Buffer.from(webm), frames: Buffer[] = [];
  const cluster = Buffer.from('1f43b675', 'hex'), first = b.indexOf(cluster), head = b.subarray(0, first);
  // Unknown segment size, millisecond clock, 60 ms default duration and FlagLacing off.
  const flag = head.indexOf('9c8100', 0, 'hex');
  if (first < 0 || flag < 0 || !['1853806701ffffffffffffff', '2ad7b1830f4240', '23e3838403938700'].every(s => head.indexOf(s, 0, 'hex') >= 0)) return webm;
  let p = first, from = first, last = 0, base = 0;
  // Element sizes in these clusters are one to three bytes, with a leading marker bit.
  const size = () => {
    const n = Math.clz32(b[p]) - 23;
    if (n > 3 || p + n > b.length) return -1;
    const value = b.readUIntBE(p, n) - 2 ** (7 * n); p += n; return value;
  };
  while (p < b.length) {
    if (!b.subarray(p, p + 4).equals(cluster)) return webm;
    const start = p; p += 4;
    const len = size(), end = p + len;
    if (len < 3 || end > b.length) return webm;
    if (start === first) { from = end; p = end; continue; }
    if (end === b.length) { last = start; break; }
    if (b[p++] !== 0xe7) return webm;
    const width = size(); if (width < 1 || width > 4 || p + width > end) return webm;
    const time = b.readUIntBE(p, width); p += width;
    if (!frames.length) base = time;
    while (p < end) {
      if (b[p++] !== 0xa3) return webm;
      const n = size();
      if (n <= 4 || n - 4 >= 255 || p + n > end || b[p] !== 0x81 || b[p + 3] !== 0x80) return webm;
      if (time + b.readInt16BE(p + 1) !== base + frames.length * 60) return webm;
      frames.push(b.subarray(p + 4, p + n)); p += n;
    }
  }
  if (!last || !frames.length) return webm;
  b[flag + 2] = 1;
  // Even 256 packets of 254 bytes and their sizes fit in 64 kB. Use three bytes for each element size.
  const element = (id: Buffer, body: Buffer) => Buffer.concat([id, Buffer.from([0x20, body.length >> 8, body.length]), body]);
  const out: Buffer[] = [b.subarray(0, from)];
  for (let i = 0; i < frames.length; i += 256) {
    const part = frames.slice(i, i + 256), count = part.length;
    const sizes = count === 1 ? [0x80] : [0x82, count - 1, ...part.slice(0, -1).map(f => f.length)];
    const block = Buffer.concat([Buffer.from([0x81, 0, 0, ...sizes]), ...part]);
    const stamp = Buffer.from([0xe7, 0x84, 0, 0, 0, 0]); stamp.writeUInt32BE(base + i * 60, 2);
    out.push(element(cluster, Buffer.concat([stamp, element(Buffer.from([0xa3]), block)])));
  }
  return Buffer.concat([...out, b.subarray(last)]);
}

/** Keep the cutting room's sorted order, tick and timing. There is just one run
 * of MP3 frames now, including the common bank without its tags. The worker
 * reads the cuts in 36 ms frames, independent of either codec's byte rate. */
export async function radio(sheet: VoiceSheet, read: (name: string) => Buffer, rate = RADIO_RATE) {
  const common = read('voice-common');
  if (!recording(common)) return null;
  const bank = await calls(sheet, read, () => 'calls.mp3');
  if (!bank) return null;
  const source = bank.files['calls.mp3'], offsets = new Map<number, number>();
  for (let i = 0; i < source.length; i += sizes[source[i + 2] >> 4]) offsets.set(i, offsets.size);
  const count = offsets.size; offsets.set(source.length, count);
  const cuts: Record<string, number[]> = { 'voice-common': [count, count + (common.length - 200) / SIZE] };
  for (const [name, track] of Object.entries(bank.tracks)) {
    if (track.length !== 1) throw Error('expected one radio track');
    const [, ...pairs] = track[0];
    cuts[name] = pairs.map(p => offsets.get(p)!);
  }
  const bytes = await opus(Buffer.concat([source, common.subarray(200)]), rate);
  return { sheet: bank.sheet, cuts, bytes: lace(bytes) };
}
