import { DELAY, packets, webm } from '../src/audio/packets.ts';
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
export function recording(b: Buffer) {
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
    let start = DELAY;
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
/** `alone`: the player decodes every stretch by itself, so a shared call may not leave its ending to the next one. */
export async function calls(sheet: VoiceSheet, read: (name: string) => Buffer, group: (name: string) => string, alone = false) {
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
        if (overlap && !alone) c = { ...c, end: c.end - overlap, frames: join - from };
      }
      for (; i < j; i++) { const [word, [start, length]] = list[i]; bank[word] = [Number((time + c.offset + start - at).toFixed(4)), length]; }
      add(c);
    }
  }
  return { sheet: { ...sheet, ...times }, tracks, files: Object.fromEntries([...files].map(([file, r]) => [file, Buffer.concat(r.parts)])) };
}

/** kbit/s of Opus for the calls. They go through an amplifier, and through a car. */
export const RADIO_RATE = 12;
/** and for the menu reader, who is heard close by: a little more, for the s and the f */
export const READER_RATE = 16;
export function hasOpus(): boolean {
  return !!Bun.which('ffmpeg') && /\blibopus\b/.test(Bun.spawnSync(['ffmpeg', '-v', 'error', '-encoders']).stdout.toString());
}

const told = (bytes: Uint8Array, at: number, word: string) => [...word].every((c, i) => bytes[at + i] === c.charCodeAt(0));
/** how many samples at 48 kHz a packet holds, by its first two bytes */
function samples(first: number, second: number): number {
  const kind = first >> 3, size = kind < 12 ? [480, 960, 1920, 2880][kind & 3]! : kind < 16 ? 480 << (kind & 1) : 120 << (kind & 3);
  return size * [1, 2, 2, second & 63][first & 3]!;
}

/** the packets in an Ogg file, which is what ffmpeg makes, and how many samples late they come. The same again as WebM: that may lie on a hosted page */
export function fromOgg(file: Uint8Array): Uint8Array {
  const sound = new Uint8Array(file.length), at = [0];
  let size = 0, late = -1, heads = 2;
  for (let page = 0; page < file.length;) {
    const count = file[page + 26], table = page + 27;
    if (!told(file, page, 'OggS') || table + count > file.length) throw Error('unexpected Ogg page');
    let body = table + count;
    for (let i = 0; i < count; i++) {
      const n = file[table + i], begin = at[at.length - 1];
      if (body + n > file.length) throw Error('short Ogg file');
      sound.set(file.subarray(body, body + n), size); body += n; size += n;
      if (n === 255) continue; // the packet goes on
      if (!heads) { if (samples(sound[begin], sound[begin + 1]) !== 2880) throw Error('unexpected Ogg packet'); at.push(size); continue; }
      if (heads-- === 2) {
        if (!told(sound, 0, 'OpusHead') || sound[9] !== 1) throw Error('unexpected Ogg recording');
        late = Math.round((sound[10] | sound[11] << 8) / 3);
      }
      size = 0;
    }
    page = body;
  }
  if (heads || at.length < 2 || size !== at[at.length - 1]) throw Error('short Ogg file');
  return webm(at.slice(1).map((end, i) => sound.subarray(at[i], end)), late, 50);
}

/** Packets of 60 ms, the longest there are, so that little is spent on their heads. `late`: silence in front, in
 * seconds. An MP3 with its tags begins at once, one without them 1105 samples late, and the cuts count on that. */
export function encodeVoice(mp3: Uint8Array, rate: number, late = 0) {
  const command = ['ffmpeg', '-v', 'error', '-threads', '1', '-filter_threads', '1', '-f', 'mp3', '-i', '-',
    '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', ...late ? ['-af', `adelay=${late * 1000}`] : [], '-c:a', 'libopus', '-ac', '1', '-ar', late ? '24000' : '16000',
    '-application', 'voip', '-frame_duration', '60', '-b:a', rate + 'k', '-page_duration', '20000000', '-f', 'ogg', '-'];
  return once([...command, 'webm 1'], [mp3], () => {
    const p = Bun.spawnSync(command, { stdin: mp3, maxBuffer: mp3.length * 2 });
    if (p.exitCode || !p.stdout.length) throw Error('could not encode the voice: ' + p.stderr.toString().slice(0, 240));
    return fromOgg(p.stdout);
  });
}
/** the menu reader, each line where the studio has it */
export const encodeReader = (mp3: Uint8Array) => encodeVoice(mp3, READER_RATE, DELAY / 16000);

/** Keep the cutting room's sorted order, tick and timing. There is just one run
 * of MP3 frames now, including the common bank without its tags. The cuts count
 * its frames. */
export async function radio(sheet: VoiceSheet, read: (name: string) => Buffer, rate = RADIO_RATE) {
  const common = read('voice-common');
  if (!recording(common)) return null;
  const bank = await calls(sheet, read, () => 'calls.mp3', true);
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
  const bytes = await encodeVoice(Buffer.concat([source, common.subarray(200)]), rate);
  packets(bytes); // or the game could not read it either
  return { sheet: bank.sheet, cuts, bytes };
}
