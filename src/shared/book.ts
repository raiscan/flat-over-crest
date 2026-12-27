/**
 * Pictures that are always wanted together, as the pages of one animated WebP: any viewer leafs through them. As text in a pack they would weigh a quarter more, and one by one each would cost a round trip.
 * A page holds the very same picture data as the file it was made of; the build knows from where to where each page goes (`__PARTS__`). Recordings that belong together stand one after the other in one MP3 the same way, and so do JPEGs in one JPEG.
 */
const ascii = (s: string) => [...s].map(c => c.charCodeAt(0)), u24 = (n: number) => [n & 255, n >> 8 & 255, n >> 16 & 255], u32 = (n: number) => [...u24(n), n >>> 24], name = (b: Uint8Array, at: number) => String.fromCharCode(b[at], b[at + 1], b[at + 2], b[at + 3]);
const join = (parts: (Uint8Array | number[])[]): Uint8Array<ArrayBuffer> => { const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
/** a part of a WebP: name, length, contents, always an even number of bytes */
const chunk = (kind: string, ...inside: (Uint8Array | number[])[]): Uint8Array => { const n = inside.reduce((a, p) => a + p.length, 0); return join([ascii(kind), u32(n), ...inside, n & 1 ? [0] : []]); };
const riff = (...parts: (Uint8Array | number[])[]) => join([ascii('RIFF'), u32(4 + parts.reduce((a, p) => a + p.length, 0)), ascii('WEBP'), ...parts]);
function* chunks(b: Uint8Array, at: number): Generator<[string, Uint8Array]> { while (at + 8 <= b.length) { const n = b[at + 4] | b[at + 5] << 8 | b[at + 6] << 16 | b[at + 7] << 24, end = at + 8 + n + (n & 1); yield [name(b, at), b.subarray(at, end)]; at = end; } }

/** A run of pairs of byte offsets in one recording, then another. Download each file once,
 * but give the audio decoder only the calls of the chosen stage. */
export type Recording = [string, ...number[]][];
export async function assemble(track: Recording, read: (file: string) => Promise<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const files = new Map<string, Uint8Array>();
  await Promise.all([...new Set(track.map(r => r[0]))].map(async f => { files.set(f, new Uint8Array(await read(f))); }));
  const parts: Uint8Array[] = [];
  for (const [f, ...at] of track) {
    const b = files.get(f)!;
    for (let i = 0; i < at.length; i += 2) {
      if (!(0 <= at[i] && at[i] < at[i + 1] && at[i + 1] <= b.length)) throw new Error(`missing call in ${f}`);
      parts.push(b.subarray(at[i], at[i + 1]));
    }
  }
  return join(parts);
}

/** width and height in the head of a WebP: plain, without loss, or with extras */
export function sizeOfWebP(b: Uint8Array): [number, number] {
  if (name(b, 0) !== 'RIFF' || name(b, 8) !== 'WEBP') throw new Error('not a WebP'); const kind = name(b, 12);
  if (kind === 'VP8X') return [1 + (b[24] | b[25] << 8 | b[26] << 16), 1 + (b[27] | b[28] << 8 | b[29] << 16)]; if (kind === 'VP8L') { const v = b[21] | b[22] << 8 | b[23] << 16 | b[24] << 24; return [1 + (v & 0x3fff), 1 + (v >>> 14 & 0x3fff)]; }
  return [(b[26] | b[27] << 8) & 0x3fff, (b[28] | b[29] << 8) & 0x3fff];
}
/** the build binds a book: a second for every page; `parts` = from where to where each page's contents go */
export function bind(pictures: Uint8Array[]): { book: Uint8Array<ArrayBuffer>; parts: [number, number][] } {
  const sizes = pictures.map(sizeOfWebP), W = Math.max(...sizes.map(s => s[0])), H = Math.max(...sizes.map(s => s[1])), pages = pictures.map((p, i) => {
    const data = [...chunks(p, 12)].filter(([k]) => k === 'ALPH' || k === 'VP8 ' || k === 'VP8L').map(c => c[1]); if (!data.length) throw new Error('a WebP without a picture'); return chunk('ANMF', u24(0), u24(0), u24(sizes[i][0] - 1), u24(sizes[i][1] - 1), u24(1000), [3], ...data);
  });
  const book = riff(chunk('VP8X', [0x12, 0, 0, 0], u24(W - 1), u24(H - 1)), chunk('ANIM', [0, 0, 0, 0], [0, 0]), ...pages), parts: [number, number][] = []; let at = 12 + 18 + 14; for (const p of pages) { parts.push([at + 8, at + p.length]); at += p.length; } return { book, parts };
}
/** one page as a picture of its own */
export function page(b: Uint8Array): Uint8Array<ArrayBuffer> { const data = [...chunks(b, 16)], clear = data[0][0] === 'ALPH'; return riff(...(clear ? [chunk('VP8X', [0x10, 0, 0, 0], b.subarray(6, 12))] : []), ...data.map(c => c[1])); }
