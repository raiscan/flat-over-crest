/** One co-driver's whole recording: Opus in a WebM file, one side, packets of 60 ms. Any stretch can be taken out
 * of it. The cuts count frames of the studio's MP3s (576 samples at 16 kHz), because the calls lie on those. */
export interface Track { sound: Uint8Array; /** where each packet begins, and the end of the last one */ at: Uint32Array; /** so many samples late comes everything that has been through the encoder */ late: number }
/** what the decoder gets, and where in it the wanted samples lie: from, how many, in turn. Nothing for a recording that is played as it is */
export interface Bank { bytes: ArrayBuffer; spans?: number[] }

export const FRAME = 576;
/** so many samples late comes everything that has been through the studio's MP3 encoder and a decoder: just under two frames */
export const DELAY = 1105;
/** samples at 16 kHz in a packet */
const PACKET = 960;
/** A packet leans on the ones before it. After two of them, 120 ms, the decoder says the same as if it had heard everything */
const LEAD = 2;

/** the names of what we look for in a WebM file, and of what we go into */
const FILE = 0x1a45dfa3, SEGMENT = 0x18538067, TRACKS = 0x1654ae6b, TRACK = 0xae, PRIVATE = 0x63a2, CLUSTER = 0x1f43b675, BLOCK = 0xa3;

/** Reads what webm() wrote: many packets to a block, and how long each is but the last in front of them. */
export function packets(file: Uint8Array): Track {
  const sound = new Uint8Array(file.length), at = [0];
  let size = 0, late = -1, p = 0;
  const value = (n: number) => { let v = 0; while (n--) v = v * 256 + file[p++]; return v; };
  while (p < file.length) {
    const name = value(file[p] > 127 ? 1 : file[p] > 63 ? 2 : file[p] > 31 ? 3 : 4), long = value(4) - 0x10000000, end = p + long;
    if (!p || !(long >= 0 && end <= file.length) || (at.length === 1 && late < 0 && p < 9 && name !== FILE)) throw Error('unexpected radio recording');
    if (name === SEGMENT || name === TRACKS || name === TRACK || name === CLUSTER) continue;
    if (name === PRIVATE) late = (file[p + 10] | file[p + 11] << 8) / 3;
    if (name === BLOCK) {
      p += 4; const sizes: number[] = []; let left = value(1);
      for (let n = 0; left;) { const b = value(1); n += b; if (b < 255) { sizes.push(n); n = 0; left--; } if (p > end) throw Error('unexpected radio block'); }
      sizes.push(end - p - sizes.reduce((a, b) => a + b, 0));
      if (sizes.at(-1)! < 1) throw Error('unexpected radio block');
      sound.set(file.subarray(p, end), size); for (const n of sizes) at.push(size += n);
    }
    p = end;
  }
  if (late < 0 || at.length < 2) throw Error('short radio recording');
  return { sound: sound.slice(0, size), at: Uint32Array.from(at), late };
}

/** The packets of a road, one run after the other: first and last frame of each in `cuts`. */
export function select({ sound, at, late }: Track, cuts?: number[]): Bank {
  if (!cuts?.length || cuts.length % 2) throw Error('missing radio cuts');
  const chosen: Uint8Array[] = [], spans: number[] = [], all = at.length - 1;
  for (let i = 0; i < cuts.length; i += 2) {
    const from = cuts[i], to = cuts[i + 1], a = from * FRAME + late, b = to * FRAME + late;
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || from >= to || b > (all + 1) * PACKET) throw Error('missing radio frames');
    const first = Math.max(0, Math.floor(a / PACKET) - LEAD), end = Math.min(all, Math.ceil(b / PACKET));
    spans.push(chosen.length * PACKET + a - first * PACKET, (to - from) * FRAME);
    for (let p = first; p < end; p++) chosen.push(sound.subarray(at[p], at[p + 1]));
  }
  return { bytes: webm(chosen).buffer, spans };
}

const text = (s: string) => Uint8Array.from(s, c => c.charCodeAt(0));
const number = (n: number, bytes: number) => Uint8Array.from({ length: bytes }, (_, i) => n / 2 ** (8 * (bytes - 1 - i)) & 255);
const float = (n: number) => { const b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, n); return b; };
/** an element of a WebM file: its name, the length of what is in it, and that. Without a name only what is in it */
function element(name: number, ...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const size = parts.reduce((n, p) => n + p.length, 0), head = !name ? [] : [...number(name, name > 0xffffff ? 4 : name > 0xffff ? 3 : name > 0xff ? 2 : 1), ...number(0x10000000 + size, 4)];
  const out = new Uint8Array(head.length + size); out.set(head); let at = head.length;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
/** Every browser takes Opus in a WebM file, Safari since about 17.4. `late`: samples at 16 kHz that a player shall leave out in front. For the game that is nothing,
 * since trim() in reel.ts does it. `lace`: so many packets to a block, which saves 6 bytes each; not every browser knows that, so only what packets() reads has it. */
export function webm(chosen: readonly Uint8Array[], late = 0, lace = 1): Uint8Array<ArrayBuffer> {
  const MS = PACKET / 16, blocks: Uint8Array[][] = [];
  for (let i = 0; i < chosen.length; i += lace) {
    const some = chosen.slice(i, i + lace), sizes = lace > 1 ? [some.length - 1, ...some.slice(0, -1).flatMap(p => [...Array(Math.floor(p.length / 255)).fill(255), p.length % 255])] : [];
    const cluster = Math.floor(i / 500), from = (i - cluster * 500) * MS; // a block counts from its cluster, up to 32 s
    (blocks[cluster] ??= [element(0xe7, number(cluster * 500 * MS, 4))]).push(element(BLOCK, Uint8Array.of(0x81, from >> 8, from & 255, lace > 1 ? 0x82 : 0x80, ...sizes), ...some));
  }
  const head = Uint8Array.of(...text('OpusHead'), 1, 1, late * 3 & 255, late * 3 >> 8, 0x80, 0x3e, 0, 0, 0, 0, 0);
  return element(0, element(FILE, element(0x4286, number(1, 1)), element(0x42f7, number(1, 1)), element(0x42f2, number(4, 1)), element(0x42f3, number(8, 1)), element(0x4282, text('webm')), element(0x4287, number(4, 1)), element(0x4285, number(2, 1))),
    element(SEGMENT,
      element(0x1549a966, element(0x2ad7b1, number(1e6, 4)), element(0x4489, float(chosen.length * MS)), element(0x4d80, text('foc')), element(0x5741, text('foc'))),
      element(TRACKS, element(TRACK, element(0xd7, number(1, 1)), element(0x73c5, number(1, 1)), element(0x83, number(2, 1)), element(0x23e383, number(MS * 1e6, 4)), element(0x86, text('A_OPUS')), element(PRIVATE, head),
        element(0x56aa, number(late * 62500, 4)), element(0x56bb, number(8e7, 4)), element(0xe1, element(0xb5, float(48000)), element(0x9f, number(1, 1))))),
      ...blocks.map(b => element(CLUSTER, ...b))));
}
